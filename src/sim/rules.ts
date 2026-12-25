// Phases, clocks, scoring, restarts. Restarts are quick: everybody jogs into place on autopilot and play goes on.
import { COURT, type TeamId } from '../core/types';
import { HIT, lob } from './ballPhysics';
import { giveBall, letGo } from './ball';
import { clamp, DT, hyp } from './math';
import { around } from './pole';
import { addHype, controlHandler, holder, kindOf, MV, setAction, stunned, type Pl, type World } from './world';

const rivals = (t: TeamId): TeamId => (t === 0 ? 1 : 0);
const squad = (w: World, t: TeamId) => w.ps.filter(p => p.s.team === t);
export function setPhase(w: World, ph: World['s']['phase']) { w.s.phase = ph; w.s.phaseT = 0; }

/** Autopilot: jog to a spot and face something. */
export function goTo(p: Pl, x: number, z: number, fx: number, fz: number, speed = 1) {
  const q = around(p.s.pos, p.g.rad, x, z), dx = q.x - p.s.pos.x, dz = q.z - p.s.pos.z, d = hyp(dx, dz), k = d < 0.14 ? 0 : clamp(d / 0.7, 0.25, 1);
  p.auto = true; p.aSpeed = speed; p.aFace = Math.atan2(fx - p.s.pos.x, fz - p.s.pos.z);
  p.pad.mx = d > 0.01 ? (dx / d) * k : 0; p.pad.mz = d > 0.01 ? (dz / d) * k : 0; p.pad.shoot = p.pad.pass = p.pad.trick = p.pad.turbo = false;
}
/** Where a player lines up when `team` starts with the ball near its own baseline (or around mid court for the opening). */
function spot(w: World, p: Pl, team: TeamId, startX: number, out: { x: number; z: number }) {
  const atk = team === 0 ? 1 : -1, n = w.ps.filter(q => q.s.team === p.s.team), others = n.filter(q => q.i !== (p.s.team === team ? w.receiver : n[0].i)), k = others.indexOf(p);
  if (p.s.team === team) { if (p.i === w.receiver) { out.x = startX; out.z = 0; } else { out.x = startX + atk * 4.6; out.z = k === 0 ? 3.7 : -3.7; } }
  else if (k < 0) { out.x = startX + atk * 4; out.z = 0; } else { out.x = startX + atk * 6.6; out.z = k === 0 ? 3.2 : -3.2; }
}
const sp = { x: 0, z: 0 };

export function begin(w: World) {
  const team: TeamId = w.practice && w.cfg.humans.length ? w.cfg.humans[0].team : squad(w, 0).length === 0 ? 1 : squad(w, 1).length === 0 ? 0 : w.rng.chance(0.5) ? 0 : 1;
  const mine = squad(w, team), first = mine.find(p => p.s.human !== null) ?? mine[0]; w.receiver = first.i; w.restartTeam = team; w.homeX = -first.atk * 4.2; w.s.possession = team;
  for (const p of w.ps) { spot(w, p, team, w.homeX, sp); p.s.pos.x = sp.x; p.s.pos.z = sp.z; p.s.yaw = Math.atan2(-sp.x + (p.i === first.i ? first.atk * 3 : 0), -sp.z) || 0; if (p.s.team !== team) p.s.yaw = Math.atan2(w.homeX - sp.x, -sp.z); }
  const h = first.s; w.s.ball.pos.x = h.pos.x; w.s.ball.pos.y = first.g.shY * 0.75; w.s.ball.pos.z = h.pos.z; giveBall(w, first, 'start'); w.ev.length = 0; first.bt = first.bT; w.s.ball.mode = 'held';
}

/** The ball changes hands after a make or a violation. */
export function restart(w: World, team: TeamId, phase: 'scored' | 'check') {
  setPhase(w, phase); w.restartTeam = team; w.kicked = false; w.stallT = 0;
  const h = holder(w); if (h) letGo(w, h.s.vel.x * 0.3, 0.5, h.s.vel.z * 0.3, 'dead'); else w.s.ball.mode = 'dead';
  w.pass = null; w.shot = null; w.missT = -1; const b = w.s.ball.pos; let best: Pl | null = null, bd = 1e9;
  for (const p of w.ps) {
    p.oop = null; if (p.s.team !== team) continue;
    const d = hyp(p.s.pos.x - b.x, p.s.pos.z - b.z) + (w.practice && p.s.human === null ? 50 : 0) + (stunned(p) ? 2 : 0); if (d < bd) { bd = d; best = p; }
  }
  w.receiver = best!.i; w.s.possession = team; w.homeX = phase === 'scored' ? -best!.atk * 8.3 : clamp(b.x, -8.3, 8.3); controlHandler(w, w.receiver);
}

