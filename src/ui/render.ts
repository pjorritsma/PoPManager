// Everything that is shown on the screen. Reads the port, doesn't change it.
import { BOOSTS, FINAL_CAPTAINS, ICONS, LAST_REGION, REGIONS, WEEK, type Upgrade } from '../data/kags.ts';
import { CT, DAY, GOODS, NM, PARTS, PROD, RES, isG, type Amounts, type CrewType, type Stats } from '../data/tables.ts';
import {
  allTypes, base, boosts, ccOutcomes, dp, findV, tradeAdvice, isGv, missing, on, pct, plan, price, rew, solo, shortage, val, victim, VOY,
  type Base, type Solution, type Assignment, type Voyage,
} from '../core/calc.ts';
import { formatTime, captainGoal, focus, savedPercent, hasUpgrade, openUpgrades, regionOf, sailTime, nextUpgrade, weekKey } from '../core/progress.ts';
import { CHIMES_LIMIT } from '../core/notices.ts';
import { locale, say } from '../core/language.ts';
import { away, cn, count, cs, level, st, SHIPS, type Captain, type Crew, type Port, type LogEntry } from '../core/port.ts';
import { $, esc, ico, inp, mln, nf, image, put, rtxt, setField } from './dom.ts';
import { permissions } from '../environment.ts';
import { A } from './state.ts';

export const STATS = ['Morale', 'Combat', 'Seafaring'] as const;
export const utc = (): string => new Date().toISOString().slice(0, 10);
/** The division that is on the screen now. */
export let PL: (Assignment | undefined)[] = [];
let B: Base;

