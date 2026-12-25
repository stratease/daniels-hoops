// Bots. They only ever fill in a Pad, so they obey the same rules, meters and cooldowns as people.
// Difficulty = reaction delay, shot timing error, ambition and habits; never extra speed or luck.
import { COURT } from '../core/types';
import { TRICKS_SHOW, type ActionId } from '../data/moves';
import { startPass, reachScore } from './ball';
import { flight, preview } from './ballPhysics';
import { clamp, DT, hyp, lerp } from './math';
import { around } from './pole';
import { stealOdds } from './players';
import { contestOn, odds } from './shots';
import { dist, distRim, has, HIST, holder, kindOf, MV, nearestFoe, rimX, stunned, type Pl, type World } from './world';

const LV = [
  { react: 0.44, stick: 0.86, gap: 2.1, err: 0.1, tricks: 0.22, show: 0.1, steal: 0.12, block: 0.22, turbo: 0.12, bite: 0.7, fake: 0.5, think: 0.42, oop: 0.05, shove: 0.01, late: 0.13 },
  { react: 0.27, stick: 1, gap: 1.6, err: 0.062, tricks: 0.6, show: 0.22, steal: 0.45, block: 0.5, turbo: 0.65, bite: 0.42, fake: 0.3, think: 0.26, oop: 0.25, shove: 0.04, late: 0.06 },
  { react: 0.16, stick: 1, gap: 1.25, err: 0.042, tricks: 0.85, show: 0.3, steal: 0.36, block: 0.74, turbo: 1, bite: 0.22, fake: 0.12, think: 0.16, oop: 0.5, shove: 0.045, late: 0.02 },
] as const;
const rank = (w: World, p: Pl) => w.levels[p.s.team], lv = (w: World, p: Pl) => LV[rank(w, p)];

function clear(p: Pl) { const a = p.pad; a.mx = a.mz = 0; a.shoot = a.pass = a.trick = a.turbo = false; a.passTo = -1; a.trickId = null; a.trickSide = 0; }
/** Stick towards a point, easing in when close. */
function steer(p: Pl, x: number, z: number, k: number, ease = 0.6) {
  const q = around(p.s.pos, p.g.rad, x, z), dx = q.x - p.s.pos.x, dz = q.z - p.s.pos.z, d = hyp(dx, dz); if (d < 0.12) { p.pad.mx = p.pad.mz = 0; return d; }
  const m = Math.min(1, d / ease) * k; p.pad.mx = (dx / d) * m; p.pad.mz = (dz / d) * m; return d;
}
function heading(p: Pl, x: number, z: number, k: number) { const l = Math.max(0.01, hyp(x, z)); p.pad.mx = (x / l) * k; p.pad.mz = (z / l) * k; }

/** Shared bookkeeping, once per tick: who guards whom, where the loose ball comes down. */
export function scout(w: World) {
  if ((w.marksT -= DT) <= 0) {
    w.marksT = 0.35;
    for (const t of [0, 1]) {
      const D = w.ps.filter(p => p.s.team === t), O = w.ps.filter(p => p.s.team !== t), left = new Set(O.map(o => o.i));
      const claim = (d: Pl) => { let b = -1, bd = 1e9; for (const i of left) { const v = dist(d, w.ps[i]) - (w.marks[d.i] === i ? 1.6 : 0); if (v < bd) { bd = v; b = i; } } w.marks[d.i] = b; left.delete(b); };
      for (const d of D) if (d.s.human !== null) claim(d);
      const bots = D.filter(d => d.s.human === null), h = holder(w);
      if (h && h.s.team !== t && left.has(h.i) && bots.length) {   // somebody always takes the ball
        bots.sort((a, b) => dist(a, h) - (w.marks[a.i] === h.i ? 1.5 : 0) - dist(b, h) + (w.marks[b.i] === h.i ? 1.5 : 0) || a.i - b.i); const f = bots.shift()!; w.marks[f.i] = h.i; left.delete(h.i);
      }
      for (const d of bots) claim(d);
    }
  }
  spacing(w);
  if (w.s.ball.holder < 0 && !w.pass && (w.landT -= DT) <= 0) { w.landT = 0.1; const f = preview(w.free, 2.2); w.landX = f.x; w.landZ = f.z; }
  if (w.s.ball.holder >= 0 || w.pass) { w.landT = 0; w.chaser[0] = w.chaser[1] = -1; }
  else if (w.landT > 0.09) for (const t of [0, 1]) {
    let b = -1, bd = 1e9; const x = lerp(w.free.x, w.landX, 0.75), z = lerp(w.free.z, w.landZ, 0.75);
    for (const p of w.ps) if (p.s.team === t && !stunned(p) && !p.fly) { const v = hyp(p.s.pos.x - x, p.s.pos.z - z) - (w.chaser[t] === p.i ? 0.6 : 0) + (p.noGrab > 0 ? 0.8 : 0); if (v < bd) { bd = v; b = p.i; } }
    w.chaser[t] = b;
  }
}

