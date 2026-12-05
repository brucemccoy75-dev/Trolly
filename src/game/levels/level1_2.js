import { level } from './format.js';

// Level 1-2: the castle. Black sky, stone floor, lava in every pit, elevators over the lava.
// Row 0 is a stone ceiling (decorative: Chase's best jump tops out at row 4).
// Legend in format.js. Elevators (v) ride 2 tiles up and down from the mark; movers (h) slide 2 tiles each way.
const SEG = [
  // 0: start — a quiet stretch to show the look, a power-up block, a hopper, coins up by the ceiling
  [
    'xxxxxxxxxxxxxxxxxxxxxx',
    '......................',
    '......................',
    '......................',
    '......................',
    '..........ooo.........',
    '.............M........',
    '......................',
    '..............j.......',
    '######################',
    'GGGGGGGGGGGGGGGGGGGGGG',
  ],
  // 1: first lava pool (5 wide) with one elevator in the middle. Hop on, ride, hop off.
  [
    'xxxxxxxxxxxxxxxxxxxxxxxx',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
    '......v.................',
    '........................',
    '#####.....##############',
    'GGGGG.....GGGGGGGGGGGGGG',
  ],
  // 2: steps up to a lobber, bricks with coins, a hidden 1-up, steps down
  [
    'xxxxxxxxxxxxxxxxxxxxxxxxxx',
    '..........................',
    '..........................',
    '..........................',
    '..............H...........',
    '............oooo..........',
    '....z......BBBBBB.........',
    '...xx.....................',
    '..xxx...............xx....',
    '##########################',
    'GGGGGGGGGGGGGGGGGGGGGGGGGG',
  ],
  // 3: the long lava pool (9 wide): two elevators, out of phase, with a stone pillar between; a power-up on the far bank
  [
    'xxxxxxxxxxxxxxxxxxxxxxxxxx',
    '..........................',
    '..........................',
    '..........................',
    '..........................',
    '..........................',
    '..........v..........M....',
    '.....v..............o.....',
    '..............x...........',
    '####..........x...########',
    'GGGG..........x...GGGGGGGG',
  ],
  // 4: a horizontal mover across 7 tiles of lava, then a turret on a ledge
  [
    'xxxxxxxxxxxxxxxxxxxxxxxxxx',
    '..........................',
    '..........................',
    '..........................',
    '..........................',
    '..........................',
    '..........................',
    '......h...........s.......',
    '..................xx......',
    '####.......###############',
    'GGGG.......GGGGGGGGGGGGGGG',
  ],
  // 5: pillars over lava, 2-wide gaps, a hopper and a lobber on the wide ones, a power-up over the wide island
  [
    'xxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
    '............M...............',
    '............................',
    '..........j............z....',
    '###..###..######..###..#####',
    'GGG..GGG..GGGGGG..GGG..GGGGG',
  ],
  // 6: last run to the gate
  [
    'xxxxxxxxxxxxxxxxxxxx',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '..w.........C.......',
    '####################',
    'GGGGGGGGGGGGGGGGGGGG',
  ],
];

export default level({ name: '1-2', segs: SEG, startCol: 2, theme: 'castle', speed: 1.5 });
