// What metal mirrors in the HD view: a dim nave with candle rows, a window and a screen, in the world's own
// lights (look.js light: fire, green). -> [by night, by day]
import * as THREE from './three.js';

export function makeMirrors(renderer, { fire, green }) {
  const pm = new THREE.PMREMGenerator(renderer), one = day => {
    const s = new THREE.Scene(), box = (x, y, z, w, h, d, c, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
    box(0, 0, 0, 40, 22, 40, day ? [0.34, 0.3, 0.26] : [0.055, 0.05, 0.055], 1); box(0, 10.9, 0, 39, 0.1, 39, day ? [0.8, 0.85, 1] : [0.1, 0.13, 0.24], 1); box(0, -10.9, 0, 39, 0.1, 39, [0.09, 0.06, 0.045], 1);
    for (let k = -3; k <= 3; k++) { box(k * 5, -2, -18, 1, 1.4, 0.2, fire, 9); box(-18, -2, k * 5, 0.2, 1.4, 1, fire, 9); box(18, 3, k * 5, 0.2, 6, 1.6, day ? [1, 0.9, 0.75] : [0.25, 0.35, 0.7], day ? 5 : 1.6); box(k * 5, 3, 18, 1.6, 6, 0.2, day ? [1, 0.9, 0.75] : [0.25, 0.35, 0.7], day ? 5 : 1.2); }
    box(8, -3, -17, 4, 3, 0.2, green, 2.4); const t = pm.fromScene(s, 0.03); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return t;
  };
  const both = [one(false), one(true)]; pm.dispose(); return both;
}
