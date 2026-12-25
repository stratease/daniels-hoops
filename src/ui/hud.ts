// In-game overlay. tick() runs every frame: it writes transforms and changed values only and never reads layout.
import type { GameEvent, MatchState, PlayerState, TeamId, Vec3 } from '../core/types';
import type { HumanId } from '../core/types';
import type { MatchSetup } from '../core/api';
import { ROSTER } from '../data/roster';
import { humanColor, type App } from './app';
import { badge } from './bits';
import { CallQueue, describe, isGamePoint, moveLabel, type Call } from './calls';
import { anim, fitRem, h, icon, setText } from './dom';
import { humanAt, sideName } from './screens/match';
import { SWEET, SweetSpot } from './sweet';

type Project = (v: Vec3) => { x: number; y: number; behind: boolean };
const QUALITY: Record<string, string> = { perfect: 'PERFECT!', good: 'GOOD', early: 'TOO EARLY', late: 'TOO LATE', heavy: 'CONTESTED' };
const BAR = 10.5;   // rem, height of the fill inside .mbar

class HumanTag {
  el: HTMLElement; private name = h('b'); private bar = h('i'); private tb: HTMLElement; private arrow = h('span.tar', null, icon.tri()); meter: HTMLElement; private fill = h('i'); private band = h('u'); private lo = h('s'); private hi = h('s'); private zone = -1; private word = h('span.mw');
  idx = -1; private tx = ''; private mx = ''; private turbo = -1; private charge = -1; private showT = false; private edge = false; private fire = false; private ang = 999; private low = false; private hold = 0; private on = true; lift = 0; x = 0; y = 0; private left = false;
  constructor(readonly p: HumanId, color: string) {
    this.tb = h('span.ttb', null, this.bar); this.el = h('div.tag.p' + p, { '--c': color }, h('div.tin', null, h('div.tpl', null, h('span.tp', null, 'P' + (p + 1)), this.name, this.tb), this.arrow));
    this.meter = h('div.meter', { '--c': color }, h('div.mbar', null, this.fill, this.band, this.lo, this.hi), this.word); this.sweet(0.06);
  }
  visible(v: boolean) { if (v !== this.on) { this.on = v; this.el.classList.toggle('hide', !v); if (!v) this.meter.classList.remove('show'); } }
  place(x: number, y: number, edge: boolean, ang: number) {
    const s = `translate3d(${x.toFixed(1)}px,${(y - this.lift).toFixed(1)}px,0)`; if (s !== this.tx) this.el.style.transform = this.tx = s;
    if (edge !== this.edge) { this.edge = edge; this.el.classList.toggle('edge', edge); }
    const a = edge ? Math.round(ang / 5) * 5 : 90; if (a !== this.ang) { this.ang = a; this.arrow.style.transform = `rotate(${a}deg)`; }
  }
  /** Half width of the sweet spot. It breathes with range and pressure, so only redraw visible steps. */
  sweet(half: number) {
    const z = Math.round(half * 200); if (z === this.zone) return; this.zone = z; const a = SWEET - z / 200, b = Math.min(0.995, SWEET + z / 200);
    this.band.style.transform = `translateY(${-a * 100}%) scaleY(${b - a})`; this.lo.style.transform = `translateY(${-a * BAR}rem)`; this.hi.style.transform = `translateY(${-b * BAR}rem)`;
  }
  update(s: PlayerState, streak: number, now: number) {
    if (s.idx !== this.idx) { this.idx = s.idx; setText(this.name, ROSTER[s.char].name.toUpperCase()); anim(this.el.firstElementChild!, [{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], 220); }
    const t = Math.round(s.turbo * 50); if (t !== this.turbo) { this.turbo = t; this.bar.style.transform = `scaleX(${t / 50})`; const low = s.turbo < 0.2; if (low !== this.low) { this.low = low; this.tb.classList.toggle('low', low); } }
    const show = s.turboOn || s.turbo < 0.97; if (show !== this.showT) { this.showT = show; this.tb.classList.toggle('show', show); }
    const f = streak >= 3; if (f !== this.fire) { this.fire = f; this.el.classList.toggle('fire', f); }
    const c = Math.round(s.charge * 120); if (c !== this.charge) { if (c > 0 && this.charge <= 0) { this.hold = 0; this.meter.className = 'meter show'; setText(this.word, ''); } if (c > 0) this.fill.style.transform = `scaleY(${c / 120})`; else if (!this.hold) this.meter.classList.remove('show'); this.charge = c; }
    if (this.hold && now > this.hold) { this.hold = 0; this.meter.classList.remove('show'); }
  }
  meterAt(x: number, y: number, W: number) { if (this.charge <= 0 && !this.hold) return; const l = x > W * 0.86; if (l !== this.left) { this.left = l; this.meter.classList.toggle('left', l); } const s = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; if (s !== this.mx) this.meter.style.transform = this.mx = s; }
  released(q: string, now: number) { setText(this.word, QUALITY[q] ?? ''); this.meter.className = `meter show q-${q}${this.left ? ' left' : ''}`; this.hold = now + 620; }
}

export class Hud {
  el = h('div.hud'); private world = h('div.hworld'); private setup: MatchSetup | null = null;
  private scoreEl: HTMLElement[] = []; private hypeEl: HTMLElement[] = []; private sideEl: HTMLElement[] = []; private fullEl: HTMLElement[] = []; private plus: HTMLElement[] = []; private clock = h('b'); private clockBox = h('div.sclk');
  private score = [-1, -1]; private hype = [-1, -1]; private full = [false, false]; private poss = -1; private clk = -99;
  private tags: HumanTag[] = []; private bots: { el: HTMLElement; idx: number; on: boolean; tx: string }[] = []; private pt: Vec3 = { x: 0, y: 0, z: 0 };
  private lanes: { el: HTMLElement; t: HTMLElement; n: HTMLElement; until: number }[] = []; private calls: { el: HTMLElement; a: HTMLElement; b: HTMLElement }[] = []; private flip = 0; private queue = new CallQueue(c => this.show(c)); private sig = h('div.sigc'); private sigFace = h('div.sf'); private sigA = h('div.sa'); private sigB = h('div.sb'); private sigUntil = 0; private held: Call[] = [];
  private W = 1280; private H = 720; private rem = 10; private lastTick = 0; private timer = 0; private stale = false; active = false;
  cpu = 0; private spot = new SweetSpot();
  constructor(private app: App) { this.measure(); }
  measure() { this.W = innerWidth; this.H = innerHeight; this.rem = Math.min(this.W / 128, this.H / 72); }

