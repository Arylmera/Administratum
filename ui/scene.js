import { blit, sprite, half, rect, MAPS, MAGOS, MAGOS_AT, PROP_AT, RES, ROOM, SHEET_OF } from './sprites.js';
import { T, onTheme, themed, hexA } from './theme.js';
import { tile, roomAt, halfOf } from './room.js';
import { WIN_Y, wallArt } from './wallart.js';

const I = T.ink; // every colour drawn here, by name (theme.js)
// Anchors of the active theme's art (sprites.js PROP_AT), rebuilt on a theme change: fromArt() at the end.
let DESK_AT, LECTERN_AT, CONSOLE_AT, ROOMCOG_AT, SK, PAPER;
import { hallOf, WALL, WALL_DY, zonesOf, wingZones, WING_W, WING_DIV, channelsOf, mainSpots, scribeSpots } from './layout.js';
import { lampsAt, scribeLampsAt, lampLights, LENS } from './cilamp.js';
import { mailboxDrawn } from './mailbox.js';
import { drawActor, bodyOf, isWorking, isStale, BURN_S, PUFF_S, FX_S, PICK_S, LAMP_S } from './actors.js';
import { screenRows, isGlass, workKind } from './liveliness.js';
import { AMOUNT } from './ambience.js';
import { drawClouds } from './backwall.js';
import { FLOOR, zonesOfStrip } from './strip.js';
import { tintOf } from './rooms.js';
import { COL_W } from './column.js';
import { carY, doorsOf as liftDoors } from './lift.js';
import { settings } from './settings.js';
import { shadowOf, contactShadow, castShadow, casterOf, drawAO, FLY_H } from './depth.js';

const BIN = '0100000101110110011001010010000001001111011011010110111001101001';

// Half-pixel detail: 0.5 logical = 1 art px (the background canvas is drawn at RES). The room's structure is tiles
// (room.js, ui/art/room-*.png); what stays drawn here is weathering and effects, in theme colours.

