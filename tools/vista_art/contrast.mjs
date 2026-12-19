// Ordo Hereticus's vista (ui/art/contrast/vista.*; spec docs/superpowers/specs/2026-12-19-vista-design.md, phase 2
// D18, D19 row E): the country of the witch hunt at dusk. far: smoke columns, scaffold towers, gibbets, watchtowers lost
// in the smog. mid: a grim walled town, narrow gabled houses, watchtowers, a chapel, merlons on the wall top, two pyres
// smoking in the square and the landmark, the tribunal tower (a gallows balcony with its cage, a belfry, a crown of iron
// spikes, a witch-light on its needle); below the horizon the curtain wall, its gate and two torches. near: pyres (a
// stake on a pile, flames, a column of smoke, their glow on the ground), gibbets with a cage, execution scaffolds.
// The 3D tower field extrudes far, mid and near (vista3d.js), so above the horizon every shape is one span per row on
// one base, 2 clear columns from the next: a cage hangs tight under its arm, a dark brace between it and the post; a
// lattice is drawn in shades inside a solid silhouette; crenels are shades. A shape with a gap throws. The fire is 'f'
// (always lit, ink.lit; at most 1.5 % of a layer's ink, artcheck.js FIRE_MAX), the smoke 's' (the haze toward slot 2,
// clear in 3D: a plume is never a tower). Seeded, so every run writes the same bytes.
import { SIZES, HORIZON, lcg, int, pick, Layer } from './kit.mjs';

// Shape chars -> layer chars. b body (a facade: windows may go there), B body (plain), e lit edge, d dark, l ledge,
// f fire, k smoke, K thin smoke (dithered with clear, paint). far: two shades, the fire and the smoke, no window; low:
// two shades. Slot 4 is no layer's: it is the 3D roofs' only (vista3d.js).
const INK = {
  far: { b: '1', B: '1', e: '2', d: '1', l: '2', f: 'f', k: 's' },
  mid: { b: '2', B: '2', e: '3', d: '1', l: '3', f: 'f', k: 's' },
  near: { b: '2', B: '2', e: '3', d: '1', l: '3', f: 'f', k: 's' },
};

// ---- shapes: chars set at (x, i), i the row up from the base (0 sits on the horizon's row above it) ------------------

class Shape {
  constructor(name) { this.name = name; this.m = new Map(); }
  set(x, i, c) { if (!this.m.has(i)) this.m.set(i, new Map()); this.m.get(i).set(x, c); return this; }
  row(i, x0, s) { [...s].forEach((c, k) => this.set(x0 + k, i, c)); return this; }
  // rows bottom up as { l, s } with l from 0, the width bw, ox the leftmost x drawn; throws on a row with a gap or a missing row
  done() {
    const H = Math.max(...this.m.keys()) + 1, xs = [...this.m.values()].flatMap(r => [...r.keys()]), x0 = Math.min(...xs);
    const rows = [];
    for (let i = 0; i < H; i++) {
      const r = this.m.get(i);
      if (!r) throw new Error(`${this.name}: row ${i} empty`);
      const ks = [...r.keys()].sort((a, b) => a - b);
      if (ks.at(-1) - ks[0] + 1 !== ks.length) throw new Error(`${this.name}: row ${i} has a gap`);
      rows.push({ l: ks[0] - x0, s: ks.map(k => r.get(k)).join('') });
    }
    return { rows, bw: Math.max(...rows.map(o => o.l + o.s.length)), ox: x0 };
  }
}

const wallRow = w => (w <= 1 ? 'e' : w === 2 ? 'ed' : `e${'b'.repeat(w - 2)}d`);
const roofRow = w => (w <= 1 ? 'd' : `e${'d'.repeat(w - 1)}`); // a slope lit on the left
const centre = (S, i, bw, s) => S.row(i, Math.floor((bw - s.length) / 2), s);

