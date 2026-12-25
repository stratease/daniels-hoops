// Debug view of the simulation: top-down court, side view, meters. No three.js.
//   ?bots=1 all bots   ?size=1..3   ?p2=bot   ?coop=1   ?practice=1   ?a=daddy,mommy&b=robert   ?level=legend   ?seed=7   ?to=21   ?speed=0.5   ?paused=1
// P1: WASD, F shoot, G pass, H trick, Space turbo.  P2: arrows, K shoot, L pass, ; trick, M turbo.  P pauses, N steps one tick, R restarts.
// Scripting: sim.run(ticks), sim.until(js event type), sim.strip(frames, ticksPerFrame) draws a filmstrip.
import { createMatch, type SimMatch } from '../src/sim/index';
import { geoOf } from '../src/sim/geo';
import { ROSTER, CHAR_IDS, type CharId } from '../src/data/roster';
import { COURT, type GameEvent, type HumanId, type PadInput, type PlayerState, type TeamId } from '../src/core/types';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const size = num('size', 1), practice = q.has('practice'), bots = q.has('bots');
const list = (k: string, off: number): CharId[] => (q.get(k)?.split(',') as CharId[]) ?? Array.from({ length: size }, (_, i) => CHAR_IDS[(off + i * 2) % 10]);
const humans: { id: HumanId; team: TeamId }[] = bots ? [] : q.get('p2') === 'bot' ? [{ id: 0, team: 0 }] : q.has('coop') ? [{ id: 0, team: 0 }, { id: 1, team: 0 }] : [{ id: 0, team: 0 }, { id: 1, team: 1 }];
let m: SimMatch, speed = num('speed', 1), paused = q.has('paused'), log: string[] = [], seed = num('seed', 1);
const start = () => { m = createMatch({ teams: [list('a', 0), list('b', 3)], humans, difficulty: (q.get('level') as any) ?? 'baller', scoreTo: num('to', 21), shotClock: num('clock', 24), seed, practice }); log = []; };
start();

const keys = new Set<string>(), K = (c: string) => keys.has(c);
addEventListener('keydown', e => { keys.add(e.code); if (e.code === 'KeyP') paused = !paused; if (e.code === 'KeyN') tick(); if (e.code === 'KeyR') { seed++; start(); } if (/Arrow|Space/.test(e.code)) e.preventDefault(); });
addEventListener('keyup', e => keys.delete(e.code));
const pads: [PadInput, PadInput] = [0, 1].map(() => ({ mx: 0, mz: 0, shoot: false, pass: false, trick: false, turbo: false })) as any;
let scripted: [PadInput, PadInput] | null = null;
function readKeys() {
  Object.assign(pads[0], { mx: +K('KeyD') - +K('KeyA'), mz: +K('KeyS') - +K('KeyW'), shoot: K('KeyF'), pass: K('KeyG'), trick: K('KeyH'), turbo: K('Space') });
  Object.assign(pads[1], { mx: +K('ArrowRight') - +K('ArrowLeft'), mz: +K('ArrowDown') - +K('ArrowUp'), shoot: K('KeyK'), pass: K('KeyL'), trick: K('Semicolon'), turbo: K('KeyM') });
}
const seen = new Map<string, number>();
function tick(): GameEvent[] {
  const ev = m.step(scripted ?? pads);
  for (const e of ev) {
    seen.set(e.type, m.state.tick); if (['step', 'bounce', 'dribble', 'land', 'jump', 'catch', 'swipe'].includes(e.type)) continue;
    const who = (i: number) => m.state.players[i]?.char ?? '?', x = e as any;
    log.unshift(`${m.state.time.toFixed(1)} ${e.type}${x.idx !== undefined ? ' ' + who(x.idx) : ''}${x.victim !== undefined ? ' > ' + who(x.victim) : ''}${x.quality ? ' ' + x.quality : ''}${x.move ? ' ' + x.move : ''}${x.pts ? ' +' + x.pts + ' ' + x.how : ''}`); log.length = Math.min(log.length, 24);
  }
  return ev;
}

