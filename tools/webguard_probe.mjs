// Live probe of the main webview's guards (src-tauri/src/webguard.rs) on Windows; the proof it was written for:
// docs/superpowers/notes/2026-11-29-main-webview-guards.md.
//
//   node tools/webguard_probe.mjs launch <exe>   start a sink on 127.0.0.1:8124 and <exe> --demo with WebView2's
//                                                debug port on 9333 (runs until killed; build <exe> with another
//                                                identifier, or the single-instance plugin hands off to the installed app)
//   node tools/webguard_probe.mjs inject         add the probe links (example.com and the sink) to the page
//   node tools/webguard_probe.mjs eval '<js>'    run <js> in the page (e.g. "location.href='https://example.com/?via=href'")
//   node tools/webguard_probe.mjs input '<link>' <left|middle|right|menukey> [ctrl|shift]
//                                                input on a probe link (e.g. 'middle ex'), through the browser process
//   node tools/webguard_probe.mjs state         the page's URL, every WebView2 target (a new window is one), the sink's hits
//
// A loaded page is the main target's URL leaving the app origin, or a new target; a sent request is a sink hit
// (a refused navigation may still send its request: the reason the sink exists).
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORT = 9333, SINK = 8124;
const HITS = join(tmpdir(), 'webguard_probe_hits.txt');
const [cmd, arg] = process.argv.slice(2);

const targets = async () => (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();

// a CDP session on the app's page: send(method, params) -> result
async function session() {
  const page = (await targets()).find((t) => t.type === 'page' && /tauri\.localhost/.test(t.url)) || (await targets()).find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d); };
  const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  return { send, close: () => ws.close() };
}

async function evaluate(expression) {
  const s = await session();
  const d = await s.send('Runtime.evaluate', { expression, returnByValue: true });
  s.close();
  return d.result?.result?.value ?? d.result?.exceptionDetails?.text ?? d;
}

// input through the browser process (Input.dispatch*), as a mouse or keyboard would: on the probe link named `text`
// (e.g. "middle ex"); `button` left|middle|right, `mods` ctrl|shift, or button `menukey`: focus it, press the menu key
async function input(text, button, mods = '') {
  const s = await session();
  const r = await s.send('Runtime.evaluate', { returnByValue: true, expression: `(() => {
    const a = [...document.querySelectorAll('#wgp a')].find((a) => a.textContent === ${JSON.stringify(text)});
    if (!a) return null;
    a.focus();
    window.__menu = 'none';
    addEventListener('contextmenu', (e) => { setTimeout(() => { window.__menu = e.defaultPrevented ? 'suppressed' : 'native'; }); }, { once: true });
    const b = a.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  })()` });
  const at = r.result?.result?.value;
  if (!at) throw new Error('no probe link ' + text);
  const modifiers = (mods.includes('ctrl') ? 2 : 0) | (mods.includes('shift') ? 8 : 0);
  if (button === 'menukey') {
    for (const type of ['rawKeyDown', 'keyUp']) await s.send('Input.dispatchKeyEvent', { type, key: 'ContextMenu', code: 'ContextMenu', windowsVirtualKeyCode: 93, nativeVirtualKeyCode: 93 });
  } else {
    await s.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at });
    for (const type of ['mousePressed', 'mouseReleased']) await s.send('Input.dispatchMouseEvent', { type, ...at, button, clickCount: 1, modifiers });
  }
  await new Promise((r2) => setTimeout(r2, 1500));
  const after = await s.send('Runtime.evaluate', { returnByValue: true, expression: 'JSON.stringify({ on: location.href, menu: window.__menu })' });
  s.close();
  return after.result?.result?.value;
}

// the probe panel: one row per way to open a link, each to example.com and to the sink
const PANEL = `(() => {
  document.getElementById('wgp')?.remove();
  const p = document.createElement('div');
  p.id = 'wgp';
  p.style.cssText = 'position:fixed;left:8px;top:8px;z-index:2147483647;background:#fff;color:#000;font:16px sans-serif;padding:6px;border:2px solid red;user-select:text;-webkit-user-select:text';
  const row = (via, blank) => ['https://example.com/?via=' + via, 'http://127.0.0.1:${SINK}/' + via].map((h) =>
    '<a style="display:inline-block;margin:3px 6px;color:#00e" href="' + h + '"' + (blank ? ' target="_blank"' : '') + '>' + via + (h.includes('example') ? ' ex' : ' sink') + '</a>').join('');
  p.innerHTML = ['click', 'middle', 'ctrl', 'shift', 'menu', 'menukey'].map((v) => '<div>' + row(v) + '</div>').join('') +
    '<div>' + row('blank', true) + '</div><div id="wgp-text">plain text https://example.com/?via=seltext</div>';
  document.body.appendChild(p);
  return 'panel at ' + location.href;
})()`;

if (cmd === 'launch') {
  writeFileSync(HITS, '');
  createServer((req, res) => {
    appendFileSync(HITS, `${new Date().toISOString()} ${req.method} ${req.url}\n`);
    res.end('sink');
  }).listen(SINK, '127.0.0.1');
  const env = { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}` };
  const app = spawn(arg, ['--demo'], { env, stdio: 'inherit' });
  console.log(`app pid ${app.pid}, sink 127.0.0.1:${SINK}, hits in ${HITS}`);
  app.on('exit', (c) => { console.log('app exited', c); process.exit(0); });
} else if (cmd === 'inject') {
  console.log(await evaluate(PANEL));
} else if (cmd === 'eval') {
  console.log(JSON.stringify(await evaluate(`(() => { try { ${arg}; } catch (e) { return 'threw: ' + e; } return 'ran'; })()`)));
  await new Promise((r) => setTimeout(r, 1500));
  console.log('now on', await evaluate('location.href'));
} else if (cmd === 'input') {
  console.log(await input(arg, process.argv[4], process.argv[5]));
} else if (cmd === 'home') {
  // after a step that got out (a guard removed for a red run): back to the app's page, the panel again
  const s = await session();
  await s.send('Page.navigate', { url: 'http://tauri.localhost/' });
  s.close();
  await new Promise((r) => setTimeout(r, 3000));
  console.log(await evaluate(PANEL));
} else if (cmd === 'state') {
  for (const t of await targets()) console.log(`target ${t.type} ${t.url}`);
  console.log('sink hits:\n' + (readFileSync(HITS, 'utf8') || '(none)\n'));
} else {
  console.log('usage: launch <exe> | inject | eval <js> | state');
  process.exit(2);
}