// Static props [map, x, y] on the measured hall (layout.js: 346x226, 40 px wall), by what they move with as the scene
// grows (hallOf): w the scriptorium's west end, c its centre (gate, cogitator bank: + dx), e its east wall (+ sw - 200),
// *b also its bottom wall (+ hy), f the floor between the desks (repeated across and down the hall),
// r the right column (+ ox), s the sanctum by its top wall (+ ox, + sd), sb by its bottom wall (+ ox, + sb).
// w, c, e, f, r stand on the floor below the back wall (+ WALL_DY), except what hangs on that wall (hung()).
// A BANNER on the back wall becomes the full-height HANGING (wallArt). None may sit under a queue slot (layout.test.mjs, propsOf).
const PROPS = {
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
export { WIN_Y, wallArt }; // re-exported from ./wallart.js: layout.test.mjs still imports them from here
// Everything static that depends on the scene's size, once per size: props (placed), windows (x of each 16 px
// window slot, top at WIN_Y, lighting.js casts their beams), vertical coolant channels. A back-wall banner (12 px,
// top at y 10) is listed as the HANGING (13 px) centred on it; drawStatic puts the banner back for a theme without
// tall hangings (wallArt).
const asHanging = x => ['HANGING', x - 0.5, HANG_Y];
// The west wing's back wall (its first room's, layout.js wingHall): two windows, a shelf alcove (the second shelf
// design) and a hanging between them, all west of the room's corridor (WING_CX).
const wingFurniture = ({ rooms }) => (rooms.length ? {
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

// Props that stand on the floor and get a contact shadow (depth.js); the rest hangs on a wall or lies flat.
export const STANDING = new Set(['SHELF', 'SHELF_B', 'CRATE', 'BRAZIER', 'THRONE', 'COGITATOR', 'RECAFF', 'TABLE', 'BENCH', 'LORD_DESK', 'PAPER_STACK', 'BOOKS', 'COG_MECH']);
// The scriptorium is 0..sw, its east wall sw..rx, the right column rx..w (refectorium 0..split - 10, a wall, the
// sanctum split..baseH); bays (dy) extend the scriptorium below baseH, the right column then gets a plain wall.
// A west wing (layout.js hallOf wx): the hall without it, moved east, then the wing (drawWing).
// rooms: the custom rooms' open cells (layout.js zonesOf, Z.open): their floor right over the tiles, under everything else.
export function drawStatic(g, daylight, hall = hallOf(0), rooms = []) {
  if (hall.wx) { g.save(); g.translate(hall.wx, 0); drawStatic(g, daylight, hall.base, rooms); g.restore(); drawWing(g, hall, daylight); return; }
  if (hall.sanct) return drawMirror(g, daylight, hall, rooms);
  const { w, h, sw, rx, ox, dx, sd, sb, hy, split, baseH } = hall, ex = sw - 200, D = WALL_DY;
  const { props, windows, channels } = propsOf(hall);
  const d0 = 150 + sd, d1 = 186 + sd; // the sanctum's door in the east wall
  tile(g, 'wall', 0, 0, sw, WALL); tile(g, 'wall foot', 0, WALL - 4, sw, 4);
  tile(g, 'floor', 0, WALL, sw, h - WALL);
  for (const Z of rooms) zoneFloor(g, Z); // the lowest layer: channels, clutter and props over it
  tile(g, 'wall east', rx, 0, 138, WALL); tile(g, 'wall foot', rx, WALL - 4, 138, 4);
  tile(g, 'floor', rx, WALL, 138, split - 10 - WALL);
  tile(g, 'wall dark', rx, split - 10, 138, 10);
  tile(g, 'wall sanctum', rx, split, 138, 30); tile(g, 'wall dark', rx, split + 26, 138, 4);
  tile(g, 'sanctum floor', rx, split + 30, 138, baseH - split - 30);
  tile(g, 'wall dark', sw, 0, 8, d0); tile(g, 'wall dark', sw, d1, 8, h - d1); tile(g, 'sanctum passage', sw, d0, 8, 36);
  if (hall.dy) bayWall(g, hall);

  for (let j = 0; j < hall.rows; j++) tile(g, 'channel h', 0, D + (j ? 118 + 64 * j : 116), sw, 2); // under each slot row
  for (const x of channels) tile(g, 'channel v', x, WALL, 2, h - WALL);
  for (const Z of rooms) zoneName(g, Z); // over the channels, under the clutter and the props
  for (let k = 1; k <= hall.bays; k++) bayArch(g, 56 + D + 64 * (hall.rows - hall.bays + k - 1), sw);

  tile(g, 'pipe h', 0, 4, sw); tile(g, 'pipe h', rx, 4, 138);
  [20, 64, 110, 150, 190].forEach(x => tile(g, 'fitting h', x, 3));
  for (let x = 230; x < sw - 6; x += 40) tile(g, 'fitting h', x, 3);
  [230, 280, 330].forEach(x => tile(g, 'fitting h', x + ox, 3));
  tile(g, 'pipe v', sw + 3, 0, 3, d0); tile(g, 'pipe v', sw + 3, d1, 3, h - d1);
  [36, 74, 112].forEach(y => tile(g, 'fitting v', sw + 2, y + D));
  for (let y = 150 + D; y < d0 - 4; y += 38) tile(g, 'fitting v', sw + 2, y);
  tile(g, 'pipe v', 144 + dx, 7, 3, WALL - 11); tile(g, 'pipe v', 194 + dx, 7, 3, WALL - 11); // down to the wall foot
  const scratch = (x, i) => {
    const sh = 10 + (i * 7) % 18;
    rect(g, x, 7, 0.5, sh, I.scratch); rect(g, x + 0.5, 7, 0.5, sh, I.scratchSheen); rect(g, x, 7 + sh - 1, 2, 1, I.scratch);
  };
  [8, 26, 50, 74, 96, 128, 150, 172, 196].forEach((x, i) => { for (let k = 0; x + 200 * k < sw - 2; k++) scratch(x + 200 * k, i + k); });
  scratch(220 + ox, 9);
  // Binary cant: 1-art-px glyphs (ones tall, zeros a dot), one per logical px.
  g.fillStyle = I.cant;
  [[2, WALL - 8, sw - 2], [74, WALL - 2, sw - 2], [rx + 2, WALL - 8, w - 2], [rx + 2, split - 5, w - 2]].forEach(([x, y, end]) => {
    for (let i = 0; x + i < end; i++) g.fillRect(x + i, y, 0.5, BIN[(i + x) % BIN.length] === '1' ? 1 : 0.5);
  });
  [[60, 104 + D, 14, 1], [73, 104 + D, 1, 6], [120 + dx, 204 + hy, 1, 12]].forEach(([x, y, cw, ch]) => rect(g, x, y, cw, ch, I.scratch)); // cracks
  [[30, 120 + D, 18, 8], [146 + ex, 186 + hy, 8, 6], [270 + ox, 196 + sb, 14, 6]].forEach(([x, y, cw, ch]) => rect(g, x, y, cw, ch, I.grime));

  const glass = daylight ? I.windowDay : I.windowNight, art = wallArt();
  windows.forEach(x => blit(g, art.win, x + art.winDx, WIN_Y, glass));
  [210 + ox, 334 + ox].forEach(x => { // the sanctum's pillars
    tile(g, 'pillar', x, split - 2, 10, baseH - split + 2);
    tile(g, 'pipe v', x + 3, split - 2, 3, baseH - split + 2);
    for (let y = split + 14; y < baseH - 24; y += 36) blit(g, MAPS.GAUGE, x + 2, y);
  });
  tile(g, 'sanctum passage', 210 + ox, d0, 10, 36); tile(g, 'fitting wide', 210 + ox, d0 - 2); tile(g, 'fitting wide', 210 + ox, d1); // pillar opens onto the passage door
  rect(g, 254 + ox, 163 + sd, 44, 3, I.shadowDeep);
  drawAO(g, hall);
  const named = props.map(([name, x, y, alt]) => [alt && name === 'SHELF' ? art.shelfB : name, x, y, alt]); // the second shelf design
  for (const [name, x, y] of named) if (STANDING.has(name)) contactShadow(g, shadowOf(MAPS[name], x, y), daylight ? 0.5 : 0.3);
  for (const [name, x, y, alt] of named) {
    if (name === 'HANGING' && !art.tallHang) blit(g, MAPS.BANNER, x + 0.5, 10); // the short banner, where it hung
    else blit(g, alt && name === 'HANGING' ? art.hangB : MAPS[name], x, y);
  }
  tile(g, 'wall base', 0, h - 3, sw, 3); // scriptorium's bottom wall, the gate sits in it
}

// The mirror hall's background (hallOf sanct): the scriptorium the window's width, its east wall a dark one; the rooms'
// floors (lowest), the Sanctum's floor down the middle column (its rail is drawScene's, depth sorted), no floor
// channel (they are the open space's: nothing runs through a room), no bay arch (bays only lengthen the one floor), the
// back wall and its props.
function drawMirror(g, daylight, hall, rooms) {
  const { w, h, sw, dx, hy, sanct, aisleY } = hall, D = WALL_DY, { props, windows } = propsOf(hall);
  tile(g, 'wall', 0, 0, sw, WALL); tile(g, 'wall foot', 0, WALL - 4, sw, 4);
  tile(g, 'floor', 0, WALL, sw, h - WALL);
  for (const Z of rooms) zoneFloor(g, Z); // the lowest layer: channels and props over it
  tile(g, 'sanctum floor', sanct.x0, WALL, sanct.x1 - sanct.x0, aisleY - WALL);
  tile(g, 'wall dark', sw, 0, w - sw, h); tile(g, 'pipe v', sw + 3, 0, 3, h);
  for (let y = 36 + D; y < h - 10; y += 38) tile(g, 'fitting v', sw + 2, y);
  for (const Z of rooms) zoneName(g, Z);
  tile(g, 'pipe h', 0, 4, sw);
  for (let x = 20; x < sw - 6; x += 40) tile(g, 'fitting h', x, 3);
  g.fillStyle = I.cant;
  for (const [x, y] of [[2, WALL - 8], [74, WALL - 2]]) for (let i = 0; x + i < sw - 2; i++) g.fillRect(x + i, y, 0.5, BIN[(i + x) % BIN.length] === '1' ? 1 : 0.5);
  [[120 + dx, 204 + hy, 1, 12]].forEach(([x, y, cw, ch]) => rect(g, x, y, cw, ch, I.scratch));
  const glass = daylight ? I.windowDay : I.windowNight, art = wallArt();
  windows.forEach(x => blit(g, art.win, x + art.winDx, WIN_Y, glass));
  rect(g, hall.ox + 254, 163 + hall.sd, 44, 3, I.shadowDeep); // under the Lord's desk
  drawAO(g, hall);
  const named = props.map(([name, x, y, alt]) => [alt && name === 'SHELF' ? art.shelfB : name, x, y, alt]);
  for (const [name, x, y] of named) if (STANDING.has(name)) contactShadow(g, shadowOf(MAPS[name], x, y), daylight ? 0.5 : 0.3);
  for (const [name, x, y, alt] of named) {
    if (name === 'HANGING' && !art.tallHang) blit(g, MAPS.BANNER, x + 0.5, 10);
    else blit(g, alt && name === 'HANGING' ? art.hangB : MAPS[name], x, y);
  }
  tile(g, 'wall base', 0, h - 3, sw, 3);
}
// The Sanctum's low rail (drawScene, depth sorted with everyone): ENCLAVE_SIDE down both long sides of the column, an
// opening at each lane (the walks cross there, layout.js mirrorRoute) between two posts; untinted.
function sanctRail(items) {
  const { sanct, lanes, aisleY } = H, SD = MAPS.ENCLAVE_SIDE, P = MAPS.ENCLAVE_POST, top = WALL + 4;
  const gaps = lanes.filter(l => l > top && l < aisleY);
  for (const x of [sanct.x0, sanct.x1]) {
    let y = top;
    for (const l of gaps.concat(aisleY)) {
      const y1 = l === aisleY ? aisleY - 2 : l - 5;
      for (let ya = y; ya < y1; ya += artH(SD)) { const hh = Math.min(artH(SD), y1 - ya), t0 = ya; items.push({ y: t0 + hh, draw: g2 => clipped(g2, x - artW(SD) / 2, t0, artW(SD), hh, g3 => blit(g3, SD, x - artW(SD) / 2, t0)) }); }
      for (const py of [y, y1]) items.push({ y: py, draw: g2 => blit(g2, P, x - artW(P) / 2, py - artH(P)) });
      y = l + 5;
    }
  }
}
// The rooms' computers (layout.computers: 3 spots a room, where its shells run): one room computer a room (ROOMCOG, the
// world's own, tools/roomcog_art.mjs), centred over its first spot with its foot 1 px above it (the others wait their
// turn below it), its top 3 px inside the room's top line; its lit frame while anyone works there, its unlit one else.
const computerAt = p => ({ x: p.x - 8, y: p.y - 13 });
const computerLight = (c, lit) => ({ x: c.x + ROOMCOG_AT.light[0], y: c.y + ROOMCOG_AT.light[1], r: lit ? 10 : 5, color: T.light.green });
function drawComputers(layout, all, items, lights) {
  for (const spots of layout.computers?.values() ?? []) {
    const p = spots[0], c = computerAt(p);
    const lit = all.some(a => a.pose === 'cog' && spots.some(q => Math.abs(a.x - q.x) < 1 && Math.abs(a.y - q.y) < 1));
    items.push({ y: p.y - 3, draw: g2 => blit(g2, MAPS[lit ? 'ROOMCOG' : 'ROOMCOG.off'], c.x, c.y) });
    lights.push(computerLight(c, lit));
  }
}

// The west wing (O10c, hallOf().rooms): the hall's own walls. Its back wall as the right column's, each room's floor,
// each further room's top wall the refectorium/sanctum divider (dark wall), the last room down to the hall's bottom
// (dark wall and plates only while no room is drawn); the scriptorium's west wall as its east wall (dark, a pipe down
// it), the doors drawn over it each frame (drawDoors). The rule's colour is the dynamic layer's (zoneFloor).
function drawWing(g, { wx, h, rooms }, daylight) {
  const W = WING_W, last = rooms.at(-1), end = last ? last.y + last.h : WALL;
  tile(g, 'wall east', 0, 0, W, WALL); tile(g, 'wall foot', 0, WALL - 4, W, 4); tile(g, 'pipe h', 0, 4, W);
  for (const R of rooms) {
    tile(g, 'floor', 0, R.y, W, R.h);
    if (R.top) tile(g, 'wall dark', 0, R.top, W, WING_DIV);
  }
  if (h > end) tile(g, 'wall dark', 0, end, W, Math.min(WING_DIV, h - end));
  if (h > end + WING_DIV) tile(g, 'wall', 0, end + WING_DIV, W, h - end - WING_DIV);
  tile(g, 'wall dark', wx - 8, 0, 8, h); tile(g, 'pipe v', wx - 5, 0, 3, h);
  const { props, windows } = wingFurniture({ rooms }), art = wallArt();
  windows.forEach(x => blit(g, art.win, x + art.winDx, WIN_Y, daylight ? I.windowDay : I.windowNight));
  const named = props.map(([name, x, y, alt]) => [alt && name === 'SHELF' ? art.shelfB : name, x, y, alt]);
  for (const [name, x, y] of named) if (STANDING.has(name)) contactShadow(g, shadowOf(MAPS[name], x, y), daylight ? 0.5 : 0.3);
  for (const [name, x, y] of named) {
    if (name === 'HANGING' && !art.tallHang) blit(g, MAPS.BANNER, x + 0.5, 10);
    else blit(g, MAPS[name], x, y);
  }
}

// A bay's seam (y: its first slot row's top, minus 2): a brass-edged iron sill across the floor between two
// pilasters standing out of the side walls, the arch the new floor opens behind.
function bayArch(g, y, sw) {
  tile(g, 'sill', 0, y, sw, 2);
  const [, top] = roomAt('pilaster').sill;
  for (const x of [0, sw - 4]) tile(g, 'pilaster', x, y - top); // capital and base on a pillar out of the side walls
}
// East of the scriptorium, below the sanctum: plated wall the length of the bays, a pipe run, cant and banners per bay.
function bayWall(g, { rx, ox, baseH, dy }) {
  const x = v => v + ox;
  tile(g, 'wall', rx, baseH, 138, dy);
  tile(g, 'sanctum base', rx, baseH, 138, 3); // the sanctum's bottom wall
  for (let y = baseH; y < baseH + dy; y += 64) {
    tile(g, 'pipe h', x(220), y + 10, 114);
    [232, 272, 312].forEach(fx => tile(g, 'fitting h', x(fx), y + 9));
    g.fillStyle = I.cant;
    for (let i = 0; 222 + i < 332; i++) g.fillRect(x(222) + i, y + 20, 0.5, BIN[(i + y) % BIN.length] === '1' ? 1 : 0.5);
    blit(g, MAPS.BANNER, x(240), y + 30); blit(g, MAPS.BANNER, x(294), y + 30); blit(g, MAPS.WINDOW, x(263), y + 28, I.windowNight);
  }
  for (const px of [x(210), x(334)]) { // the sanctum's pillars carry on down
    tile(g, 'pillar', px, baseH + 3, 10, dy - 3);
    tile(g, 'pipe v', px + 3, baseH + 3, 3, dy - 3);
    for (let y = baseH + 40; y < baseH + dy; y += 64) blit(g, MAPS.GAUGE, px + 2, y);
  }
}

let H = hallOf(0); // the hall drawn this frame
let lastNow = 0, frameDt = 0; // s since the previous drawScene: frame-rate independent easing and random flicker
const perFrame = p => Math.min(1, p * frameDt * 30); // a per-frame chance tuned at 30 fps, at any frame rate
const rugInk = new Map(); // block colour -> [fill, outline]
const rugOf = c => rugInk.get(c) ?? rugInk.set(c, [hexA(c, 0.07), hexA(c, 0.3)]).get(c);

const PILE_FADE_MS = 4000;
const lastFill = new Map(); // desk key -> its occupant's last paper fill, for the fade once it leaves
// A desk's paper fill this frame (both views): its scribe's context, none while the scribe carries it to the brazier;
// an empty desk (its scribe gone, see planLayout) keeps its last fill, fading away over PILE_FADE_MS.
export function deskFill(d, a, fillOf) {
  const fill = !d.id ? (lastFill.get(d.key) ?? 0) * Math.max(0, 1 - (Date.now() - d.freeSince) / PILE_FADE_MS)
    : a?.burn ? 0 : fillOf(a?.s.context); // a burner carries its pile away
  if (d.id) lastFill.set(d.key, fill);
  return fill;
}

// One frame of everything that moves or depends on the roster, over the static background.
// actors: Cast.actors; fillOf: context -> paper fill. Returns every light of the frame for drawLighting.
// layout.hall: hallOf() of the current bays; layout.level: lightLevel() (shadows soften at night).
// The frame's shared state (the hall, the step since the last frame, the paper piles' pruning): also the 39° layer's
// (scene39.js), which draws with this module's helpers in place of drawScene.
export function beginFrame(layout, now) {
  H = layout.hall ?? hallOf(0);
  frameDt = lastNow ? Math.min(0.25, (now - lastNow) / 1000) : 0; // 0.25: above a 6 fps idle frame
  lastNow = now;
  prunePiles(now, layout);
  return frameDt;
}
// The back wall's slow life, over the background (backwall.js; 39°: on the wall's plane).
export function backWall(g, layout, now) {
  drawClouds(g, propsOf(H).windows, now / 1000, !!layout.level?.beams, AMOUNT[settings.liveliness]);
}
export function drawScene(g, layout, actors, fillOf, now) {
  beginFrame(layout, now);
  const all = [...actors.values()];
  const Zs = H.column ? [] : H.strip ? zonesOfStrip(layout.blocks) : zonesOf(layout.blocks, H); // the column has no bay
  for (const Z of wingZones(H, layout.blocks).concat(Zs)) if (!Z.open) zoneFloor(g, Z); // the west wing's rooms, the break-out room (an open cell is the background's)
  if (!H.strip) backWall(g, layout, now);
  drawRugs(g, layout.blocks);
  drawPlinths(g, layout.desks, actors);
  drawLinks(g, layout.desks, actors, now);
  if (!H.strip) drawDoors(g, all, now);
  const items = H.column ? [] : [drawGate(g, all)], lights = [], over = [], floor = []; // the column has no gate // floor: shadows, under everything standing
  for (const Z of Zs) if (!Z.open) (H.strip ? stripZone : zoneFence)(Z, all, items); // a custom room is an open floor
  if (H.sanct) { sanctRail(items); drawComputers(layout, all, items, lights); }
  const dark = layout.level?.dark ?? 0.18, shade = H.strip ? STRIP_SHADE : 0.5 - 0.33 * (dark - 0.18); // contact shadow alpha: 0.5 by day, 0.3 at night
  const footShadow = (g2, e, a) => contactShadow(g2, H.strip ? stood(e) : e, a); // the strip's: wider and darker
  const blockOf = dept => layout.blocks.find(b => b.name === dept);
  for (const d of layout.desks) {
    const a = actors.get(d.id), pile = d.id ?? d.was ?? d.key, fill = deskFill(d, a, fillOf);
    const busy = !!a && a.pose === 'desk' && a.s.status === 'busy', candle = candleOf(a);
    paperFloor(g, pile, kindOf(d), fill, d, blockOf(d.dept), now);
    items.push(furniture(kindOf(d), d, pile, busy || candleLit(candle), fill, d.id && a, !!a?.s.background, now));
    floor.push(() => footShadow(g, shadowOf(MAPS[KIND[kindOf(d)].map], d.x, d.y), shade));
    if (d.id) lights.push(deskLight(d, busy, candle));
    if (d.id && a) reactions(a, d, KIND[kindOf(d)].at, over, lights, now, floor);
    if (a?.puff > 0) {
      const k = 1 - a.puff / PUFF_S, [px, py] = KIND[kindOf(d)].at.puff;
      items.push({ y: d.y + 22, draw: g2 => puff(g2, d.x + px, d.y + py, k) });
      lights.push({ x: d.x + px, y: d.y + py - 1, r: 18 * (1 - k), color: T.light.amber });
    }
  }
  for (const c of layout.consoles) {
    const a = actors.get(c.id), fill = fillOf(a?.h?.context);
    const lit = !!a && a.pose === 'console';
    paperFloor(g, c.id, 'console', fill, c, blockOf(c.dept), now);
    items.push(furniture('console', c, c.id, lit, fill, a, false, now));
    floor.push(() => footShadow(g, shadowOf(MAPS.CONSOLE, c.x, c.y), shade));
    lights.push(consoleLight(c, lit));
    if (a) reactions(a, c, CONSOLE_AT, over, lights, now, floor);
  }
  // the CI lamps (cilamp.js): a department's main lamp at its block's east end (none while the list is empty), a scribe's
  // beside its desk (while its session has a CI of its own: layout.roster's Session.ci); each at its own size
  const lamps = lampsAt(mainSpots(layout.blocks, H, layout.desks), now).concat(scribeLampsAt(scribeSpots(layout.desks, H), layout.roster, now));
  lights.push(...lampLights(lamps)); // the lenses glow
  for (const s of lamps) {
    const map = MAPS[s.frame], x = half(s.x - s.size[0] / 2), y = s.y - s.size[1];
    items.push({ y: s.y, draw: g2 => blit(g2, map, x, y, LENS[s.frame]) });
    floor.push(() => footShadow(g, shadowOf(map, x, y), shade));
  }
  // the mailbox and its archive shelf in the Magos's sanctum (mailbox.js: nothing while the feature is off, nor in the strip or
  // the column), the red wax seal on the mailbox's front while letters wait on you (its count: overlay.js syncMailSeal)
  for (const d of mailboxDrawn(H)) {
    const [map, x, y] = mailboxArt(d);
    items.push({ y: d.y, draw: g2 => drawMailbox(g2, d, map, x, y) });
    floor.push(() => footShadow(g, shadowOf(map, x, y), shade));
  }
  for (const a of all) items.push({ y: a.y, draw: g2 => { drawActor(g2, a); if (a.burn) bundle(g2, a, fillOf(a.burn.old)); } });
  const lit = staticLights(H).concat(lights); // the lights known so far: the room's and the desks'
  for (const a of all) {
    const b = bodyOf(a), e = shadowOf(b.map, b.x, b.y);
    if (e && b.step > 0) e.rx -= 0.5; // a stride: the feet apart, the body low, the shadow tighter
    const c = casterOf(a.x, a.y, lit, dark);
    if (c) {
      const cv = sprite(b.map, b.over);
      floor.push(() => castShadow(g, cv, { x: b.x, y: b.y, w: cv.width / RES, h: cv.height / RES }, c.from, c.alpha));
    }
    floor.push(() => footShadow(g, e, shade));
  }
  if (H.column) drawColumnProps(g, H, all, now, items, layout.lift); // its contact shadows go down now, with the floor's
  else if (H.strip) drawStripProps(g, H, all, now, items);
  floor.forEach(f => f(g));
  if (!H.strip) for (const [name, x, y] of propsOf(H).props) { // the flames lick, under everyone as the props they sit on
    const m = flameOf(name, x, now / 1000);
    if (m) blit(g, m, x + PROP_AT[name].fire[0], y + PROP_AT[name].fire[1]);
  }
  items.sort((p, q) => p.y - q.y).forEach(it => it.draw(g));
  over.forEach(f => f(g));
  for (const a of all) if (a.burn && a.pose === 'burn') { // the brazier sits south of the burner: its fire draws over the robe hem
    const k = 1 - a.burn.left / BURN_S, f = a.burn.fire, heat = k < 0.25 ? k / 0.25 : (1 - k) / 0.75;
    flare(g, f, k, heat, now / 1000);
    lights.push({ x: f.x, y: f.y - 2, r: 26 + 44 * heat, color: T.light.burn, flicker: true });
  }
  if (H.strip) return lights.concat(drawStripAlarm(g, H, all, now));
  drawDecorFrame(g, now / 1000, all.filter(a => a.pose === 'cog').length, layout.magosT, layout.greet);
  return staticLights(H).concat(lights, drawAlarm(g, all, now));
}

// ---- the zones: custom rooms and the break-out room (layout.js zonesOf, strip.js zonesOfStrip) ----------------------
const clipped = (g, x, y, w, h, draw) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); draw(g); g.restore(); };
const artW = map => map[0].length / RES, artH = map => map.length / RES;
// A zone's frames (BREAKOUT_ for the break-out room, ENCLAVE_ for a custom room), the palette override that dyes a room
// in its rule's colour (key slot y), and an empty room drawn at half strength (it keeps its place, dimly lit).
// Named in full (the gallery, tools/sprite_sheet.mjs, finds a frame's drawing code by its name).
const ZONE_ART = {
  temp: { FLOOR: 'BREAKOUT_FLOOR', RAIL: 'BREAKOUT_RAIL', SIDE: 'BREAKOUT_SIDE', POST: 'BREAKOUT_POST', GATE: 'BREAKOUT_GATE',
    GATE_OPEN: 'BREAKOUT_GATE_OPEN', GATE_FRONT: 'BREAKOUT_GATE_FRONT', GATE_FRONT_OPEN: 'BREAKOUT_GATE_FRONT_OPEN' },
  room: { FLOOR: 'ENCLAVE_FLOOR', RAIL: 'ENCLAVE_RAIL', SIDE: 'ENCLAVE_SIDE', POST: 'ENCLAVE_POST', GATE: 'ENCLAVE_GATE',
    GATE_OPEN: 'ENCLAVE_GATE_OPEN', GATE_FRONT: 'ENCLAVE_GATE_FRONT', GATE_FRONT_OPEN: 'ENCLAVE_GATE_FRONT_OPEN' },
};
const zoneArt = (Z, n) => MAPS[ZONE_ART[Z.kind][n]];
export const tintOfZone = Z => (Z.kind === 'room' && Z.color ? tintOf(Z.color) : undefined);
export const faded = (Z, draw) => (Z.empty ? g => { g.save(); g.globalAlpha *= 0.5; draw(g); g.restore(); } : draw);
// Its floor: the theme's tile over the rectangle, under the departments' rugs (they stay, one per department).
export function zoneFloor(g, Z) {
  if (Z.open && settings.roomTint) { // Settings > Rooms, soft tint: no tile (a grid over eight rooms reads as noise), the whole floor in a soft tint of its colour, a thin edge
    const c = Z.color ?? '#8a8f98';
    faded(Z, g1 => { rect(g1, Z.x, Z.y, Z.w, Z.h, hexA(c, 0.34)); g1.strokeStyle = hexA(c, 0.7); g1.lineWidth = 1; g1.strokeRect(Z.x + 0.5, Z.y + 0.5, Z.w - 1, Z.h - 1); })(g);
    return;
  }
  const F = zoneArt(Z, 'FLOOR'), o = tintOfZone(Z);
  faded(Z, g1 => clipped(g1, Z.x, Z.y, Z.w, Z.h, g2 => { for (let y = Z.y; y < Z.y + Z.h; y += artH(F)) for (let x = Z.x; x < Z.x + Z.w; x += artW(F)) blit(g2, F, x, y, o); }))(g);
}
// An open cell's name (Z.name), painted small on its floor in its bottom right corner, in its rule's colour, dim while
// empty: the plaque font, upper case. In the corner the desks never stand on it (they pack from the cell's top left, the
// departments' plaques start at their block's left).
const darker = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
export const ZONE_NAME_PX = 8;
export function zoneName(g, Z) {
  if (!Z.name) return;
  const text = Z.name.toUpperCase();
  g.save();
  g.font = `${ZONE_NAME_PX}px VT323`;
  g.textAlign = 'right'; g.textBaseline = 'alphabetic';
  const tint = Z.open && settings.roomTint; // on a tinted floor the name is the colour darkened, so it reads on its own tint
  g.fillStyle = tint ? darker(Z.color ?? '#8a8f98', 0.5) : Z.color; g.globalAlpha *= Z.empty ? 0.4 : tint ? 0.75 : 0.85;
  g.fillText(text, Z.x + Z.w - 4, Z.y + Z.h - 3, Z.w - 8); // never wider than the cell
  g.restore();
}
// Its fence, depth sorted with everyone (items: { y, draw }): rails along the top and bottom, sides down the west and
// east edges, the east one broken at each gate (a lane meets the corridor there), posts at the corners and either side
// of each gate; a gate open while anyone is within 12 px (as the doors).
function zoneFence(Z, actors, items) {
  const [R, SD, P, G, GO] = ['RAIL', 'SIDE', 'POST', 'GATE', 'GATE_OPEN'].map(n => zoneArt(Z, n)), o = tintOfZone(Z);
  const x1 = Z.x + Z.w, y1 = Z.y + Z.h, push = (y, draw) => items.push({ y, draw: faded(Z, draw) });
  const rail = y => push(y, g2 => clipped(g2, Z.x, y - artH(R), Z.w, artH(R), g3 => { for (let x = Z.x; x < x1; x += artW(R)) blit(g3, R, x, y - artH(R), o); }));
  const side = (x, ya, yb) => { for (let y = ya; y < yb; y += artH(SD)) { const h = Math.min(artH(SD), yb - y), top = y; push(top + h, g2 => clipped(g2, x - artW(SD) / 2, top, artW(SD), h, g3 => blit(g3, SD, x - artW(SD) / 2, top, o))); } };
  const post = (x, y) => push(y, g2 => blit(g2, P, x - artW(P) / 2, y - artH(P), o));
  rail(Z.y); rail(y1);
  side(Z.x, Z.y, y1);
  let y = Z.y;
  for (const q of Z.gates) {
    side(x1, y, q.y - 4);
    const open = near(actors, x1 - 4, q.y - 4, x1 + 4, q.y + 4);
    push(q.y + 4, g2 => (open ? blit(g2, GO, x1 - artW(GO), q.y - 4 - artH(GO), o) : blit(g2, G, x1 - artW(G) / 2, q.y - 4, o)));
    post(x1, q.y - 4); post(x1, q.y + 4);
    y = q.y + 4;
  }
  side(x1, y, y1);
  for (const [px, py] of [[Z.x, Z.y], [x1, Z.y], [Z.x, y1], [x1, y1]]) post(px, py);
}
// The strip's bay: a gate leaf facing the viewer at each end (open while anyone is by it).
function stripZone(Z, actors, items) {
  const foot = FLOOR - 1, o = tintOfZone(Z);
  for (const { x } of Z.gates) {
    const map = zoneArt(Z, near(actors, x - 4, FLOOR, x + 4, FLOOR) ? 'GATE_FRONT_OPEN' : 'GATE_FRONT');
    items.push({ y: foot, draw: faded(Z, g2 => blit(g2, map, x - artW(map) / 2, foot - artH(map), o)) });
  }
}

export function drawRugs(g, blocks) {
  for (const b of blocks) {
    if (b.empty || b.cell) continue; // an empty room's placeholder, a strip room's plaque cell: no department, no rug
    const [fill, line] = rugOf(b.color), top = b.room && H.wx ? 8 : 0; // a west wing room's: from its desks' top, under its divider
    g.fillStyle = fill; g.fillRect(b.x, b.y + top, b.w, b.h - top);
    g.strokeStyle = line; g.lineWidth = 1; g.strokeRect(b.x + 0.5, b.y + top + 0.5, b.w - 1, b.h - top - 1);
  }
}

// A Suzerain (a session with live forked children, registry adopt) holds its desk on a dais drawn on the floor like
// the rugs (both views), inside the desk's slot, and a link runs on the floor from it to each forked child's feet.
// Each world draws its own (the suzerain family, tools/suzerain_art.mjs): a Mechanicus plinth and data cable, a neon
// plate and optic fibre, a command deck and umbilical, a rune circle and arcane thread, the Overseer's diamond plate
// and a Vault-Tec pipe, a Persian rug and a hemp rope. A pulse runs down the link while the parent works.
export function drawPlinths(g, desks, actors) {
  const lords = new Set([...actors.values()].map(a => a.s?.parent).filter(Boolean));
  for (const d of desks) if (lords.has(d.id)) blit(g, MAPS[d.compact ? 'DAIS_C' : 'DAIS'], d.x - 4, d.y + 6);
}

// The link: down to the lane under the parent's seat, along the slot edges, then up to the child's feet; its tiles
// (LINK_H / LINK_V, 4 px long, 3 px thick) centred on the path.
export function drawLinks(g, desks, actors, now) {
  const at = new Map(desks.filter(d => d.id).map(d => [d.id, d])), { LINK_H: H, LINK_V: V, LINK_END: E } = MAPS;
  for (const a of actors.values()) {
    const p = at.get(a.s?.parent), c = at.get(a.id);
    if (!p || !c || a.leaving) continue;
    const lane = d => d.y + 37, mid = d => d.x + (d.compact ? 11 : 16), edge = d => d.x - 5;
    const pts = [[mid(p), p.y + 33], [mid(p), lane(p)]];
    if (lane(p) !== lane(c)) pts.push([edge(c), lane(p)], [edge(c), lane(c)]);
    pts.push([mid(c), lane(c)], [mid(c), c.y + 34]);
    const segs = pts.slice(1).map((q, i) => [pts[i], q, Math.abs(q[0] - pts[i][0]) + Math.abs(q[1] - pts[i][1])]).filter(s => s[2]);
    for (const [[x0, y0], [x1, y1]] of segs) {
      const x = Math.min(x0, x1) - 1.5, y = Math.min(y0, y1) - 1.5, w = Math.abs(x1 - x0) + 3, h = Math.abs(y1 - y0) + 3, T = y0 === y1 ? H : V;
      clipped(g, x, y, w, h, g2 => { for (let ty = y; ty < y + h; ty += artH(T)) for (let tx = x; tx < x + w; tx += artW(T)) blit(g2, T, tx, ty); });
    }
    blit(g, E, mid(c) - artW(E) / 2, c.y + 34 - artH(E) / 2);
    if (actors.get(p.id)?.s?.status !== 'busy') continue;
    const len = segs.reduce((n, s) => n + s[2], 0);
    let k = (now / 40) % (len + 12), hit = null;
    for (const [[x0, y0], [x1, y1], l] of segs) {
      if (k <= l) { hit = [x0 + Math.sign(x1 - x0) * k, y0 + Math.sign(y1 - y0) * k]; break; }
      k -= l;
    }
    if (hit) { rect(g, hit[0] - 1, hit[1] - 1, 2, 2, I.phosphor); rect(g, hit[0] - 0.5, hit[1] - 0.5, 1, 1, I.glint); }
  }
}

// A full desk or, in a crowded hall, a compact lectern (layout.js GRID.compact): sprite, width, and where its
// centre, slate and candle are, from its top-left.
// A working scribe's desk screen: its text running (liveliness.js), over the sheet's own still text. Nothing where the
// world's desk has no glass (isGlass, kept per art map). g: flat coords (39°: the glass's plane).
const glass = new WeakMap();
function deskScreen(g, a, at, K) {
  if (!isWorking(a)) return;
  const map = MAPS[K.map], R = K.at.screen;
  if (!glass.has(map)) glass.set(map, isGlass(map, R));
  if (!glass.get(map)) return;
  const x = at.x + R[0], y = at.y + R[1];
  rect(g, x, y, R[2], R[3], T.px.C);
  for (const r of screenRows(a.id, a.t, R[2] * RES, R[3] * RES, workKind(a.s.task))) rect(g, x + r.x / RES, y + r.y / RES, r.w / RES, 1 / RES, T.px.c);
}
// Desks, lecterns and the adepts' consoles. lit: candle/screen on (else the dimmed palette); pile: its paper's id.
const kindOf = d => (d.compact ? 'lectern' : 'desk');
function furniture(kind, at, pile, lit, fill, a, bgShell, now) {
  const K = KIND[kind], [sx, sy, sw, sh] = K.at.shadow;
  return {
    y: at.y + sy,
    draw(g) {
      rect(g, at.x + sx, at.y + sy, sw, sh, I.shadow);
      blit(g, MAPS[K.map], at.x, at.y, lit ? undefined : K.dim());
      if (a) deskScreen(g, a, at, K);
      paperTop(g, pile, kind, fill, at);
      if (bgShell) spinCog(g, at.x + K.at.cog[0], at.y + K.at.cog[1], now / 1000);
      if (a) furnitureFx(g, a, at, K.at);
    },
  };
}

// A background shell still runs after the turn: a tiny brass cog turning on the desk corner, ~1 rev / 3 s. Its turn
// is COG_TURN frames, MAPS.SHELL_COG_0.. (workstations art), frame k at k / COG_TURN of a revolution, each centred on
// (cx, cy); drawImage, not blit: the cog never takes the outline pass.
export const COG_TURN = 16;
function spinCog(g, cx, cy, t) {
  const cv = sprite(MAPS[`SHELL_COG_${Math.floor(t * COG_TURN / Math.PI) % COG_TURN}`]); // t * 2 rad: a turn every pi s
  g.drawImage(cv, cx - cv.width / (2 * RES), cy - cv.height / (2 * RES), cv.width / RES, cv.height / RES);
}


// Context paper. fill = context tokens / model window: 0..0.5 covers the desk (or a small pile beside a
// console), above 0.5 sheets fall and spread over the department floor, dense at 1. Red sheets from 0.9.
// Every desk/console has one deterministic sheet list (seeded by its id); fill only picks how many show.
// x0, y0: the pile's origin on the surface; cx, cy: where fallen sheets spread from (the sprite's paper / pile anchors).
// dy, jy: row step and random drop: a desk/lectern top is ~4.5 px deep, so its rows (2.5 px sheets) stay within 1 px.
const paperAt = (name, k) => ({ ...k, x0: PROP_AT[name].paper[0], y0: PROP_AT[name].paper[1], cx: PROP_AT[name].pile[0], cy: PROP_AT[name].pile[1] });
const papers = () => ({
  desk: paperAt('DESK', { cols: 6, rows: 3, dx: 4.8, dy: 0.25, jy: 0.5, layers: 4, floor: 56, r0: 14, reach: 30 }),
  lectern: paperAt('LECTERN', { cols: 4, rows: 3, dx: 4.4, dy: 0.25, jy: 0.5, layers: 4, floor: 40, r0: 11, reach: 22 }),
  console: paperAt('CONSOLE', { cols: 1, rows: 3, dx: 0, dy: 0.5, jy: 1, layers: 2, floor: 5, r0: 9, reach: 6 }),
});
// Paper is cached: each pile's desk-top sheets, and its settled floor sheets, are rasterised once into a small canvas
// (redrawn only when the sheet count, the red warning or the place changes) and blitted; fluttering sheets draw live.
const piles = new Map(); // `${kind}:${id}` -> sheet lists and caches; dropped a minute after the pile was last drawn
let pruned = 0;
function prunePiles(now, layout) {
  if (Math.abs(now - pruned) < 5000) return;
  pruned = now;
  for (const [k, p] of piles) if (now - p.seen > 60_000) piles.delete(k);
  const keys = new Set(layout.desks.map(d => d.key));
  for (const k of lastFill.keys()) if (!keys.has(k)) lastFill.delete(k);
}
function pileOf(id, kind, now) {
  let p = piles.get(`${kind}:${id}`);
  if (p) { if (now) p.seen = now; return p; }
  let seed = [...id].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
  const rnd = () => { // mulberry32
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const k = PAPER[kind];
  const top = [];
  for (let r = 0; r < k.rows; r++) for (let c = 0; c < k.cols; c++) {
    top.push({ x: half(k.x0 + c * k.dx + rnd() * 1.5), y: half(k.y0 + r * k.dy + rnd() * k.jy), w: rnd() < 0.5 ? 4 : 5 });
  }
  for (let i = top.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [top[i], top[j]] = [top[j], top[i]]; }
  top.forEach((t, i) => { t.layers = 1 + Math.floor(rnd() * (1 + k.layers * i / top.length)); t.red = i % 6 === 5; });
  const floor = Array.from({ length: k.floor }, (_, i) => {
    const a = rnd() * Math.PI * 2, r = k.r0 + k.reach * ((i + 1) / k.floor) ** 0.8 * (0.5 + 0.5 * rnd());
    const flat = rnd() < 0.6;
    return { x: half(k.cx + Math.cos(a) * r * 1.2), y: half(k.cy + Math.sin(a) * r * 0.8), w: flat ? 4 : 3, h: flat ? 3 : 4, red: i % 5 === 2 };
  });
  p = { top, floor, tb: boundsOf(top), shown: -1, born: [], seen: now ?? 0, topKey: -1, topCv: null, fKey: [], fCv: null, fAt: null,
    fx: new Float64Array(floor.length), fy: new Float64Array(floor.length) };
  piles.set(`${kind}:${id}`, p);
  return p;
}
// A top pile's bounds (sheet outlines included), pile-local: every sheet edge sits on the art-px grid.
function boundsOf(top) {
  const tb = { x0: Math.min(...top.map(t => t.x)) - 0.5, y0: Math.min(...top.map(t => t.y - t.layers + 1)) - 0.5 };
  tb.w = Math.max(...top.map(t => t.x + t.w)) + 0.5 - tb.x0; tb.h = Math.max(...top.map(t => t.y)) + 3 - tb.y0;
  return tb;
}
// The same sheets spread over a face rect (pile-local x, y, w, h; the 39° desk top): each keeps its size and its place
// in the pile's order, its position mapped across the face so the whole stack (outline and layers) stays on it.
function fitTop(p, f) {
  const key = `${f.x},${f.y},${f.w},${f.h}`;
  if (p.fit?.key === key) return p.fit;
  const span = v => { const a = Math.min(...v), b = Math.max(...v); return x => (b > a ? (x - a) / (b - a) : 0.5); };
  const fx = span(p.top.map(t => t.x)), fy = span(p.top.map(t => t.y)), down = v => Math.floor(v * 2) / 2; // down: never past the face
  const top = p.top.map(t => ({ ...t, x: down(f.x + 0.5 + fx(t.x) * Math.max(0, f.w - t.w - 1)),
    y: down(f.y + t.layers - 0.5 + fy(t.y) * Math.max(0, f.h - t.layers - 2.5)) }));
  return (p.fit = { key, top, tb: boundsOf(top), topKey: -1, topCv: null });
}
const topCount = (p, fill) => Math.round(Math.min(Math.max(0, fill), 0.5) / 0.5 * p.top.length);
const floorCount = (p, fill) => Math.round(Math.min(1, Math.max(0, fill - 0.5) / 0.5) * p.floor.length);
// (Re)sizes a canvas at RES over the logical rect (x0, y0, w, h) and maps its context so logical coords draw in place.
function rasterIn(cv, x0, y0, w, h) {
  cv ??= document.createElement('canvas');
  cv.width = Math.ceil(w * RES); cv.height = Math.ceil(h * RES); // also clears it
  cv.getContext('2d').setTransform(RES, 0, 0, RES, -x0 * RES, -y0 * RES);
  return cv;
}
function sheet(g, x, y, w, h, red) {
  rect(g, x - 0.5, y - 0.5, w + 1, h + 1, I.outline);
  rect(g, x, y, w, h, red ? I.parchmentWarn : I.parchment);
  g.fillStyle = red ? I.crimson : I.parchmentShade; g.fillRect(x + 0.5, y + 1, w - 1.5, 0.5);
  if (h > 3) g.fillRect(x + 0.5, y + 2.5, w - 2, 0.5);
}
// On the desk surface (or beside the console), drawn with the furniture; face: spread over that rect (fitTop).
function paperTop(g, id, kind, fill, at, face) {
  const q = pileOf(id, kind), n = topCount(q, fill), key = 2 * n + (fill >= 0.9 ? 1 : 0);
  if (!n) return;
  const p = face ? fitTop(q, face) : q, { tb } = p;
  if (p.topKey !== key) { // the count or the warning changed: redraw the pile (back to front) into its canvas
    p.topKey = key;
    p.topCv = rasterIn(p.topCv, tb.x0, tb.y0, tb.w, tb.h);
    const c = p.topCv.getContext('2d');
    for (const t of p.top.slice(0, n).sort((a, b) => a.y - b.y)) {
      for (let l = 0; l < t.layers; l++) sheet(c, t.x, t.y - l, t.w, 2.5, key % 2 && t.red && l === t.layers - 1);
    }
  }
  g.drawImage(p.topCv, at.x + tb.x0, at.y + tb.y0, p.topCv.width / RES, p.topCv.height / RES);
}
// Fallen sheets on the floor around it, kept inside the department block; new ones flutter down from the desk.
const fit = (v, lo, hi) => Math.min(hi, Math.max(lo, v < lo ? 2 * lo - v : v > hi ? 2 * hi - v : v));
const fKeySame = (key, settled, warn, at, b) => key[0] === settled && key[1] === warn && key[2] === at.x && key[3] === at.y
  && key[4] === b.x && key[5] === b.y && key[6] === b.w && key[7] === b.h;
function paperFloor(g, id, kind, fill, at, block, now) {
  const p = pileOf(id, kind, now), m = floorCount(p, fill), k = PAPER[kind];
  if (m > p.shown) for (let i = Math.max(0, p.shown); i < m; i++) p.born[i] = p.shown < 0 ? -1e9 : now;
  p.shown = m;
  if (!m) return;
  const warn = fill >= 0.9;
  let settled = 0; // born[] never decreases along the list, so the settled sheets are a prefix
  while (settled < m && now - p.born[settled] >= 700) settled++;
  for (let i = 0; i < m; i++) { // resting place, kept inside the department block
    const s = p.floor[i];
    p.fx[i] = fit(at.x + s.x, block.x + 1, block.x + block.w - s.w - 1);
    p.fy[i] = fit(at.y + s.y, block.y + 1, block.y + block.h - s.h - 1);
  }
  // The settled prefix is cached once its key holds two frames running (a gliding desk or block draws live).
  let from = 0;
  if (!fKeySame(p.fKey, settled, warn, at, block)) { p.fKey = [settled, warn, at.x, at.y, block.x, block.y, block.w, block.h]; p.fAt = null; }
  else if (settled) {
    if (!p.fAt) { // rasterise sheets 0..settled-1 into a canvas over their bounds
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < settled; i++) {
        x0 = Math.min(x0, p.fx[i] - 0.5); y0 = Math.min(y0, p.fy[i] - 0.5);
        x1 = Math.max(x1, p.fx[i] + p.floor[i].w + 0.5); y1 = Math.max(y1, p.fy[i] + p.floor[i].h + 0.5);
      }
      p.fCv = rasterIn(p.fCv, x0, y0, x1 - x0, y1 - y0);
      const c = p.fCv.getContext('2d');
      for (let i = 0; i < settled; i++) sheet(c, p.fx[i], p.fy[i], p.floor[i].w, p.floor[i].h, warn && p.floor[i].red);
      p.fAt = { x: x0, y: y0 };
    }
    g.drawImage(p.fCv, p.fAt.x, p.fAt.y, p.fCv.width / RES, p.fCv.height / RES);
    from = settled;
  }
  for (let i = from; i < m; i++) {
    const s = p.floor[i];
    let x = p.fx[i], y = p.fy[i];
    const t = (now - p.born[i]) / 700;
    if (t < 1) { // flutter down from the desk edge
      const sx = at.x + k.cx, sy = at.y + k.cy - 6;
      x = half(sx + (x - sx) * t + Math.sin(t * 9) * 2 * (1 - t));
      y = half(sy + (y - sy) * t * t);
    }
    sheet(g, x, y, s.w, s.h, warn && s.red);
  }
}

// Compaction ritual (actors.js Cast.compacted). The carried pile: old context sheets tied with a red cord, held at
// the waist; at the brazier it drops into the fire over the first 0.35 s.
function bundle(g, a, fill) {
  const n = 2 + Math.round(6 * Math.min(1, fill)); // sheet layers, 0.5 each
  let x = a.x - 3.5, y = a.y - 6, w = 7;
  if (a.pose === 'burn') {
    const k = (BURN_S - a.burn.left) / 0.35;
    if (k >= 1) return;
    y += (a.burn.fire.y - y) * k * k; w *= 1 - 0.5 * k; x = a.x - w / 2;
  }
  x = half(x); y = half(y); w = half(w);
  const top = y - n * 0.5;
  rect(g, x - 0.5, top - 0.5, w + 1, n * 0.5 + 1.5, I.outline);
  for (let i = 0; i < n; i++) rect(g, x + (i % 3 === 1 ? 0.5 : 0), top + i * 0.5, w - 0.5, 0.5, i % 2 ? I.parchmentShade : I.parchment);
  rect(g, x, y, w, 0.5, I.parchment); // the bottom sheet's lit edge
  rect(g, half(x + w / 2 - 0.5), top - 0.5, 1, n * 0.5 + 1.5, I.crimson); // cord
}
// The pile burning in the brazier: tall flame tongues, rising sparks and charred flakes. k: 0..1 of the burn, heat: 0..1..0.
function flare(g, f, k, heat, t) {
  for (let dx = -3; dx <= 3; dx += 0.5) {
    const h = heat * Math.max(0, 9 - Math.abs(dx) * 2.2) * (0.7 + 0.3 * Math.sin(t * 23 + dx * 3.1));
    if (h < 0.5) continue;
    rect(g, f.x + dx - 0.25, half(f.y - h), 0.5, half(h), I.flame);
    if (Math.abs(dx) < 2) rect(g, f.x + dx - 0.25, half(f.y - h * 0.6), 0.5, half(h * 0.6), I.flameCore);
  }
  for (let i = 0; i < 18; i++) {
    const p = (k * 1.8 + hash(i * 7919)) % 1, life = 1 - p;
    if (k > 0.85 && p > 0.5) continue; // the last sparks die out
    const x = f.x + (hash(i * 131) - 0.5) * 10 * p + Math.sin(t * 6 + i) * p, y = f.y - 3 - p * (14 + 10 * hash(i * 37));
    rect(g, half(x), half(y), 0.5, 0.5, i % 5 === 0 ? I.ash : life > 0.6 ? I.flameCore : life > 0.3 ? I.flame : I.alarm);
  }
}
// Papers vanishing off an unattended desk: a grey puff spreading and fading, a few embers at first. k: 0..1.
function puff(g, x, y, k) {
  for (let i = 0; i < 8; i++) {
    const ang = i * 0.785 + hash(i * 53) * 0.6, d = 2 + 9 * k * (0.6 + 0.4 * hash(i * 17)), r = (1 + 2.5 * k) * (1 + 0.3 * k); // rising: closer to the eye
    g.fillStyle = hexA(I.smoke, 0.75 * (1 - k));
    g.fillRect(half(x + Math.cos(ang) * d - r), half(y + Math.sin(ang) * d * 0.6 - r - 4 * k), 2 * r, 2 * r);
    if (k < 0.4) rect(g, half(x + Math.cos(ang) * d * 1.3), half(y + Math.sin(ang) * d - 2 * k), 0.5, 0.5, i % 2 ? I.flameCore : I.flame);
  }
}

// Chronicle reactions (actors.js Cast.chronicle). Offsets from the desk/console's top-left: the screen that sparks, the
// test lamp on its frame, where the commit's purity seal goes (on a desk they stay: a.seals, max 3, hung on the front edge
// clear of the seated scribe).
const STAMP_HIT = 0.9; // s into a commit: the stamp comes down and the seal is set
const newest = a => Math.max(0, (a.seals ?? 1) - 1);
const stamping = a => a.fx?.some(f => f.kind === 'commit' && f.t < STAMP_HIT);
// The test lamp: green for LAMP_S after a pass, then dark; red blinking for LAMP_S after a fail, then dim red.
function lampColor(l) {
  if (l.ok) return l.t < LAMP_S ? 'on' : 'off';
  return l.t >= LAMP_S ? 'dim' : Math.floor(l.t * 3) % 3 ? 'red' : 'dark';
}
// Drawn with the furniture (under the scribe): sealed sheets and the lamp.
function furnitureFx(g, a, at, AT) {
  if (!a.h) {
    const n = (a.seals ?? 0) - (stamping(a) ? 1 : 0);
    for (let i = 0; i < n; i++) seal(g, at.x + AT.seals[i][0], at.y + AT.seals[i][1], 1);
  }
  if (a.lamp) drawLamp(g, a, at, AT);
}
// The test lamp on the furniture's frame: cage outline, bulb, shine, brass collar onto the frame.
export function drawLamp(g, a, at, AT) {
  const [body, shine] = I.lamp[lampColor(a.lamp)], x = at.x + AT.lamp[0], y = at.y + AT.lamp[1];
  rect(g, x - 0.5, y - 0.5, 3.5, 3.5, I.outline);
  rect(g, x, y, 2.5, 2.5, body); rect(g, x + 0.5, y + 0.5, 0.5, 0.5, shine);
  rect(g, x - 0.5, y + 2.5, 3.5, 0.5, I.brass);
}
// Everything else plays over the scene; lights join the frame's.
function reactions(a, at, AT, over, lights, now, floor) {
  const t = now / 1000;
  lights.push(...reactionLights(a, at, AT, now));
  for (const f of a.fx ?? []) {
    const k = f.t / FX_S[f.kind];
    if (f.kind === 'commit') {
      const [sx, sy] = AT.seals[a.h ? 0 : newest(a)], x = at.x + sx, y = at.y + sy;
      over.push(g => stamp(g, x, y, f.t, a.h));
    }
    if (f.kind === 'push') {
      const p = courierOf(a, f, at, AT, t);
      floor.push(g => flyShadow(g, p.x, p.y));
      over.push(g => { const [cx, cy] = SK.centre, [kx, ky] = SK.carry; blit(g, MAPS.SKULL, half(p.x) - cx, half(p.y) - cy); if (f.t >= PICK_S) seal(g, half(p.x) - cx + kx, half(p.y) - cy + ky, 1); });
    }
    if (f.kind === 'order') {
      const p = orderOf(f, at, AT, t);
      floor.push(g => flyShadow(g, p.x, p.y));
      over.push(g => { const [cx, cy] = SK.centre, [kx, ky] = SK.carry; blit(g, MAPS.SKULL, half(p.x) - cx, half(p.y) - cy); if (p.carry) seal(g, half(p.x) - cx + kx, half(p.y) - cy + ky, 1); });
    }
    if (f.kind === 'tool-error') {
      const [sx, sy, sw, sh] = AT.screen, x = at.x + sx, y = at.y + sy;
      over.push(g => spark(g, x, y, sw, sh, k, AT.scale, t));
    }
    if (f.kind === 'task-done') {
      const [x, y] = glintAt(a);
      over.push(g => glint(g, x, y, k));
    }
  }
}
// Where a push's courier skull is (t: s), and a finished task's glint over its scribe (flat coords; both views).
export const courierOf = (a, f, at, AT, t) => { const [sx, sy] = AT.seals[a.h ? 0 : f.slot]; return courier(f.t, at.x + sx + 1.5, at.y + sy - 6, t); };
// A new child's order (actors.js): the skull from its Suzerain's desk to its own, a dip to set the seal down, and back.
export function orderOf(f, at, AT, t) {
  const [sx, sy] = AT.seals[0], to = { x: at.x + sx + 1.5, y: at.y + sy - 6 }, leg = FX_S.order * 0.42, e = k => k * k * (3 - 2 * k);
  const k = f.t < leg ? e(f.t / leg) : f.t < FX_S.order - leg ? 1 : e(Math.max(0, (FX_S.order - f.t) / leg));
  return { x: f.from.x + (to.x - f.from.x) * k, y: f.from.y + (to.y - f.from.y) * k + Math.round(2 * Math.sin(t * 6)) / 2, carry: f.t < FX_S.order / 2 };
}
export const glintAt = a => [a.h || a.pose !== 'desk' ? a.x : a.x + 6, a.h ? a.y - 17 : a.pose === 'desk' ? a.y - 25 : a.y - 20];
// The lights of an actor's reactions at its desk/console (both views): its test lamp, then each effect's, in order.
export function reactionLights(a, at, AT, now) {
  const t = now / 1000, lights = [];
  if (a.lamp) {
    const c = lampColor(a.lamp), x = at.x + AT.lamp[0] + 1.25, y = at.y + AT.lamp[1] + 1.25;
    if (c === 'on') lights.push({ x, y, r: 16, color: T.light.lampOn });
    if (c === 'red') lights.push({ x, y, r: 18, color: T.light.lampRed });
    if (c === 'dim') lights.push({ x, y, r: 6, color: T.light.lampDim });
  }
  for (const f of a.fx ?? []) {
    const k = f.t / FX_S[f.kind];
    if (f.kind === 'commit') {
      const [sx, sy] = AT.seals[a.h ? 0 : newest(a)], x = at.x + sx, y = at.y + sy;
      if (f.t > STAMP_HIT && f.t < STAMP_HIT + 0.6) lights.push({ x: x + 1.5, y: y + 1.5, r: 18 * (1 - (f.t - STAMP_HIT) / 0.6), color: T.light.stamp });
    }
    if (f.kind === 'order') { const p = orderOf(f, at, AT, t); lights.push({ x: p.x, y: p.y, r: 10, color: T.light.green, h: 12 }); }
    if (f.kind === 'push') { const p = courierOf(a, f, at, AT, t); lights.push({ x: p.x, y: p.y, r: 10, color: T.light.green }); }
    if (f.kind === 'tool-error') {
      const [sx, sy, sw, sh] = AT.screen, x = at.x + sx, y = at.y + sy;
      lights.push({ x: x + sw / 2, y: y + sh / 2, r: 34 * AT.scale * (1 - k), color: T.light.spark });
    }
    if (f.kind === 'task-done') { const [x, y] = glintAt(a); lights.push({ x, y, r: 16 * Math.sin(Math.PI * k), color: T.light.glint }); }
  }
  return lights;
}
// A purity seal (art px = 0.5): two parchment strips hanging below a red wax disc, (x, y) its top-left; wax 0 = strips only.
function seal(g, x, y, wax) {
  blit(g, wax ? MAPS.COMMIT_SEAL : MAPS.COMMIT_TAG, x - 0.5, y - 0.5); // the frames start half a px up-left of (x, y)
}
// The commit: a wax drop falls on a fresh sheet, the stamp comes down (STAMP_HIT), lifts away, the seal glints.
function stamp(g, x, y, t, small) {
  if (t < STAMP_HIT) {
    seal(g, x, y, 0);
    const d = Math.min(1, t / 0.4); // the wax drop, a blob once it lands
    if (d < 1) rect(g, x + 1, half(y + 1 - 8 * (1 - d) ** 2), 1, 1.5, I.wax);
    else { rect(g, x, y + 0.5, 3, 2, I.outline); rect(g, x + 0.5, y + 1, 2, 1, I.wax); }
  }
  const down = t < STAMP_HIT ? Math.max(0, (t - 0.35) / (STAMP_HIT - 0.35)) : t < 1.2 ? 1 : Math.max(0, 1 - (t - 1.2) / 0.5);
  if (down > 0) {
    const sy = half(y - 12 + 8.5 * down * down) + (t >= STAMP_HIT && t < 1.05 ? 0.5 : 0), sx = x;
    blit(g, MAPS.COMMIT_STAMP, sx - 0.5, sy - 0.5); // knob, brass stem, iron foot
  }
  if (!small && t > 1.5) glint(g, x + 1.5, y + 1.5, (t - 1.5) / 1.5);
}
// A servo-skull's shadow on the floor FLY_H below it (depth), so it reads as flying, not sliding.
function flyShadow(g, x, y) {
  contactShadow(g, { cx: x, cy: y + FLY_H, rx: 3.5, ry: 1.25 }, 0.5);
}
// Servo-skull courier: in from beyond the grand gate, a dip at the desk to take the sheet (PICK_S), out by the gate.
function courier(t, x, y, now) {
  const G = { x: H.entry.x, y: H.entry.y + 16 }, out = PICK_S + 0.6, e = k => k * k * (3 - 2 * k);
  let p;
  if (t < PICK_S) { const k = e(t / PICK_S); p = { x: G.x + (x - G.x) * k, y: G.y + (y - G.y) * k }; }
  else if (t < out) p = { x, y: y + 2 * Math.sin(Math.PI * (t - PICK_S) / 0.6) };
  else { const k = e(Math.min(1, (t - out) / (FX_S.push - out))); p = { x: x + (G.x - x) * k, y: y + (G.y - y) * k }; }
  p.y += Math.round(2 * Math.sin(now * 6)) / 2;
  return p;
}
// Tool error: the screen (x, y, w, h) shorts in white flashes, sparks spray up and fall, then pale smoke rises. k: 0..1.
function spark(g, x, y, w, h, k, sc, t) {
  const cx = x + w / 2, cy = y + h / 2;
  if (k < 0.3 && Math.floor(t * 20) % 2 === 0) rect(g, x, y, w, h, k < 0.12 ? I.flash : I.flameCore);
  if (k < 0.25) for (let i = 0, px = cx - 3 * sc, py = y - 0.5; i < 6; i++) { // an arc crackling over the frame
    const nx = px + 1.5 * sc, ny = y - 1.5 - 2 * sc * hash(i * 31 + Math.floor(t * 20));
    rect(g, half(px), half(Math.min(py, ny)), half(nx - px) || 0.5, Math.max(0.5, half(Math.abs(ny - py))), I.glint);
    px = nx; py = ny;
  }
  for (let i = 0; i < 12; i++) {
    const ang = -Math.PI / 2 + (i - 5.5) * 0.36 + (hash(i * 71) - 0.5) * 0.3, sp = (8 + 10 * hash(i * 13)) * sc;
    const px = cx + Math.cos(ang) * sp * k, py = cy + Math.sin(ang) * sp * k + 22 * sc * k * k; // flung up, falling back
    if (k > 0.75 - 0.3 * hash(i * 29)) continue;
    rect(g, half(px) - 0.25, half(py) - 0.25, 1, 1, k < 0.25 ? I.flash : k < 0.5 ? I.flameCore : I.flame);
    rect(g, half(px - Math.cos(ang) * 1.2), half(py - Math.sin(ang) * 1.2 + 0.5), 0.5, 0.5, I.flame);
  }
  if (k > 0.2) for (let i = 0; i < 7; i++) {
    const p = (k - 0.2) / 0.8, r = (1 + 2 * p + hash(i * 7)) * sc * (1 + 0.3 * p);
    g.fillStyle = hexA(I.sparkSmoke, 0.8 * (1 - p) ** 1.5);
    g.fillRect(half(cx + (hash(i * 97) - 0.5) * 8 * sc + Math.sin(p * 6 + i) * p - r), half(y - 1 - 14 * sc * p * (0.5 + 0.5 * hash(i * 3)) - r), 2 * r, 2 * r);
  }
}
// Gold glint: a four-point star that blooms and twinkles out. k: 0..1.
function glint(g, x, y, k) {
  const s = Math.sin(Math.PI * Math.min(1, k)), n = half(0.5 + 3 * s * (0.8 + 0.2 * Math.sin(k * 30)));
  if (s <= 0) return;
  x = half(x); y = half(y);
  rect(g, x - n, y - 0.25, 2 * n + 0.5, 0.5, I.brassLit); rect(g, x - 0.25, y - n, 0.5, 2 * n + 0.5, I.brassLit);
  rect(g, x - 0.75, y - 0.75, 1.5, 1.5, I.flameCore); rect(g, x - 0.25, y - 0.25, 0.5, 0.5, I.flash);
}

// shadow: [dx, dy, w, h] under the furniture, dy also its depth-sort line; dim: its palette while unlit.
const dimDesk = themed(t => ({ f: null, F: null, c: t.ink.screenOff })), dimConsole = themed(t => ({ c: t.ink.screenOff }));
const KIND = {
  desk: { map: 'DESK', at: null, dim: dimDesk }, // at: the sprite's anchors (fromArt)
  lectern: { map: 'LECTERN', at: null, dim: dimDesk },
  console: { map: 'CONSOLE', at: null, dim: dimConsole },
  roomcog: { map: 'ROOMCOG', at: null, dim: dimConsole }, // the rooms plan's room computer (drawComputers): its own unlit frame
};
const consoleLight = (con, lit) => ({ x: con.x + CONSOLE_AT.light[0], y: con.y + CONSOLE_AT.light[1], r: lit ? 10 : 5, color: T.light.green, h: 7 }); // h: its screen's height in the 39° view (lighting.js)

// The cache clock (O15): a scribe idle at its desk keeps its candle (each world's own desk light) while its prompt
// cache is warm: 'lit' for the first half of the cache's TTL, 'low' for the second (no world has a low-candle frame:
// the lit desk with its light pool scaled down by k, the time left over the TTL), 'out' once cold (the dimmed desk, as
// before). A working scribe stays lit; anyone not at a desk (a napper in the refectory) shows nothing: null.
export function candleOf(a, now = Date.now()) {
  if (!a || a.h || a.pose !== 'desk') return null;
  if (a.s?.status === 'busy') return { phase: 'lit', k: 1 };
  if (a.s?.status !== 'idle') return null;
  const c = a.s.cache, left = c ? c.untilMs - now : 0;
  if (left <= 0) return { phase: 'out', k: 0 };
  const k = Math.min(1, left / c.ttlMs);
  return { phase: k > 0.5 ? 'lit' : 'low', k };
}
export const candleLit = c => !!c && c.phase !== 'out';

// busy: its candle (amber, flickering); a warm idle candle: the same, its pool scaled by the time left; else the slate.
function deskLight(desk, busy, candle) {
  const K = KIND[kindOf(desk)];
  const k = busy ? 1 : candleLit(candle) ? Math.max(0.35, candle.k) : 0;
  return k
    ? { x: desk.x + K.at.candle[0], y: desk.y + K.at.candle[1], r: Math.round(22 * k), color: T.light.amber, flicker: true, h: 20 }
    : { x: desk.x + K.at.slate[0], y: desk.y + K.at.slate[1], r: 10, color: T.light.green, h: 16 };
}

// A brazier's or candle cluster's flame this frame: its <NAME>_FIRE_<n> frame drawn over the still flame at its fire
// anchor (it only adds and recolours flame), else null (the still frame). Each prop out of phase; never over a world's
// own fire art (the frame must come from the prop's own sheet): there the flame stays still, its light still flickers.
const LICK = [0, 1, 0, 2];
function flameOf(name, x, t) {
  const n = LICK[Math.floor(t * 6 + x * 0.37) & 3], f = `${name}_FIRE_${n}`;
  return n && MAPS[f] && SHEET_OF[f] === SHEET_OF[name] ? MAPS[f] : null;
}

// cog = scribes standing at the cogitator: the bank works harder (faster scroll, steam) and its lamp row tallies them.
// Drawn in the minimum scene's coordinates, moved with their room.
function drawDecorFrame(g, t, cog = 0, magosT = t, greet = false) { // magosT: the Magos's own time (mood.js); greet: a new petitioner (actors.js GREET_MS)
  const sy = 50 + WALL_DY + Math.round(2 * Math.sin(t * 4));
  flyShadow(g, 244 + H.ox + SK.centre[0], 50 + WALL_DY + SK.centre[1]);
  blit(g, MAPS.SKULL, 244 + H.ox, sy);
  g.save(); g.translate(H.ox, H.sd); drawMagos(g, MAG.x, MAG.y, magosT, greet); g.restore();
  if (!H.sanct) { g.save(); g.translate(H.dx, WALL_DY); drawCogitator(g, t, cog); g.restore(); } // the mirror hall has no bank
}

// The cogitator bank (MAPS.COGITATOR, placed by PROPS.c): its screens, lamps, reels and vents are its anchors
// (PROP_AT.COGITATOR); everything animated sits above the floor (y WALL), clear of the scribes in front.
const hash = n => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };
const [, COG_X, COG_Y] = PROPS.c.find(([name]) => name === 'COGITATOR');
const DRUM_SPIN = [1, -1, -1, 1]; // each reel's turning direction
function drawCogitator(g, t, cog) {
  const on = cog > 0, speed = on ? 6 + 2 * cog : 1.5, C = PROP_AT.COGITATOR, at = ([x, y]) => [COG_X + x, COG_Y + y];
  // centre screen: rows of green cant scrolling up, one row per 1.5 logical px, a marker then words to 1.5 px short of the edge
  const [sx, sy] = at(C.screen), [, , sw, sh] = C.screen, end = sx + sw - 1.5;
  const s = t * speed, top = Math.floor(s), off = (s - top) * 1.5;
  g.save(); g.beginPath(); g.rect(sx, sy, sw, sh); g.clip();
  for (let i = 0; i < 12; i++) {
    const row = top + i, y = half(sy + 0.5 + i * 1.5 - off);
    let x = sx + 1, h = hash(row);
    rect(g, sx, y, 0.5, 0.5, h < 0.2 ? I.glint : I.screenMark); // line marker
    while (x < end) {
      const w = Math.min(end - x, 0.5 + Math.floor((h = hash(h * 4294967296 + row)) * 6) / 2);
      rect(g, x, y, w, 0.5, h < 0.15 ? I.screenHot : h < 0.7 ? I.phosphor : I.screenDim);
      x += w + 0.5 + (h > 0.85 ? 2 : 0);
    }
  }
  if (Math.random() < perFrame(on ? 0.06 : 0.02)) rect(g, sx, sy, sw, sh, I.screenFlicker); // flicker
  g.restore();
  // side screens: left a waveform, right a bar chart
  const [wx, wy] = at(C.wave), [, , ww] = C.wave;
  for (let x = 0; x < ww; x += 0.5) {
    const y = wy + 4 + Math.round(Math.sin(x * 0.9 + t * (on ? 9 : 3)) * Math.sin(t * 0.7 + x * 0.2) * 6) / 2;
    rect(g, wx + x, y, 0.5, 0.5, I.phosphor);
  }
  const [bx, by] = at(C.bars);
  for (let i = 0; i < 7; i++) {
    const h = 1 + Math.floor(hash(i * 977 + Math.floor(t * (on ? 6 : 1.5))) * 14) / 2;
    rect(g, bx + 0.5 + i * 1.5, by + 8 - h, 1, h, i % 3 ? I.screenDim : I.phosphor);
  }
  // lamp row: idle a slow chase, busy a tally from the left, one steady lamp per scribe at the bank (the rest dark)
  const [lx, ly] = at(C.lamps);
  for (let i = 0; i < 7; i++) {
    const lit = on ? i < cog : Math.floor(t * 2) % 7 === i;
    if (!lit) rect(g, lx + 2.5 * i, ly, 1, 1, I.lampDead);
  }
  // data-drums: a light notch turning on each reel
  C.drums.forEach((d, i) => {
    const [cx, cy] = at(d), a = t * DRUM_SPIN[i] * (on ? 6 : 1.2);
    rect(g, half(cx + Math.cos(a) * 2) - 0.25, half(cy + Math.sin(a) * 2) - 0.25, 0.5, 0.5, I.brassLit);
  });
  // steam from the vent stacks: a puff every few seconds idle, a steady plume while working
  for (const v of C.vents) for (let i = 0; i < 3; i++) {
    const [vx, vy] = at(v), c = t * 0.6 + i / 3 + vx, p = c % 1;
    if (!on && Math.floor(c) % 3) continue;
    const r = 1 + p * 2.5;
    g.fillStyle = hexA(I.steam, 0.55 * (1 - p));
    g.fillRect(half(vx - r + Math.sin(c * 5) * p), half(vy - p * 9 - r), 2 * r, 2 * r);
  }
}

