// Vault 111's landmarks (ui/art/vault/vista39.*): what still stands on the wasteland over the vault (spec
// docs/superpowers/specs/2026-12-19-vista-design.md D15, D17, D19 row M; docs/theme-packs.md "Landmarks"). The theme
// sets vista3d "terrain" (spec D21), so these three stand on plateaus of the relief. Each is carved from its drawn views
// as a visual hull (ui/vox3d.js hull): a voxel stands where every drawn view has ink on its line, so legs drawn in S and
// in E multiply into four legs, and bracing drawn on S lands on the front and back faces.
//   pylon       a lattice power pylon carcass: four legs, braced, one cross-arm left, its head bent over and snapped
//   watertower  a ruined water tower: a drum tank leaning on four braced legs, a hole torn in its side
//   arch        a rock arch worn by the wind: two pillars of strata under a thin span
// Chars: '1' dark trim, holes and strata, '2' body (the 3D view shades it by face), '3' a lit band, '4' ledges and
// rims. No window, no fire: nothing is lived in up here. The View helper follows tools/vista39_art/tier2.mjs.

// A view W wide, H tall, drawn bottom up: set(x, z) with z 0 the bottom row.
class View {
  constructor(W, H) { this.W = W; this.H = H; this.px = Array.from({ length: H }, () => Array(W).fill('.')); }
  set(x, z, c) { x = Math.round(x); z = Math.round(z); if (x >= 0 && x < this.W && z >= 0 && z < this.H) this.px[this.H - 1 - z][x] = c; }
  get(x, z) { return x >= 0 && x < this.W && z >= 0 && z < this.H ? this.px[this.H - 1 - z][x] : '.'; }
  fill(x0, x1, z0, z1, c) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, z, c); }
  // a member from (x0, z0) to (x1, z1), w px thick across
  bar(x0, z0, x1, z1, w, c) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0), 1);
    for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n; for (let k = 0; k < w; k++) this.set(Math.floor(x) + k, z, c); }
  }
  rows() { return this.px.map(r => r.join('')); }
}

// The lattice pylon, one face (S or E: the same frame seen square on, so the hull gives four legs). `bent`: the head
// above the snap leans over by that many columns per row (S only; E keeps it straight, so the hull bends it as one).
function pylonFace(W, H, bent) {
  const V = new View(W, H), mid = (W - 1) / 2, w0 = mid - 2, waist = 0.6 * H, w1 = 4, snap = Math.round(0.78 * H);
  const half = z => (z <= waist ? w0 - (w0 - w1) * (z / waist) : w1 - 1.5 * ((z - waist) / (H - waist)));
  const lean = z => (z > snap ? bent * (z - snap) ** 1.3 : 0);
  for (let z = 0; z < H - 6; z++) for (const s of [-1, 1]) { const x = mid + s * half(z) + lean(z); V.bar(x - 1, z, x - 1, z, 3, '2'); }
  // X bracing, panel by panel, and a strut at each panel's top
  const panels = [0, 12, 23, 33, 42, 50, 57, 63].map(f => Math.round((f / 63) * waist));
  for (let i = 0; i + 1 < panels.length; i++) {
    const a = panels[i], b = panels[i + 1];
    V.bar(mid - half(a), a, mid + half(b), b, 1, '1'); V.bar(mid + half(a), a, mid - half(b), b, 1, '1');
    V.bar(mid - half(b), b, mid + half(b), b, 2, '4');
  }
  for (let z = waist; z < snap; z += 6) V.bar(mid - half(z), z, mid + half(z), z, 1, '1');
  // one cross-arm left (the other torn off: a stub), hangers down from it
  const arm = Math.round(0.7 * H);
  V.fill(Math.round(mid - half(arm) - 22), Math.round(mid + half(arm) + 4), arm, arm + 2, '4');
  V.bar(mid - half(arm) - 22, arm, mid - half(arm), arm + 8, 1, '2');
  for (const x of [mid - half(arm) - 20, mid - half(arm) - 10]) V.fill(Math.round(x), Math.round(x) + 1, arm - 6, arm - 1, '1');
  return V;
}

