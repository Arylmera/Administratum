// Neon Grid's landmarks (ui/art/cyber/vista39.*; spec docs/superpowers/specs/2026-12-19-vista-design.md D15, D19 row F;
// plan docs/superpowers/plans/2026-12-19-vista-art-cyber.md). Three buildings of the neon megacity, each carved from
// its drawn views as a visual hull (ui/vox3d.js hull):
//   arcology   the mid layer's landmark in the round: terraces stepped up from a wide plinth on an octagonal plan, a
//              crown ring of neon, a shaft and a great antenna with a light on its point
//   mast       a broadcast tower: a braced lattice shaft tapering up, an observation pod, a long antenna
//   megablock  a residential slab, dense windows, a tall vertical neon sign on its front, a rooftop box and a mast
// Chars: the vista slots ('1' trim and bracing, '2' body: the 3D view shades it by face, '4' ledges and roofs), 'w' a
// window (whole 2x2 cells on the even grid, the lit hash's cell) and 'f' (always lit: the ring, the signs, the tips),
// under 1.5 % of a view's ink. The front (S) looks at the hall (vista3d.js). View is copied from
// tools/vista39_art/tier2.mjs.

// A view W wide, H tall, drawn bottom up: set(x, z) with z 0 the bottom row.
class View {
  constructor(W, H) { this.W = W; this.H = H; this.px = Array.from({ length: H }, () => Array(W).fill('.')); }
  set(x, z, c) { if (x >= 0 && x < this.W && z >= 0 && z < this.H) this.px[this.H - 1 - z][x] = c; }
  get(x, z) { return x >= 0 && x < this.W && z >= 0 && z < this.H ? this.px[this.H - 1 - z][x] : '.'; }
  fill(x0, x1, z0, z1, c) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, z, c); }
  rows() { return this.px.map(r => r.join('')); }
  // windows: 2x2 cells on the even grid, in body ('2') only, where pick(x, z) (x, z the cell's lower left)
  windows(x0, x1, z0, z1, pick) {
    for (let z = z0 + (z0 & 1); z + 1 <= z1; z += 2) for (let x = x0 + (x0 & 1); x + 1 <= x1; x += 2) {
      const cell = [[x, z], [x + 1, z], [x, z + 1], [x + 1, z + 1]];
      if (pick(x, z) && cell.every(([a, b]) => this.get(a, b) === '2')) for (const [a, b] of cell) this.set(a, b, 'w');
    }
  }
}
const plan = (U, V, inside) => Array.from({ length: V }, (_, j) => Array.from({ length: U }, (_, u) => (inside(u, j) ? '2' : '.')).join(''));
const rnd = seed => () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32);

// A centred span of width w (even) in a view of width W at row z.
const span = (V, w, z0, z1, c) => { const a = (V.W - w) / 2; V.fill(a, a + w - 1, z0, z1, c); };

function arcology() {
  const U = 48, H = 140, r = rnd(11), views = [new View(U, H), new View(U, H)];
  const T = plan(U, U, (u, j) => Math.min(u, U - 1 - u) + Math.min(j, U - 1 - j) >= 6); // octagonal
  // [width, from z, to z] of each terrace; a ledge in '4' on its top row
  const tiers = [[48, 0, 9], [42, 10, 25], [36, 26, 41], [30, 42, 56], [26, 57, 62]];
  views.forEach((V, k) => {
    for (const [w, z0, z1] of tiers) { span(V, w, z0, z1 - 1, '2'); span(V, w, z1, z1, '4'); }
    if (k === 0) { V.fill(11, 13, 12, 22, '1'); V.fill(12, 12, 13, 21, 'f'); } // a sign on the front's second terrace (before the windows)
    for (const [w, z0, z1] of tiers.slice(0, 4)) V.windows((U - w) / 2 + 2, (U + w) / 2 - 3, z0, z1 - 2, (x, z) => x % 4 === 2 && z % 4 === 0 && r() < (z < 26 ? 0.55 : 0.4));
    span(V, 30, 63, 63, '4'); span(V, 30, 64, 64, '1'); span(V, 26, 64, 64, 'f'); span(V, 30, 65, 65, '4'); // the crown ring
    span(V, 18, 66, 75, '2'); span(V, 20, 76, 76, '4');
    V.windows(16, 31, 66, 74, (x, z) => x % 4 === 0 && z % 4 === 2 && r() < 0.5);
    span(V, 6, 77, 80, '1'); // the antenna's housing
    for (let z = 81; z < H - 1; z++) span(V, (z - 81) % 9 === 8 ? 6 : 2, z, z, (z - 81) % 9 === 8 ? '4' : '1');
    span(V, 2, H - 1, H - 1, 'f');
  });
  return { 'arcology S': views[0].rows(), 'arcology E': views[1].rows(), 'arcology T': T };
}

function mast() {
  const U = 22, H = 150, views = [new View(U, H), new View(U, H)];
  views.forEach(V => {
    // the lattice shaft, tapering from 20 px to 6 px: a frame of legs ('1'), X braces ('1') over the body ('2')
    for (let z = 0; z < 96; z++) {
      const w = 2 * Math.round(10 - (7 * z) / 95), a = (U - w) / 2, b = a + w - 1, p = 12, t = z % p;
      for (let x = a; x <= b; x++) {
        const u = (x - a) / Math.max(1, w - 1), d = Math.abs(u - t / (p - 1)), e = Math.abs(1 - u - t / (p - 1));
        V.set(x, z, x === a || x === b || t === 0 || d < 0.09 || e < 0.09 ? '1' : '2');
      }
    }
    span(V, 18, 96, 96, '4'); span(V, 18, 97, 104, '2'); span(V, 18, 105, 105, '4'); // the observation pod
    V.windows(3, 18, 98, 104, (x, z) => x % 4 === 3 || x % 4 === 0 ? false : z === 98 || z === 102);
    span(V, 8, 106, 109, '2'); span(V, 10, 110, 110, '4');
    for (let z = 111; z < H - 1; z++) span(V, (z - 111) % 10 === 9 ? 6 : 2, z, z, (z - 111) % 10 === 9 ? '4' : '1');
    span(V, 2, H - 1, H - 1, 'f');
  });
  return { 'mast S': views[0].rows(), 'mast E': views[1].rows() };
}

function megablock() {
  const U = 40, V = 24, H = 100, r = rnd(5), S = new View(U, H), E = new View(V, H);
  for (const [W, w] of [[S, U], [E, V]]) {
    W.fill(0, w - 1, 0, 83, '2');
    for (let z = 15; z < 83; z += 16) W.fill(0, w - 1, z, z, '1'); // floor bands
    W.windows(1, w - 2, 0, 82, (x, z) => x % 4 !== 0 && z % 4 === 0 && r() < 0.6);
    W.fill(0, w - 1, 84, 85, '4'); // the roof
    span(W, w === U ? 16 : 10, 86, 90, '1'); span(W, w === U ? 16 : 10, 91, 91, '4'); // a rooftop box
    span(W, 2, 92, H - 2, '1'); span(W, 2, H - 1, H - 1, 'f'); // its mast, a light on top
  }
  // the vertical sign on the front, off centre: a 1 px line of 'f' on a dark frame
  S.fill(29, 31, 40, 62, '1'); S.fill(30, 30, 41, 61, 'f');
  return { 'megablock S': S.rows(), 'megablock E': E.rows() };
}

export default () => ({ ...arcology(), ...mast(), ...megablock() });
