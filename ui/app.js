import { setDeep } from './hallplan.js';
import { WALL, lightLevel, planLayout, hallOf, layoutDepartments, zonesOf } from './layout.js';
import { stripOf, layoutStrip } from './strip.js';
import { columnOf, layoutColumn, columnPlaced } from './column.js';
import { outline } from './outline.js';
import { drawStatic, drawScene, sceneBusy } from './scene.js';
import { propsOf } from './props.js';
import { drawLighting } from './lighting.js';
import { moodOf, makeMood, stepMood, moodLevel } from './mood.js';
import { AMOUNT, flowLights, drawAmbience } from './ambience.js';
import { westBeamOf } from './westwin.js';
import { RES } from './sprites.js';
import { T, onTheme, switchTheme, t, hexA } from './theme.js';
import { guarded, packOf, warnTheme } from './themes.js'; // registers the themes beyond Tier II
import { startBotItems, itemCount, asleepTip } from './botitems.js';
import { Cast, isStale, isQuestion, isPetitioner, lanternOf, LAMP_S, FRESH_MS, WATCH_ID, RING_S, GREET_MS } from './actors.js';
import { initChronicon } from './chronicon.js';
import { start as startMailbox, rerender as rerenderMailbox, mailboxDrawn, mailboxHit } from './mailbox.js';
import { initMailboxPanel, openMailbox } from './mailboxpanel.js';
import { settings, store, place, perf, quiet } from './settings.js';
import { tune, initSettings, renderSettings } from './settingspanel.js';
import { vistaOn } from './vista.js';
import { bakeCorners, cutToHall, syncMargins, backdropChanged } from './vistaview.js';
import { view as viewMode, setView, onView, sceneSize, toScreen, toFloor, hallView, stripKind } from './view.js';
import { buildHall39, floorMask } from './isohall.js';
import { drawScene39, actorAt39, spriteOf, feetOf, zoneFloors39, mailboxArt39 } from './scene39.js';
import { quietState, pad2 } from './quiet.js';
import { sunTimes, sunPhase } from './sun.js';
import { invoke, listen, tauri, REMOTE } from './bridge.js';
import { applyChrome, backdrop } from './chrome.js';
import { glide, gliding, clearGlides } from './glide.js';
import { hhmmLocale } from './format.js';
import { initCard, fillOf, renderCard, answerable, probeActions, pick, closeCard, actionsOn, noActions } from './card.js';
import { vigil, onVigil, secondsLeft, bellDue } from './vigil.js';
import { initViewport, stage, scale, size, pan, lag, viewW, viewH, drag, dragged, coarse, fit, stepPan, settleLag, setViewW, setDragged } from './viewport.js';
import { initOverlay, renderPlaques, syncLabels, syncScribeKeys, syncStatusTags, syncHover, syncEdges, plaques3d, syncLampKeys, litLamps, lampHit, openLamp, syncMailSeal } from './overlay.js';
import { rooms } from './rooms.js';
import { makeHall3D, whenLost } from './hall3d.js';
import { hasHD, loadHD, makeSwitch, drawFailed } from './hd/view.js';
import { makeAsk, makeLoad, makeMeter } from './fpsmeter.js';
import { stepCss } from './cssanim.js';
import { makeLoop, makePace } from './pace.js';
import { initStripWin, switchStrip, stripHit, setThrough, growStrip, toggleStrip, showMenu, applyColumn, colScale, colHeight } from './stripwin.js';

