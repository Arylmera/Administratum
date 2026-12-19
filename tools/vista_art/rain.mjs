// Rain City's vista (ui/art/rain/vista.*): the lower levels' city in the rain, at a blue-green smoggy dusk (spec
// docs/superpowers/specs/2026-12-19-vista-design.md, phase 2 D18, D19 row I; plan
// docs/superpowers/plans/2026-12-19-vista-art-rain.md). Tall wet slab towers with setbacks, roof masts and dense window
// grids; a few vertical signs ('f', always lit: a narrow strip inset in a dark frame on a facade, never on a tower's
// bottom rows); on mid only, the landmark: a megatower crowned by a ring under a beaconed antenna; on near, landing
// pads cantilevered off a tower's side, a flyer parked against the shaft on each, its nose light 'f'; rain streaks in
// 's' (clear in 3D) in the sky part of near. The 3D view extrudes far, mid and near into towers (ui/art.test.mjs
// towersOf): every tower a separate run above the horizon, 2 clear columns apart, on one base, one span per row.
// Windows are whole 2x2 cells on the even grid. Seeded, so every run writes the same bytes.
// Helpers spansOf, windows and layout are copied from tools/vista_art/tier2.mjs (paint adapted), so its bytes never
// move with this world.
import { SIZES, HORIZON, lcg, int, pick, Layer } from './kit.mjs';

// The chars of each part, per layer: far and low two shades and no window, mid and near four.
const INK = {
  far: { body: '1', lit: '1', dark: '1', ledge: '2', cap: '2', band: '1' },
  mid: { body: '2', lit: '3', dark: '1', ledge: '3', cap: '4', band: '1', walk: '2', frame: '1' },
  near: { body: '3', lit: '4', dark: '2', ledge: '4', cap: '4', band: '1', walk: '3', frame: '1', deck: '4', girder: '2', hull: '2', keel: '1', canopy: '4' },
};

// ---- silhouettes: rows bottom up, each { w, role } (centred on the base bw) or { l, r, role } (offset) ----------------

// A slab tower: a plain wet shaft in one to three setbacks, a ledge at each, a flat roof with a plant box or a mast.
function slab(r, bw, H) {
  const out = [], push = (w, role) => out.push({ w: Math.max(2, w), role });
  const nt = H > 70 ? 3 : H > 36 ? 2 : 1, roof = Math.min(14, Math.max(4, Math.round(H * 0.12)));
  let w = bw;
  for (let t = 0; t < nt; t++) {
    const h = t === nt - 1 ? H - roof - out.length : Math.round((H - roof) * [0.55, 0.3][t] * (nt === 2 ? 1.25 : 1));
    for (let i = 0; i < h - 1; i++) push(w, (out.length + 1) % 16 === 0 ? 'ledge' : 'body');
    push(w, 'ledge');
    w = Math.max(4, w - 2 * int(r, 1, Math.max(1, Math.floor(bw / 6))));
  }
  const top = pick(r, ['mast', 'box', 'mast', 'twin']);
  if (top === 'box') { const bx = Math.max(2, w - 4); for (let i = 0; i < 3; i++) push(bx, 'dark'); push(bx, 'cap'); }
  while (out.length < H - 1 && top !== 'box') push(2, out.length % 5 === 0 ? 'cap' : 'dark'); // a mast, banded
  while (out.length < H) push(2, 'dark');
  return out.slice(0, H);
}

