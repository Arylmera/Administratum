// Sunset Drive's vista (ui/art/synth/vista.*): a coast road at a smoggy dusk under a striped setting sun (spec
// docs/superpowers/specs/2026-12-19-vista-design.md, phase 2 D18, D19 row K; plan
// docs/superpowers/plans/2026-12-19-vista-art-synth.md). far: wireframe mountains, one range of overlapping
// peaks, the wire in the dim magenta slot '5'. mid: low city blocks, palm silhouettes and the
// landmark, a tall hotel under a rooftop sign. near: big palms, a motel, a diner with a pole sign, street lamps. low:
// the road toward the horizon over a perspective grid. The sky: the sun, banded in slots '6' and '7', low behind the
// mountains, and sparse stars. In 3D the world is relief (vista3d "terrain", round three D24): far, mid and near stand
// round the hall as rings of columns, so each layer is one continuous line (far a range of overlapping peaks, mid a
// line of mesas, near a line of dunes, the shapes standing on it), nothing floating (reliefCheck, before writing; the
// same contract in ui/art.test.mjs). Shapes are still drawn one span per row (Shape.check). Lit things ('f': signs,
// lamps) stand high on a dark row. Windows are whole 2x2 cells on the even grid (the lit hash's cell, ui/vista.js). Seeded,
// so every run writes the same bytes. The layout idea (shapes left to right, the leftover split at the seam) follows
// tools/vista_art/cyber.mjs.
import { SIZES, HORIZON, lcg, int } from './kit.mjs';

// The chars of each part, per layer. F marks a plain facade until the window pass turns it to windows or body.
const INK = {
  far: { body: '1', wire: '5' },
  mid: { body: '2', lit: '3', dark: '1', cap: '4', palm: '1', rib: '2', frame: '1' },
  near: { body: '3', lit: '4', dark: '2', cap: '4', palm: '1', rib: '2', frame: '1' },
};

// ---- a shape: a small grid drawn bottom up, blitted on the horizon ---------------------------------------------------
class Shape {
  constructor(w, h) { this.w = w; this.h = h; this.px = Array.from({ length: h }, () => Array(w).fill('.')); }
  set(x, z, c) { if (x >= 0 && x < this.w && z >= 0 && z < this.h) this.px[this.h - 1 - z][x] = c; }
  get(x, z) { return x >= 0 && x < this.w && z >= 0 && z < this.h ? this.px[this.h - 1 - z][x] : '.'; }
  span(l, r, z, c) { for (let x = l; x <= r; x++) this.set(x, z, c); }
  // the 3D contract on its own: one span per row, a solid base row
  check(what) {
    this.px.forEach((row, y) => {
      const s = row.join('').replace(/^\.+|\.+$/g, '');
      if (s.includes('.')) throw new Error(`${what}: row ${this.h - 1 - y} is not one span`);
    });
    if (this.px[this.h - 1].every(c => c === '.')) throw new Error(`${what}: no base row`);
  }
}

// A block: a facade bw wide and h tall, its left edge lit, its right edge dark, a cap row on top, sometimes a rooftop
// box. The facade is 'F' (windows later).
function block(r, ink, bw, h, { box = 0.5 } = {}) {
  const hasBox = bw >= 12 && r() < box, bx = hasBox ? Math.max(4, Math.round(bw * (0.25 + 0.25 * r()))) : 0, bh = hasBox ? int(r, 2, 3) : 0;
  const S = new Shape(bw, h + bh);
  for (let z = 0; z < h - 1; z++) for (let x = 0; x < bw; x++) S.set(x, z, x === 0 ? ink.lit : x === bw - 1 ? ink.dark : 'F');
  S.span(0, bw - 1, h - 1, ink.cap);
  if (hasBox) { const a = int(r, 2, bw - bx - 2); for (let z = h; z < h + bh; z++) S.span(a, a + bx - 1, z, z === h + bh - 1 ? ink.cap : ink.dark); }
  return S;
}

