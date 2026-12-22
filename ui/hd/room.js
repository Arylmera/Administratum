// The HD view's room: the same plan as the 3D view's (hall3d.js roomOf, edgeOf, wallsOf), built in fine masonry with the
// models standing where the plan puts their pieces. Nothing here decides a place.
import { roomOf, edgeOf, wallsOf, wallFace, roomNameAt } from '../hall3d.js';
import { WALL, zonesOf, wingZones } from '../layout.js';
import { gateOf } from '../isohall.js';
import { windowsOf } from '../air3d.js';
import { T, hexA } from '../theme.js';
import { settings } from '../settings.js';
import { Boxes } from './boxes.js';
import { HALL } from './look.js';
import { rnd } from './figures.js';
import { isGothic, grade, drawnWall, drawnMass, wornPaths } from './drawnhall.js';

const H = 2 * WALL, THICK = 9;
const inks = S => ({ STONE: S.stone, PALE: S.pale, DARK: S.dark, IRON: S.iron, BRASS: S.brass }); // look.js hall
// a wall's own axes to the hall's: how far it is turned, where its left end stands (hall3d.js turnsOf)
export const TURN = { north: () => [0, 0, 0], west: (U, V) => [Math.PI / 2, 0, V], east: (U, V) => [-Math.PI / 2, U, 0], south: (U, V) => [Math.PI, U, V] };
const toHall = (wall, U, V, u, v) => ({ north: [u, v], west: [v, V - u], east: [U - v, u], south: [U - u, V - v] })[wall];
const SILL = 16, SQUASH = 0.92; // a window's frame (WINDOW, 97 high) over the floor, under the pipes
const meets = (a, b) => a.u0 < b.u1 && b.u0 < a.u1 && a.v0 < b.v1 && b.v0 < a.v1;

// where the master sits: on his throne's middle (it is 36 wide from u 2), its seat 10 before its back in every world. His
// model's origin is there (docs/hd-worlds.md), so its author measures from the seat and nothing else.
export const masterAt = put => { const t = put.find(p => p.name === 'THRONE'); return t ? { u: t.u + 20, v: t.v + 10 } : null; };

