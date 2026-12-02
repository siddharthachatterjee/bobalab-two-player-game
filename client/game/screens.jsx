// One round, from one player's point of view: send a message, read the partner's
// message and choose a shipment, see the results. Works for either plant and for a
// programmed or human partner (see ./context.js). Practice rounds add <Guide> notes.
import React, { useEffect, useRef, useState } from "react";
import {
  MARKET_NAMES,
  bestExpected,
  bonusDollars,
  clampShip,
  expectedCost,
  formatDollars,
  marketKnownAtSend,
  marketKnownAtShip,
  formatCost,
  formatCrates,
  partnerCost,
  pct,
  situationName,
  targetCost,
} from "../../shared/rules.js";
import {
  Box,
  Button,
  ForwardingModal,
  H1,
  LinkButton,
  P,
  CostModal,
  Section,
  CRATE_KEY,
  SituationCard,
  SituationsModal,
  Kicker,
  forwardingLabel,
  timingText,
} from "./parts";
import { useGame, useRoles } from "./context";

const useStartTime = () => useRef(performance.now()).current;
const secondsSince = (t) => Math.round(performance.now() - t) / 1000;
const dist = (a, b) => Number(Math.abs(a - b).toFixed(1));

// Counts how often each help modal is opened, for the data.
function useHelp() {
  const [open, setOpen] = useState(null);
  const counts = useRef({ forwarding: 0, cost: 0, situations: 0 });
  const show = (k) => {
    counts.current[k] += 1;
    setOpen(k);
  };
  return { open, show, close: () => setOpen(null), counts: counts.current };
}

function HelpModals({ arm, help }) {
  if (help.open === "forwarding") return <ForwardingModal arm={arm} onClose={help.close} />;
  if (help.open === "cost") return <CostModal arm={arm} onClose={help.close} />;
  if (help.open === "situations") return <SituationsModal arm={arm} onClose={help.close} />;
  return null;
}

function Guide({ children }) {
  return (
    <div className="flex gap-3 rounded-lg bg-ink px-5 py-4 text-[15px] leading-relaxed text-surface">
      <span className="font-mono text-[12.5px] font-medium uppercase tracking-[0.08em] text-accent pt-0.5 shrink-0">Practice</span>
      <div>{children}</div>
    </div>
  );
}

// Your local orders as a card with both targets, marked as private.
// market: the announced market, if the player knows it.
function YourSituation({ arm, situation, market = null }) {
  return (
    <div className="min-w-0 border-l-2 border-accent pl-3">
      <Kicker>Your local orders · secret</Kicker>
      <div className="mt-1">
        <SituationCard arm={arm} situation={situation} market={market} />
      </div>
    </div>
  );
}

// The market, once announced; otherwise a reminder of when it will be.
function MarketNote({ arm, round, known }) {
  if (known)
    return (
      <div className="max-w-2xl rounded-lg border-l-4 border-l-accent border border-line bg-surface px-5 py-3 text-[16px] text-ink">
        <Kicker>Demand announced</Kicker>
        <div className="mt-1">
          Demand this week is <b>{MARKET_NAMES[round.market].toLowerCase()}</b>.
        </div>
      </div>
    );
  return <p className="max-w-2xl text-[14px] text-muted">{timingText(arm)}</p>;
}

function Stat({ label, value, note, tone = "text-ink" }) {
  return (
    <div className="border-l-2 border-line pl-3">
      <div className="text-[13px] text-muted">{label}</div>
      <div className={`font-mono text-2xl font-medium tabular-nums ${tone}`}>{value}</div>
      {note && <div className="text-[12px] text-muted">{note}</div>}
    </div>
  );
}

function Footer({ children }) {
  return <div className="border-t border-line pt-6 flex flex-wrap items-center gap-x-6 gap-y-4">{children}</div>;
}

// ---------------------------------------------------------------- 1. Send

