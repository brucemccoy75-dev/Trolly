// The level simulation: tiles, Chase, enemies, items, projectiles, camera and rendering.
import * as K from './constants.js';
import { sprite, drawTextShadow } from '../engine/gfx.js';
import * as A from '../art/sprites.js';
import { tiles, art, castleSprite, gateSprite, elevatorSprite, lavaTile, hillSprite, cloudSprite, bushSprite, signSprite } from '../art/tiles.js';

const SOLID = new Set(['#', 'G', 'B', '?', 'M', 'S', 'x', '=', 'T', 'P', 'U']);
const ENEMY_CHARS = { w: 'blob', j: 'hopper', s: 'turret', z: 'lobber' };
// Moving platforms: 3 tiles wide, 8 px tall; the mark is the leftmost tile. They oscillate 2 tiles each way.
const MOVER_CHARS = { v: 'y', h: 'x' };
const MOVER_RANGE = 32, MOVER_SPEED = 0.5;
// Lifts: 3 tiles wide, rest on a floor and climb one stop (3 rows) at a time while Chase holds STOP on them.
const LIFT_STOP = 48, LIFT_STOPS = 3, LIFT_SPEED = 1, LIFT_RETURN_SPEED = 2, LIFT_DWELL = 60, LIFT_BOARD_FRAMES = 54; // running Chase overlaps the car for about 40 frames
// Dragon boss: 32x30, sits at the right end of a tunnel and breathes fire down it.
const DRAGON_W = 28, DRAGON_H = 30;
const tunnelFeetY = (t) => (3 + 3 * t) * K.TILE;       // tunnel 0 is the top one (floor row 3), 2 the bottom (row 9)
const tunnelOf = (feetY) => feetY <= 3 * K.TILE + 2 ? 0 : feetY <= 6 * K.TILE + 2 ? 1 : 2;