// A palm: a trunk tw wide and th tall leaning one way, under a crown cw wide whose every row is one span (in 3D the
// crown is a stack of tiers). The crown's rows: a ragged fan, widest just above the trunk's top; midribs in `rib`
// radiate from its heart. Dark, a silhouette.
function palm(r, ink, tw, th, cw) {
  const lean = (r() < 0.5 ? -1 : 1) * (0.15 + 0.25 * r()) * th, offs = [];
  for (let i = 0; i < th; i++) offs.push(Math.round(lean * (i / th) ** 2));
  const prof = [0.62, 1, 0.74, 0.92, 0.52, 0.66, 0.3, 0.14]; // the crown's rows, bottom up, a share of cw: long and short fronds by turns
  const ch = Math.max(6, Math.round(cw * 0.4)), rows = [];
  for (let j = 0; j < ch; j++) {
    const f = prof[Math.min(prof.length - 1, Math.floor((j / ch) * prof.length))];
    const w = Math.max(2, Math.round(cw * f) - int(r, 0, 2)), sh = int(r, -2, 2);
    rows.push([-Math.floor(w / 2) + sh, Math.ceil(w / 2) - 1 + sh]);
  }
  const top = offs[th - 1], cx = top + Math.floor(tw / 2);
  const lo = Math.min(...offs, ...rows.map(([a]) => cx + a)), hi = Math.max(...offs.map(o => o + tw - 1), ...rows.map(([, b]) => cx + b));
  const S = new Shape(hi - lo + 1, th - 1 + ch);
  for (let i = 0; i < th - 1; i++) { S.span(offs[i] - lo, offs[i] + tw - 1 - lo, i, ink.palm); if (i % 3 === 1) S.set(offs[i] - lo + (lean < 0 ? tw - 1 : 0), i, ink.rib); }
  rows.forEach(([a, b], j) => S.span(cx + a - lo, cx + b - lo, th - 1 + j, ink.palm));
  // the midribs: lines from the heart (just above the trunk) out to the crown's edge
  const hx = cx - lo, hz = th + 1;
  for (const [dx, dz] of [[-1, 0.15], [1, 0.1], [-0.8, 0.55], [0.85, 0.5], [-0.3, 1], [0.35, 0.95], [-1, -0.2], [1, -0.25]]) {
    for (let t = 1; t < cw; t++) {
      const x = Math.round(hx + dx * t * 0.5), z = Math.round(hz + dz * t * 0.5);
      if (S.get(x, z) === '.' || S.get(x + Math.sign(dx), z) === '.') break; // stop one short of the edge
      S.set(x, z, ink.rib);
    }
  }
  return S;
}

// A street lamp: a pole 2 px, an arm along its top row, the lamp ('f') inside the arm's row at its end.
function lamp(r, ink, h) {
  const arm = int(r, 5, 7), left = r() < 0.5, S = new Shape(arm + 2, h);
  const px = left ? arm : 0;
  for (let z = 0; z < h - 1; z++) S.span(px, px + 1, z, z === 0 ? ink.palm : ink.dark);
  S.span(0, arm + 1, h - 1, ink.dark);
  S.span(left ? 0 : arm, left ? 1 : arm + 1, h - 1, 'f');
  return S;
}

// A sign board: a dark frame round a row of lit dots ('f', a dot a letter, 3 apart, a gap between words) on a
// short neck over the roof. Returns the rows to add on top of a roof bw wide: neck, then board.
function signBoard(S, x0, z0, bw, ink, letters) {
  const nw = Math.max(2, Math.round(bw * 0.2)), nx = x0 + Math.floor((bw - nw) / 2);
  S.span(nx, nx + nw - 1, z0, ink.dark); S.span(nx, nx + nw - 1, z0 + 1, ink.dark);
  const z1 = z0 + 2;
  for (let z = z1; z < z1 + 5; z++) S.span(x0, x0 + bw - 1, z, ink.frame);
  let x = x0 + 2;
  for (const n of letters) { for (let k = 0; k < n && x + 1 < x0 + bw - 2; k++, x += 3) { S.set(x + (k % 2), z1 + 2, 'f'); } x += 2; }
  return z1 + 5;
}

