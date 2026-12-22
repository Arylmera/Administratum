// The sky of the 3D Anime view: each world paints its own, in vista/<id>.js (sky: GLSL that defines `vec3 skyAt(vec3 n)`, n
// the way looked). A style without one takes its base's; a world with none at all, the shared sea of clouds.
import { SKY_AT } from './material.js';
import { chainOf, lookIn } from './worlds.js';
import { sky as contrast } from './vista/contrast.js';
import { sky as corpo } from './vista/corpo.js';
import { sky as cyber } from './vista/cyber.js';
import { sky as darwin } from './vista/darwin.js';
import { sky as forge } from './vista/forge.js';
import { sky as matrix } from './vista/matrix.js';
import { sky as night } from './vista/night.js';
import { sky as orbital } from './vista/orbital.js';
import { sky as rain } from './vista/rain.js';
import { sky as synth } from './vista/synth.js';
import { sky as tier2 } from './vista/tier2.js';
import { sky as tower } from './vista/tower.js';
import { sky as vault } from './vista/vault.js';
import { sky as xenos } from './vista/xenos.js';

export const VISTAS = { contrast, corpo, cyber, darwin, forge, matrix, night, orbital, rain, synth, tier2, tower, vault, xenos };
// what the painting takes the place of: the far towers, the plain
const PAINTED = { xenos: ['city'], contrast: ['city'], tower: ['city'], vault: ['ground'] };
const CLOUDS = `vec3 skyAt(vec3 n) {
  float day_ = 1. - uNight; vec3 top = mix(vec3(.012, .02, .075), vec3(.07, .20, .48), day_), low = mix(vec3(.075, .045, .085), vec3(.50, .43, .42), day_), lit = mix(vec3(.060, .066, .15), vec3(.74, .62, .48), day_), mid = mix(vec3(.030, .031, .085), vec3(.50, .46, .52), day_), shd = mix(vec3(.014, .014, .046), vec3(.21, .23, .40), day_), gap = mix(vec3(.050, .020, .024), vec3(.10, .15, .34), day_);
  vec3 sk = mix(low, top, smoothstep(-.02, .5, n.y)); if (n.y > -.03) { vec2 u = vec2(atan(n.x, n.z) * 2.6, n.y * 6.); float h = puff(u * vec2(.8, 1.) + 3.) - .30 - n.y * 1.1; float w = fwidth(h) + .012; sk = mix(sk, mix(mid, lit, smoothstep(-w, w, puff(u * vec2(.8, 1.) + vec2(3.12, 3.16)) - .53)), smoothstep(.12 - w, .12 + w, h) * .85); }
  if (n.y < 0.) { vec2 q = n.xz / max(-n.y, .03) * 1.9 + uSkyT * .004; q += .35 * vec2(ns(q * 1.7), ns(q * 1.7 + 31.)); float m = puff(q), s = puff(q + vec2(.05, .035)), big = ns(q * .4 + 9.), w = clamp(fwidth(m) * 1.2, .012, .3), d = m + big * .55;
    vec3 c = mix(gap, shd, smoothstep(.70 - w, .70 + w, d)); c = mix(c, mid, smoothstep(.86 - w, .86 + w, d)); c = mix(c, lit, smoothstep(.98 - w, .98 + w, d) * smoothstep(-.02 - w, .0 + w, m - s)); sk = mix(sk, mix(c, low, exp(n.y * 7.) * .8), smoothstep(0., -.04, n.y)); }
  return sk + step(.9945, h3(floor(n * 140.))) * uNight * .5 * smoothstep(.1, .4, n.y); }
`;
const PUFF = `float puff(vec2 p) { float a = 0., w = .5; for (int i = 0; i < 5; i++) { a += w * (1. - abs(2. * ns(p) - 1.)); p = p * 2.03 + 17.; w *= .5; } return a; }
`;
const vistaOf = id => (Object.hasOwn(VISTAS, id) ? id : chainOf(id).find(w => Object.hasOwn(VISTAS, w)) ?? '');
// -> { id, glsl: SKY_AT with this world's sky in it, paints(what) }. A style (a pack's) keeps the towers or the plain its own hd.json asks for.
export function vistaFor(id) {
  const v = vistaOf(id);
  return { id: `vista ${v}`, glsl: SKY_AT.replace('vec3 skyAt(vec3 n)', () => `${PUFF}${VISTAS[v] ?? CLOUDS}\nvec3 skyWas(vec3 n)`), paints: what => !!PAINTED[v]?.includes(what) && (id === v || lookIn(id)?.hall?.[what] === undefined) };
}
