// The mailbox panel (spec 2026-11-29-mailbox-design.md, "The panel"): a parchment panel in the Chronicon's style, two tabs.
// Board: three columns of cards; a card opens its thread (the opening post and the comments as messages, oldest first,
// the viewer's own on the right). Archive: the archived files by year, a filter over titles; a file opens rendered. Host only (the remote and phone views draw nothing of it).
// Untrusted text: a title, an author or a file name reaches the page through textContent; a body, a comment and an archive
// file only through renderMd(text, repo) (md.js escapes first). A link in them is an <a href data-open> for the configured
// repo alone; its click hands the href to the backend's mailbox_open, which checks it again. Nothing here opens a page itself.
import { panel, tablist } from './panel.js';
import { invoke, REMOTE } from './bridge.js';
import { t, onTheme } from './theme.js';
import { el as h } from './dom.js';
import { ago, hhmm } from './format.js';
import { renderMd } from './md.js';
import { mailboxState, columns, onMailbox, onHeaderClick } from './mailbox.js';

const TABS = ['board', 'archive'];
// A card's age: the shared `ago` under 48 h, whole days from there (a week reads 7d, not 168h)
const DAY = 86400000;
const when = iso => {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  return Date.now() - ms >= 2 * DAY ? `${Math.floor((Date.now() - ms) / DAY)}d` : ago(ms);
};
// A thread's or comment's time: the local day and clock ('28 Nov 10:00', the year too when it is not this one), the ISO time
// in its tooltip. A time that does not parse is shown as it came.
const stamp = iso => {
  const ms = Date.parse(iso ?? ''), at = h('time', 'at');
  at.title = iso ?? ''; if (iso) at.setAttribute('datetime', iso);
  if (!Number.isFinite(ms)) { at.textContent = iso ?? ''; return at; }
  const d = new Date(ms), year = d.getFullYear() !== new Date(Date.now()).getFullYear();
  at.textContent = `${d.toLocaleDateString('en-GB', year ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' })} ${hhmm(ms)}`;
  return at;
};
const byTime = (a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0); // ISO times: text order is time order

let api = null; // set by initMailboxPanel
export const openMailbox = (tab = 'board') => api?.open(tab);
export const closeMailbox = () => api?.close();