// The landmark (mid only): a tall hotel. A podium, a curved-cornered shaft banded every sixth floor, a setback crown,
// the rooftop sign (the hotel's name in lit dots on a dark board), a mast with a light on its tip; a vertical sign
// on the shaft's front, inset on a dark frame, high above the podium.
function hotel(ink) {
  const W = 40, H = 104, S = new Shape(W, H), fac = (l, r, z) => { for (let x = l; x <= r; x++) S.set(x, z, x === l ? ink.lit : x === r ? ink.dark : 'F'); };
  for (let z = 0; z < 9; z++) fac(0, W - 1, z);
  S.span(0, W - 1, 9, ink.cap);
  for (let z = 10; z < 76; z++) { const c = (z - 10) % 6 === 5; if (c) S.span(4, W - 5, z, ink.dark); else fac(4, W - 5, z); }
  S.span(4, W - 5, 76, ink.cap);
  for (let z = 77; z < 84; z++) fac(8, W - 9, z);
  S.span(7, W - 8, 84, ink.cap);
  const top = signBoard(S, 6, 85, W - 12, ink, [5, 3]);
  for (let z = top; z < H - 1; z++) S.span(19, 20, z, (z - top) % 5 === 4 ? ink.cap : ink.dark);
  S.span(19, 20, H - 1, 'f');
  // the vertical sign: a 1 px line of 'f' on a dark frame, on the shaft (rows 40..62)
  for (let z = 39; z <= 63; z++) S.span(29, 31, z, ink.frame);
  for (let z = 40; z <= 62; z++) S.set(30, z, (z - 40) % 4 === 3 ? ink.frame : 'f');
  return S;
}

// A diner (near): a long low block, a band of glass windows, a pole sign beside its roof: a 2 px pole from the roof up,
// a lit board on top.
function diner(r, ink, bw) {
  const h = int(r, 12, 16), S = new Shape(bw, h + 16);
  for (let z = 0; z < h - 1; z++) for (let x = 0; x < bw; x++) S.set(x, z, x === 0 ? ink.lit : x === bw - 1 ? ink.dark : z >= 4 && z < h - 3 ? 'F' : ink.body);
  S.span(0, bw - 1, h - 1, ink.cap);
  const px = int(r, 4, bw - 16);
  for (let z = h; z < h + 8; z++) S.span(px + 6, px + 7, z, ink.dark);
  signBoard(S, px, h + 6, 14, ink, [3]);
  // trim the empty rows on top
  return trim(S);
}

// A periodic value noise in [0, 1]: n control points round the width, cosine-interpolated, so it tiles (the idea from
// tools/vista_art/vault.mjs).
function wrapNoise(r, W, n) {
  const v = Array.from({ length: n }, () => r());
  return x => {
    const t = (((x / W) * n) % n + n) % n, i = Math.floor(t), f = (1 - Math.cos((t - i) * Math.PI)) / 2;
    return v[i] * (1 - f) + v[(i + 1) % n] * f;
  };
}

// The ground line under a layer's shapes (the relief's continuous base, spec D24): mid a line of mesas (flat tops,
// sides stepped every 2 rows) over a low rolling floor, near a line of dunes; every column at least 3 rows, periodic in
// W. Returns each column's height in rows over the horizon.
function groundOf(name, r, W) {
  const roll = wrapNoise(r, W, name === 'mid' ? 11 : 9), fine = wrapNoise(r, W, name === 'mid' ? 47 : 37);
  const h = Array.from({ length: W }, (_, x) => Math.round(3 + (name === 'mid' ? 4 : 8) * roll(x) + 3 * fine(x)));
  if (name === 'mid') for (let x = int(r, 0, 20); x < W + 20;) {
    const top = int(r, 10, 22), w = int(r, 24, 70), sl = int(r, 3, 8), sr = int(r, 3, 8);
    for (let i = -2 * sl; i < w + 2 * sr; i++) {
      const d = i < 0 ? -i : i >= w ? i - w + 1 : 0, s = i < 0 ? sl : sr, v = d ? top - 2 * Math.ceil(d / 2) * (top / (2 * s)) : top;
      const k = ((x + i) % W + W) % W;
      h[k] = Math.max(h[k], Math.round(v));
    }
    x += w + 2 * sr + int(r, 12, 40);
  }
  return h;
}

