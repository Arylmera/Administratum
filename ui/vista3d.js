// The vista in the 3D view (spec 2026-12-19-vista-design.md "Phase 2" D12-D14, D17; plan 2026-12-19-vista-3d-towers.md):
// its pure part, no GL. hall3d.js makeBackdrop3D draws it. Everything is in art px (the 3D world's unit). Rh: the hall's
// half diagonal. A field of voxel towers in fog stands round the hall on a smog sea, FIELD.sea Rh under the floor; the
// towers are extruded from the layer art (towersOf), placed by fieldOf, cut into boxes by boxesOf (one instanced draw).
// The hall stands on its own spire (spireOf). The vista is seen from an attenuated eye (vistaEye): the same picture as
// the vista scaled about its centre, so zooming out never takes the camera into the field.
import { VISTA, VISTA39, SKY } from './sprites.js';
import { hull, meshOf } from './vox3d.js';
import { T, rgb } from './theme.js';
import { layerImage, LIT_SHARE, SKY_DEG, STAR_CELL, bodyImage } from './vista.js';
import { SKY_HAZE } from './artcheck.js';
import { rnd } from './liveliness.js';

// The field, in Rh: its sea under the floor, the annulus the towers stand in, the grid cell and how full it is, the
// radius past which great spires stand and their share, height and needle; the fog (D13): by height between fogY, by
// distance over fogD, times nearFog[0] on the inner ring (to nearFog[1] Rh, back to whole by nearFog[2]) so the near
// towers' facades read while the far ones dissolve; the smog sheets' heights. texel: the height of a layer's row on a facade (so the art's own
// heights, 16 to 97 rows, stand 0.5 to 3 Rh: the towers scale with the hall); width: the span of a tower's widest tier
// (Fable's proportions: a column is a row wide, widened or narrowed per tower to land in it). MAXW: the widest tower
// kept (texels): a wider one is a bridge or a gantry row, not a tower.
export const FIELD = { sea: 2.2, inner: 2.2, outer: 14, cell: 0.8, fill: 0.75, greatR: 4.5, great: 0.14, greatH: [2.4, 3.7], needle: 0.25,
  fogY: [-0.9, -2.0], fogD: 9, sheets: [-1.5, -1.0], texel: 1 / 32, width: [0.16, 0.5],
  nearFog: [0.35, 3, 6] };
export const SEA = { drop: FIELD.sea, r: 40 };
export const MAXW = 64;
// A layer row's height on a facade, art px.
export const texelOf = (HU, HV) => FIELD.texel * half(HU, HV);
// INSIDE: how far out (of the field's inner radius) the camera sees the vista as it is. The first view stands at most
// 2.36 Rh out (a square window); normal towers stay under the floor's height and great spires start at 4.5 Rh, so the
// camera never meets one this far in.
export const INSIDE = 1.1;
const LAYERS = ['far', 'mid', 'near'];

const half = (HU, HV) => Math.hypot(HU, HV) / 2;
// The vista's centre in world art px: under the hall's middle, on the sea.
export const centreOf = (HU, HV) => [HU / 2, -SEA.drop * half(HU, HV), HV / 2];

// The sea: y in world art px, its radius, and the abyss under the hall (its darkening toward deep fades out between
// these two radii).
export function seaOf(HU, HV) {
  const Rh = half(HU, HV);
  return { y: -SEA.drop * Rh, R: SEA.r * Rh, abyss: [0.6 * Rh, 3.2 * Rh] };
}

