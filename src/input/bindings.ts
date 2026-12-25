// Key tables and the pure rules for rebinding. No DOM here, so it is all unit tested.
import type { Bindings, PadButton } from '../core/api';
import type { HumanId } from '../core/types';

export const BUTTONS: PadButton[] = ['up', 'down', 'left', 'right', 'shoot', 'pass', 'trick', 'turbo', 'start'];
export const DIRS: PadButton[] = ['up', 'down', 'left', 'right'];
export type BindingPair = [Bindings, Bindings];

// Left hand cluster for P1, right hand cluster for P2. No modifiers: five quick Shifts would open Sticky Keys on Windows,
// and Ctrl/Alt/Win combinations close or switch windows mid game.
const DEFAULTS: BindingPair = [
  { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], shoot: ['KeyF'], pass: ['KeyG'], trick: ['KeyH'], turbo: ['Space'], start: ['Escape'] },
  { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], shoot: ['KeyK', 'Numpad1'], pass: ['KeyL', 'Numpad2'], trick: ['Semicolon', 'Numpad3'], turbo: ['KeyM', 'Numpad0'], start: ['Backspace'] },
];
export const defaultBindings = (): BindingPair => clonePair(DEFAULTS);
const clone = (b: Bindings): Bindings => Object.fromEntries(BUTTONS.map(k => [k, [...b[k]]])) as Bindings;
export const clonePair = (b: BindingPair): BindingPair => [clone(b[0]), clone(b[1])];

/** Keys that always work in menus unless someone bound them to something else: nobody can lock themselves out. */
export const MENU_FALLBACK: Record<string, { player: HumanId; button: PadButton }> = {
  Enter: { player: 1, button: 'shoot' }, NumpadEnter: { player: 1, button: 'shoot' }, Escape: { player: 0, button: 'start' }, Backspace: { player: 1, button: 'start' },
  ArrowUp: { player: 1, button: 'up' }, ArrowDown: { player: 1, button: 'down' }, ArrowLeft: { player: 1, button: 'left' }, ArrowRight: { player: 1, button: 'right' },
};

const RESERVED = /^(Shift|Control|Alt|Meta|OS)(Left|Right)?$|^F\d+$|^(CapsLock|NumLock|ScrollLock|ContextMenu|PrintScreen|Pause|Tab|Escape|Fn|Power|WakeUp|Lang\d|Convert|NonConvert|Unidentified)$|^(Media|Audio|Browser|Launch)/;
export const isBindable = (code: string) => !!code && !RESERVED.test(code);

export interface Rebound { bindings: BindingPair; swapped: { player: HumanId; button: PadButton } | null }
/** Puts `code` on an action. If another action owned it as its main key the two swap, so no action is ever left without a key. */
export function rebind(all: BindingPair, p: HumanId, button: PadButton, code: string): Rebound {
  const b = clonePair(all), old = b[p][button][0]; let swapped: Rebound['swapped'] = null;
  if (old === code || !isBindable(code)) return { bindings: b, swapped };
  for (const q of [0, 1] as HumanId[]) for (const k of BUTTONS) {
    const i = b[q][k].indexOf(code); if (i < 0) continue;
    if (q === p && k === button) b[q][k].splice(i, 1);
    else if (i > 0) b[q][k].splice(i, 1);
    else { b[q][k][0] = old; swapped = { player: q, button: k }; }
  }
  if (swapped || !b[p][button].includes(code)) b[p][button][0] = code;
  return { bindings: b, swapped };
}

/** Saved data can be old or broken: accept it only if every action has a key and no key is used twice. */
export function validBindings(x: unknown): x is BindingPair {
  if (!Array.isArray(x) || x.length !== 2) return false;
  const seen = new Set<string>();
  for (const b of x) for (const k of BUTTONS) {
    const codes = b?.[k]; if (!Array.isArray(codes) || !codes.length) return false;
    for (const c of codes) { if (typeof c !== 'string' || !c || seen.has(c)) return false; seen.add(c); }
  }
  return true;
}

const NAMES: Record<string, string> = {
  Space: 'SPACE', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'ESC', Backspace: 'BKSP', Enter: 'ENTER', Delete: 'DEL', Insert: 'INS', PageUp: 'PGUP', PageDown: 'PGDN', Home: 'HOME', End: 'END',
  NumpadEnter: 'N·ENT', NumpadAdd: 'N+', NumpadSubtract: 'N-', NumpadMultiply: 'N*', NumpadDivide: 'N/', NumpadDecimal: 'N.', IntlBackslash: '\\',
};
let layout: { get(code: string): string | undefined } | null = null;
/** Optional KeyboardLayoutMap, so a French or German keyboard shows its own letters. */
export const setLayoutMap = (m: typeof layout) => { layout = m; };
export function keyLabel(code: string): string {
  if (NAMES[code] && !/^(Semicolon|Quote|Comma|Period|Slash|Backslash|Bracket.*|Minus|Equal|Backquote|IntlBackslash)$/.test(code)) return NAMES[code];
  const own = layout?.get(code); if (own && own.length === 1) return own.toUpperCase();
  const m = /^(?:Key|Digit)(.)$/.exec(code); if (m) return m[1];
  const n = /^Numpad(\d)$/.exec(code); if (n) return 'N' + n[1];
  return NAMES[code] ?? code.toUpperCase().slice(0, 6);
}
