// Study 1: the guessing game (Zhiwei's Dec 2, 2026 design), one participant against a
// programmed player, as a static page for Qualtrics. Rules: shared/guess.js. Screens:
// ./guess.jsx.
//
// Session: instructions (2 pages) → 4 practice rounds (A-Early, Small announced; reporter
// twice, then guesser twice) → 3-question check (two tries) → 3 parts, one per parameter
// block (A, B, C) in random order, 8 rounds each: 4 in one role, then 4 in the other.
// Each part keeps one configuration of its block, drawn with the spec's allocation. Pay:
// $6 plus one reporter round and one guesser round per part, picked at random.
//
// URL parameters:
//   configs     comma-separated configuration ids in play order, one per block, e.g.
//               A_Delayed_R1,C_Selective_R0,B_Basic_R0 (a single id previews one part).
//               Missing or invalid: random block order and weighted configurations.
//   roles       first role of each part, R or G per part, e.g. RGR. Missing or invalid: random.
//   pid         participant id (Qualtrics ResponseID), echoed back in the data
//   return      URL to send the participant to when done, with results appended
//   skip        intro = preview only: skip instructions, practice and the check
//   fresh       1 = forget saved progress for this pid and start over (testing)
//   researcher  1 = a page of preview links
//
// Progress is saved in the browser after every step (./progress.js), keyed by pid, so a
// refresh resumes in the same place with the same draws. Without a pid nothing is saved.
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "@unocss/reset/tailwind-compat.css";
import "virtual:uno.css";
import "../src/index.css";
import {
  BLOCK_IDS, CONFIGS, CONFIG_IDS, PAY, PRACTICE, configById, makePart, pickConfig, pickPaid, qualtricsFields, roundRecord,
} from "../../shared/guess.js";
import { saveCompletedGame } from "../src/firebase";
import { clearProgress, loadProgress, saveProgress } from "./progress";
import { Attention, Instructions, PartIntro, PracticeIntro, Quiz, ROLE, RoleSwitch, Round, Shell, money } from "./guess";

const VERSION = 6; // data format; 5 was the shipping game
const params = new URLSearchParams(window.location.search);
const shuffle = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

function chooseConfigs() {
  const asked = (params.get("configs") || "").split(",").map((x) => x.trim()).filter(Boolean);
  const blocks = asked.map((id) => configById(id)?.block);
  if (asked.length && asked.every((id) => CONFIG_IDS.includes(id)) && new Set(blocks).size === asked.length) return { configs: asked, random: false };
  return { configs: shuffle(BLOCK_IDS).map((b) => pickConfig(b)), random: true };
}
function chooseRoles(n) {
  const asked = (params.get("roles") || "").toUpperCase();
  if (asked.length === n && /^[RG]+$/.test(asked)) return { roles: [...asked].map((c) => (c === "R" ? "reporter" : "guesser")), random: false };
  return { roles: Array.from({ length: n }, () => (Math.random() < 0.5 ? "reporter" : "guesser")), random: true };
}

const pid = params.get("pid") || "";
if (params.get("fresh") === "1") clearProgress(pid);
const saved = loadProgress(pid);
const resumed = saved && saved.version === VERSION && saved.configs?.every((id) => CONFIG_IDS.includes(id)) ? saved : null;
const chosen = resumed ? { configs: resumed.configs, random: resumed.configsRandom } : chooseConfigs();
const roleChoice = resumed ? { roles: resumed.firstRoles, random: resumed.rolesRandom } : chooseRoles(chosen.configs.length);
const configs = chosen.configs.map(configById);
const PARTS = configs.length;
// Attention check after round 4 of the middle part.
const ATTENTION = { part: PARTS >= 2 ? 2 : 1, n: 4 };
const returnUrl = params.get("return");

