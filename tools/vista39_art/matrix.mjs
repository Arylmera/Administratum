// Green Code's landmarks (ui/art/matrix/vista39.*; spec docs/superpowers/specs/2026-12-19-vista-design.md D15, D19 row
// J; plan docs/superpowers/plans/2026-12-19-vista-art-matrix.md). Three structures of the wireframe city, each carved
// from its drawn views as a visual hull (ui/vox3d.js hull):
//   spire     the mid layer's landmark in the round: the data spire, an obelisk on a plinth stepped in five times to a
//             pyramid point and a mast, glyph columns down its front
//   monolith  a wide black block under a coarse wire grid, code cells, a glyph column on its front and side
//   relay     a thin wire mast: a square lattice shaft, two platforms, a light on its tip
// Chars: the vista slots ('1' the dark block behind the wires, '2' the wires: the 3D view shades them by face, '4' the
// caps and edges), 'w' a code cell (whole 2x2 cells on the even grid) and 'f' (always lit: glyphs, tips), under 1.5 %
// of a view's ink. The front (S) looks at the hall (vista3d.js). View is copied from tools/vista39_art/cyber.mjs.

// A view W wide, H tall, drawn bottom up: set(x, z) with z 0 the bottom row.
class View {
  constructor(W, H) { this.W = W; this.H = H; this.px = Array.from({ length: H }, () => Array(W).fill('.')); }
  set(x, z, c) { if (x >= 0 && x < this.W && z >= 0 && z < this.H) this.px[this.H - 1 - z][x] = c; }
  get(x, z) { return x >= 0 && x < this.W && z >= 0 && z < this.H ? this.px[this.H - 1 - z][x] : '.'; }
  fill(x0, x1, z0, z1, c) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, z, c); }
  rows() { return this.px.map(r => r.join('')); }
  // code cells: 2x2 cells on the even grid, on the dark block ('1') only, where pick(x, z) (x, z the cell's lower left)
  windows(x0, x1, z0, z1, pick) {
    for (let z = z0 + (z0 & 1); z + 1 <= z1; z += 2) for (let x = x0 + (x0 & 1); x + 1 <= x1; x += 2) {
      const cell = [[x, z], [x + 1, z], [x, z + 1], [x + 1, z + 1]];
      if (pick(x, z) && cell.every(([a, b]) => this.get(a, b) === '1')) for (const [a, b] of cell) this.set(a, b, 'w');
    }
  }
}
const rnd = seed => () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32);

// A wired block from x0 to x1, z0 to z1: dark inside, its edges in '4', a grid line every `p` columns and rows in '2'.
function wired(V, x0, x1, z0, z1, p = 4) {
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++)
    V.set(x, z, x === x0 || x === x1 || z === z1 ? '4' : (x - x0) % p === 0 || (z - z0) % p === p - 1 ? '2' : '1');
}
// A glyph column: a dashed line of 'f' from z0 up, len rows, on the dark block (its neighbours stay dark).
function glyph(V, x, z0, len, r) {
  for (let z = z0; z < z0 + len;) { const run = 1 + Math.floor(r() * 3); for (let k = 0; k < run && z < z0 + len; k++, z++) V.set(x, z, 'f'); z++; }
}
// A centred span of width w in a view of width W at rows z0..z1.
const span = (V, w, z0, z1, c) => { const a = Math.floor((V.W - w) / 2); V.fill(a, a + w - 1, z0, z1, c); };

function spire() {
  const U = 30, H = 120, r = rnd(7), views = [new View(U, H), new View(U, H)];
  // [width, from z, to z] of the plinth and the five steps
  const tiers = [[30, 0, 6], [24, 7, 30], [22, 31, 48], [20, 49, 64], [18, 65, 76], [16, 77, 84]];
  views.forEach((V, k) => {
    for (const [w, z0, z1] of tiers) { const a = (U - w) / 2; wired(V, a, a + w - 1, z0, z1); }
    for (let w = 14, z = 85; w >= 2; w -= 2, z++) { const a = (U - w) / 2; V.fill(a, a + w - 1, z, z, '4'); } // the point
    for (let z = 92; z < H - 1; z++) span(V, 2, z, z, (z - 92) % 8 === 7 ? '4' : '1'); // the mast
    span(V, 2, H - 1, H - 1, 'f');
    // glyph columns down the front (and one on the side), on a dark grid column, never the bottom rows
    for (const [x, z0, len] of k === 0 ? [[10, 34, 9], [14, 52, 7], [18, 20, 8]] : [[14, 40, 8]]) {
      if (V.get(x, z0) === '1' || V.get(x, z0) === '2') { V.fill(x - 1, x + 1, z0 - 1, z0 + len, '1'); glyph(V, x, z0, len, r); }
    }
    for (const [w, z0, z1] of tiers.slice(1)) { const a = (U - w) / 2; V.windows(a + 1, a + w - 2, z0, z1 - 1, () => r() < (z0 < 31 ? 0.35 : 0.2)); }
  });
  return { 'spire S': views[0].rows(), 'spire E': views[1].rows() };
}

function monolith() {
  const U = 44, D = 28, H = 76, r = rnd(13), S = new View(U, H), E = new View(D, H);
  for (const [V, w, xs] of [[S, U, [13, 31]], [E, D, [13]]]) {
    wired(V, 0, w - 1, 0, 69, 6);
    span(V, w - 8, 70, 71, '4'); span(V, w - 16, 72, 74, '1'); span(V, w - 16, 75, 75, '4'); // a stepped crown
    for (const x of xs) { V.fill(x - 1, x + 1, 29, 56, '1'); glyph(V, x, 30, 26, r); }
    V.windows(1, w - 2, 0, 68, (x, z) => x % 6 === 2 && z % 6 === 0 && xs.every(g => x > g + 1 || x + 1 < g - 1) && r() < 0.5); // one code cell a grid cell at most, clear of the glyphs
  }
  return { 'monolith S': S.rows(), 'monolith E': E.rows() };
}

function relay() {
  const U = 14, H = 130, views = [new View(U, H), new View(U, H)];
  views.forEach(V => {
    // the lattice shaft, tapering from 14 px to 6: legs in '4', rungs and braces in '2' over the dark core
    for (let z = 0; z < 90; z++) {
      const w = 2 * Math.round(7 - (4 * z) / 89), a = (U - w) / 2, b = a + w - 1, t = z % 8;
      for (let x = a; x <= b; x++) V.set(x, z, x === a || x === b ? '4' : t === 7 || x - a === t % w || b - x === t % w ? '2' : '1');
    }
    span(V, 14, 90, 90, '4'); span(V, 12, 91, 94, '1'); span(V, 14, 95, 95, '4'); // the platform
    span(V, 4, 96, 112, '1'); span(V, 8, 113, 113, '4'); // the upper shaft and its ring
    for (let z = 114; z < H - 1; z++) span(V, 2, z, z, '1');
    span(V, 2, H - 1, H - 1, 'f');
  });
  return { 'relay S': views[0].rows(), 'relay E': views[1].rows() };
}

export default () => ({ ...spire(), ...monolith(), ...relay() });
