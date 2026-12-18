'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Upload, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { uploadAsset } from '@/lib/upload';
import type { ApiItem, SvgJob } from '@/types/studio';
import { SvgPuppet } from './svg-puppet';

type Phase = 'pick' | 'uploading' | 'converting' | 'done' | 'error';

interface Props {
  open: boolean;
  onClose: () => void;
  target: 'character' | 'background';
  /** From the plugin health endpoint; false disables conversion and says why. */
  configured: boolean | undefined;
  /** Called when the user accepts the converted SVG. */
  onAccept: (asset: { id: number; url: string }) => void;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Upload an image → Unlimited-SVG conversion job on WordPress → compare →
 * accept. Nothing is attached to a character/background until accepted.
 */
export function SvgConvertDialog({ open, onClose, target, configured, onAccept }: Props) {
  const [phase, setPhase] = useState<Phase>('pick');
  const [file, setFile] = useState<File | null>(null);
  const [job, setJob] = useState<SvgJob | null>(null);
  const [error, setError] = useState('');
  const [waited, setWaited] = useState(0);
  const cancelled = useRef(false);

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => {
    cancelled.current = false;
    return () => { cancelled.current = true; };
  }, []);

  const reset = () => {
    setPhase('pick');
    setFile(null);
    setJob(null);
    setError('');
    setWaited(0);
  };

  const run = async (chosen: File) => {
    setFile(chosen);
    setError('');
    setPhase('uploading');
    const started = Date.now();
    try {
      const asset = await uploadAsset(chosen);
      if (asset.kind !== 'image') throw new Error('اختر صورة PNG أو JPG أو WebP');
      setPhase('converting');
      const res = await fetch('/api/proxy/svg/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source_attachment_id: asset.id, target }),
      });
      const created = (await res.json()) as Partial<ApiItem<SvgJob>> & { message?: string };
      if (!res.ok || !created.data) throw new Error(created.message || `HTTP ${res.status}`);
      let current = created.data;
      setJob(current);
      while (!cancelled.current && (current.status === 'queued' || current.status === 'processing')) {
        await sleep(3000);
        const poll = await fetch(`/api/proxy/svg/jobs/${current.id}`);
        const body = (await poll.json()) as Partial<ApiItem<SvgJob>> & { message?: string };
        if (!poll.ok || !body.data) throw new Error(body.message || `HTTP ${poll.status}`);
        current = body.data;
        setJob(current);
        setWaited(Math.round((Date.now() - started) / 1000));
      }
      if (cancelled.current) return;
      if (current.status === 'failed') throw new Error(current.error || 'فشل التحويل');
      setPhase('done');
    } catch (e) {
      if (cancelled.current) return;
      setError(e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
      setPhase('error');
    }
  };

  const title = target === 'character' ? 'تحويل صورة شخصية إلى SVG (2D)' : 'تحويل صورة خلفية إلى SVG';

  return (
    <Modal open={open} onClose={onClose} title={title} size="lg">
      {configured === false ? (
        <div className="space-y-3 text-sm">
          <div className="flex items-start gap-2 rounded-xl bg-amber-500/10 p-3 text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              خدمة Unlimited-SVG غير مُفعَّلة. أدخل رابط الـ endpoint (متوافق مع OpenAI، على خادم به كرت NVIDIA) في
              WordPress ← الحلقات ← إعدادات الاستوديو ← «Image → SVG». لا يتم تحويل أي شيء بدونها.
            </p>
          </div>
          <Button variant="ghost" onClick={onClose}>إغلاق</Button>
        </div>
      ) : (
        <div className="space-y-4">
          {(phase === 'pick' || phase === 'error') && (
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-white/15 p-8 text-center hover:border-violet-500/60">
              <Upload className="h-8 w-8 text-violet-400" />
              <span className="text-sm text-slate-300">اختر صورة (PNG / JPG / WebP) — يفضَّل خلفية شفافة أو بيضاء وشخصية واضحة</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void run(f);
                }}
              />
            </label>
          )}

          {phase === 'error' && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-red-500/10 p-3 text-sm text-red-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {(phase === 'uploading' || phase === 'converting') && (
            <div className="space-y-3 rounded-2xl bg-white/5 p-6 text-center" aria-live="polite">
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-violet-400" />
              <p className="text-sm text-white">
                {phase === 'uploading' ? 'جاري رفع الصورة…' : job?.status === 'queued' ? 'المهمة في قائمة الانتظار…' : 'يتم رسم الـ SVG… قد يستغرق عدة دقائق'}
              </p>
              {job?.status === 'queued' && waited >= 60 && (
                <p className="text-xs text-amber-300">
                  ما زالت المهمة في الانتظار بعد {waited} ثانية — تأكد أن WP-Cron يعمل (في الإنتاج شغّله من cron النظام).
                </p>
              )}
            </div>
          )}

          {phase === 'done' && job?.result && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <figure className="space-y-1">
                  <figcaption className="text-xs text-slate-400">الصورة الأصلية</figcaption>
                  <div className="flex aspect-[3/4] items-center justify-center rounded-xl bg-white/5 p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={preview} alt="الصورة الأصلية" className="max-h-full max-w-full object-contain" />
                  </div>
                </figure>
                <figure className="space-y-1">
                  <figcaption className="text-xs text-slate-400">SVG الناتج ({job.result.elements} عنصر)</figcaption>
                  <div className="flex aspect-[3/4] items-center justify-center rounded-xl bg-white/5 p-2">
                    <SvgPuppet url={job.result.url} animation="idle" className="h-full w-full" />
                  </div>
                </figure>
              </div>
              <p className="flex items-center gap-1.5 text-xs text-emerald-300">
                <CheckCircle2 className="h-4 w-4" /> اكتمل التحويل. راجع الناتج ثم اعتمده — لن يُربط بشيء قبل ذلك.
              </p>
              {job.result.layers.length > 0 && (
                <p className="text-xs text-slate-500">
                  الطبقات المسماة: {job.result.layers.join('، ')}. الأجزاء المسماة head / mouth / arm-right / leg-left / leg-right تتحرك منفصلة، وغيرها يتحرك كجسم واحد.
                </p>
              )}
              <div className="flex gap-3">
                <Button
                  icon={<Wand2 className="h-4 w-4" />}
                  onClick={() => {
                    onAccept({ id: job.result!.attachment_id, url: job.result!.url });
                    reset();
                    onClose();
                  }}
                >
                  اعتماد هذا الـ SVG
                </Button>
                <Button variant="secondary" onClick={reset}>إعادة المحاولة بصورة أخرى</Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