// The landmark (mid only): the megatower. A podium, a long ribbed shaft in two setbacks, the crown ring standing out
// round it, a tapering spire and an antenna with its beacon ('f' inside a dark row, so it stays a small light).
function megatower(bw, H) {
  const out = [], push = (w, role, pat) => out.push({ w, role, pat });
  for (let i = 0; i < 9; i++) push(bw, i === 8 ? 'cap' : 'body');
  for (let i = 0; out.length < H * 0.62; i++) push(bw - 8, i % 14 === 13 ? 'ledge' : 'body');
  push(bw - 6, 'ledge');
  while (out.length < H * 0.74) push(bw - 12, 'body');
  push(bw - 10, 'ledge');
  while (out.length < H * 0.8) push(bw - 16, 'body');
  // the crown: a ring standing out on dark brackets
  push(bw - 14, 'dark'); push(bw - 6, 'cap'); push(bw - 6, 'ledge'); push(bw - 12, 'dark'); push(bw - 12, 'dark'); push(bw - 6, 'cap');
  push(bw - 16, 'body'); push(bw - 18, 'body'); push(bw - 18, 'body');
  let w = bw - 20;
  while (out.length < H - 9) { push(w, 'body'); if (out.length % 4 === 0 && w > 4) w -= 2; }
  push(6, 'cap');
  while (out.length < H - 3) push(2, 'dark');
  push(4, 'beacon', '1ff1'); push(2, 'dark'); push(2, 'dark');
  return out.slice(0, H);
}

// A near tower with a landing pad: a thin deck cantilevered off one side on a corbel, a flyer parked against the
// shaft on it (a hull, a canopy, a keel), its nose light 'f' at the outer tip.
function padded(r, bw, H, side) {
  const rows = slab(r, bw, H);
  const at = Math.round(H * (0.45 + 0.25 * r())), L = int(r, 16, 22), hull = int(r, 12, 15), out = [];
  for (let i = 0; i < rows.length; i++) {
    const { w, role } = rows[i], l = Math.floor((bw - w) / 2), rr = l + w - 1;
    let ext = 0, rl = role;
    if (i === at) { ext = L; rl = 'deck'; }
    else if (i === at - 1) { ext = L - 1; rl = 'girder'; }
    else if (i === at - 2) { ext = 3; rl = 'girder'; } // a short corbel (a brace would fill to a wedge: one span a row)
    else if (i > at && i <= at + 5) { // the flyer: a keel, the hull tapering to its nose, the canopy, a tail fin at the shaft
      ext = [0, hull - 2, hull, hull - 1, hull - 5, 3][i - at]; rl = ['', 'keel', 'hull', 'hull', 'canopy', 'keel'][i - at];
    }
    const o = { role: rl, shaft: [l, rr] };
    if (ext > 0) Object.assign(o, side > 0 ? { l, r: rr + ext } : { l: l - ext, r: rr });
    else Object.assign(o, { l, r: rr });
    if (i === at + 2) o.nose = side > 0 ? rr + hull : l - hull; // the light, on the hull's tip, its widest row
    out.push(o);
  }
  return out;
}

// ---- painting ---------------------------------------------------------------------------------------------------------

const spansOf = (rows, x0, bw, hz) => rows.map((o, i) => {
  const [l, r] = o.l !== undefined ? [o.l, o.r] : [Math.floor((bw - o.w) / 2), Math.floor((bw - o.w) / 2) + o.w - 1];
  return { y: hz - 1 - i, l: x0 + l, r: x0 + r, role: o.role, pat: o.pat, nose: o.nose !== undefined ? x0 + o.nose : undefined, shaft: o.shaft ? [x0 + o.shaft[0], x0 + o.shaft[1]] : [x0 + l, x0 + r] };
});

function paintTower(L, spans, ink, face) {
  for (const { y, l, r, role, pat, shaft, nose } of spans) for (let x = l; x <= r; x++) {
    if (pat) { L.set(x, y, pat[x - l] === 'f' ? 'f' : ink.dark); continue; }
    const inShaft = x >= shaft[0] && x <= shaft[1];
    let c = ink.body;
    if (!inShaft) c = ink[role] ?? ink.dark;
    else if (role === 'ledge' || role === 'cap' || role === 'deck') c = ink[role === 'deck' ? 'ledge' : role];
    else if (role === 'dark') c = ink.dark;
    else if (x === shaft[0]) c = ink.lit;
    else if (x === shaft[1] && shaft[1] - shaft[0] >= 3) c = ink.dark;
    else if (role === 'body' || role === 'girder' || role === 'keel' || role === 'hull' || role === 'canopy') face.set(`${x},${y}`, shaft[0]);
    if (x === nose) c = 'f';
    L.set(x, y, c);
  }
}

