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
const V3 = await import('./vista3d.js');
const { FIELD, SEA, texelOf, MAXW, INSIDE, centreOf, seaOf, towersOf, poolOf, fieldOf, boxesOf, codesOf, baseOf, vistaEye, innerOf, inksAt, lowColour, cityOf, LAND, landmarksOf, landBoxesOf, clearOf } = V3;
const { VISTA39 } = await import('./sprites.js');

const HU = 700, HV = 500, Rh = Math.hypot(HU, HV) / 2;
assert.ok(VISTA.far && VISTA.mid && VISTA.near && VISTA.low, 'the base vista has its four layers (the fixture reaches every layer)');

// T1: towersOf on a hand-built layer: clear columns split, tiers by extent, rows from the top, nothing under horizon
{
  const L = { horizon: 6, rows: [
    '..2.......',
    '..2...33..',
    '.222..33..',
    '.222..3333',
    '.222..3w33',
    '.2w2..3333',
    '1111111111',
    '1111111111'] };
  assert.deepEqual(towersOf(L), [
    { x0: 1, x1: 4, tiers: [{ y0: 0, y1: 2, x0: 2, x1: 3 }, { y0: 2, y1: 6, x0: 1, x1: 4 }] },
    { x0: 6, x1: 10, tiers: [{ y0: 1, y1: 3, x0: 6, x1: 8 }, { y0: 3, y1: 6, x0: 6, x1: 10 }] }]);
  // a row with gaps is one tier by its extent; a clear row inside a tower ends the tier above it
  const G = { horizon: 4, rows: ['.2.2.', '.222.', '.....', '.222.', '11111'] };
  assert.deepEqual(towersOf(G), [{ x0: 1, x1: 4, tiers: [{ y0: 0, y1: 2, x0: 1, x1: 4 }, { y0: 3, y1: 4, x0: 1, x1: 4 }] }]);
  // a full-width bar (a gantry row) joins every column: one tower, left out of the pool when wider than MAXW
  const W = MAXW + 8, bar = { horizon: 3, rows: ['.'.repeat(W), '2'.repeat(W), '..22' + '.'.repeat(W - 4), '1'.repeat(W)] };
  assert.equal(towersOf(bar).length, 1);
  const keep = { ...VISTA };
  VISTA.far = bar; VISTA.mid = L; delete VISTA.near;
  assert.deepEqual(poolOf().map(t => [t.layer, t.x0]), [['mid', 6], ['mid', 1]], 'the bar left out; tallest last (4 rows < 6 rows)');
  Object.assign(VISTA, keep);
}

// F/S: the smoke 's' is clear in 3D (a plume floating over a tower, leaning onto another, is never a tower, a tier or
// a texel); the fire 'f' is a tower's texel, coded 4 (always lit)
{
  const L = { horizon: 4, rows: ['ss.......', '.ss.2....', '..s222...', '...2f2...', '111111111'] };
  assert.deepEqual(towersOf(L), [{ x0: 3, x1: 6, tiers: [{ y0: 1, y1: 2, x0: 4, x1: 5 }, { y0: 2, y1: 4, x0: 3, x1: 6 }] }], 'the plume left out, the tower as drawn');
  const keep = { ...VISTA };
  for (const k of Object.keys(VISTA)) delete VISTA[k];
  VISTA.mid = L;
  const c = codesOf(), at = (x, y) => c.data[y * c.width + x];
  assert.deepEqual([at(0, 0), at(2, 2), at(4, 3), at(3, 3), at(4, 1)], [0, 0, 4, 3, 3], 'smoke 0, fire 4, body 3');
  // the extra slots 5 to 7 keep their own codes (7 to 9: the shader's s5 to s7), as in the relief and the landmarks
  VISTA.mid = { horizon: 4, rows: ['.567.', '.234.', '.1w..', '11111'] };
  const x = codesOf(), ex = i => x.data[i];
  assert.deepEqual([1, 2, 3].map(i => ex(i)), [7, 8, 9], 'slots 5, 6, 7: codes 7, 8, 9');
  assert.deepEqual([1, 2, 3].map(i => ex(x.width + i)), [3, 3, 3], 'slots 2, 3, 4: the body');
  assert.deepEqual([ex(2 * x.width + 1), ex(2 * x.width + 2)], [1, 2], 'trim and window as before');
  VISTA.mid = L;
  for (const k of Object.keys(VISTA)) delete VISTA[k];
  Object.assign(VISTA, keep);
}

// T2: towersOf on every real layer: tiers inside their tower, ordered, square by construction, and every opaque texel
// above horizon in exactly one tier
for (const name of ['far', 'mid', 'near']) {
  const L = VISTA[name], T2 = towersOf(L);
  assert.ok(T2.length > 0, `${name}: some towers`);
  const hit = new Map();
  for (const t of T2) {
    let y = -1;
    for (const r of t.tiers) {
      assert.ok(r.x0 >= t.x0 && r.x1 <= t.x1 && r.x0 < r.x1 && r.y0 < r.y1 && r.y1 <= L.horizon, `${name}: a tier inside its tower, above horizon`);
      assert.ok(r.y0 >= y, `${name}: tiers top to bottom`); y = r.y1;
      for (let yy = r.y0; yy < r.y1; yy++) for (let x = r.x0; x < r.x1; x++) if (L.rows[yy][x] !== '.') hit.set(`${x},${yy}`, (hit.get(`${x},${yy}`) ?? 0) + 1);
    }
  }
  let opaque = 0;
  for (let yy = 0; yy < L.horizon; yy++) for (let x = 0; x < L.rows[0].length; x++) if (L.rows[yy][x] !== '.') {
    opaque++;
    assert.equal(hit.get(`${x},${yy}`), 1, `${name}: texel ${x},${yy} in one tier`);
  }
  assert.ok(opaque > 0);
}
assert.ok(poolOf().length >= 5, 'the base art gives a pool of towers');

// codes: the layers above their horizon, one under the other
{
  const c = codesOf(), at = (n, x, y) => c.data[(c.at[n] + y) * c.width + x];
  assert.equal(c.at.far, 0);
  assert.equal(c.at.mid, VISTA.far.horizon);
  for (const n of ['far', 'mid', 'near']) for (let y = 0; y < VISTA[n].horizon; y += 3) for (let x = 0; x < VISTA[n].rows[0].length; x += 5) {
    const ch = VISTA[n].rows[y][x];
    assert.equal(at(n, x, y), ch === '.' ? 0 : ch === '1' ? 1 : ch === 'w' ? 2 : 3, `${n} ${x},${y}`);
  }
}

// T3: the field: deterministic, in the annulus, about 600 spots, great spires past FIELD.greatR
{
  const f = fieldOf(HU, HV), d = s => Math.hypot(s.x, s.z);
  assert.deepEqual(fieldOf(HU, HV), f, 'the same field twice');
  assert.notDeepEqual(fieldOf(HU, HV, 'other'), f, 'another seed, another field');
  assert.ok(f.length >= 500 && f.length <= 800, `about 600 towers (${f.length})`);
  assert.ok(f.every((s, i) => i === 0 || d(f[i - 1]) <= d(s)), 'near to far: the near towers hide the far ones early in the depth test');
  assert.ok(f.every(s => d(s) >= FIELD.inner * Rh && d(s) <= FIELD.outer * Rh), 'every tower in the annulus');
  const outer = f.filter(s => d(s) > FIELD.greatR * Rh), great = f.filter(s => s.great);
  assert.ok(great.every(s => d(s) > FIELD.greatR * Rh), 'great spires only far out');
  assert.ok(great.length / outer.length > 0.08 && great.length / outer.length < 0.2, `about 14 % of those great (${great.length}/${outer.length})`);
  assert.ok(great.every(s => s.h >= FIELD.greatH[0] * Rh && s.h <= FIELD.greatH[1] * Rh), 'great: 2.4 to 3.7 Rh');
  assert.ok(f.filter(s => !s.great).every(s => s.h >= 0.5 * Rh && s.h <= 2.3 * Rh), 'others: under the floor\'s height mostly');
}

