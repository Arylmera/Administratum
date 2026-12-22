// The one material of the HD view: every wall, piece and figure reads the same two texture stacks (models.js LAYER), so
// a kind is one draw call. Three's physical shading, plus: the layers, the models' baked shade, the candles' light read
// from a map seen from above (light.js), screens drawn by the shader, flames that flicker, figures posed by their part.
import * as THREE from './three.js';
import { STONE } from './stone.js';
import { OUT, GAUGE, MATTER } from './anime.js';

export const makeShared = art => ({
  layC: { value: art.colour }, layN: { value: art.relief }, tLight: { value: null }, tDir: { value: null },
  uHall: { value: new THREE.Vector2(1, 1) }, uT: { value: 0 }, uPaint: { value: null }, uGlow: { value: null }, uAlive: { value: 1 }, uDrawn: { value: 0 },
  uSkyTop: { value: new THREE.Color() }, uSkyLow: { value: new THREE.Color() }, uNight: { value: 1 }, uSkyT: { value: 0 },
  uAir: { value: new THREE.Vector2(1, 1) }, uDisc: { value: new THREE.Vector4(0, 1, 0, 0) }, uDiscInk: { value: new THREE.Color() }, uDiscLow: { value: new THREE.Color() }, uDiscBand: { value: new THREE.Vector2(0, 1) },
  uOwn: { value: 1 }, uPlate: { value: 0 }, uRed: { value: new THREE.Color() }, uBrass: { value: new THREE.Color() }, uPhos: { value: new THREE.Color() }, uFlame: { value: new THREE.Color(0, 0, 0) }, uRust: { value: 1 }, uStone: { value: new THREE.Color(1, 1, 1) }, // look.js
});

