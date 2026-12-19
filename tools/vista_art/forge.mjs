// Ordo Machinum's vista (ui/art/forge/vista.*): a forge world at a smoggy dusk (spec
// docs/superpowers/specs/2026-12-19-vista-design.md, phase 2 D18, D19 row B). Smoke stacks and cooling towers, furnace
// halls with vents, cranes and a blast furnace, slag heaps in the smog; on mid only, the landmark: a manufactorum
// stepped up to a tower crowned by a cog. The 3D view extrudes far, mid and near into towers (ui/art.test.mjs
// towersOf): every structure a separate run above the horizon, 2 clear columns apart, on one base, one span per row
// (a cog's tooth gaps and hub are painted dark, never cut out). Windows (furnace vents) are whole 2x2 cells on the even
// grid. Pipes run only below the horizon, in the band. The pour's glow is a small patch of 'f' (always lit) against
// slot 1 low in near, below the horizon; smoke and steam plumes in 's' rise off the stacks and cooling towers (clear in
// 3D). Seeded, so every run writes the same bytes.
// Helpers spansOf, windows and layout are copied from tools/vista_art/tier2.mjs (paint adapted).
import { SIZES, HORIZON, lcg, int, pick, Layer } from './kit.mjs';

// The chars of each part, per layer: far and low two shades and no window, mid and near four.
const INK = {
  far: { body: '1', lit: '1', dark: '1', ledge: '2', cap: '2', crest: '2', band: '1', fill: '1', strut: '2' },
  mid: { body: '2', lit: '3', dark: '1', ledge: '3', cap: '4', crest: '4', band: '1', fill: '1', strut: '3', pipe: '2', flange: '3' },
  near: { body: '3', lit: '4', dark: '2', ledge: '4', cap: '4', crest: '4', band: '1', fill: '1', strut: '4', pipe: '2', flange: '4' },
};

// ---- silhouettes: rows bottom up, each { w, role } (centred on the base bw) or { l, r, role } (offset) ----------------
// roles: 'body' plain, 'wall' a facade that takes windows, 'ledge', 'cap', 'dark', 'lattice' (a crane's mast),
// 'girder' (a jib), or a pattern { pat } ('c' crest, 'd' dark, 'e' ledge).

// A smoke stack: a flared foot, a banded shaft tapering by 2 px toward the top, a lip; sometimes a gallery ring.
function stack(r, bw, H) {
  const out = [], sw = Math.max(2, bw - 2), ring = r() < 0.5 ? Math.round(H * (0.6 + 0.15 * r())) : -1;
  for (let i = 0; i < 3; i++) out.push({ w: bw, role: i === 2 ? 'ledge' : 'body' });
  while (out.length < H - 3) {
    const i = out.length, w = sw >= 5 && i > H * 0.55 ? sw - 2 : sw;
    out.push(i === ring || i === ring + 1 ? { w: w + 2, role: 'ledge' } : { w, role: (H - i) % 9 === 0 ? 'ledge' : 'body' });
  }
  const tw = out.at(-1).w;
  out.push({ w: tw + 2, role: 'cap' }, { w: tw + 2, role: 'cap' }, { w: tw, role: 'dark' });
  return out;
}

// A works block: two or three tiers stepped back to one side, a vent row under each tier's ledge, a stack on top.
function works(r, bw, H, side) {
  const out = [], push = (l, w, role) => out.push({ l, r: l + w - 1, role });
  const nt = bw >= 22 ? 3 : 2, sh = Math.round(H * (0.45 + 0.15 * r()));
  let l = 0, w = bw;
  for (let t = 0; t < nt; t++) {
    const h = Math.round(sh / nt * (t === 0 ? 1.3 : 0.85));
    for (let i = 0; i < h; i++) push(l, w, i === h - 1 ? 'ledge' : 'wall');
    push(l, w, 'cap');
    const d = int(r, 3, 6) & ~1 || 2, nw = Math.max(6, w - d);
    if (side > 0) l += w - nw; // stepped back toward the stack's side
    w = nw;
  }
  const sw = int(r, 4, 6), sl = side > 0 ? l + w - sw - 1 : l + 1;
  for (const o of stack(r, sw, Math.max(8, H - out.length))) { const k = Math.floor((sw - o.w) / 2); push(sl + k, o.w, o.role); }
  return out.slice(0, H);
}

