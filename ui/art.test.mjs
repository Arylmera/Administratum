import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { decodePng } from './png.js';
import { loadSheet } from './art.js';
import { BASE } from './theme.js';
import { SCRIBE, SCRIBE_AT, ADEPT, ADEPT_AT, ADEPT39, ADEPT39_AT, marked, MAGOS, MAGOS_AT, MAGOS39, SCRIBE39, WATCH, WATCH_AT, PROP_AT, MAPS, SHEET_OF, ROOM, RES, ART, FAMILIES39 } from './sprites.js';
import { THEMES, setTheme, t, resolve } from './theme.js';
import { BREAKOUT_SIZES, ENCLAVE_SIZES } from './layout.js';
import { markOf, bodyOf, bodyOf39, liftOf } from './actors.js';
import { catalog } from './spritecatalog.js';
import { checkSheet, checkVista, checkVista39, VISTA39_MAX } from './artcheck.js';
import { loadAllArt } from './sprites.js';
await loadAllArt(); // sprites.js loads the active theme's art only: these tests visit every world

// A PNG as an editor might write it: any colour type / depth, a chosen filter per row.
function encode(w, h, type, depth, rows, filters, { plte, trns } = {}) {
  const ch = { 6: 4, 2: 3, 3: 1 }[type], bpp = Math.max(1, (ch * depth) / 8), stride = Math.ceil((w * ch * depth) / 8);
  const out = [];
  rows.forEach((row, y) => {
    const f = filters[y % filters.length], prev = y ? rows[y - 1] : new Uint8Array(stride);
    out.push(f);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? row[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
      const pred = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f];
      out.push((row[i] - pred) & 255);
    }
  });
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(t, 4); Buffer.from(d).copy(b, 8); return b; }; // CRC unchecked
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w); ihdr.writeUInt32BE(h, 4); ihdr[8] = depth; ihdr[9] = type;
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), ...(plte ? [chunk('PLTE', plte)] : []),
    ...(trns ? [chunk('tRNS', trns)] : []), chunk('IDAT', zlib.deflateSync(Buffer.from(out))), chunk('IEND', [])]));
}
const px = (img, x, y) => [...img.rgba.subarray((y * img.w + x) * 4, (y * img.w + x) * 4 + 4)];

// RGBA and RGB through every filter type.
const W = 5, H = 5, colour = (x, y) => [x * 50, y * 50, (x * y * 13) & 255, x === 2 ? 0 : 255];
const rgbaRows = Array.from({ length: H }, (_, y) => Uint8Array.from({ length: W * 4 }, (_, i) => colour(i >> 2, y)[i & 3]));
for (const f of [0, 1, 2, 3, 4]) {
  const img = await decodePng(encode(W, H, 6, 8, rgbaRows, [f]));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) assert.deepEqual(px(img, x, y), colour(x, y), `RGBA filter ${f} at ${x},${y}`);
}
const rgbRows = rgbaRows.map(r => Uint8Array.from({ length: W * 3 }, (_, i) => r[(i / 3 | 0) * 4 + i % 3]));
const rgb = await decodePng(encode(W, H, 2, 8, rgbRows, [4, 1, 3, 2, 0]));
assert.deepEqual(px(rgb, 3, 2), [...colour(3, 2).slice(0, 3), 255]);
// Indexed, 8 and 4 bit, index 0 transparent.
const plte = [0, 0, 0, 255, 0, 0, 0, 255, 0], trns = [0];
const idx = (x, y) => (x + y) % 3;
const rows8 = Array.from({ length: H }, (_, y) => Uint8Array.from({ length: W }, (_, x) => idx(x, y)));
const rows4 = rows8.map(r => Uint8Array.from({ length: Math.ceil(W / 2) }, (_, i) => (r[2 * i] << 4) | (r[2 * i + 1] ?? 0)));
for (const [depth, rows] of [[8, rows8], [4, rows4]]) {
  const img = await decodePng(encode(W, H, 3, depth, rows, [0, 1, 2, 3, 4], { plte, trns }));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y);
    assert.deepEqual(px(img, x, y), [...plte.slice(i * 3, i * 3 + 3), i ? 255 : 0], `indexed ${depth} bit at ${x},${y}`);
  }
}
await assert.rejects(decodePng(new Uint8Array(16)), /not a PNG/);

// key.gpl: a unique colour per palette char, each within a few steps of its Tier II colour (same look).
const key = fs.readFileSync(new URL('./art/key.gpl', import.meta.url), 'utf8').split('\n')
  .map(l => l.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S)/)).filter(Boolean).map(m => ({ c: m[4], rgb: [+m[1], +m[2], +m[3]] }));
assert.deepEqual(key.map(k => k.c).sort(), Object.keys(BASE).sort(), 'key.gpl has every palette char once');
assert.equal(new Set(key.map(k => k.rgb.join())).size, key.length, 'key.gpl colours are unique');
for (const { c, rgb } of key) {
  const base = [1, 3, 5].map(i => parseInt(BASE[c].slice(i, i + 2), 16));
  assert.ok(rgb.every((v, i) => Math.abs(v - base[i]) <= 4), `key '${c}' strays from Tier II`);
}

// The sheets: every family loads, no frame name is defined twice, characters have their walk frames and feet.
const sheets = Object.fromEntries(await Promise.all(fs.readdirSync(new URL('./art/', import.meta.url)).filter(f => f.endsWith('.json') && f !== 'faces.json') // the default art (themes' art: below; faces.json: faces.test.mjs)
  .map(async f => [f.slice(0, -5), await loadSheet(f.slice(0, -5))])));
