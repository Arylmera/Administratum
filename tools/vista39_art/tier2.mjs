// The base landmarks (ui/art/vista39.*): Ordo Administratum's hive city (spec docs/superpowers/specs/2026-12-19-vista-
// design.md D15, D19 row A; plan docs/superpowers/plans/2026-12-19-vista-landmarks.md). Three buildings, each from its
// drawn views carved as a visual hull (ui/vox3d.js hull): a voxel stands where S, E (and N, W, T where drawn) all have
// ink on its line. So each row's runs in S and in E multiply: a part is drawn where no other part's runs cross it (one
// great west spire, not twin towers and a crossing spire, which would leave ghost blocks where their runs meet).
//   cathedral    a great gothic cathedral rising off its hive stack: buttressed nave, apse, a west front, one great
//                spire with crockets and the aquila on its point (the mid layer's landmark, in the round)
//   habspire     a hab-spire in octagonal tiers under a beacon on a mast
//   manufactorum a manufactorum block under a sawtooth roof, three chimney stacks
// Chars: the vista slots ('1' trim, '2' body: the 3D view shades it by face, '4' ledges, caps, the aquila) and 'w', a
// window, whole 2x2 cells on the even grid (the lit hash's cell). The front (S) looks at the hall (vista3d.js).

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

// The aquila, top down, centred: two heads, the wings spread with stepped feathers (a darker parting), the tail.
const AQUILA = ['44.44', '44444', '1444441', '4444444444444444444444', '4144144414444441441441', '41441441444441441441', '1441441441441', '44444444', '444444', '4444'];

function cathedral() {
  const U = 32, V = 56, H = 150, S = new View(U, H), E = new View(V, H), e = eSet(E, V), mid = (U - 1) / 2, vmid = 48.5;
  const piers = [8, 14, 20, 26, 32, 38];
  const T = plan(U, V, (u, j) => (u >= 8 && u <= 23 && j >= 6 && j <= 43) // the nave
    || (u >= 10 && u <= 21 && j >= 2 && j <= 5) // the apse
    || piers.some(p => j >= p && j <= p + 2 && ((u >= 4 && u <= 7) || (u >= 24 && u <= 27))) // the flying buttresses' piers
    || (u >= 8 && u <= 23 && j >= 44 && j <= 53) // the west front
    || (j >= 48 && j <= 49)); // the aquila's span (low down: buttress fins on the west front)
  let k = 0; const r = () => ((k = (k * 1103515245 + 12345) >>> 0) / 2 ** 32);
  // the hive spire it stands on, narrower than the church, banded, windows denser low
  S.fill(8, 23, 0, 39, '2'); e.fill(12, 43, 0, 39, '2');
  for (let z = 9; z < 39; z += 10) { S.fill(8, 23, z, z, '1'); e.fill(12, 43, z, z, '1'); }
  S.windows(8, 23, 0, 38, (x, z) => x % 4 === 2 && z % 4 === 0 && r() < (z < 20 ? 0.6 : 0.35));
  E.windows(12, 43, 0, 38, (x, z) => x % 4 === 2 && z % 4 === 0 && r() < (z < 20 ? 0.6 : 0.35));
  // the corbels flaring out to carry the church, its cornice
  for (let z = 40; z <= 43; z++) { const d = 4 + Math.round(((z - 40) * 4) / 3); S.fill(12 - d, 19 + d, z, z, z === 43 ? '2' : '1'); e.fill(16 - d * 2, 39 + d * 2, z, z, z === 43 ? '2' : '1'); }
  S.fill(3, 28, 44, 45, '4'); e.fill(1, 55, 44, 45, '4');
  // the walls: the piers step in twice (flying buttresses), the apse lower than the nave
  S.fill(4, 27, 46, 57, '2'); S.fill(5, 26, 58, 63, '2'); S.fill(8, 23, 64, 69, '2');
  for (const [a, b, z] of [[4, 27, 57], [5, 26, 63]]) S.fill(a, b, z, z, '4');
  e.fill(2, 55, 46, 63, '2'); e.fill(6, 55, 64, 69, '2');
  for (const p of piers.slice(0, -1)) e.fill(p + 4, p + 5, 48, 61, 'w'); // the nave's lancets between the piers
  for (let z = 50; z <= 65; z += 2) for (let x = 10; x <= 20; x += 2) { const d = Math.hypot(x + 1 - 16, z + 1 - 59); if (d >= 3.5 && d <= 5.5) S.fill(x, x + 1, z, z + 1, 'w'); } // the rose window
  S.fill(14, 17, 46, 51, '1'); // the door
  S.fill(7, 24, 70, 71, '4'); e.fill(5, 55, 70, 71, '4'); // the nave's cornice
  // a steep gable over nave and front
  for (let z = 72; z <= 79; z++) { const l = 8 + Math.floor((z - 72) / 2); S.fill(l, U - 1 - l, z, z, '2'); }
  e.fill(6, 55, 72, 79, '2');
  // the great spire's tower over the west front, its belfry, the long crocketed spire, the aquila on its point
  S.fill(11, 20, 80, 103, '2'); e.fill(44, 53, 80, 103, '2');
  for (const z of [91, 103]) { S.fill(11, 20, z, z, '4'); e.fill(44, 53, z, z, '4'); }
  S.windows(11, 20, 82, 101, (x, z) => (x === 12 || x === 18) && z !== 90); E.windows(44, 53, 82, 101, (x, z) => (x === 44 || x === 50) && z !== 90);
  S.fill(10, 21, 104, 105, '4'); e.fill(43, 54, 104, 105, '4');
  for (let z = 106; z <= 139; z++) {
    const hw = Math.max(1, 4 - Math.floor((z - 106) / 9)), c = (z - 106) % 5 === 4 ? '4' : '2', w = c === '4' && hw > 1 ? hw + 1 : hw;
    S.fill(Math.round(mid - w + 0.5), Math.round(mid + w - 0.5), z, z, c); e.fill(Math.round(vmid - w + 0.5), Math.round(vmid + w - 0.5), z, z, c);
  }
  AQUILA.forEach((row, i) => { const z = H - 1 - i, x0 = Math.round(mid - (row.length - 1) / 2); for (let x = 0; x < row.length; x++) if (row[x] !== '.') S.set(x0 + x, z, row[x]); e.fill(48, 49, z, z, '4'); });
  return { 'cathedral S': S.rows(), 'cathedral E': E.rows(), 'cathedral T': T };
}