export function Send({ arm, round, onDone }) {
  const roles = useRoles();
  const [sent, setSent] = useState(null);
  const help = useHelp();
  const started = useStartTime();
  const known = marketKnownAtSend(arm);
  return (
    <div className="space-y-8">
      {round.practice && (
        <Guide>
          Your local orders and targets are private. Choose the message the dispatcher will pass to {roles.partner}. You can send
          any of the four. Your cost always uses your real targets.
        </Guide>
      )}
      <H1>Send your message.</H1>

      <YourSituation arm={arm} situation={round.situation} market={known ? round.market : null} />
      <MarketNote arm={arm} round={round} known={known} />

      <section className="max-w-2xl space-y-3">
        <Section>What will you tell {roles.partner}?</Section>
        {round.suggestion !== null && (
          <div className="rounded-lg border border-line bg-surface px-5 py-3 text-[16px] text-ink">
            <span className="font-semibold">AI suggestion:</span> Send “{situationName(arm, round.suggestion)}”
            <span className="text-muted"> (the message matching your actual local orders).</span>
          </div>
        )}
        <div role="radiogroup" aria-label="Message to send" className="grid gap-2.5 sm:grid-cols-2">
          {arm.displayOrder.map((id) => {
            const on = sent === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setSent(id)}
                className={`w-full flex items-center gap-3 rounded-lg border-2 px-4 py-3 text-left text-[15px] text-ink transition-colors ${
                  on ? "border-accent bg-surface font-semibold" : "border-line bg-transparent font-medium hover:border-ink/40"
                }`}
              >
                <span className={`grid place-items-center h-4 w-4 rounded-full border-2 ${on ? "border-ink" : "border-faint"}`}>
                  {on && <span className="h-2 w-2 rounded-full bg-ink" />}
                </span>
                <span className="flex-1">
                  <span className="block">{situationName(arm, id)}</span>
                  <span className="block text-[13px] font-normal text-muted">
                    Low {formatCrates(arm.situations[id].low)} · High {formatCrates(arm.situations[id].high)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-[13px] text-muted">
          Under each message: the targets it stands for, in a low- and a high-demand week. Sending one doesn't change your own targets.
        </p>
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          <LinkButton onClick={() => help.show("situations")}>Show all four local orders</LinkButton>
          <LinkButton onClick={() => help.show("forwarding")}>What does the dispatcher pass on?</LinkButton>
        </div>
      </section>

      <Footer>
        <span className="text-[14px] text-ink">{forwardingLabel(arm)}</span>
        <span className="flex-1" />
        <Button
          disabled={sent === null}
          onClick={() => onDone({ sent, secSend: secondsSince(started), helpSend: { ...help.counts } })}
        >
          {sent === null ? "Choose a message" : "Send selected message"}
        </Button>
        <LinkButton onClick={() => help.show("cost")}>How cost works</LinkButton>
      </Footer>
      <HelpModals arm={arm} help={help} />
    </div>
  );
}

// ---------------------------------------------------------------- 2. Read & ship

// A signed number box that accepts typing and arrow keys, clamped to [min, max].
// value may be null: the box starts empty until the player types.
const showCrates = (v) => (v === null ? "" : formatCrates(v).replace("−", "-"));
function CrateInput({ value, onChange, min, max, label }) {
  const [text, setText] = useState(showCrates(value));
  useEffect(() => {
    setText((t) => (t !== "" && Number(t) === value ? t : showCrates(value)));
  }, [value]);
  const commit = (t) => {
    const v = Number(t.replace("−", "-"));
    if (t.trim() !== "" && Number.isFinite(v)) onChange(Math.max(min, Math.min(max, Math.round(v))));
  };
  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={label}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        commit(e.target.value);
      }}
      placeholder="—"
      onBlur={() => setText(showCrates(value))}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          onChange(Math.max(min, Math.min(max, (value ?? 0) + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1))));
        }
      }}
      className="h-12 w-28 rounded-md border border-ink/30 bg-surface px-3 font-mono text-[20px] tabular-nums text-ink focus:border-accent focus:outline-none"
    />
  );
}

// A whole-number percentage box, empty until the player types.
function PercentInput({ value, onChange, label }) {
  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={label}
      value={value === null ? "" : String(value)}
      placeholder="—"
      onChange={(e) => {
        const t = e.target.value.replace(/[^0-9]/g, "");
        onChange(t === "" ? null : Math.min(100, Number(t)));
      }}
      className="h-12 w-20 rounded-md border border-ink/30 bg-surface px-3 font-mono text-[20px] tabular-nums text-ink focus:border-accent focus:outline-none"
    />
  );
}

