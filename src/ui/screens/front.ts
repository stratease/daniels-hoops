// Title, main menu, house rules, court select.
import type { Mode } from '../../core/api';
import type { CourtId, HumanId } from '../../core/types';
import { DIFF_NAME, MODE_NAME, type App, type Hint, type Screen } from '../app';
import { arrows, badge, cash, controlStrip, header, logo, poster } from '../bits';
import { h, icon, setText } from '../dom';
import { hasBots, minSize, type Size } from '../flow';
import { List, type Item } from '../list';
import { SCORES } from '../store';
import { STAGES, tourDone, tourSetup } from '../tour';

export const NAV: Hint[] = [['updown', 'CHOOSE'], ['shoot', 'SELECT'], ['trick', 'BACK']];

export function title(app: App): Screen {
  app.host.showcase([]);
  let gone = false; const start = () => { if (gone) return; gone = true; app.sfx('start'); app.wipe(); app.go('menu'); };
  const any = (e: KeyboardEvent) => { if (!e.repeat && !/^(Shift|Control|Alt|Meta|F\d+|Tab|CapsLock)/.test(e.key)) start(); };
  // Next tick: the Escape that brought us here is still bubbling and would start the game again.
  const arm = window.setTimeout(() => window.addEventListener('keydown', any), 0);
  const el = h('div.scr.title', { onclick: start }, h('div.scrim.left'), h('div.fence'), logo('big'),
    h('div.press', null, h('span.ptxt', null, 'PRESS ANY BUTTON'), h('span.pkeys', null, app.glyph(0, 'shoot'), h('i', null, 'or'), app.glyph(1, 'shoot'))),
    h('div.tfoot', null, 'TWO PLAYERS', h('b', null, '/'), 'ONE KEYBOARD', h('b', null, '/'), 'TEN FAMILY MEMBERS', h('b', null, '/'), 'NO MERCY'));
  return { el, key: () => start(), leave: () => { clearTimeout(arm); window.removeEventListener('keydown', any); } };
}

interface Entry { label: string; line: string; go(app: App): void; mode?: Mode }
function begin(app: App, mode: Mode) {
  const f = app.flow; f.mode = mode; f.model = null; f.players = mode === 'versus' || mode === 'coop' ? 2 : mode === 'solo' ? 1 : app.last.players;
  f.size = mode === 'practice' ? 1 : Math.max(minSize(mode, f.players), app.last.size) as Size; app.go('options');
}
const ENTRIES: Entry[] = [
  { label: '2 PLAYERS', mode: 'versus', line: 'You against me. One keyboard, one ball, no excuses.', go: a => begin(a, 'versus') },
  { label: 'VS BOT', mode: 'solo', line: 'Nobody home? The family bots are always up for a game.', go: a => begin(a, 'solo') },
  { label: 'CO-OP VS BOTS', mode: 'coop', line: 'Both of you on the same side for once.', go: a => begin(a, 'coop') },
  { label: 'FAMILY TOUR', mode: 'tour', line: 'Five crews. One trophy. Bring a friend or go alone.', go: a => a.go('tour') },
  { label: 'PRACTICE', mode: 'practice', line: 'No clock, no shouting. Just you and the rim.', go: a => begin(a, 'practice') },
  { label: 'THE CLOSET', line: 'Turn your winnings into fresh fits and wild basketballs.', go: a => a.go('closet') },
  { label: 'HOW TO PLAY', line: 'Every key, every trick, and how to break ankles.', go: a => a.go('howto', { from: 'menu' }) },
  { label: 'SETTINGS', line: 'Sound, picture, bots and your own keys.', go: a => a.go('settings', { from: 'menu' }) },
];
let menuAt = 0;
export function menu(app: App, arg?: { at?: number }): Screen {
  app.host.showcase([]); app.input.setPlayers(2);
  if (arg?.at !== undefined) menuAt = arg.at;
  const cardT = h('div.mct'), cardL = h('div.mcl'), cardX = h('div.mcx');
  const show = (i: number) => {
    menuAt = i; const e = ENTRIES[i]; setText(cardT, e.label); setText(cardL, e.line); cardX.textContent = '';
    if (e.mode === 'versus') cardX.append(controlStrip(app, 0), controlStrip(app, 1));
    else if (e.mode === 'tour') cardX.append(h('div.pips', null, ...STAGES.map((s, k) => h('span.pip' + (k < app.profile.tour ? '.won' : k === app.profile.tour ? '.next' : ''), null, String(k + 1)))), h('span.mnote', null, tourDone(app.profile.tour) ? 'TROPHY WON' : `NEXT: ${STAGES[app.profile.tour].name}`));
    else if (e.label === 'THE CLOSET') cardX.append(h('span.mnote', null, 'IN YOUR POCKET'), cash(app.profile.cash, 'big'));
    else if (e.mode === 'solo' || e.mode === 'coop') cardX.append(h('span.mnote', null, 'BOT LEVEL'), h('span.mval', null, DIFF_NAME[app.settings.difficulty]));
  };
  const items = ENTRIES.map((e, i): Item => ({ el: h('div.mi' + (i === 0 ? '.first' : ''), { '--i': i }, h('span.mbrush'), h('span.mt', null, e.label), i === 0 && h('span.mvs', null, badge(0), badge(1))), focus: () => show(i), ok: () => { app.sfx('ok'); e.go(app); } }));
  const el = h('div.scr.menu', null, h('div.scrim.left'), h('div.fence'), logo('small'), h('div.mlist', null, ...items.map(i => i.el)), poster(4, 'mcard', cardT, cardL, cardX),
    h('div.wallet', null, cash(app.profile.cash), app.profile.games > 0 && h('span', null, `${app.profile.games} GAME${app.profile.games === 1 ? '' : 'S'} PLAYED`)));
  const list = new List(app, items, { start: menuAt, back: () => app.go('title') });
  return { el, key: k => { list.key(k); }, hints: [NAV, NAV] };
}

