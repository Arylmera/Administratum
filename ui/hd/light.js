// The candles, screens and braziers of the HD view: dozens of small lights, drawn from above into two small maps of the
// floor (their colour; where it comes from and how high), which every material reads. Its cost is the map's size, not
// the number of lights times the screen's.
import * as THREE from './three.js';

const PX = 6, REACH = 190, MAX = 512; // art px a map pixel; how far a light reaches; lights a frame
const VS = `attribute vec4 iPos; attribute vec4 iInk; uniform vec2 size; varying vec2 q; varying vec4 vI; varying float vH;
void main() { q = position.xy * iPos.w; vI = iInk; vH = iPos.y; vec2 p = (iPos.xz + q) / size; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
const FS = `layout(location = 1) out vec4 oDir; varying vec2 q; varying vec4 vI; varying float vH;
void main() { float d2 = dot(q, q), e = max(0., 1. - d2 / ${(REACH * REACH).toFixed(1)}), f = e * e / (1. + d2 / 1100.); vec3 c = vI.rgb * f; float l = dot(c, vec3(.3, .6, .1));
  gl_FragColor = vec4(c, 1.); oDir = vec4(-q / sqrt(d2 + 90.) * l, vH * l, l); }`;

export function makeLights(renderer) {
  const g = new THREE.PlaneGeometry(2, 2), pos = new THREE.InstancedBufferAttribute(new Float32Array(4 * MAX), 4).setUsage(THREE.DynamicDrawUsage), ink = new THREE.InstancedBufferAttribute(new Float32Array(4 * MAX), 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iPos', pos); g.setAttribute('iInk', ink);
  const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { size: { value: new THREE.Vector2(1, 1) } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  const mesh = new THREE.InstancedMesh(g, m, MAX), scene = new THREE.Scene(), cam = new THREE.Camera(); mesh.frustumCulled = false; scene.add(mesh);
  for (let i = 0; i < MAX; i++) mesh.setMatrixAt(i, new THREE.Matrix4());
  const rt = new THREE.WebGLRenderTarget(8, 8, { count: 2, type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  return {
    colour: rt.textures[0], from: rt.textures[1],
    // list: [{ u, y, v, c: [r, g, b], f: how much it flickers }]
    draw(list, U, V, t, alive) {
      rt.setSize(Math.ceil(U / PX), Math.ceil(V / PX)); m.uniforms.size.value.set(U, V);
      const n = Math.min(MAX, list.length);
      for (let i = 0; i < n; i++) {
        const l = list[i], s = l.u * 0.37 + l.v * 0.71, k = 1 + alive * (l.f ?? 0) * (0.13 * Math.sin(t * 9.1 + s) * Math.sin(t * 6.3 + s * 1.7) + 0.05 * Math.sin(t * 17 + s * 3));
        pos.setXYZW(i, l.u, l.y, l.v, REACH); ink.setXYZW(i, l.c[0] * k, l.c[1] * k, l.c[2] * k, 1);
      }
      mesh.count = n; pos.needsUpdate = ink.needsUpdate = true;
      renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); if (n) renderer.render(scene, cam);
    },
  };
}

// what each model gives: [u, y, v (in the piece's space), colour, strength, flicker]
const FIRE = [1, 0.5, 0.17], EMBER = [1, 0.33, 0.08], GREEN = [0.16, 1, 0.38];
export const LIT = {
  desk: [[51, 34, 12, FIRE, 1, 1], [15, 28, 17, GREEN, 0.3, 0]], lectern: [[31, 34, 12, FIRE, 1, 1], [9, 28, 17, GREEN, 0.3, 0]], console: [[14, 17, 12, GREEN, 0.45, 0]], roomcog: [[13, 15, 14, GREEN, 0.5, 0]],
  CANDLES: [[12, 15, 12, FIRE, 1.7, 1]], BRAZIER: [[9, 24, 7, EMBER, 2.8, 1]], RECAFF: [[10, 6, 18, EMBER, 0.6, 0.5]], CENSER: [[5, 9, 8, EMBER, 0.3, 0.4]], TABLE: [[46, 21, 11, FIRE, 0.9, 1]], LORD_DESK: [[64, 30, 16, FIRE, 0.7, 1]],
  COGITATOR: [[22, 48, 24, GREEN, 0.7, 0], [62, 48, 24, GREEN, 1, 0], [102, 48, 24, GREEN, 0.7, 0], [142, 48, 24, GREEN, 1, 0], [62, 12, 24, EMBER, 0.7, 0.4], [142, 12, 24, EMBER, 0.7, 0.4]],
  WINDOW: [[18, 26, 7, FIRE, 0.45, 1]], MAGOS: [[0, 40, 12, GREEN, 0.12, 0]], watch: [[11, 38, 11, FIRE, 1.3, 1]],
};
