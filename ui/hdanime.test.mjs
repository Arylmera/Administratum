// The 3D Anime view's own art (docs/superpowers/specs/2026-12-22-anime-cast-design.md): its models whole, in place and as new as
// their scripts; each world's painted sky; its masonry; and none of it in the 3D HD view.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const at = f => new URL(f, import.meta.url), read = f => readFileSync(at(f)), json = f => JSON.parse(read(f)), bare = f => Buffer.from(read(f).toString('latin1').replaceAll('\r', ''), 'latin1');
await import('./themes.js');
const { THEMES, setTheme, T } = await import('./theme.js'), { SHIPPED, DRAWN, FIVE, PEOPLE, addHD, checkModels, hasHD, readSet } = await import('./hd/worlds.js');
for (const id of SHIPPED) addHD(id, async n => new Uint8Array(read(`./hd/worlds/${id}/${n}`)), json(`./hd/worlds/${id}/hd.json`));
const WORLDS = Object.keys(THEMES).filter(hasHD), hd = json('./hd/art/models.json'), known = new Set(Object.keys(hd.models).filter(n => !n.includes(' ')));
assert.ok(WORLDS.length >= 14, 'every world looked at');

// the sets: the shared one, then each world's
const TOP = '../tools/hd_art/', SCRIPTS = { shared: ['people', 'magos', 'seat', 'watch', 'desk', 'shelf', 'papers', 'wall'] };
assert.deepEqual([...DRAWN].sort(), SHIPPED.filter(id => readdirSync(at(`./hd/worlds/${id}/`)).includes('hd-anime.json')).sort(), 'the app asks for the sets there are, and no other');
assert.deepEqual([...DRAWN].sort(), SHIPPED.filter(id => readdirSync(at(`./hd/worlds/${id}/`)).includes('hd-models.json')).sort(), 'a world with people of its own has them drawn too');
for (const of of ['shared', ...DRAWN]) {
  const f = of === 'shared' ? './hd/anime/models' : `./hd/worlds/${of}/hd-anime`, head = json(`${f}.json`), B = gunzipSync(read(`${f}.bin`)), bin = B.buffer.slice(B.byteOffset, B.byteOffset + B.length);
  const files = [...['cloth', 'figures', 'furniture', 'kit'].map(n => `${TOP}${n}.py`), `${TOP}anime/build.py`, ...(SCRIPTS[of] ?? ['people', 'things', 'wall'].map(p => `${of}_${p}`)).map(n => `${TOP}anime/${n}.py`)];
  const h = createHash('sha256'), base = p => p.slice(p.lastIndexOf('/') + 1); for (const p of files.sort((a, b) => (base(a) < base(b) ? -1 : 1))) h.update(bare(p));
  assert.equal(head.sources, h.digest('hex'), `${of}: its drawn models are older than their scripts: run tools/hd_art/anime/build.py -- ${of}`);
  assert.deepEqual(checkModels(head, bin, known), [], of);
  for (const n of PEOPLE) assert.ok(head.models[n], `${of}: ${n} is drawn`);
  assert.ok(Object.keys(head.models).length >= 30, `${of}: its hall is drawn`);
  for (const n of ['scribe_sit', 'adept']) assert.ok(head.shoulder[n] > 8 && head.shoulder[n] < 60, `${of}: where ${n}'s arms turn`);
  const room = of === 'shared' ? hd.models : { ...hd.models, ...json(`./hd/worlds/${of}/hd-models.json`).models };
  for (const [n, m] of Object.entries(head.models)) {
    if (!PEOPLE.includes(n)) for (const i of [1, 3, 5]) assert.ok(m.box[i] <= Math.max(hd.models[n].box[i], room[n].box[i]) + 4, `${of}: ${n} stays in its place (${i}: ${m.box[i]})`);
    for (const [i, l] of m.lods.entries()) for (let k = 0; k < l.nv; k++) {
      const a = l.v + k * 28, e = B[a + 20]; if (!(Math.hypot(B.readInt8(a + 8), B.readInt8(a + 9), B.readInt8(a + 10)) > 60)) assert.fail(`${of} ${n}, detail ${i}: corner ${k} has no normal`);
      if (e >= 163 && e <= 194 && !PEOPLE.includes(n)) assert.fail(`${of} ${n}: a storm's glow (${e}) on a plain piece`);
    }
  }
  const corners = (n, keep) => { const l = head.models[n].lods[0], out = []; for (let k = 0; k < l.nv; k++) { const a = l.v + k * 28; if (keep(B.subarray(a + 24, a + 28))) out.push([0, 2, 4].map(o => B.readInt16LE(a + o) / 128)); } return out; };
  for (const n of ['MAGOS', 'scribe_sit']) { const u = corners(n, q => q[0] > 200).map(p => p[0]).sort((a, b) => a - b); assert.ok(u.length, `${of}: ${n} has a head`); const mid = (u[0] + u.at(-1)) / 2; assert.ok(Math.abs(mid) < 1.6, `${of}: ${n}'s head ${mid.toFixed(1)} px off the middle of its seat`); }
  if (of === 'shared') { const pen = corners('scribe_sit', q => q[1] === 255 && q[3] > 200), mean = pen.reduce((n, p) => n + p[0], 0) / pen.length; assert.ok(pen.length > 50 && mean < -1, `the scribe writes with its right hand: west of it, facing south (${mean})`); }
}

