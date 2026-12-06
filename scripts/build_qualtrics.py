"""Writes qualtrics/crate-factory-solo.qsf: the Qualtrics survey that shows Study 1.

    python3 scripts/build_qualtrics.py [game URL]

The survey has one page. Its script opens the game in a full-window iframe (the question
text is only a placeholder, so the Qualtrics editor stays usable), saves the short cf_* fields the game sends when it finishes (shared/record.js,
qualtricsFields) and moves on. Every field is declared in the Survey Flow, because
Qualtrics only keeps embedded data that's declared there. Import the file in Qualtrics
with Create new project -> Survey -> Import a QSF file. Standard library only.
"""

import json
import sys
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
QSF = ROOT / "qualtrics" / "crate-factory-solo.qsf"
GAME_URL = (sys.argv[1] if len(sys.argv) > 1 else "https://bobalab-crate-factory-game.vercel.app").rstrip("/")
ORIGIN = "{0.scheme}://{0.netloc}".format(urlsplit(GAME_URL))

# Must match qualtricsFields in shared/guess.js (shared/guess.test.js checks this file).
SUMMARY_FIELDS = ["cf_v", "cf_total", "cf_screened", "cf_pid", "cf_configs", "cf_order", "cf_roles", "cf_paid", "cf_quiz",
                  "cf_attention", "cf_resumes", "cf_start", "cf_end"]
ROUND_FIELDS = [f"cf_r{i:02d}" for i in range(1, 29)]  # 4 practice + 3 parts x 8
FIELDS = SUMMARY_FIELDS + ROUND_FIELDS
# "configs" (e.g. A_Early_R0,C_Basic_R0,B_Delayed_R0) and "roles" (first role per part, e.g.
# RGR) may be set by a Qualtrics randomizer to counterbalance; empty lets the game draw them.
INPUT_FIELDS = ["configs", "roles"]

# The question text is only a placeholder: the script below creates the full-window
# frame when the page runs. (A frame in the question text also covered the Qualtrics
# editor, which shows question HTML as-is but doesn't run question scripts.)
# Participants may glimpse it while the game loads, so it's worded for them. In the
# editor it marks where the game goes; use Preview to play.
PLACEHOLDER = '<div class="cf-placeholder">Loading the game…</div>'

SCRIPT = """Qualtrics.SurveyEngine.addOnload(function () {
  var q = this;
  var done = false;
  q.hideNextButton();

  // The game, full-window over the survey page. Piped text is filled in by Qualtrics.
  var frame = document.createElement("iframe");
  frame.src = "%(url)s/?configs=" + encodeURIComponent("${e://Field/configs}") +
    "&roles=" + encodeURIComponent("${e://Field/roles}") +
    "&pid=" + encodeURIComponent("${e://Field/ResponseID}");
  frame.title = "Crate Factory";
  frame.setAttribute("allow", "fullscreen");
  frame.style.cssText = "position:fixed; top:0; left:0; width:100vw; height:100vh; border:0; " +
    "z-index:2147483647; background:#f3f0e8;";
  document.body.appendChild(frame);

  window.addEventListener("message", function (e) {
    // Only results from the game's own site, and only once.
    if (e.origin !== "%(origin)s") return;
    if (!e.data || e.data.source !== "crate-factory" || !e.data.fields || done) return;
    done = true;
    var f = e.data.fields;
    for (var k in f) {
      if (!/^cf_[a-z0-9_]+$/.test(k)) continue;
      var v = String(f[k]);
      // Classic layouts use setEmbeddedData; the New Survey Taking Experience uses setJSEmbeddedData (saved as __js_ fields).
      try { Qualtrics.SurveyEngine.setEmbeddedData(k, v); } catch (err) {}
      try { Qualtrics.SurveyEngine.setJSEmbeddedData(k, v); } catch (err) {}
    }
    if (frame.parentNode) frame.parentNode.removeChild(frame);
    q.showNextButton();
    q.clickNextButton();
  });
});""" % {"url": GAME_URL, "origin": ORIGIN}


def field(name):
    return {"Description": name, "Type": "Recipient", "Field": name, "VariableType": "String",
            "DataVisibility": [], "AnalyzeText": False}


def main():
    qsf = json.loads(QSF.read_text())
    for el in qsf["SurveyElements"]:
        if el["Element"] == "SQ" and el["Payload"].get("DataExportTag") == "game":
            el["Payload"]["QuestionText"] = PLACEHOLDER
            el["Payload"]["QuestionJS"] = SCRIPT
        if el["Element"] == "FL":
            blocks = [f for f in el["Payload"]["Flow"] if f["Type"] != "EmbeddedData"]
            embedded = {
                "Type": "EmbeddedData",
                "FlowID": "FL_3",
                "EmbeddedData": [field(n) for n in INPUT_FIELDS + FIELDS + ["__js_" + n for n in FIELDS]],
            }
            el["Payload"]["Flow"] = [embedded] + blocks
            el["Payload"]["Properties"]["Count"] = 3
        if el["Element"] == "SO":
            el["Payload"]["BackButton"] = "false"
    QSF.write_text(json.dumps(qsf, indent=2, ensure_ascii=False) + "\n")
    print(f"Wrote {QSF.relative_to(ROOT)}: game at {GAME_URL}, {len(FIELDS)} result fields (+ __js_ copies).")


if __name__ == "__main__":
    main()
