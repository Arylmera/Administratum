// The vista's canvas side (spec 2026-12-19-vista-design.md): the layers as cached strips, and the 39° corners baked
// under the hall. vista.js is the pure model; this draws it. The corners are their own canvas on background()'s cache
// entry (app.js, back.vista): the frame cuts the scene to the hall's shape, then lays them under it (cutToHall), so the
// darkness pass never reaches them and the night vista is drawn complete by its own inks.
import { VISTA, RES } from './sprites.js';
import { T } from './theme.js';
import { toScreen } from './view.js';
import { layerImage, REPEATS } from './vista.js';

// The corners' horizon this far down the north wall's drop (tuned on the placeholders); the sky's gradient height
// above it and the depths' below it, in logical px; the hall's drop shadow.
export const HORIZON_DROP = 0.4;
export const SKY_H = 120;
export const DEPTH_AT = 60;
const SHADOW = { blur: 8, down: 6, color: 'rgba(0, 0, 0, 0.55)' };
const LAYERS = ['far', 'mid', 'near', 'low'];

// Layer `name` REPEATS widths wide (each tile lit by its own world x, vista.js layerImage), one canvas per theme,
// generation, layer and light.
const strips = new Map();
export function strip(name, day) {
  const L = VISTA[name], key = `${T.id} ${T.gen} ${name} ${day}`, hit = strips.get(key);
  if (hit && hit.L === L) return hit.cv;
  if (strips.size > 16) strips.clear();
  const src = layerImage(name, day, 0, REPEATS * L.rows[0].length);
  const cv = document.createElement('canvas');
  cv.width = src.width; cv.height = src.height;
  const g = cv.getContext('2d'), img = g.createImageData(src.width, src.height);
  img.data.set(src.data);
  g.putImageData(img, 0, 0);
  strips.set(key, { L, cv });
  return cv;
}

// The corners' one horizontal horizon, in logical px: HORIZON_DROP down from the NW wall top to the NE one. Reads the
// 39° offset: call after sceneSize(hall).
export function cornerHorizon(hall) {
  const y0 = toScreen(0, 0)[1], y1 = toScreen(hall.w, 0)[1];
  return y0 + (y1 - y0) * HORIZON_DROP;
}

// The corners for the 39° hall `h39` (isohall.js buildHall39) on a scene S (logical px), in art px: the sky above the
// horizon, the depths below it, the layers far to low with their horizon row on it, the hall's soft drop shadow.
export function bakeCorners(S, hall, h39, day) {
  const c = document.createElement('canvas');
  c.width = S.w * RES; c.height = S.h * RES;
  const g = c.getContext('2d'), ink = day ? T.ink.vistaDay : T.ink.vistaNight, Y = Math.round(cornerHorizon(hall) * RES);
  g.imageSmoothingEnabled = false;
  const sky = g.createLinearGradient(0, Y - SKY_H * RES, 0, Y);
  sky.addColorStop(0, ink.sky[0]); sky.addColorStop(1, ink.sky[1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, c.width, Y);
  const deep = g.createLinearGradient(0, Y, 0, Y + DEPTH_AT * RES);
  deep.addColorStop(0, ink.haze); deep.addColorStop(1, ink.deep);
  g.fillStyle = deep;
  g.fillRect(0, Y, c.width, c.height - Y);
  for (const name of LAYERS) {
    if (!VISTA[name]) continue;
    const s = strip(name, day), y = Y - VISTA[name].horizon;
    for (let x = 0; x < c.width; x += s.width) g.drawImage(s, x, y);
  }
  // the shadow alone: the silhouette off the canvas, its shadow offset back onto the hall (no ctx.filter: WebKit)
  g.shadowColor = SHADOW.color;
  g.shadowBlur = SHADOW.blur * RES;
  g.shadowOffsetX = c.width;
  g.shadowOffsetY = SHADOW.down * RES;
  g.drawImage(h39.canvas, -c.width, 0);
  return c;
}

// The frame's cut (app.js frame(), g in logical px): only the hall's shape kept, then the corners under it.
export function cutToHall(g, back, S) {
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(back, 0, 0, S.w, S.h);
  if (back.vista) {
    g.globalCompositeOperation = 'destination-over';
    g.drawImage(back.vista, 0, 0, S.w, S.h);
  }
  g.globalCompositeOperation = 'source-over';
}
