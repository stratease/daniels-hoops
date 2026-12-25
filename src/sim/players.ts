// Moving, facing, colliding, tricks and the defensive actions. Humans and bots run through exactly the same code.
import { COURT } from '../core/types';
import { TRICKS_SHOW, type ActionId } from '../data/moves';
import { SWAPS } from './ballPaths';
import { letGo, startPass, giveBall, releasePass } from './ball';
import { clamp, DT, hyp, lerp, smooth, TAU, wrapPi } from './math';
import { poleSlide } from './pole';
import { flyPos, releaseOop, runUp, shoot, updateOop } from './shots';
import { addHype, control, dist, distRim, face, has, holder, humanOf, kindOf, MV, nearestFoe, other, rimX, setAction, stunned, type Pl, type World } from './world';

const GATHER = 0.15, LEAN = 0.86;      // seconds on the floor before a jumper takes off; how far it may travel in all
const BUFFER = 0.16, MAXX = COURT.length / 2 + COURT.playPad, MAXZ = COURT.width / 2 + COURT.playPad;
const down = (v: number) => (v > 0 ? v - DT : 0);

/** Button edges become short buffers, so a press slightly too early still counts. */
export function readPad(p: Pl) {
  const a = p.pad, b = p.was;
  p.bufShoot = a.shoot && !b.shoot ? BUFFER : down(p.bufShoot); p.bufPass = a.pass && !b.pass ? BUFFER : down(p.bufPass);
  if (a.trick && !b.trick) { p.bufTrick = BUFFER; p.trickTurbo = a.turbo; } else p.bufTrick = down(p.bufTrick);
  b.shoot = a.shoot; b.pass = a.pass; b.trick = a.trick;
}
/** May a new action start now? Loops always, the tail of most others too. */
function ready(p: Pl): boolean {
  const s = p.s, k = kindOf(p); if (p.air || p.fly) return false;
  if (k === 'loop') return true;
  if (k === 'trick') return s.t >= s.dur * (s.variant === 1 && s.action === 'hesi' ? 0.45 : 0.6);
  switch (s.action) { case 'catch': return s.t > 0.05; case 'pickup': return s.t > 0.24; case 'rebound': return s.t > 0.5; case 'land': return s.t > 0.07; case 'pass': case 'passOop': return s.t > 0.3; case 'steal': return false; }
  return k === 'emote' && s.t > 0.3 && s.dur < 9;
}

export function act(w: World, p: Pl) {
  const s = p.s, live = w.s.phase === 'live', mine = has(w, p);
  p.handsUp = false; if (p.runUp > 0 && (!live || !mine || stunned(p) || p.fly || p.air || p.bufPass > 0 || p.bufTrick > 0)) p.runUp = 0;
  if (!live) return;
  if (mine) {
    if (p.runUp > 0) { p.bufShoot = 0; runUp(w, p); return; }
    if (p.bufShoot > 0 && ready(p)) { p.bufShoot = 0; shoot(w, p); return; }
    if (p.bufPass > 0 && ready(p)) { p.bufPass = 0; pass(w, p); return; }
    if (p.bufTrick > 0 && ready(p) && (kindOf(p) !== 'trick' || s.t >= s.dur * 0.62)) { p.bufTrick = 0; trick(w, p, p.trickTurbo && !p.gassed && s.turbo > 0.08); }
    return;
  }
  const h = holder(w), foe = !!h && h.s.team !== s.team;
  if (!ready(p) || p.oop) return;
  if (p.bufShoot > 0 && p.jumpCd <= 0) { p.bufShoot = 0; jump(w, p); return; }
  if (p.bufTrick > 0) {
    if (p.trickTurbo && p.shoveCd <= 0 && s.turbo > 0.15) { p.bufTrick = 0; shoveStart(w, p); return; }
    if (p.stealCd <= 0 && !p.trickTurbo) { p.bufTrick = 0; swipe(w, p); return; }
  }
  const hum = humanOf(w, p.i);
  if (p.bufPass > 0 && hum !== null) {   // switch to the team-mate nearest the ball
    p.bufPass = 0; const B = w.s.ball.pos; let best = p, bd = hyp(B.x - s.pos.x, B.z - s.pos.z) - 0.4;
    for (const q of w.ps) if (q.s.team === s.team && humanOf(w, q.i) === null) { const d = hyp(B.x - q.s.pos.x, B.z - q.s.pos.z); if (d < bd) { bd = d; best = q; } }
    if (best !== p) { control(w, hum, best.i); return; }
  }
  p.handsUp = p.pad.pass && foe;
}