/** Five places to stand on offence, as (distance from the rim line, z). Team-mates take the pair that spreads the floor best. */
const SPOTS: [number, number][] = [[1.2, 5.6], [1.2, -5.6], [5.4, 4.7], [5.4, -4.7], [7.7, 0]];
function spacing(w: World) {
  if ((w.spotsT -= DT) > 0 || w.ps.length <= 2) return; w.spotsT = 0.8;
  const h = holder(w); if (!h) return; const rx = rimX(h), hx = (rx - h.s.pos.x) * h.atk, hz = h.s.pos.z, M = w.ps.filter(q => q.s.team === h.s.team && q !== h);
  const cost = (q: Pl, i: number) => { const [sx, sz] = SPOTS[i], x = rx - q.atk * sx, near = hyp(hx - sx, hz - sz); return hyp(q.s.pos.x - x, q.s.pos.z - sz) * 0.55 + Math.max(0, 5 - near) * 2.2 - (q.ai.spot === i ? 2.5 : 0) + (i < 2 ? 0.7 : 0); };
  let bi = -1, bj = -1, bv = 1e9;
  for (let i = 0; i < 5; i++) { if (M.length < 2) { const v = cost(M[0], i); if (v < bv) { bv = v; bi = i; } continue; } for (let j = 0; j < 5; j++) if (i !== j) { const v = cost(M[0], i) + cost(M[1], j) + Math.max(0, 6 - hyp(SPOTS[i][0] - SPOTS[j][0], SPOTS[i][1] - SPOTS[j][1])) * 0.8; if (v < bv) { bv = v; bi = i; bj = j; } } }
  M[0].ai.spot = bi; if (M.length > 1) M[1].ai.spot = bj;
}

export function think(w: World, p: Pl) {
  clear(p); const A = p.ai, h = holder(w);
  A.think -= DT; A.trickCd -= DT; A.burst -= DT; A.fooled -= DT; A.passCd -= DT; A.modeT -= DT;
  if (stunned(p)) { p.sx = p.sz = 0; return; }
  if (h === p) { if (w.practice) spar(w, p); else attack(w, p); }
  else if (!h && !w.pass) loose(w, p);
  else if (w.s.possession === p.s.team) support(w, p, h ?? w.ps[w.pass!.to]);
  else defend(w, p, h);
  p.sx += (p.pad.mx - p.sx) * 0.3; p.sz += (p.pad.mz - p.sz) * 0.3; p.pad.mx = p.sx; p.pad.mz = p.sz;   // thumbs are not instant
}

