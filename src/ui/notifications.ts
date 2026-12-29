// Notifications of Alt1, and frames around the crew to choose. Only drawing: nothing goes to the game.
import * as a1lib from 'alt1';
import { chooseSlots } from '../core/pointing.ts';
import { away, cn, level } from '../core/port.ts';
import { dueNotices } from '../core/notices.ts';
import { say } from '../core/language.ts';
import { readPicture, slotRect } from '../reader/read.ts';
import { grabPicture, permissions } from '../environment.ts';
import { $, inp } from './dom.ts';
import { A, msg } from './state.ts';
import { PL } from './render.ts';

const OFF = 'popmanager-no-notifications', SEEN = 'popmanager-notified', GROUP = 'popmanager-crew';
const load = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const store = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* then only until the app closes */ } };
let seen: string[] = [];
try { const g: unknown = JSON.parse(load(SEEN) ?? '[]'); if (Array.isArray(g)) seen = g.filter((x) => typeof x === 'string'); } catch { /* start again */ }

function check(): void {
  if (!permissions().overlay || !inp('n-on').checked) return;
  for (const m of dueNotices(A.S, Date.now(), seen)) {
    alt1.showNotification(m.title, m.text, '');
    seen = [...seen, m.key].slice(-50);
    store(SEEN, JSON.stringify(seen));
  }
}

function pointOut(i: number): void {
  const p = PL[i];
  if (!p) return;
  try {
    const r = readPicture(grabPicture(), false).roster;
    if (!r) return msg(say('I cannot see the Crew Roster. Open it in the game and click again.', 'Ik zie de Crew Roster niet. Open hem in het spel en klik nog eens.'));
    const { slots, missing } = chooseSlots(r, p.crew.map((j) => A.S.roster.s[j]!), i + 1, new Set(away(A.S).map((l) => l.ship + 1)));
    const green = a1lib.mixColor(120, 255, 90), duration = 20000;
    alt1.overLayClearGroup(GROUP);
    alt1.overLaySetGroup(GROUP);
    for (const v of slots) { const k = slotRect(r, v); alt1.overLayRect(green, k.x - 5, k.y - 5, k.w + 10, k.h + 10, duration, 3); }
    alt1.overLayTextEx(`${say('Ship', 'Schip')} ${i + 1}: ${p.c.n}`, green, 16, r.pos.x + 104, r.pos.y - 48, duration, '', true, true);
    alt1.overLaySetGroup('');
    const missingNames = missing.map((c) => `${cn(c)}${c.t === 'x' ? '' : ` level ${level(c)}`}`).join(', ');
    msg(missing.length ? say(`I found ${slots.length} of the ${p.crew.length} crew members. Not found: ${missingNames}. Read your Crew Roster again first.`, `Ik vind ${slots.length} van de ${p.crew.length} crewleden. Niet gevonden: ${missingNames}. Lees eerst je Crew Roster opnieuw.`) : say(`Your crew for ship ${i + 1} is framed for 20 seconds. Captain: ${p.c.n}.`, `Je crew voor schip ${i + 1} is 20 seconden omrand. Captain: ${p.c.n}.`));
  } catch (e) { msg((e as Error).message); }
}

export function bindNotifications(): void {
  $('n-block').hidden = !permissions().overlay;
  inp('n-on').checked = load(OFF) !== '1';
  $('n-on').addEventListener('change', () => { store(OFF, inp('n-on').checked ? '0' : '1'); check(); });
  document.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('button');
    if (b?.dataset.point) pointOut(+b.dataset.point);
    else if (b?.id === 'n-test') alt1.showNotification('PoP Manager', say('This is what a notification looks like.', 'Zo ziet een melding eruit.'), '');
  });
  check();
  setInterval(check, 20000);
}
