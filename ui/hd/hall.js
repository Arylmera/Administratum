// The HD view (docs/superpowers/specs/2026-12-22-hd-view-design.md): the hall in fine models, on the 3D view's own plan,
// camera and picks (stage3d.js, cam3d.js). Same shape as hall3d.js makeHall3D: { draw, actorAt, mailAt, project, ... }.
import * as THREE from './three.js';
import { makeCam, FOV } from '../cam3d.js';
import { stageOf } from '../stage3d.js';
import { hallLight, magosVox } from '../hall3d.js';
import { sparkSpots, pulseSpots, beamTris } from '../air3d.js';
import { WALL } from '../layout.js';
import { T } from '../theme.js';
import { settings } from '../settings.js';
import { vistaOn } from '../vista.js';
import { loadArt } from './models.js';
import { hdMaterial, hdDepth, makeShared, SKY_AT } from './material.js';
import { makeLights, LIT } from './light.js';
import { makePost } from './post.js';
import { buildRoom, railsOf, cablesOf, paintFloor } from './room.js';
import { Boxes, linear } from './boxes.js';
import { lookOf } from './look.js';

// dpr: the most screen pixels a CSS px; ms: the edges' samples; shadow: the sun's map; near: how large an art px must be
// on screen for a piece's fine model; cast: the figures cast real shadows (else a soft one under each)
export const QUALITY = {
  low: { dpr: 1, ms: 0, shadow: 1024, near: 3.2, glow: 0, cast: false },
  medium: { dpr: 1.5, ms: 4, shadow: 2048, near: 1.7, glow: 0.16, cast: false },
  high: { dpr: 2, ms: 4, shadow: 4096, near: 0.95, glow: 0.18, cast: true },
};
const FIGURES = ['scribe', 'scribe_sit', 'adept', 'watch', 'MAGOS'], SHOULDER = { scribe: 31, scribe_sit: 28.5, adept: 21.4, watch: 31.8, MAGOS: 33 };
const mix = (a, b, k) => a + (b - a) * k, rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export async function makeHallHD(canvas, { quality = 'medium', onLost } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false });
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // post.js does both
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
  let refused = null; renderer.debug.onShaderError = (g, p, v, f) => { refused = `${g.getProgramInfoLog(p)} ${g.getShaderInfoLog(v)} ${g.getShaderInfoLog(f)}`; };
  const art = await loadArt(Math.min(8, renderer.capabilities.getMaxAnisotropy())).catch(e => { renderer.dispose(); renderer.forceContextLoss(); throw e; }), shared = makeShared(art), lights = makeLights(renderer), post = makePost(renderer), C3 = makeCam(canvas);
  shared.tLight.value = lights.colour; shared.tDir.value = lights.from;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV * 180 / Math.PI, 1, 1, 9000); scene.fog = new THREE.FogExp2(0, 0.0002);
  const sun = new THREE.DirectionalLight(0xffffff, 1), sky = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); sun.castShadow = true; scene.add(sun, sun.target, sky);
  const stone = hdMaterial(shared), floorM = hdMaterial(shared, { floor: true }), figM = hdMaterial(shared, { fig: true }), figD = hdDepth(shared, { fig: true }), boxD = hdDepth(shared);
  const add = (scn, o) => { o.frustumCulled = false; scn.add(o); return o; };

  // ---- the kinds: one instanced mesh a model and a level of detail, filled each frame, sent only when it changed ----
  { // the gate's other leaf: its mirror, a mesh of its own (a mirrored instance would show its inside)
    const m = art.models.LEAF; art.models['LEAF mirrored'] = { box: [-m.box[1], -m.box[0], ...m.box.slice(2)], lods: m.lods.map(g => { const c = g.clone(), p = c.attributes.position.array, n = c.attributes.normal.array, ix = c.index.array; for (let i = 0; i < p.length; i += 3) { p[i] = -p[i]; n[i] = -n[i]; } for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; return c; }) };
  }
  const kinds = new Map(), M = new THREE.Matrix4(), Q = [new THREE.Vector3(), new THREE.Vector3()];
  function kind(name, lod) {
    const k = `${name} ${lod}`; let b = kinds.get(k); if (b) return b;
    const m = art.models[name]; if (!m) return null;
    const fig = FIGURES.includes(name), base = m.lods[lod]; b = { fig, id: name.length * 131 + name.charCodeAt(0) * 7 + name.charCodeAt(name.length - 1), n: 0, cap: 0, mesh: null, was: null, name };
    b.grow = cap => {
      const g = base.clone(); g.setIndex(base.index); for (const a of Object.keys(base.attributes)) g.setAttribute(a, base.attributes[a]); // the vertices shared
      const inst = (key, w) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * w), w).setUsage(THREE.DynamicDrawUsage); g.setAttribute(key, a); return a; };
      const mesh = new THREE.InstancedMesh(g, fig ? figM : stone, cap); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.customDepthMaterial = fig ? figD : boxD;
      const a = { fx: inst('iFx', 4), ...(fig && { tint: inst('iTint', 3), A: inst('iA', 4), B: inst('iB', 4) }) };
      if (b.mesh) { mesh.instanceMatrix.array.set(b.mesh.instanceMatrix.array); for (const q in a) a[q].array.set(b.a[q].array); scene.remove(b.mesh); b.mesh.dispose(); }
      b.a = a; b.mesh = add(scene, mesh); b.cap = cap; b.was = null; mesh.receiveShadow = true;
    };
    b.grow(8); kinds.set(k, b); return b;
  }
  let castWas = 0, shades = 0, shadesWas = 0, tris = 0, near = 1.7, H = 1, eye = [0, 0, 0], q = QUALITY[quality] ?? QUALITY.medium;
  // o: { u, y, v, rot, s, sy, flip, on, seed, tint, A, B }
  function put(name, o) {
    if (o.flip) name = 'LEAF mirrored'; else if (look.models.includes(name)) name += ` ${T.id}`;
    const m = art.models[name]; if (!m) return false;
    const s = o.s ?? 1, d = Math.hypot(o.u - eye[0], (o.y ?? 0) + 15 - eye[1], o.v - eye[2]), big = H / (2 * Math.tan(FOV / 2) * Math.max(1, d)), b = kind(name, big * s > near || !m.lods[1] ? 0 : 1);
    if (b.n === b.cap) b.grow(2 * b.cap);
    const i = b.n++, r = o.rot ?? 0, c = Math.cos(r), z = Math.sin(r), e = b.mesh.instanceMatrix.array;
    e.set([c * s, 0, -z * s, 0, 0, s * (o.sy ?? 1), 0, 0, z * s, 0, c * s, 0, o.u, o.y ?? 0, o.v, 1], 16 * i);
    if (!name.startsWith('TOWER') && (!b.fig || name === 'MAGOS')) for (const x of [b.id, o.u * 8, (o.y ?? 0) * 8, o.v * 8, r * 99]) shades = Math.imul(shades, 31) + (x | 0) | 0; // what casts, where it stands
    b.a.fx.setXYZW(i, o.on ?? 1, o.seed ?? rnd(o.u + 3.7 * o.v), 1, 1);
    if (b.fig) { b.a.tint.setXYZ(i, ...(o.tint ?? [1, 1, 1])); b.a.A.setXYZW(i, ...(o.A ?? [0, 0, 0, 0])); b.a.B.setXYZW(i, ...(o.B ?? [0, 0, 0]), SHOULDER[name]); }
    return true;
  }
  function send() { // -> whether something that casts a shadow moved (their map is drawn again)
    const moved = shades !== shadesWas; shadesWas = shades; shades = 0; tris = 0;
    for (const b of kinds.values()) {
      b.mesh.count = b.n; b.mesh.visible = b.n > 0; tris += b.n * b.mesh.geometry.index.count / 3; b.mesh.castShadow = !b.name.startsWith('TOWER') && (!b.fig || q.cast || b.name === 'MAGOS');
      const now = b.mesh.instanceMatrix.array, len = 16 * b.n; let same = b.was?.length === len; for (let i = 0; same && i < len; i++) same = now[i] === b.was[i];
      if (!same) { b.was = now.slice(0, len); b.mesh.instanceMatrix.needsUpdate = true; }
      if (b.fig) for (const x of ['tint', 'A', 'B']) b.a[x].needsUpdate = true;
      const fx = b.a.fx.array; let lit = b.lit?.length === 4 * b.n; for (let i = 0; lit && i < 4 * b.n; i++) lit = fx[i] === b.lit[i]; if (!lit) { b.lit = fx.slice(0, 4 * b.n); b.a.fx.needsUpdate = true; }
    }
    return moved;
  }

  // ---- what is built once a hall: the masonry, the painted floor, the glass, the city ----
  let look = null, painted = 0, railed = 0, room = null, roomKey = '', railKey = '', cableKey = '', paintKey = '', built = {}, rails = null, cables = null, dirty = true;
  const mason = (b, m = stone) => { if (b.empty) return null; const o = add(scene, new THREE.Mesh(b.geometry(), m)); o.receiveShadow = o.castShadow = true; o.customDepthMaterial = boxD; return o; };
  const drop = o => { if (o) { scene.remove(o); o.geometry.dispose(); } };
  const glassM = new THREE.ShaderMaterial({ uniforms: { t: { value: art.glass }, power: { value: 1 }, ink: { value: new THREE.Color(1, 1, 1) } }, transparent: false,
    vertexShader: 'varying vec2 q; void main() { q = uv; vec4 w = vec4(position, 1.);\n#ifdef USE_INSTANCING\nw = instanceMatrix * w;\n#endif\ngl_Position = projectionMatrix * modelViewMatrix * w; }',
    fragmentShader: 'uniform sampler2D t; uniform float power; uniform vec3 ink; varying vec2 q; void main() { vec3 c = texture2D(t, q).rgb; float a = .75 + .5 * smoothstep(.1, .8, q.y); gl_FragColor = vec4(c * ink * power * a, 1.); }' });
  // the window's pane: the frame's pointed arch (tools/hd_art furniture.py window), a hair wider
  const pane = (() => {
    const w = 29.6, y0 = 7, ys = 66, P = [[-w / 2, y0], [w / 2, y0]]; for (let k = 0; k <= 10; k++) { const a = Math.PI / 3 * k / 10; P.push([-w / 2 + w * Math.cos(a), ys + w * Math.sin(a)]); } for (let k = 9; k >= 0; k--) { const a = Math.PI / 3 * k / 10; P.push([w / 2 - w * Math.cos(a), ys + w * Math.sin(a)]); }
    const g = new THREE.BufferGeometry(), top = ys + w * 0.866, n = P.length; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P.flatMap(([x, y]) => [18 + x, y, 0.9])), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(P.flatMap(([x, y]) => [x / w + 0.5, (y - y0) / (top - y0)])), 2));
    g.setIndex(Array.from({ length: n - 2 }, (_, i) => [0, i + 1, i + 2]).flat()); return g;
  })();
  let glass = null, patches = null;
  const patchM = new THREE.ShaderMaterial({ uniforms: { t: { value: art.glass }, power: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D t; uniform float power; varying vec2 q; void main() { vec3 c = texture2D(t, vec2(q.x, q.y), 2.5).rgb; vec2 e = min(q, 1. - q); float a = smoothstep(0., .12, e.x) * smoothstep(0., .1, e.y); gl_FragColor = vec4(c * c * a * power, 1.); }' });
  const beamM = new THREE.ShaderMaterial({ uniforms: { ink: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float a; varying float k; void main() { k = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 ink; varying float k; void main() { gl_FragColor = vec4(ink * k, 1.); }' });
  const beams = add(scene, new THREE.Mesh(new THREE.BufferGeometry(), beamM)); beams.renderOrder = 3; beams.visible = false;
  const blobs = add(scene, new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 q; void main() { q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 q; void main() { float a = max(0., 1. - dot(q, q)); gl_FragColor = vec4(0., 0., 0., a * a * .62); }' }), 128)); blobs.renderOrder = 1;
  const sparks = add(scene, new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: 1 } }, vertexShader: 'attribute vec4 ink; varying vec4 c; uniform float px; void main() { c = ink; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = clamp(px * ink.w / -p.z, 1.5, 26.); }', fragmentShader: 'varying vec4 c; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(c.rgb * max(0., 1. - d * d), 1.); }' })));
  const dome = add(scene, new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: shared,
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position.z = 0.; }', fragmentShader: `${SKY_AT} varying vec3 d; void main() { gl_FragColor = vec4(skyAt(normalize(d)), 1.); }` }))); dome.renderOrder = -10;

  function newRoom(hall) {
    for (const o of Object.values(built)) drop(o);
    room = buildRoom(hall); built = { always: mason(room.always), ...Object.fromEntries(Object.entries(room.wall).map(([w, b]) => [w, mason(b)])), lowS: mason(room.low.south), lowE: mason(room.low.east) };
    const f = new Boxes(); f.box(0, room.U, -1, 0, 0, room.V, { hex: '#a29c92', layer: 'flag', tile: 112, faces: 't' }); built.floor = mason(f, floorM); built.floor.castShadow = false;
    drop(glass); glass = add(scene, new THREE.InstancedMesh(pane, glassM, Math.max(1, room.glass.length)));
    // where each window's light falls: its glass laid on the floor before it, spreading
    drop(patches); const P = [], uv = [], ix = [];
    for (const w of room.glass) { const c = Math.cos(w.rot), s = Math.sin(w.rot), n = P.length / 3; for (const [x, z, a, b] of [[1, 34, 0, 0], [35, 34, 1, 0], [48, 122, 1, 1], [-4, 122, 0, 1]]) { P.push(w.u + x * c + z * s, 0.5, w.v + z * c - x * s); uv.push(a, b); } ix.push(n, n + 2, n + 1, n, n + 3, n + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); patches = add(scene, new THREE.Mesh(g, patchM)); patchM.side = THREE.DoubleSide; patches.renderOrder = 2;
    room.magos = magosVox(hall); shared.uHall.value.set(room.U, room.V); dirty = true; paintKey = railKey = '';
    // the city: towers standing in the fog all round, far lower than the floor
    const R = Math.hypot(room.U, room.V) / 2, city = room.city = [];
    for (let k = 0; k < 110; k++) { const a = 2.39996 * k + rnd(k) * 0.5, r = R * (1.75 + 6 * Math.sqrt((k + 1) / 110)), wide = 1 + rnd(k + 9) * 1.1, sy = 0.95 + 0.5 * rnd(k + 7), top = -260 + 620 * rnd(k + 5) + 40 * r / R; city.push(['TOWER_' + k % 3, { u: room.U / 2 + r * Math.cos(a), y: top - 1194 * wide * sy, v: room.V / 2 + r * Math.sin(a), rot: Math.floor(4 * rnd(k + 2)) * Math.PI / 2 + 0.2 * rnd(k), s: 5 * wide, sy }]); }
  }
  function paint(view, st, lords, at) {
    const k = `${roomKey}|${T.id}|${JSON.stringify(view.plaques3d ?? [])}|${(view.blocks ?? []).map(b => [b.name, b.x, b.y, b.w, b.h, b.color, b.empty, !!b.zone, b.roomColor])}|${st.pieces.map(p => [p.kind, p.u, p.v])}|${[...lords]}|${st.mail.length}`;
    if (k === paintKey || (paintKey && at - painted < 250)) return; paintKey = k; painted = at; // a glide moves it every frame: four times a second then
    // what stands on the floor shades it: a piece that goes with its wall leaves no shade behind
    const foot = (name, u, v, r = 0) => { const [a0, a1, b0, b1] = art.models[name]?.box ?? [0, 0, 0, 0], c = Math.round(Math.cos(r)), s = Math.round(Math.sin(r)), X = [a0 * c + b0 * s, a1 * c + b1 * s], Z = [b0 * c - a0 * s, b1 * c - a1 * s]; return { u0: u + Math.min(...X), u1: u + Math.max(...X), v0: v + Math.min(...Z), v1: v + Math.max(...Z) }; };
    const feet = [...room.put.filter(p => !p.wall && !(p.y > 2) && !p.name.startsWith('LOOSE')).map(p => foot(p.flip ? 'LEAF mirrored' : p.name, p.u, p.v, p.rot)), ...st.pieces.map(p => foot(p.kind, p.u, p.v)), ...st.mail.map(m => m.foot)];
    paintFloor(room, view, feet, lords, look.paint).forEach((c, i) => {
      const u = i ? shared.uGlow : shared.uPaint; u.value?.dispose(); const t = new THREE.CanvasTexture(c);
      Object.assign(t, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) }); u.value = t;
    });
  }

  // ---- what metal mirrors: a dim nave with candle rows and a window, by night and by day ----
  let envs = null;
  function mirrors() {
    const pm = new THREE.PMREMGenerator(renderer), one = day => {
      const s = new THREE.Scene(), box = (x, y, z, w, h, d, c, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
      box(0, 0, 0, 40, 22, 40, day ? [0.34, 0.3, 0.26] : [0.055, 0.05, 0.055], 1); box(0, 10.9, 0, 39, 0.1, 39, day ? [0.8, 0.85, 1] : [0.1, 0.13, 0.24], 1); box(0, -10.9, 0, 39, 0.1, 39, [0.09, 0.06, 0.045], 1);
      for (let k = -3; k <= 3; k++) { box(k * 5, -2, -18, 1, 1.4, 0.2, [1, 0.5, 0.18], 9); box(-18, -2, k * 5, 0.2, 1.4, 1, [1, 0.5, 0.18], 9); box(18, 3, k * 5, 0.2, 6, 1.6, day ? [1, 0.9, 0.75] : [0.25, 0.35, 0.7], day ? 5 : 1.6); box(k * 5, 3, 18, 1.6, 6, 0.2, day ? [1, 0.9, 0.75] : [0.25, 0.35, 0.7], day ? 5 : 1.2); }
      box(8, -3, -17, 4, 3, 0.2, [0.15, 1, 0.4], 2.4); const t = pm.fromScene(s, 0.03); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return t;
    };
    envs?.forEach(t => t.dispose()); envs = [one(false), one(true)]; pm.dispose();
  }
  mirrors();
  // lost once: it comes back, or within 5 s the caller is told; lost twice: told at once
  let lost = 0, gone = false, wait = 0;
  canvas.addEventListener('webglcontextlost', () => { if (gone) return; if (++lost > 1) onLost?.(); else wait = setTimeout(() => onLost?.(), 5000); });
  if (gl.isContextLost()) { lost = 1; wait = setTimeout(() => onLost?.(), 5000); } // while its art was loading
  canvas.addEventListener('webglcontextrestored', () => { clearTimeout(wait); if (gone) return; mirrors(); dirty = true; for (const b of kinds.values()) b.was = null; });

  // ---- the figures: eased where they stand and turn, posed by what they do ----
  const folk = new Map(); let lastT = 0;
  const tintOf = f => linear((f.kind === 'adept' ? f.over?.q ?? T.px.q : f.over?.R ?? T.px.R) ?? '#8c2c1c').map(x => Math.min(1, x * (f.rank === 'high' ? 0.55 : f.rank === 'novice' ? 1.6 : 0.85)));
  function person(f, t, dt, alive) {
    const id = f.a.id ?? f.a; let p = folk.get(id); const lying = f.y > 0, sit = !!f.seat && f.kind === 'scribe' || lying;
    if (!p || Math.hypot(p.x - f.x, p.z - f.z) > 90) folk.set(id, p = { x: f.x, z: f.z, rot: f.rot * Math.PI / 2, amt: 0, ph: 0, seed: rnd(folk.size * 7.3 + 1), hy: 0, hp: 0, al: 0, ar: 0 });
    p.seen = t; const e = Math.min(1, dt * 14), x0 = p.x, z0 = p.z; p.x += (f.x - p.x) * e; p.z += (f.z - p.z) * e;
    const walk = f.a.pose === 'walk', v = Math.hypot(p.x - x0, p.z - z0), to = walk && v > 0.05 ? Math.atan2(f.x - x0, f.z - z0) : f.rot * Math.PI / 2; let d = (to - p.rot) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; p.rot += d * Math.min(1, dt * 9);
    p.ph += v * 0.32; p.amt += ((walk ? 1 : 0) - p.amt) * Math.min(1, dt * 8);
    const s = t + p.seed * 60, busy = f.a.s?.status === 'busy' || (f.a.h && f.seat), g = f.gesture; let hy = 0.22 * Math.sin(s * 0.31) * Math.sin(s * 0.17), hp = 0, al = 0, ar = 0;
    if (sit && busy) { hp = 0.2 + 0.05 * Math.sin(s * 0.9); hy = 0.16 * Math.sin(s * 0.6); ar = 0.05 * Math.sin(s * 9) * (Math.sin(s * 0.8) > -0.3 ? 1 : 0); al = 0.04 * Math.sin(s * 7 + 1) * (Math.sin(s * 0.5) > 0 ? 1 : 0); }
    if (lying) hp = 0.5; if (g === 'think') { hp = 0.12; ar = 0.75; } else if (g === 'wonder') { hy = 0.6 * Math.sin(s * 1.4); hp = -0.25; al = 0.35; } else if (g === 'stretch') { al = ar = 1.7; hp = -0.35; }
    if (f.a.s?.status === 'waiting') ar = 1.5 + 0.12 * Math.sin(s * 4) * alive;
    const k = Math.min(1, dt * 7); p.hy += (hy * (alive ? 1 : 0.3) - p.hy) * k; p.hp += (hp - p.hp) * k; p.al += (al - p.al) * k; p.ar += (ar - p.ar) * k;
    const name = f.kind === 'scribe' ? (sit ? 'scribe_sit' : 'scribe') : f.kind;
    put(name, { u: p.x, y: 0, v: p.z, rot: p.rot, seed: p.seed, tint: tintOf(f), A: [p.ph, p.amt, p.hy, p.hp], B: [p.al, p.ar, alive * Math.sin(s * 1.5)] });
    return { ...p, name, r: f.kind === 'adept' ? 13 : 17 };
  }

  let mode = quality, dayK = null, sent = 0;
  function draw(view, actors, now = performance.now()) {
    const hall = view.hall, live = view.live ?? { k: 0, flow: 0, t: now / 1000 }, t = live.t, dt = Math.min(0.25, Math.max(0, t - lastT)), night = Math.min(1, Math.max(0, ((view.level?.dark ?? 0.18) - 0.18) / 0.6)), day = view.level?.beams ? 1 : 1 - night; lastT = t;
    dayK = dayK === null ? day : dayK + (day - dayK) * Math.min(1, dt * 1.5); q = QUALITY[mode] ?? QUALITY.medium; near = q.near;
    const dpr = Math.min(q.dpr, devicePixelRatio || 1), W = Math.max(1, canvas.clientWidth * dpr | 0); H = Math.max(1, canvas.clientHeight * dpr | 0);
    if (canvas.width !== W || canvas.height !== H) renderer.setSize(W, H, false);
    C3.step(view, W, H, now); eye = C3.eye();
    if (T.gen !== look?.gen) { look = Object.assign(lookOf(), { gen: T.gen }); /* T.px is one object for good: its gen tells a new world */ shared.uOwn.value = look.own ? 1 : 0; shared.uPlate.value = look.plate; for (const [u, c] of [['uRed', look.red], ['uBrass', look.brass], ['uPhos', look.phos], ['uStone', look.stone]]) shared[u].value.setRGB(...c); glassM.uniforms.ink.value.setRGB(...look.glass); }
    const G = look.light.flow, rk = `${T.id}:${hall.key ?? ''}:${hall.w}x${hall.h}:${settings.hallPlan}`; if (rk !== roomKey) { roomKey = rk; newRoom(hall); }
    const U = room.U, V = room.V, sight = C3.sight(U, V), lit = [], L = (name, u, v, y, rot, sy = 1, k = 1) => { for (const [a, b, c, ink, s, f] of LIT[name] ?? []) { const cs = Math.cos(rot), sn = Math.sin(rot); lit.push({ u: u + a * cs + c * sn, y: y + b * sy, v: v + c * cs - a * sn, c: look.light[ink].map(x => x * s * k * 12), f }); } };
    for (const b of kinds.values()) b.n = 0;
    for (const w of ['north', 'west', 'south', 'east']) { const o = built[w]; if (o && o.visible !== sight[w]) { o.visible = sight[w]; dirty = true; } }
    built.lowS.visible = !sight.south; built.lowE.visible = !sight.east;
    for (const p of room.put) if (!p.wall || sight[p.wall]) { put(p.name, p); L(p.name, p.u, p.v, p.y, p.rot, p.sy); }
    let n = 0; for (const w of room.glass) if (sight[w.wall]) { const c = Math.cos(w.rot), s = Math.sin(w.rot); M.set(c, 0, s, w.u, 0, w.sy, 0, w.y, -s, 0, c, w.v, 0, 0, 0, 1); glass.setMatrixAt(n++, M); } glass.count = n; glass.instanceMatrix.needsUpdate = true;
    if (vistaOn()) for (const [name, o] of q.cast || q.ms ? room.city : room.city.slice(0, 55)) { o.on = 1 - dayK; put(name, o); } // its windows out by day
    // the plan's pieces and people (stage3d.js)
    const st = stageOf(view, actors, now, { feet: room.feet, halves: (F, i, over, face, map, s) => ({ hu: 13 * s / 1.3, hv: 11 * s / 1.3 }) }), lords = new Set([...actors.values()].map(a => a.s?.parent).filter(Boolean));
    for (const p of st.pieces) { put(p.kind, { u: p.u, v: p.v, on: p.on ? 1 : 0, seed: rnd(p.u + p.v * 1.7) }); if (p.on) L(p.kind, p.u, p.v, 0, 0); }
    for (const { d, foot } of st.mail) put(d.kind === 'shelf' ? 'SHELF_ARCHIVE' : 'MAILBOX', { u: foot.u0, v: foot.v0 });
    if (room.magos) { const s = t * 0.5; put('MAGOS', { u: room.magos.u, v: room.magos.v, seed: 0.5, A: [0, 0, live.k * 0.22 * Math.sin(s * 0.7), 0.06 + 0.05 * Math.sin(s)], B: [0, 0, live.k * Math.sin(t * 1.1)] }); L('MAGOS', room.magos.u, room.magos.v, 0, 0); }
    const people = st.figures.map(f => person(f, t, dt, live.k)); for (const [id, p] of folk) if (p.seen !== t) folk.delete(id);
    for (const p of people) if (p.name === 'watch') L('watch', p.x, p.z, 0, p.rot);
    blobs.count = q.cast ? 0 : Math.min(128, people.length); for (let i = 0; i < blobs.count; i++) { const p = people[i]; M.makeScale(p.r, 1, p.r * 0.9).setPosition(p.x, 0.7, p.z); blobs.setMatrixAt(i, M); } blobs.instanceMatrix.needsUpdate = true;
    for (const s of room.floors) if (s.name === 'channel') { const long = s.u1 - s.u0 > s.v1 - s.v0, len = long ? s.u1 - s.u0 : s.v1 - s.v0, m = Math.max(1, Math.round(len / 110)); for (let k = 0; k < m; k++) lit.push({ u: long ? s.u0 + len * (k + 0.5) / m : (s.u0 + s.u1) / 2, y: 3, v: long ? (s.v0 + s.v1) / 2 : s.v0 + len * (k + 0.5) / m, c: G.map(x => x * 0.64), f: 0 }); }
    // the air: sparks over the braziers, pulses along the channels and down the links
    const S = [], ink = []; for (const [u, y, v] of sparkSpots(room.fires, t, live.k)) { S.push(u, y, v); ink.push(4, 1.5, 0.35, 1.3); }
    for (const p of pulseSpots(hall, live.flow, live.k)) { S.push(p.u, 2, p.v); ink.push(...G.map(x => 0.05 + 1.5 * x), 9 * p.s); lit.push({ u: p.u, y: 4, v: p.v, c: G.map(x => 3.4 * x * p.s), f: 0 }); }
    for (const [u, v] of st.beads) { S.push(u, 3, v); ink.push(...G.map(x => 0.3 + 4.8 * x), 7); }
    if (S.length) { const g = sparks.geometry; if ((g.attributes.position?.count ?? 0) < S.length / 3) { g.dispose(); const cap = 96 + S.length; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * cap), 3)); g.setAttribute('ink', new THREE.BufferAttribute(new Float32Array(4 * cap), 4)); } g.attributes.position.array.set(S); g.attributes.ink.array.set(ink); g.attributes.position.needsUpdate = g.attributes.ink.needsUpdate = true; g.setDrawRange(0, S.length / 3); } sparks.visible = S.length > 0; sparks.material.uniforms.px.value = H / Math.tan(FOV / 2) / 2;
    paint(view, st, lords, now);
    const rl = `${roomKey}|${settings.roomWalls}|${(view.blocks ?? []).map(b => [b.name, b.x, b.y, b.w, b.h, b.color, !!b.zone, b.roomColor])}`; if (rl !== railKey && !(railKey && now - railed < 250)) { railKey = rl; railed = now; drop(rails); rails = mason(railsOf(view)); dirty = true; }
    const ck = JSON.stringify(st.runs.map(r => r.segs)); if (ck !== cableKey) { cableKey = ck; drop(cables); cables = mason(cablesOf(st.runs)); }
    if (send()) dirty = true;

    // the hour
    const A = look.sky.night, B = look.sky.day, k = dayK, col = (o, a, b) => o.set(a).lerp(new THREE.Color(b), k);
    sun.color.setRGB(...A.sun.map((x, i) => mix(x, B.sun[i], k))); sun.intensity = mix(A.power, B.power, k); col(sky.color, A.sky, B.sky); col(sky.groundColor, A.ground, B.ground); sky.intensity = mix(A.amb, B.amb, k);
    col(scene.fog.color, A.fog, B.fog); col(shared.uSkyTop.value, A.top, B.top); col(shared.uSkyLow.value, A.low, B.low); shared.uNight.value = 1 - k; shared.uSkyT.value = live.k ? t % 3600 : 0; const span = Math.hypot(U, V); scene.fog.density = 0.24 / span * mix(1, 0.8, k);
    const env = envs[k > 0.5 ? 1 : 0].texture; if (scene.environment !== env) scene.environment = env; scene.environmentIntensity = mix(A.env, B.env, k); glassM.uniforms.power.value = mix(0.62, 1.9, k); patchM.uniforms.power.value = mix(0.2, 0.34, k); patches.visible = true;
    const D = k > 0.5 ? B.dir : A.dir, dk = `${D}${q.shadow}${U}x${V}`; if (dk !== sun.key) {
      sun.key = dk; dirty = true; sun.target.position.set(U / 2, 0, V / 2); sun.position.set(U / 2 + D[0] * 1400, D[1] * 1400, V / 2 + D[2] * 1400); const c = sun.shadow.camera, r = span / 2 + 40; Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 200, far: 2800 }); c.updateProjectionMatrix();
      sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.normalBias = 1.2; sun.shadow.bias = -0.0006; }
    // the day's shafts, on the 3D view's own triangles (air3d.js beamTris)
    beams.visible = k > 0.05 && live.k > 0; if (beams.visible) { const X = beamTris(room.windows, U, V, t, live.k, w => sight[w]), m = X.length / 7, g = beams.geometry; if ((g.attributes.a?.count ?? 0) < m) { g.dispose(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6 * m), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(2 * m), 1).setUsage(THREE.DynamicDrawUsage)); } const P = g.attributes.position.array, a = g.attributes.a.array; for (let i = 0; i < m; i++) { P.set(X.subarray(7 * i, 7 * i + 3), 3 * i); a[i] = X[7 * i + 4] ? 0 : X[7 * i + 3]; } g.attributes.position.needsUpdate = g.attributes.a.needsUpdate = true; g.setDrawRange(0, m); beamM.uniforms.ink.value.set(1.1, 0.9, 0.62).multiplyScalar(k); }

    shared.uT.value = t % 3600; shared.uAlive.value = live.k; renderer.info.reset();
    lights.draw(lit, U, V, t, live.k);
    cam.aspect = W / H; cam.near = Math.max(0.5, C3.cam.dist / 60); cam.far = C3.cam.dist * 4 + 9000; cam.position.set(...eye); cam.lookAt(...C3.cam.target); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const cast = q.cast ? people.length : 0; // the frame the last one leaves too, or its shadow would stay
    if (dirty || cast || castWas) { castWas = cast; renderer.shadowMap.needsUpdate = true; dirty = false; }
    renderer.autoClear = true; renderer.setClearColor(0, 1); renderer.setRenderTarget(post.target(W, H, q.ms)); renderer.render(scene, cam);
    post.finish({ glow: q.glow, expo: mix(A.expo, B.expo, k), day: k });
    if (refused) { const e = refused; refused = null; throw new Error(`hd shader: ${e}`); }
    sent++; C3.drawn({ mvp: C3.mvp(W / H), W, H, spots: st.figures, north: sight.north, mail: st.mail, face: room.face + 3.6 });
  }
  const { actorAt, mailAt, project, projectWall, dragged, dragging, moving } = C3;
  // freed whole: every buffer and texture goes with the context
  const dispose = () => { if (gone) return; gone = true; clearTimeout(wait); renderer.dispose(); if (!gl.isContextLost()) renderer.forceContextLoss(); };
  return { draw, dispose, actorAt, mailAt, project, projectWall, dragged, dragging, moving, gl, camera: C3, quality: m => { mode = m; }, stats: () => ({ tris: renderer.info.render.triangles, calls: renderer.info.render.calls, models: tris, frames: sent }) };
}
