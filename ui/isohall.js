// The 39° hall's static part: room shell (floors, the north and west walls, cutaway inner walls, channels, pipes) and
// every static prop, rendered once per size/theme/day by the z-buffer (iso.js) into a canvas (app.js background()).
// World (art px, iso.js): a floor point (x, y >= WALL) is u = 2x, v = 2(y - WALL), z = 0; the back wall band (y < WALL)
// is the plane v = 0, z = 2(WALL - y). Everything stays inside the hall's world box u 0..2w, v 0..2(h - WALL),
// z 0..2 WALL, so the projected scene fits view.js sceneSize(hall).
import { IsoBuf, P39, VS39 } from './iso.js';
import { WALL, WALL_DY, WING_W, WING_DIV } from './layout.js';
import { STANDING } from './scene.js';
import { propsOf, hung } from './props.js';
import { wallArt, WIN_Y } from './wallart.js';
import { cellFrame } from './room.js';
import { MAPS, PROP_AT, ROOM, RES } from './sprites.js';
import { sheetOf, build39 } from './faces.js';
import { aoBands } from './depth.js';
import { T, rgb, blendInto } from './theme.js';
import { vistaOn, coverAt, glassOver, skyBodyAt, windowInk, glassOf } from './vista.js';
import { SKY } from './sprites.js';

export const SLAB_Z = 8; // a cutaway inner wall: 4 logical px, walls down (the rooms behind stay in view)
export const JAMB_UP = (SLAB_Z + 4) / 2; // a doorway jamb's top, logical px over the floor (wingPlan): a room's sign stands on it (overlay.js)
const FOOT = 8; // the wall foot, art rows (flat: 4 logical px)
const STRIP = Math.ceil(4 * VS39); // a 4-row floor strip (channel, sill) across v: 4 screen rows
const WALL_V0 = 4; // props against the back wall stand in front of the pipe run (v 1..4)
const CAP = '7'; // the top of a full-height wall
const cut = (i, j, U, J) => (i === 0 || j === 0 || i === U - 1 || j === J - 1 ? 'l' : 'm'); // a cutaway wall's lit top, its rim lighter
export const fx = x => Math.round(2 * x), fy = y => Math.round(2 * (y - WALL));

// Every surface of the hall in world coords. kind: floor (a top at z = 0), strip (a floor band over it: channels,
// sills), wall (full height, 1 unit thick, inside the hall's box: north at v 0, west at u 0), slab (a cutaway inner
// wall, SLAB_Z high, lit cap), box (pipes and fittings on the north wall). tex: the room tile (ROOM.frames) it shows;
// foot: the wall foot band under it. Doors (the flat doors' y) are gaps between an east wall's slabs.
export function roomPlan(hall) {
  if (hall.wx) return wingPlan(hall);
  if (hall.sanct) return mirrorPlan(hall);
  const { w, h, sw, rx, ox, dx, sd, split, baseH, rows, bays, dy } = hall, D = WALL_DY;
  const U = 2 * w, V = fy(h), Z = 2 * WALL, S = [];
  const add = (kind, name, tex, u0, u1, v0, v1, z0, z1, more) => S.push({ kind, name, tex, u0, u1, v0, v1, z0, z1, ...more });
  const floor = (name, tex, x0, x1, y0, y1) => add('floor', name, tex, fx(x0), fx(x1), fy(y0), fy(y1), 0, 0);
  floor('scriptorium', 'floor', 0, sw, WALL, h);
  floor('passage', 'sanctum passage', sw, rx, WALL, h); // under the east wall: shows in its doorways
  floor('refectorium', 'floor', rx, w, WALL, split - 10);
  floor('sanctum', 'sanctum floor', rx, w, split, baseH);
  // the north wall, as the flat band draws it: scriptorium plates, the east wall's dark column, the right column's
  add('wall', 'north', 'wall', 0, fx(sw), 0, 1, 0, Z, { foot: true });
  add('wall', 'north east wall', 'wall dark', fx(sw), fx(rx), 0, 1, 0, Z);
  add('wall', 'north right', 'wall east', fx(rx), U, 0, 1, 0, Z, { foot: true });
  add('wall', 'west', 'wall', 0, 1, 0, V, 0, Z, { foot: true });
  // cutaway inner walls; the doors as in scene.js doorsOf (refectory 78..98 + D, sanctum 150..186 + sd)
  const slab = (name, x0, x1, y0, y1, tex = 'wall') => { if (y1 > y0) add('slab', name, tex, fx(x0), fx(x1), fy(y0), fy(y1), 0, SLAB_Z); };
  const r0 = 78 + D, r1 = 98 + D, d0 = 150 + sd, d1 = 186 + sd;
  slab('east wall', sw, rx, WALL, r0); slab('east wall', sw, rx, r1, d0); slab('east wall', sw, rx, d1, h);
  // each doorway: an open gap, a post at either end (brass-capped iron, a little proud of the low wall); walls down,
  // no lintel and no door leaves
  for (const [y0, y1] of [[r0, r1], [d0, d1]]) {
    const u0 = fx(sw) - 2, u1 = fx(rx) + 2, v0 = fy(y0), v1 = fy(y1);
    add('box', 'jamb', 'pillar', u0, u1, v0 - 4, v0, 0, SLAB_Z + 4);
    add('box', 'jamb', 'pillar', u0, u1, v1, v1 + 4, 0, SLAB_Z + 4);
  }
  add('slab', 'refectorium/sanctum', 'wall', fx(rx), U, fy(split - 10), fy(split), 0, SLAB_Z); // its hangings go with it (placeProps)
  slab('sanctum west', rx + 2, rx + 12, split - 2, d0); slab('sanctum west', rx + 2, rx + 12, d1, baseH); // the pillars
  slab('sanctum east', rx + 126, rx + 136, split - 2, baseH);
  if (dy) slab('bays', rx, w, baseH, h, 'wall');
  // floor strips: a coolant channel under each slot row, the vertical channels, each bay's sill
  const strip = (name, tex, u0, u1, v0, v1) => add('strip', name, tex, u0, u1, v0, v1, 0, 0);
  for (let j = 0; j < rows; j++) { const v = fy(D + (j ? 118 + 64 * j : 116)); strip('channel', 'channel h', 0, fx(sw), v, v + STRIP); }
  for (const x of propsOf(hall).channels) strip('channel', 'channel v', fx(x), fx(x) + 4, 0, V);
  for (let k = 1; k <= bays; k++) { const v = fy(56 + D + 64 * (rows - bays + k - 1)); strip('sill', 'sill', 0, fx(sw), v, v + STRIP); }
  // the pipe run along the north wall (y 4..7), its fittings (y 3..8), the two pipes down behind the cogitator
  const pz = 2 * (WALL - 7);
  add('box', 'pipe', 'pipe h', 0, fx(sw), 1, 4, pz, pz + 6);
  add('box', 'pipe', 'pipe h', fx(rx), U, 1, 4, pz, pz + 6);
  const fits = [20, 64, 110, 150, 190, ...Array.from({ length: Math.max(0, Math.ceil((sw - 236) / 40)) }, (_, i) => 230 + 40 * i), 230 + ox, 280 + ox, 330 + ox];
  for (const x of fits) add('box', 'fitting', 'fitting h', fx(x), fx(x) + 6, 1, 5, pz - 2, pz + 8);
  for (const x of [144 + dx, 194 + dx]) add('box', 'pipe', 'pipe v', fx(x), fx(x) + 6, 1, 4, 2 * 4, pz);
  return { U, V, Z, surfaces: S };
}