const SIZE_NAME = ['', '1 ON 1', '2 ON 2', '3 ON 3'];
export function options(app: App): Screen {
  const f = app.flow, s = app.settings; app.host.showcase([]);
  const big = h('div.obig'), sub = h('div.osub'), note = h('div.onote'), rows: Item[] = [], listEl = h('div.olist');
  const cycle = <T,>(vals: readonly T[], cur: T, d: number) => vals[(vals.indexOf(cur) + d + vals.length) % vals.length];
  const row = (label: string, value: () => string, set: (d: -1 | 1) => void) => {
    const v = h('span.oval', null, value()), [l, r] = arrows(), el = h('div.orow', { '--i': rows.length }, h('span.mbrush'), h('span.olab', null, label), h('span.opick', null, l, v, r));
    const side = (d: -1 | 1) => { set(d); setText(v, value()); app.sfx('move'); refresh(); };
    l.addEventListener('click', e => { e.stopPropagation(); side(-1); }); r.addEventListener('click', e => { e.stopPropagation(); side(1); });
    rows.push({ el, side, ok: next }); listEl.append(el);
  };
  const refresh = () => {
    const bots = hasBots(f.mode, f.size);
    setText(big, f.mode === 'practice' ? 'FREE SHOOTING' : SIZE_NAME[f.size]); setText(sub, f.mode === 'practice' ? (f.players === 2 ? 'BOTH OF YOU ON COURT' : 'ONE PLAYER') : `FIRST TO ${s.scoreTo}`);
    setText(note, f.mode === 'versus' ? (bots ? 'Each of you leads a team. Bots fill the rest.' : 'Just the two of you. No bots.') : f.mode === 'solo' ? 'You against the bots.' : f.mode === 'coop' ? 'You two against the bots.' : 'Miss as much as you like.');
    diffRow?.el.classList.toggle('gone', !bots);
  };
  function next() { app.sfx('ok'); app.saveSettings(); if (f.mode === 'practice') app.last.players = f.players; else app.last.size = f.size; app.saveLast(); f.difficulty = s.difficulty; f.model = null; app.go('select'); }
  if (f.mode === 'practice') row('PLAYERS', () => String(f.players), () => { f.players = f.players === 1 ? 2 : 1; });
  else {
    const sizes: Size[] = f.mode === 'coop' ? [2, 3] : [1, 2, 3];
    row('TEAM SIZE', () => SIZE_NAME[f.size], d => { f.size = cycle(sizes, f.size, d); });
    row('PLAY TO', () => String(s.scoreTo), d => { s.scoreTo = cycle(SCORES as readonly number[], s.scoreTo, d); });
    row('SHOT CLOCK', () => (s.shotClock ? '24 SECONDS' : 'OFF'), () => { s.shotClock = !s.shotClock; });
    row('BOT LEVEL', () => DIFF_NAME[s.difficulty], d => { s.difficulty = cycle(['rookie', 'baller', 'legend'] as const, s.difficulty, d); });
  }
  const diffRow = f.mode === 'practice' ? null : rows[3];
  const go = h('div.ogo', { '--i': rows.length }, h('span.mbrush'), h('span', null, 'PICK YOUR PLAYERS')); listEl.append(go); rows.push({ el: go, ok: next });
  const el = h('div.scr.options', null, h('div.scrim.left'), h('div.fence'), header('HOUSE RULES', MODE_NAME[f.mode]), listEl, poster(9, 'ocard', h('div.ovs', null, badge(0), h('i', null, f.mode === 'versus' ? 'VS' : f.mode === 'coop' ? '+' : f.players === 1 ? 'SOLO' : '+'), f.mode === 'solo' ? null : badge(1)), big, sub, note));
  refresh();
  const list = new List(app, rows, { back: () => app.go('menu'), start: rows.length - 1 });
  return { el, key: k => {
    if (diffRow?.el.classList.contains('gone') && (k.act === 'up' || k.act === 'down')) { const to = list.i + (k.act === 'up' ? -1 : 1); if (rows[to] === diffRow) { list.set(to + (k.act === 'up' ? -1 : 1)); return; } }
    list.key(k);
  }, hints: [[['updown', 'CHOOSE'], ['sideways', 'CHANGE'], ['shoot', 'NEXT'], ['trick', 'BACK']], [['updown', 'CHOOSE'], ['sideways', 'CHANGE'], ['shoot', 'NEXT'], ['trick', 'BACK']]] };
}

