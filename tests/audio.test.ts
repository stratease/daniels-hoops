import { describe, expect, it, vi } from 'vitest';
import { loudness, mtof, peak, SR } from '../src/audio/dsp';
import { SFX, type SfxDef } from '../src/audio/sfx';
import { INST, type InstDef, type InstId, type Kit } from '../src/audio/instruments';
import { instKey, renderKey, songKeys, stingerKeys } from '../src/audio/render';
import { cents, mono, pitch, stats } from '../src/audio/analysis';
import { allowed } from '../src/audio/score';
import { song, TRACKS } from '../src/audio/tracks';
import { Mixer } from '../src/audio/mixer';
import { Player } from '../src/audio/player';
import { Engine } from '../src/audio/engine';
import { createAudio } from '../src/audio/index';
import { ROSTER } from '../src/data/roster';
import type { Bank } from '../src/audio/bank';
vi.setConfig({ testTimeout: 60000 });   // these render real audio, which is slow on a busy or throttled machine

const defs = Object.entries(SFX as Record<string, SfxDef>);

describe('effects', () => {
  it('are clean and sit at their calibrated level', { timeout: 90000 }, () => {
    for (const [id, d] of defs) {
      const c = renderKey(`s/${id}/0`), s = stats(c);
      expect(c.every((x) => x.every(Number.isFinite)), id).toBe(true);
      expect(s.peak, id).toBeGreaterThan(0.02); expect(s.peak, id).toBeLessThanOrEqual(0.971); expect(s.dc, id).toBeLessThan(0.004);
      if (!d.loop) { expect(Math.abs(c[0][0]), id).toBeLessThan(0.02); expect(Math.abs(c[0][c[0].length - 1]), id).toBeLessThan(0.01); expect(s.sec, id).toBeLessThan(3.4); const l = loudness(c); expect(l, id).toBeLessThan(d.lvl + 2.2); expect(l, id).toBeGreaterThan(d.lvl - 3); }
    }
  });
  it('rank by importance: feet < dribble < net < block < dunk < signature', () => {
    const L = (id: string) => loudness(renderKey(`s/${id}/0`)), o = ['step', 'dribble', 'swish', 'block', 'dunk', 'dunkBig'].map(L);
    for (let i = 1; i < o.length; i++) expect(o[i], o.map((x) => x.toFixed(1)).join(' < ')).toBeGreaterThan(o[i - 1] + 1);
  });
  it('sounds of the poses stay under the game: all below a swish, the burp on top', () => {
    const cues = defs.filter(([, d]) => d.group === 'cue'), net = SFX.swish.lvl; expect(cues.length).toBe(23);
    for (const [id, d] of cues) { expect(d.lvl, id).toBeLessThan(net); expect(d.lvl, id).toBeLessThanOrEqual(SFX.cue_burp.lvl); expect(stats(renderKey(`s/${id}/${d.n - 1}`)).sec, id).toBeLessThan(3); }
  });
  it('variants differ', () => { for (const id of ['dribble', 'swish', 'rim', 'step']) { const a = renderKey(`s/${id}/0`)[0], b = renderKey(`s/${id}/1`)[0]; let d = 0; for (let i = 0; i < 2000; i++) d += Math.abs(a[i] - b[i]); expect(d, id).toBeGreaterThan(0.5); } });
  it('every signature move has its accent', () => { for (const c of Object.values(ROSTER)) expect(SFX, c.id).toHaveProperty(`fx_${c.signature.fx}`); });
});

describe('instruments', () => {
  it('are in tune', { timeout: 90000 }, () => {
    for (const [id, d] of Object.entries(INST as Record<string, InstDef>)) if (d.lo && !/^(talkUp|talkDown|bell)$/.test(id)) for (const m of [d.lo, d.lo + d.step! * Math.floor((d.hi! - d.lo) / d.step! / 2)]) { const f = mtof(m), p = pitch(mono(renderKey(`i/${id}/${m}/0`)), f * 0.7, f * 1.45, 0.2, Math.max(0.06, 8 / f)); expect(Math.abs(cents(p, f)), `${id} ${m}`).toBeLessThan(9); }
  });
});

