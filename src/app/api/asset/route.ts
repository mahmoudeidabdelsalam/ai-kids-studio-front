/**
 * Same-origin gateway for Media Library files (GLB models, SVGs, images).
 *
 * The caller passes only a PATH (?p=/wp-content/uploads/...), never a host, so
 * this route can only ever read public uploads of the configured WordPress
 * site and cannot be used as an open proxy (no SSRF).
 */

import { NextRequest } from 'next/server';
import { wpAssetRequest } from '@/lib/wp-server';

const PATH_RE = /^\/wp-content\/uploads\/[A-Za-z0-9._\-/]+$/;

const TYPES: Record<string, string> = {
  svg: 'image/svg+xml',
  glb: 'model/gltf-binary',
  gltf: 'model/gltf+json',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
};

export async function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams.get('p') ?? '';
  const ext = p.split('.').pop()?.toLowerCase() ?? '';
  if (!PATH_RE.test(p) || p.includes('..') || p.includes('//') || !TYPES[ext]) {
    return new Response(JSON.stringify({ code: 'bad_asset_path', message: 'Invalid asset path' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const upstream = await wpAssetRequest(p);
    if (upstream.status !== 200) {
      return new Response(JSON.stringify({ code: 'asset_not_found', message: 'Asset not found' }), {
        status: upstream.status === 404 ? 404 : 502,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(new Uint8Array(upstream.body), {
      status: 200,
      headers: {
        'Content-Type': TYPES[ext],
        'Cache-Control': 'public, max-age=300',
        'X-Content-Type-Options': 'nosniff',
        // Belt and braces for SVG opened directly: no script, no network.
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:",
      },
    });
  } catch (err) {
    console.error('[asset] upstream request failed:', p, err);
    return new Response(JSON.stringify({ code: 'proxy_error', message: 'Upstream request failed' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
