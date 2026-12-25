// Four original pieces. Each is written out as intro, verses, hooks, a breakdown and turnarounds, then a second pass
// with other lead instruments, new answers and other grooves, so about five minutes go by before anything repeats.
import { Writer, type Chord, type Ctx, type Song } from './score.ts';
import type { InstId } from './instruments.ts';
type Fig = [number, number | 'n' | 'N', number, number][];

// ============ MENU: "Stoop Sunday", G major, 90 bpm, swung boom bap ============
function menu(): Song {
  const w = new Writer('menu', 90, 0.17, 7, 0.009);
  const Am9: Chord = { n: 'Am9', b: 33, v: [55, 59, 60, 64] }, D13: Chord = { n: 'D13', b: 38, v: [54, 59, 60, 64] }, G9: Chord = { n: 'Gmaj9', b: 31, v: [54, 57, 59, 62] };
  const E7: Chord = { n: 'E7#9', b: 28, v: [56, 62, 67], s: [4, 5, 7, 8, 11, 0, 2] }, C9: Chord = { n: 'Cmaj9', b: 36, v: [52, 59, 62, 67] }, Bm7: Chord = { n: 'Bm7', b: 35, v: [50, 57, 62, 66] };
  const Am9h: Chord = { n: 'Am9', b: 33, v: [48, 55, 59, 64] }, G9h: Chord = { n: 'Gmaj9', b: 31, v: [47, 54, 57, 62] }, Cm: Chord = { n: 'Cm6/9', b: 36, v: [51, 57, 62, 67], s: [0, 2, 3, 5, 7, 9, 11] }, G69: Chord = { n: 'G6/9', b: 31, v: [47, 52, 57, 62] };
  const VERSE = [Am9, D13, G9, E7], HOOK = [C9, Bm7, Am9h, G9h, C9, Bm7, Am9h, D13];
  const B0: Fig = [[0, 0, 3, 0.95], [3, 0, 1, 0.4], [6, 7, 3, 0.75], [10, 12, 2, 0.7], [14, 'n', 2, 0.7]], B1: Fig = [[0, 0, 5, 0.95], [7, 0, 1, 0.45], [8, 7, 3, 0.8], [14, 'N', 2, 0.7]], B2: Fig = [[0, 0, 2, 0.95], [3, 12, 2, 0.6], [6, 0, 2, 0.8], [8, 7, 2, 0.7], [11, 0, 2, 0.6], [14, 'n', 2, 0.75]];
  const groove = (b: Ctx, k: number) => {
    w.alt(b, 'kick', k ? '9..5...4..8.....' : '9......4..7.....', k ? '9......5..8..4..' : '9..4......8...5.', '9.....5...6.....');
    w.alt(b, 'snare', '....9.......9...', '....9..2.2..9..2', '....9..3.4.68.69');
    w.d(b, 'hat', b.i % 4 === 3 ? '7.5.7.5.7.5.7...' : k ? '7.537.5.7.537.5.' : '7.5.7.5.7.5.7.53'); if (b.i % 4 === 3) w.d(b, 'hatOpen', '..............6.');
    w.d(b, 'tamb', '..4...4...4...4.', { h: true }); w.d(b, 'claps', '....8.......8...', { h: true }); w.d(b, 'shaker', '6343634363436343', { h: true });
  };
  const comp = (b: Ctx, k = 0) => { if ((b.i + k) % 2 === 0) { w.ch(b, 'rhodes', 0, 6, 0.72); w.ch(b, 'rhodes', 7, 6, 0.5); } else { w.ch(b, 'rhodes', 0, 3, 0.66); w.ch(b, 'rhodes', 6, 2, 0.42); w.ch(b, 'rhodes', 10, 5, 0.6); } };
  const stabs = (b: Ctx) => { if (b.i % 2) w.ch(b, 'brass', 10, 1.6, 0.6, { h: true, tr: 12, roll: 0 }); w.ch(b, 'brass', b.i % 2 ? 13 : 6, 1.4, 0.55, { h: true, tr: 12, roll: 0 }); };
  const tune = '_:2 E5:2 G5:3 B5:1 A5:4 G5:4 | F#5:6 D5:2 E5:2 F#5:2 D5:4 | _:2 C5:2 E5:3 G5:1 E5:6 _:2 | D5:3 E5:1 D5:2 B4:6 _:4 | _:2 E5:2 G5:3 B5:1 D6:4 B5:4 | A5:6 F#5:2 A5:2 F#5:2 D5:4 | _:2 C5:2 E5:2 G5:2 B5:3 A5:3 G5:2 | F#5:3 E5:1 F#5:2 A5:6 _:4';
  const answer = '_:16 | _:10 A5:2 B5:2 D6:2 | _:16 | _:8 D6:2 B5:2 A5:2 F#5:2 | _:16 | _:10 F#5:2 A5:2 B5:2 | _:16 | _:8 C6:2 B5:2 A5:2 F#5:2';
  const lineB = '_:4 E5:2 G5:2 B5:4 A5:2 G5:2 | A5:3 F#5:3 E5:2 _:8 | _:4 D5:2 F#5:2 A5:4 B5:4 | G#5:4 B5:4 D6:4 _:4 | C6:3 B5:3 G5:2 E5:4 _:4 | _:4 F#5:2 A5:2 C6:3 B5:3 A5:2 | B5:6 A5:2 F#5:4 D5:4 | _:8 B5:2 D6:2 F6:2 D6:2';
  const lineC = 'E5:3 G5:3 A5:2 B5:4 _:4 | _:4 C6:2 B5:2 A5:2 F#5:2 E5:4 | D5:3 F#5:3 A5:2 F#5:6 _:2 | _:4 G5:2 G#5:2 B5:4 G#5:4 | A5:3 G5:3 E5:2 G5:4 _:4 | F#5:4 E5:4 C5:4 _:4 | _:2 B4:2 D5:2 F#5:2 A5:4 G5:4 | G#5:6 _:2 D5:2 E5:2 G5:2 B5:2';
  for (let p = 0; p < 2; p++) {
    w.pass = p; const lead: InstId = p ? 'vibes' : 'flugel', second: InstId = p ? 'flugel' : 'vibes';
    if (!p) { w.section('intro', [C9, Cm, G9h, E7], 1, (b) => { w.ch(b, 'rhodes', 0, 14, 0.6, { roll: 26 }); if (b.i > 1) w.bass(b, 'upright', [[0, 0, 12, 0.7]]); if (b.last) { w.d(b, 'snare', '..........4.6.79'); w.d(b, 'hat', '7.5.7.5.7.5.7...'); } else if (b.i > 0) w.d(b, 'snap', '....6.......6...'); }); w.mel(0, 'vibes', '_:8 G5:2 B5:2 D6:4 | _:4 Eb6:4 D6:4 A5:4 | _:4 B5:2 A5:2 F#5:8 | _:16', 0.6); w.loopFrom = 4; }
    let at = w.bars.length;
    w.section('verse', VERSE, 2, (b) => { groove(b, 0); comp(b); w.bass(b, 'upright', b.i % 2 ? B1 : B0); });
    w.mel(at, second, p ? lineC : '_:16 | _:16 | _:8 D6:2 B5:2 A5:2 F#5:2 | _:6 B5:2 G5:2 G#5:2 B5:2 D6:2 | _:16 | _:8 E5:2 F#5:2 A5:2 B5:2 | _:16 | _:4 D6:2 B5:2 G#5:4 _:4', 0.55);
    for (let k = 0; k < 2; k++) {
      at = w.bars.length;
      w.section('hook', HOOK, 1, (b) => { groove(b, 1); w.ch(b, 'rhodes', 0, 7, 0.62); w.ch(b, 'rhodes', b.i % 2 ? 10 : 7, 5, 0.46); if (b.i % 2 === 0) w.ch(b, 'pad', 0, 30, 0.5, { tr: 0, notes: b.c.v.slice(1) }); w.d(b, 'snap', '....7.......7...'); w.bass(b, 'upright', B2); stabs(b); if (b.i === 0) w.d(b, 'crash', '6...............'); });
      w.mel(at, lead, tune, 0.8); w.mel(at, second, answer, 0.5); if (k) w.mel(at, lead, tune, 0.42, { dia: -2 });
      if (!k) { at = w.bars.length; w.section('verse2', VERSE, 2, (b) => { groove(b, b.i > 3 ? 1 : 0); comp(b, 1); w.bass(b, 'upright', b.i % 4 === 3 ? B2 : b.i % 2 ? B0 : B1); if (b.i % 2) w.d(b, 'rimshot', '......4...4.....'); }); w.mel(at, 'vibes', p ? '_:16 | _:4 C6:2 A5:2 F#5:4 _:4 | _:16 | _:8 G#5:2 B5:2 D6:4 | _:16 | _:4 F#5:2 A5:2 B5:4 _:4 | D6:3 B5:3 A5:2 F#5:4 _:4 | _:16' : lineB, 0.62); }
    }
    at = w.bars.length;
    w.section('break', [C9, Cm, G69, E7, C9, Cm, G69, D13], 1, (b) => {
      w.ch(b, 'rhodes', 0, 14, 0.62, { roll: 22 }); w.ch(b, 'pad', 0, 15.5, 0.45, { notes: b.c.v.slice(1) }); w.bass(b, 'upright', b.i < 4 ? [[0, 0, 10, 0.8], [12, 7, 3, 0.5]] : B1);
      w.d(b, 'snap', '....7.......7...'); if (b.i > 3) { w.d(b, 'shaker', '6343634363436343'); w.d(b, 'kick', '9.......7.......'); } if (b.last) w.d(b, 'snare', '........4.5.6789'); w.d(b, 'claps', '....7.......7...', { h: true });
    });
    w.mel(at, p ? 'flugel' : 'vibes', 'G5:4 E5:2 G5:2 B5:8 | A5:4 G5:2 Eb5:2 D5:8 | B4:2 D5:2 E5:2 A5:2 B5:8 | G#5:4 F5:4 D5:8 | E5:2 G5:2 B5:2 D6:2 E6:8 | Eb6:4 D6:2 A5:2 G5:8 | A5:4 B5:2 D6:2 E6:4 D6:4 | C6:4 A5:4 F#5:4 _:4', 0.62);
    at = w.bars.length;
    w.section('hook3', HOOK, 1, (b) => { groove(b, 1); w.ch(b, 'rhodes', 0, 7, 0.62); w.ch(b, 'rhodes', 7, 5, 0.46); if (b.i % 2 === 0) w.ch(b, 'pad', 0, 30, 0.5, { notes: b.c.v.slice(1) }); w.d(b, 'tamb', '..5...5...5...5.'); w.bass(b, 'upright', b.i % 2 ? B2 : B0); stabs(b); if (b.i === 0) w.d(b, 'crash', '7...............'); });
    w.mel(at, 'flugel', tune, 0.78); w.mel(at, 'vibes', tune, 0.4, { tr: p ? 12 : 0 }); w.mel(at, 'flugel', tune, 0.4, { dia: p ? -2 : -5 });
    w.section('turn', VERSE, 1, (b) => { w.alt(b, 'kick', '9......4..7.....', '9..4......8.....', '9...............'); w.d(b, 'rimshot', '....8.......8...'); w.d(b, 'hat', '7.5.7.5.7.5.7.5.'); comp(b); w.bass(b, 'upright', B1); w.arp(b, 'vibes', b.i % 2 ? '....2.3...1.....' : '..1...2...3.....', 3, 0.4, { tr: 12 }); if (b.last) w.d(b, 'snare', '........5.6.7.89'); });
  }
  return w.done({
    kick: { g: -1, grp: 'drums' }, snare: { g: -2.5, grp: 'drums', rev: 0.1 }, hat: { g: 5, grp: 'drums', pan: 0.22 }, hatOpen: { g: 1, grp: 'drums', pan: 0.22 }, rimshot: { g: -4, grp: 'drums', pan: -0.25, rev: 0.2 }, snap: { g: -2, grp: 'perc', pan: -0.2, rev: 0.3 }, tamb: { g: 3, grp: 'perc', pan: 0.4 }, shaker: { g: 4, grp: 'perc', pan: -0.4 }, claps: { g: -4, grp: 'perc', rev: 0.25 }, crash: { g: -6, grp: 'drums', rev: 0.2 },
    upright: { g: 1, grp: 'bass' }, rhodes: { g: -0.5, grp: 'keys', rev: 0.16, trem: 0.35, chorus: 0.4 }, pad: { g: -8, grp: 'keys', rev: 0.3 }, vibes: { g: 0.5, grp: 'lead', pan: 0.25, rev: 0.3, dly: 0.2 }, flugel: { g: 0.5, grp: 'lead', pan: -0.08, rev: 0.26, dly: 0.16 }, brass: { g: -4.5, grp: 'keys', pan: -0.3, rev: 0.25 }, vinyl: { g: 0, grp: 'perc' },
  }, 6, 'vinyl');
}

