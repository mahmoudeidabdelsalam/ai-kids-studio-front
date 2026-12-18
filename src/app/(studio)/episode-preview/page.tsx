'use client';

import { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Play, Download, AlertTriangle, Clock, Layers, ChevronRight, Film,
} from 'lucide-react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageLoading } from '@/components/ui/loading';
import { ScenePlayer } from '@/components/studio/scene-player';
import { formatDuration } from '@/lib/utils';
import type { ApiItem, Episode, Scene, ValidationIssue, RenderJob } from '@/types/studio';

const jobStatusLabel: Record<string, string> = {
  not_configured: 'عامل التصيير غير مُفعَّل',
  queued: 'في قائمة الانتظار',
  processing: 'جاري التصيير...',
  completed: 'اكتمل',
  failed: 'فشل التصيير',
};
const jobStatusVariant: Record<string, 'default' | 'info' | 'warning' | 'success' | 'error'> = {
  not_configured: 'default',
  queued: 'info',
  processing: 'warning',
  completed: 'success',
  failed: 'error',
};

function EpisodePreviewInner({ episodeId }: { episodeId: number }) {
  const qc = useQueryClient();

  const { data: episodeData, isLoading: epLoading } = useQuery<ApiItem<Episode>>({
    queryKey: ['episode', episodeId],
    queryFn: () => fetch(`/api/proxy/episodes/${episodeId}`).then(r => r.json()),
  });

  const { data: scenesData, isLoading: scenesLoading } = useQuery<{
    ok: boolean;
    data: { scenes: Scene[]; validation: ValidationIssue[] };
  }>({
    queryKey: ['episode-scenes', episodeId],
    queryFn: () => fetch(`/api/proxy/episodes/${episodeId}/scenes`).then(r => r.json()),
  });

  const { data: jobsData } = useQuery<{ ok: boolean; data: RenderJob[] }>({
    queryKey: ['render-jobs', episodeId],
    queryFn: () => fetch(`/api/proxy/render-jobs?episode_id=${episodeId}`).then(r => r.json()),
    refetchInterval: 5000,
  });

  const createJob = useMutation({
    mutationFn: () =>
      fetch('/api/proxy/render-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ episode_id: episodeId }),
      }).then(r => r.json()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['render-jobs', episodeId] }),
  });

  if (epLoading || scenesLoading) return <PageLoading />;

  const episode = episodeData?.data;
  const scenes = scenesData?.data?.scenes ?? [];
  const validation = scenesData?.data?.validation ?? [];
  const latestJob = jobsData?.data?.[0];
  const errors = validation.filter(v => v.level === 'error');

  if (!episode) return (
    <Card className="text-center py-16">
      <p className="text-slate-400">تعذّر تحميل الحلقة.</p>
    </Card>
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link href="/episodes" className="text-slate-400 hover:text-white text-sm flex items-center gap-1">
              <ChevronRight className="w-4 h-4" /> الحلقات
            </Link>
          </div>
          <h1 className="text-3xl font-bold text-white">{episode.name}</h1>
          <div className="flex items-center gap-4 mt-2">
            <span className="text-sm text-slate-400 flex items-center gap-1">
              <Clock className="w-4 h-4" /> {formatDuration(episode.total_duration)}
            </span>
            <span className="text-sm text-slate-400 flex items-center gap-1">
              <Layers className="w-4 h-4" /> {scenes.length} مشهد
            </span>
          </div>
        </div>
        <div className="flex gap-3">
          <Link href={`/story-creator?id=${episode.id}`}>
            <Button variant="secondary">تحرير القصة</Button>
          </Link>
          <Button
            icon={<Play className="w-4 h-4" />}
            onClick={() => createJob.mutate()}
            loading={createJob.isPending}
            disabled={errors.length > 0}
          >
            طلب تصيير
          </Button>
        </div>
      </div>

      {/* Validation issues */}
      {validation.length > 0 && (
        <Card className="border-amber-500/30">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            <span className="font-semibold text-amber-300">تحذيرات التحقق ({validation.length})</span>
          </div>
          <div className="space-y-2">
            {validation.map((v, i) => (
              <div
                key={i}
                className={`flex items-start gap-2 text-sm p-2 rounded-lg ${
                  v.level === 'error' ? 'bg-red-500/10 text-red-300' : 'bg-amber-500/10 text-amber-300'
                }`}
              >
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{v.message}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Render job status */}
      {latestJob && (
        <Card>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Download className="w-5 h-5 text-indigo-400" />
              <div>
                <p className="font-semibold text-white">حالة التصيير</p>
                {latestJob.status === 'processing' && (
                  <div className="mt-1 flex items-center gap-2">
                    <div className="w-32 h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-violet-500 transition-all"
                        style={{ width: `${latestJob.progress}%` }}
                      />
                    </div>
                    <span className="text-xs text-slate-400">{latestJob.progress}%</span>
                  </div>
                )}
                {latestJob.error && (
                  <p className="text-xs text-slate-400 mt-1">{latestJob.error}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant={jobStatusVariant[latestJob.status] ?? 'default'}>
                {jobStatusLabel[latestJob.status] ?? latestJob.status}
              </Badge>
              {latestJob.output_url && (
                <a href={latestJob.output_url} target="_blank" rel="noreferrer">
                  <Button size="sm" icon={<Download className="w-4 h-4" />}>تنزيل الفيديو</Button>
                </a>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* In-browser preview player */}
      {scenes.length > 0 && (
        <Card>
          <ScenePlayer scenes={scenes} characters={episode.characters ?? []} backgrounds={episode.backgrounds ?? []} />
        </Card>
      )}

      {/* Scenes */}
      {scenes.length === 0 ? (
        <Card className="text-center py-16">
          <Layers className="w-12 h-12 text-slate-500 mx-auto mb-4" />
          <p className="text-slate-400 mb-4">لا توجد مشاهد. استخدم منشئ القصص لتخطيط الحلقة.</p>
          <Link href={`/story-creator?id=${episode.id}`}>
            <Button>فتح منشئ القصص</Button>
          </Link>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {scenes.map((scene, i) => {
            const sceneIssues = validation.filter(v => v.scene === scene.scene_number);
            return (
              <Card key={scene.id ?? i} className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500 font-mono">مشهد {scene.scene_number}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400">{scene.duration}ث</span>
                    <Badge variant="purple">{scene.transition}</Badge>
                  </div>
                </div>
                <h3 className="font-semibold text-white text-sm">{scene.name || scene.title}</h3>
                {scene.dialogue?.length > 0 && (
                  <div className="space-y-1">
                    {scene.dialogue.slice(0, 2).map((d, j) => (
                      <p key={j} className="text-xs text-slate-300 bg-white/5 rounded-lg px-3 py-2 leading-6">
                        «{d.text}»
                      </p>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-2 flex-wrap">
                  {scene.characters?.map((c, j) => (
                    <Badge key={j} variant="purple">{c.name}</Badge>
                  ))}
                  {scene.sfx?.map((s, j) => (
                    <Badge key={j} variant="default">🔊 {s}</Badge>
                  ))}
                </div>
                <div className="flex items-center gap-2 mt-auto pt-2 border-t border-white/5">
                  <span className="text-xs text-slate-400">📷 {scene.camera?.type ?? 'wide'}</span>
                  {sceneIssues.map((v, j) => (
                    <Badge key={j} variant={v.level === 'error' ? 'error' : 'warning'}>
                      {v.level === 'error' ? '⚠️' : '💡'} {v.code}
                    </Badge>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PreviewContent() {
  const searchParams = useSearchParams();
  const idParam = searchParams.get('id');

  if (!idParam) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-3xl font-bold gradient-text">معاينة الحلقة</h1>
        <Card className="text-center py-16">
          <Film className="w-12 h-12 text-slate-500 mx-auto mb-4" />
          <p className="text-slate-400 mb-4">اختر حلقة للمعاينة</p>
          <Link href="/episodes"><Button>مكتبة الحلقات</Button></Link>
        </Card>
      </div>
    );
  }

  return <EpisodePreviewInner episodeId={parseInt(idParam)} />;
}

export default function EpisodePreviewPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <PreviewContent />
    </Suspense>
  );
}