// Expected cost for every shipment, with the current one marked. Click or drag to set it.
function CostChart({ arm, situation, guess, ship, onShip, pHigh }) {
  const W = 420;
  const H = 210;
  const pad = { l: 44, r: 22, t: 26, b: 34 };
  // Show the useful range: 90 crates either side of the cheapest shipment, widened to
  // include the current one. (The full −175…+175 range made costs near the bottom look flat.)
  const best = bestExpected(arm, situation, guess, pHigh);
  const lo = Math.max(arm.min, Math.floor(Math.min(best - 90, ship - 20) / 10) * 10);
  const hi = Math.min(arm.max, Math.ceil(Math.max(best + 90, ship + 20) / 10) * 10);
  const xs = [];
  for (let a = lo; a <= hi; a += 2) xs.push(a);
  const ys = xs.map((a) => expectedCost(arm, a, situation, guess, pHigh));
  const yLow = 0;
  const yHigh = Math.max(10, Math.ceil(Math.max(...ys) / 10) * 10);
  const X = (a) => pad.l + ((a - lo) / (hi - lo)) * (W - pad.l - pad.r);
  const Y = (v) => pad.t + (1 - (Math.min(yHigh, v) - yLow) / (yHigh - yLow)) * (H - pad.t - pad.b);
  const path = xs.map((a, i) => `${i ? "L" : "M"}${X(a).toFixed(1)},${Y(ys[i]).toFixed(1)}`).join("");
  const now = expectedCost(arm, ship, situation, guess, pHigh);
  const yTicks = [yLow, (yLow + yHigh) / 2, yHigh];
  const step = hi - lo > 120 ? 50 : 25;
  const xTicks = [];
  for (let a = Math.ceil(lo / step) * step; a <= hi; a += step) xTicks.push(a);
  const svg = useRef(null);
  const dragging = useRef(false);
  const setFromEvent = (e) => {
    const r = svg.current.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    onShip(clampShip(arm, lo + ((x - pad.l) / (W - pad.l - pad.r)) * (hi - lo)));
  };
  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${W} ${H}`}
      className="w-full select-none touch-none cursor-pointer"
      role="img"
      aria-label={`Expected cost chart. At ${formatCrates(ship)} crates you expect a cost of ${formatCost(now)}.`}
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        setFromEvent(e);
      }}
      onPointerMove={(e) => dragging.current && setFromEvent(e)}
      onPointerUp={() => (dragging.current = false)}
    >
      {yTicks.map((v) => (
        <g key={v}>
          <line x1={pad.l} x2={W - pad.r} y1={Y(v)} y2={Y(v)} stroke="#dcd6c8" strokeDasharray={v === yLow ? "" : "3 3"} />
          <text x={pad.l - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="#5e5849">
            {v}
          </text>
        </g>
      ))}
      {xTicks.map((a) => (
        <text key={a} x={X(a)} y={H - pad.b + 16} textAnchor="middle" fontSize="11" fill="#5e5849">
          {formatCrates(a)}
        </text>
      ))}
      <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="#1d1c1a" />
      <text x={(pad.l + W - pad.r) / 2} y={H - 2} textAnchor="middle" fontSize="11" fill="#5e5849">
        Your shipment
      </text>
      <path d={path} fill="none" stroke="#1d1c1a" strokeWidth="2" />
      <line x1={X(ship)} x2={X(ship)} y1={Y(now)} y2={H - pad.b} stroke="#e2571e" strokeDasharray="2 3" />
      <circle cx={X(ship)} cy={Y(now)} r="6" fill="#e2571e" />
      <text x={Math.min(W - 40, Math.max(pad.l + 30, X(ship)))} y={Math.max(14, Y(now) - 11)} textAnchor="middle" fontSize="13" fontWeight="600" fill="#1d1c1a">
        {formatCost(now)}
      </text>
    </svg>
  );
}

// Asked for the chance of a high market only where the delivered message can carry
// market information and the market isn't announced (selective forwarding).
export const asksBelief = (arm) => arm.forwarding === "selective" && !marketKnownAtShip(arm);

export function Ship({ arm, round, onDone }) {
  const roles = useRoles();
  const started = useStartTime();
  const help = useHelp();
  const [ship, setShip] = useState(0);
  const [guess, setGuess] = useState(null); // empty until the player gives a guess
  const [belief, setBelief] = useState(null); // percent, selective forwarding only
  const touched = useRef({ ship: false, guess: false, chart: 0 });
  const got = arm.situations[round.fromPartner];
  const known = marketKnownAtShip(arm);
  const askBelief = asksBelief(arm);
  const setS = (v) => {
    touched.current.ship = true;
    setShip(v);
  };
  const setG = (v) => {
    touched.current.guess = true;
    setGuess(v);
  };
  // The chance of a high market the preview uses: announced, the player's estimate, or the starting chance.
  const pHigh = known ? (round.market === "high" ? 1 : 0) : askBelief && belief !== null ? belief / 100 : arm.p;
  const estimatesDone = guess !== null && (!askBelief || belief !== null);
  const now = estimatesDone ? expectedCost(arm, ship, round.situation, guess, pHigh) : null;

  return (
    <div className="space-y-8">
      {round.practice && (
        <Guide>
          This is {roles.partner}'s message, as the dispatcher delivered it. {roles.partner} has already decided its shipment. First guess
          where {roles.partner} will ship (step 1). Then choose your own shipment (step 2): the chart shows your expected cost for each
          shipment. Lower is better.
        </Guide>
      )}
      <H1>Choose your shipment</H1>
      {known && <MarketNote arm={arm} round={round} known />}

      <div className="grid gap-8 md:grid-cols-2">
        <YourSituation arm={arm} situation={round.situation} market={known ? round.market : null} />
        <div className="min-w-0 border-l-2 border-ink pl-3">
          <Kicker>Message from the dispatcher</Kicker>
          <div className="mt-1 text-[20px] font-semibold text-ink">{got.name}</div>
          <div className="text-[14px] text-muted">
            {roles.partner}'s message, as delivered. Its targets: Low {formatCrates(got.low)} · High {formatCrates(got.high)}.
            {arm.forwarding === "selective" && " The dispatcher may have changed it, depending on this week's demand."}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
            <LinkButton onClick={() => help.show("situations")}>Show all four local orders</LinkButton>
            {arm.forwarding === "selective" && <LinkButton onClick={() => help.show("forwarding")}>Forwarding rule</LinkButton>}
          </div>
        </div>
      </div>

      <div className="grid gap-10 md:grid-cols-2 border-t border-line pt-6">
        <div className="min-w-0 space-y-6">
          <div className="space-y-3">
            <StepTitle n={1} done={estimatesDone}>
              Your estimate
            </StepTitle>
            <div className="flex flex-wrap items-center gap-4">
              <span className="text-[16px] text-ink whitespace-nowrap">Where will {roles.partner} ship?</span>
              <CrateInput value={guess} onChange={setG} min={arm.min} max={arm.max} label={`Your guess of ${roles.partner}'s shipment`} />
              <span className="text-[16px] text-ink">crates</span>
            </div>
            {askBelief && (
              <div className="flex flex-wrap items-center gap-4">
                <span className="text-[16px] text-ink whitespace-nowrap">Chance demand is high this week</span>
                <PercentInput value={belief} onChange={setBelief} label="Your estimate of the chance demand is high this week, in percent" />
                <span className="text-[16px] text-ink">%</span>
              </div>
            )}
            <div className="text-[14px] text-muted">
              {known
                ? `Demand: ${MARKET_NAMES[round.market].toLowerCase()} (announced).`
                : askBelief
                  ? `Before the messages, demand was high ${pct(arm.p)} of the time.`
                  : `Demand chances: low ${pct(1 - arm.p)} · high ${pct(arm.p)}.`}{" "}
              {CRATE_KEY}
            </div>
          </div>
          <div className="space-y-3 border-t border-line pt-5">
            <StepTitle n={2} dim={!estimatesDone}>
              Your shipment
            </StepTitle>
            <div className="flex flex-wrap items-center gap-4">
              <CrateInput value={ship} onChange={setS} min={arm.min} max={arm.max} label="Your shipment in crates" />
              <span className="text-[16px] text-ink">crates</span>
              <input
                type="range"
                min={arm.min}
                max={arm.max}
                step="1"
                value={ship}
                onChange={(e) => setS(Number(e.target.value))}
                aria-label="Your shipment slider"
                className="flex-1 min-w-48 accent-[#e2571e]"
              />
            </div>
          </div>
        </div>

        <div className="min-w-0 space-y-2">
          <div className="flex items-baseline justify-between">
            <Section>Expected cost</Section>
            {now !== null && <span className="font-mono text-[22px] font-semibold text-accent tabular-nums">{formatCost(now)}</span>}
          </div>
          {now !== null ? (
            <>
              <CostChart
                arm={arm}
                situation={round.situation}
                guess={guess}
                ship={ship}
                pHigh={pHigh}
                onShip={(v) => {
                  touched.current.chart += 1;
                  setS(v);
                }}
              />
              <p className="text-[13px] text-muted">
                Expected cost of each shipment, using{" "}
                {known ? "the announced demand" : askBelief ? "your estimate of demand" : "the demand chances"} and your guess of{" "}
                {roles.partner}'s shipment. Click the chart to pick a shipment.
              </p>
            </>
          ) : (
            <div className="grid h-48 place-items-center rounded-lg border border-dashed border-line px-6 text-center text-[15px] text-muted">
              Fill in step 1 to see the expected cost of each shipment.
            </div>
          )}
        </div>
      </div>

      <Footer>
        <Button
          disabled={!estimatesDone}
          onClick={() =>
            onDone({
              ship,
              guess,
              beliefHigh: askBelief ? belief / 100 : null,
              pHighUsed: pHigh,
              expectedCostAtShip: now,
              shipTouched: touched.current.ship,
              guessTouched: touched.current.guess,
              chartUses: touched.current.chart,
              secShip: secondsSince(started),
              helpShip: { ...help.counts },
            })
          }
        >
          {estimatesDone ? `Confirm ${formatCrates(ship)} crates` : "Fill in step 1 first"}
        </Button>
        <LinkButton onClick={() => help.show("cost")}>How cost works</LinkButton>
      </Footer>
      <HelpModals arm={arm} help={help} />
    </div>
  );
}

