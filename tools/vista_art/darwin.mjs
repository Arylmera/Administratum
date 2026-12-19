// Darwin's vista (ui/art/darwin/vista.*): a wild volcanic coast at dusk, the voyage's landfall (spec
// docs/superpowers/specs/2026-12-19-vista-design.md, phase 2 D18, D19 row N, D21; plan
// docs/superpowers/plans/2026-12-19-vista-art-darwin.md). Our own coast, no copy of any game's look: far islands and an
// old cone, the volcano (the landmark) with a faint glow in its crater and a plume leaning downwind, jungle ridges on its
// flanks, a square-rigged ship standing offshore on the horizon; close by, jungle-topped sea cliffs, a great tree, palms
// and sea stacks in the surf; the sea below. No city: the theme sets vista3d "terrain" (spec D21), so every layer is
// drawn as solid relief: a continuous ground, 4-connected (no pixel joined to the rest by a corner only), nothing
// floating but the smoke ('s', clear in 3D: the plume shows in 2D only). The sky: a thin moon, low in the east. Windows
// ('w') only on the ship's stern, whole 2x2 cells on the even grid; the only fire ('f') a few pixels on the crater
// floor. No relief cell in 3D shows either on a face or a roof (a throwaway probe over terrainOf counted 0: the cells
// that span them pick the higher rims and masts); the glow reaches 3D through the cone landmark
// (tools/vista39_art/darwin.mjs). Any 'w' or 'f' added here: check the relief again.
// Seeded, so every run writes the same bytes. Every pattern that crosses the seam is periodic in the layer's width.
import { SIZES, HORIZON, lcg, int, Layer } from './kit.mjs';

// ---- helpers ----------------------------------------------------------------------------------------------------------

// A periodic value noise in [0, 1]: n control points round the width, cosine-interpolated, so it tiles.
function wrapNoise(r, W, n) {
  const v = Array.from({ length: n }, () => r());
  return x => {
    const t = (((x / W) * n) % n + n) % n, i = Math.floor(t), f = (1 - Math.cos((t - i) * Math.PI)) / 2;
    return v[i] * (1 - f) + v[(i + 1) % n] * f;
  };
}

// A hash in [0, 1) of a cell, periodic in W along x.
const hash = (x, y, W) => { const h = Math.imul(((x % W) + W) % W, 374761393) ^ Math.imul(y, 668265263) ^ 0x5bd1e995; return (((h ^ (h >>> 13)) * 1274126177) >>> 0) / 2 ** 32; };

// A 1 px line (Bresenham, 4-connected: a diagonal step is filled), x wrapping (Layer.set).
function line(L, x0, y0, x1, y1, c) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  for (let e = dx + dy; ;) {
    L.set(x0, y0, c);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * e, stepX = e2 >= dy, stepY = e2 <= dx;
    if (stepX) { e += dy; x0 += sx; }
    if (stepX && stepY) L.set(x0, y0, c);
    if (stepY) { e += dx; y0 += sy; }
  }
}
const thick = (L, x0, y0, x1, y1, c, c2 = c) => { line(L, x0, y0, x1, y1, c); line(L, x0 + 1, y0, x1 + 1, y1, c2); };

// Fill each column from its height down to the bottom of the frame: the ground. `h(x)` rows above the horizon,
// `paint(x, y, top)` the char.
function ground(L, hz, h, paint) {
  for (let x = 0; x < L.W; x++) { const top = hz - h(x); for (let y = top; y < L.H; y++) L.set(x, y, paint(x, y, top)); }
}

// A canopy crown: a half disc of radius rad standing on row base, lit on its west (upper left) rim.
function crown(L, cx, base, rad, ink) {
  for (let dy = 0; dy <= rad; dy++) {
    const w = Math.round(Math.sqrt(rad * rad - dy * dy));
    for (let dx = -w; dx <= w; dx++) {
      const rim = dy === rad || Math.abs(dx) === w;
      L.set(cx + dx, base - dy, rim && dx <= 0 ? ink.lit : dx > w / 3 && dy < rad * 0.6 ? ink.dark : ink.body);
    }
  }
}

