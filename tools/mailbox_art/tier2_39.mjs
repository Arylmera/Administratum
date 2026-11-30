// The base 39° mailbox and shelf (ui/art/mailbox39.*): the flat frames' pillar box and pigeonhole shelf (tier2.mjs) as
// solids, seen as the 39° view sees the hall (tools/render39.mjs). Their colours and details come from the flat frames: the
// pillar box's slot and cog boss face the viewer, the shelf's front is the flat front with its holes cut 3 px deep and
// its scrolls lying in them. Every world recolours it by its palette. Returns the frames and the anchors (art px in
// each frame): mailbox (its foot: the plinth's front centre), seal (the red seal's top-left on its face), shelf (its
// foot: its front's bottom centre).
import { render, cylinder, dome, lying, shade, lightOf } from '../render39.mjs';
import { mailbox, shelf, HOLES_X, HOLE_W, TIERS } from './kit.mjs';

const IRON = 'lmM', BRASS = 'hgG';
// The screen-front of an upright cylinder (where it faces the viewer most): the cog boss, the slot and the seal there.
const FRONT = Math.atan2(1 / Math.sqrt(2 / 3), 1);

function pillarBox() {
  const MB = mailbox(), R = 7.5;
  // the flat frame's char at height z on the face, da radians round from the screen-front (null off its front half)
  const face = (z, da) => (Math.cos(da) > 0 ? MB[31 - Math.floor(z)]?.[10 + Math.round(R * Math.sin(da))] : null);
  const ang = (u, v) => Math.atan2(v, u) - FRONT;
  const body = (u, v, z, n) => {
    const c = face(z, ang(u, v));
    if (c === 'n' || (c && 'hgGk'.includes(c) && z > 12 && z < 19)) return c; // the slot, the cog boss
    return z >= 22 && z < 23 ? 'M' : z >= 24 && z < 25 ? shade('llM', n) : shade(IRON, n);
  };
  const plinth = (u, v, z, n) => (n[2] > 0 ? 'l' : z > 2.4 && n[1] > 0 ? 'l' : shade(IRON, n));
  const solids = [
    // the stepped plinth: a 19 x 19 slab and an 18 x 18 step
    (put, st) => { for (const [h, z0, z1] of [[9.5, 0, 2], [9, 2, 3]]) boxOf(-h, h, -h, h, z0, z1, plinth)(put, st); },
    cylinder(0, 0, 8.5, 3, 3.7, () => 'k'),
    cylinder(0, 0, 8.5, 3.7, 5, (u, v, z, n) => shade(BRASS, n), () => 'g'), // the brass band
    cylinder(0, 0, 8.5, 5, 5.6, () => 'k'),
    cylinder(0, 0, R, 5.6, 26, body),
    cylinder(0, 0, 8.5, 26, 27, () => 'k'), // the lip
    dome(0, 0, 8, 27, 5.5, (u, v, z, n) => shade(BRASS, n, 0.85, 0.25)),
  ];
  const r = render(solids);
  const su = R * Math.cos(FRONT), sv = R * Math.sin(FRONT), [sx, sy] = r.at(su, sv, 20);
  return { rows: r.rows, foot: r.at(0, 9.5, 0), seal: [sx - 4, sy] };
}

// a box without the recess logic (the plinth)
const boxOf = (u0, u1, v0, v1, z0, z1, tex) => (put, st) => {
  for (let u = u0; u <= u1; u += st) for (let z = z0; z <= z1; z += st) put(u, v1, z, tex(u, v1, z, [0, 1, 0]));
  for (let v = v0; v <= v1; v += st) for (let z = z0; z <= z1; z += st) put(u1, v, z, tex(u1, v, z, [1, 0, 0]));
  for (let u = u0; u <= u1; u += st) for (let v = v0; v <= v1; v += st) put(u, v, z1, tex(u, v, z1, [0, 0, 1]));
};

// The bookcase: 32 wide, 6 deep, 60 high (the flat frame's rows 4..63), its twelve holes cut 3 deep.
const W = 32, D = 6, BACK = 3, H = 60, FH = 64;
const tiers = TIERS; // flat rows of each tier's hole (first, last)
const holeAt = (fc, fr) => HOLES_X.some(x => fc >= x && fc < x + HOLE_W) && tiers.some(([a, b]) => fr >= a && fr <= b);
function pigeonholes(n, crown) {
  const F = shelf(n, crown), row = z => FH - 1 - Math.floor(z), col = u => Math.min(W - 1, Math.max(0, Math.floor(u)));
  const solids = [(put, st) => {
    for (let u = 0; u <= W; u += st) for (let z = 0; z <= H; z += st) {
      const fc = col(u), fr = row(Math.min(z, H - 0.01));
      if (!holeAt(fc, fr)) { put(u, D, z, F[fr][fc]); continue; }
      const c = F[fr][fc];
      put(u, 'pPx'.includes(c) ? D - 1 : BACK, z, c); // a scroll near the front, the hole's back behind it
    }
    for (let v = 0; v <= D; v += st) for (let z = 0; z <= H; z += st) put(W, v, z, z > H - 0.6 ? 'k' : 'W');
    for (let u = 0; u <= W; u += st) for (let v = 0; v <= D; v += st) put(u, v, H, v > D - 0.6 ? 'k' : 'L');
    // inside each hole: its west wall (facing +u) and its floor (facing up)
    for (const x of HOLES_X) for (const [a, b] of tiers) {
      const zf = FH - 1 - b, zc = FH - a;
      for (let v = BACK; v <= D; v += st) {
        for (let z = zf; z <= zc; z += st) put(x, v, z, 'W');
        for (let u = x; u <= x + HOLE_W; u += st) put(u, v, zf, 'w');
      }
    }
  }];
  if (crown) solids.push(lying(2, W - 2, D / 2, H + 1.6, 1.6, (u, v, z, nn) => (u >= W / 2 - 1 && u < W / 2 + 1 ? 'x' : lightOf(nn) > 0.3 ? 'p' : 'P')));
  const r = render(solids);
  return { rows: r.rows, foot: r.at(W / 2, D, 0) };
}

// Frames laid on one canvas size with their feet on one point (the full shelf's crown makes it taller).
function aligned(list) {
  const L = Math.max(...list.map(f => f.foot[0])), T = Math.max(...list.map(f => f.foot[1]));
  const R = Math.max(...list.map(f => f.rows[0].length - f.foot[0])), B = Math.max(...list.map(f => f.rows.length - f.foot[1]));
  return list.map(f => {
    const dx = L - f.foot[0], dy = T - f.foot[1], blank = '.'.repeat(L + R);
    const rows = Array.from({ length: T + B }, (_, y) => { const r = f.rows[y - dy]; return r ? ('.'.repeat(dx) + r).padEnd(L + R, '.') : blank; });
    return { rows, foot: [L, T] };
  });
}

export default () => {
  const m = pillarBox(), s = aligned([pigeonholes(0), pigeonholes(6), pigeonholes(20), pigeonholes(48, true)]);
  return {
    frames: { MAILBOX: m.rows, 'SHELF_ARCHIVE.0': s[0].rows, 'SHELF_ARCHIVE.1': s[1].rows, 'SHELF_ARCHIVE.2': s[2].rows, 'SHELF_ARCHIVE.3': s[3].rows },
    anchors: { mailbox: m.foot, seal: m.seal, shelf: s[0].foot },
  };
};
