// Ten relatives on the sideline: glottal pulses through moving vocal-tract resonances. Sounds only, never words.
import { SR, addWrap, bq, buf, clamp, edges, fill, gain, lerp, mul, noise, norm, peak, place, pts, svf, type Chs, type Rng, type Sig, ex, sn, tanh } from './dsp.ts';

export interface Persona { f0: number; size: number; breath: number; jitter: number }   // size = vocal tract length, adult man = 1
export const FAMILY: Persona[] = [
  { f0: 112, size: 1.02, breath: 0.10, jitter: 0.010 },  // big warm bass
  { f0: 215, size: 0.86, breath: 0.12, jitter: 0.008 },
  { f0: 188, size: 0.88, breath: 0.20, jitter: 0.018 },  // older, huskier
  { f0: 128, size: 0.99, breath: 0.10, jitter: 0.010 },
  { f0: 136, size: 0.97, breath: 0.12, jitter: 0.010 },
  { f0: 122, size: 1.00, breath: 0.10, jitter: 0.010 },
  { f0: 268, size: 0.79, breath: 0.12, jitter: 0.008 },
  { f0: 300, size: 0.75, breath: 0.12, jitter: 0.010 },
  { f0: 355, size: 0.69, breath: 0.14, jitter: 0.014 },
  { f0: 410, size: 0.64, breath: 0.16, jitter: 0.016 },  // the baby
];
type V3 = [number, number, number];
const VOWEL: Record<string, V3> = {
  oo: [320, 800, 2250], oh: [470, 850, 2400], aw: [590, 900, 2450], ah: [740, 1150, 2500], uh: [620, 1200, 2450],
  ae: [660, 1700, 2450], eh: [540, 1850, 2550], ay: [430, 2050, 2650], ee: [290, 2260, 2950], er: [490, 1350, 1750], w: [300, 620, 2200], y: [270, 2250, 3000],
};
export interface Say {
  dur: number; pitch: [number, number][];        // [0..1 of dur, multiple of the persona's f0]
  v: [number, keyof typeof VOWEL | string][];    // [0..1 of dur, vowel]
  amp: [number, number][]; effort?: number;      // effort 0 soft .. 1 shouted: brighter source
  breath?: number;
}
export function say(who: Persona, s: Say, r: Rng): Sig {
  const o = buf(s.dur), n = o.length, effort = s.effort ?? 0.6, br = who.breath * (s.breath ?? 1);
  const pf = pts(...s.pitch), af = pts(...s.amp), tr = [0, 1, 2].map((k) => pts(...s.v.map(([t, v]) => [t, VOWEL[v][k] / who.size] as [number, number])));
  const F = [0, 0, 0, 3450 / who.size, 4500 / who.size], BW = [70 + 50 * effort, 95, 130, 190, 260], y1 = new Float64Array(5), y2 = new Float64Array(5), A = new Float64Array(5), B = new Float64Array(5), C = new Float64Array(5);
  const vibF = r.r(4.6, 5.8), vibP = r() * 6.28, oq = lerp(0.66, 0.5, effort), tilt = lerp(0.3, 1, effort); let ph = r(), f = 0, amp = 0, jit = 1, shim = 1, lp = 0, wob = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    if ((i & 31) === 0) {
      const t = i / SR; wob += (r() - 0.5) * 0.004 - wob * 0.02;
      f = who.f0 * pf(u) * (1 + wob + 0.009 * Math.sin(vibF * 6.283 * t + vibP) * clamp(t * 3 - 0.4)); amp = af(u);
      for (let k = 0; k < 5; k++) {
        if (k < 3) F[k] = tr[k](u);
        if (k === 0) F[0] = Math.max(F[0], f * 1.04);                // singers open up so F1 never drops under the pitch
        const rad = Math.exp(-Math.PI * BW[k] / who.size / SR), c = -rad * rad, b = 2 * rad * Math.cos(6.2832 * Math.min(F[k], 15000) / SR);
        A[k] = 1 - b - c; B[k] = b; C[k] = c;
      }
    }
    ph += f * jit / SR; if (ph >= 1) { ph -= 1; jit = 1 + r.gauss() * who.jitter; shim = 1 + r.gauss() * who.jitter * 5; }
    const g = ph < oq ? (2 * ph / oq - 3 * (ph / oq) ** 2) : 0;      // derivative of the glottal flow
    let x = g * shim + (r() * 2 - 1) * br * (ph < oq ? 1 : 0.35);
    lp += tilt * (x - lp); x = lp * amp;
    for (let k = 0; k < 5; k++) { const y = A[k] * x + B[k] * y1[k] + C[k] * y2[k]; y2[k] = y1[k]; y1[k] = y; x = y; }
    o[i] = x;
  }
  bq(bq(o, 'hp', who.f0 * 0.7), 'hs', 1900, 0.7, 3 + 6 * effort);          // presence of an open mouth outdoors
  return edges(norm(o), 0.004, 0.02);
}

