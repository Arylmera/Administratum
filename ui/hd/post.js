// The HD view's last passes: a glow round what is bright (a pyramid of half-size copies), then the film curve, the
// corners' shade and the screen's colour space. Low quality: the curve only.
import * as THREE from './three.js';

const VS = 'varying vec2 q; void main() { q = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const DOWN = `uniform sampler2D t; uniform vec2 px; uniform float cut; varying vec2 q;
vec3 s(vec2 o) { vec3 c = min(texture2D(t, q + o * px).rgb, vec3(8.)); if (cut > 0.) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(cut, cut * 2.6, l); } return c; }
void main() { gl_FragColor = vec4((s(vec2(0.)) * 4. + s(vec2(-1., -1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1., 1.))) / 8., 1.); }`;
const UP = `uniform sampler2D t; uniform vec2 px; uniform float k; varying vec2 q;
vec3 s(float x, float y) { return texture2D(t, q + vec2(x, y) * px).rgb; }
void main() { gl_FragColor = vec4(k * (s(-1., 0.) + s(1., 0.) + s(0., 1.) + s(0., -1.) + 2. * (s(-.5, .5) + s(.5, .5) + s(.5, -.5) + s(-.5, -.5))) / 12., 1.); }`;
const LAST = `uniform sampler2D t, b; uniform float expo, glow, day; varying vec2 q;
vec3 aces(vec3 v) { v = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * v; vec3 a = v * (v + .0245786) - .000090537, c = v * (.983729 * v + .4329510) + .238081;
  return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * (a / c), 0., 1.); }
void main() { vec3 c = texture2D(t, q).rgb + texture2D(b, q).rgb * glow; vec2 v = q - .5; c *= expo * (1. - dot(v, v) * mix(.75, .4, day));
  c = aces(c); c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); gl_FragColor = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9, 78.2))) * 43758.5) - .5) / 255., 1.); }`;

export function makePost(renderer) {
  const mat = (f, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false });
  const down = mat(DOWN, { t: null, px: new THREE.Vector2(), cut: 0 }), up = mat(UP, { t: null, px: new THREE.Vector2(), k: 1 }), last = mat(LAST, { t: null, b: null, expo: 1, glow: 0, day: 0 });
  up.transparent = true; up.blending = THREE.CustomBlending; up.blendSrc = up.blendDst = THREE.OneFactor;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), last), scene = new THREE.Scene(), cam = new THREE.Camera(); quad.frustumCulled = false; scene.add(quad);
  const O = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  let main = null, samples = -1; const mips = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, O));
  const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(scene, cam); };
  return {
    target(W, H, ms) {
      if (samples !== ms) { main?.dispose(); main = new THREE.WebGLRenderTarget(W, H, { ...O, depthBuffer: true, samples: ms }); samples = ms; }
      main.setSize(W, H); // nothing when it already has that size
      if (mips[0].width !== W >> 1 || mips[0].height !== H >> 1) mips.forEach((r, i) => r.setSize(Math.max(1, W >> (i + 1)), Math.max(1, H >> (i + 1))));
      return main;
    },
    finish({ glow, expo, day }) {
      renderer.autoClear = false;
      if (glow) {
        mips.forEach((r, i) => { const s = i ? mips[i - 1] : main; down.uniforms.t.value = s.texture; down.uniforms.px.value.set(1 / s.width, 1 / s.height); down.uniforms.cut.value = i ? 0 : 1; pass(down, r); });
        for (let i = mips.length - 1; i > 0; i--) { up.uniforms.t.value = mips[i].texture; up.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height); pass(up, mips[i - 1]); }
      }
      Object.assign(last.uniforms.t, { value: main.texture }); last.uniforms.b.value = mips[0].texture; last.uniforms.glow.value = glow; last.uniforms.expo.value = expo; last.uniforms.day.value = day; pass(last, null);
    },
  };
}
