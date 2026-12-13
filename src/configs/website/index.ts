/**
 * Canonical public URL of the deployed site.
 *
 * Every canonical link, sitemap entry, robots directive, OpenGraph URL and
 * auth redirect uses this constant, so changing the production domain only
 * requires updating NEXT_PUBLIC_SITE_URL.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  'https://surinder-singh-portfolio.vercel.app'
).replace(/\/$/, '');

export default SITE_URL;
