/**
 * Defence in depth: the WordPress plugin already sanitizes every SVG it
 * stores, but SVG is injected inline into the page, so it is stripped again
 * in the browser. Browser-only (uses DOMParser).
 */

const BLOCKED = new Set([
  'script', 'foreignobject', 'iframe', 'object', 'embed', 'animate', 'set',
  'animatetransform', 'animatemotion', 'audio', 'video', 'a',
]);

export function sanitizeSvgMarkup(markup: string): string | null {
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
  const root = doc.documentElement;
  if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return null;

  const walk = (el: Element) => {
    for (const child of Array.from(el.children)) {
      if (BLOCKED.has(child.localName.toLowerCase())) {
        child.remove();
        continue;
      }
      walk(child);
    }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim();
      if (name.startsWith('on')) el.removeAttribute(attr.name);
      else if (name === 'href' || name === 'xlink:href') {
        const safe = /^#[\w.\-:]+$/.test(value) || (el.localName === 'image' && /^data:image\/(png|jpe?g|webp|gif);base64,/.test(value));
        if (!safe) el.removeAttribute(attr.name);
      } else if (/javascript:|expression\(|url\(\s*['"]?(?!#)/i.test(value)) {
        el.removeAttribute(attr.name);
      }
    }
  };
  walk(root);
  root.setAttribute('width', '100%');
  root.setAttribute('height', '100%');
  return new XMLSerializer().serializeToString(root);
}
