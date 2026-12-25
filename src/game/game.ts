// The conductor: owns the scene, the clock and the current match, and fans events out to court, effects, audio and UI.
import * as THREE from 'three';
import { COURT, NO_INPUT } from '../core/types';
import type { CourtId, GameEvent, MatchConfig, MatchState, PadInput } from '../core/types';
import type { Animator, Audio, CharacterModel, CourtView, Fx, GameHost, GameRenderer, Input, Match, MatchSetup, Quality, Settings, ShowcaseSlot, UI } from '../core/api';
import { CHAR_IDS, ROSTER, type CharId, type OutfitId } from '../data/roster';
import { loadCharacter } from '../characters';
import { createAnimator } from '../anim';
import { createMatch } from '../sim';
import { createCourt } from '../courts';
import { createGameRenderer } from '../render/renderer';
import { createFx } from '../render/fx';
import { createBall } from '../render/ball';
import { createInput } from '../input';
import { createAudio } from '../audio';
import { createUI } from '../ui';
import { GameCamera } from './camera';
import { Recorder, StateView, type Snap } from './interp';
import { Markers } from './markers';
import { Portraits } from './portraits';
import { TEAM_COLORS } from './teams';
import { PoseDirector } from './poses';
import { BAKED } from './portraits.baked';

const TICK = 1 / 60;
const poolKey = (id: CharId, outfit: OutfitId, lite: boolean) => `${id}|${outfit}|${lite}`;
/** Who takes the bench when not playing. */
const SITTERS: CharId[] = ['grandma', 'robert', 'nathan'];
interface Actor { id: CharId; outfit: OutfitId; lite: boolean; model: CharacterModel; anim: Animator; sit?: boolean }
interface Live { setup: MatchSetup | null; match: Match; view: StateView; rec: Recorder; actors: Actor[]; vs: MatchState; side: Actor[]; sizes: number[] }
interface Replay { idx: number; from: number; slam: number; to: number; pos: number; side: number; style: number }

/** Seconds between the last basket and the result screen: the player of the match gets a moment first. */
const SCORES_AT = 4.2;

export class Game implements GameHost {
  readonly scene = new THREE.Scene(); readonly gr: GameRenderer; readonly camera = new GameCamera();
  readonly input: Input; readonly audio: Audio; readonly ui: UI;
  private fx: Fx; private ball = createBall('classic'); private markers = new Markers(); private portraits = new Portraits();
  private courtView: CourtView | null = null; private courtId: CourtId | null = null; private courtJob: Promise<void> = Promise.resolve(); private courts = new Map<CourtId, CourtView>();
  private live: Live | null = null; private demo = true;
  private stage: { slots: ShowcaseSlot[]; actors: Actor[]; job: number; xs: number[] } = { slots: [], actors: [], job: 0, xs: [0, 0] };
  private mode: 'attract' | 'showcase' | 'court' | 'match' = 'attract';
  private acc = 0; private last = 0; private time = 0; private paused = false; private busy = true;
  private freeze = 0; private slow = 1; private slowT = 0; private excite = 0.2;
  private replay: Replay | null = null; private pending: (Replay & { wait: number }) | null = null; private lastReplay = -99;
  private poses: PoseDirector; private introDone = false; private overT = 0; private overShown = false; private tag: HTMLDivElement;
  private pool = new Map<string, Actor[]>();
  quality: Quality; private auto = true; private frameAvg = 16; private slowFor = 0; private inputs: [PadInput, PadInput] = [{ ...NO_INPUT }, { ...NO_INPUT }];
  stats = { fps: 0, cpu: 0 };

  // Beauty lights for the character select stage. Always in the scene (intensity 0) because changing the light count recompiles every shader.
  private stageKey = new THREE.DirectionalLight(0xfff0dc, 0); private stageRim = new THREE.DirectionalLight(0xbfd8ff, 0);

