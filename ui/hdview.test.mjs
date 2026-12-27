// The HD view (ui/hd/): its door and settings, its art's files, and that every piece the hall stands has its model.
// The picture itself is looked at (tools/shot.mjs), its cost measured (tools/gpu_frame.js).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const at = f => new URL(f, import.meta.url), read = f => readFileSync(at(f));
globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }) };

// the door
const { view, viewName, setView, hallView } = await import('./view.js');
const { hasHD, hdFpsOf, hdQualityOf, hdSmoothOf, makeSwitch, drawFailed, QUALITIES } = await import('./hd/view.js'), { QUALITY, edgesOf } = await import('./hd/hall.js');
setView('hd');
assert.deepEqual([view.hd, view.three, view.mode, viewName()], [true, true, '39', 'hd'], 'HD is the 3D view, drawn finer');
setView('3d'); assert.deepEqual([view.hd, view.three, viewName()], [false, true, '3d']);
setView('hd'); setView('flat'); assert.deepEqual([view.hd, view.three, viewName()], [false, false, 'flat'], 'left: neither stays on');
assert.equal(hallView('hd'), 'hd', 'the strip comes back to it');
setView('anime'); assert.deepEqual([view.anime, view.hd, view.three, view.mode, viewName(), hallView('anime')], [true, true, true, '39', 'anime', 'anime'], '3D Anime is the HD view, drawn another way');
setView('hd'); assert.deepEqual([view.anime, view.hd, viewName()], [false, true, 'hd'], 'back to HD: no longer drawn');
setView('anime'); setView('3d'); assert.deepEqual([view.anime, view.hd, viewName()], [false, false, '3d']); setView('flat');

// the hall draws three pictures at once for 3D Anime: a material that leaves one out makes WebGL refuse the draw
{
  const THREE = await import('./hd/three.js'), { makeAir } = await import('./hd/air.js'), { hdMaterial } = await import('./hd/material.js'), { OUT } = await import('./hd/anime.js');
  const scene = new THREE.Scene(), air = makeAir(scene, { uNight: { value: 0 } }, new THREE.Texture()), seen = []; air.room({ glass: [{ u: 0, y: 16, v: 0, rot: 0, sy: 1 }], U: 100, V: 100 });
  const whole = (f, what) => { assert.ok(f.includes(OUT), `${what}: the two pictures declared`); assert.match(f, /gShape = /, what); assert.match(f, /gInk = /, what); };
  scene.traverse(o => { if (o.material) { seen.push(o); whole(o.material.fragmentShader, `air ${seen.length}`); } }); assert.equal(seen.length, 7, 'panes, shafts, shades, streaks, embers, sky, plain');
  const three = readFileSync(at('./hd/three.js'), 'utf8'); for (const mark of ['dithering_fragment', 'map_fragment', 'normal_fragment_maps', 'opaque_fragment']) assert.ok(three.includes(`#include <${mark}>`), `three.js still has <${mark}>: material.js writes there`);
  { const { makePost } = await import('./hd/post.js'), freed = [], P = makePost({ setRenderTarget() {}, render() {}, autoClear: true }), of = (...a) => { const t = P.target(...a); if (!t.seen) { t.seen = 1; t.addEventListener('dispose', () => freed.push(a.join())); } return t; };
    assert.equal(of(64, 32, 4, false).textures.length, 1); const t = of(64, 32, 4, true); assert.equal(t.textures.length, 3, 'anime: three pictures'); assert.equal(of(80, 40, 4, true), t, 'resized in place'); assert.equal(of(80, 40, 4, false).textures.length, 1); of(80, 40, 0, false); assert.deepEqual([...new Set(freed)], ['64,32,4,false', '64,32,4,true', '80,40,4,false'], 'each freed as the next is made');
    for (const anime of [false, true]) assert.equal(P.target(64, 32, 4, anime).resolveDepthBuffer, false, 'no pass reads the depth: not copied out of the samples');
    // the lit picture in 32 bits a pixel where the card draws it, samples included; the drawn view's other two keep their sign and their fourth value
    const HALF = 1016, RGBA = 1023, SMALL = 35899, RGB = 1022, card = (ext, samples) => ({ setRenderTarget() {}, render() {}, getContext: () => ({ RENDERBUFFER: 1, R11F_G11F_B10F: 2, SAMPLES: 3, getExtension: n => (n === 'EXT_color_buffer_float' ? ext : null), getInternalformatParameter: (a, f, c) => (a === 1 && f === 2 && c === 3 ? samples : null) }) });
    const kinds = (r, anime) => makePost(r).target(64, 32, 4, anime).textures.map(x => [x.format, x.type].join());
    assert.deepEqual(kinds(card({}, [8, 4, 2]), false), [[RGB, SMALL].join()]);
    assert.deepEqual(kinds(card({}, [8, 4, 2]), true), [[RGB, SMALL].join(), [RGBA, HALF].join(), [RGBA, 1009].join()]);
    for (const [r, why] of [[card(null, [8, 4]), 'not drawn to'], [card({}, [2]), 'too few samples'], [card({}, null), 'a lost context'], [{ setRenderTarget() {}, render() {} }, 'no context']]) assert.deepEqual(kinds(r, false), [[RGBA, HALF].join()], why); }
  for (const kind of [{}, { floor: true }, { fig: true }]) { const s = { uniforms: {}, vertexShader: '#include <common>', fragmentShader: '#include <common>\n#include <map_fragment>\n#include <dithering_fragment>' }; hdMaterial({}, kind).onBeforeCompile(s); whole(s.fragmentShader, JSON.stringify(kind)); assert.ok(s.fragmentShader.includes(`.xy, ${kind.fig ? '1.' : '0.'},`), 'a figure says it is one'); }
}
assert.deepEqual([30, '60', 45, null, 'x'].map(hdFpsOf), [30, 60, 30, 30, 30]);
assert.deepEqual(['low', 'high', 'ultra', undefined].map(hdQualityOf), ['low', 'high', 'medium', 'medium']);
assert.deepEqual(['light', 'none', undefined].map(hdSmoothOf), ['light', 'full', 'full']);
// Light: no samples, the finished picture smoothed, at every quality, Low too (Full has no samples to smooth with there)
assert.deepEqual(QUALITIES.map(q => edgesOf(QUALITY[q], true)), QUALITIES.map(() => ({ soft: true, ms: 0 })), 'Light');
assert.deepEqual(QUALITIES.map(q => edgesOf(QUALITY[q], false)), [0, 4, 4].map(ms => ({ soft: false, ms })), 'Full');
assert.ok(hasHD('tier2') && !hasHD('no such world'), 'a world without HD art is drawn in 3D');

