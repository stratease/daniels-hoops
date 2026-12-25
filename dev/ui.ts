// UI lab: the real UI and input on a fake host. ?screen=<name> opens a screen directly, ?screen=hud plays a scripted match.
// window.ui, window.fire('ankles'), window.log and window.sim() are there for automated tests.
import type { Audio, GameHost, MatchSetup, ShowcaseSlot } from '../src/core/api';
import type { GameEvent, MatchState, PlayerState, Vec3 } from '../src/core/types';
import { CHAR_IDS, ROSTER, type CharId } from '../src/data/roster';
import { createInput } from '../src/input';
import { createUI } from '../src/ui';
import { SelectModel } from '../src/ui/flow';
import { tourSetup } from '../src/ui/tour';

const q = new URLSearchParams(location.search), W = window as any, log: any[] = (W.log = []);
const bg = document.getElementById('bg') as HTMLCanvasElement, g = bg.getContext('2d')!;
let slots: ShowcaseSlot[] = [], courtId = 'lagos', match: { s: MatchState; setup: MatchSetup } | null = null, paused = false, overT = 0, frames = 0;

// ---------- fake world ----------
const cam = { y: 4.6, z: 14.5, pitch: -0.2, f: 2.6, x: 0 };
const out = { x: 0, y: 0, behind: false };
const project = (v: Vec3) => { const dy = v.y - cam.y, dz = cam.z - v.z, c = Math.cos(cam.pitch), s = Math.sin(cam.pitch), y = dy * c + dz * -s, z = dz * c + dy * s, k = (cam.f * innerHeight) / 2 / Math.max(0.1, z); out.x = innerWidth / 2 + (v.x - cam.x) * k; out.y = innerHeight / 2 - y * k; out.behind = z < 0; return out; };
function body(x: number, foot: number, H: number, id: CharId, color: string) {
  const b = ROSTER[id].body, m = H / b.height, w = b.shoulderW * m * 0.62 * b.bulk; g.fillStyle = '#3a2a22'; g.beginPath(); g.ellipse(x, foot - H + b.headH * m * 0.5, b.headH * m * 0.36, b.headH * m * 0.5, 0, 0, 7); g.fill();
  g.fillStyle = color; g.beginPath(); g.moveTo(x - w, foot - b.shoulderY * H); g.lineTo(x + w, foot - b.shoulderY * H); g.lineTo(x + w * 0.8, foot - b.hipY * H); g.lineTo(x - w * 0.8, foot - b.hipY * H); g.fill(); g.fillStyle = '#23232b'; g.fillRect(x - w * 0.75, foot - b.hipY * H, w * 0.6, b.hipY * H); g.fillRect(x + w * 0.15, foot - b.hipY * H, w * 0.6, b.hipY * H);
  g.fillStyle = '#4a352a'; g.fillRect(x - w * 1.35, foot - b.shoulderY * H, w * 0.32, b.armLen * m); g.fillRect(x + w * 1.03, foot - b.shoulderY * H, w * 0.32, b.armLen * m);
}
function draw() {
  requestAnimationFrame(draw); const w = (bg.width = innerWidth), h = (bg.height = innerHeight), pal = { lagos: ['#f7b267', '#e98a4a', '#b98a63'], rooftop: ['#3b2a78', '#c0498f', '#4c4a63'], xmas: ['#0e2c4a', '#2a5a72', '#8c97a3'] }[courtId]!;
  const sky = g.createLinearGradient(0, 0, 0, h * 0.6); sky.addColorStop(0, pal[0]); sky.addColorStop(1, pal[1]); g.fillStyle = sky; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(20,18,30,.35)'; for (let i = 0; i < 14; i++) g.fillRect((i * w) / 13 - 40, h * (0.2 + 0.13 * ((i * 7) % 3)), w / 15, h); g.fillStyle = pal[2]; g.fillRect(0, h * 0.56, w, h);
  if (slots.length) { g.fillStyle = '#26242c'; g.fillRect(0, 0, w, h); const v = g.createRadialGradient(w / 2, h * 0.5, 10, w / 2, h * 0.5, w * 0.6); v.addColorStop(0, 'rgba(120,110,140,.5)'); v.addColorStop(1, 'transparent'); g.fillStyle = v; g.fillRect(0, 0, w, h); const tall = Math.max(1.6, ...slots.map(s => ROSTER[s.char].body.height + 0.12)); for (const s of slots) body(((s.x + 1) / 2) * w, h * 0.95, (ROSTER[s.char].body.height / tall) * h * 0.8, s.char, s.outfit === 'jersey' ? (s.x < 0 ? '#ff5a1f' : '#1fb6ff') : ROSTER[s.char].color); return; }
  const line = (a: Vec3, b: Vec3) => { const p = { ...project(a) }, r = project(b); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(r.x, r.y); g.stroke(); }; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = h / 260; for (const [a, b, c, d] of [[-12, -6.5, 12, -6.5], [12, -6.5, 12, 6.5], [12, 6.5, -12, 6.5], [-12, 6.5, -12, -6.5], [0, -6.5, 0, 6.5]]) line({ x: a, y: 0, z: b }, { x: c, y: 0, z: d });
  if (match) { if (!paused) step(1 / 60); const s = match.s; for (const p of [...s.players].sort((a, b) => a.pos.z - b.pos.z)) { const f = { ...project(p.pos) }, t = project({ x: p.pos.x, y: p.pos.y + ROSTER[p.char].body.height, z: p.pos.z }); body(f.x, f.y, f.y - t.y, p.char, p.team ? '#1fb6ff' : '#ff5a1f'); } const b = project(s.ball.pos); g.fillStyle = '#d2692a'; g.beginPath(); g.arc(b.x, b.y, h / 60, 0, 7); g.fill(); if (!paused) { ui.matchTick(s, project); frames++; if (s.phase === 'over' && (overT += 1 / 60) > 2.6) { const m = match; match = null; ui.gameOver(m.s, m.setup); } } }
}
function newState(setup: MatchSetup): MatchState {
  const n = setup.teams[0].length, two = setup.players === 2, together = setup.mode === 'coop' || (setup.mode === 'tour' && two);
  const players = setup.teams.flatMap((t, k) => t.map((x, i): PlayerState => ({ idx: k * n + i, char: x.char, team: k as 0 | 1, slot: i, human: k === 0 ? (i === 0 ? 0 : i === 1 && together ? 1 : null) : i === 0 && two && !together ? 1 : null, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, action: 'move', t: 0, dur: Infinity, variant: 0, dir: 1, hand: 'R', dribble: 0, ballHands: 'none', turboOn: false, turbo: 1, charge: 0, look: { x: 0, y: 1, z: 0 }, mood: 'calm' })));
  return { tick: 0, time: 0, phase: 'live', phaseT: 0, score: [0, 0], hype: [0.2, 0.35], shotClock: 24, possession: 0, players, ball: { pos: { x: 0, y: 1, z: 0 }, vel: { x: 0, y: 0, z: 0 }, spin: { x: 0, y: 0, z: 0 }, holder: 0, mode: 'dribble', fire: false }, stats: players.map(() => ({ pts: 0, fgm: 0, fga: 0, threes: 0, dunks: 0, ast: 0, reb: 0, stl: 0, blk: 0, ankles: 0, tricks: 0 })), streak: players.map(() => 0), winner: null, mvp: 0 };
}
function step(dt: number) {
  const s = match!.s, T = (s.time += dt); s.tick++; s.phaseT += dt; const n = s.players.length / 2, poll = input.poll();
  s.players.forEach((p, i) => { const a = i * 1.7 + T * 0.45; if (p.human !== null) { const k = poll[p.human]; p.pos.x = Math.max(-12, Math.min(12, p.pos.x + k.mx * dt * (k.turbo ? 7 : 4))); p.pos.z = Math.max(-6, Math.min(6, p.pos.z + k.mz * dt * 4)); p.turboOn = k.turbo; p.turbo = Math.max(0, Math.min(1, p.turbo + (k.turbo ? -dt * 0.4 : dt * 0.2))); const was = p.charge; p.charge = k.shoot ? Math.min(1, p.charge + dt * 1.3) : 0; if (was && !p.charge) emit({ type: 'release', idx: i, quality: was > 0.86 && was < 0.98 ? 'perfect' : was < 0.86 ? 'early' : 'late', three: false, signature: false }); if (k.trick && !W.tr) emit({ type: 'trick', idx: i, move: (['crossover', 'spin', 'behindBack'] as const)[s.tick % 3], combo: 1 + (s.tick % 4) }); W.tr = k.trick; } else { p.pos.x = Math.cos(a) * 4 + (i < n ? 3 : -3); p.pos.z = Math.sin(a * 1.3) * 3.5; } });
  s.shotClock = Math.max(0, s.shotClock - dt) || 24; const h = s.players[0]; s.ball.pos = { x: h.pos.x + 0.4, y: 0.5 + Math.abs(Math.sin(T * 6)) * 0.5, z: h.pos.z + 0.2 };
}
const emit = (e: GameEvent) => { log.push(['event', e.type]); ui.onEvent(e, match!.s); };
/** Plays one named moment, with the state changes the sim would make. */
const fire = (W.fire = (k: string, i = 0) => {
  const s = match!.s, foe = i < s.players.length / 2 ? s.players.length / 2 : 0, team = s.players[i].team, st = s.stats[i];
  const score = (pts: number, how: 'jumper' | 'dunk' | 'oop', signature = false) => { s.score[team] += pts; st.pts += pts; st.fgm++; st.fga++; s.streak[i]++; if (pts === 3) st.threes++; emit({ type: 'score', idx: i, team, pts, how, signature, assist: -1, swish: true }); if (s.streak[i] === 3) emit({ type: 'onFire', idx: i }); const to = match!.setup.scoreTo; if (s.score[team] >= to) { s.phase = 'over'; s.winner = team; s.mvp = i; overT = 0; emit({ type: 'gameOver', winner: team }); } };
  const dunk = (move: any, oop = false, signature = false) => { st.dunks++; emit({ type: 'dunk', idx: i, hoop: team, signature, oop, move }); score(2, oop ? 'oop' : 'dunk', signature); };
  ({ ankles: () => { st.ankles++; emit({ type: 'ankles', idx: i, victim: foe }); }, block: () => { st.blk++; emit({ type: 'block', idx: i, victim: foe }); }, steal: () => { st.stl++; emit({ type: 'steal', idx: i, victim: foe }); }, three: () => score(3, 'jumper'), two: () => score(2, 'jumper'), dunk: () => dunk('windmill'), oop: () => dunk('tomahawk', true), fire: () => { s.streak[i] = 3; emit({ type: 'onFire', idx: i }); }, clock: () => emit({ type: 'whistle', why: 'shotclock' }), go: () => emit({ type: 'whistle', why: 'start' }),
    trick: () => { st.tricks++; emit({ type: 'trick', idx: i, move: 'betweenLegs', combo: 3 }); }, hype: () => { s.hype[team] = 1; emit({ type: 'hypeFull', team }); }, sig: () => { emit({ type: 'dunkStart', idx: i, signature: true, oop: false }); s.hype[team] = 0; setTimeout(() => match && dunk('signature', false, true), 1300); }, win: () => { s.score[team] = match!.setup.scoreTo - 2; dunk('threeSixty'); }, meter: () => { s.players[i].charge = 0.62; } } as Record<string, () => void>)[k]();
});

