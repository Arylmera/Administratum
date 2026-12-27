// The free camera of the 3D views (hall3d.js, hd/hall.js): its first view, its gestures, its projection, and what a
// screen point lies on. One file, so the views turn, frame and pick alike. World: art px, x = u, y = up, z = v.
// Drag: turn; Shift+drag or the right button: pan; wheel: zoom; double click: the first view again.
import { WALL, zonesOf } from './layout.js';
import { FIG } from './vox3d.js';
import { store } from './settings.js';

const WALL_Z = () => 2 * WALL; // the walls' height (art px; isohall.js roomPlan Z)
export const FOV = 0.7; // the camera's vertical field of view (rad)
export const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
export const persp = (f, a, n, z) => { const t = 1 / Math.tan(f / 2); return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, 2 * z * n / (n - z), 0]); };
export function look(e, c) {
  const sub = (a, b) => a.map((x, i) => x - b[i]), nor = a => { const l = Math.hypot(...a); return a.map(x => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const f = nor(sub(c, e)), s = nor(cross(f, [0, 1, 0])), u = cross(s, f);
  return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, e), -dot(u, e), dot(f, e), 1]);
}

// The first view (round three, task 5: the user's choice from the camera mock): yaw YAW0, pitch PITCH0, aimed at the
// middle of fitBox at the nearest distance (40..4000) at which its eight corners (floor to wall top) all project inside
// 0.92 of the view. fitBox: in the rooms plan, the rooms in use (layout.js zonesOf: a room with a desk in use, not
// empty), else (none in use, or the open hall) the whole hall. Art px: [u0, u1, v0, v1]. The view fits again only when
// the set of rooms in use changes (roomsInUse; a freed room stays in use for planLayout's own grace, DEPT_GRACE_MS),
// easing there over EASE_MS.
export const YAW0 = 0.55, PITCH0 = 0.60, ZOOM = [40, 4000], EASE_MS = 800;
export const clip = (m, x, y, z) => { const v = [0, 1, 2, 3].map(i => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]); return [v[0] / v[3], v[1] / v[3], v[3]]; };
export const WALL_NEAR = 40; // art px
export const eyeAt = (t, dist, yaw, pitch) => { const cp = Math.cos(pitch); return [t[0] + dist * cp * Math.sin(yaw), t[1] + dist * Math.sin(pitch), t[2] + dist * cp * Math.cos(yaw)]; };
export const viewAt = (t, dist, yaw, pitch, a) => mul(persp(FOV, a, Math.max(0.5, dist / 60), dist * 4 + 4000), look(eyeAt(t, dist, yaw, pitch), t)); // near and far by the distance: a fixed near of 4 left the far floor some 0.02 art px of depth precision
const roomZones = view => (view.hall.sanct ? zonesOf(view.blocks ?? [], view.hall).filter(Z => Z.kind === 'room' && !Z.empty) : []);
// the ids of the rooms in use, sorted ([] in the open hall): what the first view's refit is keyed on, not their sizes
export const roomsInUse = view => roomZones(view).map(Z => Z.id).sort();
export function fitBox(view) {
  const hall = view.hall, all = [0, 2 * hall.w, 0, 2 * (hall.h - WALL)];
  const Zs = roomZones(view);
  if (!Zs.length) return all;
  return [2 * Math.min(...Zs.map(Z => Z.x)), 2 * Math.max(...Zs.map(Z => Z.x + Z.w)), 2 * (Math.min(...Zs.map(Z => Z.y)) - WALL), 2 * (Math.max(...Zs.map(Z => Z.y + Z.h)) - WALL)];
}
export function firstView(view, a, yaw = YAW0, pitch = PITCH0) {
  const [u0, u1, v0, v1] = fitBox(view), target = [(u0 + u1) / 2, 16, (v0 + v1) / 2];
  const box = [u0, u1].flatMap(x => [0, WALL_Z()].flatMap(y => [v0, v1].map(z => [x, y, z])));
  let [lo, hi] = ZOOM;
  for (let k = 0; k < 24; k++) {
    const d = (lo + hi) / 2, m = viewAt(target, d, yaw, pitch, a);
    if (box.every(([x, y, z]) => { const [cx, cy, w] = clip(m, x, y, z); return w > 0 && Math.abs(cx) <= 0.92 && Math.abs(cy) <= 0.92; })) hi = d; else lo = d;
  }
  return { target, dist: hi };
}

