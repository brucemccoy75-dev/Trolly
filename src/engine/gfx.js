// Pixel-sprite builder, palette swaps and a 3x5 pixel font. Everything renders once to
// offscreen canvases and is cached by (sprite, palette).

const cache = new Map();

export function buildSprite(rows, palette, flipX = false) {
  const h = rows.length, w = rows[0].length;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    if (row.length !== w) throw new Error(`sprite row ${y} has width ${row.length}, expected ${w}: ${row}`);
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      const col = palette[ch];
      if (!col) throw new Error(`no palette entry for '${ch}'`);
      ctx.fillStyle = col;
      ctx.fillRect(flipX ? w - 1 - x : x, y, 1, 1);
    }
  }
  return c;
}

export function sprite(rows, palette, flipX = false) {
  let byPal = cache.get(rows);
  if (!byPal) { byPal = new Map(); cache.set(rows, byPal); }
  const key = flipX ? '*' : '';
  let byFlip = byPal.get(palette);
  if (!byFlip) { byFlip = new Map(); byPal.set(palette, byFlip); }
  let c = byFlip.get(key);
  if (!c) { c = buildSprite(rows, palette, flipX); byFlip.set(key, c); }
  return c;
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// ---- 3x5 pixel font ----
const GLYPHS = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'], C: ['.##', '#..', '#..', '#..', '.##'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'], E: ['###', '#..', '##.', '#..', '###'], F: ['###', '#..', '##.', '#..', '#..'],
  G: ['.##', '#..', '#.#', '#.#', '.##'], H: ['#.#', '#.#', '###', '#.#', '#.#'], I: ['###', '.#.', '.#.', '.#.', '###'],
  J: ['..#', '..#', '..#', '#.#', '.#.'], K: ['#.#', '#.#', '##.', '#.#', '#.#'], L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#.#', '###', '###', '#.#', '#.#'], N: ['##.', '#.#', '#.#', '#.#', '#.#'], O: ['###', '#.#', '#.#', '#.#', '###'],
  P: ['###', '#.#', '###', '#..', '#..'], Q: ['###', '#.#', '#.#', '###', '..#'], R: ['###', '#.#', '##.', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'], U: ['#.#', '#.#', '#.#', '#.#', '###'],
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'], W: ['#.#', '#.#', '###', '###', '#.#'], X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], Z: ['###', '..#', '.#.', '#..', '###'],
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'],
  3: ['###', '..#', '.##', '..#', '###'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '###', '..#', '###'],
  6: ['.##', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'],
  9: ['###', '#.#', '###', '..#', '##.'],
  'x': ['...', '#.#', '.#.', '#.#', '...'], '-': ['...', '...', '###', '...', '...'], '.': ['...', '...', '...', '...', '.#.'],
  ':': ['...', '.#.', '...', '.#.', '...'], '!': ['.#.', '.#.', '.#.', '...', '.#.'], '?': ['###', '..#', '.##', '...', '.#.'],
  ',': ['...', '...', '...', '.#.', '#..'], "'": ['.#.', '.#.', '...', '...', '...'], '/': ['..#', '..#', '.#.', '#..', '#..'],
  '>': ['#..', '.#.', '..#', '.#.', '#..'], '<': ['..#', '.#.', '#..', '.#.', '..#'],
  '@': ['.#.', '#.#', '#.#', '#.#', '.#.'], // coin glyph
  '%': ['.#.', '###', '.#.', '...', '...'], // heart-ish glyph for lives
};
const glyphCache = new Map();

export const FONT_W = 4; // advance per character

function glyphCanvas(ch, color) {
  const key = ch + color;
  let c = glyphCache.get(key);
  if (c) return c;
  const rows = GLYPHS[ch];
  if (!rows) return null;
  c = buildSprite(rows, { '#': color });
  glyphCache.set(key, c);
  return c;
}

export function textWidth(str) { return str.length * FONT_W - 1; }

export function drawText(ctx, str, x, y, color = '#fcfcfc', scale = 1) {
  str = String(str).toUpperCase();
  let cx = x;
  for (const ch of str) {
    if (ch !== ' ') {
      const g = glyphCanvas(ch, color);
      if (g) {
        if (scale === 1) ctx.drawImage(g, cx, y);
        else ctx.drawImage(g, cx, y, 3 * scale, 5 * scale);
      }
    }
    cx += FONT_W * scale;
  }
  return cx;
}

export function drawTextCentered(ctx, str, cx, y, color, scale = 1) {
  const w = (String(str).length * FONT_W - 1) * scale;
  return drawText(ctx, str, Math.round(cx - w / 2), y, color, scale);
}

export function drawTextShadow(ctx, str, x, y, color = '#fcfcfc', scale = 1) {
  drawText(ctx, str, x + scale, y + scale, '#000000', scale);
  return drawText(ctx, str, x, y, color, scale);
}

export function pad(n, width) { return String(n).padStart(width, '0'); }
