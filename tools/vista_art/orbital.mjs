// Orbital Station's own vista (ui/art/orbital/vista.*; spec docs/superpowers/specs/2026-12-19-vista-design.md, phase 2
// D17, D19 row G): the station hangs in space. No city and no ground: the theme sets vista3d "none", so the 3D view
// draws the sky, the void's sea and the landmarks (tools/vista39_art/orbital.mjs) but never extrudes these layers; they
// show in the flat and 39° views and in the window glass. far: distant station modules, tiny, two shades. mid: a ring
// station seen edge on round its hub, a modular station on a truss spine under solar wings, docking arms, small ships.
// near: a cruiser passing, a solar array and a truss reaching in, cargo pods. low: the station's own lower truss, a
// lattice girder across the whole layer with the void under it. Shapes float: nothing stands on the horizon, and nothing
// at or below it reaches a layer's edge column, so the seam rule holds. Windows are whole 2x2 cells on the even grid
// (the lit hash's cell, ui/vista.js); 'f' (always lit) only for engine glows and a few beacons, under 1.5 % of a layer.
// The sky export: an Earth seen from low orbit (ocean bands, cloud, a dark side past the terminator, a thin limb), so it
// agrees with the porthole's own Earth (walls WINDOW_TALL, coordinator Q2 a), a small grey moon, sparse stars.
// Seeded, so every run writes the same bytes.
import { SIZES, lcg, int, Layer } from './kit.mjs';

// Shades per layer: b body, d dark (the shadowed underside), p panel lines and seams, e the sunlit edge.
const INK = {
  far: { b: '1', d: '1', p: '1', e: '2' },
  mid: { b: '2', d: '1', p: '3', e: '4' },
  near: { b: '2', d: '1', p: '3', e: '4' },
};

// ---- parts: each paints into L at (x, y), x wrapping (kept clear of the seam by the layouts below) ------------------

const rect = (L, x, y, w, h, c) => L.fill(x, y, w, h, c);
// a 2x2 window cell at (x, y) snapped to the even grid, only over the body shade
function win(L, x, y, body) {
  const a = x & ~1, b = y & ~1, cell = [[a, b], [a + 1, b], [a, b + 1], [a + 1, b + 1]];
  if (cell.every(([u, v]) => L.get(u, v) === body)) for (const [u, v] of cell) L.set(u, v, 'w');
}

// A pressurised module lying along x: len long, h tall (even, >= 4), its top row sunlit, its bottom row dark, ring seams
// every `seam` px, the ends rounded by one px, windows along its middle where r() < p.
function module(L, r, k, x, y, len, h, p = 0.3, seam = 8) {
  for (let i = 0; i < len; i++) for (let j = 0; j < h; j++) {
    if ((i === 0 || i === len - 1) && (j === 0 || j === h - 1)) continue; // rounded ends
    const c = j === 0 ? k.e : j === h - 1 ? k.d : i % seam === seam - 1 ? k.p : k.b;
    L.set(x + i, y + j, c);
  }
  if (k.b !== k.d && h >= 6) for (let i = 2; i + 2 < len; i += 4) if (r() < p) win(L, x + i, y + Math.floor(h / 2) - 1, k.b);
}
// The same, standing along y.
function tower(L, r, k, x, y, w, len, p = 0.3) {
  for (let j = 0; j < len; j++) for (let i = 0; i < w; i++) {
    if ((j === 0 || j === len - 1) && (i === 0 || i === w - 1)) continue;
    const c = i === 0 ? k.e : i === w - 1 ? k.d : j % 8 === 7 ? k.p : k.b;
    L.set(x + i, y + j, c);
  }
  if (k.b !== k.d && w >= 6) for (let j = 2; j + 2 < len; j += 4) if (r() < p) win(L, x + Math.floor(w / 2) - 1, y + j, k.b);
}
// A lattice truss along x, h tall: two chords and a zigzag web (period 2 h).
function truss(L, k, x, y, len, h = 4) {
  for (let i = 0; i < len; i++) {
    L.set(x + i, y, k.e); L.set(x + i, y + h - 1, k.d);
    const t = i % (2 * (h - 1)), d = t < h - 1 ? t : 2 * (h - 1) - t; // the web's row
    if (d > 0 && d < h - 1) L.set(x + i, y + d, k.p);
  }
}
// The same, standing along y.
function vtruss(L, k, x, y, len, w = 4) {
  for (let j = 0; j < len; j++) {
    L.set(x, y + j, k.e); L.set(x + w - 1, y + j, k.d);
    const t = j % (2 * (w - 1)), d = t < w - 1 ? t : 2 * (w - 1) - t;
    if (d > 0 && d < w - 1) L.set(x + d, y + j, k.p);
  }
}
// A solar array wing: w x h cells of body framed in panel lines every 4 px, its top edge sunlit.
function solar(L, k, x, y, w, h) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const c = j === 0 ? k.e : i % 5 === 0 || j % 4 === 0 || j === h - 1 ? k.p : k.b;
    L.set(x + i, y + j, c);
  }
}
// A small dish on a mast, opening upward: a mast from (x, y) up `m`, a bowl r px wide each side.
function dish(L, k, x, y, m, r) {
  for (let j = 0; j < m; j++) L.set(x, y - j, k.p);
  for (let i = -r; i <= r; i++) { const d = Math.round((i * i) / (2 * r)); L.set(x + i, y - m - r + d, i < 0 ? k.e : k.b); }
}
// A beacon: one always-lit px.
const beacon = (L, x, y) => L.set(x, y, 'f');