// The saved theme first: everything below draws in its colours and words (Settings changes it, adm.theme).
await switchTheme(store.get('adm.theme', 'tier2')); // its art loads first (sprites.js: only the saved theme's at start)
// The saved view (adm.view): flat or 39°, switched live (caches dropped like a theme change). The strip and the column
// wait for the backend's yes (strip_supported); the hall view draws meanwhile.
const saved = store.get('adm.view', 'flat');
const first = hallView(stripKind(saved) ? store.get('adm.hallView', 'flat') : saved);
setView(REMOTE && (first === 'hd' || first === 'anime') ? '3d' : first); // the HD view is the app's own window's
document.documentElement.classList.toggle('iso', viewMode.mode === '39'); // the 39° view: no frame round the stage (index.html)
// The 3D view (hall3d.js): its own canvas under the header, the stage hidden; made on first use. No WebGL2, or its
// shaders fail, or its graphics context is lost for good: hall3d is false for good and the view falls back to 2.5D (saved
// as adm.view), once, outside the frame.
// Left for FREE_MS, it is freed (free3d) and made again on the next use, its camera kept: that takes a second or more, so
// going back and forth between two views does not free it.
let canvas3d = document.getElementById('scene3d');
const FREE_MS = 60_000;
let hall3d, cam3 = null, leaving = 0, waiting = false; // waiting: lost for good under the HD view (back3d)
// The HD view (hd/hall.js), over the 3D view: the same hall in fine models, on its own canvas. Loaded when it is picked,
// freed when it is left (hd/view.js makeSwitch); the 3D view draws meanwhile, and in a world without HD art. It fails: the
// 3D view, or 2.5D when the graphics context was lost, saved, until the app restarts.
let canvasHD = document.getElementById('scenehd'), hdShown = false;
const hd = makeSwitch({
  load: lost => { // a canvas of its own each time: a freed one's context is gone
    const c = canvasHD.cloneNode(false); canvasHD.replaceWith(c); canvasHD = c; handlers3d(c);
    return loadHD(c, { quality: perf.hdQuality, anime: viewMode.anime, onLost: lost, onWorld: (id, e) => { console.warn('hd world', id, e); if (packOf(id)) warnTheme(id, `HD: ${e?.message ?? e}`); showHD(); } });
  },
  ready: () => showHD(),
  failed: (to, why) => { console.warn('hd view', why); showHD(); if (viewMode.hd) queueMicrotask(() => { store.set('adm.view', to); setView(to); }); },
});
const wantHD = () => hd.want(viewMode.hd && hasHD(T.id) && (viewMode.anime ? 'anime' : 'hd')); // each style is a view of its own
const hdOn = () => viewMode.hd && !!hd.view && hasHD(T.id) && hd.view.readyFor(T.id); // its world's models read: the 3D view draws until then
const cur3 = () => (hdOn() ? hd.view : hall3d), cur3canvas = () => (hdOn() ? canvasHD : canvas3d);
let hdCam = null, noAnime = false; // noAnime: its drawing was refused by the graphics driver once this run: 3D HD instead
const toHD = () => queueMicrotask(() => { store.set('adm.view', 'hd'); setView('hd'); });
function showHD() { // the canvas of the view that draws, the camera carried from one to the other
  const on = hdOn();
  if (on !== hdShown) { hdShown = on; const from = on ? hall3d?.camera?.cam : hdCam, to = (on ? hd.view : hall3d)?.camera; if (from && to) to.follow(from); }
  hdCam = on ? hd.view.camera.cam : null;
  canvasHD.hidden = !on; canvas3d.hidden = on || !viewMode.three;
}
const drag3d = () => !!cur3()?.dragging?.();
const three = () => viewMode.three && !!hall3d;
function make3d() {
  if (hall3d !== undefined) return hall3d;
  try { hall3d = makeHall3D(canvas3d, { onLost: lost3d }) ?? false; } catch (e) { console.warn('hall3d', e); hall3d = false; }
  if (hall3d && cam3) hall3d.camera.follow(cam3);
  return hall3d;
}
function lost3d() {
  if (!hall3d) return;
  const to = whenLost(viewMode.three, hdOn());
  if (to === 'free') { free3d(); return; } // made again on the next use
  if (to === 'wait') { waiting = true; return; }
  console.warn('hall3d', 'its graphics context was lost'); hall3d.dispose(); hall3d = false;
  store.set('adm.view', to); setView(to);
}
// The 3D view draws again after the HD one: lost for good meanwhile, and not come back since, it is made anew -> false: it
// cannot be, 2.5D then
function back3d() {
  if (!waiting) return true;
  waiting = false;
  if (!hall3d.lost()) return true;
  free3d();
  if (make3d()) return true;
  queueMicrotask(() => { store.set('adm.view', '39'); setView('39'); });
  return false;
}
function free3d() { // a canvas of its own next time: a freed one's context is gone
  if (!hall3d) return;
  cam3 = hall3d.camera.cam; hall3d.dispose(); hall3d = undefined; waiting = false;
  const c = canvas3d.cloneNode(false); canvas3d.replaceWith(c); canvas3d = c; handlers3d(c);
}
function show3d() {
  clearTimeout(leaving);
  setDeep(viewMode.three); // before any layout of this view
  if (viewMode.hd && hd.dead) { queueMicrotask(() => { store.set('adm.view', '3d'); setView('3d'); }); return; } // it failed once this run
  if (viewMode.anime && noAnime) { toHD(); return; }
  if (viewMode.three && !make3d()) { queueMicrotask(() => { store.set('adm.view', '39'); setView('39'); }); return; } // after the listeners of this switch
  const on = viewMode.three;
  document.documentElement.classList.toggle('three', on);
  wantHD(); showHD();
  if (on) document.documentElement.style.setProperty('--head3d', `${document.querySelector('header')?.getBoundingClientRect().bottom ?? 44}px`);
  else if (hall3d) leaving = setTimeout(free3d, FREE_MS);
}
show3d();
if (stripKind(saved) && !REMOTE) invoke('strip_supported').then(ok => ok && setView(saved), () => {});
// the page's chrome in the theme's colours, behind the second net as the frames are (themes.js guarded)
const chrome = guarded(applyChrome);
chrome();
onTheme(chrome);

const MODES = ['auto', 'full', 'candles'];
const state = { mode: store.get('adm.mode', 'auto'), muted: store.get('adm.muted', '0') === '1' };
// Quiet hours: chimes for new petitions, questions, long tasks and usage limits stay silent (stale ones still chime).
// A silence from the Orca panel counts too, until its end (the backend's `silence` event, every tick).
let silencedUntil = null;
const quietNow = () => quietState(quiet, new Date(), silencedUntil).on;
const quietEl = document.getElementById('quiet');
function renderQuiet() {
  const { on, title } = quietState(quiet, new Date(), silencedUntil);
  quietEl.hidden = !on;
  quietEl.title = title;
}

const canvas = document.getElementById('scene');
const g = canvas.getContext('2d'); // the strip needs a transparent canvas; the hall's background blit still covers every pixel
const overlay = document.getElementById('overlay');
let hall = hallOf(0); // hallOf(bays, size): the scene's logical height also grows with the layout's bays
// The canvas's logical size: the hall's own in the flat view, the projected hall's in the 39° view (view.js).
const scene = () => sceneSize(hall);
const iso = () => viewMode.mode === '39';
// The desktop strip (view.js): a transparent bar on the taskbar, its pixel size by the Strip size setting (Task 6).
const strip = () => viewMode.strip;
// The desktop column (column.js): its hall for these department floors, on the Settings side.
const column = () => viewMode.column;
const columnHall = (floors = []) => columnOf(size, floors, settings.stripSide);
const layColumn = (plan, o) => layoutColumn(plan, { ...o, side: settings.stripSide });
let settleNext = false; // entering the column: the cast snaps to its places on the next roster (Cast.settle)
// Where a floor point (x, y), up logical px above the floor, is drawn: itself in the flat view (up: straight up the
// screen), projected in the 39° view (view.js). Overlays and hit tests place themselves through it.
// 3D: the camera's projection (hall3d.js) in the overlay's units (logical px x scale = CSS px), off screen behind it.
const at = (x, y, up = 0) => {
  if (viewMode.three && hall3d) { const p = cur3().project(x, y, up); return p ? [p[0] / scale, p[1] / scale] : [-9999, -9999]; }
  return iso() ? toScreen(x, y, up) : [x, y - up];
};
// 3D: a point of the north wall (flat x, y over the wall foot) as drawn, logical px; null while it is not (hall3d.js projectWall)
const wallAt = (x, y) => { const p = viewMode.three && hall3d?.project ? cur3().projectWall(x, y) : null; return p ? [p[0] / scale, p[1] / scale] : null; };
// Where a character's feet are drawn on the floor: its position, a seated 39° scribe's shifted north (scene39.js).
const feet = a => (iso() && !viewMode.three ? feetOf(a, spriteOf(a)) : [a.x, a.y]);
function sizeCanvas() {
  const S = scene();
  canvas.width = S.w * RES;
  canvas.height = S.h * RES;
  g.setTransform(RES, 0, 0, RES, 0, 0);
  g.imageSmoothingEnabled = false;
}
sizeCanvas();

