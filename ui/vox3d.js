// The 3D view's voxels: what the 39° view projects into its z-buffer (iso.js IsoBuf), caught as voxels instead, then
// meshed for WebGL (hall3d.js). Pure: no DOM.
//
// World (art px, as iso.js): u east, v toward the viewer, z up; the GL world is x = u, y = z, z = v.
//   VoxBuf      speaks IsoBuf's building calls (put, box, decal, bill), so faces.js build39 and isohall.js
//               buildHallInto fill it unchanged. Every flame of the art (a 'bill' part) glows and is a light.
//   carve       a figure from its four 39° views (front S, back N, profiles E and W): the front's ink given the
//               profiles' depth, row by row, each surface coloured from the view that faces it, at k times the art's
//               size (the 3D view carves at 1 and scales in its shader; the art draws a scribe a head under its desk's slate,
//               which the 39° view hides by overlap).
//   seated      a figure from one view (the Magos) sitting: thighs on a seat, shins down before it (seatOf: the seat).
//   meshOf      the faces that touch the void, neighbours of one colour merged into one quad (greedy meshing):
//               11 floats a quad (origin xyz, extent xyz, face 0..5, r, g, b, kind: 0 plain, 1 glows, 2 a window pane).
import { VS39, TAN39 } from './iso.js';

const fl = Math.floor;
export const FIG = 1.3; // the figures' scale in 3D
const LIT = /flame|fire|glow|holo/; // a bill part that glows (VoxBuf.bill)
export const DEPTH = 0.7; // a body's depth over its 39° profile's width (the profiles show it turned, near as wide as its front)

// A cell's key in a VoxBuf (and meshOf's grid): u -4096..4095, z -1024..1023, v -8192..8191 packed in one number,
// exact under 2^53 (a string key cost the room's build most of its time).
export const vkey = (u, v, z) => ((u + 4096) * 2048 + (z + 1024)) * 16384 + (v + 8192);

