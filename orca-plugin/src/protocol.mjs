// The wire protocol between this plugin and Administratum's loopback listener (spec:
// docs/superpowers/specs/2026-12-05-orca-plugin-bridge-design.md). Plain JavaScript, no build step: the worker
// imports it, and `node orca-plugin/protocol.test.mjs` checks it in CI without Orca. The Rust side
// (src-tauri/src/orcabridge/protocol.rs) reads PROTOCOL from this file in a test, and both sides parse the
// fixtures in orca-plugin/fixtures/protocol/.

/** The protocol version, sent in `hello`. This file is its only writer. */
export const PROTOCOL = 1;
/** At most this many events in one `POST /orca/events`. */
export const MAX_EVENTS = 50;
/** Caps on the strings sent, in characters. The Rust side refuses longer ones. */
export const MAX_ID = 128;
export const MAX_TITLE = 200;
export const MAX_PATH = 1024;
/** At most this many agents in one `snapshot` event (the Rust side refuses more). */
export const MAX_SNAPSHOT = 200;
/** `snapshotEvents` splits a long list in pieces of this many agents, so one event stays well under MAX_BODY. */
export const SNAPSHOT_CHUNK = 25;
/** The listener's body limit in bytes; a batch is cut to stay under it. */
export const MAX_BODY = 65536;
/** A screen read sends at most this many lines, each at most MAX_LINE code points. */
export const MAX_LINES = 200;
export const MAX_LINE = 1000;
/** The panel's acts (POST /orca/act, spec 2026-12-06-orca-panel-actions-design.md D26): the names, the body at most, a
 *  session id at most. The Rust side's test reads each line. */
export const ACTS = ['vigil', 'silence', 'open', 'ci'];
export const MAX_ACT_BODY = 1024;
export const MAX_SESSION = 64;

const utf8 = new TextEncoder();

const STATES = new Set(['working', 'blocked', 'waiting', 'done']);
const TERMINAL = /^term_[0-9a-f-]{36}$/;

// Capped in code points, as the Rust side counts `chars()`: never a split surrogate pair, which serde_json refuses.
const str = (v, max) => (typeof v === 'string' && v.length > 0 ? (v.length <= max ? v : Array.from(v).slice(0, max).join('')) : null);
/** A terminal handle the Rust side accepts, else null: one odd payload must not cost the whole batch. */
const terminal = (v) => (typeof v === 'string' && TERMINAL.test(v) ? v : null);
const num = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : null);

/** The agent's state that counts: `mainAgent.state` first (F12: a chat session's top-level state stays `working`). */
export function effectiveState(p) {
  const s = p?.mainAgent?.state ?? p?.state;
  return STATES.has(s) ? s : null;
}

/** An `agent.status.changed` payload as the protocol's `agent` event, or null when it has no valid state. */
export function agentEvent(p) {
  const state = effectiveState(p);
  const receivedAt = num(p?.receivedAt);
  if (!state || receivedAt === null) return null;
  return {
    type: 'agent',
    sessionId: str(p.sessionId, MAX_ID),
    terminalId: terminal(p.terminalId),
    workspaceListId: str(p.workspaceListId, MAX_ID),
    title: str(p.title, MAX_TITLE),
    state,
    outcome: str(p.mainAgent?.outcome, MAX_ID),
    stateStartedAt: num(p.mainAgent?.stateStartedAt) ?? receivedAt,
    receivedAt,
  };
}

/** Same agent, same state, same start: Orca repeats these (F13). */
export function dedupKey(e) {
  return `${e.sessionId ?? e.terminalId ?? ''}|${e.state}|${e.stateStartedAt}`;
}

/** The result of `agents.list` as a `snapshot` event (sent after `hello` and after each reconnect). */
export function snapshotEvent(list) {
  return { type: 'snapshot', agents: snapshotAgents(list).slice(0, MAX_SNAPSHOT) };
}

function snapshotAgents(list) {
  return (Array.isArray(list?.agents) ? list.agents : [])
    .map((a) => {
      const state = STATES.has(a?.state) ? a.state : null;
      return state && {
        sessionId: str(a.sessionId, MAX_ID),
        terminalId: terminal(a.terminalId),
        title: str(a.title, MAX_TITLE),
        state,
        stateStartedAt: num(a.stateStartedAt),
      };
    })
    .filter(Boolean);
}

/** The same, split in events of at most SNAPSHOT_CHUNK agents (the Rust side applies each agent on its own). */
export function snapshotEvents(list) {
  const all = snapshotAgents(list);
  const parts = [];
  for (let i = 0; i < all.length; i += SNAPSHOT_CHUNK) parts.push({ type: 'snapshot', agents: all.slice(i, i + SNAPSHOT_CHUNK) });
  return parts.length ? parts : [{ type: 'snapshot', agents: [] }];
}

