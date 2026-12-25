// Character select: two cursors on one grid, both players at the same time.
import type { ShowcaseSlot } from '../../core/api';
import type { HumanId } from '../../core/types';
import { CHAR_IDS, ROSTER, type CharId, type OutfitId, type Stats } from '../../data/roster';
import { MODE_NAME, humanColor, type App, type Hint, type Screen } from '../app';
import { badge, cash, header, poster } from '../bits';
import { anim, fitRem, h, icon, setText } from '../dom';
import { FIT_PRICE, ownsOutfit } from '../economy';
import { SelectModel } from '../flow';
import { STAGES, crewFor, stageSize } from '../tour';
import { play } from './front';

const STAT: [keyof Stats, string][] = [['speed', 'SPEED'], ['handles', 'HANDLES'], ['shooting', 'SHOOTING'], ['dunk', 'DUNK'], ['defense', 'DEFENCE'], ['power', 'POWER']];
export const OUTFIT_NAME: Record<OutfitId, string> = { signature: 'SIGNATURE', jersey: 'TEAM JERSEY', special: 'SPECIAL' };

export function select(app: App, arg?: { fresh?: boolean }): Screen {
  const f = app.flow, crewStage = f.mode === 'tour' ? STAGES[f.stage] : null;
  if (crewStage) f.size = stageSize(f.stage, f.players);
  let m = f.model;
  if (!m || m.mode !== f.mode || m.size !== f.size || m.players !== f.players) {
    m = f.model = new SelectModel(f.mode, f.size, f.players);
    app.last.picks.forEach((x, p) => { if (x) { m!.cursor[p] = CHAR_IDS.indexOf(x.char); m!.outfit[p] = ownsOutfit(app.profile.owned, x.char, x.outfit) ? x.outfit : 'signature'; } });
    if (m.cursor[0] === m.cursor[1]) m.cursor[1] = (m.cursor[0] + 3) % CHAR_IDS.length;
  } else for (const p of [0, 1] as HumanId[]) while (m.unlock(p) && arg?.fresh);      // coming back: the last pick is open again (all of them after a game)
  const M = m, solo = f.players === 1; app.input.setPlayers(f.players);
  const picker = (p: HumanId): HumanId => (solo ? 0 : p);
  /** Which side panel a picker is filling right now. */
  const sideOf = (p: HumanId) => (solo && M.seat(p)?.team === 1 ? 1 : p);
  const color = (side: number) => (solo ? (side ? 'var(--b)' : 'var(--o)') : humanColor(side as HumanId, f.mode));

  // ---------- grid ----------
  const cells = CHAR_IDS.map((c, i) => {
    const d = ROSTER[c], el = h('div.cell', { '--i': i, '--c': d.color, onclick: () => click(i) }, h('div.cellb', null, h('span.cnum', null, String(d.number)), app.face(c), h('span.cnm', null, d.name.toUpperCase())),
      h('span.cur.c0', null, h('i', null, 'P1')), h('span.cur.c1', null, h('i', null, solo ? 'P1' : 'P2')), h('span.stamp', null, 'TAKEN'));
    return el;
  });
  const grid = h('div.grid', null, ...cells);

  // ---------- side panels ----------
  const panels = [0, 1].map(side => {
    const who = h('div.who'), nick = h('div.nick'), real = h('div.real'), tag = h('div.stag'), sig = h('span'), fitName = h('b'), fitLock = h('span.flock'), dots = h('span.dots', null, h('i'), h('i'), h('i')), mates = h('div.mates.s' + side);
    const bars = STAT.map(([, l]) => { const fill = h('i'), num = h('u'); return { fill, num, el: h('div.stat', null, h('em', null, l), num, h('span.bar', null, fill)) }; });
    const p = (solo ? 0 : side) as HumanId, stamp = h('div.locked.s' + side, { '--c': color(side) }, h('span', null, 'LOCKED IN'));
    const plate = h('div.plate.s' + side, { '--c': color(side) }, who, nick, real);
    const fit = h('div.fit', { onclick: () => outfit(p, side as HumanId) }, app.glyph(p, 'pass'), h('span.fl', null, 'OUTFIT'), fitName, fitLock, dots);
    const info = h('div.info.s' + side, { '--c': color(side) }, tag, h('div.stats', null, ...bars.map(b => b.el)), h('div.sig', null, icon.star(), h('em', null, 'SIGNATURE MOVE'), sig), fit);
    const idle = h('div.idle.s' + side, { '--c': color(side) });
    return { side, who, nick, real, tag, sig, fitName, fitLock, dots, mates, bars, stamp, plate, info, idle, char: '' as string, key: '' };
  });
  const el = h('div.scr.select', null, h('div.sback'), header(f.mode === 'tour' ? 'PICK YOUR SQUAD' : f.size > 1 ? 'PICK YOUR TEAMS' : 'PICK YOUR PLAYER', crewStage ? `TOUR GAME ${f.stage + 1}` : MODE_NAME[f.mode], 'mid'), grid,
    ...panels.flatMap(p => [p.plate, p.info, p.mates, p.stamp, p.idle]));
  if (crewStage && solo) {
    const crew = crewFor(f.stage, [], f.size);
    panels[1].idle.append(poster(21, 'crewp', h('div.cpt', null, 'UP NEXT'), h('div.cpn', { style: `font-size:${fitRem(crewStage.name, 21.5, 4.4)}rem` }, crewStage.name), h('div.cpf', null, ...crew.map(c => app.face(c.char, 'jersey', 'chip'))), h('div.cpl', null, crewStage.line), h('div.cpr', null, `FIRST TO ${crewStage.scoreTo}`, cash(crewStage.reward))));
  }

  else if (solo) panels[1].idle.append(poster(22, 'crewp', h('div.cpt', null, f.mode === 'practice' ? 'SPARRING PARTNER' : 'YOUR OPPONENT'), h('div.qmark', null, '?'), h('div.cpl', null, f.mode === 'practice' ? 'Somebody from the family will drop by.' : 'Lock in your side first, then choose who you want to beat.')));
  let shown = '', timer = 0, goTimer = 0;
  function stage() {
    clearTimeout(timer); timer = window.setTimeout(() => {
      const slots: ShowcaseSlot[] = []; const w = el.clientWidth || innerWidth, rem = parseFloat(getComputedStyle(document.documentElement).fontSize), x = Math.max(0.5, 1 - (w - 62 * rem) / 2 / w);
      for (const pn of panels) { const c = view(pn.side); if (c) slots.push({ char: c.char, outfit: c.outfit, x: pn.side ? x : -x, label: ROSTER[c.char].nickname, locked: c.locked }); }
      const k = JSON.stringify(slots); if (k !== shown) { shown = k; app.host.showcase(slots, 0); }
    }, 60);
  }
  /** What a panel shows: the character under the cursor, or the captain once that side is done. */
  function view(side: number): { char: CharId; outfit: OutfitId; locked: boolean } | null {
    const p = (solo ? 0 : side) as HumanId, seat = M.seat(p);
    if (!solo) { const c = M.done(p) ? M.picks[p][0] : null; return c ? { ...c, locked: true } : M.queues[p].length ? { char: M.char(p), outfit: M.outfit[p], locked: false } : null; }
    if (seat && seat.team === side) return { char: M.char(0), outfit: M.outfit[0], locked: false };
    const at = M.queues[0].findIndex(s => s.team === side); const c = at >= 0 ? M.picks[0][at] : undefined; return c ? { ...c, locked: true } : null;
  }

  function paint() {
    cells.forEach((c, i) => {
      const id = CHAR_IDS[i], by = M.takenBy(id); c.classList.toggle('taken', by !== null); c.style.setProperty('--by', by === null ? '' : color(solo ? ownerSide(id) : by));
      for (const p of [0, 1] as HumanId[]) { const on = solo ? p === sideOf(0) && !M.done(0) && M.cursor[0] === i : M.queues[p].length > 0 && !M.done(p) && M.cursor[p] === i; c.classList.toggle('h' + p, on); }
    });
    for (const pn of panels) {
      const p = (solo ? 0 : pn.side) as HumanId, v = view(pn.side), seat = M.seat(p), mine = !solo || (seat ? seat.team === pn.side : false);
      pn.plate.classList.toggle('off', !v); pn.info.classList.toggle('off', !v); pn.idle.classList.toggle('off', !!v); pn.info.classList.toggle('done', !!v?.locked);
      const locked = !!v?.locked; if (pn.stamp.classList.toggle('show', locked) && pn.key !== 'L') { pn.key = 'L'; } if (!locked) pn.key = '';
      const label = !v ? '' : locked ? (f.size > 1 ? 'SQUAD READY' : 'READY') : seat!.human !== null ? 'PICK YOUR PLAYER' : seat!.team === (solo || f.mode === 'coop' ? 0 : p) ? 'PICK A TEAMMATE' : 'PICK AN OPPONENT';
      if (pn.who.dataset.l !== label) { pn.who.dataset.l = label; pn.who.textContent = ''; pn.who.append(solo && pn.side === 1 ? badge('cpu', 'var(--b)') : badge(p, color(pn.side)), h('span', null, label)); }
      const squad = solo ? M.picks[0].filter((_, i) => M.queues[0][i].team === pn.side) : M.picks[p]; const mk = squad.map(s => s.char).join() + (mine && !locked ? '+' : '');
      if (pn.mates.dataset.k !== mk) { pn.mates.dataset.k = mk; pn.mates.textContent = ''; if (f.size > 1) for (let i = 0; i < (solo ? f.size : M.queues[p].length); i++) { const s = squad[i]; pn.mates.append(s ? app.face(s.char, s.outfit, 'chip') : h('span.chip.empty', null, String(i + 1))); } }
      if (!v) continue; const d = ROSTER[v.char], owned = ownsOutfit(app.profile.owned, v.char, v.outfit);
      if (pn.char !== v.char) {
        pn.char = v.char; setText(pn.nick, d.nickname); pn.nick.style.fontSize = fitRem(d.nickname, 29, 6.2) + 'rem'; setText(pn.real, d.name); setText(pn.tag, d.tagline); setText(pn.sig, d.signature.name);
        STAT.forEach(([k], i) => { pn.bars[i].fill.style.transform = `scaleX(${d.stats[k] / 10})`; setText(pn.bars[i].num, String(d.stats[k])); });
        anim(pn.nick, [{ transform: `translateX(${pn.side ? 3 : -3}rem)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 200);
      }
      setText(pn.fitName, OUTFIT_NAME[v.outfit]); pn.info.classList.toggle('nofit', !owned);
      const lk = owned ? '' : 'x'; if (pn.fitLock.dataset.k !== lk) { pn.fitLock.dataset.k = lk; pn.fitLock.textContent = ''; if (!owned) pn.fitLock.append(icon.lock(), cash(FIT_PRICE)); }
      [...pn.dots.children].forEach((x, i) => x.classList.toggle('on', ['signature', 'jersey', 'special'][i] === v.outfit));
    }
    hints(); stage();
  }
  const ownerSide = (c: CharId) => { const i = M.picks[0].findIndex(x => x.char === c); return i < 0 ? 0 : M.queues[0][i].team; };
  function hints() {
    const mk = (p: HumanId): Hint[] => {
      if (solo && p === 1) return []; const s = M.seat(p); if (!s) return M.queues[p].length ? [['trick', 'CHANGE']] : [];
      return [['move', 'BROWSE'], ['shoot', 'LOCK IN'], ['pass', 'OUTFIT'], ['turbo', s.human === null ? 'AUTO-FILL' : 'RANDOM'], ['trick', M.picks[p].length ? 'UNDO' : 'BACK']];
    };
    app.setHints(mk(0), mk(1));
  }
  function advance() {
    clearTimeout(goTimer); if (!M.allDone) return;
    goTimer = window.setTimeout(() => {
      const t = M.teams(); if (f.mode !== 'tour') { const h1 = M.picks[solo ? 0 : 1][0]; app.last.picks = [M.picks[0][0], solo ? app.last.picks[1] : h1]; } else app.last.picks = [t[0][0], solo ? app.last.picks[1] : t[0][1]];
      app.saveLast(); if (f.mode === 'tour') play(app); else app.go('court');
    }, 620);
  }
  const bump = (i: number) => anim(cells[i].firstElementChild!, [{ transform: 'scale(1)' }, { transform: 'scale(1.09)' }, { transform: 'scale(1)' }], 200);
  function lock(p: HumanId) {
    const at = M.cursor[p], side = sideOf(p), r = M.lock(p, app.profile.owned);
    if (r === 'done') return;
    if (r === 'ok') { app.sfx('lock'); bump(at); if (view(side)?.locked) anim(panels[side].stamp.firstElementChild!, [{ transform: 'scale(2.4) rotate(-16deg)', opacity: 0 }, { transform: 'scale(.94) rotate(-7deg)', opacity: 1, offset: 0.7 }, { transform: 'scale(1) rotate(-7deg)', opacity: 1 }], 260); }
    else { app.sfx('deny'); anim(cells[at].firstElementChild!, [0, -0.6, 0.6, -0.3, 0].map(x => ({ transform: `translateX(${x}rem)` })), 220, 'linear'); app.toast(r === 'taken' ? `${ROSTER[CHAR_IDS[at]].name.toUpperCase()} IS TAKEN` : `$${FIT_PRICE} IN THE CLOSET UNLOCKS THIS FIT`, 'bad'); }
    paint(); advance();
  }
  function outfit(p: HumanId, side = sideOf(p)) { if (M.done(p) || side !== sideOf(p)) return; M.cycle(p); app.sfx('move'); paint(); }
  function click(i: number) { const p: HumanId = solo || !M.done(0) ? 0 : 1; if (M.done(p)) return; if (M.cursor[p] === i) lock(p); else { M.cursor[p] = i; M.outfit[p] = 'signature'; app.sfx('move'); paint(); } }

  paint();
  return {
    el, leave: () => { clearTimeout(timer); clearTimeout(goTimer); }, resize: () => { shown = ''; stage(); },
    key(k) {
      const p = picker(k.p);
      switch (k.act) {
        case 'up': case 'down': case 'left': case 'right': if (M.move(p, k.act)) { app.sfx('move'); paint(); } break;
        case 'ok': lock(p); break;
        case 'alt': outfit(p); break;
        case 'rnd': {
          const s = M.seat(p); if (!s) break;
          if (s.human === null) { M.autofill(p); app.sfx('lock'); paint(); advance(); } else { M.random(p); app.sfx('move'); paint(); } break;
        }
        case 'back': clearTimeout(goTimer); app.sfx('back'); if (M.unlock(p)) paint(); else app.go(f.mode === 'tour' ? 'tour' : 'options'); break;
      }
    },
  };
}
