// The HD view's door (docs/superpowers/specs/2026-12-22-hd-view-design.md): which worlds have HD art, its settings, and
// the view itself, loaded on first use only: three.js and the models cost nothing to who never opens it.
export { hasHD } from './worlds.js';
export const FPS_CHOICES = [30, 60], QUALITIES = ['low', 'medium', 'high'];
export const hdFpsOf = v => (FPS_CHOICES.includes(+v) ? +v : 30);
export const hdQualityOf = v => (QUALITIES.includes(v) ? v : 'medium');
// the edges: 'full', four samples a pixel (none at low quality); 'light', the finished picture's steps smoothed, for far less, at any quality
export const SMOOTHINGS = ['full', 'light'], hdSmoothOf = v => (SMOOTHINGS.includes(v) ? v : 'full');

// -> the view (hall3d.js makeHall3D's shape, with dispose), or null: no WebGL2, a missing file, a shader refused.
export async function loadHD(canvas, opts) {
  try {
    const { makeHallHD } = await import('./hall.js');
    return await makeHallHD(canvas, opts);
  } catch (e) { console.warn('hd view', e); return null; }
}

// A frame it could not draw -> what gives way: 'hd', the anime style alone (a shader refused in it: e.anime, hall.js; or anything
// it throws in a world the app ships); 'world', this pack's world alone, drawn in 3D from now on; '3d', the whole view.
export const drawFailed = (e, anime, pack) => (e.anime || (anime && !pack) ? 'hd' : pack ? 'world' : '3d');

// When the view is made and freed. want(style), 'hd' or 'anime': loaded once in that style (the other one's is freed first), `ready` when it can draw; want(false): freed, a load still
// under way freed as it lands. A failed load, a draw that throws (fail('3d')) or a graphics context lost for good
// (fail('39')) end it until the app restarts: `failed` names the view to go to, once.
export function makeSwitch({ load, ready, failed }) {
  let view = null, state = 'off', turn = 0; // state: 'off', 'dead' or the style asked for
  const free = () => { turn++; const v = view; view = null; v?.dispose(); };
  const self = {
    get view() { return view; }, get dead() { return state === 'dead'; },
    want(on) {
      const to = on || 'off'; if (state === 'dead' || to === state) return;
      if (state !== 'off') free(); state = to; if (!on) return; const mine = ++turn;
      load(() => { if (mine === turn) self.fail('39', 'its graphics context was lost'); }).then(v => {
        if (mine !== turn) { v?.dispose(); return; }
        if (v) { view = v; ready(); } else self.fail('3d', 'not loaded');
      });
    },
    fail(to, why) { if (state === 'dead') return; state = 'dead'; free(); failed(to, why); },
  };
  return self;
}
