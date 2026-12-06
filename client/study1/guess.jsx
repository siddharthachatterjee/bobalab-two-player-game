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
  early: "The state is announced before the message.",
  delayed: "The state is announced after the message, before the guess.",
  basic: "The state is shown only in the results.",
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

// What is known about the state right now.
function StateLine({ round, known }) {
  if (known)
    return (
      <div className="rounded-xl bg-ink px-4 py-3 text-surface anim-fade-up">
        <span className="text-[13px] opacity-75">📣 State announced: </span>
        <b className="text-[18px]">
          {STATE_NAME[round.state]}, s = {stateValue(round.block, round.state)}
        </b>
      </div>
    );
  return (
    <Card>
      <span className="text-[14px] text-muted">State not announced. Before the message: </span>
      <span className="text-[14px] font-medium tabular-nums text-ink">
        Small, s = {stateValue(round.block, "small")} ({pctOf(STATE_P.small)}) · Large, s = {stateValue(round.block, "large")} ({pctOf(STATE_P.large)})
      </span>
    </Card>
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
    <div className="flex flex-wrap gap-x-5 gap-y-1">
      <LinkBtn onClick={() => open("cards")}>Card reference</LinkBtn>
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
        <Modal title="Card reference" onClose={() => setModal(null)}>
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
      <Card className="border-2 border-accent">
        <div className="flex items-baseline justify-between">
          <Label>Your secret card</Label>
          <span className="whitespace-nowrap font-mono text-[14px] text-muted">{cardName(round.card)}</span>
        </div>
        <table className="mt-1 w-full max-w-sm text-[18px] tabular-nums">
          <thead>
            <tr className="text-[13px] text-muted">
              <th />
              {["small", "large"].map((st) => (
                <th key={st} className={`px-2 py-0.5 font-medium ${known === st ? "rounded-t bg-accent/15 text-ink" : known ? "opacity-35" : ""}`}>
                  {STATE_NAME[st]} {known ? (known === st ? "· this round" : "") : `· ${pctOf(STATE_P[st])}`}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              ["Actual number", actualNumber, "text-up"],
              ["Your target", privateTarget, "text-accent"],
            ].map(([label, f, color]) => (
              <tr key={label}>
                <td className="pr-2 text-[15px] text-muted">{label}</td>
                {["small", "large"].map((st) => (
                  <td key={st} className={`px-2 py-0.5 text-center font-semibold ${color} ${known === st ? "bg-accent/15" : known ? "opacity-35" : ""}`}>
                    {sgn(f(b, st, round.card))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-2 text-[13px] text-muted">Your target is always four times your actual number.</div>
      </Card>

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
        {links}
      </div>
      <BigButton disabled={pick === null} onClick={() => onSend(pick)}>
        {pick === null ? "Pick a card to send" : `📨 Send “${cardName(pick)}”`}
      </BigButton>
    </>
  );
}

function Guesser({ round, config, links, onGuess }) {
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  // The program's report for its card, after forwarding: what the human sees.
  const delivered = deliver(config, round.state, programReport(config, round.state, round.card));
  const value = text.trim().replace("−", "-");
  const num = /^-?\d+$/.test(value) ? Number(value) : null;
  const known = knownAtGuess(config) ? round.state : null;
  const nudge = (d) => {
    const v = Math.max(GUESS_MIN, Math.min(GUESS_MAX, (num ?? 0) + d));
    setText(String(v));
    setErr("");
  };
  const submit = () => {
    if (num === null || num < GUESS_MIN || num > GUESS_MAX) {
      setErr(`Enter a whole number from −${-GUESS_MIN} to ${GUESS_MAX}.`);
      return;
    }
    onGuess(num);
  };
  return (
    <>
      <div className="space-y-1">
        <h2 className="text-[26px] font-semibold leading-tight tracking-tight text-ink">You're the guesser</h2>
        <p className="text-[15px] text-muted">Guess the reporter's actual number.</p>
      </div>
      <div className="flex items-start gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-[20px]" aria-hidden="true">
          📨
        </div>
        <div className="rounded-2xl rounded-tl-sm border border-line bg-surface px-4 py-3">
          <div className="text-[12px] text-muted">The reporter's message{config.forwarding === "selective" ? ", as delivered" : ""}</div>
          <div className="font-mono text-[26px] font-semibold text-ink">“{cardName(delivered)}”</div>
          <div className="text-[14px] text-muted tabular-nums">
            {known
              ? `= ${sgn(actualNumber(round.block, known, delivered))}`
              : `= ${sgn(actualNumber(round.block, "small", delivered))} if Small · ${sgn(actualNumber(round.block, "large", delivered))} if Large`}
          </div>
        </div>
      </div>
      <StateLine round={round} known={known} />
      <div className="space-y-2">
        <label htmlFor="guess" className="block text-[20px] font-semibold text-ink">
          Your guess
          <span className="block text-[14px] font-normal text-muted">−30 to 30</span>
        </label>
        {round.practice && <Tip>The card reference lists each card's actual number.</Tip>}
        <div className="flex items-center gap-2">
          {[-10, -1].map((d) => (
            <button key={d} type="button" onClick={() => nudge(d)} className="h-14 w-11 shrink-0 rounded-xl border border-line bg-surface text-[15px] font-semibold text-ink hover:border-ink/40 sm:w-14 sm:text-[16px]">
              {sgn(d)}
            </button>
          ))}
          <input
            id="guess"
            type="text"
            autoComplete="off"
            placeholder="?"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setErr("");
            }}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            className="h-14 min-w-0 flex-1 rounded-xl border-2 border-ink/30 bg-surface px-4 text-center font-mono text-[26px] font-semibold text-ink placeholder:text-[16px] placeholder:font-normal placeholder:text-faint focus:border-accent focus:outline-none"
          />
          {[1, 10].map((d) => (
            <button key={d} type="button" onClick={() => nudge(d)} className="h-14 w-11 shrink-0 rounded-xl border border-line bg-surface text-[15px] font-semibold text-ink hover:border-ink/40 sm:w-14 sm:text-[16px]">
              +{d}
            </button>
          ))}
        </div>
        <div className="min-h-5 text-[14px] text-down" role="alert">
          {err}
        </div>
        {links}
      </div>
      <BigButton onClick={submit}>🎯 Submit guess</BigButton>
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
        {config.forwarding === "selective" ? ` ${RULE_TEXT}` : ""}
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
// Page 1 of the instructions: a four-step animated walkthrough of one round, with one
// caption per step. Example from the spec: s = 12, card −10 + s, actual 2, target 8,
// guess 6 → guesser loses 16, reporter loses 4.

const at = (v) => `${((v + 5) / 20) * 100}%`; // a zoomed-in stretch of the −30…30 line
const WALK = [
  { title: "The reporter gets a secret card", text: "The card has an actual number and a target. Both depend on the state, Small or Large, so the card shows both. The guesser can't see it." },
  { title: "The state picks the column", text: "This round the state is Small, so the actual number is 2. The target is always four times the actual number: 8." },
  { title: "The reporter sends a message", text: "It names a card. It doesn't have to be the true one." },
  { title: "The guesser guesses the actual number", text: "Here the guess is 6. Each player loses the squared distance to their own number." },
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

function HowItWorks({ onDone }) {
  const [step, setStep] = useState(0);
  // Elements from earlier steps stay; the newest one animates.
  const anim = (n, cls) => (step === n ? cls : "");
  return (
    <Shell kicker={`How to play · step ${step + 1} of ${WALK.length}`} title={WALK[step].title} wide>
      <div className="relative h-[370px] overflow-hidden rounded-2xl border border-line bg-surface sm:h-[300px]" aria-hidden="true">
        <div className="absolute left-[6%] top-5">
          <Avatar label="Reporter" emoji="📨" />
        </div>
        <div className="absolute right-[6%] top-5">
          <Avatar label="Guesser" emoji="🎯" />
        </div>

        {/* the card, under the reporter */}
        <div key={`card-${step === 0}`} className={`absolute left-[6%] top-[112px] w-[200px] rounded-xl border-2 border-accent bg-white px-3 py-2 shadow-sm ${anim(0, "anim-deal")}`}>
          <div className="flex items-baseline justify-between text-[11px] uppercase tracking-[0.06em] text-muted">
            <span>Secret card</span>
            <span className="whitespace-nowrap font-mono normal-case tracking-normal">−10 + s</span>
          </div>
          <table className="mt-1 w-full text-[17px] tabular-nums">
            <thead>
              <tr className="text-[12px] text-muted">
                <th />
                <th className={`rounded-t px-1 font-medium ${step >= 1 ? "bg-accent/15 text-ink" : ""}`}>Small</th>
                <th className={`px-1 font-medium ${step >= 1 ? "opacity-35" : ""}`}>Large</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="pr-1 text-muted">Actual</td>
                <td className={`px-1 text-center font-semibold text-up ${step >= 1 ? "bg-accent/15" : ""}`}>2</td>
                <td className={`px-1 text-center font-semibold text-up ${step >= 1 ? "opacity-35" : ""}`}>4</td>
              </tr>
              <tr>
                <td className="pr-1 text-muted">Target</td>
                <td className={`rounded-b px-1 text-center font-semibold text-accent ${step >= 1 ? "bg-accent/15" : ""}`}>8</td>
                <td className={`px-1 text-center font-semibold text-accent ${step >= 1 ? "opacity-35" : ""}`}>16</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* the message, flying to the guesser */}
        {step >= 2 && (
          <div key={`msg-${step === 2}`} className={`absolute top-[40px] whitespace-nowrap rounded-2xl border border-line bg-ink px-4 py-2 font-mono text-[20px] font-semibold text-surface ${step === 2 ? "anim-fly" : ""}`} style={{ right: "calc(6% + 72px)" }}>
            “−10 + s”
          </div>
        )}

        {/* the number line */}
        {step >= 3 && (
          <div className="absolute bottom-6 left-[8%] right-[8%] h-[110px] sm:left-[47%]">
            <div className="absolute inset-x-0 top-[62px] h-1 rounded-full bg-line" />
            {[-5, 0, 5, 10, 15].map((v) => (
              <span key={v} className="absolute top-[72px] -translate-x-1/2 text-[12px] text-faint" style={{ left: at(v) }}>
                {v < 0 ? `−${-v}` : v}
              </span>
            ))}
            {/* distances: guess→actual (guesser) above, guess→target (reporter) below */}
            <div className="absolute top-[44px] h-2 rounded-full bg-up/70 anim-grow delay-2" style={{ left: at(2), width: `calc(${at(6)} - ${at(2)})` }} />
            <div className="absolute top-[78px] h-2 rounded-full bg-accent/70 anim-grow delay-2" style={{ left: at(6), width: `calc(${at(8)} - ${at(6)})` }} />
            <span className="absolute top-[8px] -translate-x-1/2 whitespace-nowrap text-[13px] font-semibold text-up anim-fade-up delay-1" style={{ left: at(2) }}>
              actual 2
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
      {step === 3 && (
        <div className="grid gap-3 sm:grid-cols-2 anim-fade-up delay-3">
          <Card>
            <div className="text-[15px] font-semibold text-ink">🎯 Guesser loses (guess − actual)²</div>
            <div className="font-mono text-[16px] text-ink">(6 − 2)² = 16</div>
          </Card>
          <Card>
            <div className="text-[15px] font-semibold text-ink">📨 Reporter loses (guess − target)²</div>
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
        Next: 4 practice rounds (they don't count), then 3 quick questions.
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
// Three basic score questions (placeholders until Zhiwei's guessing_quiz_and_answers.md;
// the spec says to check actual number vs target and how a distance becomes points).

export const QUIZ = [
  { q: "A reporter's actual number is 3. What is its private target?", options: ["3", "7", "12"], answer: 2 },
  {
    q: "You're the reporter. Your actual number is 2 and your target is 8. The other player guesses 6. How many points do you lose?",
    options: ["4", "16", "36"],
    answer: 0,
  },
  {
    q: "You're the guesser. The reporter's actual number is 2. You guess 6. How many points do you lose?",
    options: ["4", "16", "36"],
    answer: 1,
  },
];

export function Quiz({ attempt, onSubmit }) {
  const [answers, setAnswers] = useState(QUIZ.map(() => null));
  const [wrong, setWrong] = useState(null);
  const submit = () => {
    const w = QUIZ.map((x, k) => answers[k] !== x.answer);
    const correct = !w.some(Boolean);
    if (!correct && attempt === 0) setWrong(w);
    onSubmit({ correct, answers, wrong: w });
  };
  return (
    <Shell kicker={`Quick check${attempt > 0 ? " · second try" : ""}`} title="Three questions before the real rounds">
      {wrong && <p className="rounded-lg bg-down/10 px-3 py-2 text-[15px] text-ink">Not quite. The questions marked below need another look; you have one more try.</p>}
      {QUIZ.map((x, k) => (
        <fieldset key={k} className={`space-y-2 rounded-xl border bg-surface px-4 py-3 ${wrong?.[k] ? "border-down" : "border-line"}`}>
          <legend className="sr-only">Question {k + 1}</legend>
          <p className="text-[16px] font-medium text-ink">
            {k + 1}. {x.q}
          </p>
          <div className="flex flex-wrap gap-2">
            {x.options.map((o, j) => (
              <button
                key={j}
                type="button"
                onClick={() => setAnswers((prev) => prev.map((a, i) => (i === k ? j : a)))}
                className={`h-11 min-w-16 rounded-full border-2 px-4 font-mono text-[16px] ${answers[k] === j ? "border-accent bg-accent/10" : "border-line"}`}
              >
                {o}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <BigButton disabled={answers.some((a) => a === null)} onClick={submit}>
        {answers.some((a) => a === null) ? "Answer all three" : "Check my answers"}
      </BigButton>
    </Shell>
  );
}
