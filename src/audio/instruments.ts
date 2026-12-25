// Music instruments as one-shots. Pitched ones are sampled every 3 semitones and shifted by at most one.
import { SR, ad, add, bq, buf, clamp, crush, db, edges, fill, gain, hump, lerp, loudness, mix, modes, mtof, mul, noise, norm, osc, peak, pink, place, pluck, pts, sat, svf, type Chs, type Rng, type Sig, ex, sn, tanh } from './dsp.ts';
import { clap as handClap, clapTogether } from './voices.ts';

const TAU = Math.PI * 2;
const sweep = (sec: number, f: (t: number) => number, a: (t: number) => number): Sig => { let p = 0; return fill(sec, (t) => { p += f(t) / SR; return sn(p) * a(t); }); };
const nz = (sec: number, r: Rng, type: 'hp' | 'bp' | 'lp', f: number, q: number, e: (t: number) => number) => mul(bq(noise(sec, r), type, f, q), e);

// ---------- pitched ----------
/** FM electric piano: soft bark at the start, bell-like tine, warm decay. */
export function rhodes(m: number, r: Rng): Sig {
  const f = mtof(m), L = 2.9, T = clamp(2.1 - (m - 50) * 0.022, 0.9, 2.2);
  const x = fill(L, (t) => { const e = ex(t / T); return (sn(f * t + (0.35 + 1.25 * ex(t * 5)) * sn(f * t) / TAU) + 0.16 * sn(2.002 * f * t) * ex(t * 3) + 0.1 * ex(t * 20) * sn(f * 7.03 * t)) * e; });
  add(x, nz(0.03, r, 'bp', 700, 0.8, ad(0.0005, 0.005)), 0, 0.2);
  return edges(sat(norm(bq(x, 'lp', 3400)), 1.25), 0.002, 0.3);
}
/** Plucked double-bass: dark string, wooden body, finger thump and a tiny scoop into the note. */
export function upright(m: number, r: Rng): Sig {
  const f = mtof(m), x = pluck(1.7, f, r, 0.3, 0.2, 2.4);
  const fund = sweep(1.7, (t) => f * (1 - 0.018 * ex(t * 40)), (t) => Math.min(1, t / 0.012) * ex(t * 2.3));
  const o = mix(1.7, [norm(bq(x, 'lp', 2200)), 0.95], [fund, 0.6], [sweep(1.7, () => f * 2, (t) => ex(t * 3.2)), 0.28], [nz(0.07, r, 'bp', 260, 0.9, ad(0.001, 0.014)), 0.55], [nz(0.03, r, 'bp', 1500, 0.9, ad(0.0005, 0.004)), 0.12]);
  bq(o, 'pk', 110, 1, 2.5); bq(o, 'pk', 240, 1.2, 2); return edges(sat(norm(o), 2.1), 0.002, 0.25);
}
export function vibes(m: number, r: Rng): Sig { const f = mtof(m), x = modes(2.4, [[f, 1, 3.2], [f * 4, 0.16, 0.7], [f * 9.9, 0.05, 0.12]]); mul(x, (t) => 1 + 0.16 * sn(5.2 * t)); add(x, nz(0.02, r, 'bp', 1800, 0.8, ad(0.0005, 0.004)), 0, 0.12); return edges(norm(x), 0.0015, 0.3); }
/** Soft flugelhorn-ish lead: a filtered saw that blooms, with breath and late vibrato. */
export function flugel(m: number, r: Rng): Sig {
  const f = mtof(m), L = 1.9, v = (t: number) => 1 + 0.0055 * sn(5.1 * t) * clamp((t - 0.25) * 4) - 0.02 * ex(t * 28), x = osc(L, 'saw', (t) => f * v(t));
  svf(x, 'lp', (t) => Math.min(4200, f * (1.4 + 2.3 * Math.exp(-((t - 0.09) ** 2) / 0.012) + 1.5 * clamp(t * 5))), 0.75);
  add(x, nz(L, r, 'bp', Math.min(5200, f * 3), 0.9, (t) => 0.045 * ex(t * 3) + 0.012)); return edges(mul(norm(x), pts([0, 0], [0.035, 1], [0.3, 0.82], [1.9, 0.7])), 0.001, 0.1);
}
/** Clean palm-wine / highlife electric guitar: bright pick, short sustain. */
export function guitar(m: number, r: Rng): Sig { const f = mtof(m), x = pluck(1.25, f, r, 0.62, 0.21, 1.9); bq(x, 'hp', 160); bq(x, 'pk', 2300, 0.9, 1.5); bq(x, 'lp', 5600); norm(x); add(x, sweep(1.25, () => f, (t) => ex(t * 3.4)), 0, 0.55); add(x, nz(0.012, r, 'hp', 2500, 0.7, ad(0.0003, 0.002)), 0, 0.18); return edges(sat(norm(x), 1.5), 0.0008, 0.2); }
export function balafon(m: number, r: Rng): Sig { const f = mtof(m); return edges(norm(mix(0.8, [modes(0.8, [[f, 1, 0.55], [f * 2.02, 0.12, 0.22], [f * 3.93, 0.32, 0.16], [f * 9.2, 0.1, 0.05]]), 1], [nz(0.03, r, 'bp', 900, 0.9, ad(0.0004, 0.005)), 0.35])), 0.0006, 0.08); }
export function flute(m: number, r: Rng): Sig {
  const f = mtof(m), L = 1.7; let p = 0; const b = svf(noise(L, r), 'bp', () => f * 1.5, 1.4);
  return edges(norm(fill(L, (t, i) => { p += f * (1 + 0.006 * sn(5.4 * t) * clamp((t - 0.2) * 4) - 0.025 * ex(t * 30)) / SR; const v = 1 + 0.12 * sn(5.4 * t) * clamp((t - 0.2) * 4); return ((sn(p) + 0.28 * sn(2 * p) + 0.09 * sn(3 * p)) * v + b[i] * (0.14 + 0.5 * ex(t * 22))) * Math.min(1, t / 0.03); })), 0.002, 0.12);
}
/** Log drum: a tuned, saturated wooden boom whose first overtones let small speakers follow the line. */
export function log(m: number, r: Rng): Sig {
  const f = mtof(m); let p = 0; const x = fill(0.95, (t) => { p += f * (1 + 1.1 * ex(t * 55)) / SR; return sn(p + 1.6 * ex(t * 16) * sn(2 * p) / TAU) * ex(t * 4.6); });
  add(x, nz(0.03, r, 'bp', 1100, 1, ad(0.0004, 0.006)), 0, 0.3); return edges(bq(sat(norm(x), 2.6), 'lp', 2600), 0.001, 0.1);
}
export function sub(m: number, _r: Rng): Sig { const f = mtof(m); return edges(sat(norm(fill(1.6, (t) => (sn(f * t) + 0.22 * sn(2 * f * t) + 0.07 * sn(3 * f * t)) * Math.min(1, t / 0.008) * ex(t * 0.9))), 1.4), 0.002, 0.2); }
/** 808: pitch-knock, long tail, tape-style drive for audibility on laptops. */
export function b808(m: number, r: Rng): Sig { const f = mtof(m); let p = 0; const x = fill(2.1, (t) => { p += f * (1 + 2.4 * ex(t * 60)) / SR; return (sn(p) + 0.2 * sn(2 * p) + 0.13 * sn(3 * p)) * ex(t * 1.25); }); add(x, nz(0.02, r, 'bp', 1400, 0.8, ad(0.0003, 0.003)), 0, 0.35); for (let i = 0; i < x.length; i++) { const v = tanh(x[i] * 2.9 + 0.3) - tanh(0.3); x[i] = v; } return edges(bq(bq(x, 'hp', 26), 'lp', 2200), 0.001, 0.3); }
export function bell(m: number, r: Rng, v = 1): Sig {
  const f = mtof(m), T = clamp(1.05 - (m - 72) * 0.014, 0.4, 1.2), I = 1.5 * v * clamp(1.25 - (m - 66) / 34, 0.35, 1.1);      // high notes need less metal or they get shrill
  return edges(norm(bq(fill(2.1, (t) => sn(f * t + I * ex(t * 7) * sn(3.5 * f * t) / TAU) * ex(t / (T * 0.5)) + 0.25 * sn(2.756 * f * t) * ex(t * 9)), 'lp', 9000)), 0.001, 0.2);
}
export function celesta(m: number, r: Rng, v = 1): Sig { const f = mtof(m), k = clamp(1.3 - (m - 72) * 0.02, 0.45, 1.5); return edges(norm(mix(1.7, [modes(1.7, [[f, 1, 1.9 * k], [f * 2.0, 0.1, 0.9 * k], [f * 4.02, 0.3 * v, 0.55 * k], [f * 10.4, 0.05 * v, 0.1]]), 1], [nz(0.02, r, 'bp', 2600, 0.9, ad(0.0004, 0.003)), 0.14 * v])), 0.001, 0.2); }
/** Brass section: three players, filter follows the breath. */
export function brass(m: number, r: Rng, L = 2.6, bright = 0.75): Sig {
  const f = mtof(m), x = buf(L);
  for (const d of [-0.0045, 0.001, 0.005]) { const vf = r.r(4.7, 5.6), dly = r.r(0, 0.012), sc = r.r(0.012, 0.03); add(x, osc(L, 'saw', (t) => f * (1 + d + 0.0045 * sn(vf * t) * clamp((t - 0.3) * 2.5) - sc * ex(t * 32)), r()), dly, 0.33); }
  svf(x, 'lp', (t) => Math.min(6800, f * 1.2 + 2600 * bright * (Math.min(1, t / 0.055) * (0.62 + 0.38 * ex(t * 7)))), 0.72); bq(x, 'pk', 1100, 0.9, 2.5);
  return edges(mul(norm(x), pts([0, 0], [0.03, 1], [0.16, 0.8], [L, 0.72])), 0.001, Math.min(0.15, L * 0.3));
}
/** Slow, wide string/air pad. */
export function pad(m: number, r: Rng): Chs {
  const f = mtof(m), L = 4.2; return [0, 1].map(() => { const x = buf(L); for (let k = 0; k < 3; k++) add(x, osc(L, 'saw', ((d, v) => (t: number) => f * (1 + d + 0.002 * Math.sin(v * t)))(r.r(-0.006, 0.006), r.r(2, 5)), r()), 0, 0.3); svf(x, 'lp', (t) => Math.min(2600, f * 2 + 700 * Math.min(1, t / 1.2)), 0.6); return edges(mul(norm(x), pts([0, 0], [0.35, 0.9], [1, 1], [L, 0.8])), 0.002, 0.5); });
}
/** Hand drum that bends like a talking drum: v 0 = falls, 1 = rises, 2 = flat. */
export function talking(m: number, r: Rng, bend: number): Sig {
  const f = mtof(m), g = bend === 0 ? pts([0, 1.32], [0.22, 0.86]) : bend === 1 ? pts([0, 0.88], [0.05, 0.9], [0.24, 1.42]) : () => 1; let p = 0;
  const x = fill(0.42, (t) => { p += f * g(t) * (1 + 0.5 * ex(t * 90)) / SR; return (sn(p) + 0.25 * sn(1.58 * p) * ex(t * 12) + 0.12 * sn(2.3 * p) * ex(t * 20)) * ex(t * 7.5); });
  add(x, nz(0.03, r, 'bp', 1500, 0.8, ad(0.0003, 0.004)), 0, 0.4); return edges(sat(norm(x), 1.3), 0.0006, 0.06);
}

