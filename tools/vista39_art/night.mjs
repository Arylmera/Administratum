// Ordo Malleus's landmarks (ui/art/night/vista39.*): the fortress-monastery's great buildings under the warp storm, in
// the round in the 3D view (spec docs/superpowers/specs/2026-12-19-vista-design.md D15, D19 row D; the format:
// docs/theme-packs.md "Landmarks"). Each is carved from its drawn views as a visual hull (ui/vox3d.js hull): a voxel
// stands where S, E (and T where drawn) all have ink on its line, so in each row the runs of S and of E multiply; parts
// are placed so their runs never cross (or they cross on purpose: four corner turrets are two runs times two). In name
// order, the first stands behind the hall (ui/vista3d.js LAND).
//   cathedral the armoured cathedral (the mid layer's landmark, in the round): a plated plinth, low aisles under the
//             nave, a rose window, the great tower over the front with its machicolated parapet, the belfry, a plated
//             spire and the hammer on its point
//   keep      a bastion keep: a battered foot, a banded shaft, an overhanging parapet with a witch-fire brazier, four
//             corner turrets under cones
//   spire     a monastery spire on an octagonal plan, lancets, a belfry, a crocketed needle, the witch-light on its tip
// Chars: the vista slots ('1' trim, '2' body: the 3D view shades it by face, '3' plate, '4' ledges, caps, the hammer),
// 'w' a window (whole 2x2 cells on the even grid, counted from the bottom left: the lit hash's cell), 'f' always lit,
// the pale violet witch-fire (at most 1.5 % of a view's ink, artcheck.js FIRE_MAX). The View, eSet and plan helpers are
// copied from tools/vista39_art/tier2.mjs.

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
// armour plate across a band: the body in '3' with a rivet line ('1') every third column
const plate = (W, x0, x1, z0, z1) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) W.set(x, z, (x - x0) % 3 === 1 && z === z0 ? '1' : '3'); };

function cathedral() {
  const U = 44, V = 56, H = 156, S = new View(U, H), E = new View(V, H), e = eSet(E, V), r = rng(5);
  // the plinth: plated bands, a great door
  S.fill(0, 43, 0, 31, '2'); e.fill(0, 55, 0, 31, '2');
  for (const z0 of [8, 20]) { plate(S, 0, 43, z0, z0 + 2); plate(E, 0, 55, z0, z0 + 2); }
  S.windows(2, 41, 12, 30, (x, z) => x % 6 === 2 && z % 4 === 0 && r() < 0.35);
  E.windows(2, 53, 0, 30, (x, z) => x % 6 === 2 && z % 4 === 0 && r() < 0.35);
  S.fill(18, 25, 0, 11, '1'); S.fill(19, 24, 12, 13, '1'); S.fill(20, 23, 14, 14, '1'); // the great door, its arch
  S.fill(0, 43, 32, 33, '4'); e.fill(0, 55, 32, 33, '4');
  // the aisles, their buttresses (trim) and lancets, their parapet
  S.fill(2, 41, 34, 53, '2'); e.fill(4, 51, 34, 53, '2');
  for (let x = 9; x <= 45; x += 6) E.fill(x, x + 1, 34, 53, '1'); // the buttresses, between the lancets
  for (let x = 6; x <= 48; x += 6) E.fill(x, x + 1, 38, 49, 'w'); // tall lancets, whole cells on E's own even grid
  S.fill(1, 42, 54, 55, '4'); e.fill(3, 52, 54, 55, '4');
  for (let x = 1; x <= 42; x += 3) S.set(x, 55, '1'); for (let x = 3; x <= 52; x += 3) E.set(x, 55, '1'); // merlons by shade
  // the nave over them: plated, a rose window on its front, its parapet
  S.fill(8, 35, 56, 79, '2'); e.fill(8, 51, 56, 79, '2');
  plate(S, 8, 35, 56, 57); plate(E, 4, 47, 56, 57);
  for (let z = 60; z <= 76; z += 2) for (let x = 12; x <= 30; x += 2) { const d = Math.hypot(x + 1 - 22, z + 1 - 68); if (d >= 4 && d <= 6.5) S.fill(x, x + 1, z, z + 1, 'w'); }
  S.fill(21, 22, 67, 68, '4');
  E.windows(10, 46, 60, 76, (x, z) => x % 6 === 2 && z % 8 === 0 && r() < 0.6);
  S.fill(7, 36, 80, 81, '4'); e.fill(7, 52, 80, 81, '4');
  for (let x = 7; x <= 36; x += 3) S.set(x, 81, '1');
  // the great tower over the front, flush with it: plated bands, a machicolated parapet
  S.fill(12, 31, 82, 113, '2'); e.fill(36, 51, 82, 113, '2');
  for (const z0 of [90, 102]) { plate(S, 12, 31, z0, z0 + 1); plate(E, 4, 19, z0, z0 + 1); }
  S.windows(14, 29, 82, 112, (x, z) => (x === 16 || x === 26) && z % 8 === 4);
  E.windows(38, 49, 82, 112, (x, z) => (x === 8 || x === 14) && z % 8 === 4);
  S.fill(10, 33, 114, 115, '4'); e.fill(34, 53, 114, 115, '4');
  S.fill(10, 33, 116, 118, '2'); e.fill(34, 53, 116, 118, '2');
  for (let x = 10; x <= 33; x += 3) S.fill(x, x, 116, 118, '1');
  // the belfry, dark openings
  S.fill(15, 28, 119, 128, '2'); e.fill(39, 48, 119, 128, '2');
  S.fill(18, 25, 121, 126, '1'); E.fill(V - 1 - 46, V - 1 - 41, 121, 126, '1');
  S.fill(14, 29, 129, 130, '4'); e.fill(38, 49, 129, 130, '4');
  // the plated spire, stepping in
  for (let z = 131, hw = 6; z <= 144; z++) {
    if ((z - 131) % 4 === 3 && hw > 1) hw--;
    const c = (z - 131) % 4 === 0 ? '4' : '3';
    S.fill(22 - hw, 21 + hw, z, z, c); e.fill(44 - hw, 43 + hw, z, z, c);
  }
  // the hammer on its point: the haft, the head bound in two bands
  S.fill(21, 22, 145, 155, '1'); e.fill(43, 44, 145, 155, '1');
  S.fill(15, 28, 149, 153, '4'); S.fill(17, 17, 149, 153, '1'); S.fill(26, 26, 149, 153, '1'); e.fill(42, 45, 149, 153, '4');
  return { 'cathedral S': S.rows(), 'cathedral E': E.rows() };
}

