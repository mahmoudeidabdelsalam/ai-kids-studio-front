'use client';

import { useMemo } from 'react';
import { assetUrl } from '@/lib/assets';
import { motionKind } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { SvgBackground } from './svg-background';
import type { Background, Character, Scene } from '@/types/studio';
import { CharacterView } from './character-view';
import { Model3DLazy } from './model-3d-lazy';

interface SceneStageProps {
  scene: Scene;
  characters: Character[];
  backgrounds: Background[];
  /** Seconds since the scene started (drives which dialogue line is shown). */
  elapsed: number;
  playing: boolean;
  className?: string;
}

const CAMERA_FACTOR: Record<string, number> = { wide: 1, front: 1.15, side: 1.1, close: 1.5, top: 1, custom: 1 };

/** Stable pleasant gradient for scenes without a background. */
const FALLBACKS = [
  'linear-gradient(180deg,#3b82f6 0%,#93c5fd 55%,#86efac 55%,#22c55e 100%)',
  'linear-gradient(180deg,#f59e0b 0%,#fde68a 55%,#a7f3d0 55%,#34d399 100%)',
  'linear-gradient(180deg,#6366f1 0%,#c4b5fd 55%,#fbcfe8 55%,#f472b6 100%)',
];

/**
 * Browser preview of one scene: a layered 2.5D stage. Each character is drawn
 * by its own renderer (2D SVG puppet, 3D GLB canvas or still image). This is a
 * preview only — the final MP4 comes from the render worker.
 */
export function SceneStage({ scene, characters, backgrounds, elapsed, playing, className }: SceneStageProps) {
  const background = backgrounds.find((b) => b.id === scene.background_id);
  const lines = scene.dialogue ?? [];
  const duration = scene.duration > 0 ? scene.duration : 3;
  const lineIndex = lines.length ? Math.min(lines.length - 1, Math.floor(elapsed / (duration / lines.length))) : -1;
  const line = lineIndex >= 0 && playing ? lines[lineIndex] : null;

  const camera = scene.camera;
  const zoom = Math.min(3, Math.max(0.8, (camera?.zoom || 1) * (CAMERA_FACTOR[camera?.type ?? 'wide'] ?? 1)));
  const fallback = useMemo(() => FALLBACKS[(scene.background_id || 0) % FALLBACKS.length], [scene.background_id]);

  return (
    <div className={cn('relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-slate-900', className)} dir="ltr">
      <div
        className="absolute inset-0 transition-transform duration-700"
        style={{ transform: `scale(${zoom})`, transformOrigin: camera?.type === 'close' ? '50% 70%' : '50% 60%' }}
      >
        {background?.kind === 'svg' && background.attachment_url ? (
          <SvgBackground url={background.attachment_url} paused={!playing} className="absolute inset-0" />
        ) : background?.kind === 'image' && background.attachment_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={assetUrl(background.attachment_url)} alt={background.name} className="absolute inset-0 h-full w-full object-cover" />
        ) : background?.kind === 'model' && background.attachment_url ? (
          <Model3DLazy url={background.attachment_url} className="absolute inset-0" />
        ) : (
          <div className="absolute inset-0" style={{ background: fallback }} />
        )}

        {scene.characters?.map((sc, i) => {
          const character = characters.find((c) => c.id === sc.character_id);
          if (!character) return null;
          const [x = 0, y = 0] = sc.position ?? [0, 0, 0];
          const left = Math.min(90, Math.max(10, 50 + x * 14));
          const height = 66 * (sc.scale > 0 ? sc.scale : 1);
          const speaking = line?.character_id === character.id;
          // Switch to a talk clip only if one is REGISTERED for this character.
          const talkId = character.animations.find((a) => motionKind(a) === 'talk');
          const animation = speaking && talkId ? talkId : sc.animation_id;
          return (
            <div
              key={`${sc.character_id}-${i}`}
              className="absolute"
              style={{
                left: `${left}%`,
                bottom: `${3 + y * 10}%`,
                height: `${height}%`,
                aspectRatio: '3 / 4',
                transform: 'translateX(-50%)',
                zIndex: 10 + i,
              }}
            >
              <CharacterView character={character} animation={animation} paused={!playing} className="h-full w-full" />
            </div>
          );
        })}
      </div>

      {line && (
        <div className="absolute inset-x-4 bottom-3 z-30 rounded-xl bg-black/65 px-4 py-2 text-center text-white backdrop-blur-sm" dir="rtl">
          <span className="me-2 text-xs font-bold text-violet-300">
            {characters.find((c) => c.id === line.character_id)?.name}:
          </span>
          <span className="text-sm leading-7">{line.text}</span>
        </div>
      )}
    </div>
  );
}
