// Where the ball is while somebody holds it. Pure functions of body, action and time; the sim owns the ball, animation IKs hands to it.
// Local space: origin between the feet, +X = the player's left, +Y up, +Z forward. World = pos + rotY(yaw) * local.
// CONVENTIONS animation relies on:
//  * spin and threeSixty: the SIM turns `yaw` through 360 degrees. Do not rotate the body again.
//  * crossover, betweenLegs, behindBack, spin: dir +1 starts in the right hand and ends in the left (dir -1 mirrored).
//  * hesi, fingerSpin, shakeAndBake, aroundWorld, offTheHead start and end in the same hand: mirrored by `hand`, dir = side of the dash.
//  * hesi variant 1 = two-hand pump fake. signature variant 0..4 = power, flash, grace, bounce, baby.
//  * the ball centre stays within arm + palm of the UPRIGHT shoulder whenever a hand touches it, except pickup (the body bends down).
import { COURT, type Hand } from '../core/types';
import { MOVES, type ActionId } from '../data/moves';
import type { Geo } from './geo';
import { clamp, lerp } from './math';

const BR = COURT.ballR;
export type Hands = 'none' | 'L' | 'R' | 'both';
export interface PathOut { x: number; y: number; z: number; hands: Hands }
interface Key { t: number; x: number; y: number; z: number; h: Hands; k?: 'stop' | 'floor' }
interface Track { t: number[]; x: number[]; y: number[]; z: number[]; mx: number[]; my0: number[]; my1: number[]; mz: number[]; h: Hands[] }

export const SWAPS: Partial<Record<ActionId, true>> = { crossover: true, betweenLegs: true, behindBack: true, spin: true };

/** Pulls a point out of the head and into reach of the touching shoulders. */
export function fit(g: Geo, h: Hands, p: { x: number; y: number; z: number }, frac = 0.93) {
  if (h === 'none') return;
  const max = g.R * frac;
  for (let i = 0; i < 8; i++) {
    const dy = p.y - g.headY, dz = p.z, dx = p.x, hd = Math.sqrt(dx * dx + dy * dy + dz * dz), need = g.headR + BR + 0.01;
    if (hd < need) { const k = need / Math.max(hd, 1e-4); p.x = dx * k; p.y = g.headY + dy * k; p.z = dz * k; }
    for (const s of [-1, 1]) {
      if (h === (s < 0 ? 'L' : 'R')) continue;
      const ax = p.x - s * g.sx, ay = p.y - g.shY, az = p.z, d = Math.sqrt(ax * ax + ay * ay + az * az);
      if (d > max) { const k = max / d; p.x = s * g.sx + ax * k; p.y = g.shY + ay * k; p.z = az * k; }
    }
  }
}