const owner = {};
for (const [fam, sh] of Object.entries(sheets)) for (const n of Object.keys(sh.frames)) {
  if (['scribe', 'adept', 'magos', 'watch', 'vista', 'vista39', ...FAMILIES39].includes(fam) || fam.startsWith('room-')) continue; // characters (flat and 39°), the vista's layers and landmarks and room tiles: named per family
  assert.ok(!owner[n], `frame ${n} in both ${owner[n]} and ${fam}`); owner[n] = fam;
}
for (const n of Object.keys(MAPS)) assert.ok(SHEET_OF[n] && sheets[SHEET_OF[n]], `MAPS.${n} has no sheet`);
assert.deepEqual(Object.keys(owner).sort(), Object.keys(MAPS).filter(n => SHEET_OF[n] !== 'scribe').sort(), 'every prop frame is a MAPS sprite');
assert.ok(sheets.vista && Object.keys(sheets.vista.frames).length, 'ui/art/vista.json: the base vista loads');
for (const n of Object.keys(sheets.vista.frames)) assert.ok(!(n in MAPS), `vista layer ${n} is not a MAPS sprite`);
for (const fam of ['scribe', 'adept', 'watch']) for (const dir of ['down', 'up', 'right']) for (const i of [0, 1, 2]) assert.ok(sheets[fam].frames[`${dir} ${i}`], `${fam} ${dir} ${i}`);
assert.deepEqual(SCRIBE_AT, { feet: { x: 8, y: 17 }, arm: { x: 14, y: 9 }, armL: { x: 0, y: 9 }, scroll: { x: 14, y: 8 }, 'glyph up': { x: 3, y: 4 }, 'glyph down': { x: 12.5, y: 3 }, rank: {} }); // the mechadendrites hang from under the hood; the agy mark on the back and the hood (agy.test.mjs)
assert.deepEqual(ADEPT_AT, { feet: { x: 6, y: 14 }, 'glyph down': { x: 3, y: 7 }, 'glyph up': { x: 3.5, y: 7 }, rank: {} });
assert.deepEqual(WATCH_AT, { feet: { x: 8, y: 18 }, light: { x: 14, y: 14 } });
assert.ok(sheets.watch.frames.ring, 'watch ring');
assert.deepEqual(WATCH.left[0], WATCH.right[0].map(r => [...r].reverse().join('')));
assert.deepEqual(MAGOS_AT, { arm: { x: 0, y: 0 }, chest: { x: 13, y: 15 }, eyeL: { x: 13, y: 9.5 }, eyeR: { x: 14.5, y: 9.5 }, claw: { x: 20.5, y: 17.5 } });
assert.ok(sheets.magos.frames.body.every(r => r.startsWith('.'.repeat(10))), 'the Magos body leaves the arm columns to the arm frame');
assert.deepEqual(SCRIBE.left[0], SCRIBE.right[0].map(r => [...r].reverse().join('')));
// Prop anchors: the ones the drawing code reads exist, and every point / rect lies on the art-pixel grid.
const need = { DESK: ['screen', 'lamp', 'seals', 'candle', 'slate', 'shadow', 'paper', 'pile', 'cog', 'puff'],
  LECTERN: ['screen', 'lamp', 'seals', 'candle', 'slate', 'shadow', 'paper', 'pile', 'cog', 'puff'],
  CONSOLE: ['screen', 'lamp', 'seals', 'shadow', 'paper', 'pile', 'light'], COGITATOR: ['screen', 'wave', 'bars', 'lamps', 'drums', 'vents'],
  GATE: ['entry', 'opening', 'leafL', 'leafR', 'slide'], SKULL: ['centre', 'carry', 'beam'] };
