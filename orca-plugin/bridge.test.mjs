// The plugin's client (src/bridge.mjs) against a fake listener, fake Orca host and fake clock: discovery, the 401
// re-read, the back-off, hello and the protocol refusal, the snapshot, dedup, batching and the local-host filter.
// Plain node, no Orca needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import * as B from './src/bridge.mjs';
import { MAX_BODY, MAX_EVENTS, MAX_LINES, MAX_PATH, PROTOCOL } from './src/protocol.mjs';

const here = new URL('.', import.meta.url);
const read = (rel) => JSON.parse(readFileSync(new URL(rel, here), 'utf8'));
const settle = () => new Promise((r) => setImmediate(r));

const SECRET = 'a'.repeat(32);
const LOCAL = 'identity:wt2:local:00000000-0000-4000-8000-000000000002';
const REMOTE = 'identity:wt2:ssh:00000000-0000-4000-8000-000000000003';
const WORKSPACES = {
  workspaces: [
    { id: LOCAL, kind: 'worktree', path: 'C:/Users/user/git/project-a', branch: 'main', hostId: 'local' },
    { id: REMOTE, kind: 'worktree', path: '/home/user/project-b', branch: 'main', hostId: 'ssh:box' },
  ],
};
const settings = (secret = SECRET, port = 7771) => JSON.stringify({ 'bridge.port': port, 'bridge.secret': secret });

/**
 * A fake world. `listener(method, path, headers, body)` answers each request ({status, body?}); `GET /orca/next`
 * is held until `release()` (or the bridge's stop aborts it). Timers fire only on `fire()`. `sleep` records its
 * waits and stops the bridge after `maxSleeps`.
 */
function world({ listener, settingsText = [settings()], host = {}, maxSleeps = 10 } = {}) {
  const w = { clock: 1_000_000, requests: [], calls: [], logs: [], statuses: [], sleeps: [], timers: [], holds: [], reads: 0 };
  w.cancelled = 0;
  const respond = (status, body, raw) => ({ status, ok: status >= 200 && status < 300, body: { cancel: async () => { w.cancelled += 1; } }, json: async () => (raw === undefined ? body : JSON.parse(raw)), text: async () => raw ?? JSON.stringify(body ?? '') });
  w.listen = listener ?? ((m, path) => {
    if (path === '/orca/hello') return { status: 200, body: { protocol: PROTOCOL, accepted: true } };
    if (path === '/orca/events') return { status: 204 };
    return null; // /orca/next: held
  });
  w.deps = {
    fetch: (url, init) => {
      const u = new URL(url);
      const req = { method: init.method, path: u.pathname, port: Number(u.port), headers: init.headers, body: init.body ? JSON.parse(init.body) : null, redirect: init.redirect };
      w.requests.push(req);
      const a = w.listen(req.method, req.path, req.headers, req.body, req.port);
      if (a?.fail) return Promise.reject(new TypeError('fetch failed'));
      if (a) return Promise.resolve(respond(a.status, a.body, a.raw));
      return new Promise((resolve, reject) => {
        w.holds.push(() => resolve(respond(204)));
        init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      });
    },
    readSettings: () => {
      const t = settingsText[Math.min(w.reads++, settingsText.length - 1)];
      if (t === null) throw new Error('ENOENT');
      return t;
    },
    call: async (method, params) => {
      w.calls.push({ method, params });
      const h = host[method];
      if (typeof h === 'function') return h(params);
      if (h !== undefined) return h;
      if (method === 'workspace.list') return WORKSPACES;
      if (method === 'agents.list') return { agents: [] };
      throw Object.assign(new Error('unknown'), { code: 'unknown_method' });
    },
    status: (s) => w.statuses.push(s),
    log: (m) => w.logs.push(m),
    sleep: async (ms) => {
      w.sleeps.push(ms);
      if (w.sleeps.length >= maxSleeps) w.bridge.stop();
    },
    setTimeout: (fn) => { w.timers.push(fn); return w.timers.length; },
    clearTimeout: () => {},
    now: () => (w.clock += 10_000),
    orcaVersion: 'api 1.10',
  };
  w.bridge = B.createBridge(w.deps);
  w.fire = async () => {
    while (w.timers.length) { w.timers.shift()(); await settle(); await w.bridge.idle(); }
  };
  w.release = () => w.holds.shift()?.();
  w.sent = () => w.requests.filter((r) => r.path === '/orca/events').flatMap((r) => r.body.events);
  return w;
}

