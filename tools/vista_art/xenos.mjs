// Ordo Xenos's vista (ui/art/xenos/vista.*): the ruins of a dead xenos city under two moons (spec
// docs/superpowers/specs/2026-12-19-vista-design.md, phase 2 D18, D19 row C). Nothing human or gothic: ribbed spires
// that taper on a curve, horns curving to one side, the two halves of broken arches leaning at each other, crystal
// shards, bulbs on stalks; strange growth (spore stalks, pods, tendrils) with a few bioluminescent points ('f'); on mid
// only, the landmark: a great ruined spire, ribbed, a webbed fin up one side, its crown broken. The 3D view extrudes
// far, mid and near into towers (ui/art.test.mjs towersOf): every structure a separate run above the horizon, 2 clear
// columns apart, on one base, one span per row (a gap inside a row is painted dark, never cut out). Apertures ('w') are
// whole 2x2 cells on the even grid. The sky: two moons in slot 5 (a lighter slot of the vista inks, docs/theme-packs.md
// "The sky") and sparse stars. Seeded, so every run writes the same bytes.
// Helpers spansOf, windows and layout follow tools/vista_art/forge.mjs (paint and the silhouettes are this world's).
import { SIZES, HORIZON, lcg, int, Layer } from './kit.mjs';

// The chars of each part, per layer: far and low two shades and no window, mid and near four.
const INK = {
  far: { body: '1', lit: '2', dark: '1', rib: '2', crest: '2', band: '1', web: '1', glow: '2' },
  mid: { body: '2', lit: '3', dark: '1', rib: '3', crest: '4', band: '1', web: '1', glow: 'f' },
  near: { body: '3', lit: '4', dark: '2', rib: '4', crest: '4', band: '1', web: '2', glow: 'f' },
};

// ---- silhouettes: rows bottom up, each { l, r, role } relative to the base (0 .. bw-1) ---------------------------------
// roles: 'body' (takes apertures), 'rib', 'crest', 'dark', 'web' (a membrane, dark), 'shard' (a crystal: a lit facet
// and a dark one), 'glow' (always lit), or a pattern { pat } per pixel ('b' body, 'r' rib, 'd' dark, 'g' glow, 'c' crest).

const span = (c, w, role) => { const l = Math.round(c - (w - 1) / 2); return { l, r: l + Math.max(1, w) - 1, role }; };

// A ribbed spire: a slight swell low down, tapering on a curve to a needle, a rib every few rows; it may lean.
function ribbed(r, bw, H, lean = 0) {
  const out = [], step = int(r, 5, 8), swell = 0.15 + 0.15 * r();
  for (let i = 0; i < H; i++) {
    const t = i / (H - 1), k = (1 - t) ** 0.8 * (1 + swell * Math.sin(Math.PI * Math.min(1, t * 2.5)));
    let w = Math.max(1, Math.round(bw * k)); if (t > 0.92) w = Math.min(w, 2);
    const c = (bw - 1) / 2 + lean * bw * t * t;
    out.push(span(c, i % step === step - 1 && w > 3 ? w + 2 : w, i % step === step - 1 && w > 3 ? 'rib' : 'body'));
  }
  return out;
}

// A horn: a broad root curving to one side into a point, ribbed on its back.
function horn(r, bw, H, side) {
  const out = [], step = int(r, 4, 6);
  for (let i = 0; i < H; i++) {
    const t = i / (H - 1), w = Math.max(1, Math.round(bw * (1 - t) ** 1.1 + (t < 0.97 ? 1 : 0)));
    const c = (bw - 1) / 2 + side * bw * 1.1 * t ** 2.2;
    out.push(span(c, w, i % step === step - 1 && w > 3 ? 'rib' : 'body'));
  }
  return out;
}