// ---------- drums ----------
const kickBap = (r: Rng) => crush(sat(norm(mix(0.4, [sweep(0.4, (t) => 52 + 120 * ex(t * 42), (t) => Math.min(1, t / 0.001) * ex(t * 10.5)), 1], [nz(0.03, r, 'bp', 2100, 0.7, ad(0.0003, 0.004)), 1.0], [nz(0.06, r, 'bp', 340, 0.7, ad(0.0006, 0.014)), 1.6])), 2), 30000, 12);
const snareBap = (r: Rng, k: number) => bq(crush(sat(norm(mix(0.34, [modes(0.2, [[188, 1, 0.13], [331, 0.55, 0.09]], r), 0.9], [nz(0.3, r, 'bp', 2300 + 250 * k, 0.5, (t) => ex(t * 17)), 1.5], [nz(0.2, r, 'hp', 4300, 0.7, (t) => ex(t * 32)), 0.5])), 1.8), 28000, 11), 'hs', 6500, 0.7, -4);
const rimshot = (r: Rng) => norm(mix(0.12, [modes(0.12, [[520, 0.8, 0.05], [1690, 1, 0.045], [2480, 0.4, 0.03]], r), 0.7], [nz(0.02, r, 'bp', 3000, 0.8, ad(0.0002, 0.002)), 0.5]));
const metalRaw = (sec: number, r: Rng, d: number, bright: number) => { const x = buf(sec); for (const f of [205.3, 304.4, 369.6, 522.7, 800, 1053]) { const k = r.r(0.998, 1.002); add(x, osc(sec, 'sq', () => f * 1.63 * k, r()), 0, 0.2); } const o = mix(sec, [bq(bq(x, 'hp', 6800), 'hp', 5200), 1.1], [bq(noise(sec, r), 'hp', 6500), 0.4]); return mul(bq(o, 'lp', bright), ad(0.0006, d)); };
const metal = (sec: number, r: Rng, d: number, bright: number) => edges(norm(metalRaw(sec, r, d, bright)), 0.0004, 0.01);
const crash = (r: Rng) => [0, 1].map(() => edges(norm(mix(2.4, [mul(bq(bq(noise(2.4, r), 'hp', 2600), 'lp', 8500), (t) => Math.min(1, t / 0.002) * (0.6 * ex(t * 7) + 0.4 * ex(t * 1.9))), 0.8], [modes(2.4, Array.from({ length: 26 }, () => [r.r(900, 8500), r.r(0.02, 0.09), r.r(0.5, 1.9)] as [number, number, number]), r), 1])), 0.001, 0.3));
const shaker = (r: Rng, len = 0.09) => edges(norm(mul(bq(bq(bq(noise(len, r), 'bp', 5600, 0.7), 'hp', 3200), 'lp', 9500), hump(len * 0.42, len, 1.4))), 0.001, 0.01);
const shekere = (r: Rng, acc: number) => { const o = buf(0.2); for (let i = 0; i < 70; i++) { const u = r(); add(o, nz(0.012, r, 'bp', r.r(2800, 6800), 2, ad(0.0004, 0.0025)), 0.004 + (acc ? 0.03 : 0.018) * r() + 0.1 * u ** 3, r.r(0.3, 1)); } if (acc) add(o, modes(0.14, [[205, 1, 0.09], [330, 0.4, 0.06]], r), 0.012, 0.8); return edges(norm(o), 0.001, 0.02); };
const conga = (r: Rng, f: number, kind: 0 | 1 | 2) => kind === 1 ? norm(mix(0.2, [modes(0.2, [[f * 1.9, 0.8, 0.07], [f * 3.4, 0.6, 0.05], [f * 5.1, 0.4, 0.035]], r), 0.6], [nz(0.06, r, 'bp', 2100, 0.9, ad(0.0003, 0.009)), 1.1]))
  : norm(mix(0.45, [sweep(0.45, (t) => f * (1 + 0.14 * ex(t * 45)), (t) => ex(t * (kind ? 26 : 9))), 1], [modes(0.2, [[f * 1.52, 0.4, 0.1], [f * 2.3, 0.22, 0.06]], r), 0.7], [nz(0.02, r, 'bp', 1300, 0.8, ad(0.0003, 0.004)), 0.3]));
