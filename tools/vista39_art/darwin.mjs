// Darwin's landmarks (ui/art/darwin/vista39.*): what stands out on the volcanic coast (spec
// docs/superpowers/specs/2026-12-19-vista-design.md D15, D19 row N, D21; docs/theme-packs.md "Landmarks"; plan
// docs/superpowers/plans/2026-12-19-vista-art-darwin.md). The theme sets vista3d "none" for now, so these three stand
// alone on the sea. Each is carved from its drawn views as a visual hull (ui/vox3d.js hull): a voxel stands where every
// drawn view has ink on its line, so a part drawn in S and in E is square in plan unless a T plan rounds it.
//   stack  a sea stack, a rock pillar with strata, a ruined round watchtower on its top (one window, lit at night)
//   ship   a square-rigged ship at anchor: S its broadside, E its bow, T a hull pointed at the bow, square at the stern; tiers of sails on three masts
//   tree   a great jungle tree: a buttressed trunk under an umbrella crown in three tiers, round in plan
// Chars: '1' dark trim, strata and shade, '2' body (the 3D view shades it by face), '3' a lit band, '4' ledges and
// rims, 'w' a window (whole 2x2 cells on the even grid from the bottom left). No fire. The View helper follows
// tools/vista39_art/vault.mjs.

// A view W wide, H tall, drawn bottom up: set(x, z) with z 0 the bottom row.
class View {
  constructor(W, H) { this.W = W; this.H = H; this.px = Array.from({ length: H }, () => Array(W).fill('.')); }
  set(x, z, c) { x = Math.round(x); z = Math.round(z); if (x >= 0 && x < this.W && z >= 0 && z < this.H) this.px[this.H - 1 - z][x] = c; }
  get(x, z) { return x >= 0 && x < this.W && z >= 0 && z < this.H ? this.px[this.H - 1 - z][x] : '.'; }
  fill(x0, x1, z0, z1, c) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, z, c); }
  bar(x0, z0, x1, z1, w, c) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0), 1);
    for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n; for (let k = 0; k < w; k++) this.set(Math.floor(x) + k, z, c); }
  }
  rows() { return this.px.map(r => r.join('')); }
}
const ellipse = (U, V) => Array.from({ length: V }, (_, j) => Array.from({ length: U }, (_, u) => (((u - (U - 1) / 2) / (U / 2)) ** 2 + ((j - (V - 1) / 2) / (V / 2)) ** 2 <= 1.02 ? '2' : '.')).join(''));
// a small fixed hash for rough edges: the same drawing every run
const rough = (a, b) => { const h = Math.imul(a + 17, 374761393) ^ Math.imul(b + 5, 668265263); return ((h ^ (h >>> 13)) >>> 0) % 3; };

// ---- the sea stack and its ruined watchtower --------------------------------------------------------------------------------

function stackFace(W, H, base, top, window) {
  const V = new View(W, H), mid = (W - 1) / 2, rock = 78;
  for (let z = 0; z <= rock; z++) {
    const half = base / 2 - ((base - top) / 2) * (z / rock) + (rough(z >> 1, W) === 0 ? 1 : 0) - (rough(z >> 2, 3) === 2 ? 1 : 0);
    for (let x = Math.round(mid - half); x <= Math.round(mid + half); x++) {
      const edge = x <= Math.round(mid - half) + 1;
      V.set(x, z, z === rock ? '4' : z % 9 === 4 ? '1' : z % 9 === 5 || edge ? '3' : '2');
    }
  }
  // the watchtower: a round tower of courses, its top broken away on the right, a window and a slit
  const tw = 7, t0 = rock + 1;
  for (let x = Math.round(mid - tw); x <= Math.round(mid + tw); x++) {
    const right = x - (mid - tw), height = right < 9 ? 27 : 27 - (right - 8) * 3; // the broken crown, stepping down
    for (let z = t0; z < t0 + height; z++) {
      const k = z - t0, merlon = k >= height - 3 && right < 9 && Math.floor(right / 2) % 2 === 1;
      if (merlon) continue; // the gaps between the merlons
      V.set(x, z, k === 0 || k === 13 ? '4' : x === Math.round(mid - tw) ? '3' : k % 4 === 0 ? '1' : '2');
    }
  }
  if (window) { const wx = Math.round(mid) - (Math.round(mid) & 1), wz = t0 + 15 + ((t0 + 15) & 1); V.fill(wx - 4, wx - 3, wz, wz + 1, 'w'); V.fill(wx + 2, wx + 2, wz - 8, wz - 4, '1'); }
  return V;
}

function stack() {
  const U = 40, Vw = 32, H = 108;
  return { 'stack S': stackFace(U, H, 38, 28, true).rows(), 'stack E': stackFace(Vw, H, 30, 22, false).rows(), 'stack T': ellipse(U, Vw) };
}

// ---- the ship ---------------------------------------------------------------------------------------------------------------

