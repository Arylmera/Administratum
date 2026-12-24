// When the hall draws: at the rate asked for, whatever the screen's. At rest it sleeps until the next frame is nearly due
// instead of looking at every frame of the screen (60 to 144 a second, to draw 12). Pure: app.js gives the clock.
const LONG = 250; // ms: more than a frame at the lowest rate (6 fps); a longer gap is a stop, not time to catch up
const EARLY = 0.004; // s: a frame this near is drawn now
const VSYNC = 16; // ms: awake this long before it is due, for the screen's own frame to fall in time
const NAP = 4; // ms: a shorter one is not worth a timer

export function makePace() {
  let acc = 0;
  return {
    reset() { acc = 0; },
    hurry() { acc = 1; }, // the next look draws
    add(ms) { acc += Math.min(LONG, ms) / 1000; },
    // Keep the remainder (a 60 Hz pair of 16.6 ms vsyncs counts as one 1/30 step, not three), backlog capped at a step.
    due(step) { if (acc < step - EARLY) return false; acc = Math.min(acc - step, step); return true; },
    rest: step => (step - EARLY - acc) * 1000 - VSYNC, // ms nobody needs to look
  };
}

// tick(now) -> ms to sleep (none: the screen's next frame), or null: stopped until start(). A tick that throws is looked at again.
export function makeLoop({ tick, raf, later, drop }) {
  let nap = null;
  const next = () => { nap = null; raf(frame); };
  function frame(now) {
    let ms = 0;
    try { ms = tick(now); } finally { if (ms !== null) { if (ms >= NAP) nap = later(next, ms); else raf(frame); } }
  }
  return { start: next, nudge() { if (nap !== null) { drop(nap); next(); } } };
}
