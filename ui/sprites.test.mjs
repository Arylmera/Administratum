import assert from 'node:assert/strict';
import {
  BASE, MAPS, SCRIBE, ADEPT, MAGOS, WATCH, RES, ART,
  FAMILIES39, OPT39, VISTA, VISTA_LAYERS, loadAllArt, SCRIBE39, SCRIBE39_AT, ADEPT39, ADEPT39_AT, MAGOS39, MAGOS39_AT, SKULL39, SKULL39_AT, WATCH39, WATCH39_AT, MAILBOX39, MAILBOX39_AT, REQ39, checkComplete39, resolve39,
} from './sprites.js';
import { TIER_II, THEMES, T, setTheme } from './theme.js';
import { SIZES as VISTA_SIZES } from '../tools/vista_art/kit.mjs';

// [width, height] in logical px of every sprite (the art is RES times that). The drawing code places them by these
// sizes, so a redraw in ui/art/ keeps them unless the code moves too (design note: depth C).
const LOW = {
  ARM: [4, 8], ARM_L: [4, 8], SCROLL: [6, 7], QSCROLL: [6, 7], DESK: [32, 21], LECTERN: [22, 21], SHELF: [32, 21], SHELF_B: [32, 21], SKULL: [10, 10],
  COG_MECH: [20, 18], SEAL: [6, 10], CANDLES: [12, 9], BRAZIER_FIRE_1: [5, 4.5], BRAZIER_FIRE_2: [5, 4.5], CANDLES_FIRE_1: [12, 4], CANDLES_FIRE_2: [12, 4], THRONE: [20, 20], LORD_DESK: [44, 13], BRAZIER: [10, 13],
  RECAFF: [16, 18], COGITATOR: [82, 50], CONSOLE: [14, 10], WINDOW: [16, 17], BANNER: [12, 15], WINDOW_TALL: [18, 42], HANGING: [13, 50], HANGING_B: [13, 50], CRATE: [14, 12], PAPER_STACK: [8, 12],
  DAIS: [40, 27], DAIS_C: [30, 27], LINK_H: [4, 3], LINK_V: [3, 4], LINK_END: [5, 4], HONOURS: [36, 48],
  // the desktop column's lift (tools/lift_art/kit.mjs, in art px there)
  SHAFT: [28, 8], SHAFT_TOP: [28, 6], SHAFT_PIT: [28, 4], CABLE: [1, 2], CAR_BACK: [26, 20], 'CAR_FRONT.shut': [26, 20], 'CAR_FRONT.half': [26, 20], 'CAR_FRONT.open': [26, 20],
  SLAB: [8, 6], SLAB_L: [4, 6], SLAB_R: [4, 6], 'LAMP.off': [3, 3], 'LAMP.on': [3, 3],
  // the CI lamp (tools/cilamp_art/kit.mjs, in art px there)
  'CILAMP.off': [5, 10], 'CILAMP.amber': [5, 10], 'CILAMP.amber_dim': [5, 10], 'CILAMP.green': [5, 10], 'CILAMP.red': [5, 10],
  // the department's main lamp (tools/cimain_art/kit.mjs, in art px there)
  'CIMAIN.off': [7, 14], 'CIMAIN.amber': [7, 14], 'CIMAIN.amber_dim': [7, 14], 'CIMAIN.green': [7, 14], 'CIMAIN.red': [7, 14],
  // the mailbox and its archive shelf beside the gate (tools/mailbox_art/kit.mjs, in art px there)
  MAILBOX: [10, 16], 'SHELF_ARCHIVE.0': [16, 32], 'SHELF_ARCHIVE.1': [16, 32], 'SHELF_ARCHIVE.2': [16, 32], 'SHELF_ARCHIVE.3': [16, 32],
  // the rooms plan's room computer (tools/roomcog_art/kit.mjs, in art px there)
  ROOMCOG: [16, 12], 'ROOMCOG.off': [16, 12],
  SCROLL_PILE: [18, 7], BOOKS: [10, 9], LOOSE_A: [5, 4], LOOSE_B: [4, 5], GAUGE: [6, 6], CENSER: [5, 10],
  GATE: [32, 30], GATE_L: [8, 22], GATE_R: [8, 22], GATE_VOID: [16, 22], COMMIT_SEAL: [4, 7.5], COMMIT_TAG: [4, 7.5], COMMIT_STAMP: [4, 6], SCROLL_HELD: [14, 7], TABLE: [46, 8], BENCH: [46, 4], DOZE_Z: [3.5, 3.5],
  ...Object.fromEntries(Array.from({ length: 16 }, (_, k) => [`SHELL_COG_${k}`, [6, 6]])), // the shell cog's turn (scene.js spinCog), centred on its anchor
  BREAKOUT_FLOOR: [8, 8], BREAKOUT_RAIL: [8, 5], BREAKOUT_SIDE: [2, 8], BREAKOUT_POST: [3, 7],
  BREAKOUT_GATE: [2, 8], BREAKOUT_GATE_OPEN: [8, 5], BREAKOUT_GATE_FRONT: [8, 10], BREAKOUT_GATE_FRONT_OPEN: [8, 10],
  // a custom room (O10): the break-out room's sizes
  ENCLAVE_FLOOR: [8, 8], ENCLAVE_RAIL: [8, 5], ENCLAVE_SIDE: [2, 8], ENCLAVE_POST: [3, 7],
  ENCLAVE_GATE: [2, 8], ENCLAVE_GATE_OPEN: [8, 5], ENCLAVE_GATE_FRONT: [8, 10], ENCLAVE_GATE_FRONT_OPEN: [8, 10],
};

