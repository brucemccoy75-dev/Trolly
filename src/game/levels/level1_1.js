// Level 1-1. Authored as segments of 11 rows; segments are joined left to right.
// Legend (tiles):   # ground top   G ground fill   B brick   ? coin block   M power block (grow/fire)
//                   S star block   H hidden 1-up (invisible)   x hard block   = platform
//                   T pipe top (two in a row make one pipe)   P pipe body   o coin   C castle anchor
// Legend (enemies): w walker (Blob)   j jumper (Hopper)   s turret (straight shot)   z lobber (arcing shot)
// Rows: 0 is the top of the screen, 10 is the bottom. Chase stands on row 8 when ground is at row 9.
// Rule: no wall facing Chase may be taller than 3 tiles (a standing jump clears 3). Taller = a trap.
// Floating blocks go on row 6: two tiles above Chase's feet, so big Chase (30 px) still fits under them.

const SEG = [
  // 0: start — flat, a few coins to learn the jump, first walker arrives on open ground
  [
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '...............H......',
    '..........o.o.o.......',
    '....................w.',
    '######################',
    'GGGGGGGGGGGGGGGGGGGGGG',
  ],
  // 1: first blocks
  [
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....?...B?MB?.......',
    '....................',
    '....................',
    '####################',
    'GGGGGGGGGGGGGGGGGGGG',
  ],
  // 2: pipes of rising height, a walker between them
  [
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
    '..............TT........',
    '......TT......PP........',
    '......PP..w...PP..w.....',
    '########################',
    'GGGGGGGGGGGGGGGGGGGGGGGG',
  ],
  // 3: first pit (2 wide) then a tall pipe
  [
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '..............TT......',
    '..............PP......',
    '..............PP......',
    '####..################',
    'GGGG..GGGGGGGGGGGGGGGG',
  ],
  // 4: coins up high, bricks with hidden goodies, star block; a turret perched on the bricks teaches bump-kills
  [
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
    '......oooo......s.......',
    '....BBBBBBB...B?BSB.....',
    '........................',
    '..w.....................',
    '########################',
    'GGGGGGGGGGGGGGGGGGGGGGGG',
  ],
  // 5: pit (3 wide) with floating platform, then coins
  [
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
    '...........ooo..........',
    '........................',
    '...........===..........',
    '........................',
    '########.......#########',
    'GGGGGGGG.......GGGGGGGGG',
  ],
  // 6: hoppers and a lobber
  [
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
    '..........?......?..........',
    '............................',
    '.....j.........j......z.....',
    '############################',
    'GGGGGGGGGGGGGGGGGGGGGGGGGGGG',
  ],
  // 7: pits (3 wide) with coins between
  [
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '......o.......o........o........',
    '................................',
    '................................',
    '####...####...#####...##########',
    'GGGG...GGGG...GGGGG...GGGGGGGGGG',
  ],
  // 8: back to normal speed: stairs up (1-4), a 2-wide pit, stairs down (3-1).
  // Jump the pit from the top step. Falling in is a death, never a dead end.
  [
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
    '........x...................',
    '.......xx..x................',
    '......xxx..xx...............',
    '.....xxxx..xxx..............',
    '#########..#################',
    'GGGGGGGGG..GGGGGGGGGGGGGGGGG',
  ],
  // 9: final run: walkers, a turret, a power block, then the castle
  [
    '........................................',
    '........................................',
    '........................................',
    '........................................',
    '........................................',
    '........................................',
    '........M...............................',
    '........................................',
    '...w..w.........s.........C.............',
    '########################################',
    'GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG',
  ],
];

function join(segs) {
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

const { rows, starts } = join(SEG);

export default {
  name: '1-1',
  rows,
  segmentStarts: starts,
  startCol: 2,
  // Run speed in px/frame by column; applies from that column onward.
  // One speed for the whole level for now: the mid-level speed-up felt jarring.
  // Zones still work; add { col: starts[n], speed: x } entries to bring them back.
  speedZones: [
    { col: 0, speed: 1.5 },
  ],
};
