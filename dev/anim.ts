// Animation lab.  ?c=daddy,robert  &action=crossover  &t=0.2 (freeze)  &loop=1  &speed=5  &dir=-1  &variant=0  &real=0 (mannequin)
//  ?film=crossover&c=daddy,bright,robert   contact sheet: one row per character, &n=10 frames, &view=34|side|front|back, &from=&to= seconds
import * as THREE from 'three';
import type { CharacterModel } from '../src/core/api';
import { MOVES, type ActionId, type MoveDef } from '../src/data/moves';
import { CHAR_IDS, ROSTER, type CharId, type OutfitId } from '../src/data/roster';
import { BONES, createRig, PARENT, type BoneName } from '../src/characters/rig';
import { createAnimator, type Anim } from '../src/anim';
import { Scene } from '../src/anim/mock';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);
const chars = (q.get('c') ?? 'daddy').split(',').flatMap(c => (c === 'all' ? CHAR_IDS : [c])) as CharId[], film = q.get('film') as ActionId | null, action = (film ?? q.get('action') ?? 'move') as ActionId;
const real = q.get('real') !== '0', outfit = (q.get('outfit') ?? 'signature') as OutfitId;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight); document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#5d6875'); scene.add(new THREE.HemisphereLight('#dfe9ff', '#7a6a58', 1.3));
const sun = new THREE.DirectionalLight('#fff1dc', 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 5, bottom: -4, near: 0.5, far: 30 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; scene.add(sun, sun.target);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#77808b', roughness: 1 })); floor.receiveShadow = true; scene.add(floor);
const grid = new THREE.GridHelper(80, 160, '#3c434c', '#59626d'); grid.position.y = 0.002; scene.add(grid);
const hoop = new THREE.Group(); { const o = new THREE.MeshStandardMaterial({ color: '#ff6a1a' }), r = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.01, 8, 32).rotateX(Math.PI / 2), o); r.position.set(10.6, 3.05, 0); const bd = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.05, 1.8), new THREE.MeshStandardMaterial({ color: '#fff', transparent: true, opacity: 0.35 })); bd.position.set(11.04, 3.45, 0); hoop.add(r, bd); scene.add(hoop); }
const hoopSide = (x: number) => { hoop.rotation.y = x < 0 ? Math.PI : 0; };
const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 16), new THREE.MeshStandardMaterial({ color: '#e07a2c', roughness: 0.7 })); ballMesh.castShadow = true; scene.add(ballMesh);

