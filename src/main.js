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
const input = new Input(document.getElementById('zone-stop'), document.getElementById('zone-jump'), canvas);

const game = {
  audio, input,
  scene: 'title',
  score: 0, coins: 0, lives: K.START_LIVES, hi: 0,
  sceneTimer: 0,
  world: null,
  levelIndex: 0,
  debug: false, // position stamp on screen for tuning levels; press D to toggle

  addScore(n) { this.score += n; },
  addCoin() { this.coins++; if (this.coins >= K.COINS_PER_LIFE) { this.coins -= K.COINS_PER_LIFE; this.addLife(); audio.oneUp(); } },
  addLife() { this.lives++; },
  onDeath() {
    this.lives--;
    if (this.lives < 0) { endRun('GAME OVER', true); audio.gameOver(); }
    else { this.world.reset(); audio.startMusic(); }
  },
  onClear(bonus) { this.score += bonus; this.clearBonus = bonus; this.carry = { big: this.world.player.big, fire: this.world.player.fire }; setScene('clear'); },
};
try { game.hi = parseInt(localStorage.getItem('ab.hi') || '0', 10) || 0; } catch (e) { /* ignore */ }

// ---- high score table: the top 10, kept on this device as plain text lines "NAME SCORE" ----
const SCORES_MAX = 10;
function loadScores() {
  let text = '';
  try { text = localStorage.getItem('ab.scores') || ''; } catch (e) { /* ignore */ }
  return text.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const i = line.lastIndexOf(' ');
    return { name: line.slice(0, i).trim().slice(0, 8), score: parseInt(line.slice(i + 1), 10) || 0 };
  }).filter((e) => e.name).sort((a, b) => b.score - a.score).slice(0, SCORES_MAX);
}
function saveScores() {
  try { localStorage.setItem('ab.scores', game.scores.map((e) => e.name + ' ' + e.score).join('\n')); } catch (e) { /* ignore */ }
}
game.scores = loadScores();
if (game.scores.length && game.scores[0].score > game.hi) game.hi = game.scores[0].score;
function qualifies(score) { return score > 0 && (game.scores.length < SCORES_MAX || score > game.scores[SCORES_MAX - 1].score); }
// Adds a score under a name and returns its rank (0-based), or -1 if it did not make the table.
function recordScore(name, score) {
  const entry = { name: (name || 'CHASE').toUpperCase().replace(/[^A-Z0-9 !?.-]/g, '').trim().slice(0, 8) || 'CHASE', score };
  game.scores.push(entry);
  game.scores.sort((a, b) => b.score - a.score);
  game.scores = game.scores.slice(0, SCORES_MAX);
  saveScores();
  if (game.scores[0].score > game.hi) { game.hi = game.scores[0].score; try { localStorage.setItem('ab.hi', String(game.hi)); } catch (e) { /* ignore */ } }
  return game.scores.indexOf(entry);
}

// The name entry form: shown over the game over screen when the run's score makes the table.
const nameForm = document.getElementById('name-entry');
const nameInput = document.getElementById('name-input');
let nameEntryOpen = false;
function openNameEntry() {
  nameEntryOpen = true;
  try { nameInput.value = localStorage.getItem('ab.name') || ''; } catch (e) { nameInput.value = ''; }
  nameForm.hidden = false;
  setTimeout(() => nameInput.focus(), 0);
}
nameForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!nameEntryOpen) return;
  const rank = recordScore(nameInput.value, game.score);
  game.newRank = rank;
  try { localStorage.setItem('ab.name', nameInput.value.toUpperCase().slice(0, 8)); } catch (err) { /* ignore */ }
  nameForm.hidden = true; nameEntryOpen = false; nameInput.blur();
  game.sceneTimer = 0;
});
nameForm.addEventListener('pointerdown', (e) => e.stopPropagation());
// The end screen: 'GAME OVER' after the last life, 'WORLD 1 COMPLETE!' after the last level.
function endRun(title, canContinue) {
  game.endTitle = title; game.canContinue = canContinue; game.newRank = -1;
  setScene('gameover');
  if (qualifies(game.score)) openNameEntry();
}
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
}