const bg = {};
// the cells' names are painted with the plaques' font: once it has loaded, the backgrounds are drawn again
document.fonts?.load('14px VT323').then(() => { for (const k in bg) delete bg[k]; }, () => {});
function background(day) {
  // the custom rooms' open cells are its lowest layer (scene.js drawStatic, scene39.js zoneFloors39): a new key when they change
  const nameOf = id => { const r = rooms.list.find(q => q.id === id); return id === 'hors' ? t('elsewhere') : r ? r.name || r.pattern : ''; }; // 'hors': the departments in no rule
  const open = layout?.blocks && !strip() ? zonesOf(layout.blocks, hall).filter(Z => Z.open).map(Z => ({ ...Z, name: Z.name ?? nameOf(Z.id) })) : [];
  const cells = open.map(Z => `${Z.id},${Z.x},${Z.y},${Z.w},${Z.h},${Z.color},${+Z.empty},${Z.name}`).join(';');
  const tag = `:${hall.key ?? `${hall.w}x${hall.h}`}:${+settings.roomTint}:${cells}:${+vistaOn()}`, k = `${T.id}:${day ? 'day' : 'night'}${tag}`; // key: the size, bays and west wing (layout.js), the cells, the vista shown (vista.js)
  if (!bg[k]) {
    for (const o in bg) if (!o.endsWith(tag) || !o.startsWith(`${T.id}:`)) delete bg[o]; // only this size and theme's day and night
    const c = document.createElement('canvas'), S = scene();
    c.width = S.w * RES; c.height = S.h * RES;
    const cg = c.getContext('2d');
    if (iso()) { // the 39° hall (isohall.js), transparent outside it: the page's backdrop, or the vista's corners (c.vista), shows in its corners (the
      // frame's lighting is cut to the hall's shape too, see frame())
      const h39 = buildHall39(hall, day);
      cg.drawImage(h39.canvas, 0, 0);
      if (open.length) { // the cells' colour and names on the bare floor only: channels, clutter and props stay over them
        const zc = document.createElement('canvas');
        zc.width = c.width; zc.height = c.height;
        const zg = zc.getContext('2d');
        zg.setTransform(RES, 0, 0, RES, 0, 0); zg.imageSmoothingEnabled = false;
        zoneFloors39(zg, hall, open);
        zg.setTransform(1, 0, 0, 1, 0, 0); zg.globalCompositeOperation = 'destination-in'; zg.drawImage(floorMask(h39), 0, 0);
        cg.drawImage(zc, 0, 0);
      }
      c.anchors = h39.anchors; // where the dynamic layer slides the gate's leaves and the doors
      c.vista = vistaOn() ? bakeCorners(S, hall, h39, day) : null; // the corners (vistaview.js): laid under the cut hall, see frame()
    } else {
      cg.setTransform(RES, 0, 0, RES, 0, 0);
      cg.imageSmoothingEnabled = false;
      drawStatic(cg, day, hall, open);
    }
    bg[k] = c;
  }
  return bg[k];
}
// Night Vigil: the header moon arms and cancels it (state from the backend's 'vigil' event, every second), and so
// does the strip menu's entry (toggleVigil, shared so neither duplicates the invoke/error handling). In the remote
// view, only while the PC allows remote actions (card.js's probe; a 403 hides it until the next probe).
const vigilBtn = document.getElementById('vigil');
const stripVigilBtn = document.getElementById('strip-vigil');
function renderVigil() {
  vigilBtn.setAttribute('aria-pressed', String(!!vigil.armed));
  stripVigilBtn.setAttribute('aria-checked', String(!!vigil.armed));
  if (REMOTE) { probeActions(); vigilBtn.hidden = stripVigilBtn.hidden = !actionsOn(); }
}
function toggleVigil() {
  invoke(vigil.armed ? 'vigil_cancel' : 'vigil_arm').catch(err => {
    if (err === 'remote actions disabled') { noActions(); renderVigil(); } else console.warn('vigil', err);
  });
}
vigilBtn.onclick = toggleVigil;
renderVigil();

initStripWin({ actorAt, actorRects, fromStrip: stripKind(saved), toggleVigil });
// The hall's floor point at its view centre, kept through a stay in the strip (the strip's view says nothing of it).
// Leaving, the window is still strip-sized until place_hall lands: the first hall resize after (refloor) centres
// on it again, the strip-sized fit in between having clamped it.
let hallFloor = null, refloor = false;
const centreFloor = prev => (viewW ? toFloor((viewW / 2 - pan.x) / scale, (viewH / 2 - pan.y) / scale, WALL, prev) : null);
// The view changed (adm.view, Settings): drop the cached background like a theme change, and re-fit (the 39°
// view's canvas is the projected hall's size: the next frame resizes it) on the floor point the old view centred.
onView((mode, prev) => {
  show3d(); // first, also into the strip or the column: leaving 3D there must drop html.three (its fixed stage)
  if (stripKind(mode) || stripKind(prev)) { // another world: the cast starts over (walks in from the gate)
    if (stripKind(mode) && !stripKind(prev)) { hallFloor = centreFloor(prev); refloor = false; }
    document.documentElement.classList.toggle('strip', stripKind(mode));
    applyColumn();
    if (tauri()) switchStrip(stripKind(mode)); // bar <-> column: straight across, the window stays the strip's (never leave then enter)
    settleNext = mode === 'vstrip';
    showMenu(false);
    mouse = null; // the strip's cursor is backend-fed, the hall's a pointer event: neither means anything in the other
    resetCast();
    for (const k in bg) delete bg[k];
    const out = stripKind(prev) && !stripKind(mode);
    if (out) { setViewW(0); refloor = tauri(); } // the strip's stage: no hall centre to keep (hallFloor, else the scene's centre)
    fit(out ? hallFloor : undefined); relayout();
    return;
  }
  const c = centreFloor(prev);
  document.documentElement.classList.toggle('iso', mode === '39');
  for (const k in bg) delete bg[k];
  fit(c); relayout(); // the 39° view keeps the cogitator's front clear (layIso)
  margins();
});

