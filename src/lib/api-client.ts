/**
 * Client-side API helper.
 *
 * All mutating calls go through the Next.js Route Handler proxy
 * (/api/proxy/[...path]) which injects the server-side Application Password.
 * Public reads can go directly to the WordPress REST API (health check).
 */

const WP_URL = process.env.NEXT_PUBLIC_WORDPRESS_URL!;
const AKS_BASE = `${WP_URL}/wp-json/ai-kids-studio/v1`;

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

async function request<T>(
  method: HttpMethod,
  path: string,
  body?: unknown,
  direct = false,
): Promise<T> {
  const url = direct
    ? `${AKS_BASE}${path}`
    : `/api/proxy${path}`;

  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });

  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const e = await res.json();
      msg = e.message || msg;
    } catch { /* ignore */ }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

// Convenience wrappers
export const api = {
  get: <T>(path: string, direct = false) => request<T>('GET', path, undefined, direct),
  post: <T>(path: string, body: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  del: <T>(path: string) => request<T>('DELETE', path),
};

export { AKS_BASE };