describe('songs', () => {
  for (const id of TRACKS) {
    const s = song(id), bar = 240 / s.bpm;
    it(`${id}: harmony, range and mix table are consistent`, () => {
      s.bars.forEach((b, k) => { const ok = allowed(b.c, s.scale), follow = s.bars[k + 1] ?? s.bars[s.loopFrom]; for (const n of b.notes) {
        const d = (INST as Record<string, InstDef>)[n.i], at = `${id} bar ${k} ${b.sec} ${b.c.n} ${n.i} ${n.m}`; expect(s.strips[n.i], at).toBeDefined(); expect(d.kits, at).toContain(id); expect(n.s >= 0 && n.s < 16, at).toBe(true);
        if (!n.m) continue; expect(n.m >= d.lo! - 3 && n.m <= d.hi! + 2, at).toBe(true);
        if (n.a) expect(n.d <= 2 && n.s >= 14 && Math.abs(n.m - follow.c.b) === 1, at + ' approach').toBe(true); else expect(ok.has(n.m % 12), at).toBe(true);
        if (n.to !== undefined) expect(ok.has(n.to % 12), at + ' slide').toBe(true);
      } });
    });
    it(`${id}: long held melody notes do not grind against the chord`, () => {
      for (const b of s.bars) { const ch = new Set([...b.c.v, b.c.b].map((m) => m % 12)); for (const n of b.notes) if (['lead'].includes(s.strips[n.i]!.grp) && n.d >= 5 && !ch.has(n.m % 12)) expect(ch.has((n.m + 11) % 12) && !ch.has((n.m + 1) % 12) && b.c.v.length < 4, `${b.sec} ${b.c.n} ${n.i} ${n.m}`).toBe(false); }
    });
    it(`${id}: is varied`, () => {
      expect(s.bars.length * bar).toBeGreaterThan(220); expect(new Set(s.bars.map((b) => b.sec)).size).toBeGreaterThanOrEqual(10);
      const sig = s.bars.map((b) => b.notes.map((n) => `${n.i}${n.s}${n.m}`).sort().join()); expect(new Set(sig).size / sig.length).toBeGreaterThan(0.6);
      const secs = new Map<string, number>(); for (const b of s.bars) secs.set(b.sec, (secs.get(b.sec) ?? 0) + b.notes.filter((n) => !n.h).length); expect(secs.get('hook')! / 8).toBeGreaterThan(secs.get('intro')! / 8);
    });
  }
  it('the festive tune is not one of the famous carols', () => {
    const s = song('xmas'), at = s.bars.findIndex((b) => b.sec === 'hook'), line = s.bars.slice(at, at + 8).flatMap((b) => b.notes.filter((n) => n.i === 'celesta').sort((a, b2) => a.s - b2.s).map((n) => n.m)), iv = line.slice(1).map((m, i) => m - line[i]).join(',');
    const CAROLS = { jingle: [0, 0, 0, 0, 0, 3, -7, 2, 2], deck: [-2, -1, -2, -2, 2, 2, -4], joy: [-1, -2, -2, -2, -1, -2], silent: [2, -2, -3, 3, 2, -2, -3], wish: [5, 0, 2, -2, -1, -2], bells: [-1, 1, -3, 3, -1, 1, -3], rudolph: [2, -2, -3, -4, 9, -2], tree: [5, 0, 0, 2, 2, 0, 0], noel: [-2, -2, 2, 2, 1, 2], hark: [5, 0, -1, 1, 4, 0], rest: [0, 7, 0, -2, -2, -1], snow: [0, 12, 0, -2, -1, -2], frosty: [-3, 1, 2, 5] };
    for (const [n, c] of Object.entries(CAROLS)) for (let k = 0; k + 5 <= c.length; k++) expect((',' + iv + ',').includes(',' + c.slice(k, k + 5).join(',') + ','), n).toBe(false);
  });
  it('sample lists cover every note', () => { for (const id of TRACKS) { const k = new Set(songKeys(song(id))); for (const b of song(id).bars) for (const n of b.notes) expect(k.has(instKey(n.i, n.m, 0))).toBe(true); expect(stingerKeys(id as Kit).length).toBeLessThan(30); } });
});