// One half of a broken arch: a leg rising straight, then curving over toward the other half (side), snapped off at
// `snap` of its height (the far half breaks low, so the pair never closes into a pointed arch). The curve moves at most
// 1.6 columns a row, so each row overlaps the one under it (no floating step in 3D).
function archHalf(r, bw, H0, side, snap = 1) {
  const H = Math.max(8, Math.round(H0 * snap));
  const out = [], bend = Math.round(H0 * 0.5), reach = Math.round((H0 - bend) * 0.8);
  for (let i = 0; i < H; i++) {
    const t = i < bend ? 0 : (i - bend) / (H0 - bend), w = Math.max(4, Math.round(bw * (1 - 0.3 * t)));
    const c = (bw - 1) / 2 + side * reach * t * t;
    out.push(span(c, w, i % 6 === 5 ? 'rib' : 'body'));
  }
  // the break: the last rows jagged, stepping down away from the gap
  for (let k = 1; k <= 3; k++) { const o = out[H - k], cut = k; if (side > 0) o.l += cut; else o.r -= cut; if (o.r < o.l) o.r = o.l; }
  return out;
}

// A crystal shard: straight sides, then a long point; one facet lit, the other dark.
function shard(r, bw, H, lean = 0) {
  const out = [], top = Math.round(H * (0.45 + 0.2 * r()));
  for (let i = 0; i < H; i++) {
    const w = i < top ? bw : Math.max(1, Math.round(bw * (1 - (i - top) / (H - top))));
    out.push(span((bw - 1) / 2 + lean * (i / H) * bw * 0.5, w, 'shard'));
  }
  return out;
}

// A bulb on a stalk: a ribbed stalk, a swollen pod with dark slits and one glowing eye, a short tip.
function bulb(r, bw, H, eye) {
  const out = [], sw = Math.max(2, Math.round(bw / 3)), pod = Math.min(H - 4, Math.round(bw * 1.4)), stalk = H - pod - 3;
  for (let i = 0; i < stalk; i++) out.push(span((bw - 1) / 2, i < 3 ? sw + 2 : sw, i % 7 === 6 ? 'rib' : 'body'));
  for (let j = 0; j < pod; j++) {
    const t = (j + 0.5) / pod, w = Math.max(2, Math.round(bw * Math.sin(Math.PI * t) ** 0.7));
    const pat = Array.from({ length: w }, (_, x) => (x > 0 && x < w - 1 && (x - Math.floor(w / 2)) % 3 === 0 ? 'd' : 'b'));
    if (eye && Math.abs(j - Math.round(pod * 0.45)) <= 0 && w >= 4) pat[Math.floor(w / 2)] = 'g';
    out.push({ ...span((bw - 1) / 2, w, 'body'), pat: pat.join('') });
  }
  out.push(span((bw - 1) / 2, 2, 'crest'), span((bw - 1) / 2, 2, 'crest'), span((bw - 1) / 2, 1, 'crest'));
  return out;
}

// A spore stalk (growth, near): thin and wavering, pods swelling along it, a glowing seed at its tip.
function stalk(r, H, glow) {
  const out = [], ph = r() * 6, amp = 1 + r() * 2;
  for (let i = 0; i < H; i++) {
    const c = 2 + Math.round(amp * Math.sin(ph + i / 9)), pod = i > 8 && i % 13 === 0;
    out.push(span(c, i < 3 ? 6 : pod ? 4 : 2, pod ? 'rib' : 'body'));
  }
  out.push(span(2 + Math.round(amp * Math.sin(ph + H / 9)), 4, 'body'));
  out.push({ ...span(2 + Math.round(amp * Math.sin(ph + H / 9)), 4, 'body'), pat: glow ? 'bggb' : 'bccb' });
  out.push(span(2 + Math.round(amp * Math.sin(ph + H / 9)), 2, 'crest'));
  return out;
}

