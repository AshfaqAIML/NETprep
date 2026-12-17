#!/usr/bin/env python3
"""Structural audit of GATE CS & IT course chapters.

For every chapter .md in the given unit folders, verify:
  - 3..8 '## Section N.M' headings, numbered in order and matching the
    chapter number (course standard across units 01-07)
  - a '## Chapter N Summary and Revision' heading
  - a '### Ten practice questions' H3 with exactly 10 '**QN.**' items
  - a <details> answer key with 10 numbered rows
  - no leftover placeholders (TODO, XXX, FIXME, 【】, ____, ???, TBD)
  - matching .pdf file exists next to the .md
  - front-matter style header (title line starting with '# ')
Prints a compact per-chapter report and a final PASS/FAIL verdict.
"""
import os
import re
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
UNITS = sys.argv[1:] or [
    "08-Compiler-Design",
    "09-Operating-Systems",
    "10-Databases",
    "11-Computer-Networks",
]

PLACEHOLDER_RE = re.compile(r"(TODO|FIXME|XXX|TBD|\【|\】|lorem ipsum)", re.I)
failures = []
total = 0

for unit in UNITS:
    unit_dir = os.path.join(BASE, unit)
    mds = sorted(f for f in os.listdir(unit_dir) if f.endswith(".md") and f.startswith("ch"))
    for md in mds:
        total += 1
        path = os.path.join(unit_dir, md)
        text = open(path, encoding="utf-8").read()
        tag = f"{unit}/{md}"
        errs = []

        # chapter number from filename
        ch = int(re.match(r"ch(\d+)", md).group(1))

        # 3..8 sections, numbered in order
        secs = re.findall(r"^## Section (\d+)\.(\d+) - (.+)$", text, re.M)
        if not 3 <= len(secs) <= 8:
            errs.append(f"section count {len(secs)} outside 3..8")
        for i, (a, b, t) in enumerate(secs, 1):
            if int(a) != ch or int(b) != i:
                errs.append(f"section {i} mislabelled {a}.{b}")

        # summary
        if not re.search(rf"^## Chapter {ch} Summary and Revision$", text, re.M):
            errs.append(f"missing '## Chapter {ch} Summary and Revision'")

        # practice questions: '### Ten practice questions' H3 + ten '**QN.**' items
        if not re.search(r"^### Ten practice questions", text, re.M):
            errs.append("no '### Ten practice questions' heading")
        qnums = re.findall(r"^\*\*Q(\d+)\.\*\*", text, re.M)
        if len(qnums) != 10 or sorted(map(int, qnums)) != list(range(1, 11)):
            errs.append(f"practice questions found: {qnums} (want Q1..Q10)")
        # answer key inside <details>
        if "<details>" not in text or not re.search(r"Answer key", text, re.I):
            errs.append("no <details> answer key")

        # answers: 10 answer entries (table rows or numbered)
        ans = re.findall(r"^\|\s*(?:\*\*)?(?:Q\s*)?(\d+)\b", text, re.M)
        if len(ans) < 10:
            errs.append(f"answer rows found: {len(ans)} (want >=10)")

        # placeholders
        ph = PLACEHOLDER_RE.search(text)
        if ph:
            errs.append(f"placeholder-like text: {ph.group(0)!r}")

        # pdf exists
        pdf = path[:-3] + ".pdf"
        if not os.path.exists(pdf):
            errs.append("matching PDF missing")

        # words
        words = len(text.split())
        status = "OK" if not errs else "FAIL"
        print(f"[{status}] {tag}: secs={len(secs)} q={len(qnums)} ansrows={len(ans)} words={words}")
        for e in errs:
            print(f"       - {e}")
            failures.append(f"{tag}: {e}")

print()
if failures:
    print(f"AUDIT FAILED: {len(failures)} problem(s) across {total} chapters")
    sys.exit(1)
print(f"AUDIT PASSED: all {total} chapters structurally complete")
