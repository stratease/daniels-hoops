// Public entry point: createAudio(). Safe to call at any time, in any order, with or without a working sound device.
import type { Audio } from '../core/api.ts';
import type { MatchState } from '../core/types.ts';
import { ROSTER } from '../data/roster.ts';
import { Bank } from './bank.ts';
import { Engine } from './engine.ts';
import { glide } from './mixer.ts';
import { sfxKeys, songKeys, trackKeys } from './render.ts';
import { song, type TrackId } from './tracks.ts';
import AudioWorkerCtor from './worker.ts?worker&inline';

export const taper = (v: number) => v <= 0.001 ? 0 : Math.min(1, v) ** 1.35;      // sliders feel even to the ear
const UI = { move: 'uiMove', ok: 'uiOk', back: 'uiBack', lock: 'uiLock', buy: 'uiBuy', deny: 'uiDeny', start: 'uiStart' } as const;
const DRIVE = { music: 2.2, sfx: 3.6 };                                            // pushes the mix into the glue and limiter, so the default settings sound like a game and not like a waiting room
const FIRST = 40;                                                                // samples a song needs before its intro can start

export interface AudioDebug { bank: Bank; engine: Engine | null; ctx: AudioContext | null }
export function createAudio(): Audio & { debug: AudioDebug } {
  const canWork = typeof Worker !== 'undefined' && typeof AudioBuffer !== 'undefined', canPlay = typeof AudioContext !== 'undefined';
  const bank = new Bank(canWork ? () => new AudioWorkerCtor() : null), debug: AudioDebug = { bank, engine: null, ctx: null };
  let want: TrackId | 'none' = 'none', playing: TrackId | 'none' = 'none', level = 0, paused = false, vol = { master: 1, music: 1, sfx: 1 }, state: MatchState | null = null, asleep = false, timer: ReturnType<typeof setInterval> | undefined;
  const live = () => { const c = debug.ctx; return c && debug.engine && c.state === 'running' && !asleep ? debug.engine : null; };

  if (canPlay) { void bank.load([...sfxKeys('ui'), ...trackKeys('menu', song('menu'), FIRST), ...sfxKeys('cue'), ...sfxKeys('crowd'), ...sfxKeys('sig')]); }

  function volumes(tc = 0.03) { const e = debug.engine, c = debug.ctx; if (!e || !c) return; const t = c.currentTime; glide(e.mx.out.gain, taper(vol.master), t, tc); glide(e.mx.musicVol.gain, taper(vol.music) * DRIVE.music, t, tc); glide(e.mx.sfxVol.gain, taper(vol.sfx) * DRIVE.sfx, t, tc); }
  function applyDuck() { const e = debug.engine, c = debug.ctx; if (!e || !c) return; const t = c.currentTime; glide(e.mx.pauseLp.frequency, paused ? 620 : 20000, t, 0.08); glide(e.mx.pauseGain.gain, paused ? 0.5 : 1, t, 0.1); glide(e.mx.world.gain, paused ? 0 : 1, t, 0.05); }
  async function follow() {
    const id = want; if (!debug.engine || id === playing) return;
    if (id !== 'none') { await bank.load(songKeys(song(id)).slice(0, FIRST)); if (want !== id || playing === id || !debug.ctx) return; }
    playing = id; debug.engine.startTrack(id === 'none' ? null : id, debug.ctx!.currentTime); pulse();
  }
  function pulse() { const e = live(); if (!e) return; const t = debug.ctx!.currentTime; e.tick(t); e.idle(state, t); if (level > 0) e.crowdLevel(level, t); }
  const wake = () => { const c = debug.ctx; if (c && c.state !== 'running' && c.state !== 'closed' && !asleep) void c.resume().catch(() => {}); };

  const api: Audio & { debug: AudioDebug } = {
    debug,
    async unlock() {
      if (!canPlay) return;
      if (debug.ctx) { wake(); return; }
      try {
        const c = debug.ctx = new AudioContext({ latencyHint: 0.03, sampleRate: 48000 }); void c.resume().catch(() => {});
        const e = debug.engine = new Engine(c, bank); e.fxOf = (i) => { const p = state?.players[i]; return p && ROSTER[p.char]?.signature.fx; };
        volumes(0.001); applyDuck(); timer = setInterval(pulse, 90);
        for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, wake, { passive: true });
        c.onstatechange = () => pulse();
        document.addEventListener('visibilitychange', () => {          // a hidden tab goes quiet and costs nothing
          asleep = document.hidden; const g = debug.engine?.mx.out.gain; if (!g) return;
          if (asleep) { glide(g, 0, c.currentTime, 0.03); setTimeout(() => { if (asleep) void c.suspend().catch(() => {}); }, 160); } else void c.resume().then(() => { volumes(0.08); pulse(); }).catch(() => {});
        });
        void follow();
      } catch { debug.ctx = null; debug.engine = null; if (timer) clearInterval(timer); }
    },
    music(track) { want = track; if (track !== 'none' && canPlay) void bank.load(trackKeys(track, song(track), FIRST), true); void follow(); },
    onEvent(e, s) { state = s; const g = live(); if (g) g.event(e, s, debug.ctx!.currentTime); },
    crowd(x) { x = Math.max(0, Math.min(1, x || 0)); if (x === 0 && level === 0) return; level = x; const e = live(); if (e) e.crowdLevel(x, debug.ctx!.currentTime); if (x === 0) state = null; },
    ui(s) { const e = live(); if (e) e.mx.fire(UI[s]); },
    cue(c, g = 1) { const e = live(); if (e) e.mx.fire(`cue_${c}`, { g }); },
    setVolumes(v) { vol = { ...v }; volumes(); },
    duck(on) { if (on === paused) return; paused = on; applyDuck(); },
  };
  return api;
}
