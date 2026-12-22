// The 3D Anime view's drawing: the HD hall's own models and light (hall.js), inked and coloured flat as in an animated film.
// The hall draws three pictures at once (OUT, GAUGE): the lit one, what stands where, and the pure colours; ANIME draws over them.

// What every material of the hall writes beside its picture (nothing when the target has one texture only: the HD view).
// gShape: the surface's side (xy), 1 on a figure and -1 on a pane, its depth (0: the sky, a pane, the city). gInk: its colour, square root, and how much it glows
export const OUT = 'layout(location = 1) out highp vec4 gShape; layout(location = 2) out highp vec4 gInk;\n';
// ... of a thing with no surface of its own: seen through, or the sky
export const NONE = ' gShape = vec4(0.); gInk = vec4(0.);';
// ... of the models (material.js). uDrawn 1: their matter drawn, not photographed
export const GAUGE = fig => `{ float e = clamp(max(glow.r, max(glow.g, glow.b)) * .9 + (vGlow > .65 && vGlow < .75 ? 1. : 0.), 0., 1.); bool far = vW.y < -60.;
  gShape = far ? vec4(0.) : vec4(normalize(nonPerturbedNormal).xy, ${fig ? '1.' : '0.'}, vViewPosition.z); gInk = vec4(sqrt(clamp(diffuseColor.rgb, 0., 1.)), far ? 0. : e); }`;
// the matter's mean colour, its joints and its worn edges cut clean
export const MATTER = `if (uDrawn > .5) { vec3 fine = texture(layC, vec3(vTx, vLay), -.5).rgb, mean = textureLod(layC, vec3(vTx, vLay), 6.).rgb; const vec3 K = vec3(.3, .6, .1);
        float r = dot(fine, K) / max(dot(mean, K), .004), w = clamp(fwidth(r) * .7, .03, .3), joint = 1. - smoothstep(.56 - w, .56 + w, r), worn = smoothstep(1.3 - w, 1.3 + w, r);
        diffuseColor.rgb = vAlb.rgb * mean * (1. - .10 * (1. - smoothstep(.84 - w, .84 + w, r)) - .42 * joint + .10 * worn); }`;

