// Reads the windows of Player-Owned Ports from one image. No screen code, and nothing is saved here.
import { ANCHORS, DIGITS, FACES, PANEL_ICONS, LETTERS, TRAITS } from '../data/templates.ts';
import { say } from '../core/language.ts';
import { isG, type Amounts, type CrewType, type Stats } from '../data/tables.ts';
import { channels, fit, scale, difference, plane, locate, type Picture, type Pos, type Plane } from './picture.ts';

const GOOD = 0.93, MARGIN = 0.1;
type Frame = { b: Picture; min: Plane; max: Plane };

// ---------- digits ----------
/** Is there something here, or is this empty background? */
function ink(b: Plane, x: number, y: number, w: number, h: number, limit = 90): boolean {
  let low = 255, high = 0;
  for (let j = Math.max(0, y); j < Math.min(b.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(b.w, x + w); i++) {
    const v = b.d[j * b.w + i];
    if (v < low) low = v;
    if (v > high) high = v;
  }
  return high - low > limit;
}
/**
 * Number that starts at x, with a digit every 7 pixels. Null if there is no number or a digit is uncertain,
 * so a number that was only half read is never returned.
 */
export function readNumber(min: Plane, x: number, y: number, max = 7): number | null {
  if (x < 1 || y < 1 || y + 11 > min.h) return null;
  let out = '';
  for (let n = 0; n <= max; n++) {
    const p = x + n * 7;
    if (p + 8 > min.w) return null; // cut off: there may be another digit behind it
    if (!ink(min, p + 1, y, 6, 10)) return out ? Number(out) : null;
    let best = 0, second = 0, winner = '';
    for (const [c, r] of Object.entries(DIGITS)) {
      const t = plane(r);
      let s = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s = Math.max(s, fit(min, p + dx, y + dy, t));
      if (s > best) { second = best; best = s; winner = c; } else if (s > second) second = s;
    }
    if (best < GOOD || best - second < MARGIN) return null;
    out += winner;
  }
  return null;
}

// ---------- Resources ----------
export type Resources = { values: Amounts; uncertain: string[] };
function readResources(s: Frame): Resources | null {
  const a = locate(s.max, plane(ANCHORS.resources));
  if (!a) return null;
  const values: Amounts = {}, uncertain: string[] = [];
  const block = (rows: number, x: number, y: number, goods: boolean) => {
    for (let r = 0; r < rows; r++) for (const k of [0, 78]) {
      const ix = x + k, iy = y + r * 20;
      let best = 255, second = 255, winner = '';
      for (const [name, raw] of Object.entries(PANEL_ICONS)) {
        if (isG(name) !== goods) continue;
        const v = difference(s.b, ix, iy, plane(raw));
        if (v < best) { second = best; best = v; winner = name; } else if (v < second) second = v;
      }
      if (best > 14 || second - best < 8 || !ink(s.max, ix, iy, 18, 18, 30)) continue; // no known icon here
      const n = readNumber(s.min, ix + (k ? 19 : 22), iy + 4);
      if (n === null || winner in values) uncertain.push(winner); else values[winner] = n;
    }
  };
  block(5, a.x - 13, a.y + 13, false);
  const g = locate(s.max, plane(ANCHORS.goods), 0.92, { x0: a.x - 5, x1: a.x + 30, y0: a.y + 30, y1: a.y + 180 });
  if (g) block(4, g.x - 23, g.y + 13, true);
  return Object.keys(values).length + uncertain.length ? { values, uncertain } : null;
}

// ---------- titles ----------
/** Name in golden capitals. A letter that isn't recognised becomes a question mark. */
export function readTitle(max: Plane, x0: number, x1: number, y: number): string {
  if (y < 0 || y + 10 > max.h) return '';
  const column = (x: number) => { for (let j = 0; j < 10; j++) if (max.d[(y + j) * max.w + x] > 75) return true; return false; };
  const end = Math.min(max.w, x1);
  let x = Math.max(0, x0), out = '', previous = -1;
  while (x < end) {
    if (!column(x)) { x++; continue; }
    if (previous >= 0 && x - previous >= 4) out += ' ';
    let best = GOOD, winner = '?', w = 0;
    for (const [l, r] of Object.entries(LETTERS)) {
      const t = plane(r);
      for (const dx of [0, 1, -1]) { const p = fit(max, x + dx, y, t); if (p > best + 1e-6) { best = p; winner = l; w = t.w + dx; } }
    }
    if (!w) while (x + w < end && column(x + w)) w++;
    out += winner;
    x += w;
    previous = x;
  }
  return out;
}

// ---------- detail of a crew member or captain ----------
export type Detail = {
  /** Title as read, with ? for unknown letters. Empty if it is out of view. */
  title: string;
  stats: Stats; speed: number | null;
  /** Percent bonus from the traits the app knows. It doesn't see other traits. */
  bonus: Stats; pos: Pos;
};
function readDetail(s: Frame): Detail | 'unreadable' | null {
  const a = locate(s.max, plane(ANCHORS.morale));
  if (!a) return null;
  const x = a.x + 59, y = a.y + 1, n = [readNumber(s.min, x, y), readNumber(s.min, x, y + 17), readNumber(s.min, x + 120, y)];
  if (n.some((v) => v === null)) return 'unreadable';
  const area = { x0: a.x - 30, x1: a.x + 230, y0: a.y + 30, y1: a.y + 62 };
  const trait = (k: keyof typeof TRAITS) => (locate(s.max, plane(TRAITS[k]), GOOD, area) ? 1 : 0);
  return {
    title: readTitle(s.max, a.x - 45, a.x + 235, a.y - 52), stats: n as Stats, speed: readNumber(s.min, x + 120, y + 17),
    bonus: [0, trait('Tactician'), trait('Seafriend')], pos: { x: a.x, y: a.y },
  };
}

// ---------- Crew Roster ----------
/** t = null: not recognised. l = null: level not readable. s = ship 1 to 4, 0 = no ship, null = not readable. */
export type Slot = { t: CrewType | null; l: number | null; s: number | null };
export type Roster = { slots: Slot[]; selected: number | null; pos: Pos };
const SHAPES: Record<'0' | '1' | '9', string[]> = {
  0: ['..#..', '.#.#.', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  1: ['.#.', '##.', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
  9: ['.###', '#..#', '#..#', '#..#', '.###', '...#', '...#', '...#'],
};
/** Small white level digits with a black shadow at the bottom right, on a busy background. */
function smallDigit(s: Frame, x: number, y: number, shape: string[]): boolean {
  const white = (i: number, j: number) => shape[j]?.[i] === '#';
  let good = 0, n = 0;
  for (let j = 0; j <= shape.length; j++) for (let i = 0; i <= shape[0].length; i++) {
    const p = (y + j) * s.min.w + x + i;
    if (white(i, j)) { n++; if (s.min.d[p] > 215) good++; } else if (white(i - 1, j - 1)) { n++; if (s.max.d[p] < 45) good++; }
  }
  return good >= n * 0.96;
}
/** Ship number in the circle at the top left, on a plain dark background. */
const SHIP_NUMBERS = [
  ['.....', '.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  ['.##..', '#..#.', '...#.', '.##..', '...#.', '...#.', '#..#.', '.##..'],
  ['.#...', '.#...', '.#...', '.#.#.', '.#.#.', '.####', '...#.', '...#.'],
];
function readShip(s: Frame, x: number, y: number): number | null {
  if (x < 0 || y < 0) return null;
  const k = SHIP_NUMBERS.findIndex((v) => v.every((row, j) => [...row].every((c, i) => { const p = s.min.d[(y + j) * s.min.w + x + i]; return c === '#' ? p > 150 : p < 100; })));
  return k < 0 ? null : k;
}
const STEP = { x: 52, y: 55 };
/** Where a slot is on the screen. */
export const slotRect = (r: Roster, i: number) => ({ x: r.pos.x + (i % 5) * STEP.x, y: r.pos.y + Math.floor(i / 5) * STEP.y, w: 35, h: 35 });
function readRoster(s: Frame): Roster | null {
  const a = locate(s.max, plane(ANCHORS.roster));
  if (!a) return null;
  const x0 = a.x - 44, y0 = a.y + 35;
  if (x0 < 0 || x0 + 4 * 52 + 37 > s.b.width || y0 + 4 * 55 + 37 > s.b.height) return null;
  const slots: Slot[] = [], selected: number[] = [];
  for (let i = 0; i < 25; i++) {
    const x = x0 + (i % 5) * 52, y = y0 + Math.floor(i / 5) * 55;
    let best = 255, second = 255, t: CrewType | null = null;
    for (const [k, r] of Object.entries(FACES)) {
      const v = difference(s.b, x + 20, y + 1, plane(r));
      if (v < best) { second = best; best = v; t = k as CrewType; } else if (v < second) second = v;
    }
    if (best > 12 || second - best < 8) t = null;
    const zero = smallDigit(s, x + 28, y + 25, SHAPES[0]), one = smallDigit(s, x + 24, y + 25, SHAPES[1]), nine = smallDigit(s, x + 29, y + 25, SHAPES[9]);
    slots.push({ t, l: zero ? (one ? 10 : 0) : nine ? 9 : null, s: readShip(s, x - 1, y - 2) });
    const gold = (px: number, py: number) => { const p = (py * s.b.width + px) * 4, d = s.b.data; return d[p] > 200 && d[p + 1] > 140 && d[p + 2] < 90; };
    if (gold(x + 35, y + 20) && gold(x + 35, y + 28) && gold(x + 15, y + 35) && gold(x + 22, y + 35)) selected.push(i);
  }
  return { slots, selected: selected.length === 1 ? selected[0] : null, pos: { x: x0, y: y0 } };
}

// ---------- everything together ----------
export type Reading = { resources: Resources | null; roster: Roster | null; detail: Detail | null; problems: string[] };
/** `testScale` also checks if the interface has another scale. That takes longer. */
export function readPicture(b: Picture, testScale = true): Reading {
  const s: Frame = { b, ...channels(b) }, d = readDetail(s);
  const out: Reading = { resources: readResources(s), roster: readRoster(s), detail: d === 'unreadable' ? null : d, problems: [] };
  if (d === 'unreadable') out.problems.push(say('I see a crew member or captain, but not every number is certain. Nothing was taken over.', 'Ik zie een crewlid of captain, maar niet alle getallen zijn zeker. Er is niets van overgenomen.'));
  if (!out.resources && !out.roster && !d) {
    const f = testScale ? otherScale(s.max) : null;
    out.problems.push(f
      ? say(`Your interface uses a different scale (about ${Math.round(f * 100)}% of the one I know). I cannot read that yet, so nothing was taken over.`, `Je interface staat op een andere schaal (ongeveer ${Math.round(f * 100)}% van wat ik ken). Die kan ik nog niet lezen, dus er is niets overgenomen.`)
      : say('I see no Resources, Crew Roster or crew member. Is the window open and fully visible?', 'Ik zie geen Resources, Crew Roster of crewlid. Staat het venster open en helemaal in beeld?'));
  }
  return out;
}
function otherScale(max: Plane): number | null {
  let best = 0.8, winner: number | null = null;
  for (const f of [0.67, 0.75, 0.8, 0.9, 1.1, 1.2, 1.25, 1.33, 1.5, 1.75, 2]) for (const r of [ANCHORS.resources, ANCHORS.roster]) {
    const p = locate(max, scale(plane(r), f), best);
    if (p) { best = p.score; winner = f; }
  }
  return winner;
}