// the camera carried over: from a view that drew, never from one that did not
{
  globalThis.localStorage ??= { getItem: () => null, setItem() {} }; globalThis.location ??= { search: '' };
  const { makeCam } = await import('./cam3d.js'), c = makeCam({ addEventListener() {} });
  c.follow({ yaw: 1, pitch: 0.5, dist: 333, target: [5, 6, 7], hall: 'a' }); assert.deepEqual([c.cam.dist, c.cam.target], [333, [5, 6, 7]]);
  c.follow({ yaw: 2, pitch: 1, dist: 0, target: [0, 0, 0], hall: '' }); assert.deepEqual([c.cam.dist, c.cam.yaw], [333, 1], 'the 3D view never drew: the saved camera stands');
}

// what is written on the north wall (the Hall of Honours) is never drawn from a point at the camera's eye: its letters covered the screen
// a drag ends with its press, however that ends: a pointer cancelled or its capture lost leaves nothing turning
{
  const { makeCam } = await import('./cam3d.js'), on = {}, c = makeCam({ addEventListener: (k, f) => { on[k] = f; }, setPointerCapture() {} }), at = (x, y) => ({ clientX: x, clientY: y, button: 0, pointerId: 1 });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    on.pointerdown(at(0, 0)); on.pointermove(at(20, 0)); assert.ok(c.dragging(), `${end}: dragging`);
    on[end]?.({}); const yaw = c.cam.yaw; on.pointermove(at(90, 0));
    assert.deepEqual([c.dragging(), c.cam.yaw], [false, yaw], `${end}: the drag is over`);
  }
}
{
  const { makeCam, viewAt, WALL_NEAR } = await import('./cam3d.js'), { WALL } = await import('./layout.js'), c = makeCam({ addEventListener() {}, clientWidth: 1200 });
  const at = u => { c.drawn({ mvp: viewAt([130, 24, 24], 90, 1.45, 0.12, 1200 / 700), W: 1200, H: 700, north: true, face: 6 }); return c.projectWall(u / 2, WALL - 12); }; // looking west along the wall from u 219
  assert.equal(at(300), null, 'behind the eye'); assert.equal(at(219 - WALL_NEAR / 2), null, 'at the eye'); assert.ok(at(219 - 2 * WALL_NEAR), 'further on: written');
}