// The Magos on the throne: the hanging drill forearm swings 1 art px, the claw snaps, chest screen scans, optics pulse (anchors: MAGOS_AT).
const MAG = { x: 264, y: 120 };
// (x, y): the body's top-left (the throne, drawn by drawStatic in the hall, sits 4 px right and down of it).
// greet: he leans forward, his optics held lit, the claw shut.
function drawMagos(g, x, y, t, greet = false) {
  const A = MAGOS_AT, sway = Math.sin(t * 0.7) > 0 ? 0.5 : 0;
  if (greet) y += 0.5;
  blit(g, MAGOS.body, x, y);
  blit(g, MAGOS.arm, x + A.arm.x + sway, y + A.arm.y);
  if (MAGOS.claw && (greet || Math.sin(t * 1.3) > 0.85)) blit(g, MAGOS.claw, x + A.claw.x, y + A.claw.y); // the right pincer snaps shut now and then
  rect(g, x + A.chest.x, y + A.chest.y + (Math.floor(t * 5) % 3) / 2, 2, 0.5, Math.random() < perFrame(0.1) ? I.phosphorDark : I.screenHot);
  if (greet || Math.sin(t * 2.2) > 0.4) for (const e of [A.eyeL, A.eyeR]) rect(g, x + e.x, y + e.y, 0.5, 0.5, I.glint);
}

