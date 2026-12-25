// Plays complete games with real key presses: title -> menus -> match to the final score -> result screen -> rematch or menu.
//   node tools/fullgame.mjs [versus|solo|coop|tour|practice] [--size 1|2|3] [--dir out]      env BASE, MAX (seconds, default 70)
// Both players are driven by a simple script that only sees the score, positions and the ball, and only acts through the keyboard.
import { open, BASE } from './browser.mjs'; import fs from 'node:fs'; import path from 'node:path';
const mode = process.argv[2] ?? 'versus', opt = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const size = +(opt('--size') ?? 1), dir = opt('--dir') ?? '.shots', limit = +(process.env.MAX ?? 70) * 1000; fs.mkdirSync(dir, { recursive: true });
const K = [{ u: 'KeyW', d: 'KeyS', l: 'KeyA', r: 'KeyD', shoot: 'KeyF', pass: 'KeyG', trick: 'KeyH', turbo: 'Space' }, { u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight', shoot: 'KeyK', pass: 'KeyL', trick: 'Semicolon', turbo: 'KeyM' }];
const { page, errors, close } = await open({ width: 1280, height: 720 }); const wait = ms => page.waitForTimeout(ms), tap = async (c, ms = 500) => { await page.keyboard.press(c, { delay: 40 }); await wait(ms); };
const shot = n => page.screenshot({ path: path.join(dir, `${mode}${size}_${n}.jpg`), type: 'jpeg', quality: 88 });
const down = new Set(), hold = async want => { for (const k of [...down]) if (!want.has(k)) { down.delete(k); await page.keyboard.up(k); } for (const k of want) if (!down.has(k)) { down.add(k); await page.keyboard.down(k); } };
const text = () => page.evaluate(() => document.querySelector('#ui')?.innerText.replace(/\s+/g, ' ').slice(0, 260)); let fail = 0; const seen = {}, t0 = Date.now();
const two = mode !== 'solo';
/** what the script wants player `h` to press, given the state */
function think(h, s, n) {
  const me = s.p.find(p => p.human === h), want = new Set(); if (!me) return want; const k = K[h], dir = me.team ? -1 : 1, foe = s.p.find(p => p.team !== me.team && p.hold);
  const go = (x, z, near = 0.25) => { if (x - me.x > near) want.add(k.r); if (me.x - x > near) want.add(k.l); if (z - me.z > near) want.add(k.d); if (me.z - z > near) want.add(k.u); };
  if (s.phase !== 'live') return want;
  if (me.hold) { const d = Math.hypot(dir * 10.6 - me.x, me.z), plan = (s.score[0] + s.score[1] + h) % 3;
    if (me.action === 'shoot') { if (me.charge < 0.86) want.add(k.shoot); return want; }
    if (plan === 0 && d < 7.2 && d > 5 && n % 3) { want.add(k.shoot); return want; }
    go(dir * 10.6, 0); want.add(k.turbo); if (n % 14 === 5 && d > 6) want.add(k.trick); if (s.hype[me.team] >= 1 && d < 9 || d < 6) want.add(k.shoot); if (s.size > 1 && n % 40 === 20) want.add(k.pass); }
  else if (foe) { const side = me.team ? 1 : -1; go(foe.x + side * 1.0, foe.z); if (Math.hypot(foe.x - me.x, foe.z - me.z) < 1.6 && n % 12 === h) want.add(k.trick); if (foe.y > 0.15 && n % 2) want.add(k.shoot); if (Math.abs(foe.x - me.x) > 3) want.add(k.turbo); }
  else { go(s.ball.x, s.ball.z, 0.15); if (s.ball.y > 1.6 && n % 5 === 0 && Math.hypot(s.ball.x - me.x, s.ball.z - me.z) < 1.4) want.add(k.shoot); }
  return want;
}
const read = (ticks, draw) => page.evaluate(([n, draw]) => { const g = window.game, l = g.live; g.busy = true; const ev = (window.__seen ??= {}); if (!g.__tap) { g.__tap = g.event.bind(g); g.event = (e, l) => { ev[e.type] = (ev[e.type] ?? 0) + 1; g.__tap(e, l); }; }
  for (let i = 0; i < n; i++) g.step(1 / 60); if (draw) g.gr.render(g.scene, g.camera.cam, 1 / 60); if (!l) return null; const s = l.match.state;
  return { phase: s.phase, score: s.score, hype: s.hype, size: s.players.length / 2, tick: s.tick, over: g.overShown, ev, ball: s.ball.pos, bad: s.players.some(p => !Number.isFinite(p.pos.x + p.pos.y + p.pos.z)), p: s.players.map(p => ({ human: p.human, team: p.team, x: p.pos.x, y: p.pos.y, z: p.pos.z, hold: s.ball.holder === p.idx, action: p.action, charge: p.charge })) }; }, [ticks, draw]);
async function game(name) {
  for (let i = 0; i < 90; i++) { const l = await page.evaluate(() => { const g = window.game; return !!g.live && !g.demo && !g.busy && !g.paused; }); if (l) break; if (i % 3 === 2) { await page.keyboard.press('KeyF', { delay: 30 }); await page.keyboard.press('KeyK', { delay: 30 }); } await wait(350); if (i === 89) throw new Error('match never started: ' + await text()); }
  let n = 0, s; const from = Date.now(), n0 = await page.evaluate(() => window.game.live.match.state.players.length / 2); if (mode !== 'tour' && mode !== 'practice' && n0 !== size) throw new Error(`asked for ${size} a side, got ${n0}`);
  while (Date.now() - from < limit) { s = await read(4, n % 20 === 0); if (!s) throw new Error('match vanished'); if (s.bad) throw new Error('NaN position'); if (s.over || (mode === 'practice' && s.tick > 1500)) break; const w = think(0, s, n); if (two) for (const k of think(1, s, n)) w.add(k); await hold(w); if (n === 60 || n === 200) await shot(`${name}_${n}`); n++; }
  await hold(new Set()); await page.evaluate(() => { window.game.busy = false; window.game.last = 0; }); const wall = (Date.now() - from) / 1000;
  console.log(`${mode} ${size}v${size} ${name}: score ${s.score.join('-')}, ${(s.tick / 60).toFixed(0)} s of play in ${wall.toFixed(0)} s, over=${s.over}, events ${JSON.stringify(s.ev)}`); Object.assign(seen, s.ev);
  if (!s.over && mode !== 'practice') throw new Error('did not reach the end in time'); return s;
}
try {
  await page.goto(BASE); await page.waitForFunction('window.ready', null, { timeout: 120000 }); console.log('boot', ((Date.now() - t0) / 1000).toFixed(1) + ' s'); await wait(400); await tap('KeyF', 900);
  const want = { versus: '2 PLAYERS', solo: 'VS BOT', coop: 'CO-OP VS BOTS', tour: 'FAMILY TOUR', practice: 'PRACTICE' }[mode];
  for (let i = 0; i < 20 && (await page.evaluate(() => document.querySelector('.mct')?.textContent)) !== want; i++) await tap('KeyS', 200); await tap('KeyF', 900);
  if (mode !== 'tour' && mode !== 'practice') { const cur = async () => +((await text()).match(/(\d) ON \d/)?.[1] ?? 0);
    const row = () => page.evaluate(() => document.querySelector('.orow.on .olab')?.textContent);
    for (let i = 0; i < 24 && (await row()) !== 'TEAM SIZE'; i++) await tap('KeyW', 220); for (let i = 0; i < 4 && (await cur()) !== size; i++) await tap('KeyD', 260);
    if ((await cur()) !== size) throw new Error('could not choose the team size'); await shot('0_rules'); }
  await tap('KeyF', 1200); await shot('1_select');
  for (let i = 0; i < 14; i++) { if (/PICK A COURT/.test(await text()) || await page.evaluate(() => window.game.live && !window.game.demo)) break; await tap(i % 3 ? 'KeyD' : 'KeyF', 250); await tap('KeyF', 250); if (two) { await tap(i % 3 ? 'ArrowRight' : 'KeyK', 250); await tap('KeyK', 350); } }
  if (/PICK A COURT/.test(await text())) { await shot('2_court'); await tap('KeyF', 500); } await shot('3_splash');
  await game('first');
  if (mode === 'practice') { await tap('Escape', 500); await shot('9_pause'); await tap('Escape', 300); }
  else { await wait(2200); await shot('9_result'); console.log('result:', (await text()).slice(0, 180)); if (mode === 'versus') { await tap('KeyF', 1500); const again = await page.evaluate(() => { const g = window.game; return !g.demo && g.live.match.state.score.join('-'); }); console.log('rematch starts at', again); if (again !== '0-0') throw new Error('rematch did not start'); } }
} catch (e) { fail = 1; console.log('FAILED', e.message); await shot('fail').catch(() => {}); } finally { await close(); }
console.log(errors.length ? errors.slice(0, 3).join('\n') : 'no page errors', ((Date.now() - t0) / 1000).toFixed(0) + ' s'); process.exit(fail || errors.length ? 1 : 0);