const trim = S => { while (S.px[0].every(c => c === '.')) { S.px.shift(); S.h--; } return S; };

// ---- painting --------------------------------------------------------------------------------------------------------

// Shapes left to right from x 2, a gap of gap() between; none cut by the seam, then all shifted so the leftover splits
// evenly at the seam.
function layout(W, make, gap) {
  const placed = [];
  for (let x = 2, i = 0; ; i++) {
    const s = make(i);
    if (x + s.w - 1 > W - 3) { if (s.landmark) continue; break; }
    placed.push({ s, x });
    x += s.w + gap();
  }
  const end = placed.at(-1).x + placed.at(-1).s.w - 1, shift = Math.floor((W - 3 - end) / 2);
  return placed.map(p => ({ ...p, x: p.x + shift }));
}

// Windows: the facade's 'F' cells, whole 2x2 on the even grid, in columns every 4 px and rows every 4, with odds p(y);
// a floor sometimes dark whole. The rest of the facade turns to body.
function windows(L, r, ink, W, H, p) {
  const at = (x, y) => (y >= 0 && y < H && x >= 0 && x < W ? L[y][x] : '.');
  for (let y = 0; y < H - 1; y += 2) {
    const dark = r() < 0.15;
    for (let x = 0; x < W - 1; x += 2) {
      const cell = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
      if (dark || y % 4 || x % 4 === 0 || !cell.every(([a, b]) => at(a, b) === 'F') || at(x - 1, y) === '.' || at(x + 2, y) === '.') continue;
      if (r() < p(y)) for (const [a, b] of cell) L[b][a] = 'w';
    }
  }
  for (const row of L) for (let x = 0; x < W; x++) if (row[x] === 'F') row[x] = ink.body;
}

function scene(name, seed) {
  const r = lcg(seed), [W, H] = SIZES[name], hz = HORIZON[name], ink = INK[name];
  const L = Array.from({ length: H }, (_, y) => Array(W).fill(y >= hz ? ink.dark : '.'));
  // the ground line first, the shapes over it: in 3D the ring never breaks between two shapes
  const gh = groundOf(name, lcg(seed ^ 0x9e37), W), rock = name === 'mid' ? ink.dark : ink.dark, rim = name === 'mid' ? ink.lit : ink.body;
  gh.forEach((g, x) => { for (let k = 0; k < g; k++) L[hz - 1 - k][x] = k === g - 1 ? rim : rock; });
  let make, gap;
  if (name === 'mid') {
    const at = 6;
    make = i => {
      if (i === at) return Object.assign(hotel(ink), { landmark: true });
      const k = r();
      if (k < 0.42) return palm(r, ink, 2, int(r, 22, 46), int(r, 12, 18));
      return block(r, ink, int(r, 10, 26), int(r, 10, 30));
    };
    gap = () => int(r, 2, 9);
  } else {
    make = () => {
      const k = r();
      if (k < 0.34) return palm(r, ink, int(r, 3, 4), int(r, 38, 66), int(r, 28, 38));
      if (k < 0.5) return lamp(r, ink, int(r, 30, 42));
      if (k < 0.75) return diner(r, ink, int(r, 30, 44));
      return block(r, ink, int(r, 36, 58), int(r, 14, 24), { box: 0.7 });
    };
    gap = () => int(r, 6, 30);
  }
  for (const { s, x } of layout(W, make, gap)) {
    s.check(`${name} shape at ${x}`);
    for (let z = 0; z < s.h; z++) for (let i = 0; i < s.w; i++) { const c = s.get(i, z); if (c !== '.') L[hz - 1 - z][x + i] = c; }
    // a block's lower floors continue below the horizon (its base row's width): facade over the dark ground
    const base = [...Array(s.w).keys()].filter(i => s.get(i, 0) === 'F' || s.get(i, 0) === ink.body);
    if (base.length > 4) for (let y = hz; y < Math.min(H, hz + 14); y++) for (const i of base) L[y][x + i] = 'F';
  }
  windows(L, r, ink, W, H, name === 'near' ? (y => (y >= hz - 12 ? 0.34 : 0.26)) : (y => (y >= hz - 12 ? 0.5 : 0.36)));
  return L.map(row => row.join(''));
}

