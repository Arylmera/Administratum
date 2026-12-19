// Rain City's landmarks (ui/art/rain/vista39.*): what stands out of the wet city round the hall (spec
// docs/superpowers/specs/2026-12-19-vista-design.md D15, D19 row I; plan docs/superpowers/plans/2026-12-19-vista-art-rain.md).
// Each from its drawn views carved as a visual hull (ui/vox3d.js hull): a voxel stands where S, E (and T where drawn)
// all have ink on its line, so parts are placed where no other part's runs cross them.
//   megatower  the mid layer's landmark in the round: a podium, a long shaft in setbacks, the crown ring standing out,
//              a spire and an antenna under its beacon ('f'); an octagonal plan
//   arcology   a slab block in three setbacks, a landing pad cantilevered off its east side on a brace, a flyer parked
//              on the pad, its nose light 'f'; the plan (T) keeps the pad and the flyer narrower than the block
//   mast       a lattice signal mast: four legs, braced in an X on its front and back, two platforms, a beacon
// Chars: the vista slots ('1' dark trim and bracing, '2' body: the 3D view shades it by face, '4' ledges, the pad, the
// ring), 'w' a window (whole 2x2 cells on the even grid), 'f' a beacon or a light. Seeded: the same bytes on every run.
// The View helper is copied from tools/vista39_art/tier2.mjs, not shared, so its bytes never move with this world.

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
const rnd = seed => { let k = seed; return () => ((k = (k * 1103515245 + 12345) >>> 0) / 2 ** 32); };

// The megatower: the same profile from the front and the side (a square tower), cut octagonal by its plan.
function megatower() {
  const U = 34, H = 156, r = rnd(0x7a1c9);
  const draw = V => {
    V.fill(0, 33, 0, 14, '2'); V.fill(0, 33, 15, 15, '4'); // the podium and its ledge
    V.fill(5, 28, 16, 95, '2');
    for (let z = 31; z < 95; z += 16) V.fill(5, 28, z, z, '1'); // the floors' bands
    V.fill(4, 29, 95, 95, '4');
    V.fill(8, 25, 96, 113, '2'); V.fill(7, 26, 113, 113, '4');
    V.fill(10, 23, 114, 121, '2');
    // the crown: a ring standing out on dark brackets
    V.fill(9, 24, 122, 122, '1'); V.fill(4, 29, 123, 124, '4'); V.fill(9, 24, 125, 126, '1'); V.fill(4, 29, 127, 127, '4');
    V.fill(12, 21, 128, 139, '2'); V.fill(14, 19, 140, 145, '2'); V.fill(15, 18, 146, 147, '4');
    V.fill(16, 17, 148, 153, '1'); V.fill(15, 18, 154, 154, '1'); V.fill(16, 17, 154, 154, 'f'); V.fill(16, 17, 155, 155, '1');
    V.windows(0, 33, 2, 13, (x, z) => x % 4 === 2 && r() < 0.5);
    V.windows(6, 27, 16, 94, (x, z) => x % 4 === 2 && z % 4 === 0 && r() < (z < 50 ? 0.6 : 0.4));
    V.windows(9, 24, 96, 112, (x, z) => x % 4 === 2 && z % 4 === 0 && r() < 0.4);
    V.windows(12, 21, 128, 138, (x, z) => (x === 12 || x === 18) && z % 4 === 0);
  };
  const S = new View(U, H), E = new View(U, H);
  draw(S); draw(E);
  const T = plan(U, U, (u, j) => Math.min(u, U - 1 - u) + Math.min(j, U - 1 - j) >= 4);
  return { 'megatower S': S.rows(), 'megatower E': E.rows(), 'megatower T': T };
}