// The plugin version has one writer per file and they agree (D11): the manifest and bridge.mjs.
assert.equal(read('orca-plugin.json').version, B.PLUGIN_VERSION);

// The config folder: tools/adm.mjs's rule.
{
  const p = (platform, env) => B.settingsPath(platform, env, '/home/u', posix.join);
  assert.equal(p('win32', { APPDATA: 'C:/Users/u/AppData/Roaming' }), 'C:/Users/u/AppData/Roaming/com.arylmera.administratum/settings.json');
  assert.equal(p('win32', {}), null, 'no APPDATA: no path, not a guess');
  assert.equal(p('darwin', {}), '/home/u/Library/Application Support/com.arylmera.administratum/settings.json');
  assert.equal(p('linux', {}), '/home/u/.config/com.arylmera.administratum/settings.json');
  assert.equal(p('linux', { XDG_CONFIG_HOME: '/x' }), '/x/com.arylmera.administratum/settings.json');
  assert.ok(B.settingsPath('linux', {}, '/h', join).endsWith('settings.json'));
}

// settings.json: the Rust side's port rule; no secret yet means not ready.
{
  assert.deepEqual(B.readConf(settings()), { port: 7771, secret: SECRET });
  assert.deepEqual(B.readConf(settings(SECRET, 9000)), { port: 9000, secret: SECRET });
  assert.equal(B.readConf(settings(SECRET, 80)).port, B.DEFAULT_PORT, 'a privileged port falls back');
  assert.equal(B.readConf(settings(SECRET, '9000')).port, B.DEFAULT_PORT);
  assert.equal(B.readConf(JSON.stringify({ 'bridge.secret': SECRET })).port, B.DEFAULT_PORT);
  assert.equal(B.readConf(JSON.stringify({ 'bridge.port': 9000 })), null, 'no secret: Administratum has not started yet');
  assert.equal(B.readConf(settings('')), null);
  assert.equal(B.readConf('{not json'), null);
}

// No settings file: status off, one log line, waits 1, 2, 5, then 15 s and again 15 s.
{
  const w = world({ settingsText: [null], maxSleeps: 6 });
  await w.bridge.run();
  assert.deepEqual(w.sleeps, [1000, 2000, 5000, 15000, 15000, 15000]);
  assert.deepEqual(w.statuses, ['off'], 'the status bar is told once');
  assert.equal(w.logs.length, 1, 'one log line for one cause');
  assert.equal(w.requests.length, 0);
}

// A 401 re-reads settings.json: the second hello carries the new secret, and connects.
{
  const NEW = 'b'.repeat(32);
  const w = world({
    settingsText: [settings(), settings(NEW, 7790)],
    listener: (m, path, h) => {
      if (h[B.HEADER] !== NEW) return { status: 401 };
      if (path === '/orca/hello') return { status: 200, body: { protocol: PROTOCOL, accepted: true } };
      return path === '/orca/events' ? { status: 204 } : null;
    },
  });
  const run = w.bridge.run();
  await settle(); await settle(); await settle();
  assert.equal(w.reads, 2, 'read again after the 401');
  assert.deepEqual(w.requests.filter((r) => r.path !== '/orca/events').map((r) => [r.method, r.path, r.port]), [['POST', '/orca/hello', 7771], ['POST', '/orca/hello', 7790], ['GET', '/orca/next', 7790]]);
  assert.deepEqual(w.statuses, ['off', 'on']);
  assert.deepEqual(w.requests[1].body, { protocol: PROTOCOL, plugin: B.PLUGIN_VERSION, orca: 'api 1.10' });
  for (const l of w.logs) assert.ok(!l.includes(SECRET) && !l.includes(NEW), 'a secret is never logged');
  w.bridge.stop();
  await run;
}

// A refused protocol: status `protocol?`, no long-poll, retried at the slow pace.
{
  const w = world({ maxSleeps: 3, listener: () => ({ status: 200, body: { protocol: PROTOCOL + 1, accepted: false } }) });
  await w.bridge.run();
  assert.deepEqual(w.statuses, ['protocol']);
  assert.ok(w.requests.every((r) => r.path === '/orca/hello'));
  assert.equal(w.sleeps.length, 3);
}

