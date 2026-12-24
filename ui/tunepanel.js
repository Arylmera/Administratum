// "Find the best settings", drawn: a dial for the graphics card's load, a candle for each look tried (lit while it is
// tried, snuffed when it is too much, crowned when it is the one), then the choice. The search itself: hd/tune.js.
// Nothing here moves by itself: a running CSS animation would have the whole window composited 60 times a second and
// spoil what is being measured (cssanim.js), so the needle and the flames move with the hall's frames.
import { makeTuner, TARGET } from './hd/tune.js';

const NAME = { high: 'High', medium: 'Medium', low: 'Low', full: 'Full', light: 'Light' };
export const lookName = l => `${NAME[l.quality]} · ${NAME[l.smooth]}`;
const figures = r => `GPU ${r.gpu} %, ${r.fps} fps`;
const STILL_MS = 1000;
const BUSY = 40; // %: the other apps' share worth a word
const sameLook = (a, b) => a.quality === b.quality && a.smooth === b.smooth && a.fps === b.fps;

export function verdict(tuner, now) {
  const { best, results, others } = tuner, r = results.at(-1);
  const said = !tuner.carried ? `Heavy even at the lightest look, ${lookName(best)}: ${figures(r)}. The 3D or 2.5D view asks far less.`
    : sameLook(best, now) ? `Your settings are already the right ones: ${figures(r)}.`
    : `${lookName(best)} at ${best.fps} fps suits this machine: ${figures(r)}.`;
  return said + (others > BUSY ? ` The other apps already take ${others} %.` : '');
}

// perf: settings.js's live values (perf.tuner is what app.js draws from, and what keeps it asking for the load: null as
// soon as nothing is left to choose); now() -> the saved look; apply(look) saves one; told(): `tells` changed
export function initTune(form, { perf, now, apply, told }) {
  const root = form.querySelector('.tune'), q = s => root.querySelector(s);
  const start = q('.tune-start'), stop = q('.tune-stop'), yes = q('.tune-apply'), no = q('.tune-keep');
  const run = q('.tune-run'), line = q('.tune-line'), row = q('.tune-looks'), needle = q('.tune-needle'), arc = q('.tune-arc'), dial = q('.tune-figure'), bar = q('.tune-bar');
  let load = 0, shown = 0, known = false, painted = 0, tells = false;
  const buttons = state => { start.hidden = state === 'run'; stop.hidden = state !== 'run'; yes.hidden = no.hidden = state !== 'choose'; if (state === 'choose') start.hidden = true; };
  const candles = tuner => row.replaceChildren(...tuner.looks.map((l, i) => {
    const li = document.createElement('li'), flame = document.createElement('i'), name = document.createElement('b'), got = document.createElement('small'), r = tuner.results[i];
    li.dataset.state = tuner.best === l ? (tuner.carried ? 'best' : 'last') : r ? 'out' : tuner.at === i ? 'lit' : 'wait';
    flame.setAttribute('aria-hidden', 'true');
    name.textContent = lookName(l) + (perf.hdFps === 60 ? ` · ${l.fps}` : '');
    got.textContent = r ? figures(r).replace(', ', '\n') : '';
    li.append(flame, name, got);
    return li;
  }));
  const turn = () => {
    needle.setAttribute('transform', `rotate(${(shown * 1.8 - 90).toFixed(1)} 60 60)`);
    arc.setAttribute('stroke-dasharray', `${shown.toFixed(1)} 200`);
    arc.classList.toggle('over', shown > TARGET);
    dial.textContent = known ? `${Math.round(shown)} %` : '–';
  };
  const say = tuner => {
    candles(tuner);
    line.textContent = tuner.done ? verdict(tuner, now()) : tuner.at < 0 ? 'Hall at rest: weighing the other apps first…' : `Trying ${lookName(tuner.looks[tuner.at])}…`;
    if (!tuner.done) return;
    const right = sameLook(tuner.best, now());
    if (right) perf.tuner = null;
    buttons(right ? 'idle' : 'choose');
  };
  const cancel = why => {
    if (!perf.tuner) return;
    perf.tuner = null; run.hidden = true; line.textContent = why ?? 'Stopped: your settings are as they were.'; buttons('idle');
  };
  start.onclick = () => {
    const tuner = makeTuner(perf.hdFps);
    perf.tuner = tuner; load = shown = 0; known = false;
    run.hidden = false; bar.value = 0; buttons('run'); say(tuner); turn();
  };
  stop.onclick = () => cancel();
  yes.onclick = () => { const l = perf.tuner?.best; perf.tuner = null; if (l) { apply(l); line.textContent = `${lookName(l)} at ${l.fps} fps: applied.`; } buttons('idle'); };
  no.onclick = () => { perf.tuner = null; line.textContent = 'Your settings are as they were.'; buttons('idle'); };
  return {
    cancel,
    get tells() { return tells; }, // the machine tells its card's load: without it there is no search to offer
    // p: the card's load in percent, or null where none is told
    read(p) {
      if (tells !== (p != null)) { tells = p != null; if (!tells) cancel(); told(); }
      if (tells) { load = p; known = true; perf.tuner?.read(p); }
    },
    // once a drawn frame while a search runs
    frame(t) {
      const tuner = perf.tuner;
      if (!tuner || tuner.done) return;
      if (tuner.tick(t)) say(tuner);
      // weighing the other apps: the hall stands still, and a dial drawn each frame would be weighed with them
      const still = !!tuner.trial?.blank;
      if (still && t - painted < STILL_MS) return;
      painted = t;
      shown = still ? load : shown + (load - shown) * 0.15; turn();
      bar.value = tuner.progress(t);
    },
  };
}
