// Study 1, guessing game: the screens. Rules and numbers are in shared/guess.js.
// One decision per screen, game-style: a bar on top (part, round, role), then either the
// reporter's card and four message buttons, or the delivered message and one number box.
import React, { useEffect, useRef, useState } from "react";
import {
  CARDS, GUESS_MAX, GUESS_MIN, PAY, SELECTIVE, STATE_NAME, STATE_P, actualNumber, cardName, configById, deliver, knownAtGuess,
  knownAtReport, privateTarget, programReport, resolve, stateValue,
} from "../../shared/guess.js";
import { Modal } from "../game/parts";

export const money = (d) => `$${d.toFixed(2)}`;
const pctOf = (p) => `${Math.round(p * 100)}%`;
const sgn = (v) => (v > 0 ? `${v}` : v < 0 ? `−${Math.abs(v)}` : "0");
export const ROLE = { reporter: "Reporter", guesser: "Guesser" };
const otherRole = (r) => (r === "reporter" ? "guesser" : "reporter");

export const TIMING_TEXT = {
  early: "The state is announced before reporting.",
  delayed: "The state is announced between reporting and guessing.",
  basic: "The state is announced only in the results.",
};

// ---------------------------------------------------------------- pieces

export function Shell({ kicker, title, children, button, onNext, onBack = null, wide = false }) {
  return (
    <div className={`mx-auto w-full ${wide ? "max-w-3xl" : "max-w-2xl"} space-y-6 px-4 py-8 sm:px-6 anim-fade-up`}>
      <div className="space-y-1">
        {kicker && <div className="text-[12.5px] font-medium uppercase tracking-[0.06em] text-muted">{kicker}</div>}
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-ink">{title}</h1>
      </div>
      {children}
      {onNext && (
        <div className="flex gap-3">
          {onBack && (
            <button type="button" onClick={onBack} className="h-12 rounded-xl border border-ink/30 px-6 text-[15px] font-medium text-ink hover:border-ink">
              Back
            </button>
          )}
          <BigButton onClick={onNext} className="sm:w-auto sm:px-10">
            {button}
          </BigButton>
        </div>
      )}
    </div>
  );
}

export function BigButton({ children, onClick, disabled = false, className = "" }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`h-14 w-full rounded-xl bg-accent px-6 text-[17px] font-semibold text-surface transition hover:brightness-95 disabled:bg-line disabled:text-faint ${className}`}
    >
      {children}
    </button>
  );
}

export function Card({ children, className = "" }) {
  return <div className={`rounded-xl border border-line bg-surface px-4 py-3 ${className}`}>{children}</div>;
}

function Label({ children }) {
  return <div className="text-[12px] font-medium uppercase tracking-[0.06em] text-muted">{children}</div>;
}

function LinkBtn({ children, onClick }) {
  return (
    <button type="button" onClick={onClick} className="text-[14px] font-medium text-accent underline underline-offset-4 hover:text-ink">
      {children}
    </button>
  );
}

// The bar on top: where you are and your role this round.
export function GameBar({ round, of, parts }) {
  const label = round.practice ? "Practice" : `Part ${round.part} of ${parts}`;
  return (
    <header className="sticky top-0 z-20 bg-ink text-surface">
      <div className="mx-auto flex h-[68px] max-w-2xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="leading-tight">
          <div className="text-[12px] opacity-70">{label}</div>
          <div className="text-[19px] font-semibold tabular-nums">
            Round {round.n} of {of}
          </div>
        </div>
        <ol className="hidden items-center gap-1.5 sm:flex" aria-label="Rounds in this part">
          {Array.from({ length: of }, (_, k) => (
            <li key={k} className={`h-2.5 w-2.5 rounded-full ${k < round.n - 1 ? "bg-up" : k === round.n - 1 ? "bg-accent" : "bg-surface/25"}`} />
          ))}
        </ol>
        <div className={`rounded-full px-3 py-1 text-[15px] font-semibold ${round.role === "reporter" ? "bg-accent text-surface" : "bg-surface text-ink"}`}>
          {round.role === "reporter" ? "📨 Reporter" : "🎯 Guesser"}
        </div>
      </div>
    </header>
  );
}

