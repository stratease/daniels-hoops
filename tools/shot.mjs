// Screenshot helper:  node tools/shot.mjs "dev/characters.html?c=daddy" out.png [--size 1280x720] [--wait "window.ready"] [--eval "js"] [--ms 300]
// Repeat pairs of --eval ... --out file.png to take several shots from one page load.
import { open, BASE } from './browser.mjs';
const [url, out, ...rest] = process.argv.slice(2);
let size = [1280, 720], wait = 'window.ready', ms = 200; const steps = []; let cur = { evals: [] };
for (let i = 0; i < rest.length; i += 2) { const k = rest[i], v = rest[i + 1];
  if (k === '--size') size = v.split('x').map(Number); else if (k === '--wait') wait = v; else if (k === '--ms') ms = +v;
  else if (k === '--eval') cur.evals.push(v); else if (k === '--out') { steps.push({ ...cur, out: v }); cur = { evals: [] }; } }
const { page, errors, close } = await open({ width: size[0], height: size[1] });
try {
  await page.goto(BASE + url, { waitUntil: 'commit', timeout: 60000 });
  await page.waitForFunction(wait, null, { timeout: 90000 });
  const first = steps.length ? steps : [{ evals: cur.evals, out }];
  if (steps.length && out && !out.startsWith('--')) { await page.waitForTimeout(ms); await page.screenshot({ path: out }); }
  for (const s of first) { for (const e of s.evals) { const r = await page.evaluate(e); if (r !== undefined) console.log(typeof r === 'string' ? r : JSON.stringify(r)); }
    await page.waitForTimeout(ms); await page.screenshot({ path: s.out }); console.log('wrote', s.out); }
} catch (e) { console.error('FAILED', e.message); process.exitCode = 1; } finally { await close(); }
if (errors.length) { console.error(errors.length + ' page error(s)'); process.exitCode = 1; }
