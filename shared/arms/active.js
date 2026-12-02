// The parameter blocks in use. Each block has 4 arms (forwarding unchanged/selective ×
// AI suggestion off/on). The 1-player page picks among these when ?arm= is missing,
// and scripts/build-arms.mjs makes Empirica treatments only for these.
// Pilot: B019 and B185 (8 arms). Planned later: B111, B284.
export const ACTIVE_BLOCKS = ["B019", "B185"];

// Study 1 (1-player, Qualtrics), from the Nov 2026 design update: every participant plays
// all of these parameter blocks in random order, one configuration per block, drawn with
// the `allocation` column of arms.csv (e.g. P1: P1_E0 50%, P1_D0 35%, P1_D1 15%).
export const STUDY1_BLOCKS = ["P1", "P2", "P3"];
