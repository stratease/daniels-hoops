// The likenesses. Every number is in head heights (chin 0, crown 1), read off the family photos.
import type { CharId } from '../../data/roster';
import type { Face } from './sculpt';

const ADULT: Face = {
  crownW: 0.325, templeW: 0.312, cheekW: 0.305, jawW: 0.25, chinN: 1.9, faceN: 2.3, jawTilt: 0.62,
  foreZ: 0.385, browZ: 0.405, midZ: 0.39, mouthZ: 0.392, chinZ: 0.385, backZ: -0.44, topFlat: 0.1, foreRound: 0.6,
  throatY: -0.085, throatZ: 0.1, underZ: 0.24, neckW: 0.94,
  chinY: 0, mouthY: 0.2, noseY: 0.295, eyeY: 0.5, browY: 0.59,
  cheekBone: 0.016, cheekBoneY: 0.4, cheekFat: 0, cheekFatY: 0.26, jowl: 0, jawAngle: 0.004, temple: 0.012, muzzle: 0.02, chinBall: 0.014, chinCleft: 0, browRidge: 0.012, fold: 0.0022, mentolabial: 0.012,
  eyeX: 0.142, eyeW: 0.063, eyeUp: 0.027, eyeLo: 0.019, eyeTilt: 0.004, eyePeak: -0.05, eyeR: 0.068, eyeDeep: 0.026, crease: 0.016, smileLid: 0.34, hood: 0.005, bag: 0.003, socket: 0.03, iris: 0.031,
  browIn: 0.052, browOut: 0.222, browInY: 0.575, browPeakY: 0.6, browOutY: 0.575, browPeakT: 0.62, browThick: 0.017, browDense: 1,
  nasionY: 0.5, nasionZ: 0.012, bridgeW: 0.052, noseProj: 0.088, tipY: 0.335, tipR: 0.036, tipW: 0.042, alarW: 0.088, alarY: 0.322, alarR: 0.034, alarZ: 0.004, nostril: 0.022, noseHump: -0.009, septum: 0,
  mouthW: 0.112, lipUp: 0.036, lipLo: 0.042, lipFull: 0.03, bow: 0.62, cornerUp: 0, smirk: 0, mouthLine: -0.002, philtrum: 0.004, dimple: 0, smileW: 0.4, smileGap: 0.026, smileJaw: 0.042, apple: 1, lipSeal: 0, lash: 0.012, eyeIn: 0.006,
  earY: 0.44, earH: 0.27, earW: 0.15, earOut: 0.42, earZ: -0.045, earLobe: 1,
  rest: { smile: 0, open: 0, blink: 0.06, brow: 0 },
};
const f = (o: Partial<Face>, base: Face = ADULT): Face => ({ ...base, ...o });
const CHILD = f({
  crownW: 0.345, templeW: 0.325, cheekW: 0.31, jawW: 0.232, chinN: 1.85, foreZ: 0.4, browZ: 0.395, midZ: 0.382, mouthZ: 0.385, chinZ: 0.365, foreRound: 0.9, topFlat: 0.02,
  mouthY: 0.19, noseY: 0.28, eyeY: 0.462, browY: 0.56, throatY: -0.05, throatZ: 0.06, underZ: 0.22, cheekFat: 0.012, browRidge: 0.004, jawAngle: 0, temple: 0.006, chinBall: 0.01, mentolabial: 0.009, fold: 0.002, bag: 0.001,
  eyeX: 0.146, eyeW: 0.068, eyeUp: 0.034, eyeLo: 0.024, eyeR: 0.073, iris: 0.0355, eyeDeep: 0.018, socket: 0.022, crease: 0.013, hood: 0.003,
  browInY: 0.548, browPeakY: 0.572, browOutY: 0.545, browThick: 0.012, nasionY: 0.462, bridgeW: 0.047, noseProj: 0.066, tipY: 0.318, tipR: 0.034, tipW: 0.04, alarW: 0.074, alarY: 0.306, alarR: 0.03,
  mouthW: 0.1, earY: 0.4, earH: 0.265, earOut: 0.5,
});
const BABY = f({
  crownW: 0.385, templeW: 0.365, cheekW: 0.365, jawW: 0.29, chinN: 2.0, faceN: 2.15, foreZ: 0.435, browZ: 0.405, midZ: 0.385, mouthZ: 0.385, chinZ: 0.345, backZ: -0.47, foreRound: 1, topFlat: 0.05,
  mouthY: 0.165, noseY: 0.26, eyeY: 0.405, browY: 0.5, throatY: -0.02, throatZ: 0.12, underZ: 0.24, cheekBone: 0.004, cheekFat: 0.045, cheekFatY: 0.2, jowl: 0.026, browRidge: 0, muzzle: 0.022, socket: 0.014, eyeDeep: 0.012,
  eyeX: 0.156, eyeW: 0.066, eyeUp: 0.031, eyeLo: 0.022, eyeR: 0.074, iris: 0.037, browInY: 0.495, browPeakY: 0.515, browOutY: 0.49, browThick: 0.01, nasionY: 0.4, bridgeW: 0.046, noseProj: 0.055, tipY: 0.292, tipR: 0.034, tipW: 0.038, alarW: 0.07, alarY: 0.282, alarR: 0.029, nostril: 0.02,
  mouthW: 0.084, lipUp: 0.034, lipLo: 0.034, lipFull: 0.03, earY: 0.36, earH: 0.27,
}, CHILD);

