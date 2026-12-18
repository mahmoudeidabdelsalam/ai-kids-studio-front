'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { assetUrl } from '@/lib/assets';
import { motionKind, type MotionKind } from '@/lib/motion';
import { sanitizeSvgMarkup } from '@/lib/svg-sanitize';
import { cn } from '@/lib/utils';

interface SvgPuppetProps {
  /** WordPress upload URL of a sanitized SVG. */
  url: string;
  /** Registered animation id; unknown ids fall back to idle. */
  animation?: string;
  paused?: boolean;
  className?: string;
}

/** Find a layer by id convention (head, mouth, arm-right …). */
function part(root: HTMLElement, ...names: string[]): SVGElement | null {
  for (const n of names) {
    const el = root.querySelector<SVGElement>(`[id="${n}"], [id^="${n}"], [id*="${n}"]`);
    if (el) return el;
  }
  return null;
}

function pivot(el: SVGElement, origin: string) {
  el.style.transformBox = 'fill-box';
  el.style.transformOrigin = origin;
}

const ease = 'ease-in-out';

/** Starts the Web Animations for one motion family; returns them for cleanup. */
function play(kind: MotionKind, wrapper: HTMLElement, reduce: boolean): Animation[] {
  if (reduce) return [];
  const loop = (el: Element, keyframes: Keyframe[], duration: number, easing = ease) =>
    el.animate(keyframes, { duration, iterations: Infinity, easing });

  const out: Animation[] = [];
  switch (kind) {
    case 'idle':
      out.push(loop(wrapper, [
        { transform: 'translateY(0) scale(1, 1)' },
        { transform: 'translateY(-1.5%) scale(1.01, 1.015)' },
        { transform: 'translateY(0) scale(1, 1)' },
      ], 2600));
      break;
    case 'walk':
      out.push(loop(wrapper, [
        { transform: 'translateY(0) rotate(-2deg)' },
        { transform: 'translateY(-3%) rotate(0deg)' },
        { transform: 'translateY(0) rotate(2deg)' },
        { transform: 'translateY(-3%) rotate(0deg)' },
        { transform: 'translateY(0) rotate(-2deg)' },
      ], 900));
      for (const side of ['leg-left', 'leg-right']) {
        const leg = part(wrapper, side);
        if (!leg) continue;
        pivot(leg, '50% 0%');
        const flip = side === 'leg-left' ? 1 : -1;
        out.push(loop(leg, [
          { transform: `rotate(${12 * flip}deg)` },
          { transform: `rotate(${-12 * flip}deg)` },
          { transform: `rotate(${12 * flip}deg)` },
        ], 900));
      }
      break;
    case 'talk': {
      const head = part(wrapper, 'head');
      const mouth = part(wrapper, 'mouth');
      if (head) {
        pivot(head, '50% 100%');
        out.push(loop(head, [
          { transform: 'rotate(-2.5deg)' }, { transform: 'rotate(2.5deg)' }, { transform: 'rotate(-2.5deg)' },
        ], 1100));
      }
      if (mouth) {
        pivot(mouth, '50% 50%');
        out.push(loop(mouth, [
          { transform: 'scale(1, 0.6)' }, { transform: 'scale(1.15, 2.4)' },
          { transform: 'scale(1, 0.8)' }, { transform: 'scale(1.1, 2)' }, { transform: 'scale(1, 0.6)' },
        ], 620, 'linear'));
      }
      // No head/mouth layer in this SVG: whole-body nod so "talk" still reads.
      out.push(loop(wrapper, [
        { transform: 'translateY(0) scale(1, 1)' },
        { transform: `translateY(-1%) scale(${mouth ? 1 : 1.03}, ${mouth ? 1 : 0.97})` },
        { transform: 'translateY(0) scale(1, 1)' },
      ], 620));
      break;
    }
    case 'wave': {
      const arm = part(wrapper, 'arm-right', 'arm-r', 'hand-right');
      if (arm) {
        pivot(arm, '50% 5%');
        out.push(loop(arm, [
          { transform: 'rotate(-140deg)' }, { transform: 'rotate(-115deg)' },
          { transform: 'rotate(-145deg)' }, { transform: 'rotate(-115deg)' }, { transform: 'rotate(-140deg)' },
        ], 1100));
      }
      out.push(loop(wrapper, [
        { transform: `rotate(${arm ? -1 : -3}deg)` }, { transform: `rotate(${arm ? 1 : 3}deg)` }, { transform: `rotate(${arm ? -1 : -3}deg)` },
      ], 1100));
      break;
    }
    case 'jump':
      out.push(loop(wrapper, [
        { transform: 'translateY(0) scale(1.04, 0.94)', offset: 0 },
        { transform: 'translateY(-26%) scale(0.97, 1.05)', offset: 0.45 },
        { transform: 'translateY(0) scale(1.05, 0.93)', offset: 0.85 },
        { transform: 'translateY(0) scale(1, 1)', offset: 1 },
      ], 1100, 'cubic-bezier(.3,.7,.4,1)'));
      break;
  }
  return out;
}

/**
 * Renders a sanitized SVG inline and animates it with the Web Animations API.
 * Layers named head / mouth / arm-right / leg-left / leg-right are animated
 * individually when present; any other SVG still moves as one body. The
 * animation set is exactly walk/talk/wave/jump/idle — unknown ids play idle.
 */
export function SvgPuppet({ url, animation, paused = false, className }: SvgPuppetProps) {
  const [markup, setMarkup] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loadedUrl, setLoadedUrl] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const kind = useMemo<MotionKind>(() => motionKind(animation) ?? 'idle', [animation]);
  const src = assetUrl(url);

  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    fetch(src)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((text) => {
        if (cancelled) return;
        const clean = sanitizeSvgMarkup(text);
        if (!clean) {
          setError('ملف SVG غير صالح');
          setMarkup(null);
        } else {
          setError('');
          setMarkup(clean);
        }
        setLoadedUrl(src);
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setError(`تعذّر تحميل الشخصية (${e.message})`);
        setMarkup(null);
        setLoadedUrl(src);
      });
    return () => {
      cancelled = true;
    };
  }, [src]);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || !markup || paused) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const anims = play(kind, el, reduce);
    return () => {
      anims.forEach((a) => a.cancel());
      // Parts keep inline pivots only; transforms are owned by the animations.
    };
  }, [markup, kind, paused]);

  if (!src) {
    return <div className={cn('flex items-center justify-center text-slate-500 text-xs', className)}>لا يوجد SVG</div>;
  }
  if (loadedUrl !== src && !error) {
    return (
      <div className={cn('flex items-center justify-center', className)}>
        <Loader2 className="w-5 h-5 text-violet-400 animate-spin" />
      </div>
    );
  }
  if (error || !markup) {
    return (
      <div className={cn('flex flex-col items-center justify-center gap-1 text-amber-300 text-xs text-center p-2', className)}>
        <AlertTriangle className="w-4 h-4" />
        {error || 'ملف SVG فارغ'}
      </div>
    );
  }
  return (
    <div
      ref={wrapperRef}
      className={cn('svg-puppet will-change-transform [&>svg]:w-full [&>svg]:h-full [&>svg]:overflow-visible', className)}
      // Markup comes from the plugin's sanitizer and is stripped again in the browser.
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
