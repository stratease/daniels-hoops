// Personality pose clips, part B: Mommy, Grandma, Favour, Nathan, Robert. Timing (props, words, sounds) lives in src/data/poses.ts: keep both in step.
import { compile, type PoseKey } from './channels';

const STAND: PoseKey = { hy: -0.015, hx: 0, hz: 0, hp: 0, hr: 0, hw: 0, sp: -2, sr: 0, sw: 0, np: 0, nr: 0, nw: 0, fx: 0.2, fz: [0.05, -0.03], fy: 0, fp: 0, cu: 0, mo: 0, br: 0.1, bl: 0, sm: 0.5, af: 6, ab: 14, el: 26, pr: 26, fg: 26, wf: 0, wd: 0, th: 0, at: 0, ik: 0, ep: 0 };
type Keys = [number, PoseKey][];
/** Same move `n` times: what `f` returns for beat i, put at t0 + i * step. */
const beats = (n: number, t0: number, step: number, f: (i: number, s: 1 | -1) => Keys): Keys => Array.from({ length: n }, (_, i) => f(i, i % 2 ? -1 : 1).map(([t, p]): [number, PoseKey] => [t0 + i * step + t, p])).flat();
const BODY = new Set(['hx', 'hy', 'hz', 'hp', 'hr', 'hw', 'sp', 'sr', 'sw', 'np', 'nr', 'nw']);
/**
 * Pose to pose: nobody drifts from one pose to the next over a whole second. Between keys further apart than `d` seconds the first pose holds (creeping
 * a little, so it stays alive) and the move takes `d`; hips, spine and head take longer than the arms and start earlier.
 */
const held = (d: number, keys: Keys): Keys => {
  const ch = new Map<string, [number, number][]>(), put = (n: string, t: number, v: number) => { let l = ch.get(n); if (!l) ch.set(n, (l = [])); const e = l[l.length - 1]; if (e && e[0] === t) e[1] = v; else l.push([t, v]); };
  for (const [t, p] of keys) for (const k in p) { const v = (p as Record<string, number | [number | null, number | null]>)[k]; if (Array.isArray(v)) { if (v[0] !== null) put(k + 'L', t, v[0]); if (v[1] !== null) put(k + 'R', t, v[1]); } else if (BODY.has(k) || /^(lk|spin|sm|mo|br|bl|gx|gy)$|[LR]$/.test(k)) put(k, t, v); else { put(k + 'L', t, v); put(k + 'R', t, v); } }
  const out: Keys = []; for (const [n, l] of ch) l.forEach(([t, v], i) => { const b = i ? l[i - 1] : null, w = BODY.has(n) ? d * 1.5 : d; if (b && v !== b[1] && t - b[0] > w + 0.12) out.push([t - w, { [n]: b[1] + (v - b[1]) * 0.05 }]); out.push([t, { [n]: v }]); });
  return out.sort((a, b) => a[0] - b[0]);
};

// Mommy stands like a pageant winner: weight on the left leg, the right foot in front with a soft knee.
const QUEEN: PoseKey = { ...STAND, fx: [0.1, 0.08], fz: [-0.04, 0.2], fw: [10, 14], ks: [2, -6], fpR: 10, sp: -4, sm: 0.6, br: 0.15 };
const HIP: PoseKey = { hy: -0.03, hx: 0.085, hr: -12, hw: -8, sr: 14, sw: 8, sp: -8, hp: -2 };
// Grandma with the stick planted beside the right foot, hand on top of it.
const STICK: PoseKey = { afR: 16, abR: 17, elR: 34, prR: 62, fgR: 82, wfR: -14, thR: 10 };
const ELDER: PoseKey = { ...STAND, ...STICK, fx: 0.2, fz: [0.04, -0.02], hp: 1, sp: 2, np: 1, sm: 0.4 };
const KID: PoseKey = { ...STAND, fx: 0.26, fz: 0.02, ks: 8, sm: 0.8, br: 0.4 };
// Drinking: the body turns a little to its right so the bottle is seen from the side; the eyes stay on the family.
const SIDE_ON: PoseKey = { hw: -10, sw: -14, nw: -38, gx: 0.55 }, FRONT: PoseKey = { hw: 0, sw: 0, nw: 0, gx: 0 };
// A bottle held up high in the right hand: upright, label to the front.
const TOAST: PoseKey = { afR: 131, abR: 58, elR: 33, atR: 31, prR: 0, wfR: 0, wdR: -53 };
const BABY: PoseKey = { ...STAND, hy: -0.05, fx: 0.32, fz: 0, fw: 18, ks: 14, af: 20, ab: 38, el: 60, pr: 10, fg: 20, sm: 0.6, br: 0.3 };

