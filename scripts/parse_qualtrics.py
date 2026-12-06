"""Turns a Qualtrics export of the Study 1 survey (guessing game) into two tables.

    python3 scripts/parse_qualtrics.py export.csv [output folder]

In Qualtrics: Data & Analysis -> Export & Import -> Export data -> CSV ("Use choice text").
Writes, next to the export unless a folder is given:

  participants.csv  one row per response: ids, configurations, part order, first role per
                    part, check and attention results, refreshes, the paid rounds and bonus
  rounds.csv        one row per participant per round (4 practice + 24), with the round
                    fields of shared/guess.js (roundRecord) under their full names

The game sends short fields (cf_*; see qualtricsFields in shared/guess.js). Newer Qualtrics
layouts store them as __js_cf_*; either works. Data version 6 is the guessing game; older
responses (version 5, the shipping game) are skipped. Standard library only.
"""

import csv
import json
import sys
from pathlib import Path

# Short key -> full name; must match ROUND_KEYS in shared/guess.js.
ROUND_KEYS = {
    "part": "pa", "practice": "p", "block": "b", "config": "c", "timing": "t", "forwarding": "f",
    "suggestionShown": "sg", "role": "ro", "firstRole": "fr", "n": "n", "state": "st", "s": "s", "card": "k",
    "sent": "se", "delivered": "d", "truthful": "tr", "guess": "g", "actual": "a", "target": "tg",
    "reference": "rf", "loss": "l", "bonusIfSelected": "bs", "reportBy": "rb", "guessBy": "gb", "secs": "ts",
    "opened": "o",
}
LONG = {s: l for l, s in ROUND_KEYS.items()}
OPENED = ["cards", "rule"]  # order of the opened-count list
CARDS = ["10 + s", "-10 + s", "10 - s", "-10 - s"]  # card indexes in the data
ROUNDS = 28


def read_export(path):
    with open(path, newline="", encoding="utf-8-sig") as f:
        rows = list(csv.reader(f))
    head = rows[0]
    # Qualtrics CSV exports have two extra header rows (question text, ImportId JSON).
    body = [r for r in rows[1:] if r and not (r[0].startswith("{") or r[0] in ("Start Date", "StartDate"))]
    return [dict(zip(head, r)) for r in body]


def get(row, name):
    return row.get(name) or row.get("__js_" + name) or ""


def loads(text, default):
    try:
        return json.loads(text) if text else default
    except json.JSONDecodeError:
        return default


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    src = Path(sys.argv[1])
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else src.parent
    out.mkdir(parents=True, exist_ok=True)

    people, rounds = [], []
    for row in read_export(src):
        if get(row, "cf_v") != "6":
            continue  # a header row, an unfinished response, or the old shipping game
        rid = row.get("ResponseId") or row.get("ResponseID") or ""
        pid = get(row, "cf_pid") or rid
        paid = loads(get(row, "cf_paid"), [])
        quiz = loads(get(row, "cf_quiz"), [])
        attention = loads(get(row, "cf_attention"), [])
        resumes = loads(get(row, "cf_resumes"), [])
        person = {
            "ResponseId": rid,
            "pid": pid,
            "configs": get(row, "cf_configs"),
            "block_order": get(row, "cf_order"),
            "first_roles": get(row, "cf_roles"),
            "screened_out": get(row, "cf_screened"),
            "quiz_attempts": len([q for q in quiz if isinstance(q, list)]),
            "quiz_correct_last": quiz[-1][0] if quiz and isinstance(quiz[-1], list) else "",
            "attention_passed": attention[0][3] if attention else "",
            "resumes": sum(r.get("dropped", 0) if isinstance(r, dict) else 1 for r in resumes),
            "started": get(row, "cf_start"),
            "finished": get(row, "cf_end"),
            "bonus_dollars": get(row, "cf_total"),
        }
        for part, config, role, n, loss, bonus in paid:
            key = f"part{part}_{'reporter' if role == 'R' else 'guesser'}"
            person[f"part{part}_config"] = config
            person[f"{key}_round"] = n
            person[f"{key}_loss"] = loss
            person[f"{key}_bonus"] = bonus
        people.append(person)

        for i in range(1, ROUNDS + 1):
            r = loads(get(row, f"cf_r{i:02d}"), None)
            if not r:
                continue
            rec = {"ResponseId": rid, "pid": pid, "round_index": i}
            for s, v in r.items():
                name = LONG.get(s, s)
                if name == "opened" and isinstance(v, list):
                    for h, n in zip(OPENED, v):
                        rec[f"opened_{h}"] = n
                else:
                    rec[name] = v
            for k in ("card", "sent", "delivered"):
                if isinstance(rec.get(k), int):
                    rec[f"{k}_name"] = CARDS[rec[k]]
            rounds.append(rec)

    def write(name, rows):
        cols = []
        for r in rows:
            cols += [k for k in r if k not in cols]
        with open(out / name, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=cols)
            w.writeheader()
            w.writerows(rows)

    write("participants.csv", people)
    write("rounds.csv", rounds)
    print(f"{len(people)} participants, {len(rounds)} rounds -> {out / 'participants.csv'}, {out / 'rounds.csv'}")


if __name__ == "__main__":
    main()
