// Notation helpers for the composed tracks. Everything here is plain data, so harmony and rhythm can be unit tested.
import { clamp, hash, rng, type Rng } from './dsp.ts';
import type { InstId } from './instruments.ts';

export interface Chord { n: string; b: number; v: number[]; s?: number[]; f?: number }   // name, bass midi, voicing, own scale (pitch classes) if not diatonic, what replaces the fifth over an inverted bass
export interface Note {
  s: number; d: number;                 // start and length in 16ths from the bar line
  i: InstId; m: number; v: number;      // instrument, midi note (0 for drums), velocity 0..1
  o: number;                            // human timing offset, seconds
  to?: number;                          // slide target
  h?: boolean;                          // only heard when the game is hyped
  a?: number;                           // chromatic approach: -1 from below, 1 from above the next bar's root
}
export interface Bar { sec: string; c: Chord; notes: Note[] }
export interface Strip { g: number; pan?: number; rev?: number; dly?: number; grp: 'drums' | 'perc' | 'bass' | 'keys' | 'lead'; trem?: number; chorus?: number }
export interface Song {
  id: string; bpm: number; swing: number; key: number; scale: number[];
  bars: Bar[]; loopFrom: number;        // after the last bar, playback continues here
  strips: Partial<Record<InstId, Strip>>;
  delay: number;                        // echo time in 16ths
  bed?: InstId;                         // looped texture
}
export interface Ctx { i: number; n: number; last: boolean; c: Chord; next: Chord; bar: Bar; abs: number; pass: number; r: Rng }
const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = (s: string) => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); if (!m) throw new Error('bad note ' + s); return PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1); };
export const MAJOR = [0, 2, 4, 5, 7, 9, 11];
export interface Opt { h?: boolean; v?: number; tr?: number; pan?: number; dia?: number; gate?: number }

