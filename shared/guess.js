// Study 1, guessing game: the rules, with the parameters of Zhiwei's
// "Guessing Game: Designer Specification" / "Study Design Update" (Dec 2, 2026, the
// 6:29 PM version: cards 10 ± s, private target = 4 × actual number).
//
// Role-separated: in a reporter round the human sends a card message and the program
// guesses; in a guesser round the program reports and the human guesses a whole number
// from -30 to 30. Each part (parameter block A, B or C) has 4 rounds of one role, then 4
// of the other. Pure functions only; the screens live in client/study1/.
//
// (shared/guessing.js is Sid's 2-player version, written before the 6:29 PM update; its
// numbers differ. This file follows the latest spec.)

// Cards in display order. A card's actual number is (s + 10T)·X, its target 4× that.
export const CARDS = ["10 + s", "-10 + s", "10 - s", "-10 - s"];
const TX = [
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
];
export const cardName = (k) => CARDS[k].replace(/-/g, "−"); // typographic minus for display
export const STATES = ["small", "large"];
export const STATE_P = { small: 0.75, large: 0.25 };
export const STATE_NAME = { small: "Small", large: "Large" };
export const GUESS_MIN = -30;
export const GUESS_MAX = 30;
export const TARGET_FACTOR = 4;

export const BLOCKS = {
  A: { s: { small: 12, large: 14 } },
  B: { s: { small: 0, large: 18 } },
  C: { s: { small: 4, large: 14 } },
};
export const BLOCK_IDS = Object.keys(BLOCKS);

// timing: when the state is announced. early = before the report; delayed = after the
// report, before the guess; basic = only in the results.
export const CONFIGS = [
  { id: "A_Early_R0", block: "A", timing: "early", forwarding: "unchanged", suggestion: false, allocation: 0.5 },
  { id: "A_Delayed_R0", block: "A", timing: "delayed", forwarding: "unchanged", suggestion: false, allocation: 0.35 },
  { id: "A_Delayed_R1", block: "A", timing: "delayed", forwarding: "unchanged", suggestion: true, allocation: 0.15 },
  { id: "B_Basic_R0", block: "B", timing: "basic", forwarding: "unchanged", suggestion: false, allocation: 0.5 },
  { id: "B_Delayed_R0", block: "B", timing: "delayed", forwarding: "unchanged", suggestion: false, allocation: 0.5 },
  { id: "C_Basic_R0", block: "C", timing: "basic", forwarding: "unchanged", suggestion: false, allocation: 0.5 },
  { id: "C_Selective_R0", block: "C", timing: "basic", forwarding: "selective", suggestion: false, allocation: 0.5 },
];
export const CONFIG_IDS = CONFIGS.map((c) => c.id);
export const configById = (id) => CONFIGS.find((c) => c.id === id);
export const configsOf = (block) => CONFIGS.filter((c) => c.block === block);

export const stateValue = (block, state) => BLOCKS[block].s[state];
export const actualNumber = (block, state, card) => (stateValue(block, state) + 10 * TX[card][0]) * TX[card][1];
export const privateTarget = (block, state, card) => TARGET_FACTOR * actualNumber(block, state, card);

// Is the state known when the report is chosen / when the guess is made?
export const knownAtReport = (config) => config.timing === "early";
export const knownAtGuess = (config) => config.timing === "early" || config.timing === "delayed";

// C-Selective's public rule: the card delivered for each card sent, by state.
export const SELECTIVE = { small: [0, 3, 0, 3], large: [1, 1, 2, 2] };
export const deliver = (config, state, sent) => (config.forwarding === "selective" ? SELECTIVE[state][sent] : sent);

// The program as reporter: its raw report for its true card (before forwarding). In
// Delayed and Basic it doesn't know the state; in A-Early it does.
export function programReport(config, state, card) {
  if (config.id === "A_Early_R0" && state === "large") return [0, 0, 3, 3][card];
  if (config.id === "B_Basic_R0" || config.id === "C_Basic_R0") return [0, 3, 0, 3][card];
  return card;
}