// A ruin wrapped in growth (near): a ribbed stump, its top broken, a tendril winding up its face (painted, not cut).
function overgrown(r, bw, H) {
  const out = ribbed(r, bw, H, 0).map((o, i) => ({ ...o, vine: true, i }));
  const jag = int(r, 6, 12); // the broken top: one side lower
  for (let k = 1; k <= jag && k < out.length; k++) { const o = out[out.length - k]; o.r -= Math.ceil((jag - k + 1) / 2); if (o.r < o.l) o.r = o.l; }
  return out;
}

// The landmark (mid only): the great ruined spire. Clawed roots, a ribbed shaft swelling at a collar of apertures, a
// webbed fin up one side (its membrane dark, one span with the shaft), the crown broken into a stub and one needle,
// bioluminescent points along the ribs.
function greatSpire(bw, H) {
  const out = [], c0 = (bw - 1) / 2, rootH = Math.round(H * 0.14), collar = Math.round(H * 0.46), crown = Math.round(H * 0.84);
  const shaftW = i => {
    const t = i / H;
    if (i < rootH) return bw - 2 * Math.floor(((bw - 16) / 2) * (i / rootH) ** 0.6); // the roots, clawing into the mist
    return Math.max(4, Math.round(16 * (1 - 0.55 * t) + 6 * Math.exp(-(((i - collar) / 7) ** 2)))); // the collar swell
  };
  for (let i = 0; i < H; i++) {
    let w = shaftW(i), c = c0, role = (i - rootH) % 6 === 5 ? 'rib' : 'body';
    if (i >= crown) { // the broken crown: the left of the shaft snapped short, one needle leaning on
      const t = (i - crown) / (H - crown);
      w = Math.max(1, Math.round(w * (1 - t) * 0.6)); c = c0 + 3 + 3 * t; role = 'body';
    }
    let { l, r: rr } = span(c, role === 'rib' ? w + 2 : w, role);
    // the fin: from just over the roots to the crown, a curved blade on the right, the web between it and the shaft dark
    let fin = null;
    if (i > rootH + 4 && i < crown + 6) {
      const t = (i - rootH - 4) / (crown + 6 - rootH - 4), reach = Math.round(13 * Math.sin(Math.PI * t ** 0.8));
      if (reach > 0) fin = [rr + 1, rr + reach];
    }
    if (i < rootH && i % 3 === 0) role = 'root';
    const o = { l, r: fin ? fin[1] : rr, role, shaft: [l, rr] };
    if (fin) o.fin = fin;
    out.push(o);
  }
  return out;
}

// ---- painting ---------------------------------------------------------------------------------------------------------

// Rows (bottom up, relative to the base) to absolute spans at x0 over the horizon hz.
const spansOf = (rows, x0, hz) => rows.map((o, i) => ({ ...o, y: hz - 1 - i, l: x0 + o.l, r: x0 + o.r,
  shaft: o.shaft ? [x0 + o.shaft[0], x0 + o.shaft[1]] : [x0 + o.l, x0 + o.r], fin: o.fin && [x0 + o.fin[0], x0 + o.fin[1]] }));

function paint(L, spans, ink, face, glows) {
  for (const s of spans) {
    const { y, l, r, role, pat, shaft, fin } = s;
    for (let x = l; x <= r; x++) {
      if (pat) {
        const k = pat[x - l], c = { b: x === l ? ink.lit : ink.body, d: ink.dark, r: ink.rib, c: ink.crest, g: ink.glow }[k];
        if (k === 'g') glows.push([x, y]);
        L.set(x, y, c); continue;
      }
      let c = ink.body;
      if (fin && x >= fin[0]) c = x === fin[1] || x === fin[1] - 1 ? ink.rib : (x + y) % 4 === 0 ? ink.dark : ink.web; // blade edge, webbing
      else if (role === 'shard') c = (x - l) * 2 < (r - l + 1) - (y % 2) ? ink.lit : ink.dark;
      else if (role === 'rib') c = x === l || x === r ? ink.dark : ink.rib;
      else if (role === 'crest') c = ink.crest;
      else if (role === 'dark') c = ink.dark;
      else if (role === 'root') c = (x - l) % 4 === 0 ? ink.dark : ink.body;
      else if (x === shaft[0]) c = ink.lit;
      else if (x === shaft[1] && shaft[1] - shaft[0] >= 3) c = ink.dark;
      else if (role === 'body') face.set(`${x},${y}`, shaft[0]);
      L.set(x, y, c);
    }
    // a tendril winding up the face of an overgrown ruin
    if (s.vine && r - l >= 5) { const vx = l + 1 + Math.round(((r - l - 2) / 2) * (1 + Math.sin(y / 4))); L.set(vx, y, ink.dark); face.delete(`${vx},${y}`); face.delete(`${vx - 1},${y}`); }
  }
}

