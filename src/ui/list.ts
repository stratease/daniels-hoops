// Focus handling shared by every menu: keyboard and pads of both players, plus the mouse.
import type { HumanId } from '../core/types';
import type { App, Press } from './app';

export interface Item { el: HTMLElement; ok?(p: HumanId): void; side?(d: -1 | 1, p: HumanId): void; focus?(): void }
export class List {
  i = -1;
  constructor(private app: App, public items: Item[], private o: { start?: number; cols?: number; back?(p: HumanId): void; row?: boolean } = {}) {
    items.forEach((it, i) => {
      // mousemove, not mouseenter: a resting pointer must not steal the focus when a screen appears under it
      it.el.addEventListener('mousemove', () => { if (this.i !== i) this.set(i); });
      it.el.addEventListener('click', () => { this.set(i, true); it.ok?.(0); });
    });
    this.set(Math.min(items.length - 1, o.start ?? 0), true);
  }
  set(i: number, quiet = false) {
    if (i === this.i) return; this.items[this.i]?.el.classList.remove('on'); this.i = i; this.items[i].el.classList.add('on');
    if (!quiet) this.app.sfx('move'); this.items[i].focus?.();
  }
  key(k: Press): boolean {
    const n = this.items.length, c = this.o.cols ?? 1, it = this.items[this.i];
    const step = (d: number) => this.set((this.i + d + n) % n);
    switch (k.act) {
      case 'up': case 'down': {
        if (this.o.row) return false; const d = k.act === 'up' ? -1 : 1;
        if (c === 1) step(d);
        else { const rows = Math.ceil(n / c), col = this.i % c; let r = (((this.i / c) | 0) + d + rows) % rows; if (r * c + col >= n) r = d > 0 ? 0 : r - (r * c >= n ? 1 : 0); this.set(Math.min(n - 1, r * c + col)); }
        return true;
      }
      case 'left': case 'right': {
        const d = k.act === 'left' ? -1 : 1;
        if (this.o.row) step(d); else if (c > 1) { const r = (this.i / c) | 0, w = Math.min(c, n - r * c); this.set(r * c + ((this.i % c) + d + w) % w); } else if (it.side) it.side(d as -1 | 1, k.p); else return false;
        return true;
      }
      case 'ok': case 'rnd': if (it.ok) { it.ok(k.p); return true; } return false;
      case 'back': if (this.o.back) { this.app.sfx('back'); this.o.back(k.p); return true; } return false;
    }
    return false;
  }
}
