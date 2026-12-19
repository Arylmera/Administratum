// The base vista (ui/art/vista.*), phase 1: placeholder blocks to tune the horizons in every view, not the hive city
// (phase 2 draws that). Seeded, so every run writes the same bytes.
import { NAMES, SIZES, HORIZON, grid } from './kit.mjs';

// a fixed-seed LCG (Numerical Recipes constants): the same blocks on every run
const lcg = seed => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));

// The chars a layer may use for its stacks, and whether it has windows: far 1-2, mid 1-3 and w, near 1-4 and w, low 1-2.
const SHADES = { far: '12', mid: '123', near: '1234', low: '12' };
const WINDOWS = { mid: true, near: true };

function layer(name, seed) {
  const r = lcg(seed), [W, H] = SIZES[name], hz = HORIZON[name], shades = SHADES[name];
  const px = Array.from({ length: H }, (_, y) => Array.from({ length: W }, () => (y >= hz ? '1' : '.'))); // solid base: the seam rule
  const fill = (x0, y0, w, h, c) => { for (let y = Math.max(0, y0); y < Math.min(H, y0 + h); y++) for (let x = Math.max(0, x0); x < Math.min(W, x0 + w); x++) px[y][x] = c; };
  // Stacks: 14-60 rows tall above the horizon, side by side, none cut at the frame's edge (it tiles).
  const stacks = [];
  if (hz > 0) for (let x = int(r, 0, 6); ;) {
    const w = int(r, 12, 40);
    if (x + w > W) break;
    const h = Math.min(hz, int(r, 14, 60)), c = shades[int(r, 0, shades.length - 1)];
    fill(x, hz - h, w, h, c);
    stacks.push([x, hz - h, w, h]);
    x += w + int(r, 0, 8);
  }
  // mid: one spire to 100 rows, tapering in steps
  if (name === 'mid') {
    const cx = int(r, 120, W - 120);
    for (let k = 0; k < 5; k++) { const w = 18 - 4 * k, h = 20 * (k + 1); fill(cx - (w >> 1), hz - h, w, 20, shades[k % shades.length]); }
    fill(cx - 1, hz - 100, 2, 4, '3');
    stacks.push([cx - 9, hz - 40, 18, 40]);
  }
  // near: a gantry bar across the whole width (it continues over the seam), with posts
  if (name === 'near') {
    const y = hz - 70;
    fill(0, y, W, 4, '4');
    for (let x = 16; x < W; x += 96) fill(x, y + 4, 3, 66, '3');
  }
  // windows: 2x2 dots on a 4 px grid, about 6 % of a stack's face (a quarter of the cells, each a quarter lit)
  if (WINDOWS[name]) for (const [x0, y0, w, h] of stacks) {
    for (let y = y0 + 2; y + 2 <= y0 + h - 2; y += 4) for (let x = x0 + 2; x + 2 <= x0 + w - 2; x += 4) if (r() < 0.24) fill(x, y, 2, 2, 'w');
  }
  // low: the smog's top, banded
  if (name === 'low') for (let y = 0; y < H; y++) if ((y >> 3) % 2) for (let x = 0; x < W; x++) px[y][x] = '2';
  return grid(W, H, (x, y) => (px[y][x] === '.' ? null : px[y][x]));
}

export default () => Object.fromEntries(NAMES.map((n, i) => [n, layer(n, 0x5157a + i)]));
