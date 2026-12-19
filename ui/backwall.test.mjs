// The back wall's slow life (backwall.js): clouds over the window glass. Run: node ui/backwall.test.mjs
import assert from 'node:assert/strict';
const ctx = log => new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => { log.push([k, ...a]); return { addColorStop() {}, data: new Uint8ClampedArray(1e6) }; }), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => { const log = [], c = { width: 0, height: 0, log }; c.getContext = () => ctx(log); return c; } };
const { drawClouds, cloudAt, freshPane } = await import('./backwall.js');
const { loadAllArt } = await import('./sprites.js');
const { T, THEMES, setTheme } = await import('./theme.js');
await import('./themes.js');
await loadAllArt();
const { wallArt } = await import('./wallart.js');
const { settings } = await import('./settings.js');
const { hexA } = await import('./theme.js');

// ---- only a sky has clouds ----
const sky = {};
for (const id of Object.keys(THEMES)) {
  setTheme(id);
  const log = []; drawClouds(ctx(log), [78], 5, true, 1); sky[id] = log.some(l => l[0] === 'drawImage');
}
for (const id of ['tier2', 'forge', 'xenos', 'night', 'contrast', 'tower', 'cyber', 'rain']) assert.equal(sky[id], true, id);
for (const id of ['orbital', 'vault']) assert.equal(sky[id], false, `${id}: no sky`);
setTheme('tier2');

// ---- clouds ----
const ks = Array.from({ length: 400 }, (_, i) => cloudAt(78, i / 4));
assert.ok(Math.min(...ks) < -0.7 && Math.max(...ks) > 1.7, 'in and out of sight, so the wrap is unseen');
assert.notEqual(cloudAt(78, 3), cloudAt(292, 3));
const panes = (k, day = true) => { const log = []; drawClouds(ctx(log), [78, 292], 5, day, k); return log.filter(l => l[0] === 'drawImage').map(l => l.slice(2, 4)); };
assert.deepEqual(panes(0), []);
assert.deepEqual(panes(1), [[78 + wallArt().winDx, 10], [292 + wallArt().winDx, 10]]);
assert.equal(panes(1, false).length, 2, 'by night too');
// a pack's glass may be any CSS colour form: the gradient's stops stay colours (Plates: the glass's own colour)
{
  const was = T.ink.windowDay, stops = [];
  settings.backdrop = 'plates';
  for (const u of ['rgb(10,20,30)', 'rgba(1,2,3,.5)', '10,20,30', '#123', undefined]) {
    T.ink.windowDay = { ...was, u };
    const create = document.createElement;
    globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop: (o, c) => stops.push(c) })), set: (t, k, v) => { t[k] = v; return true; } }) }) };
    freshPane();
    for (const day of [true, false]) drawClouds(ctx([]), [78], 5, day, 1);
    globalThis.document = { createElement: create };
  }
  T.ink.windowDay = was;
  settings.backdrop = 'vista';
  assert.ok(stops.length >= 30 && stops.every(c => !/NaN|undefined/.test(c)), `no broken colour: ${stops.find(c => /NaN|undefined/.test(c))}`);
}
// ---- the vista's haze (spec 2026-12-19-vista-design.md, Smog): with a vista the cloud is the haze, by day and by
// night; with Plates, or k = 0, as before ----
{
  const stopsOf = (day, k) => {
    const stops = [], images = [], create = document.createElement;
    globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (t, k2) => (k2 in t ? t[k2] : () => ({ addColorStop: (o, c) => stops.push(c) })), set: (t, k2, v) => { t[k2] = v; return true; } }) }) };
    freshPane();
    drawClouds(ctx(images), [78], 5, day, k);
    globalThis.document = { createElement: create };
    return { stops, drawn: images.some(l => l[0] === 'drawImage') };
  };
  setTheme('tier2');
  settings.backdrop = 'vista';
  for (const [day, a] of [[true, 0.4], [false, 0.55]]) {
    const haze = (day ? T.ink.vistaDay : T.ink.vistaNight).haze;
    assert.notEqual(haze, T.ink.windowDay.u, 'the fixture tells the haze from the glass');
    assert.deepEqual(stopsOf(day, 1), { stops: [hexA(haze, 0), hexA(haze, a), hexA(haze, 0)], drawn: true }, `vista, ${day ? 'day' : 'night'}: the haze`);
    assert.deepEqual(stopsOf(day, 0), { stops: [], drawn: false }, 'k = 0: nothing');
  }
  settings.backdrop = 'plates';
  const u = T.ink.windowDay.u;
  assert.deepEqual(stopsOf(true, 1), { stops: [hexA(u, 0), 'rgba(255,255,255,0.4)', hexA(u, 0)], drawn: true }, 'Plates, day: as before');
  assert.deepEqual(stopsOf(false, 1), { stops: [hexA(u, 0), hexA(u, 0.55), hexA(u, 0)], drawn: true }, 'Plates, night: as before');
  assert.deepEqual(stopsOf(true, 0), { stops: [], drawn: false }, 'Plates, k = 0: nothing');
  settings.backdrop = 'vista';
}
console.log('backwall ok');