// A narrow townhouse: a facade with string courses, eaves, a steep or crow-stepped gable, a finial.
function house(r, bw, H) {
  const S = new Shape('house'), crow = r() < 0.4, roofH = crow ? Math.ceil(bw / 2) * 3 : bw + 2, wallH = Math.max(6, H - roofH - 1);
  let i = 0;
  for (; i < wallH; i++) S.row(i, 0, i > 0 && i % 9 === 8 ? 'l'.repeat(bw) : wallRow(bw));
  S.row(i++, -1, 'l'.repeat(bw + 2)); // the eaves
  // a crow-stepped gable is the facade stepping in, each step capped; a steep one a pitched roof
  for (let w = bw; w >= 2; w -= 2) for (let k = 0; k < (crow ? 3 : 2); k++) centre(S, i++, bw, crow ? (k === 2 ? 'l'.repeat(w) : wallRow(w)) : roofRow(w));
  centre(S, i++, bw, 'dd'); centre(S, i, bw, 'll');
  return S.done();
}

// A watchtower: a shaft with arrow slits, a machicolated gallery (crenels by shade), a cone roof, a mast.
function watch(r, bw, H) {
  const S = new Shape('watch'), coneH = bw + 2, shaftH = Math.max(8, H - coneH - 8);
  let i = 0;
  for (; i < shaftH; i++) {
    const s = [...wallRow(bw)];
    if (i % 12 >= 6 && i % 12 < 9) s[bw >> 1] = 'd'; // a slit
    S.row(i, 0, s.join(''));
  }
  S.row(i++, -1, 'l'.repeat(bw + 2));
  for (let k = 0; k < 3; k++) S.row(i++, -1, Array.from({ length: bw + 2 }, (_, x) => (k === 2 ? 'l' : (x >> 1) % 2 ? 'd' : 'e')).join(''));
  for (let w = bw + 2; w >= 2; w -= 2) for (let k = 0; k < 2; k++) centre(S, i++, bw, roofRow(w));
  for (let k = 0; k < 4; k++) centre(S, i++, bw, 'dd');
  return S.done();
}

// A chapel: a nave, a ledge, a tower, a needle spire with crockets, a finial.
function chapel(r, bw, H) {
  const S = new Shape('chapel'), naveH = Math.round(H * 0.3), towH = Math.round(H * 0.25);
  let i = 0;
  for (; i < naveH; i++) S.row(i, 0, i === naveH - 1 ? 'l'.repeat(bw) : wallRow(bw));
  for (; i < naveH + towH; i++) centre(S, i, bw, i === naveH + towH - 1 ? 'l'.repeat(bw - 2) : wallRow(bw - 4));
  let w = bw - 6, k = 0;
  while (i < H - 3) { centre(S, i++, bw, k % 5 === 4 && w + 2 <= bw - 4 ? 'l'.repeat(w + 2) : roofRow(w)); k++; if (k % 5 === 0 && w > 2) w -= 2; }
  centre(S, i++, bw, 'llll'); centre(S, i++, bw, 'dd'); centre(S, i, bw, 'dd');
  return S.done();
}

