import { uploadAsset } from '@/lib/upload';
import type { ApiItem, SvgJob, UploadedAsset } from '@/types/studio';

export type ConvertStage = 'uploading' | 'queued' | 'processing';

export interface ConvertedSvg {
  /** Attachment id of the sanitized SVG in the Media Library. */
  id: number;
  url: string;
  /** Attachment id of the original raster image. */
  sourceId: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Uploads a raster image and converts it to SVG through the plugin's
 * Unlimited-SVG job (POST /svg/convert, then poll). Throws an Error with a
 * human-readable message when conversion is unavailable or fails; the caller
 * decides what to fall back to. `signal` aborts the polling loop.
 */
export async function convertImageToSvg(
  file: File,
  opts: {
    onStage?: (stage: ConvertStage, waitedSeconds: number) => void;
    /** Fires once the original is in the Media Library, so callers can fall back to it if conversion fails. */
    onUploaded?: (source: UploadedAsset) => void;
    signal?: AbortSignal;
  } = {},
): Promise<ConvertedSvg & { elements: number }> {
  const { onStage, onUploaded, signal } = opts;
  const started = Date.now();
  const waited = () => Math.round((Date.now() - started) / 1000);

  onStage?.('uploading', 0);
  const source = await uploadAsset(file);
  if (source.kind !== 'image') throw new Error('اختر صورة PNG أو JPG أو WebP');
  onUploaded?.(source);

  const res = await fetch('/api/proxy/svg/convert', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source_attachment_id: source.id, target: 'background' }),
    signal,
  });
  const created = (await res.json().catch(() => ({}))) as Partial<ApiItem<SvgJob>> & { message?: string; code?: string };
  if (!res.ok || !created.data) {
    const err = new Error(created.message || `HTTP ${res.status}`);
    (err as Error & { code?: string }).code = created.code;
    throw err;
  }

  let job = created.data;
  while (job.status === 'queued' || job.status === 'processing') {
    onStage?.(job.status, waited());
    await sleep(3000);
    if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
    const poll = await fetch(`/api/proxy/svg/jobs/${job.id}`, { signal });
    const body = (await poll.json().catch(() => ({}))) as Partial<ApiItem<SvgJob>> & { message?: string };
    if (!poll.ok || !body.data) throw new Error(body.message || `HTTP ${poll.status}`);
    job = body.data;
  }
  if (job.status === 'failed' || !job.result) throw new Error(job.error || 'فشل التحويل');
  return { id: job.result.attachment_id, url: job.result.url, sourceId: source.id, elements: job.result.elements };
}