const host: GameHost = {
  async start(setup) { log.push(['start', JSON.parse(JSON.stringify(setup))]); if (setup.teams[0].length !== setup.teams[1].length || !setup.teams[0].length) throw new Error('uneven teams'); const all = [...setup.teams[0], ...setup.teams[1]].map(t => t.char); if (new Set(all).size !== all.length) throw new Error('same character twice'); match = null; slots = []; courtId = setup.court; for (let i = 0; i <= 10; i++) { ui.loading(i / 10 * 0.99, i < 5 ? 'Walking to the court' : 'Lacing up'); await new Promise(r => setTimeout(r, +(q.get('load') ?? 40))); } match = { s: newState(setup), setup }; match.s.players.forEach((p, i) => { p.pos.x = i % 2 ? 2.4 : -2.2; p.pos.z = (i % 3) - 0.5; }); paused = false; ui.loading(1); setTimeout(() => match && emit({ type: 'whistle', why: 'start' }), 60); },
  setPaused(p) { paused = p; log.push(['paused', p]); }, quit() { match = null; paused = false; log.push(['quit']); }, showcase(s) { slots = s; W.slots = s; }, court(id) { slots = []; courtId = id; W.court = id; }, apply(s) { log.push(['apply', { ...s }]); },
  async portrait(char, outfit = 'signature') { const c = document.createElement('canvas'); c.width = c.height = 320; const x = c.getContext('2d')!, d = ROSTER[char]; await new Promise(r => setTimeout(r, 20)); x.fillStyle = outfit === 'jersey' ? '#e9e2d2' : outfit === 'special' ? '#ffd21f' : '#15151a'; x.beginPath(); x.ellipse(160, 330, 138, 96, 0, 0, 7); x.fill(); x.fillStyle = '#5b3d2d'; x.fillRect(132, 200, 56, 60); x.beginPath(); x.ellipse(160, 142, 68, 88, 0, 0, 7); x.fill(); x.fillStyle = '#1b1512'; x.beginPath(); x.ellipse(160, 88, 74, 48, 0, Math.PI, 0); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(136, 138, 11, 8, 0, 0, 7); x.ellipse(184, 138, 11, 8, 0, 0, 7); x.fill(); x.fillStyle = d.color; x.font = 'italic 900 64px "Barlow Condensed"'; x.textAlign = 'center'; x.fillText(String(d.number), 160, 306); return c.toDataURL(); },
};
const audio: Audio = { async unlock() { log.push(['unlock']); }, music(t) { log.push(['music', t]); }, onEvent() {}, crowd() {}, ui(s) { log.push(['sfx', s]); }, setVolumes() {}, duck() {}, cue() {} };
const input = (W.input = createInput()), ui = (W.ui = createUI(document.getElementById('root')!, host, input, audio)), app = ui.app as any; W.sim = () => match; W.pause = (p: boolean) => { paused = p; };
const pickT = (a: CharId[]) => a.map(c => ({ char: c, outfit: 'signature' as const }));
const mkSetup = (n: number, mode: MatchSetup['mode'] = 'versus'): MatchSetup => mode === 'tour' ? tourSetup(+(q.get('stage') ?? 2), pickT(['nathan', 'mommy', 'bright']), 2, 'gold', true) : { mode, teams: [pickT((q.get('a')?.split(',') as CharId[]) ?? (['frednard', 'grandma', 'robert'] as CharId[]).slice(0, n)), pickT((q.get('b')?.split(',') as CharId[]) ?? (['mommy', 'daddy', 'favour'] as CharId[]).slice(0, n))], court: 'lagos', difficulty: 'baller', scoreTo: 11, shotClock: true, ball: 'classic', players: mode === 'solo' ? 1 : 2 };
void document.fonts.load('italic 900 20px "Barlow Condensed"').then(() => {
  const scr = q.get('screen'), n = +(q.get('n') ?? 1), mode = (q.get('mode') ?? 'versus') as MatchSetup['mode']; draw(); if (q.has('cash')) app.profile = { ...app.profile, cash: +q.get('cash')! }; if (q.has('tour')) app.profile = { ...app.profile, tour: +q.get('tour')! };
  if (!scr) { ui.loading(0.4, 'Calling the family'); setTimeout(() => { ui.loading(1); ui.boot(); W.ready = true; }, 60); return; }
  app.booted = true; app.setup = mkSetup(n, mode); app.flow.mode = mode; app.flow.size = n; app.flow.players = mode === 'solo' ? 1 : +(q.get('players') ?? 2); app.flow.stage = +(q.get('stage') ?? 2); app.last.players = app.flow.players;
  const busy = (setup: MatchSetup, w: 0 | 1 = 0) => { const s = newState(setup); s.stats.forEach((x, i) => Object.assign(x, { pts: [11, 9, 6, 4, 2, 0][i], fgm: 5 - (i % 4), fga: 8, threes: i % 3, dunks: 3 - (i % 3), ast: i % 4, reb: 4 + i, stl: 3 - (i % 2), blk: i % 3, ankles: 2 - (i % 2), tricks: 14 - i })); s.score = w ? [9, 11] : [11, 9]; s.winner = w; s.mvp = w * setup.teams[0].length; return s; };
  if (scr === 'splash') { app.profile.seenHowTo = true; void app.startMatch(app.setup); }
  else if (scr === 'card') { app.go('card', { done() {} }); }
  else if (scr === 'hud') { app.profile.seenHowTo = true; app.starting = false; void host.start(app.setup).then(() => { app.inMatch = true; app.hud.start(app.setup); app.go(null); }); }
  else if (scr === 'pause') { app.profile.seenHowTo = true; void host.start(app.setup).then(() => { app.inMatch = true; app.hud.start(app.setup); app.go(null); setTimeout(() => app.pauseNow(0), 200); }); }
  else if (scr === 'result') { app.inMatch = true; ui.gameOver(busy(app.setup, q.has('lose') ? 1 : 0), app.setup); }
  else if (scr === 'court') { app.flow.model = new SelectModel(mode, n as 1, app.flow.players); app.go('court'); }
  else app.go(scr, { from: 'menu', at: q.has('at') ? +q.get('at')! : undefined, squad: ['nathan', 'mommy'] });
  setTimeout(() => { W.ready = true; }, 700);
});
/** Stops every running animation at `ms`, so a screenshot shows an exact moment. */
W.freeze = (ms: number, sel = '.co, .sigc, .lane') => { for (const a of document.getAnimations()) { const t = (a.effect as KeyframeEffect)?.target; if (t?.closest(sel)) { a.pause(); a.currentTime = ms; } } };
W.CHARS = CHAR_IDS; W.frames = () => frames;
