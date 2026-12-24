// The HD view's last passes: a glow round what is bright (a pyramid of half-size copies), then the film curve, the
// corners' shade and the screen's colour space. Low quality: the curve only.
import * as THREE from './three.js';
import { ANIME, SMOOTH } from './anime.js';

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
  const drawn = mat(ANIME, { tC: null, tB: null, tN: null, tA: null, px: new THREE.Vector2(), expo: 1, glow: 0, day: 0, T: 0 }), smooth = mat(SMOOTH, { tC: null, px: new THREE.Vector2() }); // the 3D Anime view
  up.transparent = true; up.blending = THREE.CustomBlending; up.blendSrc = up.blendDst = THREE.OneFactor;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), last), scene = new THREE.Scene(), cam = new THREE.Camera(); quad.frustumCulled = false; scene.add(quad);
  const O = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  // the light's own pictures need no fourth value: R11F_G11F_B10F, half the memory to write and read, where the card draws it with the samples asked for (three's RGBFormat and UnsignedInt101111Type, not in our bundle)
  const gl = renderer.getContext?.(), small = !!gl?.getExtension('EXT_color_buffer_float') && Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES) ?? [])) >= 4, LIT = small ? { format: 1022, type: 35899 } : {};
  let main = null, samples = -1, sheet = null; const mips = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, { ...O, ...LIT }));
  const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(scene, cam); };
  return {
    // anime: two more pictures at once (anime.js OUT)
    target(W, H, ms, anime) {
      const count = anime ? 3 : 1; if (samples !== ms || main.textures.length !== count) { main?.dispose(); main = new THREE.WebGLRenderTarget(W, H, { ...O, depthBuffer: true, resolveDepthBuffer: false /* no pass reads it: only the samples' colours are copied out */, samples: ms, count }); Object.assign(main.textures[0], LIT); samples = ms; if (anime) main.textures[2].type = THREE.UnsignedByteType; else { sheet?.dispose(); sheet = null; } }
      main.setSize(W, H); // nothing when it already has that size
      if (mips[0].width !== W >> 1 || mips[0].height !== H >> 1) mips.forEach((r, i) => r.setSize(Math.max(1, W >> (i + 1)), Math.max(1, H >> (i + 1))));
      return main;
    },
    finish({ glow, expo, day, anime, t, light }) { // light: the edges smoothed on the finished picture (SMOOTH), as the anime view always does
      renderer.autoClear = false;
      if (glow) {
        mips.forEach((r, i) => { const s = i ? mips[i - 1] : main; down.uniforms.t.value = s.texture; down.uniforms.px.value.set(1 / s.width, 1 / s.height); down.uniforms.cut.value = i ? 0 : 1; pass(down, r); });
        for (let i = mips.length - 1; i > 0; i--) { up.uniforms.t.value = mips[i].texture; up.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height); pass(up, mips[i - 1]); }
      }
      const steps = () => { smooth.uniforms.tC.value = sheet.texture; smooth.uniforms.px.value.set(1 / main.width, 1 / main.height); pass(smooth, null); };
      if (anime || light) { sheet ??= new THREE.WebGLRenderTarget(4, 4, { ...O, type: THREE.UnsignedByteType }); sheet.setSize(main.width, main.height); }
      if (anime) {
        const u = drawn.uniforms, [c, n, a] = main.textures; u.px.value.set(1 / main.width, 1 / main.height);
        for (const [k, value] of Object.entries({ tC: c, tB: mips[0].texture, tN: n, tA: a, expo, glow, day, T: t })) u[k].value = value;
        pass(drawn, sheet); steps(); return;
      }
      Object.assign(last.uniforms.t, { value: main.texture }); last.uniforms.b.value = mips[0].texture; last.uniforms.glow.value = glow; last.uniforms.expo.value = expo; last.uniforms.day.value = day; pass(last, light ? sheet : null); if (light) steps();
    },
  };
}
