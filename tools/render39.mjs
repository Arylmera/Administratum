// Draws 39° frames from solids (tools/mailbox_art/tier2_39.mjs, the mailbox and its bookcase): small solids sampled point by point, projected as the 39°
// view projects the hall (ui/iso.js P39: X = u - v tan39, Y = u / 3 + v tan39 / 2 - z), kept nearest-first, then outlined
// in 'k'. World art px: u along the back wall (right), v toward the viewer, z up. A solid paints each point with a key
// char from its own rule (a flat frame's texture, or a shade by the point's normal), so the 39° frame keeps the flat
// art's palette and details. The result: rows of key chars, '.' clear, and where a world point lands in them (at).
import { TAN39 as K } from '../ui/iso.js';

const VIEW = [1, 1 / K, 5 / 6]; // the direction a point moves toward the viewer and stays on the same screen pixel
const L = (() => { const l = [-0.35, 0.75, 0.55], n = Math.hypot(...l); return l.map(c => c / n); })(); // light: front-left, above
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const lightOf = n => dot(n, L);
// A shade of a ramp by the light on a normal: lit, mid, dark (iron 'lmM', brass 'hgG', wood 'LwW', parchment 'ppP').
export const shade = (ramp, n, lit = 0.78, mid = 0.3) => { const b = lightOf(n); return b > lit ? ramp[0] : b > mid ? ramp[1] : ramp[2]; };
const proj = (u, v, z) => [u - K * v, u / 3 + K * v / 2 - z];

export function render(solids, step = 0.2) {
  const pts = new Map(); // "X,Y" -> { d, c }
  const put = (u, v, z, c) => {
    if (!c || c === '.') return;
    const [X, Y] = proj(u, v, z), k = `${Math.floor(X)},${Math.floor(Y)}`, d = dot([u, v, z], VIEW);
    const o = pts.get(k);
    if (!o || d > o.d) pts.set(k, { d, c });
  };
  for (const s of solids) s(put, step);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const k of pts.keys()) { const [x, y] = k.split(',').map(Number); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  x0 -= 1; y0 -= 1; x1 += 1; y1 += 1; // room for the outline
  const g = Array.from({ length: y1 - y0 + 1 }, () => Array(x1 - x0 + 1).fill('.'));
  for (const [k, { c }] of pts) { const [x, y] = k.split(',').map(Number); g[y - y0][x - x0] = c; }
  // the outline: every clear pixel beside a drawn one (4 neighbours)
  const out = g.map(r => [...r]);
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    if (g[y][x] !== '.') continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy]?.[x + dx] && g[y + dy][x + dx] !== '.')) out[y][x] = 'k';
  }
  return { rows: out.map(r => r.join('')), at: (u, v, z = 0) => { const [X, Y] = proj(u, v, z); return [Math.floor(X) - x0, Math.floor(Y) - y0]; } };
}

// ---- solids: each a function (put, step) painting its visible surface; tex(u, v, z, n) -> a key char ----------------
// An upright cylinder about (cu, cv), radius r, from z0 to z1, its side and its top cap.
export const cylinder = (cu, cv, r, z0, z1, side, top = side) => (put, st) => {
  for (let a = 0; a < 2 * Math.PI; a += st / r) {
    const n = [Math.cos(a), Math.sin(a), 0];
    for (let z = z0; z < z1; z += st) put(cu + r * n[0], cv + r * n[1], z, side(cu + r * n[0], cv + r * n[1], z, n));
  }
  for (let du = -r; du <= r; du += st) for (let dv = -r; dv <= r; dv += st) if (du * du + dv * dv <= r * r) put(cu + du, cv + dv, z1, top(cu + du, cv + dv, z1, [0, 0, 1]));
};
// A dome (half an ellipsoid) over (cu, cv) from z0: radius r across, height h.
export const dome = (cu, cv, r, z0, h, tex) => (put, st) => {
  for (let a = 0; a < 2 * Math.PI; a += st / r) for (let t = 0; t <= Math.PI / 2; t += st / r) {
    const c = Math.cos(t), sn = Math.sin(t), n = [c * Math.cos(a) / r, c * Math.sin(a) / r, sn / h], m = Math.hypot(...n);
    const u = cu + r * c * Math.cos(a), v = cv + r * c * Math.sin(a), z = z0 + h * sn;
    put(u, v, z, tex(u, v, z, n.map(x => x / m)));
  }
};
// A box u0..u1, v0..v1, z0..z1: the faces a viewer sees (+u, +v, +z) and the others (they are hidden, but a box
// seen through a recess shows them).
export const box = (u0, u1, v0, v1, z0, z1, tex) => (put, st) => {
  for (let u = u0; u <= u1; u += st) for (let z = z0; z <= z1; z += st) { put(u, v1, z, tex(u, v1, z, [0, 1, 0])); put(u, v0, z, tex(u, v0, z, [0, -1, 0])); }
  for (let v = v0; v <= v1; v += st) for (let z = z0; z <= z1; z += st) { put(u1, v, z, tex(u1, v, z, [1, 0, 0])); put(u0, v, z, tex(u0, v, z, [-1, 0, 0])); }
  for (let u = u0; u <= u1; u += st) for (let v = v0; v <= v1; v += st) put(u, v, z1, tex(u, v, z1, [0, 0, 1]));
};
// A cylinder lying along u at (cv, cz), radius r, from u0 to u1.
export const lying = (u0, u1, cv, cz, r, tex) => (put, st) => {
  for (let a = 0; a < 2 * Math.PI; a += st / r) {
    const n = [0, Math.cos(a), Math.sin(a)];
    for (let u = u0; u <= u1; u += st) put(u, cv + r * n[1], cz + r * n[2], tex(u, cv + r * n[1], cz + r * n[2], n));
  }
};
