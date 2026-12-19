// Ordo Xenos's landmarks (ui/art/xenos/vista39.*): the ruins of a dead xenos city (spec
// docs/superpowers/specs/2026-12-19-vista-design.md D15, D19 row C; docs/theme-packs.md "Landmarks"). Three, each
// carved from its drawn views as a visual hull (ui/vox3d.js hull): a voxel stands where every drawn view has ink on its
// line. Nothing human or gothic: no floors of windows, no pointed arches.
//   monolith  a tall black slab, its top cut on a slant, carved channels and a few glowing glyphs
//   spire     a great ribbed spire, round (a disc plan), swelling at a collar of apertures, its crown snapped
//   ringgate  a broken ring standing on a low plinth, a wedge of its rim fallen away, glyphs on the inner rim
// Chars: '1' dark trim and carved lines, '2' body (shaded by face in 3D), '4' ribs and ledges, 'w' an aperture (whole
// 2x2 cells on the even grid, from the view's bottom left), 'f' a bioluminescent glyph (at most 1.5 % of a view's ink).
// The View helper follows tools/vista39_art/tier2.mjs.

// A view W wide, H tall, drawn bottom up: set(x, z) with z 0 the bottom row.
class View {
  constructor(W, H) { this.W = W; this.H = H; this.px = Array.from({ length: H }, () => Array(W).fill('.')); }
  set(x, z, c) { if (x >= 0 && x < this.W && z >= 0 && z < this.H) this.px[this.H - 1 - z][x] = c; }
  get(x, z) { return x >= 0 && x < this.W && z >= 0 && z < this.H ? this.px[this.H - 1 - z][x] : '.'; }
  fill(x0, x1, z0, z1, c) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, z, c); }
  rows() { return this.px.map(r => r.join('')); }
  // a 2x2 aperture with its lower left at (x, z), both even, where all four cells are body ('2')
  hole(x, z) { const c = [[x, z], [x + 1, z], [x, z + 1], [x + 1, z + 1]]; if (!(x & 1) && !(z & 1) && c.every(([a, b]) => this.get(a, b) === '2')) for (const [a, b] of c) this.set(a, b, 'w'); }
}
const plan = (U, V, inside) => Array.from({ length: V }, (_, j) => Array.from({ length: U }, (_, u) => (inside(u, j) ? '2' : '.')).join(''));

function monolith() {
  const U = 22, V = 10, H = 118, S = new View(U, H), E = new View(V, H);
  // S: the slab, a step of plinth, the top cut on a slant (high on the left)
  S.fill(0, U - 1, 0, 3, '1'); S.fill(0, U - 1, 4, 5, '4');
  for (let x = 1; x < U - 1; x++) S.fill(x, x, 6, H - 1 - Math.round((x - 1) * 0.9), '2');
  for (const x of [5, U - 6]) for (let z = 10; z < H - 30; z++) S.set(x, z, '1'); // two carved channels
  for (let z = 16; z < H - 30; z += 14) S.fill(6, U - 7, z, z, '1'); // carved bands between them
  for (const [x, z] of [[10, 23], [12, 51], [10, 79]]) { S.set(x, z, 'f'); S.set(x + 1, z, 'f'); } // glyphs
  // E: the edge, the same slant seen side on (a wedge stepping back)
  E.fill(0, V - 1, 0, 3, '1'); E.fill(0, V - 1, 4, 5, '4'); E.fill(1, V - 2, 6, H - 1, '2');
  for (let z = 16; z < H - 30; z += 14) E.fill(2, V - 3, z, z, '1');
  return { 'monolith S': S.rows(), 'monolith E': E.rows() };
}

function spire() {
  const U = 30, V = 30, H = 152, S = new View(U, H), E = new View(V, H), mid = (U - 1) / 2;
  const T = plan(U, V, (u, j) => Math.hypot(u - mid, j - mid) <= 14.6); // round
  const crown = 128;
  const half = z => {
    if (z < 8) return 15 - Math.floor(z / 3); // the clawed root
    const t = z / H;
    return Math.max(1, 12 * (1 - 0.7 * t) + 3.5 * Math.exp(-(((z - 66) / 8) ** 2))); // tapering, the collar's swell
  };
  for (const [W, lean] of [[S, 1], [E, 0]]) {
    for (let z = 0; z < H; z++) {
      let hw = half(z), c = mid;
      if (z >= crown) { const t = (z - crown) / (H - crown); hw = Math.max(0.6, hw * (1 - t)); c = mid + lean * 3 * t; } // the snapped crown, a needle leaning on in S
      const rib = z >= 8 && z < crown && z % 7 === 6, w = rib ? hw + 1 : hw;
      W.fill(Math.round(c - w), Math.round(c + w) - 1, z, z, z < 8 && z % 3 === 0 ? '1' : rib ? '4' : '2');
    }
    for (let z = 60; z <= 72; z += 4) for (let x = 8; x <= 20; x += 4) W.hole(x, z); // the collar's apertures
    W.hole(14, 100); W.hole(14, 40);
    W.set(14, 88, 'f'); W.set(15, 88, 'f'); // a glyph glowing on the shaft
  }
  return { 'spire S': S.rows(), 'spire E': E.rows(), 'spire T': T };
}

function ringgate() {
  const U = 72, V = 12, H = 84, S = new View(U, H), E = new View(V, H), cx = (U - 1) / 2, cz = 44, R = 34, r = 23;
  S.fill(6, U - 7, 0, 5, '2'); S.fill(4, U - 5, 6, 7, '4'); // the plinth, its ledge
  for (let z = 8; z < H; z++) for (let x = 0; x < U; x++) {
    const d = Math.hypot(x - cx, z - cz), a = (Math.atan2(z - cz, x - cx) * 180) / Math.PI;
    if (d > R || d < r) continue;
    if (a > 28 && a < 62) continue; // the fallen wedge
    if (z < 10 && d > r + 2 && Math.abs(x - cx) < r) continue; // the plinth carries the rim's foot only
    S.set(x, z, d > R - 2 || d < r + 2 ? '4' : Math.round(a / 15) % 2 && d > r + 4 && d < R - 4 ? '1' : '2'); // rims, ribbed
  }
  for (const a of [100, 140, 200, 250, 330]) { const t = (a * Math.PI) / 180, x = Math.round(cx + (r + 3) * Math.cos(t)), z = Math.round(cz + (r + 3) * Math.sin(t)); S.set(x, z, 'f'); } // glyphs on the inner rim
  // E: the ring's thickness side on, on the plinth
  E.fill(0, V - 1, 0, 5, '2'); E.fill(0, V - 1, 6, 7, '4'); E.fill(2, V - 3, 8, cz + R, '2');
  for (let z = 12; z < cz + R; z += 8) E.fill(2, V - 3, z, z, '4');
  return { 'ringgate S': S.rows(), 'ringgate E': E.rows() };
}

export default () => ({ ...monolith(), ...ringgate(), ...spire() });
