// The 3D view (Settings > View > 3D): the 39° hall's volumes as voxels (vox3d.js), drawn by WebGL2 with a free camera.
// The same layout and actors as the 39° view (its layout: view.js keeps mode '39' under view.three); what it builds:
//   the room    isohall.js buildHallInto (surfaces, windows, props) and the gate, one mesh a theme/size/day
//   furniture   a mesh a kind (desk, lectern, console, room computer), drawn at each placeOf spot; the mailbox and its
//               shelf from their flat frames on their 39° foot (mailboxVox), a click on them opens the panel (mailAt)
//   the Magos   on the throne (scene39.js magos): its one view (the theme's 39° art, else the flat one) with its arm,
//               seated where the 39° view seats it (vox3d.js seated): its thighs on the throne's seat, its shins
//               down before it, the seat measured on the throne's own voxels (seatOf)
//   the cast    each actor carved from its four 39° views (vox3d.js carve), a mesh a frame/rank/palette, turned to face
//   low walls   the rooms' walls a third of the wall high (RoomBuf), not the 39° view's ankle-high slabs; the custom
//               rooms' fences (scene39.js fenceItems) as low walls of that height too, their rail frame stretched up,
//               in their room's colour, a gap at each gate; the rooms plan's open cells unwalled, as in the plan
//               (their walks cross them anywhere), unless Settings > Hall plan, Low walls: then a doorway mid-side
//   cutaway     four walls: the 39° view's north and west ones and a south and an east one (isohall.js outerWalls, the
//               gate's doorway cut in the south one, the wall brought forward to the gate's back: edgeOf), all four
//               dressed with the north wall's windows and hangings (wallsOf; the Hall of Honours plaque the north
//               wall's alone); each hidden with what it carries while the camera is on its outer side, so the hall is
//               never seen through a wall
//   light       a sun and the sky by day; by night the moon and every flame (the art's 'bill' parts) as a point light
//   the air     Settings > Appearance > Liveliness (air3d.js): a cloud's light over the sky glass (LIGHT), sparks over
//               the braziers, the open plan's floor pulses, and by day the windows' beams blended over the hall (beams)
//   the floor  its art (no voxels: RoomBuf), the rooms' floors, names and rugs (scene.js) on one texture, lit as the voxels;
//               the Suzerains' daises on it too; their links cables of voxels (cableInto), a glowing bead running on them
//   backdrop   Settings > Backdrop: Plates clears to the theme's backdrop colour; Vista draws the world outside under
//               the hall (makeBackdrop3D, vista3d.js): the sky, a smog sea far under the floor, a field of towers
//               extruded from the layer art in fog, smog sheets, and the base the hall stands on
// Drag: turn; Shift+drag or the right button: pan; wheel: zoom; double click: the first view again; a click picks an actor (actorAt).
import { VoxBuf, vkey, carve, seated, seatOf, meshOf, halfOf, standOff, benchUnder, reliefOf, cableInto, FIG, DEPTH, TILT } from './vox3d.js';
import { buildHallInto, placeProps, gateOf, outerWalls, sealsOnDesk, ID, SLAB_Z, wallGroups, windowUnits, unitsAlong, UNIT_GAP, WALL_END } from './isohall.js';
import { placeOf, FRONT_GAP, mailboxFoot } from './scene39.js';
import { mailboxDrawn } from './mailbox.js';
import { build39 } from './faces.js';
import { WALL, zonesOf, wingZones } from './layout.js';
import { RES } from './sprites.js';
import { VS39 } from './iso.js';
import { T, rgb } from './theme.js';
import { SCRIBE39, ADEPT39, WATCH39, MAPS, PROP_AT, MAGOS, MAGOS_AT, MAGOS39, MAGOS39_AT, VISTA, VISTA39, SKY } from './sprites.js';
import { rankOf } from './ranks.js';
import { bodyOf39 } from './actors.js';
import * as S from './scene.js';
import { settings } from './settings.js';
import { vistaOn, windowInk } from './vista.js';
import { CLOUD_S, cloudy, cloudInk } from './backwall.js';
import { wallArt } from './wallart.js';
import { windowsOf, cloudTag, sparkSpots, pulseSpots, beamTris } from './air3d.js';
import { FIELD, texelOf, centreOf, seaOf, vistaEye, innerOf, inksAt, codesOf, slotsOf, boxesOf, baseOf, plinthOf, crownsOf, BASE, glowAt, SEA_GRID, seaGridOf, terrainOf, cityOf, fieldOf, landmarksOf, landBoxesOf, clearOf, skyOf, starAt, SKY_N } from './vista3d.js';

const MAXL = 96; // the lights a frame sends (lp, lc: 2 x 96 vec3, under WebGL2's 224 fragment uniform vectors): a desk has two (its flame, its slate)
const WALL_Z = () => 2 * WALL; // isohall.js roomPlan Z: the walls' height (art px)
const FOV = 0.7; // the camera's vertical field of view (rad)
const ADEPT_FIG = 1.1; // an adept's scale (vox3d.js FIG the scribes'): at FIG it stood a barrel over its console
// The Magos on the throne (art px): its torso SEAT_V behind the throne's front (scene39.js magos seats it there); its
// art's last LAP rows are its legs (the 39° view lifts the art 4 px over the floor: the row over them on a seat 12
// high); SEAT: a throne with no seat under him (seatOf null), as the base art's
const SEAT_V = 14, LAP = 8, SEAT = { seat: 12, front: SEAT_V };
// The light on a surface (its colour vc, normal vn, world point wp) for the voxels and the floor alike (hallLight: the
// uniforms' values): by day the sun and the sky, the sky's part tinted by the world (skyT); by night the ambient (amb,
// the world's night haze) and every light (lp, nl of them: a flame, a screen) in its own colour (lc), a figure's (fig
// 1) light never under its ambient and fill (a floor, not an addition: a lamp-lit scribe as before, an unlit one
// never black). kind: 0 plain, 1 glows, 2 a window pane, past 3 a pane of sky glass with its window (air3d.js cloudTag:
// 3 + 4 a0 + wall + 0.99 phase), a cloud's light crossing it as backwall.js drawClouds draws it: a band CLOUD_S s a
// crossing, cloud (t, its alpha at its middle (0: none), the window art's w and h px), in cloudC, over the sky glass's
// height winBox (z0, z1; U, V: the walls' turns, a along each wall from its left end seen from inside).
const LIGHT = `uniform vec3 sun; uniform vec3 skyT; uniform float night; uniform vec3 amb; uniform vec3 fill; uniform float fig;
uniform int nl; uniform vec3 lp[${MAXL}]; uniform vec3 lc[${MAXL}]; uniform vec4 cloud; uniform vec3 cloudC; uniform vec4 winBox;
vec3 lit0(vec3 vc, vec3 vn, vec3 wp, float kind);
vec3 lit(vec3 vc, vec3 vn, vec3 wp, float kind) {
  vec3 c = lit0(vc, vn, wp, kind);
  if (kind < 2.5 || cloud.y <= 0.0) return c;
  float e = kind - 3.0, id = floor(e), ph = (e - id) / 0.99, wall = mod(id, 4.0), a0 = (id - wall) / 4.0;
  float a = wall < 0.5 ? wp.x : wall < 1.5 ? winBox.w - wp.z : wall < 2.5 ? winBox.z - wp.x : wp.z;
  float w = cloud.z, h = cloud.w, X = a - a0, Y = (winBox.y - wp.y) / max(1.0, winBox.y - winBox.x) * h;
  float cx = (-0.8 + 2.6 * fract(cloud.x / ${CLOUD_S}.0 + ph)) * w, r = 0.7 * w; // backwall.js cloudAt
  vec2 g = vec2(2.0 * r, 0.35 * h); float s = dot(vec2(X - (cx - r), Y), g) / dot(g, g);
  return mix(c, cloudC, s > 0.0 && s < 1.0 ? cloud.y * (1.0 - abs(2.0 * s - 1.0)) : 0.0);
}
vec3 lit0(vec3 vc, vec3 vn, vec3 wp, float kind) {
  float d = max(dot(vn, sun), 0.0), sky = 0.5 + 0.5 * vn.y;
  vec3 day = vc * (skyT * (0.42 * sky + 0.30) + 0.55 * d);
  if (kind > 1.5) day = vc * 1.3; // a window pane, lit from outside
  if (night <= 0.0) return day;
  vec3 a = amb * (0.6 + 0.4 * sky), L = a;
  for (int i = 0; i < ${MAXL}; i++) {
    if (i >= nl) break;
    vec3 r = lp[i] - wp; float dist = length(r);
    L += lc[i] * (0.25 + 0.75 * max(dot(vn, r / dist), 0.0)) * 0.9 / (1.0 + dist * dist / 500.0);
  }
  if (fig > 0.5) L = max(L, a + fill); // a figure: never darker than its fill, no brighter where a lamp lights it
  vec3 dark = kind > 1.5 ? vc * 0.22 + vc * L : kind > 0.5 ? vc * 1.25 : vc * L;
  return mix(day, dark, night);
}`;
const VS_SRC = `#version 300 es
layout(location=0) in vec3 at; layout(location=1) in vec3 ext; layout(location=2) in float face; layout(location=3) in vec4 col;
uniform mat4 mvp; uniform vec3 off; uniform int rot; uniform vec3 scl;
out vec3 vc; out vec3 vn; out vec3 wp; flat out float kind; // flat: a pane's window, packed (LIGHT)
const vec3 N[6] = vec3[6](vec3(1,0,0), vec3(-1,0,0), vec3(0,1,0), vec3(0,-1,0), vec3(0,0,1), vec3(0,0,-1));
const vec3 C[24] = vec3[24](
  vec3(1,0,0), vec3(1,1,0), vec3(1,1,1), vec3(1,0,1),   vec3(0,0,1), vec3(0,1,1), vec3(0,1,0), vec3(0,0,0),
  vec3(0,1,1), vec3(1,1,1), vec3(1,1,0), vec3(0,1,0),   vec3(0,0,0), vec3(1,0,0), vec3(1,0,1), vec3(0,0,1),
  vec3(1,0,1), vec3(1,1,1), vec3(0,1,1), vec3(0,0,1),   vec3(0,0,0), vec3(0,1,0), vec3(1,1,0), vec3(1,0,0));
const int I[6] = int[6](0, 1, 2, 0, 2, 3);
vec3 turn(vec3 p) { // quarter turns about the up axis: +z (facing the viewer) to +x, -z, -x
  for (int k = 0; k < 4; k++) if (k < rot) p = vec3(p.z, p.y, -p.x);
  return p;
}
void main() {
  int f = int(face); vc = col.rgb; kind = col.a; vn = turn(N[f]);
  wp = turn((at + C[f * 4 + I[gl_VertexID]] * ext) * scl) + off; // scl: a figure carved 1:1, drawn FIG times and squeezed in depth
  gl_Position = mvp * vec4(wp, 1.0);
}`;
const FS_SRC = `#version 300 es
precision highp float; in vec3 vc; in vec3 vn; in vec3 wp; flat in float kind; out vec4 o;
${LIGHT}
void main() { o = vec4(lit(vc, vn, wp, kind), 1.0); }`;

