// Vault 111's vista (ui/art/vault/vista.*): the dead wasteland over the vault (spec
// docs/superpowers/specs/2026-12-19-vista-design.md, phase 2 D17, D18, D19 row M; plan
// docs/superpowers/plans/2026-12-19-vista-art-vault.md). Our own wasteland, no copy of any game's look: a broken mesa
// line far off, a collapsed lattice power pylon (the landmark) and a ruined water tower in the middle distance, rocks,
// dead trees, a broken fence and a toppled pylon section close by, the cracked plain below. No city: the theme sets
// vista3d "terrain" (spec D21), so in 3D far, mid and near stand round the hall as relief (each column's silhouette, no
// tower contract); every line 4-connected, nothing floating. The sky: one veiled sun, low in the west, a dim disc in the
// lighter slot 5 behind bands of dust; it is the only light. No 'w', no 'f': in the relief a lit texel low in a column
// shows on the face of every cell that rises past it, a lit streak across the whole band (the shack's windows are dark
// holes, the barrel is cold). Seeded, so every run writes the same bytes. Every pattern that crosses the seam is periodic in the layer's width.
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

// A 1 px line (Bresenham, 4-connected: no pixel touches the next by a corner only), x wrapping (Layer.set); `c` a char
// or (x, y) => char.
function line(L, x0, y0, x1, y1, c) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  for (let e = dx + dy; ;) {
    L.set(x0, y0, typeof c === 'function' ? c(x0, y0) : c);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * e, stepX = e2 >= dy, stepY = e2 <= dx;
    if (stepX) { e += dy; x0 += sx; }
    if (stepX && stepY) L.set(x0, y0, typeof c === 'function' ? c(x0, y0) : c); // a diagonal step filled: 4-connected, so it holds as relief
    if (stepY) { e += dx; y0 += sy; }
  }
}
const thick = (L, x0, y0, x1, y1, c, c2 = c) => { line(L, x0, y0, x1, y1, c); line(L, x0 + 1, y0, x1 + 1, y1, c2); };

// A rock (a boulder, a rubble heap): an angular profile of a few straight facets, shaded lit on the west facets (the
// low sun), dark on the east ones, a lit rim along its top, a crack down its face.
function boulder(L, cx, base, rw, rh, ink, r) {
  const n = Math.max(3, Math.round(rw / 4)), pts = [[-rw, 0]];
  for (let i = 1; i < n; i++) { const t = i / n, x = -rw + 2 * rw * t; pts.push([Math.round(x), Math.round(rh * (0.55 + 0.45 * r()) * Math.sin(Math.PI * t) ** 0.6)]); }
  pts.push([rw, 0]);
  const hAt = dx => { for (let i = 0; i + 1 < pts.length; i++) { const [a, ha] = pts[i], [b, hb] = pts[i + 1]; if (dx >= a && dx <= b) return { h: Math.round(ha + ((hb - ha) * (dx - a)) / Math.max(1, b - a)), rise: hb >= ha }; } return { h: 0, rise: true }; };
  for (let dx = -rw; dx <= rw; dx++) {
    const { h, rise } = hAt(dx);
    for (let k = 0; k <= h; k++) L.set(cx + dx, base - k, k === h ? (rise ? ink.hi : ink.body) : rise ? ink.lit : k < h / 2 ? ink.dark : ink.body);
  }
  if (rw >= 5) { let x = cx + int(r, -2, 2); for (let k = Math.round(hAt(x - cx).h * 0.7); k > 0; k--) { L.set(x, base - k, ink.dark); if (r() < 0.4) x += r() < 0.5 ? -1 : 1; } }
}

// The ground below the horizon: a dark crust, speckled with stones (a hash, periodic in W).
const speck = (x, y, W) => { const h = Math.imul(((x % W) + W) % W, 374761393) ^ Math.imul(y, 668265263); return ((h ^ (h >>> 13)) >>> 0) % 23 === 0; };

