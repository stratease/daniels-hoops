// Tour ladder, trophy, closet.
import type { CharId } from '../../data/roster';
import { CHAR_IDS, ROSTER } from '../../data/roster';
import { DIFF_NAME, type App, type Hint, type Screen } from '../app';
import { badge, cash, header, logo, poster } from '../bits';
import { anim, fitRem, h, icon, setText } from '../dom';
import { BALLS, FIT_PRICE, ballKey, buy, fitKey, ownsBall } from '../economy';
import { List, type Item } from '../list';
import { STAGES, stageOpen, stageSize, tourDone } from '../tour';
import { ballImage, drawBall, torn } from '../textures';
import { courtName } from './front';

const SIZE = ['', '1 ON 1', '2 ON 2', '3 ON 3'];
export function tour(app: App, arg?: { at?: number }): Screen {
  const f = app.flow, done = app.profile.tour; f.mode = 'tour'; f.players = app.last.players; app.input.setPlayers(2); app.host.showcase([]);
  const line = h('div.tline'), who = h('div.twho'); const sizes = STAGES.map(() => h('span'));
  const paint = () => {
    who.textContent = ''; who.append(badge(0), ...(f.players === 2 ? [h('i', null, '+'), badge(1)] : []), h('b', null, f.players === 2 ? 'TWO PLAYERS, ONE SQUAD' : 'GOING SOLO'));
    STAGES.forEach((_, i) => setText(sizes[i], SIZE[stageSize(i, f.players)]));
  };
  const items = STAGES.map((s, i): Item => {
    const state = i < done ? 'won' : i === done ? 'next' : 'shut';
    const el = h('div.tstop.' + state, { '--i': i }, h('div.tpaper', { style: `clip-path:${torn(40 + i, 1.4, 0.8)}` },
      h('div.tnum', null, String(i + 1)), h('div.tname', null, s.name), h('div.tfaces', null, ...s.crew.slice(0, 3).map(c => app.face(c, 'jersey', 'chip'))),
      h('div.tmeta', null, sizes[i], h('span', null, `TO ${s.scoreTo}`)), h('div.tlev', { 'data-l': s.difficulty }, DIFF_NAME[s.difficulty]), h('div.tcash', null, cash(s.reward))),
      state === 'won' && h('div.tstamp', null, 'BEATEN'), state === 'shut' && h('div.tlock', null, icon.lock()));
    return { el, focus: () => { line.textContent = ''; line.append(state === 'shut' ? `Beat game ${i} to open this one.` : s.line, h('b', null, courtName(s.court))); },
      ok: () => { if (!stageOpen(done, i)) { app.sfx('deny'); app.toast(`BEAT GAME ${done + 1} FIRST`, 'bad'); return; } app.sfx('ok'); f.stage = i; f.model = null; app.last.players = f.players; app.saveLast(); app.go('select'); } };
  });
  const flip = () => { f.players = f.players === 1 ? 2 : 1; app.sfx('move'); paint(); }; who.addEventListener('click', flip); paint();
  const el = h('div.scr.tour', null, h('div.scrim.full'), h('div.fence'), header('FAMILY TOUR', tourDone(done) ? 'CHAMPIONS OF THE HOUSE' : `${done} OF ${STAGES.length} CREWS BEATEN`), who, h('div.trow', null, ...items.map(i => i.el), h('div.tcup' + (tourDone(done) ? '.won' : ''), null, icon.trophy())), line);
  const list = new List(app, items, { row: true, start: Math.min(STAGES.length - 1, arg?.at ?? done), back: () => app.go('menu', { at: 3 }) });
  const hint: Hint[] = [['sideways', 'GAME'], ['shoot', 'PLAY'], ['pass', '1 OR 2 PLAYERS'], ['trick', 'BACK']];
  return { el, key: k => { if (k.act === 'alt') flip(); else list.key(k); }, hints: [hint, hint] };
}

export function trophy(app: App, arg?: { squad: CharId[] }): Screen {
  const squad = arg?.squad ?? ['daddy', 'mommy'], names = squad.map(c => ROSTER[c].name.toUpperCase()).join(' + ');
  const next = () => { app.sfx('ok'); app.quitTo('menu', { at: 3 }); };
  const el = h('div.scr.trophyS', { onclick: next }, h('div.scrim.full'), h('div.rays'), h('div.tcupbig', null, icon.trophy()), h('div.tt1', null, 'FAMILY TOUR CHAMPIONS'), h('div.tt2', { style: `font-size:${fitRem(names, 96, 11)}rem` }, names), h('div.tt3', null, 'Remote control rights until next Christmas.'), h('div.tfaces2', null, ...squad.map(c => app.face(c, 'signature', 'chip'))));
  app.audio.ui('start'); const hint: Hint[] = [['shoot', 'TAKE A BOW']];
  return { el, key: k => { if (k.act === 'ok' || k.act === 'back' || k.act === 'rnd') next(); }, hints: [hint, hint] };
}