// T4: boxesOf: each spot's tiers stacked without gap from its top down to the sea, square in plan; the art's rows
// texelOf px tall (the hall's scale: Rh / 32), its columns as wide but clamped per tower so its widest tier spans 0.16
// to 0.5 Rh (Fable's proportions); the top at the spot's height or the art's own, whichever is higher; the facades'
// rects on opaque art; a great spire's needle on top
{
  const P = centreOf(HU, HV), c = codesOf(), pool = poolOf(), ty = texelOf(HU, HV);
  assert.equal(ty, FIELD.texel * Rh, 'a texel row Rh / 32 tall');
  const field = [{ x: 1000, z: 0, h: 0.6 * Rh, great: false, pick: 0.5 }, { x: 0, z: -2000, h: 3 * Rh, great: true, pick: 0.99 },
    { x: -1500, z: 500, h: 0.5 * Rh, great: false, pick: 0 }, { x: 900, z: 900, h: 0.5 * Rh, great: false, pick: 0.999 }];
  const b = boxesOf(HU, HV, field, pool, c), n = b.length / 12, box = i => b.subarray(12 * i, 12 * i + 12);
  const of = k => Array.from({ length: n }, (_, i) => box(i)).filter(x => x[11] === k);
  for (const [k, s] of field.entries()) {
    const all = of(k), tiers = all.filter(x => x[10] === 0), needle = all.filter(x => x[10] === 2);
    assert.ok(tiers.length >= 1, 'a tower has tiers');
    const rows = tiers.reduce((q, t) => q + t[9], 0), sx = tiers[0][3] / tiers[0][8], top = tiers[0][1] + tiers[0][4];
    assert.ok(Math.abs(top - (P[1] + Math.max(s.h, rows * ty))) < 1e-2, 'its top at the spot\'s height or the art\'s');
    for (let i = 1; i < tiers.length; i++) assert.ok(Math.abs(tiers[i][1] + tiers[i][4] - tiers[i - 1][1]) < 1e-3, 'stacked without a gap');
    assert.ok(Math.abs(tiers.at(-1)[1] - P[1]) < 1e-3, 'the lowest on the sea');
    const widest = Math.max(...tiers.map(t => t[3]));
    assert.ok(widest >= 0.16 * Rh - 1e-3 && widest <= 0.5 * Rh + 1e-3, `the widest tier 0.16 to 0.5 Rh (${(widest / Rh).toFixed(3)})`);
    assert.ok(sx >= ty - 1e-6 || widest >= 0.5 * Rh - 1e-3, 'columns narrowed only to fit 0.5 Rh');
    assert.ok(sx <= ty + 1e-6 || widest <= 0.16 * Rh + 1e-3, 'columns widened only to reach 0.16 Rh');
    for (const t of tiers) {
      assert.ok(Math.abs(t[3] - t[5]) < 1e-3, 'a square tier');
      assert.ok(Math.abs(t[3] - sx * t[8]) < 1e-2, 'one column width for the whole tower');
      assert.ok(Math.abs(t[2] + t[5] / 2 - (P[2] + s.z)) < 1e-3, 'centred on the spot in z');
      for (let r = 0; r < t[9]; r++) for (const u of [t[6], t[6] + t[8] - 1]) assert.ok(c.data[(t[7] + r) * c.width + u] > 0, 'the facade\'s rect on the art (each row\'s ends opaque)');
    }
    for (const t of tiers.slice(0, -1)) assert.ok(Math.abs(t[4] - ty * t[9]) < 1e-2, 'an upper tier as tall as drawn, texelOf a row');
    assert.equal(needle.length, s.great ? 1 : 0, 'a needle on a great spire only');
    if (s.great) assert.ok(Math.abs(needle[0][1] - top) < 1e-3, 'the needle on its top');
  }
  const all = boxesOf(HU, HV), towers = new Map();
  assert.ok(all.length / 12 >= 500, `the whole field (${all.length / 12} boxes)`);
  for (let i = 0; i < all.length; i += 12) if (all[i + 10] === 0) towers.set(all[i + 11], Math.max(towers.get(all[i + 11]) ?? 0, all[i + 3]));
  const ws = [...towers.values()].map(w => w / Rh);
  assert.ok(ws.every(w => w >= 0.16 - 1e-6 && w <= 0.5 + 1e-6), 'every tower of the field 0.16 to 0.5 Rh wide');
  assert.ok(Math.max(...ws) - Math.min(...ws) > 0.2, 'and not all one width');
  assert.equal(boxesOf(HU, HV, fieldOf(HU, HV), []).length, 0, 'no towers in the art: no boxes');
}

// T5: the sea FIELD.sea Rh under the floor (the base: its own block, B1-B10, at the end)
assert.ok(seaOf(HU, HV).y === -FIELD.sea * Rh && SEA.drop === FIELD.sea, 'the sea FIELD.sea Rh under the floor');

// G6: the attenuated eye (the first view's m: G6b, through the real draw)
{
  const P = centreOf(HU, HV), rn = innerOf(HU, HV);
  assert.equal(rn, FIELD.inner * Rh);
  const inside = [P[0] + 100, 400, P[2] + 200];
  assert.deepEqual(vistaEye(inside, P, rn), { eye: inside, m: 1 }, 'inside: the camera as it is');
  const far = [P[0] + 3000, 2700, P[2] + 4000], { eye, m } = vistaEye(far, P, rn);
  assert.ok(m > 1);
  assert.ok(Math.abs(Math.hypot(eye[0] - P[0], eye[2] - P[2]) - INSIDE * rn) < 1e-9, 'outside: brought back on INSIDE x the inner radius');
  for (let k = 0; k < 3; k++) assert.ok(Math.abs((eye[k] - P[k]) * m - (far[k] - P[k])) < 1e-9, 'the same direction, scaled about P (the same picture)');
  const edge = INSIDE * rn, e1 = vistaEye([P[0] + edge - 1e-6, 50, P[2]], P, rn), e2 = vistaEye([P[0] + edge + 1e-6, 50, P[2]], P, rn);
  assert.ok(Math.abs(e1.eye[0] - e2.eye[0]) < 1e-5 && Math.abs(e1.m - e2.m) < 1e-6, 'continuous at the edge: no pop while zooming');
}

// G7: inks mixed by night, read live
{
  const hex = h => rgb(h).map(c => c / 255), D = T.ink.vistaDay, N = T.ink.vistaNight, close = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
  const i0 = inksAt(0), i1 = inksAt(1), ih = inksAt(0.5);
  assert.ok(close(i0.sky0, hex(D.sky[0])) && close(i0.sky1, hex(D.sky[1])) && close(i0.haze, hex(D.haze)) && close(i0.deep, hex(D.deep)), 'night 0: the day inks');
  assert.ok(close(i1.sky0, hex(N.sky[0])) && close(i1.deep, hex(N.deep)) && close(i1.s3, hex(N[3])) && close(i1.lit, hex(N.lit)), 'night 1: the night inks');
  assert.ok(close(ih.deep, hex(D.deep).map((v, k) => (v + hex(N.deep)[k]) / 2)), 'night 0.5: half way (continuous, not a switch)');
  assert.ok(close(i0.s1, hex(D[1])) && close(i0.s4, hex(D[4])), 'the slots');
  assert.ok(i0.share < i1.share, 'more windows lit at night');
  assert.ok(close(i0.low, lowColour(true).map(c => c / 255)), 'low\'s colour');
  assert.notDeepEqual(lowColour(true), lowColour(false), 'low by day and by night');
  const keep = T.ink.vistaDay;
  T.ink.vistaDay = { ...keep, deep: '#102030' };
  assert.ok(close(inksAt(0).deep, hex('#102030')), 'the inks are read each call, never copied');
  T.ink.vistaDay = keep;
}

// D17: the theme's vista3d
{
  assert.equal(cityOf(), 'towers', 'unset: towers');
  T.vista3d = 'none'; assert.equal(cityOf(), 'none');
  T.vista3d = 'rings'; assert.equal(cityOf(), 'towers', 'anything else: towers');
  delete T.vista3d;
}

// ---- the landmarks (D15, plan 2026-12-19-vista-landmarks.md) -------------------------------------------------------
// L1: placed deterministically round the hall, each wholly outside the abyss and inside the field, its S face toward
// the hall
const lands = landmarksOf(HU, HV);
assert.deepEqual(lands.map(l => l.name), ['cathedral', 'habspire', 'manufactorum'], 'the base landmarks, in name order');
assert.deepEqual(landmarksOf(HU, HV), lands, 'the same places twice');
for (const l of lands) {
  const r = Math.hypot(l.x, l.z);
  assert.ok(r - l.R > seaOf(HU, HV).abyss[1], `${l.name}: wholly outside the abyss under the hall (${((r - l.R) / Rh).toFixed(2)} Rh)`);
  assert.ok(r - l.R > FIELD.inner * Rh, `${l.name}: outside the field's inner ring`);
  assert.ok(r + l.R < FIELD.outer * Rh, `${l.name}: inside the field`);
  const n = [[0, 1], [1, 0], [0, -1], [-1, 0]][l.turn]; // S's normal after the turn
  assert.ok(-(n[0] * l.x + n[1] * l.z) / r > Math.SQRT1_2 - 1e-9, `${l.name}: its S face toward the hall`);
  assert.ok(l.H > 2.5 * Rh && l.H < 5 * Rh, `${l.name}: ${(l.H / Rh).toFixed(2)} Rh tall, scaled to the hall`);
}
// L2: the landmarks' boxes: kind 3, a code of the view's chars, on the sea or above, flat (no thickness on one axis),
// each inside its landmark's footprint and height; within the frame's budget
const LB = landBoxesOf(HU, HV), nL = LB.length / 12, P0 = centreOf(HU, HV);
assert.ok(nL > 500 && nL < 6000, `${nL} landmark boxes, within the budget`);
for (let i = 0; i < nL; i++) {
  const b = LB.subarray(12 * i, 12 * i + 12);
  assert.equal(b[10], 3, 'kind 3'); assert.ok([1, 2, 3, 4, 5].includes(b[6]), `code ${b[6]}`);
  assert.equal([b[3], b[4], b[5]].filter(v => v === 0).length, 1, 'a face: no thickness on exactly one axis');
  assert.ok(b[1] >= P0[1] - 1e-3, 'on the sea or above (Float32)');
  const l = lands[b[11] - 2000], cx = b[0] + b[3] / 2 - P0[0] - l.x, cz = b[2] + b[5] / 2 - P0[2] - l.z;
  assert.ok(Math.hypot(cx, cz) <= l.R + 1e-3 && b[1] + b[4] <= P0[1] + l.H + 1e-3, `${l.name}: its box inside its footprint and height`);
}
assert.ok([...Array(nL).keys()].some(i => LB[12 * i + 6] === 5), 'some windows');
// L3: the field cleared under them: no tower box's footprint meets a landmark's
{
  const field = fieldOf(HU, HV), kept = clearOf(field, lands, HU, HV), b = boxesOf(HU, HV, kept);
  assert.ok(kept.length < field.length && kept.length > field.length - 40, `a few spots cleared (${field.length - kept.length})`);
  for (let i = 0; i < b.length / 12; i++) for (const l of lands) {
    const x = b[12 * i] - P0[0], z = b[12 * i + 2] - P0[2], w = b[12 * i + 3], d = b[12 * i + 5];
    const nx = Math.max(x, Math.min(l.x, x + w)), nz = Math.max(z, Math.min(l.z, z + d)); // the box's nearest point to the landmark's axis
    assert.ok(Math.hypot(nx - l.x, nz - l.z) > l.R, `a tower box inside ${l.name}'s footprint`);
  }
}
// L4: the landmarks never hide the hall: the vista is seen from an eye never further out than INSIDE x the field's inner
// radius (vistaEye), and the hall is drawn after the depth clear; so a landmark wholly beyond that eye can never stand
// between it and the hall, at the default pitch or any other. (A sight-line test from the first views was tried first:
// it stayed green with landmarks three times as tall, vacuous by this same bound.)
for (const l of lands) assert.ok(Math.hypot(l.x, l.z) - l.R > INSIDE * innerOf(HU, HV), `${l.name}: beyond the farthest eye the vista is seen from`);
// L5: a world with no landmarks: none placed, no box
{
  const keep = { ...VISTA39 };
  for (const k of Object.keys(VISTA39)) delete VISTA39[k];
  assert.deepEqual(landmarksOf(HU, HV), []); assert.equal(landBoxesOf(HU, HV).length, 0);
  Object.assign(VISTA39, keep);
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

const { hallOf, WALL } = await import('./layout.js');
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
// a log without the day's beams' pass (hall3d.js beams: blended, no depth written, after the hall; air3d.test.mjs A5)
const BEAMS = 'blendFuncSeparate ONE ONE_MINUS_SRC_ALPHA ZERO ONE';
const noBeams = log => { const out = []; let on = false; log.forEach((l, i) => { if (l === 'enable BLEND' && log[i + 1] === BEAMS) on = true; if (!on) out.push(l); else if (l === 'disable BLEND') on = false; }); return out; };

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
    assert.equal(programs(log), 3, `${why}: the voxels', the floor's and the beams' programs (air3d.js), no vista one`);
    for (const bad of ['depthMask', 'disable DEPTH_TEST', 'activeTexture TEXTURE2', 'activeTexture TEXTURE3']) assert.ok(!noBeams(log).some(l => l.startsWith(bad)), `${why}: no ${bad}`);
  };
  settings.backdrop = 'plates';
  today(frame(makeHall3D, 2), 'Plates');
  settings.backdrop = 'vista';
  const keep = { ...VISTA };
  for (const k of Object.keys(VISTA)) delete VISTA[k];
  today(frame(makeHall3D, 2), 'a theme with no vista');
  Object.assign(VISTA, keep);
}

