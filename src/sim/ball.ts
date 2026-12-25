// Who has the ball and where it is: in hand (authored paths), passes, loose balls, catches and pick-ups.
import { COURT } from '../core/types';
import { MOVES } from '../data/moves';
import { actionPath, dribblePath, dribblePeriod, holdPos, type PathOut } from './ballPaths';
import { G, HIT, impact, lob, stepFree } from './ballPhysics';
import { clamp, DT, herm, hyp, lerp } from './math';
import { control, controlHandler, dist, face, has, holder, humanOf, kindOf, setAction, stunned, type Pl, type World } from './world';

const BR = COURT.ballR, a: PathOut = { x: 0, y: 0, z: 0, hands: 'none' }, b: PathOut = { x: 0, y: 0, z: 0, hands: 'none' }, head = { x: 0, y: 0, z: 0 };

export const isDribbling = (p: Pl) => p.dribbled && (p.s.action === 'move' || p.s.action === 'land');
function authored(w: World, p: Pl, t: number, out: PathOut) {
  const s = p.s;
  if (isDribbling(p)) { dribblePath(p.g, s.hand === 'L' ? 1 : -1, s.dribble, p.dFwd, p.dLow, out); return; }
  const k = MOVES[s.action].kind;
  if (k === 'trick' || k === 'dunk' || k === 'shot' || s.action === 'pass' || s.action === 'passOop' || s.action === 'pickup' || s.action === 'rebound') {
    let target: typeof head | undefined;
    if (s.action === 'offTheHead' && p.passTo >= 0) {   // passTo doubles as "whose head"
      const q = w.ps[p.passTo], dx = q.s.pos.x - s.pos.x, dz = q.s.pos.z - s.pos.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw);
      head.x = dx * c - dz * n; head.z = dx * n + dz * c - 0.05; head.y = q.s.pos.y + q.g.H + BR - 0.02; target = head;
    }
    actionPath(p.g, s.action, s.variant, t, s.hand, s.dir, out, target); return;
  }
  const h = holdPos(p.g); out.x = s.hand === 'L' ? -h.x : h.x; out.y = h.y; out.z = h.z; out.hands = 'both';
}
const within = (p: Pl, side: number, o: PathOut) => {
  const x = o.x - side * p.g.sx, y = o.y - p.g.shY; return x * x + y * y + o.z * o.z <= p.g.R * p.g.R;
};

/** Ball in hand. Runs after its holder has moved. */
export function updateHeld(w: World, p: Pl) {
  const s = p.s, B = w.s.ball, F = w.free;
  const speed = hyp(s.vel.x, s.vel.z);
  p.dFwd += (clamp(speed / p.g.sprint) - p.dFwd) * 0.14; p.dLow += ((s.turboOn || p.burstT > 0 ? 0.8 : 0.15) - p.dLow) * 0.12;
  if (isDribbling(p)) {
    const before = s.dribble; s.dribble += DT / dribblePeriod(p.g, p.dFwd, p.dLow); if (s.dribble >= 1) s.dribble -= 1;
    if (before < 0.5 && s.dribble >= 0.5) w.ev.push({ type: 'dribble', idx: p.i, pos: { x: B.pos.x, y: BR, z: B.pos.z } });
  } else s.dribble = 0;
  authored(w, p, s.t, a);
  const c = Math.cos(s.yaw), n = Math.sin(s.yaw);
  if (p.reblend) {   // keep position and speed continuous when the path changes
    p.reblend = false; authored(w, p, s.t + DT, b);
    const wx = B.pos.x + s.vel.x * DT - s.pos.x, wz = B.pos.z + s.vel.z * DT - s.pos.z, vx = B.vel.x - s.vel.x, vz = B.vel.z - s.vel.z;
    p.ox = wx * c - wz * n - a.x; p.oy = B.pos.y + s.vel.y * DT - s.pos.y - a.y; p.oz = wx * n + wz * c - a.z;
    const d = Math.sqrt(p.ox * p.ox + p.oy * p.oy + p.oz * p.oz); p.bT = clamp(0.08 + 0.09 * d, 0.08, 0.17); p.bt = 0;
    p.ovx = vx * c - vz * n - (b.x - a.x) / DT; p.ovy = B.vel.y - s.vel.y - (b.y - a.y) / DT; p.ovz = vx * n + vz * c - (b.z - a.z) / DT;
    const v = Math.sqrt(p.ovx ** 2 + p.ovy ** 2 + p.ovz ** 2), cap = 5 / Math.max(5, v); p.ovx *= cap; p.ovy *= cap; p.ovz *= cap;
  }
  if (p.bt < p.bT) {
    p.bt += DT; const u = clamp(p.bt / p.bT);
    a.x += herm(p.ox, p.ovx, 0, 0, p.bT, u); a.y += herm(p.oy, p.ovy, 0, 0, p.bT, u); a.z += herm(p.oz, p.ovz, 0, 0, p.bT, u);
  }
  if (a.y + s.pos.y < BR) a.y = BR - s.pos.y;
  if (s.action !== 'pickup') {
    const l = (a.hands === 'L' || a.hands === 'both') && within(p, 1, a), r = (a.hands === 'R' || a.hands === 'both') && within(p, -1, a);
    a.hands = l && r ? 'both' : l ? 'L' : r ? 'R' : 'none';
  }
  s.ballHands = a.hands;
  const X = s.pos.x + a.x * c + a.z * n, Y = s.pos.y + a.y, Z = s.pos.z - a.x * n + a.z * c;
  B.vel.x = (X - B.pos.x) / DT; B.vel.y = (Y - B.pos.y) / DT; B.vel.z = (Z - B.pos.z) / DT;
  B.pos.x = X; B.pos.y = Y; B.pos.z = Z; F.x = X; F.y = Y; F.z = Z;
  B.mode = isDribbling(p) || kindOf(p) === 'trick' ? 'dribble' : 'held'; B.fire = w.fire[p.i] || s.action === 'signature' || (s.action === 'jumper' && s.variant === 9);
  const fs = s.action === 'fingerSpin' && s.t > 0.2 && s.t < 0.68 ? 26 : 0;
  if (fs) { B.spin.x = B.spin.z = 0; B.spin.y = lerp(B.spin.y, fs, 0.2); }
  else { const rate = B.mode === 'dribble' ? 5 + speed : 0; B.spin.x += (rate * c - B.spin.x) * 0.15; B.spin.z += (-rate * n - B.spin.z) * 0.15; B.spin.y *= 0.85; }
}

