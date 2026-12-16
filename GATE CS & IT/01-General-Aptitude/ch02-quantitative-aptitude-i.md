# Chapter 2 - Quantitative Aptitude I - The Number Engine

> Subject: General Aptitude (15 marks of every GATE paper)
> Place in the textbook: General Aptitude Volume, Chapter 2 of 4
> Covers the official topic: numerical computation and estimation
> Prepared: 15 December 2026

The GA quantitative questions are not hard mathematics; they are standard school arithmetic with two twists - the numbers are chosen to punish careless reading, and the method must finish in about ninety seconds. This chapter builds that method on the five official subtopics: ratios, percentages, powers and logarithms, permutations and combinations, and series.

How this chapter works: four lessons. Ratios and percentages first (every other subtopic uses them), then powers, exponents and logarithms, then counting with permutations and combinations, and finally series and sequences. Every lesson follows the same shape: the rule, why it exists, how to run it, worked examples in GATE style, then the traps.

Prerequisites: fractions and the four operations. Estimation is a first-class citizen throughout: GA rewards the student who can say 'the answer is near 40' before computing it exactly - it is the fastest error detector there is.

## Section 2.1 - Ratios and Percentages

A ratio compares two quantities; a percentage is a ratio written out of 100. Half of GA quantitative runs on these two ideas and the multiplication that connects them.

**What it means:** the ratio 2 : 3 says 'for every 2 parts of the first there are 3 parts of the second'. A percentage is a fraction with denominator 100: 45% = 45/100 = 0.45. The key sentence type is 'x% of N', which means (x/100) x N.

**Why it is needed:** percentage change, reverse percentages, share division and successive changes appear in GA every single year - and they are all one-step applications of two formulas, once the sentence is read correctly.

**How it works:** (1) Shares: a ratio a : b : c divides a total into a + b + c parts - one part = total / parts. (2) Percentage change = (new - old) / old x 100 - always divide by the ORIGINAL. (3) Reverse percentage: to find the original before a known change, divide by the multiplier (1 + r/100), never subtract the percent from the final number. (4) Successive changes combine by multiplication: a then b gives a + b + ab/100.

**The four rules on real numbers:**

```text
SHARED  : divide 7200 in 2 : 3 : 4.
          parts = 2+3+4 = 9, one part = 7200/9 = 800.
          shares: 1600, 2400, 3200.  (check: sum 7200)

CHANGE  : a bill rises 45 -> 54.
          change = 9, ORIGINAL = 45.
          (9/45) x 100 = 20%  (not 9/54 - that is
          the classic wrong denominator)

REVERSE : after a 25% rise a price reads 60.
          multiplier = 1.25; original = 60/1.25 = 48.
          (60 - 25% of 60 = 45 is WRONG - the 25%
           acted on the original, not on 60)

SUCCESS : +20% then -20%:
          net = 20 - 20 + (20)(-20)/100 = -4%.
          Multipliers prove it: 1.20 x 0.80 = 0.96.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Ratio** | a comparison by parts: 2 : 3 means each unit splits into 2 and 3 parts of the same size. |
| **Percentage** | a fraction out of 100; 'of' means multiply: 15% of 240 = 0.15 x 240 = 36. |
| **Percentage change** | (new - old) / old x 100 - the denominator is always the ORIGINAL value. |
| **Multiplier** | the factor a change applies: +25% = 1.25, -20% = 0.80; successive changes multiply. |
| **Reverse percentage** | recovering the original from the after-change value: divide by the multiplier. |
| **Successive change formula** | a% then b% = a + b + ab/100 - one formula replacing two long multiplications. |

**Simple example:** logic first - state WHAT the sentence gives and WHAT it asks before touching numbers: is 45 the original or the new value? Is the unknown a part or the whole?

**Reading the sentence before the arithmetic:**

```text
"After a 20% discount, a keyboard costs 1600.
  What was the price before the discount?"

GIVEN : new value = 1600; change = -20%.
ASKED : the ORIGINAL.
METHOD : reverse percentage - divide.
          multiplier = 1 - 0.20 = 0.80
          original = 1600 / 0.80 = 2000
