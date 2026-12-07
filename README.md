# Crate Factory: BOBALAB shipping game

Two plants, North and South, each choose how many more or fewer crates to ship than normal. Each has a private situation with a target for a low and a high market; only the AI mediator knows the market. Each plant sends one of four descriptions through the mediator, which passes it on unchanged or changes it by a fixed, published rule, then both ship. Each round has a shipping cost that grows with the distance from your own target and from the other plant; lower is better. The full spec is `shared/arms/SPEC.md`.

**Cost, not points.** Players see `cost = [(1−γ)(A − D)² + γ(A − A_partner)²] / 100` (`COST_SCALE` in `shared/rules.js`). That is the spec's loss, scaled so a 10-crate gap costs about 1. The spec's points are `B − c·100·cost`, so both rank choices the same way; the data records both. **Bonus:** one paid round is picked at random and pays `$2 − 2¢ × cost`, never below $0 (`pay` in `PAIR_SESSION` and in Study 1's `SESSION`). These rates are placeholders.

**Arms in use.** Study 1 (1-player) is now the guessing game, with its own blocks A, B, C in `shared/guess.js` (see *Study 1* below); the P1–P3 shipping arms are no longer played. The 2-player game still uses `ACTIVE_BLOCKS`, currently **B019 and B185 (8 arms)**. To change those, edit the list and run `node scripts/build-arms.mjs`.

There are two versions, built from the same code:

- **2-player** (Empirica): two participants play each other. Below.
- **1-player** (static page for Qualtrics): Study 1, now a message-and-guessing game against a programmed player. See *Study 1* further down.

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
| `client/study1/` | The 1-player guessing game: the app (`main.jsx`), its screens (`guess.jsx`) and saving; rules in `shared/guess.js` | 1-player |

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

## Study 1: guessing game against a programmed player (for Qualtrics)

One participant plays a message-and-guessing game against a program, and is told so. It's a static page with no server. Rules and numbers: `shared/guess.js` (checked by `shared/guess.test.js`). Screens: `client/study1/guess.jsx`; the app and session: `client/study1/main.jsx`.

**Design (Zhiwei, Dec 2, 2026: `study_design_update.pdf` and `game_designer_build_note.pdf`, the 6:29 PM versions).** The shipping game is gone. The reporter holds one of four cards, `10 + s`, `−10 + s`, `10 − s`, `−10 − s` (25% each), where s is the state: Small (75%) or Large (25%). The card's formula gives its **actual number**; the reporter's **private target is 4× that**. Rounds are role-separated: as **reporter**, the human sends a card message and the program guesses; as **guesser**, the program reports and the human guesses a whole number from −30 to 30. Losses: reporter `(guess − target)²`, guesser `(guess − actual)²`.

Each participant plays three parts, one per block **A, B, C** in random order, 8 rounds each: 4 in one role, then 4 in the other (a role-switch screen in between). Each part keeps one configuration:

| Block | s (Small / Large) | Config | State announced | Forwarding | AI suggestion | Allocation |
|---|---|---|---|---|---|---|
| A | 12 / 14 | A_Early_R0 | before the report | unchanged | off | 50% |
| | | A_Delayed_R0 | after the report, before the guess | unchanged | off | 35% |
| | | A_Delayed_R1 | after the report, before the guess | unchanged | "Report your actual card" | 15% |
| B | 0 / 18 | B_Basic_R0 | only in results | unchanged | off | 50% |
| | | B_Delayed_R0 | after the report, before the guess | unchanged | off | 50% |
| C | 4 / 14 | C_Basic_R0 | only in results | unchanged | off | 50% |
| | | C_Selective_R0 | only in results | selective (public rule) | off | 50% |

The program's reports and guesses are the spec's tables (`programReport`, `programGuess`); the test checks every on-path guess is the exact posterior mean of the programmed reports. AI suggestions appear on reporter rounds only.

**Choosing parts and roles.** `?configs=C_Selective_R0,A_Delayed_R1,B_Basic_R0` fixes the order and configurations (one per block; a single id previews one part). `?roles=RGR` fixes the first role of each part (R = reporter first). Without them the page shuffles the blocks, draws configurations with the allocation weights and flips a coin for each part's role order: right on average, not exact counts. The spec wants role order balanced within configuration, so for exact counts set `configs` and `roles` from a Qualtrics randomizer (both are passed through). `&skip=intro` jumps to part 1; `?researcher=1` lists preview links.

**Session:** a welcome screen ("The Secret Card Game"), a 5-step animated how-to-play in Zhiwei's order (Dec 2026 interface notes: two goals — guesser's goal = true number, reporter's private target = 4×; the card and its two possibilities at 75% / 25%; "One value of the state s is randomly chosen"; the reporter's message and the mediator; the guess and both losses), a page on rounds and pay, 4 practice rounds (A-Early, Small s = 12 announced; reporter with `−10 + s` then `10 − s`, then guesser against `10 + s` and `−10 − s`), Zhiwei's six questions on one page (`guessing_quiz_and_answers.md`: one submission, each answer then marked with its explanation; answers and score recorded; nobody is screened out), then each part's intro (roles, the state, whether it's announced before reporting, between reporting and guessing, or only in results, the mediator and its rule in C-Selective, the card table) and its 8 rounds. Attention check after round 4 of part 2.

**A round** is one decision. Both roles start with a callout: the card (reporter: "Your secret card"; guesser: "Message received") and its actual numbers and private targets for Small and Large, then "Current state: …" if announced or "State initial probabilities: Small 75%; Large 25%" if not, with "View all cards" and, in C-Selective, "Forwarding rule" beside it. Reporter: the AI suggestion when on, then four card buttons (each saying what it means, "= 14 if Small · 24 if Large") and *Send*. Guesser: a −30…30 slider and a number box that update each other; the guess starts unset. Results: a number line zoomed to the guess and the reference (your target, or the actual number), the gap as a bar, "30 apart → 30² = 900", the points lost, then the state, true card and the message sent and delivered. No money is shown during rounds (a change from the spec's "Bonus if this round is selected"); pay is explained once in the instructions and the bonus shown at the end. The other player is called "another player"; the game no longer says it's a program (Park's call, Dec 2026; needs IRB coverage and a debrief).

**Pay:** $6 for taking part, plus one reporter round and one guesser round per part picked at random (six in all). Reporter bonus `$2.25 − $0.0001 × loss`, guesser `$2 − $0.0005 × loss`; summed at full precision and rounded to cents once (`PAY` and `pickPaid` in `shared/guess.js`).

**Data** (version 6): the header has `configs`, `blockOrder`, `firstRoles`, the check and attention answers, `paidRounds` and `bonusDollars`. Each round (`roundRecord`) has part, block, configuration, timing, forwarding, whether the suggestion was shown, the human's role and the part's first role, round number, state and s, the reporter's true card, the message sent and delivered (card indexes 0–3 in the order above), `truthful`, the guess, actual number, target, the reference the human was scored against, loss, `bonusIfSelected`, who reported and who guessed, seconds to decide, and how often the card reference and rule were opened. Completed sessions also go to Firebase (`study1GuessingGames`).

**Refreshing.** Progress is saved in the participant's browser after every step, keyed by `pid` (the Qualtrics ResponseID; `client/study1/progress.js`). A refresh resumes in the same place with the same parts and draws; a sent message or submitted guess can't be redone, and used check tries stay used. Each resume is logged. Without a `pid` nothing is saved; `&fresh=1` clears saved progress when testing.

**Qualtrics:** import `qualtrics/crate-factory-solo.qsf` (*Create new project → Survey → Import a QSF file*), then Publish. It's generated by `python3 scripts/build_qualtrics.py [game URL]` (default https://bobalab-crate-factory-game.vercel.app). It opens the game in a full-window iframe with `configs`, `roles` and `pid=${e://Field/ResponseID}`, saves the results when the game ends and moves on, and declares every result field in the Survey Flow. **Re-import it**: the fields changed for the guessing game.

**Results in Qualtrics.** Embedded-data values are capped at about 1,000 characters, so the game sends short fields (`qualtricsFields` in `shared/guess.js`): `cf_v` (6), `cf_total`, `cf_screened`, `cf_pid`, `cf_configs`, `cf_order`, `cf_roles`, `cf_paid`, `cf_quiz`, `cf_attention`, `cf_resumes`, `cf_start`, `cf_end`, and `cf_r01` … `cf_r28` (one round each, practice first, JSON with short keys). Newer layouts store them as `__js_cf_*`. `python3 scripts/parse_qualtrics.py export.csv` writes `participants.csv` and `rounds.csv`. Data is sent only when the game ends.

**Hosting (Vercel).** `vercel.json` builds only this page (`npm run build:study1 --prefix client` → `client/dist-study1`). To set up, either:
- In the Vercel dashboard, choose *Add New → Project* and import this GitHub repo. The settings come from `vercel.json`, so leave the root directory as the repo root.
- Or from the repo root, run `npx vercel` once to link a project, then `npx vercel --prod`.

After the first production deploy:
1. Open the production URL in a private window and check it loads without a Vercel login. Vercel's deployment protection can put preview links behind a login, which participants can't pass inside the survey frame.
2. The live site is **https://crate-factory.vercel.app** (project `crate-factory`). The `.qsf` already points there; in an existing survey, replace the old Netlify address in the game question's iframe. Redeploy after changes with `npx vercel --prod` from the repo root.

**Open questions for Zhiwei** (built with the default noted):

- **Wording:** the how-to-play says "true number" (his notes); the rounds and quiz say "actual number". Pick one?
- **Quiz:** Zhiwei's six questions are in `QUIZ` (`client/study1/guess.jsx`). Nobody is screened out on them; if some should gate entry, say which.
- **Attention check** kept from the old design (select a named card) after round 4 of part 2; the spec doesn't mention one.
- **Role order** is a coin flip per part unless Qualtrics sets `roles`.
- Sid's 2-player version (`shared/guessing.js`, the pair screens) predates the 6:29 PM update and still uses the earlier numbers.

```sh
node --test shared/    # rules checked against the spec's tables and worked examples
cd client
npm run dev:study1     # http://localhost:8855/study1.html?configs=C_Selective_R0,A_Delayed_R1,B_Basic_R0
npm run build:study1   # static files in client/dist-study1/ (Vercel runs this itself; see Hosting above)
```
