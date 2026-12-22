// How the hall of the 3D Anime view paints its stone (GLSL, spliced in material.js where diffuseColor is set, floor and walls)
export const STONE = `      #ifdef FLOOR
      bool flat_ = vLay > 5.5 && vLay < 6.5; // a smooth floor: washed and bordered, its own tiles painted over
      #else
      bool flat_ = false;
      #endif
      if (uDrawn > .5 && (vLay < .5 || vLay > 7.5 || flat_)) { // stone as a background painter lays it: broad washes, warm and cool, a few joints drawn and the rest left plain
        const vec3 K = vec3(.3, .6, .1);
        float jt = 1. - smoothstep(.42, .62, dot(texture(layC, vec3(vTx, vLay)).rgb, K) / dot(textureLod(layC, vec3(vTx, vLay), 6.).rgb, K));
        jt *= smoothstep(.46, .62, ns(vW.xz * .034 + vW.y * .047 + 11.));
        float a = ns(vW.xz * .021 + vW.y * .03), b = ns(vW.zx * .05 + vW.y * .06 + 5.), st = ns(vec2(vW.x + vW.z, vW.y * .16) * .16);
        vec3 base = vAlb.rgb * textureLod(layC, vec3(vTx, vLay), 6.).rgb; base = mix(vec3(dot(base, K)), base, .8);
        base *= mix(vec3(.93, .96, 1.08), vec3(1.10, 1.03, .93), smoothstep(.3, .7, a)) * (.94 + .07 * smoothstep(.40, .52, b) + .06 * smoothstep(.54, .66, st));
      #ifdef FLOOR
        { // large slabs in two calm tones, in courses; a darker border along the walls
          vec2 p = vW.xz; float edge = min(min(p.x, uHall.x - p.x), min(p.y, uHall.y - p.y)), in_ = step(22., edge);
          vec2 size = vec2(58., 42.), g = p / size; g.x += .5 * mod(floor(g.y), 2.) + .17 * floor(g.y);
          vec2 f = fract(g), d = min(f, 1. - f) * size, w = fwidth(p) + .25; float tone = hs(floor(g) + 3.);
          float joint = max(1. - smoothstep(.5, .5 + w.x, d.x), 1. - smoothstep(.5, .5 + w.y, d.y));
          float band = (1. - smoothstep(.7, .7 + w.x, abs(edge - 22.)));
          base *= mix(vec3(.76, .73, .76), flat_ ? vec3(1.) : mix(vec3(.9, .91, .97), vec3(1.07, 1.03, .96), step(.55, tone)), in_);
          jt = max(flat_ ? 0. : joint * in_ * (.45 + .4 * step(.4, ns(p * .06))), band * .8); }
      #else
        if (vW.y > 0. && vW.x > -16. && vW.z > -16. && vW.x < uHall.x + 16. && vW.z < uHall.y + 16.) // the hall's own walls: warm low down, cool high
          base *= mix(vec3(1.2, 1.02, .82), vec3(.9, .96, 1.1), smoothstep(8., 105., vW.y));
      #endif
        diffuseColor.rgb = base * mix(vec3(1.), vec3(.60, .58, .72), jt); }`;