// A numbered step heading on the Read & ship page.
function StepTitle({ n, children, done = false, dim = false }) {
  return (
    <div className={`flex items-center gap-2.5 ${dim ? "opacity-60" : ""}`}>
      <span
        className={`grid h-6 w-6 place-items-center rounded-full text-[13px] font-semibold ${
          done ? "bg-ink text-surface" : "border-2 border-ink text-ink"
        }`}
      >
        {done ? "✓" : n}
      </span>
      <span className="text-[16px] font-semibold text-ink">{children}</span>
    </div>
  );
}

// ---------------------------------------------------------------- 3. Results

// A number line with your target, your shipment and the partner's. Marks at the same
// value share one label; labels close together go on different rows so they never overlap.
function ResultLine({ target, ship, partner }) {
  const roles = useRoles();
  const vals = [target, ship, partner];
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  const span = Math.max(20, hi - lo);
  lo -= span * 0.15;
  hi += span * 0.15;
  const pos = (v) => ((v - lo) / (hi - lo)) * 100;

  const marks = [
    { v: target, label: `Your target ${formatCrates(target)}`, cls: "border-ink bg-paper", text: "text-ink" },
    { v: partner, label: `${roles.partner} ${formatCrates(partner, 1)}`, cls: "border-ink bg-ink", text: "text-ink" },
    { v: ship, label: `You ${formatCrates(ship)}`, cls: "border-accent bg-accent", text: "text-accent font-semibold" },
  ];
  // Merge marks at (nearly) the same spot.
  const groups = [];
  for (const m of [...marks].sort((a, b) => a.v - b.v)) {
    const g = groups.find((g) => Math.abs(pos(g.v) - pos(m.v)) < 1.5);
    if (g) g.items.push(m);
    else groups.push({ v: m.v, items: [m] });
  }
  // Rows: below, above, then further below/above. A label goes on the first row whose last
  // label is far enough away.
  const ROWS = ["top-6", "bottom-6", "top-12", "bottom-12"];
  const lastInRow = ROWS.map(() => -Infinity);
  for (const g of groups) {
    const prefer = g.items.some((m) => m.v === ship) ? [0, 2, 1, 3] : [1, 3, 0, 2];
    const r = prefer.find((k) => pos(g.v) - lastInRow[k] > 24) ?? prefer[0];
    lastInRow[r] = pos(g.v);
    g.row = ROWS[r];
  }
  return (
    <div className="relative mx-10 my-16 h-px bg-ink" aria-hidden="true">
      {groups.map((g) => (
        <div key={g.v} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center" style={{ left: `${pos(g.v)}%` }}>
          <span className={`absolute ${g.row} whitespace-nowrap text-[14px]`}>
            {g.items.map((m, k) => (
              <span key={k} className={m.text}>
                {k > 0 && <span className="text-muted"> = </span>}
                {m.label}
              </span>
            ))}
          </span>
          <span className={`h-4 w-4 rounded-full border-2 ${g.items.find((m) => m.v === ship)?.cls ?? g.items[0].cls}`} />
        </div>
      ))}
    </div>
  );
}

