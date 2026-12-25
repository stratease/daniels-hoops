// One material family for the whole cast, so heads and bodies always match.
// Look: modernised street-basketball. Semi-realistic PBR, soft wrapped light on skin, warm terminator, crisp rim. No outlines.
import * as THREE from 'three';
import type { Body, CharId } from '../data/roster';

export type MatKind = 'skin' | 'cloth' | 'hair' | 'leather' | 'metal' | 'glass' | 'eye';
export interface MatOpts { map?: THREE.Texture; normalMap?: THREE.Texture; roughnessMap?: THREE.Texture; color?: THREE.ColorRepresentation; roughness?: number; metalness?: number; vertexColors?: boolean; side?: THREE.Side; transparent?: boolean; opacity?: number; alphaTest?: number }
const DEF: Record<MatKind, { roughness: number; metalness: number; wrap: number; rim: number; sss: [number, number, number] }> = {
  skin: { roughness: 0.52, metalness: 0, wrap: 0.32, rim: 0.42, sss: [0.3, 0.1, 0.05] },
  cloth: { roughness: 0.88, metalness: 0, wrap: 0.12, rim: 0.28, sss: [0, 0, 0] },
  hair: { roughness: 0.62, metalness: 0, wrap: 0.22, rim: 0.5, sss: [0, 0, 0] },
  leather: { roughness: 0.42, metalness: 0, wrap: 0, rim: 0.25, sss: [0, 0, 0] },
  metal: { roughness: 0.24, metalness: 1, wrap: 0, rim: 0.2, sss: [0, 0, 0] },
  glass: { roughness: 0.06, metalness: 0, wrap: 0, rim: 0.6, sss: [0, 0, 0] },
  eye: { roughness: 0.12, metalness: 0, wrap: 0.25, rim: 0, sss: [0, 0, 0] },
};
/** Global rim colour, set per court by the renderer code. */
export const RIM = { color: { value: new THREE.Color(1.0, 0.86, 0.7) }, strength: { value: 1 } };

export function makeMaterial(kind: MatKind, o: MatOpts = {}): THREE.MeshStandardMaterial {
  const d = DEF[kind];
  const m = new THREE.MeshStandardMaterial({ color: o.color ?? 0xffffff, map: o.map ?? null, normalMap: o.normalMap ?? null, roughnessMap: o.roughnessMap ?? null,
    roughness: o.roughness ?? d.roughness, metalness: o.metalness ?? d.metalness, vertexColors: !!o.vertexColors, side: o.side ?? THREE.FrontSide,
    transparent: !!o.transparent, opacity: o.opacity ?? 1, alphaTest: o.alphaTest ?? 0 });
  const wrap = d.wrap, sss = new THREE.Vector3(...d.sss), rim = d.rim;
  m.onBeforeCompile = s => {
    s.uniforms.uRimCol = RIM.color; s.uniforms.uRimStr = RIM.strength; s.uniforms.uWrap = { value: wrap }; s.uniforms.uSss = { value: sss }; s.uniforms.uRim = { value: rim };
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRimCol; uniform float uRimStr; uniform float uWrap; uniform vec3 uSss; uniform float uRim;')
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
void RE_Direct_Family( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  float ndl = dot( geometryNormal, directLight.direction );
  float w = max( 0.0, ( ndl + uWrap ) / ( ( 1.0 + uWrap ) * ( 1.0 + uWrap ) ) ) - max( 0.0, ndl ) / ( 1.0 + uWrap );
  float term = smoothstep( -uWrap, 0.12, ndl ) * ( 1.0 - smoothstep( 0.12, 0.55, ndl ) );
  reflectedLight.directDiffuse += directLight.color * BRDF_Lambert( material.diffuseColor ) * ( max( w, 0.0 ) + uSss * term * 0.6 );
}
#undef RE_Direct
#define RE_Direct RE_Direct_Family`)
      .replace('#include <opaque_fragment>', `{ float fr = pow( 1.0 - saturate( dot( normalize( normal ), normalize( vViewPosition ) ) ), 3.2 );
  float up = 0.35 + 0.65 * saturate( ( vec4( normal, 0.0 ) * viewMatrix ).y * 0.6 + 0.5 );
  outgoingLight += uRimCol * ( uRim * uRimStr * fr * up ) * ( 0.25 + 0.75 * diffuseColor.rgb ); }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'family-' + kind;
  return m;
}

/** Skin and hair base colours in sRGB, sampled by eye from the photos in neutral light. Heads own fine tuning. */
export const PALETTE: Record<CharId, { skin: string; skinDeep: string; lip: string; hair: string; brow: string; iris: string }> = {
  daddy:    { skin: '#e3ab8c', skinDeep: '#c07a5e', lip: '#c07b6d', hair: '#8b6a4c', brow: '#8a684a', iris: '#5f7480' },
  mommy:    { skin: '#7d4a30', skinDeep: '#4f2a1a', lip: '#c4505a', hair: '#b3202a', brow: '#24150f', iris: '#2c1810' },
  grandma:  { skin: '#643d2b', skinDeep: '#3f2318', lip: '#7d4a40', hair: '#2a2524', brow: '#2b1d18', iris: '#2a1710' },
  jeremiah: { skin: '#5b3624', skinDeep: '#381e13', lip: '#7d4a40', hair: '#15100e', brow: '#15100e', iris: '#25140d' },
  wealth:   { skin: '#734730', skinDeep: '#48291a', lip: '#c06a5e', hair: '#17110f', brow: '#17110f', iris: '#2a170f' },
  frednard: { skin: '#6e432d', skinDeep: '#432517', lip: '#955a4d', hair: '#14100e', brow: '#14100e', iris: '#4a3122' },
  favour:   { skin: '#573423', skinDeep: '#352013', lip: '#8a544b', hair: '#16100e', brow: '#1a110e', iris: '#24130c' },
  bright:   { skin: '#5f3926', skinDeep: '#3b2015', lip: '#8f5148', hair: '#17110f', brow: '#1a110e', iris: '#24130c' },
  nathan:   { skin: '#c08a63', skinDeep: '#93603f', lip: '#bd7468', hair: '#3a2519', brow: '#4b3223', iris: '#3a2416' },
  robert:   { skin: '#d9a27c', skinDeep: '#b0755a', lip: '#c57c72', hair: '#3c2a20', brow: '#8b664c', iris: '#3b2618' },
};
/** Neck radius at the neck joint, so head and body meshes meet. */
export const neckRadius = (b: Body) => 0.0325 * b.height * Math.sqrt(b.bulk) * (b.height < 1.1 ? 1.12 : 1);
/** Sculpting bounds: the head mesh owns everything above neckJoint.y - 0.03*height; body skin goes up to neckJoint.y + 0.01*height and tucks inside. */
export const NECK_OVERLAP = { headDown: 0.03, bodyUp: 0.01 };
