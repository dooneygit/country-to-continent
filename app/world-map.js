"use client";

import { useEffect, useRef, useState } from "react";
import { geoArea, geoNaturalEarth1, geoPath } from "d3-geo";
import { select } from "d3-selection";
import { zoom as d3Zoom, zoomIdentity } from "d3-zoom";
import "d3-transition"; // teaches selections .transition(), used for the focus move
import { feature } from "topojson-client";
import topo from "@/data/world-map.json";
import { COUNTRIES, TINT } from "@/lib/game";

/** The drawing surface, in user units. The SVG scales to its container. */
const W = 860;
const H = 450;
const MIN_K = 1;
const MAX_K = 24;
/** A country is labelled once it is at least this wide on screen. */
const LABEL_PX = 42;
/** Share of the frame the focused country fills, leaving its neighbours in view. */
const FOCUS_FILL = 0.55;
const FOCUS_MS = 850;

const CONTINENT_OF = new Map(COUNTRIES.map((c) => [c.code3, c.primary]));

const projection = geoNaturalEarth1().fitSize([W, H], { type: "Sphere" });
const path = geoPath(projection);
const SEA = path({ type: "Sphere" });

/**
 * Labels and zoom targets follow a country's largest landmass, not the whole
 * feature. Otherwise Alaska drags the United States' box across the Pacific
 * and French Guiana pulls France's label into the Atlantic.
 */
function mainland(f) {
  if (f.geometry.type !== "MultiPolygon") return f;
  const biggest = f.geometry.coordinates
    .map((coordinates) => ({ type: "Polygon", coordinates }))
    .reduce((a, b) => (geoArea(b) > geoArea(a) ? b : a));
  return { ...f, geometry: biggest };
}

/** Shape, label anchor and zoom box per outline: all fixed, so computed once. */
const SHAPES = feature(topo, topo.objects.countries).features.map((f) => {
  const core = mainland(f);
  const [[x0, y0], [x1, y1]] = path.bounds(core);
  return {
    code3: f.properties.code3 ?? null,
    name: f.properties.name,
    d: path(f),
    at: path.centroid(core),
    width: x1 - x0,
    box: [x0, y0, x1, y1],
  };
});

/**
 * Zoom targets, one per country: the widest outline wins, so Australia frames
 * the continent and not Ashmore and Cartier Islands, which Natural Earth files
 * under the same ISO code.
 */
const BY_CODE = new Map();
for (const s of SHAPES) {
  if (!s.code3) continue;
  const held = BY_CODE.get(s.code3);
  if (!held || s.width > held.width) BY_CODE.set(s.code3, s);
}

/**
 * The transform that frames a box in the middle of the surface, nudged back
 * inside the edges: d3-zoom applies translateExtent to gestures, not to a
 * transform handed to it, so a country near the rim is clamped here.
 */
function frame([x0, y0, x1, y1]) {
  const dx = Math.max(x1 - x0, 1);
  const dy = Math.max(y1 - y0, 1);
  const k = Math.min(MAX_K, Math.max(MIN_K, FOCUS_FILL / Math.max(dx / W, dy / H)));
  const clamp = (v, span) => Math.max(span - k * span, Math.min(0, v));
  return zoomIdentity
    .translate(
      clamp(W / 2 - (k * (x0 + x1)) / 2, W),
      clamp(H / 2 - (k * (y0 + y1)) / 2, H),
    )
    .scale(k);
}

/**
 * The world, pannable and zoomable. When `reveal` is set the map flies to
 * `country` and holds there: the answer is already on screen by then, and the
 * point is to show where the country sits among its neighbours.
 */
export default function WorldMap({ country, reveal }) {
  const svg = useRef(null);
  const behaviour = useRef(null);
  const [t, setT] = useState(zoomIdentity);

  useEffect(() => {
    const z = d3Zoom()
      .scaleExtent([MIN_K, MAX_K])
      .translateExtent([
        [0, 0],
        [W, H],
      ])
      .on("zoom", (e) => setT(e.transform));
    behaviour.current = z;
    const sel = select(svg.current);
    sel.call(z);
    return () => sel.on(".zoom", null);
  }, []);

  const focus = reveal && country ? (BY_CODE.get(country.code3) ?? null) : null;

  useEffect(() => {
    if (!focus) return;
    select(svg.current)
      .transition()
      .duration(FOCUS_MS)
      .call(behaviour.current.transform, frame(focus.box));
  }, [focus]);

  const home = () =>
    select(svg.current)
      .transition()
      .duration(FOCUS_MS)
      .call(behaviour.current.transform, zoomIdentity);

  const continent = focus ? CONTINENT_OF.get(focus.code3) : null;

  return (
    <div className="map">
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={
          focus
            ? `World map, centred on ${focus.name}`
            : "World map, drag to pan and scroll to zoom"
        }
      >
        <g transform={t.toString()}>
          <path className="map-sea" d={SEA} />
          {SHAPES.map((s, i) => {
            const mine = focus && s.code3 === focus.code3;
            const sibling = continent && !mine && CONTINENT_OF.get(s.code3) === continent;
            return (
              <path
                key={i}
                className={`map-land${mine ? " is-focus" : sibling ? " is-sibling" : ""}`}
                style={sibling || mine ? { "--tint": TINT[continent] } : undefined}
                strokeWidth={0.55 / t.k}
                d={s.d}
              />
            );
          })}
          {SHAPES.filter(
            (s) => s.width * t.k > LABEL_PX || (focus && s.code3 === focus.code3),
          ).map((s, i) => (
            <text
              key={i}
              className={`map-name${focus && s.code3 === focus.code3 ? " is-focus" : ""}`}
              x={s.at[0]}
              y={s.at[1]}
              fontSize={11 / t.k}
              strokeWidth={2.6 / t.k}
            >
              {s.name}
            </text>
          ))}
        </g>
      </svg>
      <button className="map-home" onClick={home} disabled={t.k === 1}>
        Whole world
      </button>
    </div>
  );
}