// Auto lighting follows the sun once a location is set: sun times recomputed once a day or when it changes.
let sun = null, sunDay = '';
function sunToday(now) {
  if (Number.isNaN(place.lat) || Number.isNaN(place.lon)) return null;
  if (sunDay !== now.toDateString()) { sunDay = now.toDateString(); sun = sunTimes(now, place.lat, place.lon); }
  return sun;
}
const autoPhase = now => { const s = sunToday(now); return s ? sunPhase(now, s) : undefined; };
const sunLine = s => (s.polar ? `Polar ${s.polar}` : `Sunrise ${hhmmLocale(s.sunrise)} · Sunset ${hhmmLocale(s.sunset)}`);

// The light level (phase granularity is a minute at most): recomputed here, every minute and on a mode change, not per frame.
let level = null;
function renderModes() {
  const now = new Date(), hour = now.getHours(), s = sunToday(now);
  level = lightLevel(state.mode, hour, autoPhase(now));
  const auto = document.querySelector('#prefs select[name="mode"] option[value="auto"]'); // the lighting choice lives in Settings
  auto.textContent = `Auto · ${pad2(hour)}h ${lightLevel('auto', hour, autoPhase(now)).phase}`;
  auto.title = s ? sunLine(s) : '';
  renderQuiet();
  renderSettings();
}
function setMode(m) { state.mode = m; store.set('adm.mode', m); renderModes(); }
function cycleMode() { setMode(MODES[(MODES.indexOf(state.mode) + 1) % MODES.length]); }

let resizing;
addEventListener('resize', () => {
  clearTimeout(resizing);
  resizing = setTimeout(() => {
    if (!refloor || strip()) { fit(); if (column()) growStrip(); return; } // the column: the work area changed, re-place it
    refloor = false; setViewW(0); fit(hallFloor);
  }, 150);
});
initViewport({ canvas, overlay, scene, iso, strip, relayout, setMouse: e => { mouse = e; } }); // scroll, drag-to-pan, double-click, arrow keys (viewport.js)
// A new scene size: lay the hall out again (desks glide, scribes walk, the right rooms move with their actors).
function relayout() {
  hall = column() ? columnHall(layout.floors) : strip() ? stripOf(size.w) : hallOf(layout.bays ?? 0, layout.size ?? size, layout.wing);
  onRoster(pending ?? roster);
}

backdrop();
onTheme(backdrop);
// The vista round the stage (vistaview.js, #vista): synced every display frame (nothing drawn while its key holds),
// and at once on a view, theme or Backdrop change.
const margins = () => (level ? syncMargins({ stage, pan, scale, day: level.beams, hall }) : false);
onTheme(() => margins());

