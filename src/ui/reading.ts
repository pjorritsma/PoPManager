// Reading the screen: button, automatic, or a screenshot. Shows what changes and applies it after that.
import { CT, NM, type CrewType, type Stats } from '../data/tables.ts';
import { same, applyRoster, applyStock, compareDetail, compareRoster, compareStock, sameCrew, type RosterRow, type Proposal, type StockRow } from '../core/compare.ts';
import { cn, copy, level, type Crew } from '../core/port.ts';
import { locale, say } from '../core/language.ts';
import { readPicture, type Reading } from '../reader/read.ts';
import type { Picture } from '../reader/picture.ts';
import { inAlt1, openImage, grabPicture, permissions } from '../environment.ts';
import { $, esc, ico, inp, nf, put } from './dom.ts';
import { A, msg, change } from './state.ts';
import { face, STATS } from './render.ts';

/** What is on the screen now to be checked. */
let V: StockRow[] | null = null, R: RosterRow[] | null = null, D: Proposal | null = null, P: string[] = [];

const name = (c: Crew | null) => (c ? `${esc(cn(c))}${c.t === 'x' ? '' : `, level ${level(c)}`}` : say('empty', 'leeg'));
const slotName = (i: number) => say(`row ${Math.floor(i / 5) + 1}, slot ${(i % 5) + 1}`, `rij ${Math.floor(i / 5) + 1}, plek ${(i % 5) + 1}`);
const buttons = (k: string) => `<div class="row"><button class="button" id="z-ok-${k}">${say('Accept', 'Overnemen')}</button><button id="z-no-${k}">${say('Reject', 'Niet overnemen')}</button></div>`;
const typeOptions = (t: CrewType | null) => `${t ? '' : `<option value="">${say('Choose the type', 'Kies de soort')}</option>`}${Object.entries(CT).map(([k, v]) => `<option value="${k}" ${k === t ? 'selected' : ''}>${v[0]}</option>`).join('')}`;