const grade = (P: number) => (P >= 95 ? 'high' : P >= 75 ? 'mid' : 'low');
const bar = (P: number, k = '') => `<div class="bar ${k}"><i style="width:${P}%"></i></div>`;
const chance = (P: number) => `<span class="chance ${grade(P)}">${P}%</span>`;
const letters = (n: string) => esc((n || '?').split(' ').map((w) => w[0]).join('').slice(0, 3));
const crewImage = (c: Crew) => (c.t !== 'x' && image(c.t) ? `<img src="${image(c.t)}" alt="">` : esc(cn(c).slice(0, 3))) + (c.t === 'x' ? '' : `<u>${c.l}</u>`);
const captainImage = (c: Captain) => (image(c.n) ? `<img src="${image(c.n)}" alt="">` : letters(c.n));
export const face = (c: Crew | null) => (c ? `<span class="sl" role="img" title="${esc(cn(c))}, level ${level(c)}" aria-label="${esc(cn(c))}, level ${level(c)}">${crewImage(c)}</span>` : '');
const cface = (c: Captain | null) => (c ? `<span class="sl cap" role="img" title="${esc(c.n)}" aria-label="Captain ${esc(c.n)}">${captainImage(c)}</span>` : '');
const requirements = (v: Voyage) => STATS.map((x, j) => (v.req[j] ? `${nf(v.req[j])} ${x.toLowerCase()}` : '')).filter(Boolean).join(', ');
const amounts = (l: [string, number][]) => l.map(([k, n]) => `${nf(n)} ${NM[k].toLowerCase()}`).join(say(' and ', ' en '));
const shortageText = (h: Port, c: Amounts) => amounts(shortage(h, c));
const cost = (c: Amounts) => amounts(Object.entries(c).map(([k, n]) => [k, -n]));
/** Icon with amount, for places where the name doesn't fit. */
const compact = (r: Amounts) => Object.entries(r).map(([k, n]) => `<span class="n" title="${NM[k]}">${ico(k)} ${nf(n)}</span>`).join(' ') || `<span class="muted">${say('special', 'speciaal')}</span>`;
const setup = (o: Solution) => `<dl class="kv"><dt>Captain</dt><dd>${esc(o.c.n)}</dd><dt>Ram</dt><dd>${o.s.r}</dd><dt>Deck</dt><dd>${o.s.d}</dd><dt>Hull</dt><dd>${o.s.h}</dd></dl>`;
function boostText(q: Stats, o: Solution): string {
  if (pct(o.p) >= 100) return '';
  const n = boosts(q, o);
  return `<p class="muted small">${n ? `${say('For 100%: ', 'Voor 100%: ')}${n.flatMap((x, j) => (x ? [`${x}x ${BOOSTS[j]}`] : [])).join(say(' and ', ' en '))}.` : say('Even three boosts per stat will not get you to 100%.', 'Ook met drie boosts per stat haal je geen 100%.')}</p>`;
}
const stillNeeded = (m: string) => say(`${m} short`, `Nog ${m} nodig`);
const duration = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} ${say('h', 'u')} ${m % 60} min` : `${m} min`);

// ---------- ships ----------
export function fleet(): void {
  const h = A.S, all = VOY(h), have = all.filter((v) => h.voy.have[v.id]);
  const group = (name: string, l: Voyage[], c: string) => (l.length ? `<optgroup label="${name}">${l.map((v) => `<option value="${esc(v.id)}" ${v.id === c ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</optgroup>` : '');
  const gone = away(h), underway = gone.some((e) => e.back > Date.now());
  put($('fleet'), Array.from({ length: SHIPS }, (_, i) => {
    const e = gone.find((l) => l.ship === i);
    return `<div class="panel section ship">${e ? atSea(h, e) : inPort(i)}</div>`;
  }).join('') + (underway ? `<button id="advance" title="${say('The Advance Time spell brings all ships back at once', 'De spell Advance Time haalt alle schepen meteen terug')}">${say('Used Advance Time', 'Advance Time gebruikt')}</button>` : ''));

  function inPort(i: number): string {
    const s = h.voy.ship[i], v = findV(h, s.v), p = PL[i], rest = all.filter((x) => !have.includes(x));
    const head = `<div class="ship-head"><span class="ship-no" title="${say('Ship', 'Schip')} ${i + 1}">${i + 1}</span><select id="y${i}" aria-label="${say('Voyage for ship', 'Voyage voor schip')} ${i + 1}"><option value="">${say('In port, choose a voyage', 'In de haven, kies een voyage')}</option>${group(say('I have today', 'Heb ik vandaag'), have, s.v)}${group('Trade goods', rest.filter((x) => !x.own && isGv(x)), s.v)}${group(say('Chimes and azure', 'Chimes en azure'), rest.filter((x) => !x.own && !isGv(x)), s.v)}${group(say('Your own voyages', 'Eigen voyages'), rest.filter((x) => x.own), s.v)}</select>${v && p ? chance(p.P) : ''}</div>`;
    if (!v) return head;
    const info = `${p ? bar(p.P, grade(p.P)) : ''}<div class="line"><span>${compact(rew(v.reward, s.m, h.parts.ch))}</span><label class="inline" style="flex:none" title="${say('Bring one Merchant for 33% more reward', 'Eén Merchant mee voor 33% meer beloning')}">Merchant<input type="checkbox" id="m${i}" ${s.m ? 'checked' : ''}></label></div><div class="muted small">${requirements(v)}</div>`;
    if (!p) return head + info + `<p class="short">${noPlan(h, s.m)}</p>`;
    return head + info + `<div class="slots">${cface(p.c)}${p.crew.map((j) => face(h.roster.s[j])).join('')}</div>${setup(p)}${boostText(v.req, p)}<div class="row"><input id="u${i}" value="${esc(A.hours[i] || formatTime(sailTime(h, v)))}" aria-label="${say('Hours away', 'Uren weg')}" title="${say('How long the ship is away. Filled in is the time at top speed. Change it if the game shows something else', 'Hoe lang het schip weg is. Ingevuld is de tijd op topsnelheid, pas hem aan als het spel iets anders toont')}"><span class="muted small">${say('hours', 'uur')}</span>${permissions().screen && permissions().overlay ? `<button id="w${i}" data-point="${i}" title="${say('Draws frames around this crew in the game', 'Zet in het spel kaders om deze crew')}">${say('Point out', 'Wijs aan')}</button>` : ''}<button class="button" id="g${i}" data-sail="${i}">${say('Set sail', 'Uitvaren')}</button></div>`;
  }
}
function noPlan(h: Port, merchant: boolean): string {
  if (!h.roster.s.some(Boolean) || !h.caps.some(Boolean)) return say('First enter your crew and captains under Crew, or load your data.', 'Vul eerst je crew en captains in bij Crew, of laad je gegevens.');
  return merchant ? say('No Merchant, crew or captain is free. Turn Merchant off or collect a ship first.', 'Er is geen Merchant, crew of captain vrij. Zet Merchant uit of haal eerst een schip binnen.') : say('No crew or captain is free for this ship.', 'Er is geen crew of captain meer vrij voor dit schip.');
}
function atSea(h: Port, e: LogEntry): string {
  const now = Date.now(), m = Math.ceil((e.back - now) / 6e4), P = Math.max(0, Math.min(100, Math.round(((now - e.sent) / Math.max(1, e.back - e.sent)) * 100)));
  return `<div class="ship-head"><span class="ship-no" title="${say('Ship', 'Schip')} ${e.ship + 1}">${e.ship + 1}</span><span class="ship-name" title="${esc(e.name)}">${esc(e.name)}</span><span class="n ${m > 0 ? 'muted' : 'ok'}">${m > 0 ? duration(m) : say('Back', 'Terug')}</span></div>${bar(P, m > 0 ? '' : 'high')}<div class="line"><span>${compact(e.rew)}</span>${m > 0 ? `<button id="t${e.ship}" class="x" data-back="${esc(e.id)}">${say('Already back', 'Al terug')}</button>` : `<span class="muted small">${say('chance was', 'kans was')} ${e.p}%</span>`}</div>`
    + (m > 0 ? '' : `<div class="row">${[['success', say('Success', 'Gelukt'), 'button'], ['partial', say('Partial', 'Deels'), ''], ['failed', say('Failed', 'Mislukt'), '']].map(([k, n, c]) => `<button class="${c}" id="r${e.ship}${k}" data-res="${k}" data-id="${esc(e.id)}">${n}</button>`).join('')}</div>`);
}

