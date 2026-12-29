import test from 'node:test';
import assert from 'node:assert/strict';
import { assign, auto, base, builds, ccOutcomes, ctx, dp, front, tradeAdvice, jobList, mult, pct, plan, rew, solo, teams, addAmounts, victim } from '../src/core/calc.ts';
import { emptyPort, type Port } from '../src/core/port.ts';
import type { Stats } from '../src/data/tables.ts';
import { samplePort } from './sample.ts';

const chance = (h: Port, q: Stats, merchant = false) => pct(solo(base(h), q, merchant)?.p ?? 0);

// Requirement, chance without Command Centre and with tier 3.
// Checked with the first version, which multiplied by 1.10 for tier 3. Kags adds 10 percentage points, so the last column follows that.
const TABLE: [string, Stats, number, number][] = [
  ['28,500 morale', [28500, 0, 0], 100, 100],
  ['28,500 combat', [0, 28500, 0], 100, 100],
  ['28,500 seafaring', [0, 0, 28500], 100, 100],
  ['35,625 morale', [35625, 0, 0], 87, 97],
  ['35,625 combat', [0, 35625, 0], 84, 94],
  ['35,625 seafaring', [0, 0, 35625], 85, 95],
  ['20,480 morale and seafaring', [20480, 0, 20480], 83, 93],
  ['20,480 combat and seafaring', [0, 20480, 20480], 80, 90],
  ['17,800 for all three', [17800, 17800, 17800], 71, 81],
  ['11,400 for all three', [11400, 11400, 11400], 100, 100],
];
for (const [name, req, without, tier3] of TABLE) {
  test(`chance for ${name}: ${without}%, and ${tier3}% with Command Centre tier 3`, () => {
    assert.equal(chance(samplePort(0), req), without);
    assert.equal(chance(samplePort(3), req), tier3);
  });
}

test('the shipwright bonus is rounded down to 2 decimals', () => {
  const p = { own: {}, pct: [5, 5, 8] as Stats, ch: 0, cc: 0 as const, totem: false };
  assert.deepEqual(mult(p, { n: 'a', v: [0, 0, 0], p: [0, 1, 1] }), [1.05, 1.06, 1.09]); // 1.0605 and 1.0908
});

test('solidarity counts all types and the captain, and not twice with two Exiles', () => {
  const g = (t: string, n: number) => ({ t, v: [0, 0, 0] as Stats, i: Array.from({ length: n }, (_, i) => i) });
  const one = teams([g('ex', 1), g('gu', 4)], false).find((t) => t.n.length === 2)!;
  assert.deepEqual(one.v, [375, 375, 375]);
  const two = teams([g('ex', 2), g('gu', 3)], false).find((t) => t.n.length === 2)!;
  assert.deepEqual(two.v, [375, 375, 375]);
  assert.deepEqual(teams([g('gu', 5)], false)[0].v, [0, 0, 0]);
});

test('an Exile at level 0 is a group of its own', () => {
  assert.equal(base(samplePort()).G.filter((g) => g.t === 'ex').length, 2);
});

test('a Merchant gives 33% more, rounded down, also for trade goods', () => {
  assert.deepEqual(rew({ bones: 8 }, true), { bones: 10 });
  assert.deepEqual(rew({ chimes: 3825, azure: 560 }, true), { chimes: 5087, azure: 744 });
  assert.deepEqual(rew({ chimes: 1000 }, false, 5), { chimes: 1050 });
});

test('a voyage with a Merchant brings exactly one Merchant and four others', () => {
  const o = solo(base(samplePort()), [11400, 11400, 11400], true)!, b = base(samplePort());
  assert.equal(o.t.n.filter(([g]) => b.G[g].t === 'mer').reduce((a, [, n]) => a + n, 0), 1);
  assert.equal(o.t.n.reduce((a, [, n]) => a + n, 0), 5);
});

test('front only keeps the best ships', () => {
  assert.equal(front([{ v: [1, 1, 1] as Stats }, { v: [2, 1, 1] as Stats }, { v: [0, 3, 0] as Stats }]).length, 2);
  assert.deepEqual(builds({}), [{ r: 'None', d: 'None', h: 'None', v: [0, 0, 0] }]);
});

