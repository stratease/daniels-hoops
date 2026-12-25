// Builds and caches one dressed body per (character, outfit, quality): two draw calls, skin and outfit.
import * as THREE from 'three';
import type { Quality } from '../../core/api';
import { ROSTER, type CharId, type OutfitId } from '../../data/roster';
import { makeMaterial, PALETTE } from '../materials';
import { createRig } from '../rig';
import { TOP_FEEL, type ClothFeel } from '../springs';
import { newBuilder, RECT, type RectId } from './cloth';
import { dress } from './outfits';
import type { Kit } from './kit';
import { physique } from './physique';
import { bindInfo, SWAP, weights, type HemRing } from './skeleton';
import type { V3 } from './util';

export interface BodyBuild { skin: THREE.BufferGeometry; cloth: THREE.BufferGeometry; map: THREE.CanvasTexture; skinMat: THREE.MeshStandardMaterial; hem: HemRing; feel: ClothFeel; belly: V3; jiggle: number; stats: { tris: number; ms: number; geo: number; paint: number } }
const cache = new Map<string, BodyBuild>();
let blank: THREE.DataTexture | null = null;

function paintAtlas(k: Kit, size: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d')!; const S = k.ph.S, H = k.ph.H;
  c.fillStyle = '#fff'; c.fillRect(0, 0, size, size); c.clearRect(size * 0.78, size * 0.942, size * 0.22, size * 0.058); c.fillStyle = 'rgba(255,255,255,0.502)'; c.fillRect(size * 0.78, size * 0.942, size * 0.22, size * 0.058);
  for (const [id, f] of k.paints) { const R = RECT[id as RectId], g = k.regions[id]; if (!g && id !== 'shoe') continue; c.save(); c.beginPath(); c.rect(R[0] * size, R[1] * size, R[2] * size, R[3] * size); c.clip();
    if (id === 'shoe') { c.translate((R[0] + R[2] * 0.012) * size, (R[1] + R[3] * 0.015) * size); c.scale(R[2] * 0.976 * size, R[3] * 0.97 * size); f(c, { w: 1, h: 1, y0: 0, y1: 1, H }); }
    else { const y0 = id === 'front' || id === 'back' ? S - g!.top : 0; c.translate((R[0] + R[2] / 2) * size, R[1] * size); c.scale((R[2] * size) / g!.w, (R[3] * size) / g!.h); c.translate(0, -y0); f(c, { w: g!.w, h: g!.h, y0, y1: y0 + g!.h, H }); }
    c.restore(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.premultiplyAlpha = false; return t;
}
function skinMaterial(k: Kit): THREE.MeshStandardMaterial {
  let map: THREE.Texture;
  if (k.tattoo) { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024; const c = cv.getContext('2d')!; c.fillStyle = '#fff'; c.fillRect(0, 0, 1024, 1024); const H = k.ph.H, L = k.ph.uaLen + k.ph.faLen + 0.1; for (const r of [0, 1]) { if (r && (k as any).tattooSide === 'L') continue; c.save(); c.translate((0.02 + 0.23 + r * 0.5) * 1024, 0); c.scale(((0.46 * 1024) / (0.2 * H)) * (r ? 1 : -1), (0.98 * 1024) / L); if (r) c.translate(0, 0.012 * H); k.tattoo(c, { w: 0.2 * H, h: L, y0: 0, y1: L, H }); c.restore(); }
    map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 8; }
  else { if (!blank) { blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.colorSpace = THREE.SRGBColorSpace; blank.needsUpdate = true; } map = blank; }
  return makeMaterial('skin', { map, vertexColors: true, color: PALETTE[k.id].skin });
}

export function buildBody(id: CharId, outfit: OutfitId, quality: Quality): BodyBuild {
  const key = `${id}/${outfit}/${quality}`, hit = cache.get(key); if (hit) return hit;
  const t0 = performance.now(); const rig = createRig(ROSTER[id].body), ph = physique(id), bind = bindInfo(rig);
  const belly = { c: ph.bellyC, r: ph.bellyR, k: ph.b.belly > 0.3 ? 0.85 : 0 };
  const k = { id, outfit, b: newBuilder(), sk: newBuilder(), ph, bind, w: weights(rig, bind, belly), q: quality === 'high' ? 1 : quality === 'medium' ? 0.75 : 0.5, quality, regions: {}, hem: { y: ph.hipY + 0.2 * ph.T, rx: 0.15, rz: 0.12, z: 0, len: 0.2, clear: 0.1 }, cover: -0.2, seed: id.charCodeAt(0) * 0.37 + id.length, paints: [], feel: TOP_FEEL, jiggle: ph.b.belly > 0.3 ? ph.b.belly : 0, tattoo: null, bust: 0, swap: SWAP } as unknown as Kit;
  k.b.lod = quality === 'low'; dress(k); const skin = k.sk.build(false), cloth = k.b.build(true); const t1 = performance.now();
  const map = paintAtlas(k, quality === 'high' ? 2048 : 1024); const skinMat = skinMaterial(k); const t2 = performance.now();
  const b: BodyBuild = { skin, cloth, map, skinMat, hem: k.hem, feel: k.feel, belly: ph.bellyC, jiggle: k.jiggle, stats: { tris: k.b.tris + k.sk.tris, ms: Math.round(t2 - t0), geo: Math.round(t1 - t0), paint: Math.round(t2 - t1) } };
  cache.set(key, b); return b;
}
