"""Adds the Study 1 parameter blocks P1-P3 and their seven configurations to the arm CSVs.

Source: Zhiwei's "Shipping Game: Study Design Update" (configurations, market settings,
selective forwarding rule) and shared/arms/source/south_behavior.xlsx (South's reporting and
shipment lookups). Re-run after the workbook or the design changes, then rebuild:

    python3 scripts/import_south_workbook.py [path/to/south_behavior.xlsx]
    node scripts/build-arms.mjs

Existing P* rows are replaced; the B* rows are left alone (they get an empty `market`
column, meaning "the same in both markets"). Standard library only.
"""

import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ARMS = ROOT / "shared" / "arms"
WORKBOOK = Path(sys.argv[1]) if len(sys.argv) > 1 else ARMS / "source" / "south_behavior.xlsx"

# Shared by all three blocks (design doc, Sec 2).
B, GAMMA = 50, 0.4
# Same spec-points scale and shipment range as the B blocks.
C, BASE, AMIN, AMAX = 0.0008, 100, -175, 175

# block: (z_L, z_H, p, q, situation names in id order)
BLOCKS = {
    "P1": (55, 85, 0.30, 0.50, ["Large increase", "Small increase", "Small decrease", "Large decrease"]),
    "P2": (5, 75, 0.35, 0.20, ["Always increase", "Increase if high", "Decrease if high", "Always decrease"]),
    "P3": (25, 75, 0.20, 0.80, ["Always increase", "Increase if high", "Decrease if high", "Always decrease"]),
}

# config: (block, timing, forwarding, suggestion on, allocation within its block)
CONFIGS = {
    "P1_E0": ("P1", "early", "unchanged", 0, 0.50),
    "P1_D0": ("P1", "delayed", "unchanged", 0, 0.35),
    "P1_D1": ("P1", "delayed", "unchanged", 1, 0.15),
    "P2_B0": ("P2", "basic", "unchanged", 0, 0.50),
    "P2_D0": ("P2", "delayed", "unchanged", 0, 0.50),
    "P3_B0": ("P3", "basic", "unchanged", 0, 0.50),
    "P3_S0": ("P3", "basic", "selective", 0, 0.50),
}

# P3_S0's forwarding rule (design doc, Sec 2): sent id -> delivered id, per market.
SELECTIVE = {"low": [0, 3, 0, 3], "high": [1, 0, 3, 2]}

MARKET_COL = {"Low": "low", "High": "high", "Not announced": ""}


def read_sheets(path):
    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    rel = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"
    z = zipfile.ZipFile(path)
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", ns):
            shared.append("".join(t.text or "" for t in si.iter(f"{{{ns['m']}}}t")))
    rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
    out = {}
    for sheet in ET.fromstring(z.read("xl/workbook.xml")).find("m:sheets", ns):
        target = rels[sheet.get(rel)].lstrip("/")
        target = target if target.startswith("xl/") else "xl/" + target
        rows = []
        for row in ET.fromstring(z.read(target)).iter(f"{{{ns['m']}}}row"):
            cells = []
            for c in row.findall("m:c", ns):
                v, inline = c.find("m:v", ns), c.find("m:is", ns)
                if c.get("t") == "s" and v is not None:
                    cells.append(shared[int(v.text)])
                elif inline is not None:
                    cells.append("".join(t.text or "" for t in inline.iter(f"{{{ns['m']}}}t")))
                else:
                    cells.append(v.text if v is not None else "")
            rows.append(cells)
        out[sheet.get("name")] = rows
    return out


def table(rows, first_header):
    """Rows after the header row whose first cell is first_header, as dicts."""
    start = next(i for i, r in enumerate(rows) if r and r[0] == first_header)
    head = rows[start]
    return [dict(zip(head, r)) for r in rows[start + 1 :] if r and r[0] in CONFIGS]


def num(x):
    f = float(x)
    return str(int(f)) if f == int(f) else str(f)


class Csv:
    """A CSV file kept in its own line endings, with P* rows replaced."""

    def __init__(self, name, add_column=None):
        self.path = ARMS / name
        text = self.path.read_bytes().decode()
        self.nl = "\r\n" if "\r\n" in text else "\n"
        lines = text.strip().splitlines()
        self.head = lines[0].split(",")
        self.rows = [l for l in lines[1:] if not l.startswith("P")]
        if add_column and add_column[0] not in self.head:
            self.head.append(add_column[0])
            self.rows = [f"{r},{add_column[1]}" for r in self.rows]

    def add(self, *cells):
        assert len(cells) == len(self.head), (self.path.name, cells)
        self.rows.append(",".join(str(c) for c in cells))

    def save(self):
        self.path.write_bytes((self.nl.join([",".join(self.head), *self.rows]) + self.nl).encode())


def main():
    sheets = read_sheets(WORKBOOK)
    reports = table(sheets["Report rules"], "Configuration")
    ships = table(sheets["Shipment rules"], "Configuration")

    arms = Csv("arms.csv")
    if "timing" not in arms.head:
        arms.head += ["timing", "allocation"]
        arms.rows = [f"{r},basic," for r in arms.rows]
    targets = Csv("targets.csv")
    messages = Csv("message_rules.csv", ("market", ""))
    forwarding = Csv("forwarding_rules.csv")
    shipments = Csv("opponent_shipments.csv", ("market", ""))

    for block, (zl, zh, p, q, names) in BLOCKS.items():
        want = [(zl + B, zh + B, q / 2), (zl - B, zh - B, (1 - q) / 2), (-(zl - B), -(zh - B), (1 - q) / 2), (-(zl + B), -(zh + B), q / 2)]
        for sid, (lo, hi, prob) in enumerate(want):
            targets.add(block, sid, names[sid], round(prob, 10), float(lo), float(hi), sid)

    for cid, (block, timing, fwd, rec, alloc) in CONFIGS.items():
        zl, zh, p, q, names = BLOCKS[block]
        arms.add(cid, block, fwd, rec, zl, zh, p, B, q, GAMMA, C, BASE, AMIN, AMAX, timing, alloc)

        for market in ("low", "high"):
            for sent in range(4):
                delivered = SELECTIVE[market][sent] if fwd == "selective" else sent
                forwarding.add(cid, market, sent, delivered)

        rep = [r for r in reports if r["Configuration"] == cid]
        assert len(rep) in (4, 8), (cid, len(rep))
        for r in rep:
            sid = int(float(r["Situation ID"]))
            assert r["South's situation"] == names[sid], (cid, r)
            messages.add(cid, sid, int(float(r["Message ID sent"])), MARKET_COL[r["Market when reporting"]])

        shp = [r for r in ships if r["Configuration"] == cid]
        assert len(shp) in (16, 32), (cid, len(shp))
        for r in shp:
            sid = int(float(r["Situation ID"]))
            assert r["South's situation"] == names[sid], (cid, r)
            shipments.add(cid, sid, int(float(r["Received ID"])), num(r["Shipment (crates)"]), MARKET_COL[r["Market when shipping"]])

    for f in (arms, targets, messages, forwarding, shipments):
        f.save()
    print(f"Added {len(CONFIGS)} P configurations from {WORKBOOK.name}.")


if __name__ == "__main__":
    main()