export function Results({ arm, round, last, onNext }) {
  const { roles, session } = useGame();
  const help = useHelp();
  const costT = targetCost(arm, round.ship, round.target);
  const costS = partnerCost(arm, round.ship, round.partnerShip);
  const changedToPartner = round.toPartner !== round.sent;
  const changedFromPartner = round.fromPartner !== round.partnerSent;
  const n = (id) => situationName(arm, id);
  return (
    <div className="space-y-10">
      {round.practice && (
        <Guide>
          Here's how the week went. Your cost comes from how far you shipped from your real target (for the actual demand)
          and from {roles.partner}'s shipment. A lower cost means a higher bonus.
        </Guide>
      )}
      <div>
        <Kicker>{round.practice ? "Practice round · not paid" : `Round ${round.n}`}</Kicker>
        <h2 className="mt-1 text-[28px] font-semibold tracking-tight text-ink">
          Bonus if this round is selected:{" "}
          <span className="font-mono text-accent tabular-nums">{formatDollars(bonusDollars(session.pay, round.cost))}</span>
        </h2>
        <div className="mt-1 text-[17px] text-ink">
          Your cost: <span className="font-mono font-semibold tabular-nums">{formatCost(round.cost)}</span>
          <span className="text-muted">
            {" "}
            · bonus = {formatDollars(session.pay.max)} − {Math.round(session.pay.perCost * 100)}¢ × cost, never below $0
          </span>
          {round.practice && <span className="text-muted"> · practice rounds are not paid</span>}
        </div>
        <div className="mt-2 text-[16px] text-ink">
          Demand this week was <b>{MARKET_NAMES[round.market].toLowerCase()}</b>.
        </div>
      </div>

      <div className="grid max-w-2xl grid-cols-3 gap-4">
        <Stat label="Your target" value={formatCrates(round.target)} note={`${n(round.situation)}, ${round.market} demand`} />
        <Stat label="You shipped" value={formatCrates(round.ship)} note={`${dist(round.ship, round.target)} from your target`} tone="text-accent" />
        <Stat label={`${roles.partner} shipped`} value={formatCrates(round.partnerShip, 1)} note={`${dist(round.ship, round.partnerShip)} from you`} />
      </div>

      <div className="px-2">
        <ResultLine target={round.target} ship={round.ship} partner={round.partnerShip} />
      </div>

      <div className="grid gap-10 md:grid-cols-2">
        <div className="space-y-3">
          <Section>How your cost was calculated</Section>
          <dl className="font-mono text-[14px] text-ink tabular-nums">
            <Row label={`${dist(round.ship, round.target)} crates from your target`} value={formatCost(costT)} />
            <Row label={`${dist(round.ship, round.partnerShip)} crates from ${roles.partner}`} value={`+ ${formatCost(costS)}`} />
            <div className="mt-2 flex justify-between border-t border-line pt-2 font-semibold">
              <dt>Cost</dt>
              <dd>{formatCost(round.cost)}</dd>
            </div>
          </dl>
          <p className="text-[13px] text-muted">
            Your target: {n(round.situation)} in a {round.market}-demand week = {formatCrates(round.target)}.
          </p>
        </div>
        <div className="space-y-3">
          <Section>Messages this round</Section>
          <div className="space-y-2 text-[15px] text-ink">
            <div>
              You sent: <b>{n(round.sent)}</b>
              {changedToPartner && (
                <>
                  {" "}
                  → {roles.partner} received: <b>{n(round.toPartner)}</b>
                </>
              )}
            </div>
            <div>
              {roles.partner} sent: <b>{n(round.partnerSent)}</b>
              {changedFromPartner && (
                <>
                  {" "}
                  → You received: <b>{n(round.fromPartner)}</b>
                </>
              )}
            </div>
          </div>
          <P>
            {changedToPartner || changedFromPartner
              ? "The dispatcher changed a message this week, following its rule."
              : "The dispatcher passed both messages on unchanged."}
          </P>
        </div>
      </div>

      <Footer>
        <LinkButton onClick={() => help.show("cost")}>How cost works</LinkButton>
        <span className="flex-1" />
        <Button onClick={onNext}>{last ? "Continue" : "Next round"}</Button>
      </Footer>
      <HelpModals arm={arm} help={help} />
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between py-1">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
