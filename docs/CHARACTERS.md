# Characters

All ten people are sculpted from numbers. There are no model files, scans or photo textures.

| Part | File |
|---|---|
| Body measurements, stats, signature style | `src/data/roster.ts` |
| Body shape beyond the measurements | `src/characters/body/physique.ts` |
| Face shape: the likeness | `src/characters/head/people.ts` |
| Skin, brows, lips, stubble, make-up | `D({...})` in `people.ts`, painted by `head/paint.ts` |
| Hair per outfit | `src/characters/head/styles.ts` |
| Hats, bonnets, glasses, jewellery | `src/characters/head/wear.ts` |
| Three outfits each: `signature`, `jersey`, `special` | `src/characters/body/outfits.ts` (recipes), `kit.ts` (garments), `prints.ts` (fabrics) |
| Skin and hair base colours | `src/characters/materials.ts` |
| Posture and attitude | `src/anim/styles.ts` |
| Character-select pose, favourite celebration | `src/anim/clips.ts`, `clipsEmote.ts` |
| Signature effect | `src/render/fx.ts` |
| Personality poses, catch-phrases and props | `src/data/poses.ts`, `src/anim/clipsPoseA.ts`, `clipsPoseB.ts` |

## Rules for a consistent look

- Face numbers are in head heights: chin 0, crown 1. Start from the `ADULT` or `CHILD` base and override only what makes the person who
  they are. The strongest cues are hairline and hair shape, eye spacing, nose width, jaw and cheeks, then the resting expression.
- Compare in a neutral pose from the front, three-quarter and profile, then at game distance. A likeness that only works close up is
  not finished.
- Adult `headH` is 0.147 to 0.165 of height; stay in that range. Changing `headH` or `shoulderY` moves the ball and hands: rerun the sim and
  animation tests.
- `src/anim/styles.ts` has a `HEADS` table with the size of each head including hair and hats. Hands and ball steer round it. Update it by
  hand when hair or headwear changes size.
- Outfits must hold up on all quality levels, from behind and while running. Team colour appears on the trim and wristbands.
- Reference photos stay private and outside the repo. Without them, treat the current models as the reference: do not "improve" a face
  from guesswork. Take before and after pictures and ask the family.

## Change someone

1. `npm run dev`, then open the head studio `/dev/heads.html?c=daddy&views=1` or the whole figure
   `/dev/characters.html?c=daddy&outfit=signature`.
2. Edit, refresh, compare.
3. Check movement: `/dev/anim.html?film=crossover&c=daddy`.
4. `npm test`, then `node tools/bake-portraits.mjs`.

## Add someone

1. Ask the person, or a parent, first.
2. Add the id to `CharId` and `CHAR_IDS` and an entry to `ROSTER`. The type checker then lists almost every table that needs an entry:
   `head/people.ts`, `materials.ts`, `body/physique.ts`, `body/outfits.ts`, `anim/styles.ts`, `anim/clips.ts`.
3. By hand, because nothing will remind you: hair in `head/styles.ts`, hats in `head/wear.ts`, a signature effect for a new `fx` name in `fx.ts`, a sideline voice in `src/audio/voices.ts`, tour crews
   in `src/ui/tour.ts`, `SITTERS` in `src/game/game.ts` if they should sit on the bench, and the id list in `tools/bake-portraits.mjs`.
4. The select grid is 5 columns wide (`COLS` in `src/ui/flow.ts`): check the layout with more than ten.
5. Film all moves and the signature with the new person. Very small or very large bodies show problems first.

## Add a personality pose

1. Add an entry to `POSES` in `src/data/poses.ts`. The first pose of a person is their favourite and is shown first. `when` says where it fits:
   `select` (menu and victory), `cheer` (after a basket), `idle` (standing on the sideline), `sit` (on the bench), `walk` (arms only).
2. Add the clip under the same name in `src/anim/clipsPoseA.ts` or `clipsPoseB.ts`, with the same length.
3. Film it: `node tools/shot.mjs "dev/poses.html?p=dadRocket&n=12" out.png --size 1900x420` (more options in the head of `dev/poses.ts`).
4. `npx vitest run tests/poses.test.ts` checks timing, smoothness, and that it gives way when play needs the body.

After a basket a pose is played up to 1.7 times faster and has about 2.7 seconds, so its point must come in the first half.
Words must fit a small bubble (26 letters). No real brands, shows or songs: the app, the cartoon and the tune in the game are our own.

## Add a move

1. Add it to `MOVES`, and to `TRICKS_*` or `DUNKS` if it belongs there.
2. Author the ball path in `src/sim/ballPaths.ts`.
3. Add the clip under the same name in `src/anim/clipsPlay.ts` or `clipsDunk.ts`, with its peak at `key`.
4. `tests/sim.paths.test.ts` and `tests/anim.test.ts` check reach, smoothness and contact for all bodies. Then film it.