// ---------- mannequin: left side blue, right side orange, so mix-ups are visible ----------
function mannequin(id: CharId): CharacterModel {
  const b = ROSTER[id].body, rig = createRig(b), object = new THREE.Group(), H = b.height, k = b.bulk; object.add(rig.bones.root);
  const M = { L: new THREE.MeshStandardMaterial({ color: '#4f7fd0', roughness: 0.6 }), R: new THREE.MeshStandardMaterial({ color: '#d98a45', roughness: 0.6 }), C: new THREE.MeshStandardMaterial({ color: '#c9ccd2', roughness: 0.6 }), D: new THREE.MeshStandardMaterial({ color: '#333', roughness: 0.6 }) };
  const add = (n: BoneName, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const s = new THREE.Mesh(g, m); s.position.set(x, y, z); s.castShadow = s.receiveShadow = true; rig.bones[n].add(s); return s; };
  const limb = (n: BoneName, to: BoneName, r0: number, m: THREE.Material) => { const a = rig.joints[n], c = rig.joints[to], v = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), l = v.length(), s = add(n, new THREE.CapsuleGeometry(r0, Math.max(0.01, l - r0), 4, 12), m); s.position.copy(v).multiplyScalar(0.5); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); };
  for (const s of ['L', 'R'] as const) {
    const m = M[s], sg = s === 'L' ? 1 : -1; limb(('arm' + s) as BoneName, ('fore' + s) as BoneName, 0.026 * H * k, m); limb(('fore' + s) as BoneName, ('hand' + s) as BoneName, 0.02 * H * k, m); limb(('thigh' + s) as BoneName, ('shin' + s) as BoneName, 0.042 * H * k, m); limb(('shin' + s) as BoneName, ('foot' + s) as BoneName, 0.029 * H * k, m);
    add(('hand' + s) as BoneName, new THREE.BoxGeometry(b.handLen * 0.52, b.handLen * 0.15, b.handLen * 0.42), m, sg * b.handLen * 0.26); add(('fingers' + s) as BoneName, new THREE.BoxGeometry(b.handLen * 0.48, b.handLen * 0.1, b.handLen * 0.4), M.C, sg * b.handLen * 0.24); add(('thumb' + s) as BoneName, new THREE.BoxGeometry(b.handLen * 0.14, b.handLen * 0.12, b.handLen * 0.3), M.D, 0, 0, b.handLen * 0.12);
    const j = rig.joints, an = j.footL[1], fl = 0.152 * H; add(('foot' + s) as BoneName, new THREE.BoxGeometry(0.055 * H, an, fl * 0.75), m, 0, -an / 2, fl * 0.18); add(('toe' + s) as BoneName, new THREE.BoxGeometry(0.055 * H, 0.03 * H, fl * 0.4), M.C, 0, 0, fl * 0.2);
  }
  add('hips', new THREE.SphereGeometry(1, 16, 12).scale(b.hipW * 0.5 + 0.045 * H * k, 0.06 * H, 0.062 * H * k), M.D); add('spine', new THREE.SphereGeometry(1, 16, 12).scale(b.hipW * 0.5 + 0.03 * H * k, 0.08 * H, 0.058 * H * k + b.belly * 0.05 * H), M.C, 0, 0, b.belly * 0.02 * H);
  add('chest', new THREE.SphereGeometry(1, 16, 12).scale(b.shoulderW * 0.5, 0.1 * H, 0.066 * H * k), M.C, 0, 0.02 * H); add('neck', new THREE.CapsuleGeometry(0.03 * H, 0.03 * H), M.C);
  const h = b.headH; add('head', new THREE.SphereGeometry(1, 20, 16).scale(h * 0.36, h * 0.5, h * 0.42), M.C, 0, h * 0.4); add('head', new THREE.ConeGeometry(h * 0.07, h * 0.18, 8).rotateX(Math.PI / 2), M.D, 0, h * 0.34, h * 0.45); for (const s of [1, -1]) add('head', new THREE.SphereGeometry(h * 0.05), M.D, s * h * 0.15, h * 0.45, h * 0.37);
  for (const n of BONES) void PARENT[n];
  return { id, outfit: 'signature', rig, object, face: { blink: 0, smile: 0, mouth: 0, brow: 0, eyeX: 0, eyeY: 0 }, update() {}, setTeam() {}, dispose() {} };
}
const mods = import.meta.glob('../src/characters/index.ts');
async function model(id: CharId): Promise<CharacterModel> {
  const load = mods['../src/characters/index.ts'];
  if (real && load) try { return await ((await load()) as any).loadCharacter(id, outfit, { quality: 'medium' }); } catch (e) { hud.textContent += `\n${id}: mannequin (${String(e).slice(0, 160)})`; }
  return mannequin(id);
}

const cam = new THREE.PerspectiveCamera(18, 1, 0.1, 100), hud = document.getElementById('hud')!;
const opts = () => ({ speed: q.has('speed') ? num('speed', 0) : undefined, dir: num('dir', 1), variant: q.has('variant') ? num('variant', 0) : undefined, heading: q.has('heading') ? num('heading', 0) : undefined, face: q.has('face') ? num('face', 0) : undefined, ball: q.has('ball') ? q.get('ball') === '1' : undefined, hand: (q.get('hand') ?? 'R') as 'L' | 'R', pre: (q.get('pre') ?? undefined) as ActionId | undefined, exit: q.has('exit') ? num('exit', 0) : undefined });
function aim(cx: number, cy: number, cz: number, h: number, aspect: number, yaw: number, view: string) {
  const a = yaw + (view === 'side' ? -Math.PI / 2 : view === 'front' ? 0 : view === 'back' ? Math.PI : view === 'left' ? Math.PI / 2 : -0.75), d = h / 2 / Math.tan((cam.fov * Math.PI) / 360); cam.aspect = aspect;
  cam.position.set(cx + Math.sin(a) * d, cy + d * 0.12 + h * 0.1, cz + Math.cos(a) * d); cam.lookAt(cx, cy, cz); cam.updateProjectionMatrix(); sun.position.set(cx + 3, 9, cz + 5); sun.target.position.set(cx, cy, cz); sun.target.updateMatrixWorld();
}

