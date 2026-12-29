// The JSON file that moves data from one place to another. No screen code.
import { LAST_REGION, REGIONS } from '../data/kags.ts';
import { CT, GOODS, isG, PARTS, PROD, RES, type Amounts, type CrewType, type Stats } from '../data/tables.ts';
import { clamp } from './calc.ts';
import { CAPTAINS, emptyPort, SLOTS, SHIPS, type CommandCentre, type Crew, type Port, type LogStatus } from './port.ts';
import { say } from './language.ts';

export const APP = 'popmanager';
/** Raise this when old files no longer fit, and convert them in `parseFile`. A new field that may be missing doesn't need it. */
export const FILE_VERSION = 2;

export type ParsedFile = { port: Port; created: Date; problems: string[] };

export const serialize = (port: Port, now = new Date()): string =>
  JSON.stringify({ app: APP, version: FILE_VERSION, created: now.toISOString(), data: port }, null, 1);

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);

const OLD_STATUS: Record<string, LogStatus> = { uit: 'out', gelukt: 'success', deels: 'partial', mislukt: 'failed' };
/** Version 1 comes from Havenboek, the first version of this app. It had Dutch field names. What doesn't fit is left as it is, `check` reports it. */
function fromHavenboek(b: Obj): Obj {
  const name = (n: unknown) => (typeof n === 'string' ? n.replace(/^(Missionary|Assassin) en /, '$1 and ') : n);
  const each = (x: unknown, f: (o: Obj) => Obj) => (Array.isArray(x) ? x.map((o: unknown) => (isObj(o) ? f(o) : o)) : x);
  const file = { app: APP, version: b.versie, created: b.gemaakt, data: b.gegevens }, g = b.gegevens;
  if (!isObj(g)) return file;
  const { doel, up, voy, log, ...rest } = g;
  const data: Obj = { ...rest, target: doel, up, voy, log: each(log, (l) => ({ ...l, name: name(l.name), status: OLD_STATUS[String(l.status)] ?? l.status })) };
  if (isObj(up)) data.up = { have: up.have, region: up.regio };
  if (isObj(voy)) data.voy = { ...voy, ship: each(voy.ship, (s) => ({ ...s, v: name(s.v) })), have: isObj(voy.have) ? Object.fromEntries(Object.entries(voy.have).map(([k, v]) => [name(k), v])) : voy.have };
  return { ...file, data };
}

/**
 * Reads and checks a file. Throws an Error if it isn't a file of this app.
 * Values that are wrong are listed in `problems`, and are left out or limited in `port`.
 */
export function parseFile(text: string): ParsedFile {
  let b: unknown;
  try { b = JSON.parse(text.replace(/^\uFEFF/, '').trim()); } catch { throw new Error(say('This is not a readable JSON file. Part of the text may be missing.', 'Dit is geen leesbaar JSON-bestand. Misschien is een deel van de tekst weggevallen.')); }
  if (isObj(b) && b.app === 'havenboek') b = fromHavenboek(b);
  if (!isObj(b) || b.app !== APP) throw new Error(say('This file does not come from PoP Manager.', 'Dit bestand komt niet uit PoP Manager.'));
  if (typeof b.version !== 'number' || !Number.isInteger(b.version) || b.version < 1) throw new Error(say('The version number in this file is wrong.', 'Het versienummer in dit bestand klopt niet.'));
  if (b.version > FILE_VERSION) throw new Error(say('This file comes from a newer PoP Manager. Refresh the app first.', 'Dit bestand komt uit een nieuwere PoP Manager. Ververs eerst de app.'));
  const created = new Date(typeof b.created === 'string' ? b.created : NaN);
  if (isNaN(created.getTime())) throw new Error(say('The date in this file is wrong.', 'De datum in dit bestand klopt niet.'));
  if (!isObj(b.data)) throw new Error(say('There is no data in this file.', 'Er staan geen gegevens in dit bestand.'));
  const problems: string[] = [];
  return { port: check(b.data, problems), created, problems };
}

