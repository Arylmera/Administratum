// Orbital Station: low orbit. The planet fills the depth below, its curved edge under the horizon, a thin blue line of air
// on it and black starry sky above. Seas, lands and turning clouds by day; by night the cities and a sliver of dawn.
// The planet is a true sphere seen from just above, so the lands crowd together toward the edge.
export const sky = `
float orbital_land(vec2 q, vec2 w) { vec2 p = q * .62 + w * 1.5 + 5.3; return ns(p) * .57 + ns(p * 2.13 + 7.) * .29 + ns(p * 4.4 + 19.) * .14; }
// a storm turns the air round it
vec2 orbital_turn(vec2 q, vec2 at_, float s, float k) { vec2 d = q - at_; float a = k * exp(-length(d) * s), ca = cos(a), sa = sin(a); return at_ + vec2(ca * d.x - sa * d.y, sa * d.x + ca * d.y); }
// w: the air's warp, big: where it thickens. Both found once for the pixel
float orbital_cloud(vec2 q, vec2 w, float big) {
  vec2 p = orbital_turn(orbital_turn(q, vec2(-1.9, -1.2), 1.5, 3.6), vec2(2.1, .7), 2.1, -3.);
  p += w;
  float m = ns(p * vec2(.6, 2.) + 2.) * .5 + ns(p * vec2(1.3, 4.6) + 9.) * .32 + ns(p * vec2(3.6, 9.)) * .18;
  float eye = exp(-length(q - vec2(-1.9, -1.2)) * 2.4);
  return m * big + eye * .35;
}
vec3 skyAt(vec3 n) {
  float day_ = 1. - uNight, az = atan(n.x, n.z);
  vec3 C = normalize(vec3(.075, -1., .02));
  float ca = clamp(dot(n, C), -1., 1.), ang = acos(ca), R = 1.19, px = length(fwidth(n)) + 1e-4;
  // ---- space: black, stars, a faint band of far dust, the air standing off the edge
  vec3 space = mix(vec3(.0006, .0009, .0035), vec3(.0015, .003, .012), day_);
  float band = exp(-pow(dot(n, normalize(vec3(.5, .55, .66))) * 5., 2.));
  space += vec3(.0022, .0024, .0055) * band * (.4 + 1.2 * ns(n.xz * 7. + n.y * 3.));
  vec3 g = floor(n * 130.); float b = h3(g + 1.), dot_ = 1. - smoothstep(.35, 1., length(n - normalize(g + .5)) / max(.0006 + .0012 * b * b, px * .9));
  space += step(.992, h3(g)) * dot_ * (.1 + .65 * b * b) * mix(vec3(.72, .82, 1.), vec3(1., .9, .76), step(.7, fract(b * 7.))) * mix(1., .7, day_);
  float out_ = ang - R;
  // dawn creeping round one side of the night limb
  float dd = atan(sin(az - 2.95), cos(az - 2.95)), dawn = exp(-dd * dd * 3.5) * uNight;
  vec3 air = mix(vec3(.010, .045, .14), vec3(.07, .30, .80), day_);
  vec3 halo = air * (exp(-max(out_, 0.) * 120.) + .03 * exp(-max(out_, 0.) * 18.));
  halo += dawn * (vec3(1.2, .33, .06) * exp(-max(out_, 0.) * 190.) + vec3(.05, .20, .65) * exp(-max(out_, 0.) * 75.));
  vec3 sk = space + halo;
  if (ang > R + px) return sk;
  // ---- the ground under the ray
  float d = 1. / sin(R), disc = max(0., d * d * ca * ca - (d * d - 1.)), tt = d * ca - sqrt(disc);
  vec3 p = -C * d + n * tt;
  float mu = clamp(-dot(n, p), 0., 1.); // 1 looking straight down, 0 at the edge
  vec2 q = p.xz * 15. + vec2(.0016, .0007) * uSkyT;
  float fw = clamp(length(fwidth(q)), .002, .2), e;
  vec2 L = normalize(vec2(-.8, -.45));
  vec2 lw = vec2(ns(q * .9 + 4.), ns(q * .9 + 31.)) - .5;
  float h = orbital_land(q, lw), hl = orbital_land(q + L * .09, lw);
  vec2 cp = q * 2.1, aw = (vec2(ns(cp * 1.4), ns(cp * 1.4 + 23.)) - .5) * .4; float big = .75 + .45 * ns(cp * .5 + 12.);
  float cl = orbital_cloud(cp, aw, big), sh = orbital_cloud(cp - L * .2, aw, big);
  float we = clamp(fwidth(cl) * .8, .001, .08), wsh = clamp(fwidth(sh) * .8, .001, .08);
  e = clamp(fwidth(h) * .8, .0008, .06);
  float land = smoothstep(.485 - e, .485 + e, h), shelf = smoothstep(.462 - e, .462 + e, h);
  float relief = smoothstep(.0 - e, .0 + e, h - hl - .008), dry = smoothstep(.43, .49, ns(q * .55 + 41.) + (h - .6) * .4);
  float thin = smoothstep(.595 - we, .62 + we, cl), thick = smoothstep(.69 - we, .705 + we, cl), shadow = smoothstep(.625 - wsh, .65 + wsh, sh);
  vec3 sea = mix(vec3(.004, .030, .125), vec3(.008, .062, .19), smoothstep(.35, .65, ns(q * .45 + 8.)));
  sea = mix(sea, vec3(.014, .17, .25), shelf);
  vec3 ground = mix(vec3(.060, .135, .020), vec3(.50, .29, .085), dry);
  float upland = smoothstep(.61 - e, .61 + e, h);
  ground = mix(ground, mix(vec3(.028, .070, .022), vec3(.32, .145, .060), dry), upland);
  ground *= mix(.75, 1.3, relief);
  vec3 c = mix(sea, ground, land);
  float poles = 1. - .2 * thick;
  c *= 1. - .45 * shadow * (1. - thick);
  float toSun = smoothstep(-we, we, cl - orbital_cloud(cp + L * .11, aw, big) + .006);
  vec3 white = mix(vec3(.30, .40, .62), vec3(.80, .80, .78), toSun);
  // the sun's side is warm and clear, the far side goes toward the dusk
  float sunny = clamp(.62 + .9 * dot(p.xz, L), .25, 1.);
  vec3 dayc = mix(c, white * .86, thin * .5); dayc = mix(dayc, white, thick * .93 * poles);
  dayc *= mix(.34, 1.04, sunny);
  float rim = pow(1. - mu, 3.);
  dayc = mix(dayc, vec3(.11, .33, .68), clamp(rim * 1.05 + .015, 0., .92));
  // ---- the night side: moonless seas, lands barely told apart, the cities
  vec3 nightc = mix(vec3(.0012, .0030, .0095), vec3(.0050, .0060, .0100), land);
  nightc = mix(nightc, mix(vec3(.0052, .0085, .021), vec3(.011, .017, .037), toSun), thin * .45 + thick * .45);
  // towns gather along the coasts and in a few great basins
  float coast = land * (1. - smoothstep(.55, .61, h)), basin = smoothstep(.62, .72, ns(q * 1.55 + 63.));
  float town = land * basin * (.35 + .9 * coast);
  float veil = 1. - .8 * thick;
  vec2 cq = q * 34.; vec2 id = floor(cq), f = cq - id - .5 - (vec2(h2(id + 3.), h2(id + 9.)) - .5) * .55;
  float cw = clamp(length(fwidth(cq)), .02, 1.), rad = .08 + .13 * h2(id + 1.);
  float lamp = (1. - smoothstep(rad - cw * .6, rad + cw * .6, length(f))) * step(h2(id), town * 1.1);
  lamp = mix(lamp, town * .09, smoothstep(.55, 1., cw));
  nightc += vec3(.90, .46, .13) * lamp * veil * .5;
  nightc += vec3(.085, .034, .008) * smoothstep(.2, .9, town) * veil;
  nightc = mix(nightc, vec3(.006, .022, .070), clamp(rim * .9, 0., .8));
  nightc += dawn * rim * rim * vec3(.20, .075, .05);
  vec3 col = mix(dayc, nightc, uNight);
  col += air * pow(1. - mu, 6.) * mix(1.6, .9, day_);
  col += dawn * vec3(.9, .28, .07) * smoothstep(-.028, 0., out_) * .8;
  return mix(col, sk, smoothstep(-px, px, out_));
}
`;
