// The DOM over the canvas, synced each frame: plaques, petition labels, tags, edge arrows, the hover tip.
import { SCENE, WALL_DY, zonesOf, wingZones, mainSpots, scribeSpots } from './layout.js';
import { FLOOR, GAP } from './strip.js';
import { T, t } from './theme.js';
import { isStale, isQuestion, isPetitioner, onItems, asleep } from './actors.js';
import { botName } from './botitems.js';
import { invoke, listen, REMOTE } from './bridge.js';
import { sel, filesOf, stuckLine, sameFileLine, canAnswer, answer, pick, isArmed, ciLine } from './card.js';
import { lampOf, LAMP_SIZE, MAIN_SIZE, scribeLampsAt } from './cilamp.js';
import { riskOfPetition } from './petition.js';
import { ago, statusOf } from './format.js';
import { vigil, secondsLeft } from './vigil.js';
import { stripHit, setThrough } from './stripwin.js';
import { view } from './view.js';
import { settings } from './settings.js';
import { TAN39 } from './iso.js';
import { JAMB_UP } from './isohall.js';
import { scale, pan, viewW, viewH, pannable, centreOn, drag, coarse, stage } from './viewport.js';
import { honoursAt } from './props.js';
import { PROP_AT, MAILBOX39_AT } from './sprites.js';
import { openWeek, fmtDur } from './chronicon.js';
import { roomName } from './rooms.js';
import { mailboxDrawn } from './mailbox.js';
import { FIG } from './vox3d.js';
import { mailboxArt39 } from './scene39.js';

// app.js's: hall, layout, roster and mouse are getters (app.js reassigns them) (initOverlay)
let cast, canvas, overlay, at, wallAt, feet, strip, hall, layout, roster, mouse, actorAt, lampAt, mailAt, paused, hhmm;
let edges, tip; // the edge arrows and #tip (initOverlay)

// A department's most recently active session: its cwd is what the plaque opens, its branch what the plaque shows.
const deptHead = name => roster().filter(s => s.dept === name).reduce((p, q) => (!p || q.sinceMs > p.sinceMs ? q : p), null);
const shownBranch = b => (b && b !== 'main' && b !== 'master' ? b : '');
function openDept(name) {
  const s = deptHead(name), el = plaques.get(`b:${name}`);
  if (!s || REMOTE) return;
  invoke('open_folder', { path: s.cwd }).catch(err => {
    if (!el) return;
    el.title = String(err); el.classList.add('err');
    setTimeout(() => { el.title = 'Open the folder'; el.classList.remove('err'); }, 5000);
  });
}

