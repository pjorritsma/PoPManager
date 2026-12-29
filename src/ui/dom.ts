import { IC } from '../data/icons.ts';
import { locale, say } from '../core/language.ts';
import { NM, type Amounts } from '../data/tables.ts';

export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
export const inp = (id: string): HTMLInputElement => $<HTMLInputElement>(id);
export const nf = (n: number): string => Math.round(n).toLocaleString(locale());
export const mln = (n: number): string => (n >= 1e6 ? (n / 1e6).toLocaleString(locale(), { maximumFractionDigits: 2 }) + say('m gp', ' mln gp') : nf(n) + ' gp');
export const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const known = (k: string) => Object.prototype.hasOwnProperty.call(IC, k);
export const image = (k: string): string | undefined => (known(k) ? IC[k] : undefined);
export const ico = (k: string): string => (image(k) ? `<img class="ic" src="${IC[k]}" alt="">` : '');
export const rtxt = (r: Amounts): string => Object.entries(r).map(([k, n]) => `${nf(n)} ${NM[k].toLowerCase()}`).join(say(' and ', ' en ')) || say('Special', 'Speciaal');

const previous = new WeakMap<HTMLElement, string>();
/** Only draws when something changed, and keeps the cursor and half typed text. */
export function put(el: HTMLElement, h: string): void {
  if (previous.get(el) === h) return;
  previous.set(el, h);
  const a = document.activeElement as HTMLInputElement | null, id = a && el.contains(a) ? a.id : '';
  const half = id && a!.tagName === 'INPUT' && a!.type !== 'checkbox' && a!.value !== a!.defaultValue ? a!.value : null;
  el.innerHTML = h;
  if (id && $(id)) {
    $(id).focus({ preventScroll: true });
    if (half !== null) inp(id).value = half;
  }
}
/** Sets a value in a fixed field, unless the user is typing in it. */
export function setField(id: string, v: string | number): void {
  const e = inp(id);
  if (e !== document.activeElement) e.value = String(v);
}
