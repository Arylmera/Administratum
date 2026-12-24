// Settings: a parchment panel behind the header gear (opens and closes like the Chronicon).
// UI values (every adm.* key) live in the backend's settings.json (survives a reinstall that wipes
// the WebView), mirrored in memory and in localStorage as a cache; without a backend, localStorage
// alone. Always-on-top goes through the window API, start-at-login and the stale-petition mark
// through the backend (start_at_login, set_stale_minutes). In the remote view (bridge.js) the PC's settings
// are read once and never written back: the view's own scale, lighting and chime stay in this browser.
import { panel, tablist } from './panel.js';
import { el } from './dom.js';
import { invoke, listen, tauri, REMOTE } from './bridge.js';
import { T, THEMES, WORLDS, switchTheme, t } from './theme.js';
import { PACKS } from './themes.js';
import { minutesOf, hhmmOf } from './quiet.js';
import { hasHD, hdFpsOf, hdQualityOf, hdSmoothOf } from './hd/view.js';
import { initTune } from './tunepanel.js';
import { view as viewMode, viewName, setView, onView, stripKind } from './view.js';
import { rooms, roomsOf, setRooms, MAX_ROOMS } from './rooms.js';
import { PLANS, setHallPlan, setHallMailbox } from './hallplan.js';
import { ago } from './format.js';
import { mailboxState, onMailbox, statusLine, setReading } from './mailbox.js';

const mem = {};
let saved = null;
try { saved = await invoke('settings_load', {}); } catch { /* no backend or failed: the cache */ }
let saveTimer;
// A refused save is said in the panel (its .save-err line) until the next good one clears it.
const saveLine = msg => {
  const p = globalThis.document?.querySelector?.('#prefs .save-err');
  if (!p) return;
  p.textContent = msg ? t('prefs.saveFailed', { error: msg }) : '';
  p.hidden = !msg;
};
const write = () => invoke('settings_save', { values: { ...mem } }).then(() => saveLine(''), err => { console.warn('settings_save', err); saveLine(String(err?.message ?? err)); });
const persist = () => { if (REMOTE) return; clearTimeout(saveTimer); saveTimer = setTimeout(write, 300); };
const LOCAL = ['adm.mode', 'adm.muted', 'adm.scale', 'adm.theme', 'adm.view']; // the remote view's own choices
if (REMOTE) {
  if (saved && typeof saved === 'object') Object.assign(mem, saved);
  try { for (const k of LOCAL) { const v = localStorage.getItem(k); if (v != null) mem[k] = v; } } catch { /* storage blocked */ }
} else if (saved && typeof saved === 'object' && Object.keys(saved).length) Object.assign(mem, saved);
else {
  // First run with the file (or no backend): take the cached adm.* keys, and write them to the file.
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('adm.')) mem[k] = localStorage.getItem(k); } } catch { /* storage blocked */ }
  if (Object.keys(mem).length) persist();
}

export const store = {
  get(k, d) { return mem[k] ?? d; },
  set(k, v) {
    mem[k] = v;
    try { localStorage.setItem(k, v); } catch { /* storage blocked: memory + file */ }
    persist();
  },
  // Saved now, not 300 ms on: before the window is replaced (Linux: the strip is a window of its own, stripwin.js), whose
  // UI starts from the file.
  flush() { if (REMOTE) return Promise.resolve(); clearTimeout(saveTimer); return write(); },
};

