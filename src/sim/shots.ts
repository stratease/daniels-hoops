// Jumpers, layups, dunks, alley-oops: choosing one, timing it, deciding make or miss, and finding a real flight that does it.
import { COURT } from '../core/types';
import type { ActionId } from '../data/moves';
import { actionPath, isTwoHand, slamPoint, type PathOut } from './ballPaths';
import { arcTime, lob, preview } from './ballPhysics';
import { letGo } from './ball';
import { clamp, DT, hyp, lerp, wrapPi } from './math';
import { POLE_X } from './pole';
import { dist, distRim, has, MV, rimX, setAction, stunned, type Pl, type ShotInfo, type World } from './world';

export const METER = 0.62;                                                       // seconds of holding until the ball goes by itself
export const chargeAt = (t: number) => 1 - (1 - clamp(t / METER)) ** 2;          // quick rise, then a slow, readable top: the sweet spot lasts ~0.15 s
const MIN_RELEASE = 0.4, SWEET = 0.92, out: PathOut = { x: 0, y: 0, z: 0, hands: 'none' };
const STYLE = { power: 0, flash: 1, grace: 2, bounce: 3, baby: 4 } as const;

/** 0 open .. 1 smothered, for a shot taken by p now. */
export function contestOn(w: World, p: Pl): number {
  let top = 0, sum = 0; const ax = rimX(p) - p.s.pos.x, az = -p.s.pos.z, al = Math.max(0.01, hyp(ax, az));
  for (const q of w.ps) {
    if (q.s.team === p.s.team || stunned(q)) continue;
    const d = dist(p, q); if (d > 2.4) continue;
    const front = ((q.s.pos.x - p.s.pos.x) * ax + (q.s.pos.z - p.s.pos.z) * az) / (al * Math.max(0.01, d));
    let c = clamp(1 - (d - 0.75) / 1.65) * 0.42 * lerp(0.5, 1, clamp(front * 0.6 + 0.5)) * (1 + 0.04 * (q.st.defense - 7));
    if (q.s.action === 'block' && q.air) c *= 2.3; else if (q.handsUp) c *= 1.45;
    top = Math.max(top, c); sum += c;
  }
  return clamp(top + (sum - top) * 0.15);
}
export function sweetHalf(w: World, p: Pl, contest: number) {
  return 0.06 + 0.004 * (p.st.shooting - 7) - 0.02 * contest - clamp((distRim(p) - 6.6) * 0.006, 0, 0.018) + (w.fire[p.i] ? 0.015 : 0);
}
export type Label = 'perfect' | 'good' | 'early' | 'late';
export function odds(w: World, p: Pl, d: number, label: Label, off: number, contest: number): number {
  const s = p.st.shooting - 7, far = Math.max(0, d - 6) * 0.075 + Math.max(0, d - 8.5) * 0.08;
  const v = label === 'perfect' ? 0.97 - far - contest * 0.58 + s * 0.01 : label === 'good' ? 0.55 - far * 1.3 - contest * 0.42 + s * 0.022 : 0.34 - off * 0.5 - far * 1.2 - contest * 0.25 + s * 0.01;
  return clamp(v + (w.fire[p.i] ? 0.12 : 0), 0.02, 0.985);
}