/** The ball leaves the hand (or is knocked away) with this velocity. */
export function letGo(w: World, vx: number, vy: number, vz: number, mode: 'loose' | 'shot' | 'pass' | 'dead') {
  const B = w.s.ball, F = w.free, p = holder(w); if (p) { p.s.ballHands = 'none'; p.dribbled = false; p.possT = 0; }
  B.holder = -1; B.mode = mode; F.x = B.pos.x; F.y = B.pos.y; F.z = B.pos.z; F.vx = vx; F.vy = vy; F.vz = vz; F.net = 0; F.rimT = 0; F.noRim = false;
  F.wx = B.spin.x; F.wy = B.spin.y; F.wz = B.spin.z; B.vel.x = vx; B.vel.y = vy; B.vel.z = vz; w.looseT = 0;
  if (mode === 'loose' || mode === 'dead') { w.shot = null; w.pass = null; w.missT = -1; if (!w.fire.some(Boolean)) B.fire = false; }
}

export function giveBall(w: World, p: Pl, how: 'catch' | 'rebound' | 'steal' | 'pickup' | 'start') {
  const B = w.s.ball, s = p.s, team = s.team, before = w.s.possession, wasLoose = B.mode === 'loose' || B.mode === 'shot';
  B.holder = p.i; w.pass = null; w.shot = null; p.possT = 0; p.dribbled = false; p.noGrab = 0; w.looseT = 0; p.oop = null; p.ai.think = 0; p.ai.holdT = 0; p.ai.mode = ''; p.ai.sized = false; if (how === 'catch') p.ai.passCd = 1.4;
  { const r = w.rng.next(), sh = p.st.shooting - 7, t = how === 'catch' ? 0.42 : 0.29; p.ai.plan = r < t + 0.03 * sh ? 'three' : r < t + 0.18 + 0.03 * sh ? 'pull' : 'drive'; }
  if (how === 'rebound') { w.ev.push({ type: 'rebound', idx: p.i, offensive: w.lastTouch >= 0 && w.ps[w.lastTouch].s.team === team }); w.s.stats[p.i].reb++; w.s.shotClock = w.cfg.shotClock; }
  else if (how === 'steal') { w.s.stats[p.i].stl++; addSafe(p, 1.1); }
  else if (how !== 'start') w.ev.push({ type: 'catch', idx: p.i });
  if (how !== 'catch') addSafe(p, 0.55);
  w.missT = -1; w.lastTouch = p.i;
  if (before !== team || how === 'start') { w.s.possession = team; w.s.shotClock = w.cfg.shotClock; w.lastPass.time = -99; }
  if (how === 'start') setAction(p, 'holdBall');
  else if (p.air) { if (s.action !== 'rebound') { setAction(p, 'rebound'); s.t = 0.34; } else { s.t = Math.max(s.t, 0.3); p.reblend = true; } }
  else if (B.pos.y < 0.42 * p.g.H && wasLoose) { setAction(p, 'pickup'); s.t = 0.1; }
  else if (B.pos.y > p.g.shY + 0.2 * p.g.R && wasLoose) { setAction(p, 'rebound'); s.t = 0.4; }
  else setAction(p, 'catch');
  controlHandler(w, p.i);
}
const addSafe = (p: Pl, t: number) => { p.safeT = Math.max(p.safeT, t); };

