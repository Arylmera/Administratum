// Ordo Machinum's landmarks (ui/art/forge/vista39.*): the forge world's great works, in the round in the 3D view (spec
// docs/superpowers/specs/2026-12-19-vista-design.md D15, D19 row B; the format: docs/theme-packs.md "Landmarks"). Each
// is carved from its drawn views as a visual hull (ui/vox3d.js hull): a voxel stands where S, E (and T where drawn) all
// have ink on its line, so in each row the runs of S and of E multiply; a part is placed where no other part's runs
// cross it (or a T plan cuts the crossings away). In name order, the first stands behind the hall (ui/vista3d.js LAND).
//   manufactorum the cog-crowned manufactorum (the mid layer's landmark, in the round): a works block, a stepped
//                tier, a slab tower, a great cog with open spokes on its neck, two chimneys in line with the tower,
//                its furnace mouth glowing at the foot
//   refinery     a cooling tower (a round plan), its pump house and two stacks with warning lamps
//   titancrane   a titan-sized gantry crane: lattice legs, the bridge, the trolley house and its mast, a ladle of molten
//                metal on its hook
// Chars: the vista slots ('1' trim, '2' body: the 3D view shades it by face, '4' ledges, caps, the cog), 'w' a window
// (whole 2x2 cells on the even grid, counted from the bottom left: the lit hash's cell), 'f' always lit (at most 1.5 %
// of a view's ink, artcheck.js FIRE_MAX). The View, eSet and plan helpers are copied from tools/vista39_art/tier2.mjs.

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

function manufactorum() {
  const U = 56, V = 40, H = 160, S = new View(U, H), E = new View(V, H), e = eSet(E, V), r = rng(11);
  // the works block: banded, vents in pairs, the furnace mouth glowing at its foot
  S.fill(0, 55, 0, 49, '2'); e.fill(0, 39, 0, 49, '2');
  for (let z = 11; z < 49; z += 12) { S.fill(0, 55, z, z, '1'); e.fill(0, 39, z, z, '1'); }
  S.windows(2, 53, 10, 48, (x, z) => x % 6 < 2 && z % 4 === 0 && r() < 0.45);
  E.windows(2, 37, 0, 48, (x, z) => x % 6 < 2 && z % 4 === 0 && r() < 0.45);
  S.fill(21, 34, 0, 8, '1'); S.fill(23, 32, 1, 3, 'f'); S.fill(24, 31, 4, 4, 'f'); // the furnace mouth, its glow
  S.fill(0, 55, 50, 51, '4'); e.fill(0, 39, 50, 51, '4');
  // the stepped tier, ribbed
  S.fill(6, 49, 52, 89, '2'); e.fill(6, 33, 52, 89, '2');
  for (let x = 6; x <= 49; x += 8) S.fill(x, x, 52, 89, '1');
  for (let z = 63; z < 89; z += 12) { S.fill(6, 49, z, z, '1'); e.fill(6, 33, z, z, '1'); }
  S.windows(8, 47, 52, 88, (x, z) => x % 8 > 2 && z % 4 === 0 && r() < 0.35);
  E.windows(8, 31, 52, 88, (x, z) => x % 6 < 2 && z % 4 === 0 && r() < 0.35);
  S.fill(5, 50, 90, 91, '4'); e.fill(5, 34, 90, 91, '4');
  // the slab tower (deep as the chimneys, so its runs never cross theirs), its cap and neck
  S.fill(20, 35, 92, 121, '2'); e.fill(14, 21, 92, 121, '2');
  for (let z = 99; z < 121; z += 8) { S.fill(20, 35, z, z, '1'); e.fill(14, 21, z, z, '1'); }
  S.windows(22, 33, 92, 120, (x, z) => (x === 22 || x === 26 || x === 30) && z % 4 === 0 && r() < 0.5);
  S.fill(18, 37, 122, 123, '4'); e.fill(12, 23, 122, 123, '4');
  S.fill(25, 30, 124, 128, '1'); e.fill(16, 19, 124, 128, '1');
  // two chimneys on the tier, in line with the tower: banded, a lip, a cap
  for (const x of [8, 43]) {
    S.fill(x, x + 4, 92, 133, '2'); for (let z = 100; z < 133; z += 8) S.fill(x, x + 4, z, z, '1');
    S.fill(x - 1, x + 5, 134, 135, '4'); S.fill(x, x + 4, 136, 136, '1');
  }
  e.fill(14, 21, 92, 133, '2'); for (let z = 100; z < 133; z += 8) e.fill(14, 21, z, z, '1');
  e.fill(13, 22, 134, 135, '4'); e.fill(14, 21, 136, 136, '1');
  // the cog on the neck, facing the hall: ten teeth, a rim, six open spokes, the hub and its axle
  const cx = 27.5, cz = 143, R = 12.5, T = R + 3, frac = (v, p) => ((v / p) % 1 + 1) % 1;
  for (let z = cz - 16; z <= cz + 16; z++) for (let x = 0; x < U; x++) {
    const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
    let c = null;
    if (d <= 1.5) c = '1';
    else if (d <= 3.6) c = '4';
    else if (d <= R - 2.6) c = Math.abs(frac(a + Math.PI / 2, Math.PI / 3) - 0.5) > 0.36 ? '4' : null; // the spokes, open between
    else if (d <= R) c = '4';
    else if (d <= T && Math.abs(frac(a + Math.PI / 2, Math.PI / 5) - 0.5) > 0.24) c = '4';
    if (c) S.set(x, z, c);
  }
  e.fill(15, 20, cz - 16, cz + 16, '4'); e.fill(16, 19, cz - 2, cz + 2, '1');
  return { 'manufactorum S': S.rows(), 'manufactorum E': E.rows() };
}

