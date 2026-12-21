// The plugin's client side of the bridge (spec: docs/superpowers/specs/2026-12-05-orca-plugin-bridge-design.md):
// discovery, hello, the event forwarder and the long-poll loop. Plain JavaScript with every effect passed in, so
// `node orca-plugin/bridge.test.mjs` checks it in CI without Orca; `src/worker.ts` wires it to the worker API.

import * as P from './protocol.mjs';

/** This plugin's version (D11). `orca-plugin.json` holds the same value; a test keeps them equal. */
export const PLUGIN_VERSION = '0.3.0';
/** The listener's port when settings.json does not name one; the Rust side's `server::DEFAULT_PORT`. */
export const DEFAULT_PORT = 7771;
/** The header that carries the secret. */
export const HEADER = 'X-Adm-Bridge';
/** Waits between connection attempts: 1 s, 2 s, 5 s, then 15 s. */
export const BACKOFF = [1000, 2000, 5000, 15000];
/** Events are sent at most this often. */
export const BATCH_MS = 100;
/** Events kept while Administratum is away; older ones go first. */
export const MAX_QUEUE = 500;
/** A held `GET /orca/next` ends after 25 s on the Rust side; past this the plugin gives up on it. */
export const POLL_TIMEOUT_MS = 40000;
/** The panel's summary request gives up after this long (the panel asks again 2 s later). */
export const PANEL_TIMEOUT_MS = 3000;
/** A button's act gives up after this long (opening a page starts a program). */
export const ACT_TIMEOUT_MS = 5000;
/** Bytes kept free in a batch for `{"events":[]}`. */
const BODY_SLACK = 64;
const utf8 = new TextEncoder();
/** `workspace.list` is asked again on an unknown workspace at most this often. */
const LIST_REFRESH_MS = 2000;

/** The status-bar item's states (spec: one item `adm`). */
export const STATUS = {
  on: { text: 'Administratum ✓', tone: 'success', tooltip: 'Connected to Administratum' },
  off: { text: 'Administratum · off', tone: 'neutral', tooltip: 'Administratum is not running, or its listener is off' },
  protocol: { text: 'Administratum · protocol?', tone: 'warning', tooltip: 'This plugin and Administratum speak different protocol versions: update the older one' },
};

/** Administratum's config folder (Tauri's app_config_dir), the same rule as `tools/adm.mjs`. */
export function settingsPath(platform, env, home, join) {
  const dir = platform === 'win32' ? env.APPDATA
    : platform === 'darwin' ? join(home, 'Library', 'Application Support')
    : env.XDG_CONFIG_HOME || join(home, '.config');
  return dir ? join(dir, 'com.arylmera.administratum', 'settings.json') : null;
}

/** Port and secret from settings.json's text, or null when the file or the secret is not there yet. The port rule
 *  is the Rust side's `orcabridge::conf`: absent, malformed or under 1024 means the default. */
export function readConf(text) {
  let v;
  try { v = JSON.parse(text); } catch { return null; }
  const secret = v?.['bridge.secret'];
  if (typeof secret !== 'string' || secret.length === 0) return null;
  const p = v['bridge.port'];
  const port = Number.isInteger(p) && p >= 1024 && p <= 65535 ? p : DEFAULT_PORT;
  return { port, secret };
}

export const backoff = (attempt) => BACKOFF[Math.min(attempt, BACKOFF.length - 1)];

/**
 * deps: { fetch, readSettings() -> string (throws when absent), call(method, params) -> Promise (Orca host),
 *         status(state), log(msg), sleep(ms) -> Promise, setTimeout, clearTimeout, now() -> ms,
 *         orcaVersion: string|null }
 */
