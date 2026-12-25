// How each family member carries themselves. Multipliers around 1 unless noted; angles in degrees.
import type { CharId } from '../data/roster';
import { RAD } from './math';

export interface Style {
  cadence: number; stride: number; lift: number; strike: number;   // steps
  width: number;       // stance half-width, x hip joint half-width
  toeOut: number;      // rad
  crouch: number;      // how low the ball / defence stance gets
  bounce: number;      // vertical bob
  lean: number;        // running lean
  sway: number;        // hips side to side
  twist: number;       // hip/shoulder counter-rotation
  arms: number;        // arm swing amplitude
  armOut: number;      // rad, clearance of the arms from the body
  elbow: number;       // rad, added elbow bend
  guard: number;       // 0..1 toddler "high guard": arms up and out for balance
  waddle: number;      // 0..1 roll from foot to foot
  groove: number;      // idle bounce to the beat
  head: number;        // head bob / nod
  loose: number;       // follow-through of wrists, shoulders and head
  chestUp: number;     // rad, posture (+ = proud)
  blendH: number;      // x blend half-life: heavy bodies settle slower
  jab: number;         // idle stagger of the feet
}
const D: Style = { cadence: 1, stride: 1, lift: 1, strike: 1, width: 1.25, toeOut: 8 * RAD, crouch: 1, bounce: 1, lean: 1, sway: 1, twist: 1, arms: 1, armOut: 6 * RAD, elbow: 0, guard: 0, waddle: 0, groove: 0.5, head: 1, loose: 1, chestUp: 0, blendH: 1, jab: 0.12 };
export const STYLES: Record<CharId, Style> = {
  daddy:    { ...D, cadence: 0.93, lift: 0.88, width: 1.5, toeOut: 13 * RAD, crouch: 0.85, bounce: 0.8, lean: 0.9, sway: 1.25, twist: 0.85, arms: 0.85, armOut: 14 * RAD, elbow: 6 * RAD, groove: 0.35, head: 0.7, loose: 0.75, chestUp: 3 * RAD, blendH: 1.15 },
  mommy:    { ...D, cadence: 1.02, width: 1.05, toeOut: 6 * RAD, sway: 1.7, twist: 1.2, arms: 0.95, armOut: 7 * RAD, groove: 0.45, head: 0.8, loose: 0.9, chestUp: 5 * RAD, jab: 0.16 },
  grandma:  { ...D, cadence: 1.02, stride: 0.95, lift: 0.75, width: 1.2, toeOut: 11 * RAD, crouch: 0.72, bounce: 0.65, lean: 0.7, sway: 1.35, twist: 0.8, arms: 0.7, armOut: 11 * RAD, elbow: 14 * RAD, groove: 0.4, head: 0.6, loose: 0.7, chestUp: 3 * RAD, blendH: 1.1 },
  jeremiah: { ...D, cadence: 0.96, stride: 1.04, bounce: 1.15, sway: 1.05, arms: 1.1, armOut: 8 * RAD, groove: 0.8, head: 1.1, loose: 1.2, chestUp: 2 * RAD, jab: 0.15 },
  wealth:   { ...D, cadence: 0.97, stride: 1.03, bounce: 1.05, sway: 1.1, twist: 1.15, arms: 1.05, groove: 0.7, head: 1.15, loose: 1.25, chestUp: 1 * RAD, jab: 0.17 },
  frednard: { ...D, cadence: 0.95, stride: 1.06, bounce: 1.1, arms: 1.1, groove: 0.6, head: 0.9, loose: 1.15, chestUp: 5 * RAD, jab: 0.14 },
  favour:   { ...D, cadence: 1.03, bounce: 1.1, sway: 1.35, twist: 1.2, armOut: 6 * RAD, groove: 0.8, head: 1.15, loose: 1.15, chestUp: 3 * RAD },
  bright:   { ...D, cadence: 1.04, lift: 1.1, bounce: 1.25, lean: 1.1, arms: 1.15, armOut: 8 * RAD, groove: 0.85, head: 1.1, loose: 1.2, chestUp: 3 * RAD, blendH: 0.95 },
  nathan:   { ...D, cadence: 0.98, lift: 1.05, width: 1.45, toeOut: 12 * RAD, crouch: 0.7, bounce: 1.4, lean: 0.95, sway: 1.7, twist: 1.35, arms: 1.15, armOut: 20 * RAD, elbow: 12 * RAD, guard: 0.35, waddle: 0.55, groove: 1, head: 1.35, loose: 1.3, chestUp: 5 * RAD, jab: 0.1 },
  robert:   { ...D, cadence: 0.92, lift: 1.0, strike: 0.5, width: 1.75, toeOut: 17 * RAD, crouch: 0.5, bounce: 1.5, lean: 0.8, sway: 2.2, twist: 1.5, arms: 0.8, armOut: 28 * RAD, elbow: 25 * RAD, guard: 1, waddle: 1, groove: 1, head: 1.6, loose: 1.5, chestUp: 7 * RAD, jab: 0.05 },
};

/** Skull half width, then how far headwear or hair stands off it in front and behind. Shares of headH, from src/characters/head (people.ts, wear.ts). */
export const HEADS: Record<CharId, readonly [number, number, number]> = {
  daddy: [0.345, 0, 0], mommy: [0.335, 0.04, 0.055], grandma: [0.333, 0.03, 0.05], jeremiah: [0.336, 0.04, 0.05], wealth: [0.328, 0.09, 0.12],
  frednard: [0.338, 0.01, 0.01], favour: [0.338, 0.02, 0.15], bright: [0.356, 0.01, 0.02], nathan: [0.388, 0.06, 0.08], robert: [0.402, 0, 0],
};
