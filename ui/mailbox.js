// The mailbox (spec 2026-11-29-mailbox-design.md, "In the header"), the state and the header counter. The backend
// (mailbox.rs) sends the `mailbox` event with the whole snapshot, or null when the feature goes off, and answers
// `mailbox_snapshot` with the current one (or null). Host only: under REMOTE nothing is asked and nothing listens, the
// counter stays hidden. The panel (Task 6) reads mailboxState / columns / shelfFrame, hears onMailbox, and takes the
// counter's click with onHeaderClick. Titles and names reach the page as text, never as HTML.
import { invoke, listen, REMOTE } from './bridge.js';
import { t } from './theme.js';

let state = null; // the last snapshot, or null
const subs = [];
let onClick = null;
export const mailboxState = () => state;
export const onMailbox = cb => { subs.push(cb); };
export const onHeaderClick = cb => { onClick = cb; };

const EMPTY = () => ({ yours: [], theirs: [], settled: [] });
const newest = (a, b) => (a.lastAt < b.lastAt ? 1 : a.lastAt > b.lastAt ? -1 : 0); // ISO times: text order is time order
// The board's three columns, each newest last word first. The snapshot is left as it is.
export function columns(snapshot) {
  const out = EMPTY();
  for (const c of snapshot?.conversations ?? []) out[c.turn]?.push(c);
  for (const k of Object.keys(out)) out[k].sort(newest);
  return out;
}

// "✉ 1 to you · 4 to Christian": the other side's name from the first theirs conversation that has one, else "them".
export function headerText(snapshot, say = t) {
  const { yours, theirs } = columns(snapshot);
  const other = theirs.find(c => c.other)?.other ?? say('mailbox.them');
  return say('mailbox.header', { mine: yours.length, theirs: theirs.length, other });
}

// The shelf's art by the number of archived files: 0, 1-4, 5-14, 15 and more.
export const shelfFrame = n => `SHELF_ARCHIVE.${n >= 15 ? 3 : n >= 5 ? 2 : n >= 1 ? 1 : 0}`;

// The snapshot's status (mailbox.rs status_of) in the theme's words; a status this app does not know reads as itself.
export function statusLine(snapshot, say = t) {
  const s = snapshot?.status;
  if (!s) return '';
  const key = { 'gh ready': 'ready', ok: 'ready', 'gh not found': 'notFound', 'gh not logged in': 'notLoggedIn', 'gh rate limited': 'rateLimit', 'mailbox poll failed': 'failed' }[s];
  if (key) return say(`mailbox.status.${key}`);
  return s.startsWith('no access to ') ? say('mailbox.status.noAccess', { repo: s.slice(13) }) : s;
}

const counter = () => document.getElementById('mailbox-count');
function render() {
  const el = counter();
  if (!el) return;
  el.hidden = !state;
  if (state) el.textContent = headerText(state);
}
export function setMailbox(next) {
  state = next && typeof next === 'object' ? next : null;
  render();
  for (const cb of subs) cb(state);
}
// A theme switch rewords the counter.
export const rerender = render;

// Listens to the event and asks once (a UI that starts after the event missed it). An event that arrives before the
// answer is newer: the answer then does not overwrite it. `bridge` and `remote` are for the tests.
let started = false;
export function start(bridge = { invoke, listen }, remote = REMOTE) {
  if (started || remote) return;
  started = true;
  const el = counter();
  if (el) el.onclick = () => onClick?.();
  let fresh = false;
  Promise.resolve(bridge.listen('mailbox', e => { fresh = true; setMailbox(e.payload); })).catch(() => {});
  Promise.resolve(bridge.invoke('mailbox_snapshot')).then(r => { if (!fresh) setMailbox(r); }, () => {});
}
export const restart = () => { started = false; state = null; render(); };
