// Quiet hours (settings.js: quiet = { on, from, to }, minutes after midnight): the same rule as src-tauri/src/quiet.rs.
// A window whose end is before its start spans midnight; from == to is never quiet.
export const inWindow = (now, from, to) => (from < to ? now >= from && now < to : from > to ? now >= from || now < to : false);
export const minutesOf = hhmm => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm ?? '');
  return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null;
};
export const pad2 = n => String(n).padStart(2, '0');
export const hhmmOf = min => `${pad2(Math.floor(min / 60))}:${pad2(min % 60)}`;
export const quietAt = (q, date) => q.on && inWindow(date.getHours() * 60 + date.getMinutes(), q.from, q.to);
// A silence from the Orca panel (quiet.rs silence, the `silence` event: its end in ms, or null) beside the window: the
// window's title first, else the silence's. { on, title }; the title is empty when neither holds.
export function quietState(q, date, silencedUntil) {
  if (quietAt(q, date)) return { on: true, title: `Quiet until ${hhmmOf(q.to)}` };
  if (Number.isFinite(silencedUntil) && date.getTime() < silencedUntil) {
    const end = new Date(silencedUntil);
    return { on: true, title: `Silenced until ${pad2(end.getHours())}:${pad2(end.getMinutes())}` };
  }
  return { on: false, title: '' };
}