export class VoxBuf {
  constructor() { this.vox = new Map(); this.lights = []; this.fires = []; this.VS = VS39; this.VX = VS39 / 2; } // fires: a brazier's (air3d.js sparks)
  // kind: true for a flame, 'pane' for a window's glass; id: the builder's (isohall.js ID: the windows' glass recolours)
  put(u, v, z, c, id = 0, face = 1, kind = false) {
    if (c == null || c === '.') return;
    const U = Math.round(u), V = Math.round(v), Z = Math.round(z), k = vkey(U, V, Z);
    if (!this.vox.has(k) || face === 1) this.vox.set(k, { u: U, v: V, z: Z, c, id, kind });
  }
  // a whole shell: the faces the art draws (top, front at v1 - 1, side at u1 - 1) and, mirrored, the hidden ones
  box({ u0, u1, v0, v1, z0, z1, top, front, side, id = 0 }) {
    const U = u1 - u0, J = Math.ceil((v1 - v0) / VS39), Z = z1 - z0;
    const fr = (u, z) => front?.(u - u0, z1 - 1 - z, U, Z), sd = (v, z) => side?.(fl((v1 - 1 - v) / VS39), z1 - 1 - z, J, Z);
    if (front || side) {
      for (let u = u0; u < u1; u++) for (let z = z0; z < z1; z++) { const c = fr(u, z) ?? sd(v1 - 1, z); this.put(u, v1 - 1, z, c, id, 1); this.put(u, v0, z, c, id, 2); }
      for (let v = v0; v < v1; v++) for (let z = z0; z < z1; z++) { const c = sd(v, z) ?? fr(u1 - 1, z); this.put(u1 - 1, v, z, c, id, 2); this.put(u0, v, z, c, id, 2); }
    }
    const zt = Z > 0 ? z1 - 1 : z1; // the top face is the plane z1: the top voxel's (a floor, z -1..0, lies under z = 0)
    if (top) for (let u = u0; u < u1; u++) for (let v = v0; v < v1; v++) this.put(u, v, zt, top(u - u0, fl((v - v0) / VS39), U, J), id, 0);
  }
  decal(map, plane, at, from, ztop, id = 0) {
    const w = map[0].length, kind = id === 6 ? 'pane' : false; // isohall.js ID.window
    map.forEach((row, r) => { for (let c = 0; c < row.length; c++) {
      if (plane === 'v') this.put(from + c, at, ztop - r, row[c], id, 1, kind && row[c] !== 'k' ? kind : false);
      else this.put(at, from + (w - 1 - c) * this.VX, ztop - r, row[c], id, 2);
    } });
  }
  // name: the face sheet's part (faces.js); only a flame (or a glow, a hologram) glows and is a light, not every
  // upright part (a censer's chain, Darwin's microscope); a prop with no sheet (no name) is taken for a flame
  bill(map, u, v, z, id = 0, dz, name) {
    const glows = name === undefined || LIT.test(name);
    puff(this, map, u - (map[0].length >> 1), v, z, 2, id, glows);
    if (glows) this.lights.push([u, z + map.length * 0.7, v, map]); // the light in its own pixels' colour (meshOf)
    if (name === 'fire') this.fires.push([u, z + map.length * 0.7, v]); // a brazier's fire part (faces.json)
  }
  outline() {}
}
// What hangs on a wall given relief (hall3d.js RoomBuf.decal): each pixel of map -> [d0, d1, pane], its cells from
// d0 to d1 off the wall (v), whether it is a window's glass.
//   window  the glass on the wall's plane, the tracery (an inner 'k') 1 proud, the stone frame (the outer FRAME px) 2,
//           the sill (the rows under the last glass) 3: the glass sits recessed in its frame
//   cloth   a banner: its rod (its top ROD rows, as HANGING and BANNER draw it) 2 proud, the cloth hanging off it in folds, 1 to 3 off the wall
//   board   anything else (a plaque): 1 proud
const FRAME = 4, ROD = 4;
export function reliefOf(map, kind) {
  const h = map.length, w = map[0].length, on = (c, r) => r >= 0 && r < h && c >= 0 && c < w && map[r][c] !== '.';
  if (kind === 'board') return () => [0, 1, false];
  if (kind === 'cloth') return (c, r) => (r < ROD ? [0, 2, false] : [1, 1 + Math.round(1 - Math.cos(2 * Math.PI * c / 7)), false]);
  // window: each pixel's distance (in px, capped at FRAME) to the outside (a transparent pixel or the frame's edge)
  const d = map.map((row, r) => [...row].map((_, c) => { let k = 0; while (k < FRAME && [-1, 0, 1].every(i => [-1, 0, 1].every(j => on(c + i * (k + 1), r + j * (k + 1))))) k++; return k; }));
  let last = -1;
  for (let r = 0; r < h; r++) if (d[r].some(k => k >= FRAME)) last = r;
  return (c, r) => (r > last ? [0, 3, false] : d[r][c] < FRAME ? [0, 2, false] : map[r][c] === 'k' ? [0, 1, false] : [0, 0, true]);
}
// A Suzerain's link as a cable on the floor (hall3d.js): segs [[u0, v0], [u1, v1]] (art px, its path's runs, as
// scene.js linkRuns), the art's tiles laid along it (H across a run along u, V along v, 6 px thick, centred on the
// path), its outer rows 1 high, the rest 2; end [u, v]: the plug at the child's feet (E), 3 high, its light ('c')
// glowing.
export function cableInto(b, segs, end, { H, V, E }) {
  const mod = (a, n) => ((a % n) + n) % n;
  for (const [[u0, v0], [u1, v1]] of segs) {
    const along = v0 === v1, a0 = Math.min(along ? u0 : v0, along ? u1 : v1) - 3, a1 = Math.max(along ? u0 : v0, along ? u1 : v1) + 3;
    for (let a = a0; a < a1; a++) for (let k = 0; k < 6; k++) {
      const ch = along ? H[k][mod(a, H[0].length)] : V[mod(a, V.length)][k], hi = k === 0 || k === 5 ? 0 : 1;
      for (let z = 0; z <= hi; z++) along ? b.put(a, v0 - 3 + k, z, ch, 0, 1) : b.put(u0 - 3 + k, a, z, ch, 0, 1);
    }
  }
  if (!end) return b;
  const w = E[0].length, h = E.length;
  E.forEach((row, r) => { for (let c = 0; c < w; c++) {
    const hi = r === 0 || r === h - 1 || c === 0 || c === w - 1 ? 1 : 2;
    for (let z = 0; z <= hi; z++) b.put(end[0] - (w >> 1) + c, end[1] - (h >> 1) + r, z, row[c], 0, 1, row[c] === 'c');
  } });
  return b;
}
// A buffer's half extents round its origin (a carved figure's): hu across u, hv across v.
export function halfOf(buf) {
  let hu = 0, hv = 0;
  for (const p of buf.vox.values()) { hu = Math.max(hu, -p.u, p.u + 1); hv = Math.max(hv, -p.v, p.v + 1); } // a cell spans u..u + 1
  return { hu, hv };
}
// A figure (its centre x, z, its half extents hu, hv) moved out of every footprint it stands in (feet: { u0, u1, v0,
// v1 }), each time by the shortest way out, a gap of 1 kept: the flat spots of a room computer, the RECAFF, a bench
// rely on the 2D overlap, in 3D they stood in the object. -> [x, z]
export function standOff(x, z, hu, hv, feet) {
  for (let n = 0; n < 4; n++) {
    const f = feet.find(f => x + hu > f.u0 && x - hu < f.u1 && z + hv > f.v0 && z - hv < f.v1);
    if (!f) break;
    const ways = [[0, f.v1 + hv + 1 - z], [0, f.v0 - hv - 1 - z], [f.u1 + hu + 1 - x, 0], [f.u0 - hu - 1 - x, 0]];
    const [dx, dz] = ways.reduce((a, b) => (Math.abs(b[0] + b[1]) < Math.abs(a[0] + a[1]) ? b : a));
    x += dx; z += dz;
  }
  return [x, z];
}
// The bench a napper at (x, z), hv deep, lies on: a BENCH's footprint under it (not a table or another prop beside it). -> foot | undefined
export const benchUnder = (x, z, hv, feet) => feet.find(f => f.name === 'BENCH' && f.z1 && x > f.u0 && x < f.u1 && z + hv > f.v0 && z - hv < f.v1);
// A flat frame given volume: each pixel as deep as it is far from the silhouette's edge (capped), both ways from v.
export function puff(buf, map, u0, v, z0, cap = 4, id = 0, kind = false) {
  const h = map.length, w = map[0].length, on = (c, r) => r >= 0 && r < h && c >= 0 && c < w && map[r][c] !== '.';
  map.forEach((row, r) => { for (let c = 0; c < w; c++) {
    if (!on(c, r)) continue;
    let d = 0; while (d < cap && on(c - d - 1, r) && on(c + d + 1, r) && on(c, r - d - 1) && on(c, r + d + 1)) d++;
    for (let k = -d; k <= d; k++) buf.put(u0 + c, v + k, z0 + h - 1 - r, row[c], id, 1, kind);
  } });
}

