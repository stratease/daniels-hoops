import { beforeEach, describe, expect, it } from 'vitest';
import { BUTTONS, defaultBindings, isBindable, keyLabel, rebind, validBindings } from '../src/input/bindings';
import { createInput, type GameInput, type InputEnv, type MenuPress } from '../src/input';
import { assignPads, radial } from '../src/input/pads';

/** A keyboard, some pads and a clock under test control. */
function rig() {
  const on: Record<string, ((e: any) => void)[]> = {}; let t = 0, frame = () => {}; const pads: (Gamepad | null)[] = [null, null, null, null];
  const env: InputEnv = { on: (k, f) => { (on[k] ??= []).push(f); return () => { on[k] = on[k].filter(x => x !== f); }; }, pads: () => pads, now: () => t, frame: f => { frame = f; return () => {}; } };
  const fire = (k: string, e: any = {}) => (on[k] ?? []).forEach(f => f(e)); let prevented = 0;
  const key = (type: 'keydown' | 'keyup', code: string, extra: any = {}) => fire(type, { code, repeat: false, preventDefault: () => prevented++, stopPropagation() {}, ...extra });
  const run = (ms: number) => { for (let i = 0; i < ms; i += 10) { t += 10; frame(); } };
  const pad = (i: number, o: { axes?: number[]; down?: number[] } | null) => { pads[i] = o && ({ index: i, connected: true, mapping: 'standard', axes: o.axes ?? [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, b) => ({ pressed: !!o.down?.includes(b), value: o.down?.includes(b) ? 1 : 0, touched: false })) } as unknown as Gamepad); };
  return { env, fire, down: (c: string, x?: any) => key('keydown', c, x), up: (c: string) => key('keyup', c), run, pad, get prevented() { return prevented; } };
}
let r: ReturnType<typeof rig>, input: GameInput, menu: MenuPress[];
beforeEach(() => { r = rig(); input = createInput(r.env); menu = []; input.onMenu(e => menu.push(e)); });

describe('keyboard', () => {
  it('maps both players at once without mixing them up', () => {
    for (const c of ['KeyD', 'KeyF', 'Space', 'ArrowLeft', 'KeyK', 'KeyM']) r.down(c); const [a, b] = input.poll();
    expect([a.mx, a.mz, a.shoot, a.turbo, a.pass]).toEqual([1, 0, true, true, false]); expect([b.mx, b.mz, b.shoot, b.turbo, b.trick]).toEqual([-1, 0, true, true, false]);
  });
  it('treats down as toward the camera and normalises diagonals', () => { r.down('KeyS'); r.down('KeyA'); const [a] = input.poll(); expect(a.mz).toBeGreaterThan(0); expect(Math.hypot(a.mx, a.mz)).toBeCloseTo(1, 5); });
  it('lets the latest of two opposite directions win, then falls back', () => { r.down('KeyA'); r.down('KeyD'); expect(input.poll()[0].mx).toBe(1); r.up('KeyD'); expect(input.poll()[0].mx).toBe(-1); });
  it('latches a tap between two polls for exactly one poll', () => { r.down('KeyF'); r.up('KeyF'); expect(input.poll()[0].shoot).toBe(true); expect(input.poll()[0].shoot).toBe(false); });
  it('keeps last tick readable, so the sim can compare with it', () => { r.down('KeyF'); const [a] = input.poll(); r.up('KeyF'); const [b] = input.poll(); expect(a.shoot).toBe(true); expect(b.shoot).toBe(false); expect(a).not.toBe(b); });
  it('drops everything on blur', () => { r.down('KeyD'); r.fire('blur'); expect(input.poll()[0].mx).toBe(0); });
  it('accepts the number pad for P2', () => { r.down('Numpad1'); r.down('Numpad0'); const b = input.poll()[1]; expect(b.shoot && b.turbo).toBe(true); });
  it('blocks browser defaults on game keys only, and leaves shortcuts alone', () => { r.down('Space'); expect(r.prevented).toBe(1); r.down('KeyQ'); r.down('KeyF', { ctrlKey: true }); expect(r.prevented).toBe(1); expect(input.poll()[0].shoot).toBe(false); });
  it('swallows keys that are held when a menu closes until they are released', () => { r.down('KeyF'); input.swallow(); expect(input.poll()[0].shoot).toBe(false); expect(input.poll()[0].shoot).toBe(false); r.up('KeyF'); r.down('KeyF'); expect(input.poll()[0].shoot).toBe(true); });
  it('never uses Windows trouble keys by default', () => { for (const b of defaultBindings()) for (const k of BUTTONS) for (const c of b[k]) expect(c).not.toMatch(/Shift|Control|Alt|Meta/); });
});