// Apertures: whole 2x2 cells on the even grid, on a face, sparse and irregular (no rows of floors: these were not
// built by men), odds p(y).
function apertures(L, r, face, W, H, p) {
  for (let y = 0; y < H - 1; y += 2) for (let x = 0; x < W - 1; x += 2) {
    if (face.get(`${x},${y}`) === undefined || r() >= p(y)) continue;
    const cell = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
    if (cell.every(([a, b]) => face.has(`${a},${b}`)) && L.get(x - 1, y) !== '.' && L.get(x + 2, y) !== '.'
      && L.get(x - 1, y) !== 'w' && L.get(x + 2, y) !== 'w') for (const [a, b] of cell) { L.set(a, b, 'w'); face.delete(`${a},${b}`); }
  }
}

// Structures left to right from x 2, each `make(i)` -> { rows, bw, gap? }, a gap of `gap()` after (or the
// structure's own); none cut by the seam, then all shifted so the leftover splits evenly at the seam.
function layout(W, hz, make, gap) {
  const placed = [];
  for (let x = 2, i = 0; ; i++) {
    const s = make(i), spans = spansOf(s.rows, 0, hz);
    const lo = Math.min(...spans.map(o => o.l)), hi = Math.max(...spans.map(o => o.r));
    if (x + hi - lo > W - 3) break;
    placed.push({ ...s, x0: x - lo });
    x += hi - lo + 1 + (s.gap ?? gap());
  }
  const last = placed.at(-1), lastHi = Math.max(...spansOf(last.rows, last.x0, hz).map(o => o.r));
  const shift = Math.floor((W - 3 - lastHi) / 2);
  return placed.map(p => ({ ...p, x0: p.x0 + shift }));
}