// The mirror hall (the rooms plan, layout.js mirrorHall): one floor the window's width, the Sanctum's floor a strip
// down the middle column to the bottom aisle, a low rail (a slab half a cutaway wall's height) down both its long sides
// with an opening at every lane (layout.js mirrorRoute crosses there); the east edge a dark cutaway wall; no floor
// channel (nothing runs through a room) and no bay sill (bays only lengthen the one floor); the pipe run along the north
// wall.
function mirrorPlan(hall) {
  const { w, h, sw, sanct, lanes, aisleY } = hall;
  const U = 2 * w, V = fy(h), Z = 2 * WALL, S = [];
  const add = (kind, name, tex, u0, u1, v0, v1, z0, z1, more) => S.push({ kind, name, tex, u0, u1, v0, v1, z0, z1, ...more });
  const strip = (name, tex, u0, u1, v0, v1) => add('strip', name, tex, u0, u1, v0, v1, 0, 0);
  add('floor', 'scriptorium', 'floor', 0, fx(sw), fy(WALL), V, 0, 0);
  strip('sanctum', 'sanctum floor', fx(sanct.x0), fx(sanct.x1), 0, fy(aisleY));
  add('wall', 'north', 'wall', 0, fx(sw), 0, 1, 0, Z, { foot: true });
  add('wall', 'north east wall', 'wall dark', fx(sw), U, 0, 1, 0, Z);
  add('wall', 'west', 'wall', 0, 1, 0, V, 0, Z, { foot: true });
  add('slab', 'east', 'wall dark', fx(sw), U, 1, V, 0, SLAB_Z);
  const RAIL = SLAB_Z / 2, top = WALL + 4;
  for (const x of [sanct.x0, sanct.x1]) {
    let y = top;
    for (const l of lanes.filter(l => l > top && l < aisleY).concat(aisleY)) {
      const y1 = l === aisleY ? aisleY : l - 5;
      if (y1 > y) add('slab', 'sanctum rail', 'wall', fx(x) - 1, fx(x) + 1, fy(y), fy(y1), 0, RAIL);
      y = l + 5;
    }
  }
  const pz = 2 * (WALL - 7);
  add('box', 'pipe', 'pipe h', 0, fx(sw), 1, 4, pz, pz + 6);
  for (let x = 20; x < sw - 6; x += 40) add('box', 'fitting', 'fitting h', fx(x), fx(x) + 6, 1, 5, pz - 2, pz + 8);
  return { U, V, Z, surfaces: S };
}