CHECK  : 2000 - 20% of 2000 = 2000 - 400 = 1600 ✓
```

- Estimate first: 45% of 80 is near half of 80 (40) - if your computed answer is 360, a decimal slipped.
- A change back is never symmetric: +20% then -20% ends 4% BELOW the start - multiplications are not cancellations.
- 'Of' multiplies, 'off' subtracts: 25% of 80 = 20; 25% off 80 = 60 - one letter, different answers.
- When a ratio question asks for one share, find ONE part first (total / parts); every share is then a one-line product.

**Solved example - the wrong-denominator trap (percentage change):** worked slowly, step by step.

1. Question: a repository's commits grew from 45 one month to 54 the next. By what percent did the count grow?
2. The change is 54 - 45 = 9 commits.
3. Percentage change divides by the ORIGINAL (45), because the question is 'compared to what it was'.
4. (9/45) x 100 = 20%. The tempting wrong answer 9/54 = 16.7% uses the NEW value as denominator.
5. Final answer: 20% - always divide by where you started.

**Solved example - successive changes on a salary:** worked slowly, step by step.

1. Question: a stipend rises 10% in year 1 and rises 10% again in year 2. What is the total rise?
2. Successive-change formula: a = 10, b = 10: net = 10 + 10 + (10 x 10)/100 = 21%.
3. Why not 20%? The second 10% acts on the RAISED salary - multiplication, not addition: 1.10 x 1.10 = 1.21.
4. Check with a number: start 1000 -> 1100 -> 1210. Rise = 210 on 1000 = 21%.
5. Final answer: 21%.

**GATE-level points:** what the exam does with this topic.

- GA loves the two traps of this lesson: the wrong denominator (new instead of original) and the fake symmetry (+20% then -20% is NOT 0%). Both appear as ready-made wrong options.
- NAT-style GA questions sometimes ask only for the number (find the original price) - state the unit and the multiplier clearly before computing.
- Estimate before computing: knowing the answer is 'a bit above 2000' catches a wrong multiplier instantly.

**Common mistakes:** avoid these and half the wrong options die.

- Subtracting the percentage from the FINAL value in reverse-percentage problems - divide by the multiplier instead.
- Adding successive percentages: +10% and +10% is 21%, not 20%.
- Dividing by the new value in percentage-change questions.
- Reading 'of' as 'off' (or vice versa) - the sentence must be read to its last letter.

> **Quick revision:** *Shares: total / (sum of ratio parts) = one part. Percentage change: divide by the ORIGINAL. Reverse percentage: divide by the multiplier (1 + r/100). Successive changes: multiply multipliers, or use a + b + ab/100. +20% then -20% = -4%.*

## Section 2.2 - Powers, Exponents and Logarithms

Powers compress repeated multiplication; logarithms uncompress it - they answer 'which power?'. Between them they cover every GATE question about growth, doubling time and comparing sizes.

**What it means:** a^n means a multiplied by itself n times (2^5 = 32). A logarithm is the inverse question: log_2 32 = 5 means '2 raised to WHAT gives 32?'. So a^n = b and log_a b = n say the same fact in two notations.

**Why it is needed:** GA asks things like 'how many digits does 2^30 have?' and 'between which two integers does log_2 40 lie?' - both are one-line applications of three laws of indices and three laws of logarithms.

**How it works:** memorise the index laws (a^m x a^n = a^(m+n); a^m / a^n = a^(m-n); (a^m)^n = a^(mn); a^0 = 1; a^(-n) = 1/a^n) and the log laws (log(mn) = log m + log n; log(m/n) = log m - log n; log(m^n) = n log m). Two anchors worth memorising: log 2 is approximately 0.301 and log 3 is approximately 0.477 - most GATE estimates build on them.

**The laws in action (all verified):**

```text
INDEX LAWS
  2^3 x 2^4 = 2^7 = 128        (add exponents)
  2^5 / 2^2 = 2^3 = 8          (subtract exponents)
  (2^3)^2  = 2^6 = 64           (multiply exponents)
  3^(-2)   = 1/9;  7^0 = 1

LOG LAWS (base 10 unless written)
  log 12 = log(4 x 3) = 2 log 2 + log 3
         = 2(0.301) + 0.477 = 1.079
  log 5  = log(10/2) = 1 - 0.301 = 0.699
  log 2^20 = 20 log 2 = 20 x 0.301 = 6.02

THE DIGIT COUNT
  digits of N = floor(log N) + 1
  2^20: log = 6.02 -> floor + 1 = 7 digits
  check: 2^20 = 1,048,576 - seven digits ✓

