// The calculation, without screen code.
import { CT, GOODS, PARTS, PROD, RES, TR, V, MAX_GOOD, isG, type Amounts, type CrewType, type Product, type Stats } from '../data/tables.ts';
import { MAX_BOOST } from '../data/kags.ts';
import { away, cn, count, cs, level, st, SHIPS, type Captain, type CommandCentre, type Port, type ShipChoice } from './port.ts';
import { say } from './language.ts';

const THREE = [0, 1, 2] as const;
const sum = (v: Stats): number => v[0] + v[1] + v[2];

// ---------- voyages ----------
export type Voyage = { id: string; name: string; req: Stats; reward: Amounts; own: boolean };
const FIXED: Voyage[] = V.map(([name, m, c, s, reward]) => ({ id: name, name, req: [m, c, s], reward, own: false }));
export const VOY = (h: Port): Voyage[] => [
  ...FIXED,
  ...h.own.map((o): Voyage => ({ id: o.id, name: o.n, req: o.q, reward: o.a ? { [o.r]: o.a } : {}, own: true })),
];
export const findV = (h: Port, id: string | undefined): Voyage | undefined => (id ? VOY(h).find((v) => v.id === id) : undefined);
export const isGv = (v: Voyage): boolean => Object.keys(v.reward).some(isG);

/** Reward, 33% higher with a Merchant and rounded down. Then the player's own chimes bonus. */
export const rew = (r: Amounts, merchant: boolean, chimesBonus = 0): Amounts =>
  Object.fromEntries(Object.entries(r).map(([k, n]) => {
    const x = merchant ? Math.floor((n * 133) / 100) : n;
    return [k, k === 'chimes' ? Math.floor((x * (100 + chimesBonus)) / 100) : x];
  }));

// ---------- crew in groups ----------
/** Equal crew members together. i = slots in the Crew Roster. */
export type Group = { t: string; v: Stats; i: number[] };
export function groups(h: Port, free: boolean): Group[] {
  const busy = new Set(free ? away(h).flatMap((l) => l.crew) : []);
  const make = (key: (i: number) => string): Group[] => {
    const m = new Map<string, Group>();
    h.roster.s.forEach((c, i) => {
      if (!c || busy.has(i)) return;
      const v = cs(c), k = key(i);
      let g = m.get(k);
      if (!g) m.set(k, (g = { t: c.t === 'x' ? 'x' + cn(c) : c.t, v, i: [] }));
      g.i.push(i);
      if (sum(v) < sum(g.v)) g.v = v; // the weakest counts when merging, so the chance is never too high
    });
    return [...m.values()];
  };
  const c = (i: number) => h.roster.s[i]!;
  const fine = make((i) => { const x = c(i); return x.t === 'x' ? 'x' + i : x.t + x.l; });
  return fine.length > 12 ? make((i) => { const x = c(i); return x.t === 'x' ? 'x' + cn(x) : x.t; }) : fine;
}

/** Team: n = [group, amount], v = total stats, including solidarity. */
export type Team = { n: [group: number, amount: number][]; v: Stats };
export function teams(G: Group[], merchant: boolean): Team[] {
  const N = G.map((_, i) => i).filter((i) => G[i].t !== 'mer');
  const M = G.map((_, i) => i).filter((i) => G[i].t === 'mer');
  const out: Team[] = [];
  if (merchant && !M.length) return out;
  const size = Math.min(merchant ? 4 : 5, N.reduce((a, i) => a + G[i].i.length, 0));
  const go = (p: number, left: number, c: Team['n']): void => {
    if (!left) {
      for (const x of merchant ? M : [-1]) {
        const n = x >= 0 ? [...c, [x, 1] as [number, number]] : c;
        if (!n.length) continue;
        const types = new Set(n.map(([i]) => G[i].t));
        const solidarity = types.has('ex') ? 125 * (types.size + 1) : 0; // +1: the captain counts as a type
        out.push({ n, v: THREE.map((j) => n.reduce((a, [i, q]) => a + G[i].v[j] * q, solidarity)) as Stats });
      }
      return;
    }
    if (p >= N.length) return;
    for (let q = Math.min(left, G[N[p]].i.length); q >= 0; q--) go(p + 1, left - q, q ? [...c, [N[p], q]] : c);
  };
  go(0, size, []);
  return out;
}

