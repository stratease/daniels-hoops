// Personality pose clips, part A: Daddy, Jeremiah, Wealth, Frednard, Bright. Timing (props, words, sounds) lives in src/data/poses.ts: keep both in step.
// Written pose to pose: act() below turns a list of beats into keyframes.
import { CH, compile, type Clip, type PoseKey } from './channels';

const STAND: PoseKey = { hy: -0.015, hx: 0, hz: 0, hp: 0, hr: 0, hw: 0, sp: -2, sr: 0, sw: 0, np: 0, nr: 0, nw: 0, gx: 0, gy: 0, fx: 0.2, fz: [0.05, -0.03], fy: 0, fp: 0, fw: 10, ks: 4, cu: 0, mo: 0, br: 0.1, bl: 0, sm: 0.5, af: 6, ab: 14, el: 26, pr: 26, fg: 26, wf: 0, wd: 0, th: 0, at: 0, ik: 0, ep: 0, ox: 0, oy: 0, oz: 0 };

/** From, to (seconds), the channels that move, how much it shoots past before it settles (share of the move). */
type Beat = [number, number, PoseKey, number?];
/** Overlap: eyes and hips lead, wrists and fingers trail. Seconds, for moves of 0.3 s or longer. */
const LAG: Record<string, number> = { gx: -0.07, gy: -0.07, bl: -0.04, br: -0.04, hy: -0.03, hx: -0.03, hw: -0.03, hp: -0.02, hr: -0.02, np: 0.01, nw: -0.02, el: 0.015, pr: 0.03, wf: 0.05, wd: 0.05, fg: 0.03, th: 0.03 };
/** Joints that overshoot, and creep on a little while a pose is held. */
const LOOSE = new Set(['hp', 'hr', 'hw', 'sp', 'sr', 'sw', 'np', 'nr', 'nw', 'af', 'ab', 'at', 'el', 'pr', 'wf', 'wd', 'cu', 'hy']);
/** [channel, name without the side, value] of everything in a pose. */
const names = (p: PoseKey): [string, string, number][] => Object.entries(p).flatMap(([k, v]): [string, string, number][] => {
  if (/[LR]$/.test(k)) return [[k, k.slice(0, -1), v as number]]; if (k in CH) return [[k, k, v as number]];
  const [l, r] = Array.isArray(v) ? v : [v, v], out: [string, string, number][] = []; if (l !== null) out.push([k + 'L', k, l]); if (r !== null) out.push([k + 'R', k, r]); return out;
});
/** Pose to pose: a channel holds its value until a beat moves it and is held again afterwards. */
function act(dur: number, o: { aL?: string; aR?: string; h?: number }, first: PoseKey, beats: Beat[]): Clip {
  const tr = new Map<string, { k: [number, number][]; d: number }>(); for (const [n, , v] of names({ ...STAND, ...first })) tr.set(n, { k: [[0, v]], d: 0 });
  for (const [s, e, pose, over = 0] of beats) for (const [n, b, v] of names(pose)) {
    const c = tr.get(n)!, last = c.k[c.k.length - 1], lag = (LAG[b] ?? 0) * Math.min(1, (e - s) / 0.3), loose = LOOSE.has(b); let from = last[1];
    const a = Math.max(last[0], s + lag); if (a > last[0] + 0.03) { if (loose && a > last[0] + 0.15) from += c.d * 0.05; c.k.push([a, from]); }
    const t = Math.min(dur, Math.max(a + 0.03, e + lag)), m = b === 'hy' ? 0.02 : 9, x = loose ? Math.max(-m, Math.min(m, over * (v - from))) : 0; c.k.push([t, v + x]); if (x && t + 0.13 < dur) c.k.push([t + 0.13, v]); c.d = x ? 0 : v - from;
  }
  const keys: [number, PoseKey][] = []; for (const [n, c] of tr) for (const [t, v] of c.k) keys.push([t, { [n]: v }]);
  return compile({ dur, feet: 'plant', h: o.h ?? 0.11, aL: o.aL, aR: o.aR, keys: keys.sort((a, b) => a[0] - b[0]) });
}
/** The same small move several times: `n` times out (`a`) and back (`b`), `step` seconds each way. */
const rep = (t: number, n: number, step: number, a: PoseKey, b: PoseKey): Beat[] => Array.from({ length: n * 2 }, (_, i): Beat => [t + i * step, t + (i + 1) * step, i % 2 ? b : a]);
/** Feet: lift, travel, land. */
const step = (t: number, d: number, side: 'L' | 'R', x: number, z: number, more: PoseKey = {}): Beat[] => [[t, t + d * 0.5, { ['fy' + side]: 0.07, ['fp' + side]: 14 }], [t + d * 0.1, t + d * 0.95, { ['fx' + side]: x, ['fz' + side]: z, ...more }], [t + d * 0.5, t + d, { ['fy' + side]: 0, ['fp' + side]: 0 }]];

/** Back to standing, feet left where they are. */
const REST: PoseKey = (({ fx, fz, fy, fp, fw, ks, ...up }) => up)(STAND);

const DAD: PoseKey = { fx: 0.28, fz: [0.03, -0.02], fw: 14, sm: 0.6 };
const JER: PoseKey = { fx: 0.23, fz: [0.09, -0.05], sm: 0.45 };
const WEA: PoseKey = { fx: 0.2, fz: [-0.03, 0.08], sm: 0.4 };
const FRE: PoseKey = { fx: 0.18, fz: [0.08, -0.05], sp: -6, sm: 0.35 };
const BRI: PoseKey = { fx: 0.24, fz: [0.04, -0.03], sm: 0.5 };

/** Hand offsets at the `bite` anchor: biscuit between the teeth, and back out while chewing. */
const IN = (h: 'L' | 'R'): PoseKey => ({ ['ox' + h]: -0.12, ['oy' + h]: 0.06, ['oz' + h]: -0.24 }), OUT = (h: 'L' | 'R'): PoseKey => ({ ['ox' + h]: 0.02, ['oy' + h]: -0.12, ['oz' + h]: 0.14 });

