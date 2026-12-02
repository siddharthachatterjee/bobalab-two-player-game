// Checks the game rules against the worked example in arms/SPEC.md
// and checks that every arm loads. Run: node --test shared/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  armIds,
  buildArm,
  expectedPoints,
  forwardingChangesAnything,
  points,
  forwardBoth,
  equivalentToTruth,
  playProgrammedPartner,
  programmedShipment,
  suggestion,
  target,
} from "./rules.js";
import { CSV } from "./arms/tables.js";
import { TABLES as tables } from "./arms/index.js";

const FILES = {
  arms: "arms.csv",
  targets: "targets.csv",
  messageRules: "message_rules.csv",
  forwardingRules: "forwarding_rules.csv",
  opponentShipments: "opponent_shipments.csv",
};

test("shared/arms/tables.js matches the CSVs (else run node scripts/build-arms.mjs)", () => {
  for (const [k, f] of Object.entries(FILES)) {
    assert.equal(CSV[k], readFileSync(new URL(`./arms/${f}`, import.meta.url), "utf8"), f);
  }
});

test("every arm loads and its targets follow the formula", () => {
  const ids = armIds(tables);
  assert.equal(ids.length, 103); // 96 B arms + 7 Study 1 configurations (P1–P3)
  for (const id of ids) {
    const arm = buildArm(tables, id);
    const { zL, zH, b, q } = arm;
    const want = [
      [zL + b, zH + b, q / 2],
      [zL - b, zH - b, (1 - q) / 2],
      [-(zL - b), -(zH - b), (1 - q) / 2],
      [-(zL + b), -(zH + b), q / 2],
    ];
    arm.situations.forEach((s, i) => {
      assert.equal(s.low, want[i][0]);
      assert.equal(s.high, want[i][1]);
      assert.ok(Math.abs(s.prob - want[i][2]) < 1e-9);
    });
  }
});

test("SPEC worked example: B019_selective_R1", () => {
  const arm = buildArm(tables, "B019_selective_R1");
  // North: Small increase (1). South: Large increase (0). Market high.
  assert.equal(target(arm, 1, "low"), 5);
  assert.equal(target(arm, 1, "high"), 25);
  assert.equal(suggestion(arm, 1), 0); // "Send Large increase"
  const r = playProgrammedPartner(arm, { market: "high", partnerSituation: 0, sent: 0 });
  assert.equal(r.partnerSent, 0);
  assert.equal(r.toPartner, 0);
  assert.equal(r.fromPartner, 0);
  assert.ok(Math.abs(r.partnerShip - 85) < 1e-9);
  assert.equal(Number(expectedPoints(arm, 35, 1, 45).toFixed(2)), 99.66);
  assert.equal(Number(points(arm, 35, 25, r.partnerShip).toFixed(2)), 98.96);
});

test("SPEC: unchanged forwarding benchmark for South is 69", () => {
  const arm = buildArm(tables, "B019_unchanged_R1");
  assert.equal(forwardingChangesAnything(arm), false);
  const r = playProgrammedPartner(arm, { market: "high", partnerSituation: 0, sent: 0 });
  assert.equal(r.partnerShip, 69);
});

test("selective forwarding maps by market", () => {
  const arm = buildArm(tables, "B019_selective_R0");
  assert.equal(suggestion(arm, 1), null);
  assert.deepEqual(arm.forward.low, [1, 1, 2, 3]);
  assert.deepEqual(arm.forward.high, [0, 0, 3, 3]);
});

test("display order differs from situation id in B251", () => {
  const arm = buildArm(tables, "B251_unchanged_R0");
  assert.deepEqual(arm.displayOrder, [0, 2, 1, 3]);
  assert.equal(arm.situations[1].name, "Small decrease");
});

test("forwardBoth applies the same rule in both directions", () => {
  const arm = buildArm(tables, "B019_selective_R1");
  // North sends Large increase, South sends Small increase, low market.
  assert.deepEqual(forwardBoth(arm, "low", 0, 1), { toPartner: 1, fromPartner: 1 });
  // From South's side the same messages swap places.
  assert.deepEqual(forwardBoth(arm, "low", 1, 0), { toPartner: 1, fromPartner: 1 });
  assert.deepEqual(forwardBoth(arm, "high", 1, 2), { toPartner: 0, fromPartner: 3 });
});

test("shown cost ranks choices like the spec's points", async () => {
  const { loadArm } = await import("./arms/index.js");
  const { cost, expectedCost, expectedPoints, COST_SCALE } = await import("./rules.js");
  const arm = loadArm("B185_selective_R1");
  for (const [a, d, p] of [[35, 25, 85], [-100, 75, 0], [0, 0, 0]]) {
    const k = arm.c * COST_SCALE;
    assert.ok(Math.abs(points(arm, a, d, p) - (arm.base - k * cost(arm, a, d, p))) < 1e-9);
  }
  assert.ok(Math.abs(expectedCost(arm, 10, 1, 20) - (arm.base - expectedPoints(arm, 10, 1, 20)) / (arm.c * COST_SCALE)) < 1e-9);
  assert.ok(Math.abs(cost(arm, 40, 20, 40) - 1.2) < 1e-9); // 20 crates off target at weight 1 − γ = 0.3
});