// A hall with the west wing (layout.js hallOf wx, rooms): the hall without it moved east by the wing, its west wall
// now the wing's; the wing's floor, its north wall as the right column's, the scriptorium's west wall a cutaway slab
// broken at each room's door with a jamb either side (as the east wall), each room's divider a slab; the last room
// runs down to the hall's bottom.
function wingPlan(hall) {
  const { w, h, wx, rooms } = hall, B = roomPlan(hall.base), X = fx(wx), U = 2 * w, V = fy(h), Z = 2 * WALL;
  const S = B.surfaces.filter(s => s.name !== 'west').map(s => ({ ...s, u0: s.u0 + X, u1: s.u1 + X }));
  const add = (kind, name, tex, u0, u1, v0, v1, z0, z1, more) => S.push({ kind, name, tex, u0, u1, v0, v1, z0, z1, ...more });
  const slab = (name, x0, x1, y0, y1) => { if (y1 > y0) add('slab', name, 'wall', fx(x0), fx(x1), fy(y0), fy(y1), 0, SLAB_Z); };
  add('floor', 'wing', 'floor', 0, X, 0, V, 0, 0);
  add('wall', 'north wing', 'wall east', 0, fx(WING_W), 0, 1, 0, Z, { foot: true });
  add('wall', 'north west wall', 'wall dark', fx(WING_W), X, 0, 1, 0, Z);
  add('wall', 'west', 'wall', 0, 1, 0, V, 0, Z, { foot: true });
  const pz = 2 * (WALL - 7);
  add('box', 'pipe', 'pipe h', 0, fx(WING_W), 1, 4, pz, pz + 6);
  let y = WALL;
  for (const R of rooms) { // the doorway: the refectorium's (scene.js doorsOf), on the room's lane
    const y0 = R.doorOut.y - 18, y1 = R.doorOut.y + 2, u0 = fx(WING_W) - 2, u1 = X + 2;
    slab('west wall', WING_W, wx, y, y0);
    add('box', 'jamb', 'pillar', u0, u1, fy(y0) - 4, fy(y0), 0, SLAB_Z + 4);
    add('box', 'jamb', 'pillar', u0, u1, fy(y1), fy(y1) + 4, 0, SLAB_Z + 4);
    y = y1;
    if (R.top) slab('wing divider', 0, WING_W, R.top, R.top + WING_DIV);
  }
  slab('west wall', WING_W, wx, y, h);
  return { U, V, Z, surfaces: S };
}

// The floor's ambient occlusion bands in this view (depth.js aoBands, the cutaway south wall left out): with a west
// wing, the hall's own moved east (its back wall's band no longer runs across the wing), then the wing's back wall,
// each room's divider, both faces of the scriptorium's west wall (8 px, as aoBands').
export function wingBands(hall) {
  const own = aoBands(hall.base ?? hall).filter(b => !(b.side === 's' && b.x === 0)).map(b => ({ ...b, x: b.x + (hall.wx ?? 0) }));
  if (!hall.wx) return own;
  const A = 8, H = hall.h - WALL;
  return own.concat({ x: 0, y: WALL, w: WING_W, h: A, side: 'n' }, ...hall.rooms.filter(R => R.top).map(R => ({ x: 0, y: R.y, w: WING_W, h: A, side: 'n' })),
    { x: WING_W - A, y: WALL, w: A, h: H, side: 'e' }, { x: hall.wx, y: WALL, w: A, h: H, side: 'w' });
}

// The projected bounding box of the hall's world box (the same 6 points as view.js sceneSize): logical w, h, and the
// art-px offset that puts it at (0, 0).
export function bounds(hall) {
  const U = 2 * hall.w, V = fy(hall.h), Z = 2 * WALL;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [u, v, z] of [[0, 0, Z], [U, 0, Z], [0, 0, 0], [U, 0, 0], [0, V, 0], [U, V, 0]]) {
    const [X, Y] = P39(u, v, z);
    minX = Math.min(minX, X); maxX = Math.max(maxX, X); minY = Math.min(minY, Y); maxY = Math.max(maxY, Y);
  }
  return { w: Math.ceil((maxX - minX) / 2), h: Math.ceil((maxY - minY) / 2), ox: -minX, oy: -minY };
}

