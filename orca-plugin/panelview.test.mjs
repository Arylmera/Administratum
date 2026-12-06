// What the Orca panel shows (src/panelview.mjs): the parts from the shared fixture, the notes, the caps, the keys, the
// times, the banner and palette. Plain node, no Orca needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AGENTS, summaryOf } from './src/protocol.mjs';
import { AGENT, ago, banner, CAP, CI_WORD, clock, plain, STALE_MS, URGENT, view } from './src/panelview.mjs';

const summary = summaryOf(JSON.parse(readFileSync(new URL('fixtures/protocol/summary.json', import.meta.url), 'utf8')));
const AT = summary.at;
// The read-only panel: an app that takes no act (the switch off, or an app older than the actions, D27).
const READ_ONLY = { actions: [], silencedUntil: null, ci: [] };
const ok = (over = {}, now = AT + 60_000, ui = {}) => view({ state: 'ok', summary: { ...summary, ...READ_ONLY, at: now - 1000, ...over } }, now, ui);
const acting = (over = {}, ui = {}) => ok({ actions: summary.actions, silencedUntil: summary.silencedUntil, ci: summary.ci, ...over }, AT + 60_000, ui);
const ch = (n) => String.fromCodePoint(n);

// The parts, from the fixture: the question leads a petition (F48), the version sits in the footer (F51).
{
  const v = ok();
  assert.equal(v.note, null);
  assert.equal(v.banner, 'assets/banners/tier2.png');
  assert.deepEqual(v.palette, { '--bg': '#060404' });
  assert.deepEqual(v.petitions.rows, [{
    key: 't:term_00000000-0000-4000-8000-000000000001', question: 'Allow Bash: cargo test?', who: 'adm-7 · Administratum',
    agent: 'Claude Code', ago: '1 min', terminalId: 'term_00000000-0000-4000-8000-000000000001',
  }]);
  assert.deepEqual([v.petitions.count, v.petitions.urgent, v.petitions.more], [1, false, 0]);
  assert.deepEqual(v.outside.rows[0], { key: 'terra-3b · Terra|OpenCode', who: 'terra-3b · Terra', agent: 'OpenCode', status: 'working', title: 'Refresh the NAS dashboards', ago: '1 min', open: null });
  assert.equal(v.outside.rows.length, 2);
  assert.equal(v.outside.rows[1].open, null, 'read only: no button, even for a session that could open');
  assert.equal(v.forge, null, 'no lamps: no Forge');
  assert.equal(v.status.title, 'Status', 'F50');
  assert.deepEqual(v.status.items, [{ label: 'Night Vigil', value: 'off', lit: false, action: null }, { label: 'Quiet hours', value: 'off', lit: false, action: null }]);
  assert.deepEqual(v.footer, { version: 'Administratum 0.20.0', stale: null });
}

// A dept equal to the name is not repeated; an unknown agent or status has no label from the prototype (F55, F56).
{
  const v = ok({ outside: [{ ...summary.outside[0], dept: 'terra-3b', agent: null, status: 'constructor' }], petitions: [{ ...summary.petitions[0], agent: 'toString' }] });
  assert.equal(v.outside.rows[0].who, 'terra-3b');
  assert.equal(v.outside.rows[0].agent, null);
  assert.equal(v.outside.rows[0].status, 'constructor', 'shown as the word it is, never a function');
  assert.equal(v.petitions.rows[0].agent, null);
  assert.deepEqual(Object.keys(AGENT), [...AGENTS], 'one agent list: the names cover exactly the agents the protocol keeps');
}

// The question: Markdown marks go, an intra-word __ stays, a leading marker goes, an empty one says it waits (F45, F48, F55).
{
  assert.equal(plain('**Q9** — run `cargo test` __now__'), 'Q9 — run cargo test now');
  assert.equal(plain('keep snake__case'), 'keep snake__case');
  assert.equal(plain(null), null);
  const q = (asks) => ok({ petitions: [{ ...summary.petitions[0], asks }] }).petitions.rows[0].question;
  assert.equal(q(ch(0x2753) + ' **Q9** — keep it?'), 'Q9 — keep it?');
  assert.equal(q(ch(0x26a0) + ch(0xfe0f) + ' careful'), 'careful');
  assert.equal(q(null), 'Waits on you.');
}

