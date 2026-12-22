// The room's air in the 3D view (Settings > Appearance > Liveliness; spec 2026-11-23-liveliness): the 39° view's own
// effects, by the same timing functions, so both views move alike:
//   clouds  a cloud's light crossing each window's sky glass (backwall.js cloudAt), drawn by hall3d.js's shader on the
//           panes: each 'u' pane voxel tagged with its window (cloudTag), the band computed per pixel
//   sparks  over each brazier's fire (ambience.js sparks), small glowing voxels
//   pulses  the open plan's floor channels (ambience.js flowLights), a glow on the floor (and a light by night)
//   beams   by day, a shaft from each window's glass down to the floor, and its patch there (lighting.js drawBeams,
//           liveliness.js beamLife), from the windows of every wall in sight, blended over the hall
// Pure: hall3d.js draws what these return.
import { sparks, flowLights, SPARK_N, RISE, PULSE_R } from './ambience.js';
import { beamLife, rnd } from './liveliness.js';
import { WALL } from './layout.js';

// A wall's own axes: a along it from its left end as seen from inside (hall3d.js wallsOf's turns), d into the hall
// from its outer plane. -> a cell's [a, d] (its low corner along both), and back: a point's [u, v]
const WALL_IX = { north: 0, west: 1, south: 2, east: 3 };
const ALONG = {
  north: (U, V, p) => [p.u, p.v], west: (U, V, p) => [V - p.v - 1, p.u],
  south: (U, V, p) => [U - p.u - 1, V - p.v - 1], east: (U, V, p) => [p.v, U - p.u - 1],
};
export const toWorld = { north: (U, V, a, d) => [a, d], west: (U, V, a, d) => [d, V - a], south: (U, V, a, d) => [U - a, V - d], east: (U, V, a, d) => [U - d, a] };

// The windows of each wall: its pane voxels (hall3d.js wallsOf panes) in runs along it, a gap of more than GAP apart.
// -> [{ wall, a0, a1 (the glass, along), z0, z1 (its sky glass, up), d (the glass's inner face) }]
const GAP = 2;
export function windowsOf(panes, U, V) {
  const out = [];
  for (const wall of Object.keys(WALL_IX)) {
    const cells = [...(panes[wall]?.vox.values() ?? [])].map(p => ({ p, ad: ALONG[wall](U, V, p) })).sort((x, y) => x.ad[0] - y.ad[0]);
    let w = null;
    for (const { p, ad: [a, d] } of cells) {
      if (!w || a > w.a1 + GAP) out.push(w = { wall, a0: a, a1: a + 1, z0: Infinity, z1: -Infinity, d: 0, cells: [] });
      w.a1 = Math.max(w.a1, a + 1); w.d = Math.max(w.d, d + 1); w.cells.push(p);
      if (p.c === 'u') { w.z0 = Math.min(w.z0, p.z); w.z1 = Math.max(w.z1, p.z + 1); }
    }
  }
  for (const w of out) if (w.z0 === Infinity) { w.z0 = Math.min(...w.cells.map(p => p.z)); w.z1 = Math.max(...w.cells.map(p => p.z)) + 1; }
  return out;
}

// Each window's sky glass ('u', the 39° view's mask) tagged for the shader's cloud: its window's art left edge along
// the wall (the art w px wide, centred on its glass), its wall and its own phase (cloudAt's rnd), packed in the pane's
// kind past 3 (hall3d.js LIGHT: kind = 3 + 4 a0 + wall + 0.99 phase, a flat varying). -> the windows
export function cloudTag(windows, w) {
  for (const W of windows) {
    const a0 = Math.max(0, Math.round((W.a0 + W.a1 - w) / 2)), ph = rnd(`window ${W.wall} ${a0}`);
    W.left = a0; W.phase = ph;
    for (const p of W.cells) if (p.c === 'u') p.cloud = 1 + 4 * a0 + WALL_IX[W.wall] + 0.99 * ph;
  }
  return windows;
}

// The sparks over each fire ([u, z, v], vox3d.js VoxBuf fires) at t: art px, as ambience.js drawAmbience (its flat px
// doubled); only those bright enough to show (an opaque voxel cannot fade). -> [[u, z, v]]
const SHOWN = 0.35;
export const sparkSpots = (fires, t, k) => !k ? [] : fires.flatMap(([u, z, v]) => sparks(`${u},${v}`, t, Math.round(SPARK_N * k))
  .filter(p => p.a > SHOWN).map(p => [Math.round(u + 2 * (p.u - 0.5) * (4 + 10 * p.v)), Math.round(z + 2 * RISE * p.v), v]));

// The floor channels' pulses (ambience.js flowLights) at art px, in the middle of their channel (10 px wide, 3 px
// further than the flat view's light, which sits on its upper half): [{ u, v, s (its size, 1 the full pulse) }]
export const pulseSpots = (hall, flow, k) => flowLights(hall, flow, k).filter(l => l.r > 0)
  .map(l => ({ u: 2 * l.x, v: 2 * (l.y - WALL) + 3, s: l.r / PULSE_R }));

// By day, the beams of the windows on the walls in sight: triangles of [x, y, z (GL: u, up, v), alpha, kind (0 the
// shaft, 1 its patch), s, t (the patch's own -1..1)], 7 floats a vertex. The shaft (lighting.js beamOf): its top along
// the glass, 2 px over its sky glass's foot on the glass's face, its foot FOOT px out on the floor, WIDEN px wider each
// side, drifting by beamLife's dx (doubled: flat px); alpha TOP at the top, 0 at the foot; the patch PATCH x its alpha
// where it meets the floor, as wide as the foot.
const FOOT = 152, WIDEN = 14, TOP = 0.16, PATCH = 0.35, PD = 10;
export function beamTris(windows, U, V, t, k, inSight) {
  const out = [];
  const vert = (wall, a, d, z, al, kind = 0, s = 0, q = 0) => { const [u, v] = toWorld[wall](U, V, a, d); out.push(u, z, v, al, kind, s, q); };
  for (const W of windows) {
    if (!inSight(W.wall)) continue;
    const M = beamLife(`${W.wall} ${W.a0}`, t, k), dx = 2 * M.dx, top = W.z0 + 2, al = TOP * M.a;
    const A = [W.a0, top, W.d, al], B = [W.a1, top, W.d, al], C = [W.a1 + WIDEN + dx, 0, FOOT, 0], D = [W.a0 - WIDEN + dx, 0, FOOT, 0];
    for (const [a, z, d, x] of [A, B, C, A, C, D]) vert(W.wall, a, d, z, x);
    const c0 = D[0], c1 = C[0], pa = PATCH * M.a, P = [[c0, FOOT - PD, -1, -1], [c1, FOOT - PD, 1, -1], [c1, FOOT + PD, 1, 1], [c0, FOOT + PD, -1, 1]];
    for (const i of [0, 1, 2, 0, 2, 3]) { const [a, d, s, q] = P[i]; vert(W.wall, a, d, 0.5, pa, 1, s, q); }
  }
  return new Float32Array(out);
}
