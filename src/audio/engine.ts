// Turns game events into sound on one AudioContext (live or offline). All times are on the context clock.
import { Mixer, glide, type Fire } from './mixer.ts';
import { Player } from './player.ts';
import type { Bank } from './bank.ts';
import { LEAD, instDef, instKey, sfxDef } from './render.ts';
import { zoneOf, type InstId } from './instruments.ts';
import { MAJOR, type Chord } from './score.ts';
import { song, type TrackId } from './tracks.ts';
import { clamp } from './dsp.ts';
import { RISER } from './sfx.ts';
import { ROSTER } from '../data/roster.ts';
import { MOVES, type ActionId } from '../data/moves.ts';
import type { GameEvent, MatchState, PlayerState } from '../core/types.ts';

const HOME: Chord = { n: 'D', b: 38, v: [66, 69, 74, 78] };
type Say = 'ohh' | 'ooh' | 'ayy' | 'aww' | 'cheer' | 'applause' | 'solo' | 'fingers' | 'giggle';

export class Engine {
  mx: Mixer; player: Player | null = null; private old: { p: Player; until: number }[] = [];
  private bank: Bank; private level = 0; private hypeNow = 0; private jingleUntil = 0; private crowdBusy = 0; private crowdPrio = 0; private nextIdle = 0;
  private bedCalm: GainNode | null = null; private bedHot: GainNode | null = null; private kit: TrackId = 'menu';
  private patient = 0; private sigEnd = 0; private lastClock = 9; private lastTick = -1; private lastDunk = -9;

  constructor(ctx: BaseAudioContext, bank: Bank, now?: () => number) { this.bank = bank; this.mx = new Mixer(ctx, bank, now ?? (() => ctx.currentTime)); }

  // ---------- music ----------
  /** Starts a track (its first samples must be in the bank) and crossfades from whatever is playing. */
  startTrack(id: TrackId | null, t: number, fade = 1.4) {
    if (this.player) { this.player.fadeOut(t, fade); this.old.push({ p: this.player, until: t + fade * 2.2 }); this.player = null; }
    if (!id) return;
    this.kit = id; this.patient = t + 8; this.mx.courtSend.gain.setTargetAtTime({ menu: 0.1, lagos: 0.16, rooftop: 0.12, xmas: 0.07 }[id], t, 0.2);      // snow swallows echoes, a walled street throws them back
    this.player = new Player(this.mx, song(id), t + (this.old.length ? fade * 0.35 : 0.06), this.old.length ? fade * 0.7 : 0.02); this.player.setHype(this.hypeNow, t); this.clearSig(t);
  }
  /** Seconds of music to queue ahead. Generous in menus and while a court loads (the main thread may stall), short in play (every queued note costs a little CPU). */
  look(t: number) { return this.kit === 'menu' || t < this.patient ? 1.4 : 0.55; }
  tick(t: number, ahead = this.look(t)) {
    this.player?.schedule(t, t + ahead); for (const o of this.old) if (t < o.until) o.p.schedule(t, Math.min(o.until, t + ahead)); else o.p.dispose();
    if (this.old.length) this.old = this.old.filter((o) => t < o.until);
  }
  get chord(): Chord { return this.player?.chordAt(this.mx.now()) ?? HOME; }
  private lead(m: number, t: number, v: number, d = 0.5) { const i = LEAD[this.kit]; while (m > 96) m -= 12; this.inst(i, m, t, v, d); }
  private inst(i: InstId, m: number, t: number, v: number, d: number) { const def = instDef(i); this.mx.note(i, instKey(i, m, 0), m, def.lo ? zoneOf(def, m) : 0, t, v, d, this.mx.big); }
  /** Chord tones from `from` upward. */
  private tones(c: Chord, from: number, n: number): number[] { const pc = new Set(c.v.map((m) => m % 12)), out: number[] = []; for (let m = from; out.length < n; m++) if (pc.has(m % 12)) out.push(m); return out; }
  private horns(t: number, v: number, d: number, from = 62) { for (const m of this.tones(this.chord, from, 3)) this.inst('brass', m, t, v, d); }
  setHype(x: number, t: number) { x = clamp(x); if (Math.abs(x - this.hypeNow) < 0.02) return; this.hypeNow = x; this.player?.setHype(x < 0.12 ? 0 : 0.25 + 0.75 * x, t); }

