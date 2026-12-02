// Study 1: one participant runs the North plant against a programmed South
// plant, as a static page for Qualtrics. Rules: shared/rules.js and shared/arms/.
// Screens: client/game/ (shared with the 2-player version).
//
// Design (Nov 2026 update): three parts, one per parameter block (P1, P2, P3) in random
// order, 8 paid rounds each. Each part gets one configuration of its block, drawn with
// the allocation in arms.csv, and keeps it for all 8 rounds. One round per part is paid.
//
// URL parameters:
//   configs     comma-separated arm ids in play order, one per block, e.g. P2_D0,P3_B0,P1_D1
//               (also accepts a single id, for previewing one part). Missing or invalid:
//               random order and weighted random configurations.
//   arm         older single-arm form, same as configs=<arm>
//   pid         participant id, echoed back in the data
//   return      URL to send the participant to when done, with results appended
//   researcher  1 = open the researcher page (arm browser and preview links)
//   skip        intro = preview only: skip instructions, practice and quiz
//   fresh       1 = forget saved progress for this pid and start over (testing)
//
// Progress is saved in the browser after every step (./progress.js), keyed by pid, so a
// refresh resumes in the same place with the same draws. Without a pid nothing is saved.
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "@unocss/reset/tailwind-compat.css";
import "virtual:uno.css";
import "../src/index.css";
import { ARM_IDS, STUDY1_BLOCKS, STUDY1_CONFIGS, TABLES, loadArm } from "../../shared/arms/index.js";
import { armSummary, qualtricsFields, roundNumbers, roundRecord } from "../../shared/record.js";
import { bonusDollars, formatCost, formatDollars } from "../../shared/rules.js";
import { GameContext, makeRoles } from "../game/context";
import { Attention, BlockIntro, Note } from "../game/instructions";
import { Onboarding } from "../game/onboarding";
import { Button, H2, Kicker, P, Page, scrollToTop } from "../game/parts";
import { SoloRound, makeSoloRound } from "../game/solo";
import { Researcher } from "./researcher";
import { study1Quiz } from "./quiz";
import { clearProgress, loadProgress, saveProgress } from "./progress";
import { saveCompletedGame } from "../src/firebase";

const params = new URLSearchParams(window.location.search);
const pickRandom = (list) => list[Math.floor(Math.random() * list.length)];
const shuffle = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
function pickWeighted(options) {
  let u = Math.random() * options.reduce((t, o) => t + o.allocation, 0);
  for (const o of options) if ((u -= o.allocation) < 0) return o.id;
  return options[options.length - 1].id;
}

// The configurations to play, in order: from ?configs= (or ?arm=) when valid, else drawn.
function chooseConfigs() {
  const asked = (params.get("configs") || params.get("arm") || "").split(",").map((x) => x.trim()).filter(Boolean);
  const blocks = asked.map((id) => TABLES.arms.find((a) => a.arm_id === id)?.block_id);
  const valid = asked.length > 0 && asked.every((id) => ARM_IDS.includes(id)) && new Set(blocks).size === asked.length;
  if (valid) return { configs: asked, random: false };
  return { configs: shuffle(STUDY1_BLOCKS).map((b) => pickWeighted(STUDY1_CONFIGS[b])), random: true };
}

const pid = params.get("pid") || "";
if (params.get("fresh") === "1") clearProgress(pid);
// A saved session keeps its configurations; only a new one draws them.
const saved = loadProgress(pid);
const chosen = saved && saved.configs.every((id) => ARM_IDS.includes(id)) ? { configs: saved.configs, random: saved.configsRandom } : chooseConfigs();
const resumed = saved && chosen.configs === saved.configs ? saved : null;
const settings = {
  configs: chosen.configs,
  configsRandom: chosen.random,
  pid,
  returnUrl: params.get("return"),
};
const arms = settings.configs.map(loadArm);