const VERT = `attribute vec4 aCol, aExt, aPart; attribute float aLayer;
varying vec4 vAlb; varying float vGlow, vSeed; varying vec2 vTx; varying vec3 vW, vIn; flat varying float vLay; uniform float uT, uAlive;
#ifdef USE_INSTANCING
attribute vec4 iFx; // lit (0: its flames and screens out), its own seed, its storm's colour (a brazier's: its fire's; dye), its rank (0 .. 1)
#endif
#ifdef FIG
attribute vec4 iTint; attribute vec4 iA, iB; // iA: the walk's phase and strength (below 0 a writing hand's), the head's yaw and pitch; iB: the arms' lift, breath, the shoulders' height
// the colour of its livery a part wears (hall.js dye): cloth, cowl, borders, stole
vec3 undye(float k) { vec3 c = vec3(floor(k / 65536.), floor(mod(k / 256., 256.)), mod(k, 256.)) / 255.; return c * c; }
vec3 dyed(float slot) { float q = floor(slot * 4. + .5); return q < .5 ? vec3(1.) : undye(q < 1.5 ? iTint.x : q < 2.5 ? iTint.y : q < 3.5 ? iTint.z : iTint.w); }
void rx(inout vec3 p, float y0, float a) { float c = cos(a), s = sin(a); p.y -= y0; p = vec3(p.x, p.y * c + p.z * s + y0, p.z * c - p.y * s); }
void pose(inout vec3 p, inout vec3 n) {
  float sh = iB.w, carried = aPart.y > .002 ? aPart.w : 0., hem = aPart.w - carried, amt = max(iA.y, 0.), pen = max(-iA.y, 0.), ph = iA.x;
  float a = aPart.y * iB.x * (1. - pen * carried) + aPart.z * iB.y + (aPart.y - aPart.z) * sin(ph) * .35 * amt;
  rx(p, sh - 2., a); rx(n, 0., a);
  float h = aPart.x; if (h > 0.) { rx(p, sh + 1.5, -iA.w * h); rx(n, 0., -iA.w * h); float c = cos(iA.z * h), s = sin(iA.z * h); p = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); n = vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s); }
  if (carried > 0.) { // a hand that writes: along its line toward its own right, letter by letter, then up and back to the next
    float line = fract(ph / 46.), back = smoothstep(.9, 1., line), word = smoothstep(.75, .95, sin(ph * .55)), on = pen * carried;
    p += on * vec3(2.3 - 4.6 * min(line / .9, 1.) + 4.6 * back + .16 * cos(ph * 1.9), .9 * sin(back * 3.1416) + .25 * word, .24 * sin(ph * 1.9) * (1. - word) * (1. - back));
    if (carried > .97) { p.x += pen * (p.y - 21.) * .035 * sin(ph * 1.9 + 1.); p.z += pen * (p.y - 21.) * .02 * cos(ph * .95); p *= step(.25, pen); } // the pen itself: in hand only while it writes
  }
  p.z += hem * amt * (sin(ph + sign(p.x) * smoothstep(0., 3., abs(p.x)) * 1.57) * 2.4 - .8); p.x += hem * amt * cos(ph) * .5;
  p.y += amt * abs(cos(ph)) * .8; p.x += amt * sin(ph) * .4 * p.y / 40.; p.z += amt * p.y * .035;
  p.xz *= 1. + iB.z * .012 * smoothstep(8., 26., p.y);
}
#endif
`;
// a world's own colours for the models' red cloth, brass, phosphor and stone (look.js); wood, bone and wax keep theirs
const RECOLOUR = `uniform float uOwn; uniform vec3 uRed, uBrass, uPhos, uStone, uFlame;
vec3 recolour(vec3 c, float lay, float glow) {
  if (uOwn > .5) return c;
  float m = max(c.r, max(c.g, c.b)) + 1e-5;
  if (glow > .01 && uFlame.r + uFlame.g + uFlame.b > 0. && c.r > c.g * 1.2 && c.g > c.b) return uFlame * m; // a world of cold fire: its flames and coals
  if (glow > .01 || lay == 7.) return c.g > c.r * 1.3 && c.g > c.b ? uPhos * m : c;
  if (lay == 0. || lay > 7.5) c *= uStone;
  if (lay == 2.) return mix(c, uBrass * m * 1.7, smoothstep(.5, .7, (c.r - c.b) / m));
#ifndef FIG
  if (lay == 3.) c = mix(c, uBrass * m * 1.4, smoothstep(.7, .85, (c.r - c.b) / m) * (1. - smoothstep(.6, .72, (c.r - c.g) / m))); // a hanging's gold trim
#endif
  return mix(c, uRed * m * 3.8, smoothstep(.74, .9, (c.r - max(c.g, c.b)) / m));
}
`;
const PLACE = `vec4 wp0 = vec4(transformed, 1.);
#ifdef USE_INSTANCING
wp0 = instanceMatrix * wp0;
#endif
vW = (modelMatrix * wp0).xyz;`;
const MOVE = `
#ifdef USE_INSTANCING
vSeed = iFx.y; float on = iFx.x; if (aExt.w > iFx.w + .1) transformed *= 0.; // what only a higher rank wears
#else
vSeed = 0.; float on = 1.;
#endif
if (aExt.x > .9) { transformed *= on; float k = uv.y; transformed.xz += on * vec2(sin(uT * 7. + vSeed * 40. + transformed.y), cos(uT * 5.3 + vSeed * 31. + transformed.y * .7)) * .1 * uAlive; }`;
// the sky round the hall, its clouds below; the city's feet are lost in the same picture (inject)
export const SKY_AT = `uniform vec3 uSkyTop, uSkyLow; uniform float uNight, uSkyT; uniform vec2 uAir, uDiscBand; uniform vec4 uDisc; uniform vec3 uDiscInk, uDiscLow;
float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
float h3(vec3 p) { return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
vec3 skyAt(vec3 n) {
  vec3 c = mix(uSkyLow, uSkyTop, smoothstep(-.15, .55, n.y)); float hid = 0.;
  if (uDisc.w > 0.) { float a = acos(clamp(dot(n, uDisc.xyz), -1., 1.)), w = fwidth(a) + 1e-4, y = (n.y - uDisc.y) / uDisc.w; hid = 1. - smoothstep(uDisc.w - w, uDisc.w + w, a);
    if (uDiscBand.x > 0. && y < .2) hid *= smoothstep(.0, .06, fract((y + 1.) * uDiscBand.x * .5) - .12 + .35 * (y + .2)); c = mix(c, mix(uDiscLow, uDiscInk, smoothstep(-.8, .8, y)) * uDiscBand.y, hid); c += uDiscInk * uDiscBand.y * .22 * exp(-max(0., a - uDisc.w) * 9.) * (1. - hid); }
  if (n.y < -.02) { vec2 q = n.xz / -n.y * 2.2 + uSkyT * .004; float m = ns(q) * .55 + ns(q * 2.3 + 7.) * .3 + ns(q * 5.1) * .15; c *= mix(1., .35 + 1.35 * m, smoothstep(-.02, -.3, n.y) * uAir.x); }
  // a star is a round point, a pixel or two wide at any size of the window
  vec3 g = floor(n * 140.); float b = h3(g + 1.), px = length(fwidth(n)), dot_ = 1. - smoothstep(.35, 1., length(n - normalize(g + .5)) / max(.0006 + .0012 * b * b, px * .9));
  return c + (1. - hid) * uNight * uAir.y * step(.9945, h3(g)) * dot_ * mix(smoothstep(.1, .5, n.y), 1., step(1.5, uAir.y)) * (.25 + .75 * b);
}
`;
const FRAG = `uniform mediump sampler2DArray layC, layN; uniform sampler2D tLight, tDir, uPaint, uGlow; uniform vec2 uHall; uniform float uT, uPlate, uRust;
varying vec4 vAlb; varying float vGlow, vSeed; varying vec2 vTx; varying vec3 vW, vIn; flat varying float vLay; uniform float uAlive;
float hs(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
// a screen's page: rows of marks rising, a brighter line, a wave on every other one
vec3 screenAt(vec2 q, vec3 ink) {
  float id = floor(q.x) + vSeed * 17., x = fract(q.x), y = q.y, soft = clamp(1.25 - fwidth(q.y) * 13., 0., 1.), t = uT + vSeed * 9.;
  float r = y * 13. - floor(t * 1.4), row = floor(r), cx = floor(x * 26.);
  float mark = step(.12, fract(r)) * step(fract(r), .74) * step(.45, hs(vec2(cx, row + id * 3.))) * step(.07, x) * step(x, .2 + .75 * hs(vec2(row, id)));
  float wave = smoothstep(.05, .0, abs(y - .5 - .22 * sin(x * 14. + t * 2.) * sin(x * 5. - t)));
  float k = mod(floor(id), 2.) < .5 ? mix(.17, mark, soft) : mix(.1, wave + .1 * step(.92, fract(x * 8.)) + .1 * step(.92, fract(y * 6.)), soft);
  vec2 e = abs(vec2(x, clamp(y, 0., 1.)) - .5); float edge = smoothstep(.5, .38, max(e.x, y < 1. ? e.y : 0.));
  return ink * (.07 + .95 * k) * (.6 + .4 * edge);
}
// a storm behind black glass: two banks of cloud turning one before the other, lightning now and then. p: on the globe
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); vec2 o = vec2(0., 1.);
  return mix(mix(mix(h3(i), h3(i + o.yxx), f.x), mix(h3(i + o.xyx), h3(i + o.yyx), f.x), f.y), mix(mix(h3(i + o.xxy), h3(i + o.yxy), f.x), mix(h3(i + o.xyy), h3(i + 1.), f.x), f.y), f.z); }
vec3 stormAt(vec3 p, vec3 eye, vec3 ink, float facing) {
  float t = uT * .22 * step(.001, uAlive), s = vSeed * 37.; vec3 a = p * .34 + vec3(s, t * .7, t), b = (p - eye * 2.2) * .5 + vec3(-t, s, t * .5);
  float w = n3(a * 1.3 + 4.), w2 = n3(a * 2.6 + w * 1.4); vec3 f = a + vec3(w, w2, w * w2) * 1.5; // the clouds drawn out by their own wind
  float far = n3(f * 1.2) * .46 + n3(f * 2.9 + w) * .27 + n3(f * 6.3 - w2) * .17 + n3(f * 13. + w) * .1, near = n3(b + w * 2.) * .5 + n3(b * 2.3 - w2) * .3 + n3(b * 6. + w) * .2;
  float bank = smoothstep(.4, .7, far), veil = smoothstep(.45, .75, near), when = uT * .8 + s, beat = floor(when), at = fract(when), hit = step(.93, hs(vec2(beat, s))) * (max(0., 1. - at * 7.) + .7 * max(0., 1. - abs(at - .24) * 14.)) * step(.001, uAlive);
  float bolt = pow(1. - abs(2. * n3(b * 1.5 + w2 * .6 + beat) - 1.), 30.);
  vec3 c = ink * (.03 + 1.5 * bank * bank) + mix(ink, vec3(dot(ink, vec3(.3, .6, .1))), .45) * veil * .3 + (ink + .5) * (hit * (bolt * 5. + bank * .8));
  return c * smoothstep(.0, .65, facing) + vec3(.2, .23, .27) * pow(1. - facing, 3.);
}
`;
// a forge's walls and floor: plates, their joints sunk, a rivet at each corner. q: the slab's own uv (n plates a tile)
const PLATES = `
float plateK = 0.;
if (uPlate > .5 && vLay > 7.5 && !(uDrawn > .5 && vLay > 8.5)) { // a drawn floor is stone.js's
  vec2 q = vTx * (vLay > 8.5 ? 3. : 2.), w = fwidth(q), dx = dFdx(vTx) * 1.7, dy = dFdy(vTx) * 1.7; q.x += .5 * mod(floor(q.y), 2.); vec2 id = floor(q), f = fract(q) - .5, e = abs(f); float far = clamp(1.4 - max(w.x, w.y) * 8., 0., 1.);
  vec2 edge = smoothstep(.45, .49, e) * sign(f); vec2 rp = (e - .39) * sign(f); float rd = length(rp), rivet = smoothstep(.034, .026, rd); float tone = .72 + .5 * hs(id + .5);
  vec4 mt = textureGrad(layN, vec3(vTx * 1.7 + id * .37, 2.), dx, dy); vec3 mc = textureGrad(layC, vec3(vTx * 1.7 + id * .37, 2.), dx, dy).rgb; if (uDrawn > .5) mc = textureLod(layC, vec3(.5, .5, 2.), 6.).rgb;
  float rust = smoothstep(.5, .95, ns(vTx * 9.) * .45 + ns(vTx * 31. + 5.) * .25 + hs(id) * .3 + .25 * smoothstep(.25, .5, max(e.x, e.y))) * uRust; if (uDrawn > .5) { float w = clamp(fwidth(rust), .02, .2); rust = .28 * uRust * smoothstep(.34 - w, .34 + w, rust); } // drawn: one flat patch
  diffuseColor.rgb = vAlb.rgb * mc * tone * mix(vec3(1.5, 1.42, 1.36), vec3(1.5, .72, .38), rust * .8) * (1. - .75 * far * max(smoothstep(.472, .492, e.x), smoothstep(.472, .492, e.y)));
  rel.xy = clamp(mix(mt.xy, vec2(.5) + edge * .3 + rivet * rp / .034 * .42, far * max(rivet, max(abs(edge.x), abs(edge.y)))), 0., 1.); rough = mix(.42, .8, rust); plateK = .55 - .4 * rust;
}`;
const LIGHT = `{
  vec3 wn = normalize((vec4(normal, 0.) * viewMatrix).xyz); vec2 lq = (vW.xz + wn.xz * 9.) / uHall;
  vec4 lc = texture2D(tLight, lq), ld = texture2D(tDir, lq); float lum = max(ld.w, 1e-4), hh = ld.z / lum, dy = vW.y - hh;
  vec3 d = vec3(ld.xy / lum, clamp(-dy / 26., -1., 1.) + .12).xzy; float len = length(d); d /= max(len, 1e-3);
  vec3 col = lc.rgb / (1. + dy * dy / 1500.) * step(-1., vW.y); if (uDrawn > .5) col *= mix(.16, 1., uNight); /* drawn: the sun outshines a lamp by day */ col /= 1. + max(col.r, max(col.g, col.b)) / 9.; // beside a flame: bright, not burnt out
  IncidentLight cl; cl.color = col; cl.direction = normalize((viewMatrix * vec4(d, 0.)).xyz); cl.visible = true;
  RE_Direct(cl, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  reflectedLight.indirectDiffuse += col * (.2 + .15 * wn.y) * diffuseColor.rgb * (1. - .8 * metalnessFactor) * RECIPROCAL_PI;
}
`;
const AO = `reflectedLight.indirectDiffuse *= vAlb.a; reflectedLight.indirectSpecular *= vAlb.a * vAlb.a; reflectedLight.directDiffuse *= mix(1., vAlb.a, .65); reflectedLight.directSpecular *= vAlb.a;`;

