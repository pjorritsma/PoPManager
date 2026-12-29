import './ui/language.ts'; // first: sets the language for all other modules
import './style.css';
import './icon.png';
import './appconfig.json';
import { FINAL_CREW, REGIONS } from './data/kags.ts';
import { CT, NM, RES, TR, type CrewType } from './data/tables.ts';
import { auto, clamp, findV, rew, addAmounts, victim } from './core/calc.ts';
import { hasUpgrade, parseTime, regionOf, sailTime, findUpgrade, weekKey, setUpgrade } from './core/progress.ts';
import { away, cn, emptyChoices, st, type Crew, type Port } from './core/port.ts';
import { locale, say } from './core/language.ts';
import { inAlt1, register } from './environment.ts';
import { $, inp } from './ui/dom.ts';
import { bindData } from './ui/data.ts';
import { bindReading } from './ui/reading.ts';
import { bindNotifications } from './ui/notifications.ts';
import { A, startMessage, onChange, undo, msg, change } from './ui/state.ts';
import { calc, tick, paint, PL, trade, utc, fixedFields, vtab } from './ui/render.ts';

declare const VERSION: string;

// ---------- tabs ----------
const TABS = [['port', say('Port', 'Haven')], ['voyages', 'Voyages'], ['crew', 'Crew'], ['stock', say('Stock', 'Voorraad')], ['buying', say('Buy', 'Kopen')]], MORE = ['help', 'settings'];
const wide = matchMedia('(min-width:800px)');
$('nav').innerHTML = TABS.map(([k, n]) => `<a href="#${k}">${n}</a>`).join('');
function tab(): void {
  const h = location.hash.slice(1), all = [...TABS.map((t) => t[0]), ...MORE];
  // In a wide window the stock is always shown next to it.
  const k = !all.includes(h) || (h === 'stock' && wide.matches) ? 'port' : h;
  for (const t of all) $(t).hidden = t !== k;
  for (const l of document.querySelectorAll<HTMLAnchorElement>('nav a, .header a')) l.hash === '#' + k ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current');
}
addEventListener('hashchange', () => { tab(); scrollTo(0, 0); });
wide.addEventListener('change', tab);
// Help and settings close with the same button.
let previous = '#port';
addEventListener('click', (e) => {
  const l = (e.target as Element).closest<HTMLAnchorElement>('.header a');
  if (!l) return;
  if (l.hash === location.hash) { e.preventDefault(); location.hash = previous; } else if (!MORE.includes(location.hash.slice(1))) previous = location.hash || '#port';
});

// Which lists are open is remembered.
const OPEN = 'popmanager-open';
let openLists: Record<string, boolean> = {};
try { openLists = { ...(JSON.parse(localStorage.getItem(OPEN) ?? '{}') as Record<string, boolean>) }; } catch { /* start with the default */ }
for (const d of document.querySelectorAll<HTMLDetailsElement>('details[data-open]')) {
  const k = d.dataset.open!;
  if (typeof openLists[k] === 'boolean') d.open = openLists[k];
  d.addEventListener('toggle', () => { openLists[k] = d.open; try { localStorage.setItem(OPEN, JSON.stringify(openLists)); } catch { /* then not */ } });
}

// ---------- drawing ----------
// Don't redraw while the mouse button is down, or the button disappears under the click.
let pressed = false, pending = 0;
function draw(): void {
  clearTimeout(pending);
  pending = window.setTimeout(() => (pressed ? draw() : paint()), 0);
}
addEventListener('pointerdown', () => { pressed = true; }, true);
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => setTimeout(() => { pressed = false; }, 0), true);