// A column of smoke from a fire at its foot: the fire (fireH rows, fireW wide at the base), then the smoke widening as
// it rises and leans, its right edge, the waists where it rolls and its head thin (dithered with clear).
// All smoke leans with one wind (WIND), billowing out and in as it rises.
const WIND = 1;
function smoke(r, H, fireW, fireH) {
  const S = new Shape('smoke'), cx = fireW / 2, ph = r() * 6.28, ph2 = r() * 6.28, lean = WIND * int(r, 3, 9), top = int(r, 9, 16);
  // the fire stands on a dark pile (2 rows): in 3D a tower's lowest tier is stretched down to the sea, so it must be
  // dark, never the fire (a lit column)
  const pile = fireH ? 2 : 0;
  if (pile) { S.row(0, Math.round(cx - fireW / 2) - 1, 'l'.repeat(fireW + 2)); S.row(1, Math.round(cx - fireW / 2), 'd'.repeat(fireW)); }
  for (let i = 0; i < fireH; i++) {
    const w = Math.max(2, fireW - 2 * Math.floor((i * fireW) / (2 * fireH)) + (i && r() < 0.3 ? -2 : 0));
    S.row(pile + i, Math.round(cx - w / 2), 'f'.repeat(w));
  }
  fireH += pile; H += pile;
  let prev = null;
  for (let i = fireH; i < H; i++) {
    const t = (i - fireH) / (H - fireH);
    let w = Math.round(3 + Math.sqrt(t) * top + (1 + 2 * t) * Math.max(0, Math.sin(i * 0.33 + ph2))); // the billows grow as it rises
    if (i >= H - 7) w = Math.max(3, w - Math.round(((i - (H - 8)) ** 2) / 4)); // a rounded head
    w += int(r, -1, 1); // ragged edges
    let c = Math.round(cx + lean * t ** 1.6 + Math.sin(i * 0.09 + ph) - w / 2) + (r() < 0.25 ? int(r, -1, 1) : 0);
    // keep each row touching the one below (the plume never parts)
    if (prev) c = Math.min(Math.max(c, prev[0] - w + 1), prev[1]);
    const thin = Math.sin(i * 0.33 + ph2) < -0.85 || i >= H - 4; // the waist between two billows, the head: thin smoke
    S.row(i, c, Array.from({ length: w }, (_, x) => (thin || x >= w - 2 ? 'K' : 'k')).join(''));
    prev = [c, c + w - 1];
  }
  return S.done();
}

// A gibbet's top on a post whose right edge is x px (the post from x - pw + 1 to x), at row top: an arm `arm` long to
// the side (+1 right, -1 left), a cage hanging tight under its tip (cw wide, ch rows), a dark brace between the cage, the
// arm and the post, its strut lit. Returns the rows used below the arm.
function gibbetTop(S, x0, pw, top, arm, side, cw, ch) {
  const post = side > 0 ? x0 + pw - 1 : x0, tip = post + side * arm;
  for (const i of [top, top - 1]) for (let x = Math.min(post, tip); x <= Math.max(post, tip); x++) S.set(x, i, i === top ? 'l' : 'd');
  for (let k = 0; k < arm - 1; k++) { // the brace, narrowing down to the post
    const i = top - 2 - k, end = tip - side * (k + 1);
    for (let x = Math.min(post, end); x <= Math.max(post, end); x++) S.set(x, i, x === end ? 'e' : 'd');
  }
  ch = Math.min(ch, cw); // deeper than wide, the brace would part from the cage
  for (let k = 0; k < ch; k++) { // the cage: hoops top and bottom, bars between
    const i = top - 2 - k;
    for (let c = 0; c < cw; c++) { const x = tip - side * c; S.set(x, i, k === 0 || k === ch - 1 ? 'l' : c % 2 ? 'd' : 'e'); }
  }
}

// A gibbet: a post on a foot, an arm, the cage.
function gibbet(r, H, side, pw = 3) {
  const S = new Shape('gibbet'), big = pw > 2, arm = big ? int(r, 12, 15) : int(r, 6, 8), cw = big ? 8 : 4, ch = cw;
  for (let i = 0; i < H; i++) S.row(i, 0, i < 3 ? 'l'.repeat(pw) : wallRow(pw));
  S.row(0, -2, 'l'.repeat(pw + 4)); S.row(1, -1, 'l'.repeat(pw + 2));
  gibbetTop(S, 0, pw, H - 1, arm, side, cw, ch);
  return S.done();
}