// A gas holder: a cylinder in a frame of guide columns, banded, under a low dome.
function holder(bw, H) {
  const out = [];
  const domeH = Math.max(3, Math.round(bw / 5));
  for (let i = 0; i < H - domeH; i++) out.push({ w: bw, role: i % 6 === 5 || i === 0 ? 'ledge' : 'frame' });
  out.push({ w: bw, role: 'cap' });
  for (let i = 1, w = bw - 2; i < domeH && w >= 4; i++, w -= i < 2 ? 2 : 4) out.push({ w, role: 'body' });
  return out;
}

// A cooling tower: the hyperbolic waist at 72 % of its height, a slight flare to the lip.
function cooling(bw, H) {
  const out = [];
  for (let i = 0; i < H; i++) {
    const t = i / (H - 1), k = t <= 0.72 ? 0.6 + 0.4 * ((0.72 - t) / 0.72) ** 2 : 0.6 + 0.14 * ((t - 0.72) / 0.28) ** 2;
    let w = Math.round(bw * k); if ((w - bw) % 2) w--;
    out.push({ w: Math.max(2, w), role: i === H - 1 ? 'cap' : i === 0 || i === Math.round(H * 0.12) ? 'ledge' : 'body' });
  }
  return out;
}

// A furnace hall: a wall of vents, a gabled roof, a monitor (a raised vent ridge), one stack off its ridge.
function hall(r, bw, H, side) {
  const out = [], push = (l, w, role) => out.push({ l, r: l + w - 1, role });
  const wallH = Math.max(6, Math.round(H * (0.32 + 0.1 * r())));
  for (let i = 0; i < wallH; i++) push(0, bw, i === wallH - 1 ? 'ledge' : 'wall');
  let l = 0, w = bw;
  const monW = Math.max(4, Math.round(bw * 0.36) & ~1);
  while (w - 2 >= monW) { l += 1; w -= 2; push(l, w, 'body'); } // the roof's slope
  const ml = Math.floor((bw - monW) / 2);
  for (let i = 0; i < 3; i++) push(ml, monW, i === 2 ? 'cap' : 'wall'); // the monitor
  const sw = int(r, 3, 4), sl = side > 0 ? ml + monW - sw : ml; // the stack, flush with one end of the monitor
  const st = stack(r, sw, H - out.length);
  for (const o of st) { const d = Math.floor((sw - o.w) / 2); push(sl + d, o.w, o.role); }
  return out;
}

// The landmark (mid only): a manufactorum. A buttressed plinth, the works stepped up in two tiers, a tower, and on its
// neck a cog (8 teeth, a dark hub with a boss). One span per row: the gaps between the top teeth and the hub dark.
function manufactorum(bw, H) {
  const out = [], push = (w, role) => out.push({ w, role });
  const R = 12.5, T = R + 3; // the cog: rim radius, tooth tip radius
  const frac = (v, p) => ((v / p) % 1 + 1) % 1;
  const cog = [];
  for (let y = -Math.ceil(T); y <= Math.ceil(T); y++) {
    const cells = [];
    for (let x = -Math.ceil(T); x <= Math.ceil(T); x++) {
      const d = Math.hypot(x, y), a = Math.atan2(y, x);
      let c = '.';
      if (d <= 1.5) c = 'd'; // the axle
      else if (d <= 3.6) c = 'c'; // the hub
      else if (d <= R - 3.6) c = Math.abs(frac(a + Math.PI / 2, Math.PI / 3) - 0.5) > 0.36 ? 'c' : 'd'; // six spokes
      else if (d <= R - 2.6) c = 'e'; // the rim's inner edge
      else if (d <= R) c = 'c'; // the rim
      else if (d <= T && Math.abs(frac(a + Math.PI / 2, Math.PI / 5) - 0.5) > 0.24) c = 'c'; // ten teeth, one on top
      cells.push(c);
    }
    const s = cells.join(''), a = s.search(/[^.]/), b = s.length - 1 - [...s].reverse().join('').search(/[^.]/);
    if (a >= 0) cog.push(s.slice(a, b + 1).replace(/\./g, 'd'));
  }
  const avail = H - cog.length - 3; // the works under the neck
  const fH = Math.round(avail * 0.16);
  for (let i = 0; i < fH; i++) push(bw - 2 * Math.floor((i * 4) / fH), i % 5 === 4 ? 'ledge' : 'wall'); // buttresses
  const t1 = bw - 8;
  while (out.length < avail * 0.46) push(t1, out.length % 8 === 7 ? 'ledge' : 'wall');
  push(t1 + 2, 'ledge'); push(t1 + 2, 'cap');
  const t2 = t1 - 10;
  while (out.length < avail * 0.66) push(t2, 'wall');
  push(t2 + 2, 'ledge');
  for (let s = t2 - 2; s > 14; s -= 2) push(s, 'body'); // a sloped roof
  const tw = 12;
  while (out.length < avail) push(tw, out.length % 6 === 0 ? 'ledge' : 'wall'); // the tower
  push(tw + 2, 'cap'); push(6, 'body'); push(6, 'body'); // the neck
  for (const pat of cog.reverse()) out.push({ w: pat.length, role: 'crest', pat });
  if (out.length > H) throw new Error(`manufactorum: ${out.length} rows, ${H} at most`);
  return out;
}