// 30 fps while anything moves; at rest (nobody walking, no effect, glide, gate or pan, no petition) the idle
// rate (settings, 6-30 fps): only the slow ambient loops (flicker, cogitator, Zs) run then. Every animation is
// time-based (steps capped at 0.25 s, above a 6 fps frame), so only smoothness changes.
const FPS = 30;
// The frame counter: always at the top of Settings > Appearance > View and size, to see what a choice costs, and in the
// hall's corner (settings, off at first; never over the strip)
const nowEl = document.querySelector('#prefs .now-load'), nowIn = [nowEl.closest('section'), document.getElementById('prefs')];
let counting = false;
const fpsEl = document.getElementById('fps'), meter = makeMeter(), load = makeLoad(), ask = makeAsk();
// The graphics card's load, asked once a second while a counter shows; not again once the machine has none to tell (fpsmeter.js makeAsk)
const LOAD_MS = 1000, TUNE_MS = 400; // more often while "Find the best settings" measures
let askAt = 0;
function askLoad(now) {
  if (now < askAt) return;
  askAt = Infinity;
  invoke('gpu_load').catch(() => null).then(p => {
    const { told, over } = ask.heard(p);
    if (told) load.add(p); else if (over) load.reset(); // no old figure left standing
    if (told || over) tune.read(p);
    if (!over) askAt = performance.now() + (perf.tuner ? TUNE_MS : LOAD_MS);
  });
}
function count(now, idle) {
  const read = nowIn.every(e => !e.hidden), on = perf.showFps || read || !!perf.tuner;
  if (fpsEl.hidden === perf.showFps) { fpsEl.hidden = !perf.showFps; fpsEl.textContent = ''; }
  if (on !== counting) { counting = on; nowEl.textContent = '…'; meter.reset(); load.reset(); ask.reset(); askAt = 0; }
  if (!on) return;
  askLoad(now);
  const s = meter.tick(now, idle); if (!s) return;
  const said = s + load.text();
  if (perf.showFps) fpsEl.textContent = said;
  if (read) nowEl.textContent = said;
}
function busy(now) {
  if (drag?.on || pan.to || Math.abs(pan.vx) + Math.abs(pan.vy) > 0.02 || lag.x || lag.y || gliding(now) || sceneBusy()) return true;
  for (const a of cast.actors.values()) {
    if (a.path.length || a.wait > 0 || a.fx?.length || a.burn || a.puff > 0 || (a.lamp && a.lamp.t < LAMP_S) || a.s?.status === 'waiting') return true;
  }
  return false;
}
let last = performance.now(), drawn = last, rest = 0, visible = true; // rest: ms the hall may sleep before it looks again (pace.js)
const pace = makePace();
// Paused (setting on; minimised, in the tray or covered: WebView2 visibility or the backend's check): no frame is
// scheduled, CSS animations are frozen (html.paused), the roster is only kept (applied once on resume) and the
// minute/tithe timers skip. The backend fires the toasts; chimes still play. On resume everyone continues from
// where they stood and walks to their current seat (no teleport), the hall reflows in one glide.
const paused = () => perf.pauseHidden && (document.hidden || !visible);
let running = true, pending = null;
function wake() {
  const p = paused();
  document.documentElement.classList.toggle('paused', p);
  if (p) return;
  if (pending) { const r = pending; pending = null; onRoster(r); }
  if (running) return;
  running = true;
  last = drawn = performance.now(); pace.reset();
  renderModes(); refreshTithe?.();
  loop.start();
}
addEventListener('visibilitychange', wake);
const loop = makeLoop({
  raf: f => requestAnimationFrame(f), later: (f, ms) => setTimeout(f, ms), drop: i => clearTimeout(i),
  tick(now) {
    if (paused()) { running = false; document.documentElement.classList.add('paused'); return null; } // wake() restarts the loop
    rest = 0; draw(now);
    return rest;
  },
});
// a hand on the window: seen at the screen's next frame, asleep or not (a pointer only passing over wakes nothing)
for (const e of ['pointerdown', 'pointermove', 'pointerup', 'click', 'wheel', 'keydown', 'resize']) addEventListener(e, ev => { if (e !== 'pointermove' || ev.buttons) loop.nudge(); }, { capture: true, passive: true });
// A frame's drawing: one that throws under a pack's theme leaves that theme out and goes back to Ordo Administratum
// (themes.js guarded).
const draw = guarded(now => {
  const ms = Math.min(100, now - last);
  pace.add(now - last);
  last = now;
  stepPan(ms);
  settleLag(ms);
  margins(); // with the pan: the world moves every display frame (viewport.js setPan), the scene below at its own rate
  // 3D, the camera moving (hall3d.js moving): every display frame, a turn at 12 or 30 fps judders
  // HD: at most the rate chosen for it, the camera moving too
  // "Find the best settings" (hd/tune.js): its look in place of the saved one, at the full rate, or the hall left as it stands
  if (perf.tuner && !(three() && hdOn())) tune.cancel('Stopped: the view changed.');
  const trial = perf.tuner?.trial;
  const active = !!trial || busy(now) || (three() && hdOn() && hd.view.moving()), fps = trial ? trial.fps : !active ? perf.idleFps : three() && hdOn() ? perf.hdFps : FPS, step = three() && !hdOn() && hall3d.moving() ? 0 : 1 / fps;
  const due = pace.due(step);
  rest = active ? 0 : pace.rest(step);
  if (!due) return;
  const dt = Math.min(0.25, (now - drawn) / 1000);
  drawn = now;
  count(now, step && !active); // step 0: the 3D camera turning, every display frame
  tune?.frame(now);
  if (trial?.blank) return;
  stepCss(dt); // the labels' glow and the dozers' z's
  cast.update(dt);
  const k = AMOUNT[settings.liveliness];
  stepMood(mood, dt, moodOf(roster), k); // both views: the 3D one's air moves with the same pace (hall3d.js live)
  if (three()) { // the 3D view: the same layout, its own drawing (hall3d.js); the overlay's labels, tags and tip
    const view = glide(layout, now);
    view.hall = hall; view.level = level; view.plaques3d = plaques3d;
    view.live = { k, flow: mood.flow, t: now / 1000 }; // the room's air (ambience.js, backwall.js, lighting.js beams)
    if (viewMode.hd) { wantHD(); if (hdOn() !== hdShown) showHD(); } // the world changed, or a late load landed
    if (hdOn()) {
      hd.view.quality(trial?.quality ?? perf.hdQuality, trial?.smooth ?? perf.hdSmooth);
      try { hd.view.draw(view, cast.actors, now); } catch (e) {
        const gives = drawFailed(e, viewMode.anime, !!packOf(T.id));
        if (gives === 'hd') { console.warn('anime view', e); noAnime = true; toHD(); }
        else if (gives === 'world') hd.view.refuse(T.id, e);
        else hd.fail('3d', e);
      }
    }
    if (!hdOn()) { if (!back3d()) return; hall3d.draw(view, cast.actors, now); }
    renderPlaques(view.blocks);
    syncLabels();
    syncStatusTags(true);
    syncMailSeal(); // the mailbox's seal: the count waiting on you, over its box
    syncHover();
    const cur = drag3d() ? 'grabbing' : mouse && (actorAt(mouse) || (!REMOTE && mailAt(mouse))) ? 'pointer' : 'grab';
    const shown = cur3canvas(); if (shown.style.cursor !== cur) shown.style.cursor = cur;
    return;
  }
  const S = scene();
  if (canvas.width !== S.w * RES || canvas.height !== S.h * RES) { sizeCanvas(); fit(); } // a bay came or went, a resize, the view
  const back = strip() ? null : background(level.beams);
  if (!back) {
    g.clearRect(0, 0, S.w, S.h);
    if (strip() && settings.stripBackdrop) { g.fillStyle = hexA(T.ink.backdrop, 0.6); g.fillRect(0, 0, S.w, S.h); }
  }
  else { if (iso()) g.clearRect(0, 0, S.w, S.h); g.drawImage(back, 0, 0, S.w, S.h); }
  if (back && !iso() && (lag.x || lag.y)) g.drawImage(back, 0, 0, back.width, WALL * RES, lag.x, lag.y, hall.w, WALL); // the back wall, trailing the pan
  const view = glide(layout, now);
  view.hall = hall;
  view.roster = roster; // the scribe lamps' Session.ci (scene.js, scene39.js)
  view.level = level;
  view.greet = Date.now() - (cast.greetAt ?? 0) < GREET_MS;
  view.magosT = k ? mood.clock : undefined; // the Magos's tempo (scene.js, scene39.js)
  view.mode = viewMode.mode;
  view.anchors = back?.anchors;
  view.lift = cast.lift; // the column's car (scene.js drawColumnProps)
  let lights;
  outline.on = strip(); // outlined sprites in the strip only: the hall and the sprite viewer draw without
  try { lights = iso() ? drawScene39(g, view, cast.actors, fillOf, now) : drawScene(g, view, cast.actors, fillOf, now); } finally { outline.on = false; }
  const w = cast.actors.get(WATCH_ID);
  if (w) { // the Watchman's lantern; in 39° a pool on the floor under it (lighting.js lifts a desk-height light too far)
    const l = lanternOf(w);
    lights.push({ ...l, ...(iso() && { y: w.y, z: 0 }), r: 20, color: T.light.amber, flicker: true });
  }
  if (back) {
    const windows = propsOf(hall).windows; // the room's air (ambience.js)
    const west = iso() ? (back.anchors?.west ?? []).map(westBeamOf) : []; // the 39° view's west wall windows (westwin.js)
    drawLighting(g, lights.concat(flowLights(hall, mood.flow, k)), moodLevel(level, mood, k), now / 1000, S.w, S.h, windows, k, west);
    drawAmbience(g, { lights, t: now / 1000, k });
  }
  if (back && iso()) cutToHall(g, back, S); // keep only the hall's shape, the vista's corners under it (vistaview.js)
  renderPlaques(view.blocks);
  syncLabels();
  syncScribeKeys(); // after the labels: a petitioner's label has its own button
  syncLampKeys();
  syncStatusTags(false);
  syncMailSeal(); // the mailbox's seal: the count waiting on you
  syncHover();
  syncEdges();
});

