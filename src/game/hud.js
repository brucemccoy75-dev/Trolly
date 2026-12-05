import * as K from './constants.js';
import { drawText, drawTextShadow, pad, textWidth } from '../engine/gfx.js';

export function drawHud(ctx, game, world) {
  const y = 4;
  drawTextShadow(ctx, 'CHASE', 6, y, '#fcfcfc');
  drawTextShadow(ctx, 'x' + game.lives, 6, y + 7, '#fcfcfc');

  drawTextShadow(ctx, '@' + pad(game.coins, 2), 50, y, '#f8d800');
  drawTextShadow(ctx, pad(game.score, 6), 50, y + 7, '#fcfcfc');

  drawTextShadow(ctx, 'WORLD', 100, y, '#fcfcfc');
  drawTextShadow(ctx, world.level.name, 104, y + 7, '#fcfcfc');

  // Stop timer: label, bar and seconds
  const bx = 150, bw = 60;
  const frac = Math.max(0, world.stopTimer / K.STOP_TIMER_SECONDS);
  const held = world.stopHeld;
  drawTextShadow(ctx, 'STOP', bx, y, held ? '#f83800' : '#fcfcfc');
  const secs = world.stopTimer.toFixed(1);
  drawTextShadow(ctx, secs, bx + bw - textWidth(secs), y, frac < 0.3 ? '#f83800' : '#fcfcfc');
  ctx.fillStyle = '#000000'; ctx.fillRect(bx, y + 7, bw, 5);
  ctx.fillStyle = '#3c3c3c'; ctx.fillRect(bx + 1, y + 8, bw - 2, 3);
  ctx.fillStyle = held ? '#f83800' : (frac < 0.3 ? '#f8b800' : '#00e800');
  ctx.fillRect(bx + 1, y + 8, Math.round((bw - 2) * frac), 3);

  const speed = world.speedAt(world.player.x);
  drawTextShadow(ctx, 'SPD', 232, y, '#fcfcfc');
  const chevrons = '>'.repeat(Math.min(6, Math.max(1, Math.round(speed * 2))));
  const flash = world.speedFlash > 0 && Math.floor(world.speedFlash / 6) % 2 === 0;
  drawTextShadow(ctx, chevrons, 232, y + 7, flash ? '#f83800' : (speed > 1.8 ? '#f8b800' : '#fcfcfc'));
}

// Dev position stamp: segment, column and pixel x of Chase, so a screenshot says where in the map you are.
export function drawDebug(ctx, world) {
  const p = world.player;
  const col = Math.floor((p.x + p.w / 2) / K.TILE);
  const starts = world.level.segmentStarts || [0];
  let seg = 0;
  for (let i = 0; i < starts.length; i++) if (starts[i] <= col) seg = i;
  const txt = 'SEG ' + seg + ' COL ' + col + ' X ' + Math.round(p.x) + ' Y ' + Math.round(p.y);
  drawTextShadow(ctx, txt, 4, K.VIEW_H - 7, '#fce8a0');
}

export function drawBanner(ctx, lines, color = '#fcfcfc') {
  const h = lines.length * 10 + 10;
  const y0 = Math.round(K.VIEW_H / 2 - h / 2);
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(40, y0 - 4, K.VIEW_W - 80, h + 4);
  lines.forEach((l, i) => {
    const w = textWidth(l) * (l.scale || 1);
    drawText(ctx, l.text ?? l, Math.round(K.VIEW_W / 2 - w / 2), y0 + 2 + i * 10, l.color || color, l.scale || 1);
  });
}