// ---------- the family's vocabulary ----------
export type Shout = 'ohh' | 'ayy' | 'ooh' | 'aww' | 'yeah' | 'woo' | 'hey' | 'whoa';
export function shout(kind: Shout, r: Rng): Say {
  const p = r.r(0.93, 1.08), d = r.r(0.88, 1.12);
  switch (kind) {
    case 'ohh': return { dur: 1.05 * d, pitch: [[0, 1.35 * p], [0.16, 1.85 * p], [0.45, 1.7 * p], [1, 1.12 * p]], v: [[0, 'uh'], [0.12, 'aw'], [0.5, 'oh'], [1, 'oo']], amp: [[0, 0], [0.07, 1], [0.45, 0.85], [1, 0]], effort: 0.85 };
    case 'ooh': return { dur: 1.55 * d, pitch: [[0, 1.05 * p], [0.34, 1.75 * p], [0.62, 1.6 * p], [1, 0.95 * p]], v: [[0, 'w'], [0.14, 'oo'], [0.55, 'oh'], [1, 'oo']], amp: [[0, 0], [0.16, 0.6], [0.4, 1], [0.7, 0.7], [1, 0]], effort: 0.6 };
    case 'ayy': return { dur: 0.95 * d, pitch: [[0, 1.45 * p], [0.25, 1.95 * p], [0.7, 1.85 * p], [1, 1.4 * p]], v: [[0, 'ae'], [0.18, 'eh'], [0.55, 'ay'], [1, 'ee']], amp: [[0, 0], [0.06, 1], [0.6, 0.85], [1, 0]], effort: 0.9 };
    case 'aww': return { dur: 1.0 * d, pitch: [[0, 1.4 * p], [0.2, 1.45 * p], [1, 0.92 * p]], v: [[0, 'ah'], [0.4, 'aw'], [1, 'oh']], amp: [[0, 0], [0.1, 0.9], [0.4, 0.8], [1, 0]], effort: 0.4 };
    case 'yeah': return { dur: 0.72 * d, pitch: [[0, 1.5 * p], [0.3, 1.95 * p], [1, 1.2 * p]], v: [[0, 'y'], [0.22, 'eh'], [0.5, 'ae'], [1, 'ah']], amp: [[0, 0], [0.12, 0.9], [0.45, 1], [1, 0]], effort: 0.95 };
    case 'woo': return { dur: 0.9 * d, pitch: [[0, 1.6 * p], [0.35, 2.7 * p], [0.75, 2.5 * p], [1, 1.9 * p]], v: [[0, 'w'], [0.2, 'oo'], [1, 'oo']], amp: [[0, 0], [0.12, 0.8], [0.6, 1], [1, 0]], effort: 0.7 };
    case 'hey': return { dur: 0.34 * d, pitch: [[0, 1.6 * p], [0.3, 1.8 * p], [1, 1.35 * p]], v: [[0, 'ae'], [0.35, 'eh'], [1, 'ay']], amp: [[0, 0], [0.1, 1], [0.5, 0.8], [1, 0]], effort: 0.95 };
    case 'whoa': return { dur: 0.95 * d, pitch: [[0, 1.2 * p], [0.3, 1.75 * p], [1, 1.05 * p]], v: [[0, 'w'], [0.2, 'oh'], [0.55, 'aw'], [1, 'oh']], amp: [[0, 0], [0.16, 0.9], [0.5, 1], [1, 0]], effort: 0.75 };
  }
}
/** Several relatives reacting together, each with their own delay, place on the bench and (sometimes) their own noise. */
export function* group(kind: Shout, r: Rng, who: number[], alt?: Shout, spread = 0.13): Generator<void, Chs> {
  const out: Chs = [buf(2.3), buf(2.3)];
  for (const k of who) {
    const s = say(FAMILY[k], shout(alt && r() < 0.3 ? alt : kind, r), r); if (r() < 0.6) bq(s, 'lp', r.r(3200, 6500));
    place(out, s, Math.max(0, r.gauss() * 0.06 + spread * r()), (k / 9 * 2 - 1) * 0.8, r.r(0.6, 1)); yield;
  }
  return tidy(out);
}
const tidy = (o: Chs): Chs => { const p = peak(...o) || 1; for (const c of o) edges(gain(c, 0.95 / p), 0.001, 0.12); return o; };

/** One pair of hands. */
export function clap(r: Rng): Sig {
  const f = r.r(900, 1900), k = r.r(65, 90), x = noise(0.11, r), y = noise(0.11, r);
  mul(svf(x, 'bp', () => f, 1.6), (t) => ex(t * k) + 0.25 * ex(t * 28)); mul(bq(y, 'hp', 2600), (t) => ex(t * 260));
  for (let i = 0; i < x.length; i++) x[i] = x[i] * 1.5 + y[i] * 0.3;
  return edges(norm(bq(x, 'hs', 7000, 0.7, -5)), 0.0003, 0.02);
}
export function* applause(r: Rng, len: number, rate = 4.6, people = 9): Generator<void, Chs> {
  const out: Chs = [buf(len), buf(len)];
  for (let p = 0; p < people; p++) {
    const own = [clap(r), clap(r), clap(r)], iv = 1 / (rate * r.r(0.8, 1.2)), pan = r.r(-0.85, 0.85), stop = len * r.r(0.55, 0.95), lvl = r.r(0.45, 1);
    for (let t = r() * 0.25; t < stop; t += iv * r.r(0.9, 1.1)) place(out, r.pick(own), t, pan, lvl * r.r(0.7, 1) * clamp((stop - t) * 2, 0.15, 1)); yield;
  }
  return tidy(out);
}
/** Everybody claps once, nearly together (used on the beat when the family gets going). */
export function clapTogether(r: Rng): Chs { const o: Chs = [buf(0.22), buf(0.22)]; for (let k = 0; k < 7; k++) place(o, clap(r), Math.abs(r.gauss()) * 0.018, r.r(-0.8, 0.8), r.r(0.5, 1)); return tidy(o); }

