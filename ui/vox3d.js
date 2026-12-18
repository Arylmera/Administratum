// The 3D view's voxels: what the 39° view projects into its z-buffer (iso.js IsoBuf), caught as voxels instead, then
// meshed for WebGL (hall3d.js). Pure: no DOM.
//
// World (art px, as iso.js): u east, v toward the viewer, z up; the GL world is x = u, y = z, z = v.
//   VoxBuf      speaks IsoBuf's building calls (put, box, decal, bill), so faces.js build39 and isohall.js
//               buildHallInto fill it unchanged. Every flame of the art (a 'bill' part) glows and is a light.
//   carve       a figure from its four 39° views (front S, back N, profiles E and W): the visual hull, each surface
//               coloured from the view that faces it, at FIG times the art's size (the art draws a scribe a head under
//               its desk's slate, which the 39° view hides by overlap).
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
  constructor() { this.vox = new Map(); this.lights = []; this.VS = VS39; this.VX = VS39 / 2; }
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
    if (glows) this.lights.push([u, z + map.length * 0.7, v]);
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
// A seated figure from one frame (the Magos, who has only a front view), as the 39° view sees it (tilt: rows a unit of
// depth): each column of the art as deep, both ways, as its thickest pixel is far from the silhouette (capped), each
// pixel carved along its line of sight (a point nearer the viewer is higher), no higher than the column's top pixel
// seen at the column's back: the art's top band (a top seen from above) lies on top, not standing over the face. A
// top face takes its own pixel, a back the robe's colour (back), a side its run's front colour (no speckle); what
// lies under the seat (seat high) comes forward by legs; centred across u at 0, its torso on v 0, feet on z 0.
export function seated(map, { cap = 7, seat = 12, legs = 14, back, tilt = 0 } = {}) {
  const b = new VoxBuf(), h = map.length, w = map[0].length, on = (c, r) => r >= 0 && r < h && c >= 0 && c < w && map[r][c] !== '.';
  const D = [...Array(w)].map((_, c) => { let m = -1; for (let r = 0; r < h; r++) if (on(c, r)) { let d = 0; while (d < cap && on(c - d - 1, r) && on(c + d + 1, r) && on(c, r - d - 1) && on(c, r + d + 1)) d++; m = Math.max(m, d); } return m; });
  const top = [...Array(w)].map((_, c) => { for (let r = 0; r < h; r++) if (on(c, r)) return h - 1 - r - tilt * D[c]; return -1; });
  const row = rowAt(h, tilt), inn = (c, v, z) => { if (z > top[c] + 0.5 || Math.abs(v) > D[c]) return -1; const r = row(z, v); return r >= 0 && on(c, r) ? r : -1; };
  for (let z = 0; z < h + Math.ceil(tilt * cap) + 1; z++) for (let c = 0; c < w; c++) {
    let front = null;
    for (let v = cap; v >= -cap; v--) {
      const r = inn(c, v, z);
      if (r < 0) continue;
      front ??= map[r][c];
      const ch = inn(c, v, z + 1) < 0 ? map[r][c] : back && inn(c, v - 1, z) < 0 && inn(c, v + 1, z) >= 0 ? back : front;
      b.put(c - (w >> 1), v + (z < seat ? legs : 0), z, ch, 0, 1);
    }
  }
  return b;
}
// A figure carved from its four views F.S/N/E/W[f] (frames of one size, feet on the bottom row): a voxel stays where
// the front and the profile both have ink at its row, inside the row's superellipse; centred on (0, 0) at its feet,
// facing +v. -> VoxBuf
// k, depth: the voxels a frame pixel, the profile's squeeze (the 3D view carves at 1, 1 and scales in its shader: no
// resampling speckle). A colour on the hull's rim is the view's ink inside its outline (ink), not the outline's black.
// tilt: each view as the 39° view sees it (TILT, rows a unit of depth toward its viewer: the views' tops are the
// figure's top, not a band above its face); 0 for views seen level.
export function carve(F, f = 0, k = FIG, depth = DEPTH, tilt = 0) {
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

const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; // GL: x = u, y = z (up), z = v
const AXES = [[0, 1, 2], [0, 1, 2], [1, 0, 2], [1, 0, 2], [2, 0, 1], [2, 0, 1]]; // per face: its normal's axis, the plane's two
const STEP = [2048 * 16384, -2048 * 16384, 16384, -16384, 1, -1]; // vkey's change one cell along each of DIRS
// The voxels of bufs ([{ b, ox, oy, oz }]: u + ox, v + oy, z + oz) meshed: colourOf(voxel) -> [r, g, b] (0..1) or null
// (left out), asked once a colour character (a voxel's c: the colour must follow from it alone). No bottom faces at
// z = -1 (a floor's underside). -> { data: Float32Array, n: quads, faces, voxels, lights }
export function meshOf(bufs, colourOf) {
  const cols = [], colIx = new Map(), byChar = new Map(), grid = new Map(), lights = [];
  for (const { b, ox = 0, oy = 0, oz = 0 } of bufs) {
    for (const p of b.vox.values()) {
      const kind = p.kind === 'pane' ? 2 : p.kind ? 1 : 0, chk = `${kind}${p.c}`;
      let i = byChar.get(chk);
      if (i === undefined) {
        const c = colourOf(p);
        if (c) { const ck = `${c[0]},${c[1]},${c[2]},${kind}`; i = colIx.get(ck); if (i === undefined) colIx.set(ck, i = cols.push([c[0], c[1], c[2], kind]) - 1); }
        else i = -1;
        byChar.set(chk, i);
      }
      if (i >= 0) grid.set(vkey(p.u + ox, p.v + oy, p.z + oz), i);
    }
    for (const [u, z, v] of b.lights) lights.push(u + ox + 0.5, z + oz, v + oy + 0.5);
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
  return { data: new Float32Array(out), n: out.length / 11, faces, voxels: grid.size, lights };
}