// A palm: a curved trunk (two px wide) from (x0, base) bending by `lean` columns over its height, then fronds drooping
// from its head; every frond a 4-connected line from the head, so nothing floats.
function palm(L, x0, base, H, lean, ink) {
  let px = x0, py = base;
  for (let k = 0; k <= H; k++) {
    const t = k / H, x = Math.round(x0 + lean * t * t), y = base - k;
    L.set(x, y, ink.body); L.set(x + 1, y, ink.dark);
    if (x !== px) L.set(x, py, ink.body); // a step across: 4-connected
    px = x; py = y;
  }
  const hx = Math.round(x0 + lean), hy = base - H;
  for (const [ang, len] of [[0.15, 15], [0.75, 12], [1.6, 8], [2.4, 12], [3.0, 15], [-0.4, 11], [3.55, 11]]) {
    // a frond rises from the head, then droops: two segments
    const mx = hx + Math.cos(ang) * len * 0.55, my = hy - Math.sin(ang) * len * 0.55 - 2;
    const ex = hx + Math.cos(ang) * len, ey = hy - Math.sin(ang) * len * 0.3 + len * 0.35;
    thick(L, hx, hy, mx, my, ink.body, ink.dark); line(L, mx, my, ex, ey, ink.body);
  }
  L.fill(hx - 1, hy, 3, 2, ink.dark); // the nuts under the head
}

// ---- far: islands and an old cone ----------------------------------------------------------------------------------------

function far(seed) {
  const r = lcg(seed), [W, H] = SIZES.far, hz = HORIZON.far, L = new Layer(W, H);
  const roll = wrapNoise(r, W, 11), fine = wrapNoise(r, W, 53);
  const h = Array.from({ length: W }, (_, x) => 1 + 3 * roll(x) + fine(x));
  const add = (cx, R, Hh, p) => { for (let dx = -R; dx <= R; dx++) { const x = ((cx + dx) % W + W) % W; h[x] = Math.max(h[x], Hh * (1 - Math.abs(dx) / R) ** p); } };
  // headlands and islands, rounded
  for (const [cx, R, Hh] of [[40, 46, 16], [120, 30, 11], [196, 38, 20], [380, 34, 13]]) add(cx, R, Hh, 0.8);
  // the old cone: steep concave flanks, its top broken off flat
  add(300, 74, 46, 1.4);
  for (let dx = -5; dx <= 5; dx++) h[300 + dx] = Math.min(h[300 + dx], 38 + Math.abs(dx) * 0.3);
  const hh = h.map(v => Math.round(v + 0.6 * fine(v * 7)));
  ground(L, hz, x => hh[x], (x, y, top) => {
    if (y >= hz) return (y - hz) % 5 === 2 && hash(x >> 2, y, W) < 0.35 ? '2' : '1'; // the sea, a few long glints
    const west = hh[x] > hh[(x - 1 + W) % W] || hh[(x + 1) % W] < hh[x] - 1;
    return y === top || (west && y < top + 3 && hh[x] > 8) ? '2' : (y - top) % 7 === 5 && hh[x] > 18 && hash(x, y, W) < 0.6 ? '2' : '1';
  });
  return L.rows();
}

// ---- mid: the volcano, the jungle ridges, the ship ------------------------------------------------------------------------

const MID = { dark: '1', body: '2', lit: '3', hi: '4' };
export const VOLCANO = { x: 206, h: 92, R: 150 };

