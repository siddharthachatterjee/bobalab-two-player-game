// Instructions, comprehension quiz, attention check and the screens between them.
// All arm-specific text and quiz answers come from the arm.
import React, { useEffect, useMemo, useState } from "react";
import { cost, formatCost, formatCrates, formatDollars, pct, situationName } from "../../shared/rules.js";
import {
  Box,
  Button,
  ForwardingTable,
  H1,
  H2,
  Kicker,
  LinkButton,
  P,
  Page,
  CostFormula,
  CostModal,
  Progress,
  Section,
  SituationTable,
  forwardingLabel,
  scrollToTop,
  timingText,
} from "./parts";
import { useGame, useRoles } from "./context";

const steps = (roles) => [
  { title: "Send a message", text: "Choose one of four descriptions." },
  { title: `Read ${roles.partner}'s message`, text: `See what ${roles.partner} says about its local orders.` },
  { title: "Choose your shipment", text: "Your shipment is a separate choice." },
];

// One labelled fact, for short lists.
function Fact({ label, children }) {
  return (
    <div className="grid grid-cols-[110px_1fr] sm:grid-cols-[140px_1fr] gap-4 py-3 border-t border-line text-[15px] leading-relaxed">
      <dt className="text-muted">{label}</dt>
      <dd className="text-ink">{children}</dd>
    </div>
  );
}

function Overview({ arm, onCost }) {
  const { roles, session } = useGame();
  const parts = session.blocks > 1;
  const ex = arm.situations[arm.displayOrder[1]];
  return (
    <>
      <H1>Run the {roles.youPlant}</H1>
      {roles.partnerKind === "person" && (
        <P strong>
          You'll be paired with another participant and assigned the North or South plant at random. Both plants play by
          the same rules; these instructions show the North plant.
        </P>
      )}
      <Box label="The game in one line">
        You and the {roles.partnerPlant} each choose how many more or fewer crates to ship than normal. Your cost is lower when you ship
        close to your own target and close to the {roles.partnerPlant}.
      </Box>
      <ol className="max-w-2xl border-b border-line">
        {steps(roles).map((st, i) => (
          <li key={st.title} className="flex items-baseline gap-4 py-2.5 border-t border-line text-[15px]">
            <span className="w-5 font-mono text-muted">{i + 1}</span>
            <span className="font-medium text-ink">{st.title}</span>
            <span className="text-muted">{st.text}</span>
          </li>
        ))}
      </ol>
      <dl className="max-w-2xl border-b border-line">
        <Fact label="Your targets">
          Your local orders give you a target for a low- and a high-demand week. Only you can see yours. For example,{" "}
          <b>{ex.name}</b>: {formatCrates(ex.low)} if low ({pct(1 - arm.p)}), {formatCrates(ex.high)} if high (
          {pct(arm.p)}).
        </Fact>
        <Fact label="The dispatcher">
          {parts
            ? "Knows whether demand is low or high this week, and passes the messages between the plants. When you learn the demand depends on the part of the study: each part's rules tell you."
            : "Knows whether demand is low or high this week. You see the chances, not the outcome. Demand is shown after shipping."}
        </Fact>
        <Fact label="Your cost">
          Each round has a shipping cost: it grows when you miss your target and when you ship a different amount from{" "}
          {roles.partner}. Lower is better. <LinkButton onClick={onCost}>How cost works</LinkButton>
        </Fact>
      </dl>
      {parts && (
        <Box label={`${session.blocks} parts`}>
          The study has {session.blocks} parts of {session.paid} paid rounds each, after {session.practice} practice rounds
          and a short quiz. Each part has its own local orders and its own rules about when you learn the demand; you'll see
          them before the part starts, and they stay the same for all {session.paid} rounds of that part. In each part, one
          round is picked at random: your bonus for that part is {formatDollars(session.pay.max)} minus{" "}
          {Math.round(session.pay.perCost * 100)}¢ for each unit of that round's cost (never below $0).
        </Box>
      )}
      <P>
        + means more than normal; − means less than normal. Sending a different description does not change your
        targets.
      </P>
    </>
  );
}

