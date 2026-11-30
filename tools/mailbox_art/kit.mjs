// Shared sizes and shapes for the mailbox and its archive shelf (tools/mailbox_art.mjs). Frames are rows of key.gpl
// chars, '.' clear. Art px; the hall draws them at half that, logical (ui/mailbox.js MAILBOX_SIZE, SHELF_SIZE).
export const MAILBOX = [20, 32], SHELF = [24, 24];
export const NAMES = ['MAILBOX', 'SHELF_ARCHIVE.0', 'SHELF_ARCHIVE.1', 'SHELF_ARCHIVE.2', 'SHELF_ARCHIVE.3'];
export const SIZES = Object.fromEntries(NAMES.map(n => [n, n === 'MAILBOX' ? MAILBOX : SHELF]));
// Foot (where it stands, bottom centre); the mailbox's seal: the top-left of the red wax seal (COMMIT_SEAL, 8 x 15)
// hung on its front under the slot while letters wait on you (scene.js).
export const ANCHORS = { MAILBOX: { foot: [10, 32], seal: [6, 11] }, SHELF_ARCHIVE: { foot: [12, 24] } };

export const grid = (w, h, f) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => f(x, y) ?? '.').join(''));
// Lays rows (a picture, '.' clear) over a frame at (x, y).
export const over = (rows, pic, x, y) => rows.map((r, j) => (j < y || j >= y + pic.length ? r
  : [...r].map((c, i) => (i >= x && i < x + pic[j - y].length && pic[j - y][i - x] !== '.' ? pic[j - y][i - x] : c)).join('')));

// The cabinet: a wooden case (L lit, w wood, W its dark back) on the floor, two rows of three pigeonholes, the
// top 4 rows clear for the scroll laid on it when full. Holes: x0 of each, the rows of each tier.
export const HOLES_X = [2, 9, 16], TOP = [7, 12], LOW = [16, 20]; // 6 px wide; the top tier 6 rows, the low 5
export const cabinet = () => grid(24, 24, (x, y) => {
  if (y < 4) return null;
  if (x === 0 || x === 23 || y === 4 || y === 23) return 'k';
  if (y === 5 || y === 14) return 'L';
  if (y === 6 || y === 13 || y === 15 || y === 21) return 'k';
  if (y === 22) return 'W';
  if (x === 1) return 'L';
  if (x === 22 || x === 8 || x === 15) return 'w';
  return y === 7 || y === 16 ? 'n' : 'W'; // the hole's back, its top row in shadow
});
// A scroll lying in a hole, seen from its side: 6 x 2, parchment over its shade, a red ribbon (x) on every other one.
export const roll = tie => [tie ? 'ppxppP' : 'pppppP', 'PPxPPk'.replace('x', tie ? 'x' : 'P')];
// The holes' slots, filled in this order: the low tier first, hole by hole, bottom up; then the top tier. 15 in all.
export const SLOTS = [...HOLES_X.flatMap(x => [LOW[1] - 1, LOW[1] - 3].map(y => [x, y])), ...HOLES_X.flatMap(x => [TOP[1] - 1, TOP[1] - 3, TOP[1] - 5].map(y => [x, y]))];
export const shelf = (n, crown = false) => {
  let rows = cabinet();
  SLOTS.slice(0, n).forEach(([x, y], i) => { rows = over(rows, roll(i % 2 === 0), x, y); });
  // full: a sealed scroll laid across the top, its red wax disc at the middle
  if (crown) rows = over(rows, ['..kkkkkkkkkkkkkkkkkk..', '.kppppppppp((pppppppk.', '.kPPPPPPPPP)(PPPPPPPk.', '..kkkkkkkkkkkkkkkkkk..'], 1, 0);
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
