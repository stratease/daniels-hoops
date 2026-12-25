// The skeleton every module shares. RULES
//  * Every bone's rest rotation is identity with axes parallel to world: +X = the character's LEFT, +Y up, +Z forward.
//  * Identity rotations = T-POSE: arms straight out along +-X, palms down, legs straight down, feet pointing +Z.
//  * Skins are modelled in BIND_POSE (arms lowered) and bound there, so shoulders deform well. Animation never needs to know:
//    it always writes rotations relative to the T-pose.
//  * `root` sits on the ground between the feet. The sim's pos/yaw drive the character's outer Object3D, not `root`.
import * as THREE from 'three';
import type { Body } from '../data/roster';

export const BONES = ['root', 'hips', 'spine', 'chest', 'neck', 'head',
  'clavL', 'armL', 'foreL', 'handL', 'fingersL', 'thumbL', 'clavR', 'armR', 'foreR', 'handR', 'fingersR', 'thumbR',
  'thighL', 'shinL', 'footL', 'toeL', 'thighR', 'shinR', 'footR', 'toeR'] as const;
export type BoneName = (typeof BONES)[number];
export const PARENT: Record<BoneName, BoneName | null> = {
  root: null, hips: 'root', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck',
  clavL: 'chest', armL: 'clavL', foreL: 'armL', handL: 'foreL', fingersL: 'handL', thumbL: 'handL',
  clavR: 'chest', armR: 'clavR', foreR: 'armR', handR: 'foreR', fingersR: 'handR', thumbR: 'handR',
  thighL: 'hips', shinL: 'thighL', footL: 'shinL', toeL: 'footL', thighR: 'hips', shinR: 'thighR', footR: 'shinR', toeR: 'footR',
};
type V = [number, number, number];

/** T-pose joint positions in character space (metres). */
export function jointPositions(b: Body): Record<BoneName, V> {
  const H = b.height, hipY = b.hipY * H, shY = b.shoulderY * H, chin = H - b.headH;
  const ankle = 0.045 * H + 0.004, knee = ankle + (hipY - ankle) * 0.515;
  const hipsY = hipY + (shY - hipY) * 0.14, spineY = hipY + (shY - hipY) * 0.34, chestY = hipY + (shY - hipY) * 0.64;
  const neckY = Math.min(shY + 0.018 * H, chin - 0.012 * H), headY = chin + b.headH * 0.1;
  const sx = b.shoulderW / 2, hx = b.hipW / 2, ua = b.armLen * 0.53, fa = b.armLen * 0.47, foot = 0.152 * H;
  const side = (s: 1 | -1): Partial<Record<string, V>> => ({
    clav: [s * sx * 0.16, shY + 0.004 * H, 0.012 * H], arm: [s * sx, shY, -0.004 * H], fore: [s * (sx + ua), shY, -0.004 * H],
    hand: [s * (sx + ua + fa), shY, -0.004 * H], fingers: [s * (sx + ua + fa + b.handLen * 0.52), shY - 0.004 * H, -0.004 * H],
    thumb: [s * (sx + ua + fa + b.handLen * 0.2), shY - 0.006 * H, b.handLen * 0.2],
    thigh: [s * hx, hipY, 0], shin: [s * hx, knee, 0.004 * H], foot: [s * hx, ankle, -0.012 * H], toe: [s * hx, 0.016 * H, foot * 0.52],
  });
  const L = side(1), R = side(-1); const out: any = {
    root: [0, 0, 0], hips: [0, hipsY, 0], spine: [0, spineY, -0.004 * H], chest: [0, chestY, -0.008 * H], neck: [0, neckY, -0.01 * H], head: [0, headY, 0.002 * H],
  };
  for (const k in L) { out[k + 'L'] = L[k]; out[k + 'R'] = R[k]; }
  return out;
}

export interface Rig { bones: Record<BoneName, THREE.Bone>; list: THREE.Bone[]; joints: Record<BoneName, V>; body: Body; metrics: Metrics }
export interface Metrics {
  standReach: number;    // fingertip height with one arm straight up, flat feet
  upperArm: number; foreArm: number; thigh: number; shin: number; ankleH: number; hipsY: number; eyeY: number;
  palm: number;          // wrist to palm centre along the hand
}
export function metrics(b: Body): Metrics {
  const j = jointPositions(b);
  return { standReach: j.armL[1] + b.armLen + b.handLen, upperArm: b.armLen * 0.53, foreArm: b.armLen * 0.47,
    thigh: j.thighL[1] - j.shinL[1], shin: j.shinL[1] - j.footL[1], ankleH: j.footL[1], hipsY: j.hips[1],
    eyeY: b.height - b.headH * 0.5, palm: b.handLen * 0.46 };
}

export function createRig(b: Body): Rig {
  const joints = jointPositions(b); const bones = {} as Record<BoneName, THREE.Bone>; const list: THREE.Bone[] = [];
  for (const n of BONES) {
    const bone = new THREE.Bone(); bone.name = n; bones[n] = bone; list.push(bone);
    const p = PARENT[n], j = joints[n], q = p ? joints[p] : [0, 0, 0];
    bone.position.set(j[0] - q[0], j[1] - q[1], j[2] - q[2]);
    if (p) bones[p].add(bone);
  }
  return { bones, list, joints, body: b, metrics: metrics(b) };
}

/** Local Euler (XYZ) offsets of the modelling pose. Meshes are sculpted around the skeleton in this pose. */
export const BIND_POSE: Partial<Record<BoneName, V>> = {
  armL: [0, 0, -0.87], armR: [0, 0, 0.87], foreL: [0, 0, -0.1], foreR: [0, 0, 0.1], thighL: [0, 0, 0.07], thighR: [0, 0, -0.07], footL: [0, 0, -0.07], footR: [0, 0, 0.07],
};
/** Applies BIND_POSE, updates matrices and returns world transforms per bone, for modelling and for computing bind inverses. */
export function poseForBinding(rig: Rig): void {
  for (const n of BONES) { const r = BIND_POSE[n]; rig.bones[n].rotation.set(r?.[0] ?? 0, r?.[1] ?? 0, r?.[2] ?? 0); }
  rig.bones.root.updateMatrixWorld(true);
}
export function toTPose(rig: Rig): void { for (const b of rig.list) b.rotation.set(0, 0, 0); rig.bones.root.updateMatrixWorld(true); }
