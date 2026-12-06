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
  early: "The state is announced at the start of each round, before the reporter sends a message.",
  delayed: "The reporter sends a message before knowing the state. Then the state is announced, and the guesser chooses a number.",
  basic: "The state is not announced during the round. Both players see it only in the results, after the guess.",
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
  const label = round.practice ? "Practice · not paid" : `Part ${round.part} of ${parts}`;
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
        <p className="text-[15px] text-muted">The other player guesses your actual number. You score more the closer their guess is to your private target.</p>
      </div>
      <Card className="border-2 border-accent">
        <Label>Your secret card</Label>
        <div className="font-mono text-[28px] font-semibold text-ink">{cardName(round.card)}</div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {["small", "large"].map((st) => {
            const off = known && known !== st;
            return (
              <div key={st} className={`rounded-lg border px-3 py-2 ${known === st ? "border-2 border-ink" : "border-line"} ${off ? "opacity-35" : ""}`}>
                <div className="text-[12px] text-muted">
                  {STATE_NAME[st]}, s = {stateValue(b, st)} {known ? (known === st ? "· this round" : "") : `· ${pctOf(STATE_P[st])}`}
                </div>
                <div className="text-[14px] text-ink tabular-nums">
                  Actual number <b className="font-mono text-[17px]">{sgn(actualNumber(b, st, round.card))}</b>
                </div>
                <div className="text-[14px] text-ink tabular-nums">
                  Your target <b className="font-mono text-[17px]">{sgn(privateTarget(b, st, round.card))}</b>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-2 text-[13px] text-muted">Your private target is four times your actual number.</div>
      </Card>
      {known ? <StateLine round={round} known /> : <p className="text-[14px] text-muted">{TIMING_TEXT[config.timing]}</p>}

      <div className="space-y-3">
        <h3 className="text-[20px] font-semibold text-ink">Which card do you say you have?</h3>
        {round.practice && <Tip>You can send any of the four. Your actual number and target stay the same whatever you send.</Tip>}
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
              className={`h-16 rounded-2xl border-2 font-mono text-[22px] font-semibold transition ${
                pick === k ? "border-accent bg-accent/10 text-ink" : "border-line bg-surface text-ink hover:border-ink/40"
              }`}
            >
              {cardName(k)}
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
        <p className="text-[15px] text-muted">
          No secret card for you this round. Guess the reporter's actual number: you score more the closer you are.
        </p>
      </div>
      <div className="flex items-start gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-[20px]" aria-hidden="true">
          📨
        </div>
        <div className="rounded-2xl rounded-tl-sm border border-line bg-surface px-4 py-3">
          <div className="text-[12px] text-muted">The reporter's message{config.forwarding === "selective" ? ", as delivered" : ""}</div>
          <div className="font-mono text-[26px] font-semibold text-ink">“{cardName(delivered)}”</div>
        </div>
      </div>
      <StateLine round={round} known={known} />
      <p className="text-[14px] text-muted">{TIMING_TEXT[config.timing]}</p>
      {links}
      <div className="space-y-2">
        <label htmlFor="guess" className="block text-[20px] font-semibold text-ink">
          Your guess of the reporter's actual number
          <span className="block text-[14px] font-normal text-muted">A whole number from {GUESS_MIN} to {GUESS_MAX}</span>
        </label>
        {round.practice && <Tip>Use the card reference: it lists each card's actual number in each state.</Tip>}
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
      </div>
      <BigButton onClick={submit}>🎯 Submit guess</BigButton>
    </>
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
        <div className="text-[15px] text-muted">
          {rep ? "Their guess" : "Your guess"} <b className="font-mono text-ink">{sgn(round.guess)}</b> vs{" "}
          {rep ? "your target" : "the actual number"} <b className="font-mono text-ink">{sgn(round.reference)}</b>
        </div>
        <div className="mt-2 font-mono text-[52px] font-semibold leading-none tabular-nums text-ink anim-fade-up">
          {round.loss === 0 ? "0" : `−${round.loss}`}
        </div>
        <div className="mt-1 text-[16px] font-medium text-ink">points lost</div>
        <div className="mt-1 font-mono text-[13px] text-muted">
          ({sgn(round.guess)} − {round.reference < 0 ? `(${sgn(round.reference)})` : sgn(round.reference)})² = {round.loss}
        </div>
        <div className="mt-3 text-[15px] text-ink">
          {round.practice ? (
            "Practice round, not paid."
          ) : (
            <>
              Bonus if this round is selected: about <b className="text-up">{money(round.bonusIfSelected)}</b>
            </>
          )}
        </div>
      </div>
      <Card>
        <Row k="State" v={`${STATE_NAME[round.state]}, s = ${stateValue(b, round.state)}`} />
        <Row k={rep ? "Your card" : "Reporter's card"} v={<span className="whitespace-nowrap font-mono">{cardName(round.card)}</span>} />
        <Row k="Actual number · target" v={`${sgn(round.actual)} · ${sgn(round.target)}`} />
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
        <Row k={rep ? "Their guess" : "Your guess"} v={sgn(round.guess)} />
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
        <b>When the state is announced:</b> {TIMING_TEXT[config.timing]}
        {config.forwarding === "selective" ? ` ${RULE_TEXT}` : " Messages are delivered unchanged."}
        {config.suggestion && " On reporter rounds you'll also see an AI suggestion."}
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
        One reporter round and one guesser round of this part will be picked at random for your bonus. Both references stay
        available during the rounds.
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
            ? "You get a secret card and send a message. The other player guesses your actual number, and you lose (their guess − your target)² points."
            : "The other player has the card and sends a message. You guess its actual number, and you lose (your guess − actual number)² points."}
        </p>
      </Card>
      {!practice && <p className="text-[14px] text-muted">The part's numbers and rules stay the same.</p>}
    </Shell>
  );
}

export function Attention({ onDone }) {
  const [pick, setPick] = useState(null);
  const want = 3;
  return (
    <Shell kicker="Quick check" title={`To show you're reading, please select “${cardName(want)}” below.`}>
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

function Step({ icon, title, children }) {
  return (
    <Card>
      <div className="text-[26px]" aria-hidden="true">
        {icon}
      </div>
      <div className="mt-1 text-[16px] font-semibold text-ink">{title}</div>
      <div className="mt-1 text-[14px] leading-snug text-muted">{children}</div>
    </Card>
  );
}

export function Instructions({ parts, onDone }) {
  const [page, setPage] = useState(0);
  useEffect(() => {
    document.querySelector("[data-scroller]")?.scrollTo(0, 0);
  }, [page]);
  if (page === 0)
    return (
      <Shell kicker="How to play · 1 of 2" title="A guessing game with secret cards" button="Next" onNext={() => setPage(1)} wide>
        <p className="text-[17px] leading-relaxed text-ink">
          You play with a computer player. In each round, one of you is the <b>reporter</b> and the other is the{" "}
          <b>guesser</b>.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Step icon="🃏" title="1. The reporter gets a card">
            One of four cards: <span className="whitespace-nowrap font-mono">10 + s</span>, <span className="whitespace-nowrap font-mono">−10 + s</span>,{" "}
            <span className="whitespace-nowrap font-mono">10 − s</span>, <span className="whitespace-nowrap font-mono">−10 − s</span>. Here s is the state,
            shared by both players.
          </Step>
          <Step icon="📨" title="2. The reporter sends a message">
            It says which card it has. It doesn't have to be the true card.
          </Step>
          <Step icon="🎯" title="3. The guesser guesses">
            A whole number from {GUESS_MIN} to {GUESS_MAX}: its best guess of the reporter's actual number.
          </Step>
        </div>
        <Card>
          <div className="text-[16px] font-semibold text-ink">Actual number and private target</div>
          <p className="mt-1 text-[15px] leading-relaxed text-ink">
            The card's formula gives its <b>actual number</b>. The reporter's <b>private target is four times its actual number</b>.
            Example: if s = 12, the card <span className="whitespace-nowrap font-mono">−10 + s</span> has actual number 2 and target 8. The game
            always shows these numbers; you never need to calculate them.
          </p>
        </Card>
        <div className="grid gap-3 sm:grid-cols-2">
          <Card>
            <div className="text-[16px] font-semibold text-ink">📨 As reporter, you lose</div>
            <div className="mt-1 font-mono text-[15px] text-ink">(their guess − your target)²</div>
            <div className="mt-1 text-[14px] text-muted">You want their guess close to your private target.</div>
          </Card>
          <Card>
            <div className="text-[16px] font-semibold text-ink">🎯 As guesser, you lose</div>
            <div className="mt-1 font-mono text-[15px] text-ink">(your guess − actual number)²</div>
            <div className="mt-1 text-[14px] text-muted">You want to hit the reporter's actual number.</div>
          </Card>
        </div>
        <p className="text-[15px] leading-relaxed text-muted">
          Example: the actual number is 2, so the target is 8. If the guess is 6, the reporter loses (6 − 8)² = 4 points and the
          guesser loses (6 − 2)² = 16 points.
        </p>
      </Shell>
    );
  return (
    <Shell kicker="How to play · 2 of 2" title="Rounds and pay" button="Next" onBack={() => setPage(0)} onNext={onDone} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <Card>
          <Label>Rounds</Label>
          <p className="mt-1 text-[15px] leading-relaxed text-ink">
            {parts} parts of 8 rounds. In each part you are the reporter for 4 rounds in a row and the guesser for the other
            4. Each part has its own numbers and rules, shown before it starts.
          </p>
        </Card>
        <Card>
          <Label>Pay</Label>
          <p className="mt-1 text-[15px] leading-relaxed text-ink">
            {money(PAY.participation)} for taking part. In each part, one reporter round and one guesser round are picked at
            random (a 1-in-4 chance for each round), and you get their bonuses.
          </p>
        </Card>
      </div>
      <Card>
        <Label>Bonus for a picked round</Label>
        <ul className="mt-1 space-y-1 text-[15px] text-ink">
          <li>
            Reporter: {money(PAY.reporter.max)} − ${PAY.reporter.perPoint} × points lost (a miss of 10 costs 1¢)
          </li>
          <li>
            Guesser: {money(PAY.guesser.max)} − ${PAY.guesser.perPoint} × points lost (a miss of 10 costs 5¢)
          </li>
        </ul>
      </Card>
      <p className="text-[15px] leading-relaxed text-muted">
        First, 4 practice rounds (not paid): twice as reporter, twice as guesser, with the state announced. Then a 3-question
        check.
      </p>
    </Shell>
  );
}

// Practice rounds' numbers, shown once before they start.
export function PracticeIntro({ onDone }) {
  return (
    <Shell kicker="Practice · not paid" title="4 practice rounds" button="Start practice" onNext={onDone} wide>
      <p className="text-[16px] leading-relaxed text-ink">
        In practice the state is announced: <b>Small, s = 12</b>. Here are the cards with that state. You're the reporter for
        rounds 1–2 and the guesser for rounds 3–4.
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