export function workspaceCreated(p) {
  const id = str(p?.workspaceListId, MAX_ID), path = str(p?.path, MAX_PATH);
  return id && path ? { type: 'workspaceCreated', workspaceListId: id, path, branch: str(p.branch, MAX_ID) } : null;
}

export function workspaceRemoved(p) {
  const id = str(p?.workspaceListId, MAX_ID), path = str(p?.path, MAX_PATH);
  return id && path ? { type: 'workspaceRemoved', workspaceListId: id, path } : null;
}

/** The focused workspace (`workspace.changed`), with the path the worker looked up in `workspace.list`. */
export function workspaceFocus(context, path) {
  return {
    type: 'workspaceFocus',
    workspaceListId: str(context?.workspaceId, MAX_ID),
    path: str(path, MAX_PATH),
    branch: str(context?.branch, MAX_ID),
  };
}

export function hello(pluginVersion, orcaVersion) {
  return { protocol: PROTOCOL, plugin: str(pluginVersion, MAX_ID), orca: str(orcaVersion, MAX_ID) };
}

/** A batch of events for `POST /orca/events`: nulls dropped, at most MAX_EVENTS. */
export function eventsBody(events) {
  return { events: events.filter(Boolean).slice(0, MAX_EVENTS) };
}

/** A command from `GET /orca/next`, checked before anything runs (D13: `focus` and `read` only). */
export function parseCommand(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return { ok: false, error: 'not an object' };
  const keys = Object.keys(c).sort().join(',');
  if (keys !== 'id,kind,terminalId') return { ok: false, error: 'unexpected fields' };
  if (typeof c.id !== 'string' || c.id.length === 0 || c.id.length > MAX_ID) return { ok: false, error: 'bad id' };
  if (c.kind !== 'focus' && c.kind !== 'read') return { ok: false, error: 'unknown kind' };
  if (typeof c.terminalId !== 'string' || !TERMINAL.test(c.terminalId)) return { ok: false, error: 'bad terminal' };
  return { ok: true, command: { id: c.id, kind: c.kind, terminalId: c.terminalId } };
}

/** The body of `POST /orca/result`. A screen keeps its newest lines (the dialog sits at the bottom): at most
 *  MAX_LINES, each capped at MAX_LINE code points, and no more than fit under MAX_BODY. */
export function result(id, outcome) {
  if (!outcome.ok) return { id, ok: false, error: str(outcome.error, MAX_TITLE) ?? 'failed' };
  if (!outcome.lines) return { id, ok: true };
  const lines = [];
  let bytes = 256; // the envelope
  for (const raw of outcome.lines.slice(-MAX_LINES).reverse()) {
    const l = str(String(raw), MAX_LINE) ?? '';
    bytes += utf8.encode(JSON.stringify(l)).length + 1;
    if (bytes > MAX_BODY) break;
    lines.unshift(l);
  }
  return { id, ok: true, lines };
}

/** A session id the panel may send back (D31): the Rust side's `valid_session`. */
const SESSION = /^[A-Za-z0-9_.:-]+$/;
/** A session id, checked, else null. */
export const sessionOf = (v) => (typeof v === 'string' && v.length <= MAX_SESSION && SESSION.test(v) ? v : null);
/** The body of `POST /orca/act` (D26), checked as the Rust side's `Act` checks it: one of ACTS, exactly its fields, a
 *  session id of the checked shape, a department 1-MAX_ID characters with no control character. Else null. */
export function act(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return null;
  const keys = Object.keys(a).sort().join(',');
  switch (a.act) {
    case 'vigil': return keys === 'act,arm' && typeof a.arm === 'boolean' ? { act: 'vigil', arm: a.arm } : null;
    case 'silence': return keys === 'act,on' && typeof a.on === 'boolean' ? { act: 'silence', on: a.on } : null;
    case 'open': return keys === 'act,session' && sessionOf(a.session) ? { act: 'open', session: a.session } : null;
    case 'ci': return keys === 'act,dept' && typeof a.dept === 'string' && a.dept.length > 0 && Array.from(a.dept).length <= MAX_ID && !/[\u0000-\u001f\u007f-\u009f]/.test(a.dept) ? { act: 'ci', dept: a.dept } : null;
    default: return null;
  }
}

/** The CI lamp states (registry::CiStatus). */
export const CI_STATES = ['running', 'pass', 'fail', 'timeout', 'error', 'none'];

