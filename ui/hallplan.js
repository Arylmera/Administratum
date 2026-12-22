// The hall's plan (Settings > Rooms > Hall plan, settings.hallPlan): 'open', the open space (one scriptorium, the shared
// cogitator bank and refectorium, the Sanctum to the east, the custom rooms a west wing), or 'rooms': only rooms, round
// the Sanctum (layout.js mirrorHall; docs/superpowers/specs/2026-11-14-hall-plan-toggle-design.md). One switch for the
// geometry and the behaviour: layout.js, actors.js and theme.js read it here.
export const PLANS = ['open', 'rooms'];
// deep: the 3D views' rooms (app.js, with the view): their rows taller, a department's rug round its desks and consoles, the
// room's name under it (layout.js DEEP). Part of the mirror hall's cache key.
export const hallPlan = { rooms: false, deep: false };
export const setDeep = on => { hallPlan.deep = !!on; };
export const setHallPlan = plan => { hallPlan.rooms = plan === 'rooms'; };
// The mailbox's corner (mailbox.js mailboxSpots): while Settings > Mailbox is on with a repo set (host only: settings.js
// sets it), the open hall's aisle queue leaves the gate's west side to the mailbox and its shelf; off, the hall is exactly
// as it was before the mailbox. Part of every hall's cache key (layout.js); a change returns true (the hall is rebuilt).
export const hallMailbox = { on: false };
export const setHallMailbox = on => { const was = hallMailbox.on; hallMailbox.on = !!on; return was !== hallMailbox.on; };
