'use client';

import { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Sparkles, RefreshCw, CheckCircle, AlertTriangle, Layers, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageLoading } from '@/components/ui/loading';
import { formatDuration } from '@/lib/utils';
import type { ApiItem, Episode, ApiList, Character, Background, PlanResult, ValidationIssue } from '@/types/studio';

function ValidationPanel({ issues }: { issues: ValidationIssue[] }) {
  if (issues.length === 0) {
    return (
      <div className="flex items-center gap-2 text-emerald-400 text-sm py-2">
        <CheckCircle className="w-4 h-4" /> جميع المشاهد صحيحة
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {issues.map((v, i) => (
        <div
          key={i}
          className={`flex items-start gap-2 text-xs p-2 rounded-lg ${
            v.level === 'error' ? 'bg-red-500/10 text-red-300' : 'bg-amber-500/10 text-amber-300'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>مشهد {v.scene}: {v.message}</span>
        </div>
      ))}
    </div>
  );
}

function SceneGeneratorInner({ episodeId }: { episodeId: number }) {
  const qc = useQueryClient();
  const [plan, setPlan] = useState<PlanResult | null>(null);
  const [error, setError] = useState('');

  const { data: epData, isLoading: epLoading } = useQuery<ApiItem<Episode>>({
    queryKey: ['episode', episodeId],
    queryFn: () => fetch(`/api/proxy/episodes/${episodeId}`).then(r => r.json()),
  });

  const episode = epData?.data;

  const planMutation = useMutation({
    mutationFn: () =>
      fetch(`/api/proxy/episodes/${episodeId}/plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          story_text: episode?.story_text,
          character_ids: episode?.character_ids,
          background_ids: episode?.background_ids,
          save: true,
        }),
      }).then(r => r.json()),
    onSuccess: (d: any) => {
      if (!d.ok) { setError(d.message ?? 'خطأ في التخطيط'); return; }
      setPlan(d.data);
      qc.invalidateQueries({ queryKey: ['episode-scenes', episodeId] });
      qc.invalidateQueries({ queryKey: ['episode', episodeId] });
    },
    onError: (e: Error) => setError(e.message),
  });

  if (epLoading) return <PageLoading />;
  if (!episode) return null;

  const hasStory = (episode.story_text ?? '').trim().length >= 20;
  const hasChars = (episode.character_ids ?? []).length > 0;
  const hasBgs = (episode.background_ids ?? []).length > 0;
  const canGenerate = hasStory && hasChars && hasBgs;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold gradient-text mb-1">مولّد المشاهد التلقائي</h1>
          <p className="text-slate-400">{episode.name}</p>
        </div>
        <Link href={`/story-creator?id=${episodeId}`}>
          <Button variant="secondary">تعديل القصة</Button>
        </Link>
      </div>

      {/* Episode info */}
      <Card>
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center">
            <p className="text-2xl font-bold text-white">{(episode.story_text ?? '').trim().split(/\s+/).filter(Boolean).length}</p>
            <p className="text-xs text-slate-400">كلمة</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-white">{(episode.character_ids ?? []).length}</p>
            <p className="text-xs text-slate-400">شخصية</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-white">{(episode.background_ids ?? []).length}</p>
            <p className="text-xs text-slate-400">خلفية</p>
          </div>
        </div>
      </Card>

      {/* Checklist */}
      {!canGenerate && (
        <Card className="border-amber-500/30">
          <CardHeader><CardTitle className="text-amber-300 text-base">المتطلبات الناقصة</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {!hasStory && (
              <div className="flex items-center gap-2 text-sm text-slate-300">
                <span className="w-5 h-5 rounded-full bg-red-500/20 flex items-center justify-center text-xs text-red-400">✕</span>
                نص القصة (20 حرف على الأقل)
                <Link href={`/story-creator?id=${episodeId}`} className="text-violet-400 hover:text-violet-300 mr-auto">إضافة ←</Link>
              </div>
            )}
            {!hasChars && (
              <div className="flex items-center gap-2 text-sm text-slate-300">
                <span className="w-5 h-5 rounded-full bg-red-500/20 flex items-center justify-center text-xs text-red-400">✕</span>
                شخصية واحدة على الأقل
                <Link href="/characters" className="text-violet-400 hover:text-violet-300 mr-auto">إضافة ←</Link>
              </div>
            )}
            {!hasBgs && (
              <div className="flex items-center gap-2 text-sm text-slate-300">
                <span className="w-5 h-5 rounded-full bg-red-500/20 flex items-center justify-center text-xs text-red-400">✕</span>
                خلفية واحدة على الأقل
                <Link href="/backgrounds" className="text-violet-400 hover:text-violet-300 mr-auto">إضافة ←</Link>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Generate button */}
      <div className="flex gap-3">
        <Button
          icon={<Sparkles className="w-4 h-4" />}
          disabled={!canGenerate}
          loading={planMutation.isPending}
          onClick={() => { setError(''); planMutation.mutate(); }}
          size="lg"
        >
          {plan ? 'إعادة التوليد' : 'توليد المشاهد'}
        </Button>
        {plan && (
          <Link href={`/scene-editor?id=${episodeId}`}>
            <Button variant="secondary" size="lg">تحرير المشاهد</Button>
          </Link>
        )}
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-red-300 text-sm">{error}</div>
      )}

      {/* Result */}
      {plan && (
        <div className="space-y-4">
          <Card className="border-emerald-500/30 bg-emerald-500/5">
            <div className="flex items-center gap-3">
              <CheckCircle className="w-5 h-5 text-emerald-400" />
              <div>
                <p className="font-semibold text-white">تم توليد {plan.scenes.length} مشاهد وحفظها</p>
                <p className="text-sm text-slate-400">
                  المدة الإجمالية: {formatDuration(plan.scenes.reduce((s, sc: any) => s + (sc.duration ?? 0), 0))}
                </p>
              </div>
              <Badge variant={plan.source === 'ai' ? 'purple' : 'info'} className="mr-auto">
                {plan.source === 'ai' ? '🤖 ذكاء اصطناعي' : '⚙️ تخطيط تلقائي'}
              </Badge>
            </div>
          </Card>

          <ValidationPanel issues={plan.validation} />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {plan.scenes.map((scene: any, i) => (
              <Card key={i} className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">مشهد {i + 1}</span>
                  <span className="text-xs text-slate-400">{scene.duration}ث</span>
                </div>
                <h3 className="font-semibold text-white text-sm leading-tight">{scene.title}</h3>
                {scene.dialogue?.length > 0 && (
                  <p className="text-xs text-slate-300 bg-white/5 rounded-lg px-3 py-2 leading-6">
                    «{scene.dialogue[0].text}»
                  </p>
                )}
                <div className="flex gap-1.5 flex-wrap">
                  {scene.characters?.map((c: any, j: number) => (
                    <Badge key={j} variant="purple" className="text-xs">{c.name}</Badge>
                  ))}
                  <Badge variant="default" className="text-xs">📷 {scene.camera?.type ?? 'wide'}</Badge>
                </div>
              </Card>
            ))}
          </div>

          <div className="flex gap-3">
            <Link href={`/scene-editor?id=${episodeId}`}>
              <Button icon={<Layers className="w-4 h-4" />}>تحرير المشاهد</Button>
            </Link>
            <Link href={`/episode-preview?id=${episodeId}`}>
              <Button variant="secondary">معاينة الحلقة</Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function SceneGeneratorContent() {
  const searchParams = useSearchParams();
  const idParam = searchParams.get('id');

  if (!idParam) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-3xl font-bold gradient-text">مولّد المشاهد التلقائي</h1>
        <Card className="text-center py-16">
          <Sparkles className="w-12 h-12 text-slate-500 mx-auto mb-4" />
          <p className="text-slate-400 mb-4">اختر حلقة لتوليد مشاهدها</p>
          <Link href="/episodes"><Button>مكتبة الحلقات</Button></Link>
        </Card>
      </div>
    );
  }

  return <SceneGeneratorInner episodeId={parseInt(idParam)} />;
}

export default function SceneGeneratorPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <SceneGeneratorContent />
    </Suspense>
  );
}
