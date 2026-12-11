import data from "@/data/countries.json";

/** The six continents that actually have countries. Antarctica never appears. */
export const CONTINENTS = data.continents.filter((c) => c !== "Antarctica");

export const COUNTRIES = data.countries;

export const ROUNDS = 10;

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

/**
 * A run is a fixed set of distinct countries, so nothing repeats in one game.
 * Weighted a little towards well-known countries would be nicer, but the flat
 * draw keeps every state in play -- which is the point of the quiz.
 */
export function newRun() {
  return shuffle(COUNTRIES).slice(0, ROUNDS);
}

export function isCorrect(country, guess) {
  return country.continents.includes(guess);
}

export const flagUrl = (code) => `https://flagcdn.com/w320/${code.toLowerCase()}.png`;