  // ---------- signature: the air goes out of the music, the slam lands in silence, the beat returns on the grid ----------
  private windUp(t: number, dur: number) {
    const m = this.mx; this.sigEnd = t + dur + 0.7; glide(m.sigFilter.frequency, 260, t, dur * 0.22); glide(m.sigGain.gain, 0.22, t, dur * 0.3);
    m.sigGain.gain.setTargetAtTime(1, this.sigEnd, 0.2); m.sigFilter.frequency.setTargetAtTime(20000, this.sigEnd, 0.2);                            // safety: comes back even if the move is broken up
    if (dur >= RISER) m.fire('riser', { t: t + dur - RISER }); else { m.fire('riser', { t, rate: RISER / dur }); }
  }
  private stopTime(t: number) {
    const m = this.mx, back = this.player ? this.player.grid(t + 0.62, 4) : t + 0.7; m.stop('riser', t, 0.01); m.side.gain.cancelScheduledValues(t);
    glide(m.sigGain.gain, 0.0001, t, 0.012); glide(m.sigFilter.frequency, 20000, t + 0.1, 0.05); m.sigGain.gain.setValueAtTime(1, back - 0.004); m.side.gain.setTargetAtTime(1, t, 0.05); this.sigEnd = back;
    if (this.player) { this.horns(back, 0.8, 0.5); const c = instKey('crash', 0, 0); m.note('crash', c, 0, 0, back, 0.8, 9, m.big); this.setHype(1, t); }
  }
  private clearSig(t: number) { glide(this.mx.sigGain.gain, 1, t, 0.05); glide(this.mx.sigFilter.frequency, 20000, t, 0.05); }

  // ---------- the family ----------
  crowdLevel(x: number, t: number) {
    x = clamp(x); if (Math.abs(x - this.level) < 0.015 && x !== 0) return; if (x === this.level) return; this.level = x;
    if (x > 0 && !this.bedCalm) { this.bedCalm = this.loop('bedCalm', t); this.bedHot = this.loop('bedHot', t + 0.4); }
    if (this.bedCalm) glide(this.bedCalm.gain, x === 0 ? 0 : 0.45 + 0.75 * Math.min(1, x * 1.6), t, 0.4); if (this.bedHot) glide(this.bedHot.gain, clamp((x - 0.4) / 0.6) ** 1.3, t, 0.5);
    this.setHype(Math.max(x * 0.95, this.hypeNow * 0.6), t);
  }
  private loop(id: string, t: number): GainNode | null { const b = this.bank.get(`s/${id}/0`); if (!b) return null; const s = this.mx.ctx.createBufferSource(), g = this.mx.ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(this.mx.crowd); s.start(t, Math.random() * 3); return g; }
  private react(id: Say, t: number, prio: number, g = 1, delay = 0.12) {
    if (t < this.crowdBusy && prio <= this.crowdPrio) return; this.crowdBusy = t + delay + (id === 'solo' || id === 'fingers' || id === 'giggle' ? 0.5 : 1.1); this.crowdPrio = prio;
    this.mx.fire(id, { t: t + delay + Math.random() * 0.06, g, pan: id === 'solo' || id === 'fingers' || id === 'giggle' ? Math.random() * 1.2 - 0.6 : 0 });
  }