// A frame's colour at (r, c), its outline's black (a 'k' on the silhouette's edge) taken for the nearest colour inside
// it: carved, an outline pixel lies on the hull's rim, where it showed as black bands and speckle.
export function ink(m, r, c) {
  c = Math.round(c);
  const at = (rr, cc) => { const ch = m[rr]?.[cc]; return ch && ch !== '.' ? ch : null; }, ch = at(r, c);
  if (ch !== 'k' || [[0, 1], [0, -1], [1, 0], [-1, 0]].every(([dr, dc]) => at(r + dr, c + dc))) return ch;
  for (let d = 1; d <= 3; d++) for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const q = at(r + dr * d, c + dc * d); if (q && q !== 'k') return q; }
  return ch;
}
// The 39° art is drawn from above (iso.js P39: a point 1 art px nearer the viewer, +v, lies TAN39 / 2 of a row lower):
// a frame's row for height z at depth w toward its viewer, the bottom row standing for the ground.
export const TILT = TAN39 / 2;
const rowAt = (h, t) => (z, w) => Math.min(h - 1, Math.round(h - 1 - z + t * w));
// A seated figure from one frame (the Magos, who has only a front view), in two parts.
//   the legs   the art's bottom rows (lap of them) under the sitter: from the lowest row with ink between the armrests
//              (span [c0, c1), the frame's columns), each row up keeps the runs that stand on the legs under them (a
//              run GROW wider than them on a side is cut there: a staff, a box drawn against the leg; one that stands
//              on them by less than half its width is not theirs: a hand beside the lap). Their
//              shins stand on the floor before the seat (front: its edge, from the torso), the art's rows from the
//              floor up, as deep as a pixel is far from its run's edge (shin at most), the feet (two rows) TOE before them;
//              from the last row to the knee each column keeps its first colour, and the thighs lie on the seat (seat
//              high, thigh thick, their outer columns a voxel lower) from the torso to the knees.
//   the rest   seat - lap higher (the row over the legs on the seat; what stood on the art's ground reaches down to the
//              floor), as the 39° view sees it (tilt: rows a unit of depth): each column of the art as deep, both ways,
//              as its thickest pixel is far from the silhouette (capped), each pixel carved along its line of sight (a
//              point nearer the viewer is higher), no higher than the column's top pixel seen at the column's back: the
//              art's top band (a top seen from above) lies on top, not standing over the face. A top face takes its own
//              pixel, a back the robe's colour (back), a side its run's front colour (no speckle).
// Centred across u at 0, its torso on v 0, feet on z 0. lap 0: no legs, the whole frame as the rest.
const GROW = 4, TOE = 2;
export function legsOf(map, lap, [c0, c1] = [0, map[0].length]) {
  const h = map.length, w = map[0].length, r0 = Math.max(0, h - lap), leg = map.map(() => new Uint8Array(w));
  const runs = r => { const o = []; for (let c = 0; c < w; c++) if (map[r][c] !== '.') { const a = c; while (c + 1 < w && map[r][c + 1] !== '.') c++; o.push([a, c]); } return o; };
  let foot = -1;
  for (let r = h - 1; r >= r0 && foot < 0; r--) for (const [a, b] of runs(r)) {
    const x0 = c0 - a > GROW ? c0 : a, x1 = b - (c1 - 1) > GROW ? c1 - 1 : b;
    if (Math.min(x1, c1 - 1) - Math.max(x0, c0) + 1 >= Math.min(3, b - a + 1)) { leg[r].fill(1, x0, x1 + 1); foot = r; }
  }
  let top = foot;
  for (let r = foot - 1; r >= r0 && foot >= 0; r--) for (const [a, b] of runs(r)) {
    let lo = -1, hi = -1;
    for (let c = a; c <= b; c++) if (leg[r + 1][c]) { if (lo < 0) lo = c; hi = c; }
    if (lo < 0) continue;
    const x0 = lo - a > GROW ? lo : a, x1 = b - hi > GROW ? hi : b;
    if (2 * (hi - lo + 1) >= x1 - x0 + 1) { leg[r].fill(1, x0, x1 + 1); top = r; }
  }
  return { leg, foot, top }; // leg[r][c]: a leg's pixel; foot, top: the legs' last and first rows (-1: none)
}
export function seated(map, { cap = 7, seat = 0, lap = 0, front = cap + 1, span, thigh = 4, shin = 3, back, tilt = 0 } = {}) {
  const b = new VoxBuf(), h = map.length, w = map[0].length, { leg, foot, top: rT } = legsOf(map, lap, span), up = Math.max(0, seat - lap), cu = w >> 1;
  const on = (c, r) => r >= 0 && r < h && c >= 0 && c < w && map[r][c] !== '.' && !leg[r][c];
  const D = [...Array(w)].map((_, c) => { let m = -1; for (let r = 0; r < h; r++) if (on(c, r)) { let d = 0; while (d < cap && on(c - d - 1, r) && on(c + d + 1, r) && on(c, r - d - 1) && on(c, r + d + 1)) d++; m = Math.max(m, d); } return m; });
  const top = [...Array(w)].map((_, c) => { for (let r = 0; r < h; r++) if (on(c, r)) return h - 1 - r - tilt * D[c]; return -1; });
  const row = rowAt(h, tilt), inn = (c, v, z) => { if (z > top[c] + 0.5 || Math.abs(v) > D[c]) return -1; const r = row(z, v); return r >= 0 && on(c, r) ? r : -1; };
  for (let z = 0; z < h + Math.ceil(tilt * cap) + 1; z++) for (let c = 0; c < w; c++) {
    let first = null;
    for (let v = cap; v >= -cap; v--) {
      const r = inn(c, v, z);
      if (r < 0) continue;
      first ??= map[r][c];
      const ch = inn(c, v, z + 1) < 0 ? map[r][c] : back && inn(c, v - 1, z) < 0 && inn(c, v + 1, z) >= 0 ? back : first;
      for (let q = z ? z + up : 0; q <= z + up; q++) b.put(c - cu, v, q, ch, 0, 1);
    }
  }
  if (foot < 0) return b;
  const half = (r, c) => { let e = 0; while (e < shin && leg[r][c - e - 1] && leg[r][c + e + 1]) e++; return e; }; // a leg pixel's half depth
  const hue = c => { for (let r = rT; r <= foot; r++) if (leg[r][c] && map[r][c] !== 'k') return map[r][c]; return back ?? ink(map, rT, c); };
  const knee = seat + thigh, vc = front + shin, n = foot - rT + 1; // the knees' top, the shins' middle, the legs' rows
  for (let z = 0; z < Math.min(n, knee); z++) for (let c = 0; c < w; c++) { // the shins and feet: the art's rows from the floor
    const r = foot - z;
    if (!leg[r][c]) continue;
    const e = half(r, c), ch = ink(map, r, c);
    for (let v = vc - e; v <= (z < 2 ? vc + shin + TOE : vc + e); v++) b.put(c - cu, v, z, ch, 0, 2);
  }
  for (let c = 0; c < w; c++) { // from there to the knees, and the thighs back to the torso
    if (!leg[rT][c]) continue;
    const e = half(rT, c), ch = hue(c), zt = knee - (e ? 0 : 1);
    for (let z = Math.min(n, knee); z < zt; z++) for (let v = vc - e; v <= vc + e - (z === knee - 1 ? 1 : 0); v++) b.put(c - cu, v, z, ch, 0, 2);
    for (let z = seat; z < zt; z++) for (let v = 0; v < vc - e; v++) b.put(c - cu, v, z, ch, 0, 2);
  }
  return b;
}
// A seat as its sitter needs it (the Magos's throne): b its voxels, (u, v) where the sitter's torso stands. -> seat: its
// top under the torso; front: its foremost voxel under that top, from the torso (the shins hang before it); span
// [u0, u1): the room between its armrests (what stands on the seat beside the torso), round u. null: nothing under (u, v).
export function seatOf(b, u, v) {
  let seat = 0, u0 = Infinity, u1 = -Infinity;
  const P = [...b.vox.values()];
  for (const p of P) { u0 = Math.min(u0, p.u); u1 = Math.max(u1, p.u + 1); if (Math.abs(p.u - u) <= 1 && p.v >= v && p.v <= v + 2) seat = Math.max(seat, p.z + 1); }
  if (!seat) return null;
  const arm = new Set(P.filter(p => p.z >= seat && p.z < seat + 3 && p.v >= v && p.v <= v + 4).map(p => p.u));
  let a = u, c = u;
  while (a > u0 && !arm.has(a - 1)) a--;
  while (c < u1 - 1 && !arm.has(c + 1)) c++;
  let front = 0;
  for (const p of P) if (p.z < seat && p.u >= a && p.u <= c) front = Math.max(front, p.v + 1 - v);
  return { seat, front, span: [a, c + 1] };
}
// A figure carved from its four views F.S/N/E/W[f] (frames of one size, feet on the bottom row), level; centred on
// (0, 0) at its feet, facing +v. -> VoxBuf
//   across   each run of ink of the front's row is a part (the body, a foot): its width the front's (S) at the part's
//            front half, narrowing or widening to the back's (N, seen from behind: mirrored) at its back; N's row only where
//            it has the front's runs within AGREE px of them (a foot the back view draws elsewhere keeps S's)
//   deep     the row's front and back depths, each its own, from the profiles: E's row (the figure turned to +u, its
//            front on the right) and W's (turned to -u, its front on the left), their mean where they agree within AGREE
//            px, else E's; a part no deeper than it is wide (as drawn: DEPTH), so a foot is no slab the body's depth
//   round    a part's section is a superellipse in that box: no voxel but under the front's ink, none missing there
//   legs     the rows under the hem (the last row at least HEM of the widest): the 39° art draws feet that stand
//            forward to the left of the body; here they stand under the hem's middle (moved only by 2 px or more)
// Each surface is coloured from the view that faces it (S the front, N the back, E the -u side, W the +u side), a
// column outside that view's row taking its nearest; the back of a part from N's own run for it (stretched over the
// part where N draws it elsewhere), mirrored, or not when N is drawn as the front's twin.
// k, depth: the voxels a frame pixel, the profile's squeeze (the 3D view carves at 1, 1 and scales in its shader: no
// resampling speckle). A colour on the hull's rim is the view's ink inside its outline (ink), not the outline's black.
// tilt: each view as the 39° view sees it (carveSeen); 0, the 3D view's, for views seen level.
const AGREE = 2, HEM = 0.75, ROUND = 2.6;
const runsOf = row => { const o = []; for (let c = 0; c < row.length; c++) if (row[c] !== '.') { const a = c; while (c + 1 < row.length && row[c + 1] !== '.') c++; o.push([a, c]); } return o; };
const midOf = m => { let a = Infinity, b = -Infinity; for (const row of m) for (let c = 0; c < row.length; c++) if (row[c] !== '.') { a = Math.min(a, c); b = Math.max(b, c); } return (a + b) / 2; };
export function carve(F, f = 0, k = FIG, depth = DEPTH, tilt = 0) {
  if (tilt) return carveSeen(F, f, k, depth, tilt);
  const S = F.S[f], N = F.N[f], E = F.E[f], Wf = F.W[f], h = S.length, K = 1 / depth;
  const cS = midOf(S), cN = midOf(N), cE = midOf(E), cW = midOf(Wf), rS = S.map(runsOf), rN = N.map(runsOf), rE = E.map(runsOf), rW = Wf.map(runsOf);
  const ext = runs => (runs.length ? [runs[0][0], runs.at(-1)[1]] : null), clamp = (x, [a, b]) => Math.max(a, Math.min(b, x));
  // the legs' rows, and how far they move to stand under the hem
  const wide = Math.max(...rS.map(x => (x.length ? x.at(-1)[1] - x[0][0] + 1 : 0)));
  let hem = h - 1;
  while (hem > 0 && (!rS[hem].length || rS[hem].at(-1)[1] - rS[hem][0][0] + 1 < HEM * wide)) hem--;
  const legs = ext(rS.slice(hem + 1).flat().sort((p, q) => p[0] - q[0] || p[1] - q[1])), feet = legs && [legs[0], Math.max(...rS.slice(hem + 1).flat().map(x => x[1]))];
  const off = feet && rS[hem].length ? (rS[hem][0][0] + rS[hem].at(-1)[1] - feet[0] - feet[1]) / 2 : 0, shift = Math.abs(off) >= 2 ? off : 0;
  // a row's depths from the profiles, about the profiles' middle (px, the front positive); a row they leave empty takes its nearest
  const dep = S.map((_, r) => {
    const e = ext(rE[r]), w = ext(rW[r]), a = e && [e[0] - cE - 0.5, e[1] - cE + 0.5], b = w && [cW - w[1] - 0.5, cW - w[0] + 0.5];
    return a && b && Math.abs(a[0] - b[0]) <= AGREE && Math.abs(a[1] - b[1]) <= AGREE ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : a ?? b;
  });
  for (let r = 0; r < h; r++) for (let d = 1; !dep[r] && d < h; d++) dep[r] = dep[r - d] ?? dep[r + d] ?? null;
  // a back view drawn as the front's twin (the watchman's: its lantern on the same side of the frame) is not seen from
  // behind: its columns are the front's, not their mirror. So when the rows' ends say, plainly
  let em = 0, eu = 0;
  rS.forEach((runs, r) => { const s = ext(runs), n = ext(rN[r]); if (!s || !n) return;
    em += Math.abs(cN - n[1] - (s[0] - cS)) + Math.abs(cN - n[0] - (s[1] - cS)); eu += Math.abs(n[0] - cN - (s[0] - cS)) + Math.abs(n[1] - cN - (s[1] - cS)); });
  const twin = eu < em / 2 && em - eu > h / 2, nAt = twin ? x => x - cS + cN : x => cS + cN - x; // S's column x in N
  // the parts of a row: the front's run [a, b], the back's run for it (nb: N's columns, for its colours), its box
  // across at the front (x0, x1: S's columns) and at the back (y0, y1), deep (v0, v1: profile px)
  const parts = rS.map((runs, r) => runs.map(([a, b], i) => {
    const same = rN[r].length === runs.length, nb = same ? rN[r][twin ? i : runs.length - 1 - i] : ext(rN[r]), sh = r > hem ? shift : 0;
    const m = same ? [nb[0], nb[1]].map(nAt).sort((p, q) => p - q).map((x, j) => x + j - 0.5 + sh) : null, x0 = a - 0.5 + sh, x1 = b + 0.5 + sh; // N's run in S's columns
    const near = m && Math.abs(m[0] - x0) <= AGREE + 1 && Math.abs(m[1] - x1) <= AGREE + 1, [d0, d1] = dep[r] ?? [-(b - a + 1) / 2, (b - a + 1) / 2];
    const half = Math.min((d1 - d0) / 2, (b - a + 1) / DEPTH / 2), vc = (d0 + d1) / 2;
    const far = (b - a) && nb ? (nb[1] - nb[0]) / (b - a) : 0; // N's run stretched over the part
    return { a, b, nb, sh, nOf: c => (near ? Math.round(nAt(c)) : twin ? nb[0] + Math.round((c - a) * far) : nb[1] - Math.round((c - a) * far)), x0, x1, y0: near ? m[0] : x0, y1: near ? m[1] : x1, v0: vc - half, v1: vc + half };
  }));
  const inside = (t, a, b) => Math.abs((t - (a + b) / 2) / ((b - a) / 2)) ** ROUND;
  // the part a point of the frames lies in (u, v: px off the middle, z: px up), or undefined
  // (a voxel is the pixel it samples in the front and in the profile: tested at that pixel's middle, so a part is as
  // round on its left as on its right)
  const partAt = (u, v, z) => { const y = Math.round(cE + v * K) - cE; return parts[h - 1 - z]?.find(p => { const c = Math.round(cS + u - p.sh); if (c < p.a || c > p.b) return false;
    const t = Math.max(0, Math.min(1, 2 * (y - p.v0) / (p.v1 - p.v0))); // the front's width from the part's middle on
    return inside(c + p.sh, p.y0 + (p.x0 - p.y0) * t, p.y1 + (p.x1 - p.y1) * t) + inside(y, p.v0, p.v1) <= 1; }); };
  const R = Math.max(S[0].length, E[0].length) / 2 + 1 + Math.abs(shift), b = new VoxBuf(), Rk = Math.round(R * k), Z = Math.round(h * k) + 1, d = 1 / k;
  for (let z = 0; z < Z; z++) for (let u = -Rk; u <= Rk; u++) for (let v = -Rk; v <= Rk; v++) {
    const fu = u / k, fv = v / k, fz = fl(z / k), p = partAt(fu, fv, fz); // the frames' point this voxel samples
    if (!p) continue;
    const r = h - 1 - fz, cs = clamp(Math.round(cS + fu - p.sh), [p.a, p.b]), eE = ext(rE[r]), eW = ext(rW[r]);
    // each face's colour from the view that faces it, at that view's row (N: the figure turned round, W: to -u)
    const c = (!partAt(fu, fv + d, fz) && ink(S, r, cs))
      || (!partAt(fu, fv - d, fz) && p.nb && ink(N, r, clamp(p.nOf(cs), p.nb)))
      || (!partAt(fu - d, fv, fz) && eE && ink(E, r, clamp(Math.round(cE + fv * K), eE))) || (!partAt(fu + d, fv, fz) && eW && ink(Wf, r, clamp(Math.round(cW - fv * K), eW)))
      || ink(S, r, cs);
    b.put(u, v, z, c, 0, 1);
  }
  return b;
}
// The same seen from above (tilt: TILT, rows a unit of depth toward each view's viewer): a voxel stays where the front
// and the profile both have ink at its row, inside the row's superellipse; the views' tops are the figure's top, not a
// band above its face. Not the 3D view's: its figures' faces came out broken.
function carveSeen(F, f, k, depth, tilt) {
  const S = F.S[f], N = F.N[f], E = F.E[f], Wf = F.W[f], h = S.length, row = rowAt(h, tilt);
  const mid = m => { let a = Infinity, b = -Infinity; for (const row of m) for (let c = 0; c < row.length; c++) if (row[c] !== '.') { a = Math.min(a, c); b = Math.max(b, c); } return (a + b) / 2; };
  const cS = mid(S), cN = mid(N), cE = mid(E), cW = mid(Wf), K = 1 / depth, R = Math.max(S[0].length, E[0].length) / 2 + 1;
  const at = (m, r, c) => { const ch = m[r]?.[Math.round(c)]; return ch && ch !== '.' ? ch : null; };
  const ext = (m, c0) => m.map(row => { let a = Infinity, b = -Infinity; for (let c = 0; c < row.length; c++) if (row[c] !== '.') { a = Math.min(a, c); b = Math.max(b, c); } return a > b ? null : [a - c0 - 0.5, b - c0 + 0.5]; });
  const xS = ext(S, cS), xE = ext(E, cE), P = 2.6;
  const inside = (t, [a, b]) => Math.abs((t - (a + b) / 2) / ((b - a) / 2)) ** P;
  // each view's column no higher than its top pixel seen at the head's back (the head's half depth from the other
  // view, over its top quarter): the views' top band, a top seen from above, lies on top and does not stand over the face
  const topOf = m => [...m[0]].map((_, c) => { for (let r = 0; r < h; r++) if (m[r][c] !== '.') return r; return h; });
  const head = x => { const r0 = x.findIndex(Boolean); return Math.max(0, ...x.slice(r0, r0 + Math.ceil(h / 4)).filter(Boolean).map(([a, b]) => (b - a) / 2)); };
  const tS = topOf(S), tE = topOf(E), hv = head(xE) / K, hu = head(xS);
  const capS = u => h - 1 - (tS[Math.round(cS + u)] ?? h) - tilt * hv, capE = v => h - 1 - (tE[Math.round(cE + v * K)] ?? h) - tilt * hu;
  // the front's row (seen from +v), the profile's (the figure turned to +u: its -u toward the viewer)
  const on = (u, v, z) => { if (z < 0 || z > capS(u) + 0.5 || z > capE(v) + 0.5) return false; const r = row(z, v), q = row(z, -u); if (r < 0 || q < 0) return false;
    return !!(at(S, r, cS + u) && at(E, q, cE + v * K) && xS[r] && xE[q] && inside(u, xS[r]) + inside(v * K, xE[q]) <= 1); };
  const b = new VoxBuf(), Rk = Math.round(R * k), Z = Math.round((h + tilt * R) * k) + 1, d = 1 / k;
  for (let z = 0; z < Z; z++) for (let u = -Rk; u <= Rk; u++) for (let v = -Rk; v <= Rk; v++) {
    const fu = u / k, fv = v / k, fz = fl(z / k); // the frames' point this voxel samples
    if (!on(fu, fv, fz)) continue;
    // a top seen from above (seen tilted: the front view's row at its depth), else each face's colour from the view
    // that faces it, at that view's row (N: the figure turned round, W: to -u)
    const c = (tilt && !on(fu, fv, fz + d) && ink(S, row(fz, fv), cS + fu)) || (!on(fu, fv + d, fz) && ink(S, row(fz, fv), cS + fu)) || (!on(fu, fv - d, fz) && ink(N, row(fz, -fv), cN - fu))
      || (!on(fu - d, fv, fz) && ink(E, row(fz, -fu), cE + fv * K)) || (!on(fu + d, fv, fz) && ink(Wf, row(fz, fu), cW - fv * K)) || ink(S, row(fz, fv), cS + fu);
    b.put(u, v, z, c, 0, 1);
  }
  return b;
}

