#!/usr/bin/env python3
"""
Validate the exam-profile JSON templates in docs/cbt/profiles/ against the
verified rulebook invariants V-1..V-12 defined in
docs/cbt/15-exam-profile-data-dictionary.md (section 7.2).

Run:  python3 scripts/validate-blueprint-profiles.py
Exit code 0 = all templates valid.
"""
from __future__ import annotations

import json
import re
import sys
from fractions import Fraction
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]

TEMPLATES = [
    "ugc-net-dec-2026.profile.json",
    "gate-cs-2027.profile.json",
    "gate-da-2027.profile.json",
]

# Location-tolerant profile lookup: repo layout (<root>/docs/cbt/profiles) or
# mirrored layout (validator sits next to the profile JSONs).
_CANDIDATES = [
    REPO / "docs" / "cbt" / "profiles",
    Path(__file__).resolve().parent,
]
PROFILE_DIR = next((c for c in _CANDIDATES if (c / TEMPLATES[0]).exists()), _CANDIDATES[0])

KEBAB = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
CODE = re.compile(r"^(UGC-NET-(JUN|DEC)-\d{4}|GATE-(CS|DA)-\d{4})$")
SEMVER = re.compile(r"^\d+\.\d+\.\d+$")
ISO_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
PLACEHOLDERS = ("TODO", "XXX", "【", "undefined", "NaN")

errors: list[str] = []
warnings: list[str] = []


def err(msg: str) -> None:
    errors.append(msg)


def warn(msg: str) -> None:
    warnings.append(msg)


def check_identity(p: dict) -> None:
    if p.get("schemaVersion") != 1:
        err(f"V-1 schemaVersion != 1: {p.get('schemaVersion')}")
    if not KEBAB.match(p.get("id", "")):
        err(f"V-1 id not kebab-case: {p.get('id')}")
    if not CODE.match(p.get("code", "")):
        err(f"V-1 code not canonical: {p.get('code')}")
    if p.get("status") not in ("draft", "published", "retired"):
        err(f"V-1 invalid status: {p.get('status')}")
    if not SEMVER.match(p.get("version", "")):
        err(f"V-1 invalid semver: {p.get('version')}")
    if p.get("family") not in ("UGC_NET", "GATE"):
        err(f"V-1 invalid family: {p.get('family')}")
    expected_authority = "NTA" if p["family"] == "UGC_NET" else "IIT_MADRAS"
    if p.get("authority") != expected_authority:
        err(f"V-1 authority mismatch: {p.get('authority')} != {expected_authority}")
    if p["family"] == "UGC_NET" and not p.get("session"):
        err("V-1 UGC_NET profile requires a session (two cycles per year)")


def leaf_sections(sections: list, depth: int = 0):
    for s in sections:
        children = s.get("children")
        if children:
            yield from leaf_sections(children, depth + 1)
        else:
            yield s, depth


def check_section_tree(p: dict) -> None:
    ids: list[str] = []

    def walk(sections: list, path: str) -> None:
        orders = [s.get("order") for s in sections]
        if orders != list(range(1, len(sections) + 1)):
            err(f"V-3 section order not 1..n at {path}: {orders}")
        for s in sections:
            ids.append(s["id"])
            has_children = bool(s.get("children"))
            if has_children:
                if s.get("questionRules"):
                    err(f"V-3 group section {s['id']} must not carry questionRules")
                if not s.get("language"):
                    err(f"V-3 group section {s['id']} must define language")
                # V-4: group marks == sum of child marks (exact)
                child_sum = sum(c.get("marks", 0) for c in s["children"])
                if child_sum != s.get("marks"):
                    err(f"V-4 group {s['id']} marks {s.get('marks')} != sum(children) {child_sum}")
                walk(s["children"], f"{path}/{s['id']}")
            else:
                if not s.get("questionRules"):
                    err(f"V-3 leaf section {s['id']} has no questionRules")
                qc = s.get("questionCount")
                if qc is None:
                    # V-5: null allowed only where the official pattern fixes marks only
                    allowed_null = {"engineering-mathematics", "computer-science"}
                    if s["id"] not in allowed_null:
                        err(f"V-5 null questionCount not allowed on leaf {s['id']}")
                    warn(f"V-5 {p['code']}/{s['id']}: marks-only section "
                         f"({s.get('marks')} marks); counts are blueprint data")
                else:
                    rules = s["questionRules"]
                    with_count = [r for r in rules if r.get("count") is not None]
                    without_count = [r for r in rules if r.get("count") is None]
                    if with_count and without_count:
                        err(f"V-6 {s['id']}: mixed counted/uncounted rules are ambiguous")
                    elif with_count:
                        # Fixed split: every rule carries a count -> exact reconciliation.
                        total_q = sum(r["count"] for r in with_count)
                        total_m = sum(r["count"] * r["marks"] for r in with_count)
                        if total_q != qc:
                            err(f"V-6 {s['id']}: rules sum to {total_q} questions != questionCount {qc}")
                        if total_m != s.get("marks"):
                            err(f"V-6 {s['id']}: rules sum to {total_m} marks != section marks {s.get('marks')}")
                    else:
                        # Totals-fixed, split-open: official pattern fixes the section
                        # totals (e.g. DA subject 55 Q / 85 M) but not per-rule counts.
                        # Verify totals are achievable with the declared rule marks.
                        rule_marks = sorted({r["marks"] for r in rules})
                        min_m, max_m = qc * rule_marks[0], qc * rule_marks[-1]
                        if not (min_m <= s.get("marks", -1) <= max_m):
                            err(f"V-6 {s['id']}: section marks {s.get('marks')} not achievable "
                                f"with {qc} questions of {rule_marks} marks (range {min_m}..{max_m})")
                        warn(f"V-6 {p['code']}/{s['id']}: totals-fixed, split-open section "
                             f"({qc} Q / {s.get('marks')} M); per-rule counts are blueprint data")

    walk(p["sections"], p["code"])
    if len(ids) != len(set(ids)):
        err(f"V-3 duplicate section ids: {[i for i in ids if ids.count(i) > 1]}")

    # V-2: profile totals == sum of top-level sections
    sec_q = sum(s["questionCount"] or 0 for s in p["sections"])
    sec_m = sum(s["marks"] for s in p["sections"])
    if sec_q != p["totalQuestions"]:
        err(f"V-2 totalQuestions {p['totalQuestions']} != sections sum {sec_q}")
    if sec_m != p["totalMarks"]:
        err(f"V-2 totalMarks {p['totalMarks']} != sections sum {sec_m}")


