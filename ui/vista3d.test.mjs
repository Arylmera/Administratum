// The 3D vista's pure part (vista3d.js, spec 2026-12-19-vista-design.md "3D view", plan 2026-12-19-vista-3d.md): the
// rings' and the sea's geometry in vista space, the attenuated eye, the ring textures (the 2D lit-window rule) and the
// inks mixed by the continuous night. Real art for the geometry; a hand-built 'w' field for the lit windows.
import assert from 'node:assert/strict';

globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }) };
const { T, setTheme, rgb } = await import('./theme.js');
await import('./themes.js');
const { VISTA, loadAllArt } = await import('./sprites.js');
await loadAllArt();
setTheme('tier2');
const { layerImage } = await import('./vista.js');
const V3 = await import('./vista3d.js');
const { RING, SEA, INSIDE, centreOf, ringsOf, seaOf, ringMesh, vistaEye, ringImage, inksAt, lowColour } = V3;

const HU = 700, HV = 500, Rh = Math.hypot(HU, HV) / 2;
assert.ok(VISTA.far && VISTA.mid && VISTA.near && VISTA.low, 'the base vista has its four layers (fixture reaches every ring)');

// G3: the rings' order, the sea round them all, under the floor
{
  const rings = ringsOf(HU, HV);
  assert.deepEqual(rings.map(r => r.name), ['far', 'mid', 'near'], 'far to near: the draw order');
  assert.ok(rings[0].R > rings[1].R && rings[1].R > rings[2].R, 'radii: far > mid > near');
  assert.ok(rings[2].R > Rh, 'the near ring stands outside the hall');
  const sea = seaOf(HU, HV);
  assert.ok(sea.R > rings[0].R, 'the sea reaches past the far ring');
  assert.ok(sea.fade[0] < sea.fade[1] && sea.fade[1] <= sea.R, 'the fade inside the disc');
  assert.ok(sea.y < 0, 'the sea under the floor');
  assert.equal(sea.y, -SEA.drop * Rh, 'SEA.drop half diagonals under it');
  assert.deepEqual(centreOf(HU, HV), [HU / 2, sea.y, HV / 2], 'the vista centred under the hall, on the sea');
}

// G4: repeats, texture width, square texels, the mesh closes the circle
for (const r of ringsOf(HU, HV)) {
  const L = VISTA[r.name], W = L.rows[0].length, H = L.rows.length;
  assert.ok(Number.isInteger(r.k) && r.k >= 3 && r.k <= 5, `${r.name}: 3 to 5 repeats`);
  assert.equal(r.k, RING[r.name].k);
  assert.ok(r.k * W <= 2048, `${r.name}: its texture within WebGL2's guaranteed 2048`);
  assert.deepEqual([r.W, r.H, r.horizon], [W, H, L.horizon]);
  assert.ok(Math.abs(r.s - 2 * Math.PI * r.R / (r.k * W)) < 1e-9, `${r.name}: a texel as tall as it is wide`);
  const m = ringMesh(r), n = m.length / 5;
  assert.equal(n % 6, 0, 'whole quads (two triangles)');
  let u0 = Infinity, u1 = -Infinity, yMin = Infinity, yMax = -Infinity, vMax = -Infinity;
  for (let i = 0; i < n; i++) {
    const [x, y, z, u, v] = m.subarray(5 * i, 5 * i + 5);
    assert.ok(Math.abs(Math.hypot(x, z) - r.R) < 1e-6 * r.R, 'every vertex on the cylinder');
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); yMin = Math.min(yMin, y); yMax = Math.max(yMax, y); vMax = Math.max(vMax, v);
    // G5: the horizon row on the sea (vista space y = 0), the top row horizon texels above it
    assert.ok(Math.abs(y - (r.horizon - v * r.H) * r.s) < 1e-6 * r.R, 'y follows the texture row');
  }
  assert.deepEqual([u0, u1], [0, 1], `${r.name}: u spans the texture once round the circle`);
  assert.ok(Math.abs(yMin) < 1e-9, `${r.name}: its lowest vertex on the sea, none under it`);
  assert.ok(Math.abs(yMax - r.horizon * r.s) < 1e-6 * r.R, `${r.name}: its top row horizon texels up`);
  assert.ok(Math.abs(vMax - r.horizon / r.H) < 1e-6, `${r.name}: the mesh stops at the horizon row`);
  // the seam: the first and the last column on the same spot
  const at = u => { for (let i = 0; i < n; i++) if (m[5 * i + 3] === u) return [m[5 * i], m[5 * i + 2]]; };
  const a = at(0), b = at(1);
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6 * r.R, `${r.name}: the circle closes`);
  // not mirrored: seen from inside, u (the art's columns) runs to the screen's right, as in the 2D views. Facing out at
  // the vertex P, screen-right is cross(P / |P|, up) = (-z, 0, x) / |P|; a step of u must move along it.
  for (let t = 0; t < n; t += 3) {
    const tri = [0, 1, 2].map(j => m.subarray(5 * (t + j), 5 * (t + j) + 5)).sort((p, q) => p[3] - q[3]), [p, q] = [tri[0], tri[2]];
    assert.ok((q[0] - p[0]) * -p[2] + (q[2] - p[2]) * p[0] > 0, `${r.name}: the art's columns left to right from inside`);
  }
  // no gap: every triangle spans one column, its top and bottom edges on the same two u's
  for (let t = 0; t < n; t += 3) {
    const tri = [0, 1, 2].map(j => m.subarray(5 * (t + j), 5 * (t + j) + 5)), us = new Set(tri.map(p => p[3])), up = tri.filter(p => p[1] > 0), dn = tri.filter(p => p[1] === 0);
    assert.equal(us.size, 2, `${r.name}: a triangle spans one column`);
    assert.ok(Math.abs(Math.max(...us) - Math.min(...us) - 1 / (n / 6)) < 1e-6, `${r.name}: that column one step wide`);
    assert.ok(up.length && dn.length, `${r.name}: from the top row to the sea`);
  }
}