for (const [name, keys] of Object.entries(need)) for (const k of keys) {
  assert.ok(PROP_AT[name]?.[k], `PROP_AT.${name}.${k}`);
  for (const v of [PROP_AT[name][k]].flat(2)) assert.ok(Number.isInteger(v * RES), `PROP_AT.${name}.${k} off the art grid`);
}
assert.equal(PROP_AT.DESK.seals.length, 3, 'a desk keeps up to 3 commit seals');
assert.deepEqual(PROP_AT.GATE.opening, [8, 5, 16, 22]);
// Room tiles: every tile scene.js draws exists, fill rules are known, nine-slice edges fit, `top` rows match their tile.
const scene = fs.readFileSync(new URL('./scene.js', import.meta.url), 'utf8');
const drawn = new Set([...scene.matchAll(/tile\(g2?, '([^']+)'/g)].map(m => m[1]));
for (const d of ['sanctum', 'refectory']) for (const s of ['open', 'closed']) drawn.add(`door ${d} ${s}`);
for (const b of ['beacon on', 'beacon off', 'beacon cage']) drawn.add(b);
assert.ok(drawn.size > 20, 'found the tiles scene.js draws');
for (const n of drawn) assert.ok(ROOM.frames[n], `room tile '${n}' is missing`);
for (const [n, t] of Object.entries(ROOM.tiles)) {
  assert.ok(['repeat', 'repeat-x', 'repeat-y', 'nine', 'once', undefined].includes(t.fill), `${n}: fill ${t.fill}`);
  const f = ROOM.frames[n];
  if (t.fill === 'nine') assert.ok(2 * t.edge < f.length && 2 * t.edge < f[0].length, `${n}: edges larger than the tile`);
  if (t.top) assert.deepEqual([ROOM.frames[t.top].length, ROOM.frames[t.top][0].length], [f.length, f[0].length], `${n}: top tile size`);
  for (const m of t.mix ?? []) assert.deepEqual([ROOM.frames[m].length, ROOM.frames[m][0].length], [f.length, f[0].length], `${n}: mix '${m}' size`);
  if (t.mix) assert.ok(t.fill === 'repeat' && !t.top, `${n}: mix only on a plain repeat`);
}
for (const n of ['door sanctum open', 'door sanctum closed', 'door refectory open', 'door refectory closed']) assert.ok(ROOM.anchors[n]?.door, `${n}: door anchor`);
// Themes' own art: only families a theme declares, each frame redrawn at the default's size, anchors known by name.
const dirs = fs.readdirSync(new URL('./art/', import.meta.url), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
for (const id of dirs) assert.ok(THEMES[id]?.art?.length, `ui/art/${id}/ is no theme's art (theme.art)`);
for (const [id, fams] of Object.entries(ART.themed)) for (const [fam, sh] of Object.entries(fams)) {
  assert.ok(fs.existsSync(new URL(`./art/${id}/${fam}.png`, import.meta.url)), `${id}/${fam}.png`);
  if (fam === 'vista' || fam === 'vista39') continue; // free sizes: checkVista, checkVista39, below
  assert.deepEqual(checkSheet(`${id}/${fam}`, sh, ART.base[fam]), [], `${id}/${fam}: frames of the default's at its size, anchors and fill rules of its shape (artcheck.js)`);
}
// The vista, strict (a shipped sheet's unknown layer is a problem): the base's with Ordo Administratum's inks, each
// theme's own with its inks. The seam clause is vacuous on sound art: artcheck.test.mjs's cut fixtures prove it.
{
  const inks = id => { const k = resolve(THEMES[id]).ink; return { day: k.vistaDay, night: k.vistaNight }; };
  assert.deepEqual(checkVista(ART.base.vista, inks('tier2')), [], 'the base vista (artcheck.js checkVista)');
  for (const [id, fams] of Object.entries(ART.themed)) if (fams.vista) assert.deepEqual(checkVista(fams.vista, inks(id)), [], `${id}/vista (artcheck.js checkVista)`);
  // the landmarks (vista39, spec D15, D21): strict, each world's with its inks; 2 to 6 a world (at most VISTA39_MAX.count is
  // the pack's limit); every window a whole 2x2 cell on the even grid of its view (the 3D lit hash's cell, bottom up)
  const sheets39 = [['tier2', ART.base.vista39], ...Object.entries(ART.themed).filter(([, f]) => f.vista39).map(([id, f]) => [id, f.vista39])];
  assert.ok(Object.keys(ART.base.vista39.frames).length, 'ui/art/vista39.*: the base landmarks');
  for (const [id, sh] of sheets39) {
    assert.deepEqual(checkVista39(sh, inks(id)), [], `${id}/vista39 (artcheck.js checkVista39)`);
    const n = new Set(Object.keys(sh.frames).map(f => f.split(' ')[0])).size;
    assert.ok(n >= 2 && n <= VISTA39_MAX.count, `${id}/vista39: ${n} landmarks, 2 to ${VISTA39_MAX.count}`);
    for (const [f, rows] of Object.entries(sh.frames)) for (let r = 0; r < rows.length; r++) for (let x = 0; x < rows[r].length; x++) {
      if (rows[r][x] !== 'w') continue;
      const z = rows.length - 1 - r, x0 = x & ~1, z0 = z & ~1, at = (a, b) => rows[rows.length - 1 - b]?.[a];
      assert.ok(at(x0, z0) === 'w' && at(x0 + 1, z0) === 'w' && at(x0, z0 + 1) === 'w' && at(x0 + 1, z0 + 1) === 'w', `${id}/vista39 ${f}: the window at ${x}, row ${r} is a whole 2x2 cell on the even grid`);
    }
  }
}
// The 3D tower field's contract (vista3d.js: clear columns above the horizon split a layer into towers, a row's run is
// one square tier), on every vista a world extrudes as towers (vista3d neither 'none' nor 'terrain', spec D12, D17, D21): far, mid and near keep columns
// 0 and W-1 clear above the horizon (no tower cut by the seam), towers at least 2 clear columns apart, each standing on
// one base, one span per row. Returns each layer's towers for the art direction below.
const towersOf = (id, { frames, anchors }) => {
  const out = {};
  for (const n of ['far', 'mid', 'near']) {
    const rows = frames[n].map(r => r.replace(/s/g, '.')), hz = anchors[n].horizon, W = rows[0].length; // the smoke is clear in 3D (vista3d.js)
    const inked = x => rows.slice(0, hz).some(r => r[x] !== '.');
    assert.ok(!inked(0) && !inked(W - 1), `${id} vista ${n}: columns 0 and ${W - 1} clear above the horizon (no tower cut by the seam)`);
    const runs = [];
    for (let x = 0; x < W; x++) if (inked(x)) { if (runs.length && runs.at(-1)[1] === x - 1) runs.at(-1)[1] = x; else runs.push([x, x]); }
    runs.forEach(([a, b], i) => {
      if (i) assert.ok(a - runs[i - 1][1] - 1 >= 2, `${id} vista ${n}: towers at x ${runs[i - 1][0]} and ${a} at least 2 clear columns apart`);
      const solid = rows[hz - 1].slice(a, b + 1).replace(/^\.+|\.+$/g, '');
      assert.ok(solid.length && !solid.includes('.'), `${id} vista ${n}: the tower at x ${a}..${b} stands on one base`);
      const top = rows.findIndex(r => r.slice(a, b + 1) !== '.'.repeat(b - a + 1));
      // one span per row: a row's tier in 3D is one square, so two spans side by side would fill to a slab
      for (let y = top; y < hz; y++) assert.ok(!rows[y].slice(a, b + 1).replace(/^\.+|\.+$/g, '').includes('.'), `${id} vista ${n}: the tower at x ${a}..${b}, row ${y}: one span (join it by a ledge, or split it off by 2 clear columns)`);
    });
    out[n] = { rows, hz, runs };
  }
  return out;
};
for (const [id, fams] of Object.entries(ART.themed)) if (fams.vista && !['none', 'terrain'].includes(resolve(THEMES[id]).vista3d)) towersOf(id, fams.vista);
// The relief's contract (vista3d.js terrainOf, spec D21, D24), on every vista a world extrudes as terrain: far, mid and
// near each a ring of columns, a column as tall as its first inked row above the horizon. So: every inked texel
// 4-connected to the horizon row (0 floating pixels: a stray texel stands as a whole column), the two seam columns
// within 3 rows (the ring meets itself). A world whose relief is one continuous ring (UNBROKEN: Sunset Drive's range,
// mesas and dunes, D24) also has no column clear above the horizon; the others leave gaps on purpose (Arcane Tower's
// near rocks over the cloud sea, Darwin's coast). The smoke 's' is clear in 3D.
const UNBROKEN = new Set(['synth']);
const reliefOf = (id, { frames, anchors }) => {
  for (const n of ['far', 'mid', 'near']) {
    const rows = frames[n].map(r => r.replace(/s/g, '.')), hz = anchors[n].horizon, W = rows[0].length;
    const ink = (x, y) => y >= 0 && y < hz && x >= 0 && x < W && rows[y][x] !== '.';
    const height = x => { let y = 0; while (y < hz && rows[y][x] === '.') y++; return hz - y; };
    if (UNBROKEN.has(id)) for (let x = 0; x < W; x++) assert.ok(height(x) > 0, `${id} vista ${n}: column ${x} clear above the horizon (a hole in the relief)`);
    assert.ok(Math.abs(height(0) - height(W - 1)) <= 3, `${id} vista ${n}: the seam columns ${height(0)} and ${height(W - 1)} rows high`);
    const seen = new Set(), todo = [];
    for (let x = 0; x < W; x++) if (ink(x, hz - 1)) { seen.add((hz - 1) * W + x); todo.push([x, hz - 1]); }
    while (todo.length) {
      const [x, y] = todo.pop();
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (ink(a, b) && !seen.has(b * W + a)) { seen.add(b * W + a); todo.push([a, b]); }
    }
    const loose = [];
    for (let y = 0; y < hz; y++) for (let x = 0; x < W; x++) if (ink(x, y) && !seen.has(y * W + x)) loose.push(`${x},${y}`);
    assert.equal(loose.length, 0, `${id} vista ${n}: ${loose.length} floating texels (not 4-connected to the horizon row), first ${loose.slice(0, 4).join(' ')}`);
  }
};
const TERRAIN = Object.entries(ART.themed).filter(([id, fams]) => fams.vista && resolve(THEMES[id]).vista3d === 'terrain');
assert.ok(TERRAIN.length >= 4 && [...UNBROKEN].every(id => TERRAIN.some(([t]) => t === id)), `the terrain worlds: ${TERRAIN.map(([id]) => id).join(', ')}`); // tower, vault, darwin, synth: never an empty set
for (const [id, fams] of TERRAIN) reliefOf(id, fams.vista);
// Every vista, extruded or not: each window ('w', any layer) a whole 2x2 cell on the even grid, the lit hash's cell in
// the flat and 39° glass (vista.js layerImage) as in 3D.
for (const [id, { frames }] of [['tier2', ART.base.vista], ...Object.entries(ART.themed).filter(([, f]) => f.vista).map(([id, f]) => [id, f.vista])]) {
  for (const [n, rows] of Object.entries(frames)) rows.forEach((r, y) => [...r].forEach((k, x) => {
    if (k !== 'w') return;
    const x0 = x & ~1, y0 = y & ~1;
    assert.ok(rows[y0][x0] === 'w' && rows[y0][x0 + 1] === 'w' && rows[y0 + 1]?.[x0] === 'w' && rows[y0 + 1]?.[x0 + 1] === 'w', `${id} vista ${n}: the window at ${x},${y} is a whole 2x2 cell on the even grid`);
  }));
}

// The base vista's art direction (Ordo Administratum's hive city, spec 2026-12-19-vista-design.md D16): thin separate
// spires, so the 3D view's tower field gets towers, not walls. Base only: other worlds' scenes need not be spires.
{
  const { frames, anchors } = ART.base.vista;
  const MIN_RUNS = { far: 10, mid: 8, near: 5 }, spires = towersOf('tier2', ART.base.vista);
  for (const [n, min] of Object.entries(MIN_RUNS)) {
    const { rows, hz, runs } = spires[n];
    assert.ok(runs.length >= min, `vista ${n}: ${runs.length} spires above the horizon, at least ${min}`);
    for (const [a, b] of runs) {
      const solid = rows[hz - 1].slice(a, b + 1).replace(/^\.+|\.+$/g, '');
      const top = rows.findIndex(r => r.slice(a, b + 1) !== '.'.repeat(b - a + 1)), aspect = (hz - top) / solid.length;
      assert.ok(aspect >= 3 && aspect <= 8, `vista ${n}: the spire at x ${a}..${b} is ${hz - top} rows over a ${solid.length} px base (aspect 1:${aspect.toFixed(1)}, want 1:3 to 1:8)`);
    }
  }
  const chars = n => new Set(frames[n].join('').replace(/\./g, ''));
  for (const n of ['far', 'low']) assert.deepEqual([...chars(n)].sort(), ['1', '2'], `vista ${n}: two shades, no window`);
  for (const n of ['mid', 'near']) {
    const c = chars(n), slots = [...c].filter(k => k !== 'w').length, rows = frames[n], hz = anchors[n].horizon;
    assert.ok(c.has('w') && slots >= 3 && slots <= 4, `vista ${n}: 3-4 shades and windows`);
    // the windows where the glass and the 3D towers show them (above the horizon), denser in each spire's lower third
    const count = parts => { const s = parts.join(''); return [(s.match(/w/g) ?? []).length, s.replace(/\./g, '').length]; };
    const [wAll, inkAll] = count(rows.slice(0, hz));
    assert.ok(wAll / inkAll >= 0.04, `vista ${n}: ${(100 * wAll / inkAll).toFixed(1)} % of the ink above the horizon is windows, at least 4 %`);
    let low = [0, 0], high = [0, 0];
    for (const [a, b] of spires[n].runs) {
      const top = rows.findIndex(r => r.slice(a, b + 1) !== '.'.repeat(b - a + 1)), cut = hz - Math.round((hz - top) / 3);
      const l = count(rows.slice(cut, hz).map(r => r.slice(a, b + 1))), h = count(rows.slice(top, cut).map(r => r.slice(a, b + 1)));
      low = [low[0] + l[0], low[1] + l[1]]; high = [high[0] + h[0], high[1] + h[1]];
    }
    assert.ok(low[0] / low[1] > high[0] / Math.max(1, high[1]), `vista ${n}: windows denser in the spires' lower third (${low[0]}/${low[1]}) than above (${high[0]}/${high[1]})`);
  }
}
// The shell cog's turn (scene.js spinCog) is one set: a world that redraws one SHELL_COG frame redraws them all, so its
// turn never mixes in the 40k cog's frames.
const cogTurn = Object.keys(ART.base.workstations.frames).filter(n => n.startsWith('SHELL_COG_'));
assert.ok(cogTurn.length, 'the base art has the cog turn');
for (const [id, fams] of Object.entries(ART.themed)) {
  const own = Object.keys(fams.workstations?.frames ?? {}).filter(n => n.startsWith('SHELL_COG_'));
  if (own.length) assert.deepEqual(own.sort(), [...cogTurn].sort(), `${id}/workstations: the cog's whole turn or none`);
}
// The Watchman's light source must sit on his `light` anchor: that pixel is non-transparent in every non-mirrored
// frame (flat left is a mirror of right, with its own x; 39° has no mirrors), base art and every theme with its own
// watch/watch39 sheet. Mutation-check: nudging a world's light anchor a few px onto empty pixels in its JSON must
// fail this (checked by hand, not re-run here, since it would mean editing a committed art file).
const litAt = (frames, name, [ax, ay]) => assert.ok(frames[name]?.[ay]?.[ax] && frames[name][ay][ax] !== '.', `${name}: light anchor (${ax},${ay}) is off the art`);
for (const [world, flat, w39] of [['base', sheets.watch, sheets.watch39], ...Object.entries(ART.themed).filter(([, f]) => f.watch).map(([id, f]) => [id, f.watch, f.watch39])]) {
  const [fx, fy] = flat.anchors.light;
  for (const dir of ['up', 'down', 'right']) for (const i of [0, 1, 2]) litAt(flat.frames, `${dir} ${i}`, [fx, fy]);
  litAt(flat.frames, 'ring', [fx, fy]);
  if (w39 && Object.keys(w39.frames).length) {
    const [wx, wy] = w39.anchors.light;
    for (const dir of ['E', 'W', 'S', 'N']) for (const i of [0, 1, 2]) litAt(w39.frames, `${dir} ${i}`, [wx, wy]);
    litAt(w39.frames, 'ring', [wx, wy]);
  }
}
// Switching: a theme's frames come in, a theme without art keeps the default, and back again.
const plain = { banner: MAPS.BANNER, table: MAPS.TABLE };
setTheme('cyber');
assert.notDeepEqual(MAPS.BANNER, plain.banner, 'cyber brings its banner');
assert.equal(SHEET_OF.BANNER, 'cyber/walls');
setTheme('forge'); // a palette-only theme
assert.equal(MAPS.BANNER, plain.banner, 'a theme without art draws the default');
assert.equal(MAPS.TABLE, plain.table);
assert.equal(SHEET_OF.BANNER, 'walls');
// the shut claw goes with the body it was drawn for: a world that redraws its Magos never wears the 40k claw
setTheme('tower');
assert.equal(MAGOS.claw, undefined, 'tower: no base claw over its own Magos');
assert.equal(MAGOS39.claw, undefined, 'tower: no base claw over its own 39° Magos');
// A scribe's arms (actors.js drawCarried): a world's own body has them, so no separate arms (never the 40k's lent over
// it), in both views; the 40k robe has none, so its art draws mechadendrites; a finished turn's scroll rises (liftOf),
// eased up over 0.3 s
const desk = status => ({ s: { status, context: null }, pose: 'desk', x: 50, y: 50, dir: 'up', wait: 0, fx: [] });
for (const id of ['cyber', 'orbital', 'tower', 'vault', 'darwin']) {
  setTheme(id);
  assert.deepEqual([MAPS.ARM, MAPS.ARM_L, SCRIBE39.arm, SCRIBE39.armL], [undefined, undefined, undefined, undefined], `${id}: its arms are its body's`);
  assert.equal(bodyOf(desk('busy')).map, SCRIBE.up[0], `${id}: at its desk, its back as it walks`);
}
setTheme('forge');
assert.ok(MAPS.ARM && MAPS.ARM_L && SCRIBE39.arm && SCRIBE39.armL, 'a palette-only theme keeps the base arms in both views');
setTheme('tier2');
assert.ok(MAGOS.claw && MAGOS39.claw, 'the base Magos has its claw in both views');
assert.equal(SHEET_OF.ARM, 'scribe');
assert.deepEqual([liftOf(desk('busy')).lift, liftOf({ ...desk('idle'), fx: [{ kind: 'task-done', t: 0.15 }] }).lift, liftOf({ ...desk('idle'), fx: [{ kind: 'task-done', t: 0.3 }] }).lift],
  [0, 2, 4], 'the finished scroll eases up');
// the adept's subagent kind glyph (actors.js): the built-in kinds by exact name in any case, any other the generic one
assert.deepEqual(['Explore', 'explore', 'PLAN', 'general-purpose', 'code-explorer', 'my-agent', 'agent', undefined, null].map(markOf),
  ['explore', 'explore', 'plan', 'general', 'custom', 'custom', 'custom', 'custom', 'custom']);
const KINDS = ['explore', 'plan', 'general', 'custom'];
const kindsDrawn = tag => { for (const [F, A, faces] of [[ADEPT, ADEPT_AT, ['down', 'up']], [ADEPT39, ADEPT39_AT, ['S', 'E', 'N', 'W']]]) for (const f of faces) {
  const by = KINDS.map(k => marked(F[f][0], F, A, f, k)), at = A[`glyph ${f}`], g = F.marks['glyph plan'];
  assert.equal(new Set([F[f][0], ...by].map(m => m.join('|'))).size, 5, `${tag} ${f}: each kind its own glyph, none the plain frame`);
  assert.equal(marked(F[f][0], F, A, f, 'explore'), by[0], `${tag} ${f}: one map per frame and kind (the sprite cache's identity)`);
  g.forEach((row, j) => [...row].forEach((c, i) => c === '.' || assert.equal(by[1][at.y * RES + j][at.x * RES + i], c, `${tag} ${f}: the plan glyph at its anchor`))); // '.' leaves the body
} };
kindsDrawn('tier2');
const basePlan = [ADEPT.marks['glyph plan'], ADEPT39.marks['glyph plan']];
assert.equal(marked(ADEPT.right[0], ADEPT, ADEPT_AT, 'right', 'explore'), ADEPT.right[0], 'the side view: no glyph');
const adept = kind => ({ h: { kind }, x: 50, y: 50, pose: 'console', target: { dir: 'up' } }); // at its console, its back to us
assert.equal(bodyOf(adept('Plan')).map, marked(ADEPT.up[0], ADEPT, ADEPT_AT, 'up', 'plan'), 'a Plan adept wears the plan glyph');
assert.equal(bodyOf39(adept('reviewer')).map, marked(ADEPT39.N[0], ADEPT39, ADEPT39_AT, 'N', 'custom'), 'a custom agent the generic one (39°)');
setTheme('forge');
assert.equal(Object.keys(ADEPT.marks).length, 4, 'forge: a palette-only theme wears the base glyphs');
for (const id of ['cyber', 'orbital', 'tower', 'vault', 'darwin']) { // a world's own adept wears its own glyphs, never the 40k ones
  setTheme(id);
  assert.notDeepEqual([ADEPT.marks['glyph plan'], ADEPT39.marks['glyph plan']], basePlan, `${id}: its own glyphs`);
  kindsDrawn(id);
}
setTheme('tier2');
// the floor's veined variants likewise: mixed in where the floor is the base one, dropped where a world redraws its floor
assert.deepEqual(ROOM.tiles.floor.mix, ['floor vent', 'floor bolts']);
setTheme('forge');
assert.equal(ROOM.tiles.floor.mix.length, 2, 'forge: a palette-only theme mixes the base veins');
setTheme('cyber');
assert.equal(ROOM.tiles.floor.mix?.length ?? 0, 0, 'cyber: its own floor, not the base marble');
setTheme('tier2');
{ // the mix, seeded by the cell: every variant shows, the plain grate stays the bulk, the same cell always the same frame
  const { cellFrame } = await import('./room.js'), seen = {};
  for (let y = 0; y < 10; y++) for (let x = 0; x < 40; x++) { const n = cellFrame('floor', x, y); seen[n] = (seen[n] ?? 0) + 1; assert.equal(cellFrame('floor', x, y), n); }
  for (const m of ROOM.tiles.floor.mix) assert.ok(seen[m] > 0, `floor: '${m}' never laid`);
  assert.ok(seen.floor > 300, 'floor: the plain marble is most cells');
}
assert.equal(MAPS.BANNER, plain.banner);
assert.equal(SHEET_OF.BANNER, 'walls');

// the break-out room: every theme draws all of its frames, at the contract's sizes, and names its room
for (const id of Object.keys(THEMES)) {
  setTheme(id);
  for (const [n, [w, h]] of Object.entries(BREAKOUT_SIZES)) {
    assert.ok(MAPS[n], `${id}: ${n}`);
    assert.deepEqual([Math.max(...MAPS[n].map(r => r.length)), MAPS[n].length], [w, h], `${id}: ${n} size`);
  }
  assert.ok(t('breakout') && t('breakout') !== 'breakout', `${id}: room name`);
  // a custom room (O10): every frame, at the break-out room's sizes, each with a sash part (y) for the rule's colour
  for (const [n, [w, h]] of Object.entries(ENCLAVE_SIZES)) {
    assert.ok(MAPS[n], `${id}: ${n}`);
    assert.deepEqual([Math.max(...MAPS[n].map(r => r.length)), MAPS[n].length], [w, h], `${id}: ${n} size`);
    assert.ok(MAPS[n].some(r => r.includes('y')), `${id}: ${n} has no sash to dye`);
  }
}
setTheme('tier2');

// the sprite catalogue (viewer, galleries) lists only what the hall draws: the default art's second designs and door
// halves in the default world, never in a world whose own walls and doors lack them
const LENT = ['HANGING_B', 'SHELF_B', 'ROOM.door_sanctum_half', 'ROOM.door_refectory_half'];
const listed = id => { setTheme(id); return new Set(catalog().map(e => e.id)); };
for (const n of LENT) assert.ok(listed('tier2').has(n), `tier2 lists ${n}`);
for (const id of ['cyber', 'corpo', 'orbital', 'tower', 'vault']) { const s = listed(id); for (const n of LENT) assert.ok(!s.has(n), `${id} omits ${n}`); }
setTheme('tier2');

// The vista rows come last in the catalogue (every earlier cell ref such as C12 keeps its row): one per layer, a day
// and a night cell in the theme's vista inks; none for a world whose own windows have no vista.
{
  const ids = catalog().map(e => e.id), VL = ['far', 'mid', 'near', 'low'], LM = ['cathedral', 'habspire', 'manufactorum'];
  assert.deepEqual(ids.slice(-7), [...VL.map(l => `VISTA.${l}`), ...LM.map(n => `VISTA39.${n}`)], 'tier2: the catalogue ends with the four vista rows, then the three landmarks');
  assert.equal(ids.filter(i => i.startsWith('VISTA')).length, 7, 'tier2: no vista row before the end');
  assert.deepEqual(ids.slice(0, 5), ['SCRIBE.high.down', 'SCRIBE.high.up', 'SCRIBE.high.right', 'SCRIBE.high.left', 'SCRIBE.standard.down'], 'tier2: the first rows are unchanged');
  assert.equal(ids.at(-8), 'SCRIBE39.agy.novice', 'tier2: the last row before the vista is the Antigravity 39° scribe');
  for (const e of catalog().filter(e => e.id.startsWith('VISTA39.'))) {
    const n = e.id.slice(8), views = ['S', 'N', 'E', 'W', 'T'].map(v => ART.base.vista39.frames[`${n} ${v}`]).filter(Boolean);
    assert.deepEqual(e.cells.map(c => c.rows), views, `${e.id}: the base landmark's drawn views, in order`);
  }
  const ink = resolve(THEMES.tier2).ink;
  for (const e of catalog().filter(e => e.id.startsWith('VISTA.'))) {
    assert.equal(e.cells.length, 2, `${e.id}: a day and a night cell`);
    assert.equal(e.cells[0].rows, ART.base.vista.frames[e.id.slice(6)], `${e.id}: the base layer's rows`);
    for (const [c, k] of [[e.cells[0], ink.vistaDay], [e.cells[1], ink.vistaNight]]) for (const s of ['1', '2', '3', '4']) assert.equal(c.over[s], k[s], `${e.id}: slot ${s}`);
  }
  const keep = ART.themed.vault.vista; delete ART.themed.vault.vista; // a fixture, restored: own windows, no vista
  try { assert.ok(![...listed('vault')].some(i => i.startsWith('VISTA.')), 'vault: no vista rows'); } finally { if (keep) ART.themed.vault.vista = keep; }
}
setTheme('tier2');

// The Hall of Honours plaque (tools/honours_art.mjs): one design per world, each drawn from scratch: its silhouette
// (where it is drawn at all) never the base sheet's; every theme draws its world's (an accent theme through artOf), and
// the overlay's text fields are anchored on it.
const mask = rows => rows.map(r => r.replace(/[^.]/g, '#')).join('\n');
const WORLD_ART = ['cyber', 'orbital', 'tower', 'vault', 'darwin'];
for (const id of WORLD_ART) {
  const own = ART.themed[id]?.honours?.frames.HONOURS;
  assert.ok(own, `${id}: its own HONOURS`);
  assert.notEqual(mask(own), mask(ART.base.honours.frames.HONOURS), `${id}: HONOURS has the base plaque's silhouette`);
}
for (const id of Object.keys(THEMES)) {
  setTheme(id);
  const world = ART.dirOf(id);
  assert.equal(SHEET_OF.HONOURS, WORLD_ART.includes(world) ? `${world}/honours` : 'honours', `${id}: its world's plaque`);
  for (const k of ['title', 'row0', 'row1', 'row2', 'row3']) assert.equal(PROP_AT.HONOURS[k]?.length, 4, `${id}: HONOURS ${k} anchor`);
}
setTheme('tier2');

// A custom room (tools/enclave_art.mjs): one design per world, each drawn from scratch: its eight frames' silhouette
// (taken together: a floor tile is solid in every design) is neither its own break-out room's nor the base room's, and
// no frame is the base frame's rows (a copy or a recolour of either goes red); every theme draws its world's.
{
  const ENC = Object.keys(ENCLAVE_SIZES), whole = (frames, names) => names.map(n => mask(frames[n])).join('\n');
  const baseEnc = ART.base.enclave.frames, baseMask = whole(baseEnc, ENC);
  for (const id of WORLD_ART) {
    const own = ART.themed[id]?.enclave?.frames;
    assert.deepEqual(Object.keys(own ?? {}).sort(), [...ENC].sort(), `${id}: every enclave frame of its own`);
    const pen = { ...ART.base.breakout.frames, ...ART.themed[id]?.breakout?.frames };
    assert.notEqual(whole(own, ENC), whole(pen, Object.keys(BREAKOUT_SIZES)), `${id}: the room has its break-out room's silhouette`);
    assert.notEqual(whole(own, ENC), baseMask, `${id}: the room has the base room's silhouette`);
    for (const n of ENC) assert.notDeepEqual(own[n], baseEnc[n], `${id} ${n}: the base frame's rows`);
  }
  assert.notEqual(baseMask, whole(ART.base.breakout.frames, Object.keys(BREAKOUT_SIZES)), 'base: the room has the break-out room\'s silhouette');
  for (const id of Object.keys(THEMES)) {
    setTheme(id);
    const world = ART.dirOf(id);
    assert.equal(SHEET_OF.ENCLAVE_FLOOR, WORLD_ART.includes(world) ? `${world}/enclave` : 'enclave', `${id}: its world's room`);
  }
  setTheme('tier2');
}

// The rooms plan's room computer (tools/roomcog_art.mjs): each of the 14 worlds draws its own, lit and unlit. No world's
// frame is the base frame's rows (a recolour keeps the rows), no two worlds share a silhouette, its lit frame is not its
// unlit one, and every theme draws its world's.
{
  const RC = ['ROOMCOG', 'ROOMCOG.off'], base = ART.base.roomcog.frames, shapes = new Map([['tier2', mask(base['ROOMCOG.off'])]]);
  assert.notDeepEqual(base.ROOMCOG, base['ROOMCOG.off'], 'base: the room computer lit is its unlit frame');
  for (const id of Object.keys(THEMES).filter(id => id !== 'tier2')) {
    const own = ART.themed[id]?.roomcog?.frames;
    assert.deepEqual(Object.keys(own ?? {}).sort(), [...RC].sort(), `${id}: both room computer frames of its own`);
    for (const n of RC) assert.notDeepEqual(own[n], base[n], `${id} ${n}: the base frame's rows`);
    assert.notDeepEqual(own.ROOMCOG, own['ROOMCOG.off'], `${id}: the room computer lit is its unlit frame`);
    const twin = [...shapes].find(([, s]) => s === mask(own['ROOMCOG.off']));
    assert.ok(!twin, `${id}: the room computer has ${twin?.[0]}'s silhouette`);
    shapes.set(id, mask(own['ROOMCOG.off']));
  }
  for (const id of Object.keys(THEMES)) {
    setTheme(id);
    for (const n of RC) assert.equal(SHEET_OF[n], id === 'tier2' ? 'roomcog' : `${id}/roomcog`, `${id} ${n}: its world's room computer`);
  }
  setTheme('tier2');
}

// The desktop column's lift (tools/lift_art.mjs): 13 frames in each of the 7 worlds, every one at the base frame's size,
// each world's drawn from scratch: no frame the base one's rows (a recolour keeps the rows), and the car's front, its
// back and its open doors each a silhouette of their own; every theme draws its world's.
const LIFT = ['SHAFT', 'SHAFT_TOP', 'SHAFT_PIT', 'CABLE', 'CAR_BACK', 'CAR_FRONT.shut', 'CAR_FRONT.half', 'CAR_FRONT.open', 'SLAB', 'SLAB_L', 'SLAB_R', 'LAMP.off', 'LAMP.on'];
assert.deepEqual(Object.keys(ART.base.lift.frames).sort(), [...LIFT].sort());
for (const id of WORLD_ART) {
  const own = ART.themed[id]?.lift?.frames, base = ART.base.lift.frames;
  assert.deepEqual(Object.keys(own ?? {}).sort(), [...LIFT].sort(), `${id}: every lift frame of its own`);
  for (const n of LIFT) {
    assert.equal(own[n].length, base[n].length, `${id} ${n}: height`);
    assert.equal(own[n][0].length, base[n][0].length, `${id} ${n}: width`);
    assert.notDeepEqual(own[n], base[n], `${id} ${n}: the base frame's rows`);
  }
  for (const n of ['CAR_BACK', 'CAR_FRONT.shut', 'CAR_FRONT.open', 'SHAFT_TOP']) assert.notEqual(mask(own[n]), mask(base[n]), `${id} ${n}: the base silhouette`);
  for (const other of WORLD_ART.filter(o => o !== id)) assert.notDeepEqual(own['CAR_FRONT.shut'], ART.themed[other].lift.frames['CAR_FRONT.shut'], `${id}: ${other}'s car`);
}
for (const id of Object.keys(THEMES)) {
  setTheme(id);
  const world = ART.dirOf(id);
  assert.equal(SHEET_OF.CAR_BACK, WORLD_ART.includes(world) ? `${world}/lift` : 'lift', `${id}: its world's lift`);
}
setTheme('tier2');
console.log('art ok');
