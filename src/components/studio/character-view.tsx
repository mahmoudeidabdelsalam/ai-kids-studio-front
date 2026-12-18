'use client';

import { User } from 'lucide-react';
import { assetUrl } from '@/lib/assets';
import { cn } from '@/lib/utils';
import type { Character } from '@/types/studio';
import { Model3DLazy } from './model-3d-lazy';
import { SvgPuppet } from './svg-puppet';

interface CharacterViewProps {
  character: Pick<Character, 'render_mode' | 'svg_url' | 'model_url' | 'accent_color' | 'name'>;
  animation?: string;
  clipName?: string;
  interactive?: boolean;
  paused?: boolean;
  onClips?: (clips: string[], playing: string | null) => void;
  className?: string;
}

/** One character, rendered by whatever its assets allow: 2D SVG puppet, 3D GLB, or a still image. */
export function CharacterView({ character, animation, clipName, interactive, paused, onClips, className }: CharacterViewProps) {
  switch (character.render_mode) {
    case '2d':
      return <SvgPuppet url={character.svg_url} animation={animation} paused={paused} className={className} />;
    case '3d':
      return (
        <Model3DLazy
          url={character.model_url}
          animation={animation}
          clipName={clipName}
          interactive={interactive}
          onClips={onClips}
          className={cn('w-full h-full', className)}
        />
      );
    case 'image':
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={assetUrl(character.model_url)} alt={character.name} className={cn('w-full h-full object-contain', className)} />
      );
    default:
      return (
        <div className={cn('flex items-center justify-center', className)}>
          <User className="w-1/3 h-1/3" style={{ color: character.accent_color }} />
        </div>
      );
  }
}