// What the 3D view takes for clear: '.' and the smoke 's' (a plume is never a tower, a tier or a texel).
const CLEAR = new Set(['.', 's']);
// A layer's towers: the columns clear in every row above `horizon` split it; in a tower each run of rows with one
// opaque extent (first to last opaque texel of the row) is a square tier. Rows below horizon are the smog: not drawn.
// A tower: { x0, x1 (its columns, x1 past the last), tiers top to bottom: { y0, y1, x0, x1 } (rows and extent, ends
// excluded) }. A row with gaps is taken by its extent: one solid tier.
const towerCache = new WeakMap();
export function towersOf(L) {
  if (towerCache.has(L)) return towerCache.get(L);
  const { rows, horizon } = L, W = rows[0].length, top = Math.min(horizon, rows.length);
  const used = c => { for (let y = 0; y < top; y++) if (!CLEAR.has(rows[y][c])) return true; return false; };
  const out = [];
  for (let c = 0; c < W;) {
    if (!used(c)) { c++; continue; }
    let e = c; while (e < W && used(e)) e++;
    const tiers = [];
    for (let y = 0; y < top; y++) {
      let a = -1, b = -1;
      for (let x = c; x < e; x++) if (!CLEAR.has(rows[y][x])) { if (a < 0) a = x; b = x + 1; }
      if (a < 0) { if (tiers.length) tiers.at(-1).gap = true; continue; } // a clear row inside a tower: the tier above ends
      const t = tiers.at(-1);
      if (t && !t.gap && t.x0 === a && t.x1 === b && t.y1 === y) t.y1 = y + 1;
      else tiers.push({ y0: y, y1: y + 1, x0: a, x1: b });
    }
    for (const t of tiers) delete t.gap;
    out.push({ x0: c, x1: e, tiers });
    c = e;
  }
  towerCache.set(L, out);
  return out;
}

// The towers every layer gives (far, mid, near), those no wider than MAXW, each with its layer and its height in
// texels; tallest last.
export function poolOf() {
  const out = [];
  for (const name of LAYERS) if (VISTA[name]) for (const t of towersOf(VISTA[name])) {
    if (t.tiers.some(r => r.x1 - r.x0 > MAXW)) continue;
    out.push({ ...t, layer: name, rows: t.tiers.reduce((s, r) => s + r.y1 - r.y0, 0) });
  }
  return out.sort((a, b) => a.rows - b.rows || a.x0 - b.x0);
}

// The field's spots, round the hall's centre (x, z), each its top above the sea (h, art px), whether a great spire,
// and a pick (0..1: which tower of the pool), near to far. Deterministic: rnd() of the seed and the cell.
export function fieldOf(HU, HV, seed = 'vista') {
  const Rh = half(HU, HV), F = FIELD, cell = F.cell * Rh, n = Math.ceil(F.outer / F.cell), out = [];
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const r = k => rnd(`${seed} ${i} ${j} ${k}`);
    const x = (i + 0.15 + 0.7 * r('x')) * cell, z = (j + 0.15 + 0.7 * r('z')) * cell, d = Math.hypot(x, z), v = r('v');
    if (d < F.inner * Rh || d > F.outer * Rh || r('fill') >= F.fill) continue;
    const great = d > F.greatR * Rh && v > 1 - F.great;
    const h = (great ? F.greatH[0] + (F.greatH[1] - F.greatH[0]) * r('h') : 0.5 + 1.5 * v * v + 0.3 * v) * Rh;
    out.push({ x, z, h, great, pick: r('pick') });
  }
  return out.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)); // near to far: the depth test drops what the near ones hide early
}

// The boxes of the field, 12 floats each (the instanced draw's): x0 y0 z0 (world art px), sx sy sz, the facade's art
// rect u0 v0 tw th (atlas texels: codesOf), kind (0 a tower's tier, 1 the spire, 2 a needle) and a seed (its windows'
// hash). A spot's tower (great spires from the tallest third of the pool) stands on the sea, its top at the spot's height
// or the art's own, whichever is higher, stacked down from there: each row texelOf px tall, each column as wide unless
// that puts its widest tier outside FIELD.width Rh (then the column is widened or narrowed for this tower), centred on
// the tower's axis in z and offset in x as drawn; the lowest tier stretched down to the sea (its rows repeat).
export function boxesOf(HU, HV, field = fieldOf(HU, HV), pool = poolOf(), atlas = codesOf()) {
  if (!pool.length) return new Float32Array(0);
  const P = centreOf(HU, HV), Rh = half(HU, HV), ty = texelOf(HU, HV), out = [];
  field.forEach((s, k) => {
    const lo = s.great ? Math.floor(pool.length * 2 / 3) : 0, t = pool[Math.min(pool.length - 1, lo + Math.floor(s.pick * (pool.length - lo)))];
    const wide = Math.max(...t.tiers.map(r => r.x1 - r.x0)), tx = Math.min(Math.max(ty, FIELD.width[0] * Rh / wide), FIELD.width[1] * Rh / wide);
    const base = t.tiers.at(-1), axis = (base.x0 + base.x1) / 2, top = P[1] + Math.max(s.h, t.rows * ty);
    let y = top;
    for (let i = 0; i < t.tiers.length && y > P[1]; i++) {
      const r = t.tiers[i], w = (r.x1 - r.x0) * tx, last = i === t.tiers.length - 1;
      const y0 = last ? P[1] : Math.max(P[1], y - (r.y1 - r.y0) * ty), cx = P[0] + s.x + ((r.x0 + r.x1) / 2 - axis) * tx;
      out.push(cx - w / 2, y0, P[2] + s.z - w / 2, w, y - y0, w, r.x0, atlas.at[t.layer] + r.y0, r.x1 - r.x0, r.y1 - r.y0, 0, k);
      y = y0;
    }
    if (s.great) { const w = 2 * tx; out.push(P[0] + s.x - w / 2, top, P[2] + s.z - w / 2, w, FIELD.needle * Rh, w, 0, 0, 1, 1, 2, k); }
  });
  return new Float32Array(out);
}

