// The shell: owns the overlay, routes input to the current screen, runs the match flow around the host.
import './style.css';
import type { Audio, GameHost, Input, MatchSetup, PadButton, UI } from '../core/api';
import type { GameEvent, HumanId, MatchState, Vec3 } from '../core/types';
import { ROSTER, type CharId, type OutfitId } from '../data/roster';
import type { GameInput, MenuPress } from '../input';
import type { Act, App, Flow, Hint, ResultArg, Screen, ScreenFn, ScreenName } from './app';
import { badge, logo } from './bits';
import { Bubbles } from './bubble';
import { anim, h, setText } from './dom';
import { matchCash } from './economy';
import { glyph, refreshGlyphs, type GlyphId } from './glyphs';
import { Hud } from './hud';
import { court, menu, options, title } from './screens/front';
import { result, splash } from './screens/match';
import { closet, tour, trophy } from './screens/meta';
import { select } from './screens/select';
import { card, controls, howto, pause, settings } from './screens/system';
import { cleanLast, cleanProfile, cleanSettings, readRaw, writeRaw } from './store';
import { makeTextures } from './textures';
import { tourAfter } from './tour';

const SCREENS: Record<Exclude<ScreenName, 'splash'>, ScreenFn> = { title, menu, options, select, court, card, tour, closet, howto, settings, controls, pause, result, trophy };
const ACTS: Record<PadButton, Act> = { up: 'up', down: 'down', left: 'left', right: 'right', shoot: 'ok', pass: 'alt', trick: 'back', turbo: 'rnd', start: 'start' };
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

class Shell implements UI, App {
  readonly input: GameInput; readonly root: HTMLElement;
  settings = cleanSettings(readRaw('settings')); profile = cleanProfile(readRaw('profile')); last = cleanLast(readRaw('last'));
  flow: Flow = { mode: 'versus', size: 1, players: 2, stage: 0, difficulty: 'baller', model: null, court: 'xmas' }; setup: MatchSetup | null = null;
  current: ScreenName | null = null; private screen: Screen | null = null; private layer = h('div.layer'); private bar = h('div.hints'); private bars = [h('div.hb.p0'), h('div.hb.p1')]; private tray = h('div.toasts'); private slash = h('div.wipe', null, h('i'), h('i'));
  private loader = h('div.loader'); private loadBar = h('i'); private loadText = h('span'); readonly hud: Hud; private bubs = new Bubbles();
  private inMatch = false; private paused = false; private starting = false; private booted = false; private splash: ReturnType<typeof splash> | null = null; private skip: (() => void) | null = null; private faces = new Map<string, Promise<string>>();

  constructor(root: HTMLElement, readonly host: GameHost, input: Input, readonly audio: Audio) {
    this.input = withExtras(input); this.root = h('div.ui'); root.append(this.root); makeTextures(); this.hud = new Hud(this);
    this.bar.append(...this.bars); this.loader.append(logo('small'), h('div.ldw', null, this.loadText, h('div', null, this.loadBar)));
    this.root.append(this.hud.el, this.layer, this.bubs.el, this.bar, this.tray, this.slash, this.loader);
    const b = this.settings.bindings; if (b) { input.setBindings(0, b[0]); input.setBindings(1, b[1]); }
    input.onMenu(e => this.press(e as MenuPress)); this.input.onDevice(() => refreshGlyphs(this.root, this.input));
    addEventListener('resize', () => { this.hud.measure(); this.screen?.resize?.(); });
    let mt = 0; addEventListener('mousemove', e => { if (e.movementX || e.movementY) { this.root.classList.add('mouse'); clearTimeout(mt); mt = window.setTimeout(() => this.root.classList.remove('mouse'), 2200); } });
    const away = () => { if (this.inMatch && !this.paused && !this.starting) this.pauseNow(); }; addEventListener('blur', away); document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
    // Browsers only allow sound after a real key or click, and a gamepad button does not count: keep trying until it worked.
    const wake = () => { void audio.unlock().then(() => { removeEventListener('keydown', wake, true); removeEventListener('pointerdown', wake, true); if (!this.woke) { this.woke = true; if (!this.inMatch && !this.starting) audio.music('menu'); } }).catch(() => {}); };
    addEventListener('keydown', wake, true); addEventListener('pointerdown', wake, true); this.wake = wake;
    void document.fonts?.load('italic 900 40px "Barlow Condensed"').catch(() => {}); void document.fonts?.load('40px "Sedgwick Ave Display"').catch(() => {});
  }
  private woke = false; private wake: () => void;