// the floor's tints: a quiet colour as it is, a neon nearer its grey; a cable of the world's own ironwork, its clips on it
{
  const { dyed, cablesOf } = await import('./hd/room.js'), { HALL } = await import('./hd/look.js'), spread = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return Math.max(...c) - Math.min(...c); };
  assert.equal(dyed('#8a8f98'), '#8a8f98'); assert.equal(dyed('rgb(1,2,3)'), 'rgb(1,2,3)');
  assert.ok(spread(dyed('#ff2fa0')) < 0.75 * spread('#ff2fa0') && spread(dyed('#ff2fa0')) > 60, 'a neon quieter, still its colour');
  const L = [{ segs: [[[0, 100], [60, 100]], [[60, 100], [60, 96]]] }], own = JSON.stringify(cablesOf(L, { ...HALL, iron: '#646a78' })), base = JSON.stringify(cablesOf(L, HALL));
  assert.ok(own !== base, 'its own ironwork');
}

// from afar: a window keeps its fine model (its leading), a desk does not; a brazier carries the world's fire
{
  const { makeInstances } = await import('./hd/instances.js'), THREE = await import('./hd/three.js'), meshes = [];
  const geo = n => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setIndex(new Array(n).fill(0)); return g; }, model = { box: [0, 1, 0, 1, 0, 1], lods: [geo(6), geo(3)] };
  const m = makeInstances({ add: o => meshes.push(o), remove() {} }, { models: { WINDOW: model, TABLE: model, BRAZIER: model } }, { stone: new THREE.ShaderMaterial() });
  m.begin([0, 0, 9000], 700, 1.7, new Map(), undefined, 0xff3a96); for (const n of ['WINDOW', 'TABLE', 'BRAZIER']) m.put(n, { u: 0, v: 0 });
  assert.deepEqual(meshes.map(x => x.geometry.index.count), [6, 3, 3], 'the window fine, the rest far');
  assert.deepEqual(meshes.map(x => x.geometry.attributes.iFx.getZ(0)), [0, 0, 0xff3a96], 'the fire on the brazier alone');
}

// the gate's fires in the colour the world says, its style's shifted as its palette; the others burn as modelled
{
  const { lookOf } = await import('./hd/look.js'), { THEMES, resolve } = await import('./theme.js'); await import('./themes.js');
  const { SHIPPED, addHD } = await import('./hd/worlds.js'); for (const id of SHIPPED) addHD(id, async () => new Uint8Array(), JSON.parse(read(`./hd/worlds/${id}/hd.json`)));
  const fire = id => { const l = lookOf(resolve(THEMES[id])); assert.equal(!!l.brazier, !!l.light.brazier, `${id}: its fire and the light it throws`); return l.brazier; };
  assert.equal(fire('cyber'), 0xff3a96); assert.equal(fire('orbital'), 0x5ad8ff); assert.equal(fire('tier2'), 0); assert.equal(fire('tower'), 0);
  assert.ok(fire('matrix') && fire('matrix') !== fire('cyber'), 'a style of it: its own colour');
}

