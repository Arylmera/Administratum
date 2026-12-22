// A theme pack's HD art (hd/worlds.js): read as the app reads it, never trusted; what is wrong leaves the theme in 3D.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { THEMES, setTheme } from './theme.js';
import { loadPacks, PACKS } from './themes.js';
import { checkTheme } from './themepack.js';
import { LOOK_KEYS, PEOPLE, RAW_MAX, checkLook, checkModels, chainOf, dropHD, gunzip, hasHD, lookIn, readSet } from './hd/worlds.js';
import { lookOf, written } from './hd/look.js';

const known = new Set(Object.keys(JSON.parse(readFileSync(new URL('./hd/art/models.json', import.meta.url))).models).filter(n => !n.includes(' ')));
// one triangle a piece
function made(names, change = () => {}) {
  const bin = Buffer.alloc(28 * 3 + 8), models = {}; [0, 1, 2].forEach(i => bin.writeUInt16LE(i, 84 + 2 * i));
  for (const n of names) models[n] = { box: [0, 1, 0, 1, 0, 1], lods: [{ v: 0, nv: 3, i: 84, ni: 3, w: 2 }] };
  const head = { sources: 'x', stride: 28, layers: [], models }; change(head, bin); return { head, bin };
}
const files = {}, enc = x => new Uint8Array(Buffer.isBuffer(x) ? x : Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)));
const theme = (f, json, hd, set) => { files[`${f}/theme.json`] = enc(json); if (hd) files[`${f}/hd.json`] = enc(hd); if (set) { files[`${f}/hd-models.json`] = enc(set.head); files[`${f}/hd-models.bin`] = enc(set.packed ?? gzipSync(set.bin)); } };
const world = { format: 1, name: 'W', world: 'mine', worldName: 'Mine' }, style = base => ({ format: 1, name: 'S', base, bands: [{ hue: [0, 360], to: 120 }] }), look = { format: 1, stone: '#404040', hall: { font: 'mono' } };
theme('whole', world, look, made(PEOPLE)); theme('plain', world);
theme('dressed', { ...style('whole') }); theme('cold', style('xenos')); theme('bare', style('plain')); theme('skin', style('plain'), look);
for (const [f, coolant] of [['ink1', 'rgba(1,2,3,.5)'], ['ink2', { a: '#112233' }]]) theme(f, { ...world, ink: { coolant } }, look, made(PEOPLE));
theme('nobody', world, look, made(['desk'])); theme('alike', world, { format: 1, like: 'forge' }, made(['desk']));
theme('wrong', world, { format: 1, hall: { walls: 1 } }, made(PEOPLE));
theme('bomb', world, look, { ...made(PEOPLE), packed: gzipSync(Buffer.alloc(RAW_MAX + 1)) }); theme('torn', world, look, { ...made(PEOPLE), packed: Buffer.from('not gzip') });
const absent = () => Object.assign(new Error('not found'), { code: 'ENOENT' });
await loadPacks([{ id: 'a/p', dir: 'd', themes: Object.keys(files).filter(f => f.endsWith('theme.json')).map(f => f.split('/')[0]) }], async (d, p) => { if (!files[p]) throw absent(); return files[p]; });
const id = f => `a/p:${f}`, pack = PACKS.get('a/p');
assert.deepEqual(pack.problems, [], 'every theme stands, whatever its HD art');

assert.deepEqual(chainOf(id('whole')), [id('whole')]); assert.equal(Object.keys((await readSet(id('whole'), known)).head.models).length, 5);
assert.ok(!hasHD(id('plain')), 'a world that brings nothing stays in 3D'); assert.ok(!hasHD(id('bare')), 'and so does its style'); assert.ok(!hasHD(id('skin')), "even one with a look of its own: never drawn with another world's people");
for (const f of ['ink1', 'ink2']) { setTheme(id(f)); const l = lookOf(); assert.ok([...l.light.flow, ...l.light.green, ...l.paint.flow].every(Number.isFinite), `${f}: a colour in any form a theme may use`); }
assert.deepEqual(chainOf(id('dressed')), [id('whole')], "a style wears its base's"); assert.deepEqual(chainOf(id('cold')), ['xenos']); assert.deepEqual(chainOf(id('alike')), [id('alike'), 'forge']);
assert.equal(written(id('whole')).stone, '#404040'); const moved = written(id('dressed')); assert.equal(moved.hall.font, 'mono', 'the look comes along'); assert.ok(lookOf(THEMES[id('cold')]).models.length, 'the shared machines of xenos');
assert.equal((await readSet(id('alike'), known)).head.models.desk.lods.length, 1, 'like another world: its own desk is enough');