// The visual hull of a building's drawn views (the vista's landmarks, vista39): square-cornered, where carve rounds a
// body. F: { S, E (required), N, W, T (optional) }, rows of chars ('.' clear). S is seen from +v (its columns +u), N from
// -v (columns -u), E from +u (columns -v), W from -u (columns +v), T from above (rows +v, columns +u: the plan). S, N, E,
// W share one height; S and N are U wide, E and W V wide, T U x V. A missing N is S seen from behind, a missing W E's,
// a missing T no limit. A voxel stands where every view inks its line of sight; a surface voxel takes the char of the
// view facing it (S, N, E, W, then the plan on a top), an inner one S's. Centred on the plan, z 0 the bottom row.
// -> VoxBuf
export function hull(F) {
  const { S, E } = F, h = S.length, U = S[0].length, V = E[0].length;
  const N = F.N ?? S.map(r => [...r].reverse().join('')), W = F.W ?? E.map(r => [...r].reverse().join('')), T = F.T;
  const u0 = fl(U / 2), v0 = fl(V / 2), on = (m, r, c) => { const ch = m[r]?.[c]; return ch && ch !== '.' ? ch : null; };
  const solid = (c, j, z) => c >= 0 && c < U && j >= 0 && j < V && z >= 0 && z < h && (() => { const r = h - 1 - z;
    return !!(on(S, r, c) && on(N, r, U - 1 - c) && on(E, r, V - 1 - j) && on(W, r, j) && (!T || on(T, j, c))); })();
  const b = new VoxBuf();
  for (let z = 0; z < h; z++) for (let j = 0; j < V; j++) for (let c = 0; c < U; c++) {
    if (!solid(c, j, z)) continue;
    const r = h - 1 - z;
    const ch = (!solid(c, j + 1, z) && on(S, r, c)) || (!solid(c, j - 1, z) && on(N, r, U - 1 - c)) || (!solid(c + 1, j, z) && on(E, r, V - 1 - j))
      || (!solid(c - 1, j, z) && on(W, r, j)) || (!solid(c, j, z + 1) && T && on(T, j, c)) || on(S, r, c);
    b.put(c - u0, j - v0, z, ch, 0, 1);
  }
  return b;
}