/** How deep the ball is inside the head here (negative = clear). */
const inHead = (g: Geo, x: number, y: number, z: number) => g.headR + BR - Math.sqrt(x * x + (y - g.headY) ** 2 + z * z);
/** Builds a track, then bends it round the head wherever the curve between two keys would cut through it. */
function track(g: Geo, keys: Key[], scale = 1): Track {
  let T = spline(g, keys, scale); const o: PathOut = { x: 0, y: 0, z: 0, hands: 'none' }, end = keys[keys.length - 1].t;
  for (let round = 0; round < 14; round++) {
    let deep = 0.006, at = 0; for (let i = 0; i <= 160; i++) { const t = (i / 160) * end; sample(T, t * scale, 1, o); const d = inHead(g, o.x, o.y, o.z); if (d > deep) { deep = d; at = t; } }
    if (!at) break; sample(T, at * scale, 1, o); let n = keys.findIndex(k => k.t > at); if (n < 1) n = keys.length - 1;
    const near = [keys[n - 1], keys[n]].find((k, j) => n - 1 + j > 0 && n - 1 + j < keys.length - 1 && Math.abs(k.t - at) < 0.045 * end), k: Key = near ?? { t: at, x: o.x, y: o.y, z: o.z, h: keys[n - 1].h };
    let dx = k.x, dy = k.y - g.headY, dz = k.z; const l = Math.sqrt(dx * dx + dy * dy + dz * dz); if (l < 0.02) { dx = -1; dy = dz = 0; } else { dx /= l; dy /= l; dz /= l; }
    const r = Math.max(l, g.headR + BR) + 0.012; k.x = dx * r; k.y = g.headY + dy * r; k.z = dz * r; if (!near) keys.splice(n, 0, k); T = spline(g, keys, scale);
  }
  return T;
}
function spline(g: Geo, keys: Key[], scale: number): Track {
  const n = keys.length, T: Track = { t: [], x: [], y: [], z: [], mx: [], my0: [], my1: [], mz: [], h: [] };
  keys.forEach((k, i) => {
    const prev = i ? keys[i - 1].h : k.h, h: Hands = prev === k.h || prev === 'none' ? k.h : k.h === 'none' ? prev : 'both';
    fit(g, h, k);
    T.t.push(k.t * scale); T.x.push(k.x); T.y.push(k.y); T.z.push(k.z); T.h.push(k.h);
  });
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dt = Math.max(1e-4, T.t[b] - T.t[a]), end = i === 0 || i === n - 1 || keys[i].k === 'stop';
    T.mx.push(end ? 0 : (T.x[b] - T.x[a]) / dt); T.mz.push(end ? 0 : (T.z[b] - T.z[a]) / dt);
    if (keys[i].k === 'floor') {
      T.my0.push(1.15 * (T.y[i] - T.y[a]) / (T.t[i] - T.t[a])); T.my1.push(1.15 * (T.y[b] - T.y[i]) / (T.t[b] - T.t[i]));
    } else { const m = end ? 0 : (T.y[b] - T.y[a]) / dt; T.my0.push(m); T.my1.push(m); }
  }
  return T;
}
function sample(T: Track, t: number, mirror: number, out: PathOut) {
  const n = T.t.length; let i = 0; while (i < n - 2 && t >= T.t[i + 1]) i++;
  const D = T.t[i + 1] - T.t[i], u = clamp((t - T.t[i]) / D), u2 = u * u, u3 = u2 * u;
  const a = 2 * u3 - 3 * u2 + 1, b = (u3 - 2 * u2 + u) * D, c = 3 * u2 - 2 * u3, d = (u3 - u2) * D;
  out.x = mirror * (a * T.x[i] + b * T.mx[i] + c * T.x[i + 1] + d * T.mx[i + 1]);
  out.y = Math.max(BR, a * T.y[i] + b * T.my1[i] + c * T.y[i + 1] + d * T.my0[i + 1]);
  out.z = a * T.z[i] + b * T.mz[i] + c * T.z[i + 1] + d * T.mz[i + 1];
  const h = t >= T.t[n - 1] ? T.h[n - 1] : T.h[i];
  out.hands = mirror < 0 ? (h === 'L' ? 'R' : h === 'R' ? 'L' : h) : h;
}