def check_marking(p: dict) -> None:
    m = p["marking"]
    if m.get("correct") != "full-marks":
        err("V-7 marking.correct must be 'full-marks'")
    inc = m["incorrect"]
    fam = p["family"]
    if fam == "UGC_NET":
        if inc["single"] != {"mode": "none"}:
            err(f"V-7 UGC single negative marking must be none: {inc['single']}")
        if m.get("droppedQuestion") != "award-attempted":
            err(f"V-7 UGC droppedQuestion must be 'award-attempted' "
                f"(bulletin 3.5(6)(c)); got {m.get('droppedQuestion')}")
    else:
        single = inc["single"]
        if single.get("mode") != "fraction-of-question-marks":
            err(f"V-7 GATE single marking mode wrong: {single}")
        else:
            frac = Fraction(single["fraction"]["numerator"], single["fraction"]["denominator"])
            if frac != Fraction(1, 3):
                err(f"V-7 GATE negative fraction must be 1/3: {frac}")
        if inc["multiple"] != {"mode": "none", "partialMarking": False, "requiresExactMatch": True}:
            err(f"V-7 GATE MSQ rule wrong: {inc['multiple']}")
        if inc["numeric"] != {"mode": "none", "partialMarking": False}:
            err(f"V-7 GATE NAT rule wrong: {inc['numeric']}")
        if m.get("droppedQuestion") != "award-all":
            err(f"V-7 GATE droppedQuestion platform policy must be 'award-all'; got {m.get('droppedQuestion')}")
    if not (0 <= m["numeric"]["precision"] <= 6):
        err("V-7 numeric.precision out of range 0..6")


def check_language_navigation(p: dict) -> None:
    lang = p["language"]
    fam = p["family"]
    if fam == "UGC_NET":
        if lang["available"] != ["en", "hi"] or not lang["bilingual"] or lang["fallback"] != "en":
            err(f"V-8 UGC language config wrong: {lang}")
    else:
        if lang["available"] != ["en"] or lang["bilingual"]:
            err(f"V-8 GATE language config wrong: {lang}")

    nav = p["navigation"]
    expected_common = {
        "allowBackwardNavigation": True,
        "allowSectionSwitching": True,
        "allowReviewMarking": True,
        "allowAnswerChange": True,
        "autoSubmitOnExpiry": True,
        "sectionLocking": "none",
        "showQuestionPalette": True,
        "showSectionTimer": False,
        "questionOrder": "fixed",
        "optionOrder": "fixed",
    }
    for k, v in expected_common.items():
        if nav.get(k) != v:
            err(f"V-9 navigation.{k} must be {v}; got {nav.get(k)}")
    expected_calc = "none" if fam == "UGC_NET" else "virtual"
    if nav.get("calculator") != expected_calc:
        err(f"V-9 navigation.calculator must be '{expected_calc}' for {fam}; got {nav.get('calculator')}")


