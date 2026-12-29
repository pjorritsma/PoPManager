import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parseFile, serialize } from '../src/core/file.ts';
import { emptyPort, type Port } from '../src/core/port.ts';
import { localStore, takeOver } from '../src/core/storage.ts';
import { samplePort } from './sample.ts';

function fullPort(): Port {
  const h = samplePort(3);
  h.stock = { chimes: 200000, bones: 9 };
  h.roster.s[3] = { t: 'x', n: 'Own <b>', v: [1, 2, 3] };
  h.roster.s[4] = null;
  h.roster.goal = { gu: 7 };
  h.tasks = { items: [{ id: 'a', t: 'Plan', c: { chimes: -500 } }], done: { a: true } };
  h.routine = [{ id: 'r', t: 'Task' }];
  h.day = { key: '2026-12-24', done: { ev: true } };
  h.week = { key: '2026-12-23', done: { meg: true } };
  h.parts.totem = true;
  h.up = { have: { 'Tengu Rudder': true }, region: 7 };
  h.target = 'chi';
  h.prices = { vamp: { v: 5, on: false } };
  h.own = [{ id: 'own-1', n: 'Mine', q: [1, 0, 0], r: 'bones', a: 8 }];
  h.voy = { ship: [{ v: 'own-1', m: true }, ...emptyPort().voy.ship.slice(1)], have: { 'own-1': true }, prio: 'chimes' };
  h.log = [{ id: 'v1', ship: 2, name: 'X', rew: { bones: 8 }, sent: 5, back: 9, status: 'success', crew: [1, 2], cap: 0, p: 88, got: { bones: 8 } }];
  return h;
}
const withData = (f: (g: any) => void) => { const b = JSON.parse(serialize(fullPort())); f(b.data); return JSON.stringify(b); };

test('saving and loading gives exactly the same port', () => {
  const now = new Date('2026-12-24T12:00:00Z'), g = parseFile(serialize(fullPort(), now));
  assert.deepEqual(g.problems, []);
  assert.deepEqual(g.port, fullPort());
  assert.equal(g.created.getTime(), now.getTime());
  assert.deepEqual(parseFile(serialize(emptyPort())).port, emptyPort());
});

test('wrong files are refused', () => {
  assert.throws(() => parseFile('{"app":'), /readable/);
  assert.throws(() => parseFile('[]'), /does not come from PoP Manager/);
  assert.throws(() => parseFile('{"app":"other"}'), /does not come from PoP Manager/);
  assert.throws(() => parseFile('{"app":"popmanager","version":99,"created":"2026-01-01","data":{}}'), /newer/);
  assert.throws(() => parseFile('{"app":"popmanager","version":2,"created":"yesterday","data":{}}'), /date/);
  assert.throws(() => parseFile('{"app":"popmanager","version":2,"created":"2026-01-01"}'), /no data/);
});

test('impossible values are reported', () => {
  for (const f of [
    (g: any) => (g.stock.bones = 251), (g: any) => (g.stock.chimes = '200000'), (g: any) => (g.stock.gold = 1),
    (g: any) => (g.roster.s[0].l = 11), (g: any) => (g.roster.s[0].t = 'pirate'), (g: any) => g.roster.s.push(null),
    (g: any) => (g.caps[0].v = [1, 2]), (g: any) => (g.parts.cc = 4), (g: any) => (g.log[0].status = 'gone'), (g: any) => (g.log = {}),
    (g: any) => (g.up.have.Rocket = true), (g: any) => (g.up.region = 8), (g: any) => (g.target = 'chimes'),
  ]) assert.ok(parseFile(withData(f)).problems.length > 0, f.toString());
});

function fakeStorage(initial: Record<string, string> = {}) {
  const m = new Map(Object.entries(initial));
  return { m, w: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } };
}
test('storage on the device: saving, loading and a copy of broken data', () => {
  const { w } = fakeStorage(), o = localStore(() => w);
  assert.deepEqual(o.load(), { port: null });
  o.save(fullPort());
  assert.deepEqual(o.load(), { port: fullPort() });
  const k = fakeStorage({ popmanager: 'broken' }), r = localStore(() => k.w).load();
  assert.equal(r.port, null);
  assert.ok(r.message);
  assert.equal(k.m.get('popmanager-broken'), 'broken');
  assert.ok(localStore(() => { throw new Error('closed'); }).load().message);
});

/** The full port, as Havenboek wrote it in version 1. */
function oldFile(): any {
  const h: any = fullPort(), joint = 'Missionary en Occultist: A Joint Acquisition';
  h.doel = h.target;
  h.up = { have: h.up.have, regio: h.up.region };
  delete h.target;
  h.voy.ship[1].v = joint;
  h.voy.have[joint] = true;
  h.log = [['v1', 2, 'gelukt'], ['v2', 0, 'uit'], ['v3', 0, 'deels'], ['v4', 0, 'mislukt']].map(([id, ship, status]) => ({ ...h.log[0], id, ship, name: joint, status }));
  return { app: 'havenboek', versie: 1, gemaakt: '2026-12-24T12:00:00.000Z', gegevens: h };
}
test('a file of Havenboek, the first version, is converted', () => {
  const g = parseFile(JSON.stringify(oldFile())), joint = 'Missionary and Occultist: A Joint Acquisition', h = fullPort();
  h.voy.ship[1].v = joint;
  h.voy.have[joint] = true;
  h.log = (['success', 'out', 'partial', 'failed'] as const).map((status, i) => ({ ...h.log[0], id: `v${i + 1}`, ship: i ? 0 : 2, name: joint, status }));
  assert.deepEqual(g.problems, []);
  assert.deepEqual(g.port, h);
  assert.equal(g.created.toISOString(), '2026-12-24T12:00:00.000Z');
  for (const f of [(b: any) => (b.gegevens.log[0].status = 'weg'), (b: any) => (b.gegevens.up = 5), (b: any) => (b.gegevens.voy = []), (b: any) => (b.gegevens.log = 'x')]) {
    const b = oldFile();
    f(b);
    assert.ok(parseFile(JSON.stringify(b)).problems.length > 0, f.toString());
  }
  assert.throws(() => parseFile('{"app":"havenboek","versie":1,"gemaakt":"2026-01-01"}'), /no data/);
});
test('data that Havenboek saved on the device is taken over once', () => {
  const { m, w } = fakeStorage({ havenboek: JSON.stringify(oldFile()), 'havenboek-taal': 'nl', 'havenboek-gemeld': '["schip:v1","chimes:2026-12-24"]', 'havenboek-open': '{"vandaag":false,"schip":true}' });
  const before = m.get('havenboek');
  takeOver(w);
  const r = localStore(() => w).load();
  assert.equal(r.message, undefined);
  assert.equal(r.port?.target, 'chi');
  assert.deepEqual([m.get('popmanager-language'), m.get('popmanager-notified'), m.get('popmanager-open')], ['nl', '["ship:v1","chimes:2026-12-24"]', '{"today":false,"ship":true}']);
  localStore(() => w).save(emptyPort());
  takeOver(w);
  assert.deepEqual(localStore(() => w).load(), { port: emptyPort() });
  assert.equal(m.get('havenboek'), before);
});

const mine = new URL('../private/my-port.json', import.meta.url);
test('the private port file loads', { skip: !existsSync(mine) && 'only on the computer of the owner' }, () => {
  const g = parseFile(readFileSync(mine, 'utf8'));
  assert.deepEqual(g.problems, []);
  assert.deepEqual(g.port, samplePort(3));
});