// ---------- dribble ----------
/** Ball at the top of the dribble. side -1 = right hand. fwd 0..1 running, low 0..1 turbo and traffic. */
export function dribbleTop(g: Geo, side: number, fwd: number, low: number, out: { x: number; y: number; z: number }) {
  const legs = 0.045 * g.H * g.def.body.bulk + BR + 0.02;
  out.z = Math.min(g.R * 0.7, Math.max(g.R * lerp(0.36, 0.58, fwd), legs * (0.8 + 0.2 * fwd)));
  out.x = side * (g.sx + g.R * 0.16);
  const flat = (g.R * 0.16) ** 2 + out.z * out.z, reach = Math.sqrt(Math.max(0, (g.R * 0.9) ** 2 - flat));
  out.y = g.shY - Math.min(reach, g.R * lerp(0.68, 0.8, low));
}
const tmp = { x: 0, y: 0, z: 0 };
export function dribblePath(g: Geo, side: number, phase: number, fwd: number, low: number, out: PathOut) {
  dribbleTop(g, side, fwd, low, tmp);
  const drop = tmp.y - BR, room = Math.max(0.024 * g.H, Math.sqrt(Math.max(0, (g.R * 0.97) ** 2 - (tmp.x - side * g.sx) ** 2 - tmp.z ** 2)) - (g.shY - tmp.y));
  const give = Math.min(room, drop * 0.3), c = give / (drop + give), k = drop / (c - c * c), ph = phase > 0.5 ? 1 - phase : phase;
  const w = 0.5 - 0.5 * Math.cos(Math.PI * 2 * phase);
  out.x = tmp.x + side * 0.04 * g.R * w; out.z = tmp.z + 0.09 * g.R * w;
  // the hand cushions the ball for |phase| < c; between that and the floor it flies at a steady speed
  out.y = ph < c ? tmp.y - k * ph * ph : tmp.y - k * c * c - 2 * k * c * (ph - c) * ((drop - k * c * c) / (2 * k * c * (0.5 - c)));
  out.hands = ph < c ? (side < 0 ? 'R' : 'L') : 'none';
}
/** Seconds per dribble. */
export function dribblePeriod(g: Geo, fwd: number, low: number) {
  dribbleTop(g, 1, fwd, low, tmp); return (0.27 + 0.33 * (tmp.y - BR)) * (1 - 0.16 * fwd);
}

// ---------- authored actions ----------
type Tracks = Partial<Record<string, Track>>;
const cache = new WeakMap<Geo, Tracks>();
const P = (g: Geo, s: number, ox: number, oy: number, oz: number) => ({ x: s * (g.sx + g.R * ox), y: g.shY + g.R * oy, z: g.R * oz });
const holds = new WeakMap<Geo, { x: number; y: number; z: number }>();
export function holdPos(g: Geo) { let p = holds.get(g); if (!p) holds.set(g, p = findHold(g)); return p; }
function findHold(g: Geo) { const p = { x: -0.3 * g.sx, y: g.shY - 0.48 * g.R, z: Math.max(g.front + BR + 0.03, 0.42 * g.R) }; fit(g, 'both', p, 0.96); return p; }

export interface Slam { x: number; y: number; z: number; off: number }
/** Where the ball is, relative to the body, when it is slammed. `off` = how far short of the rim centre (towards the player) it goes in. */
export function slamPoint(g: Geo, two: boolean): Slam {
  const x = two ? 0 : -0.45 * g.sx, dx = two ? g.sx : 0.55 * g.sx, r2 = (g.R * 0.93) ** 2;
  const want = COURT.rimR + g.front * 0.8 + 0.02, max = Math.sqrt(Math.max(0.0004, r2 - (0.25 * g.R) ** 2 - dx * dx)), z = Math.min(want, max);
  return { x, z, y: g.shY + Math.sqrt(Math.max(0, r2 - dx * dx - z * z)), off: Math.min(0.1, want - z) };
}
export const TWO_HAND: Partial<Record<ActionId, true>> = { dunkTwo: true, threeSixty: true };
export const isTwoHand = (a: ActionId, variant: number) => !!TWO_HAND[a] || (a === 'signature' && variant !== 1 && variant !== 2);

