import assert from 'node:assert/strict';
import { install, flush, emit, invoked } from './testdom.mjs';

// The items of Orca's bots that need you (botitems.rs): their scribe queues as for a question once its turn is done, its
// card lists them, and the header counts them all, those of bots with no live chat included.
install();
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
const { Cast, isPetitioner, onItems } = await import('./actors.js');
const { setBotItems, startBotItems, itemLines, itemCount, asleepTip, botName } = await import('./botitems.js');
const { hallOf } = await import('./layout.js');
const { settings } = await import('./settings.js');

const s = (id, extra) => ({ id, name: id, dept: 'D', status: 'idle', background: false, botItems: 0, helpers: [], sinceMs: 1, ...extra });
const item = (number, bot = 'Ranger') => ({ number, bot, title: `Pick trail ${number}`, ask: 'North or south?' });

// Who queues
assert.ok(isPetitioner(s('a', { botItems: 1 })), 'its turn is done');
for (const status of ['busy', 'shell']) assert.ok(!isPetitioner(s('a', { botItems: 1, status })), `${status}: it stays at its desk`);
assert.ok(!isPetitioner(s('a', { botItems: 1, background: true })), 'a background shell is work too');
assert.ok(!isPetitioner(s('a')), 'no item left: out of the queue');
assert.ok(!onItems(s('a', { botItems: 2, status: 'waiting' })), 'blocked: the petition it already is, once');

// One place whatever the number, behind the petitions; no nap in the refectory meanwhile
{
  const seat = { x: 60, y: 100 }, cast = new Cast(), roster = [s('bot', { botItems: 3 }), s('ask', { status: 'waiting', sinceMs: 5 }), s('busy', { botItems: 1, status: 'busy' }), s('plain')];
  const seats = new Map(roster.map((r, i) => [r.id, { x: seat.x + 40 * i, y: seat.y }]));
  const sync = list => cast.sync(list, seats, () => '#fff', new Map(), [], hallOf(0));
  sync(roster);
  assert.deepEqual(cast.last.waiting, ['ask', 'bot']);
  assert.equal(cast.actors.get('bot').target.pose, 'queue');
  assert.equal(cast.actors.get('busy').target.pose, 'desk');
  const napping = cast.napping([s('bot', { botItems: 1 }), s('plain')], [seat, seat], 1 + settings.napMin * 60_000 + 1);
  assert.deepEqual([...napping], ['plain'], 'it waits for you, awake');
  sync(roster.map(r => (r.id === 'busy' ? { ...r, status: 'idle' } : r.id === 'bot' ? { ...r, botItems: 0 } : r)));
  assert.deepEqual(cast.last.waiting, ['ask', 'busy'], 'done working: it joins; answered: it leaves');
}

// The header: every item; the tooltip names those no scribe shows
startBotItems(); await flush();
emit('bot-items', { bySession: { bot: [item(4), item(5)] }, asleep: [item(6, 'Scout')] });
const bot = s('bot', { botItems: 2 });
assert.equal(itemCount([bot, s('plain')]), 3);
assert.equal(asleepTip(), 'No live chat:\nScout · #6 Pick trail 6');

// The card lists them one by one, as text, with their question; the queue's label gives the number
{
  const { initCard, pick, closeCard } = await import('./card.js');
  const { initViewport } = await import('./viewport.js');
  const { initOverlay, syncLabels } = await import('./overlay.js');
  const actors = new Map([['bot', { id: 'bot', s: bot, pose: 'queue', leaving: false }], ['plain', { id: 'plain', s: s('plain'), pose: 'desk', leaving: false }]]);
  const canvas = document.createElement('canvas'), overlay = document.createElement('div');
  initViewport({ canvas, overlay, scene: () => ({ w: 1, h: 1 }), iso: () => false, strip: () => false, at: () => [0, 0], relayout: () => {}, setMouse: () => {} });
  initOverlay({ cast: { actors }, canvas, overlay, at: () => [0, 0], feet: () => [0, 0], strip: () => false, hall: () => null, layout: () => null, roster: () => [], mouse: () => null, actorAt: () => null, paused: () => false, hhmm: () => '' });
  syncLabels();
  assert.match(overlay.textContent, /^Ranger2 bot items/, "one label, with its bot's name, not the chat's");
  initCard({ cast: { actors }, roster: () => [bot, s('plain')] });
  const list = () => document.getElementById('card').querySelector('.items');
  pick('bot'); await flush();
  assert.equal(list().hidden, false);
  assert.deepEqual([...list().children].map(li => li.textContent), ['#4 Pick trail 4 North or south?', '#5 Pick trail 5 North or south?']);
  pick('plain'); await flush();
  assert.equal(list().hidden, true, 'none: no list');
  closeCard();
  assert.equal(invoked('open_failed').length, 0);
}

// The network view: numbers only
setBotItems({ asleep: 2 });
assert.equal(itemCount([bot]), 4);
assert.equal(asleepTip(), 'No live chat: 2');
assert.deepEqual(itemLines(bot), [{ title: '2 bot items', ask: '' }]);
assert.equal(botName(bot), null, "no bot's name: the label keeps the session's");
setBotItems(null);
assert.equal(itemCount([]), 0);
assert.equal(asleepTip(), '');
console.log('botitems ok');
