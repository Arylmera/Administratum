// "Find the best settings" (Settings > Appearance > View and size), the search alone: no DOM, no clock of its own. The
// looks are tried from the finest to the lightest on the machine itself, the first one it carries is proposed. Drawn by
// ui/tunepanel.js, fed by app.js's frame loop, which draws `trial` in place of the saved choices: nothing is saved here.
export const TARGET = 70; // %: the graphics card's load a look must stay under, a third left to the rest of the machine
const NEAR = 0.9; // of the frame rate asked for: reached
// ms: a look settles before it is measured (amdgpu's figure takes some 4 s to follow), then is measured; and the same
// with the hall not drawn, first, for what the other apps take
const SETTLE = 4000, MEASURE = 4000, REST = 5500;
const GAP = 1000; // ms without a frame: the window was hidden, the step starts again

const LOOKS = [['high', 'full'], ['high', 'light'], ['medium', 'full'], ['medium', 'light'], ['low', 'light']];
// at 60, the lightest look gives way to 30 frames of the better ones
export const ladder = fps => (fps === 60
  ? [...LOOKS.slice(0, 4).map(l => [...l, 60]), ['medium', 'light', 30], ['low', 'light', 30]]
  : LOOKS.map(l => [...l, 30])).map(([quality, smooth, rate]) => ({ quality, smooth, fps: rate }));

const mean = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
export const carries = (r, look) => r.gpu <= TARGET && r.fps >= look.fps * NEAR;

// tick(now): once a drawn frame. read(percent): the card's load; a step without one goes on until it comes. trial: what to draw now
// ({ blank: true } the hall left as it stands), or null once done.
export function makeTuner(fps) {
  const looks = ladder(fps), results = [];
  const total = REST + looks.length * (SETTLE + MEASURE);
  let at = -1, from = null, last = null, frames = 0, loads = [], others = null, best = null, done = false;
  const next = now => { at++; from = now; frames = 0; loads = []; };
  return {
    looks, results,
    get at() { return at; }, // the look being tried; -1: the rest of the machine
    get done() { return done; },
    get others() { return others; },
    get best() { return best; }, // the look proposed: the first one carried, or the lightest
    get carried() { return !!best && carries(results.at(-1), best); },
    get trial() { return done ? null : at < 0 ? { blank: true, fps: 30 } : looks[at]; },
    progress: now => (done ? 1 : Math.min(1, ((at < 0 ? 0 : REST + at * (SETTLE + MEASURE)) + (from == null ? 0 : now - from)) / total)),
    read(p) { if (!done && last != null && last - from >= SETTLE) loads.push(p); },
    // -> true when a step ended
    tick(now) {
      if (done) return false;
      if (from == null || now - last > GAP) { from = last = now; frames = 0; loads = []; return false; }
      last = now;
      const t = now - from;
      if (at < 0) {
        if (t < REST || !loads.length) return false;
        others = mean(loads); next(now);
        return true;
      }
      if (t >= SETTLE) frames++;
      if (t < SETTLE + MEASURE || !loads.length) return false;
      results.push({ gpu: mean(loads), fps: Math.round((frames - 1) * 1000 / (t - SETTLE)) });
      if (carries(results.at(-1), looks[at]) || at === looks.length - 1) { best = looks[at]; done = true; } else next(now);
      return true;
    },
  };
}
