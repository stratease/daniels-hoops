# Game design

## The idea

An arcade streetball game in the spirit of early-2000s street basketball games, with modern graphics, where every player is a member
of one family. Two people share a keyboard and talk trash. It should look like a stylish animated film, react instantly, and make
people laugh.

What it was asked to be, in order of importance:

1. The characters are recognisable: likeness comes before everything else.
2. Two players on one computer, with optional bots.
3. Smooth controls, good-looking animation, mechanics that work.
4. Runs well on an ordinary PC, as a browser game or a simple install.
5. Complete: menus, modes, sound, results, saving.

## Look

- **Characters:** stylised but true likenesses. Heads are a little larger than life (adult head height about 15-17% of body height) so
  faces read from the game camera. Real proportions between people: the small ones really are small, and still dunk.
- **Style:** warm film lighting, bloom, wet or icy reflections, painted courts, graffiti-poster menus. Slanted heavy condensed
  lettering plus a handwritten marker face. Orange (`#ff5a1f`) is always Player 1's side, blue (`#1fb6ff`) Player 2's.
- **Courts:** Lagos Block (golden hour), The Rooftop (rainy neon night), Christmas Court (snow, lights, big tree; also the title screen).
- **Camera:** broadcast view that keeps both humans and the ball in frame. Replays use one of three low or high angles, and the dunker
  must be in frame from the first moment.
- **Effects** celebrate but never hide the player, rim or ball for more than about 0.2 s.

## Rules of play

- First to 11, 21 or 31 (Family Tour stages set their own target); twos and threes; optional 24-second shot clock. No fouls and no out of bounds: the fence keeps the ball in.
- **Jumper:** hold and release in the bright zone. Perfect timing nearly always scores, a contest hurts, distance matters.
- **Dunk:** turbo + shoot while running at the rim. Everybody can dunk. A press a little too early keeps running and takes off at the edge
  of the zone. Turbo + shoot while *not* moving towards the rim is a jumper by design.
- **Tricks:** the stick direction picks one of five; turbo + trick is a slower showboat with far more hype. Well-timed tricks make a
  defender stumble or break their ankles.
- **Hype:** fills from tricks, dunks and defence. When full, turbo + shoot past half court is that character's signature move, worth 3.
- **Defence:** steal is timing, not mashing; block is timing the jump; turbo + trick without the ball is a shove.
- **Passing:** switches control to the receiver. Turbo + pass lobs an alley-oop. Alone, pass on the run is an oop off the board, and
  standing it is a pump fake.
- **Fairness:** humans and bots go through the same code, and bots only press the same buttons. Stats make people different, not unbeatable.

## Personality

Everybody has poses that only they would do, with a speech bubble when words help:

| Who | Favourite | Also |
|---|---|---|
| Daddy | Sips a coffee, throws it away: "Rocket fuel!" | Grill master, flexing |
| Mommy | Beauty-queen pose with glow and sparkles | "Clock it", pageant wave, kiss, twirl |
| Grandma | "Etin mbakara!" with the walking stick | Strolls and walks with the stick, slipper warning |
| Jeremiah | Films, edits and posts a clip on the phone | Selfie, dance, counting views |
| Wealth | Checks the look in a gold mirror | Model poses, shoe check |
| Frednard | "My battery died.", then trades Forex with live charts | Market crash, business call |
| Favour | Smiles and waves innocently | Heart hands, shy sway, curtsy |
| Bright | Eats biscuits | Two at once, offering one and eating it, being cool |
| Nathan | "A B C D E F G..." | Chocolate milk, cartoons on the tablet |
| Robert | Drinks milk from a baby bottle | A very big burp, a nap |

They appear on character select (cycling at random), before the tip-off, after baskets, on the sideline and on the victory stage. They never
delay the game and never cover the ball: play always wins.

## Modes

| Mode | Players | What |
|---|---|---|
| 2 Players (default) | 2 | Head to head. 1 on 1 has no bots; bots fill 2 on 2 and 3 on 3 |
| VS Bot | 1 | Against bots: Rookie, Baller or Legend |
| Co-op vs Bots | 2 | Both people on one team |
| Family Tour | 1-2 | Five crews, each harder (`src/ui/tour.ts`) |
| Practice | 1-2 | Never ends; the ball keeps coming back |

Games pay cash, which buys special outfits and basketballs in The Closet (`src/ui/economy.ts`). Everyone starts with a signature outfit
and a team jersey.

## Sound

Original music for the menu and each court, synthesised effects ranked by importance (feet < dribble < net < block < dunk < signature),
and the family on the sideline making noises, never words. No famous melodies.

## Where the numbers live

| Want to change | File |
|---|---|
| Height, build, stats, nickname, tagline | `src/data/roster.ts` |
| How long a move takes, its key moment, its hype | `src/data/moves.ts` |
| Poses, catch-phrases, props | `src/data/poses.ts` |
| How often poses appear | `src/game/poses.ts`, `cheer` and `showOff` in `src/game/game.ts` |
| Court size, rim height, three-point line | `COURT` in `src/core/types.ts` |
| Shot meter, dunk range, dunk choice | `src/sim/shots.ts` |
| Running, turbo, tricks, steals, blocks | `src/sim/players.ts` |
| Bot skill | `LV` in `src/sim/ai.ts` |
| Gravity, bounce, rim and board | `src/sim/ballPhysics.ts` |
| Restarts, clocks, scoring | `src/sim/rules.ts` |
| Light, colour grade, bloom per court | `src/render/looks.ts` |
| Announcer calls | `src/ui/calls.ts` |

`tests/sim.balance.test.ts` guards the feel: fair 1 on 1 between equals, 40-62% shooting, Legend beats Rookie. Rerun it after any change.

## Known weak spots

- A hand or the ball can clip or cover a face for a few frames on the two smallest characters (some dunks, finger spin, catches close to
  the face).
- Gamepads are covered by simulated tests only. Mix and volume, pose sounds included, were set by measurement, not by ear.
- Some keyboards drop keys when two people press many at once. Rebinding or a gamepad helps.
- Not tested on macOS, or in Chrome or Firefox by hand.

## To do

Small things left after 1.1.0. None of them breaks the game.

| What | Where to start |
|---|---|
| Listen to the new pose sounds and balance them | `src/audio/cues.ts`; play them on `/dev/audio.html` |
| Favour's curtsy: the fingers pinch air beside the clothes | `favCurtsy` in `src/anim/clipsPoseB.ts` |
| Robert dips too low in `aroundWorld`; on the rim, Nathan's and Robert's arms cross the face | `src/anim/clipsPlay.ts`, `src/anim/clipsDunk.ts` |
| Robert's sleeves balloon with both arms up, and the team jersey shows a pinhole beside the strap | `src/characters/body/torso.ts` |
| Ankle break and pickup still lift hems a little high. Lifting less lets the legs through | constants at the end of `src/characters/springs.ts`, checked by `tests/cloth.test.ts` |
| Denim, satin and knitwear all move alike | `TOP_FEEL` and `SKIRT_FEEL` in `src/characters/springs.ts`, chosen in `src/characters/body/kit.ts` |
| Mommy's neck meets the chest with a faint edge in hard side light | `src/characters/head/`, neck of `mommy` |
