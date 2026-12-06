// Procedurally drawn 16x16 tiles, the castle and background pieces. Drawn once, cached.
import { makeCanvas, drawText } from '../engine/gfx.js';
import { TILE } from '../game/constants.js';

const cache = new Map();

function tile(key, draw) {
  let c = cache.get(key);
  if (c) return c;
  c = makeCanvas(TILE, TILE);
  draw(c.getContext('2d'));
  cache.set(key, c);
  return c;
}

const C = {
  groundLight: '#e49050', ground: '#c84c0c', groundDark: '#3c1800',
  brick: '#c84c0c', brickLight: '#e45c10', brickDark: '#000000', mortar: '#3c1800',
  q: '#f8b800', qLight: '#fce8a0', qDark: '#a84c00', qText: '#000000',
  used: '#8c5020', usedDark: '#3c1800',
  hard: '#a0a0a0', hardLight: '#e4e4e4', hardDark: '#505050',
  pipe: '#00a800', pipeLight: '#b8f818', pipeDark: '#004000',
  wood: '#d8a060', woodDark: '#8c5020', woodLight: '#f8d8a0',
  castle: '#a0a0a0', castleDark: '#505050', castleLight: '#d8d8d8',
};

function bricks(ctx, base, light, dark, offset) {
  ctx.fillStyle = base; ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = dark;
  ctx.fillRect(0, 7, 16, 1); ctx.fillRect(0, 15, 16, 1);
  const o = offset ? 4 : 0;
  ctx.fillRect((8 + o) % 16, 0, 1, 7); ctx.fillRect((0 + o) % 16, 8, 1, 7);
  ctx.fillStyle = light;
  ctx.fillRect((9 + o) % 16, 0, 7, 1); ctx.fillRect((1 + o) % 16, 8, 7, 1);
  ctx.fillRect((o + 0) % 16, 0, 7, 1); ctx.fillRect((o + 9) % 16, 8, 7, 1);
}

