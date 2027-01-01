// The 3D view's hall (hall3d.js): its floor painting, its light and its floor edge. Plan:
// docs/superpowers/plans/2026-12-19-vista-r3-light.md.
import assert from 'node:assert/strict';

globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }) };
const { setTheme, T } = await import('./theme.js');
await import('./themes.js');
const { loadAllArt } = await import('./sprites.js');
await loadAllArt();
setTheme('tier2');
const { setHallPlan } = await import('./hallplan.js');
const { hallOf, WALL } = await import('./layout.js');
const { ID } = await import('./isohall.js');
const H3 = await import('./hall3d.js');
const { store } = await import('./settings.js');

// ---- the floors (B3): a strip (the rooms plan's Sanctum carpet, the open plan's channels and sills) over its floor ----
// Every texel a strip covers is painted as the strips alone paint it (their own order kept where they cross) (the 39° view lays a strip over its floor), in
// both plans. The rooms plan's sanctum strip is the carpet the review found missing.
for (const plan of ['rooms', 'open']) {
  setHallPlan(plan);
  const hall = hallOf(plan === 'rooms' ? 12 : 2), floors = H3.roomOf(hall).b.floors, U = 2 * hall.w, V = 2 * (hall.h - WALL);
  const strips = floors.filter(f => f.id === ID.strip);
  assert.ok(strips.length >= 1, `${plan}: the plan has strips (${strips.length})`);
  assert.ok(floors.some(f => f.id === ID.floor), `${plan}: and floors under them`);
  const all = H3.floorPixels(floors, U, V, T.px), own = H3.floorPixels(strips, U, V, T.px); // the strips alone, in their own order
  let n = 0, bad = 0;
  for (let i = 0; i < own.length; i += 4) {
    if (!own[i + 3]) continue;
    n++; if (own[i] !== all[i] || own[i + 1] !== all[i + 1] || own[i + 2] !== all[i + 2]) bad++;
  }
  assert.ok(n > 1000, `${plan}: the strips cover texels (${n})`);
  assert.equal(bad, 0, `${plan}: every strip texel shows the strip, not the floor under it (${bad} of ${n} wrong)`);
}
setHallPlan('open');