// The floor: one opaque textured quad on the plane y = 0 (the floor's art, the rooms' floors and rugs painted over it),
// lit as the voxels' tops, flames included; no voxel lies on it, so nothing fights it for depth.
const FLOOR_VS = `#version 300 es
layout(location=0) in vec2 p; uniform mat4 mvp; uniform vec2 size; uniform float lift; out vec2 uv; out vec3 wp;
void main() { uv = p; wp = vec3(p.x * size.x, lift, p.y * size.y); gl_Position = mvp * vec4(wp, 1.0); }`;
const FLOOR_FS = `#version 300 es
precision highp float; in vec2 uv; in vec3 wp; out vec4 o; uniform sampler2D tex; uniform sampler2D ptex; uniform int plates;
${LIGHT}
void main() {
  if (plates == 1) { // the plaques' layer, a pixel over the floor, enamel: always readable
    vec4 p = texture(ptex, uv); if (p.a < 0.5) discard;
    o = vec4(p.rgb * mix(1.0, 0.85, night), 1.0); return;
  }
  vec4 c = texture(tex, uv); if (c.a < 0.5) discard; // outside the hall's floor
  o = vec4(lit(c.rgb, vec3(0.0, 1.0, 0.0), wp, 0.0), 1.0);
}`;
// The day's beams (air3d.js beamTris): unlit, blended over the hall, no depth written. A shaft (q.y 0) in beamC at its
// alpha, over what is behind it (source-over); its patch on the floor (1) added (lighter), fading from its middle.
const BEAM_VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec4 q; uniform mat4 mvp; out vec4 vq;
void main() { vq = q; gl_Position = mvp * vec4(p, 1.0); }`;
const BEAM_FS = `#version 300 es
precision highp float; in vec4 vq; uniform vec3 beamC; out vec4 o;
void main() {
  if (vq.y < 0.5) { o = vec4(beamC * vq.x, vq.x); return; }
  float f = clamp(1.0 - length(vq.zw), 0.0, 1.0), a = vq.x * f * f;
  o = vec4(beamC * a, 0.0);
}`;
// The vista (vista3d.js): two small unlit programs. VISTA: 0 the sky, a full-screen triangle, the view ray rebuilt from
// the camera's basis (any pitch): over level sky[1] up to sky[0], the haze on its lowest 0.10 of sine elevation, under
// level the haze; in the sky the stars and the bodies (vista3d.js skyOf: each on the plane tangent at its direction,
// SKY_DEG a px), both fading into the sky under smoothstep(0, 0.14) of sine elevation (some 8°), then the haze band
// over them; 1 the smog sea, a quad in vista space (y = 0), the haze darkened toward deep in the abyss under the
// hall; 3 a smog sheet, the same quad lifted, its alpha stepped from block noise, faded out round the hall. BOXES: the
// towers and the hall's base, one instanced box draw each, their facades from the layer art's codes (vista3d.js codesOf), in
// fog; the landmarks (kind 3, vista3d.js landBoxesOf) in the towers' draw, each face its view's code. Colours are the
// inks mixed by the continuous night (inksAt), never lit by the hall's flames.
const HASH = `float h3(ivec3 p) {
  uvec3 q = uvec3(p) * uvec3(1664525u, 1013904223u, 2654435761u); uint h = q.x ^ q.y ^ q.z;
  h ^= h >> 16; h *= 0x7feb352du; h ^= h >> 15; h *= 0x846ca68bu; h ^= h >> 16;
  return float(h) / 4294967295.0;
}`;
const VISTA_VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec2 t; uniform mat4 mvp; uniform int mode; uniform float ly; out vec3 vp;
void main() { vp = p + vec3(0.0, ly, 0.0); gl_Position = mode == 0 ? vec4(p.xy, 0.0, 1.0) : mvp * vec4(vp, 1.0); }`;
const VISTA_FS = `#version 300 es
precision highp float; precision highp int; in vec3 vp; out vec4 o;
uniform int mode; uniform vec3 sky0; uniform vec3 sky1; uniform vec3 haze; uniform vec3 deep;
uniform vec3 right; uniform vec3 up; uniform vec3 fwd; uniform vec2 span; uniform vec3 sea; uniform vec3 eyeV; uniform vec3 fog;
uniform int nb; uniform vec3 bD[${SKY_N}]; uniform vec4 bR[${SKY_N}]; uniform float tanD; uniform int nightOff; uniform float night;
uniform sampler2D skyTex; uniform float stars; uniform float starK; uniform vec3 starC; uniform int space;
uniform vec3 lit; uniform float glow; uniform float rh; uniform int grid; uniform vec3 gridC; uniform vec3 gridK;
${HASH}
void main() {
  if (mode == 0) {
    vec3 d = normalize(fwd + vp.x * span.x * right + vp.y * span.y * up);
    float e = d.y;
    vec3 c = mix(sky1, sky0, smoothstep(0.0, 0.6, e));
    if (e > 0.0) {
      float vis = smoothstep(0.0, 0.14, e);
      if (stars > 0.0 && h3(ivec3(floor(d * starK))) < stars) c = mix(c, starC, vis);
      for (int i = 0; i < ${SKY_N}; i++) {
        if (i >= nb) break;
        vec3 D = bD[i]; float k = dot(d, D);
        if (k <= 0.0) continue;
        vec3 t1 = cross(D, vec3(0.0, 1.0, 0.0)); t1 = length(t1) < 1e-4 ? vec3(1.0, 0.0, 0.0) : normalize(t1);
        vec3 t2 = cross(t1, D), p = d / k - D;
        vec2 a = vec2(dot(p, t1), -dot(p, t2)) / tanD + 0.5 * bR[i].zw;
        if (a.x < 0.0 || a.y < 0.0 || a.x >= bR[i].z || a.y >= bR[i].w) continue;
        ivec2 q = ivec2(bR[i].xy + floor(a));
        vec4 cd = texelFetch(skyTex, q, 0), cn = texelFetch(skyTex, q + ivec2(0, nightOff), 0);
        vec4 b = mix(cd, cn, night); // a body of one hour has its other half clear: weighed by its alpha, it fades through dusk (no black disc)
        if (b.a > 0.01) c = mix(c, (cd.rgb * cd.a * (1.0 - night) + cn.rgb * cn.a * night) / b.a, vis * b.a);
      }
    }
    if (space == 1) { // vista3d "none": the void, space all round: the sky's bottom colour below level, stars on the whole sphere, no haze
      if (e < 0.0) { c = sky1; if (stars > 0.0 && h3(ivec3(floor(d * starK))) < stars) c = starC; }
      o = vec4(c, 1.0); return;
    }
    o = vec4(e >= 0.0 ? mix(c, haze, 1.0 - smoothstep(0.0, 0.10, e)) : haze, 1.0); return;
  }
  float r = length(vp.xz); if (r > sea.z) discard;
  if (mode == 1) {
    vec3 c = mix(haze, deep, 0.65 * (1.0 - smoothstep(sea.x, sea.y, r)));
    if (grid == 1 && r > gridK.z) { // the ground grid (seaGrid): lines along x and z every gridK.x, gridK.y wide, in fog as the boxes
      vec2 g = mod(vp.xz, gridK.x);
      if (min(g.x, g.y) < gridK.y) c = mix(c, gridC, 0.6 * exp(-length(vp - eyeV) / fog.z));
    }
    o = vec4(c, 1.0); return;
  }
  float q = 48.0, nz = 0.6 * h3(ivec3(floor(vp.x / (4.0 * q)), floor(vp.z / (2.0 * q)), int(vp.y))) + 0.4 * h3(ivec3(floor(vp.x / q), floor(vp.z / (0.5 * q)), 5));
  float a = (nz > 0.62 ? 0.30 : nz > 0.45 ? 0.20 : 0.12) * smoothstep(fog.x, fog.y, r);
  vec3 c = mix(mix(haze, sky1, 0.35), haze, 1.0 - exp(-length(vp - eyeV) / (2.0 * fog.z)));
  float g = glow * exp(-r * r / (rh * rh)); // the hall's glow, soft round its centre: no edge
  o = vec4(mix(c, lit, g), max(a, 0.5 * g));
}`;
const BOX_VS = `#version 300 es
layout(location=0) in vec3 at; layout(location=1) in vec3 ext; layout(location=2) in vec4 rect; layout(location=3) in vec2 ks;
uniform mat4 mvp; uniform vec3 org; uniform float scl;
out vec3 wp; out vec3 vp; flat out vec3 nrm; flat out vec3 b0; flat out vec3 bs; flat out vec4 fr; flat out vec2 fk;
const vec3 N[6] = vec3[6](vec3(1,0,0), vec3(-1,0,0), vec3(0,1,0), vec3(0,-1,0), vec3(0,0,1), vec3(0,0,-1));
const vec3 C[24] = vec3[24](
  vec3(1,0,0), vec3(1,1,0), vec3(1,1,1), vec3(1,0,1),   vec3(0,0,1), vec3(0,1,1), vec3(0,1,0), vec3(0,0,0),
  vec3(0,1,1), vec3(1,1,1), vec3(1,1,0), vec3(0,1,0),   vec3(0,0,0), vec3(1,0,0), vec3(1,0,1), vec3(0,0,1),
  vec3(1,0,1), vec3(1,1,1), vec3(0,1,1), vec3(0,0,1),   vec3(0,0,0), vec3(0,1,0), vec3(1,1,0), vec3(1,0,0));
const int I[6] = int[6](0, 1, 2, 0, 2, 3);
void main() {
  int f = gl_VertexID / 6; nrm = N[f]; b0 = at; bs = ext; fr = rect; fk = ks;
  wp = at + C[f * 4 + I[gl_VertexID % 6]] * ext;
  vp = (wp - org) * scl; // vista space: the towers as they are (scl 1), the base scaled by 1/m (the real camera's picture)
  gl_Position = mvp * vec4(vp, 1.0);
}`;
const BOX_FS = `#version 300 es
precision highp float; precision highp int;
in vec3 wp; in vec3 vp; flat in vec3 nrm; flat in vec3 b0; flat in vec3 bs; flat in vec4 fr; flat in vec2 fk; out vec4 o;
uniform sampler2D codes; uniform vec3 s1; uniform vec3 s2; uniform vec3 s3; uniform vec3 s4; uniform vec3 s5; uniform vec3 s6; uniform vec3 s7; uniform vec3 lit; uniform vec3 haze;
uniform int base; uniform float glow; uniform float rh;
uniform float share; uniform vec2 fogY; uniform float fogD; uniform vec3 eyeV; uniform float texel; uniform vec3 nearFog; uniform vec3 org;
${HASH}
void main() {
  int kind = int(fk.x + 0.5), seed = int(fk.y + 0.5);
  bool xf = abs(nrm.x) > 0.5, roof = nrm.y > 0.5;
  vec3 c = roof ? s4 : nrm.y < -0.5 ? s1 : xf ? s3 : s2; // the base's faces as the towers', so its dark windows read on them
  float along = xf ? wp.z - b0.z : wp.x - b0.x, down = b0.y + bs.y - wp.y, lift = 1.0;
  if (kind == 4) { // a relief column (D21): its art column's slots from its top row down, each row fr.z px, the last repeated to the sea; the roof its top row's
    int v = roof ? 0 : min(int(floor(down / fr.z)), int(fr.w + 0.5) - 1), sl = int(texelFetch(codes, ivec2(int(fr.x + 0.5), int(fr.y + 0.5) + v), 0).g * 255.0 + 0.5);
    c = sl == 2 ? s2 : sl == 3 ? s3 : sl == 4 ? s4 : sl == 5 ? s5 : sl == 6 ? s6 : sl == 7 ? s7 : s1; // 5 to 7: the theme's extra slots (s1 without them)
    if (sl == 11) { c = lit; lift = 0.5; }
    else if (sl == 10 && h3(ivec3(int(fr.x + 0.5), int(fr.y + 0.5) + v, seed)) < share) { c = lit; lift = 0.5; }
    else c = roof ? mix(c, s4, 0.4) : c * (xf ? 0.86 : 0.7); // the roofs toward the light slot, the faces by direction: the slopes read
  } else if (kind == 3) { // a landmark's face: its view's code (1 trim, 2 and 3 the face rule above, 4 a ledge, 5 a window lit by its 2x2 voxel cell, counted from the landmark's centre: rect yz)
    int code = int(fr.x + 0.5);
    if (code == 1) c = s1; else if (code == 4) c = s4; else if (code == 6) { c = lit; lift = 0.5; } else if (code == 7) c = s5; else if (code == 8) c = s6; else if (code == 9) c = s7;
    else if (code == 5) { ivec3 q = ivec3(floor((wp - vec3(fr.y, org.y, fr.z) - 0.25 * texel * nrm) / (2.0 * texel))); if (h3(q + ivec3(seed * 131, 0, 0)) < share) { c = lit; lift = 0.5; } else c = s1; }
  } else if (kind == 6) { // a part of the base (vista3d.js baseOf): its code
    int code = int(fr.x + 0.5);
    if (code == 1) c = s1; else if (code == 4) c = s4;
    else if (code == 5) { if (h3(ivec3(seed, 5, 11)) < share) { c = lit; lift = 0.5; } else c = s1; } // a lancet
    else if (code == 6) { c = lit; lift = 0.5; }
    else if (code == 7) c = mix(c, lit, 0.4); // a lit rim
    else if (code == 8) { c = fr.yzw; lift = 0.5; } // a nav light
    else if (code == 9) c = mix(s2, lit, 0.15); // a solar panel
  } else if (!roof && kind == 0) { // a tower's tier: its columns as wide as its box over its texels (widened or narrowed per tower), its rows texel tall
    int u = clamp(int(floor(along / (bs.x / fr.z))), 0, int(fr.z + 0.5) - 1), v = int(floor(down / texel)), th = int(fr.w + 0.5);
    int code = int(texelFetch(codes, ivec2(int(fr.x + 0.5) + u, int(fr.y + 0.5) + v % th), 0).r * 255.0 + 0.5); // a stretched tier's rows repeat; its windows are lit by the unwrapped row
    if (code == 1) c = s1;
    if (code == 4) { c = lit; lift = 0.5; } // always lit ('f'): a fire, a pour, a sign, in the windows' half fog
    if (code == 7) c = s5; else if (code == 8) c = s6; else if (code == 9) c = s7; // the theme's extra slots 5 to 7, in their own colours
    if (code == 2) { if (h3(ivec3(u, v, seed + 7919)) < share) { c = lit; lift = 0.5; } else c = s1; }
  }
  // the hall's glow on its base (Fable P3): toward the lit ink, strongest at the floor and fading down over 0.3 Rh,
  // softer on the faces turned down; glow is stronger at night (hall3d.js); never a spot: no edge, no direction
  if (base == 1 && lift == 1.0) c = mix(c, lit, glow * exp(min(wp.y, 0.0) / (0.3 * rh)) * (nrm.y < -0.5 ? 0.5 : 1.0));
  // the smog by height (edges in order: GLSL is undefined otherwise) and the fog by distance; a lit texel (lift 0.5) takes
  // half the distance fog only: under the smog it drowns with its building (a lit face left at half fog floated alone,
  // the forge's plate)
  float fh = 1.0 - smoothstep(fogY.y, fogY.x, wp.y), fd = 1.0 - exp(-length(vp - eyeV) / fogD);
  float f = max(fh, fd * lift);
  if (base == 0) f *= mix(nearFog.x, 1.0, smoothstep(nearFog.y, nearFog.z, length(wp.xz - org.xz))); // the inner ring clearer: facades, tiers and windows read
  o = vec4(mix(c, haze, f), 1.0);
}`;
const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
const persp = (f, a, n, z) => { const t = 1 / Math.tan(f / 2); return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, 2 * z * n / (n - z), 0]); };
function look(e, c) {
  const sub = (a, b) => a.map((x, i) => x - b[i]), nor = a => { const l = Math.hypot(...a); return a.map(x => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const f = nor(sub(c, e)), s = nor(cross(f, [0, 1, 0])), u = cross(s, f);
  return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, e), -dot(u, e), dot(f, e), 1]);
}
// What lies behind the hall, drawn first each frame (Settings > Backdrop): Plates, or a theme with no vista (or its art not
// in yet), clears to the theme's backdrop as it always did and makes nothing. Vista (vista3d.js), from the attenuated
// eye: the sky and the sea (no depth), then with depth test and writes on the towers (unless the theme's vista3d is
// "none") and the hall's base (scaled by 1/m about the vista's centre: the real camera's picture, in the same depth),
// the two smog sheets blended over them, and the depth cleared: the hall, drawn after, is never cut by the vista. Its
// programs and buffers are made on its first frame and kept: the codes texture and the towers a layer art and hall size,
// the base a hall size, mode, theme, art and landmarks.
// state: { W, H, eye, target (world art px), HU, HV (the hall's floor, art px), night (0..1) }
export function makeBackdrop3D(gl) {
  let v; // the vista's GL objects: undefined not made yet, false a program failed
  const program = (vs, fs, names) => {
    const prog = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(`hall3d vista: ${gl.getShaderInfoLog(sh)}`);
      gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(`hall3d vista: ${gl.getProgramInfoLog(prog)}`);
    return { prog, u: Object.fromEntries(names.map(n => [n, gl.getUniformLocation(prog, n)])) };
  };
  const make = () => {
    const sky = program(VISTA_VS, VISTA_FS, ['mvp', 'mode', 'ly', 'sky0', 'sky1', 'haze', 'deep', 'right', 'up', 'fwd', 'span', 'sea', 'eyeV', 'fog',
      'nb', 'bD', 'bR', 'tanD', 'nightOff', 'night', 'skyTex', 'stars', 'starK', 'starC', 'space', 'lit', 'glow', 'rh', 'grid', 'gridC', 'gridK']);
    gl.useProgram(sky.prog); gl.uniform1i(sky.u.skyTex, 3); // unit 3: the sky's atlas
    const box = program(BOX_VS, BOX_FS, ['mvp', 'org', 'scl', 'codes', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 'lit', 'haze', 'base', 'glow', 'rh', 'share', 'fogY', 'fogD', 'eyeV', 'texel', 'nearFog']);
    gl.useProgram(box.prog); gl.uniform1i(box.u.codes, 2); // unit 2: the floor keeps 0 and 1
    return { sky, box, tri: mesh(new Float32Array([-1, -1, 0, 0, 0, 3, -1, 0, 0, 0, -1, 3, 0, 0, 0])), sea: null, seaKey: '',
      codes: gl.createTexture(), art: [], marks: [], towers: null, towersKey: '', base: null, baseKey: '', baseArt: null, baseMarks: null, skyTex: null, skyKey: null, bodies: null };
  };
  // a mesh of (x, y, z, u, v) vertices -> its vertex array
  function mesh(data) {
    const vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    gl.bindVertexArray(null);
    return { vao, buf, n: data.length / 5 };
  }
  // boxes (vista3d.js boxesOf, baseOf: 12 floats each) -> an instanced vertex array
  function boxes(data) {
    const vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (const [loc, n, o] of [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 2, 40]]) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 48, o); gl.vertexAttribDivisor(loc, 1); }
    gl.bindVertexArray(null);
    return { vao, buf, n: data.length / 12 };
  }
  const drop = m => { if (m) { gl.deleteBuffer(m.buf); gl.deleteVertexArray(m.vao); } };
  // the layers' codes (vista3d.js codesOf) as a texture, read texel by texel (texelFetch: no filtering)
  function codes(c, sl = slotsOf()) {
    const data = new Uint8Array(4 * c.width * c.height);
    for (let i = 0; i < c.data.length; i++) { data[4 * i] = c.data[i]; data[4 * i + 1] = sl.data[i]; } // r the towers' codes, g the relief's slots
    gl.bindTexture(gl.TEXTURE_2D, v.codes);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, c.width, c.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
  }
  return function backdrop(st) {
    if (v === undefined && vistaOn()) try { v = make(); } catch (e) { console.warn('hall3d vista', e); v = false; } // a program failed: the plain clear for good
    if (!vistaOn() || !v) {
      const bg = rgb(T.ink?.backdrop ?? '#15171c'); gl.clearColor(bg[0] / 255, bg[1] / 255, bg[2] / 255, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      return;
    }
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const sea = seaOf(st.HU, st.HV), P = centreOf(st.HU, st.HV), Rh = Math.hypot(st.HU, st.HV) / 2, mode = cityOf(), city = mode === 'towers';
    if (v.seaKey !== `${sea.R}`) {
      drop(v.sea);
      const R = sea.R;
      v.sea = mesh(new Float32Array([-R, 0, -R, 0, 0, R, 0, -R, 0, 0, R, 0, R, 0, 0, -R, 0, -R, 0, 0, R, 0, R, 0, 0, -R, 0, R, 0, 0]));
      v.seaKey = `${sea.R}`;
    }
    // the towers (or the relief under "terrain"; nothing under "none") and the landmarks, one buffer: again when the layer
    // art, the landmarks, the mode or the hall's size changes
    const art = ['far', 'mid', 'near'].map(n => VISTA[n]), hk = `${st.HU}x${st.HV}`, marks = Object.values(VISTA39).map(m => m.S), fk = `${hk} ${mode}`;
    if (art.some((L, i) => L !== v.art[i]) || marks.length !== v.marks.length || marks.some((m, i) => m !== v.marks[i]) || v.towersKey !== fk) {
      const c = codesOf(), lands = landmarksOf(st.HU, st.HV);
      if (art.some((L, i) => L !== v.art[i])) codes(c);
      const towers = city ? boxesOf(st.HU, st.HV, clearOf(fieldOf(st.HU, st.HV), lands, st.HU, st.HV), undefined, c) : mode === 'terrain' ? terrainOf(st.HU, st.HV, lands, c) : new Float32Array(0), land = landBoxesOf(st.HU, st.HV, lands);
      const all = new Float32Array(towers.length + land.length); all.set(towers); all.set(land, towers.length);
      drop(v.towers); v.towers = boxes(all);
      v.art = art; v.marks = marks; v.towersKey = fk;
    }
    // the hall's base (vista3d.js baseOf, D23): again when the hall's size, the mode, the theme (its plinth and crown),
    // the layer art (its towers are the base's mass) or the landmarks (the station's docking arm) change
    const plinth = plinthOf(), crowns = crownsOf(), pk = `${hk} ${mode} ${plinth} ${crowns.join()} ${T.id}`;
    if (v.baseKey !== pk || v.baseArt !== v.art || v.baseMarks !== v.marks) {
      drop(v.base); v.base = boxes(baseOf(st.HU, st.HV, { plinth, crowns, lands: mode === 'none' ? landmarksOf(st.HU, st.HV) : [] }));
      v.baseKey = pk; v.baseArt = v.art; v.baseMarks = v.marks;
    }
    // the camera's basis, and the vista's own projection from the attenuated eye (vista space: P at the origin)
    const { eye, m } = vistaEye(st.eye, P, innerOf(st.HU, st.HV)), f = st.target.map((x, k) => x - st.eye[k]), fl = Math.hypot(...f), fwd = f.map(x => x / fl);
    const rl = Math.hypot(fwd[2], fwd[0]), right = [-fwd[2] / rl, 0, fwd[0] / rl], up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
    const e = eye.map((x, k) => x - P[k]), far = 2 * (FIELD.outer * Rh + Math.hypot(...e)) + FIELD.greatH[1] * Rh, a = st.W / st.H;
    const mvp = mul(persp(FOV, a, Math.max(0.5, far / 20000), far), look(e, e.map((x, k) => x + fwd[k])));
    const ink = inksAt(st.night), S = v.sky, u = S.u;
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    gl.useProgram(S.prog);
    gl.uniformMatrix4fv(u.mvp, false, mvp);
    for (const k of ['sky0', 'sky1', 'haze', 'deep']) gl.uniform3fv(u[k], ink[k]);
    gl.uniform3fv(u.right, right); gl.uniform3fv(u.up, up); gl.uniform3fv(u.fwd, fwd); gl.uniform3fv(u.eyeV, e);
    gl.uniform2f(u.span, Math.tan(FOV / 2) * a, Math.tan(FOV / 2)); gl.uniform3f(u.sea, sea.abyss[0], sea.abyss[1], sea.R);
    gl.uniform3f(u.fog, 0.9 * Rh, 2.4 * Rh, FIELD.fogD * Rh); gl.uniform1f(u.ly, 0);
    // the sky's bodies and stars (vista3d.js skyOf): the atlas again when the sky or the theme changes
    if (v.skyKey?.bodies !== SKY.bodies || v.skyKey.gen !== T.gen || v.skyKey.stars !== SKY.stars) {
      v.bodies = skyOf(); v.skyKey = { bodies: SKY.bodies, gen: T.gen, stars: SKY.stars };
      if (v.bodies.n) {
        v.skyTex ??= gl.createTexture(); // made only for a sky with bodies
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, v.skyTex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, v.bodies.atlas.width, v.bodies.atlas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, v.bodies.atlas.data);
        for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
        gl.activeTexture(gl.TEXTURE0);
      }
    }
    const sk = v.bodies;
    gl.uniform1i(u.nb, sk.n); gl.uniform1f(u.stars, sk.stars);
    if (sk.n) {
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, v.skyTex); gl.activeTexture(gl.TEXTURE0);
      gl.uniform3fv(u.bD, sk.dirs); gl.uniform4fv(u.bR, sk.rects); gl.uniform1f(u.tanD, sk.tanD); gl.uniform1i(u.nightOff, sk.nightOff); gl.uniform1f(u.night, st.night);
    }
    if (sk.stars) { gl.uniform1f(u.starK, sk.starK); gl.uniform3fv(u.starC, starAt(ink)); }
    gl.uniform1i(u.space, +(mode === 'none'));
    gl.uniform1i(u.mode, 0); gl.bindVertexArray(v.tri.vao); gl.drawArrays(gl.TRIANGLES, 0, v.tri.n);
    if (mode !== 'none') { // no sea in the void: space below. Its ground grid where the theme asks (seaGrid)
      const g = seaGridOf();
      gl.uniform1i(u.grid, +g); if (g) { gl.uniform3fv(u.gridC, new Float32Array(ink.s5)); gl.uniform3f(u.gridK, SEA_GRID.cell * Rh, texelOf(st.HU, st.HV), SEA_GRID.from * Rh); }
      gl.uniform1i(u.mode, 1); gl.bindVertexArray(v.sea.vao); gl.drawArrays(gl.TRIANGLES, 0, v.sea.n);
    }
    // the towers and the base, in depth
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    if (v.base.n || v.towers.n) {
      const B = v.box, b = B.u;
      gl.useProgram(B.prog);
      gl.uniformMatrix4fv(b.mvp, false, mvp); gl.uniform3fv(b.org, P); gl.uniform3fv(b.eyeV, e);
      for (const k of ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 'lit', 'haze']) gl.uniform3fv(b[k], ink[k]);
      gl.uniform1f(b.share, ink.share); gl.uniform2f(b.fogY, FIELD.fogY[0] * Rh, FIELD.fogY[1] * Rh); gl.uniform1f(b.fogD, FIELD.fogD * Rh); gl.uniform1f(b.texel, texelOf(st.HU, st.HV));
      gl.uniform3f(b.nearFog, FIELD.nearFog[0], FIELD.nearFog[1] * Rh, FIELD.nearFog[2] * Rh);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, v.codes);
      gl.enable(gl.CULL_FACE); // closed boxes: their back faces never show
      gl.uniform1f(b.rh, Rh); gl.uniform1i(b.base, 0);
      if (v.towers.n) { gl.uniform1f(b.scl, 1); gl.bindVertexArray(v.towers.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, v.towers.n); }
      if (v.base.n) { // its towers' facades at BASE.facade x the texel, the hall's glow on it, no smog in the void
        gl.uniform1f(b.scl, 1 / m); gl.uniform1i(b.base, 1); gl.uniform1f(b.texel, BASE.facade * texelOf(st.HU, st.HV)); gl.uniform1f(b.glow, glowAt(st.night).base);
        if (mode === 'none') gl.uniform2f(b.fogY, -1e6, -2e6);
        gl.bindVertexArray(v.base.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, v.base.n);
      }
      gl.activeTexture(gl.TEXTURE0); gl.disable(gl.CULL_FACE);
    }
    // the smog sheets, lower first, blended over what they cover, writing no depth
    gl.useProgram(S.prog); gl.uniform1i(u.mode, 3); gl.bindVertexArray(v.sea.vao);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); // the canvas stays opaque: the page never shows through
    gl.uniform3fv(u.lit, ink.lit); gl.uniform1f(u.rh, Rh);
    for (const y of FIELD.sheets) { // the hall's glow on the near sheet only (Fable P3)
      gl.uniform1f(u.ly, (y + FIELD.sea) * Rh); gl.uniform1f(u.glow, y === Math.max(...FIELD.sheets) ? glowAt(st.night).sheet : 0);
      gl.drawArrays(gl.TRIANGLES, 0, v.sea.n);
    }
    gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(null);
    gl.clear(gl.DEPTH_BUFFER_BIT); // the hall over all of it
  };
}