/** Drops everything that isn't better at any stat than something else. */
export function front<T extends { v: Stats }>(a: T[]): T[] {
  const out: T[] = [];
  for (const x of [...a].sort((p, q) => sum(q.v) - sum(p.v))) {
    if (!out.some((y) => y.v[0] >= x.v[0] && y.v[1] >= x.v[1] && y.v[2] >= x.v[2])) out.push(x);
  }
  return out;
}

// ---------- ship and captain ----------
export type Ship = { r: string; d: string; h: string; v: Stats };
export function builds(own: Record<string, boolean>): Ship[] {
  const none = say('None', 'Geen'), owned = (l: 'r' | 'd' | 'h') => {
    const o = PARTS[l].filter((p) => own[p[0]]);
    return o.length ? o : [[none, 0, 0, 0] as (typeof PARTS)['r'][number]];
  };
  const D = owned('d'), out: Ship[] = [];
  for (const a of owned('r')) D.forEach((d, i) => D.slice(i).forEach((e) => owned('h').forEach((h) => out.push({
    r: a[0],
    d: d[0] !== e[0] ? `${d[0]} ${say('and', 'en')} ${e[0]}` : d[0] === none ? none : '2x ' + d[0],
    h: h[0],
    v: ([1, 2, 3] as const).map((j) => a[j] + d[j] + e[j] + h[j]) as Stats,
  }))));
  return front(out);
}

export const CC_PERCENT: Record<CommandCentre, number> = { 0: 0, 1: 3, 2: 6, 3: 10 };
/** Shipwright bonus × captain traits, rounded down to 2 decimals. The Command Centre is only added to the chance. */
export const mult = (parts: Port['parts'], c: Captain): Stats => THREE.map((j) =>
  Math.floor((100 + parts.pct[j]) * (1 + c.p[j] / 100) + 1e-6) / 100) as Stats;

/** cc = what the Command Centre adds to the chance. */
export type SlottedCaptain = Captain & { i: number; m: Stats; cc: number };
export const captains = (h: Port): SlottedCaptain[] =>
  h.caps.flatMap((c, i) => (c && c.n ? [{ ...c, i, m: mult(h.parts, c), cc: CC_PERCENT[h.parts.cc] / 100 }] : []));

export const pct = (p: number): number => Math.min(100, Math.floor(p * 100 + 1e-6));

/** The part of the requirement reached per stat, without the Command Centre. A stat without a requirement is null. */
export const shares = (q: Stats, o: { t: Team; c: SlottedCaptain; s: Ship }): (number | null)[] =>
  THREE.map((j) => (q[j] ? ((o.t.v[j] + o.c.v[j] + o.s.v[j]) * o.c.m[j]) / q[j] : null));
/** How many +10% boosts per stat are needed for 100%, or null if three per stat is not enough. */
export function boosts(q: Stats, o: { t: Team; c: SlottedCaptain; s: Ship }): Stats | null {
  const n = shares(q, o).map((d) => (d === null || d + o.c.cc >= 1 ? 0 : d ? Math.ceil(((1 - o.c.cc) / d - 1) * 10 - 1e-9) : 99));
  return n.every((x) => x <= MAX_BOOST) ? (n as Stats) : null;
}
function chanceWith(q: Stats, t: Team, c: SlottedCaptain, s: Ship): number {
  let p = 9;
  for (let j = 0; j < 3; j++) if (q[j]) p = Math.min(p, ((t.v[j] + c.v[j] + s.v[j]) * c.m[j]) / q[j]);
  return p + c.cc;
}