// A scaffold: two legs with ties and X bracing (the gaps drawn dark), a deck, on it a hut with a window or a gallows.
function scaffold(r, bw, H, top) {
  const S = new Shape('scaffold'), topH = top === 'hut' ? bw + 4 : Math.round(bw * 1.1), legH = Math.max(bw, H - topH - 2), bh = bw;
  for (let i = 0; i < legH; i++) {
    const y = i % bh, x1 = Math.round((y * (bw - 1)) / (bh - 1)), x2 = bw - 1 - x1;
    S.row(i, 0, Array.from({ length: bw }, (_, x) => (y === 0 ? 'l' : x === 0 ? 'e' : x === 1 || x === bw - 2 ? 'B' : x === bw - 1 ? 'd' : x === x1 || x === x2 ? 'e' : 'd')).join(''));
  }
  S.row(legH, -2, 'l'.repeat(bw + 4)); S.row(legH + 1, -2, 'B'.repeat(bw + 4)); // the deck, its rail
  let i = legH + 2;
  if (top === 'hut') {
    const hw = bw - 2 - ((bw - 2) % 2);
    for (let k = 0; k < Math.ceil(hw * 0.8); k++) centre(S, i++, bw, wallRow(hw));
    for (let w = hw + 2; w >= 2; w -= 2) centre(S, i++, bw, roofRow(w));
  } else {
    const pw = 2, side = r() < 0.5 ? 1 : -1, px = side > 0 ? 0 : bw - pw;
    for (let k = 0; k < topH; k++) S.row(i + k, px, 'ed');
    gibbetTop(S, px, pw, i + topH - 1, bw - 2, side, Math.min(5, bw - 4), 5);
  }
  return S.done();
}

// The landmark (mid only): the tribunal tower. A battered plinth with a great door, a shaft, a gallows balcony with
// its cage, a belfry with its bell, a crown of iron spikes (by shade), a needle and the witch-light on it.
function tribunal(bw, H) {
  const S = new Shape('tribunal');
  let i = 0;
  const plinth = 18;
  for (; i < plinth; i++) {
    const inset = Math.floor(i / 6), w = bw - 2 * inset, s = [...(i % 4 === 3 ? 'l'.repeat(w) : wallRow(w))];
    const door = 6 - (i >= 6 ? 2 * (i - 5) : 0); // the great door, its arch
    if (i < 9 && door > 0) for (let x = 0; x < door; x++) s[(w - door) / 2 + x] = 'd';
    S.row(i, inset, s.join(''));
  }
  const sw = 22, sx = (bw - sw) / 2, shaftTop = 58;
  for (; i < shaftTop; i++) S.row(i, sx, i % 14 === 13 ? 'l'.repeat(sw) : wallRow(sw));
  S.row(i++, sx - 4, 'l'.repeat(sw + 8)); S.row(i++, sx - 4, 'B'.repeat(sw + 8)); // the balcony, its rail
  const galH = 10;
  for (let k = 0; k < galH; k++) S.row(i + k, sx, wallRow(sw));
  // the gallows arm out of the shaft's right side, its cage under the tip
  gibbetTop(S, sx + sw - 3, 3, i + galH - 1, 11, 1, 6, 6);
  i += galH;
  const bel = 18, bx = (bw - bel) / 2;
  S.row(i++, bx - 1, 'l'.repeat(bel + 2));
  for (let k = 0; k < 14; k++, i++) { // the belfry: a dark opening, the bell hung in it
    const s = [...wallRow(bel)];
    if (k >= 1 && k <= 12) for (let x = 4; x < bel - 4; x++) s[x] = 'd';
    if (k >= 4 && k <= 9) { const bwid = k <= 5 ? 6 : k <= 7 ? 4 : 2; for (let x = 0; x < bwid; x++) s[(bel - bwid) / 2 + x] = 'l'; }
    S.row(i, bx, s.join(''));
  }
  S.row(i++, bx - 2, 'l'.repeat(bel + 4)); // the cornice
  for (let k = 0; k < 5; k++) S.row(i++, bx, Array.from({ length: bel }, (_, x) => ((x >> 1) % 2 ? 'd' : k < 3 || x % 4 === 0 ? 'e' : 'd')).join('')); // the crown
  for (let w = bel - 2; w > 2; w -= 2) for (let k = 0; k < 2; k++) centre(S, i++, bw, roofRow(w));
  while (i < H - 4) centre(S, i++, bw, 'dd');
  centre(S, i++, bw, 'ffff'); centre(S, i++, bw, 'ffff'); centre(S, i++, bw, 'dd'); centre(S, i, bw, 'dd'); // the witch-light
  return S.done();
}