// G2: Vista: two more programs, made once; the sky and the sea under no depth, then the towers and the base (two
// instanced box draws) with depth test and writes on, the sheets blended, and the depth cleared before the hall's
// first draw
const vistaOf = log => { // a frame's vista part: from its viewport to the depth clear before the hall
  const i = log.indexOf(log.find(l => l.startsWith('viewport '))), j = log.indexOf(`clear ${0x100}`, i);
  return { part: log.slice(i, j), end: j };
};
const state = (lines, upTo, on, off) => { let s = null; for (const l of lines.slice(0, upTo)) { if (l === on) s = true; if (l === off) s = false; } return s; };
{
  settings.backdrop = 'vista';
  const log = frame(makeHall3D, 3);
  assert.equal(programs(log), 5, 'two programs for the vista (sky and boxes), made once over three frames (and the hall: voxels, floor, beams)');
  const { part, end } = vistaOf(log);
  assert.ok(end > 0, 'the depth cleared after the vista');
  const hall = log.findIndex((l, i) => i > end && l.startsWith('drawArraysInstanced'));
  assert.ok(hall > end, 'the hall drawn after the depth clear');
  assert.ok(!log.slice(end + 1, hall).some(l => l.startsWith('drawArrays')), 'nothing of the vista drawn after the clear');
  const flat = part.map((l, i) => [l, i]).filter(([l]) => l.startsWith('drawArrays ')), inst = part.map((l, i) => [l, i]).filter(([l]) => l.startsWith('drawArraysInstanced'));
  assert.equal(inst.length, 2, 'the towers and the base: one instanced box draw each');
  assert.ok(inst.every(([l]) => l.startsWith('drawArraysInstanced TRIANGLES 0 36 ')), 'boxes of 36 vertices');
  assert.ok(Number(inst[0][0].split(' ').at(-1)) >= 500, 'the whole field in one draw');
  { // the landmarks in that same draw: the towers clear of them plus their faces, no third draw
    const H0 = hallOf(0), U0 = 2 * H0.w, V0 = 2 * (H0.h - WALL), L0 = landmarksOf(U0, V0);
    const tw = boxesOf(U0, V0, clearOf(fieldOf(U0, V0), L0, U0, V0)), ld = landBoxesOf(U0, V0, L0), all = new Float32Array(tw.length + ld.length);
    all.set(tw); all.set(ld, tw.length);
    assert.equal(Number(inst[0][0].split(' ').at(-1)), all.length / 12, 'one draw: the towers and the landmarks');
    const sum = `[Float32Array ${all.length} ${Array.prototype.reduce.call(all, (q, x) => q + x, 0).toFixed(3)}]`;
    assert.ok(log.some(l => l.startsWith('bufferData') && l.includes(sum)), 'its buffer holds the towers clear of the landmarks, then the faces of the landmarks');
    const fs3 = log.find(l => l.startsWith('shaderSource') && l.includes('uniform sampler2D codes'));
    assert.ok(fs3?.includes('if (kind == 3)'), 'the box program draws kind 3');
    assert.ok(fs3?.includes('if (code == 4) { c = lit; lift = 0.5; }') && fs3.includes('else if (code == 6) { c = lit; lift = 0.5; }'), "'f' lit in the windows' half fog, a tower's and a landmark's");
  }
  const nf = part.find(l => /^uniform3f \S+:nearFog /.test(l))?.split(' ').slice(2).map(Number), H0 = hallOf(0), Rh0 = Math.hypot(2 * H0.w, 2 * (H0.h - WALL)) / 2;
  assert.ok(nf && nf[0] > 0 && nf[0] < 0.6, 'the fog of the inner ring cut down (its facades read)');
  assert.ok(nf && Math.abs(nf[1] - FIELD.nearFog[1] * Rh0) < 1e-6 && nf[2] > nf[1] && nf[2] < FIELD.outer * Rh0, 'from the inner ring back to the whole fog well inside the field');
  // the base's side faces as the towers' (slots 3 and 2): on a slot-1 face its unlit windows (slot 1) vanished and
  // only the lit ones showed, as orange dots on the shaft (the spire's, before the base)
  const face = log.find(l => l.startsWith('shaderSource') && l.includes('uniform sampler2D codes'))?.match(/vec3 c = ([^;]*);/)?.[1];
  assert.equal(face, 'roof ? s4 : nrm.y < -0.5 ? s1 : xf ? s3 : s2', 'one face rule for towers and base: no side face in slot 1');
  for (const [, i] of inst) {
    assert.equal(state(part, i, 'enable DEPTH_TEST', 'disable DEPTH_TEST'), true, 'the boxes depth tested');
    assert.equal(state(part, i, 'depthMask true', 'depthMask false'), true, 'and writing depth');
    assert.equal(state(part, i, 'enable CULL_FACE', 'disable CULL_FACE'), true, 'their back faces culled');
  }
  assert.equal(flat.length, 4, 'the sky, the sea and two smog sheets');
  for (const [, i] of flat.slice(0, 2)) assert.equal(state(part, i, 'enable DEPTH_TEST', 'disable DEPTH_TEST'), false, 'the sky and the sea under no depth test');
  for (const [, i] of flat.slice(2)) {
    assert.ok(i > inst[1][1], 'the sheets after the boxes');
    assert.equal(state(part, i, 'enable BLEND', 'disable BLEND'), true, 'a sheet blended');
    assert.equal(part.slice(0, i).filter(l => l.startsWith('blendFunc')).at(-1), 'blendFuncSeparate SRC_ALPHA ONE_MINUS_SRC_ALPHA ZERO ONE', 'its alpha never written: the canvas stays opaque (the page behind showed through as a dot grid)');
    assert.equal(state(part, i, 'depthMask true', 'depthMask false'), false, 'a sheet writes no depth');
    assert.equal(state(part, i, 'enable DEPTH_TEST', 'disable DEPTH_TEST'), true, 'a sheet behind the towers');
  }
  assert.equal(state(log, hall, 'disable BLEND', 'enable BLEND'), true, 'no blending left on for the hall');
  assert.equal(state(log, hall, 'depthMask true', 'depthMask false'), true, 'depth writes on for the hall');
  assert.ok(!part.some(l => l.startsWith('clearColor')), 'no clear colour: the sky pass covers the frame');
  assert.equal(log.filter(l => l.startsWith('createTexture')).length, 2 + 1, 'the floor two, the codes one');
}

// G2b: the towers follow the art (another near: the codes again; the same art: none), and an empty VISTA (the art not
// loaded yet) draws as Plates until it lands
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
  assert.equal(uploads(), n0 + 1, 'another near: the codes again');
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
  assert.ok(!log.some(l => l.startsWith('clearColor')) && log.some(l => l === `clear ${0x100}`), 'the art in: the vista');
}

// G6b: at the first view (the whole hall in sight at the default angle) the vista is seen from the camera itself (m 1:
// the base drawn at scale 1), on a square canvas (the farthest first view) and a wide one, for a small and a large hall
{
  for (const pitch of [0.75, 0.6]) for (const [w, h] of [[800, 800], [1600, 900]]) for (const hl of [hallOf(0), { ...hallOf(0), w: 700, h: 600 }]) {
    localStorage.removeItem('adm.cam3d'); globalThis.location.search = `?pitch3d=${pitch}`; // 0.6: the default from round three (D22, set in hall3d.js by worker L)
    const log = [], c = canvas3d(log); c.clientWidth = w; c.clientHeight = h;
    makeHall3D(c).draw({ hall: hl, level: { beams: true, dark: 0.18 }, desks: [], blocks: [], consoles: [] }, new Map(), 1);
    const scl = log.filter(l => /^uniform1f \S+:scl /.test(l)).map(l => +l.split(' ').at(-1));
    assert.equal(scl.length, 2, 'the scale of the towers and of the base set');
    assert.equal(scl[1], 1, `pitch ${pitch}, ${w}x${h}, hall ${hl.w}x${hl.h}: the first view sees the vista at m 1`);
  }
  globalThis.location.search = '';
}

