import assert from 'node:assert/strict';
import { renderMd } from './md.js';

const R = 'Octo/Repo';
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
// a wrapped list item: an indented line without a marker continues the last item, joined with a space
assert.equal(md('- item\n  continued\n- next'), '<ul><li>item continued</li><li>next</li></ul>');
assert.equal(md('1. one\n   wraps **here**\n2. two'), '<ol><li>one wraps <strong>here</strong></li><li>two</li></ol>');
assert.equal(md('- a\n\tb\n    c'), '<ul><li>a b c</li></ul>', 'a tab or any indent, several lines');
assert.equal(md('- a\nb'), '<ul><li>a</li></ul><p>b</p>', 'an unindented line still ends the list');
assert.equal(md('  indented'), '<p>  indented</p>', 'no list open: an indented line is a paragraph');
assert.ok(onlyOwnTags(md('- a\n  <script>x</script>')) && md('- a\n  <b>').includes('a &lt;b&gt;'), 'a continuation is escaped too');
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
  `https://github.com/${R}/../../x`, `https://github.com/${R}/./x`, `https://github.com/${R}/a%20b`, `https://github.com/${R}/a+b`,
  `https://github.com/${R}/a,b`, `https://github.com/${R}/a@b`, `https://github.com/${R}/a!b`, `https://github.com/${R}/a(b)`, `https://github.com/${R}/a\x5cb`, `https://github.com/${R}/a"onmouseover="x`,
  `https://github.com/${R}/a'b`, `https://github.com/${R}/<b>`, `https://github.com/${R}/a b`,
  `http://github.com/${R}/issues/1`, `data:text/html,x`, `//evil.com`,
  `https://github.com/${R}/${String.fromCharCode(0x212A)}`]) {
  const h = md(`[a](${bad})`);
  assert.ok(!h.includes('<a'), `link kept: ${bad} -> ${h}`);
  assert.ok(!h.includes('href'), bad);
  assert.ok(onlyOwnTags(h), bad);
}
assert.equal(md('[a](javascript:alert(1))'), '<p>a</p>');
assert.equal(md(`[a](https://github.com/${R}/issues/3)`), `<p><a href="https://github.com/${R}/issues/3" data-open>a</a></p>`);
// the path's characters are open_target's (mailbox.rs): [A-Za-z0-9._~/:-]; the query and fragment are not checked there
assert.ok(md(`[a](https://github.com/${R}/blob/main/a_b-c.d~e:f)`).includes('<a href='));
assert.ok(md(`[a](https://github.com/${R}/issues/1#issuecomment-2)`).includes('<a href='));
assert.ok(md(`[a](https://github.com/${R}/issues?q=a+b,c@d%20)`).includes('<a href='), 'a query may hold what a path may not');
for (const tail of ['issues?x=../..', 'issues?x=/%2e%2e/y', 'issues#..', 'issues#/%2E%2e'])
  assert.ok(!md(`[a](https://github.com/${R}/${tail})`).includes('<a'), `no .. segment in the query or fragment either: ${tail}`);
