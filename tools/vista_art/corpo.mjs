// Corpo Tower's own vista (ui/art/corpo/vista.*): the roofs of a megacity's towers, seen from high in a corporate
// tower (spec docs/superpowers/specs/2026-12-19-vista-design.md, phase 2 D16, D19 row H; plan
// docs/superpowers/plans/2026-12-19-vista-art-corpo.md). Glass shafts with setbacks under chrome cornices, and on their
// roofs what you see from above: helipads on a cantilevered deck, roof gardens, plant boxes, antenna crowns, and a few
// small rooftop logos (the only light, 'f'). On mid only, the landmark: a rival corporation's tower, the tallest, under
// a crown of fins round a lit logo and a needle. near: short wide roofs just above the horizon (the hall looks down on
// them). far: a dense skyline of thin towers lost in the smog. low: the smog below the roofs, the lower shafts sinking
// into it. The 3D tower contract (ui/vista3d.js towersOf): one span a row (fins and partings are a darker char inside
// the span, never a gap), towers 2 clear columns apart, columns 0 and W-1 clear above the horizon; each tower's lowest
// rows a plain dark shaft (3D stretches the lowest tier to the sea), decks and signs higher. Windows are whole 2x2 cells
// on the even grid (the lit hash's cell, ui/vista.js). Seeded, so every run writes the same bytes. Helpers from the
// pilot (tools/vista_art/tier2.mjs) are copied and changed, not shared, so the pilot's bytes never move with this world.
import { SIZES, HORIZON, lcg, int, pick, Layer } from './kit.mjs';

// The chars of each part, per layer: far and low two shades and no window, mid and near four.
const INK = {
  far: { body: '1', lit: '1', dark: '1', ledge: '2', chrome: '2', part: '1', deck: '2', band: '1' },
  mid: { body: '2', lit: '3', dark: '1', ledge: '3', chrome: '4', part: '1', deck: '3', band: '1', walk: '2' },
  near: { body: '3', lit: '4', dark: '2', ledge: '4', chrome: '4', part: '1', deck: '4', band: '2', walk: '3' },
};

// ---- silhouettes: rows bottom up, each { l, r, role, pat? } in px from the shape's left ------------------------
// pat: one char a px of the span: 'c' the role's own char, 'd' a darker parting, 'e' chrome, 'f' lit (a sign).

const centred = (bw, w, role, pat) => { const l = Math.floor((bw - w) / 2); return { l, r: l + w - 1, role, pat }; };
// columns of fins: a darker parting every p px, the edges whole
const fins = (w, p = 2) => Array.from({ length: w }, (_, i) => (i > 0 && i < w - 1 && i % p === 0 ? 'd' : 'e')).join('');
// a logo sign w wide: a dark frame round a lit face; row 'frame' all dark, row 'face' dark ends and lit middle
const signRow = (w, sw, face) => Array.from({ length: w }, (_, i) => {
  const a = Math.floor((w - sw) / 2), b = a + sw - 1;
  return face && i > a && i < b ? 'f' : i >= a && i <= b ? 'd' : 'c';
}).join('');