// A ship pointing left: a wedge hull len long, h tall at its stern, a bridge block on its back, the engines' glow ('f')
// at the stern. big: a cruiser (a ventral keel, a row of windows, two engines).
function ship(L, r, k, x, y, len, h, big = false) {
  const bow = Math.round(len * 0.45);
  for (let i = 0; i < len; i++) {
    const hh = i < bow ? Math.max(1, Math.round((h * (i + 1)) / bow)) : h, top = y + Math.floor((h - hh) / 2);
    for (let j = 0; j < hh; j++) L.set(x + i, top + j, j === 0 ? k.e : j === hh - 1 ? k.d : i > bow && i % 10 === 9 ? k.p : k.b);
  }
  // the bridge: a stepped block on the back, two thirds aft
  const bx = x + Math.round(len * 0.62), bw = Math.max(4, Math.round(len * 0.12)), bh = Math.max(2, Math.round(h * 0.45));
  for (let j = 1; j <= bh; j++) for (let i = (j > bh - 1 ? 2 : 0); i < bw; i++) L.set(bx + i, y - j, j === bh ? k.e : k.b);
  if (big) {
    for (let i = bow; i < len - 4; i++) L.set(x + i, y + h, k.d); // the keel
    for (let i = bow + 4; i < len - 8; i += 6) if (r() < 0.6) win(L, x + i, y + Math.floor(h / 2) - 1, k.b);
    for (const j of [2, h - 4]) { rect(L, x + len, y + j, 3, 2, k.d); L.set(x + len + 3, y + j, 'f'); L.set(x + len + 3, y + j + 1, 'f'); }
  } else L.set(x + len, y + Math.floor(h / 2), 'f');
}
// The ring station seen near edge on: an ellipse band (its far arc thin, its near arc thick with windows), spokes to a
// hub module, the hub's docking mast up and down.
function ring(L, r, k, cx, cy, rx, ry) {
  for (let i = -rx; i <= rx; i++) {
    const t = Math.sqrt(Math.max(0, 1 - (i / rx) ** 2)), up = Math.round(cy - ry * t), dn = Math.round(cy + ry * t);
    L.set(cx + i, up, k.p); L.set(cx + i, up - 1, k.d); // the far arc, seen from below its rim
    for (let j = 0; j < 4; j++) L.set(cx + i, dn - 1 + j, j === 0 ? k.e : j === 3 ? k.d : Math.abs(i) % 9 === 0 ? k.p : k.b);
  }
  for (let i = -rx + 6; i <= rx - 6; i += 4) if (r() < 0.45) { const t = Math.sqrt(1 - (i / rx) ** 2); win(L, cx + i, Math.round(cy + ry * t), k.b); }
  for (const s of [-0.62, 0.62]) { // two spokes, near side
    const ex = Math.round(cx + s * rx), ey = Math.round(cy + ry * Math.sqrt(1 - s * s));
    for (let q = 0; q <= 40; q++) { const x = Math.round(cx + ((ex - cx) * q) / 40), y = Math.round(cy + ((ey - cy) * q) / 40); L.set(x, y, k.p); L.set(x, y + 1, k.d); }
  }
  module(L, r, k, cx - 8, cy - 3, 16, 6, 0.6, 5); // the hub
  vtruss(L, k, cx - 1, cy - ry - 16, ry + 13, 3); // the docking mast up
  rect(L, cx - 3, cy - ry - 18, 7, 2, k.e); beacon(L, cx, cy - ry - 19);
}