// ---------- crew ----------
function crew(): void {
  const h = A.S, L = away(h), sel = A.sel, C = h.caps, R = h.roster.s;
  const slotButton = (id: string, cap: boolean, gone: LogEntry | undefined, name: string, picture: string) =>
    `<button class="sl ${cap ? 'cap' : ''} ${sel === id ? 'sel' : ''} ${gone ? 'away' : ''}" id="k${id}" data-sel="${id}" title="${esc(name)}" aria-pressed="${sel === id}" aria-label="${esc(name)}${gone ? `, ${say('on ship', 'op schip')} ${gone.ship + 1}` : ''}">${picture || '+'}${gone ? `<em>${gone.ship + 1}</em>` : ''}</button>`;
  put($('ros'), C.map((c, r) => slotButton('c' + r, true, L.find((l) => l.cap === r), `Captain ${r + 1}: ${c?.n || say('empty', 'leeg')}`, c ? captainImage(c) : '')
    + R.slice(r * 5, r * 5 + 5).map((x, k) => { const i = r * 5 + k; return slotButton('s' + i, false, L.find((l) => l.crew.includes(i)), `${say('Slot', 'Plek')} ${i + 1}: ${x ? `${cn(x)}, level ${level(x)}` : say('empty', 'leeg')}`, x ? crewImage(x) : ''); }).join('')).join(''));
  $('rosn').textContent = say(`Captains on the left, ${R.filter(Boolean).length} of 25 crew slots on the right. Click a slot to change it.`, `Links je captains, rechts ${R.filter(Boolean).length} van 25 crewplekken. Klik op een plek om hem aan te passen.`);

  const n = +sel.slice(1), num = (id: string, l: string, v: number) => `<label>${l}<input type="number" min="0" id="${id}" value="${v}"></label>`;
  let d: string, filled: boolean;
  if (sel[0] === 'c') {
    const c = C[n];
    filled = !!c;
    d = `<label>Captain ${n + 1}<input id="e-n" value="${esc(c?.n)}" maxlength="40" placeholder="${say('Name', 'Naam')}"></label><div class="grid3">${STATS.map((x, j) => num('e-v' + j, x, c?.v[j] ?? 0)).join('')}${STATS.map((x, j) => num('e-p' + j, x + ' +%', c?.p[j] ?? 0)).join('')}</div><p class="muted small">${say('Copy the stats from the game. For +%, add up the traits that give 1%.', 'Neem de stats over uit het spel. Tel bij +% de traits op die 1% geven.')}</p>`;
  } else {
    const c = R[n];
    filled = !!c;
    d = `<label>${say('Slot', 'Plek')} ${n + 1}<select id="e-t"><option value="">${say('Empty', 'Leeg')}</option>${Object.entries(CT).map(([k, v]) => `<option value="${k}" ${c?.t === k ? 'selected' : ''}>${v[0]}</option>`).join('')}<option value="x" ${c?.t === 'x' ? 'selected' : ''}>${say('Other crew', 'Andere crew')}</option></select></label>`;
    if (c?.t === 'x') d += `<label>${say('Name', 'Naam')}<input id="e-n" value="${esc(c.n)}" maxlength="40"></label><div class="grid3">${STATS.map((x, j) => num('e-v' + j, x, c.v[j])).join('')}</div>`;
    else if (c) {
      const v = cs(c);
      d += `<label>Level<input type="number" min="0" max="10" id="e-l" value="${c.l}"></label><dl class="kv r">${STATS.map((x, j) => `<dt>${x}</dt><dd>${nf(v[j])}</dd>`).join('')}</dl>${c.t === 'ex' ? `<p class="small muted">${say('Solidarity: +125 to all stats per type of crew on board.', 'Solidarity: +125 op alles per soort crew aan boord.')}</p>` : c.t === 'mer' ? `<p class="small muted">${say('Merchant: 33% more reward.', 'Merchant: 33% meer beloning.')}</p>` : ''}`;
    }
  }
  put($('det'), d + (filled ? `<button id="e-x">${say('Clear slot', 'Plek leegmaken')}</button>` : ''));

  const goal = h.roster.goal, sum = Object.values(goal).reduce((a, x) => a + (x || 0), 0);
  put($('goal'), (Object.keys(CT) as CrewType[]).map((k) => { const have = count(h, k), want = goal[k] || 0; return `<label class="crew-goal">${ico(k) || '<i class="ic"></i>'}<span>${CT[k][0]}</span><b class="${have >= want ? 'ok' : ''}">${have}</b> ${say('of', 'van')} <input type="number" min="0" max="25" id="q-${k}" value="${want}"></label>`; }).join('')
    + (sum > 25 ? say(`<p class="short">That is ${sum} in total, but your roster holds 25.</p>`, `<p class="short">Samen ${sum}, maar er passen er 25 in je roster.</p>`) : ''));
  const M = missing(h), o = victim(h);
  put($('captain-goal'), regionOf(h) < LAST_REGION ? '' : `<p class="muted small">${say('Captains with 2,100 or more in their best stat: ', 'Captains met 2.100 of meer in hun beste stat: ')}${captainGoal(h).map(([a, b], j) => `${STATS[j].toLowerCase()} <b class="${a >= b ? 'ok' : ''}">${a} ${say('of', 'van')} ${b}</b>`).join(', ')}. ${say(`Kags recommends ${FINAL_CAPTAINS.join(', ')}, each with four 1% traits in that stat.`, `Kags raadt ${FINAL_CAPTAINS.join(', ')} aan, elk met vier traits van 1% in die stat.`)}</p>`);
  put($('buy-crew'), M.map(([t, q]) => {
    const m = shortageText(h, CT[t][2]), old = o === null ? null : R[o];
    return `<li>${ico(t)}<span style="flex:1">${say('Need', 'Nog')} ${q} ${CT[t][0]}<small>${cost(CT[t][2])} ${say('each', 'per stuk')}${old ? `, ${say('replacing a', 'voor een')} ${esc(cn(old))}` : ''}</small>${m ? `<small class="short">${stillNeeded(m)}</small>` : ''}</span><button id="b-${t}" data-buy="${t}" ${m || o === null ? 'disabled' : ''}>${say('Bought', 'Gekocht')}</button></li>`;
  }).join('') || `<li><span>${sum ? say('Your crew matches your goal.', 'Je crew voldoet aan je doel.') : say('First choose the crew you want under <a href="#crew">Crew</a>.', 'Kies eerst bij <a href="#crew">Crew</a> welke crew je wilt.')}</span></li>`);
}

