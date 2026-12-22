// Sunset Drive: a banded sun setting between violet mountains, palms drawn against it, over the dark plain whose grid of
// light the hall already lays (look.js hall.ground, air.js): the horizon here is that plain's far colour, so they meet.
export const sky = `
// one palm at azimuth at_, foot y0, height h, its trunk bent by lean
float synth_palm(float az, float t, float px, float at_, float h, float lean) {
  float x = atan(sin(az - at_), cos(az - at_));
  if (abs(x) > h * 1.1) return 0.;
  vec2 q = vec2(x, t + .012) / h; float w = px / h;
  float s = clamp(q.y, 0., 1.), tx = lean * s * s, wide = mix(.034, .016, s) * (1. + .16 * step(.6, fract(s * 17.)));
  float ink = (1. - smoothstep(wide - w, wide + w, abs(q.x - tx))) * step(q.y, 1.) * step(-.1, q.y);
  vec2 c = q - vec2(lean, 1.);
  for (int i = 0; i < 6; i++) {
    float fi = float(i), dx = i == 0 ? -.56 : i == 1 ? -.42 : i == 2 ? -.2 : i == 3 ? .24 : i == 4 ? .47 : .55;
    float dy = i == 0 ? .10 : i == 1 ? .42 : i == 2 ? .52 : i == 3 ? .50 : i == 4 ? .36 : .02, droop = i == 2 || i == 3 ? .42 : .5;
    float u = c.x / dx; if (u < 0. || u > 1.) continue;
    float leaf = .095 * sin(3.14159 * min(u * .9 + .05, 1.)) * (1. - .7 * abs(fract(u * 7. + fi * .3) - .5) * step(.12, u)), mid = dy * u - droop * u * u;
    float slope = (dy - 2. * droop * u) / dx, d = (c.y - mid) / sqrt(1. + slope * slope);
    ink = max(ink, smoothstep(-leaf - w, -leaf + w, d) * (1. - smoothstep(leaf * .35 - w, leaf * .35 + w, d)));
  }
  return max(ink, 1. - smoothstep(.05 - w, .05 + w, length(c)));
}
vec3 skyAt(vec3 n) {
  float day_ = 1. - uNight, l = max(length(n.xz), .02), t = n.y / l, az = atan(n.x, n.z), px = min(length(fwidth(n)) / (l * l), .03);
  vec3 hor = mix(uSkyLow, uSkyTop, .12) * mix(.7, 1., day_);
  vec3 sun = normalize(uDisc.xyz + vec3(0., 1e-4, 0.)); float sunAz = atan(sun.x, sun.z), R = max(uDisc.w, .2);
  float da = atan(sin(az - sunAz), cos(az - sunAz));
  // the sky: a band of amber by the sun, rose, then violet to the dark above
  vec3 amber = mix(vec3(.055, .010, .040), vec3(.95, .34, .11), day_), rose = mix(vec3(.040, .004, .045), vec3(.55, .075, .17), day_), violet = mix(vec3(.012, .003, .036), vec3(.135, .034, .19), day_), top = mix(vec3(.0025, .0018, .012), vec3(.022, .010, .07), day_);
  float near_ = exp(-da * da * .9);
  vec3 c = mix(hor, mix(rose, amber, near_), smoothstep(.0, .10, t));
  c = mix(c, rose, smoothstep(.08, .24, t)); c = mix(c, violet, smoothstep(.18, .44, t)); c = mix(c, top, smoothstep(.4, .9, t));
  // two long flat bands of cloud, lit from below
  for (int i = 0; i < 2; i++) {
    float fi = float(i), y = .27 + .15 * fi + .018 * sin(az * 3. + fi * 2.), body = ns(vec2(sin(az), cos(az)) * (3.1 + fi) + 7. * fi + 2.) - .48;
    float th = body * .075, d = t - y, w = px + .002;
    float in_ = smoothstep(-w, w, d + th * .35) * (1. - smoothstep(-w, w, d - th));
    vec3 cl = mix(mix(rose, amber, near_) * 1.25, violet * .8, smoothstep(-.3, .6, d / max(th, .001)));
    c = mix(c, cl, in_ * step(0., th) * .85);
  }
  // stars, round points high in the dark
  vec3 g = floor(n * 130.); float b = h3(g + 1.), dot_ = 1. - smoothstep(.35, 1., length(n - normalize(g + .5)) / max(.0006 + .001 * b, length(fwidth(n)) * .9));
  c += uNight * step(.9945, h3(g)) * dot_ * smoothstep(.12, .5, n.y) * (.15 + .6 * b);
  // the sun: big, gold above, magenta below, cut by bands that thicken as they go down
  float a = acos(clamp(dot(n, sun), -1., 1.)), wa = length(fwidth(n)) + 1e-4, sy = (n.y - sun.y) / R;
  float disc = 1. - smoothstep(R - wa, R + wa, a);
  float saw = fract(sy * 5.5), gap = clamp(.16 - .55 * sy, 0., .66), ws = fwidth(sy) * 5.5 + 1e-4;
  float bands = sy < .2 ? smoothstep(gap - ws, gap + ws, saw) * (1. - smoothstep(1. - ws, 1., saw)) : 1.;
  vec3 face = mix(uDiscLow, mix(uDiscLow, uDiscInk, mix(.3, 1., day_)), smoothstep(-.6, .75, sy)) * mix(.17, 1.05, day_);
  c += mix(rose, amber, .6) * exp(-max(0., a - R) * 6.) * mix(.15, .5, day_) * (1. - disc);
  c = mix(c, face, disc * bands);
  // three ranges, the far one pale and hazy, the near one deep violet; a pass opens before the sun
  float pass_ = mix(.24, 1.08, smoothstep(.06, .62, abs(da)));
  vec3 lit, shd;
  for (int i = 0; i < 3; i++) {
    float fi = float(i), N = i == 0 ? 26. : i == 1 ? 36. : 52., k = 13. * fi + 3.;
    float H = (i == 0 ? .25 : i == 1 ? .16 : .085) * pass_ * (i == 2 ? smoothstep(.25, 1.1, abs(da)) * 1.15 : 1.);
    // straight flanks from peak to hollow, N of them round the eye
    float u = az * N / 6.28318 + fi * .7, pk = 2. * floor((u + 1.) / 2.), rel = u - pk, side = rel < 0. ? -1. : 1.;
    float top_ = H * (.45 + .55 * h2(vec2(mod(pk, N), k))), low_ = H * (.14 + .32 * h2(vec2(mod(pk + side, N), k + 5.)));
    float y = mix(top_, low_, abs(rel)) + H * .09 * (ns(vec2(sin(az), cos(az)) * 34. + k) - .5);
    float in_ = 1. - smoothstep(-px, px, t - y);
    lit = i == 0 ? mix(vec3(.085, .016, .10), vec3(.34, .085, .25), day_) : i == 1 ? mix(vec3(.040, .007, .070), vec3(.17, .033, .19), day_) : mix(vec3(.014, .0035, .030), vec3(.062, .014, .095), day_);
    shd = i == 0 ? mix(vec3(.045, .010, .085), vec3(.21, .060, .24), day_) : i == 1 ? mix(vec3(.018, .0045, .045), vec3(.085, .020, .135), day_) : mix(vec3(.006, .002, .018), vec3(.028, .008, .058), day_);
    // the flank turned to the sun takes its light, the edge between the two falling aslant from the peak
    float wu = px * N / 6.28318, edge = rel * sign(-da) + (top_ - t) / max(H, .01) * .45 * (h2(vec2(mod(pk, N), k + 9.)) - .3);
    float down = (top_ - t) / max(H, .01), wash = smoothstep(-wu, wu, edge) * (1. - smoothstep(-wu, wu, abs(rel) - .55 - .5 * down)) * (1. - smoothstep(.5, 1., down) * .5);
    vec3 m = mix(shd, lit * (1. + .5 * near_), wash);
    m = mix(m, hor, (i == 0 ? .22 : i == 1 ? .08 : .0) + .3 * smoothstep(.035, -.01, t));
    c = mix(c, m, in_);
  }
  // palms: a pair left of the sun, one alone far to its right, a few round the rest of the horizon
  float palm = synth_palm(az, t, px, sunAz - .50, .25, .16);
  palm = max(palm, synth_palm(az, t, px, sunAz - .37, .165, .28));
  palm = max(palm, synth_palm(az, t, px, sunAz + .44, .20, -.22));
  palm = max(palm, synth_palm(az, t, px, sunAz + 1.85, .23, -.12));
  palm = max(palm, synth_palm(az, t, px, sunAz - 2.3, .18, .2));
  c = mix(c, mix(vec3(.0035, .0012, .009), vec3(.016, .004, .030), day_), palm);
  // under the horizon: the plain's far colour, sinking to its ink
  vec3 ink = vec3(.0037, .0018, .009);
  vec3 under = mix(hor, ink, smoothstep(.02, .28, -n.y));
  return mix(c, under, smoothstep(px, -px - .012, t));
}
`;
