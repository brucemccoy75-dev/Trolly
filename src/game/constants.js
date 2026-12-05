// All gameplay tunables live here. Units: pixels and frames at 60 Hz unless noted.
export const TILE = 16;
export const VIEW_W = 320;          // 20 tiles
export const VIEW_H = 176;          // 11 tiles
export const ROWS = VIEW_H / TILE;

// Player physics (jump feel)
export const GRAVITY = 0.42;        // enemies, items and projectiles
export const GRAVITY_RISE = 0.38;   // Chase rising after the hold window or a jump cut
export const GRAVITY_HOLD = 0.16;   // Chase rising while JUMP is held (light = floaty rise)
export const GRAVITY_FALL = 0.30;   // Chase falling: lighter than rise so the drop does not feel heavy
export const JUMP_HOLD_FRAMES = 20; // how long holding JUMP keeps gravity light
export const JUMP_CUT = 0.5;        // releasing JUMP early multiplies upward speed by this: tap = short hop
export const APEX_SPEED = 0.6;      // below this |vy| gravity is halved for a little hang at the top
export const MAX_FALL = 3.8;
export const JUMP_VY_BASE = 4.3;    // vertical impulse when standing still; full hold clears a 3-tile pipe
export const JUMP_VY_PER_SPEED = 0.3; // extra impulse per px/frame of horizontal speed
export const RUN_ACCEL = 0.15;      // how fast Chase gets back up to run speed on the ground
export const SLOW_DECEL = 0.02;     // how fast Chase eases down when a zone lowers the run speed
export const AIR_ACCEL = 0.06;      // how fast Chase drifts toward run speed in the air (STOP released)
export const STOMP_BOUNCE = 3.0;
export const STOMP_BOUNCE_HELD = 4.6;
export const HURT_IFRAMES = 90;
export const GROW_FREEZE = 40;      // frames the world pauses for the grow/shrink animation

// Power-ups
export const FIRE_INTERVAL_FRAMES = 60;   // 1.0 s between auto-fired fireballs
export const FIREBALL_SPEED = 3.2;        // relative to the ground, added to run speed
export const FIREBALL_MAX = 2;            // on screen at once
export const STAR_FRAMES = 8 * 60;

// Rules
export const STOP_TIMER_SECONDS = 10;
export const START_LIVES = 3;
export const COINS_PER_LIFE = 100;
export const DEATH_FRAMES = 150;
export const SCORE = { coin: 200, brick: 50, stomp: 100, fireKill: 200, starKill: 200, powerup: 1000, castle: 5000, stopSecond: 100, boss: 1000 };

// Camera: how far from the left edge Chase sits. Faster = further left = more look-ahead.
export function cameraLeftMargin(speed) {
  return Math.max(40, Math.round(112 - speed * 24));
}