// A glass tower: a plain shaft from the ground (at least `foot` rows, so 3D's stretched lowest tier is the shaft), 0-2
// setbacks under chrome cornices, a parapet, and a roof (what the hall sees from above): 'flat' (a plant box), 'plant'
// (a stepped penthouse of louvred plant rooms, cooling fans on top), 'mast' (a ring deck and an antenna with
// crossbars), 'pad' (a helipad deck cantilevered past the shaft over its stem, a stair hut), 'garden' (planters and a
// canopy of trees, darker partings between them), 'crown' (a stepped chrome crown and a needle), 'sign' (a rooftop logo
// on a dark plinth). A roof is a list of rows bottom up; the shaft takes the rest of H.
function roofOf(r, w, top, H) {
  const out = [], push = (w2, role, pat) => out.push({ w: Math.max(2, w2), role, pat });
  const stripes = (n, p, on) => Array.from({ length: n }, (_, i) => (i > 0 && i < n - 1 && i % p === on ? 'd' : 'c')).join('');
  if (top === 'flat') { const pw = w - 4; push(pw, 'dark'); push(pw, 'dark'); push(pw - 2, 'ledge'); }
  else if (top === 'plant') {
    const a = w - 4, b = Math.max(4, w - 10);
    push(a, 'dark', stripes(a, 2, 1)); push(a, 'dark', stripes(a, 2, 1)); push(a, 'dark', stripes(a, 2, 1)); push(a + 2, 'ledge'); // louvres
    push(b, 'dark', stripes(b, 3, 1)); push(b, 'dark', stripes(b, 3, 1)); push(b + 2, 'ledge'); // the upper plant room
    push(b - 2, 'part', stripes(b - 2, 4, 2).replace(/c/g, 'e')); // the fans' cowls
  } else if (top === 'mast') {
    const pw = w - 4; push(pw, 'dark'); push(pw, 'dark'); push(pw + 2, 'ledge'); // the ring deck
    push(6, 'dark'); push(6, 'dark'); push(8, 'ledge'); // the mast's foot
    for (let k = 0; out.length < Math.min(22, H * 0.4); k++) push(k % 4 === 2 ? (k > 8 ? 4 : 6) : 2, k % 4 === 2 ? 'ledge' : 'part'); // the antenna, crossbars
  } else if (top === 'pad') {
    const dw = w + 8; push(w - 4, 'dark'); push(w - 4, 'dark'); // the stem under the deck
    push(dw, 'part', stripes(dw, 3, 0).replace(/c/g, 'e').replace(/d/g, 'c')); // the deck's rim: chrome struts in the dark
    push(dw, 'deck'); // the pad
    push(6, 'dark'); push(8, 'ledge'); // the stair hut
  } else if (top === 'garden') {
    push(w, 'dark', stripes(w, 3, 1)); // the planters
    for (const [d, p, on] of [[0, 5, 4], [0, 5, 0], [2, 5, 2], [6, 4, 1]]) push(w - d, 'body', stripes(w - d, p, on)); // the canopy
  } else if (top === 'crown') {
    let cw = w; while (out.length < Math.min(20, Math.max(8, Math.round(w * 1.2))) - 6 && cw > 2) { push(cw, 'chrome', fins(cw)); push(cw, 'chrome', fins(cw)); cw -= 2; }
    for (let k = 0; k < 6; k++) push(2, 'part'); // the needle
  } else { // sign: a dark plinth, the logo's frame and face, its frame
    const sw = Math.min(6, Math.max(2, w - 8)), pw = sw + 4;
    push(w - 2, 'dark'); push(pw, 'part'); push(pw, 'dark', signRow(pw, sw, false)); push(pw, 'dark', signRow(pw, sw, true));
    push(pw, 'dark', signRow(pw, sw, true)); push(pw, 'dark', signRow(pw, sw, false)); push(pw - 4, 'part');
  }
  return out;
}
function glassTower(r, bw, H, top, foot = 6) {
  const out = [], push = (w, role, pat) => out.push(centred(bw, w, role, pat));
  const sets = bw >= 10 && H > 34 ? int(r, 1, 2) : bw >= 8 && H > 22 ? int(r, 0, 1) : 0;
  const breaks = sets === 2 ? [0.5 + 0.1 * r(), 0.78] : sets === 1 ? [0.55 + 0.2 * r()] : [];
  let w = bw;
  const tops = breaks.map(() => (w = Math.max(6, w - 2 * int(r, 1, 2))));
  const roof = roofOf(r, w, top, H), shaftH = Math.max(foot + 2, H - 1 - roof.length);
  w = bw;
  for (let i = 0; i < shaftH; i++) {
    const k = breaks.findIndex(b => Math.round(shaftH * b) === i);
    if (k >= 0 && i > foot) { push(w, 'chrome'); w = tops[k]; continue; }
    push(w, i > foot && (shaftH - i) % 16 === 0 ? 'ledge' : 'body'); // a plant floor every 16 rows
  }
  push(w + 2, 'chrome'); // the parapet
  for (const o of roof) push(o.w, o.role, o.pat);
  return out;
}

