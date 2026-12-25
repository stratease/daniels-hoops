// Listening bench and offline measuring rig for src/audio.
//   window.api.*  is used by scripted checks:  sfx(id), section(track, bar, bars), scene(name), report()
import AudioWorkerCtor from '../src/audio/worker.ts?worker&inline';
import { createAudio } from '../src/audio/index.ts';
import { Bank } from '../src/audio/bank.ts';
import { Engine } from '../src/audio/engine.ts';
import { SR, loudness, type Chs } from '../src/audio/dsp.ts';
import { SFX } from '../src/audio/sfx.ts';
import { sfxKeys, songKeys, stingerKeys } from '../src/audio/render.ts';
import { TRACKS, song, type TrackId } from '../src/audio/tracks.ts';
import { frame, mono, onsets, stats, type Stats } from '../src/audio/analysis.ts';
import { ROSTER, type CharId } from '../src/data/roster.ts';
import type { GameEvent, MatchState, PlayerState } from '../src/core/types.ts';

export function fakeState(chars: CharId[] = ['daddy', 'favour', 'robert', 'mommy', 'jeremiah', 'nathan']): MatchState {
  const v = () => ({ x: 0, y: 0, z: 0 });
  const players = chars.map((char, idx) => ({ idx, char, team: (idx < chars.length / 2 ? 0 : 1), slot: 0, human: idx === 0 ? 0 : idx === chars.length - 1 ? 1 : null, pos: { x: -8 + idx * 3, y: 0, z: 0 }, vel: v(), yaw: 0, action: 'move', t: 0, dur: Infinity, variant: 0, dir: 1, hand: 'R', dribble: 0, ballHands: 'none', turboOn: false, turbo: 1, charge: 0, look: v(), mood: 'calm' }) as PlayerState);
  return { tick: 0, time: 0, phase: 'live', phaseT: 0, score: [0, 0], hype: [0.3, 0.2], shotClock: 14, possession: 0, players, ball: { pos: v(), vel: v(), spin: v(), holder: 0, mode: 'dribble', fire: false }, stats: [], streak: chars.map(() => 0), winner: null, mvp: 0 };
}

