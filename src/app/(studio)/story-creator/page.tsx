'use client';

import { useState, Suspense, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen, Users, Image, Sparkles, Save, ArrowLeft, CheckCircle, AlertTriangle, Loader2, Plus,
} from 'lucide-react';
import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageLoading } from '@/components/ui/loading';
import { formatDuration } from '@/lib/utils';
import type {
  ApiList, ApiItem, Episode, Character, Background, PlanResult, ValidationIssue,
} from '@/types/studio';

// ─── Step indicator ──────────────────────────────────────────────────────────
function StepBar({ step }: { step: number }) {
  const steps = ['القصة', 'الشخصيات', 'الخلفيات', 'المشاهد'];
  return (
    <div className="flex items-center gap-0 mb-8">
      {steps.map((label, i) => (
        <div key={i} className="flex items-center flex-1 last:flex-none">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
            i < step ? 'bg-emerald-500/20 text-emerald-300' :
            i === step ? 'bg-violet-600/40 text-white border border-violet-500/60' :
            'text-slate-500'
          }`}>
            {i < step ? <CheckCircle className="w-3.5 h-3.5" /> : <span className="w-4 h-4 rounded-full border border-current flex items-center justify-center text-[10px]">{i + 1}</span>}
            {label}
          </div>
          {i < steps.length - 1 && <div className={`flex-1 h-px mx-2 ${i < step ? 'bg-emerald-500/30' : 'bg-white/10'}`} />}
        </div>
      ))}
    </div>
  );
}

// ─── Character selector tile ─────────────────────────────────────────────────
function CharTile({ char, selected, onToggle }: { char: Character; selected: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className={`flex items-center gap-3 p-3 rounded-xl border text-right transition-all w-full ${
        selected
          ? 'border-violet-500/60 bg-violet-500/10'
          : 'border-white/10 hover:border-white/20 bg-white/2 hover:bg-white/5'
      }`}
    >
      <div
        className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
        style={{ background: char.accent_color + '33' }}
      >
        {char.thumbnail_url ? (
          <img src={char.thumbnail_url} alt={char.name} className="w-full h-full object-cover rounded-lg" />
        ) : (
          <span className="text-lg">👤</span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-white text-sm">{char.name}</p>
        <p className="text-xs text-slate-400 truncate">{char.animations.length} حركة</p>
      </div>
      {selected && <CheckCircle className="w-4 h-4 text-violet-400 shrink-0" />}
    </button>
  );
}

// ─── Background selector tile ─────────────────────────────────────────────────
function BgTile({ bg, selected, onToggle }: { bg: Background; selected: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className={`flex flex-col rounded-xl border text-right transition-all overflow-hidden ${
        selected ? 'border-indigo-500/60 ring-1 ring-indigo-500/40' : 'border-white/10 hover:border-white/20'
      }`}
    >
      <div className="h-20 bg-slate-800 flex items-center justify-center">
        {bg.thumbnail_url ? (
          <img src={bg.thumbnail_url} alt={bg.name} className="w-full h-full object-cover" />
        ) : (
          <Image className="w-8 h-8 text-slate-600" />
        )}
      </div>
      <div className="p-2 flex items-center justify-between gap-2">
        <p className="font-medium text-white text-xs truncate">{bg.name}</p>
        {selected && <CheckCircle className="w-3.5 h-3.5 text-indigo-400 shrink-0" />}
      </div>
    </button>
  );
}

// ─── Validation summary ───────────────────────────────────────────────────────
function ValidationSummary({ issues }: { issues: ValidationIssue[] }) {
  if (issues.length === 0) {
    return (
      <div className="flex items-center gap-2 text-emerald-400 text-sm">
        <CheckCircle className="w-4 h-4" /> جميع المشاهد صحيحة
      </div>
    );
  }
  const errors = issues.filter(v => v.level === 'error');
  const warnings = issues.filter(v => v.level === 'warning');
  return (
    <div className="space-y-2">
      {errors.length > 0 && (
        <div className="flex items-center gap-2 text-red-400 text-sm">
          <AlertTriangle className="w-4 h-4" /> {errors.length} خطأ
        </div>
      )}
      {warnings.length > 0 && (
        <div className="flex items-center gap-2 text-amber-400 text-sm">
          <AlertTriangle className="w-4 h-4" /> {warnings.length} تحذير
        </div>
      )}
      {issues.map((v, i) => (
        <div key={i} className={`flex items-start gap-2 text-xs p-2 rounded-lg ${v.level === 'error' ? 'bg-red-500/10 text-red-300' : 'bg-amber-500/10 text-amber-300'}`}>
          {v.message}
        </div>
      ))}
    </div>
  );
}

// ─── Main creator ─────────────────────────────────────────────────────────────
function StoryCreatorInner({ episodeId }: { episodeId: number | null }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [storyText, setStoryText] = useState('');
  const [selectedChars, setSelectedChars] = useState<number[]>([]);
  const [selectedBgs, setSelectedBgs] = useState<number[]>([]);
  const [plan, setPlan] = useState<PlanResult | null>(null);
  const [planError, setPlanError] = useState('');
  const [currentEpisodeId, setCurrentEpisodeId] = useState<number | null>(episodeId);

  // Load episode if editing
  const { data: epData, isLoading: epLoading } = useQuery<ApiItem<Episode>>({
    queryKey: ['episode', episodeId],
    queryFn: () => fetch(`/api/proxy/episodes/${episodeId}`).then(r => r.json()),
    enabled: !!episodeId,
  });

  useEffect(() => {
    if (!epData?.data) return;
    const ep = epData.data;
    if (storyText === '') setStoryText(ep.story_text ?? '');
    if (selectedChars.length === 0 && ep.character_ids?.length) setSelectedChars(ep.character_ids);
    if (selectedBgs.length === 0 && ep.background_ids?.length) setSelectedBgs(ep.background_ids);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [epData]);

  const { data: charsData } = useQuery<ApiList<Character>>({
    queryKey: ['characters'],
    queryFn: () => fetch('/api/proxy/characters').then(r => r.json()),
  });

  const { data: bgsData } = useQuery<ApiList<Background>>({
    queryKey: ['backgrounds'],
    queryFn: () => fetch('/api/proxy/backgrounds').then(r => r.json()),
  });

  const chars = charsData?.data ?? [];
  const bgs = bgsData?.data ?? [];

  // Create episode mutation
  const createEpisode = useMutation({
    mutationFn: (name: string) =>
      fetch('/api/proxy/episodes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, story_text: storyText, character_ids: selectedChars, background_ids: selectedBgs }),
      }).then(r => r.json()),
    onSuccess: (d: any) => {
      setCurrentEpisodeId(d.data.id);
      qc.invalidateQueries({ queryKey: ['episodes'] });
    },
  });

  // Plan mutation
  const planMutation = useMutation({
    mutationFn: async () => {
      let epId = currentEpisodeId;
      if (!epId) {
        const name = storyText.substring(0, 30).trim() || 'قصة جديدة';
        const created = await createEpisode.mutateAsync(name);
        epId = created.data.id;
      }
      const res = await fetch(`/api/proxy/episodes/${epId}/plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          story_text: storyText,
          character_ids: selectedChars,
          background_ids: selectedBgs,
          save: true,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? 'خطأ في التخطيط');
      return data.data as PlanResult;
    },
    onSuccess: (result) => {
      setPlan(result);
      setStep(3);
      qc.invalidateQueries({ queryKey: ['episodes'] });
      qc.invalidateQueries({ queryKey: ['episode-scenes', result.episode_id] });
    },
    onError: (e: Error) => setPlanError(e.message),
  });

  const episodeName = epData?.data?.name ?? (storyText.substring(0, 30) || 'قصة جديدة');
  const canPlan = storyText.trim().length >= 20 && selectedChars.length > 0 && selectedBgs.length > 0;

  if (epLoading) return <PageLoading />;

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold gradient-text mb-1">منشئ القصص</h1>
          <p className="text-slate-400">{currentEpisodeId ? `تعديل: ${episodeName}` : 'قصة جديدة'}</p>
        </div>
        {currentEpisodeId && (
          <Link href={`/episode-preview?id=${currentEpisodeId}`}>
            <Button variant="secondary">معاينة الحلقة</Button>
          </Link>
        )}
      </div>

      <StepBar step={step} />

      {/* Step 0 — Story text */}
      {step === 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-violet-400" />
              اكتب قصتك بالعربية
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <textarea
              rows={10}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500 resize-none leading-8 text-base"
              placeholder="اكتب قصة بالعربية هنا... مثال: كان يا ما كان في قديم الزمان، بطة صغيرة اسمها نور..."
              dir="rtl"
              value={storyText}
              onChange={e => setStoryText(e.target.value)}
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500">{storyText.length} حرف — {storyText.trim().split(/\s+/).filter(Boolean).length} كلمة</span>
              {storyText.trim().length < 20 && storyText.length > 0 && (
                <span className="text-xs text-amber-400">النص قصير جداً (20 حرف كحد أدنى)</span>
              )}
            </div>
            <Button
              disabled={storyText.trim().length < 20}
              onClick={() => setStep(1)}
            >
              التالي: اختر الشخصيات
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Step 1 — Characters */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-400" />
              اختر الشخصيات ({selectedChars.length} محدد)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {chars.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-slate-400 mb-3">لا توجد شخصيات مسجّلة.</p>
                <Link href="/characters"><Button size="sm">إضافة شخصية</Button></Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {chars.map(char => (
                  <CharTile
                    key={char.id}
                    char={char}
                    selected={selectedChars.includes(char.id)}
                    onToggle={() => setSelectedChars(prev =>
                      prev.includes(char.id) ? prev.filter(id => id !== char.id) : [...prev, char.id],
                    )}
                  />
                ))}
              </div>
            )}
            <div className="flex gap-3 pt-2">
              <Button variant="ghost" onClick={() => setStep(0)}>رجوع</Button>
              <Button disabled={selectedChars.length === 0} onClick={() => setStep(2)}>
                التالي: اختر الخلفيات
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 2 — Backgrounds */}
      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Image className="w-5 h-5 text-blue-400" />
              اختر الخلفيات ({selectedBgs.length} محدد)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {bgs.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-slate-400 mb-3">لا توجد خلفيات مسجّلة.</p>
                <Link href="/backgrounds"><Button size="sm">إضافة خلفية</Button></Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {bgs.map(bg => (
                  <BgTile
                    key={bg.id}
                    bg={bg}
                    selected={selectedBgs.includes(bg.id)}
                    onToggle={() => setSelectedBgs(prev =>
                      prev.includes(bg.id) ? prev.filter(id => id !== bg.id) : [...prev, bg.id],
                    )}
                  />
                ))}
              </div>
            )}
            <div className="flex gap-3 pt-2">
              <Button variant="ghost" onClick={() => setStep(1)}>رجوع</Button>
              <Button
                disabled={selectedBgs.length === 0}
                icon={<Sparkles className="w-4 h-4" />}
                loading={planMutation.isPending}
                onClick={() => { setPlanError(''); planMutation.mutate(); }}
              >
                توليد المشاهد تلقائياً
              </Button>
            </div>
            {planError && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-red-300 text-sm">
                {planError}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Step 3 — Scenes result */}
      {step === 3 && plan && (
        <div className="space-y-4">
          <Card className="border-emerald-500/30 bg-emerald-500/5">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <CheckCircle className="w-5 h-5 text-emerald-400" />
                  <span className="font-semibold text-white">تم توليد {plan.scenes.length} مشاهد</span>
                  <Badge variant={plan.source === 'ai' ? 'purple' : 'info'}>
                    {plan.source === 'ai' ? '🤖 ذكاء اصطناعي' : '⚙️ تخطيط تلقائي'}
                  </Badge>
                </div>
                <p className="text-sm text-slate-400">
                  المدة الكلية: {formatDuration(plan.scenes.reduce((s, sc) => s + ((sc as any).duration ?? 0), 0))}
                </p>
              </div>
              <div className="flex gap-2">
                <Link href={`/scene-editor?id=${plan.episode_id}`}>
                  <Button variant="secondary">تحرير المشاهد</Button>
                </Link>
                <Link href={`/episode-preview?id=${plan.episode_id}`}>
                  <Button>معاينة الحلقة</Button>
                </Link>
              </div>
            </div>
          </Card>

          <ValidationSummary issues={plan.validation} />

          <div className="space-y-3">
            {plan.scenes.map((scene: any, i) => (
              <Card key={i} className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-violet-500/20 text-violet-300 flex items-center justify-center text-sm font-bold">
                      {i + 1}
                    </span>
                    <h3 className="font-semibold text-white">{scene.title}</h3>
                  </div>
                  <span className="text-xs text-slate-400">{scene.duration}ث</span>
                </div>
                {scene.dialogue?.length > 0 && (
                  <div className="space-y-1 mt-2">
                    {scene.dialogue.slice(0, 2).map((d: any, j: number) => (
                      <p key={j} className="text-xs text-slate-300 bg-white/5 rounded-lg px-3 py-2 leading-6">
                        «{d.text}»
                      </p>
                    ))}
                  </div>
                )}
                <div className="flex gap-2 mt-2 flex-wrap">
                  {scene.characters?.map((c: any, j: number) => (
                    <Badge key={j} variant="purple">{c.name}</Badge>
                  ))}
                </div>
              </Card>
            ))}
          </div>

          <Button variant="ghost" icon={<ArrowLeft className="w-4 h-4 rtl-flip" />} onClick={() => setStep(0)}>
            إعادة التخطيط
          </Button>
        </div>
      )}
    </div>
  );
}

function StoryCreatorContent() {
  const searchParams = useSearchParams();
  const idParam = searchParams.get('id');
  return <StoryCreatorInner episodeId={idParam ? parseInt(idParam) : null} />;
}

export default function StoryCreatorPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <StoryCreatorContent />
    </Suspense>
  );
}