// Numbers: [default, min, max]. Context windows are in k tokens.
const NUM = { staleMin: [5, 1, 120], napMin: [2, 1, 120], cogHoldS: [10, 0, 120], ctxHaiku: [200, 8, 10_000], ctxOther: [1000, 8, 10_000], ctxGemini: [512, 8, 10_000] };
const STRIP_SIZES = ['S', 'M', 'L']; // the strip's pixel size (stripwin.js stripScale)
const SIDES = ['left', 'right']; // the desktop column's screen edge (stripwin.js); right by default: desktop icons sit on the left
const DEFAULTS = { onTop: true, taskbar: false, stripSize: 'M', stripSide: 'right', stripBackdrop: false, stripReserve: false, backdrop: 'vista', roomTint: true, roomWalls: false, cardOnClick: true, hallPlan: 'open', liveliness: 'full', ...Object.fromEntries(Object.entries(NUM).map(([k, [d]]) => [k, d])) };
const LIVELINESS = ['off', 'subtle', 'full']; // liveliness.js
const BACKDROPS = ['vista', 'plates', 'off']; // round the hall (vista.js): the theme's vista, the riveted plates, the desktop (39° only)
// A saved backdrop wins; else the old isoBackdrop checkbox (before the vista): unticked was Off, ticked the default.
export const backdropOf = saved => (BACKDROPS.includes(saved.backdrop) ? saved.backdrop : saved.isoBackdrop === false ? 'off' : 'vista');
const clamp = (k, v) => { const [d, lo, hi] = NUM[k]; v = Math.round(+v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
function load() {
  let saved = {};
  try { saved = JSON.parse(store.get('adm.settings', '{}')) ?? {}; } catch { /* corrupt: defaults */ }
  const s = { ...DEFAULTS };
  if (typeof saved.onTop === 'boolean') s.onTop = saved.onTop;
  if (typeof saved.taskbar === 'boolean') s.taskbar = saved.taskbar;
  if (STRIP_SIZES.includes(saved.stripSize)) s.stripSize = saved.stripSize;
  if (SIDES.includes(saved.stripSide)) s.stripSide = saved.stripSide;
  if (typeof saved.stripBackdrop === 'boolean') s.stripBackdrop = saved.stripBackdrop;
  if (typeof saved.stripReserve === 'boolean') s.stripReserve = saved.stripReserve;
  s.backdrop = backdropOf(saved);
  if (PLANS.includes(saved.hallPlan)) s.hallPlan = saved.hallPlan; // open space, or rooms round the Sanctum (hallplan.js)
  if (typeof saved.roomWalls === 'boolean') s.roomWalls = saved.roomWalls; // 3D: the rooms plan's cells walled a third high
  if (typeof saved.roomTint === 'boolean') s.roomTint = saved.roomTint; // a room's floor: a soft tint of its colour (else its tiles)
  if (typeof saved.cardOnClick === 'boolean') s.cardOnClick = saved.cardOnClick; // off: a click only opens the terminal (card.js cardOnPick)
  if (LIVELINESS.includes(saved.liveliness)) s.liveliness = saved.liveliness;
  for (const k in NUM) if (k in saved) s[k] = clamp(k, saved[k]);
  return s;
}
// Shared, read live by actors.js (thresholds) and card.js (context windows, the card on a click).
export const settings = load();
setHallPlan(settings.hallPlan); // in force from the start (layout.js, actors.js, theme.js read it)
// Backdrop Off: no plates round the hall, the transparent window shows the desktop (html.bare; hall.css html.iso.bare
// limits it to 39°, elsewhere Off acts as Plates).
const applyBackdrop = () => globalThis.document?.documentElement?.classList.toggle('bare', settings.backdrop === 'off');
applyBackdrop();

// Re-applies the saved always-on-top choice to the current window; stripwin.js calls this leaving the
// strip, whose watcher re-asserts topmost every tick regardless of this setting.
export const applyTop = () => tauri()?.window?.getCurrentWindow()?.setAlwaysOnTop(settings.onTop).catch(err => console.warn('setAlwaysOnTop', err));
// The saved taskbar choice: a button on the taskbar, and the window in Alt+Tab and Win+Tab (tauri.conf.json starts it
// off both, skipTaskbar; ignored on macOS, where the app has no Dock icon).
const applyTaskbar = () => tauri()?.window?.getCurrentWindow()?.setSkipTaskbar(!settings.taskbar).catch(err => console.warn('setSkipTaskbar', err));

// Where Auto lighting takes its sun (adm.lat / adm.lon, degrees, 4 decimals); NaN = unset: fixed hours.
const RANGE = { lat: 90, lon: 180 };
const coord = (k, v) => (v === '' || v == null || !Number.isFinite(+v) ? NaN : Math.round(1e4 * Math.min(RANGE[k], Math.max(-RANGE[k], +v))) / 1e4);
export const place = { lat: coord('lat', store.get('adm.lat', '')), lon: coord('lon', store.get('adm.lon', '')) };

// Performance (adm.idleFps, adm.pauseHidden): read live by app.js's frame loop.
const IDLE_FPS = [6, 8, 12, 30];
const fpsOf = v => (IDLE_FPS.includes(+v) ? +v : 12);
// The HD view's own: its frame rate (adm.hdFps), its quality (adm.hdQuality) and its edges (adm.hdSmooth).
export const perf = { idleFps: fpsOf(store.get('adm.idleFps', 12)), pauseHidden: store.get('adm.pauseHidden', '1') !== '0', hdFps: hdFpsOf(store.get('adm.hdFps', 30)), hdQuality: hdQualityOf(store.get('adm.hdQuality', 'medium')), hdSmooth: hdSmoothOf(store.get('adm.hdSmooth', 'full')), showFps: store.get('adm.showFps', '0') === '1', tuner: null };
export let tune = null; // "Find the best settings" (tunepanel.js): app.js feeds it, perf.tuner while it runs
const setShowFps = on => { perf.showFps = on; store.set('adm.showFps', on ? '1' : '0'); }; // the frame counter (fpsmeter.js)
const setHD = (fps, quality, smooth) => { perf.hdFps = hdFpsOf(fps); perf.hdQuality = hdQualityOf(quality); store.set('adm.hdFps', String(perf.hdFps)); store.set('adm.hdQuality', perf.hdQuality); perf.hdSmooth = hdSmoothOf(smooth); store.set('adm.hdSmooth', perf.hdSmooth); };
const setPerf = (idleFps, pauseHidden) => {
  Object.assign(perf, { idleFps: fpsOf(idleFps), pauseHidden });
  store.set('adm.idleFps', String(perf.idleFps)); store.set('adm.pauseHidden', pauseHidden ? '1' : '0');
};

// Question petitions (adm.questions, adm.questionToast): a turn ending on a question queues like a petition;
// read live by actors.js and app.js, pushed to the backend (set_question_prefs) for its toast and chime.
export const questions = { on: store.get('adm.questions', '1') !== '0', toast: store.get('adm.questionToast', '1') !== '0' };
const setQuestions = (on, toast) => {
  Object.assign(questions, { on, toast });
  store.set('adm.questions', on ? '1' : '0'); store.set('adm.questionToast', toast ? '1' : '0');
};

// Quiet hours (adm.quiet, adm.quietFrom, adm.quietTo; minutes after midnight): read live by app.js (chimes, the header
// moon), pushed to the backend (set_quiet) for its toasts.
const minutes = (v, d) => (v !== '' && Number.isInteger(+v) && +v >= 0 && +v < 1440 ? +v : d);
export const quiet = { on: store.get('adm.quiet', '0') === '1', from: minutes(store.get('adm.quietFrom', '1320'), 1320), to: minutes(store.get('adm.quietTo', '480'), 480) };
const setQuiet = (on, from, to) => {
  Object.assign(quiet, { on, from, to });
  store.set('adm.quiet', on ? '1' : '0'); store.set('adm.quietFrom', String(from)); store.set('adm.quietTo', String(to));
};
// Night Vigil deadline (adm.vigilDeadline, minutes after midnight, '' = none): the backend reads it when the vigil is armed.

// Monitoring (monitor.rs reads these adm.* strings from settings.json at start and after each save): checkboxes are
// '1' / '0', the numbers are clamped like monitor.rs does, the rest is kept as typed (empty token alert: off).
export const MONITOR = { tokenAlert: '', stuck: '1', stuckToast: '1', stuckMin: '15', stuckRepeat: '5', reportOn: '0', reportDir: '', ci: '0' };
// The numbers as monitor.rs config_from uses them: [default, min, max]. The token alert is a plain integer string (0 or empty: off).
const MON_NUM = { stuckMin: [15, 5, 120], stuckRepeat: [5, 3, 20] };
const monitorNorm = (k, v) => {
  if (k === 'tokenAlert') { const n = Math.floor(Math.min(+v, Number.MAX_SAFE_INTEGER)); return n > 0 ? String(n) : ''; }
  if (!(k in MON_NUM)) return v;
  const [d, lo, hi] = MON_NUM[k], n = Math.round(+v);
  return String(Number.isFinite(n) && v !== '' ? Math.min(hi, Math.max(lo, n)) : d);
};
const monitorGet = k => store.get(`adm.${k}`, MONITOR[k]);

// Mailbox (mailbox.rs config_from reads these adm.* strings): '1' / '0' for the switches, the repo as owner/name and the
// label as to:<name>, both checked here exactly as the backend does (packs::repo_ok: owner 1-39 letters, digits and '-', not
// starting with '-', and not `local`; name 1-100 of letters, digits, '.', '_' and '-', not '.' or '..'; mailbox.rs label_ok),
// so a value it would drop is not saved. The default: off, toast on.
export const MAILBOX = { mailbox: '0', mailboxRepo: '', mailboxMe: '', mailboxToast: '1' };
// The hall keeps the mailbox's corner (hallplan.js hallMailbox) while the feature is on with a repo set, on the host only
// (the remote view draws nothing of it). Applied at start, and on a change of either key or a reset: the hall rebuilt.
const mailboxHall = () => !REMOTE && store.get('adm.mailbox', MAILBOX.mailbox) === '1' && store.get('adm.mailboxRepo', MAILBOX.mailboxRepo) !== '';
setHallMailbox(mailboxHall());
const MAILBOX_OK = { mailboxRepo: /^(?!-)(?!local\/)[A-Za-z0-9-]{1,39}\/(?!\.\.?$)[A-Za-z0-9._-]{1,100}$/i, mailboxMe: /^to:[A-Za-z0-9_-]{1,39}$/ };
const MAILBOX_BAD = { mailboxRepo: 'The repo is owner/name (the owner cannot start with - or be local).', mailboxMe: 'The label is to: and a name (letters, digits, _ and -).' };

// Custom rooms (adm.rooms, one JSON string; rooms.rs reads it at start and after each save): in force from the start.
// Reset to defaults leaves them alone.
rooms.list = roomsOf(store.get('adm.rooms', '[]'));

// Settings > Rooms: per rule its name, pattern, colour, order and delete, and a live line. A pattern is checked by the
// backend (rooms_test, 200 ms after typing stops): an error turns it red (the message in its title) and is never saved,
// the last valid pattern staying in force; a new rule enters adm.rooms once its pattern first compiles. The live line at
// rest names the departments whose sessions are in the room now; while the pattern is typed, every department it would
// match, "(→ room)" where an earlier rule takes it, "(break-out)" for a temp folder. The remote view: read only, at rest.
// The row inputs have no name: onChange (the form's) only refreshes the panel, never rebuilds the rows.
function initRooms(form, hooks) {
  const box = form.querySelector('.rooms'), add = form.querySelector('.room-add');
  const rows = rooms.list.map(r => ({ ...r, saved: true })); // + drafts, in rule order
  const commit = () => { store.set('adm.rooms', setRooms(rows.filter(r => r.saved).map(({ id, name, pattern, color }) => ({ id, name, pattern, color })))); hooks.roomsChanged?.(); };
  const roster = () => hooks.roster?.() ?? [];
  const nameOf = id => { const r = rooms.list.find(q => q.id === id); return r ? r.name || r.pattern : ''; };
  const list = depts => (depts.length ? depts.join(', ') : 'No session here now');
  const atRest = r => list([...new Set(roster().filter(s => s.room === r.id).map(s => s.dept))]);
  // the raw hits of a pattern being typed: each department once, with where its sessions really go
  const typed = (r, hits, ss) => { // ss: the roster the hits were asked for
    const i = rows.indexOf(r), by = new Map();
    ss.forEach((s, k) => {
      if (!hits[k]) return;
      const j = rows.findIndex(q => q.id === s.room), earlier = j >= 0 && j < i;
      by.set(s.dept, s.temp ? `${s.dept} (break-out)` : earlier ? `${s.dept} (→ ${nameOf(s.room)})` : s.dept);
    });
    return list([...by.values()]);
  };
  // an invalid pattern keeps its red line until fixed; while typing the hits stay
  const live = (r, el) => { if (!r.typing && !r.err) { el.textContent = r.saved ? atRest(r) : 'Not saved: no valid pattern yet'; el.classList.remove('bad'); } };
  let views = [];
  const render = () => {
    views = rows.map((r, i) => {
      const row = document.createElement('div'); row.className = 'room-row'; row.style.setProperty('--room', r.color);
      const input = (type, cls, label, value, max) => {
        const el = document.createElement('input'); el.type = type; el.className = cls; el.value = value; el.setAttribute('aria-label', label);
        if (max) el.setAttribute('maxlength', max);
        if (type === 'text') el.setAttribute('spellcheck', 'false');
        el.disabled = REMOTE; row.appendChild(el); return el;
      };
      const button = (cls, text, label, off) => { const b = document.createElement('button'); b.type = 'button'; b.className = `step ${cls}`; b.textContent = text; b.title = label; b.setAttribute('aria-label', label); b.disabled = REMOTE || off; row.appendChild(b); return b; };
      const name = input('text', 'room-name', 'Room name', r.name, 32), pattern = input('text', 'room-pattern', 'Folder pattern', r.draft ?? r.pattern, 200);
      pattern.placeholder = '**/git/Terra/**';
      const color = input('color', 'room-color', 'Room colour', r.color);
      const up = button('room-up', '↑', 'Move up', i === 0), down = button('room-down', '↓', 'Move down', i === rows.length - 1), del = button('room-del', '✕', 'Delete room');
      const line = document.createElement('p'); line.className = 'room-live'; row.appendChild(line);
      if (r.err) { pattern.classList.add('bad'); pattern.title = r.err; }
      name.addEventListener('input', () => { r.name = name.value.slice(0, 32); if (r.saved) commit(); });
      color.addEventListener('input', () => { r.color = color.value; row.style.setProperty('--room', r.color); if (r.saved) commit(); });
      let timer;
      pattern.addEventListener('input', () => {
        r.draft = pattern.value; r.typing = true; clearTimeout(timer);
        timer = setTimeout(() => {
          const asked = pattern.value;
          const ss = roster(); // the hits answer this roster, not the next tick's
          invoke('rooms_test', { pattern: asked, cwds: ss.map(s => s.cwd) }).then(hits => {
            if (pattern.value !== asked) return; // typed on since
            r.err = null; pattern.classList.remove('bad'); pattern.title = '';
            const fresh = !r.saved || r.pattern !== asked;
            Object.assign(r, { pattern: asked, saved: true });
            if (fresh) commit();
            if (r.typing) { line.textContent = typed(r, hits, ss); line.classList.remove('bad'); }
          }, err => {
            if (pattern.value !== asked) return;
            r.err = String(err); pattern.classList.add('bad'); pattern.title = r.err;
            line.textContent = r.saved ? `Invalid, not saved: the room keeps ${r.pattern}` : 'Invalid, not saved'; line.classList.add('bad');
          });
        }, 200);
      });
      pattern.addEventListener('change', () => { r.typing = false; if (!r.err) live(r, line); });
      up.onclick = () => { rows.splice(i - 1, 0, rows.splice(i, 1)[0]); commit(); render(); };
      down.onclick = () => { rows.splice(i + 1, 0, rows.splice(i, 1)[0]); commit(); render(); };
      del.onclick = () => { rows.splice(i, 1); commit(); render(); };
      live(r, line);
      return { r, line, row };
    });
    box.replaceChildren(...views.map(v => v.row));
    add.disabled = REMOTE || rows.length >= MAX_ROOMS;
  };
  add.onclick = () => {
    if (rows.length >= MAX_ROOMS) return;
    const used = new Set(rows.map(r => r.color.toLowerCase()));
    const color = T.sash.find(c => !used.has(c.toLowerCase())) ?? T.sash[rows.length % T.sash.length];
    let n = Date.now();
    while (rows.some(r => r.id === 'r' + n.toString(36))) n++; // set once; two in the same ms stay apart
    rows.push({ id: 'r' + n.toString(36), name: `Room ${rows.length + 1}`, pattern: '', color, saved: false });
    render();
  };
  render();
  return () => { for (const { r, line } of views) live(r, line); }; // the live lines at rest (sync)
}

// Scale (adm.scale): CSS px per logical px (1-3, the slider), or 'auto' (app.js); read live by viewport.js's fit().
const okScale = v => (v === 'auto' || (+v >= 1 && +v <= 3) ? v : 'auto');
export const view = { scale: okScale(store.get('adm.scale')) };
const setScale = v => { view.scale = okScale(String(v)); store.set('adm.scale', view.scale); };

// The panel's writes: the theme and view pickers, the saved settings, and what the backend is told.
const styles = world => Object.values(THEMES).filter(th => th.world === world); // theme.js + themes.js
const pickTheme = id => { store.set('adm.theme', id); return switchTheme(id).then(() => sync()); }; // its art loads first (sprites.js); sync when it is in
const pickView = mode => {
  if (stripKind(mode) && !viewMode.strip) store.set('adm.hallView', viewName()); // the way back (stripwin.js toggleStrip)
  if (stripKind(mode)) store.set('adm.stripKind', mode); // the tray's strip item goes back to it
  store.set('adm.view', mode); setView(mode);
};
const save = () => store.set('adm.settings', JSON.stringify(settings));
const pushStale = () => invoke('set_stale_minutes', { minutes: settings.staleMin }).catch(() => {});
const pushQuestions = () => invoke('set_question_prefs', { enabled: questions.on, toast: questions.toast }).catch(() => {});
const pushQuiet = () => invoke('set_quiet', { enabled: quiet.on, fromMin: quiet.from, toMin: quiet.to }).catch(() => {});

let sync = () => {};
export const renderSettings = () => sync(); // the header controls changed: refresh the panel's copy

// Remote view (host only): serve on the LAN, allow actions, port, pairing QR (remote_status / remote_set).
function initRemote(form, root, field) {
  const rv = form.querySelector('#remote'), rvErr = rv.querySelector('.rv-err'), regen = rv.querySelector('.rv-regen');
  const showRemote = st => {
    rvErr.hidden = true;
    field('remoteOn').checked = st.saved ?? st.enabled; // the setting: a view left on that did not bind stays checked
    field('remoteActions').checked = st.actions_allowed;
    if (document.activeElement !== field('remotePort')) field('remotePort').value = st.port;
    rv.querySelector('.rv-on').hidden = !st.enabled;
    // saved on but not listening on the LAN (with the reason), or listening on this PC only
    const state = rv.querySelector('.rv-state');
    state.textContent = st.saved && !st.enabled ? (st.error ? t('prefs.remote.notListening', { error: st.error }) : t('prefs.remote.notListeningNoError'))
      : st.loopback ? t('prefs.remote.loopback') : '';
    state.hidden = !state.textContent;
    state.classList.toggle('bad', !!st.saved && !st.enabled);
    const urls = rv.querySelector('.rv-urls');
    urls.replaceChildren(...(st.urls.length ? st.urls : ['No private network address found on this PC.']).map(u => { const li = document.createElement('li'); li.textContent = u; return li; }));
    const qr = rv.querySelector('.rv-qr');
    qr.hidden = !st.qr_svg;
    if (st.qr_svg) qr.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(st.qr_svg)}`;
  };
  const rvCall = (cmd, args) => {
    const els = rv.querySelectorAll('input, button:not(.rv-fw-btn)');
    for (const el of els) el.disabled = true;
    return invoke(cmd, args).then(showRemote, err => { rvErr.textContent = String(err); readRemote(true); })
      .finally(() => { for (const el of els) el.disabled = false; });
  };
  const readRemote = keepErr => invoke('remote_status').then(st => { showRemote(st); rvErr.hidden = !keepErr; },
    err => { rvErr.textContent = t('prefs.remote.failed', { error: String(err?.message ?? err) }); rvErr.hidden = false; }); // the category stays: it says what failed
  const applyRemote = () => rvCall('remote_set', { enabled: field('remoteOn').checked, port: Math.round(+field('remotePort').value), actionsAllowed: field('remoteActions').checked });

  let armed;
  regen.onclick = () => {
    if (!armed) { // confirm first: a second click within 4 s
      regen.textContent = 'Click again: unpair every device';
      armed = setTimeout(() => { armed = null; regen.textContent = 'Regenerate token'; }, 4000);
      return;
    }
    clearTimeout(armed); armed = null; regen.textContent = 'Regenerate token';
    rvCall('remote_regenerate_token');
  };
  return { readRemote, applyRemote };
}

// Firewall rule for the remote view's port (firewall_status, read-only; firewall_allow / firewall_remove, elevated: UAC).
// isWin: a getter, the backend's OS arrives after init.
function initFirewall(form, field, isWin) {
  const rv = form.querySelector('#remote');
  const fwLine = rv.querySelector('.rv-fw'), fwPublic = rv.querySelector('.rv-public'), fwBtns = rv.querySelectorAll('.rv-fw-btn');
  const fwPort = () => { const p = +field('remotePort').value; return Number.isInteger(p) && p >= 1024 && p <= 65535 ? p : null; };
  const showFw = st => { fwLine.textContent = st.detail; fwLine.dataset.rule = st.rule; fwPublic.hidden = st.network !== 'public'; };
  const fwErr = err => { fwLine.textContent = String(err); delete fwLine.dataset.rule; };
  let fwBusy = false, fwTimer;
  const readFw = () => {
    const port = fwPort();
    if (fwBusy || !isWin()) return;
    if (port === null) { fwErr('Port must be between 1024 and 65535.'); return; }
    invoke('firewall_status', { port }).then(st => { if (!fwBusy && port === fwPort()) showFw(st); }, fwErr);
  };
  for (const b of fwBtns) b.onclick = () => {
    const port = fwPort();
    if (port === null) { readFw(); return; }
    fwBusy = true;
    for (const x of fwBtns) x.disabled = true;
    fwLine.textContent = 'Waiting for Windows…'; delete fwLine.dataset.rule;
    invoke(b.dataset.cmd, { port }).then(showFw, fwErr)
      .finally(() => { fwBusy = false; for (const x of fwBtns) x.disabled = false; });
  };
  field('remotePort').addEventListener('input', () => { clearTimeout(fwTimer); fwTimer = setTimeout(readFw, 600); });
  return readFw;
}

// 1536 -> '1.5 kB', 3145728 -> '3.0 MB'
const bytesOf = n => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} kB` : `${(n / 1048576).toFixed(1)} MB`);

// Updates (host only): check_update / install_update (main.rs). The startup check only offers; a click installs.
function initUpdates(form, opener) {
  const up = form.querySelector('#updates'), upLine = up.querySelector('.up-line');
  const upCheck = up.querySelector('.up-check'), upInstall = up.querySelector('.up-install');
  let version = '', failure = '', checked = false, installing = false; // this build's version stays on the line when a check fails (no release for this platform, no network)
  const showUpdate = st => {
    failure = ''; checked = true;
    upLine.textContent = st.available ? `Version ${st.current}. Version ${st.available} is available.` : `Version ${st.current}, up to date.`;
    upInstall.hidden = !st.available;
    opener.classList.toggle('update', !!st.available);
  };
  const checkUpdate = () => {
    upCheck.disabled = true;
    return invoke('check_update').then(showUpdate, err => { failure = `Update check failed: ${err}`; upLine.textContent = version ? `Version ${version}. ${failure}` : failure; })
      .finally(() => { upCheck.disabled = false; });
  };
  upCheck.onclick = checkUpdate;
  // update-progress { downloaded, total }: a percent once the total is known, else the bytes so far
  listen('update-progress', ({ payload: p }) => {
    if (!installing || !p) return;
    upLine.textContent = Number.isFinite(p.total) && p.total > 0 ? t('prefs.update.percent', { percent: Math.min(100, Math.floor(100 * p.downloaded / p.total)) })
      : t('prefs.update.bytes', { size: bytesOf(p.downloaded) });
  });
  upInstall.onclick = () => {
    upInstall.disabled = upCheck.disabled = true;
    upLine.textContent = 'Downloading the update…'; installing = true;
    invoke('install_update').catch(err => { installing = false; upLine.textContent = `Update failed: ${err}`; upInstall.disabled = upCheck.disabled = false; });
  };
  if (!REMOTE) {
    tauri()?.app?.getVersion().then(v => { version = v; if (failure) upLine.textContent = `Version ${v}. ${failure}`; else if (!checked) upLine.textContent = `Version ${v}`; }).catch(() => {});
    if (store.get('adm.updateCheck', '1') !== '0') checkUpdate();
  }
}

// Settings > Status (host only): every integration the backend tracks (integration_status): name, a mark that does not rely
// on colour (the state's word beside it), the last message and how long ago. Read when the tab opens and every 4 s while
// the panel is open; the same read feeds the gh line under the CI switch.
const STATUS_MS = 4000, MARK = { ok: '✓', warn: '!', error: '✕' };
function initStatus(form, root, onRead = () => {}) {
  const list = form.querySelector('.st-list'), gh = form.querySelector('.ci-gh');
  const showGh = es => { const e = es.find(x => x.name === 'gh'); gh.textContent = e ? e.message : t('prefs.ci.none'); gh.dataset.state = e?.state ?? ''; };
  const render = es => {
    list.replaceChildren(...(es.length ? es.map(e => {
      const li = el('li', `st-row st-${e.state}`), when = e.timeMs ?? e.time, mark = el('span', 'st-mark', MARK[e.state] ?? '?');
      li.dataset.state = e.state;
      mark.setAttribute('aria-hidden', 'true');
      li.append(mark, el('span', 'st-name', e.name), el('span', 'st-state', t(`prefs.status.${e.state}`)),
        el('span', 'st-msg', e.message ?? ''), el('span', 'st-ago', when ? t('prefs.status.ago', { time: ago(when) }) : ''));
      return li;
    }) : [el('li', 'hint st-empty', t('prefs.status.empty'))]));
  };
  const read = () => invoke('integration_status').then(es => { es = Array.isArray(es) ? es : []; render(es); showGh(es); onRead(); },
    err => { list.replaceChildren(el('li', 'hint st-empty', t('prefs.status.failed', { error: String(err?.message ?? err) }))); showGh([]); });
  setInterval(() => { if (!root.hidden) read(); }, STATUS_MS);
  return { read };
}

// Settings > System > Orca plugin (host only): the Orca plugin that ships with the app (orcabridge/install.rs). Install while none is
// connected, Update while the connected one is older (orca_plugin_offer). A click asks Orca what installing grants
// (orca_plugin_preview: nothing is installed yet); Orca's request is shown in its own words, as text; Approve passes
// back the fingerprint shown, and nothing else (orca_plugin_approve). Cancel installs nothing.
function initOrcaPlugin(form) {
  const q = s => form.querySelector(s);
  const [state, line, req, start, approve, cancel] = ['.op-state', '.op-line', '.op-request', '.op-start', '.op-approve', '.op-cancel'].map(q);
  let shown = null, busy = false;
  const err = e => String(e?.message ?? e);
  const close = () => { shown = null; req.hidden = approve.hidden = cancel.hidden = true; };
  const refresh = () => {
    if (busy || shown) { start.hidden = true; return Promise.resolve(); }
    return invoke('orca_plugin_offer').then(o => {
      const offer = ['install', 'update', 'current'].includes(o?.offer) ? o.offer : 'none';
      state.textContent = t(`prefs.orcaPlugin.state${offer[0].toUpperCase()}${offer.slice(1)}`, o ?? {});
      start.hidden = !(offer === 'install' || offer === 'update');
      if (!start.hidden) start.textContent = offer === 'update' ? t('prefs.orcaPlugin.update', o) : t('prefs.orcaPlugin.install', o);
    }, () => { start.hidden = true; state.textContent = ''; });
  };
  const show = step => {
    close();
    if (step?.step === 'approve') {
      shown = step;
      q('.op-head').textContent = step.fromVersion ? t('prefs.orcaPlugin.headUpdate', { name: step.name, version: step.version, from: step.fromVersion })
        : t('prefs.orcaPlugin.head', step);
      q('.op-grants').replaceChildren(...[step.execution, ...step.capabilities.map(c => `${c.kind}: ${c.description}`)].map(x => el('li', '', x)));
      q('.op-new').textContent = step.newCapabilities.length ? t('prefs.orcaPlugin.newSome', { list: step.newCapabilities.join(', ') }) : t('prefs.orcaPlugin.newNone');
      q('.op-why').textContent = step.why;
      q('.op-fp').textContent = t('prefs.orcaPlugin.fingerprint', { fp: step.fingerprint });
      req.hidden = approve.hidden = cancel.hidden = false; start.hidden = true;
      line.textContent = t(step.stale ? 'prefs.orcaPlugin.stale' : 'prefs.orcaPlugin.ask');
    } else if (step?.step === 'installed') {
      line.textContent = t(step.approval === 'kept' ? 'prefs.orcaPlugin.kept' : 'prefs.orcaPlugin.installed', step);
    } else {
      line.textContent = step?.code === 'runtime_unavailable' ? t('prefs.orcaPlugin.closed') : t('prefs.orcaPlugin.refused', { code: step?.code ?? '?', message: step?.message ?? '' });
    }
  };
  const run = (text, call) => {
    busy = true; start.disabled = approve.disabled = cancel.disabled = true; line.textContent = t(text);
    return call().then(show, e => { close(); line.textContent = t('prefs.orcaPlugin.failed', { error: err(e) }); })
      .finally(() => { busy = false; start.disabled = approve.disabled = cancel.disabled = false; return refresh(); });
  };
  start.onclick = () => run('prefs.orcaPlugin.asking', () => invoke('orca_plugin_preview'));
  approve.onclick = () => { const fingerprint = shown?.fingerprint; if (fingerprint) run('prefs.orcaPlugin.installing', () => invoke('orca_plugin_approve', { fingerprint })); };
  cancel.onclick = () => { close(); line.textContent = t('prefs.orcaPlugin.cancelled'); refresh(); };
  return { refresh };
}

// Settings > System > Notifications (host only): one plain toast, to see whether notifications reach the desktop.
function initNotify(form) {
  const btn = form.querySelector('.test-notify'), line = form.querySelector('.test-line');
  btn.onclick = () => {
    btn.disabled = true; line.textContent = t('prefs.test.sending');
    invoke('test_notification').then(() => { line.textContent = t('prefs.test.sent'); },
      err => { line.textContent = t('prefs.test.failed', { error: String(err?.message ?? err) }); }).finally(() => { btn.disabled = false; });
  };
}

// Settings > Appearance (host only): the sprite gallery, every sprite of every theme, in a window of its own
// (webguard.rs open_sprites, ui/sprites.html). A second click brings that window forward.
function initSprites(form) {
  const btn = form.querySelector('.open-sprites'), line = form.querySelector('.sprites-line');
  btn.onclick = () => {
    line.textContent = '';
    invoke('open_sprites').catch(err => { line.textContent = t('prefs.sprites.failed', { error: String(err?.message ?? err) }); });
  };
}

// A repository as the backend takes it (packs.rs repo_ok), from what was typed or pasted: owner/repo, or its GitHub
// address (a trailing / or .git dropped, also from owner/repo.git). null: not one. The owner `local` is the id of a pack dropped by hand.
const REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
export function repoOf(typed) {
  let s = String(typed).trim();
  const url = s.match(/^https:\/\/github\.com\/([^/]+\/[^/]+?)(?:\.git)?\/?$/i);
  if (url) s = url[1];
  else s = s.replace(/\.git$/i, ''); // typed as a clone name: as the address form
  const [owner, name] = s.split('/');
  return REPO.test(s) && name !== '.' && name !== '..' && owner.toLowerCase() !== 'local' ? s : null;
}

// Added themes (host only): the packs the backend lists (theme_packs), joined with what loaded at start (themes.js
// PACKS: the themes, the problems, then the warnings: what a theme that loads leaves out); a pack installed this session is listed but loads at the restart. Install by
// owner/repo, Update and Remove (a pack from a repository; a local one is the author's own, never deleted here: a hint
// instead), the buttons greyed while one runs; any success that replaced something (an update whose archive is the
// same answers changed: false) re-reads the list and shows Restart to apply until the restart. Update all updates the
// packs from a repository one after the other: a refusal is said and the rest go on. Everything a pack or the backend
// says is shown as text.
function initPacks(form) {
  const box = form.querySelector('#packs'), list = box.querySelector('.pk-list'), repo = box.querySelector('.pk-repo');
  const install = box.querySelector('.pk-install'), line = box.querySelector('.pk-line'), restart = box.querySelector('.pk-restart');
  const all = box.querySelector('.pk-all');
  let packs = [], busy = false;
  const render = () => {
    repo.placeholder = t('prefs.packs.placeholder');
    const rows = packs.map(p => {
      const loaded = PACKS.get(p.id), local = !p.repo, n = Array.isArray(p.themes) ? p.themes.length : 0;
      const row = el('div', 'pk-row wide'), head = el('div', 'btns');
      row.dataset.pack = p.id;
      head.append(el('span', null, p.repo ?? String(p.id).replace(/^local\//, '')),
        el('span', 'hint', local ? `${t('prefs.packs.count', { n })} · ${t('prefs.packs.local')}` : t('prefs.packs.count', { n })));
      const button = (text, cmd, saying, said) => { const b = el('button', 'clear', text); b.type = 'button'; b.disabled = busy; b.onclick = () => run(cmd, { dir: p.dir }, saying, said); head.append(b); };
      if (local) head.append(el('span', 'hint', t('prefs.packs.localHint')));
      else {
        button(t('prefs.packs.update'), 'theme_pack_update', t('prefs.packs.installing'), q => done(q?.changed === false ? 'same' : 'updated', q, p.repo));
        button(t('prefs.packs.remove'), 'theme_pack_remove', '', () => t('prefs.packs.removed', { repo: p.repo }));
      }
      row.append(head);
      if (loaded?.themes.length) row.append(el('p', 'hint', loaded.themes.map(th => th.name).join(', ')));
      for (const { theme, message } of [...loaded?.problems ?? [], ...loaded?.warnings ?? []]) row.append(el('p', 'hint', theme ? `${theme}: ${message}` : String(message)));
      return row;
    });
    list.replaceChildren(...(rows.length ? rows : [el('p', 'hint', t('prefs.packs.none'))]));
    install.disabled = all.disabled = busy;
    all.hidden = !packs.some(p => p.repo);
  };
  const read = () => invoke('theme_packs').then(ps => { packs = Array.isArray(ps) ? ps : []; render(); }, err => { packs = []; render(); line.textContent = String(err); });
  // What a success says: the repo and its theme count (the pack the backend answered), then Restart to apply.
  const done = (key, q, repo) => t(`prefs.packs.${key}`, { repo: q?.repo ?? repo, n: Array.isArray(q?.themes) ? q.themes.length : 0 });
  // One change at a time; resolves true on success (the list re-read, `said(answer)` on the line, Restart unless the
  // answer says nothing changed), false on a refusal (its message on the line).
  const run = (cmd, args, saying = '', said = () => '') => {
    if (busy) return Promise.resolve(false);
    busy = true; render();
    line.textContent = saying;
    return invoke(cmd, args).then(q => { busy = false; line.textContent = said(q); if (q?.changed !== false) restart.hidden = false; return read().then(() => true); },
      err => { busy = false; line.textContent = String(err); render(); return false; });
  };
  install.onclick = () => {
    const r = repoOf(repo.value);
    if (!r) { line.textContent = t('prefs.packs.bad'); return; }
    run('theme_pack_install', { repo: r }, t('prefs.packs.installing'), q => done('installed', q, r)).then(ok => { if (ok) repo.value = ''; });
  };
  all.onclick = async () => {
    if (busy) return;
    const todo = packs.filter(p => p.repo), said = [];
    let changed = 0, failed = 0;
    busy = true; render();
    for (const [i, p] of todo.entries()) {
      line.textContent = t('prefs.packs.updating', { i: i + 1, n: todo.length });
      try { if ((await invoke('theme_pack_update', { dir: p.dir }))?.changed !== false) changed++; }
      catch (err) { failed++; said.push(t('prefs.packs.failed', { repo: p.repo, error: String(err) })); }
    }
    busy = false;
    // what changed is applied at once, no question; after a failure the line stays up and Restart waits for a click
    if (changed && !failed) return invoke('restart').catch(err => { line.textContent = String(err); });
    if (changed) { said.push(t('prefs.packs.allUpdated', { n: changed })); restart.hidden = false; }
    else if (!failed) said.push(t('prefs.packs.allSame'));
    else if (failed < todo.length) said.push(t('prefs.packs.restSame'));
    await read();
    line.textContent = said.join(' ');
  };
  restart.onclick = () => invoke('restart').catch(err => { line.textContent = String(err); });
  render();
  if (!REMOTE) read(); // the phone neither shows nor calls this
  return { read: () => (REMOTE ? Promise.resolve() : read()), render };
}

// Categories: a side button shows its section of the form, one at a time. A tab list: the arrow keys, Home and End move
// (and select), the selected one is the one in the tab order.
function initCategories(root, form, onCat = () => {}) {
  const cats = root.querySelectorAll('.cats [data-cat]'), sections = form.querySelectorAll('section[data-cat]');
  const { rove } = tablist(root.querySelector('.cats [role="tablist"]'), { activate: true });
  for (const b of cats) b.onclick = () => {
    for (const c of cats) {
      c.setAttribute('aria-selected', String(c === b));
      if (c === b) c.setAttribute('aria-current', 'page'); else c.removeAttribute('aria-current');
    }
    rove(b);
    for (const s of sections) s.hidden = s.dataset.cat !== b.dataset.cat;
    const pane = form.querySelector('.pane');
    if (pane) pane.scrollTop = 0; // a tab opens at its top, not where the last one was left
    onCat(b.dataset.cat);
  };
}

// The panel's fields from the live values (sync); a field being typed in keeps its text. login: on, off, or null (unknown).
function syncForm(form, field, hooks, login) {
  field('onTop').checked = settings.onTop;
  field('taskbar').checked = settings.taskbar;
  const auto = view.scale === 'auto';
  field('scaleAuto').checked = auto; field('scale').disabled = auto;
  for (const b of form.querySelectorAll('.step[data-step]')) b.disabled = auto; // Scale − / + only (the room rows' buttons are .step too)
  if (!auto) field('scale').value = view.scale;
  field('scaleOut').value = auto ? 'Auto' : `${view.scale}x`;
  field('mode').value = hooks.mode();
  const world = THEMES[T.id]?.world ?? 'w40k';
  field('world').value = world;
  field('theme').replaceChildren(...styles(world).map(th => new Option(th.name, th.id)));
  field('theme').value = T.id;
  field('view').value = viewName();
  for (const e of form.querySelectorAll('.strip-only')) e.hidden = !viewMode.strip; // the strip's own rows, only while it is on
  for (const e of form.querySelectorAll('.column-only')) e.hidden = !viewMode.column;
  field('stripSize').value = settings.stripSize;
  field('stripSide').value = settings.stripSide;
  field('stripBackdrop').checked = settings.stripBackdrop;
  if (field('stripReserve')) field('stripReserve').checked = settings.stripReserve;
  for (const e of form.querySelectorAll('.iso-only')) e.hidden = viewMode.mode !== '39';
  for (const e of form.querySelectorAll('.hall-only')) e.hidden = viewMode.strip; // flat, 39° and 3D (hall3d.js draws the vista too)
  field('liveliness').value = settings.liveliness;
  // Off is 39°'s alone: not offered in 3D (whose mode stays '39', view.js), shown there and in flat as Plates
  const iso = viewMode.mode === '39' && !viewMode.three;
  [...field('backdrop').querySelectorAll('option')].find(o => o.value === 'off').hidden = !iso;
  field('backdrop').value = settings.backdrop === 'off' && !iso ? 'plates' : settings.backdrop;
  field('cardOnClick').checked = settings.cardOnClick;
  field('hallPlan').value = settings.hallPlan;
  field('roomTint').checked = settings.roomTint;
  field('roomTint').closest('label').hidden = settings.hallPlan !== 'rooms'; // the tint is the rooms plan's
  field('roomWalls').checked = settings.roomWalls;
  field('roomWalls').closest('label').hidden = settings.hallPlan !== 'rooms';
  field('chime').checked = !hooks.muted();
  for (const k in NUM) if (document.activeElement !== field(k)) field(k).value = settings[k];
  for (const k in RANGE) if (document.activeElement !== field(k)) field(k).value = Number.isNaN(place[k]) ? '' : place[k];
  const art = hasHD(T.id);
  for (const e of form.querySelectorAll('.hd-only')) e.hidden = !viewMode.hd || !art || (REMOTE && e.classList.contains('host-only')) || (e.classList.contains('tune') && !tune?.tells);
  for (const e of form.querySelectorAll('.hd-none')) e.hidden = !viewMode.hd || art;
  for (const o of field('view').options) if (o.value === 'hd' || o.value === 'anime') o.hidden = REMOTE;
  field('hdFps').value = String(perf.hdFps); field('hdQuality').value = perf.hdQuality; field('hdSmooth').value = perf.hdSmooth;
  field('idleFps').value = String(perf.idleFps); field('showFps').checked = perf.showFps;
  field('pauseHidden').checked = perf.pauseHidden;
  field('openWith').value = store.get('adm.openWith', 'explorer');
  if (document.activeElement !== field('openCmd')) field('openCmd').value = store.get('adm.openCmd', '');
  field('openCmd').disabled = field('openWith').value !== 'custom';
  field('questions').checked = questions.on;
  field('questionToast').checked = questions.toast;
  field('questionToast').disabled = !questions.on;
  field('quietOn').checked = quiet.on;
  for (const k of ['quietFrom', 'quietTo']) {
    if (document.activeElement !== field(k)) field(k).value = hhmmOf(quiet[k === 'quietFrom' ? 'from' : 'to']);
    field(k).disabled = !quiet.on;
  }
  const dl = minutes(store.get('adm.vigilDeadline', ''), null);
  if (document.activeElement !== field('vigilDeadline')) field('vigilDeadline').value = dl === null ? '' : hhmmOf(dl);
  field('login').checked = !!login;
  field('login').disabled = login === null;
  field('updateCheck').checked = store.get('adm.updateCheck', '1') !== '0';
  field('packCheck').checked = store.get('adm.packCheck', '1') !== '0'; // read by the backend at start (main.rs)
  field('orcaActions').checked = store.get('adm.orcaActions', '0') === '1'; // orcabridge actions_from: off by default
  for (const k in MONITOR) {
    const el = field(k);
    if (el.type === 'checkbox') el.checked = monitorGet(k) === '1';
    else if (document.activeElement !== el) el.value = monitorGet(k);
  }
  field('mailbox').checked = store.get('adm.mailbox', MAILBOX.mailbox) === '1';
  field('mailboxToast').checked = store.get('adm.mailboxToast', MAILBOX.mailboxToast) !== '0';
  for (const k of ['mailboxRepo', 'mailboxMe']) if (document.activeElement !== field(k) && !field(k).hasAttribute('aria-invalid')) field(k).value = store.get(`adm.${k}`, MAILBOX[k]);
  // on with a repo or label that is unset or would be refused: say so, whatever an earlier snapshot said
  const mbOn = store.get('adm.mailbox', MAILBOX.mailbox) === '1';
  const unset = mbOn && ['mailboxRepo', 'mailboxMe'].some(k => !MAILBOX_OK[k].test(store.get(`adm.${k}`, MAILBOX[k])));
  // set up and no snapshot yet: the first poll runs; the counter and this line say so until it lands (mailbox.js)
  const reading = !REMOTE && mbOn && !unset && !mailboxState();
  setReading(!REMOTE && mbOn && !unset);
  form.querySelector('.mb-status').textContent = unset ? t('mailbox.status.notSet') : reading ? t('mailbox.status.reading') : statusLine(mailboxState(), t);
  field('stuckToast').disabled = field('stuckMin').disabled = field('stuckRepeat').disabled = monitorGet('stuck') !== '1';
  field('reportDir').disabled = monitorGet('reportOn') !== '1';
}

// A changed field: store it, apply it, tell the backend, then refresh the panel.
function onChange(e, { field, hooks, setPlace, readLogin, applyRemote, readStatus }) {
  const el = e.target, k = el.name;
  if (k.startsWith('remote')) { applyRemote(); return; }
  if (k === 'onTop') { settings.onTop = el.checked; save(); applyTop(); }
  else if (k === 'taskbar') { settings.taskbar = el.checked; save(); applyTaskbar(); }
  else if (k === 'scaleAuto') { setScale(el.checked ? 'auto' : field('scale').value); hooks.rescaled(); }
  else if (k === 'mode') hooks.setMode(el.value);
  else if (k === 'world') pickTheme(styles(el.value)[0].id);
  else if (k === 'theme') pickTheme(el.value);
  else if (k === 'view') pickView(el.value);
  else if (k === 'stripSize') { settings.stripSize = STRIP_SIZES.includes(el.value) ? el.value : 'M'; save(); hooks.rescaled(); }
  else if (k === 'stripSide') { settings.stripSide = SIDES.includes(el.value) ? el.value : 'right'; save(); hooks.sided?.(); }
  else if (k === 'stripBackdrop') { settings.stripBackdrop = el.checked; save(); }
  else if (k === 'stripReserve') { settings.stripReserve = el.checked; save(); invoke('set_strip_reserve', { on: el.checked }).catch(() => {}); }
  else if (k === 'hallPlan') { settings.hallPlan = PLANS.includes(el.value) ? el.value : 'open'; save(); setHallPlan(settings.hallPlan); hooks.planChanged?.(); for (const n of ['roomTint', 'roomWalls']) field(n).closest('label').hidden = settings.hallPlan !== 'rooms'; }
  else if (k === 'roomTint') { settings.roomTint = el.checked; save(); hooks.roomsChanged?.(); }
  else if (k === 'roomWalls') { settings.roomWalls = el.checked; save(); }
  else if (k === 'liveliness') { settings.liveliness = LIVELINESS.includes(el.value) ? el.value : 'full'; save(); }
  else if (k === 'backdrop') { settings.backdrop = BACKDROPS.includes(el.value) ? el.value : 'vista'; save(); applyBackdrop(); hooks.backdropChanged?.(); }
  else if (k === 'cardOnClick') { settings.cardOnClick = el.checked; save(); }
  else if (k === 'chime') hooks.setMuted(!el.checked);
  else if (k === 'idleFps' || k === 'pauseHidden') setPerf(field('idleFps').value, field('pauseHidden').checked);
  else if (k === 'showFps') setShowFps(el.checked);
  else if (k === 'hdFps' || k === 'hdQuality' || k === 'hdSmooth') { tune.cancel(); setHD(field('hdFps').value, field('hdQuality').value, field('hdSmooth').value); }
  else if (k === 'questions' || k === 'questionToast') { setQuestions(field('questions').checked, field('questionToast').checked); pushQuestions(); }
  else if (k === 'quietOn' || k === 'quietFrom' || k === 'quietTo') {
    setQuiet(field('quietOn').checked, minutesOf(field('quietFrom').value) ?? quiet.from, minutesOf(field('quietTo').value) ?? quiet.to);
    pushQuiet(); hooks.quieted?.();
  }
  else if (k === 'vigilDeadline') store.set('adm.vigilDeadline', String(minutesOf(el.value) ?? '')); // read by the backend at arm time
  else if (k === 'openWith' || k === 'openCmd') store.set(`adm.${k}`, el.value);
  else if (k === 'login') { el.disabled = true; readLogin(el.checked); return; }
  else if (k === 'updateCheck' || k === 'packCheck' || k === 'orcaActions') store.set(`adm.${k}`, el.checked ? '1' : '0');
  else if (k === 'mailbox' || k === 'mailboxToast') store.set(`adm.${k}`, el.checked ? '1' : '0');
  else if (k in MAILBOX_OK) {
    const v = el.value.trim(), set = el.closest('#mailbox-prefs'), err = set.querySelector('.mb-err');
    if (v !== '' && !MAILBOX_OK[k].test(v)) el.setAttribute('aria-invalid', 'true'); // kept as typed, for the correction; not saved
    else { el.removeAttribute('aria-invalid'); store.set(`adm.${k}`, v); el.value = v; }
    const bad = set.querySelector('[aria-invalid]');
    err.hidden = !bad; err.textContent = bad ? MAILBOX_BAD[bad.name] : '';
  }
  if ((k === 'mailbox' || k === 'mailboxRepo') && setHallMailbox(mailboxHall())) hooks.planChanged?.();
  else if (k in MONITOR) {
    store.set(`adm.${k}`, el.type === 'checkbox' ? (el.checked ? '1' : '0') : monitorNorm(k, el.value.trim()));
    if (el.type !== 'checkbox') el.value = monitorGet(k); // show what is used, even while focused
    if (k === 'ci') store.flush().then(() => { readStatus(); setTimeout(readStatus, 2000); }); // the backend checks gh once it has the setting
  }
  else if (k in RANGE) { setPlace(coord('lat', field('lat').value), coord('lon', field('lon').value)); el.value = Number.isNaN(place[k]) ? '' : place[k]; }
  else if (k in NUM) { settings[k] = clamp(k, el.value); el.value = settings[k]; save(); if (k === 'staleMin') pushStale(); }
  sync();
}

const RESET_ARM_MS = 4000; // the window for the second click
// Reset: every setting back to its default, the backend told, the panel refreshed.
function resetAll(hooks, setPlace) {
  Object.assign(settings, DEFAULTS);
  setPlace(NaN, NaN);
  setPerf(12, true); setShowFps(false);
  setQuestions(true, true);
  setQuiet(false, 1320, 480);
  store.set('adm.openWith', 'explorer');
  store.set('adm.updateCheck', '1');
  store.set('adm.packCheck', '1');
  store.set('adm.orcaActions', '0');
  store.set('adm.vigilDeadline', '');
  for (const k in MONITOR) store.set(`adm.${k}`, MONITOR[k]);
  for (const k in MAILBOX) store.set(`adm.${k}`, MAILBOX[k]);
  if (setHallMailbox(mailboxHall())) hooks.planChanged?.();
  const mb = document.getElementById('mailbox-prefs');
  for (const e of mb.querySelectorAll('[aria-invalid]')) e.removeAttribute('aria-invalid'); // before sync: it redraws the fields
  mb.querySelector('.mb-err').hidden = true;
  setScale('auto'); hooks.rescaled();
  save(); applyTop(); applyTaskbar(); pushStale(); pushQuestions(); pushQuiet();
  hooks.setMode('auto'); hooks.setMuted(false);
  pickTheme('tier2');
  tune.cancel(); pickView('flat'); setHD(30, 'medium');
  sync();
  hooks.quieted?.();
}

// hooks: { mode(), setMode(m), muted(), setMuted(b), placed(), rescaled(), quieted(), sided(), roster(), roomsChanged(), backdropChanged() } from app.js.
export function initSettings(hooks) {
  const root = document.getElementById('prefs'), form = root.querySelector('form'), opener = document.getElementById('prefs-open');
  const field = name => form.elements[name];
  field('world').replaceChildren(...Object.entries(WORLDS).map(([id, name]) => new Option(name, id)));
  let login = null;
  let isWin = true; // the backend's OS (platform): the firewall rule and the desktop icon are Windows-only
  if (REMOTE) {
    // The PC's settings, read only; window, login, remote view and reset belong to the PC.
    for (const f of form.querySelectorAll('[data-host]')) f.disabled = true;
    for (const e of form.querySelectorAll('.host-only')) e.hidden = true;
    form.querySelector('.remote-only').hidden = false;
  } else {
    applyTop(); // tauri.conf.json starts on top; restore the saved choice
    applyTaskbar(); // and off the taskbar
    pushStale(); pushQuestions(); pushQuiet();
    // Desktop strip and column: offered only where the backend can place them (Windows, macOS). Removed elsewhere, not
    // left hidden: WebKitGTK's list (Linux) shows a hidden option.
    const strips = ['strip', 'vstrip'].map(v => form.querySelector(`[value="${v}"]`));
    invoke('strip_supported').then(ok => { for (const o of strips) if (ok) o.hidden = false; else o.remove(); }, () => { for (const o of strips) o.remove(); });
    // Keep windows off the strip: only where the strip is a layer surface (Linux), which may or may not take its edge
    // of the screen for itself. Elsewhere the strip stands on the taskbar or above the Dock: the row goes.
    invoke('set_strip_reserve', { on: settings.stripReserve }).then(ok => { if (!ok) field('stripReserve').closest('label').remove(); }, () => field('stripReserve').closest('label').remove());
    // Always on top: not under Wayland, where only the compositor stacks windows (a Hyprland rule, README).
    invoke('on_top_supported').then(ok => { if (!ok) field('onTop').closest('label').hidden = true; }, () => {});
    invoke('platform').then(os => {
      isWin = os === 'windows';
      if (isWin) return;
      for (const e of form.querySelectorAll('.win-only')) e.hidden = true;
      if (os === 'macos') form.querySelector('[name="openWith"] [value="explorer"]').textContent = 'Finder';
      if (os === 'macos') field('taskbar').closest('label').hidden = true; // no Dock icon there: skipTaskbar does nothing
      field('openCmd').placeholder = '/path/to/app {path}';
    }, () => {});
  }

  const syncRooms = initRooms(form, hooks);
  setInterval(syncRooms, 2000); // the live lines follow the roster
  const packs = initPacks(form);
  sync = () => { syncForm(form, field, hooks, login); syncRooms(); packs.render(); }; // render: the theme's wording
  const readLogin = (enable) => invoke('start_at_login', enable === undefined ? {} : { enable })
    .then(on => { login = on; }, () => { login = null; }).finally(sync);
  listen('autostart', e => { login = e.payload; sync(); });

  const { readRemote, applyRemote } = initRemote(form, root, field);
  const readFw = initFirewall(form, field, () => isWin);
  const orcaPlugin = initOrcaPlugin(form);
  const { read: readStatus } = initStatus(form, root, orcaPlugin.refresh);
  initNotify(form);
  initSprites(form);

  initUpdates(form, opener);

  const setPlace = (lat, lon) => {
    Object.assign(place, { lat, lon });
    for (const k in RANGE) store.set(`adm.${k}`, Number.isNaN(place[k]) ? '' : String(place[k]));
    hooks.placed();
  };
  tune = initTune(form, { perf, now: () => ({ quality: perf.hdQuality, smooth: perf.hdSmooth, fps: perf.hdFps }), apply: l => { setHD(l.fps, l.quality, l.smooth); sync(); }, told: () => sync() });
  form.onsubmit = e => e.preventDefault();
  // The slider rescales while it is dragged, not only on release (9 steps: at most 9 relayouts per drag).
  form.oninput = e => { if (e.target.name === 'scale') { setScale(e.target.value); hooks.rescaled(); sync(); } };
  // − / + beside it: one step per click, for where dragging the slider fails (the macOS app's window).
  for (const b of form.querySelectorAll('.step[data-step]')) b.onclick = () => {
    const s = field('scale'); s.value = Math.min(+s.max, Math.max(+s.min, +s.value + b.dataset.step * s.step));
    setScale(s.value); hooks.rescaled(); sync();
  };
  form.onchange = e => onChange(e, { field, hooks, setPlace, readLogin, applyRemote, readStatus });
  initCategories(root, form, cat => { if (cat === 'status') readStatus(); if (cat === 'system') orcaPlugin.refresh(); });
  const desk = form.querySelector('.desk-icon');
  desk.onclick = () => invoke('desktop_shortcut').then(() => { desk.textContent = 'Desktop icon added'; }, err => { desk.textContent = String(err); });
  form.querySelector('.place-clear').onclick = () => { setPlace(NaN, NaN); sync(); };
  // Reset to defaults takes two clicks, like Regenerate token: the first arms it (its label says so), a second within 4 s resets.
  const reset = form.querySelector('.reset'), resetLabel = reset.textContent;
  let resetArmed;
  reset.onclick = () => {
    if (!resetArmed) {
      reset.textContent = t('prefs.resetArmed');
      resetArmed = setTimeout(() => { resetArmed = null; reset.textContent = resetLabel; }, RESET_ARM_MS);
      return;
    }
    clearTimeout(resetArmed); resetArmed = null; reset.textContent = resetLabel;
    resetAll(hooks, setPlace);
  };

  onMailbox(() => sync()); // the poller's status line
  onView(() => sync()); // the tray or the handle switched the view under an open panel
  panel(root, [opener], { onOpen: () => { if (!REMOTE) { readLogin(); readRemote().then(readFw); packs.read(); readStatus(); } sync(); }, onClosed: () => tune.cancel() }); // readLogin: the tray may have changed it; packs: one dropped by hand
}