// One part's rules (Study 1): local orders, when demand is announced, the dispatcher,
// the AI suggestion and the cost. Shown before practice and at the start of every part.
export function BlockRules({ arm, onCost }) {
  const roles = useRoles();
  return (
    <>
      <Box tone="warm" label="When you learn this week's demand">
        <b>{timingText(arm, roles)}</b>
      </Box>
      <div className="space-y-3">
        <Section>Local orders and targets</Section>
        <P strong>
          Each week, each plant's local orders are one of these four, drawn separately for each plant with these chances.
          Demand is low {pct(1 - arm.p)} of the time and high {pct(arm.p)} of the time, the same for both plants. All of these
          are drawn fresh every week.
        </P>
        <SituationTable arm={arm} />
      </div>
      <div className="space-y-3">
        <Section>The other plant</Section>
        <P strong>
          The {roles.partnerPlant} is run by a computer program, not a person. It gets its own local orders the same way you do,
          sends a message through the same dispatcher, and chooses its shipment after reading the message delivered to it.
          {arm.timing !== "basic" && " It learns the demand when you do."}
        </P>
      </div>
      <div className="space-y-3">
        <Section>The dispatcher: {forwardingLabel(arm).replace("Dispatcher ", "").toLowerCase()}</Section>
        <P strong>
          {arm.forwarding === "unchanged"
            ? "The dispatcher passes each message on exactly as sent."
            : "The dispatcher knows this week's demand and changes messages by this rule before passing them on. The same rule applies to both plants. You can open it again beside the message you receive."}
        </P>
        {arm.forwarding === "selective" && <ForwardingTable arm={arm} />}
      </div>
      {arm.recommend && (
        <div className="space-y-3">
          <Section>AI suggestion</Section>
          <P strong>
            Each week, an AI suggests which message to send: the message matching your actual local orders. The suggestion is
            optional: you can send any of the four.
          </P>
        </div>
      )}
      <div className="space-y-3">
        <Section>Cost</Section>
        <CostFormula arm={arm} />
        <LinkButton onClick={onCost}>How cost works, with an example</LinkButton>
      </div>
    </>
  );
}

// The rule screen at the start of a part (Study 1).
export function BlockIntro({ arm, part, of, rounds, onDone }) {
  const [costHelp, setCostHelp] = useState(false);
  return (
    <>
      <Page width="max-w-3xl">
        <div className="space-y-2">
          <Progress at={part - 1} of={of} />
          <Kicker>
            Part {part} of {of} · {rounds} paid rounds
          </Kicker>
          <H1>Rules for this part</H1>
          {part > 1 && <P strong>The local orders and rules change from the last part. Please read them again.</P>}
        </div>
        <div className="space-y-8">
          <BlockRules arm={arm} onCost={() => setCostHelp(true)} />
        </div>
        <Button onClick={onDone}>Start part {part}</Button>
      </Page>
      {costHelp && <CostModal arm={arm} onClose={() => setCostHelp(false)} />}
    </>
  );
}

function Rules({ arm, onCost }) {
  const { roles, session } = useGame();
  return (
    <>
      <H1>This session's rules</H1>
      <div className="space-y-3">
        <Section>Local orders and targets</Section>
        <P strong>
          Each week, each plant's local orders are one of these four, drawn separately, with these chances. Demand is low{" "}
          {pct(1 - arm.p)} of the time and high {pct(arm.p)} of the time. All of these are drawn fresh every round.
        </P>
        <SituationTable arm={arm} />
      </div>
      <div className="space-y-3">
        <Section>The other plant</Section>
        <P strong>
          {roles.partnerKind === "program"
            ? `The ${roles.partnerPlant} is run by a computer program, not a person.`
            : `The ${roles.partnerPlant} is run by another participant.`}{" "}
          It gets its own local orders the same way you do, sends a message through the same dispatcher, and chooses its
          shipment after reading the message delivered to it. It does not see your targets or your shipment until the
          results.
          {roles.partnerKind === "person" && " In the practice rounds, the other plant is run by a computer program."}
        </P>
      </div>
      <div className="space-y-3">
        <Section>The dispatcher: {forwardingLabel(arm).replace("Dispatcher ", "").toLowerCase()}</Section>
        <P strong>
          {arm.forwarding === "unchanged"
            ? `The dispatcher passes each message on exactly as sent.`
            : `The dispatcher knows this week's demand and may change a message before passing it on. This table is the complete rule. It applies to both plants.`}
        </P>
        <ForwardingTable arm={arm} />
      </div>
      {arm.recommend && (
        <div className="space-y-3">
          <Section>AI suggestion</Section>
          <P strong>
            Each week, an AI suggests which message to send, based on your local orders. The suggestion is optional: you
            can send any description.
          </P>
        </div>
      )}
      <div className="space-y-3">
        <Section>Cost and bonus</Section>
        <CostFormula arm={arm} />
        <P strong>
          You'll play {session.practice} practice rounds, a short quiz, then {session.paid} paid rounds. One paid round
          is picked at random. Your bonus is {formatDollars(session.pay.max)} minus{" "}
          {Math.round(session.pay.perCost * 100)}¢ for each unit of that round's cost (never below $0), so a lower cost
          pays more.
        </P>
        <LinkButton onClick={onCost}>How cost works, with an example</LinkButton>
      </div>
    </>
  );
}

