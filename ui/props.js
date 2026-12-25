// Static prop placement of the flat hall: the measured layout (PROPS) and where each prop stands in a hall of any size
// (propsOf). Shared by scene.js (drawing), isohall.js, overlay.js and the tests.
import { WALL, WALL_DY, channelsOf } from './layout.js';

// Props that stand on the floor and get a contact shadow (depth.js); the rest hangs on a wall or lies flat.
export const STANDING = new Set(['SHELF', 'SHELF_B', 'CRATE', 'BRAZIER', 'THRONE', 'COGITATOR', 'RECAFF', 'TABLE', 'BENCH', 'LORD_DESK', 'PAPER_STACK', 'BOOKS', 'COG_MECH']);

// Static props [map, x, y] on the measured hall (layout.js: 346x226, 40 px wall), by what they move with as the scene
// grows (hallOf): w the scriptorium's west end, c its centre (gate, cogitator bank: + dx), e its east wall (+ sw - 200),
// *b also its bottom wall (+ hy), f the floor between the desks (repeated across and down the hall),
// r the right column (+ ox), s the sanctum by its top wall (+ ox, + sd), sb by its bottom wall (+ ox, + sb).
// w, c, e, f, r stand on the floor below the back wall (+ WALL_DY), except what hangs on that wall (hung()).
// A BANNER on the back wall becomes the full-height HANGING (wallArt). None may sit under a queue slot (layout.test.mjs, propsOf).
export const PROPS = {
  w: [['SHELF', 6, 19], ['PAPER_STACK', 10, 8], ['PAPER_STACK', 18, 10], ['SCROLL_PILE', 22, 13],
    ['SHELF', 40, 19], ['BOOKS', 44, 11], ['PAPER_STACK', 58, 8], ['LOOSE_A', 66, 15]],
  c: [['BANNER', 98, 10], ['COGITATOR', 116, 2], ['CANDLES', 100, 44], ['CENSER', 94, 7]],
  e: [['CENSER', 196, 60], ['LOOSE_A', 190, 92], ['LOOSE_B', 196, 172]],
  wb: [['CRATE', 12, 190], ['SCROLL_PILE', 30, 188], ['PAPER_STACK', 19, 204], ['BOOKS', 8, 206]],
  cb: [['BRAZIER', 72, 211], ['BRAZIER', 118, 211], ['LOOSE_A', 120, 190], ['SCROLL_PILE', 78, 187]], // the gate's braziers (actors.js braziers)
  eb: [['LOOSE_B', 150, 212], ['LOOSE_A', 186, 186]],
  f: [['SCROLL_PILE', 58, 98], ['PAPER_STACK', 92, 92], ['PAPER_STACK', 99, 95], ['LOOSE_A', 46, 104], ['LOOSE_B', 140, 104],
    ['SCROLL_PILE', 160, 98], ['PAPER_STACK', 54, 132], ['PAPER_STACK', 61, 136], ['BOOKS', 76, 140],
    ['LOOSE_B', 8, 160], ['SCROLL_PILE', 150, 140], ['PAPER_STACK', 176, 128], ['LOOSE_A', 104, 160]],
  r: [['RECAFF', 214, 22], ['SHELF', 236, 19], ['PAPER_STACK', 240, 8], ['BOOKS', 250, 11], ['PAPER_STACK', 260, 9],
    ['BANNER', 274, 10], ['CRATE', 318, 28], ['CRATE', 320, 80], ['PAPER_STACK', 322, 44], ['PAPER_STACK', 329, 48],
    ['SCROLL_PILE', 238, 78], ['LOOSE_B', 236, 64], ['LOOSE_A', 244, 94]],
  s: [['COG_MECH', 267, 110], ['BANNER', 236, 112], ['BANNER', 306, 112], ['THRONE', 268, 124],
    ['CANDLES', 250, 136], ['CANDLES', 292, 136], ['PAPER_STACK', 246, 140], ['PAPER_STACK', 300, 142],
    ['LORD_DESK', 254, 150], ['SEAL', 260, 162], ['SEAL', 286, 162], ['BOOKS', 316, 164], ['PAPER_STACK', 326, 178]],
  sb: [['SCROLL_PILE', 306, 200], ['LOOSE_A', 244, 206], ['LOOSE_B', 300, 214], ['BRAZIER', 224, 196], ['BRAZIER', 320, 196]],
};
// The two paper stacks beside the throne and the right banner make way for the mailbox and its bookcase while the hall
// keeps their corner (hall.mailbox; mailbox.js mailboxSpots).
const MAILBOX_MAKES_WAY = new Set(PROPS.s.filter(([n, x, y]) => (n === 'PAPER_STACK' && y < 150) || (n === 'BANNER' && x === 306)));
// The scriptorium's back wall west and east of its centre group (window, banner, cogitator: 78..198 + dx) gets
// alcoves as the hall widens, 40 px each, windows and shelves by turns, centred in each stretch.
function alcoves(from, to) {
  const n = Math.floor((to - from) / 40), x0 = from + Math.floor((to - from - 40 * n) / 2);
  return Array.from({ length: n }, (_, i) => ({ x: x0 + 40 * i, win: i % 2 === 0 }));
}
// On the back wall: a banner, a censer, by their measured y, above the old wall (WALL - WALL_DY: the pre-shift
// height PROPS was measured against, layout.js). A new wall prop hung here must be added to this name list too.
export const hung = (name, y) => (name === 'BANNER' || name === 'CENSER' || name === 'HONOURS') && y < WALL - WALL_DY;
// The back walls' window and hangings: the tall gothic window and the full-height hanging, unless the theme redraws
// the short ones (WINDOW, BANNER) without tall ones of its own; then the short ones, as before, at their old place.
// win: the window's frame, drawn at (x + winDx, WIN_Y) for a 16 px window slot x (propsOf windows), its glass ending
// at winBottom (lighting.js starts the beams there).
const HANG_Y = WALL - 56; // a hanging's top: its brass rod under the pipe, its fringe just above the wall foot
// The Hall of Honours plaque (36 x 48) in an alcove: centred, its foot 2 px over the wall foot.
const HONOURS_AT = a => [a.x + 2, WALL - 6 - 48];
// Where the plaque hangs in this hall ([x, y] of its top-left), or null when the hall has no alcove.
export const honoursAt = hall => propsOf(hall).props.find(p => p[0] === 'HONOURS')?.slice(1, 3) ?? null;
// Everything static that depends on the scene's size, once per size: props (placed), windows (x of each 16 px
// window slot, top at WIN_Y, lighting.js casts their beams), vertical coolant channels. A back-wall banner (12 px,
// top at y 10) is listed as the HANGING (13 px) centred on it; drawStatic puts the banner back for a theme without
// tall hangings (wallArt).
const asHanging = x => ['HANGING', x - 0.5, HANG_Y];
// The west wing's back wall (its first room's, layout.js wingHall): two windows, a shelf alcove (the second shelf
// design) and a hanging between them, all west of the room's corridor (WING_CX).
export const wingFurniture = ({ rooms }) => (rooms.length ? {
  props: [['SHELF', 34, 19 + WALL_DY, 1], ['PAPER_STACK', 38, 8 + WALL_DY], ['BOOKS', 48, 11 + WALL_DY], ['PAPER_STACK', 58, 9 + WALL_DY], asHanging(80)],
  windows: [10, 98],
} : { props: [], windows: [] });
const furnished = new Map();
export function propsOf(hall) {
  const key = hall.key ?? `${hall.w}x${hall.baseH}:${hall.bays}`;
  let F = furnished.get(key);
  if (F) return F;
  if (furnished.size > 8) furnished.clear();
  if (hall.wx) { // a west wing (layout.js hallOf): the hall's own, moved east with the scriptorium, then the wing's back
    // wall (its first room's): two windows, a shelf alcove and a hanging between them, west of the room's corridor
    const B = propsOf(hall.base), X = hall.wx, W = wingFurniture(hall);
    F = { props: B.props.map(([name, x, ...more]) => [name, x + X, ...more]), // the wing's props: drawWing (flat view only)
      windows: [...B.windows.map(x => x + X), ...W.windows], channels: B.channels.map(x => x + X) };
    furnished.set(key, F);
    return F;
  }
  if (hall.sanct) { F = mirrorProps(hall); furnished.set(key, F); return F; }
  const { sw, dx, ox, sd, sb, hy } = hall, ex = sw - 200, D = WALL_DY;
  const move = (list, mx, my) => list.map(([name, x, y]) => (!hung(name, y) ? [name, x + mx, y + my] : name === 'BANNER' ? asHanging(x + mx) : [name, x + mx, y]));
  const props = [...move(PROPS.w, 0, D), ...move(PROPS.c, dx, D), ...move(PROPS.e, ex, D),
    ...move(PROPS.wb, 0, hy), ...move(PROPS.cb, dx, hy), ...move(PROPS.eb, ex, hy),
    ...move(PROPS.r, ox, D), ...move(hall.mailbox ? PROPS.s.filter(p => !MAILBOX_MAKES_WAY.has(p)) : PROPS.s, ox, sd), ...move(PROPS.sb, ox, sb)];
  // Floor clutter: again every 200 px across (clear of the corridor), its second slot row's again on every further row.
  for (let i = 0; 200 * i < sw - 30; i++) for (let j = 0; j < hall.rows - 1; j++) {
    for (const [name, x, y] of PROPS.f) if ((j === 0 || y >= 120) && (i === 0 || x + 200 * i < sw - 24)) props.push([name, x + 200 * i, y + D + 64 * j]);
  }
  // Refectory canteen rows: a bench either side of each table (hallOf().refectory sits on the south ones, three a bench).
  for (let k = 0; k < hall.refectory.length / 3; k++) {
    const y = 50 + D + 26 * k;
    props.push(['BENCH', 262 + ox, y - 6], ['TABLE', 262 + ox, y], ['BENCH', 262 + ox, y + 12]);
  }
  const windows = [78 + dx, 292 + ox];
  // The first alcove (west-most) holds the Hall of Honours plaque instead of its window and hanging (overlay.js writes
  // the week's marks over it); a narrow hall has no alcove, so no plaque.
  for (const [i, a] of [...alcoves(76, 76 + dx), ...alcoves(200 + dx, sw - 2)].entries()) {
    if (!i) props.push(['HONOURS', ...HONOURS_AT(a)]);
    else if (a.win) { windows.push(a.x + 6); props.push(asHanging(a.x + 26)); }
    else props.push(['SHELF', a.x + 4, 19 + D], ['PAPER_STACK', a.x + 8, 8 + D], ['BOOKS', a.x + 18, 11 + D], ['PAPER_STACK', a.x + 28, 9 + D]);
  }
  // every other back-wall hanging and shelf, west to east, is the second design (wallArt hangB, shelfB): a 4th element, alt.
  // The plaque counts as the hanging its alcove gave up, so no other hanging changes design.
  for (const n of ['HANGING', 'SHELF']) props.filter(p => p[0] === n || (n === 'HANGING' && p[0] === 'HONOURS')).sort((a, b) => a[1] - b[1]).forEach((p, i) => { if (i % 2 && p[0] === n) p.push(1); });
  const channels = channelsOf(dx, sw);
  F = { props, windows, channels };
  furnished.set(key, F);
  return F;
}

