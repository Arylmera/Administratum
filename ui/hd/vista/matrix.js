// Green Code: a green-black void, monolithic dark blocks standing out of the depth and thin falls of glyphs between them.
// Painted on the cylinder round the eye (az, t = tan of the elevation): a vertical edge stays vertical, so the blocks stand
// in true perspective. Three depth planes, far to near.
export const sky = `
vec3 matrix_void(float t) {
  float day_ = 1. - uNight;
  vec3 hor = mix(vec3(.004, .022, .011), vec3(.050, .100, .070), day_), up = mix(vec3(.0005, .0025, .0012), vec3(.009, .022, .015), day_), dn = mix(vec3(.0004, .0028, .0015), vec3(.006, .017, .011), day_);
  vec3 c = mix(hor, up, smoothstep(.0, .55, t));
  return mix(c, dn, smoothstep(.05, 1.7, -t));
}
// one plane of blocks: n cells round the eye
void matrix_blocks(inout vec3 c, float az, float t, float px, float k, float n) {
  float day_ = 1. - uNight, u = az * n / 6.28318, cell = floor(u), f = u - cell, id = mod(cell, n) + k * 71.;
  float r = h2(vec2(id, 3.1)), r2 = h2(vec2(id, 9.7)), r3 = h2(vec2(id, 17.3));
  if (r < (k == 0. ? .2 : .46)) return;
  float a = .04 + .22 * r2, b = min(.96, a + .34 + .4 * r3), m = mix(a, b, .34 + .3 * h2(vec2(id, 5.)));
  float top = (k == 0. ? .35 : k == 1. ? -.08 : -.28) - (k == 0. ? .5 : k == 1. ? .48 : .7) * h2(vec2(id, 23.)) + step(.86, r) * (.4 + .6 * r3);
  float wf = px * n / 6.28318 * 1.2, side = smoothstep(a - wf, a + wf, f) * (1. - smoothstep(b - wf, b + wf, f));
  if (side <= 0.) return;
  float tent = f < m ? clamp((f - a) / (m - a), 0., 1.) : clamp((b - f) / (b - m), 0., 1.);
  float cap = (b - a) * 6.28318 / n * .36 * clamp(.2 - top, 0., 1.), e = px * 1.3;
  float body = 1. - smoothstep(-e, e, t - (top + cap * tent));
  float roof = smoothstep(-e, e, t - (top - cap * tent)) * step(.001, cap);
  vec3 lit = mix(vec3(.0016, .0095, .0048), vec3(.024, .062, .038), day_), cool = mix(vec3(.0004, .0024, .0016), vec3(.006, .019, .015), day_), lid = mix(vec3(.004, .028, .012), vec3(.072, .150, .095), day_);
  float ww = wf / (b - a); vec3 face = mix(lit, cool, smoothstep(-wf, wf, f - m));
  face *= mix(1.25, .6, smoothstep(0., .9, top - t));
  // one seam of light down a few of them, broken in two long strokes
  float seam = step(.62, h2(vec2(id, 31.))) * (1. - smoothstep(.012, .012 + wf, abs(f - mix(a, m, .55)))) * step(t, top - cap - .05) * step(.3, fract((t - top) * 1.3 + r2));
  face += mix(vec3(.004, .06, .022), vec3(.03, .15, .07), day_) * seam * (.4 + .3 * k);
  vec3 col = mix(face, mix(lid, face, .6 * smoothstep(.55, 1.2, -t)), roof);
  float haze = clamp((k == 0. ? .4 : k == 1. ? .17 : .02) + .7 * smoothstep(.5, 2.4, -t), 0., .94);
  c = mix(c, mix(col, matrix_void(t), haze * (1. - .45 * roof)), side * body);
}
// falls of glyphs: a glyph is one or two thick strokes in a square cell, bright at the head, fading up the trail
void matrix_fall(inout vec3 c, float az, float t, float px, float k, float n) {
  float u = az * n / 6.28318, cell = floor(u), id = mod(cell, n) + k * 37. + 5., r = h2(vec2(id, 1.7));
  if (r < .73) return;
  float g = .019 + .006 * k, x = (u - cell - .5) * 6.28318 / n / g + .5, speed = (.05 + .06 * h2(vec2(id, 4.))) * (1. + .5 * k);
  float head = 1.1 - mod(uSkyT * speed + h2(vec2(id, 8.)) * 3.4, 3.4), up = t - head, len = .5 + .8 * h2(vec2(id, 12.));
  if (up < -g || up > len || x < -.1 || x > 1.1) return;
  float y = t / g, row = floor(y), fy = y - row, h = h2(vec2(id, row)), w = px / g;
  float bar = .11, hy = h < .33 ? .28 : h < .66 ? .5 : .72;
  float hor = (1. - smoothstep(bar - w, bar + w, abs(fy - hy))) * (1. - smoothstep(.36 - w, .36 + w, abs(x - .5 - (h2(vec2(row, id)) - .5) * .25)));
  float vx = fract(h * 7.) < .5 ? .28 : .68, ver = (1. - smoothstep(bar - w, bar + w, abs(x - vx))) * (1. - smoothstep(.3 - w, .3 + w, abs(fy - .5))) * step(.3, fract(h * 13.));
  float ink = mix(max(hor, ver), .3 * step(.15, x) * step(x, .85), smoothstep(.12, .3, w));
  float tail = pow(clamp(1. - (floor(y) * g - head) / len, 0., 1.), 1.7), first = step(floor(y), floor(head / g) + .5);
  float day_ = 1. - uNight;
  vec3 green = mix(vec3(.008, .17, .055), vec3(.09, .38, .17), day_), pale = mix(vec3(.11, .48, .22), vec3(.42, .76, .48), day_);
  float far = (k == 0. ? .25 : k == 1. ? .5 : .75) * (1. - .85 * smoothstep(.35, 1.3, -t));
  c = mix(c, mix(green, pale, first), ink * max(tail, first) * far);
}
vec3 skyAt(vec3 n) {
  float l = max(length(n.xz), .02), t = n.y / l, az = atan(n.x, n.z), px = min(length(fwidth(n)) / (l * l), .05);
  vec3 c = matrix_void(t);
  // the focal mass: a low breath of light far off, to one side
  float d = atan(sin(az - 3.05), cos(az - 3.05));
  c += mix(vec3(.001, .022, .009), vec3(.030, .085, .050), 1. - uNight) * exp(-d * d * 2.2 - (t + .45) * (t + .45) * 3.);
  matrix_blocks(c, az, t, px, 0., 41.); matrix_fall(c, az, t, px, 0., 113.);
  matrix_blocks(c, az + .37, t, px, 1., 23.); matrix_fall(c, az, t, px, 1., 83.);
  matrix_blocks(c, az + 1.13, t, px, 2., 11.); matrix_fall(c, az, t, px, 2., 53.);
  return c;
}
`;