// ---------- starting a shot ----------
/** How far out TURBO + SHOOT is a dunk, for this speed towards the rim: a couple of steps from a stand, a flight from 4.8 m on the run. */
export const dunkZone = (toRim: number) => 2.7 + 0.21 * clamp(toRim, 0, 3) + 1.47 * clamp((toRim - 2.7) / 0.8);
const RUN_UP = 1.5;
/** SHOOT came a little early on a drive: keep running and leave the floor at the edge of the dunk zone. */
export function runUp(w: World, p: Pl) {
  const s = p.s, d = distRim(p), ux = (rimX(p) - s.pos.x) / Math.max(0.1, d), uz = -s.pos.z / Math.max(0.1, d), toRim = s.vel.x * ux + s.vel.z * uz;
  p.runUp -= DT;
  if (d < dunkZone(toRim) && toRim > 2) { p.runUp = 0; startDunk(w, p, pickDunk(w, p, d, toRim), false); return; }
  if (p.pad.mx * ux + p.pad.mz * uz > -0.3 && p.runUp > 0 && toRim > 2) return;
  p.runUp = 0; if (d < 2.6) startLayup(w, p); else if (p.pad.shoot) startJumper(w, p, false);   // stopped, or changed his mind
}
export function shoot(w: World, p: Pl) {
  const s = p.s, d = distRim(p), ux = (rimX(p) - s.pos.x) / Math.max(0.1, d), uz = -s.pos.z / Math.max(0.1, d), toRim = s.vel.x * ux + s.vel.z * uz;
  const turbo = p.pad.turbo && !p.gassed, sig = w.s.hype[s.team] >= 1 && p.pad.turbo && s.pos.x * p.atk > -0.2;
  if (sig) {
    w.s.hype[s.team] = 0; w.hypeTold[s.team] = false;
    if (d <= 8) { startDunk(w, p, 'signature', false); return; }
    startJumper(w, p, true); return;
  }
  const lucky = d < 2.7 && toRim > 3 && w.rng.chance(0.18 + 0.05 * (p.st.dunk - 5) - 0.5 * contestOn(w, p));
  if ((turbo && d < dunkZone(toRim) && (d < 1.9 || toRim > 1.4)) || lucky) { startDunk(w, p, pickDunk(w, p, d, toRim), false); return; }
  if (turbo && toRim > 3.5 && toRim > 0.85 * hyp(s.vel.x, s.vel.z) && d < dunkZone(toRim) + RUN_UP) { p.runUp = 0.5; return; }
  if (d < 2.6) { startLayup(w, p); return; }
  startJumper(w, p, false);
}
function startJumper(w: World, p: Pl, long: boolean) {
  setAction(p, 'jumper', MV.jumper.dur, long ? 9 : w.rng.next() < 0.5 ? 0 : 1);
  p.shot = { held: true, relT: -1, charge: 0, q: 0, label: 'good', long, tap: false, x0: p.s.pos.x, z0: p.s.pos.z }; w.ev.push({ type: 'shotStart', idx: p.i });
  if (hyp(p.s.vel.x, p.s.vel.z) > 4) w.ev.push({ type: 'step', idx: p.i, hard: true });   // the plant of a stop-and-pop
}
function pickDunk(w: World, p: Pl, d: number, speed: number): ActionId {
  const k = p.st.dunk, run = clamp((speed - 3) / 3) * clamp((d - 1.4) / 1.2);
  const W: [ActionId, number][] = [['dunkOne', 3], ['dunkTwo', d < 1.9 ? 4 : 2.2], ['tomahawk', run * (k - 4) * 0.7], ['windmill', run * Math.max(0, k - 5) * 0.65], ['threeSixty', run * Math.max(0, k - 5) * 0.55]];
  let sum = 0; for (const e of W) sum += Math.max(0, e[1]);
  let r = w.rng.next() * sum; for (const e of W) { r -= Math.max(0, e[1]); if (r <= 0) return e[0]; }
  return 'dunkOne';
}
/** Unit vector of the approach to the rim, kept on the court side of the backboard. */
function approach(p: Pl) {
  let ax = rimX(p) - p.s.pos.x, az = -p.s.pos.z; const side = az >= 0 ? 1 : -1;
  if (ax * p.atk < 0.3 * Math.abs(az) + 0.05) { ax = p.atk * 0.32; az = side; }
  const l = hyp(ax, az); return { x: ax / l, z: az / l };
}
function fly(p: Pl, tk: number, t0: number, hang: number, x1: number, z1: number, Y: number, over: number, yaw1: number, turns: number, ease: number, pace = 99) {
  const s = p.s, g0 = s.pos.x > 0 ? 1 : -1, bx = s.pos.x - g0 * POLE_X, bl = Math.max(0.01, hyp(bx, s.pos.z)), into = -(s.vel.x * bx + s.vel.z * s.pos.z) / bl;
  if (bl < 1.8 && into > 0) { s.vel.x += (bx / bl) * into; s.vel.z += (s.pos.z / bl) * into; }   // never swing out into the pole
  const rate = clamp((pace * tk) / Math.max(0.1, hyp(x1 - s.pos.x, z1 - s.pos.z)), 0.72, 1), T = tk - t0, Ya = Y + over, g = ((Math.sqrt(2 * Ya) + Math.sqrt(2 * over)) / T) ** 2;
  const k = ease / tk;
  p.fly = { t0, tk, hang, x0: s.pos.x, z0: s.pos.z, vx0: s.vel.x / rate, vz0: s.vel.z / rate, rate, x1, z1, vx1: (x1 - s.pos.x) * k, vz1: (z1 - s.pos.z) * k, vy: Math.sqrt(2 * g * Ya), g, yaw0: s.yaw, yaw1: s.yaw + wrapPi(yaw1 - s.yaw), turns };
  p.gy = 17; p.vy = 0;
}
export function startDunk(w: World, p: Pl, id: ActionId, oop: boolean) {
  const s = p.s, def = p.g.def, variant = id === 'signature' ? STYLE[def.signature.style] : 0, a = approach(p), key = MV[id].key!;
  setAction(p, id, MV[id].dur, variant); if (oop) p.reblend = false;
  const S = slamPoint(p.g, isTwoHand(id, variant)), mx = s.hand === 'L' ? -S.x : S.x, yaw = Math.atan2(a.x, a.z), c = Math.cos(yaw), n = Math.sin(yaw);
  const wx = rimX(p) - a.x * S.off, wz = -a.z * S.off, Y = Math.max(0.3, COURT.rimY + 0.14 - S.y);
  s.dir = w.rng.sign();
  fly(p, key, id === 'signature' ? 0.18 : 0.1, id === 'signature' ? 0.42 : 0.26, wx - (mx * c + S.z * n), wz - (-mx * n + S.z * c), Y, id === 'signature' ? 0.9 : 0.05, yaw, id === 'threeSixty' ? s.dir : 0, 0.45, oop ? 99 : 6.6);
  s.dur = Math.max(MV[id].dur, key + p.fly!.hang + Math.sqrt(2 * Y / p.gy) + 0.05); p.blockRolled = false;
  w.ev.push({ type: 'dunkStart', idx: p.i, signature: id === 'signature', oop }); if (id !== 'signature') s.turbo = Math.max(0, s.turbo - 0.1);
}
function startLayup(w: World, p: Pl) {
  const s = p.s, a = approach(p); setAction(p, 'layup');
  const key = MV.layup.key!; actionPath(p.g, 'layup', 0, key, s.hand, 1, out);
  const yaw = Math.atan2(a.x, a.z), c = Math.cos(yaw), n = Math.sin(yaw), r = 0.72, W = { x: rimX(p) - a.x * r, y: lerp(2.86, 2.6, p.g.small), z: -a.z * r }, Y = Math.max(0.35, W.y - out.y);
  fly(p, key, 0.09, 0, W.x - (out.x * c + out.z * n), W.z - (-out.x * n + out.z * c), Y, 0.04, yaw, 0, 0.7);
  s.dur = Math.max(MV.layup.dur, key + Math.sqrt(2 * Y / p.gy) + 0.05); w.ev.push({ type: 'shotStart', idx: p.i });
}

