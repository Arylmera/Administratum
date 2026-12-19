// The 3D view's voxels (vox3d.js): a buffer's cells and their greedy mesh.
import assert from 'node:assert/strict';
import { VoxBuf, meshOf, vkey, halfOf, standOff, benchUnder, reliefOf, cableInto, ink, seated, seatOf, carve, DEPTH, hull } from './vox3d.js';
import { magosVox } from './hall3d.js';
import { hallOf } from './layout.js';
import { setTheme } from './theme.js';
import { SCRIBE39, ADEPT39, WATCH39, loadAllArt } from './sprites.js';
await loadAllArt(); // sprites.js loads the active theme's art only: the Magos is checked in every world that draws its own

const grey = () => [0.5, 0.5, 0.5];
{ // a solid cube of one colour: its 54 outer cell faces merged into 6 quads, the inner ones never drawn
  const b = new VoxBuf();
  for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) for (let z = 0; z < 3; z++) b.put(u, v, z, 'a');
  const m = meshOf([{ b }], grey);
  assert.equal(m.voxels, 27);
  assert.equal(m.faces, 54);
  assert.equal(m.n, 6);
}
{ // two colours side by side: a face is merged only with its own colour
  const b = new VoxBuf();
  b.put(0, 0, 0, 'a'); b.put(1, 0, 0, 'b');
  const m = meshOf([{ b }], p => (p.c === 'a' ? [1, 0, 0] : [0, 0, 1]));
  assert.equal(m.faces, 10);
  assert.equal(m.n, 10);
}
{ // the art's transparent cells ('.') and a colour the palette lacks leave no voxel, no face
  const b = new VoxBuf();
  b.put(0, 0, 0, '.'); b.put(1, 0, 0, 'z');
  assert.equal(b.vox.size, 1);
  assert.equal(meshOf([{ b }], p => (p.c === 'z' ? null : [1, 1, 1])).n, 0);
}
{ // a front face (face 1) wins its cell over a hidden one; a hidden one never overwrites
  const b = new VoxBuf();
  b.put(0, 0, 0, 'back', 0, 2); b.put(0, 0, 0, 'front', 0, 1); b.put(0, 0, 0, 'late', 0, 2);
  assert.equal(b.vox.get(vkey(0, 0, 0)).c, 'front');
}
{ // cells at the corners of the key's range and their neighbours stay apart: no two cells share a key, each meshes alone
  const b = new VoxBuf(), at = [[-4096, -8192, -1024], [4095, 8191, 1023], [4095, -8192, 1023], [0, 8191, -1024], [1500, 1200, 200], [1500, 1201, 200]];
  for (const [u, v, z] of at) b.put(u, v, z, 'a');
  assert.equal(b.vox.size, at.length);
  const m = meshOf([{ b }], grey);
  assert.equal(m.voxels, at.length);
  assert.equal(m.faces, 6 * at.length - 2 - 2, 'the two touching cells share a face; the two under the floor (z -1024) show no bottom');
}
{ // a bill glows and is a light only when it is a flame (or a sheet-less prop's frame): a censer's chain does not
  const lit = name => { const b = new VoxBuf(); b.bill(['aa', 'aa'], 4, 0, 0, 1, 100, name); return [b.lights.length, [...b.vox.values()].every(p => p.kind === true)]; };
  for (const n of ['flame', 'flame 2', 'fire', 'lamp glow', 'holo', undefined]) assert.deepEqual(lit(n), [1, true], n);
  for (const n of ['chain', 'microscope', 'typewriter', 'bubbles']) assert.deepEqual(lit(n), [0, false], n);
}
{ // a figure out of what it stands in, the shortest way, a gap of 1; one clear of everything stays
  const cog = { u0: 0, u1: 40, v0: 0, v1: 10 };
  assert.deepEqual(standOff(20, 12, 16, 10, [cog]), [20, 21], 'in front of a room computer, not 8 px inside it');
  assert.deepEqual(standOff(20, -3, 16, 10, [cog]), [20, -11], 'behind it when that is shorter');
  const table = { u0: 0, u1: 40, v0: 0, v1: 20, z1: 14, name: 'TABLE' }, bench = { u0: 0, u1: 40, v0: 22, v1: 30, z1: 8, name: 'BENCH' };
  assert.equal(benchUnder(20, 26, 10, [table, bench]), bench, 'a napper overlapping a table first lies on its bench, not on the table');
  assert.equal(benchUnder(60, 26, 10, [table, bench]), undefined, 'none off the bench');
  assert.deepEqual(standOff(20, 40, 16, 10, [cog]), [20, 40], 'clear: unmoved');
  assert.deepEqual(standOff(20, 12, 16, 10, [cog, { u0: 0, u1: 40, v0: 15, v1: 25 }]), [20, 36], 'out of the next one too');
  const b = new VoxBuf(); b.put(-3, -1, 0, 'a'); b.put(2, 1, 5, 'a');
  assert.deepEqual(halfOf(b), { hu: 3, hv: 2 }, "a cell spans u..u + 1");
}
{ // a wall's relief: the glass recessed in its frame, the tracery between, the sill out furthest; a banner's rod out,
  // its cloth hanging off it in folds; a plaque 1 proud
  const win = [...Array(10)].map((_, r) => (r === 5 ? 'kllkuukukllk' : 'kllkuuuukllk')).concat(['kkkkkkkkkkkk', 'MMMMMMMMMMMM']);
  const R = reliefOf(win, 'window');
  assert.deepEqual(R(5, 5), [0, 0, true], 'glass on the wall plane');
  assert.deepEqual(R(6, 5), [0, 1, false], 'tracery');
  assert.deepEqual(R(1, 5), [0, 2, false], 'frame');
  assert.deepEqual(R(5, 11), [0, 3, false], 'sill');
  const C = reliefOf(['kkkkkkk', 'kkkkkkk', 'kkkkkkk', 'kkkkkkk', '.xxxxx.', '.xxxxx.'], 'cloth');
  assert.deepEqual(C(3, 2), [0, 2, false], 'rod');
  const folds = [0, 1, 2, 3, 4, 5, 6].map(c => C(c, 5)[1]);
  assert.ok(folds.every(d => d >= 1 && d <= 3) && new Set(folds).size === 3, `folds 1..3 off the wall: ${folds}`);
  assert.deepEqual(reliefOf(['kk'], 'board')(0, 0), [0, 1, false]);
}
{ // a link as a cable: 6 thick across its run, 2 high but its edges, its tiles' colours; a plug 3 high, its light glows
  const H = ['kkkkkkkk', 'hhhhhhhh', 'gggggggg', 'GGGGGGGG', 'VVVVVVVV', 'kkkkkkkk'], V = Array(8).fill('khgGVk');
  const E = ['kkkkkkkkkk', 'kmmmmmmmmk', 'kmmmcmmmmk', 'kmmmmmmmmk', 'kkkkkkkkkk'];
  const b = cableInto(new VoxBuf(), [[[0, 0], [20, 0]], [[20, 0], [20, 30]]], [20, 30], { H, V, E });
  const at = (u, v, z) => b.vox.get(vkey(u, v, z));
  assert.equal(at(10, -2, 1).c, 'h', 'along u: the tile row across');
  assert.equal(at(10, -3, 0).c, 'k'); assert.equal(at(10, -3, 1), undefined, 'its edge 1 high');
  assert.equal(at(10, 3, 0), undefined, '6 thick, centred');
  assert.equal(at(19, 12, 1).c, 'g', 'along v: the tile column across');
  assert.equal(at(20, 30, 2).c, 'm', 'the plug, 3 high');
  assert.equal(at(19, 30, 2).kind, true, 'its light glows');
  assert.equal(at(20, 30, 2).kind, false);
}
{ // a frame's ink: its outline's black taken for the colour inside it; an inner black (an eye, a seam) kept
  const m = ['.kkkk.', 'krrkrk', 'krrrrk', '.kkkk.'];
  assert.equal(ink(m, 1, 0), 'r', 'the outline at the edge');
  assert.equal(ink(m, 0, 2), 'r', 'the outline on top');
  assert.equal(ink(m, 1, 3), 'k', 'a black inside');
  assert.equal(ink(m, 1, 1), 'r');
  assert.equal(ink(m, 0, 0), null);
}
{ // a seated figure: the art over its legs sits on the seat, its front the art, its back the robe; the legs are a
  // real pose: thighs lying on the seat from the torso to the knees, shins down to the floor before the seat's front,
  // feet on the floor. A hand drawn against the lap stays with the arm; a staff outside the armrests reaches the floor
  const map = [
    '....aaaaaaaa..s.',
    '....aaaaaaaa..s.',
    '....aaaaaaaa..s.',
    'hhhhaaaaaaaa..s.',
    'hhhhhkkkkkk...s.', // the lap's first row, an outline: the hand's run touches the legs
    '.....bccccb...s.',
    '.....ff..ff...s.'];
  const seat = 5, lap = 3, front = 4, thigh = 2, shin = 1, b = seated(map, { cap: 1, seat, lap, front, thigh, shin, span: [4, 12], back: 'r' });
  const at = (u, v, z) => b.vox.get(vkey(u, v, z))?.c, all = [...b.vox.values()], knee = front + shin; // the shins' middle
  assert.equal(at(0, 1, seat + 2), 'a', 'front: the art');
  assert.equal(at(0, -1, seat + 2), 'r', 'back: the robe');
  assert.equal(Math.min(...all.filter(p => p.c === 'a').map(p => p.z)), seat, 'the row over the legs sits on the seat');
  for (let v = 2; v < front; v++) {
    assert.equal(at(0, v, seat), 'c', `a thigh lies on the seat at v ${v}, its colour the leg's first under the lap's outline`);
    assert.equal(at(0, v, seat - 1), undefined, `nothing hangs under the thigh at v ${v}: the seat is there`);
    assert.equal(at(0, v, seat + thigh), undefined, `a thigh is ${thigh} thick at v ${v}`);
  }
  for (let z = 0; z < seat + thigh; z++) assert.ok(at(0, knee, z) || at(-2, knee, z), `a shin stands at z ${z}, before the seat's front`);
  assert.ok(all.filter(p => p.z < seat && p.u >= -3 && p.u < 3).every(p => p.v >= front), 'no leg under the seat (the legs: columns 5 to 10): the shins are before its front');
  assert.equal(at(-3, knee, 0), 'f', 'a foot on the floor');
  assert.equal(at(-3, knee + shin + 2, 0), 'f', 'its toe before the shin');
  assert.equal(at(-3, knee + shin + 2, 2), undefined, 'the shin above it is no longer than drawn');
  assert.equal(at(0, knee, 1), 'c', "the art's rows from the floor up");
  const hands = all.filter(p => p.c === 'h');
  assert.ok(hands.length && hands.every(p => p.v <= 1), 'the hand against the lap stays with the arm, not on the knees');
  assert.equal(at(6, 0, 0), 's', 'what stood on the ground (a staff) reaches the floor');
  assert.equal(at(6, 0, 6 + seat - lap), 's', 'and is lifted with the torso');
  assert.equal(seated(map, { cap: 1 }).vox.size, seated(map, { cap: 1, seat: 0, lap: 0 }).vox.size, 'no lap: the whole frame as it stands');
}
{ // a seat as its sitter needs it: its top under the torso, its front edge, the room between the armrests
  const t = new VoxBuf(), fill = (u0, u1, v0, v1, z0, z1) => { for (let u = u0; u < u1; u++) for (let v = v0; v < v1; v++) for (let z = z0; z < z1; z++) t.put(u, v, z, 'w'); };
  fill(0, 20, 0, 12, 0, 6); fill(0, 3, 2, 10, 6, 9); fill(17, 20, 2, 10, 6, 9); fill(4, 16, 0, 2, 6, 14); fill(6, 14, 12, 14, 0, 2); // seat, armrests, back, a step before it
  assert.deepEqual(seatOf(t, 10, 5), { seat: 6, front: 9, span: [3, 17] });
  assert.equal(seatOf(t, 40, 5), null, 'nothing under the sitter');
}
{ // the Magos of every world on its throne (hall3d.js magosVox, the real art and the real throne): the art over the
  // legs sits on the seat, thighs lie on it up to the shins, the shins stand on the floor before the seat's front
  const hall = hallOf(0);
  let n = 0;
  for (const id of ['tier2', 'cyber', 'orbital', 'tower', 'vault', 'darwin']) {
    setTheme(id);
    const m = magosVox(hall), { seat, front } = m.seat, P = [...m.b.vox.values()], has = (u, v, z) => m.b.vox.has(vkey(u, v, z));
    assert.ok(seat >= 10 && front >= 10, `${id}: the throne has a seat under the Magos (${seat} high, ${front} to its front)`);
    const shins = P.filter(p => p.z === 0 && p.v >= front), us = [...new Set(shins.map(p => p.u))];
    assert.ok(us.length >= 6, `${id}: feet on the floor before the seat (${us.length} columns)`);
    const legs = us.filter(u => { const v = Math.min(...shins.filter(p => p.u === u).map(p => p.v)); for (let z = 0; z < seat; z++) if (!has(u, v, z) && !has(u, v + 1, z) && !has(u, v + 2, z)) return false; return true; });
    assert.ok(legs.length >= 6, `${id}: shins from the floor to the seat's height (${legs.length} columns)`);
    const lying = us.filter(u => { for (let v = 3; v < front; v++) if (!has(u, v, seat)) return false; return true; });
    assert.ok(lying.length >= 6, `${id}: thighs on the seat from the torso to its front (${lying.length} columns)`);
    assert.ok(!P.some(p => p.z < seat && p.v > 7 && p.v < front), `${id}: nothing of the Magos inside the seat's front`);
    n++;
  }
  assert.equal(n, 6);
  setTheme('tier2');
}
{ // seen from above (tilt): a frame's pixel lies along the line of sight, its front voxel higher than its back one, so
  // the art's top band is the figure's top and its face comes up; level (tilt 0) as before
  const map = ['aaaaa', 'aaaaa', 'aaXaa', 'aaaaa', 'aaaaa'], hi = (b, ch) => Math.max(...[...b.vox.values()].filter(p => p.c === ch && p.v > 0).map(p => p.z));
  assert.equal(hi(seated(map, { cap: 2, seat: 0 }), 'X'), 2, 'level: at its row');
  // a block seen from above: its top band (T) lies on its top face, across its depth, and stands nowhere in front
  const blk = ['TTTTTTT', 'TTTTTTT', 'aaaaaaa', 'aaaaaaa', 'aaaaaaa', 'aaaaaaa', 'aaaaaaa', 'aaaaaaa', 'aaaaaaa'];
  const B = seated(blk, { cap: 3, seat: 0, tilt: 0.5 }), mid = [...B.vox.values()].filter(p => p.u === 0), zTop = Math.max(...mid.map(p => p.z));
  const T = mid.filter(p => p.c === 'T');
  assert.ok(T.length >= 3 && T.every(p => p.z === zTop), 'the band lies on the top face');
  assert.ok(T.every(p => !B.vox.has(vkey(p.u, p.v, p.z + 1))), 'nothing over it');
  assert.ok(T.some(p => p.v < 0), 'back to the column back');
  assert.ok(mid.filter(p => p.v === 3).every(p => p.c === 'a'), 'the front is the face, not the band');
  // carved from four views seen from above: the band only on top (no T with a voxel over it), the front the face
  const head = ['..TTTTTTT..', '.TTTTTTTTT.', 'TTTTTTTTTTT', ...Array(9).fill('aaaaaaaaaaa')], H4 = { S: [head], N: [head], E: [head], W: [head] };
  const C = carve(H4, 0, 1, 1, 0.5), cs = [...C.vox.values()], Tc = cs.filter(p => p.c === 'T');
  assert.ok(Tc.length >= 10 && Tc.every(p => !C.vox.has(vkey(p.u, p.v, p.z + 1))), 'the band lies on top');
  const vf = Math.max(...cs.filter(p => p.u === 0).map(p => p.v));
  assert.ok(cs.filter(p => p.u === 0 && p.v === vf).every(p => p.c === 'a'), 'the front is the face');
  assert.ok(Math.max(...cs.map(p => p.z)) < Math.max(...[...carve(H4, 0, 1, 1, 0).vox.values()].map(p => p.z)), 'lower than seen level: no halo');
}
// ---- a figure carved level from its four views (the 3D view's scribes, adepts and watchman) ----
const line = (n, a, b, ch = 'a') => '.'.repeat(a) + ch.repeat(b - a + 1) + '.'.repeat(n - 1 - b);
const ends = (b, z, u = 0) => { const vs = [...b.vox.values()].filter(p => p.z === z && p.u === u).map(p => p.v); return [Math.min(...vs), Math.max(...vs)]; };
{ // deep as the profiles say, row by row, the front and the back each its own: E's row (the front on its right) and
  // W's (the front on its left) agree on a belly at the front of one row, a hump at the back of another
  const S = [...Array(6)].map(() => line(12, 2, 9)), prof = (belly, hump) => [...Array(6)].map((_, r) => (r === 2 ? belly : r === 3 ? hump : line(12, 3, 8)));
  const F = { S: [S], N: [S], E: [prof(line(12, 3, 10), line(12, 1, 8))], W: [prof(line(12, 1, 8), line(12, 3, 10))] }, b = carve(F, 0, 1, 1);
  const [back, front] = ends(b, 5), [bellyBack, belly] = ends(b, 3), [hump, humpFront] = ends(b, 2);
  assert.equal(front - back + 1, 6, "a plain row: the profile's 6 px deep");
  assert.deepEqual([belly - front, bellyBack - back], [2, 0], 'the belly: 2 further forward, the back where it was');
  assert.deepEqual([hump - back, humpFront - front], [-2, 0], 'the hump: 2 further back, the front where it was');
}
{ // the legs: feet the 39° art draws forward to the left stand under the hem's middle, forward as E draws them (W, that
  // draws them where E does, would have them behind: where the profiles disagree E alone is believed); a foot is no
  // deeper than it is wide, not a slab of the profile's depth; two feet, each whole
  const S = [0, 1, 2, 3].map(() => line(12, 2, 9)).concat(Array(2).fill('ff.ff.......')), prof = [0, 1, 2, 3].map(() => line(12, 3, 8)).concat(Array(2).fill(line(12, 6, 10, 'f')));
  const b = carve({ S: [S], N: [S.map(r => [...r].reverse().join(''))], E: [prof], W: [prof] }, 0, 1, 1), P = [...b.vox.values()], mean = (ps, k) => ps.reduce((a, p) => a + p[k], 0) / ps.length;
  const feet = P.filter(p => p.z < 2), body = P.filter(p => p.z >= 2), us = [...new Set(feet.map(p => p.u))].sort((a, c) => a - c);
  assert.ok(feet.every(p => p.c === 'f') && body.every(p => p.c === 'a'), 'each part its own art');
  assert.ok(Math.abs(mean(feet, 'u') - mean(body, 'u')) <= 0.5, `the feet under the body's middle (${mean(feet, 'u')} against ${mean(body, 'u')})`);
  assert.deepEqual(us, [-1, 0, 2, 3], 'two feet, 2 wide, 1 apart (the body: -3 to 4)');
  assert.ok(mean(feet, 'v') - mean(body, 'v') >= 1, `forward, as E draws them (${mean(feet, 'v') - mean(body, 'v')})`);
  for (const u of us) { const [v0, v1] = ends(b, 0, u); assert.ok(v1 - v0 + 1 <= Math.ceil(2 / DEPTH) && feet.filter(p => p.u === u && p.z === 0).length === v1 - v0 + 1, `the foot at ${u}: whole, ${v1 - v0 + 1} deep, the profile draws 5`); }
}
{ // the back from N. A true back view (mirrored: a bump on the front's right is on N's left) and a back drawn as the
  // front's twin (the watchman's lantern: on N's right too) both colour the bump's back with N's bump
  const S = [0, 1, 2, 3, 4, 5].map(r => line(8, 2, 7) + (r === 2 || r === 3 ? 'LL' : '..')), E = [...Array(6)].map(() => line(10, 2, 7));
  const mirrored = [0, 1, 2, 3, 4, 5].map(r => (r === 2 || r === 3 ? 'QQ' + line(8, 0, 5, 'n') : '..' + line(8, 0, 5, 'n')));
  const twin = [0, 1, 2, 3, 4, 5].map(r => line(8, 2, 7, 'n') + (r === 2 || r === 3 ? 'QQ' : '..'));
  for (const [tag, N] of [['mirrored', mirrored], ['twin', twin]]) {
    const b = carve({ S: [S], N: [N], E: [E], W: [E] }, 0, 1, 1), rear = (u, z) => [...b.vox.values()].filter(p => p.u === u && p.z === z).sort((p, q) => p.v - q.v)[0]?.c;
    const [bump] = [...b.vox.values()].filter(p => p.c === 'L').map(p => p.u).sort((p, q) => q - p);
    assert.equal(rear(bump - 1, 3), 'Q', `${tag}: the bump's back is N's bump`);
    assert.equal(rear(bump - 5, 3), 'n', `${tag}: the body's back is N's body`);
    assert.equal(rear(bump - 5, 0), 'n', `${tag}: a plain row`);
  }
}
{ // the shipped figures, every frame and rank: from the front the figure is the front view's ink, pixel for pixel (no
  // hole, no stray voxel), its feet on the floor
  let n = 0;
  for (const [name, B] of Object.entries({ SCRIBE39, ADEPT39, WATCH39 })) for (const [rank, F] of Object.entries({ base: B, ...B.rank })) F.S.forEach((S, i) => {
    const b = carve(F, i, 1, 1), P = [...b.vox.values()], h = S.length, tag = `${name} ${rank} ${i}`;
    const shown = [...Array(h)].map((_, r) => new Set(P.filter(p => p.z === h - 1 - r).map(p => p.u)).size), drawn = S.map(row => row.replace(/\./g, '').length);
    assert.deepEqual(shown, drawn, `${tag}: a voxel column a pixel of the front view, row by row`);
    assert.ok(P.every(p => p.z >= 0 && p.z < h && p.c), `${tag}: inside the frame's height, every voxel coloured`);
    n++;
  });
  assert.ok(n >= 21, `the frames carved: ${n}`);
}
// hull (the vista's landmarks, vista39): the visual hull of the drawn views, square-cornered. A voxel only where every
// given view inks its line of sight; each surface coloured from the view facing it, the top from the plan.
{
  // a 3 x 3 plan, 2 rows high: S all '2', E all '3', the plan without its north-east cell
  const F = { S: ['222', '222'], E: ['333', '333'], T: ['44.', '444', '444'] };
  const b = hull(F), at = new Map([...b.vox.values()].map(p => [`${p.u},${p.v},${p.z}`, p.c]));
  assert.equal(b.vox.size, 8 * 2, 'the plan twice: 16 voxels');
  for (const z of [0, 1]) for (const [u, v] of [[1, -1]]) assert.ok(!at.has(`${u},${v},${z}`), `no voxel at ${u},${v},${z}: the plan clears it`);
  assert.equal(at.get('0,1,0'), '2', 'a south face (+v) from S');
  assert.equal(at.get('1,1,0'), '2', 'the south-east corner: S first');
  assert.equal(at.get('0,0,1'), '4', 'a top cell with no side face: the plan');
  assert.equal([...hull({ S: ['2'], E: ['353'] }).vox.values()].find(p => p.v === 0)?.c, '5', 'a wall one voxel thick: its middle (east and west faces only) from E');
  // N and W absent: the mirrors of S and E; a column S leaves clear has no voxel
  const G = hull({ S: ['2.2', '222'], E: ['33', '33'] });
  assert.ok([...G.vox.values()].every(p => !(p.u === 0 && p.z === 1)), 'S clear at the top middle: no voxel there');
  assert.equal(G.vox.size, 2 * 2 + 3 * 2, 'S ink x E depth');
  // N given: it limits too (seen from -v: its right column is the -u side)
  const H = hull({ S: ['22', '22'], N: ['4.', '44'], E: ['33', '33'] });
  assert.ok(![...H.vox.values()].some(p => p.u === -1 && p.z === 1), 'N clear at its right (u -1) on top: no voxel there');
  assert.ok([...H.vox.values()].some(p => p.u === 0 && p.z === 1), 'its left (u 0) stands');
  assert.equal([...H.vox.values()].find(p => p.u === 0 && p.v === -1 && p.z === 0)?.c, '4', 'a north face (-v) from N');
}
console.log('vox3d ok');
