// Ordo Administratum: the endless hive city. Cathedral spires stand in a sea of cloud under a late, warm light; small windows by night.
// Vertical things are drawn in (azimuth, tan elevation): a tower at distance d is true to the camera there, and no seam shows.
export const sky = `
const float T2TAU = 6.2831853, T2SEA = -1.7;
// the half width of a cathedral tower at height z: a needle, two ledged stages, a broad foot
float t2hw(float x, float z, float W, float H) { float B = H - 3.2 * W, hw = z > H ? -W : z > B ? W * .46 * pow((H - z) / (H - B), 1.15) : z > B - 1.5 * W ? W * .5 : z > B - 3.6 * W ? W * .72 : W * .95;
  if (abs(z - B) < .13 * W || abs(z - B + 1.5 * W) < .13 * W) hw += .12 * W;
  float side = W * .11 * clamp((B + .5 * W - z) / (1.3 * W), 0., 1.) * step(B - 1.5 * W, z); return max(hw - abs(x), side > 1e-4 ? side - abs(abs(x) - .63 * W) : -W); }
// stone in two flat tones, the lit side toward the sun; lancet windows that light by night
vec3 t2stone(float x, float z, float W, float H, float sun, float id, float ex, float ez, float haze, vec3 air) {
  float day_ = 1. - uNight, B = H - 3.2 * W;
  float lit = smoothstep(-ex, ex, x * sun - W * .08 + (z > B ? 0. : W * .16 * step(.5, fract(x / W * 2.2))));
  vec3 c = mix(mix(vec3(.0060, .0075, .020), vec3(.170, .125, .195), day_), mix(vec3(.022, .027, .058), vec3(.62, .36, .19), day_), lit);
  c *= 1. - .22 * step(abs(z - B + .2 * W), .09 * W) - .2 * step(abs(z - B + 1.7 * W), .09 * W);
  vec2 cs = min(vec2(.30, .62) * W, vec2(.034, .075)); vec2 g = vec2(x, z) / cs, f = fract(g) - .5, i = floor(g); float fine = clamp(1.6 - 2.4 * ex / cs.x, 0., 1.);
  float win = smoothstep(.17, .10, abs(f.x)) * smoothstep(.34, .25, abs(f.y)) * step(z, B - .15 * W) * fine, on = step(.74, h2(i + id * 7.3));
  c = mix(c, c * .42, win * .75 * day_); c = mix(c, vec3(.44, .21, .055), win * on * uNight * .9);
  c += vec3(.20, .09, .025) * uNight * on * step(z, B - .15 * W) * (1. - fine) * .12;
  return mix(c, air, haze); }
// one ring of towers at distance d, n to the turn
void t2ring(inout vec3 c, float a, float t, float px, float h, float d, float n, float seed, float haze, vec3 air, float As, float full, float Af, float keep) {
  float cell = a / T2TAU * n, i = mod(floor(cell), n); float r1 = h2(vec2(i, seed)), r2 = h2(vec2(seed + 3., i)), r3 = h2(vec2(i + 17., seed * 1.7)); if (r1 > full) return;
  if (abs(mod((floor(cell) + .5) / n * T2TAU - Af + 3.14159265, T2TAU) - 3.14159265) < keep) return; // a whole cell goes, never a slice of one
  float step_ = T2TAU / n * d, x = (fract(cell) - .5 - (r2 - .5) * .24) * step_, z = t * d, ex = px / h * d, ez = px / (h * h) * d;
  float W = step_ * (.13 + .15 * r3), H = T2SEA + W * (2.6 + 5.5 * r2 * r2) + .1;
  float bump = .07 * d / (d + 3.) * abs(sin(x / W * 2.1 + r1 * 9.)) + .05 * abs(sin(x / W * 4.7 + r3 * 7.)) * d / (d + 3.), foot = T2SEA + bump;
  float cov = smoothstep(-ex, ex, t2hw(x, z, W, H)) * smoothstep(-ez, ez, z - foot); if (cov <= 0.) return;
  float sun = sin(As - (a - x / d)) > 0. ? 1. : -1.;
  vec3 s = t2stone(x, z, W, H, sun, i + seed * 31., ex, ez, haze, air);
  s = mix(s, air, .65 * smoothstep(.22, 0., z - foot)); c = mix(c, s, cov); }
// a pointed opening: half width w, sill z0, springing z1
float t2lan(float x, float z, float w, float z0, float z1, float ex, float ez) { float u = clamp((z - z1) / (2.4 * w), 0., 1.); return smoothstep(-ex, ex, w * sqrt(1. - u) - abs(x)) * smoothstep(-ez, ez, z - z0) * smoothstep(ez, -ez, z - z1 - 2.4 * w); }
// a cathedral tower: setbacks under its spire, stepped buttresses at the corners, tall lancets
void t2belfry(inout vec3 c, float x, float z, float W, float H, float sun, float ex, float ez, float foot, float above, vec3 air) {
  float day_ = 1. - uNight, z1 = H - 3.4 * W, z2 = z1 - 2.6 * W, z3 = z2 - 3.4 * W;
  float hw = z > z1 ? W * .56 * clamp((H - z) / (H - z1), 0., 1.) : z > z2 ? W * .62 : z > z3 ? W * .80 : W;
  float cap = z > z2 ? z1 : z > z3 ? z2 : z3;
  float but_ = z > z1 ? 0. : W * .20 * clamp((cap - z) / (1.1 * W), 0., 1.);
  float cov = smoothstep(-ex, ex, hw + but_ - abs(x)) * smoothstep(ez, -ez, z - H);
  float pin = .10 * W * clamp((z1 + 1.3 * W - z) / (1.3 * W), 0., 1.) * step(z1, z); if (pin > 1e-4) cov = max(cov, smoothstep(-ex, ex, pin - abs(abs(x) - .56 * W)));
  cov *= above; if (cov <= 0.) return;
  vec3 dark = mix(vec3(.0060, .0075, .020), vec3(.170, .125, .195), day_), pale = mix(vec3(.022, .027, .058), vec3(.62, .36, .19), day_), s = mix(dark, pale, smoothstep(-ex, ex, x * sun - W * .06));
  float fin = smoothstep(-ex, ex, abs(x) - hw * .74) * step(z, z1); s = mix(s, mix(dark * 1.5, pale * 1.18, step(0., x * sun)), fin);
  s *= 1. - .28 * fin * smoothstep(ex, -ex, abs(abs(x) - hw * .74) - .02 * W);
  s = mix(s, pale * 1.1, .6 * max(smoothstep(.10 * W + ez, .10 * W - ez, abs(z - z2)), smoothstep(.10 * W + ez, .10 * W - ez, abs(z - z3))));
  float lan;
  if (z > z2) { // a rose in the upper stage: pointed petals in a dark eye, no rim
    vec2 o = vec2(x, z - (z2 + 1.3 * W)); float r = length(o), th = atan(o.y, o.x), R = .50 * W;
    s = mix(s, dark * .8, smoothstep(ex, -ex, r - R * 1.14));
    float glass = smoothstep(ex, -ex, r - R * (.52 + .48 * sqrt(abs(cos(th * 4.))))) * smoothstep(-ex, ex, r - R * .24) * smoothstep(.05 * W - ex, .05 * W + ex, abs(sin(th * 4.)) * r);
    lan = 0.; s = mix(s, mix(vec3(.34, .15, .040), mix(vec3(.30, .055, .050), vec3(.70, .42, .22), smoothstep(ex, -ex, r - R * .42)), day_), max(glass, smoothstep(ex, -ex, r - R * .14))); }
  else if (z > z3) lan = t2lan(x, z, .16 * W, z3 + .5 * W, z2 - .95 * W, ex, ez) + t2lan(abs(x) - .40 * W, z, .07 * W, z3 + .5 * W, z2 - 1.3 * W, ex, ez);
  else lan = t2lan(abs(x) - .27 * W, z, .12 * W, z3 - 3.6 * W, z3 - 1.0 * W, ex, ez);
  s = mix(s, mix(vec3(.17, .072, .022), dark * .55, day_), lan);
  s = mix(s, air, .22); s = mix(s, air, .65 * smoothstep(.22, 0., z - foot)); c = mix(c, s, cov); }
// the great cathedral: a nave under a steep roof, its rose, two towers and the crossing's needle
void t2minster(inout vec3 c, float a, float t, float px, float h, float Af, float As, vec3 air) {
  float d = 2.5, da = mod(a - Af + 3.14159265, T2TAU) - 3.14159265; if (abs(da) > .55) return;
  float x = da * d * 1.3, z = t * d * 1.3, ex = px / h * d * 1.3, ez = px / (h * h) * d * 1.3, sun = sin(As - Af) > 0. ? 1. : -1., day_ = 1. - uNight;
  float foot = T2SEA * 1.3 + .08 * abs(sin(x * 11.)) + .05 * abs(sin(x * 27. + 2.));
  float above = smoothstep(-ez, ez, z - foot);
  float ax = abs(x), roof = -.5 + .34 * (1. - ax / .40), pin = .024 * clamp((-.42 - z) / .14, 0., 1.) - abs(mod(x, .16)), nave = smoothstep(-ex, ex, max(min(.40 - ax, roof - z), min(pin, .40 - ax)));
  if (nave * above > 0.) { vec3 s = z > -.56 ? mix(mix(vec3(.007, .008, .022), vec3(.11, .095, .19), day_), mix(vec3(.014, .017, .04), vec3(.22, .15, .21), day_), smoothstep(-ex, ex, x * sun)) * (1. - .2 * smoothstep(ex, -ex, abs(fract(x * 11.) - .5) / 11. - .012)) : mix(mix(vec3(.0075, .009, .024), vec3(.23, .16, .20), day_), mix(vec3(.017, .021, .048), vec3(.54, .33, .19), day_), step(.5, fract(x * 8.)) * .35 + .5);
    vec3 stone = s, ink = mix(vec3(.17, .072, .022), vec3(.050, .034, .085), day_);
    if (z < -.56) {
      // buttresses with sloped heads, a tall lancet in each bay, two lower ones under the rose
      float m = mod(x, .16) - .08, bx = abs(m), but_ = smoothstep(-ex, ex, bx - .058) * smoothstep(ez, -ez, z + .66 - (bx - .058) * 2.), bay = floor(x / .16);
      s = mix(s, stone * (sun * m > 0. ? .72 : 1.28), but_);
      float lan = ax > .11 ? t2lan(m, z, .024, -1.30, -.80 - .07 * h2(vec2(bay, 5.)), ex, ez) : t2lan(abs(x) - .042, z, .022, -1.30, -.96, ex, ez);
      s = mix(s, ink, lan * (1. - but_) * mix(step(.35, h2(vec2(bay, 9.))), 1., day_));
      // the rose: eight pointed petals round a boss, in a dark eye of stone
      vec2 o = vec2(x, z + .71); float r = length(o), th = atan(o.y, o.x), petal = .092 * (.52 + .48 * sqrt(abs(cos(th * 4.))));
      s = mix(s, stone * .55, smoothstep(ex, -ex, r - .108));
      float glass = smoothstep(ex, -ex, r - petal) * smoothstep(-ex, ex, r - .024) * smoothstep(.004 - ex, .004 + ex, abs(sin(th * 4.)) * r);
      s = mix(s, mix(mix(vec3(.30, .085, .035), vec3(.34, .17, .045), step(.055, r)), ink, day_), max(glass, smoothstep(ex, -ex, r - .014))); }
    s = mix(s, mix(vec3(.02, .025, .055), vec3(.75, .48, .28), day_), smoothstep(.014 + ez, .014 - ez, abs(z + .56)));
    s = mix(s, air, .24 + .60 * smoothstep(.22, 0., z - foot)); c = mix(c, s, nave * above); }
  for (int k = -1; k < 2; k += 2) t2belfry(c, x - float(k) * .47, z, .14, k < 0 ? .16 : .02, sun, ex, ez, foot, above, air);
  float y = x - .05, v = min(t2hw(y, z, .075, .30), z - roof + .02), cov = smoothstep(-ex, ex, v) * above;
  if (cov > 0.) { vec3 s = t2stone(y, z, .075, .30, sun, 92., ex, ez, .22, air); c = mix(c, s, cov); } }
vec3 skyAt(vec3 n) {
  float day_ = 1. - uNight, h = max(length(n.xz), 1e-3), a = atan(n.x, n.z), t = n.y / h, px = max(length(fwidth(n)), 1e-5);
  float Af = 4.42, As = Af + 1.75; vec2 S = vec2(sin(As), cos(As));
  float toSun = dot(n.xz / h, S) * .5 + .5;
  vec3 air = mix(mix(vec3(.026, .030, .070), vec3(.050, .040, .074), toSun * toSun), mix(vec3(.45, .40, .52), vec3(.86, .52, .30), toSun * toSun), day_);
  vec3 c = mix(air, mix(vec3(.006, .010, .040), vec3(.10, .21, .48), day_), smoothstep(0., .55, n.y));
  if (n.y > -.02) { vec2 u = vec2(n.x, n.z) / (n.y + .22); float m = ns(u * vec2(.9, 2.6) + 4.) * .65 + ns(u * vec2(2.2, 5.5)) * .35, w = fwidth(m) + .015;
    c = mix(c, mix(mix(vec3(.018, .022, .052), vec3(.56, .36, .44), day_), mix(vec3(.040, .040, .085), vec3(.95, .62, .38), day_), smoothstep(.70 - w, .70 + w, m)), smoothstep(.56 - w, .56 + w, m) * smoothstep(.0, .12, n.y) * .9);
    c += uNight * .45 * step(.9955, h3(floor(n * 130.))) * smoothstep(.12, .4, n.y); }
  if (n.y < 0.) {
    float dist = T2SEA / min(t, -.02); vec2 q = n.xz / h * dist;
    // far below, through the gaps: the hive's roofs and its streets of light
    vec2 gq = mat2(.8, .6, -.6, .8) * q * 2.6; gq.x += h2(vec2(floor(gq.y), 3.)) * 3.; vec2 gi = floor(gq), gf = fract(gq) - .5; float rn = h2(gi), aa = clamp(dist * px * 7., .02, .5);
    vec2 half_ = vec2(.22 + .22 * h2(gi + 2.), .20 + .24 * h2(gi + 4.)); vec2 roofk2 = smoothstep(half_ + aa, half_ - aa, abs(gf)); float roofk = roofk2.x * roofk2.y * step(.18, rn); float fade = clamp(1.2 - aa * 3.6, 0., 1.);
    vec3 deep = mix(vec3(.006, .007, .018), vec3(.13, .11, .22), day_);
    deep = mix(deep, mix(mix(vec3(.009, .010, .026), vec3(.14, .115, .22), day_), mix(vec3(.013, .016, .036), vec3(.18, .135, .22), day_), smoothstep(-aa, aa, gf.x + gf.y * .5)), roofk * fade);
    deep += uNight * fade * (vec3(.16, .070, .018) * (1. - roofk) * step(.72, h2(floor(gq * .5) + 5.)) * .2 + vec3(.55, .28, .08) * step(.86, h2(gi + 9.)) * smoothstep(.10 + aa, .10 - aa, length(gf)));
    // the sea of cloud: round banks, each a lit crown, a warm flank and a cool belly
    vec2 p = q * .95 + uSkyT * .006; p += .55 * vec2(ns(p * .8 + 11.), ns(p * .8 + 37.));
    float big = ns(p * .55 + 3.), m = big * .62 + ns(p * 1.5) * .28 + ns(p * 3.7 + 8.) * .10;
    vec2 ps = p + S * .20; float ms = ns(ps * .55 + 3.) * .62 + ns(ps * 1.5) * .28 + ns(ps * 3.7 + 8.) * .10;
    float w = clamp(fwidth(m), .006, .2), body = smoothstep(.44 - w, .44 + w, m), crown = smoothstep(-.012 - w, .012 + w, m - ms - .018) * body, top = smoothstep(.60 - w, .60 + w, m);
    vec3 shade = mix(vec3(.008, .010, .028), vec3(.20, .18, .38), day_), mid = mix(vec3(.013, .016, .040), vec3(.47, .29, .36), day_), lit = mix(vec3(.030, .036, .078), mix(vec3(.76, .50, .42), vec3(.84, .50, .24), toSun), day_);
    vec3 cl = mix(shade, mid, top); cl = mix(cl, lit, crown);
    cl = mix(cl, mix(shade, deep, .4), (1. - smoothstep(.44, .56, m)) * .5);
    vec3 sea = mix(deep, cl, body);
    sea = mix(sea, air, 1. - exp(-max(dist - 1.2, 0.) * .14));
    c = mix(c, sea, smoothstep(0., -.012, n.y));
  }
  t2ring(c, a, t, px, h, 14., 70., 1., .80, air, As, .8, Af, 0.);
  t2ring(c, a, t, px, h, 8., 44., 2., .60, air, As, .75, Af, 0.);
  t2ring(c, a, t, px, h, 4.8, 28., 3., .38, air, As, .66, Af, 0.);
  t2ring(c, a, t, px, h, 2.8, 17., 4., .18, air, As, .6, Af, 0.);
  t2ring(c, a, t, px, h, 1.55, 11., 5., .04, air, As, .62, Af, .5);
  t2minster(c, a, t, px, h, Af, As, air);
  return c; }
`;
