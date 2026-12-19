// The Arcane Tower's landmarks (ui/art/tower/vista39.*): what stands on and above the cloud sea round the wizard's tower
// (spec docs/superpowers/specs/2026-12-19-vista-design.md D15, D17, D19 row L; plan
// docs/superpowers/plans/2026-12-19-vista-art-tower.md). The world has no city (vista3d "none"): these are the only
// solids in its 3D view. Each from its drawn views carved as a visual hull (ui/vox3d.js hull): a voxel stands where S
// and E (and T where drawn) all have ink on its line, so parts are placed where no other part's runs cross them.
//   spire     a wizard's tower on a crag: a rock needle rising out of the cloud, the banded tower on it, a balcony,
//             a steep roof in steps, one lit window under the eaves
//   isle      a floating rock: an inverted crag hanging over the cloud sea, a ruined hall and a broken tower on it
//   arch      a great stone arch, worn by the wind, its feet in the cloud
// Chars: the vista slots ('1' dark trim and cracks, '2' rock and stone: the 3D view shades it by face, roofs in slot 4,
// '4' ledges and snow), 'w' a dark window, 'f' a lit one; windows whole 2x2 cells on the even grid. Seeded: the same
// bytes on every run. Helpers from tools/vista39_art/tier2.mjs are copied, not shared, so its bytes never move with
// this world.

// A view W wide, H tall, drawn bottom up: set(x, z) with z 0 the bottom row.
class View {
  constructor(W, H) { this.W = W; this.H = H; this.px = Array.from({ length: H }, () => Array(W).fill('.')); }
  set(x, z, c) { if (x >= 0 && x < this.W && z >= 0 && z < this.H) this.px[this.H - 1 - z][x] = c; }
  get(x, z) { return x >= 0 && x < this.W && z >= 0 && z < this.H ? this.px[this.H - 1 - z][x] : '.'; }
  // columns x0..x1, rows z0..z1, inclusive
  fill(x0, x1, z0, z1, c) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, z, c); }
  rows() { return this.px.map(r => r.join('')); }
  // a 2x2 cell on the even grid at (x, z) (snapped down), only where all four are stone ('2')
  cell(x, z, c) { const x0 = x & ~1, z0 = z & ~1, q = [[x0, z0], [x0 + 1, z0], [x0, z0 + 1], [x0 + 1, z0 + 1]]; if (q.every(([a, b]) => this.get(a, b) === '2')) for (const [a, b] of q) this.set(a, b, c); }
}
const rnd = seed => { let k = seed; return () => ((k = (k * 1103515245 + 12345) >>> 0) / 2 ** 32); };

// A crag's profile: for each row z0..z1, a span [l, r] that narrows from w0 to w1 round centre c, its edges jagged
// (a bounded walk), so the rock reads as rock. Painted '2', a crack ('1') down it now and then.
function crag(V, r, c, z0, z1, w0, w1, cracks = true) {
  let jl = 0, jr = 0;
  for (let z = z0; z <= z1; z++) {
    const t = (z - z0) / Math.max(1, z1 - z0), hw = (w0 + (w1 - w0) * t) / 2;
    if (z % 2 === 0) { jl = Math.max(-2, Math.min(2, jl + Math.floor(r() * 3) - 1)); jr = Math.max(-2, Math.min(2, jr + Math.floor(r() * 3) - 1)); }
    V.fill(Math.round(c - hw + jl), Math.round(c + hw - 1 + jr), z, z, '2');
  }
  if (cracks) for (let k = 0; k < 3; k++) { // a crack: a dark line wandering down the face
    let x = Math.round(c - w1 / 2 + r() * w1);
    for (let z = z1 - 2 - Math.floor(r() * 6); z > z0 + 2 && V.get(x, z) === '2'; z--) { V.set(x, z, '1'); if (r() < 0.3) x += r() < 0.5 ? -1 : 1; }
  }
}

function spire() {
  const U = 36, V = 36, H = 156, S = new View(U, H), E = new View(V, H), c = U / 2;
  const r = rnd(11);
  crag(S, r, c, 0, 61, 34, 14); crag(E, r, c, 0, 61, 30, 14);
  for (const W of [S, E]) {
    W.fill(c - 8, c + 7, 62, 63, '4'); // the tower's plinth, snow on it
    W.fill(c - 6, c + 5, 64, 125, '2');
    for (let z = 79; z < 125; z += 16) W.fill(c - 6, c + 5, z, z, '1'); // its courses
    W.fill(c - 8, c + 7, 104, 105, '4'); // the balcony
    W.fill(c - 8, c + 7, 106, 106, '1');
    W.fill(c - 8, c + 7, 126, 127, '4'); // the eaves
    for (let z = 128, w = 14; w >= 2; z += 3, w -= 2) W.fill(c - w / 2, c + w / 2 - 1, z, Math.min(H - 1, z + 2), '2'); // the roof in steps
    W.fill(c - 1, c, H - 4, H - 1, '1'); // the finial
    W.cell(c - 4, 88, 'w'); W.cell(c + 2, 70, 'w'); W.cell(c, 112, 'w');
  }
  S.cell(c - 2, 118, 'f'); // the lit window under the eaves, at the front
  return { 'spire S': S.rows(), 'spire E': E.rows() };
}

