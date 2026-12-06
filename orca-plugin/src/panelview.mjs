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

const who = (r) => [r.name, r.dept && r.dept !== r.name ? r.dept : null].filter(Boolean).join(' · ');

/**
 * answer: what `adm.summary` returned ({ state, summary? }).
 * Returns { note: string|null, sections: [{ id, title, empty, rows: [{ key, title, description, since, terminalId }] }] }
 * in the order O5 (petitions), O4 (outside Orca), O7 (Administratum). `since` is ms or null (the panel shows it as a
 * relative time); `terminalId`: the row focuses that Orca terminal on click.
 */
export function view(answer) {
  if (answer?.state !== 'ok' || !answer.summary) {
    const note = {
      old: 'This Administratum is too old for the panel: update it to 0.20.0 or later.',
      waiting: 'Administratum is starting…',
    }[answer?.state] ?? 'Administratum is not running, or not reachable.';
    return { note, sections: [] };
  }
  const s = answer.summary;
  const petitions = s.petitions.map((p, i) => ({
    key: `p${i}-${p.name}`,
    title: who(p),
    description: [AGENT[p.agent], p.asks].filter(Boolean).join(' — '),
    since: p.sinceMs,
    terminalId: p.terminalId,
  }));
  const outside = s.outside.map((o, i) => ({
    key: `o${i}-${o.name}`,
    title: who(o),
    description: [AGENT[o.agent], STATUS[o.status] ?? o.status, o.title].filter(Boolean).join(' · '),
    since: o.sinceMs,
    terminalId: null,
  }));
  const state = [
    { key: 'vigil', title: 'Night Vigil', description: s.vigil.armed ? (s.vigil.deadline ? `armed, deadline ${clock(s.vigil.deadline)}` : 'armed') : 'off', since: null, terminalId: null },
    { key: 'quiet', title: 'Quiet hours', description: s.quiet ? 'on now' : 'off now', since: null, terminalId: null },
    { key: 'app', title: 'Administratum', description: s.app ? `version ${s.app}` : 'version unknown', since: null, terminalId: null },
  ];
  return {
    note: null,
    sections: [
      { id: 'petitions', title: 'Petitions', empty: 'Nothing waits on you.', rows: petitions },
      { id: 'outside', title: 'Outside Orca', empty: 'Every session runs in Orca.', rows: outside },
      { id: 'state', title: 'Administratum', empty: '', rows: state },
    ],
  };
}