// ---------- with the ball ----------
/** The sparring partner in practice just gives the ball back. */
function spar(w: World, p: Pl) {
  if (p.possT < 0.5 || kindOf(p) !== 'loop') return; let q: Pl | null = null;
  for (const h of w.ps) if (h.s.human !== null && (!q || dist(p, h) < dist(p, q))) q = h;
  if (q && dist(p, q) > 1) startPass(w, p, q);
}
function value(w: World, p: Pl, contest: number) {   // points expected from a normal shot here
  const d = distRim(p); if (d < 2.6) return 1.85 - contest * 0.9;
  const good = [0.12, 0.45, 0.7][rank(w, p)]; return (d > COURT.threeR ? 3 : 2) * (good * odds(w, p, d, 'perfect', 0, contest) + (1 - good) * odds(w, p, d, 'good', 0, contest) * (rank(w, p) ? 0.9 : 0.7));
}
/** How much the way to the rim is blocked, and by whom. */
const lane = { foe: null as Pl | null, amount: 0, lat: 0 };
function scanLane(w: World, p: Pl, look = 3) {
  const d = Math.max(0.1, distRim(p)), ux = (rimX(p) - p.s.pos.x) / d, uz = -p.s.pos.z / d; lane.foe = null; lane.amount = 0; lane.lat = 0;
  for (const q of w.ps) {
    if (q.s.team === p.s.team || stunned(q)) continue; const dx = q.s.pos.x - p.s.pos.x, dz = q.s.pos.z - p.s.pos.z, a = dx * ux + dz * uz; if (a < -0.1 || a > Math.min(d, look)) continue;
    const lat = dx * uz - dz * ux, v = clamp(1.5 - Math.abs(lat)) * clamp(1.4 - a / look); if (v > lane.amount) { lane.amount = v; lane.foe = q; lane.lat = lat; }
  }
  return lane;
}
function press(w: World, p: Pl, turbo: boolean) {
  const L = lv(w, p); p.pad.shoot = true; p.pad.turbo = turbo; p.ai.relAt = 0.455 + L.late * 0.35 + w.rng.gauss() * L.err;
}
function attack(w: World, p: Pl) {
  const A = p.ai, L = lv(w, p), s = p.s, d = distRim(p), rx = rimX(p), ux = (rx - s.pos.x) / Math.max(0.1, d), uz = -s.pos.z / Math.max(0.1, d), r = w.rng;
  if (s.action === 'jumper') { p.pad.shoot = s.t < A.relAt; return; }
  if (kindOf(p) === 'trick') {   // roll out of the trick towards the open side
    heading(p, ux + p.dashX * 0.12, uz + p.dashZ * 0.12, 1); p.pad.turbo = L.turbo > 0.5; if (s.t < s.dur * 0.75) return;
  } else if (kindOf(p) !== 'loop' && s.action !== 'land' && s.action !== 'catch') { heading(p, ux, uz, 0.6); return; }
  A.holdT += DT; const foe = nearestFoe(w, p), fd = foe ? dist(p, foe) : 9, block = scanLane(w, p, 3.2), clock = w.cfg.shotClock > 0 ? w.s.shotClock : 20;
  const rush = clamp(A.holdT / (rank(w, p) ? 11 : 8)) + (clock < 4 ? 0.6 : 0), past = s.pos.x * p.atk > 0;
  // signature: worth waiting for, not worth wasting
  if (w.s.hype[s.team] >= 1 && past && d < 7.6 && r.chance([0.01, 0.05, 0.15][rank(w, p)])) { heading(p, ux, uz, 1); press(w, p, true); return; }

  if (A.think <= 0) {
    A.think = L.think * r.range(0.7, 1.3);
    const c = contestOn(w, p), mine = value(w, p, c) * r.range(1 - 0.12 * (3 - rank(w, p)), 1 + 0.12 * (3 - rank(w, p)));
    if (d < 3.6 && (block.amount < 0.55 || d < 2.2 || rush > 0.7)) {
      const toRim = s.vel.x * ux + s.vel.z * uz, dunk = s.turbo > 0.1 && !p.gassed && (d < 1.9 || toRim > 1.5) && r.chance([0.3, 0.7, 0.85][rank(w, p)] * lerp(0.6, 1.1, p.st.dunk / 10));
      if (dunk || d < 2.55) { press(w, p, dunk); heading(p, ux, uz, 1); return; }
    }
    // each possession has a plan, so bots mix drives, pull-ups and threes; an empty lane or a dying clock overrides it
    const three = d > COURT.threeR, fits = three ? A.plan === 'three' : A.plan !== 'drive' && A.holdT > 1.2, need = lerp([0.95, 1.05, 1.1][rank(w, p)], 0.55, clamp(rush)) + (fits ? 0 : (three ? 1.9 : 1.1) * (1 - 0.8 * clamp(rush)));
    if (d > 2.6 && d < 8.8 && past && mine > need && c < 0.2 + rush * 0.5 && A.holdT > 0.5) { press(w, p, false); return; }
    if (clock < 1.2 || (rank(w, p) === 0 && rush > 0.95 && past)) { press(w, p, false); return; }
    if (w.ps.length > 2 && A.passCd <= 0 && lookForPass(w, p, mine, d, rush)) return;
    if (block.foe && fd < 2.3 && A.trickCd <= 0 && d < 9.5 && past && r.chance(L.tricks * (A.mode === 'probe' ? 0.35 : 1) * (w.ps.length > 2 ? 0.55 : 1))) { trickNow(w, p, block.foe, block.lat); return; }
    if (!A.sized && d < 8.8 && past) { A.sized = true; if (block.foe && r.chance(0.8)) { A.mode = 'probe'; A.modeT = w.ps.length > 2 ? r.range(0.4, 1) : r.range(0.9, 2.1); A.side = r.sign(); } }
    if (A.modeT <= 0) { A.mode = r.chance(0.72 + rush * 0.3) || A.burst > 0 ? 'drive' : 'probe'; A.modeT = r.range(0.5, 1.2); A.side = block.foe ? (block.lat >= 0 ? -1 : 1) : r.sign(); if (Math.abs(s.pos.z) > 4.6) A.side = s.pos.z * p.atk > 0 ? 1 : -1; }
  }
  if (!past || d > 9.5) {   // bring it up
    const free = !block.foe; A.mode = 'drive'; steer(p, rx - p.atk * 6.4, clamp(s.pos.z * 0.6 + A.side * 1.2, -4, 4), L.stick * (free ? 1 : 0.86)); p.pad.turbo = L.turbo > 0.5 && free && s.turbo > 0.25; return;
  }
  // rotate the direct line around the man in the way
  const b = block.amount, turn = A.mode === 'probe' ? 1.35 : b > 0.1 ? lerp(0.35, 1.05, clamp(b)) : 0, q = turn * A.side, cs = Math.cos(q), sn = Math.sin(q);
  let hx = ux * cs - uz * sn, hz = ux * sn + uz * cs; if (Math.abs(s.pos.z) > 5.6 && hz * s.pos.z > 0) hz = -hz * 0.3;
  if (A.mode === 'probe' && d < 4.5) { hx -= ux * 0.6; hz -= uz * 0.6; }
  heading(p, hx, hz, L.stick * (A.mode === 'probe' ? 0.55 : 1));
  p.pad.turbo = s.turbo > 0.12 && r.next() < L.turbo && A.mode === 'drive' && (A.burst > 0 || b < 0.45 || d < 4.5);
}
function trickNow(w: World, p: Pl, foe: Pl, lat: number) {
  const A = p.ai, L = lv(w, p), r = w.rng, s = p.s, hot = w.s.hype[s.team], yaw = s.yaw, lx = Math.cos(yaw), lz = -Math.sin(yaw);
  const drift = foe.s.vel.x * lx + foe.s.vel.z * lz; let side = Math.abs(drift) > 0.8 ? -Math.sign(drift) : r.sign(); if (Math.abs(s.pos.z) > 4.8 && lz * side * s.pos.z > 0) side = -side;
  const natural = s.hand === 'R' ? 1 : -1, show = r.chance(L.show * (w.ps.length > 2 ? 0.6 : 1)) && s.turbo > 0.35 && hot < 1 && dist(p, foe) > 0.9;
  p.pad.trick = true; p.pad.turbo = show; p.pad.trickSide = side;
  if (!show) { const k: ActionId[] = side === natural ? ['crossover', 'crossover', 'betweenLegs', 'spin', 'behindBack'] : ['hesi', 'hesi', 'betweenLegs']; p.pad.trickId = r.pick(k); }
  A.side = side; A.mode = 'drive'; A.modeT = 0.9; A.burst = 0.95; const chain = r.chance(0.2 + 0.2 * rank(w, p)) && p.combo < 3; A.trickCd = chain ? 0.35 : r.range(1.1, 2.4) - 0.3 * rank(w, p); A.think = 0.2; void lat;
}
/** Finds an open team-mate; people come first. */
function lookForPass(w: World, p: Pl, mine: number, d: number, rush: number): boolean {
  let best: Pl | null = null, bv = mine + 0.36 - rush * 0.3, lobIt = false; const L = lv(w, p);
  for (const q of w.ps) {
    if (q === p || q.s.team !== p.s.team || stunned(q) || q.air) continue; const gap = dist(p, q); if (gap < 2 || gap > 13) continue;
    const dx = (q.s.pos.x - p.s.pos.x) / gap, dz = (q.s.pos.z - p.s.pos.z) / gap; let safe = 1;
    for (const f of w.ps) if (f.s.team !== p.s.team) { const ax = f.s.pos.x - p.s.pos.x, az = f.s.pos.z - p.s.pos.z, a = ax * dx + az * dz; if (a > 0.5 && a < gap - 0.6) safe = Math.min(safe, clamp((Math.abs(ax * dz - az * dx) - 0.4) / 0.8)); }
    if (safe < 0.35) continue; const qd = distRim(q), foe = nearestFoe(w, q), open = foe ? dist(foe, q) : 4, ahead = qd < d - 5 && open > 1.6 ? 0.5 : 0;
    const v = value(w, q, clamp(0.5 - open * 0.2)) * (0.7 + 0.3 * safe) + ahead + (q.s.human !== null ? (p.possT > 0.9 ? 0.6 : 0.2) : 0); if (v <= bv) continue; bv = v; best = q;
    lobIt = qd < 6 && qd > 1.2 && open > 0.9 && (!foe || distRim(q) < hyp(foe.s.pos.x - rimX(p), foe.s.pos.z) + 0.5 || q.ai.mode === 'cut') && w.rng.chance(L.oop) && p.s.turbo > 0.1;
  }
  if (!best) return false; p.pad.pass = true; p.pad.passTo = best.i; p.pad.turbo = lobIt; p.ai.passCd = 1.3; heading(p, best.s.pos.x - p.s.pos.x, best.s.pos.z - p.s.pos.z, 0.5); return true;
}

