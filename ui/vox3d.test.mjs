// The 3D view's voxels (vox3d.js): a buffer's cells and their greedy mesh.
import assert from 'node:assert/strict';
import { VoxBuf, meshOf } from './vox3d.js';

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
  assert.equal(b.vox.get('0,0,0').c, 'front');
}
console.log('vox3d ok');
