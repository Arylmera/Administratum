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

console.log('orca-plugin protocol: ok');
