// Corpo Tower's landmarks (ui/art/corpo/vista39.*): the towers that stand out above the city's roofs (spec
// docs/superpowers/specs/2026-12-19-vista-design.md D15, D19 row H; plan docs/superpowers/plans/2026-12-19-vista-art-corpo.md).
// Each from its drawn views carved as a visual hull (ui/vox3d.js hull): a voxel stands where S and E both have ink on
// its line, so parts sit where no other part's runs cross them. No T plan: the camera looks down on the roofs, and a
// plan would cut the roof open.
//   rival    the rival corporation's tower, the tallest: a ribbed glass shaft, two setbacks, a dark crown band with
//            its lit logo on the front, a crown of chrome fins stepping in, a needle
//   helipad  a slim tower carrying a helipad deck cantilevered past it on a stepped corbel (struts drawn in S and E
//            would carve as plates, not struts), its edge lights lit, a stair hut on the deck
//   mast     a broadcast tower: a shaft, a setback, a ring deck, a lattice antenna tapering to a lit beacon
// Chars: the vista slots ('1' dark trim and partings, '2' the glass: the 3D view shades it by face, roofs in slot 4,
// '4' chrome ledges), 'w' a window, 'f' lit (a logo, edge lights, the beacon: under 1.5 % of a view's ink); windows
// whole 2x2 cells on the even grid counted from the bottom-left. The same bytes on every run. The View helper is
// copied from tools/vista39_art/tower.mjs, not shared, so its bytes never move with this world.

// A view W wide, H tall, drawn bottom up: set(x, z) with z 0 the bottom row.
class View {
  constructor(W, H) { this.W = W; this.H = H; this.px = Array.from({ length: H }, () => Array(W).fill('.')); }
  set(x, z, c) { if (x >= 0 && x < this.W && z >= 0 && z < this.H) this.px[this.H - 1 - z][x] = c; }
  get(x, z) { return x >= 0 && x < this.W && z >= 0 && z < this.H ? this.px[this.H - 1 - z][x] : '.'; }
  // columns x0..x1, rows z0..z1, inclusive
  fill(x0, x1, z0, z1, c) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, z, c); }
  rows() { return this.px.map(r => r.join('')); }
  // a 2x2 cell on the even grid at (x, z) (snapped down), only where all four are glass ('2')
  cell(x, z, c) { const x0 = x & ~1, z0 = z & ~1, q = [[x0, z0], [x0 + 1, z0], [x0, z0 + 1], [x0 + 1, z0 + 1]]; if (q.every(([a, b]) => this.get(a, b) === '2')) for (const [a, b] of q) this.set(a, b, c); }
}
const rnd = seed => { let k = seed; return () => ((k = (k * 1103515245 + 12345) >>> 0) / 2 ** 32); };

// A glass block: columns x0..x1, rows z0..z1, '2', a chrome cornice on top; ribbon windows (2x2 cells side by side,
// a band every 4 rows from z0 + 4, mullions every `mull` cells), some floors dark, odds p.
function block(V, r, x0, x1, z0, z1, p = 0.4, mull = 3) {
  V.fill(x0, x1, z0, z1, '2'); V.fill(x0 - 1, x1 + 1, z1, z1, '4');
  for (let z = (z0 + 4) & ~1; z < z1 - 3; z += 4) {
    if (r() < 0.2) continue; // a dark floor
    for (let x = (x0 + 2) & ~1, k = 0; x + 1 < x1 - 1; x += 2, k++) if (k % mull !== mull - 1 && r() < p) V.cell(x, z, 'w');
  }
}

function rival() {
  const U = 40, V = 40, H = 156, r = rnd(7), views = { S: new View(U, H), E: new View(V, H) };
  for (const [k, W] of Object.entries(views)) {
    block(W, r, 2, 37, 0, 95); block(W, r, 5, 34, 96, 115); block(W, r, 8, 31, 116, 127);
    for (let x = 8; x <= 31; x += 6) W.fill(x, x, 0, 95, '1'); // the ribs down the shaft
    W.fill(7, 32, 128, 128, '4'); W.fill(8, 31, 129, 136, '1'); W.fill(7, 32, 137, 137, '4'); // the crown band
    if (k === 'S') W.fill(16, 23, 131, 134, 'f'); // the logo, on the front only
    for (let z = 138, a = 9, b = 30; a < b - 2; z += 3, a += 2, b -= 2) for (let x = a; x <= b; x++) W.fill(x, x, z, z + 2, x % 2 ? '1' : '4'); // fins stepping in
    W.fill(19, 20, 150, 155, '1'); W.fill(18, 21, 152, 152, '4'); // the needle
  }
  return { 'rival S': views.S.rows(), 'rival E': views.E.rows() };
}

function helipad() {
  const U = 48, V = 48, H = 128, r = rnd(19), views = { S: new View(U, H), E: new View(V, H) };
  for (const [k, W] of Object.entries(views)) {
    block(W, r, 13, 34, 0, 105, 0.45, 2);
    for (let z = 106, k = 1; z < 118; z += 2, k += 2) { W.fill(13 - k, 34 + k, z, z + 1, '2'); W.fill(13 - k, 34 + k, z, z, '1'); } // the corbel stepping out to the deck, a dark edge on each step
    W.fill(0, 47, 118, 118, '1'); W.fill(0, 47, 119, 120, '4'); // the deck: its dark underside, the pad
    if (k === 'S') { W.fill(0, 1, 119, 119, 'f'); W.fill(46, 47, 119, 119, 'f'); } // the edge lights
    W.fill(30, 37, 121, 125, '1'); W.fill(29, 38, 126, 126, '4'); // the stair hut, to one side
  }
  return { 'helipad S': views.S.rows(), 'helipad E': views.E.rows() };
}

function mast() {
  const U = 32, V = 32, H = 152, r = rnd(31), views = { S: new View(U, H), E: new View(V, H) };
  for (const [k, W] of Object.entries(views)) {
    block(W, r, 2, 29, 0, 79); block(W, r, 5, 26, 80, 97, 0.35);
    W.fill(3, 28, 98, 99, '1'); W.fill(2, 29, 100, 100, '4'); // the ring deck
    W.fill(11, 20, 101, 106, '1'); W.fill(10, 21, 107, 107, '4'); // the mast's foot
    for (let z = 108; z < H - 2; z++) { // the lattice antenna, tapering, a crossbar every 6 rows
      const hw = Math.max(1, Math.round(4 - (z - 108) * 0.075)), c = 16;
      if ((z - 108) % 6 === 5) W.fill(c - hw - 1, c + hw, z, z, '4');
      else { W.set(c - hw, z, '1'); W.set(c + hw - 1, z, '1'); if (hw <= 1) W.fill(c - 1, c, z, z, '1'); }
    }
    W.fill(15, 16, H - 2, H - 1, 'f'); // the beacon
    if (k === 'S') { W.fill(10, 21, 86, 91, '1'); W.fill(12, 19, 88, 89, 'f'); } // the broadcaster's name on a dark board, on the front
  }
  return { 'mast S': views.S.rows(), 'mast E': views.E.rows() };
}

export default () => ({ ...rival(), ...helipad(), ...mast() });