// ---------- one voyage ----------
/** Everything needed for a single calculation. */
export type Base = { G: Group[]; B: Ship[]; C: SlottedCaptain[]; plain: Team[]; merchant: Team[] };
export function base(h: Port): Base {
  const G = groups(h, false);
  return { G, B: builds(h.parts.own), C: captains(h), plain: front(teams(G, false)), merchant: front(teams(G, true)) };
}
export type Solution = { p: number; t: Team; c: SlottedCaptain; s: Ship };
export function solo(b: Base, q: Stats, merchant: boolean): Solution | null {
  let best: Solution | null = null;
  for (const c of b.C) for (const t of merchant ? b.merchant : b.plain) for (const s of b.B) {
    const p = chanceWith(q, t, c, s);
    if (p > (best?.p ?? 0) + 1e-9) best = { p, t, c, s };
  }
  return best;
}

/** The three readings of the Command Centre. Kags and Ports Ultimate Helper add it, so the app does too. p is the chance according to the app. */
export function ccOutcomes(p: number, cc: CommandCentre): { times: number; plus: number; req: number } {
  const f = CC_PERCENT[cc] / 100, bare = p - f;
  return { times: pct(bare * (1 + f)), plus: pct(bare + f), req: pct(bare / ({ 0: 1, 1: 0.97, 2: 0.93, 3: 0.9 } as const)[cc]) };
}

// ---------- four ships ----------
/** A possible setup for one ship. P = chance in percent, w = sum of the stats (lower is more economical). */
export type Job = Solution & { P: number; w: number };
export type Ctx = { G: Group[]; T: { plain: Team[]; merchant: Team[] }; C: SlottedCaptain[]; B: Ship[] };
export function ctx(h: Port): Ctx {
  const G = groups(h, true), gone = new Set(away(h).map((l) => l.cap));
  return { G, T: { plain: teams(G, false), merchant: teams(G, true) }, C: captains(h).filter((c) => !gone.has(c.i)), B: builds(h.parts.own) };
}
export function jobList(X: Ctx, q: Stats, merchant: boolean): Job[] {
  const out: Job[] = [];
  for (const t of merchant ? X.T.merchant : X.T.plain) for (const c of X.C) {
    let p = 0, s: Ship | null = null;
    for (const b of X.B) {
      const x = chanceWith(q, t, c, b);
      if (x > p) { p = x; s = b; }
    }
    if (s) out.push({ t, c, s, p, P: pct(p), w: sum(t.v) + sum(c.v) });
  }
  return out.sort((a, b) => b.P - a.P || a.w - b.w);
}
export const perms = (n: number): number[][] =>
  n < 2 ? [[...Array(n).keys()]] : perms(n - 1).flatMap((p) => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)]));

/** Compares every order of ships. Nobody is used twice. */
export function assign(L: Job[][], G: Group[], W?: number[]): { sc: number; r: (Job | undefined)[] } {
  let best: { sc: number; r: (Job | undefined)[] } | null = null;
  for (const order of perms(L.length)) {
    const left = G.map((g) => g.i.length), used = new Set<number>(), r: (Job | undefined)[] = Array(L.length).fill(undefined);
    let sc = 0;
    for (const j of order) {
      const x = L[j].find((k) => !used.has(k.c.i) && k.t.n.every(([i, q]) => left[i] >= q));
      if (!x) continue;
      r[j] = x;
      used.add(x.c.i);
      x.t.n.forEach(([i, q]) => (left[i] -= q));
      sc += (x.P / 100) ** 2 * (W?.[j] ?? 1) - x.w * 1e-9;
    }
    if (!best || sc > best.sc) best = { sc, r };
  }
  return best!;
}

