/**
 * Image Provider Validation Utility
 *
 * Validates image URLs against a whitelist of supported image providers.
 * Prevents broken images from unsupported domains that aren't configured in
 * Next.js remotePatterns (next.config.mjs).
 *
 * Each provider can declare up to three host lists:
 * - `hostnames`: trusted hosts that serve image files (safe for <Image>).
 * - `hostnameSuffixes`: trusted domains whose subdomains change per project,
 *   e.g. `supabase.co` for `<project-ref>.supabase.co`.
 * - `pageHostnames`: hosts that serve HTML pages, e.g. unsplash.com/photos/... .
 *   These are recognized so the user gets a clear "copy the image address"
 *   hint instead of a generic "unsupported provider" error.
 *
 * Keep this list and `next.config.mjs` in sync. A host that passes here but is
 * missing there fails at render time.
 */

/** Example Supabase Storage URL, built from the configured project URL */
function getSupabaseExampleUrl(): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (base) {
    try {
      return `${new URL(base).origin}/storage/v1/object/public/media/...`;
    } catch {
      // Fall back to the generic example below
    }
  }
  return 'https://<project-ref>.supabase.co/storage/v1/object/public/media/...';
}

/** Supported image provider configurations */
export interface ImageProvider {
  /** Display name of the provider */
  name: string;
  /** Trusted hostname(s). The check trusts the host, not the file itself. */
  hostnames: string[];
  /**
   * Trusted domain suffix(es) for hosts that change per project, e.g.
   * `supabase.co` covers `my-project.supabase.co`. Subdomains only.
   */
  hostnameSuffixes?: string[];
  /** Hostname(s) that serve web pages, not image files */
  pageHostnames?: string[];
  /** Example image URL for user guidance */
  exampleUrl: string;
}

/** Whitelist of allowed image hosting providers */
export const SUPPORTED_IMAGE_PROVIDERS: ImageProvider[] = [
  {
    name: 'Unsplash',
    hostnames: ['images.unsplash.com', 'plus.unsplash.com'],
    pageHostnames: ['unsplash.com', 'www.unsplash.com'],
    exampleUrl:
      'https://images.unsplash.com/photo-1667372393119-3d4c48d07fc9?q=80&w=1200&auto=format&fit=crop',
  },
  {
    name: 'Supabase Storage',
    hostnames: [],
    // Project refs change, so trust the domain instead of one project host.
    // Same scope as the `**.supabase.co` pattern in next.config.mjs.
    hostnameSuffixes: ['supabase.co'],
    exampleUrl: getSupabaseExampleUrl(),
  },
  {
    name: 'Imgur',
    hostnames: ['i.imgur.com'],
    exampleUrl: 'https://i.imgur.com/xxxxx.jpg',
  },
  {
    name: 'GitHub',
    hostnames: [
      'raw.githubusercontent.com',
      'user-images.githubusercontent.com',
    ],
    exampleUrl: 'https://raw.githubusercontent.com/user/repo/main/image.png',
  },
  {
    name: 'Postimages',
    hostnames: ['i.postimg.cc'],
    exampleUrl: 'https://i.postimg.cc/xxxxx/image.jpg',
  },
  {
    name: 'ImgBB',
    hostnames: ['i.ibb.co'],
    exampleUrl: 'https://i.ibb.co/xxxxx/image.jpg',
  },
];

/** All hostnames that serve image files, flattened for quick lookup */
const IMAGE_FILE_HOSTNAMES = new Set(
  SUPPORTED_IMAGE_PROVIDERS.flatMap((p) => p.hostnames)
);

/** All trusted domain suffixes, flattened for quick lookup */
const IMAGE_FILE_SUFFIXES = SUPPORTED_IMAGE_PROVIDERS.flatMap(
  (p) => p.hostnameSuffixes ?? []
);

/** True when the host is a trusted image file host or a subdomain of one */
function isImageFileHost(hostname: string): boolean {
  if (IMAGE_FILE_HOSTNAMES.has(hostname)) return true;
  return IMAGE_FILE_SUFFIXES.some((suffix) => hostname.endsWith(`.${suffix}`));
}

/** Example image URL used as the input placeholder */
export const DEFAULT_IMAGE_URL_PLACEHOLDER: string =
  SUPPORTED_IMAGE_PROVIDERS[0].exampleUrl;

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
}

/** Build the hint shown when a provider page link is pasted instead of an image */
function getPageLinkError(provider: ImageProvider): string {
  return `This is a web page link, not an image file. Open the ${provider.name} photo, right-click the image and pick "Copy image address". An image link looks like: ${provider.exampleUrl}`;
}

/**
 * Validate that an image URL comes from a supported provider.
 * Returns { valid: true } if allowed, or { valid: false, error } if not.
 * Empty/blank URLs are considered valid (no image).
 */
export function validateImageUrl(url: string): ImageValidationResult {
  const trimmed = url.trim();

  // Empty URL is valid (no image)
  if (!trimmed) {
    return { valid: true };
  }

  // Must be a valid URL
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      error: 'Invalid URL format. Please enter a valid image URL.',
    };
  }

  // Must be HTTPS
  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      error: 'Only HTTPS image URLs are supported for security.',
    };
  }

  const hostname = parsed.hostname;

  // Trusted image file host (Unsplash images CDN, Imgur, GitHub, Supabase, ...)
  if (isImageFileHost(hostname)) {
    return { valid: true };
  }

  // Known provider, but a web page link such as https://unsplash.com/photos/<id>
  const pageProvider = SUPPORTED_IMAGE_PROVIDERS.find((p) =>
    (p.pageHostnames ?? []).includes(hostname)
  );
  if (pageProvider) {
    return { valid: false, error: getPageLinkError(pageProvider) };
  }

  // Not in whitelist
  return {
    valid: false,
    error: `"${hostname}" is not a supported image provider. Please use one of our supported providers.`,
  };
}

/**
 * Return the URL only when it can be rendered safely by Next.js Image.
 * Returns null for empty, malformed, or untrusted URLs, so one bad database
 * row cannot break a page.
 */
export function getDisplayableImageUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  return validateImageUrl(trimmed).valid ? trimmed : null;
}

/**
 * Get a formatted list of supported provider names for display.
 */
export function getSupportedProviderNames(): string[] {
  return SUPPORTED_IMAGE_PROVIDERS.map((p) => p.name);
}
