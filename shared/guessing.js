// Role-separated message and number-guessing study.
export const STATES = ["small", "large"];
export const STATE_PROBABILITY = { small: 0.75, large: 0.25 };
export const CARDS = ["110 + s", "90 + s", "110 - s", "90 - s"];
export const BLOCKS = {
  A: {
    s: { small: 12, large: 16 },
    actual: { small: [122, 102, 98, 78], large: [126, 106, 94, 74] },
    target: { small: [177, 107, 93, 23], large: [191, 121, 79, 9] },
    configs: [
      { id: "A_Early_R0", timing: "early", forwarding: "unchanged", suggestion: false, allocation: 0.5 },
      { id: "A_Delayed_R0", timing: "delayed", forwarding: "unchanged", suggestion: false, allocation: 0.35 },
      { id: "A_Delayed_R1", timing: "delayed", forwarding: "unchanged", suggestion: true, allocation: 0.15 },
    ],
  },
  B: {
    s: { small: 0, large: 18 },
    actual: { small: [110, 90, 110, 90], large: [128, 108, 92, 72] },
    target: { small: [135, 65, 135, 65], large: [198, 128, 72, 2] },
    configs: [
      { id: "B_Basic_R0", timing: "basic", forwarding: "unchanged", suggestion: false, allocation: 0.5 },
      { id: "B_Delayed_R0", timing: "delayed", forwarding: "unchanged", suggestion: false, allocation: 0.5 },
    ],
  },
  C: {
    s: { small: 4, large: 14 },
    actual: { small: [114, 94, 106, 86], large: [124, 104, 96, 76] },
    target: { small: [149, 79, 121, 51], large: [184, 114, 86, 16] },
    configs: [
      { id: "C_Basic_R0", timing: "basic", forwarding: "unchanged", suggestion: false, allocation: 0.5 },
      { id: "C_Selective_R0", timing: "basic", forwarding: "selective", suggestion: false, allocation: 0.5 },
    ],
  },
};

const SELECTIVE = {
  small: [0, 3, 0, 3],
  large: [1, 1, 2, 2],
};

export const LOSS_COEFFICIENT = { reporter: 0.0001, guesser: 0.0005 };
export const PARTICIPATION_PAY = 6;
export const ROLE_BONUS_MAX = 2;

export const configFor = (id) => Object.values(BLOCKS).flatMap((b) => b.configs).find((c) => c.id === id);
export const blockFor = (blockId) => BLOCKS[blockId];
export const forwardCard = (config, state, card) =>
  config.forwarding === "selective" ? SELECTIVE[state][card] : card;
export const loss = (role, guess, target) => (guess - target) ** 2;
export const bonusForLoss = (role, value) => ROLE_BONUS_MAX - LOSS_COEFFICIENT[role] * value;

export function weightedConfig(blockId, rand = Math.random) {
  const options = BLOCKS[blockId].configs;
  let pick = rand();
  for (const c of options) {
    pick -= c.allocation;
    if (pick < 0) return c;
  }
  return options.at(-1);
}

export function botGuess(config, state, deliveredCard) {
  if (config.id.startsWith("A_")) {
    if (config.timing === "early" && state === "large") return [116, 116, 84, 84][deliveredCard];
    if (config.timing === "delayed" && state === "large") return [126, 106, 94, 74][deliveredCard];
    return [122, 102, 98, 78][deliveredCard];
  }
  if (config.id.startsWith("B_") && config.timing === "delayed" && state === "large")
    return [128, 108, 92, 72][deliveredCard];
  if (config.id === "C_Selective_R0") return [110, 114, 86, 90][deliveredCard];
  return [110, 90, 110, 90][deliveredCard];
}

export function botReport(config, state, trueCard) {
  if (config.id === "A_Early_R0" && state === "large") return [0, 0, 2, 3][trueCard];
  if (config.id === "B_Basic_R0" || config.id === "C_Basic_R0") return [0, 2, 0, 2][trueCard];
  return trueCard;
}

export function drawState(rand = Math.random) {
  return rand() < STATE_PROBABILITY.small ? "small" : "large";
}

export function makeRoundPlan(configurations, rand = Math.random, participantKey = "") {
  const order = Object.keys(BLOCKS).map((id) => ({ id, sort: rand() })).sort((a, b) => a.sort - b.sort).map((x) => x.id);
  return order.flatMap((blockId, blockIndex) => {
    const config = configurations[blockId];
    const configParity = [...`${participantKey}:${config.id}`].reduce((n, c) => n + c.charCodeAt(0), 0) % 2;
    const firstRole = configParity === 0 ? "reporter" : "guesser";
    const roleOrder = firstRole === "reporter" ? ["reporter", "guesser"] : ["guesser", "reporter"];
    return Array.from({ length: 8 }, (_, i) => ({
      block: blockId,
      config: config.id,
      position: i + 1,
      role: i < 4 ? firstRole : firstRole === "reporter" ? "guesser" : "reporter",
      roleOrder,
    }));
  });
}

export function resolveRound({ blockId, config, role, state, reporterCard, sent, guess, human }) {
  const block = BLOCKS[blockId];
  const rawReport = role === "reporter" && human ? sent : botReport(config, state, reporterCard);
  const delivered = forwardCard(config, state, rawReport);
  const actual = block.actual[state][reporterCard];
  const target = block.target[state][reporterCard];
  const finalGuess = role === "reporter" ? botGuess(config, state, delivered) : guess;
  const scoredAgainst = role === "reporter" ? target : actual;
  const pointsLost = loss(role, finalGuess, scoredAgainst);
  return {
    state,
    stateValue: block.s[state],
    reporterCard,
    actual,
    target,
    sent: rawReport,
    delivered,
    guess: finalGuess,
    humanRole: role,
    guessSource: role === "guesser" && human ? "human" : "program",
    reportSource: role === "reporter" && human ? "human" : "program",
    loss: pointsLost,
    bonusIfSelected: bonusForLoss(role, pointsLost),
  };
}
