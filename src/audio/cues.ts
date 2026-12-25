// Little sounds of the personality poses, one per PoseCue. Rendered once into the sample bank like every other effect and mixed well below
// dunks and scores: they are heard, never in the way. The keys end up in the effect table as `cue_<name>`.
import type { PoseCue } from '../data/poses.ts';
import { SR, ad, add, bq, buf, edges, ex, fill, hump, mix, modes, mtof, mul, noise, norm, osc, pink, place, pts, sat, sn, svf, type Chs, type Rng, type Sig } from './dsp.ts';
import { bell, celesta } from './instruments.ts';
import { giggle, say, type Persona } from './voices.ts';
import type { SfxDef } from './sfx.ts';

const C = (lvl: number, prio: number, n: number, make: SfxDef['make'], max = 2): SfxDef => ({ group: 'cue', lvl, prio, n, make, max, bus: 'near' });
const wide = (sec: number): Chs => [buf(sec), buf(sec)];
const over = (o: Chs, x: Sig | Chs, at = 0, g = 1): Chs => { add(o[0], Array.isArray(x) ? x[0] : x, at, g); add(o[1], Array.isArray(x) ? x[1] : x, at, g); return o; };
/** A gliding sine with its own envelope: blips, drops, bubbles. */
const glide = (sec: number, f: (t: number) => number, a: (t: number) => number): Sig => { let p = 0; return fill(sec, (t) => { p += f(t) / SR; return sn(p) * a(t); }); };
const hit = (r: Rng, f: number, q: number, d: number, len = 0.1) => norm(mul(svf(noise(len, r), 'bp', () => f, q), ad(0.0004, d)));
const air = (r: Rng, len: number, f: (t: number) => number, q: number, at: number, sharp = 1.4) => norm(mul(svf(pink(len, r), 'bp', f, q), hump(at, len, sharp)));
const ping = (m: number, d: number, bright = 0.25): Sig => modes(d * 1.5, [[mtof(m), 1, d], [mtof(m) * 2.76, bright, d * 0.4], [mtof(m) * 5.4, bright * 0.4, d * 0.2]]);