await assert.rejects(readSet(id('nobody'), known), /scribe: a world of its own brings its people/);
assert.ok(!lookIn(id('wrong')) && !hasHD(id('wrong')), 'a look it cannot read'); assert.match(pack.warnings.find(w => w.theme === 'wrong').message, /^HD: hd\.json: hall: walls: unknown key/);
await assert.rejects(readSet(id('bomb'), known), /more than \d+ bytes once unpacked/); await assert.rejects(readSet(id('torn'), known));
await assert.rejects(gunzip(gzipSync(Buffer.alloc(100)), 99)); assert.equal((await gunzip(gzipSync(Buffer.alloc(100)), 100)).byteLength, 100);

// the models file, one lie at a time
const bad = (change, why) => { const { head, bin } = made(['desk'], change), out = checkModels(head, new Uint8Array(bin).buffer, known); assert.equal(out.length, 1, why); }, lod = f => h => f(h.models.desk.lods[0]);
assert.deepEqual((({ head, bin }) => checkModels(head, new Uint8Array(bin).buffer, known))(made(['desk'])), []);
for (const [why, f] of Object.entries({ 'past the end': lod(l => { l.v = 28; }), 'an index past its corners': (h, b) => b.writeUInt16LE(3, 88), 'a negative place': lod(l => { l.i = -2; }), 'a fraction': lod(l => { l.ni = 1.5; }), 'not whole triangles': lod(l => { l.ni = 2; }), 'a text for a number': lod(l => { l.nv = '3'; }), 'odd widths': lod(l => { l.w = 1; }), 'unaligned': lod(l => { l.v = 2; }), 'no detail': h => { h.models.desk.lods = []; }, 'a layer out of the array': (h, b) => b.writeInt16LE(40, 6), 'a box of nothing': h => { h.models.desk.box = [0, 1, null, 1, 0, 1]; }, 'a box too large': h => { h.models.desk.box[1] = 1e9; }, 'another stride': h => { h.stride = 12; }, 'an unknown piece': h => { h.models.bomb = h.models.desk; } })) bad(f, why);

assert.match(checkModels({ stride: 28, models: { desk: { box: [0, 1, 0, 1, 0, 1], lods: [{ v: 0, nv: 4, i: 112, ni: 3, w: 2 }] } } }, new ArrayBuffer(120), known)[0], /its place/, 'corners no triangle uses');

// one heavy piece, under the whole's cap: a hundred towers stand
{
  const n = 5001, bin = new Uint8Array(84 + 6 * n), head = { stride: 28, models: { TOWER_0: { box: [0, 1, 0, 1, 0, 1], lods: [{ v: 0, nv: 3, i: 84, ni: 3 * n, w: 2 }] } } };
  assert.match(checkModels(head, bin.buffer, known)[0], /5001 triangles: 5000 at most/); head.models = { desk: head.models.TOWER_0 }; assert.deepEqual(checkModels(head, bin.buffer, known), []);
  const D = head.models.desk, L = D.lods[0]; L.ni = 3 * 5000; head.models = Object.fromEntries([...known].slice(0, 30).filter(k => !k.startsWith('TOWER')).map(k => [k, { ...D, lods: [L, L] }]));
  assert.match(checkModels(head, bin.buffer, known).join(), /^\d+ triangles: 260000 at most$/, 'the whole set');
  assert.ok(checkModels({ stride: 28, models: { ['x'.repeat(1e5)]: D } }, bin.buffer, known).join().length < 100 && checkLook({ format: 1, lights: { ['x'.repeat(1e5)]: 1 } }).join().length < 200, 'a short refusal, however long the name');
}
assert.ok(checkLook(Object.fromEntries(Array.from({ length: 5000 }, (_, i) => ['k'.repeat(100) + i, 1]))).join().length < 1000, 'a short refusal');
assert.ok(checkTheme({ ...style('cyber'), bands: Array(37).fill({ hue: [0, 0], to: 0 }) }).some(x => /^bands: /.test(x)), 'as many bands as hues, no more');

// the look: each key refuses what it is not
for (const j of [null, [], {}, { format: 2 }, { format: 1, stone: 'red' }, { format: 1, stone: '#fff;x' }, { format: 1, wash: 'rgba(0,0,0,1);' }, { format: 1, like: 'a/p:whole' }, { format: 1, plate: NaN }, { format: 1, night: { power: 1e9 } }, { format: 1, light: { spark: '#ffffff' } }, { format: 1, lights: { desk: [[0, 0, 0, 'sun', 1, 0]] } }, { format: 1, hall: { pattern: { kind: 'grid', size: 0 } } }, { format: 1, hall: { seams: { u: 0 } } }, { format: 1, night: { disc: {} } }, { format: 1, hall: { dado: {} } }, { format: 1, constructor: 1 }]) assert.ok(checkLook(j).length, JSON.stringify(j));
assert.ok(Object.keys(LOOK_KEYS).length > 15);
// a base whose set is broken takes its styles' HD with it (hall.js drops the world that failed): no reload without end
dropHD(id('whole')); assert.ok(!hasHD(id('whole')) && !hasHD(id('dressed')));
console.log('hdpack: ok');