THE BETWEEN QUESTION
  log_2 40: 2^5 = 32 < 40 < 64 = 2^6
  so log_2 40 lies between 5 and 6.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Exponent (index)** | the count of repeated multiplications: a^n; laws let exponents add, subtract and multiply instead. |
| **Logarithm** | log_a b = the power that a must be raised to, to give b: log_2 32 = 5 because 2^5 = 32. |
| **Common logarithm** | base 10 - written 'log'; log 10 = 1, log 100 = 2, log 1 = 0 in ANY base. |
| **Laws of logarithms** | product -> add logs; quotient -> subtract logs; power -> multiply the log: log(m^n) = n log m. |
| **log 2 and log 3** | the two memorised anchors: approximately 0.301 and 0.477; they build every common estimate (log 6 = 0.778, log 5 = 0.699). |
| **Digit-count rule** | a positive integer N has floor(log N) + 1 digits - the classic GATE application of logs. |

**Simple example:** logic first - convert every log question back to its power sentence; the laws only move numbers between the two notations.

**Solving 2^(x+1) = 32:**

```text
2^(x+1) = 32
32 is 2^5 (powers of 2: 2, 4, 8, 16, 32)
So: x + 1 = 5
        x = 4

No logs needed - SAME base on both sides
means: equate the exponents. Logs are only
for the questions where the bases differ.
```

- Powers of 2 up to 2^10 = 1024 and powers of 3 up to 3^4 = 81 should be instant - GA expects them.
- 2^10 = 1024 is nearly 10^3, so 2^10n has about 3n decimal digits - a 30-second estimator for growth questions.
- log 1 = 0 in every base; the log of a number between 0 and 1 is negative; logs exist only for positive inputs.
- To change base: log_a b = (log b) / (log a) - two bases can always be compared through base 10.

**Solved example - how many digits in 2^30?:** worked slowly, step by step.

1. Question: using log 2 = 0.301, how many digits does 2^30 have?
2. log(2^30) = 30 log 2 = 30 x 0.301 = 9.03.
3. Digit count = floor(9.03) + 1 = 9 + 1 = 10 digits.
4. Check against reality: 2^30 = 1,073,741,824 - exactly ten digits.
5. Final answer: 10 digits.

**Solved example - the between-integers question:** worked slowly, step by step.

1. Question: between which two consecutive integers does log_2 40 lie?
2. Powers of 2 around 40: 2^5 = 32 and 2^6 = 64.
3. Since 32 < 40 < 64 and the base 2 is greater than 1, log_2 32 = 5 < log_2 40 < log_2 64 = 6.
4. So the value lies between 5 and 6 (closer to 5, because 40 is closer to 32).
5. Final answer: between 5 and 6.

**GATE-level points:** what the exam does with this topic.

- The three log question types in GA: exact powers (same base - equate exponents), between-integers (bracket by known powers), and digit counts (floor(log N) + 1).
- Wrong options are built from the classic slips: adding exponents that should multiply ((a^m)^n), or log(m + n) = log m + log n (false - logs turn products into sums, not sums into products).
- Estimation with log 2 = 0.301 is accepted knowledge in GA - use it without apology.

**Common mistakes:** avoid these and half the wrong options die.

- Writing log(m + n) = log m + log n - false; only PRODUCTS split into log sums.
- Forgetting a^0 = 1 - it is the most common quick-answer option in exponent questions.
- Negative exponents: a^(-n) = 1/a^n, not -a^n: 3^(-2) = 1/9 = 0.111..., not -9.
- Digit count off by one: floor(log N) + 1 - a log of exactly 6 means 7 digits, not 6.

> **Quick revision:** *Index laws: a^m x a^n = a^(m+n); (a^m)^n = a^(mn); a^(-n) = 1/a^n; a^0 = 1. Log laws: log(mn) = log m + log n; log(m/n) = log m - log n; log(m^n) = n log m. Anchors: log 2 = 0.301, log 3 = 0.477. Digits of N = floor(log N) + 1.*

## Section 2.3 - Permutations and Combinations

Counting questions ask 'in how many ways?' - and the answer's shape depends on one question: does the ORDER matter? If yes, it is a permutation (arrangement); if no, a combination (selection).

