// Shared sizes and anchors for the vista, the world outside the hall (tools/vista_art.mjs; spec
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
