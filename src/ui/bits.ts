// Pieces used on several screens.
import type { HumanId } from '../core/types';
import type { App } from './app';
import { h, icon } from './dom';
import { ballImage, torn } from './textures';
import { VERSION } from '../version';

export function logo(cls = ''): HTMLElement {
  const ball = () => h('span.lball', { style: `background-image:url(${ballImage('classic', 200)})` });
  return h('div.logo' + (cls ? '.' + cls : ''), { role: 'img', 'aria-label': `${VERSION} Daniels Hoops, family streetball` },
    h('div.lbrush'), h('div.lver', null, VERSION), h('div.l1', null, 'DANIELS'), h('div.l2', null, 'H', ball(), ball(), 'PS'), h('div.ltag', null, 'family streetball'));
}
export const cash = (n: number, cls = '') => h('span.cash' + (cls ? '.' + cls : ''), null, h('b', null, '$'), String(n));
/** Slanted section header with a spray tag behind it. */
export const header = (title: string, sub?: string, cls = '') => h('div.head' + (cls ? '.' + cls : ''), null, h('div.hsplat'), h('h1', null, title), sub && h('div.hsub', null, sub));
export const poster = (seed: number, cls: string, ...kids: (Node | string | null | false)[]) => h('div.poster.' + cls, null, h('div.pbody', { style: `clip-path:${torn(seed)}` }, ...kids));
export const arrows = () => [h('span.arrL', null, icon.tri()), h('span.arrR', null, icon.tri())] as const;
export const badge = (p: HumanId | 'cpu', color?: string) => h('span.badge', color ? { '--c': color } : { '--c': p === 0 ? 'var(--o)' : p === 1 ? 'var(--b)' : '#8d8a83' }, p === 'cpu' ? 'BOT' : 'P' + (p + 1));
/** Both players' controls side by side, always the live bindings. */
export function controlStrip(app: App, p: HumanId, labels: [string, string, string, string, string] = ['MOVE', 'SHOOT', 'PASS', 'TRICK', 'TURBO']) {
  const g = ['move', 'shoot', 'pass', 'trick', 'turbo'] as const;
  return h('div.cstrip.p' + p, null, badge(p), ...g.map((id, i) => h('span.cs', null, app.glyph(p, id), h('em', null, labels[i]))));
}
