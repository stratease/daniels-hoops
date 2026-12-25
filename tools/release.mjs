// Makes a new version: checks, builds, commits and tags it.   npm run release -- 1.2.0 "Short line about what is new"
// The number goes into package.json, from there in front of the game's name, and into the git tag v1.2.0. Nothing is pushed: the last line tells you how.
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const [want, note] = process.argv.slice(2), git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim(), run = (c, ...a) => execFileSync(c, a, { stdio: 'inherit' }), stop = m => { console.error(m); process.exit(1); };
process.chdir(git('rev-parse', '--show-toplevel')); const v = (want ?? '').replace(/^v/, ''), now = JSON.parse(fs.readFileSync('package.json', 'utf8')).version, num = s => s.split('.').reduce((n, x) => n * 1000 + +x, 0);
if (!/^\d+\.\d+\.\d+$/.test(v) || !note) stop(`Usage: npm run release -- 1.2.0 "Short line about what is new"   (now: ${now})\nFixes: last number. New things: middle number. Everything different: first number.`);
if (num(v) < num(now)) stop(`${v} is older than ${now}.`); if (git('tag', '-l', 'v' + v)) stop(`v${v} exists already. Tags are never moved: take the next number.`);
if (git('status', '--porcelain')) stop('Commit your changes first, so that the tag describes exactly what is built.');
if (!fs.readFileSync('CHANGELOG.md', 'utf8').includes(`## ${v}`)) stop(`Add a "## ${v}" section to CHANGELOG.md first.`);
if (v !== now) run('npm', 'version', v, '--no-git-tag-version', '--allow-same-version');
try { run('npm', 'run', 'typecheck'); run('npm', 'test'); run('npm', 'run', 'build'); } catch { if (v !== now) run('git', 'checkout', '--', 'package.json', 'package-lock.json'); stop('A check failed: no version was made.'); }
if (git('status', '--porcelain')) { run('git', 'add', 'package.json', 'package-lock.json'); run('git', 'commit', '-m', `Release v${v}: ${note}`); }
run('git', 'tag', '-a', 'v' + v, '-m', `Daniels Hoops ${v}: ${note}`); const out = path.join('releases', `daniels-hoops-v${v}.html`); fs.mkdirSync('releases', { recursive: true }); fs.copyFileSync('dist/index.html', out);
console.log(`\nv${v} is tagged and built: ${out}\nTo publish it: git push && git push origin v${v}`);