// ---------- passing ----------
function pass(w: World, p: Pl) {
  const s = p.s, mx = p.pad.mx, mz = p.pad.mz, m = hyp(mx, mz), turbo = p.pad.turbo && !p.gassed;
  let best: Pl | null = null, bs = -99;
  for (const q of w.ps) {
    if (q === p || q.s.team !== s.team || stunned(q)) continue;
    if (p.pad.passTo === q.i) { best = q; break; }
    const dx = q.s.pos.x - s.pos.x, dz = q.s.pos.z - s.pos.z, d = Math.max(0.2, hyp(dx, dz)), foe = nearestFoe(w, q), open = foe ? Math.min(3, dist(foe, q)) : 3;
    const v = (m > 0.35 ? ((dx * mx + dz * mz) / (d * m)) * 3 : -distRim(q) * 0.08) + open * 0.35 - Math.abs(d - 5) * 0.05; if (v > bs) { bs = v; best = q; }
  }
  if (turbo) {
    let cut: Pl | null = null, cs = 9.5;
    for (const q of w.ps) { if (q === p || q.s.team !== s.team || stunned(q) || q.air || (p.pad.passTo >= 0 && p.pad.passTo !== q.i)) continue; const d = distRim(q) + (q === best ? -1.5 : 0); if (d < cs) { cs = d; cut = q; } }
    if (cut && dist(cut, p) > 1.5) { setAction(p, 'passOop'); p.passTo = cut.i; p.passOop = true; face(p, cut.s.pos.x, cut.s.pos.z, 0.3); return; }
  }
  if (best && !(turbo && towardsRim(p))) { startPass(w, p, best); return; }
  if (towardsRim(p)) { setAction(p, 'passOop'); p.passTo = p.i; p.passOop = true; face(p, rimX(p), 0, 0.3); return; }
  setAction(p, 'hesi', MV.hesi.dur, 1); s.dir = 1; p.trickSeen = true; p.dashX = p.dashZ = 0; face(p, rimX(p), 0, 0.4); p.passTo = -1;   // pump fake
}
function towardsRim(p: Pl) {
  const d = distRim(p), s = p.s; if (d < 2.4 || d > 7.6) return false;
  return (s.vel.x * (rimX(p) - s.pos.x) - s.vel.z * s.pos.z) / d > 2.2;
}

// ---------- tricks ----------
function trick(w: World, p: Pl, show: boolean) {
  const s = p.s, a = p.pad, m = hyp(a.mx, a.mz), side = s.hand === 'R' ? 1 : -1;       // side: the way the ball crosses, +1 = to the player's left
  const yaw = p.faceT > 0 ? p.faceYaw : s.yaw, lx = Math.cos(yaw), lz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw);
  const left = m > 0.3 ? (a.mx * lx + a.mz * lz) / m : 0, fwd = m > 0.3 ? (a.mx * fx + a.mz * fz) / m : 0, foe = nearestFoe(w, p), fd = foe ? dist(foe, p) : 9;
  const inFront = !!foe && fd < 2.4 && (foe.s.pos.x - s.pos.x) * fx + (foe.s.pos.z - s.pos.z) * fz > fd * 0.4;
  let id: ActionId, dash = m > 0.3 ? (Math.abs(left) > 0.25 ? Math.sign(left) : side) : side, go = 4.6, along = 0.9;
  const chain = p.comboT > 0;
  if (a.trickId) { id = a.trickId; if (a.trickSide) dash = a.trickSide; }
  else if (show) {
    const opts = TRICKS_SHOW.filter(t => t !== p.lastTrick && (t !== 'offTheHead' || (inFront && fd > 0.8 && !foe!.air && foe!.g.H < s.pos.y + p.g.H + 0.75)));
    id = inFront && opts.includes('offTheHead') && w.rng.chance(0.5) ? 'offTheHead' : w.rng.pick(opts);
  } else if (m < 0.3) id = chain && p.lastTrick === 'crossover' ? 'betweenLegs' : 'crossover';
  else if (fwd < -0.6) id = 'behindBack';
  else if (Math.abs(left) > 0.88) id = dash === side ? 'crossover' : 'hesi';
  else if (Math.abs(left) > 0.5) id = dash === side ? 'spin' : 'hesi';
  else id = inFront ? 'betweenLegs' : 'hesi';
  if (!a.trickId && !show && chain && p.lastTrick === id && p.same >= 1) id = id === 'spin' ? 'crossover' : 'spin';
  if (id === 'offTheHead' && !inFront) id = 'shakeAndBake';
  if (id === 'behindBack') { go = 3.4; along = -2.6; } else if (id === 'spin') { go = 4.4; along = 2.6; dash = m > 0.3 ? dash : side; }
  else if (id === 'hesi') { go = Math.abs(left) > 0.5 ? 4.6 : 0.6; along = 1.4; } else if (id === 'betweenLegs') { go = 3.8; along = 1.2; }
  else if (id === 'shakeAndBake') { go = 3.4; along = 0.8; } else if (id === 'aroundWorld' || id === 'fingerSpin') { go = 0.6; along = 0.6; } else if (id === 'offTheHead') { go = 0; along = -0.8; }
  if (Math.abs(s.pos.z + lz * dash * 1.3) > MAXZ - 0.3) go *= 0.35;
  p.same = p.lastTrick === id ? p.same + 1 : 0; p.combo = chain ? p.combo + 1 : 1; p.lastTrick = id; p.comboT = 1.5; p.trickSeen = false; p.trickYaw = yaw; p.passTo = id === 'offTheHead' ? foe!.i : -1;
  setAction(p, id); s.dir = SWAPS[id] ? side : dash; if (id === 'spin') dash = m > 0.3 ? dash : side;
  p.dashX = lx * dash * go + fx * along; p.dashZ = lz * dash * go + fz * along; p.dribbled = true; s.dribble = 0;
  const near = fd < 3.2 ? 1 : 0.25, hype = (MV[id].hype ?? 0) * near * Math.pow(0.55, p.same) * (1 + 0.15 * (p.combo - 1)) * 0.8;
  addHype(w, s.team, hype * 0.45); w.s.stats[p.i].tricks++; w.ev.push({ type: 'trick', idx: p.i, move: id, combo: p.combo });
  if (TRICKS_SHOW.includes(id)) s.turbo = Math.max(0, s.turbo - 0.16);
}
/** Halfway through a trick we find out whether the defender bought it. */
function fool(w: World, p: Pl) {
  const s = p.s; p.trickSeen = true; const fx = Math.sin(p.trickYaw), fz = Math.cos(p.trickYaw), dl = Math.max(0.1, hyp(p.dashX, p.dashZ));
  for (const d of w.ps) {
    if (d.s.team === s.team || stunned(d) || d.fly || (d.s.action === 'steal' && !d.swiped)) continue;   // a hand already on its way settles it by itself
    const gap = dist(p, d); if (gap > 2.5 || (d.s.pos.x - s.pos.x) * fx + (d.s.pos.z - s.pos.z) * fz < -0.3) continue;
    if (s.action === 'offTheHead' && d.i === p.passTo) { react(w, d, 'stumble', 0.7); addHype(w, s.team, 0.05); continue; }
    const against = -(d.s.vel.x * p.dashX + d.s.vel.z * p.dashZ) / dl, swiping = d.s.action === 'steal' || d.slowT > 0, air = d.air && d.s.action === 'block';
    const show = TRICKS_SHOW.includes(s.action); if (!show && dl < 2 && s.action !== 'hesi') continue;
    let v = 0.05 + 0.06 * (p.combo - 1) + 0.022 * (p.st.handles - d.st.defense) + (against > 1 ? 0.36 : 0) + (swiping ? 0.42 : 0) + (air ? 0.5 : 0) + (show ? 0.1 : 0);
    v *= clamp(1.25 - (gap - 1) * 0.6, 0.2, 1); if (!w.rng.chance(v)) continue;
    const hard = d.ankleSafe <= 0 && w.rng.chance((against > 1 || swiping || air ? 0.2 : 0.03) + 0.07 * (p.combo - 1));
    if (hard) {
      react(w, d, 'ankleBreak'); d.ankleSafe = 8; w.s.stats[p.i].ankles++; addHype(w, s.team, 0.2); w.ev.push({ type: 'ankles', idx: p.i, victim: d.i });
    } else { react(w, d, 'stumble', 0.62); addHype(w, s.team, 0.04); }
  }
}
export function react(w: World, d: Pl, id: 'stumble' | 'ankleBreak' | 'shotBlocked', dur = MV[id].dur) {
  if (d.fly && !d.air) d.fly = null; d.oop = null;
  if (d.air && id !== 'shotBlocked') { d.slowT = 0.7; return; }
  d.fly = null; setAction(d, id, dur); if (id === 'ankleBreak') { d.s.vel.x *= 0.5; d.s.vel.z *= 0.5; }
}