assert.equal(RES, 2);
assert.equal(TIER_II.sash.length, 8);
const check = (name, map, [w, h]) => {
  assert.equal(map.length, 2 * h, `${name}: height`);
  map.forEach((row, j) => {
    assert.equal(row.length, 2 * w, `${name}: row ${j} length`);
    for (const c of row) assert.ok(c === '.' || c in BASE, `${name}: bad char '${c}' row ${j}`);
  });
};
assert.deepEqual(Object.keys(MAPS).sort(), Object.keys(LOW).sort());
for (const [name, map] of Object.entries(MAPS)) check(name, map, LOW[name]);
for (const dir of ['up', 'down', 'left', 'right']) {
  assert.equal(SCRIBE[dir].length, 3, `${dir}: frames`);
  SCRIBE[dir].forEach((f, i) => check(`SCRIBE.${dir}[${i}]`, f, [16, 17]));
}
SCRIBE.right.forEach((f, i) => assert.deepEqual(SCRIBE.left[i], f.map(r => [...r].reverse().join(''))));
for (const dir of ['up', 'down', 'left', 'right']) ADEPT[dir].forEach((f, i) => check(`ADEPT.${dir}[${i}]`, f, [12, 14]));
for (const dir of ['up', 'down', 'left', 'right']) { assert.equal(WATCH[dir].length, 3); WATCH[dir].forEach((f, i) => check(`WATCH.${dir}[${i}]`, f, [16, 18])); }
check('WATCH.ring', WATCH.ring, [16, 18]);
check('MAGOS.body', MAGOS.body, [24, 24]);
check('MAGOS.arm', MAGOS.arm, [5, 24]);
check('MAGOS.claw', MAGOS.claw, [3, 1.5]);
const flip = r => [...r].reverse().join('');
for (const n of ['THRONE', 'LORD_DESK', 'COG_MECH']) MAPS[n].forEach((r, j) => assert.equal(r.replace(/[^.]/g, '#'), flip(r).replace(/[^.]/g, '#'), `${n}: silhouette row ${j}`));
MAPS.THRONE.forEach((r, j) => assert.equal(r.replace(/[^.k]/g, '#'), flip(r).replace(/[^.k]/g, '#'), `THRONE: outline row ${j}`));

