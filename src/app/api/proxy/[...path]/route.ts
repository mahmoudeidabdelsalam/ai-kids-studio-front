/**
 * Secure server-side proxy to the WordPress REST API.
 *
 * All browser requests go here; this route injects the Application Password
 * header so it never appears in browser network traffic.
 */

import { NextRequest, NextResponse } from 'next/server';
import { wpRequest } from '@/lib/wp-server';

async function handler(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  const aksPath = '/' + path.join('/');
  const search = request.nextUrl.search;

  let body: string | undefined;
  if (!['GET', 'HEAD'].includes(request.method)) {
    body = await request.text();
  }

  try {
    const upstream = await wpRequest(request.method, `${aksPath}${search}`, body);

    return new NextResponse(upstream.text || '{}', {
      status: upstream.status,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('[proxy] upstream request failed:', aksPath, err);
    return new NextResponse(
      JSON.stringify({ code: 'proxy_error', message: 'Upstream request failed' }),
      { status: 502, headers: { 'Content-Type': 'application/json' } },
    );
  }
}

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };
