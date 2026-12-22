// The HD view's models, instanced: one mesh a model and a level of detail, filled each frame, sent only when it changed.
import * as THREE from './three.js';
import { FOV } from '../cam3d.js';
import { FIGURES, SHOULDER, rnd } from './figures.js';

// scene; art: models.js loadArt; stone, figM: the materials of a thing and of a figure; boxD, figD: the same in the shadow map
export function makeInstances(scene, art, { stone, figM, boxD, figD }) {
  const add = o => { o.frustumCulled = false; scene.add(o); return o; };
  // the gate's other leaf: its mirror, a mesh of its own (a mirrored instance would show its inside)
  const mirrored = m => ({ box: [-m.box[1], -m.box[0], ...m.box.slice(2)], lods: m.lods.map(g => { const c = g.clone(), p = c.attributes.position.array, n = c.attributes.normal.array, ix = c.index.array; for (let i = 0; i < p.length; i += 3) { p[i] = -p[i]; n[i] = -n[i]; } for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; return c; }) });
  if (art.models.LEAF) art.models['LEAF mirrored'] = mirrored(art.models.LEAF);
  const kinds = new Map(), M = new THREE.Matrix4(), Q = [new THREE.Vector3(), new THREE.Vector3()];
  // name: the piece the hall asks for; key: the model that stands for it in this world
  function kind(key, lod, name) {
    const k = `${key} ${lod}`; let b = kinds.get(k); if (b) return b;
    const m = art.models[key]; if (!m) return null;
    const fig = FIGURES.includes(name), base = m.lods[lod]; b = { fig, key, id: key.length * 131 + key.charCodeAt(0) * 7 + key.charCodeAt(key.length - 1), n: 0, cap: 0, mesh: null, was: null, name };
    b.grow = cap => {
      const g = base.clone(); g.setIndex(base.index); for (const a of Object.keys(base.attributes)) g.setAttribute(a, base.attributes[a]); // the vertices shared
      const inst = (key, w) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * w), w).setUsage(THREE.DynamicDrawUsage); g.setAttribute(key, a); return a; };
      const mesh = new THREE.InstancedMesh(g, fig ? figM : stone, cap); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.customDepthMaterial = fig ? figD : boxD;
      const a = { fx: inst('iFx', 4), ...(fig && { tint: inst('iTint', 4), A: inst('iA', 4), B: inst('iB', 4) }) };
      if (b.mesh) { mesh.instanceMatrix.array.set(b.mesh.instanceMatrix.array); for (const q in a) a[q].array.set(b.a[q].array); scene.remove(b.mesh); b.mesh.dispose(); }
      b.a = a; b.mesh = add(mesh); b.cap = cap; b.was = null; mesh.receiveShadow = true;
    };
    b.grow(8); kinds.set(k, b); return b;
  }
  let shades = 0, shadesWas = 0, tris = 0, near = 1.7, H = 1, eye = [0, 0, 0], own = new Map(), arm = SHOULDER, fire = 0;
  // a frame's start: nothing stands yet; at: the eye, h: the canvas' height, n: how large an art px must be for the fine model, models: the world's own, piece -> model; shoulder: its figures' arms, where they turn elsewhere; brazier: the colour of a brazier's fire (0: the model's)
  const begin = (at, h, n, models, shoulder = SHOULDER, brazier = 0) => { fire = brazier; eye = at; H = h; near = n; own = models; arm = shoulder; for (const b of kinds.values()) b.n = 0; };
  // o: { u, y, v, rot, s, sy, flip, on, seed, tint, A, B }
  function put(name, o) {
    if (o.flip) name = 'LEAF mirrored';
    const key = own.get(name) ?? name, m = art.models[key]; if (!m) return false;
    const s = o.s ?? 1, d = Math.hypot(o.u - eye[0], (o.y ?? 0) + 15 - eye[1], o.v - eye[2]), big = H / (2 * Math.tan(FOV / 2) * Math.max(1, d)), b = kind(key, name === 'WINDOW' /* its far model has lost the leading: a blank pane */ || big * s > near || !m.lods[1] ? 0 : 1, name);
    if (b.n === b.cap) b.grow(2 * b.cap);
    const i = b.n++, r = o.rot ?? 0, c = Math.cos(r), z = Math.sin(r), e = b.mesh.instanceMatrix.array;
    e.set([c * s, 0, -z * s, 0, 0, s * (o.sy ?? 1), 0, 0, z * s, 0, c * s, 0, o.u, o.y ?? 0, o.v, 1], 16 * i);
    if (!name.startsWith('TOWER') && (!b.fig || name === 'MAGOS')) for (const x of [b.id, o.u * 8, (o.y ?? 0) * 8, o.v * 8, r * 99]) shades = Math.imul(shades, 31) + (x | 0) | 0; // what casts, where it stands
    b.a.fx.setXYZW(i, o.on ?? 1, o.seed ?? rnd(o.u + 3.7 * o.v), o.storm ?? (name === 'BRAZIER' ? fire : 0), o.level ?? 1);
    if (b.fig) { b.a.tint.setXYZW(i, ...(o.tint ?? [0, 0, 0, 0])); b.a.A.setXYZW(i, ...(o.A ?? [0, 0, 0, 0])); b.a.B.setXYZW(i, ...(o.B ?? [0, 0, 0]), m.arm ?? arm[name] ?? SHOULDER[name]); }
    return true;
  }
  function send(cast) { // cast: the figures cast shadows. -> whether something that casts one moved (their map is drawn again)
    const moved = shades !== shadesWas; shadesWas = shades; shades = 0; tris = 0;
    for (const b of kinds.values()) {
      b.mesh.count = b.n; b.mesh.visible = b.n > 0; tris += b.n * b.mesh.geometry.index.count / 3; b.mesh.castShadow = !b.name.startsWith('TOWER') && (!b.fig || cast || b.name === 'MAGOS');
      const now = b.mesh.instanceMatrix.array, len = 16 * b.n; let same = b.was?.length === len; for (let i = 0; same && i < len; i++) same = now[i] === b.was[i];
      if (!same) { b.was = now.slice(0, len); b.mesh.instanceMatrix.needsUpdate = true; }
      if (b.fig) for (const x of ['tint', 'A', 'B']) b.a[x].needsUpdate = true;
      const fx = b.a.fx.array; let lit = b.lit?.length === 4 * b.n; for (let i = 0; lit && i < 4 * b.n; i++) lit = fx[i] === b.lit[i]; if (!lit) { b.lit = fx.slice(0, 4 * b.n); b.a.fx.needsUpdate = true; }
    }
    return moved;
  }
  // a world's set in (models: name -> unpack's, kept as '<name> <world>') or out: what drew it is freed
  function bring(models, world) { for (const [n, m] of Object.entries(models)) art.models[`${n} ${world}`] = m; if (models.LEAF) art.models[`LEAF mirrored ${world}`] = mirrored(models.LEAF); }
  function leave(world) {
    for (const key of Object.keys(art.models)) if (key.endsWith(` ${world}`)) { for (const g of art.models[key].lods) g.dispose(); delete art.models[key]; }
    for (const [k, b] of kinds) if (b.key.endsWith(` ${world}`)) { scene.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh.dispose(); kinds.delete(k); }
  }
  return { begin, put, send, bring, leave, forget: () => { for (const b of kinds.values()) b.was = null; }, tris: () => tris };
}
