// Saving and loading data, and the block about Alt1.
import { parseFile, serialize, type ParsedFile } from '../core/file.ts';
import { locale, say } from '../core/language.ts';
import { inAlt1, canHaveAlt1, captureScreen, permissions, addLink } from '../environment.ts';
import { $, esc, inp } from './dom.ts';
import { A, msg, change } from './state.ts';

function download(content: Blob, name: string): void {
  const a = document.createElement('a'), url = URL.createObjectURL(content);
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
const today = () => { const d = new Date(), t = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${t(d.getMonth() + 1)}-${t(d.getDate())}`; };

let ready: ParsedFile | null = null;
function askLoad(text: string): void {
  const v = $('g-ask');
  v.hidden = false;
  ready = null;
  try {
    const g = parseFile(text);
    if (g.problems.length) throw new Error(say(`This file was not loaded, because these values are wrong: ${[...new Set(g.problems)].slice(0, 5).join(', ')}.`, `Dit bestand is niet geladen, want deze waarden kloppen niet: ${[...new Set(g.problems)].slice(0, 5).join(', ')}.`));
    ready = g;
    const h = g.port, n = (a: unknown[]) => a.filter(Boolean).length;
    v.innerHTML = `<p><b>${say('Data from', 'Gegevens van')} ${esc(g.created.toLocaleString(locale(), { dateStyle: 'long', timeStyle: 'short' }))}</b><br>${say(`${n(h.roster.s)} crew members, ${n(h.caps)} captains, ${Object.keys(h.stock).length ? 'with stock' : 'no stock'} and ${h.log.length} log entries.`, `${n(h.roster.s)} crewleden, ${n(h.caps)} captains, ${Object.keys(h.stock).length ? 'met voorraad' : 'zonder voorraad'} en ${h.log.length} regels in het logboek.`)}</p><p>${say('Do you want to replace the data now in this app?', 'Wil je de gegevens die nu in deze app staan hierdoor vervangen?')}</p><div class="row"><button class="button" id="g-yes">${say('Replace', 'Vervangen')}</button><button id="g-no">${say('Do not load', 'Niet laden')}</button></div>`;
  } catch (e) {
    v.innerHTML = `<p class="short" style="margin:0">${esc((e as Error).message)}</p>`;
  }
  v.scrollIntoView({ block: 'nearest' });
}
const close = () => { ready = null; $('g-ask').hidden = true; };

async function copyData(): Promise<void> {
  const t = $<HTMLTextAreaElement>('g-text');
  t.value = serialize(A.S);
  let copied = false;
  try { await navigator.clipboard.writeText(t.value); copied = true; } catch {
    t.focus();
    t.select();
    try { copied = document.execCommand('copy'); } catch { /* then by hand */ }
  }
  msg(copied ? say('Your data has been copied.', 'Je gegevens zijn gekopieerd.') : say('Copying did not work. Select the text and press Ctrl+C.', 'Kopiëren lukte niet vanzelf. Selecteer de tekst en druk op Ctrl+C.'));
}

function saveScreenshot(): void {
  try {
    const c = captureScreen(), name = `popmanager-screen-${Date.now()}.png`;
    const img = new Image();
    img.src = c.toDataURL('image/png');
    img.alt = say('Screenshot of the game', 'Schermbeeld van het spel');
    $('capture').replaceChildren(img);
    c.toBlob((b) => { if (b) download(b, name); }, 'image/png');
    msg(say(`Made a screenshot of ${c.width} by ${c.height} pixels.`, `Schermbeeld van ${c.width} bij ${c.height} pixels gemaakt.`));
  } catch (e) { msg((e as Error).message); }
}

function alt1Block(): void {
  if (!inAlt1()) {
    $('alt1-block').hidden = !canHaveAlt1();
    $('alt1-info').innerHTML = `<p>${say('Do you have Alt1 Toolkit on this computer? Then you can add PoP Manager there as an app.', 'Heb je Alt1 Toolkit op deze computer? Dan kun je PoP Manager daar als app toevoegen.')}</p><a class="link-button" href="${esc(addLink())}">${say('Add to Alt1', 'Toevoegen aan Alt1')}</a>`;
    return;
  }
  const r = permissions(), yes = (x: boolean) => (x ? say('Yes', 'Ja') : say('No', 'Nee')), linked = alt1.rsLinked;
  $('alt1-info').innerHTML = `${r.installed ? '' : `<p class="short">${say('The app has not been added yet. Click Add App in Alt1.', 'De app is nog niet toegevoegd. Klik in Alt1 op Add App.')}</p>`}<dl class="kv"><dt>${say('Alt1 version', 'Alt1-versie')}</dt><dd>${esc(alt1.version)}</dd><dt>${say('May read the screen', 'Mag het scherm lezen')}</dt><dd>${yes(r.screen)}</dd><dt>${say('May show frames and notifications', 'Mag kaders en meldingen tonen')}</dt><dd>${yes(r.overlay)}</dd><dt>${say('RuneScape found', 'RuneScape gevonden')}</dt><dd>${linked ? say(`Yes, ${alt1.rsWidth} by ${alt1.rsHeight} pixels, Windows scale ${esc(alt1.rsScaling)}`, `Ja, ${alt1.rsWidth} bij ${alt1.rsHeight} pixels, Windows-schaal ${esc(alt1.rsScaling)}`) : say('No', 'Nee')}</dd></dl>`
    + (r.screen ? `<p>${say('Does the app read something wrong? Use this button to capture the game, so the reading can be improved. It stays on your computer. It shows your whole game screen, including your chat.', 'Leest de app iets niet goed? Maak dan met deze knop een beeld van het spel, om het lezen te verbeteren. Het blijft op je computer. Je hele spelscherm staat erop, dus ook je chat.')}</p><button id="g-capture">${say('Capture the game', 'Schermbeeld maken')}</button><div id="capture"></div>` : '');
}

export function bindData(): void {
  alt1Block();
  addEventListener('hashchange', () => { if (location.hash === '#settings') alt1Block(); });
  $('g-file').addEventListener('change', async () => {
    const f = inp('g-file').files?.[0];
    inp('g-file').value = '';
    if (!f) return;
    try { askLoad(await f.text()); } catch { msg(say('The file could not be opened.', 'Het bestand kon niet worden geopend.')); }
  });
  document.addEventListener('click', (e) => {
    switch ((e.target as Element).closest('button')?.id) {
      case 'g-save': download(new Blob([serialize(A.S)], { type: 'application/json' }), `popmanager-${today()}.json`); return msg(say('Your data is ready as a file.', 'Je gegevens zijn klaargezet als bestand.'));
      case 'g-load': return inp('g-file').click();
      case 'g-copy': return void copyData();
      case 'g-paste': return askLoad($<HTMLTextAreaElement>('g-text').value);
      case 'g-no': return close();
      case 'g-yes': if (ready) { const n = ready.port; change(() => { A.S = n; }, say('Your data has been loaded.', 'Je gegevens zijn geladen.')); } return close();
      case 'g-capture': return saveScreenshot();
    }
  });
}
