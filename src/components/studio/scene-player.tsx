'use client';

import { useEffect, useReducer } from 'react';
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Background, Character, Scene } from '@/types/studio';
import { SceneStage } from './scene-stage';

interface PlayerState {
  index: number;
  elapsed: number;
  playing: boolean;
}

type PlayerAction =
  | { type: 'toggle' }
  | { type: 'select'; index: number }
  | { type: 'tick'; dt: number; durations: number[] };

function reducer(state: PlayerState, action: PlayerAction): PlayerState {
  switch (action.type) {
    case 'toggle':
      return { ...state, playing: !state.playing };
    case 'select':
      return { ...state, index: action.index, elapsed: 0 };
    case 'tick': {
      if (!state.playing) return state;
      const elapsed = state.elapsed + action.dt;
      const duration = action.durations[state.index] ?? 3;
      if (elapsed < duration) return { ...state, elapsed };
      if (state.index < action.durations.length - 1) return { ...state, index: state.index + 1, elapsed: 0 };
      return { index: 0, elapsed: 0, playing: false };
    }
  }
}

/** Plays an episode's scenes in order in the browser (preview only — not the rendered video). */
export function ScenePlayer({ scenes, characters, backgrounds }: { scenes: Scene[]; characters: Character[]; backgrounds: Background[] }) {
  const [state, dispatch] = useReducer(reducer, { index: 0, elapsed: 0, playing: false });
  const durations = scenes.map((s) => (s.duration > 0 ? s.duration : 3));

  useEffect(() => {
    if (!state.playing) return;
    const timer = setInterval(() => dispatch({ type: 'tick', dt: 0.1, durations }), 100);
    return () => clearInterval(timer);
    // durations is derived from scenes; re-arm only when playback toggles or scenes change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.playing, scenes]);

  const scene = scenes[Math.min(state.index, scenes.length - 1)];
  if (!scene) return null;
  const progress = Math.min(100, (state.elapsed / durations[state.index]) * 100);

  return (
    <div className="space-y-3">
      <SceneStage scene={scene} characters={characters} backgrounds={backgrounds} elapsed={state.elapsed} playing={state.playing} />
      <div className="h-1 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-violet-500 transition-all" style={{ width: `${progress}%` }} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" aria-label="المشهد السابق" disabled={state.index === 0} onClick={() => dispatch({ type: 'select', index: state.index - 1 })} icon={<SkipForward className="h-4 w-4" />} />
          <Button size="sm" onClick={() => dispatch({ type: 'toggle' })} icon={state.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}>
            {state.playing ? 'إيقاف مؤقت' : 'تشغيل المعاينة'}
          </Button>
          <Button size="sm" variant="ghost" aria-label="المشهد التالي" disabled={state.index >= scenes.length - 1} onClick={() => dispatch({ type: 'select', index: state.index + 1 })} icon={<SkipBack className="h-4 w-4" />} />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {scenes.map((s, i) => (
            <button
              key={s.id ?? i}
              onClick={() => dispatch({ type: 'select', index: i })}
              className={cn(
                'h-7 w-7 rounded-lg text-xs font-bold transition-colors',
                i === state.index ? 'bg-violet-600 text-white' : 'bg-white/10 text-slate-300 hover:bg-white/20',
              )}
              aria-label={`المشهد ${s.scene_number}`}
            >
              {s.scene_number}
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-slate-500">
        معاينة داخل المتصفح لتوزيع الشخصيات والحركة — الفيديو النهائي يُنتَج بواسطة عامل التصيير فقط.
      </p>
    </div>
  );
}
