// The base vista (ui/art/vista.*): Ordo Administratum's hive city seen from a high spire (spec
// docs/superpowers/specs/2026-12-19-vista-design.md, phase 2 D16, D19 row A). Thin separate spires (aspect 1:3 to 1:8)
// with clear columns between them, so the 3D view extrudes each into a tower: stepped gothic tiers over buttresses,
// cornices, crocketed needles, chimney stacks with a cap; on near, gantry arms on a corbel with chains and pipes down
// the shaft; on mid only, the landmark: a cathedral spire under an aquila. One contiguous span per row above the
// horizon (the 3D view makes each row's span one square tier). Windows are whole 2x2 cells on the even grid (the lit
// hash's cell, ui/vista.js), in rows and columns, denser low in the stacks. far the palest and simplest. Seeded, so
// every run writes the same bytes.
import { SIZES, HORIZON, lcg, int, pick, Layer } from './kit.mjs';

// The chars of each part, per layer: far and low two shades and no window, mid and near four.
const INK = {
  far: { body: '1', lit: '1', dark: '1', ledge: '2', cap: '2', crest: '2', band: '1', deep: '1' },
  mid: { body: '2', lit: '3', dark: '1', ledge: '3', cap: '4', crest: '4', band: '1', deep: '1', walk: '2' },
  near: { body: '3', lit: '4', dark: '2', ledge: '4', cap: '4', crest: '4', band: '1', deep: '2', walk: '3', corbel: '2', chain: '1', link: '4', pipe: '2', flange: '4' },
};

// ---- silhouettes: a list of rows bottom up, each { w, role } (centred on the base) or { l, r, role } (offset) ----------

// Stepped gothic tiers over a buttressed base, under a top: 'needle' (crocketed, a finial), 'cap' (a chimney's lip) or
// 'mast' (a flat roof and a mast). H rows over a base bw wide.
function gothic(r, bw, H, top) {
  const out = [], push = (w, role) => out.push({ w: Math.max(2, w), role });
  const bt = Math.max(1, Math.round(bw * 0.14)), cw = bw - 2 * bt; // buttress depth each side, the core
  const bH = Math.max(3, Math.round(H * (0.14 + 0.12 * r())));
  for (let i = 0; i < bH; i++) { const w = bw - 2 * Math.floor((i * (bt + 1)) / bH); push(w, i % 6 === 5 ? 'ledge' : 'body'); }
  const tp = Math.max(4, Math.round(H * (top === 'needle' ? 0.26 + 0.12 * r() : 0.12 + 0.06 * r())));
  const nt = H - bH - tp > 30 ? 3 : H - bH - tp > 12 ? 2 : 1, rest = H - bH - tp;
  let w = cw;
  for (let t = 0; t < nt; t++) {
    const h = t === nt - 1 ? rest - out.length + bH : Math.round(rest * [0.45, 0.35][t] * (nt === 2 ? 1.25 : 1));
    for (let i = 0; i < h - 1; i++) push(w, 'body');
    push(w + 2 <= bw ? w + 2 : w, 'ledge'); // a cornice
    const next = Math.max(2, w - 2 * (bw > 12 ? 2 : 1));
    if (t < nt - 1) for (let s = w - 2; s > next; s -= 2) push(s, 'body'); // a sloped roof up to the next tier
    w = next;
  }
  if (top === 'needle') {
    let k = 0;
    while (out.length < H - 3) { push(w, k % 4 === 3 ? 'ledge' : 'body'); k++; if (k % 3 === 0 && w > 2) w -= 2; }
    push(4, 'cap'); push(2, 'body'); push(2, 'body'); // the finial and its point
    while (out.length > H) out.pop();
  } else if (top === 'cap') {
    while (out.length < H - 3) push(w, 'body');
    push(w + 2, 'cap'); push(w + 2, 'cap'); push(w, 'dark'); // the lip, the flue
  } else {
    while (out.length < H - Math.min(10, tp)) push(w, 'body');
    push(w + 2 <= bw ? w + 2 : w, 'ledge');
    while (out.length < H) push(2, 'body'); // the mast
  }
  return out.slice(0, H);
}