// ---------- team-mate has it ----------
function support(w: World, p: Pl, h: Pl) {
  const A = p.ai, L = lv(w, p), rx = rimX(p), a = p.atk, hz = h.s.pos.z, side = hz === 0 ? 1 : Math.sign(hz), hd = distRim(h);
  if (w.shot || h.s.action === 'jumper') { crash(w, p); return; }
  if (A.mode === 'cut') { if (A.modeT > 0) { const d = steer(p, rx - a * 1.4, -side * 0.4, 1); p.pad.turbo = d > 1 && L.turbo > 0.3; return; } A.mode = ''; A.cutT = w.rng.range(2.2, 4.5) + (rank(w, p) === 0 ? 2 : 0); }
  A.cutT -= DT; const foe = nearestFoe(w, p), pd = distRim(p);
  if (A.cutT <= 0 && h.s.pos.x * a > 1 && hd > 4.5 && pd > 3.4) { const beat = foe && distRimFor(foe, rx) > pd - 0.4; if (beat || w.rng.chance(0.35)) { A.mode = 'cut'; A.modeT = 1.15; return; } A.cutT = 0.8; }
  const S = SPOTS[A.spot >= 0 ? A.spot : 2 + (p.s.slot & 1)], x = rx - a * S[0], z = S[1];
  const wob = Math.sin(w.s.time * 0.9 + p.i * 2.1) * 0.7; const d = steer(p, x + a * wob * 0.4, clamp(z + wob, -6.2, 6.2), L.stick, 1.2); p.pad.turbo = d > 5 && L.turbo > 0.3 && p.s.turbo > 0.4;
}
const distRimFor = (q: Pl, rx: number) => hyp(q.s.pos.x - rx, q.s.pos.z);
function crash(w: World, p: Pl) {   // a shot is up: get inside position
  const S = w.shot, rx = S ? (S.team === 0 ? 1 : -1) * COURT.hoopX : w.s.ball.pos.x > 0 ? COURT.hoopX : -COURT.hoopX, sg = rx > 0 ? 1 : -1, z = p.s.pos.z, def = rimX(p) !== rx;
  if (p.s.slot === 2 && !def) { steer(p, rx - sg * 7, 0, 0.8); return; }
  steer(p, rx - sg * (def ? 1.5 : 2.3), clamp(z * 0.5, -1.7, 1.7) || p.s.slot - 1, 1); p.pad.turbo = lv(w, p).turbo > 0.5;
}

