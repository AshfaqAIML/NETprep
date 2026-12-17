# Course checkers

Every number in every chapter of this course — traces, tables, counts, timings and the
numeric answers of the practice questions — was recomputed by a checker script before
publication. The chapters cite these checkers by name (for example *"machine-verified in
the project's checker (verify_cd.py, 243 checks across the volume)"*), and this folder is
where those checkers live. Each one recomputes its volume's anchors from first principles
(real tokenizers, real automata, real algorithm simulations), not by re-reading the
chapter's own numbers.

## The five volume checkers

| Checker | Subject | Checks | What it recomputes |
| --- | --- | --- | --- |
| `verify_toc.py` | 07 - Theory of Computation | 168 | DFA/NFA traces and languages, subset construction, 2^k blow-up machines (verified minimal), Thompson epsilon-NFA closures, partition-refinement minimisation runs, leftmost-derivation enumeration (ambiguity counts), PDA configuration traces, the 15-cell CYK table, product constructions, both pumping lemmas executed exhaustively (all six splits of 000111 at p=3; all 37 splits of aabbcc at p=2), Myhill-Nerode witnesses, the M1 Turing machine traced configuration by configuration, and the 127-string decider sweep. |
| `verify_cd.py` | 08 - Compiler Design | 243 | A real maximal-munch tokenizer (every token stream, count, symbol-table list and error position), FIRST/FOLLOW fixpoints, the 13-cell LL(1) table and the 11-production parse of id+id*id, the canonical LR(0) collection of G3 item by item, the SLR table (6 shifts / 7 reduces / 1 accept) and the cdd shift-reduce trace, the G4 exhibit (exactly one SLR conflict on '='; 14 LR(1) states, zero conflicts), G3's LR(1)=10 and LALR=7 counts, the dangling-else conflict, SDD calculator values, postfix scheme outputs, addtype counts, activation-record sums (52/36/24), the stack-pointer trace, parameter-passing outcomes, static-link hops, TAC executions, array offsets, comparison counts, the while loop's 11 executed instructions, leaders/CFGs, statement and block liveness fixpoints (3 rounds), CSE with both versions executed, the constant chain, copy propagation with its kill, peephole eliminations and the DCE cascade. |
| `check-os.py` | 09 - Operating Systems | 85 | fork() process/print counts, Peterson model-checked over all interleavings, producer-consumer semaphore traces, the Banker's algorithm (safe sequence and grant/deny verdicts), the detection algorithm, five CPU schedulers and six disk schedulers on the fixed workloads, allocation-fit traces, TLB and page-fault effective access times, page replacement with Belady's anomaly, and the file-system arithmetic (i-node reach, bitmaps, RAID, disk timing). |
| `check-db.py` | 10 - Databases | 55 | ER mapping table counts, algebra/calculus/SQL query results on the fixed sample database, attribute closures and candidate keys, BCNF/3NF decomposition verdicts, blocking factors and multilevel-index ladders, a full order-3 B+ tree insert simulation, precedence-graph serializability, and log-recovery undo/redo lists. |
| `check-cn.py` | 11 - Computer Networks | 75 | Transmission/propagation delays, store-and-forward totals, BDP, encapsulation overhead, bit/byte stuffing, 2D parity, the Internet checksum, the CRC remainder, Hamming (7,4) encode-and-correct, sliding-window utilization, ALOHA maxima, CSMA/CD minimum frames and backoff, subnetting/VLSM/longest-prefix-match, fragmentation offsets, IPv6 compression, Dijkstra and distance-vector traces, count-to-infinity, TCP flow control, slow-start/AIMD traces, and HTTP page-timing arithmetic. |

Run any of them with Python 3 (standard library only, no dependencies):

```bash
python3 checkers/verify_toc.py
python3 checkers/verify_cd.py
python3 checkers/check-os.py
python3 checkers/check-db.py
python3 checkers/check-cn.py
```

Each prints one `ok` line per verified anchor and finishes with `ALL n CHECKS PASSED`.

## The two audit scripts

| Script | What it verifies |
| --- | --- |
| `audit-structure.py` | Every chapter file has its sections numbered in order, a summary-and-revision heading, the `### Ten practice questions` block with exactly Q1..Q10, a `<details>` answer key, no leftover placeholders, and a matching PDF next to the `.md`. |
| `audit-pdf.py` | Every PDF opens, its page count is sane, its metadata title and cover carry the chapter's title, and its tail contains the answer key. (Requires `pypdf`.) |

```bash
python3 checkers/audit-structure.py 07-Theory-of-Computation 08-Compiler-Design
python3 checkers/audit-pdf.py 07-Theory-of-Computation 08-Compiler-Design
```

Both scripts take the unit folder names as arguments and audit every `ch*.md` inside them;
run them with no arguments to audit units 08-11, or pass all twelve unit names for the
whole course.

## Verification status

- Units 07-11 (28 chapters): fully covered by the five committed checkers above — 626
  machine-verified anchors, every chapter's numbers and every computable practice answer.
- Units 00-06 (32 chapters): each volume's chapters were machine-verified during their own
  writing sessions (the chapters say so where they cite a checker), and the two audit
  scripts above pass on all of them today; their volume checkers predate the
  repository-commit habit and are being restored here progressively.
- All 60 chapter PDFs pass `audit-pdf.py`; all 60 chapter markdown files pass
  `audit-structure.py`.

## How the numbers in a chapter get verified

The method, used for every volume: write the checker FIRST (or alongside), recompute every
quantitative claim the chapter makes — every trace line, every set, every count, every
answer-key letter — and only then print the chapter. If a checker and a chapter ever
disagree, the chapter is wrong and gets fixed, then the PDF is regenerated from the
corrected markdown. The three fixes made by the first full-course verification pass
(December 2026) are living proof of the method: a wrong postfix string for `2 * 3 * 4`, a
wrong membership example for the 2^k blow-up machine, and a mis-traced PDA rejection.