// A crate scale from −150 to +150 with a few labelled marks, for the walkthrough.
function Scale({ marks }) {
  const lo = -150;
  const hi = 150;
  const x = (v) => `${((v - lo) / (hi - lo)) * 100}%`;
  return (
    <div className="max-w-2xl px-6 pt-16 pb-12" aria-hidden="true">
      <div className="relative h-px bg-ink">
        {[-150, -100, -50, 0, 50, 100, 150].map((t) => (
          <span key={t} className="absolute top-2 -translate-x-1/2 text-[12px] text-muted" style={{ left: x(t) }}>
            {t === 0 ? "0 (normal)" : formatCrates(t)}
          </span>
        ))}
        {marks.map((m, i) => (
          <div key={m.label} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center" style={{ left: x(m.v) }}>
            {/* Labels of neighbouring marks closer than ~80 crates go on alternate heights. */}
            <span
              className={`absolute whitespace-nowrap text-[14px] ${m.text ?? "text-ink"} ${
                i % 2 === 1 && Math.abs(m.v - marks[i - 1].v) < 80 ? "bottom-11" : "bottom-5"
              }`}
            >
              {m.label}
            </span>
            <span className={`h-4 w-4 rounded-full border-2 ${m.cls ?? "border-ink bg-paper"}`} />
          </div>
        ))}
      </div>
    </div>
  );
}

