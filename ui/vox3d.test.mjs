// The 3D view's voxels (vox3d.js): a buffer's cells and their greedy mesh.
import assert from 'node:assert/strict';
import { VoxBuf, meshOf, vkey, halfOf, standOff, reliefOf, cableInto, ink, seated, carve } from './vox3d.js';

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
{ // a seated figure: centred, its front the art, its back the robe, its legs (under the seat) brought forward
  const map = ['.aaa.', 'aaaaa', 'aaaaa', 'aaaaa', '.b.b.'], b = seated(map, { cap: 1, seat: 1, legs: 5, back: 'r' });
  const at = (u, v, z) => b.vox.get(vkey(u, v, z))?.c;
  assert.equal(at(0, 1, 2), 'a', 'front: the art');
  assert.equal(at(0, -1, 2), 'r', 'back: the robe');
  assert.equal(at(-1, 5, 0), 'b', 'a leg before the seat');
  assert.equal(at(-1, 0, 0), undefined, 'not under the torso');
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
console.log('vox3d ok');
