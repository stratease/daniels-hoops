// The few real-lit materials a court needs. All of them share one shader program: same defines, white map by default.
import * as THREE from 'three';
import { TILE } from './tex';

/** Courts are lit for the cast. Surfaces scale their colour down by `k` so people always stand out from the set. */
export const HERO = { k: 1 };
/** Geometry must carry a `color` attribute (see `white`). */
export function litMat(o: { map?: THREE.Texture; color?: THREE.ColorRepresentation; rough: number; metal?: number; glow?: THREE.ColorRepresentation; clear?: boolean }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: o.map ?? TILE.white(), color: o.color ?? '#ffffff', roughness: o.rough, metalness: o.metal ?? 0, emissive: o.glow ?? '#000000', transparent: !!o.clear, depthWrite: !o.clear, blending: o.clear ? THREE.NormalBlending : THREE.NoBlending });
  m.defines = { ...m.defines, SET: '' }; m.color.multiplyScalar(HERO.k); return m;
}
/** Unlit. Geometry must carry a `color` attribute here too. */
export const flatMat = (color: THREE.ColorRepresentation, k = 1, map?: THREE.Texture) => new THREE.MeshBasicMaterial({ vertexColors: true, map: map ?? TILE.white(), color: new THREE.Color(color).multiplyScalar(k) });
export function white(g: THREE.BufferGeometry): THREE.BufferGeometry { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; }