// 39° character families (wave 2): each ui/art/*39.* file (base or a world's) is either absent (the app still loads,
// that export stays empty) or complete. At RUNTIME an incomplete file degrades instead of throwing (resolve39 below); completeness is
// enforced by THIS TEST instead, over every file actually committed, so an incomplete one can never land.
assert.deepEqual(FAMILIES39, ['scribe39', 'adept39', 'magos39', 'skull39', 'watch39', 'mailbox39']);
assert.ok(Object.keys(ART.base.mailbox39.frames).length, 'ui/art/mailbox39.json: the base mailbox and shelf are drawn');
for (const f of FAMILIES39) if (Object.keys(ART.base[f].frames).length) assert.equal(checkComplete39(f, ART.base[f]), true, `ui/art/${f}.json: incomplete`);
for (const [themeId, families] of Object.entries(ART.themed)) {
  for (const f of FAMILIES39) if (families[f] && Object.keys(families[f].frames).length) assert.equal(checkComplete39(f, families[f]), true, `ui/art/${themeId}/${f}.json: incomplete`);
}
// the exports (default theme) are filled exactly when the base file has frames, anchors with them
for (const [f, obj, at] of [['scribe39', SCRIBE39, SCRIBE39_AT], ['adept39', ADEPT39, ADEPT39_AT], ['magos39', MAGOS39, MAGOS39_AT], ['skull39', SKULL39, SKULL39_AT], ['watch39', WATCH39, WATCH39_AT], ['mailbox39', MAILBOX39, MAILBOX39_AT]]) {
  const has = Object.keys(ART.base[f].frames).length > 0;
  assert.equal(Object.keys(obj).length > 0, has, `${f}: exports vs file`); assert.equal(Object.keys(at).length > 0, has, `${f}: anchors vs file`);
}
// Any 39 family that does land (e.g. once an art agent has run) must be complete: every row still a key-palette char.
const dirRows = (obj, name) => ['E', 'W', 'S', 'N'].flatMap(d => (obj[d] ?? []).map((rows, i) => [`${name}.${d}[${i}]`, rows]));
for (const [name, obj, extra] of [['SCRIBE39', SCRIBE39, [...OPT39.scribe39.filter(n => SCRIBE39[n]), 'scroll']], ['ADEPT39', ADEPT39, []], ['MAGOS39', MAGOS39, ['body', 'arm']], ['SKULL39', SKULL39, ['skull']], ['WATCH39', WATCH39, ['ring']], ['MAILBOX39', MAILBOX39, REQ39.mailbox39.frames]]) {
  if (!Object.keys(obj).length) continue;
  for (const [label, rows] of [...dirRows(obj, name), ...extra.map(n => [`${name}.${n}`, obj[n]])]) {
    for (const row of rows) for (const c of row) assert.ok(c === '.' || c in BASE, `${label}: bad char '${c}'`);
  }
}

// the Watchman's 39° frames keep the flat contract's size (16x18 logical)
for (const [label, rows] of [...dirRows(WATCH39, 'WATCH39'), ['WATCH39.ring', WATCH39.ring]]) check(label, rows, [16, 18]);