// ---- the light (B1, B2, F2; plan tasks 2) ----
const { THEMES } = await import('./theme.js');
const { SCRIBE39, SKY } = await import('./sprites.js');
const SKY_BODIES = () => [...SKY.bodies];
const { rgb } = await import('./theme.js');
const { VoxBuf, meshOf, FLAME } = await import('./vox3d.js');
const { build39, sheetOf } = await import('./faces.js');
const { settings } = await import('./settings.js');
const SHIPPED = ['tier2', 'forge', 'xenos', 'night', 'contrast', 'cyber', 'orbital', 'corpo', 'rain', 'matrix', 'synth', 'tower', 'vault', 'darwin'];
assert.ok(SHIPPED.every(id => THEMES[id]), 'every shipped world registered');
const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
// a scribe's front (its S frame, the first step), mean luminance 0..255 of its coloured pixels: this test's own reading
const scribeLum = () => {
  let s = 0, n = 0;
  for (const row of SCRIBE39.S[0]) for (const c of row) { if (c === '.' || !T.px[c]) continue; s += lum(rgb(T.px[c])); n++; }
  return s / n;
};
// L1: night, a figure with no lamp near (the worst spot): lit by the night ambient (a vertical face: sky 0.5, the
// shader's 0.6 + 0.4 sky = 0.8) and the figure fill alone, its luminance (0..255) between FIG_LO (never black) and
// FIG_HI (no brighter than Ordo Administratum's and the Arcane Tower's scribes by their candles: the hall stays dark),
// in every shipped world, under Vista and under Plates.
const FIG_LO = 6, FIG_HI = 11;
for (const backdrop of ['vista', 'plates']) {
  settings.backdrop = backdrop;
  for (const id of SHIPPED) {
    setTheme(id);
    if (backdrop === 'vista') { // the night ambient leans toward the world's night haze (Plates: no world, the moon's blue)
      const hue = c => c.map(x => x / lum(c)), d = (a, b) => Math.hypot(...hue(a).map((x, i) => x - hue(b)[i])), hz = rgb(T.ink.vistaNight.haze);
      settings.backdrop = 'plates'; const moon = H3.hallLight().amb; settings.backdrop = 'vista';
      assert.ok(d(H3.hallLight().amb, hz) < d(moon, hz) - 0.05, `${id}: the night ambient toward the world's haze (${d(H3.hallLight().amb, hz).toFixed(2)} < ${d(moon, hz).toFixed(2)})`);
    }
    const L = H3.hallLight(), k = L.amb.map((a, i) => 0.8 * a + L.fill[i]), f = scribeLum() * lum(k);
    assert.ok(f >= FIG_LO, `${backdrop} ${id}: a scribe at night with no lamp near is never black (${f.toFixed(1)} >= ${FIG_LO})`);
    assert.ok(f <= FIG_HI, `${backdrop} ${id}: and no brighter than the candle-lit worlds (${f.toFixed(1)} <= ${FIG_HI})`);
    assert.ok(lum(L.amb) <= 0.14, `${backdrop} ${id}: the night ambient stays dim (${lum(L.amb).toFixed(3)})`);
  }
}
// L2: day, the world tints the hall's sky light (never a cast: each channel within 15 % of the others, its luminance
// 1) and turns the sun toward its largest sky body by at most 25°, its height kept: the scribes' faces the first view
// sees (yaw 0.55) keep at least 0.9 of today's daylight. Under Plates (no world drawn): today's light exactly.
const SUN0 = (s => s.map(x => x / Math.hypot(...s)))([0.45, 0.8, 0.35]), facing = [Math.sin(0.55), 0, Math.cos(0.55)];
const dayOn = (L, n) => lum(L.skyT) * (0.42 * 0.5 + 0.30) + 0.55 * Math.max(0, n[0] * L.sun[0] + n[1] * L.sun[1] + n[2] * L.sun[2]);
const az = s => Math.atan2(s[0], -s[2]) * 180 / Math.PI;
let turned = 0;
for (const id of SHIPPED) {
  setTheme(id);
  settings.backdrop = 'plates';
  const P = H3.hallLight();
  assert.deepEqual(P.skyT, [1, 1, 1], `${id}: Plates, no tint`);
  assert.ok(P.sun.every((x, i) => Math.abs(x - SUN0[i]) < 1e-9), `${id}: Plates, today's sun`);
  settings.backdrop = 'vista';
  const L = H3.hallLight();
  assert.ok(Math.abs(lum(L.skyT) - 1) < 0.02, `${id}: the tint keeps the light's strength (${lum(L.skyT).toFixed(3)})`);
  assert.ok(Math.max(...L.skyT) / Math.min(...L.skyT) <= 1.15, `${id}: a tint, never a cast (${L.skyT.map(x => x.toFixed(2))})`);
  assert.ok(Math.abs(L.sun[1] - SUN0[1]) < 1e-9 && Math.abs(Math.hypot(...L.sun) - 1) < 1e-9, `${id}: the sun as high as today's`);
  const d = ((az(L.sun) - az(SUN0) + 540) % 360) - 180;
  assert.ok(Math.abs(d) <= 25 + 1e-9, `${id}: the sun turned ${d.toFixed(1)}° (25 at most)`);
  const B = SKY_BODIES(), b = B.sort((p, q) => q.rows.length * q.rows[0].length - p.rows.length * p.rows[0].length)[0];
  if (b) { const want = ((b.az - az(SUN0) + 540) % 360) - 180, cap = Math.max(-25, Math.min(25, want)); assert.ok(Math.abs(d - cap) < 1e-6, `${id}: toward its ${b.name} (${want.toFixed(1)}° away): turned ${d.toFixed(1)}°, want ${cap.toFixed(1)}°`); turned++; }
  else assert.ok(Math.abs(d) < 1e-9, `${id}: no sky body, today's sun`);
  const ratio = dayOn(L, facing) / dayOn({ sun: SUN0, skyT: [1, 1, 1] }, facing);
  assert.ok(ratio >= 0.9, `${id}: the faces the first view sees keep ${ratio.toFixed(2)} of today's daylight (>= 0.9)`);
}
assert.ok(turned >= 5, `worlds with a sky body turn the sun (${turned})`);
// L3: each light in its own pixels' colour: a world whose desk 'flame' is a screen (Neon Grid's) lights in the
// screen's colour, not the candles' orange; Ordo Administratum's candle stays warm
{
  const deskTint = id => { setTheme(id); const b = new VoxBuf(); build39(b, sheetOf('DESK'), 0, 0, 1); const m = meshOf([{ b }], p => { const h = T.px[p.c]; if (!h) return null; const c = rgb(h); return c.map(x => x / 255); }); assert.equal(m.tints.length, m.lights.length, `${id}: a colour a light`); return m.tints.slice(0, 3); };
  const t2 = deskTint('tier2'), cy = deskTint('cyber');
  assert.ok(t2[0] >= t2[1] && t2[1] >= t2[2] && t2[0] - t2[2] > 0.4, `tier2: the candle warm (${t2.map(x => x.toFixed(2))})`);
  assert.ok(cy[2] > cy[0] || cy[1] > cy[0], `cyber: its desk's light the screen's cool colour (${cy.map(x => x.toFixed(2))})`);
  assert.ok(Math.hypot(...cy.map((x, i) => x - FLAME[i])) > 0.3, 'cyber: not the fixed flame orange');
}
// L4: the screens (a desk's slate, a console's monitor, a room computer's screen) are dim lights, in their glass's colour
for (const id of ['tier2', 'cyber']) {
  setTheme(id);
  for (const name of ['DESK', 'CONSOLE', 'ROOMCOG']) { // a desk's slate is a screen set in it
    const L = H3.screensOf(sheetOf(name));
    assert.equal(L.length, 1, `${id} ${name}: one screen light (${L.length})`);
    const [u, z, v, map, k] = L[0];
    assert.ok(map.length > 0 && k > 0 && k < 1, `${id} ${name}: dim (${k}), its glass's pixels`);
    assert.ok(z > 0 && v >= 0, `${id} ${name}: in front of its glass, above the floor (u ${u}, z ${z}, v ${v})`);
  }
}
setTheme('tier2'); settings.backdrop = 'vista';

