// VS splash and the result screen.
import type { MatchSetup, TeamPick } from '../../core/api';
import type { HumanId, MatchState, TeamId } from '../../core/types';
import { ROSTER } from '../../data/roster';
import { MODE_NAME, humanColor, type App, type Hint, type ResultArg, type Screen } from '../app';
import { badge, cash, poster } from '../bits';
import { anim, fitRem, h, setText } from '../dom';
import { List, type Item } from '../list';
import { STAGES, stageOpen, tourDone, tourSetup } from '../tour';
import { courtName } from './front';

/** What to call a side: the person when it is one on one, the captain's crew otherwise. */
export function sideName(setup: MatchSetup, t: TeamId): string {
  if (setup.mode === 'tour' && t === 1) return STAGES[setup.tourStage ?? 0].short;
  const team = setup.teams[t], cap = ROSTER[team[0].char].name.toUpperCase(); if (team.length === 1) return cap;
  return (setup.mode === 'coop' || setup.mode === 'tour') && t === 0 && setup.players === 2 ? `${cap} + ${ROSTER[team[1].char].name.toUpperCase()}` : `TEAM ${cap}`;
}
/** Which human, if any, sits in a slot. Same rule as the host. */
export function humanAt(setup: MatchSetup, t: TeamId, slot: number): HumanId | null {
  if (t === 0) return slot === 0 ? 0 : slot === 1 && (setup.mode === 'coop' || (setup.mode === 'tour' && setup.players === 2)) ? 1 : null;
  return slot === 0 && setup.players === 2 && (setup.mode === 'versus' || setup.mode === 'practice') ? 1 : null;
}

export function splash(app: App, arg: { setup: MatchSetup; skip(): void }): Screen & { progress(p: number, t?: string): void } {
  const s = arg.setup, bar = h('i'), txt = h('span', null, 'WALKING TO THE COURT');
  const side = (t: TeamId) => {
    const team = s.teams[t], one = team.length === 1, name = one ? ROSTER[team[0].char].nickname : s.mode === 'tour' && t === 1 ? STAGES[s.tourStage!].name : sideName(s, t);
    return h('div.vside.t' + t + '.q' + team.length, null, h('div.vbg'), h('div.vtex'), h('div.vfaces', null, ...team.map((x: TeamPick, i) => h('div.vf', { '--i': i }, app.face(x.char, x.outfit)))), h('div.vband'),
      h('div.vlabs', null, ...team.map((x: TeamPick, i) => { const hu = humanAt(s, t, i); return h('div.vl', null, hu !== null ? badge(hu, humanColor(hu, s.mode)) : null, team.length > 1 && h('b', null, ROSTER[x.char].name.toUpperCase())); })),
      h('div.vname', { style: `font-size:${fitRem(name, 50, 9)}rem` }, name), h('div.vsub', null, one ? `${ROSTER[team[0].char].name}: ${ROSTER[team[0].char].tagline}` : s.mode === 'tour' && t === 1 ? STAGES[s.tourStage!].line : team.map(x => ROSTER[x.char].nickname).join('  /  ')));
  };
  const rule = s.mode === 'practice' ? 'FREE SHOOTING' : `FIRST TO ${s.scoreTo}`;
  const el = h('div.scr.splash', { onclick: arg.skip }, side(0), side(1), h('div.vslash'), h('div.vvs', null, s.mode === 'practice' ? '&' : 'VS'), h('div.vtop', null, h('b', null, courtName(s.court)), h('span', null, s.mode === 'tour' ? `TOUR GAME ${s.tourStage! + 1}` : MODE_NAME[s.mode]), h('span', null, rule)), h('div.vload', null, txt, h('div', null, bar)));
  return { el, key: k => { if (k.act === 'ok' || k.act === 'start' || k.act === 'rnd') arg.skip(); }, hints: [[], []], progress: (p, t) => { bar.style.transform = `scaleX(${p})`; if (t) setText(txt, t.toUpperCase()); } };
}

