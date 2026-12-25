// Per-court look: exposure, bloom, grade, rim colour and a tiny environment used for reflections and fill.
import type { CourtId } from '../core/types';

export type LookId = CourtId | 'menu';
type C3 = [number, number, number];
export interface Look {
  exposure: number;
  bloom: { strength: number; threshold: number; knee: number };
  grade: { sat: number; contrast: number; pivot: number; shadows: C3; highs: C3; gain: C3; vignette: number; vigTint: C3; grain: number };
  rim: { color: string; strength: number };
  /** Environment gradient plus soft light cards (direction, angular size, colour * intensity). */
  env: { top: C3; mid: C3; low: C3; ground: C3; cards: { d: C3; size: number; c: C3 }[]; intensity: number };
}

export const LOOKS: Record<LookId, Look> = {
  lagos: {
    exposure: 1.02,
    bloom: { strength: 0.5, threshold: 1.05, knee: 0.45 },
    grade: { sat: 1.05, contrast: 1.07, pivot: 0.42, shadows: [0.0, 0.01, 0.032], highs: [0.014, 0.004, -0.016], gain: [1.0, 1.0, 0.99], vignette: 0.3, vigTint: [0.25, 0.1, 0.08], grain: 0.012 },
    rim: { color: '#ffc37a', strength: 0.85 },
    env: { top: [0.35, 0.55, 0.85], mid: [1.25, 0.85, 0.5], low: [1.5, 0.75, 0.32], ground: [0.32, 0.2, 0.13], intensity: 0.42,
      cards: [{ d: [-0.75, 0.42, 0.4], size: 0.2, c: [14, 8.5, 4] }, { d: [0.7, 0.35, -0.7], size: 0.35, c: [1.8, 1.2, 0.9] }] },
  },
  rooftop: {
    exposure: 1.04,
    bloom: { strength: 0.8, threshold: 1.0, knee: 0.5 },
    grade: { sat: 1.12, contrast: 1.12, pivot: 0.38, shadows: [0.006, 0.0, 0.035], highs: [0.012, 0.0, 0.006], gain: [1.0, 1.0, 1.03], vignette: 0.38, vigTint: [0.03, 0.0, 0.1], grain: 0.018 },
    rim: { color: '#8fbcff', strength: 1.05 },
    env: { top: [0.03, 0.04, 0.1], mid: [0.12, 0.09, 0.26], low: [0.3, 0.14, 0.38], ground: [0.05, 0.05, 0.09], intensity: 0.7,
      cards: [{ d: [-0.6, 0.7, 0.4], size: 0.16, c: [12, 11, 9.5] }, { d: [0.75, 0.2, -0.6], size: 0.3, c: [0.5, 3.2, 5] }, { d: [-0.8, 0.12, -0.6], size: 0.32, c: [5, 0.7, 3] }] },
  },
  xmas: {
    exposure: 1.05,
    bloom: { strength: 0.72, threshold: 1.0, knee: 0.5 },
    grade: { sat: 1.1, contrast: 1.08, pivot: 0.4, shadows: [0.0, 0.006, 0.04], highs: [0.028, 0.008, -0.028], gain: [1.0, 1.0, 1.0], vignette: 0.36, vigTint: [0.02, 0.03, 0.12], grain: 0.012 },
    rim: { color: '#a6c6ff', strength: 0.95 },
    env: { top: [0.08, 0.14, 0.38], mid: [0.22, 0.26, 0.55], low: [0.6, 0.38, 0.42], ground: [0.3, 0.32, 0.42], intensity: 0.6,
      cards: [{ d: [-0.65, 0.6, 0.45], size: 0.17, c: [13, 8.6, 4.6] }, { d: [0.8, 0.15, -0.55], size: 0.3, c: [3.4, 1.7, 0.7] }] },
  },
  menu: {
    exposure: 1.0,
    bloom: { strength: 0.55, threshold: 1.0, knee: 0.5 },
    grade: { sat: 1.06, contrast: 1.06, pivot: 0.42, shadows: [0, 0, 0.02], highs: [0.015, 0.005, -0.015], gain: [1, 1, 1], vignette: 0.34, vigTint: [0.04, 0.03, 0.08], grain: 0.01 },
    rim: { color: '#ffdcb0', strength: 1.15 },
    env: { top: [0.3, 0.4, 0.6], mid: [0.6, 0.55, 0.6], low: [0.7, 0.55, 0.45], ground: [0.25, 0.2, 0.18], intensity: 0.5,
      cards: [{ d: [-0.6, 0.6, 0.6], size: 0.2, c: [11, 9.5, 8] }, { d: [0.8, 0.3, -0.5], size: 0.25, c: [2, 2.6, 3.5] }] },
  },
};