**What it means:** the multiplication principle says: if stage 1 has m ways and stage 2 has n ways, the pair has m x n ways. A permutation counts ordered selections: nPr = n! / (n-r)!. A combination counts unordered selections: nCr = n! / (r! (n-r)!). And n! = n x (n-1) x ... x 1, with 0! = 1 by definition.

**Why it is needed:** GA counting questions come in exactly three costumes - committees (combinations), arrangements (permutations), and words with repeated letters (the division by repeats) - and all three are one formula each once the costume is named.

**How it works:** (1) Name the costume: order matters -> nPr; order does not -> nCr. (2) For words with repeated letters: divide the factorial of the length by the factorials of every repeat: arrangements of LEVEL = 5! / (2! x 2!) = 30. (3) For 'at least' questions, count the COMPLEMENT: at least one woman = total - no woman.

**The formulas on real numbers (all verified):**

```text
FACTORIALS
  4! = 24;  5! = 120;  0! = 1 (by definition)

SELECTIONS (order does not matter)
  C(10,3) = 10! / (3! 7!) = 120
  C(8,2)  = 28   (handshakes among 8 people)
  C(9,3)  = 84

ARRANGEMENTS (order matters)
  P(5,3)  = 5 x 4 x 3 = 60
  (3 of 5 posters on 3 marked walls)

WORDS WITH REPEATS
  GATE : 4 distinct letters      -> 4!  = 24
  LEVEL: L x2, E x2, V x1        -> 5!/(2!2!) = 30
  SUCCESS: S x3, C x2, U x1, E x1
                                 -> 7!/(3!2!) = 420

'AT LEAST' BY COMPLEMENT
  choose 3 of 9 (5 men, 4 women),
  at least one woman:
     C(9,3) - C(5,3) = 84 - 10 = 74
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Multiplication principle** | independent stages multiply: 3 shirts x 4 pants = 12 outfits; it is the root of both formulas. |
| **Factorial (n!)** | n x (n-1) x ... x 1; the number of ways to arrange n distinct items in a line; 0! = 1 so the formulas never break. |
| **Permutation (nPr)** | an ORDERED selection of r items from n: n! / (n-r)! - P(5,3) = 60. |
| **Combination (nCr)** | an UNORDERED selection of r items from n: n! / (r!(n-r)!) - C(5,3) = 10. |
| **Repeated-letter division** | arrangements of a word = (length)! / (product of (repeat counts)!) - repeats make arrangements identical. |
| **Complement counting** | 'at least one X' = total ways - ways with NO X - the standard route around long case lists. |

**Simple example:** logic first - ask the order question out loud: 'would ABC and BAC count twice?' If yes, permute; if not, combine.

**The order question decides the formula:**

```text
"Pick 3 students from 10 for a team."
  Would {A, B, C} and {C, B, A} be different
  teams? NO - same members.
  -> combination: C(10,3) = 120.

"Assign 3 students from 10 to
  roles: leader, coder, writer."
  A as leader is DIFFERENT from A as coder.
  -> ordered -> P(10,3) = 720,
     or C(10,3) x 3! = 120 x 6 = 720.
