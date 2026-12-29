// From a reading to the port: compare, check and apply. No screen code.
import { CT, GOODS, MAX_GOOD, RES, isG, type CrewType, type Stats } from '../data/tables.ts';
import type { Detail, Resources, Roster } from '../reader/read.ts';
import { clamp } from './calc.ts';
import { away, cn, st, type Captain, type Crew, type Port } from './port.ts';
import { say } from './language.ts';

const sum = (v: number[]) => v.reduce((a, x) => a + x, 0);
export const same = (a: Crew | null, b: Crew | null): boolean => JSON.stringify(a) === JSON.stringify(b);

// ---------- stock ----------
/** next = null: seen, but not read with certainty. */
export type StockRow = { k: string; old: number; next: number | null; doubt: string };
export function compareStock(h: Port, r: Resources): StockRow[] {
  return [...RES, ...GOODS].flatMap(([k]): StockRow[] => {
    if (r.uncertain.includes(k)) return [{ k, old: st(h, k), next: null, doubt: say('Not read with certainty', 'Niet zeker gelezen') }];
    if (!(k in r.values)) return [];
    const next = r.values[k], possible = clamp(k, next) === next;
    return [{ k, old: st(h, k), next, doubt: possible ? '' : isG(k) ? say(`Not possible: at most ${MAX_GOOD}`, `Kan niet: hooguit ${MAX_GOOD}`) : say('This number is too high', 'Dit getal is te hoog') }];
  });
}
export function applyStock(h: Port, w: Record<string, number>): void {
  for (const k in w) h.stock[k] = clamp(k, w[k]);
}

// ---------- level and type from the stats ----------
/** The level that fits the stats best. Traits cause small differences. */
export function levelFrom(t: CrewType, v: Stats): { l: number; certain: boolean; diff: number; deviation: Stats } {
  const chance = Array.from({ length: 11 }, (_, l) => {
    const d = CT[t][1].map((b, j) => v[j] - b * (1 + l / 10));
    return { l, d: d as Stats, s: sum(d.map(Math.abs)) };
  }).sort((a, b) => a.s - b.s);
  const b = chance[0];
  return { l: b.l, diff: b.s, deviation: b.d.map(Math.round) as Stats, certain: b.s * 2 <= chance[1].s && Math.max(...b.d.map(Math.abs)) <= 110 };
}
function typeFrom(v: Stats): CrewType | null {
  const k = (Object.keys(CT) as CrewType[]).map((t) => ({ t, ...levelFrom(t, v) })).sort((a, b) => a.diff - b.diff);
  return k[0].certain && k[0].diff * 3 <= k[1].diff ? k[0].t : null;
}
const bareLetters = (s: string) => s.toUpperCase().replace(/[^A-Z?]/g, '');
/** Compares a title that was read with a known name. A ? is a letter that couldn't be read. */
export function nameFits(title: string, name: string): boolean {
  const a = bareLetters(title), b = bareLetters(name);
  return a.length > 0 && a.length === b.length && [...a].every((c, i) => c === '?' || c === b[i]) && a.replace(/\?/g, '').length * 2 >= a.length;
}
const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase()).slice(0, 40);