// Study 1's introduction: one idea per screen, with numbers from the first part.
function walkthrough(arm, roles, session, onCost) {
  const ex = arm.situations[arm.displayOrder[1]];
  const ex2 = arm.situations[arm.displayOrder[0]];
  const costEx = { target: 10, partner: 90, ship: 50 };
  const gap = costEx.ship - costEx.target;
  return [
    {
      kicker: "The job",
      body: (
        <>
          <H1>You manage the {roles.youPlant}</H1>
          <P strong>
            Your company has two plants, North and South. Both ship crates to the same regional warehouse. Each round of
            this study is one week.
          </P>
          <P strong>
            Each week, you decide how many crates to ship compared with a normal week. <b>+30</b> means 30 crates more than
            normal; <b>−30</b> means 30 fewer.
          </P>
          <P strong>
            Your plant's <b>local orders</b> give you a <b>target</b>: the number of crates that's best for your plant this
            week. Shipping close to your target keeps your cost down.
          </P>
          <Scale marks={[{ v: ex2.low, label: `Your target ${formatCrates(ex2.low)}` }]} />
        </>
      ),
    },
    {
      kicker: "Demand",
      body: (
        <>
          <H1>This week's demand decides which target counts</H1>
          <P strong>
            Demand at the warehouse is either <b>low</b> or <b>high</b> each week. It's the same for both plants. Your local
            orders give you one target for a low-demand week and one for a high-demand week; only the one for the actual
            demand counts.
          </P>
          <Box label="Example">
            Your local orders this week: <b>{ex.name}</b>.
            <br />
            In a low-demand week ({pct(1 - arm.p)} chance): target <b>{formatCrates(ex.low)}</b> crates.
            <br />
            In a high-demand week ({pct(arm.p)} chance): target <b>{formatCrates(ex.high)}</b> crates.
          </Box>
          <Scale
            marks={[
              { v: ex.low, label: `Low demand ${formatCrates(ex.low)}` },
              { v: ex.high, label: `High demand ${formatCrates(ex.high)}`, cls: "border-ink bg-ink" },
            ]}
          />
          <P strong>
            Head office forecasts demand, so you always know the chances. When you find out the actual demand depends on the
            part of the study; each part's rules tell you before it starts. Your local orders and the demand are drawn fresh
            every week.
          </P>
        </>
      ),
    },
    {
      kicker: "Shared trucks",
      body: (
        <>
          <H1>The plants share trucks</H1>
          <P strong>
            North and South load the same trucks to the warehouse. The further apart your two shipments are, the more trucks
            run half-empty or need extra trips, and that adds to your cost.
          </P>
          <P strong>
            So your cost grows the further you ship from <b>your target</b>, and the further you ship from{" "}
            <b>{roles.partner}'s shipment</b>. Usually the cheapest choice is somewhere in between.
          </P>
          <Box label="Example">
            Your target is +{costEx.target} and {roles.partner} ships +{costEx.partner}. Shipping +{costEx.ship} leaves you{" "}
            {gap} crates from each.
          </Box>
          <Scale
            marks={[
              { v: costEx.target, label: `Your target +${costEx.target}` },
              { v: costEx.ship, label: `You +${costEx.ship}`, cls: "border-accent bg-accent", text: "text-accent font-semibold" },
              { v: costEx.partner, label: `${roles.partner} +${costEx.partner}`, cls: "border-ink bg-ink" },
            ]}
          />
          <P>
            The {roles.partnerPlant} is run by a computer program. It has its own local orders and targets, drawn separately
            from yours, and the same shared trucks.
          </P>
        </>
      ),
    },
    {
      kicker: "Messages",
      body: (
        <>
          <H1>Before shipping, the plant managers send messages</H1>
          <ol className="max-w-2xl space-y-3 text-[16px] leading-relaxed text-ink list-decimal pl-5">
            <li>
              <b>You send a message.</b> You tell {roles.partner} about your local orders by picking one of the four names.
              You may send any of the four. Whatever you send, your own targets stay the same.
            </li>
            <li>
              <b>The dispatcher passes it on.</b> A dispatcher at head office, who knows this week's demand, carries
              messages between the plants. In some parts it passes them on unchanged; in others it changes them by a fixed
              rule that you'll see.
            </li>
            <li>
              <b>Both plants ship.</b> {roles.partner} reads the message it gets and picks its shipment. You read{" "}
              {roles.partner}'s message, guess where it will ship, and pick yours.
            </li>
          </ol>
          <P>{roles.partner} never sees your targets or your shipment until the week is over.</P>
        </>
      ),
    },
    {
      kicker: "Your bonus",
      body: (
        <>
          <H1>Lower cost, higher bonus</H1>
          <P strong>
            First {session.practice} practice weeks and a short quiz. Then {session.blocks} parts of {session.paid} weeks.
            Each part has its own local orders and rules, shown before it starts.
          </P>
          <Box label="Your bonus">
            In each part, one week is picked at random. That part's bonus is <b>{formatDollars(session.pay.max)}</b> minus{" "}
            <b>{Math.round(session.pay.perCost * 100)}¢</b> for each point of that week's cost (never below $0). The three
            parts' bonuses add up.
          </Box>
          <CostFormula arm={arm} />
          <P>
            You don't need to calculate this: before you ship, a chart shows the expected cost of every shipment.{" "}
            <LinkButton onClick={onCost}>How cost works, with an example</LinkButton>
          </P>
        </>
      ),
    },
  ];
}

// blockRules: Study 1 (the step-by-step introduction, then the part rules) instead of the
// single-arm overview and session rules (2-player).
export function Instructions({ arm, onDone, blockRules = false }) {
  const [page, setPage] = useState(0);
  const [costHelp, setCostHelp] = useState(false);
  const { roles, session } = useGame();
  const pages = [
    ...(blockRules
      ? walkthrough(arm, roles, session, () => setCostHelp(true))
      : [{ kicker: "Before you begin", body: <Overview arm={arm} onCost={() => setCostHelp(true)} /> }]),
    blockRules
      ? {
          kicker: "Practice rules",
          body: (
            <>
              <H1>Rules for the practice rounds</H1>
              <P strong>The practice rounds use the rules of part 1.</P>
              <BlockRules arm={arm} onCost={() => setCostHelp(true)} />
            </>
          ),
        }
      : { kicker: "This session's rules", body: <Rules arm={arm} onCost={() => setCostHelp(true)} /> },
  ];
  const last = page === pages.length - 1;
  useEffect(scrollToTop, [page]);
  return (
    <>
      <Page width="max-w-3xl">
        <div className="max-w-2xl space-y-3">
          <Progress at={page} of={pages.length} />
          <Kicker>
            Instructions · {page + 1} of {pages.length} · {pages[page].kicker}
          </Kicker>
        </div>
        <div key={page} className="space-y-8 anim-fade-up">
          {pages[page].body}
        </div>
        <div className="flex gap-3">
          {page > 0 && (
            <Button kind="secondary" onClick={() => setPage(page - 1)}>
              Back
            </Button>
          )}
          <Button onClick={() => (last ? onDone() : setPage(page + 1))}>{last ? "Try a practice round" : "Next"}</Button>
        </div>
      </Page>
      {costHelp && <CostModal arm={arm} onClose={() => setCostHelp(false)} />}
    </>
  );
}

