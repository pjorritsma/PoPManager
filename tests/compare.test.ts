import assert from 'node:assert/strict';
import { test } from 'node:test';
import { copy, emptyPort, type Crew, type LogEntry } from '../src/core/port.ts';
import { chooseSlots } from '../src/core/pointing.ts';
import { dueNotices } from '../src/core/notices.ts';
import { levelFrom, nameFits, applyRoster, compareDetail, compareRoster, compareStock, sameCrew } from '../src/core/compare.ts';
import { CT, type CrewType, type Stats } from '../src/data/tables.ts';
import type { Detail, Roster } from '../src/reader/read.ts';

const pos = { x: 0, y: 0 };
const detail = (title: string, stats: Stats, bonus: Stats = [0, 0, 0]): Detail => ({ title, stats, bonus, speed: 0, pos });
const roster = (selected: number | null, slots: [CrewType | null, number | null][] = []): Roster => ({ selected, pos, slots: Array.from({ length: 25 }, (_, i) => ({ t: slots[i] ? slots[i][0] : 'gu', l: slots[i] ? slots[i][1] : 10, s: 0 })) });
const out = (id: string, ship: number, crew: number[]): LogEntry => ({ id, ship, name: 'x', rew: {}, sent: 1, back: 2, status: 'out', crew, cap: 0, p: 100 });

