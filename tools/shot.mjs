// Pictures of the hall from tools/preview.html in a headless Chrome, on a virtual clock and seeded randomness: the same
// arguments give the same picture (what the 3D view draws can then be compared before and after a change).
//   node tools/shot.mjs <out dir> <name>=<preview query> [<name>=<query> ...] [--size 1024x768] [--secs 8] [--eval js]
//   e.g. node tools/shot.mjs /tmp/a hall='view=3d&theme=tier2&mode=candles&n=12'
// --secs: the virtual seconds played before the picture. --eval: an expression read from the page after it, printed.
// --eval @file: the expression is that file's text. --page: another page than the preview (tools/hd_models.html: the HD models).
// CHROME: the browser's path when it is not in its usual place.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), args = process.argv.slice(2), opt = {};
for (let i = 0; i < args.length;) if (args[i].startsWith('--')) { opt[args[i].slice(2)] = args[i + 1]; args.splice(i, 2); } else i++;
if (opt.eval?.startsWith('@')) opt.eval = readFileSync(opt.eval.slice(1), 'utf8');
const [out, ...jobs] = args, [W, H] = (opt.size ?? '1024x768').split('x').map(Number), secs = +(opt.secs ?? 8);
if (!out || !jobs.length) { console.error('usage: node tools/shot.mjs <out dir> <name>=<query> ... [--size WxH] [--secs n] [--eval js]'); process.exit(2); }
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => p && existsSync(p));
if (!CHROME) { console.error('no Chrome found: set CHROME'); process.exit(2); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml' };
const server = createServer((q, r) => {
  const f = join(ROOT, normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^([\\/]|\.\.)+/, ''));
  try { const b = readFileSync(f); r.writeHead(200, { 'content-type': MIME[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}/${opt.page ?? 'tools/preview.html'}`, sleep = ms => new Promise(ok => setTimeout(ok, ms));
// the page's clock and timers, stood still until __play(ms) runs them in order
const CLOCK = `(() => {
  if (window.__play) return;
  const T0 = 1782900000000, D = Date; let t = 0, id = 1, s = 12345; const q = new Map();
  Math.random = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(T0 + t); } static now() { return T0 + t; } };
  window.__now = performance.now.bind(performance); // the true clock, for a measure (--eval)
  performance.now = () => t;
  const real = setTimeout.bind(window), add = (f, ms, a, every) => { q.set(id, { f, at: t + Math.max(1, +ms || 0), a, every, id }); return id++; };
  window.setTimeout = (f, ms, ...a) => add(f, ms, a); window.setInterval = (f, ms, ...a) => add(f, ms, a, Math.max(1, +ms || 1));
  window.requestAnimationFrame = f => add(() => f(t), 16, []);
  window.clearTimeout = window.clearInterval = window.cancelAnimationFrame = i => q.delete(i);
  window.__real = real;
  window.__play = async ms => {
    const end = t + ms;
    for (;;) {
      let n = null; for (const e of q.values()) if (e.at <= end && (!n || e.at < n.at || (e.at === n.at && e.id < n.id))) n = e;
      if (!n) break;
      t = Math.max(t, n.at); if (n.every) n.at += n.every; else q.delete(n.id);
      try { typeof n.f === 'function' && n.f(...n.a); } catch (e) { console.error(e); }
      await null; await null;
    }
    t = end;
  };
})()`;
const prof = mkdtempSync(join(tmpdir(), 'adm-shot-')), chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${prof}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' });
let failed = 0;
try {
  const port = join(prof, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !existsSync(port); i++) await sleep(100);
  await sleep(200);
  const dbg = readFileSync(port, 'utf8').split('\n')[0];
  mkdirSync(out, { recursive: true });
  for (const job of jobs) {
    const eq = job.indexOf('='), name = job.slice(0, eq), query = job.slice(eq + 1);
    const tab = await (await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: 'PUT' })).json(), ws = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let n = 0, busy = 0, quiet = Date.now(); const wait = new Map(), errs = [];
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); return; }
      if (m.method === 'Network.requestWillBeSent') { busy++; quiet = Date.now(); }
      if (m.method === 'Network.loadingFinished' || m.method === 'Network.loadingFailed') { busy--; quiet = Date.now(); }
      if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
      if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errs.push(m.params.args.map(a => a.description ?? a.value).join(' '));
    };
    const send = (method, params = {}) => new Promise(ok => { wait.set(++n, ok); ws.send(JSON.stringify({ id: n, method, params })); });
    const run = async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw Error(r.result.exceptionDetails.exception?.description ?? 'eval'); return r.result?.result?.value; };
    const still = async () => { for (let i = 0; i < 300 && (busy > 0 || Date.now() - quiet < 400); i++) await sleep(50); };
    await send('Network.enable'); await send('Runtime.enable'); await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: CLOCK });
    await send('Page.navigate', { url: `${base}?${query}` });
    await sleep(300); await still(); await sleep(300); await still(); // the modules and the art, before any timer runs
    await run(`document.head.append(Object.assign(document.createElement('style'), { textContent: '*, ::before, ::after { animation: none !important; transition: none !important }' }))`); // CSS keeps the real clock
    await run('__play(1500)'); await still(); // the first roster; what the view then loads
    await run(`__play(${secs * 1000 - 1500})`); await still();
    await run('__play(100)');
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(out, `${name}.png`), Buffer.from(shot.result.data, 'base64'));
    const said = opt.eval ? await run(opt.eval) : '';
    const real = errs.filter(e => !/preview: no backend/.test(e));
    if (real.length) { failed++; console.log(`${name}: ${real.length} errors\n  ${[...new Set(real)].slice(0, 6).join('\n  ').slice(0, 1800)}`); } else console.log(`${name}: ok`);
    if (opt.eval) console.log(typeof said === 'string' ? said : JSON.stringify(said));
    ws.close(); await fetch(`http://127.0.0.1:${dbg}/json/close/${tab.id}`);
  }
} finally {
  chrome.kill(); server.close(); await sleep(400);
  try { rmSync(prof, { recursive: true, force: true, maxRetries: 5 }); } catch {}
}
process.exit(failed ? 1 : 0);