export const FACES: Record<CharId, Face> = {
  daddy: f({ neckW: 0.82, topFlat: 0, foreRound: 0.9, noseY: 0.322, eyeY: 0.512, noseHump: 0, chinBall: 0.016, crownW: 0.345, templeW: 0.314, cheekW: 0.33, jawW: 0.276, chinN: 2.05, faceN: 2.25, foreZ: 0.4, browZ: 0.4, midZ: 0.385, chinZ: 0.375, mouthZ: 0.38, throatY: -0.135, throatZ: 0.205, underZ: 0.31,
    cheekFat: 0.037, cheekFatY: 0.245, jowl: 0.023, cheekBone: 0.004, fold: 0.0012, bag: 0.002, eyeX: 0.142, eyeW: 0.066, eyeUp: 0.028, eyeLo: 0.02, eyeTilt: -0.003, eyeR: 0.065, eyeDeep: 0.032, iris: 0.033, crease: 0.011, hood: 0.011, socket: 0.026,
    browInY: 0.577, browPeakY: 0.602, browOutY: 0.566, browThick: 0.017, browDense: 0.55, nasionY: 0.515, nasionZ: 0.002, bridgeW: 0.056, noseProj: 0.088, tipY: 0.368, tipR: 0.048, tipW: 0.06, alarW: 0.09, alarY: 0.352, alarR: 0.033,
    mouthY: 0.215, mouthW: 0.108, lipUp: 0.022, lipLo: 0.034, lipFull: 0.022, bow: 0.3, cornerUp: 0.01, smirk: 0.01, earOut: 0.62, rest: { smile: 0.36, open: 0, blink: 0.02, brow: 0.1 } }),
  mommy: f({ lipSnap: true, neckW: 0.82, topFlat: 0, crownW: 0.335, templeW: 0.318, cheekW: 0.327, jawW: 0.247, chinN: 2.04, foreRound: 0.8, chinY: 0.021, mouthY: 0.211, noseY: 0.299, eyeY: 0.47, browY: 0.56, cheekBone: 0.011, cheekBoneY: 0.375, cheekFat: 0.027, cheekFatY: 0.275, jawAngle: 0, temple: 0.004, muzzle: 0.018, browRidge: 0, chinBall: 0.015, fold: 0.0006, mentolabial: 0.009, bag: 0, socket: 0.02,
    eyeX: 0.146, eyeW: 0.0755, eyeUp: 0.034, eyeLo: 0.02, eyeTilt: 0.011, eyePeak: 0.03, eyeR: 0.074, eyeDeep: 0.022, eyeIn: 0.001, iris: 0.0365, crease: 0.015, hood: 0.007, smileLid: 0.32, lash: 0.019, browIn: 0.053, browOut: 0.242, browInY: 0.548, browPeakY: 0.567, browOutY: 0.55, browPeakT: 0.68, browThick: 0.021,
    nasionY: 0.472, bridgeW: 0.054, noseProj: 0.073, noseHump: -0.012, tipY: 0.332, tipR: 0.041, tipW: 0.053, alarW: 0.091, alarY: 0.32, alarR: 0.036, alarZ: -0.004, nostril: 0.01, mouthW: 0.108, lipUp: 0.048, lipLo: 0.057, lipFull: 0.042, bow: 0.52, cornerUp: 0.012, philtrum: 0.004, dimple: 0.003, smileW: 0.52, smileGap: 0.026, smileJaw: 0.026, apple: 1.7, lipSeal: 0.0022, earY: 0.42, rest: { smile: 0.5, open: 0, blink: 0.12, brow: 0.05 } }),
  grandma: f({ neckW: 0.88, crownW: 0.332, cheekFatY: 0.24, chinBall: 0.01, eyeW: 0.066, browPeakY: 0.612, templeW: 0.306, cheekW: 0.333, jawW: 0.262, chinN: 1.9, cheekBone: 0.018, cheekBoneY: 0.385, cheekFat: 0.028, fold: 0.0065, bag: 0.005, eyeUp: 0.028, eyeLo: 0.017, eyeTilt: -0.001, hood: 0.01, crease: 0.012, socket: 0.03, eyeDeep: 0.032, browRidge: 0.008, browThick: 0.0105, browDense: 0.6,
    noseProj: 0.078, tipR: 0.042, tipW: 0.055, alarW: 0.102, alarR: 0.04, mouthW: 0.114, lipUp: 0.036, lipLo: 0.044, lipFull: 0.032, cornerUp: 0.004, jowl: 0.016, rest: { smile: 0.46, open: 0, blink: 0.02, brow: 0.12 } }),
  jeremiah: f({ mouthY: 0.205, cheekFat: 0.002, jawAngle: 0.012, chinBall: 0.022, crownW: 0.336, templeW: 0.306, cheekW: 0.314, jawW: 0.276, chinN: 2.25, eyeTilt: -0.002, eyeUp: 0.023, eyeLo: 0.018, hood: 0.008, crease: 0.012, browInY: 0.565, browPeakY: 0.588, browOutY: 0.565, browThick: 0.02, noseProj: 0.085, tipR: 0.045, tipW: 0.06, alarW: 0.106, alarR: 0.042,
    mouthW: 0.122, lipUp: 0.046, lipLo: 0.06, lipFull: 0.042, cheekBone: 0.011, earOut: 0.72, earH: 0.29, dimple: 0.004, rest: { smile: 0.22, open: 0, blink: 0.06, brow: -0.03 } }),
  wealth: f({ crownW: 0.328, alarY: 0.336, tipY: 0.35, noseY: 0.31, eyeW: 0.065, cheekFat: 0.006, hood: 0.008, eyeUp: 0.024, templeW: 0.294, cheekW: 0.297, jawW: 0.226, chinN: 1.85, browThick: 0.015, eyeTilt: 0.006, noseProj: 0.082, bridgeW: 0.043, tipR: 0.039, tipW: 0.054, alarW: 0.096, alarR: 0.038, mouthW: 0.114, lipUp: 0.05, lipLo: 0.06, lipFull: 0.046, bow: 0.55, cheekBone: 0.01, rest: { smile: 0.12, open: 0, blink: 0.04, brow: 0.02 } }),
  frednard: f({ chinBall: 0.02, crownW: 0.338, templeW: 0.314, cheekW: 0.33, jawW: 0.296, chinN: 2.55, eyeX: 0.15, noseY: 0.322, alarY: 0.348, tipY: 0.362, browIn: 0.062, browOut: 0.232, faceN: 2.4, jawAngle: 0.02, cheekBone: 0.03, cheekFat: -0.016, browInY: 0.554, browPeakY: 0.579, browOutY: 0.548, browThick: 0.026, eyeUp: 0.027, eyeLo: 0.019, crease: 0.014, noseProj: 0.082, tipR: 0.042, tipW: 0.056, alarW: 0.1, alarR: 0.04,
    mouthW: 0.117, mouthY: 0.213, lipUp: 0.054, lipLo: 0.058, lipFull: 0.042, bow: 0.3, rest: { smile: 0.05, open: 0, blink: 0.1, brow: -0.06 } }),
  favour: f({ cheekFat: 0.02, smileLid: 0.12, tipR: 0.039, eyeR: 0.078, iris: 0.039, crownW: 0.338, templeW: 0.3, cheekW: 0.294, jawW: 0.21, chinN: 1.78, eyeX: 0.146, eyeW: 0.074, eyeUp: 0.046, eyeLo: 0.032, eyeTilt: 0.004, noseProj: 0.07, alarW: 0.094, alarR: 0.036, tipW: 0.055, mouthW: 0.112, lipUp: 0.04, lipLo: 0.044, lipFull: 0.034, cornerUp: 0.008, browThick: 0.02, browPeakY: 0.582, rest: { smile: 0.95, open: 0.04, blink: 0, brow: 0.16 } }, CHILD),
  bright: f({ smileLid: 0.15, alarY: 0.318, tipY: 0.332, noseY: 0.292, tipR: 0.039, eyeR: 0.078, iris: 0.038, eyeLo: 0.026, eyeW: 0.074, tipW: 0.056, crownW: 0.356, templeW: 0.326, cheekW: 0.338, jawW: 0.262, chinN: 1.95, cheekFat: 0.034, eyeUp: 0.038, eyeTilt: -0.004, browInY: 0.555, browPeakY: 0.57, browOutY: 0.545, browThick: 0.01, lipUp: 0.046, lipLo: 0.052, lipFull: 0.04, mouthW: 0.092, alarW: 0.096, alarR: 0.039, rest: { smile: 0.32, open: 0, blink: 0.02, brow: 0.04 } }, CHILD),
  nathan: f({ smileLid: 0.2, lipUp: 0.03, browThick: 0.0135, lipFull: 0.036, eyeR: 0.079, iris: 0.039, cheekFatY: 0.2, cheekFat: 0.056, crownW: 0.388, templeW: 0.352, cheekW: 0.374, jawW: 0.3, chinN: 1.9, eyeX: 0.158, eyeY: 0.415, browY: 0.508, browInY: 0.503, browPeakY: 0.522, browOutY: 0.495, nasionY: 0.41, eyeW: 0.073, eyeUp: 0.036, eyeLo: 0.026, mouthW: 0.108, mouthY: 0.165, noseY: 0.262, tipY: 0.296, alarY: 0.286, alarW: 0.097, alarR: 0.033, tipR: 0.043, tipW: 0.056, noseProj: 0.062, earY: 0.38, rest: { smile: 0.9, open: 0.2, blink: 0, brow: 0.14 } }, BABY),
  robert: f({ bridgeW: 0.054, crownW: 0.402, templeW: 0.378, cheekW: 0.386, jawW: 0.292, chinN: 2.0, cheekFat: 0.05, cheekFatY: 0.215, jowl: 0.056, chinBall: 0.02, throatZ: 0.2, throatY: -0.05, underZ: 0.29, eyeX: 0.158, eyeY: 0.392, browY: 0.48, browInY: 0.478, browPeakY: 0.492, browOutY: 0.468, eyeW: 0.07, eyeUp: 0.034, eyeLo: 0.024, iris: 0.038, eyeR: 0.077, nasionY: 0.385, noseY: 0.252, tipY: 0.287, alarY: 0.274, tipR: 0.038, tipW: 0.05, alarW: 0.08, noseProj: 0.05, mouthY: 0.158, mouthW: 0.078, lipUp: 0.036, lipLo: 0.036, lipFull: 0.024, rest: { smile: 0.3, open: 0, blink: 0, brow: 0.12 } }, BABY),
};