  constructor(readonly canvas: HTMLCanvasElement, root: HTMLElement) {
    this.quality = loadQuality() ?? guessQuality();
    this.gr = createGameRenderer(canvas, this.quality); this.gr.dynamic = true;
    // Reading shader logs blocks until each compile finishes, one by one. Without it the driver compiles in parallel: seconds saved on Windows.
    this.gr.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    this.fx = createFx(this.quality);
    this.scene.add(this.fx.object, this.ball.object, this.markers.object); this.ball.object.visible = false;
    this.stageKey.position.set(-2.5, 3.6, 9); this.stageKey.target.position.set(0, 1.1, 1.5); this.stageRim.position.set(4, 4, -4); this.stageRim.target.position.set(0, 1, 1.5);
    this.scene.add(this.stageKey, this.stageKey.target, this.stageRim, this.stageRim.target);
    this.input = createInput(); this.audio = createAudio(); this.ui = createUI(root, this, this.input, this.audio);
    this.poses = new PoseDirector(this.scene, this.fx, this.audio, this.ui);
    this.tag = document.createElement('div'); this.tag.textContent = 'REPLAY';
    this.tag.style.cssText = 'position:fixed;left:3.2vw;top:4vh;font:italic 900 3.4vh/1 Impact,"Arial Narrow",sans-serif;letter-spacing:.08em;color:#fff;background:#d7263d;padding:.35em .7em;transform:skewX(-9deg);display:none;z-index:5;pointer-events:none';
    root.appendChild(this.tag);
    const fit = () => { this.W = innerWidth; this.H = innerHeight; this.gr.resize(this.W, this.H); this.camera.resize(this.W, this.H); };
    addEventListener('resize', fit); fit();
    document.addEventListener('visibilitychange', () => { this.last = 0; });
  }

  /** `#lab` starts without the title demo and sideline family, for quick frame-exact tests. */
  readonly lab = location.hash === '#lab';

  async boot() {
    if (this.lab) { this.busy = false; this.ui.loading(1); return; }
    this.ui.loading(0.05, 'Chalking the lines');
    await this.setCourt('xmas'); this.ui.loading(0.35, 'Calling the family');
    await this.startAttract(p => this.ui.loading(0.35 + 0.6 * p, 'Lacing up'));
    await this.warmUp();
    this.busy = false; this.ui.loading(1); this.ui.boot();
    requestAnimationFrame(this.frame);
    if (!Object.keys(BAKED).length) void (async () => { for (const id of CHAR_IDS) await this.portraits.get(id).catch(() => ''); })();
  }