// Listener down (fetch throws): off, back-off grows; after a connection the back-off starts over.
{
  let up = false;
  const w = world({ maxSleeps: 5 });
  const inner = w.deps.fetch;
  w.deps.fetch = (url, init) => (up ? inner(url, init) : Promise.reject(new Error('ECONNREFUSED')));
  w.bridge = B.createBridge(w.deps);
  w.deps.sleep = async (ms) => {
    w.sleeps.push(ms);
    if (w.sleeps.length === 2) up = true;
    if (w.sleeps.length === 3) up = false;
    if (w.sleeps.length >= 4) w.bridge.stop();
  };
  const run = w.bridge.run();
  for (let i = 0; i < 10; i++) await settle();
  // Connected now, the poll is held: drop the connection.
  up = false;
  w.release();
  w.listen = () => { throw new Error('ECONNREFUSED'); };
  await run;
  assert.deepEqual(w.sleeps.slice(0, 2), [1000, 2000]);
  assert.equal(w.sleeps[2], 1000, 'a connection resets the back-off');
  assert.deepEqual(w.statuses, ['off', 'on', 'off']);
}

// Connected: the snapshot asks agents.list for each local workspace only, and is sent in the first batch.
{
  const agent = { terminalId: null, title: null, agent: 'claude', state: 'working', stateStartedAt: 5, sessionId: 's1' };
  const w = world({ host: { 'agents.list': (p) => ({ agents: p.workspaceId === LOCAL ? [agent] : [{ ...agent, sessionId: 'remote' }] }) } });
  const run = w.bridge.run();
  for (let i = 0; i < 5; i++) await settle();
  assert.deepEqual(w.calls.filter((c) => c.method === 'agents.list').map((c) => c.params), [{ workspaceId: LOCAL }]);
  await w.fire();
  assert.deepEqual(w.sent(), [{ type: 'snapshot', agents: [{ sessionId: 's1', terminalId: null, title: null, state: 'working', stateStartedAt: 5 }] }]);
  w.bridge.stop();
  await run;
}

const payload = (over = {}) => ({ ...read('fixtures/agent-terminal-waiting.json'), workspaceListId: LOCAL, ...over });

/** A connected bridge with the snapshot already sent. */
async function connected(opts) {
  const w = world(opts);
  w.run = w.bridge.run();
  for (let i = 0; i < 5; i++) await settle();
  await w.fire();
  w.requests.length = 0;
  w.calls.length = 0;
  return w;
}

// Dedup (F13): Orca repeats one state; one event goes out. A new start is a new event.
{
  const w = await connected();
  for (let i = 0; i < 4; i++) w.bridge.onAgent(payload());
  w.bridge.onAgent(payload({ mainAgent: { state: 'waiting', stateStartedAt: 99 } }));
  await w.bridge.idle();
  await w.fire();
  assert.deepEqual(w.sent().map((e) => e.stateStartedAt), [payload().mainAgent.stateStartedAt, 99]);
  w.bridge.stop();
  await w.run;
}

// The local-host filter (D5): a remote workspace's agents stay out; an unknown workspace is looked up once more,
// then left out.
{
  const w = await connected();
  w.bridge.onAgent(payload({ workspaceListId: REMOTE, sessionId: 'r1' }));
  w.bridge.onAgent(payload({ workspaceListId: 'identity:wt2:local:unknown', sessionId: 'u1' }));
  w.bridge.onAgent(payload({ sessionId: 'l1' }));
  await w.bridge.idle();
  await w.fire();
  assert.deepEqual(w.sent().map((e) => e.sessionId), ['l1']);
  assert.ok(w.calls.some((c) => c.method === 'workspace.list'), 'the unknown workspace was asked for');
  w.bridge.stop();
  await w.run;
}

// Batching: at most MAX_EVENTS per POST, sent on the timer, in order.
{
  const w = await connected();
  const n = MAX_EVENTS * 2 + 7;
  for (let i = 0; i < n; i++) w.bridge.onAgent(payload({ sessionId: `s${i}` }));
  await w.bridge.idle();
  assert.equal(w.requests.filter((r) => r.path === '/orca/events').length, 0, 'nothing before the timer');
  await w.fire();
  const posts = w.requests.filter((r) => r.path === '/orca/events');
  assert.deepEqual(posts.map((r) => r.body.events.length), [MAX_EVENTS, MAX_EVENTS, 7]);
  assert.deepEqual(w.sent().map((e) => e.sessionId), Array.from({ length: n }, (_, i) => `s${i}`));
  w.bridge.stop();
  await w.run;
}

