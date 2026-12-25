# Testing

## Automatic

`npm test` runs 157 tests in `tests/`, about 3 minutes on a slow laptop.

| Files | What they protect |
|---|---|
| `sim.control`, `sim.match`, `sim.paths` | Every button does its job for every body; whole matches never hang; same seed, same game |
| `sim.balance` | Fairness, shooting percentages, bot levels |
| `anim`, `anim-clips` | No broken joints, no sliding feet, hands on the ball, no popping between moves |
| `poses` | Every personality pose has a clip of the right length, moves cleanly, and gives way to play |
| `cloth` | Hems ride over the legs, hang above the floor and come to rest at any frame rate |
| `input` | Two people on one keyboard, gamepads, rebinding |
| `audio` | Loudness order, tuning, harmony, timing |
| `ui-logic`, `ui-meter` | Character select, tour, cash, saving, announcer, shot meter |

Speed limits in the tests are generous so that a busy or slow computer does not fail them. The other limits are real: if one fails, find
the cause.

## By eye

Tests cannot tell whether something looks right. With `npm run dev` running, open a lab page. Most list their options in the first lines
of their `.ts` file.

| Page | Shows |
|---|---|
| `/dev/heads.html` | A head up close: views, expressions, outfits |
| `/dev/characters.html` | Whole figures, outfits, poses |
| `/dev/anim.html` | Any move frozen, looped or as a contact sheet |
| `/dev/poses.html` | Personality poses with props and effects as contact sheets, or live |
| `/dev/court.html` | A court from any camera, with events fired on it |
| `/dev/ball.html`, `/dev/audio.html`, `/dev/ui.html` | Ball skins, sounds, single screens |
| `/dev/sim.html` | The simulation from above, without 3D |

Scripts, run with Node from the project root (set-up for a real graphics card is in `tools/README.md`):

| Script | Does |
|---|---|
| `tools/shot.mjs` | Screenshot of any page |
| `tools/play.mjs` | Runs your own scripted playtest |
| `tools/fullgame.mjs versus\|solo\|coop\|tour\|practice [--size 1-3]` | Plays a full game through the menus with key presses, up to the rematch |
| `tools/bake-portraits.mjs` | Redraws the menu portraits |
| `tools/release.mjs`, `tools/build-tag.mjs` | Make a version, rebuild an old one |

In the browser console, `window.game` is the running game and `window.ready` turns true after loading. Adding `#lab` to the address
starts without the title demo, for frame-exact tests that call `game.step(1/60)`.

Look at least at these after a visual change: all three courts; a dunk, a signature and a replay; the smallest and the tallest character;
the select screen.

## Performance

- Measure at 1920x1080 in a clean browser profile **without extensions**, and note what else the computer is doing. Synced extensions once
  halved the frame rate and looked like a bug in the game.
- Reference, December 2026: a laptop with an RTX A2000 whose processor was throttled to about 30% speed ran at 36-60 fps with auto quality,
  depending on other load. The longest frame in the last clean run was 100 ms.
- `fullgame.mjs` steps the game itself between key presses, so its "seconds of play" is not real time and says nothing about speed.

## Release checklist

1. `npm ci`, `npm run typecheck`, `npm test`.
2. If anyone's look changed: `node tools/bake-portraits.mjs`, and check the select screen.
3. `npm run build`.
4. Open `dist/index.html` by double-click, not through a server. Check the browser's network tab: the only request is the file itself.
5. Play one 1 on 1 and one 2 on 2 to the end, with a rematch. Try pause and settings.
6. Privacy: `git status` shows no photos or videos, and `git diff` adds no personal details.
7. Describe the version in `CHANGELOG.md`, commit, then `npm run release -- 1.2.0 "What is new"`. It repeats the checks, sets the number, tags
   the commit and puts the game into `releases/`. Push with the command it prints.
8. For a repeatable result, build a fresh clone of the same commit with the same Node version and compare `sha256sum dist/index.html`.