// A merlon on the wall top: a tiny tower.
const merlon = () => new Shape('merlon').row(0, 0, 'lll').row(1, 0, 'lll').row(2, 0, 'lll').done();

// A pyre (near): a pile of faggots, the stake, the flames, the smoke.
function pyre(r, H) {
  const S = new Shape('pyre'), pw = 16, sm = smoke(r, H - 4, 10, 0), cx = pw / 2;
  for (let i = 0; i < 4; i++) { const w = pw - [0, 0, 2, 4][i]; S.row(i, (pw - w) / 2, Array.from({ length: w }, (_, x) => (i === 3 ? 'e' : (x + i) % 3 === 0 ? 'd' : 'B')).join('')); }
  // the flames: tongues licking up the stake, off centre, the stake dark in them and standing above them
  // narrower than the pile: in 3D each row is a tier, so a flame as wide as the pile would light whole bands of it
  const fl = [[10, 0], [9, 0], [8, -1], [7, 1], [6, -1], [5, 1], [4, -1], [3, 1], [2, 0]];
  for (let k = 0; k < fl.length; k++) {
    const [w0, sh] = fl[k], w = Math.max(2, w0 + (k > 1 && r() < 0.3 ? -1 : 0)), x0 = Math.round(cx - w / 2) + sh;
    // embers (dark) at the foot's and the tongues' edges, the stake dark through the flames' body: the fire's restraint
    // (1.5 % of ink), and in 3D each tier's faces lit only in their middle
    const s = Array.from({ length: w }, (_, j) => ((k < 2 && (j < 2 || j >= w - 2)) || (w >= 4 && (j === 0 || j === w - 1)) || (k >= 2 && k <= 5 && (x0 + j === cx - 1 || x0 + j === cx)) ? 'd' : 'f'));
    S.row(4 + k, Math.min(x0, cx - 1), (x0 > cx - 1 ? 'd'.repeat(x0 - cx + 1) : '') + s.join('') + 'd'.repeat(Math.max(0, cx + 1 - (x0 + w))));
  }
  for (let k = 0; k < 4; k++) S.row(4 + fl.length + k, cx - 1, k === 1 ? 'ee' : 'dd'); // the stake's top
  // the smoke from over the stake (its own fire rows dropped)
  const base = 4 + fl.length + 4;
  sm.rows.forEach((o, k) => { if (base + k < H) S.row(base + k, cx - 5 + sm.ox + o.l, o.s); }); // smoke()'s x 5 is its axis
  return S.done();
}

// ---- painting ---------------------------------------------------------------------------------------------------------

// Shapes left to right from x 2, `make(i)` -> { rows, bw } or null (the row is full), a gap of `gap(i)` after each; none
// cut by the seam, then all shifted so the leftover splits evenly at the seam.
function layout(W, make, gap) {
  const placed = [];
  for (let x = 2, i = 0; ; i++) {
    const s = make(i);
    if (!s || x + s.bw - 1 > W - 3) break;
    placed.push({ ...s, x0: x });
    x += s.bw + gap(i, s);
  }
  const shift = Math.floor((W - 3 - (placed.at(-1).x0 + placed.at(-1).bw - 1)) / 2);
  return placed.map(p => ({ ...p, x0: p.x0 + shift }));
}

function paint(L, p, ink, face, hz) {
  p.rows.forEach(({ l, s }, i) => [...s].forEach((c, k) => {
    const x = p.x0 + l + k, y = hz - 1 - i;
    L.set(x, y, c === 'K' ? ((x + y) & 1 ? ink.k : '.') : ink[c]);
    if (c === 'b') face.set(`${x},${y}`, p.x0); else face.delete(`${x},${y}`);
  }));
}

