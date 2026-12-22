// TRIAL: Darwin's outside, painted: a wooded English valley under the laboratory's crag (old oaks, rock, a stream, a
// glasshouse in its garden), three ranges of hills, a tall sky; by night a moon and a few gas lamps.
export const sky = `float darAa(float d, float w) { return smoothstep(-w, w, d); }
float darBox(vec2 p, vec2 b) { vec2 d = abs(p) - b; return max(d.x, d.y); }
float darTri(vec2 p) { vec2 s = p + (p.x + p.y) * .366, i = floor(s), f = s - i; vec2 o = f.x > f.y ? vec2(1., 0.) : vec2(0., 1.); float hi = max(f.x, f.y), lo = min(f.x, f.y); return h2(i) * (1. - hi) + h2(i + o) * (hi - lo) + h2(i + 1.) * lo; }
vec3 skyAt(vec3 n) {
  float night = uNight, px = length(fwidth(n)) + 1e-5;
  vec2 d = n.xz / max(length(n.xz), 1e-4);
  vec3 haze = mix(vec3(.30, .35, .37), vec3(.026, .034, .058), night);
  vec3 low = mix(vec3(.45, .43, .34), vec3(.036, .045, .072), night), top = mix(vec3(.10, .21, .38), vec3(.004, .006, .020), night);
  vec3 c = mix(low, top, smoothstep(0., .55, n.y));
  if (n.y > -.02) {
    // cumulus: a few large heaps, flat lit top, cool base
    vec2 u = d * 2.1 + vec2(n.y * 3.5, n.y * 6.5);
    float m = puff(u + 2.3), m2 = puff(u + vec2(2.3, 2.3) - vec2(.10, .24)), band = smoothstep(.03, .16, n.y) * (1. - smoothstep(.5, .8, n.y));
    float cl = darAa(m - .65, .012) * band;
    vec3 cc = mix(mix(vec3(.30, .37, .48), vec3(.030, .038, .065), night), mix(vec3(.66, .61, .48), vec3(.075, .090, .135), night), darAa(m2 - .62, .025));
    c = mix(c, cc, cl * .92);
    vec3 moon = normalize(vec3(-.55, .165, -.82)); float a = length(n - moon);
    c += night * vec3(.05, .07, .11) * exp(-a * 9.) * (1. - cl * .5);
    c = mix(c, vec3(.56, .58, .48), night * (1. - smoothstep(.028 - px, .028 + px, a)) * (1. - cl * .7));
    vec3 g = floor(n * 120.); float s = step(.9955, h3(g)) * (1. - smoothstep(.3, 1., length(n - normalize(g + .5)) / max(.0012, px)));
    c += night * s * .35 * smoothstep(.14, .4, n.y) * (1. - cl);
  }
  // ---- the valley floor, seen from above
  float down = max(-n.y, .055);
  vec2 q = n.xz / down * 1.5;
  float w = clamp(px * (1.5 + length(q)) / down, .003, .25);
  if (n.y < .0) {
    vec2 sun = mix(normalize(vec2(.45, .35)), normalize(vec2(-.42, .44)), night);
    vec2 wq = q + .55 * vec2(ns(q * .9) - .5, ns(q * .9 + 17.) - .5);
    // meadows: broad washes
    float f1 = ns(wq * .75 + 4.), f2 = ns(wq * .55 + 31.);
    vec3 g = vec3(.130, .175, .068);
    g = mix(g, vec3(.195, .215, .080), darAa(f1 - .56, w * .8));
    g = mix(g, vec3(.082, .130, .066), darAa(f2 - .57, w * .6));
    g = mix(g, vec3(.255, .205, .095), darAa(.33 - f1, w * .8) * darAa(f2 - .42, w * .6));
    g *= .88 + .26 * ns(wq * 2.3 + 9.);
    // a hedge where one meadow meets the next
    g = mix(g, vec3(.045, .075, .034), (1. - smoothstep(.008, .008 + w * .9, abs(f1 - .56) * .9)) * .85);
    g = mix(g, vec3(.045, .075, .034), (1. - smoothstep(.006, .006 + w * .9, abs(f2 - .57) * 1.1)) * .7);
    // the stream: the focal line, with its bank and the sky lying on it
    float sd = abs(dot(wq, vec2(.80, -.60)) - .55 + .75 * sin(dot(wq, vec2(.60, .80)) * .85));
    float wide = .13 + .05 * sin(dot(wq, vec2(.6, .8)) * 2.1);
    g = mix(g, vec3(.30, .25, .15), 1. - darAa(sd - wide - .07, w));
    g = mix(g, vec3(.055, .110, .135), 1. - darAa(sd - wide, w));
    g = mix(g, vec3(.24, .36, .44), (1. - darAa(sd - wide * .45, w)) * darAa(ns(wq * 2.6) - .42, w * 2.));
    // a gravel walk to the glasshouse
    vec2 house = vec2(-3.2, -1.85);
    float walk = abs(q.y - house.y - .45 * sin((q.x - house.x) * 1.3) - .10 * (q.x - house.x)) - .045;
    g = mix(g, vec3(.33, .28, .18), (1. - darAa(walk, w)) * darAa(sd - wide - .02, w));
    // the garden and its glasshouse
    vec2 hp = q - house; hp = mat2(.866, .5, -.5, .866) * hp;
    float lawn = darBox(hp, vec2(.78, .56));
    g = mix(g, vec3(.33, .28, .18), 1. - darAa(lawn, w));
    g = mix(g, vec3(.115, .185, .070), 1. - darAa(lawn + .07, w));
    g = mix(g, vec3(.33, .28, .18), (1. - darAa(min(abs(hp.x), abs(hp.y - .34)) - .022, w)) * (1. - darAa(lawn + .07, w)));
    vec2 beds = abs(abs(hp) - vec2(.54, .36));
    g = mix(g, vec3(.26, .055, .040), 1. - darAa(max(beds.x - .10, beds.y - .08), w));
    vec2 sh = hp + sun * .13;
    g *= 1. - .42 * (1. - darAa(min(darBox(sh, vec2(.40, .17)), darBox(sh, vec2(.14, .31))), w * 2.));
    float nave = darBox(hp, vec2(.40, .17)), cross_ = darBox(hp, vec2(.14, .31)), house_ = min(nave, cross_);
    bool arm = cross_ < 0.;
    float side = arm ? hp.x : hp.y, along = arm ? hp.y : hp.x;
    vec3 glass_ = mix(vec3(.13, .24, .25), vec3(.42, .55, .52), step(side * (arm ? sign(sun.x) : sign(sun.y)), 0.) < .5 ? 1. : 0.);
    float bars = 1. - smoothstep(.006, .006 + w * .8, abs(fract(along * 11. + .5) - .5) / 11.);
    vec3 roof = mix(glass_, vec3(.55, .54, .45), max(bars * .7, 1. - darAa(abs(side) - .018, w)));
    roof = mix(roof, mix(vec3(.95, .50, .14), vec3(1.2, .72, .24), bars) * .15, night * (1. - bars * .6));
    g = mix(g, roof, 1. - darAa(house_, w));
    g = mix(g, vec3(.60, .57, .46), (1. - darAa(abs(house_) - .012, w)) * (1. - night * .8));
    float dome = length(hp) - .12;
    vec3 dc = mix(vec3(.16, .28, .29), vec3(.56, .68, .62), darAa(.085 - length(hp - sun * .05), w));
    g = mix(g, mix(dc, vec3(.17, .095, .03), night), 1. - darAa(dome, w));
    g = mix(g, vec3(.55, .42, .16), 1. - darAa(length(hp) - .028, w));
    // old oaks: one rounded crown each, lit top left, darker core low right, its shadow on what lies behind it
    vec2 tl = vec2(-.93, -.36); // the screen's top left, on the ground, from the usual side of the camera
    float cell = .50; vec2 gid = floor(q / cell - .5);
    float crown = 0., lob = ns(q * 15.) - .5, close_ = mix(.45, 1., smoothstep(.25, .65, down));
    float tone = smoothstep(.38, .66, ns(q * .42 + 5.));
    // a wood's floor, and the shadow its edge throws on the meadow
    float osp = abs(dot(q, vec2(.80, -.60)) - .55 + .75 * sin(dot(q, vec2(.60, .80)) * .85));
    float out_ = darAa(osp - .34, w) * darAa(darBox(mat2(.866, .5, -.5, .866) * (q - house), vec2(1.0, .76)), w);
    float wf = darAa(ns(q * .95 + 12.) - .56 + lob * .05, w * .9) * out_, wfs = darAa(ns((q + tl * .20) * .95 + 12.) - .56, w * .9) * out_;
    g *= 1. - .48 * wfs * (1. - wf);
    g = mix(g, vec3(.030, .062, .040), wf);
    vec3 dk = mix(vec3(.024, .052, .040), vec3(.033, .054, .030), tone), md = mix(vec3(.050, .098, .048), vec3(.072, .098, .040), tone), hi = mix(vec3(.100, .162, .058), vec3(.140, .160, .052), tone);
    md = mix(dk, md, .5 + .5 * close_); hi = mix(md, hi, close_);
    for (int k = 0; k < 4; k++) {
      vec2 id = gid + vec2(float(k & 1), float(k >> 1));
      float h = h2(id + 3.), j = h2(id + 41.);
      vec2 o = (id + .5 + .45 * (vec2(h, j) - .5)) * cell;
      float wood = ns(o * .95 + 12.), lone = step(.90, fract(h * 13.7));
      float osd = abs(dot(o, vec2(.80, -.60)) - .55 + .75 * sin(dot(o, vec2(.60, .80)) * .85));
      if ((wood < .55 && lone < .5) || osd < .34 || darBox(mat2(.866, .5, -.5, .866) * (o - house), vec2(1.0, .76)) < 0.) continue;
      float r = cell * (.40 + .14 * fract(h * 7.3));
      vec2 p = q - o; float e = lob * .075;
      float in_ = 1. - darAa(length(p) - r - e, w);
      float sh_ = 1. - darAa(length((p + tl * r * .75) * vec2(1., 1.08)) - r - e, w);
      g *= 1. - .50 * sh_ * (1. - in_);
      if (in_ > 0.) {
        vec3 lc = mix(dk, md, 1. - darAa(length(p - tl * r * .30) - r * .84 - e * .7, w));
        lc = mix(lc, hi, 1. - darAa(length(p - tl * r * .46) - r * .48 - e * 1.4, w));
        g = mix(g, lc, in_); crown = max(crown, in_);
      }
    }
    // rock standing out of the turf: small faceted crags, a lit face and a cool one, their shadow on the grass
    vec2 rq = q * 2.1;
    float rk = darTri(rq + 63.) * .8 + darTri(rq * 2.6) * .2, rk2 = darTri(rq - sun * .16 + 63.) * .8 + darTri((rq - sun * .16) * 2.6) * .2;
    float clear_ = darAa(sd - wide - .1, w) * darAa(lawn - .1, w) * darAa(ns(q * .55 + 71.) - .42, w);
    float rock = darAa(rk - .72, w * 2.) * clear_ * (1. - crown);
    g *= 1. - .30 * darAa(rk2 - .72, w * 2.) * clear_ * (1. - rock) * (1. - crown);
    vec3 stone_ = mix(vec3(.085, .090, .095), vec3(.215, .200, .160), darAa(rk2 - rk - .004, w));
    stone_ = mix(stone_, vec3(.150, .150, .135), darAa(rk - .82, w * 2.));
    g = mix(g, stone_, rock);
    // night: the same picture under the moon, and gas lamps on the walk
    float lum = dot(g, vec3(.3, .6, .1));
    vec3 moonlit = vec3(.55, .80, 1.45) * lum * .17 + vec3(.001, .003, .007);
    moonlit = mix(moonlit, vec3(.060, .095, .170), (1. - darAa(sd - wide * .7, w)) * (1. - rock));
    float inHouse = 1. - darAa(min(house_, dome), w);
    g = mix(g, moonlit, night * (1. - inHouse));
    float lx = floor((q.x - house.x) / .55 + .5) * .55 + house.x;
    vec2 lp = vec2(lx, house.y + .45 * sin((lx - house.x) * 1.3) + .10 * (lx - house.x) + .07);
    float ld = length(q - lp), on = step(abs(lx - house.x), 2.2) * step(.6, abs(lx - house.x));
    g += night * on * (vec3(1.0, .55, .16) * .55 * (1. - smoothstep(.016, .016 + w * 1.2, ld)) + vec3(.16, .085, .022) * exp(-ld * ld * 55.));
    g += night * vec3(.07, .038, .01) * exp(-dot(hp, hp) * 4.) * (1. - inHouse);
    // mist lying in the low ground, then the distance
    float mist = smoothstep(.60, .80, ns(vec2(dot(q, vec2(.45, -.30)), dot(q, vec2(.5, .9))) + vec2(uSkyT * .006, 5.)));
    g = mix(g, haze * 1.15, mist * .22);
    g = mix(g, haze, smoothstep(.36, .04, down) * .90);
    c = mix(c, g, smoothstep(.0, -.012, n.y));
  }
  // ---- three ranges of hills, the farther the paler
  if (n.y < .2 && n.y > -.14) {
    float aa = px * 1.3 + .0008;
    float h1 = .058 + .085 * ns(d * 2.3 + 3.) + .018 * ns(d * 7. + 1.);
    float h2_ = .012 + .085 * ns(d * 3.1 + 21.) + .012 * ns(d * 11.);
    float h3_ = -.030 + .050 * ns(d * 4.3 + 47.) + .011 * abs(ns(d * 38.) - .5) + .006 * abs(ns(d * 90.) - .5);
    vec3 far_ = mix(vec3(.20, .29, .40), vec3(.018, .027, .055), night);
    vec3 midc = mix(vec3(.135, .215, .230), vec3(.010, .018, .038), night);
    vec3 near_ = mix(vec3(.060, .115, .085), vec3(.005, .010, .022), night);
    float foot = smoothstep(-.105, -.045, n.y);
    far_ = mix(haze, far_, smoothstep(h1 - .08, h1, n.y));
    c = mix(c, far_, (1. - darAa(n.y - h1, aa)) * smoothstep(-.06, -.01, n.y));
    midc = mix(mix(haze, midc, .35), midc, smoothstep(h2_ - .06, h2_, n.y));
    c = mix(c, midc, (1. - darAa(n.y - h2_, aa)) * smoothstep(-.08, -.025, n.y));
    near_ = mix(mix(haze, near_, .45), near_, smoothstep(h3_ - .05, h3_, n.y));
    c = mix(c, near_, (1. - darAa(n.y - h3_, aa)) * foot);
  }
  return c; }
`;
