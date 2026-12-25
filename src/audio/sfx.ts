// Every effect, synthesised. `lvl` is the loudest-100 ms K-weighted level each one is calibrated to, so the whole
// balance of the game lives in this table. `n` variants are rendered and picked at random (never the same twice running).
import { SR, ad, add, bq, buf, clamp, db, edges, fill, gain, hump, lerp, loudness, mix, modes, mtof, mul, noise, norm, osc, peak, pink, place, pluck, pts, sat, svf, type Chs, type Rng, type Sig, ex, sn, tanh } from './dsp.ts';
import { applause, bed, clap, clapTogether, fingerWhistle, giggle, group, say, shout, FAMILY } from './voices.ts';
import { bell, brass, celesta } from './instruments.ts';
import { CUES } from './cues.ts';

export interface SfxDef { n: number; lvl: number; prio: number; make: (r: Rng, v: number) => Sig | Chs | Generator<void, Chs>; bus?: 'near' | 'big' | 'crowd' | 'ui'; max?: number; group: 'ui' | 'core' | 'crowd' | 'sig' | 'cue'; loop?: boolean }
const S = (group: SfxDef['group'], lvl: number, prio: number, n: number, make: SfxDef['make'], o: Partial<SfxDef> = {}): SfxDef => ({ group, lvl, prio, n, make, ...o });

// ---------- building blocks ----------
const drop = (sec: number, f0: number, f1: number, k: number, d: number) => { let p = 0; return fill(sec, (t) => { p += (f1 + (f0 - f1) * ex(t * k)) / SR; return sn(p) * ex(t / d); }); };
const slap = (r: Rng, f: number, q: number, d: number, len = 0.12) => norm(mul(svf(noise(len, r), 'bp', () => f, q), ad(0.0004, d)));
const click = (r: Rng, hp = 2000, d = 0.002) => mul(bq(noise(0.03, r), 'hp', hp), ad(0.0002, d));
/** The hollow "ponk" of a basketball: resonances of the air inside a 12 cm sphere (948, 1521, 2050 Hz). */
const ballPing = (r: Rng, d = 0.07, det = 1) => modes(0.2, [[948 * det, 1, d], [1521 * det, 0.45, d * 0.7], [2050 * det, 0.25, d * 0.5]], r);
const drive = (x: Sig, d: number) => sat(norm(x), d);
const whoosh = (r: Rng, len: number, f: (t: number) => number, q: number, peakAt: number, sharp = 1.5) => norm(mul(svf(pink(len, r), 'bp', f, q), hump(peakAt, len, sharp)));
const ringing = (r: Rng, fs: number[], t60: number, sec: number, tilt = 0.75) => modes(sec, fs.map((f, i) => [f * r.r(0.985, 1.015), r.r(0.6, 1) * tilt ** i, t60 * r.r(0.7, 1.2) / (1 + i * 0.22)] as [number, number, number]), r);
const RIM = [318, 522, 871, 1240, 1743, 2390, 3110, 3980];
/** Random grains of small ringing metal: chain link, coins, keys, bells. */
function grains(r: Rng, sec: number, count: number, lo: number, hi: number, t60: number, when: (u: number) => number, out?: Chs): Chs {
  const o: Chs = [buf(sec), buf(sec)];
  for (let i = 0; i < count; i++) {
    const f = lo * (hi / lo) ** r(), t = when(r()), g = modes(t60 * 1.3, [[f, 1, t60 * r.r(0.5, 1)], [f * r.r(1.4, 1.7), 0.6, t60 * 0.6], [f * r.r(2.1, 2.7), 0.35, t60 * 0.4]], r);
    place(o, edges(g, 0.0004, 0.004), t, r.r(-0.7, 0.7), r.r(0.25, 1) * (1 - 0.6 * t / sec));
  }
  for (const c of o) bq(c, 'hs', 7000, 0.7, -6);
  return out ? over(out, o) : o;
}
const both = (x: Sig, y?: Sig): Chs => [x, y ?? Float32Array.from(x)];
const over = (o: Chs, x: Sig | Chs, at = 0, g = 1): Chs => { if (Array.isArray(x)) { add(o[0], x[0], at, g); add(o[1], x[1], at, g); } else { add(o[0], x, at, g); add(o[1], x, at, g); } return o; };
const wide = (sec: number): Chs => [buf(sec), buf(sec)];