// A dead tree: a twisted trunk forking into bare branches that fork again, shorter each time.
function tree(L, x0, base, H, r, c, cDark) {
  const branch = (x, y, ang, len, depth) => {
    const x1 = x + Math.cos(ang) * len, y1 = y - Math.sin(ang) * len;
    (depth === 0 ? thick : line)(L, x, y, x1, y1, depth === 0 ? c : c, depth === 0 ? cDark : c);
    if (depth >= 3 || len < 4) return;
    const n = depth === 0 ? 3 : 2;
    for (let i = 0; i < n; i++) branch(x1, y1, ang + (r() - 0.5) * 1.6 + (i - (n - 1) / 2) * 0.5, len * (0.5 + 0.2 * r()), depth + 1);
  };
  branch(x0, base, Math.PI / 2 + (r() - 0.5) * 0.3, H * 0.45, 0);
  L.set(x0 - 1, base, c); L.set(x0 + 2, base, c); // the root flare
}

// A lattice pylon in local coords (u across, v up from its foot), its members as segments; `fold`: from v = at, the
// head rotated by ang radians about the right leg (the carcass folded over), the left leg torn below the fold.
function pylonSegs(H, bw, { at = 1, ang = 0, tornLeft = false } = {}) {
  const waist = 0.55 * H, w0 = bw / 2, w1 = Math.max(2, bw * 0.13);
  const legX = (v, s) => s * (v <= waist ? w0 - (w0 - w1) * (v / waist) : w1 - 0.5 * (v - waist) / (H - waist));
  const segs = [], legs = [], panels = 7;
  for (let i = 0; i < panels; i++) {
    const v0 = (H * i) / panels, v1 = (H * (i + 1)) / panels;
    for (const s of [-1, 1]) legs.push({ a: [legX(v0, s), v0], b: [legX(v1, s), v1], leg: true, s });
    if (i < panels - 1) { // the X bracing of each panel
      segs.push({ a: [legX(v0, -1), v0], b: [legX(v1, 1), v1] }, { a: [legX(v0, 1), v0], b: [legX(v1, -1), v1] });
      segs.push({ a: [legX(v1, -1), v1], b: [legX(v1, 1), v1] });
    }
  }
  // two cross-arms near the head, each with its hangers (insulator strings)
  for (const [va, reach] of [[0.66 * H, bw * 0.75], [0.84 * H, bw * 0.55]]) {
    segs.push({ a: [-reach, va], b: [reach, va], arm: true }, { a: [-reach, va], b: [legX(va + 4, -1), va + 4] }, { a: [reach, va], b: [legX(va + 4, 1), va + 4] });
    for (const s of [-1, 1]) segs.push({ a: [s * reach, va], b: [s * reach, va - 4], hang: true });
  }
  const all = [...legs, ...segs];
  if (ang === 0) return all;
  const pivot = [legX(at, 1), at], rot = ([u, v]) => {
    if (v <= at) return [u, v];
    const du = u - pivot[0], dv = v - pivot[1], c = Math.cos(ang), s = Math.sin(ang);
    return [pivot[0] + du * c + dv * s, pivot[1] - du * s + dv * c];
  };
  return all.flatMap(g => {
    const lo = Math.min(g.a[1], g.b[1]), hi = Math.max(g.a[1], g.b[1]);
    if (tornLeft && g.leg && g.s < 0 && hi > at - H * 0.08 && lo < at + H * 0.15) return []; // the torn left leg
    if (lo < at && hi > at) return []; // a brace across the fold snapped
    return [{ ...g, a: rot(g.a), b: rot(g.b) }];
  });
}
function drawPylon(L, x0, base, segs, ink) {
  for (const g of segs) {
    const [ax, ay] = [x0 + g.a[0], base - g.a[1]], [bx, by] = [x0 + g.b[0], base - g.b[1]];
    if (g.leg) thick(L, ax, ay, bx, by, ink.lit, ink.body);
    else line(L, ax, ay, bx, by, g.arm ? ink.hi : ink.body);
  }
}

// ---- far: the broken mesa line ----------------------------------------------------------------------------------------