function stockBlock(v: StockRow[]): string {
  const show = v.filter((x) => x.doubt || x.next !== x.old), g = v.length - show.length;
  if (!show.length) return '';
  return `<div class="panel section"><h2>${say('Stock', 'Voorraad')}</h2><p>${say(`${show.length} ${show.length === 1 ? 'number is' : 'numbers are'} different${g ? ` and ${g} the same` : ''}. On the left what the app had, on the right what I read.`, `${show.length} ${show.length === 1 ? 'getal is' : 'getallen zijn'} anders${g ? ` en ${g} gelijk` : ''}. Links staat wat de app had, rechts wat ik lees.`)}</p>${show.map((x) => `<label class="read">${ico(x.k)}<span>${esc(NM[x.k])}</span><span class="n muted">${nf(x.old)}</span><input id="z-s-${x.k}" inputmode="numeric" value="${x.doubt || x.next === null ? '' : x.next}" placeholder="${x.next ?? '?'}">${x.doubt ? `<small class="short">${esc(x.doubt)}. ${say('Enter the right number, or leave empty to change nothing.', 'Vul het goede getal in, of laat leeg om niets te veranderen.')}</small>` : ''}</label>`).join('')}${buttons('stock')}</div>`;
}
function rosterBlock(r: RosterRow[]): string {
  const changed = r.filter((x) => !same(x.old, x.next)), doubt = r.filter((x) => x.doubt);
  if (!changed.length && !doubt.length) return '';
  const counts = new Map<string, number>();
  for (const x of r) if (x.next) counts.set(cn(x.next), (counts.get(cn(x.next)) ?? 0) + 1);
  return `<div class="panel section"><h2>Crew Roster</h2><p>${[...counts].map(([n, q]) => `${q}x ${esc(n)}`).join(', ')}.</p><div class="roster">${r.map((x) => `<div class="${x.doubt ? 'doubt' : same(x.old, x.next) ? '' : 'new'}">${face(x.next) || '<span class="sl">?</span>'}</div>`).join('')}</div><p class="muted small">${say('Green border: different from the app. Red border: not sure.', 'Groen omrand: anders dan in de app. Rood omrand: niet zeker.')}${changed.length ? say(` ${changed.length} ${changed.length === 1 ? 'slot changes' : 'slots change'}, even if only the order is different.`, ` ${changed.length} ${changed.length === 1 ? 'plek verandert' : 'plekken veranderen'}, ook als alleen de volgorde anders is.`) : ''}</p>${doubt.map((x) => `<div class="read crew-row"><span class="small">${say('Row', 'Rij')} ${Math.floor(x.i / 5) + 1}<br>${say('slot', 'plek')} ${(x.i % 5) + 1}</span><select id="z-t-${x.i}" aria-label="${say('Type at', 'Soort op')} ${slotName(x.i)}">${typeOptions(x.next && x.next.t !== 'x' ? x.next.t : null)}</select><input id="z-l-${x.i}" type="number" min="0" max="10" aria-label="${say('Level at', 'Level op')} ${slotName(x.i)}" placeholder="Level"><small class="short">${esc(x.doubt)}. ${say('Leave the level empty to keep this slot as it is.', 'Laat het level leeg om deze plek niet te veranderen.')}</small></div>`).join('')}${buttons('roster')}</div>`;
}
function detailBlock(d: Proposal): string {
  const list = d.doubt.map((x) => `<p class="short">${esc(x)}</p>`).join(''), note = d.note ? `<p class="muted small">${esc(d.note)}</p>` : '';
  const choose = (n: number, text: (i: number) => string) => `<label>${say('Slot', 'Plek')}<select id="z-slot">${d.slot === null ? `<option value="">${say('Choose the slot', 'Kies de plek')}</option>` : ''}${Array.from({ length: n }, (_, i) => `<option value="${i}" ${i === d.slot ? 'selected' : ''}>${text(i)}</option>`).join('')}</select></label>`;
  if (d.type === 'crew') {
    const c = d.next;
    return `<div class="panel section"><h2>${esc(cn(c))}</h2>${list}<dl class="kv">${STATS.map((x, j) => `<dt>${x}</dt><dd>${nf(d.v[j])}</dd>`).join('')}</dl>${choose(25, (i) => `${slotName(i).replace(/^r/, 'R')}: ${say('now', 'nu')} ${name(A.S.roster.s[i])}`)}${c.t === 'x' ? `<label>${say('Name', 'Naam')}<input id="z-n" value="${esc(c.n)}" maxlength="40"></label>` : `<div class="row"><label>${say('Type', 'Soort')}<select id="z-t">${typeOptions(c.t)}</select></label><label>Level<input id="z-l" type="number" min="0" max="10" value="${c.l}"></label></div>`}<div>${note}</div>${buttons('detail')}</div>`;
  }
  const old = d.slot === null ? null : A.S.caps[d.slot], three = 'class="grid3"';
  return `<div class="panel section"><h2>${esc(d.next.n || 'Captain')}</h2>${list}${choose(5, (i) => `Captain ${i + 1}: ${say('now', 'nu')} ${esc(A.S.caps[i]?.n ?? say('empty', 'leeg'))}`)}<label>${say('Name', 'Naam')}<input id="z-n" value="${esc(d.next.n)}" maxlength="40"></label><dl class="kv">${STATS.map((x, j) => `<dt>${x}</dt><dd>${old && old.v[j] !== d.next.v[j] ? `${nf(old.v[j])} ${say('becomes', 'wordt')} ${nf(d.next.v[j])}` : nf(d.next.v[j])}</dd>`).join('')}</dl><div ${three}>${STATS.map((x, j) => `<label>${x} +%<input id="z-p${j}" type="number" min="0" max="100" value="${d.next.p[j]}"></label>`).join('')}</div><div>${note}</div>${buttons('detail')}</div>`;
}
const detailSame = (d: Proposal): boolean => !d.doubt.length && d.slot !== null
  && (d.type === 'crew' ? same(A.S.roster.s[d.slot], d.next) : JSON.stringify(A.S.caps[d.slot]) === JSON.stringify(d.next));
// Each block separately, so half filled in fields in another block stay.
function show(): void {
  put($('z-p'), P.map((p) => `<p class="warn">${esc(p)}</p>`).join(''));
  put($('z-v'), V ? stockBlock(V) : '');
  put($('z-r'), R ? rosterBlock(R) : '');
  put($('z-d'), !D || detailSame(D) ? '' : detailBlock(D));
}