// drawn: for the 3D Anime view, the figures' flat colours and the stone's washes; sky: { id, glsl }, what stands for SKY_AT (vista.js)
function inject(s, shared, { fig, floor, depth, drawn, sky }) {
  Object.assign(s.uniforms, shared);
  s.vertexShader = (fig ? '#define FIG\n' : '') + s.vertexShader.replace('#include <common>', `#include <common>\n${VERT}${RECOLOUR}`);
  if (depth) { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${fig ? 'vec3 n0 = normal; pose(transformed, n0);' : ''}${MOVE}`); return; }
  s.vertexShader = s.vertexShader
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${fig ? `vec3 posed = position; ${drawn ? 'if (aExt.z > .15 && (aExt.z < .25 || aExt.z > .35) && aPart.x > .9) objectNormal = normalize(vec3(position.x * .13, .12, 1.)); /* a drawn face takes the light as one plane */ ' : ''}pose(posed, objectNormal);` : ''}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\n${fig ? 'transformed = posed;' : ''}${drawn ? `vUp = ${fig ? 'position.y - iB.w' : '0.'}; vKind = aExt.z; ` : ''}${MOVE}
      vAlb = vec4(aExt.z > .5 ? aCol.rgb * aCol.rgb : recolour(aCol.rgb * aCol.rgb, aLayer, aExt.x), aCol.a);
#if defined(USE_INSTANCING) && !defined(FIG)
      if (iFx.z > 0. && aExt.x > .01 && aCol.r >= aCol.g && aCol.g >= aCol.b) { vec3 fire = vec3(floor(iFx.z / 65536.), floor(mod(iFx.z / 256., 256.)), mod(iFx.z, 256.)) / 255.; float m = aCol.r * aCol.r, hot = pow(aCol.b / max(aCol.r, .01), 2.); vAlb.rgb = mix(fire * fire, vec3(1.), .7 * hot) * m; } // the world's own fire (look.js brazier), its heart nearer white
#endif
      vGlow = aExt.x * on; vTx = uv; vLay = aLayer;
      ${fig ? 'vAlb.rgb *= dyed(aExt.y); vIn = position; if (aExt.x > .65 && aExt.x < .75) vAlb.rgb = undye(iFx.z);' : ''}`)
    .replace('#include <project_vertex>', `#include <project_vertex>\n${PLACE}`);
  s.fragmentShader = OUT + 'uniform float uDrawn;\n' + (floor ? '#define FLOOR\n' : '') + s.fragmentShader
    .replace('#include <common>', `#include <common>\n${sky?.glsl ?? SKY_AT}${FRAG}`)
    .replace('#include <map_fragment>', `vec4 rel = texture(layN, vec3(vTx, vLay)); float rough = rel.z, wetK = 1.;
      diffuseColor.rgb = vAlb.rgb * texture(layC, vec3(vTx, vLay)).rgb;
      ${MATTER}
${drawn ? STONE : ''}
      ${fig && drawn ? `if (uDrawn > .5) { diffuseColor.rgb = vAlb.rgb;
        if (vKind > .15 && vKind < .25) diffuseColor.rgb *= vUp > 7.5 - .35 * cos(vIn.x * 1.3) && vIn.y > 30. ? vec3(.74, .52, .56) : vec3(1.);
        else if (vKind > .25 && vKind < .35) { float k = fract(vSeed * 7.31) * 6.; diffuseColor.rgb = k < 1. ? vec3(.055, .05, .075) : k < 2. ? vec3(.20, .085, .035) : k < 3. ? vec3(.62, .40, .13) : k < 4. ? vec3(.55, .56, .62) : k < 5. ? vec3(.33, .06, .04) : vec3(.10, .055, .035); }
        else if (vKind > .35 && vKind < .45) { float k = fract(vSeed * 5.17) * 4.; vec3 e = k < 1. ? vec3(.05, .42, .55) : k < 2. ? vec3(.60, .26, .05) : k < 3. ? vec3(.10, .45, .20) : vec3(.35, .16, .55); diffuseColor.rgb = e * mix(1.7, .45, smoothstep(5.95, 6.75, vUp)); } }` : ''}
      vec3 glow = vec3(0.);${PLATES}
      #ifdef FLOOR
      vec2 fq = vec2(vW.x / uHall.x, 1. - vW.z / uHall.y); vec4 paint = texture2D(uPaint, fq); vec3 weave = texture(layC, vec3(vW.xz / 40., 3.)).rgb;
    
      diffuseColor.rgb = mix(diffuseColor.rgb, paint.rgb * weave, paint.a); rough = mix(rough, .9, paint.a); plateK *= 1. - paint.a; wetK = 1. - paint.a;
      glow = texture2D(uGlow, fq).rgb; glow *= glow * 3.2 * (.85 + .15 * sin(uT * 1.3 + vW.x * .02 + vW.z * .015));
      #endif
      if (vLay > 6.5 && vLay < 7.5) { glow = screenAt(vTx, vAlb.rgb) * 2.2 * step(.001, vGlow + 1.) * vSOn; diffuseColor.rgb = vec3(.008, .012, .01); rough = .25; }
      else if (vGlow > .65 && vGlow < .75) { vec3 to = normalize(cameraPosition - vW); glow = stormAt(vIn, to, vAlb.rgb, clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.)); diffuseColor.rgb = vec3(.004); rough = .12; }
      else if (vGlow > .9) { float f = .82 + .18 * sin(uT * 11. + vSeed * 50.) * sin(uT * 7.3 + vSeed * 23.); glow = vAlb.rgb * 9. * f; }
      else if (vGlow > .01) glow = vAlb.rgb * vGlow * 6.;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rough, .24, 1.);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vLay > 1.5 && vLay < 2.5 ? .88 : plateK;')
    .replace('#include <normal_fragment_maps>', `{ vec2 m = (rel.xy * 2. - 1.) * (1. - uDrawn);
      #ifdef FLOOR
      m *= mix(.35, 1., wetK);
      #endif
      vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vTx), s1 = dFdy(vTx); vec3 a = cross(q1, normal), b = cross(normal, q0);
      vec3 T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float d = max(dot(T, T), dot(B, B)), k = d == 0. ? 0. : inversesqrt(d);
      normal = normalize(T * (m.x * k) + B * (m.y * k) + normal * sqrt(max(.05, 1. - dot(m, m)))); }`)
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glow;')
    .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n${LIGHT}`)
    .replace('#include <aomap_fragment>', AO)
    // the mist the city stands in, thicker toward its foot
    .replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, skyAt(normalize(vW - cameraPosition)), vGlow > .01 ? smoothstep(-200., -800., vW.y) : smoothstep(-60., -700., vW.y));')
    .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${GAUGE(fig)}`)
    // a mirror's glint is bright, never endless: the glow round it would veil the picture
    .replace('#include <opaque_fragment>', 'outgoingLight = min(outgoingLight, vec3(10.));\n#include <opaque_fragment>');
  // a screen's own switch: its glow byte is 0, so its lit flag comes apart
  s.vertexShader = s.vertexShader.replace('varying vec4 vAlb;', 'varying vec4 vAlb; varying float vSOn;').replace('vTx = uv;', 'vTx = uv; vSOn = on;');
  s.fragmentShader = s.fragmentShader.replace('varying vec4 vAlb;', 'varying vec4 vAlb; varying float vSOn;');
  if (drawn) { s.vertexShader = s.vertexShader.replace('varying vec4 vAlb;', 'varying float vKind, vUp; varying vec4 vAlb;'); s.fragmentShader = s.fragmentShader.replace('varying vec4 vAlb;', 'varying float vKind, vUp; varying vec4 vAlb;'); }
}

export function hdMaterial(shared, kind = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1 });
  m.onBeforeCompile = s => inject(s, shared, kind);
  m.customProgramCacheKey = () => `hd ${!!kind.fig} ${!!kind.floor} ${!!kind.drawn} ${kind.sky?.id ?? ''}`;
  return m;
}
export function hdDepth(shared, kind = {}) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = s => inject(s, shared, { ...kind, depth: true });
  m.customProgramCacheKey = () => `hd depth ${!!kind.fig}`;
  return m;
}