// Mutation-check: checkComplete39 must fail on a sheet missing a required frame (proves the "complete" check is not
// vacuous), and must fail on one missing a required anchor too. A fully empty sheet (no file yet) is not a failure.
assert.equal(checkComplete39('skull39', { frames: {}, anchors: {} }), false);
assert.throws(() => checkComplete39('skull39', { frames: { skull: ['k'] }, anchors: { centre: [0, 0], carry: [0, 0] } }), /anchor beam/);
assert.throws(() => checkComplete39('magos39', { frames: { arm: ['k'] }, anchors: { arm: [0, 0], chest: [0, 0], eyeL: [0, 0], eyeR: [0, 0] } }), /body/);
assert.equal(checkComplete39('skull39', { frames: { skull: ['k'] }, anchors: { centre: [0, 0], carry: [0, 0], beam: [0, 0] } }), true);
assert.throws(() => checkComplete39('mailbox39', { frames: { MAILBOX: ['k'] }, anchors: { mailbox: [0, 0], seal: [0, 0], shelf: [0, 0] } }), /SHELF_ARCHIVE.0/);
// the mailbox's 39° seal (COMMIT_SEAL) hangs inside its frame; every shelf frame is one size (one foot anchor)
{
  const A = MAILBOX39_AT.seal, M = MAILBOX39.MAILBOX;
  assert.ok(A.x >= 0 && A.y >= 0 && (A.x * RES) + MAPS.COMMIT_SEAL[0].length <= M[0].length && (A.y * RES) + MAPS.COMMIT_SEAL.length <= M.length, 'MAILBOX39: the seal inside the frame');
  const sizes = new Set([0, 1, 2, 3].map(i => `${MAILBOX39[`SHELF_ARCHIVE.${i}`][0].length}x${MAILBOX39[`SHELF_ARCHIVE.${i}`].length}`));
  assert.equal(sizes.size, 1, 'MAILBOX39: the shelf frames one size');
}

