// Makes src/data/templates.ts from the screenshots in samples/. Only needed when the game starts to look different.
// Run: node scripts/make-templates.ts
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { readPng } from '../tests/png.ts';
import type { Picture } from '../src/reader/picture.ts';

const folder = new URL('../samples/', import.meta.url);
if (!existsSync(folder)) throw new Error('The samples folder is missing.');
const cache = new Map<string, Picture>();
const img = (n: string): Picture => cache.get(n) ?? cache.set(n, readPng(new URL(n + '.png', folder))).get(n)!;
const b64 = (a: ArrayLike<number>) => Buffer.from(Uint8Array.from(a)).toString('base64');

/** Brightest channel of an area. */
function brightness(n: string, x: number, y: number, w: number, h: number): string {
  const b = img(n), out: number[] = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = ((y + j) * b.width + x + i) * 4; out.push(Math.max(b.data[p], b.data[p + 1], b.data[p + 2])); }
  return `{ w: ${w}, h: ${h}, d: '${b64(out)}' }`;
}
function colour(n: string, x: number, y: number, w: number, h: number): string {
  const b = img(n), out: number[] = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = ((y + j) * b.width + x + i) * 4; out.push(b.data[p], b.data[p + 1], b.data[p + 2]); }
  return `{ w: ${w}, h: ${h}, d: '${b64(out)}' }`;
}

const digits = (JSON.parse(readFileSync(new URL('digits.json', folder), 'utf8')) as { digits: Record<string, number[]> }).digits;

// Title letters: [file, y of the title, text]. The headings in Resources are smaller and are not used. An R always touches the next letter and is 11 wide.
const TITLES: [string, number, string][] = [
  ['captain-morgan-silver', 25, 'MORGANSILVER'], ['captain-morgan-skulltaker', 16, 'MORGANSKULLTAKER'], ['captain-oathbreaker-teach', 15, 'OATHBREAKERTEACH'],
  ['captain-the-vile-the-ghost', 11, 'THEVILETHEGHOST'], ['captain-walter-wytche', 11, 'WALTERWYTCHE'], ['crew-roster', 336, 'STARGAZER'],
  ['crew-terracotta-merchant', 15, 'TERRACOTTAMERCHANT'], ['crew-roster', 19, 'YOURCREW'],
];
const letters = new Map<string, string>();
for (const [f, y, text] of TITLES) {
  const b = img(f), x0 = 85, x1 = 310;
  const ink = (x: number) => { for (let j = 0; j < 10; j++) if (b.data[((y + j) * b.width + x) * 4] > 75) return true; return false; };
  let x = x0;
  for (const l of text) {
    while (x < x1 && !ink(x)) x++;
    let e = x;
    while (e < x1 && ink(e)) e++;
    if (l === 'R') e = Math.min(e, x + 11);
    if (!letters.has(l)) letters.set(l, brightness(f, x, y, e - x, 10));
    x = e;
  }
  while (x < x1 && !ink(x)) x++;
  if (x !== x1) throw new Error(`Title ${text} does not match its letters.`);
}

const ICONS: [string, number, number][] = [
  ['chimes', 15, 43], ['bamboo', 93, 43], ['gunpowder', 15, 63], ['slate', 93, 63], ['cherrywood', 15, 83], ['jade', 93, 83], ['steel', 15, 103], ['terracotta', 93, 103], ['azure', 15, 123],
  ['bones', 15, 166], ['plate', 93, 166], ['spices', 15, 186], ['lacquer', 93, 186], ['chi', 15, 206], ['pearls', 93, 206], ['koi', 15, 226],
];
// Hair and right side of the face, next to the ship number and above the level.
const FACES: [string, number, number][] = [['gu', 74, 53], ['st', 282, 53], ['zh', 178, 108], ['ex', 178, 53], ['mer', 230, 53]];

writeFileSync(new URL('../src/data/templates.ts', import.meta.url), `// Made by scripts/make-templates.ts. Small pieces of the windows of the game, with one byte per channel in base64.
export type Raw = { w: number; h: number; d: string };
/** Digits from samples/digits.json, min(R, G, B). */
export const DIGITS: Record<string, Raw> = {
${Object.entries(digits).map(([c, d]) => `  ${c}: { w: 7, h: 10, d: '${b64(d)}' },`).join('\n')}
};
/** Golden title letters, max(R, G, B). D, F, J, P, Q and X haven't been seen yet. */
export const LETTERS: Record<string, Raw> = {
${[...letters].sort().map(([l, d]) => `  ${l}: ${d},`).join('\n')}
};
/** Fixed texts the windows are recognised by, max(R, G, B). */
export const ANCHORS = {
  resources: ${brightness('resources', 28, 30, 122, 12)},
  goods: ${brightness('resources', 38, 153, 102, 12)},
  roster: ${brightness('crew-roster', 118, 18, 106, 12)},
  morale: ${brightness('captain-walter-wytche', 110, 63, 46, 12)},
} satisfies Record<string, Raw>;
/** Traits that give 1% on the total: only these two are on a sample. */
export const TRAITS = {
  Seafriend: ${brightness('captain-morgan-silver', 200, 130, 57, 10)},
  Tactician: ${brightness('captain-walter-wytche', 214, 116, 58, 10)},
} satisfies Record<string, Raw>;
/** Icons in the Resources window, R G B. */
export const PANEL_ICONS: Record<string, Raw> = {
${ICONS.map(([k, x, y]) => `  ${k}: ${colour('resources', x, y, 18, 18)},`).join('\n')}
};
/** Part of the portrait (from 20, 1 in the slot), R G B. */
export const FACES: Record<string, Raw> = {
${FACES.map(([k, x, y]) => `  ${k}: ${colour('crew-roster', x + 20, y + 1, 13, 14)},`).join('\n')}
};
`);
console.log(`${letters.size} letters: ${[...letters.keys()].sort().join('')}`);
