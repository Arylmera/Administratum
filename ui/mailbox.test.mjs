import assert from 'node:assert/strict';
import { install, replies, invoked, flush, emit, events } from './testdom.mjs';

install();
const { columns, headerText, shelfFrame, statusLine, mailboxState, onMailbox, onHeaderClick, rerender, start, restart } = await import('./mailbox.js');
const { t } = await import('./theme.js');

const conv = (number, turn, lastAt, extra = {}) => ({ number, title: `T${number}`, turn, flag: null, other: null, lastBy: 'x', lastAt, url: `https://github.com/o/r/issues/${number}`, ...extra });
const snap = (conversations = [], archive = [], status = 'gh ready') => ({ repo: 'o/r', me: 'to:guillaume', at: '2026-11-29T10:00:00Z', status, conversations, archive });

// columns: split by turn, newest last word first
{
  const s = snap([conv(1, 'yours', '2026-11-01T00:00:00Z'), conv(2, 'theirs', '2026-11-02T00:00:00Z', { other: 'Christian' }), conv(3, 'yours', '2026-11-05T00:00:00Z'),
    conv(4, 'settled', '2026-10-30T00:00:00Z'), conv(5, 'theirs', '2026-11-09T00:00:00Z', { other: 'Christian' })]);
  const c = columns(s);
  assert.deepEqual(c.yours.map(x => x.number), [3, 1]);
  assert.deepEqual(c.theirs.map(x => x.number), [5, 2]);
  assert.deepEqual(c.settled.map(x => x.number), [4]);
  assert.deepEqual(s.conversations.map(x => x.number), [1, 2, 3, 4, 5], 'the snapshot is not reordered');
  assert.equal(headerText(s, t), '✉ 2 to you · 2 to Christian');
  assert.equal(headerText(snap([conv(1, 'yours', 'a'), conv(2, 'theirs', 'b', { other: 'Christian' }), conv(3, 'theirs', 'c', { other: 'Christian' }), conv(4, 'theirs', 'd', { other: 'Christian' }), conv(5, 'theirs', 'e', { other: 'Christian' })]), t), '✉ 1 to you · 4 to Christian');
  assert.equal(headerText(snap([conv(1, 'yours', 'a')]), t), '✉ 1 to you · 0 to them', 'no theirs conversation: to them');
  assert.equal(headerText(snap([conv(2, 'theirs', 'b')]), t), '✉ 0 to you · 1 to them', 'a theirs without a name: to them');
  assert.deepEqual(columns(snap()), { yours: [], theirs: [], settled: [] });
  assert.deepEqual(columns(null), { yours: [], theirs: [], settled: [] });
  assert.equal(shelfFrame(columns(snap()).yours.length), 'SHELF_ARCHIVE.0');
}
// shelfFrame bands: 0, 1-4, 5-14, 15+
assert.deepEqual([0, 1, 4, 5, 14, 15, 99].map(shelfFrame), ['SHELF_ARCHIVE.0', 'SHELF_ARCHIVE.1', 'SHELF_ARCHIVE.1', 'SHELF_ARCHIVE.2', 'SHELF_ARCHIVE.2', 'SHELF_ARCHIVE.3', 'SHELF_ARCHIVE.3']);
// statusLine: the backend's statuses read as theme words, an unknown one as itself
assert.equal(statusLine(snap([], [], 'gh not logged in'), t), t('mailbox.status.notLoggedIn'));
assert.equal(statusLine(snap([], [], 'no access to o/r'), t), t('mailbox.status.noAccess', { repo: 'o/r' }));
assert.equal(statusLine(snap([], [], 'weird'), t), 'weird');
assert.equal(statusLine(null, t), '');

// the live state: the counter button, the event, the one read at start
const btn = document.getElementById('mailbox-count');
assert.ok(btn, 'the header counter is in index.html');
assert.equal(btn.tagName, 'BUTTON');
assert.equal(btn.hidden, true, 'hidden until a snapshot comes');
assert.ok(document.getElementById('count').parent === btn.parent, 'beside the petition counter');