// Windows: whole 2x2 cells on the even grid, on a facade, in columns every 4 px and rows every 4, placed with odds p(y).
function windows(L, r, face, p) {
  for (const [key, l] of [...face]) {
    const [x, y] = key.split(',').map(Number);
    if (x % 2 || y % 4 || ![1, 2].includes((((x - l) % 4) + 4) % 4) || r() >= p(y)) continue;
    const cell = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
    if (cell.every(([a, b]) => face.has(`${a},${b}`)) && L.get(x - 1, y) !== '.' && L.get(x + 2, y) !== '.') for (const [a, b] of cell) L.set(a, b, 'w');
  }
}

// A shaft continued down through the curtain wall (mid): lit edge, facade, dark edge.
function downTo(L, face, ink, x0, bw, hz, y1) {
  for (let y = hz; y < y1; y++) for (let x = x0; x < x0 + bw; x++) {
    const c = x === x0 ? 'e' : x === x0 + bw - 1 ? 'd' : 'b';
    L.set(x, y, ink[c]); if (c === 'b') face.set(`${x},${y}`, x0);
  }
}

const even = (r, a, b) => 2 * int(r, a >> 1, b >> 1);

function far() {
  const r = lcg(0x4e7e1), [W, H] = SIZES.far, hz = HORIZON.far, ink = INK.far, L = new Layer(W, H), face = new Map();
  L.fill(0, hz, W, H - hz, '1');
  const kinds = ['smoke', 'scaffold', 'gibbet', 'watch', 'smoke', 'gibbet', 'scaffold', 'watch'];
  const placed = layout(W, i => {
    const k = i % 3 === 0 ? 'smoke' : pick(r, kinds);
    if (k === 'smoke') return smoke(r, int(r, 50, 92), 4, 2);
    if (k === 'scaffold') return scaffold(r, even(r, 6, 8), int(r, 26, 44), r() < 0.5 ? 'hut' : 'gallows');
    if (k === 'gibbet') return gibbet(r, int(r, 18, 30), r() < 0.5 ? 1 : -1, 2);
    return watch(r, even(r, 4, 6), int(r, 26, 48));
  }, () => int(r, 4, 16));
  for (const p of placed) paint(L, p, ink, face, hz);
  return L.rows();
}

function mid() {
  const r = lcg(0x4e7e2), [W, H] = SIZES.mid, hz = HORIZON.mid, ink = INK.mid, L = new Layer(W, H), face = new Map();
  // below the horizon: the curtain wall (a coping, courses, staggered joints), the ditch under it
  const wallB = hz + 18;
  L.fill(0, hz, W, H - hz, '1');
  for (let y = hz; y < wallB; y++) for (let x = 0; x < W; x++) {
    const v = y - hz, course = v % 4 === 3, joint = x % 8 === (((v >> 2) % 2) * 4);
    L.set(x, y, v === 0 ? ink.l : course || joint ? ink.d : ink.B);
  }
  const at = 11, smokes = new Set([4, 17]);
  let last = null;
  const placed = layout(W, i => {
    if (i === at) return { ...tribunal(30, 104), kind: 'tribunal' };
    if (smokes.has(i)) return { ...smoke(r, int(r, 70, 96), 6, 4), kind: 'smoke' };
    const k = last !== 'merlon' && last !== 'smoke' && r() < 0.45 ? 'merlon' : pick(r, ['house', 'house', 'house', 'watch', 'house', 'chapel', 'watch']);
    last = k;
    if (k === 'merlon') return { ...merlon(), kind: k };
    if (k === 'watch') return { ...watch(r, even(r, 8, 10), int(r, 52, 80)), kind: k };
    if (k === 'chapel') return { ...chapel(r, even(r, 12, 14), int(r, 64, 88)), kind: k };
    return { ...house(r, even(r, 8, 14), int(r, 30, 58)), kind: k };
  }, (i, s) => (s.kind === 'merlon' ? 2 : int(r, 2, 6)));
  for (const p of placed) {
    paint(L, p, ink, face, hz);
    if (p.kind === 'watch') downTo(L, face, ink, p.x0 + p.rows[0].l, p.rows[0].s.length, hz, wallB);
    if (p.kind === 'tribunal') {
      const base = p.rows[0], x0 = p.x0 + base.l, w = base.s.length;
      downTo(L, face, ink, x0, w, hz, wallB);
      // the town gate under the tribunal: an arch, its portcullis, a torch on each side
      const gw = 12, gx = x0 + (w - gw) / 2;
      for (let y = hz + 3; y < wallB; y++) for (let x = gx; x < gx + gw; x++) {
        const v = y - hz - 3, dx = Math.min(x - gx, gx + gw - 1 - x);
        if (v < 3 && dx < 3 - v) continue; // the arch's shoulders
        L.set(x, y, (x - gx) % 3 === 1 || v % 3 === 2 ? ink.e : ink.d);
        face.delete(`${x},${y}`);
      }
      for (const tx of [gx - 4, gx + gw + 2]) L.fill(tx, hz + 7, 2, 2, ink.f);
    }
  }
  windows(L, r, face, y => (y >= hz ? 0.12 : y >= hz - 30 ? 0.42 : y >= hz - 60 ? 0.24 : 0.12));
  return L.rows();
}

