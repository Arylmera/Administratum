// What the HD view draws with no model: the stained glass and its light on the floor, the day's shafts, the soft shade
// under each figure, the lights running in the channels and down the links, the sparks, the sky.
import * as THREE from './three.js';
import { SKY_AT } from './material.js';

// Half a running light's length and width, art px: a channel's stays inside the rails, a link's is no wider than its cable
export const RUN = { channel: [15, 5], link: [6, 2.2] };

// shared: material.js makeShared; glassMap: the stained glass' texture
const BEAM = 0.042; // the lit air's strength, for each art px of it the eye crosses
// how far into the hall the day falls for each art px it comes down
export const SLOPE = 1.1;
// a window's glass in its own axes: left, right, foot, top, and its shape (look.js hall.window; the arch: tools/hd_art furniture.py window)
export const paneBox = (S = {}) => { if (!S.shape || S.shape === 'arch') return [3.2, 32.8, 7, 91.63, 1]; const w = S.w ?? 26, y0 = S.y0 ?? 8, y1 = S.y1 ?? 88, c = (y0 + y1) / 2; return S.shape === 'round' ? [18 - w / 2, 18 + w / 2, c - w / 2, c + w / 2, 2] : [18 - w / 2, 18 + w / 2, y0, y1, 0]; };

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
  // the day through a window: `pane` its glass in its own axes (left, right, foot, top), `shape` 0 a rectangle, 1 a pointed arch, 2 round.
  // inside(q, soft): how much light passes at q (0..1 over the glass), its edge softer the further it falls
  const lightU = { t: { value: glassMap }, pane: { value: new THREE.Vector4() }, shape: { value: 0 }, kind: { value: 0 }, top: { value: new THREE.Color() } };
  const THROUGH = `uniform sampler2D t; uniform vec4 pane; uniform float shape, kind; uniform vec3 top;
    float inside(vec2 q, float soft) { vec2 s = pane.yw - pane.xz, p = q * s; float w = s.x, r = min(min(p.x, w - p.x), min(p.y, s.y - p.y)), up = p.y - (s.y - w * .866);
      if (shape > 1.5) r = w * .5 - length(p - s * .5); else if (shape > .5 && up > 0.) r = w - max(length(vec2(p.x, up)), length(vec2(w - p.x, up))); return smoothstep(0., soft * w, r); }
    vec3 stained(vec2 q, float blur) { return kind > .5 ? top * .3 : textureLod(t, q, blur).rgb; }`;
  const NAMES = 32, plates = Array.from({ length: NAMES }, () => new THREE.Vector4()); // the names on the floor (u0, v0, u1, v1): the picture fades over them
  const patchM = new THREE.ShaderMaterial({ uniforms: { ...lightU, power: { value: 1 }, names: { value: plates }, named: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 q, at; void main() { q = uv; at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${THROUGH} uniform float power; uniform vec4 names[${NAMES}]; uniform int named; varying vec2 q, at; void main() { vec3 c = stained(q, 1.5 + 1.5 * q.y); float over = 0.;
      for (int i = 0; i < ${NAMES}; i++) { if (i >= named) break; vec2 d = max(names[i].xy - at, at - names[i].zw); over = max(over, 1. - smoothstep(0., 5., max(d.x, d.y))); }
      gl_FragColor = vec4(c * (1. - .88 * over) * inside(q, .08 + .12 * q.y) * (1. - .35 * q.y) * power, 1.); }` });
  // the air it lights: a body from the glass to its picture on the floor, each point in the colour of the glass the sun crossed to
  // reach it, summed along the eye's ray (STEPS points, a little jittered). floor: the hall's floor in the window's axes
  const beamM = new THREE.ShaderMaterial({ uniforms: { ...lightU, ink: { value: new THREE.Vector3() }, time: { value: 0 }, floor_: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 at, eye; void main() { at = position; eye = (inverse(modelMatrix * instanceMatrix) * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `${THROUGH} uniform vec3 ink; uniform float time, floor_; varying vec3 at, eye; const float SLOPE = ${SLOPE.toFixed(3)}; const int STEPS = 22;
      float leaves(float from, float by, float lo, float hi) { return abs(by) < 1e-5 ? 1e4 : max((lo - from) / by, (hi - from) / by); }
      void main() { vec3 d = normalize(at - eye); float h = at.y + (at.z - 1.) / SLOPE, len = min(min(leaves(at.x, d.x, pane.x, pane.y), leaves(h, d.y + d.z / SLOPE, pane.z, pane.w)), min(leaves(at.y, d.y, floor_, 1e4), leaves(at.z, d.z, 1., 1e4)));
        float dt = max(0., len) / float(STEPS), jitter = .5 + .35 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); vec3 sum = vec3(0.);
        for (int i = 0; i < STEPS; i++) { vec3 p = at + d * dt * (float(i) + jitter); float far = (p.z - 1.) / ((pane.w - floor_) * SLOPE); vec2 q = (vec2(p.x, p.y + (p.z - 1.) / SLOPE) - pane.xz) / (pane.yw - pane.xz);
          float haze = 1. + .3 * sin(p.x * .13 + time * .21 + 2. * sin(p.y * .07 - time * .15)) * sin(p.z * .06 + p.y * .05 - time * .11); sum += stained(q, 3.) * inside(q, .06 + .2 * far) * haze * (1. - .8 * far); }
        gl_FragColor = vec4(sum * dt * ink, 1.); }` });
  let shafts = null;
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
    const kind = { stained: 0, plain: 1, sky: 2 }[S.kind] ?? 0; glassM.uniforms.kind.value = lightU.kind.value = kind; shade = S.light ?? 1; if (kind) { glassM.uniforms.low.value.set(S.low ?? '#30343a'); glassM.uniforms.top.value.set(S.top ?? '#c8d4e0'); lightU.top.value.set(S.top ?? '#c8d4e0'); }
    drop(glass); glass = add(new THREE.InstancedMesh(paneOf(S), glassM, Math.max(1, r.glass.length)));
    // where each window's light falls: its glass laid on the floor before it, spreading
    const [x0, x1, y0, y1, shape] = paneBox(S), one = r.glass[0] ?? { y: 16, sy: 0.92 }, foot = -one.y / one.sy, z0 = 1 + (y0 - foot) * SLOPE, z1 = 1 + (y1 - foot) * SLOPE;
    lightU.pane.value.set(x0, x1, y0, y1); lightU.shape.value = shape; beamM.uniforms.floor_.value = foot;
    drop(patches); const P = [], uv = [], ix = [];
    for (const w of r.glass) { const c = Math.cos(w.rot), s = Math.sin(w.rot), n = P.length / 3; for (const [x, z, a, b] of [[x0, z0, 0, 0], [x1, z0, 1, 0], [x1, z1, 1, 1], [x0, z1, 0, 1]]) { P.push(w.u + x * c + z * s, 0.5, w.v + z * c - x * s); uv.push(a, b); } ix.push(n, n + 2, n + 1, n, n + 3, n + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); patches = add(new THREE.Mesh(g, patchM)); patches.renderOrder = 2;
    // the lit air: that glass, that picture, and the four sides between
    drop(shafts); const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(new Float32Array([x0, x1].flatMap(x => [x, y0, 1, x, y1, 1, x, foot, z1, x, foot, z0])), 3));
    b.setIndex([0, 3, 2, 0, 2, 1, 4, 5, 6, 4, 6, 7, 1, 2, 6, 1, 6, 5, 0, 4, 7, 0, 7, 3, 3, 7, 6, 3, 6, 2, 0, 1, 5, 0, 5, 4]); shafts = add(new THREE.InstancedMesh(b, beamM, Math.max(1, r.glass.length))); shafts.renderOrder = 3; shafts.visible = false;
  }
  const stand = w => { const c = Math.cos(w.rot), s = Math.sin(w.rot); return M.set(c, 0, s, w.u, 0, w.sy, 0, w.y, -s, 0, c, w.v, 0, 0, 0, 1); };
  function windows(list, inSight) {
    let n = 0;
    for (const w of list) if (inSight(w.wall)) glass.setMatrixAt(n++, stand(w));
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
  // the day's light in the air, from the windows on the walls in sight. day: how much of a day it is; t: seconds, its haze drifts
  let warmth = [1.1, 0.9, 0.62]; const warm = ink => { warmth = ink; };
  function beams(list, day, t, inSight) {
    let n = 0; if (day > 0) for (const w of list) if (inSight(w.wall)) shafts.setMatrixAt(n++, stand(w));
    shafts.count = n; shafts.visible = n > 0 && shade > 0; shafts.instanceMatrix.needsUpdate = true; beamM.uniforms.ink.value.set(...warmth).multiplyScalar(day * shade * BEAM); beamM.uniforms.time.value = t;
  }
  const names = list => { const n = patchM.uniforms.named.value = Math.min(NAMES, list.length); for (let i = 0; i < n; i++) plates[i].set(...list[i]); };
  return { room, names, ground, windows, glow, stain, warm, shades, runs, sparks, beams };
}
