// Small bus between renderer, courts and effects, so an effect can punch the screen without knowing the renderer.
import type { Quality } from '../core/api';
export const PUNCH = { flash: 0, chroma: 0, vignette: 0 };
export const QUALITY: { value: Quality } = { value: 'high' };
/** Colour of the flash, linear 0..1. */
export const FLASH = { r: 1, g: 0.96, b: 0.88 };
export const TEAM: [string, string] = ['#ff5a1f', '#1fb6ff'];