function far(seed) {
  const r = lcg(seed), [W, H] = SIZES.far, hz = HORIZON.far, L = new Layer(W, H);
  const roll = wrapNoise(r, W, 13), fine = wrapNoise(r, W, 61);
  const h = Array.from({ length: W }, (_, x) => Math.round(2 + 5 * roll(x) + 2 * fine(x)));
  // mesas and buttes: flat tops (a notch or two), steep eroded sides stepping down
  for (let x = 6; x < W - 40;) {
    const butte = r() < 0.3, top = butte ? int(r, 30, 52) : int(r, 16, 36), w = butte ? int(r, 6, 12) : int(r, 26, 70);
    const sideL = int(r, 4, 10), sideR = int(r, 6, 16);
    for (let i = -sideL; i < w + sideR; i++) {
      let v = i < 0 ? top * (1 - ((-i) / sideL) ** 0.7) : i >= w ? top * (1 - ((i - w + 1) / sideR) ** 0.6) : top;
      if (i >= 0 && i < w && (i + x) % 17 < 2 && !butte) v -= 2; // a notch in the rim
      v = Math.round(v + (i < 0 || i >= w ? (r() - 0.5) * 2 : 0));
      if (x + i >= 0 && x + i < W) h[x + i] = Math.max(h[x + i], v);
    }
    x += w + sideR + int(r, 10, 46);
  }
  for (let x = 0; x < W; x++) {
    for (let y = hz - h[x]; y < H; y++) L.set(x, y, '1');
    // the lit rim and the strata on a mesa face, the west edges catching the low sun
    const top = hz - h[x];
    if (h[x] > 6) { L.set(x, top, '2'); if (h[(x - 1 + W) % W] < h[x] - 1) for (let y = top; y < Math.min(hz, top + h[x] - h[(x - 1 + W) % W]); y++) L.set(x, y, '2'); }
    for (let y = top + 3; y < hz; y++) if ((y - top) % 6 === 0 && h[x] > 9 && (x * 7 + y) % 5 !== 0) L.set(x, y, '2');
  }
  // the plain at the foot of the mesas: a dusty band
  for (let x = 0; x < W; x++) for (let y = hz + 4; y < H; y += 7) if ((x + y) % 3 === 0) L.set(x, y, '2');
  return L.rows();
}

// ---- mid: the collapsed pylon, the water tower, the shack ---------------------------------------------------------------

const MID = { dark: '1', body: '2', lit: '3', hi: '4' };

function waterTower(L, x0, base, ink) {
  // four legs on a leaning frame (the near right leg buckled), braced; the tank leaning on them
  const lean = 0.22, legH = 38, top = base - legH, tl = x0 - 11, tr = x0 + 11;
  const shift = v => Math.round(v * lean); // the lean grows with height
  thick(L, x0 - 13, base, tl + shift(legH), top, ink.lit, ink.body);
  thick(L, x0 - 5, base, x0 - 4 + shift(legH), top, ink.body, ink.dark);
  thick(L, x0 + 5, base, x0 + 5 + shift(legH), top, ink.body, ink.dark);
  // the buckled leg: bent at mid height
  thick(L, x0 + 14, base, x0 + 17, base - 16, ink.lit, ink.body); thick(L, x0 + 17, base - 16, tr + shift(legH), top, ink.lit, ink.body);
  for (let k = 0; k < 3; k++) { // X bracing between the outer legs
    const ya = base - 4 - k * 11, yb = ya - 11;
    line(L, x0 - 13 + shift(base - ya), ya, x0 + 14 + shift(base - yb), yb, ink.dark);
    if (k !== 1) line(L, x0 + 14 + shift(base - ya), ya, x0 - 13 + shift(base - yb), yb, ink.dark);
  }
  // the tank: a drum with a cone roof, leaning, a hole torn in its side, a rust streak
  const tx = x0 + shift(legH), th = 20, tw = 34;
  for (let k = 0; k < th + 9; k++) {
    const y = top - k, off = Math.round(k * lean);
    const half = k < th ? tw / 2 : Math.max(1, Math.round((tw / 2) * (1 - (k - th) / 9)));
    for (let dx = -half; dx <= half; dx++) {
      const x = tx + off + dx, edge = dx <= -half + 1;
      let c = k < th ? (edge ? ink.lit : k % 7 === 0 ? ink.dark : dx > half - 4 ? ink.dark : ink.body) : edge || k === th ? ink.hi : ink.lit;
      L.set(x, y, c);
    }
  }
  for (let k = 5; k < 13; k++) for (let dx = 2; dx < 9 - Math.abs(k - 9); dx++) L.set(tx + Math.round(k * lean) + dx + 2, top - k, ink.dark); // the hole
  for (let k = 0; k < 14; k++) if (k % 3 !== 1) L.set(tx + Math.round(k * lean) - 9, top - k, ink.hi); // rust running down
  line(L, tx + 8, top + 1, tx + 3, base - 2, ink.dark); // a ladder hanging off
}

