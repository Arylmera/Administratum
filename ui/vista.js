// The vista, the world outside the hall (spec 2026-12-19-vista-design.md): its pure model, no DOM. The layers' pixels
// by world x (the corners and the margins blit them, vistaview.js), and the window glass's two-tone silhouette: each
// 'u' / 'v' glass pixel becomes a darker building shade ('U' / 'V') where the mid or near layer is opaque behind it,
// sampled in the wall's plane (art px: px along the wall, py down from the wall top), the layers' horizon on the
// windows' bottom row.
import { VISTA, SKY } from './sprites.js';
import { skyRgb, SKY_HAZE } from './artcheck.js';
import { T, rgb } from './theme.js';
import { WIN_Y, wallArt } from './wallart.js';
import { rnd } from './liveliness.js';
import { settings } from './settings.js';

// How far each layer fades toward the haze (far the most, near at least 0.25); the share of 'w' cells lit; how much
// darker a building is than the glass in front of it; how many layer tiles a cached strip spans (vistaview.js).
export const HAZE = { far: 0.7, mid: 0.45, near: 0.25, low: 0.5 };
export const LIT_SHARE = { day: 0.01, night: 0.02 };
export const GLASS_DARK = 0.45;
export const REPEATS = 3;
// The smoke ('s'): the haze mixed this far toward slot 2 (slot 1 where the ink has no 2), day and night.
export const SMOKE = 0.35;
// The sky (plan 2026-12-19-vista-landmarks.md part 2): one angular scale for every body, degrees per art px, so a body
// is the same size against the hall in 2D (px against the wall's width) and in 3D (degrees against the hall's angular
// width at the first view; vistasky.test.mjs gates the two). The stars: one per hashed STAR_CELL x STAR_CELL px cell
// (density, sprites.js SKY.stars, the share of cells), STAR_TILE px square tiles; in 3D the same cell is SKY_DEG *
// STAR_CELL degrees. The glass in front of a body: the glass mixed this far toward the body's mean colour.
export const SKY_DEG = 0.05;
export const STAR_CELL = 2, STAR_TILE = 256;
export const GLASS_SKY = 0.35;

// The vista shows: the Vista setting, and the theme resolves a vista (sprites.js VISTA, empty otherwise).
export const vistaOn = () => settings.backdrop === 'vista' && Object.keys(VISTA).length > 0;
// The window's glass inks for the hour: a world whose window paints a scene of its own (a sky, hills, a sun) may set
// ink.windowVistaDay / windowVistaNight, laid over windowDay / windowNight while the vista shows; Plates keeps the
// window's own inks (spec R2).
// ink.windowVistaGlass: the window's chars that paint its scene (a city in the glass) and turn to glass under the vista,
// coloured and covered as 'u' is (glassOf).
export const glassOf = c => (c === 'u' || c === 'v' ? c : vistaOn() && T.ink.windowVistaGlass?.includes(c) ? 'u' : null);
export const windowInk = day => {
  const ink = { ...(day ? T.ink.windowDay : T.ink.windowNight), ...(vistaOn() && (day ? T.ink.windowVistaDay : T.ink.windowVistaNight)) };
  if (vistaOn()) for (const c of T.ink.windowVistaGlass ?? '') ink[c] = ink.u;
  return ink;
};

const mod = (a, n) => ((a % n) + n) % n;
const mixRgb = (a, b, t) => a.map((v, k) => Math.round(v + (b[k] - v) * t));
const hexOf = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
// The smoke's colour by day or night, 0..255.
export const smokeOf = day => { const ink = day ? T.ink.vistaDay : T.ink.vistaNight; return mixRgb(rgb(ink.haze), rgb(ink[2] ?? ink[1]), SMOKE); };

