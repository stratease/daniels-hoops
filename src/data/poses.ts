// Personality poses: what each family member does when nobody needs the ball. One table shared by animation (clips), the pose director
// (src/game/poses.ts: when, props, words, effects, sounds) and the bubbles. The simulation knows nothing about any of this.
import type { CharId } from './roster';

export type PropId = 'phone' | 'coffee' | 'cane' | 'biscuit' | 'packet' | 'mirror' | 'choco' | 'babyBottle' | 'tablet' | 'spatula' | 'slipper';
/** What the screen of a phone or tablet shows. */
export type ScreenId = 'off' | 'edit' | 'post' | 'camera' | 'views' | 'dead' | 'chart' | 'call' | 'cartoon';
/** Effects near a hand, the head or the whole body. Drawn by src/render/posefx.ts. */
export type PoseFx = 'glow' | 'sparkle' | 'flash' | 'hearts' | 'likes' | 'edit' | 'forexUp' | 'forexDown' | 'steam' | 'splash' | 'crumbs' | 'notes' | 'burp' | 'milk' | 'cash' | 'crown' | 'zzz' | 'dust';
export type PoseCue = 'sip' | 'gulp' | 'toss' | 'boost' | 'tap' | 'swipe' | 'shutter' | 'post' | 'beep' | 'lowBattery' | 'cash' | 'fall' | 'sparkle' | 'crunch' | 'rustle' | 'burp' | 'giggle' | 'jingle' | 'cane' | 'whoosh' | 'kiss' | 'snap' | 'pop';
/**
 * select = character select and results; cheer = after a basket (the payoff must come early); idle = waiting for the restart or on the sideline;
 * sit = also works from the waist up on the bench; walk = arms only, carried on while walking back.
 */
export type PoseWhen = 'select' | 'cheer' | 'idle' | 'sit' | 'walk';
export interface PropUse {
  id: PropId; hand: 'L' | 'R';
  /** Seconds it is in the hand. It grows out of the palm at `from` and shrinks away at `to`. */
  from: number; to: number;
  /** Thrown at `to`: velocity in the character's own space (left, up, forward), metres per second. */
  throw?: [number, number, number];
  /** Screens over time, first entry from the start. */
  screen?: [number, ScreenId][];
  /** Another size than normal, x. */
  size?: number;
}
export interface PoseDef {
  char: CharId; dur: number; when: PoseWhen[]; props?: PropUse[];
  /** Words in the bubble: one is picked. `sayAt` = seconds, stays up `sayFor` (default 2.1). */
  say?: string[]; sayAt?: number; sayFor?: number;
  fx?: { t: number; k: PoseFx; at: 'handL' | 'handR' | 'head' | 'mouth' | 'body' }[];
  sfx?: [number, PoseCue][];
  /** Walk on the select stage: [seconds, left, forward, turn in degrees] in the character's own space. */
  path?: [number, number, number, number][];
}
const P = <T extends Record<string, PoseDef>>(p: T) => p;