function near() {
  const r = lcg(0x4e7e3), [W, H] = SIZES.near, hz = HORIZON.near, ink = INK.near, L = new Layer(W, H), face = new Map();
  L.fill(0, hz, W, H - hz, '1');
  L.fill(0, hz, W, 2, ink.B); // the ground's lip
  const kinds = ['pyre', 'gibbet', 'scaffold', 'pyre', 'scaffold', 'gibbet'];
  const placed = layout(W, i => {
    const k = kinds[i % kinds.length];
    if (k === 'pyre') return { ...pyre(r, int(r, 84, 116)), kind: k };
    if (k === 'gibbet') return { ...gibbet(r, int(r, 40, 64), i % 4 < 2 ? 1 : -1), kind: k };
    return { ...scaffold(r, even(r, 12, 16), int(r, 56, 92), r() < 0.5 ? 'hut' : 'gallows'), kind: k };
  }, () => int(r, 16, 44));
  for (const p of placed) {
    paint(L, p, ink, face, hz);
    if (p.kind === 'pyre') { // the glow on the ground under the pile: one dithered row (the fire's restraint)
      const base = p.rows[0], x0 = p.x0 + base.l - 3, w = base.s.length + 6;
      for (let x = x0; x < x0 + w; x++) if ((x + hz) % 2 === 0) L.set(x, hz, ink.f);
    }
  }
  windows(L, r, face, () => 0.5);
  return L.rows();
}

// low: the top of the smog sea, dark remnants sinking into it. Two shades; every pattern periodic in W.
function low() {
  const r = lcg(0x4e7e4), [W, H] = SIZES.low, L = new Layer(W, H);
  L.fill(0, 0, W, H, '1');
  for (let x = 6; x < W - 10;) {
    const bw = int(r, 3, 10), d = int(r, 10, 40);
    for (let y = 0; y < d; y++) for (let c = 0; c < bw; c++) if (y < d * 0.4 || ((x + c) >> 1) % 2 === ((y >> 1) % 2)) L.set(x + c, y, '2');
    x += bw + int(r, 6, 22);
  }
  for (const [y0, amp, k] of [[18, 3, 3], [34, 4, 5], [52, 3, 2]]) for (let x = 0; x < W; x++) {
    const e = y0 + Math.round(amp * Math.sin((2 * Math.PI * k * x) / W) + 2 * Math.sin((2 * Math.PI * 4 * k * x) / W));
    for (let y = e; y < e + 2; y++) L.set(x, y, '2');
    for (let y = e + 2; y < e + 8; y++) L.set(x, y, '1');
  }
  return L.rows();
}

export default () => ({ far: far(), mid: mid(), near: near(), low: low() });
