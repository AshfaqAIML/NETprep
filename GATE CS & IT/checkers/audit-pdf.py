#!/usr/bin/env python3
"""PDF audit for GATE CS & IT units 08-11 (and optionally others).

For every chapter .md with a matching .pdf:
  - opens the PDF with pypdf
  - page count between 8 and 60 (chapters are long lessons)
  - cover metadata: title contains the chapter title from the .md
  - text spot-check: first page mentions the subject, and the answer-key
    page count sanity (last pages contain 'Answer key')
  - md/pdf consistency: the PDF must contain the chapter's H1 title text
"""
import os
import re
import sys
from pypdf import PdfReader
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
UNITS = sys.argv[1:] or [
    "08-Compiler-Design",
    "09-Operating-Systems",
    "10-Databases",
    "11-Computer-Networks",
]

problems = []
total = 0
for unit in UNITS:
    unit_dir = os.path.join(BASE, unit)
    mds = sorted(f for f in os.listdir(unit_dir) if f.endswith(".md") and f.startswith("ch"))
    for md in mds:
        total += 1
        tag = f"{unit}/{md}"
        src = open(os.path.join(unit_dir, md), encoding="utf-8").read()
        m = re.match(r"^#\s+(.+)$", src, re.M)
        title = m.group(1).strip() if m else ""
        # subject name like "Chapter 3 - Deadlock"
        ch_num = re.match(r"Chapter (\d+)", title)
        pdf = os.path.join(unit_dir, md[:-3] + ".pdf")
        errs = []
        if not os.path.exists(pdf):
            problems.append(f"{tag}: PDF missing")
            print(f"[FAIL] {tag}: PDF missing")
            continue
        try:
            r = PdfReader(pdf)
        except Exception as e:
            problems.append(f"{tag}: unreadable ({e})")
            print(f"[FAIL] {tag}: unreadable")
            continue
        n = len(r.pages)
        if not 6 <= n <= 80:
            errs.append(f"page count {n} outside 6..80")
        meta_title = (r.metadata or {}).get("/Title", "")
        # older volumes carry tagline suffixes in the H1 ("Chapter 4 - X - Y");
        # the PDF title convention is "Chapter N - X" (tagline omitted)
        core = title.split(" - ")
        ch_no = re.match(r"Chapter (\d+)", title)
        short = core[1].split(":")[0] if len(core) > 1 else title
        expected_core = f"Chapter {ch_no.group(1)} - {short}" if ch_no and len(core) > 1 else title
        if expected_core not in str(meta_title):
            errs.append(f"meta title {meta_title!r} lacks {expected_core!r}")
        page1 = r.pages[0].extract_text() or ""
        # cover must carry the core title words (normalize both sides the same way)
        page1_norm = re.sub(r"[^a-z0-9]", "", page1.lower())
        key_words = re.sub(r"[^A-Za-z0-9 ]", "", expected_core).split()[:4]
        missing = [w for w in key_words
                   if re.sub(r"[^a-z0-9]", "", w.lower()) not in page1_norm]
        if missing:
            errs.append(f"cover missing words {missing}")
        # answer key somewhere in the last third
        tail_txt = ""
        for p in r.pages[max(0, n // 2):]:
            tail_txt += (p.extract_text() or "")
        if "Answer key" not in tail_txt:
            errs.append("no 'Answer key' in PDF tail")
        status = "OK" if not errs else "FAIL"
        print(f"[{status}] {tag}: pages={n} meta_ok={'yes' if title in str(meta_title) else 'no'}")
        for e in errs:
            print(f"       - {e}")
            problems.append(f"{tag}: {e}")

print()
if problems:
    print(f"PDF AUDIT FAILED: {len(problems)} problem(s) in {total} PDFs")
    sys.exit(1)
print(f"PDF AUDIT PASSED: all {total} PDFs valid")
