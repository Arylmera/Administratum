// Ordo Xenos: a dead world not of men. Vast smooth arches, ribs and horn-shaped spires, bone-pale, standing in a teal mist over curved terraces.
// Vertical things are drawn in (azimuth, tan elevation), the ground on a plane under the camera: true perspective, no seam.
export const sky = `
const float XNTAU = 6.2831853, XNGND = -1.7;
// a horn: swept to one side, thick at the foot, a fine tip; a slot through the big ones
float xnhorn(float x, float z, float W, float H, float bend, float ex, float ez) { float k = clamp((z - XNGND) / (H - XNGND), 0., 1.), cx = bend * k * k, hw = W * pow(1. - k, .75) * (1. + .5 * smoothstep(.3, 0., k)) + .12 * W * (1. - k);
  float body = hw - abs(x - cx); float slot = W * .22 * (1. - abs(k - .42) * 5.) - abs(x - cx - W * .08); return min(body, -slot); }
// an arch of bone: a half ellipse, heavy at its feet, thin at the crown; cut: one end broken off
float xnarch(float x, float z, float R, float Hh, float th, float cut) { vec2 p = vec2(x / R, max(z - XNGND, 0.) / Hh); float r = length(p), f = (r - 1.) * min(R, Hh);
  float up = p.y / max(r, 1e-3), w = th * (1.15 - .75 * up);
  if (cut > 0. && p.x > .1) w *= smoothstep(cut - .10, cut + .25, up);
  return w - abs(f); }
// a rib's lit strip: the whole flank that faces the sun, thinning away round the crown to nothing on the far leg
float xnrib(vec2 p, float f, float th, float sun, float ex) { float L = clamp(.5 + .75 * p.x * sun / max(length(p), 1e-3), 0., 1.); return smoothstep(-ex, ex, f - th * (.95 - 1.9 * L)); }
// pale bone in two flat tones and a soft rim of the sky's light; long grooves follow the form
vec3 xnbone(float lit, float z, float haze, vec3 air) {
  float day_ = 1. - uNight;
  float near = smoothstep(.55, .12, haze);
  vec3 c = mix(mix(vec3(.0035, .0100, .016), vec3(.085, .165, .19), day_), mix(mix(vec3(.024, .050, .060), vec3(.085, .150, .150), near), vec3(.56, .62, .50), day_), lit);
  c *= .62 + .38 * smoothstep(XNGND, XNGND + 1.1, z);
  return mix(c, air, haze); }
void xnring(inout vec3 c, float a, float t, float px, float h, float d, float n, float seed, float haze, vec3 air, float As, float full, float Af, float keep) {
  float cell = a / XNTAU * n, i = mod(floor(cell), n); float r1 = h2(vec2(i, seed)), r2 = h2(vec2(seed + 3., i)), r3 = h2(vec2(i + 17., seed * 1.7)); if (r1 > full) return;
  if (abs(mod((floor(cell) + .5) / n * XNTAU - Af + 3.14159265, XNTAU) - 3.14159265) < keep) return; // a whole cell goes, never a slice of one
  float step_ = XNTAU / n * d, x = (fract(cell) - .5 - (r2 - .5) * .12) * step_, z = t * d, ex = px / h * d, ez = px / (h * h) * d;
  float sun = sin(As - (a - x / d)) > 0. ? 1. : -1., grounded = smoothstep(-ez, ez, z - XNGND - .03 * abs(sin(x * 9. / step_)));
  float e = max(ex, ez * .7), v, lit, groove = 0.;
  if (r3 < .46) { float R = step_ * (.22 + .12 * r2), Hh = R * (2.0 + 2.4 * r1), th = R * .17;
    v = xnarch(x, z, R, Hh, th, r2 > .55 ? .72 : 0.); if (v < -e) return;
    vec2 p = vec2(x / R, max(z - XNGND, 0.) / Hh); float f = (length(p) - 1.) * min(R, Hh); lit = xnrib(p, f, th, sun, ex);
    groove = smoothstep(ex, -ex, abs(f) - th * .06); }
  else { float W = step_ * (.07 + .07 * r2), H = XNGND + W * (7. + 9. * r1 * r1), bend = (r3 > .73 ? 1. : -1.) * W * (.7 + 1.2 * r2);
    v = xnhorn(x, z, W, H, bend, ex, ez); if (z > H || v < -e) return;
    float k = clamp((z - XNGND) / (H - XNGND), 0., 1.), u = x - bend * k * k; lit = smoothstep(-ex, ex, u * sun - W * .06 * (1. - k));
    groove = smoothstep(ex, -ex, abs(u * sun + W * .42 * (1. - k)) - W * .05 * (1. - k)); }
  float cov = smoothstep(-e, e, v) * grounded; if (cov <= 0.) return;
  vec3 s = xnbone(lit, z, haze, air); s = mix(s, mix(s, mix(vec3(.004, .012, .018), vec3(.07, .14, .17), 1. - uNight), 1. - haze), groove * .55);
  s += uNight * vec3(.02, .16, .13) * step(.86, r2) * groove * (1. - haze) * .8;
  s = mix(s, air, .75 * smoothstep(.45, 0., z - XNGND)); c = mix(c, s, cov); }
// the great ribs: a colossus lain down, its ribs rising one behind the other toward a long curved spine-spire
void xngreat(inout vec3 c, float a, float t, float px, float h, float Af, float As, vec3 air) {
  float da = mod(a - Af + 3.14159265, XNTAU) - 3.14159265; if (abs(da) > .75) return;
  float sun = sin(As - Af) > 0. ? 1. : -1.;
  for (int k = 0; k < 4; k++) { float f = float(k), d = 4.4 - .75 * f, x = (da - .27 + .17 * f) * d, z = t * d, ex = px / h * d, ez = px / (h * h) * d;
    float grounded = smoothstep(-ez, ez, z - XNGND), e = max(ex, ez * .7);
    float R = .42 + .05 * f, Hh = 1.35 + .20 * f, th = .085; float v = xnarch(x, z, R, Hh, th, k == 3 ? .80 : 0.);
    float cov = smoothstep(-e, e, v) * grounded; if (cov > 0.) { vec2 p = vec2(x / R, max(z - XNGND, 0.) / Hh); float q = (length(p) - 1.) * min(R, Hh), lit = xnrib(p, q, th, sun, ex);
      vec3 s = xnbone(lit, z, .30 - .08 * f, air); s *= 1. - .3 * smoothstep(ex, -ex, abs(q) - th * .07);
      s = mix(s, air, .7 * smoothstep(.45, 0., z - XNGND)); c = mix(c, s, cov); } }
  float d = 3., x = (da + .34) * d, z = t * d, ex = px / h * d, ez = px / (h * h) * d;
  float v = xnhorn(x, z, .17, .55, .46, ex, ez), cov = z > .55 ? 0. : smoothstep(-ex, ex, v) * smoothstep(-ez, ez, z - XNGND);
  if (cov > 0.) { float k = clamp((z - XNGND) / 2.25, 0., 1.), u = x - .46 * k * k; vec3 s = xnbone(smoothstep(-ex, ex, u * sun - .01), z, .10, air);
    s = mix(s, mix(s * .55, s, step(.3, fract(z * 6.5 - k * 2.))), step(0., -u * sun) * .8); s = mix(s, air, .7 * smoothstep(.45, 0., z - XNGND)); c = mix(c, s, cov); } }
vec3 skyAt(vec3 n) {
  float day_ = 1. - uNight, h = max(length(n.xz), 1e-3), a = atan(n.x, n.z), t = n.y / h, px = max(length(fwidth(n)), 1e-5);
  float Af = 4.42, As = Af + 1.75; vec2 S = vec2(sin(As), cos(As));
  float toSun = dot(n.xz / h, S) * .5 + .5;
  vec3 air = mix(mix(vec3(.010, .032, .040), vec3(.018, .052, .056), toSun * toSun), mix(vec3(.28, .47, .49), vec3(.56, .70, .60), toSun * toSun), day_);
  vec3 c = mix(air, mix(vec3(.002, .008, .016), vec3(.075, .17, .24), day_), smoothstep(0., .5, n.y));
  if (n.y > -.02) { vec2 u = vec2(n.x, n.z) / (n.y + .22); float m = ns(u * vec2(.7, 2.8) + 14.) * .7 + ns(u * vec2(1.8, 6.) + 5.) * .3, w = fwidth(m) + .02;
    c = mix(c, mix(vec3(.012, .040, .050), vec3(.62, .74, .66), day_), smoothstep(.62 - w, .62 + w, m) * smoothstep(.02, .14, n.y) * .6);
    // a pale dead moon, low, part eaten by shadow
    vec3 M = normalize(vec3(sin(Af + 2.9), .20, cos(Af + 2.9))); float r = length(n - M), e = px + .0008, disc = smoothstep(.085 + e, .085 - e, r), bite = smoothstep(.095 - e, .095 + e, length(n - M - vec3(.045, .030, .02)));
    c = mix(c, mix(vec3(.10, .17, .17), vec3(.78, .84, .74), day_), disc * mix(.12, 1., bite) * mix(.55, .8, uNight) * smoothstep(.0, .05, n.y));
    c += uNight * vec3(.35, .55, .55) * step(.9955, h3(floor(n * 130.))) * smoothstep(.1, .4, n.y); }
  if (n.y < 0.) {
    float dist = XNGND / min(t, -.02); vec2 q = n.xz / h * dist; float aa = clamp(dist * px * 5., .004, .3);
    // the ground: long crescent terraces one over the other, each edge lit and throwing its shade
    vec2 p = q * .9; p += .8 * vec2(ns(p * .7 + 3.), ns(p * .7 + 19.));
    float m = ns(p * .8 + 6.) * .8 + ns(p * 1.9) * .2, ms = ns((p + S * .09) * .8 + 6.) * .8 + ns((p + S * .09) * 1.9) * .2, w = clamp(fwidth(m), .003, .1);
    float l1 = smoothstep(.36 - w, .36 + w, m), l2 = smoothstep(.50 - w, .50 + w, m), l3 = smoothstep(.64 - w, .64 + w, m), rise = smoothstep(.004, .05, m - ms), fall = smoothstep(.004, .05, ms - m);
    vec3 gnd = mix(vec3(.003, .010, .016), vec3(.060, .12, .15), day_);
    gnd = mix(gnd, mix(vec3(.005, .017, .023), vec3(.12, .21, .23), day_), l1); gnd = mix(gnd, mix(vec3(.008, .025, .031), vec3(.21, .32, .30), day_), l2); gnd = mix(gnd, mix(vec3(.012, .034, .040), vec3(.30, .40, .35), day_), l3);
    gnd = mix(gnd, mix(vec3(.028, .070, .075), vec3(.60, .66, .52), day_), rise * l1 * .75); gnd *= 1. - .3 * fall * l1;
    // old channels, faintly alive by night
    float v = abs(ns(p * .55 + 30.) - .5), va = clamp(fwidth(v), .002, .1), line = smoothstep(.012 + va, .012 - va, v) * (1. - l2) * clamp(1.3 - aa * 6., 0., 1.);
    gnd = mix(gnd, mix(vec3(.010, .10, .085), vec3(.045, .10, .13), day_), line);
    // the mist pooled in the hollows
    vec2 sp = q * .5 + vec2(uSkyT * .006, 0.); sp += .6 * vec2(ns(sp * 1.2), ns(sp * 1.2 + 41.)); float f = ns(sp) * .7 + ns(sp * 2.4 + 3.) * .3;
    gnd = mix(gnd, mix(vec3(.010, .032, .040), vec3(.46, .64, .60), day_), smoothstep(.52, .80, f) * .42 + smoothstep(.66 - w, .66 + w, f) * .18);
    gnd = mix(gnd, air, 1. - exp(-max(dist - 2.2, 0.) * .13));
    c = mix(c, gnd, smoothstep(0., -.012, n.y)); }
  xnring(c, a, t, px, h, 14., 52., 1., .80, air, As, .7, Af, 0.);
  xnring(c, a, t, px, h, 8., 30., 2., .52, air, As, .7, Af, 0.);
  xnring(c, a, t, px, h, 4.6, 18., 3., .28, air, As, .68, Af, .45);
  xnring(c, a, t, px, h, 2.6, 11., 4., .12, air, As, .62, Af, .65); xnring(c, a, t, px, h, 1.55, 7., 5., .04, air, As, .55, Af, .65);
  xngreat(c, a, t, px, h, Af, As, air);
  return c; }
`;