// Urgent at URGENT petitions (F49); lists cap at CAP with the rest counted (F61); keys are stable and unique (F61).
{
  const many = Array.from({ length: CAP + 4 }, (_, i) => ({ ...summary.petitions[0], name: `s${i}`, terminalId: null }));
  const v = ok({ petitions: many });
  assert.deepEqual([v.petitions.count, v.petitions.rows.length, v.petitions.more, v.petitions.urgent], [CAP + 4, CAP, 4, true]);
  assert.equal(ok({ petitions: many.slice(0, URGENT - 1) }).petitions.urgent, false);
  const twins = ok({ petitions: [many[0], many[0]] }).petitions.rows.map((r) => r.key);
  assert.equal(new Set(twins).size, 2, 'twins get distinct keys');
  const first = ok({ petitions: many.slice(0, 3) }).petitions.rows.map((r) => r.key);
  const later = ok({ petitions: many.slice(1, 3) }).petitions.rows.map((r) => r.key);
  assert.deepEqual(later, first.slice(1), 'a row keeps its key when one above it leaves');
}

// Times: ago and clock, bounded (F57); a summary older than STALE_MS is flagged (F60).
{
  assert.deepEqual([ago(0, 59_000), ago(0, 60_000), ago(0, 3_600_000), ago(0, 86_400_000 * 3), ago(null, 1)], ['now', '1 min', '1 h', '3 d', null]);
  assert.equal(clock(null), null);
  assert.equal(clock(9e15), null);
  const deadline = new Date(2026, 11, 6, 7, 5).getTime();
  assert.equal(clock(deadline), '07:05');
  const v = ok({ vigil: { armed: true, deadline }, quiet: true });
  assert.deepEqual(v.status.items, [{ label: 'Night Vigil', value: 'armed · 07:05', lit: true, action: null }, { label: 'Quiet hours', value: 'on', lit: true, action: null }]);
  assert.equal(ok({ vigil: { armed: true, deadline: null } }).status.items[0].value, 'armed');
  assert.equal(ok({ at: AT }, AT + STALE_MS).footer.stale, null);
  assert.equal(ok({ at: AT }, AT + STALE_MS + 60_000).footer.stale, 'No word from Administratum for 2 min.');
}

// The banner follows the theme; a pack or no answer gets the default (O11, R18).
{
  assert.equal(ok({ theme: 'xenos' }).banner, 'assets/banners/xenos.png');
  assert.equal(ok({ theme: 'some-pack' }).banner, 'assets/banners/tier2.png');
  assert.equal(banner(null), 'assets/banners/tier2.png');
}

// No summary: one note of its kind, the default banner, no palette (F52, F59).
{
  for (const [answer, kind] of [[{ state: 'old' }, 'old'], [{ state: 'plugin-old' }, 'plugin-old'], [{ state: 'waiting' }, 'waiting'], [{ state: 'offline' }, 'offline'], [null, 'offline'], [{ state: 'ok' }, 'offline'], [{ state: 'constructor' }, 'offline']]) {
    const v = view(answer, 0);
    assert.equal(v.note.kind, kind, JSON.stringify(answer));
    assert.ok(v.note.title && v.note.text);
    assert.deepEqual([v.banner, v.palette, v.petitions], ['assets/banners/tier2.png', {}, undefined]);
  }
  assert.equal(view({ state: 'plugin-old' }, 0).note.path, 'Settings > System > Orca plugin');
}