// L6: past MAXL lights (about 36 scribes: a desk has a candle and a slate) the dim screens are dropped first, never a
// candle; meshOf marks a dim light (k < 1) in `dims`
{
  const { VoxBuf, meshOf } = await import('./vox3d.js');
  const b = new VoxBuf(); // lights alone, no voxels
  b.lights.push([1, 1, 1, ['o']], [1, 1, 1, ['o'], 0.25]);
  assert.deepEqual(meshOf([{ b }], () => [1, 1, 1]).dims, [false, true], 'meshOf: the screen marked dim, the flame not');
  const lights = [], tints = [], dims = [];
  for (let i = 0; i < 60; i++) for (const dim of [false, true]) { lights.push(i, dim ? 1 : 0, 0); tints.push(1, 1, 1); dims.push(dim); }
  const S = H3.sendLights(lights, tints, dims);
  assert.equal(S.n, 96, `capped at MAXL (${S.n})`);
  assert.equal(S.lp.length, 3 * S.n); assert.equal(S.lc.length, 3 * S.n);
  const sent = new Set(); for (let i = 0; i < S.n; i++) if (S.lp[3 * i + 1] === 0) sent.add(S.lp[3 * i]);
  assert.equal(sent.size, 60, `every candle sent (${sent.size} of 60)`);
  const few = H3.sendLights(lights.slice(0, 30), tints.slice(0, 30), dims.slice(0, 10));
  assert.equal(few.n, 10, 'under the cap: every light');
}

// L5: the real draw() on a recording fake WebGL2: the light's uniforms are hallLight()'s, in both programs (the voxels'
// and the floor's); fig is 1 for a figure's draw (the Magos) and 0 for the room's; every light sent has its colour
{
  const ctx2d = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(4 * w * h), width: w, height: h })
    : k === 'measureText' ? t => ({ width: 3 * String(t).length }) : typeof k === 'string' ? () => ({ addColorStop() {} }) : undefined), set: (o, k, v) => { o[k] = v; return true; } });
  globalThis.document.createElement = () => ({ width: 1, height: 1, getContext: () => ctx2d() });
  globalThis.document.documentElement ??= { style: {}, classList: { toggle() {}, contains: () => false } };
  globalThis.getComputedStyle ??= () => ({ getPropertyValue: () => '' });
  globalThis.location ??= { search: '' };
  const mem = new Map();
  globalThis.localStorage ??= { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
  globalThis.devicePixelRatio = 1;
  const log = []; let id = 0;
  const gl = new Proxy({}, { get: (o, k) => {
    if (typeof k !== 'string') return undefined;
    if (/^[A-Z0-9_]+$/.test(k)) return k === 'COLOR_BUFFER_BIT' ? 0x4000 : k === 'DEPTH_BUFFER_BIT' ? 0x100 : k;
    return (...a) => {
      log.push([k, ...a]);
      if (k.startsWith('create')) return { id: ++id };
      if (k === 'getUniformLocation') return { id: ++id, name: a[1], prog: a[0].id };
      return { getShaderParameter: true, getProgramParameter: true, getExtension: null, getParameter: 4096, getShaderInfoLog: '', getProgramInfoLog: '' }[k];
    };
  } });
  const canvas = { clientWidth: 800, clientHeight: 500, width: 1, height: 1, addEventListener() {}, setPointerCapture() {}, getContext: () => gl };
  setHallPlan('rooms'); setTheme('cyber'); settings.backdrop = 'vista';
  const hall = hallOf(4), h3 = H3.makeHall3D(canvas), L = H3.hallLight();
  h3.draw({ hall, level: { beams: false, dark: 0.78 }, desks: [], blocks: [], consoles: [] }, new Map(), 1000);
  const sets = (name, fn) => log.filter(l => l[0] === fn && l[1]?.name === name);
  for (const [name, want] of [['amb', L.amb], ['fill', L.fill], ['skyT', L.skyT], ['sun', L.sun]]) {
    const s = sets(name, 'uniform3fv');
    assert.equal(s.length, 2, `${name}: set in both programs (${s.length})`);
    for (const l of s) assert.deepEqual([...l[2]], want, `${name}: hallLight()'s value`);
  }
  const progs = new Set(sets('fig', 'uniform1f').map(l => l[1].prog));
  assert.equal(progs.size, 2, 'fig: set in both programs');
  const draws = log.map((l, i) => [l, i]).filter(([l]) => l[0] === 'drawArraysInstanced' && l[2] === 0 && l[3] === 6).map(([, i]) => i);
  const figAt = i => { for (let j = i; j >= 0; j--) if (log[j][0] === 'uniform1f' && log[j][1]?.name === 'fig') return log[j][2]; return null; };
  const vals = draws.map(figAt);
  assert.ok(vals.includes(1) && vals.includes(0), `fig: 0 for the room, 1 for the Magos (${vals.join('')})`);
  assert.equal(vals[0], 0, 'the room drawn unfilled');
  const lp = sets('lp', 'uniform3fv'), lc = sets('lc', 'uniform3fv'), nl = sets('nl', 'uniform1i');
  assert.ok(nl[0][2] > 0 && lp.length === 2 && lc.length === 2 && lp[0][2].length === lc[0][2].length && lp[0][2].length === 3 * nl[0][2], `every light (${nl[0][2]}) has its colour`);
  setTheme('tier2'); setHallPlan('open');
}