export const COURTS: { id: CourtId; name: string; line: string }[] = [
  { id: 'lagos', name: 'LAGOS BLOCK', line: 'Hot concrete, loud neighbours, danfo horns on every dunk.' },
  { id: 'rooftop', name: 'THE ROOFTOP', line: 'Neon, skyline and a very long way to fetch the ball.' },
  { id: 'xmas', name: 'CHRISTMAS COURT', line: 'Lights up, jollof on. Loser washes the plates.' },
];
export const courtName = (id: CourtId) => COURTS.find(c => c.id === id)!.name;
// Three little screen prints
const ART: Record<string, string> = {
  lagos: '<rect width="120" height="70" fill="#ff8a2b"/><circle cx="84" cy="30" r="17" fill="#ffd21f"/><path d="M0 44h18v-9h13v9h9V30h15v14h16v-7h12v7h16V34h21v36H0z" fill="#8d2a1c"/><path d="M8 55h34l5 7v6H8z" fill="#ffd21f"/><path d="M8 61h39v2.500H8z" fill="#15151a"/><path d="M104 70c0-16-1-26-4-36m0 0c-7-5-12-3-15 2 6-3 10-3 15-2zm0 0c1-8 7-10 12-8-5 1-9 4-12 8zm0 0c7-2 13 1 14 7-4-4-8-6-14-7z" fill="none" stroke="#15151a" stroke-width="2.600"/>',
  rooftop: '<rect width="120" height="70" fill="#2a1a5e"/><circle cx="28" cy="18" r="8" fill="#f5f0e6"/><path d="M0 70V38h12V26h14v18h8V14h13v30h9V30h16v14h7V10h12v32h8V28h13v42z" fill="#120b30"/><path d="M38 20h3v3h-3zm0 8h3v3h-3zm44-12h3v3h-3zm0 9h3v3h-3zm-64 9h3v3h-3zm42 3h3v3h-3zm42 0h3v3h-3z" fill="#ff4fa3"/><path d="M0 60h120v10H0z" fill="#1fb6ff"/>',
  xmas: '<rect width="120" height="70" fill="#0f3b34"/><path d="M60 8l13 18h-7l12 16h-8l14 18H36l14-18h-8l12-16h-7z" fill="#1f9d63"/><path d="M60 2l2 5 5 .400-4 3.200 1.300 5L60 13l-4.300 2.600 1.300-5-4-3.200 5-.400z" fill="#ffd21f"/><path d="M0 14c20 12 32 12 48 2M72 16c16 10 30 10 48-2" fill="none" stroke="#f5f0e6" stroke-width="1.200"/><g fill="#ff3b3b"><circle cx="14" cy="21" r="2.500"/><circle cx="38" cy="21" r="2.500"/><circle cx="84" cy="22" r="2.500"/><circle cx="106" cy="21" r="2.500"/><circle cx="52" cy="47" r="2.500"/><circle cx="66" cy="38" r="2.500"/></g><path d="M0 60h120v10H0z" fill="#d7263d"/>',
  random: '<rect width="120" height="70" fill="#1b1b22"/><path d="M0 0h40L18 70H0z" fill="#ff5a1f"/><path d="M120 0H82L60 70h60z" fill="#1fb6ff"/>',
};
export const courtArt = (id: string) => `<svg viewBox="0 0 120 70" preserveAspectRatio="xMidYMid slice">${ART[id]}</svg>`;

