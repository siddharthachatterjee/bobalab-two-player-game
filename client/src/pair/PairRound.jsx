// Role-separated reporter/guesser round against the programmed player.
import { usePlayer, useRound, useStage } from "@empirica/core/player/classic/react";
import React, { useEffect, useState } from "react";
import { BLOCKS, CARDS } from "../../../shared/guessing.js";
import { Button, H1, H2, Kicker, P, Page } from "../../game/parts";

const ms = () => performance.now();
const seconds = (start) => Math.round((performance.now() - start) / 10) / 100;

export function PairRound() {
  const player = usePlayer();
  const round = useRound();
  const stage = useStage();
  const setup = round.get("setup");
  const view = player.round.get("view");
  const result = player.round.get("result");
  const [introDone, setIntroDone] = useState(false);
  const [choice, setChoice] = useState(null);
  const [guessText, setGuessText] = useState("");
  const [help, setHelp] = useState(null);
  const [helpCounts, setHelpCounts] = useState({ cards: 0, forwarding: 0 });
  const [started, setStarted] = useState(ms);
  const isReporter = setup?.role === "reporter";
  const isRoundIntro = setup && (setup.position === 1 || setup.position === 5);
  const block = BLOCKS[setup?.block];

  useEffect(() => {
    setIntroDone(false);
    setChoice(null);
    setGuessText("");
    setHelp(null);
    setHelpCounts({ cards: 0, forwarding: 0 });
    setStarted(ms());
  }, [setup?.n]);

  const openHelp = (which) => {
    setHelp(which);
    setHelpCounts((old) => ({ ...old, [which]: old[which] + 1 }));
  };
  const submit = () => {
    const value = isReporter ? choice : Number(guessText);
    if (value === null || !Number.isFinite(value)) return;
    player.round.set("decision", {
      role: setup.role,
      sent: isReporter ? value : null,
      guess: isReporter ? null : value,
      seconds: seconds(started),
      help: helpCounts,
    });
    player.stage.set("submit", true);
  };

  useEffect(() => {
    if (introDone) setStarted(ms());
  }, [introDone]);

  if (!setup || !view) return <Page><Kicker>Loading round…</Kicker></Page>;

  if (stage.get("step") === "results" && result) return <Page width="max-w-3xl"><div className="space-y-6">
    <Kicker>{setup.blockName} · Round {setup.position} · {setup.role}</Kicker>
    <H1>Round results</H1>
    <div className="grid gap-3 rounded-lg bg-surface p-5 sm:grid-cols-2">
      <div><span className="text-muted">Aggregate state</span><div className="font-semibold">{result.stateName}, s = {result.stateValue}</div></div>
      <div><span className="text-muted">Reporter’s card</span><div className="font-semibold">{CARDS[result.reporterCard]}</div></div>
      <div><span className="text-muted">Message sent</span><div className="font-semibold">{CARDS[result.sent]}</div></div>
      <div><span className="text-muted">Message delivered</span><div className="font-semibold">{CARDS[result.delivered]}</div></div>
      <div><span className="text-muted">Guess</span><div className="font-semibold">{result.guess}</div></div>
      <div><span className="text-muted">Actual number</span><div className="font-semibold">{result.actual}</div></div>
    </div>
    <div className="rounded-lg border-l-4 border-accent bg-surface p-5">
      {isReporter ? <><Kicker>Your reporter score</Kicker><P>Guess {result.guess} vs. your private target {result.target}: ({result.guess} − {result.target})² = {result.loss} points lost.</P></> : <><Kicker>Your guesser score</Kicker><P>Guess {result.guess} vs. actual number {result.actual}: ({result.guess} − {result.actual})² = {result.loss} points lost.</P></>}
      <P><b>Bonus if this round is selected: about ${result.bonusIfSelected.toFixed(4)}</b></P>
    </div>
    <Button onClick={() => { player.round.set("done", true); player.stage.set("submit", true); }}>Continue</Button>
  </div></Page>;

  if (player.stage.get("submit")) return <Page><Kicker>Waiting for the next round…</Kicker></Page>;

  if (!introDone && isRoundIntro) return <Page width="max-w-3xl"><div className="space-y-5">
    <Kicker>{setup.blockName} · Configuration {setup.configId}</Kicker>
    <H2>{setup.position === 1 ? `Block ${setup.block}: ${setup.timingText}` : `Your role is now ${setup.role}`}</H2>
    <P>{setup.timingText}. {setup.forwarding === "selective" ? "In this block the mediator can change a message before the guesser receives it, using the published state-specific rule." : "The mediator delivers the selected card label unchanged."}</P>
    <P>Both roles know what information the reporter had when sending the message. You are the <b>{setup.role}</b> for rounds {setup.position}–{setup.position + 3}.</P>
    {setup.role === "reporter" ? <P>Send one card claim. Your private target is the reference for your score. The programmed guesser chooses after receiving the delivered message.</P> : <P>Use the delivered message and any announced aggregate state to enter one whole-number guess from 70 to 130. Your loss is based on the reporter’s actual number.</P>}
    {setup.forwarding === "selective" && <div className="grid grid-cols-3 gap-2 rounded bg-surface p-4 text-sm"><b>Message sent</b><b>Small s={block.s.small}</b><b>Large s={block.s.large}</b>{CARDS.map((card, i) => <React.Fragment key={card}><span>{card}</span><span>{CARDS[[0, 3, 0, 3][i]]}</span><span>{CARDS[[1, 1, 2, 2][i]]}</span></React.Fragment>)}</div>}
    <Button onClick={() => setIntroDone(true)}>Start {setup.position === 1 ? "block" : `${setup.role} rounds`}</Button>
  </div></Page>;

  return <Page width="max-w-4xl"><div className="space-y-7">
    <Kicker>{setup.blockName} · Round {setup.position} of 8</Kicker>
    <H1>{isReporter ? "Reporter" : "Guesser"}</H1>
    {isReporter ? <>
      <div className="rounded-lg border-l-4 border-accent bg-surface p-5">
        <Kicker>Your private card · {CARDS[view.card]}</Kicker>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {(["small", "large"]).map((state) => <div key={state} className={`rounded border p-3 ${view.announced === state ? "border-accent" : "border-line"}`}><b>{state === "small" ? "Small" : "Large"} · {state === "small" ? "75%" : "25%"}</b><div>Aggregate state s = {block.s[state]}</div><div>Actual number: {block.actual[state][view.card]}</div><div>Private target: {block.target[state][view.card]}</div>{view.announced === state && <div className="mt-1 font-semibold">Realized state</div>}</div>)}
        </div>
      </div>
      {view.announced && <P>Aggregate state announced: {view.announced === "small" ? "Small" : "Large"}, s = {block.s[view.announced]}.</P>}
      {setup.suggestion && <P><b>AI suggestion: Report your actual card.</b></P>}
      <P>Your task: send one card claim. You may choose any of the four.</P>
      <div className="grid gap-3 sm:grid-cols-2">{CARDS.map((card, i) => <button key={card} className={`rounded-lg border-2 p-4 text-left ${choice === i ? "border-accent bg-surface" : "border-line"}`} onClick={() => setChoice(i)}><b>{card}</b><div className="text-sm text-muted">Small: {block.actual.small[i]} / target {block.target.small[i]}</div><div className="text-sm text-muted">Large: {block.actual.large[i]} / target {block.target.large[i]}</div></button>)}</div>
    </> : <>
      <div className="rounded-lg border-l-4 border-accent bg-surface p-5"><Kicker>Delivered from reporter</Kicker><H2>{CARDS[view.delivered]}</H2></div>
      {view.announced ? <P>Aggregate state announced: {view.announced === "small" ? "Small" : "Large"}, s = {block.s[view.announced]}.</P> : <div className="rounded bg-surface p-4"><Kicker>Aggregate state not announced</Kicker><P>Before the message: Small 75% (s = {block.s.small}), Large 25% (s = {block.s.large}). The message may contain information about the state.</P></div>}
      {setup.forwarding === "selective" && <P>Selective forwarding is possible in this block. Open the forwarding rule to see how each card is delivered under both states.</P>}
      <P>Your task: enter one whole-number guess from 70 to 130. No recommended guess is shown.</P>
      <label className="block text-sm font-medium">Your guess<input className="mt-2 block h-14 w-36 rounded-md border border-ink/30 bg-surface px-4 font-mono text-2xl" type="number" min="70" max="130" step="1" value={guessText} onChange={(e) => { const value = e.target.value; setGuessText(value === "" ? "" : String(Math.max(70, Math.min(130, Math.round(Number(value)))))); }} /></label>
      <P>Your score rewards forecast accuracy. You have no private target in the guesser role.</P>
    </>}
    <div className="flex flex-wrap items-center gap-4"><button className="text-sm underline" onClick={() => openHelp("cards")}>Card reference</button>{setup.forwarding === "selective" && <button className="text-sm underline" onClick={() => openHelp("forwarding")}>Forwarding rule</button>}<span className="flex-1"/><Button disabled={isReporter ? choice === null : guessText === "" || Number(guessText) < 70 || Number(guessText) > 130} onClick={submit}>{isReporter ? "Send message" : "Submit guess"}</Button></div>
    {help && <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4"><div className="w-full max-w-2xl space-y-4 rounded-xl bg-paper p-6 shadow-xl"><div className="flex items-center"><H2>{help === "cards" ? "Card reference" : "Selective forwarding rule"}</H2><button className="ml-auto text-xl" aria-label="Close" onClick={() => setHelp(null)}>×</button></div>{help === "cards" ? isReporter ? <div className="space-y-2">{CARDS.map((name, i) => <div className="rounded bg-surface p-3" key={name}><b>{name}</b> · Small actual {block.actual.small[i]}, target {block.target.small[i]} · Large actual {block.actual.large[i]}, target {block.target.large[i]}</div>)}</div> : <div className="space-y-2">{CARDS.map((name) => <div className="rounded bg-surface p-3" key={name}>{name}</div>)}</div> : <><P>The mediator may change the message before the guesser receives it. The rule depends on the aggregate state.</P><div className="grid grid-cols-3 gap-2 text-sm"><b>Sent</b><b>Small s={block.s.small}</b><b>Large s={block.s.large}</b>{CARDS.map((name, i) => <React.Fragment key={name}><span>{name}</span><span>{CARDS[[0, 3, 0, 3][i]]}</span><span>{CARDS[[1, 1, 2, 2][i]]}</span></React.Fragment>)}</div></>}<Button onClick={() => setHelp(null)}>Close</Button></div></div>}
  </div></Page>;
}
