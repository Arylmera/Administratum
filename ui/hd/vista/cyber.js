// Neon Grid: a megacity in violet haze. Below the hall: tower blocks as boxes (a small grid walk), signs on their flanks, lit
// canyon streets; round the horizon: two planes of skyline and one arcology off centre. Colours written as seen (cy_c).
export const sky = `
vec3 cy_c(float r, float g, float b) { return pow(vec3(r, g, b), vec3(2.2)) / 1.5; }
vec3 cy_sky(float el, float day) {
  vec3 low = mix(cy_c(.20, .09, .27), cy_c(.68, .52, .72), day), mid = mix(cy_c(.10, .06, .20), cy_c(.52, .46, .72), day), top = mix(cy_c(.03, .02, .08), cy_c(.28, .30, .56), day);
  vec3 dusk = mix(mix(cy_c(.98, .55, .43), cy_c(.46, .24, .52), smoothstep(.0, .035, el)), cy_c(.09, .07, .24), smoothstep(.03, .3, el));
  return mix(mix(mix(low, mid, smoothstep(.0, .16, el)), top, smoothstep(.14, .7, el)), dusk, day);
}
// the blocks under the hall: a grid walk (6 steps), each block its own footprint and turn; some 2x2 merged, some left open,
// a column in five an open way; some roofs stepped or slanted. p(t) = q * t, t the depth under the eye.
float cy_box(vec2 o, vec2 d, vec2 hf, float top, float k, out float side) {
  vec2 a = (-hf - o) / d, b = (hf - o) / d, tn = min(a, b), tf = max(a, b); float slope = 1. - k * d.x, tr = slope > .25 ? (top + k * o.x) / slope : top;
  float tin = max(max(tn.x, tn.y), tr); side = tin <= tr + 1e-4 ? 0. : (tn.x > tn.y ? 1. : 2.); return tin < min(tf.x, tf.y) ? tin : 1e4;
}
float cy_town(vec2 q, float T0, float H, float deep, float open_, out float face, out vec2 f, out vec2 hf, out vec2 id, out float top, out float sunny, out float k) {
  vec2 c = floor(q * T0), s = sign(q); face = -1.; f = vec2(0.); hf = vec2(.3); id = c; top = deep; sunny = 0.; k = 0.;
  for (int i = 0; i < 6; i++) {
    vec2 sb = floor(c * .5); float wx = mod(sb.x * 2., 5.); bool big = h2(sb + 41.) > .76 && wx != 2. && wx != 1.;
    vec2 cell = big ? sb * 2. : c; float size = big ? 2. : 1.;
    if (big || (mod(c.x, 5.) != 2. && h2(c + 23.) > open_)) {
      float r1 = h2(cell + 3.1), r2 = h2(cell + 9.), r3 = h2(cell + 17.), an = (r3 - .5) * (big ? .4 : 1.1); vec2 rot = vec2(cos(an), sin(an));
      mat2 R = mat2(rot.x, -rot.y, rot.y, rot.x); vec2 d = R * q + 1e-5, o = -(R * (cell + size * .5));
      vec2 h = (size * .5 - .05) / (abs(rot.x) + abs(rot.y)) * vec2(mix(.55, 1., r2), mix(.55, 1., fract(r2 * 7.3)));
      float hi = T0 + H * r1 * r1 + (big ? .3 : 0.), slant = step(.82, fract(r1 * 13.)) * .32, side; float t = cy_box(o, d, h, hi, slant, side); vec2 at = o; vec2 half_ = h; float up = hi;
      if (slant == 0. && fract(r3 * 11.) > .55) { // a step on the roof
        vec2 h2_ = h * vec2(.62, .5), o2 = o - (h - h2_) * vec2(r2 > .5 ? .8 : -.8, r1 > .4 ? .8 : -.8); float side2, t2 = cy_box(o2, d, h2_, hi - .42, 0., side2);
        if (t2 < t) { t = t2; side = side2; at = o2; half_ = h2_; up = hi - .42; }
      }
      if (t < deep) {
        f = d * t + at; hf = half_; id = cell; top = up; k = slant; face = side;
        vec2 nr = side > 1.5 ? vec2(0., -sign(d.y)) : vec2(-sign(d.x), 0.); if (side < .5) nr = vec2(-1., 0.); sunny = step(0., dot(nr * R, vec2(.79, .61))); return t;
      }
    }
    vec2 nx = (c + step(0., q)) / q; if (min(nx.x, nx.y) > deep) { face = 3.; break; }
    c += nx.x < nx.y ? vec2(s.x, 0.) : vec2(0., s.y);
  }
  return deep;
}
vec3 cy_city(vec2 q, float day) {
  const float T0 = 2.2, DEEP = 6.2; q += vec2(1.3e-4, 1.7e-4);
  float face, top, sunny, k; vec2 f, hf, id; float t = cy_town(q, T0, 2.6, DEEP, .14, face, f, hf, id, top, sunny, k);
  vec2 p = q * t; float px = length(fwidth(q)) * t + 1e-4;
  vec3 mist = mix(cy_c(.15, .07, .23), cy_c(.25, .15, .40), day), col = mist;
  vec3 mag = mix(cy_c(.66, .20, .50), cy_c(.62, .24, .56), day), cyan = mix(cy_c(.16, .50, .64), cy_c(.24, .48, .68), day);
  if (face > 2.5) { // the canyon floor: lanes between the blocks, a canal, a plaza here and there
    vec2 g = abs(fract(p) - .5); float ax = smoothstep(.05 + px, .05 - px, .5 - g.x), az = smoothstep(.05 + px, .05 - px, .5 - g.y), glow = exp(-(.5 - max(g.x, g.y)) * 9.);
    col = mix(cy_c(.09, .05, .16), cy_c(.11, .07, .22), day) + mix(cy_c(.26, .06, .24), cy_c(.12, .04, .14), day) * glow;
    col = mix(col, mag, ax * .6 * step(.66, h2(vec2(floor(p.x + .5), floor(p.y / 3.))))); col = mix(col, cyan, az * .6 * step(.7, h2(vec2(floor(p.x / 3.), floor(p.y + .5)))));
    if (mod(floor(p.x), 5.) == 2.) { // the canal: dark water, two lit banks, one long reflection
      float x = fract(p.x); col = mix(cy_c(.05, .06, .16), cy_c(.13, .12, .32), day);
      col = mix(col, mix(cy_c(.30, .12, .34), cy_c(.86, .42, .46), day), smoothstep(px + .03, .03 - px, abs(x - .62 + .02 * sin(p.y * 5.))) * .8);
      col = mix(col, cyan, smoothstep(.04 + px, .04 - px, min(x, 1. - x)));
    } else if (h2(floor(p) + 23.) <= .14) { col = mix(mix(cy_c(.10, .08, .20), cy_c(.21, .15, .38), day), cyan, smoothstep(px, -px, abs(length(fract(p) - .5) - .28) - .025) * .7); }
  } else {
    float kind = h2(id + 31.);
    if (face < .5) {
      col = mix(cy_c(.09, .08, .18), cy_c(.25, .20, .43), day) * (.85 + .35 * kind);
      if (k > 0.) col = mix(col, mix(cy_c(.13, .11, .25), cy_c(.44, .28, .50), day), smoothstep(hf.x, -hf.x, f.x) * .8 + .2 * step(.5, fract(f.y * 7.)));
      else col = mix(col, mix(cy_c(.14, .11, .25), cy_c(.32, .26, .52), day), smoothstep(px, -px, max(abs(f.x + hf.x * .25) - hf.x * .4, abs(f.y - hf.y * .2) - hf.y * .35)));
      float lip = smoothstep(-.05 - px, -.05 + px, max(f.x - hf.x, f.y - hf.y)); col = mix(col, mix(cy_c(.28, .20, .42), cy_c(.80, .42, .50), day), lip);
      if (kind > .84) col = mix(col, cyan, smoothstep(px, -px, abs(length(f) - min(hf.x, hf.y) * .45) - .025));
    } else {
      float u = face < 1.5 ? f.y : f.x, hw = face < 1.5 ? hf.y : hf.x;
      col = sunny > .5 ? mix(cy_c(.12, .09, .23), cy_c(.60, .27, .48), day) : mix(cy_c(.05, .045, .12), cy_c(.12, .09, .28), day);
      col = mix(col, mix(col, cy_c(.30, .16, .44), day), smoothstep(.0, .8, t - top) * sunny); // the hot light holds to the upper floors
      float band = smoothstep(px * 1.6, -px * 1.6, abs(fract(t * 3.2) - .5) - .09) * clamp(1.3 - px * 12., 0., 1.), lit = step(.62, h2(vec2(floor(t * 3.2), id.x * 7. + id.y)));
      col = mix(col, mix(cy_c(.52, .30, .56), cy_c(.70, .48, .66), day), band * lit * mix(.75, .45, day));
      if (kind > .58) {
        float w = smoothstep(px, -px, abs(u - hw * .35) - .055) * step(abs(t - top - .75), .55), gap = step(.22, fract(t * 7.));
        vec3 ink = kind > .8 ? mag : cyan; col = mix(col, ink * (.7 + .3 * gap), w); col += ink * .05 * (1. - day) * exp(-abs(u - hw * .35) * 9.);
      }
    }
  }
  float deep = smoothstep(T0 + .4, DEEP, t); if (face > 2.5) deep *= .4; col = mix(col, mist, deep * .55);
  float d = length(q) * t, far = 1. - exp(-max(0., d - 2.) * mix(.08, .085, day)); far = mix(far, floor(far * 4. + .5) / 4., .55);
  col = mix(col, mix(cy_sky(0., 0.), cy_c(.45, .28, .54), day), clamp(far, 0., 1.));
  return mix(col, cy_c(.98, .55, .43), day * smoothstep(.07, .006, 1. / length(q))); // the hot band, at the horizon only
}
// a plane of towers round the horizon: n towers to the turn, hgt their height (tangent of the elevation)
float cy_line(float a, float el, float n, float seed, float base, float hgt, float aw, out float side) {
  float x = a * n, i = mod(floor(x), n), f = fract(x) - .5, r = h2(vec2(i, seed)), w = .22 + .22 * h2(vec2(i, seed + 1.)), h = base + hgt * r * r;
  float e = fwidth(el) + 1e-4, k = aw * n;
  float body = smoothstep(w + k, w - k, abs(f)) * smoothstep(h + e, h - e, el);
  float cap = smoothstep(w * .5 + k, w * .5 - k, abs(f + w * .18)) * smoothstep(h + hgt * .22 + e, h + hgt * .22 - e, el) * step(.45, r);
  side = smoothstep(-k, k, f - w * .2); return max(body, cap);
}
vec3 skyAt(vec3 n) {
  float day = 1. - uNight, flat_ = max(length(n.xz), 1e-4), el = n.y / flat_, A = atan(n.x, n.z), a = A / 6.2831853 + .5, aw = length(fwidth(n)) / 6.2831853 / flat_;
  vec3 col = cy_sky(el, day), haze = cy_sky(0., day);
  // drawn cloud bars, lit from one side
  if (n.y > 0.) { float v = el * 11. - ns(vec2(cos(A), sin(A)) * 3.) * 1.6, c = smoothstep(.55, .75, ns(vec2(cos(A) * 4. + 9., v))) * smoothstep(.04, .14, el) * smoothstep(.6, .3, el); col = mix(col, mix(cy_c(.22, .09, .30), cy_c(.60, .28, .50), day), c * .55); }
  if (n.y < 0.) col = cy_city(n.xz / max(-n.y, .02), day);
  float side, m;
  if (el < .45 && el > -.2) {
    m = cy_line(a, el, 70., 2., .02, .13, aw, side); col = mix(col, mix(mix(cy_c(.19, .09, .29), cy_c(.45, .24, .50), day), haze, .35 + side * .1 - day * .15), m * smoothstep(-.09, -.01, el));
    float da = atan(sin(A - 4.05), cos(A - 4.05)), e = fwidth(el) + 1e-4, k = aw * 6.2831853, arc = 0.; // the arcology: three setbacks and a mast
    arc = max(arc, smoothstep(.17 + k, .17 - k, abs(da)) * smoothstep(.09 + e, .09 - e, el));
    arc = max(arc, smoothstep(.11 + k, .11 - k, abs(da - .015)) * smoothstep(.19 + e, .19 - e, el));
    arc = max(arc, smoothstep(.055 + k, .055 - k, abs(da - .03)) * smoothstep(.31 + e, .31 - e, el));
    arc = max(arc, smoothstep(.006 + k, .006 - k, abs(da - .045)) * smoothstep(.40 + e, .40 - e, el));
    vec3 ac = da < .02 ? mix(cy_c(.17, .09, .30), cy_c(.62, .30, .48), day) : mix(cy_c(.08, .05, .18), cy_c(.19, .12, .36), day);
    ac = mix(ac, mix(cy_c(.30, .80, .90), cy_c(.66, .82, .90), day), smoothstep(k + .006, .006 - k, abs(da + .02)) * step(el, .17) * step(.03, el));
    ac = mix(ac, mix(cy_c(.90, .28, .66), cy_c(.88, .56, .76), day), smoothstep(e, -e, abs(el - .165) - .006) * step(abs(da - .015), .11));
    col = mix(col, mix(ac, haze, smoothstep(.12, -.08, el) * .8), arc * smoothstep(-.14, -.02, el));
    m = cy_line(a, el, 29., 11., -.075, .12, aw, side); col = mix(col, mix(side > .5 ? mix(cy_c(.07, .04, .15), cy_c(.12, .09, .27), day) : mix(cy_c(.12, .07, .23), cy_c(.30, .17, .42), day), haze, smoothstep(.02, -.1, el) * .7), m * smoothstep(-.18, -.06, el));
  }
  return col + cy_c(.8, .85, 1.) * step(.996, h3(floor(n * 140.))) * uNight * .4 * smoothstep(.25, .5, el);
}
`;
