// Empirica game callbacks for the role-separated guessing study.
import { ClassicListenersCollector } from "@empirica/core/admin/classic";
import {
  BLOCKS,
  PARTICIPATION_PAY,
  botGuess,
  botReport,
  drawState,
  forwardCard,
  makeRoundPlan,
  resolveRound,
  weightedConfig,
} from "../../shared/guessing.js";
import { roundNumbers } from "../../shared/record.js";

export const Empirica = new ClassicListenersCollector();
const privateDraws = new Map();
const keyFor = (round) => `${round.currentGame.id}:${round.get("n")}`;
const timingText = {
  early: "The aggregate state is announced before the reporter sends a message.",
  delayed: "The aggregate state is announced after the report and before the guess.",
  basic: "The aggregate state is announced only in the results.",
};

Empirica.onGameStart(({ game }) => {
  const [player] = game.players;
  if (!player) throw new Error("Guessing games require one participant per game.");

  const configurations = Object.fromEntries(Object.keys(BLOCKS).map((id) => [id, weightedConfig(id)]));
  const plan = makeRoundPlan(configurations, Math.random, player.id);
  game.set("guessingConfigs", Object.fromEntries(Object.entries(configurations).map(([id, c]) => [id, c.id])));
  game.set("startedAt", new Date().toISOString());
  game.set("roundCount", plan.length);

  plan.forEach((item, i) => {
    const n = i + 1;
    const round = game.addRound({ name: `Round ${n}`, n });
    round.set("plan", item);
    round.addStage({ name: "Decision", step: "decision", duration: 120 });
    round.addStage({ name: "Results", step: "results", duration: 60 });
  });
});

Empirica.onRoundStart(({ round }) => {
  const game = round.currentGame;
  const player = game.players[0];
  const plan = round.get("plan");
  const config = BLOCKS[plan.block].configs.find((c) => c.id === plan.config);
  const state = drawState();
  const reporterCard = Math.floor(Math.random() * 4);
  const draw = { state, reporterCard };
  privateDraws.set(keyFor(round), draw);

  const setup = {
    n: round.get("n"),
    block: plan.block,
    blockName: `Block ${plan.block}`,
    configId: config.id,
    role: plan.role,
    position: plan.position,
    timing: config.timing,
    timingText: timingText[config.timing],
    forwarding: config.forwarding,
    suggestion: config.suggestion,
    roleOrder: plan.roleOrder,
  };
  round.set("setup", setup);

  if (plan.role === "reporter") {
    player.round.set("view", {
      card: reporterCard,
      announced: config.timing === "early" ? state : null,
    });
  } else {
    const raw = botReport(config, state, reporterCard);
    player.round.set("view", {
      delivered: forwardCard(config, state, raw),
      announced: config.timing === "basic" ? null : state,
    });
  }
});

Empirica.onStageStart(({ stage }) => {
  const player = stage.currentGame.players[0];
  if (player?.get("dropped")) player.stage.set("submit", true);
});

Empirica.onStageEnded(({ stage }) => {
  const game = stage.currentGame;
  const player = game.players[0];
  const step = stage.get("step");
  trackTimeouts(player, step);
  if (step === "decision") scoreDecision(stage.round, player);
  if (step === "results" && stage.round.get("n") === game.get("roundCount")) completeGame(game, player);
});

function scoreDecision(round, player) {
  const setup = round.get("setup");
  const config = BLOCKS[setup.block].configs.find((c) => c.id === setup.configId);
  const draw = privateDraws.get(keyFor(round));
  if (!draw) throw new Error(`Missing private draw for round ${round.get("n")}`);
  const decision = player.round.get("decision") || {};
  const human = !player.get("dropped") && Boolean(decision.role);
  const guess = setup.role === "guesser" && human ? decision.guess : undefined;
  const sent = setup.role === "reporter" && human ? decision.sent : undefined;
  const resolved = resolveRound({
    blockId: setup.block,
    config,
    role: setup.role,
    state: draw.state,
    reporterCard: draw.reporterCard,
    sent: sent ?? (setup.role === "reporter" && human ? draw.reporterCard : undefined),
    guess: guess ?? (setup.role === "guesser" && !human ? BLOCKS[setup.block].actual[draw.state][draw.reporterCard] : undefined),
    human,
  });
  const record = {
    round: setup.n,
    block: setup.block,
    config: config.id,
    role: setup.role,
    rolePosition: setup.position,
    roleOrder: setup.roleOrder,
    timing: config.timing,
    forwarding: config.forwarding,
    suggestion: config.suggestion,
    state: draw.state,
    stateValue: BLOCKS[setup.block].s[draw.state],
    reporterCard: draw.reporterCard,
    actual: resolved.actual,
    reporterTarget: resolved.target,
    relevantTarget: setup.role === "reporter" ? resolved.target : resolved.actual,
    sent: resolved.sent,
    delivered: resolved.delivered,
    guess: resolved.guess,
    reportSource: resolved.reportSource,
    guessSource: resolved.guessSource,
    loss: resolved.loss,
    bonusIfSelected: resolved.bonusIfSelected,
    secDecision: Number(decision.seconds) || null,
    helpOpens: decision.help || { cards: 0, forwarding: 0 },
    dropped: Boolean(player.get("dropped")),
    practice: false,
  };
  round.set("record", record);
  player.round.set("result", {
    ...resolved,
    stateName: draw.state === "small" ? "Small" : "Large",
  });
  const records = [...(player.get("records") || []), record];
  player.set("records", records);
  privateDraws.delete(keyFor(round));
}

function completeGame(game, player) {
  const records = player.get("records") || [];
  const picks = [];
  for (const block of Object.keys(BLOCKS)) {
    for (const role of ["reporter", "guesser"]) {
      const eligible = records.filter((r) => r.block === block && r.role === role);
      const selected = eligible[Math.floor(Math.random() * eligible.length)];
      picks.push({ block, role, round: selected.round, loss: selected.loss, bonus: selected.bonusIfSelected });
    }
  }
  const total = Number((PARTICIPATION_PAY + picks.reduce((sum, p) => sum + p.bonus, 0)).toFixed(2));
  const bonus = { participation: PARTICIPATION_PAY, picks, total, dollars: total };
  player.set("bonus", bonus);
  player.set("completionData", roundNumbers({
    game: "crate-factory-guessing",
    version: 1,
    participantId: player.id,
    startedAt: game.get("startedAt"),
    finishedAt: new Date().toISOString(),
    configurations: game.get("guessingConfigs"),
    blockOrder: records.filter((r) => r.rolePosition === 1).map((r) => r.block),
    participationPay: PARTICIPATION_PAY,
    bonus,
    onboarding: player.get("onboarding") || null,
    rounds: [...(player.get("practiceRecords") || player.get("onboarding")?.practice || []), ...records],
    configDefinitions: BLOCKS,
  }));
}

function trackTimeouts(player, step) {
  if (step !== "decision") return;
  const missed = !player.round.get("decision");
  const count = missed ? (player.get("timeouts") || 0) + 1 : 0;
  player.set("timeouts", count);
  if (count >= 2) player.set("dropped", true);
}