// ---- layers ------------------------------------------------------------------------------------------------------------

function far(seed) {
  const r = lcg(seed), [W, H] = SIZES.far, L = new Layer(W, H), k = INK.far;
  // distant stations: a module or two on a truss, a pair of tiny wings, spread across the layer, high and low
  for (const [x, y] of [[14, 62], [70, 88], [128, 40], [176, 104], [236, 70], [300, 96], [352, 52]]) {
    const len = int(r, 10, 22);
    module(L, r, k, x, y, len, 4);
    if (r() < 0.7) { truss(L, k, x + len, y + 1, int(r, 6, 12), 2); module(L, r, k, x + len + 6 + int(r, 0, 4), y - 1, int(r, 6, 10), 6); }
    if (r() < 0.8) { const wx = x + Math.floor(len / 2); rect(L, wx, y - 6, 1, 6, k.e); rect(L, wx - 6, y - 8, 13, 2, k.b); }
  }
  return L.rows();
}

function mid(seed) {
  const r = lcg(seed), [W, H] = SIZES.mid, L = new Layer(W, H), k = INK.mid;
  ring(L, r, k, 110, 70, 70, 14); // the ring station, the layer's landmark
  // the modular station: a truss spine, modules off it, solar wings at its ends, a docking arm and a small ship docked
  truss(L, k, 230, 80, 200, 6);
  for (const [x, y, len, h] of [[246, 72, 34, 8], [292, 86, 26, 6], [330, 70, 40, 10], [384, 86, 22, 6]]) module(L, r, k, x, y, len, h, 0.45);
  tower(L, r, k, 346, 40, 8, 30, 0.4); // a node tower up from the big module
  dish(L, k, 350, 39, 5, 5);
  solar(L, k, 214, 58, 14, 22); solar(L, k, 214, 86, 14, 22); // the port wing pair
  solar(L, k, 432, 58, 18, 22); solar(L, k, 432, 86, 18, 22); // the starboard wing pair
  vtruss(L, k, 404, 86, 30, 4); // the docking arm, down
  ship(L, r, k, 396, 116, 26, 5); // a shuttle at its foot
  beacon(L, 231, 80); beacon(L, 428, 80);
  ship(L, r, k, 470, 30, 34, 6); // a transfer ship on its way in, high
  module(L, r, k, 500, 120, 18, 4); // a far cargo pod
  return L.rows();
}

function near(seed) {
  const r = lcg(seed), [W, H] = SIZES.near, L = new Layer(W, H), k = INK.near;
  ship(L, r, k, 40, 60, 200, 18, true); // the cruiser passing
  // the big solar array reaching in on its truss, a radiator panel under it
  truss(L, k, 330, 100, 140, 8);
  solar(L, k, 360, 70, 40, 28); solar(L, k, 412, 70, 40, 28);
  for (let i = 0; i < 46; i++) for (let j = 0; j < 10; j++) L.set(380 + i, 112 + j, j === 0 ? k.e : i % 3 === 2 ? k.p : k.b);
  module(L, r, k, 470, 96, 40, 14, 0.5); // the node it hangs from
  beacon(L, 470 + 39, 96);
  // cargo pods drifting, and a utility craft
  for (const [x, y] of [[548, 40], [566, 48], [592, 130]]) module(L, r, k, x, y, 14, 6);
  ship(L, r, k, 600, 100, 40, 8);
  return L.rows();
}

