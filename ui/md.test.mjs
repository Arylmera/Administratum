import assert from 'node:assert/strict';
import { renderMd } from './md.js';

const R = 'Arylmera/Synedrium';
const md = t => renderMd(t, R);
// a rendered page may carry only tags the renderer writes itself
const TAGS = new Set(['h1', 'h2', 'h3', 'p', 'strong', 'em', 'code', 'pre', 'ul', 'ol', 'li', 'a', 'br']);
const tagsOf = h => [...h.matchAll(/<\/?([A-Za-z][A-Za-z0-9]*)/g)].map(m => m[1].toLowerCase());
const onlyOwnTags = h => tagsOf(h).every(x => TAGS.has(x));

// the subset
assert.equal(md('# A'), '<h1>A</h1>');
assert.equal(md('## B'), '<h2>B</h2>');
assert.equal(md('### C'), '<h3>C</h3>');
assert.equal(md('one\n\ntwo'), '<p>one</p><p>two</p>');
assert.equal(md('a **b** c'), '<p>a <strong>b</strong> c</p>');
assert.equal(md('a *i* c'), '<p>a <em>i</em> c</p>');
assert.equal(md('a `c` d'), '<p>a <code>c</code> d</p>');
assert.equal(md('```\nx\ny\n```'), '<pre><code>x\ny</code></pre>');
assert.equal(md('- a\n- b'), '<ul><li>a</li><li>b</li></ul>');
assert.equal(md('1. a\n2. b'), '<ol><li>a</li><li>b</li></ol>');
assert.equal(md('2 * 3 * 4'), '<p>2 * 3 * 4</p>');
assert.equal(md('a\r\nb'), '<p>a<br>b</p>');
assert.equal(md(''), '');

// md_escapes_html_and_foreign_links
const s = md('<script>x</script>');
assert.ok(!s.includes('<script') && s.includes('&lt;script&gt;'));
const img = md('<img src=x onerror=y>');
assert.ok(!img.includes('<img') && onlyOwnTags(img) && img.includes('&lt;img'));
// entities stay visible as text: double-escaped
assert.equal(md('&lt;script&gt;'), '<p>&amp;lt;script&amp;gt;</p>');

for (const bad of ['javascript:alert(1)', 'https://evil.com', 'https://github.com/other/repo',
  `https://github.com/${R}.evil.com/`, `https://github.com/${R}@evil.com`, `https://github.com/${R}`,
  `https://github.com/${R}/../../x`, `https://github.com/${R}/a\x5cb`, `https://github.com/${R}/a"onmouseover="x`,
  `https://github.com/${R}/a'b`, `https://github.com/${R}/<b>`, `https://github.com/${R}/a b`,
  `http://github.com/${R}/issues/1`, `data:text/html,x`, `//evil.com`]) {
  const h = md(`[a](${bad})`);
  assert.ok(!h.includes('<a'), `link kept: ${bad} -> ${h}`);
  assert.ok(!h.includes('href'), bad);
  assert.ok(onlyOwnTags(h), bad);
}
assert.equal(md('[a](javascript:alert(1))'), '<p>a</p>');
assert.equal(md(`[a](https://github.com/${R}/issues/3)`), `<p><a href="https://github.com/${R}/issues/3" data-open>a</a></p>`);
// the repo compares case-insensitively, as GitHub does
assert.ok(md('[a](https://github.com/arylmera/synedrium/issues/3)').includes('<a href='));
// & in a URL is emitted escaped; a quote never survives into an attribute
assert.ok(md(`[a](https://github.com/${R}/issues?x=1&y=2)`).includes('x=1&amp;y=2" data-open'));
const q = md(`[a](https://github.com/${R}/x&quot;onmouseover=&quot;y)`);
assert.ok(!/href="[^"]*"[^>]*onmouseover/.test(q) && q.split('"').length === 3, q);
// link text holding markup stays inert
const lt = md(`[<b onclick=x>**x**](https://github.com/${R}/issues/3)`);
assert.ok(onlyOwnTags(lt) && !lt.includes('<b'), lt);
assert.ok(onlyOwnTags(md(`[**x**](https://github.com/${R}/issues/3)`)));
assert.ok(onlyOwnTags(md('[<script>](javascript:x)')));

// code is escaped and not formatted
assert.equal(md('`<b>**x**</b>`'), '<p><code>&lt;b&gt;**x**&lt;/b&gt;</code></p>');
assert.equal(md('```\n<script>*a* **b**\n```'), '<pre><code>&lt;script&gt;*a* **b**</code></pre>');
assert.equal(md('```\n# not a heading\n- not a list\n```'), '<pre><code># not a heading\n- not a list</code></pre>');
// an unterminated fence still ends the page cleanly
assert.ok(onlyOwnTags(md('```\n<script>')));
// headings/list items/bold carry no raw markup
for (const t of ['# <img src=x onerror=y>', '- <iframe src=x>', '**<svg onload=y>**', '"><script>', "'><script>", '`</code><script>`',
  '\u0000' + '0' + '\u0000', '[x](https://github.com/' + R + '/a)<script>']) {
  const h = md(t);
  assert.ok(onlyOwnTags(h) && !/<[^>]*[<"'][^>]*>/.test(h.replace(/href="[^"]*"/g, '')), `${t} -> ${h}`);
}
// a placeholder-looking input is not resolved to stored fragments
assert.ok(!md('`a` \u00000\u0000').includes('<code>a</code> <code>'));
console.log('md ok');
