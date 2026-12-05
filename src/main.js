import * as K from './game/constants.js';
import { Input } from './engine/input.js';
import { Audio } from './engine/audio.js';
import { drawText, drawTextCentered, drawTextShadow, pad, sprite } from './engine/gfx.js';
import { World } from './game/world.js';
import { drawHud, drawDebug } from './game/hud.js';
import { LEVELS } from './game/levels/index.js';
import * as A from './art/sprites.js';
import { tiles, art, hillSprite, cloudSprite, bushSprite, castleSprite, loadTileArt } from './art/tiles.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

// ---- scaling ----
function fit() {
  const w = window.innerWidth, h = window.innerHeight;
  let scale = Math.min(w / K.VIEW_W, h / K.VIEW_H);
  if (scale >= 1.5 && Math.floor(scale) / scale > 0.85) scale = Math.floor(scale); // integer when it costs little space
  canvas.style.width = Math.floor(K.VIEW_W * scale) + 'px';
  canvas.style.height = Math.floor(K.VIEW_H * scale) + 'px';
}
window.addEventListener('resize', fit);
fit();

// ---- game state ----
const audio = new Audio();
const input = new Input(document.getElementById('zone-stop'), document.getElementById('zone-jump'));

const game = {
  audio, input,
  scene: 'title',
  score: 0, coins: 0, lives: K.START_LIVES, hi: 0,
  sceneTimer: 0,
  world: null,
  levelIndex: 0,
  debug: true, // position stamp on screen while we tune levels; press D to toggle

  addScore(n) { this.score += n; },
  addCoin() { this.coins++; if (this.coins >= K.COINS_PER_LIFE) { this.coins -= K.COINS_PER_LIFE; this.addLife(); audio.oneUp(); } },
  addLife() { this.lives++; },
  onDeath() {
    this.lives--;
    if (this.lives < 0) { setScene('gameover'); audio.gameOver(); }
    else { this.world.reset(); audio.startMusic(); }
  },
  onClear(bonus) { this.score += bonus; this.clearBonus = bonus; setScene('clear'); },
};
try { game.hi = parseInt(localStorage.getItem('ab.hi') || '0', 10) || 0; } catch (e) { /* ignore */ }
// The level the last run ended on, so a lost game can be continued from the title.
let savedLevel = 0;
try { savedLevel = Math.min(LEVELS.length - 1, parseInt(localStorage.getItem('ab.level') || '0', 10) || 0); } catch (e) { /* ignore */ }
function saveLevel(index) { savedLevel = index; try { localStorage.setItem('ab.level', String(index)); } catch (e) { /* ignore */ } }

function saveHi() {
  if (game.score > game.hi) { game.hi = game.score; try { localStorage.setItem('ab.hi', String(game.hi)); } catch (e) { /* ignore */ } }
}

function setScene(name) {
  game.scene = name;
  game.sceneTimer = 0;
  if (name === 'gameover' || name === 'clear') saveHi();
  if (name === 'title') audio.stopMusic();
  devBar.classList.toggle('shown', name === 'title');
}

// Dev level select on the title: a button per level (and keys 1-4). Starts a fresh game on that level.
const devBar = document.getElementById('dev');
LEVELS.forEach((lv, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = lv.name;
  b.addEventListener('pointerdown', (e) => e.stopPropagation());
  b.addEventListener('click', () => { if (game.scene === 'title') { audio.unlock(); startGameAt(i); } });
  devBar.appendChild(b);
});
devBar.classList.toggle('shown', game.scene === 'title');
window.addEventListener('keydown', (e) => {
  const n = /^Digit([1-9])$/.exec(e.code);
  if (n && game.scene === 'title' && n[1] - 1 < LEVELS.length) startGameAt(n[1] - 1);
});
function startGameAt(index) {
  game.score = 0; game.coins = 0; game.lives = K.START_LIVES;
  startLevel(index);
}

function startLevel(index) {
  game.levelIndex = index;
  saveLevel(index);
  game.world = new World(LEVELS[index], game);
  setScene('play');
  audio.startMusic();
}
function startGame() { startGameAt(0); }
function nextLevel() {
  if (game.levelIndex + 1 < LEVELS.length) startLevel(game.levelIndex + 1);
  else { saveLevel(0); setScene('title'); }
}
// Continue: fresh lives on the level the run ended on. Score and coins carry on, the high score is unaffected.
function continueGame(index) {
  game.lives = K.START_LIVES;
  startLevel(index);
}

// mute button
const muteBtn = document.getElementById('mute');
muteBtn.classList.toggle('off', !audio.enabled);
muteBtn.addEventListener('click', (e) => { e.stopPropagation(); audio.unlock(); muteBtn.classList.toggle('off', !audio.toggle()); });
muteBtn.addEventListener('pointerdown', (e) => e.stopPropagation());

