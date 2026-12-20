// The shape of a theme's sheets (artcheck.js): small hand-built sheets, one problem each, then every shipped theme's
// sheets and faces. Run: node ui/artcheck.test.mjs
import assert from 'node:assert/strict';
import { checkSheet, checkFaces, checkVista, checkVista39, terrainBad, RELIEF_SEAM, knownFrames, knownVista, rankWarnings } from './artcheck.js';
import { ART, MAPS } from './sprites.js';
import { FACES } from './faces.js';
import { THEMES, setTheme, resolve } from './theme.js';
import { loadAllArt } from './sprites.js';
await loadAllArt(); // sprites.js loads the active theme's art only: these tests visit every world

const rows = (w, h, c = 'k') => Array.from({ length: h }, () => c.repeat(w));
const base = {
  frames: { a: rows(4, 3), b: rows(2, 2), floor: rows(4, 4), 'floor vent': rows(4, 4), 'floor top': rows(4, 4), pad: rows(6, 6) },
  anchors: { feet: [2, 3], a: { screen: [0, 0, 2, 2], seals: [[0, 1], [1, 1]] }, door: { door: [1, 1] } },
  tiles: { floor: { fill: 'repeat', top: 'floor top', mix: ['floor vent'] }, pad: { fill: 'nine', edge: 1 } },
  meta: {},
};
const clean = { frames: { a: rows(4, 3, 'r') }, anchors: { feet: [1, 3], a: { screen: [1, 1, 2, 2] } }, tiles: { floor: { fill: 'repeat', mix: [] } }, meta: {} };
assert.deepEqual(checkSheet('fam', clean, base), []);
assert.deepEqual(checkSheet('fam', { frames: {}, anchors: {}, tiles: {} }, base), [], 'an empty sheet');
const one = (patch, word) => {
  const p = checkSheet('fam', { ...clean, ...patch }, base);
  assert.equal(p.length, 1, `${word}: ${JSON.stringify(p)}`);
  assert.ok(p[0].startsWith('fam: ') && p[0].includes(word), `${word} in ${p[0]}`);
};

