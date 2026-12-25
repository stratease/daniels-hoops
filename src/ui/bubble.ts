// Speech bubbles for the personality poses: a few fixed elements that are only moved (transform) and never measured while they fly.
import { anim, h, setText } from './dom';

class Bubble {
  el: HTMLElement; private text = h('b'); private body: HTMLElement; private on = false; private side = 1; private small = false; private tx = ''; private w = 0; private hgt = 0;
  constructor() { this.body = h('div.bbody', null, this.text, h('i')); this.el = h('div.bub', null, this.body); }
  say(text: string | null, color: string, side: -1 | 1, small: boolean, stage: boolean) {
    if (!text) { if (!this.on) return; this.on = false; anim(this.body, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.7)', opacity: 0 }], 120, 'ease-in').onfinish = () => { if (!this.on) this.el.classList.remove('show'); }; return; }
    this.on = true; this.side = side; this.small = small; this.tx = ''; setText(this.text, text); this.el.className = `bub show ${side < 0 ? 'l' : 'r'}${small ? ' small' : ''}${stage ? ' stage' : ''}`; this.el.style.setProperty('--c', color);
    // measured once per sentence, not per frame; a wrapped line would leave the box too wide, so it is shrunk to its text
    for (const x of this.body.getAnimations()) x.cancel();   // the last one may still be shrinking away, which would falsify the size
    this.text.style.width = ''; const rg = document.createRange(); rg.selectNodeContents(this.text); this.text.style.width = `${Math.ceil(rg.getBoundingClientRect().width) + 4}px`; this.w = this.el.offsetWidth; this.hgt = this.el.offsetHeight;
    this.el.style.transform = 'translate3d(-999px,-999px,0)'; anim(this.body, [{ transform: `scale(.2) rotate(${side * 8}deg)`, opacity: 0 }, { transform: `scale(1.1) rotate(${-side * 2}deg)`, opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], 260, 'ease-out');
  }
  at(x: number, y: number, r: number, W: number, H: number) {
    if (!this.on) return; const gap = r * 0.9, w = this.w, m = 8; let left = this.side < 0 ? x - gap - w : x + gap, top = y - this.hgt * 0.9 - r * 0.15;
    left = Math.max(m, Math.min(W - w - m, left)); top = Math.max(m, Math.min(H - this.hgt - m, top));
    const s = x < -r || x > W + r || y < -r ? 'translate3d(-999px,-999px,0)' : `translate3d(${left.toFixed(1)}px,${top.toFixed(1)}px,0)`; if (s !== this.tx) this.el.style.transform = this.tx = s;
  }
  away() { this.on = false; this.el.classList.remove('show'); }
}
export class Bubbles {
  el = h('div.bubs'); private list = [0, 1, 2, 3, 4].map(() => new Bubble()); private W = innerWidth; private H = innerHeight;
  constructor() { this.el.append(...this.list.map(b => b.el)); addEventListener('resize', () => { this.W = innerWidth; this.H = innerHeight; }); }
  say(i: number, text: string | null, color = '#ffd21f', side: -1 | 1 = 1, small = false) { this.list[i]?.say(text, color, side, small, i < 2); }
  at(i: number, x: number, y: number, r: number) { this.list[i]?.at(x, y, r, this.W, this.H); }
  /** Paused or another screen: gone at once. */
  hide(on: boolean) { this.el.classList.toggle('off', on); }
}