// -> { U, V, face, feet, fires, always: Boxes, wall: { north.. : Boxes }, low: { south, east }, put: [{ name, u, y, v, rot, sy, wall }],
//      floors, glass: [{ wall, u, y, v, rot }], gate }. drawn: the 3D Anime view's masonry (drawnhall.js), on the same plan
export function buildRoom(hall, S = HALL, drawn = false) {
  const { STONE, PALE, DARK, IRON, BRASS } = inks(S), WALLS = { hex: STONE, ...S.wall }, TRIM = S.trim;
  const R = roomOf(hall), E = edgeOf(hall), G = gateOf(hall), W = wallsOf(hall, R, E), { U, V } = W, put = [], glass = [];
  const wall = { north: new Boxes(), west: new Boxes(), south: new Boxes(), east: new Boxes() }, low = { south: new Boxes(), east: new Boxes() }, always = new Boxes();
  const [d0, d1, dz] = E.door, taken = { north: [], west: [], south: [], east: [] }, tall = { north: [], west: [], south: [], east: [] }, gothic = drawn && isGothic(T.id);
  if (drawn) always.grade = grade;
  // a piece in its wall's axes, d along it
  const piece = (w, p, d = 0, laid = false) => {
    const [rot, ou, ov] = TURN[w](U, V), window = p.name === 'window', u = (window ? p.foot.u0 : p.u0) + d, v = window ? 0 : p.v0 ?? 0, [hu, hv] = toHall(w, U, V, u, v);
    if (v <= 12 && (p.z0 ?? 0) < H) { const span = [u, u + p.foot.u1 - p.foot.u0]; taken[w].push(span); if (window || /HANGING|HONOURS|COGITATOR|BANNER|LIFT|CLOCK/i.test(p.name)) tall[w].push(window ? [u, u + 36] : span); }
    const q = { name: window ? 'WINDOW' : p.name, u: hu, y: window ? SILL : p.z0, v: hv, rot, sy: window ? SQUASH : 1, wall: v <= 5 && (window || laid || p.z0 > 2) ? w : null }; // what stands on the floor stays when the north wall is cut away
    put.push(q); if (window) glass.push(q);
  };
  for (const p of R.placed) piece('north', p); // the floor's own pieces stand in the hall's axes, the north wall's
  for (const { wall: w, d, p } of W.laid) piece(w, p, d, true);

  // the outer walls: blocks, a plinth, a cornice, the pipe run, a shaft where nothing hangs
  const course = (w, L, holes) => {
    if (drawn) { wall[w] = drawnWall(S, gothic, { U, V, H, THICK, TURN, toHall, meets, feet: W.feet, put, taken, tall }, w, L, holes); return; }
    const [rot, ou, ov] = TURN[w](U, V), b = new Boxes(), solid = [];
    let a = 0; for (const [h0, h1, hz] of holes) { solid.push([a, h0]); b.box(h0, h1, hz, H, -THICK, 0.5, WALLS); a = h1; } solid.push([a, L]);
    for (const [x0, x1] of solid) {
      b.box(x0 - (x0 ? 0 : THICK), x1 + (x1 === L ? THICK : 0), 0, H, -THICK, 0.5, { ...WALLS, foot: 0.55 });
      b.box(x0, x1, 0, 7, 0.5, 3, { hex: DARK, foot: 0.5 }); b.box(x0, x1, 7, 8.4, 0.5, 2, { hex: PALE });
      if (S.dado) { const D = S.dado; b.box(x0, x1, 8.4, D.h, 0.5, 1.2, { hex: DARK, ...D, foot: 1 }); b.box(x0, x1, D.h, D.h + 2.2, 0.5, 2.6, { hex: D.cap ?? PALE, layer: 'smooth' }); }
      for (const Q of [S.seams ?? []].flat()) { const w = (Q.wide ?? 1) / 2, d = 0.5 + (Q.deep ?? 0.8), o = { hex: Q.hex ?? DARK, layer: Q.layer ?? 'metal', tile: 40, glow: Q.glow ?? 0 }; for (let x = Math.ceil((x0 + 2) / Q.u) * Q.u; Q.u && x < x1 - 2; x += Q.u) b.box(x - w, x + w, 8.4, H - 5, 0.5, d, o); for (const y of Q.at ?? []) b.box(x0, x1, y - w, y + w, 0.5, d + 0.05, o); }
    }
    b.box(-THICK, L + THICK, H, H + 5, -THICK - 1, 3.4, { tile: 60, hex: PALE, ...TRIM }); b.box(0, L, H - 5, H, 0.5, 2.2, { tile: 60, hex: DARK, ...TRIM, ...(TRIM.hex && { hex: DARK }) });
    const clear = (x0, x1) => !holes.some(([h0, h1]) => x0 < h1 + 14 && h0 - 14 < x1);
    if (S.pipes) for (let x = 6; x < L - 6; x += 40) { const x1 = Math.min(L - 6, x + 40); if (!clear(x, x1)) continue; b.rod([x, 113, 3], [x1, 113, 3], S.tube?.r ?? 2.4, { hex: S.tube?.hex ?? BRASS, glow: S.tube?.glow ?? 0 }); b.rod([x, 107.4, 2.4], [x1, 107.4, 2.4], 1.1, { hex: IRON }); b.box(x + 17, x + 22, 105.6, 116.4, 0.5, 6, { hex: IRON, layer: 'metal', tile: 26 }); }
    const T = [...taken[w], ...holes.map(([h0, h1]) => [h0 - 18, h1 + 18])].sort((p, q) => p[0] - q[0]); let from = 2;
    for (const [t0, t1] of [...T, [L - 2, L]]) {
      const n = Math.floor((t0 - from) / 96) + (t0 - from >= 20 ? 1 : 0), gap = (t0 - from) / Math.max(1, n);
      for (let k = 0; k < n; k++) {
        const u = from + gap * (k + 0.5) - 7, A = toHall(w, U, V, u, 0), B = toHall(w, U, V, u + 14, 8), foot = { u0: Math.min(A[0], B[0]), u1: Math.max(A[0], B[0]), v0: Math.min(A[1], B[1]), v1: Math.max(A[1], B[1]) };
        if (S.pilasters && !W.feet.some(f => meets(f, foot))) put.push({ name: 'PILASTER', u: A[0], y: 0, v: A[1], rot, sy: 1, wall: w });
      }
      from = Math.max(from, t1);
    }
    // turned into the hall
    const c = Math.cos(rot), s = Math.sin(rot);
    for (const k of b.v) { const [x, y, z] = k[0], [nx, ny, nz] = k[1]; k[0] = [x * c + z * s + ou, y, z * c - x * s + ov]; k[1] = [nx * c + nz * s, ny, nz * c - nx * s]; }
    wall[w] = b;
  };
  course('north', U, []); course('west', V, []); course('east', V, []); course('south', U, [[U - d1 - 1, U - d0, dz]]);
  // a wall cut away: its foot, open at the gate, and posts at the corners
  const kerb = (b, u0, u1, v0, v1) => { b.box(u0, u1, 0, 6, v0, v1, WALLS); b.box(u0 - 0.6, u1 + 0.6, 6, 7.6, v0 - 0.6, v1 + 0.6, { hex: PALE, ...TRIM }); };
  kerb(low.south, 0, E.gate[0], V, V + THICK); kerb(low.south, E.gate[1] + 1, U, V, V + THICK); kerb(low.east, U, U + THICK, 0, V);
  for (const [b, u, v] of [[low.south, -THICK, V], [low.south, U, V], [low.east, U, -THICK]]) { b.box(u, u + THICK, 0, 13, v, v + THICK, { hex: PALE }); b.box(u - 1, u + THICK + 1, 13, 15, v - 1, v + THICK + 1, { hex: STONE, ...TRIM, ...(TRIM.hex && { hex: STONE }) }); }

  // the floor's ground: the hall is a platform on a buttressed mass over the city
  always.box(-THICK - 3, U + THICK + 3, -12, -0.3, -THICK - 3, V + THICK + 3, { hex: PALE, layer: S.wall.layer, foot: 1, faces: 'nsewt' });
  if (S.mass && drawn) drawnMass(always, S, gothic, { U, V, THICK });
  if (S.mass && !drawn) always.box(-THICK, U + THICK, -420, -12, -THICK, V + THICK, { hex: DARK, foot: 1, layer: S.wall.layer, faces: 'nsew' });
  if (S.mass && !drawn) for (let u = 40; u < U; u += 120) for (const [v0, v1] of [[V + THICK, V + THICK + 10], [-THICK - 10, -THICK]]) always.box(u, u + 22, -420, -12, v0, v1, { ...WALLS, foot: 1 });
  if (S.mass && !drawn) for (let v = 40; v < V; v += 120) for (const [u0, u1] of [[U + THICK, U + THICK + 10], [-THICK - 10, -THICK]]) always.box(u0, u1, -420, -12, v, v + 22, { ...WALLS, foot: 1 });
  // the low inner walls and jambs the plan sets on the floor
  for (const s of R.plan.surfaces) {
    if (s.kind !== 'slab' && s.name !== 'jamb') continue;
    if (s.u1 >= U - 1 && s.u0 >= U - 20 && s.v1 - s.v0 > V - 10) continue; // the east wall's own cut foot
    const rail = s.name === 'sanctum rail', jamb = s.name === 'jamb', h = s.z1 - (jamb ? 0 : 1.4);
    if (rail) { always.box(s.u0, s.u1, 0, 2, s.v0, s.v1, { hex: DARK }); always.rod([(s.u0 + s.u1) / 2, 9, s.v0], [(s.u0 + s.u1) / 2, 9, s.v1], 0.8, { hex: BRASS }); for (let v = s.v0 + 1; v <= s.v1; v += 9) always.rod([(s.u0 + s.u1) / 2, 0, v], [(s.u0 + s.u1) / 2, 10.6, v], 0.6, { hex: BRASS, n: 6 }); continue; }
    always.box(s.u0, s.u1, 0, h, s.v0, s.v1, jamb ? { ...WALLS, hex: PALE } : WALLS); if (!jamb) always.box(s.u0 - 0.7, s.u1 + 0.7, h, s.z1, s.v0 - 0.7, s.v1 + 0.7, Math.min(s.u1 - s.u0, s.v1 - s.v0) > 60 ? { ...S.floor, hex: PALE } : { hex: PALE, ...TRIM }); // a mass that fills a corner is paved
  }
  // the gate, its front turned into the hall, its leaves shut
  const g0 = G.u0 ?? E.gate[0], mid = (d0 + d1 + 1) / 2;
  put.push({ name: 'GATE', u: mid + 32, y: 0, v: V + 1, rot: Math.PI, sy: 1, wall: null });
  put.push({ name: 'LEAF', u: mid + 16, y: 0, v: V - 6, rot: Math.PI, sy: 1, wall: null }, { name: 'LEAF', u: mid - 16, y: 0, v: V - 6, rot: Math.PI, sy: 1, wall: null, flip: true });
  return { U, V, drawn, face: wallFace(R), feet: W.feet, fires: R.b.fires, always, wall, low, put, floors: R.plan.surfaces.filter(s => s.kind === 'floor' || s.kind === 'strip'), glass, gate: g0, windows: windowsOf(W.panes, U, V) };
}

