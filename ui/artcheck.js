// The shape of a theme's art, checked: pure functions over sheets as art.js loadSheet returns them, each returning the
// problems it finds as strings (empty when sound) and never throwing, so a pack's untrusted art is refused before it is
// drawn. Imports nothing that draws (sprites.js and faces.js call it): the base art comes in as arguments.
//
// What the drawing code reads, so what is checked:
//   frames   { name: rows }, rows a non-empty list of strings of one non-zero length (sprites.js sprite, faces.js
//            crop); a theme's frame is a frame of the base, at its size (sprites.js sheetOf lays it over the base's),
//            or one of its family's optional gesture frames (gestures.js), at the size of the seated frame it replaces;
//            in a pack's sheet, a frame of neither is left out with a warning (knownFrames), never drawn
//   anchors  { name: anchor }, an anchor a number, a list or an object of anchors (sprites.js anchorsOf destructures
//            [x, y], logical() recurses): a theme's has its base anchor's shape, a list of the same length, an object
//            only the base's keys (laid over the base's)
//   tiles    { name: rule } (room.js tile): fill 'repeat' | 'repeat-x' | 'repeat-y' | 'nine' | 'once', edge (a nine's
//            corner, from 1, under half the tile; a nine needs it), top (a frame at the tile's size), mix (frames at
//            its size), glow (an ink name, a text here), glowPasses (1 to 8); a theme's rule only for a tile with a
//            base rule, only its keys, of their kinds
//   faces    meta.objects { NAME: { front, d, recess, details, flatOnly } } (faces.js header): every rect four whole
//            numbers inside frame NAME, w and h at least 1; details of kind box | cyl | disc | top | bill | spire (a
//            spire's parts, the same); faces.png frames named by an object's faces (checkFaces)
import { VS39 } from './iso.js';
import { GESTURE_FRAMES, SEATED_FRAME } from './gestures.js';
import { RANKS, RANK_FAMILIES, ranked, rankPart } from './ranks.js';

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const kind = v => (Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v);
const has = (o, k) => isObj(o) && Object.hasOwn(o, k);
const say = v => { try { return JSON.stringify(v) ?? String(v); } catch { return String(v); } };
// The problem with a frame's rows, or null.
const rowsBad = f => (!Array.isArray(f) || !f.length ? 'must be a list of rows'
  : !f.every(r => typeof r === 'string') ? 'rows must be text'
  : !f[0].length || f.some(r => r.length !== f[0].length) ? 'rows must share one non-zero width' : null);
const sizeOf = f => `${f[0].length}x${f.length}`;

// An anchor against its base's: the same shape all the way down.
function shape(v, b, at, bad) {
  if (typeof b === 'number') { if (typeof v !== 'number' || !Number.isFinite(v)) bad.push(`${at} must be a number, not ${say(v)}`); return; }
  if (Array.isArray(b)) {
    const pair = b.length === 2 && b.every(n => typeof n === 'number');
    if (!Array.isArray(v) || v.length !== b.length) { bad.push(`${at} must be ${pair ? 'a pair of numbers' : `a list of ${b.length}`}, not ${say(v)}`); return; }
    v.forEach((x, i) => shape(x, b[i], `${at}[${i}]`, bad));
    return;
  }
  if (isObj(b)) {
    if (!isObj(v)) { bad.push(`${at} must be an object, not ${say(v)}`); return; }
    for (const [k, x] of Object.entries(v)) has(b, k) ? shape(x, b[k], `${at}.${k}`, bad) : bad.push(`anchor ${at}.${k} unknown`);
    return;
  }
  bad.push(`${at}: the default's anchor has no shape`);
}

// What a theme's own sheet of `family` (frames: its frame names) holds that loads but is never drawn, as warnings: a
// gesture frame (gestures.js) without the seated frame it replaces in the same sheet (sprites.js takes a gesture only
// with the body it was drawn for).
export function gestureWarnings(family, frames) {
  const fam = String(family).split('/').pop(), seat = SEATED_FRAME[fam], names = Array.isArray(frames) ? frames : [];
  const lone = (GESTURE_FRAMES[fam] ?? []).filter(n => names.includes(n));
  return lone.length && !names.includes(seat) ? [`${family}: ${lone.map(n => `'${n}'`).join(', ')} never played: this sheet has no '${seat}' of its own`] : [];
}

