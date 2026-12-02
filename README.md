# Crate Factory: BOBALAB shipping game

Two plants, North and South, each choose how many more or fewer crates to ship than normal. Each has a private situation with a target for a low and a high market; only the AI mediator knows the market. Each plant sends one of four descriptions through the mediator, which passes it on unchanged or changes it by a fixed, published rule, then both ship. Each round has a shipping cost that grows with the distance from your own target and from the other plant; lower is better. The full spec is `shared/arms/SPEC.md`.

**Cost, not points.** Players see `cost = [(1−γ)(A − D)² + γ(A − A_partner)²] / 100` (`COST_SCALE` in `shared/rules.js`). That is the spec's loss, scaled so a 10-crate gap costs about 1. The spec's points are `B − c·100·cost`, so both rank choices the same way; the data records both. **Bonus:** one paid round is picked at random and pays `$2 − 2¢ × cost`, never below $0 (`pay` in `PAIR_SESSION` and in Study 1's `SESSION`). These rates are placeholders.

**Arms in use.** Study 1 (1-player) uses parameter blocks **P1, P2, P3** and their 7 configurations (`STUDY1_BLOCKS` in `shared/arms/active.js`; see *Study 1* below). The 2-player game still uses `ACTIVE_BLOCKS`, currently **B019 and B185 (8 arms)**. To change those, edit the list and run `node scripts/build-arms.mjs`.

There are two versions, built from the same code:

- **2-player** (Empirica): two participants play each other. Below.
- **1-player** (static page for Qualtrics): one participant against a programmed South plant. See *Study 1* further down.

## Where things live

| Path | What | Used by |
|---|---|---|
| `shared/rules.js` | All game rules as pure functions: load an arm, draw the market and situations, forward messages, the programmed partner, points | both |
| `shared/pair.js` | One 2-player round from the server's side: the draw, both messages, both shipments, timeout fallbacks, `PAIR_SESSION` (round count, timers) | 2-player server |
| `shared/record.js` | One round as a data row, the same in both versions | both |
| `shared/arms/` | The supplied CSVs, `SPEC.md`, `tables.js` (generated), and `active.js` (blocks in use) | both |
| `client/game/` | The screens (Send, Read & ship, Results), instructions, quiz, onboarding (instructions → solo practice → quiz), solo round runner | both |
| `client/game/context.js` | `GameContext`: which plant the player runs, whether the partner is a program or a person, session shape. Every "North"/"South" label comes from here. | both |
| `client/src/` | The Empirica app: `pair/PairIntro` (onboarding), `pair/PairRound` (paid rounds), `pair/Bonus` (exit) | 2-player |
| `server/src/callbacks.js` | Empirica callbacks: moves values between attributes and `shared/pair.js` | 2-player |
| `client/study1/` | The 1-player app and the researcher page | 1-player |

Round data is stored from the player's point of view (`situation`, `sent`, `toPartner`, `partnerSent`, `fromPartner`, `partnerShip`), so the same screens work for either plant.

**Changing the arms.** Replace the CSVs in `shared/arms/`, then run `node scripts/build-arms.mjs`. It regenerates `shared/arms/tables.js` and `.empirica/treatments.yaml` (one treatment per arm in the active blocks). `node --test shared/` fails if you forget.

## 2-player game (Empirica)

1. **Intro (alone):** consent, then the shared onboarding: two instruction pages (roles are random, so they show the North plant), 2 practice rounds against the programmed South, and the 5-question quiz (two tries; failing ends the study).
2. **Lobby:** players are paired. The game's treatment picks the arm; roles are assigned at random.
3. **8 paid rounds**, each with three timed stages: **Send** (2 min), **Read & ship** (3 min), **Results** (1 min). The server draws the market and both situations, forwards both messages once both have sent, and scores once both have shipped.
4. **Exit:** one paid round is picked at random for the bonus; a "Back to the survey" button appears if the participant arrived with `?return=<url>` (it appends `cf_player` and `cf_total`, the bonus in dollars). Then the exit survey.

**Timeouts and drop-outs.** A stage that times out without a choice is filled in by the programmed policy (the arm's message rule; the shipment lookup), flagged `sentAuto`/`shipAuto` in the data. After 2 missed stages in a row the player is marked `dropped` and the program plays for them for the rest of the game, so their partner can finish.

**Privacy caveat.** Empirica 1.12 sends every attribute in a game to every player in it, even ones marked `{ private: true }`. Nothing secret is shown on screen, but a participant who opens the browser's devtools mid-round could read the partner's situation and message and the market. With a few cents at stake this is unlikely to matter; if a guarantee is needed, the in-round values can be encrypted per player (an earlier commit on the `two-player-arms` branch did this).

**Data** (`empirica export`): per player and round, `record` holds the same row as the 1-player data (`shared/record.js`); per round, `draw` holds the market and both situations; per player, `onboarding` (practice rounds and quiz), `bonus`, `dropped`.

```sh
curl -fsS https://install.empirica.dev | sh   # once
empirica                                       # from the repo root
```

1. Admin: <http://localhost:3000/admin> (login in `.empirica/empirica.toml`). Create a batch with a treatment (an arm) and start it.
2. Players: open <http://localhost:3000/?participantKey=a> and `?participantKey=b` in two tabs.

**Before real data:** host the Empirica server somewhere participants can reach; set the lobby duration (default 5 minutes after the first player is ready) to suit how fast people arrive; and decide the pay rate (`PAIR_SESSION.pay`).

## Study 1: shipping game against a programmed South plant (for Qualtrics)

One participant runs the North plant. The South plant is a program, and participants are told so. It's a static page with no server, sharing the rules and screens above.

**Design (Nov 2026 update, Zhiwei's `study_design_update.pdf`).** Each participant plays three parts, one per parameter block **P1, P2, P3**, in random order, 8 paid rounds each (24 in all). Each part gets one configuration of its block, drawn with the `allocation` column of `arms.csv`, and keeps it for all 8 rounds:

| Block | Config | Market announced | Forwarding | AI suggestion | Allocation |
|---|---|---|---|---|---|
| P1 (z 55/85, p 30%, q 0.5) | P1_E0 | early | unchanged | off | 50% |
| | P1_D0 | delayed | unchanged | off | 35% |
| | P1_D1 | delayed | unchanged | on | 15% |
| P2 (z 5/75, p 35%, q 0.2) | P2_B0 | basic | unchanged | off | 50% |
| | P2_D0 | delayed | unchanged | off | 50% |
| P3 (z 25/75, p 20%, q 0.8) | P3_B0 | basic | unchanged | off | 50% |
| | P3_S0 | basic | selective | off | 50% |

All three use b = 50 and γ = 0.4. **Early:** the market is shown on the Send page. **Delayed:** it's shown after the messages, on the Read & ship page. **Basic:** only on the Results page. South reports and ships by lookup from `shared/arms/source/south_behavior.xlsx`; where South knows the market (Early reports; Early and Delayed shipments), the lookup rows carry a `market`. To change any of this, edit the workbook or the `CONFIGS` table in `scripts/import_south_workbook.py`, then run `python3 scripts/import_south_workbook.py && node scripts/build-arms.mjs`. The old B blocks are still in the CSVs for the 2-player game.

**Choosing configurations.** `?configs=P2_D0,P3_B0,P1_D1` fixes the order and configurations (one per block; a single id previews one part). Without it, the page shuffles the blocks and draws each configuration at random with the allocation weights. That gives the allocation on average, not exact counts (e.g. exactly 500/350/150); if exact counts matter, randomize `configs` in Qualtrics instead. Add `&skip=intro` to a preview link to jump straight to part 1.

**A round** (market and both situations drawn fresh each round):

1. **Send.** North sees its situation on one line ("Increase if high · Low market (80%): ship 25 fewer crates · High market (20%): ship 25 more crates"), the timing reminder (or the announced market under Early), then "What will you tell South?" with the AI suggestion just above the four buttons when it's on. "Show all situations" opens the table.
2. **Read & ship.** Your situation and the **Message from Mediator** side by side, with "Show all situations" and (selective only) "Forwarding rule" buttons. Under Delayed, the market is announced at the top. North picks a shipment and a guess of South's shipment. Under selective forwarding it also enters the **chance the market is high (%)**, which the expected-cost chart then uses instead of p. Once the market is announced, the chart uses it.
3. **Results.** Cost, then "Bonus if this round is selected: $…", the market, both shipments, a cost breakdown, and the messages in both directions.

**Cost:** `[(1−γ)(A − D)² + γ(A − A_South)²] / 100`, with D taken from North's true situation and the realized market. Shown to 2 decimals.

**Session:** 2 instruction pages (the second shows part 1's rules), 2 practice rounds under part 1's configuration, Zhiwei's 6-question quiz (`client/study1/quiz.jsx`; two tries, all six right; failing twice ends the study), then each part's rule screen followed by its 8 rounds. Attention check after round 4 of part 2. One round per part is paid; the three part bonuses add up (`$2 − 2¢ × cost` each, placeholder rates). `SESSION` and `ATTENTION` at the top of `client/study1/main.jsx` set these.

**Researcher page:** `study1.html?researcher=1` lists every arm and configuration read-only (parameters, timing, targets, South's reporting rule and shipments per market, forwarding table) and links to a player preview.

**Data:** the header holds `configs`, `blockOrder`, the parameters of each arm, the quiz and attention answers, `paidRounds` (one per part) and the total `bonusDollars`. Each round records `block`/`blockId`/`config`/`timing`/`forwarding`, the market, both situations, the suggestion, what North sent, `truthful`, and `equivalentToTruth` (the report gets the same South shipment as the truth in every case North can't rule out; design doc Sec 3). It also has both delivered messages, South's message and shipment (`partner…` fields), North's shipment and guess, `beliefHigh` (selective only) and `pHighUsed`, cost, spec points, `bonusIfSelected`, timings and help-modal opens.

**Refreshing.** Progress is saved in the participant's browser after every step, keyed by `pid` (the Qualtrics ResponseID; `client/study1/progress.js`). A refresh, or closing and reopening the survey link, resumes in the same place with the same parts, configurations and draws:
- a sent message or confirmed shipment can't be redone;
- used quiz tries stay used;
- answers typed on the current screen but not submitted are lost.

Each resume is logged in `resumes`. Without a `pid` nothing is saved, so researcher previews always start fresh; `&fresh=1` clears the saved progress for a `pid` when testing. The data is kept by the browser for the survey site; it's meant to survive refreshes, not weeks.

**Qualtrics:** import `qualtrics/crate-factory-solo.qsf` (*Create new project → Survey → Import a QSF file*), then Publish. It's generated by `python3 scripts/build_qualtrics.py [game URL]` (default https://bobalab-crate-factory-game.vercel.app) and has:
- the game in a full-window iframe, passing `configs=${e://Field/configs}` and `pid=${e://Field/ResponseID}`. Leave `configs` empty to let the game draw the parts, or set it from a Qualtrics randomizer.
- a script that saves the results and moves on. It only accepts messages from the game's own web address, so rerun the build script if the game moves.
- every result field declared in the Survey Flow, which Qualtrics needs in order to keep them.

**Results in Qualtrics.** Qualtrics rejects or truncates long embedded-data values (about 1,000 characters in its newer survey layout), so the game sends many short fields instead of one (`qualtricsFields` in `shared/record.js`):
- `cf_total`, `cf_screened`, `cf_pid`, `cf_configs`, `cf_order`, `cf_paid`, `cf_quiz`, `cf_attention`, `cf_resumes`, `cf_start`, `cf_end`
- `cf_r01` … `cf_r26`: one week each, practice first, as JSON with short keys.

Newer layouts store them as `__js_cf_*`. To unpack an export (*Data & Analysis → Export data → CSV*), run `python3 scripts/parse_qualtrics.py export.csv`. It writes `participants.csv` (one row each, with the paid week and bonus per part) and `weeks.csv` (one row per participant per week, full field names). Data is sent only when the game ends, so dropouts' weeks aren't saved. The `?return=` redirect still passes `cf_total` for other setups.

**Hosting (Vercel).** `vercel.json` builds only this page (`npm run build:study1 --prefix client` → `client/dist-study1`). To set up, either:
- In the Vercel dashboard, choose *Add New → Project* and import this GitHub repo. The settings come from `vercel.json`, so leave the root directory as the repo root.
- Or from the repo root, run `npx vercel` once to link a project, then `npx vercel --prod`.

After the first production deploy:
1. Open the production URL in a private window and check it loads without a Vercel login. Vercel's deployment protection can put preview links behind a login, which participants can't pass inside the survey frame.
2. The live site is **https://crate-factory.vercel.app** (project `crate-factory`). The `.qsf` already points there; in an existing survey, replace the old Netlify address in the game question's iframe. Redeploy after changes with `npx vercel --prod` from the repo root.

**Open questions for Zhiwei** (built with the default noted):

- The quiz's forwarding table (questions 4–6) is not the P3_S0 rule players get: in the quiz, "Always decrease" is never delivered in a low market; in P3_S0 it is. Built exactly as in quiz.pdf.
- Quiz question 1 now says "Message from Mediator", to match the renamed screen.
- The chance-the-market-is-high question is asked only under selective forwarding (layout doc). H3 compares beliefs with P3_B0 too; to ask it there, change `asksBelief` in `client/game/screens.jsx`.
- Pay: one round per part, $2 − 2¢ × cost each, added up (up to $6). The per-block add-ons in the layout doc were worked out for the old B blocks.
- Shipment range kept at −175…+175 for P1–P3.

```sh
node --test shared/    # rules checked against the SPEC.md worked example
cd client
npm run dev:study1     # http://localhost:8855/study1.html?configs=P3_S0,P1_E0,P2_D0
npm run build:study1   # static files in client/dist-study1/ (Vercel runs this itself; see Hosting above)
```