const windowsSeen = (l: Reading) => [l.resources && 'Resources', l.roster && 'Crew Roster', l.detail && (l.detail.title || say('a crew member', 'een crewlid'))].filter(Boolean).join(', ');
const time = () => new Date().toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
/** The line at the top: what the app is doing now. */
function status(text: string, k: '' | 'good' | 'bad' = ''): void {
  $('statusText').textContent = $('statusBox').title = text;
  $('statusDot').className = k;
}
function idle(): void {
  if (!inAlt1()) return status(say('Enter or paste', 'Invullen of plakken'));
  if (!permissions().screen) return status(say('No permission for the screen', 'Geen toestemming voor het scherm'), 'bad');
  status(say('Ready to read', 'Klaar om te lezen'), 'good');
}
function handle(l: Reading): void {
  P = l.problems;
  V = l.resources ? compareStock(A.S, l.resources) : null;
  R = l.roster ? compareRoster(A.S, l.roster) : null;
  D = l.detail ? compareDetail(A.S, l.detail, l.roster) : null;
  show();
  const g = windowsSeen(l);
  status(g ? `${g}, ${time()}` : say('No known window seen', 'Geen bekend venster gezien'), g ? 'good' : 'bad');
  if (g && !P.length && !$('readings').innerText.trim()) msg(say('Read. Everything matches what the app already had.', 'Gelezen. Alles is gelijk aan wat de app al had.'));
  scrollTo(0, 0);
}

// ---------- applying ----------
function setDetail(d: Proposal, slot: number): void {
  const what = d.type === 'crew' ? cn(d.next) : d.next.n;
  change((h) => { if (d.type === 'crew') h.roster.s[slot] = copy(d.next); else h.caps[slot] = copy(d.next); }, say(`${what} updated.`, `${what} overgenomen.`));
}
function setRoster(s: (Crew | null)[]): boolean {
  const error = applyRoster(copy(A.S), s);
  if (error) { msg(error); return false; }
  change((h) => { applyRoster(h, s); }, say('Your crew has been updated.', 'Je crew is overgenomen.'));
  return true;
}
function accept(k: string): void {
  if (k === 'stock' && V) {
    const w: Record<string, number> = {};
    for (const x of V) {
      const e = $(`z-s-${x.k}`) as HTMLInputElement | null, t = e?.value.replace(/[.,\s]/g, '');
      if (!t) continue;
      if (!/^\d+$/.test(t)) { e!.focus(); return msg(say(`Enter a whole number for ${NM[x.k]}.`, `Vul bij ${NM[x.k]} een heel getal in.`)); }
      w[x.k] = +t;
    }
    change((h) => applyStock(h, w), say('Your stock has been updated.', 'Je voorraad is overgenomen.'));
    V = null;
  } else if (k === 'roster' && R) {
    const s = R.map((x): Crew | null => {
      if (!x.doubt) return x.next;
      const t = $<HTMLSelectElement>(`z-t-${x.i}`).value as CrewType | '', l = inp(`z-l-${x.i}`).value;
      return t && l !== '' ? { t, l: Math.max(0, Math.min(10, Math.round(+l) || 0)) } : x.old;
    });
    if (!setRoster(s)) return;
    R = null;
  } else if (k === 'detail' && D) {
    const p = $<HTMLSelectElement>('z-slot').value;
    if (p === '') { $('z-slot').focus(); return msg(say('Choose the slot first.', 'Kies eerst de plek.')); }
    const d = copy(D), n = $('z-n') as HTMLInputElement | null;
    if (n && !n.value.trim()) { n.focus(); return msg(say('Enter the name first.', 'Vul eerst de naam in.')); }
    if (d.type === 'captain') {
      d.next.n = n!.value.trim();
      d.next.p = STATS.map((_, j) => Math.max(0, Math.min(100, Math.round(+inp(`z-p${j}`).value) || 0))) as Stats;
    } else if (d.next.t === 'x') d.next.n = n!.value.trim();
    else d.next = { t: $<HTMLSelectElement>('z-t').value as CrewType, l: Math.max(0, Math.min(10, Math.round(+inp('z-l').value) || 0)) };
    setDetail(d, +p);
    D = null;
  }
  show();
}

