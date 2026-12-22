// Ordo Malleus, the vista: a violet storm over black fortress-monasteries, a rift of cold light torn in the cloud.
// Painted in the colours the screen should show (sRGB); the end turns them into what the drawn view's curve takes.
export const sky = `
vec3 nm_c(float r, float g, float b) { return vec3(r, g, b) / 255.; }
float nm_cut(float x, float e) { return smoothstep(-e, e, x); }
// a tower: half width w, its walls up to h, a pointed roof r above; > 0 inside
float nm_tow(float x, float y, float w, float h, float r) { return min(w - abs(x), h + r * pow(max(1. - abs(x) / w, 0.), 1.4) - y); }
// one rank of fortress-monasteries on the ground one unit below, d away: x coverage, y its lit side, z a window
vec3 nm_rank(float az, float t, float d, float cells, float seed, float fill, float big, float ex, float ey) {
  float u = az / 6.2831853 * cells + seed * .37, id = mod(floor(u), cells), x = (fract(u) - .5) * 6.2831853 * d / cells, y = t * d + 1.;
  float a = h2(vec2(id, seed)), b = h2(vec2(id + 7., seed)), c = h2(vec2(seed, id + 3.)); if (a > fill) return vec3(0.);
  float s = big * (.75 + .5 * b), half_ = min(2.9 * d / cells, s * .55), o = (c - .5) * half_ * .5; x -= o; float k = half_ / .55, side = b > .5 ? 1. : -1.;
  float main_ = nm_tow(x + .06 * k * side, y, .10 * k, s * (.82 + .2 * c), s * .55);
  float wing = nm_tow(x - .25 * k * side, y, .065 * k, s * (.55 + .2 * a), s * .34);
  float low = nm_tow(x + .31 * k * side, y, .05 * k, s * (.42 + .3 * b), s * .26);
  float nave = min(.40 * k - abs(x), s * (.40 + .06 * step(.5, fract(x / k * 7.))) - y);
  float foot = min(.52 * k - abs(x) - max(y, 0.) * .5, s * .22 - y);
  float m = max(max(main_, wing), max(max(low, nave), foot)); m = min(m, y + .12);
  float lx = m == main_ ? x + .06 * k * side : m == wing ? x - .25 * k * side : m == low ? x + .31 * k * side : x;
  float win = min(.016 * k - abs(x + .06 * k * side), .09 * s - abs(y - s * .60)); win = max(win, min(.010 * k - abs(x - .25 * k * side), .05 * s - abs(y - s * .38)));
  return vec3(nm_cut(m, max(ex, ey) * .7), nm_cut(lx * -side, ex * 1.5), nm_cut(win, ex * .8) * step(.35, c));
}
// round heads of cloud along the azimuth, "heads" to a turn (0 .. 1.3)
float nm_dome(float az, float heads, float seed) {
  float u = az / 6.2831853 * heads, i = floor(u), id = mod(i, heads), h = h2(vec2(id, seed)), x = (u - i) * 2. - 1.;
  return sqrt(max(1. - x * x, 0.)) * h;
}
float nm_bil(float az, float heads, float seed) { return max(nm_dome(az, heads, seed) * 1.25, nm_dome(az + 2.9 / heads, floor(heads * .6), seed + 17.) * 1.6) + .1; }
// one swell of the cloud sea over what is painted: its head lit, falling into its own shade
vec3 nm_sea(vec3 c, float az, vec2 dir, float t, float e, float base, float amp, float heads, float seed, vec3 lit, vec3 mid, vec3 shade) {
  if (t > base + amp * 3.) return c;
  float swell = ns(dir * (2. + seed * .13) + seed * 7.), a = az + uSkyT * .0006 * seed;
  float warp = a + (swell - .5) * 3. / heads, top = base + amp * ((swell - .5) * 2.1 + nm_bil(warp, heads, seed) * .72 + nm_dome(warp, heads * 3., seed + 3.) * .34);
  float deep = top - t, lip = amp * (.08 + .42 * nm_dome(warp + .4 / heads, heads * 2., seed + 9.));
  vec3 s = mix(lit, mid, nm_cut(deep - lip, e * 1.5)); s = mix(s, shade, smoothstep(amp * .55, amp * 2.3, deep));
  return mix(c, s, nm_cut(deep, e));
}
vec3 skyAt(vec3 n) {
  float px = length(fwidth(n)) + 1e-5, night = uNight, H = max(length(n.xz), .02), t = n.y / H, az = atan(n.x, n.z); vec2 dir = n.xz / H;
  const float RA = -2.42; vec2 rd = vec2(sin(RA), cos(RA)); float to = max(dot(dir, rd), 0.), near_ = to * to * to * to;
  vec3 hor = mix(nm_c(158., 140., 172.), nm_c(62., 44., 96.), night), top = mix(nm_c(70., 76., 114.), nm_c(9., 9., 24.), night);
  vec3 cold = mix(nm_c(226., 232., 252.), nm_c(150., 172., 236.), night);
  vec3 c = mix(hor, top, smoothstep(-.02, .55, n.y));
  if (n.y > -.06) {
    // the rift: a long tear, tapered, its lips ragged
    float da = atan(sin(az - RA), cos(az - RA)), s = (t - .17) / .2; float axis = da - (t - .17) * .7 + (ns(vec2(t * 13., 3.)) - .5) * .09 + (ns(vec2(t * 37., 9.)) - .5) * .045;
    float wide = .06 * max(1. - s * s, 0.) * (.45 + 1.1 * ns(vec2(t * 24., 21.))), rift = nm_cut(wide - abs(axis), px * 1.5) * step(abs(s), 1.);
    float branch = axis - (t - .15) * .9 - (ns(vec2(t * 29., 5.)) - .5) * .05; rift = max(rift, nm_cut(.014 * (1. - abs(t - .2) / .08) - abs(branch), px));
    float spill = near_ * exp(-abs(axis) * 5.) * max(1. - s * s * .5, 0.);
    c = mix(c, mix(c, cold, .5), spill);
    // two shelves of storm, their bellies in round heads, their lips cold by the rift
    float e = px * 1.5, open_ = nm_cut(abs(axis) - wide - .015, .02);
    c = mix(c, cold, rift * .96); c = mix(c, mix(c, mix(nm_c(250., 252., 255.), nm_c(170., 188., 236.), night), .8), nm_cut(wide * .45 - abs(axis), px * 2.) * step(abs(s), .85));
    for (int k = 0; k < 2; k++) {
      float f = float(k), base = .10 + .13 * f, a = az - uSkyT * .001 * (f + 1.);
      float belly = base + (ns(dir * (2.3 + f) + 4. + f * 9.) - .5) * .16 - .034 * nm_bil(a, 13. - 4. * f, 21. + f) - .012 * nm_bil(a, 41. - 9. * f, 27. + f);
      float over = t - belly, on = nm_cut(over, e) * mix(1., nm_cut(abs(axis) - wide * (2.1 - .9 * f), .012), near_ * step(abs(s), 1.));
      vec3 body = k == 0 ? mix(nm_c(112., 104., 142.), nm_c(36., 27., 66.), night) : mix(nm_c(84., 84., 120.), nm_c(19., 16., 40.), night);
      vec3 lip = mix(mix(nm_c(196., 182., 206.), nm_c(80., 64., 130.), night), cold, near_ * exp(-abs(axis) * 3.));
      vec3 sh = mix(lip, body, nm_cut(over - .014 - .012 * near_, e)); sh = mix(sh, top, smoothstep(.10, .24, over) * .55);
      c = mix(c, sh, on * (k == 0 ? .94 : 1.));
    }
    vec3 g = floor(n * 150.); c += step(.9965, h3(g)) * night * smoothstep(.4, .55, n.y) * .4;
  }
  vec3 mist = mix(nm_c(146., 130., 164.), nm_c(50., 37., 80.), night); mist = mix(mist, cold, near_ * .2);
  c = mix(c, mist, smoothstep(.07, 0., t) * step(t, .07));
  float ex = px / H, ey = px / (H * H), pool = near_;
  vec3 lit0 = mix(mix(nm_c(190., 182., 208.), nm_c(70., 64., 112.), night), cold, pool * .55);
  vec3 mid0 = mix(mix(nm_c(112., 102., 140.), nm_c(34., 27., 64.), night), cold, pool * .14);
  vec3 sh0 = mix(nm_c(64., 56., 90.), nm_c(13., 10., 30.), night);
  // fortresses and swells of cloud, far to near: each swell hides the feet of what stands behind it
  vec3 r; float y;
  r = nm_rank(az, t, 11., 19., 2., .62, 1.15, ex * 11., ey * 11.); y = t * 11. + 1.;
  c = mix(c, mix(mix(nm_c(112., 102., 142.), nm_c(38., 28., 68.), night), mist, smoothstep(1.3, -.2, y) * .7), r.x);
  if (t < .02) {
    c = nm_sea(c, az, dir, t, ey, -.065, .016, 46., 1., mix(mist, lit0, .5), mix(mist, mid0, .45), mix(mist, sh0, .35));
    c = nm_sea(c, az, dir, t, ey, -.135, .028, 30., 2., mix(mist, lit0, .75), mix(mist, mid0, .75), mix(mist, sh0, .65));
  }
  r = nm_rank(az, t, 5.2, 11., 5., .5, .9, ex * 5.2, ey * 5.2); y = t * 5.2 + 1.;
  { vec3 wall = mix(nm_c(72., 66., 100.), nm_c(17., 12., 36.), night), flank = mix(nm_c(112., 106., 142.), nm_c(40., 34., 72.), night); vec3 f = mix(wall, flank, r.y * (.4 + .6 * near_)); f = mix(f, mist, smoothstep(.55, -.05, y) * .7); c = mix(c, f, r.x * smoothstep(-.09, .2, y)); }
  if (t < -.1) { c = nm_sea(c, az, dir, t, ey, -.25, .045, 19., 3., lit0, mid0, sh0); c = nm_sea(c, az, dir, t, ey, -.43, .07, 13., 4., lit0, mid0, sh0); }
  r = nm_rank(az, t, 2.1, 7., 9., .55, .72, ex * 2.1, ey * 2.1); y = t * 2.1 + 1.;
  { vec3 wall = mix(nm_c(46., 40., 68.), nm_c(9., 7., 20.), night), flank = mix(nm_c(92., 86., 124.), nm_c(34., 30., 66.), night); vec3 f = mix(wall, flank, r.y); f = mix(f, mix(nm_c(236., 220., 255.), nm_c(156., 128., 232.), night), r.z * mix(.3, .9, night)); f = mix(f, mid0, smoothstep(.35, 0., y) * .75); c = mix(c, f, r.x * smoothstep(-.09, .2, y)); }
  if (t < -.4) c = nm_sea(c, az, dir, t, ey, -.72, .11, 10., 5., lit0 * .96, mid0 * .95, sh0);
  r = nm_rank(az, t, 1.05, 5., 4., .7, .40, ex * 1.05, ey * 1.05); y = t * 1.05 + 1.;
  { vec3 wall = mix(nm_c(40., 34., 60.), nm_c(7., 5., 17.), night), flank = mix(nm_c(84., 78., 116.), nm_c(32., 28., 62.), night); vec3 f = mix(wall, flank, r.y); f = mix(f, mix(nm_c(236., 220., 255.), nm_c(150., 122., 224.), night), r.z * mix(.3, .85, night)); f = mix(f, mid0, smoothstep(.16, -.02, y) * .8); c = mix(c, f, r.x * smoothstep(-.09, .2, y)); }
  if (t < -.75) c = nm_sea(c, az, dir, t, ey, -1.2, .16, 8., 6., lit0 * .9, mid0 * .9, sh0);
  return pow(clamp(c, 0., 1.), vec3(2.2)) / mix(1.23, 1.55, night);
}
`;
