# Super Claude Brothers

A mobile-first, NES-styled auto-running platformer. Chase never stops running; you have two
controls: **STOP** (hold the left half of the screen) and **JUMP** (tap the right half).
Stopping burns the Stop Timer. Reach the castle.

World 1 has three levels, played in order:

| Level | Theme | What's new |
|---|---|---|
| 1-1 | overworld | the basics: blocks, pipes, pits, the first enemies, the castle |
| 1-2 | castle | black sky, stone floor, lava in every pit, elevators and a sliding platform over the lava, a gate at the end |
| 1-3 | treetops | islands and ledges with gaps between them, two movers, more enemies on the high ground |
| 1-4 | castle | the dragon's keep: stray flames on the way in, then three boss rooms of stacked tunnels, lifts and a fire-breathing dragon to pass (see DESIGN.md) |

Plain HTML, CSS and JavaScript (ES modules, Canvas 2D). No build step. See `DESIGN.md` for the plan
and decisions.

## Run locally

```sh
python3 -m http.server 8080
# then open http://localhost:8080
```

## Controls

| Action | Touch | Keyboard |
|---|---|---|
| STOP (hold) | left half of the screen | Shift, A, Left, Down or J |
| JUMP | right half of the screen | Space, W, Up or K |

## Test page (GitHub Pages)

Deploys from `main` via `.github/workflows/pages.yml`. Once Pages is enabled
(Settings -> Pages -> Source: **GitHub Actions**) it is served at:

https://brucemccoy75-dev.github.io/acceleration-brothers/ (after the repo rename)

## Level select (parked)

The title starts 1-1 directly for now. A level select screen (one big panel per level, tappable, keyboard cursor, number keys) exists behind the `LEVEL_SELECT` flag in `src/main.js` and will grow into the tutorial screen. With debug on (press D) the number keys 1-4 still jump to a level from the title. Finishing a level carries Chase's power state (grown, fire) into the next one; a death restarts small.

## High scores

The game over screen (and the world-complete screen) shows a top-10 table. A run that makes the table opens a small name box (up to 8 characters) before the screen can be dismissed. The table is kept on the device in the browser's storage as plain text lines, `NAME SCORE`, under the key `ab.scores`; everyone playing on the same phone or computer shares it, and each device keeps its own.

## Continue

On the game over screen, tap (Space) to retry the level you died on with fresh lives, or hold STOP (Shift) for a second to return to the title. The title remembers the last level reached and offers `HOLD LEFT: CONTINUE` for it; a plain tap starts a new game.

## Tests

```sh
node tests/level_check.js       # static: every gap in every level is within the measured jump envelope
python3 -m http.server 8765 &
node tests/smoke.js             # headless play-through of the mechanics and all three levels (Playwright)
node tests/jump_envelope.js     # prints jump height/distance for tap, medium and full holds
```

## Levels

Levels are ASCII segments of 11 rows in `src/game/levels/`, joined left to right. The legend and the
design limits (how far and how high Chase can jump) are in `src/game/levels/format.js`. Movers are
single marks: `v` is a 3-wide elevator that rides 2 tiles up and down, `h` a 3-wide platform that
slides 2 tiles each way. In castle levels every pit is lava and `C` places the exit gate instead of
the castle. Add a level by creating a file and listing it in `src/game/levels/index.js`.

## Layout

```
index.html                 page + touch zones
css/style.css              scaling, touch zones, rotate prompt
src/main.js                boot, scenes (title / play / clear / game over), loop
src/engine/                gfx (sprites, font), input, audio (chiptune synth)
src/art/                   pixel art data (sprites) and procedural tiles/backgrounds
src/game/constants.js      every gameplay tunable
src/game/world.js          simulation: tiles, Chase, enemies, items, camera, render
src/game/hud.js            HUD and banners
src/game/levels/           level data (ASCII segments), format.js (legend, joiner), index.js (play order)
assets/                    image tiles and sprites (override the procedural art at boot)
tests/                     smoke.js (Playwright), level_check.js (reachability), jump_envelope.js
```