// Windows: whole 2x2 cells on the even grid, on a tower's plain facade, in columns every 4 px and rows every 4 (a
// slab's regular grid), with odds p(y). A floor of a tower is sometimes dark whole.
function windows(L, r, face, cells, p) {
  const rowsDark = new Set();
  for (const [x, y] of cells) {
    const l = face.get(`${x},${y}`);
    if (l === undefined || x % 2 || y % 4 || ![1, 2].includes((((x - l) % 4) + 4) % 4)) continue;
    const floor = `${l},${y}`;
    if (!rowsDark.has(floor) && r() < 0.12) rowsDark.add(floor);
    if (rowsDark.has(floor) || r() >= p(y)) continue;
    const ok = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].every(([a, b]) => face.has(`${a},${b}`)) && L.get(x - 1, y) !== '.' && L.get(x + 2, y) !== '.';
    if (ok) for (const [a, b] of [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]]) L.set(a, b, 'w');
  }
}

// A vertical sign on a facade: a strip of 'f' two px wide inside a dark frame, broken every third row (the glyphs),
// inset from the tower's edges, from row yTop down n rows. Only where the frame lies wholly on the tower's facade;
// it takes the facade out of the window grid. Only where the tower is solid two px round the frame (ledges allowed).
// Returns whether it was hung.
function sign(L, face, x0, yTop, n) {
  for (let y = yTop - 2; y <= yTop + n + 1; y++) for (let x = x0 - 2; x <= x0 + 5; x++) if (L.get(x, y) === '.' || L.get(x, y) === 'f') return false;
  for (let y = yTop - 1; y <= yTop + n; y++) for (let x = x0 - 1; x <= x0 + 4; x++) face.delete(`${x},${y}`);
  for (let y = yTop; y < yTop + n; y++) for (let x = x0; x < x0 + 4; x++) {
    const edge = x === x0 || x === x0 + 3 || y === yTop || y === yTop + n - 1;
    L.set(x, y, edge || (y - yTop) % 3 === 0 ? '1' : 'f');
  }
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

// A height for base bw at aspect lo..hi, within the frame above the horizon.
const heightOf = (r, bw, max, lo = 3.4, hi = 7.6) => Math.min(max, Math.round(bw * (lo + (hi - lo) * r())));

function city(name, seed) {
  const r = lcg(seed), [W, H] = SIZES[name], hz = HORIZON[name], ink = INK[name], L = new Layer(W, H);
  const face = new Map(), maxH = hz - 4;
  L.fill(0, hz, W, H - hz, ink.band);
  if (ink.walk) for (let y = hz + 6; y < H; y += int(r, 9, 15)) L.fill(0, y, W, 1, ink.walk); // the walkways between the levels
  let make, gap;
  if (name === 'far') {
    make = () => { const bw = int(r, 4, 10); return { bw, rows: slab(r, bw, heightOf(r, bw, maxH, 4, 9)) }; };
    gap = () => int(r, 2, 12);
  } else if (name === 'mid') {
    const at = 8; // the megatower's place in the row
    make = i => {
      if (i === at) return { bw: 30, rows: megatower(30, 106), landmark: true };
      const bw = int(r, 8, 18);
      return { bw, rows: slab(r, bw, heightOf(r, bw, maxH - 26, 2.2, 6.4)) }; // well under the megatower
    };
    gap = () => int(r, 2, 8);
  } else {
    make = i => {
      const bw = int(r, 14, 24), h = Math.min(maxH, Math.round(bw * (3.6 + 2.4 * r())));
      if (i % 2 === 0) return { bw, rows: padded(r, bw, h, i % 4 === 0 ? 1 : -1) };
      return { bw, rows: slab(r, bw, h) };
    };
    gap = () => int(r, 16, 44);
  }
  const placed = layout(W, hz, make, gap);
  for (const p of placed) {
    const spans = spansOf(p.rows, p.x0, p.bw, hz);
    paintTower(L, spans, ink, face);
    const base = spans[0]; // its shaft continues down into the smog
    for (let y = hz; y < H; y++) for (let x = base.shaft[0]; x <= base.shaft[1]; x++) {
      const c = x === base.shaft[0] ? ink.lit : ink.body;
      if (L.get(x, y) === ink.walk && x !== base.shaft[0]) continue;
      L.set(x, y, c); if (c === ink.body) face.set(`${x},${y}`, base.shaft[0]);
    }
  }
  if (name === 'mid') { // the signs: few, on the wider towers, never on a tower's bottom rows
    let hung = 0;
    for (const p of placed) {
      if (hung >= 6 || p.landmark || p.bw < 10 || r() < 0.35) continue;
      const spans = spansOf(p.rows, p.x0, p.bw, hz), top = spans.findLast(s => s.r - s.l + 1 >= 10)?.y;
      if (top === undefined || hz - top < 30) continue;
      const n = int(r, 9, 16), yTop = int(r, top + 3, Math.max(top + 3, hz - 14 - n)), s = spans.find(o => o.y === yTop - 2);
      if (s && sign(L, face, r() < 0.5 ? s.l + 2 : s.r - 5, yTop, n)) hung++;
    }
  }
  if (ink.walk) {
    const cells = [];
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) cells.push([x, y]);
    windows(L, r, face, cells, y => (y >= hz ? 0.5 : y >= hz - 30 ? 0.62 : 0.42));
  }
  if (name === 'near') rain(L, r, hz);
  return L.rows();
}