export const POSES_A = {
  // ================================================================ Daddy
  // quick sip, eyes pop, over the shoulder it goes, crouch and lift-off, power stance
  dadRocket: act(4.4, { aL: 'hip', aR: 'sip' }, { ...DAD, ikL: 0.9, epL: 24, afL: 0, abL: 40, elL: 90, afR: 40, elR: 80, prR: 0, fgR: 70, epR: 20 }, [
    [0.05, 0.42, { ikL: 1, ikR: 1, np: 5, hy: -0.04, sm: 0.2, br: -0.1 }],
    [0.45, 0.72, { np: -15, sp: -9, hp: -2, cu: 4, bl: 1, br: 0.3, hy: -0.01 }],
    // it hits: down comes the cup, up go the eyebrows
    [1.0, 1.2, { ikR: 0, afR: 46, abR: 6, atR: 22, elR: 104, np: 4, sp: -2, hp: 0, cu: 0, bl: 0, br: 1, mo: 0.35, sm: 0.7 }, 0.15],
    // wind up across the body, fling it back without looking
    [1.3, 1.52, { sw: 20, hw: 6, sp: 6, sr: 4, nw: -8, hy: -0.06, afR: 58, abR: -8, elR: 112, br: 0.2, mo: 0.1, sm: 0.8 }],
    [1.56, 1.78, { sw: -20, hw: -8, sp: -6, sr: -6, nw: 10, hy: -0.02, afR: 158, abR: 34, atR: 0, elR: 62, wfR: -30 }, 0.1], [1.72, 1.8, { fgR: 6 }],
    // countdown: coil...
    [1.84, 2.08, { ikL: 0, hy: -0.2, hp: 16, sp: 18, sw: 0, hw: 0, sr: 0, np: -14, nw: 0, af: 34, ab: 22, at: 10, el: 118, pr: 10, wf: 0, fg: 150, th: 30, cu: 6, br: -0.6, bl: 0.2, mo: 0.15, sm: 0.5, ks: 12 }],
    // ...lift-off, right fist first
    [2.1, 2.3, { hy: 0.17, hp: -4, sp: -12, np: -16, fy: 0.17, fp: 44, afR: 172, abR: 8, atR: 0, elR: 6, cuR: 18, afL: 40, abL: 44, elL: 104, br: 0.5, bl: 0, mo: 1, sm: 1 }], [2.38, 2.52, { hy: -0.15, fy: 0, fp: 0, hp: 8, sp: 6, np: -8 }],
    [2.52, 2.78, { hy: -0.05, hp: -3, sp: -15, np: -13, afR: 98, afL: 98, ab: 78, at: 0, el: 112, pr: -10, wf: 14, cu: 8 }, 0.15],
    // still shaking with it
    ...rep(2.95, 4, 0.07, { sw: 3, el: 118, np: -10 }, { sw: -3, el: 110, np: -14 }),
    [3.5, 3.7, { mo: 0.35, sw: 0, np: -4 }], [3.72, 4.4, { hy: -0.015, hp: 0, sp: -4, np: 0, ikL: 1, afL: 0, abL: 40, elL: 90, prL: 26, af: [0, 8], ab: [40, 16], el: [90, 30], pr: 26, wf: 0, fg: 28, th: 0, cu: 0, mo: 0, br: 0.1, sm: 0.8, ks: 4 }] ]),
  // one, two, and then the shakes
  dadDouble: act(4.6, { aL: 'sip', aR: 'sip' }, { ...DAD, af: 20, el: 60, pr: 0, fg: 70, ep: 18 }, [
    [0.05, 0.4, { af: 40, ab: 12, at: 14, el: 96, sm: 0.9, br: 0.5, gx: 0.5, gy: -0.5, np: 6, nw: 8 }],
    [0.45, 0.72, { ikL: 1, hr: 4, sr: 3, nw: 6, np: 2, gx: 0, gy: 0 }], [0.74, 0.95, { np: -14, sp: -7, bl: 1, sm: 0.2 }], [1.2, 1.42, { ikL: 0, np: 4, sp: -2, bl: 0, gx: -0.6, gy: -0.5, br: 0.8, sm: 0.9 }],
    [1.46, 1.72, { ikR: 1, hr: -4, sr: -3, nw: -6, np: 2, gx: 0, gy: 0 }], [1.74, 1.95, { np: -17, sp: -9, bl: 1, sm: 0.2 }], [2.22, 2.42, { ikR: 0, np: 3, sp: 0, hr: 0, sr: 0, nw: 0, bl: 0 }],
    // nothing... then it arrives
    [2.42, 2.52, { br: 0, sm: 0.1 }], [2.64, 2.84, { hy: 0.0, sp: -14, np: -8, af: 56, ab: 44, at: -14, el: 78, pr: 6, wd: -26, cu: 12, br: 1, mo: 0.8, sm: 1, fp: 16 }, 0.2],
    ...rep(2.98, 6, 0.06, { sw: 4, nw: 4, el: 84, hy: -0.03 }, { sw: -4, nw: -4, el: 76, hy: -0.01 }),
    [3.1, 3.3, { fp: 0 }], [3.72, 4.5, { hy: -0.015, sp: -3, np: 0, sw: 0, nw: 0, af: 6, ab: 16, at: 0, el: 30, pr: 26, wd: 0, fg: 28, cu: 0, br: 0.1, mo: 0, sm: 0.7 }] ]),
  // breathes it in, a slow sip, ahh, pats the belly
  dadSmooth: act(4.2, { aL: 'belly', aR: 'sip' }, { ...DAD, afR: 40, elR: 80, prR: 0, fgR: 70, epR: 18, epL: 14 }, [
    [0.05, 0.45, { ikR: 0.86, np: 8, nr: -4, bl: 0.9, sm: 0.7, br: 0.4 }], [0.45, 0.85, { sp: -9, cu: 6, np: 2, nw: 5 }],
    [0.95, 1.15, { ikR: 1, sp: -4, cu: 0, np: 4, nw: 0, sm: 0.2 }], [1.2, 1.5, { np: -15, sp: -8, nr: 0 }],
    [1.95, 2.3, { ikR: 0, afR: 36, abR: 26, atR: 0, elR: 92, np: -6, nr: 7, nw: 7, hr: -5, hx: 0.05, sr: 6, sp: -5, mo: 0.55, sm: 0.9, br: 0.6, ikL: 1, afL: 40, elL: 80 }, 0.1],
    [2.5, 2.8, { mo: 0.05, sm: 1 }], ...rep(2.45, 2, 0.17, { ozL: 0.16 }, { ozL: 0 }),
    [2.7, 3.0, { hr: 5, hx: -0.05, sr: -6, nr: -7, nw: -4 }],
    // your health
    [3.1, 3.35, { afR: 66, abR: 18, elR: 70, np: 5, bl: 0, br: 0.8, nr: -4 }, 0.15], [3.7, 4.2, { ik: 0, hr: 0, hx: 0, sr: 0, sp: -3, np: 0, nr: 0, nw: 0, af: 6, ab: 16, el: 30, pr: 26, fg: 28, br: 0.1, sm: 0.7 }] ]),
  // scoop, flip, catch, order up
  dadGrill: act(3.8, { aL: 'hip' }, { ...DAD, af: [0, 20], ab: [40, 12], el: [90, 50], prR: 60, fgR: 100, ikL: 0.9, epL: 24 }, [
    [0.05, 0.36, { ikL: 1, hp: 8, sp: 12, hy: -0.07, np: 10, gy: -0.5, afR: 26, abR: 14, atR: 10, elR: 74, prR: 92, br: -0.2 }],
    [0.4, 0.56, { afR: 38, elR: 60, sw: 8 }], [0.62, 0.8, { hy: -0.14, afR: 12, elR: 74, sp: 17, br: -0.5 }],
    // up it goes
    [0.84, 1.0, { hy: 0.0, hp: 0, sp: -8, sw: 0, afR: 66, elR: 82, prR: -30, wfR: 20, np: -24, gy: 0.8, fp: 14, br: 0.9, mo: 0.5 }, 0.12], [1.14, 1.3, { fp: 0 }],
    [1.3, 1.46, { hy: -0.15, hp: 6, sp: 8, afR: 28, elR: 72, prR: 88, wfR: 0, np: 8, gy: -0.5, br: 0.2, mo: 0.2 }], [1.5, 1.62, { hy: -0.08 }],
    // order up!
    [1.68, 1.9, { hy: -0.005, hp: -3, sp: -11, sr: 4, sw: 10, hx: 0.03, hr: -4, afR: 16, abR: 72, atR: 0, elR: 74, prR: -54, wfR: -20, wdR: -26, cuR: 8, np: -7, nw: -6, gy: 0, mo: 0.9, sm: 1, br: 0.6 }, 0.12],
    ...rep(2.15, 2, 0.13, { wdR: 14, nr: 4 }, { wdR: -30, nr: -4 }), [2.5, 2.7, { mo: 0.2, np: 0 }],
    [3.0, 3.8, { hy: -0.015, hp: 0, sp: -4, sr: 0, sw: 0, hx: 0, hr: 0, afR: 8, abR: 16, elR: 30, prR: 26, wfR: 0, wdR: 0, cuR: 0, np: 0, nw: 0, nr: 0, mo: 0, sm: 0.7, br: 0.1, fgR: 30 }] ]),
  // double biceps, a proud look at each, bouncing chest, then the big squeeze
  dadFlex: act(3.4, {}, { ...DAD }, [
    [0.05, 0.4, { hy: -0.13, hp: 10, sp: 16, np: 12, af: 30, ab: 6, at: 40, el: 60, pr: 20, fg: 150, th: 30, cu: 4, br: -0.4, sm: 0.4, ks: 10 }],
    [0.44, 0.74, { hy: -0.03, hp: -3, sp: -13, np: -6, af: 98, ab: 84, at: 0, el: 122, pr: -30, wf: 24, cu: 6, br: 0.4, mo: 0.5, sm: 1, ks: 4 }, 0.12],
    [0.98, 1.16, { nw: 38, np: -2, gx: 0.6, sr: -6, hr: 4, br: 0.9, mo: 0.2 }], [1.42, 1.62, { nw: -38, gx: -0.6, sr: 6, hr: -4, mo: 0.4 }],
    // crunch down into the most muscular
    [1.84, 2.0, { hy: 0, nw: 0, gx: 0, sr: 0, hr: 0, sp: -14, ab: 88, el: 90, np: -10, fp: 12 }], [2.02, 2.2, { hy: -0.13, fp: 0, hp: 9, sp: 14, np: -6, af: 42, ab: 34, at: 48, el: 82, pr: 30, wf: 20, cu: 16, br: -0.8, mo: 0.9, sm: 0.8, ks: 12 }, 0.1],
    ...rep(2.3, 3, 0.055, { cu: 20, nr: 2 }, { cu: 15, nr: -2 }),
    [2.75, 3.4, { hy: -0.015, hp: 0, sp: -4, np: 0, nr: 0, af: 6, ab: 16, at: 0, el: 30, pr: 26, wf: 0, fg: 28, th: 0, cu: 0, br: 0.2, mo: 0.1, sm: 0.9, ks: 4 }] ]),

  // ================================================================ Jeremiah
  // edits with the head nodding along, posts with a flourish, shows it
  jerPost: act(4.8, { aL: 'screen', aR: 'tap' }, { ...JER, af: [40, 10], el: [60, 30], fgL: 55 }, [
    [0.05, 0.4, { ikL: 1, epL: 10, np: 19, nw: 10, gx: 0.3, gy: -1, bl: 0.22, sp: 4, hr: 4, hx: -0.03, sr: -4, hw: -6, sm: 0.3, br: -0.15 }], [0.2, 0.5, { ikR: 1, afR: 50, elR: 90, fgR: 34, epR: 12 }],
    // swipe, swipe, tap
    [0.5, 0.58, { oxR: -0.08 }], [0.58, 0.7, { oxR: 0.22, ozR: -0.05, fgR: 14 }], [0.76, 0.9, { oxR: -0.1, ozR: 0, fgR: 34 }], [0.92, 1.04, { oxR: 0.22, ozR: -0.05, fgR: 14 }], [1.08, 1.2, { oxR: 0, oyR: -0.08, ozR: -0.1, fgR: 30 }], [1.24, 1.31, { ozR: 0.03 }], [1.33, 1.44, { ozR: -0.1 }],
    ...rep(0.55, 3, 0.16, { hy: -0.045, np: 22 }, { hy: -0.015, np: 17 }),
    // looks it over: that's the one
    [1.52, 1.7, { np: 13, nr: -7, br: 0.5, sm: 0.7 }], [1.76, 1.9, { ozR: -0.24, oyR: 0.16, oxR: 0.1, sp: 0 }], [1.93, 2.02, { ozR: 0.04, oyR: -0.05, oxR: 0, np: 18, nr: 0 }],
    [2.05, 2.3, { ikR: 0, afR: 78, abR: 46, atR: -20, elR: 58, prR: 20, wfR: -20, fgR: 12, oyL: -0.35, np: -8, nr: 5, nw: 0, gx: 0, gy: 0, bl: 0, sp: -9, sw: -14, hr: -5, hx: 0.04, sr: 5, br: 0.6, mo: 0.35, sm: 1 }, 0.12],
    // have a look
    [2.62, 2.92, { ikL: 0, afL: 54, abL: -16, atL: -64, elL: 100, prL: 74, wfL: -26, wdL: -24, sw: 4, afR: 14, abR: 18, atR: 0, elR: 40, prR: 26, wfR: 0, np: -3, nw: 4, mo: 0.1 }, 0.1], ...rep(3.1, 2, 0.16, { np: 4, hy: -0.035 }, { np: -5, hy: -0.015 }),
    [3.95, 4.7, { hr: 0, hx: 0, hw: 0, sr: 0, sw: 0, sp: -2, np: 0, nr: 0, nw: 0, af: 6, ab: 14, at: 0, el: 26, pr: 26, fg: 26, br: 0.1, sm: 0.6, mo: 0 }] ]),
  // finds the angle, chin on the hand, flash, checks it
  jerSelfie: act(3.6, { aL: 'film', aR: 'chin' }, { ...JER, afL: 40, elL: 40, fgL: 55 }, [
    [0.05, 0.42, { ikL: 1, sw: -12, hw: -6, hr: 5, hx: -0.04, sr: -5, sp: -6, nw: 16, np: -6, gx: 0.3, gy: 0.2, sm: 0.4 }],
    [0.45, 0.62, { oxL: 0.14, oyL: 0.12, nr: -8, br: 0.4 }], [0.66, 0.84, { oxL: 0, oyL: 0.2, nr: 6, nw: 20, np: -10 }],
    [0.7, 1.02, { ikR: 1, afR: 60, elR: 120, fgR: 80, epR: 8, thR: -20, sm: 1, br: 0.7, sp: -9 }, 0.1], [1.1, 1.18, { thL: 24 }], [1.2, 1.3, { thL: 0, bl: 0.7 }], [1.32, 1.5, { bl: 0 }],
    // one more, cooler
    [1.62, 1.84, { hr: -5, hx: 0.04, sr: 6, nr: -9, br: -0.2, sm: 0.5, np: -14, cu: 6 }, 0.1],
    // brings it in: oh yes
    [2.3, 2.6, { oxL: -0.35, oyL: -0.3, ozL: -0.55, ikR: 0, afR: 10, abR: 16, elR: 40, fgR: 30, thR: 0, np: 12, nw: 10, nr: 0, gx: 0.2, gy: -1, bl: 0.22, sp: 2, sw: 0, hr: 0, hx: 0, sr: 0, cu: 0, br: 0.6, sm: 0.8 }],
    ...rep(2.66, 2, 0.12, { np: 18 }, { np: 9 }), [3.1, 3.6, { ikL: 0, afL: 6, abL: 14, elL: 26, prL: 26, fgL: 26, hw: 0, np: 0, nw: 0, gx: 0, gy: 0, bl: 0, sp: -2, br: 0.1, sm: 0.6, elR: 26, fgR: 26 }] ]),
  // dances for his own camera: rock, rock, wave through the body, freeze
  jerDance: act(5.2, { aR: 'film', aL: 'top' }, { ...JER, fz: [0.04, 0], fx: 0.26, afR: 40, elR: 40, fgR: 55 }, [
    [0.05, 0.4, { ikR: 1, nw: -10, gx: -0.2, gy: 0.2, np: -4, sm: 0.8 }], [0.42, 0.62, { thR: 24 }], [0.62, 0.72, { thR: 0 }],
    ...[0, 1, 2, 3].map((k): Beat => { const s = k % 2 ? -1 : 1; return [0.62 + k * 0.32, 0.9 + k * 0.32, { hy: -0.1, hx: 0.08 * s, hr: 8 * s, sr: -10 * s, sw: 8 * s, nr: 8 * s, afL: s > 0 ? 70 : 24, abL: 34, elL: s > 0 ? 96 : 60, fgL: 40, fp: s > 0 ? [0, 22] : [22, 0], br: 0.3 + 0.2 * s }]; }),
    // slides a hand over the fade
    [1.9, 2.2, { hx: 0, hr: 0, sr: 0, sw: 0, nr: -8, fp: 0, hy: -0.03, ikL: 1, epL: 20, ozL: 0.3, oyL: -0.12, np: 6, sp: 4 }], [2.24, 2.5, { ozL: -0.35, np: -12, sp: -12, hp: -4, hz: 0.04, nr: 0, bl: 0.6, sm: 1 }, 0.1],
    // wave from the head down
    [2.56, 2.76, { ikL: 0, afL: 82, abL: 70, elL: 30, prL: 60, fgL: 8, np: 14, sp: 12, hz: -0.05, bl: 0 }], [2.76, 2.98, { np: -10, sp: -14, hp: -8, hz: 0.07, hy: -0.08, wfL: 24, elL: 60 }], [2.98, 3.2, { hp: 10, sp: 6, hz: -0.05, hy: -0.14, np: 2, wfL: -20, elL: 20 }],
    // double pump and freeze
    [3.22, 3.4, { hy: -0.02, hp: 0, sp: -4, hz: 0, fyL: 0.12, fpL: 20, afL: 30, elL: 100, fgL: 90, wfL: 0 }], [3.4, 3.56, { hy: -0.12, fyL: 0, fpL: 0, fxL: 0.34, fzL: 0.14 }],
    [3.6, 3.82, { hy: -0.1, hx: 0.07, hr: 8, hw: 10, sr: -14, sw: -6, nr: -8, np: -8, afL: 96, abL: 40, atL: 0, elL: 6, prL: 40, fgL: 60, thL: -20, cuL: 6, br: 0.6, mo: 0.4 }, 0.12],
    ...step(4.45, 0.36, 'L', 0.26, 0.04), [4.5, 5.15, { ...REST, sm: 0.7 }] ]),
  // scrolling, not much... wait. WHAT?
  jerViews: act(3.8, { aR: 'screen', aL: 'top' }, { ...JER, afR: 40, elR: 60, fgR: 55 }, [
    [0.05, 0.38, { ikR: 1, epR: 10, np: 14, nw: -8, gx: -0.2, gy: -1, hr: -4, hx: 0.04, sr: 4, sm: 0.1, bl: 0.35, br: -0.1 }], [0.5, 0.58, { thR: 26 }], [0.58, 0.66, { thR: 0 }],
    [0.74, 0.9, { hz: -0.03, hp: 9, sp: 9, np: 10, ozR: -0.2, oyR: 0.12, bl: 0, br: 1, mo: 0.6, sm: 0.2, gy: -0.3 }, 0.15],
    // staggers back, hand on the head
    [1.16, 1.4, { hz: -0.04, hp: -5, sp: -13, np: -4, hx: 0, hr: 0, sr: 0, ozR: 0.05, oyR: 0.2, ikL: 1, afL: 110, abL: 50, elL: 110, epL: 30, fgL: 14, cu: 8, mo: 1, sm: 0.6 }, 0.1], ...step(1.14, 0.3, 'R', 0.27, -0.2), ...rep(1.55, 2, 0.12, { nw: 2 }, { nw: -16 }),
    // hops about with it
    [2.05, 2.2, { hy: -0.13, sp: 2, np: 2, ikL: 0, afL: 60, abL: 30, elL: 110, fgL: 100, sm: 1, nw: -4 }], [2.22, 2.38, { hy: 0.1, fy: 0.1, fp: 36, sp: -10, np: -8, afL: 150, abL: 24, elL: 40, cuL: 14 }], [2.4, 2.54, { hy: -0.12, fy: 0, fp: 0, afL: 70, elL: 110 }], [2.55, 2.7, { hy: 0.07, fy: 0.07, fp: 30, afL: 140, elL: 60 }], [2.71, 2.86, { hy: -0.08, fy: 0, fp: 0, afL: 60, elL: 100, mo: 0.4 }],
    ...step(3.1, 0.34, 'R', 0.23, -0.05), [3.05, 3.8, { ...REST, sm: 0.8 }] ]),
  // sniffs the jersey, twice, eyes shut: fresh. Brushes the shoulder off
  jerFresh: act(3.2, { aR: 'collar', aL: 'brush' }, { ...JER }, [
    [0.05, 0.4, { ikR: 1, afR: 50, elR: 110, epR: 20, fgR: 80, np: 12, nw: -8, nr: 4, sp: 3, sm: 0.2, br: 0.1 }], [0.42, 0.56, { oyR: 0.16, ozR: 0.1, np: 16, bl: 1, sp: -3, cu: 6, br: 0.5 }], [0.58, 0.68, { np: 11, cu: 3 }], [0.7, 0.86, { np: 15, cu: 9, sp: -7 }],
    // fresh
    [1.0, 1.24, { ikR: 0, oyR: 0, afR: 46, abR: 52, atR: -20, elR: 70, prR: -40, fgR: 12, np: -12, nw: 6, nr: -5, sp: -12, sw: -8, hr: -6, hx: 0.05, sr: 6, cu: 0, sm: 1, mo: 0.35, br: 0.6 }, 0.12], [1.5, 1.7, { bl: 0, mo: 0 }],
    [1.8, 2.05, { ikL: 1, afL: 80, abL: -20, elL: 100, fgL: 14, nw: -24, np: 6, sw: -2, sp: -4, afR: 10, abR: 16, atR: 0, elR: 34, prR: 26, bl: 0.35, cuR: 8 }], [2.07, 2.2, { oxL: 0.4, oyL: 0.14, cuR: 0 }], [2.22, 2.36, { oxL: 0, oyL: 0.04, cuR: 8 }], [2.38, 2.5, { oxL: 0.45, oyL: 0.18, cuR: 0 }],
    [2.52, 3.15, { ...REST, np: -4, sm: 0.7 }] ]),

  // ================================================================ Wealth
  // mirror up, left profile, right profile, perfect. Tips the glasses to it
  weaMirror: act(4.8, { aL: 'glass', aR: 'glasses' }, { ...WEA, afL: 30, elL: 60, fgL: 90 }, [
    [0.05, 0.45, { ikL: 1, epL: 14, hr: -5, hx: 0.05, sr: 6, hw: 8, sw: 4, sp: -4, nw: 24, np: 2, gx: 0.35, gy: -0.1, sm: 0.3, br: 0.2 }],
    [0.6, 0.88, { nw: 2, nr: 9, np: -8, gx: 0.9, br: 0.5 }, 0.1], [1.2, 1.5, { nw: 44, nr: -7, np: -5, gx: -0.2, br: 0.1, sm: 0.5 }, 0.1],
    // sets the glasses
    [1.62, 1.92, { nw: 26, nr: 0, np: 5, gx: 0.3, ikR: 1, afR: 80, abR: 14, elR: 126, epR: 16, fgR: 10 }], [1.94, 2.08, { oyR: 0.06, np: -4, br: 0.8, sm: 1 }],
    // too clean: hand off the face, a look to the camera
    [2.25, 2.5, { ikR: 0, oyR: 0, afR: 60, abR: 58, atR: -14, elR: 78, prR: 10, wfR: -16, fgR: 12, nw: 4, np: -7, nr: 6, gx: 0, gy: 0, sp: -9, sr: 9, hr: -8, hx: 0.07 }, 0.12],
    [3.1, 3.35, { nw: 26, nr: -4, np: -2, gx: 0.35, afR: 8, abR: 18, atR: 0, elR: 34, prR: 26, wfR: 0, fgR: 26, br: 0.5 }], [3.5, 3.62, { bl: 0.9 }], [3.64, 3.78, { bl: 0 }],
    [3.95, 4.7, { ...REST }] ]),
  // three cards for the photographer
  weaModel: act(4.6, { aL: 'glasses', aR: 'hip' }, { ...WEA, afR: 0, abR: 40, elR: 80 }, [
    // hand on the hip, away over the shoulder
    [0.05, 0.12, { hy: -0.05 }], [0.14, 0.5, { ikR: 1, epR: 26, hy: -0.02, hx: -0.07, hr: 9, hw: -16, sr: -12, sw: -10, sp: -6, nw: 30, nr: -7, np: -9, gx: 0.4, afL: 4, abL: 18, elL: 16, fgL: 16, sm: 0.1, br: 0.3, fpL: 24, fxL: 0.24, fzL: 0.14, ksL: 16 }, 0.1],
    // turned the other way, over the top of the glasses
    [1.36, 1.72, { ikR: 0, hw: 18, sw: 14, hx: 0.07, hr: -8, sr: 9, sp: -3, nw: 18, nr: 6, np: 10, gx: -0.3, gy: 0.7, ikL: 1, afL: 84, abL: 16, elL: 124, epL: 20, fgL: 10, oyL: -0.04, afR: -14, abR: 22, elR: 24, prR: 40, br: 0.8, sm: 0.4, fpL: 0, fpR: 26, ksL: 4, ksR: 16 }, 0.1],
    // low and long, one arm over the head
    ...step(2.52, 0.32, 'L', 0.4, 0.06, { ksL: 12 }), [2.52, 2.92, { ikL: 0, hy: -0.16, hx: 0.12, hr: 10, hw: -6, sr: -16, sw: -4, sp: -6, nr: 8, nw: -12, np: -6, gy: 0, afR: 168, abR: 26, elR: 112, prR: 30, wfR: 24, fgR: 12, cuR: 12, afL: -10, abL: 34, elL: 30, prL: 40, fgL: 14, fpR: 0, ksR: 4, br: 0.1, sm: 0.2, bl: 0.25 }, 0.08],
    ...step(3.72, 0.34, 'L', 0.2, -0.03, { ksL: 4 }), [3.76, 4.5, REST] ]),
  // pops the jersey, runs both hands down the outfit, holds it out
  weaDrip: act(3.4, { aL: 'collar', aR: 'collar' }, { ...WEA }, [
    [0.05, 0.34, { ik: 1, af: 50, el: 114, ep: 24, fg: 70, np: 8, gy: -0.3, sp: 2 }], [0.36, 0.48, { oz: 0.2, oy: 0.1, cu: 7, sp: -8, np: -6, gy: 0, br: 0.6 }], [0.5, 0.6, { oz: 0, oy: 0, cu: 0 }], [0.62, 0.74, { oz: 0.2, oy: 0.1, cu: 7, sp: -9, sm: 0.7 }],
    // top to toe
    [0.84, 1.14, { ik: 0, oz: 0, oy: 0, cu: 0, af: 34, ab: 20, at: 0, el: 40, pr: -30, fg: 8, np: 20, gy: -0.6, sp: 6, hp: 3, br: 0.3 }],
    [1.14, 1.34, { af: 22, ab: 44, el: 28, pr: -60, wf: -14, np: -10, gy: 0, nr: 6, sp: -11, hp: -3, hr: -6, hx: 0.06, sr: 7, sw: 8, sm: 1, br: 0.7 }, 0.15],
    [1.75, 2.05, { hr: 6, hx: -0.06, sr: -7, sw: -8, nr: -6, nw: 8 }], ...rep(2.2, 1, 0.14, { np: 0 }, { np: -9 }),
    [2.65, 3.35, { ...REST, sm: 0.6 }] ]),
  // makes it rain off the palm
  weaMoney: act(3.6, { aL: 'cash', aR: 'deal' }, { ...WEA }, [
    [0.05, 0.4, { ik: 1, af: 44, el: 90, ep: 20, fgL: 14, fgR: 20, np: 10, nw: 4, gy: -0.4, hr: -5, hx: 0.05, sr: 5, sp: -4, sm: 0.7 }],
    ...[0, 1, 2, 3, 4, 5].flatMap((k): Beat[] => { const t = 0.46 + k * 0.24; return [[t, t + 0.11, { ozR: 0.3, oxR: 0.75, oyR: 0.2, fgR: 4, hy: -0.03, nr: k % 2 ? 4 : -4 }], [t + 0.12, t + 0.23, { ozR: 0, oxR: 0, oyR: 0, fgR: 24, hy: -0.012 }]]; }),
    [0.7, 1.0, { np: -7, gy: 0, br: 0.6, sp: -10, nw: -6, sm: 1 }], [1.1, 1.5, { hr: 5, hx: -0.05, sr: -5 }],
    // all gone: dusts the hands and opens them
    [1.95, 2.2, { ik: 0, af: 30, ab: 46, at: -10, el: 68, pr: -80, fg: 8, cu: 9, hr: 0, hx: 0, sr: 0, nr: 8, nw: 0, np: -4, sp: -6, br: 0.9, bl: 0.3 }, 0.12],
    [2.8, 3.5, { ...REST, sm: 0.7 }] ]),
  // heel out, turns the shoe, flicks the dust off
  weaShoe: act(3.8, { aL: 'hip' }, { ...WEA, fz: [-0.03, 0.02] }, [
    ...step(0.1, 0.36, 'R', 0.24, 0.42), [0.1, 0.5, { ikL: 1, epL: 24, afL: 0, abL: 40, elL: 90, hy: -0.05, hx: 0.06, hz: -0.05, hr: -7, sr: 9, sw: -8, sp: 2, np: 18, nw: -12, nr: 6, gx: -0.2, gy: -0.5, afR: 24, abR: 30, elR: 24, prR: -30, fgR: 10 }], [0.44, 0.56, { fpR: -24 }],
    ...rep(0.72, 2, 0.17, { fwR: 34, nr: 9 }, { fwR: -6, nr: 3 }), [1.0, 1.2, { sm: 1, br: 0.6 }], [1.42, 1.54, { fpR: 0, fwR: 10 }],
    // there is a speck on it
    [1.44, 1.6, { np: 24, br: -0.3, sm: 0.1 }], [1.6, 1.98, { hy: -0.45, hz: -0.15, hx: 0.02, hp: 31, hr: 0, sr: -7, sp: 36, sw: 14, np: -4, afR: 76, abR: 20, atR: 20, elR: 6, prR: 40, wfR: 10, ksL: 14 }], ...rep(2.0, 3, 0.08, { abR: 30, wfR: -34 }, { abR: 16, wfR: 14 }),
    [2.5, 2.84, { hy: -0.02, hz: -0.03, hx: 0.05, hp: -2, hr: -6, sr: 7, sp: -9, sw: 0, np: -6, nw: 6, nr: 5, gx: 0, gy: 0, afR: 40, abR: 40, atR: 0, elR: 74, prR: -20, wfR: 0, br: 0.5, sm: 0.9, ksL: 4 }, 0.1],
    ...step(3.1, 0.36, 'R', 0.2, 0.08), [3.1, 3.75, { ikL: 0, hx: 0, hz: 0, hp: 0, hr: 0, sr: 0, sp: -2, sw: 0, np: 0, nw: 0, nr: 0, af: 6, ab: 14, el: 26, pr: 26, fg: 26, br: 0.1, sm: 0.5, hy: -0.015 }] ]),

  // ================================================================ Frednard
  // looks, taps it, nothing. Holds it up, deadpan
  freBattery: act(4.4, { aR: 'screen', aL: 'tap' }, { ...FRE, afR: 40, elR: 60, fgR: 55 }, [
    [0.05, 0.4, { ikR: 1, epR: 8, np: 12, nw: -8, gx: -0.2, gy: -1, bl: 0.22, hr: 4, hx: -0.04, sr: -4, sm: 0.4 }],
    // the screen goes black
    [0.76, 0.9, { np: 15, bl: 0, br: 0.9, sm: -0.2, mo: 0.25, sp: -2, hy: -0.005 }], [0.7, 1.02, { ikL: 1, afL: 50, elL: 90, epL: 10, fgL: 30 }], [1.05, 1.13, { ozL: 0.05, br: -0.3, bl: 0.2, mo: 0 }], [1.14, 1.23, { ozL: -0.1 }], [1.25, 1.33, { ozL: 0.05 }], [1.35, 1.5, { ozL: -0.14 }],
    [1.44, 1.5, { oxR: 0.1 }], ...rep(1.5, 2, 0.06, { oxR: -0.1 }, { oxR: 0.1 }), [1.74, 1.8, { oxR: 0 }],
    // slow look up. Shows it, shrugs
    [1.86, 2.18, { ik: 0, afR: 46, abR: -20, atR: -58, elR: 104, prR: 58, wfR: -18, wdR: -26, afL: 26, abL: 34, atL: -10, elL: 74, prL: -80, fgL: 10, cu: 10, sp: -5, hy: -0.02, np: -2, nw: 0, nr: 8, gx: 0, gy: 0, bl: 0.35, br: 0.8, sm: -0.4 }, 0.08],
    // the sigh, and a sad look back at it
    [2.7, 2.95, { cu: -5, sp: 5, hy: -0.045, np: 2, sm: -0.6 }], [3.0, 3.25, { nw: -26, np: 10, nr: -5, gx: -0.4, gy: -0.3, br: 0.5 }], [3.55, 4.35, { ...REST, sp: -6, sm: 0.3 }] ]),
  // reads the chart, buys, holds the breath: green
  freForex: act(5.4, { aL: 'screen', aR: 'tap' }, { ...FRE, afL: 40, elL: 60, fgL: 55 }, [
    [0.05, 0.4, { ikL: 1, epL: 8, np: 13, nw: 8, gx: 0.2, gy: -1, bl: 0.22, hr: -4, hx: 0.04, sr: 4, sp: 0, sm: 0.1, br: -0.3 }], [0.25, 0.52, { ikR: 1, afR: 50, elR: 90, epR: 10, fgR: 30 }],
    [0.6, 0.7, { ozR: 0.05 }], [0.71, 0.82, { ozR: -0.12 }], [0.86, 1.08, { oyR: 0.12, oxR: -0.06, gx: 0.45, nw: 12 }], [1.12, 1.2, { ozR: 0.05 }], [1.21, 1.32, { ozR: -0.12 }], [1.36, 1.56, { oyR: -0.1, oxR: 0.06, gx: 0, nw: 5, br: -0.6 }], [1.6, 1.7, { ozR: 0.05 }], [1.71, 1.9, { ozR: -0.2, oyR: 0 }],
    // wait for it
    [1.9, 2.3, { hz: 0.03, hp: 7, sp: 9, np: 10, nw: 8, oxR: 0.3, ozR: -0.3, fgR: 70, br: -0.8, bl: 0.35, cu: 7, hy: -0.06, ozL: -0.12 }],
    // yes. A small pump, all style
    [2.5, 2.68, { ikR: 0, hz: 0, hp: -4, sp: -13, np: -8, gx: 0, gy: 0, nw: 0, afR: 70, abR: 30, elR: 108, prR: 10, wfR: 10, fgR: 150, thR: 30, cu: 0, hy: 0, br: 0.8, bl: 0, mo: 0.7, sm: 1, ozL: 0.12 }, 0.12], [2.78, 2.94, { hy: -0.08, sp: 0, np: 2, afR: 12, abR: 24, elR: 118, mo: 0.3 }], [3.0, 3.2, { hy: -0.015, sp: -11, np: -7, nr: -5 }],
    // back to business: thumbs through it with one eyebrow up
    [3.5, 3.8, { np: 11, nw: 8, nr: 0, gx: 0.2, gy: -1, bl: 0.22, afR: 6, abR: 14, elR: 24, prR: 26, wfR: 0, fgR: 26, thR: 0, sm: 0.5, br: 0.6, hr: 4, hx: -0.04, sr: -4, sp: -7, ozL: 0, mo: 0 }], ...rep(3.95, 2, 0.09, { thL: 26 }, { thL: 0 }),
    [4.55, 5.3, { ...REST, sp: -6, sm: 0.5 }] ]),
  // all going so well. It's fine
  freCrash: act(5, { aL: 'screen', aR: 'collar' }, { ...FRE, afL: 40, elL: 60, fgL: 55 }, [
    [0.05, 0.4, { ikL: 1, epL: 8, np: 11, nw: 8, gx: 0.2, gy: -1, bl: 0.22, hr: -4, hx: 0.04, sr: 4, sm: 0.8, br: 0.4 }], [0.6, 0.68, { thL: 28 }], [0.69, 0.8, { thL: 0 }], [0.85, 1.1, { np: 5, nr: -5, sp: -9, sm: 1 }],
    // red
    [1.46, 1.62, { nr: 0, hp: 6, sp: 9, np: 12, ozL: -0.14, bl: 0, br: 1, mo: 0.7, sm: -0.4, cu: 8, hx: 0, hr: 0, sr: 0 }, 0.15], ...rep(1.75, 2, 0.1, { nw: 11 }, { nw: 4 }), [2.0, 2.2, { mo: 0.1, sp: 4, hp: 2, sm: -0.7 }],
    // big stiff smile, a finger in the collar
    [2.25, 2.55, { ikR: 1, afR: 52, elR: 118, epR: 26, fgR: 70, np: -5, nw: 0, gx: 0, gy: 0, bl: 0, sp: -7, hp: 0, cu: 4, sm: 1, br: 1, mo: 0.15, ozL: 0, oyL: -0.3 }], ...rep(2.7, 3, 0.15, { ozR: 0.14, nw: -9, nr: 5, np: -9 }, { ozR: 0, nw: 7, nr: -3, np: -5 }),
    [3.7, 3.85, { gx: 0.4, gy: -0.7 }], [3.95, 4.05, { gx: 0, gy: 0 }],
    [4.2, 4.95, { ...REST, sp: -6, sm: 0.4, br: 0.4 }] ]),
  // on speaker, held up to the mouth: sell! No. Buy!
  freCall: act(3.8, { aR: 'screen' }, { ...FRE, afR: 50, elR: 80, fgR: 55 }, [
    [0.02, 0.36, { ikR: 1, epR: 16, oxR: 0.3, oyR: 0.08, ozR: -0.05, np: 7, nr: -5, gx: -0.3, gy: -0.3, nw: -10, hw: -6, sw: -4, hx: 0.04, hr: -4, sr: 4, br: -0.2, sm: 0 }],
    // sell: chop it away
    [0.4, 0.62, { afL: 84, abL: 10, atL: 20, elL: 96, prL: 60, fgL: 8, hy: -0.03 }], [0.68, 0.84, { afL: 40, abL: 52, atL: -10, elL: 26, prL: 80, sw: 10, sp: 4, mo: 0.8, br: -0.7, np: 8 }, 0.12], [1.0, 1.1, { mo: 0.1 }],
    // no, no, no
    [1.12, 1.32, { afL: 72, abL: 18, elL: 100, prL: 80, fgL: 14, sw: -4, sp: -4, np: -3, br: 0.6, mo: 0.5 }], ...rep(1.34, 2, 0.1, { wdL: 28, nw: 4 }, { wdL: -26, nw: -14 }),
    // buy, BUY
    [1.76, 1.92, { wdL: 0, nw: -8, afL: 60, abL: 24, elL: 112, fgL: 150, thL: 30, hy: -0.08, sp: 4, mo: 0.2 }], [1.96, 2.1, { afL: 150, abL: 16, elL: 18, cuL: 12, hy: 0, sp: -9, sr: -5, mo: 0.9, br: 0.8, sm: 0.6, prL: 30, gx: 0, gy: 0.2, nw: 0 }, 0.1], [2.2, 2.34, { afL: 90, elL: 96, hy: -0.07 }], [2.36, 2.5, { afL: 156, elL: 10, hy: 0.01, fp: 16, mo: 1, sm: 0.8 }, 0.1],
    [2.8, 3.0, { fp: 0, mo: 0.1, afL: 20, abL: 30, elL: 60, prL: -60, fgL: 14, thL: 0, np: 4, cuL: 0 }], [3.08, 3.75, { ...REST, sp: -6, sm: 0.6 }] ]),
  // pops the collar, smooths it down, stands there and is seen
  freCollar: act(3.2, { aL: 'collar', aR: 'collar' }, { ...FRE }, [
    [0.05, 0.36, { ik: 1, af: 56, el: 118, ep: 20, fg: 60, np: 6, sp: -3, sm: 0.2, br: 0 }], [0.38, 0.5, { oy: 0.12, cu: 8, np: -7, sp: -11 }], [0.52, 0.62, { oy: 0, cu: 1, np: 0 }], [0.66, 0.8, { oy: 0.2, oz: 0.06, cu: 10, np: -11, sp: -13, sm: 0.7, br: 0.6 }],
    // down the lapels, sees to the cuff
    [0.92, 1.16, { oy: -0.5, oz: 0.02, cu: 0, fg: 34 }], [1.16, 1.46, { ik: 0, af: [41, 22], ab: [-8, 21], at: [69, 23], el: [49, 75], pr: [-47, -27], wf: [38, 32], fg: [60, 60], thR: 26, hw: 18, sw: 8, hx: 0.05, hr: -6, sr: 6, nw: -8, np: 5, nr: 4, gy: -0.4, sp: -8, sm: 0.3, br: 0.2 }],
    [1.5, 1.62, { atR: 12, abR: 27, wfL: 50 }], [1.64, 1.76, { atR: 23, abR: 21, wfL: 38 }],
    // sleeves out: arms down, chin up
    [1.84, 2.06, { af: [-6, 4], ab: [20, 18], at: 0, el: [18, 12], pr: 44, wf: -6, fg: 36, thR: 0, nw: -16, np: -10, gy: 0, sp: -14, hp: -3, cu: -4, sm: 0.6, br: 0.4 }, 0.15],
    [2.6, 3.15, { ...REST, sp: -6, sm: 0.5 }] ]),

  // ================================================================ Bright
  // one out of the packet, three bites, all gone
  briBiscuit: act(4.4, { aL: 'packet', aR: 'bite' }, { ...BRI, fg: [70, 50] }, [
    [0.02, 0.28, { ikL: 1, epL: 10, np: 16, nw: 4, gy: -0.5, br: 0.4, sm: 0.8, ikR: 1, epR: 26, oyR: -0.34, oxR: -0.34, ozR: 0.12 }], [0.3, 0.44, { oyL: 0.1, oyR: -0.5 }], [0.48, 0.64, { oyL: 0, oyR: -0.24, thR: 20 }],
    [0.66, 0.94, { ...OUT('R'), np: 2, nw: 0, gy: -0.2, sp: 1, mo: 0.2 }],
    ...[1.25, 1.75, 2.2].flatMap((t): Beat[] => [[t - 0.24, t - 0.06, { ...IN('R'), mo: 1, bl: 0.4 }], [t - 0.02, t + 0.08, { mo: 0.05, bl: 0.9, np: 6 }], [t + 0.08, t + 0.2, { ...OUT('R'), np: -3, bl: 0, sm: 0.7 }], [t + 0.1, t + 0.18, { mo: 0.2 }], [t + 0.18, t + 0.25, { mo: 0.05 }]]),
    // chews with the whole face
    [2.36, 2.64, { ikR: 0, afR: 30, abR: 20, atR: 0, elR: 70, prR: 30, thR: 0, fgR: 20, np: -6, sp: -5, hr: 4, sr: -4, nr: -7, sm: 1, bl: 1 }], ...rep(2.46, 6, 0.11, { mo: 0.2, nr: 7 }, { mo: 0.04, nr: -7 }), [3.0, 3.2, { bl: 0, br: 0.7, hr: 0, sr: 0 }],
    [3.8, 4.38, { ...REST, sm: 0.8 }] ]),
  // left, right, left, right
  briDouble: act(4.4, { aL: 'bite', aR: 'bite' }, { ...BRI, af: 20, el: 80, pr: 0, fg: 50, th: 20 }, [
    [0.02, 0.32, { af: 34, ab: 16, at: 0, el: 98, pr: 0, sm: 1, br: 0.7, gx: 0.6, gy: -0.5, nw: 10, np: 8 }], [0.3, 0.42, { gx: -0.6, nw: -10 }],
    ...[0, 1, 2, 3, 4].flatMap((k): Beat[] => { const s = k % 2 ? 'R' : 'L', d = k % 2 ? -1 : 1, t = 0.8 + k * 0.53; return [[t - 0.32, t - 0.05, { ['ik' + s]: 1, ['ep' + s]: 24, ...IN(s), nw: 9 * d, sw: -5 * d, np: 1, gx: 0.3 * d, gy: -0.2 }], [t - 0.2, t - 0.06, { mo: 1 }], [t - 0.02, t + 0.08, { mo: 0.05, np: 7, bl: 0.7, br: 0.2 }], [t + 0.09, t + 0.32, { ['ik' + s]: 0, bl: 0, br: 0.7 }], [t + 0.12, t + 0.2, { mo: 0.2 }], [t + 0.2, t + 0.28, { mo: 0.05 }]]; }),
    // empty hands. Shrug
    [3.2, 3.42, { nw: 0, sw: 0, gx: 0, gy: 0, af: 30, ab: 44, el: 74, pr: -80, fg: 6, th: 0, cu: 12, nr: 9, np: -3, br: 0.9, sm: 0.7 }, 0.12], ...rep(3.3, 2, 0.1, { mo: 0.18 }, { mo: 0.04 }),
    [3.85, 4.38, { ...REST, sm: 0.8 }] ]),
  // so kind. No!
  briOffer: act(4.4, { aL: 'tuck', aR: 'bite' }, { ...BRI, afR: 40, elR: 80, fgR: 50, thR: 20 }, [
    [0.05, 0.42, { afR: 66, abR: 34, elR: 26, prR: -30, hp: 5, sp: 5, sw: 12, sr: -4, hz: 0.03, np: -4, nr: -8, br: 0.9, sm: 1 }], [0.7, 0.9, { nr: 7, elR: 14 }], [1.1, 1.24, { nr: 0, br: 0.4, sm: 0.6, gx: -0.4 }],
    // changes sides fast
    [1.36, 1.5, { hz: 0.04, sp: 8, elR: 10 }], [1.52, 1.84, { hw: -28, sw: -12, nw: 14, hz: -0.03, hp: 0, sp: -4, sr: -4, np: 2, ikR: 1, epR: 24, ...OUT('R'), gx: 0.5, br: -0.2, sm: 0.9 }],
    ...[2, 2.5, 2.9].flatMap((t): Beat[] => [[t - 0.18, t - 0.06, { ...IN('R'), mo: 1 }], [t - 0.02, t + 0.07, { mo: 0.05, np: 6 }], [t + 0.07, t + 0.18, { ...OUT('R'), np: 0 }], [t + 0.1, t + 0.18, { mo: 0.2 }], [t + 0.18, t + 0.26, { mo: 0.05 }]]),
    // nope. Chews and looks over the shoulder
    [3.08, 3.42, { ikR: 0, afR: 12, abR: 24, elR: 50, prR: 26, fgR: 24, thR: 0, hw: -20, sw: -8, nw: 10, gx: 0, np: -8, sp: -8, br: 0.5, sm: 1 }], ...rep(3.2, 3, 0.1, { mo: 0.2 }, { mo: 0.04 }),
    [3.85, 4.38, { ...REST, sm: 0.7 }] ]),
  // snap: lights out. Arms crossed
  briCool: act(3.2, { aL: 'cross', aR: 'tuck' }, { ...BRI }, [
    [0.05, 0.4, { afR: 104, abR: 30, elR: 88, prR: 20, fgR: 70, thR: 34, cuR: 6, hr: 5, hx: -0.04, sr: -5, sp: -5, nw: -6, np: -4, br: 0.4, sm: 0.4 }], [0.52, 0.62, { afR: 98, elR: 98 }],
    [0.64, 0.72, { afR: 106, elR: 78, fgR: 96, thR: 0, wfR: 16, hy: -0.04, br: -0.4 }, 0.15],
    // done here
    [0.98, 1.34, { ik: 1, ep: 14, af: 45, ab: 0, el: 100, fg: 18, wfR: 0, cuR: 2, hr: 0, hx: 0, sr: 0, hy: -0.02, hp: -4, sp: -12, sw: 6, nw: -4, np: -11, sm: 0.6, br: -0.3 }], [1.6, 1.78, { np: 0 }], [1.8, 2.0, { np: -13, nr: 6, br: 0.4, sm: 0.9 }],
    [2.5, 3.15, { ...REST, sm: 0.6 }] ]),
};
