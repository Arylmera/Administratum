// The vista in the 3D view (spec 2026-12-19-vista-design.md "3D view", plan 2026-12-19-vista-3d.md): its pure part, no
// GL. hall3d.js makeBackdrop3D draws it. Everything is in art px (the 3D world's unit) and in vista space: centred under
// the hall's middle on the smog sea (centreOf), y = 0 the sea. The far, mid and near layers stand on concentric rings
// round the hall, their horizon row on the sea and nothing under it, so the sea (drawn first) never covers them and the
// spires rise through it; the sea is a disc, low's colour fading to deep. The camera sees the vista from an attenuated
// eye (vistaEye): the same picture as the vista scaled about its centre, so zooming out never leaves the near ring.
import { VISTA } from './sprites.js';
import { T, rgb } from './theme.js';
import { layerImage } from './vista.js';

// The rings: radius in the hall's half diagonals, repeats round the circle (3..5, k x width <= 2048: WebGL2's
// guaranteed texture size). The sea: its radius, its fade from low to deep and its drop under the floor, in half
// diagonals (deep enough that at the first view's pitch the spires rise through it into the frame). INSIDE: how far into the near ring the attenuated eye may go (of its radius).
export const RING = { far: { r: 4, k: 4 }, mid: { r: 2.5, k: 3 }, near: { r: 1.5, k: 3 } };
export const SEA = { r: 6, fade: [1.2, 5.5], drop: 0.6 };
export const INSIDE = 0.8;
const NAMES = ['far', 'mid', 'near'];

const half = (HU, HV) => Math.hypot(HU, HV) / 2;
// The vista's centre in world art px: under the hall's middle, on the sea.
export const centreOf = (HU, HV) => [HU / 2, -SEA.drop * half(HU, HV), HV / 2];

// The rings far to near (the draw order), those the theme's vista has: radius R, repeats k, texel size s (square:
// k widths round the circle), the frame's W, H and horizon row.
export function ringsOf(HU, HV) {
  const Rh = half(HU, HV);
  return NAMES.filter(n => VISTA[n]).map(name => {
    const L = VISTA[name], W = L.rows[0].length, R = RING[name].r * Rh, k = RING[name].k;
    return { name, R, k, s: 2 * Math.PI * R / (k * W), W, H: L.rows.length, horizon: L.horizon };
  });
}

// The sea: y in world art px, its radius and its fade's two radii.
export function seaOf(HU, HV) {
  const Rh = half(HU, HV);
  return { y: -SEA.drop * Rh, R: SEA.r * Rh, fade: SEA.fade.map(f => f * Rh) };
}

// A ring's triangles in vista space, 5 floats a vertex (x, y, z, u, v): segs columns round the circle, u 0..1 once
// round, v the texture's row over its height, from row 0 (horizon texels up) down to the horizon row on the sea.
export function ringMesh(r, segs = 48 * r.k) {
  const out = new Float32Array(segs * 6 * 5), top = r.horizon * r.s, vb = r.horizon / r.H;
  let o = 0;
  const vert = (i, up) => {
    const a = 2 * Math.PI * i / segs;
    out.set([-r.R * Math.sin(a), up ? top : 0, r.R * Math.cos(a), i / segs, up ? 0 : vb], o); o += 5; // -sin: u runs to the right seen from inside
  };
  for (let i = 0; i < segs; i++) { // seen from inside: either winding, culling is off for the vista
    vert(i, true); vert(i, false); vert(i + 1, false);
    vert(i, true); vert(i + 1, false); vert(i + 1, true);
  }
  return out;
}

// The eye the vista is seen from: the camera's, brought back toward the centre P when it is further out than INSIDE x
// the near ring (horizontally), by m. Seeing the vista from there with the camera's orientation is seeing it scaled by
// m about P: the picture keeps its angles, the camera never leaves the near ring, and the vista's own near and far
// planes never clip it.
export function vistaEye(eye, P, rNear) {
  const dh = Math.hypot(eye[0] - P[0], eye[2] - P[2]), m = Math.max(1, dh / (INSIDE * rNear));
  return m === 1 ? { eye, m } : { eye: eye.map((v, k) => P[k] + (v - P[k]) / m), m };
}

// Ring `name`'s texture by day or night: its layer k widths wide from world x 0, as the 2D views draw it (vista.js
// layerImage: haze by layer, each 'w' lit by a hash of its world cell, so the repeats are not clones).
export const ringImage = (name, day) => layerImage(name, day, 0, RING[name].k * VISTA[name].rows[0].length);

// low's mean colour (0..255) by day or night: the sea's near colour; the haze when the vista has no low.
let lowKey = [], lowCache = {};
export function lowColour(day) {
  const key = [T.gen, VISTA.low, T.ink.vistaDay, T.ink.vistaNight];
  if (key.some((v, i) => v !== lowKey[i])) { lowKey = key; lowCache = {}; }
  if (lowCache[day]) return lowCache[day];
  if (!VISTA.low) return (lowCache[day] = rgb((day ? T.ink.vistaDay : T.ink.vistaNight).haze));
  const { data } = layerImage('low', day, 0, VISTA.low.rows[0].length), sum = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 3]) { sum[0] += data[i]; sum[1] += data[i + 1]; sum[2] += data[i + 2]; n++; }
  return (lowCache[day] = n ? sum.map(v => Math.round(v / n)) : rgb((day ? T.ink.vistaDay : T.ink.vistaNight).haze));
}

// The vista's colours at night (0 day .. 1 night, continuous), 0..1 floats: the sky's zenith and horizon, the haze, the
// depths and the sea's low; read from the theme's inks each call.
export function inksAt(night) {
  const D = T.ink.vistaDay, N = T.ink.vistaNight, f = c => c / 255;
  const mix = (a, b) => a.map((v, k) => f(v) + (f(b[k]) - f(v)) * night);
  return { sky0: mix(rgb(D.sky[0]), rgb(N.sky[0])), sky1: mix(rgb(D.sky[1]), rgb(N.sky[1])), haze: mix(rgb(D.haze), rgb(N.haze)),
    deep: mix(rgb(D.deep), rgb(N.deep)), low: mix(lowColour(true), lowColour(false)) };
}