// The strip's props (stripOf): the cogitator, the recaff left of its spot, the bench under the nappers, the Magos on
// his throne at the right end, the doors between the zones (strip.js doors; the gate is drawGate's). Each stands 1 px
// behind the walk line (foot FLOOR - 1), so the scribes pass in front.
// The desktop strip has no floor: a wider, darker contact shadow makes everything stand on the taskbar.
const STRIP_SHADE = 0.75;
// A sprite widened to w art px by repeating its longest run of identical columns, preferring one with nothing under
// it (a bench's plain seat between its legs, not a pedestal), so any theme's bench stretches without new art; cached
// per sprite and width (the sprite cache keys on it).
const wide = new WeakMap();
function widened(map, w) {
  const extra = w - map[0].length;
  if (extra <= 0) return map;
  const byW = wide.get(map) ?? wide.set(map, new Map()).get(map);
  if (byW.has(w)) return byW.get(w);
  const col = i => map.map(r => r[i]).join(''), open = i => map.at(-1)[i] === '.';
  let best = [0, 0];
  const better = (a, b) => open(a[0]) !== open(b[0]) ? open(a[0]) : a[1] - a[0] > b[1] - b[0];
  for (let i = 0, start = 0; i <= map[0].length; i++) if (i === map[0].length || col(i) !== col(start)) {
    if (better([start, i], best)) best = [start, i];
    start = i;
  }
  const out = map.map(r => r.slice(0, best[1]) + r[best[0]].repeat(extra) + r.slice(best[1]));
  byW.set(w, out);
  return out;
}
const stood = e => e && { ...e, rx: e.rx * 1.3, ry: Math.max(e.ry * 1.3, 2) };
function drawStripProps(g, H, actors, now, items) {
  const t = now / 1000, cog = actors.filter(a => a.pose === 'cog').length, foot = FLOOR - 1;
  const top = map => foot - map.length / RES;
  const prop = (map, x, draw) => {
    contactShadow(g, stood(shadowOf(map, x, top(map))), STRIP_SHADE);
    items.push({ y: foot, draw: draw ?? (g2 => blit(g2, map, x, top(map))) });
  };
  prop(MAPS.COGITATOR, H.cog.x, g2 => {
    blit(g2, MAPS.COGITATOR, H.cog.x, top(MAPS.COGITATOR));
    g2.save(); g2.translate(H.cog.x - COG_X, top(MAPS.COGITATOR) - COG_Y); drawCogitator(g2, t, cog); g2.restore();
  });
  prop(MAPS.RECAFF, H.recaff.x - 18);
  for (const b of H.benches) { const m = widened(MAPS.BENCH, H.benchW * RES); prop(m, b.x); }
  for (const d of H.doors.slice(1)) { // the hall's east-wall doors, stood up: open while anyone is near (as drawDoors)
    const name = doorFrame(`strip ${d.x}`, d.kind, near(actors, d.x, FLOOR, d.x + d.w, FLOOR), now), map = ROOM.frames[name];
    prop(map, d.x, g2 => tile(g2, name, d.x, top(map)));
  }
  const tx = H.magos.x - 10; // the throne centred on the Magos' spot, the body 4 px up-left of it (as in the hall)
  prop(MAPS.THRONE, tx, g2 => { blit(g2, MAPS.THRONE, tx, top(MAPS.THRONE)); drawMagos(g2, tx - 4, top(MAPS.THRONE) - 4, t); });
}