export function createBridge(deps) {
  let stopped = false;
  let connected = false;
  let conf = null;
  let queue = [];
  let flushTimer = null;
  let flushing = Promise.resolve();
  let chain = Promise.resolve();
  let lastStatus = null;
  let lastError = null;
  const abort = new AbortController();
  const lastKey = new Map();
  /** workspace.list id -> { hostId, path } */
  let workspaces = new Map();
  let listedAt = -Infinity;

  const setStatus = (s) => {
    if (s !== lastStatus) { lastStatus = s; deps.status(s); }
  };
  // One log line per distinct failure, so a long outage does not flood `orca plugin logs`. Never the secret.
  const logOnce = (msg) => {
    if (msg !== lastError) { lastError = msg; deps.log(msg); }
  };

  const request = (method, path, body, extra = {}) => deps.fetch(`http://127.0.0.1:${conf.port}${path}`, {
    method,
    headers: { [HEADER]: conf.secret, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    ...extra,
  });

  async function listWorkspaces(force) {
    if (!force && deps.now() - listedAt < LIST_REFRESH_MS) return;
    listedAt = deps.now();
    try {
      const r = await deps.call('workspace.list', {});
      const m = new Map();
      for (const w of r?.workspaces ?? []) if (w?.id) m.set(w.id, { hostId: w.hostId, path: w.path });
      workspaces = m;
    } catch (e) {
      logOnce(`workspace.list failed: ${e?.code ?? e?.message ?? e}`);
    }
  }

  /** The workspace as `workspace.list` gives it, asked again once when unknown. */
  async function workspace(id) {
    if (!id) return null;
    if (!workspaces.has(id)) await listWorkspaces(false);
    return workspaces.get(id) ?? null;
  }

  /** D5: only workspaces on this machine. An unknown workspace is not known to be local, so it is left out. */
  const isLocal = (w) => w?.hostId === 'local';

  function push(e) {
    if (!e) return;
    queue.push(e);
    if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
    schedule();
  }

  function schedule() {
    if (!connected || flushTimer || queue.length === 0) return;
    flushTimer = deps.setTimeout(() => { flushTimer = null; flushing = flushing.then(flush); }, BATCH_MS);
  }

  /** The head of the queue that fits one POST: at most MAX_EVENTS, and under MAX_BODY bytes (an event too big
   *  alone is sent alone; the listener refuses it, and it is dropped like any refused batch). */
  function nextBatch() {
    const batch = [];
    let bytes = BODY_SLACK;
    for (const e of queue) {
      const size = utf8.encode(JSON.stringify(e)).length + 1;
      if (batch.length === P.MAX_EVENTS || (batch.length > 0 && bytes + size > P.MAX_BODY)) break;
      batch.push(e);
      bytes += size;
    }
    return batch;
  }

  async function flush() {
    if (!connected || queue.length === 0) return;
    const batch = nextBatch();
    try {
      const r = await request('POST', '/orca/events', P.eventsBody(batch));
      if (r.status === 401) {
        // The secret changed: the batch waits for the next connection.
        logOnce('events refused: HTTP 401');
        connected = false;
      } else {
        // Sent, or refused (400, 413): a refused batch would be refused again forever, so it goes either way.
        queue = queue.slice(batch.length);
        if (!r.ok) logOnce(`events refused: HTTP ${r.status}`);
      }
    } catch (e) {
      logOnce(`events not sent: ${e?.message ?? e}`);
    }
    schedule();
  }

  // Events go through one chain, so the awaited workspace look-ups never reorder them.
  const enqueue = (fn) => { chain = chain.then(fn).catch((e) => logOnce(`event dropped: ${e?.message ?? e}`)); return chain; };

  function onAgent(p) {
    return enqueue(async () => {
      const e = P.agentEvent(p);
      if (!e) return;
      if (!isLocal(await workspace(e.workspaceListId))) return;
      const id = e.sessionId ?? e.terminalId;
      const key = P.dedupKey(e);
      if (id && lastKey.get(id) === key) return; // F13: Orca repeats one state 2 to 4 times
      if (id) {
        if (e.sessionId && e.terminalId) lastKey.delete(e.terminalId);
        lastKey.set(id, key);
      }
      push(e);
    });
  }

  function onWorkspaceCreated(p) {
    return enqueue(async () => {
      await listWorkspaces(true);
      if (isLocal(workspaces.get(p?.workspaceListId))) push(P.workspaceCreated(p));
    });
  }

  function onWorkspaceRemoved(p) {
    return enqueue(async () => {
      const known = workspaces.get(p?.workspaceListId);
      workspaces.delete(p?.workspaceListId);
      // Removing a workspace Administratum never had changes nothing there, so only a known remote one is held back.
      if (!known || isLocal(known)) push(P.workspaceRemoved(p));
    });
  }

  function onWorkspaceChanged(p) {
    return enqueue(async () => {
      const ctx = p?.context ?? null;
      const w = await workspace(ctx?.workspaceId);
      // A focused workspace that is not local is sent as "no local focus".
      push(isLocal(w) ? P.workspaceFocus(ctx, w.path) : P.workspaceFocus(null, null));
    });
  }

  /** `agents.list` answers for one workspace at a time: the snapshot asks each local one. */
  async function snapshot() {
    await listWorkspaces(true);
    const agents = [];
    for (const [id, w] of workspaces) {
      if (!isLocal(w)) continue;
      try {
        const r = await deps.call('agents.list', { workspaceId: id });
        agents.push(...(r?.agents ?? []));
      } catch (e) {
        logOnce(`agents.list failed: ${e?.code ?? e?.message ?? e}`);
      }
    }
    return P.snapshotEvents({ agents });
  }

  /** One command from `GET /orca/next` (P4): checked by `parseCommand` before anything runs (D13: `focus` and
   *  `read` only, a terminal handle of the right shape), run on the host, and its result posted back by id. A
   *  refusal or a failure is an error result with a fixed string or the host's error code, never its message. */
  async function runCommand(text) {
    let raw;
    try { raw = JSON.parse(text); } catch { return; } // no id to answer: the app's wait runs out and it uses the CLI
    const checked = P.parseCommand(raw);
    const id = typeof raw?.id === 'string' && raw.id.length > 0 && raw.id.length <= P.MAX_ID ? raw.id : null;
    if (!id) return;
    let outcome;
    if (!checked.ok) {
      outcome = { ok: false, error: checked.error };
    } else {
      const { kind, terminalId } = checked.command;
      try {
        if (kind === 'focus') {
          const r = await deps.call('terminal.focus', { terminalId });
          outcome = r?.focused ? { ok: true } : { ok: false, error: 'not focused' };
        } else {
          const r = await deps.call('terminal.read', { terminalId, maxLines: P.MAX_LINES });
          outcome = { ok: true, lines: Array.isArray(r?.lines) ? r.lines : [] };
        }
      } catch (e) {
        outcome = { ok: false, error: typeof e?.code === 'string' ? e.code : 'host error' };
      }
    }
    try {
      const r = await request('POST', '/orca/result', P.result(id, outcome));
      if (!r.ok) logOnce(`result refused: HTTP ${r.status}`);
    } catch (e) {
      logOnce(`result not sent: ${e?.message ?? e}`);
    }
  }

  // The panel's own settings: dropping them never touches the main loop's `conf` (F69).
  let panelConf = null;
  let panelError = null;
  const panelLog = (msg) => {
    if (msg !== panelError) { panelError = msg; deps.log(msg); }
  };
  // Only the settings this answer used: a slower, older failure never drops newer ones (F95).
  const drop = (c) => { if (panelConf === c) panelConf = null; };

  /** The panel's data (D20, D25): Administratum's summary, or why there is none: `waiting` (none built yet), `old`
   *  (an Administratum without the route, or of an older protocol), `plugin-old` (Administratum speaks a newer
   *  protocol: this plugin is the one to update, F59), `offline` (not reachable, no settings, or the secret refused).
   *  A refused secret is read again and tried once more at once (F59); a failed connection, or any answer but a
   *  summary, drops the settings, so a restart on another port is found (F53, F90). Never follows a redirect, which could carry the secret elsewhere. */
  async function panelSummary() {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (!panelConf) {
        try { panelConf = readConf(deps.readSettings()); } catch { panelConf = null; }
        if (!panelConf) { panelLog('panel: no Administratum settings'); return { state: 'offline' }; }
      }
      const c = panelConf;
      let r;
      try {
        r = await deps.fetch(`http://127.0.0.1:${c.port}/orca/summary`, { method: 'GET', headers: { [HEADER]: c.secret }, redirect: 'error', signal: AbortSignal.timeout(PANEL_TIMEOUT_MS) });
      } catch (e) {
        drop(c);
        panelLog(`panel: summary not read (${e?.name ?? 'error'})`);
        return { state: 'offline' };
      }
      if (r.status === 204) { panelError = null; return { state: 'waiting' }; }
      if (r.status !== 200) {
        // Anything but an answer: the settings are read again next time, so the secret never keeps going to a port
        // another process took (F90), and the body is let go (F95).
        drop(c);
        void r.body?.cancel?.().catch?.(() => {});
        if (r.status === 401) { panelLog('panel: summary refused (HTTP 401)'); continue; }
        if (r.status === 404) return { state: 'old' };
        panelLog(`panel: summary HTTP ${r.status}`);
        return { state: 'offline' };
      }
      let raw;
      try { raw = await r.json(); } catch { drop(c); panelLog('panel: summary not JSON'); return { state: 'offline' }; }
      const summary = P.summaryOf(raw);
      if (summary) { panelError = null; return { state: 'ok', summary }; }
      drop(c);
      return { state: Number.isInteger(raw?.protocol) && raw.protocol > P.PROTOCOL ? 'plugin-old' : 'old' };
    }
    return { state: 'offline' };
  }

  /** A petition row's click (D23): focus its Orca terminal, a valid handle only. */
  async function panelFocus(input) {
    const terminalId = P.terminalOf(input?.terminalId);
    if (!terminalId) return { focused: false };
    try {
      const r = await deps.call('terminal.focus', { terminalId });
      return { focused: r?.focused === true };
    } catch (e) {
      deps.log(`panel: focus failed (${e?.code ?? 'error'})`); // each click the person made (F98)
      return { focused: false };
    }
  }

  /** A button's act (actions spec D26): checked first (protocol.mjs `act`), sent with the secret, never through a
   *  redirect. { ok: true } once done (204), else { ok: false, error, reason? }: `bad` (refused here, nothing sent),
   *  `off` (403: the switch in Administratum is off), `gone` (404: no such session or department now), `failed` (409,
   *  with the app's reason), `offline` (not reachable, no settings, the secret refused, or any other answer). */
  async function panelAct(input) {
    const body = P.act(input);
    if (!body) return { ok: false, error: 'bad' };
    if (!panelConf) {
      try { panelConf = readConf(deps.readSettings()); } catch { panelConf = null; }
    }
    const c = panelConf;
    if (!c) return { ok: false, error: 'offline' };
    let r;
    try {
      r = await deps.fetch(`http://127.0.0.1:${c.port}/orca/act`, { method: 'POST', headers: { [HEADER]: c.secret, 'Content-Type': 'application/json' }, body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(ACT_TIMEOUT_MS) });
    } catch (e) {
      drop(c);
      deps.log(`panel: ${body.act} not sent (${e?.name ?? 'error'})`); // each click the person made (F98)
      return { ok: false, error: 'offline' };
    }
    if (r.status === 204) return { ok: true };
    if (r.status === 409) {
      let raw = null;
      try { raw = await r.json(); } catch { raw = null; }
      deps.log(`panel: ${body.act} failed`);
      return { ok: false, error: 'failed', reason: P.reasonOf(raw) };
    }
    void r.body?.cancel?.().catch?.(() => {});
    if (r.status === 403) return { ok: false, error: 'off' };
    if (r.status === 404) return { ok: false, error: 'gone' };
    drop(c); // a refused secret or any other answer: the settings are read again next time (F90)
    deps.log(`panel: ${body.act} HTTP ${r.status}`);
    return { ok: false, error: 'offline' };
  }

  /** One connection: hello, then queued events and a snapshot, then long-polls until something breaks.
   *  Returns 'auth' (re-read settings), 'protocol' (refused) or 'down'. */
  async function session() {
    const r = await request('POST', '/orca/hello', P.hello(PLUGIN_VERSION, deps.orcaVersion));
    if (r.status === 401) return 'auth';
    if (!r.ok) throw new Error(`hello: HTTP ${r.status}`);
    const answer = await r.json();
    if (!answer?.accepted) return 'protocol';
    connected = true;
    lastError = null;
    setStatus('on');
    // Queued events first, then the snapshot, so an old queued state never lands after the current one.
    queue.push(...(await snapshot()));
    lastKey.clear();
    schedule();
    while (!stopped) {
      const n = await request('GET', '/orca/next', null, { signal: AbortSignal.any([abort.signal, AbortSignal.timeout(POLL_TIMEOUT_MS)]) });
      if (n.status === 401) return 'auth';
      if (n.status === 204) continue;
      if (n.status === 200) {
        await runCommand(await n.text());
        continue;
      }
      throw new Error(`next: HTTP ${n.status}`);
    }
    return 'down';
  }

  async function run() {
    let attempt = 0;
    while (!stopped) {
      try {
        conf = readConf(deps.readSettings());
      } catch {
        conf = null;
      }
      if (!conf) {
        setStatus('off');
        logOnce('Administratum settings not found yet');
      } else {
        let outcome;
        try {
          outcome = await session();
        } catch (e) {
          outcome = 'down';
          logOnce(`Administratum not reachable: ${e?.message ?? e}`);
        }
        const was = connected;
        connected = false;
        if (stopped) break;
        if (outcome === 'protocol') {
          setStatus('protocol');
          logOnce('Administratum refused this plugin\'s protocol version');
        } else {
          setStatus('off');
          if (outcome === 'auth') logOnce('Administratum refused the secret: reading settings.json again');
        }
        if (was) attempt = 0;
      }
      await deps.sleep(backoff(attempt++));
    }
  }

  return {
    run,
    stop() {
      stopped = true;
      connected = false;
      abort.abort();
      if (flushTimer) deps.clearTimeout(flushTimer);
      flushTimer = null;
    },
    onAgent,
    panelSummary,
    panelFocus,
    panelAct,
    onWorkspaceCreated,
    onWorkspaceRemoved,
    onWorkspaceChanged,
    /** For tests: what waits to be sent. */
    pending: () => queue.slice(),
    idle: () => chain.then(() => flushing),
  };
}