  // ---------- UI contract ----------
  boot() {
    this.booted = true; this.host.apply(this.settings); const go = () => { if (!this.current && !this.inMatch) this.go('title'); };
    // Text is fitted by measuring glyphs, so wait a moment for the fonts (inlined, normally instant).
    void Promise.race([document.fonts?.ready ?? wait(0), wait(600)]).then(go, go);
  }
  loading(p: number, text?: string) {
    if (this.splash) { this.splash.progress(p, text); return; }
    this.loader.classList.toggle('show', p < 1); this.loadBar.style.transform = `scaleX(${p})`; if (text) setText(this.loadText, text.toUpperCase());
  }
  matchTick(state: MatchState, project: (v: Vec3) => { x: number; y: number; behind: boolean }) { this.hud.tick(state, project); }
  onEvent(e: GameEvent, state: MatchState) { this.hud.event(e, state); }
  bubble(slot: number, text: string | null, color?: string, side?: -1 | 1, small?: boolean) { this.bubs.say(slot, text, color, side, small); }
  bubbleAt(slot: number, x: number, y: number, r: number) { this.bubs.at(slot, x, y, r); }
  gameOver(state: MatchState, setup: MatchSetup) {
    if (!this.inMatch) return; this.inMatch = false; this.paused = false; this.setup = setup; this.hud.stop();
    const tourBefore = this.profile.tour, { lines, total } = matchCash(state, setup, tourBefore), won = setup.mode === 'versus' || state.winner === 0;
    this.profile = { ...this.profile, cash: this.profile.cash + total, games: this.profile.games + 1, wins: this.profile.wins + (won ? 1 : 0), tour: setup.mode === 'tour' ? tourAfter(tourBefore, setup.tourStage ?? 0, state.winner === 0) : tourBefore };
    this.saveProfile(); this.input.swallow(); this.go('result', { state, setup, lines, total, tourBefore } satisfies ResultArg);
  }

  // ---------- routing ----------
  go(name: ScreenName | null, arg?: any) {
    const old = this.screen; old?.leave?.(); if (old) { old.el.classList.add('out'); const e = old.el; setTimeout(() => e.remove(), 170); }
    this.current = name; this.screen = null; this.setHints([], []); this.root.classList.toggle('playing', !name);
    if (name && name !== 'splash') this.mount(SCREENS[name](this, arg));
  }
  private mount(s: Screen) { this.screen = s; this.layer.append(s.el); if (s.hints) this.setHints(s.hints[0], s.hints[1]); }
  setHints(a: Hint[], b: Hint[]) { [a, b].forEach((l, p) => { const k = l.map(x => x.join()).join('|'); const el = this.bars[p]; if (el.dataset.k === k) return; el.dataset.k = k; el.textContent = ''; if (l.length) el.append(badge(p as HumanId), ...l.map(([g, t]) => h('span.hi', null, this.glyph(p as HumanId, g), h('em', null, t)))); }); }
  private press(e: MenuPress) {
    if (!this.booted) return; this.root.classList.remove('mouse');
    if (this.inMatch && !this.paused) { if (e.button === 'start') this.pauseNow(e.player); return; }
    // Keyboard "start" is Escape or Backspace: in menus those mean back. A gamepad's menu button means go on.
    const act: Act = e.button === 'start' && this.current !== 'pause' && this.current !== 'card' && this.current !== 'splash' ? (e.source === 'gamepad' ? 'ok' : 'back') : ACTS[e.button];
    this.screen?.key({ p: e.player, act, raw: e.button, code: e.code });
  }