export const POSES_B = {
  // ================================================================ Mommy
  // gathers the light, arms sweep up, the crown comes down, winner's pose: hand on the hip, the other presents
  momQueen: compile({ dur: 4.6, feet: 'plant', h: 0.12, aL: 'top', aR: 'hip', keys: held(0.42, [
    [0, { ...QUEEN, ox: 0, oy: 0 }],
    [0.36, { hy: -0.075, hp: 5, sp: 9, np: 15, bl: 1, sm: 0.4, af: 30, ab: 2, el: 58, at: 26, pr: 20, fg: 14, cu: -2 }],
    [0.66, { hp: 0, sp: -2, np: 2, af: 78, ab: 58, el: 34, at: 0, pr: -30, wf: -16, fg: 6 }],
    [0.98, { hy: 0.005, hp: -3, sp: -12, np: -15, bl: 0.9, br: 0.5, sm: 0.8, af: 148, ab: 38, el: 24, at: 10, pr: 10, wf: -22, cu: 9 }],
    // the crown
    [1.36, { hy: -0.03, sp: -8, np: 0, bl: 0.5, af: 152, ab: 34, el: 88, at: 62, wf: 12, fg: 44, cu: 6 }], [1.54, { hy: -0.05, sp: -5, np: 7, el: 100, bl: 1, ikR: 0, ikL: 0.2 }],
    // hip out, chin up, one touch of the crown
    [1.86, { ...HIP, np: -6, nr: -5, nw: 6, bl: 0, sm: 0.95, mo: 0.12, br: 0.3, ikR: 1, afR: -8, abR: 44, elR: 92, atR: 0, prR: 40, wfR: 0, fgR: 30, cu: 0, epR: 28, ikL: 0.8, oxL: 0.14, oyL: 0.02, afL: 150, abL: 40, elL: 100, epL: 34 }], [2.1, { oyL: 0, sr: 15.5, ikL: 0.8 }],
    // and the arm opens to the house
    [2.42, { ikL: 0, afL: 112, abL: 62, elL: 62, atL: -8, prL: -20, wfL: 22, fgL: 16, nw: 14, nr: -7 }], [2.76, { afL: 74, abL: 70, elL: 22, atL: 0, prL: -58, wfL: -20, fgL: 6, thL: 10, nw: 20, nr: -4, sr: 11, mo: 0.2 }],
    [3.2, { nw: -4, nr: -8, np: -7, sr: 14.5, hx: 0.092, afL: 70, elL: 28, bl: 0 }], [3.36, { bl: 1 }], [3.52, { bl: 0, br: 0.45 }], [3.85, { ikR: 1, sr: 15.5, sp: -9, nw: -7, afL: 68, abL: 66, elL: 30, wfL: -14, mo: 0.1 }],
    [4.6, { ...QUEEN, sm: 0.9, ikR: 0.2, epR: 0, ox: 0, oy: 0 }] ]) }),
  // clock it: hand by the face, thumb and fingertips tap, tap, tap
  momClock: compile({ dur: 3.2, feet: 'plant', h: 0.1, aL: 'hip', keys: held(0.32, [
    [0, { ...QUEEN }],
    [0.2, { hy: -0.05, hx: 0.01, sr: 3, np: 5, bl: 0.6, afR: 26, abR: 14, elR: 84, prR: 40, fgR: 20, ikL: 0.6, afL: -6, abL: 42, elL: 88, epL: 22 }],
    [0.44, { ...HIP, ikL: 1, np: -5, nr: -4, nw: -5, bl: 0.1, br: 0.5, sm: 0.3, afR: 48, abR: 20, elR: 132, atR: -20, prR: 88, wfR: -4, wdR: 6, fgR: 12, thR: 0, epL: 28 }],
    ...beats(3, 0.62, 0.24, i => [[-0.08, { fgR: 14, thR: 0, wfR: -6, elR: 134 }], [0, { fgR: 104, thR: 46, wfR: 16, elR: 128, np: 1, nr: -6 - i * 2, br: 0.25 }], [0.08, { fgR: 100, thR: 44, wfR: 12, np: -3 }]]),
    // the look that goes with it, and once more for the slow ones
    [1.42, { fgR: 96, thR: 42, wfR: 14, nr: -13, nw: -12, np: -4, br: 0.6, sm: 0.7, bl: 0.3, sr: 17, hx: 0.095 }],
    [1.98, { fgR: 14, thR: 0, wfR: -6, elR: 134 }], [2.06, { fgR: 104, thR: 46, wfR: 16, elR: 128, np: 1 }], [2.2, { np: -5, nr: -14, bl: 0.05, sm: 0.9 }], [2.6, { ikL: 1, fgR: 96, thR: 42, wfR: 14, elR: 130, sr: 15, afR: 47, abR: 20, atR: -20, prR: 88 }],
    [3.2, { ...QUEEN, sm: 0.8, ikL: 0.4, epL: 10 }] ]) }),
  // the pageant wave: elbow in, hand cupped, turning at the wrist, left side of the house first
  momWave: compile({ dur: 4.4, feet: 'plant', h: 0.12, aL: 'heart', keys: held(0.50, [
    [0, { ...QUEEN, gx: 0 }],
    [0.22, { hy: -0.05, sp: 2, np: 6, bl: 0.7, afR: 24, abR: 20, elR: 70 }],
    [0.55, { hy: -0.012, hx: 0.075, hr: -10, hw: 8, sr: 12, sw: 12, sp: -8, np: -5, nw: 10, nr: -4, bl: 0, sm: 0.95, mo: 0.12, br: 0.3, afR: 44, abR: 34, elR: 116, atR: -34, wfR: 8, fgR: 22, thR: 6, wdR: 0, afL: 4, abL: 22, elL: 30, wfL: -22, fgL: 12 }],
    ...beats(9, 0.62, 0.3, (_, s) => [[0, { prR: 62 + 34 * s, wdR: 7 * s }]]),
    [1.2, { hx: 0.08, sr: 13 }], [1.55, { hw: 8, sw: 12, nw: 12, hx: 0.075, np: -5 }],
    // thank you! hand on the heart, the other side of the house
    [1.95, { hx: 0.0, hr: 0, sr: 0, hw: 0, sw: 0, nw: 0, np: 4, bl: 0.5, ikL: 1, epL: 14, afL: 60, abL: 12, elL: 105, wfL: 0, mo: 0.2 }],
    [2.4, { hx: -0.045, hr: 8, sr: -10, hw: -10, sw: -14, nw: -14, nr: 7, np: -5, bl: 0, mo: 0.25 }], [3.0, { hx: -0.05, sr: -11, nw: -16, sm: 1, ikL: 1 }], [3.16, { bl: 0 }], [3.28, { bl: 1 }], [3.42, { bl: 0, np: 6, nr: 4, hw: -4, sw: -4 }],
    [3.6, { afR: 40, abR: 36, elR: 108, atR: -28, fgR: 20 }], [4.4, { ...QUEEN, sm: 0.9, gx: 0, ikL: 0.2, epL: 0 }] ]) }),
  // a kiss on the fingertips, sent off the open palm
  momKiss: compile({ dur: 3.4, feet: 'plant', h: 0.11, aR: 'bite', aL: 'hip', keys: held(0.36, [
    [0, { ...QUEEN, ox: 0, oz: 0 }],
    [0.45, { hy: -0.04, hx: 0.03, hr: -5, sr: 6, sp: -6, np: -2, ikR: 0.8, afR: 60, abR: 20, elR: 125, prR: 0, fgR: 20, epR: 10, ikL: 0.8, afL: -6, abL: 42, elL: 90, epL: 26, bl: 0.4, sm: 0.3 }],
    [0.74, { ikR: 1, ikL: 1, np: 5, nr: 5, bl: 1, sm: -0.1, mo: 0.12, br: 0.4 }], [0.92, { ikR: 1, np: 9, sm: -0.2, mo: 0.18, hy: -0.055 }],
    [1.02, { np: -2, mo: 0.35, bl: 0.7, ikR: 0.7 }],
    [1.26, { hy: -0.02, hx: 0.07, hz: 0.03, hr: -9, sr: 10, sw: 14, sp: 0, np: -7, nr: -5, nw: -6, ikR: 0, afR: 70, abR: 26, elR: 46, prR: -72, wfR: -26, fgR: 4, thR: 0, bl: 0, sm: 0.7, mo: 0.2, br: 0.4 }],
    [1.55, { afR: 74, abR: 36, elR: 24, prR: -66, wfR: -32, sm: 0.95, mo: 0.12, sr: 12 }], [2.05, { ...HIP, sw: 10, hz: 0.01, afR: 66, abR: 44, elR: 32, wfR: -22, nr: -8, np: -6, nw: -8 }], [2.2, { bl: 0 }], [2.32, { bl: 1 }], [2.46, { bl: 0 }],
    [2.6, { ikL: 1, afR: 40, abR: 40, elR: 46, prR: -20, fgR: 14, wfR: -10, sm: 1, mo: 0.1 }], [3.4, { ...QUEEN, sm: 0.9, ikL: 0.4, epL: 10, ox: 0, oz: 0 }] ]) }),
  // a full turn (the path in the table turns the body), arms overhead, stops on the mark under the crown
  momTwirl: compile({ dur: 4.2, feet: 'plant', h: 0.12, aL: 'hip', aR: 'top', keys: held(0.40, [
    [0, { ...QUEEN, ox: 0, oy: 0 }],
    [0.32, { hy: -0.08, sp: 4, sw: -16, np: 4, af: [44, 20], ab: [4, 44], el: [70, 40], at: [30, 0], pr: 20, fg: 14, fx: 0.12, fz: 0.02 }],
    [0.75, { hy: 0.02, hp: -2, sw: 8, sp: -8, np: -6, af: 148, ab: 24, el: 66, at: 46, pr: 0, wf: 8, fg: 10, cu: 9, sm: 0.9, bl: 0.2, br: 0.4, fx: 0.09, fz: 0 }],
    [1.4, { hy: 0.024, el: 60, sw: 0 }], [1.75, { hy: -0.02, af: [110, 140], ab: [60, 40], el: [40, 60], at: [0, 30], fx: [0.1, 0.08], fz: [-0.04, 0.2], sw: -4 }],
    // and flawless
    [2.02, { ...HIP, np: -8, nr: -6, nw: 6, sm: 0.95, mo: 0.12, bl: 0, br: 0.35, ikL: 1, epL: 28, af: [-8, 150], ab: [44, 44], el: [92, 100], prL: 40, wfL: 0, fgL: 30, ikR: 0.8, oxR: 0.14, epR: 34, cu: 0, fgR: 20 }],
    [2.45, { ikR: 0.8, sr: 16, hx: 0.092, nr: -9 }],
    [2.85, { ikR: 0, afR: 78, abR: 64, elR: 44, atR: 0, prR: -40, wfR: -18, fgR: 6, nw: -12, sr: 13.5 }], [3.0, { bl: 0 }], [3.12, { bl: 1 }], [3.26, { bl: 0 }], [3.45, { ikL: 1, afR: 60, abR: 56, elR: 40, nw: -8, sr: 15, mo: 0.1 }],
    [4.2, { ...QUEEN, ikL: 0.3, epL: 0, sm: 0.9, ox: 0, oy: 0 }] ]) }),
  // hair over the shoulder, then the eyebrow: because I said so
  momHair: compile({ dur: 3.6, feet: 'plant', h: 0.11, aR: 'ear', aL: 'hip', keys: held(0.34, [
    [0, { ...QUEEN, ox: 0, oy: 0, oz: 0, gx: 0 }],
    [0.4, { ...HIP, ikR: 0.9, oyR: -0.35, oxR: 0.1, ozR: 0.12, afR: 60, abR: 40, elR: 125, epR: 30, fgR: 14, ikL: 1, afL: -8, abL: 44, elL: 90, epL: 26, np: 7, nw: -12, nr: 9, bl: 0.6, sm: 0.4 }],
    [0.62, { np: 9, nw: -20, nr: 11, ikR: 1, oxR: 0.12 }],
    [0.86, { np: -9, nw: 22, nr: -9, ikR: 0, afR: 70, abR: 78, elR: 62, atR: -40, prR: 50, wfR: -30, fgR: 6, bl: 0.8, sm: 0.8, sr: 11, epR: 0 }],
    [1.12, { np: -5, nw: 10, nr: -5, afR: 40, abR: 58, elR: 40, atR: -10, prR: 40, wfR: -10, bl: 0 }],
    // the look
    [1.5, { np: 3, nw: -3, nr: -9, br: 0.9, sm: 0.1, sr: 15.5, hx: 0.092, afR: 46, abR: 24, elR: 96, atR: -10, prR: -40, wfR: -24, fgR: 12 }], [1.75, { np: -3, wfR: -34, elR: 88 }], [2.0, { np: 4, wfR: -16, elR: 96 }], [2.3, { np: 0, nr: -11, br: 1, sm: 0.35 }], [2.7, { ikL: 1, sm: 0.9, br: 0.4, np: -4, nr: -6, afR: 34, abR: 26, elR: 74 }],
    [3.6, { ...QUEEN, sm: 0.8, ikL: 0.4, epL: 10, ox: 0, oy: 0, oz: 0, gx: 0 }] ]) }),

  // ================================================================ Grandma
  // thump! scolds with the free hand, thump! and then cannot keep a straight face
  graMbakara: compile({ dur: 3.8, feet: 'plant', h: 0.12, aL: 'belly', keys: held(0.34, [
    [0, { ...ELDER }],
    [0.17, { hy: -0.005, sp: -6, np: -7, br: 0.7, afR: 29, elR: 47, abR: 19, cuR: 5 }], [0.31, { hy: -0.05, hp: 5, sp: 13, np: 2, br: -0.7, sm: 0, afR: 18, elR: 34, abR: 17, cuR: 0, mo: 0.1 }],
    [0.62, { hy: -0.02, hx: -0.02, hr: 3, sr: -3, hp: 2, sp: 6, afL: 58, abL: 24, elL: 92, prL: 76, wdL: 0, fgL: 14, np: -4 }],
    ...beats(4, 0.78, 0.23, (i, s) => [[0, { afL: 70, elL: 66, wfL: 14, np: 5, nr: 4 * s, nw: -6 * s, mo: 0.75, br: -0.5, hy: -0.03 }], [0.115, { afL: 60, elL: 92, wfL: -16, np: -5, mo: 0.25, br: 0.3, hy: -0.018 }]]),
    [1.5, { afR: 18, elR: 34 }], [1.76, { afR: 29, elR: 47, abR: 19, cuR: 5, sp: -4, np: -7, nr: 0, nw: 0, afL: 34, abL: 24, elL: 80, wfL: 0, prL: 40 }], [1.9, { hy: -0.05, hp: 5, sp: 13, np: 5, afR: 18, elR: 34, abR: 17, cuR: 0, mo: 0.3, br: -0.6, ikL: 0.3 }],
    // laughs from the belly
    [2.2, { hy: -0.02, hp: -2, sp: -9, np: -14, ikL: 1, fgL: 20, epL: 14, sm: 1, mo: 1, bl: 0.9, br: 0.6, hx: 0, hr: 0, sr: 0 }],
    ...beats(4, 2.32, 0.2, (i, s) => [[0, { cu: [7, 4], sp: -5 + i, np: -9 + i * 2, hy: -0.035 }], [0.1, { cu: 0, sp: -9 + i, np: -13 + i * 2.5, hy: -0.02, sr: 2.5 * s }]]),
    [3.2, { ikL: 0.9, mo: 0.4, bl: 0.2, np: 0, nr: -6, sr: 3, sp: -1, br: 0.3 }], [3.8, { ...ELDER, sm: 0.9, ikL: 0.1, epL: 0 }] ]) }),
  // a slow walk there and back: legs and the free arm belong to the walk
  graStroll: compile({ dur: 6.4, feet: 'gait', h: 0.14, keys: held(0.45, [
    [0, { afR: 16, abR: 17, elR: 34, prR: 62, fgR: 82, wfR: -14, thR: 10, np: 2, nr: 0, nw: 0, sp: 2, sm: 0.4, br: 0.1, mo: 0, bl: 0 }],
    [0.7, { sp: 6, np: 5, afR: 26, nw: -12 }], [1.2, { afR: 12 }], [1.6, { afR: 27 }], [2.05, { afR: 12, np: 3 }], [1.75, { nw: -14 }], [2.2, { nw: -36, sm: 0.8, br: 0.5, nr: -5, mo: 0.4 }], [2.45, { afR: 24, mo: 0.15, np: 6 }], [2.7, { mo: 0.5, np: -2, nr: 6, sp: 2 }], [2.75, { nw: -30 }], [3.0, { nw: 0, mo: 0.1, np: 5, afR: 14, nr: 0, sm: 0.9 }],
    [3.5, { nw: 34, afR: 26, sp: 6, np: 4 }], [3.95, { afR: 12 }], [4.3, { afR: 27, nr: 4 }], [4.8, { nw: 30, afR: 12, nr: -3 }], [5.3, { afR: 20, sp: 3, nr: 0 }], [5.8, { nw: 0 }], [5.9, { afR: 16, sp: -2, np: -5, sm: 1, br: 0.4 }], [6.4, { np: 0, sp: 1, sm: 0.7, br: 0.1, afR: 16 }] ]) }),
  // on the way back: I am coming! Arms, head and face only
  graWalk: compile({ dur: 5, feet: 'gait', h: 0.14, aL: 'hipBack', keys: held(0.45, [
    [0, { abR: 17, elR: 34, prR: 62, fgR: 82, wfR: -14, thR: 10, afL: 8, abL: 16, elL: 30, prL: 26, wfL: 0, fgL: 24, atL: 0, ikL: 0, epL: 0, np: 2, nr: 0, nw: 0, sm: 0.4, br: 0.1, mo: 0, bl: 0 }],
    [0.42, { afL: 62, abL: 34, elL: 96, atL: -24, prL: 60, wfL: -10, fgL: 10, np: -5, br: 0.5, sm: 0.8, mo: 0.6 }],
    ...beats(4, 0.6, 0.32, (_, s) => [[0, { wfL: 26, elL: 84, mo: 0.6, nr: 4 * s }], [0.16, { wfL: -18, elL: 98, mo: 0.2 }]]),
    [2.0, { afL: 30, abL: 34, elL: 70, atL: 0, prL: 40, wfL: 0, nr: 0, np: 4 }], [2.5, { ikL: 1, afL: -20, abL: 34, elL: 80, epL: 10, fgL: 20, np: 7, br: -0.2, sm: 0.2, mo: 0.15 }],
    [2.9, { nw: 8, np: 5 }], [3.2, { nw: -8 }], [3.5, { nw: 6, sm: 0.6 }], [3.9, { nw: 0, np: 0, br: 0.4, sm: 0.9, ikL: 1 }], [5, { afL: 8, abL: 16, elL: 30, prL: 26, ikL: 0, epL: 0, np: 2, br: 0.1, sm: 0.5, mo: 0 }] ]) }),
  // the stick picks out the pupil: I taught you that!
  graPoint: compile({ dur: 3.8, feet: 'plant', h: 0.12, aL: 'heart', keys: held(0.34, [
    [0, { ...ELDER }],
    [0.3, { hy: -0.08, hp: 6, sp: 9, sw: -16, np: 0, afR: -6, abR: 26, elR: 60, br: -0.3 }],
    [0.58, { hy: -0.03, hx: -0.03, hp: 3, sp: -2, sw: 16, hr: 3, sr: -3, np: -6, fzR: 0.16, fxR: 0.24, afR: 84, abR: 30, elR: 12, prR: 70, wfR: -26, fgR: 96, br: -0.4, sm: 0.4, mo: 0.2 }], [0.74, { afR: 78, elR: 16, wfR: -20 }],
    [1.04, { ikL: 1, afL: 60, abL: 14, elL: 100, epL: 16, afR: 80, elR: 26, np: 2, mo: 0.7, br: 0.2 }], [1.2, { afR: 86, elR: 8, np: -5, mo: 0.2 }], [1.42, { afR: 78, elR: 28, np: 3, mo: 0.7 }], [1.58, { afR: 86, elR: 8, np: -6, mo: 0.2, sm: 0.6 }], [1.8, { afR: 80, elR: 24, mo: 0.6, np: 1 }], [1.96, { afR: 86, elR: 9, np: -7, mo: 0.1 }],
    [2.3, { ikL: 1, sm: 0.9, br: 0.5, np: -10, sp: -6, nr: 5, afR: 82 }],
    [2.62, { hy: -0.06, hp: 4, sp: 5, sw: 0, np: 3, afR: 18, abR: 17, elR: 34, prR: 62, wfR: -14, fgR: 82, fzR: 0.02, fxR: 0.2 }], [2.9, { hy: -0.02, hx: 0.02, hp: 0, hr: -3, sr: 4, sp: -4, np: -7, nr: -5, ikL: 1, sm: 1 }], [3.3, { np: -5, sp: -5, ikL: 0.9 }],
    [3.8, { ...ELDER, sm: 0.8, ikL: 0, epL: 0 }] ]) }),
  // both hands on the stick, looks them over one by one: hmm!
  graLean: compile({ dur: 4.4, feet: 'plant', h: 0.13, aL: 'caneTop', aR: 'caneTop', keys: held(0.40, [
    [0, { ...ELDER, gx: 0, gy: 0, oy: 0, oz: 0 }],
    [0.4, { ik: 0.9, afR: 34, abR: -4, elR: 60, afL: 34, abL: -2, elL: 62, prL: 70, fgL: 60, ep: 8, hy: -0.04 }], [0.62, { ik: 1, oyL: 0.1, hy: -0.055, hp: 9, sp: 9, hz: 0.02, np: -4, cu: 5 }],
    [0.95, { hx: 0.03, hr: -3, nw: 24, nr: 4, np: -2, br: -0.3, gx: 0.4, sm: 0 }], [1.3, { nw: 24, np: 2 }], [1.42, { np: -11, br: 0.8, sm: -0.2, cu: 8 }], [1.62, { np: 4, nw: 6, bl: 0.9, gx: 0, cu: 3 }],
    [1.86, { nw: 12, bl: 1 }], [2.1, { nw: -12 }], [2.34, { nw: 8 }], [2.6, { nw: -14, bl: 0.1, np: 0 }], [2.85, { hx: -0.03, hr: 3, nw: -24, nr: -5, gx: -0.4, br: 0.5, sm: 0.3 }], [3.15, { nw: -22, sm: 0.7 }],
    [3.45, { nw: 0, nr: 5, gx: 0, np: -4, sm: 1, br: 0.4, mo: 0.3, cu: 7, hx: 0, hr: 0 }], [3.6, { cu: 2, mo: 0.15 }], [3.74, { cu: 7, mo: 0.3 }], [3.88, { cu: 2, ik: 0.9, mo: 0.1 }],
    [4.4, { ...ELDER, sm: 0.8, ik: 0, ep: 0, gx: 0, gy: 0, oy: 0, oz: 0 }] ]) }),
  // off comes the slipper: one look, one feint, and a slap in the palm
  graSlipper: compile({ dur: 3.8, feet: 'plant', h: 0.12, keys: held(0.34, [
    [0, { ...STAND, sm: 0.3 }],
    [0.3, { hy: -0.1, hx: 0.05, hp: 15, hr: 5, sp: 20, sr: -14, sw: -10, np: -8, fyR: 0.36, fzR: -0.26, fpR: 40, afR: -14, abR: 6, elR: 16, prR: 10, fgR: 60, afL: 24, abL: 40, elL: 40, br: -0.4, sm: 0 }],
    [0.55, { hy: -0.05, hx: 0.02, hp: 5, sp: 4, sr: 0, fyR: 0.05, fzR: -0.12, fpR: 10, afR: 40, abR: 56, elR: 50, fgR: 84 }],
    [0.84, { hy: -0.05, hx: -0.02, hr: 0, hp: 2, sp: -6, sr: 4, sw: -20, np: -2, fyR: 0, fzR: -0.14, fpR: 0, fxR: 0.24, fzL: 0.14, afR: 128, abR: 42, elR: 74, prR: 20, wfR: -12, afL: 80, abL: 14, elL: 14, prL: 84, fgL: 20, br: -1, mo: 0.2 }],
    ...beats(4, 1.0, 0.2, (_, s) => [[0, { elR: 88, wfR: -26, mo: 0.6, np: 2, nr: 3 * s }], [0.1, { elR: 64, wfR: 10, mo: 0.2, np: -3 }]]),
    // the feint
    [1.98, { elR: 104, afR: 140, sp: -9, sw: -26, hy: -0.03, hz: -0.02, wfR: -30, br: -1 }], [2.14, { hz: 0.05, hy: -0.1, hp: 9, sp: 13, sw: 10, np: -8, afR: 96, abR: 44, elR: 24, wfR: 14, afL: 40, elL: 60, mo: 0.8 }], [2.36, { afR: 92, elR: 30, sp: 11, mo: 0.4, br: -0.8 }],
    [2.62, { hz: 0, hy: -0.03, hp: 0, sp: -4, sw: 0, np: -4, afL: 18, abL: 6, elL: 78, atL: 44, prL: -84, fgL: 10, afR: 20, abR: 20, elR: 108, atR: 6, prR: 84, wfR: -10, br: 0.3, sm: 0.6, mo: 0 }],
    ...beats(3, 2.76, 0.24, i => [[0, { elR: 82, wfR: 4, np: 3, elL: 74 }], [0.12, { elR: 108, wfR: -12, np: -5, elL: 79, nr: -5 - i }]]),
    [3.8, { ...STAND, sm: 0.8 }] ]) }),

  // ================================================================ Favour
  // hi! hiii! small quick waves next to a very big smile
  favWave: compile({ dur: 3.6, feet: 'plant', h: 0.1, keys: held(0.34, [
    [0, { ...STAND, fx: 0.16, fz: 0.02, sm: 0.8 }],
    [0.2, { hy: -0.09, sp: 5, np: 5, afR: 20, abR: 20, elR: 70, bl: 0.4 }],
    [0.46, { hy: 0.005, hx: 0.025, hr: -5, sr: 7, sp: -6, np: -5, nr: 8, afR: 36, abR: 38, elR: 128, atR: -40, prR: 56, wfR: 0, fgR: 6, cu: [5, 9], sm: 1, mo: 0.45, br: 0.7, bl: 0, fp: 16, afL: 0, abL: 24, elL: 10, prL: 0, wfL: -52, fgL: 4 }], [0.6, { fp: 0, hy: -0.025 }],
    ...beats(10, 0.52, 0.16, (_, s) => [[0, { wdR: 24 * s, atR: -40 - 9 * s, elR: 126 + 4 * s }]]),
    [0.95, { nr: 10, hy: -0.01 }], [1.3, { nr: -7, hx: -0.02, hr: 4, sr: -6, hy: -0.03, mo: 0.6 }], [1.75, { nr: -9, hy: -0.01 }], [2.05, { nr: 5, hx: 0.01, hr: -2, sr: 3 }],
    // wiggles the fingers, shoulders up to the ears
    [2.2, { wdR: 0, atR: -36, elR: 126, cu: 14, nr: 10, bl: 0.75, mo: 0.25, np: 2, abL: 26, wfL: -56 }], ...beats(3, 2.28, 0.2, () => [[0, { fgR: 62 }], [0.1, { fgR: 8 }]]), [2.85, { cu: 8, bl: 0, nr: 8, afR: 32, abR: 34, mo: 0.2 }],
    [3.6, { ...STAND, fx: 0.16, fz: 0.02, sm: 1 }] ]) }),
  // who, me? looks round for the culprit, then the palms go up
  favWho: compile({ dur: 3.8, feet: 'plant', h: 0.1, aR: 'heart', keys: held(0.34, [
    [0, { ...STAND, fx: 0.16, fz: 0.02, gx: 0, gy: 0 }],
    [0.3, { nw: 34, np: -2, hx: 0.02, sw: 8, br: 0.7, sm: 0.2, gx: 0.5 }], [0.5, { nw: 36 }], [0.76, { nw: -34, sw: -8, hx: -0.02, gx: -0.5 }], [0.88, { nw: -34, afR: 20, elR: 50 }],
    [1.12, { nw: 0, gx: 0, sw: 0, hx: 0, hz: -0.02, sp: -8, np: -3, hy: -0.03, ikR: 1, afR: 60, abR: 14, elR: 110, fgR: 14, epR: 16, br: 1, mo: 0.6, sm: 0.1 }], [1.32, { np: 5, ikR: 1 }], [1.5, { np: -3 }], [1.66, { np: 4, ikR: 0.95, mo: 0.4 }],
    // innocent
    [2.0, { hy: -0.05, hz: 0, sp: -3, np: -2, nr: 14, sr: -4, hr: 3, ikR: 0, af: 26, ab: 40, el: 84, at: -30, pr: -74, wf: -30, fg: 6, cu: 17, br: 0.9, sm: 0.7, mo: 0.1, epR: 0 }], [2.24, { hy: -0.03, cu: 14, bl: 0 }], [2.34, { bl: 1 }], [2.46, { bl: 0 }], [2.56, { bl: 1 }], [2.7, { bl: 0, sm: 1, nr: 12, cu: 15 }],
    [3.05, { af: 22, ab: 34, el: 70, cu: 8, nr: 10, hy: -0.02 }], [3.8, { ...STAND, fx: 0.16, fz: 0.02, sm: 0.9, gx: 0, gy: 0 }] ]) }),
  // a heart made with two hands, and still winning
  favHeart: compile({ dur: 3.8, feet: 'plant', h: 0.1, aL: 'heartHands', aR: 'heartHands', keys: held(0.34, [
    [0, { ...STAND, fx: 0.16, fz: 0.02, oy: 0, oz: 0, ox: 0 }],
    [0.34, { hy: -0.1, sp: 8, np: 6, af: 40, ab: 16, el: 110, pr: 20, fg: 40, bl: 0.5, ik: 0.6 }],
    [0.66, { hy: 0.0, sp: -7, np: -6, ik: 1, ep: 40, fg: 46, th: 0, oy: 0.12, oz: 0.05, cu: 7, sm: 1, mo: 0.4, br: 0.7, bl: 0, fp: 14 }], [0.82, { fp: 0, hy: -0.03, oz: 0.24 }],
    [1.15, { nr: 11, sr: 5, hx: 0.025, hr: -4, oz: 0.16 }], [1.55, { nr: -11, sr: -5, hx: -0.025, hr: 4, oz: 0.2 }], [1.95, { nr: 9, sr: 4, hx: 0.02, hr: -3, ik: 1, oz: 0.12, oy: 0.1 }],
    // still winning
    [2.3, { ik: 0, hy: -0.08, nr: 0, sr: 0, hx: 0, hr: 0, sp: 6, np: 4, af: 22, ab: 20, el: 100, pr: 10, fg: 96, ep: 0, cu: 0, mo: 0.1, br: -0.2 }], [2.5, { hy: 0.0, sp: -8, np: -9, afR: 90, abR: 40, elR: 116, afL: -4, abL: 34, elL: 80, mo: 0.5, br: 0.4, nr: -6 }], [2.7, { hy: -0.03, afR: 82, elR: 122 }], [3.05, { afR: 80, elR: 118, nr: -8, mo: 0.2 }],
    [3.8, { ...STAND, fx: 0.16, fz: 0.02, sm: 0.9, oy: 0, oz: 0, ox: 0 }] ]) }),
  // giggles behind a hand, one toe drawing circles
  favShy: compile({ dur: 3.6, feet: 'plant', h: 0.12, aR: 'bite', aL: 'hipBack', keys: held(0.34, [
    [0, { ...STAND, fx: 0.15, fz: 0.02, ks: 4, oy: 0, oz: 0, ox: 0, gx: 0, gy: 0 }],
    [0.45, { hy: -0.035, hx: 0.035, hr: -5, hw: 14, sw: 6, sr: 5, np: 6, nr: 8, nw: -8, fxR: 0.12, fzR: 0.13, fpR: 34, ksR: -16, ikL: 1, afL: -16, abL: 26, elL: 70, ikR: 0.7, afR: 60, abR: 10, elR: 125, fgR: 12, epR: 6, oxR: -0.19, ozR: 0.06, oyR: 0.02, bl: 0.4, sm: 1, br: 0.5 }],
    [0.75, { ikR: 1, np: 9, cu: 9, bl: 0.9, mo: 0.3 }],
    ...beats(5, 0.86, 0.17, (i) => [[0, { cu: 13, sp: 3 }], [0.085, { cu: 7, sp: 0 }]]),
    [1.1, { hw: -8, sw: -6, fxR: 0.16, nr: 4 }], [1.6, { hw: 12, sw: 6, fxR: 0.1, nr: 9 }], [1.85, { bl: 0.2, gx: 0.5, np: 4, mo: 0.15 }], [2.1, { hw: -8, sw: -5, fxR: 0.17, gx: -0.4, bl: 0 }], [2.4, { ikR: 1, gx: 0, cu: 8 }], [2.6, { hw: 8, sw: 4, fxR: 0.12, np: -3, nr: 10, ikL: 1 }],
    [2.85, { ikR: 0, afR: 40, abR: 16, elR: 90, cu: 4 }], [3.6, { ...STAND, fx: 0.15, fz: 0.02, ks: 4, sm: 1, ikL: 0.1, epR: 0, oy: 0, oz: 0, ox: 0, gx: 0, gy: 0 }] ]) }),
  // a curtsy with the hem of the shirt, hands folded under the chin
  favCurtsy: compile({ dur: 3.4, feet: 'plant', h: 0.11, aL: 'chin', aR: 'chin', keys: held(0.34, [
    [0, { ...STAND, fx: 0.15, fz: 0.02, ks: 4, oz: 0, oy: 0 }],
    [0.4, { hy: 0.0, sp: -6, np: -6, af: 2, ab: 26, el: 34, at: 8, pr: 10, wf: 16, fg: 74, th: 20, sm: 0.8, br: 0.5, fxR: 0.1, fzR: -0.1, fpR: 20 }],
    [0.95, { hy: -0.21, hp: 6, sp: 9, np: 13, bl: 0.9, ab: 31, el: 34, wf: 26, fxR: -0.04, fzR: -0.34, fpR: 44, ks: [12, 20], fzL: 0.08 }], [1.3, { hy: -0.215, np: 15, nr: 6, bl: 0.8 }],
    [1.75, { hy: -0.03, hp: 0, sp: -5, np: -5, nr: 0, bl: 0, ab: 26, sm: 1, mo: 0.4, br: 0.7, fxR: 0.14, fzR: -0.05, fpR: 10, wf: 10 }],
    [2.1, { hy: -0.015, ik: 1, oy: -0.13, oz: 0.05, af: 60, ab: 10, el: 130, at: 0, pr: 0, wf: 0, fg: 50, th: 0, cu: 9, nr: 11, np: 2, hx: 0.02, sr: 4, fxR: 0.15, fzR: 0.02, fpR: 0, ks: 4 }], [2.5, { nr: -10, hx: -0.02, sr: -4, mo: 0.2, ik: 1 }], [2.8, { nr: -6, ik: 0.9 }],
    [3.4, { ...STAND, fx: 0.15, fz: 0.02, ks: 4, sm: 1, oz: 0, oy: 0 }] ]) }),

  // ================================================================ Nathan
  // seven letters, seven bounces, a finger in the air for each, and ta-da on G
  natAbc: compile({ dur: 4.6, feet: 'plant', h: 0.1, keys: held(0.34, [
    [0, { ...KID }], [0.22, { hy: -0.1, np: 4, afR: 60, abR: 26, elR: 100, prR: 60, fgR: 60, br: 0.8, afL: 14, abL: 30, elL: 70 }],
    ...beats(6, 0.42, 0.43, (i, s) => [
      [0, { hy: -0.12, hx: 0.05 * s, hr: 6 * s, sr: -9 * s, sw: 8 * s, np: 3, nr: 11 * s, mo: [0.7, 0.4, 0.45, 0.4, 0.45, 0.8][i], sm: i === 5 ? 0.4 : 1, afR: 86, abR: 52 - i * 9, elR: 74, wfR: 24, prR: 70, fgR: 40, afL: 26, elL: 84, abL: 34, fy: 0 }],
      [0.2, { hy: 0.01, hx: 0, hr: 0, sr: 0, sw: 0, np: -7, nr: 0, mo: 0.15, afR: 112, elR: 62, wfR: -14, afL: 12, elL: 60, br: 0.6, [s > 0 ? 'fyR' : 'fyL']: 0.06 }], [0.36, { fy: 0 }] ]),
    [2.82, { hy: -0.2, hp: 6, sp: 10, np: 6, af: 40, ab: 20, el: 116, fg: 90, wfR: 0, mo: 0.1 }],
    [3.02, { hy: 0.08, hp: -3, sp: -10, np: -13, fy: 0.08, fp: 40, af: 128, ab: 52, el: 26, pr: 40, fg: 4, wf: -16, mo: 1, sm: 1, br: 1, cu: 8 }], [3.2, { hy: -0.12, fy: 0, fp: 0, af: 118, el: 36 }], [3.42, { hy: -0.03, af: 122, el: 30, sr: 5, nr: 6 }], [3.8, { mo: 0.7, sr: -4, nr: -5, af: 114, ab: 54, el: 36, bl: 0 }],
    [4.6, { ...KID, sm: 1 }] ]) }),
  // both hands on the bottle, three gulps, higher every time. Aaah!
  natChoco: compile({ dur: 4.4, feet: 'plant', h: 0.1, aL: 'drink', aR: 'drink', keys: held(0.34, [
    [0, { ...KID, gx: 0 }],
    [0.2, { afR: 50, abR: 10, elR: 100, prR: 0, fgR: 70, afL: 46, abL: 14, elL: 100, prL: 0, fgL: 30, np: 4, mo: 0.4, br: 0.9 }],
    [0.52, { ...SIDE_ON, ik: 1, fg: 62, ep: 26, mo: 0, np: -4, sm: -0.4, bl: 0.3, sp: -4, ozL: 0.13, oyL: 0.06 }],
    [0.8, { np: -10, cu: 5, sp: -6 }], [0.98, { np: -8, cu: 1 }], [1.3, { np: -17, cu: 6, sp: -9, bl: 0.8, hy: -0.04 }], [1.48, { np: -14, cu: 1 }], [1.8, { np: -24, cu: 7, sp: -12, bl: 1, hy: -0.02, fp: 12 }], [2.04, { ...SIDE_ON, np: -20, ik: 1, cu: 2 }],
    // out it comes
    [2.28, { ...FRONT, hy: -0.16, hp: 4, sp: 6, np: 2, ik: 0, fp: 0, af: [40, 44], ab: [30, 30], el: [100, 96], fg: [90, 76], pr: [10, 0], ep: 0, mo: 0.8, sm: 0.6, bl: 0, br: 1, cu: 0 }],
    [2.52, { hy: 0.08, hp: -3, sp: -9, np: -12, fy: 0.09, fp: 40, ...TOAST, afL: 100, abL: 60, elL: 96, mo: 1, sm: 1, cu: 8 }], [2.7, { hy: -0.14, fy: 0, fp: 0, elR: 46, afL: 88 }], [2.94, { hy: -0.02, elR: 32, sr: 6, nr: 7, afL: 100 }], [3.22, { hy: -0.08, elR: 44, sr: -4, nr: -6, mo: 0.7 }], [3.5, { hy: -0.03, ...TOAST, elR: 36, sr: 3, nr: 4, afL: 80 }],
    [4.4, { ...KID, sm: 1, gx: 0 }] ]) }),
  // glued to the cartoon, cracks up, turns the tablet round so everybody can see: again! again! And back to it
  natTablet: compile({ dur: 6.6, feet: 'plant', h: 0.12, aL: 'tabletFlat', aR: 'tabletFlat', keys: held(0.34, [
    [0, { ...KID, lk: 1, gx: 0, gy: 0, oy: 0, oz: 0 }],
    [0.4, { ik: 1, lk: 0.1, np: 11, gy: -0.7, af: 40, ab: 16, el: 92, pr: 0, fg: 44, ep: 16, mo: 0.6, sm: 0.7, br: 1, sp: 3, hy: -0.05 }],
    ...beats(5, 0.75, 0.5, (_, s) => [[0, { hy: -0.12, hx: 0.04 * s, hr: 5 * s, sr: -6 * s, nr: 6 * s, np: 12, gx: 0.25 * s, oy: 0 }], [0.25, { hy: -0.02, hx: 0, np: 9, oy: 0.03 }]]),
    [1.9, { mo: 0.6 }], [2.6, { mo: 0.35, br: 1 }], [2.95, { mo: 0.8 }],
    // that bit!
    [3.2, { hy: -0.15, sp: 8, np: 15, gx: 0, nr: 0, sr: 0, hr: 0, hx: 0, sm: 1, mo: 0.4, bl: 0.3, oy: 0 }], [3.38, { hy: 0.02, sp: -8, np: -5, mo: 1, bl: 0.9, fp: 16, cu: 8 }], [3.54, { hy: -0.1, fp: 0, sp: -2, np: 4, cu: 2, bl: 0, ik: 1, lk: 0.3, gy: -0.4, thL: 0 }],
    // look! The tablet swings round on the left hand: edge on, then the screen to the front, the other hand points at it
    [3.75, { ikL: 0, ikR: 0, afL: 44, abL: 6, elL: 66, atL: 0, prL: 0, wdL: 0, fgL: 12, afR: 40, abR: 10, elR: 80, atR: 0, prR: 30, fgR: 40, ep: 0, hy: -0.12 }],
    [3.98, { afL: 45, abL: -13, elL: 109, atL: -58, prL: 58, wdL: -27, fgL: 6, thL: 40, hy: 0, hr: -4, sr: -7, sw: 4, nr: -7, nw: 5, np: -5, sp: -5, lk: 1, gy: 0, mo: 0.9, sm: 1, br: 1, afR: 46, abR: -6, elR: 58, atR: 34, prR: 50, fgR: 46, wfR: 0 }],
    ...beats(4, 4.16, 0.3, (_, s) => [[0, { hy: -0.1, elR: 42, wfR: 12, mo: 0.45, nr: -7 + 3 * s }], [0.15, { hy: -0.01, elR: 62, wfR: -10, mo: 0.95 }]]),
    [5.46, { afL: 45, abL: -13, elL: 109, atL: -58, prL: 58, wdL: -27, fgL: 6, thL: 40, ikL: 0, ikR: 0, elR: 56, hy: -0.03, mo: 0.6, hr: -4, sr: -7, sw: 4, nr: -7, nw: 5, np: -5, sp: -5, lk: 1, gy: 0 }],
    // and back to it
    [5.7, { afL: 44, abL: 6, elL: 66, atL: 0, prL: 0, wdL: 0, fgL: 12, thL: 0, afR: 40, abR: 10, elR: 80, atR: 0, prR: 30, wfR: 0, ikL: 0, ikR: 0, hy: -0.08 }], [5.94, { ik: 1, ep: 16, fg: 40, lk: 0.1, np: 11, gy: -0.7, nr: 5, nw: 0, sw: 0, hr: 0, sr: 0, sp: 3, mo: 0.6, hy: -0.03 }], [6.2, { ik: 0.95, nr: -3, hy: -0.06 }],
    [6.6, { ...KID, lk: 1, gx: 0, gy: 0, oy: 0, oz: 0 }] ]) }),
  // a sip, a song with the bottle as the microphone, MILK!
  natMix: compile({ dur: 5, feet: 'plant', h: 0.1, aR: 'drink', keys: held(0.34, [
    [0, { ...KID, oy: 0, oz: 0, gx: 0 }],
    [0.2, { afR: 50, abR: 10, elR: 100, prR: 0, fgR: 70, mo: 0.3 }], [0.44, { ...SIDE_ON, ikR: 1, fgR: 62, epR: 24, np: -6, sm: -0.4, mo: 0, bl: 0.4, abL: 30, afL: 10, elL: 50 }], [0.62, { np: -13, cu: 5 }], [0.82, { np: -9, cu: 0 }], [1.12, { np: -18, cu: 6, bl: 0.9 }], [1.3, { ...SIDE_ON, np: -14, cu: 0, oz: 0 }],
    [1.54, { hw: -4, sw: -8, nw: -16, gx: 0.2, ikR: 1, ozR: 0.24, oyR: -0.24, np: 0, bl: 0, hy: -0.08, br: 0.9, mo: 0.3, sm: 0.9 }],
    ...beats(4, 1.74, 0.29, (i, s) => [[0, { hy: -0.13, hx: 0.045 * s, hr: 6 * s, sr: -8 * s, nr: 10 * s, np: 2, mo: [0.6, 0.8, 0.5, 0.7][i], afL: 96, abL: 50, elL: 70, wfL: 20, prL: 60, fgL: 20 }], [0.145, { hy: -0.01, hx: 0, hr: 0, sr: 0, nr: 0, np: -6, mo: 0.2, afL: 118, elL: 50, wfL: -14 }]]),
    [2.84, { ...FRONT, hy: -0.17, hp: 5, sp: 8, np: 5, ikR: 0.3, afR: 60, abR: 24, elR: 110, fgR: 80, afL: 40, abL: 30, elL: 110, fgL: 90, mo: 0.2 }],
    [3.02, { hy: 0.07, hp: -3, sp: -10, np: -13, fy: 0.08, fp: 40, ikR: 0, ...TOAST, afL: 132, abL: 48, elL: 40, wfL: 0, mo: 1, sm: 1, br: 1, cu: 8 }], [3.2, { hy: -0.13, fy: 0, fp: 0, elR: 46 }], [3.42, { hy: -0.03, elR: 34, sr: 5, nr: 6 }], [3.62, { ...FRONT, ...TOAST, ozR: 0.1, oyR: 0, mo: 0.7, sr: 0, nr: 0 }],
    // and one more sip
    [3.95, { ...SIDE_ON, ikR: 1, ozR: 0, afR: 60, abR: 14, elR: 110, atR: 0, wdR: 0, afL: 16, abL: 32, elL: 60, cu: 0, np: -8, sm: -0.4, mo: 0, bl: 0.7, sp: -5 }], [4.2, { np: -16, cu: 5, ikR: 1 }], [4.4, { ...SIDE_ON, np: -8, cu: 0, ikR: 0.8 }],
    [5, { ...KID, sm: 1, oy: 0, oz: 0, gx: 0 }] ]) }),

  // ================================================================ Robert
  // both hands, both eyes on the milk
  robMilk: compile({ dur: 4.6, feet: 'plant', h: 0.1, aL: 'drink', aR: 'drink', keys: held(0.34, [
    [0, { ...BABY, gx: 0 }],
    [0.18, { af: 56, ab: 30, el: 80, pr: 0, fg: [20, 66], mo: 0.7, br: 0.9, hy: -0.02 }],
    [0.46, { ...SIDE_ON, ik: 1, fg: 60, ep: 30, mo: 0.12, sm: 0.1, np: -6, ozL: 0.13, oyL: 0.06, bl: 0.2, hy: -0.08 }],
    ...beats(4, 0.72, 0.5, (i, s) => [[0, { hy: -0.13, hx: 0.075 * s, hr: 8 * s, sr: -5 * s, np: -9 - i * 3, cu: 5, bl: 0.4 + i * 0.2, mo: 0.12 }], [0.25, { hy: -0.05, hx: 0, hr: 0, sr: 0, np: -6 - i * 3, cu: 0, mo: 0.2 }]]),
    [2.62, { ...SIDE_ON, ik: 1, np: -15, bl: 1 }],
    // pop! mmmm
    [2.88, { ...FRONT, ik: 0, hy: -0.15, sp: 4, np: 2, af: [24, 30], ab: [40, 46], el: [80, 70], fg: [16, 70], ep: 0, mo: 0.6, sm: 0.5, bl: 0, br: 1 }],
    [3.1, { hy: -0.05, sp: -8, np: -10, sm: 1, mo: 0.15, bl: 0.9, afL: 30, abL: 16, elL: 92, atL: 40 }], [3.35, { hx: 0.05, hr: 6, sr: -5, nr: 10, elL: 84 }], [3.55, { elL: 94 }], [3.75, { hx: -0.05, hr: -6, sr: 5, nr: -10, elL: 84, mo: 0.3 }], [3.95, { elL: 92, bl: 0.6 }], [4.15, { hx: 0.02, hr: 2, sr: -2, nr: 3, bl: 0 }],
    [4.6, { ...BABY, sm: 1, gx: 0 }] ]) }),
  // gulp, gulp... wait... BUUURP! ...was that me? Best one yet
  robBurp: compile({ dur: 4.6, feet: 'plant', h: 0.1, aL: 'drink', aR: 'drink', keys: held(0.34, [
    [0, { ...BABY, gx: 0, gy: 0 }],
    [0.16, { af: 56, ab: 30, el: 80, pr: 0, fg: [20, 66], mo: 0.6, br: 0.8 }], [0.4, { ...SIDE_ON, ik: 1, fg: 60, ep: 30, mo: 0.12, sm: 0.1, np: -8, ozL: 0.13, oyL: 0.06, bl: 0.4 }], [0.6, { np: -14, cu: 5, hy: -0.09 }], [0.8, { np: -9, cu: 0, hy: -0.05 }], [1.0, { np: -17, cu: 6, hy: -0.1, bl: 0.8 }], [1.16, { ...SIDE_ON, np: -10, ik: 1, cu: 0 }],
    // something is coming
    [1.38, { ...FRONT, ik: 0, af: [30, 26], ab: [18, 40], el: [92, 64], atL: 36, fg: [20, 70], ep: 0, np: 3, hy: -0.06, bl: 0, br: 0.5, sm: -0.1, mo: 0, gy: -0.3 }], [1.62, { hy: -0.09, sp: 2, np: 5, br: 0.9, cu: 3, gx: 0.3 }], [1.8, { hy: -0.19, hp: 8, sp: 12, np: 9, cu: 9, br: 1, sm: -0.2, gx: 0, gy: 0, bl: 0.4 }],
    [1.93, { hy: 0.05, hp: -5, sp: -12, np: -17, fy: 0.045, fp: 24, cu: 4, mo: 1, sm: 0.2, bl: 0.8, br: 0.6, af: [70, 60], ab: [78, 78], el: [30, 34], atL: 0, fgL: 4 }], [2.05, { hy: -0.12, fy: 0, fp: 0, sp: -8, np: -12, sr: 5 }], [2.14, { sr: -5, np: -16 }], [2.23, { sr: 4, np: -12 }], [2.32, { sr: -3, np: -15, mo: 0.95 }], [2.42, { sr: 0, np: -8, hy: -0.06 }],
    // who did that?
    [2.62, { np: 2, mo: 0.35, bl: 0, br: 1, sm: 0, af: 40, ab: 60, el: 60 }], [2.8, { nw: 18, gx: 0.6 }], [2.98, { nw: -4, gx: 0, mo: 0.2 }],
    // me!
    ...beats(4, 3.14, 0.22, (_, s) => [[0, { hy: -0.15, hx: 0.04 * s, hr: 5 * s, sr: -5 * s, nr: 8 * s, np: 2, sm: 1, mo: 0.6, bl: 0.7, cu: 9, af: 60, ab: 50, el: 100, fgL: 70 }], [0.11, { hy: -0.05, hx: 0, hr: 0, sr: 0, np: -8, mo: 0.9, cu: 2, el: 84 }]]),
    [4.05, { nr: 0, mo: 0.4, bl: 0, np: -4 }], [4.6, { ...BABY, sm: 1, gx: 0, gy: 0 }] ]) }),
  // the empty bottle is a rattle. More!
  robShake: compile({ dur: 3.8, feet: 'plant', h: 0.1, keys: held(0.34, [
    [0, { ...BABY }], [0.24, { hy: -0.14, sp: 6, np: 4, afR: 50, abR: 46, elR: 100, fgR: 76, br: -0.3, sm: 0.2 }],
    ...beats(9, 0.44, 0.22, (i, s) => [[0, { afR: 126, abR: 56, elR: 26, wfR: 14, hy: -0.03, np: -9, mo: 0.9, afL: 60, elL: 70 }], [0.11, { afR: 104, elR: 78, wfR: -18, hy: -0.12, hx: 0.05 * s, hr: 7 * s, sr: -6 * s, nr: 8 * s, np: -2, mo: 0.4, afL: 86, abL: 50, elL: 40, [s > 0 ? 'fyR' : 'fyL']: 0.06 }], [0.2, { fy: 0 }]]),
    [0.7, { br: -0.7, sm: 0.4 }], [1.8, { br: -0.6 }],
    // please?
    [2.6, { hy: -0.07, hx: 0, hr: 0, sr: 0, nr: 9, np: -6, sp: 4, af: [80, 66], ab: 22, el: [24, 40], pr: [-30, 0], wfR: 0, fgL: 10, br: 0.9, sm: 0.8, mo: 0.4 }], [2.76, { fgL: 74 }], [2.92, { fgL: 10 }], [3.08, { fgL: 74, nr: 7 }], [3.24, { fgL: 14, sm: 1 }],
    [3.8, { ...BABY, sm: 0.8 }] ]) }),
  // asleep on two feet, a jolt, and the fists go up
  robNap: compile({ dur: 4.4, feet: 'plant', h: 0.14, keys: held(0.34, [
    [0, { ...BABY, lk: 1, sm: 0.1, bl: 0.6 }],
    [0.35, { lk: 0.2, bl: 1, np: 16, nr: 10, sp: 8, sr: 4, hy: -0.08, af: 8, ab: 22, el: 24, fg: 34, br: 0, mo: 0.1, cu: -6, hx: 0.03 }], [0.85, { np: 22, nr: 14, sr: 8, sp: 12, hx: 0.05, hr: 4, mo: 0.25, hy: -0.1 }], [1.3, { np: 27, nr: 4, sr: -2, sp: 17, hp: 6, hx: 0, hr: 0, mo: 0.1, hy: -0.13 }], [1.57, { af: 10, ab: 20, el: 22, fg: 34, bl: 1, cu: -5, br: 0, mo: 0.15, lk: 0.2, nr: 4, sr: -2, np: 30, sp: 21, hp: 9, hz: 0.03, hy: -0.15 }],
    [1.7, { hy: 0.05, hp: -4, hz: 0, sp: -9, np: -10, nr: 0, sr: 0, lk: 1, bl: 0, br: 1, sm: 0, mo: 0.5, fy: 0.05, fp: 26, af: 60, ab: 74, el: 40, fg: 6, cu: 8 }], [1.86, { hy: -0.13, fy: 0, fp: 0, sp: -2, np: 0, af: 44 }], [2.02, { nw: 16, hy: -0.06 }], [2.18, { nw: -14 }],
    // nap time is over
    [2.36, { nw: 0, hy: -0.18, hp: 6, sp: 9, np: 8, af: 40, ab: 40, el: 110, fg: 100, br: -0.8, sm: 0.1, mo: 0.1, cu: 0 }], [2.58, { hy: -0.03, hp: -3, sp: -10, np: -9, af: 92, ab: 72, el: 108, cu: 6, br: -0.9, mo: 0.6, sm: 0.5 }], [2.74, { hy: -0.08, el: 118 }], [2.95, { hy: -0.05, el: 104, sr: 5 }], [3.2, { el: 118, sr: -4, mo: 0.3 }], [3.45, { el: 106, sr: 3, sm: 0.9, br: -0.5 }], [3.7, { el: 114, br: 0 }],
    [4.4, { ...BABY, sm: 1, lk: 1 }] ]) }),
};
