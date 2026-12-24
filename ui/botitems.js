// The items of Orca's bots that need you (botitems.rs). The number on a session is its `botItems` (the roster): with one
// it queues once its turn is done (actors.js onItems). The `bot-items` event has the rest, every tick: `bySession` (id ->
// [{ number, bot, title, ask }]) for the card and `asleep`, the items of bots with no live chat, for the header's count.
// The network view gets numbers only: `{ asleep: n }`, never a title, a question or a bot's name.
import { listen } from './bridge.js';
import { t } from './theme.js';

let bySession = {}, asleep = [], count = 0;
export function setBotItems(p) {
  bySession = p?.bySession ?? {};
  asleep = Array.isArray(p?.asleep) ? p.asleep : [];
  count = Array.isArray(p?.asleep) ? asleep.length : Number(p?.asleep) || 0;
}
export const startBotItems = () => { Promise.resolve(listen('bot-items', e => setBotItems(e.payload))).catch(() => {}); };

const line = i => `#${i.number} ${i.title}`;
// The card's lines for session s: each item with its question; over the network, their number alone.
export function itemLines(s) {
  const list = bySession[s?.id];
  if (list?.length) return list.map(i => ({ title: line(i), ask: i.ask }));
  return s?.botItems ? [{ title: t('botItems', { n: s.botItems }), ask: '' }] : [];
}
// The name over s while it queues for its items: its bot's (a chat's own title can be a plain "Home"); null over the network.
export const botName = s => bySession[s?.id]?.[0]?.bot || null;
// The header's count: every item, those of asleep bots included; its tooltip names these, which no scribe shows.
export const itemCount = roster => count + roster.reduce((n, s) => n + (s.botItems ?? 0), 0);
export const asleepTip = () => (asleep.length ? [t('botItemsAsleep'), ...asleep.map(i => `${i.bot} · ${line(i)}`)].join('\n') : count ? `${t('botItemsAsleep')} ${count}` : '');
