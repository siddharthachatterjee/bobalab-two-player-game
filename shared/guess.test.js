// Checks shared/guess.js against Zhiwei's Dec 2 spec. Run: node --test shared/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  BLOCKS, CONFIGS, PRACTICE, QUALTRICS_MAX, ROUND_FIELDS, STATE_P, SUMMARY_FIELDS, actualNumber, bonusFor, configById,
  deliver, knownAtGuess, makePart, pickPaid, privateTarget, programGuess, programReport, qualtricsFields, resolve, roundRecord,
} from "./guess.js";

// The spec's card panels: [card][state] = [actual, target].
const PANELS = {
  A: [[[22, 88], [24, 96]], [[2, 8], [4, 16]], [[-2, -8], [-4, -16]], [[-22, -88], [-24, -96]]],
  B: [[[10, 40], [28, 112]], [[-10, -40], [8, 32]], [[10, 40], [-8, -32]], [[-10, -40], [-28, -112]]],
  C: [[[14, 56], [24, 96]], [[-6, -24], [4, 16]], [[6, 24], [-4, -16]], [[-14, -56], [-24, -96]]],
};

test("card panels match the spec", () => {
  for (const [block, cards] of Object.entries(PANELS))
    cards.forEach((byState, card) =>
      ["small", "large"].forEach((state, k) => {
        assert.equal(actualNumber(block, state, card), byState[k][0], `${block} ${state} card ${card} actual`);
        assert.equal(privateTarget(block, state, card), byState[k][1], `${block} ${state} card ${card} target`);
      }),
    );
});

// Every programmed guess for an on-path delivery is the exact posterior mean of the actual
// number, given the programmed reports, forwarding and what the guesser knows (spec Sec 4).
test("programmed guesses are posterior means of programmed reports", () => {
  for (const config of CONFIGS) {
    const infoSets = knownAtGuess(config) ? [["small"], ["large"]] : [["small", "large"]];
    for (const states of infoSets)
      for (let delivered = 0; delivered < 4; delivered++) {
        let w = 0;
        let sum = 0;
        for (const state of states)
          for (let card = 0; card < 4; card++)
            if (deliver(config, state, programReport(config, state, card)) === delivered) {
              w += STATE_P[state] * 0.25;
              sum += STATE_P[state] * 0.25 * actualNumber(config.block, state, card);
            }
        if (w === 0) continue; // off path: the spec's own completion
        for (const state of states)
          assert.equal(programGuess(config, state, delivered), sum / w, `${config.id} ${states} delivered ${delivered}`);
      }
  }
});

test("the spec's worked examples", () => {
  const c = configById("C_Selective_R0");
  // Reporter with -10 + s, Small: -10 + s is delivered as -10 - s, guess -10, loss 196.
  let r = resolve({ part: 1, block: "C", config: c.id, n: 1, role: "reporter", state: "small", card: 1 }, 1);
  assert.deepEqual([r.delivered, r.guess, r.target, r.loss], [3, -10, -24, 196]);
  assert.ok(Math.abs(r.bonusIfSelected - 2.2304) < 1e-9);
  // Same report in Large: delivered unchanged, guess 14, target 16, loss 4.
  r = resolve({ part: 1, block: "C", config: c.id, n: 1, role: "reporter", state: "large", card: 1 }, 1);
  assert.deepEqual([r.delivered, r.guess, r.target, r.loss], [1, 14, 16, 4]);
  // Guesser: actual 2 (A Small, -10 + s), guess 6, loses 16; bonus $2 - 0.0005 × 16.
  r = resolve({ part: 1, block: "A", config: "A_Early_R0", n: 5, role: "guesser", state: "small", card: 1 }, 6);
  assert.deepEqual([r.actual, r.loss], [2, 16]);
  assert.equal(bonusFor("guesser", 16), 2 - 0.008);
  // Worst cases stay positive (about $0.23 reporter, $0.32 guesser).
  assert.ok(bonusFor("reporter", (30 + 112) ** 2) > 0.2);
  assert.ok(bonusFor("guesser", (30 + 28) ** 2) > 0.3);
});

test("a part is 4 rounds of one role, then 4 of the other", () => {
  const rounds = makePart(1, "B_Basic_R0", "guesser");
  assert.deepEqual(rounds.map((r) => r.role), [...Array(4).fill("guesser"), ...Array(4).fill("reporter")]);
  assert.equal(PRACTICE.length, 4);
});

function fullRun() {
  const rounds = PRACTICE.map((p) => resolve(p, p.role === "reporter" ? p.card : 0));
  ["A_Delayed_R1", "C_Selective_R0", "B_Delayed_R0"].forEach((id, k) =>
    makePart(k + 1, id, k % 2 ? "guesser" : "reporter").forEach((p) => rounds.push(resolve(p, p.role === "reporter" ? 3 : -30))),
  );
  const records = rounds.map((r) => roundRecord({ ...r, secs: 12345.678, opened: { cards: 99, rule: 99 } }));
  const { picks, total } = pickPaid(rounds);
  return { picks, total, records };
}

test("pay: one reporter and one guesser round per part", () => {
  const { picks, total } = fullRun();
  assert.equal(picks.length, 6);
  assert.ok(total > 0 && total <= 6 * 2.25);
});

test("Qualtrics fields fit and match the .qsf", () => {
  const { picks, total, records } = fullRun();
  const data = {
    version: 6, bonusDollars: total, screenedOut: false, pid: "R_" + "x".repeat(15), configs: ["A_Delayed_R1", "C_Selective_R0", "B_Delayed_R0"],
    blockOrder: ["A", "C", "B"], firstRoles: ["reporter", "guesser", "reporter"], paidRounds: picks,
    quiz: [{ correct: false, answers: [1, 2, 0] }, { correct: true, answers: [2, 0, 1] }],
    attention: [{ part: 2, afterRound: 4, chose: 3, passed: true }],
    resumes: Array.from({ length: 40 }, () => ({ at: new Date().toISOString(), phase: "round", part: 2, i: 3 })),
    startedAt: new Date().toISOString(), finishedAt: new Date().toISOString(), rounds: records,
  };
  const f = qualtricsFields(data);
  assert.deepEqual(Object.keys(f), [...SUMMARY_FIELDS, ...ROUND_FIELDS]);
  for (const [k, v] of Object.entries(f)) assert.ok(v.length <= QUALTRICS_MAX, `${k} is ${v.length} characters`);
  assert.equal(JSON.parse(f.cf_r28).pa, 3);
  const qsf = JSON.parse(readFileSync(new URL("../qualtrics/crate-factory-solo.qsf", import.meta.url), "utf8"));
  const declared = new Set(qsf.SurveyElements.find((e) => e.Element === "FL").Payload.Flow.flatMap((x) => (x.EmbeddedData || []).map((d) => d.Field)));
  for (const k of Object.keys(f)) assert.ok(declared.has(k) && declared.has(`__js_${k}`), `${k} missing from the .qsf (run python3 scripts/build_qualtrics.py)`);
});

test("blocks cover every config", () => {
  for (const c of CONFIGS) assert.ok(BLOCKS[c.block]);
});
