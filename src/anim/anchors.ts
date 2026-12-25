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
  // Drinking: the grip of a cup or bottle, worked out backwards from the lips so the rim always meets the mouth. `up` = the way its top points
  // (sideways symmetric), r and h = its size (PROP_SIZE), e = how much of the rim edge is used (1 cup, 0 bottle teat). The thumb side is the top.
  const lips: P3 = [0, 0.095 * hh, 0.425 * hh], drink = (deg: number, r: number, h: number, e: number): Anchor => {
    const a = deg * Math.PI / 180, uy = Math.cos(a), uz = -Math.sin(a), k = h / 2; return one(B.head, [r, lips[1] - uy * k - uz * r * e, lips[2] - uz * k + uy * r * e], [1, 0, 0], [0, -uz, uy]);
  };
  return {
    // cup against the lips, tilted a little / to the last drop; bottle in the mouth, level-ish / tipped right up
    sip: drink(28, 0.045, 0.135, 1), sipUp: drink(62, 0.045, 0.135, 1), drink: drink(108, 0.3 * hl, 1.5 * hl, 0), drinkUp: drink(138, 0.3 * hl, 1.5 * hl, 0),
    // a screen held up in front: palm and screen face the eyes, thumb side up. `film` = out at arm's length. `callEar` = phone at the ear
    screen: one(B.chest, [0.07 * H, shOff - 0.015 * H, front + 0.15 * H], [0.25, -0.35, 0.9], [-0.9, 0.3, 0.2]),
    screenLow: one(B.chest, [0.065 * H, shOff - 0.1 * H, front + 0.12 * H], [0.2, -0.62, 0.76], [-0.9, 0.3, 0.2]),
    callEar: one(B.head, [0.4 * hh, 0.3 * hh, 0.02 * hh], [0.97, -0.1, -0.2], [0.21, 0.485, 0.776]),
    // both edges of a tablet: palms behind the edges, screen to the face
    tablet: one(B.chest, [0.115, shOff - 0.1 * H, front + 0.13 * H], [0.3, -0.5, 0.8], [-0.85, 0.35, 0.4]),
    // the same tablet held level: fingers straight across its back
    tabletFlat: one(B.chest, [0.115, shOff - 0.1 * H, front + 0.13 * H], [0.05, -0.5, 0.86], [-1, 0.02, 0.1]),
    // both hands stacked on the handle of a planted walking stick
    caneTop: one(B.spine, [0.01 * H, 0.03 * H, front + 0.13 * H], [0.15, 0.97, 0.15], [-0.75, -0.2, 0.62]),
    // hand-heart in front of the chest, palms on the cheeks, fingertips at the lips (biscuit, kiss)
    heartHands: one(B.chest, [0.03 * H, shOff - 0.03 * H, front + 0.1 * H], [0.75, 0.1, 0.65], [-0.55, 0.8, 0.1]),
    cheek: one(B.head, [0.3 * hh, 0.22 * hh, 0.26 * hh], [0.8, -0.2, 0.55], [-0.15, 0.95, -0.25]),
    bite: one(B.head, [0.34 * hh, 0.02 * hh - 0.3 * hl, 0.43 * hh + 0.34 * hl], [0.55, -0.35, 0.75], [-0.72, 0.5, -0.48]),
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
    // part A poses. film = a phone out at arm's length, screen to the face; tap = fingertip on the screen the other hand holds at `screen`; glass = hand mirror beside the face;
    // cash = open palm with the notes on it, deal = the other palm on top of it; packet = open packet in front of the chest
    film: one(B.chest, [0.17 * H, shOff + 0.1 * H, front + 0.2 * H], [0.5, 0.25, 0.83], [-0.84, 0, 0.5]),
    tap: one(B.chest, [-0.015 * H, shOff - 0.045 * H, front + 0.095 * H], [0.35, 0.6, -0.5], [-0.72, 0.45, 0.5]),
    glass: one(B.chest, [0.2 * H, shOff - 0.02 * H, front + 0.15 * H], [0.45, -0.1, 0.88], [-0.88, 0.1, 0.45]),
    cash: one(B.chest, [0.05 * H, shOff - 0.12 * H, front + 0.13 * H], [0.05, -1, 0.1], [-0.45, 0.05, 0.9]),
    deal: one(B.chest, [-0.06 * H, shOff - 0.09 * H, front + 0.12 * H], [0.1, 1, -0.1], [-0.6, 0.05, 0.8]),
    packet: one(B.chest, [0.045 * H, shOff - 0.12 * H, front + 0.09 * H], [0.35, -0.3, 0.88], [-0.86, 0.1, 0.45]),
  };
}