// ---------- nobody has it ----------
function loose(w: World, p: Pl) {
  const L = lv(w, p), F = w.free, h = hyp(F.x - p.s.pos.x, F.z - p.s.pos.z), reach = p.s.pos.y + p.g.standReach, A = p.ai;
  if (w.shot && !w.shot.missed) { if (w.s.possession !== p.s.team && dist(p, w.ps[w.shot.idx]) < 2 && w.shot.t < 0.15) { p.pad.pass = true; return; } crash(w, p); if (w.shot.make) return; }
  else if (w.chaser[p.s.team] === p.i || h < 1.6) {
    const soon = clamp((F.y - 1) / 3), x = lerp(F.x + F.vx * 0.15, w.landX, soon), z = lerp(F.z + F.vz * 0.15, w.landZ, soon); steer(p, x, z, rank(w, p) ? 1 : 0.9, 0.3); p.pad.turbo = L.turbo > 0.3 && h > 1.2;
  } else if (w.s.possession === p.s.team) crash(w, p); else { const m = w.marks[p.i] >= 0 ? w.ps[w.marks[p.i]] : null; if (m) guardSpot(w, p, m, 1.4); else crash(w, p); }
  if (F.y > reach + 0.05 && F.y < reach + p.g.blockH + 0.35 && F.vy < 1.2 && h < 1.25 && reachScore(w, p) > 8 && (!w.shot || w.shot.missed) && A.think <= 0) { A.think = 0.28; if (w.rng.chance([0.35, 0.7, 0.9][rank(w, p)])) p.pad.shoot = true; }
}

