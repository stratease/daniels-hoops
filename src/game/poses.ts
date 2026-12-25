// The pose director: picks who shows off when, and runs the props, words, effects and sounds of that pose on the animator's clock.
// Purely for the eyes: it reads the match and never touches it.
import * as THREE from 'three';
import type { Animator, Audio, CharacterModel, Fx, UI } from '../core/api';
import type { MatchState } from '../core/types';
import { POSES_OF, PROP_SIZE, pose, type PoseDef, type PoseId, type PoseWhen, type PropId, type PropUse } from '../data/poses';
import { ROSTER, type CharId } from '../data/roster';
import { createHandProp, type HandProp } from '../render/poseprops';

export interface Poser { id: CharId; model: CharacterModel; anim: Animator; sit?: boolean }
type Place = 'stage' | 'court' | 'side';
/** Bubble slots: 0 and 1 for the two sides of the select stage, two for the court, one for the sideline. */
const SLOT = { court: 2, court2: 3, side: 4 };
/** On court a pose has about this long before the ball is back in play. */
const COURT_TIME = 2.7;
const GROW = 0.14, FLY = 1.5, STEP = 0.2;

interface Item { use: PropUse; prop: HandProp; on: boolean; done: boolean; scale: number }
interface Run { who: Poser; id: PoseId; def: PoseDef; place: Place; items: Item[]; t: number; at: number; rate: number; slot: number; side: -1 | 1; said: boolean; hush: boolean; quiet: boolean; fx: { dead: boolean }[]; tip: Float64Array; wall: number }
interface Flying { prop: HandProp; v: THREE.Vector3; spin: THREE.Vector3; t: number; s: number }

const V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ALONG = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), hand = new Float64Array(7);
const ease = (u: number) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
const pop = (u: number) => { u = Math.min(1, Math.max(0, u)); const v = u - 1; return 1 + 2.4 * v * v * v + 1.4 * v * v; };

export class PoseDirector {
  private runs: Run[] = []; private flying: Flying[] = []; private free = new Map<PropId, HandProp[]>(); private bags = new Map<string, PoseId[]>();
  private stageT = [0.9, 2.6]; private stageWho: (Poser | null)[] = [null, null]; private sideT = 3; private partyT = 0.5;
  private queue: { who: Poser; when: PoseWhen; t: number; ready: () => boolean; side: -1 | 1 }[] = [];
  /** No words on the title screen: the logo is talking. */
  words = true;
  constructor(private scene: THREE.Scene, private fx: Fx, private audio: Audio, private ui: UI) {}

  // ---------- choosing ----------
  /** Next pose of this person for this moment. A shuffled bag, favourite on top the first time, never the same one twice in a row. */
  private pick(id: CharId, when: PoseWhen): PoseId | null {
    const k = id + when; let bag = this.bags.get(k);
    if (!bag?.length) {
      const all = POSES_OF[id].filter(p => pose(p).when.includes(when)); if (!all.length) return null; const last = bag ? (bag as PoseId[] & { last?: PoseId }).last : undefined;
      const next: PoseId[] & { last?: PoseId } = [...all]; for (let i = next.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [next[i], next[j]] = [next[j], next[i]]; }
      const top = next.length - 1; if (!bag) { const f = next.indexOf(all[0]); [next[f], next[top]] = [next[top], next[f]]; } else if (next[top] === last && top > 0) [next[0], next[top]] = [next[top], next[0]];
      this.bags.set(k, (bag = next)); next.last = last;
    }
    const id2 = bag.pop()!; (bag as PoseId[] & { last?: PoseId }).last = id2; return id2;
  }
  private of(who: Poser): Run | null { for (const r of this.runs) if (r.who === who) return r; return null; }
  private talking(slot: number) { for (const r of this.runs) if (r.slot === slot && r.def.say && !r.hush) return true; return false; }
  busy(who: Poser) { return this.of(who) !== null; }

