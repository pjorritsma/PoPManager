// Saving on this device. The app only uses `Store`, so synchronisation can be added later.
import { parseFile, serialize } from './file.ts';
import type { Port } from './port.ts';
import { say } from './language.ts';

export type Loaded = { port: Port | null; message?: string };
export interface Store {
  load(): Loaded;
  /** Throws an Error if saving fails. */
  save(h: Port): void;
  /** Calls cb when another tab or window has saved something. */
  watch(cb: () => void): void;
}

const KEY = 'popmanager', BROKEN = 'popmanager-broken';
type KeyValue = Pick<Storage, 'getItem' | 'setItem'>;

/** What Havenboek, the first version of this app, saved: [old key, new key, change to the text]. */
const OLD_KEYS: [old: string, now: string, f?: (t: string) => string][] = [
  ['havenboek', KEY], ['havenboek-taal', 'popmanager-language'], ['havenboek-auto-lezen', 'popmanager-auto-read'], ['havenboek-geen-meldingen', 'popmanager-no-notifications'],
  ['havenboek-gemeld', 'popmanager-notified', (t) => t.replace(/"schip:/g, '"ship:')], ['havenboek-open', 'popmanager-open', (t) => t.replace('"vandaag"', '"today"').replace('"schip"', '"ship"')],
];
/** Copies the data of Havenboek once. The old data stays as a backup. */
export function takeOver(storage: KeyValue): void {
  for (const [old, now, f] of OLD_KEYS) {
    const t = storage.getItem(old);
    if (t !== null && storage.getItem(now) === null) storage.setItem(now, f ? f(t) : t);
  }
}

export function localStore(storage: () => KeyValue = () => localStorage): Store {
  return {
    load() {
      let text: string | null;
      try { text = storage().getItem(KEY); } catch { return { port: null, message: say('Saving is not possible here. What you enter is lost when you close the app.', 'Bewaren kan hier niet. Wat je invult, verdwijnt als je de app sluit.') }; }
      if (text === null) return { port: null };
      const reserve = () => { try { storage().setItem(BROKEN, text); } catch { /* then only the message */ } };
      try {
        const g = parseFile(text);
        if (!g.problems.length) return { port: g.port };
        reserve();
        return { port: g.port, message: say(`Part of your data was wrong and has been skipped: ${g.problems.slice(0, 3).join(', ')}.`, `Een deel van je gegevens klopte niet en is overgeslagen: ${g.problems.slice(0, 3).join(', ')}.`) };
      } catch (e) {
        reserve();
        return { port: null, message: say(`Your data could not be read. ${(e as Error).message}`, `Je gegevens konden niet worden gelezen. ${(e as Error).message}`) };
      }
    },
    save(h) { storage().setItem(KEY, serialize(h)); },
    watch(cb) { addEventListener('storage', (e) => { if (e.key === KEY && e.newValue !== null) cb(); }); },
  };
}
