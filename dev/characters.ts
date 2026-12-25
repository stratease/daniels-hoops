// ?c=daddy&outfit=signature&pose=stand&yaw=30&team=%23e4572e   one character
// ?all=1[&outfit=]                                              the whole family at true relative heights
// ?c=..&sheet=stand,reach,squat,run&yaws=0,180,50               pose x view contact sheet
// extras: q=high|medium|low, zoom=1.0, fy=0.5 (focus height as a fraction), spin=1, live=1 (cycles through poses)
import * as THREE from 'three';
import { loadCharacter, type CharacterModelX } from '../src/characters';
import { CHAR_IDS, type CharId, type OutfitId } from '../src/data/roster';
import type { BoneName, Rig } from '../src/characters/rig';
import { BIND_POSE } from '../src/characters/rig';

const q = new URLSearchParams(location.search), W = window as any; const num = (k: string, d: number) => (q.has(k) ? +q.get(k)! : d);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(innerWidth, innerHeight); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; document.body.append(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#9aa3ae'); const sun = new THREE.DirectionalLight('#fff1dd', 3); sun.position.set(2.5, 5, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; scene.add(sun, new THREE.HemisphereLight('#dfe9f6', '#7a7068', 1.1)); const rim = new THREE.DirectionalLight('#cfe0ff', 1.1); rim.position.set(-3, 3, -4); scene.add(rim);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: '#8d9197', roughness: 0.95 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 60);

type Rot = Partial<Record<BoneName, [number, number, number]>>; type Pose = Rot & { fly?: number };
const sym = (r: Rot): Rot => { const o: any = { ...r }; for (const k in r) if (k.endsWith('L')) { const [x, y, z] = (r as any)[k]; o[k.slice(0, -1) + 'R'] = [x, -y, -z]; } return o; };
export const POSES: Record<string, Pose> = {
  tpose: {}, bind: BIND_POSE as Rot,
  stand: sym({ armL: [0.1, -0.12, -1.28], foreL: [0, -0.3, 0], handL: [0.5, 0, 0], thighL: [-0.03, 0.12, 0.06], shinL: [0.06, 0, 0], footL: [-0.03, 0, -0.06], fingersL: [0, 0, -0.15] }),
  reach: sym({ clavL: [0, 0, 0.35], armL: [0, -0.15, 1.18], foreL: [0, -0.12, 0], thighL: [0, 0, 0.06], footL: [0, 0, -0.06] }),
  squat: { ...sym({ thighL: [-1.95, 0.35, 0.3], shinL: [2.2, 0, 0], footL: [-0.55, 0, 0], armL: [0.2, -1.1, -0.35], foreL: [0, -0.7, 0] }), spine: [0.4, 0, 0], chest: [0.15, 0, 0], neck: [-0.35, 0, 0] },
  defend: { ...sym({ thighL: [-1.0, 0.3, 0.32], shinL: [1.25, 0, 0], footL: [-0.3, 0, -0.3], armL: [0.2, -0.5, -0.35], foreL: [0, -0.9, 0] }), spine: [0.35, 0, 0], neck: [-0.3, 0, 0] },
  run: { thighL: [-1.25, 0, 0.04], shinL: [1.45, 0, 0], footL: [0.1, 0, 0], thighR: [0.6, 0, -0.03], shinR: [0.95, 0, 0], footR: [0.5, 0, 0], toeR: [-0.4, 0, 0], armL: [0.7, 0.2, -1.25], foreL: [0, -1.5, 0], armR: [-0.9, 0.5, 1.2], foreR: [0, 1.5, 0], spine: [0.18, -0.15, 0], chest: [0.08, -0.15, 0], neck: [-0.15, 0.2, 0] },
  dunk: { thighL: [-1.7, 0.1, 0.15], shinL: [2.1, 0, 0], footL: [0.5, 0, 0], thighR: [-0.5, 0, -0.1], shinR: [1.7, 0, 0], footR: [0.6, 0, 0], clavR: [0, 0, -0.35], armR: [0, 0.35, -1.1], foreR: [0, 0.25, 0], fingersR: [0, 0, 0.5], armL: [0.3, -0.6, -0.6], foreL: [0, -0.8, 0], spine: [0.1, 0, 0.1], neck: [-0.35, 0, 0], fly: 0.35 },
  sit: { ...sym({ thighL: [-1.55, 0.1, 0.1], shinL: [1.5, 0, 0], armL: [0.2, -0.35, -1.15], foreL: [0, -0.8, 0] }), spine: [0.1, 0, 0] },
  bow: { ...sym({ armL: [0, -1.2, -0.7], foreL: [0, -0.3, 0], thighL: [-0.9, 0, 0.06], shinL: [0.4, 0, 0] }), spine: [0.5, 0, 0], chest: [0.4, 0, 0] },
  cross: { ...sym({ thighL: [-0.1, 0.1, 0.08] }), armL: [0.3, -0.9, -1.1], foreL: [0, -2.1, 0.25], armR: [0.2, 0.75, 1.15], foreR: [0, 2.0, -0.35] },
};
const v = new THREE.Vector3();
function applyPose(m: CharacterModelX, p: Pose) { const r: Rig = m.rig; for (const n in r.bones) { const e = (p as any)[n] ?? [0, 0, 0]; r.bones[n as BoneName].rotation.set(e[0], e[1], e[2]); }
  const h = r.bones.hips; h.position.y = r.joints.hips[1]; m.object.updateMatrixWorld(true); let lo = 9; for (const n of ['footL', 'footR', 'toeL', 'toeR'] as BoneName[]) { r.bones[n].getWorldPosition(v); lo = Math.min(lo, v.y - m.object.position.y - (n.startsWith('foot') ? r.joints.footL[1] : r.joints.toeL[1])); } h.position.y -= lo; h.position.y += (p.fly ?? 0) * r.body.height; }
const mixPose = (a: Pose, b: Pose, t: number): Pose => { const o: any = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { if (k === 'fly') { o.fly = (a.fly ?? 0) * (1 - t) + (b.fly ?? 0) * t; continue; } const x = (a as any)[k] ?? [0, 0, 0], y = (b as any)[k] ?? [0, 0, 0]; o[k] = x.map((e: number, i: number) => e + (y[i] - e) * t); } return o; };
const settle = (m: CharacterModelX, n = 90) => { for (let i = 0; i < n; i++) m.update(1 / 60); };

async function main() {
  const outfit = (q.get('outfit') ?? 'signature') as OutfitId, team = q.get('team') ?? undefined, quality = (q.get('q') ?? 'high') as any; const models: CharacterModelX[] = []; W.info = [];
  const get = async (id: CharId, o: OutfitId = outfit) => { const t = performance.now(), m = await loadCharacter(id, o, { teamColor: team, quality }); W.info.push(`${id}/${o} total ${Math.round(performance.now() - t)}ms body ${m.stats.bodyMs} (geo ${m.stats.geoMs} paint ${m.stats.paintMs}) head ${m.stats.headMs}ms tris ${m.stats.tris} body ${m.stats.bodyTris}`); models.push(m); scene.add(m.object); return m; };
  const sheet = q.get('sheet'), ids = q.get('all') ? CHAR_IDS : ((q.get('c') ?? 'daddy').split(',') as CharId[]);
  const view = (aspect: number, h: number, yaw: number, zoom: number, fy: number, x = 0) => { cam.aspect = aspect; const d = (h * 0.62) / Math.tan((cam.fov * Math.PI) / 360) / zoom; const a = (yaw * Math.PI) / 180, pitch = num('pitch', 5) * Math.PI / 180; cam.position.set(x + Math.sin(a) * d * Math.cos(pitch), h * fy + Math.sin(pitch) * d, Math.cos(a) * d * Math.cos(pitch)); cam.lookAt(x, h * fy, 0); cam.updateProjectionMatrix(); };
  if (sheet) {
    const poses = sheet.split(','), yaws = (q.get('yaws') ?? '0,180,50').split(',').map(Number); const list: CharacterModelX[] = []; for (const id of ids) for (const o of (q.get('outfits') ?? outfit).split(',')) { const m = await get(id, o as OutfitId); m.object.visible = false; list.push(m); }
    const cells: [CharacterModelX, string, number][] = []; for (const m of list) for (const p of poses) for (const y of yaws) cells.push([m, p, y]); const cols = num('cols', Math.min(cells.length, poses.length > 1 ? yaws.length * Math.max(1, Math.floor(8 / yaws.length)) : yaws.length)), rows = Math.ceil(cells.length / cols), cw = innerWidth / cols, ch = innerHeight / rows; renderer.setScissorTest(true);
    cells.forEach(([m, p, y], i) => { for (const o of list) o.object.visible = o === m; applyPose(m, POSES[p]); settle(m, 60); const x = (i % cols) * cw, yy = innerHeight - (Math.floor(i / cols) + 1) * ch; renderer.setViewport(x, yy, cw, ch); renderer.setScissor(x, yy, cw, ch); const h = m.rig.body.height; const tall = p === 'reach' || p === 'dunk' ? 1.22 : 1; view(cw / ch, h * tall, y, num('zoom', 1), num('fy', 0.5)); renderer.render(scene, cam); });
    W.ready = true; return; }
  let x = 0; const xs: number[] = []; for (const id of ids) { const m = await get(id); const w = m.rig.body.shoulderW * 0.75 + 0.22; if (xs.length) x += w; xs.push(x); x += w; } models.forEach((m, i) => { m.object.position.x = xs[i] - (x - models[0].rig.body.shoulderW * 0.75 - 0.22) / 2 * (models.length > 1 ? 1 : 0); m.object.rotation.y = 0; });
  let pose = q.get('pose') ?? 'stand', yaw = num('yaw', 0), zoom = num('zoom', 1), fy = num('fy', 0.5); const H = Math.max(...models.map(m => m.rig.body.height)); const setAll = (p: Pose) => models.forEach(m => applyPose(m, p)); setAll(POSES[pose]); models.forEach(m => settle(m));
  const draw = () => { const asp = innerWidth / innerHeight; view(asp, models.length > 1 ? Math.max(H, (x + 0.3) / asp / 1.15) : H, yaw, zoom, models.length > 1 ? num('fy', 0.5) : fy); renderer.render(scene, cam); };
  W.models = models; W.three = THREE; W.setPose = (p: string | Pose, t = 1, from?: string) => { const b = typeof p === 'string' ? POSES[p] : p; setAll(from ? mixPose(POSES[from], b, t) : b); models.forEach(m => settle(m, 40)); draw(); }; W.view = (y: number, z = 1, f = 0.5) => { yaw = y; zoom = z; fy = f; draw(); }; W.draw = draw; W.face = (f: any) => { models.forEach(m => { Object.assign(m.face, f); m.update(1 / 60); }); draw(); };
  W.bench = (n = 2000) => { const m = models[0]; const t = performance.now(); for (let i = 0; i < n; i++) m.update(1 / 60); return ((performance.now() - t) / n).toFixed(4) + ' ms per update'; }; W.calls = () => renderer.info.render; W.programs = () => (renderer.info.programs ?? []).map(x => x.name + ' ' + x.cacheKey.slice(0, 60));
  draw(); if (q.get('spin') || q.get('live')) { const seq = ['stand', 'run', 'squat', 'reach', 'dunk', 'sit', 'defend']; const t0 = performance.now(); let last = t0; const loop = (now: number) => { requestAnimationFrame(loop); const t = (now - t0) / 1000, dt = (now - last) / 1000; last = now; if (q.get('live')) { const i = Math.floor(t / 1.2) % seq.length, f = Math.min(1, (t / 1.2 % 1) * 2); setAll(mixPose(POSES[seq[i]], POSES[seq[(i + 1) % seq.length]], f * f * (3 - 2 * f))); } models.forEach(m => m.update(dt)); if (q.get('spin')) yaw = t * 40; draw(); }; requestAnimationFrame(loop); }
  W.ready = true;
}
main().catch(e => { console.error(e.stack ?? e); W.ready = true; });