function build(g: Geo, name: string): Track {
  const R = -1, L = 1, H = holdPos(g), f = (x: number, z: number): { x: number; y: number; z: number } => ({ x, y: BR, z });
  const topR = { x: 0, y: 0, z: 0 }, topL = { x: 0, y: 0, z: 0 }; dribbleTop(g, R, 0.3, 0.4, topR); dribbleTop(g, L, 0.3, 0.4, topL);
  const fr = g.front + BR + 0.16, over = { x: 0, y: g.shY + 0.88 * g.R, z: 0.12 * g.R }, hold = { ...H };
  const s1 = slamPoint(g, false), s2 = slamPoint(g, true), S1 = { x: s1.x, y: s1.y, z: s1.z }, S2 = { x: s2.x, y: s2.y, z: s2.z };
  const D = (id: ActionId) => MOVES[id].dur;
  switch (name) {
    case 'crossover': return track(g, [
      { t: 0, ...topR, h: 'R' }, { t: 0.18, ...P(g, R, -0.12, -0.8, 0.46), h: 'none' }, { t: 0.44, ...f(-0.02, fr), h: 'none', k: 'floor' },
      { t: 0.7, ...P(g, L, 0.02, -0.8, 0.46), h: 'L' }, { t: 1, ...topL, h: 'L' }], D('crossover'));
    case 'betweenLegs': return track(g, [
      { t: 0, ...topR, h: 'R' }, { t: 0.2, ...P(g, R, 0.05, -0.84, 0.26), h: 'none' }, { t: 0.45, ...f(0, 0), h: 'none', k: 'floor' },
      { t: 0.7, ...P(g, L, 0.2, -0.84, 0.05), h: 'L' }, { t: 1, ...topL, h: 'L' }], D('betweenLegs'));
    case 'behindBack': return track(g, [
      { t: 0, ...topR, h: 'R' }, { t: 0.25, ...P(g, R, 0.2, -0.8, -0.24), h: 'none' }, { t: 0.5, ...f(0, -(g.back + BR + 0.05)), h: 'none', k: 'floor' },
      { t: 0.75, ...P(g, L, 0.24, -0.8, -0.1), h: 'L' }, { t: 1, ...topL, h: 'L' }], D('behindBack'));
    case 'spin': { const hipX = Math.max(0.05, (g.side + BR + 0.02 - g.sx) / g.R); return track(g, [
      { t: 0, ...topR, h: 'R' }, { t: 0.2, ...P(g, R, hipX, -0.62, 0.12), h: 'R' }, { t: 0.42, ...P(g, R, hipX, -0.6, -0.12), h: 'R' }, { t: 0.62, ...P(g, R, hipX, -0.66, 0.1), h: 'R' },
      { t: 0.7, ...P(g, R, -0.02, -0.8, 0.42), h: 'none' }, { t: 0.81, ...f(0.02, fr), h: 'none', k: 'floor' }, { t: 0.92, ...P(g, L, 0.05, -0.8, 0.44), h: 'L' }, { t: 1, ...topL, h: 'L' }], D('spin')); }
    case 'hesi': return track(g, [
      { t: 0, ...topR, h: 'R' }, { t: 0.32, ...P(g, R, 0.05, -0.1, 0.66), h: 'R' }, { t: 0.56, ...P(g, R, 0.08, -0.04, 0.68), h: 'R' }, { t: 0.82, ...P(g, R, 0.12, -0.42, 0.56), h: 'R' }, { t: 1, ...topR, h: 'R' }], D('hesi'));
    case 'hesi1': return track(g, [
      { t: 0, ...hold, h: 'both' }, { t: 0.4, x: -0.3 * g.sx, y: g.shY + 0.42 * g.R, z: 0.5 * g.R, h: 'both' }, { t: 0.6, x: -0.3 * g.sx, y: g.shY + 0.46 * g.R, z: 0.5 * g.R, h: 'both' }, { t: 1, ...hold, h: 'both' }], D('hesi'));
    case 'aroundWorld': { const hr = g.headR + BR + 0.03, hy = Math.min(g.headY, g.shY + 0.6 * g.R); return track(g, [
      { t: 0, ...topR, h: 'R' }, { t: 0.1, x: 0, y: g.shY - 0.62 * g.R, z: g.front + BR + 0.03, h: 'L' }, { t: 0.2, x: g.side + BR + 0.02, y: g.shY - 0.62 * g.R, z: 0.02, h: 'L' },
      { t: 0.31, x: 0, y: g.shY - 0.5 * g.R, z: -(g.back + BR + 0.02), h: 'R' }, { t: 0.42, x: -(g.side + BR + 0.02), y: g.shY - 0.5 * g.R, z: 0.05, h: 'R' },
      { t: 0.52, x: 0, y: g.shY - 0.12 * g.R, z: 0.5 * g.R, h: 'L' }, { t: 0.62, x: hr, y: hy, z: 0.06, h: 'none' }, { t: 0.73, x: 0, y: hy + 0.05, z: -hr, h: 'none' },
      { t: 0.84, x: -hr, y: hy, z: 0.06, h: 'R' }, { t: 0.92, ...P(g, R, 0.05, -0.05, 0.6), h: 'R' }, { t: 1, ...topR, h: 'R' }], D('aroundWorld')); }
    case 'shakeAndBake': return track(g, [
      { t: 0, ...topR, h: 'R' }, { t: 0.1, ...P(g, R, 0.2, -0.5, 0.4), h: 'R' }, { t: 0.2, ...P(g, R, -0.1, -0.55, 0.45), h: 'R' }, { t: 0.31, ...P(g, R, 0.2, -0.6, 0.42), h: 'R' },
      { t: 0.39, ...P(g, R, -0.05, -0.8, 0.45), h: 'none' }, { t: 0.49, ...f(0, fr), h: 'none', k: 'floor' }, { t: 0.59, ...P(g, L, 0, -0.8, 0.45), h: 'L' }, { t: 0.66, ...P(g, L, 0, -0.8, 0.45), h: 'none' },
      { t: 0.76, ...f(0, fr), h: 'none', k: 'floor' }, { t: 0.86, ...P(g, R, 0, -0.8, 0.45), h: 'R' }, { t: 1, ...topR, h: 'R' }], D('shakeAndBake'));
    case 'fingerSpin': return track(g, [
      { t: 0, ...topR, h: 'R' }, { t: 0.14, ...P(g, R, 0.05, -0.2, 0.6), h: 'R' }, { t: 0.3, ...P(g, R, 0.12, 0.42, 0.66), h: 'R', k: 'stop' }, { t: 0.62, ...P(g, R, 0.12, 0.44, 0.66), h: 'none', k: 'stop' },
      { t: 0.8, ...f(R * (g.sx + 0.16 * g.R), Math.max(0.5 * g.R, g.front + BR + 0.05)), h: 'none', k: 'floor' }, { t: 0.93, ...P(g, R, 0.14, -0.78, 0.42), h: 'R' }, { t: 1, ...topR, h: 'R' }], D('fingerSpin'));
    case 'offTheHead': return spline(g, [   // keys 3 and 4 are replaced by the real head position at run time
      { t: 0, ...topR, h: 'R' }, { t: 0.14, ...hold, h: 'both' }, { t: 0.26, x: 0, y: g.shY - 0.1 * g.R, z: 0.5 * g.R, h: 'both' }, { t: 0.34 / 0.9, x: 0, y: g.shY + 0.3 * g.R, z: 0.72 * g.R, h: 'none' },
      { t: 0.56, x: 0, y: 1.7, z: 1.1, h: 'none' }, { t: 0.78, x: 0, y: g.shY + 0.05 * g.R, z: 0.68 * g.R, h: 'both' }, { t: 0.9, ...P(g, R, 0.05, -0.25, 0.55), h: 'R' }, { t: 1, ...topR, h: 'R' }], D('offTheHead'));
    case 'pass': return track(g, [{ t: 0, ...hold, h: 'both' }, { t: 0.04, x: 0, y: g.shY - 0.3 * g.R, z: Math.max(g.front + BR + 0.02, 0.4 * g.R), h: 'both' }, { t: 0.13, x: 0, y: g.shY - 0.12 * g.R, z: 0.86 * g.R, h: 'none' }, { t: 0.36, x: 0, y: g.shY - 0.12 * g.R, z: 0.9 * g.R, h: 'none' }]);
    case 'passOop': return track(g, [{ t: 0, ...hold, h: 'both' }, { t: 0.09, x: 0, y: g.shY - 0.55 * g.R, z: Math.max(g.front + BR + 0.02, 0.45 * g.R), h: 'both' }, { t: 0.2, x: 0, y: g.shY + 0.6 * g.R, z: 0.5 * g.R, h: 'none' }, { t: 0.5, ...over, h: 'none' }]);
    case 'pickup': return track(g, [{ t: 0, ...f(0, g.front + BR + 0.12), h: 'none' }, { t: 0.15, ...f(0, g.front + BR + 0.12), h: 'none' }, { t: 0.34, ...hold, h: 'both' }]);
    case 'rebound': return track(g, [{ t: 0, ...over, h: 'both' }, { t: 0.42, ...over, h: 'both', k: 'stop' }, { t: 0.62, x: 0, y: g.shY + 0.05 * g.R, z: 0.6 * g.R, h: 'both' }, { t: 0.75, ...hold, h: 'both' }]);
    case 'jumper': { const set = { x: -0.5 * g.sx, y: g.shY + 0.5 * g.R, z: 0.48 * g.R }, rel = { x: -0.7 * g.sx, y: g.shY + 0.9 * g.R, z: 0.26 * g.R }; return track(g, [
      { t: 0, ...hold, h: 'both' }, { t: 0.1, x: -0.3 * g.sx, y: g.shY - 0.42 * g.R, z: hold.z, h: 'both' }, { t: 0.3, ...set, h: 'both' }, { t: 0.4, ...rel, y: rel.y - 0.08 * g.R, h: 'R' }, { t: 0.46, ...rel, h: 'R' }, { t: 0.7, ...rel, h: 'R' }]); }
    case 'layup': return track(g, [{ t: 0, ...hold, h: 'both' }, { t: 0.16, x: -0.3 * g.sx, y: g.shY - 0.3 * g.R, z: hold.z, h: 'both' }, { t: 0.28, ...P(g, R, 0, 0.35, 0.5), h: 'R' }, { t: 0.42, ...P(g, R, -0.1, 0.84, 0.36), h: 'R' }, { t: 0.5, ...P(g, R, -0.1, 0.86, 0.36), h: 'R' }]);
    case 'dunkOne': return track(g, [{ t: 0, ...hold, h: 'both' }, { t: 0.15, x: -0.4 * g.sx, y: g.shY - 0.35 * g.R, z: hold.z, h: 'both' }, { t: 0.29, ...P(g, R, 0.14, 0.2, 0.42), h: 'R' }, { t: 0.43, ...P(g, R, 0.02, 0.86, -0.02), h: 'R' }, { t: 0.56, ...S1, h: 'R' }]);
    case 'dunkTwo': return track(g, [{ t: 0, ...hold, h: 'both' }, { t: 0.15, x: 0, y: g.shY - 0.4 * g.R, z: hold.z, h: 'both' }, { t: 0.33, x: 0, y: g.shY + 0.4 * g.R, z: 0.5 * g.R, h: 'both' }, { t: 0.46, ...over, h: 'both' }, { t: 0.58, ...S2, h: 'both' }]);
    case 'tomahawk': return track(g, [{ t: 0, ...hold, h: 'both' }, { t: 0.15, x: -0.4 * g.sx, y: g.shY - 0.35 * g.R, z: hold.z, h: 'both' }, { t: 0.32, ...P(g, R, 0.12, 0.35, 0.35), h: 'R' }, { t: 0.49, ...P(g, R, 0, 0.62, -0.6), h: 'R' }, { t: 0.64, ...S1, h: 'R' }]);
    case 'windmill': return track(g, [{ t: 0, ...hold, h: 'both' }, { t: 0.16, x: -0.5 * g.sx, y: g.shY - 0.35 * g.R, z: 0.5 * g.R, h: 'R' }, { t: 0.29, ...P(g, R, 0.24, -0.78, 0.3), h: 'R' }, { t: 0.41, ...P(g, R, 0.26, -0.62, -0.5), h: 'R' }, { t: 0.52, ...P(g, R, 0.24, 0.2, -0.8), h: 'R' }, { t: 0.63, ...P(g, R, 0.08, 0.88, -0.16), h: 'R' }, { t: 0.74, ...S1, h: 'R' }]);
    case 'threeSixty': return track(g, [{ t: 0, ...hold, h: 'both' }, { t: 0.16, x: 0, y: g.shY - 0.5 * g.R, z: hold.z, h: 'both' }, { t: 0.42, x: 0, y: g.shY - 0.2 * g.R, z: Math.max(hold.z, 0.5 * g.R), h: 'both' }, { t: 0.64, ...over, h: 'both' }, { t: 0.78, ...S2, h: 'both' }]);
    case 'signature1': return track(g, [{ t: 0, ...hold, h: 'both' }, { t: 0.2, x: -0.4 * g.sx, y: g.shY - 0.5 * g.R, z: hold.z, h: 'R' }, { t: 0.42, ...P(g, R, 0.6, 0.3, 0.3), h: 'R' }, { t: 0.62, ...P(g, R, 0.3, -0.7, 0.3), h: 'R' }, { t: 0.78, ...P(g, R, 0.26, -0.5, -0.6), h: 'R' }, { t: 0.92, ...P(g, R, 0.2, 0.4, -0.72), h: 'R' }, { t: 1.03, ...P(g, R, 0.05, 0.88, -0.1), h: 'R' }, { t: 1.15, ...S1, h: 'R' }]);
    case 'signature0': return track(g, [{ t: 0, ...hold, h: 'both' }, { t: 0.2, x: 0, y: g.shY - 0.6 * g.R, z: hold.z, h: 'both' }, { t: 0.5, x: 0, y: g.shY + 0.3 * g.R, z: 0.6 * g.R, h: 'both' }, { t: 0.72, x: 0, y: g.shY - 0.2 * g.R, z: Math.max(hold.z, 0.5 * g.R), h: 'both' }, { t: 1.0, ...over, h: 'both' }, { t: 1.15, ...S2, h: 'both' }]);
    default: return track(g, [{ t: 0, ...hold, h: 'both' }, { t: 1, ...hold, h: 'both' }]);
  }
}
function trackOf(g: Geo, name: string): Track {
  let m = cache.get(g); if (!m) cache.set(g, m = {});
  return m[name] ?? (m[name] = build(g, name));
}

