// A round against the programmed partner, run entirely in the browser.
// Used for every round of the 1-player study and for practice in the 2-player game.
import React, { useEffect, useState } from "react";
import {
  drawMarket,
  drawSituation,
  equivalentToTruth,
  playProgrammedPartner,
  cost,
  points,
  programmedMessage,
  suggestion,
  target,
} from "../../shared/rules.js";
import { Page, RoundHeader, scrollToTop } from "./parts";
import { Results, Send, Ship } from "./screens";

// Market and both situations are drawn fresh and independently every round.
// extra: fields to carry into the round's data (Study 1: block, config).
export function makeSoloRound(arm, n, practice, extra = {}) {
  const situation = drawSituation(arm);
  const partnerSituation = drawSituation(arm);
  const market = drawMarket(arm);
  return {
    ...extra,
    n,
    practice,
    config: arm.id,
    timing: arm.timing,
    forwarding: arm.forwarding,
    market,
    situation,
    partnerSituation,
    suggestion: suggestion(arm, situation),
    // The programmed partner's message is fixed before the player reports (spec Sec 4);
    // under Early timing it depends on the announced market.
    partnerSent: programmedMessage(arm, partnerSituation, market),
  };
}

// Plays one round: Send, Read & ship, Results. onDone(round) with every field filled in.
// initialStep and onProgress(round, step) let a caller save a round in progress and resume
// it: once a message is sent or a shipment confirmed, a refresh can't take it back.
export function SoloRound({ arm, round: start, last = false, onDone, initialStep = "send", onProgress = () => {} }) {
  const [round, setRound] = useState(start);
  const [step, setStep] = useState(initialStep);
  useEffect(scrollToTop, [step]);

  const onSend = (choice) => {
    const partner = playProgrammedPartner(arm, {
      market: round.market,
      partnerSituation: round.partnerSituation,
      sent: choice.sent,
    });
    const equivalent = equivalentToTruth(arm, round.situation, choice.sent, round.market);
    const next = { ...round, ...choice, ...partner, equivalentToTruth: equivalent };
    setRound(next);
    setStep("ship");
    onProgress(next, "ship");
  };
  const onShip = (choice) => {
    const d = target(arm, round.situation, round.market);
    const next = { ...round, ...choice, target: d, cost: cost(arm, choice.ship, d, round.partnerShip), points: points(arm, choice.ship, d, round.partnerShip) };
    setRound(next);
    setStep("results");
    onProgress(next, "results");
  };

  return (
    <>
      <RoundHeader round={round} step={step} />
      <Page>
        <div key={step} className="anim-fade-up">
          {step === "send" && <Send arm={arm} round={round} onDone={onSend} />}
          {step === "ship" && <Ship arm={arm} round={round} onDone={onShip} />}
          {step === "results" && <Results arm={arm} round={round} last={last} onNext={() => onDone(round)} />}
        </div>
      </Page>
    </>
  );
}