// A copy of a frame filled with one colour where it is opaque (cached per frame and colour).
const tintCache = new Map();
function tintedFrame(img, color) {
  const key = color;
  let byColor = tintCache.get(img);
  if (!byColor) { byColor = new Map(); tintCache.set(img, byColor); }
  let c = byColor.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.8; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    byColor.set(key, c);
  }
  return c;
}

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class World {
  constructor(level, game) {
    this.level = level;
    this.game = game;   // { audio, addScore, addCoin, addLife, onDeath, onClear }
    this.cols = level.rows[0].length;
    this.width = this.cols * K.TILE;
    this.theme = level.theme || 'overworld';
    this.reset();
  }

  reset() {
    const L = this.level;
    this.grid = L.rows.map(r => r.split(''));
    this.spawns = [];
    this.platforms = [];
    this.castleCol = -1;
    const dragonMarks = [];
    for (let r = 0; r < K.ROWS; r++) {
      for (let c = 0; c < this.cols; c++) {
        const ch = this.grid[r][c];
        if (ENEMY_CHARS[ch]) { this.spawns.push({ type: ENEMY_CHARS[ch], col: c, row: r, done: false }); this.grid[r][c] = '.'; }
        else if (MOVER_CHARS[ch]) {
          const x = c * K.TILE, y = r * K.TILE;
          this.platforms.push({ axis: MOVER_CHARS[ch], ox: x, oy: y, x, y, prevY: y, w: 48, h: 8, dx: 0, dy: 0, t: 0 });
          this.grid[r][c] = '.';
        }
        else if (ch === 'L') {
          const x = c * K.TILE, y = (r + 1) * K.TILE;
          this.platforms.push({ kind: 'lift', ox: x, oy: y, x, y, prevY: y, w: 48, h: 8, dx: 0, dy: 0, stop: 0, state: 'idle', timer: 0 });
          this.grid[r][c] = '.';
        }
        else if (ch === 'D') { dragonMarks.push({ c, r }); this.grid[r][c] = '.'; }
        else if (ch === 'C') { this.castleCol = c; this.grid[r][c] = '.'; }
      }
    }
    // Dragons: one per D mark, left to right, with the matching entry of the level's dragons option.
    // The two lifts before a dragon are its room's start and middle shafts.
    this.dragons = dragonMarks.map((m, i) => {
      const opt = (L.dragons || [])[i] || {};
      const x = m.c * K.TILE;
      // the tunnel is drawn fresh each attempt unless the level pins it
      const tunnel = opt.tunnel === 'random' ? Math.floor(Math.random() * 3) : tunnelOf((m.r + 1) * K.TILE);
      const lifts = this.platforms.filter((pl) => pl.kind === 'lift' && pl.x < x).sort((a, b) => a.x - b.x);
      const mid = lifts[lifts.length - 1], start = lifts[lifts.length - 2] || mid;
      const roomStartX = start ? start.x : x, midX = mid ? mid.x : x;
      return { x, y: tunnelFeetY(tunnel), w: DRAGON_W, h: DRAGON_H, tunnel, variant: i % A.PAL_DRAGON.length,
        mode: opt.mode || 'none', fireEvery: opt.fireEvery || 150, fireSpeed: opt.fireSpeed || 1.3,
        midX, roomStartX, switchX: roomStartX + (midX - roomStartX) / 2, switched: false, entered: false, passed: false, mouth: 0 };
    });
    this.ghostFire = L.ghostFire ? { every: L.ghostFire.every || 300, untilX: (L.ghostFire.untilCol || this.cols) * K.TILE } : null;
    this.castleX = this.castleCol * K.TILE;
    // The exit: the castle outdoors, a gate in castle levels. Chase finishes by walking into its door.
    const exit = this.exitSprite();
    // the castle image's bottom rows are its ragged footing: sink them 3 px into the ground so it sits, not floats
    this.castleY = 9 * K.TILE - exit.height + (this.theme === 'castle' || !art.castle ? 0 : 3);
    this.doorX = this.castleX + exit.width / 2;
    this.updatePlatforms();

    this.enemies = [];
    this.items = [];
    this.fireballs = [];
    this.shots = [];
    this.particles = [];
    this.pops = [];
    this.bumps = [];
    this.frame = 0;
    this.freeze = 0;
    this.clearing = 0;
    this.stopTimer = L.stopSeconds || K.STOP_TIMER_SECONDS;
    this.stopHeld = false;
    this.lastTick = Math.ceil(this.stopTimer);
    this.zoneIndex = 0;
    this.speedFlash = 0;

    const px = L.startCol * K.TILE + 2;
    this.player = {
      x: px, y: 8 * K.TILE, w: 12, h: 16, vx: 0, vy: 0, prevY: 8 * K.TILE,
      onGround: true, big: false, fire: false, star: 0, iframes: 0,
      jumpFrames: 0, jumpHolding: false, anim: 0, dead: false, deadTimer: 0, fireCooldown: 0, growAnim: 0, shrinkAnim: 0,
      hidden: false,
    };
    this.camX = 0;
  }

  // ---- helpers ----
  exitSprite() { return this.theme === 'castle' ? gateSprite() : (art.castle || castleSprite()); }

  // Movers run on a triangle wave: out 2 tiles, back, and 2 tiles the other way, at a steady speed.
  updatePlatforms() {
    const period = 4 * MOVER_RANGE / MOVER_SPEED;
    for (const pl of this.platforms) {
      if (pl.kind === 'lift') { this.updateLift(pl); continue; }
      pl.t = (pl.t + 1) % period;
      const phase = pl.t / period; // 0..1
      const tri = phase < 0.5 ? phase * 4 - 1 : 3 - phase * 4; // -1..1..-1
      const nx = pl.axis === 'x' ? pl.ox + Math.round(tri * MOVER_RANGE) : pl.ox;
      const ny = pl.axis === 'y' ? pl.oy + Math.round(tri * MOVER_RANGE) : pl.oy;
      pl.prevY = pl.y;
      pl.dx = nx - pl.x; pl.dy = ny - pl.y;
      pl.x = nx; pl.y = ny;
    }
  }

  // A lift waits on its floor. Running Chase crosses it into the bottom tunnel before it moves (it waits a moment
  // after being boarded); holding STOP on it sends it up at once. It pauses at each floor, where running Chase walks
  // off into that tunnel and a held STOP rides straight on without waiting. STOP costs no timer while the car is
  // moving. Once nobody is on it, it comes back down to its floor.
  updateLift(pl) {
    const rider = this.player && this.player.platform === pl;
    const stop = this.game.input && this.game.input.stop;
    pl.prevY = pl.y;
    const target = pl.oy - LIFT_STOP * pl.stop;
    switch (pl.state) {
      case 'idle':
        pl.timer = rider ? pl.timer + 1 : 0;
        if (rider && (stop || pl.timer >= LIFT_BOARD_FRAMES) && pl.stop < LIFT_STOPS - 1) { pl.state = 'up'; pl.stop++; pl.timer = 0; }
        else if (!rider && pl.stop > 0) { pl.state = 'return'; }
        break;
      case 'up':
        pl.y = Math.max(target, pl.y - LIFT_SPEED);
        if (pl.y === target) { pl.state = 'dwell'; pl.timer = 0; }
        break;
      case 'dwell':
        pl.timer++;
        // a held STOP does not wait out the pause: sitting at an opening with fire in that tunnel is how you get hit
        if (rider && stop && pl.stop < LIFT_STOPS - 1) { pl.state = 'up'; pl.stop++; pl.timer = 0; }
        else if (pl.timer >= LIFT_DWELL) {
          if (rider && pl.stop < LIFT_STOPS - 1) { pl.state = 'up'; pl.stop++; pl.timer = 0; }
          else if (rider) { pl.timer = 0; }
          else { pl.state = 'return'; }
        }
        break;
      case 'return':
        pl.y = Math.min(pl.oy, pl.y + LIFT_RETURN_SPEED);
        if (pl.y === pl.oy) { pl.state = 'idle'; pl.stop = 0; pl.timer = 0; }
        break;
    }
    pl.dx = 0; pl.dy = pl.y - pl.prevY;
  }

  // Chase lands on a mover when he comes down onto its top edge, and is carried while he stands on it.
  ridePlatforms() {
    const p = this.player;
    const was = p.platform;
    p.platform = null;
    if (p.vy < 0) return;
    for (const pl of this.platforms) {
      const overlapX = p.x + p.w > pl.x && p.x < pl.x + pl.w;
      if (!overlapX) continue;
      const bottom = p.y + p.h, prevBottom = p.prevY + p.h;
      const cameDown = prevBottom <= pl.prevY + 1 && bottom >= pl.y;
      if (cameDown || was === pl) {
        p.y = pl.y - p.h; p.vy = 0; p.onGround = true; p.platform = pl;
        p.x += pl.dx;
        return;
      }
    }
  }

  zoneIndexAt(x) {
    let i = 0;
    this.level.speedZones.forEach((z, n) => { if (z.col * K.TILE <= x) i = n; });
    return i;
  }
  speedAt(x) { return this.level.speedZones[this.zoneIndexAt(x)].speed; }
  tileAt(c, r) {
    if (c < 0) return '#';
    if (r < 0 || r >= K.ROWS || c >= this.cols) return '.';
    return this.grid[r][c];
  }
  isSolid(c, r, forPlayerHead = false) {
    const t = this.tileAt(c, r);
    return SOLID.has(t) || (forPlayerHead && t === 'H');
  }

  // Move an AABB entity through the tile grid. Returns { wall, head, ground }.
  moveAndCollide(e, isPlayer = false) {
    const res = { wall: 0, head: null, landed: false };
    const T = K.TILE;
    // horizontal
    e.x += e.vx;
    if (e.vx !== 0) {
      const top = Math.floor(e.y / T), bottom = Math.floor((e.y + e.h - 1) / T);
      if (e.vx > 0) {
        const c = Math.floor((e.x + e.w - 1) / T);
        for (let r = top; r <= bottom; r++) if (this.isSolid(c, r)) { e.x = c * T - e.w; e.vx = 0; res.wall = 1; break; }
      } else {
        const c = Math.floor(e.x / T);
        for (let r = top; r <= bottom; r++) if (this.isSolid(c, r)) { e.x = (c + 1) * T; e.vx = 0; res.wall = -1; break; }
      }
    }
    // vertical
    const wasOnGround = e.onGround;
    e.y += e.vy;
    e.onGround = false;
    const left = Math.floor(e.x / T), right = Math.floor((e.x + e.w - 1) / T);
    if (e.vy >= 0) {
      // Test the row the feet rest on (the pixel just below the hitbox), so a standing entity stays grounded.
      const r = Math.floor((e.y + e.h) / T);
      for (let c = left; c <= right; c++) if (this.isSolid(c, r)) { e.y = r * T - e.h; e.vy = 0; e.onGround = true; res.landed = !wasOnGround; break; }
    } else {
      const r = Math.floor(e.y / T);
      let best = null, bestD = 1e9;
      const cx = e.x + e.w / 2;
      for (let c = left; c <= right; c++) if (this.isSolid(c, r, isPlayer)) {
        const d = Math.abs(c * T + T / 2 - cx);
        if (d < bestD) { bestD = d; best = c; }
      }
      if (best !== null) { e.y = (r + 1) * T; e.vy = 0; res.head = { c: best, r }; }
    }
    return res;
  }

  // ---- update ----
  update(input) {
    this.frame++;
    this.game.audio.update();
    if (this.freeze > 0) { this.freeze--; return; }
    const p = this.player;
    if (p.dead) { this.updateDeath(); return; }
    if (this.clearing) { this.updateClearing(); return; }

    this.updatePlatforms();
    this.updatePlayer(input);
    this.checkSpeedZone();
    this.spawnEnemies();
    for (const e of this.enemies) this.updateEnemy(e);
    for (const it of this.items) this.updateItem(it);
    for (const f of this.fireballs) this.updateFireball(f);
    for (const s of this.shots) this.updateShot(s);
    this.updateGhostFire();
    for (const d of this.dragons) this.updateDragon(d);
    this.updateEffects();
    this.collisions();
    this.cleanup();
    this.updateCamera();

    if (p.x + p.w / 2 >= this.doorX - 6 && this.castleCol >= 0) this.startClear();
  }

  updatePlayer(input) {
    const p = this.player;
    const speed = this.speedAt(p.x);
    const stop = input.stop;
    this.stopHeld = stop;

    // Stop Timer only burns while STOP is held, and not while a lift is carrying Chase (the ride is the cost).
    const ridingLift = p.platform && p.platform.kind === 'lift' && (p.platform.state === 'up' || p.platform.state === 'return');
    if (stop && !ridingLift) {
      this.stopTimer -= 1 / 60;
      const whole = Math.ceil(this.stopTimer);
      if (whole < this.lastTick && whole <= 3 && whole > 0) this.game.audio.tick();
      this.lastTick = whole;
      if (this.stopTimer <= 0) { this.stopTimer = 0; this.kill('timeout'); return; }
    }

    // Horizontal: on the ground STOP halts instantly; otherwise accelerate to run speed.
    if (p.onGround) {
      if (stop) p.vx = 0;
      else if (p.vx < speed) p.vx = Math.min(speed, p.vx + K.RUN_ACCEL);
      else if (p.vx > speed) p.vx = Math.max(speed, p.vx - K.SLOW_DECEL); // zone slowed down: ease into it
    } else if (!stop) {
      p.vx = p.vx < speed ? Math.min(speed, p.vx + K.AIR_ACCEL) : Math.max(speed, p.vx - K.AIR_ACCEL);
    }
    // Flush against a wall: stand still instead of creeping into it and jittering.
    if (p.vx > 0) {
      const c = Math.floor((p.x + p.w) / K.TILE), top = Math.floor(p.y / K.TILE), bottom = Math.floor((p.y + p.h - 1) / K.TILE);
      for (let r = top; r <= bottom; r++) if (this.isSolid(c, r)) { p.vx = 0; break; }
    }
    if (p.vx > 0) p.anim += p.vx * 0.12; else p.anim = 0;

    // Jump
    if (input.consumeJumpPress() && p.onGround) {
      p.vy = -(K.JUMP_VY_BASE + K.JUMP_VY_PER_SPEED * p.vx);
      p.jumpFrames = 0;
      p.jumpHolding = true;
      p.onGround = false;
      this.game.audio.jump();
    }
    // Variable-height jump: light gravity while JUMP is held, a cut when released early, a little hang at the apex.
    let g;
    if (p.vy < 0) {
      if (p.jumpHolding && input.jump && p.jumpFrames < K.JUMP_HOLD_FRAMES) { g = K.GRAVITY_HOLD; p.jumpFrames++; }
      else {
        if (p.jumpHolding && p.jumpFrames < K.JUMP_HOLD_FRAMES) p.vy *= K.JUMP_CUT;
        p.jumpHolding = false;
        g = K.GRAVITY_RISE;
      }
    } else g = K.GRAVITY_FALL;
    if (Math.abs(p.vy) < K.APEX_SPEED && !p.onGround) g *= 0.5;
    p.vy += g;
    if (p.vy > K.MAX_FALL) p.vy = K.MAX_FALL;

    p.prevY = p.y;
    const res = this.moveAndCollide(p, true);
    if (res.head) this.hitBlock(res.head.c, res.head.r);
    this.ridePlatforms();

    // Fell into a pit
    if (p.y > K.VIEW_H + 8) { this.kill('pit'); return; }

    // Timers
    if (p.iframes > 0) p.iframes--;
    if (p.star > 0) p.star--;

    // Fire power auto-shoots forward.
    if (p.fire) {
      if (p.fireCooldown > 0) p.fireCooldown--;
      if (p.fireCooldown === 0 && this.fireballs.length < K.FIREBALL_MAX) {
        this.fireballs.push({ x: p.x + p.w, y: p.y + (p.big ? 12 : 4), w: 8, h: 8, vx: K.FIREBALL_SPEED + speed, vy: 1, alive: true });
        p.fireCooldown = K.FIRE_INTERVAL_FRAMES;
        this.game.audio.fireball();
      }
    }

    // Coins lying in the level
    const T = K.TILE;
    for (let r = Math.floor(p.y / T); r <= Math.floor((p.y + p.h - 1) / T); r++) {
      for (let c = Math.floor(p.x / T); c <= Math.floor((p.x + p.w - 1) / T); c++) {
        if (this.tileAt(c, r) === 'o') {
          this.grid[r][c] = '.';
          this.collectCoin(c * T + 4, r * T);
        }
      }
    }
  }

  checkSpeedZone() {
    const p = this.player;
    const zi = this.zoneIndexAt(p.x + p.w / 2);
    if (zi === this.zoneIndex) return;
    const faster = this.level.speedZones[zi].speed > this.level.speedZones[this.zoneIndex].speed;
    this.zoneIndex = zi;
    this.speedFlash = 90;
    this.pops.push({ x: p.x - 8, y: p.y - 14, text: faster ? 'SPEED UP!' : 'SLOW DOWN', t: 80, color: faster ? '#f8d800' : '#80d8ff' });
    if (faster) this.game.audio.speedUp(); else this.game.audio.speedDown();
  }

  collectCoin(x, y) {
    this.game.addCoin();
    this.game.addScore(K.SCORE.coin);
    this.game.audio.coin();
    this.pops.push({ x, y, text: String(K.SCORE.coin), t: 40 });
  }

  hitBlock(c, r) {
    const t = this.grid[r][c];
    const T = K.TILE, x = c * T, y = r * T;
    const p = this.player;
    const au = this.game.audio;
    // A coin resting on a bumped block is knocked up and collected, as if Chase had run through it.
    if ('?MSHB'.includes(t) && r > 0 && this.grid[r - 1][c] === 'o') {
      this.grid[r - 1][c] = '.';
      this.items.push({ kind: 'coinpop', x: x + 4, y: y - 24, vy: -4.5, t: 0, w: 8, h: 8, alive: true });
      this.collectCoin(x + 4, y - 16);
    }
    switch (t) {
      case '?':
        this.grid[r][c] = 'U';
        this.bumps.push({ c, r, t: 10 });
        this.items.push({ kind: 'coinpop', x: x + 4, y: y - 8, vy: -4.5, t: 0, w: 8, h: 8, alive: true });
        au.coin();
        this.game.addCoin();
        this.game.addScore(K.SCORE.coin);
        break;
      case 'M':
        this.grid[r][c] = 'U';
        this.bumps.push({ c, r, t: 10 });
        this.items.push({ kind: p.big ? 'bud' : 'sprout', x, y, w: 16, h: 16, vx: 0, vy: 0, rise: 16, onGround: false, alive: true });
        au.powerupAppear();
        break;
      case 'S':
        this.grid[r][c] = 'U';
        this.bumps.push({ c, r, t: 10 });
        this.items.push({ kind: 'star', x, y, w: 16, h: 16, vx: 0, vy: 0, rise: 16, onGround: false, alive: true });
        au.powerupAppear();
        break;
      case 'H':
        this.grid[r][c] = 'U';
        this.bumps.push({ c, r, t: 10 });
        this.items.push({ kind: 'oneup', x, y, w: 16, h: 16, vx: 0, vy: 0, rise: 16, onGround: false, alive: true });
        au.powerupAppear();
        break;
      case 'B':
        if (p.big) {
          this.grid[r][c] = '.';
          au.brick();
          this.game.addScore(K.SCORE.brick);
          for (const [dx, dy, vx, vy] of [[0, 0, -1, -4], [8, 0, 1, -4], [0, 8, -1, -2], [8, 8, 1, -2]]) {
            this.particles.push({ x: x + dx, y: y + dy, vx, vy, t: 60, kind: 'brick' });
          }
        } else { this.bumps.push({ c, r, t: 10 }); au.bump(); }
        break;
      default:
        au.bump();
    }
    // Enemies standing on a bumped block get knocked out.
    for (const e of this.enemies) {
      if (e.alive && !e.flat && e.onGround && Math.abs((e.y + e.h) - y) < 2 && e.x + e.w > x && e.x < x + T) this.knockEnemy(e);
    }
  }

  spawnEnemies() {
    const edge = this.camX + K.VIEW_W + 24;
    for (const s of this.spawns) {
      if (s.done || s.col * K.TILE > edge) continue;
      s.done = true;
      const e = { type: s.type, x: s.col * K.TILE, y: s.row * K.TILE, w: 16, h: 16, vx: 0, vy: 0, onGround: false, alive: true, flat: 0, knocked: false, timer: 0, dir: -1 };
      if (s.type === 'blob') { e.vx = -0.5; e.w = 14; e.x += 1; }
      if (s.type === 'hopper') { e.timer = 40; e.w = 14; e.x += 1; }
      if (s.type === 'turret' || s.type === 'lobber') { e.timer = 60; e.y += 2; e.h = 14; e.w = 14; e.x += 1; }
      this.enemies.push(e);
    }
  }

  updateEnemy(e) {
    if (!e.alive) return;
    if (e.flat) { e.flat--; if (e.flat <= 0) e.alive = false; return; }
    if (e.knocked) { e.vy += K.GRAVITY; e.y += e.vy; e.x += e.vx; if (e.y > K.VIEW_H + 32) e.alive = false; return; }
    const p = this.player;
    switch (e.type) {
      case 'blob': {
        e.vy = Math.min(K.MAX_FALL, e.vy + K.GRAVITY);
        const res = this.moveAndCollide(e);
        if (res.wall) { e.dir = -res.wall; e.vx = 0.5 * e.dir; }
        else if (e.vx === 0) e.vx = 0.5 * e.dir;
        break;
      }
      case 'hopper': {
        e.vy = Math.min(K.MAX_FALL, e.vy + K.GRAVITY);
        if (e.onGround) {
          e.vx = 0;
          if (--e.timer <= 0) {
            e.dir = p.x < e.x ? -1 : 1;
            e.vy = -3.6; e.vx = 0.9 * e.dir; e.timer = 45 + Math.floor(Math.random() * 20);
          }
        }
        const res = this.moveAndCollide(e);
        if (res.wall) e.vx = 0;
        break;
      }
      case 'turret':
      case 'lobber': {
        e.vy = Math.min(K.MAX_FALL, e.vy + K.GRAVITY);
        this.moveAndCollide(e);
        // Fixed patterns on the level clock, never aimed: a turret fires straight left along its own row every
        // 3 seconds; a lobber tosses the same arc (about 4 tiles to the left) every 3.5 seconds. Only while on screen.
        const onScreen = e.x + e.w > this.camX && e.x < this.camX + K.VIEW_W;
        if (onScreen && e.onGround) {
          if (e.type === 'turret' && this.frame % 180 === 0) {
            this.shots.push({ kind: 'shot', x: e.x - 6, y: e.y + 3, w: 8, h: 8, vx: -1.4, vy: 0, alive: true });
            this.game.audio.fireball();
          } else if (e.type === 'lobber' && this.frame % 210 === 0) {
            this.shots.push({ kind: 'lob', x: e.x + 4, y: e.y - 4, w: 8, h: 8, vx: -1.3, vy: -3.4, alive: true });
            this.game.audio.fireball();
          }
        }
        break;
      }
    }
    if (e.y > K.VIEW_H + 32) e.alive = false;
    if (e.x + e.w < this.camX - 64) e.alive = false;
  }

  updateItem(it) {
    if (!it.alive) return;
    if (it.kind === 'coinpop') {
      it.t++;
      it.vy += 0.3; it.y += it.vy;
      if (it.t > 30) { it.alive = false; this.pops.push({ x: it.x, y: it.y, text: String(K.SCORE.coin), t: 40 }); }
      return;
    }
    if (it.rise > 0) { it.rise--; it.y -= 1; return; }
    it.vy = Math.min(K.MAX_FALL, it.vy + 0.3);
    if (it.kind === 'star') {
      if (it.vx === 0) it.vx = 1.2;
      const res = this.moveAndCollide(it);
      if (res.wall) it.vx = -it.vx;
      if (it.onGround) it.vy = -3.6;
    } else {
      if (it.vx === 0) it.vx = 0.7;
      const res = this.moveAndCollide(it);
      if (res.wall) it.vx = -it.vx;
    }
    if (it.y > K.VIEW_H + 32 || it.x + it.w < this.camX - 32) it.alive = false;
  }

  updateFireball(f) {
    if (!f.alive) return;
    f.vy = Math.min(K.MAX_FALL, f.vy + 0.32);
    const res = this.moveAndCollide(f);
    if (res.wall) { f.alive = false; this.puff(f.x, f.y); }
    if (f.onGround) f.vy = -2.4;
    if (res.head) f.vy = 1;
    if (f.x > this.camX + K.VIEW_W + 16 || f.y > K.VIEW_H) f.alive = false;
  }

  // Random flames on the way in: every so often one flies right to left at any height, through everything.
  updateGhostFire() {
    const g = this.ghostFire;
    if (!g || this.camX >= g.untilX || this.frame % g.every !== 0) return;
    const row = 1 + Math.floor(Math.random() * 8);
    this.shots.push({ kind: 'ghost', x: this.camX + K.VIEW_W + 4, y: row * K.TILE + 4, w: 12, h: 8, vx: -2.2, vy: 0, alive: true });
    this.game.audio.fireball();
  }

  // The dragon breathes fire down its tunnel from two screens out until it is passed, so the fire in a tunnel is
  // the tell before every lift. A quarter of the way into the room (well before the middle shaft) a 'random'
  // dragon moves to any tunnel and a 'hunt' dragon to Chase's, roaring and breathing at once: that tunnel is
  // burning in view by the time Chase reaches the middle lift, which is where he answers it. Passing it scores.
  breathe(d) {
    this.shots.push({ kind: 'dfire', x: d.x - 12, y: d.y - 14, w: 12, h: 8, vx: -d.fireSpeed, vy: 0, alive: true });
    d.mouth = 20;
    this.game.audio.fireball();
  }
  updateDragon(d) {
    const p = this.player;
    if (d.mouth > 0) d.mouth--;
    const near = p.x > d.roomStartX - 2 * K.VIEW_W && !d.passed;
    if (!d.entered && p.x > d.roomStartX) { d.entered = true; this.game.audio.roar(); d.mouth = 30; }
    if (near && this.frame % d.fireEvery === 0) this.breathe(d);
    if (!d.switched && d.mode !== 'none' && p.x + p.w > d.switchX) {
      d.switched = true;
      let t = d.tunnel;
      if (d.mode === 'hunt') t = tunnelOf(p.y + p.h);
      else t = Math.floor(Math.random() * 3);
      if (t !== d.tunnel) {
        this.puff(d.x + 8, d.y - 24); this.puff(d.x + 8, d.y - 8);
        d.tunnel = t; d.y = tunnelFeetY(t);
        this.puff(d.x + 8, d.y - 24); this.puff(d.x + 8, d.y - 8);
      }
      d.mouth = 30;
      this.game.audio.roar();
      this.breathe(d);
    }
    if (!d.passed && p.x > d.x + d.w) {
      d.passed = true;
      this.game.addScore(K.SCORE.boss);
      this.pops.push({ x: d.x - 16, y: d.y - 40, text: 'PASSED ' + K.SCORE.boss, t: 60, color: '#fce8a0' });
    }
  }

  updateShot(s) {
    if (!s.alive) return;
    if (s.kind === 'lob' || s.kind === 'dfire') {
      if (s.kind === 'lob') s.vy += 0.13;
      s.x += s.vx; s.y += s.vy;
      const c = Math.floor((s.x + 4) / K.TILE), r = Math.floor((s.y + 4) / K.TILE);
      if (this.isSolid(c, r)) { s.alive = false; this.puff(s.x, s.y); }
    } else {
      s.x += s.vx; s.y += s.vy;
    }
    // flames flying in from the right are born off screen; everything else dies once it leaves the view
    const offRight = s.kind === 'dfire' || s.kind === 'ghost' ? s.x > this.camX + 4 * K.VIEW_W : s.x > this.camX + K.VIEW_W + 32;
    if (s.x + s.w < this.camX - 16 || offRight || s.y > K.VIEW_H + 16 || s.y < -32) s.alive = false;
  }

  puff(x, y) { this.particles.push({ x, y, vx: 0, vy: 0, t: 12, kind: 'puff' }); }

  updateEffects() {
    if (this.speedFlash > 0) this.speedFlash--;
    for (const b of this.bumps) b.t--;
    this.bumps = this.bumps.filter(b => b.t > 0);
    for (const pt of this.particles) {
      pt.t--;
      if (pt.kind === 'brick') { pt.vy += 0.25; pt.x += pt.vx; pt.y += pt.vy; }
      else if (pt.kind === 'spark') { pt.vy += 0.04; pt.x += pt.vx; pt.y += pt.vy; }
    }
    // star power: a trail of sparkles behind Chase so the state is unmistakable
    const p = this.player;
    if (p && p.star > 0 && !p.dead && this.frame % 2 === 0) {
      this.particles.push({ kind: 'spark', x: p.x + Math.random() * p.w, y: p.y + Math.random() * p.h, vx: -0.6 - Math.random() * 0.6, vy: -0.3 - Math.random() * 0.5, t: 14, color: ['#fcfcfc', '#f8d800', '#f83800', '#58d854'][Math.floor(Math.random() * 4)] });
    }
    this.particles = this.particles.filter(pt => pt.t > 0);
    for (const s of this.pops) { s.t--; s.y -= 0.6; }
    this.pops = this.pops.filter(s => s.t > 0);
  }

  collisions() {
    const p = this.player;
    const au = this.game.audio;
    const pBox = { x: p.x, y: p.y, w: p.w, h: p.h };

    // items
    for (const it of this.items) {
      if (!it.alive || it.kind === 'coinpop' || it.rise > 0) continue;
      if (!overlap(pBox, it)) continue;
      it.alive = false;
      if (it.kind === 'oneup') { this.game.addLife(); au.oneUp(); this.pops.push({ x: it.x, y: it.y, text: '1UP', t: 50 }); continue; }
      this.game.addScore(K.SCORE.powerup);
      this.pops.push({ x: it.x, y: it.y, text: String(K.SCORE.powerup), t: 40 });
      au.powerup();
      if (it.kind === 'star') { p.star = K.STAR_FRAMES; continue; }
      if (it.kind === 'sprout' && !p.big) this.grow();
      else if (it.kind === 'bud') { if (!p.big) this.grow(); p.fire = true; p.fireCooldown = 10; }
    }

    // enemies
    for (const e of this.enemies) {
      if (!e.alive || e.flat || e.knocked) continue;
      if (!overlap(pBox, e)) continue;
      if (p.star > 0) { this.knockEnemy(e); this.game.addScore(K.SCORE.starKill); this.pops.push({ x: e.x, y: e.y, text: String(K.SCORE.starKill), t: 40 }); continue; }
      const prevBottom = p.prevY + p.h;
      if (p.vy > 0 && prevBottom <= e.y + 6) {
        // stomp
        e.flat = 30; e.vx = 0;
        p.y = e.y - p.h;
        p.vy = -(this.game.input.jump ? K.STOMP_BOUNCE_HELD : K.STOMP_BOUNCE);
        p.onGround = false;
        p.jumpFrames = K.JUMP_HOLD_FRAMES;
        p.jumpHolding = false;
        this.game.addScore(K.SCORE.stomp);
        this.pops.push({ x: e.x, y: e.y, text: String(K.SCORE.stomp), t: 40 });
        au.stomp();
      } else if (e.type !== 'turret' && e.type !== 'lobber') {
        // Stationary shooters are harmless to touch (like the original's cannons): only their shots hurt.
        this.hurt();
      }
    }

    // the dragon: touching it hurts (invincibility frames let Chase push past), nothing kills it
    for (const d of this.dragons) {
      const box = { x: d.x, y: d.y - d.h, w: d.w, h: d.h };
      if (overlap(pBox, box)) this.hurt();
      for (const f of this.fireballs) if (f.alive && overlap(f, box)) { f.alive = false; this.puff(f.x, f.y); }
    }

    // enemy shots
    for (const s of this.shots) {
      if (!s.alive) continue;
      if (overlap(pBox, s)) {
        if (p.star > 0) { s.alive = false; this.puff(s.x, s.y); continue; }
        s.alive = false;
        this.hurt();
      }
    }

    // fireballs vs enemies
    for (const f of this.fireballs) {
      if (!f.alive) continue;
      for (const e of this.enemies) {
        if (!e.alive || e.flat || e.knocked) continue;
        if (overlap(f, e)) {
          f.alive = false;
          this.puff(f.x, f.y);
          this.knockEnemy(e);
          this.game.addScore(K.SCORE.fireKill);
          this.pops.push({ x: e.x, y: e.y, text: String(K.SCORE.fireKill), t: 40 });
          break;
        }
      }
    }
  }

  knockEnemy(e) {
    e.knocked = true; e.vy = -3; e.vx = 0.6;
    this.game.audio.kill();
  }

  hurt() {
    const p = this.player;
    if (p.iframes > 0 || p.star > 0) return;
    if (p.big) {
      // any hit while powered reverts to small
      p.big = false; p.fire = false;
      p.y += 14; p.h = 16;
      p.iframes = K.HURT_IFRAMES;
      p.shrinkAnim = K.GROW_FREEZE;
      this.freeze = K.GROW_FREEZE;
      this.game.audio.hurt();
    } else {
      this.kill('enemy');
    }
  }

  grow() {
    const p = this.player;
    p.big = true;
    p.y -= 14; p.h = 30;
    p.growAnim = K.GROW_FREEZE;
    this.freeze = K.GROW_FREEZE;
  }

  kill(reason) {
    const p = this.player;
    if (p.dead) return;
    p.dead = true;
    p.deadReason = reason;
    p.deadTimer = K.DEATH_FRAMES;
    p.vy = reason === 'pit' ? 0 : -4.5;
    p.vx = 0;
    this.game.audio.die();
  }

  updateDeath() {
    const p = this.player;
    if (p.deadReason !== 'pit') { p.vy += 0.25; p.y += p.vy; }
    if (--p.deadTimer <= 0) this.game.onDeath();
  }

  startClear() {
    this.clearing = 1;
    const bonus = K.SCORE.castle + Math.round(this.stopTimer) * K.SCORE.stopSecond;
    this.clearBonus = bonus;
    this.game.audio.clear();
  }

  updateClearing() {
    const p = this.player;
    this.clearing++;
    // fireworks over the castle once Chase is inside
    if (p.hidden && this.clearing % 18 === 0) {
      const cx = this.castleX + 20 + Math.random() * (this.exitSprite().width - 40), cy = 16 + Math.random() * 48;
      const cols = ['#fcfcfc', '#f8d800', '#f83800', '#58d854', '#3cbcfc', '#f878f8'];
      const col = cols[Math.floor(Math.random() * cols.length)];
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2, sp = 1.2 + Math.random() * 0.8;
        this.particles.push({ kind: 'spark', x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 28 + Math.floor(Math.random() * 10), color: col });
      }
      this.game.audio.firework();
    }
    if (!p.hidden) {
      p.vx = Math.max(1, p.vx);
      p.anim += p.vx * 0.12;
      p.vy = Math.min(K.MAX_FALL, p.vy + K.GRAVITY);
      this.moveAndCollide(p, true);
      if (p.x > this.doorX - 2) p.hidden = true;
    }
    this.updateEffects();
    if (this.clearing > 120) this.game.onClear(this.clearBonus);
  }

  cleanup() {
    this.enemies = this.enemies.filter(e => e.alive);
    this.items = this.items.filter(i => i.alive);
    this.fireballs = this.fireballs.filter(f => f.alive);
    this.shots = this.shots.filter(s => s.alive);
  }

  updateCamera() {
    const p = this.player;
    const target = p.x - K.cameraLeftMargin(this.speedAt(p.x));
    this.camX = Math.max(0, Math.min(this.width - K.VIEW_W, Math.max(this.camX, target)));
  }

  // ---- render ----
  render(ctx) {
    const T = K.TILE;
    const cam = Math.round(this.camX);
    const castle = this.theme === 'castle';
    ctx.fillStyle = castle ? '#000000' : '#5c94fc';
    ctx.fillRect(0, 0, K.VIEW_W, K.VIEW_H);
    if (castle) this.renderCastleBackground(ctx, cam); else this.renderBackground(ctx, cam);

    if (this.castleCol >= 0) ctx.drawImage(this.exitSprite(), this.castleX - cam, this.castleY);
    // lift shafts: a dark column from the ceiling to the lift's floor, and the chain the car hangs from
    for (const pl of this.platforms) {
      if (pl.kind !== 'lift' || pl.ox + 48 < cam || pl.ox > cam + K.VIEW_W) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(pl.ox - cam, T, 48, pl.oy - T);
      ctx.fillStyle = '#a08860'; ctx.fillRect(pl.ox + 23 - cam, T, 2, Math.round(pl.y) - T);
    }

    const c0 = Math.floor(cam / T), c1 = c0 + Math.ceil(K.VIEW_W / T) + 1;
    const qFrame = Math.floor(this.frame / 8) % 4 === 3 ? 1 : (Math.floor(this.frame / 8) % 4 === 2 ? 2 : 0);
    const coinFrame = [0, 1, 2, 1][Math.floor(this.frame / 7) % 4];
    for (let r = 0; r < K.ROWS; r++) {
      for (let c = c0; c <= c1 && c < this.cols; c++) {
        const t = this.grid[r][c];
        if (t === '.' || t === 'H') continue;
        let img = null;
        switch (t) {
          case '#':
            if (castle) { img = tiles.castleBrick(); break; }
            // pit lips: ground top next to a gap gets the rounded edge tile when the art provides one,
            // unless something solid stands on it (a stair block over a rounded corner leaves a wedge of sky)
            if (art.groundTopL && !this.isSolid(c, r - 1) && this.tileAt(c - 1, r) === '.' && this.tileAt(c - 1, r + 1) === '.') img = art.groundTopL;
            else if (art.groundTopR && !this.isSolid(c, r - 1) && this.tileAt(c + 1, r) === '.' && this.tileAt(c + 1, r + 1) === '.') img = art.groundTopR;
            else img = tiles.ground();
            break;
          case 'G': img = castle ? tiles.castleBrick() : tiles.groundFill(); break;
          case 'B': img = tiles.brick(); break;
          case '?': case 'M': case 'S': img = tiles.question(qFrame); break;
          case 'U': img = tiles.used(); break;
          case 'x': img = castle ? tiles.castleBrick() : tiles.hard(); break;
          case '=': img = tiles.platform(); break;
          case 'T': img = (this.tileAt(c - 1, r) === 'T') ? tiles.pipeTopR() : tiles.pipeTopL(); break;
          case 'P': img = (this.tileAt(c - 1, r) === 'P') ? tiles.pipeR() : tiles.pipeL(); break;
          case 'o': img = art.coin ? art.coin[coinFrame] : sprite(A.COIN[coinFrame], A.PAL_COIN); break;
        }
        if (!img) continue;
        let dy = 0;
        for (const b of this.bumps) if (b.c === c && b.r === r) dy = -Math.round(Math.sin((10 - b.t) / 10 * Math.PI) * 6);
        ctx.drawImage(img, c * T - cam, r * T + dy);
      }
    }

    // signposts where the run speed changes
    const zones = this.level.speedZones;
    for (let i = 1; i < zones.length; i++) {
      const sx = zones[i].col * T - cam;
      if (sx < -24 || sx > K.VIEW_W) continue;
      const faster = zones[i].speed > zones[i - 1].speed;
      const img = signSprite(faster);
      // stand the sign on the ground just before the boundary
      let gy = 9 * T;
      for (let r = 0; r < K.ROWS; r++) if (this.isSolid(zones[i].col - 1, r)) { gy = r * T; break; }
      ctx.drawImage(img, sx - img.width - 2, gy - img.height);
    }
    if (castle) {
      // lava fills every pit: any column with nothing at the floor rows
      const lava = lavaTile(Math.floor(this.frame / 12) % 2);
      for (let c = c0; c <= c1 && c < this.cols; c++) if (this.tileAt(c, 9) === '.' && this.tileAt(c, 10) === '.') ctx.drawImage(lava, c * T - cam, 10 * T - 4);
    }
    const mover = elevatorSprite(this.theme);
    for (const pl of this.platforms) {
      const px = Math.round(pl.x - cam), py = Math.round(pl.y);
      ctx.drawImage(mover, px, py);
      if (pl.kind === 'lift') {
        ctx.fillStyle = '#f8d800'; ctx.fillRect(px, py, 48, 1); ctx.fillRect(px + 1, py - 3, 2, 3); ctx.fillRect(px + 45, py - 3, 2, 3);
        // an idle lift blinks an up arrow so it reads as a lift, not floor
        if (pl.state === 'idle' && pl.stop === 0 && Math.floor(this.frame / 15) % 2 === 0) {
          ctx.fillStyle = '#fcfcfc';
          ctx.fillRect(px + 23, py - 24, 2, 10); ctx.fillRect(px + 21, py - 22, 6, 2); ctx.fillRect(px + 19, py - 20, 2, 2); ctx.fillRect(px + 27, py - 20, 2, 2);
        }
      }
    }
    for (const it of this.items) this.renderItem(ctx, it, cam);
    for (const e of this.enemies) this.renderEnemy(ctx, e, cam);
    for (const d of this.dragons) {
      if (d.x + 32 < cam || d.x - 4 > cam + K.VIEW_W) continue;
      const D = art.dragon && art.dragon[d.variant % art.dragon.length];
      if (D) ctx.drawImage(d.mouth > 0 ? D.open : D.closed, Math.round(d.x - cam), Math.round(d.y - 32));
      else ctx.drawImage(sprite(d.mouth > 0 ? A.DRAGON_OPEN : A.DRAGON, A.PAL_DRAGON[d.variant]), Math.round(d.x - 2 - cam), Math.round(d.y - DRAGON_H));
    }
    const flameFrame = A.FLAME[Math.floor(this.frame / 4) % 2];
    for (const s of this.shots) {
      let img;
      if (s.kind === 'dfire') img = sprite(flameFrame, A.PAL_FLAME);
      else if (s.kind === 'ghost') img = sprite(flameFrame, A.PAL_GHOST_FLAME);
      else img = sprite(s.kind === 'lob' ? A.LOB : A.SHOT, A.PAL_SHOT);
      ctx.drawImage(img, Math.round(s.x - cam), Math.round(s.y));
    }
    for (const f of this.fireballs) ctx.drawImage(sprite(A.FIREBALL, A.PAL_FIREBALL), Math.round(f.x - cam), Math.round(f.y));
    this.renderPlayer(ctx, cam);

    for (const pt of this.particles) {
      if (pt.kind === 'brick') { ctx.fillStyle = '#c84c0c'; ctx.fillRect(Math.round(pt.x - cam), Math.round(pt.y), 6, 6); ctx.fillStyle = '#e45c10'; ctx.fillRect(Math.round(pt.x - cam), Math.round(pt.y), 6, 1); }
      else if (pt.kind === 'spark') { const s2 = pt.t > 8 ? 2 : 1; ctx.fillStyle = pt.t % 4 < 2 ? pt.color : '#fcfcfc'; ctx.fillRect(Math.round(pt.x - cam), Math.round(pt.y), s2, s2); }
      else ctx.drawImage(sprite(A.PUFF, A.PAL_PUFF), Math.round(pt.x - cam) + 1, Math.round(pt.y) + 1);
    }
    for (const s of this.pops) drawTextShadow(ctx, s.text, Math.round(s.x - cam), Math.round(s.y), s.color || '#fcfcfc');
  }

  // Castle interior: dim stone pillars and arches far behind the action.
  renderCastleBackground(ctx, cam) {
    const off = Math.floor(cam * 0.5), band = 160;
    const first = Math.floor(off / band) - 1;
    ctx.fillStyle = '#1c1c24';
    for (let i = first; i < first + 4; i++) {
      const x = i * band - off;
      ctx.fillRect(x + 20, 16, 12, 128);
      ctx.fillRect(x + 100, 16, 12, 128);
      ctx.fillRect(x + 20, 16, 92, 6);
    }
    ctx.fillStyle = '#121218';
    for (let i = first; i < first + 4; i++) { const x = i * band - off; ctx.fillRect(x + 48, 40, 36, 56); }
  }

  renderBackground(ctx, cam) {
    // Repeating background, parallax by layer. Positions are deterministic per 256px band.
    const band = 256;
    const draw = (parallax, y, pick) => {
      const off = Math.floor(cam * parallax);
      const first = Math.floor(off / band) - 1;
      for (let i = first; i < first + 3; i++) {
        const img = pick(i);
        if (!img) continue;
        const x = i * band + ((i * 97) % 120) - off;
        ctx.drawImage(img, x, y);
      }
    };
    draw(0.35, 24, i => cloudSprite(1 + (Math.abs(i) % 3)));
    draw(0.35, 56, i => (i % 2 === 0 ? cloudSprite(Math.abs(i) % 2) : null));
    // hills sit on the ground line
    const off = Math.floor(cam * 0.6), first = Math.floor(off / band) - 1;
    for (let i = first; i < first + 3; i++) {
      const h = hillSprite(1 + (Math.abs(i) % 2));
      ctx.drawImage(h, i * band + ((i * 53) % 100) - off, 9 * K.TILE - h.height);
    }
    const off2 = Math.floor(cam), first2 = Math.floor(off2 / 192) - 1;
    for (let i = first2; i < first2 + 3; i++) {
      const b = bushSprite(Math.abs(i) % 3);
      const wx = i * 192 + ((i * 71) % 90);
      // no bush floating over a pit: every column under it must be ground
      let grounded = true;
      for (let c = Math.floor(wx / K.TILE); c <= Math.floor((wx + b.width - 1) / K.TILE); c++) if (this.tileAt(c, 9) !== '#') { grounded = false; break; }
      if (grounded) ctx.drawImage(b, wx - off2, 9 * K.TILE - b.height);
    }
  }

  renderItem(ctx, it, cam) {
    let rows, pal;
    if (it.kind === 'coinpop' && art.coin) {
      ctx.drawImage(art.coin[[0, 1, 2, 1][Math.floor(it.t / 3) % 4]], Math.round(it.x - cam), Math.round(it.y));
      return;
    }
    const P = art.powerups;
    if (P && P[it.kind]) {
      // Image power-ups are bottom-aligned over the 16 px box (the flower is taller). While rising out of a block
      // only the part above the block's top (y + 16 - rise) is drawn.
      const img = P[it.kind], x = Math.round(it.x - cam), y = Math.round(it.y), top = y + 16 - img.height;
      if (it.kind === 'star' && Math.floor(this.frame / 4) % 2) ctx.globalAlpha = 0.75;
      if (it.rise > 0) { ctx.save(); ctx.beginPath(); ctx.rect(x, top, 16, img.height - it.rise); ctx.clip(); ctx.drawImage(img, x, top); ctx.restore(); }
      else ctx.drawImage(img, x, top);
      ctx.globalAlpha = 1;
      return;
    }
    switch (it.kind) {
      case 'coinpop': rows = A.COIN[[0, 1, 2, 1][Math.floor(it.t / 3) % 4]]; pal = A.PAL_COIN; break;
      case 'sprout': rows = A.SPROUT; pal = A.PAL_SPROUT; break;
      case 'oneup': rows = A.SPROUT; pal = A.PAL_SPROUT_1UP; break;
      case 'bud': rows = A.BUD; pal = A.PAL_BUD; break;
      case 'star': rows = A.STAR; pal = Math.floor(this.frame / 4) % 2 ? A.PAL_STAR : A.PAL_STAR_2; break;
    }
    if (!rows) return;
    const x = Math.round(it.x - cam), y = Math.round(it.y);
    if (it.rise > 0 && it.kind !== 'coinpop') {
      // emerging from the block: clip to the part above the block
      ctx.save(); ctx.beginPath(); ctx.rect(x, y - 16 + it.rise + 0, 16, 16 - it.rise); ctx.clip();
      ctx.drawImage(sprite(rows, pal), x, y - (it.kind === 'coinpop' ? 8 : 0));
      ctx.restore();
    } else ctx.drawImage(sprite(rows, pal), x - (it.kind === 'coinpop' ? 4 : 0), y);
  }

  renderEnemy(ctx, e, cam) {
    const x = Math.round(e.x - cam) - (16 - e.w) / 2, y = Math.round(e.y) - (16 - e.h);
    const E = art.enemies;
    if (E) {
      let img;
      switch (e.type) {
        case 'blob': img = e.flat ? E.blobFlat : (Math.floor(this.frame / 8) % 2 ? E.blobWalk1 : E.blobWalk2); break;
        case 'hopper': img = e.onGround ? E.hopperSit : E.hopperJump; break;
        case 'turret': case 'lobber': img = E.turret; break;
      }
      if (img) {
        // Frames face left; mirror when walking right, flip upside down when knocked off a bumped block.
        const flipX = e.dir > 0 && e.type !== 'turret' && e.type !== 'lobber';
        if (flipX || e.knocked) {
          ctx.save(); ctx.translate(x + 8, y + 8); ctx.scale(flipX ? -1 : 1, e.knocked ? -1 : 1); ctx.drawImage(img, -8, -8); ctx.restore();
        } else ctx.drawImage(img, x, y);
        return;
      }
    }
    let rows, pal;
    switch (e.type) {
      case 'blob': rows = e.flat ? A.BLOB.flat : (Math.floor(this.frame / 8) % 2 ? A.BLOB.walk1 : A.BLOB.walk2); pal = A.PAL_BLOB; break;
      case 'hopper': rows = e.onGround ? A.HOPPER.sit : A.HOPPER.jump; pal = A.PAL_HOPPER; break;
      case 'turret': rows = A.TURRET; pal = A.PAL_TURRET; break;
      case 'lobber': rows = A.TURRET; pal = A.PAL_LOBBER; break;
    }
    const img = sprite(rows, pal);
    if (e.knocked) {
      ctx.save(); ctx.translate(x + 8, y + 8); ctx.scale(1, -1); ctx.drawImage(img, -8, -8); ctx.restore();
    } else ctx.drawImage(img, x, y);
  }

  renderPlayer(ctx, cam) {
    const p = this.player;
    if (p.hidden) return;
    if (p.iframes > 0 && Math.floor(this.frame / 3) % 2 === 0 && !p.dead) return;
    let big = p.big;
    if (this.freeze > 0 && (p.growAnim || p.shrinkAnim)) {
      const phase = Math.floor(this.freeze / 5) % 2 === 0;
      big = p.growAnim ? phase : !phase;
      if (this.freeze === 1) { p.growAnim = 0; p.shrinkAnim = 0; }
    }
    // Image art, when loaded: frames are centred on the hitbox and may be wider than it.
    // Death always uses the small sheet's die frame, as in the original: Chase shrinks back before he falls.
    const f = p.dead ? art.chaseSmall : (big ? art.chaseBig : art.chaseSmall);
    if (f && (!p.dead || f.die)) {
      let img;
      if (p.dead) img = f.die;
      else if (!p.onGround) img = f.jump || f.run1;
      else if (p.vx === 0) img = f.stand || f.run1;
      else { const run = [f.run1, f.run2, f.run3].filter(Boolean); img = run[Math.floor(p.anim) % run.length]; }
      const dx = Math.round(p.x + p.w / 2 - cam - img.width / 2);
      const dy = Math.round(p.y + p.h) - img.height;
      if (p.star > 0 && (p.star > 120 || Math.floor(this.frame / 4) % 2)) {
        // star power: Chase cycles through solid rainbow colours, like the original's palette flash
        const cols = ['#fcfcfc', '#f8d800', '#f83800', '#58d854'];
        ctx.drawImage(tintedFrame(img, cols[Math.floor(this.frame / 3) % cols.length]), dx, dy);
      } else ctx.drawImage(img, dx, dy);
      return;
    }
    const set = big ? A.CHASE_BIG : A.CHASE_SMALL;
    let rows;
    if (p.dead) rows = A.CHASE_SMALL.die;
    else if (!p.onGround) rows = set.jump;
    else if (p.vx === 0) rows = set.stand;
    else rows = [set.run1, set.run2, set.run3][Math.floor(p.anim) % 3];
    let pal = A.PAL_CHASE;
    if (p.star > 0 && (p.star > 60 || Math.floor(this.frame / 4) % 2)) pal = A.PAL_CHASE_STAR[Math.floor(this.frame / 3) % 4];
    else if (p.fire) pal = A.PAL_CHASE_FIRE;
    const img = sprite(rows, pal);
    // hitbox is 12 wide; sprite is 16 wide. Big sprite is 32 tall over a 30 tall hitbox.
    const x = Math.round(p.x - cam) - 2;
    let y = Math.round(p.y);
    if (big) y = Math.round(p.y + p.h) - 32;
    else y = Math.round(p.y + p.h) - 16;
    ctx.drawImage(img, x, y);
  }
}