// Workspace events: created and focus only for local workspaces, with the path from workspace.list; a remote
// focus is sent as "no local focus".
{
  const w = await connected();
  w.bridge.onWorkspaceCreated({ workspaceId: 'x', workspaceListId: LOCAL, kind: 'worktree', path: 'C:/Users/user/git/project-a', branch: 'main' });
  w.bridge.onWorkspaceCreated({ workspaceId: 'y', workspaceListId: REMOTE, kind: 'worktree', path: '/home/user/project-b', branch: 'main' });
  w.bridge.onWorkspaceChanged({ context: { workspaceId: LOCAL, branch: 'main', displayName: 'main', terminals: [] } });
  w.bridge.onWorkspaceChanged({ context: { workspaceId: REMOTE, branch: 'main', displayName: 'main', terminals: [] } });
  w.bridge.onWorkspaceRemoved({ workspaceId: 'y', workspaceListId: REMOTE, kind: 'worktree', path: '/home/user/project-b' });
  w.bridge.onWorkspaceRemoved({ workspaceId: 'x', workspaceListId: LOCAL, kind: 'worktree', path: 'C:/Users/user/git/project-a' });
  await w.bridge.idle();
  await w.fire();
  assert.deepEqual(w.sent(), [
    { type: 'workspaceCreated', workspaceListId: LOCAL, path: 'C:/Users/user/git/project-a', branch: 'main' },
    { type: 'workspaceFocus', workspaceListId: LOCAL, path: 'C:/Users/user/git/project-a', branch: 'main' },
    { type: 'workspaceFocus', workspaceListId: null, path: null, branch: null },
    { type: 'workspaceRemoved', workspaceListId: LOCAL, path: 'C:/Users/user/git/project-a' },
  ]);
  w.bridge.stop();
  await w.run;
}

// Events that arrive while Administratum is away wait (bounded) and go before the next snapshot.
{
  const w = world({ settingsText: [null, settings()], maxSleeps: 3 });
  w.bridge.onAgent(payload({ sessionId: 'early' }));
  await w.bridge.idle();
  assert.equal(w.bridge.pending().length, 1, 'queued, not sent: not connected');
  const run = w.bridge.run();
  for (let i = 0; i < 8; i++) await settle();
  await w.fire();
  assert.deepEqual(w.sent().map((e) => e.type), ['agent', 'snapshot']);
  w.bridge.stop();
  await run;
}

// A batch the listener refuses (here 413) is dropped, never retried forever; the next one still goes.
{
  let refuse = true;
  const w = await connected({
    listener: (m, path) => {
      if (path === '/orca/hello') return { status: 200, body: { protocol: PROTOCOL, accepted: true } };
      if (path === '/orca/events') return refuse ? { status: 413 } : { status: 204 };
      return null;
    },
  });
  refuse = true;
  w.bridge.onAgent(payload({ sessionId: 'big' }));
  await w.bridge.idle();
  await w.fire();
  assert.equal(w.bridge.pending().length, 0, 'the refused batch is gone');
  assert.equal(w.requests.filter((r) => r.path === '/orca/events').length, 1, 'tried once');
  refuse = false;
  w.bridge.onAgent(payload({ sessionId: 'next' }));
  await w.bridge.idle();
  await w.fire();
  assert.deepEqual(w.sent().map((e) => e.sessionId), ['big', 'next']);
  w.bridge.stop();
  await w.run;
}

// A batch also stays under the listener's body limit in bytes: long paths split it before MAX_EVENTS.
{
  const w = await connected();
  const path = (i) => `C:/${'é'.repeat(MAX_PATH - 10)}${i}`.slice(0, MAX_PATH);
  for (let i = 0; i < MAX_EVENTS; i++) w.bridge.onWorkspaceRemoved({ workspaceId: 'x', workspaceListId: `gone${i}`, kind: 'worktree', path: path(i) });
  await w.bridge.idle();
  await w.fire();
  const posts = w.requests.filter((r) => r.path === '/orca/events');
  assert.ok(posts.length > 1, 'split by size');
  for (const r of posts) assert.ok(Buffer.byteLength(JSON.stringify(r.body)) <= MAX_BODY, 'each body fits');
  assert.equal(w.sent().length, MAX_EVENTS, 'nothing lost');
  w.bridge.stop();
  await w.run;
}

