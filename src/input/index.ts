// Two players on one keyboard plus any gamepads, merged into one PadInput each.
import type { Bindings, Input, MenuEvent, PadButton } from '../core/api';
import type { HumanId, PadInput } from '../core/types';
import { DIRS, MENU_FALLBACK, defaultBindings, setLayoutMap, type BindingPair } from './bindings';
import { assignPads, newSample, readPad } from './pads';

export * from './bindings';

export interface MenuPress extends MenuEvent { source: 'keyboard' | 'gamepad'; code: string }
/** Extras beyond the contract. The UI treats them as optional. */
export interface GameInput extends Input {
  onMenu(cb: (e: MenuPress) => void): () => void;
  /** 1 = whoever is at the machine is P1: both key sets and every pad drive player 1. */
  setPlayers(n: 1 | 2): void;
  /** Ignore everything held right now until it is let go, so the press that closed a menu never becomes a shot. */
  swallow(): void;
  onDevice(cb: () => void): () => void;
  cancelCapture(): void;
  swapPads(): void; padCount(): number; padOwner(): readonly [number, number];
}
export interface InputEnv {
  on(type: string, fn: (e: any) => void): () => void;
  pads(): readonly (Gamepad | null)[];
  now(): number;
  frame(fn: () => void): () => void;       // runs fn every frame, returns stop
}

const DELAY = 340, RATE = 105;             // ms before a held direction repeats in menus, then between repeats
const ACTIONS = ['shoot', 'pass', 'trick', 'turbo'] as const;
const PAD_BUTTONS = ['shoot', 'pass', 'trick', 'turbo', 'start'] as const;

function browserEnv(): InputEnv {
  return {
    on: (t, f) => { const opt = { capture: true, passive: false } as AddEventListenerOptions; window.addEventListener(t, f, opt); return () => window.removeEventListener(t, f, opt); },
    pads: () => { try { return navigator.getGamepads?.() ?? []; } catch { return []; } },
    now: () => performance.now(),
    frame: fn => { let id = 0; const loop = () => { id = requestAnimationFrame(loop); fn(); }; id = requestAnimationFrame(loop); return () => cancelAnimationFrame(id); },
  };
}