// The desktop column's props (column.js columnOf): the lift shaft on the inner side (its head, its tiled walls, its pit),
// the cable down to the car, the car (its back under the riders, its front over them, the doors by lift.js doorsOf),
// a call lamp by each landing (lit while someone waits there or the car stands open at it), the floor slab under each
// floor line but the bottom one, and the rooms' props on their floors: the Magos' throne on the sanctum, the
// cogitator, the recaff and the bench on the refectory. Each stands 1 px behind its floor line, as in the strip.
function drawColumnProps(g, H, actors, now, items, L) {
  const t = now / 1000, cog = actors.filter(a => a.pose === 'cog').length, aw = m => m[0].length / RES, ah = m => m.length / RES;
  const prop = (map, x, foot, draw) => {
    contactShadow(g, stood(shadowOf(map, x, foot - ah(map))), STRIP_SHADE);
    items.push({ y: foot, draw: draw ?? (g2 => blit(g2, map, x, foot - ah(map))) });
  };
  const run = (map, x0, y0, x1, y1) => clipped(g, x0, y0, x1 - x0, y1 - y0, g2 => { // a tile repeated over a rect
    for (let y = y0; y < y1; y += ah(map)) for (let x = x0; x < x1; x += aw(map)) blit(g2, map, x, y);
  });
  const sx = H.shaftX, sw = aw(MAPS.SHAFT), head = ah(MAPS.SHAFT_TOP), pit = ah(MAPS.SHAFT_PIT);
  run(MAPS.SHAFT, sx, head, sx + sw, H.h - pit);
  blit(g, MAPS.SHAFT_TOP, sx, 0);
  blit(g, MAPS.SHAFT_PIT, sx, H.h - pit);
  const cy = L ? carY(L) : H.h, cw = aw(MAPS.CAR_BACK), ch = ah(MAPS.CAR_BACK), cx = H.carX - cw / 2;
  run(MAPS.CABLE, H.carX - aw(MAPS.CABLE) / 2, head, H.carX + aw(MAPS.CABLE) / 2, cy - ch);
  blit(g, MAPS.CAR_BACK, cx, cy - ch);
  const d = L ? liftDoors(L) : 0, front = MAPS[`CAR_FRONT.${d < 1 / 3 ? 'shut' : d < 2 / 3 ? 'half' : 'open'}`];
  items.push({ y: cy + 0.5, draw: g2 => blit(g2, front, cx, cy - ch) }); // over its riders (feet on cy)
  const x0 = H.side === 'right' ? sw : 0, x1 = x0 + COL_W - sw; // the floor beside the shaft
  for (const f of H.floors) {
    const lit = !!L && ([...L.calls.values()].some(c => c.from === f.key) || (L.at === f.key && d > 0));
    const lx = H.side === 'right' ? H.landing(f.key).x + 1 : H.landing(f.key).x - 1 - aw(MAPS['LAMP.off']);
    blit(g, MAPS[`LAMP.${lit ? 'on' : 'off'}`], lx, f.y - 26);
    if (f.key === 'ref') continue; // the bottom floor stands on the screen's edge
    run(MAPS.SLAB, x0 + aw(MAPS.SLAB_L), f.y, x1 - aw(MAPS.SLAB_R), f.y + ah(MAPS.SLAB));
    blit(g, MAPS.SLAB_L, x0, f.y); blit(g, MAPS.SLAB_R, x1 - aw(MAPS.SLAB_R), f.y);
  }
  const tx = H.magos.x - 10, sf = H.magos.y - 1;
  prop(MAPS.THRONE, tx, sf, g2 => { blit(g2, MAPS.THRONE, tx, sf - ah(MAPS.THRONE)); drawMagos(g2, tx - 4, sf - ah(MAPS.THRONE) - 4, t); });
  const cf = H.cog.y - 1;
  prop(MAPS.COGITATOR, H.cog.x, cf, g2 => {
    blit(g2, MAPS.COGITATOR, H.cog.x, cf - ah(MAPS.COGITATOR));
    g2.save(); g2.translate(H.cog.x - COG_X, cf - ah(MAPS.COGITATOR) - COG_Y); drawCogitator(g2, t, cog); g2.restore();
  });
  prop(MAPS.RECAFF, H.recaffAt, H.h - 1);
  for (const b of H.benches) prop(widened(MAPS.BENCH, H.benchW * RES), b.x, H.h - 1);
}