// ---- the floor's edge (F5, Antigravity P1): a slab under the floor, a low parapet on the cutaway sides, corner posts ----
// E1 the slab: SLAB (8..12) px deep under y = 0, a ring 1 px outside the floor (never under the floor's quad: no
// z-fight), all round it. E2 the parapets (south, east: drawn while that wall is cut away): PARAPET (<= 6) px, on the
// wall's own line, broken over the gate's columns (the way in stays open), never inside the floor. E3 the posts: at the
// cutaway corners (SW, SE, NE), POST px, taller than the parapet and no more than 12. In both plans.
for (const plan of ['rooms', 'open']) {
  setHallPlan(plan); setTheme('tier2');
  const hall = hallOf(plan === 'rooms' ? 12 : 2), E = H3.edgeOf(hall), U = E.U, V = E.V, inside = p => p.u >= 0 && p.u < U && p.v >= 0 && p.v < V;
  assert.ok(H3.SLAB >= 8 && H3.SLAB <= 12 && H3.PARAPET <= 6 && H3.PARAPET >= 3 && H3.POST > H3.PARAPET && H3.POST <= 12, `${plan}: the sizes (${H3.SLAB}, ${H3.PARAPET}, ${H3.POST})`);
  const slab = [...E.slab.vox.values()];
  assert.ok(slab.length > 0 && slab.every(p => p.z >= -H3.SLAB && p.z <= -1), `${plan}: the slab under the floor, ${H3.SLAB} deep`);
  assert.equal(Math.min(...slab.map(p => p.z)), -H3.SLAB, `${plan}: the slab its whole depth`);
  assert.ok(!slab.some(inside), `${plan}: the slab never under the floor's quad`);
  const has = (b, u, v) => [...b.vox.values()].some(p => p.u === u && p.v === v);
  for (let u = 0; u < U; u += 7) assert.ok(has(E.slab, u, V) && has(E.slab, u, -1), `${plan}: the slab along the south and north edges (u ${u})`);
  for (let v = 0; v < V; v += 7) assert.ok(has(E.slab, U, v) && has(E.slab, -1, v), `${plan}: the slab along the east and west edges (v ${v})`);
  const [g0, g1] = E.gate;
  assert.ok(g1 > g0 && g0 > 0 && g1 < U, `${plan}: the gate's columns (${g0}..${g1})`);
  for (const [side, b] of [['south', E.south], ['east', E.east]]) {
    const P = [...b.vox.values()];
    assert.ok(P.length > 0 && !P.some(inside), `${side}: outside the floor`);
    assert.ok(P.every(p => p.z >= 0 && p.z < H3.POST), `${side}: from the floor up to the posts' height at most`);
    const wall = P.filter(p => side === 'south' ? p.v === V && p.u >= 1 && p.u < U : p.u === U && p.v >= 1 && p.v < V);
    assert.ok(wall.length > 0 && wall.every(p => p.z < H3.PARAPET), `${side}: the parapet ${H3.PARAPET} high at most (${Math.max(...wall.map(p => p.z)) + 1})`);
    assert.equal(Math.max(...wall.map(p => p.z)) + 1, H3.PARAPET, `${side}: the parapet its height`);
  }
  assert.ok(![...E.south.vox.values()].some(p => p.u >= g0 && p.u <= g1), `${plan}: the south parapet open over the gate`);
  assert.ok(has(E.south, g0 - 1, V) && has(E.south, g1 + 1, V), `${plan}: and on both sides of it`);
  const postAt = (b, us, vs) => [...b.vox.values()].some(p => us.includes(p.u) && vs.includes(p.v) && p.z === H3.POST - 1);
  assert.ok(postAt(E.south, [-1, 0], [V, V + 1]) && postAt(E.south, [U, U + 1], [V, V + 1]), `${plan}: the SW and SE posts`);
  assert.ok(postAt(E.east, [U, U + 1], [-1, 0]) && postAt(E.east, [U, U + 1], [V, V + 1]), `${plan}: the NE and SE posts`);
}
setHallPlan('open');

// ---- the first view (task 5, the user's choice from the camera mock): pitch 0.60, fitted to the rooms in use ----
{
  const { layoutDepartments } = await import('./layout.js');
  const ids = (p, n) => Array.from({ length: n }, (_, i) => p + i);
  const crew = () => layoutDepartments([{ name: 'Terra', color: '#d9a84e', ids: ids('t', 6) }, { name: 'Geneseed', color: '#ffffff', ids: ids('g', 6) }]);
  assert.equal(H3.PITCH0, 0.60, 'C0: the default pitch');
  setHallPlan('rooms');
  const hall = hallOf(0), whole = H3.firstView({ hall, blocks: [] }, 1280 / 715);
  // C1: 12 scribes in the rooms plan: the rooms in use, nearer than the whole hall; their box inside the hall
  const L = crew(), busy = H3.firstView({ hall, blocks: L.blocks }, 1280 / 715), box = H3.fitBox({ hall, blocks: L.blocks });
  assert.ok(busy.dist < 0.8 * whole.dist, `C1: 12 scribes, the rooms in use fitted nearer (${busy.dist.toFixed(0)} < 0.8 x ${whole.dist.toFixed(0)})`);
  assert.ok(box[0] >= 0 && box[1] <= 2 * hall.w && box[2] >= 0 && box[3] <= 2 * (hall.h - WALL) && box[1] - box[0] < 2 * hall.w, `C1: the rooms' box inside the hall (${box})`);
  // C2: no scribe (every room empty): the whole hall, exactly
  const E = layoutDepartments([]);
  assert.ok(E.blocks.length > 0 && E.blocks.every(b => b.empty), 'C2: the empty plan has its placeholder room, empty');
  assert.deepEqual(H3.firstView({ hall, blocks: E.blocks }, 1280 / 715), whole, 'C2: no scribe, the whole hall');
  // C3: the open hall: the whole hall, scribes or not
  setHallPlan('open');
  const oh = hallOf(0), O = layoutDepartments([{ name: 'Terra', color: '#d9a84e', ids: ids('t', 12) }]);
  assert.deepEqual(H3.firstView({ hall: oh, blocks: O.blocks }, 1280 / 715), H3.firstView({ hall: oh, blocks: [] }, 1280 / 715), 'C3: the open hall, the whole hall');
  // C4: the zoom still reaches the whole hall's first view
  assert.ok(H3.ZOOM[1] >= whole.dist && H3.ZOOM[0] <= busy.dist, `C4: the zoom range ${H3.ZOOM} spans both fits`);
  setHallPlan('open');
}

