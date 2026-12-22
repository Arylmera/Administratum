// The hall of the 3D Anime view: the plan is room.js's, the masonry is drawn as a painted background is, tall forms, few and
// large. The Ordo worlds and the tower are gothic, every other world panelled and ribbed. The 3D HD view builds none of it.
import { FIVE, chainOf } from './worlds.js';
import { Boxes } from './boxes.js';
import { rnd } from './figures.js';

export const isGothic = id => chainOf(id).some(w => FIVE.includes(w) || w === 'tower');
const mixC = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
// the light a painter lays up a wall: warm low down, cool high; under the floor, into the blue of the depth
export const grade = y => (y >= 0 ? mixC([1.24, 1.03, 0.8], [0.82, 0.92, 1.17], Math.min(1, y / 130)) : mixC([1.04, 0.98, 0.92], [0.6, 0.68, 0.98], Math.min(1, -y / 380)));
const shadeHex = (h, k) => '#' + [1, 3, 5].map(i => Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('');
// a pointed arch's outline, half as wide as w, from its sill y0 up the right side, over, and down: counter-clockwise.
// t: the same arch grown by t (a moulding's outer edge), from the same centres
function pointed(cx, w, y0, ys, t = 0, N = 6) {
  const r = 2 * w + t, top = Math.acos(w / r), P = [[cx + w + t, y0]];
  for (let k = 0; k <= N; k++) { const a = top * k / N; P.push([cx - w + r * Math.cos(a), ys + r * Math.sin(a)]); }
  for (let k = N - 1; k >= 0; k--) { const a = top * k / N; P.push([cx + w - r * Math.cos(a), ys + r * Math.sin(a)]); }
  P.push([cx - w - t, y0]); return P;
}
// a panel's outline, its upper corners cut
const panel = (cx, w, y0, y1, t = 0, cut = 7) => [[cx + w + t, y0 - t], [cx + w + t, y1 - cut + t * 0.4], [cx + w - cut + t * 0.4, y1 + t], [cx - w + cut - t * 0.4, y1 + t], [cx - w - t, y1 - cut + t * 0.4], [cx - w - t, y0 - t]];
// what [0, L] leaves free of the intervals
const freeOf = (L, blocked) => { const out = []; let a = 0; for (const [b0, b1] of [...blocked].sort((p, q) => p[0] - q[0])) { if (b0 > a) out.push([a, Math.min(b0, L)]); a = Math.max(a, b1); } if (a < L) out.push([a, L]); return out; };
// a blind arch (or a panel) in a free stretch: its moulding stands out, its field a shade deeper
function bay(b, cx, w, y0, y1, gothic, S, ink, far) {
  const o = { layer: S.wall.layer, tile: S.wall.tile ?? 78 };
  if (!gothic) { // a panel, proud of the battens it takes the place of; a world whose boards are its own (vault, darwin) keeps them, framed
    const Q = [S.seams ?? []].flat(), v = Math.max(0.1, ...Q.map(q => q.deep ?? 0.8)) + 0.75, I = panel(cx, w, y0, y1), O = panel(cx, w, y0, y1, 3);
    if (!Array.isArray(S.seams)) b.fan(I, v, { ...o, hex: shadeHex(ink.field, 0.86 + 0.2 * rnd(Math.round(cx))) });
    b.band([...I, I[0]], [...O, O[0]], 0.5, v + 1, { ...o, hex: ink.pale }); return;
  }
  const ys = y1 - Math.sqrt(3) * w, I = pointed(cx, w, y0, ys), O = pointed(cx, w, y0, ys, far ? 3 : 2.6);
  b.fan(I, 0.62, { ...o, hex: shadeHex(ink.field, 0.72 + 0.16 * rnd(Math.round(cx) + 7)), ao: I.map(p => (p[1] > ys ? 0.55 : 0.95)) });
  b.band(I, O, 0.5, 2.3, { ...o, hex: shadeHex(ink.pale, 1.04) });
  b.box(cx - w - 4, cx + w + 4, y0 - 2.6, y0, 0.5, 3.2, { ...o, hex: ink.pale });
  for (const s of [-1, 1]) b.box(cx + s * (w + 1.3) - 2.2, cx + s * (w + 1.3) + 2.2, ys - 2.4, ys + 0.6, 0.5, 3.1, { ...o, hex: ink.pale }); // its capitals
}
// the hall's foundation, seen from outside, in one face's own axes (u along it, v out from it, y down)
function face(b, L, gothic, S, ink) {
  const o = { layer: S.wall.layer, tile: (S.wall.tile ?? 78) * 1.6, foot: 1 }, n = Math.max(2, Math.round(L / (gothic ? 112 : 130))), step = L / n;
  b.box(-4, L + 4, -20, -12, 0, 5, { ...o, hex: ink.pale }); // the cornice under the floor
  b.box(-2, L + 2, -25, -20, 0, 2.6, { ...o, hex: ink.dark });
  for (let k = 0; k <= n; k++) { // buttresses, wider and deeper at every stage down
    const x = k * step, stage = (w, d, y0, y1) => { b.box(x - w, x + w, y0, y1, 0, d, { ...o, hex: ink.stone, faces: 'tsew' }); }, weather = (w, d, d1, y) => b.taper([x - w - 1, x + w + 1, 0, d1], [x - w, x + w, 0, d], y - 14, y + 4, { ...o, hex: ink.pale });
    stage(7, 9, -128, -20); weather(7, 9, 17, -128); stage(9, 17, -290, -142); weather(9, 17, 28, -290); stage(12, 28, -720, -304);
    if (gothic) { b.box(x - 4, x + 4, -46, -34, 9, 11.5, { ...o, hex: ink.pale }); b.taper([x - 5, x + 5, 0, 12], [x - 0.5, x + 0.5, 9, 10], -34, -16, { ...o, hex: ink.pale }); }
  }
  for (let k = 0; k < n; k++) { // between two: a tall arch over a lower, taller one
    const cx = (k + 0.5) * step, w = step * 0.29;
    for (const [y0, y1, t] of [[-124, -40, 4], [-600, -160, 6]]) {
      if (gothic) {
        const ys = y1 - Math.sqrt(3) * w * 0.9, I = pointed(cx, w, y0, ys), O = pointed(cx, w, y0, ys, t);
        b.fan(I, 0.4, { ...o, hex: ink.hollow }); b.band(I, O, 0, 4.5, { ...o, hex: ink.pale });
        b.box(cx - 1.6, cx + 1.6, y0, ys + w * 0.8, 0.4, 2.6, { ...o, hex: ink.stone });
      } else { b.fan(panel(cx, w, y0, y1, 0, 10), 0.4, { ...o, hex: ink.hollow }); b.band(panel(cx, w, y0, y1, 0, 10), panel(cx, w, y0, y1, t, 10), 0, 3.4, { ...o, hex: ink.pale }); }
      b.box(cx - w - t - 2, cx + w + t + 2, y0 - 7, y0 - t + 0.5, 0, 6, { ...o, hex: ink.pale });
    }
    if (!gothic) for (const s of [-1, 1]) b.box(cx + s * w * 0.4 - 1.2, cx + s * w * 0.4 + 1.2, -124, -46, 0.4, 2.2, { ...o, hex: ink.stone });
  }
}
// the vertices added since `from`, turned and moved into the hall
function turnInto(b, from, rot, ou, ov) {
  const c = Math.cos(rot), s = Math.sin(rot);
  for (let i = from; i < b.v.length; i++) { const k = b.v[i], [x, y, z] = k[0], [nx, ny, nz] = k[1]; k[0] = [x * c + z * s + ou, y, z * c - x * s + ov]; k[1] = [nx * c + nz * s, ny, nz * c - nx * s]; }
}

const inksOf = S => ({ stone: S.stone, pale: S.pale, dark: S.dark, field: S.wall.hex ?? S.stone, hollow: shadeHex(S.dark, 0.55) });
// One outer wall: a tall plinth, shafts where nothing hangs, blind arches between them, a stringcourse, a stepped cornice.
// at: the hall as room.js has it: { U, V, H, THICK, TURN, toHall, meets, feet, put, taken: what stands along each wall, tall: what stands high }
export function drawnWall(S, gothic, at, w, L, holes) {
  const { U, V, H, THICK, TURN, toHall, meets, feet, put, taken, tall } = at, { stone: STONE, pale: PALE, dark: DARK, iron: IRON, brass: BRASS } = S, WALLS = { hex: STONE, ...S.wall }, TRIM = S.trim, stoneInk = inksOf(S);
  const [rot, ou, ov] = TURN[w](U, V), b = new Boxes(), solid = [], wl = { layer: S.wall.layer, tile: S.wall.tile ?? 78 };
  b.grade = grade;
  let a = 0; for (const [h0, h1, hz] of holes) { solid.push([a, h0]); b.box(h0, h1, hz, H, -THICK, 0.5, WALLS); a = h1; } solid.push([a, L]);
  for (const [x0, x1] of solid) {
    b.box(x0 - (x0 ? 0 : THICK), x1 + (x1 === L ? THICK : 0), 0, H, -THICK, 0.5, { ...WALLS, foot: 0.55 });
    b.box(x0, x1, 0, 9.5, 0.5, 3.4, { ...wl, hex: DARK, foot: 0.5 }); b.taper([x0, x1, 0.5, 3.4], [x0, x1, 0.5, 1.2], 9.5, 12.4, { ...wl, hex: PALE });
    if (S.dado) { const D = S.dado; b.box(x0, x1, 12.4, D.h, 0.5, 1.2, { hex: DARK, ...D, foot: 1 }); b.box(x0, x1, D.h, D.h + 2.2, 0.5, 2.6, { hex: D.cap ?? PALE, layer: 'smooth' }); }
    for (const Q of [S.seams ?? []].flat()) { const w = (Q.wide ?? 1) / 2, d = 0.5 + (Q.deep ?? 0.8), o = { hex: Q.hex ?? DARK, layer: Q.layer ?? 'metal', tile: 40, glow: Q.glow ?? 0 }; for (let x = Math.ceil((x0 + 2) / Q.u) * Q.u; Q.u && x < x1 - 2; x += Q.u) b.box(x - w, x + w, 12.4, H - 5, 0.5, d, o); for (const y of Q.at ?? []) b.box(x0, x1, y - w, y + w, 0.5, d + 0.05, o); }
  }
  const clear = (x0, x1) => !holes.some(([h0, h1]) => x0 < h1 + 14 && h0 - 14 < x1);
  // the shafts, as many as the free stretches take
  const shafts = [], T = [...taken[w], ...holes.map(([h0, h1]) => [h0 - 18, h1 + 18])].sort((p, q) => p[0] - q[0]); let from = 2;
  for (const [t0, t1] of [...T, [L - 2, L]]) {
    const n = Math.floor((t0 - from) / 96) + (t0 - from >= 20 ? 1 : 0), gap = (t0 - from) / Math.max(1, n);
    for (let k = 0; k < n; k++) {
      const u = from + gap * (k + 0.5) - 7, A = toHall(w, U, V, u, 0), B = toHall(w, U, V, u + 14, 8), foot = { u0: Math.min(A[0], B[0]), u1: Math.max(A[0], B[0]), v0: Math.min(A[1], B[1]), v1: Math.max(A[1], B[1]) };
      if (S.pilasters && !feet.some(f => meets(f, foot))) { put.push({ name: 'PILASTER', u: A[0], y: 0, v: A[1], rot, sy: 1, wall: w }); shafts.push(u); }
    }
    from = Math.max(from, t1);
  }
  // blind arches: whole ones where nothing stands, a small upper pair over what stands low
  const around = [...shafts.map(u => [u - 1, u + 15]), ...holes.map(([h0, h1]) => [h0 - 16, h1 + 16])], top = S.seams ? 88 : 104, sill = S.dado ? S.dado.h + 6 : 17;
  const bays = (span, y0, y1, most) => {
    const [x0, x1] = span, room = x1 - x0 - 8; if (room < (gothic ? 17 : 24)) return;
    const big = gothic ? most : most * 1.6, n = Math.max(1, Math.round(room / (big + 12))), pitch = room / n, wd = Math.min(big / 2, pitch / 2 - 5); if (wd < 6) return;
    for (let k = 0; k < n; k++) { const cx = x0 + 4 + pitch * (k + 0.5), lift = gothic ? Math.min(0, 2 * wd - 26) : 0; bay(b, cx, wd, y0, y1 + lift * 0.6 - 3 * rnd(Math.round(cx)), gothic, S, stoneInk); }
  };
  const whole = freeOf(L, [...around, ...taken[w]]);
  for (const span of whole) bays(span, sill, top, 34);
  for (const span of freeOf(L, [...around, ...tall[w].map(([p, q]) => [p - 2, q + 2])])) for (const [x0, x1] of freeOf(L, [...around, ...whole, [0, span[0]], [span[1], L]])) bays([x0, x1], 70, top, 24);
  // the stringcourse (a world of pipes keeps its pipes), then the cornice stepping out, on its corbels
  if (gothic) for (const [x0, x1] of solid) { b.box(x0, x1, 108, 111.2, 0.5, 3, { ...wl, hex: PALE }); b.taper([x0, x1, 0.5, 1], [x0, x1, 0.5, 3], 105.6, 108, { ...wl, hex: DARK }); }
  else if (S.pipes) for (let x = 6; x < L - 6; x += 40) { const x1 = Math.min(L - 6, x + 40); if (!clear(x, x1)) continue; b.rod([x, 113, 3], [x1, 113, 3], S.tube?.r ?? 2.4, { hex: S.tube?.hex ?? BRASS, glow: S.tube?.glow ?? 0 }); b.rod([x, 107.4, 2.4], [x1, 107.4, 2.4], 1.1, { hex: IRON }); b.box(x + 17, x + 22, 105.6, 116.4, 0.5, 6, { hex: IRON, layer: 'metal', tile: 26 }); }
  else if (S.tube) b.rod([4, 113, 3], [L - 4, 113, 3], S.tube.r ?? 2.4, { hex: S.tube.hex ?? BRASS, glow: S.tube.glow ?? 0 });
  const trim = { tile: 60, ...TRIM }, dark = { ...trim, hex: TRIM.hex ? shadeHex(TRIM.hex, 0.7) : DARK }, pale = { hex: PALE, ...trim };
  b.box(0, L, H - 5, H - 1.6, 0.5, 2, dark);
  if (gothic) for (let x = 7; x < L - 4; x += 15) b.taper([x - 1.6, x + 1.6, 0.5, 1.4], [x - 2.2, x + 2.2, 0.5, 4], H - 10, H - 5, dark);
  b.box(-THICK, L + THICK, H - 1.6, H + 1.6, -THICK - 0.5, 4.4, pale);
  b.box(-THICK, L + THICK, H + 1.6, H + 4.4, -THICK - 0.5, 2.6, { hex: STONE, ...trim });
  b.taper([-THICK, L + THICK, -THICK - 1, 3.4], [-THICK + 1, L + THICK - 1, -THICK + 2.5, -1], H + 4.4, H + 8.6, pale); // the coping, weathered both ways
  // over each shaft a slender pinnacle (a panelled world: a stepped fin), taller ones at the wall's ends
  const spire = (x, s) => {
    const y = H + 4.4, w = 3.6 * s, v0 = -THICK / 2 - w, v1 = -THICK / 2 + w;
    if (!gothic) { b.box(x - w * 1.3, x + w * 1.3, y, y + 7 * s, v0, v1, pale); b.box(x - w * 0.7, x + w * 0.7, y + 7 * s, y + 11 * s, v0 + 1, v1 - 1, dark); return; }
    b.box(x - w, x + w, y, y + 10 * s, v0, v1, { hex: STONE, ...trim }); b.box(x - w - 1, x + w + 1, y + 10 * s, y + 12 * s, v0 - 1, v1 + 1, pale);
    b.taper([x - w, x + w, v0, v1], [x - 0.3, x + 0.3, -THICK / 2 - 0.3, -THICK / 2 + 0.3], y + 12 * s, y + 29 * s, pale);
  };
  for (const u of shafts) if (clear(u, u + 14)) spire(u + 7, 1);
  if (w === 'north' || w === 'south') for (const x of [-THICK / 2, L + THICK / 2]) spire(x, 1.55);
  // turned into the hall
  turnInto(b, 0, rot, ou, ov);
  return b;
}
// what the hall stands on, seen from outside
export function drawnMass(b, S, gothic, { U, V, THICK }) {
  const PALE = S.pale, DARK = S.dark, stoneInk = inksOf(S);
  b.box(-THICK, U + THICK, -720, -12, -THICK, V + THICK, { hex: DARK, foot: 1, layer: S.wall.layer, faces: 'nsew' });
  for (const [L, rot, ou, ov] of [[U + 2 * THICK, 0, -THICK, V + THICK], [U + 2 * THICK, Math.PI, U + THICK, -THICK], [V + 2 * THICK, Math.PI / 2, U + THICK, V + THICK], [V + 2 * THICK, -Math.PI / 2, -THICK, -THICK]]) { const from = b.v.length; face(b, L, gothic, S, stoneInk); turnInto(b, from, rot, ou, ov); }
}
// worn paths on the painted floor: from the gate up the hall, and across it: stone polished pale by feet
export function wornPaths(g, U, V, gate) {
  const x = gate + 32, wear = (a, b, c, d, w) => { for (const [k, o] of [[1, 0.07], [0.66, 0.08], [0.36, 0.09]]) { g.strokeStyle = `rgba(255,232,196,${o})`; g.lineWidth = w * k; g.lineCap = 'round'; g.beginPath(); g.moveTo(a, b); g.bezierCurveTo(a + (c - a) * 0.3 + 26, b + (d - b) * 0.3 + 14, a + (c - a) * 0.7 - 30, b + (d - b) * 0.7 - 12, c, d); g.stroke(); } };
    wear(x, V, x + 14, 40, 54); wear(36, V * 0.6, U - 50, V * 0.5, 40); g.lineCap = 'butt';
}
