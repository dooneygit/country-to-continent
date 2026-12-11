/**
 * Builds data/countries.json : UN member states -> accepted continent answers.
 *
 * Source: mledoze/countries, the dataset REST Countries serves.
 * REST Countries v5 now requires an API key, so we read the upstream source
 * directly. Fields used (cca2, cca3, name.common, region, subregion,
 * unMember, independent) are the same ones REST Countries exposes.
 *
 * Usage:  node scripts/build-countries.mjs
 */
import { writeFileSync } from "node:fs";

const SOURCE =
  "https://raw.githubusercontent.com/mledoze/countries/master/countries.json";

// Seven-continent model. Antarctica has no countries, so it only ever appears
// as a decoy answer -- see CONTINENTS below.
const CONTINENTS = [
  "Africa",
  "Antarctica",
  "Asia",
  "Europe",
  "North America",
  "Oceania",
  "South America",
];

// mledoze uses the UN M49 "Americas" macroregion. Split it into the two
// continents via subregion.
const AMERICAS_SUBREGION_TO_CONTINENT = {
  "North America": "North America",
  "Central America": "North America",
  Caribbean: "North America",
  "South America": "South America",
};

const REGION_TO_CONTINENT = {
  Africa: "Africa",
  Asia: "Asia",
  Europe: "Europe",
  Oceania: "Oceania",
  Antarctic: "Antarctica",
};

/**
 * Hand-maintained transcontinental cases, keyed by ISO 3166-1 alpha-3.
 *
 *   primary     - the single conventional answer, used for display/stats
 *   also        - additional answers that are ALSO accepted as correct
 *   note        - shown after answering, so the player learns why
 *
 * Only geographic cases on contiguous landmasses are included. Countries that
 * are transcontinental solely because of distant overseas territories
 * (France, Spain, Netherlands, Denmark, Portugal, UK, US) are deliberately
 * left out: players reason about the metropole, and "Spain -> Africa" would
 * be a confusing thing to reward. Flip INCLUDE_OVERSEAS below to change that.
 */
const TRANSCONTINENTAL = {
  RUS: { primary: "Europe", also: ["Asia"], note: "The Ural Mountains divide Russia; about 77% of its land is in Asia, but about 75% of its people live in the European part." },
  TUR: { primary: "Asia", also: ["Europe"], note: "Anatolia is in Asia; East Thrace, including part of Istanbul, is in Europe." },
  KAZ: { primary: "Asia", also: ["Europe"], note: "The land west of the Ural River is usually counted as Europe." },
  AZE: { primary: "Asia", also: ["Europe"], note: "Straddles the Caucasus watershed, the usual Europe/Asia boundary here." },
  GEO: { primary: "Asia", also: ["Europe"], note: "Straddles the Caucasus watershed; politically it is treated as European." },
  ARM: { primary: "Asia", also: ["Europe"], note: "Geographically south of the Caucasus, so Asia, but it sits in European political and sporting bodies." },
  CYP: { primary: "Asia", also: ["Europe"], note: "Geographically in Western Asia, politically European and an EU member." },
  EGY: { primary: "Africa", also: ["Asia"], note: "The Sinai Peninsula, east of the Suez Canal, is in Asia." },
  IDN: { primary: "Asia", also: ["Oceania"], note: "Western New Guinea and the Maluku Islands sit on the Australian plate, in Oceania." },
  TLS: { primary: "Asia", also: ["Oceania"], note: "Classed with Southeast Asia by the UN, but often grouped with Oceania." },
  PAN: { primary: "North America", also: ["South America"], note: "Where the two Americas meet is a matter of convention: the Darien Gap puts Panama wholly in North America, the Panama Canal splits it." },
  TTO: { primary: "North America", also: ["South America"], note: "Grouped with the Caribbean, but it sits on the South American continental shelf, 11 km off Venezuela." },
};

