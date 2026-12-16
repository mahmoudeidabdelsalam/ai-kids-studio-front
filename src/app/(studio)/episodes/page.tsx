'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Film, Plus, Trash2, Edit2, Clock, Layers, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { PageLoading } from '@/components/ui/loading';
import { Modal } from '@/components/ui/modal';
import { formatDate, formatDuration } from '@/lib/utils';
import type { ApiList, Episode } from '@/types/studio';

const statusLabel: Record<string, string> = { draft: 'مسودة', planned: 'مُخطَّط', ready: 'جاهز' };
const statusVariant: Record<string, string> = { draft: 'default', planned: 'info', ready: 'success' };

function EpisodeForm({ initial, onSave, onCancel }: {
  initial?: Partial<Episode>;
  onSave: (data: Partial<Episode>) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1.5">اسم الحلقة *</label>
        <input
          className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
          placeholder="مثال: مغامرة نور"
          value={name}
          onChange={e => setName(e.target.value)}
        />
      </div>
      <div className="flex gap-3 pt-2">
        <Button onClick={() => onSave({ name })}>
          {initial?.id ? 'حفظ' : 'إنشاء الحلقة'}
        </Button>
        <Button variant="ghost" onClick={onCancel}>إلغاء</Button>
      </div>
    </div>
  );
}

export default function EpisodesPage() {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Episode | null>(null);

  const { data, isLoading } = useQuery<ApiList<Episode>>({
    queryKey: ['episodes'],
    queryFn: () => fetch('/api/proxy/episodes').then(r => r.json()),
  });

  const create = useMutation({
    mutationFn: (body: Partial<Episode>) => fetch('/api/proxy/episodes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['episodes'] }); setModalOpen(false); },
  });

  const update = useMutation({
    mutationFn: ({ id, ...body }: Partial<Episode> & { id: number }) =>
      fetch(`/api/proxy/episodes/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['episodes'] }); setEditing(null); },
  });

  const del = useMutation({
    mutationFn: (id: number) => fetch(`/api/proxy/episodes/${id}`, { method: 'DELETE' }).then(r => r.json()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['episodes'] }),
  });

  if (isLoading) return <PageLoading />;
  const episodes = data?.data ?? [];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold gradient-text mb-1">مكتبة الحلقات</h1>
          <p className="text-slate-400">{episodes.length} حلقة</p>
        </div>
        <div className="flex gap-2">
          <Link href="/story-creator">
            <Button variant="secondary">منشئ القصص</Button>
          </Link>
          <Button icon={<Plus className="w-4 h-4" />} onClick={() => setModalOpen(true)}>
            حلقة جديدة
          </Button>
        </div>
      </div>

      {episodes.length === 0 ? (
        <EmptyState
          icon={Film}
          title="لا توجد حلقات"
          description="أنشئ حلقة وخطّط قصتها لتبدأ الإنتاج"
          action={{ label: 'إنشاء حلقة', onClick: () => setModalOpen(true) }}
        />
      ) : (
        <div className="space-y-3">
          {episodes.map(ep => (
            <Card key={ep.id} className="flex items-center justify-between hover:border-violet-500/40 transition-colors">
              <div className="flex items-center gap-4">
                <div className="w-11 h-11 rounded-xl bg-violet-500/20 flex items-center justify-center">
                  <Film className="w-5 h-5 text-violet-400" />
                </div>
                <div>
                  <p className="font-semibold text-white">{ep.name}</p>
                  <div className="flex items-center gap-4 mt-1">
                    <span className="text-xs text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {formatDuration(ep.total_duration)}
                    </span>
                    <span className="text-xs text-slate-400 flex items-center gap-1">
                      <Layers className="w-3 h-3" /> {ep.scene_count} مشهد
                    </span>
                    <span className="text-xs text-slate-400">{formatDate(ep.created_at)}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant={(statusVariant[ep.episode_status] ?? 'default') as any}>
                  {statusLabel[ep.episode_status] ?? ep.episode_status}
                </Badge>
                <Link href={`/story-creator?id=${ep.id}`}>
                  <Button variant="outline" size="sm">تحرير القصة</Button>
                </Link>
                <Link href={`/episode-preview?id=${ep.id}`}>
                  <Button variant="ghost" size="sm">معاينة</Button>
                </Link>
                <button onClick={() => setEditing(ep)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white">
                  <Edit2 className="w-4 h-4" />
                </button>
                <button onClick={() => { if (confirm('حذف الحلقة؟')) del.mutate(ep.id); }} className="p-1.5 rounded-lg hover:bg-red-500/20 text-slate-400 hover:text-red-400">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="إنشاء حلقة جديدة">
        <EpisodeForm onSave={d => create.mutate(d)} onCancel={() => setModalOpen(false)} />
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title="تعديل الحلقة">
        {editing && (
          <EpisodeForm
            initial={editing}
            onSave={d => update.mutate({ id: editing.id, ...d })}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>
    </div>
  );
}
