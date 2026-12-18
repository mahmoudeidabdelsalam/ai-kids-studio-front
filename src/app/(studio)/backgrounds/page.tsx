'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Image as ImageIcon, Plus, Trash2, Edit2, Box, Upload, Wand2, Loader2, AlertTriangle } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { PageLoading } from '@/components/ui/loading';
import { Modal } from '@/components/ui/modal';
import { SvgBackground } from '@/components/studio/svg-background';
import { useHealth } from '@/lib/hooks';
import { uploadAsset } from '@/lib/upload';
import { convertImageToSvg } from '@/lib/convert-to-svg';
import type { ApiList, Background } from '@/types/studio';

function BackgroundCard({ bg, onEdit, onDelete }: { bg: Background; onEdit: () => void; onDelete: () => void }) {
  return (
    <Card className="flex flex-col gap-3 hover:border-indigo-500/40 transition-colors">
      <div className="relative w-full h-32 rounded-xl overflow-hidden bg-slate-800">
        {bg.thumbnail_url ? (
          <img src={bg.thumbnail_url} alt={bg.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            {bg.kind === 'model' ? (
              <Box className="w-10 h-10 text-slate-600" />
            ) : (
              <ImageIcon className="w-10 h-10 text-slate-600" />
            )}
          </div>
        )}
        <div className="absolute top-2 left-2 flex gap-1">
          <button onClick={onEdit} className="p-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-white transition-colors">
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button onClick={onDelete} className="p-1.5 rounded-lg bg-black/60 hover:bg-red-900/80 text-white hover:text-red-300 transition-colors">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div>
        <h3 className="font-bold text-white">{bg.name}</h3>
        {bg.description && <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{bg.description}</p>}
      </div>
      <div className="flex gap-2 flex-wrap">
        {bg.kind === 'model' && <Badge variant="purple" className="flex items-center gap-1"><Box className="w-3 h-3" /> نموذج 3D</Badge>}
        {bg.kind === 'image' && <Badge variant="info">صورة</Badge>}
        {bg.kind === 'svg' && <Badge variant="success" className="flex items-center gap-1"><Wand2 className="w-3 h-3" /> SVG متحرك</Badge>}
        {bg.tags.map(t => <Badge key={t}>{t}</Badge>)}
      </div>
    </Card>
  );
}

function BackgroundForm({ initial, onSave, onCancel }: {
  initial?: Partial<Background>;
  onSave: (data: Partial<Background>) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState({
    name: initial?.name ?? '',
    description: initial?.description ?? '',
    tags: (initial?.tags ?? []).join(', '),
  });
  const [attachmentId, setAttachmentId] = useState(initial?.attachment_id ?? 0);
  const [thumb, setThumb] = useState(initial?.thumbnail_url ?? '');
  const [isSvg, setIsSvg] = useState(initial?.kind === 'svg');
  const [busy, setBusy] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [notice, setNotice] = useState('');
  const { data: health } = useHealth();

  const RASTER = /\.(png|jpe?g|webp)$/i;

  const onFile = async (file: File) => {
    setBusy('جاري الرفع…');
    setUploadError('');
    setNotice('');
    try {
      // Raster image → Unlimited-SVG → animated SVG background.
      if (RASTER.test(file.name) && health?.data?.svg_converter_configured !== false) {
        let fallbackShown = false;
        try {
          const svg = await convertImageToSvg(file, {
            onUploaded: (src) => {
              // The original is already saved; keep it as the fallback while converting.
              setAttachmentId(src.id);
              setThumb(src.thumbnail_url);
              setIsSvg(false);
              fallbackShown = true;
            },
            onStage: (stage, waited) =>
              setBusy(
                stage === 'uploading' ? 'جاري رفع الصورة…'
                  : stage === 'queued' ? (waited >= 60 ? `المهمة في الانتظار منذ ${waited} ث — تأكد أن WP-Cron يعمل` : 'المهمة في قائمة الانتظار…')
                  : 'يتم تحويل الصورة إلى SVG… قد يستغرق عدة دقائق',
              ),
          });
          setAttachmentId(svg.id);
          setThumb(svg.url);
          setIsSvg(true);
          setNotice('تم تحويل الصورة إلى SVG وستتحرك الخلفية في المعاينة.');
        } catch (e) {
          if (!fallbackShown) throw e;
          setNotice(`تعذّر التحويل إلى SVG (${e instanceof Error ? e.message : 'خطأ'}). تم حفظ الصورة كخلفية ثابتة.`);
        }
        return;
      }
      const asset = await uploadAsset(file);
      setAttachmentId(asset.id);
      setThumb(asset.kind === 'model' ? '' : asset.thumbnail_url);
      setIsSvg(asset.kind === 'svg');
      if (RASTER.test(file.name)) setNotice('خدمة Unlimited-SVG غير مفعّلة، فتم حفظ الصورة كخلفية ثابتة.');
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : 'فشل الرفع');
    } finally {
      setBusy('');
    }
  };
  const uploading = busy !== '';

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1.5">اسم الخلفية *</label>
        <input
          className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
          placeholder="مثال: حديقة المنزل"
          value={form.name}
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1.5">الوصف</label>
        <textarea
          rows={3}
          className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 resize-none"
          placeholder="وصف مختصر للخلفية..."
          value={form.description}
          onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1.5">التصنيفات</label>
        <input
          className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
          placeholder="طبيعة، داخلي، خارجي"
          value={form.tags}
          onChange={e => setForm(f => ({ ...f, tags: e.target.value }))}
        />
      </div>
      <div className="space-y-3 rounded-xl bg-white/5 p-3">
        <p className="text-sm font-medium text-slate-300">ملف الخلفية</p>
        {isSvg && thumb ? (
          <SvgBackground url={thumb} className="h-32 w-full rounded-lg" />
        ) : thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="معاينة الخلفية" className="h-28 w-full rounded-lg object-cover" />
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <label className={`inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-xs text-white ${uploading ? 'opacity-60' : 'cursor-pointer hover:bg-white/20'}`}>
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {uploading ? busy : 'رفع صورة (تتحوّل إلى SVG متحرك) / SVG / GLB'}
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.gif,.svg,.glb,.gltf"
              className="hidden"
              disabled={uploading}
              onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void onFile(f); }}
            />
          </label>
          {attachmentId > 0 && <span className="text-xs text-emerald-300">{isSvg ? 'SVG متحرك' : 'ملف'} #{attachmentId}</span>}
        </div>
        {notice && <p className="flex items-start gap-1.5 text-xs text-slate-300"><Wand2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-300" />{notice}</p>}
        {uploadError && <p role="alert" className="text-xs text-red-300">{uploadError}</p>}
      </div>
      <div className="flex gap-3 pt-2">
        <Button
          disabled={uploading || !form.name.trim()}
          onClick={() => onSave({ ...form, tags: form.tags.split(',').map(t => t.trim()).filter(Boolean), attachment_id: attachmentId })}
        >
          {initial?.id ? 'حفظ التغييرات' : 'إضافة الخلفية'}
        </Button>
        <Button variant="ghost" onClick={onCancel}>إلغاء</Button>
      </div>
    </div>
  );
}

export default function BackgroundsPage() {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Background | null>(null);

  const { data, isLoading } = useQuery<ApiList<Background>>({
    queryKey: ['backgrounds'],
    queryFn: () => fetch('/api/proxy/backgrounds').then(r => r.json()),
  });

  const create = useMutation({
    mutationFn: (body: Partial<Background>) => fetch('/api/proxy/backgrounds', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['backgrounds'] }); setModalOpen(false); },
  });

  const update = useMutation({
    mutationFn: ({ id, ...body }: Partial<Background> & { id: number }) =>
      fetch(`/api/proxy/backgrounds/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['backgrounds'] }); setEditing(null); },
  });

  const del = useMutation({
    mutationFn: (id: number) => fetch(`/api/proxy/backgrounds/${id}`, { method: 'DELETE' }).then(r => r.json()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['backgrounds'] }),
  });

  if (isLoading) return <PageLoading />;
  const bgs = data?.data ?? [];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold gradient-text mb-1">الخلفيات</h1>
          <p className="text-slate-400">{bgs.length} خلفية مسجّلة</p>
        </div>
        <Button icon={<Plus className="w-4 h-4" />} onClick={() => setModalOpen(true)}>
          إضافة خلفية
        </Button>
      </div>

      {bgs.length === 0 ? (
        <EmptyState
          icon={ImageIcon}
          title="لا توجد خلفيات"
          description="أضف خلفيات لاستخدامها في مشاهد قصصك"
          action={{ label: 'إضافة خلفية', onClick: () => setModalOpen(true) }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {bgs.map(bg => (
            <BackgroundCard
              key={bg.id}
              bg={bg}
              onEdit={() => setEditing(bg)}
              onDelete={() => { if (confirm(`حذف "${bg.name}"؟`)) del.mutate(bg.id); }}
            />
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="إضافة خلفية جديدة">
        <BackgroundForm onSave={d => create.mutate(d)} onCancel={() => setModalOpen(false)} />
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="تعديل الخلفية">
        {editing && (
          <BackgroundForm
            initial={editing}
            onSave={d => update.mutate({ id: editing.id, ...d })}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>
    </div>
  );
}