export const tiles = {
  ground: () => tile('ground', (ctx) => {
    // rounded cobbles on a dark bed
    ctx.fillStyle = C.groundDark; ctx.fillRect(0, 0, 16, 16);
    const stone = (x, y, w, h) => {
      ctx.fillStyle = C.ground; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = C.groundLight; ctx.fillRect(x + 1, y, w - 2, 1); ctx.fillRect(x, y + 1, 1, h - 2);
      ctx.fillStyle = C.groundDark; ctx.fillRect(x, y, 1, 1); ctx.fillRect(x + w - 1, y, 1, 1); ctx.fillRect(x, y + h - 1, 1, 1); ctx.fillRect(x + w - 1, y + h - 1, 1, 1);
    };
    stone(0, 0, 8, 8); stone(8, 0, 8, 8); stone(0, 8, 8, 8); stone(8, 8, 8, 8);
    ctx.fillStyle = C.groundDark; ctx.fillRect(0, 7, 16, 1); ctx.fillRect(7, 0, 1, 16); ctx.fillRect(0, 15, 16, 1); ctx.fillRect(15, 0, 1, 16);
  }),
  groundFill: () => tile('groundFill', (ctx) => {
    ctx.fillStyle = C.groundDark; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = C.ground;
    ctx.fillRect(1, 1, 6, 6); ctx.fillRect(9, 1, 6, 6); ctx.fillRect(1, 9, 6, 6); ctx.fillRect(9, 9, 6, 6);
    ctx.fillStyle = C.groundLight;
    ctx.fillRect(2, 1, 4, 1); ctx.fillRect(10, 1, 4, 1); ctx.fillRect(2, 9, 4, 1); ctx.fillRect(10, 9, 4, 1);
  }),
  brick: () => tile('brick', (ctx) => bricks(ctx, C.brick, C.brickLight, C.brickDark, false)),
  question: (frame) => tile('q' + frame, (ctx) => {
    ctx.fillStyle = C.q; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = C.qDark; ctx.fillRect(0, 15, 16, 1); ctx.fillRect(15, 0, 1, 16);
    ctx.fillStyle = C.qLight; ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 0, 1, 16);
    ctx.fillStyle = C.qText;
    ctx.fillRect(1, 1, 1, 1); ctx.fillRect(14, 1, 1, 1); ctx.fillRect(1, 14, 1, 1); ctx.fillRect(14, 14, 1, 1);
    const glow = [C.qText, C.qDark, C.qText][frame % 3];
    drawText(ctx, '?', 5, 4, glow, 1);
    ctx.fillRect(6, 9, 1, 1); ctx.fillRect(7, 11, 1, 1);
  }),
  used: () => tile('used', (ctx) => {
    ctx.fillStyle = C.used; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = C.usedDark; ctx.fillRect(0, 15, 16, 1); ctx.fillRect(15, 0, 1, 16);
    ctx.fillRect(1, 1, 1, 1); ctx.fillRect(13, 1, 1, 1); ctx.fillRect(1, 13, 1, 1); ctx.fillRect(13, 13, 1, 1);
    ctx.fillStyle = C.groundLight; ctx.fillRect(0, 0, 15, 1); ctx.fillRect(0, 0, 1, 15);
  }),
  hard: () => tile('hard', (ctx) => {
    ctx.fillStyle = C.hard; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = C.hardDark; ctx.fillRect(0, 15, 16, 1); ctx.fillRect(15, 0, 1, 16);
    ctx.fillStyle = C.hardLight; ctx.fillRect(0, 0, 15, 1); ctx.fillRect(0, 0, 1, 15);
    ctx.fillStyle = C.hardDark; ctx.fillRect(3, 3, 10, 10);
    ctx.fillStyle = C.hard; ctx.fillRect(4, 4, 9, 9);
  }),
  platform: () => tile('platform', (ctx) => {
    ctx.fillStyle = C.wood; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = C.woodLight; ctx.fillRect(0, 0, 16, 1);
    ctx.fillStyle = C.woodDark; ctx.fillRect(0, 15, 16, 1); ctx.fillRect(0, 7, 16, 1);
    ctx.fillRect(5, 1, 1, 6); ctx.fillRect(11, 1, 1, 6); ctx.fillRect(2, 8, 1, 7); ctx.fillRect(8, 8, 1, 7); ctx.fillRect(14, 8, 1, 7);
  }),
  pipeTopL: () => tile('pipeTopL', (ctx) => {
    ctx.fillStyle = C.pipe; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = C.pipeDark; ctx.fillRect(0, 0, 1, 16); ctx.fillRect(0, 15, 16, 1); ctx.fillRect(0, 0, 16, 1);
    ctx.fillStyle = C.pipeLight; ctx.fillRect(2, 1, 2, 14); ctx.fillRect(6, 1, 1, 14);
  }),
  pipeTopR: () => tile('pipeTopR', (ctx) => {
    ctx.fillStyle = C.pipe; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = C.pipeDark; ctx.fillRect(15, 0, 1, 16); ctx.fillRect(0, 15, 16, 1); ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(10, 1, 3, 14);
  }),
  pipeL: () => tile('pipeL', (ctx) => {
    ctx.fillStyle = '#5c94fc'; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = C.pipe; ctx.fillRect(2, 0, 14, 16);
    ctx.fillStyle = C.pipeDark; ctx.fillRect(2, 0, 1, 16);
    ctx.fillStyle = C.pipeLight; ctx.fillRect(4, 0, 2, 16); ctx.fillRect(8, 0, 1, 16);
  }),
  pipeR: () => tile('pipeR', (ctx) => {
    ctx.fillStyle = '#5c94fc'; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = C.pipe; ctx.fillRect(0, 0, 14, 16);
    ctx.fillStyle = C.pipeDark; ctx.fillRect(13, 0, 1, 16); ctx.fillRect(9, 0, 3, 16);
  }),
  castleBrick: () => tile('castleBrick', (ctx) => bricks(ctx, C.castle, C.castleLight, C.castleDark, false)),
};

// ---- Image tilesets (optional, loaded at boot). Each overrides the procedural tile of the same name. ----
// assets/tiles/ground.png: 64x16 strip: ground top, ground fill, top-left pit lip, top-right pit lip.
// assets/tiles/blocks.png: 80x16 strip: brick, ? block frame A, ? block frame B, used block, hard block.
// assets/tiles/pipe.png:   32x32: top row is the pipe rim (left, right tiles), bottom row is the body (left, right).
export const art = { dragon: null, powerups: null, groundTopL: null, groundTopR: null, chaseBig: null, chaseSmall: null, coin: null, castle: null, title: null, enemies: null, hills: null, bushes: null, clouds: null };
// assets/sprites/chase_big.png: 24x33 frames (one spare row so the bob frame never clips the hair) in a row: stand, run1, run2, jump, then optional run3.
const CHASE_BIG_FRAMES = ['stand', 'run1', 'run2', 'jump', 'die', 'run3'];

function sliceTile(img, col, row = 0) {
  const c = makeCanvas(TILE, TILE);
  c.getContext('2d').drawImage(img, col * TILE, row * TILE, TILE, TILE, 0, 0, TILE, TILE);
  return c;
}

function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null); // keep the procedural tiles
    img.src = url;
  });
}

