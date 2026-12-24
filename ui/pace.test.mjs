// The hall's loop: the rate asked for, few wake-ups at rest, awake at once on a hand. node ui/pace.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeLoop, makePace } from './pace.js';

// a screen at hz and a clock of its own; fps(now) -> { fps, still }: what app.js would say
function run(hz, secs, fps, { hand, breaks } = {}) {
  let now = 0, id = 0, looks = 0, last = 0; const frames = [], timers = new Map(), drawn = [], pace = makePace(), beat = 1000 / hz;
  const loop = makeLoop({
    raf: f => frames.push(f), later: (f, ms) => { timers.set(++id, { f, at: now + ms }); return id; }, drop: i => timers.delete(i),
    tick(t) {
      looks++; if (breaks === looks) throw Error('a frame that fails');
      const want = fps(t), step = 1 / want.fps; pace.add(t - last); last = t;
      if (pace.due(step)) drawn.push(t);
      return want.still ? pace.rest(step) : 0;
    },
  });
  loop.start();
  for (let k = 1; k * beat < secs * 1000; k++) {
    const vsync = k * beat;
    if (hand && now < hand && vsync >= hand) { now = hand; loop.nudge(); loop.nudge(); }
    for (const [i, t] of [...timers].sort((a, b) => a[1].at - b[1].at)) if (t.at <= vsync) { timers.delete(i); now = Math.max(now, t.at); t.f(); }
    now = vsync; const due = frames.splice(0); assert.ok(due.length <= 1, 'one loop, never two');
    for (const f of due) try { f(vsync); } catch (e) { if (!breaks) throw e; }
  }
  return { rate: drawn.length / secs, looks: looks / secs, drawn };
}

for (const hz of [60, 90, 120, 144]) for (const fps of [6, 8, 12, 30]) {
  const still = run(hz, 20, () => ({ fps, still: true })), awake = run(hz, 20, () => ({ fps, still: false }));
  assert.ok(Math.abs(still.rate - fps) <= fps * 0.06, `${hz} Hz, ${fps} fps at rest: drawn ${still.rate}`);
  assert.ok(Math.abs(awake.rate - fps) <= fps * 0.06, `${hz} Hz, ${fps} fps awake: drawn ${awake.rate}`);
  assert.ok(Math.abs(awake.looks - hz) <= 1, 'awake: every frame of the screen');
  assert.ok(still.looks <= fps * (2 + hz / 60), `${hz} Hz, ${fps} fps at rest: ${still.looks} wake-ups a second`);
}
// a hand on the hall while it sleeps: the next frame of the screen, not the end of the nap
const at = 5010, woke = run(60, 10, t => (t >= at ? { fps: 60, still: false } : { fps: 6, still: true }), { hand: at });
const first = woke.drawn.find(t => t >= at); assert.ok(first - at <= 34, `drawn ${first - at} ms after the hand`);
// a frame that throws does not end the loop
assert.ok(run(60, 4, () => ({ fps: 12, still: true }), { breaks: 5 }).rate > 11);
// null: paused, nothing scheduled
{ let n = 0; const loop = makeLoop({ raf: () => n++, later: () => assert.fail('no nap'), drop() {}, tick: () => null }); let f; const l = makeLoop({ raf: g => { n++; f = g; }, later: () => assert.fail('no nap'), drop() {}, tick: () => null }); l.start(); f(0); l.nudge(); assert.equal(n, 1); loop.start(); }

// app.js: its loop is this one, and a hand wakes it
const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
assert.ok(app.includes('makeLoop({') && !app.includes('requestAnimationFrame(frame)'), 'one loop');
for (const e of ['pointerdown', 'pointermove', 'pointerup', 'click', 'wheel', 'keydown', 'resize']) assert.match(app, new RegExp(`for \\(const e of \\[[^\\]]*'${e}'[^\\]]*\\]\\) addEventListener\\(e, [^;]*loop\\.nudge`), e);
console.log('pace: ok');
