// Orbital Station's landmarks (ui/art/orbital/vista39.*; spec docs/superpowers/specs/2026-12-19-vista-design.md D15,
// D17, D19 row G; plan docs/superpowers/plans/2026-12-19-vista-art-orbital.md). The world has no ground (vista3d
// "none"), so each landmark floats: its views keep their bottom rows clear, and the carved hull (ui/vox3d.js hull) starts
// that many rows above the void's sea, at about the hall's own height. ui/vista3d.js draws no underside on a landmark
// (they stood on the sea), so a floating one is open underneath: the default camera looks down and never sees it.
//   ring    a ring station: a torus seen in the plan (T), its hub and two crossed spokes, a docking mast up and down
//   spar    a docking spar: a tall truss mast with crossed module arms at three heights, solar wings, a beacon
//   cruiser a cruiser: a long wedge hull (its bow toward the hall), a bridge tower, its engines lit at the stern (N)
// Chars: the vista slots ('1' trim, '2' body: the 3D view shades it by face, '4' ledges and the sunlit rims), 'w' a
// window, whole 2x2 cells on the even grid, 'f' always lit (the beacons, the engines). The View class is copied from
// tools/vista39_art/tier2.mjs, not shared, so the base's bytes never move with this world.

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
const rng = seed => { let k = seed; return () => ((k = (k * 1103515245 + 12345) >>> 0) / 2 ** 32); };

// The ring station: an 80 px torus, 6 rows thick, floating with its band at rows 70..75.
function ring() {
  const U = 80, V = 80, H = 120, S = new View(U, H), E = new View(V, H), c = (U - 1) / 2, r = rng(11);
  const T = plan(U, V, (u, j) => {
    const d = Math.hypot(u - c, j - c);
    return (d >= 32 && d <= 39.5) || d <= 7 || (Math.abs(u - c) <= 1.5 && d <= 33) || (Math.abs(j - c) <= 1.5 && d <= 33);
  });
  for (const W of [S, E]) {
    W.fill(0, U - 1, 70, 75, '2'); W.fill(0, U - 1, 75, 75, '4'); W.fill(0, U - 1, 70, 70, '1'); // the band, its sunlit rim
    W.fill(33, 46, 62, 84, '2'); W.fill(33, 46, 84, 84, '4'); W.fill(33, 46, 62, 62, '1'); // the hub
    W.windows(2, U - 3, 71, 74, (x, z) => z === 72 && x % 6 === 2 && r() < 0.55);
    W.windows(34, 45, 63, 69, (x, z) => x % 4 === 2 && r() < 0.6); W.windows(34, 45, 76, 83, (x, z) => x % 4 === 2 && r() < 0.6);
    W.fill(38, 41, 85, 104, '2'); for (let z = 88; z < 104; z += 4) W.fill(38, 41, z, z, '1'); // the docking mast up
    W.fill(36, 43, 105, 106, '4'); W.fill(39, 40, 107, 107, 'f');
    W.fill(38, 41, 48, 61, '2'); W.fill(37, 42, 47, 47, '4'); // the mast down, its lower dock
  }
  return { 'ring S': S.rows(), 'ring E': E.rows(), 'ring T': T };
}

// The docking spar: a 6 px truss mast from row 40 to 150, module arms crossing it (along u in S at rows 70 and 118,
// along v in E at row 94: never at one height, so their runs do not cross), solar wings at its foot, a beacon on top.
function spar() {
  const U = 64, V = 64, H = 160, S = new View(U, H), E = new View(V, H), c = 29, r = rng(23);
  for (const W of [S, E]) {
    W.fill(c, c + 5, 40, 150, '2');
    for (let z = 42; z < 150; z += 6) { W.fill(c, c + 5, z, z, '1'); W.set(c + 1 + ((z / 6) % 4), z + 2, '1'); } // the lattice
    W.fill(c - 1, c + 6, 151, 152, '4'); W.fill(c + 2, c + 3, 153, 154, '1'); W.fill(c + 2, c + 3, 155, 155, 'f'); // the beacon
    W.fill(c - 2, c + 7, 40, 41, '4'); // the foot ring
  }
  const arm = (W, z) => { // a module arm across the whole view, its end docks
    W.fill(2, U - 3, z, z + 7, '2'); W.fill(2, U - 3, z + 7, z + 7, '4'); W.fill(2, U - 3, z, z, '1');
    for (let x = 10; x < U - 3; x += 10) W.fill(x, x, z + 1, z + 6, '1');
    W.windows(3, U - 4, z + 1, z + 6, (x, zz) => zz === z + 2 && x % 4 === 0 && r() < 0.6);
    W.fill(0, 1, z + 2, z + 5, '4'); W.fill(U - 2, U - 1, z + 2, z + 5, '4');
  };
  arm(S, 70); arm(S, 118); arm(E, 94);
  // the solar wings at the foot: a long thin panel along u (S) at rows 50..53, panel lines every 4
  S.fill(0, U - 1, 50, 53, '2'); S.fill(0, U - 1, 53, 53, '4');
  for (let x = 3; x < U; x += 4) S.fill(x, x, 50, 52, '1');
  return { 'spar S': S.rows(), 'spar E': E.rows() };
}

