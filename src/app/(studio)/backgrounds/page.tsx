'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Image as ImageIcon, Plus, Trash2, Edit2, Box, Upload, Wand2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { PageLoading } from '@/components/ui/loading';
import { Modal } from '@/components/ui/modal';
import { SvgConvertDialog } from '@/components/studio/svg-convert-dialog';
import { useHealth } from '@/lib/hooks';
import { uploadAsset } from '@/lib/upload';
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
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [convertOpen, setConvertOpen] = useState(false);
  const { data: health } = useHealth();

  const onFile = async (file: File) => {
    setUploading(true);
    setUploadError('');
    try {
      const asset = await uploadAsset(file);
      setAttachmentId(asset.id);
      setThumb(asset.kind === 'model' ? '' : asset.thumbnail_url);
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : 'فشل الرفع');
    } finally {
      setUploading(false);
    }
  };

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
        {thumb && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="معاينة الخلفية" className="h-28 w-full rounded-lg object-cover" />
        )}
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-xs text-white hover:bg-white/20">
            <Upload className="h-4 w-4" />
            {uploading ? 'جاري الرفع…' : 'رفع صورة / SVG / نموذج GLB'}
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.gif,.svg,.glb,.gltf"
              className="hidden"
              disabled={uploading}
              onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void onFile(f); }}
            />
          </label>
          <Button type="button" variant="outline" size="sm" icon={<Wand2 className="h-4 w-4" />} onClick={() => setConvertOpen(true)}>
            تحويل صورة إلى SVG
          </Button>
          {attachmentId > 0 && <span className="text-xs text-emerald-300">ملف #{attachmentId}</span>}
        </div>
        {uploadError && <p role="alert" className="text-xs text-red-300">{uploadError}</p>}
      </div>
      <SvgConvertDialog
        open={convertOpen}
        onClose={() => setConvertOpen(false)}
        target="background"
        configured={health?.data?.svg_converter_configured}
        onAccept={asset => { setAttachmentId(asset.id); setThumb(asset.url); }}
      />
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