// ---------- each tick while shooting ----------
export function updateShooter(w: World, p: Pl) {
  const s = p.s;
  if (s.action === 'jumper' && p.shot) {
    const S = p.shot; if (S.held) { S.charge = chargeAt(s.t); s.charge = S.charge; }
    if (S.held && (!p.pad.shoot || s.t >= METER)) {
      S.held = false; S.tap = s.t < 0.13; if (s.t >= METER) S.label = 'late'; S.relT = Math.max(MIN_RELEASE, S.tap ? MV.jumper.key! : s.t);
    }
    if (!S.held && s.t >= S.relT - 1e-6 && has(w, p)) releaseJumper(w, p);
  } else if (s.action === 'layup' && has(w, p) && s.t >= MV.layup.key! - 1e-6) {
    const c = contestOn(w, p); launch(w, p, 'layup', w.rng.chance(clamp(0.94 - c * 0.55 + 0.012 * (p.st.shooting - 7), 0.1, 0.97)), 'good', c, false);
  } else if (MV[s.action].kind === 'dunk' && has(w, p) && p.fly && s.t >= p.fly.tk - 1e-6) slam(w, p);
}
function releaseJumper(w: World, p: Pl) {
  const S = p.shot!, c = contestOn(w, p), early = S.charge < SWEET, off = Math.max(0, Math.abs(S.charge - SWEET) - sweetHalf(w, p, c)) * (early ? 1 : 8);
  S.label = S.tap ? 'good' : S.label === 'late' ? 'late' : off <= 0 ? 'perfect' : off <= 0.11 ? 'good' : early ? 'early' : 'late';
  const d = distRim(p), fade = clamp(((p.s.pos.x - rimX(p)) * p.s.vel.x + p.s.pos.z * p.s.vel.z) / Math.max(0.1, d));   // leaning away buys room, costs a little touch
  const make = S.long || w.rng.chance(odds(w, p, d, S.label, S.tap ? 0 : Math.max(0, off - 0.11), c) - (S.tap ? 0.03 : 0) - 0.06 * fade);
  p.s.charge = 0; launch(w, p, 'jumper', make, S.label, c, S.long); p.shot = null;
}
export function newShot(w: World, p: Pl, kind: ShotInfo['kind'], three: boolean, sig: boolean, make: boolean): ShotInfo {
  const L = w.lastPass, assist = L.to === p.i && L.from !== p.i && L.from >= 0 && w.s.time - L.time < 4.5 ? L.from : -1;
  w.s.stats[p.i].fga++; w.lastTouch = p.i;
  return { idx: p.i, team: p.s.team, kind, three, sig, make, swish: true, t: 0, touched: false, assist, missed: false };
}
function slam(w: World, p: Pl) {
  const s = p.s, sig = s.action === 'signature', oop = !!p.oop, c = contestOn(w, p), clank = !sig && w.rng.chance(clamp((c - 0.25) * 0.85, 0, 0.5) * (1.42 - 0.06 * p.st.dunk)), sh = newShot(w, p, oop ? 'oop' : 'dunk', false, sig, !clank);
  if (clank) {   // too much traffic: off the back of the rim
    const r = w.rng; sh.swish = false; letGo(w, -p.atk * r.range(1.6, 3.4), r.range(2.6, 4), r.range(-2.4, 2.4), 'shot'); w.free.y = COURT.rimY + 0.24; w.shot = sh; sh.t = 1; p.noGrab = 0.5;
    w.ev.push({ type: 'bounce', pos: { x: rimX(p), y: COURT.rimY, z: 0 }, speed: 6, surface: 'rim' }); return;
  }
  letGo(w, p.atk * 0.2, -5.5, 0, 'shot'); w.free.noRim = true; w.shot = sh; w.s.ball.fire = sig || w.fire[p.i];
  w.ev.push({ type: 'dunk', idx: p.i, hoop: s.team, signature: sig, oop, move: s.action });
}

