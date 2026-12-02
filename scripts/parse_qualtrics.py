"""Turns a Qualtrics export of the Study 1 survey into two tables.

    python3 scripts/parse_qualtrics.py export.csv [output folder]

In Qualtrics: Data & Analysis -> Export & Import -> Export data -> CSV ("Use choice text").
Writes, next to the export unless a folder is given:

  participants.csv  one row per response: ids, configurations, part order, quiz and
                    attention results, refreshes, the paid week of each part and the bonus
  weeks.csv         one row per participant per week (2 practice + 24 paid), with the
                    round fields of shared/record.js under their full names

The game sends short fields (cf_*; see qualtricsFields in shared/record.js). Newer Qualtrics
layouts store them as __js_cf_*; either works. Standard library only.
"""

import csv
import json
import sys
from pathlib import Path

# Short key -> full name; must match ROUND_KEYS in shared/record.js.
ROUND_KEYS = {
    "round": "n", "practice": "p", "block": "b", "blockId": "bi", "config": "c", "timing": "t", "forwarding": "f",
    "market": "m", "situation": "s", "suggestion": "sg", "sent": "se", "sentAuto": "sa", "truthful": "tr",
    "equivalentToTruth": "eq", "followedSuggestion": "fs", "toPartner": "tp", "partnerSituation": "ps",
    "partnerSent": "pse", "fromPartner": "fp", "partnerShip": "psh", "ship": "sh", "shipAuto": "sha", "guess": "g",
    "beliefHigh": "bh", "pHighUsed": "ph", "guessTouched": "gt", "shipTouched": "st", "chartUses": "cu",
    "expectedCostAtShip": "ec", "target": "tg", "cost": "co", "points": "pt", "bonusIfSelected": "bs",
    "secSend": "ts", "secShip": "tsh", "helpSend": "hs", "helpShip": "hh",
}
LONG = {s: l for l, s in ROUND_KEYS.items()}
HELP = ["forwarding", "cost", "situations"]  # order of the help-count lists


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

    people, weeks = [], []
    for row in read_export(src):
        if not get(row, "cf_v").isdigit():
            continue  # a header row, or a response that didn't finish the game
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
            "screened_out": get(row, "cf_screened"),
            "quiz_attempts": len(quiz),
            "quiz_correct_last": quiz[-1][0] if quiz else "",
            "attention_passed": attention[0][3] if attention else "",
            "resumes": sum(r.get("dropped", 0) if isinstance(r, dict) else 1 for r in resumes),
            "started": get(row, "cf_start"),
            "finished": get(row, "cf_end"),
            "bonus_dollars": get(row, "cf_total"),
        }
        for part, config, week, cost, bonus in paid:
            person[f"part{part}_config"] = config
            person[f"part{part}_paid_week"] = week
            person[f"part{part}_cost"] = cost
            person[f"part{part}_bonus"] = bonus
        people.append(person)

        for i in range(1, 27):
            w = loads(get(row, f"cf_r{i:02d}"), None)
            if not w:
                continue
            rec = {"ResponseId": rid, "pid": pid, "week_index": i}
            for s, v in w.items():
                name = LONG.get(s, s)
                if name in ("helpSend", "helpShip") and isinstance(v, list):
                    for h, n in zip(HELP, v):
                        rec[f"{name}_{h}"] = n
                else:
                    rec[name] = v
            weeks.append(rec)

    def write(name, rows):
        cols = []
        for r in rows:
            cols += [k for k in r if k not in cols]
        with open(out / name, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=cols)
            w.writeheader()
            w.writerows(rows)

    write("participants.csv", people)
    write("weeks.csv", weeks)
    print(f"{len(people)} participants, {len(weeks)} weeks -> {out / 'participants.csv'}, {out / 'weeks.csv'}")


if __name__ == "__main__":
    main()
