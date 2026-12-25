// Dunks. Key times follow sim/ballPaths.ts: gather, take-off (~0.2 s), cock, slam (key), hang, drop. Right-handed.
// The poses are built for silhouettes that read from across the court: long lines in flight, a hard fold at the slam.
import { compile } from './channels';

const GATHER = { hy: -0.16, hp: 13, sp: 14, sr: 0, sw: 0, hw: 0, hr: 0, hz: 0, hx: 0, np: -16, nr: 0, nw: 0, fx: 0.18, fy: 0, ks: 8, wf: 0, cu: 0, mo: 0, br: -0.2, sm: 0 };

export const DUNK = {
  dunkOne: compile({ dur: 1.15, key: 0.56, feet: 'plant', h: 0.04, hang: 1, keys: [
    [0, { ...GATHER, hy: -0.12, fz: [0.18, -0.2], fp: 0, af: [36, 34], ab: [22, 16], el: [84, 94], pr: [20, 30], fg: 24, tf: [4, 34], kn: [14, 56], ts: 4, tt: 6, an: 34, bxL: 0.95, byL: 0, bzL: -0.1, bxR: 0.6, byR: -0.1, bzR: -0.5 }],
    [0.14, { hy: -0.22, hp: 16, sp: 16, np: -22, af: [10, 24], ab: [34, 18], fp: [14, 0], tf: [0, 60], kn: [10, 90] }],
    // off the left foot, right knee punches up, chest opens
    [0.3, { hy: 0, hp: 2, sp: -6, sw: -12, np: -14, fp: 56, af: [100, 98], ab: [30, 26], el: [38, 96], pr: [30, 30], cu: [8, 10], tf: [-16, 96], kn: [22, 108], an: [50, 24], bxR: 0.2, byR: -0.9, bzR: -0.2, mo: 0.3 }],
    // cocked high: a bow from the trailing toe to the ball
    [0.44, { hp: -9, sp: -21, sw: -14, sr: 7, np: -4, af: [72, 176], ab: [74, 10], el: [18, 26], pr: [50, 30], cu: [2, 26], tf: [-34, 82], kn: [70, 104], ts: [8, 8], an: [44, 30], byR: -0.75, bzR: 0.35, br: -0.6 }],
    // slam: everything folds around the rim
    [0.56, { hp: 14, sp: 24, sw: 12, sr: 2, np: -20, af: [18, 150], ab: [70, 2], el: [30, 8], pr: [30, 60], wfR: 34, cu: [-2, 24], tf: [26, 44], kn: [84, 92], an: 34, bxR: 0.1, byR: 0.9, bzR: -0.7, mo: 1, br: -0.7, sm: 0.4 }],
    // hang: legs swing through, then back, looking down at the floor
    [0.7, { hp: -14, sp: -4, sw: 6, sr: 6, np: 6, af: [40, 178], ab: [62, 4], el: [70, 6], cu: [6, 32], tf: [58, 52], kn: [44, 60], an: 30, sm: 1, mo: 0.8 }],
    [0.84, { hp: 9, sp: 2, sw: -4, sr: 4, np: 14, af: [64, 176], ab: [54, 6], el: [96, 8], tf: [-12, -4], kn: [40, 30], an: 46, mo: 0.5, wfR: 10 }],
    [0.97, { hp: -2, sp: 4, sr: 0, sw: 0, np: 10, af: [50, 130], ab: [48, 26], el: [60, 30], cu: [2, 10], tf: [16, 10], kn: [22, 20], an: 30, fx: 0.24, fz: [0.05, -0.05], fp: 0 }],
    [1.15, { hy: -0.1, hp: 9, sp: 11, np: 0, af: [26, 30], ab: [38, 38], el: [50, 46], cu: 0, tf: 12, kn: 18, an: 16, mo: 0.3, br: -0.3, sm: 1 }] ] }),

  dunkTwo: compile({ dur: 1.2, key: 0.58, feet: 'plant', h: 0.04, hang: 2, keys: [
    [0, { ...GATHER, hy: -0.13, fz: [0.06, -0.08], fp: 0, af: 34, ab: 20, el: 90, pr: 24, fg: 24, tf: 24, kn: 46, ts: 8, tt: 8, an: 34, bx: 0.95, by: -0.1, bz: -0.2 }],
    // two-foot load, deep
    [0.15, { hy: -0.32, hp: 26, sp: 22, np: -32, af: 14, ab: 26, el: 64, ks: 16 }],
    [0.31, { hy: 0, hp: 4, sp: -4, np: -14, fp: 58, af: 118, ab: 18, el: 66, cu: 10, tf: 20, kn: 44, an: 52, by: -0.4, mo: 0.3 }],
    // frog tuck under a long back arch
    [0.46, { hp: -10, sp: -24, np: 4, af: 178, ab: 10, el: 26, cu: 28, tf: [36, 28], kn: [116, 108], ts: 22, tt: 16, an: 30, bx: 0.8, by: -0.35, bz: 0.35, br: -0.6 }],
    [0.58, { hp: 16, sp: 28, np: -24, af: 146, ab: 6, el: 8, wf: 36, cu: 24, tf: [62, 54], kn: [92, 86], ts: 20, an: 30, bx: 0.75, by: 0.7, bz: -0.6, mo: 1, br: -0.8, sm: 0.4 }],
    // pull-up on the rim, knees high, then swing
    [0.72, { hp: -20, sp: 0, np: 4, af: 172, ab: 8, el: 24, cu: 30, tf: 84, kn: 74, ts: 26, sm: 1, mo: 0.9, wf: 10 }],
    [0.88, { hp: 13, sp: -4, np: 14, af: 180, ab: 8, el: 6, tf: [-16, -10], kn: [36, 30], ts: 14, an: 48, mo: 0.5 }],
    [1.02, { hp: -2, sp: 5, np: 10, af: 126, ab: 28, el: 28, cu: 10, tf: 14, kn: 22, ts: 10, an: 28, fx: 0.28, fz: [0.04, -0.04], fp: 0 }],
    [1.2, { hy: -0.13, hp: 11, sp: 12, np: 0, af: 24, ab: 44, el: 44, cu: 0, tf: 12, kn: 20, an: 16, mo: 0.3, br: -0.3, wf: 0 }] ] }),

  // ball behind the head, off hand pointing at the rim
  tomahawk: compile({ dur: 1.25, key: 0.64, feet: 'plant', h: 0.04, hang: 1, keys: [
    [0, { ...GATHER, hy: -0.12, fz: [0.2, -0.22], fp: 0, af: [36, 34], ab: [22, 16], el: [84, 94], pr: [20, 30], fg: 22, tf: [4, 34], kn: [14, 56], ts: 4, tt: 6, an: 34, bxL: 0.95, byL: 0, bzL: -0.1, bxR: 0.6, byR: -0.1, bzR: -0.5 }],
    [0.15, { hy: -0.24, hp: 17, sp: 17, np: -24, fp: [14, 0], tf: [0, 60], kn: [10, 92] }],
    [0.32, { hy: 0, hp: -2, sp: -8, sw: -16, np: -12, fp: 56, af: [112, 118], ab: [20, 28], el: [20, 88], pr: [30, 10], cu: [10, 12], tf: [-20, 100], kn: [24, 112], an: [50, 20], bxR: 0.3, byR: -0.8, bzR: 0.1, mo: 0.2 }],
    // full bow
    [0.46, { hp: -16, sp: -32, sw: -20, sr: 6, np: 6, af: [128, 172], ab: [14, 26], el: [6, 92], pr: [40, 0], fgL: 6, cu: [14, 20], tf: [-44, 88], kn: [92, 116], ts: 8, an: [40, 26], bxR: 0.2, byR: -0.25, bzR: 0.95, br: -0.7 }],
    // the axe falls: elbow leads, then the forearm
    [0.55, { hp: -4, sp: -8, sw: -6, af: [70, 164], ab: [36, 14], el: [20, 50], bxR: 0.15, byR: 0.55, bzR: 0.6 }],
    [0.64, { hp: 20, sp: 34, sw: 16, sr: 0, np: -26, af: [10, 144], ab: [58, 0], el: [40, 6], wfR: 44, cu: [-2, 24], tf: [40, 46], kn: [78, 88], an: 34, bxR: 0.1, byR: 0.9, bzR: -0.7, mo: 1, br: -0.9, sm: 0.4 }],
    [0.78, { hp: -18, sp: -2, sw: 6, np: 6, af: [66, 178], ab: [58, 4], el: [88, 6], cu: [6, 32], tf: [66, 54], kn: [50, 66], sm: 1, mo: 0.9 }],
    [0.93, { hp: 12, sp: 0, sw: -6, np: 14, af: [96, 176], ab: [40, 6], el: [108, 8], tf: [-18, -8], kn: [44, 32], an: 46, mo: 0.6, wfR: 10 }],
    [1.07, { hp: -2, sp: 5, sw: 0, np: 10, af: [50, 128], ab: [46, 26], el: [60, 30], cu: [2, 10], tf: [16, 10], kn: 22, an: 28, fx: 0.25, fz: [0.05, -0.05], fp: 0 }],
    [1.25, { hy: -0.11, hp: 10, sp: 12, np: 0, af: [26, 30], ab: 38, el: [50, 46], cu: 0, tf: 12, kn: 18, an: 16, mo: 0.3, br: -0.3 }] ] }),

  // straight arm draws a full circle; the free arm and legs balance the wheel
  windmill: compile({ dur: 1.35, key: 0.74, feet: 'plant', h: 0.04, hang: 1, keys: [
    [0, { ...GATHER, hy: -0.12, fz: [0.2, -0.22], fp: 0, af: [36, 34], ab: [22, 16], el: [84, 94], pr: [20, 30], fg: 22, tf: [4, 34], kn: [14, 56], ts: 4, tt: 6, an: 34, bxL: 0.95, byL: 0, bzL: -0.1, bxR: 0.7, byR: -0.1, bzR: -0.4 }],
    [0.16, { hy: -0.22, hp: 14, sp: 16, sw: 8, np: -22, fp: [14, 0], tf: [0, 58], kn: [10, 88], afR: 34, elR: 60 }],
    [0.29, { hy: 0, hp: 4, sp: 8, sw: 4, sr: -6, np: -16, fp: 56, af: [84, 26], ab: [36, 16], el: [26, 8], pr: [30, 30], cu: [8, 0], tf: [-14, 88], kn: [26, 106], an: [50, 24], bxR: 0.75, byR: -0.5, bzR: 0.45, mo: 0.2 }],
    [0.41, { hp: 2, sp: 2, sw: -24, sr: -10, hw: -8, np: -14, nw: 16, af: [118, -36], ab: [44, 24], el: [14, 6], tf: [-6, 92], kn: [72, 118], ts: 10, bxR: 0.75, byR: -0.45, bzR: -0.5 }],
    [0.52, { hp: -10, sp: -20, sw: -34, sr: 0, hw: -10, np: 0, nw: 22, af: [106, -110], ab: [66, 34], el: [10, 14], cu: [4, 14], tf: [10, 76], kn: [104, 118], ts: 14, bxR: 0.6, byR: 0.2, bzR: -0.75, br: -0.6, mo: 0.5 }],
    [0.63, { hp: -12, sp: -26, sw: -10, sr: 8, hw: 0, np: 0, nw: 4, af: [60, -182], ab: [76, 10], el: [20, 12], cu: [0, 28], tf: [30, 48], kn: [110, 108], bxR: 0.2, byR: 0.35, bzR: -0.9 }],
    [0.74, { hp: 18, sp: 32, sw: 14, sr: 2, np: -26, nw: 0, af: [4, -212], ab: [66, 2], el: [40, 6], wfR: 40, cu: [-2, 24], tf: [44, 48], kn: [84, 90], an: 34, bxR: 0.1, byR: 0.9, bzR: -0.7, mo: 1, br: -0.9, sm: 0.4 }],
    [0.89, { hp: -19, sp: -3, sw: 8, np: 6, af: [70, -182], ab: [66, 4], el: [80, 6], cu: [6, 32], tf: [70, 58], kn: [46, 62], sm: 1, mo: 0.9 }],
    [1.04, { hp: 12, sp: 0, sw: -6, np: 14, af: [110, -184], ab: [56, 6], el: [96, 8], tf: [-18, -8], kn: [44, 32], an: 46, mo: 0.6, wfR: 10 }],
    [1.17, { hp: -2, sp: 5, sw: 0, np: 10, af: [50, -238], ab: [46, 28], el: [60, 30], cu: [2, 10], tf: [16, 10], kn: 22, an: 28, fx: 0.25, fz: [0.05, -0.05], fp: 0 }],
    [1.35, { hy: -0.11, hp: 10, sp: 12, np: 0, af: [26, -330], ab: 38, el: [50, 46], cu: 0, tf: 12, kn: 18, an: 16, mo: 0.3, br: -0.3 }] ] }),

  // the sim spins the body; arms and legs pull in to turn, then burst open
  threeSixty: compile({ dur: 1.4, key: 0.78, feet: 'plant', h: 0.04, hang: 2, keys: [
    [0, { ...GATHER, hy: -0.13, fz: [0.1, -0.12], fp: 0, af: 34, ab: 20, el: 92, pr: 24, fg: 24, tf: 18, kn: 40, ts: 6, tt: 8, an: 34, bx: 0.95, by: -0.1, bz: -0.2 }],
    [0.16, { hy: -0.28, hp: 20, sp: 20, sw: -22, np: -26, nw: 10, af: 16, ab: 26, el: 70, ks: 14 }],
    [0.32, { hy: 0, hp: 0, sp: 4, sw: 24, sr: 6, np: -10, nw: 16, fp: 56, af: 44, ab: 24, el: 104, cu: 6, tf: [2, 74], kn: [30, 110], ts: 6, an: [50, 34], mo: 0.2 }],
    [0.48, { hp: -4, sp: 8, sw: 14, sr: 6, np: -8, nw: 18, af: 50, ab: 28, el: 112, tf: [30, 62], kn: [112, 122], ts: 4, tt: 4, an: 40, br: -0.5 }],
    [0.64, { hp: -12, sp: -24, sw: 0, sr: 0, np: 2, nw: 6, af: 178, ab: 12, el: 24, cu: 28, tf: [-20, 34], kn: [96, 104], ts: 24, tt: 14, bx: 0.8, by: -0.35, bz: 0.35, mo: 0.4 }],
    [0.78, { hp: 18, sp: 30, np: -26, nw: 0, af: 146, ab: 6, el: 8, wf: 36, cu: 24, tf: [58, 62], kn: [86, 90], ts: 24, an: 32, bx: 0.75, by: 0.7, bz: -0.6, mo: 1, br: -0.9, sm: 0.4 }],
    [0.93, { hp: -20, sp: -2, np: 4, af: 174, ab: 8, el: 16, cu: 30, tf: [80, 70], kn: [30, 36], ts: 32, sm: 1, mo: 0.9, wf: 10 }],
    [1.08, { hp: 14, sp: -4, np: 14, af: 180, ab: 8, el: 6, tf: [-18, -12], kn: [34, 40], ts: 12, an: 48, mo: 0.5 }],
    [1.22, { hp: -2, sp: 5, np: 10, af: 126, ab: 28, el: 28, cu: 10, tf: 14, kn: 22, ts: 10, an: 28, fx: 0.28, fz: [0.04, -0.04], fp: 0 }],
    [1.4, { hy: -0.13, hp: 11, sp: 12, np: 0, af: 24, ab: 44, el: 44, cu: 0, tf: 12, kn: 20, an: 16, mo: 0.3, br: -0.3, wf: 0 }] ] }),

  // ================================================================ signatures (key 1.15)
  // POWER: cannonball double pump, then a two-hand demolition that shakes the rim
  sigPower: compile({ dur: 1.9, key: 1.15, feet: 'plant', h: 0.045, hang: 2, keys: [
    [0, { ...GATHER, hy: -0.16, fz: [0.08, -0.1], fp: 0, af: 34, ab: 24, el: 92, pr: 24, fg: 24, tf: 24, kn: 46, ts: 10, tt: 12, an: 34, bx: 0.95, by: -0.1, bz: -0.2 }],
    [0.2, { hy: -0.42, hp: 32, sp: 26, np: -44, af: 6, ab: 30, el: 44, ks: 22, mo: 0.3, br: -0.8 }],
    [0.5, { hy: 0, hp: -8, sp: -18, np: -10, fp: 58, af: 122, ab: 20, el: 52, cu: 14, tf: [8, -16], kn: [22, 40], ts: 18, an: 54, by: -0.4, mo: 0.8 }],
    [0.72, { hp: 14, sp: 28, np: -26, af: 48, ab: 40, el: 118, ep: 24, cu: 8, tf: 108, kn: 128, ts: 22, an: 20, by: -0.1, mo: 0.4, br: -1 }],
    [1.0, { hp: -22, sp: -36, np: 10, af: 178, ab: 14, el: 34, ep: 0, cu: 30, tf: [-30, -38], kn: [96, 90], ts: 26, tt: 14, an: 40, bx: 0.8, by: -0.3, bz: 0.45, mo: 0.9 }],
    [1.15, { hp: 26, sp: 40, np: -34, af: 140, ab: 6, el: 10, wf: 40, cu: 22, tf: 74, kn: 92, ts: 28, an: 26, bx: 0.75, by: 0.75, bz: -0.6, mo: 1, br: -1, sm: 0.3 }],
    // chin-up on the rim, legs wide, roar
    [1.3, { hp: -16, sp: 4, np: -10, af: 150, ab: 16, el: 78, cu: 20, tf: 86, kn: 96, ts: 38, mo: 1, sm: 0.9, wf: 0 }],
    [1.46, { hp: 6, sp: -8, np: 8, af: 180, ab: 10, el: 8, cu: 34, tf: [10, -14], kn: [30, 40], ts: 24, an: 40 }],
    [1.6, { hp: -10, sp: 0, np: 10, af: 174, ab: 12, el: 14, tf: [38, 30], kn: 38, ts: 18, mo: 0.7 }],
    [1.72, { hp: 0, sp: 6, np: 8, af: 120, ab: 32, el: 30, cu: 8, tf: 14, kn: 24, ts: 14, an: 26, fx: 0.34, fz: [0.04, -0.04], fp: 0 }],
    [1.9, { hy: -0.16, hp: 13, sp: 14, np: 0, af: 20, ab: 52, el: 56, fg: 70, cu: 4, tf: 12, kn: 22, an: 16, mo: 0.6, br: -0.6 }] ] }),

  // FLASH: wide scissor in mid-air, walks on the air, windmills it home, salutes from the rim
  sigFlash: compile({ dur: 1.9, key: 1.15, feet: 'plant', h: 0.045, hang: 1, aL: 'top', keys: [
    [0, { ...GATHER, hy: -0.12, fz: [0.2, -0.24], fp: 0, af: [36, 34], ab: [22, 16], el: [84, 94], pr: [20, 30], fg: 18, tf: [4, 34], kn: [14, 56], ts: 4, tt: 6, an: 34, ikL: 0, bxL: 0.95, byL: 0, bzL: -0.1, bxR: 0.7, byR: -0.1, bzR: -0.4 }],
    [0.2, { hy: -0.26, hp: 18, sp: 18, np: -24, fp: [16, 0], tf: [0, 70], kn: [8, 96], af: [-20, 24], el: [40, 70] }],
    // the poster: ball held out wide, legs split
    [0.42, { hy: 0, hp: -6, sp: -12, sr: -10, sw: -8, np: -6, nw: 6, fp: 56, af: [150, 78], ab: [30, 66], el: [14, 6], pr: [30, 0], cu: [14, 10], tf: [-46, 82], kn: [22, 20], ts: [12, 16], an: [54, 40], bxR: 0.1, byR: -0.95, bzR: 0, sm: 0.8, mo: 0.5 }],
    [0.52, { sr: -12, tf: [-48, 84], kn: [18, 16], af: [146, 82], ab: [36, 70] }],
    // walk on the air
    [0.68, { hp: 2, sp: 6, sr: -4, sw: -2, np: -16, nw: 0, af: [80, 24], ab: [60, 20], el: [30, 8], tf: [76, -34], kn: [70, 46], ts: 8, bxR: 0.75, byR: -0.5, bzR: 0.4 }],
    [0.79, { hp: -4, sp: -4, sw: -26, sr: -8, hw: -8, nw: 18, np: -10, af: [118, -44], ab: [46, 24], el: [14, 6], tf: [-30, 82], kn: [64, 100], bxR: 0.75, byR: -0.45, bzR: -0.5 }],
    [0.92, { hp: -12, sp: -26, sw: -36, sr: 2, hw: -8, nw: 22, np: 2, af: [112, -124], ab: [62, 30], el: [10, 12], cu: [6, 16], tf: [24, 60], kn: [108, 116], ts: 14, bxR: 0.6, byR: 0.2, bzR: -0.75 }],
    [1.03, { hp: -12, sp: -28, sw: -8, sr: 8, hw: 0, nw: 4, af: [60, -184], ab: [78, 8], el: [16, 12], cu: [0, 30], tf: [36, 44], kn: 112, bxR: 0.2, byR: 0.35, bzR: -0.9, br: -0.6 }],
    [1.15, { hp: 20, sp: 34, sw: 14, sr: 2, np: -28, nw: 0, af: [6, -214], ab: [70, 2], el: [40, 6], wfR: 40, cu: [-2, 24], tf: [54, 46], kn: [40, 96], an: 36, bxR: 0.1, byR: 0.9, bzR: -0.7, mo: 1, sm: 0.6, ikL: 0 }],
    [1.32, { hp: -18, sp: -6, sw: 16, sr: 8, np: 2, nw: -14, af: [120, -182], ab: [70, 4], el: [100, 6], cu: [8, 34], tf: [74, 30], kn: [16, 60], ts: 14, sm: 1, mo: 0.7, br: 0.5, ikL: 1 }],
    [1.5, { hp: 8, sp: -4, sw: 20, sr: 10, np: 6, nw: -20, tf: [-8, 40], kn: [20, 84], an: 46, ikL: 1, mo: 0.3 }],
    [1.66, { hp: -4, sp: 4, sw: 6, sr: 3, np: 8, nw: 0, af: [70, -226], ab: [60, 22], el: [60, 24], cu: [2, 12], tf: [20, 12], kn: 24, an: 30, ikL: 0, fx: 0.24, fz: [0.06, -0.06], fp: 0 }],
    [1.9, { hy: -0.1, hp: 8, sp: 8, sw: 0, sr: 0, np: 0, af: [26, -330], ab: 36, el: 46, cu: 0, tf: 12, kn: 18, an: 16, mo: 0.2, br: 0.2, wfR: 0 }] ] }),

  // GRACE: a grand jete with a ballet arm, one slow sweep of the ball, and a curtain-call pose on the rim
  sigGrace: compile({ dur: 1.9, key: 1.15, feet: 'plant', h: 0.05, hang: 1, aL: 'hip', keys: [
    [0, { ...GATHER, hy: -0.1, fz: [0.2, -0.24], fp: 0, af: [36, 34], ab: [22, 16], el: [84, 94], pr: [20, 30], fg: 14, tf: [4, 34], kn: [14, 50], ts: 3, tt: 14, an: 40, ikL: 0, bxL: 0.95, byL: 0, bzL: -0.1, bxR: 0.7, byR: -0.1, bzR: -0.4 }],
    [0.2, { hy: -0.22, hp: 12, sp: 8, np: -16, fp: [18, 0], tf: [0, 60], kn: [6, 70], af: [0, 24], ab: [40, 18], el: [30, 70] }],
    [0.44, { hy: 0, hp: 2, sp: -20, sr: -4, sw: -6, np: -6, nr: -5, fp: 60, af: [168, 78], ab: [16, 72], el: [26, 5], pr: [0, 0], wf: [-16, 0], cu: [14, 8], tf: [-62, 88], kn: [6, 6], ts: [6, 8], an: [66, 60], bxR: 0.1, byR: -0.95, bzR: 0, sm: 0.6, bl: 0.3, br: 0.4 }],
    [0.58, { sp: -24, sr: -6, nr: -8, af: [172, 74], ab: [24, 76], tf: [-64, 90], kn: [5, 5] }],
    [0.76, { hp: 2, sp: -6, sr: 4, sw: -14, hw: -6, nr: 0, np: -10, af: [130, -20], ab: [54, 34], el: [20, 6], tf: [-24, 40], kn: [40, 60], ts: 6, bxR: 0.75, byR: -0.45, bzR: -0.4, bl: 0 }],
    [0.92, { hp: -10, sp: -26, sr: 6, sw: -26, hw: -4, np: 0, af: [96, -124], ab: [74, 30], el: [14, 10], wfL: 0, cu: [4, 16], tf: [-20, 34], kn: [60, 96], tt: 20, bxR: 0.6, byR: 0.2, bzR: -0.75 }],
    [1.03, { hp: -12, sp: -30, sr: 8, sw: -6, hw: 0, af: [84, -184], ab: [84, 6], cu: [0, 30], tf: [-24, 40], kn: [44, 104], bxR: 0.2, byR: 0.35, bzR: -0.9 }],
    [1.15, { hp: 12, sp: 22, sr: 4, sw: 10, np: -22, af: [60, -210], ab: [88, 2], el: [14, 6], wfR: 36, cu: [0, 26], tf: [4, 56], kn: [16, 96], an: 60, bxR: 0.1, byR: 0.9, bzR: -0.7, mo: 0.6, sm: 0.8 }],
    // hangs like a chandelier: one leg long, one bent, hand on the hip
    [1.34, { hp: -8, sp: -8, sr: 14, sw: 14, np: 0, nr: -8, nw: -12, af: [40, -182], ab: [60, 3], el: [80, 5], cu: [0, 36], tf: [16, 46], kn: [6, 92], ts: [2, 14], ikL: 0.9, sm: 1, mo: 0.2, br: 0.5 }],
    [1.54, { hp: 4, sp: -4, sr: 14, sw: 16, nr: -10, nw: -14, tf: [-6, 34], kn: [5, 86], ikL: 1, bl: 0.4, wfR: 10 }],
    [1.68, { hp: -2, sp: 2, sr: 4, sw: 4, nr: 0, nw: 0, np: 6, af: [60, -228], ab: [70, 22], el: [30, 24], cu: [2, 12], tf: [14, 8], kn: 20, ts: 4, an: 34, ikL: 0, bl: 0, fx: [0.14, 0.18], fz: [0.12, -0.12], fp: 0 }],
    [1.9, { hy: -0.07, hp: 4, sp: 0, sr: 0, sw: 0, np: 0, af: [40, -330], ab: [60, 50], el: 26, wf: -10, cu: 0, tf: 12, kn: 16, an: 16, sm: 0.9 }] ] }),

  // BOUNCE: tuck - star - tuck, like a bouncing ball, then monkey-swings off the rim
  sigBounce: compile({ dur: 1.9, key: 1.15, feet: 'plant', h: 0.045, hang: 2, keys: [
    [0, { ...GATHER, hy: -0.14, fz: [0.04, -0.04], fp: 0, af: 34, ab: 24, el: 92, pr: 24, fg: 20, tf: 24, kn: 46, ts: 10, tt: 10, an: 34, bx: 0.95, by: -0.1, bz: -0.2, sm: 0.6 }],
    [0.2, { hy: -0.42, hp: 26, sp: 24, np: -42, af: 6, ab: 34, el: 50, ks: 24, sm: 0.8 }],
    [0.4, { hy: 0, hp: 4, sp: 14, np: -18, fp: 58, af: 86, ab: 22, el: 74, cu: 8, tf: 112, kn: 132, ts: 14, an: 30, mo: 0.6 }],
    [0.58, { hp: -8, sp: -18, np: -6, af: 118, ab: 18, el: 44, cu: 16, tf: [22, 22], kn: 6, ts: 58, tt: 12, an: 44, sm: 1, mo: 1, br: 0.8 }],
    [0.76, { hp: 8, sp: 20, np: -22, af: 46, ab: 40, el: 116, ep: 20, cu: 8, tf: 112, kn: 132, ts: 16, an: 24 }],
    [0.92, { sw: 10, tf: [90, 40], kn: [90, 120], ts: 20 }],
    [1.02, { hp: -16, sp: -28, sw: 0, np: 6, af: 178, ab: 14, el: 26, ep: 0, cu: 30, tf: [-26, -26], kn: 104, ts: 24, bx: 0.8, by: -0.3, bz: 0.4 }],
    [1.15, { hp: 20, sp: 32, np: -28, af: 144, ab: 6, el: 8, wf: 36, cu: 22, tf: 80, kn: 80, ts: 34, bx: 0.75, by: 0.7, bz: -0.6 }],
    [1.27, { hp: -24, sp: -4, np: 4, sw: 14, af: 178, ab: 10, el: 10, cu: 34, tf: [96, 60], kn: [30, 60], ts: 24, wf: 8 }],
    [1.39, { hp: 14, sp: -6, np: 8, sw: -14, tf: [-10, 24], kn: [60, 26], ts: 16 }],
    [1.51, { hp: -18, sp: 0, np: 6, sw: 10, tf: [58, 92], kn: [50, 30], ts: 28 }],
    [1.62, { hp: 6, sp: 2, sw: 0, np: 8, af: 170, ab: 14, el: 14, tf: [6, 10], kn: 40, ts: 14 }],
    [1.72, { hp: 0, sp: 6, af: 120, ab: 40, el: 24, cu: 8, tf: 16, kn: 26, ts: 14, an: 24, fx: 0.32, fz: 0, fp: 0 }],
    [1.9, { hy: -0.18, hp: 10, sp: 10, np: -4, af: 30, ab: 70, el: 50, fg: 10, cu: 6, tf: 12, kn: 22, an: 16, mo: 0.5, br: 0.4 }] ] }),

  // BABY: launches like a rocket, swims through the air kicking, dunks, dangles and wriggles
  sigBaby: compile({ dur: 1.9, key: 1.15, feet: 'plant', h: 0.045, hang: 2, keys: [
    [0, { ...GATHER, hy: -0.12, fz: 0, fp: 0, af: 34, ab: 30, el: 80, pr: 24, fg: 12, tf: 30, kn: 50, ts: 14, tt: 14, an: 20, bx: 0.95, by: -0.1, bz: -0.2, sm: 0.6 }],
    [0.2, { hy: -0.36, hp: 20, sp: 16, np: -34, af: 10, ab: 36, el: 50, ks: 26, bl: 0.4, sm: 0.2 }],
    // superbaby: flat out, belly down
    [0.44, { hy: 0.25, hz: -0.75, hp: 50, sp: 14, sr: 6, np: -44, bl: 0, fp: 40, af: 140, ab: 12, el: 20, cu: 10, tf: [6, -22], kn: [10, 36], ts: 16, an: 50, by: -0.2, bz: -0.5, sm: 1, mo: 1, br: 0.9 }],
    [0.53, { sr: -6, tf: [-24, 8], kn: [40, 8] }], [0.62, { hy: 0.28, hz: -0.8, hp: 54, sp: 14, np: -46, sr: 6, tf: [8, -24], kn: [8, 40] }], [0.71, { sr: -6, tf: [-22, 10], kn: [38, 10] }],
    [0.8, { hy: 0.18, hz: -0.5, hp: 34, sp: 10, np: -30, sr: 4, af: 116, ab: 22, el: 52, tf: [40, 10], kn: [70, 50] }],
    [1.0, { hy: 0, hz: 0, hp: -14, sp: -22, sr: 0, np: 2, af: 176, ab: 14, el: 24, cu: 26, tf: 40, kn: 110, ts: 34, an: 14, bx: 0.8, by: -0.3, bz: 0.4, mo: 0.8, br: 0.4 }],
    [1.15, { hp: 16, sp: 26, np: -24, af: 146, ab: 6, el: 10, wf: 34, cu: 22, tf: 78, kn: 84, ts: 38, bx: 0.75, by: 0.7, bz: -0.6, mo: 1, br: -0.6 }],
    // dangling, legs paddle
    [1.28, { hp: -10, sp: -2, np: 6, sr: 10, af: 178, ab: 10, el: 6, cu: 34, tf: [70, 16], kn: [60, 20], ts: 20, sm: 1, br: 0.8, wf: 6 }], [1.38, { sr: -10, tf: [14, 72], kn: [20, 62] }], [1.48, { hp: -4, sr: 9, tf: [70, 14], kn: [60, 22] }], [1.58, { sr: -6, tf: [20, 56], kn: [26, 54], af: 172, el: 12 }],
    [1.72, { hp: 0, sp: 4, sr: 0, af: 122, ab: 50, el: 30, cu: 10, tf: 20, kn: 26, ts: 14, an: 16, fx: 0.34, fz: 0, fp: 0, mo: 0.6 }],
    [1.9, { hy: -0.16, hp: 8, sp: 4, np: -4, af: 40, ab: 74, el: 60, cu: 8, tf: 14, kn: 24, an: 10 }] ] }),
};