// What a theme's own sheet of a character family (frames: its frame names) holds about ranks that is likely a slip, as
// warnings: a rank's gesture without that rank's seated frame (never played: the rank keeps the plain gestures), and a
// rank drawn in this view while the theme's sheet of the other view (otherFrames; null: it has none) draws none, a rank
// frame whose plain frame this sheet does not draw (never shown: sprites.js rankLayer takes a rank frame only from its
// plain frame's source), and a rank's anchors (anchors: the sheet's anchor names) with no frame of that rank.
export function rankWarnings(family, frames, otherFrames, anchors = []) {
  const fam = String(family).split('/').pop(), seat = SEATED_FRAME[fam], names = Array.isArray(frames) ? frames : [], out = [];
  const other = fam.endsWith('39') ? fam.slice(0, -2) : `${fam}39`, of = (list, r) => list.some(n => rankPart(n)?.[0] === r);
  for (const r of RANKS) {
    const lone = (GESTURE_FRAMES[fam] ?? []).map(n => `${r} ${n}`).filter(n => names.includes(n));
    if (lone.length && !names.includes(`${r} ${seat}`)) out.push(`${family}: ${lone.map(n => `'${n}'`).join(', ')} never played: this sheet has no '${r} ${seat}'`);
    if (Array.isArray(otherFrames) && of(names, r) && !of(otherFrames, r)) out.push(`${family}: rank ${r} drawn here, not in ${other}: that view shows the plain body`);
    const unseen = names.filter(n => rankPart(n)?.[0] === r && !names.includes(rankPart(n)[1]));
    if (unseen.length) out.push(`${family}: ${unseen.map(n => `'${n}'`).join(', ')} never shown: this sheet does not draw ${unseen.length === 1 ? 'its plain frame' : 'their plain frames'}`);
    if (Array.isArray(anchors) && anchors.includes(r) && !of(names, r)) out.push(`${family}: rank ${r} anchors but no '${r} …' frame: they move the plain body for that rank`);
  }
  return out;
}

// The default's rows a frame named `n` of `family` is held to, or null when this version of the app knows no such
// frame: a frame of the base sheet, or one of its family's optional gesture frames (gestures.js), at the size of the
// seated frame it replaces (family may carry its folder, 'tower/scribe', as the tests name it).
function knownAs(family, n, base) {
  if (has(base.frames, n)) return base.frames[n];
  const fam = String(family).split('/').pop(), seat = SEATED_FRAME[fam];
  // a rank's own body ('high up 0', ranks.js): a frame the family ranks, at its plain frame's size; one rank word only
  const rp = rankPart(n);
  if (rp) return RANK_FAMILIES.includes(fam) && ranked(rp[1]) && !rankPart(rp[1]) ? knownAs(family, rp[1], base) : null;
  return GESTURE_FRAMES[fam]?.includes(n) && has(base.frames, seat) ? base.frames[seat] : null;
}

// A pack's sheet of `family` without the frames this version of the app does not know (a pack drawn for a newer app,
// whose optional frames this one has never heard of; or a typo): { sheet, unknown: their names }. The sheet is a copy,
// its other keys as they were (checkSheet judges them); one that is not a sheet comes back as it is, unknown []. Only a
// pack's sheet goes through it: the shipped art's unknown frame stays a checkSheet problem (art.test.mjs).
export function knownFrames(family, own, base) {
  if (!isObj(own) || !isObj(own.frames) || !isObj(base) || !isObj(base.frames)) return { sheet: own, unknown: [] };
  const all = Object.entries(own.frames), unknown = all.filter(([n]) => !knownAs(family, n, base)).map(([n]) => n);
  return { sheet: { ...own, frames: Object.fromEntries(all.filter(([n]) => !unknown.includes(n))) }, unknown };
}