// ---------- input ----------
const LOOSE = new Set(['c-m', 'c-c', 'c-s', 'c-mer', 'v-f', 't-good', 't-res']);
addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement, i = el.id;
  if (/^c-/.test(i)) calc();
  else if (/^t-/.test(i)) trade();
  else if (i === 'v-f') vtab();
  else if (/^u\d$/.test(i)) A.hours[+i[1]] = el.value;
});
addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement, i = el.id, n = Math.max(0, Math.round(+el.value) || 0);
  if (!i || LOOSE.has(i)) return;
  let m: RegExpMatchArray | null;
  if ((m = i.match(/^s-(.+)/))) {
    const k = m[1], t = el.value.replace(/[.,\s]/g, '');
    if (!/^[+-]?\d+$/.test(t)) { el.value = String(st(A.S, k)); msg(say('Enter a whole number.', 'Vul een heel getal in.')); return draw(); }
    change((h) => { h.stock[k] = clamp(k, /^[+-]/.test(t) ? st(h, k) + +t : +t); });
    el.value = st(A.S, k).toLocaleString(locale());
  } else if (i === 'pr') change((h) => { h.voy.prio = el.value === 'chimes' ? 'chimes' : 'goods'; });
  else if ((m = i.match(/^([ym])(\d)$/))) { const [, s, nr] = m; if (s === 'y') A.hours[+nr] = ''; change((h) => { s === 'y' ? (h.voy.ship[+nr].v = el.value) : (h.voy.ship[+nr].m = el.checked); }); }
  else if (el.dataset.have) { const k = el.dataset.have; change((h) => { if (el.checked) h.voy.have[k] = true; else delete h.voy.have[k]; }); }
  else if (el.dataset.up) { const u = findUpgrade(el.dataset.up); if (u) change((h) => setUpgrade(h, u, el.checked)); }
  else if (i === 'reg') change((h) => { h.up.region = +el.value; });
  else if (i === 'target') change((h) => { h.target = el.value; });
  else if (i === 'f-totem') change((h) => { h.parts.totem = el.checked; });
  else if ((m = i.match(/^wk-(.+)/))) { const k = m[1]; change((h) => tickWeek(h, k, el.checked)); }
  else if (i.startsWith('e-')) changeSlot(el, n);
  else if ((m = i.match(/^q-(.+)/))) { const k = m[1] as CrewType; change((h) => { h.roster.goal[k] = Math.min(25, n); }); }
  else if ((m = i.match(/^o-(.+)/)) && el.type === 'checkbox') { const k = m[1]; change((h) => { if (el.checked) h.parts.own[k] = true; else delete h.parts.own[k]; }); }
  else if ((m = i.match(/^f-c([012hc])$/))) {
    const k = m[1];
    change((h) => { if (k === 'c') h.parts.cc = n as 0 | 1 | 2 | 3; else if (k === 'h') h.parts.ch = Math.min(100, n); else h.parts.pct[+k] = Math.min(100, n); });
  } else if ((m = i.match(/^p([op])-(.+)/))) { const [, s, k] = m; change((h) => { h.prices[k] = { ...h.prices[k], ...(s === 'o' ? { on: el.checked } : { v: n }) }; }); }
  else if ((m = i.match(/^d-(.+)/))) { const k = m[1]; change((h) => { if (h.day.key !== utc()) h.day = { key: utc(), done: {} }; if (el.checked) h.day.done[k] = true; else delete h.day.done[k]; }); }
  else if ((m = i.match(/^a-(.+)/))) {
    const k = m[1];
    change((h) => { const o = h.tasks.items.find((x) => x.id === k); if (el.checked) h.tasks.done[k] = true; else delete h.tasks.done[k]; h.stock = addAmounts(h.stock, o?.c ?? {}, el.checked ? 1 : -1); });
  }
});
function tickWeek(h: Port, k: string, on: boolean): void {
  const w = weekKey(Date.now());
  if (h.week.key !== w) h.week = { key: w, done: {} };
  if (on) h.week.done[k] = true; else delete h.week.done[k];
}
function changeSlot(el: HTMLInputElement, n: number): void {
  const k = +A.sel.slice(1), i = el.id, stat = +i[3], w = Math.min(100000, n);
  if (A.sel[0] === 'c') return change((h) => {
    const c = (h.caps[k] ??= { n: 'Captain', v: [0, 0, 0], p: [0, 0, 0] });
    if (i === 'e-n') c.n = el.value.trim() || 'Captain'; else if (i[2] === 'v') c.v[stat] = w; else c.p[stat] = Math.min(100, n);
  });
  change((h) => {
    const c = h.roster.s[k];
    if (i === 'e-t') h.roster.s[k] = el.value === '' ? null : el.value === 'x' ? { t: 'x', n: '', v: [0, 0, 0] } : { t: el.value as CrewType, l: c && c.t !== 'x' ? c.l : 0 };
    else if (c?.t === 'x') { if (i === 'e-n') c.n = el.value.trim(); else c.v[stat] = w; }
    else if (c && i === 'e-l') c.l = Math.min(10, n);
  });
}
const newId = () => Date.now().toString(36);
addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target as HTMLFormElement, id = newId(), t = (x: string) => inp(x).value.trim();
  const amount = (x: string) => Math.min(9999999, Math.max(0, Math.round(+inp(x).value) || 0));
  if (f.id === 'own') {
    const q = (['c-m', 'c-c', 'c-s'] as const).map(amount) as [number, number, number];
    if (!q.some(Boolean)) return msg(say('Enter the requirement first.', 'Vul eerst de eis in.'));
    change((h) => { h.own.push({ id: 'own-' + id, n: t('o-n') || say('Own voyage', 'Eigen voyage'), q, r: inp('o-r').value, a: amount('o-a') }); h.voy.have['own-' + id] = true; }, say('Your voyage is saved and ticked for today.', 'Je voyage is bewaard en aangevinkt voor vandaag.'));
  } else if (f.id === 'fd') { if (!t('fd-t')) return; change((h) => { h.routine.push({ id, t: t('fd-t') }); }); }
  else if (f.id === 'fp') { if (!t('fp-t')) return; const a = amount('fp-a'); change((h) => { h.tasks.items.push({ id, t: t('fp-t'), c: a ? { [inp('fp-r').value]: -a } : {} }); }); }
  f.reset();
});

