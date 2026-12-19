// The vista's landmarks (spec 2026-12-19-vista-design.md D15, plan 2026-12-19-vista-landmarks.md): the optional art
// family vista39, its pack check (artcheck.js checkVista39, knownVista39), which sheet a theme shows (sprites.js
// VISTA39, the D18 rule) and the shipped base art.
import assert from 'node:assert/strict';

globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }) };
const { THEMES, resolve, setTheme } = await import('./theme.js');
await import('./themes.js');
const { checkVista39, knownVista39, VISTA39_MAX } = await import('./artcheck.js');

// ---- checkVista39: fixtures, one problem each -----------------------------------------------------------------------
const inks = { day: { 1: '#000000', 2: '#111111', 3: '#222222', 4: '#333333', sky: ['#000000', '#ffffff'], haze: '#222222', deep: '#000000', lit: '#eeeeee' } };
inks.night = { ...inks.day };
// a tower 4 wide (u), 3 deep (v), 5 tall; its plan 3 rows of 4
const S = ['.22.', '2222', '2w22', '2222', '1111'], E = ['.3.', '333', '3w3', '333', '111'], T = ['4444', '4..4', '4444'];
const sh = frames => ({ frames, anchors: {}, tiles: {}, meta: {} });
const one = (sheet, word, given = inks) => {
  const p = checkVista39(sheet, given);
  assert.equal(p.length, 1, `${word}: ${JSON.stringify(p)}`);
  assert.ok(p[0].startsWith('vista39: ') && p[0].includes(word), `${word} in ${p[0]}`);
};
assert.deepEqual(checkVista39(sh({ 'tower S': S, 'tower E': E }), inks), [], 'S and E alone');
assert.deepEqual(checkVista39(sh({ 'tower S': S, 'tower E': E, 'tower N': S, 'tower W': E, 'tower T': T, 'hab S': S, 'hab E': E }), inks), [], 'every view, two landmarks');
assert.deepEqual(checkVista39(sh({}), inks), [], 'an empty sheet: no landmark');
one(sh({ 'tower S': S }), "'tower E'"); // E required
one(sh({ 'tower E': E }), "'tower S'"); // S required
one(sh({ 'tower S': S, 'tower E': E, 'tower X': S }), "'tower X'"); // not a view
one(sh({ 'tower S': S, 'tower E': E, 'Tower W': E }), "'Tower W'"); // a name: a-z, 0-9, -
one(sh({ 'tower S': S, 'tower E': E.slice(1) }), 'height'); // the side views one height
one(sh({ 'tower S': S, 'tower E': E, 'tower N': S.map(r => r + '2') }), 'wide'); // N as wide as S
one(sh({ 'tower S': S, 'tower E': E, 'tower W': E.map(r => r + '3') }), 'wide'); // W as wide as E
one(sh({ 'tower S': S, 'tower E': E, 'tower T': T.slice(1) }), "'tower T'"); // the plan U x V
one(sh({ 'tower S': S.map((r, y) => (y === 1 ? '2922' : r)), 'tower E': E }), "'9'"); // not a slot
assert.deepEqual(checkVista39(sh({ 'tower S': S.map((r, y) => (y === 1 ? '2922' : r)), 'tower E': E })), [], 'no inks: the chars are not checked');
one(sh(Object.fromEntries(['a', 'b', 'c', 'd', 'e'].flatMap(n => [[`${n} S`, S], [`${n} E`, E]]))), `at most ${VISTA39_MAX.count}`);
one(sh({ 'tower S': Array.from({ length: VISTA39_MAX.h + 1 }, () => '2222'), 'tower E': E }), 'tall'); // and not S's height: its own problem only once (S too tall)
one(sh({ 'tower S': ['2'.repeat(VISTA39_MAX.w + 1)], 'tower E': ['3'] }), 'at most');
one({ ...sh({ 'tower S': S, 'tower E': E }), anchors: { feet: [1, 1] } }, 'anchor');
one(sh({ 'tower S': ['ab', 'c'], 'tower E': E }), 'width');
for (const bad of [null, 'x', { frames: [] }, { frames: { 'a S': null }, anchors: {} }]) {
  const p = checkVista39(bad, inks);
  assert.ok(p.length && p.every(m => m.startsWith('vista39: ')), `${JSON.stringify(bad)}: ${JSON.stringify(p)}`);
}
// knownVista39: a frame name this version does not know (another view letter) left out, the rest kept
{
  const k = knownVista39(sh({ 'tower S': S, 'tower E': E, 'tower X': S, sky: S }));
  assert.deepEqual(k.unknown, ['tower X', 'sky']);
  assert.deepEqual(Object.keys(k.sheet.frames), ['tower S', 'tower E']);
  assert.deepEqual(knownVista39(null), { sheet: null, unknown: [] }, 'not a sheet: as it is');
}

void THEMES; void resolve; void setTheme;
console.log('vista39: ok');