const FILLS = ['repeat', 'repeat-x', 'repeat-y', 'nine', 'once'];
// The problems of a theme's own sheet of `family` (its frames, anchors, fill rules) against the base sheet, each
// starting `${family}: `. Strict: a frame the default does not know is a problem (a pack's sheet goes through
// knownFrames first, which leaves such a frame out with a warning).
export function checkSheet(family, own, base) {
  const bad = [];
  const out = () => bad.map(m => `${family}: ${m}`);
  if (!isObj(base) || !isObj(base.frames) || !isObj(base.anchors) || !isObj(base.tiles)) return [`${family}: no default sheet of this family`];
  if (!isObj(own)) return [`${family}: not a sheet`];
  for (const k of ['frames', 'anchors', 'tiles']) if (!isObj(own[k])) bad.push(`${k} must be an object`);
  if (bad.length) return out();
  for (const [n, f] of Object.entries(own.frames)) {
    const d = knownAs(family, n, base), r = rowsBad(f);
    if (!d) bad.push(`'${n}' is not a frame of the default art`);
    else if (r) bad.push(`'${n}': ${r}`);
    else if (f.length !== d.length || f[0].length !== d[0].length) bad.push(`'${n}' must keep the default's size (${sizeOf(d)}, not ${sizeOf(f)})`);
  }
  const plain = Object.fromEntries(Object.entries(base.anchors).filter(([k]) => !RANKS.includes(k))), fam = String(family).split('/').pop();
  for (const [n, a] of Object.entries(own.anchors)) {
    // a rank's anchors (ranks.js): an object of the family's plain anchors, each of its base shape
    if (RANKS.includes(n) && RANK_FAMILIES.includes(fam)) {
      if (!isObj(a)) { bad.push(`anchor ${n} must be an object, not ${say(a)}`); continue; }
      for (const [k, v] of Object.entries(a)) has(plain, k) ? shape(v, plain[k], `${n}.${k}`, bad) : bad.push(`anchor ${n}.${k} unknown`);
    } else has(base.anchors, n) ? shape(a, base.anchors[n], n, bad) : bad.push(`anchor ${n} unknown`);
  }
  // the frames as the theme sees them: a rule's frames are the default's or its own (sound ones only)
  const frames = { ...base.frames };
  for (const [n, f] of Object.entries(own.frames)) if (has(base.frames, n) && !rowsBad(f)) frames[n] = f;
  const frame = n => (typeof n === 'string' && Object.hasOwn(frames, n) && !rowsBad(frames[n]) ? frames[n] : null);
  for (const [n, t] of Object.entries(own.tiles)) {
    const b = has(base.tiles, n) ? base.tiles[n] : null, f = frame(n), at = `tile '${n}'`;
    if (!b) { bad.push(`${at}: the default has no fill rule for it`); continue; }
    if (!isObj(t)) { bad.push(`${at} must be an object, not ${say(t)}`); continue; }
    for (const [k, v] of Object.entries(t)) {
      if (!has(b, k)) { bad.push(`${at}: ${k} is not a key of the default's rule`); continue; }
      if (kind(v) !== kind(b[k])) { bad.push(`${at}: ${k} must be ${kind(b[k]) === 'array' ? 'a list' : `a ${kind(b[k])}`}, not ${say(v)}`); continue; }
      const sized = m => { const g = frame(m); return !g ? `names no frame '${m}'` : f && sizeOf(g) !== sizeOf(f) ? `'${m}' is ${sizeOf(g)}, the tile ${sizeOf(f)}` : null; };
      if (k === 'fill' && !FILLS.includes(v)) bad.push(`${at}: fill '${v}' unknown`);
      if (k === 'edge' && (!Number.isInteger(v) || v < 1 || (f && 2 * v >= Math.min(f.length, f[0].length)))) bad.push(`${at}: edge ${v} must be a whole number from 1, under half the tile`);
      if (k === 'glowPasses' && (!Number.isInteger(v) || v < 1 || v > 8)) bad.push(`${at}: glowPasses ${v} must be 1 to 8`);
      if (k === 'top') { const p = sized(v); if (p) bad.push(`${at}: top ${p}`); }
      if (k === 'mix') for (const m of v) { const p = typeof m === 'string' ? sized(m) : `holds ${say(m)}, not a frame name`; if (p) bad.push(`${at}: mix ${p}`); }
    }
    // what the rule's fill needs (its own, else the default's): a nine its corner (room.js cuts W - 2 * edge wide parts)
    if ((has(t, 'fill') ? t.fill : b.fill) === 'nine' && !has(t, 'edge')) bad.push(`${at}: a nine needs its edge`);
  }
  return out();
}

