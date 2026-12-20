// The 39° view's west wall windows (isohall.js westInto, renderHall39 anchors.west: each one's span v0..v1 along the
// wall, the north window's art painted on it, a column two v deep), given the north ones' life: a cloud's light on
// their glass (scene39.js, backwall.js drawClouds), a beam by day (lighting.js drawBeams), a light by night (scene39.js).
// Pure: flat coords (view.js floorToWorld: y >= WALL a floor point, its v = 2 (y - WALL); z up, as toScreen's).
import { RES } from './sprites.js';
import { WALL } from './layout.js';
import { wallArt, WIN_Y } from './wallart.js';

// v a flat px along the wall: the window's span over its art's flat width
const per = o => (o.v1 - o.v0) * RES / wallArt().win[0].length;

// The plane a window's art is drawn on, as drawClouds draws a north one at x + winDx (scene39.js plane: the world
// point p0 + lx du + ly dv): its left column at the span's v1 end (the wall seen from inside, its south end on the left),
// a flat px down the wall 2 z. x: the window's own (drawClouds' rnd: its cloud's phase), one a window.
export function westFace(o) {
  const x = -1000 - o.v0, { winDx } = wallArt();
  return { x, p0: [0, o.v1 + per(o) * (x + winDx), 2 * WALL], du: [0, -per(o), 0], dv: [0, 0, -2] };
}

// Its beam (lighting.js beamOf, turned onto the west wall): the top along the glass inside the frame (a flat px in from
// each side), a px over the art's foot; the foot FOOT flat px out on the floor, 7 px wider each side; it drifts along
// the wall. -> { pts: [x, y, z] x 4, top, foot: [x, y], along: 'y', key, fw: the foot's width }
const FOOT = 76;
export function westBeamOf(o) {
  const { winBottom } = wallArt(), p = per(o), ya = WALL + (o.v0 + p) / 2, yb = WALL + (o.v1 - p) / 2, zt = WALL - (winBottom - 1), yc = (ya + yb) / 2;
  return { pts: [[0, ya, zt], [0, yb, zt], [FOOT, yb + 7, 0], [FOOT, ya - 7, 0]], top: [0, yc, zt], foot: [FOOT, yc], along: 'y', key: `west ${o.v0}`, fw: yb - ya + 14 };
}

// Its light by night (scene.js staticLights' window light: 12 px down a 17 px window, bigger for a tall one), on the
// wall at that height (z 2: a wall light; h: its height, lighting.js project)
export function westLight(o) {
  const { winBottom } = wallArt(), wh = winBottom - WIN_Y;
  return { x: 0.5, y: WALL + (o.v0 + o.v1) / 4, z: 2, h: WALL - (WIN_Y + wh * 12 / 17), r: wh > 17 ? 30 : 22 };
}