// ---------- court ----------
function bounce(r: Rng, hard: number): Sig {
  const f = r.r(0.94, 1.06), x = mix(0.26, [drop(0.26, lerp(270, 330, hard) * f, lerp(104, 88, hard) * f, 60, lerp(0.026, 0.042, hard)), 0.8], [modes(0.12, [[196 * f, 1, 0.075], [312 * f, 0.55, 0.05]], r), 0.42],
    [slap(r, r.r(560, 760), 0.8, lerp(0.008, 0.013, hard)), lerp(0.42, 0.62, hard)], [slap(r, r.r(2100, 2900), 0.7, lerp(0.0032, 0.006, hard)), lerp(0.2, 0.5, hard)], [ballPing(r, lerp(0.075, 0.12, hard), r.r(0.97, 1.03)), lerp(0.085, 0.12, hard)]);
  return sat(bq(norm(x), 'lp', lerp(5200, 9500, hard)), lerp(1.2, 1.9, hard));
}
function rim(r: Rng): Sig {
  const x = mix(0.75, [ringing(r, RIM, 0.6, 0.75, 0.93), 0.5], [drop(0.2, 260, 150, 60, 0.022), 0.55], [slap(r, 1500, 0.7, 0.006), 0.6], [ballPing(r, 0.05), 0.12]);
  for (let k = 0; k < 3; k++) add(x, ringing(r, [640, 1130, 2280], 0.09, 0.2), 0.045 + k * r.r(0.035, 0.05), 0.2 * 0.6 ** k);   // bracket rattle
  return bq(sat(norm(x), 1.3), 'hs', 5500, 0.7, -5);
}
function board(r: Rng): Sig {
  const x = mix(0.5, [modes(0.5, [[92, 0.9, 0.22], [146, 1, 0.26], [231, 0.7, 0.2], [377, 0.45, 0.14], [612, 0.25, 0.1], [955, 0.14, 0.07]].map(([f, a, d]) => [f * r.r(0.97, 1.03), a, d] as [number, number, number]), r), 0.5], [slap(r, 900, 0.7, 0.008), 0.8], [slap(r, 2800, 0.8, 0.004), 0.35]);
  for (let k = 0; k < 4; k++) add(x, ringing(r, [780, 1610, 2900], 0.06, 0.12), 0.03 + k * r.r(0.028, 0.04), 0.07 * 0.7 ** k);
  return sat(norm(x), 1.5);
}
/** Ball through nylon: friction hiss that opens up, the snap of the net flicking, then loose cords settling. */
function net(r: Rng, clean: number): Chs {
  const o = wide(0.62), f0 = r.r(0.93, 1.07), len = lerp(0.3, 0.24, clean);
  for (let c = 0; c < 2; c++) {
    const hiss = svf(noise(len, r), 'bp', pts([0, 1700 * f0], [0.07, 3600 * f0], [0.13, 5000 * f0], [len, 2700 * f0]), 0.95);
    let ph = 0; for (let i = 0; i < hiss.length; i++) { const t = i / SR; ph += lerp(150, 62, clamp(t / len)) / SR; hiss[i] *= 0.62 + 0.38 * Math.sin(6.283 * ph + c); }    // cords ticking past the leather
    mul(hiss, hump(0.06, len, 1.25)); add(o[c], hiss, 0, 1);
    const snap = mul(svf(noise(0.13, r), 'bp', (t) => lerp(1350, 3600, clamp(t / 0.03)) * f0, 1.3), (t) => t < 0.006 ? t / 0.006 : ex((t - 0.006) * 46)); add(o[c], snap, 0.085, 1.9 * clean + 0.5);
    add(o[c], mul(bq(noise(0.42, r), 'bp', 5200 * f0, 0.7), (t) => ex(t * 11) * (0.55 + 0.45 * Math.sin(6.283 * (17 * t - 9 * t * t)))), 0.13, 0.2);
    add(o[c], mul(svf(noise(0.18, r), 'bp', () => 420, 0.9), hump(0.07, 0.18)), 0.03, 1.5); bq(o[c], 'hs', 7500, 0.7, -5);
  }
  return o;
}
function fence(r: Rng, hard = 1): Chs {
  const o = wide(1.15); over(o, modes(0.4, [[118, 1, 0.16], [187, 0.8, 0.15], [276, 0.5, 0.12]], r), 0, 0.4); over(o, slap(r, 760, 0.6, 0.014), 0, 0.5);
  for (const c of o) add(c, mul(bq(noise(1, r), 'bp', 3300, 0.8), (t) => Math.min(1, t / 0.004) * (0.75 * ex(t * 15) + 0.25 * ex(t * 4.5)) * (0.55 + 0.45 * Math.sin(6.283 * 11.5 * t))), 0.002, 0.75);     // the mesh hissing as it sways
  grains(r, 1.15, Math.round(210 * hard), 1300, 5600, 0.07, (u) => 0.004 + 0.85 * u ** 2.1, o);
  for (const c of o) bq(c, 'hs', 5000, 0.7, -4);
  return o;
}
function squeak(r: Rng): Sig {
  const len = r.r(0.07, 0.15), f = r.r(1050, 1750), up = r.r(0.12, 0.4) * (r() < 0.7 ? 1 : -1); let w = 0;
  const x = osc(len, 'saw', (t) => { w += (r() - 0.5) * 0.02 - w * 0.01; return f * (1 + up * (t / len) ** 0.7 + w + 0.02 * Math.sin(6.283 * 90 * t)); });
  svf(x, 'bp', (t) => f * (1.5 + up * t / len), 2.2); add(x, mul(svf(noise(len, r), 'bp', () => f * 2, 1.2), () => 0.35));
  return edges(mul(norm(bq(x, 'lp', 5200)), hump(len * 0.3, len, 0.8)), 0.003, 0.012);
}
const step = (r: Rng, soft: number, f = r.r(2600, 3600)): Sig => mix(0.16, [drop(0.1, 210 * r.r(0.9, 1.1), 112, 60, 0.014), 0.55], [slap(r, r.r(480, 760), 0.7, 0.011), 0.75], [mul(svf(noise(0.12, r), 'bp', () => f, 0.7), hump(0.025, 0.1, 1.6)), 0.28 * soft], [mul(svf(noise(0.08, r), 'bp', () => 1700, 0.8), ad(0.003, 0.014)), 0.35, 0.02]);
const land = (r: Rng): Sig => { const two = r.r(0.012, 0.034); return drive(mix(0.32, [drop(0.25, 200, 74, 38, 0.042), 0.8], [drop(0.2, 185, 82, 42, 0.034), 0.55, two], [slap(r, 560, 0.6, 0.016), 0.85], [slap(r, 760, 0.6, 0.013), 0.65, two], [slap(r, 2700, 0.7, 0.006), 0.3]), 1.5); };
const jump = (r: Rng): Sig => mix(0.34, [drop(0.1, 120, 70, 50, 0.022), 0.6], [mul(svf(noise(0.09, r), 'bp', () => 2100, 0.9), hump(0.03, 0.09)), 0.35], [whoosh(r, 0.3, pts([0, 380], [0.3, 1250]), 1.1, 0.12), 0.6, 0.02]);
const cloth = (r: Rng, len = 0.26, lo = 500, hi = 1700): Sig => whoosh(r, len, pts([0, lo], [len * 0.45, hi * r.r(0.9, 1.1)], [len, lo * 1.4]), 1.0, len * 0.4);
function pass(r: Rng, lob: boolean): Sig {
  const L = lob ? 0.5 : 0.3; return mix(L + 0.05, [slap(r, 900, 0.8, 0.008), 0.55], [ballPing(r, 0.035), 0.08], [whoosh(r, L, lob ? pts([0, 500], [L, 2100]) : pts([0, 800], [0.1, 1900], [L, 700]), 1.7, L * (lob ? 0.45 : 0.3)), 0.9, 0.01]);
}
const catchIt = (r: Rng, two: boolean): Sig => drive(mix(0.22, [slap(r, r.r(1050, 1450), 1.0, 0.011), 1.2], [slap(r, r.r(1300, 1700), 1.0, 0.009), two ? 1.1 : 0.7, r.r(0.007, 0.016)], [drop(0.12, 210, 140, 40, 0.024), 0.75], [ballPing(r, 0.055), 0.13], [click(r, 3000, 0.0016), 0.35]), 1.4);
const steal = (r: Rng): Sig => mix(0.34, [slap(r, 1750, 1.2, 0.009), 1], [click(r, 3500, 0.0022), 0.7], [drop(0.1, 260, 150, 50, 0.018), 0.5], [slap(r, 2300, 1.2, 0.007), 0.5, 0.055], [whoosh(r, 0.24, pts([0, 900], [0.24, 3300]), 2, 0.09), 0.5, 0.03]);
const shove = (r: Rng): Sig => drive(mix(0.45, [drop(0.4, 240, 78, 28, 0.055), 0.65], [slap(r, 400, 0.7, 0.03, 0.2), 1.05], [slap(r, 1100, 0.7, 0.012), 0.6], [cloth(r, 0.3, 700, 2300), 0.32, 0.02]), 1.9);
const block = (r: Rng): Chs => {
  const o = wide(0.75); over(o, drive(mix(0.6, [slap(r, 1150, 0.7, 0.02, 0.2), 1.25], [slap(r, 2600, 0.8, 0.009), 0.7], [click(r, 4000, 0.003), 0.4], [drop(0.4, 270, 88, 30, 0.06), 0.85], [ballPing(r, 0.13), 0.2]), 2.2));
  for (const c of o) add(c, mul(bq(noise(0.32, r), 'bp', 1500, 0.6), (t) => t < 0.24 ? 0.5 * ex(t * 4) : 0.5 * Math.exp(-0.96 - (t - 0.24) * 60)), 0.014, 0.6);   // gated room
  return o;
};
function dunk(r: Rng, big: number): Chs {
  const L = big ? 2.2 : 1.5, o = wide(L);
  const crack = drive(mix(0.6, [slap(r, 980, 0.6, 0.026, 0.3), 1.2], [slap(r, 2700, 0.7, 0.012, 0.2), 0.7], [click(r, 3800, 0.003), 0.6], [drop(0.5, 300, 84, 26, 0.07), 0.9]), 2.4);
  const sub = sat(drop(L, 105, big ? 33 : 38, big ? 5.5 : 8, big ? 0.5 : 0.27), 1.8);
  over(o, crack, 0, 1.1); over(o, edges(sub, 0.003, 0.1), 0.004, big ? 0.85 : 0.6); over(o, ringing(r, RIM.map((f) => f * 0.84), 0.8, 1.1, 0.95), 0.002, 0.42); over(o, board(r), 0.012, 0.5);
  const n = net(r, 0.7); add(o[0], n[0], 0.05, 0.75); add(o[1], n[1], 0.05, 0.75);
  for (let k = 0; k < 7; k++) over(o, ringing(r, [530, 1010, 1890, 3020], 0.1, 0.2), 0.09 + k * 0.047 * r.r(0.85, 1.15), 0.4 * 0.8 ** k);           // the whole frame shaking
  over(o, mix(0.3, [slap(r, 1300, 0.9, 0.012), 0.6], [ringing(r, [410, 930, 1770], 0.2, 0.3), 0.4]), r.r(0.4, 0.46), 0.6);                                   // breakaway rim snapping back
  { const g = grains(r, 1, 60, 1700, 5200, 0.06, (u) => 0.03 + 0.7 * u * u); add(o[0], g[0], 0, 1.6); add(o[1], g[1], 0, 1.6); }
  if (big) for (const c of o) add(c, mul(svf(noise(1.6, r), 'lp', (t) => 200 + 5200 * ex(t * 5), 0.6), (t) => Math.min(1, t / 0.004) * ex(t * 2.8)), 0, 1.0);
  const p = 1 / peak(...o); for (const c of o) sat(gain(c, p), 1.9);
  return o;
}

