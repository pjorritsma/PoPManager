// The language of the app. Every text is written in both languages where it is used: say('English', 'Nederlands').
export type Language = 'en' | 'nl';
let current: Language = 'en';
export const language = (): Language => current;
export const setLanguage = (t: Language): void => { current = t; };
export const say = (en: string, nl: string): string => (current === 'nl' ? nl : en);
/** For numbers, dates and times. */
export const locale = (): string => (current === 'nl' ? 'nl-NL' : 'en-GB');
