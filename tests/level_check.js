// Static reachability check for every level: from each edge Chase can run off, is there a landing within the
// measured jump envelope (see src/game/levels/format.js)? Movers count as landings across their whole travel.
// Run: node tests/level_check.js   (no browser needed)
import { LEVELS } from '../src/game/levels/index.js';

const SOLID = new Set(['#', 'G', 'B', '?', 'M', 'S', 'x', '=', 'T', 'P', 'U']);
// Reach in columns from the column Chase stands on (gap = reach - 1), from the measured envelope:
// level or lower: 4 (a 3-wide gap); up 1 or 2 tiles: 4; up 3 or 4 tiles: 2 (a 1-wide gap).
const MAX_UP = 4;
const reachFor = (up) => (up <= 2 ? 4 : 2);

function surfacesOf(level) {
  // top[c] = row of the highest standing surface in column c that can be reached from the ground path, or null
  const rows = level.rows, cols = rows[0].length;
  const solidAt = (c, r) => r >= 0 && r < 11 && c >= 0 && c < cols && SOLID.has(rows[r][c]);
  const tops = []; // per column: list of rows that are a standable top (solid with air above)
  for (let c = 0; c < cols; c++) {
    const list = [];
    for (let r = 1; r < 11; r++) if (solidAt(c, r) && !solidAt(c, r - 1)) list.push(r);
    tops.push(list);
  }
  const movers = [];
  for (let r = 0; r < 11; r++) for (let c = 0; c < cols; c++) {
    const ch = rows[r][c];
    if (ch === 'v') movers.push({ c0: c, c1: c + 2, rMin: r - 2, rMax: r + 2 });
    if (ch === 'h') movers.push({ c0: c - 2, c1: c + 4, rMin: r, rMax: r });
    if (ch === 'L') movers.push({ c0: c, c1: c + 2, rMin: r - 6, rMax: r });
  }
  return { cols, tops, movers };
}

// A stomp bounces Chase forward about 2.5 tiles (he cannot jump again until he lands), so no enemy may be placed
// with a bottomless gap within this many columns to its right.
const BOUNCE_COLS = 4;
const ENEMY = new Set(['w', 'j', 's', 'z']);

function check(level) {
  const { cols, tops, movers } = surfacesOf(level);
  const problems = [];
  for (let r = 0; r < 11; r++) for (let c = 0; c < cols; c++) {
    if (!ENEMY.has(level.rows[r][c])) continue;
    for (let d = 1; d <= BOUNCE_COLS && c + d < cols; d++) {
      if (tops[c + d].length === 0 && !movers.some(m => c + d >= m.c0 && c + d <= m.c1)) { problems.push(`enemy '${level.rows[r][c]}' at col ${c}: bottomless gap ${d} column(s) to its right (stomp bounce)`); break; }
    }
  }
  // Walk every standable top; where the next column has no top at the same row, that is an edge: look for a landing.
  for (let c = 0; c < cols - 1; c++) {
    for (const r of tops[c]) {
      const landsAt = (cc, rr) => tops[cc].includes(rr) || movers.some(m => cc >= m.c0 && cc <= m.c1 && rr >= m.rMin && rr <= m.rMax);
      if (landsAt(c + 1, r)) continue; // floor continues
      // falling or stepping down is always fine if any surface exists further right within 4 tiles at or below r
      let ok = false;
      for (let d = 1; d <= 4 && c + d < cols; d++) {
        for (const rr of tops[c + d]) {
          const up = Math.max(0, r - rr);
          if (up <= MAX_UP && d <= reachFor(up)) ok = true;
        }
        for (const m of movers) if (c + d >= m.c0 && c + d <= m.c1 && m.rMax >= r - MAX_UP) ok = true;
        if (ok) break;
      }
      // a step up directly ahead (wall) is fine if it is at most 2 tall; the walk-off check only cares about gaps
      const wallAhead = tops[c + 1].some(rr => rr < r && r - rr <= 2);
      if (!ok && !wallAhead) problems.push(`col ${c} row ${r}: no landing within reach to the right`);
    }
  }
  return problems;
}

let failed = false;
for (const level of LEVELS) {
  const problems = check(level);
  console.log(`${level.name}: ${level.rows[0].length} cols, ${problems.length} problem(s)`);
  for (const p of problems) { console.log('  ' + p); failed = true; }
}
process.exit(failed ? 1 : 0);