// The first pose of each person is the one the family knows them for: it comes first and most often.
export const POSES = P({
  // ---------- Daddy: coffee ----------
  dadRocket: { char: 'daddy', dur: 4.4, when: ['select', 'cheer'], props: [{ id: 'coffee', hand: 'R', from: 0.1, to: 1.75, throw: [-1.6, 3.4, -2.4] }], say: ['Rocket fuel!'], sayAt: 2.0, sfx: [[0.75, 'sip'], [1.75, 'toss'], [2.05, 'boost']], fx: [{ t: 0.3, k: 'steam', at: 'handR' }, { t: 2.05, k: 'glow', at: 'body' }] },
  dadDouble: { char: 'daddy', dur: 4.6, when: ['select', 'idle'], props: [{ id: 'coffee', hand: 'L', from: 0.1, to: 3.9 }, { id: 'coffee', hand: 'R', from: 0.1, to: 3.9 }], say: ['Double shot.', 'One for each hand.'], sayAt: 2.6, sfx: [[0.8, 'sip'], [1.9, 'gulp']], fx: [{ t: 0.3, k: 'steam', at: 'handL' }] },
  dadSmooth: { char: 'daddy', dur: 4.2, when: ['select', 'idle'], props: [{ id: 'coffee', hand: 'R', from: 0.1, to: 3.9 }], say: ['Ahh. Smooth.'], sayAt: 2.3, sfx: [[1.4, 'sip']], fx: [{ t: 0.3, k: 'steam', at: 'handR' }] },
  dadGrill: { char: 'daddy', dur: 3.8, when: ['select', 'cheer', 'idle'], props: [{ id: 'spatula', hand: 'R', from: 0.05, to: 3.5 }], say: ['Order up!', 'Low and slow...'], sayAt: 1.65, sfx: [[0.84, 'whoosh'], [1.42, 'tap'], [1.75, 'cash']] },
  dadFlex: { char: 'daddy', dur: 3.4, when: ['select', 'cheer'], say: ['Dad strength!'], sayAt: 0.9, sfx: [[0.6, 'boost'], [2.1, 'boost']], fx: [{ t: 0.7, k: 'glow', at: 'body' }] },
  // ---------- Mommy: beauty queen ----------
  momQueen: { char: 'mommy', dur: 4.6, when: ['select', 'cheer'], say: ['Crown me.', 'Red Queen.'], sayAt: 1.6, sfx: [[0.5, 'sparkle'], [1.5, 'shutter']], fx: [{ t: 0.5, k: 'glow', at: 'body' }, { t: 0.9, k: 'sparkle', at: 'head' }, { t: 1.5, k: 'crown', at: 'head' }, { t: 2.4, k: 'sparkle', at: 'body' }] },
  momClock: { char: 'mommy', dur: 3.2, when: ['select', 'cheer', 'idle'], say: ['Clock it!'], sayAt: 0.6, sayFor: 1.9, sfx: [[0.62, 'snap'], [0.86, 'snap'], [1.1, 'snap'], [2.06, 'snap']], fx: [{ t: 0.62, k: 'sparkle', at: 'handR' }] },
  momWave: { char: 'mommy', dur: 4.4, when: ['select', 'idle', 'cheer'], say: ['Thank you! Thank you!'], sayAt: 0.9, sfx: [[0.4, 'sparkle']], fx: [{ t: 0.4, k: 'glow', at: 'body' }, { t: 1.6, k: 'sparkle', at: 'handR' }] },
  momKiss: { char: 'mommy', dur: 3.4, when: ['select', 'idle', 'cheer'], say: ['Mwah!'], sayAt: 1.0, sfx: [[1.0, 'kiss']], fx: [{ t: 1.05, k: 'hearts', at: 'handR' }, { t: 1.2, k: 'sparkle', at: 'head' }] },
  momTwirl: { char: 'mommy', dur: 4.2, when: ['select'], say: ['Flawless.'], sayAt: 2.2, path: [[0, 0, 0, 0], [0.32, 0, 0, -14], [1.9, 0, 0, 360], [4.2, 0, 0, 360]], sfx: [[0.4, 'whoosh'], [1.9, 'sparkle']], fx: [{ t: 0.5, k: 'sparkle', at: 'body' }, { t: 1.9, k: 'glow', at: 'body' }, { t: 2.1, k: 'crown', at: 'head' }] },
  momHair: { char: 'mommy', dur: 3.6, when: ['select', 'idle'], say: ["Because I said so."], sayAt: 1.5, sfx: [[0.8, 'whoosh']], fx: [{ t: 1.0, k: 'sparkle', at: 'head' }] },
  // ---------- Grandma: walking stick ----------
  graMbakara: { char: 'grandma', dur: 3.8, when: ['select', 'cheer', 'idle', 'sit'], props: [{ id: 'cane', hand: 'R', from: 0.08, to: 3.6 }], say: ['Etin mbakara!'], sayAt: 0.7, sayFor: 2.4, sfx: [[0.3, 'cane'], [1.9, 'cane']] },
  graStroll: { char: 'grandma', dur: 6.4, when: ['select'], props: [{ id: 'cane', hand: 'R', from: 0.08, to: 6.2 }], say: ['Slowly, slowly.'], sayAt: 2.2, path: [[0, 0, 0, 0], [0.55, 0, 0, 80], [2.5, 0.55, 0.05, 82], [3.3, 0.55, 0.05, -90], [5.25, 0, 0, -90], [5.85, 0, 0, 0], [6.4, 0, 0, 0]], sfx: [[0.9, 'cane'], [1.7, 'cane'], [2.5, 'cane'], [3.6, 'cane'], [4.4, 'cane']] },
  graWalk: { char: 'grandma', dur: 5, when: ['walk'], props: [{ id: 'cane', hand: 'R', from: 0.08, to: 4.8 }], say: ['I am coming!', 'Slowly, slowly.'], sayAt: 0.5 },
  graPoint: { char: 'grandma', dur: 3.8, when: ['select', 'cheer'], props: [{ id: 'cane', hand: 'R', from: 0.08, to: 3.6 }], say: ['I taught you that!'], sayAt: 1.0, sfx: [[0.55, 'whoosh'], [2.6, 'cane']] },
  graLean: { char: 'grandma', dur: 4.4, when: ['select', 'idle', 'sit'], props: [{ id: 'cane', hand: 'R', from: 0.08, to: 4.2 }], say: ['Hmm! Children.'], sayAt: 1.3, sfx: [[0.3, 'cane']] },
  graSlipper: { char: 'grandma', dur: 3.8, when: ['select', 'cheer', 'sit'], props: [{ id: 'slipper', hand: 'R', from: 0.3, to: 3.5 }], say: ["Don't make me use it!"], sayAt: 0.9, sfx: [[0.8, 'whoosh']] },
  // ---------- Jeremiah: edits and posts ----------
  jerPost: { char: 'jeremiah', dur: 4.8, when: ['select', 'cheer', 'idle'], props: [{ id: 'phone', hand: 'L', from: 0.1, to: 4.5, screen: [[0, 'edit'], [2.0, 'post']] }], say: ['And... posted!', 'Quick edit. Posted!'], sayAt: 2.1, sfx: [[0.6, 'swipe'], [0.95, 'swipe'], [1.3, 'tap'], [2.0, 'post']], fx: [{ t: 0.5, k: 'edit', at: 'handL' }, { t: 2.05, k: 'likes', at: 'handL' }] },
  jerSelfie: { char: 'jeremiah', dur: 3.6, when: ['select', 'cheer', 'idle'], props: [{ id: 'phone', hand: 'L', from: 0.05, to: 3.3, screen: [[0, 'camera']] }], say: ["That's the thumbnail."], sayAt: 1.5, sfx: [[1.2, 'shutter'], [1.95, 'shutter']], fx: [{ t: 1.2, k: 'flash', at: 'handL' }, { t: 1.95, k: 'flash', at: 'handL' }] },
  jerDance: { char: 'jeremiah', dur: 5.2, when: ['select'], props: [{ id: 'phone', hand: 'R', from: 0.05, to: 5, screen: [[0, 'camera']] }], say: ['Run it back!'], sayAt: 2.4, sfx: [[0.3, 'beep']], fx: [{ t: 1.0, k: 'notes', at: 'head' }] },
  jerViews: { char: 'jeremiah', dur: 3.8, when: ['select', 'idle'], props: [{ id: 'phone', hand: 'R', from: 0.05, to: 3.6, screen: [[0, 'views']] }], say: ['A million views?!'], sayAt: 0.9, sfx: [[0.8, 'post']], fx: [{ t: 0.9, k: 'likes', at: 'handR' }] },
  jerFresh: { char: 'jeremiah', dur: 3.2, when: ['select', 'cheer'], say: ['Fresh.'], sayAt: 1.1, sfx: [[1.15, 'sparkle'], [2.1, 'swipe'], [2.4, 'swipe']], fx: [{ t: 1.2, k: 'sparkle', at: 'head' }] },
  // ---------- Wealth: style ----------
  weaMirror: { char: 'wealth', dur: 4.8, when: ['select', 'cheer', 'idle'], props: [{ id: 'mirror', hand: 'L', from: 0.1, to: 4.4 }], say: ['Too clean.', 'Looking expensive.'], sayAt: 2.2, sfx: [[2.0, 'sparkle']], fx: [{ t: 2.0, k: 'sparkle', at: 'handL' }] },
  weaModel: { char: 'wealth', dur: 4.6, when: ['select'], say: ['Get my angles.'], sayAt: 1.0, sfx: [[0.7, 'shutter'], [1.9, 'shutter'], [3.1, 'shutter']], fx: [{ t: 0.7, k: 'flash', at: 'body' }, { t: 1.9, k: 'flash', at: 'body' }, { t: 3.1, k: 'flash', at: 'body' }] },
  weaDrip: { char: 'wealth', dur: 3.4, when: ['select', 'cheer', 'idle'], say: ['Drip check.'], sayAt: 0.9, sfx: [[0.42, 'swipe'], [0.68, 'swipe'], [1.3, 'sparkle']], fx: [{ t: 1.3, k: 'sparkle', at: 'head' }] },
  weaMoney: { char: 'wealth', dur: 3.6, when: ['select', 'cheer'], say: ['All net. No tax.'], sayAt: 0.8, sfx: [[0.6, 'cash']], fx: [{ t: 0.6, k: 'cash', at: 'handL' }] },
  weaShoe: { char: 'wealth', dur: 3.8, when: ['select', 'idle'], say: ['Fresh pair.'], sayAt: 0.9, sfx: [[0.8, 'sparkle'], [2.05, 'swipe'], [2.21, 'swipe']], fx: [{ t: 2.05, k: 'dust', at: 'handR' }, { t: 2.8, k: 'sparkle', at: 'head' }] },
  // ---------- Frednard: phone battery and trading ----------
  freBattery: { char: 'frednard', dur: 4.4, when: ['select', 'idle', 'cheer'], props: [{ id: 'phone', hand: 'R', from: 0.1, to: 4.1, screen: [[0, 'dead']] }], say: ['My battery died.'], sayAt: 1.95, sayFor: 2.1, sfx: [[0.75, 'lowBattery'], [1.13, 'tap'], [1.33, 'tap']] },
  freForex: { char: 'frednard', dur: 5.4, when: ['select', 'cheer', 'idle'], props: [{ id: 'phone', hand: 'L', from: 0.1, to: 5.1, screen: [[0, 'chart']] }], say: ['Buy the dip!', 'Green candles only.'], sayAt: 2.6, sfx: [[0.7, 'tap'], [1.2, 'tap'], [1.7, 'tap'], [2.6, 'cash']], fx: [{ t: 0.45, k: 'forexUp', at: 'handL' }] },
  freCrash: { char: 'frednard', dur: 5, when: ['select', 'idle'], props: [{ id: 'phone', hand: 'L', from: 0.1, to: 4.7, screen: [[0, 'chart']] }], say: ["It's fine. I'm holding."], sayAt: 2.4, sayFor: 2.3, sfx: [[0.7, 'tap'], [1.5, 'fall']], fx: [{ t: 0.45, k: 'forexDown', at: 'handL' }] },
  freCall: { char: 'frednard', dur: 3.8, when: ['select', 'idle'], props: [{ id: 'phone', hand: 'R', from: 0.05, to: 3.6, screen: [[0, 'call']] }], say: ['Sell! No, buy! BUY!'], sayAt: 0.7, sayFor: 2.4, sfx: [[0.3, 'beep'], [0.78, 'whoosh'], [2.05, 'whoosh'], [2.45, 'cash']], fx: [{ t: 2.45, k: 'cash', at: 'handL' }] },
  freCollar: { char: 'frednard', dur: 3.2, when: ['select', 'cheer'], say: ['Dressed to kill.'], sayAt: 1.0, sfx: [[0.42, 'swipe'], [0.74, 'snap'], [1.95, 'snap']], fx: [{ t: 2.0, k: 'sparkle', at: 'head' }] },
  // ---------- Favour: innocent ----------
  favWave: { char: 'favour', dur: 3.6, when: ['select', 'cheer', 'idle'], say: ['Hi!', 'Hiii!'], sayAt: 0.6 },
  favWho: { char: 'favour', dur: 3.8, when: ['select', 'cheer', 'idle'], say: ['Who, me?'], sayAt: 1.0 },
  favHeart: { char: 'favour', dur: 3.8, when: ['select', 'cheer'], say: ['Love you! Still winning.'], sayAt: 0.9, sayFor: 2.4, sfx: [[0.8, 'sparkle']], fx: [{ t: 0.8, k: 'hearts', at: 'handR' }] },
  favShy: { char: 'favour', dur: 3.6, when: ['select', 'idle'], say: ['Hehe!'], sayAt: 0.9, sfx: [[0.8, 'giggle']] },
  favCurtsy: { char: 'favour', dur: 3.4, when: ['select', 'cheer'], say: ['Thank youuu!'], sayAt: 1.0, fx: [{ t: 1.0, k: 'sparkle', at: 'body' }] },
  // ---------- Bright: biscuits ----------
  briBiscuit: { char: 'bright', dur: 4.4, when: ['select', 'cheer', 'idle'], props: [{ id: 'packet', hand: 'L', from: 0.05, to: 4.1 }, { id: 'biscuit', hand: 'R', from: 0.55, to: 2.3 }], say: ['Mmm. Biscuits!', 'Biscuit time.'], sayAt: 1.8, sfx: [[0.45, 'rustle'], [1.25, 'crunch'], [1.75, 'crunch'], [2.2, 'crunch']], fx: [{ t: 1.25, k: 'crumbs', at: 'mouth' }, { t: 1.75, k: 'crumbs', at: 'mouth' }, { t: 2.2, k: 'crumbs', at: 'mouth' }] },
  briDouble: { char: 'bright', dur: 4.4, when: ['select', 'idle'], props: [{ id: 'biscuit', hand: 'L', from: 0.05, to: 2.9 }, { id: 'biscuit', hand: 'R', from: 0.05, to: 2.4 }], say: ['One more.', 'Two is one biscuit.'], sayAt: 2.7, sfx: [[0.8, 'crunch'], [1.35, 'crunch'], [1.9, 'crunch'], [2.4, 'crunch'], [2.9, 'crunch']], fx: [{ t: 0.8, k: 'crumbs', at: 'mouth' }, { t: 1.35, k: 'crumbs', at: 'mouth' }, { t: 1.9, k: 'crumbs', at: 'mouth' }] },
  briOffer: { char: 'bright', dur: 4.4, when: ['select', 'cheer'], props: [{ id: 'biscuit', hand: 'R', from: 0.05, to: 2.9 }], say: ['Want one? ...Nope!'], sayAt: 0.6, sayFor: 2.6, sfx: [[1.55, 'whoosh'], [2.0, 'crunch'], [2.5, 'crunch'], [2.9, 'crunch']], fx: [{ t: 2.0, k: 'crumbs', at: 'mouth' }, { t: 2.5, k: 'crumbs', at: 'mouth' }, { t: 2.9, k: 'crumbs', at: 'mouth' }] },
  briCool: { char: 'bright', dur: 3.2, when: ['select', 'cheer'], say: ['Lights out.'], sayAt: 0.8, sfx: [[0.7, 'snap']], fx: [{ t: 0.7, k: 'flash', at: 'handR' }] },
  // ---------- Nathan: songs, chocolate milk, cartoons ----------
  natAbc: { char: 'nathan', dur: 4.6, when: ['select', 'cheer', 'idle', 'sit'], say: ['A B C D E F G...'], sayAt: 0.4, sayFor: 3.4, sfx: [[0.4, 'jingle']], fx: [{ t: 0.4, k: 'notes', at: 'head' }, { t: 1.6, k: 'notes', at: 'head' }, { t: 2.8, k: 'notes', at: 'head' }] },
  natChoco: { char: 'nathan', dur: 4.4, when: ['select', 'cheer', 'idle', 'sit'], props: [{ id: 'choco', hand: 'R', from: 0.05, to: 4.1 }], say: ['Choco milk!'], sayAt: 2.5, sfx: [[0.8, 'gulp'], [1.3, 'gulp'], [1.8, 'gulp']] },
  natTablet: { char: 'nathan', dur: 6.6, when: ['select', 'idle', 'sit'], props: [{ id: 'tablet', hand: 'L', from: 0.05, to: 6.3, screen: [[0, 'cartoon']] }], say: ['Again! Again!'], sayAt: 3.7, sfx: [[0.5, 'jingle'], [3.3, 'giggle']], fx: [{ t: 0.8, k: 'notes', at: 'handL' }, { t: 2.6, k: 'notes', at: 'handL' }] },
  natMix: { char: 'nathan', dur: 5, when: ['select', 'sit'], props: [{ id: 'choco', hand: 'R', from: 0.05, to: 4.7 }], say: ['...H I J K... MILK!'], sayAt: 1.7, sayFor: 2.8, sfx: [[0.6, 'gulp'], [1.1, 'gulp'], [1.8, 'jingle']], fx: [{ t: 1.8, k: 'notes', at: 'head' }, { t: 2.9, k: 'splash', at: 'handR' }] },
  // ---------- Robert: baby bottle ----------
  robMilk: { char: 'robert', dur: 4.6, when: ['select', 'cheer', 'idle', 'sit'], props: [{ id: 'babyBottle', hand: 'R', from: 0.05, to: 4.3 }], say: ['Mmmm!'], sayAt: 2.65, sayFor: 1.4, sfx: [[0.7, 'gulp'], [1.2, 'gulp'], [1.7, 'gulp'], [2.2, 'gulp']], fx: [{ t: 2.9, k: 'milk', at: 'mouth' }] },
  robBurp: { char: 'robert', dur: 4.6, when: ['select', 'cheer', 'idle', 'sit'], props: [{ id: 'babyBottle', hand: 'R', from: 0.05, to: 4.3 }], say: ['BUUURP!'], sayAt: 1.9, sayFor: 1.7, sfx: [[0.6, 'gulp'], [1.0, 'gulp'], [1.9, 'burp'], [3.0, 'giggle']], fx: [{ t: 1.95, k: 'burp', at: 'mouth' }] },
  robShake: { char: 'robert', dur: 3.8, when: ['select', 'cheer', 'sit'], props: [{ id: 'babyBottle', hand: 'R', from: 0.05, to: 3.5 }], say: ['More!'], sayAt: 0.8, sfx: [[0.6, 'pop'], [1.4, 'pop'], [2.2, 'pop']], fx: [{ t: 0.7, k: 'milk', at: 'handR' }, { t: 1.6, k: 'milk', at: 'handR' }] },
  robNap: { char: 'robert', dur: 4.4, when: ['select', 'idle', 'sit'], say: ['Nap time is over.'], sayAt: 2.3, fx: [{ t: 0.5, k: 'zzz', at: 'head' }] },
});
export type PoseId = keyof typeof POSES;
export const POSE_IDS = Object.keys(POSES) as PoseId[];
export const pose = (id: PoseId): PoseDef => POSES[id];
/** Everybody's poses, favourite first. */
export const POSES_OF = {} as Record<CharId, PoseId[]>;
for (const id of POSE_IDS) (POSES_OF[pose(id).char] ??= []).push(id);

/** Real sizes in metres before `size`: r = half width of the grip, h = height. Bottles follow the small hands that hold them. */
export const PROP_SIZE: Record<PropId, { r: number; h: number }> = {
  phone: { r: 0.045, h: 0.185 }, coffee: { r: 0.045, h: 0.135 }, cane: { r: 0.014, h: 0.86 }, biscuit: { r: 0.034, h: 0.068 }, packet: { r: 0.034, h: 0.15 }, mirror: { r: 0.013, h: 0.3 },
  choco: { r: 0.034, h: 0.17 }, babyBottle: { r: 0.028, h: 0.14 }, tablet: { r: 0.12, h: 0.165 }, spatula: { r: 0.012, h: 0.4 }, slipper: { r: 0.04, h: 0.25 },
};
