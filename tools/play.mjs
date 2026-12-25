// Scripted playtest of the real game with real key events.
//   node tools/play.mjs <script.mjs> [--size 1280x720] [--url ""] 
// The script exports default async ({ page, key, hold, shot, film, state, start, wait }) => {}
import { open, BASE } from './browser.mjs';
import { pathToFileURL } from 'node:url'; import path from 'node:path'; import fs from 'node:fs';
const [script, ...rest] = process.argv.slice(2); const opt = k => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : undefined; };
const [w, h] = (opt('--size') ?? '1280x720').split('x').map(Number); const dir = opt('--dir') ?? '.shots'; fs.mkdirSync(dir, { recursive: true });
const { page, errors, close } = await open({ width: w, height: h }); const wait = ms => page.waitForTimeout(ms); let failed = false;
const shot = async n => { await page.screenshot({ path: path.join(dir, n + (n.includes('.') ? '' : '.jpg')), ...(n.includes('.png') ? {} : { type: 'jpeg', quality: 88 }) }); };
const api = { page, wait, shot, key: c => page.keyboard.press(c, { delay: 40 }), down: c => page.keyboard.down(c), up: c => page.keyboard.up(c),
  hold: async (c, ms) => { await page.keyboard.down(c); await wait(ms); await page.keyboard.up(c); },
  film: async (n, count, ms) => { for (let i = 0; i < count; i++) { await shot(`${n}_${String(i).padStart(2, '0')}`); await wait(ms); } },
  state: () => page.evaluate(() => { const l = window.game.live; if (!l) return null; const s = l.match.state; return { phase: s.phase, score: s.score, hype: s.hype, clock: s.shotClock, ball: { ...s.ball, pos: { ...s.ball.pos } }, players: s.players.map(p => ({ char: p.char, team: p.team, human: p.human, action: p.action, t: p.t, pos: { ...p.pos }, yaw: p.yaw, turbo: p.turbo })), stats: s.stats, perf: window.game.stats, quality: window.game.quality }; }),
  /** Jump straight into a match without the menus. */
  start: (o = {}) => page.evaluate(async o => { const t = (l) => l.map(c => ({ char: c, outfit: 'signature' })); await window.game.start({ mode: 'versus', teams: [t(o.a ?? ['daddy']), t(o.b ?? ['mommy'])], court: o.court ?? 'lagos', difficulty: o.difficulty ?? 'baller', scoreTo: o.scoreTo ?? 21, shotClock: true, ball: 'classic', players: o.players ?? 2, mode: o.mode ?? 'versus' }); }, o) };
const T0 = Date.now(), lap = n => process.env.TIMES && console.log(((Date.now() - T0) / 1000).toFixed(1) + 's', n);
try { await page.goto(BASE + (opt('--url') ?? ''), { waitUntil: 'commit', timeout: 60000 }); lap('page'); await page.waitForFunction('window.ready', null, { timeout: 90000 }); lap('ready'); await (await import(pathToFileURL(path.resolve(script)))).default(api); }
catch (e) { failed = true; console.error('FAILED', e.message); await shot('failure').catch(() => {}); } finally { await close(); }
console.log(errors.length ? `${errors.length} page error(s)` : 'no page errors'); process.exitCode = failed || errors.length ? 1 : 0;
