// Places on the body where a hand can rest. Written for the LEFT hand (+x = outwards from the left side), mirrored for the right.
// p = palm contact point relative to a bone, n = direction the back of the hand faces, f = where the fingers point (same bone's axes).
import type { Body } from '../data/roster';
import type { Geo } from '../sim/geo';
import { B, type Skel } from './skel';

type P3 = readonly [number, number, number];
export interface Anchor { b: [number, number]; p: P3; n: P3; f: P3 }

export function bakeAnchors(body: Body, K: Skel, g: Geo): Record<string, Anchor> {
  const H = body.height, hh = body.headH, j = K.rig.joints, sw = body.shoulderW, shOff = j.armL[1] - j.chest[1], front = g.front + 0.01 * H, hl = body.handLen;
  const one = (bone: number, p: P3, n: P3, f: P3): Anchor => ({ b: [bone, bone], p, n, f });
  return {
    hip: one(B.hips, [g.side + 0.012 * H, 0.05 * H, 0.012 * H], [0.93, 0.22, 0.1], [-0.1, -0.6, 0.75]),
    hipBack: one(B.hips, [g.side + 0.006 * H, 0.045 * H, -0.02 * H], [0.8, 0.3, -0.5], [-0.2, -0.8, -0.4]),
    ear: one(B.head, [0.4 * hh, 0.36 * hh, -0.02 * hh], [0.98, 0, -0.1], [-0.05, 0.86, -0.4]),
    earCup: one(B.head, [0.47 * hh, 0.36 * hh, -0.02 * hh], [0.42, 0.05, -0.9], [0.25, 0.95, 0.15]),
    glasses: one(B.head, [0.4 * hh, 0.4 * hh - 0.3 * hl, 0.34 * hh], [0.9, -0.1, 0.35], [-0.22, 0.95, 0.12]),
    chin: one(B.head, [0.05 * hh, -0.16 * hh, 0.3 * hh], [0.15, -0.85, 0.5], [-0.75, 0.25, 0.3]),
    collar: one(B.chest, [0.05 * H, shOff - 0.012 * H, front * 0.85], [0.45, -0.15, 0.85], [-0.45, 0.85, 0.1]),
    // crossed arms: hand lies on the opposite upper arm
    cross: one(B.chest, [-0.42 * sw, shOff - 0.5 * K.ua, front + 0.02 * H], [-0.35, 0.25, 0.9], [-0.92, 0.35, 0]),
    tuck: one(B.chest, [-0.3 * sw, shOff - 0.62 * K.ua, front + 0.005 * H], [-0.1, -0.1, 0.98], [-0.95, 0.1, -0.2]),
    brush: one(B.chest, [-0.5 * sw, shOff + 0.045 * H, 0.02 * H], [-0.1, 0.95, 0.28], [-0.8, -0.05, -0.55]),
    heart: one(B.chest, [0.02 * H, shOff - 0.085 * H, front + 0.004 * H], [0, 0.05, 1], [-0.95, 0.25, 0]),
    belly: one(B.spine, [0.02 * H, 0.01 * H, front + body.belly * 0.02 * H], [0.1, 0.05, 1], [-0.95, -0.12, 0]),
    knee: { b: [B.shinL, B.shinR], p: [0.012 * H, 0.03 * H, 0.05 * H], n: [0.25, 0.55, 0.8], f: [-0.35, -0.7, 0.5] },
    floorBack: one(B.root, [0.3 * H, 0.012 * H, -0.2 * H], [0.1, 1, 0.1], [0.75, 0, -0.65]),
    floorSide: one(B.root, [0.26 * H, 0.012 * H, 0.02 * H], [0.1, 1, 0], [0.8, 0, 0.6]),
    clap: one(B.chest, [0.004 * H, shOff - 0.07 * H, 0.17 * H + g.front], [0.97, 0.1, -0.1], [-0.05, 0.62, 0.78]),
    face: one(B.head, [0.14 * hh, 0.26 * hh, 0.48 * hh], [0.3, -0.1, 0.95], [-0.25, 0.95, 0.1]),
    top: one(B.head, [0.2 * hh, 0.88 * hh, 0.02 * hh], [0.35, 0.9, 0], [-0.9, 0.25, -0.3]),
    mouth: one(B.head, [0.24 * hh, 0.1 * hh, 0.5 * hh], [0.85, -0.1, 0.3], [-0.1, 0.75, 0.6]),
    lap: { b: [B.shinL, B.shinR], p: [0.0, 0.055 * H, -0.03 * H], n: [0, 1, 0.1], f: [-0.3, -0.1, 0.95] },
  };
}