// ---------- automatic ----------
// Only after two equal readings, and only once per reading. So a value you correct yourself doesn't come back.
const AUTO = 'popmanager-auto-read';
const remember = (on: boolean) => { try { localStorage.setItem(AUTO, on ? '1' : '0'); } catch { /* then only until the app closes */ } };
let timer = 0, previous: Record<string, string> = {}, handled: Record<string, string> = {};
function stop(): void {
  clearInterval(timer);
  timer = 0;
  inp('z-auto').checked = false;
  idle();
}
function auto(): void {
  let l: Reading;
  // The game can be closed for a while. Then the app keeps waiting instead of stopping.
  try { l = readPicture(grabPicture(), false); } catch (e) { previous = {}; return status((e as Error).message, 'bad'); }
  const key: Record<string, string> = {
    v: l.resources ? JSON.stringify(l.resources) : '', r: l.roster ? JSON.stringify(l.roster.slots.map((x) => [x.t, x.l])) : '',
    d: l.detail ? JSON.stringify([l.detail.title, l.detail.stats, l.detail.bonus, l.roster?.selected]) : '',
  };
  const isNew = (k: string) => { const s = key[k], yes = !!s && s === previous[k] && s !== handled[k]; if (yes) handled[k] = s; return yes; };
  const seen = windowsSeen(l);
  status(seen || say('Watching the game', 'Kijkt mee met het spel'), seen ? 'good' : '');
  const v = isNew('v'), r = isNew('r'), d = isNew('d');
  previous = key;
  if (!v && !r && !d) return;
  P = [];
  if (r) {
    const x = compareRoster(A.S, l.roster!), n = x.filter((y) => !same(y.old, y.next)).length;
    // Another order alone is normal. A big change of the crew is always shown first.
    const many = n > 2 && !sameCrew(x.map((y) => y.old), x.map((y) => y.next));
    R = x.some((y) => y.doubt) || many || (n > 0 && !setRoster(x.map((y) => y.next))) ? x : null;
  }
  if (v) {
    const x = compareStock(A.S, l.resources!), w = Object.fromEntries(x.filter((y) => !y.doubt && y.next !== y.old).map((y) => [y.k, y.next!]));
    V = x.some((y) => y.doubt) ? x : null;
    if (!V && Object.keys(w).length) change((h) => applyStock(h, w), say('Your stock has been updated.', 'Je voorraad is bijgewerkt.'));
  }
  if (d) {
    const x = compareDetail(A.S, l.detail!, l.roster);
    // Wait with one crew member as long as the whole roster still has to be checked: the slots aren't right yet.
    D = x.doubt.length || (R && x.type === 'crew') ? x : null;
    if (!D && !detailSame(x)) setDetail(x, x.slot!);
  }
  show();
}

async function readImage(b: Blob): Promise<void> {
  let picture: Picture;
  try { picture = await openImage(b); } catch { return msg(say('This image could not be opened.', 'Deze afbeelding kon niet worden geopend.')); }
  P = [];
  handle(readPicture(picture));
}

export function bindReading(): void {
  const alt = permissions().screen;
  $('z-read').hidden = $('z-auto-block').hidden = !alt;
  const start = () => { previous = {}; handled = {}; auto(); timer = window.setInterval(auto, 1000); };
  idle();
  $('z-auto').addEventListener('change', () => {
    remember(inp('z-auto').checked);
    if (inp('z-auto').checked) start(); else stop();
  });
  // Only if you turned it on yourself before.
  let on = false;
  try { on = localStorage.getItem(AUTO) === '1'; } catch { /* then off */ }
  if (alt && on) { inp('z-auto').checked = true; start(); }
  $('z-file').addEventListener('change', () => {
    const f = inp('z-file').files?.[0];
    if (f) void readImage(f).finally(() => { inp('z-file').value = ''; });
  });
  document.addEventListener('paste', (e) => {
    const f = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'))?.getAsFile();
    if (!f) return;
    e.preventDefault();
    void readImage(f);
  });
  document.addEventListener('click', (e) => {
    const id = (e.target as Element).closest('button')?.id ?? '', m = id.match(/^z-(ok|no)-(\w+)$/);
    if (id === 'z-choose') inp('z-file').click();
    else if (id === 'z-read') {
      try { handle(readPicture(grabPicture())); } catch (x) { P = [(x as Error).message]; V = null; R = null; D = null; show(); status(say('Reading failed', 'Lezen lukt niet'), 'bad'); }
    } else if (m?.[1] === 'ok') accept(m[2]);
    else if (m) { if (m[2] === 'stock') V = null; else if (m[2] === 'roster') R = null; else D = null; show(); }
  });
}
