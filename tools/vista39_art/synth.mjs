// Sunset Drive's landmarks (ui/art/synth/vista39.*; spec docs/superpowers/specs/2026-12-19-vista-design.md D15, D19 row
// K; plan docs/superpowers/plans/2026-12-19-vista-art-synth.md). Three buildings of the coast road, each carved from
// its drawn views as a visual hull (ui/vox3d.js hull):
//   hotel   the mid layer's landmark in the round: a podium, a banded shaft, a setback crown, the rooftop sign (lit
//           blocks on a dark board, a thin slab seen from the side), a mast with a light on its tip
//   pylon   a roadside sign tower: a slim shaft carrying a big sign box (an arrow of lit blocks on its front) and a
//           smaller box above it
//   deco    a stepped tower: five setbacks under ledges, dark fins up its faces, a needle with a light
// Chars: the vista slots ('1' trim and fins, '2' body: the 3D view shades it by face, '4' ledges and roofs), 'w' a
// window (whole 2x2 cells on the even grid, the lit hash's cell) and 'f' (always lit), under 1.5 % of a view's ink.
// The front (S) looks at the hall (vista3d.js). View is copied from tools/vista39_art/cyber.mjs.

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
const rnd = seed => () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32);

// A centred span of width w in a view of width W, rows z0..z1.
const span = (V, w, z0, z1, c) => { const a = Math.floor((V.W - w) / 2); V.fill(a, a + w - 1, z0, z1, c); };

function hotel() {
  const r = rnd(21), H = 112, S = new View(40, H), E = new View(28, H);
  for (const V of [S, E]) {
    const k = V === S ? 0 : 12; // the side view is 12 px narrower
    span(V, 40 - k, 0, 8, '2'); span(V, 40 - k, 9, 9, '4');
    span(V, 32 - k, 10, 75, '2');
    for (let z = 15; z < 75; z += 6) span(V, 32 - k, z, z, '1'); // the floor bands
    span(V, 32 - k, 76, 76, '4');
    span(V, 24 - k, 77, 83, '2'); span(V, 26 - k, 84, 84, '4');
    // a vertical sign on the front's shaft, before the windows: a line of 'f' on a dark frame
    if (V === S) { S.fill(29, 31, 40, 60, '1'); for (let z = 41; z <= 59; z += 2) S.set(30, z, 'f'); }
    V.windows(0, V.W - 1, 0, 7, (x, z) => x % 4 === 2 && r() < 0.5);
    V.windows(Math.floor((V.W - 32 + k) / 2) + 2, Math.floor((V.W + 32 - k) / 2) - 3, 10, 74, (x, z) => x % 4 === 2 && (z - 10) % 6 < 4 && r() < 0.42);
    // the rooftop sign: a neck, then the board (in S the name in lit blocks; in E its edge, 4 deep)
    span(V, 6, 85, 86, '1');
    span(V, V === S ? 30 : 4, 87, 92, '1');
    span(V, 2, 93, H - 2, '1'); for (let z = 97; z < H - 1; z += 5) span(V, 4, z, z, '4');
    span(V, 2, H - 1, H - 1, 'f');
  }
  for (let x = 8; x < 32; x += 4) if (x !== 20) { S.set(x, 89, 'f'); S.set(x + 1, 89, 'f'); S.set(x + ((x / 4) % 2), 90, 'f'); }
  return { 'hotel S': S.rows(), 'hotel E': E.rows() };
}

function pylon() {
  const H = 100, S = new View(26, H), E = new View(8, H);
  for (const V of [S, E]) {
    span(V, 4, 0, 57, '2'); span(V, 6, 0, 3, '1'); // the shaft on its footing
    for (let z = 10; z < 57; z += 8) span(V, 4, z, z, '1');
    span(V, V === S ? 26 : 6, 58, 83, V === S ? '1' : '2'); // the sign box: a dark frame (front), its side
    if (V === S) span(V, 22, 60, 81, '2');
    span(V, 4, 84, 86, '1');
    span(V, V === S ? 14 : 6, 87, 94, '2'); span(V, V === S ? 14 : 6, 95, 95, '4');
    span(V, 2, 96, H - 2, '1'); span(V, 2, H - 1, H - 1, 'f');
  }
  // the arrow on the box's front, pointing down to the road: a shaft and a head of lit blocks, a dark ring round it
  const arrow = [[12, 76], [13, 76], [12, 73], [13, 73], [12, 70], [13, 70], [10, 67], [15, 67], [11, 66], [14, 66], [12, 65], [13, 65]];
  for (const [x, z] of arrow) S.set(x, z, 'f');
  return { 'pylon S': S.rows(), 'pylon E': E.rows() };
}

function deco() {
  const r = rnd(9), H = 132, views = [new View(30, H), new View(30, H)];
  const tiers = [[30, 0, 29], [24, 30, 59], [18, 60, 87], [12, 88, 103], [6, 104, 111]];
  views.forEach(V => {
    for (const [w, z0, z1] of tiers) {
      span(V, w, z0, z1 - 1, '2'); span(V, w, z1, z1, '4');
      const a = Math.floor((V.W - w) / 2);
      if (w >= 12) for (const fx of [a + 1, a + w - 2]) V.fill(fx, fx, z0, z1 - 1, '1'); // the fins at its corners
    }
    for (const [w, z0, z1] of tiers.slice(0, 3)) { const a = Math.floor((V.W - w) / 2); V.windows(a + 2, a + w - 3, z0, z1 - 2, (x, z) => z % 4 === 0 && r() < (z < 30 ? 0.55 : 0.4)); }
    span(V, 2, 112, H - 2, '1'); for (let z = 116; z < H - 1; z += 6) span(V, 4, z, z, '4');
    span(V, 2, H - 1, H - 1, 'f');
  });
  return { 'deco S': views[0].rows(), 'deco E': views[1].rows() };
}

export default () => ({ ...hotel(), ...pylon(), ...deco() });