// Overseas-territory-driven cases, off by default. See the note above.
const INCLUDE_OVERSEAS = false;
const OVERSEAS = {
  ESP: { primary: "Europe", also: ["Africa"], note: "Ceuta, Melilla and the Canary Islands are in Africa." },
  FRA: { primary: "Europe", also: ["South America", "North America", "Africa", "Oceania"], note: "French Guiana, Guadeloupe, Martinique, Mayotte, Reunion and French Polynesia are integral parts of France." },
  NLD: { primary: "Europe", also: ["North America"], note: "Bonaire, Sint Eustatius and Saba are part of the Netherlands proper." },
  PRT: { primary: "Europe", also: ["Africa"], note: "Madeira lies off the coast of Africa." },
  DNK: { primary: "Europe", also: ["North America"], note: "Greenland is part of the Kingdom of Denmark." },
  USA: { primary: "North America", also: ["Oceania"], note: "Hawaii and several Pacific territories are in Oceania." },
};

/**
 * Corrections to the upstream data.
 * mledoze/countries marks Vatican City as unMember: true. The Holy See is a
 * permanent OBSERVER at the UN, not a member state. Without this the count
 * comes out at 194 instead of 193.
 */
const DATA_CORRECTIONS = {
  VAT: { unMember: false },
};

/**
 * Sovereign states that are not UN members, off by default. Enable if you want
 * them in the question pool; Vatican City and Palestine are fair questions,
 * Kosovo and Taiwan are contested and may annoy some players.
 */
const INCLUDE_NON_UN_STATES = false;
const NON_UN_STATES = ["VAT", "PSE", "TWN", "XKX"];

function baseContinent(c) {
  if (c.region === "Americas") {
    const hit = AMERICAS_SUBREGION_TO_CONTINENT[c.subregion];
    if (!hit) throw new Error(`Unmapped Americas subregion for ${c.cca3}: ${c.subregion}`);
    return hit;
  }
  const hit = REGION_TO_CONTINENT[c.region];
  if (!hit) throw new Error(`Unmapped region for ${c.cca3}: ${c.region}`);
  return hit;
}

const res = await fetch(SOURCE);
if (!res.ok) throw new Error(`${SOURCE} -> HTTP ${res.status}`);
const raw = await res.json();

const overrides = { ...TRANSCONTINENTAL, ...(INCLUDE_OVERSEAS ? OVERSEAS : {}) };
const seenOverrides = new Set();

const countries = raw
  .map((c) => ({ ...c, ...(DATA_CORRECTIONS[c.cca3] ?? {}) }))
  // UN member states only: drops the ~57 dependencies and territories
  // (Greenland, Puerto Rico, Reunion, Antarctica, ...).
  .filter(
    (c) =>
      (c.unMember === true && c.independent === true) ||
      (INCLUDE_NON_UN_STATES && NON_UN_STATES.includes(c.cca3)),
  )
  .map((c) => {
    const derived = baseContinent(c);
    const o = overrides[c.cca3];
    if (o) {
      seenOverrides.add(c.cca3);
      if (o.primary !== derived && !o.also.includes(derived)) {
        throw new Error(`${c.cca3}: override drops derived continent ${derived}`);
      }
    }
    const continents = o ? [o.primary, ...o.also] : [derived];
    return {
      name: c.name.common,
      code: c.cca2,
      code3: c.cca3,
      continents, // every accepted answer; continents[0] is the conventional one
      primary: continents[0],
      ...(o ? { transcontinental: true, note: o.note } : {}),
    };
  })
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

for (const code of Object.keys(overrides)) {
  if (!seenOverrides.has(code)) throw new Error(`Override ${code} matched no country in the pool`);
}
if (!INCLUDE_NON_UN_STATES && countries.length !== 193) {
  throw new Error(`Expected 193 UN member states, got ${countries.length}`);
}
for (const c of countries) {
  for (const k of c.continents) {
    if (!CONTINENTS.includes(k)) throw new Error(`${c.code3}: bad continent ${k}`);
  }
  if (new Set(c.continents).size !== c.continents.length) {
    throw new Error(`${c.code3}: duplicate continents`);
  }
}

writeFileSync(
  "data/countries.json",
  JSON.stringify(
    {
      source: SOURCE,
      generatedAt: new Date().toISOString().slice(0, 10),
      continents: CONTINENTS,
      note: "A guess is correct if it appears in a country's continents array. continents[0] is the conventional answer.",
      countries,
    },
    null,
    2,
  ) + "\n",
);

const byContinent = {};
for (const c of countries) byContinent[c.primary] = (byContinent[c.primary] ?? 0) + 1;
console.log(`data/countries.json: ${countries.length} UN member states`);
console.log(`transcontinental: ${countries.filter((c) => c.transcontinental).length}`);
console.table(byContinent);
