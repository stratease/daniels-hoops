// Gameplay performances. Authored for a right-handed player; tricks for dir = +1 (ball or body goes to the player's left).
// Times are seconds and match the ball paths in sim/ballPaths.ts. Channels are explained in channels.ts.
import { compile } from './channels';

export const PLAY = {
  // ---------------------------------------------------------------- triple threat
  holdBall: compile({ dur: 3.2, loop: true, add: true, keys: [
    [0, { hx: 0, sr: 0, sw: -6, hy: 0, bxL: 1, bxR: 0.75, byL: -0.35, byR: 0.35, bz: [-0.1, -0.55] }],
    [0.8, { hx: 0.035, sr: 2, sw: -2, hy: -0.015 }], [1.6, { hx: 0, sr: 0, sw: -7, hy: 0.008 }], [2.4, { hx: -0.03, sr: -2, sw: -10, hy: -0.015 }] ] }),

  // ---------------------------------------------------------------- tricks
  crossover: compile({ dur: 0.42, add: true, feet: 'plant', h: 0.032, keys: [
    [0, { hx: 0, hy: 0, hr: 0, sr: 0, sw: 0, hw: 0, sp: 0, nw: 0, nr: 0, fx: [0.24, 0.3], fz: [0.05, 0], fy: 0, ks: 14, bxR: 0.3, byR: 0.7, bxL: 0.5, byL: 0.6 }],
    // sell it: whole body falls to the ball side
    [0.08, { hx: -0.13, hy: -0.05, hr: -7, sr: -15, sw: -16, hw: -6, sp: 6, nw: -14, nr: -6, fyL: 0.0, fyR: 0.05, bxR: 0.85, byR: 0.55, bxL: 0.8 }],
    [0.13, { fxR: 0.5, fyR: 0, fpR: 0, fwR: 26 }],
    // slam on the brakes, rip the ball across low
    [0.19, { hx: -0.05, hy: -0.11, hr: 3, sr: 2, sw: 12, hw: 8, sp: 13, nw: 4, nr: 2, fyL: 0.05, fpR: 10, bxR: 0.9, byR: 0.3 }],
    [0.28, { hx: 0.12, hy: -0.08, hr: 8, sr: 13, sw: 24, hw: 14, sp: 9, nw: 10, nr: 5, fxL: 0.46, fyL: 0, fpR: 38, byL: 0.55 }],
    [0.42, { hx: 0.05, hy: -0.02, hr: 2, sr: 4, sw: 6, hw: 4, sp: 2, nw: 2, nr: 0, fxL: 0.4, fxR: 0.42, fpR: 12, bxL: 0.3, byL: 0.7 }] ,
    // arms: the hand that let go swings through and becomes the guard
    [0, { afR: 20, abR: 20, elR: 50, prR: 80, afL: 36, abL: 36, elL: 74, prL: 50 }], [0.16, { afR: 24, abR: 6, elR: 26, prR: 60, wfR: 25, afL: 30, abL: 30, elL: 48, prL: 60 }], [0.24, { afR: 34, abR: -8, elR: 34, wfR: 30, fgR: 30 }], [0.42, { afR: 36, abR: 34, elR: 76, prR: 44, wfR: -8, fgR: 14, afL: 18, abL: 18, elL: 60, prL: 80 }] ] }),

  betweenLegs: compile({ dur: 0.48, add: true, feet: 'plant', h: 0.032, keys: [
    [0, { hx: 0, hy: 0, hz: 0, hw: 0, sw: 0, sp: 0, sr: 0, hr: 0, np: 0, nw: 0, fx: [0.2, 0.22], fz: [0.12, -0.05], fy: 0, fp: 0, ks: 12, bxR: 0.5, byR: 0.65, afR: 22, abR: 20, elR: 48, prR: 78, afL: 34, abL: 40, elL: 70, prL: 46 }],
    [0.07, { hy: 0.035, fy: 0.055, hw: 7, sw: -10, sp: 2 }],
    // scissor split, ball slaps the floor between the feet
    [0.15, { fx: [0.2, 0.22], fz: [0.46, -0.4], fy: 0, fp: [0, 34], hy: -0.12, hw: -12, sw: -14, sp: 13, sr: -8, np: -4, ks: [16, 22] }],
    [0.22, { hy: -0.15, hx: -0.03, hw: -6, sw: 4, sp: 16, sr: -2, afR: 14, abR: 2, elR: 22, wfR: 26, afL: 14, abL: 26, elL: 44, prL: 66, bxL: 0.85, byL: 0.35 }],
    [0.32, { hy: -0.11, hx: 0.05, hw: 10, sw: 18, sp: 12, sr: 9, fz: [0.44, -0.38], fy: 0, fp: [0, 46], nw: 6 }],
    [0.4, { fy: [0, 0.05], hy: -0.05, afR: 34, abR: 34, elR: 70, prR: 44, wfR: -6 }],
    [0.48, { fx: [0.24, 0.22], fz: [0.14, -0.08], fy: 0, fp: [0, 10], hx: 0, hy: 0, hw: 3, sw: 4, sp: 0, sr: 2, hr: 0, nw: 0, ks: 12, bxL: 0.3, byL: 0.7, afL: 18, abL: 18, elL: 60, prL: 80 }] ] }),

  behindBack: compile({ dur: 0.52, add: true, feet: 'plant', h: 0.035, keys: [
    [0, { hx: 0, hy: 0, hz: 0, hw: 0, sw: 0, sp: 0, sr: 0, hr: 0, hp: 0, np: 0, nw: 0, fx: [0.24, 0.24], fz: [0.1, -0.06], fy: 0, fp: 0, ks: 12, bxR: 0.6, byR: 0.6, bzR: 0, afR: 14, abR: 20, atR: 10, elR: 44, prR: 70, afL: 36, abL: 38, elL: 72, prL: 46 }],
    // chest opens, the arm wraps the ball round the hip
    [0.12, { hx: 0.05, hy: -0.05, hz: 0.06, hw: -14, sw: -26, sp: 2, sr: 9, hr: 4, np: -4, nw: 16, bxR: 0.75, byR: 0.2, bzR: 0.5, afR: -20, abR: 22, atR: 34, elR: 34, prR: 30, afL: 58, abL: 40, elL: 58, fyL: 0.05 }],
    [0.2, { fxL: 0.34, fzL: 0.28, fyL: 0, fpR: 30, afR: -30, abR: 12, atR: 78, elR: 62, prR: 0 }],
    [0.26, { hx: 0.09, hy: -0.07, hz: 0.1, hw: -4, sw: -2, sp: 1, sr: 3, hp: -2, np: -4, nw: 8, afR: -30, abR: 8, atR: 88, elR: 66, prR: -10, wfR: 30, bxL: 0.9, byL: 0.1, bzL: -0.3, afL: -4, abL: 34, elL: 30, prL: 50 }],
    [0.39, { hx: 0.07, hy: -0.04, hz: 0.05, hw: 14, sw: 26, sp: -5, sr: 9, hr: 5, hp: -3, nw: -10, bxL: 0.9, byL: 0.15, afR: -10, abR: 24, atR: 34, elR: 46, prR: 20, wfR: 4, fpR: 40, fyR: 0 }],
    [0.52, { hx: 0.02, hy: 0, hz: 0, hw: 3, sw: 4, sp: 0, sr: 2, hr: 0, hp: 0, np: 0, nw: 0, fxL: 0.28, fzL: 0.14, fxR: 0.26, fpR: 12, bxL: 0.3, byL: 0.7, bzL: -0.15, afR: 34, abR: 36, atR: 12, elR: 72, prR: 44, wfR: -8, afL: 18, abL: 18, elL: 60, prL: 80 }] ] }),

  // the sim turns the body; this keeps it tight, low and leaning into the turn
  spin: compile({ dur: 0.58, add: true, feet: 'plant', h: 0.035, keys: [
    [0, { hx: 0, hy: 0, hr: 0, sr: 0, sw: 0, sp: 0, hw: 0, hp: 0, nw: 0, np: 0, lk: 1, fx: 0.22, fz: [0.1, -0.05], fy: 0, fp: 0, ks: 10, bxR: 0.6, byR: 0.3, bzR: 0.2, afR: 18, abR: 18, elR: 56, prR: 60, afL: 40, abL: 38, elL: 76, prL: 40 }],
    // left foot plants across, shoulders load
    [0.09, { hx: 0.07, hy: -0.09, hr: 5, sr: 9, sw: 16, sp: 10, nw: 6, lk: 0.8, fxL: 0.16, fzL: 0.26, fpL: 26, fyR: 0.03, bxR: 0.95, byR: 0.2, bzR: 0.35, afL: 52, abL: 24, elL: 88 }],
    // reverse pivot: head whips first, back leg sweeps round, ball glued to the hip
    [0.2, { hx: 0.02, hy: -0.07, hr: -6, sr: -7, sw: -24, sp: 13, nw: -36, lk: 0.35, fxL: 0.06, fzL: 0.08, fpL: 44, fxR: 0.32, fzR: -0.16, fyR: 0.12, fpR: 34, afR: -10, abR: 16, elR: 56, afL: 34, abL: 66, elL: 92 }],
    [0.33, { hx: 0, hy: -0.08, hr: -6, sr: -7, sw: -18, sp: 13, nw: -38, lk: 0.35, fxL: 0.08, fzL: 0, fyR: 0.09, fxR: 0.34, fzR: 0.1, afL: 22, abL: 74, elL: 80 }],
    [0.45, { hx: 0.05, hy: -0.1, hr: 4, sr: 6, sw: -4, sp: 12, nw: -6, lk: 0.9, fyR: 0, fxR: 0.32, fzR: 0.24, fpR: 0, fyL: 0.0, fxL: 0.26, fzL: -0.1, fpL: 30, bxL: 0.5, byL: 0.6, afL: 24, abL: 20, elL: 48, afR: 20, abR: 24, elR: 52 }],
    [0.58, { hx: 0.02, hy: 0, hr: 0, sr: 0, sw: 2, sp: 0, nw: 0, lk: 1, fx: [0.26, 0.26], fz: [0.05, 0.05], fpL: 6, bxR: 0.3, bxL: 0.3, byL: 0.7, afR: 34, abR: 36, elR: 72, prR: 44, afL: 18, abL: 18, elL: 60, prL: 80 }] ] }),

  // rise as if to shoot or stop, freeze him, then drop and go
  hesi: compile({ dur: 0.46, add: true, feet: 'plant', h: 0.035, keys: [
    [0, { hx: 0, hy: 0, hp: 0, sp: 0, sr: 0, sw: 0, hw: 0, np: 0, nw: 0, cu: 0, fx: [0.24, 0.26], fz: [0.16, -0.12], fy: 0, fp: 0, afL: 38, abL: 34, elL: 74, prL: 42, br: 0, bxR: 0.4, byR: 0.6, bzR: -0.3 }],
    [0.14, { hy: 0.13, hp: -9, sp: -17, sr: 3, sw: 9, hw: 4, np: -6, cu: 16, fp: [16, 30], afL: 66, abL: 30, elL: 66, prL: 30, br: 0.7 }],
    [0.25, { hy: 0.145, hp: -10, sp: -19, sr: 5, sw: 11, hw: 5, np: -8, cu: 18, fp: [20, 36], afL: 72, abL: 30, elL: 58, br: 0.8 }],
    [0.36, { hy: -0.05, hx: 0, hp: 1, sp: 1, sr: 0, sw: 0, hw: 0, np: 2, cu: 0, fp: [0, 42], fyL: 0.04, fzL: 0.3, afL: 26, abL: 40, elL: 84, br: -0.4 }],
    [0.46, { hy: -0.03, hx: 0, hp: 3, sp: 3, sr: 0, sw: 0, fyL: 0, fzL: 0.36, fp: [0, 26], afL: 36, abL: 36, elL: 74, br: 0 }] ] }),
  pumpFake: compile({ dur: 0.46, add: true, feet: 'plant', h: 0.035, keys: [
    [0, { hy: 0, hp: 0, sp: 0, np: 0, fp: 0, fy: 0, cu: 0, fx: [0.22, 0.24], fz: [-0.06, 0.12], bxL: 1, bxR: 0.4, byL: -0.1, byR: -0.2, bz: [-0.05, -0.7], br: 0 }],
    [0.17, { hy: 0.13, hp: -7, sp: -14, np: -8, fp: 24, cu: 12, bxR: 0.2, byR: -0.45, bzR: -0.7, br: 0.7 }], [0.28, { hy: 0.13, hp: -7, sp: -14, np: -8, fp: 26, cu: 12, br: 0.7 }],
    [0.4, { hy: -0.05, hp: 5, sp: 8, np: 3, fp: 0, cu: 0, br: -0.2 }], [0.46, { hy: -0.03, hp: 2, sp: 4, np: 0, bxR: 0.75, byR: 0.2, bzR: -0.5 }] ] }),

  // ball circles the waist, then the head; hips and head hula out of its way
  aroundWorld: compile({ dur: 0.95, add: true, feet: 'plant', h: 0.045, keys: [
    [0, { hx: 0, hz: 0, hy: 0, hr: 0, hp: 0, sp: 0, sr: 0, sw: 0, np: 0, nr: 0, nw: 0, fx: [0.32, 0.32], fz: [0.06, -0.04], fy: 0, ks: 14, sm: 0.4, afL: 30, abL: 30, elL: 60, prL: 40, afR: 18, abR: 20, elR: 60, prR: 70, cu: 0, bxL: 0.3, byL: 0, bzL: 0.8, bxR: 0.5, byR: 0.3, bzR: 0 }],
    [0.1, { hz: -0.05, hx: 0.02, hy: 0.0, sp: 2, sw: 8, bxL: 0.4, byL: 0, bzL: 0.75, bzR: 0.5 }],
    [0.19, { hx: -0.08, hz: 0.02, hy: 0.04, hp: -5, sr: -5, hr: 7, sp: -12, sw: 20, bxL: 0.95, byL: 0, bzL: 0, afR: 6, abR: 55, elR: 34, prR: 30 }],
    [0.295, { hx: 0, hz: 0.1, hy: 0.05, sp: -19, hp: -5, sw: 0, np: 6, sr: 0, hr: 0, bxR: 0.2, byR: -0.8, bzR: -0.5, afR: -34, abR: 24, elR: 50, prR: 60, afL: -18, abL: 50, elL: 30 }],
    [0.4, { hx: 0.08, hz: 0.03, hy: 0.03, hp: -3, sr: 5, hr: -7, sp: -10, sw: -20, bxR: 0.8, byR: -0.5, bzR: 0, afL: 28, abL: 52, elL: 46 }],
    [0.5, { hx: 0, hz: -0.05, hy: -0.02, hp: 0, sp: 4, sw: 0, sr: 0, hr: 0, bxL: 0.5, byL: -0.6, bzL: 0.4, np: -6, bxR: 0.8, byR: 0.2 }],
    [0.59, { hy: 0.02, hx: -0.045, sr: -12, sp: 2, nr: -14, np: 2, afL: 138, abL: 34, elL: 34, prL: 20, wfL: -10, afR: 92, abR: 50, elR: 66, prR: 20, cu: 10, sm: 0.8 }],
    [0.69, { hy: -0.03, hx: 0, hz: -0.04, sr: 0, sp: 15, nr: 0, np: 20, afL: 122, abL: 62, elL: 50, afR: 122, abR: 60, elR: 60, cu: 14 }],
    [0.8, { hy: 0, hx: 0.05, hz: 0, sr: 12, sp: 2, nr: 14, np: 0, afL: 74, abL: 66, elL: 46, bxR: 0.6, byR: 0.3, bzR: 0.5, cu: 5 }],
    [0.95, { hx: 0, hy: 0, sr: 0, sp: 0, nr: 0, sm: 0.6, afL: 38, abL: 34, elL: 74, prL: 42, afR: 18, abR: 18, elR: 60, prR: 80, cu: 0, bxR: 0.3, byR: 0.7, bzR: -0.15 }] ] }),

  offTheHead: compile({ dur: 0.9, key: 0.34, add: true, feet: 'plant', h: 0.045, keys: [
    [0, { hy: 0, hz: 0, hp: 0, sp: 0, sw: 0, np: 0, fx: [0.24, 0.26], fz: [0.1, -0.1], fy: 0, fp: 0, af: 34, ab: 24, el: 78, pr: 40, wf: 0, bx: 0.85, by: 0, bz: -0.4, sm: 0.3, mo: 0, br: 0, cu: 0 }],
    [0.12, { hy: -0.03, hz: -0.04, hp: -5, sp: -9, np: -4, fyL: 0.05, sm: 0.5 }],
    [0.24, { hy: 0, hz: -0.02, hp: -7, sp: -15, np: -8, fzL: 0.4, fyL: 0, fpR: 18, bx: 0.7, by: 0, bz: -0.75 }],
    // short poke off the forehead
    [0.34, { hy: 0.04, hz: 0.07, hp: 6, sp: 9, np: -5, fpR: 38, af: 92, ab: 8, el: 12, pr: 96, wf: -34, cu: 5, sm: 0.8, mo: 0.35 }],
    [0.44, { hy: 0.02, hz: 0.05, af: 88, ab: 13, el: 16, wf: 20, fg: 16 }],
    [0.56, { hy: -0.02, hz: 0, hp: 0, sp: -4, np: -3, fpR: 20, af: 74, ab: 17, el: 46, pr: 48, wf: -8, sm: 1, mo: 0.6, br: 0.6 }],
    [0.7, { hy: 0, hz: 0, sp: 0, af: 72, ab: 14, el: 40, bx: 0.85, by: 0, bz: -0.5, cu: 0 }],
    [0.9, { hy: 0, hp: 0, sp: 0, np: 0, fzL: 0.14, fpR: 8, afR: 18, abR: 18, elR: 60, prR: 80, afL: 38, abL: 34, elL: 74, prL: 42, wf: 0, bxR: 0.3, byR: 0.7, bzR: -0.15, sm: 0.7, mo: 0.1, br: 0 }] ] }),

  // chin up, hip out, watching the ball spin on one finger
  fingerSpin: compile({ dur: 1.05, add: true, feet: 'plant', h: 0.05, aL: 'hip', keys: [
    [0, { hx: 0, hy: 0, hr: 0, hw: 0, hp: 0, sp: 0, sr: 0, sw: 0, np: 0, nr: 0, nw: 0, lk: 1, fx: [0.24, 0.24], fz: [0.08, -0.05], fy: 0, fp: 0, ks: 8, tpR: 0, ikL: 0, afL: 38, abL: 34, elL: 74, prL: 42, afR: 24, abR: 20, elR: 72, prR: 40, sm: 0.3, br: 0.1, bxR: 0.3, byR: -0.2, bzR: -0.3, cuR: 0 }],
    [0.15, { hy: -0.03, sp: 4, sw: -4, afL: 60, abL: 10, elL: 70, prL: 30, byR: -0.6, tpR: 0.2 }],
    // off hand slaps the spin on
    [0.28, { hy: 0.1, sp: -10, hp: -7, sw: -8, afL: 88, abL: -6, elL: 48, prL: 10, wfL: 10, tpR: 1, afR: 96, abR: 12, elR: 60, prR: 0, wfR: 0, fgR: 6, nw: -14, np: -8, sm: 0.6, lk: 0.6, cuR: 6 }],
    [0.36, { afL: 60, abL: 30, elL: 80, wfL: 40 }],
    [0.45, { hx: 0.06, hy: 0.11, hr: -8, sr: 10, hw: 5, nr: 8, nw: -20, np: -10, ikL: 1, sm: 0.9, br: 0.6, fpR: 0, fxR: 0.3, ksR: 18 }],
    [0.63, { hx: 0.055, hy: 0.1, hr: -8, sr: 9, hw: 5, nr: 4, nw: -20, np: -6, ikL: 1, tpR: 1, lk: 0.6 }],
    [0.76, { hx: 0, hy: -0.04, hr: 0, sr: 0, hw: 0, sp: 6, hp: 2, nr: 0, nw: -8, np: 6, ikL: 0, tpR: 0, afR: 58, abR: 18, elR: 44, prR: 60, wfR: 30, byR: 0.5, lk: 1, cuR: 0 }],
    [1.05, { hy: 0, hp: 0, sp: 0, sw: 0, nw: 0, np: 0, afL: 38, abL: 34, elL: 74, prL: 42, wfL: 0, afR: 18, abR: 18, elR: 60, prR: 80, wfR: 0, sm: 0.6, br: 0, byR: 0.75, bxR: 0.3, bzR: -0.15, ksR: 8 }] ] }),

  // shoulder shimmy, then two rapid crosses
  shakeAndBake: compile({ dur: 0.9, add: true, feet: 'plant', h: 0.035, keys: [
    [0, { hx: 0, hy: 0, hr: 0, hw: 0, sp: 0, sr: 0, sw: 0, nr: 0, nw: 0, cu: 0, fx: [0.3, 0.3], fz: [0.06, 0], fy: 0, fp: 0, ks: 16, afL: 42, abL: 40, elL: 74, prL: 42, afR: 18, abR: 20, elR: 60, prR: 78, sm: 0.4, bxR: 0.4, byR: 0.65, bxL: 0.5, byL: 0.6 }],
    [0.09, { hx: -0.05, hy: -0.02, hr: 6, sr: -17, sw: -13, nr: 7, cuR: -5, cuL: 14, afL: 50 }],
    [0.18, { hx: 0.05, hy: -0.04, hr: -6, sr: 17, sw: 13, nr: -7, cuR: 14, cuL: -5, afL: 36 }],
    [0.27, { hx: -0.11, hy: -0.06, hr: 2, sr: -18, sw: -16, hw: -5, nr: 5, nw: -10, cuR: -4, cuL: 12, fyR: 0.05, fyL: 0, bxR: 0.85, byR: 0.5 }],
    [0.33, { fxR: 0.46, fyR: 0 }],
    [0.44, { hx: 0.02, hy: -0.12, hr: 5, sr: 6, sw: 14, hw: 8, sp: 11, nr: 0, nw: 6, cu: 0, fyL: 0.05, afR: 26, abR: 4, elR: 28, prR: 60, wfR: 24, afL: 20, abL: 26, elL: 48, prL: 72, fpR: 20 }],
    [0.55, { hx: 0.13, hy: -0.1, hr: 6, sr: 15, sw: 18, hw: 9, sp: 9, fxL: 0.46, fyL: 0, bxL: 0.85, byL: 0.5, wfR: 0, afR: 30, abR: 24, elR: 52, prR: 72 }],
    [0.68, { hx: -0.02, hy: -0.13, hr: -5, sr: -6, sw: -12, hw: -8, sp: 12, fpL: 20, fyR: 0.045, afL: 26, abL: 4, elL: 28, prL: 60, wfL: 24 }],
    [0.79, { hx: -0.12, hy: -0.09, hr: -6, sr: -14, sw: -16, hw: -8, sp: 9, fxR: 0.44, fyR: 0, fpL: 34 }],
    [0.9, { hx: -0.04, hy: -0.02, hr: -1, sr: -3, sw: -3, hw: -2, sp: 2, fpL: 10, fpR: 0, sm: 0.6, afL: 38, abL: 34, elL: 74, prL: 42, wfL: 0, afR: 18, abR: 18, elR: 60, prR: 80, bxR: 0.3, byR: 0.7, nw: 0 }] ] }),

  // ---------------------------------------------------------------- passing and catching
  pass: compile({ dur: 0.36, key: 0.13, feet: 'plant', h: 0.03, keys: [
    [0, { hy: -0.07, hz: -0.02, hp: 6, sp: 10, sw: 0, hw: 0, np: 0, fx: [0.2, 0.22], fz: [0.08, -0.1], fy: 0, fp: 0, af: 38, ab: 24, el: 104, pr: 50, wf: -20, cu: 4, bx: 0.8, by: 0.1, bz: -0.6, mo: 0 }],
    [0.05, { hy: -0.1, hz: -0.03, hp: 4, sp: 5, fyL: 0.05, af: 30, ab: 30, el: 116 }],
    // step into it, thumbs snap down
    [0.13, { hy: -0.09, hz: 0.09, hp: 9, sp: 16, np: -8, fzL: 0.46, fyL: 0, fpR: 26, af: 88, ab: 6, el: 8, pr: 92, wf: -30, cu: 2, mo: 0.3 }],
    [0.2, { hz: 0.1, sp: 18, fpR: 38, af: 90, ab: 9, el: 4, pr: 132, wf: 20, fg: 8 }],
    [0.36, { hy: -0.05, hz: 0.03, hp: 5, sp: 8, np: 0, fpR: 15, fzL: 0.34, af: 58, ab: 18, el: 36, pr: 70, wf: 6, fg: 22, mo: 0 }] ] }),
  passOop: compile({ dur: 0.5, key: 0.2, feet: 'plant', h: 0.035, keys: [
    [0, { hy: -0.07, hp: 6, sp: 10, np: 0, fx: [0.22, 0.24], fz: [0.08, -0.08], fy: 0, fp: 0, af: 34, ab: 24, el: 96, pr: 30, wf: -10, bx: 0.75, by: -0.35, bz: -0.3, cu: 0, mo: 0 }],
    [0.09, { hy: -0.2, hp: 12, sp: 18, np: -14, af: 24, ab: 22, el: 72, by: -0.7 }],
    [0.2, { hy: 0.02, hp: -3, sp: -9, np: -14, fp: 34, af: 148, ab: 10, el: 14, pr: 40, wf: -16, cu: 14, mo: 0.6 }],
    [0.3, { hy: 0.03, hp: -4, sp: -12, np: -10, fp: 44, af: 168, ab: 12, el: 6, pr: 70, wf: 26, fg: 12, cu: 18 }],
    [0.5, { hy: -0.03, hp: 1, sp: 0, np: -4, fp: 6, af: 96, ab: 24, el: 30, pr: 40, wf: 10, fg: 24, cu: 2, mo: 0.1 }] ] }),
  catch: compile({ dur: 0.2, feet: 'plant', h: 0.03, add: true, keys: [
    [0, { sp: -2, hp: -2, hz: 0, hy: 0, cu: 6, af: 74, ab: 12, el: 38, pr: 30, wf: -18, bx: 0.85, by: 0, bz: 0.3 }],
    [0.08, { sp: 6, hp: 3, hz: -0.04, hy: -0.04, cu: 2, af: 56, ab: 18, el: 72 }],
    [0.2, { sp: 2, hp: 0, hz: 0, hy: 0, cu: 0, af: 34, ab: 24, el: 94, wf: 0, bz: -0.3 }] ] }),
  pickup: compile({ dur: 0.34, key: 0.16, feet: 'plant', h: 0.035, keys: [
    [0, { hy: -0.1, hz: -0.02, hp: 14, sp: 20, np: 4, fx: [0.24, 0.24], fz: [0.14, -0.1], fy: 0, fp: 0, ks: 18, af: 44, ab: 16, el: 40, pr: 10, wf: -6, bx: 0.95, by: 0, bz: 0 }],
    [0.14, { hy: -0.42, hz: -0.14, hp: 38, sp: 50, np: -20, fpR: 34, ks: 26, af: 72, ab: 12, el: 12, bx: 0.95, by: -0.1 }],
    [0.19, { hy: -0.4, hz: -0.12, hp: 36, sp: 46, np: -22, by: -0.3 }],
    [0.34, { hy: -0.12, hz: 0, hp: 10, sp: 14, np: 0, fpR: 8, ks: 14, af: 32, ab: 24, el: 92, by: 0, bz: -0.3 }] ] }),
  rebound: compile({ dur: 0.75, key: 0.32, feet: 'plant', h: 0.035, keys: [
    [0, { hy: -0.12, hp: 12, sp: 12, np: -18, fx: 0.24, fz: [0.06, -0.06], fp: 0, af: 60, ab: 26, el: 60, pr: 20, cu: 0, tf: [24, 14], kn: [40, 34], ts: 8, an: 34, bx: 0.95, by: -0.15, bz: -0.1, mo: 0, br: 0 }],
    [0.09, { hy: -0.22, hp: 18, sp: 18, af: 20, ab: 30, el: 50 }],
    [0.2, { hy: 0, hp: -3, sp: -8, fp: 45, np: -16, af: 158, ab: 12, el: 22, cu: 14, tf: [10, -6], kn: [24, 40], an: 44, mo: 0.4 }],
    [0.32, { hp: -6, sp: -14, np: -12, af: 176, ab: 9, el: 6, pr: 10, cu: 22, tf: [20, -14], kn: [48, 66], ts: 14, mo: 0.7, br: -0.4 }],
    // rip it down to the chin, elbows out
    [0.46, { hp: 6, sp: 14, sw: 8, np: 4, af: 120, ab: 26, el: 74, cu: 12, tf: [38, 20], kn: [64, 58], ts: 24, mo: 0.8 }],
    [0.6, { hy: -0.14, hp: 10, sp: 14, sw: -4, np: -2, af: 48, ab: 50, el: 116, ep: 34, cu: 8, tf: [22, 14], kn: [30, 26], ts: 22, an: 20, fx: 0.36, fp: 0, mo: 0.3 }],
    [0.75, { hy: -0.1, hp: 8, sp: 10, sw: 0, np: 0, fx: 0.3, af: 32, ab: 30, el: 96, ep: 12, cu: 0, mo: 0, br: 0 }] ] }),

  // ---------------------------------------------------------------- shots
  jumper: compile({ dur: 1.0, key: 0.46, feet: 'plant', h: 0.04, keys: [
    [0, { hx: 0, hy: -0.1, hz: 0, hp: 7, sp: 10, sr: 0, sw: 0, hw: -4, np: 0, fx: 0.2, fz: [-0.05, 0.08], fw: 5, fy: 0, fp: 0, ks: 6, af: [34, 36], ab: [22, 14], el: [92, 100], pr: [10, 40], wf: 0, cu: 0, tf: 12, kn: 20, ts: 3, an: 30, bxL: 0.95, byL: 0.1, bzL: -0.1, bxR: 0.35, byR: -0.1, bzR: -0.8, mo: 0, br: -0.1, sm: 0 }],
    // dip
    [0.12, { hy: -0.21, hz: -0.02, hp: 13, sp: 13, np: -10, af: [30, 26], el: [88, 100] }],
    // up through the set point
    [0.3, { hy: -0.02, hz: 0, hp: 0, sp: -1, np: -7, fp: 34, af: [112, 104], ab: [18, 6], el: [78, 98], cu: 8, bxL: 0.95, byL: 0.05, bzL: -0.05, bxR: 0.12, byR: -0.65, bzR: -0.7, tf: [12, 7], kn: [26, 22], an: 42, br: -0.25 }],
    [0.4, { hp: -3, sp: -5, fp: 52, af: [132, 144], ab: [16, 3], el: [52, 44], pr: [8, 78], wfR: -46, cu: [6, 15], byR: -0.6, bzR: -0.75, tf: [6, -2], kn: [14, 20], an: 48 }],
    // release: elbow snaps straight, wrist folds over
    [0.47, { hy: 0, hp: -4, sp: -6, sr: 3, np: -5, af: [134, 156], ab: [20, 2], el: [44, 5], pr: [4, 90], wfR: 20, fgR: 14, cu: [4, 22], tf: [4, -7], kn: [10, 22], mo: 0.15 }],
    [0.56, { af: [122, 158], ab: [26, 2], el: [46, 3], wf: [4, 78], fg: [18, 22], tf: [5, -9], kn: [12, 26], an: 44 }],
    // hold the goose neck and admire it
    [0.78, { hy: -0.02, hp: -1, sp: -3, sr: 3, np: -5, af: [84, 156], ab: [30, 3], el: [56, 5], wf: [6, 74], fgR: 22, cu: [0, 20], fp: 0, tf: [10, 5], kn: [16, 14], an: 34, sm: 0.1 }],
    [1.0, { hy: -0.04, hp: 2, sp: 1, sr: 0, hw: 0, np: -3, af: [30, 118], ab: [20, 10], el: [40, 26], wf: [6, 52], cu: [0, 8], tf: 10, kn: 14, an: 20, mo: 0, br: 0 }] ] }),
  fadeaway: compile({ dur: 1.0, key: 0.46, add: false, feet: 'plant', h: 0.04, keys: [
    [0, { hy: -0.1, hz: 0, hp: 7, sp: 10, sw: 0, hw: -4, np: 0, fx: 0.2, fz: [-0.05, 0.08], fw: 5, fy: 0, fp: 0, ks: 6, af: [34, 36], ab: [22, 14], el: [92, 100], pr: [10, 40], wf: 0, cu: 0, tf: 12, kn: 20, ts: 3, an: 30, bxL: 0.95, byL: 0.1, bzL: -0.1, bxR: 0.35, byR: -0.1, bzR: -0.8, mo: 0 }],
    [0.12, { hy: -0.21, hz: -0.03, hp: 13, sp: 12, np: -10, af: [30, 26] }],
    [0.3, { hy: -0.02, hp: -8, sp: -6, np: 2, fp: 34, af: [116, 110], ab: [18, 6], el: [78, 98], cu: 8, bxR: 0.12, byR: -0.65, bzR: -0.7, tf: [26, 18], kn: [28, 40], an: 42 }],
    [0.4, { hp: -14, sp: -8, fp: 52, af: [136, 150], ab: [16, 3], el: [52, 44], pr: [8, 78], wfR: -46, cu: [6, 15], byR: -0.6, bzR: -0.75, tf: [44, 26], kn: [36, 60], an: 40 }],
    [0.47, { hy: 0, hp: -15, sp: -8, np: 5, af: [138, 162], ab: [20, 2], el: [44, 5], pr: [4, 90], wfR: 20, fgR: 14, cu: [4, 22], tf: [52, 26], kn: [34, 70] }],
    [0.56, { af: [122, 164], ab: [30, 2], el: [46, 3], wf: [4, 78], fg: [18, 22], tf: [50, 22], kn: [30, 66], mo: 0.3 }],
    [0.8, { hy: -0.03, hp: -2, sp: 2, np: -4, af: [70, 156], ab: [40, 3], el: [50, 6], wf: [6, 72], cu: [0, 18], fp: 0, tf: [18, 6], kn: [18, 20], an: 26 }],
    [1.0, { hy: -0.05, hp: 3, sp: 3, np: -3, af: [30, 116], ab: [22, 10], el: [40, 26], wf: [6, 50], cu: [0, 8], tf: 10, kn: 14, an: 20, mo: 0 }] ] }),
  // the flaming long shot: deeper load, knees kick up behind, hangs in the air with the wrist frozen
  sigShot: compile({ dur: 1.0, key: 0.46, feet: 'plant', h: 0.04, keys: [
    [0, { hy: -0.12, hz: 0, hp: 9, sp: 12, sr: 0, sw: 0, hw: -4, np: 0, fx: 0.24, fz: [-0.05, 0.08], fw: 8, fy: 0, fp: 0, ks: 10, af: [34, 36], ab: [22, 14], el: [92, 100], pr: [10, 40], wf: 0, cu: 0, tf: 14, kn: 24, ts: 6, an: 30, bxL: 0.95, byL: 0.1, bzL: -0.1, bxR: 0.35, byR: -0.1, bzR: -0.8, mo: 0, br: -0.3, sm: 0 }],
    [0.13, { hy: -0.32, hz: -0.04, hp: 20, sp: 18, np: -20, af: [26, 20], el: [84, 96], br: -0.8 }],
    [0.3, { hy: 0, hp: -6, sp: -8, np: -4, fp: 48, af: [114, 108], ab: [18, 6], el: [78, 96], cu: 10, bxR: 0.12, byR: -0.65, bzR: -0.7, tf: [-4, -14], kn: [50, 62], ts: 8, an: 46, mo: 0.3 }],
    [0.4, { hp: -10, sp: -14, af: [134, 150], ab: [16, 3], el: [52, 44], pr: [8, 78], wfR: -46, cu: [6, 16], byR: -0.6, bzR: -0.75, tf: [-16, -26], kn: [88, 98], an: 48 }],
    [0.47, { hp: -10, sp: -14, sr: 4, np: -2, af: [138, 162], ab: [24, 2], el: [40, 4], pr: [4, 90], wfR: 22, fgR: 14, cu: [4, 24], tf: [-18, -28], kn: [92, 102], mo: 0.7 }],
    [0.56, { af: [126, 166], ab: [38, 2], el: [30, 3], wf: [-10, 80], fg: [8, 22], tf: [-10, -18], kn: [70, 78], sm: 0.6 }],
    [0.78, { hy: -0.03, hp: -2, sp: -4, sr: 3, np: -6, af: [96, 162], ab: [52, 3], el: [26, 4], wf: [-6, 78], cu: [2, 20], fp: 0, tf: [12, 4], kn: [18, 16], an: 34, mo: 0.4, sm: 0.9 }],
    [1.0, { hy: -0.05, hp: 2, sp: 1, sr: 0, hw: 0, np: -3, af: [30, 130], ab: [22, 8], el: [40, 18], wf: [0, 56], cu: [0, 10], tf: 10, kn: 14, an: 20, mo: 0, br: 0 }] ] }),
  layup: compile({ dur: 0.8, key: 0.42, feet: 'plant', h: 0.04, keys: [
    [0, { hy: -0.08, hp: 9, sp: 12, sr: 0, sw: 0, np: -6, fx: 0.16, fz: [0.2, -0.2], fy: 0, fp: 0, af: [40, 36], ab: [20, 16], el: [84, 92], pr: [20, 30], wf: 0, cu: 0, tf: [6, 30], kn: [16, 50], ts: 3, an: 32, bxL: 0.9, byL: 0.1, bxR: 0.6, byR: -0.2, bzR: -0.5, mo: 0 }],
    [0.13, { hy: -0.14, hp: 12, sp: 12, np: -14, tf: [4, 50], kn: [10, 80], fp: [20, 10] }],
    // off the left foot, right knee drives
    [0.28, { hy: 0, hp: 0, sp: -4, sr: 4, np: -14, fp: 50, af: [94, 112], ab: [36, 8], el: [66, 60], pr: [40, 20], cu: [4, 12], tf: [-8, 88], kn: [14, 102], an: [48, 20], bxR: 0.25, byR: -0.85, bzR: -0.35 }],
    [0.42, { hp: -4, sp: -8, sr: 9, sw: 12, np: -12, af: [76, 168], ab: [58, 4], el: [54, 10], pr: [40, 70], wfR: -34, cu: [2, 24], tf: [-16, 78], kn: [30, 96], an: [46, 24], byR: -0.8, bzR: -0.45, mo: 0.3 }],
    [0.5, { sr: 10, sw: 14, af: [66, 172], ab: [64, 2], el: [50, 4], wfR: 26, fgR: 16, tf: [-10, 62], kn: [36, 84] }],
    [0.66, { hp: 3, sp: 3, sr: 3, sw: 4, np: -8, af: [36, 124], ab: [48, 14], el: [50, 34], wfR: 34, cu: [0, 8], tf: [14, 26], kn: [26, 36], an: 26, fp: 0 }],
    [0.8, { hy: -0.08, hp: 6, sp: 7, sr: 0, sw: 0, np: -4, af: [20, 54], ab: [30, 24], el: [44, 50], wfR: 10, tf: [14, 10], kn: [18, 18], an: 18, mo: 0 }] ] }),

  // ---------------------------------------------------------------- defence
  block: compile({ dur: 0.8, key: 0.24, feet: 'plant', h: 0.028, keys: [
    [0, { hy: -0.16, hp: 12, sp: 12, sr: 0, sw: 0, np: -16, fx: 0.24, fz: [0.1, -0.1], fp: 0, af: [30, 50], ab: [34, 24], el: [60, 80], pr: [40, 60], wf: 0, cu: 0, tf: [14, 6], kn: [30, 26], ts: 5, an: 36, mo: 0, br: -0.3 }],
    [0.07, { hy: -0.23, hp: 14, sp: 10, sw: -10, af: [6, 70], el: [46, 104] }],
    [0.16, { hy: 0, hp: -3, sp: -8, sw: -16, sr: 6, fp: 48, af: [40, 138], ab: [48, 20], el: [50, 62], cu: [0, 16], tf: [-6, 24], kn: [30, 48] }],
    // full stretch
    [0.24, { hp: -6, sp: -13, sr: 14, sw: 2, np: -14, af: [24, 176], ab: [62, 6], el: [46, 3], pr: [40, 92], wf: [0, -20], fgR: 0, cu: [-4, 28], tf: [-14, 20], kn: [36, 60], an: 46, mo: 0.8, br: -0.6 }],
    // swat through it
    [0.34, { hp: 2, sp: 10, sr: 8, sw: 24, np: -4, af: [6, 128], ab: [58, -10], el: [44, 10], wfR: 48, cu: [0, 18], tf: [4, 26], kn: [56, 52], mo: 0.9 }],
    [0.48, { hp: 4, sp: 12, sr: 2, sw: 18, af: [22, 66], ab: [50, -4], el: [48, 26], wfR: 30, cu: 4, tf: [18, 16], kn: [34, 30], an: 24, fp: 0 }],
    [0.8, { hy: -0.1, hp: 6, sp: 8, sr: 0, sw: 0, np: 0, af: 28, ab: 34, el: 56, pr: 40, wfR: 0, cu: 0, tf: 12, kn: 18, an: 18, mo: 0.1, br: 0 }] ] }),
  // lunge and rake across the ball
  steal: compile({ dur: 0.42, key: 0.15, feet: 'plant', h: 0.026, keys: [
    [0, { hx: 0, hy: -0.18, hz: -0.02, hp: 14, sp: 16, sr: 0, sw: -8, hw: -4, np: -8, nw: 0, fx: [0.32, 0.32], fz: [0.05, 0.02], fy: 0, fp: 0, ks: 16, af: [34, 24], ab: [48, 54], el: [60, 60], pr: [40, 20], wf: 0, cu: 0, br: -0.4, mo: 0 }],
    [0.06, { hy: -0.2, hz: -0.02, sw: -26, hw: -10, sr: -7, fyR: 0.06, afR: 14, abR: 62, elR: 48 }],
    [0.15, { hx: 0.04, hy: -0.3, hz: 0.22, hp: 22, sp: 24, sr: 4, sw: 14, hw: 16, np: -20, fxR: 0.2, fzR: 0.66, fyR: 0, fpL: 40, af: [-8, 100], ab: [58, 8], el: [34, 5], prR: 24, wfR: -8, fgR: 4, cuR: 8, mo: 0.4 }],
    [0.22, { hx: 0.07, hy: -0.29, hz: 0.22, sw: 32, hw: 22, sr: 8, af: [-20, 92], ab: [54, -30], el: [40, 14], wfR: 38, prR: 40, fpL: 48 }],
    [0.42, { hx: 0, hy: -0.19, hz: 0, hp: 13, sp: 15, sr: 0, sw: 0, hw: 0, np: -6, fzR: 0.2, fxR: 0.3, fyR: 0, fpL: 8, af: [36, 38], ab: [50, 40], el: [58, 60], prR: 34, wfR: -14, cuR: 0, mo: 0 }] ] }),
  // hip check, hands innocent
  shove: compile({ dur: 0.5, key: 0.16, feet: 'plant', h: 0.03, keys: [
    [0, { hx: 0, hy: -0.13, hr: 0, hw: 0, hp: 6, sp: 9, sr: 0, sw: 0, nw: 0, nr: 0, fx: [0.24, 0.24], fz: 0, fy: 0, fp: 0, ks: 12, af: 32, ab: 24, el: 96, pr: 20, fg: 60, cu: 0, br: -0.2, sm: 0 }],
    [0.07, { hx: -0.16, hy: -0.2, hr: 8, sr: 0, sw: -8, fyL: 0.05, cu: 6 }],
    [0.16, { hx: 0.33, hy: -0.12, hr: -20, hw: -14, sr: 26, sw: 2, nw: 16, nr: -8, fxL: 0.52, fyL: 0, fpR: 36, af: 44, ab: 30, el: 118, cu: 14, br: -0.5, sm: 0.3 }],
    [0.26, { hx: 0.24, hy: -0.1, hr: -14, sr: 16, nw: 14, af: 52, ab: 44, el: 112, pr: 10, fg: 10, cu: 12, sm: 0.8, br: 0.6 }],
    [0.5, { hx: 0, hy: -0.06, hr: 0, hw: 0, sr: 0, sw: 0, nw: 0, nr: 0, hp: 4, sp: 5, fpR: 6, fxL: 0.34, af: 30, ab: 28, el: 70, fg: 20, cu: 0, sm: 0.4, br: 0 }] ] }),

  // ---------------------------------------------------------------- reactions
  stumble: compile({ dur: 0.75, feet: 'plant', h: 0.03, keys: [
    [0, { hx: 0, hy: -0.1, hz: 0, hp: 4, hr: 0, sp: 4, sr: 0, sw: 0, np: 0, nr: 0, fx: [0.2, 0.2], fz: [0, 0], fy: 0, fp: 0, ks: 8, af: [24, 24], ab: [30, 30], el: [40, 40], pr: 30, fg: 10, cu: 0, mo: 0, br: 0, bl: 0 }],
    // knocked off line: far arm flies up, feet cross under
    [0.12, { hx: 0.16, hy: -0.12, hz: -0.05, hp: -6, hr: 12, sp: -8, sr: 17, sw: 12, np: 8, nr: -12, fyR: 0.09, fxR: -0.05, fzR: 0.12, af: [70, 30], ab: [84, 96], el: [26, 40], cu: 12, mo: 0.8, br: 0.9 }],
    [0.22, { fyR: 0, fxR: -0.12, fzR: 0.14, fyL: 0 }],
    [0.3, { hx: 0.1, hy: -0.2, hz: 0, hp: 14, hr: -4, sp: 16, sr: -10, sw: -12, np: -10, nr: 8, fyL: 0.09, fxL: 0.42, fzL: 0.04, af: [150, -34], ab: [54, 60], el: [30, 24] }],
    [0.4, { fyL: 0, fxL: 0.5, fpR: 20 }],
    [0.48, { hx: 0.04, hy: -0.17, hp: 10, hr: 3, sp: 6, sr: 9, sw: 4, nr: -4, np: 0, fyR: 0.05, fxR: 0.2, fzR: -0.08, fpR: 0, af: [30, 100], ab: [66, 52], el: [36, 44], cu: 5, mo: 0.5 }],
    [0.58, { fyR: 0, fxR: 0.3 }],
    [0.75, { hx: 0, hy: -0.08, hp: 5, hr: 0, sp: 7, sr: 0, sw: 0, nr: 0, fx: [0.32, 0.28], fzL: 0, fzR: -0.05, af: [28, 30], ab: [34, 32], el: 46, cu: 0, mo: 0.1, br: 0.2 }] ] }),

  // legs tie themselves in a knot, arms windmill, sits down hard, shakes it off, gets up
  ankleBreak: compile({ dur: 1.7, key: 0.45, feet: 'plant', h: 0.035, aL: 'floorBack', aR: 'floorBack', keys: [
    [0, { hx: 0, hy: -0.16, hz: 0, hp: 10, hr: 0, hw: 0, sp: 12, sr: 0, sw: 0, np: 0, nr: 0, nw: 0, lk: 1, fx: [0.28, 0.28], fz: [0.02, 0], fy: 0, fw: 10, fp: 0, ks: 12, af: [40, 30], ab: [46, 46], el: [50, 50], pr: 30, fg: 8, cu: 0, ik: 0, mo: 0, br: 0, sm: 0, bl: 0 }],
    // bites on the fake: lunges left, the other leg cuts across
    [0.1, { hx: 0.14, hy: -0.2, hr: 9, sr: 10, sw: 14, fxL: 0.44, fyL: 0.0, fyR: 0.08, fxR: 0.05, fzR: 0.14, af: [70, 10], ab: [70, 80], el: [30, 30], mo: 0.4, br: 0.7 }],
    [0.2, { hx: 0.16, hy: -0.18, hr: -6, hp: 2, sp: 2, sr: -14, sw: -22, hw: -14, fxR: 0.3, fzR: 0.26, fyR: 0, fpR: 0, fwR: -24, fpL: 40, af: [152, -30], ab: [50, 66], el: [20, 24], cu: 14, mo: 0.9, nr: 8 }],
    [0.3, { hx: 0.1, hy: -0.3, hz: -0.14, hp: -16, hr: -12, sp: 14, sr: -12, sw: 10, hw: -6, fyL: 0.1, fxL: 0.16, fzL: 0.24, fpL: 0, ks: 20, af: [230, 88], ab: [46, 72], el: [22, 22], np: 12, ik: 0 }],
    // timber
    [0.4, { hx: 0.02, hy: -0.7, hz: -0.42, hp: -26, hr: -4, sp: 24, sr: -3, fxL: 0.26, fzL: 0.36, fyL: 0.2, fyR: 0.1, fxR: 0.24, fzR: 0.4, af: [312, 330], ab: [40, 40], el: [20, 20], ik: 0.2, np: 14, mo: 1, br: 1, fw: 14 }],
    [0.46, { hy: -0.94, hz: -0.46, hp: -30, hr: 0, sp: 30, sr: 0, sw: 0, hw: 0, fyL: 0.42, fyR: 0.3, fz: [0.5, 0.46], fp: -30, ik: 1, np: 20, af: [320, 330] }],
    // legs flop down, a little bounce
    [0.56, { hy: -0.89, hz: -0.46, hp: -34, sp: 22, np: 0, fyL: 0.24, fyR: 0.14, fz: [0.56, 0.5], bl: 0.8, cu: 18 }],
    [0.68, { hy: -0.94, hz: -0.46, hp: -30, sp: 26, np: 12, fy: 0, fz: [0.42, 0.34], fx: [0.3, 0.26], fp: 0, ks: 16, cu: 10, mo: 0.6, bl: 0.1, nw: 0 }],
    // did that just happen
    [0.8, { nw: 22, np: 6, br: 0.8 }], [0.92, { nw: -24, np: 8, mo: 0.3, bl: 0.6 }], [1.02, { hy: -0.93, hz: -0.44, hp: -26, sp: 26, nw: 10, bl: 0, br: -0.2, ikL: 1, ikR: 1, fz: [0.4, 0.3], fy: 0 }],
    // rolls over his feet and pushes up
    [1.14, { hy: -0.8, hz: -0.26, hp: 6, sp: 34, sw: 12, nw: 0, np: -10, fzL: 0.2, fyL: 0.03, fzR: 0.12, fyR: 0.0, ikL: 0.0, ikR: 1, afL: 420, abL: 24, elL: 40, cu: 0 }],
    [1.28, { hy: -0.5, hz: -0.08, hp: 30, sp: 36, sw: 4, np: -22, fzL: 0.14, fyL: 0, ikR: 0, afR: 350, abR: 30, elR: 40, afL: 410, fpR: 24, mo: 0.2 }],
    [1.46, { hy: -0.2, hz: 0, hp: 16, sp: 18, sw: 0, np: -4, fxL: 0.28, fxR: 0.26, fpR: 0, afR: 388, afL: 392, ab: 34, el: 52, mo: 0.1 }],
    [1.7, { hy: -0.12, hp: 9, sp: 10, np: 0, afR: 390, afL: 390, ab: 38, el: 54, fz: [0.05, -0.02], ks: 10, br: -0.1, mo: 0 }] ] }),

  shotBlocked: compile({ dur: 0.55, feet: 'plant', h: 0.028, keys: [
    [0, { hy: -0.04, hz: 0, hp: 0, sp: -4, sr: 0, sw: 0, np: -6, nw: 0, fx: 0.22, fz: [0.05, -0.05], fp: 0, af: [120, 150], ab: [20, 8], el: [50, 20], pr: [20, 80], wf: [0, 30], cu: [6, 14], tf: [16, 6], kn: [26, 24], an: 28, mo: 0.2, br: 0.2 }],
    // the hand is driven back over the shoulder
    [0.09, { hz: -0.05, hp: -7, sp: -16, sr: -9, sw: -22, np: 8, nw: -12, af: [104, 178], ab: [40, 34], el: [58, 54], wf: [-10, -58], cu: 14, tf: [34, 20], kn: [50, 46], mo: 0.9, br: 1 }],
    [0.24, { hy: -0.1, hz: -0.04, hp: 2, sp: 2, sr: -4, sw: -10, np: 0, nw: -20, af: [54, 108], ab: [52, 46], el: [50, 60], wf: [0, -10], cu: 6, tf: [20, 12], kn: [28, 26] }],
    [0.55, { hy: -0.05, hz: 0, hp: 3, sp: 8, sr: 0, sw: 0, np: 6, nw: 0, af: [20, 24], ab: 26, el: 34, wf: 0, cu: -4, tf: 10, kn: 16, an: 18, mo: 0.2, br: 0.4 }] ] }),
  // comes down with the shooting hand still in the cookie jar
  landShot: compile({ dur: 0.22, feet: 'plant', h: 0.05, keys: [
    [0, { hy: -0.03, hp: 1, sp: 0, np: -5, fx: 0.24, fz: [0.02, 0.04], fp: 0, fy: 0, ks: 8, af: [70, 154], ab: [30, 4], el: [52, 6], pr: [20, 90], wf: [4, 72], fg: [20, 24], cu: [0, 16], sm: 0.2 }],
    [0.09, { hy: -0.08, hp: 4, sp: 4, af: [48, 148], elR: 8 }], [0.22, { hy: -0.04, hp: 3, sp: 3, np: -4, af: [22, 118], ab: [22, 10], el: [40, 24], wf: [4, 56], cu: [0, 9] }] ] }),
  // hands straight up, feet sliding: the wall
  contest: compile({ dur: 1.1, loop: true, h: 0.05, keys: [
    [0, { hp: 6, sp: 2, np: -8, af: [158, 164], ab: [16, 14], el: [14, 8], pr: [84, 84], at: 0, wf: -8, fg: 4, cu: 20, sr: 2, mo: 0.2, br: -0.4, hy: -0.12 }], [0.28, { af: [168, 154], el: [6, 16], sr: -3 }], [0.55, { af: [154, 168], el: [16, 6], sr: 3, hy: -0.1 }], [0.83, { af: [166, 158], el: [8, 14], sr: -2 }] ] }),
  land: compile({ dur: 0.22, add: true, feet: 'plant', h: 0.045, keys: [
    [0, { hy: 0, hp: 0, sp: 0, fx: 0.27, fz: [0.04, -0.03], fp: 0, fy: 0, ks: 12, ab: 44, af: 24, el: 38 }], [0.08, { hy: -0.05, hp: 4, sp: 6, ab: 36, af: 10, el: 44 }], [0.22, { hy: 0, hp: 0, sp: 0, ab: 20, af: 10, el: 34 }] ] }),
};