export async function loadTileArt(base = 'assets/tiles/') {
  const [ground, blocks, pipe] = await Promise.all([loadImage(base + 'ground.png'), loadImage(base + 'blocks.png'), loadImage(base + 'pipe.png')]);
  if (ground) {
    const top = sliceTile(ground, 0), fill = sliceTile(ground, 1);
    tiles.ground = () => top;
    tiles.groundFill = () => fill;
    art.groundTopL = sliceTile(ground, 2);
    art.groundTopR = sliceTile(ground, 3);
  }
  if (blocks) {
    const brick = sliceTile(blocks, 0), qA = sliceTile(blocks, 1), qB = sliceTile(blocks, 2), used = sliceTile(blocks, 3), hard = sliceTile(blocks, 4);
    tiles.brick = () => brick;
    tiles.question = (frame) => (frame === 0 ? qA : qB);
    tiles.used = () => used;
    tiles.hard = () => hard;
  }
  const [chaseBig, chaseSmall, coin, castle, titlePlate, enemies, powerups, dragon] = await Promise.all([
    loadImage('assets/sprites/chase_big.png'), loadImage('assets/sprites/chase_small.png'),
    loadImage('assets/sprites/coin.png'), loadImage('assets/sprites/castle.png'), loadImage('assets/sprites/title.png'),
    loadImage('assets/sprites/enemies.png'),
    loadImage('assets/sprites/powerups.png'),
    loadImage('assets/sprites/dragon.png'),
  ]);
  // Background pieces: drawn at their native size, except hills, which are doubled so they loom like the original's.
  const [cloud, bush, hill1, hill2] = await Promise.all(['bg_cloud', 'bg_bush', 'bg_hill1', 'bg_hill2'].map((n) => loadImage(`assets/sprites/${n}.png`)));
  const doubled = (img) => {
    const c = makeCanvas(img.width * 2, img.height * 2);
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, c.width, c.height);
    return c;
  };
  if (cloud) art.clouds = [cloud];
  if (bush) art.bushes = [bush];
  if (hill1 && hill2) art.hills = [doubled(hill1), doubled(hill2)];
  // title.png: the name plate for the title screen, drawn centred near the top.
  if (titlePlate) art.title = titlePlate;
  const cutFrames = (img, fw, fh) => {
    const out = [];
    for (let i = 0; (i + 1) * fw <= img.width; i++) {
      const c = makeCanvas(fw, fh);
      c.getContext('2d').drawImage(img, i * fw, 0, fw, fh, 0, 0, fw, fh);
      out.push(c);
    }
    return out;
  };
  const named = (list) => Object.fromEntries(list.map((c, i) => [CHASE_BIG_FRAMES[i], c]).filter(([n]) => n));
  // Chase sheets share one frame order: stand, run1, run2, jump, then optional run3.
  if (chaseBig) art.chaseBig = named(cutFrames(chaseBig, 24, 33));
  // Small Chase frames are 16x25: taller than the 16 px hitbox so the chibi head keeps its shape.
  if (chaseSmall) art.chaseSmall = named(cutFrames(chaseSmall, 16, 25));
  // coin.png: 16x16 frames, face-on then two narrower spin frames.
  if (coin) art.coin = cutFrames(coin, 16, 16);
  // castle.png: any size; drawn standing on the ground row, door at its horizontal centre.
  if (castle) art.castle = castle;
  // enemies.png: 16x16 frames, all facing left: blob walk1, blob walk2, blob flat, hopper sit, hopper jump, turret.
  if (enemies) {
    const f = cutFrames(enemies, 16, 16);
    if (f.length >= 6) art.enemies = { blobWalk1: f[0], blobWalk2: f[1], blobFlat: f[2], hopperSit: f[3], hopperJump: f[4], turret: f[5] };
  }
  // powerups.png: 16x22 frames, bottom-aligned over the 16 px item box: grow mushroom, fire flower, star, 1-up.
  if (powerups) {
    const f = cutFrames(powerups, 16, powerups.height);
    if (f.length >= 4) art.powerups = { sprout: f[0], bud: f[1], star: f[2], oneup: f[3] };
  }
  // dragon.png: 28x32 frames facing left, two per row (mouth closed, mouth open), one row per colour variant in
  // PAL_DRAGON order (green, purple, red). The sprite fills the two-tile tunnel exactly.
  if (dragon) {
    const rows = Math.floor(dragon.height / 32), out = [];
    for (let v = 0; v < rows; v++) {
      const c = makeCanvas(28, 32), g = c.getContext('2d'); g.drawImage(dragon, 0, v * 32, 28, 32, 0, 0, 28, 32);
      const o = makeCanvas(28, 32), h = o.getContext('2d'); h.drawImage(dragon, 28, v * 32, 28, 32, 0, 0, 28, 32);
      out.push({ closed: c, open: o });
    }
    if (out.length) art.dragon = out;
  }
  if (pipe) {
    const tl = sliceTile(pipe, 0, 0), tr = sliceTile(pipe, 1, 0), bl = sliceTile(pipe, 0, 1), br = sliceTile(pipe, 1, 1);
    tiles.pipeTopL = () => tl; tiles.pipeTopR = () => tr; tiles.pipeL = () => bl; tiles.pipeR = () => br;
  }
  return { ground: !!ground, blocks: !!blocks, pipe: !!pipe };
}

