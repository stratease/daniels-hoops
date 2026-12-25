// Live control prompts. A glyph knows its player and action and redraws itself when keys or devices change.
import type { Input, PadButton } from '../core/api';
import type { HumanId } from '../core/types';
import { keyLabel } from '../input/bindings';
import { h, svg } from './dom';

export type GlyphId = PadButton | 'move' | 'updown' | 'sideways';
const PAD: Partial<Record<GlyphId, [string, string]>> = { shoot: ['A', 'pa'], trick: ['B', 'pb'], pass: ['X', 'px'], turbo: ['RT', 'pt'], start: ['MENU', 'pt'] };
const arrow: Record<string, string> = { '↑': 'M8 3 L14 12 H2Z', '↓': 'M8 13 L2 4 H14Z', '←': 'M3 8 L12 2 V14Z', '→': 'M13 8 L4 14 V2Z' };
const stick = () => svg('<circle cx="12" cy="12" r="10.500" fill="#15151a" stroke="#f5f0e6" stroke-width="2"/><circle cx="12" cy="12" r="5" fill="#f5f0e6"/>', '0 0 24 24', 'pstick');

export function key(code: string, small = false): HTMLElement {
  const l = keyLabel(code), e = h('span.key' + (small ? '.sm' : ''), null, h('i'));
  if (arrow[l]) e.firstChild!.appendChild(svg(`<path d="${arrow[l]}" fill="currentColor"/>`, '0 0 16 16', 'arr')); else e.firstChild!.textContent = l;
  if (l.length > 1) e.classList.add('wide'); return e;
}
export function drawGlyph(e: HTMLElement, input: Input) {
  const p = +e.dataset.p! as HumanId, id = e.dataset.g as GlyphId, b = input.bindings[p]; e.textContent = '';
  if (input.device(p) === 'gamepad') {
    if (id === 'move' || id === 'updown' || id === 'sideways' || !PAD[id]) { e.append(stick()); return; }
    const [t, c] = PAD[id]!; e.append(h('span.pbtn.' + c, null, t)); return;
  }
  if (id === 'move') { const c = h('span.cluster', null, key(b.up[0], true), key(b.left[0], true), key(b.down[0], true), key(b.right[0], true)); e.append(c); return; }
  if (id === 'updown') { e.append(key(b.up[0], true), key(b.down[0], true)); return; }
  if (id === 'sideways') { e.append(key(b.left[0], true), key(b.right[0], true)); return; }
  e.append(key(b[id][0]));
}
export function glyph(input: Input, p: HumanId, id: GlyphId): HTMLElement { const e = h('span.glyph.p' + p, { 'data-p': p, 'data-g': id }); drawGlyph(e, input); return e; }
export const refreshGlyphs = (root: Element, input: Input) => root.querySelectorAll<HTMLElement>('.glyph').forEach(e => drawGlyph(e, input));