// ---------- defence ----------
function guardSpot(w: World, p: Pl, m: Pl, gap: number) {
  const L = lv(w, p), rx = rimX(m), dx = rx - m.s.pos.x, dz = -m.s.pos.z, d = Math.max(0.1, hyp(dx, dz)), g = Math.min(gap + d * 0.12, d * 0.7), b = w.s.ball.pos;
  const x = m.s.pos.x + (dx / d) * g, z = m.s.pos.z + (dz / d) * g, sag = has(w, m) ? 0 : 0.18; const far = steer(p, lerp(x, b.x, sag * 0.4), lerp(z, b.z, sag), L.stick, 0.7); p.ai.rush = far > (p.ai.rush ? 0.9 : 2.2); p.pad.turbo = p.ai.rush && L.turbo > 0.3;
}
function defend(w: World, p: Pl, h: Pl | null) {
  const A = p.ai, L = lv(w, p), r = w.rng, m = w.marks[p.i] >= 0 ? w.ps[w.marks[p.i]] : null; if (!h) { if (m) guardSpot(w, p, m, 1.7); return; }
  const relaxed = w.practice, rx = rimX(h), gapNow = dist(p, h), hd = distRim(h), on = m === h;
  // help: when nobody stands between the ball and our rim, the nearest free man steps in
  if (!on) {
    const L2 = scanLane(w, h, 3.8), t = 0.5, px = lerp(h.s.pos.x, rx, t), pz = lerp(h.s.pos.z, 0, t); let first = true;
    for (const q of w.ps) if (q !== p && q.s.team === p.s.team && w.marks[q.i] !== h.i && !stunned(q) && hyp(q.s.pos.x - px, q.s.pos.z - pz) < hyp(p.s.pos.x - px, p.s.pos.z - pz)) first = false;
    if (first && hd < 8 && rank(w, p) > 0 && (L2.amount < 0.45 || kindOf(h) === 'dunk')) { if (rimProtect(w, p, h, relaxed)) return; const k = clamp(1 - 1.3 / Math.max(1.4, hd), 0.2, 0.6), far = steer(p, lerp(h.s.pos.x, rx, k), h.s.pos.z * (1 - k), 1, 0.4); p.pad.turbo = far > 0.8; return; }
    if (hd < 3.6 && gapNow < 2.4 && rimProtect(w, p, h, relaxed)) return;
    if (m) guardSpot(w, p, m, 1.5); return;
  }
  if (rimProtect(w, p, h, relaxed)) return;
  // what we see is a moment old
  const n = Math.min(HIST - 1, Math.round(L.react * 60 * 0.55)), i = (w.s.tick - n + HIST * 4) % HIST, ox = w.s.tick > n ? h.histX[i] : h.s.pos.x, oz = w.s.tick > n ? h.histZ[i] : h.s.pos.z;
  const start = h.serial * 8 + h.i;
  if (kindOf(h) === 'trick' && A.seenShot !== start && h.s.t > L.react * 0.35 && gapNow < 3) {   // did the move fool us?
    A.seenShot = start; const fake = h.s.action === 'hesi' && h.s.variant === 1, v = fake ? L.fake : L.bite + 0.025 * (h.st.handles - p.st.defense) + 0.05 * (h.combo - 1);
    if (r.chance(v)) { if (fake) { p.pad.shoot = gapNow < 2; return; } const l = Math.max(0.1, hyp(h.dashX, h.dashZ)); A.fooled = r.range(0.2, 0.36); A.fooledX = -h.dashX / l; A.fooledZ = -h.dashZ / l; }
  }
  if (A.fooled > 0) { heading(p, A.fooledX, A.fooledZ, 0.9); return; }
  const dx = rx - ox, dz = -oz, d = Math.max(0.1, hyp(dx, dz)), mineD = distRimFor(p, rx), beaten = mineD > hd - 0.2;
  let gap = L.gap * (relaxed ? 1.3 : 1) + clamp((d - 7.5) * 0.35, 0, 2); if (h.s.action === 'holdBall') gap += 0.2;
  gap = Math.min(gap, d * 0.62); if (beaten) gap = Math.min(d * 0.6, 2.4);
  const ex = clamp(h.s.vel.x * 0.1, -0.6, 0.6), ez = clamp(h.s.vel.z * 0.1, -0.6, 0.6), far = steer(p, ox + (dx / d) * gap + ex, oz + (dz / d) * gap + ez, L.stick, 0.5);
  A.rush = beaten || far > (A.rush ? 0.7 : 1.7); p.pad.turbo = p.s.turbo > 0.1 && L.turbo > 0.3 && A.rush;
  if (relaxed) return;
  if (gapNow < 1.35 && p.stealCd <= 0 && h.safeT <= 0) { const v = stealOdds(w, p, h); if (v > 0.16 && r.chance(L.steal * (0.4 + v * 2.2) * DT * (TRICKS_SHOW.includes(h.s.action) ? 3 : kindOf(h) === 'trick' || v > 0.4 ? 1.7 : 1))) { p.pad.trick = true; p.pad.turbo = false; return; } }
  if (gapNow < 1.25 && p.shoveCd <= 0 && p.s.turbo > 0.6 && kindOf(h) === 'loop' && r.chance(L.shove * DT * 3)) { p.pad.trick = true; p.pad.turbo = true; }
}
/** Contest jumpers, meet drives at the rim. Returns true while busy with it. */
function rimProtect(w: World, p: Pl, h: Pl, relaxed: boolean): boolean {
  const A = p.ai, L = lv(w, p), k = kindOf(h), r = w.rng; if (k !== 'shot' && k !== 'dunk') { A.jumpAt = -1; return false; }
  const gap = dist(p, h), key = MV[h.s.action].key!, start = h.serial * 8 + h.i; if (h.s.t > key + 0.05) return false;
  if (A.seenShot !== start) {
    A.seenShot = start; const see = L.react * r.range(0.75, 1.25), ideal = key - 0.26 + r.gauss() * 0.05;
    A.jumpAt = !relaxed && r.chance(L.block * (h.s.action === 'signature' ? 0.3 : 1)) ? Math.max(see, ideal) : 99;
  }
  if (h.s.t < L.react * 0.6) { p.pad.mx = p.was.shoot ? 0 : p.s.vel.x * 0.1; p.pad.mz = p.s.vel.z * 0.1; return true; }
  const fx = h.fly ? h.fly.x1 : h.s.pos.x, fz = h.fly ? h.fly.z1 : h.s.pos.z, rx = rimX(h), dx = rx - fx, dz = -fz, d = Math.max(0.1, hyp(dx, dz)), o = h.fly ? 0.1 : 0.7;
  const close = steer(p, fx + (dx / d) * o, fz + (dz / d) * o, L.stick, 0.4); p.pad.turbo = close > 1 && L.turbo > 0.3; p.pad.pass = gap < 2.2;
  if (h.s.t >= A.jumpAt && close < 1.5) { p.pad.shoot = true; p.pad.pass = false; A.jumpAt = 99; }
  return true;
}