// The room's voxels, its rooms' low walls (the 39° view's cutaway slabs, SLAB_Z) raised to a third of the wall: in 3D
// nothing needs to see over them from one fixed angle. The sanctum's rails (lower) stay. The floor and its strips
// (channels, sills) are no voxels: kept in floors, painted on the floor's texture (paintFloors), a fraction of the room's
// voxels otherwise (a hall's floor alone is some 460k).
class RoomBuf extends VoxBuf {
  constructor() { super(); this.floors = []; }
  box(b) {
    if (b.id === ID.floor || b.id === ID.strip) { this.floors.push(b); return; }
    super.box(b.id === ID.slab && b.z1 === SLAB_Z ? { ...b, z1: Math.round(WALL_Z() / 3) } : b);
  }
  // the north wall's windows and hangings in relief (vox3d.js reliefOf), not painted on its plane
  decal(map, plane, at, from, ztop, id = 0) {
    if (plane !== 'v' || (id !== ID.window && id !== ID.decal)) return super.decal(map, plane, at, from, ztop, id);
    const R = reliefOf(map, id === ID.window ? 'window' : [MAPS.HANGING, MAPS.HANGING_B, MAPS.BANNER].includes(map) ? 'cloth' : 'board');
    map.forEach((row, r) => { for (let c = 0; c < row.length; c++) {
      if (row[c] === '.') continue;
      const [d0, d1, pane] = R(c, r);
      for (let v = d0; v <= d1; v++) this.put(from + c, at + v, ztop - r, row[c], id, 1, pane ? 'pane' : false);
    } });
  }
}
// The floors' top texels (RoomBuf floors, as VoxBuf.box lays a top: i along u, j a row of VS39 v's) -> RGBA bytes of
// U x V art px (u east, v south): a strip over a floor (the 39° view lays it a little over: the rooms plan's Sanctum
// carpet, the open plan's channels and sills), else the first surface laid on a texel keeping it (as VoxBuf.put keeps a
// cell's first top); transparent where no floor lies. Pure (the tests read it); paintFloors puts it on a canvas.
export function floorPixels(floors, U, V, hex) {
  const d = new Uint8ClampedArray(4 * U * V), rgbOf = new Map();
  for (const { u0, u1, v0, v1, top } of [...floors.filter(f => f.id === ID.strip), ...floors.filter(f => f.id !== ID.strip)]) {
    const W = u1 - u0, J = Math.ceil((v1 - v0) / VS39);
    for (let v = Math.max(0, v0); v < Math.min(V, v1); v++) for (let u = Math.max(0, u0); u < Math.min(U, u1); u++) {
      const i = 4 * (v * U + u); if (d[i + 3]) continue;
      const ch = top(u - u0, Math.floor((v - v0) / VS39), W, J); if (ch == null || ch === '.') continue;
      let c3 = rgbOf.get(ch);
      if (c3 === undefined) rgbOf.set(ch, c3 = hex[ch] ? rgb(hex[ch]) : null);
      if (!c3) continue;
      d[i] = c3[0]; d[i + 1] = c3[1]; d[i + 2] = c3[2]; d[i + 3] = 255;
    }
  }
  return d;
}
function paintFloors(floors, U, V, hex) {
  const c = document.createElement('canvas'); c.width = U; c.height = V;
  const g = c.getContext('2d'), img = g.createImageData(U, V);
  img.data.set(floorPixels(floors, U, V, hex));
  g.putImageData(img, 0, 0);
  return c;
}
// The room's static part as this view builds it: a RoomBuf (its floors apart) and the standing props' feet.
export function roomOf(hall) {
  const b = new RoomBuf();
  // the mirror hall's east wall, a cutaway slab in the 39° view, is floor here: the outer east wall stands behind it
  const { feet, placed, plan } = buildHallInto(b, hall, s => (hall.sanct && s.kind === 'slab' && s.name === 'east' ? { ...s, kind: 'floor', tex: 'floor', v0: 0, z0: 0, z1: 0 } : s), sealsOnDesk);
  return { b, feet, placed, plan };
}
// The floor's edge (round three, D25: "a real floor edge"), in the wall's art: a slab SLAB px deep under the floor, a
// ring 1 px outside the floor's quad (never under it: no z-fight), the wall's lowest rows on its faces; on the cutaway
// sides (south, east: drawn while that wall is hidden) a parapet PARAPET px high, the wall's top rows, on the wall's
// line, open over the gate's columns; a post POST px high at each cutaway corner (SW, SE, NE). The gate's voxels and
// columns come with it (roomMesh cuts them out of the south wall). -> { U, V, slab, south, east, gateBuf, gate: [g0, g1], gz,
// door: [d0, d1, dz] the doorway's columns and height (the only opening in the south wall), reveal: the wall between the
// gate's back and the wall's plane (wallsOf lays it in the south wall) }
// (the art's columns counted from u + v, offset to stay positive: the north-west ring starts at -1)
export const SLAB = 10, PARAPET = 6, POST = 10;
// The north wall's face where the Hall of Honours plaque hangs (art px of v): the front of its relief, a hair over it
// (overlay.js writes the week's marks there); the wall's own face when the hall has no plaque
export const wallFace = R => { const P = R.placed.find(p => p.name === 'HONOURS'); return (P ? P.foot.v1 + 1 : 0) + 0.05; }; // its foot's v1: its relief's last row (vox3d.js reliefOf 'board', 2 deep)
// An open cell's name plaque (w x h, logical px) on its floor: in the cell's bottom corner on the Sanctum's side (east:
// the cell lies west of it, so its bottom right), ROOM_NAME_IN in from both edges -> its top-left [x, y]
export const ROOM_NAME_IN = 3;
export const roomNameAt = ([zx, zy, zw, zh], east, w, h) => [east ? zx + zw - w - ROOM_NAME_IN : zx + ROOM_NAME_IN, zy + zh - h - ROOM_NAME_IN];
export function edgeOf(hall) {
  const O = outerWalls(hall), U = O.U, V = O.V, Z = WALL_Z(), G = gateOf(hall), gateBuf = new VoxBuf();
  if (G.sheet) build39(gateBuf, G.sheet, G.u0, G.v0, 1);
  let g0 = Infinity, g1 = -Infinity, gz = 0;
  for (const p of gateBuf.vox.values()) { g0 = Math.min(g0, p.u); g1 = Math.max(g1, p.u); gz = Math.max(gz, p.z); }
  const tex = O.south.front, top = O.south.top, slab = new VoxBuf(), south = new VoxBuf(), east = new VoxBuf();
  const ring = (u0, u1, v0, v1) => { const art = (i, r) => tex(i + u0 + v0 + 4096, Z - SLAB + r); slab.box({ u0, u1, v0, v1, z0: -SLAB, z1: 0, id: ID.wall, front: art, side: art }); };
  ring(-1, U + 1, V, V + 1); ring(-1, U + 1, -1, 0); ring(-1, 0, 0, V); ring(U, U + 1, 0, V);
  const low = (b, u0, u1, v0, v1, z1) => { if (u1 <= u0 || v1 <= v0) return; const art = (i, r) => tex(i + u0 + v0 + 4096, r); b.box({ u0, u1, v0, v1, z0: 0, z1, id: ID.wall, top, front: art, side: art }); };
  low(south, 0, g0, V, V + 1, PARAPET); low(south, g1 + 1, U + 1, V, V + 1, PARAPET); low(east, U, U + 1, 0, V, PARAPET);
  for (const [b, u, v] of [[south, -1, V], [south, U, V], [east, U, -1], [east, U, V]]) low(b, u, u + 2, v, v + 2, POST);
  // the gate against the south wall: the wall open only through its doorway (its leaves' columns, up to their top), the
  // wall brought forward from its plane to the gate's back over the gate's width (its reveal), the doorway's jambs and
  // lintel with it, so no gap shows between the gate and the wall; never in a cell the gate fills
  const L = G.leaves, door = L ? [G.u0 + L.rect[0], G.u0 + L.rect[0] + L.rect[2] - 1, G.sheet.fh - L.rect[1]] : [g0, g1, gz + 1];
  // the gate's back in each of its cells (u, z) over its foot; a cell it leaves open (its arch) from its shallowest back
  const reveal = new VoxBuf(), back = new Map();
  for (const p of gateBuf.vox.values()) if (p.z >= GATE_FOOT) back.set(`${p.u},${p.z}`, Math.max(back.get(`${p.u},${p.z}`) ?? -1, p.v));
  const least = back.size ? Math.min(...back.values()) : V - 1;
  for (let u = g0; u <= g1; u++) for (let z = u >= door[0] && u <= door[1] ? door[2] : 0; z <= gz; z++) {
    const v0 = (back.get(`${u},${z}`) ?? least) + 1, art = (i, r) => tex(i + u + v0 + 4096, Z - z - 1 + r);
    if (v0 < V) reveal.box({ u0: u, u1: u + 1, v0, v1: V, z0: z, z1: z + 1, id: ID.wall, top, front: art, side: art });
  }
  for (const k of [...reveal.vox.keys()]) if (gateBuf.vox.has(k)) reveal.vox.delete(k);
  return { U, V, slab, south, east, gateBuf, gate: [g0, g1], gz, door, reveal };
}
const GATE_FOOT = 8; // the gate's base and step (isohall.js GATE: 6 high) reach the wall; its back is measured above them
// The room's walls apart (the cutaway) and dressed (task W, plan docs/superpowers/plans/2026-12-19-hall3d-walls.md): the
// north wall's dressing as before (its windows, hangings, pipe run; the panes on their own, by the hour), and the same
// dressing on the west, south and east walls, turned to face into the hall (west and east a quarter turn, south a half
// turn: the art the right way round, the positions mirrored), each piece at its offset along the wall from the wall's
// left end as seen from inside (the north wall's rhythm), left out where it does not fit the wall or would hang over the
// gate. A piece is a window, a hung prop (placeProps 'wall') or a prop standing against the north wall with what rests
// on it, pieces whose columns overlap one group; the pipe run copied column by column. A group's standing part only on
// free floor (busyOf), else it hangs only. Everything a wall carries is in its own buffer (cut away with it); its
// lights turned with it. R (roomOf) is consumed: the gate is merged into its buffer.
// -> { U, V, rest, north, west, south, east, panes: { north, west, south, east }, feet (with the new standing props'),
//      added: [{ wall, foot }] the standing groups placed }
export const WALLS = ['north', 'west', 'south', 'east'];
const END = WALL_END, GATE_PAD = 4; // a wall's end margin (isohall.js, the 39° view's west wall's too); the gate's
const turnsOf = (U, V) => ({ west: (u, v) => [v, V - u], east: (u, v) => [U - v, u], south: (u, v) => [U - u, V - v] });
const rectOf = (f, t) => { const [a, b] = t(f.u0, f.v0), [c, d] = t(f.u1 - 1, f.v1 - 1); return { u0: Math.min(a, c), u1: Math.max(a, c) + 1, v0: Math.min(b, d), v1: Math.max(b, d) + 1 }; };
const meets = (a, b) => a.u0 < b.u1 && b.u0 < a.u1 && a.v0 < b.v1 && b.v0 < a.v1;
// The floor a standing prop must stay off (art px rects): every foot and floor strip (the Sanctum carpet, the channels),
// the gate and the floor before it, the walk lanes; the rooms plan's room cells (its sides, y0 to the aisle), corridors
// and Sanctum column; the open plan's desk rows, east column and petition line; a west wing's rooms.
export function busyOf(hall, R, E) {
  const X = x => Math.round(2 * x), Y = y => Math.round(2 * (y - WALL)), rect = (x0, x1, y0, y1) => ({ u0: X(x0), u1: X(x1), v0: Y(y0), v1: Y(y1) });
  const out = [...R.feet, ...R.b.floors.filter(f => f.id === ID.strip)];
  out.push({ u0: E.gate[0] - 8, u1: E.gate[1] + 9, v0: gateOf(hall).v0 - 40, v1: E.V + 1 });
  for (const l of hall.lanes ?? []) out.push(rect(0, hall.w, l - 6, l + 6));
  if (hall.sanct) {
    for (const s of Object.values(hall.sides)) out.push(rect(s.x0, s.x1, hall.y0, hall.aisleY));
    for (const c of hall.corridors) out.push(rect(c - 6, c + 6, WALL, hall.h));
    out.push(rect(hall.sanct.x0, hall.sanct.x1, WALL, hall.h));
  } else {
    const wx = hall.wx ?? 0;
    out.push(rect(hall.x0 + wx, hall.x1 + wx, hall.y0, hall.aisleY), rect(hall.sw + wx, hall.w, WALL, hall.h));
    for (const q of hall.queue ?? []) out.push(rect(q.x - 8, q.x + 8, q.y - 8, q.y + 8));
    if (wx) out.push(rect(0, wx, WALL, hall.h));
  }
  return out;
}
export function wallsOf(hall, R = roomOf(hall), E = edgeOf(hall)) {
  const { b, feet, placed, plan } = R, O = outerWalls(hall), U = O.U, V = O.V, [g0, g1] = E.gate;
  for (const [key, p] of E.gateBuf.vox) b.vox.set(key, p);
  b.lights.push(...E.gateBuf.lights);
  // the south and east walls, the gate's opening (its width, its height) cut in the south one
  const south = new VoxBuf(), east = new VoxBuf();
  south.box(O.south); east.box(O.east);
  const [d0, d1, dz] = E.door;
  for (const [key, p] of south.vox) if (p.u >= d0 && p.u <= d1 && p.z < dz) south.vox.delete(key);
  for (const [key, p] of E.reveal.vox) south.vox.set(key, p);
  // the north and west walls as built: a wall's own voxels, its windows and decals; not the standing props (a shelf
  // against the wall keeps its back), but the boxes along it (the pipe, its brackets) and what hangs high on it
  const north = new VoxBuf(), west = new VoxBuf(), rest = new VoxBuf(), panes = Object.fromEntries(WALLS.map(w => [w, new VoxBuf()]));
  const hung = p => p.id === ID.wall || p.id === ID.window || p.id === ID.decal || p.id === ID.box || p.z >= 0.75 * WALL_Z();
  for (const [key, p] of b.vox) (p.kind === 'pane' ? panes.north : hung(p) && p.v <= 4 && p.u > 4 ? north : hung(p) && p.u <= 4 ? west : rest).vox.set(key, p);
  rest.lights = b.lights;
  // the north wall's pieces, grouped where their columns overlap
  // (the Hall of Honours plaque, only: the north wall's alone, behind the Magos, never copied onto the others)
  // (isohall.js wallGroups, the 39° view's west wall's too), each with its voxels and lights
  const groups = wallGroups(placed).map(g => ({ ...g, hung: [], stand: [], lights: [], standLights: [] })), pieces = [];
  for (const g of groups) for (const q of g.pieces) { q.g = g; pieces.push(q); }
  const byId = new Map();
  for (const q of pieces) if (q.p.ids[0] >= ID.prop) for (const i of q.p.ids) byId.set(i, q);
  const runs = plan.surfaces.filter(s => s.kind === 'box' && (s.tex === 'pipe h' || s.tex === 'fitting h') && s.v0 <= 1), run = [];
  const inRun = p => p.id === ID.box && runs.some(s => p.u >= s.u0 && p.u < s.u1 && p.v >= s.v0 && p.v < s.v1 && p.z >= s.z0 && p.z < s.z1);
  for (const p of b.vox.values()) {
    if (p.id === ID.wall) continue;
    if (inRun(p)) { run.push(p); continue; }
    const q = p.id >= ID.prop ? byId.get(p.id) : p.id === ID.window || p.id === ID.decal ? pieces.find(q => q.p.ids[0] === p.id && p.u >= q.u0 && p.u < q.u1) : null;
    if (q && !q.only) (q.stands ? q.g.stand : q.g.hung).push(p);
  }
  // a light goes with the piece it lies on (its foot; a hanging's relief 3 px off it), not with a prop on the floor before it
  const on = (q, l) => l[0] >= q.u0 && l[0] < q.u1 && l[2] >= q.p.foot.v0 - 1 && l[2] < q.p.foot.v1 + (q.stands ? 0 : 3);
  for (const l of b.lights) {
    const q = pieces.find(q => on(q, l));
    if (q && !q.only) (q.stands ? q.g.standLights : q.g.lights).push(l);
  }
  // onto the other walls
  const T4 = turnsOf(U, V), bufs = { west, south, east }, busy = busyOf(hall, R, E), added = [], allFeet = [...feet];
  const overGate = (wall, a0, a1) => wall === 'south' && U - a0 >= g0 - GATE_PAD && U - a1 + 1 <= g1 + GATE_PAD;
  // the windows by each wall's own rhythm (the north wall's would leave a wall's ends bare: its west end is shelves and
  // the plaque, and a wall longer or shorter than it ends elsewhere): a window with the hanging just after it (a unit),
  // one every pitch along the wall, spread over its whole length (isohall.js windowUnits, unitsAlong: the 39° view's
  // west wall the same); none over the gate
  const rhythm = windowUnits(groups), units = rhythm.units;
  const inUnit = new Set(units.flatMap(x => x.parts)), shifted = { west: [], south: [], east: [] };
  for (const wall of ['west', 'south', 'east']) {
    const t = T4[wall], buf = bufs[wall], L = wall === 'south' ? U : V;
    const lay = (p, d = 0) => {
      const [u, v] = t(p.u + d, p.v), k = vkey(u, v, p.z), q = { ...p, u, v };
      if (p.kind === 'pane') { panes[wall].vox.set(k, q); buf.vox.delete(k); } else buf.vox.set(k, q);
    };
    const light = (l, d = 0) => { const [u, v] = t(l[0] + d, l[2]); buf.lights.push([u, l[1], v, ...l.slice(3)]); };
    for (const p of run) if (p.u >= END && p.u < L - END && !overGate(wall, p.u, p.u + 1)) lay(p);
    const spans = [];
    for (const { x, at, d } of unitsAlong(rhythm, L, END, (a0, a1) => overGate(wall, a0, a1))) {
      for (const g of x.parts) { g.hung.forEach(p => lay(p, d)); g.lights.forEach(l => light(l, d)); }
      spans.push([at - UNIT_GAP, at + x.a1 - x.a0 + UNIT_GAP]); shifted[wall].push({ a0: at, a1: at + x.a1 - x.a0, d });
    }
    for (const g of groups) {
      if (inUnit.has(g) || g.a0 < END || g.a1 > L - END || overGate(wall, g.a0, g.a1) || spans.some(([a, b]) => g.a0 < b && a < g.a1)) continue; // a window's place is its own
      g.hung.forEach(p => lay(p)); g.lights.forEach(l => light(l));
      if (!g.stand.length) continue;
      // its foot: what it covers on the floor, turned (its voxels', a shelf's books and all)
      const S = g.pieces.filter(q => q.stands), foot = rectOf({ u0: Math.min(...g.stand.map(p => p.u)), u1: Math.max(...g.stand.map(p => p.u)) + 1, v0: Math.min(...g.stand.map(p => p.v)), v1: Math.max(...g.stand.map(p => p.v)) + 1 }, t);
      const wide = { u0: foot.u0 - 2, u1: foot.u1 + 2, v0: foot.v0 - 2, v1: foot.v1 + 2 };
      if (wide.u0 < 0 || wide.v0 < 0 || wide.u1 > U || wide.v1 > V || busy.some(x => meets(wide, x))) continue; // not free: hangings only
      g.stand.forEach(p => lay(p)); g.standLights.forEach(l => light(l));
      const f = { ...foot, z1: Math.max(...S.map(q => q.p.z1)), name: S[0].p.name };
      added.push({ wall, foot: f }); allFeet.push(f); busy.push(f);
    }
  }
  return { U, V, rest, north, west, south, east, panes, feet: allFeet, added, shifted };
}
const SUN = (s => s.map(x => x / Math.hypot(...s)))([0.45, 0.8, 0.35]); // the sun's direction (GL world, normalised)
// The lights a frame sends: at most MAXL, the full ones (flames, the room's lamps) first, then the dim ones (screens),
// so past the cap (about 36 scribes) a slate goes dark, never a candle. -> { n, lp, lc } (lc: Float32Arrays, n = 0: none)
export function sendLights(lights, tints, dims) {
  const ix = [...dims.keys()].sort((a, b) => dims[a] - dims[b] || a - b).slice(0, MAXL), n = ix.length;
  const pick = src => n && new Float32Array(ix.flatMap(i => src.slice(3 * i, 3 * i + 3)));
  return { n, lp: pick(lights), lc: pick(tints) };
}

