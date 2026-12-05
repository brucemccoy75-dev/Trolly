import { level } from './format.js';

// Level 1-4: the dragon's keep. A castle approach where stray flames fly in from the right every 5 seconds at any
// height (they pass through everything), then three boss rooms. Each room is three stacked tunnels (2 tiles tall,
// floors on rows 3, 6 and 9) joined by a lift shaft at the start and another in the middle. A dragon sits at the
// right end of one tunnel and breathes fire down it: be in another tunnel to pass. Dragon 2 moves to a random other
// tunnel when Chase passes the middle shaft; dragon 3 moves to Chase's tunnel. The gate is past the third dragon.
// Legend in format.js.
// A room is 44 columns: start shaft at columns 1-3, middle shaft at 21-23, the dragon at column 41. The long halls
// give the fire time to be seen coming. Each tunnel holds a few coins.
const ROOM = (dragonRow) => {
  const rows = [
    'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    '............................................',
    '........ooo..............ooo................',
    'x...xxxxxxxxxxxxxxxxx...xxxxxxxxxxxxxxxxxxxx',
    '............................................',
    '.............ooo..............ooo...........',
    'x...xxxxxxxxxxxxxxxxx...xxxxxxxxxxxxxxxxxxxx',
    '............................................',
    '.L......ooo..........L.......ooo............',
    '############################################',
    'GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG',
  ];
  const r = rows[dragonRow].split(''); r[41] = 'D'; rows[dragonRow] = r.join('');
  return rows;
};

const SEG = [
  // 0: the way in — coins, a power-up, a walker. Flames start flying in here.
  [
    'xxxxxxxxxxxxxxxxxxxxxxxx',
    '........................',
    '........................',
    '........................',
    '........................',
    '.........ooo............',
    '..........M.............',
    '........................',
    '................w.......',
    '########################',
    'GGGGGGGGGGGGGGGGGGGGGGGG',
  ],
  // 1: lava pool with an elevator, then a turret on a ledge
  [
    'xxxxxxxxxxxxxxxxxxxxxxxx',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
    '..................s.....',
    '.......v..........xx....',
    '........................',
    '######.....#############',
    'GGGGGG.....GGGGGGGGGGGGG',
  ],
  // 2: a hopper, bricks with a power-up in the middle and a hidden 1-up above, a lobber on steps
  [
    'xxxxxxxxxxxxxxxxxxxxxxxxxx',
    '..........................',
    '..........................',
    '..............H...........',
    '..........................',
    '...........oooo...........',
    '..........BBBMBB.....z....',
    '....................xx....',
    '......j.............xx....',
    '##########################',
    'GGGGGGGGGGGGGGGGGGGGGGGGGG',
  ],
  // 3: pillars over lava, a walker on the wide one
  [
    'xxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
    '..........w.................',
    '###..###..######..###..#####',
    'GGG..GGG..GGGGGG..GGG..GGGGG',
  ],
  // 4: a last power-up before the rooms
  [
    'xxxxxxxxxxxxxxxx',
    '................',
    '................',
    '................',
    '................',
    '................',
    '.......M........',
    '................',
    '................',
    '################',
    'GGGGGGGGGGGGGGGG',
  ],
  // 5: room 1 — dragon in the top tunnel, stays put
  ROOM(2),
  // 6: room 2 — dragon in the middle tunnel, moves to another when Chase passes the middle shaft
  ROOM(5),
  // 7: room 3 — dragon in the bottom tunnel, moves to Chase's tunnel at the middle shaft
  ROOM(8),
  // 8: the tunnels end, drop to the floor, the gate
  [
    'xxxxxxxxxxxxxxxxxxxxxx',
    '......................',
    '......................',
    'xxx...................',
    '......................',
    '......................',
    'xxx...................',
    '......................',
    '..............C.......',
    '######################',
    'GGGGGGGGGGGGGGGGGGGGGG',
  ],
];

const L = level({
  name: '1-4', segs: SEG, startCol: 2, theme: 'castle', speed: 1.5,
  stopSeconds: 14,
  dragons: [
    { mode: 'none', fireEvery: 110, fireSpeed: 2.0 },
    { mode: 'random', fireEvery: 90, fireSpeed: 2.4 },
    { mode: 'hunt', fireEvery: 70, fireSpeed: 2.8 },
  ],
});
// stray flames stop once the camera reaches the first boss room
L.ghostFire = { every: 300, untilCol: L.segmentStarts[5] };
export default L;
