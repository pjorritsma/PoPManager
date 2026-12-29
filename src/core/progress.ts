// What to buy next and what to focus on, following Kags' guide. No screen code.
import { GOOD_CAPTAIN, FINAL_CAPTAINS, LAST_REGION, REGIONS, SHIELD_GOODS, HOURS, type Upgrade } from '../data/kags.ts';
import { isGv, type Voyage } from './calc.ts';
import { away, st, type Port } from './port.ts';

export const hasUpgrade = (h: Port, u: Upgrade): boolean => !!(u.part ? h.parts.own[u.part] : h.up.have[u.n]);
export function setUpgrade(h: Port, u: Upgrade, on: boolean): void {
  const list = u.part ? h.parts.own : h.up.have, k = u.part ?? u.n;
  if (on) list[k] = true; else delete list[k];
}
export const findUpgrade = (name: string): Upgrade | undefined => REGIONS.flatMap((r) => r.u).find((u) => u.n === name);
/** The furthest region. Not filled in: the furthest region you own something of. */
export function regionOf(h: Port): number {
  if (h.up.region !== null) return h.up.region;
  for (let i = LAST_REGION; i > 0; i--) if (REGIONS[i].u.some((u) => hasUpgrade(h, u))) return i;
  return 0;
}
export const openUpgrades = (h: Port, i: number): Upgrade[] => REGIONS[i].u.filter((u) => !hasUpgrade(h, u));
/** First everything of your furthest region, then what is left in earlier regions. */
export function nextUpgrade(h: Port): { u: Upgrade; region: number } | null {
  for (let i = regionOf(h); i >= 0; i--) { const u = openUpgrades(h, i)[0]; if (u) return { u, region: i }; }
  return null;
}
/** How far you are with saving, from 0 to 100. The resource you have the least of counts. */
export const savedPercent = (h: Port, u: Upgrade): number =>
  Math.floor(Math.min(1, ...Object.entries(u.c).map(([k, n]) => st(h, k) / -n)) * 100);

/** Per speciality: [you have, you want]. */
export function captainGoal(h: Port): [have: number, want: number][] {
  return FINAL_CAPTAINS.map((want, j) => [h.caps.filter((c) => c && c.v[j] >= GOOD_CAPTAIN && c.v[j] === Math.max(...c.v)).length, want]);
}
/** Which region to focus the normal voyages on, once The Shield is open. */
export function focus(h: Port): string | null {
  if (regionOf(h) < LAST_REGION) return null;
  return away(h).some((l) => SHIELD_GOODS.has(l.name)) ? 'The Loop' : 'The Shield';
}

/** Sailing time in hours at top speed. Close enough to adjust by hand. */
export const sailTime = (h: Port, v: Voyage): number => (isGv(v) ? HOURS.goods : HOURS.normal) * (h.parts.totem ? HOURS.totem : 1);
export const formatTime = (hours: number): string => { const m = Math.round(hours * 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
/** Reads 10:40, 10,5 and 10.5. Returns null if it isn't a time between a quarter of an hour and ten days. */
export function parseTime(t: string): number | null {
  const m = t.trim().match(/^(\d{1,3})(?::([0-5]\d)|[.,](\d{1,2}))?$/);
  if (!m) return null;
  const u = +m[1] + (m[2] ? +m[2] / 60 : m[3] ? +`0.${m[3]}` : 0);
  return u >= 0.25 && u <= 240 ? u : null;
}

const DAY_MS = 864e5;
/** The Wednesday this week started on, in UTC. */
export function weekKey(now: number): string {
  const d = Math.floor(now / DAY_MS); // day 6 was Wednesday 7 January 1970
  return new Date((d - ((((d - 6) % 7) + 7) % 7)) * DAY_MS).toISOString().slice(0, 10);
}
