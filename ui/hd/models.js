// The HD view's art, read once: the models (tools/hd_art/kit.py write) and the texture layers (tools/hd_art/tex.py).
import * as THREE from './three.js';
import { gunzip } from './worlds.js';

const ART = new URL('./art/', import.meta.url);
const get = async (name, as) => { const r = await fetch(new URL(name, ART)); if (!r.ok) throw new Error(`${name}: ${r.status}`); return r[as](); };
const image = name => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`${name}: not read`)); i.src = new URL(name, ART); });

// kit.py's layers, then the walls' blocks and the floor's flags (tex.py slabs); 'screen' has no picture (material.js draws it)
export const LAYER = { stone: 0, wood: 1, metal: 2, cloth: 3, leather: 4, parch: 5, smooth: 6, screen: 7, block: 8, flag: 9 };
const SIZE = 512;

// One mesh in the shape every HD material reads. V: [{ p, n, uv, c: [r, g, b, ao], x: [glow, tint], l }] is boxes.js'.
export function geometry(nv, a, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.n, 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(a.uv, 2)); g.setAttribute('aCol', new THREE.BufferAttribute(a.c, 4, true));
  g.setAttribute('aExt', new THREE.BufferAttribute(a.x, 4, true)); g.setAttribute('aPart', new THREE.BufferAttribute(a.q, 4, true));
  g.setAttribute('aLayer', new THREE.BufferAttribute(a.l, 1)); g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}
// paint: changes a mesh's colours in place (worlds.js rehued); but: the pieces left out, another set draws them
export function unpack(head, bin, paint, but = {}) {
  const out = {}, S = head.stride;
  for (const [name, m] of Object.entries(head.models)) {
    if (Object.hasOwn(but, name)) continue;
    out[name] = { box: m.box, lods: m.lods.map(L => {
      const n = L.nv, i16 = new Int16Array(bin, L.v, n * S / 2), i8 = new Int8Array(bin, L.v, n * S), u8 = new Uint8Array(bin, L.v, n * S);
      const a = { p: new Float32Array(3 * n), n: new Int8Array(3 * n), uv: new Float32Array(2 * n), c: new Uint8Array(4 * n), x: new Uint8Array(4 * n), q: new Uint8Array(4 * n), l: new Float32Array(n) };
      for (let k = 0; k < n; k++) {
        const h = k * S / 2, b = k * S;
        for (let j = 0; j < 3; j++) { a.p[3 * k + j] = i16[h + j] / 128; a.n[3 * k + j] = i8[b + 8 + j]; }
        a.l[k] = i16[h + 3];
        for (let j = 0; j < 2; j++) a.uv[2 * k + j] = i16[h + 6 + j] / 1024;
        for (let j = 0; j < 4; j++) { a.c[4 * k + j] = u8[b + 16 + j]; a.x[4 * k + j] = u8[b + 20 + j]; a.q[4 * k + j] = u8[b + 24 + j]; }
      }
      paint?.(a.c); return geometry(n, a, new (L.w === 4 ? Uint32Array : Uint16Array)(bin.slice(L.i, L.i + L.ni * L.w)));
    }) };
    if (Number.isFinite(head.shoulder?.[name])) out[name].arm = head.shoulder[name]; // where its arms turn (instances.js)
  }
  return out;
}

export async function loadArt(aniso, models = 'models', anime = false) { // models: another build of them (tools/hd_models.html ?art=); anime: the drawn ones laid over them
  const names = Object.keys(LAYER), pics = names.flatMap(n => (n === 'screen' ? [] : [`${n}_c.jpg`, `${n}_n.jpg`]));
  const pack = n => Promise.all([get(`${n}.json`, 'json'), get(`${n}.bin`, 'arrayBuffer').then(b => gunzip(b))]), drawn = anime ? pack('../anime/models').catch(e => { console.warn('the 3D Anime models', e); return null; }) : null; // without them: the HD ones, in the anime pen
  const [head, bin, glass, ...imgs] = await Promise.all([get(`${models}.json`, 'json'), get(`${models}.bin`, 'arrayBuffer').then(b => gunzip(b)), image('glass.jpg'), ...pics.map(image)]);
  const c = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE }), g = c.getContext('2d', { willReadFrequently: true });
  g.setTransform(1, 0, 0, -1, 0, SIZE); // the first row of a texture is its foot
  const stack = (sfx, srgb) => {
    const d = new Uint8Array(4 * SIZE * SIZE * names.length).fill(128);
    for (const n of names) { const i = pics.indexOf(`${n}_${sfx}.jpg`); if (i < 0) continue; g.drawImage(imgs[i], 0, 0, SIZE, SIZE); d.set(g.getImageData(0, 0, SIZE, SIZE).data, 4 * SIZE * SIZE * LAYER[n]); }
    const t = new THREE.DataArrayTexture(d, SIZE, SIZE, names.length);
    Object.assign(t, { colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: aniso, needsUpdate: true });
    return t;
  };
  const gt = new THREE.Texture(glass); gt.colorSpace = THREE.SRGBColorSpace; gt.needsUpdate = true;
  const over = await drawn; return { models: over ? { ...unpack(head, bin, null, over[0].models), ...unpack(...over) } : unpack(head, bin), colour: stack('c', true), relief: stack('n', false), glass: gt };
}
