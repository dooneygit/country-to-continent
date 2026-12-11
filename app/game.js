"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CONTINENTS,
  ROUNDS,
  flagUrl,
  isCorrect,
  newRun,
  pointsFor,
} from "@/lib/game";

/** Per-continent accent, used for hover tint and nothing else. */
const TINT = {
  Africa: "#f2a65a",
  Asia: "#ef6f8c",
  Europe: "#6d8bff",
  "North America": "#4ec9b0",
  Oceania: "#58b6f0",
  "South America": "#b07cf0",
};

const BEST_KEY = "which-continent.best";

/** How long the verdict stays up before the next country slides in. */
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
  const timer = useRef(null);

  const start = useCallback(() => {
    clearTimeout(timer.current);
    setRun(newRun());
    setRound(0);
    setPicked(null);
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
    setRound((r) => r + 1);
  }, []);

  const answer = useCallback(
    (guess) => {
      if (!country || picked) return;
      const right = isCorrect(country, guess);
      setPicked(guess);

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
      const teaching = !right || Boolean(country.note);
      timer.current = setTimeout(next, teaching ? PAUSE_TEACHING : PAUSE_PLAIN);
    },
    [country, next, picked, streak],
  );

  // 1-6 answer, Enter or Space moves on without waiting out the pause.
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (picked && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        next();
        return;
      }
      const n = Number(e.key);
      if (n >= 1 && n <= CONTINENTS.length) answer(CONTINENTS[n - 1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [answer, next, picked]);

  if (!run) return <div className="board" aria-busy="true" />;

  const right = picked ? isCorrect(country, picked) : null;

  return (
    <div className="board">
      <header className="top">
        <div className="brand">
          Which Continent? <span>{over ? "done" : `${round + 1}/${ROUNDS}`}</span>
        </div>
        <div className="stats">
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

      <div className="pips" aria-hidden="true">
        {Array.from({ length: ROUNDS }, (_, i) => {
          const done = log[i];
          const state = done ? (done.right ? "hit" : "miss") : i === round ? "now" : "";
          return <div key={i} className={`pip ${state}`} />;
        })}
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
        <div className={`card${picked ? (right ? " good" : " bad") : ""}`}>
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
              </>
            ) : (
              <span>Click an answer, or press 1–6</span>
            )}
          </div>
        </div>
      )}

      <p className="foot">193 UN member states · data from mledoze/countries</p>
    </div>
  );
}

function answerState(continent, country, picked) {
  if (!picked) return "";
  if (country.continents.includes(continent)) return "right";
  if (continent === picked) return "wrong";
  return "dim";
}

const GRADES = [
  [10, "Flawless. Go teach geography."],
  [9, "Cartographer energy."],
  [7, "Solid map sense."],
  [5, "Halfway round the world."],
  [3, "Some continents got away."],
  [0, "Everyone starts somewhere."],
];

function Summary({ score, log, peak, best, newBest, onPlay }) {
  const hits = log.filter((e) => e.right).length;
  const grade = GRADES.find(([n]) => hits >= n)[1];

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

      <ul className="recap">
        {log.map((e, i) => (
          <li key={i} className={e.right ? "" : "missed"}>
            <span className={`mark ${e.right ? "good" : "bad"}`}>
              {e.right ? "✓" : "✕"}
            </span>
            <span className="who">{e.country.name}</span>
            <span className="ans">
              {e.right ? (
                e.guess
              ) : (
                <>
                  {e.guess} → <b>{e.country.primary}</b>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>

      <button className="play" onClick={onPlay} autoFocus>
        Play again
      </button>
    </div>
  );
}