// D17: a theme whose vista3d is "none": the sky and the smog, no tower, "plus its landmarks", and the hall's base (D23:
// under none by default a station); with no landmarks either, the base alone
{
  T.vista3d = 'none';
  const H0 = hallOf(0), U0 = 2 * H0.w, V0 = 2 * (H0.h - WALL);
  const { part } = vistaOf(frame(makeHall3D, 1)), station = baseOf(U0, V0, { lands: landmarksOf(U0, V0) }).length / 12;
  const keep = { ...VISTA39 };
  for (const k of Object.keys(VISTA39)) delete VISTA39[k];
  const bare = vistaOf(frame(makeHall3D, 1)).part, alone = baseOf(U0, V0).length / 12;
  Object.assign(VISTA39, keep);
  delete T.vista3d;
  const inst = part.filter(l => l.startsWith('drawArraysInstanced'));
  assert.ok(station >= 30, 'the station drawn');
  assert.deepEqual(inst, [`drawArraysInstanced TRIANGLES 0 36 ${landBoxesOf(U0, V0).length / 12}`, `drawArraysInstanced TRIANGLES 0 36 ${station}`], 'two box draws: the landmarks, then the station (no tower)');
  assert.deepEqual(bare.filter(l => l.startsWith('drawArraysInstanced')), [`drawArraysInstanced TRIANGLES 0 36 ${alone}`], 'no landmarks: the station alone');
  for (const p of [part, bare]) assert.equal(p.filter(l => l.startsWith('drawArrays ')).length, 3, 'the sky and two sheets: no sea in the void (space below, Orbital)');
}

// G9: a vista program that fails to link (a driver's own rule) falls back to the plain clear for good, the 3D view kept
{
  settings.backdrop = 'vista';
  const log = [], c = canvas3d(log), h = makeHall3D(c), v = { hall, level: { beams: true, dark: 0.18 }, desks: [], blocks: [], consoles: [] };
  let links = 0;
  const real = c.gl, gl = new Proxy({}, { get: (o, k) => (k === 'getProgramParameter' ? () => ++links <= 3 : real[k]) }); // the hall's three link (voxels, floor, beams), the vista's fail
  const h2 = makeHall3D({ ...c, getContext: () => gl });
  const warn = console.warn; console.warn = () => {};
  h2.draw(v, new Map(), 1); log.length = 0; h2.draw(v, new Map(), 2);
  console.warn = warn;
  assert.ok(log.some(l => l.startsWith('clearColor')) && !noBeams(log).some(l => l === 'depthMask false'), 'the vista failed: the clear colour');
  assert.equal(log.filter(l => l.startsWith('createProgram')).length, 0, 'never tried again each frame');
  void h;
}

// ---- the sky (plan 2026-12-19-vista-landmarks.md part 2): its 3D side ------------------------------------------------
// SKY_DEG, one scale for every body: a body N art px wide is N / HU of the wall's width in flat (HU its art px) and
// N * SKY_DEG degrees in 3D; at the first view (the default hall, the test's 800 x 500 canvas) the north wall subtends
// angW degrees, so the two match where SKY_DEG = angW / HU. Measured on the real draw's camera (its last mvp, the
// hall's) and the FOV read from hall3d.js's source: within 15 %.
const { SKY } = await import('./sprites.js');
const { SKY_DEG, STAR_CELL, bodyImage, starRgb } = await import('./vista.js');
const { SKY_HAZE } = await import('./artcheck.js');
const capture = () => { // the fake, its matrices and uniforms kept by value
  const log = [], c = canvas3d(log), real = c.gl, vals = [];
  const gl = new Proxy({}, { get: (o, k) => (typeof k === 'string' && k.startsWith('uniform') ? (...a) => { vals.push([k, a[0]?.__id, ...a.slice(1).map(x => (ArrayBuffer.isView(x) ? [...x] : x))]); return real[k](...a); } : real[k]) });
  return { log, vals, c: { ...c, gl, getContext: () => gl } };
};
const angleOf = () => {
  settings.backdrop = 'vista';
  const { vals, c } = capture(), h = makeHall3D(c), H0 = hallOf(0);
  h.draw({ hall: H0, level: { beams: true, dark: 0.18 }, desks: [], blocks: [], consoles: [] }, new Map(), 1000);
  const M = vals.filter(v => v[0] === 'uniformMatrix4fv').at(-1)[3], fs = await_fs.readFileSync(new URL('./hall3d.js', import.meta.url), 'utf8');
  const F = +fs.match(/const FOV = ([\d.]+);/)[1], a = 800 / 500, t = Math.tan(F / 2), HU = 2 * H0.w;
  const ray = ([x, y, z]) => { const cl = [0, 1, 3].map(r => M[r] * x + M[4 + r] * y + M[8 + r] * z + M[12 + r]); const d = [(cl[0] / cl[2]) * t * a, (cl[1] / cl[2]) * t, -1], l = Math.hypot(...d); return d.map(v => v / l); };
  const A = ray([0, WALL, 0]), B = ray([HU, WALL, 0]);
  return { deg: (Math.acos(A.reduce((s, v, k) => s + v * B[k], 0)) * 180) / Math.PI, HU, vals };
};
const await_fs = await import('node:fs');
{
  const { deg, HU } = angleOf(), want = deg / HU;
  assert.ok(Math.abs(SKY_DEG / want - 1) <= 0.15, `SKY_DEG ${SKY_DEG}: the hall's ${deg.toFixed(2)}° over ${HU} px gives ${want.toFixed(4)} °/px`);
}
// skyOf: each body's direction (az from north clockwise, el up: x east, y up, z south), its atlas rect (day on top,
// night nightOff below, both its bodyImage), the tangent scale, the stars' cell and density; starAt the 2D star colour
{
  const was = { bodies: SKY.bodies, stars: SKY.stars };
  const moon = { name: 'moon', rows: ['.2.', '232', '.2.'], x: 0.2, up: 60, az: 90, el: 30 }, sun = { name: 'sun', rows: ['44', '44'], x: 0.8, up: 40, az: 180, el: 10 };
  Object.assign(SKY, { bodies: [moon, sun], stars: 0.002 });
  try {
    const k = V3.skyOf();
    assert.equal(k.n, 2);
    const near = (a, b, why, tol = 1e-6) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < tol, `${why}: ${a} vs ${b}`));
    near([...k.dirs.slice(0, 3)], [Math.cos(Math.PI / 6), 0.5, 0], 'az 90 el 30: east, up');
    near([...k.dirs.slice(3, 6)], [0, Math.sin(Math.PI / 18), Math.cos(Math.PI / 18)], 'az 180 el 10: south, up');
    near([...k.rects.slice(0, 8)], [0, 0, 3, 3, 3, 0, 2, 2], 'the rects side by side');
    assert.equal(k.nightOff, 3); assert.deepEqual([k.atlas.width, k.atlas.height], [5, 6]);
    for (const [b, x0, i] of [[moon, 0, 0], [sun, 3, 1]]) for (const [day, y0] of [[true, 0], [false, k.nightOff]]) {
      const img = bodyImage(SKY.bodies[i], day);
      for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) assert.deepEqual([...k.atlas.data.subarray(4 * ((y0 + y) * 5 + x0 + x), 4 * ((y0 + y) * 5 + x0 + x) + 4)], [...img.data.subarray(4 * (y * img.width + x), 4 * (y * img.width + x) + 4)], `${b.name} ${day}`);
    }
    assert.ok(Math.abs(k.tanD - Math.tan((SKY_DEG * Math.PI) / 180)) < 1e-12);
    assert.ok(Math.abs(1 / k.starK - (STAR_CELL * SKY_DEG * Math.PI) / 180) < 1e-12, 'a star cell: STAR_CELL px of SKY_DEG');
    assert.equal(k.stars, 0.002);
    for (const night of [0, 1]) near(V3.starAt(V3.inksAt(night)), starRgb(!night).map(v => v / 255), `the stars' colour, night ${night}`, 1 / 255); // 2D rounds to a byte
    // the frame: the bodies' uniforms and the atlas on unit 3, once (the second frame binds it, makes nothing)
    const { log, vals, c } = capture(), h = makeHall3D(c), view = { hall, level: { beams: true, dark: 0.18 }, desks: [], blocks: [], consoles: [] };
    h.draw(view, new Map(), 1000); h.draw(view, new Map(), 1001);
    const u = n => vals.filter(v => v[1]?.endsWith(`:${n}`));
    assert.deepEqual(u('nb').map(v => v[2]), [2, 2], 'two bodies, each frame');
    assert.deepEqual(u('bD').at(-1)[2], [...k.dirs], 'their directions');
    assert.deepEqual(u('stars').map(v => v[2]), [0.002, 0.002]);
    assert.equal(log.filter(l => l.startsWith('texImage2D') && l.includes(`${5} ${6}`)).length, 1, 'the atlas uploaded once');
    assert.ok(log.includes('activeTexture TEXTURE3'), 'on unit 3');
    Object.assign(SKY, { bodies: [], stars: 0 });
    const bare = capture(), hb = makeHall3D(bare.c);
    hb.draw(view, new Map(), 1000);
    assert.deepEqual(bare.vals.filter(v => v[1]?.endsWith(':nb')).map(v => v[2]), [0], 'no sky: no body');
    assert.ok(!bare.log.includes('activeTexture TEXTURE3') && !bare.vals.some(v => v[1]?.endsWith(':bD')), 'no sky: no atlas, no body uniform');
  } finally { Object.assign(SKY, was); }
}
// the sky pass's shader: the stars and the bodies fade in over smoothstep(0, 0.14) of sine elevation (8° the horizon's
// cover), and the haze band is laid over them after (a body low down sinks into it, it never draws on top)
{
  const src = await_fs.readFileSync(new URL('./hall3d.js', import.meta.url), 'utf8'), fs0 = src.slice(src.indexOf('const VISTA_FS'), src.indexOf('const BOX_VS'));
  const vis = fs0.indexOf('float vis = smoothstep(0.0, 0.14, e);'), body = fs0.indexOf('c = mix(c, (cd.rgb * cd.a * (1.0 - night) + cn.rgb * cn.a * night) / b.a, vis * b.a)'), star = fs0.indexOf('c = mix(c, starC, vis)'), band = fs0.indexOf('mix(c, haze, 1.0 - smoothstep(0.0, 0.10, e))');
  assert.ok(vis > 0 && star > vis && body > star && band > body, `the order: visibility, stars, bodies, then the haze band (${vis} ${star} ${body} ${band})`);
  assert.ok(Math.abs(Math.asin(0.14) * 180 / Math.PI - 8) < 0.1, 'smoothstep 0.14: some 8°');
}

