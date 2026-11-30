// Shared sizes and shapes for the mailbox and its archive shelf (tools/mailbox_art.mjs). Frames are rows of key.gpl
// chars, '.' clear. Art px; the hall draws them at half that, logical (ui/mailbox.js MAILBOX_SIZE, SHELF_SIZE).
export const MAILBOX = [20, 32], SHELF = [32, 64];
export const NAMES = ['MAILBOX', 'SHELF_ARCHIVE.0', 'SHELF_ARCHIVE.1', 'SHELF_ARCHIVE.2', 'SHELF_ARCHIVE.3'];
export const SIZES = Object.fromEntries(NAMES.map(n => [n, n === 'MAILBOX' ? MAILBOX : SHELF]));
// Foot (where it stands, bottom centre); the mailbox's seal: the top-left of the red wax seal (COMMIT_SEAL, 8 x 15)
// hung on its front under the slot while letters wait on you (scene.js).
export const ANCHORS = { MAILBOX: { foot: [10, 32], seal: [6, 11] }, SHELF_ARCHIVE: { foot: [16, 64] } };

export const grid = (w, h, f) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => f(x, y) ?? '.').join(''));
// Lays rows (a picture, '.' clear) over a frame at (x, y).
export const over = (rows, pic, x, y) => rows.map((r, j) => (j < y || j >= y + pic.length ? r
  : [...r].map((c, i) => (i >= x && i < x + pic[j - y].length && pic[j - y][i - x] !== '.' ? pic[j - y][i - x] : c)).join('')));

// The archive: a tall wooden bookcase (L lit, w wood, W its dark back) standing on the floor, up to the top of the
// sanctum's wall: four tiers of three pigeonholes over a drawer with a brass pull, the top 4 rows clear for the scroll
// laid on it when full. Holes: x0 of each (8 wide), the first and last rows of each tier.
export const HOLE_W = 8, HOLES_X = [3, 12, 21], TIERS = [[7, 15], [19, 27], [31, 39], [43, 51]];
const DRAWER = [54, 59];
export const cabinet = () => grid(32, 64, (x, y) => {
  if (y < 4) return null;
  if (x === 0 || x === 31 || y === 4 || y === 63) return 'k';
  if (y === 5) return 'L';
  if (y === 6 || y === 60) return 'k';
  if (y >= 61) return 'W'; // the plinth
  if (x === 1) return 'L';
  if (y >= DRAWER[0] && y <= DRAWER[1]) { // the drawer: a panel with a brass pull
    if (y === DRAWER[0] || y === DRAWER[1] || x === 2 || x === 29) return 'k';
    if (y === 57 && x >= 13 && x <= 18) return x === 13 || x === 18 ? 'G' : 'g';
    return y === 55 ? 'L' : 'w';
  }
  const tier = TIERS.find(([t0, t1]) => y >= t0 && y <= t1);
  if (!tier) return y === tier ? 'k' : TIERS.some(([, t1]) => y === t1 + 2) ? 'L' : 'k'; // the boards between tiers
  if (!HOLES_X.some(h => x >= h && x < h + HOLE_W)) return x === 30 ? 'W' : 'w'; // the uprights
  return y === tier[0] ? 'n' : 'W'; // the hole's back, its top row in shadow
});
// A scroll lying in a hole, seen from its side: 8 x 2, parchment over its shade, a red ribbon (x) on every other one.
export const roll = tie => [tie ? 'pppxpppP' : 'pppppppP', tie ? 'PPPxPPPk' : 'PPPPPPPk'];
// The holes' slots, filled in this order: the lowest tier first, hole by hole, bottom up (four scrolls a hole); then
// the tier above. 48 in all.
export const SLOTS = [...TIERS].reverse().flatMap(([, t1]) => HOLES_X.flatMap(x => [1, 3, 5, 7].map(d => [x, t1 - d])));
export const shelf = (n, crown = false) => {
  let rows = cabinet();
  SLOTS.slice(0, n).forEach(([x, y], i) => { rows = over(rows, roll(i % 2 === 0), x, y); });
  // full: a sealed scroll laid across the top, its red wax disc at the middle
  if (crown) rows = over(rows, ['..kkkkkkkkkkkkkkkkkkkkkkkkk..', '.kpppppppppppp((pppppppppppk.', '.kPPPPPPPPPPPP)(PPPPPPPPPPPk.', '..kkkkkkkkkkkkkkkkkkkkkkkkk..'], 1, 0);
  return rows;
};

// A pillar post box: a brass-capped dome, a letter slot (n) under its lip, a cast-iron body (l lit edge, M shade) with a
// brass cog boss, a brass band and a stepped iron plinth on the floor. 20 x 32: the body 16 wide, outline included.
export const mailbox = () => [
  '......kkkkkkkk......',
  '....kkhhhhhhhhkk....',
  '...khhggggggggGGk...',
  '..khgggggggggggGGk..',
  '..kggggggggggggGGk..',
  '.kkkkkkkkkkkkkkkkkk.',
  '..kmmmmmmmmmmmmmMk..',
  '..klllllllllllllMk..',
  '..knnnnnnnnnnnnnnk..',
  '..kMMMMMMMMMMMMMMk..',
  '..kmmmmmmmmmmmmmMk..',
  '..klmmmmmmmmmmmmMk..',
  '..klmmmmmmmmmmmmMk..',
  '..klmmmmmggmmmmmMk..',
  '..klmmmmghhGmmmmMk..',
  '..klmmmghkkhGmmmMk..',
  '..klmmmgkhhkGmmmMk..',
  '..klmmmmGhhGmmmmMk..',
  '..klmmmmmGGmmmmmMk..',
  '..klmmmmmmmmmmmmMk..',
  '..klmmmmmmmmmmmmMk..',
  '..klmmmmmmmmmmmmMk..',
  '..klmmmmmmmmmmmmMk..',
  '..klmmmmmmmmmmmmMk..',
  '..klmmmmmmmmmmmmMk..',
  '..kmmmmmmmmmmmmmMk..',
  '.kkkkkkkkkkkkkkkkkk.',
  '.khggggggggggggGGGk.',
  '.kkkkkkkkkkkkkkkkkk.',
  'kmllllllllllllllMMMk',
  'kmmmmmmmmmmmmmmMMMMk',
  'kkkkkkkkkkkkkkkkkkkk',
];