// ---------- offline rig ----------
const bank = new Bank(() => new AudioWorkerCtor());
const loaded = new Set<string>();
async function need(track: TrackId | null, effects = true) { const k: string[] = []; if (track) k.push(...songKeys(song(track)), ...stingerKeys(track)); if (effects) k.push(...sfxKeys()); await bank.load(k); if (track) loaded.add(track); }
type Act = (e: Engine, t: number, s: MatchState) => void;
export interface Shot { chs: Chs; ms: number; engine: Engine }
/** Renders `sec` seconds through the real engine. acts = [time, what to do]. */
async function offline(sec: number, track: TrackId | null, fromBar: number, acts: [number, Act][] = [], opt: { music?: number; sfx?: number; hype?: number } = {}): Promise<Shot> {
  await need(track, acts.length > 0); const ctx = new OfflineAudioContext(2, Math.ceil(sec * SR), SR); let now = 0; const e = new Engine(ctx, bank, () => now), s = fakeState();
  e.fxOf = (i) => ROSTER[s.players[i].char].signature.fx; e.mx.musicVol.gain.value = opt.music ?? 1; e.mx.sfxVol.gain.value = opt.sfx ?? 1; if (opt.hype) e.setHype(opt.hype, 0);
  if (track) { e.startTrack(track, 0); e.player!.t0 = 0.05 - fromBar * e.player!.bar; }
  // Pause the render every 0.1 s and queue more, exactly like the live game does, so timing and CPU numbers are honest.
  const all = [...acts].sort((a, b) => a[0] - b[0]); let k = 0; const run = (t: number) => { for (; k < all.length && all[k][0] < t + 0.1; k++) { now = Math.max(t, all[k][0]); all[k][1](e, now, s); } now = t; e.tick(t); };
  run(0); for (let t = 0.1; t < sec - 0.05; t += 0.1) void ctx.suspend(t).then(() => { run(t); void ctx.resume(); });
  const t0 = performance.now(), b = await ctx.startRendering(), ms = performance.now() - t0;
  return { chs: [b.getChannelData(0), b.getChannelData(1)], ms, engine: e };
}
const ev = (x: GameEvent): Act => (e, t, s) => e.event(x, s, t);
/** A long minute of three on three: everything at once, all the time. */
function storm(sec: number): [number, Act][] {
  const a: [number, Act][] = []; let seed = 7; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647; const p = () => Math.floor(r() * 6);
  a.push([0.01, (e, t) => e.crowdLevel(0.8, t)]);
  for (let i = 0; i < 6; i++) for (let t = r() * 0.3; t < sec; t += 0.19 + r() * 0.12) a.push([t, ev({ type: 'step', idx: i, hard: r() < 0.25 })]);
  for (let t = 0.1; t < sec; t += 0.36 + r() * 0.1) a.push([t, (e, q, s) => { s.players[0].vel.x = r() * 7; e.event({ type: 'dribble', idx: 0, pos: { x: r() * 16 - 8, y: 0, z: 0 } }, s, q); }]);
  const pool: (() => GameEvent)[] = [() => ({ type: 'trick', idx: p(), move: 'crossover', combo: 1 + Math.floor(r() * 6) }), () => ({ type: 'pass', from: p(), to: p(), oop: r() < 0.2 }), () => ({ type: 'catch', idx: p() }), () => ({ type: 'jump', idx: p() }), () => ({ type: 'land', idx: p(), speed: 3 + r() * 3 }), () => ({ type: 'shove', idx: p(), victim: 0 }), () => ({ type: 'steal', idx: p(), victim: 0 }), () => ({ type: 'block', idx: p(), victim: 0 }), () => ({ type: 'bounce', pos: { x: r() * 20 - 10, y: 0, z: 0 }, speed: r() * 9, surface: (['floor', 'rim', 'board', 'fence'] as const)[Math.floor(r() * 4)] }), () => ({ type: 'swipe', idx: p() })];
  for (let t = 0.2; t < sec; t += 0.09 + r() * 0.12) a.push([t, (e, q, s) => e.event(pool[Math.floor(r() * pool.length)](), s, q)]);
  for (let t = 1.2; t < sec; t += 3.1) { a.push([t, ev({ type: 'dunk', idx: 1, hoop: 0, signature: false, oop: false, move: 'tomahawk' })]); a.push([t + 0.01, ev({ type: 'score', idx: 1, team: 0, pts: 2, how: 'dunk', signature: false, assist: -1, swish: false })]); a.push([t + 1.4, ev({ type: 'score', idx: 2, team: 1, pts: 3, how: 'jumper', signature: false, assist: -1, swish: true })]); }
  return a;
}
const SCENES: Record<string, () => Promise<Shot>> = {
  signature: () => offline(9, 'rooftop', 24, [[0.05, (e, t) => e.crowdLevel(0.5, t)], [2, (e, t, s) => { s.players[0].dur = 1.9; s.players[0].t = 0; e.event({ type: 'dunkStart', idx: 0, signature: true, oop: false }, s, t); }], [3.15, ev({ type: 'dunk', idx: 0, hoop: 0, signature: true, oop: false, move: 'signature' })], [3.16, ev({ type: 'score', idx: 0, team: 0, pts: 2, how: 'dunk', signature: true, assist: -1, swish: false })]]),
  play: () => offline(12, 'lagos', 13, [[0.02, (e, t) => e.crowdLevel(0.35, t)], ...Array.from({ length: 9 }, (_, k): [number, Act] => [0.4 + k * 0.42, ev({ type: 'dribble', idx: 0, pos: { x: -6 + k, y: 0, z: 0 } })]), [2.3, ev({ type: 'trick', idx: 0, move: 'crossover', combo: 1 })], [2.9, ev({ type: 'trick', idx: 0, move: 'betweenLegs', combo: 2 })], [3.5, ev({ type: 'trick', idx: 0, move: 'spin', combo: 3 })], [3.9, ev({ type: 'ankles', idx: 0, victim: 3 })], [5.4, ev({ type: 'jump', idx: 0 })], [5.7, ev({ type: 'release', idx: 0, quality: 'perfect', three: true, signature: false })], [6.7, ev({ type: 'score', idx: 0, team: 0, pts: 3, how: 'jumper', signature: false, assist: -1, swish: true })], [9, ev({ type: 'dunkStart', idx: 1, signature: false, oop: false })], [9.56, ev({ type: 'dunk', idx: 1, hoop: 0, signature: false, oop: false, move: 'windmill' })], [9.57, ev({ type: 'score', idx: 1, team: 0, pts: 2, how: 'dunk', signature: false, assist: -1, swish: false })]]),
  storm: () => offline(20, 'xmas', 12, storm(20)),
  win: () => offline(8, 'lagos', 20, [[0.02, (e, t) => e.crowdLevel(0.7, t)], [1, ev({ type: 'gameOver', winner: 0 })]]),
  lose: () => offline(8, 'xmas', 20, [[0.02, (e, t) => e.crowdLevel(0.7, t)], [1, (e, t, s) => { for (const p of s.players) p.human = p.team === 0 ? 0 : null; e.event({ type: 'gameOver', winner: 1 }, s, t); }]]),
  crossfade: () => offline(9, 'menu', 12, [[3, (e, t) => e.startTrack('menu', t)]]),
  mute: () => offline(3, 'menu', 12, [[0.5, ev({ type: 'block', idx: 0, victim: 1 })]], { music: 0, sfx: 0 }),
};

