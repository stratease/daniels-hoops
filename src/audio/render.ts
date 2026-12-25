// Turns a sample key into audio. Pure, so it runs in a worker, on the main thread, or in Node tests.
//   "s/<effect>/<variant>"   "i/<instrument>/<midi zone>/<variant>"
import { hash, rng, type Chs, type Sig } from './dsp.ts';
import { SFX, finish, trimTail, type SfxDef } from './sfx.ts';
import { INST, finishInst, zoneOf, type InstDef, type InstId, type Kit } from './instruments.ts';
import type { Song } from './score.ts';

export const sfxDef = (id: string): SfxDef => (SFX as Record<string, SfxDef>)[id];
export const instDef = (id: string): InstDef => (INST as Record<string, InstDef>)[id];

export function renderKey(key: string): Chs {
  const [kind, id, a, b] = key.split('/'), r = rng(hash(key));
  if (kind === 's') {
    const d = sfxDef(id); let raw = d.make(r, +a) as Sig | Chs | Generator<void, Chs>;
    if (typeof (raw as Generator<void, Chs>).next === 'function') { const g = raw as Generator<void, Chs>; let s = g.next(); while (!s.done) s = g.next(); raw = s.value; }
    const out = finish(raw as Sig | Chs, d.lvl, d.loop); return d.loop ? out : trimTail(out);
  }
  const d = instDef(id); return finishInst(d.make(+a, r, +b), d);
}

export const instKey = (id: InstId, m: number, v: number) => { const d = instDef(id); return `i/${id}/${m && d.lo ? zoneOf(d, m) : 0}/${v}`; };
/** Every sample a song needs, in order of first appearance, so playback can start before the rest is done. */
export function songKeys(s: Song): string[] {
  const out = new Set<string>(); if (s.bed) out.add(instKey(s.bed, 0, 0));
  for (const b of s.bars) for (const n of b.notes) out.add(instKey(n.i, n.m, 0));
  for (const b of s.bars) for (const n of b.notes) if (!n.m) for (let v = 1; v < (instDef(n.i).n ?? 1); v++) out.add(instKey(n.i, 0, v));
  return [...out];
}
/** Load order for a track: enough to start it, then one of every court sound, then the rest. A match must never open mute. */
export function trackKeys(k: Kit, s: Song, first: number): string[] { const all = songKeys(s), core = sfxKeys('core'), one = core.filter((x) => x.endsWith('/0')); return [...new Set([...all.slice(0, first), ...one, ...all, ...stingerKeys(k), ...core])]; }
export const LEAD: Record<Kit, InstId> = { menu: 'vibes', lagos: 'balafon', rooftop: 'bell', xmas: 'celesta' };
/** Samples used by stingers and jingles on top of the song itself. */
export function stingerKeys(k: Kit): string[] {
  const out = new Set<string>(['i/crash/0/0']); for (let m = 51; m <= 81; m += 3) out.add(instKey('brass', m, 0)); for (let m = 69; m <= 96; m += 3) out.add(instKey(LEAD[k], m, 0)); return [...out];
}
export function sfxKeys(group?: SfxDef['group']): string[] {
  const out: [number, string][] = []; for (const [id, d] of Object.entries(SFX as Record<string, SfxDef>)) if (!group || d.group === group) for (let v = 0; v < d.n; v++) out.push([v, `s/${id}/${v}`]);
  return out.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
}
