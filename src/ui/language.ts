// Chooses the language and translates the fixed page. Has to load first, so every other module sees the right language.
import { setLanguage, type Language } from '../core/language.ts';
import { takeOver } from '../core/storage.ts';

const KEY = 'popmanager-language';
const isLanguage = (x: unknown): x is Language => x === 'nl' || x === 'en';
const save = (t: Language) => { try { localStorage.setItem(KEY, t); } catch { /* then only until the app closes */ } };

function choose(): Language {
  try {
    takeOver(localStorage);
    const t = localStorage.getItem(KEY);
    if (isLanguage(t)) return t;
    // Havenboek, the first version of this app, started out in Dutch only.
    if (localStorage.getItem('havenboek') !== null) return 'nl';
  } catch { /* then the language of the browser */ }
  return /^nl\b/i.test(navigator.language) ? 'nl' : 'en';
}

const t = choose();
save(t);
setLanguage(t);
document.documentElement.lang = t;
if (t === 'nl') {
  for (const e of document.querySelectorAll<HTMLElement>('[data-nl]')) {
    // A label keeps its input. Only the text before it changes.
    if (e.querySelector('input,select')) e.firstChild!.nodeValue = e.dataset.nl!; else e.innerHTML = e.dataset.nl!;
  }
  for (const e of document.querySelectorAll<HTMLElement>('[data-nl-label]')) {
    for (const a of ['title', 'aria-label', 'placeholder']) if (e.hasAttribute(a)) e.setAttribute(a, e.dataset.nlLabel!);
  }
}

const choice = document.getElementById('language') as HTMLSelectElement;
choice.value = t;
// Reloading is enough: everything you fill in is already saved.
choice.addEventListener('change', () => { if (isLanguage(choice.value)) { save(choice.value); location.reload(); } });
