// The data model of one port, without screen code.
import { CT, type Amounts, type CrewType, type Stats } from '../data/tables.ts';
import { say } from './language.ts';

export type Crew = { t: CrewType; l: number } | { t: 'x'; n: string; v: Stats };
/** p = percent bonus per stat from traits. */
export type Captain = { n: string; v: Stats; p: Stats };
export type ShipChoice = { v: string; m: boolean };
export type OwnVoyage = { id: string; n: string; q: Stats; r: string; a: number };
export type Plan = { id: string; t: string; c: Amounts };
export type LogStatus = 'out' | 'success' | 'partial' | 'failed';
export type LogEntry = {
  id: string; ship: number; name: string; rew: Amounts; sent: number; back: number;
  status: LogStatus; crew: number[]; cap: number; p: number; got?: Amounts;
};
export type CommandCentre = 0 | 1 | 2 | 3;

export type Port = {
  stock: Amounts;
  roster: { s: (Crew | null)[]; goal: Partial<Record<CrewType, number>> };
  caps: (Captain | null)[];
  parts: { own: Record<string, boolean>; pct: Stats; ch: number; cc: CommandCentre; totem: boolean };
  /** Upgrades bought. region = null: derive it from what you own. */
  up: { have: Record<string, boolean>; region: number | null };
  /** The trade good you are after. */
  target: string;
  tasks: { items: Plan[]; done: Record<string, boolean> };
  routine: { id: string; t: string }[];
  day: { key: string; done: Record<string, boolean> };
  week: { key: string; done: Record<string, boolean> };
  prices: Record<string, { v?: number; on?: boolean }>;
  voy: { ship: ShipChoice[]; have: Record<string, boolean>; prio: 'goods' | 'chimes' };
  own: OwnVoyage[];
  log: LogEntry[];
};

export const SLOTS = 25;
export const CAPTAINS = 5;
export const SHIPS = 4;

/** A new user starts with an empty port, without a Command Centre. */
export function emptyPort(): Port {
  return {
    stock: {},
    roster: { s: Array<null>(SLOTS).fill(null), goal: {} },
    caps: Array<null>(CAPTAINS).fill(null),
    parts: { own: {}, pct: [0, 0, 0], ch: 0, cc: 0, totem: false },
    up: { have: {}, region: null },
    target: 'bones',
    tasks: { items: [], done: {} },
    routine: [],
    day: { key: '', done: {} },
    week: { key: '', done: {} },
    prices: {},
    voy: { ship: emptyChoices(), have: {}, prio: 'goods' },
    own: [],
    log: [],
  };
}
export const emptyChoices = (): ShipChoice[] => Array.from({ length: SHIPS }, () => ({ v: '', m: false }));

export const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
export const st = (h: Port, k: string): number => h.stock[k] || 0;

/** Stats of a crew member: base × (1 + level / 10). */
export const cs = (c: Crew): Stats =>
  c.t === 'x' ? c.v : (CT[c.t][1].map((v) => v * (1 + c.l / 10)) as Stats);
export const cn = (c: Crew): string => (c.t === 'x' ? c.n || say('Custom crew', 'Eigen crew') : CT[c.t][0]);
export const level = (c: Crew): number => (c.t === 'x' ? 0 : c.l);

export const away = (h: Port): LogEntry[] => h.log.filter((l) => l.status === 'out');
export const count = (h: Port, t: CrewType): number => h.roster.s.filter((c) => c?.t === t).length;