function shack(L, x0, base, ink, r) {
  // a roofless concrete box, its roof slab fallen in on a slant, two windows and a doorway, rubble at its foot
  const w = 36, h = 18;
  for (let i = 0; i < w; i++) {
    const roof = i < 14 ? h : h - Math.round((i - 14) * 0.45); // the broken wall line, stepping down
    for (let k = 0; k <= roof; k++) L.set(x0 + i, base - k, i === 0 ? ink.lit : k === roof ? ink.hi : i === w - 1 ? ink.dark : ink.body);
  }
  line(L, x0 + 2, base - h + 1, x0 + 30, base - 6, ink.dark); // the fallen slab inside
  // windows: dark empty holes, 2x2 on the even grid (absolute x, y even); unlit, nothing is lived in up here
  const y = base - 10 - ((base - 10) & 1);
  for (const dx of [5, 11]) { const x = x0 + dx + ((x0 + dx) & 1); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) L.set(x + a, y + b, ink.dark); }
  for (let k = 0; k < 8; k++) for (let i = 20; i < 24; i++) L.set(x0 + i, base - k, ink.dark); // the doorway
  for (let i = -4; i < w + 6; i++) { const k = Math.max(0, 2 - Math.abs(i - w) / 3) + (r() < 0.3 ? 1 : 0); for (let j = 0; j < k; j++) L.set(x0 + i, base - j, ink.lit); }
}

function mid(seed) {
  const r = lcg(seed), [W, H] = SIZES.mid, hz = HORIZON.mid, L = new Layer(W, H), ink = MID;
  // the ground: a low ridge of rubble mounds over the horizon, solid below
  const ridge = wrapNoise(r, W, 23), bump = wrapNoise(r, W, 89);
  for (let x = 0; x < W; x++) {
    const h = Math.max(0, Math.round(1 + 4 * ridge(x) ** 2 + 2 * bump(x)));
    for (let y = hz - h; y < H; y++) L.set(x, y, y === hz - h ? ink.lit : y < hz ? ink.body : speck(x, y, W) ? ink.body : ink.dark);
  }
  // the landmark: a great lattice pylon, folded over at two thirds of its height, the head hanging toward the ground
  drawPylon(L, 120, hz, pylonSegs(96, 30, { at: 58, ang: 2.3, tornLeft: true }), ink);
  // a second pylon far down the line, standing but headless
  drawPylon(L, 455, hz, pylonSegs(64, 18).filter(g => Math.max(g.a[1], g.b[1]) < 46), ink);
  waterTower(L, 300, hz, ink);
  shack(L, 196, hz, ink, r);
  // leaning poles, some with a cross-bar
  for (const [x, hgt, lean] of [[60, 34, 0.18], [372, 30, -0.3], [520, 26, 0.45]]) {
    thick(L, x, hz, x + hgt * lean, hz - hgt, ink.body, ink.dark);
    line(L, x + hgt * lean - 5, hz - hgt + 3, x + hgt * lean + 5, hz - hgt + 1, ink.lit);
  }
  // rubble heaps
  for (const x of [30, 170, 250, 400, 500]) boulder(L, x, hz - 1, int(r, 4, 9), int(r, 2, 5), ink, r);
  return L.rows();
}

// ---- near: rocks, dead trees, the fence, the toppled pylon -----------------------------------------------------------------

const NEAR = { dark: '2', body: '3', lit: '4', hi: '4' };

