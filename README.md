# Which Continent?

A country appears. You pick its continent. Ten rounds, one streak.

Built with **Next.js 16.5.1** (App Router, Turbopack) and React 19. No UI
libraries, no state libraries — one client component and a stylesheet.

```bash
npm install
npm run dev      # http://localhost:3000
```

## How it plays

- 10 distinct countries per run, drawn from the **193 UN member states**.
- Six answers: Africa, Asia, Europe, North America, Oceania, South America.
  Antarctica has no countries, so it never appears.
- 100 points a correct answer, plus 25 for each answer in the current streak,
  capped at +150. Score and streak are in the header; the pips show the run.
- Keyboard: `1`–`6` to answer, `Enter` or `Space` to skip the pause.
- Personal best is kept in `localStorage`.

### Transcontinental countries

Twelve countries straddle a boundary, and **either answer is accepted**: Russia,
Türkiye, Kazakhstan, Azerbaijan, Georgia, Armenia, Cyprus, Egypt, Indonesia,
Timor-Leste, Panama and Trinidad and Tobago. Answering one shows a short note
explaining why. Countries that are transcontinental only through distant
overseas territories (France, Spain, the US...) are not treated that way —
see the flags in `scripts/build-countries.mjs` to change that.

## Data

`data/countries.json` is generated from
[mledoze/countries](https://github.com/mledoze/countries), the dataset REST
Countries serves. Regenerate it with:

```bash
npm run data
```

The script asserts the result is exactly 193 states and that every continent
is valid, so it fails loudly rather than shipping bad questions. Flags are
served as images from [flagcdn.com](https://flagcdn.com) and simply hide
themselves if unreachable.

## Layout

```
app/
  game.js       the whole game: state, keyboard, rounds, summary
  page.js       server component, renders <Game/>
  layout.js     font + metadata
  globals.css   all styling
lib/game.js     round drawing, scoring, answer checking
data/           generated country -> continent data
scripts/        the generator
```