```

- nCr and nC(n-r) are equal: C(10,7) = C(10,3) = 120 - choosing what is in and choosing what is out are the same act.
- Small anchors: C(n,1) = n; C(n,2) = n(n-1)/2 (handshakes); C(n,n) = 1.
- 'At least one' should always trigger the complement: C(9,3) - C(5,3) = 74 beats listing four cases.
- Estimate before computing: C(10,3) must be under 10 x 10 x 10 / 6 ish - answers like 120 fit; answers like 720 smell like a permutation.

**Solved example - the committee with a condition:** worked slowly, step by step.

1. Question: a committee of 3 is chosen from 5 men and 4 women. In how many ways can it have EXACTLY 2 women?
2. Stage 1: choose 2 women from 4 - order does not matter: C(4,2) = 6.
3. Stage 2: choose 1 man from 5: C(5,1) = 5.
4. The stages are independent, so multiply: 6 x 5 = 30.
5. Final answer: 30 committees.

**Solved example - arrangements of a repeated-letter word:** worked slowly, step by step.

1. Question: in how many distinct ways can the letters of LEVEL be arranged?
2. LEVEL has 5 letters: L twice, E twice, V once.
3. If all were distinct: 5! = 120 arrangements.
4. The two L's are identical (swapping them changes nothing) and the two E's are identical: divide by 2! x 2! = 4.
5. Final answer: 120 / 4 = 30 arrangements.

**GATE-level points:** what the exam does with this topic.

- GA counting questions are exactly one of: C (selection), P (arrangement), repeated-letters division, or complement counting - identify the costume in the first ten seconds.
- The options are designed for the C-vs-P confusion: both 120 and 720 sit among the choices in most such questions.
- Small-number arithmetic (factorials to 7) is assumed instant - no calculator exists in the exam hall.

**Common mistakes:** avoid these and half the wrong options die.

- Using nPr where nCr is needed - the order question must be asked EVERY time, not assumed.
- Forgetting to divide by the repeats in word arrangements: LEVEL is 30, not 120.
- Counting 'at least one' by adding cases and missing one - the complement is both faster and complete.
- Multiplying choices that are NOT independent - if stage 2's options depend on stage 1's outcome, count by cases instead.

> **Quick revision:** *Order matters -> nPr = n!/(n-r)!; order does not -> nCr = n!/(r!(n-r)!). Word arrangements: (length)! / (repeats)!. 'At least one' = total - none. Anchors: C(10,3) = 120, P(10,3) = 720, handshakes C(n,2) = n(n-1)/2.*

## Section 2.4 - Series and Sequences

A series question gives a few numbers with one hidden rule and asks for the next term - or the sum of the first n terms. Every such question is solved by the same two probes: differences first, then ratios.

**What it means:** an arithmetic progression (AP) adds a fixed difference d (5, 11, 17, 23...); a geometric progression (GP) multiplies by a fixed ratio r (4, 12, 36...). Non-standard series hide polynomial patterns - squares, cubes, or differences that themselves form a series.

**Why it is needed:** 'find the next term' and 'find the missing term' are among the most repeated GA question types - and they are fully mechanical once the two probes are trained.

**How it works:** Probe 1 - differences: subtract neighbours; if the differences are constant it is an AP (next term = last + d); if the differences form their own simple series, use them. Probe 2 - ratios: divide neighbours; a constant ratio means a GP. Only then try shapes: compare with squares (1, 4, 9, 16, 25), cubes, and mixed patterns like n^2 + 1 (2, 5, 10, 17, 26).

**The two probes on four series (all verified):**

```text
PROBE 1: DIFFERENCES
  5, 11, 17, 23, ?
    differences: 6, 6, 6  -> AP with d = 6
    next: 23 + 6 = 29

  2, 6, 12, 20, 30, ?
    differences: 4, 6, 8, 10 -> growing by 2
    next difference: 12 -> next term 42
    (shape: n^2 + n)

PROBE 2: RATIOS
  4, 12, 36, ?
    ratios: 3, 3  -> GP with r = 3
    next: 36 x 3 = 108

SHAPES
  1, 4, 9, 16, 25, ?   -> squares   -> 36
  2, 5, 10, 17, 26, ?  -> n^2 + 1  -> 37
  3, 6, 12, 24, ?      -> x2 each  -> 48

AP / GP SUMS
  AP: a=7, d=5 -> 20th term = 7 + 19x5 = 102
      S(20) = 20/2 x (first + last) = 10 x 109 = 1090
  GP: 4, 12, 36, 108, 324, 972 (r = 3)
      S(6) = 4 x (3^6 - 1)/(3 - 1) = 1456
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **AP (arithmetic progression)** | each term = previous + d; nth term a + (n-1)d; sum = n/2 x (first + last). |
| **GP (geometric progression)** | each term = previous x r; nth term a x r^(n-1); sum of n terms a(r^n - 1)/(r - 1) for r not 1. |
| **Differences probe** | subtract consecutive terms first - constant differences mean AP; growing differences often mean a square or cubic pattern underneath. |
| **Ratios probe** | divide consecutive terms - a constant ratio means GP (and the ratio survives scaling: 4, 12, 36 has ratio 3 throughout). |
| **Shape patterns** | squares (n^2), n^2 + constant, n^2 + n, cubes (n^3), alternating signs - the standard hidden rules of GA series. |

**Simple example:** logic first - always run the differences probe BEFORE guessing a formula; three of four GA series fall to differences alone.