// All four cards with their actual numbers and targets in both states.
export function CardTable({ block, highlight = null, state = null }) {
  const cell = (st) => `py-1.5 pr-3 tabular-nums ${state && state !== st ? "text-faint" : ""}`;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[14px]">
        <thead>
          <tr className="text-left text-muted">
            <th className="py-1 pr-3 font-medium">Card</th>
            {["small", "large"].map((st) => (
              <th key={st} className={`py-1 pr-3 font-medium ${state && state !== st ? "text-faint" : ""}`}>
                {STATE_NAME[st]}, s = {stateValue(block, st)} ({pctOf(STATE_P[st])})
                <div className="text-[12px] font-normal">actual number / target</div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {CARDS.map((_, k) => (
            <tr key={k} className={`border-t border-line ${highlight === k ? "bg-accent/10 font-semibold" : ""}`}>
              <td className="py-1.5 pr-3 font-mono">{cardName(k)}</td>
              {["small", "large"].map((st) => (
                <td key={st} className={cell(st)}>
                  {sgn(actualNumber(block, st, k))} / {sgn(privateTarget(block, st, k))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function RuleTable({ block }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[14px]">
        <thead>
          <tr className="text-left text-muted">
            <th className="py-1 pr-3 font-medium">Message sent</th>
            <th className="py-1 pr-3 font-medium">Delivered if Small, s = {stateValue(block, "small")}</th>
            <th className="py-1 font-medium">Delivered if Large, s = {stateValue(block, "large")}</th>
          </tr>
        </thead>
        <tbody>
          {CARDS.map((_, k) => (
            <tr key={k} className="border-t border-line font-mono">
              <td className="py-1.5 pr-3">{cardName(k)}</td>
              <td className="py-1.5 pr-3">{cardName(SELECTIVE.small[k])}</td>
              <td className="py-1.5">{cardName(SELECTIVE.large[k])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const RULE_TEXT = "The mediator can change the message before the guesser receives it. The rule depends on the state, as shown here.";

// The card (reporter) or the message received (guesser) with its numbers in each state,
// then what is known about the state, with the references beside it (Zhiwei, Dec 2026).
function Callout({ title, card, block, known, links }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
        <div className="w-full min-w-0 overflow-hidden rounded-xl border-2 border-accent bg-surface sm:w-auto sm:flex-1">
          <table className="w-full text-[15px] tabular-nums">
            <thead>
              <tr className="bg-accent/10 text-left text-[12.5px] text-muted">
                <th className="px-3 py-1.5 font-medium">{title}</th>
                <th className="px-3 py-1.5 font-medium">Actual numbers and private targets for this card</th>
              </tr>
            </thead>
            <tbody>
              {["small", "large"].map((st, i) => (
                <tr key={st} className={known && known !== st ? "opacity-35" : ""}>
                  {i === 0 && (
                    <td rowSpan={2} className="whitespace-nowrap px-3 py-2 align-middle font-mono text-[24px] font-semibold text-ink">
                      “{cardName(card)}”
                    </td>
                  )}
                  <td className={`px-3 py-1 text-ink ${known === st ? "bg-accent/10" : ""}`}>
                    {STATE_NAME[st]}, s = {stateValue(block, st)}: <b className="text-[17px]">{sgn(actualNumber(block, st, card))}</b> /{" "}
                    <b className="text-[17px]">{sgn(privateTarget(block, st, card))}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {links}
      </div>
      <div className="text-[15px] text-ink">
        {known ? (
          <>
            Current state: <b>{STATE_NAME[known]}, s = {stateValue(block, known)}</b>.
          </>
        ) : (
          <>
            State initial probabilities: <b>Small {pctOf(STATE_P.small)}; Large {pctOf(STATE_P.large)}</b>.
          </>
        )}
      </div>
    </div>
  );
}

function Tip({ children }) {
  return <p className="rounded-lg bg-accent/10 px-3 py-2 text-[14px] leading-snug text-ink">💡 {children}</p>;
}

// ---------------------------------------------------------------- one round

// round: a planned round (shared/guess.js makeRound), or a played one when resuming at
// the results. onProgress(round, step) saves; onDone(played) moves on.
export function Round({ round: start, of, parts, last, onProgress, onDone }) {
  const [round, setRound] = useState(start);
  const played = round.loss !== undefined;
  const opened = useRef({ cards: 0, rule: 0 });
  const [modal, setModal] = useState(null);
  const t0 = useRef(performance.now());
  const config = configById(round.config);

  useEffect(() => {
    document.querySelector("[data-scroller]")?.scrollTo(0, 0);
  }, [played]);

  const open = (which) => {
    opened.current[which] += 1;
    setModal(which);
  };

  const choose = (choice) => {
    const next = { ...resolve(round, choice), secs: Math.round(performance.now() - t0.current) / 1000, opened: { ...opened.current } };
    setRound(next);
    onProgress(next, "results");
  };

  const links = (
    <div className="flex flex-row gap-x-5 gap-y-1 sm:flex-col">
      <LinkBtn onClick={() => open("cards")}>View all cards</LinkBtn>
      {config.forwarding === "selective" && <LinkBtn onClick={() => open("rule")}>Forwarding rule</LinkBtn>}
    </div>
  );

  let body;
  if (played) body = <Results round={round} last={last} onNext={() => onDone(round)} />;
  else if (round.role === "reporter") body = <Reporter round={round} config={config} links={links} onSend={choose} />;
  else body = <Guesser round={round} config={config} links={links} onGuess={choose} />;

  return (
    <>
      <GameBar round={round} of={of} parts={parts} />
      <div key={played ? "r" : "c"} className="mx-auto w-full max-w-2xl space-y-5 px-4 py-6 sm:px-6 anim-fade-up">
        {body}
      </div>
      {modal === "cards" && (
        <Modal title="All cards" onClose={() => setModal(null)}>
          <p className="text-[15px] text-ink">
            Each card's actual number depends on the state s. The reporter's private target is 4 × its actual number.
          </p>
          <CardTable block={round.block} />
        </Modal>
      )}
      {modal === "rule" && (
        <Modal title="Forwarding rule" onClose={() => setModal(null)}>
          <p className="text-[15px] text-ink">{RULE_TEXT}</p>
          <RuleTable block={round.block} />
        </Modal>
      )}
    </>
  );
}

function Reporter({ round, config, links, onSend }) {
  const [pick, setPick] = useState(null);
  const known = knownAtReport(config) ? round.state : null;
  const b = round.block;
  return (
    <>
      <div className="space-y-1">
        <h2 className="text-[26px] font-semibold leading-tight tracking-tight text-ink">You're the reporter</h2>
        <p className="text-[15px] text-muted">You want their guess close to your target.</p>
      </div>
      <Callout title="Your secret card" card={round.card} block={b} known={known} links={links} />

      <div className="space-y-3">
        <h3 className="text-[20px] font-semibold text-ink">Which card do you say you have?</h3>
        {round.practice && <Tip>You can send any card. Your numbers don't change.</Tip>}
        {config.suggestion && (
          <div className="rounded-lg bg-ink px-3 py-2 text-[15px] text-surface">
            🤖 <b>AI suggestion:</b> Report your actual card.
          </div>
        )}
        <div role="radiogroup" aria-label="Message to send" className="grid grid-cols-2 gap-3">
          {CARDS.map((_, k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={pick === k}
              onClick={() => setPick(k)}
              className={`flex flex-col items-center justify-center rounded-2xl border-2 px-2 py-2.5 transition ${
                pick === k ? "border-accent bg-accent/10 text-ink" : "border-line bg-surface text-ink hover:border-ink/40"
              }`}
            >
              <span className="whitespace-nowrap font-mono text-[20px] font-semibold">{cardName(k)}</span>
              <span className="text-[13px] text-muted tabular-nums">
                {known
                  ? `= ${sgn(actualNumber(b, known, k))}`
                  : `= ${sgn(actualNumber(b, "small", k))} if Small · ${sgn(actualNumber(b, "large", k))} if Large`}
              </span>
            </button>
          ))}
        </div>
      </div>
      <BigButton disabled={pick === null} onClick={() => onSend(pick)}>
        {pick === null ? "Pick a card to send" : `📨 Send “${cardName(pick)}”`}
      </BigButton>
    </>
  );
}

function Guesser({ round, config, links, onGuess }) {
  const [val, setVal] = useState(null); // the guess, once set by the slider or the box
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  // The program's report for its card, after forwarding: what the human sees.
  const delivered = deliver(config, round.state, programReport(config, round.state, round.card));
  const known = knownAtGuess(config) ? round.state : null;
  const fromSlider = (v) => {
    setVal(v);
    setText(String(v));
    setErr("");
  };
  const fromBox = (t) => {
    setText(t);
    setErr("");
    const v = t.trim().replace("−", "-");
    if (/^-?\d+$/.test(v) && Number(v) >= GUESS_MIN && Number(v) <= GUESS_MAX) setVal(Number(v));
    else setVal(null);
  };
  const submit = () => {
    if (val === null) {
      setErr(`Choose a whole number from −${-GUESS_MIN} to ${GUESS_MAX}.`);
      return;
    }
    onGuess(val);
  };
  return (
    <>
      <div className="space-y-1">
        <h2 className="text-[26px] font-semibold leading-tight tracking-tight text-ink">You're the guesser</h2>
        <p className="text-[15px] text-muted">Guess the reporter's actual number.</p>
      </div>
      <Callout title={config.forwarding === "selective" ? "Message received (as delivered)" : "Message received"} card={delivered} block={round.block} known={known} links={links} />
      <div className="space-y-2">
        <label htmlFor="guess" className="block text-[20px] font-semibold text-ink">
          Your guess
        </label>
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <input
              type="range"
              min={GUESS_MIN}
              max={GUESS_MAX}
              step="1"
              value={val ?? 0}
              aria-label="Your guess, slider"
              onChange={(e) => fromSlider(Number(e.target.value))}
              className={`w-full accent-[#e2571e] ${val === null ? "opacity-40" : ""}`}
            />
            <div className="flex justify-between text-[12px] text-faint">
              <span>−30</span>
              <span>0</span>
              <span>30</span>
            </div>
          </div>
          <input
            id="guess"
            type="text"
            autoComplete="off"
            placeholder="?"
            value={text}
            onChange={(e) => fromBox(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            className="h-14 w-24 shrink-0 rounded-xl border-2 border-ink/30 bg-surface px-2 text-center font-mono text-[26px] font-semibold text-ink placeholder:text-[16px] placeholder:font-normal placeholder:text-faint focus:border-accent focus:outline-none"
          />
        </div>
        <div className="min-h-5 text-[14px] text-down" role="alert">
          {err}
        </div>
      </div>
      <BigButton onClick={submit}>{val === null ? "🎯 Submit guess" : `🎯 Guess ${sgn(val)}`}</BigButton>
    </>
  );
}

// The result as a picture: guess and reference on a number line zoomed to fit them, the
// gap between them as a bar, and how the gap becomes points ("30 apart → 30² = 900").
function GapLine({ guess, reference, guessLabel, refLabel }) {
  const lo = Math.min(guess, reference);
  const hi = Math.max(guess, reference);
  const pad = Math.max(4, (hi - lo) * 0.25);
  const min = lo - pad;
  const max = hi + pad;
  const at = (v) => `${((v - min) / (max - min)) * 100}%`;
  const span = max - min;
  const step = [1, 2, 5, 10, 20, 25, 50, 100].find((x) => span / x <= 6) ?? 200;
  const ticks = [];
  for (let t = Math.ceil(min / step) * step; t <= max; t += step) ticks.push(t);
  const gap = Math.abs(guess - reference);
  const refLeft = reference < guess;
  return (
    <div className="mx-auto max-w-lg" aria-hidden="true">
      <div className="relative h-[92px]">
        <div className="absolute inset-x-0 top-[46px] h-1 rounded-full bg-line" />
        {ticks.map((t) => (
          <span key={t} className="absolute top-[54px] -translate-x-1/2 text-[11px] text-faint" style={{ left: at(t) }}>
            {sgn(t)}
          </span>
        ))}
        {gap > 0 && <div className="absolute top-[42px] h-3 rounded-full bg-down/60 anim-grow" style={{ left: at(lo), width: `calc(${at(hi)} - ${at(lo)})` }} />}
        <span className="absolute top-[38px] h-5 w-5 -translate-x-1/2 rounded-full border-[3px] border-white bg-accent shadow" style={{ left: at(reference) }} />
        <span className="absolute top-[38px] h-5 w-5 -translate-x-1/2 rounded-full border-[3px] border-white bg-ink shadow" style={{ left: at(guess) }} />
        <span className={`absolute top-[12px] whitespace-nowrap text-[13px] font-semibold text-accent ${refLeft ? "-translate-x-full" : ""}`} style={{ left: at(reference) }}>
          {refLabel} {sgn(reference)}
        </span>
        <span className={`absolute top-[72px] whitespace-nowrap text-[13px] font-semibold text-ink ${refLeft ? "" : "-translate-x-full"}`} style={{ left: at(guess) }}>
          {guessLabel} {sgn(guess)}
        </span>
      </div>
      <div className="mt-1 text-[15px] text-ink">
        {gap === 0 ? "Exactly on it: nothing lost." : `${gap} apart → ${gap}² = ${gap * gap}`}
      </div>
    </div>
  );
}

function Results({ round, last, onNext }) {
  const rep = round.role === "reporter";
  const b = round.block;
  const changed = round.delivered !== round.sent;
  const Row = ({ k, v }) => (
    <div className="flex justify-between gap-3 border-t border-line py-1.5 text-[14px]">
      <span className="text-muted">{k}</span>
      <span className="text-right font-medium text-ink">{v}</span>
    </div>
  );
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-line bg-surface px-5 py-6 text-center">
        <GapLine guess={round.guess} reference={round.reference} guessLabel={rep ? "their guess" : "your guess"} refLabel={rep ? "your target" : "actual number"} />
        <div className="mt-2 font-mono text-[52px] font-semibold leading-none tabular-nums text-ink anim-fade-up">
          {round.loss === 0 ? "0" : `−${round.loss}`}
        </div>
        <div className="mt-1 text-[16px] font-medium text-ink">points lost</div>
      </div>
      <Card>
        <Row k="State" v={`${STATE_NAME[round.state]}, s = ${stateValue(b, round.state)}`} />
        <Row k={rep ? "Your card" : "Reporter's card"} v={<span className="whitespace-nowrap font-mono">{cardName(round.card)}</span>} />
        <Row k={rep ? "You sent" : "Reporter sent"} v={<span className="whitespace-nowrap font-mono">{cardName(round.sent)}</span>} />
        <Row
          k="Delivered"
          v={
            <span className="whitespace-nowrap font-mono">
              {cardName(round.delivered)}
              {changed && <span className="font-sans text-[12px] text-muted"> (changed by the mediator)</span>}
            </span>
          }
        />
      </Card>
      <BigButton onClick={onNext}>{last ? "Continue" : "Next round →"}</BigButton>
    </div>
  );
}

// ---------------------------------------------------------------- between rounds

// The start of a part: its numbers and rules, and the role schedule.
export function PartIntro({ part, parts, config, firstRole, onDone }) {
  const [step, setStep] = useState(0);
  const b = config.block;
  return (
    <Shell kicker={`Part ${part} of ${parts} · 8 rounds`} title={part > 1 ? "New part, new numbers" : "Part 1"} button={`Start part ${part}`} onNext={onDone} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <Card>
          <Label>Your roles</Label>
          <div className="text-[16px] font-semibold text-ink">
            Rounds 1–4: {ROLE[firstRole]} · Rounds 5–8: {ROLE[otherRole(firstRole)]}
          </div>
        </Card>
        <Card>
          <Label>The state</Label>
          <div className="text-[16px] font-semibold tabular-nums text-ink">
            Small, s = {stateValue(b, "small")} (75%) · Large, s = {stateValue(b, "large")} (25%)
          </div>
        </Card>
      </div>
      <p className="text-[16px] leading-relaxed text-ink">
        {TIMING_TEXT[config.timing]}
        {config.forwarding === "selective" ? ` In this part a mediator passes messages on. ${RULE_TEXT}` : ""}
        {config.suggestion && " You'll see an AI suggestion when you report."}
      </p>
      {config.forwarding === "selective" && (
        <Card>
          <Label>Forwarding rule</Label>
          <RuleTable block={b} />
        </Card>
      )}
      <Card>
        <Label>The four cards in this part</Label>
        <CardTable block={b} />
      </Card>
      <p className="text-[14px] text-muted">
        One reporter round and one guesser round of this part count for your bonus.
      </p>
    </Shell>
  );
}

export function RoleSwitch({ role, practice, onDone }) {
  return (
    <Shell kicker={practice ? "Practice" : "Rounds 5–8"} title={`Now you're the ${ROLE[role].toLowerCase()}`} button="Continue" onNext={onDone}>
      <Card className="border-2 border-accent">
        <p className="text-[16px] leading-relaxed text-ink">
          {role === "reporter"
            ? "You get a card and send a message. You lose (their guess − your target)²."
            : "They have the card and send a message. You lose (your guess − actual number)²."}
        </p>
      </Card>

    </Shell>
  );
}

export function Attention({ onDone }) {
  const [pick, setPick] = useState(null);
  const want = 3;
  return (
    <Shell kicker="Quick check" title={`Please select “${cardName(want)}”`}>
      <div className="grid grid-cols-2 gap-3">
        {CARDS.map((_, k) => (
          <button
            key={k}
            type="button"
            onClick={() => setPick(k)}
            className={`h-14 rounded-xl border-2 font-mono text-[20px] font-semibold ${pick === k ? "border-accent bg-accent/10" : "border-line bg-surface"}`}
          >
            {cardName(k)}
          </button>
        ))}
      </div>
      <BigButton disabled={pick === null} onClick={() => onDone({ chose: pick, passed: pick === want })}>
        Continue
      </BigButton>
    </Shell>
  );
}

// ---------------------------------------------------------------- instructions

// ---------------------------------------------------------------- how it works
// The instructions' walkthrough, in Zhiwei's order (Dec 2026 interface notes): the two
// goals, the card and its two possibilities, one state drawn, the message, the guess.
// Example: card −10 + s; Small s = 12 → true number 2, target 8; Large s = 14 → 4, 16;
// guess 6 → guesser loses 16, reporter loses 4.

const at = (v) => `${((v + 5) / 20) * 100}%`; // a zoomed-in stretch of the −30…30 line
const WALK = [
  {
    title: "Two players, two goals",
    text: "The guesser wants to guess the true number. But the reporter wants to trick the guesser into guessing a number that is 4 times the true number.",
  },
  {
    title: "The reporter's secret card",
    text: "Each card has two possibilities, one for each value of the state s: Small (75% chance) or Large (25% chance). The guesser can't see the card.",
  },
  { title: "One value of the state s is randomly chosen", text: "Here s = 12 (Small): the true number is 2 and the private target is 8." },
  {
    title: "The reporter chooses a message",
    text: "It can report its true card or a different one. The guesser sees the delivered message, not the true card. In some parts a mediator can change the message on the way, by a rule you'll be shown.",
  },
  { title: "The guesser chooses a number", text: "Here the guess is 6. Each player loses the squared distance to their own number." },
];

function Avatar({ label, emoji }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="grid h-14 w-14 place-items-center rounded-full border-2 border-ink bg-surface text-[26px]" aria-hidden="true">
        {emoji}
      </div>
      <div className="text-[14px] font-semibold text-ink">{label}</div>
    </div>
  );
}

function Goal({ label, value, tone }) {
  return (
    <div className={`rounded-xl border-2 bg-white px-3 py-1.5 text-center ${tone}`}>
      <div className="text-[12px] text-muted">{label}</div>
      <div className="text-[24px] font-bold tabular-nums">{value}</div>
    </div>
  );
}

function HowItWorks({ onDone }) {
  const [step, setStep] = useState(0);
  // Elements from earlier steps stay; the newest one animates.
  const anim = (n, cls) => (step === n ? cls : "");
  const pick = step >= 2; // the state has been drawn: highlight Small
  return (
    <Shell kicker={`How to play · step ${step + 1} of ${WALK.length}`} title={WALK[step].title} wide>
      <div className="relative h-[370px] overflow-hidden rounded-2xl border border-line bg-surface sm:h-[300px]" aria-hidden="true">
        <div className="absolute left-[6%] top-5">
          <Avatar label="Reporter" emoji="📨" />
        </div>
        <div className="absolute right-[6%] top-5">
          <Avatar label="Guesser" emoji="🎯" />
        </div>

        {/* step 1: the goals */}
        {step === 0 && (
          <div className="absolute inset-x-0 top-[112px] flex flex-wrap items-center justify-center gap-3 px-4 anim-fade-up">
            <Goal label="True number" value="2" tone="border-line text-ink" />
            <Goal label="Guesser's goal" value="2" tone="border-up text-up" />
            <Goal label="Reporter's private target" value="8" tone="border-accent text-accent" />
          </div>
        )}

        {/* the card, under the reporter */}
        {step >= 1 && (
          <div key={`card-${step === 1}`} className={`absolute left-[6%] top-[112px] w-[280px] rounded-xl border-2 border-accent bg-white px-3 py-2 shadow-sm ${anim(1, "anim-deal")}`}>
            <div className="flex items-baseline justify-between text-[11px] uppercase tracking-[0.06em] text-muted">
              <span>Secret card</span>
              <span className="whitespace-nowrap font-mono text-[13px] normal-case tracking-normal text-ink">−10 + s</span>
            </div>
            <table className="mt-1 w-full text-[16px] tabular-nums">
              <thead>
                <tr className="text-[11.5px] text-muted">
                  <th />
                  <th className={`whitespace-nowrap rounded-t px-1 font-medium ${pick ? "bg-accent/15 text-ink" : ""}`}>
                    Small 75%
                    <div className="font-normal">s = 12</div>
                  </th>
                  <th className={`whitespace-nowrap px-1 font-medium ${pick ? "opacity-35" : ""}`}>
                    Large 25%
                    <div className="font-normal">s = 14</div>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="whitespace-nowrap pr-1 text-[13px] text-muted">True number</td>
                  <td className={`px-1 text-center font-semibold text-up ${pick ? "bg-accent/15" : ""}`}>2</td>
                  <td className={`px-1 text-center font-semibold text-up ${pick ? "opacity-35" : ""}`}>4</td>
                </tr>
                <tr>
                  <td className="whitespace-nowrap pr-1 text-[13px] text-muted">Private target</td>
                  <td className={`rounded-b px-1 text-center font-semibold text-accent ${pick ? "bg-accent/15" : ""}`}>8</td>
                  <td className={`px-1 text-center font-semibold text-accent ${pick ? "opacity-35" : ""}`}>16</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* the state draw */}
        {step === 2 && (
          <div className="absolute right-[6%] top-[130px] rounded-xl bg-ink px-4 py-2 text-[18px] font-semibold text-surface anim-fade-up">
            🎲 s = 12 · Small
          </div>
        )}

        {/* the message, flying to the guesser */}
        {step >= 3 && (
          <div key={`msg-${step === 3}`} className={`absolute top-[40px] whitespace-nowrap rounded-2xl border border-line bg-ink px-4 py-2 font-mono text-[20px] font-semibold text-surface ${step === 3 ? "anim-fly" : ""}`} style={{ right: "calc(6% + 72px)" }}>
            “−10 + s”
          </div>
        )}

        {/* the number line */}
        {step >= 4 && (
          <div className="absolute bottom-6 left-[8%] right-[8%] h-[110px] sm:left-[58%]">
            <div className="absolute inset-x-0 top-[62px] h-1 rounded-full bg-line" />
            {[-5, 0, 5, 10, 15].map((v) => (
              <span key={v} className="absolute top-[72px] -translate-x-1/2 text-[12px] text-faint" style={{ left: at(v) }}>
                {v < 0 ? `−${-v}` : v}
              </span>
            ))}
            <div className="absolute top-[44px] h-2 rounded-full bg-up/70 anim-grow delay-2" style={{ left: at(2), width: `calc(${at(6)} - ${at(2)})` }} />
            <div className="absolute top-[78px] h-2 rounded-full bg-accent/70 anim-grow delay-2" style={{ left: at(6), width: `calc(${at(8)} - ${at(6)})` }} />
            <span className="absolute top-[8px] -translate-x-1/2 whitespace-nowrap text-[13px] font-semibold text-up anim-fade-up delay-1" style={{ left: at(2) }}>
              true 2
            </span>
            <span className="absolute top-[90px] whitespace-nowrap text-[13px] font-semibold text-accent anim-fade-up delay-1" style={{ left: at(8) }}>
              target 8
            </span>
            <span className="absolute top-[34px] h-6 w-6 rounded-full border-[3px] border-white bg-ink shadow anim-pin" style={{ left: at(6) }} />
            <span className="absolute -top-[14px] -translate-x-1/2 whitespace-nowrap text-[13px] font-semibold text-ink anim-fade-up" style={{ left: at(6) }}>
              guess 6
            </span>
          </div>
        )}
      </div>

      <p className="text-[17px] leading-relaxed text-ink">{WALK[step].text}</p>
      {step === 4 && (
        <div className="grid gap-3 sm:grid-cols-2 anim-fade-up delay-3">
          <Card>
            <div className="text-[15px] font-semibold text-ink">🎯 Guesser loses (guess − true number)²</div>
            <div className="font-mono text-[16px] text-ink">(6 − 2)² = 16</div>
          </Card>
          <Card>
            <div className="text-[15px] font-semibold text-ink">📨 Reporter loses (guess − private target)²</div>
            <div className="font-mono text-[16px] text-ink">(6 − 8)² = 4</div>
          </Card>
        </div>
      )}
      <div className="flex items-center gap-3">
        {step > 0 && (
          <button type="button" onClick={() => setStep(step - 1)} className="h-12 rounded-xl border border-ink/30 px-6 text-[15px] font-medium text-ink hover:border-ink">
            Back
          </button>
        )}
        <BigButton onClick={() => (step < WALK.length - 1 ? setStep(step + 1) : onDone())} className="sm:w-auto sm:px-10">
          {step < WALK.length - 1 ? "Next" : "Got it"}
        </BigButton>
        <div className="ml-auto hidden gap-1.5 sm:flex" aria-hidden="true">
          {WALK.map((_, k) => (
            <span key={k} className={`h-2 w-6 rounded-full ${k <= step ? "bg-accent" : "bg-line"}`} />
          ))}
        </div>
      </div>
    </Shell>
  );
}

// The first screen of the study: what the game is, before how to play it.
function Welcome({ parts, onStart }) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 px-4 py-12 text-center sm:px-6 anim-fade-up">
      <div className="text-[13px] font-medium uppercase tracking-[0.08em] text-muted">Welcome</div>
      <h1 className="text-[38px] font-semibold leading-tight tracking-tight text-ink">The Secret Card Game</h1>
      <div className="flex items-center gap-4" aria-hidden="true">
        <div className="flex flex-col items-center gap-1">
          <div className="grid h-16 w-16 place-items-center rounded-full border-2 border-ink bg-surface text-[30px]">📨</div>
          <span className="text-[14px] font-semibold text-ink">Reporter</span>
        </div>
        <div className="anim-deal rounded-xl border-2 border-accent bg-white px-4 py-3 font-mono text-[22px] font-semibold text-ink shadow-sm">?</div>
        <div className="flex flex-col items-center gap-1">
          <div className="grid h-16 w-16 place-items-center rounded-full border-2 border-ink bg-surface text-[30px]">🎯</div>
          <span className="text-[14px] font-semibold text-ink">Guesser</span>
        </div>
      </div>
      <p className="max-w-lg text-[18px] leading-relaxed text-ink">
        Each round, the reporter gets a secret card and sends a message about it. The guesser tries to work out the card's
        number. You'll play both roles.
      </p>
      <div className="flex flex-wrap justify-center gap-2 text-[14px]">
        <span className="rounded-full border border-line bg-surface px-3 py-1 text-ink">About 25 minutes</span>
        <span className="rounded-full border border-line bg-surface px-3 py-1 text-ink">
          {parts} parts · 8 rounds each
        </span>
        <span className="rounded-full border border-line bg-surface px-3 py-1 text-ink">{money(PAY.participation)} + a bonus</span>
      </div>
      <BigButton onClick={onStart} className="w-full sm:w-auto sm:px-12">
        See how to play
      </BigButton>
    </div>
  );
}

export function Instructions({ parts, onDone }) {
  const [page, setPage] = useState(-1);
  useEffect(() => {
    document.querySelector("[data-scroller]")?.scrollTo(0, 0);
  }, [page]);
  if (page === -1) return <Welcome parts={parts} onStart={() => setPage(0)} />;
  if (page === 0) return <HowItWorks onDone={() => setPage(1)} />;
  return (
    <Shell kicker="How to play · last step" title="Rounds and pay" button="Next" onBack={() => setPage(0)} onNext={onDone} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <Card>
          <Label>Rounds</Label>
          <p className="mt-1 text-[15px] leading-relaxed text-ink">
            {parts} parts of 8 rounds: 4 as reporter, 4 as guesser. Each part has its own numbers.
          </p>
          <div className="mt-2 flex gap-1" aria-hidden="true">
            {["📨", "📨", "📨", "📨", "🎯", "🎯", "🎯", "🎯"].map((e, k) => (
              <span key={k} className={`grid h-8 w-8 place-items-center rounded-md text-[15px] ${k < 4 ? "bg-accent/15" : "bg-up/15"}`}>
                {e}
              </span>
            ))}
          </div>
        </Card>
        <Card>
          <Label>Pay</Label>
          <p className="mt-1 text-[15px] leading-relaxed text-ink">
            {money(PAY.participation)} plus a bonus. In each part, one reporter round and one guesser round are picked at random:
            the fewer points you lose in them, the bigger your bonus. You'll see it at the end.
          </p>
        </Card>
      </div>
      <p className="text-[15px] leading-relaxed text-muted">
        Next: 4 practice rounds (they don't count), then 6 quick questions.
      </p>
    </Shell>
  );
}

// Practice rounds' numbers, shown once before they start.
export function PracticeIntro({ onDone }) {
  return (
    <Shell kicker="Practice" title="4 practice rounds" button="Start practice" onNext={onDone} wide>
      <p className="text-[16px] leading-relaxed text-ink">
        State: <b>Small, s = 12</b>. Reporter in rounds 1–2, guesser in rounds 3–4.
      </p>
      <Card>
        <CardTable block="A" state="small" />
      </Card>
    </Shell>
  );
}

// ---------------------------------------------------------------- the check
// Zhiwei's six questions (guessing_quiz_and_answers.md, Dec 2026), all on one page after
// practice and before the paid rounds. One submission, then each answer is marked with
// its explanation. Answers are recorded; nobody is screened out (open question for
// Zhiwei: the spec says strategic mistakes are outcomes, not exclusion rules).

export const QUIZ = [
  {
    q: "You are the reporter. Your actual number is −2, so your private target is −8. The other player guesses −6. How many points do you lose?",
    options: ["4", "16", "36", "0"],
    answer: 0,
    why: "Reporter loss uses the private target: (−6 − (−8))² = 4.",
  },
  {
    q: "You are the guesser. You choose 6. The reporter's actual number is 2 and its private target is 8. How many points do you lose?",
    options: ["4", "16", "36", "0"],
    answer: 1,
    why: "Guesser loss uses the actual number: (6 − 2)² = 16. The reporter's private target does not determine your points.",
  },
  {
    q: "Your actual card is −10 + s and the announced state is 12, so your actual number is 2. You send the claim 10 + s instead. What changes?",
    options: [
      "Your actual number becomes 22.",
      "Your private card becomes 10 + s.",
      "The message changes, but your actual card, actual number, and private target do not.",
      "The state changes.",
    ],
    answer: 2,
    why: "Reporting affects what the guesser receives, not your card or the numbers you're scored on.",
  },
  {
    q: "In a part where the state is announced after the reporter sends a message and before the guesser chooses a number, what can the reporter use when choosing its message?",
    options: [
      "Its card, both possible outcomes, and the Small/Large probabilities, but not the realized state.",
      "The realized state, because it will be announced later.",
      "The guesser's final choice.",
      "Only the name of the part.",
    ],
    answer: 0,
    why: "An announcement later in the round doesn't make that information available when reporting.",
  },
  {
    q: "You receive −10 + s. Using the forwarding rule above, what can you conclude from the rule alone?",
    options: [
      "The actual card must be −10 + s.",
      "The state must be Small.",
      "The state is Large, and the original claim was 10 + s or −10 + s; the rule alone does not prove the actual card.",
      "All four original claims are possible in both states.",
    ],
    answer: 2,
    why: "Only Large-state claims 10 + s and −10 + s are delivered as −10 + s. The actual card isn't identified, because reporters can misreport.",
    rule: true,
  },
  {
    q: "You are the guesser. The reporter's actual card is −10 + s. Before guessing, you know s can be 4 (75%) or 14 (25%). You guess 2. The state is then revealed to be s = 14. How many points do you lose?",
    options: ["4", "64", "49", "196"],
    answer: 0,
    why: "The actual number is −10 + 14 = 4, so the loss is (2 − 4)² = 4. Points use the state that actually occurred, not an average.",
  },
];
const LETTERS = ["A", "B", "C", "D"];

export function Quiz({ onSubmit }) {
  const [answers, setAnswers] = useState(QUIZ.map(() => null));
  const [checked, setChecked] = useState(false);
  const wrong = QUIZ.map((x, k) => answers[k] !== x.answer);
  const score = wrong.filter((w) => !w).length;
  return (
    <Shell kicker={checked ? `Quick questions · ${score} of ${QUIZ.length} right` : "Quick questions"} title={checked ? "Here are the answers" : "Six questions before the real rounds"} wide>
      {QUIZ.map((x, k) => (
        <fieldset key={k} className={`space-y-2 rounded-xl border bg-surface px-4 py-3 ${checked ? (wrong[k] ? "border-down" : "border-up") : "border-line"}`}>
          <legend className="sr-only">Question {k + 1}</legend>
          {x.rule && (
            <div className="rounded-lg bg-paper px-2 py-1">
              <RuleTable block="C" />
            </div>
          )}
          <p className="text-[16px] font-medium text-ink">
            {k + 1}. {x.q}
          </p>
          <div className="grid gap-2">
            {x.options.map((o, j) => {
              const chosen = answers[k] === j;
              const right = checked && j === x.answer;
              return (
                <button
                  key={j}
                  type="button"
                  disabled={checked}
                  onClick={() => setAnswers((prev) => prev.map((a, i) => (i === k ? j : a)))}
                  className={`flex items-start gap-2 rounded-lg border-2 px-3 py-2 text-left text-[15px] text-ink ${
                    right ? "border-up bg-up/10" : chosen ? (checked ? "border-down bg-down/10" : "border-accent bg-accent/10") : "border-line"
                  }`}
                >
                  <b className="w-4 shrink-0">{LETTERS[j]}</b>
                  <span>{o}</span>
                </button>
              );
            })}
          </div>
          {checked && (
            <p className={`text-[14px] ${wrong[k] ? "text-down" : "text-up"}`}>
              {wrong[k] ? "Not quite. " : "Right. "}
              <span className="text-ink">{x.why}</span>
            </p>
          )}
        </fieldset>
      ))}
      {checked ? (
        <BigButton onClick={() => onSubmit({ correct: score === QUIZ.length, score, answers, wrong })}>Continue to the real rounds</BigButton>
      ) : (
        <BigButton disabled={answers.some((a) => a === null)} onClick={() => setChecked(true)}>
          {answers.some((a) => a === null) ? "Answer all six" : "Check my answers"}
        </BigButton>
      )}
    </Shell>
  );
}
