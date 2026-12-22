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
