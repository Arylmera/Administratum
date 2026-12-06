// The panel's own state around its buttons (spec docs/superpowers/specs/2026-12-06-orca-panel-actions-design.md): the
// Vigil's confirm (D29), the button whose act runs (D33) and the line of a failed act. It lives here, apart from the
// DOM, and feeds view() (panelview.mjs), so a redraw keeps it and its end redraws. Plain JavaScript with injected
// effects: `node orca-plugin/panelacts.test.mjs` checks it in CI.

/** The second click of the Vigil's arm must come within this long. */
export const CONFIRM_MS = 5000;
/** A button stays busy until a summary newer than the click, or this long. */
export const BUSY_MS = 5000;
/** A failed act's line stays this long, or until the next click. */
export const ERROR_MS = 6000;

/** The section a failed act's line goes under. */
const WHERE = { vigil: 'status', silence: 'status', open: 'outside', ci: 'forge' };
/** What a failed act's line says, by the worker's error (bridge.mjs panelAct). */
export const WORDS = {
  off: 'Actions from Orca are off in Administratum: Settings > System > Orca plugin.',
  gone: 'Administratum no longer knows it.',
  failed: 'It did not work.',
  offline: 'Administratum did not answer.',
  bad: 'Refused by the plugin.',
};

/**
 * deps: { request(body) -> Promise<{ ok, error?, reason? }> (adm.act), now() -> ms, setTimeout, clearTimeout,
 *         redraw() (the state changed), poll() (ask for a summary at once) }.
 * Returns { state() -> { confirm, busy, error } (view's `ui`), click(button) -> Promise, seen(answer) (each summary
 * answer, before it is drawn) }.
 */
export function createActs(deps) {
  let confirm = null;
  let busy = null; // { key, since }
  let error = null; // { where, text }
  const timers = { confirm: null, busy: null, error: null };
  const later = (name, ms, fn) => {
    deps.clearTimeout(timers[name]);
    timers[name] = deps.setTimeout(() => { timers[name] = null; fn(); deps.redraw(); }, ms);
  };
  const stop = (name) => { deps.clearTimeout(timers[name]); timers[name] = null; };

  async function click(button) {
    if (!button || busy) return; // one act at a time
    error = null;
    stop('error');
    if (button.confirm) { // the first click only asks (D29)
      confirm = button.key;
      later('confirm', CONFIRM_MS, () => { confirm = null; });
      deps.redraw();
      return;
    }
    if (!button.act) return;
    confirm = null;
    stop('confirm');
    busy = { key: button.key, since: deps.now() };
    later('busy', BUSY_MS, () => { busy = null; });
    deps.redraw();
    let r;
    try { r = await deps.request(button.act); } catch { r = null; }
    // A tick that began before the act landed builds a summary of the old state: only one begun after the answer counts.
    if (r?.ok === true && busy?.key === button.key) busy.since = deps.now();
    if (r?.ok !== true) {
      busy = null;
      stop('busy');
      const word = typeof r?.error === 'string' && Object.hasOwn(WORDS, r.error) ? WORDS[r.error] : WORDS.offline; // never the prototype (F55)
      const text = r?.error === 'failed' && r.reason ? `${WORDS.failed} ${r.reason}` : word;
      error = { where: WHERE[button.act.act] ?? 'status', text };
      later('error', ERROR_MS, () => { error = null; });
      deps.redraw();
    }
    deps.poll(); // the state as the app now has it, whether the act ran or not
  }

  /** A summary newer than the click ends the busy state (D33): the button then shows what the app did. */
  function seen(answer) {
    if (busy && answer?.state === 'ok' && Number.isFinite(answer.summary?.at) && answer.summary.at > busy.since) {
      busy = null;
      stop('busy');
    }
  }

  return { state: () => ({ confirm, busy: busy?.key ?? null, error }), click, seen };
}
