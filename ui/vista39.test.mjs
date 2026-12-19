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
one(sh(Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f', 'g'].flatMap(n => [[`${n} S`, S], [`${n} E`, E]]))), `at most ${VISTA39_MAX.count}`);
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

// ---- which landmarks a theme shows (sprites.js VISTA39, the D18 rule) ------------------------------------------------
// The theme's own vista39 (its folder's, else the folder it borrows: artOf) always; the base's only where the theme
// shows the base vista; none otherwise (a world with its own vista and no landmarks of its own keeps no cathedral).
const { VISTA, VISTA39, ART, loadAllArt } = await import('./sprites.js');
await loadAllArt();
const NAMES = ['cathedral', 'habspire', 'manufactorum'];
const base39 = ART.base.vista39;
assert.ok(Object.keys(base39.frames).length, 'ui/art/vista39.json: the base landmarks load');
const viewsOf = (sheet, name) => Object.fromEntries(['S', 'N', 'E', 'W', 'T'].filter(v => sheet.frames[`${name} ${v}`]).map(v => [v, sheet.frames[`${name} ${v}`]]));
const show = id => { setTheme(id === 'night' ? 'tier2' : 'night'); setTheme(id); }; // the art used again (setTheme to the theme in force does nothing)
const showsBase = id => {
  show(id);
  assert.deepEqual(Object.keys(VISTA39).sort(), NAMES, `${id}: the base landmarks`);
  for (const n of NAMES) for (const [v, rows] of Object.entries(viewsOf(base39, n))) assert.equal(VISTA39[n][v], rows, `${id} ${n} ${v}: the base sheet's own rows`);
};
const ownOf = (id, f) => ART.themed[id]?.[f] ?? ART.themed[THEMES[id].artOf ?? id]?.[f];
for (const id of Object.keys(THEMES)) {
  const own39 = ownOf(id, 'vista39');
  show(id);
  if (own39) assert.deepEqual(Object.keys(VISTA39).sort(), [...new Set(Object.keys(own39.frames).map(n => n.split(' ')[0]))].sort(), `${id}: its own landmarks`);
  else if (VISTA.mid && VISTA.mid.rows === ART.base.vista.frames.mid) showsBase(id);
  else assert.equal(Object.keys(VISTA39).length, 0, `${id}: its own vista (or none) and no landmarks of its own: none`);
}
{
  const one = { frames: { 'tower S': S, 'tower E': E }, anchors: {}, tiles: {}, meta: {} };
  const vista = { frames: { far: ['11..', '1111'] }, anchors: { far: { horizon: 1 } }, tiles: {}, meta: {} };
  const swap = (id, f, v) => { const was = ART.themed[id][f]; if (v) ART.themed[id][f] = v; else delete ART.themed[id][f]; return () => { if (was) ART.themed[id][f] = was; else delete ART.themed[id][f]; }; };
  assert.equal(ART.themed.forge.walls?.frames.WINDOW, undefined, 'forge keeps the base window (the fixtures need it)');
  const backs = [swap('forge', 'vista'), swap('forge', 'vista39')]; // forge as the base vista's world: the base landmarks
  try {
    showsBase('forge');
    backs.push(swap('forge', 'vista', vista)); // its own vista, no landmarks of its own: none (never the base cathedral)
    show('forge'); assert.equal(Object.keys(VISTA39).length, 0, 'forge, its own vista: no base landmark');
    backs.push(swap('forge', 'vista39', one)); // its own landmarks: they win, whole
    show('forge'); assert.deepEqual(Object.keys(VISTA39), ['tower'], 'forge: its own landmark only');
    assert.equal(VISTA39.tower.S, S); assert.equal(VISTA39.tower.E, E); assert.equal(VISTA39.tower.T, undefined, 'no view it does not draw');
    showsBase('tier2');
  } finally { backs.reverse().forEach(f => f()); }
  const gone = [swap('cyber', 'vista39'), swap('corpo', 'vista39'), swap('cyber', 'vista39', one)]; // its own windows, its own landmarks (corpo through artOf)
  try { for (const id of ['cyber', 'corpo']) { show(id); assert.deepEqual(Object.keys(VISTA39), ['tower'], `${id}: its own (or its artOf's) landmark`); } } finally { gone.reverse().forEach(f => f()); }
}
setTheme('tier2');

// ---- a pack's landmarks, through the author's check (tools/theme_pack.mjs check: the app's own loading) -------------
// The template's Workshop with its own vista39 (the base's, copied): accepted, no warning; a broken one (E a row short):
// the theme left out, the reason named
{
  const fs = await import('node:fs'), path = await import('node:path'), os = await import('node:os'), { spawnSync } = await import('node:child_process');
  const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'adm-vista39-'));
  try {
    fs.cpSync(path.join(repo, 'docs', 'theme-pack-template', 'workshop'), path.join(copy, 'workshop'), { recursive: true });
    const at = path.join(copy, 'workshop', 'theme.json'), json = JSON.parse(fs.readFileSync(at, 'utf8'));
    fs.writeFileSync(at, JSON.stringify({ ...json, art: [...json.art, 'vista39'] }));
    for (const ext of ['json', 'png']) fs.copyFileSync(path.join(repo, 'ui', 'art', `vista39.${ext}`), path.join(copy, 'workshop', `vista39.${ext}`));
    fs.rmSync(path.join(copy, 'workshop', 'tool.js'), { force: true });
    const check = () => spawnSync(process.execPath, ['tools/theme_pack.mjs', 'check', path.join(copy, 'workshop')], { cwd: repo, encoding: 'utf8' });
    const ok = check();
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
    assert.match(ok.stdout, /^1 theme ok, 0 with problems$/m, ok.stdout);
    assert.doesNotMatch(ok.stdout, /warning:/, ok.stdout);
    const sheet = path.join(copy, 'workshop', 'vista39.json'), j = JSON.parse(fs.readFileSync(sheet, 'utf8'));
    j.frames['cathedral E'].frame.h -= 1; // E a row short of S
    fs.writeFileSync(sheet, JSON.stringify(j));
    const bad = check();
    assert.equal(bad.status, 1, bad.stdout);
    assert.match(bad.stdout, /vista39: 'cathedral E' is \d+ rows, not S's height/, bad.stdout);
  } finally { fs.rmSync(copy, { recursive: true, force: true }); }
}
console.log('vista39: ok');
