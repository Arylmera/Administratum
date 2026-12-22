// Which models the HD view holds (hd/sets.js): picked, left, picked again before they landed, refused; none kept, none lost.
import assert from 'node:assert/strict';
import './themes.js';
import { THEMES } from './theme.js';
import { addHD, hasHD } from './hd/worlds.js';
import { makeSets } from './hd/sets.js';

const tick = () => new Promise(ok => setTimeout(ok));
for (const id of ['one', 'two', 'three']) { THEMES[id] = { id }; addHD(id, () => {}, { format: 1 }); }
THEMES.dyed = { id: 'dyed', artOf: 'one', bands: ['d'] }; THEMES.twice = { id: 'twice', artOf: 'dyed', bands: ['t'] }; addHD('dyed', () => {}, { format: 1 }); addHD('twice', () => {}, { format: 1 });
THEMES.thrice = { id: 'thrice', artOf: 'twice', bands: ['h'] }; THEMES.gilt = { id: 'gilt', artOf: 'forge', bands: ['g'] }; for (const id of ['four', 'five']) { THEMES[id] = { id }; addHD(id, () => {}, { format: 1 }); }
function stage() {
  const s = { asked: [], in: new Set(), made: [], ready: 0, failed: [] };
  s.sets = makeSets({ known: new Set(), read: w => new Promise((ok, no) => s.asked.push({ w, ok, no })), make: (set, bands) => { s.made.push(bands); return set; },
    bring: (m, w) => { assert.ok(!s.in.has(w), `${w} brought twice`); s.in.add(w); }, leave: w => { assert.ok(s.in.delete(w), `${w} was not in`); }, ready: () => s.ready++, failed: (id, e) => s.failed.push([id, e.message]) });
  s.land = async (w, set) => { s.asked.splice(s.asked.findIndex(a => a.w === w), 1)[0].ok(set); await tick(); }; return s;
}
const people = { scribe: 1, LEAF: 1 };

{ // the five older worlds have nothing to read: drawn in the same frame, no 3D between
  const s = stage(); assert.ok(s.sets.want('tier2')); assert.ok(s.sets.want('forge')); assert.equal(s.sets.own.get('COGITATOR'), 'COGITATOR forge'); assert.deepEqual([s.asked.length, s.ready], [0, 2]);
}
{ // read once, drawn when it lands, the one before freed only then
  const s = stage(); assert.ok(!s.sets.want('one')); assert.ok(!s.sets.want('one')); assert.equal(s.asked.length, 1); await s.land('one', people);
  assert.ok(s.sets.want('one')); assert.deepEqual([[...s.in], s.sets.own.get('scribe'), s.sets.own.get('LEAF mirrored')], [['one'], 'scribe one', 'LEAF mirrored one']);
  assert.ok(!s.sets.want('two')); assert.deepEqual([...s.in], ['one']); await s.land('two', people); assert.deepEqual([...s.in], ['two']);
  assert.ok(s.sets.want('tier2')); assert.deepEqual([...s.in], [], 'left: freed');
}
{ // back before the other landed: the late one changes nothing
  const s = stage(); s.sets.want('one'); await s.land('one', people); s.sets.want('two'); assert.ok(s.sets.want('one')); await s.land('two', people);
  assert.deepEqual([[...s.in], s.sets.want('one'), s.ready], [['one'], true, 1]);
  s.sets.want('two'); s.sets.want('three'); await s.land('two', people); assert.ok(!s.in.has('two'), 'passed over'); await s.land('three', people); assert.deepEqual([...s.in], ['three']);
}
{ // a style: its base's models in its colours, each style between moving them in turn; all of them freed, those it covers too
  const s = stage(); s.sets.want('thrice'); await s.land('twice', {}); await s.land('dyed', people); await s.land('one', people);
  assert.deepEqual(s.made, [[['d'], ['t'], ['h']], [['t'], ['h']], [['h']]]); assert.equal(s.sets.own.get('scribe'), 'scribe dyed'); assert.deepEqual([...s.in].sort(), ['dyed', 'one', 'twice']); s.made.length = 0;
  s.sets.want('dyed'); await s.land('dyed', people); await s.land('one', people); assert.deepEqual(s.made, [[['d']], []], 'itself once'); s.sets.want('xenos'); assert.equal(s.in.size, 0);
}
{ // the view gone: a late set is dropped, a late failure not told
  const s = stage(); s.sets.want('one'); s.sets.end(); await s.land('one', people); assert.deepEqual([s.in.size, s.ready], [0, 0]);
  const t = stage(); t.sets.want('four'); t.sets.end(); t.asked[0].no(new Error('late')); await tick(); assert.deepEqual([t.failed, hasHD('four')], [[], true], 'the next view asks again');
}
{ // picked, left, picked again before it landed: read once, told once
  const s = stage(); s.sets.want('five'); s.sets.want('two'); s.sets.want('five'); assert.deepEqual(s.asked.map(a => a.w), ['five', 'two']); s.asked[0].no(new Error('torn')); await tick(); assert.deepEqual(s.failed, [['five', 'torn']]);
}
{ // a style that cannot be drawn: it alone, for good, in the next view too
  const s = stage(); assert.ok(s.sets.want('gilt')); s.sets.refuse('gilt', new Error('a draw')); assert.deepEqual([hasHD('gilt'), hasHD('forge'), s.failed.length], [false, true, 1]);
}
{ // one that fails is told once, never asked again; its styles have no HD either
  const s = stage(); s.sets.want('one'); s.asked[0].no(new Error('torn')); await tick(); assert.deepEqual(s.failed, [['one', 'torn']]); assert.ok(!s.sets.want('one')); assert.equal(s.asked.length, 1);
  assert.ok(!hasHD('one') && !hasHD('dyed') && !hasHD('twice'), "never another world's people under its sky");
  s.sets.want('three'); await s.land('three', people); s.sets.refuse('three', new Error('a draw')); assert.ok(!s.sets.want('three') && !hasHD('three')); assert.ok(s.sets.want('night')); assert.equal(s.in.size, 0);
}
console.log('hdsets: ok');
