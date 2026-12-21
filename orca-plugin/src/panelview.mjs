// What the Administratum panel shows (spec docs/superpowers/specs/2026-12-06-orca-panel-design.md), as plain data:
// the worker's answer in, the panel's parts as strings out. No DOM, no Orca: `node orca-plugin/panelview.test.mjs`
// checks it in CI, and panel/panel.mjs only lays it out (O12).

const own = (map, k) => (typeof k === 'string' && Object.hasOwn(map, k) ? map[k] : null); // never the prototype (F55)
export const AGENT = { claude: 'Claude Code', opencode: 'OpenCode', antigravity: 'Antigravity' };
const STATUS = { busy: 'working', shell: 'at the shell', idle: 'idle', waiting: 'waiting', napping: 'dozing' };

/** At most this many rows in a list; the rest is one "+N more" line (F61). */
export const CAP = 15;
/** A summary older than this is stale: Administratum stopped building it (F60). A full minute, so the line never
 *  reads "for now" (F91). */
export const STALE_MS = 60_000;

/** Clock time `hh:mm` of `ms`, by the machine's clock (the panel runs on the same machine); null for no time. */
export function clock(ms) {
  const d = new Date(ms);
  if (ms == null || !Number.isFinite(d.getTime())) return null; // F57
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** How long ago `ms` was, short: "now", "4 min", "2 h", "3 d"; null for no time. */
export function ago(ms, now) {
  if (!Number.isFinite(ms) || !Number.isFinite(now)) return null; // F99
  const s =Math.max(0, Math.floor((now - ms) / 1000));
  return s < 60 ? 'now' : s < 3600 ? `${Math.floor(s / 60)} min` : s < 86400 ? `${Math.floor(s / 3600)} h` : `${Math.floor(s / 86400)} d`;
}

/** Agents write their questions in Markdown; a text row would show the marks (`**Q9**`, F45). Emphasis marks go, an
 *  intra-word `__` stays (F55), and so do the words, in any script (F93). */
export const plain = (t) => (t ? t.replace(/\*\*|`/g, '').replace(/(^|[^\p{L}\p{N}_])__(?=[\p{L}\p{N}])|(?<=[\p{L}\p{N}\p{P}])__(?=[^\p{L}\p{N}_]|$)/gu, '$1').replace(/\s+/g, ' ').trim() : t);

/** A petition's question as the row leads with it (F48): plain, without a leading marker the panel already shows. */
const question = (t) => plain(t)?.replace(/^[\u2753\u2757\u26a0\u2705\u{1f449}\ufe0f\s]+/u, '') || null;

const who = (r) => [r.name, r.dept && r.dept !== r.name ? r.dept : null].filter(Boolean).join(' · ');

/** The built-in themes, in ui/theme.js's order: one banner each in assets/banners/ (O11; banner.test.mjs checks this
 *  list against THEMES, the files and the bundle). A theme pack, or no theme, gets the first (R18). */
export const BANNERS = ['tier2', 'forge', 'xenos', 'night', 'contrast', 'cyber', 'orbital', 'corpo', 'rain', 'matrix', 'synth', 'tower', 'vault', 'darwin'];

/** The banner image of a theme id, a plugin file. */
export function banner(theme) {
  return `assets/banners/${BANNERS.includes(theme) ? theme : BANNERS[0]}.png`;
}

/** A CI lamp's state in words (registry::CiStatus; protocol.mjs CI_STATES). */
export const CI_WORD = { running: 'running', pass: 'passed', fail: 'failed', timeout: 'timed out', error: 'not read', none: 'no CI' };

/** Three or more petitions is urgent: the seal turns to alarm (F49). */
export const URGENT = 3;

/** A stable key per row (F61): the terminal, else name, department and agent; a repeat gets the first free count, so
 *  no two rows share a key (F94). */
function keyed(rows, base) {
  const used = new Set();
  return rows.map((r) => {
    const k = base(r);
    let key = k;
    for (let n = 2; used.has(key); n++) key = `${k}#${n}`;
    used.add(key);
    return { ...r, key };
  });
}

const NOTES = {
  offline: { title: 'Administratum is not running', text: 'Start it: this panel follows by itself.' },
  waiting: { title: 'Administratum is starting', text: 'The roll call comes in a moment.' },
  old: { title: 'Administratum is too old for this panel', text: 'Update it to 0.20.0 or later.' },
  'plugin-old': { title: 'This plugin is too old for Administratum', text: 'Update it in Administratum:', path: 'Settings > System > Orca plugin' },
};