// C5: in the real draw (a fake WebGL2): the first view follows the rooms in use until the user zooms (then it stays);
// a saved camera (adm.cam3d, this hall) is kept as saved, whatever the rooms
{
  const { layoutDepartments } = await import('./layout.js');
  const ids = (p, n) => Array.from({ length: n }, (_, i) => p + i);
  const gl = new Proxy({}, { get: (o, k) => (typeof k !== 'string' ? undefined : /^[A-Z0-9_]+$/.test(k) ? k
    : (...a) => (k.startsWith('create') || k === 'getUniformLocation' ? {} : { getShaderParameter: true, getProgramParameter: true, getParameter: 4096 }[k] ?? null)) });
  const canvasOf = () => { const on = {}; return { on, clientWidth: 1280, clientHeight: 715, width: 1, height: 1, addEventListener: (k, f) => { on[k] = f; }, setPointerCapture() {}, getContext: () => gl }; };
  setHallPlan('rooms');
  const hall = hallOf(0), crew = layoutDepartments([{ name: 'Terra', color: '#d9a84e', ids: ids('t', 12) }]).blocks, none = layoutDepartments([]).blocks;
  const view = blocks => ({ hall, level: { beams: true, dark: 0.18 }, desks: [], blocks, consoles: [] });
  const at = h => h.project(hall.w / 2, hall.h / 2).map(x => +x.toFixed(2)).join(',');
  store.set('adm.cam3d', '');
  const c = canvasOf(), h = H3.makeHall3D(c);
  h.draw(view(none), new Map(), 1); const a0 = at(h);
  h.draw(view(crew), new Map(), 2); h.draw(view(crew), new Map(), 2 + H3.EASE_MS); const a1 = at(h);
  assert.notEqual(a1, a0, 'C5: the first view follows the rooms in use');
  c.on.wheel({ preventDefault() {}, deltaY: 50 });
  h.draw(view(crew), new Map(), 3); const a2 = at(h);
  h.draw(view(none), new Map(), 4);
  assert.equal(at(h), a2, 'C5: after a zoom the camera stays where the user put it');
  store.set('adm.cam3d', JSON.stringify({ yaw: 1.1, pitch: 0.9, dist: 777, target: [300, 16, 200], hall: `${hall.w}x${hall.h}` }));
  const k = H3.makeHall3D(canvasOf());
  k.draw(view(none), new Map(), 1); const k0 = at(k);
  k.draw(view(crew), new Map(), 2);
  assert.equal(at(k), k0, 'C5: a saved camera is kept, whatever the rooms');
  assert.ok(k0 !== a0, 'C5: and it is not the first view');
  store.set('adm.cam3d', ''); setHallPlan('open');
}

// C5b: a damaged saved camera (keptCam): what can be used is, the rest is the first view's; never a camera that draws nothing
{
  const { keptCam, PITCH } = await import('./cam3d.js');
  const good = { yaw: 1.1, pitch: 0.9, dist: 777, target: [300, 16, 200], hall: '640x400' }, read = o => keptCam(JSON.stringify(o));
  assert.deepEqual(read(good), good, 'C5b: a whole one as saved');
  for (const bad of ['', '{', 'null', '3', '"x"']) assert.equal(keptCam(bad), null, `C5b: ${bad || 'nothing'}: none`);
  assert.deepEqual(read({ ...good, yaw: NaN, pitch: null }), { dist: 777, target: good.target, hall: good.hall }, 'C5b: an angle that is no number left out');
  assert.equal(read({ ...good, pitch: 9 }).pitch, PITCH[1]); assert.equal(read({ ...good, pitch: -2 }).pitch, PITCH[0]);
  assert.equal(read({ ...good, dist: 1e9 }).dist, H3.ZOOM[1]);
  for (const o of [{ target: undefined }, { target: [1, 2] }, { target: [1, null, 3] }, { target: 'abc' }, { dist: undefined }, { dist: 0 }, { dist: '777' }])
    assert.deepEqual(read({ ...good, ...o }), { yaw: 1.1, pitch: 0.9 }, `C5b: ${JSON.stringify(o)}: the angles kept, the first view fitted`);
  // through the real draw: every damaged camera still projects the hall
  const gl = new Proxy({}, { get: (o, k) => (typeof k !== 'string' ? undefined : /^[A-Z0-9_]+$/.test(k) ? k
    : (...a) => (k.startsWith('create') || k === 'getUniformLocation' ? {} : { getShaderParameter: true, getProgramParameter: true, getParameter: 4096 }[k] ?? null)) });
  const hall = hallOf(0), hk = `${hall.w}x${hall.h}`;
  for (const o of [{ yaw: null }, { pitch: 'up' }, { target: undefined }, { target: [null, 0, 0] }, { dist: undefined }]) {
    store.set('adm.cam3d', JSON.stringify({ ...good, hall: hk, ...o }));
    const h = H3.makeHall3D({ clientWidth: 1280, clientHeight: 715, width: 1, height: 1, addEventListener() {}, setPointerCapture() {}, getContext: () => gl });
    h.draw({ hall, level: { beams: true, dark: 0.18 }, desks: [], blocks: [], consoles: [] }, new Map(), 1);
    assert.ok(h.project(hall.w / 2, hall.h / 2)?.every(Number.isFinite), `C5b: ${JSON.stringify(o)}: the hall in view`);
  }
  store.set('adm.cam3d', '');
}