export type Assignment = Job & { crew: number[] };
/** The division over the chosen voyages. crew = slots in the Crew Roster. */
export function plan(h: Port, X: Ctx = ctx(h)): (Assignment | undefined)[] {
  const out: (Assignment | undefined)[] = Array(SHIPS).fill(undefined), busy = new Set(away(h).map((l) => l.ship));
  const J = out.flatMap((_, i) => {
    const v = busy.has(i) ? undefined : findV(h, h.voy.ship[i]?.v);
    return v ? [{ i, L: jobList(X, v.req, h.voy.ship[i].m) }] : [];
  });
  const A = assign(J.map((j) => j.L), X.G), ptr = X.G.map(() => 0);
  J.forEach(({ i }, j) => {
    const x = A.r[j];
    if (x) out[i] = { ...x, crew: x.t.n.flatMap(([g, q]) => { const r = X.G[g].i.slice(ptr[g], ptr[g] + q); ptr[g] += q; return r; }) };
  });
  return out;
}

export const val = (h: Port, v: Voyage): number =>
  Object.entries(v.reward).reduce((s, [k, n]) => s + (isG(k) ? n * unit(h, k) : 0), 0);
const weight = (h: Port, v: Voyage): number => {
  const chimes = v.reward.chimes || 0;
  return h.voy.prio === 'chimes' ? 0.3 + chimes / 1000 : isGv(v) ? 1.5 + val(h, v) / 1e6 : 0.3 + chimes / 20000;
};
/** Picks the best ticked voyages for the ships that are in port. */
export function auto(h: Port): { ship: ShipChoice[] } | { error: 'at-sea' | 'nothing-ticked' } {
  const busy = new Set(away(h).map((l) => l.ship)), free = Array.from({ length: SHIPS }, (_, i) => i).filter((i) => !busy.has(i));
  if (!free.length) return { error: 'at-sea' };
  const b = base(h), X = ctx(h);
  const H = VOY(h).filter((v) => h.voy.have[v.id])
    .map((v) => ({ v, w: weight(h, v), s: pct(solo(b, v.req, false)?.p ?? 0) }))
    .sort((p, q) => q.w * q.s * q.s - p.w * p.s * p.s).slice(0, 8)
    .map((x) => ({ ...x, L: jobList(X, x.v.req, false) }));
  if (!H.length) return { error: 'nothing-ticked' };
  const n = Math.min(free.length, H.length);
  let best: { sc: number; c: typeof H } | null = null;
  const rec = (k: number, c: typeof H): void => {
    if (c.length === n) {
      const a = assign(c.map((x) => x.L), X.G, c.map((x) => x.w));
      if (!best || a.sc > best.sc) best = { sc: a.sc, c };
      return;
    }
    for (let i = k; i < H.length; i++) rec(i + 1, [...c, H[i]]);
  };
  rec(0, []);
  const choice: typeof H = best!['c'];
  return { ship: Array.from({ length: SHIPS }, (_, i) => ({ v: choice[free.indexOf(i)]?.v.id ?? '', m: false })) };
}

// ---------- trade goods ----------
export const price = (h: Port, p: Product): number => h.prices[p[0]]?.v ?? p[4];
export const on = (h: Port, p: Product): boolean => h.prices[p[0]]?.on !== false;
/** Highest value of one trade good. */
export const unit = (h: Port, g: string): number =>
  Math.max(0, ...PROD.filter((p) => p[1] === g && on(h, p)).map((p) => price(h, p) / p[2]));
/** Best combination of products for every amount from 0 to n: [value, {product: amount}]. */
export function dp(h: Port, g: string, n: number): [number, Record<string, number>][] {
  const P = PROD.filter((p) => p[1] === g && on(h, p)), d: [number, Record<string, number>][] = [[0, {}]];
  for (let i = 1; i <= n; i++) {
    d[i] = d[i - 1];
    for (const p of P) if (p[2] <= i && d[i - p[2]][0] + price(h, p) > d[i][0]) {
      const c = { ...d[i - p[2]][1] };
      c[p[3]] = (c[p[3]] || 0) + 1;
      d[i] = [d[i - p[2]][0] + price(h, p), c];
    }
  }
  return d;
}

