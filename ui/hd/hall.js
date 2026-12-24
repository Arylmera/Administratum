// The HD view (docs/superpowers/specs/2026-12-22-hd-view-design.md): the hall in fine models, on the 3D view's own plan,
// camera and picks (stage3d.js, cam3d.js). Same shape as hall3d.js makeHall3D: { draw, actorAt, mailAt, project, ... }.
import * as THREE from './three.js';
import { makeCam, FOV } from '../cam3d.js';
import { stageOf } from '../stage3d.js';
import { hallLight } from '../hall3d.js';
import { sparkSpots, pulseSpots } from '../air3d.js';
import { WALL } from '../layout.js';
import { T, THEMES } from '../theme.js';
import { settings } from '../settings.js';
import { vistaOn } from '../vista.js';
import { loadArt, unpack } from './models.js';
import { rehued, readSet } from './worlds.js';
import { makeSets } from './sets.js';
import { hdMaterial, hdDepth, makeShared } from './material.js';
import { makeLights, LIT } from './light.js';
import { makePost } from './post.js';
import { buildRoom, masterAt, railsOf, cablesOf, paintFloor } from './room.js';
import { Boxes } from './boxes.js';
import { makeInstances } from './instances.js';
import { makeFigures, rnd } from './figures.js';
import { makeAir, RUN } from './air.js';
import { makeMirrors } from './mirrors.js';
import { lookOf } from './look.js';
import { vistaFor } from './vista.js';
import { BEHIND, makeBackdrop } from './backdrop.js';

// dpr: the most screen pixels a CSS px; ms: the edges' samples; shadow: the sun's map; near: how large an art px must be
// on screen for a piece's fine model; cast: the figures cast real shadows (else a soft one under each)
export const QUALITY = {
  low: { dpr: 1, ms: 0, shadow: 1024, near: 3.2, glow: 0, cast: false },
  medium: { dpr: 1.5, ms: 4, shadow: 2048, near: 1.7, glow: 0.16, cast: false },
  high: { dpr: 2, ms: 4, shadow: 4096, near: 0.95, glow: 0.18, cast: true },
};
// a quality's edges: samples (none at low), or Light, the finished picture smoothed (post.js), whatever the quality
export const edgesOf = (q, light) => ({ soft: light, ms: light ? 0 : q.ms });
const mix = (a, b, k) => a + (b - a) * k;