/** Finds a flight whose real physics gives the wanted result, then lets go of the ball. */
function launch(w: World, p: Pl, kind: 'jumper' | 'layup', make: boolean, label: Label, contest: number, long: boolean) {
  const F = w.free, r = w.rng, d0 = distRim(p), sh = newShot(w, p, kind, d0 > COURT.threeR, long, make); if (long) sh.three = true;
  letGo(w, 0, 0, 0, 'shot'); w.shot = sh; w.s.ball.fire = long || w.fire[p.i]; p.noGrab = 0.35;
  const hx = rimX(p), side = p.atk, dx = hx - F.x, dz = -F.z, d = Math.max(0.05, hyp(dx, dz)), ux = dx / d, uz = dz / d, y0 = F.y, want = side > 0 ? 1 : 2;
  F.wx = -uz * 11; F.wz = ux * 11; F.wy = 0;
  const arc = (ex: number, ez: number, extra: number) => { const top = Math.max(y0, COURT.rimY) + (kind === 'layup' ? 0.24 : 0.4 + 0.12 * d) + extra; lob(F, hx + ex, COURT.rimY, ez, arcTime(y0, COURT.rimY, top)); };
  let ok = false;
  if (make) {
    const roll = r.next(), ang = Math.abs(uz), bankable = d < 5.5 && ang > 0.3 && ang < 0.9, clean = label === 'perfect' ? 0.82 : 0.5;
    const style = kind === 'layup' ? (roll < 0.55 ? 'bank' : 'swish') : roll < clean ? 'swish' : bankable && roll > 0.8 ? 'bank' : 'kiss';
    for (let i = 0; i < 16 && !ok && style !== 'swish'; i++) {
      if (style === 'bank') { const plane = side * (COURT.boardX - COURT.ballR); arc((plane - hx) * (1 + 1 / r.range(0.6, 0.75)), r.range(-0.1, 0.1) + uz * r.range(0, 0.25), r.range(0, 0.35)); }
      else { const q = r.range(0.09, 0.2) * r.sign(), v = r.range(-0.12, 0.12); arc(ux * q - uz * v, uz * q + ux * v, r.range(0, 0.3)); }
      const f = preview(F); ok = f.scored === want && f.endT < 2.4 && f.rim + f.board > 0;
    }
    sh.swish = !ok;
    for (let i = 0; i < 6 && !ok; i++) { arc(r.range(-0.03, 0.03), r.range(-0.03, 0.03), i * 0.12); const f = preview(F); ok = f.scored === want && f.rim === 0 && f.board === 0; }
    if (!ok) { arc(0, 0, 0.3); F.noRim = true; }
  } else {
    sh.swish = false;
    for (let i = 0; i < 18 && !ok; i++) {
      const long_ = label === 'late' ? 1 : label === 'early' ? -1 : r.sign(), q = r.next() < 0.75 ? long_ * r.range(0.19, 0.34) : r.range(-0.08, 0.08), v = Math.abs(q) < 0.1 ? r.sign() * r.range(0.2, 0.32) : r.range(-0.1, 0.1);
      arc(ux * q - uz * v, uz * q + ux * v, r.range(-0.1, 0.25)); const f = preview(F);
      ok = !f.scored && !f.stuck && f.contactT < 8 && f.endT - f.contactT < 1.25 && Math.abs(f.x) < 12.6 && Math.abs(f.z) < 6.8;
    }
    if (!ok) arc(-ux * 0.6, -uz * 0.6, 0);
  }
  w.s.ball.vel.x = F.vx; w.s.ball.vel.y = F.vy; w.s.ball.vel.z = F.vz;
  w.ev.push({ type: 'release', idx: p.i, quality: contest > 0.55 && label !== 'perfect' ? 'heavy' : label, three: sh.three, signature: long });
}