const MASTS = [[28, 58], [46, 62], [64, 52]]; // x along the keel, height of the mast's head
const TIERS = [[4, 5], [5, 6], [6, 7], [7, 8]]; // a sail's half width and height, top down

function ship() {
  const U = 90, Vw = 18, H = 64, S = new View(U, H), E = new View(Vw, H);
  // the broadside: the hull, its bow raked forward (to the left), the stern castle, a wale and a rail, stern windows
  for (let x = 4; x < 86; x++) {
    const bow = Math.max(0, 14 - x), stern = x > 72 ? 14 : 10;
    for (let z = Math.max(0, bow - 4); z <= stern; z++) if (x >= 14 - z) S.set(x, z, z === stern ? '4' : z === 6 ? '1' : z === 7 ? '3' : '2');
  }
  for (const x of [76, 80]) S.fill(x, x + 1, 10, 11, 'w');
  S.bar(4, 10, 0, 16, 1, '1'); // the bowsprit
  // the masts and their sails: tiers with a row's gap under each yard, the mast through them
  for (const [mx, mh] of MASTS) {
    S.fill(mx, mx + 1, 10, mh, '1');
    let z = mh - 3;
    for (const [hw, hh] of TIERS.slice(mh < 56 ? 1 : 0)) {
      if (z - hh < 16) break;
      for (let k = 0; k < hh; k++) for (let dx = -hw; dx <= hw + 1; dx++) if (dx !== 0 && dx !== 1) S.set(mx + dx, z - k, k === 0 ? '1' : dx === -hw ? '4' : '3');
      z -= hh + 1;
    }
  }
  // the bow: the hull's section, flaring to the rail; masts and sails one column pair, edge on
  for (let z = 0; z <= 14; z++) { const half = Math.min(8, 3 + z * 0.6); for (let x = Math.round(8.5 - half); x <= Math.round(8.5 + half); x++) E.set(x, z, z === 10 || z === 14 ? '4' : z === 6 ? '1' : '2'); }
  E.fill(8, 9, 10, 62, '1');
  E.bar(8, 10, 8, 16, 2, '1'); // the bowsprit, end on
  // the plan: a pointed hull; its centre line runs bow to stern so the bowsprit and the sails stand on it
  const T = Array.from({ length: Vw }, (_, j) => Array.from({ length: U }, (_, u) => {
    const t = u / (U - 1), half = Math.max(1, (Vw / 2) * Math.min(1, 1.3 * Math.sin((Math.PI / 2) * Math.max(0, Math.min(1, (t - 0.05) / 0.45))))); // pointed at the bow only
    return Math.abs(j - (Vw - 1) / 2) <= half ? '2' : '.';
  }).join(''));
  return { 'ship S': S.rows(), 'ship E': E.rows(), 'ship T': T };
}

// ---- the great tree ---------------------------------------------------------------------------------------------------------

function treeFace(W, H, seed) {
  const V = new View(W, H), mid = (W - 1) / 2, trunkTop = 62;
  // the trunk, the buttress roots flaring at its foot
  for (let z = 0; z <= trunkTop; z++) {
    const half = 4 + Math.max(0, 12 - z) * 1.1;
    for (let x = Math.round(mid - half); x <= Math.round(mid + half); x++) {
      const fin = z < 12 && Math.abs(x - mid) > 4 && (Math.round(Math.abs(x - mid)) + z) % 5 === 0; // the shade between two fins
      V.set(x, z, fin ? '1' : x <= Math.round(mid - half) + 1 ? '3' : x > mid + 2 ? '1' : '2');
    }
  }
  // limbs up into the crown
  V.bar(mid - 1, 46, mid - W * 0.3, 64, 3, '2'); V.bar(mid, 48, mid + W * 0.32, 64, 3, '1');
  // the crown: three tiers, each a flattened dome, dark underneath, a lit rim on top, clumps across it
  for (const [z0, hw, hh] of [[60, W / 2 - 1, 10], [70, W * 0.36, 9], [79, W * 0.22, 8]]) {
    for (let x = Math.round(mid - hw); x <= Math.round(mid + hw); x++) {
      const t = (x - mid) / hw, top = Math.round(hh * Math.sqrt(Math.max(0, 1 - t * t)) + rough(x >> 2, seed));
      for (let k = 0; k <= top; k++) V.set(x, z0 + k, k === top ? (t < 0.2 ? '4' : '3') : k < 2 ? '1' : rough(x, k + z0) === 0 && t < 0 ? '3' : '2');
    }
  }
  return V;
}

function tree() {
  const U = 88, Vw = 72, H = 92;
  return { 'tree S': treeFace(U, H, 1).rows(), 'tree E': treeFace(Vw, H, 2).rows(), 'tree T': ellipse(U, Vw) };
}

export default () => ({ ...ship(), ...stack(), ...tree() });