// The cruiser: 92 px long along v (E: its left column the bow, toward the hall), 24 wide, a wedge plan (T), floating
// with its keel at row 60; a bridge tower aft; its stern (N) shows four engine bells lit.
function cruiser() {
  const U = 24, V = 92, H = 110, S = new View(U, H), E = new View(V, H), N = new View(U, H), r = rng(37);
  const T = plan(U, V, (u, j) => { // j 0 the stern (north), V-1 the bow (south, toward the hall)
    const half = j > 50 ? 12 * (1 - (j - 50) / 44) : 12;
    return Math.abs(u + 0.5 - U / 2) <= half;
  });
  // E: its columns run toward -v: column 0 the bow (south), V-1 the stern. The deck rises from the bow's point over a flat
// keel line (seen from above, the default camera sees a sloping prow, not a stepped underside).
  for (let x = 0; x < V; x++) {
    const h = x < 40 ? 3 + Math.round((x / 40) * 13) : 16, z0 = 60; // a flat keel line, the prow sloping up to the deck
    E.fill(x, x, z0, z0 + h - 1, '2'); E.set(x, z0 + h - 1, '4'); E.set(x, z0, '1');
  }
  for (let x = 44; x < V; x += 12) E.fill(x, x, 61, 74, '1'); // armour seams
  E.windows(30, V - 6, 64, 72, (x, z) => z === 66 && x % 6 === 0 && r() < 0.6);
  E.fill(56, 80, 76, 86, '2'); E.fill(56, 80, 86, 86, '4'); E.fill(60, 74, 87, 90, '2'); E.fill(60, 74, 90, 90, '4'); // the bridge tower
  E.windows(60, 78, 78, 84, (x, z) => z === 80 && x % 4 === 0 && r() < 0.7);
  E.fill(70, 70, 91, 98, '1'); E.set(70, 99, 'f'); // its mast light
  E.fill(V - 1, V - 1, 63, 72, '1'); // the stern plate
  E.fill(40, V - 4, 58, 59, '1'); // the keel
  // S: its section, seen bow on: the hull 24 wide, the tower 8 wide on its back, the keel
  S.fill(0, U - 1, 60, 75, '2'); S.fill(0, U - 1, 75, 75, '4'); S.fill(0, U - 1, 60, 60, '1');
  S.fill(8, 15, 76, 90, '2'); S.fill(8, 15, 86, 86, '4'); S.fill(8, 15, 90, 90, '4'); S.fill(11, 12, 91, 98, '1'); S.set(11, 99, 'f'); S.set(12, 99, 'f');
  S.fill(6, 17, 58, 59, '1');
  // N: the stern, S's outline with four engine bells, their glow in f
  N.px = S.px.map(row => [...row].reverse());
  for (const x of [2, 8, 14, 20]) { N.fill(x, x + 1, 62, 64, '1'); N.fill(x, x + 1, 66, 67, '1'); N.set(x, 66, 'f'); N.fill(x, x + 1, 69, 72, '1'); }
  N.fill(1, U - 2, 65, 65, '1'); N.fill(1, U - 2, 68, 68, '1');
  return { 'cruiser S': S.rows(), 'cruiser E': E.rows(), 'cruiser N': N.rows(), 'cruiser T': T };
}

// Lower a landmark by n rows (its views' bottom rows are clear, so it still floats): the default 3D camera (pitch 0.75)
// looks down past the horizon, so a landmark floating at the hall's height stays above its frame; lowered, the cruiser
// behind the hall reaches into it. The plan T is a plan: unchanged. Lowest ink after it: cruiser row 18, ring 17, spar 10.
const lower = (views, n) => Object.fromEntries(Object.entries(views).map(([k, v]) => [k, k.endsWith(' T') ? v : [...Array(n).fill('.'.repeat(v[0].length)), ...v.slice(0, v.length - n)]]));

export default () => ({ ...lower(cruiser(), 40), ...lower(ring(), 30), ...lower(spar(), 30) });
