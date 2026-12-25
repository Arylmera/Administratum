// The vista's canvas side (spec 2026-12-19-vista-design.md): the layers as cached strips, and the 39° corners baked
// under the hall. vista.js is the pure model; this draws it. The corners are their own canvas on background()'s cache
// entry (app.js, back.vista): the frame cuts the scene to the hall's shape, then lays them under it (cutToHall), so the
// darkness pass never reaches them and the night vista is drawn complete by its own inks. Around the stage, the #vista
// canvas (index.html, hall.css) carries the same world in the page's margins (syncMargins).
import { VISTA, SKY, RES } from './sprites.js';
import { T, rgb } from './theme.js';
import { toScreen, view, sceneSize, WALL_DEFAULT as WALL } from './view.js';
import { wallArt } from './wallart.js';
import { layerImage, REPEATS, vistaOn, bodyImage, starsImage, skyAt } from './vista.js';

// The corners' horizon this far down the north wall's drop (tuned on the placeholders); the sky's gradient height
// above it and the depths' below it, in logical px; the hall's drop shadow.
export const HORIZON_DROP = 0.4;
export const SKY_H = 120;
export const DEPTH_AT = 60;
const SHADOW = { blur: 8, down: 6, color: 'rgba(0, 0, 0, 0.55)' };
const LAYERS = ['far', 'mid', 'near', 'low'];

// The depths under the horizon row Y (art px), haze -> deep: { end, stops } (end: the row where deep is reached;
// stops: [offset, colour], 0 at Y, 1 at end). Flat: deep DEPTH_AT under the horizon, as tuned in phase 1. 39° (round
// three, B7 / B11): the same tuned fall down to the lowest layer's bottom, then a slow fall to deep on the scene's
// bottom, so the corner wedge under the hall's west floor is the depths, never a flat deep slab. The corners and the
// margins share it (the same rows); the margins are deep under it. Reads the 39° offset: after sceneSize(hall).
const hexOf = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export function depths(hall, Y, ink) {
  const tuned = Y + DEPTH_AT * RES;
  if (view.mode !== '39') return { end: tuned, stops: [[0, ink.haze], [1, ink.deep]] };
  const end = Math.max(tuned, sceneSize(hall).h * RES); // smogSheets: the same end
  const bottom = Math.min(tuned, Math.max(Y, ...LAYERS.filter(n => VISTA[n]).map(n => Y - VISTA[n].horizon + VISTA[n].rows.length)));
  const t = (bottom - Y) / (DEPTH_AT * RES), h = rgbOf(ink.haze), d = rgbOf(ink.deep);
  return { end, stops: [[0, ink.haze], [(bottom - Y) / (end - Y), hexOf(h.map((v, k) => v + (d[k] - v) * t))], [1, ink.deep]] };
}

// The smog sea in the 39° corners (round three, D25 O1): under the horizon's own `low`, the `low` layer drawn again as
// sheets edge to edge down to the depths' end, each over the depths at an alpha falling from SMOG.top to SMOG.bottom
// with depth (so dimmed toward deep, as the 3D smog sheets, and no sheet edge reads as a stripe), each shifted along
// the layer by SMOG.dx so the ripples never line up. The corner wedge under the hall's west floor gets the smog's
// texture and stays dark. [{ y, alpha, dx }] in art px (y: the sheet's top row); none in flat or without a `low`. The
// corners and the margins share it. Reads the 39° offset: after sceneSize(hall).
export const SMOG = { top: 0.45, bottom: 0.12, crest: 1.4, dx: 0.37 };
export function smogSheets(hall, Y) {
  const L = VISTA.low;
  if (view.mode !== '39' || !L) return [];
  const end = Math.max(Y + DEPTH_AT * RES, sceneSize(hall).h * RES), W = L.rows[0].length, h = L.rows.length, out = [];
  const start = Y - L.horizon + h;
  for (let y = start, i = 1; y < end; y += h, i++) {
    const f = (y - start) / Math.max(1, end - start);
    const alpha = +(SMOG.top + (SMOG.bottom - SMOG.top) * f).toFixed(3);
    out.push({ y, alpha, crest: +Math.min(1, SMOG.crest * alpha).toFixed(3), dx: Math.round(((SMOG.dx * i) % 1) * W) });
  }
  return out;
}