export function initMailboxPanel() {
  const root = document.getElementById('mailbox');
  if (REMOTE || !root || api) return;
  const tabs = root.querySelector('.tabs'), body = root.querySelector('.body'), counter = document.getElementById('mailbox-count');
  let tab = 'board', detail = null, filter = '', seq = 0, refill = null; // detail: the thread or file being read, else null
  tablist(tabs);
  for (const name of TABS) {
    const b = h('button');
    b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.tab = name;
    b.onclick = () => show(name);
    tabs.append(b);
  }
  const repo = () => mailboxState()?.repo;

  const mark = () => {
    for (const b of tabs.children) {
      const on = b.dataset.tab === tab;
      b.textContent = t(`mailbox.${b.dataset.tab}`);
      b.setAttribute('aria-selected', String(on));
      b.setAttribute('tabindex', on ? '0' : '-1');
    }
  };
  const quiet = (text, cls = 'quiet') => { const p = h('p', cls, text); if (cls.includes('err')) p.setAttribute('role', 'alert'); return p; };
  // A markdown block: renderMd's output is the only HTML written to the page from GitHub's text.
  const md = text => { const d = h('div', 'md'); d.innerHTML = renderMd(text, repo()); return d; };
  const backBar = () => {
    const bar = h('div', 'bar'), back = h('button', 'back', '←');
    back.type = 'button'; back.setAttribute('aria-label', t('mailbox.back')); back.title = t('mailbox.back');
    back.onclick = () => { detail = null; seq++; draw(); };
    bar.append(back);
    return bar;
  };

  // ---- the board
  function card(c) {
    const b = h('button', 'card');
    b.type = 'button'; b.dataset.number = String(c.number); b.title = c.title;
    const subject = h('span', 'subject', c.title), num = h('span', 'num', `#${c.number}`);
    const by = h('span', 'by', c.lastBy), age = h('span', 'age', when(c.lastAt));
    b.append(subject, num, by, age);
    if (c.flag) b.append(h('span', 'flag', c.flag));
    b.onclick = () => openThread(c);
    return b;
  }
  function board() {
    const cols = columns(mailboxState()), grid = h('div', 'board');
    for (const turn of ['yours', 'theirs', 'settled']) {
      const col = h('section', 'col');
      col.dataset.turn = turn;
      col.append(h('h3', null, `${t(`mailbox.${turn}`)} ${cols[turn].length}`));
      if (cols[turn].length) col.append(...cols[turn].map(card)); else col.append(quiet(t('mailbox.empty')));
      grid.append(col);
    }
    return grid;
  }
  // The conversation as messages: the opening post first, then the comments oldest first, each a card with its author's
  // initial, name and time. The viewer's own (th.viewer, the gh login, any case) sit on the right; without a viewer the
  // opener's author sits on the left and the others on the right. Each author keeps one tint, by first appearance.
  function messages(th) {
    const list = h('div', 'msgs'), tints = new Map();
    const fold = s => (s ?? '').toLowerCase(), viewer = fold(th.viewer), opener = fold(th.author);
    const all = [{ author: th.author, at: th.at, body: th.body, opener: true }, ...[...(th.comments ?? [])].sort(byTime)];
    for (const m of all) {
      const who = fold(m.author), mine = !!viewer && who === viewer;
      if (!tints.has(who)) tints.set(who, tints.size % 3);
      const box = h('article', `msg ${(viewer ? mine : who !== opener) ? 'right' : 'left'}${mine ? ' mine' : ''}${m.opener ? ' opener' : ''}`);
      box.dataset.tint = String(tints.get(who));
      const head = h('p', 'who'), name = m.author ?? '';
      const badge = h('span', 'badge', (name.match(/[\p{L}\p{N}]/u)?.[0] ?? '?').toUpperCase());
      badge.setAttribute('aria-hidden', 'true');
      head.append(badge, h('span', 'name', name), stamp(m.at));
      box.append(head, md(m.body ?? ''));
      list.append(box);
    }
    return list;
  }
  async function openThread(c) {
    const my = ++seq;
    detail = { loading: true };
    body.replaceChildren(backBar(), quiet(c.title, 'quiet loading'));
    let th;
    try { th = await invoke('mailbox_thread', { number: c.number }); } catch (e) {
      if (my !== seq) return;
      detail = { error: true };
      body.replaceChildren(backBar(), quiet(String(e?.message ?? e), 'quiet err'));
      return;
    }
    if (my !== seq) return;
    detail = { thread: c.number };
    const view = h('div', 'thread'), bar = backBar(), gh = h('button', 'gh', t('mailbox.openGithub'));
    gh.type = 'button';
    gh.onclick = () => openUrl(c.url);
    bar.append(gh);
    const title = h('h3', 'title', th.title ?? c.title);
    view.append(bar, title, h('p', 'meta', `#${c.number}`), messages(th));
    body.replaceChildren(view);
    body.scrollTop = 0;
  }

  // ---- the archive
  const ordered = files => [...files].sort((a, b) => (a.year < b.year ? 1 : a.year > b.year ? -1 : b.number - a.number));
  const nameOf = f => f.title || f.path.split('/').pop();
  function fileRow(f) {
    const b = h('button', 'file');
    b.type = 'button'; b.dataset.number = String(f.number); b.title = nameOf(f);
    b.append(h('span', 'subject', nameOf(f)), h('span', 'num', `#${f.number}`));
    b.onclick = () => openFile(f);
    return b;
  }
  function years(list) {
    const q = filter.trim().toLowerCase(), keep = ordered(list).filter(f => !q || nameOf(f).toLowerCase().includes(q));
    if (!keep.length) return [quiet(t('mailbox.empty'))];
    const out = [];
    for (const f of keep) {
      if (out.at(-1)?.dataset.year !== f.year) { const y = h('section', 'year'); y.dataset.year = f.year; y.append(h('h3', null, f.year)); out.push(y); }
      out.at(-1).append(fileRow(f));
    }
    return out;
  }
  function archive() {
    const box = h('div', 'archive'), input = h('input', 'filter'), list = h('div', 'files');
    input.type = 'text'; input.value = filter; input.placeholder = t('mailbox.filter'); input.setAttribute('aria-label', t('mailbox.filter'));
    input.setAttribute('spellcheck', 'false'); input.setAttribute('autocomplete', 'off');
    const fill = () => list.replaceChildren(...years(mailboxState()?.archive ?? []));
    input.oninput = () => { filter = input.value; fill(); };
    refill = fill;
    fill();
    box.append(input, list);
    return box;
  }
  async function openFile(f) {
    const my = ++seq;
    detail = { loading: true };
    body.replaceChildren(backBar(), quiet(nameOf(f), 'quiet loading'));
    let text;
    try { text = await invoke('mailbox_archive_file', { path: f.path }); } catch (e) {
      if (my !== seq) return;
      detail = { error: true };
      body.replaceChildren(backBar(), quiet(String(e?.message ?? e), 'quiet err'));
      return;
    }
    if (my !== seq) return;
    detail = { file: f.path };
    body.replaceChildren(backBar(), md(text ?? ''));
    body.scrollTop = 0;
  }

  // The one way out: the backend re-checks the address (repo, characters, no dot segments) and opens it, or refuses.
  // A refusal or failure is shown, as text, above the body.
  const note = h('p', 'quiet err open-err');
  note.hidden = true; note.setAttribute('role', 'alert');
  tabs.after(note);
  const openUrl = url => {
    note.hidden = true;
    invoke('mailbox_open', { url }).catch(e => { note.textContent = String(e?.message ?? e); note.hidden = false; });
  };
  // A click, a middle click or a drag of a link never reaches the webview's own handling: the href goes to mailbox_open alone.
  // auxclick fires for the right button too: that one is stopped and opens nothing.
  const link = e => e.target.closest?.('a[data-open]');
  const follow = e => {
    const a = link(e);
    if (!a) return;
    e.preventDefault();
    if (e.type === 'dragstart' || (e.type === 'auxclick' && e.button !== 1)) return;
    const href = a.getAttribute('href');
    if (href) openUrl(href);
  };
  for (const type of ['click', 'auxclick', 'dragstart']) body.addEventListener(type, follow);

  function draw() {
    mark();
    note.hidden = true;
    if (detail) return;
    refill = null;
    body.replaceChildren(tab === 'board' ? board() : archive());
  }
  function show(name) {
    tab = TABS.includes(name) ? name : 'board';
    detail = null; seq++;
    draw();
    body.scrollTop = 0;
  }

  let want = 'board';
  const { isOpen } = panel(root, [counter], { onOpen: () => { show(want); want = 'board'; }, onClosed: () => { detail = null; seq++; } });
  const toggle = counter.onclick; // panel's own click on the header counter: open or roll up, focus back to it
  api = {
    open(name) {
      if (isOpen() && root.classList.contains('open')) return show(name);
      want = name;
      toggle();
    },
    close: () => root.querySelector('.close').click(),
  };
  onHeaderClick(() => openMailbox('board'));
  // a poll redraws the board and the list, never the thread or file being read
  onMailbox(() => { if (!isOpen() || detail) return; if (tab === 'archive' && refill) refill(); else draw(); });
  onTheme(() => { if (isOpen()) { detail ? mark() : draw(); } });
}