// ---------- a stand-in AudioContext, enough to watch the scheduler ----------
function fake() {
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} }), starts: number[] = [];
  const node = (): unknown => new Proxy({} as Record<string, unknown>, { get(t, k: string) { if (k in t) return t[k]; if (/^(connect|disconnect|stop)$/.test(k)) return () => {}; if (k === 'start') return (x: number) => starts.push(x); if (/^(gain|pan|frequency|Q|delayTime|playbackRate|detune|threshold|ratio|attack|release|knee)$/.test(k)) return (t[k] = param()); return undefined; }, set(t, k: string, v) { t[k] = v; return true; } });
  const ctx = new Proxy({ currentTime: 0, destination: node() } as Record<string, unknown>, { get: (t, k: string) => k in t ? t[k] : k.startsWith('create') ? node : undefined }) as unknown as BaseAudioContext;
  const bank = { get: () => ({ duration: 2, numberOfChannels: 1 }) } as unknown as Bank; return { ctx, bank, starts };
}
describe('playback', () => {
  it('stays on the grid for ten minutes at an uneven 60 fps, through stalls', () => {
    for (const id of TRACKS) {
      const { ctx, bank } = fake(), s = song(id); let now = 0; const p = new Player(new Mixer(ctx, bank, () => now), s, 0.1, 0), seen: { t: number; now: number; e: number }[] = []; let bars = -1, lastBar = -1;
      p.onNote = (n, t, b) => { if (b !== lastBar) { bars++; lastBar = b; } const grid = 0.1 + Math.round((t - n.o - n.s * p.step - 0.1) / p.bar) * p.bar + n.s * p.step + n.o; seen.push({ t, now, e: t - grid }); };
      for (let k = 0; now < 600; k++) { now += k % 700 === 699 ? 0.7 : 0.09 + 0.02 * ((k * 7) % 3); p.schedule(now, now + 0.9); }
      expect(Math.max(...seen.map((x) => Math.abs(x.e)))).toBeLessThan(1e-6); expect(p.late, 'notes lost to 0.7 s stalls').toBe(0); expect(seen.every((x) => x.t >= x.now - 1e-9)).toBe(true); expect(bars).toBeGreaterThan(600 / p.bar - 3);
      now += 30; p.schedule(now, now + 0.9); const n0 = seen.length; expect(seen[n0 - 1].t).toBeGreaterThan(now - 0.1); expect(Math.abs(seen[n0 - 1].e)).toBeLessThan(1e-6);          // laptop slept: rejoin on the beat
    }
  });
  it('never exceeds the voice cap and keeps the important sounds', () => {
    const { ctx, bank } = fake(); let now = 0; const m = new Mixer(ctx, bank, () => now); for (let i = 0; i < 2000; i++) { now += 0.004; m.fire(defs[(i * 13) % defs.length][0]); expect(m.voices.length).toBeLessThanOrEqual(26); } expect(m.fire('dunkBig')).toBeGreaterThan(0);
  });
  it('accepts every event with sparse state', () => {
    const { ctx, bank } = fake(), e = new Engine(ctx, bank, () => 1), s = { tick: 1, phase: 'live', shotClock: 3, players: [], hype: [0, 1], streak: [] } as never;
    for (const ev of [{ type: 'dunk', idx: 0, hoop: 1, signature: true, oop: false, move: 'signature' }, { type: 'dunkStart', idx: 0, signature: true, oop: false }, { type: 'trick', idx: 9, move: 'spin', combo: 12 }, { type: 'ankles', idx: 0, victim: 1 }, { type: 'gameOver', winner: 1 }, { type: 'hypeFull', team: 0 }, { type: 'step', idx: 3, hard: true }]) expect(() => e.event(ev as never, s, 1)).not.toThrow();
  });
  it('is harmless without a sound device', async () => {
    const a = createAudio(); a.music('menu'); a.crowd(0.5); a.crowd(NaN); a.ui('ok'); a.setVolumes({ master: 0, music: 0, sfx: 0 }); a.duck(true); a.onEvent({ type: 'miss', idx: 0 }, { players: [] } as never); await a.unlock(); a.music('none'); a.duck(false); expect(SR).toBe(48000); expect(peak(new Float32Array(4))).toBe(0);
  });
});