// ---- the relief (D21, plan 2026-12-19-vista-terrain.md): vista3d "terrain" -------------------------------------------
{
  const { RELIEF, terrainOf, slotsOf, azimuthOf, LAND_BY } = V3, sea = seaOf(HU, HV).y, ty = texelOf(HU, HV);
  const boxes = b => [...Array(b.length / 12).keys()].map(i => b.subarray(12 * i, 12 * i + 12));
  const at0 = { ...VISTA };
  const only = L => { for (const k of Object.keys(VISTA)) delete VISTA[k]; Object.assign(VISTA, L); };
  // TR1: heights from the silhouette and a profile. A near layer of one height (H rows above horizon): no box above H,
  // the ridge reaches H, the front edge of the band stays low (a slope, not a wall), and a box is its rows tall over
  // the ring's base, in the ring's row height.
  {
    const H = 24, W = 200, hz = 30, L = { horizon: hz, rows: [...Array(32).keys()].map(y => (y < hz - H ? '.' : y < hz ? '3' : '1').repeat(W)) };
    only({ near: L });
    const g = RELIEF.near, b = boxes(terrainOf(HU, HV)), P = centreOf(HU, HV);
    assert.ok(b.length > 100, `the near ring stands (${b.length} boxes)`);
    assert.ok(b.every(x => x[10] === 4 && x[9] >= 1 && x[9] <= H), 'kind 4, 1 to H rows');
    assert.ok(b.every(x => Math.abs(x[4] - (g.base * Rh + x[9] * g.row * ty))< 1e-3 && Math.abs(x[1] - P[1]) < 1e-3), 'each box on the sea, its top its rows over the base');
    assert.equal(Math.max(...b.map(x => x[9])), H, 'the ridge reaches the silhouette');
    const front = b.filter(x => { const cx = x[0] + x[3] / 2 - P[0], cz = x[2] + x[5] / 2 - P[2]; return Math.hypot(cx, cz) < (g.r[0] + 0.05 * (g.r[1] - g.r[0])) * Rh; });
    assert.ok(front.length && front.every(x => x[9] <= H / 2), `the band's front edge low: a slope, not a wall (${Math.max(...front.map(x => x[9]))} of ${H})`);
    const full = b.filter(x => x[9] === H).reduce((q, x) => q + x[3] * x[5], 0), all = b.reduce((q, x) => q + x[3] * x[5], 0);
    assert.ok(full / all < 0.25, `the ridge a line, not a plateau (${(100 * full / all).toFixed(0)} % of the ground at full height)`);
  }
  // TR2: faces from the art. A box names an art column at least its rows tall, the row at its top and the rows to the
  // horizon; the slots: a clear or smoke texel under a column's top takes the slot below it ('w' 10, 'f' 11).
  {
    const L = { horizon: 6, rows: ['..3.....', '..3.4...', '..s.4...', '..1w.f..', '..1114..', '..2222..', '11111111'] };
    only({ near: L });
    const sl = slotsOf(), c = codesOf(), v = (x, y) => sl.data[(c.at.near + y) * sl.width + x];
    assert.deepEqual([v(2, 0), v(2, 2), v(2, 3), v(3, 3), v(4, 3), v(5, 3), v(4, 0)], [3, 1, 1, 10, 1, 11, 4], 'slots: the smoke and a gap take the slot below; w 10, f 11');
    const sil = [0, 0, 6, 3, 5, 3, 0, 0];
    for (const x of boxes(terrainOf(HU, HV))) {
      assert.ok(sil[x[6]] >= x[9], `column ${x[6]} (${sil[x[6]]} rows) carries a box ${x[9]} rows tall`);
      assert.equal(x[7], c.at.near + L.horizon - x[9], 'the top row'); assert.ok(Math.abs(x[8] - RELIEF.near.row * ty) < 1e-4, 'the row height');
    }
  }
  Object.keys(VISTA).forEach(k => delete VISTA[k]); Object.assign(VISTA, at0);
  // TR8: every ring beyond the farthest eye the vista is seen from (vistaEye: INSIDE x the field's inner radius), so
  // zooming out and orbiting never take the eye into the rock
  for (const n of ['far', 'mid', 'near']) assert.ok(RELIEF[n].r[0] > INSIDE * FIELD.inner, `${n}: from ${RELIEF[n].r[0]} Rh, past ${INSIDE * FIELD.inner} Rh`);
  // TR6: the rock pillar became the crag (D23): its gates in B7 at the end
  // TL6: the landmarks' spread: n <= 3 as it always was; from 4 on none within the wedge round the default camera's
  // azimuth (yaw 0.55: a landmark there stands in front of the hall), none closer than 40° to the next
  {
    for (const n of [1, 2, 3]) for (let i = 0; i < n; i++) assert.equal(azimuthOf(i, n), LAND.start + (2 * Math.PI * i) / n, `n ${n}: unchanged`);
    const off = a => { const d = ((a - 0.55) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI); return Math.min(d, 2 * Math.PI - d); };
    for (const n of [4, 5, 6]) {
      const az = [...Array(n).keys()].map(i => azimuthOf(i, n));
      assert.ok(Math.min(...az.map(off)) >= LAND_BY.wedge - 1e-9 && LAND_BY.wedge >= Math.PI / 4, `n ${n}: ${(Math.min(...az.map(off)) * 180 / Math.PI).toFixed(0)}° at least from the camera`);
      for (let i = 1; i < n; i++) assert.ok(az[i] - az[i - 1] >= (40 * Math.PI) / 180, `n ${n}: ${i - 1} and ${i} apart`);
    }
  }
  // TL7: under "none" (Orbital's six): each at least its radius, past the farthest eye (L4), the footprints apart
  {
    setTheme('orbital');
    const L = landmarksOf(HU, HV);
    assert.equal(cityOf(), 'none'); assert.equal(L.length, 6, 'Orbital\'s six landmarks');
    L.forEach((l, i) => {
      const r = Math.hypot(l.x, l.z);
      assert.ok(r >= LAND_BY.none.r[i % 2] * Rh - 1e-6 && r - l.R > INSIDE * innerOf(HU, HV), `${l.name}: ${(r / Rh).toFixed(2)} Rh, beyond the farthest eye`);
      assert.equal(l.y, LAND_BY.none.lift * Rh, 'from the floor level up (Antigravity P8; it stood on the sea)');
      const m = L[(i + 1) % 6];
      if (i < 5) assert.ok(Math.hypot(l.x - m.x, l.z - m.z) > l.R + m.R, `${l.name} and ${m.name}: footprints apart`);
    });
    setTheme('tier2');
  }
  // TR3-TR5 on the proof world (Arcane Tower, the hall's real size): the instance budget, the ridges not concentric
  // walls, the landmarks on their plateaus
  {
    setTheme('tower');
    const U0 = 2 * hall.w, V0 = 2 * (hall.h - WALL), R0 = Math.hypot(U0, V0) / 2, P = centreOf(U0, V0);
    assert.equal(cityOf(), 'terrain');
    const lands = landmarksOf(U0, V0), rel = boxes(terrainOf(U0, V0, lands)), land = landBoxesOf(U0, V0, lands).length / 12;
    setTheme('tier2');
    const pilot = boxesOf(U0, V0, clearOf(fieldOf(U0, V0), landmarksOf(U0, V0), U0, V0)).length / 12 + landBoxesOf(U0, V0).length / 12;
    setTheme('tower');
    assert.ok(rel.length + land <= pilot, `TR3: ${rel.length} relief + ${land} landmark boxes within the pilot's ${pilot}`);
    // TR4: in each of 24 sectors, the radius of the mid ring's highest box: the ridge line wanders
    const g = RELIEF.mid, rs = [];
    for (let k = 0; k < 24; k++) {
      let best = null;
      for (const x of rel) {
        const cx = x[0] + x[3] / 2 - P[0], cz = x[2] + x[5] / 2 - P[2], r = Math.hypot(cx, cz) / R0, a = (Math.atan2(cx, cz) + 2 * Math.PI) % (2 * Math.PI);
        if (r < g.r[0] || r > g.r[1] || x[3] > 1.5 * g.cell * R0 || Math.floor(a / (2 * Math.PI / 24)) !== k) continue;
        if (!best || x[4] > best.h) best = { h: x[4], r };
      }
      if (best) rs.push(best.r);
    }
    assert.ok(rs.length >= 20 && Math.max(...rs) - Math.min(...rs) >= 0.2 * (g.r[1] - g.r[0]), `TR4: the mid ridge from ${Math.min(...rs).toFixed(2)} to ${Math.max(...rs).toFixed(2)} Rh`);
    // TR9 (worker S, Synth's sun): the first landmark (behind the hall from the default camera) closer, at
    // LAND_BY.terrain.first Rh or just past the farthest eye by its footprint; the others on the mid ring
    {
      const l = lands[0], r = Math.hypot(l.x, l.z) / R0;
      assert.ok(Math.abs(r - Math.max(LAND_BY.terrain.first, INSIDE * FIELD.inner + l.R / R0 + 0.1)) < 1e-6, `${l.name}: the first at ${r.toFixed(2)} Rh`);
      assert.ok(LAND_BY.terrain.first < LAND_BY.terrain.r[0] && LAND_BY.terrain.first >= 2.5, 'closer than the others');
      for (const q of lands.slice(1)) assert.ok(Math.hypot(q.x, q.z) / R0 >= LAND_BY.terrain.r[0] - 1e-6, `${q.name}: on the mid ring`);
    }
    // TR5: no relief box over a landmark's footprint above its base; each stands on ground at its base
    for (const l of lands) {
      assert.ok(l.y > 0 && l.y <= LAND_BY.terrain.lift * R0 + 1e-6, `${l.name}: lifted ${(l.y / R0).toFixed(2)} Rh`);
      let under = false;
      for (const x of rel) {
        const x0 = x[0] - P[0], z0 = x[2] - P[2], nx = Math.max(x0, Math.min(l.x, x0 + x[3])), nz = Math.max(z0, Math.min(l.z, z0 + x[5]));
        if (Math.hypot(nx - l.x, nz - l.z) > l.R) continue;
        assert.ok(x[4] <= l.y + 1e-3, `TR5: a relief box ${((x[4] - l.y) / R0).toFixed(2)} Rh into ${l.name}`);
        if (nx === l.x && nz === l.z && Math.abs(x[4] - l.y) < 1e-3) under = true;
      }
      assert.ok(under, `TR5: ${l.name} stands on its plateau`);
    }
    const lb = boxes(landBoxesOf(U0, V0, lands));
    assert.ok(lb.every(x => x[1] >= P[1] + lands[x[11] - 2000].y - 1e-3), 'TR5: every landmark box over its plateau');
    setTheme('tier2');
  }
  // TR7: hall3d.js under "terrain": the relief and the landmarks in one draw, the base in the second, the sea kept;
  // a switch from towers to terrain at the same hall swaps the bastion for the crag (the defaults by mode, D23)
  {
    const U0 = 2 * hall.w, V0 = 2 * (hall.h - WALL), sum = a => `[Float32Array ${a.length} ${Array.prototype.reduce.call(a, (q, x) => q + x, 0).toFixed(3)}]`;
    const log = [], c = canvas3d(log), h = makeHall3D(c), view = { hall, level: { beams: true, dark: 0.18 }, desks: [], blocks: [], consoles: [] };
    h.draw(view, new Map(), 1000);
    T.vista3d = 'terrain';
    const from = log.length;
    h.draw(view, new Map(), 1001);
    const part = vistaOf(log.slice(from)).part, inst = part.filter(l => l.startsWith('drawArraysInstanced'));
    const L0 = landmarksOf(U0, V0), rel = terrainOf(U0, V0, L0), ld = landBoxesOf(U0, V0, L0), all = new Float32Array(rel.length + ld.length);
    all.set(rel); all.set(ld, rel.length);
    const pil = baseOf(U0, V0);
    assert.equal(V3.plinthOf(), 'crag', 'terrain: a crag by default');
    assert.deepEqual(inst, [`drawArraysInstanced TRIANGLES 0 36 ${all.length / 12}`, `drawArraysInstanced TRIANGLES 0 36 ${pil.length / 12}`], 'the relief with the landmarks, then the crag');
    assert.ok(log.slice(from).some(l => l.startsWith('bufferData') && l.includes(sum(all))), 'the relief and the landmarks\' buffer');
    assert.ok(log.slice(from).some(l => l.startsWith('bufferData') && l.includes(sum(pil))), 'the crag rebuilt at the same hall size');
    assert.equal(part.filter(l => l.startsWith('drawArrays ')).length, 4, 'the sky, the sea and two sheets');
    assert.ok(part.some(l => /^uniform1i \S+:space 0$/.test(l)), 'the sea, not space');
    const fs = log.find(l => l.startsWith('shaderSource') && l.includes('uniform sampler2D codes'));
    assert.ok(fs.includes('if (kind == 4)') && fs.includes('kind == 6'), 'kind 4 the relief (and the crag), kind 6 the base parts');
    delete T.vista3d;
  }
  // TN: under "none" the void: space below level (the sky's bottom colour, stars on the whole sphere), no sea
  {
    T.vista3d = 'none';
    const part = vistaOf(frame(makeHall3D, 1)).part;
    delete T.vista3d;
    assert.ok(part.some(l => /^uniform1i \S+:space 1$/.test(l)), 'space on');
    const fs = frame(makeHall3D, 1).find(l => l.startsWith('shaderSource') && l.includes('uniform int space'));
    assert.ok(/if \(space == 1\) \{[^}]*if \(e < 0\.0\) \{ c = sky1; if \(stars > 0\.0 && h3\(ivec3\(floor\(d \* starK\)\)\) < stars\) c = starC; \}/.test(fs), 'below level: the sky\'s bottom colour and the stars');
  }
}

