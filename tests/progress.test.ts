import test from 'node:test';
import assert from 'node:assert/strict';
import { base, boosts, shares, solo } from '../src/core/calc.ts';
import { parseFile, serialize } from '../src/core/file.ts';
import { formatTime, captainGoal, focus, savedPercent, hasUpgrade, parseTime, openUpgrades, regionOf, findUpgrade, nextUpgrade, weekKey, setUpgrade } from '../src/core/progress.ts';
import { emptyPort } from '../src/core/port.ts';
import { FINAL_CREW, ICONS, REGIONS } from '../src/data/kags.ts';
import { GOODS, NM, PARTS, V } from '../src/data/tables.ts';
import { samplePort } from './sample.ts';

test("upgrades: totals per region equal Kags' guide", () => {
  const sum = (i: number) => REGIONS[i].u.reduce<Record<string, number>>((a, u) => { for (const k in u.c) a[k] = (a[k] ?? 0) - u.c[k]; return a; }, {});
  assert.deepEqual(sum(0), { chimes: 1380, bamboo: 1310 });
  assert.deepEqual(sum(1), { chimes: 7800, gunpowder: 6400 });
  assert.deepEqual(sum(2), { chimes: 15200, slate: 13500, bamboo: 6600 });
  assert.deepEqual(sum(3), { chimes: 29400, cherrywood: 18700, slate: 1000, bamboo: 2000 });
  assert.deepEqual(sum(4), { chimes: 59000, jade: 35900, cherrywood: 14000 });
  assert.deepEqual(sum(5), { chimes: 107000, steel: 58200, slate: 3000, cherrywood: 5000, jade: 3000 });
  // Without crew: Kags' totals minus the crew in his list.
  assert.deepEqual(sum(6), { chimes: 238250 - 144750, terracotta: 53700 - 19750, steel: 5000 });
  assert.deepEqual(sum(7), { chimes: 312500 - 165000, azure: 130300 - 19800 });
});
test('upgrades: names are unique, resources exist and every ship part appears once', () => {
  const u = REGIONS.flatMap((r) => r.u);
  assert.equal(new Set(u.map((x) => x.n)).size, u.length);
  assert.ok(u.every((x) => Object.keys(x.c).every((k) => k in NM)));
  assert.deepEqual(u.flatMap((x) => x.part ?? []).sort(), Object.values(PARTS).flat().map((p) => p[0]).sort());
});
test('the next purchase follows the order and starts at the furthest region', () => {
  const h = emptyPort();
  assert.equal(regionOf(h), 0);
  assert.equal(nextUpgrade(h)!.u.n, 'Sturdy Rudder');
  const v = samplePort(3);
  assert.equal(regionOf(v), 7);
  assert.equal(nextUpgrade(v)!.u.n, 'Tengu Rudder');
  setUpgrade(v, findUpgrade('Tengu Rudder')!, true);
  assert.equal(nextUpgrade(v)!.u.n, 'Sovereign Warehouse');
  for (const u of openUpgrades(v, 7)) setUpgrade(v, u, true);
  assert.equal(nextUpgrade(v)!.region, 6);
  for (const r of REGIONS) for (const u of r.u) setUpgrade(v, u, true);
  assert.equal(nextUpgrade(v), null);
  setUpgrade(v, findUpgrade('Blackwater Hull')!, false);
  assert.equal(v.parts.own.Blackwater, undefined);
  assert.ok(!hasUpgrade(v, findUpgrade('Blackwater Hull')!));
});
test('saving: the resource you have the least of counts', () => {
  const h = emptyPort(), u = findUpgrade('Sovereign Warehouse')!;
  h.stock = { chimes: 200000, azure: 5000 };
  assert.equal(savedPercent(h, u), 25);
  h.stock.azure = 90000;
  assert.equal(savedPercent(h, u), 100);
});
test('the final crew is 25, captains per speciality and icons per trade good', () => {
  assert.equal(Object.values(FINAL_CREW).reduce((a, n) => a + n, 0), 25);
  assert.deepEqual(captainGoal(samplePort()), [[1, 2], [0, 1], [0, 2]]);
  for (const [k] of GOODS) assert.equal(ICONS[k].reduce((a, [, n]) => a + n, 0), 3);
});
test('the focus moves to The Loop when the trade good of The Shield is out', () => {
  const h = samplePort();
  assert.equal(focus(h), 'The Shield');
  h.log = [{ id: 'a', ship: 0, name: 'Ancient Bonus', rew: {}, sent: 1, back: 2, status: 'out', crew: [], cap: 0, p: 1 }];
  assert.equal(focus(h), 'The Loop');
  assert.equal(focus(emptyPort()), null);
});
test('boosts: as many as needed for 100%, and null if impossible', () => {
  const b = base(samplePort(3)), o = solo(b, [17800, 17800, 17800], false)!, n = boosts([17800, 17800, 17800], o)!;
  shares([17800, 17800, 17800], o).forEach((d, j) => {
    assert.ok(d! * (1 + n[j] / 10) + 0.1 >= 1 - 1e-9);
    if (n[j]) assert.ok(d! * (1 + (n[j] - 1) / 10) + 0.1 < 1);
  });
  assert.deepEqual(boosts([100, 0, 0], o), [0, 0, 0]);
  assert.equal(boosts([90000, 0, 0], o), null);
});
test('reading and showing times', () => {
  assert.equal(parseTime('10:40'), 10 + 40 / 60);
  assert.equal(parseTime('10,5'), 10.5);
  assert.equal(parseTime(' 12 '), 12);
  for (const t of ['', 'x', '0:05', '10:75', '999', '-4']) assert.equal(parseTime(t), null, t);
  assert.equal(formatTime(640 / 60), '10:40');
  assert.equal(formatTime(9.999), '10:00');
});
test('the week starts on Wednesday at 00:00 UTC', () => {
  const k = (t: string) => weekKey(Date.parse(t));
  assert.equal(k('2026-12-29T15:00:00Z'), '2026-12-23');
  assert.equal(k('2026-12-29T23:59:59Z'), '2026-12-23');
  assert.equal(k('2026-12-30T00:00:00Z'), '2026-12-30');
});
test('a file of version 0.3.0 without the newer fields loads without problems', () => {
  const b = JSON.parse(serialize(samplePort(3)));
  for (const k of ['up', 'target', 'week']) delete b.data[k];
  delete b.data.parts.totem;
  const g = parseFile(JSON.stringify(b));
  assert.deepEqual(g.problems, []);
  assert.deepEqual(g.port, samplePort(3));
});
test('voyages of adventurers in the guide are in the list', () => {
  assert.deepEqual(V.find((v) => v[0] === 'Architect: Pleasing to the Eye')!.slice(1), [0, 20480, 20480, { pearls: 4, koi: 4 }]);
});