function refinery() {
  const U = 60, V = 44, H = 128, S = new View(U, H), E = new View(V, H), e = eSet(E, V), r = rng(23);
  const cu = 22, cj = 22, top = 96; // the cooling tower's axis, its lip
  const width = z => { const t = z / top, k = t <= 0.72 ? 0.62 + 0.38 * ((0.72 - t) / 0.72) ** 2 : 0.62 + 0.14 * ((t - 0.72) / 0.28) ** 2; return Math.round(40 * k / 2); };
  for (let z = 0; z <= top; z++) {
    const h = width(z), c = z === top || z === top - 1 ? '4' : z === 6 || z === 7 ? '4' : z % 16 === 15 ? '1' : '2';
    S.fill(cu - h, cu + h, z, z, c); e.fill(cj - h, cj + h, z, z, c);
  }
  // the legs at its foot: dark openings between the shell's feet
  for (let x = cu - 18; x <= cu + 18; x += 6) S.fill(x, x + 2, 0, 4, '1');
  for (let j = cj - 18; j <= cj + 18; j += 6) e.fill(j, j + 2, 0, 4, '1');
  // the pump house beside it, full depth, windowed
  S.fill(40, 47, 0, 17, '2'); S.fill(39, 48, 18, 19, '4'); e.fill(2, 41, 0, 17, '2'); e.fill(2, 41, 18, 19, '4');
  S.windows(40, 47, 2, 16, (x, z) => z % 4 === 2 && r() < 0.6);
  E.windows(4, 39, 2, 16, (x, z) => x % 4 === 0 && z % 4 === 2 && r() < 0.5);
  // two stacks in one line (one S run, two E runs: no crossing), banded, a lamp on each lip
  S.fill(50, 53, 0, 123, '2'); for (let z = 10; z < 123; z += 10) S.fill(50, 53, z, z, '1');
  S.fill(49, 54, 124, 125, '4'); S.fill(51, 52, 126, 127, 'f');
  for (const j of [6, 32]) {
    e.fill(j, j + 3, 0, 123, '2'); for (let z = 10; z < 123; z += 10) e.fill(j, j + 3, z, z, '1');
    e.fill(j - 1, j + 4, 124, 125, '4'); e.fill(j + 1, j + 2, 126, 127, 'f');
  }
  // the plan: the round tower, the house, the stacks
  const T = plan(U, V, (u, j) => Math.hypot(u - cu, j - cj) <= 20.5 || (u >= 39 && u <= 48 && j >= 2 && j <= 41) || (u >= 49 && u <= 54 && ((j >= 5 && j <= 10) || (j >= 31 && j <= 36))));
  return { 'refinery S': S.rows(), 'refinery E': E.rows(), 'refinery T': T };
}