// The hall's light (LIGHT's uniforms), from its world (round three, D25: "the world tints the hall"):
//   amb    the night's ambient: AMB luminance (was a moon of 0.06), its hue the moon's blue toward the world's night
//          haze by NIGHT_TINT; under Plates (no world drawn) the moon's
//   fill   a figure's own night light (neutral): what its ambient leaves short of FIG_LUM on its art (the world's scribe,
//          front frame: mean luminance 0..255), within FILL: a scribe with no lamp near is never black, and no
//          brighter in a pale world than Ordo Administratum's by its candles
//   skyT   the day sky's part tinted toward the day haze by DAY_TINT (less where its channels would part by more than
//          CAST), its luminance kept: a tint, not a cast
//   sun    turned toward the world's largest sky body by TURN degrees at most (the faces the first view sees keep 0.9
//          of their light), as high as today's; under Plates, or with no body, today's
export const AMB = 0.07, NIGHT_TINT = 0.5, FIG_LUM = 10.5, FILL = [0.04, 0.25], DAY_TINT = 0.25, CAST = 1.12, TURN = 25, SCREEN = 0.25;
const lumOf = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const hueOf = c => { const l = lumOf(c); return c.map(x => x / l); }; // luminance 1
const MOON = hueOf([0.05, 0.06, 0.10]);
let lightKey = '', lightBodies = null, light0 = null;
export function hallLight() {
  const world = vistaOn() && T.ink?.vistaDay && T.ink?.vistaNight, k = `${T.id}:${T.gen}:${!!world}`;
  if (k === lightKey && lightBodies === SKY.bodies) return light0;
  lightBodies = SKY.bodies;
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), haze = h => hueOf(rgb(h).map(x => x / 255));
  const amb = (world ? hueOf(mix(MOON, haze(T.ink.vistaNight.haze), NIGHT_TINT)) : MOON).map(x => x * AMB);
  let sl = 0, sn = 0;
  for (const row of SCRIBE39.S?.[0] ?? []) for (const c of row) if (c !== '.' && T.px[c]) { sl += lumOf(rgb(T.px[c])); sn++; }
  const f = Math.max(FILL[0], Math.min(FILL[1], FIG_LUM / (sn ? sl / sn : 40) - 0.8 * lumOf(amb))); // 0.8: a face's ambient (LIGHT: sky 0.5)
  let skyT = [1, 1, 1];
  if (world) for (let t = DAY_TINT; t > 0.01; t *= 0.8) { // a strong haze (Orbital's blue) tints less: CAST at most
    skyT = hueOf(mix([1, 1, 1], haze(T.ink.vistaDay.haze), t));
    if (Math.max(...skyT) / Math.min(...skyT) <= CAST) break;
  }
  let sun = SUN;
  const b = world && [...SKY.bodies].sort((p, q) => q.rows.length * q.rows[0].length - p.rows.length * p.rows[0].length)[0];
  if (b) {
    const a0 = Math.atan2(SUN[0], -SUN[2]), d = (((b.az * Math.PI / 180 - a0) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
    const a = a0 + Math.max(-TURN, Math.min(TURN, d * 180 / Math.PI)) * Math.PI / 180, h = Math.hypot(SUN[0], SUN[2]);
    sun = [Math.sin(a) * h, SUN[1], -Math.cos(a) * h];
  }
  lightKey = k;
  return light0 = { amb, fill: [f, f, f], skyT, sun };
}
// A face sheet's screens (faces.js sheetOf: a recess or a box detail named screen or monitor), each a dim light (SCREEN)
// 2 px before its glass's middle in its glass's colours: [u, z, v, map, k] as VoxBuf.lights (vox3d.js meshOf).
export function screensOf(s) {
  const out = [], is = n => /screen|monitor/.test(n ?? ''), crop = (m, x, y, w, h) => m.slice(y, y + h).map(r => r.slice(x, x + w));
  const recesses = (list, map, [x, y, , h], U, Z, front) => { for (const r of list ?? []) if (is(r.name)) {
    const [rx, ry, rw, rh] = r.rect;
    out.push([U + rx - x + rw / 2, Z + h - (ry - y) - rh / 2, front + 2, crop(map, rx - x, ry - y, rw, rh), SCREEN]);
  } };
  if (s.front) recesses(s.recess, s.front, s.rect, s.x0, 0, s.d);
  const walk = p => {
    if (p.kind === 'box') {
      const w = p.map[0].length, h = p.map.length;
      if (is(p.name)) out.push([p.u + w / 2, p.z + h / 2, p.v + p.d + 2, p.map, SCREEN]);
      else recesses(p.recess, p.map, p.rect, p.u, p.z, p.v + p.d);
    }
    for (const q of p.parts ?? []) walk(q);
  };
  for (const p of s.details ?? []) walk(p);
  return out;
}
const ROT = { S: 0, E: 1, N: 2, W: 3 }; // a figure facing +v (S), turned to face +u (E), -v (N), -u (W)
const colourOf = (pal, over) => p => { const hex = over?.[p.c] ?? pal[p.c]; if (!hex) return null; const c = rgb(hex); return [c[0] / 255, c[1] / 255, c[2] / 255]; };

// The Magos as voxels: one frame (the world's 39° art, else the flat one), its arm laid over it, seated (vox3d.js
// seated: the front in relief, a plain robe behind, the legs over the seat's front) on the throne as this hall and
// world build it (seatOf, on the throne's own voxels). -> { b, u, v: where its torso stands, seat: seatOf's } or null
export function magosVox(hall) {
  const own = MAGOS39.body, body = own ?? MAGOS.body, arm = own ? MAGOS39.arm : MAGOS.arm, A = own ? MAGOS39_AT : MAGOS_AT;
  if (!body) return null;
  // on the throne: the torso over the seat, SEAT_V behind its front, against its back
  const MX = S.MAG.x + (hall.ox ?? 0), MY = S.MAG.y + (hall.sd ?? 0), u = 2 * MX + (MAGOS.body[0].length >> 1), v = 2 * (MY + 24 - WALL) - SEAT_V;
  const rows = body.map(r => r.split(''));
  if (arm) arm.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const Y = y + Math.round(2 * A.arm.y), X = x + Math.round(2 * A.arm.x); if (r[x] !== '.' && rows[Y]?.[X] !== undefined) rows[Y][X] = r[x]; } });
  const f = rows.map(r => r.join('')), n = new Map();
  for (const ch of f.join('')) if (ch !== '.' && ch !== 'k') n.set(ch, (n.get(ch) ?? 0) + 1);
  const robe = [...n].sort((a, b) => b[1] - a[1])[0]?.[0]; // the most drawn colour: the robe
  const throne = placeProps(hall).find(p => p.name === 'THRONE' && p.sheet), tb = new VoxBuf(), w = f[0].length;
  if (throne) build39(tb, throne.sheet, throne.u0, throne.v0);
  const seat = seatOf(tb, u, v) ?? SEAT, span = seat.span?.map(x => x - u + (w >> 1)); // the room between the armrests, in the frame's columns
  return { b: seated(f, { seat: seat.seat, lap: LAP, front: seat.front, span, back: robe, tilt: TILT }), u, v, seat };
}