const cv = document.getElementById('c') as HTMLCanvasElement, g = cv.getContext('2d')!; const TC = ['#ff8a3d', '#43b0ff'];
function court(S: number, ox: number, oy: number) {
  const X = (x: number) => ox + x * S, Z = (z: number) => oy + z * S;
  g.strokeStyle = '#39404e'; g.lineWidth = 1; g.fillStyle = '#1d2129'; const L = COURT.length / 2, W = COURT.width / 2;
  g.fillRect(X(-L - COURT.fencePad), Z(-W - COURT.fencePad), (2 * L + 2 * COURT.fencePad) * S, (2 * W + 2 * COURT.fencePad) * S);
  g.fillStyle = '#262c37'; g.fillRect(X(-L), Z(-W), 2 * L * S, 2 * W * S); g.strokeRect(X(-L), Z(-W), 2 * L * S, 2 * W * S);
  g.beginPath(); g.moveTo(X(0), Z(-W)); g.lineTo(X(0), Z(W)); g.stroke();
  for (const s of [-1, 1]) {
    g.beginPath(); g.arc(X(s * COURT.hoopX), Z(0), COURT.threeR * S, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? 1.5 * Math.PI : Math.PI / 2); g.stroke();
    g.strokeStyle = '#ff5a4d'; g.beginPath(); g.arc(X(s * COURT.hoopX), Z(0), COURT.rimR * S, 0, 7); g.stroke(); g.strokeStyle = '#aab'; g.beginPath(); g.moveTo(X(s * COURT.boardX), Z(-COURT.boardHalfW)); g.lineTo(X(s * COURT.boardX), Z(COURT.boardHalfW)); g.stroke(); g.strokeStyle = '#39404e';
  }
}
function hands(p: PlayerState) { return p.ballHands === 'none' ? '' : p.ballHands === 'both' ? 'LR' : p.ballHands; }
function top(S: number, ox: number, oy: number, text = true) {
  court(S, ox, oy); const s = m.state, X = (x: number) => ox + x * S, Z = (z: number) => oy + z * S;
  for (const p of s.players) {
    const r = geoOf(p.char).rad * S, up = 1 + p.pos.y * 0.25; g.globalAlpha = 0.35; g.fillStyle = '#000'; g.beginPath(); g.arc(X(p.pos.x), Z(p.pos.z), r, 0, 7); g.fill(); g.globalAlpha = 1;
    const y = Z(p.pos.z) - p.pos.y * S * 0.35; g.fillStyle = TC[p.team]; g.beginPath(); g.arc(X(p.pos.x), y, r * up, 0, 7); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = p.human !== null ? 2.5 : 1; g.beginPath(); g.moveTo(X(p.pos.x), y); g.lineTo(X(p.pos.x) + Math.sin(p.yaw) * r * 1.7, y + Math.cos(p.yaw) * r * 1.7); g.stroke();
    if (p.human !== null) { g.beginPath(); g.arc(X(p.pos.x), y, r * up + 3, 0, 7); g.stroke(); }
    if (text) { g.fillStyle = '#cfd6e2'; g.font = '10px system-ui'; g.textAlign = 'center'; g.fillText(`${ROSTER[p.char].name}${p.human !== null ? ' P' + (p.human + 1) : ''}`, X(p.pos.x), y - r * up - 14); g.fillStyle = p.action === 'move' || p.action === 'defend' ? '#77808f' : '#ffd34d'; g.fillText(`${p.action} ${hands(p)}`, X(p.pos.x), y - r * up - 4);
      g.fillStyle = '#5bd66f'; g.fillRect(X(p.pos.x) - 12, y + r * up + 4, 24 * p.turbo, 2); if (p.charge > 0) { g.fillStyle = p.charge > 0.86 && p.charge < 0.98 ? '#4cff6a' : '#fff'; g.fillRect(X(p.pos.x) + 14, y + 12 - 26 * p.charge, 5, 26 * p.charge); } }
  }
  const b = s.ball; g.globalAlpha = 0.4; g.fillStyle = '#000'; g.beginPath(); g.arc(X(b.pos.x), Z(b.pos.z), 0.12 * S, 0, 7); g.fill(); g.globalAlpha = 1;
  g.fillStyle = b.fire ? '#ff3b1f' : '#ffb14a'; g.beginPath(); g.arc(X(b.pos.x), Z(b.pos.z) - b.pos.y * S * 0.35, Math.max(3, 0.13 * S * (1 + b.pos.y * 0.12)), 0, 7); g.fill();
}
function side(S: number, ox: number, oy: number) {
  const s = m.state, X = (x: number) => ox + x * S, Y = (y: number) => oy - y * S; g.strokeStyle = '#4a5262'; g.beginPath(); g.moveTo(X(-14.6), Y(0)); g.lineTo(X(14.6), Y(0)); g.stroke();
  for (const k of [-1, 1]) { g.strokeStyle = '#ff5a4d'; g.beginPath(); g.moveTo(X(k * (COURT.hoopX - COURT.rimR)), Y(COURT.rimY)); g.lineTo(X(k * (COURT.hoopX + COURT.rimR)), Y(COURT.rimY)); g.stroke(); g.strokeStyle = '#aab'; g.beginPath(); g.moveTo(X(k * COURT.boardX), Y(COURT.boardY0)); g.lineTo(X(k * COURT.boardX), Y(COURT.boardY1)); g.stroke(); }
  for (const p of s.players) {
    const o = geoOf(p.char), w = o.rad * S; g.fillStyle = TC[p.team]; g.globalAlpha = 0.75; g.fillRect(X(p.pos.x) - w * 0.7, Y(p.pos.y + o.shY), w * 1.4, o.shY * S); g.beginPath(); g.arc(X(p.pos.x), Y(p.pos.y + o.headY), o.headR * S, 0, 7); g.fill(); g.globalAlpha = 1;
    if (p.ballHands !== 'none') { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(p.pos.x), Y(p.pos.y + o.shY)); g.lineTo(X(s.ball.pos.x), Y(s.ball.pos.y)); g.stroke(); }
  }
  g.fillStyle = s.ball.fire ? '#ff3b1f' : '#ffb14a'; g.beginPath(); g.arc(X(s.ball.pos.x), Y(s.ball.pos.y), Math.max(2.5, 0.12 * S), 0, 7); g.fill();
}
function hud() {
  const s = m.state; g.fillStyle = '#fff'; g.font = 'bold 20px system-ui'; g.textAlign = 'left'; g.fillText(`${s.score[0]} : ${s.score[1]}`, 12, 26); g.font = '12px system-ui';
  g.fillText(`${s.phase}  ${s.time.toFixed(1)}s  clock ${s.shotClock.toFixed(0)}  ball ${s.ball.mode}${s.winner !== null ? '  WINNER ' + s.winner : ''}`, 90, 24);
  for (const t of [0, 1]) { g.fillStyle = '#333a47'; g.fillRect(12 + t * 130, 34, 120, 6); g.fillStyle = TC[t]; g.fillRect(12 + t * 130, 34, 120 * s.hype[t], 6); }
}
function draw() {
  const W = innerWidth, H = innerHeight; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } g.fillStyle = '#14161c'; g.fillRect(0, 0, W, H);
  const S = Math.min(W / 30, H / 26); top(S, W / 2, 46 + 9.2 * S); side(S, W / 2, H - 12); hud(); document.getElementById('log')!.textContent = log.join('\n');
}
let last = 0, acc = 0, held = false;
function loop(t: number) {
  if (!held) { readKeys(); acc += Math.min(0.1, (t - last) / 1000) * speed * (paused ? 0 : 1); while (acc >= 1 / 60) { tick(); acc -= 1 / 60; } draw(); } last = t; requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
const sim = {
  get m() { return m; }, pads: (a: Partial<PadInput>, b: Partial<PadInput> = {}) => { const o = { mx: 0, mz: 0, shoot: false, pass: false, trick: false, turbo: false }; scripted = [{ ...o, ...a }, { ...o, ...b }]; },
  run(n: number) { held = true; for (let i = 0; i < n; i++) tick(); draw(); return `${m.state.time.toFixed(2)} ${m.state.phase} ${m.state.score}`; },
  until(type: string, max = 6000) { held = true; for (let i = 0; i < max; i++) if (tick().some(e => e.type === type)) break; draw(); return `${m.state.time.toFixed(2)} ${m.state.phase} ${m.state.score}`; },
  /** cols x rows little frames, `step` ticks apart, zoomed on the ball. view: 'top' | 'side' */
  strip(frames = 20, step = 6, view = 'top', zoom = 1) {
    held = true; const W = (cv.width = innerWidth), H = (cv.height = innerHeight), cols = Math.ceil(Math.sqrt((frames * W) / H / (view === 'top' ? 1.6 : 1.9))), rows = Math.ceil(frames / cols), cw = W / cols, ch = H / rows; g.fillStyle = '#14161c'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < frames; i++) {
      const cx = (i % cols) * cw, cy = Math.floor(i / cols) * ch, b = m.state.ball.pos; g.save(); g.beginPath(); g.rect(cx + 1, cy + 1, cw - 2, ch - 2); g.clip();
      if (view === 'top') { const S = (cw / 30) * zoom, fx = zoom > 1.2 ? b.x : 0, fz = zoom > 1.2 ? b.z : 0; top(S, cx + cw / 2 - fx * S, cy + ch / 2 - fz * S, zoom > 1.2); } else { const S = (ch / 5) * zoom, fx = Math.max(-11, Math.min(11, b.x)); side(S, cx + cw / 2 - fx * S, cy + ch - 6); }
      g.fillStyle = '#fff'; g.font = '11px ui-monospace,monospace'; g.textAlign = 'left'; g.fillText(`${m.state.time.toFixed(2)} ${m.state.score[0]}:${m.state.score[1]} ${m.state.phase}`, cx + 5, cy + 13); g.restore(); g.strokeStyle = '#39404e'; g.strokeRect(cx, cy, cw, ch);
      for (let k = 0; k < step; k++) tick();
    }
    document.getElementById('log')!.textContent = ''; return log.slice(0, 14).join(' | ');
  },
};
declare global { interface Window { sim: typeof sim; ready: boolean } }
window.sim = sim; window.ready = true;