// ---------- one crew member or captain ----------
export type Proposal = { doubt: string[]; note: string } & (
  | { type: 'crew'; slot: number | null; next: Crew; v: Stats }
  | { type: 'captain'; slot: number | null; next: Captain }
);
export function compareDetail(h: Port, d: Detail, r: Roster | null): Proposal {
  const doubt: string[] = [], captains = h.caps.flatMap((c, i) => (c ? [{ n: c.n, i }] : []));
  const cap = captains.filter((c) => nameFits(d.title, c.n));
  let t = d.title ? (Object.keys(CT) as CrewType[]).find((k) => nameFits(d.title, CT[k][0])) ?? null : null;
  if (!d.title) {
    t = typeFrom(d.stats);
    doubt.push(t ? say('The name is not visible. I worked out the type from the stats.', 'De naam staat niet in beeld. Ik heb de soort afgeleid uit de stats.') : say('The name is not visible.', 'De naam staat niet in beeld.'));
  }
  if (d.title.includes('?') && !t && !cap.length && (t = typeFrom(d.stats))) doubt.push(say(`I cannot read the name well (${d.title}). I worked out the type from the stats.`, `Ik lees de naam niet goed (${d.title}). Ik heb de soort afgeleid uit de stats.`));
  if (t && !cap.length) {
    const u = levelFrom(t, d.stats), cell = r && r.selected !== null ? r.slots[r.selected] : null;
    if (!u.certain) doubt.push(say('These stats do not fit a level well. Check the level.', 'Deze stats passen niet goed bij een level. Controleer het level.'));
    if (cell?.t && cell.t !== t) doubt.push(say('The selected slot shows a different type.', 'Het gekozen vakje laat een andere soort zien.'));
    if (cell && cell.l !== null && cell.l !== u.l) doubt.push(say(`The slot shows level ${cell.l}, but the stats fit level ${u.l}.`, `Het vakje laat level ${cell.l} zien, maar de stats passen bij level ${u.l}.`));
    const slot = r?.selected ?? null;
    if (slot === null) doubt.push(say('I cannot see which slot this is. Choose the slot.', 'Ik zie niet welke plek dit is. Kies de plek.'));
    const extra = u.deviation.some(Boolean) ? `${say('Difference from the table', 'Verschil met de tabel')}: ${u.deviation.map((x, j) => (x ? `${x > 0 ? '+' : ''}${x} ${['morale', 'combat', 'seafaring'][j]}` : '')).filter(Boolean).join(', ')}. ${say('The app uses the table.', 'De app rekent met de tabel.')}` : '';
    return { type: 'crew', slot, next: { t, l: u.l }, v: d.stats, doubt, note: extra };
  }
  if (!cap.length && d.title && r && r.selected !== null) {
    return { type: 'crew', slot: r.selected, next: { t: 'x', n: titleCase(d.title), v: d.stats }, v: d.stats, doubt: [say('I do not know this type of crew yet. Check the name.', 'Deze soort crew ken ik nog niet. Controleer de naam.')], note: '' };
  }
  if (cap.length > 1) doubt.push(say('This name fits more than one captain.', 'Deze naam past op meer dan één captain.'));
  const old = cap.length === 1 ? h.caps[cap[0].i]! : null;
  const empty = h.caps.findIndex((c) => !c);
  if (!old) doubt.push(d.title.includes('?') ? say('Not every letter of the name was read. Correct the name.', 'Niet alle letters van de naam zijn gelezen. Verbeter de naam.') : say('This captain is not in your port yet. Check the name and the bonus.', 'Deze captain staat nog niet in je haven. Controleer de naam en de bonus.'));
  if (!old && empty < 0) doubt.push(say('All your captain slots are taken. Choose who to replace.', 'Al je captainplekken zijn bezet. Kies wie je vervangt.'));
  return {
    type: 'captain', slot: old ? cap[0].i : empty < 0 ? null : empty, doubt,
    // The app doesn't know every trait. So a bonus that was already filled in stays.
    next: { n: old?.n ?? titleCase(d.title), v: d.stats, p: d.bonus.map((x, j) => Math.max(x, old?.p[j] ?? 0)) as Stats },
    note: say('I only recognise the traits Seafriend and Tactician. If the captain has another 1% trait, enter it yourself.', 'Ik herken alleen de traits Seafriend en Tactician. Heeft hij een andere trait met 1%, vul die dan zelf in.'),
  };
}

// ---------- the whole Crew Roster ----------
/** The same crew members, but maybe in another order. The game sorts by ship. */
export function sameCrew(a: (Crew | null)[], b: (Crew | null)[]): boolean {
  const s = (x: (Crew | null)[]) => x.map((c) => JSON.stringify(c)).sort().join();
  return s(a) === s(b);
}
export type RosterRow = { i: number; old: Crew | null; next: Crew | null; doubt: string };
export function compareRoster(h: Port, r: Roster): RosterRow[] {
  return r.slots.map(({ t, l }, i) => {
    const old = h.roster.s[i], sameType = !!old && old.t !== 'x' && old.t === t;
    if (!t) return { i, old, next: old, doubt: say('I do not know this portrait', 'Dit portret ken ik niet') };
    if (l === null) return { i, old, next: { t, l: sameType ? old.l : 0 }, doubt: sameType ? '' : say('The level is not readable', 'Het level is niet leesbaar') };
    return { i, old, next: { t, l }, doubt: '' };
  });
}
/**
 * Puts the crew in the order of the game. Ships at sea keep their crew: it moves along to the new slot.
 * Returns an error message if that doesn't fit. Then nothing has changed.
 */
export function applyRoster(h: Port, s: (Crew | null)[]): string {
  const busy = new Set<number>(), next = new Map<string, number>(), out = away(h);
  for (const round of [0, 1, 2]) for (const l of out) l.crew.forEach((i, n) => {
    const k = `${l.id}/${n}`, c = h.roster.s[i];
    if (next.has(k) || !c) return;
    const fit = (x: Crew | null, j: number) => !!x && !busy.has(j) && (round < 2 ? same(x, c) : x.t === c.t && cn(x) === cn(c));
    const j = round === 0 ? (fit(s[i], i) ? i : -1) : s.findIndex(fit);
    if (j >= 0) { busy.add(j); next.set(k, j); }
  });
  for (const l of out) if (l.crew.some((i, n) => h.roster.s[i] && !next.has(`${l.id}/${n}`))) return say(`Ship ${l.ship + 1} is at sea with crew I cannot find. Collect that ship in the app first.`, `Schip ${l.ship + 1} is op zee met crew die ik niet terugvind. Haal dat schip eerst binnen in de app.`);
  for (const l of out) l.crew = l.crew.map((i, n) => next.get(`${l.id}/${n}`) ?? i);
  h.roster.s = s;
  return '';
}
