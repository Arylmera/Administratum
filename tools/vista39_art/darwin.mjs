// Darwin's landmarks (ui/art/darwin/vista39.*): what stands out on the volcanic coast (spec
// docs/superpowers/specs/2026-12-19-vista-design.md D15, D19 row N, D21; docs/theme-packs.md "Landmarks"; plan
// docs/superpowers/plans/2026-12-19-vista-art-darwin.md). The theme sets vista3d "terrain" (spec D21): the three stand
// on plateaus of the relief, so nothing here needs the sea (the ship sails in the mid layer only). They stand round the
// hall in name order from the default camera's view: the banyan first, in front. Each is carved from its drawn views as
// a visual hull (ui/vox3d.js hull): a voxel stands where every drawn view has ink on its line, so a part drawn in S and
// in E is square in plan unless a T plan rounds it.
//   banyan  a great jungle tree: a buttressed trunk under an umbrella crown in three tiers, round in plan
//   cone    a young cinder cone on the volcano's flank: gullied slopes, a notched crater, a small glow in its vent
//   stack   a sea stack, a rock pillar with strata, a ruined round watchtower on its top (one window, lit at night)
// Chars: '1' dark trim, strata and shade, '2' body (the 3D view shades it by face), '3' a lit band, '4' ledges and
// rims, 'w' a window (whole 2x2 cells on the even grid from the bottom left), 'f' the vent's glow (always lit, a few
// pixels on a dark row, narrower than the crater). The View helper follows tools/vista39_art/vault.mjs.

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

// ---- the cinder cone --------------------------------------------------------------------------------------------------------

function coneFace(W, H, seed) {
  const V = new View(W, H), mid = (W - 1) / 2, top = H - 2, base = W / 2 - 1, lip = 10, notch = 6;
  for (let x = 0; x < W; x++) {
    const d = Math.abs(x - mid);
    if (d > base) continue;
    // a frustum, its slope easing out at the foot; the crater: two rims, a notch between them down to the vent's floor
    let h = d <= lip ? top : Math.round(top * Math.pow(1 - (d - lip) / (base - lip), 0.8)) + (rough(x >> 1, seed) === 0 ? 1 : 0);
    if (d < lip - 1) h = top - Math.round(notch * Math.min(1, (lip - 1 - d) / 4));
    const vent = d <= 2.5 && h === top - notch; // the glow: the floor's top pixel, on the dark row under it
    for (let z = 0; z <= h; z++) {
      const gully = z < h - 2 && z > 3 && (Math.round(d) + seed) % 7 === 0; // gullies down the flanks
      V.set(x, z, vent && z === h ? 'f' : d < lip - 1 && z >= h - 1 ? '1' : z === h ? '4' : gully ? '1' : x < mid - 2 && z > h - 4 ? '3' : z % 6 === 3 ? '1' : '2');
    }
  }
  return V;
}

function cone() {
  const U = 84, Vw = 68, H = 40;
  return { 'cone S': coneFace(U, H, 1).rows(), 'cone E': coneFace(Vw, H, 2).rows(), 'cone T': ellipse(U, Vw) };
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
  return { 'banyan S': treeFace(U, H, 1).rows(), 'banyan E': treeFace(Vw, H, 2).rows(), 'banyan T': ellipse(U, Vw) };
}

export default () => ({ ...tree(), ...cone(), ...stack() });
