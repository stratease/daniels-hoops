import { expect, test } from 'vitest';
import { MOVES, type MoveDef } from '../src/data/moves';
import { PLAY } from '../src/anim/clipsPlay';
import { DUNK } from '../src/anim/clipsDunk';
import { EMOTE } from '../src/anim/clipsEmote';

test('clips compile and match the move table', () => {
  const all: Record<string, any> = { ...PLAY, ...DUNK };
  for (const k in all) { const m = (MOVES as Record<string, MoveDef>)[k]; if (!m || !isFinite(m.dur)) continue; expect(all[k].dur, k).toBeCloseTo(m.dur, 5); if (m.key) expect(all[k].key, k).toBeCloseTo(m.key, 5); }
  expect(Object.keys(EMOTE).length).toBeGreaterThan(25);
});