  start(who: Poser, id: PoseId, place: Place, side: -1 | 1 = 1, slot = place === 'side' ? SLOT.side : SLOT.court, quiet = false) {
    this.stop(who); let mute = false;
    if (place === 'court' && this.talking(slot)) { slot = SLOT.court2; mute = this.talking(slot); }   // two may talk at once, a third only acts
    const def = pose(id), rate = place === 'court' ? Math.min(1.7, Math.max(1, def.dur / COURT_TIME)) : slot < SLOT.court || place === 'side' ? 1 : 1.25;   // the winners have to come to the point before the scores appear
    const items = (def.props ?? []).map(use => ({ use, prop: this.take(use.id), on: false, done: false, scale: use.size ?? 1 }));
    this.runs.push({ who, id, def, place, items, t: 0, at: -1, rate, slot, side, said: mute, hush: mute, quiet, fx: [], tip: new Float64Array(8).fill(NaN), wall: 0 }); who.anim.pose(id, rate);
  }
  /** Something for the scorer and friends to do between a basket and the restart. */
  cheer(who: Poser, when: PoseWhen, side: -1 | 1) { const id = this.pick(who.id, when) ?? (when === 'walk' ? null : this.pick(who.id, 'cheer')); if (id) this.start(who, id, 'court', side); }
  /** Same, `t` seconds from now and as soon as `ready` says so. Forgotten after a while, or when play goes on. */
  later(who: Poser, when: PoseWhen, t: number, ready: () => boolean, side: -1 | 1) { this.queue.push({ who, when, t, ready, side }); }
  stop(who: Poser) { const i = this.runs.findIndex(r => r.who === who); if (i >= 0) { who.anim.pose(null); this.end(i); } }
  /** Everything away at once: a cut to a replay, a new screen, a new match. */
  clear() { this.partyT = 0.7; for (let i = this.runs.length - 1; i >= 0; i--) { this.runs[i].who.anim.pose(null); this.end(i); } for (const f of this.flying) this.give(f.prop); this.flying.length = this.queue.length = 0; this.stageWho[0] = this.stageWho[1] = null; }