// ============ LAGOS: "Mainland Bounce", D major, 104 bpm afrobeats ============
function lagos(): Song {
  const w = new Writer('lagos', 104, 0.09, 2);
  const G: Chord = { n: 'Gmaj7', b: 43, v: [66, 71, 74, 79] }, A: Chord = { n: 'A6', b: 45, v: [66, 69, 73, 76] }, Fsm: Chord = { n: 'F#m7', b: 42, v: [66, 69, 73, 76] }, Bm: Chord = { n: 'Bm7', b: 47, v: [66, 69, 74, 78] }, D: Chord = { n: 'D', b: 38, v: [66, 69, 74, 78] }, AC: Chord = { n: 'A/C#', b: 49, v: [64, 69, 73, 76], f: 8 }, Em: Chord = { n: 'Em7', b: 40, v: [67, 71, 74, 76] }, G2: Chord = { n: 'G', b: 43, v: [67, 71, 74, 79] }, A2: Chord = { n: 'A', b: 45, v: [64, 69, 73, 76] };
  const VERSE = [G, A, Fsm, Bm], HOOK = [D, AC, Bm, G2, D, AC, G2, A2];
  const L0: Fig = [[0, 0, 3, 0.95], [3, 0, 2, 0.6], [6, 7, 2, 0.8], [10, 0, 2, 0.85], [12, 12, 2, 0.6], [14, 7, 2, 0.7]], L1: Fig = [[0, 0, 3, 0.95], [3, 7, 2, 0.7], [6, 0, 3, 0.8], [10, 0, 1, 0.75], [11, 0, 2, 0.6], [14, 7, 2, 0.75]], L2: Fig = [[0, 0, 4, 1], [6, 0, 2, 0.8], [7, 12, 2, 0.7], [10, 7, 2, 0.85], [14, 0, 1, 0.7], [15, 7, 1, 0.6]];
  const talk = (b: Ctx, k: number) => { const q: [InstId, number, number, number][] = k === 0 ? [['talkDown', 8, 57, 0.8], ['talkFlat', 10, 54, 0.55], ['talkFlat', 11, 54, 0.6], ['talkUp', 12, 50, 0.85], ['talkDown', 14, 57, 0.75]] : k === 1 ? [['talkUp', 6, 50, 0.8], ['talkDown', 9, 57, 0.7], ['talkFlat', 11, 52, 0.5], ['talkFlat', 12, 52, 0.65], ['talkUp', 14, 54, 0.8]] : [['talkFlat', 0, 50, 0.8], ['talkFlat', 1, 50, 0.5], ['talkUp', 3, 50, 0.8], ['talkDown', 6, 57, 0.8], ['talkFlat', 8, 54, 0.7], ['talkFlat', 10, 52, 0.6], ['talkDown', 12, 57, 0.85], ['talkUp', 14, 50, 0.7]]; for (const [i, s, m, v] of q) w.put(b.bar, i, s, 2, m, v); };
  const perc = (b: Ctx, hook: boolean) => {
    if (hook) { w.alt(b, 'kickAfro', '9...6...8...6...', '9...6...8...6.4.', '9...6...8.......'); w.d(b, 'snareAfro', '....6.......8...'); w.d(b, 'agogoHi', '7..5......6.....'); w.d(b, 'agogoLo', '......6.....6.4.'); }
    else w.alt(b, 'kickAfro', '9......5..8.....', '9.....4...8...4.', '9......5........');
    w.d(b, 'rimshot', '...8..6...7.8...'); w.d(b, 'shekere', b.i % 2 ? '5343534353435364' : '5343534353435343'); w.d(b, 'shekereHit', '..6...6...6...6.');
    w.alt(b, 'congaSlap', '....6.......4...', '....6....3..5...'); w.alt(b, 'congaHi', '.......5......66', '.......5.4....6.', '..5.5.5..6.6.66.'); w.alt(b, 'congaLo', '..........6.....', '..4.......6..5..', '.......6....6..7');
    w.d(b, 'claps', '....7.......8...', { h: true }); w.d(b, 'hat', '..7...7...7...7.', { h: true }); w.d(b, 'shaker', '7454745474547454', { h: true }); if (b.i % 4 === 3) talk(b, b.last ? 2 : (b.i >> 2) % 2);
  };
  const gtr = (b: Ctx, k: number) => { w.arp(b, 'guitar', ['2.1.3..2.1.0.2.1', '3..2.1.3..2.1.2.', '0.2.1.3.2..1.2.3'][(b.i + k) % 3], 1.8, 0.62, { pan: -1 }); for (const s of b.i % 2 ? [2, 6, 10, 13] : [2, 6, 11, 14]) for (const m of [b.c.v[1], b.c.v[2]]) w.put(b.bar, 'balafon', s, 1, m, 0.42); };
  const stabs = (b: Ctx) => { if (b.i % 2) { w.ch(b, 'brass', 10, 1.3, 0.62, { h: true, roll: 0 }); w.ch(b, 'brass', 13, 2.2, 0.7, { h: true, roll: 0 }); } else w.ch(b, 'brass', 0, 1.5, 0.6, { h: true, roll: 0 }); };
  const tune = 'F#5:3 A5:3 F#5:2 E5:2 D5:2 E5:2 F#5:2 | E5:3 C#5:3 A4:2 _:2 B4:2 C#5:2 E5:2 | D5:3 F#5:3 B5:2 A5:2 F#5:2 D5:2 F#5:2 | G5:3 F#5:1 E5:2 D5:4 B4:2 D5:4 | F#5:3 A5:3 D6:2 C#6:2 A5:2 F#5:2 A5:2 | C#6:3 B5:3 A5:2 E5:4 _:2 A5:2 | B5:3 A5:1 G5:2 B5:4 A5:2 G5:4 | A5:3 E5:3 C#5:2 E5:4 _:4';
  const call = 'B5:2 _:1 A5:2 _:1 F#5:2 D5:4 _:4 | _:8 C#6:2 B5:2 A5:2 E5:2 | A5:3 F#5:3 E5:2 C#5:4 _:4 | _:6 F#5:2 A5:2 B5:2 D6:4 | B5:2 _:1 A5:2 _:1 F#5:2 G5:4 _:4 | _:8 E6:2 C#6:2 B5:2 A5:2 | C#6:3 A5:3 F#5:2 E5:4 _:4 | _:4 D6:2 B5:2 A5:2 F#5:2 D5:4';
  const call2 = '_:4 D5:2 F#5:2 G5:3 B5:3 A5:2 | E5:4 _:4 F#5:2 A5:2 E5:4 | _:4 C#5:2 E5:2 F#5:3 A5:3 E5:2 | D5:4 _:4 B4:2 D5:2 F#5:4 | _:4 D5:2 F#5:2 B5:3 A5:3 G5:2 | A5:4 _:4 C#6:2 A5:2 F#5:4 | E5:3 F#5:3 A5:2 C#6:4 _:4 | B5:3 A5:3 F#5:2 D5:4 _:4';
  for (let p = 0; p < 2; p++) {
    w.pass = p; const lead: InstId = p ? 'balafon' : 'flute';
    if (!p) { w.section('intro', [G, A, Fsm, Bm], 1, (b) => { w.arp(b, 'guitar', '2.1.3..2.1.0.2.1', 1.8, 0.62); w.d(b, 'shekere', '5343534353435343'); if (b.i > 0) w.d(b, 'rimshot', '...7..6...7.8...'); if (b.i > 1) w.d(b, 'congaHi', '.......5......66'); if (b.last) talk(b, 2); }); w.loopFrom = 4; }
    let at = w.bars.length;
    w.section('verse', VERSE, 2, (b) => { perc(b, false); gtr(b, p); w.bass(b, 'log', b.i % 2 ? L1 : L0, { base: 38 }); w.bass(b, 'sub', [[0, 0, 6, 0.8], [10, 0, 5, 0.65]], { base: 31 }); if (b.i === 0) w.d(b, 'crash', '5...............'); });
    w.mel(at, p ? 'flute' : 'balafon', p ? call2 : call, 0.66);
    for (let k = 0; k < 2; k++) {
      at = w.bars.length;
      w.section('hook', HOOK, 1, (b) => { perc(b, true); gtr(b, k + 1); w.bass(b, 'log', b.i % 2 ? L0 : L2, { base: 38 }); w.bass(b, 'sub', [[0, 0, 6, 0.8], [6, 0, 4, 0.6], [10, 7, 4, 0.6]], { base: 31 }); stabs(b); if (b.i === 0) w.d(b, 'crash', '6...............'); });
      w.mel(at, lead, tune, 0.8); w.mel(at, 'guitar', tune, 0.6, { dia: -2 }); if (k) w.mel(at, p ? 'flute' : 'balafon', tune, 0.5, { tr: p ? 0 : 12 });
      if (!k) { at = w.bars.length; w.section('verse2', VERSE, 2, (b) => { perc(b, false); gtr(b, 2 - p); w.bass(b, 'log', b.i % 4 === 3 ? L2 : b.i % 2 ? L0 : L1, { base: 38 }); w.bass(b, 'sub', [[0, 0, 5, 0.8], [6, 0, 3, 0.6], [10, 0, 5, 0.65]], { base: 31 }); }); w.mel(at, p ? 'guitar' : 'flute', p ? call : call2, 0.66); }
    }
    at = w.bars.length;
    w.section('break', [Em, Fsm, G, A2, Em, Fsm, G, A2], 1, (b) => {
      w.d(b, 'shekere', '5343534353435343'); w.d(b, 'rimshot', '...8..6...7.8...'); w.d(b, 'handclap' as InstId, ''); w.d(b, 'agogoHi', '6..5......5.....'); w.d(b, 'claps', '....7.......7...', { h: b.i < 4 });
      w.alt(b, 'congaHi', '.......5......66', '..5....5.4....6.', '5.5.5.6.6.6.7777'); w.alt(b, 'congaLo', '....5.....6.....', '5...5.....6..5..', '.5.5...6...6....'); if (b.i % 2) talk(b, (b.i >> 1) % 3);
      w.arp(b, 'guitar', b.i % 2 ? '3.2.1.2.3.2.1.0.' : '0.1.2.3.2.1.2.3.', 1.8, 0.6); if (b.i > 3) { w.d(b, 'kickAfro', b.last ? '9...8...8.8.9999' : '9...7...8...7...'); w.bass(b, 'sub', [[0, 0, 13, 0.75]], { base: 31 }); }
    });
    w.mel(at, p ? 'balafon' : 'guitar', 'G5:4 B5:4 E5:6 _:2 | A5:4 F#5:4 E5:4 C#5:4 | D5:2 G5:2 B5:2 D6:2 B5:6 _:2 | C#6:4 A5:4 E5:8 | G5:2 B5:2 E6:4 D6:2 B5:2 G5:4 | A5:2 C#6:2 E6:4 C#6:2 A5:2 F#5:4 | B5:2 D6:2 F#6:4 D6:4 B5:4 | C#6:3 E6:3 C#6:2 A5:4 _:4', 0.62);
    at = w.bars.length;
    w.section('hook3', HOOK, 1, (b) => { perc(b, true); gtr(b, 0); w.bass(b, 'log', b.i % 2 ? L1 : L2, { base: 38 }); w.bass(b, 'sub', [[0, 0, 6, 0.8], [6, 0, 4, 0.6], [10, 7, 4, 0.6]], { base: 31 }); stabs(b); if (b.i % 4 === 0) w.d(b, 'crash', '6...............'); });
    w.mel(at, 'flute', tune, 0.78); w.mel(at, 'balafon', tune, 0.5, { tr: p ? 12 : 0 }); w.mel(at, 'guitar', tune, 0.55, { dia: p ? 2 : -2 });
    w.section('turn', VERSE, 1, (b) => { perc(b, false); gtr(b, 1); w.bass(b, 'log', b.i % 2 ? L0 : L1, { base: 38 }); w.bass(b, 'sub', [[0, 0, 8, 0.7]], { base: 31 }); });
  }
  return w.done({
    kickAfro: { g: -1, grp: 'drums' }, snareAfro: { g: -3, grp: 'drums', rev: 0.15 }, rimshot: { g: -3.5, grp: 'drums', pan: 0.15, rev: 0.16 }, shekere: { g: 5, grp: 'perc', pan: 0.35 }, shekereHit: { g: 2, grp: 'perc', pan: 0.35, rev: 0.1 }, congaHi: { g: 1, grp: 'perc', pan: -0.4, rev: 0.12 }, congaLo: { g: 1, grp: 'perc', pan: -0.25, rev: 0.12 }, congaSlap: { g: 0, grp: 'perc', pan: -0.4, rev: 0.12 }, agogoHi: { g: 2.5, grp: 'perc', pan: 0.55, rev: 0.12 }, agogoLo: { g: 2.5, grp: 'perc', pan: 0.55, rev: 0.12 },
    talkDown: { g: -2.5, grp: 'perc', pan: -0.12, rev: 0.16 }, talkUp: { g: -2.5, grp: 'perc', pan: -0.12, rev: 0.16 }, talkFlat: { g: -2.5, grp: 'perc', pan: -0.12, rev: 0.16 }, claps: { g: -4, grp: 'perc', rev: 0.2 }, hat: { g: 4, grp: 'perc', pan: 0.2 }, shaker: { g: 4, grp: 'perc', pan: -0.5 }, crash: { g: -6, grp: 'drums', rev: 0.2 },
    log: { g: -2, grp: 'bass' }, sub: { g: -3.5, grp: 'bass' }, guitar: { g: 2, grp: 'keys', pan: -0.35, rev: 0.16, dly: 0.16, chorus: 0.3 }, balafon: { g: 1.5, grp: 'keys', pan: 0.3, rev: 0.16 }, flute: { g: 0, grp: 'lead', rev: 0.24, dly: 0.16 }, brass: { g: -4, grp: 'keys', pan: 0.15, rev: 0.2 },
  }, 3);
}