// unlock audio on the first gesture
const unlock = () => { audio.unlock(); };
window.addEventListener('pointerdown', unlock, { passive: true });
window.addEventListener('keydown', unlock);
window.addEventListener('keydown', (e) => { if (e.code === 'KeyD') game.debug = !game.debug; });

// ---- title scene ----
// Touch devices get touch wording; keyboards get keys. Decided once from the pointer type.
const touchDevice = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
let holdFrames = 0; // STOP held on a menu screen: a one second hold picks the second option
function updateTitle() {
  game.sceneTimer++;
  holdFrames = input.stop ? holdFrames + 1 : 0;
  if (savedLevel > 0 && holdFrames >= 45) { holdFrames = 0; input.consumeAnyPress(); input.consumeJumpPress(); game.score = 0; game.coins = 0; continueGame(savedLevel); return; }
  if (game.sceneTimer > 20 && !input.stop && input.consumeAnyPress()) { input.consumeJumpPress(); startGame(); }
  else input.consumeJumpPress();
}
function renderTitle() {
  ctx.fillStyle = '#5c94fc'; ctx.fillRect(0, 0, K.VIEW_W, K.VIEW_H);
  // still scenery: a couple of clouds, hills and bushes, and the ground
  ctx.drawImage(cloudSprite(1), 24, 30);
  ctx.drawImage(cloudSprite(2), 266, 56);
  const h1 = hillSprite(2), h2 = hillSprite(1);
  ctx.drawImage(h1, 10, 9 * K.TILE - h1.height);
  ctx.drawImage(h2, 236, 9 * K.TILE - h2.height);
  const b1 = bushSprite(0), b2 = bushSprite(2);
  ctx.drawImage(b1, 120, 9 * K.TILE - b1.height);
  ctx.drawImage(b2, 200, 9 * K.TILE - b2.height);
  for (let c = 0; c < K.VIEW_W / K.TILE; c++) {
    ctx.drawImage(tiles.ground(), c * K.TILE, 9 * K.TILE);
    ctx.drawImage(tiles.groundFill(), c * K.TILE, 10 * K.TILE);
  }
  // logo: the name plate image when loaded, else the drawn fallback
  if (art.title) {
    ctx.drawImage(art.title, Math.round((K.VIEW_W - art.title.width) / 2), 4);
  } else {
    ctx.fillStyle = '#c84c0c'; ctx.fillRect(28, 26, 264, 56);
    ctx.fillStyle = '#f8b800'; ctx.fillRect(30, 28, 260, 52);
    ctx.fillStyle = '#c84c0c'; ctx.fillRect(32, 30, 256, 48);
    drawTextShadow(ctx, 'ACCELERATION', 44, 36, '#fcfcfc', 2);
    drawTextShadow(ctx, 'BROTHERS', 100, 56, '#f8d800', 2);
  }
  if (touchDevice) {
    // The whole left half is STOP and the whole right half is JUMP: say so, big, on each side.
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 100, K.VIEW_W, 40);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(K.VIEW_W / 2, 104, 1, 32);
    drawTextCentered(ctx, 'HOLD HERE', K.VIEW_W / 4, 104, '#f8b800', 3);
    drawTextCentered(ctx, 'TO STOP', K.VIEW_W / 4, 122, '#fcfcfc', 3);
    drawTextCentered(ctx, 'TAP HERE', K.VIEW_W * 3 / 4, 104, '#f8b800', 3);
    drawTextCentered(ctx, 'TO JUMP', K.VIEW_W * 3 / 4, 122, '#fcfcfc', 3);
    drawTextCentered(ctx, 'HI ' + pad(game.hi, 6), K.VIEW_W / 2, 150, '#fcfcfc');
    const blink = Math.floor(game.sceneTimer / 30) % 2 === 0;
    if (savedLevel > 0) drawTextCentered(ctx, 'TAP: NEW GAME   HOLD LEFT: CONTINUE ' + LEVELS[savedLevel].name, K.VIEW_W / 2, 164, blink ? '#fce8a0' : '#fcfcfc');
    else if (blink) drawTextCentered(ctx, 'TAP TO START', K.VIEW_W / 2, 164, '#fce8a0');
  } else {
    drawTextCentered(ctx, 'HI ' + pad(game.hi, 6), K.VIEW_W / 2, 106, '#fcfcfc');
    const blink = Math.floor(game.sceneTimer / 30) % 2 === 0;
    if (savedLevel > 0) drawTextCentered(ctx, 'SPACE: NEW GAME   HOLD SHIFT: CONTINUE ' + LEVELS[savedLevel].name, K.VIEW_W / 2, 120, blink ? '#fce8a0' : '#fcfcfc');
    else if (blink) drawTextCentered(ctx, 'PRESS SPACE TO START', K.VIEW_W / 2, 120, '#fcfcfc');
    drawTextCentered(ctx, 'SHIFT: STOP    SPACE: JUMP', K.VIEW_W / 2, 164, '#fce8a0');
  }
}