// G6: the attenuated eye
{
  const P = centreOf(HU, HV), rn = ringsOf(HU, HV)[2].R;
  const inside = [P[0] + 100, 400, P[2] + 200];
  assert.deepEqual(vistaEye(inside, P, rn), { eye: inside, m: 1 }, 'inside: the camera as it is');
  const far = [P[0] + 3000, 2700, P[2] + 4000], { eye, m } = vistaEye(far, P, rn);
  assert.ok(m > 1);
  assert.ok(Math.abs(Math.hypot(eye[0] - P[0], eye[2] - P[2]) - INSIDE * rn) < 1e-9, 'outside: brought back on INSIDE x the near ring');
  for (let k = 0; k < 3; k++) assert.ok(Math.abs((eye[k] - P[k]) * m - (far[k] - P[k])) < 1e-9, 'the same direction, scaled about P (the same picture)');
  const edge = INSIDE * rn, e1 = vistaEye([P[0] + edge - 1e-6, 50, P[2]], P, rn), e2 = vistaEye([P[0] + edge + 1e-6, 50, P[2]], P, rn);
  assert.ok(Math.abs(e1.eye[0] - e2.eye[0]) < 1e-5 && Math.abs(e1.m - e2.m) < 1e-6, 'continuous at the edge: no pop while zooming');
}

// G7: inks mixed by night, read live
{
  const hex = h => rgb(h).map(c => c / 255), D = T.ink.vistaDay, N = T.ink.vistaNight, close = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
  const i0 = inksAt(0), i1 = inksAt(1), ih = inksAt(0.5);
  assert.ok(close(i0.sky0, hex(D.sky[0])) && close(i0.sky1, hex(D.sky[1])) && close(i0.haze, hex(D.haze)) && close(i0.deep, hex(D.deep)), 'night 0: the day inks');
  assert.ok(close(i1.sky0, hex(N.sky[0])) && close(i1.deep, hex(N.deep)), 'night 1: the night inks');
  assert.ok(close(ih.deep, hex(D.deep).map((v, k) => (v + hex(N.deep)[k]) / 2)), 'night 0.5: half way (continuous, not a switch)');
  const lowDay = lowColour(true);
  assert.ok(close(i0.low, lowDay.map(c => c / 255)), 'the sea: low\'s colour');
  assert.notDeepEqual(lowColour(true), lowColour(false), 'low by day and by night');
  const keep = T.ink.vistaDay;
  T.ink.vistaDay = { ...keep, deep: '#102030' };
  assert.ok(close(inksAt(0).deep, hex('#102030')), 'the inks are read each call, never copied');
  T.ink.vistaDay = keep;
}

// G7: ring textures: the 2D rule over k widths, deterministic, each repeat lit by its own world x
{
  const keep = VISTA.near, W = 100;
  const fx = { rows: Array.from({ length: 40 }, (_, r) => (r < 20 ? '.'.repeat(W) : 'w'.repeat(W))), horizon: 20 };
  VISTA.near = fx;
  const k = RING.near.k, a = ringImage('near', false), b = ringImage('near', false);
  assert.equal(a.width, k * W);
  assert.deepEqual(a.data, b.data, 'the same bytes twice');
  assert.deepEqual(a.data, layerImage('near', false, 0, k * W).data, 'the 2D views\' rule (vista.js layerImage)');
  assert.notDeepEqual(ringImage('near', true).data, a.data, 'day and night textures differ');
  const lit = rgb(T.ink.vistaNight.lit), litCols = rep => {
    const s = new Set();
    for (let y = 20; y < 40; y++) for (let x = 0; x < W; x++) { const i = 4 * (y * a.width + rep * W + x); if (a.data[i] === lit[0] && a.data[i + 1] === lit[1] && a.data[i + 2] === lit[2]) s.add(`${x},${y}`); }
    return [...s].sort().join(' ');
  };
  assert.ok(litCols(0).length > 0, 'some windows lit (the fixture reaches both branches)');
  assert.notEqual(litCols(0), litCols(1), 'repeats lit apart (world x), not clones');
  VISTA.near = keep;
}