function check(g: Obj, problems: string[]): Port {
  const error = (where: string) => { problems.push(where); };
  const obj = (x: unknown, where: string): Obj => { if (isObj(x)) return x; if (x !== undefined) error(where); return {}; };
  const list = (x: unknown, where: string, max: number): unknown[] => {
    if (x === undefined) return [];
    if (!Array.isArray(x)) { error(where); return []; }
    if (x.length > max) error(`${where}: ${say('too many entries', 'te veel regels')}`);
    return x.slice(0, max);
  };
  const num = (x: unknown, where: string, min: number, max: number, whole = true): number => {
    if (typeof x !== 'number' || !Number.isFinite(x)) { error(where); return min; }
    const y = Math.max(min, Math.min(max, whole ? Math.round(x) : x));
    if (y !== x) error(where);
    return y;
  };
  const text = (x: unknown, where: string, max = 100): string => {
    if (typeof x !== 'string') { error(where); return ''; }
    if (x.length > max) error(where);
    return x.slice(0, max);
  };
  const stats = (x: unknown, where: string, max = 100000): Stats => {
    if (!Array.isArray(x) || x.length !== 3) { error(where); return [0, 0, 0]; }
    return x.map((v) => num(v, where, 0, max)) as Stats;
  };
  const ticks = (x: unknown, where: string): Record<string, boolean> => {
    const out: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(obj(x, where))) {
      if (typeof v !== 'boolean' || k === '__proto__') error(where); else if (v) out[k] = true;
    }
    return out;
  };
  const types = new Set([...RES, ...GOODS].map(([k]) => k));
  /** Only known resources and trade goods. */
  const amounts = (x: unknown, where: string, isStock = false): Amounts => {
    const out: Amounts = {};
    for (const [k, v] of Object.entries(obj(x, where))) {
      if (!types.has(k)) { error(`${where}: ${say('unknown type', 'onbekende soort')}`); continue; }
      const n = num(v, `${where}: ${k}`, isStock ? 0 : -9999999, 9999999);
      out[k] = isStock ? clamp(k, n) : n;
      if (out[k] !== n) error(`${where}: ${k}`);
    }
    return out;
  };
  const isType = (t: unknown): t is CrewType => typeof t === 'string' && Object.keys(CT).includes(t);

  const h = emptyPort();
  h.stock = amounts(g.stock, say('stock', 'voorraad'), true);

  const roster = obj(g.roster, 'crew');
  list(roster.s, 'crew', SLOTS).forEach((c, i) => {
    if (c === null) return;
    const where = `crew ${say('in slot', 'op plek')} ${i + 1}`, o = obj(c, where);
    let out: Crew | null = null;
    if (o.t === 'x') out = { t: 'x', n: text(o.n, where, 40), v: stats(o.v, where) };
    else if (isType(o.t)) out = { t: o.t, l: num(o.l, `${where}: level`, 0, 10) };
    else error(where);
    h.roster.s[i] = out;
  });
  for (const [k, v] of Object.entries(obj(roster.goal, say('goal', 'doel')))) isType(k) ? (h.roster.goal[k] = num(v, say('goal', 'doel'), 0, SLOTS)) : error(say('goal', 'doel'));

  list(g.caps, 'captains', CAPTAINS).forEach((c, i) => {
    if (c === null) return;
    const where = `captain ${i + 1}`, o = obj(c, where);
    h.caps[i] = { n: text(o.n, where, 40), v: stats(o.v, where), p: stats(o.p, `${where}: traits`, 100) };
  });

  const parts = obj(g.parts, say('ship', 'schip')), known = new Set(Object.values(PARTS).flat().map((p) => p[0]));
  for (const k in ticks(parts.own, say('ship parts', 'onderdelen'))) known.has(k) ? (h.parts.own[k] = true) : error(say('unknown ship part', 'onbekend onderdeel'));
  if (parts.pct !== undefined) h.parts.pct = stats(parts.pct, 'shipwright', 100);
  if (parts.ch !== undefined) h.parts.ch = num(parts.ch, say('chimes bonus', 'chimes-bonus'), 0, 100);
  if (parts.cc !== undefined) h.parts.cc = num(parts.cc, 'Command Centre', 0, 3) as CommandCentre;
  h.parts.totem = parts.totem === true;

  const up = obj(g.up, 'upgrades'), upgrades = new Set(REGIONS.flatMap((r) => r.u.map((u) => u.n)));
  for (const k in ticks(up.have, 'upgrades')) upgrades.has(k) ? (h.up.have[k] = true) : error(say('unknown upgrade', 'onbekende upgrade'));
  if (up.region !== undefined && up.region !== null) h.up.region = num(up.region, say('region', 'regio'), 0, LAST_REGION);
  if (g.target !== undefined) typeof g.target === 'string' && isG(g.target) ? (h.target = g.target) : error(say('trade good goal', 'doel voor trade goods'));

  const tasks = obj(g.tasks, say('plans', 'plannen'));
  h.tasks.items = list(tasks.items, say('plans', 'plannen'), 200).map((x) => { const o = obj(x, 'plan'); return { id: text(o.id, 'plan'), t: text(o.t, 'plan'), c: amounts(o.c, 'plan') }; });
  h.tasks.done = ticks(tasks.done, say('plans', 'plannen'));
  h.routine = list(g.routine, say('daily tasks', 'dagtaken'), 100).map((x) => { const o = obj(x, say('daily task', 'dagtaak')); return { id: text(o.id, say('daily task', 'dagtaak')), t: text(o.t, say('daily task', 'dagtaak')) }; });
  const day = obj(g.day, say('day', 'dag'));
  h.day = { key: day.key === undefined ? '' : text(day.key, say('day', 'dag'), 10), done: ticks(day.done, say('day', 'dag')) };
  const week = obj(g.week, 'week');
  h.week = { key: week.key === undefined ? '' : text(week.key, 'week', 10), done: ticks(week.done, 'week') };

  for (const [k, v] of Object.entries(obj(g.prices, say('prices', 'prijzen')))) {
    if (!PROD.some((p) => p[0] === k)) { error(say('prices: unknown product', 'prijzen: onbekend product')); continue; }
    const o = obj(v, say('prices', 'prijzen')), p: { v?: number; on?: boolean } = {};
    if (o.v !== undefined) p.v = num(o.v, say('prices', 'prijzen'), 0, 1e12);
    if (o.on !== undefined) typeof o.on === 'boolean' ? (p.on = o.on) : error(say('prices', 'prijzen'));
    h.prices[k] = p;
  }

  h.own = list(g.own, say('own voyages', 'eigen voyages'), 200).map((x) => {
    const o = obj(x, say('own voyage', 'eigen voyage'));
    let r = text(o.r, say('own voyage', 'eigen voyage'));
    if (!types.has(r)) { error(say('own voyage: unknown reward', 'eigen voyage: onbekende beloning')); r = 'chimes'; }
    return { id: text(o.id, say('own voyage', 'eigen voyage')), n: text(o.n, say('own voyage', 'eigen voyage'), 60), q: stats(o.q, say('own voyage', 'eigen voyage'), 9999999), r, a: num(o.a, say('own voyage', 'eigen voyage'), 0, 9999999) };
  });
  const voy = obj(g.voy, say('choices', 'keuzes'));
  list(voy.ship, say('choices', 'keuzes'), SHIPS).forEach((x, i) => { const o = obj(x, say('choices', 'keuzes')); h.voy.ship[i] = { v: text(o.v, say('choices', 'keuzes')), m: o.m === true }; });
  h.voy.have = ticks(voy.have, say('choices', 'keuzes'));
  if (voy.prio !== undefined) voy.prio === 'goods' || voy.prio === 'chimes' ? (h.voy.prio = voy.prio) : error(say('choices', 'keuzes'));

  const busyShips = new Set<number>();
  h.log = list(g.log, say('log', 'logboek'), 100000).flatMap((x) => {
    const where = say('log', 'logboek'), o = obj(x, where), status = o.status as LogStatus, before = problems.length;
    if (!['out', 'success', 'partial', 'failed'].includes(status)) error(where);
    const l = {
      id: text(o.id, where), ship: num(o.ship, where, 0, SHIPS - 1), name: text(o.name, where), rew: amounts(o.rew, where),
      sent: num(o.sent, where, 0, 8e15), back: num(o.back, where, 0, 8e15), status,
      crew: list(o.crew, where, 5).map((n) => num(n, where, 0, SLOTS - 1)), cap: num(o.cap, where, 0, CAPTAINS - 1), p: num(o.p, where, 0, 100),
      ...(o.got === undefined ? {} : { got: amounts(o.got, where) }),
    };
    if (status === 'out') { if (busyShips.has(l.ship)) error(say(`log: ship ${l.ship + 1} has set sail twice`, `logboek: schip ${l.ship + 1} is twee keer uitgevaren`)); busyShips.add(l.ship); }
    return problems.length === before ? [l] : []; // a broken entry would keep crew busy for no reason
  }).sort((a, b) => b.sent - a.sent);
  return h;
}
