// Study 1's comprehension quiz: Zhiwei's six questions (quiz.pdf, Nov 2026), in order.
// Answers are option indexes; question 6 is select-all-that-apply.
//
// Wording follows the game's story (demand, local orders, dispatcher); answers unchanged.
// The forwarding table for questions 4–6 is the quiz's own example and is NOT the
// P3_S0 rule participants play with (see the README's open questions).
import React from "react";
import { Box } from "../game/parts";

const FORWARDING_EXAMPLE = [
  ["Always increase", "Always increase", "Decrease if high"],
  ["Increase if high", "Increase if high", "Always increase"],
  ["Decrease if high", "Increase if high", "Always decrease"],
  ["Always decrease", "Increase if high", "Always decrease"],
];

function ForwardingExample() {
  return (
    <Box label="Forwarding rules for questions 4–6">
      <p>
        When the dispatcher passes messages on <b>unchanged</b>, each plant receives exactly what the other plant sends. When
        the dispatcher forwards <b>selectively</b>, it uses this table:
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-[14px]">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-1 pr-3 font-medium">What a plant sends</th>
              <th className="py-1 pr-3 font-medium">Delivered in a low-demand week</th>
              <th className="py-1 font-medium">Delivered in a high-demand week</th>
            </tr>
          </thead>
          <tbody>
            {FORWARDING_EXAMPLE.map((row) => (
              <tr key={row[0]} className="border-t border-line">
                {row.map((c, i) => (
                  <td key={i} className={`py-1.5 pr-3 ${i === 0 ? "font-medium" : ""}`}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Box>
  );
}

export function study1Quiz(roles) {
  const S = roles.partner; // "South"
  return [
    {
      q: `Your screen shows “Message from the dispatcher: Always decrease” (${S}'s message, as delivered). What do you know for sure?`,
      options: [
        `${S}'s actual local orders are “Always decrease.”`,
        `${S} will ship fewer crates than normal.`,
        `The message alone does not tell you for sure what ${S}'s local orders are or how much it will ship.`,
      ],
      answer: 2,
      long: true,
      fixedOrder: true,
    },
    {
      q: `Suppose ${S} believes your message and decides to ship 30 more crates than it otherwise would. Your target has not changed. What does that mean for you?`,
      options: [
        "Your shipment target also goes up by 30 crates.",
        `You now have a reason to ship more to match ${S}, even though your own target is unchanged.`,
        `${S}'s decision makes no difference to the cost of your shipment.`,
      ],
      answer: 1,
      long: true,
      fixedOrder: true,
    },
    {
      q: `Your target is 20 crates above normal, and you expect ${S} to ship 60 crates above normal. Your cost gives equal weight to the squared distance from your target and the squared distance from ${S}'s shipment. Which shipment costs you least?`,
      options: ["20 crates above normal.", "40 crates above normal.", "60 crates above normal."],
      answer: 1,
      long: true,
      fixedOrder: true,
    },
    {
      before: <ForwardingExample />,
      q: `Your local orders are “Always decrease,” and you plan to ship 40 fewer crates than normal. Suppose ${S} ships 60 fewer crates if it receives “Always decrease” and 40 fewer if it receives “Decrease if high.” Would sending “Decrease if high” instead of your true local orders help bring ${S}'s shipment closer to yours?`,
      options: [
        "Yes under both forwarding rules.",
        "Yes under unchanged forwarding, but switching messages makes no difference under selective forwarding.",
        "Yes under selective forwarding, but switching messages makes no difference under unchanged forwarding.",
      ],
      answer: 1,
      long: true,
      fixedOrder: true,
    },
    {
      q: `Before messages, the chance of high demand was 20%. The dispatcher uses the selective forwarding table above. You receive “Always decrease.” What is the chance demand is high this week?`,
      options: ["0%.", "20%.", "100%."],
      answer: 2,
      long: true,
      fixedOrder: true,
    },
    {
      q: `For this question only, suppose ${S} sent the name of its actual local orders. The dispatcher uses the same selective forwarding table, and you receive “Always decrease.” Which local orders could ${S} actually have?`,
      options: ["Always increase.", "Increase if high.", "Decrease if high.", "Always decrease."],
      answer: [2, 3],
      multi: true,
      long: true,
      fixedOrder: true,
    },
  ];
}