// ---- play ----
function updatePlay() { game.world.update(input); }
function renderPlay() {
  game.world.render(ctx);
  drawHud(ctx, game, game.world);
  if (game.debug) drawDebug(ctx, game.world);
  const p = game.world.player;
  if (p.dead && p.deadReason === 'timeout') drawTextCentered(ctx, 'OUT OF STOP TIME', K.VIEW_W / 2, 80, '#f83800');
}

// ---- end scenes ----
function updateEnd() {
  game.sceneTimer++;
  if (game.scene === 'gameover') {
    // tap: continue on this level with fresh lives; hold STOP for a second: back to the title
    holdFrames = input.stop ? holdFrames + 1 : 0;
    if (game.sceneTimer > 90 && holdFrames >= 45) { holdFrames = 0; input.consumeAnyPress(); input.consumeJumpPress(); setScene('title'); return; }
    if (game.sceneTimer > 90 && !input.stop && input.consumeAnyPress()) { input.consumeJumpPress(); continueGame(game.levelIndex); return; }
    input.consumeAnyPress(); input.consumeJumpPress();
    return;
  }
  if (game.sceneTimer > 90 && input.consumeAnyPress()) nextLevel();
  else input.consumeAnyPress();
  input.consumeJumpPress();
}
function renderGameOver() {
  ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, K.VIEW_W, K.VIEW_H);
  drawTextCentered(ctx, 'GAME OVER', K.VIEW_W / 2, 60, '#fcfcfc', 2);
  drawTextCentered(ctx, 'SCORE ' + pad(game.score, 6), K.VIEW_W / 2, 90, '#fcfcfc');
  drawTextCentered(ctx, 'HI ' + pad(game.hi, 6), K.VIEW_W / 2, 100, '#f8d800');
  if (game.sceneTimer > 90) {
    const blink = Math.floor(game.sceneTimer / 30) % 2 === 0;
    drawTextCentered(ctx, (touchDevice ? 'TAP' : 'SPACE') + ': CONTINUE AT ' + LEVELS[game.levelIndex].name, K.VIEW_W / 2, 124, blink ? '#fce8a0' : '#fcfcfc');
    drawTextCentered(ctx, (touchDevice ? 'HOLD LEFT' : 'HOLD SHIFT') + ': TITLE', K.VIEW_W / 2, 136, '#a0a0a0');
  }
}
function renderClear() {
  game.world.render(ctx);
  drawHud(ctx, game, game.world);
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(0, 40, K.VIEW_W, 100);
  drawTextCentered(ctx, 'LEVEL ' + game.world.level.name + ' CLEAR!', K.VIEW_W / 2, 50, '#f8d800', 2);
  drawTextCentered(ctx, 'CASTLE BONUS ' + pad(game.clearBonus, 5), K.VIEW_W / 2, 74, '#fcfcfc');
  drawTextCentered(ctx, 'SCORE ' + pad(game.score, 6), K.VIEW_W / 2, 86, '#fcfcfc');
  const last = game.levelIndex + 1 >= LEVELS.length;
  drawTextCentered(ctx, last ? 'WORLD 1 COMPLETE!' : 'NEXT: WORLD ' + LEVELS[game.levelIndex + 1].name, K.VIEW_W / 2, 104, '#fce8a0');
  if (game.sceneTimer > 90 && Math.floor(game.sceneTimer / 30) % 2 === 0) drawTextCentered(ctx, 'TAP TO CONTINUE', K.VIEW_W / 2, 124, '#fcfcfc');
}

// ---- loop ----
const STEP = 1000 / 60;
let last = performance.now(), acc = 0;
function frame(now) {
  acc += Math.min(now - last, 100);
  last = now;
  while (acc >= STEP) {
    switch (game.scene) {
      case 'title': updateTitle(); break;
      case 'play': updatePlay(); break;
      case 'gameover': case 'clear': updateEnd(); break;
    }
    acc -= STEP;
  }
  switch (game.scene) {
    case 'title': renderTitle(); break;
    case 'play': renderPlay(); break;
    case 'gameover': renderGameOver(); break;
    case 'clear': renderClear(); break;
  }
  requestAnimationFrame(frame);
}
loadTileArt().then(() => requestAnimationFrame(frame));

// Exposed for tests and tuning from the console.
window.AB = { game, K, startGame, startGameAt, startLevel, continueGame, setScene, LEVELS };