// The mailbox and its archive shelf (mailbox.js mailboxDrawn: nothing while the feature is off), from their flat
// frames, each on its 39° footprint (scene39.js mailboxFoot): the frame's silhouette pushed back the footprint's depth,
// a row's colours on all its depth; the pillar box round (each run of a row an ellipse, as wide as the run, the
// footprint deep), the bookcase square. Its red seal (yours waiting) a voxel proud of the pillar's front, where the flat
// view pins it (PROP_AT.MAILBOX.seal). -> { b, u0, v0, foot }: built at the origin, its front (+v) on the foot's front
export function mailboxVox(d) {
  const map = MAPS[d.frame], foot = mailboxFoot(d), D = foot.v1 - foot.v0, h = map.length, b = new VoxBuf(), round = d.kind === 'mailbox';
  map.forEach((row, r) => {
    const z = h - 1 - r;
    for (let c = 0; c < row.length; c++) {
      if (row[c] === '.') continue;
      let a = c, e = c;
      while (a > 0 && row[a - 1] !== '.') a--;
      while (e + 1 < row.length && row[e + 1] !== '.') e++;
      const half = (e - a + 1) / 2, x = (c + 0.5 - (a + half)) / half, dh = round ? (D / 2) * Math.sqrt(Math.max(0, 1 - x * x)) : D / 2;
      for (let v = Math.round(D / 2 - dh); v < Math.round(D / 2 + dh); v++) b.put(c, v, z, row[c], ID.prop, 1);
    }
  });
  if (d.seal && round) {
    const S = MAPS.COMMIT_SEAL, [sx, sy] = PROP_AT.MAILBOX.seal.map(q => Math.round(RES * q));
    S.forEach((row, r) => { for (let c = 0; c < row.length; c++) {
      if (row[c] === '.') continue;
      let v = D - 1; while (v > 0 && !b.vox.has(vkey(sx + c, v, h - 1 - sy - r))) v--; // the pillar's front at that pixel
      b.put(sx + c, v + 1, h - 1 - sy - r, row[c], ID.prop, 1);
    } });
  }
  return { b, u0: foot.u0, v0: foot.v0, foot: { ...foot, z1: h } };
}

