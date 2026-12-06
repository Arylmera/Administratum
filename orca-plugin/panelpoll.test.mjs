// The panel's poll (src/panelpoll.mjs): one request at a time, a newer request wins, one failure keeps the panel,
// two show offline, stop ends it. Plain node, fake timers.
import assert from 'node:assert/strict';
import { createPoller, FAILURES, POLL_MS } from './src/panelpoll.mjs';

const settle = () => new Promise((r) => setImmediate(r));

function rig() {
  const w = { pending: [], shown: [], timers: [], cleared: 0 };
  w.poller = createPoller({
    request: () => new Promise((resolve, reject) => w.pending.push({ resolve, reject })),
    onAnswer: (a) => w.shown.push(a.state),
    setTimeout: (fn, ms) => { assert.equal(ms, POLL_MS); w.timers.push(fn); return w.timers.length; },
    clearTimeout: () => { w.cleared += 1; },
  });
  w.answer = async (a) => { w.pending.shift().resolve(a); await settle(); };
  w.fire = async () => { w.timers.shift()(); await settle(); };
  return w;
}

// One request in flight; the next only after the answer and its timer.
{
  const w = rig();
  w.poller.start();
  assert.equal(w.pending.length, 1);
  await w.answer({ state: 'ok' });
  assert.deepEqual(w.shown, ['ok']);
  assert.equal(w.timers.length, 1, 'the timer starts after the answer');
  assert.equal(w.pending.length, 0, 'no second request before it fires');
  await w.fire();
  assert.equal(w.pending.length, 1);
}

// A newer request wins: the older answer, arriving late, is dropped and starts no timer.
{
  const w = rig();
  w.poller.start();
  w.poller.now();
  assert.equal(w.pending.length, 2);
  w.pending[1].resolve({ state: 'ok' });
  await settle();
  w.pending[0].resolve({ state: 'offline' });
  await settle();
  assert.deepEqual(w.shown, ['ok'], 'the stale offline never shows');
  assert.equal(w.timers.length, 1, 'one timer, from the newer request');
}

// One failure keeps an ok panel; FAILURES in a row show offline; a request that throws counts as one.
{
  const w = rig();
  w.poller.start();
  await w.answer({ state: 'ok' });
  for (let i = 1; i < FAILURES; i++) {
    await w.fire();
    w.pending.shift().reject(new Error('ipc'));
    await settle();
  }
  assert.deepEqual(w.shown, ['ok'], 'kept through one failure');
  await w.fire();
  await w.answer({ state: 'offline' });
  assert.deepEqual(w.shown, ['ok', 'offline']);
  await w.fire();
  await w.answer({ state: 'ok' });
  assert.deepEqual(w.shown, ['ok', 'offline', 'ok']);
}

// Offline from the start shows at once (nothing to keep).
{
  const w = rig();
  w.poller.start();
  await w.answer({ state: 'offline' });
  assert.deepEqual(w.shown, ['offline']);
}

// stop: an answer in flight is dropped, no timer, and now() does nothing.
{
  const w = rig();
  w.poller.start();
  w.poller.stop();
  await w.answer({ state: 'ok' });
  w.poller.now();
  assert.deepEqual([w.shown.length, w.timers.length, w.pending.length], [0, 0, 0]);
}

// A throw while drawing (F80) is reported, keeps polling, and the next answer is drawn again.
{
  const w = rig(), errors = [];
  let boom = true;
  w.poller = createPoller({
    request: () => new Promise((resolve, reject) => w.pending.push({ resolve, reject })),
    onAnswer: (a) => { if (boom) { boom = false; throw new Error('render'); } w.shown.push(a.state); },
    onError: (e) => errors.push(e.message),
    setTimeout: (fn) => { w.timers.push(fn); return w.timers.length; },
    clearTimeout: () => {},
  });
  w.poller.start();
  await w.answer({ state: 'ok' });
  assert.deepEqual([errors, w.timers.length], [['render'], 1], 'reported, and the next poll is set');
  await w.fire();
  await w.answer({ state: 'ok' });
  assert.deepEqual(w.shown, ['ok']);
}

// An answer that failed to draw is not what the panel shows (F80): one failure after it is drawn at once.
{
  const w = rig();
  let boom = true;
  w.poller = createPoller({
    request: () => new Promise((resolve, reject) => w.pending.push({ resolve, reject })),
    onAnswer: (a) => { if (boom) { boom = false; throw new Error('render'); } w.shown.push(a.state); },
    onError: () => {},
    setTimeout: (fn) => { w.timers.push(fn); return w.timers.length; },
    clearTimeout: () => {},
  });
  w.poller.start();
  await w.answer({ state: 'ok' });
  await w.fire();
  await w.answer({ state: 'offline' });
  assert.deepEqual(w.shown, ['offline'], 'nothing was shown, so nothing is kept');
}

// stop() or now() from inside onAnswer (F83): no stray timer, one request at a time.
for (const call of ['stop', 'now']) {
  const w = rig();
  w.poller = createPoller({
    request: () => new Promise((resolve, reject) => w.pending.push({ resolve, reject })),
    onAnswer: () => { if (w.pending.length === 0 && !w.done) { w.done = true; w.poller[call](); } },
    setTimeout: (fn) => { w.timers.push(fn); return w.timers.length; },
    clearTimeout: () => {},
  });
  w.poller.start();
  await w.answer({ state: 'ok' });
  assert.equal(w.timers.length, 0, `${call}: no timer from the answer that called it`);
  assert.equal(w.pending.length, call === 'now' ? 1 : 0);
}

// An empty answer (F84) counts as a failure, never as a success that resets the count.
{
  const w = rig();
  w.poller.start();
  await w.answer({ state: 'ok' });
  await w.fire();
  await w.answer(undefined);
  await w.fire();
  await w.answer(null);
  assert.deepEqual(w.shown, ['ok', 'offline']);
}

// start() runs once (F87): again, or after stop(), it asks nothing.
{
  const w = rig();
  w.poller.start();
  w.poller.start();
  assert.equal(w.pending.length, 1);
  w.poller.stop();
  w.poller.start();
  assert.equal(w.pending.length, 1);
}

console.log('orca-plugin panelpoll: ok');