// Level select is parked until the levels are tuned: the title starts 1-1 directly, and the number keys only
// pick a level with debug on (press D). Flip LEVEL_SELECT to bring the screen back.
const LEVEL_SELECT = false;
// Number keys start a level straight from the title or the level select.
window.addEventListener('keydown', (e) => {
  const n = /^Digit([1-9])$/.exec(e.code);
  if (!LEVEL_SELECT && !game.debug) return;
  if (n && (game.scene === 'title' || game.scene === 'select') && n[1] - 1 < LEVELS.length) startGameAt(n[1] - 1);
});
function startGameAt(index) {
  game.score = 0; game.coins = 0; game.lives = K.START_LIVES; game.carry = null;
  startLevel(index);
}

function startLevel(index) {
  game.levelIndex = index;
  saveLevel(index);
  game.world = new World(LEVELS[index], game);
  // Chase starts the next level as he finished the last one (grown, with fire). A death still restarts small.
  if (game.carry && game.carry.big) {
    const w = game.world;
    w.grow(); w.freeze = 0; w.player.growAnim = 0;
    w.player.fire = !!game.carry.fire;
  }
  setScene('play');
  audio.startMusic();
}
function startGame() { startGameAt(0); }
function nextLevel() {
  if (game.levelIndex + 1 < LEVELS.length) startLevel(game.levelIndex + 1);
  else { saveLevel(0); endRun('WORLD 1 COMPLETE!', false); }
}
// Continue: fresh lives on the level the run ended on. Score and coins carry on, the high score is unaffected.
function continueGame(index) {
  game.lives = K.START_LIVES; game.carry = null;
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
  input.consumeTap();
  if (game.sceneTimer > 20 && input.consumeAnyPress()) {
    input.consumeJumpPress();
    if (LEVEL_SELECT) { selectCursor = savedLevel; setScene('select'); } else startGameAt(0);
  } else input.consumeJumpPress();
}