// ---- the hall's base (D23, plan 2026-12-19-vista-r3-base.md) ---------------------------------------------------------
{
  const { PLINTHS, CROWNS, DRESS, BASE, CRAG, RELIEF, plinthOf, crownsOf, crownOf, glowAt, GLOW } = V3;
  const { MAPS } = await import('./sprites.js');
  const sea = seaOf(HU, HV).y, ty = texelOf(HU, HV), eps = 1e-3;
  const boxes = a => [...Array(a.length / 12).keys()].map(i => [...a.subarray(12 * i, 12 * i + 12)]);
  const top = b => b[1] + b[4], reach = b => Math.max(...[b[0], b[0] + b[3]].flatMap(x => [b[2], b[2] + b[5]].map(z => Math.hypot(x - HU / 2, z - HV / 2))));
  const inside = b => b[0] < HU - eps && b[0] + b[3] > eps && b[2] < HV - eps && b[2] + b[5] > eps; // meets the floor's footprint
  // B1: the theme's choice: each shipped world as its theme.json names it; Ordo Administratum (no theme.json) a bastion
  // with pinnacles; a theme naming none follows vista3d (towers a bastion, terrain a crag, none a station)
  setTheme('tier2');
  assert.deepEqual([plinthOf(), crownsOf()], ['bastion', ['pinnacles']], 'Ordo Administratum: the defaults');
  for (const [m, p, c] of [['terrain', 'crag', []], ['none', 'station', ['thrusters']]]) { T.vista3d = m; assert.deepEqual([plinthOf(), crownsOf()], [p, c], `${m}: ${p}`); delete T.vista3d; }
  const fs = await import('node:fs');
  const ids = JSON.parse(fs.readFileSync(new URL('./art/themes.json', import.meta.url), 'utf8'));
  let worlds = 0;
  for (const id of ids) {
    let j; try { j = JSON.parse(fs.readFileSync(new URL(`./art/${id}/theme.json`, import.meta.url), 'utf8')); } catch { continue; }
    if (j.plinth === undefined) continue;
    setTheme(id);
    assert.deepEqual([plinthOf(), crownsOf()], [j.plinth, [j.crown].flat()], `${id}: its own base and crown`);
    worlds++;
  }
  setTheme('tier2');
  assert.ok(worlds >= 12, `the shipped worlds read (${worlds})`);
  // B2: every archetype with every crown and dressing: under the floor, down no further than the sea, within BASE.reach
  // Rh of the hall's centre (a neighbour may stand from 1.5 Rh), every box solid; deterministic
  assert.ok(BASE.reach <= 1.45);
  const all = [...new Set([...CROWNS, ...DRESS])];
  for (const p of PLINTHS) {
    const b = boxes(baseOf(HU, HV, { plinth: p, crowns: all }));
    assert.ok(b.length > 20, `${p}: ${b.length} boxes`);
    for (const x of b) {
      assert.ok(top(x) <= eps, `${p}: a box above the floor (${top(x)})`);
      assert.ok(x[1] >= sea - eps, `${p}: under the sea`);
      assert.ok(reach(x) <= BASE.reach * Rh + eps, `${p}: ${(reach(x) / Rh).toFixed(2)} Rh out`);
      assert.ok(x[3] > 0 && x[4] > 0 && x[5] > 0, `${p}: a flat box`);
      assert.ok([0, 4, 6].includes(x[10]), `${p}: kind ${x[10]}`);
    }
    assert.deepEqual(baseOf(HU, HV, { plinth: p, crowns: all }), baseOf(HU, HV, { plinth: p, crowns: all }), `${p}: deterministic`);
  }
  // B3: every crown outside the floor's footprint and no higher than the floor, on every archetype; every name drawn
  for (const p of PLINTHS) for (const c of CROWNS) {
    const b = boxes(crownOf(c, HU, HV, p));
    assert.ok(b.length > 0, `${c} on ${p}: drawn`);
    for (const x of b) { assert.ok(!inside(x), `${c} on ${p}: inside the floor's footprint`); assert.ok(top(x) <= eps, `${c} on ${p}: above the floor`); }
  }
  for (const d of DRESS) assert.ok(crownOf(d, HU, HV, 'bastion').length > 0, `${d}: drawn`);
  // B4: the bastion: a cornice wider than the hall right under the floor, stepping out as it rises; lancets at the
  // scale of the hall's own windows (MAPS.WINDOW, read live), on all four faces; the flying buttresses' piers rising
  // into the top 0.35 Rh (they read at the default camera), each with a flyer reaching back to the band
  {
    const b = boxes(baseOf(HU, HV, { plinth: 'bastion', crowns: [] })), win = { w: MAPS.WINDOW[0].length, h: MAPS.WINDOW.length };
    const courses = b.filter(x => x[10] === 6 && x[3] > HU && x[5] > HV && top(x) > -60).sort((p, q) => top(q) - top(p));
    assert.ok(courses.length >= 3 && Math.abs(top(courses[0]) + 1) < eps, 'the cornice just under the floor');
    for (let i = 1; i < courses.length; i++) assert.ok(courses[i][3] < courses[i - 1][3], 'corbelled: each course narrower than the one above');
    const lancets = b.filter(x => x[10] === 6 && x[6] === 5), bodies = lancets.filter(x => x[4] >= BASE.lancet.h - eps);
    assert.ok(bodies.length >= 20, `${bodies.length} lancets`);
    for (const x of bodies) { assert.ok(Math.max(x[3], x[5]) >= 0.6 * win.w, `a lancet ${Math.max(x[3], x[5])} px wide: the hall window is ${win.w}`); assert.ok(x[4] >= 2 * win.h, `a lancet ${x[4]} px tall`); }
    assert.equal(new Set(bodies.map(x => (x[3] < x[5] ? (x[0] < HU / 2 ? 'W' : 'E') : x[2] < HV / 2 ? 'N' : 'S'))).size, 4, 'on all four faces');
    const piers = b.filter(x => x[11] === 1301);
    assert.ok(piers.length >= 6, `${piers.length} piers`);
    for (const x of piers) { assert.ok(top(x) >= -0.35 * Rh, `a pier topping at ${(top(x) / Rh).toFixed(2)} Rh`); assert.ok(!inside(x), 'a pier outside the floor'); }
    const flyers = b.filter(x => x[11] === 1302);
    assert.equal(flyers.length, 4 * piers.length, 'a flyer of four steps per pier');
    assert.ok(flyers.some(x => !inside(x)) && flyers.some(x => inside(x)), 'the flyers span from the piers to the band');
    const ribbed = boxes(baseOf(HU, HV, { plinth: 'bastion', crowns: ['ribs'] }));
    assert.equal(ribbed.filter(x => x[10] === 6 && x[6] === 5).length, 0, 'ribs: no lancet (Xenos)');
    assert.ok(ribbed.filter(x => x[10] === 6 && x[6] === 1 && x[4] > 100 && Math.min(x[3], x[5]) <= 6).length >= 20, 'ribs: ribbed faces');
  }
  // B5: P2, the base is made of the world: the bastion's and the deck's mass are the world's tallest towers (kind 0, their
  // real facades: rects on the codes' rows of their layers), the crag's rock the relief's slots (kind 4)
  {
    const pool = poolOf(), c = codesOf();
    for (const p of ['bastion', 'deck']) {
      const t = boxes(baseOf(HU, HV, { plinth: p, crowns: [] })).filter(x => x[10] === 0);
      assert.ok(new Set(t.map(x => x[11])).size >= (p === 'bastion' ? 4 : 5), `${p}: its towers`);
      for (const x of t) {
        const tw = pool[pool.length - 1 - (x[11] - 1100)];
        assert.ok(tw.tiers.some(r => r.x0 === x[6] && c.at[tw.layer] + r.y0 === x[7] && r.x1 - r.x0 === x[8] && r.y1 - r.y0 === x[9]), `${p}: a tier of the tallest tower ${x[11] - 1100}`);
      }
      assert.ok(Math.min(...t.map(x => x[1])) <= sea + eps, `${p}: down to the sea`);
    }
  }
  // B6: the deck: vertical lit trim strips on its piers, at least two per corner
  {
    const strips = boxes(baseOf(HU, HV, { plinth: 'deck', crowns: [] })).filter(x => x[10] === 6 && x[6] === 6);
    assert.ok(strips.length >= 8 && strips.every(x => x[4] >= 10 * Math.max(x[3], x[5])), `${strips.length} vertical strips`);
  }
  // B7: the crag (Arcane Tower's art): kind 4 at the relief's scale (cells RELIEF.near's, levels CRAG.rows rows of it),
  // under the whole floor at its top, narrower toward the foot, down to the sea
  {
    setTheme('tower');
    const b = boxes(baseOf(HU, HV, { plinth: 'crag', crowns: [] })), cell = RELIEF.near.cell * Rh, row = RELIEF.near.row * ty;
    assert.ok(b.length > 50 && b.every(x => x[10] === 4), 'kind 4: the relief\'s slots');
    assert.ok(b.every(x => Math.abs(x[5] - cell) < eps && Math.abs(x[3] / cell - Math.round(x[3] / cell)) < 1e-3 && Math.abs(x[8] - row) < eps), 'on the relief\'s cells and rows');
    const levels = new Map();
    for (const x of b) { const k = Math.round(top(x)); levels.set(k, (levels.get(k) ?? 0) + x[3] * x[5]); }
    const tops = [...levels.keys()].sort((p, q) => q - p), area = tops.map(k => levels.get(k));
    assert.equal(tops[0], -1, 'its top just under the floor');
    for (let i = 1; i < area.length; i++) assert.ok(area[i] <= area[i - 1] + eps, `level ${i} no wider than the one above`);
    assert.ok(area.at(-1) < 0.5 * area[0], 'tapered toward the foot');
    for (let u = 2; u < HU; u += 23) for (let v = 2; v < HV; v += 23) assert.ok(b.some(x => Math.abs(top(x) + 1) < eps && u >= x[0] && u <= x[0] + x[3] && v >= x[2] && v <= x[2] + x[5]), `the floor's (${u}, ${v}) over rock`);
    assert.ok(Math.min(...b.map(x => x[1])) <= sea + eps, 'down to the sea');
    setTheme('tier2');
    const bare = boxes(baseOf(HU, HV, { plinth: 'crag', crowns: [], pool: [] }));
    assert.ok(bare.length > 50, 'the crag under towers mode too (whatever the merge order)');
  }
  // B8: the station: 30 to 60 boxes with its thrusters, a red (port, west) and a green (starboard, east) nav light,
  // two truss arms with solar panels, a docking arm toward the nearest landmark
  {
    setTheme('orbital');
    const L = landmarksOf(HU, HV), b = boxes(baseOf(HU, HV, { lands: L }));
    assert.ok(b.length >= 30 && b.length <= 60, `${b.length} boxes`);
    const nav = b.filter(x => x[10] === 6 && x[6] === 8);
    assert.ok(nav.some(x => x[7] > x[8] && x[0] + x[3] <= eps) && nav.some(x => x[8] > x[7] && x[0] >= HU - eps), 'red to the west, green to the east');
    assert.ok(b.filter(x => x[10] === 6 && x[6] === 9).length >= 4, 'solar panels');
    const near = L.reduce((p, l) => (Math.hypot(l.x, l.z) < Math.hypot(p.x, p.z) ? l : p)), dir = Math.abs(near.x) > Math.abs(near.z) ? [Math.sign(near.x), 0] : [0, Math.sign(near.z)];
    const far = b.reduce((p, x) => { const d = dir[0] * (x[0] + x[3] / 2 - HU / 2) + dir[1] * (x[2] + x[5] / 2 - HV / 2); return d > p ? d : p; }, -Infinity);
    assert.ok(far > (dir[0] ? HU / 2 : HV / 2) + 0.2 * Rh, 'the docking arm reaches toward the nearest station');
    setTheme('tier2');
  }
  // B9: restraint: the base's fixed colours (nav and aviation lights) dimmer and less saturated than the petition and
  // status badges (base.css --pink, --alarm, --red, read live)
  {
    const css = fs.readFileSync(new URL('./css/base.css', import.meta.url), 'utf8');
    const hex = n => rgb(css.match(new RegExp(`--${n}:\\s*(#[0-9a-f]{6})`, 'i'))[1]).map(v => v / 255);
    const lum = c => { const [r, g, b] = c.map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const sat = c => { const mx = Math.max(...c), mn = Math.min(...c), l = (mx + mn) / 2; return mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1)); };
    const badges = ['pink', 'alarm', 'red'].map(hex);
    const fixed = [...new Set([...PLINTHS.flatMap(p => boxes(baseOf(HU, HV, { plinth: p, crowns: all })))].filter(x => x[10] === 6 && x[6] === 8).map(x => x.slice(7, 10).join()))].map(k => k.split(',').map(Number));
    assert.ok(fixed.length >= 3, 'the nav and aviation colours found');
    for (const c of fixed) for (const g of badges) { assert.ok(lum(c) < lum(g), `${c} dimmer than a badge ${g}`); assert.ok(sat(c) < sat(g), `${c} less saturated than a badge ${g}`); }
  }
  // B10: the hall's glow: on the base and the near sheet, stronger at night, never all lit
  assert.ok(glowAt(1).base > glowAt(0).base && glowAt(1).sheet > glowAt(0).sheet, 'stronger at night');
  assert.ok(Math.max(...GLOW.base, ...GLOW.sheet) <= 0.3 && Math.min(...GLOW.base, ...GLOW.sheet) > 0, 'a glow, never a spotlight');
}

