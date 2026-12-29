// Reads the screenshots in samples/. Those aren't published, without that folder these tests are skipped.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import type { Picture } from '../src/reader/picture.ts';
import { readPicture, readTitle } from '../src/reader/read.ts';
import { readPng } from './png.ts';

const folder = new URL('../samples/', import.meta.url), skip = existsSync(folder) ? false : 'no sample images on this computer';
const img = (n: string) => readPng(new URL(n + '.png', folder));
const STOCK = { chimes: 200000, bamboo: 8089, gunpowder: 8811, slate: 3316, cherrywood: 16439, jade: 5205, steel: 44420, terracotta: 9811, azure: 27507, bones: 9, plate: 83, spices: 110, lacquer: 69, chi: 10, pearls: 112, koi: 42 };
/** [file, title, morale, combat, seafaring, speed, bonus]. Read by eye. */
const DETAIL: [string, string, number, number, number, number, number[]][] = [
  ['captain-morgan-silver', 'MORGAN SILVER', 1160, 1100, 1140, 2000, [0, 0, 1]], ['captain-morgan-skulltaker', 'MORGAN SKULLTAKER', 685, 1330, 685, 735, [0, 0, 1]],
  ['captain-oathbreaker-teach', 'OATHBREAKER TEACH', 2170, 1250, 1250, 900, [0, 0, 0]], ['captain-the-vile-the-ghost', 'THE VILE THE GHOST', 820, 1520, 880, 900, [0, 0, 0]],
  ['captain-walter-wytche', 'WALTER WYTCHE', 1400, 720, 660, 700, [0, 1, 0]], ['crew-kharidian-exile', '', 900, 900, 2930, 1710, [0, 0, 0]],
  ['crew-terracotta-merchant', 'TERRACOTTA MERCHANT', 1320, 0, 0, 0, [0, 0, 0]], ['crew-roster', 'STARGAZER', 0, 10, 4210, 20, [0, 0, 0]],
];
const ROSTER = 'gu gu ex mer st st st zh zh zh gu gu st zh zh zh zh st st st gu gu gu gu gu'.split(' ');

function make(width: number, height: number, f: (x: number, y: number) => number[]): Picture {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i += 4) { const c = f(x, y); data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255; }
  return { width, height, data };
}
const px = (b: Picture, x: number, y: number) => { const i = (y * b.width + x) * 4; return [b.data[i], b.data[i + 1], b.data[i + 2]]; };
let z = 7;
const random = () => (z = (z * 48271) % 2147483647) / 2147483647;
/** Puts images in a large, busy game screen. */
const game = (shares: [Picture, number, number][], w = 1600, h = 900) => make(w, h, (x, y) => {
  for (const [b, dx, dy] of shares) if (x >= dx && y >= dy && x < dx + b.width && y < dy + b.height) return px(b, x - dx, y - dy);
  return [random() * 255, random() * 255, random() * 255];
});
const edit = (b: Picture, f: (v: number) => number) => make(b.width, b.height, (x, y) => px(b, x, y).map(f));
const enlarge = (b: Picture, f: number) => make(Math.round(b.width * f), Math.round(b.height * f), (x, y) => {
  const u = Math.max(0, (x + 0.5) / f - 0.5), v = Math.max(0, (y + 0.5) / f - 0.5), i = Math.min(b.width - 2, u | 0), j = Math.min(b.height - 2, v | 0), a = u - i, c = v - j;
  return [0, 1, 2].map((k) => (px(b, i, j)[k] * (1 - a) + px(b, i + 1, j)[k] * a) * (1 - c) + (px(b, i, j + 1)[k] * (1 - a) + px(b, i + 1, j + 1)[k] * a) * c);
});

