// Shared sizes, anchors and drawing helpers for the vista, the world outside the hall (tools/vista_art.mjs; spec
// docs/superpowers/specs/2026-12-19-vista-design.md). Its layers, back to front, in art px: widths coprime-ish and wider
// than a window period, so neighbouring windows never show the same crop. Frames are rows of layer chars: '1'..'4' the
// slots of ink.vistaDay / vistaNight, 'w' a window, '.' clear.
export const NAMES = ['far', 'mid', 'near', 'low'];
export const SIZES = { far: [416, 120], mid: [544, 140], near: [672, 160], low: [544, 72] };
// The row of each frame on the view's horizon (where the layer's base meets the smog): solid below it, so a layer tiles
// without a cut silhouette (the seam rule). Spires rise above it.
export const HORIZON = { far: 100, mid: 110, near: 124, low: 0 };
export const ANCHORS = Object.fromEntries(NAMES.map(n => [n, { horizon: HORIZON[n] }]));

export const grid = (w, h, f) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => f(x, y) ?? '.').join(''));

// a fixed-seed LCG (Numerical Recipes constants): the same drawing on every run
export const lcg = seed => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
export const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));
export const pick = (r, list) => list[Math.floor(r() * list.length)];

// A layer being drawn: W x H chars, '.' clear. x wraps (the layer tiles), y outside the frame is ignored.
export class Layer {
  constructor(W, H) { this.W = W; this.H = H; this.px = Array.from({ length: H }, () => Array(W).fill('.')); }
  get(x, y) { return y < 0 || y >= this.H ? '.' : this.px[y][((x % this.W) + this.W) % this.W]; }
  set(x, y, c) { if (y >= 0 && y < this.H) this.px[y][((x % this.W) + this.W) % this.W] = c; }
  fill(x0, y0, w, h, c) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.set(x, y, c); }
  rows() { return this.px.map(r => r.join('')); }
}

// A spire's silhouette from its widths, bottom row first, centred on a base of width bw at x0 (one span per row: the 3D
// view extrudes each row's span as a square tier). Returns { top, spans: [[y, l, r], ...] } and paints nothing.
export function silhouette(x0, bw, hz, widths) {
  const spans = widths.map((w, i) => { const l = x0 + Math.floor((bw - w) / 2); return [hz - 1 - i, l, l + w - 1]; });
  return { top: hz - widths.length, spans };
}
