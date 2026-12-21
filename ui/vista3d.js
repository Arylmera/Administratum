// The vista in the 3D view (spec 2026-12-19-vista-design.md "Phase 2" D12-D14, D17; plan 2026-12-19-vista-3d-towers.md):
// its pure part, no GL. hall3d.js makeBackdrop3D draws it. Everything is in art px (the 3D world's unit). Rh: the hall's
// half diagonal. A field of voxel towers in fog stands round the hall on a smog sea, FIELD.sea Rh under the floor; the
// towers are extruded from the layer art (towersOf), placed by fieldOf, cut into boxes by boxesOf (one instanced draw).
// The hall stands on its base (baseOf: a bastion, a deck, a crag or a station, crowned). The vista is seen from an attenuated eye (vistaEye): the same picture as
// the vista scaled about its centre, so zooming out never takes the camera into the field.
import { VISTA, VISTA39, SKY } from './sprites.js';
import { hull, meshOf } from './vox3d.js';
import { T, rgb, THEMES } from './theme.js';
import { layerImage, LIT_SHARE, SKY_DEG, STAR_CELL, bodyImage } from './vista.js';
import { SKY_HAZE } from './artcheck.js';
import { rnd } from './liveliness.js';
import { PLINTHS, CROWNS, DRESS } from './themepack.js';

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
// 2.36 Rh out at pitch 0.75 and 2.62 Rh at 0.60 (a square window, round three's default: so 1.22, not 1.1); normal towers stay under the floor's height and great spires start at 4.5 Rh, so the
// camera never meets one this far in.
export const INSIDE = 1.22;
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
// rect u0 v0 tw th (atlas texels: codesOf), kind (0 a tower's tier, 2 a needle; 3 a landmark's face, 4 a relief column, 6 a base part: landBoxesOf, reliefOf, baseOf) and a seed (its windows'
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
// (and the smoke 's'), 1 a dark trim ('1'), 2 a window ('w'), 3 the body (slots 2 to 4: the face picks its colour),
// 4 always lit ('f'), 7 to 9 the extra slots 5 to 7 (their own colours, as the relief's and the landmarks').
const EXTRA = { 5: 7, 6: 8, 7: 9 };
export function codesOf() {
  const names = LAYERS.filter(n => VISTA[n]), at = {};
  let H = 0, W = 1;
  for (const n of names) { at[n] = H; H += Math.min(VISTA[n].horizon, VISTA[n].rows.length); W = Math.max(W, VISTA[n].rows[0].length); }
  const data = new Uint8Array(W * Math.max(1, H));
  for (const n of names) {
    const { rows, horizon } = VISTA[n];
    for (let y = 0; y < Math.min(horizon, rows.length); y++) for (let x = 0; x < rows[y].length; x++) {
      const ch = rows[y][x];
      data[(at[n] + y) * W + x] = CLEAR.has(ch) ? 0 : ch === '1' ? 1 : ch === 'w' ? 2 : ch === 'f' ? 4 : EXTRA[ch] ?? 3;
    }
  }
  return { width: W, height: Math.max(1, H), data, at };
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
// the depths, low, the slots (s1..s4, and s5..s7: the theme's extra slots, else s1), a lit window and the share of windows lit; read from the theme's inks
// each call.
export function inksAt(night) {
  const D = T.ink.vistaDay, N = T.ink.vistaNight, f = c => c / 255;
  const mix = (a, b) => a.map((v, k) => f(v) + (f(b[k]) - f(v)) * night);
  const out = { sky0: mix(rgb(D.sky[0]), rgb(N.sky[0])), sky1: mix(rgb(D.sky[1]), rgb(N.sky[1])), haze: mix(rgb(D.haze), rgb(N.haze)),
    deep: mix(rgb(D.deep), rgb(N.deep)), low: mix(lowColour(true), lowColour(false)), lit: mix(rgb(D.lit), rgb(N.lit)),
    share: LIT_SHARE.day + (LIT_SHARE.night - LIT_SHARE.day) * night };
  for (const s of [1, 2, 3, 4]) out[`s${s}`] = mix(rgb(D[s]), rgb(N[s]));
  for (const s of [5, 6, 7]) out[`s${s}`] = D[s] && N[s] ? mix(rgb(D[s]), rgb(N[s])) : out.s1; // a theme's extra slots, else slot 1 (as before)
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
// The radii under the other modes (Rh): under "none" closer (the void: no field to clear), standing from the floor's
// level less 1.2 Rh up (`lift` Rh over the sea: at 0.6 and under they showed under the floor's edge at a low pitch,
// over 1.4 they left the first view), each pushed out past the
// farthest eye the vista is seen from by its footprint (INSIDE x the inner radius + R + `margin`); under "terrain" on
// the relief's mid ring, lifted onto it (reliefTop) but never higher than `lift` Rh over the sea, the first (behind the
// hall) at `first` Rh or just past the farthest eye by its footprint, in a clearing of the near ring. From 4 landmarks on,
// they spread over the arc that leaves `wedge` rad free on each side of the default camera's azimuth (the even spread
// would put one in front of the hall).
export const LAND_BY = { none: { r: [3.4, 4.4], margin: 0.1, lift: 1.0 }, terrain: { r: [4.7, 5.9], lift: 1.0, first: 3.0 }, wedge: Math.PI / 3 };
// The azimuth of landmark i of n: evenly from start for n <= 3, else over the arc outside the camera's wedge.
export const azimuthOf = (i, n) => (n <= 3 ? LAND.start + (2 * Math.PI * i) / n : LAND.start - (Math.PI - LAND_BY.wedge) + (2 * (Math.PI - LAND_BY.wedge) * i) / (n - 1));
const CODE = { 1: 1, 2: 2, 3: 3, 4: 4, w: 5, f: 6, ...EXTRA }; // 7 to 9: the extra slots 5 to 7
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
    const r = mode === 'none' ? Math.max(LAND_BY.none.r[i % 2] * Rh, INSIDE * FIELD.inner * Rh + R + LAND_BY.none.margin * Rh)
      : mode === 'terrain' && i === 0 ? Math.max(LAND_BY.terrain.first * Rh, INSIDE * FIELD.inner * Rh + R + 0.1 * Rh) // the first, behind the hall, closer: in the default frame (Synth's sun)
      : (mode === 'terrain' ? LAND_BY.terrain.r : LAND.r)[i % 2] * Rh;
    const a = azimuthOf(i, names.length), x = r * Math.sin(a), z = r * Math.cos(a);
    // the quarter turn taking S's normal (+z) nearest to the hall's direction (-x, -z)
    const turn = [0, 1, 2, 3].reduce((b, k) => { const [dx, dz] = ROT[k](0, 1); const d = -(dx * x + dz * z); return d > b.d ? { k, d } : b; }, { k: 0, d: -Infinity }).k;
    const out = { name, x, z, turn, R, H: H * vox };
    if (mode === 'none') out.y = LAND_BY.none.lift * Rh; // in the void, lifted off the sea: never under the hall's floor on screen (Antigravity P8)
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
// relief round the hall, which stands on a crag). Anything else: towers.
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
  near: { r: [2.75, 4.3], cell: 0.11, base: 0.45, row: 1, reps: 1 },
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

// ---- the base (D23, plan 2026-12-19-vista-r3-base.md) ----------------------------------------------------------------
// The hall stands on a base of its world: one of four archetypes (theme.json `plinth`), dressed by a crown (`crown`: a
// name or a list). Without `plinth` the archetype follows vista3d (towers a bastion, terrain a crag, none a station);
// without `crown` a bastion has pinnacles, a station thruster pods, a deck and a crag none. World art px, the floor at
// y 0 (x 0..HU, z 0..HV), the sea under it; 12-float boxes as boxesOf's, drawn in the base's own space (the real
// camera's picture, hall3d.js scales it by 1/m). Kinds: 0 a tier of one of the world's tallest towers with its real
// facade (P2: the base is made of the world), its texel BASE.facade x the field's (the windows at the hall's scale);
// 4 the crag's rock (the relief's slots, as terrainOf's); 6 a part, its code in the rect's first float: 0 the body
// (the towers' face rule), 1 trim (slot 1), 4 a ledge (slot 4), 5 a lancet (lit by its seed's hash under the share,
// else trim), 6 lit (the lit ink, half fog), 7 a lit rim (the body toward lit), 8 a fixed colour (the rect's last
// three floats, 0..1: a nav light), 9 a solar panel (slot 2 toward lit). Everything stays within BASE.reach Rh of the
// hall's centre (a neighbour may stand from 1.5 Rh on) and under the floor; a crown stands outside the floor's
// footprint (the hall, drawn after the depth clear, would paint over anything of the vista above the floor in front
// of it). DRESS: what dresses the base's faces (inside the footprint allowed): pipes, ribs (in place of the lancets),
// struts.
export { PLINTHS, CROWNS, DRESS }; // their one home: themepack.js (the check)
const PLINTH_BY = { towers: 'bastion', terrain: 'crag', none: 'station' }, CROWN_BY = { bastion: ['pinnacles'], station: ['thrusters'], deck: [], crag: [] };
export const BASE = { reach: 1.4, facade: 2, lancet: { w: 24, h: 72, every: 64 }, band: 0.4, pier: { w: 28, out: [62, 90], top: 0.18 },
  nav: { port: [0.48, 0.2, 0.17], starboard: [0.13, 0.32, 0.2], aviation: [0.5, 0.2, 0.17] } };
const themeRaw = () => THEMES[T.id] ?? {};
// The theme's archetype and crown (names this version knows; an unknown one is dropped: themepack.js refuses it in a pack).
export const plinthOf = () => (PLINTHS.includes(themeRaw().plinth) ? themeRaw().plinth : PLINTH_BY[cityOf()]);
export function crownsOf() {
  const c = themeRaw().crown, list = c === undefined ? CROWN_BY[plinthOf()] : Array.isArray(c) ? c : [c];
  return list.filter(n => CROWNS.includes(n) || DRESS.includes(n));
}

const put = (out, x0, y0, z0, x1, y1, z1, code = 0, seed = 1000, kind = 6, rest = [0, 0, 0]) =>
  out.push(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), kind === 6 ? code : rest[0], ...(kind === 6 ? rest : rest.slice(1)), kind, seed);
// The four sides of the floor: each with its outward normal (nx, nz), its length and a point at t along it (0..1) d
// px outside the floor's edge.
const sides = (HU, HV) => [
  { n: [0, -1], len: HU, at: (t, d) => [t * HU, -d] }, { n: [0, 1], len: HU, at: (t, d) => [t * HU, HV + d] },
  { n: [-1, 0], len: HV, at: (t, d) => [-d, t * HV] }, { n: [1, 0], len: HV, at: (t, d) => [HU + d, t * HV] }];
// A square post of half width w centred at (x, z), from y0 to y1.
const post = (out, x, z, w, y0, y1, code, seed, rest) => put(out, x - w, y0, z - w, x + w, y1, z + w, code, seed, 6, rest);
// The four corners of the floor, d px out along both axes.
const corners = (HU, HV, d) => [[-d, -d], [HU + d, -d], [-d, HV + d], [HU + d, HV + d]];

// The world's tallest towers as the base's mass (P2): spots { cx, cz, w (the widest tier's span), k (0 the tallest) },
// each stacked down from yTop to the sea, its tiers narrower than 0.6 of its widest left out at the top (a needle
// under a cornice reads as nothing), its facade at BASE.facade x the field's texel.
function bundle(out, HU, HV, spots, yTop, pool = poolOf(), atlas = codesOf()) {
  if (!pool.length) { for (const s of spots) put(out, s.cx - s.w / 2, seaOf(HU, HV).y, s.cz - s.w / 2, s.cx + s.w / 2, yTop, s.cz + s.w / 2, 0, 1100 + s.k); return; }
  const sea = seaOf(HU, HV).y, ty = BASE.facade * texelOf(HU, HV);
  for (const s of spots) {
    const t = pool[Math.max(0, pool.length - 1 - s.k)], wide = Math.max(...t.tiers.map(r => r.x1 - r.x0)), tx = s.w / wide;
    const first = t.tiers.findIndex(r => r.x1 - r.x0 >= 0.6 * wide), base = t.tiers.at(-1), axis = (base.x0 + base.x1) / 2;
    let y = yTop;
    for (let i = first; i < t.tiers.length && y > sea; i++) {
      const r = t.tiers[i], w = (r.x1 - r.x0) * tx, last = i === t.tiers.length - 1, y0 = last ? sea : Math.max(sea, y - (r.y1 - r.y0) * ty);
      const cx = s.cx + ((r.x0 + r.x1) / 2 - axis) * tx;
      out.push(cx - w / 2, y0, s.cz - w / 2, w, y - y0, w, r.x0, atlas.at[t.layer] + r.y0, r.x1 - r.x0, r.y1 - r.y0, 0, 1100 + s.k);
      y = y0;
    }
  }
}

// The gothic bastion (the Ordo worlds): a corbelled cornice under the floor (three courses stepping out as they rise,
// corbels under the top one), a band of lancets at the hall windows' scale, the world's four tallest towers under it
// round a core, flying buttresses: piers outside the floor's edge rising from a wide foot (three setbacks from 0.9 Rh
// down, in the smog)
// to BASE.pier.top Rh under the floor, each flyer stepping up from its pier to the band. ribs: the band and core ribbed, no lancet.
function bastion(out, HU, HV, crowns, ctx) {
  const Rh = half(HU, HV), sea = seaOf(HU, HV).y, band = -BASE.band * Rh, L = BASE.lancet, ribs = crowns.includes('ribs');
  for (const [o, y0, y1, code] of [[14, -18, -1, 4], [8, -30, -18, 1], [2, -44, -30, 0]]) put(out, -o, y0, -o, HU + o, y1, HV + o, code);
  for (const s of sides(HU, HV)) for (let d = 18; d < s.len - 8; d += 36) { // the corbels under the top course
    const [x, z] = s.at(d / s.len, 8), [nx, nz] = s.n, w = 4;
    put(out, x - w * Math.abs(nz), -30, z - w * Math.abs(nx), x + w * Math.abs(nz) + 6 * nx, -18, z + w * Math.abs(nx) + 6 * nz, 1);
  }
  put(out, 10, band, 10, HU - 10, -44, HV - 10, 0); // the band
  put(out, 0.12 * HU, sea, 0.12 * HV, 0.88 * HU, band, 0.88 * HV, 1); // the core, between the towers
  const w = Math.min(0.44 * HV, 0.3 * HU);
  bundle(out, HU, HV, [[0.22, 0.28], [0.78, 0.28], [0.22, 0.72], [0.78, 0.72]].map(([u, v], k) => ({ cx: u * HU, cz: v * HV, w, k })), band, ctx.pool, ctx.atlas);
  for (const s of sides(HU, HV)) { // the lancets on the band (or its ribs), proud of it by 3 px
    const [nx, nz] = s.n, face = (x, z, a, d) => [x + nx * d + Math.abs(nz) * a, z + nz * d + Math.abs(nx) * a];
    for (let a = 32; a + L.w <= s.len - 24; a += ribs ? 40 : L.every) {
      const [x, z] = s.at(0, -10), wd = ribs ? 6 : L.w;
      const box = (i, y0, y1, d0, d1, code) => { const [xa, za] = face(x, z, a + i, d0), [xb, zb] = face(x, z, a + wd - i, d1); put(out, xa, y0, za, xb, y1, zb, code, 1200 + out.length); };
      if (ribs) { box(0, band, -44, 0, 5, 1); continue; }
      const y0 = -56 - L.h - 12;
      box(0, y0, y0 + L.h, 0, 3, 5); box(4, y0 + L.h, y0 + L.h + 8, 0, 3, 5); box(8, y0 + L.h + 8, y0 + L.h + 14, 0, 3, 5); // its pointed head in two steps
    }
  }
  const P = BASE.pier, top = -P.top * Rh, o = P.out[1] + 4;
  for (const [k, d] of [[0, 0], [1, 44], [2, 88]]) { // the foot the piers stand on, in three setbacks sinking into the smog, the world's towers below it
    const y1 = -(0.9 + 0.22 * k) * Rh, y0 = y1 - 0.22 * Rh;
    put(out, -o + d, y0, -o + d, HU + o - d, y1 - 8, HV + o - d, 0, 1300); put(out, -o + d - 4, y1 - 8, -o + d - 4, HU + o - d + 4, y1, HV + o - d + 4, 4, 1300);
  }
  ctx.piers = [];
  for (const s of sides(HU, HV)) for (const t of s.len === HU ? [0.2, 0.5, 0.8] : [0.5]) { // the flying buttresses
    const [nx, nz] = s.n, [cx, cz] = s.at(t, (P.out[0] + P.out[1]) / 2), hw = P.w / 2;
    post(out, cx, cz, hw, -0.9 * Rh, top, 0, 1301); // on the foot
    ctx.piers.push([cx, cz, top]);
    const span = P.out[0] + 10, steps = 4; // from the pier's inner face to the band (10 px inside the floor's edge)
    for (let j = 0; j < steps; j++) {
      const d0 = P.out[0] - (span * j) / steps, d1 = P.out[0] - (span * (j + 1)) / steps, y1 = top + ((-50 - top) * (j + 1)) / steps;
      const [xa, za] = s.at(t, d0), [xb, zb] = s.at(t, d1);
      put(out, xa - 6 * Math.abs(nz), y1 - 10, za - 6 * Math.abs(nx), xb + 6 * Math.abs(nz), y1, zb + 6 * Math.abs(nx), 0, 1302);
    }
    void nx;
  }
}

// The megastructure deck (the neon worlds): a dark deck slab and its lip, a recessed machine layer under it with
// transverse ribs, four corner piers and a central core, the world's own towers, vertical lit trim strips on the
// piers' outer faces.
function deck(out, HU, HV, crowns, ctx) {
  const Rh = half(HU, HV);
  put(out, -10, -26, -10, HU + 10, -1, HV + 10, 1); put(out, -6, -34, -6, HU + 6, -26, HV + 6, 0);
  put(out, 16, -80, 16, HU - 16, -34, HV - 16, 1);
  for (let x = 24; x + 10 <= HU - 24; x += 56) put(out, x, -70, 6, x + 10, -34, HV - 6, 0);
  const w = Math.min(0.3 * HV, 0.2 * HU), c = w / 2 + 6;
  const spots = [[c, c], [HU - c, c], [c, HV - c], [HU - c, HV - c]].map(([cx, cz], k) => ({ cx, cz, w, k: k + 1 }));
  bundle(out, HU, HV, [{ cx: HU / 2, cz: HV / 2, w: Math.min(0.5 * HV, 0.3 * HU), k: 0 }, ...spots], -80, ctx.pool, ctx.atlas);
  for (const s of spots) for (const [dx, dz] of [[Math.sign(s.cx - HU / 2), 0], [0, Math.sign(s.cz - HV / 2)]]) { // a strip on each outer face, 1 px proud
    const x = s.cx + dx * (w / 2 + 1), z = s.cz + dz * (w / 2 + 1);
    put(out, x - 1.5 * Math.abs(dz) - 0.5 * Math.abs(dx), -0.55 * Rh, z - 1.5 * Math.abs(dx) - 0.5 * Math.abs(dz), x + 1.5 * Math.abs(dz) + 0.5 * Math.abs(dx), -86, z + 1.5 * Math.abs(dx) + 0.5 * Math.abs(dz), 6, 1400);
  }
}

// The stepped crag (the terrain worlds): the rock in levels of CRAG.rows relief rows, each a rectangle of relief cells
// (RELIEF.near's cell) round the hall, the top one CRAG.margin px past the floor's edge, narrowing toward the foot
// (CRAG.foot of its width at the sea) with a ragged edge; runs along x merged; kind 4, each run an art column of the
// relief's layers (its rows from a stratum that changes with the level). No relief art: kind 6 bodies.
export const CRAG = { rows: 4, margin: 40, foot: 0.4, rag: 0.08 };
function crag(out, HU, HV, crowns, ctx) {
  const Rh = half(HU, HV), sea = seaOf(HU, HV).y, ty = texelOf(HU, HV), c = RELIEF.near.cell * Rh, row = RELIEF.near.row * ty, L = CRAG.rows * row;
  const layer = LAYERS.find(n => VISTA[n]), sil = layer && silOf(VISTA[layer]), hz = layer && Math.min(VISTA[layer].horizon, VISTA[layer].rows.length);
  const cols = sil ? [...sil.keys()].filter(u => sil[u] >= CRAG.rows + 1) : [];
  const n = Math.ceil((HU / 2 + CRAG.margin) / c) + 1, m = Math.ceil((HV / 2 + CRAG.margin) / c) + 1;
  for (let k = 0, y = -1; y > sea; k++, y -= L) {
    const y0 = Math.max(sea, y - L), s = (-1 - y) / (-1 - sea), shrink = 1 - (1 - CRAG.foot) * Math.pow(s, 1.3);
    const ex = (HU / 2 + CRAG.margin) * shrink, ez = (HV / 2 + CRAG.margin) * shrink;
    for (let j = -m; j < m; j++) {
      let run = null;
      const flush = () => {
        if (!run) return;
        const x0 = HU / 2 + run.a * c, x1 = HU / 2 + run.b * c, z0 = HV / 2 + j * c;
        if (cols.length) {
          const u = cols[Math.floor(rnd(`crag ${k} ${j} ${run.a}`) * cols.length)], o = (k * CRAG.rows) % Math.max(1, sil[u] - CRAG.rows);
          out.push(x0, y0, z0, x1 - x0, y - y0, c, u, ctx.atlas.at[layer] + hz - sil[u] + o, row, Math.min(CRAG.rows, sil[u] - o), 4, 1500 + k);
        } else put(out, x0, y0, z0, x1, y, z0 + c, 0, 1500 + k);
        run = null;
      };
      for (let i = -n; i < n; i++) {
        const cx = (i + 0.5) * c, cz = (j + 0.5) * c, rag = k ? 1 - CRAG.rag * rnd(`crag rag ${k} ${i} ${j}`) : 1;
        const inside = Math.abs(cx) <= ex * rag && Math.abs(cz) <= ez * rag;
        if (!inside) { flush(); continue; }
        if (run) run.b = i + 1; else run = { a: i, b: i + 1 };
      }
      flush();
    }
  }
}

// The station module (Orbital): a hull under the deck and its chamfer, ribs, a keel module with a lit ring and a ventral
// spine, two truss arms (north and south) with solar panels, a docking arm toward the nearest landmark, a red (port,
// west) and a green (starboard, east) nav light. 30 to 60 boxes with its crown.
function station(out, HU, HV, crowns, ctx) {
  const Rh = half(HU, HV), N = BASE.nav;
  put(out, 0, -22, 0, HU, -1, HV, 0); put(out, 14, -36, 14, HU - 14, -22, HV - 14, 1);
  for (let k = 0; k < 6; k++) { const x = HU * (0.1 + 0.16 * k); put(out, x, -46, 30, x + 10, -36, HV - 30, 0); }
  put(out, 0.3 * HU, -0.42 * Rh, 0.3 * HV, 0.7 * HU, -36, 0.7 * HV, 0);
  put(out, 0.3 * HU - 2, -0.3 * Rh - 4, 0.3 * HV - 2, 0.7 * HU + 2, -0.3 * Rh, 0.7 * HV + 2, 6);
  put(out, 0.46 * HU, -0.85 * Rh, 0.44 * HV, 0.54 * HU, -0.42 * Rh, 0.56 * HV, 1); put(out, 0.47 * HU, -0.9 * Rh, 0.45 * HV, 0.53 * HU, -0.85 * Rh, 0.55 * HV, 4);
  const arm = 0.32 * Rh;
  for (const [z0, z1, e] of [[-arm, 0, -arm], [HV, HV + arm, HV + arm]]) {
    put(out, HU / 2 - 4, -64, z0, HU / 2 + 4, -56, z1, 1);
    for (const t of [0.25, 0.5, 0.75]) { const z = z0 + (z1 - z0) * t; put(out, HU / 2 - 14, -66, z - 2, HU / 2 + 14, -54, z + 2, 0); }
    for (const sx of [-1, 1]) put(out, HU / 2 + sx * 10, -63, e - 40, HU / 2 + sx * 90, -60, e + 40, 9);
  }
  // the docking arm toward the nearest landmark, along its main axis
  const near = (ctx.lands ?? []).reduce((b, l) => (!b || Math.hypot(l.x, l.z) < Math.hypot(b.x, b.z) ? l : b), null), len = 0.28 * Rh;
  const [dx, dz] = !near ? [1, 0] : Math.abs(near.x) > Math.abs(near.z) ? [Math.sign(near.x), 0] : [0, Math.sign(near.z)];
  const ox = dx ? (dx > 0 ? HU : 0) : HU / 2, oz = dz ? (dz > 0 ? HV : 0) : HV / 2, ex = ox + dx * len, ez = oz + dz * len, t = 7;
  put(out, ox - t * Math.abs(dz), -56, oz - t * Math.abs(dx), ex + t * Math.abs(dz), -42, ez + t * Math.abs(dx), 0);
  put(out, ex - (t + 6) * Math.abs(dz) - 3 * Math.abs(dx), -62, ez - (t + 6) * Math.abs(dx) - 3 * Math.abs(dz), ex + (t + 6) * Math.abs(dz) + 3 * Math.abs(dx), -36, ez + (t + 6) * Math.abs(dx) + 3 * Math.abs(dz), 4);
  put(out, ex + dx * 3 - 3, -52, ez + dz * 3 - 3, ex + dx * 3 + 3, -46, ez + dz * 3 + 3, 6);
  put(out, -6, -16, HV / 2 - 3, 0, -10, HV / 2 + 3, 8, 1600, 6, N.port); put(out, HU, -16, HV / 2 - 3, HU + 6, -10, HV / 2 + 3, 8, 1601, 6, N.starboard);
}

// The crowns and dressings, each into out: world art px, under the floor; a crown outside the floor's footprint.
const CROWN = {
  pinnacles(out, HU, HV, ctx) { // on each buttress pier (else at the corners): a tiered spire, its needle just under the floor
    const at = ctx.piers?.length ? ctx.piers : corners(HU, HV, 40).map(([x, z]) => [x, z, -0.18 * half(HU, HV)]);
    for (const [x, z, y] of at) { post(out, x, z, 10, y, -40, 0, 1700); post(out, x, z, 6, -40, -20, 4, 1701); post(out, x, z, 2, -20, -2, 1, 1702); }
  },
  chimneys(out, HU, HV) { // four dark stacks at the corners, a collar, their lit mouths sunk inside a rim (a lit top alone read as a floating plate)
    for (const [x, z] of corners(HU, HV, 52)) {
      post(out, x, z, 18, -0.6 * half(HU, HV), -14, 1, 1710); post(out, x, z, 20, -26, -18, 4, 1711); post(out, x, z, 12, -14, -8, 6, 1712);
      for (const [a, b, c, d] of [[-18, -12, -18, 18], [12, 18, -18, 18], [-12, 12, -18, -12], [-12, 12, 12, 18]]) put(out, x + a, -14, z + c, x + b, -4, z + d, 1, 1713);
    }
  },
  turrets(out, HU, HV) { // corner bartizans: a round-ish body of two crossed boxes, slits, a stepped cap
    for (const [x, z] of corners(HU, HV, 44)) {
      const y = -0.35 * half(HU, HV);
      put(out, x - 22, y, z - 14, x + 22, -16, z + 14, 0, 1720); put(out, x - 14, y, z - 22, x + 14, -16, z + 22, 0, 1721);
      put(out, x - 3, -50, z - 23, x + 3, -30, z - 22, 5, 1722 + x); post(out, x, z, 16, -16, -8, 4, 1723); post(out, x, z, 8, -8, -2, 1, 1724);
    }
  },
  braziers(out, HU, HV) { // braziers on posts out from the long sides: a bowl, a lit rim, the fire
    for (const s of sides(HU, HV)) for (const t of s.len === HU ? [0.15, 0.85] : [0.5]) {
      const [x, z] = s.at(t, 30);
      post(out, x, z, 4, -0.25 * half(HU, HV), -16, 1, 1730); post(out, x, z, 12, -16, -9, 7, 1731); post(out, x, z, 7, -9, -2, 6, 1732);
    }
  },
  ribs(out, HU, HV) { // alien rib horns at the corners, curving in as they rise (the band's own ribs: the bastion)
    const Rh = half(HU, HV);
    for (const [sx, sz, x, z] of [[-1, -1, 0, 0], [1, -1, HU, 0], [-1, 1, 0, HV], [1, 1, HU, HV]]) {
      const at = d => [x + sx * d, z + sz * d];
      for (const [d, w, y0, y1] of [[48, 7, -0.32 * Rh, -0.14 * Rh], [36, 6, -0.14 * Rh, -30], [24, 4, -30, -4]]) { const [px, pz] = at(d); post(out, px, pz, w, y0, y1, 1, 1740); }
    }
  },
  blades(out, HU, HV) { // neon holo-blades out from the deck's corners and long sides: a dark mount, a thin lit blade
    for (const [x, z] of [...corners(HU, HV, 26), [HU / 2, -26], [HU / 2, HV + 26]]) {
      post(out, x, z, 6, -0.22 * half(HU, HV) - 8, -0.22 * half(HU, HV), 1, 1750); put(out, x - 1, -0.22 * half(HU, HV), z - 6, x + 1, -6, z + 6, 6, 1751);
    }
  },
  antenna(out, HU, HV) { // two masts at the back corners, cross bars, a lit tip
    const Rh = half(HU, HV);
    for (const [x, z] of corners(HU, HV, 34).slice(0, 2)) {
      post(out, x, z, 2, -0.6 * Rh, -6, 1, 1760);
      for (const y of [-0.45 * Rh, -0.3 * Rh, -0.15 * Rh]) put(out, x - 10, y - 2, z - 1, x + 10, y, z + 1, 1, 1761);
      post(out, x, z, 3, -6, -2, 6, 1762);
    }
  },
  aviation(out, HU, HV) { // red aviation lights on short posts at the corners
    for (const [x, z] of corners(HU, HV, 24)) { post(out, x, z, 3, -0.2 * half(HU, HV), -10, 1, 1770); post(out, x, z, 3, -10, -4, 8, 1771, BASE.nav.aviation); }
  },
  logo(out, HU, HV) { // the company's sign box out from the south side, under the floor: a dark panel in a thin lit frame, a lit mark (thick lit bars read as floating plates at night)
    const z = HV + 22, x0 = 0.38 * HU, x1 = 0.62 * HU, y0 = -78, y1 = -22;
    put(out, x0, y0, z, x1, y1, z + 8, 1, 1780);
    for (const [a, b, c, d] of [[x0, x1, y1 - 2, y1], [x0, x1, y0, y0 + 2], [x0, x0 + 2, y0, y1], [x1 - 2, x1, y0, y1]]) put(out, a, c, z + 8, b, d, z + 9, 6, 1781);
    put(out, (x0 + x1) / 2 - 10, -52, z + 8, (x0 + x1) / 2 + 10, -48, z + 9, 6, 1782); put(out, (x0 + x1) / 2 - 2, -62, z + 8, (x0 + x1) / 2 + 2, -38, z + 9, 6, 1782);
  },
  glyphs(out, HU, HV) { // strips of glyphs hanging out from the deck's long sides: dashes, a hashed gap here and there
    for (const s of sides(HU, HV).slice(0, 2)) for (let t = 0.1; t < 0.95; t += 0.11) {
      const [x, z] = s.at(t, 16);
      for (let k = 0; k < 7; k++) if (rnd(`glyph ${t.toFixed(2)} ${s.n[1]} ${k}`) < 0.75) put(out, x - 2, -14 - 12 * k - 7, z - 1, x + 2, -14 - 12 * k, z + 1, 6, 1790);
    }
  },
  lanterns(out, HU, HV) { // lanterns on posts round the rim: a post, the lantern, its cap
    for (const s of sides(HU, HV)) for (const t of s.len === HU ? [0.2, 0.5, 0.8] : [0.5]) {
      const [x, z] = s.at(t, CRAG.margin + 10);
      post(out, x, z, 2, -60, -12, 1, 1800); post(out, x, z, 4, -12, -5, 6, 1801); post(out, x, z, 5, -5, -2, 1, 1802);
    }
  },
  collar(out, HU, HV) { // a crenellated stone collar just outside the floor: a ring wall, merlons
    const o0 = 6, o1 = 22;
    put(out, -o1, -40, -o1, HU + o1, -12, -o0, 0, 1810); put(out, -o1, -40, HV + o0, HU + o1, -12, HV + o1, 0, 1810);
    put(out, -o1, -40, -o0, -o0, -12, HV + o0, 0, 1810); put(out, HU + o0, -40, -o0, HU + o1, -12, HV + o0, 0, 1810);
    for (const s of sides(HU, HV)) for (let a = 8; a < s.len; a += 32) { const [x, z] = s.at(a / s.len, (o0 + o1) / 2); post(out, x, z, 8, -12, -2, 4, 1811); }
  },
  bunker(out, HU, HV) { // a poured concrete collar: a thick ring and a wider foot, dark slits
    for (const [o0, o1, y0, y1, code] of [[4, 40, -64, -4, 4], [4, 52, -90, -64, 0]]) {
      put(out, -o1, y0, -o1, HU + o1, y1, -o0, code, 1820); put(out, -o1, y0, HV + o0, HU + o1, y1, HV + o1, code, 1820);
      put(out, -o1, y0, -o0, -o0, y1, HV + o0, code, 1820); put(out, HU + o0, y0, -o0, HU + o1, y1, HV + o0, code, 1820);
    }
    for (const s of sides(HU, HV)) for (const t of [0.25, 0.5, 0.75]) { const [x, z] = s.at(t, 41); post(out, x, z, 9, -40, -34, 1, 1821); }
  },
  mast(out, HU, HV) { // a rusted lattice mast at the back corner: two legs, cross bars, a dish
    const Rh = half(HU, HV), [x, z] = corners(HU, HV, 70)[0];
    post(out, x - 6, z, 2, -0.9 * Rh, -8, 1, 1830); post(out, x + 6, z, 2, -0.9 * Rh, -8, 1, 1830);
    for (let k = 1; k < 6; k++) { const y = -0.9 * Rh + (k * 0.85 * Rh) / 6; put(out, x - 8, y - 2, z - 1, x + 8, y, z + 1, 1, 1831); }
    put(out, x - 12, -18, z - 4, x + 12, -6, z + 4, 4, 1832);
  },
  roots(out, HU, HV) { // roots and vines hanging down the crag from its rim, stepping out and down
    const Rh = half(HU, HV);
    for (const s of sides(HU, HV)) for (const t of s.len === HU ? [0.12, 0.37, 0.63, 0.88] : [0.3, 0.7]) {
      for (let k = 0; k < 4; k++) { const [x, z] = s.at(t + 0.01 * k, CRAG.margin + 2 + 4 * k), y1 = -6 - k * 0.12 * Rh; post(out, x, z, 3, y1 - 0.14 * Rh, y1, 1, 1840 + k); }
    }
  },
  pylons(out, HU, HV) { // striped pylon lights at the corners: dark and lit segments, every 10 px
    for (const [x, z] of corners(HU, HV, 30)) for (let y = -0.3 * half(HU, HV), k = 0; y < -2; y += 10, k++) post(out, x, z, 3, y, Math.min(-2, y + 10), k % 2 ? 6 : 1, 1850);
  },
  thrusters(out, HU, HV) { // thruster pods at the hull's corners: the pod, its nozzle, the nozzle's glow outward
    for (const [x, z] of corners(HU, HV, 24)) {
      const sx = Math.sign(x - HU / 2);
      put(out, x - 16, -34, z - 10, x + 16, -14, z + 10, 0, 1860); put(out, x + sx * 16, -30, z - 7, x + sx * 22, -18, z + 7, 1, 1861); put(out, x + sx * 22, -28, z - 5, x + sx * 24, -20, z + 5, 6, 1862);
    }
  },
  pipes(out, HU, HV) { // iron pipes down the band and core (south and north faces), a manifold, lit vents
    const Rh = half(HU, HV), sea = seaOf(HU, HV).y, band = -BASE.band * Rh;
    for (const [z0, z1] of [[HV - 10, HV - 2], [2, 10]]) {
      for (let x = 72 + 4; x + 8 < HU - 24; x += 2 * BASE.lancet.every) { put(out, x, sea, z0, x + 8, -48, z1, 1, 1870); }
      put(out, 10, band - 8, z0, HU - 10, band, z1 + (z0 > 10 ? 1 : -1), 1, 1871);
      for (let x = 72 + 4 + BASE.lancet.every; x + 8 < HU - 24; x += 2 * BASE.lancet.every) put(out, x, band - 20, z0 > 10 ? z1 : z0 - 1, x + 8, band - 12, z0 > 10 ? z1 + 1 : z0, 6, 1872);
    }
  },
  struts(out, HU, HV) { // timber struts from the crag's side up under its overhang, stepping out as they rise
    const Rh = half(HU, HV);
    for (const s of sides(HU, HV)) for (const t of s.len === HU ? [0.25, 0.75] : [0.5]) {
      for (let k = 0; k < 5; k++) { const [x, z] = s.at(t, -30 + 14 * k), y0 = -0.6 * Rh + k * 0.1 * Rh; post(out, x, z, 4, y0, y0 + 0.1 * Rh, 1, 1880); }
    }
  },
};
// One crown's (or dressing's) boxes alone, as baseOf lays them on that archetype (its piers first: the pinnacles stand on them).
export function crownOf(name, HU, HV, plinth = plinthOf(), opts = {}) {
  const ctx = { pool: [], atlas: { at: {} }, lands: [], ...opts }, out = [];
  ARCH[plinth]([], HU, HV, [name], ctx);
  CROWN[name]?.(out, HU, HV, ctx);
  return new Float32Array(out);
}
const ARCH = { bastion, deck, crag, station };
// The base: its archetype, then its crowns and dressings. opts: { plinth, crowns, pool, atlas, lands (landmarksOf: the
// docking arm) }.
export function baseOf(HU, HV, { plinth = plinthOf(), crowns = crownsOf(), pool = poolOf(), atlas = codesOf(), lands = [] } = {}) {
  const out = [], ctx = { pool, atlas, lands };
  ARCH[plinth](out, HU, HV, crowns, ctx);
  for (const c of crowns) CROWN[c]?.(out, HU, HV, ctx);
  return new Float32Array(out);
}

// The hall's glow on the world (Fable P3, spec D25 "the hall glows on the near smog"): toward the lit ink, on the base
// (strongest at the floor, fading down over 0.3 Rh) and on the near smog sheet (soft round the hall's centre, over
// about 1 Rh); stronger at night. glowAt(night 0..1) -> { base, sheet }: the share of lit mixed in at most.
export const GLOW = { base: [0.04, 0.13], sheet: [0.04, 0.14] };
export const glowAt = night => ({ base: GLOW.base[0] + (GLOW.base[1] - GLOW.base[0]) * night, sheet: GLOW.sheet[0] + (GLOW.sheet[1] - GLOW.sheet[0]) * night });
// The ground grid on the sea (theme.json `seaGrid`, Sunset Drive): lines along x and z every `cell` Rh, a texel wide, in
// the vista's slot 5, from `from` Rh round the centre (the base's edge) outward, in the boxes' distance fog.
export const SEA_GRID = { cell: 0.25, from: 0.7 };
export const seaGridOf = () => themeRaw().seaGrid === true;
