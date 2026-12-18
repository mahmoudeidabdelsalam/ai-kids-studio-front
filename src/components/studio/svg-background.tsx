'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { assetUrl } from '@/lib/assets';
import { sanitizeSvgMarkup } from '@/lib/svg-sanitize';
import { cn } from '@/lib/utils';

interface SvgBackgroundProps {
  /** WordPress upload URL of a sanitized SVG. */
  url: string;
  paused?: boolean;
  className?: string;
}

type Role = 'cloud' | 'sun' | 'water' | 'sway' | 'twinkle' | 'drift' | 'bob';

/** Layer-name hints. Redrawn SVGs usually have no ids, so this is optional. */
const ROLE_HINTS: [RegExp, Role][] = [
  [/cloud|سحاب/i, 'cloud'],
  [/sun|moon|شمس|قمر/i, 'sun'],
  [/water|sea|river|lake|wave|ocean|بحر|ماء|نهر/i, 'water'],
  [/tree|grass|leaf|plant|flower|bush|شجر|عشب|ورد/i, 'sway'],
  [/star|نجم/i, 'twinkle'],
  [/bird|butterfly|طير|فراش/i, 'drift'],
];

const MAX_ANIMATED = 36;

/** Descend through single-child wrappers until a level with several layers. */
function layersOf(svg: SVGSVGElement): SVGGraphicsElement[] {
  let level: Element[] = Array.from(svg.children);
  for (let depth = 0; depth < 4; depth++) {
    const drawable = level.filter((e) => !/^(defs|style|title|desc|metadata|linearGradient|radialGradient|clipPath|mask|filter|symbol)$/i.test(e.tagName));
    if (drawable.length >= 4 || drawable.length === 0) return drawable as SVGGraphicsElement[];
    const next = drawable.flatMap((e) => (e.tagName.toLowerCase() === 'g' ? Array.from(e.children) : [e]));
    if (next.length === drawable.length && next.every((n, i) => n === drawable[i])) return drawable as SVGGraphicsElement[];
    level = next;
  }
  return level as SVGGraphicsElement[];
}

function roleOf(el: Element): Role | null {
  const label = `${el.id} ${el.getAttribute('class') ?? ''} ${el.getAttribute('data-name') ?? ''}`;
  for (const [re, role] of ROLE_HINTS) if (re.test(label)) return role;
  return null;
}

/**
 * Animates a redrawn background SVG. Because the model returns a flat drawing
 * (no rig), motion is generic and depth-based: the whole picture gets a slow
 * camera drift, and each top-level layer gets a small parallax sway that grows
 * toward the foreground (later in paint order). Layers whose id/class names a
 * cloud, sun, water, tree, star or bird get a fitting motion instead. Layers
 * that cover most of the canvas (sky, ground fill) never translate, so no
 * edges are revealed.
 */
