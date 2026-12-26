import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { setTheme, T } from './theme.js';
import './themes.js';
import { roomPlan, bounds, renderHall39, buildHall39, placeProps, wingBands, sealsOnDesk } from './isohall.js';
import { hung as hungOn } from './props.js';
import { hallOf, WALL, SCENE, MAX_W, WING_W } from './layout.js';
import { P39 } from './iso.js';
import { setView, sceneSize, toScreen } from './view.js';
import { loadAllArt } from './sprites.js';
await loadAllArt(); // sprites.js loads the active theme's art only: these tests visit every world

// 2 hall sizes (the minimum, a big window), each without and with bays
// ...and with the west wing (O10c): three rooms, one of two rows
const WING = [{ id: 'a', color: '#c8a040', rows: 1 }, { id: 'b', color: '#40a0c8', rows: 2 }, { id: 'c', color: '#a040c8', rows: 1, empty: true }];
const halls = [hallOf(0), hallOf(2), hallOf(0, { w: MAX_W, h: 420 }), hallOf(2, { w: MAX_W, h: 420 }), hallOf(4, SCENE, WING), hallOf(2, { w: MAX_W, h: 420 }, WING)]; // the wing's 6 rows fit
setView('39');
for (const hall of halls) {
  const tag = `${hall.w}x${hall.h}:${hall.bays}`, { U, V, Z, surfaces } = roomPlan(hall);
  const named = (kind, name) => surfaces.filter(s => s.kind === kind && s.name === name);
  assert.equal(Z, 2 * WALL);
  // the north wall at full height along the whole width, the west wall along the whole depth
  const north = surfaces.filter(s => s.kind === 'wall' && s.v0 === 0 && s.v1 === 1);
  assert.equal(Math.min(...north.map(s => s.u0)), 0, tag);
  assert.equal(Math.max(...north.map(s => s.u1)), U, tag);
  north.sort((a, b) => a.u0 - b.u0).forEach((s, i, a) => i && assert.equal(s.u0, a[i - 1].u1, `${tag}: north wall gap`));
  assert.ok(north.every(s => s.z0 === 0 && s.z1 === Z), tag);
  const [west] = named('wall', 'west');
  assert.ok(west && west.u0 === 0 && west.v0 === 0 && west.v1 === V && west.z1 === Z, tag);
  // every room's floor
  for (const room of ['scriptorium', 'refectorium', 'sanctum']) assert.equal(named('floor', room).length, 1, `${tag}: ${room} floor`);
  assert.equal(named('floor', 'scriptorium')[0].v1, V, `${tag}: the scriptorium's floor reaches the hall's bottom (bays)`);
  // cutaway inner walls, lower than the outer ones
  const slabs = surfaces.filter(s => s.kind === 'slab');
  assert.ok(slabs.length >= 6, tag);
  assert.ok(slabs.every(s => s.z1 < Z), tag);
  assert.ok(slabs.every(s => s.z1 === 8), `${tag}: walls down, every inner wall 4 logical px`);
  const [back] = named('slab', 'refectorium/sanctum'); // the wall between refectorium and sanctum
  assert.equal(named('slab', 'bays').length, hall.bays ? 1 : 0, tag);
  // the east wall's door openings at the flat doors' y: the doorways (hall.refOut, doorOut) stand in gaps
  const east = named('slab', 'east wall');
  for (const door of [hall.refOut, hall.doorOut]) {
    const v = 2 * (door.y - WALL);
    assert.ok(!east.some(s => v >= s.v0 && v < s.v1), `${tag}: a door at y ${door.y} is open`);
  }
  // walls down: an open gap between two low posts, no lintel, no door leaves
  assert.ok(!surfaces.some(s => s.kind === 'door' || s.name === 'lintel'), tag);
  assert.equal(named('box', 'jamb').length, 4 + 2 * hall.rooms.length, tag);
  assert.ok(named('box', 'jamb').every(s => s.z1 === 12), tag);
  assert.equal(east.length, 3, `${tag}: two openings`);
  assert.ok(east.every(s => s.u0 === 2 * hall.sw && s.u1 === 2 * hall.rx), tag);
  // the west wing: its floor, the scriptorium's west wall open at each room's door and nowhere else, a divider over
  // every room but the first, the last room down to the hall's bottom
  if (hall.wx) {
    const westWall = named('slab', 'west wall'), gaps = hall.rooms.map(R => 2 * (R.doorOut.y - WALL));
    assert.equal(named('floor', 'wing').length, 1, tag);
    assert.ok(westWall.every(s => s.u0 === 2 * (hall.wx - 8) && s.u1 === 2 * hall.wx), `${tag}: the west wall where the flat one stands`);
    for (const v of gaps) assert.ok(!westWall.some(s => v >= s.v0 && v < s.v1), `${tag}: a door at v ${v} is open`);
    assert.equal(westWall.reduce((n, s) => n + s.v1 - s.v0, 0), V - hall.rooms.length * 40, `${tag}: walled but for the doorways`);
    assert.deepEqual(named('slab', 'wing divider').map(s => s.v0), hall.rooms.slice(1).map(R => 2 * (R.top - WALL)), tag);
    assert.equal(named('slab', 'wing below').length, 0, `${tag}: no wall below the last room`);
    assert.equal(hall.rooms.at(-1).y + hall.rooms.at(-1).h, hall.h, `${tag}: the last room down to the hall's bottom`);
    // ambient occlusion: the scriptorium's own bands moved east with it (none across the wing), the wing's back wall,
    // each divider and both faces of the west wall
    const bands = wingBands(hall), ownBand = wingBands(hall.base);
    assert.ok(ownBand.every(b => bands.some(q => q.x === b.x + hall.wx && q.y === b.y && q.w === b.w && q.side === b.side)), `${tag}: the hall's bands moved east`);
    assert.ok(!bands.some(b => b.x < hall.wx - 8 && b.x + b.w > WING_W), `${tag}: a band across the west wall`);
    for (const R of hall.rooms.slice(1)) assert.ok(bands.some(b => b.side === 'n' && b.y === R.y && b.x === 0 && b.w === WING_W), `${tag}: ${R.id}'s divider`);
    assert.ok(bands.some(b => b.side === 'e' && b.x + b.w === WING_W) && bands.some(b => b.side === 'w' && b.x === hall.wx), `${tag}: both faces of the west wall`);
  } else assert.equal(hall.rooms.length, 0, tag);
  // props: hung ones on a wall plane within its height, standing ones on their room's floor, never on a wall band
  const fy = y => 2 * (y - WALL), band = [fy(hall.split), fy(hall.split + 30)], placed = placeProps(hall);
  assert.ok(placed.length > 40, tag);
  const hung = p => p.name === 'HANGING' || hungOn(p.name, p.y);
  const shelves = placed.filter(q => q.name === 'SHELF' || q.name === 'SHELF_B');
  const roomOf = p => (p.x + p.map[0].length / 4 <= hall.sw ? 'scriptorium' : p.yb < hall.split - 6 ? 'refectorium' : 'sanctum');
  const TOL = 2; // art px: a flat frame may overlap its room's wall by a pixel (the censer by the east wall)
  assert.ok(placed.some(hung), tag);
  for (const p of placed) {
    const { u0, u1, v0, v1 } = p.foot, at = `${tag}: ${p.name} at (${u0}, ${v0}, ${p.z0})`;
    if (hung(p)) { // the north wall's hangings: on its plane, at their flat height
      assert.equal(p.on, 'wall', `${at}: hung on the north wall`);
      assert.ok(p.v0 <= 4, `${at}: on the north wall's plane`);
      assert.equal(p.z1, 2 * (WALL - p.y), `${at}: at its flat height`);
    }
    if (p.on === 'wall') {
      assert.ok(p.v0 <= 4, `${at}: only the north wall carries hangings (the sanctum's is low)`);
      assert.ok(u0 >= 0 && u1 <= U && p.z0 >= 0 && p.z1 <= Z, `${at}: within its wall`);
      continue;
    }
    if (p.z0) { // resting on a shelf's top, against the north wall
      assert.equal(p.v0, 4, `${at}: against the north wall`);
      assert.ok(shelves.some(q => q.foot.u0 <= (u0 + u1) / 2 && (u0 + u1) / 2 < q.foot.u1 && q.z1 === p.z0), `${at}: on a shelf's top`);
      continue;
    }
    const [floor] = named('floor', roomOf(p));
    assert.ok(u0 >= floor.u0 - TOL && u1 <= floor.u1 + TOL && v0 >= floor.v0 - TOL && v1 <= floor.v1 + TOL, `${at}: on the ${floor.name}'s floor`);
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    assert.ok(!slabs.some(s => cu >= s.u0 && cu < s.u1 && cv >= s.v0 && cv < s.v1), `${at}: inside a wall`);
    assert.ok(!(cu >= back.u0 && v1 > band[0] && v1 <= band[1]), `${at}: standing on the sanctum's wall band`);
  }
  // nothing outside sceneSize once projected (bounds() is the same box)
  const sz = sceneSize(hall), b = bounds(hall);
  assert.deepEqual([b.w, b.h], [sz.w, sz.h], tag);
  assert.deepEqual(toScreen(0, WALL), [b.ox / 2, b.oy / 2], `${tag}: same offset as toScreen`);
  for (const s of surfaces) for (const u of [s.u0, s.u1]) for (const v of [s.v0, s.v1]) for (const z of [s.z0, s.z1]) {
    const [X, Y] = P39(u, v, z);
    assert.ok(X + b.ox >= 0 && X + b.ox <= 2 * b.w && Y + b.oy >= 0 && Y + b.oy <= 2 * b.h, `${tag}: ${s.kind} ${s.name} (${u}, ${v}, ${z}) outside`);
  }
  for (const p of placed) for (const u of [p.foot.u0, p.foot.u1]) for (const v of [p.foot.v0, p.foot.v1]) for (const z of [p.z0, p.z1]) {
    const [X, Y] = P39(u, v, z);
    assert.ok(X + b.ox >= 0 && X + b.ox <= 2 * b.w && Y + b.oy >= 0 && Y + b.oy <= 2 * b.h, `${tag}: ${p.name} (${u}, ${v}, ${z}) outside`);
  }
}