// The landmark (mid only): the rival corporation's tower. A tall glass shaft ribbed with fins, two setbacks, a crown
// band holding the logo, then a crown of chrome fins stepping in, and a needle with a light ledge.
function rival(bw, H) {
  const out = [], push = (w, role, pat) => out.push(centred(bw, w, role, pat));
  const ribs = w => Array.from({ length: w }, (_, i) => (i > 0 && i < w - 1 && i % 6 === 0 ? 'd' : 'c')).join('');
  let w = bw;
  for (let i = 0; i < 8; i++) push(w, 'body'); // the plain foot
  while (out.length < H * 0.5) push(w, 'body', ribs(w));
  push(w, 'chrome'); w -= 4;
  while (out.length < H * 0.68) push(w, 'body', ribs(w));
  push(w, 'chrome'); w -= 4;
  while (out.length < H * 0.76) push(w, 'body', ribs(w));
  // the crown band: a dark band, the logo on it
  const sw = 6;
  push(w + 2, 'chrome'); push(w, 'dark'); push(w, 'dark', signRow(w, sw, false));
  push(w, 'dark', signRow(w, sw, true)); push(w, 'dark', signRow(w, sw, true)); push(w, 'dark', signRow(w, sw, false));
  push(w, 'dark'); push(w + 2, 'chrome');
  // the crown: chrome fins stepping in two px every three rows
  let cw = w;
  while (out.length < H - 14 && cw > 4) { for (let k = 0; k < 3; k++) push(cw, 'chrome', fins(cw)); cw -= 2; }
  while (out.length < H - 3) push(2, 'part'); // the needle
  push(4, 'ledge'); push(2, 'part'); push(2, 'part');
  return out.slice(0, H);
}

// ---- painting ---------------------------------------------------------------------------------------------------------

const spansOf = (rows, x0, hz) => rows.map((o, i) => ({ ...o, y: hz - 1 - i, l: x0 + o.l, r: x0 + o.r, shaft: [x0 + o.l, x0 + o.r] }));

function paintTower(L, spans, ink, face) {
  for (const { y, l, r, role, pat, shaft } of spans) for (let x = l; x <= r; x++) {
    if (pat) {
      const p = pat[x - l];
      if (p === 'd') { L.set(x, y, ink.part); continue; }
      if (p === 'e') { L.set(x, y, ink.chrome); continue; }
      if (p === 'f') { L.set(x, y, 'f'); continue; }
    }
    let c = ink.body;
    if (role === 'chrome' || role === 'ledge' || role === 'deck' || role === 'part' || role === 'dark') c = ink[role];
    else if (x === shaft[0]) c = ink.lit;
    else if (x === shaft[1] && shaft[1] - shaft[0] >= 3) c = ink.dark;
    else if (!pat) face.set(`${x},${y}`, shaft[0]);
    L.set(x, y, c);
  }
}

// Windows: whole 2x2 cells on the even grid, on a tower's plain facade. A tower is ribbon glass (cells side by side:
// a band of glass every 4 rows) or punched (a cell every 4 px), odds p(y); a floor is sometimes dark whole.
function windows(L, r, face, W, H, p, ribbon) {
  const dark = new Set();
  for (let y = 0; y < H - 1; y += 4) for (let x = 0; x < W - 1; x += 2) {
    const l = face.get(`${x},${y}`);
    if (l === undefined) continue;
    const rib = ribbon.has(l);
    if (!rib && (((x - l) % 4) + 4) % 4 !== 2) continue;
    const floor = `${l},${y}`;
    if (!dark.has(floor) && r() < 0.12) dark.add(floor);
    if (dark.has(floor) || r() >= p(y) * (rib ? 1.3 : 1)) continue;
    const q = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
    if (q.every(([a, b]) => face.has(`${a},${b}`)) && L.get(x - 1, y) !== '.' && L.get(x + 2, y) !== '.') for (const [a, b] of q) L.set(a, b, 'w');
  }
}

// Towers left to right from x 2, each make(i) -> { rows, bw }, a gap of gap() between; none cut by the seam, then all
// shifted so the leftover splits evenly at the seam.
function layout(W, hz, make, gap) {
  const placed = [];
  for (let x = 3, i = 0; ; i++) {
    const s = make(i), spans = spansOf(s.rows, 0, hz);
    const lo = Math.min(...spans.map(o => o.l)), hi = Math.max(...spans.map(o => o.r));
    if (x + hi - lo > W - 4) break;
    placed.push({ ...s, x0: x - lo, ext: [x, x + hi - lo] });
    x += hi - lo + 1 + gap();
  }
  const shift = Math.floor((W - 4 - placed.at(-1).ext[1]) / 2);
  return placed.map(p => ({ ...p, x0: p.x0 + shift, ext: [p.ext[0] + shift, p.ext[1] + shift] }));
}

const even = (r, a, b) => 2 * int(r, a >> 1, b >> 1);