export const PITCH = [0.05, 1.5]; // the pitch's range (rad): never level with the floor, never straight down
const within = ([lo, hi], v) => Math.max(lo, Math.min(hi, v));
// The saved camera (adm.cam3d) as far as it can be used: an angle that is no finite number is left out, the pitch and
// the distance are brought within their ranges, and without a whole target and a distance there is no hall: the first view
// is fitted. Not JSON, not an object: null.
export function keptCam(text) {
  let o = null;
  try { o = JSON.parse(text || 'null'); } catch { /* damaged: the first view */ }
  if (!o || typeof o !== 'object') return null;
  const ok = Number.isFinite, whole = ok(o.dist) && o.dist > 0 && Array.isArray(o.target) && o.target.length === 3 && o.target.every(ok);
  return { ...(ok(o.yaw) && { yaw: o.yaw }), ...(ok(o.pitch) && { pitch: within(PITCH, o.pitch) }), ...(whole && { dist: within(ZOOM, o.dist), target: o.target, hall: o.hall }) };
}

// -> { cam, step: the frame's camera, eye, mvp, sight: the walls in sight, look: what was drawn (for the picks), ... }
export function makeCam(canvas) {
  // ---- the camera: orbit round the hall's centre ----
  const q = new URLSearchParams(location.search), num = (k, d) => (q.has(k) ? +q.get(k) : d); // ?yaw3d= ?pitch3d= ?at3d=u,v,distance: the preview's
  // the camera kept between runs (adm.cam3d), a hall of another size starting from the default view
  let kept = keptCam(store.get('adm.cam3d', ''));
  // auto: the first view, fitted again when the set of rooms in use changes (firstView), until a turn, a pan or a zoom;
  // ease: a refit under way ({ t0, from, to }: target and distance), EASE_MS long
  const cam = { yaw: num('yaw3d', kept?.yaw ?? YAW0), pitch: num('pitch3d', kept?.pitch ?? PITCH0), dist: 0, target: [0, 0, 0], hall: '', auto: false, fit: '', ease: null };
  let saveAt = 0;
  const keep = () => { clearTimeout(saveAt); saveAt = setTimeout(() => store.set('adm.cam3d', JSON.stringify({ yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, target: cam.target, hall: cam.hall })), 400); };
  let drag = null;
  let moved = false; // the last press turned or panned (not a click)
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, pan: e.shiftKey || e.button === 2 }; moved = false; canvas.setPointerCapture(e.pointerId); });
  // a press can end without its pointerup (a touch taken by the system, the capture lost): it ends the drag too
  const release = () => { if (drag) { drag = null; keep(); } };
  for (const e of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(e, release);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  // a double click: back to the first view (the default angle, the whole hall in sight)
  canvas.addEventListener('dblclick', () => { cam.yaw = YAW0; cam.pitch = PITCH0; cam.dist = 0; kept = null; clearTimeout(saveAt); /* its clicks' own save */ store.set('adm.cam3d', ''); stir(); });
  // the last time the camera was moved: app.js draws every display frame meanwhile (moving), not the scene's 30 or idle fps
  let stirred = -Infinity;
  const stir = () => { stirred = performance.now(); };
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 4) moved = true;
    stir(); cam.auto = false; cam.ease = null;
    if (drag.pan) { const k = cam.dist / 900, c = Math.cos(cam.yaw), s = Math.sin(cam.yaw); cam.target = [cam.target[0] - dx * c * k, cam.target[1], cam.target[2] + dx * s * k - dy * k]; }
    else { cam.yaw -= dx * 0.006; cam.pitch = within(PITCH, cam.pitch + dy * 0.006); }
  });
  canvas.addEventListener('wheel', e => { e.preventDefault(); cam.dist = within(ZOOM, cam.dist * Math.exp(e.deltaY * 0.001)); cam.auto = false; cam.ease = null; keep(); stir(); }, { passive: false });

  // the camera's projection x view at distance dist (aspect a), round cam.target at cam.yaw and cam.pitch; near and far
  // by the distance: a fixed near of 4 left the far floor some 0.02 art px of depth precision
  const eyeOf = dist => eyeAt(cam.target, dist, cam.yaw, cam.pitch);
  const viewOf = (dist, a) => viewAt(cam.target, dist, cam.yaw, cam.pitch, a);

  // the camera of this frame: the first fit, a refit eased, the target kept on a hall that changed size (W, H: canvas px)
  function step(view, W, H, now) {
    const hall = view.hall, hk = `${hall.w}x${hall.h}`, HU = 2 * hall.w, HV = 2 * (hall.h - WALL);
    const fit = `${roomsInUse(view)} ${hk} ${W}x${H}`;
    if (!cam.dist) { // the first view: the last run's of this hall, else the rooms in use (firstView)
      if (kept?.hall === hk && !q.has('yaw3d')) { cam.target = kept.target; cam.dist = kept.dist; cam.auto = false; }
      else if (q.has('at3d')) { const [u, v, d] = q.get('at3d').split(',').map(Number); cam.target = [u, 16, v]; cam.dist = d; cam.auto = false; }
      else cam.auto = true, cam.fit = '', cam.ease = null;
      kept = null;
    }
    if (cam.auto && cam.fit !== fit) { // the first fit at once, a refit eased from where the camera is
      const to = firstView(view, W / H, cam.yaw, cam.pitch);
      if (cam.fit) cam.ease = { t0: now, from: { target: cam.target, dist: cam.dist }, to };
      else ({ target: cam.target, dist: cam.dist } = to);
      cam.fit = fit;
    }
    if (cam.ease) { // smoothstep in time; the distance eased on its log (a zoom's even pace)
      const { t0, from, to } = cam.ease, t = Math.max(0, Math.min(1, (now - t0) / EASE_MS)), k = t * t * (3 - 2 * t);
      cam.target = from.target.map((x, i) => x + (to.target[i] - x) * k);
      cam.dist = Math.exp(Math.log(from.dist) + (Math.log(to.dist) - Math.log(from.dist)) * k);
      if (t >= 1) cam.ease = null, cam.target = to.target, cam.dist = to.dist;
      else stir();
    }
    else if (cam.hall !== hk) { // the hall grew or shrank (a window's size, a bay): the camera stays, its target kept on the floor
      cam.target = [Math.max(0, Math.min(HU, cam.target[0])), cam.target[1], Math.max(0, Math.min(HV, cam.target[2]))];
    }
    cam.hall = hk;
  }
  // the walls the camera is on the hall's side of (U, V: the planes of the east and south ones); the others are cut away
  const sight = (U, V) => {
    const cp = Math.cos(cam.pitch), ex = cam.target[0] + cam.dist * cp * Math.sin(cam.yaw), ez = cam.target[2] + cam.dist * cp * Math.cos(cam.yaw);
    return { north: ez > 0, west: ex > 0, south: ez < V, east: ex < U };
  };
  // the frame as drawn, for the picks: { mvp, W, H, spots: [{ a, x, z }], north: that wall in sight, mail, face: wallFace }
  let last = null;
  // A floor point (logical x, y) raised by up logical px (a figure's: FIG x the art's) -> CSS px in the canvas, or null
  // behind the camera.
  function project(x, y, up = 0) {
    if (!last) return null;
    const { mvp, W, H } = last, k = canvas.clientWidth / Math.max(1, W), [cx, cy, w] = clip(mvp, 2 * x, 2 * up * FIG, 2 * (y - WALL));
    return w > 0 ? [(cx + 1) / 2 * W * k, (1 - cy) / 2 * H * k] : null;
  }
  // A point of the north wall (flat x, y: WALL at its foot) on the face its plaque hangs at (wallFace) -> CSS px in the
  // canvas, or null while that wall is cut away (the camera behind it) or the point behind the camera or so near it
  // (WALL_NEAR) that what hangs there would cover the screen
  function projectWall(x, y) {
    if (!last?.north) return null;
    const { mvp, W, H } = last, k = canvas.clientWidth / Math.max(1, W), [cx, cy, w] = clip(mvp, 2 * x, 2 * (WALL - y), last.face);
    return w > WALL_NEAR ? [(cx + 1) / 2 * W * k, (1 - cy) / 2 * H * k] : null;
  }
  // A screen point (CSS px in the canvas) on the mailbox or its shelf -> its panel tab (mailbox.js mailboxDrawn), or null:
  // the screen box of its box's eight corners, the nearest to the camera winning
  function mailAt(px, py) {
    if (!last?.mail?.length) return null;
    const { mvp, W, H } = last, k = canvas.clientWidth / Math.max(1, W);
    let best = null;
    for (const { d, foot: f, h } of last.mail) {
      const P = [f.u0, f.u1].flatMap(u => [f.v0, f.v1].flatMap(v => [0, h].map(z => clip(mvp, u, z, v))));
      if (P.some(q => q[2] <= 0)) continue;
      const X = P.map(q => (q[0] + 1) / 2 * W * k), Y = P.map(q => (1 - q[1]) / 2 * H * k), w = Math.min(...P.map(q => q[2]));
      if (px >= Math.min(...X) && px <= Math.max(...X) && py >= Math.min(...Y) && py <= Math.max(...Y) && (!best || w < best.w)) best = { tab: d.tab, w };
    }
    return best?.tab ?? null;
  }
  // A screen point (CSS px in the canvas) on an actor: each actor a column from its feet to its head (FIG x its frame),
  // tested on screen, the nearest to the camera winning.
  function actorAt(px, py) {
    if (!last) return null;
    const { mvp, W, H, spots } = last, dpr = W / Math.max(1, canvas.clientWidth), X = px * dpr, Y = py * dpr;
    const scr = ([x, y, w]) => [(x + 1) / 2 * W, (1 - y) / 2 * H, w];
    let best = null;
    for (const s of spots) {
      const f = scr(clip(mvp, s.x, 0, s.z)), h = scr(clip(mvp, s.x, 44, s.z)); if (f[2] <= 0) continue;
      const half = Math.max(6, Math.abs(f[1] - h[1]) * 0.3), y0 = Math.min(f[1], h[1]), y1 = Math.max(f[1], h[1]), cx = (f[0] + h[0]) / 2;
      if (Math.abs(X - cx) <= half && Y >= y0 - 4 && Y <= y1 + 4 && (!best || f[2] < best.w)) best = { a: s.a, w: f[2] };
    }
    return best?.a ?? null;
  }
  // another view's camera, taken over as it stands (3D to HD and back: the picture does not jump)
  const follow = o => { if (!o.dist) return; /* it never drew: nothing to carry, the saved camera stands */ Object.assign(cam, { ...o, target: [...o.target], ease: null }); kept = null; };
  return {
    cam, step, sight, follow, eye: () => eyeOf(cam.dist), mvp: aspect => viewOf(cam.dist, aspect), drawn: l => { last = l; },
    project, projectWall, mailAt, actorAt,
    // moving: the camera turned, panned or zoomed in the last 300 ms, or a press is held
    dragged: () => moved, dragging: () => !!drag, moving: () => !!drag || performance.now() - stirred < 300,
  };
}