function habspire() {
  const U = 24, V = 24, H = 128, S = new View(U, H), E = new View(V, H);
  const T = plan(U, V, (u, j) => Math.min(u, U - 1 - u) + Math.min(j, V - 1 - j) >= 4); // octagonal
  const tiers = [[0, 23, 0, 63], [3, 20, 66, 95], [6, 17, 98, 113]], ledges = [[0, 23, 64, 65], [2, 21, 96, 97], [5, 18, 114, 115]];
  let k = 7; const r = () => ((k = (k * 1103515245 + 12345) >>> 0) / 2 ** 32);
  for (const W of [S, E]) {
    for (const [a, b, z0, z1] of tiers) { W.fill(a, b, z0, z1, '2'); for (let z = z0 + 15; z < z1; z += 16) W.fill(a, b, z, z, '1'); }
    for (const [a, b, z0, z1] of ledges) W.fill(a, b, z0, z1, '4');
    W.windows(1, 22, 0, 62, (x, z) => x % 4 === 2 && z % 4 === 0 && r() < (z < 32 ? 0.6 : 0.4));
    W.windows(4, 19, 66, 94, (x, z) => x % 4 === 0 && z % 4 === 2 && r() < 0.35);
    W.windows(7, 16, 98, 112, (x, z) => x % 4 === 0 && z % 6 === 0 && r() < 0.3);
    W.fill(9, 14, 116, 119, '2'); W.fill(8, 15, 120, 121, '4'); // the beacon's housing, its lamp deck
    W.fill(11, 12, 122, 125, '1'); W.fill(10, 13, 126, 127, '4'); // the mast, the beacon
  }
  return { 'habspire S': S.rows(), 'habspire E': E.rows(), 'habspire T': T };
}

function manufactorum() {
  const U = 48, V = 32, H = 100, S = new View(U, H), E = new View(V, H), e = eSet(E, V);
  let k = 3; const r = () => ((k = (k * 1103515245 + 12345) >>> 0) / 2 ** 32);
  S.fill(0, 47, 0, 59, '2'); e.fill(0, 31, 0, 59, '2');
  for (let z = 13; z < 59; z += 14) { S.fill(0, 47, z, z, '1'); e.fill(0, 31, z, z, '1'); }
  S.windows(2, 45, 0, 58, (x, z) => x % 6 < 2 && z % 4 === 0 && r() < 0.5);
  E.windows(2, 29, 0, 58, (x, z) => x % 6 < 2 && z % 4 === 0 && r() < 0.5);
  S.fill(0, 47, 60, 61, '4'); e.fill(0, 31, 60, 61, '4');
  // the sawtooth roof: its teeth along v (E's profile), each 8 deep
  S.fill(0, 47, 62, 69, '2');
  for (let j = 0; j < V; j++) { const t = j % 8; if (t > 0) e.fill(j, j, 62, 62 + Math.min(7, t), '2'); }
  // three chimney stacks on one row: S's runs times E's one run
  const stacks = [6, 21, 36];
  for (const x of stacks) {
    S.fill(x, x + 5, 62, 95, '2'); for (let z = 70; z < 95; z += 8) S.fill(x, x + 5, z, z, '1');
    S.fill(x - 1, x + 6, 96, 97, '4'); S.fill(x + 1, x + 4, 98, 99, '1');
  }
  e.fill(12, 17, 62, 95, '2'); for (let z = 70; z < 95; z += 8) e.fill(12, 17, z, z, '1');
  e.fill(11, 18, 96, 97, '4'); e.fill(13, 16, 98, 99, '1');
  return { 'manufactorum S': S.rows(), 'manufactorum E': E.rows() };
}

export default () => ({ ...cathedral(), ...habspire(), ...manufactorum() });