const COLSB: [string, (s: MatchState['stats'][number]) => string][] = [['PTS', s => String(s.pts)], ['FG', s => `${s.fgm}/${s.fga}`], ['3S', s => String(s.threes)], ['DNK', s => String(s.dunks)], ['AST', s => String(s.ast)], ['REB', s => String(s.reb)], ['STL', s => String(s.stl)], ['BLK', s => String(s.blk)], ['ANK', s => String(s.ankles)]];
const brag = (s: MatchState['stats'][number]) => ([[s.ankles >= 2, `${s.ankles} pairs of ankles, gone`], [s.dunks >= 3, `${s.dunks} dunks and no apologies`], [s.blk >= 2, `${s.blk} shots sent back`], [s.threes >= 3, `${s.threes} from way downtown`], [s.stl >= 3, `${s.stl} steals, zero regrets`]] as [boolean, string][]).find(x => x[0])?.[1] ?? 'Ran the whole block';
export function result(app: App, a: ResultArg): Screen {
  const { state, setup } = a, w = state.winner ?? (state.score[0] >= state.score[1] ? 0 : 1), us = setup.mode === 'versus' || w === 0, one = setup.teams[0].length === 1, tourS = setup.mode === 'tour' ? STAGES[setup.tourStage!] : null;
  const wChar = setup.teams[w][0].char, head = setup.mode === 'versus' ? `${one ? ROSTER[wChar].name.toUpperCase() : 'P' + (w + 1)} WINS` : us ? (tourS ? 'CREW BEATEN' : 'YOU WIN') : tourS ? 'NOT TODAY' : 'BOTS WIN';
  const mvp = state.players[Math.max(0, state.mvp)], ms = state.stats[mvp.idx], outfit = setup.teams[mvp.team][mvp.slot]?.outfit;
  const row = (i: number) => { const p = state.players[i], hu = humanAt(setup, p.team, p.slot); return h('div.br.t' + p.team + (i === mvp.idx ? '.mvp' : ''), null, h('span.bn', null, app.face(p.char, setup.teams[p.team][p.slot]?.outfit, 'chip'), h('b', null, ROSTER[p.char].name.toUpperCase()), hu !== null ? badge(hu, humanColor(hu, setup.mode)) : null), ...COLSB.map(([, f]) => h('span', null, f(state.stats[i])))); };
  const order = [0, 1].flatMap(t => state.players.filter(p => p.team === t).map(p => p.idx)), champs = !!tourS && us && tourDone(app.profile.tour) && a.tourBefore < STAGES.length;
  const again = () => { void app.startMatch(setup, true); };
  const next = () => { app.sfx('ok'); if (champs) { app.go('trophy', { squad: setup.teams[0].slice(0, Math.max(setup.players, 1)).map(x => x.char) }); return; } app.quitTo('tour', { at: app.profile.tour }); };
  const nextGame = () => { void app.startMatch(tourSetup(setup.tourStage! + 1, setup.teams[0], setup.players, app.profile.ball, setup.shotClock)); };
  const opts: [string, () => void][] = tourS
    ? us ? (champs ? [['LIFT THE TROPHY', next]] : [...(stageOpen(app.profile.tour, setup.tourStage! + 1) ? [['NEXT GAME', nextGame] as [string, () => void]] : []), ['PLAY AGAIN', again], ['TOUR MAP', next]]) : [['RUN IT BACK', again], ['CHANGE SQUAD', () => { app.sfx('ok'); app.flow.mode = 'tour'; app.flow.stage = setup.tourStage!; app.flow.players = setup.players; app.quitTo('select', { fresh: true }); }], ['TOUR MAP', () => app.quitTo('tour', { at: setup.tourStage })]]
    : [['REMATCH', again], ['CHANGE PLAYERS', () => { app.sfx('ok'); app.quitTo('select', { fresh: true }); }], ['MAIN MENU', () => { app.sfx('ok'); app.quitTo('menu', { at: 0 }); }]];
  const items = opts.map(([t, ok], i): Item => ({ el: h('div.rb' + (i === 0 ? '.first' : ''), { '--i': i }, h('span.mbrush'), h('span', null, t)), ok }));
  const totalEl = cash(0, 'big'), num = totalEl.lastChild as Text;
  const el = h('div.scr.result.w' + w, null, h('div.rside'), h('div.fence'), h('div.rhead', null, h('div.rh1', { style: `font-size:${fitRem(head, 62, 11.5)}rem` }, head), h('div.rscore', null, h('span.t0', null, String(state.score[0])), h('i', null, '-'), h('span.t1', null, String(state.score[1])), h('em', null, courtName(setup.court)))),
    h('div.box.n' + setup.teams[0].length, null, h('div.br.bh', null, h('span.bn', null, 'BOX SCORE'), ...COLSB.map(([l]) => h('span', null, l))), ...order.map(row)),
    poster(33, 'mvpc', h('div.mvb', null, app.face(mvp.char, outfit)), h('div.mvt', null, 'M.V.P.'), h('div.mvn', { style: `font-size:${fitRem(ROSTER[mvp.char].nickname, 21, 4.2)}rem` }, ROSTER[mvp.char].nickname), h('div.mvl', null, `${ms.pts} PTS`, h('i', null, brag(ms)))),
    a.total > 0 && h('div.earn', null, h('div.elines', null, ...a.lines.map((l, i) => h('div', { '--i': i }, h('span', null, l.n > 1 ? `${l.label} x${l.n}` : l.label), cash(l.cash)))), h('div.etot', null, h('span', null, 'CASH EARNED'), totalEl)),
    h('div.rbtnsr', null, ...items.map(i => i.el)));
  const list = new List(app, items, { row: true, back: () => { const f = opts[opts.length - 1][1]; f(); } });
  let raf = 0; const t0 = performance.now(), count = () => { const k = Math.min(1, Math.max(0, (performance.now() - t0 - 500) / 900)); num.data = String(Math.round(a.total * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(count); }; if (a.total > 0) count();
  const born = performance.now(), hint: Hint[] = [['sideways', 'CHOOSE'], ['shoot', 'SELECT']];
  // The last shot is often still held or mashed when this screen appears: for the first half second only moves count, so
  // it cannot pick anything. Dropping moves as well would turn a quick "right, right, select" into a rematch.
  return { el, key: k => { if (performance.now() - born < 550 && !['left', 'right', 'up', 'down'].includes(k.act)) return; if (k.act === 'start') k = { ...k, act: 'ok' }; list.key(k); }, leave: () => cancelAnimationFrame(raf), hints: [hint, hint] };
}
export { anim };
