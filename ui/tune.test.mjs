// "Find the best settings": the search on a made-up machine, no clock and no page. node ui/tune.test.mjs
import assert from 'node:assert/strict';
import { ladder, makeTuner, TARGET } from './hd/tune.js';
import { verdict } from './tunepanel.js';

// a machine: cost(look) -> { gpu, fps }; the card's figure lags as amdgpu's does (a mean of the last seconds)
function search(fps, cost, { rest = 7 } = {}) {
  const tuner = makeTuner(fps);
  let now = 1000, gpu = 95, asked = 0;
  while (!tuner.done) {
    const c = tuner.trial.blank ? { gpu: rest, fps: 30 } : cost(tuner.trial), ms = 1000 / Math.min(tuner.trial.fps, c.fps);
    now += ms; gpu += (c.gpu - gpu) * Math.min(1, ms / 900);
    if (now - asked > 400) { asked = now; tuner.read(gpu); }
    tuner.tick(now);
    assert.ok(now < 120000, 'it ends');
  }
  return { tuner, s: (now - 1000) / 1000 };
}
const COST = { 'high full': 99, 'high light': 88, 'medium full': 78, 'medium light': 50, 'low light': 35 };
const amd = l => ({ gpu: COST[`${l.quality} ${l.smooth}`], fps: 60 });

const { tuner, s } = search(30, amd);
assert.deepEqual(tuner.best, { quality: 'medium', smooth: 'light', fps: 30 }, 'the finest look under the target');
assert.ok(tuner.carried && tuner.results.length === 4 && tuner.trial === null, 'it stops there');
assert.ok(Math.abs(tuner.results[3].gpu - 50) <= 3 && Math.abs(tuner.results[3].fps - 30) <= 1, `measured once settled: ${JSON.stringify(tuner.results[3])}`);
assert.ok(tuner.others < 12, `the rest of the machine: ${tuner.others}`);
assert.ok(s < 60, `under a minute: ${s}`);
assert.equal(tuner.progress(0), 1);

assert.equal(search(30, () => ({ gpu: 20, fps: 144 })).tuner.best.quality, 'high', 'a strong card: the finest, at once');
const weak = search(30, () => ({ gpu: 99, fps: 12 }));
assert.deepEqual([weak.tuner.best.quality, weak.tuner.carried], ['low', false], 'too much for it: the lightest, and it says so');
assert.ok(weak.s < 60, `all five under a minute: ${weak.s}`);
assert.match(verdict(weak.tuner, {}), /Heavy even at the lightest/);
// never judged on the frame rate alone: a step waits for the card's figure
const slow = makeTuner(30); let n30 = 0;
const run = (s, gpu) => { for (const to = n30 + s * 1000; n30 < to; n30 += 1000 / 30) { if (gpu != null) slow.read(gpu); slow.tick(n30); } };
run(20); assert.equal(slow.at, -1, 'at rest, no figure: still there');
run(1, 5); assert.equal(slow.at, 0); run(20); assert.deepEqual([slow.at, slow.done], [0, false], 'a look at the full rate, no figure: not taken');
run(1, 40); assert.ok(slow.done && slow.results[0].gpu === 40 && Math.abs(slow.results[0].fps - 30) <= 1, JSON.stringify(slow.results));
// asked for 60: 60 first, then 30
assert.deepEqual(ladder(60).at(-1), { quality: 'low', smooth: 'light', fps: 30 });
assert.equal(search(60, l => ({ gpu: l.fps === 60 ? 90 : 55, fps: 60 })).tuner.best.fps, 30);
// what it says
assert.match(verdict(tuner, { quality: 'medium', smooth: 'light', fps: 30 }), /already the right ones/);
assert.match(verdict(tuner, { quality: 'high', smooth: 'full', fps: 30 }), /^Medium · Light at 30 fps suits/);
assert.match(verdict(search(30, amd, { rest: 60 }).tuner, {}), /other apps already take \d+ %/);
// hidden in the middle of a step: that step starts again, its figures dropped
const t = makeTuner(30); for (let n = 0; n < 5000; n += 33) t.tick(n);
t.tick(90000); assert.equal(t.at, -1, 'the gap is no measure'); for (let n = 90000; n < 95600; n += 33) { t.read(7); t.tick(n); } assert.equal(t.at, 0);
assert.ok(TARGET > 0);
console.log('tune: ok');