// The layers' texels above their horizon as codes, one layer under the other (`at`: each layer's first row): 0 clear
// (and the smoke 's'), 1 a dark trim ('1'), 2 a window ('w'), 3 the body (any other slot: the face picks its colour),
// 4 always lit ('f').
export function codesOf() {
  const names = LAYERS.filter(n => VISTA[n]), at = {};
  let H = 0, W = 1;
  for (const n of names) { at[n] = H; H += Math.min(VISTA[n].horizon, VISTA[n].rows.length); W = Math.max(W, VISTA[n].rows[0].length); }
  const data = new Uint8Array(W * Math.max(1, H));
  for (const n of names) {
    const { rows, horizon } = VISTA[n];
    for (let y = 0; y < Math.min(horizon, rows.length); y++) for (let x = 0; x < rows[y].length; x++) {
      const ch = rows[y][x];
      data[(at[n] + y) * W + x] = CLEAR.has(ch) ? 0 : ch === '1' ? 1 : ch === 'w' ? 2 : ch === 'f' ? 4 : 3;
    }
  }
  return { width: W, height: Math.max(1, H), data, at };
}

// The hall's spire (D14), world art px, 12-float boxes (kind 1): a cornice just under the floor and wider than the
// hall, a neck, a shaft down to the sea, four buttresses at its corners. Box: [x0, y0, z0, x1, y1, z1].
export function spireOf(HU, HV) {
  const sea = seaOf(HU, HV).y, ins = (k, a) => Math.min(a, k);
  const parts = [[-24, -40, -24, HU + 24, -1, HV + 24], [ins(HU / 4, 30), -160, ins(HV / 4, 10), HU - ins(HU / 4, 30), -40, HV - ins(HV / 4, 10)],
    [ins(HU / 3, 90), sea, ins(HV / 3, 50), HU - ins(HU / 3, 90), -160, HV - ins(HV / 3, 50)]];
  const b = 50, bx = ins(HU / 4, 60), bz = ins(HV / 4, 20);
  for (const [x, z] of [[bx, bz], [HU - bx - b, bz], [bx, HV - bz - b], [HU - bx - b, HV - bz - b]]) parts.push([x, sea, z, x + b, -90, z + b]);
  return new Float32Array(parts.flatMap(([x0, y0, z0, x1, y1, z1], k) => [x0, y0, z0, x1 - x0, y1 - y0, z1 - z0, 0, 0, 1, 1, 1, 1000 + k]));
}

// The eye the vista is seen from: the camera's, brought back toward the centre P when it is further out than INSIDE x
// rNear (horizontally), by m. Seeing the vista from there with the camera's orientation is seeing it scaled by m about
// P: the picture keeps its angles and the camera never enters the field. rNear: the field's inner radius, so at the
// first view m is 1.
export function vistaEye(eye, P, rNear) {
  const dh = Math.hypot(eye[0] - P[0], eye[2] - P[2]), m = Math.max(1, dh / (INSIDE * rNear));
  return m === 1 ? { eye, m } : { eye: eye.map((v, k) => P[k] + (v - P[k]) / m), m };
}
export const innerOf = (HU, HV) => FIELD.inner * half(HU, HV);