/** Pads for everyone while the ball is not live. */
export function scripted(w: World) {
  const S = w.s, T = S.phaseT, R = w.ps[w.receiver], b = S.ball.pos;
  for (const p of w.ps) {
    if (S.phase === 'over' || S.phase === 'intro') { goTo(p, p.s.pos.x, p.s.pos.z, w.free.x, w.free.z); continue; }
    if (w.practice && p.s.human !== null && S.phase === 'scored') continue;
    if (p.i === w.receiver) {
      if (S.ball.holder === p.i) goTo(p, w.homeX, clamp(p.s.pos.z, -1.5, 1.5), p.atk * 11, 0, 0.8);
      else goTo(p, b.x, b.z, b.x, b.z, dist3(p, b) > 5 ? 1.5 : 1.12);
      continue;
    }
    spot(w, p, w.restartTeam, w.homeX, sp); const wait = p.s.team === w.restartTeam ? 0.35 : 0.75;
    if (T < wait) goTo(p, p.s.pos.x, p.s.pos.z, b.x, b.z); else goTo(p, sp.x, sp.z, R.s.pos.x, R.s.pos.z, hyp(sp.x - p.s.pos.x, sp.z - p.s.pos.z) > 6 ? 1.3 : 1);
  }
}
const dist3 = (p: Pl, b: { x: number; z: number }) => hyp(p.s.pos.x - b.x, p.s.pos.z - b.z);

export function phases(w: World, flags: number) {
  const S = w.s, T = (S.phaseT += DT);
  if (S.phase === 'intro' && T >= 1.5) setPhase(w, 'check');
  else if (S.phase === 'check') { if (T >= (S.time < 4 ? 0.5 : 0.9) && S.ball.holder >= 0) { goLive(w); w.ev.push({ type: 'whistle', why: S.time < 4 ? 'start' : 'check' }); } }
  else if (S.phase === 'scored') {
    const R = w.ps[w.receiver], d = hyp(w.free.x - R.s.pos.x, w.free.z - R.s.pos.z);
    // the ball comes out of the net towards the player who needs it
    if (S.ball.holder < 0 && !w.pass && !w.kicked && w.free.net <= 0 && (flags & HIT.floor || T > 0.75)) { w.kicked = true; if (d > (w.practice ? 0.8 : 2.2)) lob(w.free, R.s.pos.x + R.s.vel.x * 0.4, R.g.shY * 0.8, R.s.pos.z + R.s.vel.z * 0.4, clamp(d / 9, 0.45, 1)); }
    if (S.ball.holder >= 0 && T >= (w.practice ? 0.5 : 1.6)) goLive(w);
  }
  if ((S.phase === 'scored' || S.phase === 'check') && S.ball.holder < 0 && T > 2.6) {   // never keep anyone waiting
    const R = w.ps[w.receiver], d = dist3(R, w.free); if (T > 5 || d < 1.4) { if (stunned(R) || R.air) setAction(R, 'move'); if (!R.fly) giveBall(w, R, 'start'); } else w.free.vx = w.free.vz = 0;
  }
  if (S.phase === 'over') {
    w.overT += DT; for (const p of w.ps) if (!p.air && !p.fly && p.s.action !== 'victory' && p.s.action !== 'defeat' && (kindOf(p) === 'loop' || p.s.t > 0.4) && w.overT > 0.35) setAction(p, p.s.team === S.winner ? 'victory' : 'defeat');
  }
}
function goLive(w: World) {
  setPhase(w, 'live'); w.s.shotClock = w.cfg.shotClock; w.kicked = false;
  for (const p of w.ps) { p.auto = false; p.was.shoot = p.was.pass = p.was.trick = true; p.bufShoot = p.bufPass = p.bufTrick = 0; p.safeT = Math.max(p.safeT, 0.4); }
}

