// Chooses the performance for an action and maps the sim's clock onto the clip's clock.
import { MOVES, type ActionId, type MoveDef } from '../data/moves';
import type { CharDef, CharId } from '../data/roster';
import type { PlayerState } from '../core/types';
import type { Geo } from '../sim/geo';
import { SWAPS } from '../sim/ballPaths';
import type { Clip } from './channels';
import { PLAY } from './clipsPlay';
import { DUNK } from './clipsDunk';
import { EMOTE as E } from './clipsEmote';

/** prev = the action before this one: a landing keeps the end of the shot alive. */
export interface Pick { clip: Clip | null; mirror: boolean; t: number; prev?: ActionId | null }
const DANCE: Record<CharDef['signature']['style'], Clip> = { power: E.dancePower, flash: E.danceFlash, grace: E.danceGrace, bounce: E.danceBounce, baby: E.danceBaby };
const SIG = [DUNK.sigPower, DUNK.sigFlash, DUNK.sigGrace, DUNK.sigBounce, DUNK.sigBaby];
const SHOW: Record<CharId, Clip> = { daddy: E.showDaddy, mommy: E.showMommy, grandma: E.showGrandma, jeremiah: E.showJeremiah, wealth: E.showWealth, frednard: E.showFrednard, favour: E.showFavour, bright: E.showBright, nathan: E.showNathan, robert: E.showRobert };
// variant 0 = the character's own favourite, then the others in order
const CHEER: Clip[] = [E.fistPump, E.soakItIn, E.raiseRoof, E.brushOff, E.hopClap, E.skyPoint];
const CHEER_FAV: Record<CharId, number> = { daddy: 0, mommy: 1, grandma: 5, jeremiah: 3, wealth: 2, frednard: 5, favour: 3, bright: 2, nathan: 4, robert: 4 };
const TAUNT: Clip[] = [E.armsCrossed, E.cantHear, E.fingerWag, E.bringIt, E.brushOff];
const TAUNT_FAV: Record<CharId, number> = { daddy: 3, mommy: 2, grandma: 2, jeremiah: 4, wealth: 4, frednard: 0, favour: 2, bright: 0, nathan: 1, robert: 1 };
const fav = (list: Clip[], f: number, v: number) => list[(f + Math.max(0, v | 0)) % list.length];
const SIMPLE: Partial<Record<ActionId, Clip>> = { ...PLAY, ...DUNK };

export function clipFor(out: Pick, p: PlayerState, def: CharDef, _g: Geo): void {
  const a = p.action, m: MoveDef = MOVES[a]; let clip: Clip | null = null, mirror = p.hand === 'L', t = p.t;
  switch (a) {
    case 'move': break;
    case 'defend': clip = p.variant === 1 ? PLAY.contest : null; break;
    case 'land': clip = out.prev === 'jumper' ? PLAY.landShot : PLAY.land; break;
    case 'threeSixty': clip = DUNK.threeSixty; mirror = p.dir < 0; break;
    case 'signature': clip = SIG[p.variant] ?? SIG[0]; break;
    case 'hesi': clip = p.variant === 1 ? PLAY.pumpFake : PLAY.hesi; break;
    case 'jumper': clip = p.variant === 9 ? PLAY.sigShot : p.variant === 1 ? PLAY.fadeaway : PLAY.jumper; break;
    case 'celebrate': clip = p.variant >= 10 ? E.seatedClap : fav(CHEER, CHEER_FAV[def.id], p.variant); mirror = false; break;
    case 'taunt': clip = fav(TAUNT, TAUNT_FAV[def.id], p.variant); mirror = false; break;
    case 'dejected': clip = E.dejected; mirror = false; break;
    case 'victory': clip = p.variant >= 10 ? E.seatedClap : p.variant ? DANCE[(['power', 'flash', 'grace', 'bounce', 'baby'] as const)[(p.variant - 1) % 5]] : DANCE[def.signature.style]; mirror = false; break;
    case 'defeat': clip = E.defeat; mirror = false; break;
    case 'showcase': clip = p.variant >= 10 ? E.seated : SHOW[def.id]; mirror = false; break;
    default: clip = SIMPLE[a] ?? null; if (SWAPS[a] || a === 'steal' || a === 'shove' || a === 'stumble' || a === 'ankleBreak') mirror = p.dir < 0;
  }
  if (clip && !clip.loop && isFinite(p.dur) && Math.abs(p.dur - m.dur) > 0.02) {
    // stretched or shortened instances keep the key moment in place and scale the recovery
    const key = m.key ?? 0; t = t <= key ? t : key + ((t - key) * (m.dur - key)) / Math.max(0.05, p.dur - key);
  }
  out.clip = clip; out.mirror = mirror; out.t = t;
}
