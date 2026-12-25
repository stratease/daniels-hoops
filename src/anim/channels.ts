// The pose vector. Every pose is a flat list of named channels; clips are sparse keyframes on those channels.
// UNITS: angles in degrees when authored (converted to radians when compiled), lengths in LEG LENGTHS so they fit every body.
//  hips  hx left, hy up, hz fwd | hp pitch fwd, hr lean to the left, hw turn to the left
//  torso sp, sr, sw (same signs, spread over spine + chest) | head np, nr, nw added on top of the look-at
//  arm (relative to the chest, 0 = hanging, palm to the thigh)
//    af swing forward (90 = forward, 180 = overhead), ab away from the body, at twist inwards, el elbow bend, pr palm turns back/down,
//    wf wrist towards the palm, wd wrist towards the thumb, fg finger curl, th extra thumb closing (pinch), cu shrug, ep elbow lift when IK drives the arm, ik weight of the clip's hand anchor
//    ox/oy/oz anchor offset (head heights; ox = outwards)
//    bx/by/bz side of the ball the palm sits on (bx = outside, by = top, bz = front), tp = 1 balances it on a fingertip
//  leg in the air (relative to the pelvis): tf thigh forward, ts thigh out, tt toes out, kn knee bend, an toes down
//  leg on the ground: fx out from the centre line, fz fwd, fy lift, fw toes out, fp heel up, ks knee out
//  face: sm smile, mo mouth, br brow, bl lids, gx/gy gaze | lk look-at weight | spin extra body yaw
import { RAD } from './math';

const CENTER = ['hx', 'hy', 'hz', 'hp', 'hr', 'hw', 'sp', 'sr', 'sw', 'np', 'nr', 'nw', 'lk', 'spin', 'sm', 'mo', 'br', 'bl', 'gx', 'gy'] as const;
const PAIRED = ['af', 'ab', 'at', 'el', 'pr', 'wf', 'wd', 'fg', 'th', 'cu', 'ep', 'ik', 'ox', 'oy', 'oz', 'tf', 'ts', 'tt', 'kn', 'an', 'fx', 'fz', 'fy', 'fw', 'fp', 'ks', 'bx', 'by', 'bz', 'tp'] as const;
type Center = (typeof CENTER)[number]; type Pair = (typeof PAIRED)[number];
export const CH = {} as Record<Center | `${Pair}L` | `${Pair}R`, number>;
export const NAMES: string[] = [];
for (const c of CENTER) { (CH as any)[c] = NAMES.length; NAMES.push(c); }
export const ARM0 = NAMES.length;
for (const s of ['L', 'R']) for (const c of PAIRED) { (CH as any)[c + s] = NAMES.length; NAMES.push(c + s); }
export const N = NAMES.length;
export const SIDE = PAIRED.length;                       // CH.xR = CH.xL + SIDE
const FLIP = new Set(['hx', 'hr', 'hw', 'sr', 'sw', 'nr', 'nw', 'spin', 'gx']);
const LINEAR = new Set(['hx', 'hy', 'hz', 'lk', 'sm', 'mo', 'br', 'bl', 'gx', 'gy', 'ik', 'ox', 'oy', 'oz', 'fx', 'fz', 'fy', 'bx', 'by', 'bz', 'tp']);
export const MIRROR = new Int16Array(N), SIGN = new Float64Array(N);
NAMES.forEach((n, i) => {
  if (i < ARM0) { MIRROR[i] = i; SIGN[i] = FLIP.has(n) ? -1 : 1; } else { MIRROR[i] = i < ARM0 + SIDE ? i + SIDE : i - SIDE; SIGN[i] = 1; }
});

export type PoseKey = { [K in Center]?: number } & { [K in Pair]?: number | [number | null, number | null] } & { [K in `${Pair}L` | `${Pair}R`]?: number };
export interface ClipDef {
  dur: number; key?: number; loop?: boolean;
  /** Feet while on the ground: 'plant' follows fx/fz targets, 'gait' keeps running when the player moves (default). */
  feet?: 'gait' | 'plant';
  /** Channels that add to the locomotion pose rather than replace it (centre channels only). */
  add?: boolean;
  /** Body part each hand's `ik` weight pulls it to. */
  aL?: string; aR?: string;
  /** Dunks: 1 = main hand holds the rim after the slam, 2 = both. */
  hang?: 0 | 1 | 2;
  /** Seconds of half-life for the blend into this clip. */
  h?: number;
  keys: [number, PoseKey][];
}
export interface Clip { dur: number; key: number; loop: boolean; plant: boolean; add: boolean; h: number; hang: number; aL: string; aR: string; ch: Int16Array; start: Int16Array; data: Float64Array; owns: Uint8Array }