// ---------- pictures ----------
function picture(title: string, c: Chs, w = 1180, h = 210): HTMLElement {
  const d = document.createElement('div'), cv = document.createElement('canvas'), g = cv.getContext('2d')!, x = mono(c), N = 2048, wave = 56; cv.width = w; cv.height = h + wave; d.append(Object.assign(document.createElement('div'), { textContent: title }), cv);
  const im = g.createImageData(w, h), hop = Math.max(1, (x.length - N) / w); for (let i = 0; i < w; i++) { const s = frame(x, Math.floor(i * hop), N); for (let y = 0; y < h; y++) { const f = 30 * (16000 / 30) ** (1 - y / h), b = f * N / SR, k = Math.floor(b), v = s[k] + (s[Math.min(k + 1, N / 2 - 1)] - s[k]) * (b - k), u = Math.max(0, Math.min(1, (10 * Math.log10(v + 1e-9) + 32) / 78)), o = (y * w + i) * 4; im.data[o] = 255 * Math.min(1, u * 1.7); im.data[o + 1] = 255 * Math.max(0, u * 1.8 - 0.65); im.data[o + 2] = 255 * (u < 0.4 ? u * 1.5 : Math.max(0, 1 - u) + Math.max(0, u - 0.8) * 4); im.data[o + 3] = 255; } } g.putImageData(im, 0, 0);
  g.fillStyle = '#9aa3b5'; g.font = '10px system-ui'; for (const f of [100, 300, 1000, 3000, 10000]) g.fillText(f >= 1000 ? f / 1000 + 'k' : String(f), 2, h * (1 - Math.log(f / 30) / Math.log(16000 / 30)) + 3);
  g.fillStyle = '#1c1f28'; g.fillRect(0, h, w, wave); g.fillStyle = '#f2b705'; for (let i = 0; i < w; i++) { let m = 0; const a = Math.floor(i * x.length / w), b = Math.floor((i + 1) * x.length / w); for (let k = a; k < b; k++) m = Math.max(m, Math.abs(x[k])); g.fillRect(i, h + wave / 2 - m * wave / 2, 1, Math.max(1, m * wave)); }
  return d;
}
const shots = document.getElementById('shots')!, table = document.getElementById('report')!;
const show = (title: string, c: Chs, h?: number) => { shots.append(picture(title, c, 1180, h)); };
const round = (s: Stats) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, +v.toFixed(k === 'dc' ? 5 : k === 'centroid' ? 0 : 2)]));
const pcm = (c: Chs) => { const n = c[0].length, a = new Int16Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = Math.round(Math.max(-1, Math.min(1, c[0][i])) * 32767); a[i * 2 + 1] = Math.round(Math.max(-1, Math.min(1, (c[1] ?? c[0])[i])) * 32767); } const b = new Uint8Array(a.buffer); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
const raw = (id: string, v = 0): Chs => { const b = bank.get(`s/${id}/${v}`)!; return Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)); };

