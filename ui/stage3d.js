// What stands where in a frame of the 3D views (hall3d.js voxels, hd/hall.js models): one place, so the two draw the
// same hall. Pure: no mesh, no GPU. Art px: u = 2x, v = 2(y - WALL), y up.
import { FIG, standOff, benchUnder } from './vox3d.js';
import { placeOf, FRONT_GAP, mailboxFoot } from './scene39.js';
import { mailboxDrawn } from './mailbox.js';
import { WALL } from './layout.js';
import { SCRIBE39, ADEPT39, WATCH39, MAPS } from './sprites.js';
import { rankOf } from './ranks.js';
import { bodyOf39 } from './actors.js';
import * as S from './scene.js';

export const ADEPT_FIG = 1.1; // an adept's scale (vox3d.js FIG the scribes'): at FIG it stood a barrel over its console
export const ROT = { S: 0, E: 1, N: 2, W: 3 }; // a figure facing +v (S), turned to face +u (E), -v (N), -u (W)

// view: the 39° layout of the frame (app.js glide); actors: the cast's; feet: the room's standing footprints
// ({ u0, u1, v0, v1 }); halves(F, i, over, face, map, s) -> { hu, hv }: a figure's half extents (hall3d.js figure).
// -> { pieces: the desks, consoles and room computers [{ kind, id, u, v, on: manned }], runs: the Suzerains' links
//      (scene.js linkRuns), beads: [u, v] a working Suzerain's pulse down each, mail: [{ d, foot, h }], figures: [{ a, F,
//      i, over, face, map, s, x, y, z (y up), rot, kind: 'scribe' | 'adept' | 'watch', rank, gesture, seat: its piece }] }
export function stageOf(view, actors, now, { feet: standing, halves }) {
  const pieces = [], at = new Map(), feet = [...standing]; // feet: what a figure must not stand in (standOff)
  const piece = (kind, spot, id, on) => {
    const p = placeOf(kind, spot), q = { kind, id, u: p.u0, v: p.v0, on, k: p.k };
    pieces.push(q); feet.push(p.foot);
    return q;
  };
  for (const d of view.desks ?? []) at.set(d.id, piece(S.kindOf(d), d, d.id, !!d.id));
  for (const c of view.consoles ?? []) at.set(c.id, piece('console', c, c.id, !!c.id));
  for (const spots of view.computers?.values() ?? []) piece('roomcog', S.computerAt(spots[0]), null, true);
  const runs = S.linkRuns(view.desks ?? [], actors), beads = [];
  for (const L of runs) {
    const hit = L.busy && S.pulseAt(L.segs, now); // a glowing bead on the cable's top
    if (hit) beads.push([Math.round(2 * hit[0]), Math.round(2 * (hit[1] - WALL))]);
  }
  const mail = mailboxDrawn(view.hall).map(d => ({ d, foot: mailboxFoot(d), h: MAPS[d.frame].length }));
  for (const { foot } of mail) feet.push(foot);
  const figures = [];
  for (const a of actors.values()) {
    if (a.leaving) continue;
    const b = bodyOf39(a); if (!b) continue;
    const kind = a.watch ? 'watch' : a.h ? 'adept' : 'scribe', B = a.watch ? WATCH39 : a.h ? ADEPT39 : SCRIBE39;
    const rank = !a.watch && rankOf(a.h ? a.h.model ?? a.h.context?.model : a.s?.context?.model);
    const F = (rank && B.rank?.[rank]) || B, face = ROT[b.face] !== undefined ? b.face : 'S', i = Math.max(0, b.step ?? 0);
    if (!F[face]?.[i] || !F.S?.[i] || !F.E?.[i]) continue;
    let x = 2 * a.x, z = 2 * (a.y - WALL);
    const seat = ((a.pose === 'desk' || a.pose === 'console') && at.get(a.id)) || null;
    if (seat) z = Math.min(z, seat.v + seat.k.d + 2 * FRONT_GAP + 8); // at its desk's front (the 39° view's FRONT_GAP), not 9 px south
    const s = a.h ? ADEPT_FIG : FIG, m = halves(F, i, b.over, face, b.map, s), turned = ROT[face] % 2;
    // anywhere else at rest (a room computer, the RECAFF, a bench, the queue), out of what it would stand in; seated
    // and walking figures keep their spot
    const hu = turned ? m.hv : m.hu, hv = turned ? m.hu : m.hv;
    const bed = a.pose === 'nap' && benchUnder(x, z, hv, standing); // a nap: on the bench, not a table beside it
    if (!seat && !bed && a.pose !== 'walk') [x, z] = standOff(x, z, hu, hv, feet);
    figures.push({ a, F, i, over: b.over, face, map: b.map, s, x: Math.round(x), y: bed ? bed.z1 : 0, z: Math.round(z), rot: ROT[face], kind, rank: rank || null, gesture: b.gesture ?? null, seat });
  }
  return { pieces, runs, beads, mail, figures };
}