// ... and the two sets are the same, read from both sources (a drift gate: change one, this goes red)
{
  const { readFileSync } = await import('node:fs');
  const rs = readFileSync(new URL('../src-tauri/src/mailbox.rs', import.meta.url), 'utf8');
  const js = readFileSync(new URL('./md.js', import.meta.url), 'utf8');
  const rsSet = rs.slice(rs.indexOf('pub fn open_target')).match(/is_ascii_alphanumeric\(\) \|\| matches!\(c, ([^)]*)\)/)[1].match(/b'(.)'/g).map(b => b[2]);
  const jsSet = js.match(/\/\^\[A-Za-z0-9([^\]]*)\]\*\$\//)[1].split('');
  assert.deepEqual([...jsSet].sort(), [...rsSet].sort(), `md.js ${jsSet} vs open_target ${rsSet}`);
}
// the repo compares case-insensitively, as GitHub does
assert.ok(md('[a](https://github.com/octo/repo/issues/3)').includes('<a href='));
// & in a URL is emitted escaped; a quote never survives into an attribute
assert.ok(md(`[a](https://github.com/${R}/issues?x=1&y=2)`).includes('x=1&amp;y=2" data-open'));
assert.equal(md(`[a](https://github.com/${R}/x&quot;onmouseover=&quot;y)`), '<p>a</p>', '& and ; are not path characters');
const q = md(`[a](https://github.com/${R}/x?a=&quot;onmouseover=&quot;y)`);
assert.ok(q.includes('<a ') && !/href="[^"]*"[^>]*onmouseover/.test(q) && q.split('"').length === 3, q);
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
// I1: Kelvin sign lowercases to ASCII k; no non-ASCII URL may match, whatever it folds to
const K = String.fromCharCode(0x212A); // KELVIN SIGN: lowercases to ASCII k
assert.ok(!renderMd(`[a](https://github.com/foo/${K}it/1)`, 'foo/kit').includes('<a'));
assert.ok(!renderMd(`[a](https://github.com/foo/kit/${K})`, 'foo/kit').includes('<a'));
assert.ok(renderMd('[a](https://github.com/foo/Kit/1)', 'foo/kit').includes('<a'));
// I2: an invalid repo fails closed, no link at all
for (const bad of ['', 'anyone', undefined, null, 'a/b/c', 'a/', '/b', 'a b/c', 'a/b!', 'foo/..', 'foo/.', `${K}/x`]) {
  for (const u of ['https://github.com//x', 'https://github.com/anyone/x', 'https://github.com/undefined/x', 'https://github.com/a/b/x'])
    assert.ok(!renderMd(`[a](${u})`, bad).includes('<a'), `${bad} ${u}`);
}
// I3: no quadratic scan on one long line; very long lines stay plain escaped text
const fast = (name, text) => {
  const t0 = process.hrtime.bigint(); const h = renderMd(text, R); const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  assert.ok(ms < 200, `${name}: ${ms} ms`); return h;
};
fast('brackets', '['.repeat(131072));
fast('links', '[a](x'.repeat(30000));
fast('em', '*a '.repeat(30000));
fast('strong', '**a '.repeat(20000));
fast('code', '`a '.repeat(30000));
fast('many lines', '[a'.concat(String.fromCharCode(10)).repeat(60000));
fast('bounded under cap', ('['.repeat(9999) + String.fromCharCode(10)).repeat(6));
fast('bounded em under cap', ('*a '.repeat(3333) + String.fromCharCode(10)).repeat(20));
fast('bounded strong under cap', ('**a '.repeat(2499) + String.fromCharCode(10)).repeat(20));
fast('wrapped item', '- a\n' + '  [a *b `c\n'.repeat(20000)); // last: its long joined item must not slow the guards above
// the bounds themselves, deterministically: a span over 500 chars stays plain text, one at the bound renders
const X = n => 'x'.repeat(n);
assert.equal(md('**' + X(600) + '**'), '<p>**' + X(600) + '**</p>');
assert.equal(md('*' + X(600) + '*'), '<p>*' + X(600) + '*</p>');
assert.equal(md('`' + X(600) + '`'), '<p>`' + X(600) + '`</p>');
assert.ok(!md('[' + X(600) + '](https://github.com/' + R + '/a)').includes('<a'));
assert.ok(md('**' + X(500) + '**').includes('<strong>') && md('*' + X(500) + '*').includes('<em>'));
assert.ok(md('`' + X(500) + '`').includes('<code>') && md('[' + X(500) + '](https://github.com/' + R + '/a)').includes('<a '));
assert.equal(md('**' + 'x'.repeat(10000) + '**'), '<p>**' + 'x'.repeat(10000) + '**</p>');
assert.equal(md('**b** ' + '<'.repeat(10000)), '<p>**b** ' + '&lt;'.repeat(10000) + '</p>');
console.log('md ok');