export function court(app: App): Screen {
  const f = app.flow, name = h('div.cname'), line = h('div.cline'); let busy = false, timer = 0;
  const all = [...COURTS, { id: 'random' as const, name: 'SURPRISE ME', line: 'Close your eyes and pick.' }];
  const items = all.map((c, i): Item => ({
    el: h('div.ccard', { '--i': i }, h('div.cimg', { html: courtArt(c.id) }), h('span.cc', null, c.name), c.id === 'random' && h('span.cq', null, '?')),
    focus: () => { setText(name, c.name); setText(line, c.line); clearTimeout(timer); if (c.id !== 'random') timer = window.setTimeout(() => app.host.court(c.id), 220); },
    ok: () => { if (busy) return; busy = true; clearTimeout(timer); f.court = c.id === 'random' ? COURTS[(Math.random() * 3) | 0].id : c.id; if (c.id !== 'random') { app.last.court = f.court; app.saveLast(); } play(app); },
  }));
  const el = h('div.scr.court', null, h('div.scrim.bottom'), header('PICK A COURT', MODE_NAME[f.mode]), h('div.cinfo', null, name, line), h('div.crow', null, ...items.map(i => i.el)));
  const list = new List(app, items, { row: true, start: COURTS.findIndex(c => c.id === app.last.court), back: () => app.go('select') });
  const hint: Hint[] = [['sideways', 'COURT'], ['shoot', 'PLAY'], ['trick', 'BACK']];
  return { el, key: k => { list.key(k); }, leave: () => clearTimeout(timer), hints: [hint, hint] };
}

/** Builds the setup from everything chosen so far and tips off. */
export function play(app: App) {
  const f = app.flow, m = f.model!, teams = m.teams();
  if (f.mode === 'tour') { void app.startMatch(tourSetup(f.stage, teams[0], f.players, app.profile.ball, app.settings.shotClock)); return; }
  const practice = f.mode === 'practice';
  void app.startMatch({ mode: f.mode, teams, court: f.court, difficulty: app.settings.difficulty, scoreTo: practice ? 99 : app.settings.scoreTo, shotClock: !practice && app.settings.shotClock, ball: app.profile.ball, players: f.players });
}
export type { HumanId };
export { icon };
