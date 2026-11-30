import assert from 'node:assert/strict';
import { install, replies, invoked, flush, emit, events } from './testdom.mjs';

install();
const { columns, headerText, shelfFrame, statusLine, mailboxState, onMailbox, onHeaderClick, rerender, start, restart } = await import('./mailbox.js');
const { t } = await import('./theme.js');
// the toast is the backend's English (mailbox.rs toast_of), not theme text: no dead mailbox.toast keys, the rest stays
{
  const { TEXT } = await import('./theme.js');
  assert.equal(TEXT.mailbox.toast, undefined, 'no mailbox.toast.* keys');
  assert.equal(TEXT.mailbox.status.ready, 'Mailbox ready', 'the status keys stay');
  assert.equal(TEXT.mailbox.openGithub, 'Open on GitHub');
}

const conv = (number, turn, lastAt, extra = {}) => ({ number, title: `T${number}`, turn, flag: null, other: null, lastBy: 'x', lastAt, url: `https://github.com/o/r/issues/${number}`, ...extra });
const snap = (conversations = [], archive = [], status = 'gh ready') => ({ repo: 'o/r', me: 'to:me', at: '2026-11-29T10:00:00Z', status, conversations, archive });

// columns: split by turn, newest last word first
{
  const s = snap([conv(1, 'yours', '2026-11-01T00:00:00Z'), conv(2, 'theirs', '2026-11-02T00:00:00Z', { other: 'Alice' }), conv(3, 'yours', '2026-11-05T00:00:00Z'),
    conv(4, 'settled', '2026-10-30T00:00:00Z'), conv(5, 'theirs', '2026-11-09T00:00:00Z', { other: 'Alice' })]);
  const c = columns(s);
  assert.deepEqual(c.yours.map(x => x.number), [3, 1]);
  assert.deepEqual(c.theirs.map(x => x.number), [5, 2]);
  assert.deepEqual(c.settled.map(x => x.number), [4]);
  assert.deepEqual(s.conversations.map(x => x.number), [1, 2, 3, 4, 5], 'the snapshot is not reordered');
  assert.equal(headerText(s, t), '✉ 2 to you · 2 to Alice');
  assert.equal(headerText(snap([conv(1, 'yours', 'a'), conv(2, 'theirs', 'b', { other: 'Alice' }), conv(3, 'theirs', 'c', { other: 'Alice' }), conv(4, 'theirs', 'd', { other: 'Alice' }), conv(5, 'theirs', 'e', { other: 'Alice' })]), t), '✉ 1 to you · 4 to Alice');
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
const s1 = snap([conv(1, 'yours', '2026-11-01T00:00:00Z'), conv(2, 'theirs', '2026-11-02T00:00:00Z', { other: 'Alice <b>' })], [{ year: '2026', number: 3, path: 'archive/2026/3.md', title: 'x' }]);
replies.mailbox_snapshot = s1;
start();
await flush();
assert.equal(invoked('mailbox_snapshot').length, 1, 'one read at start');
assert.equal(mailboxState(), s1);
assert.equal(btn.hidden, false);
assert.equal(btn.textContent, '✉ 1 to you · 1 to Alice <b>', 'inserted as text, never as HTML');
assert.equal(btn.children?.length ?? btn.childNodes.filter(n => n.nodeType === 1).length, 0);
btn.click();
assert.equal(clicks, 1, 'the click reaches the hook');

// an event is newer than the read; the whole snapshot replaces the old
const s2 = snap([conv(7, 'theirs', '2026-11-10T00:00:00Z', { other: 'Alice' })]);
emit('mailbox', s2);
assert.equal(mailboxState(), s2);
assert.equal(btn.textContent, '✉ 0 to you · 1 to Alice');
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
assert.equal(btn.textContent, '✉ 0 to you · 1 to Alice');
defineTheme({ id: 'mb-reword', world: 'w40k', name: 'Reword', text: { mailbox: { header: 'Post: {mine} / {theirs} ({other})' } } });
setTheme('mb-reword');
assert.equal(btn.textContent, '✉ 0 to you · 1 to Alice', 'the switch alone does not redraw: rerender does');
rerender();
assert.equal(btn.textContent, 'Post: 0 / 1 (Alice)');
setTheme('tier2');
rerender();
assert.equal(btn.textContent, '✉ 0 to you · 1 to Alice');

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

// reading: set up (on, repo and label valid) but no snapshot yet: the counter shows the reading word, then the snapshot
// replaces it; a snapshot that carries an error ends the reading too; off again hides it
{
  const { setReading } = await import('./mailbox.js');
  restart();
  replies.mailbox_snapshot = null;
  start();
  await flush();
  assert.equal(btn.hidden, true);
  setReading(true);
  assert.equal(btn.hidden, false, 'reading: the counter shows at once');
  assert.equal(btn.textContent, t('mailbox.reading'));
  assert.notEqual(t('mailbox.reading'), 'mailbox.reading', 'the key exists');
  emit('mailbox', s2);
  assert.equal(btn.textContent, '✉ 0 to you · 1 to Alice', 'the snapshot replaces the reading word');
  emit('mailbox', snap([], [], 'gh not logged in'));
  assert.equal(btn.textContent, '✉ 0 to you · 0 to them', 'an error snapshot ends the reading');
  emit('mailbox', null);
  assert.equal(btn.hidden, false, 'still set up: reading again until the next snapshot');
  assert.equal(btn.textContent, t('mailbox.reading'));
  setReading(false);
  assert.equal(btn.hidden, true, 'off: hidden');
}

// under REMOTE nothing listens and nothing is asked
restart();
const before = invoked('mailbox_snapshot').length, listening = (events.mailbox ?? []).length;
start(undefined, true);
await flush();
assert.equal(invoked('mailbox_snapshot').length, before, 'REMOTE: no read');
assert.equal((events.mailbox ?? []).length, listening, 'REMOTE: no listener');
assert.equal(btn.hidden, true);

// the wording keys exist
for (const k of ['header', 'title', 'board', 'archive', 'yours', 'theirs', 'settled', 'empty', 'back', 'openGithub', 'filter', 'close', 'them', 'status.ready', 'status.notFound', 'status.notLoggedIn', 'status.noAccess', 'status.notSet', 'status.rateLimit', 'status.failed']) assert.notEqual(t(`mailbox.${k}`), `mailbox.${k}`, `mailbox.${k} is a wording key`);
// ---- in the hall: the mailbox and the shelf in the Magos's sanctum (spec 2026-11-30-mailbox-39-design.md): the
// mailbox on the left paper stack's spot beside the throne, the shelf against the back wall under the right banner
{
  const { mailboxSpots, mailboxDrawn, mailboxHit, MAILBOX_SIZE, SHELF_SIZE } = await import('./mailbox.js');
  const { hallOf, SCENE, MAX_W, WALL } = await import('./layout.js');
  const { setHallPlan, setHallMailbox } = await import('./hallplan.js');
  const { propsOf } = await import('./scene.js');
  const { MAPS, PROP_AT, RES } = await import('./sprites.js');
  // Settings > Mailbox on with a repo set: the hall keeps the mailbox's corner (layout.js). After the imports: settings.js
  // (scene.js imports it) sets the flag from the store as it loads.
  setHallMailbox(true);
  const size = map => [map[0].length / RES, map.length / RES];
  const box = (s, [w, h]) => ({ x: s.x - w / 2, y: s.y - h, w, h }); // a spot is a foot: bottom centre
  const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const spans = (r, x) => r.x <= x && x <= r.x + r.w;
  // What a rect overlaps in hall H, every obstacle built from the layout's own data: every prop (the throne, the desk,
  // the candles, the banners on the floor of the rooms plan's sanctum), each queued petitioner (16 x 17 above the feet),
  // the corridors' walks, and the hall's edge.
  function blocked(r, H) {
    const out = [];
    for (const [name, x, y] of propsOf(H).props) { const [w, h] = size(MAPS[name]); if (hit(r, { x, y, w, h })) out.push(`${name} ${x},${y}`); }
    for (const q of H.queue) if (hit(r, { x: q.x - 8, y: q.y - 17, w: 16, h: 17 })) out.push(`queue ${q.x},${q.y}`);
    for (const x of [H.corridorX, ...(H.corridors ?? [])].filter(x => x != null)) if (spans(r, x)) out.push(`walk x ${x}`);
    if (r.x < 0 || r.x + r.w > H.w || r.y + r.h > H.h) out.push('outside');
    return out;
  }
  const throne = H => { const [, x, y] = propsOf(H).props.find(p => p[0] === 'THRONE'); return { x: x + size(MAPS.THRONE)[0] / 2, y }; };
  // the check itself can fail: a rect on the candles, on a queue slot
  {
    setHallPlan('open');
    const H = hallOf(0), c = propsOf(H).props.find(p => p[0] === 'CANDLES');
    assert.ok(blocked({ x: c[1], y: c[2], w: 4, h: 4 }, H).some(b => b.startsWith('CANDLES')), 'a rect on the candles is caught');
    const q = H.queue[0];
    assert.ok(blocked({ x: q.x - 2, y: q.y - 4, w: 4, h: 4 }, H).some(b => b.startsWith('queue')), 'a rect on a queue slot is caught');
  }
  const SIZES = [SCENE, { w: 960, h: 520 }, { w: MAX_W, h: 297 }, { w: MAX_W, h: SCENE.h }, { w: 346, h: 680 }, { w: 450, h: 400 }];
  const wing = [{ id: 'rA', rows: 1 }];
  for (const plan of ['open', 'rooms']) {
    setHallPlan(plan);
    for (const S of SIZES) for (const bays of [0, 2]) for (const wg of plan === 'open' ? [null, wing] : [null]) {
      const H = hallOf(bays, S, wg), tag = `${plan} ${S.w}x${S.h}+${bays}${wg ? ' wing' : ''}`, sp = mailboxSpots(H);
      const M = box(sp.mailbox, MAILBOX_SIZE), Sh = box(sp.shelf, SHELF_SIZE), T = throne(H);
      assert.deepEqual(blocked(M, H), [], `${tag}: the mailbox at ${JSON.stringify(M)} is clear`);
      assert.deepEqual(blocked(Sh, H), [], `${tag}: the shelf at ${JSON.stringify(Sh)} is clear`);
      assert.ok(!hit(M, Sh), `${tag}: the mailbox and the shelf apart`);
      // the mailbox beside the throne, west of it; the shelf on the sanctum's back wall, east of the throne
      assert.ok(sp.mailbox.x < T.x && T.x - sp.mailbox.x <= 40, `${tag}: the mailbox beside the throne, west`);
      assert.equal(sp.shelf.y, H.sanct ? WALL + 3 : H.split + 33, `${tag}: the shelf on the back wall (flat: its face down to split + 30)`);
      assert.equal(sp.shelf.y39, H.sanct ? WALL + 3 : H.split + 3, `${tag}: the shelf on the back wall (39°: the low slab ends at split)`);
      assert.equal(sp.mailbox.y39, sp.mailbox.y, `${tag}: the mailbox on the same floor spot in both views`);
      assert.ok(sp.shelf.x > T.x && sp.shelf.x - T.x <= 40, `${tag}: the shelf east of the throne`);
      if (!H.sanct) assert.ok(Sh.y <= H.split + 1, `${tag}: the flat bookcase up to the top of the sanctum's wall`);
    }
  }
  // the bigger pillar box: 10 x 16 logical, its frame that size, the red seal hung inside it
  assert.deepEqual(MAILBOX_SIZE, [10, 16]);
  // the archive, a tall bookcase: 16 x 32 logical, every fill level that size
  assert.deepEqual(SHELF_SIZE, [16, 32]);
  for (const n of [0, 1, 2, 3]) assert.deepEqual(size(MAPS[`SHELF_ARCHIVE.${n}`]), SHELF_SIZE, `SHELF_ARCHIVE.${n}: the size the hall places`);
  assert.deepEqual(size(MAPS.MAILBOX), MAILBOX_SIZE, 'the frame is the size the hall places');
  {
    const [sx, sy] = PROP_AT.MAILBOX.seal.map(v => v * RES), [fw, fh] = [MAPS.MAILBOX[0].length, MAPS.MAILBOX.length];
    assert.ok(sx >= 0 && sy >= 0 && sx + MAPS.COMMIT_SEAL[0].length <= fw && sy + MAPS.COMMIT_SEAL.length <= fh, 'the seal inside the frame');
  }
  // the two sanctum paper stacks make way while the corner is kept, and stand while it is not
  {
    setHallPlan('open');
    const stacks = H => propsOf(H).props.filter(p => p[0] === 'PAPER_STACK' && ((p[1] === 246 + H.ox && p[2] === 140 + H.sd) || (p[1] === 300 + H.ox && p[2] === 142 + H.sd)));
    const banner = H => propsOf(H).props.filter(p => p[0] === 'BANNER' && p[1] === 306 + H.ox);
    assert.equal(stacks(hallOf(0)).length, 0, 'on: the stacks beside the throne are out');
    assert.equal(banner(hallOf(0)).length, 0, 'on: the right banner makes way for the bookcase');
    setHallMailbox(false);
    assert.equal(stacks(hallOf(0)).length, 2, 'off: both stacks beside the throne');
    assert.equal(banner(hallOf(0)).length, 1, 'off: the right banner');
    setHallMailbox(true);
  }
  setHallPlan('open');
  // the feature off (or no repo): the hall keeps no corner, so nothing stands, draws or answers a click there, even with
  // a snapshot in hand (the old west queue slot would stand on the mailbox)
  for (const plan of ['open', 'rooms']) {
    setHallPlan(plan); setHallMailbox(false);
    const H0 = hallOf(0);
    assert.equal(mailboxSpots(H0), null, `${plan}: off, no spot`);
    assert.deepEqual(mailboxDrawn(H0, snap([conv(1, 'yours', 'a')])), [], `${plan}: off, nothing drawn`);
    setHallMailbox(true);
  }
  setHallPlan('open');
  const H = hallOf(0);
  assert.equal(mailboxSpots({ ...H, strip: true }), null, 'none in the desktop strip');
  assert.equal(mailboxSpots({ ...H, column: true }), null, 'none in the column');
  // what is drawn: nothing without a snapshot (the feature off, no repo) or a spot; the seal only while yours > 0; the
  // shelf by the archive's count
  assert.deepEqual(mailboxDrawn(H, null), [], 'nothing drawn while the state is null');
  assert.deepEqual(mailboxDrawn({ ...H, strip: true }, snap()), [], 'nothing drawn in the strip');
  const files = n => Array.from({ length: n }, (_, i) => ({ year: '2026', number: i, path: `archive/2026/${i}.md`, title: 'x' }));
  const two = mailboxDrawn(H, snap([conv(1, 'yours', 'a'), conv(2, 'yours', 'b'), conv(3, 'theirs', 'c')], files(5)));
  assert.deepEqual(two.map(d => [d.kind, d.frame, d.seal]), [['mailbox', 'MAILBOX', 2], ['shelf', 'SHELF_ARCHIVE.2', 0]]);
  const none = mailboxDrawn(H, snap([conv(3, 'theirs', 'c'), conv(4, 'settled', 'd')]));
  assert.deepEqual(none.map(d => [d.kind, d.frame, d.seal]), [['mailbox', 'MAILBOX', 0], ['shelf', 'SHELF_ARCHIVE.0', 0]], 'no seal at zero');
  assert.deepEqual(two[0].size, MAILBOX_SIZE); assert.deepEqual(two[1].size, SHELF_SIZE);
  // a click: on the mailbox the board, on the shelf the archive, elsewhere nothing; through `at` (the 39° view's feet)
  const flat = (x, y) => [x, y], sp = mailboxSpots(H);
  assert.equal(mailboxHit(two, sp.mailbox.x, sp.mailbox.y - 4, flat), 'board');
  assert.equal(mailboxHit(two, sp.shelf.x, sp.shelf.y - 4, flat), 'archive');
  assert.equal(mailboxHit(two, sp.shelf.x, sp.shelf.y - 40, flat), null, 'above the bookcase');
  assert.equal(mailboxHit(two, sp.shelf.x, sp.shelf.y39 - 20, flat, 2, true), 'archive', 'the 39° view clicks the shelf on its own spot');
  assert.equal(mailboxHit(two, sp.shelf.x, sp.shelf.y39 - 20, flat), null, 'the flat view does not (above the flat bookcase)');
  assert.equal(mailboxHit([], sp.mailbox.x, sp.mailbox.y - 4, flat), null, 'nothing drawn, nothing to click');
  const moved = (x, y) => [x + 100, y + 50];
  assert.equal(mailboxHit(two, sp.mailbox.x + 100, sp.mailbox.y + 46, moved), 'board', 'the projected foot');
  assert.equal(mailboxHit(two, sp.mailbox.x, sp.mailbox.y - 4, moved), null);
}
console.log('mailbox ok');
