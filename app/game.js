"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CONTINENTS,
  ROUNDS,
  TINT,
  flagUrl,
  isCorrect,
  newRun,
  pointsFor,
} from "@/lib/game";
import WorldMap from "./world-map";

const BEST_KEY = "which-continent.best";

/** How long a correct verdict stays up before the next country slides in.
 *  A miss waits for a click, but not before PAUSE_PLAIN has passed. */
const PAUSE_PLAIN = 1150;
const PAUSE_TEACHING = 2600;

export default function Game() {
  const [run, setRun] = useState(null); // null until mounted: the draw is random
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [peak, setPeak] = useState(0);
  const [log, setLog] = useState([]);
  const [best, setBest] = useState(null);
  const [newBest, setNewBest] = useState(false);
  const [ready, setReady] = useState(false); // a miss accepts the click
  const [mapOn, setMapOn] = useState(false);
  const timer = useRef(null);

  const start = useCallback(() => {
    clearTimeout(timer.current);
    setRun(newRun());
    setRound(0);
    setPicked(null);
    setReady(false);
    setScore(0);
    setStreak(0);
    setPeak(0);
    setLog([]);
    setNewBest(false);
  }, []);

  // The first run is drawn after mount so the server and client agree on the
  // initial HTML.
  useEffect(() => {
    start();
    const stored = Number(window.localStorage.getItem(BEST_KEY));
    if (Number.isFinite(stored) && stored > 0) setBest(stored);
  }, [start]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const over = round >= ROUNDS;
  const country = !over && run ? run[round] : null;

  // Record a finished run's score once, when it ends.
  const banked = useRef(false);
  useEffect(() => {
    if (!over) {
      banked.current = false;
      return;
    }
    if (banked.current) return;
    banked.current = true;
    const prev = Number(window.localStorage.getItem(BEST_KEY)) || 0;
    if (score > prev) {
      window.localStorage.setItem(BEST_KEY, String(score));
      setBest(score);
      setNewBest(prev > 0);
    }
  }, [over, score]);

  const next = useCallback(() => {
    clearTimeout(timer.current);
    setPicked(null);
    setReady(false);
    setRound((r) => r + 1);
  }, []);

  const answer = useCallback(
    (guess) => {
      if (!country || picked) return;
      const right = isCorrect(country, guess);
      setPicked(guess);
      setReady(right); // a correct verdict can be skipped at once

      if (right) {
        setScore((s) => s + pointsFor(streak));
        setStreak((s) => {
          const n = s + 1;
          setPeak((p) => Math.max(p, n));
          return n;
        });
      } else {
        setStreak(0);
      }

      setLog((l) => [...l, { country, guess, right }]);
      timer.current = right
        ? setTimeout(next, country.note ? PAUSE_TEACHING : PAUSE_PLAIN)
        : setTimeout(() => setReady(true), PAUSE_PLAIN);
    },
    [country, next, picked, streak],
  );

  // 1-6 answer, Enter or Space moves on without waiting out the pause.
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (picked && ready && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        next();
        return;
      }
      const n = Number(e.key);
      if (n >= 1 && n <= CONTINENTS.length) answer(CONTINENTS[n - 1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [answer, next, picked, ready]);

  if (!run) return <div className="board" aria-busy="true" />;

  const right = picked ? isCorrect(country, picked) : null;

  return (
    <div className={`stage${mapOn ? " split" : ""}`}>
      {mapOn && <WorldMap country={country} reveal={Boolean(picked)} />}

      <div className="board">
        <header className="top">
          <div className="brand">
            Which Continent? <span>{over ? "done" : `${round + 1}/${ROUNDS}`}</span>
          </div>
          <div className="stats">
            <button
              className="map-toggle"
              onClick={() => setMapOn((v) => !v)}
              aria-pressed={mapOn}
            >
              Map
            </button>
            <div className="stat">
              <b>{score}</b>
              <small>score</small>
            </div>
            <div className={`stat${streak >= 3 ? " hot" : ""}`}>
              <b>{streak >= 3 ? `${streak}🔥` : streak}</b>
              <small>streak</small>
            </div>
          </div>
        </header>

        <div className="bar" aria-hidden="true">
          <div
            className="bar-hit"
            style={{
              width: `${(log.filter((e) => e.right).length / ROUNDS) * 100}%`,
            }}
          />
          <div
            className="bar-miss"
            style={{
              width: `${(log.filter((e) => !e.right).length / ROUNDS) * 100}%`,
            }}
          />
        </div>

        {over ? (
          <Summary
            score={score}
            log={log}
            peak={peak}
            best={best}
            newBest={newBest}
            onPlay={start}
          />
        ) : (
          <div
            className={`card${picked ? (right ? " good" : " bad") : ""}${
              picked && !right && ready ? " waiting" : ""
            }`}
            onClick={picked && !right && ready ? next : undefined}
          >
            <img
              key={country.code}
              className="flag"
              src={flagUrl(country.code)}
              alt=""
              width={108}
              height={72}
              onError={(e) => {
                e.currentTarget.style.visibility = "hidden";
              }}
            />
            <p className="kicker">Which continent?</p>
            <h1 className="country" key={country.code3}>
              {country.name}
            </h1>

            <div className="answers">
              {CONTINENTS.map((c, i) => (
                <button
                  key={c}
                  className={`answer ${answerState(c, country, picked)}`}
                  style={{ "--tint": TINT[c] }}
                  onClick={() => answer(c)}
                  disabled={Boolean(picked)}
                  aria-keyshortcuts={String(i + 1)}
                >
                  <span>{c}</span>
                </button>
              ))}
            </div>

            <div
              className={picked ? `verdict ${right ? "good" : "bad"}` : "hint"}
              aria-live="polite"
            >
              {picked ? (
                <>
                  <strong>
                    {right
                      ? `Correct · +${pointsFor(Math.max(streak - 1, 0))}`
                      : `${country.name} is in ${country.primary}`}
                  </strong>
                  {country.note && <p>{country.note}</p>}
                  {!right && ready && <p className="go">Click anywhere to continue</p>}
                </>
              ) : (
                <span>Click an answer, or press 1–6</span>
              )}
            </div>
          </div>
        )}

        <p className="foot">193 UN member states · data from mledoze/countries</p>
      </div>
    </div>
  );
}

function answerState(continent, country, picked) {
  if (!picked) return "";
  if (country.continents.includes(continent)) return "right";
  if (continent === picked) return "wrong";
  return "dim";
}

/** Thresholds are fractions of the run, so they hold for any run length. */
const GRADES = [
  [1, "Flawless. Go teach geography."],
  [0.9, "Cartographer energy."],
  [0.7, "Solid map sense."],
  [0.5, "Halfway round the world."],
  [0.3, "Some continents got away."],
  [0, "Everyone starts somewhere."],
];

function Summary({ score, log, peak, best, newBest, onPlay }) {
  const hits = log.filter((e) => e.right).length;
  const misses = log.filter((e) => !e.right);
  const grade = GRADES.find(([n]) => hits >= n * ROUNDS)[1];

  return (
    <div className="card final">
      <p className="kicker">Run complete</p>
      <div className="score">{score}</div>
      <p className="verdict-line">
        <b>
          {hits}/{ROUNDS}
        </b>{" "}
        correct · best streak <b>{peak}</b> · {grade}
      </p>
      {(newBest || best !== null) && (
        <div className="best">
          {newBest ? "★ New personal best" : `Personal best ${best}`}
        </div>
      )}

      {misses.length > 0 && (
        <>
          <p className="kicker">The ones that got away</p>
          <ul className="recap">
            {misses.map((e, i) => (
              <li key={i} className="missed">
                <span className="mark bad">✕</span>
                <span className="who">{e.country.name}</span>
                <span className="ans">
                  {e.guess} → <b>{e.country.primary}</b>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      <button className="play" onClick={onPlay} autoFocus>
        Play again
      </button>
    </div>
  );
}