// low's mean colour (0..255) by day or night; the haze when the vista has no low.
let lowKey = [], lowCache = {};
export function lowColour(day) {
  const key = [T.gen, VISTA.low, T.ink.vistaDay, T.ink.vistaNight];
  if (key.some((v, i) => v !== lowKey[i])) { lowKey = key; lowCache = {}; }
  if (lowCache[day]) return lowCache[day];
  if (!VISTA.low) return (lowCache[day] = rgb((day ? T.ink.vistaDay : T.ink.vistaNight).haze));
  const { data } = layerImage('low', day, 0, VISTA.low.rows[0].length), sum = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 3]) { sum[0] += data[i]; sum[1] += data[i + 1]; sum[2] += data[i + 2]; n++; }
  return (lowCache[day] = n ? sum.map(v => Math.round(v / n)) : rgb((day ? T.ink.vistaDay : T.ink.vistaNight).haze));
}

// The vista's colours at night (0 day .. 1 night, continuous), 0..1 floats: the sky's zenith and horizon, the haze,
// the depths, low, the four slots (s1..s4), a lit window and the share of windows lit; read from the theme's inks
// each call.
export function inksAt(night) {
  const D = T.ink.vistaDay, N = T.ink.vistaNight, f = c => c / 255;
  const mix = (a, b) => a.map((v, k) => f(v) + (f(b[k]) - f(v)) * night);
  const out = { sky0: mix(rgb(D.sky[0]), rgb(N.sky[0])), sky1: mix(rgb(D.sky[1]), rgb(N.sky[1])), haze: mix(rgb(D.haze), rgb(N.haze)),
    deep: mix(rgb(D.deep), rgb(N.deep)), low: mix(lowColour(true), lowColour(false)), lit: mix(rgb(D.lit), rgb(N.lit)),
    share: LIT_SHARE.day + (LIT_SHARE.night - LIT_SHARE.day) * night };
  for (const s of [1, 2, 3, 4]) out[`s${s}`] = mix(rgb(D[s]), rgb(N[s]));
  return out;
}

// ---- the sky (plan 2026-12-19-vista-landmarks.md part 2) -------------------------------------------------------------
// The sky pass's bodies (sprites.js SKY): each body's fixed direction (az from north, clockwise; el above the
// horizon: x east, y up, z south), its rect in one atlas (day rows on top, night rows nightOff below), every body drawn
// at SKY_DEG degrees per art px (tanD, on the plane tangent at its direction); the stars' cells (STAR_CELL px of
// SKY_DEG each: starK cells a radian) and density. SKY_MAX bodies at most (artcheck.js).
export const SKY_N = 3;
export const dirOf = (az, el) => { const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; };
export function skyOf() {
  const bodies = SKY.bodies.slice(0, SKY_N), dirs = new Float32Array(3 * SKY_N), rects = new Float32Array(4 * SKY_N);
  const imgs = bodies.map(b => [bodyImage(b, true), bodyImage(b, false)]), W = Math.max(1, imgs.reduce((s, [d]) => s + d.width, 0)), H = Math.max(1, ...imgs.map(([d]) => d.height));
  const data = new Uint8Array(4 * W * 2 * H);
  let x = 0;
  bodies.forEach((b, i) => {
    dirs.set(dirOf(b.az, b.el), 3 * i);
    const [d, n] = imgs[i];
    rects.set([x, 0, d.width, d.height], 4 * i);
    for (let y = 0; y < d.height; y++) {
      data.set(d.data.subarray(4 * y * d.width, 4 * (y + 1) * d.width), 4 * (y * W + x));
      data.set(n.data.subarray(4 * y * d.width, 4 * (y + 1) * d.width), 4 * ((H + y) * W + x));
    }
    x += d.width;
  });
  return { n: bodies.length, dirs, rects, atlas: { width: W, height: 2 * H, data }, nightOff: H, tanD: Math.tan((SKY_DEG * Math.PI) / 180),
    starK: 1 / ((STAR_CELL * SKY_DEG * Math.PI) / 180), stars: SKY.stars };
}
// The stars' colour at the night (inksAt): the lit mixed toward the haze by SKY_HAZE, as vista.js starRgb (0..1).
export const starAt = ink => ink.lit.map((v, k) => v + (ink.haze[k] - v) * SKY_HAZE);