  start(setup: MatchSetup) {
    this.stop(); this.setup = setup; this.active = true; this.el.textContent = ''; this.world.textContent = ''; this.score = [-1, -1]; this.hype = [-1, -1]; this.full = [false, false]; this.poss = -1; this.clk = -99; this.held = []; this.queue.clear(); this.sigUntil = 0;
    const practice = setup.mode === 'practice';
    const side = (t: TeamId) => {
      const name = sideName(setup, t), sc = this.scoreEl[t] = h('b.ssc'), hy = this.hypeEl[t] = h('i'), hs = ([0, 1] as HumanId[]).filter(p => setup.teams[t].some((_, i) => humanAt(setup, t, i) === p)), pl = this.plus[t] = h('span.spl');
      const el = this.sideEl[t] = h('div.sside.t' + t, null, h('div.srow', null, h('span.sbs', null, ...(hs.length ? hs.map(p => badge(p, humanColor(p, setup.mode))) : [badge('cpu', '#8d8a83')])), h('span.sn', { style: `font-size:${fitRem(name, 15, 2.9)}rem` }, name), h('span.spo', null, icon.tri()), sc, pl), h('div.shy', null, h('em', null, 'HYPE'), h('span.shb', null, hy)));
      const fu = this.fullEl[t] = h('div.sfull.t' + t, { '--c': t ? 'var(--b)' : 'var(--o)' }, h('b', null, 'HYPE FULL'), ...hs.map(p => h('span.sfk', null, hs.length > 1 && badge(p, humanColor(p, setup.mode)), this.app.glyph(p, 'turbo'), '+', this.app.glyph(p, 'shoot'))), !hs.length && h('em', null, 'WATCH OUT'));
      return [el, fu];
    };
    const [l, lf] = side(0), [r, rf] = side(1); this.clockBox = h('div.sclk', null, this.clock, h('em', null, practice ? 'PRACTICE' : `TO ${setup.scoreTo}`)); this.clock.textContent = '';
    if (practice || !setup.shotClock) this.clockBox.classList.add('off');
    this.lanes = [0, 1].map(t => { const a = h('b'), n = h('em'), el = h('div.lane.t' + t, null, a, n); return { el, t: a, n, until: 0 }; });
    this.calls = [0, 1].map(() => { const a = h('div.co1'), b = h('div.co2'), el = h('div.co', null, h('div.cosplat'), a, b); return { el, a, b }; });
    this.sigFace = h('div.sf'); this.sigA = h('div.sa'); this.sigB = h('div.sb'); this.sig = h('div.sigc', null, h('div.sbg'), this.sigFace, h('div.st', null, this.sigA, this.sigB));
    this.tags = []; for (const t of [0, 1] as TeamId[]) setup.teams[t].forEach((_, i) => { const p = humanAt(setup, t, i); if (p !== null) this.tags.push(new HumanTag(p, humanColor(p, setup.mode))); });
    this.bots = setup.teams.flatMap((t, k) => t.map((x, i) => ({ el: h('div.btag.t' + k, null, h('i', null, ROSTER[x.char].name.toUpperCase())), idx: k * setup.teams[0].length + i, on: true, tx: '' })));
    this.world.append(...this.bots.map(b => b.el), ...this.tags.flatMap(t => [t.el, t.meter]));
    this.el.append(this.world, h('div.sbug' + (practice ? '.practice' : ''), null, l, this.clockBox, r), lf, rf, ...this.lanes.map(x => x.el), this.sig, ...this.calls.map(c => c.el));
    this.el.classList.add('live'); this.lastTick = performance.now();
    // Replays and pauses stop tick(): anything pinned to the court must vanish with it.
    this.timer = window.setInterval(() => { const st = performance.now() - this.lastTick > 140; if (st !== this.stale) { this.stale = st; this.world.classList.toggle('stale', st); } }, 90);
  }
  stop() { this.active = false; clearInterval(this.timer); this.el.classList.remove('live'); }
  dim(on: boolean) { this.el.classList.toggle('dim', on); }

