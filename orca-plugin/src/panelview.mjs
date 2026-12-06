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
 * petitions, outside, status, footer }. A list: { title, count, urgent?, rows, more, empty }; a petition row: { key,
 * question, who, agent, ago, terminalId } (a terminal makes it a button that focuses it); an outside row: { key, who,
 * agent, status, title, ago }. status: { title, items: [{ label, value, lit }] }; footer: { version, stale }.
 */
export function view(answer, now) {
  if (answer?.state !== 'ok' || !answer.summary) {
    const kind = Object.hasOwn(NOTES, answer?.state) ? answer.state : 'offline';
    return { note: { kind, ...NOTES[kind] }, banner: banner(null), palette: {} };
  }
  const s = answer.summary;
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
  })), (r) => `${r.who}|${r.agent}`);
  const deadline = s.vigil.armed ? clock(s.vigil.deadline) : null;
  return {
    note: null,
    banner: banner(s.theme),
    palette: s.palette ?? {},
    petitions: { title: 'Petitions', count: petitions.length, urgent: petitions.length >= URGENT, rows: petitions.slice(0, CAP), more: Math.max(0, petitions.length - CAP), empty: 'Nothing waits on you.' },
    outside: { title: 'Outside Orca', count: outside.length, rows: outside.slice(0, CAP), more: Math.max(0, outside.length - CAP), empty: 'Every session runs in Orca.' },
    status: {
      title: 'Status',
      items: [
        { label: 'Night Vigil', value: s.vigil.armed ? (deadline ? `armed · ${deadline}` : 'armed') : 'off', lit: s.vigil.armed },
        { label: 'Quiet hours', value: s.quiet ? 'on' : 'off', lit: s.quiet },
      ],
    },
    footer: {
      version: s.app ? `Administratum ${s.app}` : 'Administratum',
      stale: s.at != null && now - s.at > STALE_MS ? `No word from Administratum for ${ago(s.at, now)}.` : null,
    },
  };
}
