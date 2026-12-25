// The family. Body numbers drive the rig AND the simulation's reach; `look` is the sculptor's brief, written from the photos.
export type CharId = 'daddy' | 'mommy' | 'grandma' | 'jeremiah' | 'wealth' | 'frednard' | 'favour' | 'bright' | 'nathan' | 'robert';
export type OutfitId = 'signature' | 'jersey' | 'special';
export const CHAR_IDS: CharId[] = ['daddy', 'mommy', 'grandma', 'jeremiah', 'wealth', 'frednard', 'favour', 'bright', 'nathan', 'robert'];

export interface Body {
  height: number;      // sole to crown (no hair, no shoes sole)
  headH: number;       // chin to crown
  hipY: number;        // height of the hip joints (fraction of height)
  shoulderY: number;   // height of the shoulder joints (fraction)
  shoulderW: number;   // joint to joint, metres
  hipW: number;        // hip joint to hip joint, metres
  armLen: number;      // shoulder joint to wrist, metres
  handLen: number;     // wrist to middle fingertip, metres
  bulk: number;        // 0.7 slim .. 1.3 heavy: limb and torso thickness multiplier
  belly: number;       // 0..1
}
/** 1..10 */
export interface Stats { speed: number; handles: number; shooting: number; dunk: number; defense: number; power: number }
export interface CharDef {
  id: CharId; name: string; nickname: string; number: number; tagline: string;
  color: string;       // personal accent for UI
  body: Body; stats: Stats;
  signature: { name: string; style: 'power' | 'flash' | 'grace' | 'bounce' | 'baby'; fx: string };
}

