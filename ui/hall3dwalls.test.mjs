// The 3D view's walls (hall3d.js wallsOf): the west, south and east walls dressed with the north wall's own art, turned
// to face into the hall. Plan: docs/superpowers/plans/2026-12-19-hall3d-walls.md (gates G1-G7; G8 is isohall.test.mjs).
import assert from 'node:assert/strict';

const ctx2d = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(4 * w * h), width: w, height: h })
  : k === 'measureText' ? t => ({ width: 3 * String(t).length }) : typeof k === 'string' ? () => ({ addColorStop() {} }) : undefined), set: (o, k, v) => { o[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d() }), documentElement: { style: {}, classList: { toggle() {}, contains: () => false } } };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
globalThis.location = { search: '' };
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
globalThis.devicePixelRatio = 1;
const { setTheme, T, rgb } = await import('./theme.js');
await import('./themes.js');
const { loadAllArt } = await import('./sprites.js');
await loadAllArt();
const { setHallPlan } = await import('./hallplan.js');
const { hallOf, layoutDepartments, zonesOf, WALL } = await import('./layout.js');
const { ID, gateOf } = await import('./isohall.js');
const { vkey, meshOf } = await import('./vox3d.js');
const { windowInk } = await import('./vista.js');
const { placeOf } = await import('./scene39.js');
const S = await import('./scene.js');
const H3 = await import('./hall3d.js');
const { store } = await import('./settings.js');

const SHIPPED = ['tier2', 'forge', 'xenos', 'night', 'contrast', 'cyber', 'orbital', 'corpo', 'rain', 'matrix', 'synth', 'tower', 'vault', 'darwin'];
const SIZES = [{ w: 640, h: 400 }, { w: 554, h: 330 }, { w: 900, h: 520 }];
const NEW = ['west', 'south', 'east'];
const vals = b => [...b.vox.values()];
// the test's own turns, back from a wall to the north wall: (u, v) on that wall -> (u, v) on the north one
const back = { west: (U, V, p) => [V - p.v, p.u], east: (U, V, p) => [p.v, U - p.u], south: (U, V, p) => [U - p.u, V - p.v] };
const depthOf = { west: (U, V, p) => p.u, east: (U, V, p) => U - p.u, south: (U, V, p) => V - p.v };
// where a copied voxel came from on the north wall: turned back, and moved back along its wall when it lies in one of
// its window units (wallsOf lays them at the wall's own rhythm) and the north has it there, else unmoved (the pipe
// running behind a unit is not moved)
const origin = (W, src, wall, p) => {
  const [a, v] = back[wall](W.U, W.V, p), sh = W.shifted[wall].find(x => a >= x.a0 && a < x.a1), q = sh && src.get(vkey(a - sh.d, v, p.z));
  return q && q.c === p.c && q.id === p.id ? [a - sh.d, v] : [a, v];
};
const hit = (a, b) => a.u0 < b.u1 && b.u0 < a.u1 && a.v0 < b.v1 && b.v0 < a.v1;