// Castle exit: a 32x48 stone gate with a dark arch. Chase walks into the arch to finish a castle level.
export function gateSprite() {
  let c = cache.get('gate');
  if (c) return c;
  c = makeCanvas(32, 48);
  const ctx = c.getContext('2d');
  const b = tiles.castleBrick();
  for (let y = 0; y < 3; y++) for (let x = 0; x < 2; x++) ctx.drawImage(b, x * 16, y * 16);
  ctx.fillStyle = C.castleLight; ctx.fillRect(0, 0, 32, 2);
  ctx.fillStyle = '#000000';
  ctx.fillRect(8, 14, 16, 34); ctx.fillRect(6, 18, 20, 30); ctx.fillRect(10, 11, 12, 3); ctx.fillRect(12, 9, 8, 2);
  ctx.fillStyle = '#f8b800'; ctx.fillRect(21, 32, 2, 2); // a glint of the key
  cache.set('gate', c);
  return c;
}

// Moving platform, 3 tiles wide and 8 tall. Stone in the castle, wood outside.
export function elevatorSprite(theme) {
  const key = 'elevator-' + theme;
  let c = cache.get(key);
  if (c) return c;
  c = makeCanvas(48, 8);
  const ctx = c.getContext('2d');
  const stone = theme === 'castle';
  ctx.fillStyle = stone ? C.castle : C.wood; ctx.fillRect(0, 0, 48, 8);
  ctx.fillStyle = stone ? C.castleLight : C.woodLight; ctx.fillRect(0, 0, 48, 1);
  ctx.fillStyle = stone ? C.castleDark : C.woodDark; ctx.fillRect(0, 7, 48, 1);
  for (let x = 0; x < 48; x += 8) ctx.fillRect(x, 1, 1, 6);
  ctx.fillRect(47, 0, 1, 8);
  cache.set(key, c);
  return c;
}

// Lava: two frames so the surface shimmers. Drawn in castle pits at the bottom row.
export function lavaTile(frame) {
  const key = 'lava' + frame;
  let c = cache.get(key);
  if (c) return c;
  c = makeCanvas(16, 20);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c83800'; ctx.fillRect(0, 4, 16, 16);
  ctx.fillStyle = '#f87800'; ctx.fillRect(0, 4, 16, 2);
  ctx.fillStyle = '#fcbc3c';
  const wave = frame ? [0, 6, 11] : [3, 9, 14];
  for (const x of wave) ctx.fillRect(x, 2, 3, 2);
  ctx.fillStyle = '#f87800';
  for (const x of (frame ? [4, 12] : [1, 9])) ctx.fillRect(x, 9 + (frame ? 2 : 0), 3, 2);
  cache.set(key, c);
  return c;
}

// 80x80 castle: 5 tiles wide, 5 tall. Door is centered in the bottom two tiles.
export function castleSprite() {
  let c = cache.get('castle');
  if (c) return c;
  c = makeCanvas(80, 80);
  const ctx = c.getContext('2d');
  const b = tiles.castleBrick();
  // lower body 5 wide x 3 tall
  for (let y = 2; y < 5; y++) for (let x = 0; x < 5; x++) ctx.drawImage(b, x * 16, y * 16);
  // upper tower 3 wide x 2 tall
  for (let y = 0; y < 2; y++) for (let x = 1; x < 4; x++) ctx.drawImage(b, x * 16, y * 16);
  // battlements
  ctx.fillStyle = C.castleDark;
  for (let x = 0; x < 5; x++) { ctx.fillRect(x * 16 + 4, 32, 8, 4); }
  for (let x = 1; x < 4; x++) { ctx.fillRect(x * 16 + 4, 0, 8, 4); }
  ctx.fillStyle = '#5c94fc';
  for (let x = 0; x < 5; x++) { ctx.fillRect(x * 16, 32, 4, 4); ctx.fillRect(x * 16 + 12, 32, 4, 4); }
  for (let x = 1; x < 4; x++) { ctx.fillRect(x * 16, 0, 4, 4); ctx.fillRect(x * 16 + 12, 0, 4, 4); }
  ctx.fillRect(0, 0, 16, 32); ctx.fillRect(64, 0, 16, 32);
  // windows
  ctx.fillStyle = '#000000';
  ctx.fillRect(22, 10, 4, 8); ctx.fillRect(54, 10, 4, 8);
  ctx.fillRect(10, 44, 4, 8); ctx.fillRect(66, 44, 4, 8);
  // door
  ctx.fillStyle = '#000000';
  ctx.fillRect(32, 48, 16, 32);
  ctx.fillRect(34, 44, 12, 4); ctx.fillRect(36, 42, 8, 2);
  // flag
  ctx.fillStyle = '#d8d8d8'; ctx.fillRect(39, -0, 1, 0);
  cache.set('castle', c);
  return c;
}