function world(name, seed) {
  const r = lcg(seed), [W, H] = SIZES[name], hz = HORIZON[name], ink = INK[name], L = new Layer(W, H), face = new Map();
  const maxH = hz - 4, glows = [];
  L.fill(0, hz, W, H - hz, ink.band);
  const side = () => (r() < 0.5 ? 1 : -1);
  let make, gap;
  // an arch: the left half's own gap is the space between the two tips (layout measures from the farthest columns, the
  // tips), 3 to 5 columns
  const archPair = (bw, h) => ({ bw, rows: archHalf(r, bw, h, 1), arch: { bw, h, g: int(r, 3, 5) } });
  const archRight = p => ({ bw: p.bw, rows: archHalf(r, p.bw, p.h, -1, 0.5 + 0.2 * r()) });
  if (name === 'far') {
    make = () => {
      const k = r();
      if (k < 0.35) { const bw = int(r, 3, 6); return { bw, rows: shard(r, bw, Math.min(maxH, int(r, 30, 80)), r() - 0.5) }; }
      if (k < 0.7) { const bw = int(r, 6, 12); return { bw, rows: ribbed(r, bw, Math.min(maxH, int(r, 40, 92)), (r() - 0.5) * 0.6) }; }
      if (k < 0.85) { const bw = int(r, 6, 10); return { bw, rows: horn(r, bw, Math.min(maxH, int(r, 30, 60)), side()) }; }
      const bw = int(r, 8, 12); return { bw, rows: bulb(r, bw, Math.min(maxH, int(r, 30, 56)), false) };
    };
    gap = () => int(r, 2, 9);
  } else if (name === 'mid') {
    const at = 5;
    let pending = null, spire = false;
    make = i => {
      if (pending) { const p = pending; pending = null; return archRight(p); }
      if (i >= at && !spire) { spire = true; return { bw: 44, rows: greatSpire(44, maxH) }; }
      const k = r();
      if (k < 0.3) { const bw = int(r, 8, 14); return { bw, rows: ribbed(r, bw, Math.min(maxH - 14, int(r, 50, 92)), (r() - 0.5) * 0.5) }; }
      if (k < 0.48) { const bw = int(r, 10, 16); return { bw, rows: horn(r, bw, Math.min(maxH, int(r, 44, 80)), side()) }; }
      if (k < 0.64) { const bw = int(r, 6, 8), h = Math.min(maxH, int(r, 44, 70)), a = archPair(bw, h); pending = a.arch; return { ...a, gap: a.arch.g + Math.round((h - Math.round(h * 0.5)) * 0.3) }; }
      if (k < 0.8) { const bw = int(r, 4, 8); return { bw, rows: shard(r, bw, Math.min(maxH, int(r, 40, 76)), r() - 0.5) }; }
      const bw = int(r, 12, 18); return { bw, rows: bulb(r, bw, Math.min(maxH - 14, int(r, 46, 80)), r() < 0.5) };
    };
    gap = () => int(r, 3, 9);
  } else {
    let pending = null;
    make = i => {
      if (pending) { const p = pending; pending = null; return archRight(p); }
      const k = i % 5;
      if (k === 0 || k === 3) return { bw: 6, rows: stalk(r, Math.min(maxH, int(r, 60, 112)), r() < 0.6) };
      if (k === 1) { const bw = int(r, 14, 20); return { bw, rows: overgrown(r, bw, Math.min(maxH, int(r, 60, 96))) }; }
      if (k === 2) { const bw = int(r, 14, 18); return { bw, rows: bulb(r, bw, Math.min(maxH, int(r, 70, 110)), true) }; }
      const bw = int(r, 6, 9); return { bw, rows: shard(r, bw, Math.min(maxH, int(r, 70, 116)), side() * 0.5) };
    };
    gap = () => int(r, 14, 34);
  }
  const placed = layout(W, hz, make, gap);
  for (const p of placed) {
    const spans = spansOf(p.rows, p.x0, hz);
    paint(L, spans, ink, face, glows);
    // its base continues down into the mist: lit edge, a face for apertures (mid, near)
    const [a, b] = spans[0].shaft;
    for (let y = hz; y < H; y++) for (let x = a; x <= b; x++) {
      const c = x === a ? ink.lit : ink.body;
      L.set(x, y, c); if (c === ink.body && name !== 'far') face.set(`${x},${y}`, a);
    }
  }
  if (name === 'near') roots(L, r, W, hz, H, ink);
  if (name !== 'far') apertures(L, r, face, W, H, y => (y >= hz ? 0.05 : y >= hz - 24 ? 0.09 : 0.04));
  return L.rows();
}

// near, below the horizon: roots and tendrils snaking along the band, across the seam (the band is solid, so it holds).
function roots(L, r, W, hz, H, ink) {
  for (const [y0, amp, k] of [[hz + 6, 3, 3], [hz + 18, 4, 5], [hz + 29, 2, 7]]) for (let x = 0; x < W; x++) {
    const y = y0 + Math.round(amp * Math.sin((2 * Math.PI * k * x) / W) + Math.sin((2 * Math.PI * 4 * k * x) / W));
    L.set(x, y, ink.dark); L.set(x, y + 1, ink.web);
  }
}