  // ---------- match flow ----------
  async startMatch(setup: MatchSetup, quick = false) {
    if (this.starting) return; this.starting = true; this.inMatch = false; this.paused = false; this.setup = setup; this.hud.stop(); this.bubs.hide(false); this.input.setPlayers(setup.players); this.audio.ui('start'); this.wipe();
    let skipped = false; const skip = new Promise<void>(r => { this.skip = () => { skipped = true; r(); }; });
    this.go('splash'); const sp = splash(this, { setup, skip: () => this.skip?.() }); this.splash = sp; this.mount(sp); const t0 = performance.now();
    try { await this.host.start(setup); }
    catch (err) { console.error(err); this.starting = false; this.splash = null; this.toast('SOMETHING TRIPPED. TRY THAT AGAIN', 'bad'); this.quitTo('menu'); return; }
    this.host.setPaused(true); sp.progress(1, 'Ball up'); const left = (quick ? 1100 : 2400) - (performance.now() - t0); if (left > 0 && !skipped) await Promise.race([wait(left), skip]);
    this.splash = null; this.skip = null;
    if (!this.profile.seenHowTo) { await new Promise<void>(done => this.go('card', { done })); this.profile = { ...this.profile, seenHowTo: true }; this.saveProfile(); }
    this.go(null); this.hud.measure(); this.hud.start(setup); this.hud.dim(false); this.starting = false; this.inMatch = true; this.input.swallow(); this.host.setPaused(false);
  }
  private pauseNow(by?: HumanId) { this.paused = true; this.host.setPaused(true); this.hud.dim(true); this.bubs.hide(true); this.sfx('back'); this.go('pause', { by }); }
  resume() { if (!this.paused) return; this.paused = false; this.sfx('ok'); this.go(null); this.hud.dim(false); this.bubs.hide(false); this.input.swallow(); this.host.setPaused(false); }
  quitTo(name: ScreenName, arg?: any) { this.inMatch = false; this.paused = false; this.hud.stop(); this.bubs.hide(false); this.input.setPlayers(2); this.input.swallow(); this.host.quit(); this.wipe(); this.go(name, arg); }

  // ---------- services ----------
  saveSettings() { writeRaw('settings', this.settings); this.host.apply(this.settings); }
  saveProfile() { writeRaw('profile', this.profile); }
  saveLast() { writeRaw('last', this.last); }
  sfx(s: Parameters<Audio['ui']>[0]) { this.audio.ui(s); }
  glyph(p: HumanId, id: GlyphId) { return glyph(this.input, p, id); }
  toast(msg: string, tone: 'bad' | 'good' = 'good') { while (this.tray.childElementCount > 1) this.tray.firstChild!.remove(); const e = h('div.toast.' + tone, null, h('span', null, msg)); this.tray.append(e); anim(e, [{ transform: 'translateY(-4rem) skewX(-10deg)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.1 }, { transform: 'none', opacity: 1, offset: 0.88 }, { transform: 'translateY(-2rem)', opacity: 0 }], 2100).onfinish = () => e.remove(); }
  wipe() { [...this.slash.children].forEach((e, i) => { const w = i ? 260 : 130; e.animate([{ transform: `translateX(-${w}%) skewX(-18deg)`, opacity: 1 }, { transform: `translateX(${w}%) skewX(-18deg)`, opacity: 1 }], { duration: 430, delay: i * 50, easing: 'cubic-bezier(.5,.1,.4,1)' }); }); }
  face(char: CharId, outfit: OutfitId = 'signature', cls = '') {
    const e = h('span.face' + (cls ? '.' + cls : ''), { '--c': ROSTER[char].color }), k = char + outfit; let p = this.faces.get(k); if (!p) { p = this.host.portrait(char, outfit); p.catch(() => this.faces.delete(k)); this.faces.set(k, p); }
    p.then(u => { if (u) { e.style.backgroundImage = `url(${u})`; e.classList.add('ok'); } }, () => {}); return e;
  }
}

/** Dev pages may pass a bare Input: fill in the extras the UI likes to have. */
function withExtras(i: Input): GameInput {
  const x = i as GameInput, no = () => {}; x.setPlayers ??= no; x.swallow ??= no; x.onDevice ??= () => no; x.cancelCapture ??= no; x.swapPads ??= no; x.padCount ??= () => 0; x.padOwner ??= () => [-1, -1]; return x;
}

export function createUI(root: HTMLElement, host: GameHost, input: Input, audio: Audio): UI & { app: App } { const s = new Shell(root, host, input, audio); return Object.assign(s, { app: s as App }); }