// ---- the base in hall3d.js's draw ----
{
  const U0 = 2 * hall.w, V0 = 2 * (hall.h - WALL), sum = a => `[Float32Array ${a.length} ${Array.prototype.reduce.call(a, (q, x) => q + x, 0).toFixed(3)}]`;
  const view = dark => ({ hall, level: { beams: true, dark }, desks: [], blocks: [], consoles: [] });
  // D1: the base's buffer rebuilt on a theme switch at the same mode (Ordo Administratum's bastion to Neon Grid's deck)
  settings.backdrop = 'vista';
  setTheme('tier2');
  const log = [], c = canvas3d(log), h = makeHall3D(c);
  h.draw(view(0.18), new Map(), 1);
  const bastion = baseOf(U0, V0);
  assert.ok(log.some(l => l.startsWith('bufferData') && l.includes(sum(bastion))), 'the bastion\'s buffer');
  setTheme('cyber');
  const from = log.length;
  h.draw(view(0.18), new Map(), 2);
  const deck = baseOf(U0, V0), inst = vistaOf(log.slice(from)).part.filter(l => l.startsWith('drawArraysInstanced'));
  assert.equal(V3.plinthOf(), 'deck');
  assert.ok(log.slice(from).some(l => l.startsWith('bufferData') && l.includes(sum(deck))), 'the deck\'s buffer after the switch');
  assert.equal(inst.at(-1), `drawArraysInstanced TRIANGLES 0 36 ${deck.length / 12}`, 'the deck drawn');
  { // the same art and mode, another plinth (a fixture on the theme): the base's buffer again (the key holds the plinth)
    const { THEMES } = await import('./theme.js');
    THEMES.cyber.plinth = 'station';
    const f2 = log.length;
    h.draw(view(0.18), new Map(), 2.5);
    const st2 = baseOf(U0, V0);
    delete THEMES.cyber.plinth;
    assert.ok(log.slice(f2).some(l => l.startsWith('bufferData') && l.includes(sum(st2))), 'a plinth change alone rebuilds the base');
    h.draw(view(0.18), new Map(), 2.6);
  }
  // D2: the base drawn with base 1, its facade texel BASE.facade x the field's, its glow stronger at night; the towers
  // with base 0; the near sheet's glow set, the far one's 0
  const glowOf = lines => lines.filter(l => /^uniform1f \S+:glow /.test(l)).map(l => +l.split(' ').at(-1));
  const part0 = vistaOf(log.slice(from)).part;
  const base1 = part0.findIndex(l => /^uniform1i \S+:base 1$/.test(l)), b0 = part0.findIndex(l => /^uniform1i \S+:base 0$/.test(l));
  assert.ok(b0 >= 0 && base1 > b0 && base1 < part0.lastIndexOf(inst.at(-1)), 'base 0 for the towers, 1 for the base');
  assert.ok(part0.slice(base1).some(l => l === `uniform1f ${part0.slice(base1).find(q => /:texel /.test(q)).split(' ')[1]} ${V3.BASE.facade * texelOf(U0, V0)}`), 'the base\'s facade texel');
  const f1 = log.length;
  h.draw(view(0.78), new Map(), 3);
  const day = glowOf(part0), night = glowOf(vistaOf(log.slice(f1)).part);
  assert.equal(day.length, 3, 'the base and two sheets');
  assert.ok(night[0] > day[0] && night.at(-1) > day.at(-1), 'stronger at night');
  assert.equal(day[1], 0, 'the far sheet no glow'); assert.ok(day[2] > 0, 'the near sheet glows');
  // D3: the shader: kind 6's codes; the extra slots 5 to 7 in kind 4 and in the landmarks; the glow only on the base and
  // its unlit parts; the sea grid in the sea pass only where asked, from slot 5
  const fsB = log.find(l => l.startsWith('shaderSource') && l.includes('uniform sampler2D codes')), fsV = log.find(l => l.startsWith('shaderSource') && l.includes('uniform int space'));
  assert.ok(fsB.includes('sl == 5 ? s5 : sl == 6 ? s6 : sl == 7 ? s7 : s1'), 'kind 4: slots 5 to 7');
  assert.ok(fsB.includes('else if (code == 7) c = s5; else if (code == 8) c = s6; else if (code == 9) c = s7;'), 'the landmarks: slots 5 to 7');
  assert.ok(/if \(base == 1 && lift == 1\.0\) c = mix\(c, lit, glow/.test(fsB), 'the glow on the base\'s unlit parts');
  assert.ok(fsB.includes('if (base == 0) f *= mix(nearFog.x'), 'the near-ring fog cut not on the base');
  assert.ok(/if \(grid == 1 && r > gridK\.z\)/.test(fsV), 'the grid past the base');
  assert.ok(!part0.some(l => /:grid 1$/.test(l)), 'no grid where the theme does not ask');
  setTheme('tier2');
}
// D4: slots 5 to 7 (inksAt): the theme's own when it has them, slot 1 without; the sea grid where seaGrid is set, in slot 5
{
  setTheme('tier2');
  let k = inksAt(0);
  for (const s of ['s5', 's6', 's7']) assert.deepEqual(k[s], k.s1, `${s}: slot 1 without the slot`);
  const D = T.ink.vistaDay, N = T.ink.vistaNight;
  T.ink.vistaDay = { ...D, 5: '#405060' }; T.ink.vistaNight = { ...N, 5: '#102030' };
  k = inksAt(0);
  assert.deepEqual(k.s5.map(v => Math.round(v * 255)), [0x40, 0x50, 0x60], 'slot 5 its own by day');
  assert.deepEqual(inksAt(1).s5.map(v => Math.round(v * 255)), [0x10, 0x20, 0x30], 'and by night');
  assert.deepEqual(k.s6, k.s1, 'slot 6 still slot 1');
  const { THEMES } = await import('./theme.js');
  THEMES.tier2.seaGrid = true;
  const log = [];
  const hh = makeHall3D(canvas3d(log)); hh.draw({ hall, level: { beams: true, dark: 0.18 }, desks: [], blocks: [], consoles: [] }, new Map(), 1);
  delete THEMES.tier2.seaGrid; T.ink.vistaDay = D; T.ink.vistaNight = N;
  const part = vistaOf(log).part, gi = part.findIndex(l => /:grid 1$/.test(l)), sea = part.findIndex((l, i) => i > gi && l.startsWith('drawArrays '));
  assert.ok(gi >= 0 && sea > gi, 'seaGrid: the grid on before the sea');
  const gc = part.find(l => /^uniform3fv \S+:gridC /.test(l));
  assert.ok(gc?.includes(`[Float32Array 3 ${(0x40 / 255 + 0x50 / 255 + 0x60 / 255).toFixed(3)}]`), 'in slot 5');
  const gk = part.find(l => /^uniform3f \S+:gridK /.test(l)).split(' ').slice(2).map(Number), H0 = hallOf(0), Rh0 = Math.hypot(2 * H0.w, 2 * (H0.h - WALL)) / 2;
  assert.ok(Math.abs(gk[0] - 0.25 * Rh0) < 1e-6 && Math.abs(gk[1] - Rh0 / 32) < 1e-6 && Math.abs(gk[2] - 0.7 * Rh0) < 1e-6, 'every 0.25 Rh, a texel wide, from 0.7 Rh');
}

// B11 (Fable B10, the forge's floating plate): a lit face ('f', a lit window) takes half the distance fog only (D13), the
// smog by height whole, as its body: under the smog a lit face drowned with its building, not floating on its own
{
  const fsB = frame(makeHall3D, 1).find(l => l.startsWith('shaderSource') && l.includes('uniform sampler2D codes'));
  assert.ok(/float fh = 1\.0 - smoothstep\(fogY\.y, fogY\.x, wp\.y\), fd = 1\.0 - exp\(-length\(vp - eyeV\) \/ fogD\);/.test(fsB), 'the two fogs apart');
  assert.ok(/float f = max\(fh, fd \* lift\);/.test(fsB), 'lift on the distance fog only');
  assert.ok(/o = vec4\(mix\(c, haze, f\), 1\.0\);/.test(fsB), 'no second lift on the whole');
}
// B12 (Antigravity P8, Orbital shot 3): under none, and under terrain (its first landmark closer), no landmark shows under the hall's floor, at the first view and at
// the low pitch: each landmark box's corners projected by the real draw's camera (its last mvp, the hall's: at the
// first view the vista's eye is the camera's), none below the floor's projected outline within its width
{
  for (const world of ['orbital', 'tower']) {
  setTheme(world);
  settings.backdrop = 'vista';
  for (const H0 of [hallOf(0), { ...hallOf(0), w: 700, h: 600 }]) {
  const U0 = 2 * H0.w, V0 = 2 * (H0.h - WALL), lb = landBoxesOf(U0, V0);
  assert.ok(lb.length > 0, 'Orbital has landmarks');
  for (const pitch of [0.75, 0.6, 0.2]) { // 0.6: the default from round three (D22, worker L)
    globalThis.location.search = `?yaw3d=0.55&pitch3d=${pitch}`;
    localStorage.removeItem('adm.cam3d');
    const { vals, c } = capture();
    makeHall3D(c).draw({ hall: H0, level: { beams: true, dark: 0.18 }, desks: [], blocks: [], consoles: [] }, new Map(), 1000);
    const M = vals.filter(v => v[0] === 'uniformMatrix4fv').at(-1)[3];
    const ndc = ([x, y, z]) => { const cl = [0, 1, 3].map(r => M[r] * x + M[4 + r] * y + M[8 + r] * z + M[12 + r]); return cl[2] > 0 ? [cl[0] / cl[2], cl[1] / cl[2]] : null; };
    const fl = [[0, 0, 0], [U0, 0, 0], [U0, 0, V0], [0, 0, V0]].map(ndc), xs = fl.map(p => p[0]);
    const lower = x => Math.min(...fl.map((p, k) => [p, fl[(k + 1) % 4]]).filter(([p, q]) => (x - p[0]) * (x - q[0]) <= 0 && p[0] !== q[0]).map(([p, q]) => p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0])));
    let under = 0;
    for (let k = 0; k < lb.length; k += 12) for (const dx of [0, 1]) for (const dy of [0, 1]) for (const dz of [0, 1]) {
      const q = ndc([lb[k] + dx * lb[k + 3], lb[k + 1] + dy * lb[k + 4], lb[k + 2] + dz * lb[k + 5]]);
      if (q && Math.abs(q[0]) <= 1 && Math.abs(q[1]) <= 1 && q[0] > Math.min(...xs) && q[0] < Math.max(...xs) && q[1] < lower(q[0])) under++;
    }
    assert.equal(under, 0, `${world}, hall ${U0}x${V0}, pitch ${pitch}: ${under} landmark corners under the floor`);
  }
  }
  }
  globalThis.location.search = '';
  localStorage.removeItem('adm.cam3d');
  setTheme('tier2');
}
// B13 (worker T: a body of one hour, its other half clear in the atlas): the sky shader weighs a body by its texel's
// alpha mixed by night, so a clear night texel draws nothing at night and the whole body by day, fading through dusk.
// The blend is read from the real shader's source and evaluated on one channel (rgb as r).
{
  const fsV = frame(makeHall3D, 1).find(l => l.startsWith('shaderSource') && l.includes('uniform int space'));
  const m = fsV.match(/vec4 b = mix\(cd, cn, night\);(?: *\/\/[^\n]*)?\s*if \(b\.a > ([\d.]+)\) c = mix\(c, ([^;]+), ([^;]+)\);/);
  assert.ok(m, 'the blend weighs the mixed alpha');
  const js = x => x.replace(/\.rgb/g, '.r').replace(/(\d)\.0\b/g, '$1');
  const blend = (c, cd, cn, night, vis = 1) => {
    const b = { a: cd.a + (cn.a - cd.a) * night };
    if (!(b.a > +m[1])) return c;
    const X = Function('cd', 'cn', 'night', 'b', `return ${js(m[2])};`)(cd, cn, night, b), w = Function('vis', 'b', `return ${js(m[3])};`)(vis, b);
    return c + (X - c) * w;
  };
  const sun = { r: 0.8, a: 1 }, none = { r: 0, a: 0 }, moon = { r: 0.3, a: 1 };
  assert.ok(Math.abs(blend(0.1, sun, none, 0) - 0.8) < 1e-9, 'a day-only body whole by day');
  assert.ok(Math.abs(blend(0.1, sun, none, 1) - 0.1) < 1e-9, 'and nothing at night (no black disc)');
  const dusk = blend(0.1, sun, none, 0.5);
  assert.ok(dusk > 0.1 && dusk < 0.8 && Math.abs(dusk - (0.1 + (0.8 - 0.1) * 0.5)) < 1e-9, 'faded through dusk, its own colour');
  assert.ok(Math.abs(blend(0.1, sun, moon, 0.5) - 0.55) < 1e-9 && Math.abs(blend(0.1, sun, moon, 1) - 0.3) < 1e-9, 'a body of both hours: its day and night colours mixed, whole');
  assert.ok(Math.abs(blend(0.1, none, moon, 0) - 0.1) < 1e-9, 'a night-only body: nothing by day');
}
console.log('vista3d: ok');