describe('menus', () => {
  it('fires once per press, repeats held directions, never repeats buttons', () => { r.down('KeyS'); r.down('KeyF'); expect(menu.map(m => m.button)).toEqual(['down', 'shoot']); r.run(300); expect(menu.length).toBe(2); r.run(300); const n = menu.filter(m => m.button === 'down').length; expect(n).toBeGreaterThanOrEqual(3); expect(menu.filter(m => m.button === 'shoot').length).toBe(1); r.up('KeyS'); r.run(500); expect(menu.filter(m => m.button === 'down').length).toBe(n); });
  it('gives P2 Enter, and Escape and Backspace always pause or go back', () => { r.down('Enter'); r.down('Escape'); r.down('Backspace'); expect(menu.map(m => [m.player, m.button])).toEqual([[1, 'shoot'], [0, 'start'], [1, 'start']]); });
  it('captures one key without leaking it to the game', async () => { const p = input.captureNext(); r.down('KeyJ'); expect(await p).toBe('KeyJ'); expect(menu.length).toBe(0); expect(input.poll()[0].shoot).toBe(false); });
  it('can cancel a capture', async () => { const p = input.captureNext(); input.cancelCapture(); expect(await p).toBe(''); r.down('KeyF'); expect(menu.length).toBe(1); });
});

describe('gamepads', () => {
  it('hands one pad to P2 so P1 keeps the keyboard, a second one to P1', () => { r.pad(0, {}); r.run(10); expect(input.padOwner()).toEqual([-1, 0]); expect([input.device(0), input.device(1)]).toEqual(['keyboard', 'gamepad']); r.pad(1, {}); r.run(10); expect(input.padOwner()).toEqual([1, 0]); });
  it('splits two pads that were there from the start, and survives unplugging', () => { r.pad(0, {}); r.pad(1, {}); r.run(10); expect(input.padOwner()).toEqual([0, 1]); r.pad(1, null); r.run(10); expect(input.padOwner()).toEqual([0, -1]); expect(input.device(1)).toBe('keyboard'); });
  it('reads A, X, B, RT, stick and d-pad', () => { r.pad(0, { axes: [1, 0], down: [0, 2, 1, 7] }); const b = input.poll()[1]; expect([b.shoot, b.pass, b.trick, b.turbo]).toEqual([true, true, true, true]); expect(b.mx).toBeCloseTo(1); r.pad(0, { down: [12, 15] }); r.run(10); const c = input.poll()[1]; expect(c.mz).toBeLessThan(0); expect(Math.hypot(c.mx, c.mz)).toBeCloseTo(1); });
  it('merges keyboard and pad for the same player', () => { r.pad(0, { down: [0] }); r.down('KeyM'); const b = input.poll()[1]; expect(b.shoot && b.turbo).toBe(true); });
  it('uses a radial dead zone that keeps direction', () => { const o = { x: 9, y: 9 }; radial(0.1, 0.15, o); expect(o).toEqual({ x: 0, y: 0 }); radial(0.3, 0.3, o); expect(o.x).toBeCloseTo(o.y); expect(o.x).toBeLessThan(0.3); radial(0.75, 0.75, o); expect(Math.hypot(o.x, o.y)).toBeCloseTo(1); });
  it('switches prompts to whatever was used last', () => { r.pad(0, {}); r.run(10); r.down('KeyK'); expect(input.device(1)).toBe('keyboard'); r.pad(0, { down: [0] }); r.run(10); expect(input.device(1)).toBe('gamepad'); });
  it('lets everything drive P1 when one person plays', () => { r.pad(0, { axes: [-1, 0], down: [0] }); input.setPlayers(1); const [a, b] = input.poll(); expect(a.mx).toBeCloseTo(-1); expect(a.shoot).toBe(true); expect(b.mx).toBe(0); expect(b.shoot).toBe(false); });
  it('never moves a pad away from its owner', () => { expect(assignPads([-1, 3], [0, 3])).toEqual([0, 3]); expect(assignPads([0, 1], [0, 1, 2])).toEqual([0, 1]); expect(assignPads([0, 1], [])).toEqual([-1, -1]); });
});