// ---- G4: standing props only on free floor ----
// The oracle: the real layouts' room zones (rooms plan) and desks (both plans) for 12 and 40 sessions, the floor
// strips (the Sanctum carpet, the channels), the gate and the floor before it, every foot already there.
const art = R => ({ u0: Math.round(2 * R.x), u1: Math.round(2 * (R.x + R.w)), v0: Math.round(2 * (R.y - WALL)), v1: Math.round(2 * (R.y + R.h - WALL)) });
let south = 0;
for (const plan of ['rooms', 'open']) for (const size of SIZES) for (const th of ['tier2', 'cyber', 'darwin']) {
  setHallPlan(plan); setTheme(th);
  const hall = hallOf(0, size), tag = `${plan} ${size.w}x${size.h} ${th}`, R = H3.roomOf(hall), W = H3.wallsOf(hall), V = W.V;
  const busy = [...R.feet, ...R.b.floors.filter(f => f.id === ID.strip)];
  const G = gateOf(hall), [g0, g1] = H3.edgeOf(hall).gate;
  busy.push({ u0: g0, u1: g1 + 1, v0: G.v0 - 20, v1: V });
  for (const n of [12, 40]) {
    const L = layoutDepartments([{ name: 'T', color: '#d9a84e', ids: Array.from({ length: n }, (_, i) => 't' + i) }], { size });
    for (const Z of zonesOf(L.blocks, hall)) busy.push(art(Z));
    for (const d of L.desks ?? []) busy.push(placeOf(S.kindOf(d), d).foot);
  }
  for (const { wall, foot } of W.added) {
    const f = { u0: foot.u0 - 2, u1: foot.u1 + 2, v0: foot.v0 - 2, v1: foot.v1 + 2 }, b = busy.find(x => hit(f, x));
    assert.ok(!b, `G4 ${tag}: a ${wall} prop at ${JSON.stringify(foot)} stands on free floor (not ${JSON.stringify(b)})`);
    assert.ok(W.feet.includes(foot), `G4 ${tag}: its foot joins the feet (figures stand off it)`);
  }
  if (plan === 'rooms' && th === 'tier2') south += W.added.filter(a => a.wall === 'south').length;
  // refused where the floor is not free: a strip laid along the whole south wall leaves it hangings only
  if (plan === 'rooms') {
    const R2 = H3.roomOf(hall);
    R2.b.floors.push({ id: ID.strip, u0: 0, u1: W.U, v0: V - 40, v1: V, top: () => '.' });
    assert.equal(H3.wallsOf(hall, R2).added.filter(a => a.wall === 'south').length, 0, `G4 ${tag}: no standing prop over a strip`);
  }
}
// (2, not 3, since the windows keep their own rhythm on it: a shelf yields to a window)
assert.ok(south >= 2, `G4: the rooms plan's south wall gets standing props where its floor is free (${south})`);

