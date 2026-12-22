// The HD view (ui/hd/): its door and settings, its art's files, and that every piece the hall stands has its model.
// The picture itself is looked at (tools/shot.mjs), its cost measured (tools/gpu_frame.js).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';

const at = f => new URL(f, import.meta.url), read = f => readFileSync(at(f));
globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }) };

// the door
const { view, viewName, setView, hallView } = await import('./view.js');
const { hasHD, hdFpsOf, hdQualityOf } = await import('./hd/view.js');
setView('hd');
assert.deepEqual([view.hd, view.three, view.mode, viewName()], [true, true, '39', 'hd'], 'HD is the 3D view, drawn finer');
setView('3d'); assert.deepEqual([view.hd, view.three, viewName()], [false, true, '3d']);
setView('hd'); setView('flat'); assert.deepEqual([view.hd, view.three, viewName()], [false, false, 'flat'], 'left: neither stays on');
assert.equal(hallView('hd'), 'hd', 'the strip comes back to it');
assert.deepEqual([30, '60', 45, null, 'x'].map(hdFpsOf), [30, 60, 30, 30, 30]);
assert.deepEqual(['low', 'high', 'ultra', undefined].map(hdQualityOf), ['low', 'high', 'medium', 'medium']);
assert.ok(hasHD('tier2') && !hasHD('vault'), 'a world without HD art is drawn in 3D');

// the files: what ships, and what the app's content policy lets run
const size = d => readdirSync(at(d), { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(`${d}${e.name}/`) : statSync(at(d + e.name)).size), 0);
assert.ok(size('./hd/') <= 10e6, `HD weighs ${size('./hd/')} bytes: 10 MB at most`);
const lib = read('./hd/three.js').toString();
assert.ok(!/WebAssembly|\beval\(|new Function/.test(lib), 'no wasm, no eval: the content policy refuses them');
assert.match(lib.slice(0, 400), /MIT/, 'its licence named'); assert.match(read('./hd/LICENSE-three.txt').toString(), /MIT License[\s\S]*three\.js authors/i);

// the models: built from the sources beside them, whole, every number in range
const head = JSON.parse(read('./hd/art/models.json')), bin = read('./hd/art/models.bin'), { models, stride } = head;
const src = createHash('sha256'); for (const f of ['build.py', 'figures.py', 'furniture.py', 'kit.py']) src.update(Buffer.from(read(`../tools/hd_art/${f}`).toString('latin1').replaceAll('\r', ''), 'latin1'));
assert.equal(head.sources, src.digest('hex'), 'the models are older than tools/hd_art: run its build.py');
for (const [name, m] of Object.entries(models)) for (const [i, l] of m.lods.entries()) {
  const what = `${name}, detail ${i}`; assert.ok(l.v + l.nv * stride <= bin.length && l.i + l.ni * l.w <= bin.length && l.ni % 3 === 0 && l.ni > 0, `${what}: inside the file`);
  let top = 0; for (let k = 0; k < l.ni; k++) top = Math.max(top, l.w === 2 ? bin.readUInt16LE(l.i + 2 * k) : bin.readUInt32LE(l.i + 4 * k)); assert.ok(top < l.nv, `${what}: its corners exist`);
  for (let k = 0; k < l.nv; k++) { const a = l.v + k * stride + 8; assert.ok(Math.hypot(bin.readInt8(a), bin.readInt8(a + 1), bin.readInt8(a + 2)) > 60, `${what}: corner ${k} has no normal (it would shine white)`); }
  assert.ok(i === 0 || l.ni < m.lods[0].ni, `${what}: lighter than the one before`);
}

// every piece the hall stands has its model, in both plans, small and grown
const { setTheme } = await import('./theme.js'); await import('./themes.js');
const { loadAllArt } = await import('./sprites.js'); await loadAllArt(); setTheme('tier2');
const { setHallPlan } = await import('./hallplan.js'), { hallOf } = await import('./layout.js'), { buildRoom } = await import('./hd/room.js');
for (const plan of ['open', 'rooms']) for (const rows of [1, 2, 5]) {
  setHallPlan(plan); const room = buildRoom(hallOf(rows)), names = new Set(room.put.map(p => p.name));
  for (const n of ['SHELF', 'GATE', 'LORD_DESK', ...(plan === 'open' ? ['COGITATOR'] : [])]) assert.ok(names.has(n), `${plan} ${rows}: ${n} stands`);
  for (const p of room.put) { assert.ok(models[p.name], `${plan} ${rows}: ${p.name} has no HD model`); assert.ok([p.u, p.v].every(Number.isFinite) && p.u >= -20 && p.u <= room.U + 20 && p.v >= -20 && p.v <= room.V + 20, `${plan} ${rows}: ${p.name} is in the hall`); }
}
for (const n of ['desk', 'lectern', 'console', 'roomcog', 'scribe', 'scribe_sit', 'adept', 'watch', 'MAGOS', 'MAILBOX', 'SHELF_ARCHIVE', 'TOWER_0', 'TOWER_1', 'TOWER_2']) assert.ok(models[n], `${n} has its model`);
console.log('hdview: ok');