  // ---------- events ----------
  event(e: GameEvent, s: MatchState, t: number) {
    const m = this.mx, P = (i: number): PlayerState | undefined => s.players[i], X = (i: number) => P(i)?.pos.x ?? 0;
    /** Small feet tap, big feet thud. */
    const body = (i: number) => { const p = P(i), b = p && ROSTER[p.char]?.body; if (!b) return { rate: 1, g: 1 }; const w = b.height * b.height * b.bulk / 3.2; return { rate: clamp(1.28 - 0.28 * w, 0.92, 1.35), g: clamp(0.55 + 0.45 * w, 0.5, 1.2) }; };
    const speed = (i: number) => { const v = P(i)?.vel; return v ? Math.hypot(v.x, v.z) : 0; }; const f = (id: string, i: number, o: Fire = {}) => m.fire(id, { t, x: X(i), ...o });
    switch (e.type) {
      case 'dribble': { const v = speed(e.idx), hard = v > 4.2 || !!P(e.idx)?.turboOn, u = clamp(v / 7); m.fire(hard ? 'dribbleHard' : 'dribble', { t, x: e.pos.x, rate: 1 + 0.1 * u, g: 0.8 + 0.4 * u }); break; }
      case 'bounce': {
        const u = clamp((e.speed - 0.6) / 7.5); if (e.speed < 0.35) break;
        if (e.surface === 'floor') m.fire(u > 0.45 ? 'bounceHard' : 'dribble', { t, x: e.pos.x, g: u > 0.45 ? 0.6 + 0.5 * u : 0.25 + 1.5 * u, rate: 0.94 + 0.1 * u });
        else if (e.surface === 'rim') { m.fire('rim', { t, x: e.pos.x, g: 0.35 + 0.75 * u, rate: 0.95 + 0.1 * Math.random() }); if (u > 0.55) m.duck(0.18, 0.02, t); }
        else if (e.surface === 'board') m.fire('board', { t, x: e.pos.x, g: 0.4 + 0.7 * u }); else m.fire('fence', { t, x: e.pos.x, g: 0.4 + 0.7 * u }); break;
      }
      case 'step': { const b = body(e.idx); f(e.hard ? 'stepHard' : 'step', e.idx, { rate: b.rate, g: b.g }); if (e.hard && Math.random() < 0.38) f('squeak', e.idx, { rate: b.rate, g: 0.7 + 0.4 * Math.random() }); break; }
      case 'jump': { const b = body(e.idx); f('jump', e.idx, b); break; }
      case 'land': { const b = body(e.idx); f('land', e.idx, { rate: b.rate, g: b.g * clamp(0.35 + e.speed / 7, 0.4, 1.35) }); break; }
      case 'pass': f(e.oop ? 'lob' : 'pass', e.from); break;
      case 'catch': f('catch', e.idx); break;
      case 'rebound': f('grab', e.idx); if (e.offensive && Math.random() < 0.4) this.react('solo', t, 1); break;
      case 'shotStart': f('flick', e.idx, { g: 0.6, rate: 0.85 }); break;
      case 'release': f('flick', e.idx, { rate: 1.1 }); if (e.quality === 'perfect') f('perfect', e.idx); if (e.signature) this.windUp(t, 0.85); break;
      case 'swipe': f('swing', e.idx); break;
      case 'steal': f('steal', e.idx); m.duck(0.25, 0.04, t); this.react(Math.random() < 0.5 ? 'ohh' : 'solo', t, 3, 0.75); break;
      case 'shove': f('shove', e.idx); m.duck(0.3, 0.05, t); if (Math.random() < 0.5) this.react('ohh', t, 2, 0.6); break;
      case 'block': f('block', e.idx); m.duck(0.55, 0.16, t); this.react('ohh', t, 6, 1.1, 0.1); if (Math.random() < 0.5) m.fire('fingers', { t: t + 0.7, pan: 0.5 }); break;
      case 'dunkStart': {
        f('dunkWhoosh', e.idx, { rate: e.signature ? 0.8 : 1 }); if (e.signature) { const p = P(e.idx), dur = p && Number.isFinite(p.dur) && p.dur > 0.5 ? p.dur * MOVES.signature.key / MOVES.signature.dur - Math.max(0, p.t) : MOVES.signature.key; this.windUp(t, clamp(dur, 0.35, 2.5)); }
        else if (e.oop) this.react('solo', t, 2, 0.8); break;
      }
      case 'dunk': {
        const x = e.hoop === 0 ? 10.6 : -10.6; this.lastDunk = t;
        if (e.signature) this.slam(e.idx, x, t, true); else { m.fire('dunk', { t, x, g: 0.95 + 0.1 * Math.random() }); m.duck(0.72, 0.3, t); this.react(e.oop ? 'cheer' : 'ohh', t, 7, 1.1, 0.14); m.fire('applause', { t: t + 0.55, g: 0.9 }); }
        break;
      }
      case 'score': {
        const x = e.team === 0 ? 10.6 : -10.6, dunked = e.how === 'dunk' || e.how === 'oop'; if (!dunked) { m.fire(e.swish ? 'swish' : 'netRough', { t, x }); m.duck(e.swish ? 0.4 : 0.2, 0.12, t); }
        if (e.signature && t - this.lastDunk > 0.4) this.slam(e.idx, x, t, false);
        else if (!e.signature) { this.scoreSting(t + (dunked ? 0.34 : 0.1), e.pts, dunked); if (!dunked) { const wow = e.pts >= 3 || (s.streak[e.idx] ?? 0) >= 2; this.react(wow ? 'ayy' : Math.random() < 0.6 ? 'ayy' : 'solo', t, wow ? 5 : 4, wow ? 1 : 0.7, 0.2); if (e.pts >= 3) m.fire('applause', { t: t + 0.6, g: 0.8 }); if (this.level > 0.55) m.fire('fingers', { t: t + 0.9, pan: -0.45, g: 0.8 }); } }
        break;
      }
      case 'miss': if (Math.random() < 0.45) this.react('aww', t, 1, 0.8, 0.25); break;
      case 'trick': {
        const c = clamp(e.combo, 1, 8), show = MOVES[e.move]?.dur > 0.8, rate = 1 + 0.055 * (c - 1); f(e.move === 'spin' ? 'spin' : show ? 'show' : 'trick', e.idx, { rate, g: 0.9 + 0.04 * c });
        if (e.move === 'offTheHead') f('bonk', e.idx, { at: MOVES.offTheHead.key }); this.climb(t + (show ? 0.3 : 0.05), c); if (c >= 3 || show) this.react(Math.random() < 0.5 ? 'solo' : 'ohh', t, 2, 0.55 + 0.05 * c, 0.3); if (show && Math.random() < 0.3) m.fire('giggle', { t: t + 0.8, pan: -0.4 }); break;
      }
      case 'ankles': f('slip', e.victim); m.duck(0.6, 0.45, t); this.react('ooh', t, 6, 1.1, 0.32); if (Math.random() < 0.6) m.fire('giggle', { t: t + 1.5, pan: 0.35 }); break;
      case 'hypeFull': { const n = this.tones(this.chord, 72, 8); n.forEach((q, k) => this.lead(q, t + k * 0.055, 0.5 + 0.05 * k)); this.horns(t + 0.44, 0.85, 0.9, 65); m.duck(0.35, 0.5, t); this.react('ayy', t, 4, 0.8, 0.45); this.setHype(Math.max(this.hypeNow, 0.8), t); break; }
      case 'onFire': f('ignite', e.idx); m.duck(0.5, 0.3, t); this.horns(t + 0.12, 0.7, 0.35, 60); this.horns(t + 0.3, 0.85, 0.8, 65); this.react('cheer', t, 5, 0.8, 0.3); break;
      case 'switch': f('swap', e.to); break;
      case 'whistle': if (e.why === 'shotclock') { m.fire('buzzer', { t }); m.duck(0.5, 0.6, t); } else m.fire(e.why === 'start' ? 'whistle' : 'whistleShort', { t, g: e.why === 'start' ? 1 : 0.8 }); if (e.why === 'start') this.react('cheer', t, 5, 0.7, 0.5); break;
      case 'gameOver': { const humans = s.players.filter((p) => p.human !== null), won = !humans.length || humans.some((p) => p.team === e.winner); this.jingle(won, t + 0.35); break; }
    }
    if (e.type !== 'step' && e.type !== 'dribble') { const h = Math.max(s.hype?.[0] ?? 0, s.hype?.[1] ?? 0); this.setHype(Math.max(this.level * 0.95, h * 0.85, t < this.sigEnd + 4 && this.sigEnd > 0 ? this.hypeNow : 0), t); }
  }
  private slam(idx: number, x: number, t: number, dunk: boolean) {
    const m = this.mx, fx = 'fx_' + (this.fxOf(idx) ?? 'fire'); this.stopTime(t);
    if (dunk) m.fire('dunkBig', { t, x: x * 0.6, rate: 1 }); else { m.fire('dunk', { t, x: x * 0.6, g: 0.8 }); m.fire('swish', { t, x }); }
    if (sfxDef(fx)) m.fire(fx, { t: t + 0.14, x: x * 0.35, g: 0.9 }); this.react('cheer', t, 9, 1.15, 0.42);
  }
  fxOf: (idx: number) => string | undefined = () => undefined;
  /** Rising chord tone for each move of a combo, always in the key of the track. */
  private climb(t: number, combo: number) { const n = this.tones(this.chord, 72, 8), c = Math.min(7, combo - 1); this.lead(n[c], t, 0.34 + 0.03 * combo, 0.3); if (combo >= 3) this.lead(n[Math.min(7, c + 1)], t + 0.075, 0.3 + 0.03 * combo, 0.4); if (combo >= 5) this.lead(n[Math.min(7, c + 2)], t + 0.15, 0.5, 0.5); }
  private scoreSting(t: number, pts: number, dunk: boolean) { const n = this.tones(this.chord, 74, 6), k = pts >= 3 ? 5 : 3; if (!dunk) for (let i = 0; i < k; i++) this.lead(n[i], t + i * 0.07, 0.42 + i * 0.05, 0.5); this.horns(t + (dunk ? 0 : k * 0.07), pts >= 3 ? 0.66 : dunk ? 0.6 : 0.46, pts >= 3 ? 0.7 : 0.32, pts >= 3 ? 65 : 62); }
  /** Win: a strutting fanfare. Lose: a warm shrug that still ends on a major chord. */
  jingle(win: boolean, t: number) {
    const s = this.player?.song, k = 60 + (((s?.key ?? 2) + 5) % 12) - 5, b = 60 / 104, m = this.mx, sc = (d: number) => k + MAJOR[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7); this.jingleUntil = t + 5;
    const line: [number, number, number, number][] = win ? [[0, 4, 0.5, 0.8], [0.75, 4, 0.2, 0.6], [1, 6, 0.45, 0.8], [1.5, 7, 0.9, 0.95], [2.5, 6, 0.4, 0.7], [3, 7, 0.4, 0.8], [3.5, 9, 0.4, 0.9], [4, 11, 2.4, 1]] : [[0, 7, 0.7, 0.6], [0.75, 6, 0.6, 0.55], [1.5, 4, 0.9, 0.6], [2.5, 5, 0.4, 0.5], [3, 3, 0.8, 0.55], [4, 2, 2.6, 0.6]];
    const chords: [number, number[], number][] = win ? [[0, [-3, 0, 2], 0.6], [1.5, [-4, -1, 3], 0.9], [2.5, [-3, 0, 4], 0.4], [3.5, [-2, 1, 4], 0.4], [4, [0, 2, 4, 5], 2.4]] : [[0, [0, 2, 4], 1.3], [1.5, [-2, 0, 2], 1.3], [3, [-4, -1, 1], 0.9], [4, [-3, 0, 4], 2.6]];
    if (this.player) { this.player.level(win ? 0.0 : 0.0, t - 0.1, 0.09); this.player.level(0.55, t + 4.4, 0.9); }
    for (const [q, d, l, v] of line) { this.inst('brass', sc(d), t + q * b, v * (win ? 0.95 : 0.6), l * b); this.lead(sc(d) + 12, t + q * b, v * 0.75, l * b + 0.2); }
    for (const [q, ds, l] of chords) for (const d of ds) this.inst('brass', sc(d) - (sc(d) > k + 7 ? 12 : 0), t + q * b, win ? 0.55 : 0.4, l * b);
    if (win) { for (const q of [0, 1.5, 4]) m.fire('land', { t: t + q * b, g: 1.6, rate: 0.9 }); for (const q of [1, 2.5, 3, 3.5]) m.fire('clapAll', { t: t + q * b, g: 1.1 }); m.note('crash', 'i/crash/0/0', 0, 0, t + 4 * b, 0.9, 9, m.big); this.react('cheer', t, 9, 1.1, 4 * b); m.fire('applause', { t: t + 5.6 * b }); m.fire('fingers', { t: t + 6 * b, pan: 0.5 }); }
    else { this.react('aww', t, 9, 1, 0.1); m.fire('applause', { t: t + 5 * b, g: 0.8 }); }
  }
  /** Things that happen between events: shot clock ticks, a relative piping up now and then. */
  idle(s: MatchState | null, t: number) {
    if (!s) return; const fresh = s.tick !== this.lastTick; this.lastTick = s.tick; if (!fresh) return;
    const c = Math.ceil(s.shotClock); if (s.phase === 'live' && c !== this.lastClock) { if (c >= 1 && c <= 3 && this.lastClock === c + 1) this.mx.fire('clockTick', { t, rate: 1 + (3 - c) * 0.06 }); } this.lastClock = c;
    if (this.level > 0.05 && t > this.nextIdle) { if (this.nextIdle > 0) this.react(Math.random() < 0.18 ? 'giggle' : Math.random() < 0.15 ? 'fingers' : 'solo', t, 0, 0.35 + 0.4 * this.level); this.nextIdle = t + 5 + Math.random() * 9 * (1.3 - this.level); }
  }
}