  // ---------- props ----------
  private take(id: PropId): HandProp { const p = this.free.get(id)?.pop() ?? createHandProp(id); p.mesh.visible = false; p.mesh.frustumCulled = false; return p; }
  private give(p: HandProp) { p.mesh.removeFromParent(); p.mesh.visible = false; let l = this.free.get(p.id); if (!l) this.free.set(p.id, (l = [])); l.push(p); }
  /** One of each, shown while the loading screen is up, so no shader or texture is prepared in the middle of a game. */
  warm(on: boolean) {
    if (on) { for (const id of Object.keys(PROP_SIZE) as PropId[]) if (!this.free.get(id)?.length) this.give(createHandProp(id)); for (const l of this.free.values()) for (const p of l) { p.mesh.visible = true; p.mesh.scale.setScalar(0.001); this.scene.add(p.mesh); } }
    else for (const l of this.free.values()) for (const p of l) { p.mesh.removeFromParent(); p.mesh.visible = false; }
  }
  /** Puts a prop in the palm. Cups and sticks stay upright by themselves, the rest follows the hand. */
  private hold(r: Run, it: Item, dt: number, grow: number) {
    const u = it.use, m = it.prop.mesh, b = ROSTER[r.who.id].body, sg = u.hand === 'L' ? 1 : -1, size = PROP_SIZE[u.id], k = it.scale * grow; m.visible = grow > 0.01; m.scale.setScalar(Math.max(0.001, k));
    if (u.id === 'cane') { this.cane(r, it, dt, grow); return; }
    const bones = r.who.model.rig.bones, bone = u.hand === 'L' ? bones.handL : bones.handR; if (m.parent !== bone) { bones.root.visible = true; bone.add(m); m.quaternion.copy(ALONG); }   // bones are hidden from the render passes unless they carry something
    const palm = r.who.model.rig.metrics.palm, th = b.handLen * 0.1, thin = u.id === 'phone' || u.id === 'tablet' ? 0.008 : size.r;
    if (u.id === 'biscuit') m.position.set(sg * b.handLen * 0.86, -b.handLen * 0.16, b.handLen * 0.12);           // between fingertips and thumb
    else if (u.id === 'tablet') m.position.set(sg * (palm + size.r * k * 0.9), -(th + thin), 0);                    // held by its edge
    else m.position.set(sg * palm, -(th + thin * it.scale), 0);
  }
  /** The stick: planted on the ground while the hand is low, stepping along when its owner walks; follows the hand when it is raised. */
  private cane(r: Run, it: Item, dt: number, grow: number) {
    const m = it.prop.mesh, o = r.who.model.object, L = PROP_SIZE.cane.h * it.scale, T = r.tip, i = it.use.hand === 'L' ? 0 : 1; if (m.parent !== o) o.add(m);
    r.who.anim.palm(i, hand); const cy = Math.cos(o.rotation.y), sy = Math.sin(o.rotation.y), hx = hand[0], hy = hand[1], hz = hand[2];
    const wx = o.position.x + hx * cy + hz * sy, wz = o.position.z - hx * sy + hz * cy; m.position.set(hx, hy, hz);
    // wanted ground point: under the hand, a little ahead, leading the walk
    const vx = isNaN(T[6]) ? 0 : (wx - T[6]) / Math.max(dt, 1e-3), vz = isNaN(T[7]) ? 0 : (wz - T[7]) / Math.max(dt, 1e-3); T[6] = wx; T[7] = wz; const lead = Math.min(0.2, 0.34 / Math.max(0.5, Math.hypot(vx, vz)));
    const gx = wx + sy * 0.05 + vx * lead, gz = wz + cy * 0.05 + vz * lead; if (isNaN(T[0])) { T[0] = gx; T[1] = gz; T[5] = 1; }
    if (T[5] >= 1 && Math.hypot(wx + sy * 0.05 - T[0], wz + cy * 0.05 - T[1]) > 0.2) { T[2] = T[0]; T[3] = T[1]; T[5] = 0; }
    let lift = 0; if (T[5] < 1) { T[5] = Math.min(1, T[5] + dt / STEP); const e = ease(T[5]); T[0] = T[2] + (gx - T[2]) * e; T[1] = T[3] + (gz - T[3]) * e; lift = Math.sin(Math.PI * T[5]) * 0.07; }
    const dx = T[0] - wx, dz = T[1] - wz, down = V.set(dx * cy - dz * sy, lift - hy, dx * sy + dz * cy), len = down.length(); Q.setFromUnitVectors(UP, down.multiplyScalar(-1 / Math.max(0.01, len)));
    // raised: the shaft runs out of the fist between the fingers
    const up = ease((hy - L * 1.1) / (L * 0.16)); if (up > 0) { Q2.set(hand[3], hand[4], hand[5], hand[6]); W.set(i ? 0.86 : -0.86, 0.5, 0).applyQuaternion(Q2); Q2.setFromUnitVectors(UP, W.normalize()); Q.slerp(Q2, up); }
    m.quaternion.copy(Q); const reach = Math.min(1.12, Math.max(0.86, len / L)); m.scale.set(it.scale * grow, it.scale * grow * (reach + (1 - reach) * up), it.scale * grow);
  }
  private throwIt(r: Run, it: Item) {
    const m = it.prop.mesh, o = r.who.model.object, v = it.use.throw!, cy = Math.cos(o.rotation.y), sy = Math.sin(o.rotation.y); this.scene.attach(m);
    this.flying.push({ prop: it.prop, v: new THREE.Vector3(v[0] * cy + v[2] * sy, v[1], -v[0] * sy + v[2] * cy), spin: new THREE.Vector3(9, 2, 5), t: 0, s: m.scale.x });
  }