const agogo = (r: Rng, f: number) => norm(mix(0.4, [modes(0.4, [[f, 1, 0.3], [f * 1.51, 0.35, 0.16], [f * 2.71, 0.5, 0.17], [f * 4.13, 0.25, 0.09]], r), 0.7], [nz(0.01, r, 'hp', 3000, 0.7, ad(0.0002, 0.0015)), 0.25]));
const clave = (r: Rng) => norm(modes(0.12, [[2350, 1, 0.055], [3650, 0.2, 0.03]], r));
const kick808 = (r: Rng) => sat(norm(mix(0.3, [sweep(0.3, (t) => 48 + 190 * ex(t * 55), (t) => ex(t * 14)), 1], [nz(0.02, r, 'bp', 3000, 0.8, ad(0.0002, 0.0028)), 0.9], [nz(0.05, r, 'bp', 300, 0.8, ad(0.0005, 0.01)), 1.4])), 2.2);
const clapTrap = (r: Rng) => { const o = buf(0.36); for (const [t, g] of [[0, 0.6], [0.011, 0.7], [0.022, 1]]) add(o, nz(0.3, r, 'bp', 1450, 0.9, t === 0.022 ? ad(0.0004, 0.045) : ad(0.0004, 0.005)), t, g); add(o, nz(0.16, r, 'hp', 3600, 0.7, ad(0.0004, 0.02)), 0.022, 0.35); add(o, modes(0.14, [[205, 1, 0.09]], r), 0.02, 0.35); return bq(sat(norm(o), 1.6), 'hs', 7000, 0.7, -3); };
const snap = (r: Rng) => norm(mix(0.12, [nz(0.1, r, 'bp', 2050, 2.4, ad(0.0005, 0.011)), 1], [nz(0.05, r, 'bp', 3300, 1.6, ad(0.0003, 0.004)), 0.6], [nz(0.04, r, 'bp', 900, 1.5, ad(0.0006, 0.006)), 0.4]));
/** A strap of sleigh bells: dozens of little jingles, each slightly late. */
const sleigh = (r: Rng, acc: number): Chs => { const o: Chs = [buf(0.42), buf(0.42)]; for (let i = 0; i < 44; i++) { const f = r.r(3600, 7400), t = Math.abs(r.gauss()) * 0.02 + (r() < 0.3 ? r.r(0.03, 0.07) : 0); place(o, edges(modes(0.32, [[f, 1, r.r(0.09, 0.26)], [f * r.r(1.3, 1.6), 0.5, 0.1]], r), 0.0008, 0.02), t, r.r(-0.7, 0.7), r.r(0.2, 1) * (acc ? 1 : 0.7)); } const p = peak(...o); for (const c of o) bq(gain(c, 1 / p), 'hs', 8000, 0.7, -3); return o; };
const tamb = (r: Rng) => { const o = buf(0.2); for (let i = 0; i < 16; i++) { const f = r.r(4200, 8200); add(o, modes(0.12, [[f, 1, 0.07], [f * 1.41, 0.6, 0.05]], r), r() * 0.018, r.r(0.3, 1)); } return edges(norm(mix(0.2, [o, 0.25], [shaker(r), 0.5])), 0.0008, 0.02); };
/** Record surface: hiss, sparse ticks and a hint of rumble, looped. */
function vinyl(r: Rng): Chs {
  const L = 7, o: Chs = [bq(bq(pink(L, r), 'hp', 900), 'lp', 6500), bq(bq(pink(L, r), 'hp', 900), 'lp', 6500)]; for (const c of o) gain(c, 0.05);
  for (let i = 0; i < 150; i++) { const g = r() ** 3; place(o, nz(0.012, r, 'bp', r.r(900, 4800), 1.4, ad(0.0002, r.r(0.0005, 0.002))), r() * (L - 0.05), r.r(-0.6, 0.6), 0.1 + 0.9 * g); }
  for (const c of o) { const n = 2400; for (let i = 0; i < n; i++) c[i] = c[i] * (i / n) + c[c.length - n + i] * (1 - i / n); }   // crossfade the seam
  return o.map((c) => c.slice(0, c.length - 2400));
}