// ---- G1 dressed, G2 turned (and nothing floats), G6 panes apart, G3 the gate ----
for (const plan of ['rooms', 'open']) for (const size of SIZES) for (const th of SHIPPED) {
  setHallPlan(plan); setTheme(th);
  const hall = hallOf(0, size), tag = `${plan} ${size.w}x${size.h} ${th}`;
  // G7: no shipped world lights its north wall's dressing, so no dressed wall gets a light (none copied from the floor)
  { const W = H3.wallsOf(hall); for (const w of NEW) assert.equal(W[w].lights.length, 0, `G7 ${tag}: no light on the ${w} wall`); }
  const R0 = H3.roomOf(hall), src = R0.b.vox; // the north wall as built: the oracle
  const reach = Math.max(4, ...R0.placed.filter(p => p.on === 'wall').map(p => p.foot.v1)); // how far its hung props stand off it
  const W = H3.wallsOf(hall), U = W.U, V = W.V, E = H3.edgeOf(hall), [g0, g1] = E.gate;
  // the depth the north wall's dressing reaches off its plane (its hung pieces), and the standing feet placed
  const added = W.added.map(a => a.foot);
  for (const wall of NEW) {
    const own = vals(W[wall]), panes = vals(W.panes[wall]);
    // G6: the glass apart from the wall's static voxels, never sharing a cell
    assert.ok(panes.every(p => p.kind === 'pane'), `G6 ${tag}: the ${wall} panes are glass`);
    assert.ok(!own.some(p => p.kind === 'pane'), `G6 ${tag}: no glass in the ${wall} wall's static mesh`);
    assert.ok(!panes.some(p => W[wall].vox.has(vkey(p.u, p.v, p.z))), `G6 ${tag}: no pane shares a cell with the ${wall} wall`);
    // G1: windows (frame and glass) and hung props on every wall
    assert.ok(own.some(p => p.id === ID.window), `G1 ${tag}: window frames on the ${wall} wall`);
    assert.ok(panes.length > 0, `G1 ${tag}: window panes on the ${wall} wall`);
    assert.ok(own.some(p => (p.id === ID.decal || p.id >= ID.prop) && !added.some(f => p.u >= f.u0 && p.u < f.u1 && p.v >= f.v0 && p.v < f.v1)), `G1 ${tag}: hung props on the ${wall} wall`);
    // G2: every copied voxel is a north voxel turned (same colour, same id), within the north's depth of its plane or
    // inside a placed standing foot
    let n = 0;
    for (const p of own.concat(panes)) {
      const o = src.get(vkey(p.u, p.v, p.z));
      if (p.id === ID.wall || (o && o.c === p.c && o.id === p.id && wall === 'west' && p.u <= 4)) continue; // the wall itself, the north wall's own west end
      const [u, v] = origin(W, src, wall, p), q = src.get(vkey(u, v, p.z));
      assert.ok(q && q.c === p.c && q.id === p.id, `G2 ${tag}: ${wall} voxel ${p.u},${p.v},${p.z} (${p.c}) is the north's ${u},${v} turned (${q?.c})`);
      const d = depthOf[wall](U, V, p), stands = added.some(f => p.u >= f.u0 && p.u < f.u1 && p.v >= f.v0 && p.v < f.v1);
      assert.ok(d <= reach || stands, `G2 ${tag}: ${wall} voxel ${p.u},${p.v},${p.z} hangs on its wall (depth ${d}) or stands on a foot`);
      n++;
    }
    assert.ok(n > 200, `G2 ${tag}: the ${wall} wall's copies checked (${n})`);
  }
  // G3: nothing over the gate's opening or its frame's columns, on any wall buffer reaching the south
  for (const p of vals(W.south).concat(vals(W.panes.south))) {
    if (p.id === ID.wall) { assert.ok(!(p.u >= E.door[0] && p.u <= E.door[1] && p.z < E.door[2]), `G3 ${tag}: the gate's doorway stays open (${p.u},${p.z})`); continue; }
    assert.ok(p.u < g0 - 4 || p.u > g1 + 4, `G3 ${tag}: nothing hangs over the gate (${p.u},${p.v},${p.z} ${p.c})`);
  }
}

// ---- G7: a light on the north wall's dressing counts the same on the walls it is copied to ----
{
  setHallPlan('rooms'); setTheme('tier2');
  const hall = hallOf(0, { w: 640, h: 400 }), R = H3.roomOf(hall), V = H3.edgeOf(hall).V;
  const hang = R.placed.find(p => p.on === 'wall' && p.foot.u1 < V - 10);
  const L = [(hang.foot.u0 + hang.foot.u1) / 2, 60, 2.5, ['kf'], 1];
  const floor = [(hang.foot.u0 + hang.foot.u1) / 2, 20, 30, ['kf'], 1]; // a candle on the floor before it: not the wall's
  R.b.lights.push(L, floor);
  const W = H3.wallsOf(hall, R);
  for (const w of ['west', 'south', 'east']) assert.ok(!W[w].lights.some(l => l[1] === floor[1]), `G7: a light on the floor before a hanging stays off the ${w} wall`);
  // where it lands along the wall: its own place, or its window unit's (moved by d with it)
  const along = (w, a) => a === L[0] || W.shifted[w].some(x => a >= x.a0 && a < x.a1 && a - x.d === L[0]);
  assert.ok(W.west.lights.some(l => l[0] === L[2] && l[1] === L[1] && along('west', V - l[2])), 'G7: the light turned onto the west wall');
  assert.ok(W.east.lights.some(l => l[0] === W.U - L[2] && l[1] === L[1] && along('east', l[2])), 'G7: and onto the east wall');
}