// F1, F2: the floor's texture, through the real draw: painted again when Settings > Rooms' soft tint is toggled
{
  let sent = 0;
  const gl = new Proxy({}, { get: (o, k) => (typeof k !== 'string' ? undefined : /^[A-Z0-9_]+$/.test(k) ? k
    : (...a) => { if (k === 'texImage2D' && a.length === 6) sent++; return k.startsWith('create') || k === 'getUniformLocation' ? {} : { getShaderParameter: true, getProgramParameter: true, getParameter: 4096 }[k] ?? null; }) });
  const { layoutDepartments } = await import('./layout.js');
  setHallPlan('rooms');
  const hall = hallOf(0), crew = layoutDepartments([{ name: 'Terra', color: '#d9a84e', ids: ['a', 'b', 'c'] }]).blocks;
  const h = H3.makeHall3D({ clientWidth: 1280, clientHeight: 715, width: 1, height: 1, addEventListener() {}, setPointerCapture() {}, getContext: () => gl });
  const paints = (now, dx = 0) => { sent = 0; h.draw({ hall, level: { beams: true, dark: 0.18 }, desks: [], blocks: crew.map(b => ({ ...b, x: b.x + dx })), consoles: [] }, new Map(), now); return sent > 0; };
  assert.ok(paints(1000), 'F1: painted at first'); assert.ok(!paints(1033), 'F1: then kept');
  const was = settings.roomTint; settings.roomTint = !was;
  assert.ok(paints(1066), 'F1: the tint toggled: painted at once'); assert.ok(!paints(1100), 'F1: once');
  settings.roomTint = was; assert.ok(paints(1133), 'F1: and back');
  // F2: blocks gliding (glide.js: 800 ms, another place each frame): four paints a second at most, the resting place painted last
  let n = 0; for (let i = 1; i <= 24; i++) n += paints(2000 + i * 33, i);
  assert.ok(n >= 3 && n <= 4, `F2: a glide of 24 frames painted ${n} times`);
  let last = 0; for (let i = 25; i <= 40; i++) last += paints(2000 + i * 33, 24);
  assert.equal(last, 1, 'F2: once more, where they rest');
  setHallPlan('open');
}

// G1: the graphics context lost (sleep, a driver's restart) and back: asked back, nothing drawn meanwhile, the hall built again
// under the same camera, one set of pointer handlers; not back in LOST_MS, or lost again: the caller is told (app.js: 2.5D)
{
  const real = [globalThis.setTimeout, globalThis.clearTimeout], later = new Map(); let id = 0;
  globalThis.setTimeout = (f, ms) => { later.set(++id, { f, ms }); return id; }; globalThis.clearTimeout = i => later.delete(i);
  const log = [], gl = new Proxy({}, { get: (o, k) => (typeof k !== 'string' ? undefined : /^[A-Z0-9_]+$/.test(k) ? k
    : (...a) => { log.push(k); return k.startsWith('create') || k === 'getUniformLocation' ? {} : { getShaderParameter: true, getProgramParameter: true, getParameter: 4096 }[k] ?? null; }) });
  const make = () => { const on = {}, said = []; const h = H3.makeHall3D({ clientWidth: 1280, clientHeight: 715, width: 1, height: 1, addEventListener: (k, f) => { (on[k] ??= []).push(f); }, setPointerCapture() {}, getContext: () => gl }, { onLost: () => said.push(1) });
    const fire = (k, e = {}) => { let kept = false; for (const f of on[k] ?? []) f({ preventDefault() { kept = true; }, ...e }); return kept; };
    return { h, on, said, fire, draw: now => { log.length = 0; h.draw({ hall: hallOf(0), level: { beams: true, dark: 0.18 }, desks: [], blocks: [], consoles: [] }, new Map(), now); return log.length; } }; };
  const waits = () => [...later.values()].filter(t => t.ms === H3.LOST_MS);
  const a = make(); a.draw(1); a.fire('wheel', { deltaY: 300 }); a.draw(2); const seen = a.h.project(100, 100).join(), still = a.draw(3);
  assert.ok(a.fire('webglcontextlost'), 'G1: prevented, or the context never comes back');
  assert.equal(a.draw(4), 0, 'G1: nothing drawn while it is lost'); assert.equal(waits().length, 1, 'G1: and a wait begun');
  a.fire('webglcontextrestored'); assert.equal(waits().length, 0, 'G1: back: the wait is over');
  assert.ok(a.draw(5) > still, 'G1: the room built and sent again'); assert.equal(a.h.project(100, 100).join(), seen, 'G1: the camera as it was');
  assert.equal(a.on.pointerdown.length, 1, 'G1: one set of handlers'); assert.equal(a.said.length, 0);
  a.fire('webglcontextlost'); assert.equal(a.said.length, 1, 'G1: lost again: told at once');
  const b = make(); b.draw(1); b.fire('webglcontextlost'); waits().at(-1).f(); assert.equal(b.said.length, 1, 'G1: not back in time: told');
  // what the app does then: a hidden canvas's loss under the HD view changes no view; it still picks, and says it is lost
  assert.deepEqual([H3.whenLost(true, false), H3.whenLost(true, true), H3.whenLost(false, false)], ['39', 'wait', 'free'], 'G1: 3D goes to 2.5D, HD stays');
  assert.ok(b.h.lost() && b.h.project(100, 100), 'G1: lost, and still there for the picks');
  b.fire('webglcontextrestored'); assert.ok(!b.h.lost() && b.draw(9) > 0, 'G1: back after the wait: it draws again');
  // left (app.js free3d): the context given back, once, and its loss is no accident
  const c = make(); c.draw(1); log.length = 0; c.h.dispose(); c.h.dispose();
  assert.equal(log.filter(k => k === 'getExtension').length, 1, 'G2: freed once'); assert.equal(c.draw(2), 0, 'G2: and draws no more');
  c.fire('webglcontextlost'); assert.deepEqual([c.said.length, log.includes('createProgram')], [0, false], 'G2: nobody told');
  [globalThis.setTimeout, globalThis.clearTimeout] = real;
}