// far: wireframe mountains, one continuous range (spec D24: in 3D a ring of relief, so no column is clear): a rolling
// foothill line, periodic in W, under peaks whose column profiles rise by random steps to the summit and fall after it,
// overlapping (the higher wins), placed round the seam too. The wire in '5': the ridge (each column's top), contour rows
// every 7 px (dotted), and spurs from each summit down the slopes, never above the ridge.
function far(seed) {
  const r = lcg(seed), [W, H] = SIZES.far, hz = HORIZON.far, ink = INK.far, mod = x => ((x % W) + W) % W;
  const L = Array.from({ length: H }, (_, y) => Array(W).fill(y >= hz ? ink.body : '.'));
  const roll = wrapNoise(r, W, 9), fine = wrapNoise(r, W, 41);
  const top = Array.from({ length: W }, (_, x) => Math.round(8 + 12 * roll(x) + 4 * fine(x)));
  const peaks = [];
  for (let x = int(r, 0, 12); x < W;) {
    const bw = int(r, 40, 76), h = Math.min(hz - 6, int(r, Math.round(bw * 0.7), Math.round(bw * 1.25))), pk = int(r, Math.round(bw * 0.35), Math.round(bw * 0.65)), hs = Array(bw).fill(0);
    const side = (n, dir) => { let v = h; for (let k = 0; k < n; k++) { hs[pk + dir * k] = Math.max(1, Math.round(v)); v -= (h / n) * (0.4 + 1.2 * r()); } };
    side(pk + 1, -1); side(bw - pk, 1);
    for (let k = pk - 1; k >= 0; k--) hs[k] = Math.max(1, Math.min(hs[k], hs[k + 1]));
    for (let k = pk + 1; k < bw; k++) hs[k] = Math.max(1, Math.min(hs[k], hs[k - 1]));
    hs.forEach((v, i) => { const c = mod(x + i); top[c] = Math.max(top[c], v); });
    peaks.push({ x, bw, h, pk });
    x += Math.round(bw * (0.45 + 0.35 * r()));
  }
  for (let x = 0; x < W; x++) { for (let y = hz - top[x]; y < hz; y++) L[y][x] = ink.body; L[hz - top[x]][x] = ink.wire; }
  // contours, dotted, under the ridge
  for (let y = hz - 7; y > 0; y -= 7) for (let x = 0; x < W; x += 2) if (top[x] > hz - y + 1) L[y][x] = ink.wire;
  // spurs: from each summit down toward its feet, only where the summit's own slope is the ridge's
  for (const p of peaks) for (const t of [0.12, 0.38, 0.64, 0.9].slice(0, int(r, 2, 4))) {
    const bx = Math.round(t * (p.bw - 1));
    for (let k = 0; k <= p.h; k++) {
      const c = mod(p.x + Math.round(p.pk + (bx - p.pk) * (k / p.h))), y = hz - p.h + k;
      if (y < hz && y > hz - top[c]) L[y][c] = ink.wire;
    }
  }
  return L.map(row => row.join(''));
}

// low: the road toward the horizon, once a tile, under a perspective grid. Ground '1', the road '2' widening toward
// the viewer, its edges and the grid's rows and rays in '5' (thinned in the distance), the centre line's dashes in '4',
// longer toward the viewer. The rays stop short of the seam, so the tile meets itself.
function low() {
  const [W, H] = SIZES.low, cx = W / 2, L = Array.from({ length: H }, () => Array(W).fill('1'));
  const on = (y, t) => (y > 24 ? true : y > 10 ? t % 2 === 0 : t % 4 === 0);
  const half = y => 1.5 + y * 1.25;
  for (let y = 0; y < H; y++) for (let x = Math.ceil(cx - half(y)); x <= Math.floor(cx + half(y)); x++) L[y][x] = '2';
  // the grid's rows, outside the road, spaced wider toward the viewer
  for (let k = 1; ; k++) { const y = Math.round(1 + 0.9 * k * k); if (y >= H) break; for (let x = 0; x < W; x++) if (L[y][x] === '1' && on(y, x)) L[y][x] = '5'; }
  // the rays from the vanishing point above the road, outside it
  for (const t of [2.2, 3.4, 5, 7.2, 10.5, 15]) for (const s of [-1, 1]) for (let y = 0; y < H; y++) {
    const x = Math.round(cx + s * t * (y + 3));
    if (Math.abs(x - cx) > W / 2 - 8) break;
    if (L[y][x] === '1' && on(y, y)) L[y][x] = '5';
  }
  // the road's edges, and its centre dashes
  for (let y = 1; y < H; y++) {
    for (const x of [Math.ceil(cx - half(y)), Math.floor(cx + half(y))]) L[y][x] = '5';
    if (Math.floor(240 / (y + 4)) % 2 === 0) { const w = y > 40 ? 2 : 1; for (let k = 0; k < w; k++) L[y][Math.round(cx) - (w > 1 ? 1 : 0) + k] = '4'; }
  }
  return L.map(row => row.join(''));
}