def check_fingerprint(p: dict) -> None:
    code = p["code"]
    if code == "UGC-NET-DEC-2026":
        assert_totals(p, 180, 150, 300)
        p1, p2 = p["sections"]
        if (p1["questionCount"], p1["marks"]) != (50, 100):
            err(f"V-10 Paper I fingerprint wrong: {p1['questionCount']}/{p1['marks']}")
        if (p2["questionCount"], p2["marks"]) != (100, 200):
            err(f"V-10 Paper II fingerprint wrong: {p2['questionCount']}/{p2['marks']}")
        for r in p1["questionRules"] + p2["questionRules"]:
            if r["responseType"] != "single" or r["marks"] != 2:
                err(f"V-10 UGC rules must be single/2 marks: {r}")
        if p["questionTypes"] != ["single"]:
            err("V-10 UGC questionTypes must be ['single'] (no typed/NAT entry)")
    else:  # GATE
        assert_totals(p, 180, 65, 100)
        ga, subject = p["sections"]
        if (ga["questionCount"], ga["marks"]) != (10, 15):
            err(f"V-10 GA fingerprint wrong: {ga['questionCount']}/{ga['marks']}")
        ga_rules = sorted(ga["questionRules"], key=lambda r: r["marks"])
        if ga_rules != [
            {"responseType": "single", "marks": 1, "count": 5},
            {"responseType": "single", "marks": 2, "count": 5},
        ]:
            err(f"V-10 GA rules must be 5x1-mark + 5x2-mark single-correct: {ga_rules}")
        if (subject["questionCount"], subject["marks"]) != (55, 85):
            err(f"V-10 subject fingerprint wrong: {subject['questionCount']}/{subject['marks']}")
        if code == "GATE-CS-2027":
            em, core = subject["children"]
            if (em["marks"], em["questionCount"]) != (13, None):
                err(f"V-10 EM fingerprint wrong: {em}")
            if (core["marks"], core["questionCount"]) != (72, None):
                err(f"V-10 CS core fingerprint wrong: {core}")
            if em["kind"] != "engineering-mathematics":
                err("V-10 EM section kind wrong")
        else:  # GATE-DA-2027
            if subject.get("children"):
                err("V-10 DA subject must be a single 85-mark leaf (no EM component)")
            if (subject["marks"], subject["questionCount"]) != (85, 55):
                err("V-10 DA subject fingerprint wrong")
        if set(p["questionTypes"]) != {"single", "multiple", "numeric"}:
            err(f"V-10 GATE questionTypes must include all three: {p['questionTypes']}")


def assert_totals(p: dict, minutes: int, questions: int, marks: int) -> None:
    if p["durationMinutes"] != minutes:
        err(f"V-10 durationMinutes must be {minutes}; got {p['durationMinutes']}")
    if p["totalQuestions"] != questions:
        err(f"V-10 totalQuestions must be {questions}; got {p['totalQuestions']}")
    if p["totalMarks"] != marks:
        err(f"V-10 totalMarks must be {marks}; got {p['totalMarks']}")


def check_sources(p: dict) -> None:
    srcs = p.get("sources", [])
    if len(srcs) < 2:
        err("V-11 fewer than 2 sources")
    for s in srcs:
        if not s.get("title") or not s.get("url", "").startswith("https://"):
            err(f"V-11 bad source entry: {s}")
        if s.get("documentType") not in ("information-bulletin", "pattern", "syllabus", "faq", "other"):
            err(f"V-11 bad documentType: {s.get('documentType')}")
        if not ISO_DATE.match(s.get("retrievedAt", "")):
            err(f"V-11 bad retrievedAt: {s.get('retrievedAt')}")
        expected = "NTA" if p["family"] == "UGC_NET" else "IIT_MADRAS"
        if s.get("authority") != expected:
            err(f"V-11 source authority {s.get('authority')} != {expected}")
    fam_urls = {
        "UGC_NET": ["ugcnet.nta.nic.in", "ugcnetonline.in", "cdnbbsr.s3waas.gov.in"],
        "GATE": ["gate2027.iitm.ac.in", "gate2027ib.iitm.ac.in"],
    }
    if not any(any(dom in s["url"] for dom in fam_urls[p["family"]]) for s in srcs):
        err("V-11 no official-authority source URL found")


def check_instructions(p: dict) -> None:
    instr = p.get("instructions", [])
    if not instr:
        err("V-12 instructions must not be empty")
    blob = json.dumps(p, ensure_ascii=False)
    for ph in PLACEHOLDERS:
        if ph in blob:
            err(f"V-12 placeholder marker found in profile: {ph}")


def validate(path: Path) -> None:
    print(f"--- {path.name} ---")
    try:
        p = json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:  # noqa: BLE001
        err(f"JSON parse failure: {exc}")
        return
    err_before, warn_before = len(errors), len(warnings)
    check_identity(p)
    check_section_tree(p)
    check_marking(p)
    check_language_navigation(p)
    check_fingerprint(p)
    check_sources(p)
    check_instructions(p)
    n_err, n_warn = len(errors) - err_before, len(warnings) - warn_before
    if n_err == 0 and n_warn == 0:
        print("  PASS — all invariants V-1..V-12 satisfied")
    elif n_err == 0:
        print(f"  PASS — all invariants satisfied ({n_warn} advisory note(s))")
    else:
        print(f"  FAIL — {n_err} error(s) (see report)")


def main() -> int:
    for name in TEMPLATES:
        validate(PROFILE_DIR / name)
    print()
    for w in warnings:
        print(f"WARNING: {w}")
    if errors:
        print(f"\nVALIDATION FAILED — {len(errors)} error(s):")
        for e in errors:
            print(f"  - {e}")
        return 1
    print(f"\nAll {len(TEMPLATES)} templates valid: " + ", ".join(TEMPLATES))
    return 0


if __name__ == "__main__":
    sys.exit(main())