export class Writer {
  bars: Bar[] = []; r: Rng; pass = 0; loopFrom = 0; id: string; bpm: number; swing: number; key: number; late: number;
  constructor(id: string, bpm: number, swing: number, key: number, late = 0) { this.id = id; this.bpm = bpm; this.swing = swing; this.key = key; this.late = late; this.r = rng(hash(id)); }
  get scale() { return MAJOR.map((x) => (x + this.key) % 12); }
  /** One bar per chord in the list, repeated `times`. */
  section(sec: string, chords: Chord[], times: number, f: (b: Ctx) => void) {
    const n = chords.length * times, start = this.bars.length;
    for (let i = 0; i < n; i++) this.bars.push({ sec: `${sec}${this.pass ? "'" : ''}`, c: chords[i % chords.length], notes: [] });
    for (let i = 0; i < n; i++) f({ i, n, last: i === n - 1, c: chords[i % chords.length], next: chords[(i + 1) % chords.length], bar: this.bars[start + i], abs: start + i, pass: this.pass, r: this.r });
  }
  put(bar: Bar, i: InstId, s: number, d: number, m: number, v: number, o: Opt & { to?: number; a?: number; ms?: number } = {}) {
    const drum = m === 0, odd = Number.isInteger(s) && s % 2 === 1;
    const off = (odd ? this.swing * 15 / this.bpm : 0) + this.r.gauss() * (i.startsWith('kick') || i === 'b808' || i === 'log' ? 0.0008 : 0.0028) + (i === 'snare' || i === 'claps' ? this.late : 0) + (o.ms ?? 0) / 1000;
    const n: Note = { s, d, i, m: drum ? 0 : m + (o.tr ?? 0), v: clamp(v * (o.v ?? 1) * (1 + this.r.gauss() * 0.07), 0.04, 1), o: off };
    if (o.to !== undefined) n.to = o.to + (o.tr ?? 0); if (o.h) n.h = true; if (o.a) n.a = o.a;
    bar.notes.push(n);
  }
  /** Drum line: digits 1..9 are velocities, 16 characters to the bar. */
  d(b: Ctx, i: InstId, p: string, o: Opt = {}) { for (let s = 0; s < p.length; s++) if (p[s] !== '.' && p[s] !== ' ') this.put(b.bar, i, s, 1, 0, +p[s] / 9, o); }
  /** Even / odd bar alternation with an optional fill in the last bar of the section. */
  alt(b: Ctx, i: InstId, even: string, odd: string, fill?: string, o: Opt = {}) { this.d(b, i, fill !== undefined && b.last ? fill : b.i % 2 ? odd : even, o); }
  /** Chord stab, strummed upward. */
  ch(b: Ctx, i: InstId, s: number, d: number, v: number, o: Opt & { roll?: number; notes?: number[] } = {}) { (o.notes ?? b.c.v).forEach((m, k) => this.put(b.bar, i, s, d, m, v * (k ? 0.92 : 1), { ...o, ms: k * (o.roll ?? 7) })); }
  /** Picks chord tones by index: digits choose the tone, wrapping up an octave past the top. */
  arp(b: Ctx, i: InstId, p: string, d: number, v: number, o: Opt = {}) { for (let s = 0; s < p.length; s++) if (p[s] !== '.') { const k = +p[s], n = b.c.v.length; this.put(b.bar, i, s, d, b.c.v[k % n] + 12 * Math.floor(k / n), v * (s % 4 ? 0.85 : 1), o); } }
  /** Melody "G5:3 _:1 | A5:4 ...": note:length in 16ths, "|" at every bar line (checked). `dia` harmonises in scale steps. */
  mel(from: number, i: InstId, text: string, v: number, o: Opt = {}) {
    text.split('|').forEach((bar, k) => {
      let s = 0; const B = this.bars[from + k]; if (!B) throw new Error(`${this.id}: melody runs past the end`);
      for (const tok of bar.trim().split(/\s+/)) {
        const [n, len] = tok.split(':'), d = +len; if (!(d > 0)) throw new Error('bad token ' + tok);
        if (n !== '_') { let m = midi(n); if (o.dia) m = this.shift(m, o.dia, B.c); this.put(B, i, s, d * (o.gate ?? 0.94), m, v * (s % 4 === 0 ? 1 : 0.9), o); }
        s += d;
      }
      if (Math.abs(s - 16) > 1e-6) throw new Error(`${this.id} bar ${k}: "${bar}" is ${s} steps`);
    });
  }
  /** Moves a note by scale steps inside the chord's own scale. */
  shift(m: number, steps: number, c: Chord): number { const sc = allowed(c, this.scale); let k = Math.abs(steps); const dir = Math.sign(steps); while (k > 0) { m += dir; if (sc.has(((m % 12) + 12) % 12)) k--; } return m; }
  /** Bass figure: [step, semitones above the root, length, velocity]; 'n' = chromatic approach to the next root. */
  bass(b: Ctx, i: InstId, fig: [number, number | 'n' | 'N', number, number][], o: Opt & { base?: number } = {}) {
    const fold = (m: number) => o.base === undefined ? m : m - 12 * Math.floor((m - o.base) / 12);
    for (const [s, iv, d, v] of fig) {
      if (typeof iv === 'number') { const m = fold(b.c.b) + (iv === 7 ? b.c.f ?? 7 : iv); this.put(b.bar, i, s, d, m, v, o); }
      else { const a = iv === 'n' ? -1 : 1; this.put(b.bar, i, s, d, b.next.b + a, v, { ...o, a }); }
    }
  }
  done(strips: Song['strips'], delay: number, bed?: InstId): Song {
    this.bars.forEach((b, k) => { const to = (this.bars[k + 1] ?? this.bars[this.loopFrom]).c.b; for (const n of b.notes) if (n.a) n.m = to + n.a; });     // lead into what really follows, across section borders too
    for (const b of this.bars) b.notes.sort((x, y) => x.s + x.o * 8 - y.s - y.o * 8); return { id: this.id, bpm: this.bpm, swing: this.swing, key: this.key, scale: this.scale, bars: this.bars, loopFrom: this.loopFrom, strips, delay, bed };
  }
}
export const allowed = (c: Chord, scale: number[]): Set<number> => new Set([...(c.s ?? scale), ...c.v.map((m) => m % 12), c.b % 12]);
export const barSeconds = (s: Song) => 240 / s.bpm;