// ---------- voyages ----------
export function calc(): void {
  const q = ['c-m', 'c-c', 'c-s'].map((i) => Math.max(0, +inp(i).value || 0)) as Stats, mer = inp('c-mer').checked;
  if (!q.some(Boolean)) return put($('calc'), say('Enter at least one requirement.', 'Vul minstens één eis in.'));
  const o = solo(B, q, mer);
  if (!o) return put($('calc'), mer && !count(A.S, 'mer') ? say('You do not have a Merchant yet.', 'Je hebt nog geen Merchant.') : say('First enter your crew and captains under Crew, or load your data.', 'Vul eerst je crew en captains in bij Crew, of laad je gegevens.'));
  const P = pct(o.p), cc = A.S.parts.cc, u = ccOutcomes(o.p, cc);
  put($('calc'), `<div class="line"><span>${P >= 95 ? say('Do it.', 'Doen.') : P >= 75 ? say('Possible. Bring a lifeboat.', 'Kan. Neem een lifeboat mee.') : say('Better pick another voyage.', 'Liever een andere voyage.')}</span>${chance(P)}</div>${bar(P, grade(P))}<div class="slots">${cface(o.c)}${o.t.n.flatMap(([g, k]) => B.G[g].i.slice(0, k)).map((j) => face(A.S.roster.s[j])).join('')}</div>${setup(o)}${boostText(q, o)}`
    + (cc && P < 100 ? say(`<p class="muted small">Does the game show ${u.times}% or ${u.req}% for this setup? Then the Command Centre works differently from what Kags describes.</p>`, `<p class="muted small">Toont het spel met deze opstelling ${u.times}% of ${u.req}%? Dan telt het Command Centre anders mee dan Kags schrijft.</p>`) : ''));
}
export function vtab(): void {
  const h = A.S, f = inp('v-f').value, merchant = count(h, 'mer') > 0;
  const R = VOY(h).filter((v) => f === 'all' || (f === 'have' && h.voy.have[v.id]) || (f === 'goods' && isGv(v)) || (f === 'chimes' && !isGv(v)))
    .map((v) => { const a = pct(solo(B, v.req, false)?.p ?? 0), g = isGv(v); return { v, a, m: merchant ? pct(solo(B, v.req, true)?.p ?? 0) : null, target: h.target in v.reward, sc: (g ? 1e7 : 0) + (g ? val(h, v) : v.reward.chimes || 0) * (a / 100) ** 2 }; })
    .sort((p, q) => +q.target - +p.target || q.sc - p.sc);
  put($('vt'), R.map(({ v, a, m }) => {
    const k = esc(v.id);
    return `<div class="voy"><input type="checkbox" id="h-${k}" data-have="${k}" aria-label="${esc(v.name)}, ${say('I have this today', 'heb ik vandaag')}" ${h.voy.have[v.id] ? 'checked' : ''}><button class="voy-name" id="p-${k}" data-pick="${k}" title="${say('Put on a free ship', 'Op een vrij schip zetten')}: ${esc(v.name)}">${esc(v.name)}</button><span class="n">${compact(v.reward)}</span>${bar(a, grade(a))}<div class="line small muted"><span>${requirements(v)}</span><span class="n">${chance(a)}${m === null ? '' : ` <span title="${say('With a Merchant', 'Met Merchant')}">(${m}%)</span>`}${v.own ? ` <button class="x" id="w-${k}" data-odel="${k}" aria-label="${say('Remove', 'Verwijderen')}: ${esc(v.name)}">✕</button>` : ''}</span></div></div>`;
  }).join('') || `<p>${f === 'have' ? say('You have not ticked anything yet.', 'Je hebt nog niets aangevinkt.') : say('No voyages.', 'Geen voyages.')}</p>`);
}
function direction(): void {
  const h = A.S, f = focus(h);
  inp('target').value = h.target;
  put($('target-note'), `<p>${ico(h.target)} ${nf(st(h, h.target))} ${say('of 250. Build these adventurer icons', 'van 250. Bouw deze adventurer icons')}: <span class="icons">${ICONS[h.target].map(([n, q]) => `${q}x ${n}`).join(', ')}</span>.</p>`
    + (f ? `<p>${say('Focus your normal voyages on', 'Zet je gewone voyages op')} <span class="icons">${f}</span>.${f === 'The Loop' ? say(' The trade good voyage from The Shield is already out.', ' De trade good-voyage van The Shield is al weg.') : ''}</p>` : ''));
}