// ---------- goal, plans and The Trader ----------
/** Which crew is still missing for the goal: [type, amount]. */
export const missing = (h: Port): [CrewType, number][] => (Object.keys(CT) as CrewType[]).flatMap((t) => {
  const n = (h.roster.goal[t] || 0) - count(h, t);
  return n > 0 ? [[t, n] as [CrewType, number]] : [];
});
/** Shortages for a purchase. In costs, spending is negative. */
export const shortage = (h: Port, cost: Amounts): [string, number][] =>
  Object.entries(cost).filter(([k, n]) => st(h, k) + n < 0).map(([k, n]) => [k, -n - st(h, k)]);
/** What is set aside for open plans and new crew. */
export const reserve = (h: Port, r: string): number =>
  h.tasks.items.filter((o) => !h.tasks.done[o.id]).reduce((a, o) => a - (o.c[r] || 0), 0)
  + missing(h).reduce((a, [t, n]) => a - n * (CT[t][2][r] || 0), 0);

/** Slot for a new crew member: an empty one first, otherwise someone who doesn't fit the goal. */
export function victim(h: Port): number | null {
  const busy = new Set(away(h).flatMap((l) => l.crew)), R = h.roster.s, empty = R.findIndex((x) => !x);
  if (empty >= 0) return empty;
  const surplus = (t: CrewType) => count(h, t) - (h.roster.goal[t] || 0);
  let b: { i: number; k: [number, number] } | null = null;
  for (let i = 0; i < R.length; i++) {
    const c = R[i]!;
    if (busy.has(i) || (c.t !== 'x' && surplus(c.t) <= 0)) continue;
    const k: [number, number] = [c.t === 'x' ? 99 : surplus(c.t), -level(c)];
    if (!b || k[0] > b.k[0] || (k[0] === b.k[0] && k[1] > b.k[1])) b = { i, k };
  }
  return b?.i ?? null;
}

export type TradeAdvice = {
  type: 'skip' | 'take' | 'not-now' | 'not-enough' | 'full';
  /** How many to take, or for 'not-now' how many you could pay for. */
  n: number; price: number; max: number; setAside: number; value: number;
};
/** How many of trade good g to take when The Trader asks for resource r. */
export function tradeAdvice(h: Port, g: string, r: string): TradeAdvice {
  const i = RES.findIndex((x) => x[0] === r), price = TR[g][i], max = TR[g][0], u = unit(h, g), room = Math.max(0, MAX_GOOD - st(h, g));
  const setAside = reserve(h, r) + (g === 'bones' ? 0 : TR.bones[i] * TR.bones[0]);
  const n = Math.min(max, room, Math.floor(Math.max(0, st(h, r) - setAside) / price)), affordable = Math.min(max, room, Math.floor(st(h, r) / price));
  const a = { price, max, setAside, value: n * u };
  if (!room) return { ...a, type: 'full', n: 0 };
  if (u < 5000) return { ...a, type: 'skip', n: 0 };
  if (n > 0) return { ...a, type: 'take', n };
  return affordable > 0 ? { ...a, type: 'not-now', n: affordable } : { ...a, type: 'not-enough', n: 0 };
}

/** Adds amounts to the stock, between 0 and the maximum. */
export function addAmounts(stock: Amounts, o: Amounts, sign: 1 | -1 = 1): Amounts {
  const out = { ...stock };
  for (const k in o) out[k] = clamp(k, (out[k] || 0) + sign * o[k]);
  return out;
}
export const MAX_RES = 9999999;
export const clamp = (k: string, n: number): number => Math.max(0, Math.min(isG(k) ? MAX_GOOD : MAX_RES, n));
export const allTypes = [...RES, ...GOODS];