// Level select (the future tutorial screen): one big panel per level. Tap a panel, or move the cursor with
// STOP and start with JUMP, or press the level's number.
let selectCursor = 0;
const PANEL_W = 64, PANEL_H = 80, PANEL_GAP = 10, PANEL_Y = 54;
const panelX = (i) => Math.round((K.VIEW_W - (LEVELS.length * PANEL_W + (LEVELS.length - 1) * PANEL_GAP)) / 2 + i * (PANEL_W + PANEL_GAP));
const LEVEL_BLURB = { '1-1': 'GRASS', '1-2': 'CASTLE', '1-3': 'TREETOPS', '1-4': 'DRAGON' };
function updateSelect() {
  game.sceneTimer++;
  const tap = input.consumeTap();
  if (game.sceneTimer <= 15) { input.consumeAnyPress(); input.consumeJumpPress(); return; }
  if (tap) {
    input.consumeAnyPress(); input.consumeJumpPress();
    for (let i = 0; i < LEVELS.length; i++) {
      const x = panelX(i);
      if (tap.x >= x - 4 && tap.x < x + PANEL_W + 4 && tap.y >= PANEL_Y - 4 && tap.y < PANEL_Y + PANEL_H + 4) { startGameAt(i); return; }
    }
    return;
  }
  if (input.consumeJumpPress()) { input.consumeAnyPress(); startGameAt(selectCursor); return; }
  if (input.consumeAnyPress()) { if (input.stop) selectCursor = (selectCursor + 1) % LEVELS.length; }
}
function renderSelect() {
  ctx.fillStyle = '#5c94fc'; ctx.fillRect(0, 0, K.VIEW_W, K.VIEW_H);
  ctx.drawImage(cloudSprite(1), 20, 14);
  ctx.drawImage(cloudSprite(2), 250, 24);
  for (let c = 0; c < K.VIEW_W / K.TILE; c++) {
    ctx.drawImage(tiles.ground(), c * K.TILE, 9 * K.TILE);
    ctx.drawImage(tiles.groundFill(), c * K.TILE, 10 * K.TILE);
  }
  drawTextCentered(ctx, 'SELECT LEVEL', K.VIEW_W / 2, 14, '#fcfcfc', 2);
  drawTextCentered(ctx, touchDevice ? 'TAP A LEVEL' : 'SHIFT: NEXT   SPACE: GO   1-4: PICK', K.VIEW_W / 2, 36, '#fce8a0');
  const blink = Math.floor(game.sceneTimer / 20) % 2 === 0;
  for (let i = 0; i < LEVELS.length; i++) {
    const x = panelX(i), y = PANEL_Y, lv = LEVELS[i];
    const castle = lv.theme === 'castle';
    const hot = !touchDevice && i === selectCursor;
    ctx.fillStyle = hot && blink ? '#f8d800' : '#000000'; ctx.fillRect(x - 2, y - 2, PANEL_W + 4, PANEL_H + 4);
    ctx.fillStyle = castle ? '#202020' : '#3c8cf8'; ctx.fillRect(x, y, PANEL_W, PANEL_H);
    // a little scene: ground strip and the level's landmark
    ctx.fillStyle = castle ? '#6c6c6c' : '#2c9c2c'; ctx.fillRect(x, y + PANEL_H - 14, PANEL_W, 14);
    // landmarks sit on the strip, under the name: a small castle, a lobber, a hill, the dragon
    const groundY = y + PANEL_H - 14;
    if (lv.name === '1-1') { const cs = castleSprite(), ch = 30, cw = Math.round(cs.width * ch / cs.height); ctx.drawImage(cs, x + (PANEL_W - cw) / 2, groundY - ch, cw, ch); }
    if (lv.name === '1-2') ctx.drawImage(sprite(A.TURRET, A.PAL_LOBBER), x + 24, groundY - 16);
    if (lv.name === '1-3') { const h = hillSprite(1); const hh = 24, hw = Math.round(h.width * hh / h.height); ctx.drawImage(h, x + (PANEL_W - hw) / 2, groundY - hh, hw, hh); }
    if (lv.name === '1-4') { if (art.dragon) ctx.drawImage(art.dragon[2].closed, x + 18, groundY - 32); else ctx.drawImage(sprite(A.DRAGON, A.PAL_DRAGON[2]), x + 16, groundY - 30); }
    drawTextCentered(ctx, lv.name, x + PANEL_W / 2, y + 8, '#fcfcfc', 2);
    drawTextCentered(ctx, LEVEL_BLURB[lv.name] || '', x + PANEL_W / 2, y + 26, '#f8d800');
    if (i === savedLevel && savedLevel > 0) drawTextCentered(ctx, 'LAST', x + PANEL_W / 2, y + PANEL_H - 10, '#fce8a0');
  }
  drawTextCentered(ctx, 'HI ' + pad(game.hi, 6), K.VIEW_W / 2, 162, '#fcfcfc');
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
    drawTextShadow(ctx, 'SUPER CLAUDE', 44, 36, '#fcfcfc', 2);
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
    if (blink) drawTextCentered(ctx, 'TAP TO START', K.VIEW_W / 2, 164, '#fce8a0');
  } else {
    drawTextCentered(ctx, 'HI ' + pad(game.hi, 6), K.VIEW_W / 2, 106, '#fcfcfc');
    const blink = Math.floor(game.sceneTimer / 30) % 2 === 0;
    if (blink) drawTextCentered(ctx, 'PRESS SPACE TO START', K.VIEW_W / 2, 120, '#fcfcfc');
    drawTextCentered(ctx, 'SHIFT: STOP    SPACE: JUMP', K.VIEW_W / 2, 164, '#fce8a0');
  }
}

// ---- play ----
function updatePlay() { game.world.update(input); }
function renderPlay() {
  game.world.render(ctx);
  drawHud(ctx, game, game.world);
  renderStarBanner();
  if (game.debug) drawDebug(ctx, game.world);
  const p = game.world.player;
  if (p.dead && p.deadReason === 'timeout') drawTextCentered(ctx, 'OUT OF STOP TIME', K.VIEW_W / 2, 80, '#f83800');
}

