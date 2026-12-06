// What the Orca panel shows (src/panelview.mjs): the rows from the shared fixture, the empty states and the three
// notes. Plain node, no Orca needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { summaryOf } from './src/protocol.mjs';
import { clock, petitionTone, plain, view } from './src/panelview.mjs';

const summary = summaryOf(JSON.parse(readFileSync(new URL('fixtures/protocol/summary.json', import.meta.url), 'utf8')));

// The order O5, O4, O7, and each row as the person reads it; only a petition with a handle focuses.
{
  const v = view({ state: 'ok', summary });
  assert.equal(v.note, null);
  assert.deepEqual(v.sections.map((s) => s.id), ['petitions', 'outside', 'state']);
  const [p, o, st] = v.sections;
  assert.deepEqual([p.count, p.tone, o.count, o.tone], [1, 'warning', 1, 'neutral']);
  assert.deepEqual([p.rows[0].icon, o.rows[0].icon], ['bell', 'agent']);
  assert.deepEqual(p.rows.map((r) => [r.title, r.description, r.since, r.terminalId]), [
    ['adm-7 · Administratum', 'Claude Code — Allow Bash: cargo test?', 1765000000000, 'term_00000000-0000-4000-8000-000000000001'],
  ]);
  assert.deepEqual(o.rows.map((r) => [r.title, r.description, r.terminalId]), [
    ['terra-3b · Terra', 'OpenCode · working · Refresh the NAS dashboards', null],
  ]);
  const same = view({ state: 'ok', summary: { ...summary, outside: [{ ...summary.outside[0], dept: 'terra-3b' }] } });
  assert.equal(same.sections[1].rows[0].title, 'terra-3b', 'a dept equal to the name is not repeated');
  assert.deepEqual(st.items, [
    { label: 'Night Vigil', value: 'off', tone: 'neutral' },
    { label: 'Quiet hours', value: 'off now', tone: 'neutral' },
    { label: 'Version', value: '0.20.0', tone: 'neutral' },
  ]);
}

// Empty lists show their empty line; an armed vigil shows its deadline by the clock.
{
  const deadline = new Date(2026, 11, 6, 7, 5).getTime();
  const v = view({ state: 'ok', summary: { ...summary, petitions: [], outside: [], vigil: { armed: true, deadline }, quiet: true } });
  assert.deepEqual(v.sections.map((s) => s.rows?.length ?? s.items.length), [0, 0, 3]);
  assert.equal(v.sections[0].tone, 'neutral', 'nothing waits: no warning');
  assert.equal(v.sections[0].empty, 'Nothing waits on you.');
  assert.equal(clock(deadline), '07:05');
  assert.deepEqual(v.sections[2].items.slice(0, 2).map((i) => [i.value, i.tone]), [['armed · 07:05', 'accent'], ['on now', 'accent']]);
  const q = view({ state: 'ok', summary: { ...summary, vigil: { armed: true, deadline: null }, quiet: false } });
  assert.deepEqual(q.sections[2].items.slice(0, 2).map((i) => [i.value, i.tone]), [['armed', 'accent'], ['off now', 'neutral']], 'quiet and the vigil are apart');
  assert.deepEqual([0, 1, 2, 3, 9].map(petitionTone), ['neutral', 'warning', 'warning', 'danger', 'danger']);
}

// Markdown marks are dropped from what a row shows; the words stay.
{
  assert.equal(plain('**Q9** — run `cargo test`\n  now? __yes__'), 'Q9 — run cargo test now? yes');
  assert.equal(plain(null), null);
  const v = view({ state: 'ok', summary: { ...summary, petitions: [{ ...summary.petitions[0], asks: '❓ **Q9** — keep it?' }] } });
  assert.equal(v.sections[0].rows[0].description, 'Claude Code — ❓ Q9 — keep it?');
}

// The banner follows the theme chosen in Administratum; a pack or no answer gets the default (O11, R18).
{
  assert.equal(view({ state: 'ok', summary }).banner, 'assets/banners/tier2.png');
  assert.equal(view({ state: 'ok', summary: { ...summary, theme: 'xenos' } }).banner, 'assets/banners/xenos.png');
  assert.equal(view({ state: 'ok', summary: { ...summary, theme: 'some-pack' } }).banner, 'assets/banners/tier2.png');
  assert.equal(view({ state: 'offline' }).banner, 'assets/banners/tier2.png');
}

// No summary: one note, no sections.
for (const [answer, word] of [[{ state: 'old' }, 'too old'], [{ state: 'waiting' }, 'starting'], [{ state: 'offline' }, 'not running'], [null, 'not running'], [{ state: 'ok' }, 'not running']]) {
  const v = view(answer);
  assert.ok(v.note.includes(word), `${JSON.stringify(answer)}: ${v.note}`);
  assert.deepEqual(v.sections, []);
}

console.log('orca-plugin panelview: ok');
