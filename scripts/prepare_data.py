"""Prepare raw CSVs in data/ into public/data/ (the files the app loads).

Format repairs and documented row filters only; values are never changed:
- cwurData.csv: two rows quote the institution name without escaping inner quotes
  ("University of Eastern Piedmont "Amedeo Avogadro""), which shifts every later column
  in strict CSV parsers. Lone inner quotes are escaped and rows rewritten with standard quoting.
- cwurData.csv: only 2014 and 2015 are kept. 2012-2013 ranked 100 universities with a different
  methodology (no broad-impact measure), so they are not comparable with the 1,000-university editions.

Run from the repo root:  python3 scripts/prepare_data.py
"""
import csv, io, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW, OUT = ROOT / "data", ROOT / "public" / "data"

QUOTED = re.compile(r'(^|,)"(.*?)"(?=,|$)')
LONE_QUOTE = re.compile(r'(?<!")"(?!")')

def repair_inner_quotes(line: str) -> str:
    # Escape lone quotes inside quoted fields (RFC 4180): "A "B"" becomes "A ""B""".
    def fix(m):
        inner = m.group(2)
        if LONE_QUOTE.search(inner.replace('""', '')):
            parts = inner.split('""')  # keep already-escaped quotes as they are
            inner = '""'.join(LONE_QUOTE.sub('""', p) for p in parts)
        return f'{m.group(1)}"{inner}"'
    return QUOTED.sub(fix, line)

def prepare(src: str, dst: str, keep=lambda row: True):
    lines = (RAW / src).read_text(encoding="utf-8-sig").splitlines()
    header = next(csv.reader([lines[0]]))
    rows, repaired, dropped = [], 0, 0
    for line in lines[1:]:
        if not line.strip():
            continue
        fixed = repair_inner_quotes(line)
        repaired += fixed != line
        row = next(csv.reader([fixed], strict=True))
        if len(row) != len(header):
            raise ValueError(f"{src}: {len(row)} fields instead of {len(header)}: {line[:80]}")
        record = dict(zip(header, row))
        if keep(record):
            rows.append(row)
        else:
            dropped += 1
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(header)
    w.writerows(rows)
    (OUT / dst).write_text(buf.getvalue(), encoding="utf-8")
    print(f"{src} -> public/data/{dst}: {len(rows)} rows kept, {dropped} filtered out, {len(header)} columns, {repaired} repaired")

prepare("cwurData.csv", "cwur.csv", keep=lambda r: int(r["year"]) >= 2014)
prepare("global_patient_health_lifestyle_risk_dataset.csv", "patients.csv")
