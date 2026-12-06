import assert from 'node:assert/strict';
import { inWindow, minutesOf, hhmmOf, quietAt, quietState } from './quiet.js';

assert.equal(inWindow(600, 540, 1020), true);
assert.equal(inWindow(1020, 540, 1020), false);
assert.equal(inWindow(540, 540, 1020), true);
assert.equal(inWindow(0, 1320, 480), true);
assert.equal(inWindow(479, 1320, 480), true);
assert.equal(inWindow(480, 1320, 480), false);
assert.equal(inWindow(600, 600, 600), false);
assert.equal(minutesOf('22:00'), 1320);
assert.equal(minutesOf('8:05'), 485);
assert.equal(minutesOf('24:00'), null);
assert.equal(minutesOf(''), null);
assert.equal(hhmmOf(485), '08:05');
const at = (h, m) => new Date(2026, 9, 6, h, m);
assert.equal(quietAt({ on: true, from: 1320, to: 480 }, at(23, 30)), true);
assert.equal(quietAt({ on: false, from: 1320, to: 480 }, at(23, 30)), false);
assert.equal(quietAt({ on: true, from: 1320, to: 480 }, at(12, 0)), false);
// A silence from the Orca panel counts as quiet until its end; the window's own title wins while both hold.
const q = { on: true, from: 1320, to: 480 }, off = { ...q, on: false };
assert.deepEqual(quietState(off, at(12, 0), at(12, 30).getTime()), { on: true, title: 'Silenced until 12:30' });
assert.deepEqual(quietState(off, at(12, 30), at(12, 30).getTime()), { on: false, title: '' }, 'over at its end');
assert.deepEqual(quietState(off, at(12, 0), null), { on: false, title: '' });
assert.deepEqual(quietState(q, at(23, 0), at(23, 30).getTime()), { on: true, title: 'Quiet until 08:00' });
assert.deepEqual(quietState(q, at(12, 0), null), { on: false, title: '' });
console.log('quiet ok');
