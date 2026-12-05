# Acceleration Brothers — Design Plan

Status: **draft, pre-implementation**. Nothing below is built yet. Open questions are at the end.

## 1. Pitch

A mobile-first, NES-styled side-scrolling platformer heavily inspired by Super Mario Bros.
The hero, **Chase**, never stops running. The player has exactly two inputs: **STOP** and **JUMP**.
Levels follow the classic 1-1 / 1-2 formula (pits, platforms, blocks, enemies, power-ups, coins,
castle at the end), but the constant forward motion turns every level into a rhythm of
"when do I jump, and when can I afford to stop".

The twist that makes it a game: **stopping costs time**. Each level has a small Stop Timer
(about 10 s). It only ticks down while STOP is held. When it hits zero, Chase dies.

All art, names, music and level layouts are original. We borrow the *feel* and *formula*, not
Nintendo's assets.

## 2. Core loop

1. Chase auto-runs right at the level's scroll speed.
2. Player taps JUMP to clear pits, reach platforms, stomp enemies, hit blocks.
3. Player holds STOP to wait out a hazard, line up a jump, or let an enemy pass — spending Stop Timer.
4. Collect coins and power-ups; find hidden blocks (extra lives, power-ups).
5. Reach the castle → level clear → next level, Stop Timer refilled.
6. 3 lives. Lose them all → game over → back to title (progress saved to the last cleared world/level).

## 3. Rules (as specified so far)

| Rule | Detail |
|---|---|
| Movement | Chase always runs forward; never walks backward. Speed set by the level (and by in-level speed zones). |
| STOP | While held, Chase halts (and so does the camera). Enemies, projectiles and timers keep going. |
| JUMP | Jump. Variable height by hold duration (SMB-style) — *to confirm*. |
| Stop Timer | Starts ~10 s per level. Ticks only while STOP is held. 0 → death. |
| Lives | 3 to start. 1-ups from hidden blocks. |
| Hits | Small Chase: one hit = death. Grown Chase: one hit = shrink back to small (with brief i-frames). |
| Pits | Falling off the bottom kills regardless of size/power. |
| Power-ups | **Grow** (take an extra hit), **Fire** (auto-shoots forward on a cadence), **Invulnerability** (short, kills enemies on contact). |
| Enemies | Walkers (toward player), Jumpers, Shooters (various projectile patterns). Killed by stomp, fireball, or invulnerable contact. |
| Coins | Collected along the map. Score + (probably) 100 coins = 1-up. |
| Level end | Reach the castle. |
| Speed | Later levels scroll faster; speed zones inside a level can speed up / slow down. Engine must handle a wide range cleanly. |

## 4. Technical approach

**Vanilla JavaScript + Canvas 2D, ES modules, no build step.** Matches the current repo scaffold
and the GitHub Pages deploy (static files only). A framework (Phaser) would add download weight on
mobile and hide the physics we want to tune by hand. A platformer of this scope is well within
reach of hand-rolled code.

### Rendering
- Fixed internal resolution (NES-style; exact size is an open question), rendered to an offscreen
  canvas, then scaled to the device with integer scaling where possible and `image-rendering: pixelated`.
- NES-ish palette, 16×16 tiles, 16×16 / 16×32 sprites. Sprite sheets as PNG (original art).
- Tilemap drawn per visible column only; parallax background layer.

### Simulation
- Fixed-timestep update (60 Hz) with render interpolation, so physics are identical on every
  device regardless of frame rate. Already how the scaffold loop works.
- Positions in sub-pixel units, speeds in pixels/frame (NES convention) — easy to tune and port
  known-good feel values.
- Tile-based collision (AABB vs. tile grid) with separate horizontal/vertical passes.
- Auto-run: Chase's x-velocity is set by the level's current speed zone each frame unless STOP is held.
- Camera follows Chase with a forward look-ahead that grows with speed (faster = see further ahead).

### Content format
- Levels as JSON: tile layers (ASCII rows for easy hand-editing), entity spawn list, speed zones,
  hidden blocks, start/end markers.
- Level "formula" documented so levels can be authored quickly (and possibly generated/validated later).
- A **headless level validator**: run the simulation with a scripted "perfect" player to prove every
  level is completable and every pit is jumpable at its speed zone. Prevents impossible levels when
  speeds change.

### Input
- Two large touch buttons: STOP (bottom-left) and JUMP (bottom-right), with generous hit areas and
  multi-touch so both can be held at once. Optional haptics on mobile.
- Keyboard for desktop testing: Shift/Left/A = STOP, Space/Up/W = JUMP. Gamepad later.

### Audio
- Chiptune SFX and music synthesised with the Web Audio API (square/triangle/noise channels, like the
  NES APU). No audio asset files to license or download. Unlocked on first tap (mobile autoplay rules).

### Persistence
- `localStorage`: furthest level reached, high score, settings (sound, button side swap).

### Project layout (planned)
```
index.html
css/style.css
src/
  main.js          boot, scene switching
  engine/          loop, input, camera, renderer, audio, assets
  world/           tilemap, collision, entities, player, enemies, powerups, projectiles
  levels/          level JSON + loader + validator
  ui/              HUD, title, pause, game over, touch buttons
assets/            sprite sheets, tile sheets (original PNG art)
tests/             Playwright smoke tests, level validation
```

## 5. Build plan (phases)

| Phase | Scope | Done when |
|---|---|---|
| 0 | Design doc, answer open questions, lock controls/resolution | This doc approved |
| 1 | Engine core: internal-res renderer, tilemap, collision, Chase auto-run / STOP / JUMP physics, camera, test level | Chase runs, stops and jumps through a hand-made test level on phone and desktop |
| 2 | Hazards: pits, 3 enemy types, stomp kill, death, lives, Stop Timer, HUD | A full "1-1" is playable start to castle with lose conditions |
| 3 | Pickups: coins, ?-blocks, hidden blocks, Grow / Fire / Invulnerability, 1-ups | All power-up interactions and downgrades work |
| 4 | Flow: title, level clear (castle), game over, progression, speed zones, save | Can play through a multi-level world end to end |
| 5 | Content: World 1 levels, original art, chiptune audio | World 1 complete and tuned |
| 6 | Polish: mobile performance, button layout options, haptics, level validator, Playwright tests, Pages deploy | Ships on GitHub Pages |

## 6. Open questions

See the conversation. Decisions get recorded here as they are made.
