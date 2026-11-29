import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { install, replies, invoked, tick, flush, emit } from './testdom.mjs';

const { windowListeners } = install(undefined, Date.UTC(2026, 10, 29, 12, 0));
// a stray window.open or location change would be a way around mailbox_open: both fail the run
globalThis.open = () => assert.fail('window.open');
globalThis.location = new Proxy({}, { set: () => assert.fail('location set'), get: () => assert.fail('location read') });

const conv = (number, turn, lastAt, extra = {}) => ({ number, title: `T${number}`, turn, flag: null, other: null, lastBy: 'Bob', lastAt, url: `https://github.com/o/r/issues/${number}`, ...extra });
const snap = (conversations, archive = [], status = 'gh ready') => ({ repo: 'o/r', me: 'to:me', at: '2026-11-29T10:00:00Z', status, conversations, archive });
const LONG = `<b>${'x'.repeat(300)}</b><img src=x onerror=alert(1)>`;
const S = snap([
  conv(1, 'yours', '2026-11-29T11:00:00Z', { title: 'Plan the release', lastBy: 'Alice', flag: 'label?' }),
  conv(2, 'yours', '2026-11-29T11:30:00Z', { title: LONG }),
  conv(3, 'theirs', '2026-11-28T12:00:00Z', { title: 'Waiting on them', other: 'Alice' }),
  conv(4, 'settled', '2026-11-20T12:00:00Z', { title: 'Done' }),
], [
  { year: '2025', number: 3, path: 'archive/2025/0003-old-one.md', title: 'Old one' },
  { year: '2026', number: 9, path: 'archive/2026/0009-nine.md', title: 'Nine' },
  { year: '2026', number: 12, path: 'archive/2026/0012-twelve.md', title: 'Twelve <i>' },
  { year: '2026', number: 10, path: 'archive/2026/0010-ten.md', title: null },
]);
const THREAD = {
  title: LONG, body: 'Hello **world** <script>alert(1)</script> [issue](https://github.com/o/r/issues/1) [evil](https://evil.example/x)',
  author: 'Bob', at: '2026-11-28T09:00:00Z',
  comments: [
    { author: 'Alice', at: '2026-11-29T10:00:00Z', body: 'second <img src=x onerror=alert(1)>' },
    { author: 'Bob', at: '2026-11-28T10:00:00Z', body: 'first' },
  ],
  viewer: 'alice', // the gh login, another case than the author's: the match folds case
};
Object.assign(replies, {
  mailbox_snapshot: S,
  mailbox_thread: ({ number }) => (number === 99 ? new Error('no such issue') : THREAD),
  mailbox_archive_file: ({ path }) => (path.endsWith('0012-twelve.md') ? '# Twelve\n\n## Bob, 2026-11-01\n\nhi `code` <script>x</script>' : new Error('gone')),
  mailbox_open: null,
});

const { start, onHeaderClick } = await import('./mailbox.js');
const { initMailboxPanel, openMailbox, closeMailbox } = await import('./mailboxpanel.js');
initMailboxPanel();
start();
await flush();

const root = document.getElementById('mailbox'), body = root.querySelector('.body'), tabs = root.querySelector('.tabs');
const counter = document.getElementById('mailbox-count');
const text = e => e.textContent;
// the markup of an element as the page holds it (testdom has no innerHTML getter)
const html = e => e.childNodes.map(n => (n.nodeType === 3 ? n.data.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : `<${n.localName}${[...n.attrs].map(([k, v]) => ` ${k}="${v}"`).join('')}>${html(n)}</${n.localName}>`)).join('');
const key = k => windowListeners.keydown.forEach(f => f({ key: k }));
assert.equal(root.hidden, true, 'closed at start');

// the header counter opens the board
counter.click();
await flush();
assert.equal(root.hidden, false);
assert.ok(root.classList.contains('open'));
assert.deepEqual([...tabs.querySelectorAll('[role="tab"]')].map(text), ['Board', 'Archive']);
assert.equal(tabs.querySelector('[data-tab="board"]').getAttribute('aria-selected'), 'true');

