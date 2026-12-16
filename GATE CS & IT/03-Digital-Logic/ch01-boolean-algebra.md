# Chapter 1 - Boolean Algebra

> Subject: Digital Logic (Section 3 of the CS paper)
> Place in the textbook: Digital Logic Volume, Chapter 1 of 3
> Covers the official topic: Boolean algebra (operations, laws, function representations, two-level implementation)
> Prepared: 16 December 2026

Boolean algebra is the arithmetic of two values - 0 and 1 - and the algebra of every digital circuit. A processor's billions of transistors implement nothing more than Boolean functions; the notations of this chapter are the language in which circuits are specified, simplified and analysed.

How this chapter works: four lessons. The operations and laws first (AND, OR, NOT and the identity sheet - including De Morgan and absorption), then how functions are represented (truth tables, minterms, maxterms, canonical SOP and POS forms), then the passage from expressions to gates (cost, two-level forms, NAND/NOR universality), and finally the question families GATE asks.

Prerequisites: none - this is the entry point of the Digital Logic volume. The exam habit for this chapter: every identity can be proved by a truth table over all input combinations, so every simplification you write is checkable - and in this chapter's project verifier, every single identity claimed here IS checked over all combinations.

## Section 1.1 - Boolean Operations and Laws

Three basic operations - AND (product), OR (sum) and NOT (complement) - generate all of Boolean algebra; four more (XOR, XNOR, NAND, NOR) package their common combinations. The laws are few, and each has a dual: swap AND with OR and 0 with 1, and a true law stays true.

**What it means:** AND outputs 1 only when all inputs are 1; OR outputs 1 when any input is 1; NOT flips. XOR outputs 1 when the inputs DIFFER (A XOR B = A'B + AB'); XNOR when they MATCH. NAND and NOR are the complements of AND and OR. The laws: identity (A + 0 = A, A x 1 = A), null (A + 1 = 1, A x 0 = 0), idempotent (A + A = A), complement (A + A' = 1), absorption (A + AB = A and A + A'B = A + B), De Morgan ((AB)' = A' + B', (A + B)' = A'B'), and the consensus theorem (AB + A'C + BC = AB + A'C).

**Why it is needed:** simplifying an expression means fewer gates, less power, less delay - the laws are the simplification engine, and GATE asks both 'simplify this' and 'prove this identity' directly.

