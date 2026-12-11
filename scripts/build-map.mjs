/**
 * Builds data/world-map.json : the world's country outlines, tagged with the
 * ISO alpha-3 codes data/countries.json uses, so the map can be driven by the
 * game's own country objects.
 *
 * Sources
 *   topojson/world-atlas  - Natural Earth 1:50m land, already quantised and
 *                           topology-encoded, which is why it stays small.
 *   mledoze/countries     - the ccn3 -> cca3 lookup. world-atlas keys its
 *                           geometries by numeric ISO 3166-1, the game by
 *                           alpha-3.
 *
 * Output is TopoJSON, decoded in the browser by topojson-client. Every outline
 * is kept, including non-member territories, so the map still looks like a
 * map; only the ones the game asks about carry a code3.
 *
 * Usage:  node scripts/build-map.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";

const ATLAS = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json";
const CODES =
  "https://raw.githubusercontent.com/mledoze/countries/master/countries.json";

async function json(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
}

const [atlas, codes] = await Promise.all([json(ATLAS), json(CODES)]);
const game = JSON.parse(readFileSync("data/countries.json", "utf8"));

const wanted = new Set(game.countries.map((c) => c.code3));
const byNumeric = new Map(codes.filter((c) => c.ccn3).map((c) => [String(Number(c.ccn3)), c.cca3]));

const countries = atlas.objects.countries;
if (!countries) throw new Error("world-atlas: no countries object");

const tagged = new Set();
countries.geometries = countries.geometries.map((g) => {
  const code3 = byNumeric.get(String(Number(g.id)));
  const keep = code3 && wanted.has(code3);
  if (keep) tagged.add(code3);
  return {
    ...g,
    id: undefined,
    properties: {
      name: g.properties?.name ?? "",
      ...(keep ? { code3 } : {}),
    },
  };
});

writeFileSync(
  "data/world-map.json",
  JSON.stringify({
    source: ATLAS,
    generatedAt: new Date().toISOString().slice(0, 10),
    type: atlas.type,
    bbox: atlas.bbox,
    transform: atlas.transform,
    arcs: atlas.arcs,
    objects: { countries },
  }) + "\n",
);

const missing = game.countries.filter((c) => !tagged.has(c.code3));
console.log(`data/world-map.json: ${countries.geometries.length} outlines, ${tagged.size} tagged`);
if (missing.length) {
  console.log(`no outline at 1:50m (${missing.length}): ${missing.map((c) => c.code3).join(", ")}`);
}
