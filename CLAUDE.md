# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

PoP Manager is an [Alt1 Toolkit](https://runeapps.org/alt1) app for the Player-Owned Port in RuneScape 3. It also runs in a normal browser and on a phone. The interface is in English and simple Dutch, names from the game stay English in both.

## Rules

- The app only looks. Never click, type or send input to the game, and don't read its memory or network traffic.
- No data or screenshots go to the internet.
- Reading happens after a click, or at most once per second when the user turns on automatic reading. When in doubt the app asks first, it never guesses.
- `private/`, `samples/` and `legacy/` hold personal data and screenshots. They are in `.gitignore`, never commit them.

## Commands

- `npm test`: all tests. Those of the reader use `samples/` and are skipped without that folder, so CI doesn't run them. Run them locally after a change in `src/reader/`.
- One file: `node --test tests/calc.test.ts`. One test: put `--test-name-pattern="Roster"` before the file.
- `npm run build`: checks the types and makes `dist/`. Don't edit `dist/` by hand.
- `npm start`: serves `dist/` on `http://localhost:8377/`. Keep this port, Alt1 and the saved data belong to it. `PORT` sets another one.
- `node scripts/make-templates.ts`: makes `src/data/templates.ts` again from `samples/`. Only needed when the game starts to look different.

Node (22.18 or later) runs the tests and scripts straight from TypeScript, without a build. So use `.ts` in imports, `import type` for types, and no `enum`, `namespace` or parameter properties.

Pushing to `main` runs `.github/workflows/pages.yml`, which tests, builds and puts the app live for all users.

## Architecture

- `src/data/`: tables. `kags.ts` comes from Kags' guide on the wiki, `templates.ts` is generated.
- `src/core/`: calculation and rules, without screen code and with tests.
- `src/reader/`: reads the game windows from an image. `src/ui/`: the screen.
- `ui/render.ts` reads the port, only `change()` in `ui/state.ts` changes it. That also saves, redraws and makes undo possible.

### Reading the screen

`grabPicture()` or `openImage()` in `environment.ts`, then `readPicture()` in `reader/read.ts`, then comparing in `core/compare.ts`, then showing and applying in `ui/reading.ts`. What isn't certain becomes `null`, `uncertain` or `doubt`, and never enters the port silently. Only one interface scale is known, that of the samples.

### Drawing

`render.ts` makes the HTML again on every change, so don't attach a listener to a drawn element. `src/index.ts` listens on the whole page and recognises fields and buttons by their id (`s-chimes`) or `data-` attribute. `reading.ts`, `data.ts` and `notifications.ts` in `src/ui/` do the same for their own buttons. Text of the user goes through `esc()`.

### Data

- A new field in `Port` also belongs in `emptyPort()` and in `check()` in `core/file.ts`. Old files without the field have to keep loading.
- Only raise `FILE_VERSION` when old files no longer fit, and convert them in `parseFile()`.
- Version 1 is from Havenboek, the first version of this app, with Dutch field names. `fromHavenboek()` converts such files and `takeOver()` in `core/storage.ts` copies what it saved on the device. Existing users depend on both.
- `crew` in a log entry holds slots in `roster.s`, not crew members. When the crew moves, let the ships at sea move along, as `applyRoster()` does.
- The name of a voyage is also its key in the data, so changing one needs a conversion.

## Language

- Code and comments are in English.
- Every text on the screen is written in both languages: `say('English', 'Nederlands')` in the code, `data-nl` and `data-nl-label` in `index.html`. `tests/language.test.ts` checks this.
- `src/ui/language.ts` loads first. Use `locale()` for numbers, dates and times.

## Look

Same as Construction Contracts and SusAlert: dark blue with gold, one narrow column, a status line with buttons. The colours are at the top of `src/style.css`. Avoid recent CSS and JavaScript, as the browser in Alt1 can be older.