// what each view reads: the drawn set is laid over the other in 3D Anime, never read in 3D HD
assert.equal((await readSet('cyber', known)).drawn, undefined); assert.ok((await readSet('cyber', known, true)).drawn.head.models.scribe);
{
  const { unpack } = await import('./hd/models.js'), { head, bin, drawn } = await readSet('darwin', known, true);
  const under = unpack(head, bin, null, drawn.head.models), over = unpack(drawn.head, drawn.bin);
  assert.ok(!under.scribe && over.scribe, 'a piece drawn anew is not made twice'); assert.equal(over.scribe.arm, 28.6); assert.equal(unpack(head, bin).scribe.arm, undefined);
  assert.deepEqual([...new Set([...Object.keys(under), ...Object.keys(over)])].sort(), Object.keys({ ...head.models, ...drawn.head.models }).sort(), 'no piece lost');
}

// a drawn set that cannot be read or used costs the drawing, not the world; a height out of range is refused, a pack's too
{
  const warn = console.warn; let said = 0; console.warn = () => { said++; };
  for (const bad of [async () => { throw new Error('gone'); }, async n => (n.endsWith('.json') ? new TextEncoder().encode('{"stride":28,"models":{"nothing":{}}}') : new Uint8Array(read('./hd/worlds/cyber/hd-anime.bin')))]) {
    addHD('cyber', async n => (n.startsWith('hd-anime') ? bad(n) : new Uint8Array(read(`./hd/worlds/cyber/${n}`))), json('./hd/worlds/cyber/hd.json'));
    const s = await readSet('cyber', known, true); assert.ok(s.head.models.scribe && !s.drawn && hasHD('cyber'));
  }
  console.warn = warn; assert.equal(said, 2, 'and it is said'); addHD('cyber', async n => new Uint8Array(read(`./hd/worlds/cyber/${n}`)), json('./hd/worlds/cyber/hd.json'));
  const s = await readSet('cyber', known); for (const shoulder of [{ scribe: 1e30 }, { scribe: 'x' }, { other: 20 }, []]) assert.ok(checkModels({ ...s.head, shoulder }, s.bin, known).length, JSON.stringify(shoulder));
}

// the skies: each shipped world paints its own; a style of one without takes its base's; a world like nothing, the clouds
const { VISTAS, vistaFor } = await import('./hd/vista.js'), { SKY_AT, hdMaterial } = await import('./hd/material.js');
assert.deepEqual(readdirSync(at('./hd/vista/')).map(f => f.slice(0, -3)).sort(), Object.keys(VISTAS).sort(), 'every painted sky is in the list');
for (const id of [...FIVE, ...SHIPPED]) { const v = vistaFor(id); assert.equal(v.id, `vista ${id}`); assert.ok(v.glsl.includes(VISTAS[id]), id); assert.equal(v.glsl.match(/vec3 skyAt\(vec3 n\)/g).length, 1, `${id}: one sky`); }
THEMES.styled = { id: 'styled', artOf: 'cyber', bands: [] }; addHD('styled', () => {}, { format: 1 }); assert.equal(vistaFor('styled').id, 'vista cyber');
for (const [id, hall, plain] of [['bunker', undefined, true], ['field', { ground: { hex: '#101010' } }, false]]) { THEMES[id] = { id, artOf: 'vault', bands: [] }; addHD(id, () => {}, { format: 1, ...(hall && { hall }) }); assert.equal(vistaFor(id).paints('ground'), plain, `${id}: the plain its base's sky replaces, unless it asks for one`); }
THEMES.alone = { id: 'alone' }; addHD('alone', () => {}, { format: 1 }); const lone = vistaFor('alone'); assert.equal(lone.id, 'vista '); assert.equal(lone.glsl.match(/vec3 skyAt\(vec3 n\)/g).length, 1); assert.ok(lone.glsl.includes('puff('));
assert.ok(vistaFor('vault').paints('ground') && vistaFor('tower').paints('city') && !vistaFor('tier2').paints('city'));