  /** Compiles everything, then draws a few real frames and waits until the GPU has truly finished them. The driver builds its pipelines on first use, and that belongs behind the loading screen, not in the tip-off. */
  private async warmUp() {
    this.poses.warm(true); await this.gr.compile(this.scene, this.camera.cam);
    const gl = this.gr.renderer.getContext() as WebGL2RenderingContext, until = performance.now() + 8000;
    for (let i = 0; i < 3; i++) {
      this.gr.render(this.scene, this.camera.cam, TICK);
      const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!f) break; gl.flush();
      while (gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() < until && !gl.isContextLost()) await new Promise(r => setTimeout(r, 12));
      gl.deleteSync(f);
    }
    this.poses.warm(false);
  }

  // ---------- GameHost ----------
  async start(setup: MatchSetup) {
    this.busy = true; this.ui.loading(0.05, 'Walking to the court'); await nextFrame();
    this.clearStage(); this.dropLive(); this.settleQuality();
    await this.setCourt(setup.court); this.ui.loading(0.35, 'Lacing up');
    const cfg: MatchConfig = {
      teams: [setup.teams[0].map(t => t.char), setup.teams[1].map(t => t.char)],
      humans: setup.mode === 'coop' || (setup.mode === 'tour' && setup.players === 2) ? [{ id: 0, team: 0 }, { id: 1, team: 0 }]
        : setup.players === 2 ? [{ id: 0, team: 0 }, { id: 1, team: 1 }] : [{ id: 0, team: 0 }],
      difficulty: setup.difficulty, scoreTo: setup.scoreTo, shotClock: setup.shotClock ? 24 : 0, seed: (Math.random() * 1e9) | 0, practice: setup.mode === 'practice',
    };
    this.ball.setSkin(setup.ball);
    await this.buildLive(cfg, setup, p => this.ui.loading(0.35 + 0.6 * p, 'Lacing up'));
    this.demo = false; this.mode = 'match'; this.paused = false; this.overT = 0; this.overShown = false; this.audio.duck(false);
    this.camera.snap(); await this.warmUp();
    this.audio.music(setup.court); this.busy = false; this.last = 0; this.ui.loading(1);
  }
  setPaused(p: boolean) { this.paused = p; this.audio.duck(p); this.last = 0; }
  quit() {
    this.busy = true; this.paused = false; this.audio.duck(false); this.clearStage(); this.dropLive();
    void this.startAttract().then(() => { this.busy = false; this.last = 0; this.audio.music('menu'); });
  }
  showcase(slots: ShowcaseSlot[], _focus?: number) {
    if (this.mode === 'match' && this.live && !this.demo) return;
    if (!slots.length) { this.clearStage(); this.mode = 'attract'; this.camera.snap(); return; }
    if (this.mode !== 'showcase') { this.camera.snap(); this.poses.clear(); this.fx.clear(); }
    this.mode = 'showcase'; slots.forEach((s, i) => { const o = this.stage.slots[i]; if (s.locked && o && !o.locked && o.char === s.char) this.poses.nudge(i); }); this.syncStage(slots);
  }
  court(id: CourtId) { if (this.mode === 'match' && !this.demo) return; this.clearStage(); this.poses.clear(); if (this.mode !== 'court') this.camera.snap(); this.mode = 'court'; void this.setCourt(id); }
  portrait(char: CharId, outfit: OutfitId = 'signature') { const b = BAKED[`${char}-${outfit}`]; return b ? Promise.resolve(b) : this.portraits.get(char, outfit); }
  apply(s: Settings) {
    this.audio.setVolumes(s); this.camera.shakeOn = s.shake; this.auto = s.quality === 'auto';
    const q = s.quality === 'auto' ? this.quality : s.quality; this.gr.dynamic = this.auto; if (q !== this.quality) this.useQuality(q);
  }

  // ---------- building ----------
  private useQuality(q: Quality) { this.quality = q; this.gr.setQuality(q); this.gr.dynamic = this.auto; }
  private setCourt(id: CourtId): Promise<void> {
    this.courtJob = this.courtJob.then(async () => {
      if (this.courtId === id) return;
      let next = this.courts.get(id);
      if (!next) { next = await createCourt(id, this.quality); this.courts.set(id, next); }
      if (this.courtView) this.scene.remove(this.courtView.group);
      this.courtId = id; this.courtView = next; this.scene.add(next.group); this.gr.setLook(id);
    });
    return this.courtJob;
  }
  /** Takes a finished character from the pool or builds one. Bystanders use the lighter model unless a full one is free. */
  private async actor(id: CharId, outfit: OutfitId, team: number | null, bystander = false): Promise<Actor> {
    const lite = bystander || this.quality === 'low', take = (l: boolean) => this.pool.get(poolKey(id, outfit, l))?.pop();
    let a = lite ? take(false) ?? take(true) : take(false);
    if (!a) { const model = await loadCharacter(id, outfit, { quality: lite ? 'low' : 'high' }); a = { id, outfit, lite, model, anim: createAnimator(model, ROSTER[id]) }; }
    a.model.setTeam(team === null ? ROSTER[id].color : TEAM_COLORS[team]); this.bystander(a, bystander); this.scene.add(a.model.object); return a;
  }
  /** Bystanders live on layer 1: the game camera sees it, the floor mirror does not. They only cast shadows on high. */
  private bystander(a: Actor, on: boolean) {
    a.model.object.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.userData.cast ??= m.castShadow; m.layers.set(on ? 1 : 0); m.castShadow = m.userData.cast && (!on || this.quality === 'high'); });
  }
  private release(a: Actor) { this.poses.stop(a); a.model.object.userData.still = undefined; this.scene.remove(a.model.object); const k = poolKey(a.id, a.outfit, a.lite), l = this.pool.get(k); if (l) l.push(a); else this.pool.set(k, [a]); }
  private async buildLive(cfg: MatchConfig, setup: MatchSetup | null, progress?: (p: number) => void) {
    const match = createMatch(cfg), st = match.state, actors: Actor[] = [], total = CHAR_IDS.length; let n = 0;
    for (const p of st.players) { const pick = setup?.teams[p.team][p.slot]; actors.push(await this.actor(p.char, pick?.outfit ?? 'signature', p.team)); progress?.(++n / total); await nextFrame(); }
    // Everyone who is not playing watches from the sideline
    const side: Actor[] = [], spots = this.courtView!.sideline, rest = this.lab ? [] : CHAR_IDS.filter(c => !st.players.some(p => p.char === c));
    const seats = spots.filter(s => s.seated), stand = spots.filter(s => !s.seated);
    for (let i = 0; i < rest.length; i++) {
      const sit = SITTERS.includes(rest[i]) && seats.length > 0, s = sit ? seats.shift()! : stand.shift(); if (!s) break;
      const a = await this.actor(rest[i], 'signature', null, true), b = ROSTER[a.id].body; a.sit = sit;
      a.model.object.position.set(s.pos.x, sit ? Math.max(0, s.pos.y - b.hipY * b.height * 0.5) : s.pos.y, s.pos.z); a.model.object.rotation.set(0, s.yaw, 0); a.anim.play('showcase', sit ? 10 : i); side.push(a); progress?.(++n / total); await nextFrame();
    }
    const view = new StateView(st);
    this.live = { setup, match, view, rec: new Recorder(st), actors, side, vs: { ...st }, sizes: st.players.map(p => 0.62 + ROSTER[p.char].body.shoulderW * 0.95) };
    this.ball.object.visible = true; this.acc = 0; this.replay = this.pending = null; this.slow = 1; this.slowT = 0; this.freeze = 0; this.introDone = false; this.poses.clear(); this.fx.clear();
  }
  private dropLive() { const l = this.live; if (!l) return; this.poses.clear(); [...l.actors, ...l.side].forEach(a => this.release(a)); this.live = null; this.ball.object.visible = false; this.tag.style.display = 'none'; this.fx.clear(); this.markers.update(null, 0, []); }
  private async startAttract(progress?: (p: number) => void) {
    const pick = [...CHAR_IDS].sort(() => Math.random() - 0.5);
    this.demo = true; this.mode = 'attract';
    await this.buildLive({ teams: [pick.slice(0, 3), pick.slice(3, 6)], humans: [], difficulty: 'legend', scoreTo: 99, shotClock: 24, seed: (Math.random() * 1e9) | 0 }, null, progress);
    this.camera.snap();
  }

  // ---------- showcase ----------
  private clearStage() { this.stage.job++; if (this.stage.actors.length) { this.poses.clear(); this.fx.clear(); } this.stage.actors.forEach(a => a && this.release(a)); this.stage.actors = []; this.stage.slots = []; }
  private syncStage(slots: ShowcaseSlot[]) {
    const st = this.stage, job = ++st.job, old = st.actors; st.slots = slots;
    const keep: Actor[] = []; const spare = [...old];
    void (async () => {
      for (const s of slots) { const i = spare.findIndex(a => a.id === s.char && a.outfit === s.outfit); if (i >= 0) keep.push(spare.splice(i, 1)[0]); else { const a = await this.actor(s.char, s.outfit, s.x < 0 ? 0 : 1); a.anim.play('showcase'); keep.push(a); } if (job !== st.job) { keep.filter(a => !old.includes(a)).forEach(a => this.release(a)); return; } }
      spare.forEach(a => this.release(a)); st.actors = keep;
    })();
  }

  // ---------- frame ----------
  private frame = (now: number) => {
    requestAnimationFrame(this.frame);
    const raw = this.last ? (now - this.last) / 1000 : TICK; this.last = now; if (this.busy) return;
    const dt = Math.min(raw, 0.1), t0 = performance.now(); this.tuneQuality(raw);
    this.time += dt; this.step(dt); this.gr.render(this.scene, this.camera.cam, dt);
    this.stats.cpu += (performance.now() - t0 - this.stats.cpu) * 0.05; this.stats.fps += (1 / Math.max(raw, 0.001) - this.stats.fps) * 0.05;
  };

  /** Advances everything by dt seconds of real time. Public so tests can drive it. */
  step(dt: number) {
    const l = this.live, show = this.mode === 'showcase';
    this.stageKey.intensity = show ? 0.4 : 0; this.stageRim.intensity = show ? 0.5 : 0;
    if (l && !this.paused) {
      if (show || this.mode === 'court') { for (const a of l.actors) a.model.object.visible = false; for (const a of l.side) a.model.object.visible = false; this.ball.object.visible = false; this.markers.update(null, 0, []); }
      else this.stepLive(l, dt);
    }
    if (show) this.stepStage(dt);
    else if (this.mode === 'court') this.camera.flyby(dt, this.time);
    if (!l || show || this.mode === 'court') this.courtView?.update(dt, null);
  }

  private stepLive(l: Live, dt: number) {
    let snap: Snap;
    if (this.replay) snap = this.stepReplay(l, dt);
    else {
      if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0) this.slow = 1; }
      if (this.freeze > 0) this.freeze -= dt; else this.acc += dt * this.slow;
      let n = 0;
      while (this.acc >= TICK && n++ < 6) {
        if (n === 1 && !this.demo) this.inputs = this.input.poll();
        const ev = l.match.step(this.demo ? DEMO_INPUT : this.inputs); l.view.push(l.match.state); l.rec.push(l.view.cur); this.acc -= TICK;
        for (const e of ev) this.event(e, l);
        if (this.freeze > 0) break;
      }
      if (n >= 6) this.acc = 0;
      snap = l.view.sample(Math.min(1, this.acc / TICK));
      if (this.pending && (this.pending.wait -= dt) <= 0 && l.match.state.phase !== 'live') { this.replay = this.pending; this.pending = null; this.lastReplay = this.time; this.tag.style.display = 'block'; this.camera.snap(); this.poses.clear(); this.fx.clear(); }
      else if (this.pending && this.pending.wait < -1.2) this.pending = null;
    }
    const vs = l.vs; Object.assign(vs, l.match.state); vs.players = snap.players; vs.ball = snap.ball;
    const adt = this.freeze > 0 ? 0.0001 : dt * (this.replay ? 0.45 : this.slow), ctx = this.ctx; ctx.ball = snap.ball; ctx.players = snap.players; ctx.time = this.time;
    for (let i = 0; i < l.actors.length; i++) { l.actors[i].model.object.visible = true; l.actors[i].anim.update(adt, snap.players[i], ctx); }
    // bystanders are small and far away: half rate, and nothing at all while off screen
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(this.camera.cam.projectionMatrix, this.camera.cam.matrixWorldInverse)); this.beat ^= 1; this.sideDt += dt;
    for (let i = 0; i < l.side.length; i++) { const a = l.side[i], o = a.model.object; this.ball3.center.set(o.position.x, o.position.y + 0.9, o.position.z); o.visible = this.frustum.intersectsSphere(this.ball3); 
      if (o.visible && (i & 1) === this.beat) { a.anim.updateSolo(Math.min(0.1, this.sideDt + this.prevDt)); o.userData.still = false; } else if (this.poses.busy(a)) o.userData.still = false;   // see render() in renderer.ts: whoever has not moved costs no matrix work
    }
    this.prevDt = this.sideDt; this.sideDt = 0;
    this.ball.object.visible = true; this.ball.update(snap.ball, adt); this.markers.update(vs, this.time, l.sizes);
    this.courtView?.update(adt, vs); this.fx.update(adt, vs); this.showOff(l, dt, adt);
    this.excite += (0.22 + 0.3 * Math.max(vs.hype[0], vs.hype[1]) - this.excite) * Math.min(1, dt * 0.45); this.audio.crowd(this.demo ? 0 : Math.min(1, this.excite));
    // camera
    if (this.replay) { /* placed in stepReplay */ }
    else if (vs.phase === 'intro' && !this.demo) this.camera.intro(dt, Math.min(1, vs.phaseT / 1.5));
    else if (vs.phase === 'over' && !this.demo) { this.overT += dt; const p = snap.players[Math.max(0, vs.mvp)]; if (this.overT > 1.1) this.camera.victory(dt, p.pos.x, p.pos.z, this.overT, ROSTER[p.char].body.height, snap.players); else this.camera.play(dt, snap);
      if (this.overT > SCORES_AT && !this.overShown) { this.overShown = true; this.poses.silence(); this.ui.gameOver(l.match.state, l.setup!); } }
    else this.camera.play(dt, snap);
    if (!this.demo && !this.replay) this.ui.matchTick(vs, this.project);
  }

  private stepReplay(l: Live, dt: number): Snap {
    const r = this.replay!; const near = Math.abs(r.pos - r.slam) < 16; r.pos += dt * 60 * (near ? 0.28 : 0.8);
    const p = this.input.poll(); this.skipArm = this.skipArm || (!p[0].shoot && !p[1].shoot);
    if (r.pos >= r.to || (this.skipArm && (p[0].shoot || p[1].shoot))) { this.replay = null; this.skipArm = false; this.tag.style.display = 'none'; this.camera.snap(); this.acc = 0; if (l.match.state.phase === 'scored') this.cheer(r.idx, l, 0); return l.view.sample(1); }
    const s = l.rec.at(r.pos); this.camera.replay(dt, s, r.idx, (r.pos - r.from) / (r.to - r.from), r.side, r.style); return s;
  }
  private skipArm = false;
  private frustum = new THREE.Frustum(); private m4 = new THREE.Matrix4(); private ball3 = new THREE.Sphere(new THREE.Vector3(), 1.3); private beat = 0; private sideDt = 0; private prevDt = 0;

  private stepStage(dt: number) {
    const st = this.stage; let tall = 1.6; for (const a of st.actors) tall = Math.max(tall, ROSTER[a.id].body.height + 0.12);
    const half = this.camera.showcase(dt, tall);
    this.poses.words = true; this.poses.stage(dt, st.actors, st.xs);
    for (let i = 0; i < st.actors.length; i++) {
      const a = st.actors[i], s = st.slots[i], o = a.model.object, w = this.stroll; if (!s) continue; a.anim.updateSolo(dt); st.xs[i] = s.x; const yaw = -s.x * 0.34, cy = Math.cos(yaw), sy = Math.sin(yaw);
      this.poses.walk(a, w); o.position.set(s.x * half + w.x * cy + w.z * sy, 0, 1.5 - w.x * sy + w.z * cy); o.rotation.set(0, yaw + w.yaw, 0); o.visible = true;
    }
    this.fx.update(dt, null); this.poses.update(dt, this.project);
  }
  private stroll = { x: 0, z: 0, yaw: 0 };
  /** Window size, read only when it changes: reading it between style writes forces the browser to lay out the page. */
  private W = innerWidth; private H = innerHeight;

  // ---------- personality poses on court ----------
  /** Asks for a pose as soon as this player has both feet on the ground and nothing in the hands. */
  private cheer(i: number, l: Live, t: number, when: 'cheer' | 'walk' = 'cheer') { const a = l.actors[i]; if (a) this.poses.later(a, when, t, () => { const p = l.match.state.players[i]; return p.pos.y < 0.01 && p.ballHands === 'none' && (p.action === 'move' || p.action === 'celebrate' || p.action === 'taunt' || p.action === 'victory'); }, l.match.state.players[i].pos.x > 0 ? -1 : 1); }
  private showOff(l: Live, dt: number, adt: number) {
    const s = l.match.state, D = this.poses; D.words = !this.demo && !this.overShown; if (this.replay) return;
    if (s.phase === 'intro' && !this.introDone && !this.demo) { this.introDone = true; for (let i = 0; i < l.actors.length; i++) if (s.ball.holder !== i) this.cheer(i, l, 0.05 + i * 0.12); }
    if (s.phase === 'live') D.endCourt(); else if (s.phase === 'over' && s.winner !== null) D.party(dt, l.actors, s);
    if (s.phase !== 'over') D.side(dt, l.side); D.update(adt, this.project);
  }

  private event(e: GameEvent, l: Live) {
    const s = l.match.state; this.courtView?.onEvent(e, s); this.fx.onEvent(e, s);
    if (e.type === 'score' && s.phase !== 'over') { if (Math.random() < 0.85) this.cheer(e.idx, l, 0.05); s.players.forEach(p => { if (p.idx !== e.idx && p.char === 'grandma' && Math.random() < 0.6) this.cheer(p.idx, l, 0.5, 'walk'); }); }
    if (this.demo) return;
    this.audio.onEvent(e, s); this.ui.onEvent(e, s);
    const cam = this.camera, rum = (i: number, a: number, ms: number) => { const h = s.players[i]?.human; if (h !== null && h !== undefined) this.input.rumble(h, a, ms); };
    switch (e.type) {
      case 'dunkStart': cam.pushIn(e.signature ? 1 : 0.55); if (e.signature) { this.slow = 0.55; this.slowT = 0.9; } break;
      case 'dunk':
        cam.shake(e.signature ? 0.95 : 0.6); this.freeze = e.signature ? 0.1 : 0.055; this.gr.punch.flash = e.signature ? 0.3 : 0.12; this.gr.punch.chroma = e.signature ? 1 : 0.5; rum(e.idx, 1, 260); this.excite = 1;
        this.queueReplay(e.idx, l, e.signature || e.oop || Math.random() < 0.25); break;
      case 'block': cam.shake(0.5); this.freeze = 0.06; rum(e.idx, 0.8, 160); rum(e.victim, 0.5, 120); this.excite = Math.max(this.excite, 0.9); break;
      case 'ankles': this.slow = 0.5; this.slowT = 0.38; cam.pushIn(0.5); rum(e.victim, 0.7, 240); this.excite = 1; break;
      case 'steal': cam.shake(0.18); rum(e.idx, 0.5, 90); this.excite = Math.max(this.excite, 0.7); break;
      case 'shove': cam.shake(0.25); rum(e.victim, 0.7, 120); break;
      case 'score': this.excite = Math.max(this.excite, e.pts === 3 ? 0.9 : 0.65); if (e.signature && e.how === 'jumper') cam.shake(0.6);
        this.poses.sideSoon(); for (const a of l.side) if (!this.poses.busy(a) && Math.random() < 0.6) { const base = a.sit ? 10 : 0; a.anim.play('celebrate', base + ((Math.random() * 3) | 0)); setTimeout(() => { if (this.live === l) a.anim.play('showcase', base); }, 1700); } break;
      case 'gameOver': cam.shake(0.4); this.slow = 0.4; this.slowT = 0.8; break;
    }
  }
  private queueReplay(idx: number, l: Live, want: boolean) {
    if (!want || this.time - this.lastReplay < 14 || l.match.state.phase === 'over') return;
    const n = l.rec.end + 1; this.pending = { idx, from: Math.max(l.rec.start, n - 78), slam: n, to: n + 24, pos: Math.max(l.rec.start, n - 78), side: 1, style: (Math.random() * 3) | 0, wait: 0.75 };
  }

  private v = new THREE.Vector3(); private ctx = { ball: null as any, ballR: COURT.ballR, players: null as any, time: 0 };
  private out = { x: 0, y: 0, behind: false };
  /** World point to CSS pixels. Returns a shared object. */
  project = (p: { x: number; y: number; z: number }) => {
    this.v.set(p.x, p.y, p.z).project(this.camera.cam); this.out.behind = this.v.z > 1;
    this.out.x = (this.v.x * 0.5 + 0.5) * this.W; this.out.y = (0.5 - this.v.y * 0.5) * this.H; return this.out;
  };
  /** Auto quality. Mid match only the resolution moves (no shader rebuild, no hitch); the quality level itself changes on the title or when the next match loads. */
  private tuneQuality(raw: number) {
    if (!this.auto || raw > 1 || this.paused) return; raw = Math.min(raw, 0.12);
    this.frameAvg += (raw * 1000 - this.frameAvg) * 0.04; this.slowFor = this.frameAvg > 21.5 && this.quality !== 'low' ? this.slowFor + raw : 0;
    const lower: Quality = this.quality === 'high' ? 'medium' : 'low', inMatch = this.mode === 'match' && !this.demo;
    if (this.slowFor < (inMatch ? 6 : 2.5)) return; this.slowFor = 0; this.frameAvg = 16;
    // The title demo runs six players right after loading, so it may only step down to medium. Low is decided by a real match.
    if (inMatch) { this.nextQuality = lower; saveQuality(lower); } else if (lower === 'medium') { this.useQuality(lower); saveQuality(lower); }
  }
  private nextQuality: Quality | null = null;
  /** Called while a loading screen is up: apply a pending drop, or climb back up when there is plenty of room. */
  private settleQuality() {
    if (!this.auto) return; const best = guessQuality(), room = this.stats.cpu > 0 && this.stats.cpu < 6 && this.frameAvg < 17.5; let q = this.nextQuality ?? this.quality; this.nextQuality = null;
    if (q === this.quality && room && q !== best) q = q === 'low' ? 'medium' : 'high';
    if (q !== this.quality) { this.useQuality(q); saveQuality(q); }
  }
}
const DEMO_INPUT: [PadInput, PadInput] = [NO_INPUT, NO_INPUT];
const nextFrame = () => new Promise<void>(r => setTimeout(r, 0));
const QKEY = 'daniels-hoops-quality';
function saveQuality(q: Quality) { try { localStorage.setItem(QKEY, q); } catch { /* private window */ } }
function loadQuality(): Quality | null { try { const q = localStorage.getItem(QKEY); return q === 'low' || q === 'medium' || q === 'high' ? q : null; } catch { return null; } }
let guess: Quality | null = null;
function guessQuality(): Quality { return (guess ??= probe()); }
function probe(): Quality {
  try {
    const g = document.createElement('canvas').getContext('webgl2')!; const x = g.getExtension('WEBGL_debug_renderer_info');
    const n = String(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''); g.getExtension('WEBGL_lose_context')?.loseContext();
    if (/swiftshader|llvmpipe|basic render/i.test(n)) return 'low';
    return /nvidia|geforce|rtx|radeon (rx|pro)|apple m/i.test(n) ? 'high' : 'medium';
  } catch { return 'medium'; }
}