export const ROSTER: Record<CharId, CharDef> = {
  daddy: { id: 'daddy', name: 'Daddy', nickname: 'BIG BBQ', number: 1, tagline: 'Low and slow, then BOOM.', color: '#e4572e',
    body: { height: 1.80, headH: 0.286, hipY: 0.505, shoulderY: 0.795, shoulderW: 0.41, hipW: 0.2, armLen: 0.56, handLen: 0.19, bulk: 1.18, belly: 0.7 },
    stats: { speed: 5, handles: 5, shooting: 7, dunk: 8, defense: 8, power: 10 },
    signature: { name: 'THE GRILL MASTER', style: 'power', fx: 'fire' } },
  mommy: { id: 'mommy', name: 'Mommy', nickname: 'RED QUEEN', number: 7, tagline: "Because I said so. That's why.", color: '#e02b3c',
    body: { height: 1.70, headH: 0.274, hipY: 0.52, shoulderY: 0.798, shoulderW: 0.345, hipW: 0.21, armLen: 0.52, handLen: 0.175, bulk: 1.02, belly: 0.15 },
    stats: { speed: 8, handles: 9, shooting: 9, dunk: 7, defense: 8, power: 7 },
    signature: { name: 'CROWN ME', style: 'grace', fx: 'crown' } },
  grandma: { id: 'grandma', name: 'Grandma', nickname: 'THE O.G.', number: 60, tagline: 'I taught them everything. Not everything I know.', color: '#f2b705',
    body: { height: 1.60, headH: 0.264, hipY: 0.505, shoulderY: 0.794, shoulderW: 0.35, hipW: 0.215, armLen: 0.5, handLen: 0.17, bulk: 1.1, belly: 0.35 },
    stats: { speed: 5, handles: 8, shooting: 10, dunk: 6, defense: 7, power: 7 },
    signature: { name: 'SLIPPER SLAM', style: 'power', fx: 'slipper' } },
  jeremiah: { id: 'jeremiah', name: 'Jeremiah', nickname: 'SMOOTH J', number: 23, tagline: 'Fresh out the shower, straight to the rim.', color: '#3fa7d6',
    body: { height: 1.84, headH: 0.275, hipY: 0.525, shoulderY: 0.804, shoulderW: 0.41, hipW: 0.19, armLen: 0.59, handLen: 0.2, bulk: 1.05, belly: 0 },
    stats: { speed: 8, handles: 8, shooting: 7, dunk: 10, defense: 7, power: 8 },
    signature: { name: 'STEAM ROLLER', style: 'flash', fx: 'steam' } },
  wealth: { id: 'wealth', name: 'Wealth', nickname: 'MONEY', number: 100, tagline: 'All net. No tax.', color: '#d9a441',
    body: { height: 1.81, headH: 0.272, hipY: 0.525, shoulderY: 0.805, shoulderW: 0.4, hipW: 0.185, armLen: 0.58, handLen: 0.195, bulk: 0.98, belly: 0 },
    stats: { speed: 8, handles: 10, shooting: 8, dunk: 8, defense: 6, power: 6 },
    signature: { name: 'MAKE IT RAIN', style: 'flash', fx: 'cash' } },
  frednard: { id: 'frednard', name: 'Frednard', nickname: 'FRED THE THREAD', number: 11, tagline: 'Dressed to kill. Built to jam.', color: '#6fb1e0',
    body: { height: 1.85, headH: 0.272, hipY: 0.53, shoulderY: 0.805, shoulderW: 0.415, hipW: 0.185, armLen: 0.6, handLen: 0.2, bulk: 0.98, belly: 0 },
    stats: { speed: 9, handles: 7, shooting: 8, dunk: 9, defense: 9, power: 7 },
    signature: { name: 'COLLAR POP', style: 'grace', fx: 'lightning' } },
  favour: { id: 'favour', name: 'Favour', nickname: '0% INTERESTED', number: 0, tagline: 'No interest. No chance. Don\'t bother.', color: '#f6c324',
    body: { height: 1.44, headH: 0.242, hipY: 0.52, shoulderY: 0.795, shoulderW: 0.29, hipW: 0.155, armLen: 0.455, handLen: 0.155, bulk: 0.8, belly: 0 },
    stats: { speed: 9, handles: 9, shooting: 8, dunk: 6, defense: 8, power: 4 },
    signature: { name: 'NOT INTERESTED', style: 'flash', fx: 'stars' } },
  bright: { id: 'bright', name: 'Bright', nickname: 'LIL LIGHTNING', number: 8, tagline: 'Arms crossed. Ankles broken.', color: '#2f6fd0',
    body: { height: 1.30, headH: 0.238, hipY: 0.505, shoulderY: 0.782, shoulderW: 0.265, hipW: 0.145, armLen: 0.41, handLen: 0.142, bulk: 0.8, belly: 0.05 },
    stats: { speed: 10, handles: 9, shooting: 7, dunk: 5, defense: 9, power: 4 },
    signature: { name: 'LIGHTS OUT', style: 'bounce', fx: 'light' } },
  nathan: { id: 'nathan', name: 'Nathan', nickname: 'CURLY CANNON', number: 3, tagline: 'Can\'t hear you. Too busy scoring.', color: '#12947f',
    body: { height: 1.02, headH: 0.245, hipY: 0.43, shoulderY: 0.722, shoulderW: 0.225, hipW: 0.13, armLen: 0.3, handLen: 0.115, bulk: 0.98, belly: 0.35 },
    stats: { speed: 9, handles: 7, shooting: 7, dunk: 9, defense: 6, power: 5 },
    signature: { name: 'TODDLER TANTRUM', style: 'bounce', fx: 'toys' } },
  robert: { id: 'robert', name: 'Robert', nickname: 'BABY BOOM', number: 9, tagline: 'Nap time is over.', color: '#f08a1d',
    body: { height: 0.80, headH: 0.236, hipY: 0.37, shoulderY: 0.668, shoulderW: 0.19, hipW: 0.12, armLen: 0.225, handLen: 0.09, bulk: 1.12, belly: 0.55 },
    stats: { speed: 7, handles: 6, shooting: 6, dunk: 10, defense: 5, power: 9 },
    signature: { name: 'BABY BOOM', style: 'baby', fx: 'rattle' } },
};
