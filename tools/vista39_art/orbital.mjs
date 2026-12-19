// Orbital Station's landmarks (ui/art/orbital/vista39.*; spec docs/superpowers/specs/2026-12-19-vista-design.md D15,
// D17, D19 row G; plan docs/superpowers/plans/2026-12-19-vista-art-orbital.md). The world has no ground (vista3d
// "none"), so each landmark floats: its views keep their bottom rows clear, and the carved hull (ui/vox3d.js hull) starts
// that many rows above the void's sea, at about the hall's own height. ui/vista3d.js draws no underside on a landmark
// (they stood on the sea), so a floating one is open underneath: the default camera looks down and never sees it.
//   ring    a ring station: a torus seen in the plan (T), its hub and two crossed spokes, a docking mast up and down
//   spar    a docking spar: a tall truss mast with crossed module arms at three heights, solar wings, a beacon
//   cruiser a cruiser: a long wedge hull (its bow toward the hall), a bridge tower, its engines lit at the stern (N)
//   freighter a cargo hauler: a truss spine carrying container blocks, a drive block lit at the stern
//   solar   a solar platform: a cross of four array wings round a core module, its cells drawn in the plan (T)
//   relay   a comms relay: an octagonal core, a long antenna mast, a dish on an arm, a beacon
// The set shipped is the first VISTA39_MAX.count of ORDER (ui/artcheck.js: 4 today; spec D21 asks 4 to 6).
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
import { VISTA39_MAX } from '../../ui/artcheck.js';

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
// The freighter: 92 px long along v, 20 wide; a 6 px truss spine, five containers on it, a drive block at the stern.
function freighter() {
  const U = 20, V = 92, H = 100, S = new View(U, H), E = new View(V, H), N = new View(U, H), r = rng(41);
  const boxes = [[8, 21], [24, 37], [40, 53], [56, 69]], drive = [76, 91]; // E columns (0 the bow side)
  const inBox = x => boxes.some(([a, b]) => x >= a && x <= b);
  // T: j 0 the stern (north): column V-1-j of E. The containers and the drive full width, the spine 6 wide
  const T = plan(U, V, (u, j) => { const x = V - 1 - j; return inBox(x) || (x >= drive[0]) || x < 8 ? true : u >= 7 && u <= 12; });
  for (let x = 0; x < V; x++) {
    if (inBox(x)) { E.fill(x, x, 52, 69, (x - 8) % 16 === 0 || (x - 8) % 16 === 13 ? '1' : '2'); E.set(x, 69, '4'); }
    else if (x >= drive[0]) { E.fill(x, x, 50, 71, '2'); E.set(x, 71, '4'); E.set(x, 50, '1'); }
    else if (x < 8) { const h = 4 + x; E.fill(x, x, 60 - (h >> 1), 61 + (h >> 1), '2'); E.set(x, 61 + (h >> 1), '4'); } // the cab
    else { E.fill(x, x, 58, 63, x % 3 ? '1' : '2'); E.set(x, 63, '4'); } // the spine
  }
  E.windows(0, 7, 56, 66, (x, z) => x === 2 && z === 60);
  E.windows(78, 90, 52, 70, (x, z) => z === 64 && x % 4 === 2 && r() < 0.7);
  E.fill(84, 85, 72, 80, '1'); E.set(84, 81, 'f'); // the mast light
  S.fill(0, U - 1, 50, 71, '2'); S.fill(0, U - 1, 71, 71, '4'); S.fill(0, U - 1, 50, 50, '1');
  for (let x = 4; x < U; x += 5) S.fill(x, x, 51, 70, '1'); // container ribs
  S.fill(9, 10, 72, 80, '1'); S.set(9, 81, 'f');
  N.px = S.px.map(row => [...row].reverse());
  for (const x of [3, 9, 15]) { N.fill(x, x + 1, 56, 64, '1'); N.set(x, 60, 'f'); } // the drive bells
  return { 'freighter S': S.rows(), 'freighter E': E.rows(), 'freighter N': N.rows(), 'freighter T': T };
}

