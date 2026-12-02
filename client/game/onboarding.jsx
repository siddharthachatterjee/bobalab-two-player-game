// Everything before the paid rounds: instructions, practice rounds against the
// programmed partner, and the comprehension quiz. Shared by both versions.
//
// onDone({ passed, practice, quiz }): practice is the played practice rounds,
// quiz the attempts. On a failed quiz the caller decides what happens next.
import React, { useEffect, useMemo, useState } from "react";
import { GameContext, makeRoles, useGame } from "./context";
import { Instructions, Note, Quiz, countWord } from "./instructions";
import { scrollToTop } from "./parts";
import { SoloRound, makeSoloRound } from "./solo";

// Study 1 passes blockRules (show the part rules) and quiz (its own questions; see Quiz's `custom`),
// and saved / onSave(state) to resume after a refresh (the practice draws, the round in
// progress and failed quiz attempts are kept).
export function Onboarding({ arm, onDone, blockRules = false, quiz = null, practiceExtra = {}, saved = null, onSave = () => {} }) {
  const game = useGame();
  const { session } = game;
  const [phase, setPhase] = useState(saved?.phase ?? "instructions");
  const [i, setI] = useState(saved?.i ?? 0);
  const [played, setPlayed] = useState(saved?.played ?? []);
  const [current, setCurrent] = useState(saved?.current ?? null); // { round, step } of a practice round in progress
  const [quizAttempts, setQuizAttempts] = useState(saved?.quizAttempts ?? []);
  const rounds = useMemo(
    () => saved?.rounds ?? Array.from({ length: session.practice }, (_, k) => makeSoloRound(arm, k + 1, true, practiceExtra)),
    [arm],
  );
  useEffect(scrollToTop, [phase, i]);
  useEffect(() => onSave({ phase, i, played, current, quizAttempts, rounds }), [phase, i, played, current, quizAttempts, rounds]);
  const quizLength = quiz ? quiz(makeRoles("north", "program")).length : 5;

  // Practice is always against the programmed partner, as the North plant.
  const practiceGame = useMemo(() => ({ ...game, roles: makeRoles("north", "program") }), [game]);

  if (phase === "instructions") return <Instructions arm={arm} blockRules={blockRules} onDone={() => setPhase("practice")} />;

  if (phase === "practice")
    return (
      <GameContext.Provider value={practiceGame}>
        <SoloRound
          key={i}
          arm={arm}
          round={current?.round ?? rounds[i]}
          initialStep={current?.step ?? "send"}
          onProgress={(round, step) => setCurrent({ round, step })}
          onDone={(r) => {
            setPlayed([...played, r]);
            setCurrent(null);
            if (i + 1 < rounds.length) setI(i + 1);
            else setPhase("quizIntro");
          }}
        />
      </GameContext.Provider>
    );

  if (phase === "quizIntro")
    return (
      <Note kicker="Practice done" title={`Now ${countWord(quizLength)} quick questions`} button="Start the quiz" onDone={() => setPhase("quiz")}>
        They check the rules before the paid rounds. You need all {countWord(quizLength)} right, and you get two tries.
      </Note>
    );

  return <Quiz arm={arm} custom={quiz} initialAttempts={quizAttempts} onAttempt={setQuizAttempts} onDone={({ passed, attempts }) => onDone({ passed, practice: played, quiz: attempts })} />;
}
