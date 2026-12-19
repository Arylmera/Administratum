// Green Code's vista (ui/art/matrix/vista.*): a green wireframe city at a smoggy dusk (spec
// docs/superpowers/specs/2026-12-19-vista-design.md, phase 2 D18, D19 row J). Every tower is a dark block ('1') under
// its wireframe: edge columns and roof lines in a brighter slot, a grid of floor and column lines in a dim one, so the
// 3D view's extruded facades (code 1 a dark trim, any other slot the face's colour, ui/vista3d.js codesOf) carry the
// grid too. Windows ('w') are code cells: whole 2x2 cells inside the grid, on the even grid (the lit hash's cell,
// ui/vista.js). Glyph columns are short dashed lines of 'f' (always lit) inside a grid column, few and small, never on
// a tower's bottom rows (in 3D the lowest tier stretches to the sea). On mid only, the landmark: a monolithic data
// spire, an obelisk stepped in to a pyramid point under a mast, its wires a step brighter. low is a dim lattice floor
// in slot '5'. The 3D view extrudes far, mid and near into towers (ui/art.test.mjs towersOf): every structure a
// separate run above the horizon, 2 clear columns apart, on one base, one span per row. Seeded, so every run writes
// the same bytes. Helpers spansOf and layout are adapted from tools/vista_art/cyber.mjs.
import { SIZES, HORIZON, lcg, int, Layer } from './kit.mjs';

// The chars of each part, per layer: far two shades and no window or glyph, mid and near four.
//   fill the block behind the wires, edge its outline columns, cap its roof and ledge lines, grid its floor and column
//   lines (null: none), band the city below the horizon, walk the data lines across it.
const INK = {
  far: { fill: '1', edge: '2', cap: '2', grid: null, band: '1', walk: null },
  mid: { fill: '1', edge: '3', cap: '4', grid: '2', band: '1', walk: '2' },
  near: { fill: '1', edge: '4', cap: '4', grid: '3', band: '1', walk: '2' },
};
const SPIRE = { ...INK.mid, edge: '4', grid: '3' }; // the landmark's wires a step brighter

// ---- silhouettes: rows bottom up, each { w, role } centred on the base bw ---------------------------------------------
// roles: 'body' a wired facade, 'cap' a roof or a setback's line, 'peak' a pyramid roof's row (outline only), 'mast'
// an antenna, 'tip' its light ('f').

function mast(out, m, lamp) {
  for (let i = 0; i < m - (lamp ? 1 : 0); i++) out.push({ w: 2, role: 'mast' });
  if (lamp) out.push({ w: 2, role: 'tip' });
}

// A wire tower: a base bw wide, 0 to 2 setbacks (each under a cap line, then narrower), then a flat roof, a pyramid
// point or a mast. H rows.
function tower(r, bw, H, { masts = 0.35, peaks = 0.35, lamps = 0.25 } = {}) {
  const out = [], push = (w, role) => out.push({ w: Math.max(2, w), role });
  const roof = bw >= 6 && r() < masts ? 'mast' : bw >= 6 && r() < peaks ? 'peak' : 'flat';
  const nSet = bw >= 16 ? int(r, 1, 2) : bw >= 10 ? int(r, 0, 1) : 0, step = bw >= 20 ? 4 : 2;
  let topW = bw - 2 * step * nSet;
  const topH = roof === 'peak' ? Math.floor(topW / 2) : roof === 'mast' ? Math.min(Math.round(H * 0.3), int(r, 8, 20)) : 0;
  const bodyH = H - topH - 1;
  const shares = nSet === 2 ? [0.55, 0.28, 0.17] : nSet === 1 ? [0.66, 0.34] : [1];
  let w = bw;
  shares.forEach((s, t) => {
    const h = t === shares.length - 1 ? bodyH - out.length : Math.round(bodyH * s);
    for (let i = 0; i < h - (t < shares.length - 1 ? 1 : 0); i++) push(w, 'body');
    if (t < shares.length - 1) { push(w, 'cap'); w -= 2 * step; }
  });
  push(w, 'cap');
  if (roof === 'peak') for (let k = w - 2; k >= 2; k -= 2) push(k, 'peak');
  if (roof === 'mast') mast(out, topH, r() < lamps);
  return out.slice(0, H);
}

// The landmark (mid only): the data spire. A plinth, an obelisk stepped in five times, a pyramid point and a mast with
// a light on its tip.
function spire(H) {
  const out = [], push = (w, role, n = 1) => { for (let i = 0; i < n; i++) out.push({ w, role }); };
  push(30, 'body', 6); push(30, 'cap');
  for (const [w, n] of [[24, 24], [22, 18], [20, 16], [18, 12], [16, 8]]) { push(w, 'body', n - 1); push(w, 'cap'); }
  for (let k = 14; k >= 2; k -= 2) push(k, 'peak');
  while (out.length < H - 1) push(2, 'mast');
  push(2, 'tip');
  return out.slice(0, H);
}