// ---- vista ---------------------------------------------------------------------------------------------------------
// The vista (spec 2026-12-19-vista-design.md), the world outside the hall: its layers, back to front (sprites.js VISTA
// reads them by these names). Sizes are free (not the base's): each frame's rows sound, at most VISTA_W x VISTA_H.
export const VISTA_LAYERS = ['far', 'mid', 'near', 'low'];
const VISTA_W = 2048, VISTA_H = 512;
const SLOT = /^[^\s]$/; // an ink's layer slot: one char ('1', '2', ...); sky, haze, deep, lit are not slots
// The chars every layer (and landmark) may hold besides the slots: 'w' a window (a few lit), 'f' always lit (fires,
// pours, glows, signs: in the ink's lit colour), 's' smoke and steam (the haze toward slot 2; clear in 3D: never a
// tower). FIRE_MAX: the restraint on 'f', its share of a layer's (or a landmark view's) ink at most.
export const VISTA_CHARS = ['w', 'f', 's'];
// The sky (plan 2026-12-19-vista-landmarks.md part 2): up to SKY_MAX bodies, frames `sky <name>` (a moon, a planet, a
// sun) drawn in slots only, at most SKY_PX square, each with its anchor `sky <name>`: { x (where it stands in 2D: a
// fraction of the scene's width in flat; in 39° of the hall's width, clamped to 0..1 and kept clear of the hall's
// roofline, vistaview.js skyFit; -1 to 2), up (its centre's art px above the horizon, 0 to 512), az (degrees from
// north, clockwise, 0 to 360), el (degrees above the horizon, 0 to 90): its fixed direction in 3D; hours, optional:
// "day" or "night", the one hour it shows, absent both }; and the stars, anchor `stars`: { density (the share of sky
// cells with a star, above 0, at most STARS_MAX) }. Bright: every body pixel, mixed toward the haze by SKY_HAZE, no
// lighter than the ink's lit (day and night) and never red.
export const SKY_MAX = 3, SKY_PX = 128, STARS_MAX = 0.004, SKY_HAZE = 0.5, SKY_HOURS = ['day', 'night'];
const SKY = /^sky [a-z0-9-]+$/;
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lumOf = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
export const redOf = ([r, g, b]) => r > 1.6 * g && r > 1.6 * b && r > 60; // a red light (the beacon's and petitions' only)
// A sky body's slot s as drawn: the ink's slot mixed toward its haze by SKY_HAZE, 0..255.
export const skyRgb = (ink, s) => hexRgb(ink[s]).map((v, k) => Math.round(v + (hexRgb(ink.haze)[k] - v) * SKY_HAZE));
function skyBad(n, f, a, inks) {
  const bad = [];
  if (f.length > SKY_PX || f[0].length > SKY_PX) bad.push(`'${n}' is ${sizeOf(f)}, at most ${SKY_PX}x${SKY_PX}`);
  const num = (k, lo, hi, int) => { const v = a?.[k]; if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi || (int && !Number.isInteger(v))) bad.push(`anchors['${n}'].${k} must be ${int ? 'a whole number' : 'a number'} from ${lo} to ${hi}, not ${say(v)}`); };
  if (!isObj(a)) bad.push(`'${n}': anchors['${n}'] must be { x, up, az, el }`);
  else {
    for (const k of Object.keys(a)) if (!['x', 'up', 'az', 'el', 'hours'].includes(k)) bad.push(`anchor ${n}.${k} unknown: a sky body has x, up, az, el, hours`);
    num('x', -1, 2); num('up', 0, 512, true); num('az', 0, 360); num('el', 0, 90);
    if ('hours' in a && !SKY_HOURS.includes(a.hours)) bad.push(`anchors['${n}'].hours must be ${SKY_HOURS.map(h => `"${h}"`).join(' or ')} (absent: both), not ${say(a.hours)}`);
  }
  const used = [...new Set(f.join(''))].filter(c => c !== '.');
  for (const ink of inks) {
    const odd = used.filter(c => !(SLOT.test(c) && Object.hasOwn(ink, c)) || VISTA_CHARS.includes(c));
    if (odd.length) { bad.push(`'${n}': ${odd.map(c => `'${c}'`).join(', ')} not a slot of the theme's vista inks (a sky body is drawn in slots only)`); break; }
    const lit = lumOf(hexRgb(ink.lit)), hot = used.filter(c => lumOf(skyRgb(ink, c)) > lit + 1e-9 || redOf(skyRgb(ink, c)));
    if (hot.length) { bad.push(`'${n}': slot ${hot.map(c => `'${c}'`).join(', ')}, hazed, is brighter than the ink's lit or red: the vista stays dark`); break; }
  }
  return bad;
}
export const FIRE_MAX = 0.015;
const fireBad = (n, f) => { const ink = f.join('').replace(/\./g, '').length, fire = (f.join('').match(/f/g) ?? []).length;
  return ink && fire / ink > FIRE_MAX ? `'${n}': ${fire} 'f' pixels, ${((100 * fire) / ink).toFixed(1)} % of its ink: at most ${100 * FIRE_MAX} % (restraint: the vista stays dark)` : null; };

// A pack's vista without the layers this version of the app does not know: { sheet, unknown: their names }, as
// knownFrames. One that is not a sheet comes back as it is, unknown [].
export function knownVista(own) {
  if (!isObj(own) || !isObj(own.frames)) return { sheet: own, unknown: [] };
  const all = Object.entries(own.frames), unknown = all.filter(([n]) => !VISTA_LAYERS.includes(n) && !SKY.test(n)).map(([n]) => n);
  return { sheet: { ...own, frames: Object.fromEntries(all.filter(([n]) => !unknown.includes(n))) }, unknown };
}