async function runFilm() {
  const n = num('n', 10), views = (q.get('view') ?? '34').split(','), rows = chars.length * views.length, W = innerWidth, Hh = innerHeight, cw = W / n, ch = Hh / rows;
  const m: MoveDef = MOVES[action], dunk = m.kind === 'dunk', loop = !isFinite(m.dur), span = loop ? num('span', 1.2) : m.dur, from = num('from', loop ? 1.2 : -0.08), to = num('to', loop ? from + span : span + 0.12);
  renderer.autoClear = false; renderer.setScissorTest(true); renderer.clear(); const label = document.createElement('div'); label.style.cssText = 'position:fixed;inset:0;pointer-events:none'; document.body.append(label);
  let r = 0; for (const c of chars) {
    const mo = await model(c); scene.add(mo.object); const an = createAnimator(mo, ROSTER[c]) as Anim, H = ROSTER[c].body.height;
    const s = new Scene(c, action, { ...opts(), lead: 1 }); if (loop) { s.begin(action); s.o = { ...s.o }; } const dt = 1 / 60; let t = loop ? 0 : -1.0, i = 0;
    const solo = m.kind === 'emote', tall = dunk ? 4.4 : H * (['jumper', 'block', 'rebound', 'layup'].includes(action) ? 1.75 + 1.1 * s.g.small : q.has('zoom') ? num('zoom', 1.4) : 1.42), shot = (time: number) => {
      ballMesh.position.copy(s.ball.pos as any); ballMesh.visible = s.ball.holder === 0 || s.ball.mode !== 'loose' || dunk; const p = s.p, look = dunk ? [p.pos.x + 0.15, 2.0, p.pos.z] : [p.pos.x, tall / 2 - H * 0.08, p.pos.z];
      views.forEach((v, k) => { aim(look[0], look[1], look[2], tall, cw / ch, solo ? 0 : p.action === 'spin' || p.action === 'threeSixty' ? s.heading : p.yaw, v); renderer.setViewport(i * cw, Hh - (r + k + 1) * ch, cw, ch); renderer.setScissor(i * cw, Hh - (r + k + 1) * ch, cw, ch); renderer.clear(); renderer.render(scene, cam); });
      const d = document.createElement('div'); d.style.cssText = `position:absolute;left:${i * cw + 4}px;top:${r * ch + 2}px;font-size:11px;color:#fff`; d.textContent = (i ? '' : c + ' ') + time.toFixed(2); label.append(d); i++;
    };
    if (solo) an.play(loop ? action : (q.get('pre') ?? 'showcase') as ActionId, loop ? num('variant', 0) : 0);
    while (i < n) {
      if (!loop && t < 0 && t + dt >= -1e-9) { s.begin(action); s.p.t = -dt; t = -dt; if (solo && action !== 'showcase') an.play(action, num('variant', 0)); }
      s.step(dt); t += dt; if (solo) an.updateSolo(dt); else an.update(dt, s.p, s.ctx); if (t >= from + (i * (to - from)) / (n - 1) - 1e-6) shot(t);
    }
    scene.remove(mo.object); r += views.length;
  }
}
/** ?sim=1&c=daddy&action=dunkOne[&vs=mommy][&skip=n]: finds the action in a real computer-played match and films it with the real states. */
async function runSim() {
  const { createMatch } = await import('../src/sim'), { NO_INPUT } = await import('../src/core/types');
  const n = num('n', 10), W = innerWidth, Hh = innerHeight, cw = W / n, ch = Hh / chars.length, view = q.get('view') ?? 'side', acts = (q.get('action') ?? 'dunkOne').split(','); let r = 0;
  renderer.autoClear = false; renderer.setScissorTest(true); renderer.clear(); const label = document.createElement('div'); label.style.cssText = 'position:fixed;inset:0;pointer-events:none'; document.body.append(label);
  for (const c of chars) {
    const make = (seed: number) => createMatch({ teams: [[c], [(q.get('vs') ?? (c === 'mommy' ? 'daddy' : 'mommy')) as CharId]], humans: [], difficulty: 'legend', scoreTo: 99, shotClock: 14, seed });
    let seed = num('seed', 1), at = -1, what = '', skip = num('skip', 0); for (; seed < num('seed', 1) + 14 && at < 0; seed++) { const m = make(seed); let prev = '', pt = 0; for (let i = 0; i < 60 * 90; i++) { m.step([NO_INPUT, NO_INPUT]); const p = m.state.players[0]; if (i > 90 && acts.includes(p.action) && (p.action !== prev || p.t < pt) && --skip < 0) { at = i; what = p.action; break; } prev = p.action; pt = p.t; } if (at >= 0) break; }
    if (at < 0) { hud.textContent += `\n${c}: never happened`; r++; continue; }
    const m = make(seed), mo = await model(c), p = m.state.players[0], an = createAnimator(mo, ROSTER[c]) as Anim, H = ROSTER[c].body.height; scene.add(mo.object); ballMesh.visible = true;
    const from = num('from', -0.15), span = num('span', 1.3), tall = num('tall', MOVES[p.action].kind === 'dunk' || /dunk|sig|toma|wind|three/.test(what) ? 4.6 : H * 1.6); let k = 0; const ctx = { ball: m.state.ball, ballR: 0.12, players: m.state.players, time: 0 };
    for (let i = 0; k < n; i++) {
      m.step([NO_INPUT, NO_INPUT]); ctx.time = m.state.time; if (i < at - 90) continue; an.update(1 / 60, p, ctx); const time = (i - at) / 60; if (time < from + (k * span) / (n - 1) - 1e-6) continue;
      ballMesh.position.copy(m.state.ball.pos as any); hoopSide(p.pos.x); aim(p.pos.x, tall > 3 ? 2.1 : tall / 2 - H * 0.08, p.pos.z, tall, cw / ch, num('yaw', Math.sign(p.pos.x) * Math.PI / 2), view); renderer.setViewport(k * cw, Hh - (r + 1) * ch, cw, ch); renderer.setScissor(k * cw, Hh - (r + 1) * ch, cw, ch); renderer.clear(); renderer.render(scene, cam);
      const d = document.createElement('div'); d.style.cssText = `position:absolute;left:${k * cw + 4}px;top:${r * ch + 2}px;font-size:11px;color:#fff`; d.textContent = `${k ? '' : c + ' '}${p.action} ${p.t.toFixed(2)}`; label.append(d); k++;
    }
    scene.remove(mo.object); r++;
  }
}
/** ?drill=1&c=daddy: a scripted player on the real sim: sprint, dead stop, 180 turn, 90 cut. Frames follow the clock in seconds. */
async function runDrill() {
  const { createMatch } = await import('../src/sim'), { NO_INPUT } = await import('../src/core/types');
  const n = num('n', 12), W = innerWidth, Hh = innerHeight, cw = W / n, ch = Hh / chars.length, from = num('from', 0.6), span = num('span', 1.4); let r = 0;
  renderer.autoClear = false; renderer.setScissorTest(true); renderer.clear(); const label = document.createElement('div'); label.style.cssText = 'position:fixed;inset:0;pointer-events:none'; document.body.append(label);
  for (const c of chars) {
    const m = createMatch({ teams: [[c], [c === 'mommy' ? 'daddy' : 'mommy']], humans: [{ id: 0, team: 0 }], difficulty: 'rookie', scoreTo: 99, shotClock: 0, seed: 3, practice: true }), mo = await model(c), p = m.state.players[0], an = createAnimator(mo, ROSTER[c]) as Anim, H = ROSTER[c].body.height, ctx = { ball: m.state.ball, ballR: 0.12, players: m.state.players, time: 0 }; scene.add(mo.object); for (let i = 0; i < 600 && m.state.phase !== 'live'; i++) m.step([NO_INPUT, NO_INPUT]);
    let k = 0; for (let i = 0; k < n; i++) {
      const t = i / 60, u = t % 4, x = u < 1 ? 1 : u < 1.6 ? 0 : u < 2.4 ? 1 : u < 3.2 ? -1 : 0, z = u >= 3.2 ? 1 : 0; m.step([{ ...NO_INPUT, mx: x, mz: z, turbo: q.has('turbo'), shoot: q.has('shoot') && t > num('shoot', 1) && t < num('shoot', 1) + 0.5 }, NO_INPUT]); ctx.time = m.state.time; an.update(1 / 60, p, ctx); if (t < from + (k * span) / (n - 1) - 1e-6) continue;
      ballMesh.position.copy(m.state.ball.pos as any); aim(p.pos.x, H * 0.72, p.pos.z, H * 1.6, cw / ch, num('yaw', 0), q.get('view') ?? 'front'); renderer.setViewport(k * cw, Hh - (r + 1) * ch, cw, ch); renderer.setScissor(k * cw, Hh - (r + 1) * ch, cw, ch); renderer.clear(); renderer.render(scene, cam);
      const d = document.createElement('div'); d.style.cssText = `position:absolute;left:${k * cw + 4}px;top:${r * ch + 2}px;font-size:11px;color:#fff`; d.textContent = `${k ? '' : c + ' '}${t.toFixed(2)} v${Math.hypot(p.vel.x, p.vel.z).toFixed(1)} ${p.action}`; label.append(d); k++;
    }
    scene.remove(mo.object); r++;
  }
}
async function runLive() {
  const items = await Promise.all(chars.map(async (c, i) => { const mo = await model(c); scene.add(mo.object); return { c, mo, an: createAnimator(mo, ROSTER[c]) as Anim, s: new Scene(c, action, { ...opts(), lead: 1 }), next: 1, x: (i - (chars.length - 1) / 2) * num('gap', 1.3) }; }));
  const freeze = q.has('t'), m: MoveDef = MOVES[action], solo = m.kind === 'emote', view = q.get('view') ?? '34', H = Math.max(...chars.map(c => ROSTER[c].body.height)), dunk = m.kind === 'dunk';
  const run = (dt: number) => { for (const it of items) { const o = it.mo.object; if (solo) { o.position.set(it.x, 0, 0); if (it.next === 1) { it.an.play(action, num('variant', 0)); it.next = 0; } it.an.updateSolo(dt); continue; }
    if (it.next > 0) { it.next -= dt; if (it.next <= 0) it.s.begin(action); } else if (isFinite(m.dur) && it.s.p.action === 'move' && it.s.p.t > 0.8 && q.has('loop')) { const n = new Scene(it.c, action, { ...opts(), lead: 0.8 }); it.s = n; it.next = 0.8; } it.s.step(dt); it.an.update(dt, it.s.p, it.s.ctx); } };
  const draw = () => { const p = items[0].s.p, tall = q.has('zoom') ? num('zoom', 2) * H : dunk ? 4.6 : H * 1.5; ballMesh.position.copy(items[0].s.ball.pos as any); ballMesh.visible = !solo; aim(solo ? 0 : p.pos.x, dunk ? 2.1 : tall / 2 - H * 0.1, solo ? 0 : p.pos.z, tall, innerWidth / innerHeight, solo ? 0 : items[0].s.heading, view); renderer.render(scene, cam); };
  if (freeze) { const T = num('t', 0) + (solo ? 0 : 1), n = Math.round(T * 60); for (let i = 0; i < n; i++) run(1 / 60); draw(); hud.textContent = `${chars} ${action} t=${q.get('t')}`; return; }
  let last = performance.now(); const tick = () => { const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000) * num('slow', 1); last = now; run(dt); draw(); requestAnimationFrame(tick); }; tick();
  const sel = document.createElement('select'); for (const a in MOVES) sel.add(new Option(a, a, a === action, a === action)); sel.onchange = () => { q.set('action', sel.value); location.search = q.toString(); }; document.getElementById('ui')!.append(sel);
}
(q.has('drill') ? runDrill() : q.has('sim') ? runSim() : film ? runFilm() : runLive()).then(() => { (window as any).ready = true; }, e => { console.error(e); hud.textContent = String(e); });
