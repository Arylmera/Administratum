// Ordo Hereticus, the vista: ash country under smoke, black spires, a pale sun behind it, one river of blood red.
// Greys in clear value steps, painted in the colours the screen should show (sRGB); the end turns them into the curve's.
export const sky = `
vec3 ct_c(float r, float g, float b) { return vec3(r, g, b) / 255.; }
float ct_cut(float x, float e) { return smoothstep(-e, e, x); }
// a needle of black stone: half width w at its foot, h tall, leaning by l; > 0 inside
float ct_pin(float x, float y, float w, float h, float l) { float k = clamp(y / h, 0., 1.), half_ = w * (1. - .55 * k) * (1. - smoothstep(.74, 1., k) * .92) + w * .5 * max(0., 1. - abs(k - .7) * 14.); return min(half_ - abs(x - l * k), h - y); }
// one rank of spire clusters on the ground one unit below, d away: x coverage, y its lit side, z its height above the ground
vec3 ct_rank(float az, float t, float d, float cells, float seed, float fill, float big, float ex) {
  float u = az / 6.2831853 * cells + seed * .37, id = mod(floor(u), cells), x = (fract(u) - .5) * 6.2831853 * d / cells, y = t * d + 1.;
  float a = h2(vec2(id, seed)), b = h2(vec2(id + 7., seed)), c = h2(vec2(seed, id + 3.)); if (a > fill) return vec3(0.);
  float s = big * (.7 + .65 * b), k = min(5.5 * d / cells, s), side = b > .5 ? 1. : -1.; x -= (c - .5) * 1.6 * d / cells;
  float m = ct_pin(x, y, .085 * k, s * 1.15, .03 * k * side);
  float m2 = ct_pin(x - .17 * k * side, y, .06 * k, s * (.55 + .3 * c), .05 * k * side);
  float m3 = ct_pin(x + .15 * k * side, y, .045 * k, s * (.35 + .25 * a), -.04 * k * side);
  float rag = ns(vec2(x / k * 9., seed + id * 3.)) - .5 + (ns(vec2(x / k * 23., id)) - .5) * .45;
  float mound = max(s * (.26 + .2 * b) * (1. - abs(x + .1 * k * side) / (.4 * k)), s * (.2 + .14 * c) * (1. - abs(x - .2 * k * side) / (.24 * k))) + .17 * s * rag - y;
  if (c > .72) { m2 = -1.; m = ct_pin(x, y, .12 * k, s * 1.35, .1 * k * side); }
  float best = max(max(m, m2), max(m3, mound)), lx = best == m ? x - .03 * k * side * clamp(y / (s * 1.15), 0., 1.) : best == m2 ? x - .17 * k * side : x + .15 * k * side;
  return vec3(ct_cut(min(best, y + .12), ex * .8), ct_cut(-lx, ex * 1.2), y / s);
}
// a ridge of the far hills: straight slopes, peaks of many heights
float ct_peak(float az, float heads, float seed) { float u = az / 6.2831853 * heads, i = floor(u), h = h2(vec2(mod(i, heads), seed)), x = u - i; return (1. - abs(x * 2. - 1.)) * h; }
vec3 skyAt(vec3 n) {
  float px = length(fwidth(n)) + 1e-5, night = uNight, H = max(length(n.xz), .02), t = n.y / H, az = atan(n.x, n.z); vec2 dir = n.xz / H;
  const float SA = -2.36; vec2 sd = vec2(sin(SA), cos(SA)); float to = max(dot(dir, sd), 0.), near_ = to * to * to * to;
  float ex = px / H, ey = px / (H * H);
  vec3 hor = mix(ct_c(188., 180., 174.), ct_c(52., 41., 43.), night), top = mix(ct_c(92., 88., 92.), ct_c(10., 9., 13.), night);
  vec3 pale = mix(ct_c(246., 240., 228.), ct_c(172., 168., 174.), night), mist = mix(ct_c(166., 158., 154.), ct_c(40., 33., 36.), night);
  mist = mix(mist, pale, near_ * mix(.3, .1, night));
  vec3 c = mix(hor, top, smoothstep(-.02, .48, n.y));
  if (n.y > -.06) {
    // the sun: a flat pale disc, the smoke lying across it
    float da = atan(sin(az - SA), cos(az - SA)), r = length(vec2(da, t - .11));
    c = mix(c, pale, exp(-r * 4.5) * mix(.55, .2, night));
    c = mix(c, pale, ct_cut(.072 - r, px));
    for (int k = 0; k < 3; k++) {
      float f = float(k), base = .07 + .105 * f + (k == 0 ? .016 : 0.), drift = az - uSkyT * .0012 * (f + 1.);
      float wave = ns(dir * (2.2 + f * .9) + f * 13.), mid = base + (ns(dir * 1.7 + f * 5.) - .5) * .09;
      float thick = (wave - .34) * (.085 + .02 * f);
      float belly = mid - thick * .6 - .016 * ct_peak(drift, 23. - 3. * f, 31. + f), crown = mid + thick + .03 * ct_peak(drift, 17. - 3. * f, 41. + f);
      float on = ct_cut(t - belly, px * 1.3) * ct_cut(crown - t, px * 1.3);
      vec3 body = mix(mix(ct_c(130., 122., 122.), ct_c(96., 91., 95.), f * .5), mix(ct_c(27., 22., 26.), ct_c(16., 13., 18.), f * .5), night);
      vec3 rim = mix(mix(ct_c(168., 160., 156.), ct_c(52., 45., 49.), night), pale, near_);
      c = mix(c, mix(rim, body, ct_cut(t - belly - .011 - .008 * near_, px)), on * .93);
    }
    vec3 g = floor(n * 150.); c += step(.9972, h3(g)) * night * smoothstep(.4, .55, n.y) * .3;
  }
  // the ash below: long drifts lit on the sun's side, and the river
  if (t < 0.) {
    vec2 q = n.xz / max(-n.y, .04); vec2 p = vec2(dot(q, vec2(sd.y, -sd.x)), dot(q, sd));
    float e = clamp(px / max(n.y * n.y, .004), .006, .25);
    vec2 w = p + .45 * vec2(ns(p * .9), ns(p * .9 + 19.));
    float m = ns(w * vec2(.7, 1.9) + 3.), m2 = ns(w * vec2(.7, 1.9) + vec2(3.1, 3.42)), m3 = ns(w * vec2(.45, 1.1) + 40.);
    vec3 low = mix(ct_c(88., 81., 80.), ct_c(17., 14., 17.), night), ash = mix(ct_c(116., 108., 104.), ct_c(27., 23., 26.), night), crest = mix(ct_c(152., 144., 137.), ct_c(43., 37., 40.), night);
    vec3 g = mix(low, ash, ct_cut(m - .46, e)); g = mix(g, crest, ct_cut(m - .46, e) * ct_cut(m - m2 - .07, e));
    g = mix(g, crest, ct_cut(.016 - abs(m - .46), e * .5) * .8);
    // dunes: long crests, one face catching the pale light, falling into their own shadow
    float dune = p.y * 1.25 + p.x * .35 + 1.7 * ns(p * vec2(.85, .5) + 7.) + .22 * ns(p * 3.1), k = fract(dune), de = e * 1.6, field = ct_cut(ns(p * .55 + 23.) - .42, e * .5);
    vec3 face = mix(crest, ash, smoothstep(.04, .42, k)); face = mix(face, low * .66, smoothstep(.45, .97, k)); face = mix(low * .66, face, smoothstep(0., de, k));
    g = mix(g, face, field);
    g = mix(g, low * .6, ct_cut(m3 - .72, e * .6));
    // the river: from the sun's side, past the hall, its banks cut clean
    float path = 1.05 + .55 * sin(p.y * 1.25) + .22 * sin(p.y * 3.3 + 1.7) + (ns(vec2(p.y * 5., 2.)) - .5) * .16;
    float wide = .05 + .06 * ns(vec2(p.y * 2.2, 8.)), off = abs(p.x - path);
    float fork = abs(p.x - path - (p.y - 1.1) * .75 - .08 * sin(p.y * 7.));
    float bed = max(ct_cut(wide - off, e * .8), ct_cut(wide * .45 - fork, e * .8) * ct_cut(p.y - 1.1, e) * ct_cut(2.6 - p.y, .3));
    vec3 bank = mix(ct_c(44., 34., 35.), ct_c(24., 9., 10.), night), red = mix(ct_c(112., 20., 18.), ct_c(82., 14., 13.), night), hot = mix(ct_c(166., 42., 34.), ct_c(142., 34., 24.), night);
    g = mix(g, mix(ash, ct_c(78., 22., 20.), .25 + .25 * night), exp(-off * 5.) * .7);
    g = mix(g, bank, ct_cut(wide + .045 - off, e));
    g = mix(g, mix(red, hot, ct_cut(wide * .42 - abs(p.x - path + .02), e)), bed);
    g = mix(g, mist, exp(min(t, 0.) * 10.));
    c = mix(c, g, ct_cut(-t, ey));
  }
  // the far hills
  if (t < .09 && t > -.2) {
    float a = -.012 + .05 * ct_peak(az, 17., 3.) + .03 * ct_peak(az, 37., 4.) + .006 * ct_peak(az, 113., 5.);
    vec3 far = mix(mist, mix(ct_c(116., 108., 110.), ct_c(24., 20., 25.), night), .55);
    c = mix(c, mix(far, mist, smoothstep(a, -.07, t)), ct_cut(a - t, ey) * ct_cut(t + .1, .02));
    float b = -.068 + .036 * ct_peak(az, 11., 8.) + .022 * ct_peak(az, 29., 9.);
    vec3 nearer = mix(mist, mix(ct_c(84., 77., 80.), ct_c(17., 14., 18.), night), .7);
    c = mix(c, mix(nearer, mist, smoothstep(b - .01, -.16, t)), ct_cut(b - t, ey) * ct_cut(t + .165, .03));
  }
  // smoke that stands up from the plain
  if (t < .5 && t > -.8) {
    for (int k = 0; k < 3; k++) {
      float f = float(k), at = k == 0 ? -1.98 : k == 1 ? 1.15 : -.2, d = 3.4 + f * .9;
      float y = t * d + 1.; if (y < 0.) continue;
      float x = atan(sin(az - at), cos(az - at)) * d - y * y * .17 * (k == 1 ? -1. : 1.);
      float puffs = ns(vec2(y * 3.2 - uSkyT * .05, f * 7. + step(0., x) * 3.)), half_ = .07 + .17 * y + (puffs - .5) * (.06 + .16 * y);
      float on = ct_cut(half_ - abs(x), ex * d) * (1. - smoothstep(1.1, 2.3, y)) * smoothstep(0., .12, y);
      vec3 dk = mix(ct_c(100., 92., 94.), ct_c(19., 16., 20.), night), lt = mix(ct_c(146., 137., 133.), ct_c(38., 33., 37.), night);
      c = mix(c, mix(dk, lt, ct_cut((x * (k == 1 ? -1. : 1.)) - half_ * .2, ex * d * 1.5)), on * .92);
    }
  }
  // the spires, far to near
  vec3 r; float d;
  for (int k = 0; k < 4; k++) {
    d = k == 0 ? 10. : k == 1 ? 4.6 : k == 2 ? 2.2 : 1.15;
    r = ct_rank(az, t, d, k == 0 ? 21. : k == 1 ? 13. : k == 2 ? 8. : 5., k == 0 ? 2. : k == 1 ? 5. : k == 2 ? 9. : 4., k == 3 ? .7 : .55, k == 0 ? .9 : k == 1 ? .75 : k == 2 ? .6 : .42, ex * d);
    float f = k == 0 ? .34 : k == 1 ? .66 : k == 2 ? .9 : 1.;
    vec3 wall = mix(ct_c(30., 25., 27.), ct_c(5., 4., 6.), night), flank = mix(ct_c(66., 58., 60.), mix(ct_c(26., 22., 27.), pale * .45, near_), night);
    vec3 s = mix(mist, mix(wall, flank, r.y), f); s = mix(s, mist, smoothstep(.38, -.05, r.z) * (1. - f * .72));
    c = mix(c, s, r.x);
  }
  return pow(clamp(c, 0., 1.), vec3(2.2)) / mix(1.29, 1.5, night);
}
`;
