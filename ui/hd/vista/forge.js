// Ordo Machinum: a forge world. Stacks and foundries stand in their own smoke; molten channels glow far below.
// Vertical things are drawn in (azimuth, tan elevation), the ground on a plane under the camera: true perspective, no seam.
export const sky = `
const float FGTAU = 6.2831853, FGGND = -1.7;
// a tapered stack with a lipped mouth, on a shed with a saw-tooth roof
float fgstack(float x, float z, float W, float H, float ex, float ez) { float k = clamp((H - z) / (9. * W), 0., 1.), hw = W * (.36 + .30 * k);
  if (z > H - .34 * W) hw = W * .50; if (abs(z - H + 1.7 * W) < .12 * W) hw += .09 * W;
  float stack = smoothstep(-ex, ex, hw - abs(x)) * smoothstep(ez, -ez, z - H);
  float roof = FGGND + 2.3 * W + .55 * W * fract((x + 1.7 * W) / (.9 * W));
  float shed = smoothstep(-ex, ex, 1.75 * W - abs(x - .35 * W)) * smoothstep(ez, -ez, z - roof); return max(stack, shed); }
vec3 fgiron(float x, float z, float W, float H, float sun, float id, float ex, float ez, float haze, vec3 air) {
  float day_ = 1. - uNight, shed = smoothstep(ez, -ez, z - (FGGND + 2.85 * W));
  float lit = smoothstep(-ex, ex, x * sun - W * .05 + (shed > .5 ? W * .5 * step(.55, fract(x / W * 1.1)) : 0.));
  vec3 c = mix(mix(vec3(.010, .006, .008), vec3(.085, .048, .050), day_), mix(vec3(.026, .012, .010), vec3(.42, .18, .065), day_), lit);
  c *= 1. - .35 * smoothstep(ez, -ez, abs(z - H + 1.7 * W) - .11 * W) - .3 * smoothstep(ez, -ez, abs(z - H + 4.2 * W) - .07 * W);
  c = mix(c, mix(vec3(.013, .007, .008), vec3(.14, .065, .045), day_), smoothstep(-ez, ez, z - (H - .34 * W)));
  // openings, unequal and few: a slit high or low, now and then a furnace mouth at the foot
  float colw = .95 * W, col = floor(x / colw), r = h2(vec2(col, id)), r2_ = h2(vec2(id, col + 7.)), lx = x - (col + .3 + .4 * r2_) * colw, lz = z - FGGND;
  float fine = clamp(1.7 - 2.2 * ex / (.16 * W), 0., 1.), open_ = 0., hot = 0.;
  if (r < .24) { float z0 = W * (.5 + 1.3 * r2_), tall = W * (.4 + .9 * h2(vec2(col, id + 3.))); open_ = smoothstep(ex, -ex, abs(lx) - .055 * W) * smoothstep(-ez, ez, lz - z0) * smoothstep(ez, -ez, lz - z0 - tall); }
  else if (r > .84) { float wm = W * (.20 + .14 * r2_); hot = smoothstep(-ex, ex, wm - abs(lx)) * smoothstep(ez, -ez, lz - W * (.85 + .5 * r2_) + lx * lx / wm * 1.4) * step(.1 * W, lz); open_ = hot; }
  c = mix(c, mix(mix(vec3(.34, .085, .012), vec3(.60, .24, .04), hot), c * .4, day_ * .65), open_ * shed * fine * .9);
  c += mix(vec3(.10, .022, .004), vec3(.10, .03, .006), day_) * smoothstep(3.4 * W, 0., z - FGGND) * mix(1., .6, day_); // the floor's fire on their feet
  return mix(c, air, haze); }
// the plume: round heaps of smoke leaning off the mouth, one lit side
float fgheap(vec2 p, float W, float H) { float m = -9.; for (int k = 0; k < 4; k++) { float f = float(k); vec2 v = p - vec2(W * (.10 * f + .10 * f * f), H + W * (.35 + .62 * f)); v.y *= 1.2; m = max(m, W * (.36 + .22 * f) - length(v)); } return m; }
void fgsmoke(inout vec3 c, float x, float z, float W, float H, float r, float sun, float ex, float haze, vec3 air) {
  float day_ = 1. - uNight; if (z < H || z > H + 4.2 * W || abs(x - W) > 3.6 * W) return;
  vec2 p = vec2(x, z); p += (vec2(ns(p * 1.5 / W + r * 9.), ns(p * 1.5 / W + 31.)) - .5) * W * .7;
  float m = fgheap(p, W, H), l = fgheap(p + vec2(sun * .30, .26) * W, W, H);
  float cov = smoothstep(-ex * 1.5, ex * 1.5, m); if (cov <= 0.) return;
  float fade = 1. - smoothstep(H + .9 * W, H + 3.8 * W, z);
  vec3 s = mix(mix(vec3(.018, .009, .011), vec3(.22, .135, .12), day_), mix(vec3(.036, .018, .018), vec3(.44, .27, .17), day_), smoothstep(ex * 2., -ex * 2., l));
  s += vec3(.11, .025, .003) * uNight * smoothstep(H + 1.4 * W, H, z) * step(.4, r);
  c = mix(c, mix(s, air, haze), cov * (.25 + .65 * fade)); }
void fgring(inout vec3 c, float a, float t, float px, float h, float d, float n, float seed, float haze, vec3 air, float As, float full, float Af, float keep) {
  float cell = a / FGTAU * n, i = mod(floor(cell), n); float r1 = h2(vec2(i, seed)), r2 = h2(vec2(seed + 3., i)), r3 = h2(vec2(i + 17., seed * 1.7)); if (r1 > full) return;
  if (abs(mod((floor(cell) + .5) / n * FGTAU - Af + 3.14159265, FGTAU) - 3.14159265) < keep) return; // a whole cell goes, never a slice of one
  float step_ = FGTAU / n * d, x = (fract(cell) - .5 - (r2 - .5) * .22) * step_, z = t * d, ex = px / h * d, ez = px / (h * h) * d;
  float W = step_ * (.085 + .085 * r3), H = FGGND + W * (4. + 6.5 * r2 * r2);
  float sun = sin(As - (a - x / d)) > 0. ? 1. : -1.;
  float grounded = smoothstep(-ez, ez, z - FGGND);
  if (r3 > .45 && d < 10.) fgsmoke(c, x, z, W, H, r1, sun, ex, haze, air);
  float x2 = x - 1.2 * W * (r1 < .5 ? 1. : -1.), W2 = W * .62, H2 = H - 1.6 * W;
  float two = smoothstep(-ex, ex, W2 * .42 - abs(x2)) * smoothstep(ez, -ez, z - H2) * grounded * step(.4, r3);
  if (two > 0.) c = mix(c, fgiron(x2, z, W2, H2, sun, i + seed * 13., ex, ez, min(haze + .08, 1.), air), two);
  float cov = fgstack(x, z, W, H, ex, ez) * grounded; if (cov <= 0.) return;
  vec3 s = fgiron(x, z, W, H, sun, i + seed * 31., ex, ez, haze, air);
  c = mix(c, s, cov); }
// the great foundry: stepped bastions, three stacks, the furnace's tall mouth
void fggreat(inout vec3 c, float a, float t, float px, float h, float Af, float As, vec3 air) {
  float d = 3.2, da = mod(a - Af + 3.14159265, FGTAU) - 3.14159265; if (abs(da) > .5) return;
  float x = da * d, z = t * d, ex = px / h * d, ez = px / (h * h) * d, sun = sin(As - Af) > 0. ? 1. : -1., day_ = 1. - uNight;
  float ground = smoothstep(-ez, ez, z - FGGND);
  fgsmoke(c, x - .05, z, .17, .42, .9, sun, ex, .12, air); fgsmoke(c, x + .50, z, .11, .02, .9, sun, ex, .16, air);
  for (int k = 0; k < 3; k++) { float o = k == 0 ? -.50 : k == 1 ? .05 : .52, W = k == 1 ? .17 : .11, H = k == 0 ? .02 : k == 1 ? .42 : -.22; float y = x - o;
    float hw = W * (.42 + .28 * clamp((H - z) / 2., 0., 1.)) + W * .16 * smoothstep(ez, -ez, abs(z - H + .14 * W) - .2 * W);
    float cov = smoothstep(-ex, ex, hw - abs(y)) * smoothstep(ez, -ez, z - H) * ground; if (cov > 0.) c = mix(c, fgiron(y, z, W, H, sun, 90. + float(k), ex, ez, .12, air), cov); }
  float ax = abs(x), top = ax < .38 ? -.55 : ax < .62 ? -.82 : -1.08; top += .09 * step(.5, fract(x * 7.)) * step(.38, ax);
  float body = smoothstep(-ex, ex, .86 - ax) * smoothstep(ez, -ez, z - top) * ground;
  if (ax < .30) body = max(body, smoothstep(ez, -ez, z - (-.34 - ax * .7)) * ground);
  if (body > 0.) { float side = smoothstep(-ex, ex, x * sun), but_ = step(.62, fract(x * 5.2 + .2));
    vec3 s = mix(mix(vec3(.010, .006, .008), vec3(.10, .056, .056), day_), mix(vec3(.024, .011, .010), vec3(.36, .155, .06), day_), max(side * .75, but_ * .55));
    s = mix(s, mix(vec3(.05, .02, .012), vec3(.55, .27, .09), day_), smoothstep(.016 + ez, .016 - ez, abs(z - top + .02)) * step(.3, ax));
    float arch = smoothstep(ex, -ex, ax - .125) * smoothstep(ez, -ez, z - (-.74 - ax * ax * 14.)) * step(-1.62, z); s = mix(s, mix(vec3(.040, .014, .008), vec3(.17, .075, .040), day_), arch);
    float mouth = smoothstep(ex, -ex, ax - .065) * smoothstep(ez, -ez, z - (-.86 - ax * ax * 40.)) * step(-1.5, z);
    float bars = step(.14, abs(fract(x * 14. + .5) - .5)) * step(.1, abs(fract(z * 5.) - .5));
    s = mix(s, mix(vec3(.34, .060, .006), vec3(.80, .38, .06), smoothstep(-.95, -1.5, z)) * mix(.30, 1., bars), mouth);
    s += vec3(.13, .032, .004) * smoothstep(.45, .1, length(vec2(x, (z + 1.2) * .7))) * (1. - mouth) * mix(1., .5, day_);
    s += vec3(.08, .018, .003) * smoothstep(-.9, -1.7, z);
    c = mix(c, mix(s, air, .10), body); } }
vec3 skyAt(vec3 n) {
  float day_ = 1. - uNight, h = max(length(n.xz), 1e-3), a = atan(n.x, n.z), t = n.y / h, px = max(length(fwidth(n)), 1e-5);
  float Af = 4.42, As = Af + 1.75; vec2 S = vec2(sin(As), cos(As));
  float toSun = dot(n.xz / h, S) * .5 + .5;
  vec3 air = mix(mix(vec3(.034, .012, .012), vec3(.075, .024, .014), toSun * toSun), mix(vec3(.34, .20, .13), vec3(.72, .40, .15), toSun * toSun), day_);
  vec3 c = mix(air, mix(vec3(.007, .004, .007), vec3(.105, .068, .072), day_), smoothstep(0., .45, n.y));
  if (n.y > -.02) { vec2 u = vec2(n.x, n.z) / (n.y + .2); float m = ns(u * vec2(1., 2.4) + 9.) * .65 + ns(u * vec2(2.4, 5.) + 2.) * .35, w = fwidth(m) + .015;
    c = mix(c, mix(mix(vec3(.012, .006, .009), vec3(.14, .09, .09), day_), mix(vec3(.050, .017, .012), vec3(.46, .25, .13), day_), smoothstep(.66 + w, .66 - w, m)), smoothstep(.52 - w, .52 + w, m) * smoothstep(.0, .09, n.y) * .92); }
  if (n.y < 0.) {
    float dist = FGGND / min(t, -.02); vec2 q = n.xz / h * dist; float aa = clamp(dist * px * 6., .004, .3);
    // yards and roofs in flat plots
    vec2 gq = mat2(.86, .5, -.5, .86) * q * 2.3; gq.x += h2(vec2(floor(gq.y), 3.)) * 4.; vec2 gi = floor(gq), gf = fract(gq) - .5; float rn = h2(gi), ga = clamp(aa * 2.3, .01, .5), fade = clamp(1.2 - ga * 3., 0., 1.);
    vec2 half_ = vec2(.25 + .2 * h2(gi + 2.), .22 + .22 * h2(gi + 4.)), rk = smoothstep(half_ + ga, half_ - ga, abs(gf)); float roof = rk.x * rk.y * step(.3, rn) * fade;
    vec3 gnd = mix(vec3(.013, .006, .006), vec3(.125, .068, .048), day_);
    gnd = mix(gnd, mix(mix(vec3(.010, .006, .009), vec3(.085, .052, .062), day_), mix(vec3(.022, .011, .011), vec3(.25, .12, .065), day_), smoothstep(-ga, ga, gf.y + .35 * step(.65, rn) * sin(gf.x * 13.))), roof);
    // the molten channels: a few wide winding lines, a crust at the banks, light thrown on the yards
    // two rivers' courses and their feeders: long, broken at the elbows, never a loop
    vec2 p = mat2(.91, .41, -.41, .91) * q; float bend = ns(vec2(p.y * 1.1, 1.)) * .9 + ns(vec2(p.y * 3.3, 7.)) * .28;
    float v1 = abs(fract((p.x + bend) / 2.6 + .5) - .5) * 2.6;
    vec2 p2 = mat2(.30, .95, -.95, .30) * q; float v2 = abs(fract((p2.x + ns(vec2(p2.y * 1.6, 13.)) * .7 + ns(vec2(p2.y * 4.7, 3.)) * .18) / 3.3 + .2) - .5) * 3.3 + .022 + .05 * smoothstep(.45, .6, ns(p2 * .8 + 4.));
    float v = min(v1, v2), va = clamp(fwidth(p.x + bend) + aa * .3, .002, .08), wide = .030 + .045 * smoothstep(.55, .85, ns(q * .9 + 8.));
    float river = smoothstep(wide + va, wide - va, v), core = smoothstep(wide * .4 + va, wide * .4 - va, v), bank = smoothstep(wide + .035 + va, wide + .035 - va, v), glow = exp(-v * 9.);
    float surge = .85 + .3 * ns(p * 3. - uSkyT * .05);
    gnd += mix(vec3(.09, .018, .002), vec3(.20, .06, .008), day_) * glow;
    gnd = mix(gnd, mix(vec3(.010, .004, .004), vec3(.055, .025, .022), day_), bank);
    gnd = mix(gnd, mix(vec3(.30, .050, .004), vec3(.72, .17, .012), day_) * surge, river);
    gnd = mix(gnd, mix(vec3(.55, .17, .018), vec3(1., .50, .07), day_) * surge, core);
    gnd += vec3(.55, .20, .03) * uNight * fade * step(.90, h2(gi + 9.)) * smoothstep(.09 + ga, .09 - ga, length(gf)) * (1. - river);
    // low smoke lying over it
    vec2 sp = q * .55 + vec2(uSkyT * .008, 0.); sp += .5 * vec2(ns(sp * 1.3), ns(sp * 1.3 + 41.)); float m = ns(sp) * .68 + ns(sp * 2.6 + 3.) * .32, ms = ns(sp + S * .14) * .68 + ns((sp + S * .14) * 2.6 + 3.) * .32, w = clamp(fwidth(m), .008, .2);
    float cl = smoothstep(.55 - w, .55 + w, m); vec3 smk = mix(mix(vec3(.026, .012, .013), vec3(.21, .13, .12), day_), mix(vec3(.052, .024, .019), vec3(.46, .28, .17), day_), smoothstep(-w, w, m - ms - .015));
    smk += vec3(.05, .012, .002) * glow;
    gnd = mix(gnd, smk, cl * .82);
    gnd = mix(gnd, air, 1. - exp(-max(dist - 1.6, 0.) * .15));
    c = mix(c, gnd, smoothstep(0., -.012, n.y)); }
  fgring(c, a, t, px, h, 14., 64., 1., .78, air, As, .8, Af, 0.);
  fgring(c, a, t, px, h, 8., 40., 2., .58, air, As, .7, Af, 0.);
  fgring(c, a, t, px, h, 4.8, 24., 3., .36, air, As, .62, Af, 0.);
  fgring(c, a, t, px, h, 2.8, 15., 4., .16, air, As, .55, Af, 0.);
  fgring(c, a, t, px, h, 1.6, 9., 5., .04, air, As, .6, Af, .5);
  fggreat(c, a, t, px, h, Af, As, air);
  return c; }
`;