// The rooms' low rails (hall3d.js fencesOf's plan: the same zones, gaps and gates): ironwork on a kerb, its top rail in
// the room's colour. -> Boxes
export function railsOf(view, S = HALL) {
  const { STONE, IRON, BRASS } = inks(S);
  const b = new Boxes(), hall = view.hall, fx = x => 2 * x, fy = y => 2 * (y - WALL), HZ = 26;
  for (const Z of zonesOf(view.blocks ?? [], hall).filter(Z => !Z.open || settings.roomWalls)) {
    const hex = Z.color ?? BRASS, run = (axis, at, a0, a1) => {
      if (a1 - a0 < 2) return;
      const P = (a, y) => (axis === 'u' ? [a, y, at] : [at, y, a]), bx = (x0, x1, y0, y1, w, o) => (axis === 'u' ? b.box(x0, x1, y0, y1, at - w, at + w, o) : b.box(at - w, at + w, y0, y1, x0, x1, o));
      bx(a0, a1, 0, 4, 1.8, { hex: STONE, ...S.wall }); if (S.rail === 'panel') bx(a0, a1, 4, HZ - 3, 0.7, { hex: S.dark, layer: 'smooth', tile: 60 }); b.rod(P(a0, HZ), P(a1, HZ), 1, { hex, own: Z.color ? 1 : 0 }); b.rod(P(a0, 8), P(a1, 8), 0.5, { hex: IRON, n: 6 });
      const n = Math.max(1, Math.round((a1 - a0) / 7)); for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n, post = k % 6 === 0 || k === n; if (post) bx(a - 1.3, a + 1.3, 0, HZ + 3, 1.3, { hex: IRON, layer: 'metal' }); else if (S.rail !== 'panel') b.rod(P(a, 4), P(a, HZ), 0.4, { hex: IRON, n: 5 }); }
    };
    const x1 = Z.x + Z.w, y1 = Z.y + Z.h;
    if (Z.open) {
      const D = 12, mx = Z.x + Z.w / 2, my = Z.y + Z.h / 2;
      for (const y of [Z.y, y1]) { run('u', fy(y), fx(Z.x), fx(mx - D / 2)); run('u', fy(y), fx(mx + D / 2), fx(x1)); }
      for (const x of [Z.x, x1]) { run('v', fx(x), fy(Z.y), fy(my - D / 2)); run('v', fx(x), fy(my + D / 2), fy(y1)); }
      continue;
    }
    run('u', fy(Z.y), fx(Z.x), fx(x1)); run('u', fy(y1), fx(Z.x), fx(x1)); run('v', fx(Z.x), fy(Z.y), fy(y1));
    let y = Z.y; for (const q of Z.gates) { run('v', fx(x1), fy(y), fy(q.y - 4)); y = q.y + 4; } run('v', fx(x1), fy(y), fy(y1));
  }
  return b;
}
// the links between a session and those it summoned (scene.js linkRuns): a cable on the floor -> Boxes
export function cablesOf(runs, S = HALL) {
  const { BRASS, IRON } = inks(S), own = IRON !== HALL.iron; // a world with ironwork of its own: its cable is of it
  const b = new Boxes(), P = ([x, y]) => [2 * x, 0.9, 2 * (y - WALL)];
  for (const L of runs) for (const [a, c] of L.segs) { b.rod(P(a), P(c), 1.1, own ? { hex: IRON, layer: 'metal' } : { hex: '#1d1a18', layer: 'leather' }); const A = P(a), C = P(c), m = Math.hypot(C[0] - A[0], C[2] - A[2]) < 24 ? A : A.map((x, i) => (x + C[i]) / 2); /* a clip in the middle, a short end's over its bend */ b.box(m[0] - 1.4, m[0] + 1.4, 0, 2.2, m[2] - 1.4, m[2] + 1.4, { hex: BRASS, layer: 'metal' }); }
  return b;
}

