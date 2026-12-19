// Ordo Hereticus's landmarks (ui/art/contrast/vista39.*): the witch hunt's buildings, in the round in the 3D view (spec
// docs/superpowers/specs/2026-12-19-vista-design.md D15, D19 row E; the format: docs/theme-packs.md "Landmarks"). Each
// is carved from its drawn views as a visual hull (ui/vox3d.js hull): a voxel stands where S, E (and T where drawn) all
// have ink on its line, so in each row the runs of S and of E multiply; a T plan cuts the crossings a thin part would
// otherwise make (the gallows arm, the cage). In name order, the first stands behind the hall (ui/vista3d.js LAND).
//   tribunal   the tribunal tower (the mid layer's landmark, in the round): a battered plinth with its great door, a
//              shaft, the gallows balcony, an arm reaching out with its cage, the belfry and its bell, a crown of iron
//              spikes (by shade), a pyramid roof, a needle and the witch-light on it
//   watchtower a watchtower on an octagonal plan: arrow slits, a machicolated gallery, a cone, a mast
//   witchpyre  a pyre on its execution platform: a braced timber trestle, the deck, the faggots piled up a stake, the
//              fire at its foot
// Chars: the vista slots ('1' trim, '2' body: the 3D view shades it by face, '3' a lit edge, '4' ledges, caps), 'w' a
// window (whole 2x2 cells on the even grid, counted from the bottom left: the lit hash's cell), 'f' always lit (at most
// 1.5 % of a view's ink, artcheck.js FIRE_MAX). The View, eSet and plan helpers are copied from
// tools/vista39_art/tier2.mjs.

