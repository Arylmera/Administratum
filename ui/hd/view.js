// The HD view's door (docs/superpowers/specs/2026-12-22-hd-view-design.md): which worlds have HD art, its settings, and
// the view itself, loaded on first use only: three.js and the models cost nothing to who never opens it.
const WORLDS = ['tier2'];
export const hasHD = id => WORLDS.includes(id);
export const FPS_CHOICES = [30, 60], QUALITIES = ['low', 'medium', 'high'];
export const hdFpsOf = v => (FPS_CHOICES.includes(+v) ? +v : 30);
export const hdQualityOf = v => (QUALITIES.includes(v) ? v : 'medium');

// -> the view (hall3d.js makeHall3D's shape), or null: no WebGL2, a missing file, a shader refused. The caller draws
// the 3D view then.
export async function loadHD(canvas, opts) {
  try {
    const { makeHallHD } = await import('./hall.js');
    return await makeHallHD(canvas, opts);
  } catch (e) { console.warn('hd view', e); return null; }
}