// C5c: a double click goes back to the first view for good: the save its own clicks left waiting does not bring the camera back
{
  const { makeCam } = await import('./cam3d.js'), real = [globalThis.setTimeout, globalThis.clearTimeout], later = new Map(); let id = 0;
  globalThis.setTimeout = f => { later.set(++id, f); return id; }; globalThis.clearTimeout = i => later.delete(i);
  const run = () => { for (const [i, f] of [...later]) { later.delete(i); f(); } };
  const on = {}, at = { clientX: 5, clientY: 5, button: 0, pointerId: 1 }; makeCam({ addEventListener: (k, f) => { on[k] = f; }, setPointerCapture() {} });
  on.wheel({ preventDefault() {}, deltaY: 50 }); run(); assert.ok(store.get('adm.cam3d', ''), 'C5c: a zoom is saved');
  for (let i = 0; i < 2; i++) { on.pointerdown(at); on.pointerup(at); } on.dblclick(at); run();
  assert.equal(store.get('adm.cam3d', ''), '', 'C5c: nothing saved after a double click');
  on.wheel({ preventDefault() {}, deltaY: 50 }); run(); assert.ok(store.get('adm.cam3d', ''), 'C5c: a later zoom is');
  store.set('adm.cam3d', ''); [globalThis.setTimeout, globalThis.clearTimeout] = real;
}

// C6: the first view refits only when the set of rooms in use changes: a room growing (more scribes, the same rooms)
// moves nothing; a room freed counts as in use for the rooms' own grace (planLayout's DEPT_GRACE_MS: no second grace
// here), then the view refits. C7: a refit eases from the old view to the new one over EASE_MS, never a jump; the app
// draws every frame meanwhile (moving); the new view exactly at the end.
{
  const L = await import('./layout.js');
  const gl = new Proxy({}, { get: (o, k) => (typeof k !== 'string' ? undefined : /^[A-Z0-9_]+$/.test(k) ? k
    : (...a) => (k.startsWith('create') || k === 'getUniformLocation' ? {} : { getShaderParameter: true, getProgramParameter: true, getParameter: 4096 }[k] ?? null)) });
  const c = { clientWidth: 1280, clientHeight: 715, width: 1, height: 1, addEventListener() {}, setPointerCapture() {}, getContext: () => gl };
  setHallPlan('rooms'); store.set('adm.cam3d', '');
  const rooms = [{ id: 'r1', color: '#ff0000', pattern: 'a' }, { id: 'r2', color: '#00ff00', pattern: 'b' }];
  const ids = (p, n) => Array.from({ length: n }, (_, i) => p + i);
  const A = n => ({ name: 'A', color: '#ffffff', room: 'r1', ids: ids('a', n), helpers: [] }), B = { name: 'B', color: '#ffffff', room: 'r2', ids: ids('b', 3), helpers: [] };
  let lay = null, hall = null;
  const viewAt = (now, depts) => { lay = L.planLayout(lay, depts, now, {}, L.SCENE, L.layoutDepartments, rooms); hall = hallOf(lay.bays, lay.size, lay.wing); return { hall, level: { beams: true, dark: 0.18 }, desks: [], blocks: lay.blocks, consoles: [] }; };
  const h = H3.makeHall3D(c), E = H3.EASE_MS, pos = () => h.project(100, 100).map(x => +x.toFixed(3)).join(',');
  const frame = (now, depts) => { const v = viewAt(now, depts); h.draw(v, new Map(), now); return v; };
  frame(0, [A(6), B]); frame(E, [A(6), B]); const p0 = pos();
  assert.deepEqual(H3.roomsInUse(viewAt(E, [A(6), B])), ['r1', 'r2'], 'C6: both rooms in use');
  frame(2 * E, [A(9), B]); frame(3 * E, [A(9), B]);
  assert.equal(pos(), p0, 'C6: a room growing (the same rooms in use) moves nothing');
  const t = 4 * E; frame(t, [A(9)]); // B's last scribe leaves: its room stays in use for the rooms' grace
  frame(t + L.DEPT_GRACE_MS - 1, [A(9)]);
  assert.equal(pos(), p0, 'C6: a room freed less than the grace ago still in the view');
  const t1 = t + L.DEPT_GRACE_MS + 1, v1 = frame(t1, [A(9)]);
  assert.deepEqual(H3.roomsInUse(v1), ['r1'], 'C6: past the grace, one room in use');
  // C7: the refit's first frame is the old view (no jump); halfway, between; at EASE_MS, the new fit exactly
  assert.equal(pos(), p0, 'C7: the refit starts from the old view');
  assert.ok(h.moving(), 'C7: the app draws every frame while the camera eases');
  frame(t1 + E / 2, [A(9)]); const mid = pos();
  frame(t1 + E, [A(9)]); const end = pos();
  const want = H3.makeHall3D({ ...c }); want.draw(v1, new Map(), 0); // a fresh camera: the new fit at once
  assert.equal(end, (want.draw(v1, new Map(), 0), want.project(100, 100).map(x => +x.toFixed(3)).join(',')), 'C7: at EASE_MS the new fit exactly');
  const d = (a, b) => Math.hypot(...a.split(',').map((x, i) => x - b.split(',')[i]));
  assert.ok(d(mid, p0) > 0.05 * d(end, p0) && d(mid, end) > 0.05 * d(end, p0) && d(end, p0) > 0.01, `C7: halfway between the old view and the new (${p0} | ${mid} | ${end})`);
  frame(t1 + 2 * E, [A(9)]); assert.equal(pos(), end, 'C7: and it stays');
  setHallPlan('open');
}