const api = {
  async sfxStats() { await need(null); const out: Record<string, unknown> = {}; for (const [id, d] of Object.entries(SFX)) for (let v = 0; v < Math.min(d.n, 1); v++) out[id] = round(stats(raw(id, v))); return out; },
  async sfx(id: string, v = 0, wav = false) { await need(null); const c = raw(id, v); show(`${id} ${v}  ${(c[0].length / SR).toFixed(2)} s`, c, 150); return wav ? pcm(c) : undefined; },
  async section(track: TrackId, bar: number, bars: number, o: { hype?: number; wav?: boolean; draw?: boolean } = {}) { const s = song(track), sec = bars * 240 / s.bpm, r = await offline(sec, track, bar, [], { hype: o.hype }); if (o.draw !== false) show(`${track} ${s.bars[bar].sec} (bar ${bar}, ${bars} bars) hype ${o.hype ?? 0}`, r.chs, 190); return { sec: s.bars[bar].sec, ms: +r.ms.toFixed(0), missed: r.engine.player!.missed, notes: r.engine.player!.notes, ...round(stats(r.chs)), wav: o.wav ? pcm(r.chs) : undefined }; },
  async scene(name: string, o: { wav?: boolean; draw?: boolean } = {}) { const r = await SCENES[name](); if (o.draw !== false) show(name, r.chs, 230); const m = r.engine.mx; return { name, ms: +r.ms.toFixed(0), cpu: +(r.ms / r.chs[0].length * SR / 10).toFixed(1), voices: m.peakVoices, stolen: m.stolen, dropped: m.dropped, jumps: r.chs[0].reduce((q, v, i) => q + (i && Math.abs(v - r.chs[0][i - 1]) > 0.5 ? 1 : 0), 0), loud100: +loudness(r.chs).toFixed(1), ...round(stats(r.chs)), wav: o.wav ? pcm(r.chs) : undefined }; },
  sections: (t: TrackId) => { const s = song(t), out: [string, number, number][] = []; s.bars.forEach((b, i) => { const l = out[out.length - 1]; if (l && l[0] === b.sec) l[2]++; else out.push([b.sec, i, 1]); }); return out; },
  /** What each part of the graph costs, as % of one core (fastest of `n` short renders, so other programs matter less). */
  async cost(track: TrackId, bar: number, n = 4) {
    await need(track); const out: Record<string, number> = {}, sec = 3;
    const run = async (name: string, look: number, edit: (e: Engine) => void) => { let best = 1e9; for (let k = 0; k < n; k++) { const ctx = new OfflineAudioContext(2, sec * SR, SR); let now = 0; const e = new Engine(ctx, bank, () => now); e.startTrack(track, 0); e.player!.t0 = -bar * e.player!.bar; edit(e); const go = (t: number) => { now = t; e.tick(t, look); }; go(0); for (let t = 0.1; t < sec - 0.05; t += 0.1) void ctx.suspend(t).then(() => { go(t); void ctx.resume(); }); const t0 = performance.now(); await ctx.startRendering(); best = Math.min(best, performance.now() - t0); } out[name] = +(best / sec / 10).toFixed(2); };
    await run('all, look 0.9', 0.9, () => {}); await run('all, look 0.5', 0.5, () => {}); await run('graph only, no notes', 0.9, (e) => { e.player!.stopAt = -1; }); await run('no music reverb', 0.9, (e) => { e.mx.musicRev.disconnect(); }); await run('no master chain', 0.9, (e) => { e.mx.master.disconnect(); e.mx.master.connect(e.mx.out); }); return out;
  },
  /** Finds drum attacks in the finished audio and compares them with where the score says they are. */
  async grid(track: TrackId, bar: number, bars = 2) {
    await need(track); const s = song(track), sec = bars * 240 / s.bpm, ctx = new OfflineAudioContext(2, Math.ceil((sec + 0.1) * SR), SR); let now = 0; const e = new Engine(ctx, bank, () => now), want: number[] = []; e.startTrack(track, 0); e.player!.t0 = 0.05 - bar * e.player!.bar;
    e.player!.onNote = (n, t) => { if (!n.m && n.v > 0.45 && !n.h && !/shaker|shekere$|sleigh$|crash/.test(n.i)) want.push(t); }; for (const [i, st] of Object.entries(s.strips)) if (st.grp !== 'drums') e.player!.mute(i); e.player!.schedule(0, sec); const b = await ctx.startRendering(), got = onsets(mono([b.getChannelData(0), b.getChannelData(1)]), 900, 5, 0.04), d = got.map((g) => want.reduce((p, w) => Math.abs(g - w - 0.012) < Math.abs(p) ? g - w - 0.012 : p, 9)).filter((x) => Math.abs(x) < 0.04).sort((a, z) => a - z);
    const mid = d[d.length >> 1] ?? NaN; return { track, sec: s.bars[bar].sec, attacks: got.length, matched: d.length, latencyMs: +((mid + 0.012) * 1000).toFixed(1), worstMs: +(Math.max(...d.map((x) => Math.abs(x - mid))) * 1000).toFixed(1) };
  },
  /** Real-time run: the page burns `busy` ms of every frame while events fly, and a worklet records what comes out. Needs a user gesture first. */
  async live(track: TrackId, secs: number, busy: number) {
    const t0 = performance.now(), a = createAudio(); a.music(track); await a.unlock(); const c = a.debug.ctx!, e = a.debug.engine!; while (!e.player && performance.now() - t0 < 60000) await new Promise((r) => setTimeout(r, 20)); const startMs = performance.now() - t0;
    const url = URL.createObjectURL(new Blob(["registerProcessor('tap',class extends AudioWorkletProcessor{process(i){if(i[0][0])this.port.postMessage([currentTime,i[0][0].slice()]);return true}})"], { type: 'text/javascript' })); await c.audioWorklet.addModule(url); const tap = new AudioWorkletNode(c, 'tap'), rec: Float32Array[] = [], cuts = new Set<number>(), gapMs: number[] = []; let gaps = 0, last = -1;
    tap.port.onmessage = (m: MessageEvent<[number, Float32Array]>) => { if (last >= 0 && Math.abs(m.data[0] - last - 128 / SR) > 1e-4) { gaps++; cuts.add(rec.length * 128); gapMs.push(Math.round((m.data[0] - last) * 1000)); } last = m.data[0]; rec.push(m.data[1]); }; e.mx.out.connect(tap); tap.connect(c.destination);
    await a.debug.bank.load(sfxKeys()); const s = fakeState(), acts = storm(secs).sort((x, y) => x[0] - y[0]), from = c.currentTime, wall = performance.now(); const log: string[] = []; let sec = -1, k = 0, frames = 0, worst = 0, spent = 0, prev = performance.now(); a.crowd(0.6);
    await new Promise<void>((done) => { const f = () => { const n = performance.now(); worst = Math.max(worst, n - prev); prev = n; frames++; s.tick++; const t = c.currentTime - from, q = performance.now(); for (; k < acts.length && acts[k][0] < t; k++) if (acts[k][0] > 0.05) acts[k][1](e, c.currentTime, s); spent += performance.now() - q; if (Math.floor(t) !== sec) { sec = Math.floor(t); log.push(`${sec}s drift ${((t - (n - wall) / 1000) * 1000).toFixed(0)}ms pending ${a.debug.bank.pending} voices ${e.mx.voices.length} [${[...new Set(e.mx.voices.map((v) => v.id))].join(' ')}] stolen ${e.mx.stolen}`); } while (performance.now() - n < busy); if (t > secs) done(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const drift = (c.currentTime - from) - (performance.now() - wall) / 1000, n = rec.reduce((p, r) => p + r.length, 0), x = new Float32Array(n); let o = 0; for (const r of rec) { x.set(r, o); o += r.length; } let jumps = 0, jumpsAtTapGaps = 0; for (let i = 1; i < n; i++) if (Math.abs(x[i] - x[i - 1]) > 0.5) { jumps++; if (cuts.has(i)) jumpsAtTapGaps++; }
    const stat = (c as unknown as { playbackStats?: Record<string, number>; playoutStats?: Record<string, number> }), ps = stat.playbackStats ?? stat.playoutStats, r = { startMs: Math.round(startMs), state: c.state, frames, worstFrameMs: +worst.toFixed(0), eventMsPerFrame: +(spent / frames).toFixed(3), clockDriftMs: +(drift * 1000).toFixed(1), tapGaps: gaps, gapMs: gapMs.slice(0, 12), jumps, jumpsAtTapGaps, late: e.player!.late, missed: e.player!.missed, voices: e.mx.peakVoices, stats: ps ? JSON.parse(JSON.stringify(ps)) as unknown : null, ...round(stats([x])) };
    a.setVolumes({ master: 0, music: 0, sfx: 0 }); await new Promise((q) => setTimeout(q, 300)); const quiet = rec[rec.length - 1].every((v) => v === 0); a.duck(true); a.duck(false); await c.suspend(); a.ui('ok'); a.onEvent({ type: 'dunk', idx: 0, hoop: 0, signature: false, oop: false, move: 'dunkOne' }, s); await c.resume(); await new Promise((q) => setTimeout(q, 250)); const after = { state: c.state, muteIsSilent: quiet, notes: e.player!.notes }; await c.close(); const perSec = Array.from({ length: Math.floor(n / SR) }, (_, i) => +loudness([x.slice(i * SR, (i + 1) * SR)], 1).toFixed(1)); return { ...r, after, perSec, log };
  },
  /** Milliseconds from page load until each group of sounds is ready, with one game instance working alone. */
  async loading() { const b = audio.debug.bank, t: Record<string, number> = {}, want: [string, string[]][] = [['ui', sfxKeys('ui')], ['menu can start', songKeys(song('menu')).slice(0, 40)], ['one of every court sound', sfxKeys('core').filter((k) => k.endsWith('/0'))], ['whole menu song', songKeys(song('menu'))], ['family', sfxKeys('crowd')], ['everything', sfxKeys()]]; await Promise.all(want.map(async ([n, k]) => { while (!b.has(k)) await new Promise((r) => setTimeout(r, 15)); t[n] = Math.round(performance.now()); })); return t; },
  async rooms() { const out: Record<string, unknown> = {}; for (const w of ['music', 'court'] as const) { const ctx = new OfflineAudioContext(2, 2 * SR, SR), m = new Engine(ctx, bank).mx, o = ctx.createBufferSource(), b = ctx.createBuffer(1, 64, SR); b.getChannelData(0)[0] = 1; o.buffer = b; m.master.disconnect(); m.musicIn.disconnect(); m.world.disconnect(); (w === 'music' ? m.musicIn : m.world).connect(ctx.destination); o.connect(w === 'music' ? m.musicRev : m.courtSend); m.courtSend.gain.value = 1; o.start(); const r = await ctx.startRendering(), c = [r.getChannelData(0), r.getChannelData(1)]; show('room ' + w, c.map((x) => x.map((v) => v * 3))); const e = (a: number, z: number) => { let q = 0; for (const x of c) for (let i = Math.round(a * SR); i < z * SR; i++) q += x[i] ** 2; return 10 * Math.log10(q + 1e-15); }; out[w] = { energy: e(0, 2), early: e(0, 0.1), t100: e(0.1, 0.2), t300: e(0.3, 0.4), t600: e(0.6, 0.7), t900: e(0.9, 1), t1500: e(1.5, 1.6) }; } return out; },
  clear() { shots.replaceChildren(); },
};
export type Api = typeof api;

// ---------- buttons for people ----------
const audio = createAudio(), host = document.getElementById('ui')!, st = fakeState();
const row = (t: string) => { const h = document.createElement('h2'), d = document.createElement('div'); h.textContent = t; host.append(h, d); return d; };
const btn = (d: HTMLElement, t: string, f: () => void) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { void audio.unlock().then(f); }; d.append(b); return b; };
const mus = row('Music'); for (const t of [...TRACKS, 'none'] as const) btn(mus, t, () => audio.music(t));
for (const t of TRACKS) for (const [name, bar] of api.sections(t).filter((x) => /^(hook|break)$/.test(x[0]))) btn(mus, `${t}: jump to ${name}`, () => { audio.music(t); const go = () => { const e = audio.debug.engine, c = audio.debug.ctx; if (e?.player?.song.id === t && c) { e.startTrack(t, c.currentTime, 0.3); e.player.t0 -= bar * e.player.bar; } else setTimeout(go, 200); }; go(); });
const mix = row('Mix'); const slide = (t: string, v: number, f: (v: number) => void) => { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'range'; i.min = '0'; i.max = '1'; i.step = '0.01'; i.value = String(v); i.oninput = () => f(+i.value); l.append(t + ' ', i); mix.append(l); };
const vol = { master: 1, music: 1, sfx: 1 }; for (const k of ['master', 'music', 'sfx'] as const) slide(k, 1, (v) => { vol[k] = v; audio.setVolumes(vol); }); slide('crowd / hype', 0, (v) => audio.crowd(v));
let paused = false; const pb = btn(mix, 'pause duck', () => { paused = !paused; pb.classList.toggle('on', paused); audio.duck(paused); });
const E = (x: GameEvent) => audio.onEvent(x, st), P0 = { x: 0, y: 0, z: 0 }, eventsRow = row('Game events (through the real event path)');
const EVENTS: Record<string, () => void> = {
  dribble: () => { for (let k = 0; k < 6; k++) setTimeout(() => E({ type: 'dribble', idx: 0, pos: { x: -5 + 2 * k, y: 0, z: 0 } }), k * 420); }, 'trick combo x6': () => { for (let k = 0; k < 6; k++) setTimeout(() => E({ type: 'trick', idx: 0, move: (['crossover', 'betweenLegs', 'spin', 'behindBack', 'hesi', 'aroundWorld'] as const)[k], combo: k + 1 }), k * 480); },
  'off the head': () => E({ type: 'trick', idx: 0, move: 'offTheHead', combo: 1 }), ankles: () => E({ type: 'ankles', idx: 0, victim: 1 }), 'swish 2': () => E({ type: 'score', idx: 0, team: 0, pts: 2, how: 'jumper', signature: false, assist: -1, swish: true }), 'swish 3': () => E({ type: 'score', idx: 0, team: 0, pts: 3, how: 'jumper', signature: false, assist: -1, swish: true }),
  dunk: () => { E({ type: 'dunkStart', idx: 1, signature: false, oop: false }); setTimeout(() => { E({ type: 'dunk', idx: 1, hoop: 0, signature: false, oop: false, move: 'tomahawk' }); E({ type: 'score', idx: 1, team: 0, pts: 2, how: 'dunk', signature: false, assist: -1, swish: false }); }, 600); },
  block: () => E({ type: 'block', idx: 0, victim: 1 }), steal: () => E({ type: 'steal', idx: 0, victim: 1 }), shove: () => E({ type: 'shove', idx: 0, victim: 1 }), 'rim out': () => { E({ type: 'bounce', pos: P0, speed: 5, surface: 'rim' }); setTimeout(() => E({ type: 'bounce', pos: P0, speed: 3, surface: 'board' }), 160); setTimeout(() => E({ type: 'miss', idx: 0 }), 200); setTimeout(() => E({ type: 'bounce', pos: P0, speed: 7, surface: 'floor' }), 800); },
  fence: () => E({ type: 'bounce', pos: { x: 12, y: 1, z: 0 }, speed: 8, surface: 'fence' }), 'hype full': () => E({ type: 'hypeFull', team: 0 }), 'on fire': () => E({ type: 'onFire', idx: 0 }), whistle: () => E({ type: 'whistle', why: 'start' }), buzzer: () => E({ type: 'whistle', why: 'shotclock' }), win: () => E({ type: 'gameOver', winner: 0 }), lose: () => { const h = st.players.map((p) => p.human); st.players.forEach((p) => { p.human = p.team === 0 ? 0 : null; }); E({ type: 'gameOver', winner: 1 }); st.players.forEach((p, i) => { p.human = h[i]; }); },
}; for (const [k, f] of Object.entries(EVENTS)) btn(eventsRow, k, f);
const sigRow = row('Signature dunks'); for (const d of Object.values(ROSTER)) btn(sigRow, `${d.name}: ${d.signature.name}`, () => { st.players[0].char = d.id; st.players[0].dur = 1.9; st.players[0].t = 0; E({ type: 'dunkStart', idx: 0, signature: true, oop: false }); setTimeout(() => { E({ type: 'dunk', idx: 0, hoop: 0, signature: true, oop: false, move: 'signature' }); E({ type: 'score', idx: 0, team: 0, pts: 2, how: 'dunk', signature: true, assist: -1, swish: false }); }, 1150); });
const uiRow = row('Interface'); for (const k of ['move', 'ok', 'back', 'lock', 'buy', 'deny', 'start'] as const) btn(uiRow, k, () => audio.ui(k));
const all = row('Every single sample'); for (const id of Object.keys(SFX)) btn(all, id, () => { audio.debug.engine?.mx.fire(id); });
const chk = row('Measure'); btn(chk, 'effects', () => { void api.sfxStats().then((r) => report(r as Record<string, Record<string, number>>)); }); for (const t of TRACKS) btn(chk, t, () => { void (async () => { const o: Record<string, Record<string, number>> = {}; for (const [n, b, l] of api.sections(t)) { const { wav: _w, sec: _s, ...r } = await api.section(t, b, Math.min(l, 4)); o[n] = r as unknown as Record<string, number>; } report(o); })(); });
function report(r: Record<string, Record<string, number>>) { const rows = Object.entries(r), cols = Object.keys(rows[0][1]); table.innerHTML = `<table><tr><th></th>${cols.map((c) => `<th>${c}</th>`).join('')}</tr>${rows.map(([k, v]) => `<tr><td>${k}</td>${cols.map((c) => `<td class="${(c === 'peak' && v[c] > 0.99) || (c === 'missed' && v[c]) ? 'bad' : ''}">${v[c]}</td>`).join('')}</tr>`).join('')}</table>`; }

Object.assign(window, { api, audio, fakeState, ready: true });