// its worlds: each has its look, every colour a number; the first one is the models' own
{
  const { LIT } = await import('./hd/light.js'), { LOOKS, lookOf } = await import('./hd/look.js'), { THEMES, resolve } = await import('./theme.js'); await import('./themes.js');
  const { SHIPPED, addHD, checkLook } = await import('./hd/worlds.js');
  for (const id of SHIPPED) { const json = JSON.parse(read(`./hd/worlds/${id}/hd.json`)); assert.deepEqual(checkLook(json), [], id); addHD(id, async n => new Uint8Array(read(`./hd/worlds/${id}/${n}`)), json); }
  for (const id of Object.keys(LOOKS)) assert.ok(THEMES[id] && hasHD(id), id);
  for (const id of Object.keys(THEMES).filter(hasHD)) {
    const l = lookOf(resolve(THEMES[id])), inks = new Set(Object.values(LIT).flat().map(x => x[3])); for (const k of [...inks, 'flow']) assert.ok(l.light[k], `${id}: its ${k} light`); if (LOOKS[id]) assert.equal(l.own, id === 'tier2', id);
    for (const c of [l.red, l.brass, l.phos, l.stone, l.glass, ...Object.values(l.light), l.paint.flow, l.paint.core]) assert.ok(c.length === 3 && c.every(x => Number.isFinite(x) && x >= 0 && x <= 255), `${id}: ${c}`);
    for (const k of ['wash', 'mark', 'room']) assert.match(l.paint[k], /^rgba\(\d+,\d+,\d+,[\d.]+\)$/, `${id}: ${k}`); // a canvas keeps its last colour on a bad one
    assert.ok(l.rust >= 0 && l.rust <= 1 && l.flame.every(x => Number.isFinite(x) && x >= 0), `${id}: its rust, its flame`);
    for (const c of [l.paint.carpet, l.paint.deep, l.paint.trim, l.paint.trim2, ...['top', 'low', 'fog', 'sky', 'ground'].flatMap(k => [l.sky.night[k], l.sky.day[k]])]) assert.match(c, /^#[0-9a-f]{6}$/i, id);
  }
}

// a frame that throws: the anime style gives way first (a shader refused in it, anywhere; anything it throws in a shipped
// world), then a pack's world alone, then the view
{
  const shader = Object.assign(new Error('a shader'), { anime: true }), other = new Error('a draw');
  const table = [[shader, true, false, 'hd'], [shader, true, true, 'hd'], [shader, false, false, 'hd'], [shader, false, true, 'hd'],
    [other, true, false, 'hd'], [other, true, true, 'world'], [other, false, true, 'world'], [other, false, false, '3d']];
  for (const [e, anime, pack, gives] of table) assert.equal(drawFailed(e, anime, pack), gives, `${e.message}, anime ${anime}, pack ${pack}`);
}

// its life: made when picked, freed when left, a late load freed as it lands, a failure told once and for good
{
  const log = [], made = []; let land, lost;
  const fresh = () => makeSwitch({ load: l => { lost = l; return new Promise(ok => { land = ok; }); }, ready: () => log.push('ready'), failed: to => log.push(`to ${to}`) });
  const v = () => { const x = { freed: 0, dispose() { this.freed++; } }; made.push(x); return x; }, tick = () => new Promise(ok => setTimeout(ok));
  let s = fresh(); s.want(true); s.want(true); assert.equal(s.view, null, 'loading: not yet'); let a = v(); land(a); await tick();
  assert.equal(s.view, a); assert.deepEqual(log.splice(0), ['ready']);
  s.want(false); assert.deepEqual([s.view, a.freed], [null, 1], 'left: freed'); lost(); assert.deepEqual([log.length, s.dead], [0, false], 'a freed one losing its context says nothing');
  s.want(true); const early = land; s.want(false); a = v(); early(a); await tick(); assert.deepEqual([s.view, a.freed, log.length], [null, 1, 0], 'left while loading: freed as it lands');
  s.want(true); const first = land; s.want(false); s.want(true); a = v(); const b = v(); land(b); first(a); await tick(); assert.deepEqual([s.view === b, a.freed, b.freed], [true, 1, 0], 'back before it landed: the second stays'); log.length = 0;
  lost(); assert.deepEqual([s.view, b.freed, s.dead, log.splice(0)], [null, 1, true, ['to 39']], 'its context lost: 2.5D'); s.fail('3d'); s.want(true); assert.deepEqual([s.view, log.length], [null, 0], 'once, and for good');
  s = fresh(); s.want('hd'); a = v(); land(a); await tick(); s.want('anime'); assert.deepEqual([s.view, a.freed], [null, 1], 'another style: the first freed at once'); const c = v(); land(c); await tick(); s.want('anime'); assert.deepEqual([s.view === c, c.freed, log.splice(0)], [true, 0, ['ready', 'ready']], 'and the other made, once');
  s = fresh(); s.want(true); land(null); await tick(); assert.deepEqual([s.dead, log.splice(0)], [true, ['to 3d']], 'not loaded: the 3D view');
  s = fresh(); s.want(true); a = v(); land(a); await tick(); s.fail('3d', 'a shader'); assert.deepEqual([a.freed, log.splice(0)], [1, ['ready', 'to 3d']], 'a frame that throws: the 3D view');
}

// the files: what ships, and what the app's content policy lets run
const size = d => readdirSync(at(d), { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(`${d}${e.name}/`) : statSync(at(d + e.name)).size), 0);
assert.ok(size('./hd/') <= 32e6, `HD weighs ${size('./hd/')} bytes: 32 MB at most`);
assert.ok(size('./hd/') - size('./hd/worlds/') <= 14e6, 'what every world shares: 14 MB at most');
const lib = read('./hd/three.js').toString();
assert.ok(!/WebAssembly|\beval\(|new Function/.test(lib), 'no wasm, no eval: the content policy refuses them');
assert.match(lib.slice(0, 400), /MIT/, 'its licence named'); assert.match(read('./hd/LICENSE-three.txt').toString(), /MIT License[\s\S]*three\.js authors/i);

// the models: built from the sources beside them, whole, every number in range
const head = JSON.parse(read('./hd/art/models.json')), bin = gunzipSync(read('./hd/art/models.bin')), { models, stride } = head;
const src = createHash('sha256'); for (const f of readdirSync(at('../tools/hd_art/')).filter(f => f.endsWith('.py') && f !== 'tex.py').sort()) src.update(Buffer.from(read(`../tools/hd_art/${f}`).toString('latin1').replaceAll('\r', ''), 'latin1'));
assert.equal(head.sources, src.digest('hex'), 'the models are older than tools/hd_art: run its build.py');
assert.equal(JSON.parse(read('./hd/art/textures.json')).sources, createHash('sha256').update(Buffer.from(read('../tools/hd_art/tex.py').toString('latin1').replaceAll('\r', ''), 'latin1')).digest('hex'), 'the textures are older than tools/hd_art/tex.py: run it');
const PEOPLE = new Set(['scribe', 'scribe_sit', 'adept', 'watch', 'MAGOS']), FIGURES = new Set(['scribe', 'scribe_sit', 'adept', 'watch']); // cloth let fall (tools/hd_art/cloth.py) needs its folds
for (const [name, m] of Object.entries(models)) assert.ok(m.lods[0].ni / 3 <= (name === 'MAGOS' ? 80000 : FIGURES.has(name) ? 46000 : 22000) && (m.lods.at(-1).ni / 3 <= 4200), `${name}: ${m.lods.map(l => l.ni / 3)} triangles`);
for (const [name, m] of Object.entries(models)) for (const [i, l] of m.lods.entries()) {
  const what = `${name}, detail ${i}`; assert.ok(l.v + l.nv * stride <= bin.length && l.i + l.ni * l.w <= bin.length && l.ni % 3 === 0 && l.ni > 0, `${what}: inside the file`);
  let top = 0; for (let k = 0; k < l.ni; k++) top = Math.max(top, l.w === 2 ? bin.readUInt16LE(l.i + 2 * k) : bin.readUInt32LE(l.i + 4 * k)); assert.ok(top < l.nv, `${what}: its corners exist`);
  for (let k = 0; k < l.nv; k++) { const a = l.v + k * stride + 8; assert.ok(Math.hypot(bin.readInt8(a), bin.readInt8(a + 1), bin.readInt8(a + 2)) > 60, `${what}: corner ${k} has no normal (it would shine white)`); }
  if (!FIGURES.has(name) && name !== 'MAGOS') for (let k = 0; k < l.nv; k++) { const e = bin[l.v + k * stride + 20]; assert.ok(e < 163 || e > 194, `${what}: corner ${k} glows ${e}, a storm's code (material.js): it would show one`); }
  assert.ok(i === 0 || l.ni < m.lods[0].ni, `${what}: lighter than the one before`);
}

// the worlds with a set of their own: built whole from their script, checked as a pack's is, each piece in its place, their people drawn
{
  const { SHIPPED, readSet, chainOf, rehued, checkModels } = await import('./hd/worlds.js'), { THEMES } = await import('./theme.js'), known = new Set(Object.keys(models).filter(n => !n.includes(' ')));
  assert.deepEqual([...(await import('./hd/worlds.js')).LOOK_ALONE].sort(), SHIPPED.filter(id => !readdirSync(at(`./hd/worlds/${id}/`)).includes('hd-models.json')).sort(), 'the app asks for the models of those that have some, and of no other');
  assert.deepEqual([...SHIPPED].sort(), readdirSync(at('./hd/worlds/')).sort(), 'every folder is a world the view knows');
  const bare = b => Buffer.from(b.toString('latin1').replaceAll('\r', ''), 'latin1'), kit = ['cloth.py', 'figures.py', 'furniture.py', 'kit.py', 'worlds/build.py'].map(f => bare(read(`../tools/hd_art/${f}`)));
  for (const id of SHIPPED) {
    const files = readdirSync(at(`./hd/worlds/${id}/`)).sort(); if (!files.includes('hd-models.json')) { assert.ok(THEMES[id].artOf, `${id}: models`); continue; }
    assert.ok(statSync(at(`./hd/worlds/${id}/hd-models.bin`)).size <= 2 * 1024 * 1024, `${id}: 2 MiB of models at most`); assert.ok(statSync(at(`./hd/worlds/${id}/hd-anime.bin`)).size <= 2 * 1024 * 1024, `${id}: 2 MiB of drawn models at most`);
    const { head, bin } = await readSet(id, known), h = createHash('sha256'); for (const b of [...kit, ...[`${id}.py`, ...readdirSync(at('../tools/hd_art/worlds/')).filter(f => f.startsWith(`${id}_`) && f.endsWith('.py')).sort()].map(f => bare(read(`../tools/hd_art/worlds/${f}`)))]) h.update(b);
    assert.equal(head.sources, h.digest('hex'), `${id}: its models are older than their script: run tools/hd_art/worlds/build.py`);
    const B = Buffer.from(bin); for (const [n, m] of Object.entries(head.models)) {
      if (!n.startsWith('TOWER') && !PEOPLE.has(n)) for (const i of [1, 3, 5]) assert.ok(m.box[i] <= models[n].box[i] + 4, `${id}: ${n} stays in its place`);
      for (const l of m.lods) for (let k = 0; k < l.nv; k++) { const a = l.v + k * 28, e = B[a + 20]; assert.ok(Math.hypot(B.readInt8(a + 8), B.readInt8(a + 9), B.readInt8(a + 10)) > 60, `${id} ${n}: corner ${k} has no normal`); if (!PEOPLE.has(n)) assert.ok(e < 163 || e > 194, `${id} ${n}: a storm's glow (${e}) on a plain piece`); }
    }
    // what a broken or hostile file says is refused
    const cut = f => { const x = structuredClone(head); f(Object.values(x.models)[0].lods[0], x); return checkModels(x, bin, known); };
    for (const f of [l => { l.v = bin.byteLength; }, l => { l.ni = 4; }, l => { l.nv = 3; }, l => { l.i = -4; }, l => { l.w = 3; }, (l, x) => { x.stride = 4; }, (l, x) => { x.models.other = x.models.scribe; }]) assert.ok(cut(f).length, `${id}: refused`);
    assert.deepEqual(checkModels(head, bin, known), []);
  }
  if (SHIPPED.includes('cyber')) { // a style wears its base's models in its own hues
    assert.deepEqual(chainOf('rain').at(-1), 'cyber'); const c = new Uint8Array([255, 128, 190, 255, 90, 90, 90, 255]), was = [...c]; rehued(THEMES.rain.bands)(c); assert.notDeepEqual([...c.slice(0, 3)], was.slice(0, 3)); assert.deepEqual([...c.slice(4)], was.slice(4), 'greys kept');
  }
}

// every piece the hall stands has its model, in both plans, small and grown
const { setTheme } = await import('./theme.js'); await import('./themes.js');
const { loadAllArt } = await import('./sprites.js'); await loadAllArt(); const { THEMES: ALL } = await import('./theme.js');
const { setHallPlan } = await import('./hallplan.js'), { hallOf } = await import('./layout.js'), { buildRoom, masterAt } = await import('./hd/room.js');
for (const world of Object.keys(ALL).filter(hasHD)) for (const plan of ['open', 'rooms']) for (const rows of [1, 2, 5]) {
  setTheme(world); setHallPlan(plan); const room = buildRoom(hallOf(rows)), names = new Set(room.put.map(p => p.name));
  { const th = room.put.find(p => p.name === 'THRONE'), m = masterAt(room.put); assert.deepEqual([m.u - th.u, m.v - th.v], [20, 10], `${world} ${plan}: its master on the middle of his seat`); }
  for (const n of ['SHELF', 'GATE', 'LORD_DESK', ...(plan === 'open' ? ['COGITATOR'] : [])]) assert.ok(names.has(n), `${plan} ${rows}: ${n} stands`);
  for (const p of room.put) { assert.ok(models[p.name], `${plan} ${rows}: ${p.name} has no HD model`); assert.ok([p.u, p.v].every(Number.isFinite) && p.u >= -20 && p.u <= room.U + 20 && p.v >= -20 && p.v <= room.V + 20, `${plan} ${rows}: ${p.name} is in the hall`); }
}
{
  const { LOOKS } = await import('./hd/look.js');
  for (const [id, l] of Object.entries(LOOKS)) for (const n of l.models) { // a world's own shape stands where the first one's does
    const a = models[n], b = models[`${n} ${id}`]; assert.ok(a && b, `${id}: ${n} has its own model`);
    if (!n.startsWith('TOWER')) for (const i of [1, 3, 5]) assert.ok(b.box[i] <= a.box[i] + 2, `${id}: ${n} stays in its place`);
  }
}
for (const n of ['desk', 'lectern', 'console', 'roomcog', 'scribe', 'scribe_sit', 'adept', 'watch', 'MAGOS', 'MAILBOX', 'SHELF_ARCHIVE', 'TOWER_0', 'TOWER_1', 'TOWER_2']) assert.ok(models[n], `${n} has its model`);
// whoever sits is centred on the seat: the head over it (a robot, a staff or a claw beside him does not count), in every world
{
  const { SHIPPED } = await import('./hd/worlds.js'), UNIT = 128, UP = 1; // models.js unpack
  const files = [['shared', './hd/art/models'], ...SHIPPED.map(id => [id, `./hd/worlds/${id}/hd-models`])]; let seen = 0;
  for (const [id, f] of files) {
    if (!readdirSync(new URL(f.slice(0, f.lastIndexOf('/') + 1), import.meta.url)).includes(`${f.split('/').at(-1)}.json`)) continue; // a style with no model of its own
    const J = JSON.parse(readFileSync(new URL(`${f}.json`, import.meta.url))), raw = readFileSync(new URL(`${f}.bin`, import.meta.url)), B = raw[0] === 31 ? gunzipSync(raw) : raw;
    const corners = (n, keep) => { const m = J.models[n], l = m?.lods[0], out = []; if (l) for (let k = 0; k < l.nv; k++) { const a = l.v + k * 28, q = [...B.subarray(a + 24, a + 28)]; if (keep(q)) out.push([0, 2, 4].map(o => B.readInt16LE(a + o))); } return out; };
    for (const n of ['MAGOS', 'scribe_sit']) { const H = corners(n, q => q[0] > 200); if (!H.length) continue; const u = H.map(p => p[0]).sort((a, b) => a - b), U = (u[0] + u.at(-1)) / 2 / UNIT; seen++; assert.ok(Math.abs(U) < 1.6, `${id}: ${n}'s head ${U.toFixed(1)} px off the middle of its seat`); }
    if (id === 'shared') { // the scribe's quill: in its right hand (west of it, facing south), its nib on the page of its ledger
      const P = corners('scribe_sit', q => q[1] === 255 && q[3] === 255).map(p => p.map(x => x / UNIT)); assert.ok(P.length > 50, 'it holds a quill');
      const nib = P.reduce((a, b) => (b[UP] < a[UP] ? b : a)); assert.ok(P.every(p => p[0] < -0.5), 'in its right hand'); assert.ok(nib[UP] > 21.4 && nib[UP] < 22.6, `its nib on the page (${nib[UP].toFixed(1)})`);
    }
  }
  assert.ok(seen >= 10, `every world's master and seated scribe looked at (${seen})`);
}
{ // a room's or a department's name reads on its plate, whatever its colour, in every world; one that reads already keeps it
  const { legible, contrastOf, NAME_READS } = await import('./hd/room.js'), { LOOKS, HALL } = await import('./hd/look.js');
  const plates = new Set([HALL.plate, ...Object.values(LOOKS).map(l => l.hall?.plate).filter(Boolean)]); for (const id of readdirSync(at('./hd/worlds/'))) { const p = JSON.parse(read(`./hd/worlds/${id}/hd.json`)).hall?.plate; if (p) plates.add(p); }
  assert.ok(plates.size >= 4, 'every plate looked at');
  for (const plate of plates) for (const ink of ['#3a5ab0', '#1a1a60', '#b04a3a', '#3a9a5a', '#000000', '#ffffff', '#8a8f98', ...Object.values(ALL).flatMap(t => t.sash ?? [])]) assert.ok(contrastOf(legible(ink, plate), plate) >= NAME_READS, `${ink} on ${plate}`);
  assert.equal(legible('#e0c060', '#15100c'), '#e0c060'); assert.equal(legible('red', '#15100c'), 'red', 'not a hex: left as it is');
}
console.log('hdview: ok');