/** Keys become Hermite tracks with auto-clamped tangents: eased at extremes, flowing through in-betweens, never an unplanned overshoot. */
export function compile(d: ClipDef): Clip {
  const tracks = new Map<number, [number, number][]>();
  const put = (name: string, t: number, v: number) => {
    const i = (CH as any)[name]; if (i === undefined) throw new Error('unknown channel ' + name);
    const base = i < ARM0 ? name : name.slice(0, -1); if (!LINEAR.has(base)) v *= RAD;
    let tr = tracks.get(i); if (!tr) tracks.set(i, (tr = [])); const last = tr[tr.length - 1]; if (last && last[0] === t) { last[1] = v; return; } if (last && t < last[0]) throw new Error(`keys out of order: ${name} at ${t}`); tr.push([t, v]);
  };
  for (const [t, pose] of d.keys) for (const k in pose) {
    const v = (pose as any)[k];
    if ((CH as any)[k] !== undefined) put(k, t, v);
    else if (Array.isArray(v)) { if (v[0] !== null) put(k + 'L', t, v[0]); if (v[1] !== null) put(k + 'R', t, v[1]); }
    else { put(k + 'L', t, v); put(k + 'R', t, v); }
  }
  const ids = [...tracks.keys()].sort((a, b) => a - b), data: number[] = [], start: number[] = [], owns = new Uint8Array(N);
  for (const id of ids) {
    owns[id] = 1; const tr = tracks.get(id)!; start.push(data.length / 3);
    if (d.loop && tr.length > 1) { if (tr[0][0] > 0) tr.unshift([tr[tr.length - 1][0] - d.dur, tr[tr.length - 1][1]]); if (tr[tr.length - 1][0] < d.dur) tr.push([tr[0][0] + d.dur, tr[0][1]]); }
    const n = tr.length;
    for (let i = 0; i < n; i++) {
      const wrap = !!d.loop && n > 2;
      const p = i > 0 ? tr[i - 1] : wrap ? [tr[n - 2][0] - d.dur, tr[n - 2][1]] : null, q = i < n - 1 ? tr[i + 1] : wrap ? [tr[1][0] + d.dur, tr[1][1]] : null;
      let m = 0;
      if (p && q) {
        const a = (tr[i][1] - p[1]) / (tr[i][0] - p[0]), b = (q[1] - tr[i][1]) / (q[0] - tr[i][0]);
        if (a * b > 0) { const h0 = tr[i][0] - p[0], h1 = q[0] - tr[i][0]; m = (a * h1 + b * h0) / (h0 + h1); const lim = 3 * Math.min(Math.abs(a), Math.abs(b)); if (Math.abs(m) > lim) m = Math.sign(m) * lim; }
      }
      data.push(tr[i][0], tr[i][1], m);
    }
  }
  start.push(data.length / 3);
  return { dur: d.dur, key: d.key ?? d.dur, loop: !!d.loop, plant: d.feet === 'plant', add: !!d.add, h: d.h ?? 0.05, hang: d.hang ?? 0, aL: d.aL ?? '', aR: d.aR ?? '', ch: Int16Array.from(ids), start: Int16Array.from(start), data: Float64Array.from(data), owns };
}

/** Writes the clip into `out` (add: centre channels are added). `m` mirrors left and right. */
export function sample(c: Clip, t: number, mirror: boolean, out: Float64Array): void {
  if (c.loop) t = ((t % c.dur) + c.dur) % c.dur;
  const d = c.data;
  for (let k = 0; k < c.ch.length; k++) {
    let i = c.start[k] * 3; const last = (c.start[k + 1] - 1) * 3; let v: number;
    if (t <= d[i]) v = d[i + 1]; else if (t >= d[last]) v = d[last + 1];
    else {
      while (t >= d[i + 3]) i += 3;
      const h = d[i + 3] - d[i], u = (t - d[i]) / h, u2 = u * u, u3 = u2 * u;
      v = d[i + 1] * (2 * u3 - 3 * u2 + 1) + d[i + 2] * h * (u3 - 2 * u2 + u) + d[i + 4] * (3 * u2 - 2 * u3) + d[i + 5] * h * (u3 - u2);
    }
    const src = c.ch[k], id = mirror ? MIRROR[src] : src; if (mirror) v *= SIGN[src];
    if (c.add && src < ARM0 && src !== CH.lk) out[id] += v; else out[id] = v;
  }
}