// Commands (P4): a checked `focus` or `read` runs on the host and its result goes back by id; anything else is
// refused without a host call (D13: never an answer).
{
  const T = 'term_00000000-0000-4000-8000-000000000005';
  const queue = [
    { id: 'c1', kind: 'focus', terminalId: T },
    { id: 'c2', kind: 'read', terminalId: T },
    { id: 'c3', kind: 'answer', terminalId: T, text: '1' },
    { id: 'c4', kind: 'read', terminalId: 'term_x; rm -rf /' },
    'not json',
  ];
  let host = 0;
  const posted = [];
  const w = await connected({
    host: {
      'terminal.focus': () => { host++; return { focused: true }; },
      'terminal.read': (p) => { host++; assert.equal(p.maxLines, MAX_LINES); return { lines: ['a', 'Do you want to proceed?'], truncated: false }; },
    },
    listener: (m, path, h, body) => {
      if (path === '/orca/hello') return { status: 200, body: { protocol: PROTOCOL, accepted: true } };
      if (path === '/orca/result') posted.push(body);
      if (path === '/orca/events' || path === '/orca/result') return { status: 204 };
      if (queue.length) { const c = queue.shift(); return { status: 200, raw: typeof c === 'string' ? c : JSON.stringify(c) }; }
      return null;
    },
  });
  for (let i = 0; i < 20 && posted.length < 4; i++) await settle();
  assert.deepEqual(posted, [
    { id: 'c1', ok: true },
    { id: 'c2', ok: true, lines: ['a', 'Do you want to proceed?'] },
    { id: 'c3', ok: false, error: 'unexpected fields' },
    { id: 'c4', ok: false, error: 'bad terminal' },
  ]);
  assert.equal(host, 2, 'only the two valid commands reached the host');
  assert.ok(!w.calls.some((c) => c.method === 'terminal.send'), 'never types');
  w.bridge.stop();
  await w.run;
}

// A focus Orca did not carry out, or a host error, is an error result (the app then uses the CLI).
{
  const T = 'term_00000000-0000-4000-8000-000000000005';
  const queue = [{ id: 'c1', kind: 'focus', terminalId: T }, { id: 'c2', kind: 'read', terminalId: T }];
  const posted = [];
  const w = await connected({
    host: {
      'terminal.focus': { focused: false },
      'terminal.read': () => { throw Object.assign(new Error('Terminal term_… of user x not found'), { code: 'not_found' }); },
    },
    listener: (m, path, h, body) => {
      if (path === '/orca/hello') return { status: 200, body: { protocol: PROTOCOL, accepted: true } };
      if (path === '/orca/result') posted.push(body);
      if (path === '/orca/events' || path === '/orca/result') return { status: 204 };
      return queue.length ? { status: 200, raw: JSON.stringify(queue.shift()) } : null;
    },
  });
  for (let i = 0; i < 20 && posted.length < 2; i++) await settle();
  assert.deepEqual(posted, [
    { id: 'c1', ok: false, error: 'not focused' },
    { id: 'c2', ok: false, error: 'not_found' },
  ], 'the code, never the host message');
  w.bridge.stop();
  await w.run;
}

// stop() ends a held long-poll at once.
{
  const w = await connected();
  assert.equal(w.holds.length, 1, 'a poll is held');
  w.bridge.stop();
  await w.run;
}

