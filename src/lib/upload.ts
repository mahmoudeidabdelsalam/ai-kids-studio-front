import type { ApiItem, UploadedAsset } from '@/types/studio';

/** Upload a file to the WordPress Media Library through the server-side proxy. */
export async function uploadAsset(file: File): Promise<UploadedAsset> {
  const fd = new FormData();
  fd.append('file', file);
  const res = await fetch('/api/upload', { method: 'POST', body: fd });
  const json = (await res.json().catch(() => ({}))) as Partial<ApiItem<UploadedAsset>> & { message?: string };
  if (!res.ok || !json.data) {
    throw new Error(json.message || `فشل الرفع (HTTP ${res.status})`);
  }
  return json.data;
}
