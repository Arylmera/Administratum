// The frame counter (Settings > System > Performance): how many frames the hall drew over the last second, in any view.
const SPAN = 1000, EVERY = 500; // ms: what it averages over, how often the number changes

// tick(now, idle) once a drawn frame -> the text to show, or null while the last one stands
export function makeMeter() {
  let at = [], said = -Infinity;
  return {
    reset() { at = []; said = -Infinity; },
    tick(now, idle) {
      if (at.length && now - at.at(-1) > SPAN) at = []; // it was paused: that gap is no frame rate
      at.push(now); while (now - at[0] > SPAN) at.shift();
      if (now - said < EVERY || at.length < 2) return null;
      said = now;
      return `${Math.round((at.length - 1) * 1000 / (now - at[0]))} fps${idle ? ' · idle' : ''}`;
    },
  };
}

// The graphics card's load beside it (gpu.rs), where the machine tells: one reading jumps about, so the mean of the last few
const READINGS = 5;
export function makeLoad() {
  let last = [];
  return {
    reset() { last = []; },
    add(percent) { last = [...last, percent].slice(-READINGS); },
    text: () => (last.length ? ` · GPU ${Math.round(last.reduce((a, b) => a + b, 0) / last.length)} %` : ''),
  };
}

// Whether to ask the card again: one reading can be missed (a card just woken, a file busy), so only a few missed in a row
// say that this machine has none to tell. heard(p) -> told: a reading; over: nothing more to ask, until reset()
const MISSES = 3;
export function makeAsk() {
  let missed = 0;
  return {
    reset() { missed = 0; },
    heard(p) { missed = p == null ? missed + 1 : 0; return { told: p != null, over: missed >= MISSES }; },
  };
}