function near(seed) {
  const r = lcg(seed), [W, H] = SIZES.near, hz = HORIZON.near, L = new Layer(W, H), ink = NEAR;
  const roll = wrapNoise(r, W, 17), grain = wrapNoise(r, W, 131);
  for (let x = 0; x < W; x++) {
    const h = Math.round(2 + 6 * roll(x) ** 1.5 + 2 * grain(x));
    for (let y = hz - h; y < H; y++) L.set(x, y, y === hz - h ? ink.body : y < hz + 6 ? ink.dark : speck(x, y, W) ? ink.dark : '1');
  }
  // the toppled pylon section: a lattice lying on its side, half sunk in the dust
  drawPylon(L, 70, hz - 3, pylonSegs(70, 18, { at: 0.5, ang: 1.42 }).filter(g => Math.max(g.a[1], g.b[1]) < 60), { dark: '2', body: '2', lit: '3', hi: '4' });
  // boulders, big and small
  for (const [x, rw, rh] of [[40, 16, 14], [214, 22, 20], [250, 9, 7], [420, 13, 11], [590, 26, 18], [622, 8, 6]]) boulder(L, x, hz - 1, rw, rh, ink, r);
  // dead trees
  for (const [x, h] of [[160, 72], [470, 94], [540, 50]]) tree(L, x, hz - 2, h, r, ink.dark, '1');
  // the broken fence: leaning posts, the wire sagging between them, one span down
  const posts = [300, 318, 337, 355, 373, 391];
  posts.forEach((x, i) => { const lean = (i % 3) - 1; thick(L, x, hz - 1, x + lean * 2, hz - 22 + (i === 3 ? 8 : 0), ink.body, ink.dark); });
  for (let i = 0; i < posts.length - 1; i++) for (const y0 of [-19, -12]) {
    if (i === 2 && y0 === -19) continue; // a strand snapped
    const a = posts[i], b = posts[i + 1];
    const sag = x => hz + y0 + Math.round((i === 3 ? 7 : 3) * Math.sin((Math.PI * (x - a)) / (b - a)));
    for (let x = a; x < b; x++) line(L, x, sag(x), x + 1, sag(x + 1), '2'); // from post to post, 4-connected
  }
  // a rusted barrel, cold
  const bx = 444;
  for (let k = 0; k < 10; k++) for (let dx = 0; dx < 7; dx++) L.set(bx + dx, hz - 2 - k, dx === 0 ? ink.lit : k % 4 === 2 ? ink.dark : dx > 4 ? ink.dark : ink.body);
  return L.rows();
}

// ---- low: the cracked plain ------------------------------------------------------------------------------------------------

function low(seed) {
  const r = lcg(seed), [W, H] = SIZES.low, L = new Layer(W, H);
  L.fill(0, 0, W, H, '1');
  // cracks: random walks branching across the dried crust, wider apart near the top (the plain recedes)
  for (let n = 0; n < 70; n++) {
    let x = int(r, 0, W - 1), y = int(r, 0, H - 1), dir = r() * Math.PI;
    const len = int(r, 8, 30);
    for (let k = 0; k < len; k++) {
      L.set(Math.round(x), Math.round(y), '2');
      dir += (r() - 0.5) * 0.9;
      x += Math.cos(dir) * 1.4; y += Math.sin(dir) * 0.6 * (0.4 + y / H); // flattened: the plain seen at a low angle
      if (y < 0 || y >= H) break;
    }
  }
  // dust drifts: thin periodic bands
  for (const [y0, amp, k] of [[12, 2, 3], [34, 3, 5]]) for (let x = 0; x < W; x++) {
    const y = y0 + Math.round(amp * Math.sin((2 * Math.PI * k * x) / W));
    if ((x >> 2) % 3) L.set(x, y, '2');
  }
  return L.rows();
}

// ---- the sky: the veiled sun ------------------------------------------------------------------------------------------------

// A disc in slot 5, ringed by a halo in slot 6 (dithered, thinning outward), crossed by bands of dust that hide it
// (clear rows, where the sky shows through) and dim it (slot 6 across the disc).
function veiledSun(R, halo) {
  const d = 2 * halo + 1;
  return Array.from({ length: d }, (_, j) => Array.from({ length: d }, (_, i) => {
    const x = i - halo, y = j - halo, q = Math.hypot(x, y), band = Math.floor((y + halo + 3) / 4) % 3;
    if (q <= R) return band === 1 && Math.abs(y) < R - 2 ? '6' : y > R * 0.55 && (x + y) % 2 ? '6' : '5';
    if (q <= halo && band !== 1) return (x + y) % 2 === 0 && (q < (R + halo) / 2 || (x * y) % 3 === 0) ? '6' : '.';
    return '.';
  }).join(''));
}

export const sky = {
  frames: { 'sky sun': veiledSun(17, 27) },
  anchors: { 'sky sun': { x: 0.78, up: 96, az: 250, el: 11, hours: 'day' } }, // a sun: never drawn at night (B9)
};

export default () => ({ far: far(0x111f1), mid: mid(0x111f2), near: near(0x111f3), low: low(0x111f4) });