function animate(root: HTMLElement): Animation[] {
  const svg = root.querySelector('svg');
  if (!svg) return [];
  const out: Animation[] = [];
  const loop = (el: Element, keyframes: Keyframe[], duration: number, delay = 0) =>
    out.push(el.animate(keyframes, { duration, delay, iterations: Infinity, easing: 'ease-in-out', composite: 'replace' }));

  // Whole-picture camera drift (wrapper is overscanned in CSS so edges stay hidden).
  loop(root, [
    { transform: 'scale(1.06) translate(0%, 0%)' },
    { transform: 'scale(1.1) translate(-1.2%, -0.8%)' },
    { transform: 'scale(1.06) translate(0%, 0%)' },
  ], 18000);

  let canvas: DOMRect | null = null;
  try {
    canvas = svg.getBoundingClientRect();
  } catch {
    canvas = null;
  }
  const layers = layersOf(svg);
  const step = Math.max(1, Math.ceil(layers.length / MAX_ANIMATED));
  layers.forEach((el, i) => {
    if (i % step !== 0) return;
    el.style.transformBox = 'fill-box';
    const depth = layers.length > 1 ? i / (layers.length - 1) : 0; // 0 back … 1 front
    const phase = -((i * 1370) % 6000);

    let covers = false;
    try {
      const b = el.getBoundingClientRect();
      covers = !!canvas && canvas.width > 0 && (b.width * b.height) / (canvas.width * canvas.height) > 0.8;
    } catch {
      covers = false;
    }

    switch (roleOf(el)) {
      case 'cloud':
        el.style.transformOrigin = '50% 50%';
        loop(el, [{ transform: 'translateX(-6%)' }, { transform: 'translateX(6%)' }, { transform: 'translateX(-6%)' }], 24000 + (i % 5) * 3000, phase);
        return;
      case 'sun':
        el.style.transformOrigin = '50% 50%';
        loop(el, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.06)', opacity: 0.92 }, { transform: 'scale(1)', opacity: 1 }], 5000, phase);
        return;
      case 'water':
        loop(el, [{ transform: 'translateX(-1.5%) scaleY(1)' }, { transform: 'translateX(1.5%) scaleY(1.03)' }, { transform: 'translateX(-1.5%) scaleY(1)' }], 4200, phase);
        return;
      case 'sway':
        el.style.transformOrigin = '50% 100%';
        loop(el, [{ transform: 'rotate(-1.8deg)' }, { transform: 'rotate(1.8deg)' }, { transform: 'rotate(-1.8deg)' }], 3600 + (i % 4) * 500, phase);
        return;
      case 'twinkle':
        loop(el, [{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }], 2200 + (i % 3) * 700, phase);
        return;
      case 'drift':
      case 'bob':
        loop(el, [{ transform: 'translate(-4%, 0)' }, { transform: 'translate(4%, -5%)' }, { transform: 'translate(-4%, 0)' }], 7000, phase);
        return;
      default:
        break;
    }
    if (covers) return; // sky / ground fill: stay put
    const amp = 0.4 + depth * 1.6; // % of the layer's own width
    el.style.transformOrigin = '50% 100%';
    loop(el, [
      { transform: `translateX(${-amp}%) rotate(${-0.25 * depth}deg)` },
      { transform: `translateX(${amp}%) rotate(${0.25 * depth}deg)` },
      { transform: `translateX(${-amp}%) rotate(${-0.25 * depth}deg)` },
    ], 6000 + (i % 7) * 900, phase);
  });
  return out;
}

/**
 * Sanitized SVG background, scaled to cover its box and gently animated.
 * Honors prefers-reduced-motion and the `paused` flag (static picture).
 */
export function SvgBackground({ url, paused = false, className }: SvgBackgroundProps) {
  const [markup, setMarkup] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loadedUrl, setLoadedUrl] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const src = assetUrl(url);

  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    fetch(src)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((text) => {
        if (cancelled) return;
        const clean = sanitizeSvgMarkup(text);
        setMarkup(clean || null);
        setError(clean ? '' : 'ملف SVG غير صالح');
        setLoadedUrl(src);
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setMarkup(null);
        setError(`تعذّر تحميل الخلفية (${e.message})`);
        setLoadedUrl(src);
      });
    return () => {
      cancelled = true;
    };
  }, [src]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !markup) return;
    el.querySelector('svg')?.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const anims = animate(el);
    return () => anims.forEach((a) => a.cancel());
  }, [markup, paused]);

  if (!src) return null;
  if (loadedUrl !== src && !error) {
    return (
      <div className={cn('flex items-center justify-center', className)}>
        <Loader2 className="h-5 w-5 animate-spin text-violet-400" />
      </div>
    );
  }
  if (error || !markup) {
    return (
      <div className={cn('flex items-center justify-center gap-1 p-2 text-xs text-amber-300', className)}>
        <AlertTriangle className="h-4 w-4" /> {error || 'ملف SVG فارغ'}
      </div>
    );
  }
  return (
    <div className={cn('overflow-hidden', className)}>
      <div
        ref={ref}
        className="svg-background h-full w-full will-change-transform [&>svg]:h-full [&>svg]:w-full"
        // Plugin-sanitized markup, stripped again in the browser.
        dangerouslySetInnerHTML={{ __html: markup }}
      />
    </div>
  );
}