// ---- G10: no gap between the gate and the south wall: behind every gate voxel over its foot, each cell to the wall's
// plane is the gate's or the wall's, but in the doorway (open through the wall) ----
for (const plan of ['rooms', 'open']) for (const size of SIZES) for (const th of ['tier2', 'cyber', 'darwin']) {
  setHallPlan(plan); setTheme(th);
  const hall = hallOf(0, size), tag = `${plan} ${size.w}x${size.h} ${th}`, E = H3.edgeOf(hall), W = H3.wallsOf(hall), V = W.V, [d0, d1, dz] = E.door;
  const gate = [...E.gateBuf.vox.values()], filled = (u, v, z) => E.gateBuf.vox.has(vkey(u, v, z)) || W.south.vox.has(vkey(u, v, z));
  assert.ok(d1 > d0 && dz > 10 && d0 > E.gate[0] && d1 < E.gate[1], `G10 ${tag}: the doorway inside the gate (${d0}..${d1}, ${dz} high)`);
  let n = 0;
  for (let u = E.gate[0]; u <= E.gate[1]; u++) for (let z = 10; z <= E.gz; z += 5) {
    if (u >= d0 && u <= d1 && z < dz) continue; // the doorway
    const vs = gate.filter(p => p.u === u && p.z === z).map(p => p.v);
    if (!vs.length) continue;
    for (let v = Math.max(...vs) + 1; v <= V; v++, n++) assert.ok(filled(u, v, z), `G10 ${tag}: a gap behind the gate at ${u},${v},${z}`);
  }
  assert.ok(n > 100, `G10 ${tag}: the cells behind the gate checked (${n})`);
  for (let u = d0; u <= d1; u++) assert.ok(!W.south.vox.has(vkey(u, V, 0)) && !W.south.vox.has(vkey(u, V, dz - 1)), `G10 ${tag}: the doorway open through the wall (u ${u})`);
}

// ---- G9: the Hall of Honours plaque hangs on the north wall only (behind the Magos), never copied onto the others ----
for (const plan of ['rooms', 'open']) for (const size of SIZES) for (const th of ['tier2', 'cyber', 'darwin']) {
  setHallPlan(plan); setTheme(th);
  const hall = hallOf(0, size), tag = `${plan} ${size.w}x${size.h} ${th}`, R0 = H3.roomOf(hall), P = R0.placed.find(p => p.name === 'HONOURS');
  if (!P) continue; // a hall with no alcove has no plaque
  // the oracle: the plaque's own cells, by place (a decal: its voxels carry the decals' id, as the hangings')
  const W = H3.wallsOf(hall), U = W.U, V = W.V, mine = (u, v, z) => u >= P.foot.u0 && u < P.foot.u1 && v < P.foot.v1 + 3 && z >= P.z0 && z < P.z1;
  assert.ok(vals(W.north).some(p => p.id !== ID.wall && mine(p.u, p.v, p.z)), `G9 ${tag}: the plaque on the north wall`);
  for (const w of NEW) {
    const p = vals(W[w]).concat(vals(W.panes[w])).find(p => p.id !== ID.wall && mine(...origin(W, R0.b.vox, w, p), p.z));
    assert.ok(!p, `G9 ${tag}: no plaque on the ${w} wall (${p && `${p.u},${p.v},${p.z}`})`);
  }
}

