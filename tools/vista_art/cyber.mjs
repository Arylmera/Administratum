// Neon Grid's vista (ui/art/cyber/vista.*): a neon megacity at a smoggy dusk (spec
// docs/superpowers/specs/2026-12-19-vista-design.md, phase 2 D18, D19 row F). Dense slab towers stepped back in
// setbacks, rooftop boxes and antenna masts; small neon signs ('f', always lit) inset in a facade on a dark frame;
// on mid only, the landmark: a stepped arcology under a crown ring and a great antenna. low is the ground grid: thin
// lines in a dim slot ('5') under the city's feet. The 3D view extrudes far, mid and near into towers (ui/art.test.mjs
// towersOf): every structure a separate run above the horizon, 2 clear columns apart, on one base, one span per row.
// A sign never sits on a tower's bottom rows (in 3D the lowest tier stretches to the sea): it stands on a dark row,
// inside its tier. Windows are whole 2x2 cells on the even grid (the lit hash's cell, ui/vista.js). Neon Grid is the
// base of Corpo Tower, Rain City, Green Code and Sunset Drive: they inherit this vista, rehued, until they get their
// own, so it stays generic to the neon world. Seeded, so every run writes the same bytes.
// Helpers spansOf, windows and layout are adapted from tools/vista_art/tier2.mjs.
import { SIZES, HORIZON, lcg, int, pick, Layer } from './kit.mjs';

// The chars of each part, per layer: far two shades and no window, mid and near four.
const INK = {
  far: { body: '1', lit: '2', dark: '1', ledge: '2', cap: '2', mast: '2', band: '1', frame: '1' },
  mid: { body: '2', lit: '3', dark: '1', ledge: '3', cap: '4', mast: '3', band: '1', walk: '2', frame: '1' },
  near: { body: '3', lit: '4', dark: '2', ledge: '4', cap: '4', mast: '4', band: '1', walk: '2', frame: '1' },
};

// ---- silhouettes: rows bottom up, each { w, role } centred on the base bw --------------------------------------------
// roles: 'body' a facade (windows, signs), 'ledge' a setback's lip, 'roof' the roof slab, 'box' a rooftop box,
// 'mast' an antenna, 'bar' a mast's crossbar, 'tip' a mast's light ('f'), 'ring' a crown ring of neon (dark ends,
// 'f' between).

// A mast on top of a roof: 2 px wide, m rows, a crossbar every few rows, sometimes a light on its tip.
function mast(out, m, r, lamp) {
  const bars = new Set([Math.round(m * 0.3), Math.round(m * 0.6)].filter(() => r() < 0.7));
  for (let i = 0; i < m - (lamp ? 1 : 0); i++) out.push({ w: bars.has(i) ? 6 : 2, role: bars.has(i) ? 'bar' : 'mast' });
  if (lamp) out.push({ w: 2, role: 'tip' });
}

// A slab tower: a base bw wide, 0 to 2 setbacks (each a ledge, then narrower), a roof, a rooftop box and sometimes a
// mast. H rows.
function slab(r, bw, H, { masts = 0.5, lamps = 0.3 } = {}) {
  const out = [], push = (w, role) => out.push({ w: Math.max(2, w), role });
  const hasMast = bw >= 6 && r() < masts, mH = hasMast ? Math.min(Math.round(H * 0.3), int(r, 8, 22)) : 0;
  const boxH = bw >= 8 ? int(r, 2, 4) : 0, bodyH = H - mH - boxH - 1;
  const nSet = bw >= 16 ? int(r, 1, 2) : bw >= 9 ? int(r, 0, 1) : 0;
  const step = bw >= 20 ? int(r, 3, 4) : 2;
  // the setbacks: each tier a share of the body, the lowest the tallest
  const shares = nSet === 2 ? [0.55, 0.28, 0.17] : nSet === 1 ? [0.66, 0.34] : [1];
  let w = bw;
  shares.forEach((s, t) => {
    const h = t === shares.length - 1 ? bodyH - out.length : Math.round(bodyH * s);
    for (let i = 0; i < h - (t < shares.length - 1 ? 1 : 0); i++) push(w, 'body');
    if (t < shares.length - 1) { push(w, 'ledge'); w -= 2 * step; }
  });
  push(w, 'roof');
  if (boxH) { const bxw = Math.max(4, Math.round(w * (0.4 + 0.3 * r()))); for (let i = 0; i < boxH; i++) push(bxw, 'box'); }
  if (hasMast) mast(out, mH, r, r() < lamps);
  return out.slice(0, H);
}

// An antenna tower: a thin tapered shaft, a platform, a long mast. H rows over bw (4 to 6).
function needle(r, bw, H, lamp) {
  const out = [], shaft = Math.round(H * (0.45 + 0.15 * r()));
  for (let i = 0; i < shaft; i++) out.push({ w: i < shaft * 0.5 ? bw : Math.max(2, bw - 2), role: 'body' });
  out.push({ w: bw + 2, role: 'ledge' }, { w: bw + 2, role: 'roof' });
  mast(out, H - out.length, r, lamp);
  return out.slice(0, H);
}