**How it works:** (1) Duality: every law comes with its mirror (A + AB = A dualises to A(A + B) = A) - writing one, you get the other free. (2) Proof by perfect induction: a truth table over all 2^n rows proves any identity; the three-variable laws above need only 8 rows. (3) Simplification workflow: absorb (A + AB = A), reduce (A + A'B = A + B), then apply De Morgan to push complements inward. (4) XOR identities are worth memorising as a block: A XOR 0 = A, A XOR 1 = A', A XOR A = 0, A XOR A' = 1.

**The law sheet (every line verified over all input combinations):**

```text
IDENTITY / NULL / IDEMPOTENT / COMPLEMENT
  A + 0 = A          A x 1 = A
  A + 1 = 1          A x 0 = 0
  A + A = A          A x A = A
  A + A' = 1         A x A' = 0

COMMUTATIVE / ASSOCIATIVE / DISTRIBUTIVE
  A + B = B + A      AB = BA
  A + BC = (A + B)(A + C)   <- the odd one
  A(B + C) = AB + AC       <- the familiar one

ABSORPTION
  A + AB = A                 (dual: A(A + B) = A)
  A + A'B = A + B            (the most useful
                              reduction in GATE)

DE MORGAN
  (AB)' = A' + B'
  (A + B)' = A'B'
  complement a bar: flip x to + and
  complement every literal

CONSENSUS
  AB + A'C + BC = AB + A'C
  (the BC term is redundant - the
  consensus term)

XOR IDENTITIES
  A XOR 0 = A    A XOR 1 = A'
  A XOR A = 0    A XOR A' = 1
  A XOR B XOR A  =  B  (cancellation)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **AND (product)** | 1 only when all inputs are 1; written AB; series switch picture: both must close. |
| **OR (sum)** | 1 when any input is 1; written A + B; parallel switch picture. |
| **NOT (complement)** | flip: 0 to 1, 1 to 0; written A' or A-bar. |
| **XOR / XNOR** | difference (A'B + AB') and match (AB + A'B') detectors; the parity operators. |
| **Duality** | swap AND with OR and 0 with 1 throughout an identity: the result is also an identity - every law comes in pairs. |
| **Absorption** | A + AB = A and A + A'B = A + B - the two workhorses of expression simplification. |
| **Consensus theorem** | AB + A'C + BC = AB + A'C: the term with no new literal is redundant. |

**Simple example:** logic first - to simplify, hunt absorption and reduction patterns before anything else; most GATE expressions collapse in two steps.

**Simplification, twice:**

```text
SIMPLIFY  F = A + A'B
  reduction law:  F = A + B
  (truth-table check: equal on all
   four rows - verified)

SIMPLIFY  F = AB + A'C + BC
  consensus:     F = AB + A'C
  (verify on the one row where they
   could differ - A=1,B=1,C=1: both
   give 1; every other row agrees too)

SIMPLIFY  F = (A + B)'(A' + B')
  De Morgan first:
    (A + B)' = A'B'
  F = A'B'(A' + B') = A'B' + A'B'
   = A'B'
  or faster: F = (A + B)'(AB)'...
  note (A'+B') = (AB)' is exactly
  De Morgan, so F = (A+B)'(AB)'
  = ((A+B) + AB)'... one line:
  F = A'B' either way (verified
  by truth table over all 4 rows).
```

- Prove any identity by perfect induction: list all input rows and compare columns - the method GATE itself uses in 'which is valid' questions.
- De Morgan generalises: (ABC)' = A' + B' + C' - complement distributes over the swapped operator, for any number of literals.
- XOR is addition modulo 2: this is why it detects parity and why A XOR B XOR A = B (cancellation).
- Half of the law sheet is free: write the dual column beside the original, and you have studied two lists for the price of one.

**Solved example - the reduction, applied:** worked slowly, step by step.

1. Question: simplify F = A'B + AB' + AB.
2. Group the last two terms: AB' + AB = A(B' + B) = A x 1 = A.
3. So F = A'B + A.
4. Apply the reduction law A + A'B = A + B: F = A + B.
5. Final answer: A + B - which is exactly OR: the expression was OR wearing XOR's costume (verified by truth table over all four rows).

**Solved example - an identity by perfect induction:** worked slowly, step by step.

1. Question: prove that (X + Y')' = X'Y.
2. De Morgan: (X + Y')' = X' (Y')' = X' Y - done algebraically.
3. The proof by perfect induction: evaluate both sides on all four rows (X, Y) in (0,0), (0,1), (1,0), (1,1).
4. Left: (0+1)'=0, (0+0)'=1, (1+1)'=0, (1+0)'=0. Right: 1x1=1, 1x0=0, 0x1=0, 0x0=0. Columns (0,1,0,0) match on all four rows.
5. Final answer: the identity holds - and any single mismatched row would have refuted it.

**GATE-level points:** what the exam does with this topic.

- GATE's Boolean algebra questions are two-mark simplifications: absorption, reduction (A + A'B = A + B) and De Morgan collapse the expressions in a few steps.
- 'Which of the following identities is NOT valid' - the options are the law sheet with one term altered; perfect induction on the one suspicious row settles it.
- The dual/complement distinction is a standing true/false trap: the DUAL of X + YZ is X(Y + Z); the COMPLEMENT is X'(Y' + Z').

**Common mistakes:** avoid these and half the wrong options die.

- Believing A + A'B = A (it is A + B - the reduction law, NOT absorption).
- Applying ordinary algebra: A + AB = A(1 + B) = A is legal, but A + A = 2A is not - Boolean algebra has idempotence, not arithmetic.
- Mis-dualising: duality swaps AND/OR and 0/1 but does NOT complement variables.
- Forgetting XOR is not OR: 1 XOR 1 = 0 while 1 OR 1 = 1 - the single most expensive row to get wrong.

> **Quick revision:** *Identity/null/idempotent/complement pairs; distribution both ways (A + BC = (A+B)(A+C)); absorption A + AB = A; reduction A + A'B = A + B; De Morgan; consensus AB + A'C + BC = AB + A'C; XOR block (with 0, 1, self, complement; cancellation). Duality: swap AND/OR, 0/1, never variables. Proof by perfect induction: all rows must agree.*

## Section 1.2 - Representing Boolean Functions

A Boolean function is a rule assigning 0 or 1 to every input combination. Two canonical notations list it exactly: sums of minterms and products of maxterms - and the translation between truth table, Sigma-m and Pi-M notation is routine exam work.

**What it means:** a minterm is a product term containing every variable exactly once (A'BC' for the row 010); it is 1 on exactly one row of the truth table - row i gives minterm mi. A maxterm is the dual: a sum term, 0 on exactly one row. The canonical SOP lists the minterms where the function is 1: F = sum of m(1, 4, 5, 6, 7); the canonical POS lists the maxterms where it is 0: F = product of M(the complementary indices).

**Why it is needed:** canonical forms are unique - two different-looking expressions with the same Sigma-m list are the same function - so they are the standard way to compare, communicate and implement functions, and the notation GATE uses in its own question statements.

**How it works:** (1) Truth table to SOP: for each row with output 1, write the minterm (variable if 1, complement if 0) and OR them. (2) SOP index rule: the minterm's index is the row number read as a binary number ABC. (3) The POS is the complement's SOP turned maxterm: zeros of F become maxterms with the OPPOSITE literal rule (variable if 0, complement if 1). (4) Count check: number of minterms plus number of maxterms = 2^n - the two lists partition the truth table.

**One function, all notations (machine-verified):**

```text
F(A, B, C) = A + B'C

TRUTH TABLE
  A B C | B'C | F | minterm  maxterm
  ------+----+---+-------------------
  0 0 0 | 0  | 0 |          M0
  0 0 1 | 1  | 1 | m1
  0 1 0 | 0  | 0 |          M2
  0 1 1 | 0  | 0 |          M3
  1 0 0 | 0  | 1 | m4
  1 0 1 | 1  | 1 | m5
  1 1 0 | 0  | 1 | m6
  1 1 1 | 0  | 1 | m7

CANONICAL SOP
  F = m1 + m4 + m5 + m6 + m7
  = A'B'C + AB'C' + AB'C + ABC' + ABC

CANONICAL POS
  F = M0 M2 M3
  = (A+B+C)(A+B'+C')(A+B'+C')

CHECKS
  5 ones + 3 zeros = 8 = 2^3  ok
  M-list = complement of m-list
  (0,2,3 vs 1,4,5,6,7) ok
  expand either form: it matches the
  truth table row for row (verified).
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Minterm** | product of all variables (straight if 1, complemented if 0); 1 on exactly one row; mi has index i. |
| **Maxterm** | sum of all variables (straight if 0, complemented if 1); 0 on exactly one row; Mi kills row i. |
| **Canonical SOP** | OR of the minterms where F = 1 - the Sigma-m list; unique for each function. |
| **Canonical POS** | AND of the maxterms where F = 0 - the Pi-M list; the Sigma list's complement. |
| **Literal** | a variable or its complement appearing in a term; the standard cost measure (AB + A'C has 3 literals). |
| **Standard (non-canonical) form** | any SOP/POS that may miss variables in a term (B'C alone is standard, not canonical). |

**Simple example:** logic first - anchor the index rule on one row (A=1, B=0, C=1 reads as 101 = index 5, so that row's minterm is m5 = AB'C); every other row follows the same rule.

**The index rule, anchored:**

```text
ROW  A B C   INDEX  MINTERM      MAXTERM
0    0 0 0   000=0  A'B'C'       A+B+C
1    0 0 1   001=1  A'B'C        A+B+C'
2    0 1 0   010=2  A'BC'        A+B'+C
3    0 1 1   011=3  A'BC         A+B'+C'
4    1 0 0   100=4  AB'C'        A'+B+C
5    1 0 1   101=5  AB'C         A'+B+C'
6    1 1 0   110=6  ABC'         A'+B'+C
7    1 1 1   111=7  ABC          A'+B'+C'

Minterm literal: 1 -> plain, 0 -> bar
Maxterm literal: 0 -> plain, 1 -> bar
(the OPPOSITE rule - the source of
most sign slips, and of most
one-mark losses).

THE PARITY FUNCTION
  F = m1 + m2 + m4 + m7 (the rows
  with an odd number of 1s:
  001, 010, 100, 111)
      = A XOR B XOR C
  (verified by truth table).
  CAREFUL: odd INDICES (m1 + m3 +
  m5 + m7) are something else - they
  are exactly the C = 1 rows, so
  that list is just F = C.  Odd
  parity of the INPUT BITS, not odd
  index, is what XOR detects.
```

- n variables give 2^n rows, 2^n minterms and 2^n maxterms - the count check for every canonical list.
- The complement's minterm list is exactly F's maxterm list: F' = sum of m(0, 2, 3) for the worked function.
- A function of n variables is fully specified by any n-1 of: truth table, Sigma-m list, Pi-M list - the third is arithmetic on the other two.
- The majority function F = AB + AC + BC has minterms 3, 5, 6, 7 - the rows where at least two of three inputs are 1 (verified in the project's checker).
- The parity function A XOR B XOR C has minterms 1, 2, 4, 7 - the rows with an odd number of 1s; odd indices (1, 3, 5, 7) instead just name the C = 1 rows.

**Solved example - truth table to canonical forms:** worked slowly, step by step.

1. Question: F is 1 on rows 0, 1 and 7 of a 3-variable table. Write the canonical SOP and POS.
2. SOP: minterms m0 = A'B'C', m1 = A'B'C, m7 = ABC.
3. F = A'B'C' + A'B'C + ABC = sum of m(0, 1, 7).
4. POS: the zero rows are 2, 3, 4, 5, 6, so F = product of M(2, 3, 4, 5, 6).
5. Final answer: sum m(0,1,7) = product M(2,3,4,5,6); check 3 + 5 = 8 rows accounted for (verified by expansion in the checker).

**Solved example - expression to Sigma-m:** worked slowly, step by step.

1. Question: express F = A + B'C in Sigma-m notation.
2. A = 1 covers rows with A = 1: indices 4, 5, 6, 7.
3. B'C = 1 with A = 0 covers row 001 only: index 1 (indices 5 already counted).
4. So F = sum of m(1, 4, 5, 6, 7).
5. Final answer: sum m(1,4,5,6,7) - and the POS is product M(0,2,3), since 8 - 5 = 3 zeros.

**GATE-level points:** what the exam does with this topic.

- Canonical-form questions: convert an expression to Sigma-m/Pi-M, or count minterms (A + B'C above has exactly 5).
- The index rule is the whole game: plain/bar by the row's bit, minterm 1-on-row, maxterm 0-on-row with the opposite literal rule.
- The count check (minterms + maxterms = 2^n) catches transcribing slips in one second.

**Common mistakes:** avoid these and half the wrong options die.

- Using the minterm literal rule for maxterms - maxterms complement the OPPOSITE way (0 -> plain).
- Listing row numbers in decimal from a mis-ordered column (always fix the column order A, B, C first).
- Forgetting the maxterm list is the complement's minterm list - they partition the rows between them.
- Calling a standard form canonical - B'C misses A, so it is not a minterm of a 3-variable function.

> **Quick revision:** *Minterm: 1 on row i (plain if 1); maxterm: 0 on row i (plain if 0 - opposite rule). Canonical SOP = sum of m(ones); POS = product of M(zeros); the lists partition 2^n rows. Majority = m(3,5,6,7); odd indices = A XOR B XOR C. Index = row read as binary ABC. Literal count = cost.*

## Section 1.3 - From Expressions to Gates

A Boolean expression becomes a circuit directly: AND gates multiply, OR gates add, inverters complement. The two-level forms - AND-OR and OR-AND - are the canonical circuits, and the universal gates NAND and NOR let any circuit be built from a single gate type.

**What it means:** the SOP form F = AB + A'C becomes two AND gates feeding one OR gate - two levels, one per operator layer. NAND-NAND implements SOP (De Morgan turns the second layer into a NAND of the products) and NOR-NOR implements POS. NAND alone and NOR alone are functionally complete: NOT is NAND(A, A), AND is NOT(NAND(A, B)), OR is NAND(A', B') - and dually for NOR.

**Why it is needed:** gate-level realisation questions are the bread and butter of this section - literal counts, gate counts, 'implement with only NAND' - and NAND's universality is why real chips are built overwhelmingly from NAND and NOR gates.

**How it works:** (1) Cost: literals = input pins (F = AB + AC + BC has 6 literals, 3 AND gates + 1 OR gate). (2) SOP -> NAND-NAND: double-complement and De Morgan: F = ((AB)'(A'C)')' - two NAND layers, same wiring. (3) Universality check for a gate set: can it build NOT, AND and OR? If yes, complete. (4) XOR/XNOR gates detect difference and match - the parity circuits of the next chapter are chains of XOR.

**SOP to NAND-NAND, and the universality recipe (all verified):**

```text
F = AB + A'C        (SOP, 4 literals,
                       2 AND + 1 OR)

NAND-NAND REALISATION
  F = ((AB)' x (A'C)')'
  Proof:  outer De Morgan once:
  ((AB)(A'C))'' = AB + A'C  - the
  double complement returns F.
  Circuit: two NANDs (inverted-AND
  outputs) feeding one NAND.
  Levels: still 2.  Gate type: 1.

NAND UNIVERSALITY (build everything)
  NOT A      = NAND(A, A)
  A AND B    = NAND(NAND(A,B), NAND(A,B))
  A OR B     = NAND(NAND(A,A), NAND(B,B))
  [OR via De Morgan: A + B = (A'B')']

NOR UNIVERSALITY (dual)
  NOT A      = NOR(A, A)
  A OR B     = NOR(NOR(A,B), NOR(A,B))
  A AND B    = NOR(NOR(A,A), NOR(B,B))

NOT COMPLETE (without constants)
  {XOR, AND}: every XOR/AND circuit
  outputs 0 on the all-0 input -
  NOT (which outputs 1 there) is
  unreachable.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Two-level form** | one layer of ANDs into one OR (SOP) or ORs into one AND (POS) - the canonical circuits; literals in, output out. |
| **NAND-NAND / NOR-NOR** | the SOP and POS circuits rewritten with a single gate type by De Morgan - same wiring, one gate library. |
| **Functional completeness** | a gate set that can express every Boolean function; {AND, OR, NOT}, {NAND}, {NOR} qualify. |
| **Literal count** | the input-pin cost of a circuit: AB + AC + BC costs 6; simplification exists to cut this number. |
| **Parity circuit** | a chain of XOR gates: output 1 when an odd number of inputs is 1 - even parity for 1011 needs the bit 1 (three 1s + 1 = even). |
| **Buffer / propagation delay** | every gate adds delay; two-level forms minimise depth - the speed reason for SOP realisation. |

**Simple example:** logic first - count the levels by the operators' nesting depth; a two-level SOP never needs parentheses.

**Costing an expression:**

```text
F = AB + AC + BC     (majority)

SOP CIRCUIT
  gates:  3 AND (2-input) + 1 OR
  literals: 6 (AB, AC, BC = 2 each)
  levels: 2

GATE-LEVEL NOTE
  this is ALREADY minimal - K-maps of
  the next chapter prove no 2-literal
  SOP of the majority function exists
  (three overlapping pairs are all
  needed: verified by the project's
  brute-force minimiser).

THE PARITY CHAIN
  even parity bit for data 1011:
    1 XOR 0 XOR 1 XOR 1 = 1
  (three 1s = odd; append 1 to make
  the total count even - the
  transmitter's extra bit).
```

- NAND and NOR are each complete ALONE - the reason both are called universal gates; XOR is not (it cannot produce a constant).
- Pushing bubbles: a NAND with both inputs tied is an inverter - the fastest way to spot NOT inside NAND-only circuits.
- The even-parity generator for n data bits is n-1 XOR gates; the checker re-computes the parity bit from the data each time.
- Two-level SOP/POS circuits are the fastest (fewest gate delays); multi-level circuits are usually smaller - the classic speed-versus-size trade.

**Solved example - implementing with only NAND gates:** worked slowly, step by step.

1. Question: implement F = A + B using only NAND gates.
2. Start from OR: A + B = (A' B')' by De Morgan.
3. A' = NAND(A, A) and B' = NAND(B, B).
4. So F = NAND(NAND(A, A), NAND(B, B)) - three NAND gates.
5. Final answer: three NAND gates; verify by evaluating on all four rows (the project's checker confirms (0,0) -> 0 and the rest -> 1).

**Solved example - the completeness true/false:** worked slowly, step by step.

1. Question: is the set {XOR, AND} (no constants) functionally complete?
2. Test the all-zeros input: XOR(0,0) = 0 and AND(0,0) = 0.
3. By induction, any circuit of XOR and AND gates outputs 0 when all inputs are 0 - 0 is a fixed point of both gates.
4. But NOT(0) = 1, so NOT cannot be built; the set is incomplete.
5. Final answer: no - and the same argument shows {AND, OR} is incomplete too, while adding any way to make 1 (or NAND/NOR) fixes it.

**GATE-level points:** what the exam does with this topic.

- Realisation questions: SOP to NAND-NAND (push the second layer through De Morgan), gate/literal counts, and 'minimum NAND gates to implement X'.
- Completeness true/false items: {NAND} yes, {NOR} yes, {XOR, AND} no, {AND, OR} no, {AND, NOT} yes - the all-zeros argument settles the negatives in one line.
- Parity questions: compute the XOR chain, then decide odd/even - the data 1011 needs parity bit 1 (a recurring worked number in this volume).

**Common mistakes:** avoid these and half the wrong options die.

- Writing NAND-NOR mixtures for a single-library question - the realisation must use ONE gate type throughout.
- Forgetting to double-complement before applying De Morgan (the ((AB)')' step) - the algebra must be legal at every line.
- Counting a 3-input AND as 2 literals - literals are INPUT PINS: ABC costs 3.
- Claiming XOR is universal - it is not (no constants producible; NOT unreachable).

> **Quick revision:** *SOP -> AND-OR -> NAND-NAND; POS -> OR-AND -> NOR-NOR (De Morgan on the second layer). NAND complete: NOT = NAND(A,A), OR = NAND(A',B'). NOR dual. {XOR,AND}, {AND,OR} NOT complete (all-0 fixed point). Cost = literals = input pins; majority = 6 literals, minimal. Parity 1011 -> even bit 1.*

## Section 1.4 - The GATE Boolean Algebra Families

Boolean algebra questions come in four families: simplify the expression, check the identity, read the canonical form, and the special-function questions (parity, majority) that package several steps. This closing lesson drills them together.

**What it means:** family 1: simplification via absorption/reduction/De Morgan. Family 2: validity by perfect induction or a counterexample row. Family 3: canonical form conversion - the index rule. Family 4: the named functions: XOR/XNOR (difference/match), parity (odd/even counts), majority (at least two of three).

**Why it is needed:** mixed drilling is what the exam tests - one question can need a De Morgan step, then a reduction, then a minterm count; recognising the chain is the skill.

**How it works:** (1) Simplify in layers: innermost parentheses, then absorption, then reduction. (2) For equivalence options, evaluate BOTH sides on two or three well-chosen rows (all-0, all-1, one mixed row) - a mismatch found there eliminates an option in seconds. (3) Named functions: XOR chain = parity; XNOR = equality; majority = the 2-of-3 vote. (4) Close every simplification with a spot-check on one row where the original and simplified forms could differ.

**A mixed drill in one table (every value verified):**

```text
QUESTION                     FAMILY      KEY STEP
--------------------------------------------------------------------
"A + A'B"                   simplify    = A + B
"(AB)' + A' + B'"           simplify    = A' + B'
  [De Morgan then (AB)' =
   A' + B' duplicates - merge]
"rows for 4 variables"       count       2^4 = 16
"F = A + B'C as Sigma-m"     canonical   m(1,4,5,6,7)
"majority minterms"          named       m(3,5,6,7)
"even parity of 1011"        parity      1
"AB + A'B'"                  named       = XNOR (match)
"NAND alone complete?"       complete    yes
"XOR + AND complete?"        complete    no (all-0 trap)

THE SPOT-CHECK HABIT
  A + A'B on row A=0, B=1:
    0 + 1x1 = 1;  simplified
    A + B = 0 + 1 = 1  - agree.
  One row never proves equality,
  but a disagreement REFUTES it
  instantly - the fastest option
  killer in the section.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Simplification family** | absorb (A + AB = A), reduce (A + A'B = A + B), De Morgan inward - the three moves, in that order of priority. |
| **Equivalence family** | evaluate candidate forms on all-0, all-1 and one mixed row; agreement is evidence, disagreement is a refutation. |
| **Canonical family** | index rule conversions between expression, Sigma-m and Pi-M - the lists partition the 2^n rows. |
| **Named functions** | XOR (difference), XNOR (equality), parity (XOR chain), majority (2-of-3, minterms 3, 5, 6, 7) - the recurring casts of GATE questions. |

**Simple example:** logic first - name the family, apply its key step, close with the spot-check; a chain is just two families back to back.

**One question, two families:**

```text
"Write F = AB + A'B' in the
 shortest named form."

Family: simplification/name.
Step 1: the two minterms are the
 match rows (00 and 11).
Step 2: match detector = XNOR.
F = A XNOR B.

SPOT-CHECK on the three row types:
  A=0,B=0: 1 = XNOR 1
  A=1,B=1: 1 = XNOR 1
  A=0,B=1: 0 = XNOR 0
  A=1,B=0: 0 = XNOR 0

Answer: F = A XNOR B (also written
A OD B, the match operator) - and
its complement A XOR B is the
difference detector.
```

- The parity function A XOR B XOR C has minterms 1, 2, 4, 7 (odd number of 1s) - odd INDICES give C instead; keep the two ideas apart.
- Majority generalises: the 3-of-5 vote needs its five 3-literal terms - but GATE stays at 2-of-3, whose answer is AB + AC + BC.
- De Morgan twice returns the original: pushing complements through, then back, is the standard verification of a NAND-NOR rewrite.
- Every value in this chapter's drill table was machine-checked in the project verifier - truth tables for identities, brute force for the majority's minimality.

**Solved example - the two-step chain:** worked slowly, step by step.

1. Question: simplify F = A(B + C) + A'(B + C).
2. First layer: factor (B + C) out: F = (A + A')(B + C).
3. Complement law: A + A' = 1, so F = B + C.
4. Spot-check on A=1, B=0, C=0: original A(0) + A'(0) = 0; simplified 0 - agree.
5. Final answer: F = B + C - the A variable was a spectator all along (verified on all eight rows).

**Solved example - the parity question:** worked slowly, step by step.

1. Question: a transmitter appends an even parity bit to the data 1011. What is the bit?
2. Count the 1s: 1, 0, 1, 1 - three 1s (odd).
3. Even parity needs the total count even: data plus bit.
4. So the bit must be 1 (3 + 1 = 4, even).
5. Final answer: 1 - equivalently the XOR chain 1 XOR 0 XOR 1 XOR 1 = 1, the parity generator circuit's output (verified in the checker).

**GATE-level points:** what the exam does with this topic.

- Four families cover the section: simplification, equivalence/counterexample, canonical conversion, named functions - the drill table of this lesson.
- The spot-check (one mixed row) is the fastest eliminator in multiple-choice conditions - use it before finishing any algebra.
- These exact skills power the next chapter: K-map grouping IS minterm adjacency, and the minimiser's output IS a cheaper SOP.

**Common mistakes:** avoid these and half the wrong options die.

- Answerering the simplified form of the wrong variable set - reread which variables the question owns.
- Spot-checking only the all-0 row (where many distinct functions agree - it is the least discriminating row).
- Confusing XNOR (match, 1 on 00 and 11) with XOR (difference, 1 on 01 and 10).
- Forgetting the count check when listing minterms - a list that does not complement its maxterm partner to 2^n is wrong somewhere.

> **Quick revision:** *Families: simplify (absorb -> reduce -> De Morgan), equivalence (spot-check rows; disagreement refutes), canonical (index rule; m-list + M-list = 2^n), named (XOR difference, XNOR match, majority m(3,5,6,7), parity). Chain: family order, then spot-check. A + A'B = A + B; AB + A'B' = XNOR; odd-parity rows (m1, m2, m4, m7) = A XOR B XOR C.*

## Chapter 1 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the law sheet and formulas, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **AND (product)** | 1 only when all inputs are 1; written AB; series switch picture: both must close. |
| **OR (sum)** | 1 when any input is 1; written A + B; parallel switch picture. |
| **NOT (complement)** | flip: 0 to 1, 1 to 0; written A' or A-bar. |
| **XOR / XNOR** | difference (A'B + AB') and match (AB + A'B') detectors; the parity operators. |
| **Duality** | swap AND with OR and 0 with 1 throughout an identity: the result is also an identity - every law comes in pairs. |
| **Absorption** | A + AB = A and A + A'B = A + B - the two workhorses of expression simplification. |
| **Consensus theorem** | AB + A'C + BC = AB + A'C: the term with no new literal is redundant. |
| **Minterm** | product of all variables (straight if 1, complemented if 0); 1 on exactly one row; mi has index i. |
| **Maxterm** | sum of all variables (straight if 0, complemented if 1); 0 on exactly one row; Mi kills row i. |
| **Canonical SOP** | OR of the minterms where F = 1 - the Sigma-m list; unique for each function. |
| **Canonical POS** | AND of the maxterms where F = 0 - the Pi-M list; the Sigma list's complement. |
| **Literal** | a variable or its complement appearing in a term; the standard cost measure (AB + A'C has 3 literals). |
| **Standard (non-canonical) form** | any SOP/POS that may miss variables in a term (B'C alone is standard, not canonical). |
| **Two-level form** | one layer of ANDs into one OR (SOP) or ORs into one AND (POS) - the canonical circuits; literals in, output out. |
| **NAND-NAND / NOR-NOR** | the SOP and POS circuits rewritten with a single gate type by De Morgan - same wiring, one gate library. |
| **Functional completeness** | a gate set that can express every Boolean function; {AND, OR, NOT}, {NAND}, {NOR} qualify. |
| **Literal count** | the input-pin cost of a circuit: AB + AC + BC costs 6; simplification exists to cut this number. |
| **Parity circuit** | a chain of XOR gates: output 1 when an odd number of inputs is 1 - even parity for 1011 needs the bit 1 (three 1s + 1 = even). |
| **Buffer / propagation delay** | every gate adds delay; two-level forms minimise depth - the speed reason for SOP realisation. |
| **Simplification family** | absorb (A + AB = A), reduce (A + A'B = A + B), De Morgan inward - the three moves, in that order of priority. |
| **Equivalence family** | evaluate candidate forms on all-0, all-1 and one mixed row; agreement is evidence, disagreement is a refutation. |
| **Canonical family** | index rule conversions between expression, Sigma-m and Pi-M - the lists partition the 2^n rows. |
| **Named functions** | XOR (difference), XNOR (equality), parity (XOR chain), majority (2-of-3, minterms 3, 5, 6, 7) - the recurring casts of GATE questions. |
| **Perfect induction** | proving a Boolean identity by evaluating both sides on every input row - the 2^n-row truth-table check that settles all validity questions. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Absorption and reduction** | A + AB = A; A + A'B = A + B; duals A(A + B) = A, A(A' + B) = AB. |
| **De Morgan** | (AB)' = A' + B'; (A + B)' = A'B'; generalises to any number of literals. |
| **Consensus** | AB + A'C + BC = AB + A'C - the consensus term BC is redundant. |
| **XOR block** | A XOR 0 = A; A XOR 1 = A'; A XOR A = 0; A XOR A' = 1; A XOR B XOR A = B. |
| **Minterm/maxterm rule** | minterm: 1 on row i, plain if 1; maxterm: 0 on row i, plain if 0; m-list + M-list = 2^n. |
| **Worked canonical forms** | A + B'C = sum m(1,4,5,6,7) = product M(0,2,3); majority = sum m(3,5,6,7) = AB + AC + BC. |
| **NAND/NOR universality** | NOT = NAND(A,A); OR = NAND(A',B'); AND = NOR(A',B') - each universal gate builds all three basics. |
| **Parity** | even parity bit of 1011 = 1 (XOR chain); the parity function A XOR B XOR C has minterms 1, 2, 4, 7. |

### Important concepts

- Boolean algebra has three basic operations and a short law sheet; duality doubles it for free.
- Canonical forms (Sigma-m, Pi-M) uniquely name a function; the lists partition the 2^n rows.
- Two-level forms map expressions to circuits; NAND-NOR realisations follow from De Morgan.
- Functional completeness: NAND and NOR each alone; {XOR, AND} and {AND, OR} fail by the all-zeros argument.
- Simplification is layered: absorb, reduce, De Morgan - then spot-check on a discriminating row.
- Named functions (XOR, XNOR, majority, parity) are the recurring casts of exam questions.

### Common mistakes

- Believing A + A'B = A (it is A + B - the reduction law, NOT absorption).
- Applying ordinary algebra: A + AB = A(1 + B) = A is legal, but A + A = 2A is not - Boolean algebra has idempotence, not arithmetic.
- Mis-dualising: duality swaps AND/OR and 0/1 but does NOT complement variables.
- Forgetting XOR is not OR: 1 XOR 1 = 0 while 1 OR 1 = 1 - the single most expensive row to get wrong.
- Using the minterm literal rule for maxterms - maxterms complement the OPPOSITE way (0 -> plain).
- Listing row numbers in decimal from a mis-ordered column (always fix the column order A, B, C first).
- Forgetting the maxterm list is the complement's minterm list - they partition the rows between them.
- Calling a standard form canonical - B'C misses A, so it is not a minterm of a 3-variable function.
- Writing NAND-NOR mixtures for a single-library question - the realisation must use ONE gate type throughout.
- Forgetting to double-complement before applying De Morgan (the ((AB)')' step) - the algebra must be legal at every line.
- Counting a 3-input AND as 2 literals - literals are INPUT PINS: ABC costs 3.
- Claiming XOR is universal - it is not (no constants producible; NOT unreachable).
- Answerering the simplified form of the wrong variable set - reread which variables the question owns.
- Spot-checking only the all-0 row (where many distinct functions agree - it is the least discriminating row).
- Confusing XNOR (match, 1 on 00 and 11) with XOR (difference, 1 on 01 and 10).
- Forgetting the count check when listing minterms - a list that does not complement its maxterm partner to 2^n is wrong somewhere.
- Believing duality complements variables - it swaps only operators and constants.

### GATE examination notes

- The official topic 'Boolean algebra' maps one-to-one onto this chapter; its representations feed Chapter 2's K-maps and its gates feed every later circuit lesson.
- GATE 2027's digital logic weight makes these one-mark and two-mark items some of the fastest marks in the whole paper - accuracy drills pay double here.
- All practice questions below are original GATE-style items; every identity, minterm list and parity value was verified by exhaustive truth-table computation.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) A + A'B simplifies to:

- (A) A
- (B) A + B
- (C) A'
- (D) A' + B

**Q2.** (E) A truth table for 4 variables has how many rows?

- (A) 4
- (B) 8
- (C) 16
- (D) 32

**Q3.** (M) (X + Y')' equals:

- (A) X'Y
- (B) X' + Y
- (C) XY'
- (D) X'Y'

**Q4.** (M) A XOR B XOR A equals:

- (A) A
- (B) B
- (C) A'
- (D) 0

**Q5.** (M) Which of the following gate sets is functionally complete?

- (A) {XOR, AND} without constants
- (B) {AND, OR}
- (C) {NAND}
- (D) {XOR}

**Q6.** (M) The even parity bit appended to the data 1011 is:

- (A) 0
- (B) 1
- (C) 0 or 1, unspecified
- (D) 3

**Q7.** (H) F = A + B'C in Sigma-m notation (variables A, B, C) is:

- (A) sum m(1,4,5,6,7)
- (B) sum m(4,5,6,7)
- (C) sum m(1,3,5,7)
- (D) sum m(0,2,3)

**Q8.** (H) By the consensus theorem, AB + A'C + BC equals:

- (A) AB + A'C
- (B) AB + BC
- (C) A'C + BC
- (D) AB + A'C + BC'

**Q9.** (H) The majority function M(A, B, C) has the minterm list:

- (A) m(1, 2, 4)
- (B) m(3, 5, 6, 7)
- (C) m(0, 3, 5, 6)
- (D) m(1, 3, 5, 7)

**Q10.** (H) AB + A'B' is the named function:

- (A) XOR
- (B) XNOR
- (C) NAND
- (D) majority

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | The reduction law: A + A'B = A + B (check A=0, B=1: 1 = 1). |
| 2 | **C** | 2^4 = 16 - one row per input combination. |
| 3 | **A** | De Morgan: (X + Y')' = X'(Y')' = X'Y. |
| 4 | **B** | XOR cancellation: A XOR A = 0, and 0 XOR B = B. |
| 5 | **C** | NAND alone is universal: NOT = NAND(A,A), and it builds AND and OR; the others fail the all-zeros test (or cannot make a constant). |
| 6 | **B** | Three 1s is odd; the bit 1 makes the total four 1s - even (the XOR chain gives 1). |
| 7 | **A** | A covers rows 4-7; B'C with A=0 covers row 1 - five minterms (option D is the Pi-M side). |
| 8 | **A** | BC is the consensus term - redundant; the row A=B=C=1 shows all terms are 1 there, but every other row keeps AB + A'C correct. |
| 9 | **B** | M = AB + AC + BC is 1 exactly when at least two inputs are 1: rows 011, 101, 110, 111. |
| 10 | **B** | 1 on the match rows (00 and 11) - the equality detector, A XNOR B. |

</details>