// The strip's escalation: no wall bracket to hang a beacon on and no room to light, so while any queued petition
// is stale a small red beacon blinks over the Magos (hall's colours and sweep period) and the servo-skull sits
// over the nearest petitioner (H.queue[0]) with its flying shadow (reuse the hall's sprite and flyShadow).
// ponytail: the lights it returns feed nothing yet (the strip has no lighting pass); kept for when it gets one.
function drawStripAlarm(g, H, actors, now) {
  const on = actors.some(a => !a.h && !a.leaving && a.pose === 'queue' && isStale(a.s));
  if (!on) return [];
  const t = now / 1000, blink = Math.sin(t * 5) > 0; // the hall beacon's sweep period (stepAlarm)
  const bx = H.magos.x - 10, by = H.magos.y - 1 - MAPS.THRONE.length / RES - 12; // the Magos' floor (the strip's: FLOOR)
  rect(g, bx - 1, by - 1, 3, 3, blink ? I.alarm : I.alarmGlow);
  const { x: sx, y: sy } = H.queue[0], hx = sx + 10, hy = sy - 30; // clear of the petition label (overlay.js syncLabels)
  flyShadow(g, hx, hy);
  blit(g, MAPS.SKULL, half(hx) - SK.centre[0], half(hy) - SK.centre[1], skullRed());
  return [{ x: bx, y: by, r: 14, color: T.light.beacon }, { x: hx, y: hy, r: 14, color: T.light.skullAlarm }];
}