// The panel's two handlers (D20, D23, D25): the summary with the secret, each listener answer to its state; a
// focus only for a valid handle.
{
  const summary = read('fixtures/protocol/summary.json');
  const states = [];
  for (const [status, body, want] of [[200, summary, 'ok'], [204, undefined, 'waiting'], [404, undefined, 'old'], [200, { protocol: 99 }, 'plugin-old'], [200, { protocol: 0 }, 'old'], [500, undefined, 'offline']]) {
    const w = world({ listener: (m, path) => (path === '/orca/summary' ? { status, body } : null) });
    const a = await w.bridge.panelSummary();
    states.push(a.state);
    assert.deepEqual(w.requests.map((r) => [r.method, r.path, r.headers['X-Adm-Bridge'], r.redirect]), [['GET', '/orca/summary', SECRET, 'error']], 'never follows a redirect');
    if (want === 'ok') assert.equal(a.summary.petitions[0].name, 'adm-7');
  }
  assert.deepEqual(states, ['ok', 'waiting', 'old', 'plugin-old', 'old', 'offline'], 'a newer protocol asks to update the plugin (F59)');
  const none = world({ settingsText: [null] });
  assert.deepEqual(await none.bridge.panelSummary(), { state: 'offline' }, 'no settings: no request');
  assert.equal(none.requests.length, 0);
  // A 401 reads the settings again and tries once more at once (F59): no flash of "offline".
  const w = world({ settingsText: [settings('b'.repeat(32)), settings()], listener: (m, path, h) => (h['X-Adm-Bridge'] === SECRET ? { status: 200, body: summary } : { status: 401 }) });
  assert.equal((await w.bridge.panelSummary()).state, 'ok');
  assert.equal(w.requests.length, 2);
  // A failed connection drops the settings: Administratum restarted on another port is found (F53).
  const moved = world({ settingsText: [settings(SECRET, 7771), settings(SECRET, 7772)], listener: (m, path, h, b, port) => (port === 7771 ? { fail: true } : { status: 200, body: summary }) });
  assert.equal((await moved.bridge.panelSummary()).state, 'offline');
  assert.equal((await moved.bridge.panelSummary()).state, 'ok');
  assert.deepEqual(moved.requests.map((r) => r.port), [7771, 7772]);
  assert.ok(moved.logs.some((l) => l.startsWith('panel: summary not read')), 'the failure is logged (F62)');
  assert.ok(!moved.logs.some((l) => l.includes(SECRET)), 'never the secret');
  // The panel's refusals never drop the main loop's settings (F69): its next long-poll still goes out.
  {
    const c = await connected({ listener: (m, path) => {
      if (path === '/orca/hello') return { status: 200, body: { protocol: PROTOCOL, accepted: true } };
      if (path === '/orca/events') return { status: 204 };
      if (path === '/orca/summary') return { status: 401 };
      return null;
    } });
    assert.equal((await c.bridge.panelSummary()).state, 'offline');
    c.release();
    for (let i = 0; i < 5; i++) await settle();
    assert.equal(c.holds.length, 1, 'the main loop polls again');
    assert.ok(c.requests.filter((r) => r.path === '/orca/next').length >= 1);
    assert.equal(c.requests.filter((r) => r.path === '/orca/hello').length, 0, 'no reconnect: the session kept its settings');
    c.bridge.stop();
    await c.run;
  }

  const T = summary.petitions[0].terminalId;
  const f = world({ host: { 'terminal.focus': { focused: true } } });
  assert.deepEqual(await f.bridge.panelFocus({ terminalId: T }), { focused: true });
  assert.deepEqual(await f.bridge.panelFocus({ terminalId: 'term_x; rm' }), { focused: false });
  assert.deepEqual(await f.bridge.panelFocus(null), { focused: false });
  assert.deepEqual(f.calls, [{ method: 'terminal.focus', params: { terminalId: T } }], 'only the valid handle reaches Orca');
  const g = world({ host: { 'terminal.focus': () => { throw new Error('gone'); } } });
  assert.deepEqual(await g.bridge.panelFocus({ terminalId: T }), { focused: false });
}