// The mirror hall (the rooms plan, layout.js mirrorHall): the west wall's shelves, the gate's group, the Sanctum's furniture round
// the Magos (PROPS.s inside the column only); no cogitator bank, refectorium, recaff or floor clutter (no clutter in a
// room). The back wall: the hangings either side of the Magos, alcoves west and east of the column.
const SANCT_PROPS = new Set(['COG_MECH', 'BANNER', 'THRONE', 'CANDLES', 'LORD_DESK', 'SEAL']);
function mirrorProps(hall) {
  const { sw, dx, ox, sd, hy, sanct, magos } = hall, D = WALL_DY;
  const move = (list, mx, my) => list.map(([name, x, y]) => [name, x + mx, y + my]);
  const props = [...move(PROPS.w, 0, D), ...move(PROPS.wb, 0, hy), ...move(PROPS.cb, dx, hy), ...move(PROPS.eb, sw - 200, hy),
    ...move(PROPS.s.filter(([name]) => SANCT_PROPS.has(name)), ox, sd), asHanging(magos.x - 34), asHanging(magos.x + 21)];
  const windows = [magos.x - 8];
  for (const [i, a] of [...alcoves(76, sanct.x0 - 6), ...alcoves(sanct.x1 + 6, sw - 2)].entries()) {
    if (!i) props.push(['HONOURS', ...HONOURS_AT(a)]);
    else if (a.win) { windows.push(a.x + 6); props.push(asHanging(a.x + 26)); }
    else props.push(['SHELF', a.x + 4, 19 + D], ['PAPER_STACK', a.x + 8, 8 + D], ['BOOKS', a.x + 18, 11 + D], ['PAPER_STACK', a.x + 28, 9 + D]);
  }
  for (const n of ['HANGING', 'SHELF']) props.filter(p => p[0] === n || (n === 'HANGING' && p[0] === 'HONOURS')).sort((a, b) => a[1] - b[1]).forEach((p, i) => { if (i % 2 && p[0] === n) p.push(1); });
  return { props, windows, channels: [] }; // no floor channel: a room's floor is its own, nothing runs through it
}