function keep() {
  const U = 36, V = 36, H = 112, S = new View(U, H), E = new View(V, H), e = eSet(E, V), r = rng(9);
  for (const [W, f] of [[S, (a, b, z0, z1, c) => S.fill(a, b, z0, z1, c)], [E, e.fill]]) {
    f(0, 35, 0, 7, '2'); f(0, 35, 8, 9, '4'); // the battered foot
    f(3, 32, 10, 71, '2');
    for (let z = 21; z < 71; z += 12) f(3, 32, z, z, '1');
    plate(W, 3, 32, 40, 41);
    f(1, 34, 72, 73, '4'); f(1, 34, 74, 77, '2'); // the machicolated parapet, overhanging
    for (let x = 1; x <= 34; x += 3) f(x, x, 74, 75, '1');
    f(1, 34, 78, 79, '4');
    // four corner turrets (two runs times two), their cones and finials
    for (const a of [1, 27]) {
      f(a, a + 7, 80, 95, '2'); f(a, a + 7, 88, 88, '1');
      for (let z = 96, hw = 4; hw >= 1; z += 2, hw--) f(a + 4 - hw, a + 3 + hw, z, z + 1, '4');
      f(a + 3, a + 4, 104, 107, '1');
    }
  }
  S.windows(5, 30, 12, 70, (x, z) => (x === 8 || x === 16 || x === 24) && z % 8 === 4 && r() < 0.5);
  E.windows(5, 30, 12, 70, (x, z) => (x === 10 || x === 22) && z % 8 === 4 && r() < 0.5);
  S.fill(13, 22, 0, 11, '1'); // the gate
  S.fill(15, 18, 80, 81, 'f'); S.fill(14, 19, 79, 79, '1'); // a witch-fire brazier on the parapet, between the turrets
  return { 'keep S': S.rows(), 'keep E': E.rows() };
}

function spire() {
  const U = 24, V = 24, H = 140, S = new View(U, H), E = new View(V, H), r = rng(13);
  const T = plan(U, V, (u, j) => Math.min(u, U - 1 - u) + Math.min(j, V - 1 - j) >= 5); // octagonal
  for (const W of [S, E]) {
    W.fill(0, 23, 0, 11, '2'); W.fill(0, 23, 12, 13, '4');
    W.fill(3, 20, 14, 79, '2');
    for (let z = 29; z < 79; z += 16) W.fill(3, 20, z, z, '1');
    for (let x = 6; x <= 16; x += 6) for (let z = 16; z <= 72; z += 16) if (r() < 0.55) W.fill(x, x + 1, z, z + 7, 'w'); // lancets: 2 cells tall, twice
    W.fill(2, 21, 80, 81, '4');
    W.fill(6, 17, 82, 101, '2'); W.fill(9, 14, 85, 98, '1'); // the belfry
    W.fill(5, 18, 102, 103, '4');
    for (let z = 104, hw = 6; z <= 131; z++) { // the needle, crocketed
      if ((z - 104) % 5 === 4 && hw > 1) hw--;
      W.fill(12 - hw, 11 + hw, z, z, (z - 104) % 5 === 0 ? '4' : '2');
    }
    W.fill(11, 12, 132, 133, 'f'); W.fill(11, 12, 134, 139, '1'); // the witch-light, the finial
  }
  return { 'spire S': S.rows(), 'spire E': E.rows(), 'spire T': T };
}

export default () => ({ ...cathedral(), ...keep(), ...spire() });