// Second review (F90, F95, F98).
{
  const summary = read('fixtures/protocol/summary.json');
  // Another service on the old port answers anything but a summary (F90): the settings are read again, so the
  // secret stops going there and Administratum is found on its new port.
  for (const status of [404, 500, 200]) {
    const w = world({ settingsText: [settings(SECRET, 7771), settings(SECRET, 7772)], listener: (m, path, h, b, port) => (port === 7771 ? { status, body: status === 200 ? {} : undefined } : { status: 200, body: summary }) });
    await w.bridge.panelSummary();
    assert.equal((await w.bridge.panelSummary()).state, 'ok', `after ${status}`);
    assert.deepEqual(w.requests.map((r) => r.port), [7771, 7772]);
  }
  // A refused answer's body is let go, never left open (F95).
  const r = world({ listener: () => ({ status: 500 }) });
  await r.bridge.panelSummary();
  assert.equal(r.cancelled, 1);
  // A slow failure on old settings never drops newer ones (F95): no extra settings read.
  {
    const w = world({ settingsText: [settings(SECRET, 7771), settings(SECRET, 7772)], listener: (m, path, h, b, port) => (port === 7772 ? { status: 200, body: summary } : null) });
    const inner = w.deps.fetch, held = [];
    w.deps.fetch = (url, init) => (url.includes(':7771/') ? new Promise((res, rej) => held.push(rej)) : inner(url, init));
    const a = w.bridge.panelSummary();
    const b = w.bridge.panelSummary();
    held[1](new TypeError('fetch failed'));
    assert.equal((await b).state, 'offline');
    assert.equal((await w.bridge.panelSummary()).state, 'ok', 'new settings, new port');
    held[0](new TypeError('fetch failed'));
    await a;
    assert.equal((await w.bridge.panelSummary()).state, 'ok');
    assert.equal(w.requests.filter((q) => q.port === 7772).length, 2, 'still on the new settings');
    assert.equal(w.reads, 2, 'the late failure dropped nothing: no third read');
  }
  // Every failed focus is logged (F98), and a "starting" answer clears the summary's last log, so a second outage is
  // logged too.
  const T = summary.petitions[0].terminalId;
  const g = world({ host: { 'terminal.focus': () => { const e = new Error('gone'); e.code = 'gone'; throw e; } } });
  await g.bridge.panelFocus({ terminalId: T });
  await g.bridge.panelFocus({ terminalId: T });
  assert.equal(g.logs.filter((l) => l.startsWith('panel: focus failed')).length, 2);
  let status = 500;
  const o = world({ listener: () => ({ status }) });
  await o.bridge.panelSummary();
  status = 204;
  await o.bridge.panelSummary();
  status = 500;
  await o.bridge.panelSummary();
  assert.equal(o.logs.filter((l) => l === 'panel: summary HTTP 500').length, 2);
}

// A button's act (actions spec D26): checked before anything is sent, POSTed with the secret, each answer to its error.
{
  const vigil = read('fixtures/protocol/act-vigil.json');
  const outcomes = [];
  for (const [status, body, want] of [
    [204, undefined, { ok: true }],
    [403, undefined, { ok: false, error: 'off' }],
    [404, undefined, { ok: false, error: 'gone' }],
    [409, { error: 'could not open the checks page' }, { ok: false, error: 'failed', reason: 'could not open the checks page' }],
    [409, { error: '\u001b[31mred\u001b[0m' }, { ok: false, error: 'failed', reason: 'red' }],
    [401, undefined, { ok: false, error: 'offline' }],
    [500, undefined, { ok: false, error: 'offline' }],
  ]) {
    const w = world({ listener: (m, path) => (path === '/orca/act' ? { status, body } : null) });
    outcomes.push(await w.bridge.panelAct(vigil));
    assert.deepEqual(w.requests.map((r) => [r.method, r.path, r.headers['X-Adm-Bridge'], r.headers['Content-Type'], r.redirect, r.body]), [['POST', '/orca/act', SECRET, 'application/json', 'error', vigil]], `${status}: one checked POST, never through a redirect`);
    assert.deepEqual(outcomes.at(-1), want, `HTTP ${status}`);
  }
  // A bad body is refused here: nothing is sent, not even the settings read.
  const w = world({ listener: () => ({ status: 204 }) });
  for (const bad of read('fixtures/protocol/act-bad.json')) assert.deepEqual(await w.bridge.panelAct(bad), { ok: false, error: 'bad' }, JSON.stringify(bad));
  assert.deepEqual([w.requests.length, w.reads], [0, 0]);
  // Not reachable: offline, logged without the secret; no settings: offline, no request.
  const down = world({ listener: () => ({ fail: true }) });
  assert.deepEqual(await down.bridge.panelAct(vigil), { ok: false, error: 'offline' });
  assert.ok(down.logs.includes('panel: vigil not sent (TypeError)') && !down.logs.some((l) => l.includes(SECRET)));
  const none = world({ settingsText: [null] });
  assert.deepEqual(await none.bridge.panelAct(vigil), { ok: false, error: 'offline' });
  assert.equal(none.requests.length, 0);
  // A refused secret drops the settings: the next act reads them again (F90).
  let n = 0;
  const auth = world({ settingsText: [settings('b'.repeat(32)), settings()], listener: () => (n++ === 0 ? { status: 401 } : { status: 204 }) });
  await auth.bridge.panelAct(vigil);
  assert.deepEqual(await auth.bridge.panelAct(vigil), { ok: true });
  assert.equal(auth.reads, 2);
}

console.log('bridge: ok');
