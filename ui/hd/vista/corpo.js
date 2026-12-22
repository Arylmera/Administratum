// Corpo Tower: glass towers standing out of a sea of cloud. Cold blue morning; at night, ordered rows of lit windows.
// Below: the cloud deck in two banks, towers as boxes (a small grid walk) rising through it. Colours written as seen (co_c).
export const sky = `
vec3 co_c(float r, float g, float b) { return pow(vec3(r, g, b), vec3(2.2)) / 1.5; }
vec3 co_sky(float el, float day) {
  vec3 low = mix(co_c(.14, .19, .30), co_c(.59, .58, .58), day), mid = mix(co_c(.06, .09, .19), co_c(.45, .46, .49), day), top = mix(co_c(.015, .025, .08), co_c(.21, .22, .25), day);
  return mix(mix(low, mid, smoothstep(.0, .18, el)), top, smoothstep(.15, .75, el));
}
// the blocks under the hall: a grid walk (6 steps), each block its own footprint and turn; some 2x2 merged, some left open,
// a column in five an open way; some roofs stepped or slanted. p(t) = q * t, t the depth under the eye.
float co_box(vec2 o, vec2 d, vec2 hf, float top, float k, out float side) {
  vec2 a = (-hf - o) / d, b = (hf - o) / d, tn = min(a, b), tf = max(a, b); float slope = 1. - k * d.x, tr = slope > .25 ? (top + k * o.x) / slope : top;
  float tin = max(max(tn.x, tn.y), tr); side = tin <= tr + 1e-4 ? 0. : (tn.x > tn.y ? 1. : 2.); return tin < min(tf.x, tf.y) ? tin : 1e4;
}
float co_town(vec2 q, float T0, float H, float deep, float open_, out float face, out vec2 f, out vec2 hf, out vec2 id, out float top, out float sunny, out float k) {
  vec2 c = floor(q * T0), s = sign(q); face = -1.; f = vec2(0.); hf = vec2(.3); id = c; top = deep; sunny = 0.; k = 0.;
  for (int i = 0; i < 6; i++) {
    vec2 sb = floor(c * .5); float wx = mod(sb.x * 2., 5.); bool big = h2(sb + 41.) > .76 && wx != 2. && wx != 1.;
    vec2 cell = big ? sb * 2. : c; float size = big ? 2. : 1.;
    if (big || (mod(c.x, 5.) != 2. && h2(c + 23.) > open_)) {
      float r1 = h2(cell + 3.1), r2 = h2(cell + 9.), r3 = h2(cell + 17.), an = (r3 - .5) * (big ? .4 : 1.1); vec2 rot = vec2(cos(an), sin(an));
      mat2 R = mat2(rot.x, -rot.y, rot.y, rot.x); vec2 d = R * q + 1e-5, o = -(R * (cell + size * .5));
      vec2 h = (size * .5 - .05) / (abs(rot.x) + abs(rot.y)) * vec2(mix(.55, 1., r2), mix(.55, 1., fract(r2 * 7.3)));
      float hi = T0 + H * r1 * r1 + (big ? .3 : 0.), slant = step(.82, fract(r1 * 13.)) * .32, side; float t = co_box(o, d, h, hi, slant, side); vec2 at = o; vec2 half_ = h; float up = hi;
      if (slant == 0. && fract(r3 * 11.) > .55) { // a step on the roof
        vec2 h2_ = h * vec2(.62, .5), o2 = o - (h - h2_) * vec2(r2 > .5 ? .8 : -.8, r1 > .4 ? .8 : -.8); float side2, t2 = co_box(o2, d, h2_, hi - .42, 0., side2);
        if (t2 < t) { t = t2; side = side2; at = o2; half_ = h2_; up = hi - .42; }
      }
      if (t < deep) {
        f = d * t + at; hf = half_; id = cell; top = up; k = slant; face = side;
        vec2 nr = side > 1.5 ? vec2(0., -sign(d.y)) : vec2(-sign(d.x), 0.); if (side < .5) nr = vec2(-1., 0.); sunny = step(0., dot(nr * R, vec2(.92, -.39))); return t;
      }
    }
    vec2 nx = (c + step(0., q)) / q; if (min(nx.x, nx.y) > deep) { face = 3.; break; }
    c += nx.x < nx.y ? vec2(s.x, 0.) : vec2(0., s.y);
  }
  return deep;
}
vec3 co_below(vec2 q, float day) {
  const float T0 = 2.0, SEA = 4.3; q += vec2(1.3e-4, 1.7e-4);
  // the cloud deck: a lit bank over a dim one, soft-edged flat shapes
  vec2 w = q * SEA * .42 + uSkyT * .006; float m = ns(w) * .65 + ns(w * 2.1 + 5.) * .25 + ns(w * 4.7) * .1, lm = ns(w - vec2(.16, .11)) * .65 + ns((w - vec2(.16, .11)) * 2.1 + 5.) * .25 + ns((w - vec2(.16, .11)) * 4.7) * .1, e = fwidth(m) + .012;
  vec3 sea = mix(co_c(.03, .045, .10), co_c(.27, .28, .31), day);
  sea = mix(sea, mix(co_c(.08, .12, .23), co_c(.43, .44, .46), day), smoothstep(.40 - e, .40 + e, m));
  sea = mix(sea, mix(co_c(.14, .20, .34), co_c(.64, .64, .64), day), smoothstep(.56 - e, .56 + e, m) * smoothstep(-.03, .03, m - lm));
  float face, top, sunny, k; vec2 f, hf, id; float t = co_town(q, T0, 1.9, SEA, .42, face, f, hf, id, top, sunny, k);
  float px = length(fwidth(q)) * t + 1e-4; vec3 col = sea;
  if (face > -.5 && face < 2.5) {
    if (face < .5) {
      col = mix(co_c(.08, .10, .17), co_c(.12, .12, .14), day);
      if (k > 0.) col = mix(col, mix(co_c(.13, .17, .27), co_c(.44, .45, .48), day), smoothstep(px, -px, f.x + f.y * .5) * .8);
      else col = mix(col, mix(co_c(.05, .065, .12), co_c(.08, .08, .10), day), smoothstep(px, -px, max(abs(f.x) - hf.x * .66, abs(f.y) - hf.y * .66)));
      col = mix(col, mix(co_c(.13, .17, .27), co_c(.72, .71, .70), day), smoothstep(-.035 - px, -.035 + px, max(f.x - hf.x, f.y - hf.y)));
      col = mix(col, co_c(.64, .05, .08), day * step(.9, h2(id + 51.)) * smoothstep(px, -px, length(f - hf * .45) - .026)); // a beacon, rarely
    } else {
      float u = face < 1.5 ? f.y / hf.y : f.x / hf.x;
      col = sunny > .5 ? mix(co_c(.08, .11, .20), co_c(.18, .19, .22), day) : mix(co_c(.035, .05, .11), co_c(.035, .036, .046), day);
      col = mix(col, mix(co_c(.04, .06, .12), co_c(.18, .19, .22), day), smoothstep(.0, 1.4, t - top) * .6); // the glass takes the smoke lower down
      float fy = abs(fract(t * 6.) - .5), fx = abs(fract(u * 2.) - .5), fade = clamp(1.4 - px * 14., 0., 1.), ey = fwidth(t * 6.) + 1e-3, ex = fwidth(u * 2.) + 1e-3;
      col = mix(col, mix(co_c(.02, .03, .07), co_c(.34, .35, .38), day), smoothstep(.43 - ey, .43 + ey, fy) * fade * mix(.5, .4, day));
      col = mix(col, co_c(.70, .70, .70), day * sunny * .45 * step(.6, h2(id + 61.)) * smoothstep(.12, -.12, u + (t - top) * .9 - .7) * smoothstep(-.12, .12, u + (t - top) * .9 - .2)); // one slant of white sun
      float row = floor(t * 6.), pane = floor(u * 2.), on = step(.45, h2(vec2(row, id.x * 13. + id.y))) * step(.18, h2(vec2(row * 3. + pane, id.y)));
      float lamp = smoothstep(.22 + ey, .22 - ey, fy) * smoothstep(.34 + ex, .34 - ex, fx) * on;
      col = mix(col, mix(co_c(.80, .86, .94), co_c(.95, .84, .62), step(.82, h2(id + 1.))), mix(on * .16, lamp * .85, fade) * (1. - day));
    }
    col = mix(col, sea, smoothstep(SEA - .7, SEA, t)); // the foot lost in the cloud
  }
  float d = length(q) * t, far = 1. - exp(-max(0., d - 3.) * mix(.06, .042, day)); far = mix(far, floor(far * 4. + .5) / 4., .45);
  return mix(col, co_sky(0., day), clamp(far, 0., 1.));
}
// towers on the horizon: n places to the turn, only some filled, so they stand apart
float co_line(float a, float el, float n, float seed, float base, float hgt, float aw, out float f, out float w, out float i) {
  float x = a * n; i = mod(floor(x), n); f = fract(x) - .5; float r = h2(vec2(i, seed)); w = .12 + .14 * h2(vec2(i, seed + 1.));
  float h = base + hgt * h2(vec2(i, seed + 2.)) + f * .03 * step(.5, h2(vec2(i, seed + 3.))), e = fwidth(el) + 1e-4, k = aw * n;
  return step(.45, r) * smoothstep(w + k, w - k, abs(f)) * smoothstep(h + e, h - e, el);
}
vec3 skyAt(vec3 n) {
  float day = 1. - uNight, flat_ = max(length(n.xz), 1e-4), el = n.y / flat_, A = atan(n.x, n.z), a = A / 6.2831853 + .5, aw = length(fwidth(n)) / 6.2831853 / flat_;
  vec3 col = co_sky(el, day), haze = co_sky(0., day);
  if (n.y > 0.) { float v = el * 9. - ns(vec2(cos(A), sin(A)) * 2.5) * 1.8, c = smoothstep(.56, .70, ns(vec2(cos(A) * 3.5 + 4., v))) * smoothstep(.02, .10, el) * smoothstep(.55, .25, el); col = mix(col, mix(co_c(.12, .17, .29), co_c(.74, .73, .72), day), c * .7); }
  if (n.y < 0.) col = co_below(n.xz / max(-n.y, .02), day);
  if (el < .5 && el > -.2) {
    float f, w, i, m, k;
    m = co_line(a, el, 46., 5., .03, .09, aw, f, w, i); col = mix(col, mix(mix(co_c(.08, .12, .23), co_c(.30, .31, .35), day), haze, .35), m * smoothstep(-.07, -.005, el));
    float da = atan(sin(A - 4.05), cos(A - 4.05)), e = fwidth(el) + 1e-4; k = aw * 6.2831853; // the company's own spire: tapering, cut on the slant
    float spire = 0., x = abs(da);
    spire = max(spire, smoothstep(.066 + k, .066 - k, x) * smoothstep(.055 + e, .055 - e, el));
    spire = max(spire, smoothstep(.048 + k, .048 - k, x) * smoothstep(.098 + e, .098 - e, el));
    spire = max(spire, smoothstep(.031 + k, .031 - k, x) * smoothstep(.135 + e, .135 - e, el));
    spire = max(spire, smoothstep(.005 + k, .005 - k, abs(x - .022)) * smoothstep(.162 + e, .162 - e, el)); // the crown: two horns and a mast
    spire = max(spire, smoothstep(.003 + k, .003 - k, x) * smoothstep(.188 + e, .188 - e, el));
    vec3 sc = da < -.008 ? mix(co_c(.09, .14, .26), co_c(.30, .31, .35), day) : mix(co_c(.045, .07, .16), co_c(.11, .115, .14), day);
    sc = mix(sc, mix(co_c(.02, .03, .08), co_c(.48, .49, .52), day), smoothstep(e * 1.5, -e * 1.5, abs(fract(el * 55.) - .5) / 55. - .002) * .3);
    sc = mix(sc, co_c(.64, .05, .08), day * smoothstep(e, -e, abs(el - .112) - .004) * step(x, .031)); // one red band
    sc = mix(sc, co_c(.72, .82, .95), uNight * smoothstep(k + .004, .004 - k, abs(da + .012)) * .8);
    col = mix(col, mix(sc, haze, mix(.3, .48, day) + .4 * smoothstep(.1, -.09, el)), spire * smoothstep(-.13, -.02, el));
    float sd = length(vec2(atan(sin(A - 3.4), cos(A - 3.4)), el - .07)), sw = fwidth(sd) + 1e-4; // the low white sun, soft
    col = mix(col, co_c(.96, .95, .92), day * max(smoothstep(.022 + sw, .012 - sw, sd) * .85, exp(-sd * 14.) * .4) * step(0., el + .03));
    m = co_line(a, el, 23., 9., -.04, .09, aw, f, w, i); k = aw * 17.;
    vec3 tc = f < w * .15 ? mix(co_c(.07, .10, .21), co_c(.20, .21, .24), day) : mix(co_c(.04, .06, .13), co_c(.07, .075, .09), day);
    float lamp = step(.55, h2(vec2(floor(el * 55.), i * 3. + step(w * .15, f)))) * smoothstep(.20, .12, abs(fract(el * 55.) - .5)) * clamp(1.5 - fwidth(el) * 130., 0., 1.);
    tc = mix(tc, co_c(.78, .84, .92), lamp * uNight * .7);
    tc = mix(tc, mix(co_c(.02, .03, .08), co_c(.40, .41, .44), day), smoothstep(.16, .08, abs(fract(el * 55.) - .5)) * clamp(1.5 - fwidth(el) * 130., 0., 1.) * mix(.25, .35, day));
    col = mix(col, mix(tc, haze, smoothstep(.04, -.11, el) * .85), m * smoothstep(-.17, -.05, el));
  }
  return col + co_c(.85, .9, 1.) * step(.9955, h3(floor(n * 140.))) * uNight * .5 * smoothstep(.2, .45, el);
}
`;