renderModes();
setInterval(() => paused() || renderModes(), 60_000);

const cast = new Cast();
const deptOrder = [];
const emptyLayout = () => ({ blocks: [], desks: [], seats: new Map(), consoles: [], consoleSeats: new Map(), overflow: 0, plan: [] });
let layout = emptyLayout();
// A switch into or out of the strip: nobody walks between worlds. The plan (desk keys) is geometry-free and stays.
function resetCast() {
  cast.actors.clear(); cast.naps.clear(); cast.lift = null; clearGlides();
  layout = { ...emptyLayout(), plan: layout.plan };
}
// Harness only: ?grace=<s> shortens the empty-desk grace (blocks get 5/3 of it). The app's URL has no query.
const GRACE = (s => (s > 0 ? { desk: s * 1000, dept: s * 5000 / 3, shrink: s * 1000 } : {}))(+new URLSearchParams(location.search).get('grace'));
const consoleOrder = new Map(); // dept -> helper ids by console, null = free; a helper keeps its console while it lives
let roster = [];
const mood = makeMood(); // the hall's pace and light follow the load (mood.js)
initCard({ cast, roster: () => roster });
const colorOf = dept => T.sash[deptOrder.indexOf(dept) % T.sash.length];

const layIso = Object.assign((plan, o) => layoutDepartments(plan, { ...o, clearCog: true }), { hall: true });
// A department's custom room (Settings > Rooms; each session's `room`, rooms.rs): the earliest rule among its sessions'
// rooms; none once any of its sessions is a temp one (the break-out room wins).
function roomOfDept(name) {
  const ss = roster.filter(s => s.dept === name);
  if (ss.some(s => s.temp)) return null;
  const i = Math.min(...ss.map(s => rooms.list.findIndex(r => r.id === s.room)).filter(k => k >= 0));
  return rooms.list[i]?.id ?? null;
}
function onRoster(next) {
  if (paused()) { pending = next; return; } // ponytail: the newest roster wins; wake() applies it
  roster = next;
  for (const s of roster) if (!deptOrder.includes(s.dept)) deptOrder.push(s.dept);
  const napping = cast.napping(roster, (column() ? columnHall() : strip() ? stripOf(size.w) : hallOf(0, size)).refectory); // the column's: by its height alone
  const depts = deptOrder
    .map(name => ({ name, color: colorOf(name), temp: roster.some(s => s.dept === name && s.temp), room: roomOfDept(name), ids: roster.filter(s => s.dept === name && !napping.has(s.id)).map(s => s.id), helpers: consolesOf(name) }))
    .filter(d => d.ids.length || d.helpers.some(Boolean)); // a dozing scribe's adepts keep working at their consoles
  // the column has no rooms yet: a room's departments are ordinary floors there
  const wx0 = hall.wx ?? 0, centre = column() || strip() ? null : centreFloor(viewMode.mode); // the view's floor point, before the wing comes or goes
  layout = planLayout(layout, depts, Date.now(), GRACE, size, column() ? layColumn : strip() ? layoutStrip : iso() ? layIso : layoutDepartments, column() ? [] : rooms.list);
  hall = column() ? columnHall(layout.floors) : strip() ? stripOf(size.w) : hallOf(layout.bays, layout.size, layout.wing); // the west wing's rooms (O10c)
  // the west wing came or went: the scriptorium moved by its width, the view stays on the same floor point of it
  if (centre && (hall.wx ?? 0) !== wx0) fit([centre[0] + (hall.wx ?? 0) - wx0, centre[1]]);
  // ponytail: sessions past the largest hall's capacity are not drawn; toast + counter still cover their petitions.
  // the column: a petitioner from a hidden floor still queues in the Sanctum (the petition is what the column is for)
  cast.sync(roster.filter(s => layout.seats.has(s.id) || napping.has(s.id) || (column() && isPetitioner(s))), layout.seats, colorOf, layout.consoleSeats, layout.blocks, hall, layout.computers);
  // settled once the window is the column (the layout made while it is still the hall's window would place them wrong)
  if (settleNext && column() && (!tauri() || columnPlaced(size.h, colHeight(), colScale()))) { settleNext = false; cast.settle(); }
  const n = roster.filter(s => s.status === 'waiting').length, ni = itemCount(roster);
  const nq = roster.filter(s => isQuestion(s) && !s.botItems).length; // a bot that files an item ends its turn asking the same: once
  const count = document.getElementById('count');
  const asked = [nq && t('questions', { n: nq }), ni && t('botItems', { n: ni })].filter(Boolean);
  count.textContent = [...(n || !asked.length ? [t('petitions', { n })] : []), ...asked].join(' · ');
  if (count.title !== asleepTip()) count.title = asleepTip(); // the items of bots with no live chat: no scribe shows them
  count.classList.toggle('on', n > 0);
  count.classList.toggle('ask', !n && asked.length > 0);
  count.classList.toggle('alarm', roster.some(isStale));
  renderCard();
  if (roster.some(answerable)) probeActions();
}

