// The Administratum panel in Orca's right sidebar, an HTML frame in Administratum's own look (spec
// docs/superpowers/specs/2026-12-06-orca-panel-design.md, O12). What it shows is src/panelview.mjs; when it asks is
// src/panelpoll.mjs; this file only lays the view out. Every string reaches the page through textContent or an
// attribute, never as markup (panel.test.mjs refuses innerHTML and its kin), and the palette only through
// style.setProperty on custom properties the worker already checked.
import { view } from '../src/panelview.mjs';
import { createPoller } from '../src/panelpoll.mjs';
import { createActs } from '../src/panelacts.mjs';

function el(doc, tag, cls, text) {
  const e = doc.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function heading(doc, id, title, seal) {
  const h = el(doc, 'h2', 'head');
  h.setAttribute('id', id);
  h.append(el(doc, 'span', 'title', title));
  if (seal) h.append(seal);
  h.append(el(doc, 'span', 'rod'));
  return h;
}

function section(doc, id, cls, children) {
  const s = el(doc, 'section', cls);
  s.setAttribute('aria-labelledby', id);
  s.append(...children);
  return s;
}

/** A button that acts (actions spec): its label, its key (the focus follows it across a redraw), its section's heading
 *  as the focus's home; busy, it says so and ignores clicks, but keeps the focus (never `disabled`, F81). */
function action(doc, b, home, act) {
  const btn = el(doc, 'button', b.confirming ? 'act confirming' : 'act', b.label);
  btn.setAttribute('type', 'button');
  btn.setAttribute('data-key', b.key);
  btn.setAttribute('data-home', home);
  if (b.busy) { btn.setAttribute('aria-disabled', 'true'); btn.setAttribute('aria-busy', 'true'); }
  btn.addEventListener('click', () => { if (!b.busy) act(b); });
  return btn;
}

/** A failed act's line under its section, or nothing. */
function failed(doc, text) {
  return text ? [el(doc, 'p', 'act-err', text)] : [];
}

function more(doc, n) {
  return el(doc, 'li', 'more', `+ ${n} more`);
}

/** A count beside a heading: the number shown, and for a screen reader a space before it and a word after (F86). */
function count(doc, cls, n, word) {
  const c = el(doc, 'span', cls);
  c.append(el(doc, 'span', 'sr', ' '), el(doc, 'span', 'n', String(n)));
  if (word) c.append(el(doc, 'span', 'sr', ` ${word}`));
  return c;
}

function petitions(doc, p, focus) {
  const seal = p.count > 0 ? count(doc, p.urgent ? 'seal urgent' : 'seal', p.count, 'waiting') : null;
  const body = [];
  if (p.rows.length === 0) body.push(el(doc, 'p', 'empty', p.empty));
  else {
    const ul = el(doc, 'ul', 'list');
    for (const r of p.rows) {
      const li = el(doc, 'li');
      const card = el(doc, r.terminalId ? 'button' : 'div', 'petition');
      card.setAttribute('data-key', r.key);
      card.setAttribute('data-home', 'h-petitions');
      const q = el(doc, 'span', 'q', r.question);
      q.setAttribute('title', r.question); // the whole question, when three lines cut it (F71)
      card.append(q);
      const meta = el(doc, 'span', 'meta');
      const who = el(doc, 'span', 'who', r.who);
      who.setAttribute('title', r.who);
      meta.append(who);
      if (r.agent) meta.append(el(doc, 'span', 'agent', r.agent)); // apart, so the name gives way first (F71)
      if (r.ago) meta.append(el(doc, 'span', 'ago', r.ago));
      card.append(meta);
      if (r.terminalId) {
        card.setAttribute('type', 'button');
        card.setAttribute('aria-label', `${[r.question, r.who, r.agent, r.ago].filter(Boolean).join(', ')}. Go to its terminal.`); // F85
        card.addEventListener('click', () => focus(r.terminalId));
      }
      li.append(card);
      ul.append(li);
    }
    if (p.more) ul.append(more(doc, p.more));
    body.push(ul);
  }
  return section(doc, 'h-petitions', p.urgent ? 'petitions urgent' : 'petitions', [heading(doc, 'h-petitions', p.title, seal), ...body]);
}

function outside(doc, o, act) {
  const body = [];
  if (o.rows.length === 0) body.push(el(doc, 'p', 'empty', o.empty));
  else {
    const ul = el(doc, 'ul', 'list');
    for (const r of o.rows) {
      const li = el(doc, 'li', 'plaque');
      li.setAttribute('data-key', r.key);
      const top = el(doc, 'span', 'top');
      const who = el(doc, 'span', 'who', r.who);
      who.setAttribute('title', r.who);
      top.append(who);
      if (r.ago) top.append(el(doc, 'span', 'ago', r.ago));
      li.append(top, el(doc, 'span', 'meta', [r.agent, r.status, r.title].filter(Boolean).join(' · ')));
      if (r.open) li.append(action(doc, r.open, 'h-outside', act));
      ul.append(li);
    }
    if (o.more) ul.append(more(doc, o.more));
    body.push(ul);
  }
  const seal = o.count > 0 ? count(doc, 'tally', o.count, null) : null;
  return section(doc, 'h-outside', 'outside', [heading(doc, 'h-outside', o.title, seal), ...body, ...failed(doc, o.error)]);
}

/** The departments' main CI lamps (D32): a lamp, its state in words, the failed check, a button to its checks page. */
function forge(doc, f, act) {
  const ul = el(doc, 'ul', 'list');
  for (const r of f.rows) {
    const li = el(doc, 'li', `lamp ${r.state ?? 'unknown'}`); // no data-key: its button holds the key (F81)
    const top = el(doc, 'span', 'top');
    const dept = el(doc, 'span', 'dept', r.dept);
    dept.setAttribute('title', r.dept);
    top.append(el(doc, 'span', 'bulb'), dept, el(doc, 'span', 'state', r.word));
    li.append(top);
    if (r.failed) li.append(el(doc, 'span', 'meta', r.failed));
    if (r.open) li.append(action(doc, r.open, 'h-forge', act));
    ul.append(li);
  }
  if (f.more) ul.append(more(doc, f.more));
  return section(doc, 'h-forge', 'forge', [heading(doc, 'h-forge', f.title, null), ul, ...failed(doc, f.error)]);
}

function status(doc, s, act) {
  const dl = el(doc, 'dl', 'ledger');
  for (const i of s.items) {
    const dd = el(doc, 'dd', i.lit ? 'lit' : null);
    dd.append(el(doc, 'span', 'value', i.value));
    if (i.action) dd.append(action(doc, i.action, 'h-status', act));
    dl.append(el(doc, 'dt', null, i.label), dd);
  }
  return section(doc, 'h-status', 'status', [heading(doc, 'h-status', s.title, null), dl, ...failed(doc, s.error)]);
}

function footer(doc, f) {
  const foot = el(doc, 'footer', 'foot');
  if (f.stale) foot.append(el(doc, 'p', 'stale', f.stale)); // announced by the live region (F82)
  foot.append(el(doc, 'p', 'version', f.version));
  return foot;
}

function note(doc, n) {
  const box = el(doc, 'section', `note ${n.kind}`); // announced by the live region (F82)
  const text = el(doc, 'p', 'note-text', n.text);
  if (n.path) text.append(el(doc, 'span', 'sr', ' '), el(doc, 'span', 'path', n.path)); // never broken (F75)
  box.append(el(doc, 'h2', 'note-title', n.title), text);
  return box;
}

function find(node, attr, value) {
  if (node.getAttribute?.(attr) === value) return node;
  for (const c of node.children ?? []) {
    const f = find(c, attr, value);
    if (f) return f;
  }
  return null;
}

/** What the live region says for a view: a note, or the stale line; nothing otherwise. */
const said = (v) => (v.note ? `${v.note.title}. ${v.note.text}${v.note.path ? ` ${v.note.path}` : ''}` : [v.status.error, v.outside.error, v.forge?.error, v.footer.stale].find(Boolean) ?? '');

/**
 * The layout of a view into `root`. deps: { focus(terminalId), act?(button), live? } (live: a status node that stays in the page,
 * so a change is announced, F82). Keeps the keyboard focus on the same row, without a scroll jump; a row that left
 * hands it to its section's heading (F81).
 */
export function createRender(doc, root, deps) {
  let applied = [];
  let announced = '';
  return function render(v) {
    const style = doc.documentElement.style;
    for (const k of applied) style.removeProperty(k);
    applied = Object.keys(v.palette);
    for (const [k, c] of Object.entries(v.palette)) style.setProperty(k, c);
    const keep = doc.activeElement?.getAttribute?.('data-key') ?? null;
    const home = keep && find(root, 'data-key', keep) ? find(root, 'data-key', keep).getAttribute('data-home') : null;
    const img = el(doc, 'img', 'banner');
    img.setAttribute('src', `../${v.banner}`);
    img.setAttribute('alt', '');
    const parts = [img];
    if (v.note) parts.push(note(doc, v.note));
    else {
      const act = deps.act ?? (() => {});
      parts.push(petitions(doc, v.petitions, deps.focus), outside(doc, v.outside, act));
      if (v.forge) parts.push(forge(doc, v.forge, act));
      parts.push(status(doc, v.status, act), footer(doc, v.footer));
    }
    root.replaceChildren(...parts);
    if (home) {
      let target = find(root, 'data-key', keep);
      if (target && target.getAttribute('type') !== 'button') target = null; // no terminal or button now: not focusable
      if (!target) {
        target = find(root, 'id', home);
        target?.setAttribute('tabindex', '-1');
      }
      target?.focus?.({ preventScroll: true });
    }
    const words = said(v);
    if (deps.live && words !== announced) { announced = words; deps.live.textContent = words; }
  };
}

// In Orca's frame: poll while the page lives (Orca closes it while the tab is hidden), draw what changed.
if (globalThis.orca?.plugin && globalThis.document) {
  let poller = null;
  let shown = null; // the last answer, drawn again when the buttons' state changes
  let last = '';
  const draw = () => {
    if (!shown) return;
    const v = view(shown, Date.now(), acts.state());
    const key = JSON.stringify(v);
    if (key !== last) { render(v); last = key; } // nothing new, nothing redrawn (F61); a failed draw is tried again (F80)
  };
  // The buttons' state (actions spec D29, D33): kept here, fed to view(), redrawn when it changes.
  const acts = createActs({
    request: (body) => orca.plugin.request('adm.act', body),
    now: () => Date.now(),
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (t) => clearTimeout(t),
    redraw: () => draw(),
    poll: () => poller?.now(),
  });
  const render = createRender(document, document.getElementById('app'), {
    live: document.getElementById('live'),
    act: (button) => { void acts.click(button); },
    // A focus that did not happen means the list is out of date: ask again at once (F58).
    focus: async (terminalId) => {
      let ok = false;
      try { ok = (await orca.plugin.request('adm.focus', { terminalId }))?.focused === true; } catch { ok = false; }
      if (!ok) poller?.now();
    },
  });
  poller = createPoller({
    request: () => orca.plugin.request('adm.summary'),
    onAnswer: (answer) => {
      acts.seen(answer);
      shown = answer;
      draw();
    },
    onError: (e) => console.error('Administratum panel:', e),
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (t) => clearTimeout(t),
  });
  poller.start();
  addEventListener('pagehide', () => poller.stop());
}