// What is painted on the flags: the Sanctum's carpet, the rooms' tints, the rugs, the glowing channels, the names, and the
// shade gathered under what stands there. -> [the paint, what glows], two canvases of the floor
const FONTS = { serif: 'Georgia, "Times New Roman", serif', sans: '"Segoe UI", "Helvetica Neue", Arial, sans-serif', mono: 'Consolas, Menlo, "DejaVu Sans Mono", monospace' };
// a name's ink on its plate: its own colour, brought toward white (black on a light plate) until it reads (contrast NAME_READS)
export const NAME_READS = 5;
const rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), lightOf = c => { const [r, g, b] = c.map(x => (x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrastOf = (a, b) => { const [x, y] = [a, b].map(h => lightOf(rgbOf(h)) + 0.05); return Math.max(x, y) / Math.min(x, y); };
export function legible(ink, plate) {
  if (![ink, plate].every(h => /^#[0-9a-f]{6}$/i.test(h))) return ink;
  const c = rgbOf(ink), to = lightOf(rgbOf(plate)) > 0.18 ? 0 : 255; let out = ink;
  for (let k = 1; k <= 20 && contrastOf(out, plate) < NAME_READS; k++) out = '#' + c.map(x => Math.round(x + (to - x) * k / 20).toString(16).padStart(2, '0')).join('');
  return out;
}
const PAINT_PX = 12e6; // the painted floor's pixels at most: up to 4 for each art px, so a line and a name stay sharp from close by
// a department's or a room's colour as laid on the floor: a loud one (a neon) quieter, half way to its grey at most
export const dyed = hex => { if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex; const c = rgbOf(hex), most = Math.max(...c), loud = (most - Math.min(...c)) / 255, k = Math.min(0.5, Math.max(0, 1.4 * (loud - 0.5))), grey = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; return '#' + c.map(x => Math.round(x + (grey - x) * k).toString(16).padStart(2, '0')).join(''); };
export function paintFloor(room, view, stands, lords, ink, S = HALL) { // ink: look.js paint; S: its hall
  const FONT = FONTS[S.font];
  const { U, V } = room, sharp = most => { let k = 4; while (k > 1 && U * V * k * k > most) k--; return k; }, K = sharp(PAINT_PX), hall = view.hall, blocks = view.blocks ?? [];
  const mk = K => { const c = Object.assign(document.createElement('canvas'), { width: U * K, height: V * K }), g = c.getContext('2d'); g.setTransform(K, 0, 0, K, 0, 0); return [c, g]; };
  const [paint, g] = mk(K), [glow, e] = mk(Math.min(2, K)), // what glows is soft: fewer pixels do
    fy = y => 2 * (y - WALL);
  e.fillStyle = '#000'; e.fillRect(0, 0, U, V);
  const frame = (x, y, w, h, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.strokeRect(x, y, w, h); };
  if (S.pattern) { // laid over the whole floor: a lit grid, a checker, tiles, planks
    const P = S.pattern, z = P.size ?? 24, line = P.wide ?? 0.8, k = P.alpha ?? 0.6; g.globalAlpha = k; g.fillStyle = P.hex ?? '#444a52';
    if (P.kind === 'checker') { // four squares, repeated
      const c = document.createElement('canvas'), q = 16, x = c.getContext('2d'); c.width = c.height = 2 * q; x.fillStyle = P.to ?? '#c8c4b8'; x.fillRect(0, 0, 2 * q, 2 * q); x.fillStyle = P.hex ?? '#444a52'; x.fillRect(q, 0, q, q); x.fillRect(0, q, q, q);
      const f = g.createPattern(c, 'repeat'); f.setTransform(new DOMMatrix().scale(z / q)); g.fillStyle = f; g.fillRect(0, 0, U, V); } else {
      if (P.to) { g.fillStyle = P.to; g.fillRect(0, 0, U, V); g.fillStyle = P.hex ?? '#444a52'; }
      for (const [q, a] of [[g, k], ...(P.glow ? [[e, P.glow]] : [])]) { q.globalAlpha = a; q.fillStyle = P.hex ?? '#444a52'; for (let v = z; v < V; v += z) q.fillRect(0, v - line / 2, U, line); if (P.kind === 'planks') for (let v = 0, j = 0; v < V; v += z, j++) for (let u = 90 * rnd(j); u < U; u += 90) q.fillRect(u, v, line, z); else for (let u = z; u < U; u += z) q.fillRect(u - line / 2, 0, line, V); } }
    g.globalAlpha = e.globalAlpha = 1;
  }
  if (room.drawn) wornPaths(g, U, V, room.gate);
  for (const s of room.floors) {
    const w = s.u1 - s.u0, h = s.v1 - s.v0;
    if (/sanctum/.test(s.name + s.tex)) {
      if (s.kind === 'floor') { g.fillStyle = ink.wash; g.fillRect(s.u0, s.v0, w, h); if (w < 60) continue; }
      const m = s.kind === 'floor' ? 34 : 8, x = s.u0 + m, y = s.v0 + (s.kind === 'floor' ? 18 : 0), cw = w - 2 * m, ch = h - (s.kind === 'floor' ? 26 : 4);
      g.fillStyle = ink.carpet; g.fillRect(x, y, cw, ch); g.fillStyle = ink.deep; g.fillRect(x + 14, y + 14, cw - 28, ch - 28);
      frame(x + 3, y + 3, cw - 6, ch - 6, ink.trim, 1.6); frame(x + 7, y + 7, cw - 14, ch - 14, ink.trim2, 0.8); frame(x + 13, y + 13, cw - 26, ch - 26, ink.trim, 1);
      g.strokeStyle = ink.mark; g.lineWidth = 0.9;
      if (S.motif === 'grid') { g.beginPath(); for (let a = x + 26; a < x + cw - 20; a += 12) { g.moveTo(a, y + 16); g.lineTo(a, y + ch - 16); } for (let a = y + 28; a < y + ch - 20; a += 12) { g.moveTo(x + 16, a); g.lineTo(x + cw - 16, a); } g.stroke(); }
      if (S.motif === 'star') for (let j = 0; j * 26 + 30 < ch - 14; j++) for (let i = 0; i * 26 + 30 < cw - 14; i++) { const cx = x + 30 + i * 26 + (j % 2) * 9, cy = y + 30 + j * 26, d = 4; g.fillStyle = ink.mark; g.beginPath(); for (let n = 0; n < 8; n++) { const q = n % 2 ? d * 0.32 : d; g.lineTo(cx + q * Math.sin(n * Math.PI / 4), cy - q * Math.cos(n * Math.PI / 4)); } g.closePath(); g.fill(); }
      if (S.motif === 'diamond') for (let k = 0; k * 34 + 30 < ch - 20; k++) for (const du of cw > 120 ? [-cw / 4, 0, cw / 4] : [0]) { const cx = x + cw / 2 + du, cy = y + 32 + k * 34; g.beginPath(); g.moveTo(cx, cy - 13); g.lineTo(cx + 11, cy); g.lineTo(cx, cy + 13); g.lineTo(cx - 11, cy); g.closePath(); g.stroke(); g.beginPath(); g.arc(cx, cy, 4, 0, 7); g.stroke(); }
    } else if (s.name === 'channel') {
      const long = w > h, c = long ? (s.v0 + s.v1) / 2 : (s.u0 + s.u1) / 2, t = long ? 5 : 3.4;
      const bar = (q, d, ink) => { q.fillStyle = ink; long ? q.fillRect(s.u0, c - d, w, 2 * d) : q.fillRect(c - d, s.v0, 2 * d, h); };
      bar(g, t + 1.6, S.channel[0]); bar(g, t, S.channel[1]); bar(e, 1.1, `rgb(${ink.flow})`); bar(e, 0.45, `rgb(${ink.core})`);
      g.fillStyle = S.channel[2]; for (let a = 6; a < (long ? w : h); a += 12) long ? g.fillRect(s.u0 + a, c - t, 1.6, 2 * t) : g.fillRect(c - t, s.v0 + a, 2 * t, 1.6);
    }
  }
  for (const Z of wingZones(hall, blocks).concat(zonesOf(blocks, hall))) {
    const c = Z.color ?? '#8a8f98', x = 2 * Z.x, y = fy(Z.y), w = 2 * Z.w, h = 2 * Z.h; g.globalAlpha = Z.empty ? 0.45 : 1;
    g.fillStyle = hexA(dyed(c), 0.2); g.fillRect(x, y, w, h); frame(x + 1.6, y + 1.6, w - 3.2, h - 3.2, hexA(c, 0.7), 1.2); // one line at its edge: the rugs inside have their own g.globalAlpha = 1;
  }
  for (const b of blocks) {
    if (b.empty || b.cell) continue;
    const top = b.rug ?? (b.zone ? 11 : b.room && hall.wx ? 8 : 0), x = 2 * b.x + 2, y = fy(b.y + top) + 2, w = 2 * b.w - 4, h = 2 * (b.h - top) - 4; if (w < 20 || h < 20) continue;
    g.fillStyle = ink.room; g.fillRect(x, y, w, h); g.fillStyle = hexA(dyed(b.color), 0.26); g.fillRect(x, y, w, h);
    frame(x + 3, y + 3, w - 6, h - 6, hexA(b.color, 0.85), 1.8); frame(x + 7, y + 7, w - 14, h - 14, hexA(b.color, 0.4), 0.8);
    if (!S.fringe) continue; g.strokeStyle = 'rgba(190,170,130,.55)'; g.lineWidth = 0.7; g.beginPath(); for (let u = x + 1; u < x + w; u += 2.4) { g.moveTo(u, y); g.lineTo(u, y - 2.6); g.moveTo(u, y + h); g.lineTo(u, y + h + 2.6); } g.stroke(); // its fringe
  }
  for (const d of view.desks ?? []) if (S.ring !== 'none' && lords.has(d.id)) { // a Suzerain's place: a brass cog set in the floor
    const cx = 2 * d.x + (d.compact ? 22 : 32), cy = fy(d.y) + 26, r = d.compact ? 38 : 48; g.save(); g.translate(cx, cy); g.strokeStyle = ink.trim; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r - 5, 0, 7); g.stroke(); g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r - 11, 0, 7); g.stroke();
    g.fillStyle = ink.trim; if (S.ring === 'cog') for (let k = 0; k < 20; k++) { g.rotate(Math.PI / 10); g.fillRect(-3, r - 5, 6, 5); } g.restore();
  }
  // the shade under each foot: a blurred copy cast from outside the canvas (every engine draws shadowBlur)
  g.save(); g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowOffsetX = 10000 * K; g.fillStyle = '#000';
  for (const [blur, grow] of [[13, 1], [5, -1]]) { g.shadowBlur = blur * K; for (const f of stands) if (f.u1 - f.u0 > 4 && f.u1 - f.u0 < 400) g.fillRect(f.u0 - grow - 10000, f.v0 - grow, f.u1 - f.u0 + 2 * grow, f.v1 - f.v0 + 2 * grow); }
  g.shadowBlur = 16 * K; g.fillRect(-10010, -8, U + 20, 10); g.fillRect(-10010, -8, 12, V + 16); g.restore();
  // the names, as the 3D view places them (hall3d.js floorDecal), engraved on plates
  const EMPTY = 0.85; // an empty room's name: a shade quieter than the others, still read from afar
  const plate = (x, y, w, h, ink, dim) => { g.globalAlpha = dim ? EMPTY : 1; g.fillStyle = S.plate; g.fillRect(x, y, w, h); frame(x + 0.8, y + 0.8, w - 1.6, h - 1.6, ink, 1.3); g.globalAlpha = 1; };
  const line = (t, x, y, px, ink, max, dim) => { for (const [q, a] of [[g, 1], [e, 0.42]]) { q.font = `600 ${px}px ${FONT}`; q.textBaseline = 'middle'; q.letterSpacing = '1px'; q.globalAlpha = a * (dim ? EMPTY : 1); q.fillStyle = ink; q.fillText(t, x, y, max); q.globalAlpha = 1; } };
  const fit = (t, most, px, least) => { do { g.font = `600 ${px}px ${FONT}`; g.letterSpacing = '1px'; if (g.measureText(t).width <= most) break; px -= 0.5; } while (px > least); return [px, Math.min(most, g.measureText(t).width)]; };
  for (const p of view.plaques3d ?? []) {
    const text = p.text.toUpperCase(), ink = legible(p.color ?? '#c9a24a', S.plate);
    if (p.room) { const [px, w] = fit(text, 2 * p.at[2] - 24, 11, 7), W = w + 14, h = px + 7, [x, y] = roomNameAt(p.at, W / 2, h / 2); plate(2 * x, fy(y), W, h, ink, p.dim); line(text, 2 * x + 7, fy(y) + h / 2 + 0.6, px, ink, w, p.dim); continue; }
    const [bx, by, bh] = p.at, [px, w] = fit(text, 2 * bh - 12, 11, 6.5), sub = p.branch ? 7 : 0; g.font = `600 ${sub || 7}px ${FONT}`;
    const W = Math.min(2 * bh, Math.max(w, sub ? g.measureText(p.branch).width : 0) + 12), h = px + 7 + (sub ? sub + 3 : 0), x = 2 * bx, y = fy(by) - h;
    plate(x, y, W, h, ink); line(text, x + 6, y + 3.6 + px / 2, px, ink, W - 12); if (sub) line(p.branch, x + 6, y + h - 3.6 - sub / 2, sub, ink, W - 12);
  }
  return [paint, glow];
}
