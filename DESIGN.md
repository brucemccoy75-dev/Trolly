# Super Claude Brothers — Design Plan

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
| STOP | While held, Chase halts and the camera stops with him. Pressing STOP mid-air does not freeze him: the current jump completes and he falls on the same trajectory, then stays put on landing. Enemies, projectiles and timers keep going. |
| JUMP | One jump, no double jump. Arc is shaped by current run speed (faster run = longer, flatter arc). Can jump while stopped (vertical hop). |
| Stop Timer | 10 s per life (refills on death). Ticks only while STOP is held. 0 → death. Refill pickups: maybe later. |
| Lives | 3 to start. 1-ups from hidden blocks. |
| Hits | Small Chase: one hit = death. Grown or Fire Chase: one hit = back to Small (with brief i-frames). |
| Pits | Falling off the bottom kills regardless of size/power. |
| Power-ups | **Grow** (take an extra hit), **Fire** (auto-shoots forward every 1.0 s; interval is a single tunable constant and may later vary with other factors), **Invulnerability** (short, kills enemies on contact). |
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
- **Landscape only.** Widescreen NES-palette look at a fixed internal resolution of about 320×180
  (16:9, 20×11.25 tiles), rendered to an offscreen canvas, then scaled to the device with integer
  scaling where possible and `image-rendering: pixelated`. Portrait shows a "rotate your phone" screen.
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
| 4 | Flow: title, level clear (castle), game over, progression, speed zones, save | Can play through a multi-level world end to end (done: 1-1 to 1-3 chain) |
| 5 | Content: World 1 levels, original art, chiptune audio | World 1 complete and tuned |
| 6 | Polish: mobile performance, button layout options, haptics, level validator, Playwright tests, Pages deploy | Ships on GitHub Pages |

## 6. Decisions log

