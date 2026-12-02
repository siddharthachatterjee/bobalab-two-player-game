// Shared pieces of the Study 1 screens: layout, the situations table, the
// forwarding rule and points modals, and the round header.
import React, { useEffect, useRef } from "react";
import { RoleIcon } from "../src/components/Icons";
import { useGame, useRoles } from "./context";
import { MARKETS, formatCoef, formatCost, formatCrates, partnerCost, pct, situationName, targetCost } from "../../shared/rules.js";

// ---------------------------------------------------------------- timing and wording

// When this arm announces the market, as one sentence for the rule screen and reminders.
export function timingText(arm, roles) {
  if (arm.timing === "early") return "In this part, you will learn this week's actual demand before you send your message.";
  if (arm.timing === "delayed")
    return `In this part, you will learn this week's actual demand after both plants send their messages, but before you choose your shipment.`;
  return "In this part, you will learn this week's actual demand only on the results page, after you choose your shipment.";
}

// A target or shipment, written the same way everywhere: "+45 crates", "−25 crates".
// + means more than normal, − fewer (CRATE_KEY says so wherever numbers are entered).
export function describeTarget(v) {
  return v === 0 ? "0 crates (normal)" : `${formatCrates(v)} crates`;
}
export const CRATE_KEY = "+ means more crates than normal, − means fewer.";

// Your local orders as a card: the name, then one box per kind of week with its target.
// market: the announced demand, if known (its box is tagged "this week", the other fades).
export function SituationCard({ arm, situation, market = null }) {
  const s = arm.situations[situation];
  const box = (m) => {
    const on = market === m;
    const off = market && !on;
    const v = m === "low" ? s.low : s.high;
    return (
      <div
        key={m}
        className={`min-w-0 rounded-lg border px-3 py-2 ${on ? "border-accent bg-surface" : "border-line"} ${off ? "opacity-45" : ""}`}
      >
        <div className="flex flex-wrap items-center gap-x-2 text-[13px] text-muted">
          <span>
            {DEMAND[m]} week{market ? "" : ` (${pct(m === "high" ? arm.p : 1 - arm.p)})`}
          </span>
          {on && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-surface">this week</span>}
        </div>
        <div className="font-mono text-[20px] font-semibold tabular-nums text-ink">{formatCrates(v)}</div>
        <div className="text-[13px] text-muted">{v === 0 ? "normal amount" : `${Math.abs(v)} ${v > 0 ? "more" : "fewer"} crates`}</div>
      </div>
    );
  };
  return (
    <div className="min-w-0">
      <div className="text-[18px] font-semibold text-ink">{s.name}</div>
      <div className="mt-1.5 grid max-w-md grid-cols-2 gap-2">
        {box("low")}
        {box("high")}
      </div>
    </div>
  );
}

// The story's words for the market (see the README: demand at the shared warehouse).
export const DEMAND = { low: "Low-demand", high: "High-demand" };
export const demandWord = (m) => (m === "high" ? "high" : "low");

// ---------------------------------------------------------------- layout

// Scrolls the app's scrolling container (marked data-scroller) back to the top.
export function scrollToTop() {
  document.querySelector("[data-scroller]")?.scrollTo(0, 0);
}

export function Page({ children, width = "max-w-4xl" }) {
  return <div className={`w-full ${width} mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-10 anim-fade-up`}>{children}</div>;
}

export function H1({ children }) {
  return <h1 className="text-[28px] font-semibold tracking-tight text-ink leading-tight">{children}</h1>;
}

export function H2({ children, className = "" }) {
  return <h2 className={`text-[28px] font-semibold tracking-tight text-ink ${className}`}>{children}</h2>;
}

// A small label above a block (mono, uppercase).
export function Section({ children, className = "" }) {
  return (
    <h3 className={`font-mono text-[12.5px] font-medium uppercase tracking-[0.08em] text-muted ${className}`}>{children}</h3>
  );
}

export function Kicker({ children }) {
  return <div className="font-mono text-[12.5px] font-medium uppercase tracking-[0.08em] text-muted">{children}</div>;
}

export function P({ children, className = "", strong = false }) {
  return (
    <p className={`max-w-2xl text-[15px] leading-relaxed ${strong ? "text-ink" : "text-muted"} ${className}`}>{children}</p>
  );
}

export function Box({ label, children, tone = "plain" }) {
  const look = tone === "warm" ? "border-l-4 border-l-accent border-line bg-surface" : "border-line bg-surface";
  return (
    <div className={`max-w-2xl rounded-lg border px-5 py-4 ${look}`}>
      {label && <Kicker>{label}</Kicker>}
      <div className={`${label ? "mt-2" : ""} text-[15px] leading-relaxed text-ink`}>{children}</div>
    </div>
  );
}

export function Button({ children, onClick, disabled = false, kind = "primary", className = "" }) {
  const look =
    kind === "primary"
      ? "bg-ink text-surface hover:bg-accent disabled:bg-line disabled:text-faint"
      : "bg-transparent border border-ink/30 text-ink hover:border-ink";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`h-12 px-8 rounded-full text-[15px] font-medium transition-colors disabled:cursor-not-allowed ${look} ${className}`}
    >
      {children}
    </button>
  );
}