test("active arms are the pilot blocks", async () => {
  const { ACTIVE_ARM_IDS } = await import("./arms/index.js");
  assert.equal(ACTIVE_ARM_IDS.length, 8);
  assert.ok(ACTIVE_ARM_IDS.every((id) => /^B(019|185)_/.test(id)));
});

// ---------------------------------------------------------------- Study 1 (P1–P3), from the design update

test("P configurations: timing, allocation and shared settings", () => {
  const want = { P1_E0: ["early", 0.5], P1_D0: ["delayed", 0.35], P1_D1: ["delayed", 0.15], P2_B0: ["basic", 0.5], P2_D0: ["delayed", 0.5], P3_B0: ["basic", 0.5], P3_S0: ["basic", 0.5] };
  for (const [id, [timing, allocation]] of Object.entries(want)) {
    const arm = buildArm(tables, id);
    assert.equal(arm.timing, timing, id);
    assert.equal(arm.allocation, allocation, id);
    assert.equal(arm.b, 50);
    assert.equal(arm.gamma, 0.4);
  }
  assert.equal(buildArm(tables, "B019_selective_R1").timing, "basic");
  assert.equal(buildArm(tables, "P1_D1").recommend, true);
  assert.equal(buildArm(tables, "P3_S0").forwarding, "selective");
});

test("P1_E0: South pools small into large reports only in a high market", () => {
  const arm = buildArm(tables, "P1_E0");
  assert.deepEqual(arm.report.low, [0, 1, 2, 3]);
  assert.deepEqual(arm.report.high, [0, 0, 3, 3]);
  // Large increase South, North's message delivered as Small increase.
  assert.equal(playProgrammedPartner(arm, { market: "low", partnerSituation: 0, sent: 1 }).partnerShip, 76);
  assert.equal(playProgrammedPartner(arm, { market: "high", partnerSituation: 0, sent: 1 }).partnerShip, 115);
  // In a high market small vs large gets the same South response, so the false Large report is equivalent.
  assert.equal(equivalentToTruth(arm, 1, 0, "high"), true);
  assert.equal(equivalentToTruth(arm, 1, 0, "low"), false);
});

test("P1_D0: South's shipment differs by about 29 crates between small and large reports", () => {
  const arm = buildArm(tables, "P1_D0");
  assert.equal(programmedShipment(arm, 0, 0, "high") - programmedShipment(arm, 0, 1, "high"), 29);
  assert.equal(equivalentToTruth(arm, 1, 0, "high"), false);
});

test("P2_B0: South sends Always increase and ignores the message", () => {
  const arm = buildArm(tables, "P2_B0");
  assert.deepEqual(arm.report.low, [0, 0, 0, 0]);
  for (const m of ["low", "high"]) for (let s = 0; s < 4; s++) assert.equal(new Set(arm.programmed[m][s]).size, 1);
  for (let sent = 0; sent < 4; sent++) assert.equal(equivalentToTruth(arm, 1, sent, "low"), true);
});

test("P3_S0: the selective rule from the design doc, in both directions", () => {
  const arm = buildArm(tables, "P3_S0");
  assert.deepEqual(arm.forward.low, [0, 3, 0, 3]);
  assert.deepEqual(arm.forward.high, [1, 0, 3, 2]);
  assert.deepEqual(forwardBoth(arm, "high", 0, 3), { toPartner: 1, fromPartner: 2 });
  // Truthful South: a delivered 0 or 3 means a high market about 5% of the time, 1 or 2 always.
  const post = (d) => {
    let hi = 0, all = 0;
    for (const m of ["low", "high"])
      for (const s of arm.situations) {
        if (arm.forward[m][arm.report[m][s.id]] !== d) continue;
        const w = (m === "high" ? arm.p : 1 - arm.p) * s.prob;
        all += w;
        if (m === "high") hi += w;
      }
    return hi / all;
  };
  assert.ok(Math.abs(post(0) - 0.0476) < 1e-3);
  assert.ok(Math.abs(post(3) - 0.0476) < 1e-3);
  assert.equal(post(1), 1);
  assert.equal(post(2), 1);
});

test("expected cost uses an announced market or an estimate instead of p", async () => {
  const { expectedCost, cost } = await import("./rules.js");
  const arm = buildArm(tables, "P2_D0");
  // With the market known to be high, expected cost is the realized cost at the high target.
  assert.ok(Math.abs(expectedCost(arm, 20, 1, 10, 1) - cost(arm, 20, 25, 10)) < 1e-9);
  assert.ok(Math.abs(expectedCost(arm, 20, 1, 10, 0) - cost(arm, 20, -45, 10)) < 1e-9);
});
