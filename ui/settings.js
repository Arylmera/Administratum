// The settings' values and their store, no panel (settingspanel.js): what the hall reads live, and what is saved.
// UI values (every adm.* key) live in the backend's settings.json (survives a reinstall that wipes
// the WebView), mirrored in memory and in localStorage as a cache; without a backend, localStorage
// alone. In the remote view (bridge.js) the PC's settings are read once and never written back: the view's own
// scale, lighting and chime stay in this browser.
import { invoke, tauri, REMOTE } from './bridge.js';
import { t } from './theme.js';
import { hdFpsOf, hdQualityOf, hdSmoothOf } from './hd/view.js';
import { rooms, roomsOf } from './rooms.js';
import { PLANS, setHallPlan, setHallMailbox } from './hallplan.js';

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
const LOCAL = ['adm.mode', 'adm.muted', 'adm.scale', 'adm.theme', 'adm.view', 'adm.cam3d']; // the remote view's own choices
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
export const NUM = { staleMin: [5, 1, 120], napMin: [2, 1, 120], cogHoldS: [10, 0, 120], ctxHaiku: [200, 8, 10_000], ctxOther: [1000, 8, 10_000], ctxGemini: [512, 8, 10_000] };
export const STRIP_SIZES = ['S', 'M', 'L']; // the strip's pixel size (stripwin.js stripScale)
export const SIDES = ['left', 'right']; // the desktop column's screen edge (stripwin.js); right by default: desktop icons sit on the left
export const DEFAULTS = { onTop: true, taskbar: false, stripSize: 'M', stripSide: 'right', stripBackdrop: false, stripReserve: false, backdrop: 'vista', roomTint: true, roomWalls: false, cardOnClick: true, hallPlan: 'open', liveliness: 'full', ...Object.fromEntries(Object.entries(NUM).map(([k, [d]]) => [k, d])) };
export const LIVELINESS = ['off', 'subtle', 'full']; // liveliness.js
export const BACKDROPS = ['vista', 'plates', 'off']; // round the hall (vista.js): the theme's vista, the riveted plates, the desktop (39° only)
// A saved backdrop wins; else the old isoBackdrop checkbox (before the vista): unticked was Off, ticked the default.
export const backdropOf = saved => (BACKDROPS.includes(saved.backdrop) ? saved.backdrop : saved.isoBackdrop === false ? 'off' : 'vista');
export const clamp = (k, v) => { const [d, lo, hi] = NUM[k]; v = Math.round(+v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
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
export const save = () => store.set('adm.settings', JSON.stringify(settings));
setHallPlan(settings.hallPlan); // in force from the start (layout.js, actors.js, theme.js read it)
// Backdrop Off: no plates round the hall, the transparent window shows the desktop (html.bare; hall.css html.iso.bare
// limits it to 39°, elsewhere Off acts as Plates).
export const applyBackdrop = () => globalThis.document?.documentElement?.classList.toggle('bare', settings.backdrop === 'off');
applyBackdrop();

// Re-applies the saved always-on-top choice to the current window; stripwin.js calls this leaving the
// strip, whose watcher re-asserts topmost every tick regardless of this setting.
export const applyTop = () => tauri()?.window?.getCurrentWindow()?.setAlwaysOnTop(settings.onTop).catch(err => console.warn('setAlwaysOnTop', err));
// The saved taskbar choice: a button on the taskbar, and the window in Alt+Tab and Win+Tab (tauri.conf.json starts it
// off both, skipTaskbar; ignored on macOS, where the app has no Dock icon).
export const applyTaskbar = () => tauri()?.window?.getCurrentWindow()?.setSkipTaskbar(!settings.taskbar).catch(err => console.warn('setSkipTaskbar', err));

// Where Auto lighting takes its sun (adm.lat / adm.lon, degrees, 4 decimals); NaN = unset: fixed hours.
export const RANGE = { lat: 90, lon: 180 };
export const coord = (k, v) => (v === '' || v == null || !Number.isFinite(+v) ? NaN : Math.round(1e4 * Math.min(RANGE[k], Math.max(-RANGE[k], +v))) / 1e4);
export const place = { lat: coord('lat', store.get('adm.lat', '')), lon: coord('lon', store.get('adm.lon', '')) };

// Performance (adm.idleFps, adm.pauseHidden): read live by app.js's frame loop.
const IDLE_FPS = [6, 8, 12, 30];
const fpsOf = v => (IDLE_FPS.includes(+v) ? +v : 12);
// The HD view's own: its frame rate (adm.hdFps), its quality (adm.hdQuality) and its edges (adm.hdSmooth).
export const perf = { idleFps: fpsOf(store.get('adm.idleFps', 12)), pauseHidden: store.get('adm.pauseHidden', '1') !== '0', hdFps: hdFpsOf(store.get('adm.hdFps', 30)), hdQuality: hdQualityOf(store.get('adm.hdQuality', 'medium')), hdSmooth: hdSmoothOf(store.get('adm.hdSmooth', 'full')), showFps: store.get('adm.showFps', '0') === '1', tuner: null };
export const setShowFps = on => { perf.showFps = on; store.set('adm.showFps', on ? '1' : '0'); }; // the frame counter (fpsmeter.js)
export const setHD = (fps, quality, smooth) => { perf.hdFps = hdFpsOf(fps); perf.hdQuality = hdQualityOf(quality); store.set('adm.hdFps', String(perf.hdFps)); store.set('adm.hdQuality', perf.hdQuality); perf.hdSmooth = hdSmoothOf(smooth); store.set('adm.hdSmooth', perf.hdSmooth); };
export const setPerf = (idleFps, pauseHidden) => {
  Object.assign(perf, { idleFps: fpsOf(idleFps), pauseHidden });
  store.set('adm.idleFps', String(perf.idleFps)); store.set('adm.pauseHidden', pauseHidden ? '1' : '0');
};

// Question petitions (adm.questions, adm.questionToast): a turn ending on a question queues like a petition;
// read live by actors.js and app.js, pushed to the backend (set_question_prefs) for its toast and chime.
export const questions = { on: store.get('adm.questions', '1') !== '0', toast: store.get('adm.questionToast', '1') !== '0' };
export const setQuestions = (on, toast) => {
  Object.assign(questions, { on, toast });
  store.set('adm.questions', on ? '1' : '0'); store.set('adm.questionToast', toast ? '1' : '0');
};

// Quiet hours (adm.quiet, adm.quietFrom, adm.quietTo; minutes after midnight): read live by app.js (chimes, the header
// moon), pushed to the backend (set_quiet) for its toasts.
export const minutes = (v, d) => (v !== '' && Number.isInteger(+v) && +v >= 0 && +v < 1440 ? +v : d);
export const quiet = { on: store.get('adm.quiet', '0') === '1', from: minutes(store.get('adm.quietFrom', '1320'), 1320), to: minutes(store.get('adm.quietTo', '480'), 480) };
export const setQuiet = (on, from, to) => {
  Object.assign(quiet, { on, from, to });
  store.set('adm.quiet', on ? '1' : '0'); store.set('adm.quietFrom', String(from)); store.set('adm.quietTo', String(to));
};
// Night Vigil deadline (adm.vigilDeadline, minutes after midnight, '' = none): the backend reads it when the vigil is armed.

// Monitoring (monitor.rs reads these adm.* strings from settings.json at start and after each save): checkboxes are
// '1' / '0', the numbers are clamped like monitor.rs does, the rest is kept as typed (empty token alert: off).
export const MONITOR = { tokenAlert: '', stuck: '1', stuckToast: '1', stuckMin: '15', stuckRepeat: '5', reportOn: '0', reportDir: '', ci: '0' };
// The numbers as monitor.rs config_from uses them: [default, min, max]. The token alert is a plain integer string (0 or empty: off).
const MON_NUM = { stuckMin: [15, 5, 120], stuckRepeat: [5, 3, 20] };
export const monitorNorm = (k, v) => {
  if (k === 'tokenAlert') { const n = Math.floor(Math.min(+v, Number.MAX_SAFE_INTEGER)); return n > 0 ? String(n) : ''; }
  if (!(k in MON_NUM)) return v;
  const [d, lo, hi] = MON_NUM[k], n = Math.round(+v);
  return String(Number.isFinite(n) && v !== '' ? Math.min(hi, Math.max(lo, n)) : d);
};
export const monitorGet = k => store.get(`adm.${k}`, MONITOR[k]);

// Mailbox (mailbox.rs config_from reads these adm.* strings): '1' / '0' for the switches, the repo as owner/name and the
// label as to:<name>, both checked here exactly as the backend does (packs::repo_ok: owner 1-39 letters, digits and '-', not
// starting with '-', and not `local`; name 1-100 of letters, digits, '.', '_' and '-', not '.' or '..'; mailbox.rs label_ok),
// so a value it would drop is not saved. The default: off, toast on.
export const MAILBOX = { mailbox: '0', mailboxRepo: '', mailboxMe: '', mailboxToast: '1' };
// The hall keeps the mailbox's corner (hallplan.js hallMailbox) while the feature is on with a repo set, on the host only
// (the remote view draws nothing of it). Applied at start, and on a change of either key or a reset: the hall rebuilt.
export const mailboxHall = () => !REMOTE && store.get('adm.mailbox', MAILBOX.mailbox) === '1' && store.get('adm.mailboxRepo', MAILBOX.mailboxRepo) !== '';
setHallMailbox(mailboxHall());
export const MAILBOX_OK = { mailboxRepo: /^(?!-)(?!local\/)[A-Za-z0-9-]{1,39}\/(?!\.\.?$)[A-Za-z0-9._-]{1,100}$/i, mailboxMe: /^to:[A-Za-z0-9_-]{1,39}$/ };
export const MAILBOX_BAD = { mailboxRepo: 'The repo is owner/name (the owner cannot start with - or be local).', mailboxMe: 'The label is to: and a name (letters, digits, _ and -).' };

// Custom rooms (adm.rooms, one JSON string; rooms.rs reads it at start and after each save): in force from the start.
// Reset to defaults leaves them alone.
rooms.list = roomsOf(store.get('adm.rooms', '[]'));

// Scale (adm.scale): CSS px per logical px (1-3, the slider), or 'auto' (app.js); read live by viewport.js's fit().
const okScale = v => (v === 'auto' || (+v >= 1 && +v <= 3) ? v : 'auto');
export const view = { scale: okScale(store.get('adm.scale')) };
export const setScale = v => { view.scale = okScale(String(v)); store.set('adm.scale', view.scale); };