// ---------- passing ----------
export function startPass(w: World, p: Pl, to: Pl) {
  setAction(p, 'pass'); p.passTo = to.i; p.passOop = false; face(p, to.s.pos.x, to.s.pos.z, 0.36);
}
export function releasePass(w: World, p: Pl) {
  const q = w.ps[p.passTo], F = w.free; if (!q) return;
  const T = clamp(dist(p, q) / 13.5, 0.2, 1.1);
  letGo(w, 0, 0, 0, 'pass'); aimPass(w, q, T); lob(F, w.path.x, w.path.y, w.path.z, T);
  w.pass = { from: p.i, to: q.i, t: 0, T, oop: false, self: false, tried: 0, boardT: 0, qx: 0, qy: 0, qz: 0 };
  w.lastPass.from = p.i; w.lastPass.to = q.i; w.lastPass.time = w.s.time; w.lastTouch = p.i; p.noGrab = 0.3;
  w.ev.push({ type: 'pass', from: p.i, to: q.i, oop: false });
  const h = humanOf(w, p.i); if (h !== null && humanOf(w, q.i) === null) control(w, h, q.i);
  if (q.s.action === 'move' || q.s.action === 'defend') face(q, p.s.pos.x, p.s.pos.z, T);
}
function aimPass(w: World, q: Pl, T: number) {
  const h = holdPos(q.g), n = Math.sin(q.s.yaw), c = Math.cos(q.s.yaw), z = h.z + 0.1;
  w.path.x = q.s.pos.x + q.s.vel.x * T + z * n; w.path.y = q.s.pos.y + q.g.shY - 0.1 * q.g.R; w.path.z = q.s.pos.z + q.s.vel.z * T + z * c;
}

function flyPass(w: World) {
  const P = w.pass!, F = w.free, q = w.ps[P.to]; P.t += DT; const left = P.T - P.t;
  if (P.boardT > 0 && P.t >= P.boardT) { P.boardT = 0; w.ev.push({ type: 'bounce', pos: { x: F.x, y: F.y, z: F.z }, speed: Math.abs(F.vx), surface: 'board' }); lob(F, P.qx, P.qy, P.qz, Math.max(0.1, left)); }
  if (!P.oop && left > DT) {
    aimPass(w, q, left); const vx = F.vx, vy = F.vy, vz = F.vz; lob(F, w.path.x, w.path.y, w.path.z, left);
    const k = left < 0.12 ? 0.6 : 0.2; F.vx = lerp(vx, F.vx, k); F.vy = lerp(vy, F.vy, k); F.vz = lerp(vz, F.vz, k);
  }
  F.x += F.vx * DT; F.y += F.vy * DT - 0.5 * G * DT * DT; F.z += F.vz * DT; F.vy -= G * DT;
  if (F.y < BR) { F.y = BR; letGoFree(w); return; }
  // defenders in the lane
  for (const d of w.ps) {
    if (d.s.team === w.ps[P.from].s.team || d.i === P.to || stunned(d) || P.tried & (1 << d.i) || P.t < 0.05) continue;
    const dx = F.x - d.s.pos.x, dz = F.z - d.s.pos.z, h = hyp(dx, dz), top = d.s.pos.y + d.g.standReach;
    if (h > 0.6 || F.y > top + 0.1 || F.y < d.s.pos.y + 0.2) continue;
    P.tried |= 1 << d.i;
    const seesIt = dx * Math.sin(d.s.yaw) + dz * Math.cos(d.s.yaw) > -0.1, human = d.s.human !== null;
    let odds = P.oop ? (d.air ? 0.7 : 0) : (seesIt ? 0.34 : 0.1) + 0.04 * (d.st.defense - 6) + (d.air || d.handsUp ? 0.2 : 0); if (!human) odds *= [0.35, 0.7, 1][w.levels[d.s.team]];
    if (!w.rng.chance(odds)) continue;
    if (P.oop) { w.ev.push({ type: 'block', idx: d.i, victim: P.to }); w.s.stats[d.i].blk++; letGoFree(w); F.vx = d.atk * 2 + w.rng.range(-1.5, 1.5); F.vz = w.rng.range(-3, 3); F.vy = 1.5; w.lastTouch = d.i; return; }
    w.ev.push({ type: 'steal', idx: d.i, victim: P.from }); syncFree(w); giveBall(w, d, 'steal'); return;
  }
  if (P.oop) {
    if (left <= DT * 0.5) {
      const ok = q.oop && q.fly && MOVES[q.s.action].kind === 'dunk' && hyp(q.s.pos.x - F.x, q.s.pos.z - F.z) < 1.2;
      if (!ok) { letGoFree(w); return; }
      syncFree(w); w.s.ball.holder = q.i; w.pass = null; w.lastTouch = q.i; q.reblend = true; w.s.possession = q.s.team; q.possT = 0; w.ev.push({ type: 'catch', idx: q.i });
    }
    return;
  }
  if (left <= DT || hyp(F.x - q.s.pos.x, F.z - q.s.pos.z) < q.g.front + BR + 0.12) {
    syncFree(w); if (stunned(q) || kindOf(q) === 'dunk') { letGoFree(w); return; }
    giveBall(w, q, 'catch');
  }
}
function letGoFree(w: World) { w.pass = null; w.s.ball.mode = 'loose'; w.looseT = 0; w.missT = -1; }
export function syncFree(w: World) {
  const B = w.s.ball, F = w.free; B.pos.x = F.x; B.pos.y = F.y; B.pos.z = F.z; B.vel.x = F.vx; B.vel.y = F.vy; B.vel.z = F.vz; B.spin.x = F.wx; B.spin.y = F.wy; B.spin.z = F.wz;
}

