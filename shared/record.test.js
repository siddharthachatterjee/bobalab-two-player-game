// Checks the Qualtrics fields: every value fits Qualtrics' limit, and weeks decode back.
// Run: node --test shared/
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadArm } from "./arms/index.js";
import {
  cost, drawMarket, drawSituation, equivalentToTruth, expectedCost, playProgrammedPartner, points, programmedMessage, target,
} from "./rules.js";
import { QUALTRICS_MAX, QUALTRICS_ROUNDS, ROUND_KEYS, compactRound, qualtricsFields, roundNumbers, roundRecord } from "./record.js";

// One played week with every field filled in, as the screens produce it.
function playWeek(arm, n, practice, extra) {
  const situation = drawSituation(arm);
  const partnerSituation = drawSituation(arm);
  const market = drawMarket(arm);
  const sent = Math.floor(Math.random() * 4);
  const partner = playProgrammedPartner(arm, { market, partnerSituation, sent });
  const ship = Math.round(Math.random() * 340 - 170);
  const guess = Math.round(Math.random() * 340 - 170);
  const d = target(arm, situation, market);
  return {
    ...extra, n, practice, config: arm.id, timing: arm.timing, forwarding: arm.forwarding, market, situation, partnerSituation,
    suggestion: arm.recommend ? arm.messageRule[situation] : null, partnerSent: programmedMessage(arm, partnerSituation, market),
    sent, ...partner, equivalentToTruth: equivalentToTruth(arm, situation, sent, market),
    ship, guess, beliefHigh: arm.forwarding === "selective" ? 0.37 : null, pHighUsed: 0.37,
    expectedCostAtShip: expectedCost(arm, ship, situation, guess, 0.37), shipTouched: true, guessTouched: true, chartUses: 123,
    secSend: 1234.567, secShip: 2345.678, helpSend: { forwarding: 12, cost: 34, situations: 56 }, helpShip: { forwarding: 12, cost: 34, situations: 56 },
    target: d, cost: cost(arm, ship, d, partner.partnerShip), points: points(arm, ship, d, partner.partnerShip), bonusIfSelected: 1.2345,
  };
}

function fullRun() {
  const configs = ["P1_D1", "P3_S0", "P2_D0"];
  const arms = configs.map(loadArm);
  const rounds = [playWeek(arms[0], 1, true, { block: null, blockId: "P1" }), playWeek(arms[0], 2, true, { block: null, blockId: "P1" })];
  arms.forEach((arm, k) => { for (let j = 1; j <= 8; j++) rounds.push(playWeek(arm, j, false, { block: k + 1, blockId: arm.block })); });
  const longAnswers = ["The message alone does not tell you for sure what South's local orders are or how much it will ship.",
    "You now have a reason to ship more to match South, even though your own target is unchanged.", "40 crates above normal.",
    "Yes under unchanged forwarding, but switching messages makes no difference under selective forwarding.", "100%.", ["Decrease if high.", "Always decrease."]];
  return roundNumbers({
    version: 5, pid: "R_1a2B3c4D5e6F7g8", configs, blockOrder: ["P1", "P3", "P2"], screenedOut: false,
    startedAt: new Date().toISOString(), finishedAt: new Date().toISOString(),
    quiz: [{ answers: longAnswers, correct: 5, wrong: [false, false, false, false, false, true] }, { answers: longAnswers, correct: 6, wrong: [] }],
    attention: [{ part: 2, afterRound: 4, chose: 2, passed: true }],
    resumes: Array.from({ length: 40 }, (_, i) => ({ at: new Date().toISOString(), phase: "round", part: 2, round: i % 8, step: "results" })),
    rounds: rounds.map(roundRecord),
    paidRounds: [1, 2, 3].map((p) => ({ part: p, config: configs[p - 1], round: 5, cost: 123.45, bonusDollars: 1.23 })),
    bonusDollars: 5.33,
  });
}

test("every Qualtrics field fits under the limit, even in a worst case", () => {
  for (let trial = 0; trial < 20; trial++) {
    const f = qualtricsFields(fullRun());
    for (const [k, v] of Object.entries(f)) {
      assert.equal(typeof v, "string", k);
      assert.ok(v.length < QUALTRICS_MAX, `${k} is ${v.length} characters`);
    }
    assert.equal(Object.keys(f).filter((k) => /^cf_r\d\d$/.test(k)).length, QUALTRICS_ROUNDS);
    assert.ok(f.cf_r26.length > 0);
  }
});

test("a week decodes back to the round record", () => {
  const data = fullRun();
  const back = JSON.parse(compactRound(data.rounds[5]));
  const long = Object.fromEntries(Object.entries(ROUND_KEYS).map(([l, s]) => [s, l]));
  const decoded = Object.fromEntries(Object.entries(back).map(([s, v]) => [long[s], v]));
  for (const k of ["config", "market", "situation", "sent", "fromPartner", "partnerShip", "ship", "guess", "cost", "block"])
    assert.equal(decoded[k], data.rounds[5][k], k);
  assert.equal(decoded.truthful, data.rounds[5].truthful ? 1 : 0);
});

test("a quiz-screened run leaves the later weeks empty", () => {
  const data = { ...fullRun(), screenedOut: true, paidRounds: [], bonusDollars: 0 };
  data.rounds = data.rounds.slice(0, 2);
  const f = qualtricsFields(data);
  assert.equal(f.cf_screened, "1");
  assert.ok(f.cf_r02.length > 0);
  assert.equal(f.cf_r03, "");
});

test("the Qualtrics survey file declares every field the game sends", async () => {
  const { readFileSync } = await import("node:fs");
  const qsf = JSON.parse(readFileSync(new URL("../qualtrics/crate-factory-solo.qsf", import.meta.url), "utf8"));
  const flow = qsf.SurveyElements.find((e) => e.Element === "FL").Payload.Flow;
  const declared = new Set(flow.filter((f) => f.Type === "EmbeddedData").flatMap((f) => f.EmbeddedData.map((x) => x.Field)));
  for (const k of Object.keys(qualtricsFields(fullRun()))) {
    assert.ok(declared.has(k), `${k} missing from the .qsf (run python3 scripts/build_qualtrics.py)`);
    assert.ok(declared.has(`__js_${k}`), `__js_${k} missing from the .qsf`);
  }
});
