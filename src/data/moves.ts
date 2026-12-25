// The one table of actions. The sim uses it for timing, animation uses it for posing: keep both in step.
// `dur` = nominal seconds (Infinity = loop). `key` = the moment that matters (release, slam, swipe contact), seconds.
export interface MoveDef { dur: number; key?: number; kind: 'loop' | 'offball' | 'trick' | 'shot' | 'dunk' | 'defense' | 'react' | 'emote'; label?: string; hype?: number }
const M = <T extends Record<string, MoveDef>>(m: T) => m;

export const MOVES = M({
  // loops. Locomotion speed comes from vel; ball handling from hand/dribble
  move:        { dur: Infinity, kind: 'loop' },                   // idle, walk, run, sprint, backpedal: blended from vel vs yaw
  defend:      { dur: Infinity, kind: 'loop' },                   // low stance, slides, hands active
  holdBall:    { dur: Infinity, kind: 'loop' },                   // triple threat, two hands on the ball
  // passing and catching
  pass:        { dur: 0.36, key: 0.13, kind: 'offball' },         // chest pass
  passOop:     { dur: 0.5,  key: 0.2,  kind: 'offball' },         // lob thrown up with both hands
  catch:       { dur: 0.2,  kind: 'offball' },
  pickup:      { dur: 0.34, key: 0.16, kind: 'offball' },         // bend and grab a loose ball
  rebound:     { dur: 0.75, key: 0.32, kind: 'offball' },         // jump, two hands overhead
  // tricks: ball path is authored in sim/ballPaths.ts, bodies in anim. dir mirrors them
  crossover:   { dur: 0.42, kind: 'trick', label: 'CROSSOVER', hype: 0.05 },        // wide low ball swap in front
  betweenLegs: { dur: 0.48, kind: 'trick', label: 'BETWEEN THE LEGS', hype: 0.06 },
  behindBack:  { dur: 0.52, kind: 'trick', label: 'BEHIND THE BACK', hype: 0.07 },
  spin:        { dur: 0.58, kind: 'trick', label: 'SPIN CYCLE', hype: 0.07 },       // full 360 body spin, ball wrapped to the hip
  hesi:        { dur: 0.46, kind: 'trick', label: 'HESITATION', hype: 0.05 },       // rise up fake then explode
  // showboat tricks (turbo + trick): slower, riskier, far more hype
  aroundWorld: { dur: 0.95, kind: 'trick', label: 'AROUND THE WORLD', hype: 0.17 }, // ball circles the waist then the head
  offTheHead:  { dur: 0.9,  key: 0.34, kind: 'trick', label: 'OFF THE HEAD', hype: 0.2 },  // bounced off the defender's head and caught
  fingerSpin:  { dur: 1.05, kind: 'trick', label: 'FINGER SPIN', hype: 0.17 },      // spins on one finger, dropped to dribble
  shakeAndBake:{ dur: 0.9,  kind: 'trick', label: 'SHAKE N BAKE', hype: 0.17 },     // shoulder shimmy with two rapid crosses
  // shots
  jumper:      { dur: 1.0,  key: 0.46, kind: 'shot' },            // key = ideal release
  layup:       { dur: 0.8,  key: 0.42, kind: 'shot' },
  // dunks: key = slam. pos.y arc comes from the sim; after key the player hangs then drops
  dunkOne:     { dur: 1.15, key: 0.56, kind: 'dunk', label: 'ONE HAND JAM', hype: 0.14 },
  dunkTwo:     { dur: 1.2,  key: 0.58, kind: 'dunk', label: 'TWO HAND FLUSH', hype: 0.14 },
  tomahawk:    { dur: 1.25, key: 0.64, kind: 'dunk', label: 'TOMAHAWK', hype: 0.18 },       // ball cocked behind the head
  windmill:    { dur: 1.35, key: 0.74, kind: 'dunk', label: 'WINDMILL', hype: 0.22 },       // straight arm full circle
  threeSixty:  { dur: 1.4,  key: 0.78, kind: 'dunk', label: '360 SLAM', hype: 0.24 },       // body turns 360 in flight (sim turns yaw)
  signature:   { dur: 1.9,  key: 1.15, kind: 'dunk', label: 'SIGNATURE', hype: 0 },         // huge hang time, per character flair
  // defence
  block:       { dur: 0.8,  key: 0.24, kind: 'defense' },
  steal:       { dur: 0.42, key: 0.15, kind: 'defense' },
  shove:       { dur: 0.5,  key: 0.16, kind: 'defense' },          // hip check
  // reactions
  stumble:     { dur: 0.75, kind: 'react' },                       // off balance, keeps feet
  ankleBreak:  { dur: 1.7,  key: 0.45, kind: 'react' },            // legs cross, sits down hard, gets back up
  shotBlocked: { dur: 0.55, kind: 'react' },
  land:        { dur: 0.22, kind: 'react' },
  // emotes (variant picks a style; see anim)
  celebrate:   { dur: 1.7,  kind: 'emote' },
  dejected:    { dur: 1.7,  kind: 'emote' },
  taunt:       { dur: 1.6,  kind: 'emote' },
  victory:     { dur: Infinity, kind: 'emote' },
  defeat:      { dur: Infinity, kind: 'emote' },
  showcase:    { dur: Infinity, kind: 'emote' },                   // character select idle with attitude
});
export type ActionId = keyof typeof MOVES;
export const TRICKS_BASIC: ActionId[] = ['crossover', 'betweenLegs', 'behindBack', 'spin', 'hesi'];
export const TRICKS_SHOW: ActionId[] = ['aroundWorld', 'offTheHead', 'fingerSpin', 'shakeAndBake'];
export const DUNKS: ActionId[] = ['dunkOne', 'dunkTwo', 'tomahawk', 'windmill', 'threeSixty'];
