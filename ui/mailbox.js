// The mailbox (spec 2026-11-29-mailbox-design.md, "In the header"), the state and the header counter. The backend
// (mailbox.rs) sends the `mailbox` event with the whole snapshot, or null when the feature goes off, and answers
// `mailbox_snapshot` with the current one (or null). Host only: under REMOTE nothing is asked and nothing listens, the
// counter stays hidden. The panel (Task 6) reads mailboxState / columns / shelfFrame, hears onMailbox, and takes the
// counter's click with onHeaderClick. Titles and names reach the page as text, never as HTML.
import { invoke, listen, REMOTE } from './bridge.js';
import { t } from './theme.js';
import { WALL } from './layout.js';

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

// "✉ 1 to you · 4 to Alice": the other side's name from the first theirs conversation that has one, else "them".
export function headerText(snapshot, say = t) {
  const { yours, theirs } = columns(snapshot);
  const other = theirs.find(c => c.other)?.other ?? say('mailbox.them');
  return say('mailbox.header', { mine: yours.length, theirs: theirs.length, other });
}

// The shelf's art by the number of archived files: 0, 1-4, 5-14, 15 and more.
export const shelfFrame = n => `SHELF_ARCHIVE.${n >= 15 ? 3 : n >= 5 ? 2 : n >= 1 ? 1 : 0}`;

// ---- in the hall (spec 2026-11-30-mailbox-39-design.md): the mailbox and the shelf in the Magos's sanctum -----------
// Logical px (the art is RES times that: tools/mailbox_art/kit.mjs). The mailbox stands on the left paper stack's spot, just west of the candles,
// beside the throne (scene.js PROPS.s: the stack makes way while the hall keeps the corner, propsOf), the shelf (a tall
// bookcase, up to the top of the sanctum's wall face in the flat view; the right banner makes way for it) against
// the sanctum's back wall east of the throne: under the right banner in the open hall and the wing (the sanctum's wall
// foot, split + 30), beside the right hanging in the rooms plan (the hall's back wall, WALL; the hanging, magos.x + 21 .. + 34, reaches
// nearly to the floor, so the shelf stands just east of it).
// The same spots in every hall that keeps the corner; none in the desktop strip or the column, none in a hall that keeps
// no corner for them (H.mailbox: the feature off, no repo). mailbox.test.mjs checks them against the layout's own rects.
export const MAILBOX_SIZE = [10, 16], SHELF_SIZE = [16, 32];
export function mailboxSpots(H) {
  if (!H?.entry || !H.mailbox || H.strip || H.column) return null; // no corner kept (the feature off: hallplan.js hallMailbox)
  const mailbox = { x: H.ox + 244, y: H.sd + 152 }; // west of the candles (the stack stood over their foot)
  // the shelf 3 deep (6 art px: its 39° art) in front of the wall; in the open hall and the wing the 39° view's sanctum
  // wall is the low slab ending at split (isohall.js), not the flat wall face down to split + 30: y39 there
  if (H.sanct) return { mailbox: { ...mailbox, y39: mailbox.y }, shelf: { x: H.magos.x + 42, y: WALL + 3, y39: WALL + 3 } };
  return { mailbox: { ...mailbox, y39: mailbox.y }, shelf: { x: H.ox + 312, y: H.split + 33, y39: H.split + 3 } };
}
// What the hall draws (scene.js, scene39.js): nothing without a snapshot (the feature off or no repo: the backend sends
// null) or without spots; else the mailbox with its red seal's count (yours; 0: no seal) and the shelf by the number of
// archived files. kind is the panel's tab a click opens: the mailbox the board, the shelf the archive.
export function mailboxDrawn(H, snapshot = state) {
  const sp = snapshot && mailboxSpots(H);
  if (!sp) return [];
  return [
    { kind: 'mailbox', tab: 'board', frame: 'MAILBOX', ...sp.mailbox, size: MAILBOX_SIZE, seal: columns(snapshot).yours.length },
    { kind: 'shelf', tab: 'archive', frame: shelfFrame(snapshot.archive?.length ?? 0), ...sp.shelf, size: SHELF_SIZE, seal: 0 },
  ];
}
// The panel tab of the drawn object under the view point (px, py), logical px: its rect (its foot at `at(x, y)`, y39 in
// the 39° view, its own size up from it, padded), as overlay.js lampHit; null over neither. app.js turns a click into
// the point. art39 (the 39° view: scene39.js mailboxArt39): a drawn 39° frame and its top-left, hit on its drawn pixels.
export function mailboxHit(drawn, px, py, at, pad = 2, iso = false, art39 = () => null) {
  for (const d of drawn) {
    const own = iso && art39(d);
    if (own) {
      const [map, x, y] = own, c = map[Math.floor((py - y) * 2)]?.[Math.floor((px - x) * 2)]; // 2 art px a logical px (RES)
      if (c && c !== '.') return d.tab;
      continue;
    }
    const [fx, fy] = at(d.x, iso ? d.y39 : d.y), [w, h] = d.size;
    if (Math.abs(px - fx) <= w / 2 + pad && py >= fy - h - pad && py <= fy + pad) return d.tab;
  }
  return null;
}

// The snapshot's status (mailbox.rs status_of) in the theme's words; a status this app does not know reads as itself.
export function statusLine(snapshot, say = t) {
  const s = snapshot?.status;
  if (!s) return '';
  const key = { 'gh ready': 'ready', ok: 'ready', 'gh not found': 'notFound', 'gh not logged in': 'notLoggedIn', 'gh rate limited': 'rateLimit', 'mailbox poll failed': 'failed' }[s];
  if (key) return say(`mailbox.status.${key}`);
  return s.startsWith('no access to ') ? say('mailbox.status.noAccess', { repo: s.slice(13) }) : s;
}

const counter = () => document.getElementById('mailbox-count');
// Set up (Settings: on, a repo and a label) with no snapshot yet: the first poll runs (it can take seconds, one gh call
// per issue). The counter then says so at once instead of staying hidden. settingspanel.js sets it on every sync.
let reading = false;
function render() {
  const el = counter();
  if (!el) return;
  el.hidden = !state && !reading;
  if (state) el.textContent = headerText(state);
  else if (reading) el.textContent = t('mailbox.reading');
}
export function setReading(on) {
  reading = !!on;
  render();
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