// board: three columns, newest last word first, a card per conversation
const cols = [...body.querySelectorAll('.col')];
assert.deepEqual(cols.map(c => c.dataset.turn), ['yours', 'theirs', 'settled']);
assert.deepEqual(cols.map(c => c.querySelector('h3').textContent.replace(/ \d+$/, '')), ['Your turn', 'Their turn', 'Settled']);
assert.deepEqual(cols[0].querySelectorAll('.card').map(c => c.dataset.number), ['2', '1'], 'newest first');
assert.equal(cols[1].querySelectorAll('.card').length, 1);
assert.equal(cols[2].querySelectorAll('.card').length, 1);
const card1 = cols[0].querySelectorAll('.card')[1];
assert.equal(card1.querySelector('.subject').textContent, 'Plan the release');
assert.equal(card1.querySelector('.num').textContent, '#1');
assert.equal(card1.querySelector('.age').textContent, '1h');
assert.equal(card1.querySelector('.by').textContent, 'Alice');
assert.equal(card1.querySelector('.flag').textContent, 'label?');
assert.equal(cols[1].querySelector('.card .flag'), null, 'no flag, no marker');
assert.equal(cols[1].querySelector('.card .age').textContent, '24h', 'age of the last word');
assert.equal(cols[2].querySelector('.card .age').textContent, '9d', 'from 48 h the age is in days');

// long_and_marked_up_titles: clipped by the class, inserted as text, never as markup
const wild = cols[0].querySelectorAll('.card')[0];
assert.equal(wild.querySelector('.subject').textContent, LONG, 'the title is the text, tags and all');
assert.ok(wild.querySelector('.subject').classList.contains('subject'), 'the clipping class');
assert.equal(wild.descendants().filter(e => ['b', 'img', 'script'].includes(e.localName)).length, 0, 'no element made from a title');