// ---------- signature moves ----------
export const RISER = 1.6;
function riser(r: Rng): Chs {
  const o = wide(RISER), L = RISER;
  for (let c = 0; c < 2; c++) {
    add(o[c], mul(svf(noise(L, r), 'bp', (t) => 260 * (22 ** (t / L)), 1.6), (t) => (t / L) ** 2.1), 0, 0.8);
    for (const [m, d] of [[45, 0], [52, 0.004], [57, -0.005], [64, 0.007]]) add(o[c], mul(svf(osc(L, 'saw', (t) => mtof(m) * (1 + d * (c ? 1 : -1)) * 2 ** ((t / L) ** 2.4)), 'lp', (t) => 250 + 4200 * (t / L) ** 2.5, 0.9), (t) => (t / L) ** 1.7), 0, 0.17);
  }
  let t = 0.1; while (t < L - 0.03) { over(o, slap(r, 1700 + 1500 * t / L, 1.5, 0.008), t, 0.12 + 0.5 * (t / L) ** 2); t += lerp(0.17, 0.035, (t / L) ** 0.8); }   // an accelerating drum roll
  for (const c of o) edges(c, 0.02, 0.006); return o;
}
const FX: Record<string, (r: Rng) => Chs> = {
  fire(r) { const o = wide(1.9); for (const c of o) { add(c, mul(svf(noise(1.8, r), 'lp', pts([0, 300], [0.12, 2600], [1.8, 260]), 0.8), hump(0.13, 1.8, 0.9)), 0, 1.4); for (let k = 0; k < 46; k++) add(c, slap(r, r.r(1500, 4200), 1.4, r.r(0.002, 0.006), 0.05), 0.08 + 1.6 * r() ** 1.4, r.r(0.15, 0.6)); } return over(o, drop(1, 120, 52, 6, 0.25), 0.02, 0.4); },
  crown(r) { const o = wide(2); [[65, 0], [69, 0.09], [72, 0.18], [77, 0.27]].forEach(([m, t], i) => { place(o, brass(m, r, i === 3 ? 1.3 : 0.5, 0.95), t, (i - 1.5) * 0.35, 0.55); }); return sparkle(r, o, 0.3, 16, 89, [0, 4, 7, 12], 0.16); },
  slipper(r) { const o = wide(1.1); over(o, whoosh(r, 0.22, pts([0, 500], [0.22, 3400]), 2, 0.17), 0, 0.6); over(o, drive(mix(0.3, [slap(r, 1450, 0.9, 0.02, 0.2), 1.6], [slap(r, 420, 0.8, 0.03, 0.2), 1.2]), 2), 0.2, 1); over(o, drive(mix(0.3, [slap(r, 1750, 0.9, 0.016, 0.2), 1.4]), 2), 0.4, 0.8); return over(o, mix(0.5, [pluck(0.5, mtof(53), r, 0.35, 0.2, 0.4), 0.8]), 0.42, 0.7); },
  steam(r) { const o = wide(1.9); for (const c of o) add(c, mul(svf(noise(1.7, r), 'bp', pts([0, 1100], [0.25, 4200], [1.7, 1900]), 0.6), (t) => Math.min(1, t / 0.05) * ex(t * 2.1)), 0, 0.8); for (const m of [70, 73, 77, 79]) for (let c = 0; c < 2; c++) add(o[c], mul(bq(osc(1.2, 'tri', (t) => mtof(m) * (0.97 + 0.03 * clamp(t * 12)) * (1 + c * 0.003)), 'lp', 2600), pts([0, 0], [0.05, 1], [0.32, 0.9], [0.4, 0.1], [0.47, 1], [0.8, 0.8], [1.15, 0])), 0.06, 0.14); return o; },
  cash(r) { const o = wide(1.7); over(o, slap(r, 900, 1, 0.012), 0, 0.9); over(o, slap(r, 1500, 1, 0.01), 0.07, 0.8); for (const [m, t] of [[88, 0.13], [93, 0.21]]) place(o, bell(m, r, 1), t, 0.1, 0.7); return grains(r, 1.7, 46, 3100, 7200, 0.14, (u) => 0.22 + 1.2 * u ** 1.6, o); },
  lightning(r) { const o = wide(2.2); for (const c of o) { add(c, mul(noise(0.4, r), (t) => ex(t * 22) * (r() < 0.35 ? 1 : 0.2)), 0, 0.9); add(c, mul(svf(noise(2.1, r), 'lp', (t) => 120 + 2400 * ex(t * 4), 0.7), (t) => ex(t * 2) * (0.6 + 0.4 * Math.sin(t * 31 + 3 * Math.sin(t * 13)))), 0.03, 1.5); } return over(o, mul(bq(osc(0.35, 'saw', (t) => 95 + 45 * Math.sin(t * 260)), 'bp', 2100, 0.8), (t) => ex(t * 9)), 0, 1.1); },
  stars(r) { return sparkle(r, wide(1.9), 0, 22, 81, [0, 2, 4, 7, 9], 0.4); },
  light(r) { const o = wide(1.7); over(o, mix(0.2, [slap(r, 1250, 1, 0.008), 0.55], [drop(0.1, 300, 140, 60, 0.015), 0.4]), 0, 1); over(o, mul(bq(osc(0.5, 'saw', (t) => 160 * ex(t * 4.5) + 30), 'lp', 900), (t) => ex(t * 4)), 0.03, 0.5); for (let c = 0; c < 2; c++) for (const m of [69, 76, 81, 88]) add(o[c], mul(osc(1, 'tri', (t) => mtof(m) * (1 + (c - 0.5) * 0.006) * (0.94 + 0.06 * clamp(t * 9))), (t) => Math.min(1, t / 0.03) * ex(t * 3.4)), 0.5, 0.42); return sparkle(r, o, 0.52, 10, 93, [0, 7, 12], 0.24); },
  toys(r) { const o = wide(1.7); [72, 76, 79, 84, 79, 88].forEach((m, i) => place(o, mix(0.5, [modes(0.5, [[mtof(m), 1, 0.35], [mtof(m) * 2.76, 0.45, 0.16], [mtof(m) * 5.4, 0.2, 0.07]], r), 0.6], [click(r, 2500, 0.002), 0.25]), 0.02 + i * 0.105, r.r(-0.6, 0.6), 0.6)); for (const [t, k] of [[0.7, 1], [0.93, 1.25]]) over(o, mul(bq(osc(0.17, 'saw', (q) => 720 * k * (1 + 0.8 * Math.sin(Math.PI * q / 0.17))), 'bp', 1900 * k, 1.2), hump(0.05, 0.17, 0.6)), t, 0.75); return over(o, slap(r, 900, 2, 0.02), 1.2, 0.8); },
  rattle(r) { const o = wide(2); for (let k = 0; k < 7; k++) for (let j = 0; j < 14; j++) place(o, slap(r, r.r(2300, 5200), 2.4, r.r(0.004, 0.01), 0.06), 0.02 + k * 0.115 + r() * 0.055, r.r(-0.4, 0.4), (k % 2 ? 0.35 : 0.6) * r.r(0.4, 1)); return over(o, giggle(r), 0.55, 0.85); },
};
export const FX_IDS = Object.keys(FX);
/** A shower of little bells on a chord. */
function sparkle(r: Rng, o: Chs, at: number, n: number, root: number, ivs: number[], g: number): Chs {
  for (let i = 0; i < n; i++) { const m = root + r.pick(ivs) + 12 * Math.floor(r() * 1.6); place(o, celesta(m, r, 0.8), at + (i / n) * 0.75 + r() * 0.03, r.r(-0.8, 0.8), g * r.r(0.5, 1) * (1 - 0.4 * i / n)); } return o;
}
const ignite = (r: Rng): Chs => { const o = wide(1.5); over(o, mix(0.1, [slap(r, 2600, 0.9, 0.01), 0.7]), 0, 0.6); for (const c of o) { add(c, mul(svf(noise(1.4, r), 'lp', pts([0, 250], [0.1, 3400], [0.4, 1100], [1.4, 260]), 0.9), hump(0.1, 1.4, 1)), 0.03, 1.4); for (let k = 0; k < 26; k++) add(c, slap(r, r.r(1400, 3800), 1.5, 0.004, 0.04), 0.15 + 1.1 * r(), r.r(0.1, 0.45)); } return over(o, drop(0.9, 150, 60, 8, 0.2), 0.03, 0.55); };

