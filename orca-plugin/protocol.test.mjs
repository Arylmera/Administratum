// The plugin's wire protocol (src/protocol.mjs) against the observed Orca payloads (fixtures/*.json) and the
// protocol fixtures (fixtures/protocol/*.json) that the Rust side parses too. Plain node, no Orca needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as p from './src/protocol.mjs';

const here = new URL('.', import.meta.url);
const read = (rel) => JSON.parse(readFileSync(new URL(rel, here), 'utf8'));
const orca = (name) => read(`fixtures/${name}.json`);
const wire = (name) => read(`fixtures/protocol/${name}.json`);

// The events fixture is exactly what the builders make of the observed Orca payloads.
{
  const ctx = orca('workspace-changed').context;
  const built = p.eventsBody([
    p.agentEvent(orca('agent-terminal-waiting')),
    p.agentEvent(orca('agent-terminal-first-no-session')),
    p.agentEvent(orca('agent-chat-done-success')),
    p.agentEvent(orca('agent-agy-terminal')),
    p.snapshotEvent(orca('agents-list')),
    p.workspaceFocus(ctx, 'C:/Users/user/git/project-a'),
    p.workspaceCreated({ workspaceListId: ctx.workspaceId, path: 'C:/Users/user/git/project-a-feature', branch: 'feature' }),
    p.workspaceRemoved({ workspaceListId: ctx.workspaceId, path: 'C:/Users/user/git/project-a-feature' }),
  ]);
  assert.deepEqual(built, wire('events'));
}

// F12: a chat session's top-level state stays `working`; `mainAgent` says `done` with its outcome.
{
  const chat = orca('agent-chat-done-success');
  assert.equal(chat.state, 'working', 'fixture: the top-level state');
  const e = p.agentEvent(chat);
  assert.equal(e.state, 'done');
  assert.equal(e.outcome, 'success');
  assert.equal(e.stateStartedAt, chat.mainAgent.stateStartedAt);
}

// An agy terminal has no mainAgent: the top-level state counts and the start falls back to receivedAt.
{
  const agy = orca('agent-agy-terminal');
  assert.equal(agy.mainAgent, undefined, 'fixture: no mainAgent');
  const e = p.agentEvent(agy);
  assert.equal(e.state, agy.state);
  assert.equal(e.stateStartedAt, agy.receivedAt);
}

// No valid state or no receivedAt: no event.
assert.equal(p.agentEvent({ state: 'sleeping', receivedAt: 1 }), null);
assert.equal(p.agentEvent({ state: 'working' }), null);
assert.equal(p.agentEvent(null), null);

// F13: Orca repeats one state; the dedup key is the same for repeats, different for a new start or state.
{
  const a = p.agentEvent(orca('agent-terminal-waiting'));
  assert.equal(p.dedupKey(a), p.dedupKey({ ...a, receivedAt: a.receivedAt + 900 }));
  assert.notEqual(p.dedupKey(a), p.dedupKey({ ...a, stateStartedAt: a.stateStartedAt + 1 }));
  assert.notEqual(p.dedupKey(a), p.dedupKey({ ...a, state: 'working' }));
  const noSession = p.agentEvent(orca('agent-terminal-first-no-session'));
  assert.ok(p.dedupKey(noSession).startsWith('term_'), 'keyed by terminal when the session is unknown');
}

// Strings are capped.
{
  const long = p.agentEvent({ state: 'working', receivedAt: 1, title: 'x'.repeat(5000), sessionId: 'y'.repeat(500) });
  assert.equal(long.title.length, p.MAX_TITLE);
  assert.equal(long.sessionId.length, p.MAX_ID);
}

// Caps count code points, as the Rust side does, and never split a surrogate pair (serde_json refuses a lone one).
{
  const emoji = p.agentEvent({ state: 'working', receivedAt: 1, title: '\u{1F600}'.repeat(p.MAX_TITLE + 5) });
  assert.equal(Array.from(emoji.title).length, p.MAX_TITLE);
  assert.ok(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(emoji.title), 'no lone high surrogate');
}