// A room tile's texel at (i, r) of a W x H rect, by the tile's fill rule (room.js tile()): texOf(name)(i, r, W, H),
// the tile looked up once (called per pixel).
const NO_RULE = {};
function texOf(name) {
  const t = ROOM.tiles[name] ?? NO_RULE, f = ROOM.frames[name], th = f.length, tw = f[0].length;
  if (t.fill === 'repeat' && t.mix?.length) return (i, r) => ROOM.frames[cellFrame(name, (i / tw) | 0, (r / th) | 0)][r % th][i % tw];
  if (t.fill === 'repeat') { const top = t.top && ROOM.frames[t.top]; return (i, r) => (top && r < th ? top : f)[r % th][i % tw]; }
  if (t.fill === 'repeat-x' || t.fill === 'repeat-y') return (i, r) => f[r % th][i % tw];
  if (t.fill === 'nine') {
    const E = t.edge, m = (k, K, n) => (k < E ? k : k >= K - E ? n - (K - k) : E + ((k - E) % (n - 2 * E)));
    return (i, r, W = 0, H = 0) => f[m(r, H, th)]?.[m(i, W, tw)] ?? '.';
  }
  return (i, r) => f[r]?.[i] ?? '.';
}
const wallTex = (tex, foot, Z) => { const a = foot && texOf('wall foot'), b = texOf(tex); return (i, r) => (foot && r >= Z - FOOT ? a(i, r - Z + FOOT) : b(i, r)); };

// Props that stand on the floor and get a contact shadow: scene.js STANDING. On the north wall: hung(), the tall banner.
const onWall = (name, y) => name === 'HANGING' || hung(name, y);
// How far a details-only face sheet reaches toward the viewer from its back (v).
const depthOf = s => s.d || Math.max(1, ...s.details.map(p => p.v + (p.kind === 'box' ? p.d : p.kind === 'cyl' ? p.map[0].length >> 1 : p.kind === 'disc' ? p.t ?? 2 : 1)));

// The sanctum's back wall band in the flat hall (scene.js drawStatic: 'wall sanctum' split..split + 30, its foot the
// last 4 px): what hangs in it in the flat hall is left out of the 39° view (its wall there is a low cutaway).
const sanctumBand = ({ split }) => ({ y0: split, y1: split + 30 });
// A z-buffer seen SHIFTED up by Z (a face sheet resting on something, or hung on a wall): build39 builds from z = 0.
const lift = (buf, Z) => ({
  put: (u, v, z, c, id, face, dz) => buf.put(u, v, z + Z, c, id, face, dz),
  box: o => buf.box({ ...o, z0: o.z0 + Z, z1: o.z1 + Z }),
  bill: (m, u, v, z, id, dz, name) => buf.bill(m, u, v, z + Z, id, dz, name),
});

// Where each prop of propsOf(hall) goes, from its flat frame's bottom row yb = y + height (its floor contact):
//   on 'wall'  hung in the flat hall on the north wall (hung(), plane v 0); z from how far above the wall's foot it
//              sits in the flat frame. What hangs in the sanctum's wall band is left out (a low wall in this view)
//   on 'floor' everything else, its frame's bottom row on the floor line yb; when yb is above the wall foot (books
//              and stacks on a shelf's top), resting at that height (z0) against the north wall
// -> [{ name, map, sheet (face sheet or null: an upright frame), on, u0 (frame column 0), v0 (its back), z0, z1,
//      foot: its floor footprint { u0, u1, v0, v1 } }]
export function placeProps(hall) {
  const art = wallArt(), band = sanctumBand(hall), out = [];
  for (let [name, x, y, alt] of propsOf(hall).props) {
    if (name === 'HANGING' && !art.tallHang) { name = 'BANNER'; x += 0.5; y = 10; } // the short banner, where it hung
    if (alt && name === 'SHELF') name = art.shelfB; // the second shelf design, its own face sheet
    const map = alt && name === 'HANGING' ? art.hangB : MAPS[name], fw = map[0].length, fh = map.length, yb = y + fh / RES, u0 = fx(x);
    const s = sheetOf(name), sheet = s && (s.front || s.details.length) ? s : null, d = sheet ? depthOf(sheet) : 1;
    const foot = (v0, dd = d) => (sheet?.front ? { u0: u0 + sheet.x0, u1: u0 + sheet.x0 + sheet.w, v0, v1: v0 + dd } : { u0, u1: u0 + fw, v0, v1: v0 + dd });
    const hang = (v0, top) => out.push({ name, x, y, yb, map, sheet, on: 'wall', u0, v0, z0: top - fh, z1: top, foot: foot(v0) });
    if (onWall(name, y)) hang(sheet ? WALL_V0 : 0, 2 * (WALL - y));
    else if (x >= hall.rx && y >= band.y0 && yb <= band.y1) continue; // hung on the sanctum's wall: the low wall has none
    else {
      const z0 = yb < WALL ? 2 * (WALL - yb) : 0, v0 = z0 ? WALL_V0 : Math.max(WALL_V0, fy(yb) - d);
      out.push({ name, x, y, yb, map, sheet, on: 'floor', u0, v0, z0, z1: z0 + fh, foot: foot(v0) });
    }
  }
  // what rests on a shelf (the flat art overlaps its top by a few px) stands exactly on that shelf's top
  for (const p of out) if (p.on === 'floor' && p.z0) {
    const q = out.find(s => (s.name === 'SHELF' || s.name === 'SHELF_B') && !s.z0 && s.foot.u0 <= (p.foot.u0 + p.foot.u1) / 2 && (p.foot.u0 + p.foot.u1) / 2 < s.foot.u1);
    if (q) { p.z1 += q.z1 - p.z0; p.z0 = q.z1; }
  }
  return out;
}