function titancrane() {
  const U = 64, V = 40, H = 150, S = new View(U, H), E = new View(V, H), e = eSet(E, V), r = rng(37);
  // a lattice: the body in '2', its X bracing and its posts in '1'
  const lattice = (Vw, x0, x1, z0, z1, set) => {
    const w = x1 - x0 + 1;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const u = x - x0, p = (z - z0) % w, cross = u === p || u === w - 1 - p;
      set(x, z, u === 0 || u === w - 1 || (z - z0) % w === 0 ? '2' : cross ? '2' : '1');
    }
  };
  // the feet, the legs (one E run for both: two legs, no crossing)
  S.fill(0, 11, 0, 5, '2'); S.fill(52, 63, 0, 5, '2'); S.fill(0, 11, 6, 7, '4'); S.fill(52, 63, 6, 7, '4');
  e.fill(12, 27, 0, 5, '2'); e.fill(12, 27, 6, 7, '4');
  lattice(S, 2, 9, 8, 104, (x, z, c) => S.set(x, z, c)); lattice(S, 54, 61, 8, 104, (x, z, c) => S.set(x, z, c));
  lattice(E, V - 1 - 25, V - 1 - 14, 8, 104, (x, z, c) => E.set(x, z, c));
  // the bridge girder across the top
  S.fill(0, 63, 105, 116, '2'); e.fill(12, 27, 105, 116, '2');
  for (let x = 0; x <= 63; x++) for (let z = 107; z <= 114; z++) if ((x + z) % 6 === 0 || (x - z + 600) % 6 === 0) S.set(x, z, '1');
  S.fill(0, 63, 105, 105, '4'); S.fill(0, 63, 116, 116, '4'); e.fill(12, 27, 105, 105, '4'); e.fill(12, 27, 116, 116, '4');
  // the trolley house on it, windowed, its mast and the lamp on the mast
  S.fill(22, 41, 117, 130, '2'); e.fill(8, 31, 117, 130, '2');
  S.windows(23, 40, 118, 129, (x, z) => z % 4 === 2 && r() < 0.6);
  E.windows(9, 30, 118, 129, (x, z) => z % 4 === 2 && r() < 0.6);
  S.fill(21, 42, 131, 132, '4'); e.fill(7, 32, 131, 132, '4');
  S.fill(30, 33, 133, 145, '1'); e.fill(18, 21, 133, 145, '1');
  S.fill(29, 34, 146, 147, '4'); S.fill(31, 32, 148, 149, 'f'); e.fill(17, 22, 146, 147, '4'); e.fill(19, 20, 148, 149, 'f');
  // the hook's cable, the ladle hanging from it, brimming with molten metal
  S.fill(31, 32, 72, 104, '1'); e.fill(19, 20, 72, 104, '1');
  S.fill(27, 36, 70, 71, '1'); e.fill(15, 24, 70, 71, '1'); // the bail
  for (let z = 50; z <= 69; z++) { const k = Math.max(0, Math.floor((58 - z) / 3)); S.fill(24 + k, 39 - k, z, z, z % 6 === 5 ? '1' : '2'); e.fill(14 + k, 25 - k, z, z, z % 6 === 5 ? '1' : '2'); }
  S.fill(26, 37, 69, 69, 'f'); e.fill(16, 23, 69, 69, 'f');
  return { 'titancrane S': S.rows(), 'titancrane E': E.rows() };
}

export default () => ({ ...manufactorum(), ...refinery(), ...titancrane() });
