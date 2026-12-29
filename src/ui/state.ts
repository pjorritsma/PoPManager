// The current port, saving, messages and undo.
import { copy, emptyPort, type Port } from '../core/port.ts';
import { localStore } from '../core/storage.ts';
import { say } from '../core/language.ts';
import { $, esc } from './dom.ts';

const store = localStore();
const initial = store.load();
/** S is the port. The rest is only for the screen and isn't saved. */
export const A = { S: initial.port ?? emptyPort(), sel: 's0', hours: ['', '', '', ''] };
export const startMessage = initial.message;

let render: () => void = () => {};
export function onChange(cb: () => void): void {
  render = cb;
  store.watch(() => { const g = store.load(); if (g.port) { A.S = g.port; previous = null; $('toast').hidden = true; render(); } });
}

let previous: Port | null = null, timer = 0;
export function msg(text: string, old: Port | null = null): void {
  clearTimeout(timer);
  previous = old;
  $('toast').innerHTML = `<span>${esc(text)}</span>${old ? `<button id="undo">${say('Undo', 'Terugdraaien')}</button>` : ''}`;
  $('toast').hidden = false;
  timer = window.setTimeout(() => { $('toast').hidden = true; previous = null; }, 7000);
}
function save(): void {
  try { store.save(A.S); } catch { msg(say('Saving failed. Save your data as a file.', 'Bewaren is niet gelukt. Sla je gegevens op als bestand.')); }
}
/** Changes the port, saves and redraws. With a message it can be undone. */
export function change(f: (h: Port) => void, message?: string): void {
  const old = copy(A.S);
  f(A.S);
  if (message) msg(message, old);
  else if (previous) { previous = null; $('toast').hidden = true; } // otherwise undo would erase this change too
  save();
  render();
}
export function undo(): void {
  $('toast').hidden = true;
  if (!previous) return;
  A.S = previous;
  previous = null;
  save();
  render();
}
