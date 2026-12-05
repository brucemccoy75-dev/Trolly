# Acceleration Brothers

A mobile-first, NES-styled auto-running platformer. Chase never stops running; you have two
buttons: **STOP** and **JUMP**. Stopping burns the Stop Timer. Reach the castle.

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

## Tests

```sh
python3 -m http.server 8765 &
node tests/smoke.js   # needs playwright installed
```

## Layout

```
index.html                 page + touch zones
css/style.css              scaling, touch pills, rotate prompt
src/main.js                boot, scenes (title / play / clear / game over), loop
src/engine/                gfx (sprites, font), input, audio (chiptune synth)
src/art/                   pixel art data (sprites) and procedural tiles/backgrounds
src/game/constants.js      every gameplay tunable
src/game/world.js          simulation: tiles, Chase, enemies, items, camera, render
src/game/hud.js            HUD and banners
src/game/levels/           level data (ASCII segments)
tests/smoke.js             headless Playwright checks
```