**A missing-term question, probed properly:**

```text
3, 5, 9, ?, 33

Differences probe on BOTH sides of the blank:
  5 - 3 = 2;   9 - 5 = 4
  ... 2, 4, ?, ?   -> try DOUBLING differences:
  9 + 8  = 17   (blank, from the left)
  17 + 16 = 33   (given, from the right) ✓

Both sides agree -> the rule is 'differences
double' and the missing term is 17.

A missing term must be PROVEN from both sides;
one side alone is only a guess.
```

- Sum of an AP without a formula sheet: average of first and last x count - S(20) = (7 + 102)/2 x 20 = 1090.
- GP with ratio 2 from 1: 1 + 2 + 4 + ... + 2^(n-1) = 2^n - 1 - the byte-counting series of computer science.
- Alternating series: check whether signs alternate (+, -, +, -) or pairs alternate - apply the difference probe to the absolute values first.
- The missing-term questions resolve by consistency: the rule must fit EVERY given gap, not just the gap nearest the blank.

**Solved example - the next term (two probes, one shape):** worked slowly, step by step.

1. Question: what comes next in 2, 6, 12, 20, 30, ...?
2. Differences probe: 6 - 2 = 4, 12 - 6 = 6, 20 - 12 = 8, 30 - 20 = 10 - the differences grow by 2.
3. So the next difference is 12, and the next term is 30 + 12 = 42.
4. Confirm the shape: 2 = 1x2, 6 = 2x3, 12 = 3x4, 20 = 4x5, 30 = 5x6 - the rule is n(n+1), and 6 x 7 = 42.
5. Final answer: 42.

**Solved example - the sum question (AP, 20 terms):** worked slowly, step by step.

1. Question: what is the sum of the first 20 terms of 7, 12, 17, 23, ...?
2. Identify: constant difference d = 5 - an AP with first term a = 7.
3. The 20th term: a + 19d = 7 + 19 x 5 = 102.
4. Sum = (count/2) x (first + last) = 10 x (7 + 102) = 10 x 109 = 1090.
5. Final answer: 1090.

**GATE-level points:** what the exam does with this topic.

- GA series questions reward the fixed probe order - differences, ratios, shapes - because it never depends on luck; guessing shapes first is how the wrong-option designers earn their keep.
- Wrong options are usually the term after the answer (missing the last difference) or a term from the wrong rule (a square where the rule was n^2 + n).
- Sum questions in GA are almost always AP or GP with n under 25 - both formulas fit on one line, so there is no excuse for a slow summation.

**Common mistakes:** avoid these and half the wrong options die.

- Stopping at the first pattern that fits PART of the series - the rule must fit every given gap.
- Confusing n^2 + n (2, 6, 12, 20) with n^2 + 1 (2, 5, 10, 17) - they share only their first term.
- Summing a GP with r - 1 in the denominator while r = 1 (the formula breaks; a constant series sums to n x term).
- Forgetting that the 'nth term' counts from 1: the 20th term of an AP uses 19 differences, not 20.

> **Quick revision:** *Probes in order: differences (AP or growing differences -> shapes), ratios (GP), then shapes (squares, cubes, n^2 + c). AP: a + (n-1)d, sum = n/2(first + last). GP: a x r^(n-1), sum = a(r^n - 1)/(r - 1). The rule must fit EVERY gap.*

