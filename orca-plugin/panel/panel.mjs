// The Administratum panel in Orca's right sidebar, an HTML frame in Administratum's own look (spec
// docs/superpowers/specs/2026-12-06-orca-panel-design.md, O12). What it shows is src/panelview.mjs; when it asks is
// src/panelpoll.mjs; this file only lays the view out. Every string reaches the page through textContent or an
// attribute, never as markup (panel.test.mjs refuses innerHTML and its kin), and the palette only through
// style.setProperty on custom properties the worker already checked.
import { view } from '../src/panelview.mjs';
import { createPoller } from '../src/panelpoll.mjs';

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

function more(doc, n) {
  return el(doc, 'li', 'more', `+ ${n} more`);
}

function petitions(doc, p, focus) {
  let seal = null;
  if (p.count > 0) {
    seal = el(doc, 'span', p.urgent ? 'seal urgent' : 'seal', String(p.count));
    seal.setAttribute('aria-label', `${p.count} waiting`);
  }
  const body = [];
  if (p.rows.length === 0) body.push(el(doc, 'p', 'empty', p.empty));
  else {
    const ul = el(doc, 'ul', 'list');
    for (const r of p.rows) {
      const li = el(doc, 'li');
      const card = el(doc, r.terminalId ? 'button' : 'div', 'petition');
      card.setAttribute('data-key', r.key);
      card.append(el(doc, 'span', 'q', r.question));
      const meta = el(doc, 'span', 'meta');
      meta.append(el(doc, 'span', 'who', [r.who, r.agent].filter(Boolean).join(' · ')));
      if (r.ago) meta.append(el(doc, 'span', 'ago', r.ago));
      card.append(meta);
      if (r.terminalId) {
        card.setAttribute('type', 'button');
        card.setAttribute('title', 'Go to its terminal');
        card.setAttribute('aria-label', `${r.question} ${r.who}. Go to its terminal.`);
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

function outside(doc, o) {
  const body = [];
  if (o.rows.length === 0) body.push(el(doc, 'p', 'empty', o.empty));
  else {
    const ul = el(doc, 'ul', 'list');
    for (const r of o.rows) {
      const li = el(doc, 'li', 'plaque');
      li.setAttribute('data-key', r.key);
      const top = el(doc, 'span', 'top');
      top.append(el(doc, 'span', 'who', r.who));
      if (r.ago) top.append(el(doc, 'span', 'ago', r.ago));
      li.append(top, el(doc, 'span', 'meta', [r.agent, r.status, r.title].filter(Boolean).join(' · ')));
      ul.append(li);
    }
    if (o.more) ul.append(more(doc, o.more));
    body.push(ul);
  }
  const seal = o.count > 0 ? el(doc, 'span', 'tally', String(o.count)) : null;
  return section(doc, 'h-outside', 'outside', [heading(doc, 'h-outside', o.title, seal), ...body]);
}

function status(doc, s) {
  const dl = el(doc, 'dl', 'ledger');
  for (const i of s.items) dl.append(el(doc, 'dt', null, i.label), el(doc, 'dd', i.lit ? 'lit' : null, i.value));
  return section(doc, 'h-status', 'status', [heading(doc, 'h-status', s.title, null), dl]);
}

function footer(doc, f) {
  const foot = el(doc, 'footer', 'foot');
  if (f.stale) {
    const stale = el(doc, 'p', 'stale', f.stale);
    stale.setAttribute('role', 'status');
    foot.append(stale);
  }
  foot.append(el(doc, 'p', 'version', f.version));
  return foot;
}

function note(doc, n) {
  const box = el(doc, 'section', `note ${n.kind}`);
  box.setAttribute('role', 'status');
  box.append(el(doc, 'h2', 'note-title', n.title), el(doc, 'p', 'note-text', n.text));
  return box;
}

function find(node, key) {
  if (node.getAttribute?.('data-key') === key) return node;
  for (const c of node.children ?? []) {
    const f = find(c, key);
    if (f) return f;
  }
  return null;
}

/** The layout of a view into `root`. deps: { focus(terminalId) }. Keeps the keyboard focus on the same row. */
export function createRender(doc, root, deps) {
  let applied = [];
  return function render(v) {
    const style = doc.documentElement.style;
    for (const k of applied) style.removeProperty(k);
    applied = Object.keys(v.palette);
    for (const [k, c] of Object.entries(v.palette)) style.setProperty(k, c);
    const keep = doc.activeElement?.getAttribute?.('data-key') ?? null;
    const img = el(doc, 'img', 'banner');
    img.setAttribute('src', `../${v.banner}`);
    img.setAttribute('alt', '');
    const parts = [img];
    if (v.note) parts.push(note(doc, v.note));
    else parts.push(petitions(doc, v.petitions, deps.focus), outside(doc, v.outside), status(doc, v.status), footer(doc, v.footer));
    root.replaceChildren(...parts);
    if (keep) find(root, keep)?.focus?.();
  };
}

// In Orca's frame: poll while the page lives (Orca closes it while the tab is hidden), draw what changed.
if (globalThis.orca?.plugin && globalThis.document) {
  let poller = null;
  const render = createRender(document, document.getElementById('app'), {
    // A focus that did not happen means the list is out of date: ask again at once (F58).
    focus: async (terminalId) => {
      let ok = false;
      try { ok = (await orca.plugin.request('adm.focus', { terminalId }))?.focused === true; } catch { ok = false; }
      if (!ok) poller?.now();
    },
  });
  let last = '';
  poller = createPoller({
    request: () => orca.plugin.request('adm.summary'),
    onAnswer: (answer) => {
      const v = view(answer, Date.now());
      const key = JSON.stringify(v);
      if (key !== last) { last = key; render(v); } // nothing new, nothing redrawn (F61)
    },
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (t) => clearTimeout(t),
  });
  poller.start();
  addEventListener('pagehide', () => poller.stop());
}
