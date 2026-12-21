// The panel's page (panel/panel.mjs, panel/panel.css): its layout on a minimal fake DOM, untrusted text kept as text,
// the keyboard focus kept across a redraw, a click that focuses a terminal, the palette set and reset; no markup API
// anywhere in the page's code; the CSS's default colours are Ordo Administratum's own (ui/css/base.css). Plain node.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { summaryOf } from './src/protocol.mjs';
import { view } from './src/panelview.mjs';
import { createRender } from './panel/panel.mjs';

class Node {
  constructor(doc, tag) { this.doc = doc; this.tag = tag; this.children = []; this.attrs = {}; this.on = {}; this.className = ''; this._text = ''; }
  set textContent(t) { this._text = String(t); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  append(...n) { this.children.push(...n); }
  replaceChildren(...n) { this.children = n; }
  addEventListener(t, f) { this.on[t] = f; }
  focus(opts) { this.doc.activeElement = this; this.doc.focusOpts = opts; }
  click() { this.on.click?.(); }
}
function fakeDoc() {
  const props = new Map();
  const doc = {
    activeElement: null,
    createElement: (tag) => new Node(doc, tag),
    documentElement: { style: { setProperty: (k, v) => props.set(k, v), removeProperty: (k) => props.delete(k) } },
    props,
  };
  return doc;
}
const all = (n) => [n, ...n.children.flatMap(all)];
const byClass = (root, c) => all(root).filter((n) => n.className.split(' ').includes(c));

const summary = summaryOf(JSON.parse(readFileSync(new URL('fixtures/protocol/summary.json', import.meta.url), 'utf8')));
const NOW = summary.at + 60_000;

// The layout: banner, petitions (a button per terminal), outside, status, footer; the palette on :root.
{
  const doc = fakeDoc(), root = doc.createElement('main'), focused = [], live = doc.createElement('div');
  const render = createRender(doc, root, { focus: (t) => focused.push(t), live });
  render(view({ state: 'ok', summary: { ...summary, at: NOW, actions: [], silencedUntil: null, ci: [] } }, NOW)); // read only: the buttons have a test of their own
  assert.deepEqual(root.children.map((n) => n.tag), ['img', 'section', 'section', 'section', 'footer']);
  assert.equal(root.children[0].getAttribute('src'), '../assets/banners/tier2.png');
  assert.equal(root.children[0].getAttribute('alt'), '', 'the banner is decoration');
  const [card] = byClass(root, 'petition');
  assert.equal(card.tag, 'button');
  assert.equal(card.getAttribute('type'), 'button');
  assert.match(card.getAttribute('aria-label'), /^Allow Bash: cargo test\?, adm-7 · Administratum, Claude Code, [^,]+\. Go to its terminal\.$/, 'agent and time too (F85)');
  assert.equal(byClass(card, 'agent')[0].textContent, 'Claude Code', 'the agent apart, never cut (F71)');
  assert.equal(byClass(card, 'q')[0].getAttribute('title'), 'Allow Bash: cargo test?', 'the whole question on hover (F71)');
  card.click();
  assert.deepEqual(focused, [summary.petitions[0].terminalId]);
  const head = all(root).find((n) => n.getAttribute('id') === 'h-petitions');
  assert.equal(head.textContent, 'Petitions 1 waiting', 'the heading reads with a space and a word (F86)');
  assert.equal(byClass(root, 'seal')[0].getAttribute('aria-label'), null);
  assert.equal(byClass(root, 'plaque').length, 2);
  assert.deepEqual(byClass(root, 'ledger')[0].children.map((n) => n.textContent), ['Night Vigil', 'off', 'Quiet hours', 'off']);
  assert.equal(byClass(root, 'version')[0].textContent, 'Administratum 0.20.0');
  assert.deepEqual([...doc.props], [['--bg', '#060404']]);
  // The next view's palette replaces this one: a key it lacks is removed, so the CSS default shows again.
  render(view({ state: 'offline' }, NOW));
  assert.deepEqual([...doc.props], []);
  assert.deepEqual(root.children.map((n) => n.tag), ['img', 'section']);
  assert.equal(byClass(root, 'note')[0].getAttribute('role'), null, 'a fresh node is no live region (F82)');
  assert.equal(live.textContent, 'Administratum is not running. Start it: this panel follows by itself.');
  render(view({ state: 'plugin-old' }, NOW));
  assert.equal(byClass(root, 'path')[0].textContent, 'Settings > System > Orca plugin', 'a path of its own (F75)');
}

// Untrusted text stays text: markup in a question is never an element.
{
  const doc = fakeDoc(), root = doc.createElement('main');
  const evil = '<img src=x onerror=alert(1)>';
  createRender(doc, root, { focus: () => {} })(view({ state: 'ok', summary: { ...summary, at: NOW, petitions: [{ ...summary.petitions[0], asks: evil, terminalId: null }] } }, NOW));
  const [card] = byClass(root, 'petition');
  assert.equal(card.tag, 'div', 'no terminal: not a button');
  assert.equal(byClass(card, 'q')[0].textContent, evil);
  assert.equal(all(root).filter((n) => n.tag === 'img').length, 1, 'only the banner');
}

// The keyboard focus stays on the same row across a redraw.
{
  const doc = fakeDoc(), root = doc.createElement('main');
  const render = createRender(doc, root, { focus: () => {} });
  const two = { ...summary, at: NOW, petitions: [summary.petitions[0], { ...summary.petitions[0], name: 'adm-8', terminalId: 'term_00000000-0000-4000-8000-000000000002' }] };
  render(view({ state: 'ok', summary: two }, NOW));
  byClass(root, 'petition')[1].focus();
  render(view({ state: 'ok', summary: { ...two, petitions: [two.petitions[1]] } }, NOW));
  assert.equal(doc.activeElement.getAttribute('data-key'), 't:term_00000000-0000-4000-8000-000000000002');
  assert.ok(all(root).includes(doc.activeElement), 'the new row holds the focus');
  assert.deepEqual(doc.focusOpts, { preventScroll: true }, 'without a scroll jump (F81)');
  // The row gone: the focus goes to its section's heading, not to the page (F81).
  render(view({ state: 'ok', summary: { ...two, petitions: [] } }, NOW));
  assert.equal(doc.activeElement.getAttribute('id'), 'h-petitions');
  assert.equal(doc.activeElement.getAttribute('tabindex'), '-1');
  // Focus outside the panel's rows is never taken.
  doc.activeElement = null;
  render(view({ state: 'ok', summary: two }, NOW));
  assert.equal(doc.activeElement, null);
}

// The buttons (actions spec): none for a read-only app; with acts, a button beside each line it acts on, a click hands
// the button to `act`, a busy one ignores clicks and keeps the focus; the Forge sits before the Status; a failed act's
// line is under its section and is announced.
{
  const ro = { ...summary, at: NOW, actions: [], silencedUntil: null, ci: [] };
  const doc = fakeDoc(), root = doc.createElement('main'), acted = [], live = doc.createElement('div');
  const render = createRender(doc, root, { focus: () => {}, act: (b) => acted.push(b), live });
  render(view({ state: 'ok', summary: ro }, NOW));
  assert.equal(byClass(root, 'act').length, 0, 'read only: no button');
  assert.deepEqual(root.children.map((n) => n.className), ['banner', 'petitions', 'outside', 'status', 'foot'], 'no lamps: no Forge');
  render(view({ state: 'ok', summary: { ...summary, at: NOW } }, NOW));
  assert.deepEqual(root.children.map((n) => n.className), ['banner', 'petitions', 'outside', 'forge', 'status', 'foot']);
  const buttons = byClass(root, 'act');
  assert.deepEqual(buttons.map((b) => [b.tag, b.getAttribute('type'), b.getAttribute('data-key'), b.textContent]), [
    ['button', 'button', 'open:session_01abc', 'Open'],
    ['button', 'button', 'ci:Administratum', 'Checks'],
    ['button', 'button', 'vigil', 'Arm…'],
    ['button', 'button', 'silence', 'Lift the silence'],
  ]);
  assert.deepEqual(byClass(root, 'lamp').map((n) => n.className), ['lamp fail']);
  assert.equal(byClass(root, 'lamp')[0].getAttribute('data-key'), null, 'the lamp leaves the key to its button');
  buttons[2].click();
  assert.deepEqual(acted.map((b) => b.key), ['vigil']);
  // Busy: says so, ignores a click, keeps the focus across the redraw (never disabled).
  const busy = view({ state: 'ok', summary: { ...summary, at: NOW } }, NOW, { busy: 'silence' });
  byClass(root, 'act')[3].focus();
  render(busy);
  const b = byClass(root, 'act')[3];
  assert.deepEqual([b.getAttribute('aria-busy'), b.getAttribute('aria-disabled'), b.getAttribute('disabled')], ['true', 'true', null]);
  assert.equal(doc.activeElement, b, 'the focus stays on the busy button');
  b.click();
  assert.equal(acted.length, 1, 'a busy button does nothing');
  // The Vigil's second click looks like what it does.
  render(view({ state: 'ok', summary: { ...summary, at: NOW } }, NOW, { confirm: 'vigil' }));
  assert.deepEqual(byClass(root, 'confirming').map((n) => n.textContent), ['Confirm: shut down after the vigil']);
  // A failed act: its line under the Forge, said by the live region.
  render(view({ state: 'ok', summary: { ...summary, at: NOW } }, NOW, { error: { where: 'forge', text: 'It did not work.' } }));
  const forge = root.children[3];
  assert.equal(byClass(forge, 'act-err')[0].textContent, 'It did not work.');
  assert.equal(live.textContent, 'It did not work.');
}

// Every name the panel asks the worker for has a handler there, and the reverse: a typo on either side would only show
// in Orca, as "Administratum did not answer" (worker.test.ts runs under `orca plugin test`, not in CI).
{
  const names = (f, re) => [...readFileSync(new URL(f, import.meta.url), 'utf8').matchAll(re)].map((m) => m[1]).sort();
  const asked = [...new Set(names('panel/panel.mjs', /orca\.plugin\.request\('([^']+)'/g))];
  const handled = names('src/worker.ts', /orca\.panels\.handle\('([^']+)'/g);
  assert.deepEqual(asked, ['adm.act', 'adm.focus', 'adm.summary'], 'the panel asks for these');
  assert.deepEqual(handled, asked, 'the worker handles exactly what the panel asks for');
}

// No markup API in the page's code.
for (const f of ['panel/panel.mjs', 'src/panelview.mjs', 'src/panelpoll.mjs', 'src/panelacts.mjs']) {
  const code = readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/.test(code), `${f} uses a markup API`);
}

// panel.css's defaults are Ordo Administratum's: each colour it sets in :root equals ui/css/base.css's (var() resolved).
{
  const vars = (css) => {
    const out = {};
    for (const block of css.match(/:root\s*\{[^}]*\}/g) ?? []) for (const [, k, v] of block.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) out[k] = v.trim();
    return out;
  };
  const base = vars(readFileSync(new URL('../ui/css/base.css', import.meta.url), 'utf8'));
  const resolved = (v) => { const m = /^var\((--[a-z0-9-]+)\)$/.exec(v); return m ? resolved(base[m[1]]) : v; };
  const mine = vars(readFileSync(new URL('panel/panel.css', import.meta.url), 'utf8'));
  let n = 0;
  for (const [k, v] of Object.entries(mine)) {
    if (k === '--body') continue; // the panel's own: its text font
    assert.equal(v, resolved(base[k]), `${k} in panel.css is not base.css's`);
    n += 1;
  }
  assert.ok(n >= 30, `the defaults were found (${n})`);
}

console.log('orca-plugin panel: ok');