// The landmark (mid only): an arcology stepped up in terraces from a wide plinth, a crown ring of neon, a shaft and a
// great antenna with a light on its point.
function arcology(bw, H) {
  const out = [], push = (w, role, n = 1) => { for (let i = 0; i < n; i++) out.push({ w, role }); };
  push(bw, 'body', 8); push(bw, 'ledge');
  push(bw - 6, 'body', 15); push(bw - 6, 'ledge');
  push(bw - 12, 'body', 15); push(bw - 12, 'ledge');
  push(bw - 18, 'body', 14); push(bw - 16, 'ledge');
  push(bw - 22, 'body', 6);
  push(bw - 18, 'roof'); push(bw - 18, 'ring'); push(bw - 18, 'roof'); // the crown ring
  push(bw - 30, 'body', 8); push(bw - 28, 'roof');
  push(6, 'box', 3);
  while (out.length < H - 1) out.push({ w: (H - out.length) % 7 === 0 ? 6 : 2, role: (H - out.length) % 7 === 0 ? 'bar' : 'mast' });
  push(2, 'tip');
  return out.slice(0, H);
}

// ---- painting ---------------------------------------------------------------------------------------------------------

// Rows (bottom up, centred) to absolute spans at x0 over the horizon hz.
const spansOf = (rows, x0, bw, hz) => rows.map((o, i) => {
  const l = Math.floor((bw - o.w) / 2);
  return { y: hz - 1 - i, l: x0 + l, r: x0 + l + o.w - 1, role: o.role };
});

function paintTower(L, spans, ink, face) {
  for (const { y, l, r, role } of spans) for (let x = l; x <= r; x++) {
    let c = ink.body;
    if (role === 'ledge') c = ink.ledge;
    else if (role === 'roof' || role === 'bar') c = ink.cap;
    else if (role === 'box') c = x === l ? ink.lit : ink.dark;
    else if (role === 'mast') c = x === l ? ink.mast : ink.dark;
    else if (role === 'tip') c = 'f';
    else if (role === 'ring') c = x === l || x === r ? ink.dark : 'f';
    else if (x === l) c = ink.lit;
    else if (x === r && r - l >= 3) c = ink.dark;
    else face.set(`${x},${y}`, l);
    L.set(x, y, c);
  }
}

// Windows: whole 2x2 cells on the even grid, on a tower's plain facade, in columns every 4 px and rows every 4, placed
// with odds p(y). A floor of a tower is sometimes dark whole.
function windows(L, r, face, W, H, p) {
  const rowsDark = new Set();
  for (let y = 0; y < H - 1; y += 4) for (let x = 0; x < W - 1; x += 2) {
    const l = face.get(`${x},${y}`);
    if (l === undefined || ![1, 2].includes((((x - l) % 4) + 4) % 4)) continue;
    const floor = `${l},${y}`;
    if (!rowsDark.has(floor) && r() < 0.12) rowsDark.add(floor);
    if (rowsDark.has(floor) || r() >= p(y)) continue;
    const cell = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
    if (cell.every(([a, b]) => face.has(`${a},${b}`)) && L.get(x - 1, y) !== '.' && L.get(x + 2, y) !== '.') for (const [a, b] of cell) L.set(a, b, 'w');
  }
}

