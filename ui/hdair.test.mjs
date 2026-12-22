// The day through the HD view's windows (hd/air.js): the lit air stands between the glass and its picture on the floor,
// the same corners at both ends, for every window's shape and wall; none by night, none from a wall out of sight.
import assert from 'node:assert/strict';
import * as THREE from './hd/three.js';
import { makeAir, paneBox, SLOPE } from './hd/air.js';

const near = (a, b, m) => a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) < 0.02, `${m}: ${a.map(n => n.toFixed(2))} against ${b.map(n => n.toFixed(2))}`));
const W = 300, D = 200, glass = [ // hd/room.js: a window's own axes stand at u, y, v, turned by rot
  { wall: 'north', u: 100, y: 16, v: 0, rot: 0, sy: 0.92 }, { wall: 'south', u: 100, y: 16, v: D, rot: Math.PI, sy: 0.92 },
  { wall: 'west', u: 0, y: 16, v: 100, rot: Math.PI / 2, sy: 0.92 }, { wall: 'east', u: W, y: 16, v: 60, rot: -Math.PI / 2, sy: 0.92 }];
for (const S of [{}, { kind: 'sky', shape: 'rect', w: 26, y0: 8, y1: 88 }, { kind: 'plain', shape: 'round', w: 40, y0: 20, y1: 80 }]) {
  const tag = S.shape ?? 'arch', scene = new THREE.Scene(), air = makeAir(scene, { uNight: { value: 0 } }, new THREE.Texture());
  air.room({ glass }, S);
  const lit = scene.children.filter(o => o.material?.uniforms?.pane), shafts = lit.find(o => o.isInstancedMesh), floor = lit.find(o => !o.isInstancedMesh);
  assert.ok(shafts && floor, `${tag}: the lit air and its picture`);
  const [x0, x1, y0, y1] = paneBox(S), pane = scene.children.find(o => o.material?.uniforms?.power && o.isInstancedMesh).geometry; pane.computeBoundingBox();
  near([pane.boundingBox.min.x, pane.boundingBox.max.x, pane.boundingBox.max.y], [x0, x1, tag === 'round' ? 70 : y1], `${tag}: the glass drawn fills the glass the light crosses`);
  air.beams(glass, 1, 0, () => true); assert.equal(shafts.count, 4); assert.ok(shafts.visible);
  const p = shafts.geometry.attributes.position, m = new THREE.Matrix4(), at = i => new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m).toArray(), F = floor.geometry.attributes.position;
  glass.forEach((w, k) => {
    shafts.getMatrixAt(k, m); const feet = [3, 7, 6, 2].map(at), top = [0, 4].map(at); // left near, right near, right far, left far
    feet.forEach((q, i) => { near([q[1]], [0], `${tag} ${w.wall}: its foot on the floor`); near([q[0], q[2]], [F.getX(4 * k + i), F.getZ(4 * k + i)], `${tag} ${w.wall}: its picture at its foot`); });
    for (const q of feet) assert.ok(q[0] > 0 && q[0] < W && q[2] > 0 && q[2] < D, `${tag} ${w.wall}: it falls into the hall`);
    for (const q of top) near([q[1]], [16 + y0 * 0.92], `${tag} ${w.wall}: from the glass's foot`);
  });
  air.names([[1, 2, 3, 4], [5, 6, 7, 8]]); { const u = floor.material.uniforms; assert.equal(u.named.value, 2); near(u.names.value[1].toArray(), [5, 6, 7, 8], 'the names the light spares'); air.names(Array(99).fill([0, 0, 1, 1])); assert.equal(u.named.value, u.names.value.length, 'no more than it holds'); air.names([]); assert.equal(u.named.value, 0); }
  near([p.getZ(2) - p.getZ(3)], [(y1 - y0) * SLOPE], `${tag}: the picture as long as the sun is low`);
  air.beams(glass, 1, 0, w => w === 'west'); assert.equal(shafts.count, 1, `${tag}: a wall out of sight throws none`);
  air.beams(glass, 0, 0, () => true); assert.ok(!shafts.visible, `${tag}: none by night`);
}
console.log('hdair: ok');