// ---------- tasks ----------
function tasks(): void {
  const h = A.S, day = h.day.key === utc() ? h.day.done : {}, week = h.week.key === weekKey(Date.now()) ? h.week.done : {};
  const T: [string, string, boolean][] = [...DAY.map(([k, en, nl]): [string, string, boolean] => [k, say(en, nl), false]), ...(new Date().getUTCDay() === 4 ? [['tip', say("Thursday: Barmaid's Tip, after your voyage rerolls", "Donderdag: Barmaid's Tip, na je voyage rerolls"), false] as [string, string, boolean]] : []), ...h.routine.map((o): [string, string, boolean] => [o.id, o.t, true])];
  const li = (id: string, t: string, s: string, c: boolean, w: string, removable: boolean) => `<li><label><input type="checkbox" id="${esc(id)}" ${c ? 'checked' : ''}><span class="${c ? 'done' : ''}">${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}${w ? `<small class="short">${esc(w)}</small>` : ''}</span></label>${removable ? `<button class="x" id="z${esc(id)}" data-tdel="${esc(id)}" aria-label="${say('Remove', 'Verwijderen')}: ${esc(t)}">✕</button>` : ''}</li>`;
  put($('day'), T.map(([k, t, own]) => li('d-' + k, t, '', !!day[k], '', own)).join(''));
  $('day-n').textContent = `${T.filter(([k]) => day[k]).length} ${say('of', 'van')} ${T.length}`;
  put($('week'), WEEK.map(([k, en, nl]) => li('wk-' + k, say(en, nl), '', !!week[k], '', false)).join(''));
  $('week-n').textContent = `${WEEK.filter(([k]) => week[k]).length} ${say('of', 'van')} ${WEEK.length}`;
  put($('plan'), h.tasks.items.map((o) => { const d = !!h.tasks.done[o.id], m = d ? '' : shortageText(h, o.c); return li('a-' + o.id, o.t, Object.keys(o.c).length ? cost(o.c) : '', d, m ? stillNeeded(m) : '', true); }).join('') || `<li><span class="muted">${say('No plans yet.', 'Nog geen plannen.')}</span></li>`);
}