// ---- G5: the cutaway through the real draw (a fake WebGL2): a cut wall takes its dressing and glass with it, its
// parapet drawn; G6: the glass of every wall coloured again at dawn and dusk ----
{
  const log = [];
  const gl = new Proxy({}, { get: (o, k) => (typeof k !== 'string' ? undefined : /^[A-Z0-9_]+$/.test(k) ? k
    : (...a) => { log.push([k, ...a]); return k.startsWith('create') || k === 'getUniformLocation' ? {} : { getShaderParameter: true, getProgramParameter: true, getParameter: 4096 }[k] ?? null; }) });
  setHallPlan('rooms'); setTheme('tier2');
  const hall = hallOf(0, { w: 640, h: 400 }), W = H3.wallsOf(hall), U = W.U, V = W.V;
  const colour = pal => p => { const h = pal[p.c]; if (!h) return null; const c = rgb(h); return [c[0] / 255, c[1] / 255, c[2] / 255]; };
  const nOf = (b, pal = T.px) => meshOf([{ b }], colour(pal)).n;
  const wallN = nOf(W.south), glassN = nOf(W.panes.south, { ...T.px, ...windowInk(true) }), lowN = nOf(H3.edgeOf(hall).south);
  assert.ok(wallN > 0 && glassN > 0 && lowN > 0 && new Set([wallN, glassN, lowN]).size === 3, `G5: the south meshes tell apart (${wallN}, ${glassN}, ${lowN})`);
  const drawn = (yaw, day = true) => {
    store.set('adm.cam3d', JSON.stringify({ yaw, pitch: 0.6, dist: 1500, target: [U / 2, 0, V / 2], hall: `${hall.w}x${hall.h}` }));
    const h3 = H3.makeHall3D({ clientWidth: 1280, clientHeight: 715, width: 1, height: 1, addEventListener() {}, setPointerCapture() {}, getContext: () => gl });
    log.length = 0; h3.draw({ hall, level: { beams: day, dark: day ? 0.18 : 0.78 }, desks: [], blocks: [], consoles: [] }, new Map(), 1);
    return { h3, counts: log.filter(l => l[0] === 'drawArraysInstanced').map(l => l[4]) };
  };
  // dawn: the glass of the four walls meshed again (bufferData), nothing else
  const { h3 } = drawn(0.55, true);
  log.length = 0;
  h3.draw({ hall, level: { beams: false, dark: 0.78 }, desks: [], blocks: [], consoles: [] }, new Map(), 2);
  const ups = log.filter(l => l[0] === 'bufferData').length;
  assert.equal(ups, 4, `G6: the four walls' glass coloured again at dusk (${ups} uploads)`);
  const cut = drawn(0).counts, seen = drawn(Math.PI).counts; // the eye south of the hall (south cut), then north of it
  assert.ok(!cut.includes(wallN) && !cut.includes(glassN), 'G5: the south wall cut away: its dressing and glass go with it');
  assert.ok(cut.includes(lowN), 'G5: its bare parapet drawn');
  assert.ok(seen.includes(wallN) && seen.includes(glassN) && !seen.includes(lowN), 'G5: the south wall in sight: dressed, glazed, no parapet');
}
// ---- G11: windows all along every wall: no stretch of a west, south or east wall bare of window longer than the
// north wall's widest gap between two of its windows (+40), its ends included (the gate's span counts as covered) ----
for (const plan of ['rooms', 'open']) for (const size of [...SIZES, { w: 346, h: 248 }, { w: 554, h: 792 }]) for (const th of ['tier2', 'darwin']) {
  setHallPlan(plan); setTheme(th);
  const hall = hallOf(0, size), tag = `${plan} ${size.w}x${size.h} ${th}`, W = H3.wallsOf(hall), [g0, g1] = H3.edgeOf(hall).gate;
  const cols = us => [...new Set(us)].sort((a, b) => a - b);
  const gaps = c => c.slice(1).map((a, i) => a - c[i]).filter(d => d > 1);
  const north = cols(vals(W.north).filter(p => p.id === ID.window).map(p => p.u)), most = Math.max(...gaps(north)) + 40;
  for (const w of NEW) {
    const L = w === 'south' ? W.U : W.V, c = cols(vals(W[w]).filter(p => p.id === ID.window).map(p => back[w](W.U, W.V, p)[0])
      .concat(w === 'south' ? Array.from({ length: g1 - g0 + 9 }, (_, i) => W.U - (g0 - 4 + i)) : []));
    const all = [0, ...c, L];
    const worst = Math.max(...all.slice(1).map((a, i) => a - all[i]));
    assert.ok(c.length && worst <= most, `G11 ${tag}: the ${w} wall (${L}) bare of window over ${worst} (at most ${most})`);
  }
}

console.log('hall3dwalls: ok');