// ---- the landmarks (D15, plan 2026-12-19-vista-landmarks.md) --------------------------------------------------------
// A world's landmarks (sprites.js VISTA39: drawn views) carved as visual hulls (vox3d.js hull), one voxel a tower's row
// (texelOf: scaled to the hall), standing on the sea round the hall. LAND: the first one's azimuth (behind the hall
// from the first view, hall3d.js's yaw 0.55: the camera looks at it over the hall), the others spread evenly after it;
// the radii they alternate between (Rh: past the abyss, 3.2, and the inner ring's towers, inside the field); CODE: a
// view char's code for the box program (kind 3: 1 s1, 2 and 3 the towers' face rule, 4 s4, 5 a window, 6 always lit).
export const LAND = { start: 0.55 + Math.PI, r: [5.2, 6.6] };
// The radii under the other modes (Rh): under "none" closer (the void: no field to clear), each pushed out past the
// farthest eye the vista is seen from by its footprint (INSIDE x the inner radius + R + `margin`); under "terrain" on
// the relief's mid ring, lifted onto it (reliefTop) but never higher than `lift` Rh over the sea. From 4 landmarks on,
// they spread over the arc that leaves `wedge` rad free on each side of the default camera's azimuth (the even spread
// would put one in front of the hall).
export const LAND_BY = { none: { r: [3.4, 4.4], margin: 0.1 }, terrain: { r: [4.7, 5.9], lift: 1.0 }, wedge: Math.PI / 3 };
// The azimuth of landmark i of n: evenly from start for n <= 3, else over the arc outside the camera's wedge.
export const azimuthOf = (i, n) => (n <= 3 ? LAND.start + (2 * Math.PI * i) / n : LAND.start - (Math.PI - LAND_BY.wedge) + (2 * (Math.PI - LAND_BY.wedge) * i) / (n - 1));
const CODE = { 1: 1, 2: 2, 3: 3, 4: 4, w: 5, f: 6 };
const hulls = new WeakMap(); // S rows -> { quads (meshOf, voxel units), U, V, H }
function carved(views) {
  if (hulls.has(views.S)) return hulls.get(views.S);
  const q = meshOf([{ b: hull(views) }], p => [CODE[p.c] ?? 2, 0, 0]);
  const out = { q, U: views.S[0].length, V: views.E[0].length, H: views.S.length };
  hulls.set(views.S, out);
  return out;
}
// The landmarks' places, round the hall's centre: { name, x, z (art px off the centre), turn (quarter turns: its S
// face toward the hall), R (its footprint's half diagonal, art px), H (its height, art px) }, in name order.
// Under "terrain" also y: its base over the sea (art px), on the relief.
export function landmarksOf(HU, HV, marks = VISTA39, mode = cityOf()) {
  const Rh = half(HU, HV), vox = texelOf(HU, HV), names = Object.keys(marks).sort();
  return names.map((name, i) => {
    const { U, V, H } = carved(marks[name]), R = (vox * Math.hypot(U, V)) / 2;
    const r = mode === 'none' ? Math.max(LAND_BY.none.r[i % 2] * Rh, INSIDE * FIELD.inner * Rh + R + LAND_BY.none.margin * Rh) : (mode === 'terrain' ? LAND_BY.terrain.r : LAND.r)[i % 2] * Rh;
    const a = azimuthOf(i, names.length), x = r * Math.sin(a), z = r * Math.cos(a);
    // the quarter turn taking S's normal (+z) nearest to the hall's direction (-x, -z)
    const turn = [0, 1, 2, 3].reduce((b, k) => { const [dx, dz] = ROT[k](0, 1); const d = -(dx * x + dz * z); return d > b.d ? { k, d } : b; }, { k: 0, d: -Infinity }).k;
    const out = { name, x, z, turn, R, H: H * vox };
    if (mode === 'terrain') { // on the relief, snapped down to the row grid of the ring under its centre: its plateau's top (terrainOf)
      const y = Math.min(reliefTop(HU, HV, x, z), LAND_BY.terrain.lift * Rh), g = LAYERS.map(n => RELIEF[n]).find(q => r >= q.r[0] * Rh && r <= q.r[1] * Rh), row = g && g.row * vox;
      out.y = g && y > g.base * Rh ? g.base * Rh + Math.floor((y - g.base * Rh) / row + 1e-9) * row : 0;
    }
    return out;
  });
}
// a quarter turn of (x, z), k times: +z to +x to -z to -x
const ROT = [(x, z) => [x, z], (x, z) => [z, -x], (x, z) => [-x, -z], (x, z) => [-z, x]];
// The field's spots clear of the landmarks: none within a landmark's footprint plus a wide tower's half width.
export const clearOf = (field, lands, HU, HV) => field.filter(s => lands.every(l => Math.hypot(s.x - l.x, s.z - l.z) > l.R + (FIELD.width[1] * half(HU, HV)) / 2));
// The landmarks' boxes, 12 floats each as boxesOf's: each merged face (meshOf's quad) a box of no thickness on its
// face's plane (its one face that looks out drawn, its twin culled), kind 3, the rect: the code, the landmark's centre
// (world x, z: its windows' 2x2 cells counted from there, the drawn even grid kept even), a seed per landmark. No
// underside (on the sea, or on its plateau under "terrain": l.y).
export function landBoxesOf(HU, HV, lands = landmarksOf(HU, HV), marks = VISTA39) {
  const P = centreOf(HU, HV), vox = texelOf(HU, HV), out = [];
  lands.forEach((l, i) => {
    const { q, U, V } = carved(marks[l.name]), d = q.data, rot = ROT[l.turn], du = Math.floor(U / 2) & 1, dv = Math.floor(V / 2) & 1; // hull centres on floor(U / 2)
    for (let k = 0; k < q.n; k++) {
      const o = 11 * k, f = d[o + 6];
      if (f === 3) continue; // the underside
      const at = [d[o] + du, d[o + 1], d[o + 2] + dv], ext = [d[o + 3], d[o + 4], d[o + 5]], ax = f >> 1;
      if (f % 2 === 0) at[ax] += 1; // a face looking toward + lies on its voxel's far plane
      ext[ax] = 0;
      const [ax0, az0] = rot(at[0], at[2]), [ax1, az1] = rot(at[0] + ext[0], at[2] + ext[2]);
      const x0 = Math.min(ax0, ax1), z0 = Math.min(az0, az1);
      out.push(P[0] + l.x + x0 * vox, P[1] + (l.y ?? 0) + at[1] * vox, P[2] + l.z + z0 * vox, Math.abs(ax1 - ax0) * vox, ext[1] * vox, Math.abs(az1 - az0) * vox, d[o + 7], P[0] + l.x, P[2] + l.z, 0, 3, 2000 + i);
    }
  });
  return new Float32Array(out);
}

