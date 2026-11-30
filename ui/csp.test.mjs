// The Content-Security-Policy allows no inline script (tauri.conf.json, and the remote view's header in
// src-tauri/src/remote/mod.rs): every <script> of the pages the app serves loads a file.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = f => fs.readFileSync(new URL(`./${f}`, import.meta.url), 'utf8');
for (const f of ['index.html', 'mobile.html', 'sprites.html']) {
  const scripts = [...page(f).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0, `${f} has scripts`);
  for (const [tag, attrs, body] of scripts) {
    assert.match(attrs, /\bsrc="[^"]+"/, `${f}: an inline script breaks under the CSP: ${tag.slice(0, 80)}`);
    assert.equal(body.trim(), '', `${f}: a script with src has no body`);
  }
}
// The order the boot depends on: the phone redirect in <head>, the watchdog before the app module.
const index = page('index.html');
assert.ok(index.indexOf('src="redirect.js"') < index.indexOf('</head>'), 'redirect.js runs before the hall paints');
assert.ok(index.indexOf('src="watchdog.js"') < index.indexOf('src="app.js"'), 'the watchdog is up before the modules load');
for (const f of ['redirect.js', 'watchdog.js']) assert.ok(fs.existsSync(new URL(`./${f}`, import.meta.url)), f);

const csp = JSON.parse(fs.readFileSync(new URL('../src-tauri/tauri.conf.json', import.meta.url), 'utf8')).app.security.csp;
const scriptSrc = csp.split(';').map(d => d.trim()).find(d => d.startsWith('script-src '));
assert.equal(scriptSrc, "script-src 'self'", 'no inline or eval script in the desktop CSP');
console.log('csp: ok');