// The 3D view's props (buildHallInto's adaptProps, hall3d.js): a wax SEAL hangs on the front of the desk it stands
// before (the flat art overlaps the desk, the 39° view shows it there; in 3D it stood alone on the floor), its back on
// the desk's front, its top flush with the desk's top.
export function sealsOnDesk(props) {
  return props.map(p => {
    if (p.name !== 'SEAL' || p.on !== 'floor') return p;
    const mid = (p.foot.u0 + p.foot.u1) / 2, d = props.find(q => q.name === 'LORD_DESK' && q.foot.u0 <= mid && mid < q.foot.u1);
    if (!d) return p;
    const v0 = d.foot.v1, z0 = d.z1 - (p.z1 - p.z0);
    return { ...p, v0, z0, z1: d.z1, foot: { ...p.foot, v0, v1: v0 + (p.foot.v1 - p.foot.v0) } };
  });
}

export const ID = { floor: 1, strip: 2, wall: 3, slab: 4, box: 5, window: 6, decal: 7, prop: 10 };

// The grand gate at the scriptorium's bottom edge, from its face sheet (piers, spires, arch, keystone, emblem), its frame
// column 0 at u0, its back at v0, the flat frame's bottom row on the floor: the dynamic layer (scene39.js) builds it,
// lays the void (GATE_VOID) in its opening on the plane v0 + leaves.v and slides the iron leaves (GATE_L / GATE_R) on
// the plane in front of it (leaves: its 'leaves' part, v and d from the gate's back).
export function gateOf(hall) {
  const sheet = sheetOf('GATE');
  return { sheet, u0: fx(hall.entry.x - PROP_AT.GATE.entry[0]), v0: fy(hall.h) - depthOf(sheet), leaves: sheet.details.find(p => p.name === 'leaves') };
}

// The 3D view's two other walls (hall3d.js; the 39° view has none: they would hide the hall): the south wall along the
// plan's far edge and the east wall along its right one, the north wall's tiles, foot and height. -> { south, east, U, V }
// as surfaces' boxes for buf.box, U and V the planes they stand on.
export function outerWalls(hall) {
  const plan = roomPlan(hall), Z = plan.Z, U = Math.max(...plan.surfaces.map(s => s.u1)), V = Math.max(...plan.surfaces.map(s => s.v1));
  const tex = wallTex('wall', true, Z);
  return {
    U, V,
    south: { u0: 0, u1: U + 1, v0: V, v1: V + 1, z0: 0, z1: Z, id: ID.wall, top: () => CAP, front: tex },
    east: { u0: U, u1: U + 1, v0: 0, v1: V, z0: 0, z1: Z, id: ID.wall, top: () => CAP, side: (j, r, J) => tex(J - 1 - j, r) },
  };
}

