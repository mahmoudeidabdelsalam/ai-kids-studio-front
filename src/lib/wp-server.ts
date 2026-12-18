/**
 * Server-side WordPress REST client.
 * Uses Application Password — only callable from Route Handlers and
 * Server Components.  NEVER import this in client components.
 */

import https from 'https';
import http from 'http';

const WP_URL = process.env.NEXT_PUBLIC_WORDPRESS_URL!;
const AKS_BASE = `${WP_URL}/wp-json/ai-kids-studio/v1`;

function authHeader(): string {
  const b64 = process.env.WP_APP_PASSWORD_B64 ?? '';
  return b64 ? `Basic ${b64}` : '';
}

export interface WpResponse {
  status: number;
  text: string;
}

/**
 * Low-level request to the WordPress API via Node's native http(s) module.
 * Node's global fetch rejects the self-signed certificates used on local
 * *.test domains, so in non-production environments certificate
 * verification is relaxed.
 */
export function wpRequest(
  method: string,
  path: string,
  body?: string | Buffer,
  contentType = 'application/json',
): Promise<WpResponse> {
  const url = new URL(`${AKS_BASE}${path}`);
  const isHttps = url.protocol === 'https:';
  const transport = isHttps ? https : http;

  const headers: Record<string, string> = {
    Authorization: authHeader(),
    Accept: 'application/json',
  };
  if (body) {
    headers['Content-Type'] = contentType;
    headers['Content-Length'] = String(Buffer.byteLength(body));
  }

  return new Promise((resolve, reject) => {
    const req = transport.request(
      {
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method,
        headers,
        rejectUnauthorized: process.env.NODE_ENV === 'production',
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () =>
          resolve({
            status: res.statusCode ?? 500,
            text: Buffer.concat(chunks).toString('utf-8'),
          }),
        );
      },
    );

    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

export interface WpBinaryResponse {
  status: number;
  body: Buffer;
  contentType: string;
}

/**
 * Fetch a PUBLIC file from the WordPress site (Media Library uploads).
 * No credentials are sent. Only call this with a path that has already been
 * validated against the uploads allow-list (see /api/asset).
 */
export function wpAssetRequest(sitePath: string): Promise<WpBinaryResponse> {
  const url = new URL(`${WP_URL}${sitePath}`);
  const isHttps = url.protocol === 'https:';
  const transport = isHttps ? https : http;
  return new Promise((resolve, reject) => {
    const req = transport.request(
      {
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method: 'GET',
        rejectUnauthorized: process.env.NODE_ENV === 'production',
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () =>
          resolve({
            status: res.statusCode ?? 500,
            body: Buffer.concat(chunks),
            contentType: String(res.headers['content-type'] ?? 'application/octet-stream'),
          }),
        );
      },
    );
    req.on('error', reject);
    req.end();
  });
}

export async function wpFetch<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const res = await wpRequest(
    method,
    path,
    body === undefined ? undefined : JSON.stringify(body),
  );

  if (res.status < 200 || res.status >= 300) {
    let msg = `WordPress API error ${res.status}`;
    try {
      const e = JSON.parse(res.text);
      msg = e.message ?? msg;
    } catch {
      /* not JSON — keep default message */
    }
    throw new Error(msg);
  }
  return JSON.parse(res.text) as T;
}

export const wp = {
  get: <T>(path: string) => wpFetch<T>('GET', path),
  post: <T>(path: string, body: unknown) => wpFetch<T>('POST', path, body),
  put: <T>(path: string, body: unknown) => wpFetch<T>('PUT', path, body),
  patch: <T>(path: string, body: unknown) => wpFetch<T>('PATCH', path, body),
  del: <T>(path: string) => wpFetch<T>('DELETE', path),
};