function isle() {
  const U = 44, V = 34, H = 112, S = new View(U, H), E = new View(V, H);
  const r = rnd(23);
  // the hanging rock: an inverted crag, its tip low over the sea, a few shards under it
  crag(S, r, 22, 26, 64, 4, 44); crag(E, r, 17, 26, 64, 4, 34);
  for (const [W, xs] of [[S, [9, 33]], [E, [8, 26]]]) for (const x of xs) for (let z = 40, w = 3; z < 56; z++) { W.fill(x - w + 1, x + w - 1, z, z, '2'); if (z % 5 === 0 && w < 5) w++; }
  S.fill(2, 41, 65, 66, '4'); E.fill(2, 31, 65, 66, '4'); // snow on the rock's top
  // the ruined hall: its west wall stub with an arched window, its east end the broken tower (S); E a long wall
  S.fill(5, 12, 67, 86, '2'); for (let x = 5; x <= 12; x++) for (let z = 87; z < 87 + ((x * 7) % 5); z++) S.set(x, z, '2'); // the stub's broken top
  S.fill(8, 9, 72, 79, '.'); S.fill(7, 10, 76, 79, '.'); S.fill(8, 9, 80, 80, '.'); // the window's arch: open
  S.fill(27, 36, 67, 102, '2'); for (let z = 82; z < 102; z += 10) S.fill(27, 36, z, z, '1');
  for (let x = 27; x <= 36; x++) for (let z = 103; z < 103 + ((x * 5) % 7); z++) S.set(x, z, '2'); // broken battlements
  S.fill(13, 26, 67, 72, '2'); // the hall's low wall between
  E.fill(4, 29, 67, 86, '2'); for (let x = 4; x <= 29; x++) for (let z = 87; z < 87 + ((x * 3) % 4); z++) E.set(x, z, '2');
  E.fill(12, 21, 87, 102, '2'); for (let x = 12; x <= 21; x++) for (let z = 103; z < 103 + ((x * 5) % 7); z++) E.set(x, z, '2');
  E.fill(14, 15, 90, 93, '.'); // a loophole through the tower
  S.cell(30, 90, 'w'); E.cell(16, 76, 'w'); E.cell(24, 74, 'w');
  return { 'isle S': S.rows(), 'isle E': E.rows() };
}

function arch() {
  const U = 80, V = 16, H = 92, S = new View(U, H), E = new View(V, H);
  const r = rnd(37);
  // the arch: a rock wall pierced by an ellipse, its top worn, its feet wider; E its thickness, tapering up
  let top = 0;
  for (let x = 0; x < U; x++) {
    if (x % 3 === 0) top = Math.max(-3, Math.min(3, top + Math.floor(r() * 3) - 1));
    const foot = Math.min(x, U - 1 - x), crest = 78 + top - Math.round(Math.abs(x - 39.5) * 0.12) - (foot < 8 ? 2 * (8 - foot) : 0);
    for (let z = 0; z <= crest; z++) {
      const ex = (x - 39.5) / 27, ez = z / 62;
      if (ex * ex + ez * ez >= 1) S.set(x, z, '2');
    }
    for (let z = crest - 1; z <= crest; z++) if (S.get(x, z) === '2') S.set(x, z, '4'); // snow along the crest
  }
  for (let k = 0; k < 4; k++) { let x = 4 + Math.floor(r() * 10) + (k % 2) * 60; for (let z = 50; z > 4 && S.get(x, z) === '2'; z--) { S.set(x, z, '1'); if (r() < 0.25) x += r() < 0.5 ? -1 : 1; } }
  for (let z = 0; z < H; z++) { const hw = Math.max(3, Math.round(8 - z * 0.05)); E.fill(8 - hw, 7 + hw, z, Math.min(z, 80), z <= 80 ? '2' : '.'); }
  E.fill(1, 14, 79, 80, '4');
  return { 'arch S': S.rows(), 'arch E': E.rows() };
}

export default () => ({ ...spire(), ...isle(), ...arch() });
