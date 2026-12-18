/**
 * Media Library files live on the WordPress origin, which does not send CORS
 * headers. WebGL (GLB) and inline SVG both need to read file bytes, so every
 * asset is loaded through the same-origin /api/asset route instead.
 */

const WP_URL = process.env.NEXT_PUBLIC_WORDPRESS_URL ?? '';
const UPLOADS_MARKER = '/wp-content/uploads/';

/** Same-origin URL for a WordPress upload URL; '' when it is not an upload of this site. */
export function assetUrl(url: string | null | undefined): string {
  if (!url) return '';
  try {
    const u = new URL(url, WP_URL || undefined);
    if (WP_URL && u.host !== new URL(WP_URL).host) return '';
    const i = u.pathname.indexOf(UPLOADS_MARKER);
    if (i === -1) return '';
    return `/api/asset?p=${encodeURIComponent(u.pathname.slice(i))}`;
  } catch {
    return '';
  }
}
