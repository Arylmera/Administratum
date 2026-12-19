// The 3D view's hall (hall3d.js): its floor painting, its light and its floor edge. Plan:
// docs/superpowers/plans/2026-12-19-vista-r3-light.md.
import assert from 'node:assert/strict';

globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }) };
const { setTheme, T } = await import('./theme.js');
await import('./themes.js');
const { loadAllArt } = await import('./sprites.js');
await loadAllArt();
setTheme('tier2');
const { setHallPlan } = await import('./hallplan.js');
const { hallOf, WALL } = await import('./layout.js');
const { ID } = await import('./isohall.js');
const H3 = await import('./hall3d.js');

// ---- the floors (B3): a strip (the rooms plan's Sanctum carpet, the open plan's channels and sills) over its floor ----
// Every texel a strip covers is painted as the strips alone paint it (their own order kept where they cross) (the 39° view lays a strip over its floor), in
// both plans. The rooms plan's sanctum strip is the carpet the review found missing.
for (const plan of ['rooms', 'open']) {
  setHallPlan(plan);
  const hall = hallOf(plan === 'rooms' ? 12 : 2), floors = H3.roomOf(hall).b.floors, U = 2 * hall.w, V = 2 * (hall.h - WALL);
  const strips = floors.filter(f => f.id === ID.strip);
  assert.ok(strips.length >= 1, `${plan}: the plan has strips (${strips.length})`);
  assert.ok(floors.some(f => f.id === ID.floor), `${plan}: and floors under them`);
  const all = H3.floorPixels(floors, U, V, T.px), own = H3.floorPixels(strips, U, V, T.px); // the strips alone, in their own order
  let n = 0, bad = 0;
  for (let i = 0; i < own.length; i += 4) {
    if (!own[i + 3]) continue;
    n++; if (own[i] !== all[i] || own[i + 1] !== all[i + 1] || own[i + 2] !== all[i + 2]) bad++;
  }
  assert.ok(n > 1000, `${plan}: the strips cover texels (${n})`);
  assert.equal(bad, 0, `${plan}: every strip texel shows the strip, not the floor under it (${bad} of ${n} wrong)`);
}
setHallPlan('open');

console.log('hall3d: ok');
