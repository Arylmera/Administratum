// The context paper on and around the desks, shared by the flat hall (scene.js) and the 39° view (scene39.js): how full
// a desk's pile is this frame (deskFill), its sheets on the desk top (paperTop) and those fallen on the floor (paperFloor).
import { rect, half, PROP_AT, RES } from './sprites.js';
import { T, onTheme } from './theme.js';

const I = T.ink;

// Context paper. fill = context tokens / model window: 0..0.5 covers the desk (or a small pile beside a
// console), above 0.5 sheets fall and spread over the department floor, dense at 1. Red sheets from 0.9.
// Every desk/console has one deterministic sheet list (seeded by its id); fill only picks how many show.
// x0, y0: the pile's origin on the surface; cx, cy: where fallen sheets spread from (the sprite's paper / pile anchors).
// dy, jy: row step and random drop: a desk/lectern top is ~4.5 px deep, so its rows (2.5 px sheets) stay within 1 px.
const paperAt = (at, k) => ({ ...k, x0: at.paper[0], y0: at.paper[1], cx: at.pile[0], cy: at.pile[1] });
const papers = () => ({
  desk: paperAt(PROP_AT.DESK, { cols: 6, rows: 3, dx: 4.8, dy: 0.25, jy: 0.5, layers: 4, floor: 56, r0: 14, reach: 30 }),
  lectern: paperAt(PROP_AT.LECTERN, { cols: 4, rows: 3, dx: 4.4, dy: 0.25, jy: 0.5, layers: 4, floor: 40, r0: 11, reach: 22 }),
  console: paperAt(PROP_AT.CONSOLE, { cols: 1, rows: 3, dx: 0, dy: 0.5, jy: 1, layers: 2, floor: 5, r0: 9, reach: 6 }),
});
let PAPER = papers();
onTheme(() => { PAPER = papers(); piles.clear(); }); // the sheets were laid out on the old surfaces
// Paper is cached: each pile's desk-top sheets, and its settled floor sheets, are rasterised once into a small canvas
// (redrawn only when the sheet count, the red warning or the place changes) and blitted; fluttering sheets draw live.
const piles = new Map(); // `${kind}:${id}` -> sheet lists and caches; dropped a minute after the pile was last drawn
let pruned = 0;
export function prunePiles(now, desks) {
  if (Math.abs(now - pruned) < 5000) return;
  pruned = now;
  for (const [k, p] of piles) if (now - p.seen > 60_000) piles.delete(k);
  const keys = new Set(desks.map(d => d.key));
  for (const k of lastFill.keys()) if (!keys.has(k)) lastFill.delete(k);
}
function pileOf(id, kind, now) {
  let p = piles.get(`${kind}:${id}`);
  if (p) { if (now) p.seen = now; return p; }
  let seed = [...id].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
  const rnd = () => { // mulberry32
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const k = PAPER[kind];
  const top = [];
  for (let r = 0; r < k.rows; r++) for (let c = 0; c < k.cols; c++) {
    top.push({ x: half(k.x0 + c * k.dx + rnd() * 1.5), y: half(k.y0 + r * k.dy + rnd() * k.jy), w: rnd() < 0.5 ? 4 : 5 });
  }
  for (let i = top.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [top[i], top[j]] = [top[j], top[i]]; }
  top.forEach((t, i) => { t.layers = 1 + Math.floor(rnd() * (1 + k.layers * i / top.length)); t.red = i % 6 === 5; });
  const floor = Array.from({ length: k.floor }, (_, i) => {
    const a = rnd() * Math.PI * 2, r = k.r0 + k.reach * ((i + 1) / k.floor) ** 0.8 * (0.5 + 0.5 * rnd());
    const flat = rnd() < 0.6;
    return { x: half(k.cx + Math.cos(a) * r * 1.2), y: half(k.cy + Math.sin(a) * r * 0.8), w: flat ? 4 : 3, h: flat ? 3 : 4, red: i % 5 === 2 };
  });
  p = { top, floor, tb: boundsOf(top), shown: -1, born: [], seen: now ?? 0, topKey: -1, topCv: null, fKey: [], fCv: null, fAt: null,
    fx: new Float64Array(floor.length), fy: new Float64Array(floor.length) };
  piles.set(`${kind}:${id}`, p);
  return p;
}
// A top pile's bounds (sheet outlines included), pile-local: every sheet edge sits on the art-px grid.
function boundsOf(top) {
  const tb = { x0: Math.min(...top.map(t => t.x)) - 0.5, y0: Math.min(...top.map(t => t.y - t.layers + 1)) - 0.5 };
  tb.w = Math.max(...top.map(t => t.x + t.w)) + 0.5 - tb.x0; tb.h = Math.max(...top.map(t => t.y)) + 3 - tb.y0;
  return tb;
}
// The same sheets spread over a face rect (pile-local x, y, w, h; the 39° desk top): each keeps its size and its place
// in the pile's order, its position mapped across the face so the whole stack (outline and layers) stays on it.
function fitTop(p, f) {
  const key = `${f.x},${f.y},${f.w},${f.h}`;
  if (p.fit?.key === key) return p.fit;
  const span = v => { const a = Math.min(...v), b = Math.max(...v); return x => (b > a ? (x - a) / (b - a) : 0.5); };
  const fx = span(p.top.map(t => t.x)), fy = span(p.top.map(t => t.y)), down = v => Math.floor(v * 2) / 2; // down: never past the face
  const top = p.top.map(t => ({ ...t, x: down(f.x + 0.5 + fx(t.x) * Math.max(0, f.w - t.w - 1)),
    y: down(f.y + t.layers - 0.5 + fy(t.y) * Math.max(0, f.h - t.layers - 2.5)) }));
  return (p.fit = { key, top, tb: boundsOf(top), topKey: -1, topCv: null });
}
const topCount = (p, fill) => Math.round(Math.min(Math.max(0, fill), 0.5) / 0.5 * p.top.length);
const floorCount = (p, fill) => Math.round(Math.min(1, Math.max(0, fill - 0.5) / 0.5) * p.floor.length);
// (Re)sizes a canvas at RES over the logical rect (x0, y0, w, h) and maps its context so logical coords draw in place.
function rasterIn(cv, x0, y0, w, h) {
  cv ??= document.createElement('canvas');
  cv.width = Math.ceil(w * RES); cv.height = Math.ceil(h * RES); // also clears it
  cv.getContext('2d').setTransform(RES, 0, 0, RES, -x0 * RES, -y0 * RES);
  return cv;
}
function sheet(g, x, y, w, h, red) {
  rect(g, x - 0.5, y - 0.5, w + 1, h + 1, I.outline);
  rect(g, x, y, w, h, red ? I.parchmentWarn : I.parchment);
  g.fillStyle = red ? I.crimson : I.parchmentShade; g.fillRect(x + 0.5, y + 1, w - 1.5, 0.5);
  if (h > 3) g.fillRect(x + 0.5, y + 2.5, w - 2, 0.5);
}
// On the desk surface (or beside the console), drawn with the furniture; face: spread over that rect (fitTop).
export function paperTop(g, id, kind, fill, at, face) {
  const q = pileOf(id, kind), n = topCount(q, fill), key = 2 * n + (fill >= 0.9 ? 1 : 0);
  if (!n) return;
  const p = face ? fitTop(q, face) : q, { tb } = p;
  if (p.topKey !== key) { // the count or the warning changed: redraw the pile (back to front) into its canvas
    p.topKey = key;
    p.topCv = rasterIn(p.topCv, tb.x0, tb.y0, tb.w, tb.h);
    const c = p.topCv.getContext('2d');
    for (const t of p.top.slice(0, n).sort((a, b) => a.y - b.y)) {
      for (let l = 0; l < t.layers; l++) sheet(c, t.x, t.y - l, t.w, 2.5, key % 2 && t.red && l === t.layers - 1);
    }
  }
  g.drawImage(p.topCv, at.x + tb.x0, at.y + tb.y0, p.topCv.width / RES, p.topCv.height / RES);
}
// Fallen sheets on the floor around it, kept inside the department block; new ones flutter down from the desk.
const fit = (v, lo, hi) => Math.min(hi, Math.max(lo, v < lo ? 2 * lo - v : v > hi ? 2 * hi - v : v));
const fKeySame = (key, settled, warn, at, b) => key[0] === settled && key[1] === warn && key[2] === at.x && key[3] === at.y
  && key[4] === b.x && key[5] === b.y && key[6] === b.w && key[7] === b.h;
export function paperFloor(g, id, kind, fill, at, block, now) {
  const p = pileOf(id, kind, now), m = floorCount(p, fill), k = PAPER[kind];
  if (m > p.shown) for (let i = Math.max(0, p.shown); i < m; i++) p.born[i] = p.shown < 0 ? -1e9 : now;
  p.shown = m;
  if (!m) return;
  const warn = fill >= 0.9;
  let settled = 0; // born[] never decreases along the list, so the settled sheets are a prefix
  while (settled < m && now - p.born[settled] >= 700) settled++;
  for (let i = 0; i < m; i++) { // resting place, kept inside the department block
    const s = p.floor[i];
    p.fx[i] = fit(at.x + s.x, block.x + 1, block.x + block.w - s.w - 1);
    p.fy[i] = fit(at.y + s.y, block.y + 1, block.y + block.h - s.h - 1);
  }
  // The settled prefix is cached once its key holds two frames running (a gliding desk or block draws live).
  let from = 0;
  if (!fKeySame(p.fKey, settled, warn, at, block)) { p.fKey = [settled, warn, at.x, at.y, block.x, block.y, block.w, block.h]; p.fAt = null; }
  else if (settled) {
    if (!p.fAt) { // rasterise sheets 0..settled-1 into a canvas over their bounds
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < settled; i++) {
        x0 = Math.min(x0, p.fx[i] - 0.5); y0 = Math.min(y0, p.fy[i] - 0.5);
        x1 = Math.max(x1, p.fx[i] + p.floor[i].w + 0.5); y1 = Math.max(y1, p.fy[i] + p.floor[i].h + 0.5);
      }
      p.fCv = rasterIn(p.fCv, x0, y0, x1 - x0, y1 - y0);
      const c = p.fCv.getContext('2d');
      for (let i = 0; i < settled; i++) sheet(c, p.fx[i], p.fy[i], p.floor[i].w, p.floor[i].h, warn && p.floor[i].red);
      p.fAt = { x: x0, y: y0 };
    }
    g.drawImage(p.fCv, p.fAt.x, p.fAt.y, p.fCv.width / RES, p.fCv.height / RES);
    from = settled;
  }
  for (let i = from; i < m; i++) {
    const s = p.floor[i];
    let x = p.fx[i], y = p.fy[i];
    const t = (now - p.born[i]) / 700;
    if (t < 1) { // flutter down from the desk edge
      const sx = at.x + k.cx, sy = at.y + k.cy - 6;
      x = half(sx + (x - sx) * t + Math.sin(t * 9) * 2 * (1 - t));
      y = half(sy + (y - sy) * t * t);
    }
    sheet(g, x, y, s.w, s.h, warn && s.red);
  }
}

const PILE_FADE_MS = 4000;
const lastFill = new Map(); // desk key -> its occupant's last paper fill, for the fade once it leaves
// A desk's paper fill this frame (both views): its scribe's context, none while the scribe carries it to the brazier;
// an empty desk (its scribe gone, see planLayout) keeps its last fill, fading away over PILE_FADE_MS.
export function deskFill(d, a, fillOf) {
  const fill = !d.id ? (lastFill.get(d.key) ?? 0) * Math.max(0, 1 - (Date.now() - d.freeSince) / PILE_FADE_MS)
    : a?.burn ? 0 : fillOf(a?.s.context); // a burner carries its pile away
  if (d.id) lastFill.set(d.key, fill);
  return fill;
}