function App() {
  const [phase, setPhase] = useState(resumed?.phase ?? (params.get("skip") === "intro" ? "partIntro" : "intro"));
  const [part, setPart] = useState(resumed?.part ?? 0); // index into configs
  const [i, setI] = useState(resumed?.i ?? 0); // round index within the part (or practice)
  const [plan] = useState(() => resumed?.plan ?? configs.map((c, k) => makePart(k + 1, c.id, roleChoice.roles[k])));
  const [current, setCurrent] = useState(resumed?.current ?? null); // a round in progress, once played
  const [result, setResult] = useState(resumed?.result ?? null);
  const [, redraw] = useState(0);
  const log = useRef(resumed?.log ?? { startedAt: new Date().toISOString(), rounds: [], quiz: [], attention: [], resumes: [] });

  useEffect(() => {
    if (resumed) log.current.resumes.push({ at: new Date().toISOString(), phase, part: part + 1, i: i + 1 });
  }, []);
  useEffect(() => {
    document.querySelector("[data-scroller]")?.scrollTo(0, 0);
  }, [phase, i, part]);
  useEffect(() => {
    saveProgress(pid, {
      version: VERSION, configs: chosen.configs, configsRandom: chosen.random, firstRoles: roleChoice.roles, rolesRandom: roleChoice.random,
      phase, part, i, plan, current, result, log: log.current,
    });
  }, [phase, part, i, current, result]);

  function finish(screenedOut) {
    const rounds = log.current.rounds;
    const { picks, total } = screenedOut ? { picks: [], total: 0 } : pickPaid(rounds);
    const data = {
      game: "crate-factory-guessing-study1",
      version: VERSION,
      pid,
      configs: chosen.configs,
      configsRandom: chosen.random,
      blockOrder: configs.map((c) => c.block),
      firstRoles: roleChoice.roles,
      rolesRandom: roleChoice.random,
      startedAt: log.current.startedAt,
      finishedAt: new Date().toISOString(),
      resumes: log.current.resumes,
      screenedOut,
      quiz: log.current.quiz,
      attention: log.current.attention,
      rounds: rounds.map(roundRecord),
      paidRounds: picks,
      participationDollars: PAY.participation,
      bonusDollars: total,
    };
    setResult(data);
    setPhase("done");
  }

  // After a played round: record it, then go to the next screen.
  function played(r) {
    log.current.rounds.push(r);
    setCurrent(null);
    if (r.practice) {
      if (i + 1 < PRACTICE.length) {
        setI(i + 1);
        setPhase(PRACTICE[i + 1].role !== r.role ? "practiceSwitch" : "practice");
      } else {
        setI(0);
        setPhase("quiz");
      }
      return;
    }
    if (part + 1 === ATTENTION.part && r.n === ATTENTION.n) return setPhase("attention");
    next();
  }
  function next() {
    if (i + 1 < 8) {
      setI(i + 1);
      setPhase(plan[part][i + 1].role !== plan[part][i].role ? "roleSwitch" : "round");
    } else if (part + 1 < PARTS) {
      setPart(part + 1);
      setI(0);
      setPhase("partIntro");
    } else finish(false);
  }

  let screen;
  const roundScreen = (round, of) => (
    <Round
      key={`${round.part}-${round.n}`}
      round={current ?? round}
      of={of}
      parts={PARTS}
      last={round.n === of}
      onProgress={(r) => setCurrent(r)}
      onDone={played}
    />
  );
  if (phase === "intro") screen = <Instructions parts={PARTS} onDone={() => setPhase("practiceIntro")} />;
  else if (phase === "practiceIntro") screen = <PracticeIntro onDone={() => setPhase("practice")} />;
  else if (phase === "practice") screen = roundScreen(PRACTICE[i], PRACTICE.length);
  else if (phase === "practiceSwitch") screen = <RoleSwitch role={PRACTICE[i].role} practice onDone={() => setPhase("practice")} />;
  else if (phase === "quiz")
    screen = (
      <Quiz
        attempt={log.current.quiz.length}
        onSubmit={(a) => {
          log.current.quiz.push({ correct: a.correct, answers: a.answers });
          if (a.correct) setPhase("paidIntro");
          else if (log.current.quiz.length >= 2) finish(true);
          else redraw((x) => x + 1); // second try
        }}
      />
    );
  else if (phase === "paidIntro")
    screen = (
      <Shell kicker="Check passed" title="Now the paid rounds" button="See part 1" onNext={() => setPhase("partIntro")}>
        <p className="text-[16px] leading-relaxed text-ink">
          {PARTS} part{PARTS > 1 ? "s" : ""} of 8 rounds. Each part starts with its own numbers and rules. In each part, one reporter
          round and one guesser round are picked at random for your bonus.
        </p>
      </Shell>
    );
  else if (phase === "partIntro")
    screen = <PartIntro part={part + 1} parts={PARTS} config={configs[part]} firstRole={roleChoice.roles[part]} onDone={() => setPhase("round")} />;
  else if (phase === "roleSwitch") screen = <RoleSwitch role={plan[part][i].role} onDone={() => setPhase("round")} />;
  else if (phase === "attention")
    screen = (
      <Attention
        onDone={(a) => {
          log.current.attention.push({ part: part + 1, afterRound: i + 1, ...a });
          next();
        }}
      />
    );
  else if (phase === "round") screen = roundScreen(plan[part][i], 8);
  else screen = <Done data={result} />;

  return (
    <div data-scroller className="h-screen overflow-auto bg-paper">
      <div className="flex min-h-full flex-col">
        <div className="flex-1">{screen}</div>
        <footer className="mx-auto w-full max-w-4xl px-4 pb-5 text-center text-[12px] text-muted sm:px-6">
          Disclaimer: Other player is simulated.
        </footer>
      </div>
    </div>
  );
}