// ---------- buttons ----------
addEventListener('click', (e) => {
  const b = (e.target as Element).closest('button');
  if (!b) return;
  const d = b.dataset;
  if (b.id === 'undo') return undo();
  if (d.sel) { A.sel = d.sel; return draw(); }
  if (b.id === 'auto') {
    const a = auto(A.S);
    if ('ship' in a) { A.hours = ['', '', '', '']; return change((h) => { h.voy.ship = a.ship; }, say('The best voyages are ready.', 'De beste voyages staan klaar.')); }
    if (a.error === 'at-sea') return msg(say('All ships are at sea.', 'Alle schepen zijn op zee.'));
    location.hash = 'voyages';
    return msg(say('First tick which voyages you can choose today.', 'Vink eerst aan welke voyages je vandaag kunt kiezen.'));
  }
  if (b.id === 'clear') return change((h) => { h.voy.ship = emptyChoices(); }, say('Choices cleared.', 'Keuzes gewist.'));
  if (b.id === 'v-clear') return change((h) => { h.voy.have = {}; }, say('Ticks cleared.', 'Vinkjes gewist.'));
  if (b.id === 'kags-crew') return change((h) => { h.roster.goal = { ...FINAL_CREW }; }, say('Goal filled in. Under Buy you see who you still need.', 'Doel ingevuld. Bij Kopen zie je wie je nog mist.'));
  if (b.id === 'earlier') return change((h) => { for (const r of REGIONS.slice(0, regionOf(h))) for (const u of r.u) setUpgrade(h, u, true); }, say('Everything from earlier regions is ticked.', "Alles uit eerdere regio's is afgevinkt."));
  if (d.bought) {
    const u = findUpgrade(d.bought);
    if (!u || hasUpgrade(A.S, u)) return;
    return change((h) => { setUpgrade(h, u, true); h.stock = addAmounts(h.stock, u.c); }, say(`Bought ${u.n}.`, `${u.n} gekocht.`));
  }
  if (d.back) { const k = d.back; return change((h) => { const l = h.log.find((x) => x.id === k); if (l) l.back = Date.now(); }, say('The ship is back in port.', 'Het schip ligt weer in de haven.')); }
  if (b.id === 'advance') {
    return change((h) => {
      for (const l of away(h)) l.back = Math.min(l.back, Date.now());
      const free = ['at1', 'at2', 'at3'].find((k) => h.week.key !== weekKey(Date.now()) || !h.week.done[k]);
      if (free) tickWeek(h, free, true);
    }, say('All ships are back.', 'Alle schepen zijn terug.'));
  }
  if (d.pick) {
    const k = d.pick, sea = new Set(away(A.S).map((l) => l.ship)), i = A.S.voy.ship.findIndex((x, j) => !findV(A.S, x.v) && !sea.has(j));
    if (i < 0) return msg(say('All ships already have a voyage.', 'Alle schepen hebben al een voyage.'));
    A.hours[i] = '';
    return change((h) => { h.voy.ship[i].v = k; h.voy.have[k] = true; }, say(`Ready for ship ${i + 1}.`, `Klaargezet voor schip ${i + 1}.`));
  }
  if (d.odel) { const k = d.odel; return change((h) => { h.own = h.own.filter((x) => x.id !== k); delete h.voy.have[k]; for (const s of h.voy.ship) if (s.v === k) s.v = ''; }, say('Voyage removed.', 'Voyage verwijderd.')); }
  if (d.sail) return setSail(+d.sail);
  if (d.res) return bringIn(d.id!, d.res as 'success' | 'partial' | 'failed');
  if (d.del) { const k = d.del; return change((h) => { h.stock = addAmounts(h.stock, h.log.find((l) => l.id === k)?.got ?? {}, -1); h.log = h.log.filter((l) => l.id !== k); }, say('Entry removed and reward taken back.', 'Regel verwijderd en beloning teruggedraaid.')); }
  if (d.tdel) {
    const id = d.tdel.slice(2);
    return change((h) => { if (d.tdel![0] === 'd') h.routine = h.routine.filter((x) => x.id !== id); else { h.tasks.items = h.tasks.items.filter((x) => x.id !== id); delete h.tasks.done[id]; } }, say('Task removed.', 'Taak verwijderd.'));
  }
  if (d.buy) {
    const i = victim(A.S), t = d.buy as CrewType;
    if (i === null) return;
    const was: Crew | null = A.S.roster.s[i];
    A.sel = 's' + i;
    return change((h) => { h.roster.s[i] = { t, l: 0 }; h.stock = addAmounts(h.stock, CT[t][2]); }, was ? say(`Replaced ${cn(was)} with ${CT[t][0]}.`, `${cn(was)} vervangen door ${CT[t][0]}.`) : say(`Added ${CT[t][0]}.`, `${CT[t][0]} toegevoegd.`));
  }
  if (b.id === 'e-x') { const k = +A.sel.slice(1), cap = A.sel[0] === 'c'; return change((h) => { if (cap) h.caps[k] = null; else h.roster.s[k] = null; }, say('Slot cleared.', 'Plek leeggemaakt.')); }
  if (b.id === 't-buy') {
    const g = inp('t-good').value, r = inp('t-res').value, n = +d.n!, price = TR[g][RES.findIndex((x) => x[0] === r)];
    return change((h) => { h.stock = addAmounts(h.stock, { [g]: n, [r]: -n * price }); }, say(`Added ${n} ${NM[g].toLowerCase()}.`, `${n} ${NM[g].toLowerCase()} erbij.`));
  }
});
function setSail(i: number): void {
  const p = PL[i], s = A.S.voy.ship[i], v = findV(A.S, s.v);
  if (!p || !v) return;
  const hours = A.hours[i] ? parseTime(A.hours[i]) : sailTime(A.S, v), now = Date.now();
  if (hours === null) return msg(say('Enter how long the ship is away, for example 10:40.', 'Vul in hoelang het schip weg is, bijvoorbeeld 10:40.'));
  A.hours[i] = '';
  change((h) => {
    h.log.unshift({ id: 'v' + newId(), ship: i, name: v.name, rew: rew(v.reward, s.m, h.parts.ch), sent: now, back: Math.round(now + hours * 36e5), status: 'out', crew: p.crew, cap: p.c.i, p: p.P });
    h.voy.ship[i] = { v: '', m: false };
    delete h.voy.have[v.id];
  }, say(`Ship ${i + 1} has set sail.`, `Schip ${i + 1} is uitgevaren.`));
}
function bringIn(id: string, status: 'success' | 'partial' | 'failed'): void {
  const share = { success: 1, partial: 0.2, failed: 0 }[status];
  change((h) => {
    const l = h.log.find((x) => x.id === id);
    if (!l) return;
    l.status = status;
    l.got = share ? Object.fromEntries(Object.entries(l.rew).map(([k, n]) => [k, Math.floor(n * share)])) : {};
    h.stock = addAmounts(h.stock, l.got);
  }, status === 'partial' ? say('Saved with one fifth of the reward. Adjust your stock if needed.', 'Opgeslagen met een vijfde van de beloning. Pas zo nodig je voorraad aan.') : say('Result saved.', 'Resultaat opgeslagen.'));
}

// ---------- start ----------
document.body.classList.toggle('alt1', inAlt1());
$('version').textContent = 'v' + VERSION;
fixedFields();
tab();
bindData();
bindReading();
bindNotifications();
onChange(draw);
paint();
if (startMessage) { $('state').textContent = startMessage; $('state').hidden = false; }
setInterval(() => { if (!pressed) tick(); }, 30000);
register();
