import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { builds, tradeAdvice } from '../src/core/calc.ts';
import { parseFile, serialize } from '../src/core/file.ts';
import { emptyPort } from '../src/core/port.ts';
import { dueNotices } from '../src/core/notices.ts';
import { locale, language, say, setLanguage } from '../src/core/language.ts';

const src = new URL('../src/', import.meta.url);
// Names from the game and words that are the same in both languages.
const SAME = new Set(['PoP Manager', 'RuneScape Wiki', 'Trade goods', 'Chimes', 'Morale', 'Combat', 'Seafaring', 'Port resources', 'The Trader', 'Upgrades', 'Crew', 'Tips', 'Alt1', 'Language / Taal', 'Nederlands', 'English', 'Trade good']);

test('the page: every text and label has a Dutch version', () => {
  const html = readFileSync(new URL('index.html', src), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const body = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>')), stack: boolean[] = [], missing: string[] = [];
  for (const m of body.matchAll(/<(\/?)([a-z0-9]+)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/gi)) {
    const [, closing, tag, attr, selfClosing, text] = m, translated = stack[stack.length - 1] ?? false;
    if (text !== undefined) { const t = text.trim(); if (/\p{L}{2}/u.test(t) && !translated && !SAME.has(t)) missing.push(t); continue; }
    if (closing) { assert.ok(stack.length, `too many </${tag}>`); stack.pop(); continue; }
    if (!attr.includes('data-nl-label=')) for (const a of attr.matchAll(/ (?:title|aria-label|placeholder)="([^"]+)"/g)) if (!SAME.has(a[1])) missing.push(a[1]);
    if (!selfClosing && !['input', 'path', 'circle', 'br', 'hr', 'img'].includes(tag)) stack.push(translated || / data-nl="/.test(attr));
  }
  assert.deepEqual(missing, []);
  assert.equal(stack.length, 0);
});

test('the code: no Dutch words outside say(), also not in comments', () => {
  const nl = /\b(de|het|een|je|jij|niet|geen|nog|naar|voor|uit|van|bij|zijn|wordt|eerst|kies|vul|klik|schip|schepen|haven|voorraad|gegevens)\b/i, missing: string[] = [];
  for (const folder of ['', 'core/', 'reader/', 'ui/']) for (const n of readdirSync(new URL(folder, src)).filter((x) => x.endsWith('.ts'))) {
    readFileSync(new URL(folder + n, src), 'utf8').split('\n').forEach((r, i) => {
      if (r.includes('say(')) return;
      const comment = r.match(/(?:^|\s)(?:\/\/|\/?\*).*/)?.[0] ?? '';
      if (nl.test(comment)) missing.push(`${folder}${n}:${i + 1} ${comment}`);
      // A text has spaces, keys, ids and file names don't.
      for (const [, , t] of r.replace(/\/\/ .*$/, '').matchAll(/(['"`])((?:(?!\1).)* (?:(?!\1).)*)\1/g)) {
        const bare = t.replace(/<[^>]*>|\$\{[^}]*\}/g, ' ');
        if (!/[={(]/.test(bare) && nl.test(bare)) missing.push(`${folder}${n}:${i + 1} ${t}`);
      }
    });
  }
  assert.deepEqual(missing, []);
});

test('both languages: messages, names and numbers', () => {
  assert.equal(language(), 'en');
  assert.equal(say('yes', 'ja') + locale(), 'yesen-GB');
  const file = serialize(emptyPort()), h = emptyPort(), late = Date.parse('2026-12-29T23:30:00Z');
  h.stock.chimes = 199000;
  const notice = () => dueNotices(h, late, []).map((m) => [m.title, m.text]);
  assert.deepEqual(notice(), [['Reset in 30 minutes', 'You have 199,000 chimes. Anything over 200,000 is lost.']]);
  setLanguage('nl');
  try {
    assert.equal(say('yes', 'ja') + locale(), 'janl-NL');
    assert.equal(builds({})[0].d, 'Geen');
    assert.throws(() => parseFile('x'), /geen leesbaar JSON-bestand/);
    assert.deepEqual(notice(), [['Reset over 30 minuten', 'Je hebt 199.000 chimes. Alles boven 200.000 verdwijnt.']]);
    // The language doesn't change the data or the calculation.
    assert.deepEqual(parseFile(file).problems, []);
    assert.equal(tradeAdvice(h, 'bones', 'steel').type, 'not-enough');
  } finally { setLanguage('en'); }
});