const seen = [];
onMailbox(s => seen.push(s));
let clicks = 0;
onHeaderClick(() => { clicks++; });
const s1 = snap([conv(1, 'yours', '2026-11-01T00:00:00Z'), conv(2, 'theirs', '2026-11-02T00:00:00Z', { other: 'Christian <b>' })], [{ year: '2026', number: 3, path: 'archive/2026/3.md', title: 'x' }]);
replies.mailbox_snapshot = s1;
start();
await flush();
assert.equal(invoked('mailbox_snapshot').length, 1, 'one read at start');
assert.equal(mailboxState(), s1);
assert.equal(btn.hidden, false);
assert.equal(btn.textContent, '✉ 1 to you · 1 to Christian <b>', 'inserted as text, never as HTML');
assert.equal(btn.children?.length ?? btn.childNodes.filter(n => n.nodeType === 1).length, 0);
btn.click();
assert.equal(clicks, 1, 'the click reaches the hook');

// an event is newer than the read; the whole snapshot replaces the old
const s2 = snap([conv(7, 'theirs', '2026-11-10T00:00:00Z', { other: 'Christian' })]);
emit('mailbox', s2);
assert.equal(mailboxState(), s2);
assert.equal(btn.textContent, '✉ 0 to you · 1 to Christian');
assert.equal(seen.at(-1), s2, 'subscribers hear it');
// null clears and hides
emit('mailbox', null);
assert.equal(mailboxState(), null);
assert.equal(btn.hidden, true);
assert.equal(seen.at(-1), null);
// the wording is the theme's: after a switch to a theme that rewords the key, rerender (app.js: onTheme) changes the counter
emit('mailbox', s2);
assert.equal(btn.hidden, false);
const { defineTheme, setTheme } = await import('./theme.js');
assert.equal(btn.textContent, '✉ 0 to you · 1 to Christian');
defineTheme({ id: 'mb-reword', world: 'w40k', name: 'Reword', text: { mailbox: { header: 'Post: {mine} / {theirs} ({other})' } } });
setTheme('mb-reword');
assert.equal(btn.textContent, '✉ 0 to you · 1 to Christian', 'the switch alone does not redraw: rerender does');
rerender();
assert.equal(btn.textContent, 'Post: 0 / 1 (Christian)');
setTheme('tier2');
rerender();
assert.equal(btn.textContent, '✉ 0 to you · 1 to Christian');

// the answer to the read does not overwrite a newer event
restart();
emit('mailbox', null);
replies.mailbox_snapshot = s1;
let late; replies.mailbox_snapshot = () => new Promise(r => { late = r; });
start();
await flush();
emit('mailbox', s2);
late(s1);
await flush();
assert.equal(mailboxState(), s2, 'the event, newer than the read, wins');

// the read answering null (feature off) leaves it hidden; a failed read too
restart();
replies.mailbox_snapshot = null;
start();
await flush();
assert.equal(mailboxState(), null);
assert.equal(btn.hidden, true);
restart();
replies.mailbox_snapshot = new Error('no backend');
start();
await flush();
assert.equal(btn.hidden, true);

// under REMOTE nothing listens and nothing is asked
restart();
const before = invoked('mailbox_snapshot').length, listening = (events.mailbox ?? []).length;
start(undefined, true);
await flush();
assert.equal(invoked('mailbox_snapshot').length, before, 'REMOTE: no read');
assert.equal((events.mailbox ?? []).length, listening, 'REMOTE: no listener');
assert.equal(btn.hidden, true);

// the wording keys exist
for (const k of ['header', 'title', 'board', 'archive', 'yours', 'theirs', 'settled', 'empty', 'back', 'openGithub', 'filter', 'close', 'them', 'toast.one', 'toast.many', 'status.ready', 'status.notFound', 'status.notLoggedIn', 'status.noAccess', 'status.notSet', 'status.rateLimit', 'status.failed']) assert.notEqual(t(`mailbox.${k}`), `mailbox.${k}`, `mailbox.${k} is a wording key`);
console.log('mailbox ok');