function city(name, seed) {
  const r = lcg(seed), [W, H] = SIZES[name], hz = HORIZON[name], ink = INK[name], L = new Layer(W, H);
  const face = new Map(), ribbon = new Set();
  // below the horizon: the lower floors in the band's shade; skybridges across it (they continue over the seam)
  L.fill(0, hz, W, H - hz, ink.band);
  if (ink.walk) for (let y = hz + 8; y < H - 2; y += int(r, 12, 20)) L.fill(0, y, W, 1, ink.walk);
  let make, gap;
  if (name === 'far') {
    make = () => { const bw = int(r, 3, 10), h = Math.min(hz - 6, Math.round(bw * (2.5 + 5 * r()))); return { bw, rows: glassTower(r, bw, Math.max(12, h), pick(r, ['flat', 'mast', 'crown', 'flat', 'mast']), 4) }; };
    gap = () => int(r, 2, 8);
  } else if (name === 'mid') {
    const at = 7; // the rival's tower's place in the row
    make = i => {
      if (i === at) return { bw: 30, rows: rival(30, hz - 4), landmark: true };
      const bw = even(r, 8, 22), h = Math.min(hz - 20, Math.round(bw * (2 + 2.6 * r())));
      return { bw, rows: glassTower(r, bw, Math.max(24, h), pick(r, ['mast', 'pad', 'crown', 'plant', 'garden', 'mast', 'crown', 'sign']), 8) };
    };
    gap = () => int(r, 3, 12);
  } else {
    make = i => {
      const top = ['pad', 'garden', 'plant', 'sign', 'mast', 'crown', 'garden', 'pad', 'plant', 'mast'][i % 10];
      const bw = top === 'crown' || top === 'mast' ? even(r, 12, 20) : even(r, 18, 34), h = top === 'mast' || top === 'crown' ? int(r, 40, 60) : int(r, 26, 44);
      return { bw, rows: glassTower(r, bw, h, top, 10) };
    };
    gap = () => int(r, 10, 34);
  }
  const placed = layout(W, hz, make, gap);
  for (const p of placed) {
    const spans = spansOf(p.rows, p.x0, hz);
    if (r() < 0.45) ribbon.add(spans[0].shaft[0]);
    paintTower(L, spans, ink, face);
    // the tower goes on down into the smog: its base width, the lit edge, a facade for windows
    const base = spans[0];
    for (let y = hz; y < H; y++) for (let x = base.shaft[0]; x <= base.shaft[1]; x++) {
      const c = x === base.shaft[0] ? ink.lit : x === base.shaft[1] && base.shaft[1] - base.shaft[0] >= 3 ? ink.dark : ink.body;
      if (L.get(x, y) === ink.walk && x !== base.shaft[0] && x !== base.shaft[1]) continue;
      L.set(x, y, c); if (c === ink.body) face.set(`${x},${y}`, base.shaft[0]);
    }
  }
  if (ink.walk) windows(L, r, face, W, H, y => (y >= hz ? 0.5 : y >= hz - 30 ? 0.5 : 0.3), ribbon);
  return L.rows();
}

// low: the smog under the roofs, the lower shafts sinking into it. Two shades; every pattern periodic in W.
function low(seed) {
  const r = lcg(seed), [W, H] = SIZES.low, L = new Layer(W, H);
  L.fill(0, 0, W, H, '1');
  for (let x = 4; x < W - 10;) { // shafts, square cut, dithered out in 2x2 cells as they sink
    const bw = int(r, 6, 18), d = int(r, 14, 46);
    for (let y = 0; y < d; y++) for (let c = 0; c < bw; c++) if (y < d * 0.55 || ((x + c) >> 1) % 2 === ((y >> 1) % 2)) L.set(x + c, y, '2');
    x += bw + int(r, 4, 16);
  }
  for (const [y0, amp, k] of [[20, 3, 3], [38, 4, 2], [55, 3, 6]]) for (let x = 0; x < W; x++) { // smog crests
    const e = y0 + Math.round(amp * Math.sin((2 * Math.PI * k * x) / W) + 2 * Math.sin((2 * Math.PI * 4 * k * x) / W));
    for (let y = e; y < e + 2; y++) L.set(x, y, '2');
    for (let y = e + 2; y < e + 8; y++) L.set(x, y, '1');
  }
  return L.rows();
}

export default () => ({ far: city('far', 0xc0a90), mid: city('mid', 0xc0a91), near: city('near', 0xc0a92), low: low(0xc0a93) });