// low: the station's own lower truss, a lattice girder across the whole layer, every pattern periodic in W (the web's
// 16, the nodes' 32, the lamps' 68 all divide 544, so the seam never cuts), the void under it.
function low() {
  const [W, H] = SIZES.low, L = new Layer(W, H), k = { b: '1', d: '1', p: '2', e: '2' };
  for (let x = 0; x < W; x++) {
    L.set(x, 4, k.e); L.set(x, 11, k.d);
    const t = (x + 8) % 16, d = t < 8 ? t : 16 - t; // the web, period 16 (544 = 34 x 16), its apex at the seam
    if (d > 0 && d < 7) L.set(x, 4 + d, k.p);
    if (x % 32 === 16 || x % 32 === 17) for (let y = 4; y < 12; y++) L.set(x, y, k.b); // a node every 32 px
  }
  for (let x = 0; x < W; x += 68) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) L.set(x + 24 + a, 6 + b, 'w'); // a lamp every 68 px
  return L.rows();
}

export default () => ({ far: far(0x0b17a1), mid: mid(0x0b17a2), near: near(0x0b17a3), low: low() });

// ---- the sky -------------------------------------------------------------------------------------------------------

// The Earth from low orbit: a disc D px across, lit from the left; ocean '5' banded by cloud '6' (latitude bands
// broken by a seeded noise), land '7' patches, a dithered terminator, the dark side in '1' (a body holds no window, so
// no city lights) under the atmosphere's rim in '5', so the disc reads round, and the lit limb in '6'.
function earth(D) {
  const r = lcg(0xea27), R = D / 2, rows = [];
  const blobs = Array.from({ length: 14 }, () => [int(r, 0, D), int(r, 0, D), int(r, 6, 16)]);
  const land = (x, y) => blobs.slice(0, 5).some(([bx, by, br]) => Math.hypot(x - bx, (y - by) * 1.4) < br);
  for (let y = 0; y < D; y++) {
    let s = '';
    for (let x = 0; x < D; x++) {
      const dx = x + 0.5 - R, dy = y + 0.5 - R, d = Math.hypot(dx, dy);
      if (d > R) { s += '.'; continue; }
      const nx = dx / R, ny = dy / R, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const lit = -0.5 * nx - 0.25 * ny + 0.83 * nz; // the sun to the upper left, behind us: a thin crescent of night
      if (lit < -0.05) { s += d > R - 1.5 ? '5' : '1'; continue; } // the dark side, its rim the atmosphere's faint blue line
      if (lit < 0.07) { s += (x + y) % 2 ? '2' : '1'; continue; } // the terminator, dithered
      if (d > R - 1.5) { s += '6'; continue; } // the lit limb
      const band = Math.sin((dy / R) * 9 + Math.sin((dx / R) * 3) * 1.2);
      const cloud = band > 0.72 || blobs.slice(5).some(([bx, by, br]) => Math.hypot(x - bx, (y - by) * 2.2) < br * 0.8);
      s += cloud ? '6' : land(x, y) ? '7' : '5';
    }
    rows.push(s);
  }
  return rows;
}
// A small moon, D px: grey '6' with darker maria '3', its dark side '1'.
function moon(D) {
  const R = D / 2, rows = [];
  for (let y = 0; y < D; y++) {
    let s = '';
    for (let x = 0; x < D; x++) {
      const dx = x + 0.5 - R, dy = y + 0.5 - R, d = Math.hypot(dx, dy);
      if (d > R) { s += '.'; continue; }
      const nx = dx / R, ny = dy / R, lit = -0.72 * nx - 0.3 * ny + 0.62 * Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      s += lit < 0 ? '1' : Math.hypot(dx + 2, dy + 1) < 2.2 || Math.hypot(dx - 1, dy - 3) < 1.6 ? '3' : '6';
    }
    rows.push(s);
  }
  return rows;
}

export const sky = {
  frames: { 'sky earth': earth(128), 'sky moon': moon(14) },
  anchors: {
    'sky earth': { x: 0.72, up: 52, az: 312, el: 10 },
    'sky moon': { x: 0.2, up: 150, az: 230, el: 34 },
    stars: { density: 0.003 },
  },
};