// A chimney stack: a short flared foot, a plain shaft banded every few rows, a capped top.
function chimney(r, bw, H) {
  const out = [], sw = Math.max(2, bw - 2);
  for (let i = 0; i < 3; i++) out.push({ w: bw, role: i === 2 ? 'ledge' : 'body' });
  while (out.length < H - 3) out.push({ w: sw, role: (H - out.length) % 12 === 0 ? 'ledge' : 'body' });
  out.push({ w: bw, role: 'cap' }, { w: bw, role: 'cap' }, { w: sw, role: 'dark' });
  return out;
}

// The landmark (mid only): a cathedral, its nave over flying buttresses, a belfry, a crocketed spire and on its point
// the aquila, wings spread. One span per row: the two heads joined by a crown.
function cathedral(bw, H) {
  const out = [], push = (w, role) => out.push({ w, role });
  // the aquila, top down: two heads (a dark parting between them), the shoulders, the wings spread flat, their feathers
  // ending in steps (dark parting lines), the tail. Patterns: 'c' crest, 'd' the darker parting.
  const feathers = w => Array.from({ length: w }, (_, i) => { const dx = Math.abs(i - (w - 1) / 2); return dx > 3 && Math.round(dx) % 3 === 0 ? 'd' : 'c'; }).join('');
  const aquila = ['ccddcc', 'cccccc', 'cccccccc', 'c'.repeat(22), 'c'.repeat(26), feathers(26), feathers(22), feathers(16), 'cccccccc', 'cccccc', 'cccc']
    .map(pat => ({ w: pat.length, role: 'crest', pat })).reverse(); // bottom up
  const fH = Math.round(H * 0.22);
  for (let i = 0; i < fH; i++) push(bw - 2 * Math.floor((i * 5) / fH), i % 5 === 4 ? 'ledge' : 'body'); // stepped flying buttresses
  const nave = bw - 10;
  while (out.length < H * 0.45) push(nave, 'body');
  push(nave + 2, 'ledge'); push(nave + 2, 'ledge');
  while (out.length < H * 0.58) push(nave - 6, 'body'); // the tower
  push(nave - 4, 'ledge');
  while (out.length < H * 0.66) push(nave - 10, 'body'); // the belfry
  push(nave - 8, 'cap');
  let w = nave - 12, k = 0;
  while (out.length < H - aquila.length - 4) { push(w + (k % 4 === 0 ? 2 : 0), k % 4 === 0 ? 'ledge' : 'body'); k++; if (k % 5 === 0 && w > 2) w -= 2; } // crockets
  while (out.length < H - aquila.length) push(2, 'body');
  out.push(...aquila);
  return out;
}

// A near spire with a gantry: an arm cantilevered from one side on a corbel, chains and a pipe down the shaft.
function gantried(r, bw, H, side) {
  const rows = gothic(r, bw, H, pick(r, ['mast', 'cap', 'mast']));
  const at = Math.round(H * (0.55 + 0.2 * r())), L = int(r, 7, 13), deck = [];
  for (let i = 0; i < rows.length; i++) {
    const { w, role } = rows[i], l = Math.floor((bw - w) / 2), rr = l + w - 1;
    let L2 = 0, rl = role;
    if (i === at || i === at + 1) { L2 = L; rl = i === at + 1 ? 'deck' : 'girder'; }
    else if (i < at && i >= at - L) { L2 = L - (at - i); rl = 'corbel'; } // the brace, narrowing down to the shaft
    deck.push(side > 0 ? { l, r: rr + Math.max(0, L2), role: rl, shaft: [l, rr] } : { l: l - Math.max(0, L2), r: rr, role: rl, shaft: [l, rr] });
  }
  return { rows: deck, gantry: { at, side } };
}

// ---- painting ---------------------------------------------------------------------------------------------------------

