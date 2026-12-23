// The CSS animations that never end (hall.css pulse, doze; panels.css flicker) are declared paused and moved here, with the hall's own frames:
// left to run, one alone has the whole window composited at the screen's rate (60 a second or more), over a hall drawn at
// 12 or 30. Same motion, no picture of their own.
const NAMES = new Set(['pulse', 'doze', 'flicker']);

// once a drawn frame, dt s after the last one
export function stepCss(dt, doc = document) {
  for (const a of doc.getAnimations?.() ?? []) if (NAMES.has(a.animationName)) a.currentTime = (a.currentTime ?? 0) + dt * 1000;
}