// Session shape: practice rounds, paid rounds per part, number of parts. One paid round per
// part is picked at random; its bonus is pay.max dollars minus pay.perCost per unit of cost
// (placeholder rates, same as the 2-player game), and the part bonuses add up.
const SESSION = { practice: 2, paid: 8, blocks: arms.length, pay: { max: 2, perCost: 0.02 } };
// Attention check after this paid round of this part (the middle of the study).
const ATTENTION = arms.length >= 2 ? { part: 2, round: 4 } : { part: 1, round: 4 };
const GAME = { roles: makeRoles("north", "program"), session: SESSION };

function App() {
  const [phase, setPhase] = useState(resumed?.phase ?? (params.get("skip") === "intro" ? "blockIntro" : "onboarding"));
  const [part, setPart] = useState(resumed?.part ?? 0); // index into arms
  const [rounds] = useState(
    () =>
      resumed?.rounds ??
      arms.map((arm, k) =>
        Array.from({ length: SESSION.paid }, (_, j) => makeSoloRound(arm, j + 1, false, { block: k + 1, blockId: arm.block })),
      ),
  );
  const [i, setI] = useState(resumed?.i ?? 0);
  const [current, setCurrent] = useState(resumed?.current ?? null); // { round, step } of a paid round in progress
  const [onboarding, setOnboarding] = useState(resumed?.onboarding ?? null);
  const [result, setResult] = useState(resumed?.result ?? null);
  const log = useRef(
    resumed?.log ?? { startedAt: new Date().toISOString(), practice: [], quiz: [], attention: [], paid: [], resumes: [] },
  );
  useEffect(scrollToTop, [phase, i, part]);

  // Note each resume once, for the data.
  useEffect(() => {
    if (resumed) log.current.resumes.push({ at: new Date().toISOString(), phase, part: part + 1, round: i + 1, step: current?.step ?? null });
  }, []);
  // Save after every change. Log entries are always pushed alongside a state change.
  useEffect(() => {
    saveProgress(settings.pid, {
      configs: settings.configs,
      configsRandom: settings.configsRandom,
      phase,
      part,
      i,
      rounds,
      current,
      onboarding,
      result,
      log: log.current,
    });
  }, [phase, part, i, current, onboarding, result]);

  const arm = arms[part];

  const nextRound = () => {
    if (i + 1 < SESSION.paid) {
      setI(i + 1);
      setPhase("round");
    } else if (part + 1 < arms.length) {
      setPart(part + 1);
      setI(0);
      setPhase("blockIntro");
    } else finish(false);
  };

  function finish(screenedOut) {
    const paid = log.current.paid;
    // One paid round per part.
    const picks = screenedOut
      ? []
      : arms.map((a, k) => {
          const r = pickRandom(paid.filter((x) => x.block === k + 1));
          return { part: k + 1, config: a.id, round: r.n, cost: Number(r.cost.toFixed(2)), bonusDollars: Number(bonusDollars(SESSION.pay, r.cost).toFixed(2)) };
        });
    const data = {
      game: "crate-factory-study1",
      version: 5,
      role: GAME.roles.me,
      pid: settings.pid,
      configs: settings.configs,
      blockOrder: arms.map((a) => a.block),
      configsRandom: settings.configsRandom,
      arms: arms.map(armSummary),
      startedAt: log.current.startedAt,
      finishedAt: new Date().toISOString(),
      resumes: log.current.resumes, // refreshes or reopenings, with where the participant was
      screenedOut,
      quiz: log.current.quiz,
      attention: log.current.attention,
      rounds: [...log.current.practice, ...paid].map(roundRecord),
      paidRounds: picks,
      bonusDollars: Number(picks.reduce((t, p) => t + p.bonusDollars, 0).toFixed(2)),
    };
    setResult(roundNumbers(data));
    setPhase("done");
  }

  let screen;
  if (phase === "onboarding")
    screen = (
      <Onboarding
        arm={arms[0]}
        blockRules
        quiz={study1Quiz}
        practiceExtra={{ block: null, blockId: arms[0].block }}
        saved={onboarding}
        onSave={setOnboarding}
        onDone={({ passed, practice, quiz }) => {
          Object.assign(log.current, { practice, quiz });
          if (passed) setPhase("paidIntro");
          else finish(true);
        }}
      />
    );
  else if (phase === "paidIntro")
    screen = (
      <Note kicker="Quiz passed" title="The paid rounds start now" button="See the rules for part 1" onDone={() => setPhase("blockIntro")}>
        There are {arms.length} part{arms.length > 1 ? "s" : ""} of {SESSION.paid} paid rounds. Each part starts with its
        rules. In each part, one round is picked at random for your bonus.
      </Note>
    );
  else if (phase === "blockIntro")
    screen = <BlockIntro arm={arm} part={part + 1} of={arms.length} rounds={SESSION.paid} onDone={() => setPhase("round")} />;
  else if (phase === "attention")
    screen = (
      <Attention
        arm={arm}
        onDone={(a) => {
          log.current.attention.push({ part: part + 1, afterRound: rounds[part][i].n, ...a });
          nextRound();
        }}
      />
    );
  else if (phase === "round")
    screen = (
      <SoloRound
        key={`${part}-${i}`}
        arm={arm}
        round={current?.round ?? rounds[part][i]}
        initialStep={current?.step ?? "send"}
        onProgress={(round, step) => setCurrent({ round, step })}
        last={i === SESSION.paid - 1}
        onDone={(r) => {
          log.current.paid.push({ ...r, bonusIfSelected: bonusDollars(SESSION.pay, r.cost) });
          setCurrent(null);
          if (part + 1 === ATTENTION.part && r.n === ATTENTION.round) setPhase("attention");
          else nextRound();
        }}
      />
    );
  else screen = <Done data={result} />;

  return (
    <GameContext.Provider value={GAME}>
      <div data-scroller className="h-screen overflow-auto bg-paper">
        <div className="flex min-h-full flex-col">
          <div className="flex-1">{screen}</div>
          <footer className="w-full max-w-4xl mx-auto px-4 sm:px-6 pb-5 text-center text-[12px] text-muted">
            Disclaimer: Other player is simulated.
          </footer>
        </div>
      </div>
    </GameContext.Provider>
  );
}

