// When there is something to notify about. No screen code.
import { away, st, type Port } from './port.ts';
import { locale, say } from './language.ts';

export const CHIMES_LIMIT = 185000;
const BEFORE_RESET = 60; // minutes
export type Notice = { key: string; title: string; text: string };
/** Everything that has to be shown now and isn't in `seen` yet. */
export function dueNotices(h: Port, now: number, seen: readonly string[]): Notice[] {
  const out: Notice[] = away(h).filter((l) => l.back <= now).map((l) => ({ key: `ship:${l.id}`, title: say(`Ship ${l.ship + 1} is back`, `Schip ${l.ship + 1} is terug`), text: l.name }));
  const day = 864e5, left = Math.ceil((day - (now % day)) / 6e4), chimes = st(h, 'chimes');
  if (chimes > CHIMES_LIMIT && left <= BEFORE_RESET) {
    out.push({ key: `chimes:${new Date(now).toISOString().slice(0, 10)}`, title: say(`Reset in ${left} minutes`, `Reset over ${left} minuten`), text: say(`You have ${chimes.toLocaleString(locale())} chimes. Anything over 200,000 is lost.`, `Je hebt ${chimes.toLocaleString(locale())} chimes. Alles boven 200.000 verdwijnt.`) });
  }
  return out.filter((m) => !seen.includes(m.key));
}