const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; // GL: x = u, y = z (up), z = v
const AXES = [[0, 1, 2], [0, 1, 2], [1, 0, 2], [1, 0, 2], [2, 0, 1], [2, 0, 1]]; // per face: its normal's axis, the plane's two
const STEP = [2048 * 16384, -2048 * 16384, 16384, -16384, 1, -1]; // vkey's change one cell along each of DIRS
// The voxels of bufs ([{ b, ox, oy, oz }]: u + ox, v + oy, z + oz) meshed: colourOf(voxel) -> [r, g, b] (0..1) or null
// (left out), asked once a colour character (a voxel's c: the colour must follow from it alone). No bottom faces at
// z = -1 (a floor's underside). -> { data: Float32Array, n: quads, faces, voxels, lights, tints }
// A buffer's light [u, z, v, map?, k?]: lights its glowing pixels' colour (tintOf), k times; tints: its colour (3 floats a
// light, as lights' positions); dims: a dim light (k < 1, a screen), dropped first past the cap (hall3d.js sendLights).
export function meshOf(bufs, colourOf) {
  const cols = [], colIx = new Map(), byChar = new Map(), grid = new Map(), lights = [], tints = [], dims = [];
  for (const { b, ox = 0, oy = 0, oz = 0 } of bufs) {
    for (const p of b.vox.values()) {
      const kind = p.kind === 'pane' ? 2 + (p.cloud ?? 0) : p.kind ? 1 : 0, chk = `${kind}${p.c}`; // cloud: its window's (air3d.js cloudTag)
      let i = byChar.get(chk);
      if (i === undefined) {
        const c = colourOf(p);
        if (c) { const ck = `${c[0]},${c[1]},${c[2]},${kind}`; i = colIx.get(ck); if (i === undefined) colIx.set(ck, i = cols.push([c[0], c[1], c[2], kind]) - 1); }
        else i = -1;
        byChar.set(chk, i);
      }
      if (i >= 0) grid.set(vkey(p.u + ox, p.v + oy, p.z + oz), i);
    }
    for (const [u, z, v, map, k = 1] of b.lights) { lights.push(u + ox + 0.5, z + oz, v + oy + 0.5); tints.push(...tintOf(map, colourOf).map(x => x * k)); dims.push(k < 1); }
  }
  // the cells as flat arrays: key, GL x (u), y (z), z (v), colour
  const N = grid.size, K = new Float64Array(N), P = new Int32Array(3 * N), C = new Int32Array(N);
  let n = 0;
  for (const [k, i] of grid) {
    K[n] = k; C[n] = i;
    const v = k % 16384, zu = (k - v) / 16384, z = zu % 2048;
    P[3 * n] = (zu - z) / 2048 - 4096; P[3 * n + 1] = z - 1024; P[3 * n + 2] = v - 8192; n++;
  }
  const out = [];
  let faces = 0;
  DIRS.forEach((_, f) => {
    const [a, bA, cA] = AXES[f], slices = new Map(), d = STEP[f];
    for (let n = 0; n < N; n++) {
      if (grid.has(K[n] + d) || (f === 3 && P[3 * n + 1] <= -1)) continue;
      const o = 3 * n, at = P[o + a]; let sl = slices.get(at); if (!sl) slices.set(at, sl = []); sl.push(P[o + bA], P[o + cA], C[n]); faces++;
    }
    for (const [at, sl] of slices) {
      let b0 = Infinity, b1 = -Infinity, c0 = Infinity, c1 = -Infinity;
      for (let k = 0; k < sl.length; k += 3) { b0 = Math.min(b0, sl[k]); b1 = Math.max(b1, sl[k]); c0 = Math.min(c0, sl[k + 1]); c1 = Math.max(c1, sl[k + 1]); }
      const nb = b1 - b0 + 1, nc = c1 - c0 + 1, g = new Int32Array(nb * nc).fill(-1);
      for (let k = 0; k < sl.length; k += 3) g[(sl[k + 1] - c0) * nb + sl[k] - b0] = sl[k + 2];
      for (let c = 0; c < nc; c++) for (let b = 0; b < nb; b++) {
        const v = g[c * nb + b]; if (v < 0) continue;
        let w = 1; while (b + w < nb && g[c * nb + b + w] === v) w++;
        let h = 1; grow: while (c + h < nc) { for (let k = 0; k < w; k++) if (g[(c + h) * nb + b + k] !== v) break grow; h++; }
        for (let r = 0; r < h; r++) g.fill(-1, (c + r) * nb + b, (c + r) * nb + b + w);
        const o = [0, 0, 0], e = [1, 1, 1]; o[a] = at; o[bA] = b0 + b; o[cA] = c0 + c; e[bA] = w; e[cA] = h;
        out.push(o[0], o[1], o[2], e[0], e[1], e[2], f, ...cols[v]);
      }
    }
  });
  return { data: new Float32Array(out), n: out.length / 11, faces, voxels: grid.size, lights, tints, dims };
}
// A light's colour (0..1): the mean of its art's pixels (map: rows; the outline 'k' and transparent '.' left out) as
// colourOf gives them, as bright as FLAME (the candles' orange the 3D view always lit with: luminance kept, the hue
// the light's own, no channel over 1); FLAME itself when it has no map or no coloured pixel.
export const FLAME = [1, 0.62, 0.30];
const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
export function tintOf(map, colourOf) {
  const m = [0, 0, 0]; let n = 0;
  for (const row of map ?? []) for (const c of row) {
    if (c === '.' || c === 'k') continue;
    const rgb = colourOf({ c, kind: true }); if (!rgb) continue;
    m[0] += rgb[0]; m[1] += rgb[1]; m[2] += rgb[2]; n++;
  }
  if (!n || lum(m) <= 0) return FLAME;
  const t = m.map(x => x * lum(FLAME) / lum(m)), top = Math.max(...t);
  return top > 1 ? t.map(x => x / top) : t;
}