function consolesOf(dept) {
  const live = roster.filter(s => s.dept === dept).flatMap(s => (s.helpers ?? []).map(h => `${s.id}|${h.id}`));
  const order = (consoleOrder.get(dept) ?? []).map(id => (live.includes(id) ? id : null));
  for (const id of live) if (!order.includes(id)) { const free = order.indexOf(null); if (free < 0) order.push(id); else order[free] = id; }
  while (order.length && order.at(-1) === null) order.pop();
  consoleOrder.set(dept, order);
  return order;
}

initOverlay({ cast, canvas, overlay, at, wallAt, feet, strip, hall: () => hall, layout: () => layout, roster: () => roster, mouse: () => mouse, actorAt, lampAt, mailAt, paused, hhmm: hhmmLocale }); // plaques, labels, tags, edges, tip (overlay.js)

listen('strip-cursor', ({ payload: p }) => {
  if (!strip()) return;
  if (!p) { mouse = null; setThrough(true); return; }
  mouse = { clientX: p.x, clientY: p.y, pointerType: 'mouse' }; // the hover tip works while clicks pass through
  setThrough(!stripHit(p.x, p.y));
});

let mouse = null; // the last pointer position (pointermove, strip-cursor): overlay.js's syncHover re-tests it every frame

// Canvas hit test on the sprite's logical rect (feet at a.x, a.y), padded by 1; the frontmost (largest y) wins. The 39°
// view tests the drawn frame's pixels at its projected place (scene39.js).
function actorAt(e) {
  const r = canvas.getBoundingClientRect(), px = (e.clientX - r.left) / scale, py = (e.clientY - r.top) / scale;
  if (viewMode.three && hall3d) { const q = cur3canvas().getBoundingClientRect(); return cur3().actorAt(e.clientX - q.left, e.clientY - q.top); }
  if (iso()) return actorAt39(px, py, cast.actors.values(), coarse.matches ? 4 : 1);
  let best = null;
  for (const a of cast.actors.values()) {
    const pad = coarse.matches ? 5 : 1, hw = (a.h ? 6 : 8) + pad, ht = (a.h ? 14 : 17) + pad;
    if (!a.leaving && Math.abs(px - a.x) <= hw && py >= a.y - ht && py <= a.y + 1 && (!best || a.y >= best.y)) best = a;
  }
  return best;
}
// The lit CI lamp under a pointer (overlay.js lampHit over the lamps' spots and states), through `at` so the 39° view's
// projected feet count too; its rect is its own size (a scribe's 5 x 10 px, a main lamp's 7 x 14), so a touch pointer
// gets a wider margin.
const lampPad = () => (coarse.matches ? 5 : 2);
function lampAt(e) {
  if (viewMode.three) return null; // 3D: no lamps yet
  const r = canvas.getBoundingClientRect();
  return lampHit(litLamps(), (e.clientX - r.left) / scale, (e.clientY - r.top) / scale, at, lampPad());
}
// The cast's rects in window CSS px, as actorAt tests them (the flat projection: the strip and the column).
function actorRects() {
  const r = canvas.getBoundingClientRect(), out = [];
  for (const a of cast.actors.values()) {
    if (a.leaving) continue;
    const hw = (a.h ? 6 : 8) + 1, ht = (a.h ? 14 : 17) + 1;
    out.push([r.left + (a.x - hw) * scale, r.top + (a.y - ht) * scale, r.left + (a.x + hw) * scale, r.top + (a.y + 1) * scale]);
  }
  if (!REMOTE) for (const { s, size: [w, h] } of litLamps()) { // the lit lamps take clicks too (lampAt's rect): the strip's window passes the rest through
    const [fx, fy] = at(s.x, s.y), p = lampPad();
    out.push([r.left + (fx - w / 2 - p) * scale, r.top + (fy - h - p) * scale, r.left + (fx + w / 2 + p) * scale, r.top + (fy + p) * scale]);
  }
  return out;
}
// The mailbox's or its shelf's panel tab under a pointer (mailbox.js mailboxHit: the board, the archive), through `at`
// as the lamps; nothing while the feature is off.
function mailAt(e) {
  if (viewMode.three) { const q = cur3canvas().getBoundingClientRect(); return hall3d ? cur3().mailAt(e.clientX - q.left, e.clientY - q.top) : null; } // 3D: on its box (hall3d.js mailAt)
  const r = canvas.getBoundingClientRect();
  return mailboxHit(mailboxDrawn(hall), (e.clientX - r.left) / scale, (e.clientY - r.top) / scale, at, lampPad(), iso(), mailboxArt39);
}
canvas.onclick = e => {
  if (dragged) { setDragged(false); return; } // the end of a pan, not a click
  const a = actorAt(e), l = !a && !REMOTE && lampAt(e), m = !a && !l && !REMOTE && mailAt(e);
  if (a) pick(a.id); else if (l) openLamp(l.who); else if (m) { closeCard(); openMailbox(m); } else closeCard();
};
// Any click outside the card (header, backdrop) closes it; canvas and petition labels handle their own. The event's
// path, not its target's ancestors: a kin link or "+N more" is removed by its own click (the card re-renders).
// The 3D view's canvas: a click (not the end of a turn or a pan) picks an actor on its drawn column (hall3d.js).
function click3d(e) {
  if (!hall3d || cur3().dragged()) return;
  const r = cur3canvas().getBoundingClientRect(), a = cur3().actorAt(e.clientX - r.left, e.clientY - r.top), m = !a && !REMOTE && mailAt(e);
  if (a) pick(a.id); else if (m) { closeCard(); openMailbox(m); } else closeCard(); // the mailbox opens its panel, as in 2.5D
}
addEventListener('click', e => { const path = e.composedPath(); if (!path.includes(canvas) && !path.includes(canvas3d) && !path.includes(canvasHD) && !path.some(n => n.matches?.('#card, .lbl, .edge'))) closeCard(); });
canvas.onpointerleave = () => { mouse = null; };
function handlers3d(c) { c.onclick = click3d; c.addEventListener('pointermove', e => { mouse = e; }); c.addEventListener('pointerleave', () => { mouse = null; }); }
handlers3d(canvas3d);
addEventListener('keydown', e => { if (e.key === 'Escape') closeCard(); });

