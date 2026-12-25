// Personality poses: the table makes sense, every clip fits it, and the bodies move cleanly into, through and out of each pose.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { CharacterModel } from '../src/core/api';
import { createAnimator, type Anim } from '../src/anim';
import { POSE_CLIPS } from '../src/anim/clipsPose';
import { BONES, createRig } from '../src/characters/rig';
import { POSES_OF, POSE_IDS, pose, type PoseId } from '../src/data/poses';
import { CHAR_IDS, ROSTER, type CharId } from '../src/data/roster';

const DT = 1 / 60;
function actor(id: CharId): Anim {
  const rig = createRig(ROSTER[id].body), object = new THREE.Group(); object.add(rig.bones.root);
  const model: CharacterModel = { id, outfit: 'signature', rig, object, face: { blink: 0, smile: 0, mouth: 0, brow: 0, eyeX: 0, eyeY: 0 }, update() {}, setTeam() {}, dispose() {} }; return createAnimator(model, ROSTER[id]) as Anim;
}
/** Plays a pose out of the idle and back into it. Returns the fastest joint, and whether anything became NaN. */
function run(id: PoseId, o: { sit?: boolean; walk?: number; rate?: number } = {}) {
  const d = pose(id), an = actor(d.char), root = an.model.object, was = new Map<string, THREE.Quaternion>(); let worst = 0, where = '', bad = false, low = 9;
  an.play('showcase', o.sit ? 10 : 0); const step = (watch: boolean, t: number) => {
    if (o.walk) root.position.z += o.walk * DT; an.updateSolo(DT);
    for (const n of BONES) { const q = an.model.rig.bones[n].quaternion; if (!isFinite(q.x + q.y + q.z + q.w)) bad = true; const p = was.get(n); if (p) { const w = 2 * Math.acos(Math.min(1, Math.abs(p.dot(q)))) / DT; if (watch && w > worst) { worst = w; where = `${n} at ${t.toFixed(2)}`; } p.copy(q); } else was.set(n, q.clone()); }
    low = Math.min(low, an.model.rig.bones.hips.position.y);
  };
  for (let i = 0; i < 60; i++) step(false, 0); an.pose(id, o.rate ?? 1); for (let t = 0; t < d.dur / (o.rate ?? 1) + 0.6; t += DT) step(true, t); return { worst, where, bad, over: an.poseT < 0 };
}

describe('the pose table', () => {
  it('gives everybody several poses, for the menu and after a basket', () => {
    for (const c of CHAR_IDS) { const l = POSES_OF[c]; expect(l.length, c).toBeGreaterThanOrEqual(4); expect(l.filter(p => pose(p).when.includes('select')).length, c).toBeGreaterThanOrEqual(4); expect(l.some(p => pose(p).when.includes('cheer')), c).toBe(true); expect(pose(l[0]).when, c + ' favourite').toContain('select'); }
    for (const c of ['grandma', 'nathan', 'robert'] as const) expect(POSES_OF[c].some(p => pose(p).when.includes('sit')), c + ' sits on the bench').toBe(true);
    for (const c of CHAR_IDS) if (!['grandma', 'nathan', 'robert'].includes(c)) expect(POSES_OF[c].some(p => pose(p).when.includes('idle')), c + ' stands on the sideline').toBe(true);
  });
  it('keeps props, words, effects and sounds inside the pose', () => {
    for (const id of POSE_IDS) {
      const d = pose(id); expect(POSE_CLIPS[id], id).toBeDefined(); expect(Math.abs(POSE_CLIPS[id].dur - d.dur), id + ': clip and table differ').toBeLessThan(0.01); expect(d.dur, id).toBeLessThan(8);
      for (const p of d.props ?? []) { expect(p.from, id).toBeLessThan(p.to); expect(p.to, id).toBeLessThanOrEqual(d.dur); }
      const all = [d.sayAt ?? 0, ...(d.fx ?? []).map(f => f.t), ...(d.sfx ?? []).map(s => s[0])]; for (const t of all) { expect(t, id).toBeGreaterThanOrEqual(0); expect(t, id).toBeLessThan(d.dur); }
      for (const s of d.say ?? []) expect(s.length, id + ': too long for a bubble').toBeLessThanOrEqual(26);
    }
  });
  it('comes to the point quickly after a basket', () => { for (const id of POSE_IDS) { const d = pose(id); if (d.when.includes('cheer') && d.say) expect((d.sayAt ?? 0.6) / Math.min(1.7, Math.max(1, d.dur / 2.7)), id).toBeLessThan(1.6); } });
  it('says what the family asked for', () => {
    const said = (c: CharId) => POSES_OF[c].flatMap(p => pose(p).say ?? []).join('|').toLowerCase();
    for (const [c, w] of [['daddy', 'rocket fuel!'], ['mommy', 'clock it'], ['grandma', 'etin mbakara'], ['frednard', 'my battery died.'], ['nathan', 'a b c d e f g'], ['robert', 'buuurp']] as const) expect(said(c), c).toContain(w);
  });
});
describe('the pose clips', () => {
  for (const c of CHAR_IDS) it(`${c} moves cleanly in every pose`, () => {
    for (const id of POSES_OF[c]) for (const o of [{}, { rate: 1.7 }, ...(pose(id).when.includes('sit') ? [{ sit: true }] : []), ...(pose(id).when.includes('walk') || pose(id).when.includes('cheer') ? [{ walk: 2.5 }] : [])]) { const r = run(id, o), tag = `${id} ${JSON.stringify(o)} ${r.where}`; expect(r.bad, tag).toBe(false); expect(r.over, tag + ' ends').toBe(true); expect(r.worst, tag).toBeLessThan(56); }
  }, 120000);
  it('gives way at once when the player is needed', () => {
    const an = actor('daddy'), p = { ...(an as any).solo, idx: 0, action: 'celebrate', pos: { x: 0, y: 0, z: 0 } }, ctx = { ball: { pos: { x: 3, y: 1, z: 0 }, vel: { x: 0, y: 0, z: 0 }, spin: { x: 0, y: 0, z: 0 }, holder: -1, mode: 'dead' as const, fire: false }, ballR: 0.12, players: [p], time: 0 };
    for (let i = 0; i < 20; i++) an.update(DT, p, ctx); an.pose('dadRocket'); for (let i = 0; i < 20; i++) an.update(DT, p, ctx); expect(an.poseT).toBeGreaterThan(0.2);
    p.action = 'jumper'; p.t = 0; an.update(DT, p, ctx); expect(an.poseT).toBe(-1); an.pose('dadFlex'); p.action = 'move'; ctx.ball.holder = 0; an.update(DT, p, ctx); expect(an.poseT).toBe(-1);
  });
});
