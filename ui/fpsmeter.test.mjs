// The frame counter: the frames really drawn, at each of the app's rates, and nothing made of a pause.
import assert from 'node:assert/strict';
import { makeAsk, makeLoad, makeMeter } from './fpsmeter.js';

const run = (m, from, ms, fps, idle) => { const said = []; for (let i = 0; i * 1000 / fps <= ms; i++) { const s = m.tick(from + i * 1000 / fps, idle); if (s) said.push(s); } return said; };
for (const fps of [6, 12, 30, 60, 144]) assert.equal(run(makeMeter(), 5000, 3000, fps, false).at(-1), `${fps} fps`, `${fps} drawn`);
assert.equal(run(makeMeter(), 0, 2000, 12, true).at(-1), '12 fps · idle');
const said = run(makeMeter(), 0, 5000, 60, false);
assert.ok(said.length >= 9 && said.length <= 11, `twice a second, not each frame: ${said.length}`);
const m = makeMeter(); run(m, 0, 2000, 30, false);
assert.equal(run(m, 60000, 1500, 30, false).every(s => s === '30 fps'), true, 'after a minute hidden: the rate, not the gap');
run(m, 62000, 2000, 30, false); assert.equal(run(m, 64000, 1500, 12, true).at(-1), '12 fps · idle', 'it follows a change of rate');
const load = makeLoad();
assert.equal(load.text(), '', 'a machine that does not tell: nothing shown');
load.add(40); load.add(51); assert.equal(load.text(), ' · GPU 46 %');
for (let i = 0; i < 5; i++) load.add(90);
assert.equal(load.text(), ' · GPU 90 %', 'the old readings are gone');
load.reset(); assert.equal(load.text(), '');
// asking the card: one reading missed is nothing, three in a row and the machine has none to tell
const say = (ask, ...ps) => ps.map(p => ask.heard(p));
assert.deepEqual(say(makeAsk(), 40, null, null, 50, null, null, 0), [true, false, false, true, false, false, true].map(told => ({ told, over: false })), 'asked again after each one missed; 0 % is a reading');
const mute = makeAsk();
assert.deepEqual(say(mute, null, undefined, null).map(r => r.over), [false, false, true], 'it stops there: never a question a second to a machine that has no answer');
mute.reset(); assert.equal(mute.heard(null).over, false, 'a counter shown again: asked again');
console.log('fpsmeter: ok');