// ---------- table ----------
export type Kit = 'menu' | 'lagos' | 'rooftop' | 'xmas';
export interface InstDef {
  kits: Kit[]; lvl: number;                       // calibrated K-weighted level of a full-velocity hit (loudest 100 ms)
  lo?: number; hi?: number; make: (m: number, r: Rng, v: number) => Sig | Chs;
  n?: number;                                     // drum variants
  step?: number;                                  // semitones between sampled notes (default ZONE)
  rel?: number;                                   // release time constant when a note ends early
  loop?: boolean;
}
const P = (kits: Kit[], lo: number, hi: number, lvl: number, make: InstDef['make'], rel = 0.08, step = 3): InstDef => ({ kits, lo, hi, lvl, make, rel, step });
const D = (kits: Kit[], lvl: number, n: number, make: (r: Rng, v: number) => Sig | Chs, o: Partial<InstDef> = {}): InstDef => ({ kits, lvl, n, make: (_m, r, v) => make(r, v), ...o });
const ALL: Kit[] = ['menu', 'lagos', 'rooftop', 'xmas'];
export const INST = {
  rhodes: P(['menu', 'xmas'], 45, 78, -20, rhodes, 0.16), upright: P(['menu', 'xmas'], 27, 51, -20, upright, 0.05), vibes: P(['menu'], 66, 96, -20, vibes, 0.25), flugel: P(['menu'], 57, 87, -20, flugel, 0.06),
  guitar: P(['lagos'], 60, 90, -20, guitar, 0.05), balafon: P(['lagos'], 60, 96, -20, balafon, 0.2), flute: P(['lagos', 'rooftop'], 66, 93, -20, flute, 0.06), log: P(['lagos'], 36, 60, -18, log, 0.06), sub: P(['lagos'], 27, 48, -20, sub, 0.04),
  b808: P(['rooftop'], 27, 42, -17, b808, 0.04), bell: P(['rooftop'], 66, 96, -20, (m, r) => bell(m, r), 0.3), pad: P(['rooftop', 'xmas', 'menu'], 48, 78, -20, pad, 0.25, 6),
  celesta: P(['xmas'], 69, 99, -20, (m, r) => celesta(m, r), 0.3), brass: P(ALL, 45, 87, -20, (m, r) => brass(m, r), 0.07),
  talkDown: P(['lagos'], 48, 60, -20, (m, r) => talking(m, r, 0), 0.1), talkUp: P(['lagos'], 48, 60, -20, (m, r) => talking(m, r, 1), 0.1), talkFlat: P(['lagos'], 48, 63, -20, (m, r) => talking(m, r, 2), 0.1),
  kick: D(['menu', 'xmas'], -15, 3, kickBap), snare: D(['menu', 'xmas'], -16, 4, (r, v) => snareBap(r, v)), rimshot: D(['menu', 'lagos', 'xmas'], -20, 3, rimshot), hat: D(ALL, -27, 5, (r) => metal(0.08, r, 0.018, 9500)), hatOpen: D(ALL, -25, 2, (r) => metal(0.42, r, 0.12, 9000)),
  crash: D(ALL, -20, 1, crash), shaker: D(ALL, -28, 5, (r) => shaker(r)), snap: D(['menu', 'xmas', 'rooftop'], -21, 3, snap), claps: D(ALL, -20, 4, (r) => clapTogether(r)), vinyl: D(['menu'], -40, 1, vinyl, { loop: true }),
  kickAfro: D(['lagos'], -15, 2, (r) => sat(norm(mix(0.36, [sweep(0.36, (t) => 50 + 95 * ex(t * 38), (t) => ex(t * 11)), 1], [nz(0.03, r, 'bp', 1700, 0.7, ad(0.0003, 0.004)), 0.9], [nz(0.05, r, 'bp', 330, 0.8, ad(0.0006, 0.011)), 1.5])), 1.7)), snareAfro: D(['lagos'], -18, 3, (r) => norm(mix(0.22, [modes(0.16, [[262, 1, 0.09], [438, 0.6, 0.07]], r), 0.8], [nz(0.18, r, 'bp', 3000, 0.6, (t) => ex(t * 34)), 1.3]))),
  shekere: D(['lagos'], -26, 5, (r) => shekere(r, 0)), shekereHit: D(['lagos'], -22, 3, (r) => shekere(r, 1)), congaHi: D(['lagos'], -20, 3, (r) => conga(r, 246, 0)), congaLo: D(['lagos'], -20, 3, (r) => conga(r, 174, 0)), congaSlap: D(['lagos'], -20, 3, (r) => conga(r, 230, 1)), agogoHi: D(['lagos'], -25, 2, (r) => agogo(r, 890)), agogoLo: D(['lagos'], -25, 2, (r) => agogo(r, 594)), clave: D(['lagos'], -26, 2, clave),
  kickTrap: D(['rooftop'], -15, 2, kick808), clapTrap: D(['rooftop'], -16, 3, clapTrap), snareTrap: D(['rooftop'], -17, 3, (r) => norm(mix(0.26, [modes(0.16, [[212, 1, 0.1], [390, 0.5, 0.07]], r), 0.8], [nz(0.22, r, 'bp', 3400, 0.5, (t) => ex(t * 26)), 1.4]))), percTrap: D(['rooftop'], -23, 3, (r, v) => norm(modes(0.16, [[620 + v * 170, 1, 0.09], [1480 + v * 220, 0.4, 0.05]], r))),
  sleigh: D(['xmas'], -25, 4, (r) => sleigh(r, 0)), sleighHit: D(['xmas'], -21, 3, (r) => sleigh(r, 1)), tamb: D(['menu', 'xmas'], -26, 3, tamb), handclap: D(['menu', 'xmas'], -20, 3, (r) => handClap(r)),
} satisfies Record<string, InstDef>;
export type InstId = keyof typeof INST;
export const ZONE = 3;
export const zoneOf = (d: InstDef, m: number) => { const z = d.step ?? ZONE; return clamp(d.lo! + Math.round((m - d.lo!) / z) * z, d.lo!, d.hi!); };
export function finishInst(raw: Sig | Chs, d: InstDef): Chs {
  const chs = Array.isArray(raw) ? raw : [raw]; let g = db(d.lvl - loudness(chs[0].length > SR && !d.loop ? chs.map((c) => c.subarray(0, SR)) : chs, d.loop ? Infinity : 0.1)); const top = peak(...chs) * g; if (top > 0.95) g *= 0.95 / top;
  for (const c of chs) { if (!d.loop) edges(c, 0.0002, 0.006); gain(c, g); } return chs;
}