// The first view (round three, task 5: the user's choice from the camera mock): yaw YAW0, pitch PITCH0, aimed at the
// middle of fitBox at the nearest distance (40..4000) at which its eight corners (floor to wall top) all project inside
// 0.92 of the view. fitBox: in the rooms plan, the rooms in use (layout.js zonesOf: a room with a desk in use, not
// empty), else (none in use, or the open hall) the whole hall. Art px: [u0, u1, v0, v1]. The view fits again only when
// the set of rooms in use changes (roomsInUse; a freed room stays in use for planLayout's own grace, DEPT_GRACE_MS),
// easing there over EASE_MS.
export const YAW0 = 0.55, PITCH0 = 0.60, ZOOM = [40, 4000], EASE_MS = 800;
const clip = (m, x, y, z) => { const v = [0, 1, 2, 3].map(i => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]); return [v[0] / v[3], v[1] / v[3], v[3]]; };
const eyeAt = (t, dist, yaw, pitch) => { const cp = Math.cos(pitch); return [t[0] + dist * cp * Math.sin(yaw), t[1] + dist * Math.sin(pitch), t[2] + dist * cp * Math.cos(yaw)]; };
const viewAt = (t, dist, yaw, pitch, a) => mul(persp(FOV, a, Math.max(0.5, dist / 60), dist * 4 + 4000), look(eyeAt(t, dist, yaw, pitch), t)); // near and far by the distance: a fixed near of 4 left the far floor some 0.02 art px of depth precision
const roomZones = view => (view.hall.sanct ? zonesOf(view.blocks ?? [], view.hall).filter(Z => Z.kind === 'room' && !Z.empty) : []);
// the ids of the rooms in use, sorted ([] in the open hall): what the first view's refit is keyed on, not their sizes
export const roomsInUse = view => roomZones(view).map(Z => Z.id).sort();
export function fitBox(view) {
  const hall = view.hall, all = [0, 2 * hall.w, 0, 2 * (hall.h - WALL)];
  const Zs = roomZones(view);
  if (!Zs.length) return all;
  return [2 * Math.min(...Zs.map(Z => Z.x)), 2 * Math.max(...Zs.map(Z => Z.x + Z.w)), 2 * (Math.min(...Zs.map(Z => Z.y)) - WALL), 2 * (Math.max(...Zs.map(Z => Z.y + Z.h)) - WALL)];
}
export function firstView(view, a, yaw = YAW0, pitch = PITCH0) {
  const [u0, u1, v0, v1] = fitBox(view), target = [(u0 + u1) / 2, 16, (v0 + v1) / 2];
  const box = [u0, u1].flatMap(x => [0, WALL_Z()].flatMap(y => [v0, v1].map(z => [x, y, z])));
  let [lo, hi] = ZOOM;
  for (let k = 0; k < 24; k++) {
    const d = (lo + hi) / 2, m = viewAt(target, d, yaw, pitch, a);
    if (box.every(([x, y, z]) => { const [cx, cy, w] = clip(m, x, y, z); return w > 0 && Math.abs(cx) <= 0.92 && Math.abs(cy) <= 0.92; })) hi = d; else lo = d;
  }
  return { target, dist: hi };
}