// The problems of a vista sheet, each starting 'vista: '. Strict: a frame name outside VISTA_LAYERS is a problem (a
// pack's goes through knownVista first). Each layer: sound rows, at most VISTA_W x VISTA_H; anchors.<layer>.horizon a
// whole number in [0, height), no other anchor; the seam rule (the rows at or below the horizon solid at column 0 are
// those solid at column W-1, so the tiled layer never shows a cut silhouette). With inks ({ day, night }, the theme's
// ink.vistaDay / vistaNight), every char but '.' and 'w' is a slot of both.
export function checkVista(own, { day, night } = {}) {
  const bad = [];
  const out = () => bad.map(m => `vista: ${m}`);
  if (!isObj(own)) return ['vista: not a sheet'];
  for (const k of ['frames', 'anchors']) if (!isObj(own[k])) bad.push(`${k} must be an object`);
  if (bad.length) return out();
  const inks = [day, night].filter(isObj);
  const slot = c => inks.every(i => SLOT.test(c) && Object.hasOwn(i, c));
  for (const n of Object.keys(own.anchors)) if (!VISTA_LAYERS.includes(n) && n !== 'stars' && !(SKY.test(n) && own.frames[n])) bad.push(`anchor ${n} unknown: not a vista layer (${VISTA_LAYERS.join(', ')}), a sky body's or the stars`);
  if (own.anchors.stars !== undefined) {
    const s = own.anchors.stars, d = isObj(s) ? s.density : undefined;
    if (!isObj(s) || Object.keys(s).some(k => k !== 'density') || typeof d !== 'number' || !(d > 0 && d <= STARS_MAX)) bad.push(`anchors.stars must be { density }, a number above 0 and at most ${STARS_MAX}, not ${say(s)}`);
  }
  const bodies = Object.keys(own.frames).filter(n => SKY.test(n));
  if (bodies.length > SKY_MAX) bad.push(`${bodies.length} sky bodies, at most ${SKY_MAX}`);
  for (const [n, f] of Object.entries(own.frames)) {
    if (SKY.test(n)) { const r = rowsBad(f); if (r) bad.push(`'${n}': ${r}`); else bad.push(...skyBad(n, f, own.anchors[n], inks)); continue; }
    if (!VISTA_LAYERS.includes(n)) { bad.push(`'${n}' is not a vista layer (${VISTA_LAYERS.join(', ')}) nor a sky body ('sky <name>')`); continue; }
    const r = rowsBad(f);
    if (r) { bad.push(`'${n}': ${r}`); continue; }
    const W = f[0].length, H = f.length;
    if (W > VISTA_W || H > VISTA_H) { bad.push(`'${n}' is ${sizeOf(f)}, at most ${VISTA_W}x${VISTA_H}`); continue; }
    const a = own.anchors[n], h = isObj(a) ? a.horizon : undefined;
    if (isObj(a)) for (const k of Object.keys(a)) if (k !== 'horizon') bad.push(`anchor ${n}.${k} unknown: a layer has only its horizon`);
    if (!Number.isInteger(h) || h < 0 || h >= H) { bad.push(`'${n}': anchors.${n}.horizon must be a whole number from 0 to ${H - 1}, not ${say(h)}`); continue; }
    const solid = x => f.flatMap((row, y) => (y >= h && row[x] !== '.' ? [y] : [])).join(',');
    if (solid(0) !== solid(W - 1)) bad.push(`'${n}': seam: below the horizon, column 0 is solid at rows [${solid(0)}], column ${W - 1} at [${solid(W - 1)}]: the tiled layer shows a cut`);
    if (inks.length) {
      const odd = [...new Set(f.join(''))].filter(c => c !== '.' && !VISTA_CHARS.includes(c) && !slot(c));
      if (odd.length) bad.push(`'${n}': ${odd.map(c => `'${c}'`).join(', ')} ${odd.length === 1 ? 'is not a slot' : 'are not slots'} of the theme's vistaDay and vistaNight inks`);
    }
    const fire = fireBad(n, f);
    if (fire) bad.push(fire);
  }
  return out();
}

// The relief's contract (vista3d.js terrainOf: a world with vista3d "terrain" extrudes far, mid and near as rings of
// columns, a column as tall as its first inked row above the horizon). The problems of the layers of a vista sheet, as
// strings: every inked texel above the horizon 4-connected to the row just above it (a stray texel stands as a whole
// spike), the two seam columns' heights within RELIEF_SEAM rows (the ring meets itself). The smoke 's' is clear in 3D.
// A layer that is absent, or whose horizon is not a whole number inside it, is checkVista's to name, not this one's.
export const RELIEF_SEAM = 3;
export function terrainBad(frames, anchors) {
  const bad = [];
  for (const n of VISTA_LAYERS.filter(l => ['far', 'mid', 'near'].includes(l))) {
    const f = frames?.[n], hz = anchors?.[n]?.horizon;
    if (!Array.isArray(f) || !f.length || rowsBad(f) || !Number.isInteger(hz) || hz < 1 || hz >= f.length) continue;
    const rows = f.map(r => r.replace(/s/g, '.')), W = rows[0].length;
    const ink = (x, y) => y >= 0 && y < hz && x >= 0 && x < W && rows[y][x] !== '.';
    const height = x => { let y = 0; while (y < hz && rows[y][x] === '.') y++; return hz - y; };
    const seam = Math.abs(height(0) - height(W - 1));
    if (seam > RELIEF_SEAM) bad.push(`'${n}': relief seam: the end columns are ${height(0)} and ${height(W - 1)} rows high, at most ${RELIEF_SEAM} apart (the ring meets itself)`);
    const seen = new Set(), todo = [];
    for (let x = 0; x < W; x++) if (ink(x, hz - 1)) { seen.add((hz - 1) * W + x); todo.push([x, hz - 1]); }
    while (todo.length) {
      const [x, y] = todo.pop();
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (ink(a, b) && !seen.has(b * W + a)) { seen.add(b * W + a); todo.push([a, b]); }
    }
    const loose = [];
    for (let y = 0; y < hz; y++) for (let x = 0; x < W; x++) if (ink(x, y) && !seen.has(y * W + x)) loose.push(`${x},${y}`);
    if (loose.length) bad.push(`'${n}': relief: ${loose.length} floating texels, not 4-connected to the row above the horizon (each stands as a spike in 3D), first ${loose.slice(0, 4).join(' ')}: join them to the ridge, or put the thing in a landmark`);
  }
  return bad;
}