// Layer `name`'s pixels for world x x0 .. x0 + w - 1 (the layer repeated), RGBA bytes: a slot in the day or night ink
// mixed toward its haze, a 'w' window lit (unhazed) by a hash of its 2x2 cell at the world x, else slot 1; an 'f' lit
// always (unhazed, no hash), an 's' the smoke (smokeOf); '.' clear.
export function layerImage(name, day, x0, w) {
  const { rows } = VISTA[name], W = rows[0].length, height = rows.length, data = new Uint8ClampedArray(4 * w * height);
  const ink = day ? T.ink.vistaDay : T.ink.vistaNight, haze = rgb(ink.haze), lit = rgb(ink.lit), share = LIT_SHARE[day ? 'day' : 'night'];
  const slot = {}, smoke = smokeOf(day);
  for (let y = 0; y < height; y++) for (let c = 0; c < w; c++) {
    const x = x0 + c, ch = rows[y][mod(x, W)];
    if (ch === '.' || ch === undefined) continue;
    const on = ch === 'f' || (ch === 'w' && rnd(`${name} ${day ? 'day' : 'night'} ${Math.floor(x / 2)} ${Math.floor(y / 2)}`) < share);
    const s = ch === 'w' ? '1' : ch, col = on ? lit : ch === 's' ? smoke : (slot[s] ??= mixRgb(rgb(ink[s]), haze, HAZE[name]));
    data.set([col[0], col[1], col[2], 255], 4 * (y * w + c));
  }
  return { width: w, height, data };
}

// Whether body b shows at this hour: its anchor's hours ("day" or "night", artcheck.js), absent both.
export const shownAt = (b, day) => !b.hours || b.hours === (day ? 'day' : 'night');
// A sky body's pixels (sprites.js SKY.bodies): each slot in the ink mixed toward its haze (artcheck.js skyRgb), RGBA;
// clear at an hour it does not show (shownAt), the same size.
export function bodyImage(body, day) {
  const { rows } = body, w = rows[0].length, h = rows.length, data = new Uint8ClampedArray(4 * w * h);
  const ink = day ? T.ink.vistaDay : T.ink.vistaNight, col = {};
  if (shownAt(body, day)) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = rows[y][x];
    if (c !== '.') data.set([...(col[c] ??= skyRgb(ink, c)), 255], 4 * (y * w + x));
  }
  return { width: w, height: h, data };
}
// The stars' colour: the ink's lit mixed toward its haze by SKY_HAZE (a body's mix), 0..255.
export const starRgb = day => { const ink = day ? T.ink.vistaDay : T.ink.vistaNight; return mixRgb(rgb(ink.lit), rgb(ink.haze), SKY_HAZE); };
// One STAR_TILE tile of stars (it repeats): a star on a cell's first px where the cell's hash is under the density.
export function starsImage(day) {
  const n = STAR_TILE, data = new Uint8ClampedArray(4 * n * n), c = starRgb(day), cells = n / STAR_CELL;
  if (SKY.stars > 0) for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    if (rnd(`star ${i} ${j}`) < SKY.stars) data.set([c[0], c[1], c[2], 255], 4 * (j * STAR_CELL * n + i * STAR_CELL));
  }
  return { width: n, height: n, data };
}
// Where body b is drawn in 2D, art px: its centre x * the scene's width W across, up above the horizon row Y; its top
// left corner. With a fit (the 39° view, vistaview.js skyFit: { x0, span, top, pad, roof }): x across span from x0 (b.x
// clamped to 0..1), the body inset so it stays inside the span, its top never above top; and its bottom clear of the
// hall's roofline by pad: a body too low for its place slides away from the peak along its side of the roof until it
// clears, and to the other side when its own has no room inside the span.
export const skyAt = (b, W, Y, fit = null) => {
  const w = b.rows[0].length, h = b.rows.length, y0 = Math.round(Y - b.up - h / 2);
  if (!fit) return { x: Math.round(b.x * W - w / 2), y: y0 };
  const { x0, span, roof } = fit, lo = x0, hi = x0 + span - w, y = Math.max(fit.top, y0);
  let x = Math.round(x0 + Math.min(1, Math.max(0, b.x)) * (span - w));
  const need = y + h + fit.pad - roof.y; // how far under the peak the roofline must be at the body's nearest edge
  if (need > 0) {
    const east = Math.ceil(roof.x + need / roof.east), west = Math.floor(roof.x - need / roof.west) - w;
    const onEast = x + w / 2 >= roof.x;
    x = onEast ? Math.max(x, east) : Math.min(x, west);
    if (x > hi || x < lo) x = onEast ? west : east; // no room on its side: the other side
  }
  return { x: Math.min(hi, Math.max(lo, x)), y };
};
// The body (its index in SKY.bodies) opaque at wall-plane art px (px, py), the hall's wall W art px wide, the horizon
// on the windows' bottom row; -1 none. The later body wins (drawn over).
export function skyBodyAt(px, py, W) {
  const Y = 2 * wallArt().winBottom;
  for (let i = SKY.bodies.length - 1; i >= 0; i--) {
    const b = SKY.bodies[i], at = skyAt(b, W, Y), row = b.rows[py - at.y], c = row?.[px - at.x];
    if (c && c !== '.') return i;
  }
  return -1;
}

