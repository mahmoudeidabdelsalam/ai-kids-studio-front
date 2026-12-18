'use client';

import { useCallback, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, Plus, Trash2, Edit2, Zap, User, Eye, Upload, Wand2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { PageLoading } from '@/components/ui/loading';
import { Modal } from '@/components/ui/modal';
import { CharacterView } from '@/components/studio/character-view';
import { SvgConvertDialog } from '@/components/studio/svg-convert-dialog';
import { useHealth } from '@/lib/hooks';
import { motionKind } from '@/lib/motion';
import { uploadAsset } from '@/lib/upload';
import type { ApiList, Character } from '@/types/studio';

const modeLabel: Record<Character['render_mode'], string> = {
  '2d': 'SVG ثنائي الأبعاد',
  '3d': 'نموذج 3D',
  image: 'صورة ثابتة',
  none: 'بدون نموذج',
};

/** Live preview of a character with its registered animations. */
function CharacterPreview({ char }: { char: Character }) {
  const [animation, setAnimation] = useState(char.animations.includes('idle') ? 'idle' : (char.animations[0] ?? 'idle'));
  const [clips, setClips] = useState<{ names: string[]; playing: string | null }>({ names: [], playing: null });
  const onClips = useCallback((names: string[], playing: string | null) => setClips({ names, playing }), []);
  const unsupported2d = char.render_mode === '2d' && motionKind(animation) === null;
  const missing3d = char.render_mode === '3d' && clips.names.length > 0 && clips.playing === null;

  return (
    <div className="space-y-4">
      <div
        className="mx-auto aspect-[3/4] w-full max-w-xs rounded-2xl p-2"
        style={{ background: `radial-gradient(circle at 50% 40%, ${char.accent_color}44, transparent 70%)` }}
      >
        <CharacterView character={char} animation={animation} interactive onClips={onClips} className="h-full w-full" />
      </div>

      {char.animations.length > 0 ? (
        <div className="flex flex-wrap justify-center gap-2">
          {char.animations.map((a) => (
            <button
              key={a}
              onClick={() => setAnimation(a)}
              className={`rounded-full px-3 py-1 text-xs transition-colors ${a === animation ? 'bg-violet-600 text-white' : 'bg-white/10 text-slate-300 hover:bg-white/20'}`}
            >
              {a}
            </button>
          ))}
        </div>
      ) : (
        <p className="text-center text-xs text-slate-500">لا توجد حركات مسجّلة لهذه الشخصية. أضف حركات من لوحة WordPress.</p>
      )}

      {unsupported2d && (
        <p className="text-center text-xs text-amber-300">هذه الحركة ليست ضمن حركات عرائس 2D (سكون / مشي / حديث / تلويح / قفز)، لذلك تُعرض حركة السكون.</p>
      )}
      {missing3d && (
        <p className="text-center text-xs text-amber-300">النموذج لا يحتوي مقطعاً مطابقاً للحركة «{animation}». المقاطع الموجودة: {clips.names.join('، ')}.</p>
      )}
      {char.render_mode === '3d' && clips.names.length === 0 && (
        <p className="text-center text-xs text-slate-500">هذا النموذج لا يحتوي مقاطع حركة (animations)، فيُعرض ثابتاً.</p>
      )}
      {char.render_mode === '3d' && clips.names.length > 0 && (
        <p className="text-center text-xs text-slate-500">مقاطع النموذج: {clips.names.join('، ')} — اسحب للتدوير.</p>
      )}
    </div>
  );
}

function CharacterCard({ char, onEdit, onDelete, onPreview }: { char: Character; onEdit: () => void; onDelete: () => void; onPreview: () => void }) {
  return (
    <Card className="flex flex-col gap-3 hover:border-violet-500/40 transition-colors">
      <div className="flex items-start justify-between">
        <div
          className="w-14 h-14 rounded-xl flex items-center justify-center text-2xl"
          style={{ background: char.accent_color + '33', border: `2px solid ${char.accent_color}44` }}
        >
          {char.thumbnail_url ? (
            <img src={char.thumbnail_url} alt={char.name} className="w-full h-full object-cover rounded-xl" />
          ) : (
            <User className="w-7 h-7" style={{ color: char.accent_color }} />
          )}
        </div>
        <div className="flex gap-1">
          <button onClick={onPreview} aria-label="معاينة" className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors">
            <Eye className="w-4 h-4" />
          </button>
          <button onClick={onEdit} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors">
            <Edit2 className="w-4 h-4" />
          </button>
          <button onClick={onDelete} className="p-1.5 rounded-lg hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition-colors">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
      <div>
        <h3 className="font-bold text-white">{char.name}</h3>
        {char.description && <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{char.description}</p>}
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        {char.render_mode !== 'none' && <Badge variant={char.render_mode === '2d' ? 'purple' : 'success'}>{modeLabel[char.render_mode]}</Badge>}
        {char.animations.length > 0 && (
          <Badge variant="info" className="flex items-center gap-1">
            <Zap className="w-3 h-3" /> {char.animations.length} حركة
          </Badge>
        )}
        {char.tags.map(t => <Badge key={t}>{t}</Badge>)}
      </div>
    </Card>
  );
}

function CharacterForm({ initial, onSave, onCancel }: {
  initial?: Partial<Character>;
  onSave: (data: Partial<Character>) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState({
    name: initial?.name ?? '',
    description: initial?.description ?? '',
    accent_color: initial?.accent_color ?? '#6C5CE7',
    tags: (initial?.tags ?? []).join(', '),
  });
  const [modelId, setModelId] = useState(initial?.model_attachment_id ?? 0);
  const [modelName, setModelName] = useState(initial?.model_url ? decodeURIComponent(initial.model_url.split('/').pop() ?? '') : '');
  const [svgId, setSvgId] = useState(initial?.svg_attachment_id ?? 0);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [convertOpen, setConvertOpen] = useState(false);
  const { data: health } = useHealth();

  const onModelFile = async (file: File) => {
    setUploading(true);
    setUploadError('');
    try {
      const asset = await uploadAsset(file);
      if (asset.kind !== 'model') throw new Error('اختر ملف GLB أو glTF');
      setModelId(asset.id);
      setModelName(file.name);
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : 'فشل الرفع');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1.5">اسم الشخصية *</label>
        <input
          className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
          placeholder="مثال: نور"
          value={form.name}
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1.5">وصف الشخصية</label>
        <textarea
          rows={3}
          className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500 resize-none"
          placeholder="وصف مختصر للشخصية..."
          value={form.description}
          onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1.5">لون مميز</label>
        <div className="flex items-center gap-3">
          <input
            type="color"
            className="w-10 h-10 rounded-lg cursor-pointer bg-transparent border-0"
            value={form.accent_color}
            onChange={e => setForm(f => ({ ...f, accent_color: e.target.value }))}
          />
          <span className="text-sm text-slate-400">{form.accent_color}</span>
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1.5">التصنيفات (مفصولة بفاصلة)</label>
        <input
          className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
          placeholder="طفل، بطل، مرح"
          value={form.tags}
          onChange={e => setForm(f => ({ ...f, tags: e.target.value }))}
        />
      </div>
      <div className="space-y-3 rounded-xl bg-white/5 p-3">
        <p className="text-sm font-medium text-slate-300">شكل الشخصية</p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-xs text-white hover:bg-white/20">
            <Upload className="h-4 w-4" />
            {uploading ? 'جاري الرفع…' : 'رفع نموذج 3D (GLB / glTF)'}
            <input
              type="file"
              accept=".glb,.gltf,model/gltf-binary"
              className="hidden"
              disabled={uploading}
              onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void onModelFile(f); }}
            />
          </label>
          {modelId > 0 && <span className="text-xs text-emerald-300">{modelName || `ملف #${modelId}`}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" icon={<Wand2 className="h-4 w-4" />} onClick={() => setConvertOpen(true)}>
            تحويل صورة إلى SVG ثنائي الأبعاد
          </Button>
          {svgId > 0 && (
            <>
              <span className="text-xs text-emerald-300">SVG مُعتمد #{svgId}</span>
              <button type="button" onClick={() => setSvgId(0)} className="text-xs text-slate-400 underline hover:text-red-300">إزالة</button>
            </>
          )}
        </div>
        {uploadError && <p role="alert" className="text-xs text-red-300">{uploadError}</p>}
        <p className="text-xs text-slate-500">إذا وُجد SVG معتمد يُستخدم كعروسة 2D، وإلا يُستخدم نموذج الـ 3D.</p>
      </div>
      <SvgConvertDialog
        open={convertOpen}
        onClose={() => setConvertOpen(false)}
        target="character"
        configured={health?.data?.svg_converter_configured}
        onAccept={asset => setSvgId(asset.id)}
      />
      <div className="flex gap-3 pt-2">
        <Button
          disabled={uploading || !form.name.trim()}
          onClick={() => onSave({
            ...form,
            tags: form.tags.split(',').map(t => t.trim()).filter(Boolean),
            model_attachment_id: modelId,
            svg_attachment_id: svgId,
          })}
        >
          {initial?.id ? 'حفظ التغييرات' : 'إضافة الشخصية'}
        </Button>
        <Button variant="ghost" onClick={onCancel}>إلغاء</Button>
      </div>
    </div>
  );
}

export default function CharactersPage() {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Character | null>(null);
  const [previewing, setPreviewing] = useState<Character | null>(null);

  const { data, isLoading } = useQuery<ApiList<Character>>({
    queryKey: ['characters'],
    queryFn: () => fetch('/api/proxy/characters').then(r => r.json()),
  });

  const create = useMutation({
    mutationFn: (body: Partial<Character>) => fetch('/api/proxy/characters', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['characters'] }); setModalOpen(false); },
  });

  const update = useMutation({
    mutationFn: ({ id, ...body }: Partial<Character> & { id: number }) =>
      fetch(`/api/proxy/characters/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['characters'] }); setEditing(null); },
  });

  const del = useMutation({
    mutationFn: (id: number) => fetch(`/api/proxy/characters/${id}`, { method: 'DELETE' }).then(r => r.json()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['characters'] }),
  });

  if (isLoading) return <PageLoading />;
  const chars = data?.data ?? [];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold gradient-text mb-1">الشخصيات</h1>
          <p className="text-slate-400">{chars.length} شخصية مسجّلة</p>
        </div>
        <Button icon={<Plus className="w-4 h-4" />} onClick={() => setModalOpen(true)}>
          إضافة شخصية
        </Button>
      </div>

      {chars.length === 0 ? (
        <EmptyState
          icon={Users}
          title="لا توجد شخصيات"
          description="أضف شخصية لبدء إنشاء قصصك المتحركة"
          action={{ label: 'إضافة شخصية', onClick: () => setModalOpen(true) }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {chars.map(char => (
            <CharacterCard
              key={char.id}
              char={char}
              onEdit={() => setEditing(char)}
              onPreview={() => setPreviewing(char)}
              onDelete={() => { if (confirm(`حذف "${char.name}"؟`)) del.mutate(char.id); }}
            />
          ))}
        </div>
      )}

      <Modal open={!!previewing} onClose={() => setPreviewing(null)} title={previewing ? `معاينة: ${previewing.name}` : ''}>
        {previewing && <CharacterPreview key={previewing.id} char={previewing} />}
      </Modal>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="إضافة شخصية جديدة">
        <CharacterForm onSave={d => create.mutate(d)} onCancel={() => setModalOpen(false)} />
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="تعديل الشخصية">
        {editing && (
          <CharacterForm
            initial={editing}
            onSave={d => update.mutate({ id: editing.id, ...d })}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>
    </div>
  );
}