test('four ships use nobody twice', () => {
  const h = samplePort(3);
  h.voy.ship = [{ v: 'Tengu: To the Skies!', m: false }, { v: 'Ancient Bonus', m: false }, { v: 'Obsidian Chi', m: true }, { v: 'Pinching Spice', m: false }];
  const p = plan(h), crew = p.flatMap((x) => x!.crew);
  assert.equal(crew.length, 20);
  assert.equal(new Set(crew).size, 20);
  assert.equal(new Set(p.map((x) => x!.c.i)).size, 4);
});

test('assign is never worse than filling ships in order', () => {
  const h = samplePort(3), X = ctx(h), L = ([[35625, 0, 0], [20480, 0, 20480]] as Stats[]).map((q) => jobList(X, q, false));
  const loose = (l: typeof L) => assign([l[0]], X.G).sc;
  assert.ok(assign(L, X.G).sc >= loose(L));
});

test('crew and captains at sea are not assigned again', () => {
  const h = samplePort();
  h.log = [{ id: 'a', ship: 0, name: 'x', rew: {}, sent: 1, back: 2, status: 'out', crew: [0, 1, 2, 3, 22], cap: 0, p: 100 }];
  h.voy.ship[0] = { v: 'I Spy', m: false };
  h.voy.ship[1] = { v: 'The Seven Great Toads', m: false };
  const p = plan(h);
  assert.equal(p[0], undefined);
  assert.notEqual(p[1]!.c.i, 0);
  assert.ok(p[1]!.crew.every((i) => ![0, 1, 2, 3, 22].includes(i)));
});

test('automatic picking only uses ticked voyages', () => {
  const h = samplePort(3);
  assert.deepEqual(auto(h), { error: 'nothing-ticked' });
  h.voy.have = { 'Ancient Bonus': true, 'I Spy': true };
  const a = auto(h);
  assert.ok('ship' in a);
  assert.deepEqual(a.ship.map((s) => s.v).filter(Boolean).sort(), ['Ancient Bonus', 'I Spy']);
});

test('an empty port gives no errors', () => {
  const h = emptyPort();
  h.voy.ship[0].v = 'Ancient Bonus';
  h.voy.have = { 'Ancient Bonus': true };
  assert.equal(solo(base(h), [100, 0, 0], false), null);
  assert.equal(plan(h)[0], undefined);
  assert.ok('ship' in auto(h));
});

test('three readings of the Command Centre', () => {
  assert.deepEqual(ccOutcomes(0.8 + 0.1, 3), { times: 88, plus: 90, req: 88 });
  assert.deepEqual(ccOutcomes(0.5, 0), { times: 50, plus: 50, req: 50 });
});

test('value of trade goods and advice for The Trader', () => {
  const h = emptyPort();
  assert.equal(dp(h, 'bones', 12)[12][0], 4691680 + 747393);
  h.stock = { azure: 10000, bones: 240 };
  assert.deepEqual({ ...tradeAdvice(h, 'bones', 'azure'), value: 0 }, { type: 'take', n: 10, price: 859, max: 15, setAside: 0, value: 0 });
  h.stock.bones = 250;
  assert.equal(tradeAdvice(h, 'bones', 'azure').type, 'full');
  h.stock = { azure: 13000 };
  assert.equal(tradeAdvice(h, 'chi', 'azure').type, 'not-now'); // 15 × 859 is set aside for bones
  assert.equal(tradeAdvice(h, 'pearls', 'azure').type, 'skip');
});

test('the stock stays between 0 and the maximum', () => {
  assert.deepEqual(addAmounts({ bones: 248, chimes: 5 }, { bones: 8, chimes: -10 }), { bones: 250, chimes: 0 });
});

test('new crew replaces someone who does not fit the goal', () => {
  const h = samplePort();
  h.roster.goal = { gu: 7, zh: 7, st: 7, ex: 3, mer: 1 };
  assert.equal(h.roster.s[victim(h)!]!.t, 'gu');
});