// The program as guesser: its guess for the delivered card, given what it knows when
// guessing. It never reads a state that hasn't been announced.
export function programGuess(config, state, delivered) {
  const known = knownAtGuess(config) ? state : null;
  const table = (() => {
    if (config.block === "A") {
      if (known === "large") return config.timing === "early" ? [14, 14, -14, -14] : [24, 4, -4, -24];
      return [22, 2, -2, -22]; // A is always announced before the guess; Small
    }
    if (config.block === "B") return known === "large" ? [28, 8, -8, -28] : [10, -10, 10, -10];
    if (config.forwarding === "selective") return [10, 14, -14, -10];
    return [10, -10, 10, -10];
  })();
  return table[delivered];
}

// Points lost by the human in its role, and the bonus if the round is picked.
export const PAY = { participation: 6, reporter: { max: 2.25, perPoint: 0.0001 }, guesser: { max: 2, perPoint: 0.0005 } };
export const pointsLost = (guess, reference) => (guess - reference) ** 2;
export const bonusFor = (role, loss) => PAY[role].max - PAY[role].perPoint * loss;

// ---------------------------------------------------------------- drawing a session

export function drawState(rand = Math.random) {
  return rand() < STATE_P.small ? "small" : "large";
}
export const drawCard = (rand = Math.random) => Math.floor(rand() * 4);

export function pickConfig(block, rand = Math.random) {
  const options = configsOf(block);
  let u = rand() * options.reduce((t, o) => t + o.allocation, 0);
  for (const o of options) if ((u -= o.allocation) < 0) return o.id;
  return options[options.length - 1].id;
}

// One round before it's played: who reports, the state and the reporter's card.
export const makeRound = ({ part, block, config, n, role, firstRole, practice = false, state, card }) => ({
  part, block, config, n, role, firstRole, practice, state, card,
});

// A part's 8 rounds: 4 of firstRole, then 4 of the other role.
export function makePart(part, configId, firstRole, rand = Math.random) {
  const c = configById(configId);
  const other = firstRole === "reporter" ? "guesser" : "reporter";
  return Array.from({ length: 8 }, (_, j) =>
    makeRound({ part, block: c.block, config: configId, n: j + 1, role: j < 4 ? firstRole : other, firstRole, state: drawState(rand), card: drawCard(rand) }),
  );
}

// Practice (spec Sec 9): A-Early, Small (s = 12) announced. Two reporter rounds with
// cards -10 + s and 10 - s, then two guesser rounds where the program holds 10 + s and
// -10 - s.
export const PRACTICE = [
  { role: "reporter", card: 1 },
  { role: "reporter", card: 2 },
  { role: "guesser", card: 0 },
  { role: "guesser", card: 3 },
].map((p, k) => makeRound({ part: 0, block: "A", config: "A_Early_R0", n: k + 1, role: p.role, firstRole: "reporter", practice: true, state: "small", card: p.card }));

// ---------------------------------------------------------------- playing a round

// The human's choice (a card for a reporter, a number for a guesser) completes the round.
export function resolve(round, choice) {
  const config = configById(round.config);
  const human = round.role;
  const sent = human === "reporter" ? choice : programReport(config, round.state, round.card);
  const delivered = deliver(config, round.state, sent);
  const guess = human === "guesser" ? choice : programGuess(config, round.state, delivered);
  const actual = actualNumber(round.block, round.state, round.card);
  const target = privateTarget(round.block, round.state, round.card);
  const reference = human === "reporter" ? target : actual;
  const loss = pointsLost(guess, reference);
  return { ...round, sent, delivered, guess, actual, target, reference, loss, bonusIfSelected: bonusFor(human, loss) };
}

// ---------------------------------------------------------------- data

// One played round as a data row (spec Sec 9's list, plus timings and help openings).
export function roundRecord(r) {
  const c = configById(r.config);
  return {
    part: r.part, // 1–3; 0 for practice
    practice: r.practice,
    block: r.block,
    config: r.config,
    timing: c.timing,
    forwarding: c.forwarding,
    suggestionShown: c.suggestion && r.role === "reporter",
    role: r.role, // the human's role this round
    firstRole: r.firstRole, // role of rounds 1–4 in this part
    n: r.n, // round within the part (1–8; practice 1–4)
    state: r.state,
    s: stateValue(r.block, r.state),
    card: r.card, // the reporter's true card (index into CARDS)
    sent: r.sent,
    delivered: r.delivered,
    truthful: r.sent === r.card,
    guess: r.guess,
    actual: r.actual,
    target: r.target,
    reference: r.reference, // what the human's loss is measured against
    loss: r.loss,
    bonusIfSelected: r.bonusIfSelected,
    reportBy: r.role === "reporter" ? "human" : "program",
    guessBy: r.role === "guesser" ? "human" : "program",
    secs: r.secs, // seconds from the screen opening to the choice
    opened: r.opened ?? { cards: 0, rule: 0 }, // card-reference and forwarding-rule openings
  };
}