function ship(L, x0, base, ink) {
  // a square-rigged ship heading west (bow at x0), standing on the horizon: hull, three masts, tiers of square sails
  // with a gap under each yard, a jib on the forestay
  const len = 46, deck = i => (i > 36 ? 7 : 5);
  for (let i = 0; i < len; i++) {
    const keel = i < 5 ? 5 - i : 0, top = deck(i);
    for (let k = keel; k <= top; k++) L.set(x0 + i, base - 1 - k, k === top || k === 3 ? ink.body : ink.dark);
  }
  // the stern windows: 2x2 cells on the even grid (absolute x, y even)
  const wy = base - 6 - ((base - 6) & 1);
  for (const dx of [38, 42]) { const x = x0 + dx + ((x0 + dx) & 1); L.fill(x, wy, 2, 2, 'w'); }
  // the masts (foremast, mainmast, mizzen) and their sails, widest at the bottom; the mast shows through each sail
  const masts = [[10, 30], [22, 34], [34, 26]];
  for (const [mi, mh] of masts) {
    const mx = x0 + mi, foot = base - 1 - deck(mi), top = foot - mh;
    for (let y = top; y <= foot; y++) L.set(mx, y, ink.dark);
    let y = top + 2;
    for (const [w, hh] of [[2, 4], [3, 5], [4, 7], [5, 7]].slice(mh < 30 ? 1 : 0)) {
      if (y + hh > foot - 3) break;
      for (let j = 0; j < hh; j++) {
        const belly = j > 0 && j < hh - 1 ? 1 : 0; // the sail bellies out a column at mid height
        for (let dx = -w - belly; dx <= w + belly; dx++) if (dx) L.set(mx + dx, y + j, dx === -w - belly ? ink.hi : j === 0 ? ink.body : ink.lit);
      }
      y += hh + 1; // the gap under the next yard: only the mast
    }
  }
  // the bowsprit, the forestay from the foremast's head to its tip, and the jib along the stay
  const fx = x0 + masts[0][0], ftop = base - 1 - deck(masts[0][0]) - masts[0][1], tipX = x0 - 12, tipY = base - 1 - deck(0) - 5;
  line(L, x0, base - 1 - deck(0), tipX, tipY, ink.dark);
  line(L, fx, ftop, tipX, tipY, ink.dark);
  for (let y = ftop + 6; y < tipY - 1; y++) {
    const xs = Math.round(fx + ((tipX - fx) * (y - ftop)) / (tipY - ftop));
    for (let x = xs + 1; x <= Math.min(xs + 5, fx - 3); x++) L.set(x, y, x === xs + 1 ? ink.hi : ink.lit);
  }
  line(L, x0 + masts[1][0], base - 1 - deck(masts[1][0]) - masts[1][1], x0 + len - 1, base - 1 - deck(len - 1), ink.dark); // a stay to the stern
}

