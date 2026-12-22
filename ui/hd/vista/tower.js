// Arcane Tower, the vista: high over forests, lakes and mountains, floating rocks; cumulus by day, a big soft moon by night.
// Painted in the colours the screen should show (sRGB); the end turns them into what the drawn view's curve takes.
export const sky = `
vec3 tw_c(float r, float g, float b) { return vec3(r, g, b) / 255.; }
float tw_cut(float x, float e) { return smoothstep(-e, e, x); }
// round crowns on a grid: 0 between them, to 1 on a head
float tw_sc(vec2 p) {
  vec2 i = floor(p), f = p - i, o = step(.5, f) - 1.; float m = 0.;
  for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) { vec2 g = vec2(x, y) + o, c = i + g; float h = h2(c); vec2 d = g + .5 + (vec2(h, h2(c + 7.)) - .5) * .6 - f; m = max(m, 1. - dot(d, d) / (.25 + .45 * h)); }
  return m;
}
// round heads of cloud along the azimuth, "heads" to a turn
float tw_dome(float az, float heads, float seed) { float u = az / 6.2831853 * heads, i = floor(u), h = h2(vec2(mod(i, heads), seed)), x = (u - i) * 2. - 1.; return sqrt(max(1. - x * x, 0.)) * h; }
// a cumulus bank standing on "base": lit on its heads, cool and flat below
vec3 tw_cloud(vec3 c, float az, vec2 dir, float t, float e, float base, float tall, float heads, float seed, vec3 lit, vec3 mid, vec3 shade) {
  float a = az - uSkyT * .0008 * (seed + 1.), mass = smoothstep(.38, .72, ns(dir * 2.3 + seed * 11.));
  if (mass <= 0.) return c;
  float top = base + tall * mass * (.35 + max(tw_dome(a, heads, seed), tw_dome(a + 2.9 / heads, floor(heads * .6), seed + 5.) * 1.25) + .4 * tw_dome(a, heads * 3., seed + 9.));
  float deep = top - t, lip = tall * (.12 + .3 * tw_dome(a + .5 / heads, heads * 2., seed + 2.));
  vec3 s = mix(lit, mid, tw_cut(deep - lip, e * 1.3)); s = mix(s, shade, smoothstep(tall * .25, -tall * .05, t - base));
  return mix(c, s, tw_cut(deep, e) * tw_cut(t - base + .006 * tw_dome(a, heads * 2., seed + 3.), e) * min(mass * 3., 1.));
}
// a floating rock at azimuth at, height h, half width w: a flat lit crown, a ragged cool point below
vec3 tw_rock(vec3 c, float az, float t, float e, float sun, float at, float h, float w, float seed, vec3 grass, vec3 lit, vec3 shade, vec3 haze, float far) {
  float x = atan(sin(az - at), cos(az - at)) / w, y = (t - h - .012 * sin(uSkyT * .25 + seed * 4.)) / w;
  if (abs(x) > 1.4 || abs(y) > 2.4) return c;
  float rag = ns(vec2(x * 3.5, seed)) - .5, rag2 = ns(vec2(x * 9., seed + 4.)) - .5, ex = e / w;
  float top = .16 + .22 * (1. - x * x) + .12 * rag2, under = -(1.55 * pow(max(1. - abs(x + .18 * rag), 0.), 1.25) + .12 + .55 * rag + .25 * rag2);
  float on = tw_cut(min(min(top - y, y - under), 1.05 - abs(x + .1 * rag2)), ex);
  float side = sign(sin(sun - at)), facet = tw_cut((x - .25 * rag - .1 * y) * side, ex * 1.5);
  vec3 s = mix(shade, lit, facet); s = mix(s, shade * .72, tw_cut(-y - .75 - .3 * rag2, ex) * .8);
  float turf = y - (.04 + .12 * (1. - x * x) + .2 * rag2 - .06);
  s = mix(s, grass, tw_cut(turf, ex)); s = mix(s, grass * 1.22, tw_cut(turf - .12, ex) * .8);
  float tree = tw_dome(x * w + at, floor(6.2831853 / w * 4.), seed + 6.) * step(abs(x), .7);
  float crown = tw_cut(min(top + tree * .62 - y, y - top + .12), ex) * step(.05, tree);
  s = mix(s, grass * .62, crown * (1. - on)); on = max(on, crown);
  return mix(c, mix(s, haze, far), on);
}
// mountains standing on the land one unit below, d away: x coverage, y lit, z snow
vec3 tw_peaks(float az, float t, float d, float cells, float seed, float fill, float tall, float sun, float ex) {
  float u = az / 6.2831853 * cells + seed * .37, id = mod(floor(u), cells), x = (fract(u) - .5) * 6.2831853 * d / cells, y = t * d + 1.;
  float a = h2(vec2(id, seed)), b = h2(vec2(id + 7., seed)), c = h2(vec2(seed, id + 3.)); if (a > fill) return vec3(0.);
  float s = tall * (.55 + .65 * b), w = 2.9 * d / cells; x -= (c - .5) * w * .3;
  float rag = (ns(vec2(x / w * 7., id + seed)) - .5) * .2 + (ns(vec2(x / w * 19., id)) - .5) * .08;
  float one = s * (1. - abs(x) / w), two = s * (.45 + .4 * c) * (1. - abs(x - (c - .5) * 1.3 * w) / (w * .55));
  float top = max(one, two) + rag * s * min(1., (1. - abs(x) / (w * 1.3)) * 2.);
  float peak = one > two ? 0. : (c - .5) * 1.3 * w;
  float side = sign(sin(sun - az)), facet = tw_cut((x - peak - (s - y) * .22 * (b - .5) - rag * w * .5) * side, ex);
  float snow = tw_cut(y - s * (.66 + .5 * rag), ex * 1.2) * step(.62, s / tall);
  return vec3(tw_cut(min(top - y, y + .06), ex), facet, snow);
}
vec3 skyAt(vec3 n) {
  float px = length(fwidth(n)) + 1e-5, night = uNight, H = max(length(n.xz), .02), t = n.y / H, az = atan(n.x, n.z); vec2 dir = n.xz / H;
  float ex = px / H, ey = px / (H * H);
  const float MA = -2.34; float sun = mix(1.87, MA, night); vec2 sd = vec2(sin(sun), cos(sun));
  float to = max(dot(dir, vec2(sin(MA), cos(MA))), 0.), near_ = to * to * to;
  vec3 hor = mix(tw_c(222., 206., 214.), tw_c(52., 54., 104.), night), top = mix(tw_c(72., 118., 190.), tw_c(8., 12., 36.), night);
  vec3 mist = mix(tw_c(192., 188., 214.), tw_c(40., 44., 88.), night); mist = mix(mist, mix(tw_c(236., 214., 204.), tw_c(78., 88., 140.), night), near_ * .5);
  vec3 c = mix(hor, top, smoothstep(-.02, .46, n.y));
  if (n.y > -.06) {
    float da = atan(sin(az - MA), cos(az - MA)), r = length(vec2(da, t - .11)), R = .08;
    // the moon: big, pale, its seas a shade darker, a short soft light round it
    vec3 face = tw_c(200., 202., 200.); face = mix(face, tw_c(178., 182., 192.), tw_cut(ns(vec2(da, t) * 28. + 3.) * .7 + ns(vec2(da, t) * 70.) * .3 - .58, px * 40.));
    face = mix(face, tw_c(158., 168., 204.), smoothstep(.2, 1.1, length(vec2(da, t - .11) - vec2(.028, -.028)) / R) * .4);
    c = mix(c, tw_c(92., 104., 164.), exp(-max(r - R, 0.) * 11.) * night * .6);
    c = mix(c, face, tw_cut(R - r, px) * night);
    vec3 g = floor(n * 140.); c += step(.9962, h3(g)) * night * smoothstep(.12, .35, n.y) * step(R * 1.8, r) * (.3 + .4 * h3(g + 3.));
    for (int k = 0; k < 2; k++) {
      float f = float(k);
      vec3 lit = mix(mix(tw_c(255., 246., 230.), tw_c(255., 240., 226.), f), mix(tw_c(84., 94., 146.), tw_c(100., 110., 164.), f), night);
      vec3 mid = mix(mix(tw_c(214., 204., 224.), tw_c(232., 220., 228.), f), mix(tw_c(48., 54., 102.), tw_c(46., 52., 98.), f), night);
      vec3 sh = mix(tw_c(164., 166., 206.), tw_c(34., 38., 80.), night);
      lit = mix(lit, tw_c(150., 162., 206.), near_ * night * .6);
      c = tw_cloud(c, az, dir, t, px * 1.2, f == 0. ? .085 : -.012, f == 0. ? .085 : .055, f == 0. ? 21. : 33., 2. + f * 3., mix(lit, hor, (1. - f) * .25), mix(mid, hor, (1. - f) * .2), mix(sh, hor, .25));
    }
  }
  // far ranges, three planes
  if (t < .08 && t > -.24) {
    for (int k = 0; k < 3; k++) {
      float f = float(k), base = -.018 - .044 * f, heads = 15. - 3. * f;
      float u = az / 6.2831853 * heads, i = floor(u), x = u - i, h0 = h2(vec2(mod(i, heads), 3. + f));
      float tri = (1. - abs(x * 2. - 1.)) * (.25 + h0), jag = (ns(dir * (19. + 7. * f) + f) - .5) * .016 + (ns(dir * 61.) - .5) * .005;
      float ridge = base + (.042 + .01 * f) * tri + jag;
      vec3 body = mix(mix(tw_c(146., 156., 196.), tw_c(72., 96., 128.), f * .5), mix(tw_c(36., 42., 84.), tw_c(17., 25., 52.), f * .5), night);
      vec3 sunny = mix(mix(tw_c(190., 178., 204.), tw_c(140., 140., 162.), f * .5), mix(tw_c(58., 68., 118.), tw_c(40., 52., 94.), f * .5), night);
      float lee = (x - .5) * sign(sin(sun - az)); vec3 s = mix(body, sunny, tw_cut(lee - (ridge - t) * 6., ex * heads * .4) * tw_cut(t - ridge + (.03 + .006 * f) * tri * (1. - lee) + jag * .7, ey));
      if (k == 0) s = mix(s, mix(tw_c(248., 236., 240.), tw_c(120., 134., 188.), night), tw_cut(t - base - .03 - jag * 1.4, ey) * step(.55, h0));
      s = mix(s, mist, smoothstep(base + .025, base - .045, t) * .8);
      c = mix(c, s, tw_cut(ridge - t, ey));
    }
  }
  // the land below: meadows, woods in scalloped masses, lakes
  if (t < -.12) {
    vec2 q = n.xz / max(-n.y, .04);
    float e = clamp(px / max(n.y * n.y, .004), .006, .3);
    vec2 w = q * 1.05 + .7 * vec2(ns(q * .9), ns(q * .9 + 19.)) + 2.3;
    float water = ns(w * .62 + 11.) + .25 * ns(w * 1.9) - .125;
    float crowns = tw_sc(q * 5.5), m = ns(w * 1.15) + .3 * (ns(w * 2.7 + 5.) - .5), lm = ns((w + sd * .1) * 1.15) + .3 * (ns((w + sd * .1) * 2.7 + 5.) - .5);
    float wood = m - .5 + .085 * (crowns - .4), sunward = lm - .5 + .085 * (crowns - .4);
    vec3 meadow = mix(tw_c(150., 164., 108.), tw_c(31., 44., 72.), night), dry = mix(tw_c(178., 172., 122.), tw_c(37., 50., 80.), night), shadow = mix(tw_c(104., 126., 108.), tw_c(20., 29., 54.), night);
    vec3 pine = mix(tw_c(50., 82., 82.), tw_c(10., 19., 36.), night), leaf = mix(tw_c(80., 114., 84.), tw_c(17., 30., 50.), night), gold = mix(tw_c(132., 148., 90.), tw_c(34., 50., 78.), night);
    vec3 g = mix(meadow, dry, tw_cut(ns(w * .8 + 40.) - .55, e));
    g = mix(g, shadow, tw_cut(sunward + .015, e * 1.4) * (1. - tw_cut(wood, e)));
    float head = tw_sc(q * 5.5 - sd * .2);
    vec3 trees = mix(pine, leaf, tw_cut(crowns - head - .2, e * 4.) * .7);
    trees = mix(trees, gold, tw_cut(-sunward, e * 1.4));
    g = mix(g, trees, tw_cut(wood, e * .7));
    float shore = .385 - water;
    g = mix(g, mix(tw_c(222., 206., 164.), tw_c(58., 70., 108.), night), tw_cut(shore + .022, e * .6));
    vec3 lake = mix(tw_c(112., 164., 208.), tw_c(30., 44., 92.), night), deep = mix(tw_c(66., 112., 170.), tw_c(17., 26., 62.), night);
    vec3 water_c = mix(lake, deep, tw_cut(shore - .06, e));
    float streak = tw_cut(ns(dir * 13. + vec2(t * 75., t * 31.)) - .7, ey * 40.) * smoothstep(-.75, -.4, t);
    water_c = mix(water_c, mix(tw_c(236., 232., 236.), tw_c(130., 146., 204.), night), streak * mix(.35, near_, night));
    g = mix(g, water_c, tw_cut(shore, e * .6));
    g = mix(g, mist, clamp(exp((t + .12) * 4.2), 0., 1.) * .92 + .08);
    c = mix(c, g, smoothstep(-.12, -.17, t));
  }
  // mountains that stand on that land, far to near
  for (int k = 0; k < 2; k++) {
    float d = k == 0 ? 5.5 : 2.4;
    vec3 r = tw_peaks(az, t, d, k == 0 ? 13. : 7., k == 0 ? 3. : 8., k == 0 ? .6 : .4, k == 0 ? .62 : .5, sun, ex * d);
    if (r.x > 0.) {
      float f = k == 0 ? .5 : .12;
      vec3 rock = mix(tw_c(84., 88., 134.), tw_c(17., 22., 48.), night), face = mix(tw_c(158., 138., 160.), tw_c(48., 60., 106.), night);
      vec3 snow = mix(mix(tw_c(178., 184., 224.), tw_c(255., 244., 232.), r.y), mix(tw_c(60., 72., 128.), tw_c(128., 144., 198.), r.y), night);
      vec3 s = mix(mix(rock, face, r.y), snow, r.z); float y = t * d + 1.;
      s = mix(s, mix(tw_c(62., 94., 90.), tw_c(12., 22., 42.), night), tw_cut(.13 + .05 * tw_dome(az, 140., 2.) - y, ex * d));
      s = mix(s, mist, max(f, smoothstep(.2, -.06, y) * .55));
      c = mix(c, s, r.x * smoothstep(-.06, .04, y));
    }
  }
  // low clouds drifting far under the tower
  if (t < -.2) {
    vec2 q = n.xz / max(-n.y, .04) * .55 + vec2(uSkyT * .002, 0.);
    float e = clamp(px / max(n.y * n.y, .004), .006, .25);
    vec2 s = q * vec2(1.05, 2.1) + 61.;
    float m = ns(s) + .16 * (ns(s * 2.6) - .5) + .07 * (tw_sc(q * 6.) - .5) - .8, ml = ns(s + sd * .14) + .16 * (ns((s + sd * .14) * 2.6) - .5) + .07 * (tw_sc((q + sd * .08) * 6.) - .5) - .8;
    vec3 body = mix(tw_c(226., 218., 236.), tw_c(46., 52., 98.), night), lit = mix(tw_c(255., 248., 236.), tw_c(92., 104., 158.), night), under = mix(tw_c(170., 170., 208.), tw_c(30., 36., 76.), night);
    vec3 cl = mix(body, under, tw_cut(m - .05, e) * tw_cut(ml - .03, e)); cl = mix(cl, lit, tw_cut(.01 - ml, e));
    c = mix(c, cl, tw_cut(m, e) * .94 * smoothstep(-.2, -.27, t));
  }
  // the floating rocks
  {
    vec3 grass = mix(tw_c(104., 142., 92.), tw_c(24., 44., 62.), night), lit = mix(tw_c(190., 158., 150.), tw_c(72., 80., 132.), night), shade = mix(tw_c(82., 72., 118.), tw_c(20., 19., 46.), night);
    c = tw_rock(c, az, t, ex, sun, -2.9, -.075, .032, 2., grass, lit, shade, mist, .42);
    c = tw_rock(c, az, t, ex, sun, -2.17, -.31, .08, 5., grass, lit, shade, mist, .06);
    c = tw_rock(c, az, t, ex, sun, -3.04, -.34, .055, 8., grass, lit, shade, mist, .2);
    c = tw_rock(c, az, t, ex, sun, -1.62, -.09, .03, 9., grass, lit, shade, mist, .4);
    c = tw_rock(c, az, t, ex, sun, .75, -.2, .09, 3., grass, lit, shade, mist, .1);
    c = tw_rock(c, az, t, ex, sun, 2.35, -.06, .045, 4., grass, lit, shade, mist, .35);
  }
  return pow(clamp(c, 0., 1.), vec3(2.2)) / mix(1.27, 1.55, night);
}
`;