describe('rebinding', () => {
  it('swaps when the key is taken, even across players', () => { const { bindings: b, swapped } = rebind(defaultBindings(), 0, 'shoot', 'KeyK'); expect(b[0].shoot[0]).toBe('KeyK'); expect(b[1].shoot[0]).toBe('KeyF'); expect(swapped).toEqual({ player: 1, button: 'shoot' }); expect(validBindings(b)).toBe(true); });
  it('drops a spare key from its old action instead of swapping', () => { const { bindings: b, swapped } = rebind(defaultBindings(), 0, 'pass', 'Numpad1'); expect(b[0].pass[0]).toBe('Numpad1'); expect(b[1].shoot).toEqual(['KeyK']); expect(swapped).toBeNull(); expect(validBindings(b)).toBe(true); });
  it('promotes its own spare key', () => { const { bindings: b } = rebind(defaultBindings(), 1, 'shoot', 'Numpad1'); expect(b[1].shoot).toEqual(['Numpad1']); expect(validBindings(b)).toBe(true); });
  it('refuses system keys and leaves the input alone', () => { for (const c of ['ShiftLeft', 'ControlRight', 'AltLeft', 'MetaLeft', 'F5', 'Escape', '']) expect(isBindable(c)).toBe(false); const d = defaultBindings(); expect(rebind(d, 0, 'shoot', 'ShiftLeft').bindings).toEqual(d); rebind(d, 0, 'shoot', 'KeyQ'); expect(d[0].shoot).toEqual(['KeyF']); });
  it('stays valid through 500 random rebinds', () => { let b = defaultBindings(), s = 7; const rnd = (n: number) => (s = (s * 16807) % 2147483647) % n; const codes = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(c => 'Key' + c).concat('Space', 'Enter', 'Numpad1', 'Numpad5', 'ArrowUp', 'Comma'); for (let i = 0; i < 500; i++) { b = rebind(b, rnd(2) as 0, BUTTONS[rnd(9)], codes[rnd(codes.length)]).bindings; expect(validBindings(b)).toBe(true); } });
  it('takes effect right away, and Enter still works in menus', () => { const { bindings: b } = rebind(defaultBindings(), 0, 'shoot', 'KeyQ'); input.setBindings(0, b[0]); r.down('KeyQ'); r.down('KeyF'); expect(input.poll()[0].shoot).toBe(true); r.up('KeyQ'); expect(input.poll()[0].shoot).toBe(false); menu.length = 0; r.down('Enter'); expect(menu[0].button).toBe('shoot'); });
  it('rejects broken saved bindings', () => { expect(validBindings(null)).toBe(false); expect(validBindings([{}, {}])).toBe(false); const d = defaultBindings(); d[1].shoot = ['KeyF']; expect(validBindings(d)).toBe(false); });
  it('names keys for the prompts', () => { expect(['KeyF', 'Semicolon', 'Space', 'Numpad1', 'ArrowUp', 'Digit4'].map(keyLabel)).toEqual(['F', ';', 'SPACE', 'N1', '↑', '4']); });
});
