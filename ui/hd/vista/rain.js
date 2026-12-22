// Rain City: wet blocks in layers of teal mist, amber windows, a few soft slanting strokes of rain.
// Below: blocks as boxes (a small grid walk) with wet roofs and black streets; round the horizon two planes. Colours as seen (ra_c).
export const sky = `
vec3 ra_c(float r, float g, float b) { return pow(vec3(r, g, b), vec3(2.2)) / 1.5; }
vec3 ra_sky(float el, float day) {
  vec3 low = mix(ra_c(.12, .20, .22), ra_c(.50, .60, .62), day), mid = mix(ra_c(.06, .11, .14), ra_c(.37, .46, .50), day), top = mix(ra_c(.02, .04, .06), ra_c(.22, .29, .34), day);
  return mix(mix(low, mid, smoothstep(.0, .2, el)), top, smoothstep(.18, .7, el));
}
// the blocks under the hall: a grid walk (6 steps), each block its own footprint and turn; some 2x2 merged, some left open,
// a column in five an open way; some roofs stepped or slanted. p(t) = q * t, t the depth under the eye.
float ra_box(vec2 o, vec2 d, vec2 hf, float top, float k, out float side) {
  vec2 a = (-hf - o) / d, b = (hf - o) / d, tn = min(a, b), tf = max(a, b); float slope = 1. - k * d.x, tr = slope > .25 ? (top + k * o.x) / slope : top;
  float tin = max(max(tn.x, tn.y), tr); side = tin <= tr + 1e-4 ? 0. : (tn.x > tn.y ? 1. : 2.); return tin < min(tf.x, tf.y) ? tin : 1e4;
}
float ra_town(vec2 q, float T0, float H, float deep, float open_, out float face, out vec2 f, out vec2 hf, out vec2 id, out float top, out float sunny, out float k) {
  vec2 c = floor(q * T0), s = sign(q); face = -1.; f = vec2(0.); hf = vec2(.3); id = c; top = deep; sunny = 0.; k = 0.;
  for (int i = 0; i < 6; i++) {
    vec2 sb = floor(c * .5); float wx = mod(sb.x * 2., 5.); bool big = h2(sb + 41.) > .76 && wx != 2. && wx != 1.;
    vec2 cell = big ? sb * 2. : c; float size = big ? 2. : 1.;
    if (big || (mod(c.x, 5.) != 2. && h2(c + 23.) > open_)) {
      float r1 = h2(cell + 3.1), r2 = h2(cell + 9.), r3 = h2(cell + 17.), an = (r3 - .5) * (big ? .4 : 1.1); vec2 rot = vec2(cos(an), sin(an));
      mat2 R = mat2(rot.x, -rot.y, rot.y, rot.x); vec2 d = R * q + 1e-5, o = -(R * (cell + size * .5));
      vec2 h = (size * .5 - .05) / (abs(rot.x) + abs(rot.y)) * vec2(mix(.55, 1., r2), mix(.55, 1., fract(r2 * 7.3)));
      float hi = T0 + H * r1 * r1 + (big ? .3 : 0.), slant = step(.82, fract(r1 * 13.)) * .32, side; float t = ra_box(o, d, h, hi, slant, side); vec2 at = o; vec2 half_ = h; float up = hi;
      if (slant == 0. && fract(r3 * 11.) > .55) { // a step on the roof
        vec2 h2_ = h * vec2(.62, .5), o2 = o - (h - h2_) * vec2(r2 > .5 ? .8 : -.8, r1 > .4 ? .8 : -.8); float side2, t2 = ra_box(o2, d, h2_, hi - .42, 0., side2);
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
vec3 ra_city(vec2 q, float day) {
  const float T0 = 2.1, DEEP = 5.4; q += vec2(1.3e-4, 1.7e-4);
  float face, top, sunny, k; vec2 f, hf, id; float t = ra_town(q, T0, 2.2, DEEP, .13, face, f, hf, id, top, sunny, k);
  vec2 p = q * t; float px = length(fwidth(q)) * t + 1e-4;
  vec3 mist = mix(ra_c(.10, .18, .20), ra_c(.44, .54, .56), day), col = mist;
  vec3 amber = mix(ra_c(.93, .66, .30), ra_c(.82, .66, .42), day);
  if (face > 2.5) { // the street: black and wet, the lamps drawn long in it; a canal, a square
    vec2 g = abs(fract(p) - .5); float along = g.x > g.y ? p.y : p.x, across = .5 - max(g.x, g.y);
    col = mix(ra_c(.03, .06, .08), ra_c(.20, .27, .30), day) + amber * .10 * exp(-across * 14.);
    col = mix(col, amber * .8, smoothstep(.05, .02, across) * smoothstep(.32, .12, abs(fract(along * 2.3) - .5)) * step(.62, h2(floor(p * .5 + .25))));
    if (mod(floor(p.x), 5.) == 2.) { // the canal
      float x = fract(p.x); col = mix(ra_c(.04, .09, .11), ra_c(.26, .36, .40), day);
      col = mix(col, mix(ra_c(.12, .21, .24), ra_c(.56, .67, .69), day), smoothstep(px + .03, .03 - px, abs(x - .34 + .03 * sin(p.y * 6.))) * .8);
      col = mix(col, amber * .8, smoothstep(.035 + px, .035 - px, min(x, 1. - x)) * smoothstep(.34, .2, abs(fract(p.y * 3.) - .5)));
    } else if (h2(floor(p) + 23.) <= .13) { col = mix(ra_c(.07, .11, .13), ra_c(.30, .37, .39), day) + amber * .22 * smoothstep(.34, .05, length(fract(p) - .5)) * mix(1., .4, day); }
  } else {
    float kind = h2(id + 31.);
    if (face < .5) { // a wet roof: the sky lies in it in one slanting sheet
      col = mix(ra_c(.055, .095, .115), ra_c(.27, .34, .37), day) * (.9 + .25 * kind);
      col = mix(col, mix(ra_c(.12, .21, .24), ra_c(.55, .66, .68), day), smoothstep(px, -px, abs(f.x + f.y * .55 - (kind - .5) * hf.x) - hf.x * .22) * .75);
      if (k > 0.) col = mix(col, mix(ra_c(.03, .06, .08), ra_c(.18, .23, .27), day), smoothstep(px, -px, abs(fract(f.y * 6.) - .5) / 6. - .02) * .8);
      else col = mix(col, mix(ra_c(.04, .07, .09), ra_c(.20, .25, .29), day), smoothstep(px, -px, max(abs(f.x + hf.x * .3) - hf.x * .26, abs(f.y - hf.y * .25) - hf.y * .2)));
      col = mix(col, mix(ra_c(.17, .28, .31), ra_c(.66, .74, .74), day), smoothstep(-.045 - px, -.045 + px, max(f.x - hf.x, f.y - hf.y)));
      if (kind > .76) col = mix(col, amber, smoothstep(px, -px, max(abs(f.x - hf.x * .4) - .035, abs(f.y + hf.y * .3) - .06)));
    } else {
      float u = (face < 1.5 ? f.y / hf.y : f.x / hf.x);
      col = sunny > .5 ? mix(ra_c(.075, .13, .155), ra_c(.35, .45, .47), day) : mix(ra_c(.03, .055, .075), ra_c(.13, .19, .24), day);
      float ey = fwidth(t * 5.) + 1e-3, ex = fwidth(u * 2.5) + 1e-3, fade = clamp(1.4 - px * 13., 0., 1.), on = step(mix(.79, .84, day), h2(vec2(floor(t * 5.) + floor(u * 2.5) * 17., id.x * 13. + id.y + face)));
      float lamp = smoothstep(.22 + ey, .22 - ey, abs(fract(t * 5.) - .5)) * smoothstep(.23 + ex, .23 - ex, abs(fract(u * 2.5) - .5)) * on;
      col = mix(col, amber * mix(.72, 1., day), mix(on * .2, lamp * .92, fade) * smoothstep(.06, .12, t - top));
      col += amber * on * .025 * (1. - day);
    }
  }
  // the mist lies in banks between the blocks: three flat steps down
  float deep = smoothstep(T0 + .5, DEEP, t + (ns(p * .9 + vec2(uSkyT * .02, 0.)) - .5) * 1.1); deep = mix(deep, floor(deep * 3. + .5) / 3., .5); if (face > 2.5) deep *= .45; col = mix(col, mist, deep * .66);
  float d = length(q) * t, far = 1. - exp(-max(0., d - 1.9) * .095); far = mix(far, floor(far * 4. + .5) / 4., .55);
  return mix(col, ra_sky(0., day), clamp(far, 0., 1.));
}
float ra_line(float a, float el, float n, float seed, float base, float hgt, float aw, out float f, out float w, out float i) {
  float x = a * n; i = mod(floor(x), n); f = fract(x) - .5; float r = h2(vec2(i, seed)); w = .26 + .2 * h2(vec2(i, seed + 1.));
  float h = base + hgt * r * r, e = fwidth(el) + 1e-4, k = aw * n, b = smoothstep(w + k, w - k, abs(f)) * smoothstep(h + e, h - e, el);
  return max(b, step(.55, r) * smoothstep(.06 + k, .06 - k, abs(f - w * .4)) * smoothstep(h + .03 + e, h + .03 - e, el)); // a water tank or a stack
}
// few, soft, slanting: drawn over the picture, on the sheet itself
vec3 ra_rain(vec3 col, float day) {
  vec2 s = gl_FragCoord.xy; float x = (s.x - s.y * .28) / 34., i = floor(x), y = s.y / 340. + uSkyT * 1.5 * (.8 + .4 * h2(vec2(i, 2.))) + h2(vec2(i, 5.)) * 7.;
  float cell = floor(y), v = fract(y), on = step(.72, h2(vec2(i, cell))), line = smoothstep(1.3, .3, abs(fract(x) - .2 - .6 * h2(vec2(cell, i))) * 34.) * smoothstep(0., .25, v) * smoothstep(.55, .3, v);
  return mix(col, mix(ra_c(.34, .48, .52), ra_c(.78, .86, .88), day), line * on * .34);
}
vec3 skyAt(vec3 n) {
  float day = 1. - uNight, flat_ = max(length(n.xz), 1e-4), el = n.y / flat_, A = atan(n.x, n.z), a = A / 6.2831853 + .5, aw = length(fwidth(n)) / 6.2831853 / flat_;
  vec3 col = ra_sky(el, day), haze = ra_sky(0., day), amber = mix(ra_c(.90, .62, .28), ra_c(.80, .66, .44), day);
  if (n.y > 0.) { // heavy low cloud in two flat bellies
    vec2 cp = vec2(cos(A), sin(A)) * 2.6; float v = el * 6. + uSkyT * .004, m = ns(cp + vec2(v, v * 1.7)) * .65 + ns(cp * 2.3 + vec2(v * 2.)) * .35, e = fwidth(m) + .02;
    col = mix(col, mix(ra_c(.045, .08, .10), ra_c(.31, .39, .43), day), smoothstep(.52 - e, .52 + e, m) * smoothstep(.05, .2, el)); col = mix(col, mix(ra_c(.09, .15, .17), ra_c(.56, .65, .66), day), smoothstep(.66 - e, .66 + e, m) * smoothstep(.08, .24, el) * .8);
  }
  if (n.y < 0.) col = ra_city(n.xz / max(-n.y, .02), day);
  if (el < .5 && el > -.22) {
    float f, w, i, m, k;
    m = ra_line(a, el, 61., 4., .015, .12, aw, f, w, i); col = mix(col, mix(mix(ra_c(.07, .13, .15), ra_c(.34, .43, .47), day), haze, .4), m * smoothstep(-.08, -.01, el));
    float da = atan(sin(A - 4.05), cos(A - 4.05)), e = fwidth(el) + 1e-4; k = aw * 6.2831853; // one great tenement stack with its sign
    float big = max(smoothstep(.11 + k, .11 - k, abs(da)) * smoothstep(.10 + e, .10 - e, el), smoothstep(.06 + k, .06 - k, abs(da + .03)) * smoothstep(.18 + e, .18 - e, el));
    big = max(big, smoothstep(.008 + k, .008 - k, abs(da + .07)) * smoothstep(.24 + e, .24 - e, el));
    vec3 bc = da < -.01 ? mix(ra_c(.075, .14, .165), ra_c(.33, .43, .46), day) : mix(ra_c(.035, .07, .09), ra_c(.21, .29, .34), day);
    float on = step(.82, h2(vec2(floor(el * 60.), floor(da * 45.)))) * smoothstep(.28, .18, abs(fract(el * 60.) - .5)) * smoothstep(.32, .2, abs(fract(da * 45.) - .5));
    bc = mix(bc, amber, on * mix(.5, .45, day));
    bc = mix(bc, amber, smoothstep(.016 + k, .016 - k, abs(da - .075)) * smoothstep(e, -e, abs(el - .06) - .035) * (.55 + .2 * step(.2, fract(el * 70.))));
    col = mix(col, mix(bc, haze, smoothstep(.1, -.09, el) * .85), big * smoothstep(-.14, -.02, el));
    col = mix(col, haze, smoothstep(.05, .0, abs(el - .025)) * .55); // a bank of mist across
    m = ra_line(a, el, 27., 13., -.07, .10, aw, f, w, i); k = aw * 23.;
    vec3 tc = f < w * .2 ? mix(ra_c(.055, .105, .13), ra_c(.27, .36, .40), day) : mix(ra_c(.028, .055, .075), ra_c(.17, .24, .29), day);
    float lit = step(.78, h2(vec2(floor(el * 45.) + i * 7., floor(f * 9.)))) * smoothstep(.26, .16, abs(fract(el * 45.) - .5)) * smoothstep(.32, .2, abs(fract(f * 9.) - .5)) * smoothstep(w - .05, w - .09, abs(f)) * clamp(1.5 - fwidth(el) * 100., 0., 1.);
    tc = mix(tc, amber, lit * mix(.55, .45, day));
    col = mix(col, mix(tc, haze, smoothstep(.02, -.13, el) * .85), m * smoothstep(-.18, -.06, el));
  }
  return ra_rain(col, day);
}
`;