// The hall's static part built into buf (an IsoBuf, or anything with its box, decal, bill and put: the 3D view's
// voxels, hall3d.js): the room's surfaces, the windows on the north wall, every prop where placeProps puts it.
// -> { plan, ids: the props' ids (outlined), feet: the standing props' footprints and tops z1 (contact shadows), placed: each
// window ({ name: 'window', foot }) and prop as placed, with its ids (hall3d.js wallsOf) }
export function buildHallInto(buf, hall, adapt = s => s, adaptProps = ps => ps) { // adapt, adaptProps: a surface, the props, as this view builds them (hall3d.js)
  const plan = roomPlan(hall), Z = plan.Z;
  for (const s of plan.surfaces.map(adapt)) {
    if (s.kind === 'door') continue; // the dynamic layer's
    const box = { u0: s.u0, u1: s.u1, v0: s.v0, v1: s.v1, z0: s.z0, z1: s.z1, id: ID[s.kind] }, tx = s.kind === 'wall' ? null : texOf(s.tex);
    if (s.kind === 'floor' || s.kind === 'strip') buf.box({ ...box, z0: -1, top: (i, j, W, J) => tx(i, j, W, J), tdz: s.kind === 'floor' ? -3 : -2.5 });
    else if (s.kind === 'wall') buf.box({ ...box, top: () => CAP, // one face each: a 1-unit wall's other face would overdraw its edge
      ...(s.name === 'west' ? { side: ((tex) => (j, r, J) => tex(J - 1 - j, r))(wallTex(s.tex, s.foot, Z)) } : { front: wallTex(s.tex, s.foot, Z) }) });
    else if (s.kind === 'slab') buf.box({ ...box, top: cut, front: (i, r) => tx(i, r + 20), side: (j, r) => tx(j, r + 20) }); // plates below their seam row
    else if (s.name === 'jamb' || s.name === 'lintel') buf.box({ ...box, top: cut, front: (i, r) => tx(i, r), side: (j, r) => tx(j, r) });
    else buf.box({ ...box, front: (i, r) => tx(i, r), top: i => tx(i, 0), side: (j, r) => tx(s.u1 - s.u0 - 1, r) });
  }
  // what hangs on the north wall: the windows (glass recoloured by day/night when painted); then every prop where
  // placeProps puts it: decals or face sheets on a wall plane, face sheets built in 3D or upright frames on the floor
  const art = wallArt();
  const placed = []; // what was put where, for the 3D view (hall3d.js wallsOf): each window's columns, each prop with its ids
  for (const x of propsOf(hall).windows) {
    const u0 = fx(x + art.winDx);
    buf.decal(art.win, 'v', 0, u0, 2 * (WALL - WIN_Y) - 1, ID.window);
    placed.push({ name: 'window', on: 'wall', foot: { u0, u1: u0 + art.win[0].length, v0: 0, v1: 1 }, ids: [ID.window] });
  }
  let id = ID.prop;
  const ids = new Set(), feet = [];
  for (const p of adaptProps(placeProps(hall))) {
    if (p.on === 'wall' && !p.sheet) { buf.decal(p.map, 'v', p.v0, p.u0, p.z1 - 1, ID.decal); placed.push({ ...p, ids: [ID.decal] }); continue; }
    const b = p.z0 ? lift(buf, p.z0) : buf;
    if (p.sheet) { build39(b, p.sheet, p.u0, p.v0, id); ids.add(id).add(id + 1); placed.push({ ...p, ids: [id, id + 1] }); id += 2; }
    else { b.bill(p.map, p.u0 + (p.map[0].length >> 1), p.v0, 0, id); ids.add(id); placed.push({ ...p, ids: [id] }); id++; }
    if (p.on === 'floor' && !p.z0 && STANDING.has(p.name)) feet.push({ ...p.foot, z1: p.z1, name: p.name }); // z1, name: its top, what it is (hall3d.js: a nap on a bench)
  }
  return { plan, ids, feet, placed };
}

// The north wall's dressing laid again on another wall (hall3d.js wallsOf: the 3D view's west, south and east walls;
// westInto: the 39° view's west wall), the same rhythm in both views.
// wallGroups: its pieces (placed: on the wall, or standing against it, v0 <= NEAR), grouped where their columns overlap,
// along u: [{ a0, a1, pieces: [{ p, u0, u1, stands, only }] }]; only: the north wall's alone (ONLY_NORTH: the Hall of
// Honours plaque, behind the Magos)
export const NEAR = 4, UNIT_GAP = 16, WALL_END = 5, ONLY_NORTH = new Set(['HONOURS']); // WALL_END: a wall's end margin
export function wallGroups(placed) {
  const pieces = placed.filter(p => p.on === 'wall' || p.v0 <= NEAR).map(p => ({ p, u0: p.foot.u0, u1: p.foot.u1, stands: p.on !== 'wall', only: ONLY_NORTH.has(p.name) })).sort((a, c) => a.u0 - c.u0);
  const groups = [];
  for (const q of pieces) {
    const g = groups.at(-1);
    if (g && q.u0 < g.a1) { g.a1 = Math.max(g.a1, q.u1); g.pieces.push(q); }
    else groups.push({ a0: q.u0, a1: q.u1, pieces: [q] });
  }
  return groups;
}
// The windows' units: a window group with the hanging group just after it (nothing standing in it, within UNIT_GAP), as
// the north wall pairs them; pitch: the median spacing of the units (0: fewer than two). -> { units: [{ a0, a1, parts }], pitch }
const isWin = g => g.pieces.some(q => q.p.name === 'window');
const hangs = g => !isWin(g) && !g.pieces.some(q => q.stands) && g.pieces.some(q => !q.only);
export function windowUnits(groups) {
  const units = groups.filter(isWin).map(g => {
    const n = groups[groups.indexOf(g) + 1], h = n && hangs(n) && n.a0 - g.a1 <= UNIT_GAP ? n : null;
    return { a0: g.a0, a1: (h ?? g).a1, parts: h ? [g, h] : [g] };
  });
  const a = units.map(x => x.a0), pitch = a.length > 1 ? a.slice(1).map((x, i) => x - a[i]).sort((x, y) => x - y)[(a.length - 1) >> 1] : 0;
  return { units, pitch };
}
// The units along a wall L long, from its left end seen from inside: one every pitch over [end, L - end], centred, the
// north's units by turns (a north wall of one unit: that one, centred); skip(a0, a1): a span left bare (the gate).
// -> [{ x: the unit, at, d: at - x.a0 }]
export function unitsAlong({ units, pitch }, L, end, skip = () => false) {
  if (!units.length) return [];
  const w = Math.max(...units.map(x => x.a1 - x.a0)), n = pitch > 0 ? Math.max(1, Math.floor((L - 2 * end - w) / pitch) + 1) : 1;
  const a0 = end + Math.floor((L - 2 * end - w - (n - 1) * pitch) / 2), out = [];
  for (let k = 0; k < n; k++) {
    const x = units[k % units.length], at = a0 + k * pitch;
    if (at < end || at + x.a1 - x.a0 > L - end || skip(at, at + x.a1 - x.a0)) continue;
    out.push({ x, at, d: at - x.a0 });
  }
  return out;
}