// The solar platform: four array wings (each 30 long, 12 wide) round a core module, 2 rows thick; its cells in T.
function solar() {
  const U = 76, V = 76, H = 80, S = new View(U, H), E = new View(V, H), c = 38;
  const core = (u, j) => Math.abs(u + 0.5 - c) <= 7 && Math.abs(j + 0.5 - c) <= 7;
  const wing = (u, j) => (Math.abs(j + 0.5 - c) <= 6 && Math.abs(u + 0.5 - c) > 8) || (Math.abs(u + 0.5 - c) <= 6 && Math.abs(j + 0.5 - c) > 8);
  const arm = (u, j) => Math.abs(u + 0.5 - c) <= 1 || Math.abs(j + 0.5 - c) <= 1;
  const T = Array.from({ length: V }, (_, j) => Array.from({ length: U }, (_, u) => {
    if (core(u, j)) return (u + j) % 4 === 0 ? '1' : '2';
    if (wing(u, j)) return u % 4 === 0 || j % 4 === 0 ? '1' : '3'; // the cells, framed
    if (arm(u, j)) return '2';
    return '.';
  }).join(''));
  for (const W of [S, E]) {
    W.fill(0, U - 1, 50, 51, '2'); W.fill(0, U - 1, 51, 51, '4'); // the wings, edge on
    W.fill(31, 44, 44, 58, '2'); W.fill(31, 44, 58, 58, '4'); W.fill(31, 44, 44, 44, '1'); // the core
    W.windows(32, 43, 45, 57, (x, z) => z === 54 && x % 4 === 0);
    W.fill(37, 38, 59, 66, '1'); W.fill(36, 39, 67, 67, '4'); W.set(37, 68, 'f'); // the mast, its beacon
  }
  return { 'solar S': S.rows(), 'solar E': E.rows(), 'solar T': T };
}

// The comms relay: an octagonal core, a long antenna mast up, a dish on an arm (along u in S), a beacon.
function relay() {
  const U = 40, V = 20, H = 130, S = new View(U, H), E = new View(V, H);
  const T = plan(U, V, (u, j) => { const cu = u + 0.5 - 10, cj = j + 0.5 - 10; return u >= 20 ? Math.abs(cj) <= 2 || (u >= 30 && Math.abs(cj) <= 8) : Math.abs(cu) + Math.abs(cj) <= 13 && Math.abs(cu) <= 9 && Math.abs(cj) <= 9; });
  S.fill(1, 18, 40, 64, '2'); S.fill(1, 18, 64, 64, '4'); S.fill(1, 18, 40, 40, '1'); S.fill(1, 18, 52, 52, '1');
  S.windows(2, 17, 41, 63, (x, z) => x % 4 === 2 && (z === 44 || z === 56));
  S.fill(9, 10, 65, 120, '1'); for (let z = 70; z < 120; z += 8) S.fill(8, 11, z, z, '4'); S.set(9, 121, 'f'); // the mast
  S.fill(19, 29, 56, 57, '1'); // the dish arm
  for (let z = 44; z <= 72; z++) { const d = Math.abs(z - 58), x = 30 + Math.round((d * d) / 40); S.fill(x, 39, z, z, z === 72 || z === 44 ? '4' : '2'); } // the dish, opening outward
  E.fill(1, 18, 40, 64, '2'); E.fill(1, 18, 64, 64, '4'); E.fill(1, 18, 40, 40, '1'); E.fill(1, 18, 52, 52, '1');
  E.windows(2, 17, 41, 63, (x, z) => x % 4 === 2 && (z === 44 || z === 56));
  E.fill(9, 10, 65, 120, '1'); for (let z = 70; z < 120; z += 8) E.fill(8, 11, z, z, '4'); E.set(9, 121, 'f');
  E.fill(2, 17, 44, 72, '2'); E.fill(2, 17, 72, 72, '4'); E.fill(2, 17, 44, 44, '4'); // the dish, face on
  return { 'relay S': S.rows(), 'relay E': E.rows(), 'relay T': T };
}

const lower = (views, n) => Object.fromEntries(Object.entries(views).map(([k, v]) => [k, k.endsWith(' T') ? v : [...Array(n).fill('.'.repeat(v[0].length)), ...v.slice(0, v.length - n)]]));

// The landmarks by priority, each with its drop; the first VISTA39_MAX.count are shipped.
const ORDER = [[cruiser, 40], [ring, 30], [spar, 30], [freighter, 36], [solar, 20], [relay, 26]];
export default () => Object.assign({}, ...ORDER.slice(0, VISTA39_MAX.count).map(([f, n]) => lower(f(), n)));