// A crane (near): a lattice mast, a cab and a long jib to one side, a counter-jib and its machinery house to the
// other, an A-frame peak. The hoist line hangs against the mast's face, not free (one span per row).
function crane(r, H, side) {
  const out = [], mw = 6, L = int(r, 18, 30), C = int(r, 8, 11), at = H - 7;
  const push = (l, w, role) => out.push({ l, r: l + w - 1, role, shaft: [0, mw - 1] });
  for (let i = 0; i < 3; i++) push(-1, mw + 2, 'ledge'); // the foot
  while (out.length < at - 3) push(0, mw, 'lattice');
  // the machinery house under the counter-jib and the cab under the jib, both against the mast
  for (let i = 0; i < 3; i++) side > 0 ? push(-C, C + mw + 3, i === 0 ? 'dark' : 'body') : push(-3, C + mw + 3, i === 0 ? 'dark' : 'body');
  push(side > 0 ? -C : -L, C + L + mw, 'girder'); push(side > 0 ? -C : -L, C + L + mw, 'girder');
  for (const w of [4, 4, 2, 2]) push((mw - w) / 2, w, 'lattice'); // the peak
  return out.slice(0, H);
}

// A blast furnace (near): a stout banded shaft swelling at its bosh, a top house, a downcomer stack.
function furnace(r, bw, H) {
  const out = [], push = (w, role) => out.push({ w: Math.max(2, w), role });
  const bosh = Math.round(H * 0.3);
  for (let i = 0; i < H * 0.62; i++) {
    const t = i / (H * 0.62), w = Math.round(bw * (0.8 + 0.2 * Math.sin(Math.PI * Math.min(1, t * 1.6)))) & ~1 | (bw & 1);
    push(w, i % 7 === 6 || i === bosh ? 'ledge' : 'body');
  }
  push(bw - 4, 'cap');
  const hw = Math.max(6, bw - 8);
  while (out.length < H * 0.8) push(hw, out.length % 5 === 0 ? 'ledge' : 'wall'); // the top house
  push(hw + 2, 'cap');
  while (out.length < H - 2) push(4, 'body'); // the bleeder stack
  push(6, 'cap'); push(4, 'dark');
  return out.slice(0, H);
}

// ---- painting ---------------------------------------------------------------------------------------------------------

// Rows (bottom up, centred or offset) to absolute spans at x0 over the horizon hz.
const spansOf = (rows, x0, bw, hz) => rows.map((o, i) => {
  const [l, r] = o.l !== undefined ? [o.l, o.r] : [Math.floor((bw - o.w) / 2), Math.floor((bw - o.w) / 2) + o.w - 1];
  return { y: hz - 1 - i, l: x0 + l, r: x0 + r, role: o.role, pat: o.pat, shaft: o.shaft ? [x0 + o.shaft[0], x0 + o.shaft[1]] : [x0 + l, x0 + r] };
});

