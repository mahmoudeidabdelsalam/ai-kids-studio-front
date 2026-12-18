/**
 * Upload gateway: browser → this route → WordPress /assets.
 * The WordPress Application Password stays on the server.
 */

import { NextRequest, NextResponse } from 'next/server';
import { wpRequest } from '@/lib/wp-server';

const MAX_BYTES = 50 * 1024 * 1024;
const ALLOWED = /\.(glb|gltf|png|jpe?g|webp|gif|svg)$/i;

export async function POST(request: NextRequest) {
  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get('file');
  } catch {
    return NextResponse.json({ code: 'bad_request', message: 'Expected multipart form data' }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ code: 'no_file', message: 'Missing "file" field' }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ code: 'file_too_large', message: 'الملف أكبر من 50 ميجابايت' }, { status: 413 });
  }
  if (!ALLOWED.test(file.name)) {
    return NextResponse.json({ code: 'file_type', message: 'الأنواع المسموحة: GLB, glTF, PNG, JPG, WebP, GIF, SVG' }, { status: 415 });
  }

  const boundary = `----aks${crypto.randomUUID().replace(/-/g, '')}`;
  const safeName = file.name.replace(/[^\w.\-]+/g, '_');
  const head = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${safeName}"\r\n` +
      `Content-Type: ${file.type || 'application/octet-stream'}\r\n\r\n`,
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  const body = Buffer.concat([head, Buffer.from(await file.arrayBuffer()), tail]);

  try {
    const upstream = await wpRequest('POST', '/assets', body, `multipart/form-data; boundary=${boundary}`);
    return new NextResponse(upstream.text || '{}', {
      status: upstream.status,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('[upload] upstream request failed', err);
    return NextResponse.json({ code: 'proxy_error', message: 'Upstream request failed' }, { status: 502 });
  }
}