// Rows (bottom up, centred or offset) to absolute spans at x0 over the horizon hz.
const spansOf = (rows, x0, bw, hz) => rows.map((o, i) => {
  const [l, r] = o.l !== undefined ? [o.l, o.r] : [Math.floor((bw - o.w) / 2), Math.floor((bw - o.w) / 2) + o.w - 1];
  return { y: hz - 1 - i, l: x0 + l, r: x0 + r, role: o.role, pat: o.pat, shaft: o.shaft ? [x0 + o.shaft[0], x0 + o.shaft[1]] : [x0 + l, x0 + r] };
});

function paintSpire(L, spans, ink, face) {
  for (const { y, l, r, role, pat, shaft } of spans) for (let x = l; x <= r; x++) {
    if (pat) { L.set(x, y, pat[x - l] === 'd' ? ink.ledge : ink.crest); continue; }
    const inShaft = x >= shaft[0] && x <= shaft[1];
    let c = ink.body;
    if (!inShaft) c = role === 'deck' ? ink.walk : role === 'girder' ? ink.ledge : ink.corbel ?? ink.dark;
    else if (role === 'ledge' || role === 'cap' || role === 'crest' || role === 'girder') c = ink[role === 'girder' ? 'ledge' : role];
    else if (role === 'dark') c = ink.dark;
    else if (x === shaft[0]) c = ink.lit;
    else if (x === shaft[1] && shaft[1] - shaft[0] >= 3) c = ink.dark;
    else if (role === 'body' || role === 'deck' || role === 'corbel') face.set(`${x},${y}`, shaft[0]);
    L.set(x, y, c);
  }
}

// Windows: whole 2x2 cells on the even grid, on a spire's plain facade, in columns every 4 px and rows every 4,
// placed with odds p(y) (denser low). A floor of a stack is sometimes dark whole.
function windows(L, r, face, cells, p) {
  const rowsDark = new Set();
  for (const [x, y] of cells) {
    const l = face.get(`${x},${y}`);
    if (l === undefined || x % 2 || y % 4 || ![1, 2].includes((((x - l) % 4) + 4) % 4)) continue;
    const floor = `${l},${y}`; // a floor of one stack
    if (!rowsDark.has(floor) && r() < 0.1) rowsDark.add(floor);
    if (rowsDark.has(floor) || r() >= p(y)) continue;
    const ok = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].every(([a, b]) => face.has(`${a},${b}`)) && L.get(x - 1, y) !== '.' && L.get(x + 2, y) !== '.';
    if (ok) for (const [a, b] of [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]]) L.set(a, b, 'w');
  }
}

// Spires left to right from x 2, each `make(i)` -> { rows, bw }, a gap of `gap()` between; none cut by the seam, then
// all shifted so the leftover splits evenly at the seam.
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

// A height for base bw at aspect 3.4..7.6, within the frame above the horizon.
const heightOf = (r, bw, max) => Math.min(max, Math.round(bw * (3.4 + 4.2 * r())));