// The arcology: the block west (u 0..27), the pad and the flyer east of it.
function arcology() {
  const U = 60, V = 28, H = 100, S = new View(U, H), E = new View(V, H), r = rnd(0x7a1ca);
  // the block in three setbacks, a plant box on the roof
  S.fill(0, 27, 0, 61, '2'); S.fill(0, 27, 62, 63, '4');
  S.fill(3, 24, 64, 79, '2'); S.fill(3, 24, 80, 80, '4');
  S.fill(6, 21, 81, 91, '2'); S.fill(6, 21, 92, 92, '4');
  S.fill(9, 14, 93, 96, '1'); S.fill(17, 18, 93, 99, '1'); // the plant box, a mast
  for (const z of [20, 41]) S.fill(0, 27, z, z, '1');
  E.fill(0, 27, 0, 61, '2'); E.fill(0, 27, 62, 63, '4');
  E.fill(3, 24, 64, 79, '2'); E.fill(3, 24, 80, 80, '4');
  E.fill(6, 21, 81, 91, '2'); E.fill(6, 21, 92, 92, '4');
  E.fill(9, 18, 93, 96, '1'); E.fill(13, 14, 93, 99, '1');
  for (const z of [20, 41]) E.fill(0, 27, z, z, '1');
  // the pad: a deck on a brace narrowing down to the wall
  for (let z = 40; z <= 45; z++) S.fill(28, 28 + 4 * (z - 39), z, z, '1');
  S.fill(28, 57, 46, 47, '4');
  // the flyer parked on it: a keel, the hull, the canopy; its nose light at the east tip
  S.fill(42, 53, 48, 48, '1'); S.fill(40, 55, 49, 51, '2'); S.fill(44, 51, 52, 53, '4'); S.fill(43, 52, 52, 52, '1');
  S.set(55, 50, 'f');
  S.windows(0, 27, 2, 60, (x, z) => x % 4 === 2 && z % 4 === 2 && r() < (z < 30 ? 0.62 : 0.45));
  S.windows(3, 24, 64, 79, (x, z) => x % 4 === 0 && z % 4 === 2 && r() < 0.45);
  E.windows(0, 27, 2, 60, (x, z) => x % 4 === 2 && z % 4 === 2 && r() < 0.5);
  E.windows(3, 24, 64, 79, (x, z) => x % 4 === 0 && z % 4 === 2 && r() < 0.4);
  const T = plan(U, V, (u, j) => u <= 27 || (u <= 57 && j >= 9 && j <= 18));
  return { 'arcology S': S.rows(), 'arcology E': E.rows(), 'arcology T': T };
}

// The mast: legs at the corners of a tapering square. The X braces and the rings are drawn in S only (E has the legs):
// drawn in both, the hull would cross the diagonals into rods through the core and the rings into plates. So the
// braces stand on the front and back faces; the platforms, drawn in both, are floors.
function mast() {
  const U = 18, H = 136;
  const draw = (V, braced) => {
    const hw = z => Math.max(1, Math.round(8 - (7 * z) / 118)); // the half width, from 8 at the foot to 1 at the head
    for (let z = 0; z < 120; z++) {
      const w = hw(z), l = 9 - w, rr = 8 + w, period = Math.max(4, 2 * w), t = z % period;
      V.fill(l, l, z, z, '2'); V.fill(rr, rr, z, z, '2'); // the legs
      if (!braced) continue;
      if (t === 0) V.fill(l, rr, z, z, '1'); // a ring
      const a = l + Math.round(((rr - l) * t) / period); // the X
      V.set(a, z, '1'); V.set(rr - (a - l), z, '1');
    }
    for (const z of [44, 86]) { const w = hw(z) + 2; V.fill(9 - w, 8 + w, z, z + 1, '4'); } // the platforms
    V.fill(8, 9, 120, 131, '2'); V.fill(7, 10, 126, 126, '4');
    V.fill(7, 10, 132, 132, '1'); V.fill(8, 9, 132, 132, 'f'); V.fill(8, 9, 133, 135, '1');
  };
  const S = new View(U, H), E = new View(U, H);
  draw(S, true); draw(E, false);
  return { 'mast S': S.rows(), 'mast E': E.rows() };
}

export default () => ({ ...arcology(), ...megatower(), ...mast() });