/** Ball in the air or on the floor. Returns HIT flags. */
export function updateFree(w: World): number {
  if (w.pass) { flyPass(w); if (w.s.ball.holder < 0) syncFree(w); return 0; }
  const F = w.free, fl = stepFree(F, DT); w.looseT += DT;
  if (fl & 15) {
    const surface = fl & HIT.rim ? 'rim' : fl & HIT.board ? 'board' : fl & HIT.fence ? 'fence' : 'floor';
    w.ev.push({ type: 'bounce', pos: { x: impact.x, y: impact.y, z: impact.z }, speed: impact.speed, surface });
  }
  syncFree(w); return fl;
}

/** Can this player get a hand on the ball right now? Lower is better, 9 = no. */
export function reachScore(w: World, p: Pl): number {
  if (p.noGrab > 0 || stunned(p) || p.fly) return 9;
  const k = p.s.action; if (k === 'steal' && p.s.t < 0.1 || k === 'shove' || k === 'jumper' || k === 'layup' || k === 'celebrate') return 9;
  const F = w.free, dx = F.x - p.s.pos.x, dz = F.z - p.s.pos.z, h = hyp(dx, dz), y = F.y - p.s.pos.y;
  if (p.air) { const top = p.g.shY + p.g.R; return h < 0.66 && y > p.g.shY * 0.55 && y < top + 0.24 ? h * 0.7 : 9; }
  if (h > 0.68 + 0.1 * (p.s.human !== null ? 1 : 0) || y > p.g.standReach + 0.04) return 9;
  return h;
}
export function pickups(w: World) {
  const B = w.s.ball; if (B.holder >= 0 || (B.mode !== 'loose' && B.mode !== 'dead')) return;
  const free = w.s.phase === 'live'; if (free && w.looseT < 0.07) return;
  if (!free && w.s.phase === 'over') return;
  let best: Pl | null = null, bs = 8;
  for (const p of w.ps) {
    if (!free && p.i !== w.receiver) continue;
    let v = reachScore(w, p); if (v > 8) continue; v += w.rng.next() * 0.08; if (v < bs) { bs = v; best = p; }
  }
  if (!best || (!free && w.free.net > 0)) return;
  const reb = free && w.missT >= 0, poked = !reb && free && w.kicked && w.victim >= 0 && w.ps[w.victim].s.team !== best.s.team;
  if (poked) w.ev.push({ type: 'steal', idx: best.i, victim: w.victim });
  w.kicked = false; giveBall(w, best, reb ? 'rebound' : poked ? 'steal' : 'pickup');
}