// A neon sign inset in a facade: a 1 px line of 'f' (vertical, or horizontal) on a dark frame one px round it, all of
// it on the facade (never on an edge column or the tower's bottom rows). Returns whether it fit.
function sign(L, face, x0, y0, len, vertical, ink) {
  const [w, h] = vertical ? [1, len] : [len, 1];
  const box = [];
  for (let y = y0 - 1; y <= y0 + h; y++) for (let x = x0 - 1; x <= x0 + w; x++) box.push([x, y]);
  if (!box.every(([x, y]) => face.has(`${x},${y}`))) return false;
  for (const [x, y] of box) { L.set(x, y, x >= x0 && x < x0 + w && y >= y0 && y < y0 + h ? 'f' : ink.frame); face.delete(`${x},${y}`); }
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

// A height for base bw at aspect 3.4..7.6, within the frame above the horizon.
const heightOf = (r, bw, max, lo = 3.4, span = 4.2) => Math.min(max, Math.round(bw * (lo + span * r())));

function city(name, seed) {
  const r = lcg(seed), [W, H] = SIZES[name], hz = HORIZON[name], ink = INK[name], L = new Layer(W, H);
  const face = new Map(), maxH = hz - 4;
  // below the horizon: the city's lower floors in the depths' shade, elevated roads across them (over the seam)
  L.fill(0, hz, W, H - hz, ink.band);
  if (ink.walk) for (let y = hz + 5; y < H; y += int(r, 7, 12)) L.fill(0, y, W, 1, ink.walk);
  let make, gap, signs = 0;
  if (name === 'far') {
    make = () => {
      const bw = int(r, 3, 10), h = heightOf(r, bw, maxH);
      return { bw, rows: bw <= 4 && r() < 0.6 ? needle(r, bw, Math.min(maxH, h + 10), false) : slab(r, bw, h, { masts: 0.6, lamps: 0 }) };
    };
    gap = () => int(r, 2, 10);
  } else if (name === 'mid') {
    const at = 8; // the arcology's place in the row
    make = i => {
      if (i === at) return { bw: 48, rows: arcology(48, 104), landmark: true };
      const bw = int(r, 6, 20), h = heightOf(r, bw, maxH);
      return { bw, rows: bw <= 6 && r() < 0.5 ? needle(r, 4, h, r() < 0.5) : slab(r, bw, h, { masts: 0.45, lamps: 0.4 }) };
    };
    gap = () => int(r, 2, 8);
    signs = 0.45;
  } else {
    make = () => {
      const bw = int(r, 14, 30), h = Math.min(maxH, Math.round(bw * (3.0 + 2.4 * r())));
      return { bw, rows: slab(r, bw, h, { masts: 0.5, lamps: 0.5 }) };
    };
    gap = () => int(r, 14, 46);
    signs = 0.7;
  }
  const placed = layout(W, hz, make, gap);
  for (const p of placed) {
    const spans = spansOf(p.rows, p.x0, p.bw, hz);
    paintTower(L, spans, ink, face);
    // its lower floors continue down below the horizon: the base width, lit edge, facade
    const { l: bl, r: br } = spans[0];
    for (let y = hz; y < H; y++) for (let x = bl; x <= br; x++) {
      if (L.get(x, y) === ink.walk && x !== bl) continue;
      const c = x === bl ? ink.lit : x === br && br - bl >= 3 ? ink.dark : ink.body;
      L.set(x, y, c); if (c === ink.body) face.set(`${x},${y}`, bl);
    }
    // a sign or two on the facade, high enough that a dark facade row stands under it (never the bottom rows)
    if (signs && (p.landmark || r() < signs)) {
      const body = spans.filter(s => s.role === 'body' && s.y < hz - 8 && s.r - s.l >= 6);
      for (let k = 0; k < (p.landmark ? 3 : 1 + (r() < 0.3 ? 1 : 0)); k++) {
        if (!body.length) break;
        const s = body[int(r, 0, body.length - 1)], vertical = r() < 0.6;
        const len = vertical ? int(r, name === 'near' ? 6 : 4, name === 'near' ? 12 : 8) : int(r, 3, Math.min(8, s.r - s.l - 4));
        const x0 = vertical ? pick(r, [s.l + 2, s.r - 2]) : s.l + 2 + int(r, 0, Math.max(0, s.r - s.l - 4 - len));
        sign(L, face, x0, vertical ? s.y - len + 1 : s.y, len, vertical, ink);
      }
    }
  }
  if (ink.walk) windows(L, r, face, W, H, y => (y >= hz ? 0.5 : y >= hz - 30 ? 0.5 : y >= hz - 60 ? 0.34 : 0.22));
  return L.rows();
}

// low: the ground grid under the city's feet: the floor in '1', the feet of far towers sinking into it in '2', the
// grid's thin lines in the dim slot '5': rows spaced wider toward the viewer, columns every 32 px (544 = 17 x 32, so
// the seam never cuts), thinned to every other or fourth px in the distance. Every pattern periodic in W.
function low(seed) {
  const r = lcg(seed), [W, H] = SIZES.low, L = new Layer(W, H);
  L.fill(0, 0, W, H, '1');
  const rows = [];
  for (let k = 1; ; k++) { const y = Math.round(2 + 0.95 * k * k); if (y >= H) break; rows.push(y); }
  // the distance thins a line: every px near, every other px past the third row, every fourth in the far rows
  const on = (y, t) => (y > 24 ? true : y > 10 ? t % 2 === 0 : t % 4 === 0);
  for (const y of rows) for (let x = 0; x < W; x++) if (on(y, x)) L.set(x, y, '5');
  for (let x = 0; x < W; x += 32) for (let y = rows[1]; y < H; y++) if (on(y, y)) L.set(x, y, '5');
  // the feet of the towers, dark over the grid's far rows
  for (let x = 6; x < W - 16;) {
    const bw = int(r, 3, 12), d = int(r, 4, 14);
    for (let y = 0; y < d; y++) for (let c = 0; c < bw; c++) if (y < d * 0.6 || ((x + c + y) & 1)) L.set(x + c, y, '2');
    x += bw + int(r, 2, 10);
  }
  return L.rows();
}

export default () => ({ far: city('far', 0xc7b0a), mid: city('mid', 0xc7b0b), near: city('near', 0xc7b0c), low: low(0xc7b0d) });
