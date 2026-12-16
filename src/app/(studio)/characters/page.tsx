'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, Plus, Trash2, Edit2, Zap, User } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { PageLoading } from '@/components/ui/loading';
import { Modal } from '@/components/ui/modal';
import type { ApiList, Character } from '@/types/studio';

function CharacterCard({ char, onEdit, onDelete }: { char: Character; onEdit: () => void; onDelete: () => void }) {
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
        {char.model_url && <Badge variant="success">نموذج 3D</Badge>}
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
      <div className="flex gap-3 pt-2">
        <Button onClick={() => onSave({ ...form, tags: form.tags.split(',').map(t => t.trim()).filter(Boolean) })}>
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
              onDelete={() => { if (confirm(`حذف "${char.name}"؟`)) del.mutate(char.id); }}
            />
          ))}
        </div>
      )}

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
