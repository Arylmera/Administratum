// The panel's buttons' state (src/panelacts.mjs, actions spec D29, D33): the Vigil's confirm and its expiry, one act at a
// time, busy until a newer summary or a time limit, a failed act's line and its end. Fake clock and timers; plain node.
import assert from 'node:assert/strict';
import { BUSY_MS, CONFIRM_MS, createActs, ERROR_MS, WORDS } from './src/panelacts.mjs';

function world(answer = { ok: true }) {
  const w = { clock: 1_000, sent: [], redraws: 0, polls: 0, timers: new Map(), next: 1 };
  w.acts = createActs({
    request: async (body) => { w.sent.push(body); return typeof answer === 'function' ? answer(body) : answer; },
    now: () => w.clock,
    setTimeout: (fn, ms) => { const id = w.next++; w.timers.set(id, { fn, at: w.clock + ms }); return id; },
    clearTimeout: (id) => { w.timers.delete(id); },
    redraw: () => { w.redraws += 1; },
    poll: () => { w.polls += 1; },
  });
  /** Moves the clock and fires every timer due. */
  w.pass = (ms) => {
    w.clock += ms;
    for (const [id, t] of [...w.timers]) if (t.at <= w.clock) { w.timers.delete(id); t.fn(); }
  };
  return w;
}
const arm = { key: 'vigil', label: 'Arm…', act: null, busy: false, confirm: true };
const confirm = { key: 'vigil', label: 'Confirm', act: { act: 'vigil', arm: true }, busy: false, confirming: true };
const silence = { key: 'silence', label: 'Silence 1 h', act: { act: 'silence', on: true }, busy: false };
const lamp = { key: 'ci:A', label: 'Checks', act: { act: 'ci', dept: 'A' }, busy: false };
const summaryAt = (at) => ({ state: 'ok', summary: { at } });

// The Vigil: the first click only asks, sends nothing, and the question ends by itself (D29).
{
  const w = world();
  await w.acts.click(arm);
  assert.deepEqual([w.acts.state().confirm, w.sent.length, w.redraws], ['vigil', 0, 1]);
  w.pass(CONFIRM_MS - 1);
  assert.equal(w.acts.state().confirm, 'vigil', 'still asking just before the end');
  w.pass(1);
  assert.deepEqual([w.acts.state().confirm, w.redraws], [null, 2], 'the question ends, and that redraws');
  // The second click within the time acts and ends the question.
  await w.acts.click(arm);
  await w.acts.click(confirm);
  assert.deepEqual(w.sent, [{ act: 'vigil', arm: true }]);
  assert.equal(w.acts.state().confirm, null);
}

// Busy until a summary newer than the click (D33), one act at a time, then the poll asks at once.
{
  const w = world();
  const click = w.acts.click(silence);
  assert.equal(w.acts.state().busy, 'silence', 'busy as soon as it is clicked');
  await w.acts.click(lamp);
  assert.equal(w.sent.length, 1, 'a second act waits for the first');
  await click;
  assert.equal(w.polls, 1, 'a summary is asked at once');
  w.acts.seen(summaryAt(w.clock - 1));
  assert.equal(w.acts.state().busy, 'silence', 'an older summary is not the answer');
  w.acts.seen({ state: 'offline' });
  assert.equal(w.acts.state().busy, 'silence');
  w.acts.seen(summaryAt(w.clock + 1));
  assert.equal(w.acts.state().busy, null, 'a newer summary ends it');
  assert.equal(w.timers.size, 0, 'and its timer');
  // No newer summary: the busy state ends by itself.
  await w.acts.click(lamp);
  w.pass(BUSY_MS);
  assert.equal(w.acts.state().busy, null);
}

// The race (D33): a summary from a tick that began after the click but before the act landed shows the old state, so
// it does not end the busy state; one begun after the answer does.
{
  let land;
  const w = world(() => new Promise((r) => { land = r; }));
  const click = w.acts.click(silence);
  const clicked = w.clock;
  w.clock += 300; // the act takes 300 ms
  land({ ok: true });
  await click;
  w.acts.seen(summaryAt(clicked + 100));
  assert.equal(w.acts.state().busy, 'silence', 'a tick between the click and the answer is not the answer');
  w.acts.seen(summaryAt(w.clock + 1));
  assert.equal(w.acts.state().busy, null);
}

// A failed act: busy ends, a line under its section says why, the poll still asks; the line ends by time or a click.
{
  for (const [answer, text] of [
    [{ ok: false, error: 'off' }, WORDS.off],
    [{ ok: false, error: 'gone' }, WORDS.gone],
    [{ ok: false, error: 'failed', reason: 'could not open the checks page' }, `${WORDS.failed} could not open the checks page`],
    [{ ok: false, error: 'failed', reason: null }, WORDS.failed],
    [{ ok: false, error: 'constructor' }, WORDS.offline],
    [null, WORDS.offline],
  ]) {
    const w = world(answer);
    await w.acts.click(lamp);
    assert.deepEqual(w.acts.state(), { confirm: null, busy: null, error: { where: 'forge', text } }, JSON.stringify(answer));
    assert.equal(w.polls, 1);
  }
  const w = world(() => { throw new Error('gone'); });
  await w.acts.click(silence);
  assert.deepEqual(w.acts.state().error, { where: 'status', text: WORDS.offline }, 'a thrown request is an unanswered one');
  w.pass(ERROR_MS);
  assert.equal(w.acts.state().error, null, 'the line ends by itself');
  await w.acts.click(silence);
  await w.acts.click(arm);
  assert.equal(w.acts.state().error, null, 'the next click clears it');
  // A button with no act and no question does nothing.
  const quiet = world();
  await quiet.acts.click({ key: 'x', act: null });
  await quiet.acts.click(null);
  assert.deepEqual([quiet.sent.length, quiet.redraws], [0, 0]);
}

console.log('orca-plugin panelacts: ok');
