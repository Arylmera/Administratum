// What the HD view draws with no model: the stained glass and its light on the floor, the day's shafts, the soft shade
// under each figure, the lights running in the channels and down the links, the sparks, the sky.
import * as THREE from './three.js';
import { SKY_AT } from './material.js';

// Half a running light's length and width, art px: a channel's stays inside the rails, a link's is no wider than its cable
export const RUN = { channel: [15, 5], link: [6, 2.2] };

// shared: material.js makeShared; glassMap: the stained glass' texture
export function makeAir(scene, shared, glassMap) {
  const add = o => { o.frustumCulled = false; scene.add(o); return o; }, drop = o => { if (o) { scene.remove(o); o.geometry.dispose(); o.dispose?.(); } }, M = new THREE.Matrix4();
  const glassM = new THREE.ShaderMaterial({ uniforms: { ...shared, t: { value: glassMap }, power: { value: 1 }, ink: { value: new THREE.Color(1, 1, 1) }, kind: { value: 0 }, low: { value: new THREE.Color() }, top: { value: new THREE.Color() } }, transparent: false,
    vertexShader: 'varying vec2 q; varying vec3 at; void main() { q = uv; vec4 w = vec4(position, 1.);\n#ifdef USE_INSTANCING\nw = instanceMatrix * w;\n#endif\nat = w.xyz; gl_Position = projectionMatrix * modelViewMatrix * w; }',
    fragmentShader: SKY_AT + 'uniform sampler2D t; uniform float power, kind; uniform vec3 ink, low, top; varying vec2 q; varying vec3 at; void main() { if (kind > 1.5) { gl_FragColor = vec4(skyAt(normalize(at - cameraPosition)) * 1.6 + low * mix(.25, .03, uNight), 1.); return; } if (kind > .5) { gl_FragColor = vec4(mix(low, top, smoothstep(.05, .95, q.y)) * power * 1.3, 1.); return; } vec3 c = texture2D(t, q).rgb; float a = .75 + .5 * smoothstep(.1, .8, q.y); gl_FragColor = vec4(c * ink * power * a, 1.); }' });
  // the window's pane: the frame's pointed arch (tools/hd_art furniture.py window), a hair wider
  const paneOf = (S = {}) => { // S: look.js hall.window
    if (S.shape && S.shape !== 'arch') { const w = S.w ?? 26, y0 = S.y0 ?? 8, y1 = S.y1 ?? 88, g = new THREE.BufferGeometry(), R = S.shape === 'round', cy = (y0 + y1) / 2, r = w / 2, N = R ? 28 : 4, Q = R ? Array.from({ length: N }, (_, i) => [r * Math.cos(2 * Math.PI * i / N), cy + r * Math.sin(2 * Math.PI * i / N)]) : [[-r, y0], [r, y0], [r, y1], [-r, y1]], b0 = R ? cy - r : y0, b1 = R ? cy + r : y1;
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Q.flatMap(([x, y]) => [18 + x, y, 0.9])), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Q.flatMap(([x, y]) => [x / w + 0.5, (y - b0) / (b1 - b0)])), 2)); g.setIndex(Array.from({ length: N - 2 }, (_, i) => [0, i + 1, i + 2]).flat()); return g; }
    const w = 29.6, y0 = 7, ys = 66, P = [[-w / 2, y0], [w / 2, y0]]; for (let k = 0; k <= 10; k++) { const a = Math.PI / 3 * k / 10; P.push([-w / 2 + w * Math.cos(a), ys + w * Math.sin(a)]); } for (let k = 9; k >= 0; k--) { const a = Math.PI / 3 * k / 10; P.push([w / 2 - w * Math.cos(a), ys + w * Math.sin(a)]); }
    const g = new THREE.BufferGeometry(), top = ys + w * 0.866, n = P.length; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P.flatMap(([x, y]) => [18 + x, y, 0.9])), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(P.flatMap(([x, y]) => [x / w + 0.5, (y - y0) / (top - y0)])), 2));
    g.setIndex(Array.from({ length: n - 2 }, (_, i) => [0, i + 1, i + 2]).flat()); return g;
  };
  let shade = 1, glass = null, patches = null;
  const patchM = new THREE.ShaderMaterial({ uniforms: { t: { value: glassMap }, power: { value: 1 }, kind: { value: 0 }, top: { value: new THREE.Color() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D t; uniform float power, kind; uniform vec3 top; varying vec2 q; void main() { vec3 c = kind > .5 ? sqrt(top) * .55 : texture2D(t, vec2(q.x, q.y), 2.5).rgb; vec2 e = min(q, 1. - q); float a = smoothstep(0., .12, e.x) * smoothstep(0., .1, e.y); gl_FragColor = vec4(c * c * a * power, 1.); }' });
  const beamM = new THREE.ShaderMaterial({ uniforms: { ink: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float a; varying float k; void main() { k = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 ink; varying float k; void main() { gl_FragColor = vec4(ink * k, 1.); }' });
  const shafts = add(new THREE.Mesh(new THREE.BufferGeometry(), beamM)); shafts.renderOrder = 3; shafts.visible = false;
  const blobs = add(new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 q; void main() { q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 q; void main() { float a = max(0., 1. - dot(q, q)); gl_FragColor = vec4(0., 0., 0., a * a * .62); }' }), 128)); blobs.renderOrder = 1;
  // the lights running in the channels and along the cables: laid on the floor, sized in the hall (a zoom never changes them)
  const streaks = add(new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { ink: { value: new THREE.Vector3() } },
    vertexShader: 'varying vec2 q; varying float k; void main() { q = uv * 2. - 1.; k = instanceMatrix[1][1]; mat4 m = instanceMatrix; m[1][1] = 1.; gl_Position = projectionMatrix * modelViewMatrix * m * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 q; varying float k; uniform vec3 ink; void main() { float a = max(0., 1. - abs(q.x)), b = max(0., 1. - q.y * q.y); float halo = a * a * b * b, core = smoothstep(.45, 0., abs(q.x)) * smoothstep(.34, .08, abs(q.y)); gl_FragColor = vec4((ink * halo * 1.1 + (ink + .35) * core * 2.4) * k, 1.); }' }), 64)); streaks.count = 0;
  const embers = add(new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: 1 } }, vertexShader: 'attribute vec4 ink; varying vec4 c; uniform float px; void main() { c = ink; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = clamp(px * ink.w / -p.z, 1.5, 26.); }', fragmentShader: 'varying vec4 c; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(c.rgb * max(0., 1. - d * d), 1.); }' })));
  const dome = add(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: shared,
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position.z = 0.; }', fragmentShader: `${SKY_AT} varying vec3 d; void main() { gl_FragColor = vec4(skyAt(normalize(d)), 1.); }` }))); dome.renderOrder = -10;

  // a plain round the hall to the horizon, lost in the sky's own colour; a grid of light on it when the world draws one (look.js hall.ground)
  const plain = add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ depthWrite: true, uniforms: { ...shared, ink: { value: new THREE.Color() }, line: { value: new THREE.Color() }, grid: { value: new THREE.Vector2(100, 0) } },
    vertexShader: 'varying vec3 at; void main() { vec4 w = modelMatrix * vec4(position, 1.); at = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${SKY_AT} uniform vec3 ink, line; uniform vec2 grid; varying vec3 at; void main() { vec3 to = at - cameraPosition; float far = length(to.xz); vec2 g = at.xz / grid.x, w = fwidth(g), d = abs(fract(g - .5) - .5); vec2 on = (1. - smoothstep(vec2(.012), vec2(.012) + w * 1.5, d)) * min(vec2(1.), .06 / w), halo = exp(-d * 14.) * .22; float k = max(max(on.x, on.y), halo.x + halo.y);
      vec3 c = ink + line * k * grid.y; gl_FragColor = vec4(mix(c, mix(uSkyLow, uSkyTop, .12), smoothstep(900., 5600., far)), 1.); }` }))); plain.visible = false;
  function ground(G, U, V) { plain.visible = !!G; if (!G) return; plain.position.set(U / 2, G.y ?? -260, V / 2); plain.scale.set(7000, 1, 7000); plain.updateMatrixWorld(); const u = plain.material.uniforms; u.ink.value.set(G.hex ?? '#101014'); u.line.value.set(G.line ?? '#000000'); u.grid.value.set(G.size ?? 100, G.line ? G.glow ?? 1 : 0); }
  // a hall's windows: their panes, and the light each throws on the floor
  function room(r, S = {}) {
    const kind = { stained: 0, plain: 1, sky: 2 }[S.kind] ?? 0; glassM.uniforms.kind.value = patchM.uniforms.kind.value = kind; shade = S.light ?? 1; if (kind) { glassM.uniforms.low.value.set(S.low ?? '#30343a'); glassM.uniforms.top.value.set(S.top ?? '#c8d4e0'); patchM.uniforms.top.value.set(S.top ?? '#c8d4e0'); }
    drop(glass); glass = add(new THREE.InstancedMesh(paneOf(S), glassM, Math.max(1, r.glass.length)));
    // where each window's light falls: its glass laid on the floor before it, spreading
    drop(patches); const P = [], uv = [], ix = [];
    for (const w of r.glass) { const c = Math.cos(w.rot), s = Math.sin(w.rot), n = P.length / 3; for (const [x, z, a, b] of [[1, 34, 0, 0], [35, 34, 1, 0], [48, 122, 1, 1], [-4, 122, 0, 1]]) { P.push(w.u + x * c + z * s, 0.5, w.v + z * c - x * s); uv.push(a, b); } ix.push(n, n + 2, n + 1, n, n + 3, n + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); patches = add(new THREE.Mesh(g, patchM)); patchM.side = THREE.DoubleSide; patches.renderOrder = 2;
  }
  function windows(list, inSight) {
    let n = 0;
    for (const w of list) if (inSight(w.wall)) { const c = Math.cos(w.rot), s = Math.sin(w.rot); M.set(c, 0, s, w.u, 0, w.sy, 0, w.y, -s, 0, c, w.v, 0, 0, 0, 1); glass.setMatrixAt(n++, M); }
    glass.count = n; glass.instanceMatrix.needsUpdate = true;
  }
  const glow = (pane, floor) => { glassM.uniforms.power.value = pane; patchM.uniforms.power.value = floor * shade; }, stain = ink => glassM.uniforms.ink.value.setRGB(...ink);
  // people: figures.js, none when they cast real shadows
  function shades(people) {
    blobs.count = Math.min(128, people.length);
    for (let i = 0; i < blobs.count; i++) { const p = people[i]; M.makeScale(p.r, 1, p.r * 0.9).setPosition(p.x, 0.7, p.z); blobs.setMatrixAt(i, M); }
    blobs.instanceMatrix.needsUpdate = true;
  }
  // list: [{ u, y, v, size: RUN's, across: it runs along u, else along v, k: its strength }]; ink: the flow's colour, linear
  function runs(list, ink) {
    const n = streaks.count = Math.min(64, list.length); streaks.visible = n > 0;
    for (let i = 0; i < n; i++) { const { u, y, v, size: [l, w], across, k } = list[i]; streaks.setMatrixAt(i, M.set(across ? l : 0, 0, across ? 0 : w, u, 0, k, 0, y, across ? 0 : -l, 0, across ? w : 0, v, 0, 0, 0, 1)); }
    streaks.instanceMatrix.needsUpdate = true; streaks.material.uniforms.ink.value.set(...ink);
  }
  // spots: [u, y, v]; px: screen px of an art px one art px away; ink: look.js light.spark
  function sparks(spots, px, ink) {
    embers.visible = spots.length > 0; if (!spots.length) return;
    const g = embers.geometry; if ((g.attributes.position?.count ?? 0) < spots.length) { g.dispose(); const cap = 32 + spots.length; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * cap), 3)); g.setAttribute('ink', new THREE.BufferAttribute(new Float32Array(4 * cap), 4)); }
    spots.forEach((s, i) => { g.attributes.position.array.set(s, 3 * i); g.attributes.ink.array.set([...ink, 1.3], 4 * i); });
    g.attributes.position.needsUpdate = g.attributes.ink.needsUpdate = true; g.setDrawRange(0, spots.length); embers.material.uniforms.px.value = px;
  }
  // tris: air3d.js beamTris, or none; day: how much of a day it is
  let warmth = [1.1, 0.9, 0.62]; const warm = ink => { warmth = ink; }; // the day's shafts, their light
  function beams(tris, day) {
    shafts.visible = !!tris; if (!tris) return;
    const m = tris.length / 7, g = shafts.geometry;
    if ((g.attributes.a?.count ?? 0) < m) { g.dispose(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6 * m), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(2 * m), 1).setUsage(THREE.DynamicDrawUsage)); }
    const P = g.attributes.position.array, a = g.attributes.a.array; for (let i = 0; i < m; i++) { P.set(tris.subarray(7 * i, 7 * i + 3), 3 * i); a[i] = tris[7 * i + 4] ? 0 : tris[7 * i + 3]; }
    g.attributes.position.needsUpdate = g.attributes.a.needsUpdate = true; g.setDrawRange(0, m); beamM.uniforms.ink.value.set(...warmth).multiplyScalar(day);
  }
  return { room, ground, windows, glow, stain, warm, shades, runs, sparks, beams };
}
