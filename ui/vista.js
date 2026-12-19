// The vista, the world outside the hall (spec 2026-12-19-vista-design.md): its pure model, no DOM. The layers' pixels
// by world x (the corners and the margins blit them, vistaview.js), and the window glass's two-tone silhouette: each
// 'u' / 'v' glass pixel becomes a darker building shade ('U' / 'V') where the mid or near layer is opaque behind it,
// sampled in the wall's plane (art px: px along the wall, py down from the wall top), the layers' horizon on the
// windows' bottom row.
import { VISTA } from './sprites.js';
import { T, themed, rgb } from './theme.js';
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

// The vista shows: the Vista setting, and the theme resolves a vista (sprites.js VISTA, empty otherwise).
export const vistaOn = () => settings.backdrop === 'vista' && Object.keys(VISTA).length > 0;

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

// The window frame `win` placed with its left edge at wall px px0 (top at 2 * WIN_Y), its covered glass marked 'U' / 'V'.
// The same rows object for the same window, place, theme and layers (the sprite cache finds it by identity); `win`
// itself with no vista.
let glassCache = new WeakMap(), glassKey = [];
export function glassMap(win, px0) {
  if (!vistaOn()) return win;
  const key = [T.gen, VISTA.mid, VISTA.near];
  if (key.some((v, i) => v !== glassKey[i])) { glassCache = new WeakMap(); glassKey = key; }
  const byWin = glassCache.get(win) ?? glassCache.set(win, new Map()).get(win);
  if (!byWin.has(px0)) byWin.set(px0, win.map((row, j) => row.replace(/[uv]/g, (c, i) => (coverAt(px0 + i, 2 * WIN_Y + j) ? c.toUpperCase() : c))));
  return byWin.get(px0);
}

// The glass inks with the building shades: { ...windowDay|Night, U, V }, one object per light and theme.
const dark = hex => hexOf(mixRgb(rgb(hex), [0, 0, 0], GLASS_DARK));
const overOf = glass => ({ ...glass, U: dark(glass.u), V: dark(glass.v) });
const overDay = themed(t => overOf(t.ink.windowDay)), overNight = themed(t => overOf(t.ink.windowNight));
export const glassOver = day => (day ? overDay() : overNight());
