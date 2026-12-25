// Emotes and the personality idles for character select. Loops are cut to the beat (B = one beat at 94 bpm).
import { compile, type PoseKey } from './channels';

const B = 0.638;
const STAND: PoseKey = { hy: -0.015, hz: 0, hp: 1, hr: 0, hw: 0, sp: 0, sr: 0, sw: 0, np: 0, nr: 0, nw: 0, fz: [0.05, -0.03], fy: 0, fp: 0, cu: 0, mo: 0, br: 0.1, bl: 0 };
/** Even keys: pose a, b, a, b ... every `step` seconds. */
const alt = (n: number, step: number, a: PoseKey, b: PoseKey, t0 = 0): [number, PoseKey][] => Array.from({ length: n }, (_, i) => [t0 + i * step, i % 2 ? b : a]);

export const EMOTE = {
  // ================================================================ celebrate
  // big fist pump from the hips, stomp, roar
  fistPump: compile({ dur: 1.7, feet: 'plant', keys: [
    [0, { ...STAND, fx: 0.24, af: 20, ab: 16, el: 70, pr: 20, fg: 60, wf: 0, sm: 0.6, ik: 0 }],
    [0.2, { hy: -0.16, hp: 12, sp: 20, sr: -6, sw: -20, np: 6, afR: -30, abR: 20, elR: 95, fg: 100, afL: 40, abL: 30, elL: 90, fyL: 0.05, br: -0.6, mo: 0.2, bl: 0.6 }],
    [0.3, { fyL: 0.2, fxL: 0.24 }],
    [0.42, { hy: -0.05, hp: -6, sp: -16, sr: 5, sw: 16, np: -10, afR: 128, abR: 8, elR: 78, prR: 0, cuR: 16, afL: -16, abL: 30, elL: 70, fyL: 0, fxL: 0.34, fzL: 0.12, mo: 1, br: -0.8, sm: 0.6, bl: 0 }],
    [0.56, { hy: -0.09, sp: -10, afR: 112, elR: 96 }],
    [0.78, { hy: -0.12, hp: 8, sp: 12, sw: -12, afR: 40, elR: 108, mo: 0.5, np: 0 }],
    [0.95, { hy: -0.03, hp: -5, sp: -14, sw: 14, np: -10, afR: 132, elR: 74, mo: 1 }],
    [1.25, { hy: -0.05, sp: -8, sw: 8, afR: 100, elR: 90, cuR: 10, mo: 0.6, sm: 1 }],
    [1.7, { ...STAND, hy: -0.03, afR: 20, abR: 14, elR: 40, afL: 6, abL: 14, elL: 30, fg: 40, sm: 0.8, cuR: 0, fzL: 0.06, fxL: 0.26 }] ] }),
  // arms wide, chest out, drinking in the crowd
  soakItIn: compile({ dur: 1.7, feet: 'plant', keys: [
    [0, { ...STAND, fx: 0.2, af: 14, ab: 20, el: 40, pr: 30, fg: 24, wf: 0, sm: 0.5, ik: 0, at: 0 }],
    [0.18, { hy: -0.08, sp: 10, af: 26, ab: 12, el: 70, np: 8 }],
    [0.5, { hy: 0.0, hp: -4, sp: -17, np: -20, af: 24, ab: 92, el: 14, pr: -70, at: -20, fg: 4, wf: -14, cu: 6, sm: 1, mo: 0.4, bl: 0.7, fzR: 0.16 }],
    [0.85, { sr: 6, sw: 12, nw: 12, ab: 96, el: 10, bl: 0.9 }], [1.2, { sr: -6, sw: -12, nw: -12, ab: 90, el: 18, bl: 0.3 }],
    [1.7, { ...STAND, sr: 0, af: 6, ab: 18, el: 24, pr: 20, at: 5, fg: 24, wf: 0, sm: 0.9 }] ] }),
  // raise the roof
  raiseRoof: compile({ dur: 1.7, feet: 'plant', keys: [
    [0, { ...STAND, fx: 0.28, fz: 0, af: 60, ab: 40, el: 110, pr: 90, wf: -60, fg: 6, sm: 1, ks: 10 }],
    ...[0.2, 0.62, 1.04].flatMap((t, i): [number, PoseKey][] => [[t, { hy: -0.13, hp: 5, sp: 6, np: 2, sr: i % 2 ? -5 : 5, af: 104, ab: 44, el: 116, wf: -66, cu: 2, mo: 0.3 }], [t + 0.2, { hy: 0.0, hp: -2, sp: -7, np: -10, sr: i % 2 ? 5 : -5, af: 156, ab: 26, el: 30, wf: -76, cu: 20, mo: 0.8, fp: 24 }], [t + 0.32, { fp: 0 }]]),
    [1.7, { ...STAND, sr: 0, af: 14, ab: 20, el: 34, pr: 30, wf: 0, fg: 24, sm: 0.9 }] ] }),
  // brush the shoulder, nod, walk it off
  brushOff: compile({ dur: 1.7, feet: 'plant', aL: 'brush', aR: 'brush', keys: [
    [0, { ...STAND, fx: 0.2, af: [6, 20], ab: 14, el: [30, 60], pr: 20, fg: 20, ikR: 0, oxR: 0, oyR: 0, oy: 0, sm: 0.4, wf: 0 }],
    [0.24, { hr: 4, sr: 5, sw: 10, nw: 26, np: 10, nr: 6, ikR: 1, oyR: 0.04, cuL: 8, afR: 80, abR: -20, elR: 100, bl: 0.35, br: 0.6 }],
    [0.36, { oxR: 0.42, oyR: 0.16, cuL: 0 }], [0.5, { oxR: -0.05, oyR: 0.05, cuL: 8 }], [0.62, { oxR: 0.5, oyR: 0.22, ikR: 1, cuL: 0 }],
    [0.85, { ikR: 0, sw: -6, hr: -5, sr: -4, nw: 0, np: -10, nr: -5, afR: 24, abR: 40, elR: 60, prR: 60, sm: 0.9, bl: 0, br: 0.5 }],
    [1.05, { np: 10 }], [1.22, { np: -10 }], [1.7, { ...STAND, hr: -3, sr: 3, afR: 8, abR: 14, elR: 26, prR: 26, sm: 0.7 }] ] }),
  // jumping claps
  hopClap: compile({ dur: 1.7, feet: 'plant', aL: 'clap', aR: 'clap', keys: [
    [0, { ...STAND, fx: 0.26, af: 60, ab: 40, el: 60, pr: 0, fg: 6, ik: 0, ox: 0.3, sm: 1, tf: 0 }],
    ...[0.12, 0.62, 1.12].flatMap((t, i): [number, PoseKey][] => [[t, { hy: -0.2, hp: 10, sp: 10, np: -8, fy: 0, ik: 0.5, ox: 0.6, mo: 0.2, sr: i % 2 ? 6 : -6, nr: i % 2 ? 8 : -8 }], [t + 0.18, { hy: 0.16, hp: -4, sp: -8, fy: 0.17, fp: 50, ik: 1, ox: 0, oy: 0.3, mo: 0.9 }], [t + 0.32, { hy: -0.04, fy: 0, fp: 0, ox: 0.8, ik: 0.7, oy: 0.1 }]]),
    [1.7, { ...STAND, ik: 0, sr: 0, nr: 0, af: 10, ab: 24, el: 40, fg: 16, sm: 1, ox: 0.4 }] ] }),
  // both index fingers to the sky, thank you, hand on heart
  skyPoint: compile({ dur: 1.7, feet: 'plant', aL: 'heart', keys: [
    [0, { ...STAND, fx: 0.18, af: 20, ab: 12, el: 60, pr: 40, fg: 40, ikL: 0, sm: 0.5 }],
    [0.32, { hy: 0.01, hp: -3, sp: -12, np: -22, af: 162, ab: 14, el: 8, pr: 30, cu: 18, fg: 30, mo: 0.2, fz: [0.08, -0.08] }],
    [0.75, { sp: -13, np: -24, bl: 0.8, afL: 160 }],
    [1.05, { sp: 0, np: 6, ikL: 1, afL: 70, elL: 100, afR: 150, abR: 18, elR: 12, bl: 0.6, sm: 1, hr: 4, sr: 3 }],
    [1.35, { afR: 24, abR: 16, elR: 40, cuR: 0, np: 10, ikL: 1 }], [1.7, { ...STAND, ikL: 0, afL: 6, abL: 14, elL: 24, afR: 6, elR: 24, fg: 28, sm: 0.8, cu: 0 }] ] }),

  // ================================================================ taunts
  armsCrossed: compile({ dur: 1.6, feet: 'plant', aL: 'cross', aR: 'tuck', h: 0.07, keys: [
    [0, { ...STAND, fx: 0.24, fz: [0.1, -0.06], ik: 0, af: 40, ab: 20, el: 90, pr: 50, fg: 20, sm: 0.1 }],
    [0.3, { ik: 1, hp: -4, sp: -10, hr: -5, sr: 6, sw: 10, nw: -8, np: -12, nr: -4, cu: 3, br: -0.3, sm: 0.45, ep: 12, oz: 0.02 }],
    [0.62, { np: -2, sr: 7 }], [0.8, { np: -13 }], [0.98, { np: -3, bl: 0.4 }], [1.2, { np: -12, bl: 0, ik: 1, sm: 0.7 }],
    [1.6, { hp: -3, sp: -8, hr: -4, sr: 5, sw: 6, nw: -4, np: -8, ik: 0.9 }] ] }),
  // "can't hear you": leans in, both hands behind the ears
  cantHear: compile({ dur: 1.6, feet: 'plant', aL: 'earCup', aR: 'earCup', h: 0.06, keys: [
    [0, { ...STAND, fx: 0.26, ik: 0, af: 60, ab: 40, el: 100, pr: 0, fg: 10, sm: 0.4, ep: 20 }],
    [0.24, { ik: 1, hp: 10, sp: 10, sr: 10, hr: -5, sw: 14, nw: 18, np: -6, nr: 6, hy: -0.07, br: 0.8, mo: 0.5, sm: 0.6, ep: 34 }],
    [0.62, { sr: 12, sw: 18, nw: 24, hz: 0.03 }],
    [0.92, { sr: -10, hr: 5, sw: -16, nw: -22, nr: -6, hy: -0.09, br: 1, mo: 0.6 }], [1.24, { sr: -12, sw: -18, nw: -24, ik: 1, sm: 1 }],
    [1.6, { ...STAND, sr: 0, ik: 0, af: 30, ab: 24, el: 50, pr: 30, fg: 20, sm: 1, ep: 0 }] ] }),
  // finger wag: no, no, no
  fingerWag: compile({ dur: 1.6, feet: 'plant', aL: 'hip', h: 0.06, keys: [
    [0, { ...STAND, fx: 0.2, ikL: 0, afL: 20, abL: 30, elL: 60, afR: 50, abR: 16, elR: 90, prR: 70, fg: 20, wdR: 0, wfR: 0, sm: 0.1 }],
    [0.22, { ikL: 1, hr: 6, sr: -6, hp: 0, sp: -4, np: -4, afR: 82, abR: 10, elR: 82, prR: 86, fgR: 10, br: -0.4, sm: 0.2, wdR: 26 }],
    ...alt(6, 0.17, { wdR: -30, abR: 4, nw: 9 }, { wdR: 30, abR: 16, nw: -9 }, 0.36),
    [1.32, { ikL: 1, br: 0.4, sm: 0.8, nw: 0, afR: 78 }], [1.6, { ...STAND, ikL: 0.6, afR: 20, abR: 14, elR: 40, prR: 40, wdR: 0, fgR: 24, sm: 0.6 }] ] }),
  // come on then: two-hand beckon
  bringIt: compile({ dur: 1.6, feet: 'plant', keys: [
    [0, { ...STAND, fx: 0.28, af: 30, ab: 26, el: 50, pr: 20, fg: 10, wf: 0, sm: 0.3 }],
    [0.24, { hy: -0.12, hp: 8, sp: 4, np: -8, af: 62, ab: 36, el: 40, pr: -70, wf: 0, fg: 6, br: -0.4, sm: 0.5 }],
    ...alt(5, 0.18, { wf: 40, fg: 70, el: 64, cu: 6, np: -13, hy: -0.13 }, { wf: -8, fg: 8, el: 42, cu: 0, np: -6, hy: -0.1 }, 0.4),
    [1.3, { sr: 6, nr: 5, sm: 0.9, wf: 0, fg: 20 }], [1.6, { ...STAND, af: 10, ab: 22, el: 34, pr: 20, wf: 0, fg: 24, sm: 0.7 }] ] }),

  dejected: compile({ dur: 1.7, feet: 'plant', aL: 'top', aR: 'top', h: 0.09, keys: [
    [0, { ...STAND, fx: 0.18, ik: 0, af: 20, ab: 20, el: 40, pr: 30, fg: 20, sm: -0.3, ep: 0 }],
    [0.34, { ik: 1, hp: -3, sp: -8, np: -14, hz: -0.02, sm: -0.8, br: 0.8, mo: 0.4, bl: 0.9, ep: 30, cu: 8 }], [0.62, { ik: 1, sp: -9, np: -12, nw: 8, bl: 0.8 }],
    [0.95, { ik: 0, hy: -0.04, hp: 4, sp: 24, np: 26, nw: -10, af: 10, ab: 8, el: 14, pr: 20, fg: 28, cu: -10, mo: 0.1, bl: 0.4, ep: 0 }],
    // kicks at the ground
    [1.1, { fyR: 0.05, fzR: -0.16, hr: 3 }], [1.26, { fyR: 0.04, fzR: 0.3, fpR: 12, sp: 26, nw: 0 }], [1.42, { fyR: 0, fzR: 0.1, fpR: 0 }], [1.7, { hy: -0.03, hr: 0, sp: 20, np: 22, fyR: 0, bl: 0.3, sm: -0.7 }] ] }),

  // ================================================================ victory dances
  // power: heavy two-step with double hammer pumps
  dancePower: compile({ dur: B * 4, loop: true, feet: 'plant', h: 0.09, keys: [
    ...[0, 1, 2, 3].flatMap((k): [number, PoseKey][] => { const s = k % 2 ? -1 : 1, t = k * B; return [
      [t, { hy: -0.15, hx: 0.05 * s, hp: 9, hr: 5 * s, sp: 10, sr: -4 * s, sw: 10 * s, np: 4, af: s > 0 ? [40, 74] : [74, 40], ab: 24, el: s > 0 ? [112, 84] : [84, 112], pr: 10, fg: 100, mo: 0.4, cu: 6, sm: 1, br: 0.1 }],
      [t + B * 0.5, { hy: -0.05, hx: 0, hp: 2, hr: 0, sp: 0, sr: 0, sw: 0, np: -8, af: 118, el: 78, mo: 0.8, cu: 14 }] ]; }),
    [0.02, { fx: [0.34, 0.24], fz: 0, fyL: 0, fyR: 0 }], [B * 0.6, { fyR: 0.09, fyL: 0 }], [B * 0.98, { fyR: 0, fx: [0.26, 0.34] }], [B * 1.6, { fyL: 0.09, fyR: 0 }], [B * 1.98, { fyL: 0, fx: [0.34, 0.24] }], [B * 2.6, { fyR: 0.09, fyL: 0 }], [B * 2.98, { fyR: 0, fx: [0.26, 0.34] }], [B * 3.6, { fyL: 0.09, fyR: 0 }], [B * 3.98, { fyL: 0, fyR: 0, fx: [0.34, 0.24] }] ] }),
  // flash: rock and lean, one hand smoothing the fade
  danceFlash: compile({ dur: B * 4, loop: true, feet: 'plant', h: 0.09, aR: 'top', aL: 'top', keys: [
    [0, { hy: -0.1, hx: 0.07, hp: 2, hr: 9, hw: 10, sp: -4, sr: 12, sw: 14, np: -4, nr: 9, nw: 0, fx: 0.28, fz: [0.06, -0.06], fy: 0, fpR: 24, fpL: 0, af: [70, 90], ab: [40, 60], el: [90, 110], pr: 20, fg: 14, ikR: 1, ikL: 0, oxR: 0.1, sm: 1, br: 0.5, ks: 12, bl: 0.4 }],
    [B * 0.5, { hy: -0.03, hx: 0.03, sr: 8, oxR: -0.1, afL: 52 }], [B, { hy: -0.11, hx: 0.08, hr: 10, sr: 14, nr: 12, oxR: 0.15, afL: 74, fpR: 28, ikR: 1, ikL: 0 }],
    [B * 1.6, { hy: -0.02, hx: 0, hr: 0, sr: 0, hw: 0, sw: 0, nr: 0, ikR: 0, ikL: 0.2, fpR: 0 }],
    [B * 2, { hy: -0.1, hx: -0.07, hr: -9, hw: -10, sr: -12, sw: -14, nr: -9, ikL: 1, ikR: 0, oxL: 0.1, fpL: 24, af: [90, 70], ab: [60, 40], el: [110, 90] }],
    [B * 2.5, { hy: -0.03, hx: -0.03, sr: -8, oxL: -0.1, afR: 52 }], [B * 3, { hy: -0.11, hx: -0.08, hr: -10, sr: -14, nr: -12, oxL: 0.15, afR: 74, fpL: 28, ikL: 1, ikR: 0 }],
    [B * 3.6, { hy: -0.02, hx: 0, hr: 0, sr: 0, hw: 0, sw: 0, nr: 0, ikL: 0, ikR: 0.2, fpL: 0 }] ] }),
  // grace: hips and flowing arms, a queen's wave
  danceGrace: compile({ dur: B * 4, loop: true, feet: 'plant', h: 0.1, keys: [
    [0, { hy: -0.07, hx: 0.075, hr: -9, hw: 8, hp: 2, sp: -6, sr: 12, sw: -8, np: -4, nr: 8, nw: 8, fx: 0.18, fz: [0.04, -0.02], fy: 0, fp: [0, 30], ks: [2, 20], af: [140, 50], ab: [26, 56], el: [40, 50], pr: [40, 10], wf: [-30, 20], fg: 6, cu: [10, 0], sm: 0.9, br: 0.3 }],
    [B, { hy: -0.03, hx: 0, hr: 0, sr: 0, hw: 0, sw: 0, af: [110, 100], ab: [54, 54], el: [30, 30], wf: [30, -20], fp: 0, nr: 0, nw: 0 }],
    [B * 2, { hy: -0.07, hx: -0.075, hr: 9, hw: -8, sr: -12, sw: 8, nr: -8, nw: -8, fp: [30, 0], ks: [20, 2], af: [50, 140], ab: [56, 26], el: [50, 40], pr: [10, 40], wf: [20, -30], cu: [0, 10] }],
    [B * 3, { hy: -0.03, hx: 0, hr: 0, sr: 0, hw: 0, sw: 0, af: [100, 110], ab: [54, 54], el: [30, 30], wf: [-20, 30], fp: 0, nr: 0, nw: 0 }] ] }),
  // bounce: pogo with arms up, knees out
  danceBounce: compile({ dur: B * 4, loop: true, feet: 'plant', h: 0.08, keys: [
    ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((k): [number, PoseKey][] => { const s = k % 2 ? -1 : 1, t = (k * B) / 2; return [
      [t, { hy: -0.17, hx: 0.03 * s, hp: 6, sp: 4, sr: 9 * s, sw: 12 * s, np: 0, nr: 9 * s, fy: 0, fp: 0, af: k < 4 ? 120 : s > 0 ? [150, 40] : [40, 150], ab: k < 4 ? 40 : 34, el: k < 4 ? 70 : 60, wf: -20, mo: 0.4, cu: 4, fx: 0.3, fz: 0, ks: 18, pr: 60, fg: 8, sm: 1, br: 0.5 }],
      [t + B * 0.25, { hy: 0.1, hx: 0, sp: -5, sr: 0, sw: 0, np: -8, nr: 0, fy: 0.12, fp: 46, af: k < 4 ? 158 : 100, el: k < 4 ? 26 : 70, wf: 10, mo: 0.9, cu: 14 }] ]; }) ] }),
  // baby: bum wiggle with claps
  danceBaby: compile({ dur: B * 4, loop: true, feet: 'plant', h: 0.08, aL: 'clap', aR: 'clap', keys: [
    ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((k): [number, PoseKey][] => { const s = k % 2 ? -1 : 1, t = (k * B) / 2, clap = k < 4; return [
      [t, { hy: -0.2, hx: 0.09 * s, hr: 12 * s, hw: 12 * s, hp: 10, sp: 2, sr: -9 * s, sw: -8 * s, np: -10, nr: 12 * s, fyL: 0, fyR: 0, ik: clap ? 1 : 0, ox: 0, oy: 0.05, af: 70, ab: 80, el: 60, pr: 0, fg: 6, mo: 0.6, sm: 1, br: 0.7, fx: 0.3, fz: 0, ks: 22, cu: 8 }],
      [t + B * 0.25, { hy: -0.08, hx: 0, hr: 0, hw: 0, sr: 0, sw: 0, nr: 0, ox: 0.75, oy: 0.2, [s > 0 ? 'fyR' : 'fyL']: 0.07, af: 100, ab: 96, el: 40, mo: 0.9 }] ]; }) ] }),

  // hands on the knees, catching breath, shaking the head
  defeat: compile({ dur: 5.2, loop: true, feet: 'plant', h: 0.12, aL: 'knee', aR: 'knee', keys: [
    [0, { hy: -0.13, hz: -0.1, hp: 34, hr: 0, hw: 0, sp: 26, sr: 0, sw: 0, np: 6, nr: 0, nw: 0, fx: 0.28, fz: 0, fy: 0, fp: 0, ks: 8, ik: 1, ep: 30, af: 50, ab: 20, el: 30, pr: 40, fg: 30, cu: 0, sm: -0.6, br: 0.7, mo: 0.3, bl: 0.4, lk: 0.2 }],
    [0.65, { sp: 22, cu: 6, mo: 0.5 }], [1.3, { sp: 27, cu: 0, mo: 0.2 }], [1.95, { sp: 22, cu: 6, mo: 0.5, np: 4 }], [2.6, { sp: 26, cu: 0, np: 8, nw: 0, bl: 0.7 }],
    [2.95, { nw: 14, sm: -0.8 }], [3.3, { nw: -14, sp: 24, cu: 4 }], [3.65, { nw: 10 }], [4.0, { nw: 0, np: -12, lk: 0.7, bl: 0.1, sp: 22, cu: 5 }], [4.6, { np: -10, lk: 0.7, sp: 26, cu: 0 }] ] }),

  // ================================================================ character select
  showDaddy: compile({ dur: 7, loop: true, feet: 'plant', h: 0.12, aL: 'hip', aR: 'hip', keys: [
    [0, { hy: -0.015, hx: 0, hp: -2, hr: 0, hw: 0, sp: -7, sr: 0, sw: 0, np: 0, nr: 0, nw: 0, fx: 0.29, fz: 0.01, fw: 15, fy: 0, ik: 1, ep: 34, af: -6, ab: 44, el: 88, pr: 40, fg: 30, cu: 0, sm: 0.35, br: 0, mo: 0 }],
    [1.1, { sp: -9.5, cu: 5, hx: 0.02 }], [2.2, { sp: -6.5, cu: 0, hx: 0.03, hr: -2, sr: 3, nw: 10 }],
    // slow chin-lift nod of approval
    [3.0, { np: -9, nw: 6, br: 0.4, sm: 0.6 }], [3.4, { np: 5, sm: 0.7 }], [3.8, { np: -4, sp: -9 }], [4.6, { np: 0, br: 0, hx: -0.02, hr: 2, sr: -3, nw: -8, sp: -6.5, sm: 0.4 }], [5.8, { sp: -9.5, cu: 5, hx: -0.03, nw: -4 }] ] }),
  showMommy: compile({ dur: 6.4, loop: true, feet: 'plant', h: 0.12, aL: 'hip', aR: 'hip', keys: [
    [0, { hy: -0.02, hx: 0.05, hp: -2, hr: -9, hw: -8, sp: -6, sr: 11, sw: 8, np: -2, nr: -3, nw: 0, fx: [0.13, 0.2], fz: [-0.02, 0.16], fw: [8, 14], fy: 0, fp: [0, 0], ks: [0, 14], ikL: 1, ikR: 0, ep: 26, afL: -8, abL: 44, elL: 92, afR: 2, abR: 12, elR: 16, prR: 34, wfR: 4, fgR: 24, cu: 0, sm: 0.5, br: 0.1 }],
    [1.4, { hx: 0.058, sr: 12, nr: -6, sp: -8, fgR: 14 }],
    // hair toss
    [2.2, { np: 7, nw: -14, nr: 8 }], [2.55, { np: -9, nw: 18, nr: -9, sm: 0.8, bl: 0.6 }], [3.1, { np: -3, nw: 6, nr: -5, bl: 0 }],
    [4.2, { hx: 0.045, sr: 10, sp: -5.5, afR: 8, elR: 24, br: 0.4 }], [5.2, { hx: 0.056, sp: -8, nr: -2, nw: 0, br: 0.1, sm: 0.5 }] ] }),
  showGrandma: compile({ dur: 6, loop: true, feet: 'plant', h: 0.12, aL: 'hip', keys: [
    [0, { hy: -0.03, hx: 0.03, hp: 1, hr: -4, hw: 0, sp: 0, sr: 5, sw: 0, np: 2, nr: 0, nw: 0, fx: 0.2, fz: [-0.02, 0.08], fw: 14, fy: 0, ikL: 1, ep: 24, afL: -4, abL: 40, elL: 90, afR: 10, abR: 14, elR: 40, prR: 40, wdR: 0, wfR: 0, fgR: 30, cu: 0, sm: 0.4, br: 0 }],
    [1.2, { sp: -3, afR: 12, br: 0 }],
    [1.6, { afR: 74, abR: 12, elR: 88, prR: 86, fgR: 40, hp: 4, np: 4, br: -0.5, sm: 0.1, wdR: 20 }],
    [1.85, { wdR: -26, nw: 7 }], [2.1, { wdR: 26, nw: -7 }], [2.35, { wdR: -26, nw: 7 }], [2.6, { wdR: 24, nw: -6 }], [2.85, { wdR: -10, nw: 0, br: 0.5, sm: 0.6 }],
    [3.3, { afR: 60, elR: 96, wdR: 0, np: -4, sm: 1, bl: 0.4 }], [3.9, { afR: 10, elR: 40, prR: 40, hp: 1, np: 2, br: 0, bl: 0, sm: 0.6 }], [5.1, { sp: -2.5, hx: 0.036 }] ] }),
  showJeremiah: compile({ dur: 6.2, loop: true, feet: 'plant', h: 0.12, aR: 'brush', keys: [
    [0, { hy: -0.04, hx: -0.02, hp: 2, hr: 4, hw: -8, sp: 0, sr: -5, sw: -8, np: -2, nr: -4, nw: 6, fx: 0.23, fz: [0.1, -0.06], fw: 10, fy: 0, ikR: 0, oxR: 0, oyR: 0, af: [0, 8], ab: [16, 16], el: [20, 40], pr: 30, fg: 30, cu: 0, sm: 0.4, br: 0.1, ks: 8, ep: 0 }],
    [B, { hy: -0.06, nr: -6 }], [B * 2, { hy: -0.035, nr: -3, np: 1 }], [B * 3, { hy: -0.06, nr: -6, np: -2 }],
    [2.4, { hy: -0.04, ikR: 1, afR: 80, abR: -20, elR: 105, sw: 4, sr: 2, nw: 24, np: 10, nr: 5, cuL: 9, bl: 0.4, br: 0.6 }], [2.58, { oxR: 0.4, oyR: 0.15, cuL: 0 }], [2.78, { oxR: -0.04, oyR: 0.04, cuL: 9 }], [2.96, { oxR: 0.55, oyR: 0.25, cuL: 0, ikR: 1 }],
    [3.4, { ikR: 0, afR: 30, abR: 36, elR: 62, prR: 20, sw: -10, sr: -5, nw: 0, np: -11, nr: -4, bl: 0, sm: 0.8, oxR: 0.3 }], [4.0, { afR: 8, abR: 16, elR: 40, prR: 30, np: -4, hy: -0.06, br: 0.2 }], [4.7, { hy: -0.035, nr: -3, sm: 0.5 }], [5.4, { hy: -0.06, nr: -6 }] ] }),
  showWealth: compile({ dur: 6.4, loop: true, feet: 'plant', h: 0.12, aR: 'glasses', keys: [
    [0, { hy: -0.03, hx: 0.03, hp: 0, hr: -4, hw: 10, sp: -4, sr: 5, sw: 8, np: -3, nr: 5, nw: -10, fx: 0.22, fz: [-0.05, 0.12], fw: 12, fy: 0, ks: [2, 12], ikR: 0, oy: 0, oyR: 0, af: [0, 8], ab: [16, 16], el: [26, 34], pr: 26, fg: 26, cu: 0, sm: 0.35, br: 0, bl: 0, ep: 10 }],
    [1.4, { sp: -6, hx: 0.036, nr: 7 }],
    // straightens the frames, looks over the top
    [2.1, { ikR: 1, afR: 92, abR: 12, elR: 128, np: 7, nw: 0, nr: 0, ep: 10, oyR: -0.03, fgR: 10 }], [2.4, { oyR: 0.05, np: -3, br: 0.7 }], [2.75, { oyR: 0.03, br: 0.6, sm: 0.7, ikR: 1 }],
    [3.3, { ikR: 0, afR: 40, abR: 40, elR: 70, prR: 0, fgR: 14, np: -6, nw: -10, nr: 6 }],
    // rubs the money
    [3.7, { afR: 46, abR: 30, elR: 86, prR: -40, fgR: 46 }], [3.86, { fgR: 66 }], [4.02, { fgR: 44 }], [4.18, { fgR: 66 }], [4.34, { fgR: 44 }], [4.9, { afR: 8, abR: 16, elR: 34, prR: 26, fgR: 26, br: 0, np: -3, sm: 0.4 }], [5.6, { sp: -5.5, nr: 6 }] ] }),
  showFrednard: compile({ dur: 6.2, loop: true, feet: 'plant', h: 0.12, aL: 'collar', aR: 'collar', keys: [
    [0, { hy: -0.015, hx: -0.025, hp: -2, hr: 4, hw: 6, sp: -8, sr: -5, sw: 6, np: 1, nr: 0, nw: 0, fx: 0.18, fz: [0.1, -0.05], fw: 12, fy: 0, ik: 0, oy: 0, oz: 0, ox: 0, af: [2, 2], ab: 14, el: [18, 24], pr: 26, fg: 26, cu: 0, sm: 0.35, br: 0.1, ep: 6, ks: 4 }],
    [1.1, { sp: -10 }], [1.7, { ik: 1, af: 60, ab: 14, el: 120, np: -6, ep: 14, fg: 40 }],
    // pops it: tug, tug
    [1.95, { oy: 0.12, cu: 9, np: -12, sp: -13 }], [2.1, { oy: 0, cu: 0, np: -5 }], [2.35, { oy: 0.13, cu: 9, np: -12, nw: 8 }], [2.5, { oy: 0.03, cu: 0, ik: 1, nw: 0, br: 0.6, sm: 0.8 }],
    [3.1, { ik: 0, af: [2, 40], ab: [16, 34], el: [20, 60], pr: [26, -20], fg: [26, 10], np: -4, sr: -7, sp: -9 }], [3.7, { afR: 36, elR: 56, nr: -5, nw: -8 }], [4.4, { af: 2, ab: 14, el: [18, 24], pr: 26, fg: 26, nr: 0, nw: 0, br: 0.1, sm: 0.4, sr: -5 }], [5.4, { sp: -10, hx: -0.03 }] ] }),
  showFavour: compile({ dur: 6, loop: true, feet: 'plant', h: 0.12, aR: 'chin', aL: 'tuck', keys: [
    [0, { hy: -0.03, hx: 0.05, hp: 1, hr: -8, hw: 0, sp: 2, sr: 9, sw: 0, np: 2, nr: -8, nw: 0, fx: [0.16, 0.2], fz: [-0.02, 0.1], fw: 10, fy: 0, ks: [0, 16], ikR: 1, ikL: 0.9, afR: 70, abR: 0, elR: 130, prR: 0, fgR: 80, afL: 50, abL: -10, elL: 95, fgL: 20, ep: 0, cu: 4, sm: 1, br: 0.3, bl: 0, ozL: 0.03, oyL: -0.15 }],
    [0.9, { nr: -10, sp: 1 }], [1.6, { nr: 8, hr: -7, sr: 6 }], [2.3, { nr: 9, br: 0.8, sm: 0.8 }],
    // eye-roll, not interested
    [2.7, { gx: 0, gy: 0 }], [3.0, { gx: 0.8, gy: 0.9, np: -6, nr: 4, bl: 0.2 }], [3.4, { gx: -0.8, gy: 0.8, nw: -10 }], [3.8, { gx: 0, gy: 0, nw: 0, np: 2, nr: -6, sm: 1, br: 0.3, bl: 0 }], [4.6, { sp: 0.5, sr: 9, hr: -8 }], [5.3, { nr: -9 }] ] }),
  showBright: compile({ dur: 6, loop: true, feet: 'plant', h: 0.12, aL: 'cross', aR: 'tuck', keys: [
    [0, { hy: -0.02, hx: 0, hp: -3, hr: 0, hw: 0, sp: -9, sr: 0, sw: 6, np: -6, nr: 0, nw: -4, fx: 0.26, fz: [0.06, -0.02], fw: 13, fy: 0, ik: 1, ep: 12, af: 45, ab: 0, el: 100, pr: 40, fg: 18, cu: 2, sm: 0.3, br: -0.25, bl: 0 }],
    [1.0, { sp: -11, cu: 4 }], [1.8, { np: -12, nr: 5, sm: 0.6, br: 0.3 }], [2.4, { np: -4, nr: 0, sm: 0.4, br: -0.3, sp: -9, cu: 2 }],
    // taps a foot
    [2.8, { fpL: 0, sw: -6 }], [2.95, { fpL: -18 }], [3.1, { fpL: 0 }], [3.25, { fpL: -18 }], [3.4, { fpL: 0 }], [3.55, { fpL: -18 }], [3.7, { fpL: 0, nw: 6, nr: -5 }], [4.6, { sp: -11, cu: 4 }], [5.3, { sw: 4, nr: 0, nw: 0, np: -7 }] ] }),
  showNathan: compile({ dur: 5.6, loop: true, feet: 'plant', h: 0.1, aL: 'earCup', aR: 'earCup', keys: [
    [0, { hy: -0.06, hx: 0, hp: 4, hr: 0, hw: 0, sp: 0, sr: 0, sw: 0, np: -4, nr: 0, nw: 0, fx: 0.3, fz: 0, fw: 14, fy: 0, ks: 10, ik: 1, ep: 34, af: 80, ab: 50, el: 110, pr: 0, fg: 10, cu: 4, sm: 0.8, br: 0.6, mo: 0.3 }],
    [0.5, { hr: -7, sr: 14, sw: 12, nw: 14, nr: 8, hy: -0.1, mo: 0.5 }], [1.3, { sr: 16, sw: 14, nw: 17, hy: -0.11 }], [1.8, { hr: 7, sr: -14, sw: -12, nw: -14, nr: -8, mo: 0.4, br: 1 }], [2.6, { sr: -16, sw: -14, nw: -17, ik: 1, hy: -0.11 }],
    // cracks up and bounces
    [3.0, { hr: 0, sr: 0, sw: 0, nw: 0, nr: 0, ik: 0, hy: -0.16, af: 30, ab: 40, el: 90, fg: 60, sm: 1, mo: 0.9 }], [3.18, { hy: 0.08, fy: 0.09, fp: 40, af: 130, ab: 40, el: 50, np: -10 }], [3.36, { hy: -0.16, fy: 0, fp: 0, af: 40, el: 90 }], [3.54, { hy: 0.08, fy: 0.09, fp: 40, af: 130, el: 50, sr: 6 }], [3.74, { hy: -0.14, fy: 0, fp: 0, af: 30, ab: 40, el: 80, sr: 0 }], [4.3, { hy: -0.05, af: 14, ab: 30, el: 50, fg: 20, mo: 0.4, np: -4, ik: 0 }], [5.0, { ik: 0.6, af: 60, mo: 0.3 }] ] }),
  showRobert: compile({ dur: B * 8, loop: true, feet: 'plant', h: 0.1, aL: 'clap', aR: 'clap', keys: [
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].flatMap((k): [number, PoseKey][] => { const s = k % 2 ? -1 : 1, t = (k * B) / 2; return [
      [t, { hy: -0.17, hx: 0.05 * s, hr: 6 * s, hp: 6, sp: 0, sr: -4 * s, np: -8, nr: 8 * s, ik: 1, ox: 0, oy: 0.06, mo: 0.5, sm: 1, br: 0.6, fx: 0.32, fz: 0, fy: 0, fw: 18, ks: 18, af: 70, ab: 60, el: 60, pr: 0, fg: 6, cu: 6, sw: 0, bl: 0 }],
      [t + B * 0.25, { hy: -0.02, hx: 0, hr: 0, sr: 0, nr: 0, ox: 0.7, oy: 0.2, mo: 0.8 }] ]; }),
    // both arms up: pick me!
    [B * 6.1, { hy: -0.1, ik: 0, af: 150, ab: 44, el: 20, fg: 4, np: -16, sp: -8, cu: 16, mo: 1 }], [B * 6.6, { hy: 0, fp: 26, sr: 6, af: 156, ab: 40, el: 14 }], [B * 7.1, { hy: -0.08, sr: -6, fp: 0, af: 146, ab: 48 }], [B * 7.6, { hy: -0.03, sr: 0, ik: 0.5, af: 100, ab: 60, el: 40, sp: 0, mo: 0.6 }] ] }),

  // ================================================================ sideline (variant 10+): sitting, watching, clapping. The seat top is the ground plus knee height.
  seated: compile({ dur: 5.6, loop: true, feet: 'plant', h: 0.12, aL: 'lap', aR: 'lap', keys: [
    [0, { hy: -0.5, hz: -0.5, hp: 4, hr: 0, hw: 0, sp: 14, sr: 0, sw: 0, np: -6, nr: 0, nw: 0, fx: 0.24, fz: 0.02, fw: 10, fy: 0, fp: 0, ks: 4, ik: 1, ep: 24, af: 40, ab: 16, el: 70, pr: 60, fg: 30, cu: 0, sm: 0.4, br: 0.1, mo: 0 }],
    [1.4, { sp: 11, cu: 3, sr: 3 }], [2.8, { sp: 15, cu: 0, sr: -3, nr: 5 }], [4.2, { sp: 11, cu: 3, sr: 0, nr: -4 }] ] }),
  seatedClap: compile({ dur: B * 4, loop: true, feet: 'plant', h: 0.1, aL: 'clap', aR: 'clap', keys: [
    [0, { hy: -0.5, hz: -0.5, hp: 2, hr: 0, hw: 0, sr: 0, sw: 0, fx: 0.24, fz: 0.02, fw: 10, fy: 0, fp: 0, ks: 4, ik: 1, af: 60, ab: 16, el: 70, pr: 0, fg: 6, sm: 1, br: 0.4 }],
    ...alt(8, B / 2, { ox: 0, oy: 0.1, sp: 6, np: -4, mo: 0.6, cu: 6 }, { ox: 0.5, oy: 0.2, sp: 1, np: -10, mo: 0.8, cu: 2 }) ] }),
};