export const ANIME = `uniform sampler2D tC, tB, tN, tA; uniform vec2 px; uniform float expo, glow, day, T; varying vec2 q;
const vec3 KEY = vec3(-.7848, .5031, .3622);
float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
vec3 sat(vec3 c, float k) { return max(vec3(0.), mix(vec3(lum(c)), c, k)); }
float cut(float at, float soft, float x) { return smoothstep(at - soft, at + soft, x); }
float inv(vec4 n) { return n.a > .5 ? 1. / n.a : 0.; }
vec3 side(vec4 n) { return vec3(n.xy, sqrt(max(0., 1. - dot(n.xy, n.xy)))) * step(.5, n.a); }
// the pen: where the depth bends (a plane's 1/z is straight) or the surface turns, thinner with the distance
float ink(vec4 c, float w) { vec2 a = px * w; vec4 l = texture2D(tN, q - vec2(a.x, 0.)), r = texture2D(tN, q + vec2(a.x, 0.)), u = texture2D(tN, q + vec2(0., a.y)), d = texture2D(tN, q - vec2(0., a.y));
  float z = max(inv(c), 1e-5), top = max(max(inv(l), inv(r)), max(inv(u), inv(d))), bend = max(abs(inv(l) + inv(r) - 2. * inv(c)), abs(inv(u) + inv(d) - 2. * inv(c))) / max(z, top);
  float turn = max(length(side(l) - side(r)), length(side(u) - side(d))), near = 1. - smoothstep(350., 1500., c.a); return max(smoothstep(.006, .024, bend), smoothstep(.3, .7, turn) * mix(.2, .75, near)) * step(1e-6, max(inv(c), top)); }
// the light on a surface, its grain wiped: the mean over what lies on the same plane round the point
vec3 lightAt(vec4 c, float w) { vec3 n = side(c), sum = vec3(0.); float all = 0.;
  for (int i = 0; i < 9; i++) { float f = float(i), a = f * 2.4; vec2 at = q + vec2(cos(a), sin(a)) * sqrt(f) * w * px; vec4 o = texture2D(tN, at); float k = step(.9, dot(side(o), n)) * step(abs(o.a - c.a), c.a * .02) * step(abs(o.z - c.z), .04); if (i == 0) k = 1.; if (k > 0.) { vec3 b = texture2D(tA, at).rgb; sum += texture2D(tC, at).rgb / (b * b + .006); all += 1.; } }
  return sum / all * expo; }
bool warmFire(vec4 a) { vec3 c = a.rgb * a.rgb; return a.a > .6 && c.r > .25 && c.r > c.b * 1.2 && c.g > c.b * .9; }
// brass, by its hue: a painter gives it a brown shade, a gold body and one pale edge of light
float brass(vec3 b) { float m = max(b.r, 1e-3); return step(b.g, b.r) * smoothstep(.36, .46, b.g / m) * (1. - smoothstep(.80, .90, b.g / m)) * (1. - smoothstep(.16, .30, b.b / m)) * smoothstep(.10, .22, b.r); }
void main() {
  vec4 N = texture2D(tN, q), A = texture2D(tA, q); vec3 lit = texture2D(tC, q).rgb, halo = texture2D(tB, q).rgb, body = max(A.rgb * A.rgb, vec3(.01)), n = side(N), c; bool pane = N.z < -.04, sky = N.a < .5 || pane; /* a thin bar before the glass shares its pixel: glass too */
  float W = max(.75, 1. / px.y / 900.), e = sky ? 0. : A.a, fig = N.z, beat = floor(T * 8.), flick = fract(sin(beat * 12.9 + 4.) * 43758.5), dusk = mix(.46, 1., day), line = pane && N.z > -.96 ? 0. : ink(N, W);
  float H = lum(halo) * glow * expo * (.96 + .08 * flick); vec3 hue = sat(halo / max(lum(halo), 1e-4), 1.25); hue /= max(1., max(hue.r, max(hue.g, hue.b)));
  if (sky) { c = lit * expo; if (pane) { c *= mix(.42, .85, day); c = c / (1. + max(vec3(0.), c - .4) * .8); } }
  else {
    vec3 light = lightAt(N, 1.5 * W); float L = lum(light), x = log2(max(L, .004)); vec3 warm = mix(vec3(1.), light / max(L, 1e-3), mix(.8, .72, day)), cool = mix(vec3(.42, .42, .80), vec3(.62, .58, .84), day);
    float deep = smoothstep(-4.2, -2.2, x), sun = cut(mix(-.15, .45, day), mix(.10, .20, day), x), more = smoothstep(mix(-.6, .2, day), mix(1.8, 2.4, day), x); // one shadow, one light; the rest slides
    float dark = (1. - smoothstep(.012, .045, lum(body))) * (1. - smoothstep(.3, .6, fig)); sun = mix(sun, .45, dark); more *= 1. - dark; // a near-black board: its sheen is no light, one even tone
    vec3 wall = body * mix(cool * (mix(.46, .56, day) + .34 * deep) * dusk, warm * mix(dusk, 1., more) * (mix(.98, mix(1.50, .84, smoothstep(.22, .60, lum(body))), day) + .34 * more * (1. - .7 * day * smoothstep(.22, .60, lum(body)))), sun);
    float form = cut(.0, .03, dot(n, KEY) + .16 * (sun + more) - .08), rim = pow(1. - clamp(n.z, 0., 1.), 3.);
    vec3 man = body * mix(cool * 1.12, warm * 1.22, form) * mix(.62 * dusk, 1., max(sun * mix(.9, 1., day), more)) * (1. + .22 * more); man += (body * .5 + warm * .08) * cut(.45, .05, rim) * form * (.25 + .5 * more);
    c = mix(wall, man, max(fig, .3)); float gold = brass(body) * (1. - smoothstep(.12, .3, e)); if (gold > 0.) { float up = dot(n, normalize(vec3(-.35, .72, .60))), lift = max(sun, more); vec3 tone = mix(vec3(.13, .062, .030), vec3(.36, .185, .040), cut(.10, .06, up + .25 * lift - .1)); float sweep = sin((q.x * .8 / px.x * px.y + q.y * .5 + n.x * .35 - n.y * .2) * 17.); tone = mix(tone, vec3(.66, .40, .11), cut(.45, .10, sweep) * (.25 + .6 * lift)); tone *= 1. - .28 * cut(.55, .12, -sweep); tone = mix(tone, vec3(1., .80, .42), cut(.90, .025, up) * (.35 + .65 * lift)); c = mix(c, tone * mix(.62 * dusk, 1.12, lift) * mix(cool * 1.25, warm, lift), gold * .85); } c += body * hue * min(H, 1.) * .55; // a flame warms what stands round it
    vec3 own = body / max(max(body.r, max(body.g, body.b)), 1e-3); float heart = cut(.83, .05, n.z);
    if (warmFire(A)) own = mix(vec3(.80, .20, .02), vec3(1., .62, .16), cut(.55, .08, n.z)) * mix(1., .8, day) + vec3(.0, .16, .22) * cut(.95, .02, n.z); else if (lum(body) < .03) { vec3 g = lit * expo; own = g / (1. + max(g.r, max(g.g, g.b)) * .75) * 1.15; } else own = mix(own, vec3(1.), .02 + .12 * heart) * mix(.92, .74, day);
    c = mix(c, own, smoothstep(.12, .3, e));
  }
  vec4 up = texture2D(tA, q + vec2(sin(beat * 2.4 + floor(q.x * 70.) * 1.7) * 1.2, -1. - 2.2 * flick) * W * px); if (e < .5 && warmFire(up) && texture2D(tN, q + vec2(0., -2.) * W * px).a > .5) { c = vec3(1., .52, .12); line = 0.; } // a flame's tongue, drawn anew eight times a second
  c = mix(c, sky ? c * .35 : body * mix(vec3(.26, .20, .30), vec3(.07, .06, .09), fig), line * (1. - .85 * e) * mix(.42, 1., fig) * (N.a > 2200. ? 0. : 1.)); c = sat(c, 1.22) * mix(1.15, 1.66, day);
  vec3 g = hue * (1. - exp(-H * 1.5)) * .34 * (1. - .7 * e); c = 1. - (1. - min(c, 1.)) * (1. - g); // the light's bloom, as film takes it
  vec2 v = q - .5; c *= 1. - dot(v, v) * .3; c = min(c, .72 + (c - .72) / (1. + max(vec3(0.), c - .72) * 1.3)); c = clamp(c, 0., 1.);
  gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)), 1.); }`;

