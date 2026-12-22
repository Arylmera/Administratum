// The painted sky of the 3D Anime view (vista.js), drawn once a frame into a picture of its own the size of the view. What the hall
// shows of the sky, behind it, through a window or in the mist round it, is read there: one program alone holds a world's painting, so
// another world compiles that one and no other (each held it once: up to 18 s to change theme).
import * as THREE from './three.js';
import { SKY_AT } from './material.js';

// what stands for SKY_AT in the hall's own shaders: they only look along the eye's rays, so the sky there is the pixel behind
export const BEHIND = SKY_AT.replace('vec3 skyAt(vec3 n)', () => 'uniform sampler2D tSky; uniform vec2 uSkyPx;\nvec3 skyAt(vec3 n) { return texture2D(tSky, gl_FragCoord.xy / uSkyPx).rgb; }\nvec3 skyWas(vec3 n)');

// shared: the hall's uniforms (material.js makeShared), given tSky and uSkyPx here: before any material is made of them
export function makeBackdrop(renderer, shared) {
  const picture = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), scene = new THREE.Scene();
  shared.tSky = { value: picture.texture }; shared.uSkyPx = { value: new THREE.Vector2(1, 1) };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: shared,
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position.z = 0.; }' })); mesh.frustumCulled = false; scene.add(mesh);
  return {
    paint(glsl) { mesh.material.fragmentShader = `${glsl} varying vec3 d; void main() { gl_FragColor = vec4(skyAt(normalize(d)), 1.); }`; mesh.material.needsUpdate = true; },
    draw(cam, W, H) { if (picture.width !== W || picture.height !== H) { picture.setSize(W, H); shared.uSkyPx.value.set(W, H); } renderer.setRenderTarget(picture); renderer.render(scene, cam); },
  };
}