// ---- vista39: the vista's landmarks ----------------------------------------------------------------------------------
// The landmarks (spec D15, plan 2026-12-19-vista-landmarks.md): buildings carved in 3D from small drawn views
// (vox3d.js hull). Frames `<name> <view>`: S and E required per landmark, N, W and T optional. S, N, E, W one height;
// N as wide as S (U), W as wide as E (V); T, the plan, V rows of U. At most VISTA39_MAX.count landmarks (the frame's
// budget: one instanced draw), each at most w x w in plan and h tall. No anchor. Chars: the vista's slots and 'w'.
export const VISTA39_VIEWS = ['S', 'N', 'E', 'W', 'T'];
export const VISTA39_MAX = { count: 6, w: 96, h: 160 }; // 6: a world with no city (Orbital, spec D21) shows more
const LANDMARK = /^([a-z0-9-]+) ([A-Z])$/;
// A pack's vista39 without the frames this version does not know (a name not `<name> <view>`, or another view): as
// knownVista.
export function knownVista39(own) {
  if (!isObj(own) || !isObj(own.frames)) return { sheet: own, unknown: [] };
  const ok = n => { const m = n.match(LANDMARK); return !!m && VISTA39_VIEWS.includes(m[2]); };
  const all = Object.entries(own.frames), unknown = all.filter(([n]) => !ok(n)).map(([n]) => n);
  return { sheet: { ...own, frames: Object.fromEntries(all.filter(([n]) => ok(n))) }, unknown };
}
// The problems of a vista39 sheet, each starting 'vista39: '. Strict, as checkVista.
export function checkVista39(own, { day, night } = {}) {
  const bad = [], out = () => bad.map(m => `vista39: ${m}`);
  if (!isObj(own)) return ['vista39: not a sheet'];
  for (const k of ['frames', 'anchors']) if (!isObj(own[k])) bad.push(`${k} must be an object`);
  if (bad.length) return out();
  for (const n of Object.keys(own.anchors)) bad.push(`anchor ${n} unknown: a landmark has no anchor`);
  const inks = [day, night].filter(isObj), slot = c => inks.every(i => SLOT.test(c) && Object.hasOwn(i, c));
  const marks = new Map(), broken = new Set(); // name -> view -> rows; the landmarks with a frame already reported
  for (const [n, f] of Object.entries(own.frames)) {
    const m = n.match(LANDMARK);
    if (!m) { bad.push(`'${n}' is not '<name> <view>' (a name of a-z, 0-9 and -; a view of ${VISTA39_VIEWS.join(', ')})`); continue; }
    if (!VISTA39_VIEWS.includes(m[2])) { bad.push(`'${n}': ${m[2]} is not a view (${VISTA39_VIEWS.join(', ')})`); continue; }
    const r = rowsBad(f), was = bad.length;
    if (r) bad.push(`'${n}': ${r}`);
    else if (f.length > VISTA39_MAX.h) bad.push(`'${n}' is ${f.length} rows tall, at most ${VISTA39_MAX.h}`);
    else if (f[0].length > VISTA39_MAX.w) bad.push(`'${n}' is ${f[0].length} px wide, at most ${VISTA39_MAX.w}`);
    if (bad.length > was) { broken.add(m[1]); continue; }
    if (inks.length) {
      const odd = [...new Set(f.join(''))].filter(c => c !== '.' && c !== 'w' && c !== 'f' && !slot(c));
      if (odd.length) bad.push(`'${n}': ${odd.map(c => `'${c}'`).join(', ')} ${odd.length === 1 ? 'is not a slot' : 'are not slots'} of the theme's vistaDay and vistaNight inks`);
    }
    const fire = fireBad(n, f);
    if (fire) bad.push(fire);
    (marks.get(m[1]) ?? marks.set(m[1], {}).get(m[1]))[m[2]] = f;
  }
  for (const name of broken) if (!marks.has(name)) marks.set(name, {});
  if (marks.size > VISTA39_MAX.count) bad.push(`${marks.size} landmarks, at most ${VISTA39_MAX.count}`);
  for (const [name, v] of marks) {
    if (broken.has(name)) continue;
    const miss = ['S', 'E'].filter(k => !v[k]);
    if (miss.length) { bad.push(`${miss.map(k => `'${name} ${k}'`).join(' and ')} missing: a landmark needs its S and E views`); continue; }
    const h = v.S.length, U = v.S[0].length, V = v.E[0].length;
    for (const k of ['N', 'E', 'W']) if (v[k] && v[k].length !== h) bad.push(`'${name} ${k}' is ${v[k].length} rows, not S's height ${h}`);
    if (v.N && v.N[0].length !== U) bad.push(`'${name} N' is ${v.N[0].length} px wide, as wide as S (${U})`);
    if (v.W && v.W[0].length !== V) bad.push(`'${name} W' is ${v.W[0].length} px wide, as wide as E (${V})`);
    if (v.T && (v.T.length !== V || v.T[0].length !== U)) bad.push(`'${name} T' is ${sizeOf(v.T)}: the plan is ${U}x${V} (S's width x E's)`);
  }
  return out();
}