// ---- painting ---------------------------------------------------------------------------------------------------------

// Rows (bottom up, centred) to absolute spans at x0 over the horizon hz.
const spansOf = (rows, x0, bw, hz) => rows.map((o, i) => {
  const l = Math.floor((bw - o.w) / 2);
  return { y: hz - 1 - i, l: x0 + l, r: x0 + l + o.w - 1, role: o.role };
});

// The wire grid: a column line every 4 px of the world, a floor line every 4 rows.
const onGrid = (x, y) => x % 4 === 0 || y % 4 === 3;

function paintTower(L, spans, ink, face) {
  for (const { y, l, r, role } of spans) for (let x = l; x <= r; x++) {
    let c = ink.fill;
    if (role === 'cap') c = ink.cap;
    else if (role === 'peak') c = x === l || x === r || x === l + 1 || x === r - 1 ? ink.cap : ink.fill;
    else if (role === 'mast') c = x === l ? ink.edge : ink.fill;
    else if (role === 'tip') c = 'f';
    else if (x === l || x === r || r - l < 3) c = ink.edge;
    else if (ink.grid && onGrid(x, y)) c = ink.grid;
    else face.add(`${x},${y}`);
    L.set(x, y, c);
  }
}

// Code cells: whole 2x2 cells on the even grid, inside a grid cell of a facade (all four px plain fill), with odds p(y).
function windows(L, r, face, W, H, p) {
  for (let y = 0; y < H - 1; y += 2) for (let x = 0; x < W - 1; x += 2) {
    const cell = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
    if (r() >= p(y) || !cell.every(([a, b]) => face.has(`${a},${b}`))) continue;
    for (const [a, b] of cell) { L.set(a, b, 'w'); face.delete(`${a},${b}`); }
  }
}

// A glyph column: a dashed vertical line of 'f' len rows long down from y0 at x, the dark fill one px round it, all of
// it on a facade's plain fill or grid (never an edge, a cap or another tower's part). Returns whether it fit.
function glyphs(L, r, face, ink, x, y0, len) {
  const box = [];
  for (let y = y0 - 1; y <= y0 + len; y++) for (let a = x - 1; a <= x + 1; a++) box.push([a, y]);
  const plain = ([a, y]) => face.has(`${a},${y}`) || (ink.grid && L.get(a, y) === ink.grid && onGrid(a, y));
  if (!box.every(plain)) return false;
  for (const [a, y] of box) { L.set(a, y, ink.fill); face.delete(`${a},${y}`); }
  // a glyph a run of 1 to 3 lit px, a dark px between two
  for (let y = y0; y < y0 + len;) { const run = int(r, 1, 3); for (let k = 0; k < run && y < y0 + len; k++, y++) L.set(x, y, 'f'); y++; }
  return true;
}

// Towers left to right from x 2, each `make(i)` -> { rows, bw }, a gap of `gap()` between; none cut by the seam, then
// all shifted so the leftover splits evenly at the seam.
function layout(W, hz, make, gap) {
  const placed = [];
  for (let x = 2, i = 0; ; i++) {
    const s = make(i), spans = spansOf(s.rows, 0, s.bw, hz);
    const lo = Math.min(...spans.map(o => o.l)), hi = Math.max(...spans.map(o => o.r));
    if (x + hi - lo > W - 3) break;
    placed.push({ ...s, x0: x - lo, ext: [x, x + hi - lo] });
    x += hi - lo + 1 + gap();
  }
  const shift = Math.floor((W - 3 - placed.at(-1).ext[1]) / 2);
  return placed.map(p => ({ ...p, x0: p.x0 + shift, ext: [p.ext[0] + shift, p.ext[1] + shift] }));
}

// A height for base bw at aspect lo..lo+span, within the frame above the horizon.
const heightOf = (r, bw, max, lo = 3.4, span = 4.2) => Math.min(max, Math.round(bw * (lo + span * r())));