test('Resources: all 16 numbers', { skip }, () => {
  const l = readPicture(img('resources'));
  assert.deepEqual(l.resources, { values: STOCK, uncertain: [] });
  assert.deepEqual([l.roster, l.detail, l.problems], [null, null, []]);
});
for (const [f, title, m, c, s, speed, bonus] of DETAIL) test(`Detail: ${f}`, { skip }, () => {
  const d = readPicture(img(f)).detail;
  assert.deepEqual([d?.title, d?.stats, d?.speed, d?.bonus], [title, [m, c, s], speed, bonus]);
});
test('Crew Roster: 25 slots, levels and the selected slot', { skip }, () => {
  const r = readPicture(img('crew-roster')).roster;
  assert.deepEqual(r?.slots, ROSTER.map((t, i) => ({ t, l: 10, s: [1, 2, 3, 4, 0][Math.floor(i / 5)] })));
  assert.equal(r?.selected, 6);
});
test('Everything at once in a large, busy game screen', { skip }, () => {
  const b = game([[img('resources'), 1203, 77], [img('crew-roster'), 311, 205]]), t = performance.now(), l = readPicture(b);
  assert.deepEqual(l.resources?.values, STOCK);
  assert.deepEqual(l.roster?.slots.map((v) => v.t), ROSTER);
  assert.equal(l.detail?.title, 'STARGAZER');
  assert.ok(performance.now() - t < 1000);
});
test('Slightly lighter or darker changes nothing', { skip }, () => {
  for (const f of [(v: number) => v * 0.93, (v: number) => v * 1.04 + 3]) {
    const l = readPicture(edit(img('resources'), f)), d = readPicture(edit(img('captain-walter-wytche'), f)).detail;
    assert.deepEqual(l.resources?.values, STOCK);
    assert.deepEqual([d?.title, d?.stats], ['WALTER WYTCHE', [1400, 720, 660]]);
  }
});
test('Noise, cutting off and scaling never give a wrong number', { skip }, () => {
  const good = (b: Picture, where: string) => {
    const l = readPicture(b, false);
    for (const [k, v] of Object.entries(l.resources?.values ?? {})) assert.equal(v, STOCK[k as keyof typeof STOCK], `${where}: ${k}`);
    return l;
  };
  const r = img('resources'), detail = img('captain-morgan-silver');
  for (const n of [10, 25, 45, 70, 100]) good(edit(r, (v) => v + (random() - 0.5) * 2 * n), `noise ${n}`);
  for (let w = 60; w < r.width; w += 3) good(make(w, r.height, (x, y) => px(r, x, y)), `width ${w}`);
  for (const f of [0.8, 0.9, 0.95, 1.05, 1.1, 1.25, 1.5]) good(enlarge(r, f), `scale ${f}`);
  for (const f of [0.8, 0.9, 0.95, 1.05, 1.1, 1.25, 1.5]) { const d = readPicture(enlarge(detail, f), false).detail; if (d) assert.deepEqual(d.stats, [1160, 1100, 1140], `detail scale ${f}`); }
  for (let w = 160; w < detail.width; w += 3) { const d = readPicture(make(w, detail.height, (x, y) => px(detail, x, y)), false).detail; if (d) assert.deepEqual(d.stats, [1160, 1100, 1140], `detail width ${w}`); }
});
test('Another scale is reported and not read', { skip }, () => {
  for (const f of [0.8, 1.25, 1.5]) {
    const l = readPicture(enlarge(img('resources'), f));
    assert.equal(l.resources, null);
    assert.match(l.problems[0], /different scale/, `scale ${f}`);
  }
});
test('An image without windows only gives a message', { skip }, () => {
  const l = readPicture(game([], 500, 400));
  assert.deepEqual([l.resources, l.roster, l.detail, l.problems.length], [null, null, null, 1]);
});
test('Title of the roster', { skip }, () => {
  const k = (b: Picture) => ({ w: b.width, h: b.height, d: Uint8Array.from({ length: b.width * b.height }, (_, i) => Math.max(b.data[i * 4], b.data[i * 4 + 1], b.data[i * 4 + 2])) });
  assert.equal(readTitle(k(img('crew-roster')), 100, 250, 19), 'YOUR CREW');
});