function pylon() {
  const H = 150, U = 60, Vw = 30, S = pylonFace(U, H, 0.16), E = pylonFace(Vw, H, 0);
  // E is narrower: its arm runs off the frame (View.set clips), so side on the arm is a stub
  return { 'pylon S': S.rows(), 'pylon E': E.rows() };
}

// The water tower: legs and bracing in S and E alike (four legs), the drum above, leaning (S only) and holed.
function towerFace(W, H, lean, hole) {
  const V = new View(W, H), mid = (W - 1) / 2, legTop = 62, spread = W / 2 - 3, top = 30;
  const at = z => z * lean;
  for (const s of [-1, 1]) V.bar(mid + s * spread - 1, 0, mid + s * (spread - 6) - 1 + at(legTop), legTop, 3, '2');
  for (let z = 6; z < legTop - 8; z += 14) { // X bracing
    const h = z2 => spread - (6 * z2) / legTop;
    V.bar(mid - h(z) + at(z), z, mid + h(z + 14) + at(z + 14), z + 14, 1, '1');
    V.bar(mid + h(z) + at(z), z, mid - h(z + 14) + at(z + 14), z + 14, 1, '1');
    V.bar(mid - h(z + 14) + at(z + 14), z + 14, mid + h(z + 14) + at(z + 14), z + 14, 2, '4');
  }
  // the drum, its rims, the cone roof
  const r = W / 2 - 6;
  for (let z = legTop; z < legTop + top + 12; z++) {
    const k = z - legTop, w = k < top ? r : Math.max(1, r * (1 - (k - top) / 12)), c = mid + at(z);
    for (let x = Math.round(c - w); x <= Math.round(c + w); x++) V.set(x, z, k === 0 || k === top - 1 || k === top ? '4' : k > top ? '3' : k % 8 === 4 ? '1' : '2');
  }
  if (hole) for (let k = 8; k < 20; k++) for (let x = 0; x < 9 - Math.abs(k - 14); x++) V.set(mid + 4 + x + at(legTop + k), legTop + k, '1');
  return V;
}

function watertower() {
  const H = 108, U = 44, Vw = 44;
  return { 'watertower S': towerFace(U, H, 0.08, true).rows(), 'watertower E': towerFace(Vw, H, 0, false).rows(),
    'watertower T': Array.from({ length: Vw }, (_, j) => Array.from({ length: U }, (_, u) => (Math.hypot(u - (U - 1) / 2, j - (Vw - 1) / 2) <= U / 2 + 0.5 ? '2' : '.')).join('')) };
}

// The rock arch: S the arch (two pillars of strata, a thin span, the hole worn out of it); E a slab, thinner up top.
function arch() {
  const U = 92, Vw = 26, H = 76, S = new View(U, H), E = new View(Vw, H);
  let k = 7; const r = () => ((k = (k * 1103515245 + 12345) >>> 0) / 2 ** 32);
  const rough = Array.from({ length: U }, () => Math.floor(r() * 3));
  for (let x = 0; x < U; x++) {
    const t = (x - (U - 1) / 2) / (U / 2), top = Math.round(H - 4 - 10 * t * t - rough[x] - (x > 70 ? 6 : 0));
    const inner = Math.abs(t) < 0.62 ? Math.round(H - 22 - 10 * (t / 0.62) ** 2 - (1 - (t / 0.62) ** 2) * 0) : -1;
    const holeTop = Math.abs(t) < 0.62 ? Math.round((H - 20) * Math.sqrt(1 - (t / 0.62) ** 2)) : -1;
    for (let z = 0; z <= top; z++) {
      if (z < holeTop && inner >= 0) continue; // the opening worn through
      S.set(x, z, z === top ? '4' : z % 9 === 4 ? '1' : z % 9 === 5 ? '3' : '2');
    }
  }
  for (let z = 0; z < H; z++) {
    const w = Math.round(Vw / 2 - 1 - (z / H) * 6 + Math.sin(z / 5) * 1.5);
    for (let x = Math.round(Vw / 2 - w); x <= Math.round(Vw / 2 + w - 1); x++) E.set(x, z, z % 9 === 4 ? '1' : z % 9 === 5 ? '3' : '2');
  }
  return { 'arch S': S.rows(), 'arch E': E.rows() };
}

export default () => ({ ...arch(), ...pylon(), ...watertower() });