## Chapter 2 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the computation rules that decide GA quantitative questions, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Ratio** | a comparison by parts: 2 : 3 means each unit splits into 2 and 3 parts of the same size. |
| **Percentage** | a fraction out of 100; 'of' means multiply: 15% of 240 = 0.15 x 240 = 36. |
| **Percentage change** | (new - old) / old x 100 - the denominator is always the ORIGINAL value. |
| **Multiplier** | the factor a change applies: +25% = 1.25, -20% = 0.80; successive changes multiply. |
| **Reverse percentage** | recovering the original from the after-change value: divide by the multiplier. |
| **Successive change formula** | a% then b% = a + b + ab/100 - one formula replacing two long multiplications. |
| **Exponent (index)** | the count of repeated multiplications: a^n; laws let exponents add, subtract and multiply instead. |
| **Logarithm** | log_a b = the power that a must be raised to, to give b: log_2 32 = 5 because 2^5 = 32. |
| **Common logarithm** | base 10 - written 'log'; log 10 = 1, log 100 = 2, log 1 = 0 in ANY base. |
| **Laws of logarithms** | product -> add logs; quotient -> subtract logs; power -> multiply the log: log(m^n) = n log m. |
| **log 2 and log 3** | the two memorised anchors: approximately 0.301 and 0.477; they build every common estimate (log 6 = 0.778, log 5 = 0.699). |
| **Digit-count rule** | a positive integer N has floor(log N) + 1 digits - the classic GATE application of logs. |
| **Multiplication principle** | independent stages multiply: 3 shirts x 4 pants = 12 outfits; it is the root of both formulas. |
| **Factorial (n!)** | n x (n-1) x ... x 1; the number of ways to arrange n distinct items in a line; 0! = 1 so the formulas never break. |
| **Permutation (nPr)** | an ORDERED selection of r items from n: n! / (n-r)! - P(5,3) = 60. |
| **Combination (nCr)** | an UNORDERED selection of r items from n: n! / (r!(n-r)!) - C(5,3) = 10. |
| **Repeated-letter division** | arrangements of a word = (length)! / (product of (repeat counts)!) - repeats make arrangements identical. |
| **Complement counting** | 'at least one X' = total ways - ways with NO X - the standard route around long case lists. |
| **AP (arithmetic progression)** | each term = previous + d; nth term a + (n-1)d; sum = n/2 x (first + last). |
| **GP (geometric progression)** | each term = previous x r; nth term a x r^(n-1); sum of n terms a(r^n - 1)/(r - 1) for r not 1. |
| **Differences probe** | subtract consecutive terms first - constant differences mean AP; growing differences often mean a square or cubic pattern underneath. |
| **Ratios probe** | divide consecutive terms - a constant ratio means GP (and the ratio survives scaling: 4, 12, 36 has ratio 3 throughout). |
| **Shape patterns** | squares (n^2), n^2 + constant, n^2 + n, cubes (n^3), alternating signs - the standard hidden rules of GA series. |
| **Estimation** | the habit of bounding the answer before computing it (45% of 80 is near 40) - the fastest error detector in an exam without a calculator. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Percentage change = (new - old) / old x 100** | the denominator is always the ORIGINAL value. |
| **Reverse percentage: original = final / multiplier** | +25% means multiply by 1.25, so recover by dividing by 1.25. |
| **Successive changes: a + b + ab/100** | +20% then -20% = -4%; multipliers multiply: 1.2 x 0.8 = 0.96. |
| **Index and log laws** | a^m x a^n = a^(m+n); (a^m)^n = a^(mn); log(mn) = log m + log n; log(m^n) = n log m. |
| **log anchors: log 2 = 0.301, log 3 = 0.477** | build all estimates: log 5 = 1 - 0.301 = 0.699, log 12 = 1.079. |
| **Digits of N = floor(log N) + 1** | 2^30 has floor(30 x 0.301) + 1 = 10 digits. |
| **nPr = n!/(n-r)! (order); nCr = n!/(r!(n-r)!) (no order)** | C(10,3) = 120 vs P(10,3) = 720 - ask the order question first. |
| **Word arrangements: (length)! / (repeats)!** | LEVEL: 5!/(2!2!) = 30; SUCCESS: 7!/(3!2!) = 420. |
| **AP: a + (n-1)d; sum = n/2 x (first + last)** | 7, 12, 17...: 20th term 102, sum 1090. |
| **GP: a x r^(n-1); sum = a(r^n - 1)/(r - 1)** | 4, 12, 36...: 6th term 972, sum 1456. |

### Important concepts

- Ratios divide by parts; percentages are fractions out of 100; 'of' multiplies and 'off' subtracts.
- Reverse percentages divide by the multiplier - subtracting the percent from the final value is the designed trap.
- Logs are the inverse notation of powers; same base means equate exponents, no logs needed.
- The order question (would ABC and BAC count twice?) selects nPr or nCr before any arithmetic begins.
- Complement counting turns 'at least one' into one subtraction.
- Series method is fixed: differences, then ratios, then shapes - and the rule must fit every given gap.

### Common mistakes