// ---------- buying ----------
function upgradesList(): void {
  const h = A.S, r = regionOf(h), v = nextUpgrade(h), earlier = REGIONS.slice(0, r).reduce((a, _, i) => a + openUpgrades(h, i).length, 0);
  inp('reg').value = String(r);
  const row = (u: Upgrade) => {
    const have = hasUpgrade(h, u), m = have ? '' : shortageText(h, u.c), k = esc(u.n);
    return `<div class="upg ${have ? 'owned' : ''} ${u === v?.u ? 'first' : ''}"><label><input type="checkbox" id="up-${k}" data-up="${k}" ${have ? 'checked' : ''}>${have ? `<span class="done">${k}</span>` : `<span><b>${k}</b><small>${cost(u.c)}${u.extra ? `. ${say(...u.extra)}` : ''}</small>${m ? `<small class="short">${stillNeeded(m)}</small>` : ''}</span>`}</label>${have ? '' : `<button id="bu-${k}" data-bought="${k}" ${m ? 'disabled' : ''}>${say('Bought', 'Gekocht')}</button>`}</div>`;
  };
  const block = (i: number) => `<div class="reg"><div class="line"><b>${REGIONS[i].n}</b><span class="muted">${REGIONS[i].u.length - openUpgrades(h, i).length} ${say('of', 'van')} ${REGIONS[i].u.length}</span></div>${REGIONS[i].u.map(row).join('')}</div>`;
  put($('upg'), (earlier && r ? `<div class="upg"><span style="flex:1">${say(`Upgrades still open in earlier regions: ${earlier}.`, `Upgrades nog open in eerdere regio's: ${earlier}.`)}</span><button id="earlier">${say('Got them', 'Heb ik al')}</button></div>` : '')
    + block(r) + REGIONS.slice(0, r).map((_, i) => i).reverse().filter((i) => openUpgrades(h, i).length).map(block).join(''));
  const P = v ? savedPercent(h, v.u) : 100, left = v ? shortageText(h, v.u.c) : '';
  put($('next'), v ? `<div class="line"><span class="next-t">${esc(v.u.n)}</span><span class="muted">${REGIONS[v.region].u.length - openUpgrades(h, v.region).length} ${say('of', 'van')} ${REGIONS[v.region].u.length}</span></div>${bar(P)}<div class="muted small">${left ? say(`Next upgrade, ${left} to go`, `Volgende upgrade, nog ${left}`) : say('Next upgrade, you have enough', 'Volgende upgrade, je hebt genoeg')}</div>` : `<span class="ok">${say('You have all upgrades.', 'Je hebt alle upgrades.')}</span>`);
}

// ---------- trading ----------
export function trade(): void {
  const h = A.S, g = inp('t-good').value, r = inp('t-res').value, a = tradeAdvice(h, g, r), R = NM[r].toLowerCase();
  const [head, text] = {
    full: [say('Full', 'Vol'), say(`You already have ${nf(st(h, g))} ${NM[g].toLowerCase()}. You cannot store more.`, `Je hebt al ${nf(st(h, g))} ${NM[g].toLowerCase()}. Meer kun je niet bewaren.`)],
    skip: [say('Skip', 'Overslaan'), say(`${NM[g]}: not worth much. Keep your ${R}.`, `${NM[g]} zijn weinig waard. Bewaar je ${R}.`)],
    take: [say(`Take ${a.n}`, `Neem er ${a.n}`), say(`Costs ${nf(a.n * a.price)} ${R} and is worth about ${mln(a.value)}.`, `Kost ${nf(a.n * a.price)} ${R} en is ongeveer ${mln(a.value)} waard.`)],
    'not-now': [say('Not now', 'Nu niet'), say(`You can afford ${a.n}, but that leaves too little ${R} for your plans.`, `Je kunt er ${a.n} betalen, maar dan houd je te weinig ${R} over voor je plannen.`)],
    'not-enough': [say('Not enough', 'Te weinig'), say(`One costs ${nf(a.price)} ${R} and you have ${nf(st(h, r))}.`, `Eén stuk kost ${nf(a.price)} ${R} en je hebt er ${nf(st(h, r))}.`)],
  }[a.type];
  put($('trade'), `<span class="big">${head}</span><p>${text}</p><p class="muted small">${say(`${nf(a.price)} each, at most ${a.max} per day.`, `${nf(a.price)} per stuk, maximaal ${a.max} per dag.`)}${a.setAside ? say(` I set aside ${nf(a.setAside)} ${R} for your plans${g === 'bones' ? '' : ' and 15 ancient bones'}.`, ` Ik houd ${nf(a.setAside)} ${R} apart voor je plannen${g === 'bones' ? '' : ' en 15 ancient bones'}.`) : ''}</p>${a.type === 'take' ? `<button class="button" id="t-buy" data-n="${a.n}">${say(`Bought: add ${a.n}`, `Gekocht: ${a.n} erbij`)}</button>` : ''}`);
}
function goods(): void {
  const h = A.S, mk = (c: Record<string, number>) => Object.entries(c).map(([k, v]) => `${v}x ${k}`).join(', ');
  let sum = 0;
  put($('goods'), GOODS.map(([k, n]) => {
    const x = st(h, k), d = dp(h, k, x + 80), b = d[x];
    sum += b[0];
    let j = 1;
    while (j < 80 && d[x + j][0] <= b[0]) j++;
    const y = d[x + j];
    return `<div class="good"><div class="line"><span>${ico(k)} <b>${nf(x)}</b> ${n}</span><b>${b[0] ? mln(b[0]) : ''}</b></div>${b[0] ? `<div class="small">${say('Now', 'Nu')}: ${mk(b[1])}</div>` : ''}${y[0] > b[0] && x + j <= 250 ? `<div class="small muted">${say(`${j} more`, `Nog ${j} erbij`)}: ${mk(y[1])}, ${mln(y[0])}</div>` : ''}</div>`;
  }).join(''));
  $('worth').innerHTML = say(`About <b>${mln(sum)}</b> in total if you make and sell everything now.`, `Samen ongeveer <b>${mln(sum)}</b> als je nu alles maakt en verkoopt.`);
  for (const p of PROD) { setField('pp-' + p[0], price(h, p)); inp('po-' + p[0]).checked = on(h, p); }
}

// ---------- log ----------
function logs(): void {
  const L = A.S.log.filter((l) => l.status !== 'out'), w = L.filter((l) => l.sent > Date.now() - 7 * 864e5), received: Amounts = {};
  for (const l of w) for (const [k, n] of Object.entries(l.got ?? {})) if (isG(k)) received[k] = (received[k] ?? 0) + n;
  $('log-n').textContent = L.length ? `${w.length} ${say('this week', 'deze week')}` : '';
  $('lstat').textContent = L.length ? `${say('Last 7 days', 'Afgelopen 7 dagen')}: ${w.length} voyages, ${w.filter((l) => l.status === 'success').length} ${say('successful', 'gelukt')}${Object.keys(received).length ? `. ${say('Received', 'Binnen')}: ${rtxt(received)}` : ''}.` : say('No finished voyages yet.', 'Nog geen afgeronde voyages.');
  const name = { out: say('at sea', 'op zee'), success: say('success', 'gelukt'), partial: say('partial success', 'deels gelukt'), failed: say('failed', 'mislukt') };
  put($('lt'), A.S.log.slice(0, 200).map((l, i) => `<div class="log"><div>${esc(l.name)}<br><span class="muted small">${new Date(l.sent).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}, ${say('ship', 'schip')} ${l.ship + 1}, ${name[l.status]}</span></div><span class="n">${l.status === 'failed' ? say('None', 'Geen') : compact(l.got ?? l.rew)}</span><button class="x" id="l${i}" data-del="${esc(l.id)}" aria-label="${say('Remove entry', 'Regel verwijderen')}">✕</button></div>`).join(''));
}

// ---------- everything ----------
/** What changes by itself as time passes. */
export function tick(): void {
  const t = new Date(), h = A.S, chimes = st(h, 'chimes'), left = duration(1440 - (t.getUTCHours() * 60 + t.getUTCMinutes()));
  put($('limit'), chimes > CHIMES_LIMIT ? `<p class="warn">${say(`${nf(chimes)} chimes. Anything over 200,000 is lost at the reset, in ${left}.`, `${nf(chimes)} chimes. Boven 200.000 verdwijnt bij de reset, over ${left}.`)}</p>` : '');
  tasks();
  fleet();
}
export function paint(): void {
  const h = A.S;
  B = base(h);
  PL = plan(h);
  tick(); crew(); vtab(); calc(); direction(); upgradesList(); trade(); goods(); logs();
  const ticked = VOY(h).filter((v) => h.voy.have[v.id]).length;
  $('auto-note').innerHTML = ticked ? say(`Picks from what you ticked: ${ticked}.`, `Kiest uit wat je hebt aangevinkt: ${ticked}.`) : say('First tick what you can choose today under <a href="#voyages">Voyages</a>.', 'Vink bij <a href="#voyages">Voyages</a> eerst aan wat je vandaag kunt kiezen.');
  inp('pr').value = h.voy.prio;
  for (const [k] of allTypes) setField('s-' + k, nf(st(h, k)));
  for (const p of Object.values(PARTS).flat()) inp('o-' + p[0]).checked = !!h.parts.own[p[0]];
  [0, 1, 2].forEach((j) => setField('f-c' + j, h.parts.pct[j]));
  setField('f-ch', h.parts.ch);
  inp('f-cc').value = String(h.parts.cc);
  inp('f-totem').checked = h.parts.totem;
}

/** The fields that are made once. */
export function fixedFields(): void {
  const options = (l: [string, string][]) => l.map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
  for (const [id, l] of [['sr', RES], ['sg', GOODS]] as const) $(id).innerHTML = l.map(([k, n]) => `<label title="${n}">${ico(k)}<input inputmode="tel" id="s-${k}" aria-label="${n}" autocomplete="off"></label>`).join('');
  $('parts').innerHTML = Object.values(PARTS).flat().map((p) => `<label class="setting">${p[0]}<input type="checkbox" id="o-${p[0]}"></label>`).join('');
  $('pcts').innerHTML = [['c0', 'Shipwright morale %'], ['c1', 'Shipwright combat %'], ['c2', 'Shipwright seafaring %'], ['ch', say('Chimes bonus %', 'Chimes-bonus %')]].map(([k, n]) => `<label class="setting">${n}<input type="number" min="0" max="100" id="f-${k}"></label>`).join('')
    + `<label class="setting" title="In Fort Forinthry">Command Centre<select id="f-cc"><option value="0">${say('None', 'Geen')}</option><option value="1">Tier 1, +3</option><option value="2">Tier 2, +6</option><option value="3">Tier 3, +10</option></select></label><label class="setting" title="${say('On Anachronia. Voyages take 15% less time', 'Op Anachronia. Voyages duren 15% korter')}">Totem of Navigation<input type="checkbox" id="f-totem"></label>`;
  $('pt').innerHTML = PROD.map((p) => `<div class="price"><input type="checkbox" id="po-${p[0]}" aria-label="${say('Make', 'Maken')}: ${p[3]}">${ico(p[1])}<span>${p[3]} <span class="muted">(${p[2]})</span></span><input type="number" min="0" id="pp-${p[0]}" aria-label="${say('Value', 'Waarde')}: ${p[3]}"></div>`).join('');
  $('t-good').innerHTML = $('target').innerHTML = options(GOODS);
  $('t-res').innerHTML = options(RES.slice(1));
  $('fp-r').innerHTML = options(RES);
  $('o-r').innerHTML = options([...RES, ...GOODS]);
  $('reg').innerHTML = options(REGIONS.map((r, i) => [String(i), r.n]));
  for (const [id, v] of [['c-m', '11400'], ['c-c', '11400'], ['c-s', '11400'], ['t-res', 'steel']]) inp(id).value = v;
}