  tick(s: MatchState, project: Project) {
    if (!this.active) return; const now = performance.now(); this.lastTick = now; if (this.stale) { this.stale = false; this.world.classList.remove('stale'); }
    for (let t = 0; t < 2; t++) {
      if (s.score[t] !== this.score[t]) { const d = s.score[t] - this.score[t], e = this.scoreEl[t]; if (this.score[t] >= 0 && d > 0) { anim(e, [{ transform: 'scale(1.9)' }, { transform: 'scale(.92)', offset: 0.6 }, { transform: 'scale(1)' }], 380); setText(this.plus[t], '+' + d); anim(this.plus[t], [{ transform: 'translateY(-1rem) scale(.6)', opacity: 0 }, { transform: 'translateY(0) scale(1.1)', opacity: 1, offset: 0.2 }, { transform: 'translateY(0) scale(1)', opacity: 1, offset: 0.75 }, { transform: 'translateY(1.4rem)', opacity: 0 }], 1100); } this.score[t] = s.score[t]; e.textContent = String(s.score[t]); }
      const hy = Math.round(s.hype[t] * 100); if (hy !== this.hype[t]) { this.hype[t] = hy; this.hypeEl[t].style.transform = `scaleX(${hy / 100})`; }
      const fu = s.hype[t] >= 0.999 && s.phase !== 'over'; if (fu !== this.full[t]) { this.full[t] = fu; this.sideEl[t].classList.toggle('full', fu); this.fullEl[t].classList.toggle('show', fu); }
    }
    if (s.possession !== this.poss) { this.poss = s.possession; this.sideEl[0].classList.toggle('poss', this.poss === 0); this.sideEl[1].classList.toggle('poss', this.poss === 1); }
    if (this.setup!.shotClock) { const c = Math.max(0, Math.ceil(s.shotClock)); if (c !== this.clk) { this.clk = c; this.clock.textContent = String(c); this.clockBox.classList.toggle('hot', c <= 5); } }
    const v = this.pt, W = this.W, H = this.H, R = this.rem, over = s.phase === 'over' || s.phase === 'intro';
    for (const g of this.tags) {
      let p: PlayerState | null = null; for (const q of s.players) if (q.human === g.p) { p = q; break; }
      g.visible(!!p && s.phase !== 'over'); if (!p) continue; if (p.charge > 0) g.sweet(this.spot.half(s, p.idx)); g.update(p, s.streak[p.idx] ?? 0, now);
      const hgt = ROSTER[p.char].body.height; v.x = p.pos.x; v.z = p.pos.z; v.y = p.pos.y + hgt * 1.04 + 0.16; let o = project(v), x = o.x, y = o.y; const b = o.behind; if (b) { x = W - x; y = H; }
      const mx = 5.5 * R, top = 12.5 * R, cx = x < mx ? mx : x > W - mx ? W - mx : x, cy = y < top ? top : y > H - 3 * R ? H - 3 * R : y, edge = b || x < -R || x > W + R || y > H + 2 * R;
      g.x = cx; g.y = cy; if (edge) g.place(cx, cy, true, Math.atan2(y - cy, x - cx) * 57.3);
      else g.place(cx, cy, false, 90);
      v.y = p.pos.y + hgt * 0.62; o = project(v); g.meterAt(o.x, o.y, W);
    }
    if (this.tags.length === 2) { const a = this.tags[0], b = this.tags[1], close = Math.abs(a.x - b.x) < 9 * R && Math.abs(a.y - b.y) < 4.2 * R, up = a.y <= b.y ? a : b, dn = up === a ? b : a; const want = close ? 4.2 * R - (dn.y - up.y) : 0; up.lift += (want - up.lift) * 0.25; dn.lift += (0 - dn.lift) * 0.25; }
    for (const b of this.bots) {
      const p = s.players[b.idx], on = !!p && p.human === null && !over; if (on !== b.on) { b.on = on; b.el.classList.toggle('hide', !on); } if (!on) continue;
      v.x = p.pos.x; v.z = p.pos.z; v.y = p.pos.y + ROSTER[p.char].body.height * 1.04 + 0.12; const o = project(v), t = o.behind ? 'translate3d(-999px,0,0)' : `translate3d(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px,0)`; if (t !== b.tx) b.el.style.transform = b.tx = t;
    }
    for (const l of this.lanes) if (l.until && now > l.until) { l.until = 0; anim(l.el, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-1rem)' }], 160, 'ease-in'); }
    this.pump(now); this.cpu += (performance.now() - now - this.cpu) * 0.02;
  }
  private pump(now: number) { if (now < this.sigUntil) return; if (this.held.length) { const c = this.held.shift()!; this.held.length = 0; this.queue.push(c, now); } this.queue.update(now); }

  event(e: GameEvent, s: MatchState) {
    if (!this.active) return; const now = performance.now();
    switch (e.type) {
      case 'bounce': case 'dribble': case 'step': case 'jump': case 'land': case 'swipe': case 'catch': case 'pass': case 'miss': return;
      case 'release': { const p = s.players[e.idx]; if (p.human !== null) this.tags.find(t => t.p === p.human)?.released(e.quality, now); if (e.signature) this.signature(e.idx, s, now); return; }
      case 'trick': { const L = this.lanes[s.players[e.idx].team], n = e.combo; setText(L.t, moveLabel(e.move)); setText(L.n, n > 1 ? `x${n} COMBO` : ROSTER[s.players[e.idx].char].name.toUpperCase()); L.el.classList.toggle('hot', n >= 3); L.until = now + 950; const d = L === this.lanes[0] ? -1 : 1; anim(L.el, [{ opacity: 0, transform: `translateX(${d * 4}rem) skewX(${d * 12}deg)` }, { opacity: 1, transform: 'none' }], 150); if (n > 1) anim(L.n, [{ transform: 'scale(1.8)' }, { transform: 'scale(1)' }], 220); return; }
      case 'dunkStart': if (e.signature) this.signature(e.idx, s, now); return;
    }
    const to = this.setup!.mode === 'practice' ? 0 : this.setup!.scoreTo; let c = describe(e, s, to);
    if (c?.kind === 'over') c.sub = `${sideName(this.setup!, c.team!)} WINS`;
    if (e.type === 'gameOver') { this.sigUntil = Math.min(this.sigUntil, now + 200); this.held.length = 0; }
    if (c) this.offer(c, now);
    if (e.type === 'score' && isGamePoint(s.score[e.team], e.pts, to)) this.offer({ kind: 'point', pri: 3, text: 'GAME POINT', sub: sideName(this.setup!, e.team), team: e.team, ms: 1200 }, now);
  }
  private offer(c: Call, now: number) { if (now < this.sigUntil) { if (!this.held.length || c.pri >= this.held[0].pri) this.held[0] = c; } else this.queue.push(c, now); }

  private show(c: Call) {
    const o = this.calls[(this.flip ^= 1)], prev = this.calls[this.flip ^ 1]; prev.el.getAnimations().forEach(a => a.cancel());
    o.el.className = `co k-${c.kind}${c.team === null ? '' : ' t' + c.team}`; const size = c.kind === 'ankles' || c.kind === 'over' ? 13 : c.pri >= 4 ? 10.5 : c.pri >= 2 ? 8 : 7; o.a.style.fontSize = fitRem(c.text, 82, size) + 'rem'; setText(o.b, c.sub);
    if (c.kind === 'ankles') { o.a.textContent = ''; [...c.text].forEach((ch, i) => { const sp = h('span', null, ch); o.a.append(sp); const d = (i % 2 ? 1 : -1) * (5 + i * 2.4); anim(sp, [{ transform: 'translateY(-5rem) rotate(0)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.35 }, { transform: 'none', offset: 0.55 }, { transform: `translateY(${0.4 + (i % 3) * 0.7}rem) rotate(${d}deg)`, opacity: 1 }], 620, 'cubic-bezier(.3,1.4,.5,1)', { delay: i * 22 }); }); }
    else setText(o.a, c.text);
    const inn = c.kind === 'block' ? [{ transform: 'translateY(-9rem) rotate(-2deg) scale(1.3)', opacity: 0 }, { transform: 'translateY(.8rem) rotate(-4deg) scale(1)', opacity: 1, offset: 0.1 }, { transform: 'translateY(0) rotate(-3deg)', opacity: 1, offset: 0.16 }] : c.pri <= 3 && c.kind !== 'three' ? [{ transform: 'translateX(-5rem) skewX(-14deg)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.12 }, { transform: 'none', opacity: 1, offset: 0.14 }] : [{ transform: 'scale(2.3) rotate(-7deg)', opacity: 0 }, { transform: 'scale(.95) rotate(-3deg)', opacity: 1, offset: 0.1 }, { transform: 'scale(1) rotate(-3deg)', opacity: 1, offset: 0.16 }];
    const rest = inn[2].transform; o.el.animate([...inn, { transform: rest, opacity: 1, offset: 0.86 }, { transform: `${rest === 'none' ? '' : rest} translateX(5rem) skewX(-16deg)`, opacity: 0 }] as Keyframe[], { duration: c.ms, easing: 'linear', fill: 'both' });
  }
  private signature(idx: number, s: MatchState, now: number) {
    if (now < this.sigUntil) return; const p = s.players[idx], d = ROSTER[p.char]; this.queue.clear(); this.calls.forEach(c => c.el.getAnimations().forEach(a => a.cancel())); this.sigUntil = now + 1750;
    this.sig.className = 'sigc t' + p.team; this.sigFace.textContent = ''; this.sigFace.append(this.app.face(p.char, this.setup!.teams[p.team][p.slot]?.outfit)); setText(this.sigA, d.nickname); setText(this.sigB, d.signature.name); this.sigB.style.fontSize = fitRem(d.signature.name, 70, 10) + 'rem';
    const m = p.team ? 1 : -1; this.sig.animate([{ opacity: 0, transform: `translateX(${m * 60}%)` }, { opacity: 1, transform: 'none', offset: 0.12 }, { opacity: 1, transform: 'none', offset: 0.84 }, { opacity: 0, transform: `translateX(${-m * 60}%)` }], { duration: 1750, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
    anim(this.sigB, [{ transform: `translateX(${m * 26}rem)` }, { transform: 'none', offset: 0.25 }, { transform: `translateX(${-m * 2}rem)` }], 1700); anim(this.sigFace, [{ transform: `translateX(${m * 14}rem) scale(1.2)` }, { transform: 'none', offset: 0.3 }, { transform: 'scale(1.06)' }], 1700);
  }
}
