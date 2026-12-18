/**
 * Maps registered animation ids (WordPress `animation_id`) to the motion
 * families the preview can actually play. Used by both the 2D puppet and the
 * 3D clip picker so a clip is never "claimed" when it does not exist.
 */

export type MotionKind = 'idle' | 'walk' | 'talk' | 'wave' | 'jump';

const SYNONYMS: Record<MotionKind, RegExp> = {
  idle: /idle|stand|rest|breath|wait/,
  walk: /walk|run|step|move/,
  talk: /talk|speak|say|mouth|chat/,
  wave: /wave|hello|greet|hi\b/,
  jump: /jump|hop|leap/,
};

export function motionKind(animationId: string | undefined | null): MotionKind | null {
  const id = (animationId ?? '').toLowerCase();
  if (!id) return null;
  for (const kind of ['talk', 'wave', 'jump', 'walk', 'idle'] as MotionKind[]) {
    if (SYNONYMS[kind].test(id)) return kind;
  }
  return null;
}

/**
 * Pick the clip of a GLB that matches an animation id: exact clip name first,
 * then same motion family. Returns null when the model has no such clip.
 */
export function pickClip(clipNames: string[], animationId: string | undefined | null, clipName?: string): string | null {
  if (clipNames.length === 0) return null;
  const lower = clipNames.map((n) => n.toLowerCase());
  for (const wanted of [clipName, animationId]) {
    if (!wanted) continue;
    const i = lower.indexOf(wanted.toLowerCase());
    if (i !== -1) return clipNames[i];
  }
  const kind = motionKind(animationId);
  if (kind) {
    const i = lower.findIndex((n) => SYNONYMS[kind].test(n));
    if (i !== -1) return clipNames[i];
  }
  return null;
}