// ============ ROOFTOP: "Skyline Bounce", E minor / G major, 140 bpm half time ============
function rooftop(): Song {
  const w = new Writer('rooftop', 140, 0, 7);
  const Em: Chord = { n: 'Em9', b: 28, v: [55, 59, 62, 66] }, C: Chord = { n: 'Cmaj7', b: 36, v: [55, 59, 64, 67] }, D: Chord = { n: 'D6', b: 38, v: [57, 59, 62, 66] }, G: Chord = { n: 'G', b: 31, v: [55, 59, 62, 67] }, Am: Chord = { n: 'Am9', b: 33, v: [55, 59, 60, 64] }, Bm: Chord = { n: 'Bm7', b: 35, v: [57, 59, 62, 66] };
  const VERSE = [Em, Em, C, D], HOOK = [C, D, Em, G, C, D, Em, D];
  // 808 figures: [step, interval, length, velocity, slide to]
  type S8 = [number, number, number, number, number?]; const V: S8[][] = [[[0, 0, 5, 1], [6, 0, 2, 0.7], [10, 0, 6, 0.9, 12]], [[0, 0, 3, 1], [3, 0, 3, 0.75], [7, 12, 3, 0.8, 0], [13, 0, 3, 0.8]], [[0, 0, 6, 1], [10, 0, 3, 0.85], [13, 7, 3, 0.75, 0]], [[0, 0, 4, 1], [4, 0, 2, 0.6], [6, 0, 4, 0.85], [11, 0, 5, 0.85, 7]]];
  const boom = (b: Ctx, fig: S8[]) => { for (const [s, iv, d, v, to] of fig) { w.put(b.bar, 'b808', s, d, b.c.b + iv - (b.c.b + Math.max(iv, 0) > 44 ? 12 : 0), v, to === undefined ? {} : { to: b.c.b + to - (b.c.b + Math.max(iv, 0) > 44 ? 12 : 0) }); if (iv === 0 || s === 0) w.put(b.bar, 'kickTrap', s, 1, 0, v); } };
  const roll = (b: Ctx, from: number, n: number, gap: number, v0: number, v1: number) => { for (let k = 0; k < n; k++) w.put(b.bar, 'hat', from + k * gap, 0.5, 0, v0 + (v1 - v0) * k / (n - 1)); };
  const drill = (b: Ctx) => {
    w.d(b, 'hat', b.i % 2 ? '7..6..7.6..6....' : '7..6..7.6..6..6.'); if (b.i % 2) roll(b, 13, 5, 2 / 3, 0.35, 0.8);
    w.alt(b, 'snareTrap', '........9.......', '............9...', '......6...7.9.99'); w.alt(b, 'percTrap', '...6......5.....', '......5..6....5.'); w.d(b, 'clapTrap', b.i % 2 ? '............7...' : '........7.......');
    w.d(b, 'hatOpen', '..6...6...6...6.', { h: true }); w.d(b, 'claps', b.i % 2 ? '............9...' : '........9.......', { h: true }); w.d(b, 'shaker', '6464646464646464', { h: true });
  };
  const trap = (b: Ctx) => {
    w.d(b, 'hat', b.i % 4 === 1 ? '7.5.7.  7.5.7.5.' : b.i % 4 === 3 ? '7.5.7.5.7.5.    ' : '7.5.7.5.7.5.7.55'); if (b.i % 4 === 1) roll(b, 6, 4, 0.5, 0.35, 0.75); if (b.i % 4 === 3) { roll(b, 12, 4, 0.5, 0.35, 0.7); roll(b, 14, 3, 2 / 3, 0.5, 0.85); }
    w.d(b, 'clapTrap', '........9.......'); w.d(b, 'snareTrap', b.last ? '........9..68.99' : '........7.......'); w.d(b, 'snap', '....5.......5...'); w.alt(b, 'percTrap', '..........5..5..', '...5..5.........');
    w.d(b, 'hatOpen', '..7...7...7...7.', { h: true }); w.d(b, 'claps', '........9.....5.', { h: true }); w.d(b, 'shaker', '7474747474747474', { h: true });
  };
  const stabs = (b: Ctx) => { w.ch(b, 'brass', 0, 2.5, 0.65, { h: true, roll: 0 }); if (b.i % 2) { w.ch(b, 'brass', 11, 1.4, 0.55, { h: true, roll: 0 }); w.ch(b, 'brass', 14, 1.6, 0.6, { h: true, roll: 0 }); } };
  const motif = 'B5:4 G5:2 E5:4 F#5:2 G5:4 | D6:4 B5:2 F#5:4 A5:2 B5:4 | E6:4 B5:2 G5:4 E5:2 G5:4 | F#5:4 A5:2 D6:4 B5:2 A5:4', motif2 = 'E5:2 G5:2 B5:2 D6:4 B5:2 G5:4 | F#5:2 G5:2 B5:2 E6:4 D6:2 B5:4 | G5:2 B5:2 E6:2 G6:4 E6:2 B5:4 | A5:2 B5:2 D6:2 F#6:4 D6:2 A5:4';
  const tune = 'E6:6 D6:2 B5:4 G5:4 | A5:6 B5:2 D6:8 | _:4 B5:2 D6:2 E6:4 D6:4 | B5:8 A5:4 G5:4 | E6:6 D6:2 B5:4 E6:4 | F#6:6 E6:2 D6:4 A5:4 | B5:3 D6:3 E6:6 D6:4 | D6:4 B5:4 A5:4 F#5:4';
  const chops = '_:4 G5:1 B5:1 _:2 E6:2 _:2 D6:2 _:2 | _:4 F#5:1 A5:1 _:2 D6:2 _:2 B5:2 _:2 | _:4 G5:1 B5:1 _:2 D6:2 _:2 F#6:2 _:2 | _:4 D6:1 B5:1 _:2 G5:2 _:2 D6:2 _:2';
  const twice = (s: string) => `${s} | ${s}`;
  const pad = (b: Ctx, v = 0.6) => w.ch(b, 'pad', 0, 15.8, v, { roll: 0 });
  for (let p = 0; p < 2; p++) {
    w.pass = p; let at: number;
    if (!p) { w.section('intro', VERSE, 2, (b) => { pad(b); if (b.i > 3) { w.d(b, 'snap', '........7.......'); w.d(b, 'hat', '5..4..5.4..4..4.'); } if (b.last) { w.d(b, 'snareTrap', '........5.6.7889'); w.put(b.bar, 'b808', 12, 4, 28, 0.8, { to: 40 }); } }); w.mel(0, 'bell', twice(motif), 0.7); w.loopFrom = 8; }
    at = w.bars.length;
    w.section('verse', VERSE, 4, (b) => { drill(b); boom(b, V[(b.i + p) % 4]); if (b.i > 7) pad(b, 0.5); if (b.i % 8 === 0) w.d(b, 'crash', '6...............'); });
    w.mel(at, 'bell', twice(p ? motif2 : motif), 0.74); w.mel(at + 8, 'bell', twice(p ? motif : motif2), 0.74); w.mel(at + 8, 'flute', twice(chops), 0.45);
    for (let k = 0; k < 2; k++) {
      at = w.bars.length;
      w.section(k ? 'hook2' : 'hook', HOOK, 2, (b) => { trap(b); boom(b, V[(b.i * 3 + k) % 4]); pad(b); stabs(b); w.arp(b, 'bell', b.i % 2 ? '1...2...3...2...' : '0...1...2...3...', 3, 0.32, { tr: 12 }); if (b.i % 8 === 0) w.d(b, 'crash', '7...............'); });
      w.mel(at, p ? 'bell' : 'flute', tune, 0.82); w.mel(at + 8, 'flute', tune, 0.82); w.mel(at + 8, 'bell', tune, 0.6, { dia: k ? -2 : 0 });
      if (!k) {
        at = w.bars.length;
        w.section('break', [Am, Bm, C, D, Am, Bm, C, D], 1, (b) => { pad(b, 0.7); w.d(b, 'snap', '....5...8...5...'); w.d(b, 'claps', '........8.......', { h: b.i < 4 }); w.arp(b, 'bell', b.i % 2 ? '3.2.1.2.3.2.1.0.' : '0.1.2.3.2.1.2.3.', 2, 0.42, { tr: 12 }); if (b.i > 3) { w.put(b.bar, 'b808', 0, 14, b.c.b, 0.7); w.d(b, 'hat', '5.4.5.4.5.4.5.4.'); } if (b.i === 6) w.d(b, 'snareTrap', '5...5...5...5...'); if (b.last) w.d(b, 'snareTrap', '5.5.6.6.66777889'); });
        w.mel(at, p ? 'bell' : 'flute', 'C6:6 B5:2 G5:8 | A5:6 B5:2 F#5:8 | E5:2 G5:2 B5:2 E6:6 D6:4 | D6:6 B5:2 A5:8 | C6:4 E6:4 B5:8 | D6:4 F#6:4 D6:8 | E6:4 G6:4 E6:4 B5:4 | F#6:6 D6:2 A5:4 _:4', 0.66);
      }
    }
    w.section('turn', VERSE, 2, (b) => { drill(b); if (b.i < 6) boom(b, V[b.i % 4]); w.arp(b, 'bell', b.i % 2 ? '3...1.2...0.1...' : '0...2.1...3.2...', 3, 0.5, { tr: 12 }); });
  }
  return w.done({
    kickTrap: { g: -1.5, grp: 'drums' }, snareTrap: { g: -4.5, grp: 'drums', rev: 0.14 }, clapTrap: { g: -3, grp: 'drums', rev: 0.2 }, hat: { g: 4, grp: 'drums', pan: 0.15 }, hatOpen: { g: 0, grp: 'drums', pan: -0.2 }, percTrap: { g: 2, grp: 'perc', pan: -0.45, rev: 0.3, dly: 0.2 }, snap: { g: -1, grp: 'perc', pan: 0.3, rev: 0.35 }, claps: { g: -4, grp: 'perc', rev: 0.2 }, shaker: { g: 3, grp: 'perc', pan: 0.45 }, crash: { g: -5, grp: 'drums', rev: 0.25 },
    b808: { g: -2.5, grp: 'bass' }, pad: { g: -4, grp: 'keys', rev: 0.3 }, bell: { g: 1.5, grp: 'lead', pan: -0.15, rev: 0.34, dly: 0.26 }, flute: { g: -0.5, grp: 'lead', pan: 0.12, rev: 0.32, dly: 0.2 }, brass: { g: -4, grp: 'keys', rev: 0.22 },
  }, 6);
}