/** Lips on the edge of a hot cup: air and coffee, then a small smack. */
const sip = (r: Rng): Sig => {
  const L = 0.36, x = svf(noise(L, r), 'bp', pts([0, 1100], [0.2, 2500 * r.r(0.92, 1.08)], [L, 3300]), 2.6), e = hump(0.23, L, 0.9); mul(x, (t) => e(t) * (0.55 + 0.45 * sn((34 + 40 * t) * t)));
  return mix(0.5, [norm(x), 0.8], [air(r, 0.3, () => 5200, 0.8, 0.2), 0.18], [glide(0.06, (t) => 620 + 9000 * t, hump(0.012, 0.06)), 0.5, 0.37]);
};
/** Glug: a big bubble that drops and comes back up through the neck of the bottle. */
const gulp = (r: Rng, v: number): Sig => {
  const k = [1, 1.14, 0.9][v % 3] * r.r(0.97, 1.03), L = 0.26;
  return mix(0.3, [glide(L, pts([0, 430 * k], [0.05, 215 * k], [0.11, 250 * k], [0.19, 520 * k]), hump(0.03, 0.2, 0.7)), 1], [glide(0.1, (t) => (780 + 3600 * t) * k, hump(0.02, 0.1)), 0.35, 0.13], [mul(svf(noise(0.12, r), 'bp', () => 620 * k, 2), hump(0.02, 0.12)), 0.35]);
};
const toss = (r: Rng): Sig => mix(0.46, [air(r, 0.42, pts([0, 500], [0.16, 2300], [0.42, 1100]), 1.6, 0.13), 1], [glide(0.3, (t) => 340 + 900 * t, hump(0.06, 0.3)), 0.16]);
/** Rocket fuel arrives: a rising rush, then a warm hit with a bright chord on it. */
const boost = (r: Rng): Chs => {
  const o = wide(1.35); for (const c of o) add(c, mul(svf(noise(0.44, r), 'bp', (t) => 320 * 15 ** (t / 0.44), 1.3), (t) => (t / 0.44) ** 1.8), 0, 1);
  over(o, mul(bq(osc(0.44, 'saw', (t) => 90 * 2 ** (2.2 * (t / 0.44) ** 1.5)), 'lp', 1700), (t) => (t / 0.44) ** 1.6), 0, 0.42);
  over(o, sat(mix(0.6, [glide(0.6, (t) => 58 + 130 * ex(t * 30), (t) => ex(t * 7)), 1], [hit(r, 900, 0.7, 0.02, 0.2), 0.55]), 1.5), 0.44, 0.9);
  [62, 69, 74, 78, 81].forEach((m, i) => place(o, bell(m, r, 0.7), 0.44 + i * 0.012, (i - 2) * 0.3, 0.3)); return o;
};
const tap = (r: Rng, v: number): Sig => mix(0.16, [ping(88 + v * 2, 0.1), 0.5], [hit(r, 2400, 1, 0.003, 0.03), 0.4]);
const swipe = (r: Rng): Sig => mix(0.24, [air(r, 0.2, pts([0, 1500], [0.2, 4200]), 1.8, 0.07), 0.8], [glide(0.18, (t) => 620 + 3600 * t, hump(0.05, 0.18)), 0.35]);
const shutter = (r: Rng): Sig => mix(0.3, [hit(r, 3100, 1, 0.0035, 0.04), 0.9], [hit(r, 1500, 1.3, 0.007, 0.05), 0.7, 0.012], [mul(bq(noise(0.05, r), 'hp', 3500), hump(0.025, 0.05)), 0.22, 0.02], [hit(r, 2500, 1, 0.004, 0.04), 0.85, 0.085], [hit(r, 1100, 1.4, 0.009, 0.06), 0.7, 0.095]);
const post = (r: Rng): Chs => { const o = wide(1.1); over(o, glide(0.09, (t) => 420 + 5200 * t, hump(0.02, 0.09)), 0, 0.4); place(o, bell(83, r, 0.7), 0.06, -0.25, 0.7); place(o, bell(90, r, 0.7), 0.19, 0.25, 0.8); return o; };
const beep = (): Sig => { const o = buf(0.26); for (const [f, t, d] of [[1175, 0, 0.07], [1568, 0.12, 0.11]]) add(o, mul(bq(osc(d, 'tri', () => f), 'lp', 3200), pts([0, 0], [0.006, 1], [d - 0.02, 0.85], [d, 0])), t); return o; };
/** Three tired beeps, each lower and shorter of breath. */
const lowBattery = (): Sig => { const o = buf(1.05); [[740, 0, 0.16], [622, 0.25, 0.16], [440, 0.5, 0.42]].forEach(([f, t, d], i) => add(o, mul(bq(osc(d, 'sq', (u) => f * (i === 2 ? 1 - 0.34 * u : 1)), 'lp', 1900), pts([0, 0], [0.008, 1], [d * 0.6, 0.7], [d, 0])), t)); return o; };
const cash = (r: Rng): Chs => { const o = wide(1.05); over(o, hit(r, 1000, 1, 0.012), 0, 0.7); place(o, bell(88, r, 0.9), 0.07, 0.1, 0.8); place(o, bell(95, r, 0.9), 0.15, -0.1, 0.6); for (let i = 0; i < 13; i++) { const f = r.r(3100, 6400); place(o, edges(modes(0.16, [[f, 1, 0.11], [f * 1.53, 0.5, 0.07]], r), 0.0005, 0.02), 0.16 + 0.6 * (i / 13) ** 1.4 + r() * 0.03, r.r(-0.7, 0.7), r.r(0.14, 0.34)); } return o; };
/** The chart falls down the stairs and lands on its back. */
const fall = (r: Rng): Chs => {
  const o = wide(1.5), st = [79, 76, 77, 72, 69, 66, 61]; st.forEach((m, i) => place(o, mul(bq(osc(0.13, 'tri', (t) => mtof(m) * (1 - 0.6 * t)), 'lp', 3000), ad(0.004, 0.05)), i * 0.105, (i - 3) * 0.12, 0.75));
  over(o, mul(bq(osc(0.52, 'saw', (t) => 330 * ex(t * 3) + 42), 'lp', 900), hump(0.08, 0.52, 0.7)), 0.66, 0.5); over(o, mix(0.3, [glide(0.3, (t) => 52 + 120 * ex(t * 32), (t) => ex(t * 13)), 1], [hit(r, 480, 0.8, 0.02), 0.6]), 1.12, 0.75); return o;
};
const sparkle = (r: Rng): Chs => { const o = wide(1.25), sc = [0, 4, 7, 11, 12, 16]; for (let i = 0; i < 11; i++) place(o, celesta(86 + sc[(i * 5) % 6] - (i > 7 ? 0 : 5), r, 0.8), i * 0.055 + r() * 0.02, r.r(-0.8, 0.8), 0.5 * r.r(0.6, 1) * (1 - 0.045 * i)); return o; };
/** Biscuit: one crack, then crumbs breaking between the teeth. */
const crunch = (r: Rng): Sig => {
  const o = buf(0.34); add(o, hit(r, 1500 * r.r(0.9, 1.15), 0.9, 0.007, 0.06), 0, 1); add(o, hit(r, 620, 0.9, 0.012, 0.08), 0.002, 0.6);
  for (let i = 0; i < 30; i++) { const u = r(); add(o, hit(r, r.r(1300, 4600), 1.6, r.r(0.0012, 0.004), 0.03), 0.012 + 0.24 * u ** 1.3, r.r(0.12, 0.6) * (1 - 0.6 * u)); } return bq(o, 'hs', 6500, 0.7, -4);
};
const rustle = (r: Rng): Chs => { const o = wide(0.62), a = hump(0.13, 0.3), b = hump(0.12, 0.26); for (let i = 0; i < 46; i++) { const t = 0.02 + (i % 3 === 0 ? 0.32 : 0) + 0.24 * r(); place(o, mul(bq(noise(0.02, r), 'bp', r.r(2300, 6800), 1.5), ad(0.0008, r.r(0.001, 0.005))), t, r.r(-0.6, 0.6), r.r(0.2, 1)); } for (const c of o) add(c, mul(bq(noise(0.6, r), 'bp', 4200, 0.7), (t) => 0.1 * a(t) + (t > 0.32 ? 0.13 * b(t - 0.32) : 0))); return o; };
/** The star turn: far too deep for the tiny body it comes out of, with a wobble and a bubble at the end. */
const burp = (r: Rng): Sig => {
  const who: Persona = { f0: 98, size: 0.66, breath: 0.22, jitter: 0.05 }, L = 0.66;
  const x = say(who, { dur: L, pitch: [[0, 0.82], [0.12, 1.12], [0.45, 1.24], [0.75, 1.02], [1, 0.62]], v: [[0, 'oo'], [0.14, 'uh'], [0.5, 'aw'], [0.82, 'oh'], [1, 'oo']], amp: [[0, 0], [0.05, 1], [0.7, 0.92], [0.93, 0.5], [1, 0]], effort: 0.95, breath: 1.5 }, r);
  mul(x, (t) => 0.7 + 0.3 * sn((25 + 14 * t) * t)); const o = mix(0.84, [sat(norm(bq(x, 'ls', 260, 0.7, 4)), 1.8), 1], [glide(L, pts([0, 78], [0.3, 122], [L, 62]), hump(0.12, L, 0.5)), 0.3]);
  add(o, glide(0.07, (t) => 360 + 7000 * t, hump(0.018, 0.07)), 0.7, 0.35); return bq(o, 'lp', 6200);
};
/** Seven notes on a toy piano, our own little tune. */
const jingle = (r: Rng): Chs => { const o = wide(2.9); [[79, 0], [84, 0.33], [81, 0.66], [88, 0.99], [83, 1.43], [86, 1.65], [84, 1.98]].forEach(([m, t], i) => { place(o, mix(0.8, [ping(m, i === 6 ? 0.75 : 0.5, 0.35), 0.8], [hit(r, 2600, 1, 0.002, 0.02), 0.2]), t, i % 2 ? 0.3 : -0.3, 0.7); if (i % 2 === 0) place(o, celesta(m - 12, r, 0.5), t, 0, 0.22); }); return o; };
const cane = (r: Rng, v: number): Sig => { const k = r.r(0.95, 1.05) * (1 + v * 0.03); return mix(0.3, [modes(0.24, [[410 * k, 1, 0.09], [1040 * k, 0.7, 0.06], [1890 * k, 0.35, 0.035]], r), 0.7], [hit(r, 1500, 0.8, 0.004, 0.04), 0.5], [glide(0.14, (t) => 82 + 90 * ex(t * 50), (t) => ex(t * 32)), 0.7]); };
const whoosh = (r: Rng): Sig => air(r, 0.36, pts([0, 480], [0.15, 1900 * r.r(0.9, 1.1)], [0.36, 700]), 1.5, 0.15);
/** Mwah: lips let go. */
const kiss = (r: Rng): Sig => mix(0.36, [mul(svf(noise(0.13, r), 'bp', pts([0, 2600], [0.13, 1500]), 3), (t) => (t / 0.13) ** 1.6), 0.5], [glide(0.07, (t) => 520 + 13000 * t, hump(0.014, 0.07)), 1, 0.128], [hit(r, 2100, 1.4, 0.004, 0.04), 0.55, 0.13], [air(r, 0.18, () => 900, 1, 0.05), 0.12, 0.15]);
const snap = (r: Rng): Sig => mix(0.16, [hit(r, 2050 * r.r(0.94, 1.06), 2.4, 0.011, 0.12), 1], [hit(r, 3400, 1.6, 0.004, 0.05), 0.55], [hit(r, 950, 1.5, 0.006, 0.05), 0.4]);
const pop = (r: Rng, v: number): Sig => { const k = (1 + 0.12 * v) * r.r(0.97, 1.03); return mix(0.16, [ping(76 + v * 3, 0.1), 0.12], [glide(0.075, (t) => (360 + 9000 * t) * k, hump(0.014, 0.075)), 1], [hit(r, 1800, 1, 0.002, 0.02), 0.2]); };