// What the theme's 3D vista draws (D17, D21): "towers" (the default), "none" (sky, sea and smog only) or "terrain" (a
// relief round the hall, which stands on a rock pillar). Anything else: towers.
export const cityOf = () => (T.vista3d === 'none' || T.vista3d === 'terrain' ? T.vista3d : 'towers');

// ---- the relief (D21, plan 2026-12-19-vista-terrain.md) --------------------------------------------------------------
// A world with no city stands its layers round the hall as a voxel landscape: far, mid and near each a ring (r: its
// annulus, Rh) on an x/z grid of square cells (cell, Rh: coarser further out). A cell's angle picks the layer's art
// column (the layer tiled reps times round the circle, turned by a per-ring offset); its height is the silhouette of the
// columns it spans (rows above horizon, the highest) times a profile across the band: up from the band's front to a
// ridge line that wanders with the angle (ridge: its mean place 0..1 and its swing), down to the back. A second copy of
// the layer, turned half a period and on its own ridge line, is `copy` as tall; the higher wins. Heights in whole rows,
// each row `row` texels (texelOf) tall, over the horizon `base` Rh above the sea; a cell of no row is left out (the
// cloud sea shows). Runs of cells along x of one height merge into one box.
export const RELIEF = {
  near: { r: [2.4, 4.3], cell: 0.11, base: 0.45, row: 1, reps: 1 },
  mid: { r: [4.0, 8.0], cell: 0.2, base: 0.6, row: 1.0, reps: 2 },
  far: { r: [7.5, 13.5], cell: 0.38, base: 0.8, row: 1.7, reps: 2 },
  ridge: [0.42, 0.28], copy: 0.75, shape: 0.7,
};
// The relief's slots: each layer's texels above its horizon as their slot ('1'..'9'), 10 a window ('w'), 11 always lit
// ('f'); a clear texel (and the smoke) takes the slot under it, so a column is solid from its top down (the smoke never
// cuts a slit through a ridge). Laid out as codesOf (the same `at` and width).
export function slotsOf() {
  const c = codesOf(), data = new Uint8Array(c.width * c.height);
  for (const n of LAYERS) if (VISTA[n]) {
    const { rows, horizon } = VISTA[n], top = Math.min(horizon, rows.length);
    for (let x = 0; x < rows[0].length; x++) {
      let below = 0;
      for (let y = top - 1; y >= 0; y--) {
        const ch = rows[y][x];
        if (!CLEAR.has(ch)) below = ch === 'w' ? 10 : ch === 'f' ? 11 : +ch || 1;
        data[(c.at[n] + y) * c.width + x] = below;
      }
    }
  }
  return { width: c.width, height: c.height, data, at: c.at };
}
// A layer's silhouette: each column's rows above horizon (0: clear).
const silCache = new WeakMap();
function silOf(L) {
  if (silCache.has(L)) return silCache.get(L);
  const { rows, horizon } = L, top = Math.min(horizon, rows.length), out = new Int32Array(rows[0].length);
  for (let x = 0; x < out.length; x++) { let y = 0; while (y < top && CLEAR.has(rows[y][x])) y++; out[x] = top - y; }
  silCache.set(L, out);
  return out;
}
// A ring's ridge line (0 front .. 1 back of its band) at angle a: smooth, periodic, seeded per ring and copy.
function ridgeOf(name, k, a) {
  const ph = j => 2 * Math.PI * rnd(`relief ${name} ${k} ${j}`), [m, sw] = RELIEF.ridge;
  return m + sw * (Math.sin(3 * a + ph(0)) + 0.6 * Math.sin(7 * a + ph(1)) + 0.3 * Math.sin(13 * a + ph(2))) / 1.9;
}
// The relief's height at (x, z) round the centre, in ring `name`: { rows, u (its art column) }, rows 0 outside the band.
// span: the cell's width (art px), the columns it covers.
function heightAt(name, x, z, span, Rh) {
  const g = RELIEF[name], L = VISTA[name], r = Math.hypot(x, z), r0 = g.r[0] * Rh, r1 = g.r[1] * Rh;
  if (!L || r < r0 || r > r1) return { rows: 0, u: 0 };
  const sil = silOf(L), W = sil.length, t = (r - r0) / (r1 - r0), a = Math.atan2(x, z), da = span / r;
  let best = { rows: 0, u: 0 };
  for (let k = 0; k < 2; k++) {
    const tr = ridgeOf(name, k, a), p = t < tr ? t / tr : (1 - t) / (1 - tr), turn = rnd(`relief ${name} turn`) + k / 2;
    const ua = Math.floor(((a - da / 2) / (2 * Math.PI) * g.reps + turn) * W), ub = Math.floor(((a + da / 2) / (2 * Math.PI) * g.reps + turn) * W);
    let H = 0, u = 0;
    for (let c = ua; c <= ub; c++) { const w = ((c % W) + W) % W; if (sil[w] > H) { H = sil[w]; u = w; } }
    const rows = Math.round(H * (k ? RELIEF.copy : 1) * Math.pow(Math.max(0, p), RELIEF.shape));
    if (rows > best.rows) best = { rows, u };
  }
  return best;
}
// The relief's top at (x, z) round the centre, art px over the sea (0 where no ring stands).
export function reliefTop(HU, HV, x, z) {
  const Rh = half(HU, HV), ty = texelOf(HU, HV);
  let top = 0;
  for (const name of LAYERS) {
    const g = RELIEF[name], { rows } = heightAt(name, x, z, g.cell * Rh, Rh);
    if (rows) top = Math.max(top, g.base * Rh + rows * g.row * ty);
  }
  return top;
}
// The relief's boxes, 12 floats each as boxesOf's: kind 4, standing on the sea, the rect its art column, the row at its
// top (atlas texels: codesOf's at), a row's height (art px) and the rows down to the horizon (the last repeats down to
// the sea). lands: the landmarks (landmarksOf), each on its plateau: a cell whose square meets a landmark's footprint
// stands exactly at its base (l.y), never above it.
export function terrainOf(HU, HV, lands = [], atlas = codesOf()) {
  const P = centreOf(HU, HV), Rh = half(HU, HV), ty = texelOf(HU, HV), out = [];
  for (const name of LAYERS) {
    if (!VISTA[name]) continue;
    const g = RELIEF[name], c = g.cell * Rh, n = Math.ceil((g.r[1] * Rh) / c), rowPx = g.row * ty, base = g.base * Rh, hz = Math.min(VISTA[name].horizon, VISTA[name].rows.length);
    for (let j = -n; j < n; j++) {
      let run = null;
      const flush = () => { if (run) { const top = base + run.rows * rowPx; out.push(P[0] + run.x0, P[1], P[2] + j * c, run.x1 - run.x0, top, c, run.u, atlas.at[name] + hz - run.rows, rowPx, run.rows, 4, run.seed); run = null; } };
      for (let i = -n; i < n; i++) {
        const x = (i + 0.5) * c, z = (j + 0.5) * c;
        let { rows, u } = heightAt(name, x, z, c, Rh);
        for (const l of lands) {
          const nx = Math.max(i * c, Math.min(l.x, (i + 1) * c)), nz = Math.max(j * c, Math.min(l.z, (j + 1) * c));
          if (Math.hypot(nx - l.x, nz - l.z) <= l.R) rows = Math.max(0, Math.floor(((l.y ?? 0) - base) / rowPx + 1e-9)); // the plateau
        }
        if (!rows) { flush(); continue; }
        if (run && run.rows === rows) { run.x1 = (i + 1) * c; continue; }
        flush();
        run = { x0: i * c, x1: (i + 1) * c, rows, u, seed: 3000 + (j + n) * 2 * n + (i + n) };
      }
      flush();
    }
  }
  return new Float32Array(out);
}
// The hall's rock pillar (D21, in place of the spire): rough slabs stacked from just under the floor down to the sea,
// the top one a little inside the hall's floor, the others narrowing toward the foot (foot: its inset there, a share
// of the hall's side) and wandering (seeded), each slab two boxes offset from each other (the rock is not a stack of
// plates), kind 5 (no windows, no cornice). 12-float boxes as spireOf's.
export const PILLAR = { slab: [0.16, 0.34], top: 0.04, foot: 0.3, wander: 0.06 };
export function pillarOf(HU, HV) {
  const sea = seaOf(HU, HV).y, Rh = half(HU, HV), out = [];
  let y = -1, k = 0;
  while (y > sea) {
    const r = j => rnd(`pillar ${k} ${j}`), h = Math.min(y - sea, (PILLAR.slab[0] + (PILLAR.slab[1] - PILLAR.slab[0]) * r('h')) * Rh);
    const f = PILLAR.top + (PILLAR.foot - PILLAR.top) * Math.min(1, (-1 - y) / (-1 - sea)), w = k ? PILLAR.wander * Rh : 0;
    for (const q of [0, 1]) {
      const d = j => w * (r(`${q}${j}`) - 0.5), x0 = HU * f + d('a'), x1 = HU * (1 - f) + d('b'), z0 = HV * f + d('c'), z1 = HV * (1 - f) + d('d');
      const hq = q ? h * (0.5 + 0.4 * r('q')) : h; // the second box lower: a step in the rock
      out.push(x0, y - hq, z0, x1 - x0, hq, z1 - z0, 0, 0, 1, 1, 5, 1000 + 2 * k + q);
    }
    y -= h; k++;
  }
  return new Float32Array(out);
}