// ---- the sky: the setting sun, banded: its upper part slot '6' (amber), its lower slot '7' (rose), cut by clear bands
// that thicken toward the bottom. Low, its foot behind the mountains (up 30). In 3D at az 330 (behind the hall from the default yaw 0.55) and el 8:
// its lower half enters the frame at pitch 0.2 (the top ray +8.6°); no sky body shows at the default pitch 0.75. ----------------------------------
function sun(R) {
  const d = 2 * R + 1, rows = [];
  // the bands: from just below the centre, each gap a row thicker, each bar a row thinner
  const gaps = new Set();
  for (let y = Math.round(R * 0.15), g = 1, b = 6; y < R; y += g + b, g++, b = Math.max(2, b - 1)) for (let k = 0; k < g; k++) gaps.add(y + b + k);
  for (let j = 0; j < d; j++) {
    const y = j - R; let row = '';
    for (let i = 0; i < d; i++) {
      const x = i - R;
      row += Math.hypot(x, y) > R + 0.3 || gaps.has(y) ? '.' : y < R * 0.2 ? '6' : '7';
    }
    rows.push(row);
  }
  return rows;
}

export const sky = {
  frames: { 'sky sun': sun(28) },
  anchors: { 'sky sun': { x: 0.58, up: 30, az: 330, el: 8 }, stars: { density: 0.0012 } },
};

// The relief contract (vista3d "terrain", spec D21, D24): in 3D each column above the horizon stands as its silhouette
// round the hall, so a clear column is a hole in the ring and an inked texel with clear under it all the way down
// stands as a full column anyway. Checked before anything is written: every column above the horizon inked, every
// inked texel 4-connected to the horizon row (0 floating pixels), the two seam columns' heights within 3 rows.
export function reliefCheck(name, rows, hz) {
  const W = rows[0].length, ink = (x, y) => y >= 0 && y < hz && x >= 0 && x < W && rows[y][x] !== '.';
  const height = x => { let y = 0; while (y < hz && rows[y][x] === '.') y++; return hz - y; };
  for (let x = 0; x < W; x++) if (!height(x)) throw new Error(`synth ${name}: column ${x} clear above the horizon (a hole in the relief)`);
  if (Math.abs(height(0) - height(W - 1)) > 3) throw new Error(`synth ${name}: the seam columns ${height(0)} and ${height(W - 1)} rows high`);
  const seen = new Set(), todo = [];
  for (let x = 0; x < W; x++) if (ink(x, hz - 1)) { seen.add((hz - 1) * W + x); todo.push([x, hz - 1]); }
  while (todo.length) {
    const [x, y] = todo.pop();
    for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (ink(a, b) && !seen.has(b * W + a)) { seen.add(b * W + a); todo.push([a, b]); }
  }
  for (let y = 0; y < hz; y++) for (let x = 0; x < W; x++) if (ink(x, y) && !seen.has(y * W + x)) throw new Error(`synth ${name}: the texel at ${x},${y} floats (not 4-connected to the horizon row)`);
}

export default () => {
  const out = { far: far(0x5d01), mid: scene('mid', 0x5d02), near: scene('near', 0x5d03), low: low() };
  for (const n of ['far', 'mid', 'near']) reliefCheck(n, out[n], HORIZON[n]);
  return out;
};