// An underlined text link that opens something.
export function LinkButton({ children, onClick }) {
  return (
    <button type="button" onClick={onClick} className="text-[14px] text-muted underline underline-offset-4 hover:text-ink">
      {children}
    </button>
  );
}

export function Progress({ at, of }) {
  return (
    <div className="flex gap-1.5" aria-hidden="true">
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className={`h-1 flex-1 rounded-full ${i <= at ? "bg-accent" : "bg-line"}`} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- header

export function TopBar({ children, right = null }) {
  return (
    <header className="border-b border-line">
      <div className="mx-auto max-w-4xl h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-[14px] text-ink">
          <RoleIcon size={18} />
          {children}
        </div>
        {right}
      </div>
    </header>
  );
}

const STEPS = { send: "Send", ship: "Read & ship", results: "Results" };

export function RoundHeader({ round, step }) {
  const { session, roles } = useGame();
  const where = round.practice
    ? `Practice ${round.n} of ${session.practice}`
    : session.blocks > 1
      ? `Part ${round.block} of ${session.blocks} · Round ${round.n} of ${session.paid}`
      : `Round ${round.n} of ${session.paid}`;
  const keys = Object.keys(STEPS);
  const at = keys.indexOf(step);
  return (
    <TopBar
      right={
        <ol className="flex items-center gap-1 text-[13px]">
          {keys.map((k, i) => (
            <li key={k} className="flex items-center gap-1">
              {i > 0 && <span className="hidden sm:block w-4 h-px bg-line" />}
              <span
                className={`rounded-full px-2.5 py-0.5 whitespace-nowrap ${
                  i === at ? "bg-ink text-surface" : at > i ? "text-ink" : "text-faint"
                }`}
              >
                {i + 1}
                <span className={i === at ? "" : "hidden sm:inline"}>. {STEPS[k]}</span>
              </span>
            </li>
          ))}
        </ol>
      }
    >
      <span className="font-medium">{roles.youPlant}</span>
      <span className="text-faint">·</span>
      <span className="font-medium">{where}</span>
      {round.practice && <span className="hidden sm:inline text-muted">· not paid</span>}
    </TopBar>
  );
}

// ---------------------------------------------------------------- situations

export function Targets({ arm, situation, className = "" }) {
  const s = arm.situations[situation];
  return (
    <span className={className}>
      <span className="whitespace-nowrap">
        Low demand {formatCrates(s.low)} ({pct(1 - arm.p)})
      </span>
      <span className="text-line mx-2">|</span>
      <span className="whitespace-nowrap">
        High demand {formatCrates(s.high)} ({pct(arm.p)})
      </span>
    </span>
  );
}

// All four situations with targets and probabilities, in display order.
// highlight: a situation id to tint.
export function SituationTable({ arm, highlight = null }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[15px]">
        <thead>
          <tr className="text-left text-[13px] text-muted">
            <th className="px-3 sm:px-4 py-2 font-medium">Local orders</th>
            <th className="px-3 sm:px-4 py-2 font-medium">
              <span className="hidden sm:inline">Target, </span>low demand ({pct(1 - arm.p)})
            </th>
            <th className="px-3 sm:px-4 py-2 font-medium">
              <span className="hidden sm:inline">Target, </span>high demand ({pct(arm.p)})
            </th>
            <th className="px-3 sm:px-4 py-2 font-medium text-right">
              <span className="hidden sm:inline">Probability</span>
              <span className="sm:hidden">Chance</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {arm.displayOrder.map((id) => {
            const s = arm.situations[id];
            return (
              <tr key={id} className={`border-t border-line ${highlight === id ? "bg-surface" : ""}`}>
                <td className="px-3 sm:px-4 py-2 font-medium text-ink">{s.name}</td>
                <td className="px-3 sm:px-4 py-2 font-mono tabular-nums">{formatCrates(s.low)}</td>
                <td className="px-3 sm:px-4 py-2 font-mono tabular-nums">{formatCrates(s.high)}</td>
                <td className="px-3 sm:px-4 py-2 text-right tabular-nums">{pct(s.prob)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------- modals

export function Modal({ title, onClose, children, closeLabel = "Back to the game" }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-3 sm:p-6" onClick={onClose}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl max-h-[92vh] overflow-auto rounded-lg bg-paper p-5 sm:p-8 shadow-2xl outline-none anim-fade-up space-y-5"
      >
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-3 text-[28px] leading-none text-muted hover:text-ink">
          ×
        </button>
        <h2 className="pr-8 text-[24px] font-semibold tracking-tight text-ink">{title}</h2>
        {children}
        <div className="flex justify-end">
          <Button onClick={onClose}>{closeLabel}</Button>
        </div>
      </div>
    </div>
  );
}

// All four situations, their chances and targets ("Show all situations").
export function SituationsModal({ arm, onClose }) {
  return (
    <Modal title="All four kinds of local orders" onClose={onClose}>
      <P strong>
        Each week, each plant's local orders are one of these four, drawn separately for each plant, with these chances. The
        numbers are that plant's target in a low- and a high-demand week.
      </P>
      <SituationTable arm={arm} />
    </Modal>
  );
}

export const forwardingLabel = (arm) =>
  arm.forwarding === "unchanged" ? "Dispatcher passes messages on unchanged" : "Dispatcher may change messages";

// The forwarding rule: what is delivered for each message sent, in each market.
export function ForwardingTable({ arm }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[15px] text-center">
        <thead>
          <tr className="text-[13px] text-muted">
            <th className="px-3 py-2 text-left font-semibold">Message sent</th>
            {MARKETS.map((m) => (
              <th key={m} className="px-3 py-2 font-medium">
                Delivered if demand is {m} ({pct(m === "high" ? arm.p : 1 - arm.p)})
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {arm.displayOrder.map((sent) => (
            <tr key={sent} className="border-t border-line">
              <td className="px-3 py-2 text-left font-medium text-ink">{situationName(arm, sent)}</td>
              {MARKETS.map((m) => {
                const d = arm.forwarding === "unchanged" ? sent : arm.forward[m][sent];
                return (
                  <td key={m} className={`px-3 py-2 ${d !== sent ? "font-semibold text-accent" : "text-ink"}`}>
                    {situationName(arm, d)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ForwardingModal({ arm, onClose, closeLabel }) {
  const roles = useRoles();
  const unchanged = arm.forwarding === "unchanged";
  return (
    <Modal title="What the dispatcher passes between plants" onClose={onClose} closeLabel={closeLabel}>
      <Section>{unchanged ? "Messages passed on unchanged" : "Messages can change with demand"}</Section>
      <P strong>
        {unchanged
          ? `The head-office dispatcher passes the message you send to ${roles.partner} without changing it.`
          : `The head-office dispatcher may change the message it passes on. The rule depends on this week's demand, as shown below. Changed messages are marked in orange.`}
      </P>
      <ForwardingTable arm={arm} />
      <ul className="space-y-1 text-[14px] text-muted list-disc pl-5">
        <li>The same rule applies to both plants: your message to {roles.partner}, and {roles.partner}'s message to you.</li>
        <li>The dispatcher knows this week's demand, but does not see either plant's targets.</li>
        {!unchanged && <li>This table shows both kinds of week. You don't see which one it is until the results.</li>}
        <li>Your targets stay the same, whatever message you send.</li>
      </ul>
    </Modal>
  );
}

// "How cost works": the formula with this arm's numbers and an example.
export function CostModal({ arm, onClose }) {
  const roles = useRoles();
  const ex = { target: 20, ship: 40, partner: 60 };
  const costT = targetCost(arm, ex.ship, ex.target);
  const costS = partnerCost(arm, ex.ship, ex.partner);
  return (
    <Modal title="How cost works" onClose={onClose}>
      <P strong>Each round has a shipping cost. Two gaps add to it. Lower is better.</P>
      <div className="grid gap-4 sm:grid-cols-2">
        <Box>
          <div className="font-semibold">1. Distance from your target</div>
          You have two targets. This week's demand decides which one counts.
        </Box>
        <Box>
          <div className="font-semibold">2. Distance from {roles.partner}</div>
          The plants share trucks: the further apart the two shipments, the more trucks run half-empty or need extra trips.
        </Box>
      </div>
      <CostFormula arm={arm} />
      <Box label="Example">
        Your target is +{ex.target}, you ship +{ex.ship}, and {roles.partner} ships +{ex.partner}.
        <div className="mt-2 font-mono text-[14px] leading-7">
          {ex.ship - ex.target} crates from your target: {formatCost(costT)}
          <br />
          {ex.partner - ex.ship} crates from {roles.partner}: {formatCost(costS)}
          <br />
          Cost: {formatCost(costT)} + {formatCost(costS)} = {formatCost(costT + costS)}
        </div>
      </Box>
      <ul className="space-y-1 text-[14px] text-muted list-disc pl-5">
        <li>The preview before you ship uses the demand chances (or the announced demand) and your guess of {roles.partner}'s shipment.</li>
        <li>The final cost uses the actual demand and the actual shipments.</li>
        <li>The message you send does not change your targets.</li>
      </ul>
    </Modal>
  );
}

// The cost formula with this arm's weights (gaps measured in tens of crates).
export function CostFormula({ arm }) {
  const roles = useRoles();
  return (
    <Box>
      <div className="font-mono text-[14px] sm:text-[15px] leading-7 text-ink">
        Cost = {formatCoef(1 - arm.gamma)} × (your shipment − your target)² ÷ 100
        <br />
        <span className="invisible">Cost </span>+ {formatCoef(arm.gamma)} × (your shipment − {roles.partner}'s shipment)² ÷ 100
      </div>
    </Box>
  );
}