// Layer `name` REPEATS widths wide (each tile lit by its own world x, vista.js layerImage), one canvas per theme,
// generation, layer and light.
// crest: only the layer's pixels in its minority chars (every char but its most common one: a sea's ripples and
// crests, smogSheets), in the ink's haze (the smog's lightest, so the crests read in every world), the rest clear.
const strips = new Map();
export function strip(name, day, crest = false) {
  const L = VISTA[name], key = `${T.id} ${T.gen} ${name} ${day}${crest ? ' crest' : ''}`, hit = strips.get(key);
  if (hit && hit.L === L) return hit.cv;
  const gen = `${T.id} ${T.gen} `;
  for (const k of strips.keys()) if (!k.startsWith(gen)) strips.delete(k); // another theme or generation: never drawn again
  const src = layerImage(name, day, 0, REPEATS * L.rows[0].length);
  if (crest) {
    const n = {}, W = L.rows[0].length;
    for (const row of L.rows) for (const c of row) if (c !== '.') n[c] = (n[c] ?? 0) + 1;
    const body = Object.keys(n).sort((a, b) => n[b] - n[a])[0], haze = rgb((day ? T.ink.vistaDay : T.ink.vistaNight).haze);
    for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
      const p = 4 * (y * src.width + x);
      if (L.rows[y][x % W] === body) src.data[p + 3] = 0; else if (src.data[p + 3]) src.data.set(haze, p);
    }
  }
  const cv = document.createElement('canvas');
  cv.width = src.width; cv.height = src.height;
  const g = cv.getContext('2d'), img = g.createImageData(src.width, src.height);
  img.data.set(src.data);
  g.putImageData(img, 0, 0);
  strips.set(key, { L, cv });
  return cv;
}

// The sky's canvases (vista.js bodyImage, starsImage): one per body or the stars, per theme, generation and light.
const skies = new Map();
const canvasOf = src => {
  const cv = document.createElement('canvas');
  cv.width = src.width; cv.height = src.height;
  const g = cv.getContext('2d'), img = g.createImageData(src.width, src.height);
  img.data.set(src.data);
  g.putImageData(img, 0, 0);
  return cv;
};
export function skyCanvases(day) {
  const key = `${T.id} ${T.gen} ${day}`, hit = skies.get(key);
  if (hit && hit.bodies === SKY.bodies && hit.stars === SKY.stars) return hit;
  for (const k of skies.keys()) if (!k.startsWith(`${T.id} ${T.gen} `)) skies.delete(k);
  const out = { bodies: SKY.bodies, stars: SKY.stars, starCv: SKY.stars > 0 ? canvasOf(starsImage(day)) : null, bodyCv: SKY.bodies.map(b => canvasOf(bodyImage(b, day))) };
  skies.set(key, out);
  return out;
}
// The sky's stars and bodies above the horizon row Y on g, in art px scaled by k (device px per art px) from origin
// (ox, oy), over [0, W) x [0, H): the stars tiled from the origin, under the bodies (vista.js skyAt: x of the scene's
// width Sw art px, up above Y). Drawn after the sky's gradient, before the layers.
export function drawSky(g, day, { ox = 0, oy = 0, k = 1, W, Y, Sw, fit = null }) {
  const sc = skyCanvases(day), top = oy + Math.round(Y * k);
  if (top <= 0) return;
  g.save();
  g.beginPath(); g.rect(0, 0, W, top); g.clip();
  if (sc.starCv) for (const t of tiles(ox, k, sc.starCv.width, 0, W)) for (const u of tiles(oy, k, sc.starCv.height, 0, top)) g.drawImage(sc.starCv, 0, 0, sc.starCv.width, sc.starCv.height, t.x, u.x, t.w, u.w);
  sc.bodies.forEach((b, i) => { const at = skyAt(b, Sw, Y, fit), cv = sc.bodyCv[i]; g.drawImage(cv, ox + Math.round(at.x * k), oy + Math.round(at.y * k), Math.round(cv.width * k), Math.round(cv.height * k)); });
  g.restore();
}