// ---------- defence ----------
function jump(w: World, p: Pl) {
  const s = p.s, B = w.s.ball, up = B.holder < 0 && B.mode !== 'pass' && !(w.shot && w.shot.t < 0.3);
  setAction(p, up ? 'rebound' : 'block'); p.blockRolled = false;
  const T = p.g.blockRise, want = up ? clamp(COURT.rimY + 0.05 - p.g.standReach, 0.5, 2.4) : p.g.blockH;
  p.gy = (2 * want) / (T * T); p.vy = p.gy * T; s.dur = Math.max(MV[s.action].dur, 0.03 + 2 * T + 0.03); p.jumpCd = s.dur + 0.3;
  const h = holder(w); if (h) face(p, h.s.pos.x, h.s.pos.z, 0.5); else face(p, B.pos.x, B.pos.z, 0.5);
}
function swipe(w: World, p: Pl) {
  const h = holder(w); setAction(p, 'steal'); p.stealCd = 0.75; w.ev.push({ type: 'swipe', idx: p.i });
  const t = h ? h.s.pos : w.s.ball.pos, yaw = Math.atan2(t.x - p.s.pos.x, t.z - p.s.pos.z); face(p, t.x, t.z, 0.35);
  const b = w.s.ball.pos, left = (b.x - p.s.pos.x) * Math.cos(yaw) - (b.z - p.s.pos.z) * Math.sin(yaw); p.s.dir = left >= 0 ? 1 : -1;
}
/** Chance that a swipe landing now gets the ball. It pays when the ball is out in the open: in the middle of a trick, at the bottom of
 *  a dribble, or when the handler runs straight at a waiting defender. Every swipe spoils the next ones for a moment, so mashing does not pay. */