// anime: the 3D Anime view: models, masonry and skies of its own (docs/superpowers/specs/2026-12-22-anime-cast-design.md), drawn as
// an animated film (anime.js). Fixed for the life of the view: the other style is another one (app.js).
export async function makeHallHD(canvas, { quality = 'medium', anime = false, onLost, onWorld } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false });
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // post.js does both
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
  let refused = null; renderer.debug.onShaderError = (g, p, v, f) => { refused = `${g.getProgramInfoLog(p)} ${g.getShaderInfoLog(v)} ${g.getShaderInfoLog(f)}`; };
  const art = await loadArt(Math.min(8, renderer.capabilities.getMaxAnisotropy()), undefined, anime).catch(e => { renderer.dispose(); renderer.forceContextLoss(); throw e; }), shared = makeShared(art), lights = makeLights(renderer), post = makePost(renderer), C3 = makeCam(canvas);
  shared.uDrawn.value = anime ? 1 : 0; shared.tLight.value = lights.colour; shared.tDir.value = lights.from;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV * 180 / Math.PI, 1, 1, 9000); scene.fog = new THREE.FogExp2(0, 0.0002);
  const sun = new THREE.DirectionalLight(0xffffff, 1), sky = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); sun.castShadow = true; scene.add(sun, sun.target, sky);
  let vista = null; const back = anime ? makeBackdrop(renderer, shared) : null, style = anime ? { drawn: true, sky: BEHIND } : {}; // the sky it looks on
  const stone = hdMaterial(shared, style), floorM = hdMaterial(shared, { floor: true, ...style }), figM = hdMaterial(shared, { fig: true, ...style }), figD = hdDepth(shared, { fig: true }), boxD = hdDepth(shared);
  const add = (scn, o) => { o.frustumCulled = false; scn.add(o); return o; };

  const models = makeInstances(scene, art, { stone, figM, boxD, figD }), put = models.put, figures = makeFigures(put), air = makeAir(scene, shared, art.glass, style);
  let H = 1, eye = [0, 0, 0], q = QUALITY[quality] ?? QUALITY.medium, castWas = 0, lastT = 0;

  // ---- the world's own models (sets.js) ----
  const tinted = bands => { const f = bands.map(rehued); return f.length ? c => { for (const g of f) g(c); } : null; };
  const sets = makeSets({ known: new Set(Object.keys(art.models).filter(n => !n.includes(' '))), read: (id, known) => readSet(id, known, anime),
    make: ({ head, bin, drawn }, bands) => { const ink = tinted(bands); return { ...unpack(head, bin, ink, drawn?.head.models), ...(drawn && unpack(drawn.head, drawn.bin, ink)) }; }, bring: models.bring, leave: models.leave,
    ready: () => { look = null; roomKey = ''; dirty = true; }, failed: (id, e) => onWorld?.(id, e) });
  const modelOf = name => art.models[sets.own.get(name) ?? name];

  // ---- what is built once a hall: the masonry, the painted floor, the city ----
  let look = null, painted = 0, railed = 0, room = null, roomKey = '', railKey = '', cableKey = '', paintKey = '', built = {}, rails = null, cables = null, dirty = true;
  const mason = (b, m = stone) => { if (b.empty) return null; const o = add(scene, new THREE.Mesh(b.geometry(), m)); o.receiveShadow = o.castShadow = true; o.customDepthMaterial = boxD; return o; };
  const drop = o => { if (o) { scene.remove(o); o.geometry.dispose(); o.dispose?.(); } };
  function newRoom(hall) {
    for (const o of Object.values(built)) drop(o);
    room = buildRoom(hall, look.hall, anime); built = { always: mason(room.always), ...Object.fromEntries(Object.entries(room.wall).map(([w, b]) => [w, mason(b)])), lowS: mason(room.low.south), lowE: mason(room.low.east) };
    const f = new Boxes(); f.box(0, room.U, -1, 0, 0, room.V, { ...look.hall.floor, faces: 't' }); built.floor = mason(f, floorM); built.floor.castShadow = false;
    air.room(room, look.hall.window); air.ground(vista?.paints('ground') ? null : look.hall.ground, room.U, room.V);
    room.magos = masterAt(room.put); shared.uHall.value.set(room.U, room.V); dirty = true; paintKey = railKey = '';
    // the city: towers standing in the fog all round, far lower than the floor
    const R = Math.hypot(room.U, room.V) / 2, city = room.city = [];
    if (look.hall.city === 'towers' && !vista?.paints('city')) for (let k = 0; k < 110; k++) { const a = 2.39996 * k + rnd(k) * 0.5, r = R * (1.75 + 6 * Math.sqrt((k + 1) / 110)), wide = 1 + rnd(k + 9) * 1.1, sy = 0.95 + 0.5 * rnd(k + 7), top = -260 + 620 * rnd(k + 5) + 40 * r / R; city.push(['TOWER_' + k % 3, { u: room.U / 2 + r * Math.cos(a), y: top - 1194 * wide * sy, v: room.V / 2 + r * Math.sin(a), rot: Math.floor(4 * rnd(k + 2)) * Math.PI / 2 + 0.2 * rnd(k), s: 5 * wide, sy }]); }
  }
  function paint(view, st, lords, at) {
    const k = `${roomKey}|${T.id}|${JSON.stringify(view.plaques3d ?? [])}|${(view.blocks ?? []).map(b => [b.name, b.x, b.y, b.w, b.h, b.color, b.empty, !!b.zone, b.roomColor])}|${st.pieces.map(p => [p.kind, p.u, p.v])}|${[...lords]}|${st.mail.length}`;
    if (k === paintKey || (paintKey && at - painted < 250)) return; paintKey = k; painted = at; // a glide moves it every frame: four times a second then
    // what stands on the floor shades it: a piece that goes with its wall leaves no shade behind
    const foot = (name, u, v, r = 0) => { const [a0, a1, b0, b1] = modelOf(name)?.box ?? [0, 0, 0, 0], c = Math.round(Math.cos(r)), s = Math.round(Math.sin(r)), X = [a0 * c + b0 * s, a1 * c + b1 * s], Z = [b0 * c - a0 * s, b1 * c - a1 * s]; return { u0: u + Math.min(...X), u1: u + Math.max(...X), v0: v + Math.min(...Z), v1: v + Math.max(...Z) }; };
    const feet = [...room.put.filter(p => !p.wall && !(p.y > 2) && !p.name.startsWith('LOOSE')).map(p => foot(p.flip ? 'LEAF mirrored' : p.name, p.u, p.v, p.rot)), ...st.pieces.map(p => foot(p.kind, p.u, p.v)), ...st.mail.map(m => m.foot)];
    paintFloor(room, view, feet, lords, look.paint, look.hall).forEach((c, i) => {
      const u = i ? shared.uGlow : shared.uPaint; u.value?.dispose(); const t = new THREE.CanvasTexture(c);
      Object.assign(t, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) }); u.value = t;
    });
  }

  let envs = []; const mirrors = () => { envs.forEach(t => t.dispose()); envs = makeMirrors(renderer, look.light); };
  // lost once: it comes back, or within 5 s the caller is told; lost twice: told at once
  let lost = 0, gone = false, wait = 0;
  canvas.addEventListener('webglcontextlost', () => { if (gone) return; if (++lost > 1) onLost?.(); else wait = setTimeout(() => onLost?.(), 5000); });
  if (gl.isContextLost()) { lost = 1; wait = setTimeout(() => onLost?.(), 5000); } // while its art was loading
  canvas.addEventListener('webglcontextrestored', () => { clearTimeout(wait); if (gone) return; if (look) mirrors(); dirty = true; models.forget(); });

  // what a world hangs in its sky: a sun, a moon, a planet (worlds.js disc), more or fewer stars and clouds
  function skies(S) { shared.uAir.value.set(S.cloud ?? 1, S.stars ?? 1); const d = S.disc, n = d && Math.hypot(...d.dir); if (!d || !n) { shared.uDisc.value.w = 0; return; } shared.uDisc.value.set(...d.dir.map(x => x / n), d.size); shared.uDiscInk.value.set(d.hex); shared.uDiscLow.value.set(d.low ?? d.hex); shared.uDiscBand.value.set(d.bands ?? 0, d.glow ?? 1); }

  let mode = quality, light = false, dayK = null, sent = 0;
  function draw(view, actors, now = performance.now()) {
    if (!sets.want(T.id)) return;
    const hall = view.hall, live = view.live ?? { k: 0, flow: 0, t: now / 1000 }, t = live.t, dt = Math.min(0.25, Math.max(0, t - lastT)), night = Math.min(1, Math.max(0, ((view.level?.dark ?? 0.18) - 0.18) / 0.6)), day = view.level?.beams ? 1 : 1 - night; lastT = t;
    dayK = dayK === null ? day : dayK + (day - dayK) * Math.min(1, dt * 1.5); q = QUALITY[mode] ?? QUALITY.medium; const { soft, ms } = edgesOf(q, light);
    const dpr = Math.min(q.dpr, devicePixelRatio || 1), W = Math.max(1, canvas.clientWidth * dpr | 0); H = Math.max(1, canvas.clientHeight * dpr | 0);
    if (canvas.width !== W || canvas.height !== H) renderer.setSize(W, H, false);
    C3.step(view, W, H, now); eye = C3.eye();
    if (T.gen !== look?.gen) { look = Object.assign(lookOf(T, anime), { gen: T.gen }); /* T.px is one object for good: its gen tells a new world */ shared.uOwn.value = look.own ? 1 : 0; shared.uPlate.value = look.plate; shared.uRust.value = look.rust; for (const [u, c] of [['uRed', look.red], ['uBrass', look.brass], ['uPhos', look.phos], ['uStone', look.stone], ['uFlame', look.flame]]) shared[u].value.setRGB(...c); air.stain(look.glass); air.warm(look.beam); mirrors();
      if (back) { const v = vistaFor(T.id); if (v.id !== vista?.id) back.paint(v.glsl); vista = v; } }
    const G = look.light.flow, rk = `${T.id}:${hall.key ?? ''}:${hall.w}x${hall.h}:${settings.hallPlan}`; if (rk !== roomKey) { roomKey = rk; newRoom(hall); }
    const U = room.U, V = room.V, sight = C3.sight(U, V), lit = [], L = (name, u, v, y, rot, sy = 1, k = 1) => { for (const [a, b, c, ink, s, f] of look.lights[name] ?? LIT[name] ?? []) { const cs = Math.cos(rot), sn = Math.sin(rot); lit.push({ u: u + a * cs + c * sn, y: y + b * sy, v: v + c * cs - a * sn, c: look.light[name === 'BRAZIER' && look.light.brazier ? 'brazier' : ink].map(x => x * s * k * 12), f }); } };
    models.begin(eye, H, q.near, sets.own, look.shoulder, look.brazier);
    for (const w of ['north', 'west', 'south', 'east']) { const o = built[w]; if (o && o.visible !== sight[w]) { o.visible = sight[w]; dirty = true; } }
    built.lowS.visible = !sight.south; built.lowE.visible = !sight.east;
    for (const p of room.put) if (!p.wall || sight[p.wall]) { put(p.name, p); L(p.name, p.u, p.v, p.y, p.rot, p.sy); }
    air.windows(room.glass, w => sight[w]);
    if (vistaOn()) for (const [name, o] of q.cast || q.ms ? room.city : room.city.slice(0, 55)) { o.on = 1 - dayK; put(name, o); } // its windows out by day
    // the plan's pieces and people (stage3d.js)
    const st = stageOf(view, actors, now, { feet: room.feet, halves: (F, i, over, face, map, s) => ({ hu: 13 * s / 1.3, hv: 11 * s / 1.3 }) }), lords = new Set([...actors.values()].map(a => a.s?.parent).filter(Boolean));
    for (const p of st.pieces) { put(p.kind, { u: p.u, v: p.v, on: p.on ? 1 : 0, seed: rnd(p.u + p.v * 1.7) }); if (p.on) L(p.kind, p.u, p.v, 0, 0); }
    for (const { d, foot } of st.mail) put(d.kind === 'shelf' ? 'SHELF_ARCHIVE' : 'MAILBOX', { u: foot.u0, v: foot.v0 });
    if (room.magos) { const s = t * 0.5; put('MAGOS', { u: room.magos.u, v: room.magos.v, seed: 0.5, A: [0, 0, live.k * 0.22 * Math.sin(s * 0.7), 0.06 + 0.05 * Math.sin(s)], B: [0, 0, live.k * Math.sin(t * 1.1)] }); L('MAGOS', room.magos.u, room.magos.v, 0, 0); }
    const people = figures(st.figures, t, dt, live.k);
    for (const p of people) if (p.name === 'watch') L('watch', p.x, p.z, 0, p.rot);
    air.shades(q.cast ? [] : people);
    for (const s of room.floors) if (s.name === 'channel') { const long = s.u1 - s.u0 > s.v1 - s.v0, len = long ? s.u1 - s.u0 : s.v1 - s.v0, m = Math.max(1, Math.round(len / 110)); for (let k = 0; k < m; k++) lit.push({ u: long ? s.u0 + len * (k + 0.5) / m : (s.u0 + s.u1) / 2, y: 3, v: long ? (s.v0 + s.v1) / 2 : s.v0 + len * (k + 0.5) / m, c: G.map(x => x * 0.64), f: 0 }); }
    // the air: sparks over the braziers, pulses along the channels and down the links
    air.sparks(sparkSpots(room.fires, t, live.k), H / Math.tan(FOV / 2) / 2, look.light.spark);
    const pulses = pulseSpots(hall, live.flow, live.k), across = (u, v) => st.runs.some(r => r.segs.some(([a, c]) => a[1] === c[1] && Math.abs(2 * (a[1] - WALL) - v) < 1.5 && u >= 2 * Math.min(a[0], c[0]) - 1 && u <= 2 * Math.max(a[0], c[0]) + 1));
    air.runs([...pulses.map(p => ({ u: p.u, y: 0.3, v: p.v, size: RUN.channel, across: true, k: p.s })), ...st.beads.map(([u, v]) => ({ u, y: 2.7, v, size: RUN.link, across: across(u, v), k: 1 }))], G);
    for (const p of pulses) lit.push({ u: p.u, y: 4, v: p.v, c: G.map(x => 3.4 * x * p.s), f: 0 });
    paint(view, st, lords, now);
    const rl = `${roomKey}|${settings.roomWalls}|${(view.blocks ?? []).map(b => [b.name, b.x, b.y, b.w, b.h, b.color, !!b.zone, b.roomColor])}`; if (rl !== railKey && !(railKey && now - railed < 250)) { railKey = rl; railed = now; drop(rails); rails = mason(railsOf(view, look.hall)); dirty = true; }
    const ck = JSON.stringify(st.runs.map(r => r.segs)); if (ck !== cableKey) { cableKey = ck; drop(cables); cables = mason(cablesOf(st.runs, look.hall)); }
    if (models.send(q.cast)) dirty = true;

    // the hour
    const A = look.sky.night, B = look.sky.day, k = dayK, col = (o, a, b) => o.set(a).lerp(new THREE.Color(b), k);
    sun.color.setRGB(...A.sun.map((x, i) => mix(x, B.sun[i], k))); sun.intensity = mix(A.power, B.power, k); col(sky.color, A.sky, B.sky); col(sky.groundColor, A.ground, B.ground); sky.intensity = mix(A.amb, B.amb, k);
    col(scene.fog.color, A.fog, B.fog); col(shared.uSkyTop.value, A.top, B.top); col(shared.uSkyLow.value, A.low, B.low); shared.uNight.value = 1 - k; skies(k > 0.5 ? B : A); shared.uSkyT.value = live.k ? t % 3600 : 0; const span = Math.hypot(U, V); scene.fog.density = 0.24 / span * mix(1, 0.8, k);
    const env = envs[k > 0.5 ? 1 : 0].texture; if (scene.environment !== env) scene.environment = env; scene.environmentIntensity = mix(A.env, B.env, k); air.glow(mix(0.62, 1.9, k));
    const D = k > 0.5 ? B.dir : A.dir, dk = `${D}${q.shadow}${U}x${V}`; if (dk !== sun.key) {
      sun.key = dk; dirty = true; sun.target.position.set(U / 2, 0, V / 2); sun.position.set(U / 2 + D[0] * 1400, D[1] * 1400, V / 2 + D[2] * 1400); const c = sun.shadow.camera, r = span / 2 + 40; Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 200, far: 2800 }); c.updateProjectionMatrix();
      sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.normalBias = 1.2; sun.shadow.bias = -0.0006; }
    // the day through the windows
    air.beams(room.glass, k > 0.05 ? k : 0, t, w => sight[w]);

    shared.uT.value = t % 3600; shared.uAlive.value = live.k; renderer.info.reset();
    lights.draw(lit, U, V, t, live.k);
    cam.aspect = W / H; cam.near = Math.max(0.5, C3.cam.dist / 60); cam.far = C3.cam.dist * 4 + 9000; cam.position.set(...eye); cam.lookAt(...C3.cam.target); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const cast = q.cast ? people.length : 0; // the frame the last one leaves too, or its shadow would stay
    if (dirty || cast || castWas) { castWas = cast; renderer.shadowMap.needsUpdate = true; dirty = false; }
    renderer.autoClear = true; back?.draw(cam, W, H); renderer.setClearColor(0, anime ? 0 : 1); renderer.setRenderTarget(post.target(W, H, anime && dpr > 1.5 ? Math.min(2, ms) : ms, anime)); /* three pictures of a dense screen: half the samples, or their memory doubles */ renderer.render(scene, cam);
    post.finish({ glow: q.glow, expo: mix(A.expo, B.expo, k), day: k, anime, t: live.k ? t % 600 : 0, light: soft });
    if (refused) { const e = refused; refused = null; throw Object.assign(new Error(`hd shader: ${e}`), { anime }); } // anime: its own shaders may be what was refused: the HD view is tried
    sent++; C3.drawn({ mvp: C3.mvp(W / H), W, H, spots: st.figures, north: sight.north, mail: st.mail, face: room.face + 3.6 });
  }
  const { actorAt, mailAt, project, projectWall, dragged, dragging, moving } = C3;
  // freed whole: every buffer and texture goes with the context
  const dispose = () => { if (gone) return; gone = true; sets.end(); clearTimeout(wait); renderer.dispose(); if (!gl.isContextLost()) renderer.forceContextLoss(); };
  return { draw, dispose, readyFor: sets.want, refuse: sets.refuse, actorAt, mailAt, project, projectWall, dragged, dragging, moving, gl, camera: C3, quality: (m, smoothing) => { mode = m; light = smoothing === 'light'; }, stats: () => ({ tris: renderer.info.render.triangles, calls: renderer.info.render.calls, models: models.tris(), frames: sent }) };
}