// A terminal id the Rust side would refuse is sent as null, so one odd payload never costs a whole batch.
{
  assert.equal(p.agentEvent({ state: 'working', receivedAt: 1, terminalId: 'pty-7' }).terminalId, null);
  assert.equal(p.snapshotEvent({ agents: [{ state: 'done', terminalId: 'pty-7' }] }).agents[0].terminalId, null);
}

// A snapshot event holds at most MAX_SNAPSHOT agents; snapshotEvents splits a long list in SNAPSHOT_CHUNK pieces.
{
  const many = { agents: Array.from({ length: p.MAX_SNAPSHOT + 30 }, (_, i) => ({ state: 'working', sessionId: `s${i}` })) };
  assert.equal(p.snapshotEvent(many).agents.length, p.MAX_SNAPSHOT);
  const parts = p.snapshotEvents(many);
  assert.deepEqual(parts.flatMap((e) => e.agents.map((a) => a.sessionId)), many.agents.map((a) => a.sessionId));
  assert.ok(parts.every((e) => e.type === 'snapshot' && e.agents.length <= p.SNAPSHOT_CHUNK));
  assert.deepEqual(p.snapshotEvents({ agents: [] }), [{ type: 'snapshot', agents: [] }], 'an empty snapshot is still sent');
}

// At most MAX_EVENTS per batch; nulls dropped.
assert.equal(p.eventsBody(Array(80).fill({ type: 'snapshot', agents: [] })).events.length, p.MAX_EVENTS);
assert.deepEqual(p.eventsBody([null, undefined]), { events: [] });

// hello carries the protocol number from its one writer.
assert.deepEqual(wire('hello'), { protocol: p.PROTOCOL, plugin: '0.1.0', orca: '1.4.291' });

// Commands: focus and read pass; everything else is refused, an `answer` first of all (D13).
{
  for (const name of ['command-focus', 'command-read']) assert.deepEqual(p.parseCommand(wire(name)), { ok: true, command: wire(name) });
  const good = wire('command-read');
  const refused = [
    [{ ...good, kind: 'answer' }, 'unknown kind'],
    [{ ...good, key: '1' }, 'unexpected fields'],
    [{ id: good.id, kind: 'read' }, 'unexpected fields'],
    [{ ...good, terminalId: 'term_x; rm -rf /' }, 'bad terminal'],
    [{ ...good, terminalId: 'TERM_00000000-0000-4000-8000-000000000001' }, 'bad terminal'],
    [{ ...good, id: '' }, 'bad id'],
    [{ ...good, id: 'x'.repeat(p.MAX_ID + 1) }, 'bad id'],
    [[], 'not an object'],
    [null, 'not an object'],
  ];
  for (const [c, why] of refused) assert.deepEqual(p.parseCommand(c), { ok: false, error: why }, JSON.stringify(c));
}

// Results: the read result carries the lines; an error is capped and never empty.
// A result keeps the newest lines within MAX_LINES, each capped, and its body within MAX_BODY.
{
  const many = p.result('c9', { ok: true, lines: Array.from({ length: p.MAX_LINES + 50 }, (_, i) => `line ${i}`) });
  assert.equal(many.lines.length, p.MAX_LINES);
  assert.equal(many.lines.at(-1), `line ${p.MAX_LINES + 49}`, 'the newest lines are kept: the dialog sits at the bottom');
  const wide = p.result('c9', { ok: true, lines: ['\u{1F600}'.repeat(p.MAX_LINE + 9)] });
  assert.equal(Array.from(wide.lines[0]).length, p.MAX_LINE);
  const heavy = p.result('c9', { ok: true, lines: Array.from({ length: p.MAX_LINES }, () => 'é'.repeat(p.MAX_LINE)) });
  assert.ok(new TextEncoder().encode(JSON.stringify(heavy)).length <= p.MAX_BODY, 'fits one POST');
  assert.ok(heavy.lines.length > 0);
}

assert.deepEqual(wire('result-read'), p.result('c2', { ok: true, lines: orca('terminal-read-dialog').lines }));
assert.deepEqual(wire('result-error'), { id: 'c1', ok: false, error: 'terminal not found' });
assert.deepEqual(p.result('c3', { ok: false }), { id: 'c3', ok: false, error: 'failed' });

