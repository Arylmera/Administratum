// The hall's view: today's Flat 3/4 (identity projection) or the 39° projection, switched live (Settings, adm.view).
// Floor model stays in logical px (x, y); a view only maps a floor/wall point to screen logical px (app.js places
// overlays and hit tests through it, scene39.js and isohall.js draw the 39° hall on the same projection).
//
// Mapping to the 3D world (art px, the trial's units): a floor point (x, y >= WALL) -> u = 2x, v = 2(y - WALL),
// z = 0; a point on the back wall band (x, y < WALL) -> u = 2x, v = 0, z = 2(WALL - y). WALL (logical px, the back
// wall's height, ui/layout.js) is a parameter here, defaulting to the real wall, so callers only pass it explicitly
// when they measure against a different one (the tests).
import { WALL as WALL_DEFAULT } from './layout.js';
export { WALL_DEFAULT };

export function floorToWorld(x, y, WALL = WALL_DEFAULT) {
  return y >= WALL ? [2 * x, 2 * (y - WALL), 0] : [2 * x, 0, 2 * (WALL - y)];
}

// The 39° projection (exact, from the trial): horizontal rotation 39°, back wall receding 3:1, side wall 2:1 (iso.js).
import { P39, TAN39 as K } from './iso.js'; // K: the continuous inverse of P39 for floor points (z = 0), toFloor
export { P39 };

// column: the desktop column ('vstrip', column.js), a strip kind: view.strip is true in it too, so every strip
// behaviour (no lighting, outlines, click-through, a puff for a compaction) comes with it.
// three: the 3D view (hall3d.js), on the 39° view's layout and hall: mode stays '39' under it.
// hd: the 3D view in fine models (hd/hall.js), three on under it: the same layout, camera and picks.
// anime: the HD view drawn as an animated film, hd on under it: models, hall and skies of its own (hd/hall.js anime).
export const view = { mode: 'flat', strip: false, column: false, three: false, hd: false, anime: false };
export const viewName = () => (view.column ? 'vstrip' : view.strip ? 'strip' : view.anime ? 'anime' : view.hd ? 'hd' : view.three ? '3d' : view.mode);
export const hallView = name => (name === '39' || name === '3d' || name === 'hd' || name === 'anime' ? name : 'flat');
const on39 = name => name !== 'flat' && hallView(name) === name; // laid out on the 39° projection: 2.5D and the 3D views (view.three)
export const stripKind = name => name === 'strip' || name === 'vstrip';
const listeners = new Set();
export const onView = fn => { listeners.add(fn); return () => listeners.delete(fn); };
// mode: 'flat' | '39' | '3d' | 'hd' | 'anime' | 'strip' | 'vstrip' (adm.view). The strip and the column are window modes drawn with the flat projection.
export function setView(mode) {
  const next = stripKind(mode) ? mode : hallView(mode), prev = viewName();
  if (next === prev) return;
  view.strip = stripKind(next);
  view.column = next === 'vstrip';
  view.anime = next === 'anime';
  view.hd = next === 'hd' || view.anime;
  view.three = next === '3d' || view.hd;
  view.mode = view.three ? '39' : hallView(next);
  for (const f of listeners) f(next, prev);
}

// 39 mode only: the logical-px offset so the hall's whole projected bounding box starts at (0, 0) (sceneSize sets
// it for the current hall; toScreen/toFloor read it back). Flat mode needs none (identity).
let off = { x: 0, y: 0 };

// The canvas size each view needs for a hall (hallOf()'s {w, h, ...}, in logical px): flat is the hall's own size;
// 39 is the projected bounding box of the whole hall (floor + the back wall band up to WALL), which also refreshes
// the offset toScreen/toFloor use. P39's X is affine in u and monotonic in w(v); its Y is monotonic in u, w(v) and
// z; so the extremes over the hall's rectangle land on these 6 points (the wall top, the wall foot/floor top, and
// the floor's far edge), no need to scan every pixel.
export function sceneSize(hall, WALL = WALL_DEFAULT) {
  if (view.mode !== '39') return { w: hall.w, h: hall.h };
  const corners = [[0, 0], [hall.w, 0], [0, WALL], [hall.w, WALL], [0, hall.h], [hall.w, hall.h]];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of corners) {
    const [X, Y] = P39(...floorToWorld(x, y, WALL));
    if (X < minX) minX = X; if (X > maxX) maxX = X;
    if (Y < minY) minY = Y; if (Y > maxY) maxY = Y;
  }
  off = { x: -minX / 2, y: -minY / 2 };
  return { w: Math.ceil((maxX - minX) / 2), h: Math.ceil((maxY - minY) / 2) };
}

// A floor/wall point (plus z: extra height above the floor, in logical px) to screen logical px. Flat: identity
// (today's look, z unused). 39: through P39 in art px (u = 2x etc.), halved back to logical px, with the scene's
// offset (sceneSize) so the hall sits at non-negative coordinates.
export function toScreen(x, y, z = 0, WALL = WALL_DEFAULT) {
  if (view.mode !== '39') return [x, y];
  const [u, v, zw] = floorToWorld(x, y, WALL);
  const [X, Y] = P39(u, v, zw + 2 * z);
  return [X / 2 + off.x, Y / 2 + off.y];
}

// Inverse of toScreen for a floor point (z = 0): flat is identity; 39 solves P39's continuous form (its floors
// round to the nearest art px, so this lands within one logical px of the true floor point). mode: the view to
// invert, by default the current one (a view switch inverts the one it leaves; the 39 offset is still its own). The 3D
// views keep the 2.5D stage under them: they invert as it does.
export function toFloor(sx, sy, WALL = WALL_DEFAULT, mode = view.mode) {
  if (!on39(mode)) return [sx, sy];
  const X = 2 * (sx - off.x), Y = 2 * (sy - off.y);
  const v = (Y - X / 3) * 6 / (5 * K), u = X + K * v;
  return [Math.round(u / 2), Math.round(v / 2 + WALL)];
}