// the drawn lines' steps, smoothed (the picture's own samples end before the pen): where the tone jumps, the mean along the edge
export const SMOOTH = `uniform sampler2D tC; uniform vec2 px; varying vec2 q;
vec3 at(vec2 o) { return texture2D(tC, q + o * px).rgb; } float tone(vec2 o) { return dot(at(o), vec3(.3, .6, .1)); }
void main() { vec3 c = at(vec2(0.)); float l = tone(vec2(-1., 0.)), r = tone(vec2(1., 0.)), u = tone(vec2(0., 1.)), d = tone(vec2(0., -1.)), top = max(max(l, r), max(u, d)), jump = top - min(min(l, r), min(u, d));
  vec2 g = vec2(r - l, u - d) + vec2(tone(vec2(1., 1.)) - tone(vec2(-1., -1.))) * .5 + vec2(1., -1.) * (tone(vec2(1., -1.)) - tone(vec2(-1., 1.))) * .5; float n = length(g);
  if (n > 1e-4) { vec2 along = vec2(-g.y, g.x) / n; vec3 m = c * .28 + (at(along * .8) + at(-along * .8)) * .23 + (at(along * 2.) + at(-along * 2.)) * .13; c = mix(c, m, smoothstep(.05, .16, jump / max(top, .25))); }
  gl_FragColor = vec4(c, 1.); }`;