// the shaders: the drawn stone and the painted sky in 3D Anime alone; no material holds a world's painting, or changing theme compiles them all again (it took 18 s)
{
  const { STONE } = await import('./hd/stone.js'), { BEHIND } = await import('./hd/backdrop.js');
  const V = ['common', 'beginnormal_vertex', 'begin_vertex', 'project_vertex'].map(n => `#include <${n}>`).join('\n'), F = ['common', 'map_fragment', 'fog_fragment'].map(n => `#include <${n}>`).join('\n'); // where the material writes into three's own
  const made = kind => { const m = hdMaterial({}, kind), s = { uniforms: {}, vertexShader: V, fragmentShader: F }; m.onBeforeCompile(s); return { m, ...s }; };
  for (const fig of [false, true]) { const s = made({ fig }); assert.ok(s.fragmentShader.includes(SKY_AT) && !s.fragmentShader.includes(STONE) && !/vKind/.test(s.vertexShader + s.fragmentShader), 'none of it in 3D HD'); }
  const a = made({ drawn: true, sky: BEHIND }); assert.ok(a.fragmentShader.includes(STONE) && a.fragmentShader.includes(BEHIND)); assert.notEqual(a.m.customProgramCacheKey(), made({}).m.customProgramCacheKey());
  assert.equal(BEHIND.match(/vec3 skyAt\(vec3 n\)/g).length, 1); assert.match(BEHIND, /texture2D\(tSky/); for (const [id, v] of Object.entries(VISTAS)) assert.ok(!a.fragmentShader.includes(v), id);
}

// the masonry: the same plan, every piece in the hall, more stone; the 3D HD view's is not touched by it
{
  const { loadAllArt } = await import('./sprites.js'); await loadAllArt();
  const { setHallPlan } = await import('./hallplan.js'), { hallOf } = await import('./layout.js'), { buildRoom } = await import('./hd/room.js'), { lookOf } = await import('./hd/look.js');
  for (const world of WORLDS.filter(id => THEMES[id].px || THEMES[id].ink || id === 'tier2')) for (const plan of ['tier2', 'vault'].includes(world) ? ['open', 'rooms'] : ['open']) { // one gothic, one panelled: both plans
    setTheme(world); setHallPlan(plan); const hall = hallOf(2), S = lookOf(T, true).hall, a = buildRoom(hall, S), b = buildRoom(hall, S, true), set = r => r.put.filter(p => p.name !== 'PILASTER').map(p => [p.name, p.u, p.v, p.y]);
    assert.deepEqual([a.U, a.V, set(a)], [b.U, b.V, set(b)], `${world} ${plan}: the same hall`); assert.ok(!a.drawn && !a.always.grade && b.drawn, `${world}: which of the two`);
    const off = (w, u, v) => ({ north: v, west: u, south: b.V - v, east: b.U - u })[w]; // how far in from its own side
    for (const w of ['north', 'west', 'south', 'east']) { assert.ok(b.wall[w].v.length > a.wall[w].v.length, `${world} ${plan}: its ${w} wall is drawn`); assert.ok(b.wall[w].v.every(([p, n]) => Number.isFinite(p[1] + n[0] + n[1] + n[2]) && off(w, p[0], p[2]) > -12 && off(w, p[0], p[2]) < 14), `${world} ${plan}: its ${w} wall stands where it should`); }
  }
  setTheme('tier2'); const day = d => lookOf(T, d).sky.day; assert.notDeepEqual(day(true).dir, day(false).dir, 'the drawn day has a low sun'); assert.equal(day(false).power, 3);
}
console.log('hdanime: ok');