/** The agents the panel names; another one shows no agent label (F56). */
export const AGENTS = new Set(['claude', 'opencode', 'antigravity']);
const THEME = /^[a-z0-9_-]{1,32}$/;
/** The display fonts a palette may name (src-tauri/src/orcabridge/look.rs FONTS, ui/themepack.js FONTS; a test reads it). */
export const FONTS = ["'VT323', monospace", "'Pirata One', serif"];
/** The palette keys Administratum sends (src-tauri/src/orcabridge/look.rs PALETTE; a test there reads this line). */
export const PALETTE = ['--bg', '--bar', '--ink', '--dim', '--light', '--edge', '--btn', '--copper', '--outline', '--bone', '--iron', '--green', '--red', '--pink', '--blood', '--glow', '--wax', '--alarm', '--flame', '--on-blood', '--plaque', '--yes', '--paper', '--paper-edge', '--paper-hi', '--paper-line', '--paper-shade', '--paper-ink', '--paper-ink-2', '--paper-accent', '--leather', '--rod-hi', '--rod', '--rod-lo', '--rod-edge', '--display'];
const COLOUR = /^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|rgba?\([0-9 .,%/]{1,40}\))$/i;
const list = (v) => (Array.isArray(v) ? v.slice(0, MAX_SNAPSHOT) : []);
// A time a Date can hold; 0 is no time (F57).
const time = (v) => (Number.isFinite(v) && v > 0 && v <= 8.64e15 ? v : null);
// Text shown to the person (F55): escape sequences (CSI, and OSC whole: a hyperlink, a title, F92), control
// characters and direction marks dropped, not spaced, so styled text keeps its shape; tab and line breaks stay for the
// white space fold; trimmed, then capped; blank is null.
const CONTROL = /\u001b\[[0-9;?]*[ -\/]*[@-~]|\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)|[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const shown = (v, max) => (typeof v === 'string' ? str(v.replace(CONTROL, '').replace(/\s+/g, ' ').trim(), max) : null);
/** The reason of a refused act (`{"error": ...}` of a 409, D26), cleaned like shown text; null for none. */
export const reasonOf = (raw) => shown(raw?.error, MAX_TITLE);

/** A palette as the summary carries it: the keys of PALETTE only (F96), each a colour or, for --display, a shipped font. */
function paletteOf(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v).filter(([k, c]) => PALETTE.includes(k) && typeof c === 'string' && (k === '--display' ? FONTS.includes(c) : COLOUR.test(c))));
}

/** `GET /orca/summary`'s answer, checked: unknown agents, missing names and odd times are dropped or nulled, every
 *  string cleaned and capped. Null when it is not a summary of this protocol. */
export function summaryOf(raw) {
  if (!raw || typeof raw !== 'object' || raw.protocol !== PROTOCOL) return null;
  const agent = (v) => (AGENTS.has(v) ? v : null);
  return {
    app: shown(raw.app, MAX_ID),
    at: time(raw.at),
    outside: list(raw.outside).filter((o) => shown(o?.name, MAX_ID)).map((o) => ({
      id: sessionOf(o.id), // only a session the panel can open carries one (D31)
      name: shown(o.name, MAX_ID), dept: shown(o.dept, MAX_ID), agent: agent(o.agent), status: shown(o.status, MAX_ID),
      sinceMs: time(o.sinceMs), title: shown(o.title, MAX_TITLE),
    })),
    petitions: list(raw.petitions).filter((p) => shown(p?.name, MAX_ID)).map((p) => ({
      name: shown(p.name, MAX_ID), dept: shown(p.dept, MAX_ID), agent: agent(p.agent), sinceMs: time(p.sinceMs),
      asks: shown(p.asks, MAX_TITLE), terminalId: terminal(p.terminalId),
    })),
    vigil: { armed: raw.vigil?.armed === true, deadline: time(raw.vigil?.deadline) },
    quiet: raw.quiet === true,
    actions: ACTS.filter((a) => list(raw.actions).includes(a)), // the acts the app takes now, in ACTS's order (D27)
    silencedUntil: time(raw.silencedUntil), // a silence from the panel, apart from the window (D30)
    ci: list(raw.ci).filter((l) => shown(l?.dept, MAX_ID)).map((l) => ({ // the departments' main lamps (D32)
      dept: shown(l.dept, MAX_ID), state: CI_STATES.includes(l.state) ? l.state : null, failed: shown(l.failed, MAX_ID),
    })),
    theme: typeof raw.theme === 'string' && THEME.test(raw.theme) ? raw.theme : null,
    palette: paletteOf(raw.palette),
  };
}

/** A terminal handle as the panel's focus request gives it, else null. */
export const terminalOf = terminal;
