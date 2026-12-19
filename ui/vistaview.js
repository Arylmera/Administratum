// The vista's canvas side (spec 2026-12-19-vista-design.md): the layers as cached strips, and the 39° corners baked
// under the hall. vista.js is the pure model; this draws it. The corners are their own canvas on background()'s cache
// entry (app.js, back.vista): the frame cuts the scene to the hall's shape, then lays them under it (cutToHall), so the
// darkness pass never reaches them and the night vista is drawn complete by its own inks. Around the stage, the #vista
// canvas (index.html, hall.css) carries the same world in the page's margins (syncMargins).
import { VISTA, RES } from './sprites.js';
import { T } from './theme.js';
import { toScreen, view } from './view.js';
import { wallArt } from './wallart.js';
import { layerImage, REPEATS, vistaOn } from './vista.js';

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
  const gen = `${T.id} ${T.gen} `;
  for (const k of strips.keys()) if (!k.startsWith(gen)) strips.delete(k); // another theme or generation: never drawn again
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

// One strip tileW art px wide repeated from originX at k device px per art px, over [from, to): its edges on the
// exact multiples (x_n = originX + round(n * tileW * k)), each width the gap to the next edge, so the tiles touch with
// no gap, no overlap and no drift, and a pan by d device px moves every tile by d.
export function tiles(originX, k, tileW, from, to) {
  const step = tileW * k, out = [];
  for (let n = Math.floor((from - originX) / step); ; n++) {
    const x = originX + Math.round(n * step);
    if (x >= to) return out;
    out.push({ n, x, w: originX + Math.round((n + 1) * step) - x });
  }
}

// The margins' horizon in logical px: the windows' band row in flat, the corners' line in 39° (sceneSize first).
const marginHorizon = hall => (view.mode === '39' ? cornerHorizon(hall) : wallArt().winBottom);

// The #vista canvas round the stage: shown (html.vista) in flat and 39° with a vista; redrawn only when its key
// (origin, scale, size, light, theme, horizon) changes. Everything is in device px from the scene's origin (the
// stage's corner plus the world's rounded pan, viewport.js setPan), through the same art px rows as bakeCorners, so the
// margin continues the corners with no step at the scene's edge. A pan or a resize only blits the cached strips.
let marginKey = '';
export function syncMargins({ stage, pan, scale, day, hall }) {
  const el = document.getElementById('vista');
  if (!el || !stage) return false;
  const on = vistaOn() && !view.strip && !view.three && (view.mode === 'flat' || view.mode === '39');
  document.documentElement.classList.toggle('vista', on);
  if (!on) { marginKey = ''; return false; }
  const top = `${document.querySelector('header')?.getBoundingClientRect().bottom ?? 0}px`; // the header is not positioned
  if (el.style.top !== top) el.style.top = top;
  const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect(), dpr = globalThis.devicePixelRatio || 1;
  const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr), k = scale * dpr / RES;
  const ox = Math.round((s.left - r.left + Math.round(pan.x)) * dpr), oy = Math.round((s.top - r.top + Math.round(pan.y)) * dpr);
  const Y = Math.round(marginHorizon(hall) * RES), key = `${ox} ${oy} ${k} ${W} ${H} ${day} ${T.id} ${T.gen} ${Y}`;
  if (key === marginKey) return false;
  marginKey = key;
  const cv = el.firstElementChild;
  if (cv.width !== W) cv.width = W;
  if (cv.height !== H) cv.height = H;
  const g = cv.getContext('2d'), ink = day ? T.ink.vistaDay : T.ink.vistaNight, dev = a => oy + Math.round(a * k);
  g.imageSmoothingEnabled = false;
  const sky = g.createLinearGradient(0, dev(Y - SKY_H * RES), 0, dev(Y));
  sky.addColorStop(0, ink.sky[0]); sky.addColorStop(1, ink.sky[1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, W, dev(Y));
  const deep = g.createLinearGradient(0, dev(Y), 0, dev(Y + DEPTH_AT * RES));
  deep.addColorStop(0, ink.haze); deep.addColorStop(1, ink.deep);
  g.fillStyle = deep;
  g.fillRect(0, dev(Y), W, H - dev(Y));
  for (const name of LAYERS) {
    if (!VISTA[name]) continue;
    const st = strip(name, day), y = dev(Y - VISTA[name].horizon), h = dev(Y - VISTA[name].horizon + st.height) - y;
    for (const t of tiles(ox, k, st.width, 0, W)) g.drawImage(st, 0, 0, st.width, st.height, t.x, y, t.w, h);
  }
  return true;
}

// The Backdrop setting changed (settings.js hooks.backdropChanged): the cached backgrounds (app.js bg, their glass
// and corners) dropped, the margins' key cleared, and one frame drawn at once rather than at the next idle tick.
export function backdropChanged(cache, redraw) {
  for (const k in cache) delete cache[k];
  marginKey = '';
  redraw();
}