function paint(L, spans, ink, face) {
  for (const { y, l, r, role, pat, shaft } of spans) for (let x = l; x <= r; x++) {
    if (pat) { L.set(x, y, { c: ink.crest, d: ink.fill, e: ink.ledge }[pat[x - l]]); continue; }
    const inShaft = x >= shaft[0] && x <= shaft[1];
    let c = ink.body;
    if (role === 'lattice') { // struts crossing in X, the voids dark
      const u = x - l, w = r - l + 1;
      c = u === 0 || u === w - 1 || (u + y) % 6 === 0 || (u - y + 600) % 6 === 0 ? ink.strut : ink.fill;
    } else if (role === 'frame') c = (x - l) % 5 === 0 ? ink.strut : x === r ? ink.dark : ink.body; // guide columns
    else if (role === 'girder') c = (x + y) % 3 === 0 ? ink.fill : ink.ledge;
    else if (!inShaft && role !== 'dark') c = ink.dark; // the cab, the machinery house
    else if (role === 'ledge' || role === 'cap') c = ink[role];
    else if (role === 'dark') c = ink.dark;
    else if (x === l) c = ink.lit;
    else if (x === r && r - l >= 3) c = ink.dark;
    else if (role === 'wall') face.set(`${x},${y}`, l);
    L.set(x, y, c);
  }
}

// Windows: whole 2x2 cells on the even grid, on a facade, in columns every 4 px and rows every 4 (a vent pair), with
// odds p(y). A floor is sometimes dark whole.
function windows(L, r, face, W, H, p) {
  const rowsDark = new Set();
  for (let y = 0; y < H - 1; y += 2) for (let x = 0; x < W - 1; x += 2) {
    const l = face.get(`${x},${y}`);
    if (l === undefined || y % 4 || ![1, 2].includes((((x - l) % 4) + 4) % 4)) continue;
    const floor = `${l},${y}`;
    if (!rowsDark.has(floor) && r() < 0.12) rowsDark.add(floor);
    if (rowsDark.has(floor) || r() >= p(y)) continue;
    const cell = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
    if (cell.every(([a, b]) => face.has(`${a},${b}`)) && L.get(x - 1, y) !== '.' && L.get(x + 2, y) !== '.') for (const [a, b] of cell) L.set(a, b, 'w');
  }
}

// Structures left to right from x 2, each `make(i)` -> { rows, bw }, a gap of `gap()` between; none cut by the seam,
// then all shifted so the leftover splits evenly at the seam.
function layout(W, hz, make, gap) {
  const placed = [];
  for (let x = 2, i = 0; ; i++) {
    const s = make(i), spans = spansOf(s.rows, 0, s.bw, hz);
    const lo = Math.min(...spans.map(o => o.l)), hi = Math.max(...spans.map(o => o.r));
    if (x + hi - lo > W - 3) break;
    placed.push({ ...s, x0: x - lo, ext: [x, x + hi - lo] });
    x += hi - lo + 1 + gap();
  }
  const shift = Math.floor((W - 3 - placed.at(-1).ext[1]) / 2);
  return placed.map(p => ({ ...p, x0: p.x0 + shift, ext: [p.ext[0] + shift, p.ext[1] + shift] }));
}