// Whether mid or near is opaque at wall-plane art px (px, py): a building or a fire, not smoke.
export function coverAt(px, py) {
  const base = 2 * wallArt().winBottom;
  for (const name of ['mid', 'near']) {
    const L = VISTA[name], row = L?.rows[py - base + L.horizon];
    const ch = row?.[mod(px, row.length)];
    if (ch && ch !== '.' && ch !== 's') return true;
  }
  return false;
}

// The window frame `win` placed with its left edge at wall px px0 (top at 2 * WIN_Y), its covered glass marked 'U' / 'V',
// its glass in front of a sky body (and no building) 'Q' / 'R' (the wall W art px wide: skyBodyAt). The same rows
// object for the same window, place, theme, layers and sky (the sprite cache finds it by identity); `win` itself with
// no vista.
let glassCache = new WeakMap(), glassKey = [];
export function glassMap(win, px0, W = 0) {
  if (!vistaOn()) return win;
  const key = [T.gen, VISTA.mid, VISTA.near, SKY.bodies, W];
  if (key.some((v, i) => v !== glassKey[i])) { glassCache = new WeakMap(); glassKey = key; }
  const byWin = glassCache.get(win) ?? glassCache.set(win, new Map()).get(win);
  const sky = (px, py) => SKY.bodies.length && skyBodyAt(px, py, W) >= 0;
  if (!byWin.has(px0)) byWin.set(px0, win.map((row, j) => row.replace(/[^.]/g, (c, i) => { const g = glassOf(c); return !g ? c : coverAt(px0 + i, 2 * WIN_Y + j) ? g.toUpperCase() : sky(px0 + i, 2 * WIN_Y + j) ? (g === 'u' ? 'Q' : 'R') : g; })));
  return byWin.get(px0);
}

// The glass inks with the building shades and the sky's: { ...windowDay|Night, U, V, Q, R }, Q / R the glass mixed
// toward the mean colour of the bodies shown at that hour by GLASS_SKY (none with no body, the plain glass at an hour
// none shows); one object per light, theme and sky.
const dark = hex => hexOf(mixRgb(rgb(hex), [0, 0, 0], GLASS_DARK));
export function skyMean(day) {
  const ink = day ? T.ink.vistaDay : T.ink.vistaNight, sum = [0, 0, 0];
  let n = 0;
  for (const b of SKY.bodies.filter(b => shownAt(b, day))) for (const row of b.rows) for (const c of row) if (c !== '.') { skyRgb(ink, c).forEach((v, k) => (sum[k] += v)); n++; }
  return n ? sum.map(v => Math.round(v / n)) : null;
}
const overOf = (glass, day) => { const m = skyMean(day), sky = hex => hexOf(mixRgb(rgb(hex), m, GLASS_SKY));
  return { ...glass, U: dark(glass.u), V: dark(glass.v), ...(m ? { Q: sky(glass.u), R: sky(glass.v) } : SKY.bodies.length && { Q: glass.u, R: glass.v }) }; }; // no body at this hour: plain glass
const overs = new Map();
export const glassOver = day => {
  const key = `${T.id} ${T.gen} ${day}`, hit = overs.get(key);
  if (hit && hit.bodies === SKY.bodies) return hit.over;
  for (const k of overs.keys()) if (!k.startsWith(`${T.id} ${T.gen} `)) overs.delete(k); // another theme or generation
  const over = overOf(windowInk(day), day);
  overs.set(key, { bodies: SKY.bodies, over });
  return over;
};