// ---------------------------------------------------------------- quiz

// Answers are option indexes. Built from the arm so every answer matches its rules.
function questions(arm, roles) {
  const n = (id) => situationName(arm, id);
  const ex = arm.displayOrder[1];
  const exHigh = arm.situations[ex].high;
  const targetOpts = [...new Set([arm.situations[ex].low, exHigh, arm.situations[arm.displayOrder[0]].high, -exHigh])];

  // Forwarding: the first changed cell, else Large increase in a low market.
  let fw = { market: "low", sent: arm.displayOrder[0] };
  if (arm.forwarding === "selective")
    for (const m of ["low", "high"])
      for (const s of arm.displayOrder) if (arm.forward[m][s] !== s && fw.changed === undefined) fw = { market: m, sent: s, changed: true };
  const delivered = arm.forwarding === "unchanged" ? fw.sent : arm.forward[fw.market][fw.sent];

  const c = cost(arm, 40, 20, 40);
  const costOpts = [0, c, cost(arm, 40, 20, 0), 20];
  const costUnique = [...new Set(costOpts.map((v) => formatCost(v)))];

  return [
    {
      q: `Your local orders are ${n(ex)} and demand turns out high. What is your target?`,
      options: targetOpts.map((v) => formatCrates(v)),
      answer: targetOpts.indexOf(exHigh),
    },
    {
      q: `What does ${roles.partner} learn about your local orders?`,
      options: ["Your local orders and targets", "Only the message the dispatcher delivers to it", "Nothing at all"],
      answer: 1,
    },
    {
      q: "If you send a message that differs from your local orders, what happens to your targets?",
      options: ["They change to match the message", "They stay the same", "They are averaged"],
      answer: 1,
    },
    {
      q: `You send ${n(fw.sent)} and demand is ${fw.market}. Which message does ${roles.partner} receive?`,
      options: arm.displayOrder.map(n),
      answer: arm.displayOrder.indexOf(delivered),
      fixedOrder: true, // the situations keep their usual order
    },
    {
      q: `Your target is +20, you ship +40, and ${roles.partner} also ships +40. What is your cost?`,
      options: costUnique,
      answer: costUnique.indexOf(formatCost(c)),
    },
  ];
}

// Shuffles a question's options so the right one isn't always in the same place.
// A multi-select question's answer is a sorted array of option indexes.
function shuffled(q) {
  if (q.fixedOrder || q.multi) return q;
  const order = q.options.map((_, i) => i).sort(() => Math.random() - 0.5);
  return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
}

const sameAnswer = (q, a) => (q.multi ? JSON.stringify([...(a ?? [])].sort()) === JSON.stringify(q.answer) : a === q.answer);
const answerText = (q, a) => (q.multi ? (a ?? []).map((j) => q.options[j]) : q.options[a]);
const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
export const countWord = (n) => NUMBER_WORDS[n] ?? String(n);