function mid(seed) {
  const r = lcg(seed), [W, H] = SIZES.mid, hz = HORIZON.mid, L = new Layer(W, H), ink = MID;
  const ridge = wrapNoise(r, W, 19), bump = wrapNoise(r, W, 97);
  const { x: vx, h: vh, R } = VOLCANO;
  const sea = x => x >= 448 && x < 536; // open water around the ship, beaches at either end
  const shore = x => (x >= 436 && x < 448 ? (448 - x) / 12 : x >= 536 ? (x - 536) / 8 : 1);
  const cone = dx => {
    const a = Math.abs(dx);
    if (a >= R) return 0;
    let v = vh * (1 - a / R) ** 1.5;
    const cap = vh - 7;
    if (v > cap) v = cap;
    if (a < 9) v = cap - Math.round(4 * (1 - a / 9)); // the crater's dip between its two rims
    return v;
  };
  const jungle = x => (sea(x) ? 0 : Math.max(0, (5 + 14 * ridge(x) ** 1.4 + 3 * bump(x)) * shore(x)));
  const h = Array.from({ length: W }, (_, x) => Math.round(Math.max(cone(x - vx), jungle(x))));
  ground(L, hz, x => h[x], (x, y, top) => {
    if (y >= hz) return (y - hz) % 6 === 1 && hash(x >> 3, y, W) < 0.3 ? ink.body : ink.dark; // the sea
    const dx = x - vx, k = y - top;
    if (cone(dx) >= jungle(x) && hz - y > 30 + 8 * bump(x)) {
      // bare ash and lava rock above the jungle: the west flank lit, the east in shadow, dithered across the ridge line
      // (gullies drawn after)
      const grit = hash(x, y, W), side = dx + 10 * (grit - 0.5);
      if (k === 0) return side < 0 ? ink.hi : ink.body;
      if (side < -4) return k < 2 || grit < 0.08 ? ink.lit : ink.body;
      if (side > 4) return grit < 0.1 ? ink.body : ink.dark;
      return (x + y) % 2 ? ink.body : ink.dark;
    }
    // jungle: the canopy's rim, its body, its shade
    return k === 0 ? ink.lit : k < 4 && hash(x, y, W) < 0.3 ? ink.lit : hash(x, y, W) < 0.25 ? ink.dark : ink.body;
  });
  // gullies: from under the rim down the flank, wandering, each with a lit lip on its west side (the low sun)
  for (const s of [-1, 1]) for (let g = 0; g < 7; g++) {
    let dx = s * (12 + g * 9 + int(r, 0, 5)), y = hz - Math.round(cone(dx)) + int(r, 2, 6);
    const len = int(r, 18, 46);
    for (let k = 0; k < len && y < hz - 2; k++) {
      if (L.get(vx + dx, y) === '.') break;
      L.set(vx + dx, y, ink.dark); if (s < 0 && L.get(vx + dx - 1, y) !== '.') L.set(vx + dx - 1, y, ink.lit);
      y++; if (r() < 0.45) { const nx = dx + s; L.set(vx + nx, y - 1, ink.dark); dx = nx; } // a step out: 4-connected
    }
  }
  // the crowns of the jungle along the ridges and up the volcano's lower flanks
  for (let x = 0; x < W; x += 0) {
    const top = h[((x % W) + W) % W];
    if (top > 2 && top <= 36 && !sea(x)) crown(L, x, hz - top + 1, int(r, 2, 5), ink);
    x += int(r, 4, 9);
  }
  // the glow on the crater floor: a few px on the floor's top row, a dark row under it (it never lights a column)
  const floor = hz - Math.round(cone(0));
  for (let dx = -3; dx <= 3; dx++) { L.set(vx + dx, floor, 'f'); L.set(vx + dx, floor + 1, ink.dark); }
  L.set(vx - 1, floor - 1, 'f'); L.set(vx + 1, floor - 1, 'f');
  // the plume: out of the crater, leaning east downwind, widening and thinning as it rises
  for (let y = floor - 2; y >= 0; y--) {
    const t = (floor - 2 - y) / (floor - 2), cx = vx + 46 * t ** 1.6, w = 3 + 24 * t;
    for (let x = Math.floor(cx - w); x <= Math.ceil(cx + w); x++) {
      const q = Math.abs(x - cx) / w, keep = q < 0.45 - 0.25 * t || hash(x, y, W) < (1 - q) * (0.9 - 0.6 * t);
      if (keep && L.get(x, y) === '.') L.set(x, y, 's');
    }
  }
  ship(L, 474, hz, ink);
  return L.rows();
}

// ---- near: cliffs, jungle, the great tree, palms, sea stacks -------------------------------------------------------------

const NEAR = { dark: '2', body: '3', lit: '4', hi: '4' };

