// The panel's banner (orca-plugin/assets/banner.png) is what tools/orca_banner.mjs draws from the app's current art
// and palette: an art change that moves it fails here until the banner is drawn again
// (`node tools/orca_banner.mjs`). Plain node, no Orca needed.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'adm-banner-'));
try {
  const out = join(dir, 'banner.png');
  execFileSync(process.execPath, [join(root, 'tools', 'orca_banner.mjs'), '--out', out], { cwd: root, stdio: 'pipe' });
  const drawn = readFileSync(out), committed = readFileSync(join(root, 'orca-plugin', 'assets', 'banner.png'));
  assert.ok(drawn.length > 1000, 'a real image was drawn');
  assert.ok(drawn.equals(committed), 'orca-plugin/assets/banner.png is stale: run node tools/orca_banner.mjs');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log('orca-plugin banner: ok');
