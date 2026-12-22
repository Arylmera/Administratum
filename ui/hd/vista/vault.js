// TRIAL: Vault 111's outside, painted: the great rock cavern the vault is dug into. Below, three depths of rock shelves
// (their faces in strata) down to a floor with a black river and a lit excavation shaft; lamps on its rim; above, the
// cavern's walls and its hanging roof. By day the work lights are up, by night a few lamps stay on.
export const sky = `float vauAa(float d, float w) { return smoothstep(-w, w, d); }
// the outline of a shelf of rock: > 0 on it
float vauTri(vec2 p) { vec2 s = p + (p.x + p.y) * .366, i = floor(s), f = s - i; vec2 o = f.x > f.y ? vec2(1., 0.) : vec2(0., 1.); float hi = max(f.x, f.y), lo = min(f.x, f.y); return h2(i) * (1. - hi) + h2(i + o) * (hi - lo) + h2(i + 1.) * lo; }
float vauRock(vec2 q, float seed) { return vauTri(q * .95 + seed) * .76 + vauTri(q * 2.7 + seed * 1.7) * .24; }
float vauLow(vec2 q, float seed) { return vauTri(q * .95 + seed) * .76 + .12; }
float vauLamp(float d, float r, float w) { return 1. - smoothstep(r - w, r + w, d); }
vec3 skyAt(vec3 n) {
  float night = uNight, px = length(fwidth(n)) + 1e-5;
  vec2 d = n.xz / max(length(n.xz), 1e-4);
  vec3 haze = mix(vec3(.118, .105, .138), vec3(.017, .016, .022), night);
  vec3 lamp = vec3(1.0, .56, .17), teal = vec3(.20, .75, .50);
  float down = max(-n.y, .07);
  vec2 q = n.xz / down;
  float wq = clamp(px * (1. + length(q)) / down, .002, .2);
  vec2 sun = normalize(vec2(.45, .35));
  vec3 c = haze;
  if (n.y < -.135) {
    // ---- the floor, deepest and palest
    vec2 p = q * 3.0; float w = wq * 3.0;
    float t1 = ns(p * .32 + 3.), t2 = ns(p * .8 + 19.);
    vec3 g = mix(vec3(.092, .086, .122), vec3(.010, .010, .015), night);
    g = mix(g, mix(vec3(.122, .112, .150), vec3(.015, .014, .018), night), vauAa(t1 - .52, w * .35));
    g = mix(g, mix(vec3(.066, .062, .096), vec3(.007, .008, .013), night), vauAa(t2 - .64, w * .8));
    // the underground river
    float rv = abs(dot(p, vec2(.62, .78)) - 1.2 + 1.5 * sin(dot(p, vec2(.78, -.62)) * .42) + .9 * (t2 - .5));
    g = mix(g, mix(vec3(.155, .138, .165), vec3(.020, .019, .024), night), 1. - vauAa(rv - .82, w));
    g = mix(g, mix(vec3(.028, .070, .072), vec3(.004, .018, .026), night), 1. - vauAa(rv - .62, w));
    g = mix(g, mix(vec3(.105, .190, .165), vec3(.012, .060, .060), night), (1. - vauAa(abs(rv - .26) - .07, w)) * vauAa(ns(p * 1.1) - .45, w));
    // the haul road, its lamps
    float rd = abs(dot(p, vec2(.90, -.44)) + 2.6 + 1.1 * sin(dot(p, vec2(.44, .90)) * .5));
    g = mix(g, mix(vec3(.160, .135, .140), vec3(.022, .019, .022), night), 1. - vauAa(rd - .20, w));
    float al = dot(p, vec2(.44, .90)), la = (floor(al / 1.5) + .5) * 1.5, ld = length(vec2(al - la, rd - .30));
    float seen = 1. - smoothstep(.52, .74, down); // a lamp seen from straight above is a disc: let it go
    g += seen * lamp * mix(.30, .60, night) * vauLamp(ld, .036, w) + lamp * mix(.030, .075, night) * exp(-ld * ld * 12.);
    // the excavation: a true shaft going down in steps, each a dark wall under a lit lip, black at the bottom;
    // its light is the work lamps standing on the rim
    vec2 hc = vec2(-6.9, -6.3), h = p - hc; float r = length(h);
    vec3 spoil = mix(vec3(.165, .130, .130), vec3(.030, .025, .028), night), wall_ = mix(vec3(.028, .020, .038), vec3(.004, .003, .008), night), ledge = mix(vec3(.205, .140, .100), vec3(.036, .024, .019), night), lip = mix(vec3(.48, .30, .13), vec3(.22, .115, .030), night);
    g = mix(g, spoil, (1. - vauAa(r - 2.6, w)) * .55);
    float open_ = 1. - vauAa(r - 2.25, w);
    g = mix(g, wall_, open_);
    vec2 h1 = p * 1.09 - hc, h2_ = p * 1.19 - hc, h3_ = p * 1.31 - hc;
    float o1 = open_ * (1. - vauAa(length(h1) - 2.25, w)), o2 = o1 * (1. - vauAa(length(h1) - 1.65, w));
    g = mix(g, ledge, o1); g = mix(g, wall_ * .75, o2);
    float o3 = o2 * (1. - vauAa(length(h2_) - 1.65, w)), o4 = o3 * (1. - vauAa(length(h2_) - 1.10, w));
    g = mix(g, ledge * .62, o3); g = mix(g, wall_ * .50, o4);
    float o5 = o4 * (1. - vauAa(length(h3_) - 1.10, w)), o6 = o5 * (1. - vauAa(length(h3_) - .60, w));
    g = mix(g, ledge * .36, o5); g = mix(g, vec3(.004, .003, .008), o6);
    // the lips, brighter on the side the lamps reach
    float side_ = .55 + .45 * dot(h / max(r, .001), vec2(-.6, -.8));
    g = mix(g, lip, (1. - vauAa(abs(r - 2.25) - .055, w)) * (.45 + .55 * side_));
    g = mix(g, lip * .72, (1. - vauAa(abs(length(h1) - 1.65) - .045, w)) * o1 * side_);
    g = mix(g, lip * .45, (1. - vauAa(abs(length(h2_) - 1.10) - .040, w)) * o3 * side_);
    // the gantry over it
    vec2 gp = mat2(.80, .60, -.60, .80) * h;
    float beam_ = max(abs(gp.y + .15) - .17, abs(gp.x) - 2.9);
    float lattice = max(vauAa(abs(gp.y + .15) - .11, w), 1. - vauAa(abs(abs(fract(gp.x * 1.8) - .5) - abs(gp.y + .15) * 1.6) - .07, w * 2.));
    g = mix(g, mix(vec3(.270, .150, .030), vec3(.030, .020, .012), night), (1. - vauAa(beam_, w)) * lattice);
    // five lamps on the rim: a post, its head, the pool it lays down the wall
    for (int k = 0; k < 5; k++) {
      float a_ = float(k) * 1.2566 + .5; vec2 lp = vec2(cos(a_), sin(a_)) * 2.42, v = h - lp; float l = length(v);
      g += lamp * mix(.11, .15, night) * exp(-dot(h - lp * .80, h - lp * .80) * 3.2) * (1. - o6);
      g = mix(g, vec3(.010, .008, .012), 1. - vauAa(max(abs(v.x) - .035, abs(v.y - .14) - .17), w));
      g = mix(g, vec3(1.0, .66, .24) * mix(.55, .70, night), vauLamp(l, .15, w));
    }
    // the second working, far side
    vec2 s2 = p - vec2(5.2, 4.4);
    vec2 sc = mat2(.93, -.36, .36, .93) * s2;
    float slab = max(abs(sc.x) - 1.3, abs(sc.y) - .8);
    g = mix(g, mix(vec3(.190, .155, .120), vec3(.025, .024, .030), night), 1. - vauAa(slab, w));
    g = mix(g, mix(vec3(.100, .105, .110), vec3(.014, .015, .022), night), 1. - vauAa(max(abs(abs(sc.x) - .62) - .46, abs(sc.y + .1) - .46), w));
    g += teal * mix(.16, .36, night) * (1. - vauAa(max(abs(fract(sc.x * 2.1) - .5) - .22, abs(sc.y - .56) - .07), w * 2.)) * (1. - vauAa(abs(sc.x) - 1.15, w));
    c = mix(g, haze, .20);
    // ---- two planes of shelves, each a flat top with a face in two strata under its edge
    for (int k = 0; k < 2 && down > .13; k++) {
      float D = k == 0 ? 1.85 : 1.0, seed = k == 0 ? 41. : 7.3, th = k == 0 ? .60 : .70, far_ = k == 0 ? .34 : .04;
      vec2 s = q * D; float ws = wq * D, aa = ws * .7 + .004;
      float hole = .5 * (1. - smoothstep(.75, 1.25, length(q - vec2(-2.3, -2.1))));
      float m0 = vauRock(s, seed) - hole, m1 = vauLow(s * 1.10, seed) - hole, m2 = vauLow(s * 1.23, seed) - hole;
      float top_ = vauAa(m0 - th, aa), f1 = vauAa(m1 - th, aa), f2 = vauAa(m2 - th, aa);
      float rim = 1. - vauAa(vauLow(s + sun * .10, seed) - th, aa * 2.);
      vec3 face1 = k == 0 ? mix(vec3(.078, .060, .082), vec3(.016, .014, .020), night) : mix(vec3(.110, .060, .044), vec3(.013, .011, .014), night);
      vec3 face2 = k == 0 ? mix(vec3(.036, .032, .056), vec3(.006, .006, .011), night) : mix(vec3(.036, .024, .034), vec3(.004, .004, .008), night);
      vec3 flat_ = k == 0 ? mix(vec3(.098, .078, .098), vec3(.012, .012, .020), night) : mix(vec3(.155, .098, .056), vec3(.011, .010, .015), night);
      vec3 edge = k == 0 ? mix(vec3(.255, .175, .140), vec3(.034, .040, .066), night) : mix(vec3(.450, .285, .120), vec3(.042, .046, .070), night);
      vec3 r_ = mix(flat_, flat_ * 1.32, vauAa(m0 - th - .085, aa));
      r_ = mix(r_, edge, rim * (1. - vauAa(m0 - th - .035, aa)));
      c = mix(c, mix(face2, haze, far_), f2);
      c = mix(c, mix(face1, haze, far_), f1);
      c = mix(c, mix(r_, haze, far_), top_);
      // work lamps on the ledges
      float cell = k == 0 ? .95 : 1.25; vec2 id = floor(s / cell); float hh = h2(id + seed);
      vec2 o = (id + .2 + .6 * vec2(h2(id + 5.), h2(id + 9.))) * cell; float dl = length(s - o);
      float here = step(mix(.45, .62, night), hh) * step(th - .02, vauLow(o, seed));
      vec3 ink = hh > .93 ? teal : lamp;
      c += ink * here * (1. - smoothstep(.52, .74, down)) * (mix(.55, .75, night) * vauLamp(dl, .017, ws) + mix(.060, .085, night) * exp(-dl * dl * 55.));
    }
    c = mix(c, haze, smoothstep(.36, .136, down));
  }
  // ---- above: the cavern's far wall in strata, buttresses before it, the roof hanging
  if (n.y > -.14) {
    float aa = px * 1.3 + .0008;
    float wv = n.y + .045 * ns(d * 2.6 + 5.) + .012 * ns(d * 9.);
    vec3 wall = mix(vec3(.098, .085, .112), vec3(.014, .014, .022), night);
    float s1 = vauAa(abs(fract(wv * 7.5) - .5) - .25, aa * 7.5), s2 = vauAa(fract(wv * 2.9 + .3) - .72, aa * 2.9);
    wall *= .84 + .34 * s1 - .34 * s2;
    // the floods on the wall
    wall += mix(vec3(.090, .060, .028), vec3(.012, .008, .004), night) * smoothstep(.55, .9, ns(d * 1.9 + 30.)) * smoothstep(.3, -.05, n.y);
    vec3 up = mix(wall, haze, smoothstep(.06, -.06, n.y));
    // small far lights along two ledges
    float N = 46., a = atan(n.x, n.z) / 6.2831853 * N, id = mod(floor(a), N);
    for (int k = 0; k < 2; k++) {
      float fk = float(k), h = h2(vec2(id, fk + 2.)), y = (k == 0 ? .028 : .112) + .025 * ns(d * 3. + fk * 9.);
      float run = vauAa(ns(d * 4. + fk * 5.) - .42, .05);
      up = mix(up, up * .55, (1. - vauAa(abs(n.y - y + .008) - .005, aa)) * run);
      vec2 e = vec2((fract(a) - .3 - .4 * h) * 6.2831853 / N, n.y - y); float l = length(e);
      up += (h > .94 ? teal : lamp) * step(mix(.40, .60, night), h) * run * (mix(.45, .55, night) * vauLamp(l, .0036, aa) + .05 * exp(-l * l * 2200.));
    }
    // two ranks of rock columns, faceted, the nearer darker
    for (int k = 0; k < 2; k++) {
      float fk = float(k), freq = k == 0 ? 3.6 : 2.3;
      float m = vauTri(d * freq + 11. + fk * 37.), m2 = vauTri(d * freq * 3.4 + fk * 5.);
      float h = -.10 - fk * .02 + (.33 - fk * .09) * smoothstep(.48, .72, m) + .060 * m2;
      vec3 col = k == 0 ? mix(vec3(.066, .056, .086), vec3(.009, .009, .015), night) : mix(vec3(.060, .034, .028), vec3(.004, .004, .008), night);
      float lit_ = vauAa(vauTri(d * freq + 11.12 + fk * 37.) - m, .004);
      vec3 sidec = col * (1. + .95 * lit_) * (.82 + .34 * s1);
      sidec += col * .9 * (1. - vauAa(abs(fract(wv * 7.5) - .02) - .05, aa * 7.5));
      up = mix(up, mix(sidec, haze, (1. - fk) * .24 + smoothstep(.02, -.11, n.y) * .5), 1. - vauAa(n.y - h, aa));
    }
    // the roof, hung with stone
    for (int k = 0; k < 2; k++) {
      float fk = float(k);
      float spike = vauTri(d * (12. - fk * 4.) + fk * 23.);
      float h = .215 + fk * .055 - .060 * vauTri(d * 2.7 + fk * 8.) - (.090 + .035 * fk) * smoothstep(.55, .95, spike);
      vec3 col = k == 0 ? mix(vec3(.062, .045, .040), vec3(.008, .008, .013), night) : mix(vec3(.030, .023, .025), vec3(.003, .003, .006), night);
      col *= .85 + .35 * vauAa(vauTri(d * (12. - fk * 4.) + fk * 23. + .22) - spike, .01);
      up = mix(up, col, vauAa(n.y - h, aa));
    }
    c = mix(c, up, smoothstep(-.135, -.03, n.y));
  }
  return c; }
`;