// ---------- alley-oops ----------
const LEAD = 0.13;      // the ball meets the hands this long before the slam
/** Where the ball must be for a dunk started now, LEAD before its key. */
function meet(w: World, p: Pl, id: ActionId) {
  const f = p.fly!, t = f.tk - LEAD, o = flyPos(f, t); actionPath(p.g, id, p.s.variant, t, p.s.hand, p.s.dir, out);
  const c = Math.cos(o.yaw), n = Math.sin(o.yaw); return { x: o.x + out.x * c + out.z * n, y: o.y + out.y, z: o.z - out.x * n + out.z * c, t };
}
const fp = { x: 0, y: 0, z: 0, yaw: 0 };
export function flyPos(f: NonNullable<Pl['fly']>, t: number) {
  const T = f.tk, u = clamp(t / T), u2 = u * u, u3 = u2 * u, a = 2 * u3 - 3 * u2 + 1, b = (u3 - 2 * u2 + u) * T, c = 3 * u2 - 2 * u3, d = (u3 - u2) * T, k = Math.min(t, T) - f.t0;
  fp.x = a * f.x0 + b * f.vx0 + c * f.x1 + d * f.vx1; fp.z = a * f.z0 + b * f.vz0 + c * f.z1 + d * f.vz1;
  fp.y = k <= 0 ? 0 : f.vy * k - 0.5 * f.g * k * k;
  const e = clamp(t / Math.min(T, 0.34)), q = clamp((t - f.t0) / (T - f.t0 - 0.05)); fp.yaw = lerp(f.yaw0, f.yaw1, e * e * (3 - 2 * e)) + f.turns * Math.PI * 2 * q * q * (3 - 2 * q); return fp;
}
/** The lob leaves the passer's hands. */
export function releaseOop(w: World, p: Pl, q: Pl) {
  const self = p === q, d = distRim(q), move: ActionId = w.rng.pick(q.st.dunk >= 8 ? ['dunkTwo', 'dunkOne', 'tomahawk', 'windmill'] : ['dunkTwo', 'dunkOne']);
  const need = MV[move].key! - LEAD, at = self ? Math.max(0.14, (d - 4.4) / 6.5) : Math.max(0.05, (d - 3.8) / 6.5, 0.34 + dist(p, q) / 10 - need), T = at + need, F = w.free;
  letGo(w, 0, 0, 0, 'pass'); q.oop = { at, T, self, move, started: false, dead: 0 };
  const qx = rimX(q) - q.atk * 0.55, qy = COURT.rimY + 0.4, qz = clamp(q.s.pos.z * 0.12, -0.3, 0.3), boardT = self ? clamp(0.24 + d * 0.03, 0.28, T - 0.16) : 0;
  if (self) lob(F, p.atk * (COURT.boardX - COURT.ballR), 3.62, clamp(p.s.pos.z * 0.2, -0.6, 0.6), boardT); else lob(F, qx, qy, qz, T);
  w.pass = { from: p.i, to: q.i, t: 0, T, oop: true, self, tried: 0, boardT, qx, qy, qz };
  if (!self) { w.lastPass.from = p.i; w.lastPass.to = q.i; w.lastPass.time = w.s.time; }
  w.lastTouch = p.i; w.ev.push({ type: 'pass', from: p.i, to: q.i, oop: true });
}
/** Runs the finisher: jog to the take-off, then leave the floor exactly in time. */
export function updateOop(w: World, p: Pl) {
  const J = p.oop!; if (J.started) { if (!p.fly && !p.air) p.oop = null; return; }
  if (stunned(p) || !w.pass || !w.pass.oop || w.pass.to !== p.i) { p.oop = null; return; }
  J.at -= DT; if (J.at > 0) return;
  J.started = true; startDunk(w, p, J.move, true); const m = meet(w, p, J.move), P = w.pass, F = w.free;
  P.T = P.t + m.t; P.qx = m.x; P.qy = m.y; P.qz = m.z; if (P.boardT > 0) P.boardT = Math.min(P.boardT, P.T - 0.12); else lob(F, m.x, m.y, m.z, P.T - P.t);
}