function city(name, seed) {
  const r = lcg(seed), [W, H] = SIZES[name], hz = HORIZON[name], L = new Layer(W, H);
  const face = new Set(), maxH = hz - 4;
  // below the horizon: the city's lower floors, data lines across them (over the seam)
  L.fill(0, hz, W, H - hz, INK[name].band);
  if (INK[name].walk) for (let y = hz + 5; y < H; y += int(r, 7, 12)) L.fill(0, y, W, 1, INK[name].walk);
  let make, gap, glyph = 0;
  if (name === 'far') {
    make = () => { const bw = int(r, 3, 10); return { bw, rows: tower(r, bw, heightOf(r, bw, maxH), { masts: 0.3, peaks: 0.3, lamps: 0 }) }; };
    gap = () => int(r, 2, 9);
  } else if (name === 'mid') {
    const at = 8; // the spire's place in the row
    make = i => {
      if (i === at) return { bw: 30, rows: spire(106), landmark: true };
      const bw = int(r, 6, 20);
      return { bw, rows: tower(r, bw, heightOf(r, bw, maxH - 22, 2.2, 5)) }; // the spire stands clear above the city
    };
    gap = () => int(r, 2, 8);
    glyph = 0.3;
  } else {
    make = () => { const bw = int(r, 14, 30); return { bw, rows: tower(r, bw, Math.min(maxH, Math.round(bw * (3.0 + 2.4 * r()))), { masts: 0.3, peaks: 0.4, lamps: 0.3 }) }; };
    gap = () => int(r, 14, 46);
    glyph = 0.5;
  }
  for (const p of layout(W, hz, make, gap)) {
    const ink = p.landmark ? SPIRE : INK[name], spans = spansOf(p.rows, p.x0, p.bw, hz);
    paintTower(L, spans, ink, face);
    // its lower floors continue down below the horizon: the base width, edges and grid
    const { l: bl, r: br } = spans[0];
    for (let y = hz; y < H; y++) for (let x = bl; x <= br; x++) {
      if (ink.walk && L.get(x, y) === ink.walk && x !== bl && x !== br) continue;
      const c = x === bl || x === br ? ink.edge : ink.grid && onGrid(x, y) ? ink.grid : ink.fill;
      L.set(x, y, c); if (c === ink.fill) face.add(`${x},${y}`);
    }
    // glyph columns, high enough that a dark facade row stands under each (never the bottom rows)
    if (glyph && (p.landmark || r() < glyph)) {
      const body = spans.filter(s => s.role === 'body' && s.y < hz - 12 && s.r - s.l >= 6);
      for (let k = 0, put = 0; k < 12 && put < (p.landmark ? 3 : 1); k++) {
        if (!body.length) break;
        const s = body[int(r, 0, body.length - 1)], len = int(r, name === 'near' ? 6 : 4, name === 'near' ? 12 : 8);
        const xs = []; for (let x = s.l + 2; x <= s.r - 2; x++) if (x % 4 === 2) xs.push(x);
        if (xs.length && glyphs(L, r, face, ink, xs[int(r, 0, xs.length - 1)], s.y - len + 1, len)) put++;
      }
    }
  }
  if (INK[name].grid) windows(L, r, face, W, H, y => (y >= hz ? 0.35 : y >= hz - 30 ? 0.4 : y >= hz - 60 ? 0.25 : 0.15));
  return L.rows();
}

// low: the lattice floor under the city's feet: the floor in '1', the feet of far towers sinking into it in '2', the
// lattice's thin lines in the dim slot '5': rows spaced wider toward the viewer, columns every 16 px (544 = 34 x 16, so
// the seam never cuts), dashed in the distance, and a few dashed streaks of data falling down it. Every pattern
// periodic in W.
function low(seed) {
  const r = lcg(seed), [W, H] = SIZES.low, L = new Layer(W, H);
  L.fill(0, 0, W, H, '1');
  const rows = [];
  for (let k = 1; ; k++) { const y = Math.round(1 + 0.7 * k * k); if (y >= H) break; rows.push(y); }
  const on = (y, t) => (y > 30 ? true : y > 12 ? t % 2 === 0 : t % 4 === 0);
  for (const y of rows) for (let x = 0; x < W; x++) if (on(y, x)) L.set(x, y, '5');
  for (let x = 0; x < W; x += 16) for (let y = rows[1]; y < H; y++) if (on(y, y)) L.set(x, y, '5');
  // data streaks between the columns: a dashed line of '2' falling from a far row
  for (let x = 8; x < W; x += 16) if (r() < 0.35) { const y0 = int(r, 4, 30), n = int(r, 8, 30); for (let y = y0; y < Math.min(H, y0 + n); y++) if (y % 3) L.set(x, y, '2'); }
  // the feet of the towers, dark over the lattice's far rows
  for (let x = 6; x < W - 16;) {
    const bw = int(r, 3, 12), d = int(r, 4, 12);
    for (let y = 0; y < d; y++) for (let c = 0; c < bw; c++) if (y < d * 0.6 || ((x + c + y) & 1)) L.set(x + c, y, '2');
    x += bw + int(r, 2, 10);
  }
  return L.rows();
}

// The sky: no body, a sparse scatter of stars (far data points in the smog; docs/theme-packs.md "The sky").
export const sky = { frames: {}, anchors: { stars: { density: 0.0008 } } };

export default () => ({ far: city('far', 0x6a7c0a), mid: city('mid', 0x6a7c0b), near: city('near', 0x6a7c0c), low: low(0x6a7c0d) });