/**
 * answer: what `adm.summary` returned ({ state, summary? }); now: the clock, in ms.
 * Without a summary: { note: { kind, title, text, path? }, banner, palette: {} } (a path never breaks, F75). With one: { note: null, banner, palette,
 * petitions, outside, forge, status, footer }. A list: { title, count, urgent?, rows, more, empty, error? }; a petition
 * row: { key, question, who, agent, ago, terminalId } (a terminal makes it a button that focuses it); an outside row:
 * { key, who, agent, status, title, ago, open }. forge: null without lamps, else { title, rows: [{ key, dept, state,
 * word, failed, open }], more, error }. status: { title, items: [{ label, value, lit, action }], error }; footer:
 * { version, stale }. A button (open, action): null, or { key, label, act (the body of adm.act; null while it only
 * asks to confirm), busy, confirm? (the first click asks), confirming? (the second click acts) }.
 * ui: the panel's own state (panelacts.mjs): { confirm: 'vigil'|null, busy: a button key|null, error: { where, text }|null }.
 */
export function view(answer, now, ui = {}) {
  if (answer?.state !== 'ok' || !answer.summary) {
    const kind = Object.hasOwn(NOTES, answer?.state) ? answer.state : 'offline';
    return { note: { kind, ...NOTES[kind] }, banner: banner(null), palette: {} };
  }
  const s = answer.summary;
  // The buttons (actions spec): one only for an act the app takes now (D27); the Vigil's arm asks to confirm (D29);
  // a button whose act runs is busy (D33); a failed act's line sits under its section.
  const acts = new Set(s.actions ?? []);
  const button = (key, label, body, extra = {}) => ({ key, label, act: body, busy: ui.busy === key, ...extra });
  const petitions = keyed(s.petitions.map((p) => ({
    question: question(p.asks) ?? 'Waits on you.',
    who: who(p),
    agent: own(AGENT, p.agent),
    ago: ago(p.sinceMs, now),
    terminalId: p.terminalId,
  })), (r) => (r.terminalId ? `t:${r.terminalId}` : `s:${r.who}|${r.agent}`));
  const outside = keyed(s.outside.map((o) => ({
    who: who(o),
    agent: own(AGENT, o.agent),
    status: own(STATUS, o.status) ?? o.status,
    title: plain(o.title) || null,
    ago: ago(o.sinceMs, now),
    open: acts.has('open') && o.id ? button(`open:${o.id}`, 'Open', { act: 'open', session: o.id }) : null, // D31
  })), (r) => `${r.who}|${r.agent}`);
  const deadline = s.vigil.armed ? clock(s.vigil.deadline) : null;
  const vigilAction = !acts.has('vigil') ? null
    : s.vigil.armed ? button('vigil', 'Cancel the vigil', { act: 'vigil', arm: false })
    : ui.confirm === 'vigil' ? button('vigil', 'Confirm: shut down after the vigil', { act: 'vigil', arm: true }, { confirming: true })
    : button('vigil', 'Arm…', null, { confirm: true });
  const silenced = clock(s.silencedUntil);
  const quietAction = !acts.has('silence') ? null
    : silenced ? button('silence', 'Lift the silence', { act: 'silence', on: false })
    : button('silence', 'Silence 1 h', { act: 'silence', on: true });
  const lamps = (s.ci ?? []).map((l) => ({
    key: `ci:${l.dept}`,
    dept: l.dept,
    state: l.state,
    word: own(CI_WORD, l.state) ?? 'unknown',
    failed: l.failed,
    open: acts.has('ci') && l.state && l.state !== 'none' ? button(`ci:${l.dept}`, 'Checks', { act: 'ci', dept: l.dept }) : null,
  }));
  const error = (where) => (ui.error?.where === where ? ui.error.text : null);
  return {
    note: null,
    banner: banner(s.theme),
    palette: s.palette ?? {},
    petitions: { title: 'Petitions', count: petitions.length, urgent: petitions.length >= URGENT, rows: petitions.slice(0, CAP), more: Math.max(0, petitions.length - CAP), empty: 'Nothing waits on you.' },
    outside: { title: 'Outside Orca', count: outside.length, rows: outside.slice(0, CAP), more: Math.max(0, outside.length - CAP), empty: 'Every session runs in Orca.', error: error('outside') },
    forge: lamps.length ? { title: 'Forge', rows: lamps.slice(0, CAP), more: Math.max(0, lamps.length - CAP), error: error('forge') } : null,
    status: {
      title: 'Status',
      items: [
        { label: 'Night Vigil', value: s.vigil.armed ? (deadline ? `armed · ${deadline}` : 'armed') : 'off', lit: s.vigil.armed, action: vigilAction },
        { label: 'Quiet hours', value: silenced ? `silenced · until ${silenced}` : s.quiet ? 'on' : 'off', lit: s.quiet, action: quietAction },
      ],
      error: error('status'),
    },
    footer: {
      version: s.app ? `Administratum ${s.app}` : 'Administratum',
      stale: s.at != null && now - s.at > STALE_MS ? `No word from Administratum for ${ago(s.at, now)}.` : null,
    },
  };
}