export function stealOdds(w: World, d: Pl, h: Pl): number {
  const k = kindOf(h), s = h.s, gap = dist(d, h); if (h.air || h.fly || h.safeT > 0 || gap > 1.45 || k === 'dunk' || (k === 'shot' && s.t > 0.14)) return 0;
  const b = w.s.ball.pos, reach = hyp(b.x - d.s.pos.x, b.z - d.s.pos.z); if (reach > 1.4) return 0;
  const show = TRICKS_SHOW.includes(s.action), u = s.t / s.dur, open = u > 0.12 && u < 0.85 ? 1 : 0.6, closing = (s.vel.x * (d.s.pos.x - s.pos.x) + s.vel.z * (d.s.pos.z - s.pos.z)) / Math.max(0.1, gap);
  const careless = k === 'loop' && h.comboT <= 0 && !d.s.turboOn ? clamp((closing - 1.6) / 2.4) : 0;
  const expo = k === 'trick' ? (show ? 0.68 : 0.5) * open : s.action === 'move' ? lerp(0.12, 0.34, 1 - Math.abs(s.dribble - 0.5) * 2) + 0.32 * careless : 0.14;
  const side = clamp(1 + (gap - reach) * 1.1, 0.35, 1.25), behind = Math.sin(s.yaw) * (d.s.pos.x - s.pos.x) + Math.cos(s.yaw) * (d.s.pos.z - s.pos.z) < -0.2 ? 0.6 : 1;
  return clamp(expo * side * behind * (1 + 0.055 * (d.st.defense - s_handles(h))) * Math.pow(0.5, d.mash), 0, 0.8);
}
const s_handles = (h: Pl) => h.st.handles;
function swipeLands(w: World, d: Pl) {
  d.swiped = true; const h = holder(w); let got = false;
  if (h && h.s.team !== d.s.team && w.s.phase === 'live') {
    const v = stealOdds(w, d, h) * (d.s.human !== null ? 1 : [0.55, 0.8, 1][w.levels[d.s.team]]); d.mash += 1;
    if (w.rng.chance(v)) {
      got = true; d.mash = 0; addHype(w, d.s.team, 0.1); w.lastTouch = h.i;
      const cleanGrab = w.rng.chance(0.6); react(w, h, 'stumble', 0.45); h.noGrab = 0.45;
      if (cleanGrab) { w.ev.push({ type: 'steal', idx: d.i, victim: h.i }); giveBall(w, d, 'steal'); }
      else poke(w, d, h, 3.2);
    } else if (dist(d, h) < 1.5 && kindOf(h) === 'trick' && w.rng.chance(0.35)) { react(w, d, 'stumble', 0.6); addHype(w, h.s.team, 0.04); return; }
  }
  if (!got) d.slowT = 0.36 + 0.14 * Math.min(3, d.mash);   // reaching and missing leaves you flat-footed, more so each time
}
function poke(w: World, d: Pl, h: Pl, v: number) {
  const dx = h.s.pos.x - d.s.pos.x, dz = h.s.pos.z - d.s.pos.z, l = Math.max(0.1, hyp(dx, dz)), t = w.rng.sign() * w.rng.range(0.5, 1.1);
  letGo(w, ((dx / l) * 0.5 - (dz / l) * t) * v, 1.8, ((dz / l) * 0.5 + (dx / l) * t) * v, 'loose'); w.kicked = true; w.victim = h.i; w.lastTouch = d.i;
}
function shoveStart(w: World, p: Pl) {
  setAction(p, 'shove'); p.shoveCd = 3; p.s.turbo = Math.max(0, p.s.turbo - 0.34); const q = nearestFoe(w, p); if (q && dist(p, q) < 2.5) face(p, q.s.pos.x, q.s.pos.z, 0.3);
}
function shoveLands(w: World, p: Pl) {
  p.swiped = true; const q = nearestFoe(w, p);
  if (!q || dist(p, q) > 1.35 || q.s.pos.y > 0.35 || q.fly || stunned(q) || w.s.phase !== 'live') { p.slowT = 0.45; return; }
  const dx = q.s.pos.x - p.s.pos.x, dz = q.s.pos.z - p.s.pos.z, l = Math.max(0.1, hyp(dx, dz)), pow = p.st.power - q.st.power, held = has(w, q);
  w.ev.push({ type: 'shove', idx: p.i, victim: q.i }); react(w, q, 'stumble', clamp(0.55 + 0.035 * pow, 0.4, 0.85));
  q.s.vel.x = (dx / l) * (4 + 0.2 * pow); q.s.vel.z = (dz / l) * (4 + 0.2 * pow); q.noGrab = 0.4;
  if (held && w.rng.chance(clamp(0.38 + 0.05 * pow, 0.12, 0.7))) poke(w, p, q, 2.8);
}
/** A defender in the air meets the ball. */
export function blocks(w: World) {
  const B = w.s.ball, h = holder(w), S = w.shot; let x: Pl | null = null;
  if (h && ((h.s.action === 'jumper' && h.s.t > 0.25) || (h.s.action === 'layup' && h.s.t > 0.14) || (kindOf(h) === 'dunk' && h.fly && h.s.t > h.fly.tk * 0.45))) x = h;
  else if (S && !S.touched && S.kind !== 'dunk' && S.kind !== 'oop' && S.t < 0.3 && w.free.vy > -1) x = w.ps[S.idx];
  if (!x || (x.s.action === 'jumper' && x.s.variant === 9) || S?.sig) return;
  const dunk = kindOf(x) === 'dunk' && !S;
  for (const d of w.ps) {
    if (d.s.team === x.s.team || !d.air || d.blockRolled || (d.s.action !== 'block' && d.s.action !== 'rebound')) continue;
    const c = 0.2, hx = d.s.pos.x + Math.sin(d.s.yaw) * c, hz = d.s.pos.z + Math.cos(d.s.yaw) * c, gap = hyp(B.pos.x - hx, B.pos.z - hz), y = B.pos.y - d.s.pos.y;
    if (gap > (dunk ? 0.48 : 0.43) + 0.015 * (d.st.defense - 6) || y < d.g.shY - 0.15 || y > d.g.standReach + 0.16) continue;
    d.blockRolled = true;
    if (x.s.action === 'signature') { react(w, d, 'stumble'); d.slowT = 0.8; continue; }
    const v = dunk ? 0.46 + 0.035 * (d.st.defense - x.st.dunk) + 0.015 * (d.st.power - x.st.power) : 0.54 + 0.035 * (d.st.defense - 7);
    if (!w.rng.chance(clamp(v, 0.12, 0.9))) {
      if (dunk) { d.landHard = true; d.slowT = 0.9; addHype(w, x.s.team, 0.12); } continue;   // posterised
    }
    if (h) w.s.stats[x.i].fga++;
    const away = Math.sin(d.s.yaw) * 2.4; w.ev.push({ type: 'block', idx: d.i, victim: x.i }); w.s.stats[d.i].blk++; addHype(w, d.s.team, 0.15);
    letGo(w, away + d.atk * w.rng.range(0.3, 2), w.rng.range(1.2, 2.6), Math.cos(d.s.yaw) * 2 + w.rng.range(-2.2, 2.2), 'loose'); w.lastTouch = d.i; w.kicked = false;
    if (x.air || x.fly) { const v0 = x.fly ? 0 : x.vy; x.fly = null; x.air = x.s.pos.y > 0; x.vy = Math.min(v0, 0); x.gy = 17; }
    x.oop = null; setAction(x, 'shotBlocked'); x.noGrab = 0.45; w.s.streak[x.i] = 0; return;
  }
}