// The room's own lights, by what they move with (see PROPS; c, e, r also + WALL_DY unless hung), plus the floor's coolant crossings on every slot
// row, the windows and the gate's braziers and void: once per scene size.
const STATIC_LIGHTS = {
  c: [{ x: 157, y: 26, r: 36, color: 'green' }, { x: 139, y: 20, r: 16, color: 'green' }, { x: 176, y: 20, r: 16, color: 'green' }, // cogitator screens
    { x: 106, y: 48, r: 14, color: 'amber', flicker: true }, { x: 96, y: 14, r: 10, color: 'amber', flicker: true, hung: true }], // ...the censer, on the wall
  e: [{ x: 198, y: 67, r: 10, color: 'amber', flicker: true }],
  r: [{ x: 222, y: 30, r: 14, color: 'green' }, { x: 248, y: 56, r: 12, color: 'green' }], // recaff, skull
  s: [{ x: 256, y: 138, r: 20, color: 'amber', flicker: true }, { x: 298, y: 138, r: 20, color: 'amber', flicker: true },
    { x: 274, y: 153, r: 14, color: 'green' }, { x: 278, y: 132, r: 9, color: 'green' }, // lord desk, Magos optics + chest screen
    { x: 276, y: 186, r: 26, color: 'red' }],
  sb: [{ x: 228, y: 197, r: 26, color: 'amber', flicker: true }, { x: 324, y: 197, r: 26, color: 'amber', flicker: true }],
};
const lightsBySize = new Map();
onTheme(() => lightsBySize.clear());
function staticLights(hall) {
  if (hall.strip) return []; // the strip has no room, no lighting pass
  const key = hall.key ?? `${hall.w}x${hall.baseH}:${hall.bays}`;
  let L = lightsBySize.get(key);
  if (!L && hall.wx) { // a west wing: the hall's own, moved east with it
    L = staticLights(hall.base).map(l => ({ ...l, x: l.x + hall.wx }));
    lightsBySize.set(key, L);
  }
  if (!L) {
    if (lightsBySize.size > 8) lightsBySize.clear();
    const { x, y } = hall.entry, { windows, channels } = propsOf(hall), at = (list, mx, my) => list.map(({ hung, ...l }) => ({ ...l, x: l.x + mx, y: l.y + (hung ? 0 : my), color: T.light[l.color] }));
    const S = STATIC_LIGHTS, floor = [], D = WALL_DY, { winBottom } = wallArt();
    // the channels' crossings glow (none in the rooms plan: it has no channel)
    if (!hall.sanct) for (let j = 0; j < hall.rows; j++) for (let fx = (50 + hall.dx) % 100; fx < hall.sw - 10; fx += 100) floor.push({ x: fx, y: D + (j ? 119 + 64 * j : 117), r: 14, z: 0 });
    for (const cx of channels) for (let j = 0; j < hall.rows - 1; j++) floor.push({ x: cx + 1, y: D + 150 + 64 * j, r: 14, z: 0 }); // z: on the floor (lighting.js)
    const wh = winBottom - WIN_Y; // a window's light: 12 px down a 17 px window, bigger for a tall one
    L = windows.map(wx => ({ x: wx + 8, y: WIN_Y + wh * 12 / 17, r: wh > 17 ? 30 : 22 })).concat(
      ...(hall.sanct ? [at(S.s, hall.ox, hall.sd)] : [at(S.c, hall.dx, D), at(S.e, hall.sw - 200, D), at(S.r, hall.ox, D), at(S.s, hall.ox, hall.sd), at(S.sb, hall.ox, hall.sb)]).flat(), floor,
      { x: x - 23, y: y - 11, r: 26, color: T.light.amber, flicker: true }, { x: x + 23, y: y - 11, r: 26, color: T.light.amber, flicker: true }, // gate braziers
      { x, y: y - 12, r: 18, color: T.light.red },
    );
    lightsBySize.set(key, L);
  }
  return L;
}