// ---- a room's name (rooms plan, 3D): in its cell's bottom corner on the Sanctum side, inside the cell, where layout.js keeps it ----
{
  const Z = [100, 80, 120, 60], [w, h] = [40, 9];
  const { roomNameRect } = await import('./layout.js'), name = 'ADMINISTRATUM', nw = 4 * name.length + 8, I = H3.ROOM_NAME_IN;
  const [ex, ey] = H3.roomNameAt([...Z, false], w, h), [lx, ly] = H3.roomNameAt([...Z, true], w, h);
  assert.deepEqual([ex + w, ey + h], [100 + 120 - I, 80 + 60 - I], 'west of the Sanctum: in the bottom right corner');
  assert.deepEqual([lx, ly + h], [100 + I, 80 + 60 - I], 'east of it: in the bottom left corner, as far in');
  // the layout's rect of it (layout.js roomNameRect, the blocks kept clear of it) is the drawn plaque at full size
  for (const left of [false, true]) assert.deepEqual(roomNameRect(name, ...Z, left), [...H3.roomNameAt([...Z, left], nw, 9), nw, 9], 'the layout keeps the drawn plaque clear');
  // the tallest name plaque (6 px type + 3, hall3d.js floorDecal) and its margin within the band the room's queue keeps clear
  const { ROOM_NAME_BAND } = await import('./layout.js');
  assert.ok(H3.ROOM_NAME_IN + 6 + 3 <= ROOM_NAME_BAND, 'the room name inside the band its computer queue stops over');
}

// ---- the Hall of Honours' face (3D: overlay.js writes the week's marks there): just in front of the plaque's relief ----
for (const th of ['tier2', 'cyber', 'darwin']) {
  setTheme(th);
  const R = H3.roomOf(hallOf(0, { w: 640, h: 400 })), P = R.placed.find(p => p.name === 'HONOURS');
  const front = Math.max(...[...R.b.vox.values()].filter(p => p.u >= P.foot.u0 && p.u < P.foot.u1 && p.z >= P.z0 && p.z < P.z1 && p.v < 12 && p.id).map(p => p.v)) + 1;
  const f = H3.wallFace(R);
  assert.ok(f > front && f - front < 0.2, `${th}: the plaque's face ${f} just over its relief's front ${front}`);
}

// ---- the mailbox and its shelf in 3D (mailboxVox): on their 39° foot, the frame's height, the pillar round, the seal
// proud of its front only while yours wait ----
{
  const { mailboxDrawn } = await import('./mailbox.js');
  const { mailboxFoot } = await import('./scene39.js');
  const { setHallMailbox } = await import('./hallplan.js');
  const { MAPS } = await import('./sprites.js');
  setTheme('tier2'); setHallMailbox(true);
  const hall = hallOf(0, { w: 640, h: 400 }), snap = s => ({ conversations: Array.from({ length: s }, (_, i) => ({ turn: 'yours', lastAt: `2026-12-0${i + 1}` })), archive: [1, 2, 3] });
  for (const seal of [0, 2]) {
    const D = mailboxDrawn(hall, snap(seal));
    assert.deepEqual(D.map(d => d.kind), ['mailbox', 'shelf'], 'the mailbox and its shelf drawn');
    for (const d of D) {
      const M = H3.mailboxVox(d), f = mailboxFoot(d), V = [...M.b.vox.values()], h = MAPS[d.frame].length, w = MAPS[d.frame][0].length;
      assert.deepEqual([M.u0, M.v0], [f.u0, f.v0], `${d.kind}: on its 39° foot`);
      const body = V.filter(p => p.v < f.v1 - f.v0);
      assert.ok(body.every(p => p.u >= 0 && p.u < w && p.v >= 0 && p.z >= 0 && p.z < h), `${d.kind}: within its foot, the frame's height`);
      assert.equal(Math.max(...V.map(p => p.z)) + 1, h - MAPS[d.frame].findIndex(r => /[^.]/.test(r)), `${d.kind}: as tall as its frame's ink`);
      const depth = u => { const vs = body.filter(p => p.u === u && p.z === 4).map(p => p.v); return vs.length ? Math.max(...vs) - Math.min(...vs) + 1 : 0; };
      if (d.kind === 'mailbox') assert.ok(depth(w >> 1) > depth(1) + 4, `the pillar round: deeper at its middle (${depth(w >> 1)}) than at its edge (${depth(1)})`);
      else assert.equal(depth(w >> 1), f.v1 - f.v0, 'the bookcase its foot deep');
      const proud = V.filter(p => p.v >= f.v1 - f.v0);
      assert.equal(proud.length > 0, d.kind === 'mailbox' && seal > 0, `${d.kind}, ${seal} waiting: the seal on its front ${seal && d.kind === 'mailbox' ? '' : 'not '}shown`);
    }
  }
  assert.deepEqual(mailboxDrawn(hall, null), [], 'the feature off: nothing');
  setHallMailbox(false);
}

console.log('hall3d: ok');