// Signpost at a speed-zone boundary: a board with FAST or SLOW on a post.
export function signSprite(faster) {
  const key = 'sign' + (faster ? 'F' : 'S');
  let c = cache.get(key);
  if (c) return c;
  c = makeCanvas(20, 26);
  const ctx = c.getContext('2d');
  ctx.fillStyle = C.woodDark; ctx.fillRect(9, 12, 2, 14);
  ctx.fillStyle = faster ? '#f8d800' : '#80d8ff'; ctx.fillRect(0, 0, 20, 12);
  ctx.fillStyle = C.woodDark; ctx.fillRect(0, 0, 20, 1); ctx.fillRect(0, 11, 20, 1); ctx.fillRect(0, 0, 1, 12); ctx.fillRect(19, 0, 1, 12);
  drawText(ctx, faster ? 'FAST' : 'SLOW', 3, 3, '#000000', 1);
  cache.set(key, c);
  return c;
}

// Background pieces
export function hillSprite(size) {
  if (art.hills) return art.hills[(size - 1 + art.hills.length) % art.hills.length];
  const key = 'hill' + size;
  let c = cache.get(key);
  if (c) return c;
  const h = 24 + size * 16, w = h * 2 + 16;
  c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  // stepped dome: rows get wider toward the bottom, 2px steps for a pixel look
  ctx.fillStyle = '#00a800';
  for (let y = 0; y < h; y += 2) {
    const t = y / h;
    const half = Math.round((w / 2) * Math.sqrt(1 - (1 - t) * (1 - t)));
    ctx.fillRect(Math.round(w / 2 - half), y, half * 2, 2);
  }
  ctx.fillStyle = '#005800';
  ctx.fillRect(0, h - 2, w, 2);
  // dark speckles
  const pts = [[0.5, 0.25], [0.42, 0.45], [0.58, 0.45], [0.5, 0.65], [0.36, 0.7], [0.64, 0.7]];
  for (const [px, py] of pts) ctx.fillRect(Math.round(px * w), Math.round(py * h), 2, 2);
  cache.set(key, c);
  return c;
}

export function cloudSprite(n) {
  if (art.clouds) return art.clouds[n % art.clouds.length];
  const key = 'cloud' + n;
  let c = cache.get(key);
  if (c) return c;
  const w = 16 * (n + 1) + 8, h = 24;
  c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fcfcfc';
  for (let i = 0; i <= n; i++) {
    ctx.fillRect(4 + i * 16, 8, 16, 12);
    ctx.fillRect(8 + i * 16, 4, 8, 4);
    ctx.fillRect(6 + i * 16, 6, 12, 2);
  }
  ctx.fillRect(0, 12, w, 6);
  ctx.fillStyle = '#5c94fc';
  ctx.fillRect(0, 18, w, 6);
  ctx.fillStyle = '#fcfcfc';
  ctx.fillRect(2, 18, w - 4, 2);
  cache.set(key, c);
  return c;
}

export function bushSprite(n) {
  if (art.bushes) return art.bushes[n % art.bushes.length];
  const key = 'bush' + n;
  let c = cache.get(key);
  if (c) return c;
  const w = 16 * (n + 1) + 8, h = 16;
  c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#00a800';
  for (let i = 0; i <= n; i++) { ctx.fillRect(4 + i * 16, 4, 16, 12); ctx.fillRect(8 + i * 16, 0, 8, 4); }
  ctx.fillRect(0, 10, w, 6);
  ctx.fillStyle = '#b8f818';
  for (let i = 0; i <= n; i++) ctx.fillRect(9 + i * 16, 3, 3, 3);
  cache.set(key, c);
  return c;
}
