// How to play, settings, key rebinding, pause, first-match control card.
import type { PadButton } from '../../core/api';
import type { HumanId } from '../../core/types';
import { BUTTONS, defaultBindings, isBindable, keyLabel, rebind } from '../../input/bindings';
import { DIFF_NAME, type App, type Hint, type Screen, type ScreenName } from '../app';
import { arrows, badge, header } from '../bits';
import { h, setText, svg } from '../dom';
import { key as keycap, type GlyphId } from '../glyphs';
import { List, type Item } from '../list';

type From = { from: ScreenName; at?: number };
const leave = (app: App, a: From) => app.go(a.from, a.from === 'menu' ? { at: a.at } : { at: a.at });

// ---------- keyboard picture ----------
const ACT_NAME: Record<PadButton, string> = { up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT', shoot: 'SHOOT', pass: 'PASS', trick: 'TRICK', turbo: 'TURBO', start: 'PAUSE' };
type K = [code: string, w: number]; const run = (s: string, w = 1): K[] => s.split(' ').map(c => [c, w]);
const letters = (s: string) => run([...s].map(c => 'Key' + c).join(' '));
const ROWS: K[][] = [
  [['Escape', 1], ...run('Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal'), ['Backspace', 2]],
  [['Tab', 1.5], ...letters('QWERTYUIOP'), ...run('BracketLeft BracketRight'), ['Backslash', 1.5]],
  [['CapsLock', 1.8], ...letters('ASDFGHJKL'), ...run('Semicolon Quote'), ['Enter', 2.2]],
  [['ShiftLeft', 2.3], ...letters('ZXCVBNM'), ...run('Comma Period Slash'), ['ShiftRight', 2.7]],
  [['ControlLeft', 1.3], ['MetaLeft', 1.2], ['AltLeft', 1.2], ['Space', 6.3], ['AltRight', 1.2], ['ContextMenu', 1.2], ['ControlRight', 2.6]],
];
const PADK: [string, number, number, number, number][] = [['ArrowUp', 16.4, 3, 1, 1], ['ArrowLeft', 15.4, 4, 1, 1], ['ArrowDown', 16.4, 4, 1, 1], ['ArrowRight', 17.4, 4, 1, 1],
  ...([7, 8, 9, 4, 5, 6, 1, 2, 3] as const).map((n, i) => ['Numpad' + n, 18.8 + (i % 3), 1 + ((i / 3) | 0), 1, 1] as [string, number, number, number, number]), ['Numpad0', 18.8, 4, 2, 1], ['NumpadDecimal', 20.8, 4, 1, 1]];
export function keyboardPic(app: App): HTMLElement {
  const by = new Map<string, { p: HumanId; b: PadButton; alt: boolean }>(); app.input.bindings.forEach((b, p) => BUTTONS.forEach(k => b[k].forEach((c, i) => by.set(c, { p: p as HumanId, b: k, alt: i > 0 }))));
  const el = h('div.kb'), U = 21.8;
  const put = (code: string, x: number, y: number, w: number, hh: number) => {
    const o = by.get(code), cap = h('div.kk' + (o ? '.p' + o.p + (o.alt ? '.alt' : '') : ''), { style: `left:${(x / U) * 100}%;top:${(y / 5) * 100}%;width:${(w / U) * 100}%;height:${(hh / 5) * 100}%` });
    const face = h('i'); if (o) { const l = keyLabel(code), a = { '↑': 'M8 3 L14 12 H2Z', '↓': 'M8 13 L2 4 H14Z', '←': 'M3 8 L12 2 V14Z', '→': 'M13 8 L4 14 V2Z' }[l]; face.append(a ? svg(`<path d="${a}" fill="currentColor"/>`, '0 0 16 16', 'arr') : h('b', null, l), h('small', null, ACT_NAME[o.b])); } else if (/^(Key|Digit)/.test(code)) face.append(h('span.dim', null, keyLabel(code)));
    cap.append(face); el.append(cap);
  };
  ROWS.forEach((r, y) => { let x = 0; for (const [c, w] of r) { put(c, x, y, w, 1); x += w; } }); PADK.forEach(([c, x, y, w, q]) => put(c, x, y, w, q));
  return el;
}
const padPic = () => h('div.padpic', { html: `<svg viewBox="0 0 420 270"><path d="M112 40c-46 0-66 34-78 92-9 44-12 104 22 110 28 5 42-38 66-58h176c24 20 38 63 66 58 34-6 31-66 22-110-12-58-32-92-78-92-20 0-26 10-44 10H156c-18 0-24-10-44-10z" fill="#1d1d24" stroke="#f5f0e6" stroke-width="4"/>
<path d="M78 30c10-12 44-14 58-4l-4 12H74zM342 30c-10-12-44-14-58-4l4 12h58z" fill="#8d8a83"/><path d="M342 30c-10-12-44-14-58-4l4 12h58z" fill="#ffd21f"/>
<circle cx="112" cy="98" r="27" fill="#0b0b0e" stroke="#f5f0e6" stroke-width="3"/><circle cx="112" cy="98" r="15" fill="#f5f0e6"/><circle cx="262" cy="156" r="24" fill="#0b0b0e" stroke="#5a5850" stroke-width="3"/><path d="M148 142h16v-16h18v16h16v18h-16v16h-18v-16h-16z" fill="#f5f0e6"/>
<circle cx="312" cy="124" r="15" fill="#3fbf5b"/><circle cx="342" cy="96" r="15" fill="#e8433f"/><circle cx="282" cy="96" r="15" fill="#3d8bff"/><circle cx="312" cy="68" r="13" fill="#3a3a42"/><rect x="222" y="86" width="22" height="13" rx="6" fill="#f5f0e6"/>
<g font-family="Barlow Condensed" font-weight="900" font-style="italic" font-size="19" fill="#fff" text-anchor="middle"><text x="312" y="131">A</text><text x="342" y="103">B</text><text x="282" y="103">X</text></g></svg>` });

/** What each button does with and without the ball. Mirrors src/sim. */
const TABLE: [GlyphId, string, string, string][] = [
  ['shoot', 'SHOOT', 'Hold it. Let go when the bar reaches the bright zone. Next to the rim it is a layup.', 'Jump for the block or the rebound.'],
  ['pass', 'PASS', 'Pass to a teammate. With nobody to pass to it is a pump fake.', 'Swap to the teammate nearest the ball. Hold: hands up.'],
  ['trick', 'TRICK', 'Dribble move. The direction you hold picks which one.', 'Reach in for the steal.'],
  ['turbo', 'TURBO', 'Sprint. It empties the bar over your head, so let it refill.', 'Sprint to close the gap.'],
];
const COMBOS: [GlyphId[], string, string][] = [
  [['turbo', 'shoot'], 'DUNK', 'Run at the rim and press both.'],
  [['trick', 'trick'], 'ANKLES', 'Chain different tricks right in front of a defender.'],
  [['turbo', 'trick'], 'SHOWBOAT', 'Slow and risky, but it fills your hype fast.'],
  [['turbo', 'pass'], 'ALLEY-OOP', 'Lob it for a teammate, or off the board to yourself.'],
  [['turbo', 'trick'], 'SHOVE', 'Without the ball. Knocks the dribbler off balance.'],
  [['turbo', 'shoot'], 'SIGNATURE', 'With full hype, past half court. It never misses.'],
];
export function howto(app: App, arg: From = { from: 'menu' }): Screen {
  const tabs = ['KEYS', 'MOVES', 'GAMEPADS'], pages = [
    () => h('div.hpage.keys', null, keyboardPic(app), h('div.klegend', null, h('div', null, badge(0), h('span', null, 'Left side of the keyboard')), h('div', null, badge(1), h('span', null, 'Right side of the keyboard. The number pad works too: 1, 2, 3 and 0.')))),
    () => h('div.hpage.moves', null, h('div.htab', null, h('div.hr.hh', null, h('span'), h('b', null, 'WITH THE BALL'), h('b', null, 'WITHOUT IT')), ...TABLE.map(([g, n, a, d]) => h('div.hr', null, h('span.hk', null, app.glyph(0, g), app.glyph(1, g), h('b', null, n)), h('p', null, a), h('p', null, d)))),
      h('div.hcombos', null, ...COMBOS.map(([g, n, t], i) => h('div.hc' + (i === 5 ? '.gold' : ''), null, h('span.hk2', null, ...[0, 1].map(p => h('span', null, app.glyph(p as HumanId, g[0]), g[0] === g[1] ? 'then' : '+', app.glyph(p as HumanId, g[1])))), h('b', null, n), h('p', null, t))))),
    () => h('div.hpage.pads', null, padPic(), h('div.padl', null, ...([['A', 'pa', 'SHOOT, BLOCK, SELECT'], ['X', 'px', 'PASS, SWAP PLAYER'], ['B', 'pb', 'TRICK, STEAL, BACK'], ['RT', 'pt', 'TURBO'], ['MENU', 'pt', 'PAUSE']] as const).map(([t, c, l]) => h('div', null, h('span.pbtn.' + c, null, t), h('b', null, l))), h('p', null, 'Plug in one gamepad and it goes to P2, so P1 keeps the keyboard. Plug in two and each player gets one. Swap them in Settings.'))),
  ];
  let i = 0; const body = h('div.hbody'), tabEl = tabs.map((t, k) => h('div.htb', { onclick: () => show(k) }, t));
  const show = (k: number) => { i = k; body.textContent = ''; body.append(pages[k]()); tabEl.forEach((e, q) => e.classList.toggle('on', q === k)); };
  const el = h('div.scr.howto', null, h('div.scrim.full'), h('div.fence'), header('HOW TO PLAY'), h('div.htabs', null, ...tabEl), body); show(0);
  const hint: Hint[] = [['sideways', 'PAGE'], ['trick', 'BACK']];
  return { el, hints: [hint, hint], key: k => {
    if (k.act === 'left' || k.act === 'right' || k.act === 'ok' || k.act === 'rnd') { const n = k.act === 'left' ? -1 : 1; app.sfx('move'); show((i + n + tabs.length) % tabs.length); }
    else if (k.act === 'back') { app.sfx('back'); leave(app, { ...arg, at: arg.at ?? 6 }); }
  } };
}

// ---------- settings ----------
export function settings(app: App, arg: From = { from: 'menu' }): Screen {
  const s = app.settings, rows: Item[] = [], listEl = h('div.olist.set'), desc = h('div.setd');
  const save = () => app.saveSettings();
  const add = (label: string, d: string, right: HTMLElement, side?: (d: -1 | 1) => void, ok?: () => void) => { const el = h('div.orow', { '--i': rows.length }, h('span.mbrush'), h('span.olab', null, label), right); rows.push({ el, side: side && (x => { side(x); app.sfx('move'); save(); }), ok, focus: () => setText(desc, d) }); listEl.append(el); };
  const slider = (label: string, d: string, k: 'master' | 'music' | 'sfx') => {
    const cells = Array.from({ length: 10 }, (_, i) => h('i', { onclick: (e: Event) => { e.stopPropagation(); s[k] = (i + 1) / 10; draw(); save(); app.sfx('move'); } })), num = h('b');
    const draw = () => { const v = Math.round(s[k] * 10); cells.forEach((c, i) => c.classList.toggle('on', i < v)); setText(num, String(v)); }; draw();
    add(label, d, h('span.vol', null, ...cells, num), x => { s[k] = Math.min(1, Math.max(0, Math.round(s[k] * 10 + x) / 10)); draw(); });
  };
  const pick = <T extends string | boolean>(label: string, d: string, vals: readonly T[], names: (v: T) => string, get: () => T, set: (v: T) => void) => {
    const v = h('span.oval', null, names(get())), [l, r] = arrows(), side = (x: -1 | 1) => { set(vals[(vals.indexOf(get()) + x + vals.length) % vals.length]); setText(v, names(get())); };
    for (const [a, x] of [[l, -1], [r, 1]] as const) a.addEventListener('click', e => { e.stopPropagation(); side(x); app.sfx('move'); save(); });
    add(label, d, h('span.opick', null, l, v, r), side, () => { side(1); app.sfx('move'); save(); });
  };
  slider('MASTER VOLUME', 'Everything at once.', 'master'); slider('MUSIC', 'The beat behind the game.', 'music'); slider('GAME SOUND', 'Ball, rim, shoes and crowd.', 'sfx');
  pick('PICTURE', 'Auto keeps the game smooth on this computer.', ['auto', 'low', 'medium', 'high'] as const, v => v.toUpperCase(), () => s.quality, v => { s.quality = v; });
  pick('CAMERA SHAKE', 'The bump you feel on big dunks.', [true, false] as const, v => (v ? 'ON' : 'OFF'), () => s.shake, v => { s.shake = v; });
  pick('BOT LEVEL', 'How hard the bots play.', ['rookie', 'baller', 'legend'] as const, v => DIFF_NAME[v], () => s.difficulty, v => { s.difficulty = v; });
  add('KEYS', 'Choose your own keys for both players.', h('span.oval.link', null, 'CHANGE'), undefined, () => { app.sfx('ok'); app.go('controls', { from: 'settings', back: arg }); });
  if (app.input.padCount?.()) add('SWAP GAMEPADS', 'Give the gamepad to the other player.', h('span.oval.link', null, 'SWAP'), undefined, () => { app.input.swapPads(); app.sfx('ok'); app.toast(app.input.device(0) === 'gamepad' ? 'P1 HAS A GAMEPAD' : 'P2 HAS A GAMEPAD', 'good'); });
  const el = h('div.scr.settings', null, h('div.scrim.full'), h('div.fence'), header('SETTINGS'), listEl, desc);
  const list = new List(app, rows, { start: arg.at !== undefined && arg.from !== 'menu' && arg.from !== 'pause' ? arg.at : 0, back: () => { save(); leave(app, { ...arg, at: arg.from === 'menu' ? 7 : 3 }); } });
  const hint: Hint[] = [['updown', 'CHOOSE'], ['sideways', 'CHANGE'], ['trick', 'BACK']];
  return { el, key: k => { list.key(k); }, hints: [hint, hint] };
}

export function controls(app: App, arg: { from: ScreenName; back?: From }): Screen {
  let waiting = false; const cellFor = (p: HumanId, b: PadButton) => { const box = h('span.rk'); const draw = () => { box.textContent = ''; app.input.bindings[p][b].forEach((c, i) => box.append(i ? h('span.ralt', null, keycap(c, true)) : keycap(c))); }; draw(); return { box, draw }; };
  const cells: { p: HumanId; b: PadButton; el: HTMLElement; draw(): void }[] = [], items: Item[] = [];
  const cols = ([0, 1] as HumanId[]).map(p => h('div.rcol.p' + p, null, h('div.rch', null, badge(p), h('b', null, p ? 'RIGHT SIDE' : 'LEFT SIDE'))));
  const save = () => { app.settings.bindings = [app.input.bindings[0], app.input.bindings[1]]; app.saveSettings(); cells.forEach(c => c.draw()); };
  async function change(c: (typeof cells)[number]) {
    if (waiting) return; waiting = true; app.sfx('ok'); c.el.classList.add('wait'); app.setHints([['start', 'CANCEL']], []);
    const code = await app.input.captureNext(); c.el.classList.remove('wait'); waiting = false; app.setHints(hint, hint);
    if (!c.el.isConnected || code === 'Escape' || !code) { app.sfx('back'); return; }
    if (!isBindable(code)) { app.sfx('deny'); app.toast('THAT KEY BELONGS TO THE COMPUTER', 'bad'); return; }
    const r = rebind(app.input.bindings, c.p, c.b, code); app.input.setBindings(0, r.bindings[0]); app.input.setBindings(1, r.bindings[1]); app.input.swallow?.(); save(); app.sfx('lock');
    app.toast(r.swapped ? `SWAPPED WITH P${r.swapped.player + 1} ${ACT_NAME[r.swapped.button]}` : `P${c.p + 1} ${ACT_NAME[c.b]} IS NOW ${keyLabel(code)}`, 'good');
  }
  for (const b of BUTTONS) for (const p of [0, 1] as HumanId[]) { const c = cellFor(p, b), el = h('div.rrow', null, h('span.mbrush'), h('em', null, ACT_NAME[b]), c.box, h('span.rwait', null, 'PRESS A KEY')); const cell = { p, b, el, draw: c.draw }; cells.push(cell); items.push({ el, ok: () => { void change(cell); } }); cols[p].append(el); }
  const back = () => app.go(arg.from, arg.from === 'settings' ? { ...arg.back, from: arg.back?.from ?? 'menu' } : { at: 2 });
  const reset = h('div.rbtn', null, h('span.mbrush'), h('span', null, 'RESET ALL KEYS')), doneB = h('div.rbtn', null, h('span.mbrush'), h('span', null, 'DONE'));
  items.push({ el: reset, ok: () => { const d = defaultBindings(); app.input.setBindings(0, d[0]); app.input.setBindings(1, d[1]); save(); app.settings.bindings = null; app.saveSettings(); app.sfx('lock'); app.toast('KEYS ARE BACK TO NORMAL', 'good'); } }, { el: doneB, ok: () => { app.sfx('ok'); back(); } });
  const el = h('div.scr.controls', null, h('div.scrim.full'), h('div.fence'), header('KEYS', 'PICK AN ACTION, THEN PRESS THE NEW KEY'), h('div.rcols', null, ...cols), h('div.rbtns', null, reset, doneB));
  const list = new List(app, items, { cols: 2, back: () => { if (!waiting) back(); } }); const hint: Hint[] = [['move', 'CHOOSE'], ['shoot', 'CHANGE KEY'], ['trick', 'BACK']];
  return { el, key: k => { if (waiting) { if (k.act === 'back' && k.code.startsWith('pad:')) app.input.cancelCapture?.(); return; } list.key(k); }, leave: () => app.input.cancelCapture?.(), hints: [hint, hint] };
}

// ---------- pause ----------
export function pause(app: App, arg?: { by?: HumanId; at?: number }): Screen {
  const items: Item[] = ([['RESUME', () => app.resume()], ['RESTART', () => { app.sfx('ok'); void app.startMatch(app.setup!, true); }], ['CONTROLS', () => { app.sfx('ok'); app.go('howto', { from: 'pause', at: 2 }); }], ['SETTINGS', () => { app.sfx('ok'); app.go('settings', { from: 'pause' }); }],
    ['QUIT GAME', () => { app.sfx('back'); const t = app.setup?.mode === 'tour'; app.quitTo(t ? 'tour' : 'menu', t ? { at: app.setup!.tourStage } : { at: 0 }); }]] as [string, () => void][]).map(([t, ok], i) => ({ el: h('div.mi', { '--i': i }, h('span.mbrush'), h('span.mt', null, t)), ok }));
  const el = h('div.scr.pause', null, h('div.pdark'), h('div.pslab'), header('TIME OUT', arg?.by !== undefined ? `CALLED BY P${arg.by + 1}` : undefined), h('div.mlist', null, ...items.map(i => i.el)));
  const list = new List(app, items, { start: arg?.at ?? 0, back: () => app.resume() });
  return { el, key: k => { if (k.act === 'start') { app.resume(); return; } list.key(k); }, hints: [[['updown', 'CHOOSE'], ['shoot', 'SELECT'], ['start', 'RESUME']], [['updown', 'CHOOSE'], ['shoot', 'SELECT'], ['start', 'RESUME']]] };
}

/** First match only: what the keys do, one glance, then gone for good. */
export function card(app: App, arg: { done(): void }): Screen {
  const n = app.setup!.players, ready = [false, n === 1]; let gone = false;
  // The number pad moves P2's right hand well away from P1. Only offer it while those keys are still P2's.
  const spare = (g: GlyphId) => g in app.input.bindings[1] ? /^Numpad(\d)$/.exec(app.input.bindings[1][g as PadButton][1] ?? '')?.[1] : undefined;
  const numpad = n === 2 && app.input.device(1) !== 'gamepad' && (['shoot', 'pass', 'trick', 'turbo'] as const).every(spare);
  const col = (p: HumanId) => { const r = h('div.rdy', null, app.glyph(p, 'shoot'), h('b', null, 'READY'));
    return { r, el: h('div.ccol.p' + p, null, h('div.cch', null, badge(p), p === 1 && numpad && h('span.cnp', null, 'OR USE THE NUMBER PAD')), ...([['move', 'MOVE'], ['shoot', 'SHOOT  /  BLOCK'], ['pass', 'PASS  /  FAKE'], ['trick', 'TRICK  /  STEAL'], ['turbo', 'TURBO']] as [GlyphId, string][]).map(([g, t]) => h('div.crw', null, app.glyph(p, g), h('span', null, t), p === 1 && numpad && spare(g) && h('span.alt', null, h('em', null, 'or'), h('span.key', null, h('i', null, spare(g)!))))), h('div.cdk', null, app.glyph(p, 'turbo'), h('i', null, '+'), app.glyph(p, 'shoot'), h('b', null, 'AT THE RIM = DUNK')), r) }; };
  const cols = ([0, 1] as HumanId[]).slice(0, n).map(col), out = () => { if (gone) return; gone = true; app.sfx('start'); arg.done(); };
  const el = h('div.scr.card', { onclick: out }, h('div.scrim.full'), h('div.chead', null, 'YOUR HANDS GO HERE'), h('div.ccols.n' + n, null, ...cols.map(c => c.el)));
  return { el, hints: [[['start', 'SKIP']], n === 2 ? [['start', 'SKIP']] : []], key: k => {
    if (k.act === 'start' || k.act === 'back') { out(); return; }
    if (k.act !== 'ok') return; const p = n === 1 ? 0 : k.p; if (!ready[p]) { ready[p] = true; app.sfx('lock'); cols[p].r.classList.add('ok'); } if (ready[0] && ready[1]) window.setTimeout(out, 220);
  } };
}