test('Stock: numbers that are too high or uncertain are not proposed', () => {
  const h = emptyPort();
  h.stock = { bones: 5, chimes: 7 };
  const v = Object.fromEntries(compareStock(h, { values: { bones: 251, chimes: 7, chi: 250 }, uncertain: ['plate'] }).map((x) => [x.k, x]));
  assert.ok(v.bones.doubt);
  assert.equal(v.plate.next, null);
  assert.ok(v.plate.doubt);
  assert.equal(v.chi.doubt + v.chimes.doubt, '');
});
test('The level follows from the stats, for every type and level', () => {
  for (const t of Object.keys(CT) as CrewType[]) for (let l = 0; l <= 10; l++) {
    const u = levelFrom(t, CT[t][1].map((b) => b * (1 + l / 10)) as Stats);
    assert.deepEqual([u.l, u.certain], [l, true], `${t} ${l}`);
  }
  assert.deepEqual([levelFrom('ex', [900, 900, 2930]).l, levelFrom('st', [0, 10, 4210]).l, levelFrom('mer', [1320, 0, 0]).l], [10, 10, 10]);
  assert.equal(levelFrom('mer', [1000, 0, 0]).certain, false);
});
test('Names with an unknown letter', () => {
  // D, P and X aren't known as title letters yet
  assert.ok(nameFits('KHARI?IAN E?ILE', 'Kharidian Exile') && nameFits('GU BO?YGUAR?', 'Gu Bodyguard') && nameFits('ZHONGHU ?LAYER', 'Zhonghu Player'));
  assert.ok(!nameFits('MORGAN SILVER', 'Morgan Skulltaker'));
  assert.ok(!nameFits('???????????', 'Azure Golem') && !nameFits('', ''));
});
test('Crew member: slot from the roster, and doubt if something is off', () => {
  const h = emptyPort(), good = compareDetail(h, detail('GU BODYGUARD', [0, 4200, 0]), roster(3));
  assert.deepEqual([good.type, good.slot, good.next, good.doubt], ['crew', 3, { t: 'gu', l: 10 }, []]);
  assert.ok(compareDetail(h, detail('GU BODYGUARD', [0, 2100, 0]), roster(3)).doubt.length, 'other level than the slot');
  assert.ok(compareDetail(h, detail('STARGAZER', [0, 0, 4200]), roster(3)).doubt.length, 'other type than the slot');
  assert.ok(compareDetail(h, detail('GU BODYGUARD', [0, 4200, 0]), null).doubt.length, 'no slot');
  assert.ok(compareDetail(h, detail('', [900, 900, 2930]), roster(3, [['gu', 10], ['gu', 10], ['gu', 10], ['ex', 10]])).doubt.length, 'no name');
  assert.equal(compareDetail(h, detail('SEA WITCH', [1, 2, 3]), roster(3)).next && compareDetail(h, detail('SEA WITCH', [1, 2, 3]), roster(3)).type, 'crew');
});
test('Captain: a known name keeps its slot and own bonus, a new one asks for a check', () => {
  const h = emptyPort();
  h.caps[2] = { n: 'Morgan Silver', v: [1, 2, 3], p: [1, 0, 0] };
  const a = compareDetail(h, detail('MORGAN SILVER', [1160, 1100, 1140], [0, 0, 1]), null);
  assert.deepEqual([a.type, a.slot, a.next, a.doubt], ['captain', 2, { n: 'Morgan Silver', v: [1160, 1100, 1140], p: [1, 0, 1] }, []]);
  const b = compareDetail(h, detail('WALTER WYTCHE', [1400, 720, 660]), null);
  assert.deepEqual([b.slot, b.type === 'captain' && b.next.n], [0, 'Walter Wytche']);
  assert.ok(b.doubt.length);
});
test('Roster: an unknown portrait or level is not applied silently', () => {
  const h = emptyPort();
  h.roster.s[0] = { t: 'gu', l: 4 };
  h.roster.s[1] = { t: 'ag', l: 2 };
  const v = compareRoster(h, roster(null, [['gu', null], [null, null], ['zh', null]]));
  assert.deepEqual([v[0].next, v[0].doubt], [{ t: 'gu', l: 4 }, '']);
  assert.deepEqual(v[1].next, { t: 'ag', l: 2 });
  assert.ok(v[1].doubt && v[2].doubt);
});
test('Roster: crew at sea moves along to the new slot', () => {
  const h = emptyPort(), c = (t: CrewType, l = 10): Crew => ({ t, l });
  h.roster.s.splice(0, 6, c('gu'), c('gu'), c('zh'), c('st'), c('ex', 0), c('ex'));
  h.log = [out('a', 0, [0, 2, 4]), out('b', 1, [1, 3])];
  const s = [...Array<Crew | null>(19).fill(null), c('ex'), c('ex', 1), c('st'), c('zh'), c('gu'), c('gu')];
  assert.equal(applyRoster(h, s), '');
  assert.deepEqual(h.log.map((l) => l.crew.map((i) => (s[i] as { t: string }).t)), [['gu', 'zh', 'ex'], ['gu', 'st']]);
  assert.equal(new Set(h.log.flatMap((l) => l.crew)).size, 5);
  const before = copy(h);
  assert.match(applyRoster(h, Array<null>(25).fill(null)), /at sea/);
  assert.deepEqual(h, before, 'nothing has changed after an error');
});
test('Pointing: searches by type and level, first this ship, then free, never crew at sea', () => {
  const r = roster(null);
  r.slots = r.slots.map((_, i) => ({ t: i < 12 ? 'gu' : 'ex', l: i === 24 ? 0 : 10, s: [1, 2, 3, 4, 0][Math.floor(i / 5)] }));
  const gu: Crew = { t: 'gu', l: 10 };
  const a = chooseSlots(r, [gu, gu, gu, gu, gu, gu, { t: 'ex', l: 0 }], 2, new Set([1]));
  assert.deepEqual(a, { slots: [5, 6, 7, 8, 9, 10, 24], missing: [] });
  assert.deepEqual(chooseSlots(r, Array<Crew>(8).fill(gu), 2, new Set([1])).missing, [gu]);
  assert.deepEqual(chooseSlots(r, [{ t: 'ex', l: 10 }], 1, new Set()).slots, [20], 'free comes before another ship');
  assert.equal(chooseSlots(r, [{ t: 'ex', l: 5 }, { t: 'x', n: 'a', v: [1, 1, 1] }], 1, new Set()).missing.length, 2);
});
test('Same crew in another order', () => {
  const a: Crew = { t: 'gu', l: 10 }, b: Crew = { t: 'zh', l: 1 };
  assert.ok(sameCrew([a, b, null], [null, a, b]) && !sameCrew([a, b], [a, a]));
});
test('Notices: once per ship, and chimes only in the last hour', () => {
  const h = emptyPort(), day = Date.UTC(2026, 11, 26);
  h.log = [{ ...out('a', 0, []), back: day + 5 }, { ...out('b', 1, []), back: day + 9e7 }];
  h.stock.chimes = 190000;
  assert.deepEqual(dueNotices(h, day + 4, []), []);
  assert.deepEqual(dueNotices(h, day + 5, []).map((m) => m.key), ['ship:a']);
  assert.deepEqual(dueNotices(h, day + 5, ['ship:a']), []);
  const late = day + 23.5 * 36e5;
  assert.deepEqual(dueNotices(h, late, ['ship:a']).map((m) => m.title), ['Reset in 30 minutes']);
  h.stock.chimes = 185000;
  assert.deepEqual(dueNotices(h, late, ['ship:a']), []);
});
