import { level } from './format.js';

// Level 1-4: the dragon's keep. A castle approach where stray flames fly in from the right every 5 seconds at any
// height (they pass through everything), then three boss rooms. Each room is three stacked tunnels (2 tiles tall,
// floors on rows 3, 6 and 9) joined by a lift shaft at the start and another in the middle. A dragon sits at the
// right end of one tunnel (drawn at random each attempt) and breathes fire down it: be in another tunnel to pass.
// A quarter of the way in, dragon 2 moves to a random tunnel and dragon 3 to Chase's; both breathe at once so the
// new tunnel is burning in view before the middle lift. The gate is past the third dragon.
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
  // 5: room 1 — the dragon stays where it starts (the D row is only the fallback when tunnels are not random)
  ROOM(2),
  // 6: room 2 — the dragon moves to a random tunnel a quarter of the way in
  ROOM(5),
  // 7: room 3 — the dragon moves to Chase's tunnel a quarter of the way in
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
    { tunnel: 'random', mode: 'none', fireEvery: 150, fireSpeed: 1.3 },
    { tunnel: 'random', mode: 'random', fireEvery: 130, fireSpeed: 1.5 },
    { tunnel: 'random', mode: 'hunt', fireEvery: 110, fireSpeed: 1.7 },
  ],
});
// stray flames stop once the camera reaches the first boss room
L.ghostFire = { every: 300, untilCol: L.segmentStarts[5] };
export default L;