// ---- end scenes ----
function updateEnd() {
  game.sceneTimer++;
  if (game.scene === 'gameover') {
    if (nameEntryOpen) { input.consumeAnyPress(); input.consumeJumpPress(); input.consumeTap(); game.sceneTimer = 0; return; }
    // tap: continue on this level with fresh lives (or back to the title after the world); hold STOP for a second: title
    holdFrames = input.stop ? holdFrames + 1 : 0;
    if (game.sceneTimer > 60 && holdFrames >= 45) { holdFrames = 0; input.consumeAnyPress(); input.consumeJumpPress(); setScene('title'); return; }
    if (game.sceneTimer > 60 && !input.stop && input.consumeAnyPress()) {
      input.consumeJumpPress();
      if (game.canContinue) continueGame(game.levelIndex); else setScene('title');
      return;
    }
    input.consumeAnyPress(); input.consumeJumpPress();
    return;
  }
  if (game.sceneTimer > 90 && input.consumeAnyPress()) nextLevel();
  else input.consumeAnyPress();
  input.consumeJumpPress();
}
function renderGameOver() {
  ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, K.VIEW_W, K.VIEW_H);
  const blink = Math.floor(game.sceneTimer / 30) % 2 === 0;
  drawTextCentered(ctx, game.endTitle || 'GAME OVER', K.VIEW_W / 2, 10, game.canContinue ? '#fcfcfc' : '#f8d800', 2);
  // left: this run
  const lx = 24;
  drawText(ctx, 'SCORE ' + pad(game.score, 6), lx, 44, '#fcfcfc');
  drawText(ctx, 'HI    ' + pad(game.hi, 6), lx, 56, '#f8d800');
  if (game.newRank >= 0 && blink) drawText(ctx, 'NEW HIGH SCORE!', lx, 72, '#fce8a0');
  else if (nameEntryOpen && blink) drawText(ctx, 'NEW HIGH SCORE!', lx, 72, '#fce8a0');
  if (!nameEntryOpen && game.sceneTimer > 60) {
    const go = game.canContinue ? 'CONTINUE AT ' + LEVELS[game.levelIndex].name : 'TITLE';
    drawText(ctx, (touchDevice ? 'TAP: ' : 'SPACE: ') + go, lx, 130, blink ? '#fce8a0' : '#fcfcfc');
    if (game.canContinue) drawText(ctx, (touchDevice ? 'HOLD LEFT' : 'HOLD SHIFT') + ': TITLE', lx, 142, '#a0a0a0');
  }
  // right: the table
  const tx = 176;
  drawText(ctx, 'TOP 10', tx + 20, 44, '#f8d800');
  ctx.fillStyle = '#3c3c3c'; ctx.fillRect(tx, 52, 120, 1);
  for (let i = 0; i < SCORES_MAX; i++) {
    const e = game.scores[i];
    const y = 58 + i * 10;
    const mine = i === game.newRank;
    const color = mine ? (blink ? '#f8d800' : '#fcfcfc') : (e ? '#fcfcfc' : '#505050');
    drawText(ctx, String(i + 1).padStart(2, ' '), tx, y, color);
    drawText(ctx, e ? e.name.padEnd(8, ' ') : '--------', tx + 14, y, color);
    drawText(ctx, e ? pad(e.score, 6) : '------', tx + 52, y, color);
  }
}
function renderStarBanner() {
  const p = game.world.player;
  if (!(p.star > 0)) return;
  const fast = p.star < 120;
  const on = Math.floor(game.world.frame / (fast ? 3 : 6)) % 2 === 0;
  if (!on) return;
  const cols = ['#fcfcfc', '#f8d800', '#f83800', '#58d854'];
  drawTextCentered(ctx, fast ? 'STAR FADING' : 'STAR POWER!', K.VIEW_W / 2, 24, cols[Math.floor(game.world.frame / 4) % cols.length], 2);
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
      case 'select': updateSelect(); break;
      case 'play': updatePlay(); break;
      case 'gameover': case 'clear': updateEnd(); break;
    }
    acc -= STEP;
  }
  switch (game.scene) {
    case 'title': renderTitle(); break;
    case 'select': renderSelect(); break;
    case 'play': renderPlay(); break;
    case 'gameover': renderGameOver(); break;
    case 'clear': renderClear(); break;
  }
  requestAnimationFrame(frame);
}
loadTileArt().then(() => requestAnimationFrame(frame));

// Exposed for tests and tuning from the console.
window.AB = { game, K, startGame, startGameAt, startLevel, continueGame, setScene, LEVELS, recordScore, qualifies, loadScores, endRun };