// ---------- moves, referee, interface ----------
const trickWhoosh = (r: Rng): Sig => mix(0.36, [whoosh(r, 0.17, pts([0, 700], [0.07, 2100 * r.r(0.9, 1.1)], [0.17, 1000]), 1.9, 0.07), 1], [whoosh(r, 0.17, pts([0, 900], [0.07, 2700], [0.17, 1200]), 1.9, 0.06), 0.75, 0.14], [slap(r, 1000, 1, 0.006), 0.22]);
const spinWhoosh = (r: Rng): Sig => { const L = 0.52, x = whoosh(r, L, (t) => 900 + 1100 * Math.sin(Math.PI * t / L), 1.5, L * 0.5, 0.9); return mul(x, (t) => 0.55 + 0.45 * Math.sin(6.283 * (3 + 5 * t) * t * 1.6)); };
const showWhoosh = (r: Rng): Sig => mix(0.95, ...[0, 0.2, 0.38, 0.54].map((t, i) => [whoosh(r, 0.24, pts([0, 700 + i * 160], [0.1, 1900 + i * 420], [0.24, 900 + i * 160]), 2, 0.1), 0.7 + i * 0.1, t] as [Sig, number, number]));
const bonk = (r: Rng): Sig => mix(0.3, [modes(0.3, [[392, 1, 0.13], [823, 0.4, 0.08], [1490, 0.2, 0.05]], r), 0.9], [ballPing(r, 0.09), 0.25], [slap(r, 1200, 1, 0.006), 0.6], [drop(0.12, 260, 120, 40, 0.03), 0.7]);
function slip(r: Rng): Chs {
  const o = wide(0.95), s = osc(0.42, 'saw', (t) => (1650 - 2300 * t + 900 * t * t) * (1 + 0.035 * Math.sin(6.283 * (16 + 20 * t) * t)));        // shoe losing the floor
  svf(s, 'bp', (t) => 2500 - 2900 * t, 2.2); mul(s, hump(0.09, 0.42, 0.7)); over(o, norm(s), 0, 0.62); over(o, whoosh(r, 0.42, pts([0, 600], [0.42, 2300]), 1.4, 0.26), 0.02, 0.45);
  return over(o, drive(mix(0.35, [drop(0.3, 200, 80, 30, 0.045), 0.8], [slap(r, 520, 0.7, 0.02, 0.15), 0.8]), 1.4), 0.45, 0.6);
}
function whistle(r: Rng, blasts: [number, number][]): Sig {
  const end = Math.max(...blasts.map(([t, d]) => t + d)) + 0.12, x = buf(end);
  for (const [t0, d] of blasts) {
    let p = 0, q = 0; const b = svf(noise(d, r), 'bp', () => 2600, 2.5), pea = r.r(31, 37);
    const s = fill(d, (t, i) => { const w = Math.sin(6.283 * pea * t), f = 2350 * (1 + 0.012 * w - 0.05 * ex(t * 60)); p += f / SR; q += f * 1.187 / SR; return (sn(p) + 0.45 * sn(q) + b[i] * 0.55) * (0.66 + 0.34 * w) * Math.min(1, t / 0.012) * Math.min(1, (d - t) / 0.03); }); add(x, s, t0);
  }
  return norm(x);
}
const buzzer = (r: Rng): Chs => [0, 1].map((c) => { const x = mix(0.95, ...[233, 277.5, 349.5, 116.5].map((f, i) => [osc(0.95, 'saw', () => f * (1 + (c - 0.5) * 0.004)), i === 3 ? 0.8 : 0.6] as [Sig, number])); return edges(bq(bq(sat(norm(x), 2), 'lp', 2300), 'hp', 150), 0.006, 0.12); });
const chime = (r: Rng, ns: [number, number][], g: 'bell' | 'cel', len: number): Chs => { const o = wide(len); ns.forEach(([m, t], i) => place(o, g === 'bell' ? bell(m, r, 0.8) : celesta(m, r, 0.8), t, (i % 2 ? 0.25 : -0.25), 0.7)); return o; };
const tick = (r: Rng, m: number): Sig => mix(0.12, [modes(0.12, [[mtof(m), 1, 0.07], [mtof(m) * 2.7, 0.3, 0.03]], r), 0.8], [slap(r, 2200, 1, 0.003), 0.35]);
const shutter = (r: Rng, m: number): Sig => mix(0.5, [modes(0.5, [[mtof(m), 1, 0.3], [mtof(m) * 3.93, 0.25, 0.08]], r), 0.6], [slap(r, 1100, 1, 0.006), 0.6]);

