import data from "@/data/countries.json";

/** The six continents that actually have countries. Antarctica never appears. */
export const CONTINENTS = data.continents.filter((c) => c !== "Antarctica");

export const COUNTRIES = data.countries;

/** A full run covers every country in the dataset. */
export const ROUNDS = COUNTRIES.length;

/** Points for a correct answer, before the streak bonus. */
const BASE_POINTS = 100;
/** Each consecutive correct answer adds this much, capped at MAX_STREAK_BONUS. */
const STREAK_STEP = 25;
const MAX_STREAK_BONUS = 150;

export function pointsFor(streakBeforeAnswer) {
  return BASE_POINTS + Math.min(streakBeforeAnswer * STREAK_STEP, MAX_STREAK_BONUS);
}

/** Fisher-Yates, on a copy. */
function shuffle(items) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Every country, in a random order, so nothing repeats in one game. */
export function newRun() {
  return shuffle(COUNTRIES);
}

export function isCorrect(country, guess) {
  return country.continents.includes(guess);
}

export const flagUrl = (code) => `https://flagcdn.com/w320/${code.toLowerCase()}.png`;

/** Per-continent accent, shared by the answer buttons and the map. */
export const TINT = {
  Africa: "#ffb570",
  Asia: "#ff8fa8",
  Europe: "#8fa3ff",
  "North America": "#6fd9c2",
  Oceania: "#76c8f5",
  "South America": "#c396f5",
};