// A view W wide, H tall, drawn bottom up: set(x, z) with z 0 the bottom row.
class View {
  constructor(W, H) { this.W = W; this.H = H; this.px = Array.from({ length: H }, () => Array(W).fill('.')); }
  set(x, z, c) { if (x >= 0 && x < this.W && z >= 0 && z < this.H) this.px[this.H - 1 - z][x] = c; }
  get(x, z) { return x >= 0 && x < this.W && z >= 0 && z < this.H ? this.px[this.H - 1 - z][x] : '.'; }
  // columns x0..x1, rows z0..z1, inclusive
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
// E is seen from +u: its columns run toward -v (north). Drawn by plan row j (0 north .. V-1 south): column V-1-j.
const eSet = (E, V) => ({ fill: (j0, j1, z0, z1, c) => E.fill(V - 1 - j1, V - 1 - j0, z0, z1, c) });
const plan = (U, V, inside) => Array.from({ length: V }, (_, j) => Array.from({ length: U }, (_, u) => (inside(u, j) ? '2' : '.')).join(''));
const rng = k => () => ((k = (k * 1103515245 + 12345) >>> 0) / 2 ** 32);

function tribunal() {
  const U = 48, V = 32, H = 132, S = new View(U, H), E = new View(V, H), e = eSet(E, V), r = rng(3);
  // the plinth, battered in three steps, coursed; the great door under its arch
  for (let z = 0; z <= 17; z++) { const k = Math.floor(z / 6); S.fill(4 + k, 35 - k, z, z, z % 4 === 3 ? '4' : '2'); e.fill(2 + k, 29 - k, z, z, z % 4 === 3 ? '4' : '2'); }
  S.fill(16, 23, 0, 9, '1'); S.fill(17, 22, 10, 11, '1'); S.fill(18, 21, 12, 12, '1');
  // the shaft, banded, its windows few
  S.fill(9, 30, 18, 57, '2'); e.fill(5, 26, 18, 57, '2');
  for (let z = 31; z < 57; z += 14) { S.fill(9, 30, z, z, '1'); e.fill(5, 26, z, z, '1'); }
  S.fill(9, 9, 18, 57, '3'); E.fill(5, 5, 18, 57, '3');
  S.windows(11, 29, 18, 56, (x, z) => x % 8 === 4 && z % 6 === 0 && r() < 0.5);
  E.windows(7, 25, 18, 56, (x, z) => x % 8 === 4 && z % 6 === 0 && r() < 0.5);
  // the gallows balcony and its rail, the gallery behind it
  S.fill(5, 34, 58, 59, '4'); e.fill(1, 30, 58, 59, '4'); S.fill(5, 34, 60, 60, '2'); e.fill(1, 30, 60, 60, '2');
  S.fill(9, 30, 61, 70, '2'); e.fill(5, 26, 61, 70, '2');
  S.windows(11, 29, 62, 68, (x, z) => x % 6 === 2 && z === 62);
  // the gallows arm out of the gallery's right side (thin: the plan cuts it to its beam), the cage under its tip
  S.fill(31, 44, 69, 70, '1'); // E already holds the gallery's ink on these rows
  S.fill(41, 42, 67, 68, '1'); // the chain
  for (let z = 58; z <= 66; z++) for (let x = 38; x <= 45; x++) S.set(x, z, z === 58 || z === 66 ? '4' : x % 2 ? '1' : '3');
  // the belfry: a dark opening, the bell in it
  S.fill(11, 28, 71, 72, '4'); e.fill(7, 24, 71, 72, '4');
  S.fill(12, 27, 73, 88, '2'); e.fill(8, 23, 73, 88, '2');
  S.fill(15, 24, 75, 86, '1'); E.fill(V - 1 - 20, V - 1 - 11, 75, 86, '1');
  S.fill(17, 22, 79, 82, '4'); S.fill(18, 21, 83, 84, '4');
  // the cornice, the crown of spikes (by shade), the pyramid roof
  S.fill(9, 30, 89, 90, '4'); e.fill(5, 26, 89, 90, '4');
  S.fill(10, 29, 91, 95, '2'); e.fill(6, 25, 91, 95, '2');
  for (let x = 10; x <= 29; x += 2) S.fill(x, x, 91, 95 - ((x >> 1) % 2) * 2, '4');
  for (let x = 6; x <= 25; x += 2) E.fill(x, x, 91, 95 - ((x >> 1) % 2) * 2, '4');
  for (let z = 96, hw = 9; hw >= 1; z += 2, hw--) { S.fill(20 - hw, 19 + hw, z, z + 1, z % 4 === 0 ? '1' : '2'); e.fill(16 - hw, 15 + hw, z, z + 1, z % 4 === 0 ? '1' : '2'); }
  // the needle, the witch-light on it
  S.fill(19, 20, 114, 125, '1'); e.fill(15, 16, 114, 125, '1');
  S.fill(18, 21, 126, 126, '1'); e.fill(14, 17, 126, 126, '1'); // its cresset
  S.fill(19, 20, 127, 128, 'f'); e.fill(15, 16, 127, 128, 'f');
  S.fill(19, 20, 129, 131, '1'); e.fill(15, 16, 129, 131, '1');
  // the plan: the plinth's square (the widest part, so it holds every floor), the arm's beam, the cage
  const T = plan(U, V, (u, j) => (u >= 4 && u <= 35 && j >= 1 && j <= 30) || (u >= 36 && u <= 44 && j >= 14 && j <= 17) || (u >= 38 && u <= 45 && j >= 12 && j <= 19));
  return { 'tribunal S': S.rows(), 'tribunal E': E.rows(), 'tribunal T': T };
}

function watchtower() {
  const U = 22, V = 22, H = 104, S = new View(U, H), E = new View(V, H), r = rng(17);
  const T = plan(U, V, (u, j) => Math.min(u, U - 1 - u) + Math.min(j, V - 1 - j) >= 4); // octagonal
  for (const W of [S, E]) {
    W.fill(1, 20, 0, 5, '2'); W.fill(1, 20, 6, 7, '4');
    W.fill(3, 18, 8, 69, '2'); W.fill(3, 3, 8, 69, '3');
    for (let z = 21; z < 69; z += 12) W.fill(3, 18, z, z, '1');
    for (let z = 12; z < 66; z += 12) W.fill(10, 11, z, z + 3, '1'); // arrow slits
    W.windows(4, 17, 60, 68, (x, z) => x % 6 === 4 && r() < 0.6);
    W.fill(0, 21, 70, 71, '4'); W.fill(0, 21, 72, 75, '2'); // the machicolated gallery
    for (let x = 0; x <= 21; x += 3) W.fill(x, x, 72, 73, '1');
    W.fill(0, 21, 76, 76, '4');
    for (let z = 77, hw = 10; hw >= 1; z += 2, hw--) W.fill(11 - hw, 10 + hw, z, z + 1, '2'); // the cone
    W.fill(10, 11, 97, 103, '1'); // the mast
  }
  return { 'watchtower S': S.rows(), 'watchtower E': E.rows(), 'watchtower T': T };
}

function witchpyre() {
  const U = 40, V = 40, H = 84, S = new View(U, H), E = new View(V, H);
  for (const W of [S, E]) {
    // the trestle: a timber frame, braced in X (shades), solid in the round
    W.fill(0, 39, 0, 1, '4');
    for (let z = 2; z <= 33; z++) for (let x = 1; x <= 38; x++) {
      const p = (z - 2) % 16, u = (x - 1) % 19, post = u === 0 || u === 18 || x === 38, brace = u === p || u === 18 - p;
      W.set(x, z, post || p === 0 ? '2' : brace ? '3' : '1');
    }
    W.fill(0, 39, 34, 35, '4'); W.fill(0, 39, 36, 36, '2'); // the deck, its edge
    // the faggots, piled in a cone up the stake
    for (let z = 37, hw = 14; hw >= 3; z += 2, hw -= 2) for (let k = 0; k < 2; k++) for (let x = 20 - hw; x <= 19 + hw; x++) W.set(x, z + k, (x + z + k) % 3 === 0 ? '1' : '2');
    W.fill(19, 20, 49, 79, '1'); W.fill(17, 22, 74, 75, '1'); // the stake, its crossbar
    // the fire at the stake's foot: tongues on the pile's top, small (the restraint)
    for (const [x0, x1, z] of [[16, 23, 49], [17, 18, 50], [21, 22, 50], [17, 17, 51], [22, 22, 52]]) W.fill(x0, x1, z, z, 'f');
    W.fill(19, 20, 49, 52, '1');
  }
  return { 'witchpyre S': S.rows(), 'witchpyre E': E.rows() };
}

export default () => ({ ...tribunal(), ...watchtower(), ...witchpyre() });
