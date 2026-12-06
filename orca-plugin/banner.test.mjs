// The panel's banners (orca-plugin/assets/banners/<theme>.png, O11): one per built-in theme, each what
// tools/orca_banner.mjs draws from the app's current art and palette, each shipped in the bundle, and the plugin's
// list (BANNERS) is ui/theme.js's THEMES. An art change that moves a banner fails here until they are drawn again
// (`node tools/orca_banner.mjs`). Plain node, no Orca needed.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEMES } from '../ui/theme.js';
import '../ui/themes.js';
import { BANNERS, banner } from './src/panelview.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const committed = join(root, 'orca-plugin', 'assets', 'banners');

assert.deepEqual(BANNERS, Object.keys(THEMES), 'panelview.mjs BANNERS is ui/theme.js THEMES, in order');
assert.deepEqual(readdirSync(committed).sort(), BANNERS.map((id) => `${id}.png`).sort(), 'one banner per theme, no other file');
assert.equal(banner('xenos'), 'assets/banners/xenos.png');
assert.equal(banner('some-pack'), 'assets/banners/tier2.png', 'a theme pack gets the default');
assert.equal(banner(null), 'assets/banners/tier2.png');

const shipped = Object.values(JSON.parse(readFileSync(join(root, 'src-tauri', 'tauri.conf.json'), 'utf8')).bundle.resources);
for (const id of BANNERS) assert.ok(shipped.includes(`orca-plugin/assets/banners/${id}.png`), `the bundle ships the ${id} banner`);

const dir = mkdtempSync(join(tmpdir(), 'adm-banner-'));
try {
  execFileSync(process.execPath, [join(root, 'tools', 'orca_banner.mjs'), '--out', dir], { cwd: root, stdio: 'pipe' });
  for (const id of BANNERS) {
    const drawn = readFileSync(join(dir, `${id}.png`));
    assert.ok(drawn.length > 1000, `a real ${id} image was drawn`);
    assert.ok(drawn.equals(readFileSync(join(committed, `${id}.png`))), `the ${id} banner is stale: run node tools/orca_banner.mjs`);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log('orca-plugin banner: ok');