// Two attempts; onDone({ passed, attempts: [{ answers, correct }] }), answers as option text.
// custom: (roles) => questions, in place of the arm-built ones. A question may have
// `before` (a node shown above it, e.g. a table) and `multi` (select all that apply).
// initialAttempts / onAttempt(attempts): let a caller save failed attempts, so a refresh
// doesn't hand out a fresh pair of tries.
export function Quiz({ arm, onDone, custom = null, initialAttempts = [], onAttempt = () => {} }) {
  const roles = useRoles();
  const qs = useMemo(() => (custom ? custom(roles) : questions(arm, roles)).map(shuffled), [arm, roles, custom]);
  const [answers, setAnswers] = useState(qs.map((q) => (q.multi ? [] : null)));
  const [attempts, setAttempts] = useState(initialAttempts);
  const [wrong, setWrong] = useState(initialAttempts[initialAttempts.length - 1]?.wrong ?? []);
  const [help, setHelp] = useState(false);
  const word = countWord(qs.length);
  const unanswered = answers.some((a, i) => (qs[i].multi ? a.length === 0 : a === null));
  const pick = (i, j) =>
    setAnswers(
      answers.map((a, k) => {
        if (k !== i) return a;
        if (!qs[i].multi) return j;
        return a.includes(j) ? a.filter((x) => x !== j) : [...a, j];
      }),
    );
  const chosen = (i, j) => (qs[i].multi ? answers[i].includes(j) : answers[i] === j);

  const submit = () => {
    const bad = qs.map((q, i) => !sameAnswer(q, answers[i]));
    const correct = bad.filter((b) => !b).length;
    const all = [...attempts, { answers: answers.map((a, i) => answerText(qs[i], a)), correct, wrong: bad }];
    if (correct === qs.length) return onDone({ passed: true, attempts: all });
    if (all.length >= 2) return onDone({ passed: false, attempts: all });
    setAttempts(all);
    onAttempt(all);
    setWrong(bad);
  };

  return (
    <Page width="max-w-3xl">
      <div>
        <Kicker>Quiz · attempt {attempts.length + 1} of 2</Kicker>
        <H2>{word[0].toUpperCase() + word.slice(1)} quick questions</H2>
        {attempts.length > 0 ? (
          <P className="mt-2 text-accent">
            {qs.length - attempts[0].correct} answer{qs.length - attempts[0].correct === 1 ? " was" : "s were"} wrong
            (marked below). You have one more try.
          </P>
        ) : (
          <P className="mt-2">You need all {word} right to continue. You get two tries.</P>
        )}
        <div className="mt-2">
          <LinkButton onClick={() => setHelp(true)}>How cost works</LinkButton>
        </div>
      </div>
      {qs.map((q, i) => (
        <React.Fragment key={i}>
          {q.before}
          <fieldset className={`border-l-2 pl-4 ${wrong[i] ? "border-accent" : "border-line"}`}>
            <legend className="text-[15px] font-medium text-ink mb-3 leading-relaxed">
              {i + 1}. {q.q}
              {q.multi && <span className="font-normal text-muted"> Select all that are possible.</span>}
            </legend>
            <div className={q.long ? "flex flex-col items-start gap-2" : "flex flex-wrap gap-2"}>
              {q.options.map((o, j) => (
                <button
                  key={o}
                  type="button"
                  role={q.multi ? "checkbox" : "radio"}
                  aria-checked={chosen(i, j)}
                  onClick={() => pick(i, j)}
                  className={`min-h-10 py-2 px-4 text-left border text-[14px] transition ${q.long ? "rounded-lg" : "rounded-full"} ${
                    chosen(i, j) ? "bg-ink border-ink text-surface" : "border-ink/30 text-ink hover:border-ink"
                  }`}
                >
                  {o}
                </button>
              ))}
            </div>
          </fieldset>
        </React.Fragment>
      ))}
      <Button disabled={unanswered} onClick={submit}>
        Check answers
      </Button>
      {help && <CostModal arm={arm} onClose={() => setHelp(false)} />}
    </Page>
  );
}

export function Attention({ arm, onDone }) {
  const [pick, setPick] = useState(null);
  const want = arm.displayOrder[2];
  return (
    <Page width="max-w-3xl">
      <div>
        <Kicker>Quick check</Kicker>
        <H2>Please select {situationName(arm, want)} below, whatever your local orders were.</H2>
      </div>
      <div className="flex flex-wrap gap-2">
        {arm.displayOrder.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setPick(k)}
            className={`h-10 px-4 rounded-full border text-[14px] transition ${
              pick === k ? "bg-ink border-ink text-surface" : "border-ink/30 text-ink hover:border-ink"
            }`}
          >
            {situationName(arm, k)}
          </button>
        ))}
      </div>
      <Button disabled={pick === null} onClick={() => onDone({ chose: pick, passed: pick === want })}>
        Continue
      </Button>
    </Page>
  );
}

export function Note({ kicker, title, children, button, onDone }) {
  return (
    <Page width="max-w-3xl">
      <div>
        <Kicker>{kicker}</Kicker>
        <H2>{title}</H2>
        <P className="mt-2">{children}</P>
      </div>
      <Button onClick={onDone}>{button}</Button>
    </Page>
  );
}