const TABLE: Record<PoseCue, SfxDef> = {
  sip: C(-26, 4, 2, sip), gulp: C(-23, 4, 3, gulp), toss: C(-25, 4, 1, toss), boost: C(-18.5, 6, 1, boost, 1), tap: C(-29, 3, 3, tap), swipe: C(-28, 3, 2, swipe), shutter: C(-23, 5, 1, shutter), post: C(-21.5, 6, 1, post, 1),
  beep: C(-27, 4, 1, beep), lowBattery: C(-24, 5, 1, lowBattery, 1), cash: C(-21.5, 6, 1, cash, 1), fall: C(-21, 6, 1, fall, 1), sparkle: C(-24, 5, 1, sparkle), crunch: C(-22, 5, 4, crunch), rustle: C(-28, 3, 1, rustle, 1),
  burp: C(-16.5, 8, 2, burp, 1), giggle: C(-22, 6, 2, giggle, 1), jingle: C(-22.5, 5, 1, jingle, 1), cane: C(-23, 4, 3, cane), whoosh: C(-25, 4, 2, whoosh), kiss: C(-23, 5, 1, kiss), snap: C(-22, 5, 3, snap, 3), pop: C(-24, 4, 2, pop, 3),
};
export const CUES = Object.fromEntries(Object.entries(TABLE).map(([k, d]) => [`cue_${k}`, d])) as Record<`cue_${PoseCue}`, SfxDef>;
