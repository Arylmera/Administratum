// The HD view's three.js: the parts ui/hd/ uses, bundled and minified in ui/hd/three.js, with its licence beside it.
//   node tools/hd_vendor.mjs <a folder whose node_modules has three and rolldown>
// Run again to change version or add a name; ui/hdview.test.mjs checks what the page's security policy needs of it.
import { createRequire } from 'node:module';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const from = process.argv[2]; if (!from) { console.error('usage: node tools/hd_vendor.mjs <folder with node_modules/three and rolldown>'); process.exit(2); }
const need = createRequire(join(resolve(from), 'package.json')), three = join(resolve(from), 'node_modules/three'), { rolldown } = await import(pathToFileURL(need.resolve('rolldown')));
const NAMES = `WebGLRenderer Scene PerspectiveCamera OrthographicCamera Camera Mesh InstancedMesh Points BufferGeometry BufferAttribute InstancedBufferAttribute PlaneGeometry SphereGeometry BoxGeometry
  MeshStandardMaterial MeshBasicMaterial MeshDepthMaterial ShaderMaterial DataArrayTexture CanvasTexture Texture PMREMGenerator DirectionalLight HemisphereLight FogExp2 Color Vector2 Vector3 Vector4 Matrix4
  WebGLRenderTarget HalfFloatType UnsignedByteType RGBAFormat SRGBColorSpace NoColorSpace LinearSRGBColorSpace LinearFilter LinearMipmapLinearFilter NearestFilter RepeatWrapping ClampToEdgeWrapping PCFShadowMap NoToneMapping
  AdditiveBlending NormalBlending CustomBlending OneFactor OneMinusSrcAlphaFactor DoubleSide BackSide FrontSide DynamicDrawUsage RGBADepthPacking REVISION`.split(/\s+/);
const dir = fileURLToPath(new URL('../ui/hd/', import.meta.url)), entry = join(dir, 'three.entry.tmp.js');
mkdirSync(dir, { recursive: true });
writeFileSync(entry, `export { ${NAMES.join(', ')} } from 'three';\n`);
try {
  const b = await rolldown({ input: entry, resolve: { alias: { three: join(three, 'src/Three.js') } } });
  const { output: [o] } = await b.generate({ format: 'esm', minify: true }), v = JSON.parse(readFileSync(join(three, 'package.json'), 'utf8')).version;
  writeFileSync(join(dir, 'three.js'), `/* three.js ${v}, https://github.com/mrdoob/three.js, (c) 2010-2026 three.js authors, MIT (LICENSE-three.txt). Modified: a bundle of the parts used here, made by tools/hd_vendor.mjs. */\n${o.code}`);
  copyFileSync(join(three, 'LICENSE'), join(dir, 'LICENSE-three.txt'));
  console.log(`three ${v}: ${(o.code.length / 1e6).toFixed(2)} MB`);
} finally { rmSync(entry, { force: true }); }