// The 39° sky's fit (vista.js skyAt), art px: the scene is the hall's projected box, wider than the hall and than the
// view at the READABLE scale (viewport.js), so a body's x runs across the hall's own width centred on the scene (the
// part the centred view shows), and its top stays SKY_TOP logical px under the scene's top (the header's side). The
// corners lie under the hall, so the body also clears the hall's roofline by SKY_PAD: the NW peak (roof.x, roof.y), the
// north wall's top falling east at roof.east per px, the west wall's top (the floor's west edge raised by WALL) falling
// west at roof.west per px. The corners and the margins share it. Flat: null (a body across the scene's width, as the
// windows sample it). Reads the 39° offset: call after sceneSize(hall).
export const SKY_TOP = 8, SKY_PAD = 2;
export function skyFit(hall) {
  if (view.mode !== '39') return null;
  const S = sceneSize(hall), [px, py] = toScreen(0, 0), [ex, ey] = toScreen(hall.w, 0), [wx, wy] = toScreen(0, hall.h, WALL);
  return { x0: Math.round((S.w - hall.w) / 2 * RES), span: hall.w * RES, top: SKY_TOP * RES, pad: SKY_PAD * RES,
    roof: { x: px * RES, y: py * RES, east: (ey - py) / (ex - px), west: (wy - py) / (px - wx) } };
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
  drawSky(g, day, { W: c.width, Y, Sw: c.width, fit: skyFit(hall) });
  const D = depths(hall, Y, ink), deep = g.createLinearGradient(0, Y, 0, D.end);
  for (const [o, col] of D.stops) deep.addColorStop(o, col);
  g.fillStyle = deep;
  g.fillRect(0, Y, c.width, c.height - Y);
  for (const name of LAYERS) {
    if (!VISTA[name]) continue;
    const s = strip(name, day), y = Y - VISTA[name].horizon;
    for (let x = 0; x < c.width; x += s.width) g.drawImage(s, x, y);
  }
  for (const sh of smogSheets(hall, Y)) {
    const s = strip('low', day);
    g.globalAlpha = sh.alpha;
    for (let x = -sh.dx; x < c.width; x += s.width) g.drawImage(s, x, sh.y);
    const cr = strip('low', day, true);
    g.globalAlpha = sh.crest;
    for (let x = -sh.dx; x < c.width; x += cr.width) g.drawImage(cr, x, sh.y);
    g.globalAlpha = 1;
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
  const Y = Math.round(marginHorizon(hall) * RES), key = `${ox} ${oy} ${k} ${W} ${H} ${day} ${T.id} ${T.gen} ${Y} ${SKY.bodies.length} ${SKY.stars}`;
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
  drawSky(g, day, { ox, oy, k, W, Y, Sw: sceneSize(hall).w * RES, fit: skyFit(hall) });
  const D = depths(hall, Y, ink), deep = g.createLinearGradient(0, dev(Y), 0, dev(D.end));
  for (const [o, col] of D.stops) deep.addColorStop(o, col);
  g.fillStyle = deep;
  g.fillRect(0, dev(Y), W, H - dev(Y));
  for (const name of LAYERS) {
    if (!VISTA[name]) continue;
    const st = strip(name, day), y = dev(Y - VISTA[name].horizon), h = dev(Y - VISTA[name].horizon + st.height) - y;
    for (const t of tiles(ox, k, st.width, 0, W)) g.drawImage(st, 0, 0, st.width, st.height, t.x, y, t.w, h);
  }
  for (const sh of smogSheets(hall, Y)) { // the corners' smog sea, continued (bakeCorners)
    const st = strip('low', day), y = dev(sh.y), h = dev(sh.y + st.height) - y;
    g.globalAlpha = sh.alpha;
    for (const t of tiles(ox - Math.round(sh.dx * k), k, st.width, 0, W)) g.drawImage(st, 0, 0, st.width, st.height, t.x, y, t.w, h);
    const cr = strip('low', day, true);
    g.globalAlpha = sh.crest;
    for (const t of tiles(ox - Math.round(sh.dx * k), k, cr.width, 0, W)) g.drawImage(cr, 0, 0, cr.width, cr.height, t.x, y, t.w, h);
    g.globalAlpha = 1;
  }
  return true;
}

// The Backdrop setting changed (settingspanel.js hooks.backdropChanged): the cached backgrounds (app.js bg, their glass
// and corners) dropped, the margins' key cleared, and one frame drawn at once rather than at the next idle tick.
export function backdropChanged(cache, redraw) {
  for (const k in cache) delete cache[k];
  marginKey = '';
  redraw();
}