// Rain: thin vertical streaks in 's' (smoke's colour, clear in 3D), sparse, in the sky part only, never touching a
// tower (they read as rain against the sky, not as a stain on a facade).
function rain(L, r, hz) {
  for (let k = 0; k < 150; k++) {
    const x = int(r, 1, L.W - 2), y0 = int(r, 0, hz - 12), n = int(r, 3, 7);
    let ok = true;
    for (let y = y0 - 1; y <= y0 + n; y++) for (const dx of [-1, 0, 1]) if (L.get(x + dx, y) !== '.') ok = false;
    if (ok) for (let y = y0; y < y0 + n; y++) L.set(x, y, 's');
  }
}

// low: the smog over the street levels, the lower blocks fading into it. Two shades; every pattern periodic in W.
function low(seed) {
  const r = lcg(seed), [W, H] = SIZES.low, L = new Layer(W, H);
  L.fill(0, 0, W, H, '1');
  for (let x = 3; x < W - 8;) { // block bodies sinking into the smog, dithered out in 2x2 cells as they go down
    const bw = int(r, 5, 16), d = int(r, 18, 56);
    for (let y = 0; y < d; y++) for (let c = 0; c < bw; c++) if (y < d * 0.45 || ((x + c) >> 1) % 2 === ((y >> 1) % 2)) L.set(x + c, y, '2');
    x += bw + int(r, 2, 10);
  }
  for (const [y0, amp, k] of [[18, 2, 4], [36, 3, 2], [54, 2, 8]]) for (let x = 0; x < W; x++) { // the smog's crests
    const e = y0 + Math.round(amp * Math.sin((2 * Math.PI * k * x) / W) + 1.5 * Math.sin((2 * Math.PI * 3 * k * x) / W));
    L.set(x, e, '2');
    for (let y = e + 1; y < e + 6; y++) L.set(x, y, '1');
  }
  return L.rows();
}

export default () => ({ far: city('far', 0x7a1c0), mid: city('mid', 0x7a1c1), near: city('near', 0x7a1c2), low: low(0x7a1c3) });