// The panel's summary (spec 2026-12-06-orca-panel-design): the shared fixture reads as itself; another protocol,
// an unknown agent, a bad handle and odd times are refused or cleaned; lists and strings are capped.
{
  const raw = JSON.parse(readFileSync(new URL('fixtures/protocol/summary.json', import.meta.url), 'utf8'));
  const s = p.summaryOf(raw);
  const { protocol, ...rest } = raw;
  assert.equal(protocol, p.PROTOCOL);
  assert.deepEqual(s, rest, 'the fixture Rust builds reads back unchanged');
  assert.equal(p.summaryOf({ ...raw, protocol: p.PROTOCOL + 1 }), null);
  assert.equal(p.summaryOf(null), null);
  const odd = p.summaryOf({
    ...raw,
    at: -1,
    petitions: [{ ...raw.petitions[0], agent: 'gemini', terminalId: '../etc', sinceMs: 'now', asks: 'x'.repeat(p.MAX_TITLE + 50) }, { dept: 'no name' }],
    outside: Array.from({ length: p.MAX_SNAPSHOT + 5 }, (_, i) => ({ ...raw.outside[0], name: `n${i}` })),
    vigil: { armed: 'yes', deadline: 9 },
    quiet: 1,
  });
  assert.equal(odd.at, null);
  assert.deepEqual(odd.petitions.map((x) => [x.agent, x.terminalId, x.sinceMs]), [[null, null, null]], 'a row with no name is dropped; an unknown agent has no label (F56)');
  assert.ok(Array.from(odd.petitions[0].asks).length <= p.MAX_TITLE + 1);
  assert.equal(odd.outside.length, p.MAX_SNAPSHOT);
  assert.deepEqual([odd.vigil, odd.quiet], [{ armed: false, deadline: 9 }, false], 'only a real true counts');
  assert.equal(s.theme, 'tier2');
  assert.deepEqual(['../x', 'Tier2', 3, 'a'.repeat(33)].map((theme) => p.summaryOf({ ...raw, theme }).theme), [null, null, null, null], 'a theme is a plain id or nothing');
  // The acts' fields (actions spec D27, D31, D32): an unknown act, a bad session id or lamp state are dropped or nulled.
  const acts = p.summaryOf({ ...raw, actions: ['ci', 'answer', 'vigil', 'vigil'], outside: [{ ...raw.outside[1], id: '../x' }, { ...raw.outside[1], id: 'a'.repeat(p.MAX_SESSION + 1) }], ci: [{ dept: 'D', state: 'exploded', failed: 3 }, { state: 'pass' }], silencedUntil: 'soon' });
  assert.deepEqual(acts.actions, ['vigil', 'ci'], 'known acts only, once each, in ACTS order');
  assert.deepEqual(acts.outside.map((o) => o.id), [null, null]);
  assert.deepEqual(acts.ci, [{ dept: 'D', state: null, failed: null }], 'a lamp with no department is dropped');
  assert.equal(acts.silencedUntil, null);
  assert.deepEqual(p.summaryOf({ ...raw, actions: undefined, ci: undefined }).actions, [], 'an older app: no acts');
  assert.equal(p.terminalOf(raw.petitions[0].terminalId), raw.petitions[0].terminalId);
  assert.equal(p.terminalOf('term_x; rm'), null);
}