let audio = null;
function chime(notes = [660, 990]) {
  if (state.muted) return;
  try {
    audio ??= new AudioContext();
    const t0 = audio.currentTime;
    notes.forEach((f, i) => {
      const o = audio.createOscillator(), v = audio.createGain(), at = t0 + i * 0.18;
      o.type = 'sine'; o.frequency.value = f;
      v.gain.setValueAtTime(0, at);
      v.gain.linearRampToValueAtTime(0.18, at + 0.02);
      v.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
      o.connect(v).connect(audio.destination);
      o.start(at); o.stop(at + 0.55);
    });
  } catch { /* no audio device: the toast still fires */ }
}

// A browser only lets audio start from a gesture: the first tap or click unlocks the chime.
if (REMOTE) {
  const unlock = () => {
    audio ??= new AudioContext();
    audio.resume().then(() => { if (audio.state === 'running') for (const t of ['touchend', 'click', 'keydown']) removeEventListener(t, unlock, true); }, () => {});
  };
  for (const t of ['touchend', 'click', 'keydown']) addEventListener(t, unlock, true);
}

const muteBtn = document.getElementById('mute');
function renderMute() { muteBtn.classList.toggle('muted', state.muted); muteBtn.setAttribute('aria-label', state.muted ? 'Unmute chime' : 'Mute chime'); renderSettings(); if (!REMOTE) invoke('set_chime_menu', { on: !state.muted }).catch(() => {}); }
function toggleMute() { state.muted = !state.muted; store.set('adm.muted', state.muted ? '1' : '0'); renderMute(); }
muteBtn.onclick = toggleMute;
renderMute();

let refreshTithe = null;
initSettings({ mode: () => state.mode, setMode, muted: () => state.muted, setMuted: m => { if (m !== state.muted) toggleMute(); }, placed: () => { sunDay = ''; renderModes(); }, rescaled: () => { fit(); growStrip(); }, quieted: renderQuiet,
  sided: () => { if (!column()) return; resetCast(); settleNext = true; applyColumn(); fit(); relayout(); growStrip(); }, // the column's side: mirrored at once
  roster: () => roster, roomsChanged: () => relayout(),
  backdropChanged: () => backdropChanged(bg, () => { pace.hurry(); if (running && !paused()) draw(performance.now()); }), // Vista / Plates / Off: seen at once
  // Settings > Rooms > Hall plan: another hall, so nobody walks across (as a switch into the strip); the wording follows
  planChanged: () => { resetCast(); for (const k in bg) delete bg[k]; chrome(); fit(); relayout(); } }); // Settings > Rooms: its live line, a rule saved
fit();
loop.start();
window.ADM_BOOTED = true;
if (tauri() || REMOTE) {
  startBotItems(); // before the roster: its items are in when it is drawn
  listen('roster', e => onRoster(e.payload));
  listen('silence', e => { const until = Number.isFinite(e.payload) ? e.payload : null; if (until !== silencedUntil) { silencedUntil = until; renderQuiet(); } });
  // Night Vigil, every second (not per frame: it rings and ticks while paused too): the bell at each 30 s mark of the
  // countdown (the Watchman raises his for RING_S), and the card's "Shutdown in N s".
  let bellS = null;
  listen('vigil', e => {
    onVigil(e.payload); renderVigil();
    const s = secondsLeft(Date.now()), w = cast.actors.get(WATCH_ID);
    if (bellDue(bellS, s)) { chime([660, 660, 660]); if (w) w.ring = RING_S; }
    bellS = s;
    renderCard();
  });
  listen('petition', () => quietNow() || chime());
  listen('question', () => quietNow() || chime([880, 1175]));
  listen('petition-stale', () => chime([990, 660, 990, 660]));
  listen('limit', () => quietNow() || chime([520, 390]));
  // Paused: no reaction is queued (it would replay stale on resume); a fresh long task still chimes.
  listen('chronicle', e => { if ((paused() ? Date.now() - e.payload.ts < FRESH_MS : cast.chronicle(e.payload)) && e.payload.kind === 'task-done' && !quietNow()) chime([1320, 1760]); });
  listen('ui-command', e => ({ mute: toggleMute, light: cycleMode, strip: () => { if (!REMOTE) toggleStrip(); } })[e.payload]?.());
  listen('visible', e => { visible = e.payload; wake(); }); // the app's window only
  refreshTithe = initChronicon(colorOf);
  initMailboxPanel(); // the panel the counter opens (host only)
  startMailbox(); // the header counter (host only: start does nothing under REMOTE)
  onTheme(rerenderMailbox); // a world rewords the counter
}
const hideBtn = document.getElementById('hide');
const maxBtn = document.getElementById('maximize'), quitBtn = document.getElementById('quit');
if (tauri()) {
  hideBtn.onclick = () => { visible = false; wake(); tauri().window.getCurrentWindow().hide(); };
  maxBtn.onclick = () => tauri().window.getCurrentWindow().toggleMaximize();
  quitBtn.onclick = () => invoke('quit');
} else for (const b of [hideBtn, maxBtn, quitBtn]) b.remove();