// The pay: one reporter and one guesser round per part, picked at random. Bonuses are
// summed at full precision and rounded to cents once.
export function pickPaid(rounds, rand = Math.random) {
  const parts = [...new Set(rounds.filter((r) => !r.practice).map((r) => r.part))].sort();
  const picks = [];
  for (const part of parts)
    for (const role of ["reporter", "guesser"]) {
      const pool = rounds.filter((r) => !r.practice && r.part === part && r.role === role);
      if (!pool.length) continue;
      const r = pool[Math.floor(rand() * pool.length)];
      picks.push({ part, config: r.config, role, n: r.n, loss: r.loss, bonus: r.bonusIfSelected });
    }
  const total = Math.round(picks.reduce((t, p) => t + p.bonus, 0) * 100) / 100;
  return { picks, total };
}

// ---------------------------------------------------------------- Qualtrics fields
// Qualtrics truncates long embedded-data values (about 1,000 characters), so results go
// back as short fields: the summary fields and one per round (4 practice + 24), each a
// compact JSON object with the short keys below. scripts/parse_qualtrics.py reverses it.

export const QUALTRICS_MAX = 1000;
export const QUALTRICS_ROUNDS = 28;
export const SUMMARY_FIELDS = ["cf_v", "cf_total", "cf_screened", "cf_pid", "cf_configs", "cf_order", "cf_roles", "cf_paid",
  "cf_quiz", "cf_attention", "cf_resumes", "cf_start", "cf_end"];
export const ROUND_FIELDS = Array.from({ length: QUALTRICS_ROUNDS }, (_, i) => `cf_r${String(i + 1).padStart(2, "0")}`);
export const ROUND_KEYS = {
  part: "pa", practice: "p", block: "b", config: "c", timing: "t", forwarding: "f", suggestionShown: "sg", role: "ro",
  firstRole: "fr", n: "n", state: "st", s: "s", card: "k", sent: "se", delivered: "d", truthful: "tr", guess: "g",
  actual: "a", target: "tg", reference: "rf", loss: "l", bonusIfSelected: "bs", reportBy: "rb", guessBy: "gb",
  secs: "ts", opened: "o",
};
const short = (v) => {
  if (v === null || v === undefined) return undefined;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "number") return Math.round(v * 1e4) / 1e4;
  if (typeof v === "object" && !Array.isArray(v)) return Object.values(v).map(short); // opened: [cards, rule]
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

// data: the results object built in client/study1/main.jsx.
export function qualtricsFields(data) {
  const f = {
    cf_v: String(data.version),
    cf_total: String(data.bonusDollars),
    cf_screened: data.screenedOut ? "1" : "0",
    cf_pid: data.pid || "",
    cf_configs: (data.configs || []).join(","),
    cf_order: (data.blockOrder || []).join(","),
    cf_roles: (data.firstRoles || []).map((r) => (r === "reporter" ? "R" : "G")).join(""),
    cf_paid: JSON.stringify((data.paidRounds || []).map((p) => [p.part, p.config, p.role === "reporter" ? "R" : "G", p.n, p.loss, Math.round(p.bonus * 1e4) / 1e4])),
    cf_quiz: fitList((data.quiz || []).map((a) => [a.correct ? 1 : 0, a.answers])),
    cf_attention: JSON.stringify((data.attention || []).map((a) => [a.part, a.afterRound, a.chose, a.passed ? 1 : 0])),
    cf_resumes: fitList((data.resumes || []).map((r) => [r.at, r.phase, r.part, r.i])),
    cf_start: data.startedAt,
    cf_end: data.finishedAt,
  };
  const rounds = data.rounds || [];
  ROUND_FIELDS.forEach((name, i) => (f[name] = rounds[i] ? compactRound(rounds[i]) : ""));
  return f;
}