// What the panel shows is cleaned (F55): escape sequences, control and direction characters dropped, blanks are no
// name; times a Date cannot hold, and 0, are no time (F57); the palette keeps custom properties with colour values
// and a shipped font only (O12).
{
  const raw = JSON.parse(readFileSync(new URL('fixtures/protocol/summary.json', import.meta.url), 'utf8'));
  const C = (n) => String.fromCharCode(n);
  const dirty = 'a' + C(0x202e) + 'b' + C(0x1b) + '[31mred' + C(0x1b) + '[0m' + C(7) + C(10) + 'next' + C(0x2066);
  const s = p.summaryOf({
    ...raw,
    petitions: [{ ...raw.petitions[0], asks: dirty, sinceMs: 0 }, { ...raw.petitions[0], name: '   ' }],
    vigil: { armed: true, deadline: 9e15 },
    palette: { '--bg': '#060404', '--ink': 'rgb(214, 199, 159)', '--display': "'Pirata One', serif", '--red': 'url(x)', color: '#fff', '--x': 'var(--y)', '--font': 'Comic Sans' },
  });
  assert.equal(s.petitions.length, 1, 'a blank name is no row');
  assert.equal(s.petitions[0].asks, 'abred next', 'dropped, not turned into spaces; a line break still folds to one (F92)');
  assert.equal(s.petitions[0].sinceMs, null);
  assert.equal(s.vigil.deadline, null);
  assert.deepEqual(s.palette, { '--bg': '#060404', '--ink': 'rgb(214, 199, 159)', '--display': "'Pirata One', serif" });
  assert.deepEqual(p.summaryOf({ ...raw, palette: [1] }).palette, {});
  // OSC sequences (a hyperlink, a window title) go whole, and so does the Arabic letter mark (F92).
  const osc = C(0x1b) + ']8;;https://example.com' + C(7) + 'Click' + C(0x1b) + ']8;;' + C(0x1b) + '\\ ' + C(0x1b) + ']0;title' + C(7) + 'Q9' + C(0x61c) + ': build';
  assert.equal(p.summaryOf({ ...raw, petitions: [{ ...raw.petitions[0], asks: osc }] }).petitions[0].asks, 'Click Q9: build');
  // Only the keys Administratum sends (F96): look.rs PALETTE, one list, a Rust test reads this one.
  assert.equal(p.PALETTE.length, 36);
  assert.deepEqual(p.summaryOf({ ...raw, palette: { '--bg': '#000', '--card': '#fff', '--orca-x': '#fff' } }).palette, { '--bg': '#000' });
}

// The panel's acts (actions spec D26): the shared fixtures pass as themselves; every bad body the Rust side refuses is
// refused here too.
{
  for (const f of ['act-vigil', 'act-silence', 'act-open', 'act-ci']) assert.deepEqual(p.act(wire(f)), wire(f), f);
  const bad = wire('act-bad');
  assert.ok(bad.length >= 6, 'the bad bodies are all read');
  for (const b of bad) assert.equal(p.act(b), null, JSON.stringify(b));
  assert.equal(p.act(null), null);
  assert.equal(p.act([]), null);
  assert.equal(p.act({ act: 'ci', dept: 'x'.repeat(p.MAX_ID + 1) }), null, 'a department past MAX_ID');
  assert.deepEqual(p.act({ act: 'ci', dept: 'x'.repeat(p.MAX_ID) }), { act: 'ci', dept: 'x'.repeat(p.MAX_ID) });
  assert.equal(p.act({ act: 'toString' }), null);
}

// Trojan Source (F68): no plugin source carries a direction-override character.
{
  const { readdirSync } = await import('node:fs');
  const ch = (n) => String.fromCharCode(n);
  const bidi = new RegExp('[' + ch(0x200e) + ch(0x200f) + ch(0x202a) + '-' + ch(0x202e) + ch(0x2066) + '-' + ch(0x2069) + ']');
  const files = ['src', 'panel'].flatMap((d) => readdirSync(new URL(d + '/', import.meta.url)).map((f) => d + '/' + f));
  assert.ok(files.length >= 6);
  for (const f of files) assert.ok(!bidi.test(readFileSync(new URL(f, import.meta.url), 'utf8')), f + ' has a direction-override character');
  // Nor a control character (a mangled escape writes one, F68): only tab and line breaks.
  const control = new RegExp('[' + ch(0) + '-' + ch(8) + ch(11) + ch(12) + ch(14) + '-' + ch(31) + ch(127) + ']');
  for (const f of files) assert.ok(!control.test(readFileSync(new URL(f, import.meta.url), 'utf8')), f + ' has a control character');
}

console.log('orca-plugin protocol: ok');
