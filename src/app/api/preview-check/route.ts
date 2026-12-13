import { NextRequest, NextResponse } from 'next/server';
import { lookup } from 'dns/promises';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Only standard web ports are reachable through the preview checker.
const ALLOWED_PORTS = new Set(['', '80', '443']);

// Hostnames that resolve to the hosting infrastructure or cloud metadata.
const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata',
  'metadata.google.internal',
  'metadata.goog',
  'instance-data',
]);

function isPrivateIpv4(address: string): boolean {
  const octets = address.split('.').map(Number);
  if (octets.length !== 4 || octets.some((octet) => Number.isNaN(octet))) {
    return true;
  }

  const [a, b] = octets;

  return (
    a === 0 || // "this" network
    a === 10 || // private class A
    a === 127 || // loopback
    (a === 169 && b === 254) || // link-local / cloud metadata
    (a === 172 && b >= 16 && b <= 31) || // private class B
    (a === 192 && b === 168) || // private class C
    (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
    a >= 224 // multicast and reserved
  );
}

function isPrivateIpv6(address: string): boolean {
  const normalized = address.toLowerCase();

  if (normalized === '::' || normalized === '::1') return true;

  // IPv4-mapped addresses are validated as IPv4 to catch ::ffff:127.0.0.1.
  if (normalized.startsWith('::ffff:')) {
    return isPrivateIpv4(normalized.replace('::ffff:', ''));
  }

  return (
    normalized.startsWith('fc') || // unique local
    normalized.startsWith('fd') || // unique local
    normalized.startsWith('fe80') || // link-local
    normalized.startsWith('ff') // multicast
  );
}

function isPrivateAddress(address: string): boolean {
  return address.includes(':')
    ? isPrivateIpv6(address)
    : isPrivateIpv4(address);
}

/**
 * Validates that a URL is a public http(s) endpoint on a standard port.
 * Hostnames are DNS-resolved so internal names cannot be used for probing.
 */
async function isPublicUrl(url: URL): Promise<boolean> {
  if (!['http:', 'https:'].includes(url.protocol)) return false;
  if (!ALLOWED_PORTS.has(url.port)) return false;

  const hostname = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!hostname) return false;

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost')
  ) {
    return false;
  }

  // IP literals are validated directly and never reach DNS lookups.
  const isIpv4Literal = /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);
  const isIpv6Literal = hostname.includes(':');
  if (isIpv4Literal || isIpv6Literal) {
    return !isPrivateAddress(hostname);
  }

  try {
    const records = await lookup(hostname, { all: true });
    if (records.length === 0) return false;
    return records.every((record) => !isPrivateAddress(record.address));
  } catch {
    // Unresolvable hostnames cannot be framed anyway.
    return false;
  }
}

function forbiddenResponse(error: string, reason?: string): NextResponse {
  return NextResponse.json(
    { frameable: false, error, reason },
    {
      status: 403,
      headers: { 'Cache-Control': 'no-store' },
    }
  );
}

const MAX_REDIRECTS = 3;

/**
 * Fetches a public URL while validating the host of every redirect hop before
 * it is requested, so an open redirect cannot be used to reach an internal host.
 */
async function fetchPublicUrl(
  startUrl: URL,
  signal: AbortSignal
): Promise<{ response: Response; url: URL } | { error: string }> {
  let currentUrl = startUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const response = await fetch(currentUrl.toString(), {
      method: 'GET',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
      redirect: 'manual',
      signal,
      next: { revalidate: 86400 }, // Cache response for 24 hours
    });

    const location = response.headers.get('location');
    const isRedirect =
      response.status >= 300 && response.status < 400 && Boolean(location);

    if (!isRedirect) {
      return { response, url: currentUrl };
    }

    let nextUrl: URL;
    try {
      nextUrl = new URL(location as string, currentUrl);
    } catch {
      return { error: 'Redirect target is not a valid URL.' };
    }

    // Validate before following, so no request ever reaches an internal host.
    if (!(await isPublicUrl(nextUrl))) {
      return { error: 'Redirect target is not a public host.' };
    }

    currentUrl = nextUrl;
  }

  return { error: 'Too many redirects.' };
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const url = request.nextUrl.searchParams.get('url');

  if (!url) {
    return NextResponse.json(
      { frameable: false, error: 'Missing url query parameter' },
      { status: 400 }
    );
  }

  // Validate URL format
  let parsed: URL;
  try {
    parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return NextResponse.json(
        { frameable: false, error: 'Invalid URL protocol' },
        { status: 400 }
      );
    }
  } catch {
    return NextResponse.json(
      { frameable: false, error: 'Invalid URL format' },
      { status: 400 }
    );
  }

  // Block internal, loopback, link-local, metadata and non-web ports.
  if (!(await isPublicUrl(parsed))) {
    return forbiddenResponse(
      'URL host is not allowed',
      'Only public http(s) hosts on ports 80/443 can be checked.'
    );
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);

    const result = await fetchPublicUrl(parsed, controller.signal);
    clearTimeout(timeout);

    if ('error' in result) {
      return forbiddenResponse('URL host is not allowed', result.error);
    }

    const { response } = result;

    const xfo = response.headers.get('x-frame-options')?.toLowerCase();
    const csp = response.headers.get('content-security-policy')?.toLowerCase();

    const isBlockedByXFO = xfo === 'deny' || xfo === 'sameorigin';
    const isBlockedByCSP =
      !!csp &&
      (csp.includes("frame-ancestors 'none'") ||
        csp.includes("frame-ancestors 'self'"));

    if (isBlockedByXFO || isBlockedByCSP) {
      return NextResponse.json(
        {
          frameable: false,
          reason: isBlockedByXFO
            ? `X-Frame-Options: ${xfo}`
            : 'CSP frame-ancestors',
        },
        {
          headers: {
            'Cache-Control':
              'public, s-maxage=86400, stale-while-revalidate=604800',
          },
        }
      );
    }

    return NextResponse.json(
      { frameable: true },
      {
        headers: {
          'Cache-Control':
            'public, s-maxage=86400, stale-while-revalidate=604800',
        },
      }
    );
  } catch (err: any) {
    // If fetching timed out or network failed, return false so client uses static cover image safely
    return NextResponse.json(
      {
        frameable: false,
        reason: err.message || 'Connection timeout or network error',
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=3600',
        },
      }
    );
  }
}