function stack(L, cx, base, w, Hh, r, ink) {
  // a sea stack: an eroded rock pillar, wider at its foot, a wave-cut notch just over the sea, a rounded broken top, its
  // west edge lit, strata running part way across; a tuft of scrub on top
  const top = base - Hh, lean = (r() - 0.5) * 4, strata = new Set();
  for (let y = base - 4; y > top + 4; y -= int(r, 5, 11)) strata.add(y);
  let edgeL = 0, edgeR = 0;
  for (let y = top; y <= base; y++) {
    const t = (base - y) / Hh; // 0 at the sea, 1 at the top
    if ((y & 1) === 0) { edgeL = int(r, -1, 1); edgeR = int(r, -1, 1); } // rough sides, two rows a step
    let half = (w / 2) * (1.25 - 0.5 * t);
    if (t > 0.85) half *= Math.sqrt(Math.max(0.08, (1 - t) / 0.15)); // the rounded top
    if (base - y >= 2 && base - y <= 4) half -= 1; // the notch the waves cut
    const c = cx + Math.round(lean * t), l = Math.round(c - half) + edgeL, rr = Math.round(c + half) + edgeR;
    for (let x = l; x <= rr; x++) {
      const across = (x - l) / Math.max(1, rr - l);
      L.set(x, y, x === l ? ink.lit : strata.has(y) && across > 0.15 && across < 0.8 ? '1' : across > 0.62 ? ink.dark : ink.body);
    }
  }
  for (let i = 0; i < 2; i++) crown(L, cx + Math.round(lean) - 2 + i * 4, top + 1, int(r, 2, 3), { dark: '2', body: '2', lit: ink.body });
}

function near(seed) {
  const r = lcg(seed), [W, H] = SIZES.near, hz = HORIZON.near, L = new Layer(W, H);
  const roll = wrapNoise(r, W, 23), grain = wrapNoise(r, W, 151);
  // the headland across the seam (x 566 .. 672 + 150): cliffs to the sea at either end, jungle on top
  const cliff = x => { const u = ((x - 566) % W + W) % W; return u <= 256 ? u : -1; };
  const cliffH = x => {
    const u = cliff(x);
    if (u < 0) return 1 + Math.round(1.5 * grain(x)); // the surf line
    const edge = Math.min(u, 256 - u); // the cliff walls: near vertical, a ledge or two
    // the top: rounded hills, lower toward the cliff walls, so the volcano shows over it
    const body = (22 + 22 * roll(x) ** 1.3 + 3 * grain(x)) * (0.55 + 0.45 * Math.min(1, edge / 48));
    return Math.round(edge < 3 ? body * (0.55 + 0.15 * edge) : edge < 6 ? body * 0.95 : body);
  };
  const h = Array.from({ length: W }, (_, x) => cliffH(x));
  ground(L, hz, x => h[x], (x, y, top) => {
    const k = y - top, inCliff = cliff(x) >= 0;
    if (!inCliff) return y >= hz + 2 && (y - hz) % 5 === 0 && hash(x >> 2, y, W) < 0.4 ? '2' : y < hz + 2 && hash(x, y, W) < 0.5 ? '2' : '1'; // the sea and its surf
    if (k < 5) return k === 0 ? NEAR.body : hash(x, y, W) < 0.3 ? NEAR.body : NEAR.dark; // the jungle's edge on top
    const u = cliff(x), face = y >= hz ? '' : u < 7 ? 'w' : u > 256 - 7 ? 'e' : '';
    if (face === 'e') return '1'; // the east-facing wall at the headland's start, in shadow
    if (face === 'w') return (y + x) % 3 ? NEAR.body : NEAR.lit; // the west wall at its end catches the last light
    return (y - top) % 9 === 6 && hash(x, y, W) < 0.7 ? '1' : y > hz ? '1' : hash(x, y >> 1, W) < 0.12 ? NEAR.body : NEAR.dark;
  });
  // the canopy on the headland: crowns of all sizes
  for (let u = 4; u < 252; u += int(r, 4, 9)) {
    const x = 566 + u, edge = Math.min(u, 256 - u);
    crown(L, x, hz - h[x % W] + 1, int(r, 3, edge < 20 ? 6 : 10), NEAR);
    if (r() < 0.12 && edge > 24) { // an emergent tree over the canopy: a bare bole, a crown of its own
      const bh = int(r, 10, 18), base = hz - h[x % W] - 2;
      for (let k = 0; k < bh; k++) { L.set(x, base - k, NEAR.dark); L.set(x + 1, base - k, '1'); }
      crown(L, x, base - bh + 2, int(r, 6, 9), NEAR);
    }
  }
  // the great tree on the headland: buttressed trunk, an umbrella crown in three tiers
  const tx = 40, tb = hz - h[tx] + 2;
  for (let k = 0; k < 50; k++) { const w = k < 6 ? 6 - k : 2; for (let dx = -w - 1; dx <= w + 1; dx++) L.set(tx + dx, tb - k, dx < 0 ? NEAR.body : NEAR.dark); }
  for (const [dx, dy, rw, rh] of [[0, 50, 30, 8], [-14, 44, 16, 6], [16, 44, 18, 6], [2, 58, 18, 6]]) {
    for (let j = 0; j <= rh; j++) {
      const w = Math.round(rw * Math.sqrt(1 - (j / (rh + 1)) ** 2));
      for (let i = -w; i <= w; i++) L.set(tx + dx + i, tb - dy - j, j === rh || (i === -w && j > 0) ? NEAR.lit : j < 2 ? '1' : hash(tx + i, j, W) < 0.2 ? '1' : NEAR.body);
    }
  }
  for (const [dx, ex] of [[-1, -16], [1, 18]]) line(L, tx + dx, tb - 38, tx + ex, tb - 46, NEAR.dark); // limbs up into the crown
  // palms leaning out over the cliff edges and on a rocky islet
  palm(L, 148, hz - h[148] + 1, 30, 14, NEAR);
  palm(L, 574, hz - h[574] + 1, 34, -16, NEAR);
  palm(L, 122, hz - h[122] + 1, 24, 6, NEAR);
  // a low rocky islet with two palms
  for (let dx = -16; dx <= 16; dx++) { const t = Math.round(10 * (1 - (dx / 17) ** 2)); for (let k = 0; k <= t; k++) L.set(386 + dx, hz - k, k === t ? NEAR.body : dx < -8 && k > t - 3 ? NEAR.lit : NEAR.dark); }
  palm(L, 380, hz - 9, 26, -9, NEAR); palm(L, 392, hz - 9, 20, 8, NEAR);
  // the sea stacks, the tallest out by the headland's end
  for (const [cx, w, hh] of [[236, 16, 54], [272, 9, 30], [488, 22, 72], [516, 8, 22]]) stack(L, cx, hz, w, hh, r, NEAR);
  return L.rows();
}