  // ---------- every frame ----------
  /** `project` = world to CSS pixels. Call after the animators have run. */
  update(dt: number, project: (p: { x: number; y: number; z: number }) => { x: number; y: number; behind: boolean }) {
    for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; q.t -= dt; if (q.t < -2.2) this.queue.splice(i, 1); else if (q.t <= 0 && q.ready()) { this.queue.splice(i, 1); if (!this.busy(q.who)) this.cheer(q.who, q.when, q.side); } }
    for (let i = this.runs.length - 1; i >= 0; i--) {
      const r = this.runs[i], t = r.who.anim.poseT, d = r.def, o = r.who.model.object; r.wall += dt; if (r.place === 'side' && !o.visible) { r.who.anim.pose(null); this.end(i); continue; }   // out of view: nobody animates them, so the pose would hang
      if (t < 0 || r.wall > d.dur + 3) { this.end(i); continue; }
      r.at = t; const from = r.t; r.t = t;
      for (const it of r.items) {
        const u = it.use; if (it.done || t < u.from) continue; const grow = u.throw ? pop((t - u.from) / GROW) : pop((t - u.from) / GROW) * (1 - ease((t - u.to + GROW) / GROW));
        if (!it.on) { it.on = true; it.prop.mesh.layers.mask = r.place === 'side' ? 2 : 1; }
        if (t >= u.to) { it.done = true; if (u.throw) this.throwIt(r, it); else this.give(it.prop); continue; }
        this.hold(r, it, dt, grow); if (u.screen) { let s = u.screen[0]; for (const x of u.screen) if (t >= x[0]) s = x; it.prop.screen(s[1], t - Math.max(u.from, s[0])); }
      }
      if (d.fx) for (const f of d.fx) if (f.t > from && f.t <= t) { const b = r.who.model.rig.bones; r.fx.push(this.fx.pose(f.k, f.at === 'handL' ? b.handL : f.at === 'handR' ? b.handR : f.at === 'body' ? o : b.head, ROSTER[r.who.id].body.height, r.place === 'stage' && r.slot < SLOT.court)); }
      if (d.sfx && !r.quiet) for (const s of d.sfx) if (s[0] > from && s[0] <= t) this.audio.cue(s[1], r.place === 'side' ? 0.35 : 1);
      if (d.say && this.words && !r.quiet) {
        const a = d.sayAt ?? 0.6, on = t >= a && t < a + (d.sayFor ?? 2.1) * (r.place === 'court' ? r.rate : 1);
        if (on && !r.said) { r.said = true; this.ui.bubble(r.slot, d.say[(Math.random() * d.say.length) | 0], ROSTER[r.who.id].color, r.side, r.place === 'side'); }
        if (!on && r.said && !r.hush) { r.hush = true; this.ui.bubble(r.slot, null); }
        if (on) { const b = ROSTER[r.who.id].body; r.who.model.rig.bones.head.getWorldPosition(V); V.y += b.headH * 0.4; const c = project(V), x = c.x, y = c.y; V.y += b.headH * 0.5; const e = project(V); if (!c.behind) this.ui.bubbleAt(r.slot, x, y, Math.abs(y - e.y)); }
      }
    }
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i], m = f.prop.mesh; f.t += dt; f.v.y -= 9.8 * dt; m.position.addScaledVector(f.v, dt); m.rotateX(f.spin.x * dt); m.rotateY(f.spin.y * dt); m.rotateZ(f.spin.z * dt);
      if (m.position.y < 0.05 && f.v.y < 0) { m.position.y = 0.05; f.v.y *= -0.35; f.v.x *= 0.5; f.v.z *= 0.5; f.spin.multiplyScalar(0.45); } m.scale.setScalar(f.s * (1 - ease((f.t - FLY + 0.3) / 0.3))); if (f.t >= FLY) { this.give(f.prop); this.flying.splice(i, 1); }
    }
  }
  private end(i: number) { const r = this.runs[i]; this.runs.splice(i, 1); for (const it of r.items) if (!it.done) this.give(it.prop); r.who.model.rig.bones.root.visible = false; for (const f of r.fx) f.dead = true; if (r.said && !r.hush) this.ui.bubble(r.slot, null); }

  /** Character select: everybody on stage takes turns at showing off. `nudge` = that one was just locked in. */
  stage(dt: number, actors: Poser[], xs: number[]) {
    for (let i = 0; i < 2; i++) {
      const a = actors[i] ?? null; if (this.stageWho[i] !== a) { if (this.stageWho[i]) this.stop(this.stageWho[i]!); this.stageWho[i] = a; this.stageT[i] = 0.7 + i * 0.5; }
      if (!a || this.busy(a)) continue; if ((this.stageT[i] -= dt) > 0) continue; const id = this.pick(a.id, 'select'); this.stageT[i] = 1.6 + Math.random() * 1.8; if (id) this.start(a, id, 'stage', xs[i] < 0 ? 1 : -1, i);   // the bubble goes on the inner side: there is room between the head and the cards
    }
  }
  nudge(i: number) { const a = this.stageWho[i]; if (a && !this.busy(a)) this.stageT[i] = 0.05; }
  /** Offset from someone's mark while their pose walks them around: x left, z forward, yaw, in their own space. False = none. */
  walk(who: Poser, out: { x: number; z: number; yaw: number }): boolean {
    const r = this.of(who), p = r?.def.path; out.x = out.z = out.yaw = 0; if (!r || !p) return false; const t = Math.max(0, r.who.anim.poseT); let i = 0; while (i < p.length - 2 && t >= p[i + 1][0]) i++;
    const a = p[i], b = p[i + 1], e = ease((t - a[0]) / (b[0] - a[0])); out.x = a[1] + (b[1] - a[1]) * e; out.z = a[2] + (b[2] - a[2]) * e; out.yaw = (a[3] + (b[3] - a[3]) * e) * Math.PI / 180; return true;
  }
  /** The ball is back in play: hands free, now. */
  endCourt() { this.queue.length = 0; for (let i = this.runs.length - 1; i >= 0; i--) if (this.runs[i].place === 'court') { this.runs[i].who.anim.pose(null); this.end(i); } }
  /** After the last basket: the winners show off between their dances, the player of the match first and with words. */
  party(dt: number, actors: Poser[], s: MatchState) {
    if ((this.partyT -= dt) > 0) return; this.partyT = 0.1; const mvp = Math.max(0, s.mvp); let i = mvp;
    if (!actors[i] || this.busy(actors[i])) { i = -1; for (const p of s.players) if (p.team === s.winner && p.idx !== mvp && p.action === 'victory' && !this.busy(actors[p.idx])) i = p.idx; }
    const p = s.players[i]; if (!p || p.action !== 'victory' || p.team !== s.winner) return; const id = this.pick(p.char, i === mvp ? 'select' : 'cheer'); if (id && !pose(id).path) { this.start(actors[i], id, 'stage', 1, i === mvp ? SLOT.court : SLOT.side, i !== mvp); this.partyT = i === mvp ? 0.8 : 1.5 + Math.random(); }
  }
  /** The result screen is up: people carry on, but nothing is written over the scores. */
  silence() { this.words = false; for (const r of this.runs) if (r.said && !r.hush) { r.hush = true; this.ui.bubble(r.slot, null); } }
  sideSoon() { this.sideT = Math.min(this.sideT, 0.5); }
  /** Sideline life: now and then one of the bystanders in view does their thing. */
  side(dt: number, side: Poser[]) {
    if ((this.sideT -= dt) > 0) return; this.sideT = 3.5 + Math.random() * 4; const seen = side.filter(a => a.model.object.visible && !this.busy(a)); if (!seen.length || this.runs.some(r => r.place === 'side')) return;
    const a = seen[(Math.random() * seen.length) | 0], id = this.pick(a.id, a.sit ? 'sit' : 'idle'); if (id) this.start(a, id, 'side', a.model.object.position.x > 0 ? -1 : 1);
  }
}