// ---------- movement ----------
export function move(w: World, p: Pl) {
  const s = p.s, v = s.vel, live = w.s.phase === 'live', mine = has(w, p); s.t += p.fly && s.t < p.fly.tk ? DT * p.fly.rate : DT;
  p.slowT = down(p.slowT); p.stealCd = down(p.stealCd); p.shoveCd = down(p.shoveCd); p.jumpCd = down(p.jumpCd); p.safeT = down(p.safeT); p.ankleSafe = down(p.ankleSafe); p.noGrab = down(p.noGrab);
  p.burstT = down(p.burstT); p.comboT = down(p.comboT); if (p.comboT <= 0) p.combo = 0; p.mash = Math.max(0, p.mash - DT * 0.6); if (mine) p.possT += DT;
  let mx = p.pad.mx, mz = p.pad.mz, m = hyp(mx, mz); if (m > 1) { mx /= m; mz /= m; m = 1; } if (m < 0.12) { mx = mz = m = 0; }
  if (p.oop && !p.oop.started) { const d = distRim(p); mx = (rimX(p) - s.pos.x) / d; mz = -s.pos.z / d; m = 1; }
  if (p.runUp > 0) { const d = Math.max(0.1, distRim(p)); mx = (rimX(p) - s.pos.x) / d; mz = -s.pos.z / d; m = 1; }

  // turbo
  const k0 = kindOf(p), want = (p.pad.turbo || p.runUp > 0) && m > 0.3 && !p.gassed && !stunned(p); s.turboOn = (want && (k0 === 'loop' || k0 === 'trick' || k0 === 'offball') && s.turbo > 0) || (!!p.oop && !p.oop.started);
  if (s.turboOn && !p.oop) { s.turbo = Math.max(0, s.turbo - DT / 3.6); if (s.turbo <= 0) p.gassed = true; } else s.turbo = Math.min(1, s.turbo + DT / 5.5); if (p.gassed && s.turbo > 0.18) p.gassed = false;

  // timed moments
  if (s.action === 'pass' && mine && s.t >= MV.pass.key!) releasePass(w, p);
  else if (s.action === 'passOop' && mine && s.t >= MV.passOop.key!) { p.dribbled = false; releaseOop(w, p, w.ps[p.passTo]); }
  else if (s.action === 'steal' && !p.swiped && s.t >= MV.steal.key!) swipeLands(w, p);
  else if (s.action === 'shove' && !p.swiped && s.t >= MV.shove.key!) shoveLands(w, p);
  if (p.oop) updateOop(w, p);
  const kind = kindOf(p);
  if (kind === 'trick' && mine) {
    if (!p.trickSeen && s.t >= s.dur * (s.action === 'offTheHead' ? 0.56 : 0.45)) fool(w, p);
    if (SWAPS[s.action] && s.hand === (s.dir > 0 ? 'R' : 'L') && s.t >= s.dur * (s.action === 'spin' ? 0.78 : 0.5)) s.hand = other(s.hand);
  }
  if (s.t >= s.dur && !p.air && !p.fly) {
    if (kind === 'trick') { p.burstT = 0.4; p.comboT = Math.max(p.comboT, 0.7); }
    setAction(p, mine && !p.dribbled ? 'holdBall' : 'move');
  }

  // resting state: dribble, hold, defend or run
  const h = holder(w);
  if (kindOf(p) === 'loop' && s.dur === Infinity) {
    let a: ActionId = 'move';
    if (mine) { if (!p.dribbled && m > 0.2 && live) p.dribbled = true; if (!p.dribbled) a = 'holdBall'; }
    else if (h && h.s.team !== s.team && live && !s.turboOn) { const d = dist(p, h), far = s.action === 'defend' ? 4.2 : 3.4, chasing = (h.s.pos.x - s.pos.x) * -h.atk < -0.4; if ((d < far && !chasing) || p.handsUp) a = 'defend'; }
    if (a !== s.action && (mine || s.action === 'holdBall' || s.t > 0.22 || p.handsUp)) setAction(p, a); if (s.action === 'defend') s.variant = p.handsUp ? 1 : 0;
  }

  // ---- velocity
  const act = s.action; let cap = s.turboOn ? p.g.sprint : p.g.run, acc = s.turboOn ? 30 : 32, tx = 0, tz = 0;
  if (p.fly) { flight(w, p); footsteps(w, p); yawTo(w, p, m, mx, mz, h); return; }
  if (mine) { cap *= 0.96; if (p.burstT > 0) { cap *= 1.07; acc = 40; } cap *= wall(w, p, mx, mz, m); }
  else if (act === 'defend') cap *= p.handsUp ? 0.6 : 0.97;
  if (p.auto) cap = Math.min(cap, p.g.run) * p.aSpeed;
  if (p.slowT > 0) cap *= 0.42;
  tx = mx * cap; tz = mz * cap;
  if (kind === 'trick' && mine) {
    const u = s.t / s.dur, pulse = act === 'hesi' ? smooth((u - 0.45) / 0.15) : smooth(u / 0.18) * (1 - smooth((u - 0.7) / 0.3) * 0.5), free = act === 'hesi' ? 0.25 + 0.6 * smooth((u - 0.5) / 0.3) : 0.3;
    if (TRICKS_SHOW.includes(act)) { const late = act === 'shakeAndBake' ? smooth((u - 0.55) / 0.2) : 1; tx = tx * 0.42 + p.dashX * late; tz = tz * 0.42 + p.dashZ * late; acc = 24; }
    else { tx = tx * free + p.dashX * pulse; tz = tz * free + p.dashZ * pulse; acc = 46; }
    const n = hyp(tx, tz), lim = p.g.sprint * 1.02; if (n > lim) { tx *= lim / n; tz *= lim / n; }
  } else if (stunned(p)) { tx = tz = 0; acc = act === 'ankleBreak' ? 9 : 11; }
  else if (act === 'jumper') {   // stop and pop: plant hard, then rise. The stick leans the jump, within a stride of where it began
    if (p.air || !p.shot) { tx = v.x; tz = v.z; } else { const lean = clamp((LEAN - hyp(s.pos.x - p.shot.x0, s.pos.z - p.shot.z0)) / (GATHER - Math.min(s.t, GATHER) + 0.7), 0, 1.1); tx = mx * lean; tz = mz * lean; acc = 62; }
  }
  else if (act === 'steal') {   // a short lunge at the ball, then the usual reach
    const b = w.s.ball.pos, dx = b.x - s.pos.x, dz = b.z - s.pos.z, d = Math.max(0.1, hyp(dx, dz)), g = h && h.s.team !== s.team && !p.swiped && d < 2.2 ? clamp((d - 0.5) * 6, 0, 4) : 0; tx = g ? (dx / d) * g : tx * 0.6; tz = g ? (dz / d) * g : tz * 0.6; acc = 44;
  } else if (act === 'shove') { const n = Math.sin(s.yaw), c = Math.cos(s.yaw), g = s.t < 0.2 ? 4.6 : 0.5; tx = n * g; tz = c * g; acc = 60; }
  else if (act === 'pickup') { tx *= 0.45; tz *= 0.45; acc = 26; } else if (act === 'land') { const q = p.landHard ? 0.3 : 0.7; tx *= q; tz *= q; }
  else if (act === 'celebrate' || act === 'dejected' || act === 'taunt') { if (m > 0.3 && s.t > 0.5) setAction(p, 'move'); tx = tz = 0; acc = 26; }
  else if (act === 'victory' || act === 'defeat') { tx = tz = 0; acc = 26; }
  if (p.air && act !== 'jumper') {   // drift towards the ball a little: jumps should feel magnetic, not lawyerly
    const b = w.s.ball.pos, dx = b.x - s.pos.x, dz = b.z - s.pos.z, d = hyp(dx, dz); acc = 7; tx = v.x; tz = v.z;
    if (!mine && d > 0.15 && d < 1.7 && (act === 'block' || act === 'rebound')) { const f = Math.min(3.4, d * 5); tx = (dx / d) * f; tz = (dz / d) * f; acc = 14; }
  }
  const dvx = tx - v.x, dvz = tz - v.z, dv = hyp(dvx, dvz), braking = tx * v.x + tz * v.z < 0 || (m === 0 && acc > 12 && kind === 'loop');
  const step = (braking ? acc * 1.35 : acc) * DT, f = dv > step ? step / dv : 1; v.x += dvx * f; v.z += dvz * f;

  // ---- vertical
  const launch = act === 'jumper' ? GATHER : act === 'block' || act === 'rebound' ? 0.03 : Infinity;
  if (!p.air && s.t >= launch && s.t < launch + DT * 1.5 && (act !== 'rebound' || !mine) && p.vy >= 0) {
    if (act === 'jumper') { const T = 0.33; p.gy = (2 * p.g.jumperH) / (T * T); p.vy = p.gy * T; }
    p.air = true; w.ev.push({ type: 'jump', idx: p.i });
  }
  fall(w, p);
  s.pos.x += v.x * DT; s.pos.z += v.z * DT; bounds(p, tx, tz);
  footsteps(w, p); yawTo(w, p, m, mx, mz, h);
}
function bounds(p: Pl, wx = 0, wz = 0) {
  const o = p.s.pos, v = p.s.vel;
  if (o.x > MAXX) { o.x = MAXX; if (v.x > 0) v.x = 0; } else if (o.x < -MAXX) { o.x = -MAXX; if (v.x < 0) v.x = 0; }
  if (o.z > MAXZ) { o.z = MAXZ; if (v.z > 0) v.z = 0; } else if (o.z < -MAXZ) { o.z = -MAXZ; if (v.z < 0) v.z = 0; }
  poleSlide(o, v, p.g.rad, wx, wz);
}
function fall(w: World, p: Pl) {
  const s = p.s; if (!p.air) { s.vel.y = 0; return; }
  s.pos.y += p.vy * DT - 0.5 * p.gy * DT * DT; p.vy -= p.gy * DT; s.vel.y = p.vy;
  if (s.pos.y > 0 || p.vy > 0) return;
  const hit = -p.vy; s.pos.y = 0; p.air = false; p.vy = 0; s.vel.y = 0; w.ev.push({ type: 'land', idx: p.i, speed: hit });
  if (has(w, p) && s.action === 'rebound') { p.landHard = false; return; }
  if (stunned(p) && s.action !== 'shotBlocked') return;
  if (p.landHard) { p.landHard = false; setAction(p, 'stumble', 0.8); return; }
  if (s.action === 'signature' || (kindOf(p) === 'dunk' && w.rng.chance(0.35) && w.s.phase === 'scored')) { setAction(p, 'taunt'); return; }
  setAction(p, 'land'); p.jumpCd = Math.max(p.jumpCd, 0.25);
}
/** Dunks and layups follow a planned arc, so the ball hand arrives exactly at the rim. */
function flight(w: World, p: Pl) {
  const f = p.fly!, s = p.s, before = s.t - DT * f.rate, o = flyPos(f, s.t);
  if (s.t <= f.tk + 1e-6) {
    s.vel.x = (o.x - s.pos.x) / DT; s.vel.z = (o.z - s.pos.z) / DT; s.vel.y = (o.y - s.pos.y) / DT; s.pos.x = o.x; s.pos.y = Math.max(0, o.y); s.pos.z = o.z; poleSlide(s.pos, s.vel, p.g.rad);
    if (before < f.t0 && s.t >= f.t0) { p.air = true; w.ev.push({ type: 'jump', idx: p.i }); }
  } else if (s.t <= f.tk + f.hang) {   // hanging on the rim, swinging a little
    const u = (s.t - f.tk) / f.hang; s.vel.x = (f.x1 - s.pos.x) * 4; s.vel.z = (f.z1 - s.pos.z) * 4; s.vel.y = -0.5 * u; s.pos.x += s.vel.x * DT; s.pos.z += s.vel.z * DT; s.pos.y = Math.max(0, s.pos.y + s.vel.y * DT);
  } else {
    p.fly = null; p.air = true; p.vy = 0; p.gy = 17; const b = 0.6; s.vel.x = -p.atk * (kindOf(p) === 'dunk' ? b : 0.2); s.vel.z *= 0.3; return;
  }
  s.yaw = wrapPi(o.yaw);
}
/** A defender planted in the way slows the ball handler down; power decides how much. */
function wall(w: World, p: Pl, mx: number, mz: number, m: number) {
  if (m < 0.2) return 1; let k = 1;
  for (const d of w.ps) {
    if (d.s.team === p.s.team || stunned(d) || d.s.pos.y > 0.5 || d.slowT > 0) continue;
    const dx = d.s.pos.x - p.s.pos.x, dz = d.s.pos.z - p.s.pos.z, l = Math.max(0.05, hyp(dx, dz)), reach = p.g.rad + d.g.rad + 0.5; if (l > reach) continue;
    const front = (dx * mx + dz * mz) / (l * m); if (front < 0.3) continue;
    const pow = clamp(0.5 + 0.06 * (d.st.power - p.st.power) + 0.03 * (d.st.defense - 7), 0.2, 0.85), cut = pow * front * clamp((reach - l) / 0.35) * (p.burstT > 0 || kindOf(p) === 'trick' ? 0.45 : 1); k = Math.min(k, 1 - cut);
  }
  return k;
}
function yawTo(w: World, p: Pl, m: number, mx: number, mz: number, h: Pl | null) {
  if (p.fly) { p.yv = 0; return; }
  const s = p.s, k = kindOf(p), mine = has(w, p), sp = hyp(s.vel.x, s.vel.z); let t = s.yaw, rate = 14;
  p.faceT = down(p.faceT); const f = mine ? nearestFoe(w, p) : null, sizeUp = !!f && dist(p, f) < 3.4;   // facing up a defender: small steps keep the chest to the rim
  p.running = sp > (sizeUp ? (p.running ? 2.6 : 3.4) : p.running ? 0.5 : 1.4);
  if (k === 'trick' && mine && !(s.action === 'hesi' && s.variant === 1)) {
    if (s.action === 'spin') { const u = smooth((s.t / s.dur - 0.06) / 0.76); s.yaw = wrapPi(p.trickYaw - s.dir * TAU * u); p.yv = 0; return; }
    if (s.t > s.dur * 0.6 && m > 0.2) t = Math.atan2(mx, mz); else t = p.trickYaw;
  } else if (stunned(p)) { p.yv = 0; return; }
  else if (s.action === 'jumper' || s.action === 'layup') { t = Math.atan2(rimX(p) - s.pos.x, -s.pos.z); rate = 20; }
  else if (s.action === 'victory') { t = 0; rate = 5; }   // the winners turn to the camera
  else if (p.faceT > 0) { t = p.faceYaw; rate = 20; }
  else if (p.auto && !Number.isNaN(p.aFace) && sp < 1.2) t = p.aFace;
  else if (s.action === 'defend' && h) t = Math.atan2(h.s.pos.x - s.pos.x, h.s.pos.z - s.pos.z);
  else if (p.running && m > 0.1) t = Math.atan2(s.vel.x, s.vel.z);
  else if (mine) t = w.s.phase === 'live' ? Math.atan2(rimX(p) - s.pos.x, -s.pos.z) : s.yaw;
  else { const b = w.s.ball.pos; if (hyp(b.x - s.pos.x, b.z - s.pos.z) > 0.7) t = Math.atan2(b.x - s.pos.x, b.z - s.pos.z); rate = 9; }
  p.yv += clamp(clamp(wrapPi(t - s.yaw) * 13, -rate, rate) - p.yv, -3.2, 3.2);   // eased start, so nobody snaps round
  s.yaw = wrapPi(s.yaw + p.yv * DT);
}
function footsteps(w: World, p: Pl) {
  const s = p.s, v = hyp(s.vel.x, s.vel.z); if (s.pos.y > 0.02 || v < 0.6) return;
  p.stride += (v * DT) / (p.g.H * (0.36 + 0.055 * v)); if (p.stride >= 1) { p.stride -= 1; w.ev.push({ type: 'step', idx: p.i, hard: v > 5.6 || (kindOf(p) === 'trick') }); }
}
/** Soft circles: nobody walks through anybody, nobody jitters. */
export function collide(w: World) {
  const n = w.ps.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = w.ps[i], b = w.ps[j]; if (a.fly || b.fly || a.s.pos.y > 0.6 || b.s.pos.y > 0.6) continue;
    const dx = b.s.pos.x - a.s.pos.x, dz = b.s.pos.z - a.s.pos.z, d = hyp(dx, dz), R = a.g.rad + b.g.rad + 0.04; if (d >= R) continue;
    const nx = d > 0.01 ? dx / d : i & 1 ? 1 : -1, nz = d > 0.01 ? dz / d : 0, ma = mass(w, a), mb = mass(w, b), ka = mb / (ma + mb), kb = 1 - ka, push = Math.min((R - d) * 0.3, 0.05);
    a.s.pos.x -= nx * push * ka; a.s.pos.z -= nz * push * ka; b.s.pos.x += nx * push * kb; b.s.pos.z += nz * push * kb;
    const rel = (b.s.vel.x - a.s.vel.x) * nx + (b.s.vel.z - a.s.vel.z) * nz;
    if (rel < 0) { const q = -rel * 0.35; a.s.vel.x -= nx * q * ka; a.s.vel.z -= nz * q * ka; b.s.vel.x += nx * q * kb; b.s.vel.z += nz * q * kb; }
    bounds(a); bounds(b);
  }
}
function mass(w: World, p: Pl) { return (0.6 + p.st.power * 0.1) * (p.s.action === 'defend' ? 1.5 : 1) * (kindOf(p) === 'trick' || p.burstT > 0 ? 1.25 : 1) * (stunned(p) ? 0.5 : 1); }