function world(name, seed) {
  const r = lcg(seed), [W, H] = SIZES[name], hz = HORIZON[name], ink = INK[name], L = new Layer(W, H), face = new Map();
  const maxH = hz - 4;
  L.fill(0, hz, W, H - hz, ink.band);
  let make, gap;
  const side = () => (r() < 0.5 ? 1 : -1);
  if (name === 'far') {
    make = () => {
      const k = r();
      if (k < 0.4) { const bw = int(r, 3, 5); return { bw, rows: stack(r, bw, Math.min(maxH, int(r, 40, 90))) }; }
      if (k < 0.6) { const bw = int(r, 14, 22); return { bw, kind: 'cool', rows: cooling(bw, Math.round(bw * (1.2 + 0.4 * r()))) }; }
      if (k < 0.85) { const bw = int(r, 12, 20); return { bw, rows: works(r, bw, Math.min(maxH, int(r, 40, 84)), side()) }; }
      const bw = int(r, 12, 18); return { bw, rows: hall(r, bw, Math.min(maxH, int(r, 34, 70)), side()) };
    };
    gap = () => int(r, 2, 10);
  } else if (name === 'mid') {
    const at = 6; // the manufactorum's place in the row
    make = i => {
      if (i === at) return { bw: 50, rows: manufactorum(50, maxH) };
      const k = r();
      if (k < 0.3) { const bw = int(r, 5, 8); return { bw, rows: stack(r, bw, Math.min(maxH, int(r, 64, 104))) }; }
      if (k < 0.62) { const bw = int(r, 16, 28); return { bw, rows: works(r, bw, Math.min(maxH, int(r, 56, 100)), side()) }; }
      if (k < 0.74) { const bw = int(r, 16, 22) & ~1; return { bw, rows: holder(bw, Math.round(bw * (0.9 + 0.3 * r()))) }; }
      if (k < 0.86) { const bw = int(r, 22, 30); return { bw, kind: 'cool', rows: cooling(bw, Math.round(bw * (1.2 + 0.3 * r()))) }; }
      const bw = int(r, 18, 26); return { bw, rows: hall(r, bw, Math.min(maxH, int(r, 50, 90)), side()) };
    };
    gap = () => int(r, 2, 8);
  } else {
    make = i => {
      if (i % 4 === 0) return { bw: 6, rows: crane(r, Math.min(maxH, int(r, 80, 116)), i % 8 ? -1 : 1) };
      if (i % 4 === 1) { const bw = int(r, 18, 24); return { bw, rows: furnace(r, bw, Math.min(maxH, int(r, 70, 100))) }; }
      if (i % 4 === 2) { const bw = int(r, 20, 28); return { bw, rows: works(r, bw, Math.min(maxH, int(r, 70, 116)), side()), piped: true }; }
      const bw = int(r, 22, 30); return { bw, rows: hall(r, bw, Math.min(maxH, int(r, 60, 100)), side()) };
    };
    gap = () => int(r, 14, 36);
  }
  const placed = layout(W, hz, make, gap);
  for (const p of placed) {
    const spans = spansOf(p.rows, p.x0, p.bw, hz);
    paint(L, spans, ink, face);
    // its base continues down into the smog: lit edge, a facade for vents (mid, near)
    const [a, b] = spans[0].shaft;
    for (let y = hz; y < H; y++) for (let x = a; x <= b; x++) {
      const c = x === a ? ink.lit : ink.body;
      L.set(x, y, c); if (c === ink.body && name !== 'far') face.set(`${x},${y}`, a);
    }
    if (p.piped) { // a pipe down the facade from the first ledge into the smog, flanged
      const px = a + 3, top = spans.findIndex(o => o.role === 'cap');
      for (let y = hz - 1 - top; y < H; y++) for (const x of [px, px + 1]) { L.set(x, y, y % 8 === 0 ? ink.flange : ink.pipe); face.delete(`${x},${y}`); }
    }
  }
  if (ink.pipe) { // pipe runs below the horizon, flanged, across the seam (the band is solid, so the seam holds)
    for (let y = hz + 5; y < H - 2; y += int(r, 9, 15)) for (let x = 0; x < W; x++) {
      for (const dy of [0, 1]) { L.set(x, y + dy, x % 16 === 0 ? ink.flange : ink.pipe); face.delete(`${x},${y + dy}`); }
    }
  }
  if (name !== 'far') windows(L, r, face, W, H, y => (y >= hz ? 0.35 : y >= hz - 20 ? 0.4 : y >= hz - 44 ? 0.22 : 0.1));
  if (name === 'near') pour(L, placed, hz, ink);
  plumes(L, placed, hz, seed);
  return L.rows();
}