// ============ XMAS: "Snow on the Asphalt", F major, 94 bpm hip-hop ============
function xmas(): Song {
  const w = new Writer('xmas', 94, 0.14, 5, 0.006);
  const F: Chord = { n: 'Fmaj9', b: 29, v: [52, 57, 60, 67] }, D7: Chord = { n: 'D7b9', b: 38, v: [54, 57, 60, 63], s: [2, 3, 6, 7, 9, 0] }, Gm: Chord = { n: 'Gm9', b: 31, v: [53, 58, 62, 69] }, C13: Chord = { n: 'C13', b: 36, v: [52, 58, 62, 69] }, Bb: Chord = { n: 'Bbmaj7', b: 34, v: [50, 57, 62, 65] }, C7: Chord = { n: 'C7', b: 36, v: [52, 58, 60, 67] }, Am: Chord = { n: 'Am7', b: 33, v: [52, 55, 60, 67] }, Dm: Chord = { n: 'Dm9', b: 38, v: [53, 57, 60, 64] }, F9: Chord = { n: 'F9', b: 29, v: [51, 57, 60, 67], s: [5, 7, 9, 10, 0, 2, 3] };
  const Db: Chord = { n: 'Dbmaj9', b: 37, v: [53, 56, 60, 63], s: [1, 3, 5, 7, 8, 10, 0] }, Eb: Chord = { n: 'Eb6/9', b: 39, v: [55, 58, 60, 65], s: [3, 5, 7, 8, 10, 0, 2] };
  const VERSE = [F, D7, Gm, C13], HOOK = [Bb, C7, Am, Dm, Gm, C13, F, F9];
  const B0: Fig = [[0, 0, 4, 0.95], [6, 0, 2, 0.6], [8, 7, 3, 0.8], [14, 'n', 2, 0.7]], B1: Fig = [[0, 0, 3, 0.95], [3, 12, 2, 0.55], [6, 7, 2, 0.75], [10, 0, 3, 0.8], [14, 'N', 2, 0.65]], B2: Fig = [[0, 0, 3, 0.95], [4, 7, 2, 0.6], [6, 12, 2, 0.7], [8, 0, 3, 0.85], [11, 7, 2, 0.6], [14, 'n', 2, 0.75]];
  const groove = (b: Ctx, k: number) => {
    w.alt(b, 'kick', k ? '9..5..7...8.....' : '9.....6...7.....', k ? '9.....5...8..5..' : '9..5......8.....', '9.....6.........'); w.alt(b, 'snare', '....9.......9...', '....9..2....9.2.', '....9..4..5.7.88'); w.d(b, 'snap', '....6.......6...');
    w.d(b, 'sleigh', k ? '7.5.7.5.7.5.7.55' : '7.4.6.4.7.4.6.4.'); w.d(b, 'sleighHit', '....6.......6...'); w.d(b, 'hat', '6.4.6.4.6.4.6.43'); if (b.i % 4 === 3) w.d(b, 'hatOpen', '..............6.');
    w.d(b, 'claps', '....8.......8...', { h: true }); w.d(b, 'tamb', '..6...6...6...6.', { h: true }); w.d(b, 'shaker', '6353635363536353', { h: true });
  };
  const comp = (b: Ctx, k = 0) => { if ((b.i + k) % 2 === 0) { w.ch(b, 'rhodes', 0, 5, 0.66, { roll: 9 }); w.ch(b, 'rhodes', 10, 5, 0.5); } else { w.ch(b, 'rhodes', 2, 4, 0.55); w.ch(b, 'rhodes', 7, 7, 0.55); } };
  const horns = (b: Ctx, v = 0.55) => w.ch(b, 'brass', 0, b.i % 2 ? 9 : 13, v, { roll: 0 }), stabs = (b: Ctx) => { w.ch(b, 'brass', b.i % 2 ? 11 : 6, 1.4, 0.6, { h: true, roll: 0, tr: 12 }); if (b.i % 2) w.ch(b, 'brass', 13, 2, 0.66, { h: true, roll: 0, tr: 12 }); };
  const tune = '_:2 F5:2 A5:3 D6:1 C6:4 A5:4 | G5:3 Bb5:1 A5:2 G5:4 E5:2 _:4 | _:2 E5:2 G5:3 C6:1 A5:6 _:2 | F5:3 E5:1 F5:2 A5:4 C5:2 D5:4 | _:2 D5:2 F5:3 Bb5:1 A5:4 F5:4 | E5:3 G5:1 A5:2 E5:4 D5:2 C5:4 | C5:2 F5:2 G5:2 A5:6 G5:2 F5:2 | G5:4 Eb5:4 F5:6 _:2';
  const low = '_:16 | _:8 E4:2 G4:2 Bb4:4 | _:16 | _:8 A4:2 C5:2 D5:4 | _:16 | _:8 D4:2 E4:2 G4:4 | _:16 | _:8 C4:2 Eb4:2 A4:4';
  const twinkA = '_:4 C6:2 E6:2 G6:4 A6:4 | F#6:4 _:4 Eb6:2 C6:2 A5:4 | _:4 Bb5:2 D6:2 F6:4 A6:4 | G6:4 E6:4 _:8 | _:4 A5:2 C6:2 E6:4 G6:4 | F#6:2 G6:2 F#6:2 Eb6:2 C6:8 | _:4 D6:2 F6:2 Bb6:4 A6:4 | G6:3 A6:3 E6:2 C6:4 _:4', twinkB = 'A5:3 C6:3 E6:2 D6:4 _:4 | C6:3 Eb6:3 F#6:2 G6:4 _:4 | D6:3 F6:3 A6:2 G6:4 _:4 | E6:3 D6:3 Bb5:2 A5:4 _:4 | G5:3 A5:3 C6:2 E6:4 _:4 | F#6:4 Eb6:4 D6:4 _:4 | F6:3 D6:3 Bb5:2 D6:4 _:4 | E6:2 G6:2 A6:2 G6:2 E6:4 _:4';
  const verseHorn = 'C5:6 A4:2 G4:4 _:4 | F#4:3 A4:3 C5:2 D5:4 _:4 | D5:6 Bb4:2 A4:4 _:4 | G4:3 A4:3 E4:2 D4:4 _:4 | C5:6 E5:2 D5:4 _:4 | C5:3 A4:3 F#4:2 A4:4 _:4 | Bb4:6 D5:2 F5:4 _:4 | E5:3 D5:3 Bb4:2 G4:4 _:4';
  for (let p = 0; p < 2; p++) {
    w.pass = p; let at: number;
    if (!p) { w.section('intro', [F, D7, Gm, C13], 1, (b) => { w.ch(b, 'pad', 0, 15.8, 0.55, { roll: 0 }); w.d(b, 'sleigh', '7.4.6.4.7.4.6.4.'); if (b.i > 1) w.bass(b, 'upright', [[0, 0, 12, 0.7]]); if (b.last) w.d(b, 'snare', '........4.5.6.78'); }); w.mel(0, 'celesta', 'G5:2 A5:2 C6:2 E6:2 G6:8 | F#6:3 Eb6:3 C6:2 A5:8 | F5:2 Bb5:2 D6:2 F6:2 A6:8 | G6:3 E6:3 D6:2 Bb5:8', 0.66); w.loopFrom = 4; }
    at = w.bars.length;
    w.section('verse', VERSE, 2, (b) => { groove(b, 0); comp(b); w.bass(b, 'upright', b.i % 2 ? B1 : B0); });
    w.mel(at, p ? 'brass' : 'celesta', p ? verseHorn : twinkA, 0.62);
    for (let k = 0; k < 2; k++) {
      at = w.bars.length;
      w.section('hook', HOOK, 1, (b) => { groove(b, 1); w.ch(b, 'rhodes', 0, 6, 0.52); w.ch(b, 'rhodes', 10, 5, 0.42); horns(b, 0.5); stabs(b); w.bass(b, 'upright', b.i % 2 ? B1 : B2); if (b.i === 0) w.d(b, 'crash', '6...............'); });
      w.mel(at, 'celesta', tune, 0.86, { tr: p ? 12 : 0 }); if (k || p) w.mel(at, 'brass', tune, 0.6); w.mel(at, 'brass', low, 0.58);
      if (!k) { at = w.bars.length; w.section('verse2', VERSE, 2, (b) => { groove(b, b.i > 3 ? 1 : 0); comp(b, 1); w.bass(b, 'upright', b.i % 4 === 3 ? B2 : b.i % 2 ? B0 : B1); }); w.mel(at, 'celesta', p ? twinkA : twinkB, 0.62); }
    }
    at = w.bars.length;
    w.section('break', [Db, Eb, F, F, Db, Eb, F, C13], 1, (b) => { w.ch(b, 'pad', 0, 15.8, 0.6, { roll: 0 }); w.d(b, 'sleigh', '7.4.6.4.7.4.6.4.'); w.d(b, 'snap', '....7.......7...'); w.arp(b, 'celesta', b.i % 2 ? '3.2.1.0.1.2.3.4.' : '0.1.2.3.4.3.2.1.', 2, 0.5, { tr: 24 }); w.bass(b, 'upright', b.i < 4 ? [[0, 0, 12, 0.75]] : B0); w.d(b, 'claps', '....7.......7...', { h: true }); if (b.i > 3) w.d(b, 'kick', b.last ? '9...8...8.8.....' : '9.......8.......'); if (b.last) w.d(b, 'snare', '........5.6.7889'); });
    w.mel(at, 'brass', 'F4:6 Ab4:2 C5:8 | Bb4:6 G4:2 F4:8 | A4:4 C5:4 E5:8 | D5:4 C5:4 A4:8 | Ab4:4 C5:4 Eb5:8 | F5:6 Eb5:2 Bb4:8 | C5:4 A4:4 G4:8 | E4:4 G4:4 Bb4:4 _:4', 0.6);
    at = w.bars.length;
    w.section('hook3', HOOK, 1, (b) => { groove(b, 1); w.ch(b, 'rhodes', 0, 6, 0.5); horns(b, 0.5); stabs(b); w.ch(b, 'pad', 0, 15.8, 0.45, { roll: 0 }); w.bass(b, 'upright', B2); if (b.i % 4 === 0) w.d(b, 'crash', '6...............'); });
    w.mel(at, 'celesta', tune, 0.84, { tr: 12 }); w.mel(at, 'brass', tune, 0.64); w.mel(at, 'celesta', tune, 0.45, { dia: p ? 2 : 5 });
    w.section('turn', VERSE, 1, (b) => { w.alt(b, 'kick', '9.....6...7.....', '9..5......8.....', '9...............'); w.d(b, 'rimshot', '....8.......8...'); w.d(b, 'sleigh', '7.4.6.4.7.4.6.4.'); comp(b); w.bass(b, 'upright', B0); w.arp(b, 'celesta', b.i % 2 ? '....2.3...1.....' : '..1...2...3.....', 3, 0.45, { tr: 24 }); if (b.last) w.d(b, 'snare', '........5.6.7.89'); });
  }
  return w.done({
    kick: { g: -1, grp: 'drums' }, snare: { g: -3, grp: 'drums', rev: 0.14 }, rimshot: { g: -4, grp: 'drums', pan: -0.2, rev: 0.2 }, hat: { g: 3, grp: 'drums', pan: 0.2 }, hatOpen: { g: 0, grp: 'drums', pan: 0.2 }, snap: { g: -2, grp: 'perc', pan: -0.2, rev: 0.3 }, sleigh: { g: 3, grp: 'perc', pan: 0.1, rev: 0.14 }, sleighHit: { g: 0, grp: 'perc', pan: 0.1, rev: 0.2 }, claps: { g: -4, grp: 'perc', rev: 0.22 }, tamb: { g: 2, grp: 'perc', pan: -0.4 }, shaker: { g: 3, grp: 'perc', pan: 0.45 }, crash: { g: -6, grp: 'drums', rev: 0.25 },
    upright: { g: 0.5, grp: 'bass' }, rhodes: { g: -2.5, grp: 'keys', pan: -0.12, rev: 0.16, trem: 0.3 }, pad: { g: -6, grp: 'keys', rev: 0.3 }, celesta: { g: 1.5, grp: 'lead', pan: 0.14, rev: 0.32, dly: 0.16 }, brass: { g: -1.5, grp: 'keys', pan: -0.1, rev: 0.28 },
  }, 6);
}

export type TrackId = 'menu' | 'lagos' | 'rooftop' | 'xmas';
const MAKE: Record<TrackId, () => Song> = { menu, lagos, rooftop, xmas }, cache: Partial<Record<TrackId, Song>> = {};
export const song = (id: TrackId): Song => cache[id] ??= MAKE[id]();
export const TRACKS = Object.keys(MAKE) as TrackId[];