// The 39° view's west wall dressed (renderHall39; the 3D view dresses its own, hall3d.js wallsOf): the north wall's
// windows and the hangings paired with them, at the 3D west wall's places (unitsAlong over its length V, a from its
// south end as seen from inside), its window centred where the 3D view centres it, painted on the wall's plane (u 0) as
// the north's are on theirs: a column VX deep (two units), so the hanging beside it stands twice as far off as on the
// north wall. Only what is painted (a window, a decal): a hanging built from a face sheet stays on the north wall.
export function westInto(buf, hall, placed, plan) {
  const west = plan.surfaces.find(s => s.kind === 'wall' && s.name === 'west'); if (!west) return [];
  const V = west.v1, art = wallArt(), deep = Math.ceil(buf.VX), out = [];
  for (const { x, d } of unitsAlong(windowUnits(wallGroups(placed)), V, WALL_END)) {
    const pane = x.parts[0].pieces.find(q => q.p.name === 'window'), wc = (pane.u0 + pane.u1) / 2, unit = [];
    for (const g of x.parts) for (const q of g.pieces) {
      if (q.stands || q.only) continue;
      const win = q.p.name === 'window', map = win ? art.win : !q.p.sheet && q.p.map;
      if (!map) continue;
      const w = map[0].length, vc = V - (wc + d + ((q.u0 + q.u1) / 2 - wc) * deep), from = Math.round(vc - w * deep / 2);
      unit.push({ map, from, ztop: win ? 2 * (WALL - WIN_Y) - 1 : q.p.z1 - 1, id: win ? ID.window : ID.decal, name: q.p.name, v0: from, v1: from + w * deep });
    }
    if (unit.some(o => o.v0 < WALL_END || o.v1 > V - WALL_END)) continue; // twice as deep, it would pass the wall's end: left bare
    for (const o of unit) { buf.decal(o.map, 'u', 0, o.from, o.ztop, o.id); out.push({ name: o.name, v0: o.v0, v1: o.v1 }); }
  }
  return out;
}

// The z-buffer of the hall (pure: no DOM) and its shading per pixel (0..0.8, the shadow colour's alpha).
export function renderHall39(hall, day = true) {
  const { w, h, ox: bx, oy: by } = bounds(hall);
  const buf = new IsoBuf(2 * w, 2 * h, bx, by, P39, { VS: VS39, asym: true });
  const { plan, ids, feet, placed } = buildHallInto(buf, hall);
  const west = westInto(buf, hall, placed, plan).filter(o => o.name === 'window'); // the west wall dressed as the north one
  // the grand gate moves (its leaves slide between its arch and the void): the dynamic layer draws it (gateOf)
  // west: its windows' spans along v (westInto), for their clouds, beams and night light (scene39.js, lighting.js)
  const anchors = { doors: plan.surfaces.filter(s => s.kind === 'door'), west: west.map(({ v0, v1 }) => ({ v0, v1 })) };
  // the Magos and the servo-skulls move: the dynamic layer (scene39.js) draws them

  buf.outline(ids);
  buf.outline(new Set([ID.floor, ID.wall, ID.slab, ID.box]));

  // shading: side faces darker; floor AO along every wall foot (depth.js aoBands, plus the west wall; no south wall:
  // cutaway); walls darker toward the floor; prop contact shadows baked from their footprints
  const shade = new Float32Array(buf.ch.length);
  const bands = wingBands(hall).concat({ x: 0, y: WALL, w: 8, h: hall.h - WALL, side: 'w' });
  const N = buf.ch.length, W3 = buf.world;
  for (let i = 0; i < N; i++) {
    if (buf.ch[i] === '.') continue;
    const k = buf.id[i], f = buf.face[i];
    let a = f === 2 ? 0.2 : 0;
    if ((k === ID.floor || k === ID.strip) && f === 0) {
      const x = W3[3 * i] / 2, y = W3[3 * i + 1] / 2 + WALL;
      for (const b of bands) {
        if (x < b.x || x >= b.x + b.w || y < b.y || y >= b.y + b.h) continue;
        const t = b.side === 'n' ? 1 - (y - b.y) / b.h : b.side === 's' ? (y - b.y) / b.h : b.side === 'w' ? 1 - (x - b.x) / b.w : (x - b.x) / b.w;
        a = Math.max(a, 0.45 * t);
      }
    } else if ((k === ID.wall || k === ID.slab) && f > 0 && W3[3 * i + 2] < 16) a += 0.3 * (1 - W3[3 * i + 2] / 16);
    shade[i] = Math.min(0.8, a);
  }
  const alpha = day ? 0.35 : 0.21; // flat: contact shadows 0.5 by day, 0.3 at night, soft edged
  for (const { u0, u1, v0, v1 } of feet) for (let u = u0 - 2; u < u1 + 2; u++) for (let v = v0 - 2; v < v1 + 3; v++) {
    const [sx, sy] = P39(u, v, 0), X = sx + bx, Y = sy + by;
    if (X < 0 || Y < 0 || X >= buf.w || Y >= buf.h) continue;
    const i = Y * buf.w + X;
    if ((buf.id[i] !== ID.floor && buf.id[i] !== ID.strip) || buf.face[i] !== 0) continue;
    const edge = Math.min(1, (Math.min(u - u0 + 2, u1 + 2 - u, v - v0 + 2, v1 + 3 - v) + 1) / 3);
    shade[i] = Math.min(0.8, 1 - (1 - shade[i]) * (1 - alpha * edge));
  }
  return { buf, shade, w, h, ox: bx, oy: by, anchors };
}

