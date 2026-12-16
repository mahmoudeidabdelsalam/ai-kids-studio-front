'use client';

import { useState, Suspense, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Save, Plus, Trash2, ArrowUp, ArrowDown, Camera, Users, MessageSquare, Clock, Layers,
} from 'lucide-react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageLoading } from '@/components/ui/loading';
import { formatDuration } from '@/lib/utils';
import type {
  Scene, ApiItem, Episode, ApiList, Character, Background, Animation, ValidationIssue,
} from '@/types/studio';

function SceneEditorInner({ episodeId }: { episodeId: number }) {
  const qc = useQueryClient();
  const [localScenes, setLocalScenes] = useState<Partial<Scene>[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const { data: epData } = useQuery<ApiItem<Episode>>({
    queryKey: ['episode', episodeId],
    queryFn: () => fetch(`/api/proxy/episodes/${episodeId}`).then(r => r.json()),
  });

  const { data: scenesData, isLoading } = useQuery<{
    ok: boolean;
    data: { scenes: Scene[]; validation: ValidationIssue[] };
  }>({
    queryKey: ['episode-scenes', episodeId],
    queryFn: () => fetch(`/api/proxy/episodes/${episodeId}/scenes`).then(r => r.json()),
  });

  const { data: charsData } = useQuery<ApiList<Character>>({
    queryKey: ['characters'],
    queryFn: () => fetch('/api/proxy/characters').then(r => r.json()),
  });

  const { data: bgsData } = useQuery<ApiList<Background>>({
    queryKey: ['backgrounds'],
    queryFn: () => fetch('/api/proxy/backgrounds').then(r => r.json()),
  });

  const { data: animsData } = useQuery<ApiList<Animation>>({
    queryKey: ['animations'],
    queryFn: () => fetch('/api/proxy/animations').then(r => r.json()),
  });

  // Seed local state once from query result
  useEffect(() => {
    if (scenesData?.data?.scenes && localScenes === null) {
      setLocalScenes(scenesData.data.scenes);
    }
  }, [scenesData, localScenes]);

  const episode = epData?.data;
  const workingScenes: Partial<Scene>[] = localScenes ?? scenesData?.data?.scenes ?? [];
  const validation = scenesData?.data?.validation ?? [];
  const chars = charsData?.data ?? [];
  const bgs = bgsData?.data ?? [];
  const anims = animsData?.data ?? [];

  const save = async () => {
    setSaving(true);
    setSaveError('');
    try {
      const res = await fetch(`/api/proxy/episodes/${episodeId}/scenes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenes: workingScenes }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? 'خطأ في الحفظ');
      qc.invalidateQueries({ queryKey: ['episode-scenes', episodeId] });
      qc.invalidateQueries({ queryKey: ['episode', episodeId] });
      setLocalScenes(data.data.scenes);
    } catch (e: any) {
      setSaveError(e.message);
    }
    setSaving(false);
  };

  const moveScene = (idx: number, dir: -1 | 1) => {
    const next = [...workingScenes];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setLocalScenes(next.map((s, i) => ({ ...s, scene_number: i + 1 })));
  };

  const updateScene = (idx: number, patch: Partial<Scene>) => {
    const next = [...workingScenes];
    next[idx] = { ...next[idx], ...patch };
    setLocalScenes(next);
  };

  const deleteScene = (idx: number) => {
    setLocalScenes(
      workingScenes.filter((_, i) => i !== idx).map((s, i) => ({ ...s, scene_number: i + 1 })),
    );
  };

  const addScene = () => {
    const bg = bgs[0];
    const char = chars[0];
    setLocalScenes([
      ...workingScenes,
      {
        scene_number: workingScenes.length + 1,
        title: `مشهد ${workingScenes.length + 1}`,
        duration: 4,
        background_id: bg?.id ?? 0,
        characters: char
          ? [{ character_id: char.id, name: char.name, animation_id: char.animations[0] ?? '', animation_name: '', position: [0, 0, 0], scale: 1 }]
          : [],
        dialogue: [],
        camera: { type: 'wide', position: [0, 2.5, 8], target: [0, 1, 0], zoom: 1 },
        transition: 'fade',
        sfx: [],
      },
    ]);
  };

  if (isLoading) return <PageLoading />;

  const totalDuration = workingScenes.reduce((s, sc) => s + ((sc as any).duration ?? 0), 0);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold gradient-text mb-1">محرر المشاهد</h1>
          <p className="text-slate-400">
            {episode?.name} — {workingScenes.length} مشهد — {formatDuration(totalDuration)}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" icon={<Plus className="w-4 h-4" />} onClick={addScene}>
            إضافة مشهد
          </Button>
          <Button icon={<Save className="w-4 h-4" />} loading={saving} onClick={save}>
            حفظ
          </Button>
        </div>
      </div>

      {saveError && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-red-300 text-sm">
          {saveError}
        </div>
      )}

      {workingScenes.length === 0 ? (
        <Card className="text-center py-16">
          <Layers className="w-12 h-12 text-slate-500 mx-auto mb-4" />
          <p className="text-slate-400 mb-4">لا توجد مشاهد. أضف مشهداً أو استخدم مولّد المشاهد.</p>
          <div className="flex gap-3 justify-center">
            <Button onClick={addScene} icon={<Plus className="w-4 h-4" />}>إضافة مشهد</Button>
            <Link href={`/scene-generator?id=${episodeId}`}>
              <Button variant="secondary">مولّد المشاهد</Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {workingScenes.map((scene, idx) => {
            const issues = validation.filter(v => v.scene === (scene as any).scene_number);
            const hasError = issues.some(v => v.level === 'error');
            return (
              <Card key={idx} className={`space-y-4 ${hasError ? 'border-red-500/30' : ''}`}>
                {/* Scene header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-lg bg-violet-500/20 text-violet-300 flex items-center justify-center text-sm font-bold">
                      {idx + 1}
                    </span>
                    <input
                      className="bg-transparent text-white font-semibold focus:outline-none border-b border-transparent focus:border-violet-500 transition-colors"
                      value={(scene as any).title ?? ''}
                      onChange={e => updateScene(idx, { title: e.target.value } as any)}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    {issues.slice(0, 1).map((v, j) => (
                      <Badge key={j} variant={v.level === 'error' ? 'error' : 'warning'} className="max-w-[200px] truncate">
                        {v.message}
                      </Badge>
                    ))}
                    <button onClick={() => moveScene(idx, -1)} className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white" title="أعلى"><ArrowUp className="w-4 h-4" /></button>
                    <button onClick={() => moveScene(idx, 1)} className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white" title="أسفل"><ArrowDown className="w-4 h-4" /></button>
                    <button onClick={() => deleteScene(idx)} className="p-1 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>

                {/* Duration / Background / Transition */}
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> المدة (ث)
                    </label>
                    <input
                      type="number" min={0.5} max={60} step={0.5}
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-violet-500"
                      value={(scene as any).duration ?? 4}
                      onChange={e => updateScene(idx, { duration: parseFloat(e.target.value) } as any)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">الخلفية</label>
                    <select
                      className="w-full bg-slate-800 border border-white/10 rounded-lg px-2 py-1.5 text-sm text-white focus:outline-none focus:border-violet-500"
                      value={(scene as any).background_id ?? 0}
                      onChange={e => updateScene(idx, { background_id: parseInt(e.target.value) } as any)}
                    >
                      <option value={0}>— اختر —</option>
                      {bgs.map(bg => <option key={bg.id} value={bg.id}>{bg.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">الانتقال</label>
                    <select
                      className="w-full bg-slate-800 border border-white/10 rounded-lg px-2 py-1.5 text-sm text-white focus:outline-none focus:border-violet-500"
                      value={(scene as any).transition ?? 'fade'}
                      onChange={e => updateScene(idx, { transition: e.target.value as any })}
                    >
                      {['none', 'fade', 'slide', 'zoom'].map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Camera */}
                <div>
                  <label className="block text-xs text-slate-400 mb-2 flex items-center gap-1">
                    <Camera className="w-3 h-3" /> نوع الكاميرا
                  </label>
                  <div className="flex gap-2 flex-wrap">
                    {(['wide', 'front', 'close', 'side', 'top'] as const).map(type => (
                      <button
                        key={type}
                        onClick={() => updateScene(idx, { camera: { ...((scene as any).camera ?? {}), type } } as any)}
                        className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                          (scene as any).camera?.type === type
                            ? 'bg-violet-600 text-white'
                            : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Characters */}
                <div>
                  <label className="block text-xs text-slate-400 mb-2 flex items-center gap-1">
                    <Users className="w-3 h-3" /> الشخصيات
                  </label>
                  <div className="space-y-2">
                    {((scene as any).characters ?? []).map((c: any, ci: number) => {
                      const compatibleAnims = anims.filter(
                        a => a.is_universal || a.character_ids.includes(c.character_id),
                      );
                      return (
                        <div key={ci} className="flex items-center gap-2 bg-white/5 rounded-xl p-2">
                          <select
                            className="bg-slate-800 border border-white/10 rounded-lg px-2 py-1 text-xs text-white focus:outline-none"
                            value={c.character_id}
                            onChange={e => {
                              const next = [...((scene as any).characters ?? [])];
                              next[ci] = { ...next[ci], character_id: parseInt(e.target.value) };
                              updateScene(idx, { characters: next } as any);
                            }}
                          >
                            {chars.map(ch => <option key={ch.id} value={ch.id}>{ch.name}</option>)}
                          </select>
                          <select
                            className="bg-slate-800 border border-white/10 rounded-lg px-2 py-1 text-xs text-white focus:outline-none flex-1"
                            value={c.animation_id}
                            onChange={e => {
                              const next = [...((scene as any).characters ?? [])];
                              next[ci] = { ...next[ci], animation_id: e.target.value };
                              updateScene(idx, { characters: next } as any);
                            }}
                          >
                            <option value="">— حركة —</option>
                            {compatibleAnims.map(a => (
                              <option key={a.animation_id} value={a.animation_id}>{a.name}</option>
                            ))}
                          </select>
                          <button
                            onClick={() => {
                              const next = ((scene as any).characters ?? []).filter((_: any, i: number) => i !== ci);
                              updateScene(idx, { characters: next } as any);
                            }}
                            className="p-1 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                    <button
                      onClick={() => {
                        const char = chars[0];
                        if (!char) return;
                        updateScene(idx, {
                          characters: [
                            ...((scene as any).characters ?? []),
                            {
                              character_id: char.id,
                              name: char.name,
                              animation_id: char.animations[0] ?? '',
                              animation_name: '',
                              position: [0, 0, 0],
                              scale: 1,
                            },
                          ],
                        } as any);
                      }}
                      className="text-xs text-violet-400 hover:text-violet-300 flex items-center gap-1 mt-1"
                    >
                      <Plus className="w-3 h-3" /> إضافة شخصية
                    </button>
                  </div>
                </div>

                {/* Dialogue */}
                <div>
                  <label className="block text-xs text-slate-400 mb-2 flex items-center gap-1">
                    <MessageSquare className="w-3 h-3" /> الحوار
                  </label>
                  <div className="space-y-2">
                    {((scene as any).dialogue ?? []).map((d: any, di: number) => (
                      <div key={di} className="flex items-center gap-2">
                        <select
                          className="bg-slate-800 border border-white/10 rounded-lg px-2 py-1 text-xs text-white focus:outline-none w-28 shrink-0"
                          value={d.character_id}
                          onChange={e => {
                            const next = [...((scene as any).dialogue ?? [])];
                            next[di] = { ...next[di], character_id: parseInt(e.target.value) };
                            updateScene(idx, { dialogue: next } as any);
                          }}
                        >
                          <option value={0}>راوٍ</option>
                          {chars.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                        <input
                          className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-1 text-sm text-white focus:outline-none focus:border-violet-500"
                          placeholder="نص الحوار..."
                          value={d.text}
                          dir="rtl"
                          onChange={e => {
                            const next = [...((scene as any).dialogue ?? [])];
                            next[di] = { ...next[di], text: e.target.value };
                            updateScene(idx, { dialogue: next } as any);
                          }}
                        />
                        <button
                          onClick={() =>
                            updateScene(idx, {
                              dialogue: ((scene as any).dialogue ?? []).filter((_: any, i: number) => i !== di),
                            } as any)
                          }
                          className="p-1 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={() =>
                        updateScene(idx, {
                          dialogue: [...((scene as any).dialogue ?? []), { character_id: 0, text: '' }],
                        } as any)
                      }
                      className="text-xs text-violet-400 hover:text-violet-300 flex items-center gap-1 mt-1"
                    >
                      <Plus className="w-3 h-3" /> إضافة سطر حوار
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SceneEditorContent() {
  const searchParams = useSearchParams();
  const idParam = searchParams.get('id');

  if (!idParam) {
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-bold gradient-text">محرر المشاهد</h1>
        <Card className="text-center py-16">
          <p className="text-slate-400">اختر حلقة أولاً</p>
          <Link href="/episodes" className="mt-4 inline-block">
            <Button>مكتبة الحلقات</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return <SceneEditorInner episodeId={parseInt(idParam)} />;
}

export default function SceneEditorPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <SceneEditorContent />
    </Suspense>
  );
}