// Rank frames (spec 2026-11-21-rank-art): '<rank> <frame>' of a character family, at its plain frame's size
{
  const B = ART.base.scribe, up0 = B.frames['up 0'], W = up0[0].length, H = up0.length, sheet = (frames, anchors = {}) => ({ frames, anchors, tiles: {} });
  assert.deepEqual(checkSheet('scribe', sheet({ 'high up 0': rows(W, H) }), B), [], 'rank frame known');
  const big = checkSheet('scribe', sheet({ 'high up 0': rows(W - 2, H) }), B);
  assert.equal(big.length, 1, 'rank frame wrong size'); assert.ok(big[0].includes("'high up 0'") && big[0].includes('size'), big[0]);
  assert.deepEqual(knownFrames('scribe', sheet({ 'royal up 0': rows(W, H) }), B).unknown, ['royal up 0'], 'unknown rank');
  assert.deepEqual(knownFrames('scribe', sheet({ 'high arm': B.frames.arm }), B).unknown, ['high arm'], 'no rank arm');
  assert.deepEqual(knownFrames('scribe', sheet({ 'high high up 0': rows(W, H) }), B).unknown, ['high high up 0'], 'one rank word only');
  assert.deepEqual(knownFrames('workstations', sheet({ 'high DESK': ART.base.workstations.frames.DESK }), ART.base.workstations).unknown, ['high DESK'], 'ranks only in the character families');
  assert.deepEqual(checkSheet('scribe', sheet({}, { high: { arm: [26, 18] } }), B), [], 'rank anchors');
  const tail = checkSheet('scribe', sheet({}, { high: { tail: [1, 1] } }), B);
  assert.equal(tail.length, 1); assert.ok(tail[0].includes('anchor high.tail unknown'), tail[0]);
  const num = checkSheet('scribe', sheet({}, { high: { arm: 3 } }), B);
  assert.equal(num.length, 1, 'rank anchor shape'); assert.ok(num[0].includes('high.arm'), num[0]);
  assert.deepEqual(checkSheet('scribe', sheet({}, { novice: { feet: [15, 34] } }), B), [], 'rank anchors alone');
  // warnings: a rank gesture with no rank seat; a rank drawn in one view only
  assert.equal(rankWarnings('t/scribe', ['up 0', 'up think', 'high up think'], null).length, 1, 'rank gesture without its rank seat');
  assert.deepEqual(rankWarnings('t/scribe', ['up 0', 'up think', 'high up 0', 'high up think'], null), [], 'rank gesture with its seat');
  const one = rankWarnings('t/scribe', ['up 0', 'high up 0'], ['N 0']);
  assert.equal(one.length, 1, 'a rank in one view only'); assert.ok(one[0].includes('scribe39'), one[0]);
  assert.deepEqual(rankWarnings('t/scribe39', ['N 0', 'high N 0'], ['high up 0']), [], 'a rank in both views');
  // a rank frame whose plain frame this sheet does not draw is never shown (the same-source rule): said
  const unseen = rankWarnings('t/scribe', ['high up 0', 'high up 1'], null);
  assert.equal(unseen.length, 1, 'rank frames without their plain frames'); assert.ok(unseen[0].includes("'high up 0'") && unseen[0].includes('never shown'), unseen[0]);
  assert.deepEqual(rankWarnings('t/scribe', ['up 0', 'up 1', 'high up 0', 'high up 1'], null), [], 'rank frames over its own plain frames');
  // rank anchors with no frame of that rank: they move the plain body for that rank alone: said
  const lone = rankWarnings('t/scribe', ['up 0'], null, ['feet', 'high']);
  assert.equal(lone.length, 1, 'rank anchors without rank frames'); assert.ok(lone[0].includes('high'), lone[0]);
  assert.deepEqual(rankWarnings('t/scribe', ['up 0', 'high up 0'], null, ['high']), [], 'rank anchors with their frames');
}
one({ frames: { zz: rows(4, 3) } }, 'zz');
one({ frames: { a: rows(5, 3) } }, 'size');
one({ frames: { a: [...rows(4, 2), 'kkkkk'] } }, 'a');
one({ anchors: { feet: [1, 3], a: { lamp: [1, 1] } } }, 'a.lamp');
one({ anchors: { feet: 'left' } }, 'feet');
one({ anchors: { feet: [1, 3, 4] } }, 'feet');
one({ anchors: { nose: [1, 1] } }, 'nose');
one({ anchors: { a: { seals: [[0, 1]] } } }, 'a.seals');
one({ anchors: { a: { screen: [1, 1, 'x', 2] } } }, 'a.screen');
one({ anchors: { a: null } }, 'a');
one({ tiles: { floor: { fill: 'repeat', top: 'roof' } } }, 'roof');
one({ tiles: { floor: { fill: 'repeat', mix: ['floor vent', 'gone'] } } }, 'gone');
one({ tiles: { floor: { fill: 'tile' } } }, 'fill');
one({ tiles: { floor: { fill: 'repeat', mix: 'floor vent' } } }, 'mix');
one({ tiles: { floor: { fill: 'repeat', glow: 'x' } } }, 'glow');
one({ tiles: { pad: { fill: 'nine', edge: 3 } } }, 'edge');
// a nine without a usable edge: a theme's rule replaces the default's whole, so room.js would cut a zero-wide part
one({ tiles: { pad: { fill: 'nine' } } }, 'edge');
one({ tiles: { pad: { fill: 'nine', edge: 0 } } }, 'edge');
one({ tiles: { pad: {} } }, 'edge'); // its fill the default's nine
assert.deepEqual(checkSheet('fam', { ...clean, tiles: { pad: { fill: 'nine', edge: 2 } } }, base), [], 'a nine with its edge');
one({ tiles: { a: { fill: 'repeat' } } }, 'a');
// a mix or top frame at another size than its tile
one({ frames: { 'floor vent': rows(4, 4), b: rows(2, 2) }, tiles: { floor: { fill: 'repeat', mix: ['b'] } } }, 'b');
// untrusted input never throws: every malformed part is a problem
for (const bad of [null, 'sheet', 3, [], { frames: 'x' }, { frames: { a: 'kkkk' }, anchors: {}, tiles: {} }, { frames: { a: [1, 2, 3] }, anchors: {}, tiles: {} },
  { frames: { a: [] }, anchors: {}, tiles: {} }, { frames: {}, anchors: null, tiles: {} }, { frames: {}, anchors: {}, tiles: { floor: 'repeat' } },
  JSON.parse('{"frames":{"__proto__":["kk"]},"anchors":{"constructor":[1,1]},"tiles":{"toString":{}}}')]) {
  const p = checkSheet('fam', bad, base);
  assert.ok(p.length && p.every(m => typeof m === 'string' && m.startsWith('fam: ')), `${JSON.stringify(bad)}: ${JSON.stringify(p)}`);
}
assert.ok(checkSheet('fam', clean, null).length, 'no base sheet');
// knownFrames (a pack's sheet, before checkSheet): a frame the default does not know is left out and named, not refused;
// the rest of the sheet is untouched, so a known frame's size and everything else is still checkSheet's
{
  const { sheet, unknown } = knownFrames('fam', { ...clean, frames: { a: rows(4, 3), zz: rows(9, 9), b: rows(3, 3) } }, base);
  assert.deepEqual(unknown, ['zz']);
  assert.deepEqual(Object.keys(sheet.frames), ['a', 'b']);
  assert.equal(sheet.anchors, clean.anchors);
  assert.match(checkSheet('fam', sheet, base).join(), /'b' must keep the default's size/);
  assert.deepEqual(knownFrames('fam', clean, base), { sheet: { ...clean }, unknown: [] });
  for (const bad of [null, 'sheet', 3, [], { frames: 'x' }, { frames: null }]) assert.deepEqual(knownFrames('fam', bad, base), { sheet: bad, unknown: [] }, JSON.stringify(bad));
  assert.deepEqual(knownFrames('fam', clean, null).unknown, [], 'no base sheet: checkSheet says so');
  const proto = knownFrames('fam', JSON.parse('{"frames":{"__proto__":["kk"],"a":["kkkk","kkkk","kkkk"]},"anchors":{},"tiles":{}}'), base);
  assert.deepEqual(proto.unknown, ['__proto__']);
  assert.equal(Object.getPrototypeOf(proto.sheet.frames), Object.prototype);
}

// checkFaces: own and base are meta.objects, frames the sprite frames the objects are cut from, faceFrames faces.png's
const sprite = { BOX: rows(10, 8) };
const bObjs = { BOX: { front: [0, 2, 8, 6], d: 4, details: [{ name: 'cup', rect: [1, 0, 2, 2], kind: 'cyl' }] } };
const objs = { BOX: { front: [0, 2, 8, 6], d: 4, recess: [{ name: 'screen', rect: [1, 3, 4, 2], depth: 2 }],
  details: [{ name: 'cup', rect: [1, 0, 2, 2], kind: 'cyl', v: 2 }, { name: 'spire', rect: [6, 0, 2, 2], kind: 'spire', parts: [{ name: 'cog', rect: [6, 0, 2, 2], kind: 'disc', t: 2 }] }],
  flatOnly: [{ name: 'shadow', rect: [0, 7, 10, 1] }] } };
assert.deepEqual(checkFaces(objs, bObjs, sprite), []);
const face = (o, word, faceFrames, opt) => {
  const p = checkFaces({ BOX: { ...objs.BOX, ...o } }, bObjs, sprite, faceFrames, opt);
  assert.equal(p.length, 1, `${word}: ${JSON.stringify(p)}`);
  assert.ok(p[0].startsWith('faces: ') && p[0].includes(word), `${word} in ${p[0]}`);
};
face({ details: [{ name: 'ball', rect: [1, 0, 2, 2], kind: 'sphere' }] }, 'sphere');
face({ front: [0, 2, 8] }, 'front');
face({ front: [0, 2, 8, 7] }, 'front');
face({ details: [{ name: 'cup', rect: [9, 0, 2, 2], kind: 'cyl' }] }, 'cup');
face({ details: [{ name: 'cup', rect: [1, 0, 0, 2], kind: 'cyl' }] }, 'cup');
face({ details: [{ name: 'spire', rect: [6, 0, 2, 2], kind: 'spire' }] }, 'spire');
face({ details: [{ name: 'spire', rect: [6, 0, 2, 2], kind: 'spire', parts: [{ name: 'cog', rect: [6, 0, 2, 2], kind: 'ring' }] }] }, 'ring');
face({ recess: [{ name: 'screen', rect: [1, 3, 4, 2], depth: '2' }] }, 'depth');
face({ flatOnly: 'shadow' }, 'flatOnly');
face({ d: 'deep' }, 'd');
face({ lid: true }, 'lid');
// numbers the drawing loops on or sizes a buffer by: whole and bounded, so a pack cannot make it throw or hang
face({ d: 1e9 }, 'd');
face({ d: -5 }, 'd');
face({ d: 2.5 }, 'd');
face({ details: [{ name: 'cog', rect: [6, 0, 2, 2], kind: 'disc', t: 1e9 }] }, 't');
face({ details: [{ name: 'cog', rect: [6, 0, 2, 2], kind: 'disc', t: 0 }] }, 't');
face({ recess: [{ name: 'screen', rect: [1, 3, 4, 2], depth: 1e9 }] }, 'depth');
face({ details: [{ name: 'slate', rect: [1, 0, 2, 2], kind: 'box', d: 1e9 }] }, 'd');
face({ details: [{ name: 'slate', rect: [1, 0, 2, 2], kind: 'box' }] }, 'd'); // a box needs its depth (isohall.js depthOf)
face({ details: [{ name: 'cup', rect: [1, 0, 2, 2], kind: 'cyl', u: 1e9 }] }, 'u');
face({ details: [{ name: 'cup', rect: [1, 0, 2, 2], kind: 'cyl', v: -1e9 }] }, 'v');
face({ details: [{ name: 'cup', rect: [1, 0, 2, 2], kind: 'cyl', z: 1e9 }] }, 'z');
assert.ok(Array.isArray(checkFaces(objs, bObjs, sprite, undefined, null)), 'null options');
assert.equal(checkFaces({ CRATE: objs.BOX }, bObjs, { ...sprite, CRATE: rows(10, 8) }).length, 1, 'an object the base lacks');
assert.equal(checkFaces({ BOX: objs.BOX }, { BOX: objs.BOX }, {}).length, 1, 'an object without its frame');
face({ recess: [{ name: 'screen', rect: [1, 1, 4, 2], depth: 2 }] }, 'screen'); // a recess outside its box
// faces.png frames: each named by an object part; exact (the base art): at that face's size; else what the drawing
// reads: a box detail's drawn front its rect's rows, a flat one not past its frame's bottom
face({}, 'BOX top', { 'BOX top': rows(8, 1) }, { exact: true });
assert.deepEqual(checkFaces(objs, bObjs, sprite, { 'BOX top': rows(8, 1), 'BOX side': rows(9, 9), 'BOX cup front': rows(2, 8) }), [], 'any size the builder reads with ?.');
face({}, 'BOX lid', { 'BOX lid': rows(8, 2) });
face({}, 'BOX cup front', { 'BOX cup front': rows(2, 9) });
face({ details: [{ name: 'slate', rect: [1, 0, 2, 2], kind: 'box', d: 2 }] }, 'BOX slate front', { 'BOX slate front': rows(2, 1) });
face({ details: [{ name: 'leg', rect: [1, 6, 2, 2], kind: 'box', d: 2, only39: true }] }, 'BOX leg front', { 'BOX leg front': rows(2, 1) });
assert.deepEqual(checkFaces({ BOX: { ...objs.BOX, details: [{ name: 'leg', rect: [1, 6, 2, 2], kind: 'box', d: 2, only39: true }] } }, bObjs, sprite, { 'BOX leg front': rows(2, 9) }), [], 'an only39 front: no flat frame to run off');
assert.deepEqual(checkFaces(objs, bObjs, sprite, { 'BOX side': rows(2, 6), 'BOX top': rows(8, 2), 'BOX cup top': rows(2, 1), 'BOX spire/cog rim': rows(2, 2), 'BOX screen wall': rows(1, 2), 'BOX screen floor': rows(4, 1), 'BOX cup front': rows(2, 2) }, { exact: true }), []);
for (const bad of [null, 'x', [], { BOX: null }, { BOX: 'front' }, { BOX: { details: [null, 'cup', { name: 'cup', kind: 'cyl', rect: null }] } }, JSON.parse('{"__proto__":{}}')]) {
  const p = checkFaces(bad, bObjs, sprite, { 'BOX side': 'x' });
  assert.ok(p.length && p.every(m => typeof m === 'string' && m.startsWith('faces: ')), `${JSON.stringify(bad)}: ${JSON.stringify(p)}`);
}
assert.ok(checkFaces(objs, null, null, null).length, 'no base objects');

// The vista (spec 2026-12-19-vista-design.md): layers of free sizes, a horizon each, the seam rule, the inks' slots.
// Fixtures hold opaque and empty cells, rows above and below the horizon; one problem each.
{
  const inks = { day: { 1: '#000000', 2: '#111111', sky: ['#000000', '#ffffff'], haze: '#222222', deep: '#000000', lit: '#eeeeee' } };
  inks.night = { ...inks.day };
  // 8 wide, 6 tall, horizon 3: sky above, a stack with a lit window, solid at both edges from the horizon down
  const layer = ['........', '...22...', '..2w2...', '11111111', '1.2..211', '11111111']; // columns W-2 and W-1 both solid below the horizon
  const vs = (frames, anchors) => ({ frames, anchors: anchors ?? Object.fromEntries(Object.keys(frames).map(n => [n, { horizon: 3 }])), tiles: {}, meta: {} });
  const full = vs({ far: layer, mid: layer, near: layer, low: layer });
  assert.deepEqual(checkVista(full, inks), [], 'all four layers');
  assert.deepEqual(checkVista(vs({ mid: layer }), inks), [], 'only mid');
  assert.deepEqual(checkVista(vs({}), inks), [], 'an empty sheet');
  assert.deepEqual(checkVista(vs({ mid: ['.'.repeat(2049)] }, { mid: { horizon: 0 } })).length, 1, 'a row too wide, no inks given');
  const vone = (sheet, word, given = inks) => {
    const p = checkVista(sheet, given);
    assert.equal(p.length, 1, `${word}: ${JSON.stringify(p)}`);
    assert.ok(p[0].startsWith('vista: ') && p[0].includes(word), `${word} in ${p[0]}`);
  };
  vone(vs({ sky: layer }, {}), "'sky'");
  vone(vs({ mid: layer }, { mid: { horizon: 3 }, sky: { horizon: 3 } }), 'sky');
  vone(vs({ mid: layer }, {}), 'horizon');
  vone(vs({ mid: layer }, { mid: { horizon: 6 } }), 'horizon');
  vone(vs({ mid: layer }, { mid: { horizon: 2.5 } }), 'horizon');
  vone(vs({ mid: layer }, { mid: { horizon: 3, feet: [1, 1] } }), 'feet');
  vone(vs({ mid: layer.map((r, y) => (y === 1 ? '...92...' : r)) }), "'9'");
  assert.deepEqual(checkVista(vs({ mid: layer.map((r, y) => (y === 1 ? '...92...' : r)) })), [], 'no inks: the chars are not checked');
  vone(vs({ mid: layer.map(r => r.slice(0, 7) + r[7].repeat(2042)) }), '2049'); // the last column kept: no seam
  vone(vs({ mid: [...layer, ...Array.from({ length: 507 }, () => '11111111')] }), '513');
  vone(vs({ mid: ['ab', 'c'] }), 'width');
  // seam: column 0 solid below the horizon, column W-1 empty at one of those rows (and only W-1: W-2 stays solid)
  const cut = layer.map((r, y) => (y === 5 ? '1111111.' : r));
  vone(vs({ mid: cut }), 'seam');
  assert.deepEqual(checkVista(vs({ mid: cut.map((r, y) => (y === 5 ? '11111111' : r)) }), inks), [], 'the row filled: no seam');
  assert.deepEqual(checkVista(vs({ mid: layer.map((r, y) => (y === 1 ? '1.......' : r)) }), inks), [], 'above the horizon the edges are free');
  // terrainBad (the relief a vista3d "terrain" world extrudes): rows 0-2 sky, horizon 4, ridge rows 2-3 over a solid base
  const hills = ['..........', '...22.....', '..2222....', '1111111111', '1111111111', '1111111111'];
  const ter = (rowsOf, hz = 4) => terrainBad({ mid: rowsOf, far: rowsOf, near: rowsOf }, { mid: { horizon: hz }, far: { horizon: hz }, near: { horizon: hz } });
  assert.deepEqual(ter(hills), [], 'a joined ridge');
  assert.deepEqual(terrainBad({ mid: hills }, { mid: { horizon: 4 } }), [], 'an absent layer is skipped');
  assert.deepEqual(terrainBad({ mid: hills }, { mid: { horizon: 'x' } }), [], 'no integer horizon: checkVista names it');
  assert.deepEqual(terrainBad({ mid: hills.map(r => r.replace(/2/g, 's')) }, { mid: { horizon: 4 } }), [], 'smoke is clear, not floating');
  const float = ter(hills.map((r, y) => (y === 0 ? '.......2..' : r)));
  assert.equal(float.length, 3, JSON.stringify(float)); assert.ok(float[0].includes('1 floating texels') && float[0].includes('7,0'), float[0]);
  // the seam: column 0 is 4 rows high above the horizon, column W-1 none: past RELIEF_SEAM
  assert.equal(RELIEF_SEAM, 3);
  const gap = ['1.........', '1..22.....', '1.2222....', '1111111...', '1111111111', '1111111111']; // column 0: 4 rows above the horizon, column 9: 0
  const seamBad = terrainBad({ mid: gap }, { mid: { horizon: 4 } });
  assert.equal(seamBad.length, 1, JSON.stringify(seamBad)); assert.ok(seamBad[0].includes('relief seam'), seamBad[0]);
  assert.deepEqual(terrainBad({ mid: gap.map((r, y) => (y === 0 ? '.' + r.slice(1) : r)) }, { mid: { horizon: 4 } }), [], 'a seam gap of exactly RELIEF_SEAM');
  // knownVista: a pack's unknown layer is left out, the rest kept
  const k = knownVista(vs({ mid: layer, sky: layer }));
  assert.deepEqual(k.unknown, ['sky']); assert.deepEqual(Object.keys(k.sheet.frames), ['mid']);
  assert.deepEqual(knownVista(null), { sheet: null, unknown: [] }, 'not a sheet: as it is');
  for (const bad of [null, 'x', { frames: [] }, { frames: { mid: null }, anchors: null }]) {
    const p = checkVista(bad, inks);
    assert.ok(p.length && p.every(m => m.startsWith('vista: ')), `${JSON.stringify(bad)}: ${JSON.stringify(p)}`);
  }
  // the shipped base vista, with Ordo Administratum's inks
  const tier2 = resolve(THEMES.tier2).ink;
  assert.deepEqual(checkVista(ART.base.vista, { day: tier2.vistaDay, night: tier2.vistaNight }), [], 'the base vista');
}

// every shipped theme's sheets and faces pass
let sheets = 0;
for (const [id, fams] of Object.entries(ART.themed)) for (const [fam, sh] of Object.entries(fams)) {
  const ink = resolve(THEMES[id] ?? THEMES.tier2).ink;
  assert.deepEqual(fam === 'vista' || fam === 'vista39' ? (fam === 'vista' ? checkVista : checkVista39)(sh, { day: ink.vistaDay, night: ink.vistaNight }) : checkSheet(`${id}/${fam}`, sh, ART.base[fam]), []); sheets++;
}
assert.ok(sheets > 100, 'found the themes\' sheets');
assert.deepEqual(checkFaces(FACES.base.objects, FACES.base.objects, MAPS, FACES.base.frames, { exact: true }), []);
for (const [id, w] of Object.entries(FACES.worlds)) if (w) {
  setTheme(id);
  assert.deepEqual(checkFaces(w.objects, FACES.base.objects, MAPS, w.frames), [], id);
}
setTheme('tier2');
assert.ok(Object.values(FACES.worlds).filter(Boolean).length >= 5 && THEMES.cyber, 'found the worlds\' faces');
console.log('artcheck ok');