// Plumes in 's' (smoke and steam: the haze toward slot 2, clear in 3D, so never a tower) off the stacks' lips and the
// cooling towers' rims, painted only into clear cells: a plume passes behind any structure it meets. One wind (to the
// right), smoke narrow and leaning, steam wide and short; each thins (dithered with clear) toward its end. A plume needs
// room: a stack that reaches the frame's top gets none. Its own seeded stream, so the windows and the layout keep theirs.
const GLOW = 'f';
function plumes(L, placed, hz, seed) {
  const r = lcg(seed ^ 0x5a0c);
  for (const p of placed) {
    const top = spansOf(p.rows, p.x0, p.bw, hz).at(-1), steam = p.kind === 'cool';
    if (!steam && (top.role !== 'dark' || r() < 0.3)) continue; // stacks' lips only; some stacks cold
    const room = top.y - 2, len = Math.min(room, steam ? int(r, 10, 18) : int(r, 18, 46));
    if (len < 8) continue;
    const cx = (top.l + top.r) / 2, lean = steam ? int(r, 2, 5) : int(r, 6, 16), w0 = top.r - top.l + 1, ph = r() * 6.28;
    for (let t = 1; t <= len; t++) {
      const u = t / len, y = top.y - t;
      const w = Math.max(2, Math.round(steam ? w0 * (0.8 + 0.5 * Math.sqrt(u)) : w0 - 1 + u * 7 + 1.5 * Math.sin(t * 0.5 + ph)));
      const c = Math.round(cx + lean * u ** 1.5 - w / 2);
      for (let x = c; x < c + w; x++) {
        const thin = u > 0.55 || x === c || x === c + w - 1; // the head and the edges thin out
        if (L.get(x, y) === '.' && (!thin || (x + y) % 2 === 0) && !(u > 0.85 && (x + 2 * y) % 4 === 0)) L.set(x, y, 's');
      }
    }
  }
}

// The pour's glow (near, below the horizon, small): at the foot of a furnace hall a dark mouth, a ladle tipping, the
// metal's stream and its pool in GLOW ('f', always lit: ink.lit) against slot 1.
function pour(L, placed, hz, ink) {
  const p = placed.find(q => q.rows.some(o => o.role === 'wall') && q.bw >= 22);
  if (!p) return;
  const [a, b] = spansOf(p.rows, p.x0, p.bw, hz)[0].shaft, mx = Math.floor((a + b) / 2) - 6, y0 = hz + 2;
  L.fill(mx, y0, 12, 10, ink.fill); // the mouth
  L.fill(mx + 2, y0 + 1, 4, 2, ink.dark); L.set(mx + 6, y0 + 2, ink.dark); // the ladle, tipped
  for (let y = y0 + 3; y < y0 + 8; y++) L.set(mx + 7, y, GLOW); // the stream
  L.fill(mx + 5, y0 + 8, 6, 1, GLOW); L.fill(mx + 3, y0 + 9, 9, 1, GLOW); // the pool
}

// low: the smog over the slag fields, heaps sinking into it. Two shades; every pattern periodic in W.
function low(seed) {
  const r = lcg(seed), [W, H] = SIZES.low, L = new Layer(W, H);
  L.fill(0, 0, W, H, '1');
  for (let x = 6; x < W - 30;) { // slag heaps: mounds of tipped slag, dithered as they sink
    const hw = int(r, 10, 26), h = int(r, 8, 18), top = int(r, 4, 14);
    for (let c = -hw; c <= hw; c++) {
      const e = top + Math.round(h * (Math.abs(c) / hw) ** 1.4);
      for (let y = e; y < Math.min(H, e + 30); y++) if (y < e + 10 || ((x + c) >> 1) % 2 === ((y >> 1) % 2)) L.set(x + c, y, '2');
    }
    x += 2 * hw + int(r, 6, 20);
  }
  for (const [y0, amp, k] of [[26, 3, 4], [44, 4, 2], [60, 3, 8]]) for (let x = 0; x < W; x++) { // smog crests
    const e = y0 + Math.round(amp * Math.sin((2 * Math.PI * k * x) / W) + 2 * Math.sin((2 * Math.PI * 3 * k * x) / W));
    for (let y = e; y < e + 2; y++) L.set(x, y, '2');
    for (let y = e + 2; y < e + 7; y++) L.set(x, y, '1');
  }
  return L.rows();
}

export default () => ({ far: world('far', 0xf0a61), mid: world('mid', 0xf0a62), near: world('near', 0xf0a63), low: low(0xf0a64) });
