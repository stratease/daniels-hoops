# DANIELS HOOPS

Family streetball for two players on one computer. Ten playable family members, three courts, dunks, tricks and broken ankles.
Everything on screen and in the speakers is made by code: there are no image, model or sound files. The whole game builds into
**one HTML file** (about 2 MB) that runs from a double-click, with no install and no internet.

## Get the game

You need [Node.js](https://nodejs.org) 24 or newer.

    npm ci
    npm run build

Then open **`dist/index.html`** in Edge or Chrome on a computer with a keyboard. Press F11 for full screen.

**To share it,** send that one file. To zip it: `cd dist && zip daniels-hoops.zip index.html`, or right-click it in Windows and choose
Compress to ZIP file. `npm run build` empties `dist/`, so copy the zip somewhere else. Progress is saved in each player's own browser.

## Play

|            | Move       | Shoot / block | Pass / fake | Trick / steal | Turbo   | Pause     |
|------------|------------|---------------|-------------|---------------|---------|-----------|
| **Player 1** | W A S D    | F             | G           | H             | Space   | Esc       |
| **Player 2** | Arrow keys | K (or Num 1)  | L (or Num 2)| ; (or Num 3)  | M (or Num 0) | Backspace |

Keys can be changed in Settings. Gamepads work too: plug one in and press a button.

- **Jump shot:** hold shoot, let go when the bar reaches the bright zone.
- **Dunk:** hold turbo, run at the rim and press shoot.
- **Signature move:** fill the hype bar, then turbo + shoot.
- **Break ankles:** trick just as the defender reaches or lunges.
- **Steal:** reach while the other player is in the middle of a trick.

**Modes:** 2 Players (1 on 1, or bots fill teams of 2 or 3), VS Bot, Co-op vs Bots, Family Tour, Practice.
Winnings buy outfits and basketballs in The Closet.

## Versions

The number in front of the game's name is the version. Every version is a git tag, so an old one is never lost.

    git tag -n                               # list all versions
    npm run build:tag -- v1.0.0              # rebuild that version into releases/, without touching your files
    npm run release -- 1.2.0 "What is new"   # check, build and tag a new version

What changed in each one is in [CHANGELOG.md](CHANGELOG.md).

## Change it

    npm run dev        # http://localhost:5173
    npm test           # rules, bots, animation, input, audio, menus (about 3 minutes on a slow laptop)
    npm run typecheck
    npm run build      # writes dist/index.html

| Read | For |
|---|---|
| [AGENTS.md](AGENTS.md) | Start here before changing anything, person or AI: the rules that keep results consistent |
| [docs/GAME-DESIGN.md](docs/GAME-DESIGN.md) | What the game is, its rules, its look and what "good" means |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the parts fit together |
| [docs/CHARACTERS.md](docs/CHARACTERS.md) | How to change or add a player, outfit or move |
| [docs/TESTING.md](docs/TESTING.md) | Tests, visual checks, performance and the release checklist |
| [THIRD_PARTY.md](THIRD_PARTY.md) | Libraries and fonts inside the game |
