// The panel's poll (spec docs/superpowers/specs/2026-12-06-orca-panel-design.md, D20, F54): one request at a time, a
// timer only after the answer, a newer request always wins over an older one, and one failed answer does not wipe
// the panel. Plain JavaScript with injected effects: `node orca-plugin/panelpoll.test.mjs` checks it in CI.

export const POLL_MS = 2000;
/** An `ok` panel turns `offline` only after this many failed answers in a row. */
export const FAILURES = 2;

/**
 * deps: { request() -> Promise<answer>, onAnswer(answer), setTimeout, clearTimeout }.
 * Returns { start(), now() (ask at once, e.g. after a failed focus), stop() }.
 */
export function createPoller(deps) {
  let timer = null;
  let seq = 0;
  let stopped = false;
  let shown = null;
  let failures = 0;

  async function tick() {
    const mine = ++seq;
    deps.clearTimeout(timer);
    timer = null;
    let answer;
    try {
      answer = await deps.request();
    } catch {
      answer = { state: 'offline' };
    }
    if (stopped || mine !== seq) return; // a newer request owns the panel and the timer
    if (answer?.state === 'offline') {
      failures += 1;
      if (shown?.state === 'ok' && failures < FAILURES) answer = null; // keep what is shown for now
    } else {
      failures = 0;
    }
    if (answer) {
      shown = answer;
      deps.onAnswer(answer);
    }
    timer = deps.setTimeout(tick, POLL_MS);
  }

  return {
    start: () => { void tick(); },
    now: () => { if (!stopped) void tick(); },
    stop: () => { stopped = true; deps.clearTimeout(timer); timer = null; },
  };
}
