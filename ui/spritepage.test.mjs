// The sprite gallery ships with the app (sprites.html, opened by webguard.rs open_sprites): the app bundles ui/ alone
// (tauri.conf.json frontendDist), so every module the page loads, and every module those load, lives in ui/. The page's
// scripts are files (csp.test.mjs); the error handler runs before the module. An added theme's name reaches the page,
// so the page script builds elements, never HTML.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const UI = path.dirname(fileURLToPath(import.meta.url));
const read = f => fs.readFileSync(f, 'utf8');

// The static imports of a module: `import … from '…'` and bare `import '…'` (comments stripped first).
export const importsOf = src => [...src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
  .matchAll(/^\s*import\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/gm)].map(m => m[1]);

// Every module reachable from `entry`; throws on one outside `root` or missing.
export function graph(entry, root = UI) {
  const seen = new Set(), todo = [entry];
  while (todo.length) {
    const f = todo.pop();
    if (seen.has(f)) continue;
    const rel = path.relative(root, f);
    if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error(`outside ui/: ${f}`);
    if (!fs.existsSync(f)) throw new Error(`missing: ${f}`);
    seen.add(f);
    for (const s of importsOf(read(f))) {
      if (!s.startsWith('.')) throw new Error(`${path.basename(f)}: a bare import the app cannot resolve: ${s}`);
      todo.push(path.resolve(path.dirname(f), s));
    }
  }
  return seen;
}

const page = read(path.join(UI, 'sprites.html'));
const srcs = [...page.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m => m[1]);
assert.deepEqual(srcs, ['spriteboot.js', 'spriteview.js'], 'the error handler, then the viewer');
assert.match(page, /<script type="module" src="spriteview.js">/);

const mods = graph(path.join(UI, 'spriteview.js'));
for (const m of ['spritecatalog.js', 'sprites.js', 'theme.js', 'themes.js']) assert.ok(mods.has(path.join(UI, m)), `the viewer loads ${m}`);

// The gate itself: a module reaching out of ui/ (as the viewer did when it lived in tools/) fails.
const tmp = fs.mkdtempSync(path.join(UI, '.spritepage-'));
try {
  fs.writeFileSync(path.join(tmp, 'a.js'), "import { catalog } from '../../tools/sprite_sheet.mjs';\n");
  assert.throws(() => graph(path.join(tmp, 'a.js')), /outside ui/);
  fs.writeFileSync(path.join(tmp, 'b.js'), "// import x from '../../nowhere.js';\nimport './gone.js';\n");
  assert.throws(() => graph(path.join(tmp, 'b.js')), /missing/);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

const view = read(path.join(UI, 'spriteview.js'));
assert.doesNotMatch(view, /\.innerHTML\s*=|insertAdjacentHTML|outerHTML\s*=/, 'an added theme names a column: build elements, not HTML');
console.log('spritepage: ok');