export function makeHall3D(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true }); // no preserveDrawingBuffer: nothing reads the canvas back, and keeping it costs a copy a frame
  if (!gl) return null;
  const prog = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS_SRC], [gl.FRAGMENT_SHADER, FS_SRC]]) {
    const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(`hall3d: ${gl.getShaderInfoLog(sh)}`);
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(`hall3d: ${gl.getProgramInfoLog(prog)}`); // app.js make3d: 2.5D then
  const fprog = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, FLOOR_VS], [gl.FRAGMENT_SHADER, FLOOR_FS]]) {
    const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(`hall3d floor: ${gl.getShaderInfoLog(sh)}`);
    gl.attachShader(fprog, sh);
  }
  gl.linkProgram(fprog);
  if (!gl.getProgramParameter(fprog, gl.LINK_STATUS)) throw new Error(`hall3d floor: ${gl.getProgramInfoLog(fprog)}`);
  const bprog = gl.createProgram(); // the beams (BEAM_VS), their triangles made each frame by day
  for (const [t, s] of [[gl.VERTEX_SHADER, BEAM_VS], [gl.FRAGMENT_SHADER, BEAM_FS]]) {
    const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(`hall3d beams: ${gl.getShaderInfoLog(sh)}`);
    gl.attachShader(bprog, sh);
  }
  gl.linkProgram(bprog);
  if (!gl.getProgramParameter(bprog, gl.LINK_STATUS)) throw new Error(`hall3d beams: ${gl.getProgramInfoLog(bprog)}`);
  const bu = { mvp: gl.getUniformLocation(bprog, 'mvp'), beamC: gl.getUniformLocation(bprog, 'beamC') };
  const bvao = gl.createVertexArray(), bbuf = gl.createBuffer();
  gl.bindVertexArray(bvao); gl.bindBuffer(gl.ARRAY_BUFFER, bbuf);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12); gl.bindVertexArray(null);
  const LU = ['sun', 'skyT', 'night', 'amb', 'fill', 'fig', 'nl', 'lp', 'lc', 'cloud', 'cloudC', 'winBox']; // LIGHT's uniforms, in both programs
  const fu = Object.fromEntries(['lift', 'plates', 'mvp', 'size', ...LU].map(n => [n, gl.getUniformLocation(fprog, n)]));
  const fvao = gl.createVertexArray(), fbuf = gl.createBuffer(), ftex = gl.createTexture(), ptex = gl.createTexture();
  gl.bindVertexArray(fvao); gl.bindBuffer(gl.ARRAY_BUFFER, fbuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); gl.bindVertexArray(null);
  for (const tx of [ftex, ptex]) {
  gl.bindTexture(gl.TEXTURE_2D, tx);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic'); // the floor at a grazing angle: sharp, not smeared
  if (aniso) for (const tx of [ftex, ptex]) { gl.bindTexture(gl.TEXTURE_2D, tx); gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); }
  gl.useProgram(fprog); gl.uniform1i(gl.getUniformLocation(fprog, 'tex'), 0); gl.uniform1i(gl.getUniformLocation(fprog, 'ptex'), 1);
  let floorKey = '', floorSize = [0, 0];
  document.fonts?.ready.then(() => { floorKey = ''; }); // the rooms' names' font: paint again once it is in
  // the rooms' floors (a closed room's tiles, an open cell's tint and name) and the rugs, as the 39° view lays them
  // and the Suzerains' daises (scene.js drawPlinths; their links are voxels, linksMesh)
  function floorDecal(view, actors, now, r) {
    const hall = view.hall, blocks = view.blocks ?? [], Zs = wingZones(hall, blocks).concat(zonesOf(blocks, hall));
    const P = view.plaques3d ?? [], desks = view.desks ?? [], at = d => `${d.x},${d.y},${+!!d.compact}`;
    const lords = new Set([...actors.values()].map(a => a.s?.parent).filter(Boolean));
    const daises = desks.filter(d => lords.has(d.id)).map(at).join(';');
    const k = `${roomKey}:${daises}:${JSON.stringify(P)}:${Zs.map(Z => `${Z.id},${Z.x},${Z.y},${Z.w},${Z.h},${Z.color},${+Z.open},${Z.name}`).join(';')}:${blocks.map(b => `${b.name},${b.x},${b.y},${b.w},${b.h}`).join(';')}`;
    if (k === floorKey) return;
    floorKey = k;
    const K = hall.w * (hall.h - WALL) * 16 <= 16e6 ? 4 : RES; // 4 px a logical px while it fits: the rooms' names stay sharp
    const W = hall.w * K, H = (hall.h - WALL) * K, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false; g.setTransform(K, 0, 0, K, 0, -WALL * K);
    g.drawImage(r.floor, 0, WALL, r.floor.width / 2, r.floor.height / 2); // the floor's own art (RoomBuf floors), 2 art px a logical px
    S.beginFrame(view, now);
    for (const Z of Zs) S.zoneFloor(g, Z);
    S.drawRugs(g, blocks); // the rooms plan's from its desks' backs (ZONE_RUG_TOP), its cell's name in the band over its first row
    S.drawPlinths(g, desks, actors);
    // the departments' plaques (overlay.js plaques3d), on their own layer (lit apart: readable by night), as the HTML
    // .plaque: a plate, a border, the name in its colour; flat, read as the other labels
    const pc = document.createElement('canvas'); pc.width = W; pc.height = H;
    const q = pc.getContext('2d'); q.setTransform(K, 0, 0, K, 0, -WALL * K);
    const plate = getComputedStyle(document.documentElement).getPropertyValue('--plaque').trim() || '#1a1410';
    for (const p of P) if (p.room) { // an open cell's name (overlay.js): a plaque half a size up, in its bottom inner corner
      const zw = p.at[2], text = p.text.toUpperCase(), ink = p.color ?? '#8a8f98';
      q.save(); q.textBaseline = 'top'; q.letterSpacing = '1px';
      let sz = 6; q.font = `${sz}px VT323`;
      while (sz > 4 && q.measureText(text).width + 8 > zw - 6) { sz -= 0.5; q.font = `${sz}px VT323`; }
      const w = q.measureText(text).width + 8, h = sz + 3;
      q.translate(...roomNameAt(p.at, p.east, w, h));
      if (p.dim) q.globalAlpha = 0.45;
      q.fillStyle = plate; q.fillRect(0, 0, w, h);
      q.strokeStyle = ink; q.lineWidth = 1; q.strokeRect(0.5, 0.5, w - 1, h - 1);
      q.fillStyle = ink; q.fillText(text, 4, 1.5);
      q.restore();
    }
    for (const p of P.filter(p => !p.room)) {
      const [bx, by, bh] = p.at, text = p.text.toUpperCase(), ink = p.color ?? '#c9a24a', sub = p.branch ? 4 : 0; // bh: its room, the block's width
      q.save();
      q.textBaseline = 'top'; q.letterSpacing = '1px';
      let sz = 6; q.font = `${sz}px VT323`;
      while (sz > 3 && q.measureText(text).width + 6 > bh) { sz -= 0.5; q.font = `${sz}px VT323`; }
      let w = q.measureText(text).width;
      if (sub) { q.font = `${sub}px VT323`; w = Math.max(w, q.measureText(p.branch).width); }
      w = Math.min(w + 6, bh);
      const h = sz + 3 + (sub ? sub + 1 : 0);
      q.translate(bx, by - h); // by: the block's bottom, the plaque inside it
      q.fillStyle = plate; q.fillRect(0, 0, w, h);
      q.strokeStyle = ink; q.lineWidth = 1; q.strokeRect(0.5, 0.5, w - 1, h - 1);
      q.fillStyle = ink; q.font = `${sz}px VT323`; q.fillText(text, 3, 1.5, w - 6);
      if (sub) { q.font = `${sub}px VT323`; q.fillText(p.branch, 3, sz + 1.5, w - 6); }
      q.restore();
    }
    gl.bindTexture(gl.TEXTURE_2D, ptex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pc);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, ftex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D); // far floor seen at a grazing angle: mipmaps, not moiré
    floorSize = [2 * hall.w, 2 * (hall.h - WALL)]; // art px: u = 2x, v = 2(y - WALL)
  }

  const backdrop = makeBackdrop3D(gl);
  const U = n => gl.getUniformLocation(prog, n), u = Object.fromEntries(['mvp', 'off', 'rot', 'scl', ...LU].map(n => [n, U(n)]));

  // a mesh on the GPU: its own buffer and vertex array (11 floats an instance, vox3d.js meshOf)
  function upload(m) {
    const vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.STATIC_DRAW);
    for (const [loc, n, o] of [[0, 3, 0], [1, 3, 12], [2, 1, 24], [3, 4, 28]]) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 44, o); gl.vertexAttribDivisor(loc, 1); }
    gl.bindVertexArray(null);
    return { vao, buf, n: m.n, lights: m.lights, tints: m.tints, dims: m.dims };
  }
  const drop = m => { if (m) { gl.deleteBuffer(m.buf); gl.deleteVertexArray(m.vao); } };

  // ---- the meshes, cached: the room by theme/size/day, furniture by theme/kind, figures by theme/frame/palette ----
  let room = null, roomKey = '', furn = new Map(), figs = new Map(), theme = '';
  // the room, built once a theme and hall; only its window panes are meshed again at dawn and dusk (panesOf)
  function roomMesh(hall, day) {
    const k = `${T.id}:${hall.key ?? `${hall.w}x${hall.h}`}`;
    if (k === roomKey) return panesOf(room, day);
    drop(room);
    for (const m of room ? [...WALLS.map(w => room[w]), ...WALLS.map(w => room.panes[w]), room.slab, room.southLow, room.eastLow] : []) drop(m);
    const R = roomOf(hall), E = edgeOf(hall), W = wallsOf(hall, R, E), plain = colourOf(T.px), up = b => upload(meshOf([{ b }], plain));
    const { win } = wallArt(), windows = cloudTag(windowsOf(W.panes, W.U, W.V), win[0].length); // before the panes are meshed (panesOf)
    // the walls apart (the cutaway), each with what it carries; the panes on their own (by the hour, panesOf)
    room = { ...up(W.rest), ...Object.fromEntries(WALLS.map(w => [w, up(W[w])])), U: W.U, V: W.V,
      slab: up(E.slab), southLow: up(E.south), eastLow: up(E.east),
      paneBufs: W.panes, panes: {}, day: null, feet: W.feet, face: wallFace(R), floor: paintFloors(R.b.floors, 2 * hall.w, 2 * (hall.h - WALL), T.px),
      windows, fires: R.b.fires, win: [win[0].length, win.length] }; // the room's air (air3d.js)
    roomKey = k;
    return panesOf(room, day);
  }
  // the windows' glass in the hour's colours (vista.js windowInk: the theme's windowDay or windowNight, under the vista
  // its windowVistaDay or windowVistaNight over them), on every wall
  function panesOf(r, day) {
    const k = `${day} ${vistaOn()}`;
    if (r.day === k) return r;
    const glass = colourOf({ ...T.px, ...windowInk(day) });
    for (const w of WALLS) { drop(r.panes[w]); r.panes[w] = upload(meshOf([{ b: r.paneBufs[w] }], glass)); }
    r.day = k;
    return r;
  }
  function furniture(kind) {
    let m = furn.get(kind);
    if (!m) {
      const b = new VoxBuf();
      const s = placeOf(kind, { x: 0, y: 0 }).k.s;
      build39(b, s, 0, 0, 1);
      b.lights.push(...screensOf(s)); // its screens: dim lights (its flames are lights already: vox3d.js bill)
      furn.set(kind, m = upload(meshOf([{ b }], colourOf(T.px))));
    }
    return m;
  }
  // the mailbox and its shelf, a mesh a frame (and seal), as drawn now (mailboxVox)
  const mails = new Map();
  function mailMesh(d) {
    const k = `${T.id}:${d.frame}:${d.kind}:${+!!d.seal}`;
    if (!mails.has(k)) { const M = mailboxVox(d); mails.set(k, upload(meshOf([{ b: M.b }], colourOf(T.px)))); }
    return mails.get(k);
  }
  // the custom rooms' and the break-out room's fences, one mesh a zone (its colour), rebuilt when the zones change
  let fenceKey = '', fenceMeshes = [];
  function fencesOf(view) {
    const hall = view.hall, Zs = zonesOf(view.blocks ?? [], hall).filter(Z => !Z.open || settings.roomWalls); // an open cell: walled only by Settings > Hall plan, Low walls (its walks cross it anywhere)
    const k = `${T.id}:${+settings.roomWalls}:${Zs.map(Z => `${Z.id},${Z.kind},${Z.x},${Z.y},${Z.w},${Z.h},${Z.color},${Z.gates.map(q => q.y).join('/')}`).join(';')}`;
    if (k === fenceKey) return fenceMeshes;
    fenceKey = k;
    for (const m of fenceMeshes) drop(m);
    const fx = x => 2 * x, fy = y => 2 * (y - WALL), HZ = Math.round(WALL_Z() / 3);
    fenceMeshes = Zs.map(Z => {
      const f = MAPS[Z.kind === 'temp' ? 'BREAKOUT_RAIL' : 'ENCLAVE_RAIL'], R = f.length, C = f[0].length, b = new VoxBuf();
      const tex = (i, r) => f[Math.min(R - 1, Math.floor(r * R / HZ))][i % C];
      const add = (axis, x, y, len, u0 = fx(x)) => {
        if (len <= 0) return;
        const v0 = axis === 'u' ? fy(y) - 2 : fy(y);
        b.box({ ...(axis === 'u' ? { u0, u1: u0 + len, v0, v1: v0 + 2 } : { u0, u1: u0 + 2, v0, v1: v0 + len }), z0: 0, z1: HZ, id: ID.slab, front: tex, side: tex, top: i => f[0][i % C] });
      };
      const x1 = Z.x + Z.w, y1 = Z.y + Z.h, L = fx(x1) - fx(Z.x), uE = fx(x1) - 2;
      if (Z.open) { // an open cell of the rooms plan: no gate in the plan, a doorway (DOOR wide) in the middle of each side
        const DOOR = 12, mx = Z.x + Z.w / 2, my = Z.y + Z.h / 2;
        for (const y of [Z.y, y1]) { add('u', Z.x, y, fx(mx - DOOR / 2) - fx(Z.x)); add('u', mx + DOOR / 2, y, fx(x1) - fx(mx + DOOR / 2)); }
        for (const [x, u0] of [[Z.x, fx(Z.x)], [x1, uE]]) { add('v', x, Z.y, fy(my - DOOR / 2) - fy(Z.y), u0); add('v', x, my + DOOR / 2, fy(y1) - fy(my + DOOR / 2), u0); }
        return upload(meshOf([{ b }], colourOf(T.px, S.tintOfZone(Z))));
      }
      add('u', Z.x, Z.y, L); add('u', Z.x, y1, L);
      add('v', Z.x, Z.y, fy(y1) - fy(Z.y));
      let y = Z.y;
      for (const q of Z.gates) { add('v', x1, y, fy(q.y - 4) - fy(y), uE); y = q.y + 4; } // the gate: a gap
      add('v', x1, y, fy(y1) - fy(y), uE);
      return upload(meshOf([{ b }], colourOf(T.px, S.tintOfZone(Z))));
    });
    return fenceMeshes;
  }
  // the Magos (magosVox), one mesh a world and hall
  let magosM = null, magosKey = '';
  function magosMesh(hall) {
    const k = `${T.id}:${MAGOS39.body ? 39 : 'flat'}:${hall.key ?? `${hall.w}x${hall.h}`}:${hall.ox ?? 0},${hall.sd ?? 0}`;
    if (k === magosKey) return magosM;
    const m = magosVox(hall);
    magosKey = k; drop(magosM);
    return magosM = m && { ...upload(meshOf([{ b: m.b }], colourOf(T.px))), u: m.u, v: m.v };
  }
  // the Suzerains' links as cables (vox3d.js cableInto, the world's link art), one mesh, rebuilt as the links change
  let linksM = null, linksKey = '';
  function linksMesh(runs) {
    const at = d => `${d.x},${d.y},${+!!d.compact}`, k = `${T.id}:${runs.map(L => `${at(L.p)}>${at(L.c)}`).join(';')}`;
    if (k === linksKey) return linksM;
    linksKey = k; drop(linksM);
    const b = new VoxBuf(), art = { H: MAPS.LINK_H, V: MAPS.LINK_V, E: MAPS.LINK_END }, uv = ([x, y]) => [Math.round(2 * x), Math.round(2 * (y - WALL))];
    for (const L of runs) cableInto(b, L.segs.map(([a, c]) => [uv(a), uv(c)]), uv(L.segs.at(-1)[1]), art);
    return linksM = upload(meshOf([{ b }], colourOf(T.px)));
  }
  // a spark (air3d.js sparkSpots): one glowing voxel in the flame's ink; a floor channel's pulse: a glowing disc on the
  // floor in the channel light's green (ambience.js flowLights), scaled by the pulse's size; flowTint its light's colour
  let sparkM = null, flowM = null; // dropped with the theme (newTheme)
  const flowHex = () => '#' + T.light.green.match(/[\d.]+/g).slice(0, 3).map(x => (+x).toString(16).padStart(2, '0')).join('');
  const flowTint = () => rgb(flowHex()).map(x => x / 255);
  function sparkMesh() {
    if (sparkM) return sparkM;
    const b = new VoxBuf(); b.put(0, 0, 0, 'F', 0, 1, true);
    return sparkM = upload(meshOf([{ b }], colourOf({ F: T.ink.flame })));
  }
  function flowMesh() {
    if (flowM) return flowM;
    const b = new VoxBuf();
    for (let u = -6; u <= 6; u++) for (let v = -6; v <= 6; v++) if (u * u + v * v <= 36) b.put(u, v, 0, 'G', 0, 1, true);
    return flowM = upload(meshOf([{ b }], colourOf({ G: flowHex() })));
  }
  // the links' pulse: a phosphor bead 4 art px wide, its glint on top (scene.js drawLinks' 2 and 1 logical px)
  let pulseM = null;
  function pulseMesh() {
    if (pulseM) return pulseM;
    const b = new VoxBuf();
    for (let u = -2; u < 2; u++) for (let v = -2; v < 2; v++) b.put(u, v, 0, 'P', 0, 1, true);
    for (let u = -1; u < 1; u++) for (let v = -1; v < 1; v++) b.put(u, v, 1, 'G', 0, 1, true);
    return pulseM = upload(meshOf([{ b }], colourOf({ P: T.ink.phosphor, G: T.ink.glint })));
  }
  const sets = new WeakMap(); // frame set -> its own id (the figures' cache keys)
  let setN = 0;
  // F's frame i, the view it faces drawn as the 39° view draws it (map: actors.js bodyOf39, an adept's glyph, an agy
  // mark, a gesture) when it differs and has the frames' size; s: its scale (FIG, an adept's ADEPT_FIG)
  function figure(F, i, over, face, map, s) {
    for (const o of [F, map]) if (o && !sets.has(o)) sets.set(o, ++setN);
    const own = map && map !== F[face][i] && map.length === F[face][i].length && map[0].length === F[face][i][0].length;
    const k = `${sets.get(F)}:${i}:${own ? `${face}${sets.get(map)}` : ''}:${over ? JSON.stringify(over) : ''}`;
    let m = figs.get(k);
    if (!m) {
      const V = own ? { S: [F.S[i]], N: [F.N[i]], E: [F.E[i]], W: [F.W[i]], [face]: [map] } : F, b = carve(V, own ? 0 : i, 1, 1), { hu, hv } = halfOf(b);
      figs.set(k, m = { ...upload(meshOf([{ b }], colourOf(T.px, over))), hu, hv });
    }
    return { ...m, hu: m.hu * s, hv: m.hv * s * DEPTH, scl: [s, s, s * DEPTH] };
  }
  function newTheme() {
    if (theme === T.id) return;
    theme = T.id; roomKey = ''; fenceKey = ''; magosKey = '';
    drop(pulseM); pulseM = null; linksKey = '';
    drop(sparkM); drop(flowM); sparkM = flowM = null;
    for (const m of furn.values()) drop(m);
    for (const m of figs.values()) drop(m);
    furn = new Map(); figs = new Map();
  }

  // ---- the camera: orbit round the hall's centre ----
  const q = new URLSearchParams(location.search), num = (k, d) => (q.has(k) ? +q.get(k) : d); // ?yaw3d= ?pitch3d=: the preview's
  // the camera kept between runs (adm.cam3d), a hall of another size starting from the default view
  let kept = null;
  try { kept = JSON.parse(localStorage.getItem('adm.cam3d') ?? 'null'); } catch {}
  // auto: the first view, fitted again when the set of rooms in use changes (firstView), until a turn, a pan or a zoom;
  // ease: a refit under way ({ t0, from, to }: target and distance), EASE_MS long
  const cam = { yaw: num('yaw3d', kept?.yaw ?? YAW0), pitch: num('pitch3d', kept?.pitch ?? PITCH0), dist: 0, target: [0, 0, 0], hall: '', auto: false, fit: '', ease: null };
  let saveAt = 0;
  const keep = () => { clearTimeout(saveAt); saveAt = setTimeout(() => localStorage.setItem('adm.cam3d', JSON.stringify({ yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, target: cam.target, hall: cam.hall })), 400); };
  let drag = null;
  let moved = false; // the last press turned or panned (not a click)
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, pan: e.shiftKey || e.button === 2 }; moved = false; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointerup', () => { drag = null; keep(); });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  // a double click: back to the first view (the default angle, the whole hall in sight)
  canvas.addEventListener('dblclick', () => { cam.yaw = YAW0; cam.pitch = PITCH0; cam.dist = 0; kept = null; localStorage.removeItem('adm.cam3d'); stir(); });
  // the last time the camera was moved: app.js draws every display frame meanwhile (moving), not the scene's 30 or idle fps
  let stirred = -Infinity;
  const stir = () => { stirred = performance.now(); };
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 4) moved = true;
    stir(); cam.auto = false; cam.ease = null;
    if (drag.pan) { const k = cam.dist / 900, c = Math.cos(cam.yaw), s = Math.sin(cam.yaw); cam.target = [cam.target[0] - dx * c * k, cam.target[1], cam.target[2] + dx * s * k - dy * k]; }
    else { cam.yaw -= dx * 0.006; cam.pitch = Math.max(0.05, Math.min(1.5, cam.pitch + dy * 0.006)); }
  });
  canvas.addEventListener('wheel', e => { e.preventDefault(); cam.dist = Math.max(ZOOM[0], Math.min(ZOOM[1], cam.dist * Math.exp(e.deltaY * 0.001))); cam.auto = false; cam.ease = null; keep(); stir(); }, { passive: false });

  const draws = [];
  const ONE = [1, 1, 1]; // a draw's scale: the meshes as built (a carved figure's: figure)
  function put(m, x, y, z, rot = 0, scl = ONE, fig = 0) { if (m?.n) draws.push({ m, x, y, z, rot, scl, fig }); } // fig: a figure (LIGHT's fill)

  // the camera's projection x view at distance dist (aspect a), round cam.target at cam.yaw and cam.pitch; near and far
  // by the distance: a fixed near of 4 left the far floor some 0.02 art px of depth precision
  const eyeOf = dist => eyeAt(cam.target, dist, cam.yaw, cam.pitch);
  const viewOf = (dist, a) => viewAt(cam.target, dist, cam.yaw, cam.pitch, a);
  // view: the 39° layout of the frame (app.js glide), hall and level in it; actors: the cast's
  let last = null; // the frame's projection and the actors' drawn spots (actorAt)
  function draw(view, actors, now = performance.now()) {
    newTheme();
    const hall = view.hall, day = !!view.level?.beams, night = Math.min(1, Math.max(0, ((view.level?.dark ?? 0.18) - 0.18) / 0.6));
    const hk = `${hall.w}x${hall.h}`, HU = 2 * hall.w, HV = 2 * (hall.h - WALL);
    const dpr = devicePixelRatio || 1, W = Math.max(1, canvas.clientWidth * dpr | 0), H = Math.max(1, canvas.clientHeight * dpr | 0);
    const fit = `${roomsInUse(view)} ${hk} ${W}x${H}`;
    if (!cam.dist) { // the first view: the last run's of this hall, else the rooms in use (firstView)
      if (kept?.hall === hk && !q.has('yaw3d')) { cam.target = kept.target; cam.dist = kept.dist; cam.auto = false; }
      else cam.auto = true, cam.fit = '', cam.ease = null;
      kept = null;
    }
    if (cam.auto && cam.fit !== fit) { // the first fit at once, a refit eased from where the camera is
      const to = firstView(view, W / H, cam.yaw, cam.pitch);
      if (cam.fit) cam.ease = { t0: now, from: { target: cam.target, dist: cam.dist }, to };
      else ({ target: cam.target, dist: cam.dist } = to);
      cam.fit = fit;
    }
    if (cam.ease) { // smoothstep in time; the distance eased on its log (a zoom's even pace)
      const { t0, from, to } = cam.ease, t = Math.max(0, Math.min(1, (now - t0) / EASE_MS)), k = t * t * (3 - 2 * t);
      cam.target = from.target.map((x, i) => x + (to.target[i] - x) * k);
      cam.dist = Math.exp(Math.log(from.dist) + (Math.log(to.dist) - Math.log(from.dist)) * k);
      if (t >= 1) cam.ease = null, cam.target = to.target, cam.dist = to.dist;
      else stir();
    }
    else if (cam.hall !== hk) { // the hall grew or shrank (a window's size, a bay): the camera stays, its target kept on the floor
      cam.target = [Math.max(0, Math.min(HU, cam.target[0])), cam.target[1], Math.max(0, Math.min(HV, cam.target[2]))];
    }
    cam.hall = hk;
    draws.length = 0;
    const lights = [], tints = [], dims = []; // the lights' positions and colours (3 floats each), dim or not
    const lit = (m, u0, v0) => { for (let i = 0; i < m.lights.length; i += 3) lights.push(m.lights[i] + u0, m.lights[i + 1], m.lights[i + 2] + v0); tints.push(...m.tints); dims.push(...m.dims); };
    const r = roomMesh(hall, day);
    floorDecal(view, actors, now, r);
    put(r, 0, 0, 0); lit(r, 0, 0);
    const t0 = cam.target, cp0 = Math.cos(cam.pitch), ex = t0[0] + cam.dist * cp0 * Math.sin(cam.yaw), ez = t0[2] + cam.dist * cp0 * Math.cos(cam.yaw);
    // a wall in sight (the camera on the hall's side of it) with its dressing, glass and lights; a wall cut away: its
    // parapet and posts (edgeOf)
    const wall = w => { put(r[w], 0, 0, 0); put(r.panes[w], 0, 0, 0); lit(r[w], 0, 0); };
    const sight = { north: ez > 0, west: ex > 0, south: ez < r.V, east: ex < r.U };
    if (sight.north) wall('north');
    if (sight.west) wall('west');
    if (sight.south) wall('south'); else put(r.southLow, 0, 0, 0);
    if (sight.east) wall('east'); else put(r.eastLow, 0, 0, 0);
    put(r.slab, 0, 0, 0);
    for (const m of fencesOf(view)) put(m, 0, 0, 0);
    const desks = new Map(), feet = [...r.feet]; // feet: what a figure must not stand in (standOff)
    for (const d of view.desks ?? []) {
      const kind = S.kindOf(d), p = placeOf(kind, d), m = furniture(kind);
      put(m, p.u0, 0, p.v0); desks.set(d.id, p); feet.push(p.foot);
      if (d.id) lit(m, p.u0, p.v0); // a manned desk's candle and slate
    }
    for (const c of view.consoles ?? []) { const p = placeOf('console', c), m = furniture('console'); put(m, p.u0, 0, p.v0); desks.set(c.id, p); feet.push(p.foot); if (c.id) lit(m, p.u0, p.v0); }
    for (const spots of view.computers?.values() ?? []) { const p = placeOf('roomcog', S.computerAt(spots[0])), m = furniture('roomcog'); put(m, p.u0, 0, p.v0); feet.push(p.foot); lit(m, p.u0, p.v0); }
    // the links, and a working Suzerain's pulse down each (scene.js pulseAt), a glowing bead on the cable's top
    const runs = S.linkRuns(view.desks ?? [], actors);
    if (runs.length) put(linksMesh(runs), 0, 0, 0);
    for (const L of runs) {
      const hit = L.busy && S.pulseAt(L.segs, now);
      if (hit) put(pulseMesh(), Math.round(2 * hit[0]), 2, Math.round(2 * (hit[1] - WALL)));
    }
    // the room's air (air3d.js; app.js view.live: the Liveliness setting's amount k, the floor's flow, the time in s):
    // the sparks over the braziers, the pulses along the open plan's channels (a light too, by night)
    const live = view.live ?? { k: 0, flow: 0, t: now / 1000 };
    for (const [u, z, v] of sparkSpots(r.fires, live.t, live.k)) put(sparkMesh(), u, z, v);
    for (const p of pulseSpots(hall, live.flow, live.k)) {
      put(flowMesh(), Math.round(p.u), 0, Math.round(p.v), 0, [p.s, 1, p.s]);
      lights.push(p.u, 3, p.v); tints.push(...flowTint().map(x => 0.6 * p.s * x)); dims.push(true);
    }
    const mg = magosMesh(hall);
    if (mg) put(mg, mg.u, 0, mg.v, 0, ONE, 1);
    const mail = mailboxDrawn(hall).map(d => ({ d, foot: mailboxFoot(d), h: MAPS[d.frame].length })); // the mailbox, its shelf (mailboxVox)
    for (const { d, foot } of mail) { put(mailMesh(d), foot.u0, 0, foot.v0); feet.push(foot); }
    const spots = [];
    for (const a of actors.values()) {
      if (a.leaving) continue;
      const b = bodyOf39(a); if (!b) continue;
      const B = a.watch ? WATCH39 : a.h ? ADEPT39 : SCRIBE39, rank = !a.watch && rankOf(a.h ? a.h.model ?? a.h.context?.model : a.s?.context?.model);
      const F = (rank && B.rank?.[rank]) || B, face = ROT[b.face] !== undefined ? b.face : 'S', i = Math.max(0, b.step ?? 0);
      if (!F[face]?.[i] || !F.S?.[i] || !F.E?.[i]) continue;
      let x = 2 * a.x, z = 2 * (a.y - WALL);
      const p = (a.pose === 'desk' || a.pose === 'console') && desks.get(a.id);
      if (p) z = Math.min(z, p.v0 + p.k.d + 2 * FRONT_GAP + 8); // at its desk's front (the 39° view's FRONT_GAP), not 9 px south
      const m = figure(F, i, b.over, face, b.map, a.h ? ADEPT_FIG : FIG), turned = ROT[face] % 2;
      // anywhere else at rest (a room computer, the RECAFF, a bench, the queue), out of what it would stand in; seated
      // and walking figures keep their spot
      const hu = turned ? m.hv : m.hu, hv = turned ? m.hu : m.hv;
      const bed = a.pose === 'nap' && benchUnder(x, z, hv, r.feet); // a nap: on the bench, not a table beside it
      if (!p && !bed && a.pose !== 'walk') [x, z] = standOff(x, z, hu, hv, feet);
      put(m, Math.round(x), bed ? bed.z1 : 0, Math.round(z), ROT[face], m.scl, 1);
      spots.push({ a, x: Math.round(x), z: Math.round(z) });
    }

    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    gl.viewport(0, 0, W, H);
    backdrop({ W, H, eye: eyeOf(cam.dist), target: cam.target, HU, HV, night }); // the clear, or the vista under the hall
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);

    gl.useProgram(prog);
    const mvp = viewOf(cam.dist, W / H);
    last = { mvp, W, H, spots, north: ez > 0, mail };
    gl.uniformMatrix4fv(u.mvp, false, mvp);
    const { n, lp, lc } = sendLights(lights, tints, dims), L = hallLight();
    const C = live.k && cloudy() ? cloudInk(day, live.k) : null, w0 = r.windows[0]; // the clouds over the sky glass (LIGHT)
    const light = U => {
      gl.uniform3fv(U.sun, L.sun); gl.uniform3fv(U.skyT, L.skyT); gl.uniform3fv(U.amb, L.amb); gl.uniform3fv(U.fill, L.fill);
      gl.uniform4f(U.cloud, live.t, C ? C.a : 0, r.win[0], r.win[1]); gl.uniform3fv(U.cloudC, C ? rgb(C.mid).map(x => x / 255) : [0, 0, 0]);
      gl.uniform4f(U.winBox, w0?.z0 ?? 0, w0?.z1 ?? 1, r.U, r.V);
      gl.uniform1f(U.night, night); gl.uniform1f(U.fig, 0); gl.uniform1i(U.nl, n); if (n) { gl.uniform3fv(U.lp, lp); gl.uniform3fv(U.lc, lc); }
    };
    light(u);
    let fig = 0;
    for (const d of draws) {
      if (d.fig !== fig) gl.uniform1f(u.fig, fig = d.fig);
      gl.uniform3f(u.off, d.x, d.y, d.z); gl.uniform1i(u.rot, d.rot); gl.uniform3f(u.scl, d.scl[0], d.scl[1], d.scl[2]);
      gl.bindVertexArray(d.m.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, d.m.n);
    }
    // the floor (opaque, on y = 0), then the plaques 1 art px over it
    gl.useProgram(fprog); gl.uniformMatrix4fv(fu.mvp, false, mvp); gl.uniform2f(fu.size, floorSize[0], floorSize[1]);
    light(fu); gl.disable(gl.CULL_FACE);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ptex); gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, ftex); gl.bindVertexArray(fvao);
    gl.uniform1f(fu.lift, 0); gl.uniform1i(fu.plates, 0); gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.uniform1f(fu.lift, 1); gl.uniform1i(fu.plates, 1); gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);
    if (day) beams(beamTris(r.windows, r.U, r.V, live.t, live.k, w => sight[w]), mvp);
  }
  // the day's beams over the hall (BEAM_VS): depth tested, none written, blended
  function beams(tris, mvp) {
    if (!tris.length) return;
    gl.useProgram(bprog); gl.uniformMatrix4fv(bu.mvp, false, mvp);
    gl.uniform3fv(bu.beamC, T.light.beam.split(',').map(x => x / 255));
    gl.bindVertexArray(bvao); gl.bindBuffer(gl.ARRAY_BUFFER, bbuf); gl.bufferData(gl.ARRAY_BUFFER, tris, gl.DYNAMIC_DRAW);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); // the canvas's alpha kept (opaque)
    gl.drawArrays(gl.TRIANGLES, 0, tris.length / 7);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }
  // A floor point (logical x, y) raised by up logical px (a figure's: FIG x the art's) -> CSS px in the canvas, or null
  // behind the camera.
  function project(x, y, up = 0) {
    if (!last) return null;
    const { mvp, W, H } = last, k = canvas.clientWidth / Math.max(1, W), [cx, cy, w] = clip(mvp, 2 * x, 2 * up * FIG, 2 * (y - WALL));
    return w > 0 ? [(cx + 1) / 2 * W * k, (1 - cy) / 2 * H * k] : null;
  }
  // A point of the north wall (flat x, y: WALL at its foot) on the face its plaque hangs at (wallFace) -> CSS px in the
  // canvas, or null while that wall is cut away (the camera behind it) or the point behind the camera
  function projectWall(x, y) {
    if (!last?.north || !room) return null;
    const { mvp, W, H } = last, k = canvas.clientWidth / Math.max(1, W), [cx, cy, w] = clip(mvp, 2 * x, 2 * (WALL - y), room.face);
    return w > 0 ? [(cx + 1) / 2 * W * k, (1 - cy) / 2 * H * k] : null;
  }
  // A screen point (CSS px in the canvas) on the mailbox or its shelf -> its panel tab (mailbox.js mailboxDrawn), or null:
  // the screen box of its box's eight corners, the nearest to the camera winning
  function mailAt(px, py) {
    if (!last?.mail?.length) return null;
    const { mvp, W, H } = last, k = canvas.clientWidth / Math.max(1, W);
    let best = null;
    for (const { d, foot: f, h } of last.mail) {
      const P = [f.u0, f.u1].flatMap(u => [f.v0, f.v1].flatMap(v => [0, h].map(z => clip(mvp, u, z, v))));
      if (P.some(q => q[2] <= 0)) continue;
      const X = P.map(q => (q[0] + 1) / 2 * W * k), Y = P.map(q => (1 - q[1]) / 2 * H * k), w = Math.min(...P.map(q => q[2]));
      if (px >= Math.min(...X) && px <= Math.max(...X) && py >= Math.min(...Y) && py <= Math.max(...Y) && (!best || w < best.w)) best = { tab: d.tab, w };
    }
    return best?.tab ?? null;
  }
  // A screen point (CSS px in the canvas) on an actor: each actor a column from its feet to its head (FIG x its frame),
  // tested on screen, the nearest to the camera winning.
  function actorAt(px, py) {
    if (!last) return null;
    const { mvp, W, H, spots } = last, dpr = W / Math.max(1, canvas.clientWidth), X = px * dpr, Y = py * dpr;
    const scr = ([x, y, w]) => [(x + 1) / 2 * W, (1 - y) / 2 * H, w];
    let best = null;
    for (const s of spots) {
      const f = scr(clip(mvp, s.x, 0, s.z)), h = scr(clip(mvp, s.x, 44, s.z)); if (f[2] <= 0) continue;
      const half = Math.max(6, Math.abs(f[1] - h[1]) * 0.3), y0 = Math.min(f[1], h[1]), y1 = Math.max(f[1], h[1]), cx = (f[0] + h[0]) / 2;
      if (Math.abs(X - cx) <= half && Y >= y0 - 4 && Y <= y1 + 4 && (!best || f[2] < best.w)) best = { a: s.a, w: f[2] };
    }
    return best?.a ?? null;
  }
  // moving: the camera turned, panned or zoomed in the last 300 ms, or a press is held
  return { draw, actorAt, mailAt, project, projectWall, dragged: () => moved, dragging: () => !!drag, moving: () => !!drag || performance.now() - stirred < 300, gl };
}