// Plaques follow the gliding blocks every frame; elements are kept by key and only touched when they change.
const plaques = new Map();
const FLOOR39 = `matrix(1, ${1 / 3}, ${-TAN39}, ${TAN39 / 2}, 0, 0)`; // one floor px along x and y, as toScreen maps them in 39°
// A sign on the scriptorium's west wall (its hall face), in 39°: one floor px north along the wall, one px down; centred
// on its anchor, its foot on it (a west wing room's sign over its door)
const WALL39 = `matrix(${TAN39}, ${-TAN39 / 2}, 0, 1, 0, 0) translate(-50%, -100%)`;
const SIGN_W = 60; // a room's door sign, floor px along the wall (the doorway's 20 and 20 either side)
const STRIP_PAD = 3; // logical px between a department's plaque and its lecterns, in the strip
export const ROOM_UP = 4; // a custom room's plaque: its top this far above the fence's top rail (zonesOf Z.y), over the rail
// Subscription usage as claude-deck last wrote it (main.rs usage): session and weekly percent and the time to their
// reset. Hidden when claude-deck is absent or its file is over 30 min old (it would show a stale percent).
let usage = null;
const pollUsage = () => invoke('usage').then(u => { usage = u; }, () => {});
const until = iso => { const m = Math.max(0, Math.round((Date.parse(iso) - Date.now()) / 60_000)); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
const usageText = () => (usage?.session && usage?.weekly && Date.now() - Date.parse(usage.fetchedAt) < 30 * 60_000
  ? `session ${usage.session.percent}% · ${until(usage.session.resetsAt)} | week ${usage.weekly.percent}% · ${until(usage.weekly.resetsAt)}` : '');
// The width a department's plaque may take in the rooms plan (b.zone: its room's cell, layout.js packMirror): to the next
// block on its row, else to the cell's edge.
export function plaqueRoom(b, blocks) {
  const next = blocks.filter(o => o !== b && o.zone === b.zone && o.y === b.y && o.x > b.x).map(o => o.x - 4);
  return Math.max(b.w - 4, Math.min(b.zone.x + b.zone.w - 2, ...next) - (b.x + 2));
}
// 3D: a department's plaque lies on the floor inside its block, along its bottom (under its scribes, as the flat view's),
// painted by hall3d.js (plaques3d) on its layer a pixel over the floor, so the desks, the cast and the walls hide it.
// An open cell's name is painted on its floor, in its bottom right corner (plaques3d, room: true). The break-out room's
// plaque lies on the floor as HTML. floor3d: a floor plaque's key -> [x, y], laid on it by the
// camera's projection of the floor's x and y axes there (an affine CSS matrix, as FLOOR39 is the 39° view's)
const floor3d = new Map();
// 3D: the departments' floor plaques for hall3d.js to paint, their HTML hidden: [{ at, text, branch, color, maxWidth }]
export const plaques3d = [];
// 3D: one plaque px along the wall's x and down it, as the camera draws them there (an affine CSS matrix; at3 projects a
// wall point, hall3d.js projectWall)
const wallMatrix = (at3, x, y) => { const p = at3(x, y), a = at3(x + 1, y), b = at3(x, y + 1); return p && a && b ? `matrix(${a[0] - p[0]}, ${a[1] - p[1]}, ${b[0] - p[0]}, ${b[1] - p[1]}, 0, 0)` : ''; };
const floorMatrix = ([x, y]) => { const p = at(x, y), a = at(x + 1, y), b = at(x, y + 1); return `matrix(${a[0] - p[0]}, ${a[1] - p[1]}, ${b[0] - p[0]}, ${b[1] - p[1]}, 0, 0)`; };
export function renderPlaques(blocks) {
  // In the strip the plaque hangs above its lecterns (they stand FLOOR - 30 high), its bottom STRIP_PAD over them.
  // In the column (H.column) it lies on its floor's slab, under the floor line (the block's mat ends 1 px over it).
  const col = hall().column, place = b => (col ? [b.x + 2, b.y + b.h + 1] : strip() ? [b.x + 2, FLOOR - 30 - STRIP_PAD] : (view.three ? (floor3d.set(`b:${b.name}`, [b.x + 2, b.y + b.h - 2, b.w - 4]), at(b.x + 2, b.y + b.h - 11)) : at(b.x + 2, b.y + b.h - 7)));
  // the rooms plan: a plaque may run past its block, to the next block on its row or its room's edge (a one-desk block is
  // 50 px wide, most names are longer)
  const depts = blocks.filter(b => !b.empty && !b.cell); // an empty room's placeholder, a strip room's cell: the room's plaque only
  // a department's plaque: its name and its branch; in a room of its own name (the room's plaque names the folder
  // already) its branch or worktree alone, whatever it is (main too), its name kept when it has none
  const labelOf = b => {
    const head = deptHead(b.name)?.branch;
    return b.room && head && roomName(b.room).toLowerCase() === b.name.toLowerCase() ? [head, ''] : [b.name, shownBranch(head)];
  };
  const want = new Map(depts.map(b => { const [text, branch] = labelOf(b); return [`b:${b.name}`, ['plaque', text, ...place(b), b.color, (b.zone ? plaqueRoom(b, blocks) : b.w - 4) + (strip() && !col ? GAP - 4 : 0), branch, undefined, strip() && !col]]; })); // the strip's plaque may run over the gap after it
  if (layout().overflow) want.set('overflow', ['plaque', t('overflow', { n: layout().overflow }), ...(col ? [hall().side === 'right' ? hall().w - 96 : 4, hall().cog.y + 1] : hall().sanct ? at(hall().sanct.x0 + 4, hall().y1 - 10) : at(120 + hall().dx, hall().y1 - 10)), T.ink.overflowPlaque]); // the column's: on the cogitator floor's slab
  // The break-out room's name under its fence (it packs last; not in the strip: no room for it). A west wing room's
  // (hallOf().rooms) on its top wall in its rule's colour (39°: on its floor by that wall, the wall being low there):
  // its only department's own plaque (name, branch, opens the folder), else the room's name, dim while empty. In the
  // strip a room's name hangs over its leading cell (strip.js layoutStrip), as a department's.
  const rooms3d = [];
  for (const Z of strip() ? [] : zonesOf(blocks, hall())) {
    if (Z.kind === 'temp') { floor3d.set('breakout', [Z.x + 2, Z.y + Z.h + 1]); want.set('breakout', ['plaque breakout', t('breakout'), ...at(Z.x + 2, Z.y + Z.h + 1), undefined, Z.w - 4]); }
    else if (Z.open && view.three) { if (roomName(Z.id)) rooms3d.push({ room: true, at: [Z.x, Z.y, Z.w, Z.h, Z.side === 'R'], text: roomName(Z.id), color: Z.color, dim: Z.empty }); } // 3D: on its floor, in its bottom inner corner (hall3d.js roomNameAt)
    else if (!Z.open) want.set(`r:${Z.id}`, [`plaque room${Z.empty ? ' dim' : ''}`, roomName(Z.id), ...at(Z.x + 4, Z.y - ROOM_UP), Z.color, Z.w - 8]); // an open cell's name is on its floor (scene.js zoneName)
  }
  for (const R of strip() ? [] : wingZones(hall(), blocks)) {
    // 39°: a sign over the room's door on the wall's hall face (centred on the doorway, its foot on the jambs)
    const sign = view.mode === '39' && !view.three, top = sign ? at(hall().wx, R.doorOut.y - 8, JAMB_UP) : at(R.x + 4, R.plaqueY), inside = depts.filter(b => b.room === R.id);
    const fit = (branch = '') => (sign ? [undefined, branch, SIGN_W, false, true] : [R.w - 8, branch]); // maxWidth, branch, width, up, wall
    if (inside.length === 1) want.set(`b:${inside[0].name}`, ['plaque', inside[0].name, ...top, R.color, ...fit(shownBranch(deptHead(inside[0].name)?.branch))]);
    else want.set(`r:${R.id}`, [`plaque room${R.empty ? ' dim' : ''}`, roomName(R.id), ...top, R.color, ...fit()]);
  }
  if (strip() && !col) for (const b of blocks.filter(b => b.cell)) want.set(`r:${b.room}`, [`plaque room${b.empty ? ' dim' : ''}`, roomName(b.room), ...place(b), b.roomColor, b.w - 4 + GAP - 4, '', undefined, true]);
  const u = strip() && usageText(); // the subscription's usage on a banner over the Magos
  // centred over the Magos, or flush with the strip's right end when that would run off it (its width: last frame's)
  const uw = (plaques.get('usage')?.offsetWidth ?? 0) / scale;
  if (u) want.set('usage', ['plaque usage', u, Math.max(col ? 2 : -Infinity, Math.min(hall().magos.x - uw / 2, hall().w - 2 - uw)), hall().magos.y - 30 - STRIP_PAD, undefined, undefined, '', undefined, true]); // over the Magos' floor (the strip's: FLOOR)
  syncHonours();
  if (!roster().length) { // the empty hall's notice, centred on the scriptorium (its projected width in the 39° view)
    const y = 120 + WALL_DY + (hall().h - SCENE.h) / 2, wx = hall().wx ?? 0, [x0] = at(wx, y), [x1] = at(hall().sw, y), [mx, my] = at((wx + hall().sw) / 2, y);
    want.set('empty', ['empty', t('empty'), mx - (x1 - x0) / 2, my, undefined, undefined, '', x1 - x0]);
  }
  plaques3d.length = 0;
  plaques3d.push(...rooms3d);
  if (view.three) for (const [k, [, text, , , color, maxWidth, branch = '']] of want) if (k.startsWith('b:') && floor3d.has(k)) plaques3d.push({ at: floor3d.get(k), text, branch, color });
  for (const [k, el] of plaques) if (!want.has(k)) { el.remove(); plaques.delete(k); }
  for (const [k, [cls, text, x, y, color, maxWidth, branch = '', width, up, wall]] of want) {
    let el = plaques.get(k);
    if (!el) {
      el = document.createElement('div'); el.className = cls; overlay.appendChild(el); plaques.set(k, el);
      if (k.startsWith('b:') && !REMOTE) { el.classList.add('open'); el.title = 'Open the folder'; el.onclick = () => openDept(k.slice(2)); }
    }
    if (k.startsWith('r:')) el.classList.toggle('dim', cls.endsWith(' dim')); // a room fills or empties under its plaque
    // in 39° a department's name lies on the floor (P39's floor axes), and so does the break-out room's under its fence:
    // standing upright it would cover the floor plaque of the department packed last in the room
    const floor = !wall && (k.startsWith('b:') || k === 'breakout') && view.mode === '39' && !view.three && !strip();
    const css = { left: `${x * scale}px`, top: `${y * scale}px`, maxWidth: maxWidth ? `${maxWidth * scale}px` : '', borderColor: color ?? '', color: color ?? '',
      width: width ? `${width * scale}px` : '', transform: view.three ? (floor3d.has(k) ? floorMatrix(floor3d.get(k)) : 'translate(-50%, -100%)') : wall ? WALL39 : up ? 'translateY(-100%)' : floor ? FLOOR39 : '', transformOrigin: floor || wall || (view.three && floor3d.has(k)) ? '0 0' : '', textAlign: wall ? 'center' : '' };
    if (el.dataset.text !== `${text}|${branch}`) {
      el.dataset.text = `${text}|${branch}`;
      const sub = document.createElement('span'); sub.className = 'branch'; sub.textContent = branch;
      el.replaceChildren(text, ...(branch ? [sub] : []));
    }
    css.display = view.three && k.startsWith('b:') ? 'none' : ''; // 3D: painted into the floor (plaques3d)
    setStyle(el, css);
  }
}

// The Hall of Honours (backend `honours`): the week's four marks written over the plaque in the first alcove (props.js
// honoursAt), flat in the 39° view too, each line centred on its field of the art (PROP_AT.HONOURS). Not in the strip,
// not in a hall without an alcove. Asked again at start, at midnight and on each commit, answered petition or long task done.
export const MARKS = ['commits', 'longest', 'fast', 'busiest'];
// The events that can change a mark: a commit, an answered petition, a finished long turn (the longest task, the busiest day).
const HONOUR_KINDS = new Set(['commit', 'petition-answered', 'task-done']);
let honours = null, board = null;
export const refreshHonours = () => invoke('honours').then(h => { honours = h; }, () => {});
// [dept, value] of each mark, '—' for an empty one (pure: overlay.test.mjs).
export function honoursLines(h) {
  const day = d => new Date(`${d}T12:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' });
  const value = { commits: m => String(m.value), longest: m => fmtDur(m.value), fast: m => String(m.value), busiest: m => `${fmtDur(m.value)} · ${day(m.day)}` };
  return MARKS.map(k => (h?.[k] ? [h[k].dept, value[k](h[k])] : ['—', '']));
}
function syncHonours() {
  // 3D: on the north wall's face (hall3d.js projectWall), none while that wall is cut away or behind the camera
  const at3 = view.three ? wallAt : null, p0 = !strip() && honoursAt(hall()), A = PROP_AT.HONOURS;
  // all of it: a corner at the camera's eye would draw letters over the whole screen
  const p = p0 && (!at3 || !A || [A.title, A.row3].every(([x, y, w, h]) => [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].every(([a, b]) => at3(p0[0] + a, p0[1] + b)))) ? p0 : null;
  if (board && board.hidden !== !p) board.hidden = !p;
  if (!p || !A) return;
  if (!board) {
    board = document.createElement('button'); board.type = 'button'; board.className = 'honours';
    board.onclick = openWeek;
    board.append(...[0, 1, 2, 3, 4].map(i => { const d = document.createElement('span'); d.className = i ? 'mark' : 'title'; return d; }));
    overlay.appendChild(board);
  }
  const lines = honoursLines(honours), key = [t('honours.title'), ...lines.flat()].join('|');
  if (board.dataset.key !== key) {
    board.dataset.key = key;
    const [title, ...rows] = board.children;
    title.textContent = t('honours.title');
    rows.forEach((el, i) => {
      const [dept, value] = lines[i], b = document.createElement('b'), v = document.createElement('span');
      b.textContent = dept; v.textContent = value;
      el.replaceChildren(b, v);
      el.title = `${t(`honours.${MARKS[i]}`)}: ${dept}${value ? ` · ${value}` : ''}`;
    });
    board.setAttribute('aria-label', [t('honours.title'), ...rows.map(r => r.title)].join('. '));
  }
  // each field (logical px from the plaque's top-left) centred where its centre lands on screen (the 39° wall shears)
  // the title's size fits its whole name on one line (an uppercase glyph is ~0.62 em wide), a mark's two lines its field
  const [px, py] = p, fields = [A.title, A.row0, A.row1, A.row2, A.row3], name = t('honours.title').length;
  fields.forEach(([fx, fy, fw, fh], i) => {
    const X = px + fx + fw / 2, Y = py + fy + fh / 2, [cx, cy] = at3 ? at3(X, Y) ?? [-9999, -9999] : at(X, Y), size = i ? fh / 2.3 : Math.min(fh / 1.5, fw / (0.62 * name));
    // in 39° the back wall rises 1 px every 3 (iso.js P39): the text sheared the same, so each line lies along its field
    setStyle(board.children[i], { left: `${cx * scale}px`, top: `${cy * scale}px`, width: `${fw * scale}px`, height: `${fh * scale}px`,
      fontSize: `${(size * scale).toFixed(2)}px`, transform: at3 ? `translate(-50%, -50%) ${wallMatrix(at3, X, Y)}` : view.mode === '39' ? 'translate(-50%, -50%) matrix(1, 0.3333, 0, 1, 0, 0)' : '' });
  });
}

// Petitioners keep a compact always-visible label (they must not be missed); everyone else is found by
// clicking/hovering the sprite itself.
const labels = new Map();
export function syncLabels() {
  const petition = a => !a.h && !a.leaving && a.pose === 'queue' && isPetitioner(a.s);
  for (const [id, el] of labels) if (!petition(cast.actors.get(id) ?? {})) { el.remove(); labels.delete(id); }
  for (const a of cast.actors.values()) {
    if (!petition(a)) continue;
    let el = labels.get(a.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'lbl petition';
      overlay.appendChild(el);
      labels.set(a.id, el);
    }
    const items = onItems(a.s), asks = items || isQuestion(a.s), want = items ? t('botItems', { n: a.s.botItems }) : asks ? 'question' : a.s.waitingFor ?? 'input needed';
    const name = (items && botName(a.s)) || a.s.name;
    const risk = asks ? null : riskOfPetition(a.s), armedNow = !!risk && isArmed(a.s);
    const key = [name, want, sel === a.id, ago(a.s.sinceMs), canAnswer(a.s), isStale(a.s), risk, armedNow].join('|');
    if (el.dataset.key !== key) {
      el.dataset.key = key;
      el.classList.toggle('question', asks);
      el.classList.toggle('risky', !!risk); // red, with the reason under the name; its ✓ arms first (card.js answer)
      el.classList.toggle('armed', armedNow); // the first click was made: the label says so until the window closes (petition.js ARM_MS)
      el.classList.toggle('sel', sel === a.id);
      el.classList.toggle('stale', isStale(a.s));
      const who = document.createElement('button');
      who.className = 'who';
      who.onclick = () => pick(a.id);
      who.setAttribute('aria-label', t('petitionLabel', { name, want }));
      const line = (cls, text) => { const s = document.createElement('span'); if (cls) s.className = cls; s.textContent = text; who.appendChild(s); };
      line('', name);
      line('sub', armedNow ? t('petition.armed') : risk ? t('risky', { reason: risk }) : `${want} · ${ago(a.s.sinceMs)}`);
      el.replaceChildren(who);
      if (canAnswer(a.s)) {
        const ans = document.createElement('div');
        ans.className = 'ans';
        for (const [text, choice, verb] of [['✓', 'yes', 'Approve'], ['✗', 'no', 'Deny']]) {
          const b = document.createElement('button');
          // OpenCode's rule: a deny also refuses the session's other pending requests (as the card says)
          b.textContent = text; b.title = choice === 'no' && a.s.source === 'opencode' ? `${verb}: ${t('rejectAll')}` : choice === 'yes' && armedNow ? 'Approve? click again' : verb;
          if (choice === 'yes') b.classList.toggle('armed', armedNow);
          b.setAttribute('aria-label', `${verb} ${a.s.name}`);
          b.onclick = () => answer(a.s, choice);
          ans.appendChild(b);
        }
        el.appendChild(ans);
      }
    }
    // Adjacent queue labels alternate height so their text doesn't overlap. In the hall they hang under the feet: the
    // queue faces the lord's desk, so above the heads they hid its seals. The strip has no floor below, so above there.
    const odd = a.target?.queueIdx % 2 === 1, below = !strip() && !view.three; // 3D: over the heads
    el.classList.toggle('below', below);
    const [lx, ly] = at(...feet(a), below ? (odd ? -14 : -2) : odd ? 30 : 18);
    setStyle(el, { left: `${lx * scale}px`, top: `${ly * scale}px` });
  }
  syncTags(sameTags, 'same', sameText, 0, -18); // synced with the labels it yields to (app.js calls syncLabels every frame)
}

// Scribes are drawn on the canvas, so each live scribe gets a focusable button over it (transparent, the shared focus ring
// shows on it): Tab reaches it, Enter or Space is a click, which opens its card like a click on the sprite. A petitioner with
// a label has the label's own button, so it gets none. Tab order: department, then name (re-ordered only when a scribe arrives
// or leaves, so a focused button is not moved under the user).
const scribeKeys = new Map();
let keyBox;
export function syncScribeKeys() {
  const live = [...cast.actors.values()].filter(a => !a.h && !a.leaving && !a.watch && a.s && !labels.has(a.id))
    .sort((p, q) => `${p.s.dept ?? ''}\0${p.s.name}`.localeCompare(`${q.s.dept ?? ''}\0${q.s.name}`) || (p.id < q.id ? -1 : 1));
  const ids = new Set(live.map(a => a.id));
  for (const [id, el] of scribeKeys) if (!ids.has(id)) { el.remove(); scribeKeys.delete(id); }
  for (const a of live) {
    let el = scribeKeys.get(a.id);
    if (!el) {
      el = document.createElement('button'); el.type = 'button'; el.className = 'scribe-key';
      el.onclick = () => pick(a.id);
      scribeKeys.set(a.id, el);
    }
    const label = `${a.s.name}, ${statusOf(a.s)}`;
    if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
    const [kx, ky] = at(...feet(a), 14);
    setStyle(el, { left: `${kx * scale}px`, top: `${ky * scale}px` });
  }
  const order = live.map(a => a.id).join('|');
  if (keyBox.dataset.order !== order) { keyBox.dataset.order = order; keyBox.replaceChildren(...live.map(a => scribeKeys.get(a.id))); }
}

// The CI lamps' hover, click and keys (I6, I6b; where they stand: layout.js mainSpots / scribeSpots, their state:
// cilamp.js). Two kinds: a department's main lamp (who: the department, ci: its entry in the ci-lamps list) and a
// scribe's (who: the session id, ci: its Session.ci). A lamp is lit while its CI runs or has a verdict; an unlit one
// (none, timeout, error) has no tip, no click and no key.
const LIT = new Set(['running', 'pass', 'fail']);
export const litLamps = () => {
  const L = layout();
  if (!L) return [];
  const H = hall(), by = new Map(roster().map(r => [r.id, r]));
  const mains = mainSpots(L.blocks, H, L.desks ?? []).map(s => ({ kind: 'main', who: s.dept, s, ci: lampOf(s.dept), size: MAIN_SIZE }));
  // the scribe lamps drawn (cilamp.js scribeLampsAt: none for a push to the department's default branch)
  const shown = new Set(scribeLampsAt(scribeSpots(L.desks ?? [], H), roster(), 0).map(s => s.id));
  const scribes = scribeSpots(L.desks ?? [], H).filter(s => shown.has(s.id)).map(s => ({ kind: 'scribe', who: s.id, s, ci: by.get(s.id)?.ci, size: LAMP_SIZE }));
  return mains.concat(scribes).filter(l => l.ci && LIT.has(l.ci.state));
};
// The frontmost lit lamp whose rect (its foot at `at(spot)`, its own size up from it, padded) holds the view point
// (px, py) in logical px: that lamp's item plus `at`, its foot on the view. app.js lampAt turns a pointer into the point.
export function lampHit(lit, px, py, at, pad = 2) {
  let best = null;
  for (const l of lit) {
    const [fx, fy] = at(l.s.x, l.s.y), [w, h] = l.size;
    if (Math.abs(px - fx) <= w / 2 + pad && py >= fy - h - pad && py <= fy + pad && (!best || fy >= best.at[1])) best = { ...l, at: [fx, fy] };
  }
  return best;
}
// What the tip and the key say: the card's CI line. A scribe's lamp: its session's own push. A main lamp: the default
// branch's head, joined to a session's Session.ci on that commit for the count (none: ?/?). A failed click's error in
// its place for 5 s. Read afresh from `item`'s kind and who, so a stale item says what the lamp says now.
let lampErr = null;
export function lampTip(item) {
  if (!item) return '';
  const { kind, who } = item, ci = kind === 'main' ? lampOf(who) : roster().find(r => r.id === who)?.ci;
  if (!ci || !LIT.has(ci.state)) return '';
  if (lampErr?.who === who) return lampErr.text;
  if (kind !== 'main') return ciLine(ci);
  const c = roster().filter(r => r.dept === who).map(r => r.ci).find(q => q && q.sha7 === ci.sha7 && q.branch === ci.branch);
  return ciLine({ done: '?', total: '?', ...c, ...ci }); // no session on that commit: no count
}
// A click on a lamp: its session id or its department name, never a URL (the backend finds the checks page). The
// remote view has no command.
export function openLamp(who) {
  if (REMOTE) return;
  lampErr = null;
  invoke('ci_open', { who }).catch(err => {
    lampErr = { who, text: String(err) };
    setTimeout(() => { if (lampErr?.who === who) lampErr = null; }, 5000);
  });
}
// A focusable button over each lit lamp (like the scribes'): Tab reaches it, Enter or Space opens the checks page.
// The main lamps by department, then the scribes' by department and session; re-ordered only when a lamp lights or goes
// out, the DOM written only where it changed (the list comes every second).
const lampKeys = new Map();
let lampBox;
const lampKey = l => `${l.kind}:${l.who}`;
const lampOrder = (p, q) => (p.kind === q.kind ? 0 : p.kind === 'main' ? -1 : 1) || String(p.s.dept).localeCompare(String(q.s.dept)) || String(p.who).localeCompare(String(q.who));
export function syncLampKeys() {
  const lit = REMOTE ? [] : litLamps().sort(lampOrder);
  const ids = new Set(lit.map(lampKey));
  for (const [k, el] of lampKeys) if (!ids.has(k)) { el.remove(); lampKeys.delete(k); }
  for (const l of lit) {
    const k = lampKey(l);
    let el = lampKeys.get(k);
    if (!el) {
      el = document.createElement('button'); el.type = 'button'; el.className = 'scribe-key lamp-key';
      el.onclick = () => openLamp(l.who);
      lampKeys.set(k, el);
    }
    const name = l.kind === 'main' ? l.who : roster().find(r => r.id === l.who)?.name ?? l.s.dept;
    const label = `${name}: ${lampTip(l)}`;
    if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
    const [kx, ky] = at(l.s.x, l.s.y);
    setStyle(el, { left: `${kx * scale}px`, top: `${(ky - l.size[1] / 2) * scale}px` });
  }
  const order = lit.map(lampKey).join('|');
  if (lampBox.dataset.order !== order) { lampBox.dataset.order = order; lampBox.replaceChildren(...lit.map(l => lampKeys.get(lampKey(l)))); }
}

// What this module last wrote to each element's style, compared instead of reading el.style back (a getter into the
// DOM, per property, per element, per frame). Only for the elements this module creates and alone styles (plaques,
// labels, keys, tags, edge arrows, the tip): the canvas's cursor is also set by viewport.js, so it is compared with the
// DOM (syncHover).
const written = new WeakMap();
function setStyle(el, css) {
  let w = written.get(el);
  if (!w) written.set(el, (w = {}));
  for (const p in css) if (w[p] !== css[p]) { el.style[p] = css[p]; w[p] = css[p]; }
}
export function syncEdges() {
  const beyond = { up: [], down: [], left: [], right: [] };
  if (pannable()) for (const a of cast.actors.values()) {
    if (a.leaving) continue;
    const [mx, my] = at(a.x, a.y, 8), x = mx * scale + pan.x, y = my * scale + pan.y; // the sprite's middle, in the view
    const off = { left: -x, right: x - viewW, up: -y, down: y - viewH };
    const dir = Object.keys(off).reduce((p, q) => (off[q] > off[p] ? q : p));
    if (off[dir] > 0) beyond[dir].push({ a, x, y, d: off[dir] });
  }
  for (const [dir, b] of Object.entries(edges)) {
    const list = beyond[dir];
    if (b.hidden !== !list.length) b.hidden = !list.length; // an unchanged write still dirties the DOM
    if (b.hidden) continue;
    const pets = list.filter(o => o.a.s?.status === 'waiting');
    const o = pets[0] ?? list.reduce((p, q) => (q.d < p.d ? q : p)); // not t: that is the wording (theme.js)
    const flat = dir === 'up' || dir === 'down', inset = 16;
    const along = `${Math.round(Math.min((flat ? viewW : viewH) - 2 * inset, Math.max(2 * inset, flat ? o.x : o.y)))}px`;
    const edge = { up: inset, down: viewH - inset, left: inset, right: viewW - inset }[dir] + 'px';
    setStyle(b, flat ? { left: along, top: edge } : { left: edge, top: along });
    b.classList.toggle('alarm', pets.length > 0);
    if (b.lastChild.textContent !== String(list.length)) b.lastChild.textContent = list.length;
    const label = `${list.length} beyond the ${dir === 'up' ? 'top' : dir === 'down' ? 'bottom' : dir} edge${pets.length ? `, ${t('petitioning', { n: pets.length })}` : ''}`;
    if (b.title !== label) { b.title = label; b.setAttribute('aria-label', label); }
    b.to = o.a; // read by the click handler set once below
  }
}

// Small read-only tags over characters (a sealed scribe; Task 5's sheet count): one element per actor id, kept while
// textOf(actor) is non-empty, placed at the actor's feet + (dx, dy) logical px.
function syncTags(tags, cls, textOf, dx, dy) {
  for (const [id, el] of tags) { const a = cast.actors.get(id); if (!a || !textOf(a)) { el.remove(); tags.delete(id); } }
  for (const a of cast.actors.values()) {
    const text = textOf(a);
    if (!text) continue;
    let el = tags.get(a.id);
    if (!el) { el = document.createElement('div'); el.className = `lbl tag ${cls}`; overlay.appendChild(el); tags.set(a.id, el); }
    if (el.textContent !== text) el.textContent = text;
    const [fx, fy] = feet(a), [lx, ly] = at(fx + dx, fy, -dy);
    setStyle(el, { left: `${lx * scale}px`, top: `${ly * scale}px` });
  }
}
// A scribe stopped on a usage limit (backend `limit`): sealed until the reset hour.
const sealTags = new Map();
export const sealText = a => (!a.h && !a.leaving && a.s?.limit && !labels.has(a.id)
  ? (a.s.limit.resetMs ? t('limitLabel', { time: hhmm(new Date(a.s.limit.resetMs)) }) : t('limitSealed')) : '');

// A busy scribe making no progress (backend `stuck`); a seal or a petition label says more, so it yields to them.
const stuckTags = new Map();
export const stuckText = a => (!a.h && !a.leaving && a.s?.stuck && !a.s.limit && !labels.has(a.id) ? stuckLine(a.s.stuck) : '');

// Two sessions on one file (backend `sameFile`); a seal, a stuck tag or a petition label says more, so it yields.
const sameTags = new Map();
export const sameText = a => (!a.h && !a.leaving && a.s?.sameFile && !a.s.limit && !a.s.stuck && !labels.has(a.id) ? sameFileLine(a.s) : '');

// 3D: a dozing scribe's z's (the 2D views draw them on the canvas, actors.js dozing), rising over its head. A napper on a
// bench, or an idle scribe dozing at its desk (actors.js dozes).
const dozeTags = new Map();
export const dozeText = a => (view.three && !sleepText(a) && !a.h && !a.watch && !a.leaving && (a.pose === 'nap' || (a.pose === 'desk' && a.s?.status === 'idle' && !a.s.background)) ? 'z Z' : '');

// The Watchman at the gate: the countdown's seconds over him.
const watchTags = new Map();
export const watchText = a => (a.watch && !a.leaving && vigil.countdownEnd != null ? `${secondsLeft(Date.now())}s` : '');
// The mailbox's red seal (mailbox.js mailboxDrawn): the count of conversations waiting on you, a petition-red tag over
// the mailbox while it is over 0; none while the feature is off (no snapshot, as under REMOTE), in the strip or the column.
let mailSeal = null;
export function syncMailSeal() {
  const d = mailboxDrawn(hall()).find(m => m.kind === 'mailbox' && m.seal > 0);
  if (!d) { mailSeal?.remove(); mailSeal = null; return; }
  if (!mailSeal) { mailSeal = document.createElement('div'); mailSeal.className = 'lbl tag mailseal'; overlay.appendChild(mailSeal); }
  const text = String(d.seal);
  if (mailSeal.textContent !== text) mailSeal.textContent = text;
  // in 2.5D over its own 39° art (mailbox39): above the drawn frame, centred on the pillar's face (the seal's anchor)
  // in 3D over its box (hall3d.js mailboxVox: on its 39° foot, the frame's height; at() raises by FIG a px there)
  const own = view.mode === '39' && !view.three && mailboxArt39(d);
  const [lx, ly] = own ? [own[1] + MAILBOX39_AT.seal.x + 2, own[2] - 1] : view.three ? at(d.x, d.y39 - 5, (d.size[1] + 1) / FIG) : at(d.x, d.y, d.size[1] + 1);
  setStyle(mailSeal, { left: `${lx * scale}px`, top: `${ly * scale}px` });
}

// A working scribe's files changed this turn, by its desk.
const sheetTags = new Map();
// A scribe dozing at its desk (the mirror hall has no bench): idle past napMin, how long in whole minutes.
const sleepTags = new Map();
export const sleepText = (a, now = Date.now()) => (asleep(a, now) ? `💤 ${Math.floor((now - a.s.sinceMs) / 60_000)} min` : '');
export const sheetText = a => (!a.h && !a.leaving && a.pose === 'desk' && (a.s.status === 'busy' || a.s.status === 'shell') && filesOf(a.s.turn) ? `✎${filesOf(a.s.turn)}` : '');

// Every tag over the scribes, each frame (the same-file one: syncLabels). is3d: the 3D view is drawn: its
// sleepers' tag over the head, not by the desk, and its dozers' z's.
export function syncStatusTags(is3d) {
  syncTags(sealTags, 'sealed', sealText, 0, -18);
  syncTags(stuckTags, 'stuck', stuckText, 0, -18);
  syncTags(sheetTags, 'sheets', sheetText, 10, -2);
  syncTags(sleepTags, 'sleep', sleepText, ...(is3d ? [0, -22] : [10, -2]));
  syncTags(watchTags, 'petition', watchText, 0, -22);
  syncTags(dozeTags, 'doze', dozeText, 4, -22); // in every view: dozeText is empty outside 3D, which removes them
}

// Hover is re-tested every frame from the last mouse position: characters walk under a still cursor.
export function syncHover() {
  if (strip() && mouse()) setThrough(!stripHit(mouse().clientX, mouse().clientY)); // re-decided every frame: a still cursor, a walking scribe
  const h = mouse() ? actorAt(mouse()) : coarse.matches && sel ? cast.actors.get(sel) : null;
  const lamp = !h && mouse() ? lampAt?.(mouse()) : null; // a character in front of a lamp is the one pointed at
  const mail = !h && !lamp && !REMOTE && mouse() ? mailAt?.(mouse()) : null; // the mailbox or its shelf (mailbox.js mailboxHit)
  const cursor = drag?.on ? 'grabbing' : h || (lamp && !REMOTE) || mail ? 'pointer' : pannable() ? 'grab' : '';
  if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor; // viewport.js writes it too: not through setStyle's cache
  const hide = lamp ? !lampTip(lamp) : !h || labels.has(h.id);
  if (tip.hidden !== hide) tip.hidden = hide;
  if (tip.hidden) return;
  if (lamp) {
    const text = lampTip(lamp);
    if (tip.textContent !== text) tip.textContent = text;
    setStyle(tip, { left: `${lamp.at[0] * scale}px`, top: `${(lamp.at[1] - lamp.size[1] - 3) * scale}px` });
    return;
  }
  tip.textContent = h.watch ? t('watch.name') : h.h ? h.h.kind : h.s.name;
  const [tx, ty] = at(...feet(h), h.h ? 15 : 18);
  setStyle(tip, { left: `${tx * scale}px`, top: `${ty * scale}px` });
}

export function initOverlay(o) {
  ({ cast, canvas, overlay, at, feet, strip, hall, layout, roster, mouse, actorAt, lampAt, mailAt, paused, hhmm } = o);
  wallAt = o.wallAt ?? (() => null);
  scribeKeys.clear(); keyBox = document.createElement('div'); keyBox.className = 'scribe-keys'; overlay.appendChild(keyBox);
  lampKeys.clear(); lampBox = document.createElement('div'); lampBox.className = 'scribe-keys'; overlay.appendChild(lampBox);
  pollUsage(); setInterval(() => paused() || pollUsage(), 60_000);
  refreshHonours();
  listen('chronicle', ({ payload: e }) => { if (HONOUR_KINDS.has(e.kind)) refreshHonours(); });
  const atMidnight = () => { const d = new Date(); d.setHours(24, 0, 5, 0); setTimeout(() => { refreshHonours(); atMidnight(); }, d - Date.now()); };
  atMidnight();
  // Off-screen awareness: an arrow on each edge of the view that has characters beyond it, with their count; it
  // blinks red when one of them petitions, and a click glides the view onto that petitioner (else the nearest one).
  edges = Object.fromEntries(Object.entries({ up: '▲', down: '▼', left: '◀', right: '▶' }).map(([dir, glyph]) => {
    const b = document.createElement('button'), g = document.createElement('span'), n = document.createElement('span');
    b.type = 'button'; b.className = `edge ${dir}`; b.hidden = true;
    g.textContent = glyph; g.setAttribute('aria-hidden', 'true');
    b.append(g, n);
    b.onclick = () => centreOn(...at(b.to.x, b.to.y, 8));
    stage.appendChild(b);
    return [dir, b];
  }));
  tip = document.getElementById('tip');
}