export function fingerWhistle(r: Rng): Sig {
  const up = r.r(0.96, 1.05), f = pts([0, 1700 * up], [0.09, 2650 * up], [0.2, 2450 * up], [0.27, 1750 * up], [0.31, 1800 * up], [0.55, 2900 * up], [0.72, 1900 * up]);
  let p = 0; const b = svf(noise(0.75, r), 'bp', (t) => f(t), 9), a = pts([0, 0], [0.03, 1], [0.2, 0.9], [0.27, 0.15], [0.33, 1], [0.58, 0.9], [0.74, 0]);
  return edges(norm(fill(0.75, (t, i) => { p += f(t) / SR; return (sn(p) * (1 + 0.1 * Math.sin(t * 170)) + b[i] * 1.6) * a(t); })), 0.004, 0.02);
}
/** Baby giggle: quick breathy hiccups that climb, then tumble. */
export function giggle(r: Rng): Sig {
  const baby = FAMILY[9], o = buf(1.5); let t = 0.02; const n = 5 + Math.floor(r() * 3);
  for (let k = 0; k < n; k++) {
    const u = k / (n - 1), d = r.r(0.085, 0.12), p = 1.05 + 0.45 * Math.sin(u * 2.6) + r.r(-0.05, 0.05);
    const h = mul(svf(noise(0.05, r), 'bp', () => 2300, 1.1), (q) => Math.sin(Math.PI * q / 0.05) * 0.16);       // the "h"
    const s = say(baby, { dur: d, pitch: [[0, p * 1.12], [0.35, p * 1.2], [1, p * 0.86]], v: [[0, 'eh'], [0.5, u < 0.6 ? 'ee' : 'eh'], [1, 'eh']], amp: [[0, 0], [0.2, 1], [0.6, 0.7], [1, 0]], effort: 0.45, breath: 1.8 }, r);
    const g = 0.6 + 0.4 * Math.sin(Math.PI * clamp(u + 0.15)); addWrap(o, h, t, g); addWrap(o, s, t + 0.028, g); t += d + r.r(0.05, 0.085);
  }
  return edges(norm(o), 0.002, 0.05);
}

/** Seamless chatter bed. energy 0 = easy talk, 1 = excited calls with loose clapping. */
export function* bed(r: Rng, len: number, energy: number): Generator<void, Chs> {
  const out: Chs = [buf(len), buf(len)], V = ['oh', 'ah', 'eh', 'ay', 'uh', 'ae', 'ee', 'oo', 'aw', 'er'];
  for (let k = 0; k < 10; k++) {
    const who = FAMILY[k], pan = (k / 9 * 2 - 1) * 0.85;
    for (let t = r() * 2; t < len;) {
      const syl = 2 + Math.floor(r() * (energy > 0.5 ? 3 : 6));                               // a phrase of syllables, then a listening gap
      const each = r.r(0.13, 0.2), d = syl * each, pitch: [number, number][] = [], v: [number, string][] = [], amp: [number, number][] = [[0, 0]], base = lerp(1.02, 1.5, energy);
      for (let s = 0; s < syl; s++) { const a = s / syl, w = 1 / syl; pitch.push([a, base * r.r(0.9, 1.22) * (1 - 0.14 * a)]); v.push([a + w * 0.15, r.pick(V)], [a + w * 0.7, r.pick(V)]); amp.push([a + w * 0.3, r.r(0.6, 1)], [a + w * 0.95, r.r(0.05, 0.25)]); }
      amp.push([1, 0]);
      const s = say(who, { dur: d, pitch, v, amp, effort: lerp(0.3, 0.8, energy) }, r); bq(s, 'lp', lerp(1900, 3600, energy) * r.r(0.8, 1.2));
      place(out, s, t, pan, r.r(0.35, 0.8), true); t += d + r.r(0.5, 2.6) * lerp(1.2, 0.8, energy); yield;
    }
  }
  if (energy > 0.5) for (let p = 0; p < 6; p++) { const c = [clap(r), clap(r)], iv = r.r(0.21, 0.3), pan = r.r(-0.8, 0.8); for (let t = r() * 1.2; t < len; t += r() < 0.1 ? r.r(0.8, 1.8) : iv * r.r(0.94, 1.06)) place(out, r.pick(c), t, pan, r.r(0.16, 0.34), true); yield; }
  const p = peak(...out); for (const c of out) gain(c, 0.9 / p); return out;
}
