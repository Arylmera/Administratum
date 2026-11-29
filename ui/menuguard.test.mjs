// The release-only context-menu guard of the main webview (src-tauri/src/menuguard.js), run against a fake DOM.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src-tauri/src/menuguard.js', import.meta.url), 'utf8');

class Element {
  // `matches`: the selectors of `closest` this element answers to (one per kind the guard asks about)
  constructor(matches, parent = null) { this.m = matches; this.parentElement = parent; }
  closest(sel) {
    for (let e = this; e; e = e.parentElement) if (e.m.some((k) => sel.includes(k))) return e;
    return null;
  }
}
const text = (parent) => ({ parentElement: parent }); // a text node: not an Element

function run(selection) {
  let handler;
  const document = { addEventListener: (type, fn, capture) => { assert.equal(type, 'contextmenu'); assert.equal(capture, true); handler = fn; } };
  const window = { getSelection: () => selection };
  new Function('document', 'window', 'Element', src)(document, window, Element);
  return (target) => {
    let prevented = false;
    handler({ target, preventDefault: () => { prevented = true; } });
    return prevented ? 'suppressed' : 'native';
  };
}

const body = new Element([]);
const link = new Element(['a[href]'], body);
const inLink = new Element([], link);
const input = new Element(['input'], body);
const editor = new Element(['[contenteditable]'], body);
const para = new Element([], body);

const none = run('');
assert.equal(none(para), 'suppressed', 'plain page, nothing selected');
assert.equal(none(link), 'suppressed', 'a link');
assert.equal(none(inLink), 'suppressed', 'inside a link');
assert.equal(none(text(link)), 'suppressed', 'a text node of a link');
assert.equal(none(input), 'native', 'a field keeps paste');
assert.equal(none(editor), 'native', 'an editable keeps paste');
assert.equal(none(null), 'suppressed', 'no target');

const sel = run('copy me');
assert.equal(sel(para), 'native', 'a selection keeps copy');
assert.equal(sel(text(para)), 'native', 'a selection, on its text node');
assert.equal(sel(link), 'suppressed', 'a link inside a selection: still no link menu');
assert.equal(run('   ')(para), 'suppressed', 'a blank selection is no selection');
console.log('menuguard ok');
