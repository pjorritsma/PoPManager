// Picks the slots in the Crew Roster that belong to a setup. No screen code.
import type { Roster } from '../reader/read.ts';
import type { Crew } from './port.ts';

/**
 * The game sorts the crew by ship, so the slot in the app says nothing. That is why this searches by type and level.
 * Preference: already on this ship, then free, then on another ship in port. Crew at sea is left out.
 */
export function chooseSlots(r: Roster, needed: Crew[], ship: number, atSea: ReadonlySet<number>): { slots: number[]; missing: Crew[] } {
  const slots: number[] = [], missing: Crew[] = [];
  const rank = (s: number | null) => (s === ship ? 0 : s === 0 ? 1 : s === null ? 3 : 2);
  for (const c of needed) {
    const k = r.slots.map((v, i) => ({ v, i })).filter(({ v, i }) => c.t !== 'x' && v.t === c.t && (v.l === c.l || v.l === null) && !(v.s && atSea.has(v.s)) && !slots.includes(i))
      .sort((a, b) => +(a.v.l === null) - +(b.v.l === null) || rank(a.v.s) - rank(b.v.s) || a.i - b.i)[0];
    if (k) slots.push(k.i); else missing.push(c);
  }
  return { slots, missing };
}
