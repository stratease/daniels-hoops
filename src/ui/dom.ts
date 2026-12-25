// Tiny DOM helpers and hand-drawn icons.
type Kid = Node | string | number | null | undefined | false;
/** h('div.a.b', {style, on...}, kids) */
export function h<K extends HTMLElement = HTMLElement>(sel: string, props?: Record<string, any> | null, ...kids: Kid[]): K {
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
  if (props) for (const k in props) { const v = props[k]; if (v === undefined || v === null) continue; if (k.startsWith('--')) e.style.setProperty(k, String(v)); else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v); }
  for (const c of kids) if (c !== null && c !== undefined && c !== false) e.append(c instanceof Node ? c : String(c));
  return e as K;
}
export const svg = (inner: string, vb: string, cls = '') => { const t = document.createElement('template'); t.innerHTML = `<svg class="${cls}" viewBox="${vb}" aria-hidden="true">${inner}</svg>`; return t.content.firstChild as SVGSVGElement; };
export const setText = (e: Element, s: string) => { if (e.textContent !== s) e.textContent = s; };

export const icon = {
  tri: (cls = '') => svg('<path d="M1 1 L15 8 L1 15 Z" fill="currentColor"/>', '0 0 16 16', 'ic ' + cls),
  lock: () => svg('<path d="M4.5 9V6.2a5.5 5.5 0 0 1 11 0V9H17v10H3V9zm3 0h5V6.2a2.5 2.5 0 0 0-5 0z" fill="currentColor" fill-rule="evenodd"/>', '0 0 20 20', 'ic'),
  check: () => svg('<path d="M1 10 L5 6 L9 11 L18 1 L21 4 L9 18 Z" fill="currentColor"/>', '0 0 22 19', 'ic'),
  star: () => svg('<path d="M10 0l2.7 6.6 7.1.5-5.4 4.6 1.7 7L10 14.900l-6.100 3.800 1.700-7L.200 7.100l7.100-.500z" fill="currentColor"/>', '0 0 20 19', 'ic'),
  trophy: () => svg('<path d="M12 4h40v6h10v8c0 9-6 15-14 16-2 6-6 10-11 12v8h9v6H18v-6h9v-8c-5-2-9-6-11-12C8 33 2 27 2 18v-8h10zm0 12H8v2c0 4 2 7 5 9-1-4-1-7-1-11zm40 0c0 4 0 7-1 11 3-2 5-5 5-9v-2z" fill="currentColor"/><path d="M20 10h6c0 12 1 20 6 28-9-5-12-16-12-28z" fill="#fff" opacity=".45"/>', '0 0 64 62', 'ic'),
};

const ctx = (() => { try { return document.createElement('canvas').getContext('2d'); } catch { return null; } })();
/** Width in em of a display-font string, measured off-DOM so fitting text never forces layout. */
export function emWidth(s: string, font = 'italic 900 100px "Barlow Condensed"'): number { if (!ctx) return s.length * 0.45; ctx.font = font; return ctx.measureText(s).width / 100; }
/** Largest font size in rem, up to `max`, at which `s` fits `width` rem. */
export const fitRem = (s: string, width: number, max: number, font?: string) => Math.min(max, width / Math.max(0.01, emWidth(s, font)));

/** Restartable one-shot animation without touching layout. */
export const anim = (e: Element, frames: Keyframe[], ms: number, easing = 'cubic-bezier(.2,.9,.25,1)', extra: KeyframeAnimationOptions = {}) => e.animate(frames, { duration: ms, easing, fill: 'both', ...extra });
