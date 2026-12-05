// Shared level format. A level is authored as ASCII segments of 11 rows that are joined left to right.
//
// Tiles:    # ground top   G ground fill   B brick   ? coin block   M power block (grow/fire)
//           S star block   H hidden 1-up (invisible)   x hard block   = platform (solid)
//           T pipe top (two in a row make one pipe)   P pipe body   o coin   C level exit anchor
// Enemies:  w walker (Blob)   j jumper (Hopper)   s turret (straight shot)   z lobber (arcing shot)
// Movers:   v vertical elevator (3 tiles wide, leftmost tile at the mark; rides 2 tiles up and 2 down)
//           h horizontal mover (3 tiles wide, leftmost tile at the mark; slides 2 tiles left and 2 right)
//           L lift (3 tiles wide, leftmost tile at the mark, resting on the floor below the mark): hold STOP
//             on it to ride up; it pauses at each floor 3 rows up (three stops) and returns when left
// Boss:     D dragon (32x30, feet on the floor below the mark, facing left); see the dragons option in level()
// Rows: 0 is the top of the screen, 10 is the bottom. Chase stands on row 8 when ground is at row 9.
//
// Design limits (measured with tests/jump_envelope.js at run speed 1.5):
//   full-hold running jump: 4 tiles high, about 4.7 tiles far at the same height
//   standing jump:          3.4 tiles high, about 3.3 tiles far
// So: gaps at most 3 tiles wide, steps up at most 2 tiles, walls facing Chase at most 3 tall.

export function join(segs) {
  const rows = Array.from({ length: 11 }, () => '');
  const starts = [];
  let col = 0;
  for (const seg of segs) {
    if (seg.length !== 11) throw new Error('segment must have 11 rows');
    const w = seg[0].length;
    for (let r = 0; r < 11; r++) {
      if (seg[r].length !== w) throw new Error(`segment row ${r} width ${seg[r].length} != ${w}: ${seg[r]}`);
      rows[r] += seg[r];
    }
    starts.push(col);
    col += w;
  }
  return { rows, starts };
}

// theme: 'overworld' (sky, hills, castle at the end) or 'castle' (black, stone, lava in the pits, gate at the end)
// Extra options (all optional): stopSeconds (Stop Timer for this level), ghostFire { every, untilCol } (random
// flames flying right to left anywhere on screen, every so many frames, while the camera is left of untilCol),
// dragons [{ mode, fireEvery, fireSpeed }] matched left to right to the D marks (mode: 'none' | 'random' | 'hunt').
export function level({ name, segs, startCol = 2, theme = 'overworld', speed = 1.5, ...extra }) {
  const { rows, starts } = join(segs);
  return { name, rows, segmentStarts: starts, startCol, theme, speedZones: [{ col: 0, speed }], ...extra };
}
