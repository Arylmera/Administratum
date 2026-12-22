// Plain masonry and ironwork whose size is the hall's own (walls, kerbs, rails, pipes): boxes and rods in the models'
// vertex shape (models.js geometry), u right, y up, v south.
import { geometry, LAYER } from './models.js';

const lin = h => { const x = parseInt(h, 16) / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
export const linear = hex => [1, 3, 5].map(i => lin(hex.slice(i, i + 2)));

export class Boxes {
  constructor() { this.v = []; this.i = []; }
  // one corner: position, normal, texture place, colour, layer, glow, how open it stands (0..1)
  vert(p, n, uv, c, l, e = 0, ao = 1, own = 0) { this.v.push([p, n, uv, c, l, e, ao, own]); return this.v.length - 1; }
  quad(P, n, UV, c, l, e, ao) { const k = P.map((p, i) => this.vert(p, n, UV[i], c, l, e, ao?.[i] ?? 1)); this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); }
  // tile: px a texture repeat; foot: the shade gathered where it stands on the floor
  box(u0, u1, y0, y1, v0, v1, { hex = '#8b867c', layer = 'block', tile = 78, glow = 0, foot = 1, faces = 'tnsewb' } = {}) {
    if (u1 <= u0 || y1 <= y0 || v1 <= v0) return;
    const c = linear(hex), l = LAYER[layer], T = 1 / tile, f = y => (y < 1 ? foot : 1);
    const face = (P, n, uv) => this.quad(P, n, P.map(uv), c, l, glow, P.map(p => f(p[1])));
    if (faces.includes('s')) face([[u0, y0, v1], [u1, y0, v1], [u1, y1, v1], [u0, y1, v1]], [0, 0, 1], p => [p[0] * T, p[1] * T]);
    if (faces.includes('n')) face([[u1, y0, v0], [u0, y0, v0], [u0, y1, v0], [u1, y1, v0]], [0, 0, -1], p => [-p[0] * T, p[1] * T]);
    if (faces.includes('e')) face([[u1, y0, v1], [u1, y0, v0], [u1, y1, v0], [u1, y1, v1]], [1, 0, 0], p => [-p[2] * T, p[1] * T]);
    if (faces.includes('w')) face([[u0, y0, v0], [u0, y0, v1], [u0, y1, v1], [u0, y1, v0]], [-1, 0, 0], p => [p[2] * T, p[1] * T]);
    if (faces.includes('t')) face([[u0, y1, v1], [u1, y1, v1], [u1, y1, v0], [u0, y1, v0]], [0, 1, 0], p => [p[0] * T, p[2] * T]);
    if (faces.includes('b')) face([[u0, y0, v0], [u1, y0, v0], [u1, y0, v1], [u0, y0, v1]], [0, -1, 0], p => [p[0] * T, p[2] * T]);
  }
  // own: the colour is the user's (a room's), no world repaints it (material.js recolour)
  // a rod of radius r from a to b (one of the three axes), n sides
  rod(a, b, r, { hex = '#c08a3e', layer = 'metal', n = 8, glow = 0, tile = 26, own = 0 } = {}) {
    const d = [0, 1, 2].map(k => b[k] - a[k]), ax = d.findIndex(x => Math.abs(x) > 1e-6); if (ax < 0) return;
    const [p, q] = [[1, 2], [2, 0], [0, 1]][ax], s = Math.sign(d[ax]), c = linear(hex), l = LAYER[layer], len = Math.abs(d[ax]) / tile;
    const at = (o, k) => { const t = 2 * Math.PI * k / n * s, w = [...o], m = [0, 0, 0]; w[p] += r * Math.cos(t); w[q] += r * Math.sin(t); m[p] = Math.cos(t); m[q] = Math.sin(t); return [w, m]; };
    const base = this.v.length;
    for (let k = 0; k <= n; k++) for (const [o, x] of [[a, 0], [b, len]]) { const [w, m] = at(o, k); this.vert(w, m, [x, k * 2 * Math.PI * r / n / tile], c, l, glow, 1, own); }
    for (let k = 0; k < n; k++) { const j = base + 2 * k; this.i.push(j, j + 2, j + 3, j, j + 3, j + 1); }
  }
  get empty() { return !this.i.length; }
  geometry() {
    const n = this.v.length, a = { p: new Float32Array(3 * n), n: new Int8Array(3 * n), uv: new Float32Array(2 * n), c: new Uint8Array(4 * n), x: new Uint8Array(4 * n), q: new Uint8Array(4 * n), l: new Float32Array(n) };
    this.v.forEach(([p, m, uv, c, l, e, ao, own], k) => {
      a.p.set(p, 3 * k); a.n.set(m.map(x => Math.round(127 * x)), 3 * k); a.uv.set(uv, 2 * k); a.l[k] = l;
      a.c.set([...c.map(x => Math.round(255 * Math.sqrt(x))), Math.round(255 * ao)], 4 * k); a.x.set([Math.round(255 * e), 0, 255 * own], 4 * k);
    });
    return geometry(n, a, n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i));
  }
}
