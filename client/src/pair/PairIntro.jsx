// Instructions, four free-choice practice cases, and a basic score-comprehension check.
import { usePlayer } from "@empirica/core/player/classic/react";
import React, { useState } from "react";
import { BLOCKS, CARDS, botGuess, botReport, forwardCard } from "../../../shared/guessing.js";
import { Button, H2, Kicker, P, Page } from "../../game/parts";

const cases = [
  { role: "reporter", card: 1 },
  { role: "reporter", card: 2 },
  { role: "guesser", card: 0 },
  { role: "guesser", card: 3 },
];
const practiceConfig = BLOCKS.A.configs[0];

export function PairIntro({ next }) {
  const player = usePlayer();
  const [step, setStep] = useState(-1);
  const [choice, setChoice] = useState(null);
  const [opened, setOpened] = useState({ cards: 0, forwarding: 0 });
  const [answers, setAnswers] = useState([]);
  const [practiceFeedback, setPracticeFeedback] = useState(null);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizFeedback, setQuizFeedback] = useState(null);
  const [startedAt] = useState(() => performance.now());
  const [decisionStarted, setDecisionStarted] = useState(() => performance.now());
  const quiz = [
    { prompt: "If the guess is 110 and the reporter’s target is 107, what is the reporter’s loss?", options: ["3", "9", "21"], answer: 1 },
    { prompt: "If the actual number is 106 and the guess is 110, what is the guesser’s loss?", options: ["4", "16", "40"], answer: 1 },
    { prompt: "Does a more accurate guess increase or decrease the loss?", options: ["Increase it", "Decrease it", "It has no effect"], answer: 1 },
  ];
  const current = cases[step];
  const block = BLOCKS.A;

  const finishIntro = (completedAnswers = answers) => {
    player.set("onboarding", {
      passed: true,
      quiz: completedAnswers.filter((x) => x.quiz),
      practice: completedAnswers.filter((x) => x.practice).map(({ practice, ...r }) => r),
      instructionSec: (performance.now() - startedAt) / 1000,
    });
    player.set("practiceRecords", completedAnswers.filter((x) => x.practice));
    next();
  };
  const submitPractice = () => {
    if (choice === null) return;
    const actual = block.actual.small[current.card];
    const target = block.target.small[current.card];
    const humanRole = current.role;
    const sent = humanRole === "reporter" ? choice : botReport(practiceConfig, "small", current.card);
    const delivered = forwardCard(practiceConfig, "small", sent);
    const guess = humanRole === "reporter" ? botGuess(practiceConfig, "small", delivered) : choice;
    const reference = humanRole === "reporter" ? target : actual;
    const pointsLost = (guess - reference) ** 2;
    const result = { practice: true, round: step + 1, block: "A", config: practiceConfig.id, role: humanRole, rolePosition: humanRole === "reporter" ? step + 1 : step - 1, roleOrder: ["reporter", "guesser"], state: "small", stateValue: 12, reporterCard: current.card, sent, delivered, guess, actual, reporterTarget: target, relevantTarget: humanRole === "reporter" ? target : actual, loss: pointsLost, bonusIfSelected: null, reportSource: humanRole === "reporter" ? "human" : "program", guessSource: humanRole === "reporter" ? "program" : "human", secDecision: (performance.now() - decisionStarted) / 1000, helpOpens: { ...opened } };
    const nextAnswers = [...answers, result];
    setAnswers(nextAnswers);
    setChoice(null);
    setOpened({ cards: 0, forwarding: 0 });
    setPracticeFeedback(result);
  };

  if (step === -1) return (
    <Page width="max-w-3xl">
      <div className="space-y-5">
        <Kicker>Guessing game · instructions</Kicker>
        <H2>Send a message or guess a number</H2>
        <P>There are three blocks, each with eight rounds. You will be the reporter for four rounds and the guesser for four. Your role switches after round four. In each round, a programmed player takes the other role.</P>
        <P>A reporter has one of four private cards. The card names are formulas: 110 + s, 90 + s, 110 − s, or 90 − s. The aggregate state s is shared, but the reporter sends a card claim before learning the state unless the block announces it early. Your card shows both possible actual numbers and your private target for the guess.</P>
        <P>The guesser receives the message after the mediator’s rule is applied, then enters a whole-number guess from 70 to 130. Guessers want to match the reporter’s actual number. Reporters want the guess to match their private target. A false report never changes either number.</P>
        <P>Loss is squared distance: (guess − relevant number)². A lower loss is better. A reporter’s bonus is $2 − $0.0001 × loss; a guesser’s bonus is $2 − $0.0005 × loss. There is no bonus floor. You receive $6 participation pay. At the end, one reporter round and one guesser round from each block are selected at random, giving six bonus rounds. Each experimental round has a one-in-four chance of selection within its role and block. Practice is unpaid.</P>
        <P>Aggregate state is Small with 75% probability and Large with 25%. Announcement timing varies by configuration. The block introduction explains when the state becomes known.</P>
        <Button onClick={() => { setDecisionStarted(performance.now()); setStep(0); }}>Start practice</Button>
      </div>
    </Page>
  );

  if (practiceFeedback) {
    const r = practiceFeedback;
    return <Page width="max-w-3xl"><div className="space-y-5"><Kicker>Practice result · {r.round} of 4</Kicker><H2>{r.role === "reporter" ? "Reporter score" : "Guesser score"}</H2>
      <P>The reporter’s card was {CARDS[r.reporterCard]}. The message sent was {CARDS[r.sent]}, and the mediator delivered {CARDS[r.delivered]}. The guess was {r.guess}; the actual number was {r.actual}, and the reporter’s private target was {r.reporterTarget}.</P>
      <P>{r.role === "reporter" ? `Reporter loss: (${r.guess} − ${r.reporterTarget})² = ${r.loss}.` : `Guesser loss: (${r.guess} − ${r.actual})² = ${r.loss}.`}</P>
      <Button onClick={() => { setPracticeFeedback(null); setDecisionStarted(performance.now()); if (step < cases.length - 1) setStep(step + 1); else setStep(-2); }}>Continue</Button>
    </div></Page>;
  }

  if (step >= 0) {
    const isReporter = current.role === "reporter";
    const actuals = block.actual.small[current.card];
    const large = block.actual.large[current.card];
    const targetSmall = block.target.small[current.card];
    const targetLarge = block.target.large[current.card];
    return <Page width="max-w-3xl"><div className="space-y-5">
      <Kicker>Unpaid practice · {step + 1} of 4</Kicker>
      <H2>{isReporter ? "Reporter" : "Guesser"}</H2>
      <P>Practice uses Block A, configuration A Early, with Small s = 12 announced. The guesser wants the actual number; the reporter wants the guess close to its private target.</P>
      {isReporter ? <>
        <div className="rounded-lg bg-surface p-4"><b>Your card: {CARDS[current.card]}</b><div>Actual number: {actuals} · Private target: {targetSmall}</div><div>Large outcome: actual {large} · private target {targetLarge}</div></div>
        <P>Choose any message to send.</P>
        <div className="grid gap-2 sm:grid-cols-2">{CARDS.map((name, i) => <Button key={name} onClick={() => setChoice(i)}>{choice === i ? "✓ " : ""}{name}</Button>)}</div>
      </> : <>
        <div className="rounded-lg bg-surface p-4"><b>Delivered message: {CARDS[current.card]}</b><div>Aggregate state: Small, s = 12</div></div>
        <label className="block">Your whole-number guess (70–130)<br/><input className="mt-2 h-12 w-32 rounded border border-line bg-surface px-3 font-mono text-xl" type="number" min="70" max="130" value={choice ?? ""} onChange={(e) => setChoice(e.target.value === "" ? null : Math.max(70, Math.min(130, Math.round(Number(e.target.value)))))} /></label>
      </>}
      <div className="flex flex-wrap gap-3"><button className="text-sm underline" onClick={() => setOpened((x) => ({ ...x, cards: x.cards + 1 }))}>Card reference</button>{practiceConfig.forwarding === "selective" && <button className="text-sm underline" onClick={() => setOpened((x) => ({ ...x, forwarding: x.forwarding + 1 }))}>Forwarding rule</button>}</div>
      {opened.cards > 0 && <P>{isReporter ? CARDS.map((name, i) => `${name}: Small ${block.actual.small[i]} / target ${block.target.small[i]}, Large ${block.actual.large[i]} / target ${block.target.large[i]}`).join(" · ") : CARDS.join(" · ")}</P>}
      <Button disabled={choice === null} onClick={submitPractice}>{isReporter ? "Send this message" : "Submit guess"}</Button>
    </div></Page>;
  }

  if (step === -2) {
    const last = answers.at(-1);
    return <Page width="max-w-3xl"><div className="space-y-5">
      <Kicker>Practice results</Kicker><H2>See how the score is calculated</H2>
      <P>In the last practice case, the bot reported {CARDS[last.sent]}; the mediator delivered {CARDS[last.delivered]}. The actual number was {last.actual}, and your guess was {last.guess}. The guesser’s loss was ({last.guess} − {last.actual})² = {last.loss}.</P>
      <P>The reporter cases used the reporter’s private target as the comparison number. Next, answer three basic questions about the score. You can retry any missed answer; these checks do not exclude participants.</P>
      <Button onClick={() => setStep(-3)}>Continue</Button>
    </div></Page>;
  }

  const q = quiz[quizIndex];
  return <Page width="max-w-2xl"><div className="space-y-5"><Kicker>Score check · {quizIndex + 1} of {quiz.length}</Kicker><H2>{q.prompt}</H2>
    <div className="grid gap-2">{q.options.map((x, i) => <button key={x} className="rounded border border-line bg-surface p-3 text-left" onClick={() => { if (i === q.answer) { const updated = [...answers, { quiz: quizIndex + 1, answer: i, correct: true }]; setAnswers(updated); setQuizFeedback("Correct"); setTimeout(() => { setQuizFeedback(null); if (quizIndex + 1 === quiz.length) finishIntro(updated); else setQuizIndex((v) => v + 1); }, 400); } else { setAnswers((old) => [...old, { quiz: quizIndex + 1, answer: i, correct: false }]); setQuizFeedback("That is not correct. Try again."); } }}>{x}</button>)}</div>
    {quizFeedback && <P>{quizFeedback}</P>}
  </div></Page>;
}