// The render (pure part): the floor, the walls and the props all show; timing for the report.
for (const hall of [hallOf(0), hallOf(2, { w: MAX_W, h: 600 })]) {
  const t0 = performance.now(), { buf, shade, w, h } = renderHall39(hall, true), ms = performance.now() - t0;
  assert.equal(buf.w, 2 * w); assert.equal(buf.h, 2 * h);
  const ids = new Set(buf.id);
  for (const k of [1, 2, 3, 4, 5, 6, 10]) assert.ok(ids.has(k), `id ${k} drawn`);
  assert.ok(shade.some(a => a > 0.3), 'shading baked');
  console.log(`renderHall39 ${hall.w}x${hall.h} bays ${hall.bays}: ${buf.w}x${buf.h} art px, ${ms.toFixed(0)} ms`);
}
// Speed-ups of the render must not move a pixel: the char grid and the shading of the default hall and a big 2-bay
// hall, in Tier II and the vault, against hashes recorded before the T12 optimisation (iso.js box/outline, texOf).
// An art or layout change on purpose changes them: re-record (print the hash below) once the new look is checked.
// The west wing (O10c): recorded once looked at on screen.
const GRID = {
  'tier2 346x248 day': 'a2e64f0cea47', 'tier2 554x728 night': 'fb71e3e5cec3', 'vault 346x248 day': 'ebde674c9bf7', 'vault 554x728 night': '31192e1c2d40',
  'tier2 492x504 day wing': '9c659a735c86', 'vault 492x504 day wing': '2dd7273b77a9', // the rooms down to the hall's bottom, the wing's windows (2026-11-09); the west wall dressed (westInto, 2026-12-20)
};
const got = {};
for (const id of ['tier2', 'vault']) {
  setTheme(id);
  for (const [hall, day] of [[hallOf(0), true], [hallOf(2, { w: MAX_W, h: 600 }), false], [hallOf(4, SCENE, WING), true]]) {
    const { buf, shade } = renderHall39(hall, day), k = `${id} ${hall.w}x${hall.h} ${day ? 'day' : 'night'}${hall.wx ? ' wing' : ''}`;
    got[k] = createHash('sha1').update(buf.ch.join('')).update(new Uint8Array(shade.buffer)).digest('hex').slice(0, 12);
  }
}
if (process.env.RECORD) console.log(got);
for (const k in GRID) assert.equal(got[k], GRID[k], `${k}: the 39° background changed`);
// The paint (buildHall39): the windows' glass takes the night colours at night (T.ink.windowNight), not its px colour
// (Plates: no vista building behind the glass; the vista's paint is below).
{
  const { settings } = await import('./settings.js'), backdrop = settings.backdrop;
  settings.backdrop = 'plates';
  let D = null;
  globalThis.document = { createElement: () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(4 * w * h) }), putImageData: img => { D = img.data; } }) }) };
  setTheme('tier2');
  const hall = hallOf(0), { buf, shade } = renderHall39(hall, false);
  buildHall39(hall, false);
  const night = T.ink.windowNight, i = buf.id.findIndex((k, j) => k === 6 && night[buf.ch[j]] && night[buf.ch[j]] !== T.px[buf.ch[j]] && !shade[j]);
  assert.ok(i >= 0, 'an unshaded glass pixel');
  const hex = night[buf.ch[i]], want = [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16));
  assert.deepEqual([...D.slice(4 * i, 4 * i + 3)], want, `glass '${buf.ch[i]}' in the night colour`);
  delete globalThis.document;
  settings.backdrop = backdrop;
}
// The vista through the 39° glass (spec 2026-12-19-vista-design.md R3): glassIn39 flags a window's u / v pixel where
// mid or near is opaque at its point in the wall's plane (u, 2 * WALL - 1 - z), the same plane the flat view samples
// (vista.js glassMap). A hand-built VISTA as in vista.test.mjs: mid's stack covers the windows' lower rows and a spire
// four columns, near one opaque column at P (in the first window, its 200 px repeat in no other).
{
  const { VISTA } = await import('./sprites.js');
  const { settings } = await import('./settings.js');
  const { glassMap, glassOver } = await import('./vista.js');
  const { glassIn39, glassPasses, buildHallInto, ID } = await import('./isohall.js');
  const { IsoBuf, VS39 } = await import('./iso.js');
  const { WIN_Y, wallArt } = await import('./wallart.js');
  const { propsOf } = await import('./props.js');
  setTheme('tier2');
  const was = { ...VISTA }, backdrop = settings.backdrop;
  const hall = hallOf(0), art = wallArt(), win = art.win, px0 = 2 * (propsOf(hall).windows[0] + art.winDx), P = px0 + 6;
  const fill = (w, h, at) => Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => at(r, c)).join(''));
  const LAYERS = {
    mid: { rows: fill(40, 120, (r, c) => (r >= 70 || (r >= 30 && c >= 10 && c <= 13) ? '3' : '.')), horizon: 100 },
    near: { rows: fill(200, 120, (r, c) => (r >= 100 ? 'w' : c === P % 200 ? '4' : '.')), horizon: 100 },
  };
  const use = layers => { for (const k of Object.keys(VISTA)) delete VISTA[k]; Object.assign(VISTA, layers); };
  use(LAYERS); settings.backdrop = 'vista';
  // the oracle: plain arithmetic on the fixture rows, the layers' horizon on the windows' bottom row
  const horizonPy = 2 * (WIN_Y + win.length / 2);
  const opaque = (L, px, py) => { const W = L.rows[0].length, c = L.rows[py - horizonPy + L.horizon]?.[((px % W) + W) % W]; return c !== undefined && c !== '.'; };
  // the 3D view shares buildHallInto: its output is the same with the vista on and off
  const B = bounds(hall), build3 = () => { const b = new IsoBuf(2 * B.w, 2 * B.h, B.ox, B.oy, P39, { VS: VS39, asym: true }); buildHallInto(b, hall); return createHash('sha1').update(b.ch.join('')).update(b.id).digest('hex'); };
  const withVista = build3();
  settings.backdrop = 'plates';
  assert.equal(build3(), withVista, 'buildHallInto (3D) is the same with the vista on and off');
  settings.backdrop = 'vista';
  const { buf, shade } = renderHall39(hall, true), flags = glassIn39(buf), W3 = buf.world;
  assert.equal(flags.length, buf.ch.length);
  let on = 0, off = 0;
  const nearOnly = new Set(), cells = new Map(); // the first window's visible glass cells: 'col,row' -> flagged
  for (let i = 0; i < buf.ch.length; i++) {
    const glass = buf.id[i] === ID.window && (buf.ch[i] === 'u' || buf.ch[i] === 'v');
    if (!glass) { assert.equal(flags[i], 0, `pixel ${i}: not glass, never flagged`); continue; }
    const u = W3[3 * i], py = 2 * WALL - 1 - W3[3 * i + 2], cover = opaque(LAYERS.mid, u, py) || opaque(LAYERS.near, u, py);
    assert.equal(flags[i], +cover, `glass at u ${u}, py ${py}`);
    if (cover) { on++; if (!opaque(LAYERS.mid, u, py)) nearOnly.add(u); } else off++;
    if (u >= px0 && u < px0 + win[0].length) cells.set(`${u - px0},${py - 2 * WIN_Y}`, flags[i]);
  }
  assert.ok(on > 0 && off > 0, `some glass flagged (${on}), some not (${off})`);
  assert.deepEqual([...nearOnly], [P], 'near flags only its own column');
  // cross-view: the flat window at the same place is dark exactly where the 39° one is flagged
  const flat = glassMap(win, px0);
  assert.ok(cells.size > 100, `the first window's glass is seen (${cells.size} cells)`);
  for (const [cell, f] of cells) {
    const [c, r] = cell.split(',').map(Number);
    assert.equal(flat[r][c] === 'U' || flat[r][c] === 'V', f === 1, `cell ${cell}: flat and 39° agree`);
  }
  // the paint: a flagged unshaded pixel in the darker building shade of its glass, by day and night
  for (const day of [true, false]) {
    let D = null;
    globalThis.document = { createElement: () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(4 * w * h) }), putImageData: img => { D = img.data; } }) }) };
    buildHall39(hall, day);
    delete globalThis.document;
    const over = glassOver(day), i = flags.findIndex((f, j) => f && !shade[j]);
    assert.ok(i >= 0, 'an unshaded flagged pixel');
    const hex = over[buf.ch[i].toUpperCase()], want = [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16));
    assert.deepEqual([...D.slice(4 * i, 4 * i + 3)], want, `${day ? 'day' : 'night'}: building shade`);
    const j = buf.id.findIndex((k, n) => k === ID.window && buf.ch[n] === 'u' && !flags[n] && !shade[n]), glass = (day ? T.ink.windowDay : T.ink.windowNight).u;
    assert.deepEqual([...D.slice(4 * j, 4 * j + 3)], [1, 3, 5].map(k => parseInt(glass.slice(k, k + 2), 16)), `${day ? 'day' : 'night'}: clear glass as today`);
  }
  // Plates, Off, or no vista: buildHall39 makes no glass pass (no full-buffer walk, no allocation); the vista: one
  const passes = backdropTo => {
    globalThis.document = { createElement: () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(4 * w * h) }), putImageData() {} }) }) };
    settings.backdrop = backdropTo; const n0 = glassPasses.n; buildHall39(hall, true);
    delete globalThis.document;
    return glassPasses.n - n0;
  };
  assert.equal(passes('vista'), 1, 'the vista: one glass pass');
  assert.equal(passes('plates'), 0, 'Plates: no glass pass');
  assert.equal(passes('off'), 0, 'Off: no glass pass');
  use({}); assert.equal(passes('vista'), 0, 'no vista in the theme: no glass pass'); use(LAYERS);
  // Plates, or no vista: nothing flagged
  settings.backdrop = 'plates';
  assert.equal(glassIn39(buf).some(f => f), false, 'Plates: no glass flagged');
  settings.backdrop = 'vista'; use({});
  assert.equal(glassIn39(buf).some(f => f), false, 'no vista: no glass flagged');
  use(was); settings.backdrop = backdrop;
}
// The rooms plan's floor is one floor: bays only lengthen it, no bay sill drawn through the rooms and the Sanctum.
{
  const { setHallPlan } = await import('./hallplan.js');
  setHallPlan('rooms');
  for (const bays of [0, 2, 4]) {
    const { surfaces } = roomPlan(hallOf(bays));
    assert.ok(!surfaces.some(s => s.name === 'sill'), `rooms plan, ${bays} bays: no bay sill`);
  }
  setHallPlan('open');
}
setTheme('tier2');
setView('flat');
assert.equal(SCENE.w, hallOf(0).w);
// the 3D view's seals (sealsOnDesk): each hangs on the Lord's desk's front, its top flush with the desk's; nothing
// else moves
{
  const ps = placeProps(hallOf(0)), out = sealsOnDesk(ps), desk = ps.find(p => p.name === 'LORD_DESK');
  const seals = out.filter(p => p.name === 'SEAL');
  assert.ok(seals.length >= 2, 'the sanctum has its seals');
  for (const s of seals) {
    assert.equal(s.v0, desk.foot.v1, 'against the desk front');
    assert.equal(s.z1, desk.z1, 'flush with its top');
    assert.equal(s.z1 - s.z0, 20, 'its own height');
  }
  assert.deepEqual(out.filter(p => p.name !== 'SEAL'), ps.filter(p => p.name !== 'SEAL'));
}
console.log('isohall ok');
