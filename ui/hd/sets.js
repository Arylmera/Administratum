// The models of the world on screen, over what every world shares: read when it is picked, freed when it is left (hall.js).
// Pure: the reader, the models' maker and the drawing side are given, so its races are tested (hdsets.test.mjs).
import { THEMES } from '../theme.js';
import { FIVE, chainOf, dropHD, readSet } from './worlds.js';
import { LOOKS } from './look.js';

// known: the shared pieces' names; make(set, bands): its models, their colours moved by each of `bands` in turn; bring(models,
// world), leave(world): in and out of the drawing; ready(): the world changed; failed(id, why): it has no HD any more
export function makeSets({ known, make, bring, leave, ready, failed, read = readSet }) {
  let own = new Map(), here = null, coming = null, gone = false, held = []; const lost = new Set(), reading = new Map();
  // one read of a world at a time, however often it is picked meanwhile; one that fails once the view is gone is asked again by the next
  const once = w => { if (!reading.has(w)) reading.set(w, read(w, known).then(s => [w, s], e => { if (!gone) dropHD(w); throw e; }).finally(() => reading.delete(w))); return reading.get(w); };
  function settle(id, chain, got) {
    here = null; for (const w of held) leave(w); held = []; own = new Map();
    for (const w of [...chain].reverse()) {
      if (FIVE.includes(w)) { for (const n of LOOKS[w].models) own.set(n, `${n} ${w}`); continue; }
      const set = got.get(w); if (!set) continue;
      // every style between this world and the one drawn moves the colours, as look.js written() moves the look
      const bands = [...new Set([...chain.slice(0, chain.indexOf(w)).reverse(), ...(w === id ? [] : [id])])].map(s => THEMES[s]?.bands).filter(Boolean);
      const models = make(set, bands); held.push(w); bring(models, w);
      for (const n of Object.keys(models)) { own.set(n, `${n} ${w}`); if (n === 'LEAF') own.set('LEAF mirrored', `LEAF mirrored ${w}`); }
    }
    here = id; coming = null; ready();
  }
  function refuse(id, why) { if (gone || lost.has(id)) return; if (coming === id) coming = null; if (here === id) here = null; lost.add(id); dropHD(id); failed(id, why); }
  return {
    get own() { return own; },
    // whether this world can be drawn now; if not its set is on its way (the 3D view draws meanwhile), or it failed
    want(id) {
      if (here === id) { coming = null; return true; }
      if (lost.has(id) || gone) return false;
      if (coming === id) return false;
      const chain = chainOf(id), sets = chain.filter(w => !FIVE.includes(w));
      if (!sets.length) { settle(id, chain, new Map()); return true; } // nothing to read: no frame of the 3D view between
      coming = id;
      Promise.all(sets.map(once)).then(got => {
        if (coming === id && !gone) settle(id, chain, new Map(got));
      }).catch(e => refuse(id, e));
      return false;
    },
    refuse, end() { gone = true; },
  };
}