// resolve39 (the runtime degrade seam, built from fabricated sheets, no files under ui/art touched): themed missing
// or incomplete falls back to base; both bad falls back to empty; degrading logs console.error instead of throwing.
{
  const complete = { frames: { skull: ['k'] }, anchors: { centre: [0, 0], carry: [0, 0], beam: [0, 0] } };
  const incomplete = { frames: { skull: ['k'] }, anchors: { centre: [0, 0], carry: [0, 0] } }; // missing anchor beam
  const empty = { frames: {}, anchors: {} };
  const logged = [], realError = console.error;
  console.error = (...a) => logged.push(a.join(' '));
  try {
    assert.equal(resolve39('skull39', null, complete, "theme 'x'"), complete, 'no themed file: base used');
    assert.equal(resolve39('skull39', incomplete, complete, "theme 'x'"), complete, 'themed incomplete: falls back to base');
    assert.ok(logged.some(m => m.includes("theme 'x'") && m.includes('skull39') && m.includes('beam')), 'degrade should log the family, theme and the missing anchor');
    logged.length = 0;
    assert.deepEqual(resolve39('skull39', incomplete, empty, "theme 'x'"), { frames: {}, anchors: {}, tiles: {}, meta: {} }, 'both bad: empty, still no throw');
    // only the themed attempt logs (incomplete, not absent); the base attempt is wholly absent (empty frames), which
    // checkComplete39 treats as false without throwing, so no second log. Mutation-check: a version that always
    // falls through to base without checking themed first would log 0 here, not 1.
    assert.equal(logged.length, 1, 'the themed attempt should log, the empty base attempt should not');
  } finally { console.error = realError; }
}
// The vista (spec 2026-12-19-vista-design.md): one whole sheet of layers, back to front. The base sheet carries all four
// at the kit's sizes, each with a whole-number horizon row inside the frame, only layer chars (slots 1-4, w, clear).
assert.deepEqual(VISTA_LAYERS, ['far', 'mid', 'near', 'low']);
assert.deepEqual(Object.keys(ART.base.vista.frames).sort(), [...VISTA_LAYERS].sort(), 'ui/art/vista.json: the four layers');
for (const l of VISTA_LAYERS) {
  const rows = ART.base.vista.frames[l], [w, h] = VISTA_SIZES[l], hz = ART.base.vista.anchors[l]?.horizon;
  assert.equal(rows.length, h, `vista ${l}: height`);
  rows.forEach((r, j) => assert.equal(r.length, w, `vista ${l}: row ${j} width`));
  assert.ok(Number.isInteger(hz) && hz >= 0 && hz < h, `vista ${l}: horizon ${hz} a whole row inside the frame`);
  rows.forEach((r, j) => { const bad = r.replace(/[1234w.]/g, ''); assert.equal(bad, '', `vista ${l}: row ${j} has '${bad[0]}', not a layer char`); });
}
assert.ok(!FAMILIES39.includes('vista'), 'the vista is not a 39° family');
// Which vista a theme shows (D18): its own (its folder's, else the folder it borrows) always; without one, the base's
// where its windows are the base's (B-E today), none where its windows are its own (the plates). The sheet is whole:
// one sheet's own rows, never a merge.
await loadAllArt();
const was = T.id, baseVista = ids => ids.forEach(id => {
  setTheme(id);
  assert.deepEqual(Object.keys(VISTA).sort(), [...VISTA_LAYERS].sort(), `${id}: the base vista`);
  for (const l of VISTA_LAYERS) {
    assert.equal(VISTA[l].rows, ART.base.vista.frames[l], `${id} ${l}: the base sheet's own rows`);
    assert.equal(VISTA[l].horizon, ART.base.vista.anchors[l].horizon, `${id} ${l}: horizon`);
  }
});
// by their windows: the base window's worlds fall back on the base vista, the others on none; a world's own vista
// (its folder's, else the folder it borrows: artOf) always wins, whole (spec D18)
const WITH = ['tier2', 'forge', 'xenos', 'night', 'contrast'], WITHOUT = ['cyber', 'orbital', 'corpo', 'rain', 'matrix', 'synth', 'tower', 'vault', 'darwin'];
assert.deepEqual([...WITH, ...WITHOUT].sort(), Object.keys(THEMES).sort(), 'every theme is listed');
const mineOf = id => ART.themed[id]?.vista ?? ART.themed[THEMES[id].artOf ?? id]?.vista;
baseVista(WITH.filter(id => !mineOf(id)));
for (const id of [...WITH, ...WITHOUT].filter(mineOf)) {
  setTheme(id);
  const v = mineOf(id);
  assert.deepEqual(Object.keys(VISTA).sort(), Object.keys(v.frames).filter(l => VISTA_LAYERS.includes(l)).sort(), `${id}: its own vista's layers`);
  for (const l of Object.keys(VISTA)) assert.equal(VISTA[l].rows, v.frames[l], `${id} ${l}: its own rows, never the base's`);
}
for (const id of WITHOUT.filter(id => !mineOf(id))) { setTheme(id); assert.equal(Object.keys(VISTA).length, 0, `${id}: own windows, no vista yet`); }
{
  const one = { frames: { far: ['11..', '1111'] }, anchors: { far: { horizon: 1 } }, tiles: {}, meta: {} };
  const ownVista = id => {
    setTheme(id);
    assert.deepEqual(Object.keys(VISTA), ['far'], `${id}: its own vista, whole: only the frame it draws`);
    assert.equal(VISTA.far.rows, one.frames.far, `${id}: its own rows`); assert.equal(VISTA.far.horizon, 1, `${id}: its own horizon`);
  };
  assert.equal(ART.themed.forge.walls?.frames.WINDOW, undefined, 'forge keeps the base window (the fixture needs it)');
  // fixtures over the real art, each restored: a vista a world draws itself is put back as it was
  const swap = (id, v) => { const was = ART.themed[id].vista; if (v) ART.themed[id].vista = v; else delete ART.themed[id].vista; return () => { if (was) ART.themed[id].vista = was; else delete ART.themed[id].vista; }; };
  let back = swap('forge', one); // the base window and a vista of its own: its own wins, unmerged
  try { ownVista('forge'); baseVista(['tier2']); } finally { back(); }
  const gone = ['corpo', 'cyber'].map(id => swap(id)); back = swap('cyber', one); // its own window and its own vista: its own (cyber, and corpo through artOf)
  try { for (const id of ['cyber', 'corpo']) ownVista(id); } finally { back(); gone.reverse().forEach(f => f()); }
}
setTheme(was);
console.log('sprites ok');