- Subtracting the percentage from the FINAL value in reverse-percentage problems - divide by the multiplier instead.
- Adding successive percentages: +10% and +10% is 21%, not 20%.
- Dividing by the new value in percentage-change questions.
- Reading 'of' as 'off' (or vice versa) - the sentence must be read to its last letter.
- Writing log(m + n) = log m + log n - false; only PRODUCTS split into log sums.
- Forgetting a^0 = 1 - it is the most common quick-answer option in exponent questions.
- Negative exponents: a^(-n) = 1/a^n, not -a^n: 3^(-2) = 1/9 = 0.111..., not -9.
- Digit count off by one: floor(log N) + 1 - a log of exactly 6 means 7 digits, not 6.
- Using nPr where nCr is needed - the order question must be asked EVERY time, not assumed.
- Forgetting to divide by the repeats in word arrangements: LEVEL is 30, not 120.
- Counting 'at least one' by adding cases and missing one - the complement is both faster and complete.
- Multiplying choices that are NOT independent - if stage 2's options depend on stage 1's outcome, count by cases instead.
- Stopping at the first pattern that fits PART of the series - the rule must fit every given gap.
- Confusing n^2 + n (2, 6, 12, 20) with n^2 + 1 (2, 5, 10, 17) - they share only their first term.
- Summing a GP with r - 1 in the denominator while r = 1 (the formula breaks; a constant series sums to n x term).
- Forgetting that the 'nth term' counts from 1: the 20th term of an AP uses 19 differences, not 20.
- Computing to the last digit before estimating - GA rewards the sixty-second bound as much as the ninety-second exact answer.

### GATE examination notes

- The five subtopics of this chapter are the official 'numerical computation and estimation' list - every GA paper samples at least three of them.
- The wrong options are not random: each one is a named slip from this chapter (wrong denominator, added percentages, C/P swap, missed last difference).
- All practice questions below are original GATE-style items; answers were verified by computation.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) What is 15% of 240?

- (A) 30
- (B) 36
- (C) 40
- (D) 3.6

**Q2.** (E) What is log_2 16?

- (A) 2
- (B) 3
- (C) 4
- (D) 8

**Q3.** (E) What is 0! + 5!?

- (A) 120
- (B) 121
- (C) 1
- (D) 25

**Q4.** (M) A price rises 25% and then falls 20%. What is the net change?

- (A) 5% up
- (B) 5% down
- (C) no change
- (D) 45% up

**Q5.** (M) After a 40% increase, a reading is 63. What was it before the increase?

- (A) 23.1
- (B) 45
- (C) 37.8
- (D) 88.2

**Q6.** (M) In how many ways can 3 reviewers be chosen from 10 for one paper?

- (A) 720
- (B) 1000
- (C) 120
- (D) 30

**Q7.** (M) What is the next term of 5, 11, 17, 23, ...?

- (A) 27
- (B) 28
- (C) 29
- (D) 35

**Q8.** (H) Using log 2 = 0.301, how many digits does 2^30 have?

- (A) 9
- (B) 10
- (C) 30
- (D) 31

**Q9.** (H) A panel needs 2 engineers from 6 and 2 managers from 5. How many panels are possible?

- (A) 150
- (B) 60
- (C) 300
- (D) 450

**Q10.** (H) What is the next term of 2, 5, 10, 17, 26, ...?

- (A) 35
- (B) 36
- (C) 37
- (D) 38

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | 0.15 x 240 = 36 (estimate: 10% is 24, 5% is 12; 24 + 12 = 36). |
| 2 | **C** | 2^4 = 16, so log_2 16 = 4. |
| 3 | **B** | 0! = 1 and 5! = 120; 1 + 120 = 121. |
| 4 | **C** | Successive formula: 25 - 20 + (25)(-20)/100 = 0; multipliers 1.25 x 0.80 = 1.00. |
| 5 | **B** | Reverse percentage: 63 / 1.40 = 45. |
| 6 | **C** | Order does not matter: C(10,3) = 120 (720 is the trap - that is P(10,3)). |
| 7 | **C** | Constant difference 6 (AP): 23 + 6 = 29. |
| 8 | **B** | log(2^30) = 9.03; floor(9.03) + 1 = 10 digits (2^30 = 1,073,741,824). |
| 9 | **A** | C(6,2) x C(5,2) = 15 x 10 = 150. |
| 10 | **C** | The rule is n^2 + 1: 6^2 + 1 = 37 (differences 3, 5, 7, 9, then 11). |

</details>