// ---- low: the sea ------------------------------------------------------------------------------------------------------------

function low(seed) {
  const r = lcg(seed), [W, H] = SIZES.low, L = new Layer(W, H);
  L.fill(0, 0, W, H, '1');
  // swells: short dashes, longer and further apart toward the bottom (closer), each a row of one run
  for (let y = 1; y < H; y += 2 + Math.floor(y / 14)) {
    const len = 3 + Math.floor(y / 6), gap = 14 + y;
    const off = int(r, 0, gap - 1);
    for (let x = off; x < W + off; x += gap + int(r, 0, 6)) if (x + len < W + off) for (let i = 0; i < len; i++) L.set(x + i, y, '2');
  }
  return L.rows();
}

// ---- the sky: a thin moon -----------------------------------------------------------------------------------------------------

// A crescent: a disc of radius R in slot 5 less a disc offset up and to the right; the earthshine on the rest of the disc
// a sparse dither of slot 6.
function crescent(R) {
  const d = 2 * R + 3, c = R + 1;
  return Array.from({ length: d }, (_, j) => Array.from({ length: d }, (_, i) => {
    const x = i - c, y = j - c, q = Math.hypot(x, y), cut = Math.hypot(x - R * 0.45, y + R * 0.2);
    if (q > R + 0.3) return '.';
    if (cut > R * 0.92) return '5';
    if (cut > R * 0.8) return '6';
    return (x + y) % 3 === 0 && (x * y) % 2 === 0 ? '6' : '.';
  }).join(''));
}

export const sky = {
  frames: { 'sky moon': crescent(12) },
  anchors: { 'sky moon': { x: 0.9, up: 104, az: 110, el: 12 } },
};

export default () => ({ far: far(0xda1f1), mid: mid(0xda1f2), near: near(0xda1f3), low: low(0xda1f4) });