// Second review (F91, F93, F94, F99).
{
  // The first stale line never says "for now": stale starts at a full minute.
  assert.equal(STALE_MS, 60_000);
  assert.equal(ok({ at: AT }, AT + STALE_MS + 1).footer.stale, 'No word from Administratum for 1 min.');
  // Emphasis around non-ASCII words and punctuation goes; an intra-word __ stays; nothing left is null.
  assert.equal(plain('__Should I deploy?__'), 'Should I deploy?');
  assert.equal(plain('__café__ and __Étape__'), 'café and Étape');
  assert.equal(plain('keep snake__case'), 'keep snake__case');
  assert.equal(ok({ outside: [{ name: 'a', dept: 'A', agent: 'claude', status: 'idle', sinceMs: AT, title: '**' }] }, AT).outside.rows[0].title, null);
  // No time a clock cannot read.
  assert.deepEqual([ago(NaN, 1), ago(1, NaN), ago(Infinity, 1)], [null, null, null]);
  // Row keys are unique, whatever the names and handles.
  const p = (name, terminalId) => ({ name, dept: name, agent: 'claude', sinceMs: AT, asks: null, terminalId });
  const rows = ok({ petitions: [p('a', null), p('a', null), p('a#2', null), p('x', null)] }, AT).petitions.rows;
  assert.equal(new Set(rows.map((r) => r.key)).size, rows.length, rows.map((r) => r.key).join(' '));
}

// The buttons (actions spec): one per act the app takes (D27), the Vigil's arm asks first (D29), busy and error from
// the panel's own state (D33), the Forge's lamps (D32), a silence apart from the window (D30).
{
  const v = acting();
  const [vigil, quiet] = v.status.items;
  assert.deepEqual(vigil.action, { key: 'vigil', label: 'Arm…', act: null, busy: false, confirm: true }, 'the first click only asks');
  assert.deepEqual(acting({}, { confirm: 'vigil' }).status.items[0].action, { key: 'vigil', label: 'Confirm: shut down after the vigil', act: { act: 'vigil', arm: true }, busy: false, confirming: true });
  assert.deepEqual(acting({ vigil: { armed: true, deadline: null } }).status.items[0].action, { key: 'vigil', label: 'Cancel the vigil', act: { act: 'vigil', arm: false }, busy: false }, 'cancel: one click');
  const until = clock(summary.silencedUntil);
  assert.equal(quiet.value, `silenced · until ${until}`);
  assert.deepEqual(quiet.action, { key: 'silence', label: 'Lift the silence', act: { act: 'silence', on: false }, busy: false });
  assert.deepEqual(acting({ silencedUntil: null }).status.items[1].action.act, { act: 'silence', on: true }, 'no silence: silence 1 h');
  assert.equal(acting({ silencedUntil: null, quiet: true }).status.items[1].value, 'on', 'the window alone: on, and the button still silences (it cannot lift the window)');
  assert.deepEqual(v.outside.rows.map((r) => r.open?.act ?? null), [null, { act: 'open', session: 'session_01abc' }], 'only the session with an id');
  assert.deepEqual(v.forge.rows, [{ key: 'ci:Administratum', dept: 'Administratum', state: 'fail', word: 'failed', failed: 'test (windows)', open: { key: 'ci:Administratum', label: 'Checks', act: { act: 'ci', dept: 'Administratum' }, busy: false } }]);
  assert.equal(acting({ ci: [{ dept: 'D', state: 'none', failed: null }] }).forge.rows[0].open, null, 'no CI: nothing to open');
  assert.equal(acting({ ci: [{ dept: 'D', state: null, failed: null }] }).forge.rows[0].word, 'unknown');
  assert.equal(ok({ ci: summary.ci }).forge.rows[0].open, null, 'lamps show read only too');
  assert.deepEqual(Object.keys(CI_WORD), ['running', 'pass', 'fail', 'timeout', 'error', 'none'], 'a word per state protocol.mjs keeps');
  // Each act on its own: the list decides, not the presence of data.
  assert.equal(acting({ actions: ['ci'] }).status.items[0].action, null);
  assert.equal(acting({ actions: ['vigil'] }).forge.rows[0].open, null);
  // Busy and error from the panel's state.
  assert.equal(acting({}, { busy: 'silence' }).status.items[1].action.busy, true);
  assert.equal(acting({}, { busy: 'ci:Administratum' }).forge.rows[0].open.busy, true);
  const err = acting({}, { error: { where: 'forge', text: 'It did not work.' } });
  assert.deepEqual([err.forge.error, err.status.error, err.outside.error], ['It did not work.', null, null]);
}

console.log('orca-plugin panelview: ok');