// low: a mist sea over a field of fungal caps and crystal outcrops sinking into it. Two shades; every pattern
// periodic in W.
function low(seed) {
  const r = lcg(seed), [W, H] = SIZES.low, L = new Layer(W, H);
  L.fill(0, 0, W, H, '1');
  for (let x = 8; x < W - 24;) {
    if (r() < 0.6) { // a fungal cap on a short stem, dithered as it sinks
      const hw = int(r, 6, 14), top = int(r, 3, 16), ch = Math.max(3, Math.round(hw * 0.45));
      for (let c = -hw; c <= hw; c++) {
        const e = top + Math.round(ch * (c / hw) ** 2);
        for (let y = e; y < top + ch + 1; y++) L.set(x + c, y, '2');
      }
      for (let y = top + ch + 1; y < Math.min(H, top + ch + 20); y++) for (let c = -1; c <= 1; c++) if (y < top + ch + 8 || ((x + c + y) & 1)) L.set(x + c, y, '2');
      x += 2 * hw + int(r, 4, 16);
    } else { // a crystal outcrop: two or three points
      const n = int(r, 2, 3), base = int(r, 10, 22);
      for (let k = 0; k < n; k++) {
        const h = int(r, 6, 16), w = int(r, 2, 4), cx = x + k * (w + 2);
        for (let y = 0; y < h; y++) { const ww = Math.max(1, Math.round(w * (y / h) + 0.5)); for (let c = 0; c < ww; c++) L.set(cx + c - Math.floor(ww / 2), base - h + y, '2'); }
        for (let y = base; y < base + 10; y++) if ((cx + y) & 1) L.set(cx, y, '2');
      }
      x += n * 6 + int(r, 8, 20);
    }
  }
  for (const [y0, amp, k] of [[30, 3, 4], [46, 3, 3], [62, 2, 6]]) for (let x = 0; x < W; x++) { // mist crests
    const e = y0 + Math.round(amp * Math.sin((2 * Math.PI * k * x) / W) + 1.5 * Math.sin((2 * Math.PI * 5 * k * x) / W));
    for (let y = e; y < e + 2; y++) L.set(x, y, '2');
    for (let y = e + 2; y < e + 6; y++) L.set(x, y, '1');
  }
  return L.rows();
}

// ---- the sky: two moons in the lighter slots 5 (bone pale) and 6 (pale green); a crater a step darker, the shadowed
// side in slot 3 ---------------------------------------------------------------------------------------------------------

function moon(R, seed, phase, body, spot) {
  const r = lcg(seed), d = 2 * R + 1, craters = [];
  for (let k = 0; k < Math.round(R / 2.5); k++) craters.push([int(r, -R + 3, R - 3), int(r, -R + 3, R - 3), 1 + r() * R * 0.22]);
  return Array.from({ length: d }, (_, j) => Array.from({ length: d }, (_, i) => {
    const x = i - R, y = j - R, q = Math.hypot(x, y);
    if (q > R + 0.3) return '.';
    if (phase && Math.hypot(x - phase * R, y + 0.25 * R) < R * 0.95) return '3'; // the shadowed side: a crescent lit
    if (craters.some(([cx, cy, cr]) => Math.hypot(x - cx, y - cy) <= cr)) return spot;
    return body;
  }).join(''));
}

export const sky = {
  frames: { 'sky moon-pale': moon(22, 0x5e1e, 0, '5', '6'), 'sky moon-green': moon(10, 0x5e2e, -0.8, '6', '4') },
  anchors: {
    'sky moon-pale': { x: 0.72, up: 118, az: 35, el: 12 },
    'sky moon-green': { x: 0.2, up: 150, az: 320, el: 15 },
    stars: { density: 0.0016 },
  },
};

export default () => ({ far: world('far', 0x5e101), mid: world('mid', 0x5e102), near: world('near', 0x5e103), low: low(0x5e104) });