// The vista behind the 39° glass (vista.js): 1 on a window's 'u' / 'v' pixel where mid or near is opaque at its point
// in the wall's plane (px u, py down from the wall top), the plane the flat view samples; all 0 with no vista shown.
// 2 where no building is and a sky body is (vista.js skyBodyAt, the whole hall's wall W art px wide).
// glassPasses counts the calls (each allocates the buffer's size): buildHall39 makes none with no vista (the tests).
export const glassPasses = { n: 0 };
export function glassIn39(buf, W = 0) {
  glassPasses.n++;
  const out = new Uint8Array(buf.ch.length);
  if (!vistaOn()) return out;
  const W3 = buf.world, sky = SKY.bodies.length > 0;
  for (let i = 0; i < out.length; i++) {
    const c = buf.ch[i];
    if (buf.id[i] !== ID.window || !glassOf(c)) continue;
    const px = W3[3 * i], py = 2 * WALL - 1 - W3[3 * i + 2];
    if (coverAt(px, py)) out[i] = 1;
    else if (sky && skyBodyAt(px, py, W) >= 0) out[i] = 2;
  }
  return out;
}

// The 39° hall as a canvas (art px, RES per logical px), the art-px offset of the world origin on it, and the anchors
// of what the dynamic layer draws into it (world coords): doors [{ name, tex, u0, u1, v0, v1, z0, z1 }] (each
// doorway's leaves). Painted in
// the theme's px colours, the shading blended in; the windows' glass in the day or night colours (T.ink.window*), its
// pixels with a building of the vista behind them (glassIn39) in the darker shade, before a sky body toward its colour
// (vista.js glassOver).
export function buildHall39(hall, day = true) {
  const { buf, shade, ox, oy, anchors } = renderHall39(hall, day);
  const pal = { ...T.px }, win = { ...T.px, ...windowInk(day) }, RGB = new Map(), GLASS = new Map(), DARK = new Map();
  const colour = (c, glass) => { const m = glass ? GLASS : RGB; let v = m.get(c); if (!v) m.set(c, v = rgb((glass ? win : pal)[c] ?? '#000000')); return v; };
  const behind = vistaOn() ? glassIn39(buf, RES * hall.w) : null, over = behind?.some(f => f) ? glassOver(day) : null; // no vista: no pass
  const dark = (c, k) => { const o = k === 2 ? (c === 'u' ? 'Q' : 'R') : c.toUpperCase(); let v = DARK.get(o); if (!v) DARK.set(o, v = rgb(over[o])); return v; };
  const shadow = T.light.shadow.split(',').map(Number);
  const cv = document.createElement('canvas');
  cv.width = buf.w; cv.height = buf.h;
  const g = cv.getContext('2d'), img = g.createImageData(buf.w, buf.h), D = img.data;
  for (let i = 0; i < buf.ch.length; i++) {
    const c = buf.ch[i];
    if (c === '.' || !pal[c]) continue;
    blendInto(D, i, over && behind[i] ? dark(glassOf(c), behind[i]) : colour(c, buf.id[i] === ID.window), shade[i], shadow);
  }
  g.putImageData(img, 0, 0);
  return { canvas: cv, ox, oy, anchors, ids: buf.id };
}

// The bare floor of a built hall (buildHall39: no channel, prop or anything else drawn over it) as an opaque mask, the
// canvas's size: where a custom room's colour may go (app.js background).
export function floorMask(h39) {
  const { width: w, height: h } = h39.canvas, fm = document.createElement('canvas');
  fm.width = w; fm.height = h;
  const g = fm.getContext('2d'), img = g.createImageData(w, h);
  for (let i = 0; i < h39.ids.length; i++) if (h39.ids[i] === ID.floor) img.data[4 * i + 3] = 255;
  g.putImageData(img, 0, 0);
  return fm;
}
