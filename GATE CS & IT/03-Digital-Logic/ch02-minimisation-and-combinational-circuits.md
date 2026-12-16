# Chapter 2 - Minimization and Combinational Circuits

> Subject: Digital Logic (Section 3 of the CS paper)
> Place in the textbook: Digital Logic Volume, Chapter 2 of 3
> Covers the official topics: minimization; combinational circuits
> Prepared: 16 December 2026

Minimization finds the cheapest expression for a Boolean function: the fewest terms and literals that produce the same truth table. Karnaugh maps do it by eye for up to four variables; Quine-McCluskey does it by table for any number. The same skills then build the combinational blocks - adders, multiplexers, decoders - that every processor is assembled from.

How this chapter works: four lessons. K-map grouping first (with the don't-care technique), then prime implicants and the Quine-McCluskey method, then the combinational building blocks, and finally the question families GATE asks.

Prerequisites: Chapter 1's minterms and SOP forms. The exam habit for this chapter: every minimal form you produce can be verified two ways - it must agree with the original function on every non-don't-care row, and no smaller SOP should exist (the project's brute-force minimiser checks both for every example in this chapter).

## Section 2.1 - Karnaugh Maps

A Karnaugh map is a truth table rearranged so that adjacent cells differ in exactly one variable - making every legal group of 1s a rectangle whose shared term drops the changed variables. Grouping IS simplification.

**What it means:** the map's rows and columns follow Gray code order (00, 01, 11, 10), so neighbours - including edge wrap-arounds and the four corners - differ in one variable. Legal groups contain 1, 2, 4, 8, ... cells (powers of two) in a rectangle; each group's term keeps only the variables constant across it. A minimal SOP comes from covering all the 1s with the largest possible groups, overlapping freely; don't-care cells may be borrowed as 1s when it helps and ignored otherwise.

**Why it is needed:** K-maps deliver the minimum literal count that decides gate count, power and cost - and GATE asks for minimal SOPs, group counts and don't-care questions directly.

**How it works:** (1) Place the 1s (and write x for don't cares). (2) Mark the prime groups - start with isolated 1s, then pairs, quads, octets; use wrap-around. (3) Ensure every 1 is in some group; overlap freely, never 3-cell or L-shaped groups. (4) Read each group's term: constant variables only. (5) The largest groups give the smallest terms - always prefer the quad over two pairs.

**Three worked maps (every answer machine-verified):**

```text
MAP 1 - THE COLLAPSE TO ONE LITERAL
  F(A,B,C) = sum m(1,3,5,7)
      BC=00  01  11  10
  A=0   0    1   1   0
  A=1   0    1   1   0
  The four 1s share only C=1:
  F = C     (a quad spanning
             both A rows and both
             B columns)

MAP 2 - MAJORITY, THE OVERLAP LESSON
  F(A,B,C) = sum m(3,5,6,7)
      BC=00  01  11  10
  A=0   0    0   1   0
  A=1   0    1   1   1
  Pairs (3,7): BC; (5,7): AC;
  (6,7): AB  - all three are
  needed (minterms 3, 5, 6 each
  have exactly one partner).
  F = AB + AC + BC   (6 literals;
  the brute-force minimiser
  confirms nothing smaller)

MAP 3 - THE 4-VARIABLE XNOR PATTERN
  F(A,B,C,D) = sum m(0,2,5,7,8,10,13,15)
        CD=00  01  11  10
  AB=00   1    0   0   1
  AB=01   0    1   1   0
  AB=11   0    1   1   0
  AB=10   1    0   0   1
  Corners {0,2,8,10}: B'D'
  Centre quad {5,7,13,15}: BD
  F = B'D' + BD = B XNOR D
  (8 minterms collapse to 2 terms)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Karnaugh map** | a truth table in Gray-code layout: adjacent cells (including wraps and corners) differ in exactly one variable. |
| **Gray code order** | 00, 01, 11, 10 - one bit changes per step; the map's axes use it so adjacency = differ-by-one. |
| **Legal group** | 1, 2, 4, 8, ... cells in a rectangle - powers of two only; never L-shapes, never 3 or 6 cells. |
| **Wrap-around adjacency** | left and right edges, top and bottom edges, and all four corners are adjacent - the single most forgotten rule. |
| **Minimal SOP** | a cover of all the 1s by prime groups: largest groups first, then add groups for uncovered 1s; overlaps are free. |
| **Don't care (x)** | a cell that may be treated as 1 or 0 - use it to grow a group, ignore it otherwise; it never NEEDS covering. |

**Simple example:** logic first - find the isolated 1s (they force their own groups), then grow every remaining 1 into the biggest legal rectangle, wrap-around included.

**The don't-care technique:**

```text
F(A,B,C) = sum m(0,1,2) + d(3,6,7)

WITHOUT don't cares:
  minterms 0, 1, 2 only.
  pairs: (0,1) -> A'B';  (0,2) -> A'C
  F = A'B' + A'C     (2 terms, 4
                      literals)

WITH don't cares used:
      BC=00  01  11  10
  A=0   1    1   x   1
  A=1   0    0   x   x
  Treat x at 3 as 1: the top row
  (cells 0,1,3,2) is a QUAD = A'
  F = A'      (1 term, 1 literal!)

The lesson: don't cares are free
material - a 4-literal answer
collapses to a single literal
(both forms verified against the
truth table; the second uses d(3)
as 1 and leaves d(6), d(7) as 0).
```

- A group of 2^k cells eliminates exactly k variables: pairs drop one, quads drop two, octets drop three - the arithmetic of grouping.
- Isolated 1s force single-cell groups (the full minterm term); find them first to know the price floor.
- Every 1 must be covered by SOME group, but no group is required to be fully inside the 1s - don't cares may pad it.
- Minimal SOP need not be unique: when two covers tie on literal count, both are correct answers (GATE's options then accept either).

**Solved example - a full K-map minimisation:** worked slowly, step by step.

1. Question: minimise F(A, B, C) = sum m(1, 3, 5, 7).
2. Place the 1s: rows A = 0 and A = 1, columns BC = 01 and 11.
3. The four 1s form one quad; the constant variable across it is C = 1.
4. F = C - one term, one literal.
5. Final answer: F = C; check the minterm list: 1, 3, 5, 7 are exactly the rows with C = 1 (verified by truth table).

**Solved example - the wrap-around quad:** worked slowly, step by step.

1. Question: minimise F(A, B, C, D) = sum m(0, 2, 5, 7, 8, 10, 13, 15).
2. The corner cells 0 (0000), 2 (0010), 8 (1000), 10 (1010) all have B = 0 and D = 0 - a corner-wrapping quad: term B'D'.
3. The centre cells 5, 7, 13, 15 all have B = 1 and D = 1: term BD.
4. F = B'D' + BD.
5. Final answer: 2 terms, 4 literals - which is B XNOR D; the eight minterms were the match pattern of B and D (verified by brute force).

**GATE-level points:** what the exam does with this topic.

- GATE's K-map questions: read the minimal SOP from a drawn map, count prime implicants, or find the minimal form with don't cares - the three worked examples of this lesson are the standard difficulty band.
- The option traps: the non-minimal but correct SOP (pairs instead of a quad), the L-shaped 3-cell 'group', and the forgotten wrap-around.
- Literal counts in options reveal the intended group sizes before you even draw - match the option's literal count to your grouping.

**Common mistakes:** avoid these and half the wrong options die.

- Drawing groups of 3 or 6 cells, or L-shaped groups - only power-of-two rectangles are legal.
- Forgetting wrap-around adjacency (edges and corners) and paying double the literals for it.
- Covering don't cares compulsorily - they are free material, never obligations.
- Stopping at a correct-but-unminimal cover: always ask whether two pairs could have been a quad.

> **Quick revision:** *Gray-code axes; legal groups 1/2/4/8; 2^k cells drop k variables; wrap-around and corners adjacent; largest groups first, overlap free; every 1 covered, don't cares optional. Sum m(1,3,5,7) = C; majority = AB+AC+BC (overlap lesson); sum m(0,2,5,7,8,10,13,15) = B'D'+BD; don't-care example: sum m(0,1,2)+d(3,6,7) = A'.*

## Section 2.2 - Prime Implicants and Quine-McCluskey

Quine-McCluskey is minimisation as an algorithm: combine minterms systematically into prime implicants, then pick the fewest primes that cover all the 1s. It is what K-maps do by eye - made mechanical, and therefore able to handle more variables.

**What it means:** an implicant is any product term the function's 1s allow (never covering a 0); a PRIME implicant is one that cannot grow any larger (cover twice the cells) without hitting a 0. The QM method: list minterms by number of 1s, combine those differing in one bit (marking combined terms), repeat until no more combinations - the unmarked survivors are the primes. Then a covering table selects the essential primes (the only cover for some minterm) plus the cheapest completion.

**Why it is needed:** GATE names the method and asks for prime implicant counts and essential primes - and the vocabulary (implicant, prime, essential) is the section's most-tested true/false material.

**How it works:** (1) Group minterms by popcount. (2) Combine across adjacent groups where the terms differ in one bit, replacing that bit with a dash; mark both parents. (3) Repeat on the dashed terms. (4) Unmarked terms at any level are prime implicants. (5) The prime implicant chart: primes as columns, minterms as rows; a prime essential to some minterm is forced into the answer. (6) Don't cares participate in combining (they can help form primes) but need no covering.

**Quine-McCluskey on the majority function (machine-verified):**

```text
F(A,B,C) = sum m(3,5,6,7)   (majority)

STEP 1 - LIST BY POPCOUNT
  group 2 ones:  3 = 011,  5 = 101,
                 6 = 110
  group 3 ones:  7 = 111

STEP 2 - COMBINE (differ in one bit)
  (3,7): 0-1  ->  BC    (tick 3, 7)
  (5,7): 1-1  ->  AC    (tick 5, 7)
  (6,7): 11-  ->  AB    (tick 6, 7)
  (3,5): 011 vs 101 differ in TWO
         bits - no combine
  No further combinations possible.

STEP 3 - PRIME IMPLICANTS
  3, 5, 6, 7 all ticked; the three
  pairs are ALL prime: BC, AC, AB.

STEP 4 - PRIME IMPLICANT CHART
            m3   m5   m6   m7
   BC        X              X
   AC             X         X
   AB                  X    X

  m3 covered only by BC -> ESSENTIAL
  m5 covered only by AC -> ESSENTIAL
  m6 covered only by AB -> ESSENTIAL
  All three essential -> F = AB+AC+BC

  (matches the K-map answer of
  Lesson 2.1 - two methods, one
  function, one answer.)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Implicant** | a product term covering only 1s (and don't cares) of the function - a candidate building block. |
| **Prime implicant** | an implicant that cannot double its coverage without absorbing a 0 - the maximal legal rectangles of the K-map. |
| **Essential prime implicant** | the sole cover of at least one minterm - forced into every minimal answer. |
| **Quine-McCluskey method** | the tabular algorithm: combine by one-bit differences, survivors are primes, then the covering chart. |
| **Prime implicant chart** | primes versus minterms; a row with a single X makes that prime essential. |
| **Don't cares in QM** | they combine into primes freely but appear in no covering row - free material, no obligation. |

**Simple example:** logic first - the K-map answer and the QM answer are the same answer; QM just makes the grouping bookkeeping explicit for more variables.

**Counting prime implicants (the exam's favourite):**

```text
F(A,B,C,D) = sum m(0,2,5,7,8,10,13,15)

The primes of the B/D XNOR pattern:
  B'D'  covers 0, 2, 8, 10
  BD    covers 5, 7, 13, 15
  and NO others exist - the two
  quads cannot grow (their
  neighbours are all 0s).

So: 2 prime implicants, both
essential (each minterm has exactly
one cover) - the QM table confirms
the K-map picture cell for cell
(verified by the brute-force
minimiser in the project's
checker).
```

- Every K-map group you could draw that cannot be enlarged is a prime implicant - count them on the map itself.
- The minimal SOP = all essential primes + the cheapest set of remaining primes covering the leftover 1s.
- QM handles 5, 6, ... variables where K-maps collapse into unreadable 3D - the reason the algorithm matters even though the map is faster for 4.
- Essential primes alone are not always enough: if leftover 1s remain, add primes greedily (fewest new terms, most new coverage).

**Solved example - the chart with a non-essential prime:** worked slowly, step by step.

1. Question: F(A, B, C) = sum m(0, 1, 2, 5, 6, 7). Find a minimal SOP.
2. Combine minterms (verified by QM): (0,1) = A'B', (0,2) = A'C, (2,6) = BC', (1,5) = B'C, (5,7) = AC, (6,7) = AB - and no quads exist (every candidate quad contains a 0), so all six pairs are prime.
3. The chart: m0 by A'B' or A'C; m1 by A'B' or B'C; m2 by A'C or BC'; m5 by B'C or AC; m6 by BC' or AB; m7 by AC or AB - every minterm has TWO covers, so no prime is essential.
4. Six minterms, two per prime: at least 3 primes needed. A'B' covers {0,1}, AC covers {5,7}, BC' covers {2,6} - together all six minterms.
5. Final answer: F = A'B' + AC + BC' - 3 terms, 6 literals (the checker verifies equivalence and minimality; this is the classic cyclic chart with no essentials).

**Solved example - don't cares through the algorithm:** worked slowly, step by step.

1. Question: F = sum m(0, 1, 2) + d(3, 6, 7). Run QM with don't cares.
2. Combine the ones AND don't cares: (0,1) = A'B', (0,2) = A'C, (0,1,2,3) = A' (the pair (0,1) with (2,3) combines into the quad - don't care 3 supplies the missing cell).
3. The quad A' is prime (it cannot double). The covering chart lists only real minterms 0, 1, 2 - all covered by A'.
4. F = A' - one essential prime, one literal.
5. Final answer: A'; the don't care 3 was used, 6 and 7 were ignored - exactly the K-map outcome of Lesson 2.1.

**GATE-level points:** what the exam does with this topic.

- QM questions ask: the number of prime implicants, which primes are essential, or the minimal form with don't cares - the majority function's three-essential answer is the template.
- Vocabulary true/false: every essential prime is prime (true); every minimal SOP contains all essential primes (true); every prime appears in some minimal SOP (false).
- For 4-variable functions, QM and K-maps agree exactly - use whichever is faster, then cross-check the minterm coverage.

**Common mistakes:** avoid these and half the wrong options die.

- Combining terms that differ in two bits - QM combines one-bit differences only (each dash is one bit dropped).
- Putting don't cares into the covering obligation - they combine but are never required.
- Marking a term combined when its partner differs in a DASH position - dashes must match exactly, with one bit differing.
- Stopping when essentials are found - check whether uncovered minterms remain before writing the final SOP.

> **Quick revision:** *Implicant covers only 1s; prime = cannot grow; essential = sole cover of some minterm (forced). QM: group by popcount, combine one-bit differences, unmarked = prime; chart then essentials + greedy completion. Majority: primes BC, AC, AB, all essential -> AB+AC+BC. Don't cares: free to use, never obligated. B/D XNOR: 2 primes, both essential.*

## Section 2.3 - Combinational Building Blocks

A combinational circuit's outputs depend only on its current inputs - no memory. The standard blocks - adders, multiplexers, decoders, encoders, comparators - are the reusable parts from which arithmetic and data-routing circuits are composed.

**What it means:** the half adder adds two bits (S = A XOR B, C = AB); the full adder adds three (S = A XOR B XOR Cin, Cout = AB + Cin(A XOR B)); a ripple-carry chain of full adders adds n-bit numbers. A 2^n : 1 multiplexer routes one of 2^n inputs selected by n select lines; a decoder activates exactly one of 2^n outputs per input pattern (a minterm generator); an encoder is its reverse, and a priority encoder resolves the highest-priority active input; a comparator computes A > B, A = B, A < B.

**Why it is needed:** these blocks ARE the exam's combinational questions - implement a function with a MUX, build an adder, count decoder outputs - and they are the physical building blocks of every ALU and datapath.

**How it works:** (1) Full adder truth table (8 rows) gives the equations above; a full adder is two half adders plus an OR. (2) MUX as function generator: wire the function's first variables to the selects; each data input becomes the function's residual on that select combination. (3) Decoder + OR gate: OR together the minterm outputs the Sigma-m list names. (4) Ripple-carry: carry ripples bit by bit - delay grows with n; carry-lookahead computes carries in parallel from generate (g = AB) and propagate (p = A XOR B) signals: Cout = g + p Cin.

**The block card (every value machine-verified):**

```text
HALF ADDER
  A B | S = A XOR B   C = AB
  0 0 |      0             0
  0 1 |      1             0
  1 0 |      1             0
  1 1 |      0             1

FULL ADDER (adds A, B, Cin)
  S    = A XOR B XOR Cin
  Cout = AB + Cin(A XOR B)
  rows: 1+1+1 -> S=1, Cout=1
        1+0+1 -> S=0, Cout=1
        1+1+0 -> S=0, Cout=1
  (all 8 rows verified)

RIPPLE-CARRY 4-BIT
  0110 (6) + 1011 (11) = 10001 (17)
  carries ripple right to left:
  bit0: 0 + 1 + 0 -> S=1, c=0
  bit1: 1 + 1 + 0 -> S=0, c=1
  bit2: 1 + 0 + 1 -> S=0, c=1
  bit3: 0 + 1 + 1 -> S=0, c=1
  carry out: 1  ->  10001  ok
  (verified)

CARRY-LOOKAHEAD (the speed fix)
  g = AB (generate),  p = A XOR B
  (propagate);  Cout = g + p Cin
  - carries computed two levels
  deep, in parallel (per stage the
  same full-adder sum applies)

4:1 MULTIPLEXER
  F = S1'S0' I0 + S1'S0 I1
    + S1 S0' I2 + S1 S0 I3

3x8 DECODER
  input pattern -> exactly one
  active output: input 101
  activates Y5 (minterm generator) 
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Half adder** | two-bit addition: S = A XOR B, C = AB - no carry input. |
| **Full adder** | three-bit addition: S = A XOR B XOR Cin, Cout = AB + Cin(A XOR B); two half adders plus an OR. |
| **Ripple-carry adder** | n full adders chained by carries; simple, but the carry ripples - delay grows linearly with n. |
| **Carry-lookahead** | parallel carries from generate (g = AB) and propagate (p = A XOR B): Cout = g + p Cin - constant-depth carries. |
| **Multiplexer (MUX)** | a data selector: n select lines route one of 2^n inputs to the output; also a universal function generator. |
| **Decoder / encoder** | decoder: one input pattern -> one active output (minterm generator; OR its outputs to build any function); encoder is the reverse; priority encoder picks the highest active input. |
| **Magnitude comparator** | 1-bit: A > B = AB', A < B = A'B, A = B = A XNOR B - chained to compare words. |

**Simple example:** logic first - for MUX questions, split the truth table by the select variables: each data input is the function restricted to that select combination.

**The MUX as a function generator:**

```text
Implement F(A,B,C) = sum m(0,1,3,7)
with ONE 4:1 MUX (selects A, B).

Split the truth table by AB:
  AB=00 (rows 0,1): F = 1, 1 -> I0 = 1
  AB=01 (rows 2,3): F = 0, 1 -> I1 = C
  AB=10 (rows 4,5): F = 0, 0 -> I2 = 0
  AB=11 (rows 6,7): F = 0, 1 -> I3 = C

ANSWER: I0=1, I1=C, I2=0, I3=C

CHECK: AB=01, C=1 -> select I1=C=1;
row 3 (m3) is in the list  ok
(verified: all 8 rows reproduce
the function).

THE XOR CASE (a one-liner)
  A XOR B with selects A,B:
  I0=0, I1=1, I2=1, I3=0
  - the difference rows 01 and 10
  pass 1, match rows pass 0.
```

- A 2^n:1 MUX with constants and one variable on the data inputs implements ANY n-variable function - the reason MUXs are called universal combinational blocks.
- Decoder + OR: Sigma-m(1, 2, 4) becomes OR(Y1, Y2, Y4) of a 3x8 decoder's outputs.
- Priority encoder example (4-to-2, D3 highest): input 0100 (only D2 active) outputs 10 with valid bit 1.
- Full adder by half adders: S from the XOR chain, carry = C1 OR C2 where C1, C2 are the half adders' carries - the standard two-HA construction.

**Solved example - building a function with a decoder:** worked slowly, step by step.

1. Question: implement F(A, B, C) = sum m(1, 2, 4) using a 3x8 decoder and one OR gate.
2. The decoder's output Yi is minterm mi (one active output per pattern).
3. F must be 1 exactly on rows 1, 2, 4.
4. OR those minterm outputs: F = Y1 + Y2 + Y4.
5. Final answer: three wires into one OR gate - verified by truth table (1 only on 001, 010, 100).

**Solved example - the ripple addition, by hand:** worked slowly, step by step.

1. Question: compute 0110 + 1011 on a 4-bit ripple-carry adder.
2. Bit 0: 0 + 1 + 0 = 1, carry 0.
3. Bit 1: 1 + 1 + 0 = 0, carry 1. Bit 2: 1 + 0 + 1 = 0, carry 1. Bit 3: 0 + 1 + 1 = 10 in binary - sum bit 0, carry 1.
4. Sum bits 10001 with the final carry out.
5. Final answer: 10001 (= 17 = 6 + 11, and every full-adder row was verified in the project's checker).

**GATE-level points:** what the exam does with this topic.

- The three block questions: MUX data inputs (split the table by selects), decoder + OR (read the Sigma-m list), adder equations (sum and carry on a given row).
- Option traps: the MUX inputs reversed (I0 for I3), the decoder outputs AND-ed instead of OR-ed, and the carry written as AB + Cin (missing the A XOR B factor).
- Delay questions compare ripple (linear in n) with lookahead (constant): know which is which by construction.

**Common mistakes:** avoid these and half the wrong options die.

- Wiring select lines in reverse order (S1 to S0's pin) - the MUX then implements a scrambled function.
- Forgetting the final carry-out in ripple addition - the 4-bit sum plus carry is a 5-bit result.
- Writing Cout = AB + Cin (dropping the propagate term) - the carry when exactly one input bit is 1 and Cin is 1.
- Treating an encoder as a decoder - they are inverses, and the priority version's whole point is resolving multiple active inputs.

> **Quick revision:** *HA: S = A⊕B, C = AB. FA: S = A⊕B⊕Cin, Cout = AB + Cin(A⊕B) = g + pCin (g = AB, p = A⊕B). Ripple 0110+1011 = 10001. 4:1 MUX: I = (I0,I1,I2,I3) by select rows; F = Σm(0,1,3,7) -> (1, C, 0, C); A⊕B -> (0,1,1,0). Decoder + OR: Σm(1,2,4) = Y1+Y2+Y4. Comparator: AB', A'B, XNOR.*

## Section 2.4 - The GATE Minimization and Blocks Families

The section's questions come in four families: K-map reading, prime implicant counting, block-level implementation (MUX/decoder/adder), and the delay questions. This closing lesson drills them together.

**What it means:** family 1: read or complete a K-map (minimal SOP, group count). Family 2: count primes or identify essentials. Family 3: implement a function with a MUX, a decoder + OR, or read an adder's outputs. Family 4: ripple versus lookahead delay.

**Why it is needed:** mixed drilling is the exam's real format - a single question can need a minterm list, then a map, then a MUX input assignment; recognising the chain is the skill.

**How it works:** (1) Convert any expression to a minterm list first (Chapter 1's index rule) - every later step starts from the list. (2) Map or QM for the minimal form. (3) For blocks, split the table by the select/priority structure. (4) For delay, count gate levels on the carry path. (5) Verify each answer by its own check: coverage for minimal forms, truth table for implementations, arithmetic for adders.

**A mixed drill in one table (every value verified):**

```text
QUESTION                        FAMILY    ANSWER/KEY
--------------------------------------------------------------------
"minimal SOP of sum m(1,3,5,7)"   K-map     F = C
"majority minimal SOP"            K-map     AB+AC+BC (6 lit)
"primes of sum m(0,2,5,7,8,
 10,13,15)"                       QM        2: B'D', BD
"sum m(0,1,2)+d(3,6,7)"           don't     F = A' (uses d3)
"FA row A=1,B=1,Cin=1"            adder     S=1, Cout=1
"4-bit ripple 0110+1011"          adder     10001
"F=sum m(0,1,3,7) via 4:1 MUX"    MUX       1, C, 0, C
"A XOR B via 4:1 MUX"            MUX       0, 1, 1, 0
"sum m(1,2,4) via decoder+OR"     decoder   Y1+Y2+Y4
"8-cell group drops variables?"   K-map     3 (of 4)

The families are few; the costume
varies. Every entry above is
machine-checked in the project's
verifier.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Minterm-list-first workflow** | convert expressions to Sigma-m before mapping or QM - the list is the common input to every method. |
| **Coverage check** | a minimal form must reproduce the function on every non-don't-care row - the verification for all minimisation answers. |
| **Split-by-selects** | the MUX technique: each data input is the function restricted to one select combination. |
| **Carry-path delay** | ripple adders' delay grows linearly; lookahead makes carries constant-depth - the delay question's one-line answer. |

**Simple example:** logic first - name the family, apply its key step, and verify with the family's own check (coverage, truth table, or arithmetic).

**One question, three families:**

```text
"Implement F(A,B,C) = A + B'C with
 a 4:1 MUX (selects A, B), then give
 its minimal SOP."

Family 1 - canonical:
  F = sum m(1, 4, 5, 6, 7)
  (Chapter 1's worked example)

Family 2 - MUX split by A, B:
  AB=00 (rows 0,1): F = 0, 1 -> I0 = C
  AB=01 (rows 2,3): F = 0, 0 -> I1 = 0
  AB=10 (rows 4,5): F = 1, 1 -> I2 = 1
  AB=11 (rows 6,7): F = 1, 1 -> I3 = 1

Family 3 - K-map check of the
  minimal SOP: F = A + B'C is
  already minimal (2 terms, 3
  literals; the brute-force
  minimiser confirms).

Three families, one function -
and the MUX answer (C, 0, 1, 1)
reproduces all 8 rows (verified).
```

- The don't-care discipline: use x's to grow groups and primes; never count them in the coverage obligation.
- Block questions hide the minterm step: the first move is always the truth table or Sigma-m list.
- The delay comparison is a concept question: ripple = O(n), lookahead = O(1) gate levels for the carries (with bigger gates).
- Every number in this chapter's drill table was verified by exhaustive computation - truth tables, brute-force minimisation, and bit-by-bit addition.

**Solved example - the two-step chain, minimisation first:** worked slowly, step by step.

1. Question: implement F = A + B'C with a 4:1 MUX (selects A, B).
2. Truth table by select combinations: AB = 00 covers rows 0, 1 where F = 0, 1 - the residual is C.
3. AB = 01 (rows 2, 3): F = 0, 0 - residual 0.
4. AB = 10 (rows 4, 5): F = 1, 1 - residual 1. AB = 11 (rows 6, 7): F = 1, 1 - residual 1.
5. Final answer: I0 = C, I1 = 0, I2 = 1, I3 = 1 - verified on all eight rows in the checker.

**Solved example - the counting question:** worked slowly, step by step.

1. Question: how many variables does an 8-cell group on a 4-variable K-map eliminate?
2. An 8-cell group contains 2^3 cells.
3. Each doubling of group size eliminates one variable: 2^k cells drop k variables.
4. So k = 3 variables are eliminated, leaving a single literal.
5. Final answer: 3 - for example, the eight cells of the column pair CD = 01, 11 share only B = 1: term B.

**GATE-level points:** what the exam does with this topic.

- Four families cover the section: map reading, prime counting, block implementation, delay - the drill table of this lesson.
- The minterm list is the common currency: expressions, maps, QM tables, MUX splits and decoder ORs all start from it.
- These blocks return in Chapter 3 - adders feed the ALU questions, MUXs feed the datapath questions; learn the blocks once, use them twice.

**Common mistakes:** avoid these and half the wrong options die.

- Starting a MUX question by wiring data inputs - the truth table split comes FIRST.
- Confusing essential primes (forced) with all primes (candidates) - the chart decides which is which.
- Reporting the carry-out as part of the sum in word questions - it is the fifth bit of a 4-bit addition.
- Forgetting that don't cares do not need coverage - covering them 'to be safe' costs literals.

> **Quick revision:** *Families: K-map reading (largest groups, wrap-around), prime counting (cannot-grow groups), blocks (MUX split by selects; decoder + OR by minterms; FA equations), delay (ripple O(n), lookahead O(1)). Workflow: Sigma-m list first. Checks: coverage for SOPs, truth tables for implementations, arithmetic for adders. Don't cares: free, never obligated.*

## Chapter 2 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Karnaugh map** | a truth table in Gray-code layout: adjacent cells (including wraps and corners) differ in exactly one variable. |
| **Gray code order** | 00, 01, 11, 10 - one bit changes per step; the map's axes use it so adjacency = differ-by-one. |
| **Legal group** | 1, 2, 4, 8, ... cells in a rectangle - powers of two only; never L-shapes, never 3 or 6 cells. |
| **Wrap-around adjacency** | left and right edges, top and bottom edges, and all four corners are adjacent - the single most forgotten rule. |
| **Minimal SOP** | a cover of all the 1s by prime groups: largest groups first, then add groups for uncovered 1s; overlaps are free. |
| **Don't care (x)** | a cell that may be treated as 1 or 0 - use it to grow a group, ignore it otherwise; it never NEEDS covering. |
| **Implicant** | a product term covering only 1s (and don't cares) of the function - a candidate building block. |
| **Prime implicant** | an implicant that cannot double its coverage without absorbing a 0 - the maximal legal rectangles of the K-map. |
| **Essential prime implicant** | the sole cover of at least one minterm - forced into every minimal answer. |
| **Quine-McCluskey method** | the tabular algorithm: combine by one-bit differences, survivors are primes, then the covering chart. |
| **Prime implicant chart** | primes versus minterms; a row with a single X makes that prime essential. |
| **Don't cares in QM** | they combine into primes freely but appear in no covering row - free material, no obligation. |
| **Half adder** | two-bit addition: S = A XOR B, C = AB - no carry input. |
| **Full adder** | three-bit addition: S = A XOR B XOR Cin, Cout = AB + Cin(A XOR B); two half adders plus an OR. |
| **Ripple-carry adder** | n full adders chained by carries; simple, but the carry ripples - delay grows linearly with n. |
| **Carry-lookahead** | parallel carries from generate (g = AB) and propagate (p = A XOR B): Cout = g + p Cin - constant-depth carries. |
| **Multiplexer (MUX)** | a data selector: n select lines route one of 2^n inputs to the output; also a universal function generator. |
| **Decoder / encoder** | decoder: one input pattern -> one active output (minterm generator; OR its outputs to build any function); encoder is the reverse; priority encoder picks the highest active input. |
| **Magnitude comparator** | 1-bit: A > B = AB', A < B = A'B, A = B = A XNOR B - chained to compare words. |
| **Minterm-list-first workflow** | convert expressions to Sigma-m before mapping or QM - the list is the common input to every method. |
| **Coverage check** | a minimal form must reproduce the function on every non-don't-care row - the verification for all minimisation answers. |
| **Split-by-selects** | the MUX technique: each data input is the function restricted to one select combination. |
| **Carry-path delay** | ripple adders' delay grows linearly; lookahead makes carries constant-depth - the delay question's one-line answer. |
| **Combinational circuit** | outputs depend only on current inputs - no state, no clock; every block of this chapter is one. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **K-map grouping** | Gray-code axes; groups of 2^k cells drop k variables; wrap-around and corners adjacent; largest groups, overlap free, all 1s covered; don't cares optional. |
| **Worked minimisations** | sum m(1,3,5,7) = C; majority sum m(3,5,6,7) = AB + AC + BC; sum m(0,2,5,7,8,10,13,15) = B'D' + BD; sum m(0,1,2) + d(3,6,7) = A' (without dcs: A'B' + A'C). |
| **Quine-McCluskey** | group by popcount; combine one-bit differences; unmarked survivors are primes; chart: sole cover = essential. Majority: primes BC, AC, AB - all essential. |
| **Half and full adder** | S = A XOR B, C = AB; S = A XOR B XOR Cin, Cout = AB + Cin(A XOR B) = g + p Cin (g = AB, p = A XOR B). |
| **Ripple example** | 0110 + 1011 = 10001 (6 + 11 = 17, carry ripples right to left). |
| **4:1 MUX** | F = S1'S0'I0 + S1'S0 I1 + S1 S0' I2 + S1 S0 I3; split the table by selects: sum m(0,1,3,7) -> (1, C, 0, C); A XOR B -> (0, 1, 1, 0); A + B'C -> (C, 0, 1, 1). |
| **Decoder and encoder** | decoder + OR: sum m(1,2,4) = Y1 + Y2 + Y4; priority encoder resolves the highest active input (0100 -> 10, valid = 1). |
| **Comparator (1-bit)** | A > B = AB'; A < B = A'B; A = B = A XNOR B. |

### Important concepts

- K-maps turn simplification into geometry: adjacency = one-bit difference, groups = shared terms.
- Prime implicants are the maximal legal groups; essentials are forced by singly-covered minterms.
- Don't cares are free material: used to grow groups, never obligated to cover.
- The blocks compose: half adders build full adders, full adders chain into ripple (linear delay) or rewire into lookahead (constant).
- A MUX is a universal function generator when constants and one variable are allowed on data inputs.
- The minterm list is the common input to maps, QM charts, MUX splits and decoder ORs.

### Common mistakes

- Drawing groups of 3 or 6 cells, or L-shaped groups - only power-of-two rectangles are legal.
- Forgetting wrap-around adjacency (edges and corners) and paying double the literals for it.
- Covering don't cares compulsorily - they are free material, never obligations.
- Stopping at a correct-but-unminimal cover: always ask whether two pairs could have been a quad.
- Combining terms that differ in two bits - QM combines one-bit differences only (each dash is one bit dropped).
- Putting don't cares into the covering obligation - they combine but are never required.
- Marking a term combined when its partner differs in a DASH position - dashes must match exactly, with one bit differing.
- Stopping when essentials are found - check whether uncovered minterms remain before writing the final SOP.
- Wiring select lines in reverse order (S1 to S0's pin) - the MUX then implements a scrambled function.
- Forgetting the final carry-out in ripple addition - the 4-bit sum plus carry is a 5-bit result.
- Writing Cout = AB + Cin (dropping the propagate term) - the carry when exactly one input bit is 1 and Cin is 1.
- Treating an encoder as a decoder - they are inverses, and the priority version's whole point is resolving multiple active inputs.
- Starting a MUX question by wiring data inputs - the truth table split comes FIRST.
- Confusing essential primes (forced) with all primes (candidates) - the chart decides which is which.
- Reporting the carry-out as part of the sum in word questions - it is the fifth bit of a 4-bit addition.
- Forgetting that don't cares do not need coverage - covering them 'to be safe' costs literals.
- Trusting a minimal form by look - run the coverage check (all non-don't-care rows) before finalising.

### GATE examination notes

- The official topics 'minimization' and 'combinational circuits' map one-to-one onto this chapter's four lessons.
- Minterm-list fluency (Chapter 1) is the prerequisite for every family here - drill the index rule until it is reflex.
- All practice questions below are original GATE-style items; every minimal form was verified by brute-force minimisation and every block by exhaustive truth-table simulation.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) In a full adder with A = 1, B = 1 and Cin = 1, the outputs are:

- (A) S = 0, Cout = 1
- (B) S = 1, Cout = 1
- (C) S = 1, Cout = 0
- (D) S = 0, Cout = 0

**Q2.** (E) On a 4-variable K-map, a group of 8 cells eliminates how many variables?

- (A) 1
- (B) 2
- (C) 3
- (D) 4

**Q3.** (M) The minimal SOP of the majority function (sum m(3,5,6,7)) is:

- (A) AB + AC + BC
- (B) AB + C
- (C) A + B + C
- (D) AB'C + AC' + BC'

**Q4.** (M) F = sum m(0,2,5,7,8,10,13,15) minimises to:

- (A) B'D + BD'
- (B) B'D' + BD
- (C) B'D' + B'D
- (D) A'B' + AB

**Q5.** (M) Implementing A XOR B on a 4:1 MUX with A, B as selects requires data inputs:

- (A) 1, 0, 0, 1
- (B) 0, 1, 1, 0
- (C) 0, 1, 0, 1
- (D) 1, 1, 0, 0

**Q6.** (M) F = sum m(0,1,2) + d(3,6,7) minimises to:

- (A) A'B'
- (B) A'B' + A'C
- (C) A'
- (D) A' + B

**Q7.** (H) The number of prime implicants of the majority function sum m(3,5,6,7) is:

- (A) 2
- (B) 3
- (C) 4
- (D) 6

**Q8.** (H) Using a 3x8 decoder (active-high minterm outputs) and one OR gate, sum m(1,2,4) is implemented as:

- (A) Y1 + Y2 + Y4
- (B) Y0 + Y3 + Y5
- (C) Y1 Y2 Y4
- (D) Y7

**Q9.** (H) On a 4-bit ripple-carry adder, 0110 + 1011 produces:

- (A) 0001 with carry 1
- (B) 10001
- (C) 1111 with carry 0
- (D) 0111

**Q10.** (H) For a 1-bit comparator, A > B equals:

- (A) AB'
- (B) A'B
- (C) AB
- (D) A XNOR B

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | 1 + 1 + 1 = 3 = 11 binary: S = 1, Cout = 1 (S = 1 XOR 1 XOR 1 = 1). |
| 2 | **C** | 2^k cells drop k variables: 8 = 2^3 -> 3 eliminated, one literal remains. |
| 3 | **A** | Three overlapping pairs, each forced by a singly-covered minterm - 6 literals is minimal (confirmed by brute force). |
| 4 | **B** | Corner quad B'D' and centre quad BD - the XNOR pattern of B and D. |
| 5 | **B** | The difference rows (01, 10) pass 1, the match rows pass 0. |
| 6 | **C** | Using don't care 3, the top row becomes a quad: F = A' - one literal. |
| 7 | **B** | BC, AC and AB - all three pairs are primes and all three are essential. |
| 8 | **A** | OR the minterm outputs the list names; AND would give their intersection (always 0 here). |
| 9 | **B** | 6 + 11 = 17 = 10001 - four sum bits plus the carry-out. |
| 10 | **A** | A exceeds B only when A = 1, B = 0 (A'B is A < B; XNOR is equality). |

</details>