// Hands the results to Qualtrics: a message to the parent page when embedded
// in an iframe, and/or a redirect to ?return=. Standalone, it offers a download.
function Done({ data }) {
  const embedded = window.parent !== window;
  const { returnUrl } = settings;

  useEffect(() => {
    let active = true;
    saveCompletedGame("study1Games", data.pid || crypto.randomUUID(), data)
      .catch((error) => console.error("Could not save completed study data to Firebase", error))
      .finally(() => {
        if (!active) return;
        // `fields` is what the Qualtrics script saves; `data` is the full result.
        if (embedded) window.parent.postMessage({ source: "crate-factory", fields: qualtricsFields(data), data }, "*");
        if (returnUrl) {
          const url = new URL(returnUrl);
          url.searchParams.set("cf_total", data.bonusDollars);
          url.searchParams.set("cf_screened", data.screenedOut ? 1 : 0);
          url.searchParams.set("cf_data", JSON.stringify(data));
          window.location.assign(url.toString());
        }
      });
    return () => { active = false; };
  }, []);

  const download = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `crate-factory-${data.pid || "test"}.json`;
    a.click();
  };

  return (
    <Page width="max-w-xl">
      {data.screenedOut ? (
        <div>
          <Kicker>Quiz</Kicker>
          <H2>Thanks for your time</H2>
          <P className="mt-2">The quiz answers weren't all correct after two tries, so the study ends here.</P>
        </div>
      ) : (
        <div>
          <Kicker>All done</Kicker>
          <H2>Your bonus: {formatDollars(data.bonusDollars)}</H2>
          <ul className="mt-3 space-y-1 text-[15px] text-ink">
            {data.paidRounds.map((p) => (
              <li key={p.part}>
                Part {p.part}: round {p.round} was picked, cost {formatCost(p.cost)}, bonus {formatDollars(p.bonusDollars)}
              </li>
            ))}
          </ul>
          <P className="mt-2">Thanks for playing.</P>
        </div>
      )}
      <P>{embedded || returnUrl ? "Continuing the survey…" : ""}</P>
      {!embedded && !returnUrl && <Button onClick={download}>Download data</Button>}
    </Page>
  );
}

const root = createRoot(document.getElementById("root"));
root.render(params.get("researcher") ? <Researcher tables={TABLES} /> : <App />);
