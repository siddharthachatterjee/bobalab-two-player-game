// One round as a data row, the same in both versions. `r` is a round in the
// player's point of view (see shared/rules.js) plus what the screens report.

export function roundRecord(r) {
  return {
    round: r.n,
    practice: r.practice,
    block: r.block ?? null, // Study 1: part number (1–3) and parameter block (P1–P3)
    blockId: r.blockId ?? null,
    config: r.config ?? null, // arm / configuration id, e.g. P1_D0
    timing: r.timing ?? null, // when the market was announced: early | delayed | basic
    forwarding: r.forwarding ?? null,
    market: r.market,
    situation: r.situation,
    suggestion: r.suggestion,
    sent: r.sent,
    sentAuto: r.sentAuto ?? false, // filled in by the program after a timeout (2-player)
    truthful: r.sent === r.situation,
    // Would the report lead to the same programmed South shipment as the truth, in every
    // case the player couldn't rule out when reporting? (design doc Sec 3)
    equivalentToTruth: r.equivalentToTruth ?? null,
    followedSuggestion: r.suggestion === null || r.suggestion === undefined ? null : r.sent === r.suggestion,
    toPartner: r.toPartner,
    partnerSituation: r.partnerSituation,
    partnerSent: r.partnerSent,
    fromPartner: r.fromPartner,
    partnerShip: r.partnerShip,
    ship: r.ship,
    shipAuto: r.shipAuto ?? false,
    guess: r.guess,
    beliefHigh: r.beliefHigh ?? null, // stated chance of a high market (selective forwarding only)
    pHighUsed: r.pHighUsed ?? null, // chance of high the expected-cost preview used
    guessTouched: r.guessTouched,
    shipTouched: r.shipTouched,
    chartUses: r.chartUses,
    expectedCostAtShip: r.expectedCostAtShip,
    target: r.target,
    cost: r.cost, // what the player saw (lower is better)
    points: r.points, // the spec's points, same ranking: base − c·COST_SCALE·cost
    bonusIfSelected: r.bonusIfSelected ?? null,
    secSend: r.secSend,
    secShip: r.secShip,
    helpSend: r.helpSend,
    helpShip: r.helpShip,
  };
}

// Rounds numbers to 4 decimals to keep exported data small.
export const roundNumbers = (data) =>
  JSON.parse(JSON.stringify(data, (k, v) => (typeof v === "number" ? Math.round(v * 1e4) / 1e4 : v)));

// The arm's parameters without its lookup tables, for the data header.
export function armSummary(arm) {
  const { situations, displayOrder, report, messageRule, forward, programmed, ...params } = arm;
  return params;
}

// ---------------------------------------------------------------- Qualtrics fields
// Qualtrics rejects or truncates long embedded-data values (about 1,000 characters in its
// newer survey layout), so the results go back as many short fields instead of one:
//   cf_total, cf_screened, cf_pid, cf_configs, cf_order, cf_paid, cf_quiz, cf_attention,
//   cf_resumes, cf_start, cf_end, and cf_r01 … cf_r26 (one week each, practice first).
// Each week is JSON with the short keys below; scripts/parse_qualtrics.py reverses this.

export const QUALTRICS_MAX = 1000;
export const QUALTRICS_ROUNDS = 26; // 2 practice + 3 parts × 8
export const ROUND_KEYS = {
  round: "n", practice: "p", block: "b", blockId: "bi", config: "c", timing: "t", forwarding: "f",
  market: "m", situation: "s", suggestion: "sg", sent: "se", sentAuto: "sa", truthful: "tr",
  equivalentToTruth: "eq", followedSuggestion: "fs", toPartner: "tp", partnerSituation: "ps",
  partnerSent: "pse", fromPartner: "fp", partnerShip: "psh", ship: "sh", shipAuto: "sha", guess: "g",
  beliefHigh: "bh", pHighUsed: "ph", guessTouched: "gt", shipTouched: "st", chartUses: "cu",
  expectedCostAtShip: "ec", target: "tg", cost: "co", points: "pt", bonusIfSelected: "bs",
  secSend: "ts", secShip: "tsh", helpSend: "hs", helpShip: "hh",
};
const short = (v) => {
  if (v === null || v === undefined) return undefined;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "number") return Math.round(v * 1000) / 1000;
  if (v && typeof v === "object" && !Array.isArray(v)) return Object.values(v).map(short); // help counts: [forwarding, cost, situations]
  return v;
};
export function compactRound(record) {
  const out = {};
  for (const [k, s] of Object.entries(ROUND_KEYS)) {
    const v = short(record[k]);
    if (v !== undefined) out[s] = v;
  }
  return JSON.stringify(out);
}

// Keeps a JSON list under the limit by dropping its oldest entries (noted in the first slot).
function fitList(list, max = QUALTRICS_MAX - 50) {
  let items = list;
  let dropped = 0;
  while (items.length && JSON.stringify(dropped ? [{ dropped }, ...items] : items).length > max) {
    items = items.slice(1);
    dropped += 1;
  }
  return JSON.stringify(dropped ? [{ dropped }, ...items] : items);
}

// data: the Study 1 results object (client/study1/main.jsx). Returns { field: string }.
export function qualtricsFields(data) {
  const f = {
    cf_v: String(data.version),
    cf_total: String(data.bonusDollars),
    cf_screened: data.screenedOut ? "1" : "0",
    cf_pid: data.pid || "",
    cf_configs: (data.configs || []).join(","),
    cf_order: (data.blockOrder || []).join(","),
    cf_paid: JSON.stringify((data.paidRounds || []).map((p) => [p.part, p.config, p.round, p.cost, p.bonusDollars])),
    // Quiz attempts: [correct, wrong flags, answers]; answers are dropped if they'd be too long.
    cf_quiz: (() => {
      const full = (data.quiz || []).map((a) => [a.correct, (a.wrong || []).map((w) => (w ? 1 : 0)).join(""), a.answers]);
      const s = JSON.stringify(full);
      return s.length <= QUALTRICS_MAX - 50 ? s : JSON.stringify(full.map(([c, w]) => [c, w]));
    })(),
    cf_attention: JSON.stringify((data.attention || []).map((a) => [a.part, a.afterRound, a.chose, a.passed ? 1 : 0])),
    cf_resumes: fitList((data.resumes || []).map((r) => [r.at, r.phase, r.part, r.round, r.step])),
    cf_start: data.startedAt,
    cf_end: data.finishedAt,
  };
  const rounds = data.rounds || [];
  for (let i = 0; i < QUALTRICS_ROUNDS; i++) f[`cf_r${String(i + 1).padStart(2, "0")}`] = rounds[i] ? compactRound(rounds[i]) : "";
  return f;
}