// Doors, drawn each frame: open while any actor is within 12 logical px of the doorway.
// Leaves slide up/down inside the scriptorium's east wall (sw..sw + 8).
// A west wing room's door (hallOf().rooms): the refectorium's door frames, in the scriptorium's west wall, its 20 px
// doorway ending 2 px under its lane (inside the room's band, the next room's divider starting there). kind: the
// frames' (default: name).
const doorsOf = ({ sw, sd, wx = 0, rooms = [], sanct }) => (sanct ? [] : [
  { name: 'sanctum', x0: sw, x1: sw + 8, y0: 150 + sd, y1: 186 + sd }, // scriptorium <-> sanctum (hall.doorOut/doorIn)
  { name: 'refectory', x0: sw, x1: sw + 8, y0: 78 + WALL_DY, y1: 98 + WALL_DY }, // scriptorium <-> refectorium (hall.refOut/refIn)
  ...rooms.map(R => ({ name: `w:${R.id}`, kind: 'refectory', x0: wx - 8, x1: wx, y0: R.doorOut.y - 18, y1: R.doorOut.y + 2 })),
]);
// Is anyone within 12 logical px of the rect x0..x1, y0..y1?
const near = (actors, x0, y0, x1, y1) => actors.some(a => Math.hypot(Math.max(x0 - a.x, 0, a.x - x1), Math.max(y0 - a.y, 0, a.y - y1)) < 12);
// A door's frame this frame: its 'half' frame for SWING_MS after it starts to open or close, so the leaves pass through
// mid-swing; only when that frame comes from the door's own sheet (a world's own doors without one still jump).
const SWING_MS = 120, swings = new Map(); // key -> { open, at }
function doorFrame(key, kind, open, now) {
  let s = swings.get(key);
  if (s?.open !== open) swings.set(key, s = { open, at: s ? now : -Infinity }); // first sight: at rest
  const half = halfOf(kind);
  return half && now - s.at < SWING_MS ? half : `door ${kind} ${open ? 'open' : 'closed'}`;
}
function drawDoors(g, actors, now) {
  for (const d of doorsOf(H)) {
    const name = doorFrame(d.name, d.kind ?? d.name, near(actors, d.x0, d.y0, d.x1, d.y1), now), [ax, ay] = roomAt(name).door;
    tile(g, name, d.x0 - ax, d.y0 - ay); // leaves, lock cog, brass lintels and jambs
  }
}

// A drawn mailbox or shelf (mailbox.js mailboxDrawn): its frame and top-left, its foot anchor on its spot (both views).
export const mailboxArt = d => { const map = MAPS[d.frame], [ax, ay] = PROP_AT[d.frame.split('.')[0]].foot; return [map, half(d.x - ax), d.y - ay]; };
export function drawMailbox(g, d, map, x, y) {
  blit(g, map, x, y);
  if (d.seal) { const [sx, sy] = PROP_AT.MAILBOX.seal; blit(g, MAPS.COMMIT_SEAL, x + sx, y + sy); }
}

// The grand gate at ENTRY: the iron leaves slide apart into the piers (eased) while anyone is near.
// The void is floor-level; leaves and frame (piers + arch) are returned as a drawable at the wall's base,
// so anyone north of the wall walks behind the arch.
// The frame's entry anchor sits on hall.entry (the strip's: hall.gate); the leaves slide in its opening (PROP_AT.GATE).
let gateOpen = 0, gateTo = 0;
// The gate's leaves this frame (both views: one state): they ease open while anyone is near its opening. Returns how
// far each leaf has slid (logical px, on the art-px grid).
export function stepGate(actors, dt) {
  const A = PROP_AT.GATE, E = H.gate ?? H.entry, ox = E.x - A.entry[0] + A.opening[0], oy = E.y - A.entry[1] + A.opening[1], [ow, oh] = A.opening.slice(2);
  gateTo = near(actors, ox, oy, ox + ow, oy + oh) ? 1 : 0;
  gateOpen += (gateTo - gateOpen) * (1 - 0.82 ** (dt * 30)); // 0.18 per frame at 30 fps
  if (Math.abs(gateTo - gateOpen) < 0.01) gateOpen = gateTo; // at rest (half(0.01 * 7) is 0)
  return half(gateOpen * A.slide[0]);
}
function drawGate(g, actors) {
  const A = PROP_AT.GATE, E = H.gate ?? H.entry, GATE = { x: E.x - A.entry[0], y: E.y - A.entry[1] };
  const [ow, oh] = A.opening.slice(2), ox = GATE.x + A.opening[0], oy = GATE.y + A.opening[1];
  blit(g, MAPS.GATE_VOID, ox, oy); // the void beyond, lit by the braziers
  const s = stepGate(actors, frameDt);
  return {
    y: H.strip ? E.y - 1 : GATE.y + MAPS.GATE.length / RES, // the strip's walkers pass in front (its gate stands on FLOOR)
    draw(g2) {
      g2.save(); g2.beginPath(); g2.rect(ox, oy, ow, oh); g2.clip();
      blit(g2, MAPS.GATE_L, GATE.x + A.leafL[0] - s, GATE.y + A.leafL[1]); blit(g2, MAPS.GATE_R, GATE.x + A.leafR[0] + s, GATE.y + A.leafR[1]);
      g2.restore();
      blit(g2, MAPS.GATE, GATE.x, GATE.y);
    },
  };
}

// Escalation: while a petition has waited over 5 min, the beacon on the Sanctum wall turns (red sweep) and the
// servo-skull leaves its perch by the Magos to hover by the oldest stale petitioner, eye and searchlight red.
const beaconOf = ({ ox, sd, magos }) => (magos ? { x: magos.x - 46, y: WALL - 26 } : { x: 226 + ox, y: 118 + sd }); // the mirror hall: on the back wall
const perchOf = ({ ox, sd }) => ({ x: 297 + ox, y: 128 + sd }); // a resize moves it: the skull flies there
const skull = { ...perchOf(hallOf(0)), last: 0 };
const SKULL_SPEED = 60; // logical px per second
const skullRed = themed(t => ({ o: t.ink.alarm, O: t.ink.alarmGlow }));
// Something of the scene is mid-move (the gate's leaves, the servo-skull's flight): the app keeps its full frame rate.
export const sceneBusy = () => gateOpen !== gateTo || !!skull.flying;
// The escalation this frame (both views: one state): the oldest stale petitioner (who, null if none), the beacon, the
// skull flown a step toward it (or back to its perch): x, y (bobbing), hover (arrived by the petitioner), and the
// lights (the beacon's sweep, the skull's eye).
export function stepAlarm(actors, now) {
  const t = now / 1000, lights = [];
  const stale = actors.filter(a => !a.h && !a.leaving && a.pose === 'queue' && isStale(a.s)).sort((p, q) => p.s.sinceMs - q.s.sinceMs);
  const on = stale.length > 0, BEACON = beaconOf(H), PERCH = perchOf(H);
  if (on) {
    const sweep = Math.sin(t * 5); // the reflector's turn: the glow swings across the wall and the floor below
    lights.push({ x: BEACON.x, y: BEACON.y, r: 14, color: T.light.beacon },
      { x: BEACON.x + 20 * sweep, y: BEACON.y + 16, r: 30 + 8 * Math.abs(Math.cos(t * 5)), color: T.light.beaconSweep });
  }
  const dt = skull.last ? Math.min(0.25, (now - skull.last) / 1000) : 0;
  skull.last = now;
  const who = stale[0] ?? null, tgt = on ? { x: who.x + 34, y: who.y - 20 } : PERCH; // beside the petition label, clear of the Magos
  const dx = tgt.x - skull.x, dy = tgt.y - skull.y, d = Math.hypot(dx, dy), step = SKULL_SPEED * dt;
  skull.flying = d > step;
  if (d <= step) { skull.x = tgt.x; skull.y = tgt.y; } else { skull.x += (dx / d) * step; skull.y += (dy / d) * step; }
  const y = skull.y + Math.round(2 * Math.sin(t * 4)) / 2;
  lights.push({ x: skull.x, y, r: on ? 14 : 7, color: on ? T.light.skullAlarm : T.light.green, h: 12 });
  return { on, who, BEACON, x: skull.x, y0: skull.y, y, hover: on && d <= step, lights };
}
// The skull's red cone from its eye (bx, by) down to the petitioner's feet (fx, fy), both views.
export function searchlight(g, t, bx, by, fx, fy) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = hexA(I.searchlight, 0.1 + 0.04 * Math.sin(t * 8));
  g.beginPath(); g.moveTo(bx - 1.5, by); g.lineTo(bx + 1.5, by); g.lineTo(fx + 8, fy + 1); g.lineTo(fx - 8, fy + 1); g.closePath(); g.fill();
  g.restore();
}
function drawAlarm(g, actors, now) {
  const t = now / 1000, { on, who, BEACON, y, hover, lights } = stepAlarm(actors, now);
  drawBeacon(g, t, on, BEACON);
  if (hover) searchlight(g, t, skull.x - SK.centre[0] + SK.beam[0], y - SK.centre[1] + SK.beam[1], who.x, who.y); // hovering: a red searchlight down onto the petitioner
  flyShadow(g, skull.x, skull.y);
  blit(g, MAPS.SKULL, half(skull.x) - SK.centre[0], half(y) - SK.centre[1], on ? skullRed() : undefined);
  return lights;
}

// Alarm beacon on its wall bracket: its dome lit or dark, the reflector strip sweeping across the dome when on, under the
// cage (room tiles 'beacon on/off', 'beacon cage'; anchors: centre on the bracket point, the dome the sweep crosses).
function drawBeacon(g, t, on, { x, y }) {
  const A = roomAt('beacon off'), fx = x - A.centre[0], fy = y - A.centre[1];
  tile(g, on ? 'beacon on' : 'beacon off', fx, fy);
  if (on) {
    const [sx0, sy, sw, sh] = A.sweep, p = (t * 2.5) % 1, sx = half(fx + sx0 + p * (sw - 0.5));
    rect(g, sx, fy + sy, 0.5, sh, I.alarmGlow);
    if (sx + 0.5 < fx + sx0 + sw) rect(g, sx + 0.5, fy + sy, 0.5, sh, I.beaconSweep);
  }
  tile(g, 'beacon cage', fx, fy);
}

// The anchors above from the active art (a theme may redraw desks, the skull... with its own anchors). A change drops
// the paper piles: their sheets were laid out on the old surfaces.
function fromArt() {
  DESK_AT = { ...PROP_AT.DESK, scale: 1 }; LECTERN_AT = { ...PROP_AT.LECTERN, scale: 1 }; CONSOLE_AT = { ...PROP_AT.CONSOLE, scale: 0.6 }; ROOMCOG_AT = PROP_AT.ROOMCOG;
  KIND.desk.at = DESK_AT; KIND.lectern.at = LECTERN_AT; KIND.console.at = CONSOLE_AT; KIND.roomcog.at = ROOMCOG_AT;
  SK = PROP_AT.SKULL; // centre (its position), carry (a pushed sheet), beam (the searchlight)
  PAPER = papers();
}
fromArt();
onTheme(() => { fromArt(); piles.clear(); });
// What the 39° layer (scene39.js) draws with: the same paper, effects, animations and lights, projected there.
export { MAG, KIND, kindOf, paperTop, paperFloor, seal, stamp, spark, glint, puff, flare, bundle, flyShadow, spinCog,
  newest, stamping, deskScreen, flameOf, drawCogitator, drawBeacon, staticLights, deskLight, consoleLight, computerAt, computerLight, doorsOf, doorFrame, near, skullRed };