// ---- hall3d.js: the backdrop in the real draw(), on a recording fake WebGL2 ----
// Every gl call is logged (name and args, objects by their creation id, typed arrays by length and sum). G1: under
// Plates, and under Vista with a theme with no vista, the frame's backdrop is today's: the clear colour and the clear,
// nothing else. (Once, when written, the whole log was also equal call for call to hall3d.js at 8575b1b; that commit is
// not in CI's shallow checkout, so the gate is this structural one.)

const ctx2d = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(4 * w * h), width: w, height: h })
  : k === 'measureText' ? t => ({ width: 3 * String(t).length }) : k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern' ? () => ({ addColorStop() {} })
  : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(4 * w * h), width: w, height: h }) : typeof k === 'string' ? () => {} : undefined), set: (o, k, v) => { o[k] = v; return true; } });
const canvas2d = () => ({ width: 1, height: 1, getContext: () => ctx2d(), toDataURL: () => '' });
globalThis.document.createElement = canvas2d;
globalThis.document.fonts = undefined;
globalThis.document.documentElement ??= { style: {}, classList: { toggle() {}, contains: () => false } };
globalThis.getComputedStyle ??= () => ({ getPropertyValue: () => '' });
globalThis.location ??= { search: '' };
const mem = new Map();
globalThis.localStorage ??= { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
globalThis.devicePixelRatio = 1;

const BITS = { COLOR_BUFFER_BIT: 0x4000, DEPTH_BUFFER_BIT: 0x100 };
function fakeGl(log) {
  let id = 0;
  const name = a => (a && typeof a === 'object' && '__id' in a ? a.__id : ArrayBuffer.isView(a) ? `[${a.constructor.name} ${a.length} ${Array.prototype.reduce.call(a, (s, v) => s + v, 0).toFixed(3)}]` : a && typeof a === 'object' ? '{obj}' : a);
  const ret = { getShaderParameter: true, getProgramParameter: true, getExtension: null, getParameter: 4096, getShaderInfoLog: '', getProgramInfoLog: '' };
  return new Proxy({}, { get: (o, k) => {
    if (typeof k !== 'string') return undefined;
    if (/^[A-Z0-9_]+$/.test(k)) return BITS[k] ?? k;
    return (...a) => {
      log.push([k, ...a.map(name)].join(' '));
      if (k.startsWith('create') || k === 'getUniformLocation') return { __id: `${k}#${++id}${k === 'getUniformLocation' ? `:${a[1]}` : ''}` };
      return ret[k];
    };
  } });
}
const canvas3d = log => { const gl = fakeGl(log); return { gl, clientWidth: 800, clientHeight: 500, width: 1, height: 1, addEventListener() {}, setPointerCapture() {}, getContext: () => gl }; };

const { hallOf } = await import('./layout.js');
const { settings } = await import('./settings.js');
const hall = hallOf(0);
const frame = (make, n = 1) => {
  const log = [], c = canvas3d(log), h = make(c);
  const view = { hall, level: { beams: true, dark: 0.18 }, desks: [], blocks: [], consoles: [] };
  for (let i = 0; i < n; i++) h.draw(view, new Map(), 1000 + i);
  return log;
};
const { makeHall3D } = await import('./hall3d.js');
const programs = log => log.filter(l => l.startsWith('createProgram')).length;

// G1: Plates, and a theme with no vista under Vista: today's draw path, call for call
{
  const bg = rgb(T.ink.backdrop).map(c => c / 255);
  const today = (log, why) => {
    const frames = log.map((l, i) => [l, i]).filter(([l]) => l.startsWith('viewport '));
    assert.equal(frames.length, 2, `${why}: two frames drawn`);
    for (const [, i] of frames) {
      const next = log.indexOf('enable DEPTH_TEST', i);
      assert.deepEqual(log.slice(i + 1, next), [`clearColor ${bg.join(' ')} 1`, `clear ${0x4000 | 0x100}`], `${why}: between the viewport and the hall, the clear colour and the clear alone`);
    }
    assert.equal(programs(log), 2, `${why}: the voxels' and the floor's programs, no vista one`);
    for (const bad of ['depthMask', 'disable DEPTH_TEST', 'activeTexture TEXTURE2', 'activeTexture TEXTURE3']) assert.ok(!log.some(l => l.startsWith(bad)), `${why}: no ${bad}`);
  };
  settings.backdrop = 'plates';
  today(frame(makeHall3D, 2), 'Plates');
  settings.backdrop = 'vista';
  const keep = { ...VISTA };
  for (const k of Object.keys(VISTA)) delete VISTA[k];
  today(frame(makeHall3D, 2), 'a theme with no vista');
  Object.assign(VISTA, keep);
}

// G2: Vista: one more program, made once; the vista under the hall, never writing depth, culling off; the hall after it
// with depth test and depth writes on
{
  settings.backdrop = 'vista';
  const log = frame(makeHall3D, 3);
  assert.equal(programs(log), 3, 'one program for the vista, made once over three frames');
  const first = log.findIndex(l => l.startsWith('drawArraysInstanced'));
  const vista = log.slice(0, first), draws = vista.map((l, i) => [l, i]).filter(([l]) => l.startsWith('drawArrays '));
  assert.ok(draws.length >= 5, 'sky, sea and three rings drawn before the hall');
  const state = (upTo, on, off) => { let s = null; for (const l of vista.slice(0, upTo)) { if (l === on) s = true; if (l === off) s = false; } return s; };
  for (const [, i] of draws) {
    assert.equal(state(i, 'depthMask true', 'depthMask false'), false, 'no depth write under a vista draw');
    assert.equal(state(i, 'enable DEPTH_TEST', 'disable DEPTH_TEST'), false, 'no depth test under a vista draw');
    assert.equal(state(i, 'enable CULL_FACE', 'disable CULL_FACE'), false, 'no culling: the rings seen from inside');
  }
  assert.equal(state(first, 'depthMask true', 'depthMask false'), true, 'depth writes back on before the hall');
  assert.equal(state(first, 'enable DEPTH_TEST', 'disable DEPTH_TEST'), true, 'depth test back on before the hall');
  assert.ok(!vista.some(l => l.startsWith('clearColor')), 'no clear colour: the sky pass covers the frame');
  assert.equal(log.filter(l => l.startsWith('createTexture')).length, 2 + 6, 'the floor two, a day and a night texture a ring');
}

// G2b: the textures follow the art (another near object: a rebuild; the same art: none), and an empty VISTA (the art
// not loaded yet) draws as Plates until it lands
{
  const log = [], c = canvas3d(log), h = makeHall3D(c), v = { hall, level: { beams: true, dark: 0.18 }, desks: [], blocks: [], consoles: [] };
  const uploads = () => log.filter(l => l.startsWith('texImage2D') && !l.includes('{obj}')).length;
  h.draw(v, new Map(), 1);
  const n0 = uploads();
  h.draw(v, new Map(), 2);
  assert.equal(uploads(), n0, 'the same art: no texture upload');
  const keep = VISTA.near;
  VISTA.near = { ...keep };
  h.draw(v, new Map(), 3);
  assert.equal(uploads(), n0 + 2, 'another near: its day and night textures again');
  VISTA.near = keep;
  h.draw(v, new Map(), 4);
  const vk = { ...VISTA };
  for (const k of Object.keys(VISTA)) delete VISTA[k];
  log.length = 0;
  h.draw(v, new Map(), 5);
  assert.ok(log.some(l => l.startsWith('clearColor')), 'the art not in yet: the clear colour');
  Object.assign(VISTA, vk);
  log.length = 0;
  h.draw(v, new Map(), 6);
  assert.ok(!log.some(l => l.startsWith('clearColor')) && log.some(l => l === 'depthMask false'), 'the art in: the vista');
}

// G9: a vista program that fails to link (a driver's own rule) falls back to the plain clear for good, the 3D view kept
{
  settings.backdrop = 'vista';
  const log = [], c = canvas3d(log), h = makeHall3D(c), v = { hall, level: { beams: true, dark: 0.18 }, desks: [], blocks: [], consoles: [] };
  let links = 0;
  const real = c.gl, gl = new Proxy({}, { get: (o, k) => (k === 'getProgramParameter' ? () => ++links <= 2 : real[k]) });
  const h2 = makeHall3D({ ...c, getContext: () => gl });
  const warn = console.warn; console.warn = () => {};
  h2.draw(v, new Map(), 1); log.length = 0; h2.draw(v, new Map(), 2);
  console.warn = warn;
  assert.ok(log.some(l => l.startsWith('clearColor')) && !log.some(l => l === 'depthMask false'), 'the vista failed: the clear colour');
  assert.equal(log.filter(l => l.startsWith('createProgram')).length, 0, 'never tried again each frame');
  void h;
}

console.log('vista3d: ok');