export function score(w: World, flags: number) {
  const S = w.s, hoop: TeamId = flags & HIT.in0 ? 0 : 1; if (S.phase !== 'live') return;
  const sh = w.shot; let idx = sh ? sh.idx : w.lastTouch; if (idx < 0 || w.ps[idx].s.team !== hoop) { const t = squad(w, hoop); if (!t.length) return; idx = t[0].i; }
  const p = w.ps[idx], pts = sh && (sh.sig || sh.three) ? 3 : 2, st = S.stats[idx], how = sh ? sh.kind : 'layup';
  S.score[hoop] += pts; st.pts += pts; st.fgm++; if (!sh) st.fga++; if (pts === 3 && sh?.kind === 'jumper') st.threes++; if (how === 'dunk' || how === 'oop') st.dunks++;
  const assist = sh ? sh.assist : -1; if (assist >= 0) S.stats[assist].ast++;
  S.streak[idx]++; const hot = S.streak[idx]; for (const q of w.ps) if (q.s.team !== hoop && w.fire[q.i]) { w.fire[q.i] = false; S.streak[q.i] = 0; }
  if (hot === 3 && !w.fire[idx]) { w.fire[idx] = true; w.ev.push({ type: 'onFire', idx }); }
  w.ev.push({ type: 'score', idx, team: hoop, pts, how, signature: !!sh?.sig, assist, swish: !!sh?.swish });
  const flair = how === 'dunk' || how === 'oop' ? (MV[p.s.action].hype ?? 0.14) * 0.6 + (how === 'oop' ? 0.05 : 0) : pts === 3 ? 0.07 : 0.04;
  if (!sh?.sig) addHype(w, hoop, flair + 0.02 * Math.min(3, hot - 1));
  const lost = rivals(hoop); if (S.score[hoop] - S.score[lost] >= 6) addHype(w, lost, 0.06);   // the crowd loves an underdog
  if (!w.practice && S.score[hoop] >= w.cfg.scoreTo) {
    S.winner = hoop; let top = -1; for (const q of w.ps) if (q.s.team === hoop) { const t = S.stats[q.i], v = t.pts + t.ast * 1.2 + t.reb * 0.6 + (t.stl + t.blk) * 1.4; if (v > top) { top = v; S.mvp = q.i; } }
    S.ball.mode = 'dead'; w.shot = null; setPhase(w, 'over'); w.overT = 0; w.ev.push({ type: 'gameOver', winner: hoop }); return;
  }
  let next = lost; if (w.practice) { const hum = w.cfg.humans; if (hum.length && !hum.some(h => h.team === lost)) next = hoop; } if (!squad(w, next).length) next = hoop;
  restart(w, next, 'scored');
  if (!p.air && !p.fly && (kindOf(p) === 'loop' || p.s.action === 'land') && p.i !== w.receiver) setAction(p, 'celebrate');
  for (const q of w.ps) if (q.s.team === lost && q.i !== w.receiver && !q.air && !q.fly && kindOf(q) === 'loop' && w.rng.chance(0.6)) setAction(q, 'dejected');
}

/** Follows the shot, the clock and balls nobody wants. */
export function referee(w: World, flags: number) {
  const S = w.s, B = S.ball;
  if (w.shot) {
    const sh = w.shot; sh.t += DT;
    if (!sh.make && !sh.missed && ((flags & (HIT.rim | HIT.board)) || (w.free.vy < 0 && w.free.y < 2.5 && sh.t > 0.3) || (sh.kind === 'dunk' || sh.kind === 'oop'))) {
      sh.missed = true; w.ev.push({ type: 'miss', idx: sh.idx }); S.streak[sh.idx] = 0; w.fire[sh.idx] = false; w.shot = null; w.missT = 0; B.mode = 'loose'; B.fire = false; w.looseT = 0.1; w.lastTouch = sh.idx; S.shotClock = w.cfg.shotClock;
    } else if (sh.t > 4) { w.shot = null; B.mode = 'loose'; w.missT = 0; }
  }
  if (flags & (HIT.in0 | HIT.in1) && w.s.phase === 'live') score(w, flags);
  if (S.phase !== 'live') { w.stallT = 0; return; }
  if (w.missT >= 0) w.missT += DT;
  const h = holder(w);
  if (w.cfg.shotClock > 0 && !w.practice) {
    if (B.mode !== 'shot' && !(h && (kindOf(h) === 'shot' || kindOf(h) === 'dunk'))) S.shotClock = Math.max(0, S.shotClock - DT);
    if (S.shotClock <= 0 && h && kindOf(h) !== 'shot' && kindOf(h) !== 'dunk' && !h.air) { w.ev.push({ type: 'whistle', why: 'shotclock' }); restart(w, rivals(h.s.team), 'check'); return; }
  }
  if (h || w.pass || w.shot) w.stallT = 0; else if ((w.stallT += DT) > (w.practice ? 2.6 : 6)) {   // a ball that nobody picks up goes to the other side
    let t = rivals(S.possession); if (w.practice && w.cfg.humans.length) t = w.cfg.humans[0].team; if (!squad(w, t).length) t = S.possession;
    w.ev.push({ type: 'whistle', why: 'check' }); restart(w, t, 'check');
  }
}