const solo = (k: number, kind: Parameters<typeof shout>[0]) => (r: Rng) => say(FAMILY[k], shout(kind, r), r);
const SOLO: [number, Parameters<typeof shout>[0]][] = [[3, 'ayy'], [6, 'woo'], [0, 'ohh'], [1, 'yeah'], [7, 'hey'], [5, 'whoa'], [8, 'woo'], [2, 'ayy'], [4, 'yeah'], [7, 'woo']];

export const SFX = {
  // interface
  uiMove: S('ui', -31, 3, 3, (r, v) => tick(r, 84 + v), { bus: 'ui', max: 3 }),
  uiOk: S('ui', -25, 5, 1, (r) => mix(0.5, [shutter(r, 74), 0.8], [shutter(r, 81), 0.9, 0.06]), { bus: 'ui' }),
  uiBack: S('ui', -27, 5, 1, (r) => mix(0.5, [shutter(r, 76), 0.8], [shutter(r, 69), 0.9, 0.06]), { bus: 'ui' }),
  uiLock: S('ui', -20, 6, 1, (r) => { const o = wide(1.2); over(o, drive(mix(0.4, [drop(0.35, 170, 62, 26, 0.08), 1.2], [slap(r, 1500, 0.9, 0.012), 1.1], [slap(r, 3000, 1, 0.006), 0.5, 0.05]), 1.8)); return over(o, chime(r, [[74, 0.03], [78, 0.05], [81, 0.07], [86, 0.09]], 'cel', 1.1), 0, 0.5); }, { bus: 'ui' }),
  uiBuy: S('ui', -21, 6, 1, (r) => FX.cash(r), { bus: 'ui' }),
  uiDeny: S('ui', -25, 6, 1, (r) => mix(0.34, ...[0, 0.12].map((t) => [mul(bq(osc(0.14, 'sq', () => 247 - t * 230), 'lp', 1300), hump(0.012, 0.14, 0.8)), 0.8, t] as [Sig, number, number])), { bus: 'ui' }),
  uiStart: S('ui', -17, 7, 1, (r) => { const o = wide(1.8); over(o, whoosh(r, 0.42, pts([0, 300], [0.42, 4200]), 1.3, 0.36), 0, 0.7); over(o, drive(mix(0.8, [drop(0.8, 150, 42, 14, 0.2), 1.2], [slap(r, 1200, 0.7, 0.02, 0.2), 1.1]), 2), 0.36, 0.9); return over(o, chime(r, [[62, 0], [69, 0], [74, 0.02], [78, 0.04], [81, 0.06]], 'bell', 1.4), 0.36, 0.55); }, { bus: 'ui' }),
  clockTick: S('ui', -28, 4, 1, (r) => tick(r, 88), { bus: 'ui' }),
  swap: S('ui', -34, 2, 1, (r) => tick(r, 79), { bus: 'ui', max: 2 }),
  // ball
  dribble: S('core', -22.5, 3, 6, (r) => bounce(r, 0.25), { max: 6 }),
  dribbleHard: S('core', -19.5, 4, 6, (r) => bounce(r, 0.65), { max: 5 }),
  bounceHard: S('core', -17, 5, 4, (r) => bounce(r, 1), { max: 4 }),
  rim: S('core', -17, 7, 5, rim, { max: 4 }), board: S('core', -18, 6, 4, board, { max: 3 }), fence: S('core', -18.5, 5, 3, (r) => fence(r), { max: 2 }),
  swish: S('core', -15, 9, 4, (r) => net(r, 1), { max: 2 }), netRough: S('core', -20, 6, 3, (r) => net(r, 0.35), { max: 2 }),
  // feet and bodies
  step: S('core', -33.5, 1, 8, (r, v) => step(r, v % 2), { max: 5 }), stepHard: S('core', -29, 2, 5, (r) => mix(0.18, [step(r, 1), 1], [slap(r, 1900, 0.8, 0.012), 0.5]), { max: 4 }),
  squeak: S('core', -27, 2, 8, squeak, { max: 2 }), jump: S('core', -26, 3, 4, jump, { max: 3 }), land: S('core', -21, 4, 4, land, { max: 3 }),
  pass: S('core', -22, 5, 4, (r) => pass(r, false), { max: 3 }), lob: S('core', -22, 6, 2, (r) => pass(r, true), { max: 2 }), catch: S('core', -21.5, 5, 5, (r) => catchIt(r, false), { max: 3 }), grab: S('core', -20, 6, 4, (r) => catchIt(r, true), { max: 3 }),
  flick: S('core', -29, 3, 3, (r) => mix(0.25, [cloth(r, 0.16, 900, 2600), 0.8], [slap(r, 2400, 1.4, 0.005), 0.35, 0.05])), swing: S('core', -27, 3, 4, (r) => cloth(r, 0.24, 600, 2000), { max: 3 }),
  steal: S('core', -17.5, 7, 3, steal), shove: S('core', -15, 7, 3, shove), block: S('core', -13, 9, 3, block, { bus: 'big' }),
  dunkWhoosh: S('core', -21, 7, 3, (r) => mix(0.75, [whoosh(r, 0.7, pts([0, 240], [0.45, 1500 * r.r(0.9, 1.1)], [0.7, 700]), 1.1, 0.42), 1], [cloth(r, 0.4, 800, 2600), 0.35, 0.14]), { max: 2 }),
  dunk: S('core', -9.5, 10, 3, (r) => dunk(r, 0), { bus: 'big', max: 2 }),
  perfect: S('core', -26, 5, 1, (r) => chime(r, [[93, 0], [98, 0.045]], 'cel', 0.9), { bus: 'near' }),
  // tricks
  trick: S('core', -21.5, 5, 5, trickWhoosh, { max: 3 }), spin: S('core', -21.5, 5, 3, spinWhoosh, { max: 2 }), show: S('core', -20.5, 6, 3, showWhoosh, { max: 2 }), bonk: S('core', -18.5, 7, 2, bonk, { max: 1 }), slip: S('core', -15.5, 8, 3, slip, { max: 1 }),
  // referee and moments
  whistle: S('core', -21, 8, 2, (r) => whistle(r, [[0, 0.14], [0.2, 0.55]]), { max: 1 }), whistleShort: S('core', -24, 6, 2, (r) => whistle(r, [[0, 0.17]]), { max: 1 }), buzzer: S('core', -18, 9, 1, buzzer, { bus: 'big', max: 1 }),
  ignite: S('core', -14.5, 8, 2, ignite, { bus: 'big', max: 1 }),
  riser: S('sig', -14, 10, 2, riser, { bus: 'big', max: 1 }), dunkBig: S('sig', -7.5, 11, 2, (r) => dunk(r, 1), { bus: 'big', max: 1 }),
  ...(Object.fromEntries(FX_IDS.map((k) => [`fx_${k}`, S('sig', -13, 10, 1, FX[k], { bus: 'big', max: 1 })])) as Record<`fx_${string}`, SfxDef>),
  // family
  clapOne: S('crowd', -27, 2, 6, (r) => clap(r), { bus: 'crowd', max: 6 }), clapAll: S('crowd', -22, 4, 4, clapTogether, { bus: 'crowd', max: 3 }),
  ohh: S('crowd', -17, 8, 3, (r) => group('ohh', r, [0, 1, 3, 4, 5, 6, 7], 'whoa'), { bus: 'crowd', max: 2 }), ooh: S('crowd', -17.5, 8, 2, (r) => group('ooh', r, [0, 1, 2, 3, 4, 6, 7, 8], undefined, 0.2), { bus: 'crowd', max: 1 }),
  ayy: S('crowd', -17.5, 8, 3, (r) => group('ayy', r, [1, 3, 4, 5, 6, 7], 'yeah'), { bus: 'crowd', max: 2 }), aww: S('crowd', -23, 5, 2, (r) => group('aww', r, [0, 2, 4, 6, 8]), { bus: 'crowd', max: 1 }),
  cheer: S('crowd', -14.5, 9, 2, function* (r) { const o = wide(3.2); over(o, yield* group('yeah', r, [0, 1, 2, 3, 5, 7], 'woo', 0.2), 0, 0.8); over(o, yield* group('ayy', r, [4, 6, 8, 3], 'woo', 0.5), 0.55, 0.6); over(o, yield* applause(r, 3.1), 0.1, 0.55); place(o, fingerWhistle(r), 0.35, 0.5, 0.22); return o; }, { bus: 'crowd', max: 1 }),
  applause: S('crowd', -21, 6, 2, (r) => applause(r, 2.2), { bus: 'crowd', max: 1 }), fingers: S('crowd', -25, 5, 3, fingerWhistle, { bus: 'crowd', max: 1 }), giggle: S('crowd', -23, 5, 4, giggle, { bus: 'crowd', max: 1 }),
  solo: S('crowd', -23, 4, SOLO.length, (r, v) => solo(...SOLO[v])(r), { bus: 'crowd', max: 2 }),
  bedCalm: S('crowd', -31, 0, 1, (r) => bed(r, 11, 0), { bus: 'crowd', loop: true }), bedHot: S('crowd', -25, 0, 1, (r) => bed(r, 7, 1), { bus: 'crowd', loop: true }),
  // personality poses (cues.ts)
  ...CUES,
} satisfies Record<string, SfxDef>;
export type SfxId = keyof typeof SFX | `fx_${string}`;

/** Final polish shared by all effects: no DC, no clicks, calibrated level with a hard ceiling. */
export function finish(raw: Sig | Chs, lvl: number, loop = false): Chs {
  const chs = Array.isArray(raw) ? raw : [raw];
  for (const c of chs) { if (!loop) { bq(c, 'hp', 24, 0.7); edges(c, 0.0004, 0.012); } }
  let g = db(lvl - loudness(chs, loop ? Infinity : 0.1)); const top = peak(...chs) * g; if (top > 0.97) g *= 0.97 / top;
  for (const c of chs) gain(c, g);
  return chs;
}
export function trimTail(chs: Chs): Chs {   // cut inaudible tails: fewer live voices
  let n = 0; for (const c of chs) for (let i = c.length - 1; i > n; i--) if (Math.abs(c[i]) > 0.0004) { n = i; break; }
  n = Math.min(chs[0].length, n + 480); return n < chs[0].length * 0.95 ? chs.map((c) => edges(c.slice(0, n), 0, 0.008)) : chs;
}