function city(name, seed) {
  const r = lcg(seed), [W, H] = SIZES[name], hz = HORIZON[name], ink = INK[name], L = new Layer(W, H);
  const face = new Map();
  const maxH = hz - 4;
  // the stacks below the horizon: the band in the depths' shade, walkways across it (they continue over the seam)
  L.fill(0, hz, W, H - hz, ink.band);
  if (ink.walk) for (let y = hz + 6; y < H; y += int(r, 8, 14)) L.fill(0, y, W, 1, ink.walk);
  let make, gap;
  if (name === 'far') {
    make = () => { const bw = int(r, 3, 9), h = heightOf(r, bw, maxH); return { bw, rows: bw <= 4 ? chimney(r, bw, h) : gothic(r, bw, h, pick(r, ['needle', 'needle', 'mast'])) }; };
    gap = () => int(r, 3, 16);
  } else if (name === 'mid') {
    const at = 9; // the cathedral's place in the row
    make = i => {
      if (i === at) return { bw: 30, rows: cathedral(30, 106), landmark: true };
      const bw = int(r, 6, 20), h = heightOf(r, bw, maxH);
      return { bw, rows: bw <= 7 ? chimney(r, bw, h) : gothic(r, bw, h, pick(r, ['needle', 'cap', 'needle', 'mast', 'needle'])) };
    };
    gap = () => int(r, 2, 9);
  } else {
    make = i => {
      const bw = int(r, 12, 26), h = Math.min(maxH, Math.round(bw * (3.2 + 2.6 * r())));
      if (i % 2 === 0) { const g = gantried(r, bw, h, i % 4 === 0 ? 1 : -1); return { bw, rows: g.rows, gantry: g.gantry }; }
      return { bw, rows: i % 3 === 1 ? chimney(r, bw, h) : gothic(r, bw, h, pick(r, ['needle', 'cap'])) };
    };
    gap = () => int(r, 18, 56);
  }
  const placed = layout(W, hz, make, gap);
  for (const p of placed) {
    const spans = spansOf(p.rows, p.x0, p.bw, hz);
    paintSpire(L, spans, ink, face);
    // its stack continues down into the smog: the base width, lit edge, facade for windows
    const base = spans[0];
    for (let y = hz; y < H; y++) for (let x = base.shaft[0]; x <= base.shaft[1]; x++) {
      const c = x === base.shaft[0] ? ink.lit : ink.body;
      if (L.get(x, y) === ink.walk && x !== base.shaft[0]) continue;
      L.set(x, y, c); if (c === ink.body) face.set(`${x},${y}`, base.shaft[0]);
    }
    if (p.gantry && name === 'near') {
      // chains hanging down the shaft face under the arm's root, a pipe with flanges down the other side
      const top = hz - 1 - p.gantry.at, sh = spans[p.gantry.at].shaft, cx = p.gantry.side > 0 ? sh[1] - 3 : sh[0] + 2;
      for (let y = top + 2; y < Math.min(H - 8, top + 2 + int(r, 24, 50)); y++) for (const x of [cx, cx + 1]) { L.set(x, y, y % 3 === 0 ? ink.link : ink.chain); face.delete(`${x},${y}`); }
      const px = p.gantry.side > 0 ? sh[0] + 2 : sh[1] - 3;
      for (let y = top - 6; y < H; y++) for (const x of [px, px + 1]) { if (L.get(x, y) === '.') continue; L.set(x, y, y % 10 === 0 ? ink.flange : ink.pipe); face.delete(`${x},${y}`); }
    }
  }
  if (ink.walk) { // windows: denser low in each stack, dense in the depths
    const cells = [];
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) cells.push([x, y]);
    windows(L, r, face, cells, y => (y >= hz ? 0.55 : y >= hz - 24 ? 0.6 : y >= hz - 48 ? 0.32 : 0.18));
  }
  return L.rows();
}

// low: the top of the underhive smog, the lower stacks fading into it. Two shades; every pattern periodic in W.
function low(seed) {
  const r = lcg(seed), [W, H] = SIZES.low, L = new Layer(W, H);
  L.fill(0, 0, W, H, '1');
  // stack bodies sinking into the smog, dithered out in 2x2 cells as they go down
  for (let x = 4; x < W - 8;) {
    const bw = int(r, 4, 14), d = int(r, 16, 52);
    for (let y = 0; y < d; y++) for (let c = 0; c < bw; c++) if (y < d * 0.5 || ((x + c) >> 1) % 2 === ((y >> 1) % 2)) L.set(x + c, y, '2');
    x += bw + int(r, 3, 14);
  }
  // smog crests: soft bands whose edge rolls with a period that divides W
  for (const [y0, amp, k] of [[22, 3, 4], [40, 4, 2], [56, 3, 8]]) for (let x = 0; x < W; x++) {
    const e = y0 + Math.round(amp * Math.sin((2 * Math.PI * k * x) / W) + 2 * Math.sin((2 * Math.PI * 3 * k * x) / W));
    for (let y = e; y < e + 2; y++) L.set(x, y, '2');
    for (let y = e + 2; y < e + 7; y++) L.set(x, y, '1');
  }
  return L.rows();
}

export default () => ({ far: city('far', 0x5157a), mid: city('mid', 0x5157b), near: city('near', 0x5157c), low: low(0x5157d) });
