// The frame counter: the frames really drawn, at each of the app's rates, and nothing made of a pause.
import assert from 'node:assert/strict';
import { makeMeter } from './fpsmeter.js';

const run = (m, from, ms, fps, idle) => { const said = []; for (let i = 0; i * 1000 / fps <= ms; i++) { const s = m.tick(from + i * 1000 / fps, idle); if (s) said.push(s); } return said; };
for (const fps of [6, 12, 30, 60, 144]) assert.equal(run(makeMeter(), 5000, 3000, fps, false).at(-1), `${fps} fps`, `${fps} drawn`);
assert.equal(run(makeMeter(), 0, 2000, 12, true).at(-1), '12 fps · idle');
const said = run(makeMeter(), 0, 5000, 60, false);
assert.ok(said.length >= 9 && said.length <= 11, `twice a second, not each frame: ${said.length}`);
const m = makeMeter(); run(m, 0, 2000, 30, false);
assert.equal(run(m, 60000, 1500, 30, false).every(s => s === '30 fps'), true, 'after a minute hidden: the rate, not the gap');
run(m, 62000, 2000, 30, false); assert.equal(run(m, 64000, 1500, 12, true).at(-1), '12 fps · idle', 'it follows a change of rate');
console.log('fpsmeter: ok');