// a card opens the thread: the opening post and the comments as messages, oldest first, through renderMd; a back arrow
wild.click(); // the marked-up one: its thread is the same fixture
await flush();
assert.deepEqual(invoked('mailbox_thread').at(-1).args, { number: 2 });
const thread = body.querySelector('.thread');
assert.ok(thread, 'the thread view');
assert.equal(thread.querySelector('h3.title').textContent, LONG, 'its title as text');
assert.equal(thread.descendants().filter(e => ['img', 'script', 'b'].includes(e.localName)).length, 0, 'no raw html from a title, body or comment');
const mds = thread.querySelectorAll('.md');
assert.equal(mds.length, 3, 'the body and two comments');
const msgs = thread.querySelectorAll('.msgs .msg');
assert.equal(msgs.length, 3, 'the opening post is a message like the comments');
assert.deepEqual(msgs.map(m => m.querySelector('.md')), mds, 'each message holds its own markdown');
assert.match(html(mds[0]), /<strong>world<\/strong>/);
assert.match(html(mds[0]), /&lt;script&gt;/, 'the script tag is text');
assert.match(html(mds[1]), /^<p>first<\/p>$/);
assert.match(html(mds[2]), /second &lt;img/, 'the second comment came second');
assert.deepEqual(msgs.map(m => m.querySelector('.who .name').textContent), ['Bob', 'Bob', 'Alice'], 'the opener, then oldest first');
assert.deepEqual(msgs.map(m => m.querySelector('.badge').textContent), ['B', 'B', 'A'], "each author's initial");
// sides: the viewer's own on the right, the others on the left; one tint per author, by first appearance
const sides = ms => ms.map(m => ['left', 'right', 'mine', 'opener'].filter(c => m.classList.contains(c)).join(' '));
assert.deepEqual(sides(msgs), ['left opener', 'left', 'right mine'], 'Alice is the viewer (any case): her message on the right');
assert.deepEqual(msgs.map(m => m.dataset.tint), ['0', '0', '1'], 'one tint per author');
// times: readable local day and clock, the ISO time in the tooltip (header and each comment)
const local = iso => { const d = new Date(iso); return `${d.getDate()} Nov ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
assert.equal(thread.querySelector('.meta').textContent, '#2', 'the number under the title; the author and time are on the opening message');
const stamps = msgs.map(m => m.querySelector('.who time'));
assert.deepEqual(stamps.map(text), [local('2026-11-28T09:00:00Z'), local('2026-11-28T10:00:00Z'), local('2026-11-29T10:00:00Z')], 'each message shows its time, readable');
assert.deepEqual(stamps.map(e => e.title), ['2026-11-28T09:00:00Z', '2026-11-28T10:00:00Z', '2026-11-29T10:00:00Z'], 'the ISO time in the tooltip');
const back = thread.querySelector('.back');
assert.equal(back.getAttribute('aria-label'), 'Back');

// links: only the configured repo's is an anchor; a click goes to mailbox_open with the href alone
const anchors = mds[0].querySelectorAll('a');
assert.equal(anchors.length, 1);
assert.equal(anchors[0].getAttribute('href'), 'https://github.com/o/r/issues/1');
let stopped = 0;
const stop = () => { stopped++; };
anchors[0].dispatch('click', { preventDefault: stop });
assert.deepEqual(invoked('mailbox_open').at(-1).args, { url: 'https://github.com/o/r/issues/1' });
// a middle click goes the same way, a drag of the link is stopped
anchors[0].dispatch('auxclick', { button: 1, preventDefault: stop });
assert.equal(invoked('mailbox_open').length, 2, 'auxclick: through mailbox_open');
assert.deepEqual(invoked('mailbox_open').at(-1).args, { url: 'https://github.com/o/r/issues/1' });
anchors[0].dispatch('auxclick', { button: 2, preventDefault: stop });
assert.equal(invoked('mailbox_open').length, 2, 'a right click (auxclick, button 2) opens nothing');
anchors[0].dispatch('dragstart', { preventDefault: stop });
assert.equal(invoked('mailbox_open').length, 2, 'a drag opens nothing');
assert.equal(stopped, 4, 'click, both auxclicks and dragstart are all prevented');
// a refusal from the backend shows in the panel, as text
replies.mailbox_open = new Error('<i>not a page of the mailbox repo</i>');
anchors[0].click();
await flush();
assert.equal(root.querySelector('.open-err').textContent, '<i>not a page of the mailbox repo</i>');
assert.equal(root.querySelector('.open-err').hidden, false);
assert.equal(root.querySelector('.open-err i'), null);
replies.mailbox_open = null;
root.querySelector('.open-err').hidden = true; // (the panel hides it when anything is redrawn)
// Open on GitHub: the conversation's own url, through the same command
thread.querySelector('.gh').click();
await flush();
assert.deepEqual(invoked('mailbox_open').at(-1).args, { url: 'https://github.com/o/r/issues/2' });
assert.equal(thread.querySelector('.gh').textContent, 'Open on GitHub');
assert.equal(invoked('mailbox_open').length, 4, 'click, auxclick, the refused click, Open on GitHub');

// the back arrow returns to the board
back.click();
assert.equal(body.querySelector('.thread'), null);
assert.equal(body.querySelectorAll('.col').length, 3);

// no viewer (gh api user failed): the opener's author on the left, the others on the right, nothing marked as mine
replies.mailbox_thread = () => ({ ...THREAD, viewer: null, comments: [...THREAD.comments, { author: 'Carol', at: '2026-11-29T11:00:00Z', body: '' }] });
body.querySelector('.card').click();
await flush();
const loose = body.querySelectorAll('.msgs .msg');
assert.deepEqual(sides(loose), ['left opener', 'left', 'right', 'right'], 'no viewer: the opener left, the others right');
assert.deepEqual(loose.map(m => m.dataset.tint), ['0', '0', '1', '2']);
body.querySelector('.back').click();
// the viewer opened the thread: their messages on the right all the same, the other side on the left
replies.mailbox_thread = () => ({ ...THREAD, viewer: 'BOB' });
body.querySelector('.card').click();
await flush();
assert.deepEqual(sides(body.querySelectorAll('.msgs .msg')), ['right mine opener', 'right mine', 'left'], 'the viewer is the opener: still on the right');
body.querySelector('.back').click();

// a thread that cannot be read says so, as text
replies.mailbox_thread = () => new Error('<b>boom</b>');
body.querySelector('.card').click();
await flush();
assert.equal(body.querySelector('.err').textContent, '<b>boom</b>');
assert.equal(body.querySelector('.err b'), null);
body.querySelector('.back').click();

// the archive tab: by year, newest first then by number; the title where there is one, the file's name else
tabs.querySelector('[data-tab="archive"]').click();
await flush();
const years = [...body.querySelectorAll('.year')];
assert.deepEqual(years.map(y => y.querySelector('h3').textContent), ['2026', '2025'], 'newest year first');
assert.deepEqual(years[0].querySelectorAll('.file').map(f => f.dataset.number), ['12', '10', '9'], 'newest number first');
assert.equal(years[0].querySelector('.file .subject').textContent, 'Twelve <i>', 'a title as text');
assert.equal(years[0].querySelectorAll('.file .subject')[1].textContent, '0010-ten.md', 'no title: the file name');
assert.equal(years[0].querySelectorAll('.file .num')[0].textContent, '#12');
assert.equal(tabs.querySelector('[data-tab="archive"]').getAttribute('aria-selected'), 'true');
// the filter narrows by title
const filter = body.querySelector('input.filter');
assert.equal(filter.getAttribute('aria-label'), 'Filter by title');
filter.value = 'nine'; filter.dispatch('input');
assert.deepEqual([...body.querySelectorAll('.file')].map(f => f.dataset.number), ['9']);
assert.equal(body.querySelectorAll('.year').length, 1, 'a year with no match is not shown');
filter.value = 'zzz'; filter.dispatch('input');
assert.equal(body.querySelectorAll('.file').length, 0);
assert.equal(body.querySelector('.quiet').textContent, 'No conversation', 'mailbox.empty when nothing matches');
filter.value = ''; filter.dispatch('input');
assert.equal(body.querySelectorAll('.file').length, 4);
// a file renders through renderMd
body.querySelector('.file[data-number="12"]').click();
await flush();
assert.deepEqual(invoked('mailbox_archive_file').at(-1).args, { path: 'archive/2026/0012-twelve.md' });
const doc = body.querySelector('.md');
assert.match(html(doc), /<code>code<\/code>/);
assert.match(html(doc), /&lt;script&gt;/);
assert.equal(body.descendants().filter(e => e.localName === 'script').length, 0);
assert.equal(body.querySelector('.gh'), null, 'a file has no Open on GitHub');
body.querySelector('.back').click();
assert.equal(body.querySelectorAll('.file').length, 4, 'back to the list');
// a file that cannot be read
body.querySelector('.file[data-number="9"]').click();
await flush();
assert.equal(body.querySelector('.err').textContent, 'gone');
body.querySelector('.back').click();

// the archive of an empty mailbox
emit('mailbox', snap([conv(1, 'yours', '2026-11-29T11:00:00Z')], []));
assert.equal(body.querySelectorAll('.file').length, 0);
assert.equal(body.querySelector('.quiet').textContent, 'No conversation');
emit('mailbox', S);

// Esc closes
key('Escape');
assert.equal(root.classList.contains('open'), false);
tick(300);
assert.equal(root.hidden, true);

// openMailbox picks the tab; the header counter's click (onHeaderClick, wired by app.js) opens the board
openMailbox('archive');
await flush();
assert.equal(root.hidden, false);
assert.equal(tabs.querySelector('[data-tab="archive"]').getAttribute('aria-selected'), 'true');
openMailbox('board');
assert.equal(tabs.querySelector('[data-tab="board"]').getAttribute('aria-selected'), 'true', 'switches while open');
assert.equal(body.querySelectorAll('.col').length, 3);
closeMailbox();
tick(300);
assert.equal(root.hidden, true);
counter.click();
await flush();
assert.equal(tabs.querySelector('[data-tab="board"]').getAttribute('aria-selected'), 'true', 'the counter opens the board');
assert.equal(typeof onHeaderClick, 'function');

// the day unit's edge: 47 h 59 min reads in hours, 48 h in days
emit('mailbox', snap([conv(7, 'yours', '2026-11-27T12:00:01Z'), conv(8, 'yours', '2026-11-27T12:00:00Z')]));
assert.deepEqual([...body.querySelectorAll('.card .age')].map(text), ['47h', '2d']);
// a snapshot that arrives while the board is open redraws it; the thread being read stays
emit('mailbox', snap([conv(5, 'theirs', '2026-11-29T11:59:00Z', { title: 'New one' })]));
assert.deepEqual([...body.querySelectorAll('.card')].map(c => c.dataset.number), ['5']);
replies.mailbox_thread = () => THREAD;
body.querySelector('.card').click();
await flush();
emit('mailbox', snap([conv(5, 'theirs', '2026-11-29T11:59:30Z', { title: 'New one' })]));
assert.ok(body.querySelector('.thread'), 'an open thread is not torn down by a poll');
assert.equal(invoked('mailbox_open').length, 4, 'nothing else was opened');
assert.equal(root.querySelector('.open-err').hidden, true, 'the refusal went when the view changed');
// every list of the panels' ids outside the CSS names the mailbox too (strip click-through and growth, arrow-key pan)
for (const f of ['stripwin.js', 'viewport.js']) {
  const lines = readFileSync(new URL(`./${f}`, import.meta.url), 'utf8').split(/\r?\n/).filter(l => l.includes('#chron'));
  assert.ok(lines.length >= 1);
  for (const l of lines) assert.ok(l.includes('#mailbox'), `${f}: ${l.trim()}`);
}
console.log('mailboxpanel ok');