export function closet(app: App): Screen {
  type Thing = { key: string; name: string; line: string; price: number; char?: CharId; ball?: string };
  const things: Thing[] = [...CHAR_IDS.map(c => ({ key: fitKey(c), name: ROSTER[c].nickname, line: `${ROSTER[c].name}'s special look.`, price: FIT_PRICE, char: c })), ...BALLS.map(b => ({ key: ballKey(b.id), name: b.name, line: b.line, price: b.price, ball: b.id }))];
  const money = h('div.wallet', null), name = h('div.sname'), line = h('div.sline'), act = h('div.sact'), big = h<HTMLCanvasElement>('canvas.sball', { width: 190, height: 190 });
  let armed = -1, cur = things[0], raf = 0, timer = 0, last = 0; app.input.setPlayers(2);
  const has = (t: Thing) => (t.ball ? ownsBall(app.profile.owned, t.ball) : app.profile.owned.includes(t.key));
  const marks = things.map(() => h('span.smk'));
  const paint = () => {
    money.textContent = ''; money.append(cash(app.profile.cash));
    things.forEach((t, i) => { const own = has(t), eq = t.ball === app.profile.ball && !!t.ball, m = marks[i], k = eq ? 'e' : own ? 'o' : 'p'; if (m.dataset.k !== k) { m.dataset.k = k; m.textContent = ''; m.append(eq ? 'IN PLAY' : own ? icon.check() : cash(t.price)); m.className = 'smk ' + k; } items[i].el.classList.toggle('own', own); });
    const own = has(cur), i = things.indexOf(cur), short = cur.price - app.profile.cash; act.textContent = '';
    act.className = 'sact' + (own ? ' own' : short > 0 ? ' poor' : armed === i ? ' armed' : '');
    act.append(...(own ? (cur.ball ? [cur.ball === app.profile.ball ? 'THIS BALL IS IN PLAY' : 'PLAY WITH THIS BALL'] : ['YOURS. WEAR IT ON THE SELECT SCREEN']) : short > 0 ? [h('span', null, `$${short} MORE TO GO`)] : armed === i ? ['PRESS AGAIN TO BUY'] : [h('span', null, 'BUY'), cash(cur.price)]));
  };
  const spin = (t: number) => { raf = requestAnimationFrame(spin); if (!cur.ball || t - last < 33) return; last = t; drawBall(big, cur.ball, t / 1400, 0.42); };
  const items = things.map((t, i): Item => ({
    el: h('div.sitem' + (t.ball ? '.b' : ''), { '--i': i, '--c': t.char ? ROSTER[t.char].color : '#2a2a33' }, h('div.sthumb', null, t.char ? app.face(t.char, 'special') : h('span.sbl', { style: `background-image:url(${ballImage(t.ball!, 160)})` })), marks[i], h('span.sinm', null, t.char ? ROSTER[t.char].name.toUpperCase() : t.name)),
    focus: () => { cur = t; armed = -1; setText(name, t.name); name.style.fontSize = fitRem(t.name, 44, 7.6) + 'rem'; setText(line, t.line); big.classList.toggle('show', !!t.ball); clearTimeout(timer); timer = window.setTimeout(() => app.host.showcase(t.char ? [{ char: t.char, outfit: 'special', x: 0.52 }] : [{ char: CHAR_IDS[things.length % 10], outfit: 'signature', x: 1.9 }]), 70); if (items.length) paint(); },
    ok: () => {
      if (has(t)) { if (t.ball && t.ball !== app.profile.ball) { app.profile = { ...app.profile, ball: t.ball }; app.saveProfile(); app.sfx('ok'); } else app.sfx('move'); paint(); return; }
      if (app.profile.cash < t.price) { app.sfx('deny'); app.toast(`WIN GAMES TO EARN $${t.price - app.profile.cash} MORE`, 'bad'); anim(act, [0, -0.8, 0.8, -0.4, 0].map(x => ({ transform: `translateX(${x}rem)` })), 220, 'linear'); return; }
      if (armed !== i) { armed = i; app.sfx('move'); paint(); return; }
      const p = buy(app.profile, t.key); armed = -1; if (!p) { app.sfx('deny'); return; }
      app.profile = t.ball ? { ...p, ball: t.ball } : p; app.saveProfile(); app.sfx('buy'); app.toast(`${t.name} IS YOURS`, 'good'); anim(items[i].el, [{ transform: 'scale(1)' }, { transform: 'scale(1.14) rotate(-2deg)' }, { transform: 'scale(1)' }], 320); paint();
    },
  }));
  const el = h('div.scr.closet', null, h('div.scrim.left.wide'), h('div.fence'), header('THE CLOSET', 'SPECIAL FITS AND BASKETBALLS'), h('div.sgrid', null, ...items.map(i => i.el)), h('div.sinfo', null, name, line, act), big, money);
  const list = new List(app, items, { cols: 5, back: () => app.go('menu', { at: 5 }) }); paint(); raf = requestAnimationFrame(spin);
  const hint: Hint[] = [['move', 'BROWSE'], ['shoot', 'BUY / USE'], ['trick', 'BACK']];
  return { el, key: k => { list.key(k); }, leave: () => { cancelAnimationFrame(raf); clearTimeout(timer); }, hints: [hint, hint] };
}
export { logo };