// Hands the results to Qualtrics: a message to the parent page when embedded in an
// iframe, and/or a redirect to ?return=. Standalone, it offers a download.
function Done({ data }) {
  const embedded = window.parent !== window;
  useEffect(() => {
    let active = true;
    saveCompletedGame("study1GuessingGames", data.pid || crypto.randomUUID(), data)
      .catch((error) => console.error("Could not save completed study data to Firebase", error))
      .finally(() => {
        if (!active) return;
        // `fields` is what the Qualtrics script saves; `data` is the full result.
        if (embedded) window.parent.postMessage({ source: "crate-factory", fields: qualtricsFields(data), data }, "*");
        if (returnUrl) {
          const url = new URL(returnUrl);
          url.searchParams.set("cf_total", data.bonusDollars);
          url.searchParams.set("cf_screened", data.screenedOut ? 1 : 0);
          window.location.assign(url.toString());
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const download = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `guessing-game-${data.pid || "test"}.json`;
    a.click();
  };

  return (
    <Shell kicker={data.screenedOut ? "Quick check" : "All done"} title={data.screenedOut ? "Thanks for your time" : `Your bonus: ${money(data.bonusDollars)}`}>
      {data.screenedOut ? (
        <p className="text-[16px] text-ink">The check answers weren't all correct after two tries, so the study ends here.</p>
      ) : (
        <ul className="space-y-1 text-[15px] text-ink">
          {data.paidRounds.map((p) => (
            <li key={`${p.part}-${p.role}`}>
              Part {p.part}, {ROLE[p.role].toLowerCase()} round {p.n}: {p.loss} points lost → {money(p.bonus)}
            </li>
          ))}
          <li className="pt-1 text-muted">Plus {money(data.participationDollars)} for taking part.</li>
        </ul>
      )}
      <p className="text-[15px] text-muted">{embedded || returnUrl ? "Continuing the survey…" : "Thanks for playing."}</p>
      {!embedded && !returnUrl && (
        <button type="button" onClick={download} className="text-[14px] text-muted underline underline-offset-4">
          Download data
        </button>
      )}
    </Shell>
  );
}

// A page of preview links, one per configuration.
function Researcher() {
  const base = window.location.pathname;
  return (
    <Shell kicker="Researcher" title="Preview links">
      <p className="text-[15px] text-muted">Each link skips the instructions and plays one part. Add &amp;roles=G to start as guesser.</p>
      <ul className="space-y-1 font-mono text-[14px]">
        {CONFIGS.map((c) => (
          <li key={c.id}>
            <a className="text-accent underline" href={`${base}?skip=intro&configs=${c.id}&roles=R`}>
              {c.id}
            </a>
          </li>
        ))}
        <li className="pt-2">
          <a className="text-accent underline" href={base}>
            Full session (random parts)
          </a>
        </li>
      </ul>
    </Shell>
  );
}

const root = createRoot(document.getElementById("root"));
root.render(params.get("researcher") ? <Researcher /> : <App />);