export type SkinOf = Omit<import('./paint').SkinSpec, 'extra'>;
const D = (o: Partial<SkinOf> & Pick<SkinOf, 'skin' | 'deep' | 'warm' | 'light' | 'lipUp' | 'lipLo' | 'brow'>): SkinOf => ({ lash: '#0d0807', dark: true, warmth: 0.8, gloss: 0.5, liner: 0.85, perioral: 0.18, under: 0.22, ...o });
export const SKINS: Record<CharId, SkinOf> = {
  daddy: D({ skin: '#e0a98d', deep: '#b8775f', warm: '#d8705c', light: '#f3cdb4', lipUp: '#bd7467', lipLo: '#c98479', brow: '#8a684a', lash: '#6b4a38', dark: false, warmth: 0.75, liner: 0.5, perioral: 0, under: 0.16, wrinkles: 0.08, crow: 0.2, stubble: '#9a7460', jawline: 0.12, moles: [[-0.236, 0.47, 0.0045], [0.21, 0.7, 0.0035], [-0.13, 0.28, 0.003]] }),
  mommy: D({ skin: '#8a5a47', deep: '#4f2f27', warm: '#a04e41', light: '#b5805f', lipUp: '#983640', lipLo: '#b64a52', brow: '#1c0f0b', lash: '#080506', warmth: 0.45, liner: 0.96, perioral: 0, under: 0.03,
    glam: { lid: '#45201f', shimmer: '#d59a6c', lidA: 0.9, wing: [0.036, 0.024, 0.0085], glow: '#e0a67c', glowA: 0.19, contour: 0.24, blush: '#a8503f', blushA: 0.15, neck: '#7d4a30', lipLine: '#5e1c24', gloss: 1.35 } }),
  grandma: D({ skin: '#754f3f', deep: '#3e251d', warm: '#96503f', light: '#a67a62', lipUp: '#6f3f39', lipLo: '#97574f', brow: '#2b1d18', liner: 0.6, perioral: 0.22, under: 0.28, crow: 0.38, wrinkles: 0.14 }),
  jeremiah: D({ skin: '#6b4638', deep: '#35201a', warm: '#7f4236', light: '#946852', lipUp: '#5c3631', lipLo: '#8b5a53', brow: '#120c0a', liner: 0.7, perioral: 0.2, goatee: 1, moustache: 0.35, jawline: 1.1, stubble: '#120c0a' }),
  wealth: D({ skin: '#865a46', deep: '#452b21', warm: '#9b5545', light: '#b17e64', lipUp: '#a0615a', lipLo: '#de8a7e', brow: '#17110f', perioral: 0.14, tattoo: 'neckRight', moustache: 0.1, stubble: '#1c1210' }),
  frednard: D({ skin: '#7b4f3d', deep: '#3a2018', warm: '#8a4632', light: '#9f6a52', lipUp: '#6f4038', lipLo: '#b0675d', brow: '#17100c', perioral: 0.14, moustache: 0.75, goatee: 0.38, stubble: '#140c0a' }),
  favour: D({ skin: '#704a39', deep: '#38221a', warm: '#8d4b3b', light: '#9d705b', lipUp: '#4f2b26', lipLo: '#8f5148', brow: '#1a110e', liner: 0.95, perioral: 0.2 }),
  bright: D({ skin: '#784f3d', deep: '#3f261d', warm: '#93513f', light: '#a3735b', lipUp: '#66372f', lipLo: '#a85d56', brow: '#241611', perioral: 0.16 }),
  nathan: D({ skin: '#c28a62', deep: '#8a5438', warm: '#cc6f4c', light: '#dcae88', lipUp: '#ad6256', lipLo: '#c47c6e', brow: '#5a3d2a', lash: '#1c100b', dark: false, warmth: 0.75, perioral: 0, under: 0.12, star: [-0.215, 0.315, 0.021] }),
  robert: D({ skin: '#dba780', deep: '#ab7053', warm: '#e07f66', light: '#efcba9', lipUp: '#c67468', lipLo: '#d58a7f', brow: '#94704f', lash: '#3a251a', dark: false, warmth: 0.8, liner: 0.6, perioral: 0, under: 0.08 }),
};
export const EYES: Record<CharId, import('./wet').WetSpec> = (() => { const e = (iris: string, teeth: 'adult' | 'gap' | 'milk' | 'none' = 'adult', sclera = '#d9d0c6', deep = true) => ({ iris, teeth, sclera, toothShade: '#efe9dc', deep });
  return { daddy: e('#71848a', 'adult', '#e2dcd4', false), mommy: { ...e('#4a2a1a', 'gap', '#e2dbd3'), inset: 0.003, toothForm: 0.8, archW: 1.52, toothShade: '#ebe3d5' }, grandma: e('#331d13', 'adult', '#cfc3b5'), jeremiah: e('#2c1810'), wealth: e('#3a2117'), frednard: e('#453023'), favour: e('#2a1610', 'adult', '#e3dcd3'), bright: e('#2a1610', 'adult', '#ddd5cb'), nathan: e('#3f2719', 'milk', '#e4dfd8'), robert: e('#46301f', 'none', '#e4dfd8') }; })();
