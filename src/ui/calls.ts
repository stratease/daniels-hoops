// Turns game events into announcer calls and decides which one is allowed on screen. Pure, so the rules are testable.
import type { GameEvent, MatchState, TeamId } from '../core/types';
import { MOVES, type ActionId, type MoveDef } from '../data/moves';
import { ROSTER } from '../data/roster';

export type CallKind = 'dunk' | 'oop' | 'ankles' | 'block' | 'steal' | 'three' | 'fire' | 'point' | 'clock' | 'go' | 'over';
export interface Call { kind: CallKind; pri: number; text: string; sub: string; team: TeamId | null; ms: number }

export const moveLabel = (m: ActionId) => (MOVES[m] as MoveDef).label ?? '';
const nm = (s: MatchState, i: number) => ROSTER[s.players[i].char].name.toUpperCase();
const SUBS: Record<string, string[]> = {
  ankles: ['{v} NEEDS A CHAIR', '{v} WENT THE OTHER WAY', 'MIND THE GAP, {v}', '{a} DID THAT', 'CHECK ON {v}'],
  block: ['NOT IN {a}\'S HOUSE', '{a} SAYS NO', 'RETURN TO SENDER', 'TRY AGAIN, {v}'],
  steal: ['{a} HAD THE RECEIPT', 'THANK YOU, {v}', '{a} WAS WAITING'],
  three: ['{a} FROM THE CAR PARK', '{a} FROM NEXT DOOR', 'ALL NET, NO TAX', '{a} DID NOT EVEN LOOK'],
};
const say = (k: string, s: MatchState, a: number, v = -1) => { const l = SUBS[k]; return l[(s.tick * 7 + a) % l.length].replace('{a}', nm(s, a)).replace('{v}', v >= 0 ? nm(s, v) : ''); };

export function describe(e: GameEvent, s: MatchState, scoreTo = 0): Call | null {
  switch (e.type) {
    case 'ankles': return { kind: 'ankles', pri: 6, text: 'ANKLES!', sub: say('ankles', s, e.idx, e.victim), team: s.players[e.idx].team, ms: 1450 };
    case 'block': return { kind: 'block', pri: 5, text: 'BLOCKED!', sub: say('block', s, e.idx, e.victim), team: s.players[e.idx].team, ms: 1150 };
    case 'dunk': if (e.signature) return null;
      return e.oop ? { kind: 'oop', pri: 5, text: 'ALLEY-OOP!', sub: `${nm(s, e.idx)}  /  ${moveLabel(e.move) || 'DUNK'}`, team: s.players[e.idx].team, ms: 1350 }
        : { kind: 'dunk', pri: 4, text: moveLabel(e.move) || 'DUNK', sub: nm(s, e.idx), team: s.players[e.idx].team, ms: 1200 };
    case 'steal': return { kind: 'steal', pri: 2, text: 'STOLEN!', sub: say('steal', s, e.idx, e.victim), team: s.players[e.idx].team, ms: 850 };
    case 'score': {
      if (scoreTo && e.pts === 3 && e.how === 'jumper' && !e.signature) return { kind: 'three', pri: 3, text: e.swish ? 'SPLASH!' : 'FOR THREE!', sub: say('three', s, e.idx), team: e.team, ms: 1050 };
      return null;
    }
    case 'onFire': return { kind: 'fire', pri: 4, text: 'HEATING UP!', sub: `${nm(s, e.idx)} HAS ${Math.max(3, s.streak[e.idx] || 0)} IN A ROW`, team: s.players[e.idx].team, ms: 1250 };
    case 'whistle': return e.why === 'shotclock' ? { kind: 'clock', pri: 3, text: 'SHOT CLOCK!', sub: 'OTHER WAY', team: null, ms: 1000 } : e.why === 'start' && scoreTo ? { kind: 'go', pri: 1, text: 'LET\'S HOOP!', sub: `FIRST TO ${scoreTo}`, team: null, ms: 1100 } : null;
    case 'gameOver': return { kind: 'over', pri: 9, text: 'THAT\'S GAME!', sub: '', team: e.winner, ms: 1700 };
  }
  return null;
}
/** True once per team, the first time it is one basket away. */
export const isGamePoint = (score: number, pts: number, scoreTo: number) => scoreTo > 0 && score < scoreTo && scoreTo - score <= 3 && scoreTo - (score - pts) > 3;

/** One call on screen, at most one waiting. A louder call takes over at once, a quieter one waits its turn or is dropped when it is stale. */
export class CallQueue {
  now: Call | null = null; private until = 0; private since = 0; private next: Call | null = null; private nextAt = 0;
  constructor(private show: (c: Call) => void) {}
  push(c: Call, t: number) {
    if (!this.now || t >= this.until || c.pri > this.now.pri || (c.pri === this.now.pri && t - this.since > 500)) { this.play(c, t); return; }
    if (!this.next || c.pri >= this.next.pri) { this.next = c; this.nextAt = t; }
  }
  update(t: number) {
    if (this.now && t >= this.until) this.now = null;
    if (!this.now && this.next) { const c = this.next; this.next = null; if (t - this.nextAt < 1600) this.play(c, t); }
  }
  clear() { this.now = this.next = null; this.until = 0; }
  private play(c: Call, t: number) { if (this.next && this.next.pri <= c.pri - 2) this.next = null; this.now = c; this.since = t; this.until = t + c.ms; this.show(c); }
}