export interface HeadTarget { x: number; y: number; z: number }
/** Ball path for every action that carries it (dribbling itself is dribblePath). `head`: local position of the head an offTheHead bounces on. */
export function actionPath(g: Geo, action: ActionId, variant: number, t: number, hand: Hand, dir: number, out: PathOut, head?: HeadTarget) {
  const mir = SWAPS[action] ? (dir >= 0 ? 1 : -1) : hand === 'R' ? 1 : -1;
  const name = action === 'signature' ? (isTwoHand(action, variant) ? 'signature0' : 'signature1') : action === 'hesi' && variant === 1 ? 'hesi1' : action;
  const T = trackOf(g, name);
  if (action === 'offTheHead' && head) {
    const hx = mir * head.x, oldY = T.y[4];
    T.x[4] = hx; T.y[4] = head.y; T.z[4] = head.z;
    const a = 3, b = 5, dt = T.t[b] - T.t[a]; T.mx[4] = (T.x[b] - T.x[a]) / dt; T.mz[4] = 0; T.my0[4] = -2.2; T.my1[4] = 3.4;
    if (oldY !== head.y) for (const i of [3, 5]) { T.my0[i] = i === 3 ? 4.5 : -3; T.my1[i] = i === 3 ? 4.5 : -3; }
  }
  sample(T, t, mir, out);
}