// ---- faces ---------------------------------------------------------------------------------------------------------
const KINDS = ['box', 'cyl', 'disc', 'top', 'bill', 'spire'];
const OBJECT_KEYS = ['front', 'd', 'recess', 'details', 'flatOnly'];
// The numbers the 39° builder loops on or sizes its buffer by (scene39.js bake, IsoBuf.box, faces.js disc and the
// recess loop, isohall.js depthOf): whole and capped, so a pack cannot make the drawing throw or hang. Shipped maxima
// (base and every world): d 30 (an object's and a detail's), recess depth 6, disc t 14; u 148, v 24, z 90 (at most
// 0.95 of their frame's larger side: TABLE leg 5's u, 87 of 92).
const D_MAX = 96; // an object's or a box detail's depth, from 1
const DEPTH_MAX = 16; // a recess's depth, from 1
const T_MAX = 32; // a disc's thickness, from 1
const SPAN = 2; // u, v, z: within SPAN x the frame's larger side, either way
const NUMS = ['d', 't', 'u', 'v', 'z']; // a detail's numbers, where given
const CAP = { d: D_MAX, t: T_MAX, depth: DEPTH_MAX };
const cols = d => Math.ceil(d / VS39); // faces.js cols
const DEEP = 6; // spires within spires

// The problems of a world's face objects (faces.json meta.objects) against the base's: `frames` the sprite frames
// the objects are cut from (MAPS as that world draws them), `faceFrames` its faces.png frames (optional), each named
// by one of its objects' faces. `exact`: each at its face's size (the base art's rule); else only what the drawing
// reads (the builder reads side, top, rim and recess frames with ?., so any size draws; a box detail's drawn front
// needs its rect's rows, and one the flat frame shows must not run off it). Each starts 'faces: '.
export function checkFaces(own, base, frames, faceFrames, opts) {
  const exact = isObj(opts) && opts.exact === true;
  const bad = [];
  if (!isObj(base)) return ['faces: no default objects'];
  if (!isObj(own)) return [`faces: the objects must be an object, not ${say(own)}`];
  const sizes = {}; // faces.png frame name -> [w, h], as the faces.js header names them
  const fronts = {}; // a detail's drawn front -> what its drawing needs: { rows (a box's), flat (the rows left below its y) }
  for (const [name, o] of Object.entries(own)) {
    const at = `faces: ${name}`, map = has(frames, name) ? frames[name] : null;
    if (!has(base, name)) { bad.push(`${at}: not an object of the default faces`); continue; }
    if (!map || rowsBad(map)) { bad.push(`${at}: no frame '${name}' to cut it from`); continue; }
    if (!isObj(o)) { bad.push(`${at} must be an object, not ${say(o)}`); continue; }
    const fw = map[0].length, fh = map.length, reach = SPAN * Math.max(fw, fh);
    // a number's problem, or null: d, t, depth whole from 1 to their cap; u, v, z within reach
    const num = (k, v) => (CAP[k] ? (Number.isInteger(v) && v >= 1 && v <= CAP[k] ? null : `${k} must be a whole number from 1 to ${CAP[k]}, not ${say(v)}`)
      : typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= reach ? null : `${k} must be a number within ${reach} of the frame, not ${say(v)}`);
    // a rect inside the frame (and inside `box`, a recess's: the builder reads the box's rows under it)
    const rect = (r, where, box) => {
      if (!Array.isArray(r) || r.length !== 4 || !r.every(Number.isInteger)) { bad.push(`${at}: ${where} rect must be four whole numbers, not ${say(r)}`); return false; }
      const [x, y, w, h] = r;
      if (x < 0 || y < 0 || w < 1 || h < 1 || x + w > fw || y + h > fh) { bad.push(`${at}: ${where} rect ${say(r)} is not inside its ${fw}x${fh} frame`); return false; }
      if (box && (x < box[0] || y < box[1] || x + w > box[0] + box[2] || y + h > box[1] + box[3])) { bad.push(`${at}: ${where} rect ${say(r)} is not inside its box ${say(box)}`); return false; }
      return true;
    };
    const list = (v, where) => { if (v === undefined) return []; if (Array.isArray(v)) return v; bad.push(`${at}: ${where} must be a list, not ${say(v)}`); return []; };
    const named = (p, where) => { if (!isObj(p)) { bad.push(`${at}: ${where} must be an object, not ${say(p)}`); return false; }
      if (typeof p.name !== 'string' || !p.name) { bad.push(`${at}: ${where} needs a name`); return false; } return true; };
    const recess = (v, where, pre, box, sized = true) => list(v, `${where} recess`).forEach((r, i) => {
      if (!named(r, `${where} recess ${i}`)) return;
      const ok = rect(r.rect, `${where} recess '${r.name}'`, box);
      const dp = r.depth === undefined ? null : num('depth', r.depth);
      if (dp) bad.push(`${at}: ${where} recess '${r.name}' ${dp}`);
      if (r.wall !== undefined && typeof r.wall !== 'string') bad.push(`${at}: ${where} recess '${r.name}' wall must be a colour char`);
      if (ok && sized && !dp && r.depth > 1) { sizes[`${pre} ${r.name} wall`] = [r.depth - 1, r.rect[3]]; sizes[`${pre} ${r.name} floor`] = [r.rect[2], r.depth - 1]; }
    });
    const part = (p, where, key, deep, flat) => {
      if (!named(p, where)) return;
      const w = `${where} '${p.name}'`;
      if (!KINDS.includes(p.kind)) bad.push(`${at}: ${w} kind ${say(p.kind)} unknown (${KINDS.join(', ')})`);
      const ok = rect(p.rect, w);
      for (const k of NUMS) { const e = p[k] === undefined ? null : num(k, p[k]); if (e) bad.push(`${at}: ${w} ${e}`); }
      if (p.kind === 'box' && p.d === undefined) bad.push(`${at}: ${w} is a box without its depth d`);
      if (p.rim !== undefined && typeof p.rim !== 'string') bad.push(`${at}: ${w} rim must be a colour char`);
      recess(p.recess, w, `${name} ${key}`, ok ? p.rect : undefined);
      if (p.kind === 'spire' && (!Array.isArray(p.parts) || !p.parts.length)) bad.push(`${at}: ${w} is a spire without parts`);
      if (p.parts !== undefined) {
        if (deep >= DEEP) { bad.push(`${at}: ${w} parts nested too deep`); return; }
        list(p.parts, `${w} parts`).forEach((q, i) => part(q, `${w} part ${i}`, `${key}/${q?.name}`, deep + 1, flat));
        return; // its parts carry its faces
      }
      if (!ok) return;
      const [, , pw, ph] = p.rect;
      if (p.kind === 'box') { sizes[`${name} ${key} side`] = [cols(p.d), ph]; sizes[`${name} ${key} top`] = [pw, cols(p.d)]; }
      if (p.kind === 'cyl') sizes[`${name} ${key} top`] = [pw, cols(pw)];
      if (p.kind === 'disc') sizes[`${name} ${key} rim`] = [pw, ph];
      sizes[`${name} ${key} front`] = [pw, ph]; // a drawn front for a detail its frame shows only top-down
      fronts[`${name} ${key} front`] = { rows: p.kind === 'box' ? ph : 1, flat: flat ? fh - p.rect[1] : Infinity };
    };
    for (const k of Object.keys(o)) if (!OBJECT_KEYS.includes(k)) bad.push(`${at}: ${k} is not a key of an object`);
    const od = o.d === undefined ? null : num('d', o.d);
    if (od) bad.push(`${at}: ${od}`);
    const front = o.front !== undefined && rect(o.front, 'front');
    if (front) { sizes[`${name} side`] = [cols(o.d), o.front[3]]; sizes[`${name} top`] = [o.front[2], cols(o.d)]; }
    recess(o.recess, 'front', name, front ? o.front : undefined, front); // a main box's recess: inside it, its frames only with it
    list(o.details, 'details').forEach((p, i) => part(p, `detail ${i}`, p?.name, 0, !p?.only39));
    list(o.flatOnly, 'flatOnly').forEach((p, i) => { if (named(p, `flatOnly ${i}`)) rect(p.rect, `flatOnly '${p.name}'`); });
  }
  if (faceFrames !== undefined) {
    if (!isObj(faceFrames)) bad.push(`faces: the face frames must be an object, not ${say(faceFrames)}`);
    else for (const [k, f] of Object.entries(faceFrames)) {
      const r = rowsBad(f), s = Object.hasOwn(sizes, k) ? sizes[k] : null;
      if (!s) bad.push(`faces: frame '${k}' belongs to no box, cylinder, disc or recess`);
      else if (r) bad.push(`faces: frame '${k}': ${r}`);
      else if (exact) { if (f[0].length !== s[0] || f.length !== s[1]) bad.push(`faces: '${k}' size must be ${s[0]}x${s[1]}, not ${sizeOf(f)}`); }
      else if (fronts[k] && (f.length < fronts[k].rows || f.length > fronts[k].flat)) bad.push(`faces: '${k}' size must be ${fronts[k].rows} to ${fronts[k].flat} rows, not ${f.length}`);
    }
  }
  return bad;
}
