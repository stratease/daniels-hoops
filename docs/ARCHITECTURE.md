# Architecture

    keyboard, pads --> input --> sim (60 Hz, pure) --> state + events
                                                          |
                     +----------------+-------------------+-----------+
                     v                v                   v           v
              interp + anim     courts + render        effects    audio + UI
              (any frame rate)

`src/game/game.ts` is the conductor. Each frame it reads input, steps the simulation in fixed ticks, interpolates between the last two
states, animates and draws. Every event the sim emits is handed to the court, effects, audio and UI.

## Folders

| Folder | Job | Start with |
|---|---|---|
| `src/core` | Shared types and the interface of every module | `types.ts`, `api.ts` |
| `src/data` | The family, the move table and the personality poses | `roster.ts`, `moves.ts`, `poses.ts` |
| `src/sim` | The whole game as pure logic | `index.ts`, then `players.ts`, `shots.ts`, `rules.ts`, `ai.ts` |
| `src/characters` | Rig, heads, bodies, outfits, cloth and hair springs | `rig.ts`, `index.ts` |
| `src/anim` | All movement: clips, feet, hands on the ball, faces | `index.ts` |
| `src/courts` | Three streets, hoops, floors | `index.ts`, `build.ts` |
| `src/render` | Renderer, bloom and grade, particles, ball | `renderer.ts`, `fx.ts` |
| `src/audio` | Synthesised effects, composed music, mixer | `index.ts` |
| `src/input` | Keyboard and gamepads merged into two pads | `index.ts` |
| `src/ui` | Menus, HUD, tour, shop, saving | `index.ts`, `flow.ts` |
| `src/game` | Match flow, camera, interpolation, replays, portraits, auto quality | `game.ts` |
| `dev/` | One lab page per module (dev server only, never shipped) | see [testing](TESTING.md) |
| `tools/` | Screenshot and playtest scripts | `tools/README.md` |

## Contracts

- **`MOVES`** (`src/data/moves.ts`) is the one table of actions. The sim takes its timing from it and animation its poses. `key` is the
  moment that matters: release, slam or contact.
- **`PlayerState.ballHands`** says which hands must touch the ball in this tick. Animation solves the arms to reach it.
  Ball paths while held are authored in `src/sim/ballPaths.ts`.
- **`Rig`** (`src/characters/rig.ts`): identity rotations are a T-pose and every bone's axes are parallel to the world. Skins are bound in a
  lowered-arm pose, but animation never needs to know that.
- **`GameEvent`** is the only way the sim tells the rest of the game that something happened.
- **`CharacterModel.update(dt)`** runs after the animator has written the bones: face first, then springs.

## Personality poses

They exist only for the eyes: the sim knows nothing about them, so they can never change a match.

| Part | File |
|---|---|
| The table: who, how long, when, props, words, effects, sounds | `src/data/poses.ts` |
| The movement, one clip per pose | `src/anim/clipsPoseA.ts`, `clipsPoseB.ts` |
| Places a hand goes to (mouth, screen, stick) | `src/anim/anchors.ts` |
| Who poses when; props in hands; throwing; timing | `src/game/poses.ts` (the director) |
| Models of the props and their screens | `src/render/poseprops.ts`, `posescreen.ts` |
| Sparkles, crumbs, the Forex hologram | `src/render/posefx.ts` |
| Sounds | `src/audio/cues.ts` |
| Speech bubbles | `src/ui/bubble.ts` |

- **The animator owns the clock.** `Animator.pose(id)` starts a pose and `poseT` tells how far it is; the director hangs everything else on
  that. A pose ends at once when the ball, a move or the restart needs the body, and its props, words and effects go with it.
- While someone walks only arms, head and face pose; on the bench the seated legs stay.
- Props, screens and holograms share materials, are pooled, and are shown once behind the loading screen so that nothing is compiled in play.

## Time

- Fixed tick of 1/60 s, at most 6 ticks per frame. Below 10 fps the game slows down instead of jumping.
- Slow motion and hit-stops change how fast ticks are consumed, never the tick length.
- `src/game/interp.ts` interpolates for any display rate and keeps a rolling recording for replays.

## Rendering and speed

- One HDR scene target, a bloom chain, one composite pass. `low` draws straight to the canvas.
- **Quality** is `high`, `medium` or `low`. "Auto" guesses from the graphics card, then watches frame time. During a match only the
  internal resolution changes; a level change waits for the next loading screen, because it recompiles shaders.
- **Compile behind the loading screen.** `warmUp()` compiles everything, draws a few frames and waits for the GPU. Without that wait,
  Windows drivers froze the opening seconds of a match.
- **Never change the number of lights** in the scene: three.js then recompiles every lit material. Unused lights stay in at intensity 0.
- **Mirrors run as a prepass** (`src/render/prepass.ts`), never inside `onBeforeRender`: nesting doubled shader lookups every frame.
- **Layers:** 0 is everything, 1 is the sideline family (seen by the game camera only, not by mirrors), 2 is shadow-only shapes, which no
  camera may enable.
- **Nothing that stands still costs anything.** Courts are frozen once built (`settle()` in `src/courts/view.ts`): a part that moves, turns or
  scales needs `userData.moves = true`. Bystanders set `userData.still = false` after moving and are skipped otherwise.
- **One skeleton per person**, shared by body and head, uploaded once per frame and only if it moved. The bones are hidden from the render
  passes; whoever hangs something in a hand makes `rig.bones.root` visible for that time (the pose director does).
- People are drawn grouped by part to save shader switches: add a new or renamed head mesh to `PARTS` in `src/render/renderer.ts`.
- New unskinned shadow casters need `customDepthMaterial = plainDepth` from `prepass.ts`.
- Sideline family use low-detail models, update at half rate and cast shadows only on `high`. Actors and courts are pooled between matches.
- Budget: 160 draw calls on `high`, 120 on `medium`, 90 on `low` for 1 on 1 with the sideline full. Static court parts are merged.
- Menu portraits are pre-rendered into `src/game/portraits.baked.ts` so the menus never wait for them.

## Audio

Everything is synthesised at start-up, in workers inlined as blobs, with a fallback on the main thread. The game must work the same with no
sound device. A browser only allows sound after the first key press or click.

## Saving

`localStorage` keys start with `daniels-hoops`. Broken data is repaired, and if storage is blocked the game runs from memory.

## Building the single file

`package.json` holds the version. `vite.config.ts` puts it into `src/version.ts` (logo) and the page title.

`vite.config.ts` uses `vite-plugin-singlefile`. Locked dependencies and generated art make the build repeatable: the same commit gives a
byte-identical `dist/index.html` (see the release checklist).
