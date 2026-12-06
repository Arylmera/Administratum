// What the Administratum panel shows (spec docs/superpowers/specs/2026-12-06-orca-panel-design.md), as plain data:
// the panel's answer in, sections of rows of strings out. No DOM, no Orca: `node orca-plugin/panelview.test.mjs` checks
// it in CI, and src/panel.tsx only maps it to Orca's components (D24).

const AGENT = { claude: 'Claude Code', opencode: 'OpenCode', antigravity: 'Antigravity' };
const STATUS = { busy: 'working', shell: 'at the shell', idle: 'idle', waiting: 'waiting', napping: 'dozing' };

/** Clock time `hh:mm` of `ms`, by the machine's clock (the panel runs on the same machine). */
export function clock(ms) {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Agents write their questions in Markdown; a plain text row would show the marks (`**Q9**`). */
export const plain = (t) => (t ? t.replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim() : t);

const who = (r) => [r.name, r.dept && r.dept !== r.name ? r.dept : null].filter(Boolean).join(' · ');

/** The built-in themes, in ui/theme.js's order: one banner each in assets/banners/ (O11; banner.test.mjs checks this
 *  list against THEMES, the files and the bundle). A theme pack, or no theme, gets the first (R18). */
export const BANNERS = ['tier2', 'forge', 'xenos', 'night', 'contrast', 'cyber', 'orbital', 'corpo', 'rain', 'matrix', 'synth', 'tower', 'vault', 'darwin'];

/** The banner image of a theme id, a plugin file. */
export function banner(theme) {
  return `assets/banners/${BANNERS.includes(theme) ? theme : BANNERS[0]}.png`;
}

/** The tone of a section's count: petitions warn, and three or more is urgent (the tray's own colours). */
export function petitionTone(n) {
  return n === 0 ? 'neutral' : n >= 3 ? 'danger' : 'warning';
}

/**
 * answer: what `adm.summary` returned ({ state, summary? }).
 * Returns { note: string|null, sections }, the sections in the order O5 (petitions), O4 (outside Orca), O7
 * (Administratum). A list section: { id, kind: 'list', title, count, tone, empty, rows: [{ key, icon, title,
 * description, since, terminalId }] }; `since` is ms or null (shown as a relative time), `terminalId` makes the
 * row focus that Orca terminal on click. The state section: { id, kind: 'state', title, items: [{ label, value,
 * tone }] }. Tones and icons are Orca's (F43): the banner image carries the theme.
 */
export function view(answer) {
  if (answer?.state !== 'ok' || !answer.summary) {
    const note = {
      old: 'This Administratum is too old for the panel: update it to 0.20.0 or later.',
      waiting: 'Administratum is starting…',
    }[answer?.state] ?? 'Administratum is not running, or not reachable.';
    return { note, banner: banner(null), sections: [] };
  }
  const s = answer.summary;
  const petitions = s.petitions.map((p, i) => ({
    key: `p${i}-${p.name}`,
    icon: 'bell',
    title: who(p),
    description: [AGENT[p.agent], plain(p.asks)].filter(Boolean).join(' — '),
    since: p.sinceMs,
    terminalId: p.terminalId,
  }));
  const outside = s.outside.map((o, i) => ({
    key: `o${i}-${o.name}`,
    icon: 'agent',
    title: who(o),
    description: [AGENT[o.agent], STATUS[o.status] ?? o.status, plain(o.title)].filter(Boolean).join(' · '),
    since: o.sinceMs,
    terminalId: null,
  }));
  const items = [
    { label: 'Night Vigil', value: s.vigil.armed ? (s.vigil.deadline ? `armed · ${clock(s.vigil.deadline)}` : 'armed') : 'off', tone: s.vigil.armed ? 'accent' : 'neutral' },
    { label: 'Quiet hours', value: s.quiet ? 'on now' : 'off now', tone: s.quiet ? 'accent' : 'neutral' },
    { label: 'Version', value: s.app ?? 'unknown', tone: 'neutral' },
  ];
  return {
    note: null,
    banner: banner(s.theme),
    sections: [
      { id: 'petitions', kind: 'list', title: 'Petitions', count: petitions.length, tone: petitionTone(petitions.length), empty: 'Nothing waits on you.', rows: petitions },
      { id: 'outside', kind: 'list', title: 'Outside Orca', count: outside.length, tone: 'neutral', empty: 'Every session runs in Orca.', rows: outside },
      { id: 'state', kind: 'state', title: 'Administratum', items },
    ],
  };
}