export function createInput(env: InputEnv = browserEnv()): GameInput {
  let bindings: BindingPair = defaultBindings(), players: 1 | 2 = 2, order = 0;
  const lookup = new Map<string, { player: HumanId; button: PadButton }>();
  const reindex = () => { lookup.clear(); bindings.forEach((b, p) => { for (const k in b) for (const c of b[k as PadButton]) lookup.set(c, { player: p as HumanId, button: k as PadButton }); }); };
  reindex();
  const down = new Map<string, number>();  // code -> press order, so the latest of two opposite directions wins
  const taps = new Set<string>(), swallowed = new Set<string>();
  const menuCbs = new Set<(e: MenuPress) => void>(), devCbs = new Set<() => void>();
  const samples = [newSample(), newSample()], padHeld: boolean[][] = [[], []], padSwallow: boolean[][] = [[], []], padTap: boolean[][] = [[], []];
  let owner: [number, number] = [-1, -1], count = 0, lastRead = -1e9; const dev: ['keyboard' | 'gamepad', 'keyboard' | 'gamepad'] = ['keyboard', 'keyboard'];
  const rep: Record<string, { at: number; e: MenuPress } | undefined> = {};
  let capture: ((code: string) => void) | null = null;

  const setDev = (p: HumanId, d: 'keyboard' | 'gamepad') => { if (dev[p] !== d) { dev[p] = d; devCbs.forEach(f => f()); } };
  const emit = (e: MenuPress) => { for (const f of [...menuCbs]) f(e); };
  const press = (e: MenuPress, key: string) => { emit(e); if (DIRS.includes(e.button)) rep[key] = { at: env.now() + DELAY, e }; };

  const offs = [
    env.on('keydown', (e: KeyboardEvent) => {
      const code = e.code || '';
      if (capture) { e.preventDefault(); e.stopPropagation(); if (e.repeat) return; const f = capture; capture = null; swallowed.add(code); down.set(code, ++order); f(code); return; }
      const hit = lookup.get(code) ?? MENU_FALLBACK[code];
      if (!hit || e.ctrlKey || e.altKey || e.metaKey) return;
      e.preventDefault(); if (e.repeat || down.has(code)) return;
      down.set(code, ++order); taps.add(code); setDev(players === 1 ? 0 : hit.player, 'keyboard');
      press({ player: hit.player, button: hit.button, source: 'keyboard', code }, 'k' + code);
    }),
    env.on('keyup', (e: KeyboardEvent) => { down.delete(e.code); swallowed.delete(e.code); delete rep['k' + e.code]; }),
    env.on('blur', clear),
    env.on('gamepadconnected', () => scan()), env.on('gamepaddisconnected', () => scan()),
  ];
  function clear() { down.clear(); taps.clear(); swallowed.clear(); for (const k in rep) delete rep[k]; for (const p of [0, 1]) { padTap[p].fill(false); PAD_BUTTONS.forEach((_, i) => { padSwallow[p][i] = !!padHeld[p][i]; }); } }

  const list: number[] = [];
  function scan() {
    const pads = env.pads(); list.length = 0;
    for (let i = 0; i < pads.length; i++) { const g = pads[i]; if (g && g.connected !== false && (g.mapping === 'standard' || g.buttons.length >= 10)) list.push(i); }
    let same = list.length === count; for (const i of list) if (i !== owner[0] && i !== owner[1] && list.length <= 2) same = false;
    if (same) return pads;
    const was = owner; owner = assignPads(owner, list); count = list.length;
    for (const p of [0, 1] as HumanId[]) if (owner[p] !== was[p]) { padHeld[p].length = 0; Object.assign(samples[p], newSample()); delete rep['p' + p]; setDev(p, owner[p] < 0 ? 'keyboard' : 'gamepad'); }
    devCbs.forEach(f => f()); return pads;
  }
  /** Reads pads at most once every 2 ms: poll() and the menu loop share the sample. */
  function readPads() {
    const now = env.now(); if (now - lastRead < 2) return; lastRead = now;
    const pads = scan(); if (!count) return;
    for (const p of [0, 1] as HumanId[]) {
      const g = owner[p] >= 0 ? pads[owner[p]] : null; if (!g) continue;
      const s = samples[p], dirWas = s.dir; readPad(g, s); if (s.any) setDev(players === 1 ? 0 : p, 'gamepad');
      PAD_BUTTONS.forEach((b, i) => {
        const v = s.down[b]; if (!v) padSwallow[p][i] = false;
        if (v && !padHeld[p][i]) { padTap[p][i] = true; emit({ player: p, button: b, source: 'gamepad', code: 'pad:' + b }); }
        padHeld[p][i] = v;
      });
      if (s.dir !== dirWas) { delete rep['p' + p]; if (s.dir) press({ player: p, button: s.dir, source: 'gamepad', code: 'pad:' + s.dir }, 'p' + p); }
    }
  }
  const stop = env.frame(() => {
    readPads(); const now = env.now();
    for (const k in rep) { const r = rep[k]; if (r && now >= r.at) { r.at = now + RATE; emit(r.e); } }
  });

  /** 0 = up, otherwise the press order. A tap that began and ended between two polls still counts once. */
  const held = (codes: string[]) => { let o = 0; for (const c of codes) if (!swallowed.has(c)) { const d = down.get(c); if (d !== undefined) { if (d > o) o = d; } else if (taps.has(c)) o = Math.max(o, 1); } return o; };
  const axis = (neg: string[], pos: string[]) => { const n = held(neg), p = held(pos); return n === p ? 0 : p > n ? 1 : -1; };

  // Two buffers in turn: the sim may keep last tick's object to detect edges.
  const mk = (): PadInput => ({ mx: 0, mz: 0, shoot: false, pass: false, trick: false, turbo: false });
  const buf: [PadInput, PadInput][] = [[mk(), mk()], [mk(), mk()]]; let flip = 0;
  function fill(p: HumanId, o: PadInput) {
    const b = bindings[p]; let x = axis(b.left, b.right), y = axis(b.up, b.down);
    if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    const s = samples[p], on = owner[p] >= 0; if (on && s.x * s.x + s.y * s.y > x * x + y * y) { x = s.x; y = s.y; }
    o.mx = x; o.mz = y;
    ACTIONS.forEach((a, i) => { o[a] = held(b[a]) > 0 || (on && !padSwallow[p][i] && (s.down[a] || !!padTap[p][i])); });
  }

  const api: GameInput = {
    get bindings() { return bindings; }, set bindings(b) { bindings = b; reindex(); },
    poll() {
      readPads(); flip ^= 1; const out = buf[flip]; fill(0, out[0]); fill(1, out[1]);
      if (players === 1) {
        const a = out[0], b = out[1]; if (b.mx * b.mx + b.mz * b.mz > a.mx * a.mx + a.mz * a.mz) { a.mx = b.mx; a.mz = b.mz; }
        for (const k of ACTIONS) { a[k] = a[k] || b[k]; b[k] = false; } b.mx = b.mz = 0;
      }
      taps.clear(); padTap[0].fill(false); padTap[1].fill(false); return out;
    },
    onMenu(cb) { menuCbs.add(cb); return () => { menuCbs.delete(cb); }; },
    setBindings(p, b: Bindings) { bindings = p === 0 ? [b, bindings[1]] : [bindings[0], b]; reindex(); clear(); devCbs.forEach(f => f()); },
    captureNext: () => new Promise<string>(r => { capture = r; }),
    cancelCapture() { const f = capture; capture = null; f?.(''); },
    device: p => dev[p],
    rumble(p, strength, ms) {
      const at = players === 1 && dev[0] === 'gamepad' && owner[0] < 0 ? 1 : p; if (dev[p] !== 'gamepad' || owner[at] < 0) return;
      const v = (env.pads()[owner[at]] as any)?.vibrationActuator; const s = Math.max(0, Math.min(1, strength));
      try { v?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: s * 0.7 })?.catch?.(() => {}); } catch { /* not supported */ }
    },
    setPlayers(n) { if (players !== n) { players = n; clear(); const d = dev[0]; if (n === 1 && dev[1] === 'gamepad') setDev(0, 'gamepad'); else if (n === 2) { setDev(0, owner[0] < 0 ? 'keyboard' : d); } } },
    swallow() { taps.clear(); for (const c of down.keys()) swallowed.add(c); for (const p of [0, 1]) PAD_BUTTONS.forEach((_, i) => { padTap[p][i] = false; padSwallow[p][i] = !!padHeld[p][i]; }); },
    onDevice(cb) { devCbs.add(cb); return () => { devCbs.delete(cb); }; },
    swapPads() { owner = [owner[1], owner[0]]; for (const p of [0, 1] as HumanId[]) { padHeld[p].length = 0; Object.assign(samples[p], newSample()); dev[p] = owner[p] < 0 ? 'keyboard' : 'gamepad'; } devCbs.forEach(f => f()); },
    padCount: () => count, padOwner: () => owner,
    dispose() { stop(); offs.forEach(f => f()); menuCbs.clear(); devCbs.clear(); },
  };
  try { void (navigator as any).keyboard?.getLayoutMap?.().then((m: any) => { setLayoutMap(m); devCbs.forEach(f => f()); }).catch(() => {}); } catch { /* optional */ }
  return api;
}