- 2026-12-05: Landscape only, widescreen internal resolution.
- 2026-12-05: STOP mid-air lets the jump finish on its trajectory; camera stops with Chase.
- 2026-12-05: Stop Timer is 10 s per life. Refill pickups deferred.
- 2026-12-05: Single jump, no double jump, arc shaped by run speed, allowed while stopped.
- 2026-12-05: Fireball every 1.0 s (tunable constant). Any hit while powered reverts to Small.
- 2026-12-05: Version 1 scope is level 1-1 only.
- 2026-12-05: Feel target: tense, but not Flappy Bird tense. Speeds tuned by playtesting.
- 2026-12-05: Scoring: classic points + coins, 100 coins = 1-up, local high score.
- 2026-12-05: Repo to be renamed to acceleration-brothers (owner does it in GitHub settings).
- 2026-12-05: Art: original hand-drawn pixel art for now. Sprite Fusion (paid credits) assessed as an optional polish route.
- 2026-12-05: Rule: any obstacle must be clearable from a standstill, because Chase cannot build momentum when pressed against a wall. Standing jump raised to clear 3 tiles (JUMP_VY_BASE 5.0).
- 2026-12-05: Jump feel: variable height by hold length with a jump cut on early release (tap about 1.2 tiles, full hold about 3.3 standing / 3.9 running), lighter fall gravity, lower terminal speed, slight apex hang.
- 2026-12-05: Level rule: floating blocks sit on row 6 (block top 3 tiles above Chase's feet, 2-tile gap beneath so big Chase fits under). Fire bud pops out and walks like the mushroom so an auto-runner can catch it. Bushes are not drawn over pits.
- 2026-12-05: Level rule: no wall facing Chase taller than 3 tiles, ever. Gaps between structures are pits (death), never valleys (dead ends).
- 2026-12-05: Speed zones are announced: a FAST/SLOW signpost at the boundary, a SPEED UP! / SLOW DOWN banner, a sound cue, and flashing HUD chevrons. Slow-downs ease in rather than snap.
- 2026-12-05: Art pipeline: owner generates tiles (any size, JPEG ok); Claude recovers the native pixel grid, cuts 16x16 tiles, snaps them to a shared palette and ships them as a PNG strip under assets/tiles/. Image tiles override the procedural ones at boot; procedural stays as the fallback.
- 2026-12-05: Level 1-1 runs at one speed. The mid-level speed-up was too jarring; the zone system stays for later levels.
- 2026-12-05: Dev aid: on-screen position stamp (segment, column, x, y) shown during play; D toggles it.
- 2026-12-05: Jump envelope measured headlessly (tests/jump_envelope.js) at run speed 1.5: full hold 4 tiles high and about 4.7 tiles far at the same height; standing jump 3.4 high and 3.3 far. Design limits derived from it: gaps at most 3 tiles, steps up at most 2 tiles, and a 1-tile gap when climbing 3 or 4. tests/level_check.js enforces these on every level from the ASCII data.
- 2026-12-05: World 1 is three levels, chained: clearing one starts the next with score, coins and lives carried over; clearing 1-3 returns to the title. Levels share a format module (legend, joiner) and are listed in play order in levels/index.js.
- 2026-12-05: Level 1-2 is the castle: black sky with dim stone pillars far behind, castle-brick floor and ceiling, lava drawn in every pit (same death as a pit), and a 32x48 gate as the exit. Enemies lean on hoppers, lobbers and turrets.
- 2026-12-05: Moving platforms: marks `v` (elevator) and `h` (slider) in the level grid. Each is 3 tiles wide and 8 px tall and runs a triangle wave 2 tiles out and back at 0.5 px per frame, so the whole level breathes on one clock. Chase lands on one only when coming down onto its top edge, is carried with it while standing, and can jump off. He passes through from below. Stopping on an elevator to wait for it is the intended use of STOP in 1-2.
- 2026-12-05: Level 1-3 is the treetops: grass-topped islands and pillars of varying height with 2- and 3-tile gaps, wooden ledges to climb, one slider across a 7-tile gap, one elevator up to a turret island, blobs on the wider pillars, the castle at the end.
- 2026-12-05: Touch pills removed: the two screen halves are the controls, and the title screen says so in large text on each side. Keyboard users see the key names instead.
- 2026-12-05: Turrets and lobbers never aim. A turret fires straight left along its own row every 2 s, a lobber tosses one fixed arc (about 4 tiles left) every 2.5 s, both on the level clock and only while on screen, so every shooter has one readable pattern.
- 2026-12-05: Pit-lip ground tiles are only used when nothing solid stands on them; stair blocks over a pit edge get a square ground tile beneath.

## 7. Open questions

- Asset sheet: format, tile size, palette, which sprites it covers (Chase small/grown/fire, enemies, tiles, blocks, castle, UI).

### Continue from the level you died on
Game over no longer throws the run away. A tap (Space) on the game over screen restarts the level the
run ended on with a fresh set of lives; score and coins carry on, so the high score is still earned
honestly over one run. Holding STOP (Shift) for a second returns to the title. The level is also
remembered in localStorage (`ab.level`), so the title offers "HOLD LEFT: CONTINUE 1-2" after a lost
game; a plain tap is always a new game from 1-1, and finishing 1-3 clears the saved level.

### Shooters slowed again
Even on a fixed pattern the cannon rhythm was too tight to read while stopping and jumping. Turrets now
fire every 3 s (was 2) at 1.4 px/frame (was 1.7); lobbers every 3.5 s (was 2.5). The patterns are
unchanged otherwise, so a shot is still something you can wait out with STOP.

### Power-up art
The four power-ups (grow mushroom, fire flower, star, 1-up) are image art from the same pipeline as the
enemies: native-pitch grid sampling, then a majority downscale with dark pixels (eyes) kept. They share one
sheet of 16x22 frames drawn bottom-aligned over the 16 px item box; only the flower uses the extra height,
so its face stays readable. While a power-up rises out of a block, only the part above the block's top is
drawn. The procedural sprites remain as the fallback if the sheet is missing.

### Shooters are safe to touch
Turrets and lobbers sit on walls and ledges, so climbing past one meant brushing it, and brushing it was
a hit. Like the original's cannons they no longer hurt on contact: only their shots do. A stomp still kills
them, which keeps the "bump the block under it" trick from 1-1 meaningful.

### 1-2 power-ups
The castle had no power-up blocks, so every mistake was a life. Three `M` blocks now sit on the block row:
over the opening hopper, on the far bank of the long lava pool, and over the wide island before the second
lobber. Grown Chase gets the fire flower there, which also makes the shooters killable from range.

### 1-4: the dragon's keep
The last level of world 1 is a second castle in two halves.

**The approach.** Every 5 seconds a stray flame flies in from the right edge at a random height and crosses
the screen through walls and floors. It is dodged with a jump or a STOP, never hidden from, which keeps the
approach honest about the Stop Timer. The level gives 14 seconds of STOP instead of 10 because the lifts
below also spend it.

**Boss rooms.** Three rooms in a row, each three stacked tunnels two tiles tall (floors on rows 3, 6 and 9),
joined by a lift shaft at the room's start and another in its middle. A dragon sits at the right end of one
tunnel, drawn at random each attempt, and breathes fire down it; the only way past is to be in a different
tunnel. Touching it hurts and nothing kills it, so passing it is the win (1000 points).

**Reading the room.** Every lift is a decision, and the fire is the tell: a dragon breathes from two screens
out, slowly (one flame every 2 to 2.5 seconds at 1.3 to 1.7 px per frame), so its tunnel is streaming with
fire before Chase reaches the start lift. A quarter of the way into the room, well before the middle shaft,
dragon 2 moves to a random tunnel and dragon 3 to Chase's; both roar and breathe at once, so the new tunnel is
burning in view by the time Chase reaches the middle lift, which is where he answers it. A passed dragon stops
breathing so its leftover fire cannot be mistaken for the next room's. There is always a safe choice: from any
tunnel the lift reaches every other one, and the flames are slow enough that small Chase can hop one in a pinch.
(An earlier off-screen marker, a flame pinned to the right edge at the dragon's tunnel height, read as a
fireball stuck on the frame and is gone; the fire stream and the roar are the tells.)

**Lifts.** A lift rests on its floor with a blinking arrow over it. Running across it costs nothing (that is
how you take the bottom tunnel: it waits almost a second after being boarded, longer than a running Chase of
either size needs to cross). Holding STOP on it sends it up at once, one stop (three rows) at a time; it pauses
a second at each floor, where running Chase walks off into that tunnel and a held STOP rides straight on
without waiting (sitting at an opening with fire in that tunnel is how you get hit). STOP costs no
timer while the car is moving, only during a pause, so a tunnel choice costs about 0, 0.2 or 1.2 seconds. Once
nobody is on it, it returns to its floor. Chase who arrives at a shaft from an upper tunnel drops down it onto
the lift or the floor, so going down is always free. The first version had faster cars that rose the moment
they were boarded; in a two-tile tunnel grown Chase is wedged against the next floor after 2 px of rise and
small Chase cannot jump the shaft, so that design left no way into the bottom tunnel.

**Hall length.** Rooms are 44 columns (first cut: 24). The dragon breathes from two screens out, so its fire
is streaming down the tunnel long before the room, each room entry gets a roar, and a few coins line each
tunnel. The off-screen dragon marker at the right edge names its tunnel.

**Dragon art** arrived as a generated sprite sheet (red, two frames: mouth closed and open, flame baked in).
The pipeline keys the magenta, cuts the baked flame off the open frame (the game breathes its own), and
resamples each frame to 28x32 with feature-preserving bins: a bin goes white if a fifth of it is white (eye,
teeth), black if two fifths is outline, else the majority colour. 32 px tall is the most a two-tile tunnel
allows, so the horns touch the ceiling. The green and purple rooms are palette swaps of the red frame baked
into `assets/sprites/dragon.png` (one row per variant, in PAL_DRAGON order). The procedural dragon stays as
the fallback when the image fails to load.

### Level select screen
The title now leads to a level select screen (one panel per level, tappable, with a keyboard cursor and
number keys). It replaces the title's hold-to-continue and the small dev buttons, which were too easy to
miss on a phone, and it is the home of the tutorial later.

**Parked (Dec 2026):** players should meet the levels in order while they are being tuned, so the screen is
off behind the `LEVEL_SELECT` flag and the title starts 1-1. Number keys still pick a level with debug on,
and the game-over Continue still returns to the level that ended the run.

### Enemies never sit before a death gap
A stomp bounces Chase forward about 2.5 tiles with no second jump available, so an enemy placed just before
a pit turned a clean kill into a death (the turret on the 1-3 tree island, walkers on narrow pillars). The
level checker (`tests/level_check.js`) now fails any enemy mark with a bottomless gap within 4 columns to its
right, and every level was adjusted to pass: enemies moved to the left ends of their islands or onto wider
ones.

### Power state carries over
Chase starts the next level as he finished the last one (grown and/or with fire). A death still restarts
small, and a new game or a continue after game over starts small too.

### Star power you cannot miss
Image art has no palette swap, so star power only showed as a faint flicker. Now Chase cycles through solid
rainbow tints, trails sparkles, and a "STAR POWER!" banner sits under the HUD; the last two seconds switch to
"STAR FADING" with a faster blink. 1-1 gained a row of five walkers past the star block so the power has
something to run through, and 1-3 gained three more power-up blocks.

### Castle seat and fireworks
The castle image's bottom rows are its ragged footing; it is drawn 3 px into the ground so it sits on the grass.
Entering it sets off fireworks over the towers during the clear fanfare.

### High score table
A top-10 table with names, shown on the game over and world-complete screens, with a name box for a run
that makes it. The site is static (GitHub Pages cannot write a file), so the table lives in the browser's
storage as plain text lines, `NAME SCORE`: one list per device, shared by everyone who plays on it. A shared
list across devices would need a small service; it is left for later. The name box is an HTML form over the
canvas, because typing on a phone wants the real keyboard, and the game's own keys are ignored while it is open.

