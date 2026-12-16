# Chapter 5 - Combinatorics

> Subject: Engineering Mathematics (Section 1 of the CS paper)
> Place in the textbook: Engineering Mathematics Volume, Chapter 5 of 8
> Covers the official topic: counting; recurrence relations; generating functions
> Prepared: 16 December 2026

Combinatorics counts without listing: how many ways, how many selections, how many sequences - answered by formulas instead of fingers. Its two advanced tools, recurrence relations and generating functions, turn counting problems into algebra, and both are tested directly.

How this chapter works: four lessons. The counting foundations first (sum and product rules, permutations, combinations, the binomial theorem), then recurrence relations (setting them up and solving them with characteristic equations), then generating functions (sequences as algebra and coefficient extraction), and finally a mixed drill of the question families.

Prerequisites: Chapter 2's sets and functions. One habit throughout: for every problem, first decide the two adjectives - ordered or unordered, repetition allowed or not - because those two choices select the formula.

## Section 5.1 - Counting Foundations: Rules, Permutations, Combinations

All of counting rests on two rules - sum (or) and product (and) - and grows two formulas from them: the permutation count for ordered selections and the combination count for unordered ones.

**What it means:** the sum rule counts alternatives: 8 laptops or 5 tablets means 8 + 5 choices. The product rule counts stages: 8 laptops in 5 colours means 8 x 5 choices. A permutation selects k items from n IN ORDER: P(n, k) = n(n-1)...(n-k+1) = n!/(n-k)!. A combination selects k items from n with order ignored: C(n, k) = n!/(k!(n-k)!) - the permutation count divided by the k! orders of each selection.

**Why it is needed:** permutations and combinations are the single most-used formulas of GATE aptitude AND this section - appearing in probability questions, algorithm-analysis counts and direct 'how many ways' items.

**How it works:** choose the formula with the two adjectives. Ordered with repetition: n^k. Ordered without: P(n,k). Unordered without: C(n,k). Unordered with repetition: C(n+k-1, k) (stars and bars). The binomial theorem packages combinations: (x + y)^n expands with C(n,k) x^k y^(n-k); setting x = y = 1 gives the identity that all binomial coefficients sum to 2^n, and x = 1, y = -1 gives that even and odd coefficients balance.

**The formula sheet (every value verified):**

```text
THE FOUR CASES (select k from n)
  ordered, repeat    n^k
  ordered, no repeat P(n,k) = n!/(n-k)!
  unordered, no repeat  C(n,k) = n!/(k!(n-k)!)
  unordered, repeat C(n+k-1, k)  (stars and bars)

VALUES
  P(5, 2) = 5 x 4 = 20
  C(5, 2) = 10
  C(10, 3) = 120
  C(n, k) = C(n, n-k):  C(5, 2) = C(5, 3)

BINOMIAL THEOREM
  (x + y)^n = sum of C(n,k) x^k y^(n-k)
  put x = y = 1:  sum of C(n,k) = 2^n
    n = 6 -> 1 + 6 + 15 + 20 + 15 + 6 + 1
             = 64
  put x = 1, y = -1: even-indexed sum
    = odd-indexed sum = 2^(n-1) = 32

CIRCULAR ARRANGEMENTS
  n people around a round table:
  (n-1)!  (rotations identified)
  5 people -> 4! = 24 seatings
  necklace (flip also same): (n-1)!/2
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Sum rule** | for disjoint alternatives, ADD: 8 or 5 choices = 13 - the 'or' rule. |
| **Product rule** | for independent stages, MULTIPLY: 8 x 5 - the 'and' rule; the engine behind n^k and P(n,k). |
| **Permutation** | an ordered selection: P(n,k) = n!/(n-k)!; P(5,2) = 20 ordered pairs. |
| **Combination** | an unordered selection: C(n,k) = n!/(k!(n-k)!); C(5,2) = 10 pairs; symmetry C(n,k) = C(n,n-k). |
| **Stars and bars** | unordered selection with repetition: C(n+k-1, k); choosing 3 ice creams among 4 flavours = C(6,3) = 20. |
| **Binomial coefficient** | C(n,k) is the k-th coefficient of (x+y)^n; rows of Pascal's triangle sum to 2^n. |

**Simple example:** logic first - name the two adjectives (ordered? repetition?) before touching any formula; the adjectives ARE the formula choice.

**The two adjectives at work:**

```text
"A team of 3 from 10 students, with a
 leader, a scribe and a member."

Stage 1 - CHOOSE the 3 people
  (unordered, no repeat): C(10,3) = 120.
Stage 2 - ASSIGN the 3 roles
  (ordered): 3! = 6.
Product rule: 120 x 6 = 720.

Alternative one-shot view: the leader 10
ways, the scribe 9, the member 8:
P(10,3) = 10 x 9 x 8 = 720.  Same
answer - two correct decompositions
must ALWAYS agree (a built-in check).
```

- Ordered selections with repetition are the functions of Chapter 2 revisited: n^k functions from a k-set to an n-set.
- Complementary counting: if 'at least one' is hard, count 'none' and subtract: C(n,k) - C(n-r,k) counts selections that include a fixed r.
- The Vandermonde identity C(m+n, r) = sum of C(m,i)C(n,r-i) merges two pools - verify small cases by expanding.
- Circular arrangements fix one person and permute the rest: (n-1)! - the standard trick for round-table questions.

**Solved example - ordered vs unordered, side by side:** worked slowly, step by step.

1. Question: from 5 books, in how many ways can a student (i) arrange 2 on a shelf, (ii) pick 2 to borrow?
2. (i) is ordered (shelf positions differ): P(5,2) = 5 x 4 = 20.
3. (ii) is unordered (a borrowed pair is a pair): C(5,2) = 10.
4. The ratio is exactly 2! = 2: each unordered pair supports 2 orders.
5. Final answer: 20 and 10 - and for k = 3 the ratio would be 3! = 6 (P(5,3) = 60 vs C(5,3) = 10).

**Solved example - the binomial sums:** worked slowly, step by step.

1. Question: for (1 + x)^6, what is the sum of all coefficients, and the sum of the even-positioned ones?
2. Sum of all coefficients: substitute x = 1: 2^6 = 64 (the row 1, 6, 15, 20, 15, 6, 1 adds to 64).
3. Sum of even-positioned: substitute x = 1 and x = -1 and average - equivalently (2^6 + 0)/2 = 32.
4. Check directly: 1 + 15 + 15 + 1 = 32 (positions 0, 2, 4, 6), and 6 + 20 + 6 = 32 - they balance exactly.
5. Final answer: 64 and 32 - the alternating sum being 0 is why the halves match.

**GATE-level points:** what the exam does with this topic.

- GATE counting questions turn on the two adjectives; the options are usually the other formulas' answers (C instead of P, n^k instead of C(n+k-1,k)).
- Binomial identities asked: total 2^n, alternating 0, halves 2^(n-1), and the k=1..n sum 2^n - 1.
- Multi-stage problems: decompose into stages (product rule) and verify by a second decomposition when time allows - agreeing methods is the strongest check in combinatorics.

**Common mistakes:** avoid these and half the wrong options die.

- Using C(n,k) where order matters - passwords, rankings, podiums are ordered.
- Dividing by k! when the k items were never distinguishable by position - only ordered counts get the k! division.
- Forgetting the circular fix: tables give (n-1)!, not n!.
- Counting 'at least one' directly instead of complementing ('none' subtracted from total).

> **Quick revision:** *Sum rule (or), product rule (and). Ordered+repeat: n^k; ordered: P(n,k) = n!/(n-k)!; unordered: C(n,k) = n!/(k!(n-k)!); unordered+repeat: C(n+k-1,k). Circular: (n-1)!. Binomial: sum 2^n, alternating 0, halves 2^(n-1). Complement: 'at least one' = total - 'none'.*

## Section 5.2 - Recurrence Relations

A recurrence relation defines a sequence through its own earlier terms: the Fibonacci-style a(n) = a(n-1) + a(n-2). Counting problems with stages (towers, tilings, strings) almost always yield recurrences first - the skill is setting them up, then solving them.

**What it means:** a linear homogeneous recurrence with constant coefficients, a(n) = c1 a(n-1) + c2 a(n-2), is solved by its characteristic equation: assume a(n) = r^n, which turns the recurrence into c1 r + c2 r^2... precisely: r^2 = c1 r + c2. Two distinct roots r1, r2 give the general solution a(n) = A r1^n + B r2^n, with A and B fixed by the initial conditions. Repeated roots give (A + Bn) r^n.

**Why it is needed:** recurrences are the mathematics of algorithms - the running-time equations of divide-and-conquer are solved with exactly these techniques - and GATE asks both the counting set-up and the characteristic-equation solution directly.

**How it works:** (1) Set up: express stage n through earlier stages (Hanoi: moving n rings = move n-1, move the big one, move n-1 again: h(n) = 2h(n-1) + 1). (2) Solve second-order linear recurrences by the characteristic equation r^2 = c1 r + c2; fit A, B from a(0), a(1). (3) Non-homogeneous terms: try a particular solution of the same shape (constant term -> try a constant). (4) Always verify the closed form against the first few iterated terms - a one-line check that catches sign slips.

**Two solved recurrences (every term verified):**

```text
EXAMPLE 1:  a(n) = 5a(n-1) - 6a(n-2),
            a(0) = 1, a(1) = 5
  characteristic:  r^2 = 5r - 6
     (r - 2)(r - 3) = 0  -> r = 2, 3
  general:  a(n) = A 2^n + B 3^n
  fit:  A + B = 1;  2A + 3B = 5
     ->  A = -2, B = 3
  closed form:  a(n) = 3 x 3^n - 2 x 2^n
              = 3^(n+1) - 2^(n+1)
  CHECK:  a(0) = 3 - 2 = 1 ok
          a(1) = 9 - 4 = 5 ok
          a(2) = 27 - 8 = 19
     iterate: 5x5 - 6x1 = 19 ok
          a(3) = 81 - 16 = 65
     iterate: 5x19 - 6x5 = 65 ok

EXAMPLE 2:  Tower of Hanoi
  h(n) = 2h(n-1) + 1,  h(1) = 1
  closed form:  h(n) = 2^n - 1
  h(5) = 31 (verified by iteration)
  (non-homogeneous: the '+1' shifts the
   solution by the constant -1)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Recurrence relation** | a sequence rule defining a(n) via earlier terms plus initial conditions; the natural output of stage-wise counting. |
| **Linear homogeneous (constant coefficients)** | a(n) = c1 a(n-1) + c2 a(n-2) with constant c's - the class solved by characteristic equations. |
| **Characteristic equation** | assume a(n) = r^n: the recurrence becomes r^2 = c1 r + c2; its roots build the general solution. |
| **General solution** | distinct roots: A r1^n + B r2^n; repeated root: (A + Bn) r^n; A and B come from the initial conditions. |
| **Non-homogeneous recurrence** | extra term g(n) on the right: solve the homogeneous part, add a particular solution of g's shape. |
| **Iteration check** | compute 3-4 terms by hand from the recurrence and from the closed form - they must agree; this check is mandatory in exams. |

**Simple example:** logic first - the closed form means nothing until it reproduces the iterated terms; every solved recurrence ends with that check.

**Fibonacci, checked the same way:**

```text
a(n) = a(n-1) + a(n-2),  a(0) = 0,
                              a(1) = 1
  characteristic:  r^2 = r + 1
     r = (1 +- sqrt5)/2
  closed form (Binet) - rarely needed;
  the ITERATED TERMS are the exam:

  n    : 0  1  2  3  4  5  6  7  8  9 10
  a(n) : 0  1  1  2  3  5  8 13 21 34 55

  a(10) = 55 - a number to know on
  sight; the recurrence appears in
  tilings and strings questions
```

- First-order recurrences a(n) = c a(n-1) solve immediately: a(n) = c^n a(0); with a(n) = 2a(n-1) and a(0) = 1, a(5) = 32.
- The sum recurrence a(n) = a(n-1) + n with a(0) = 0 yields the triangular numbers n(n+1)/2 - a(n) = 15 for n = 5.
- Counting strings without a pattern (no two consecutive symbols) is the classic set-up exercise: valid strings of length n extend valid strings of length n-1 and n-2 - Fibonacci in disguise.
- Divide-and-conquer recurrences (T(n) = 2T(n/2) + n) belong to the Algorithms subject - the technique differs (Master theorem), but the set-up discipline is identical.

**Solved example - solving a second-order recurrence completely:** worked slowly, step by step.

1. Question: solve a(n) = a(n-1) + 6a(n-2) with a(0) = 2, a(1) = 1.
2. Characteristic equation: r^2 = r + 6, so (r - 3)(r + 2) = 0 - roots 3 and -2.
3. General solution: a(n) = A 3^n + B (-2)^n.
4. Fit: A + B = 2 and 3A - 2B = 1; from the first, B = 2 - A; substitute: 3A - 4 + 2A = 1, so 5A = 5, A = 1, B = 1.
5. Closed form: a(n) = 3^n + (-2)^n. Check: a(0) = 1 + 1 = 2 ok; a(1) = 3 - 2 = 1 ok; a(2) = 9 + 4 = 13, and iterating: 1 + 6x2 = 13 ok.

**Solved example - setting up a recurrence from a counting story:** worked slowly, step by step.

1. Question: valid strings of length n over {0, 1} with no two consecutive 1s - set up the recurrence and give the first values.
2. A valid string of length n either ends in 0 (any valid string of length n-1 before it) or ends in 1 (then position n-1 must be 0, and before that any valid string of length n-2).
3. So a(n) = a(n-1) + a(n-2), with a(1) = 2 (0, 1) and a(2) = 3 (00, 01, 10).
4. Iterate: a(3) = 5, a(4) = 8, a(5) = 13 - Fibonacci shifted.
5. Final answer: the count of valid strings of length n is Fibonacci number F(n+2); for n = 5 that is 13 (verified by the project's checker by brute enumeration of all 32 strings).

**GATE-level points:** what the exam does with this topic.

- The recurring exam shape: given a recurrence and initials, produce a(3), a(4) or the closed form - the iteration check doubles as the answer's proof.
- Characteristic equations asked: r^2 = 5r - 6 (roots 2, 3) and r^2 = r + 6 (roots 3, -2) are the standard clean-root examples.
- Set-up questions (strings, tilings, Hanoi) reward writing the stage decomposition BEFORE any algebra - the recurrence IS the answer half the time.

**Common mistakes:** avoid these and half the wrong options die.

- Writing the characteristic equation as r^2 + c1 r + c2 = 0 instead of r^2 = c1 r + c2 - the roots come out wrong (test them in the recurrence).
- Fitting A and B with a(1), a(2) when the recurrence starts at a(0), a(1) - use the values you actually own.
- Forgetting the +1 particular-solution shift in Hanoi-style non-homogeneous recurrences (the answer is 2^n - 1, not 2^n).
- Submitting a closed form without the iteration check - the check takes ten seconds and catches every sign slip.

> **Quick revision:** *Recurrence: sequence defined by earlier terms + initials. Linear homogeneous second order: characteristic r^2 = c1 r + c2; distinct roots A r1^n + B r2^n; repeated (A + Bn) r^n; fit from initials; ALWAYS verify a(2), a(3) by iteration. Hanoi: 2^n - 1 (h(5) = 31). Fibonacci: a(10) = 55. Strings without consecutive 1s: Fibonacci shifted.*

## Section 5.3 - Generating Functions

A generating function packs a whole sequence into one algebraic object: the coefficients of a power series. Sequence manipulation becomes algebra - and coefficient extraction becomes counting.

**What it means:** the (ordinary) generating function of a sequence a(0), a(1), a(2), ... is G(x) = a(0) + a(1)x + a(2)x^2 + ... The standard series: the all-ones sequence gives 1/(1-x); the sequence 2^n gives 1/(1-2x); the counting sequence C(n,k) for fixed n gives (1+x)^n; and 1/(1-x)^k generates combinations with repetition.

**Why it is needed:** generating functions solve recurrences mechanically (multiplying by x and summing converts the recurrence into an equation for G) and count selections with constraints directly - two GATE-tested skills and the bridge to the binomial identities of Section 5.1.

**How it works:** (1) Read a sequence off its series: the coefficient of x^n in 1/(1-x)^3 is C(n+2, 2) - the combinations-with-repetition count. (2) Multiply series term by term: the product of two generating functions convolves the sequences - the algebra behind Vandermonde. (3) Solve a recurrence: write G(x), express the recurrence as an equation in G, solve for G, then read off coefficients. (4) Constraint counting: each factor 1/(1-x^k) = unlimited copies of the value k; the coefficient of x^n in the product counts the selections summing to n.

**The standard series and two worked coefficients (all verified):**

```text
THE STANDARD SERIES
  1 + x + x^2 + ...        = 1/(1-x)
  1 + 2x + 4x^2 + ...      = 1/(1-2x)
  (1 + x)^n                coefficients C(n,k)
  1/(1-x)^2 = 1 + 2x + 3x^2 + ...
  1/(1-x)^3: coeff of x^n is
     C(n+2, 2)  (e.g. x^2 -> C(4,2) = 6)

COEFFICIENT EXTRACTION
  [x^3] (1+x)^5   = C(5,3)  = 10
  [x^2] 1/(1-x)^3 = C(4,2)  = 6

CONSTRAINT COUNTING (making change)
  ways to make n from parts 1, 2, 3
  (unlimited copies of each):
  coefficient of x^n in
    1/((1-x)(1-x^2)(1-x^3))
  n = 6 -> 7 ways:
    3+3, 3+2+1, 3+1+1+1, 2+2+2,
    2+2+1+1, 2+1+1+1+1, 1x6
  (each factor allows unlimited copies
   of that part; verified by expansion)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Generating function** | G(x) = sum of a(n) x^n - the sequence stored as a power series; 'the sequence is the coefficients'. |
| **Geometric series** | 1 + x + x^2 + ... = 1/(1-x) for \|x\| < 1 - the base series of the whole subject. |
| **Scaling** | the sequence a(n) = c^n generates 1/(1 - cx); x2^n generates 1/(1-2x). |
| **Convolution** | the product of two generating functions sums over all splits: (fg)(n) = a(0)b(n) + ... + a(n)b(0) - the algebra under Vandermonde's identity. |
| **Coefficient extraction** | [x^n] G(x): reading one term; (1+x)^n gives C(n,k), 1/(1-x)^k gives C(n+k-1, k-1)... with k = 3: C(n+2, 2). |
| **Partition generating function** | 1/((1-x)(1-x^2)(1-x^3)) counts selections from parts 1, 2, 3 - each factor a geometric series in x^k. |

**Simple example:** logic first - match the sequence to a KNOWN series before deriving anything; the short list above answers most questions.

**Solving a recurrence with a generating function:**

```text
a(n) = 2a(n-1),  a(0) = 1

G = a(0) + a(1)x + a(2)x^2 + ...
Multiply the recurrence by x^n and
sum for n >= 1:

sum_{n>=1} a(n)x^n = 2 sum_{n>=1} a(n-1)x^n
  G - a(0)      = 2x G
  G - 1         = 2x G
  G(1 - 2x)     = 1
  G             = 1/(1-2x)

Coefficient of x^n in 1/(1-2x) is 2^n
-> a(n) = 2^n  (a(5) = 32, matching
the iteration).
```

- Addition of generating functions adds sequences termwise; multiplication convolves them - two operations, two sequence meanings.
- The shift xG(x) shifts a sequence right by one (a new leading zero); it is the algebra used when a recurrence references a(n-1).
- Binomial theorem as a generating function: (1+x)^n packages C(n,k) - coefficient questions on (1+x)^n are combination questions.
- Partial fractions turn rational G(x) back into standard series: 1/((1-x)(1-2x)) = 2/(1-2x) - 1/(1-x), so a(n) = 2^(n+1) - 1.

**Solved example - reading a sequence from a series:** worked slowly, step by step.

1. Question: what sequence does G(x) = 1/(1-3x) generate, and what is its fifth term?
2. The form matches 1/(1 - cx) with c = 3, which generates the sequence 1, c, c^2, ...
3. So the sequence is a(n) = 3^n: 1, 3, 9, 27, 81, 243, ...
4. The fifth term (n = 5) is 3^5 = 243.
5. Final answer: a(n) = 3^n, a(5) = 243 - the scaling rule in action.

**Solved example - counting selections with a constraint:** worked slowly, step by step.

1. Question: how many ways can 6 be made from parts 1, 2 and 3 (unlimited copies, order irrelevant)?
2. Each part k contributes the factor 1/(1-x^k) - a geometric series allowing 0, 1, 2, ... copies of k.
3. The answer is the coefficient of x^6 in 1/((1-x)(1-x^2)(1-x^3)).
4. Expanding (verified in the project's checker): the coefficient is 7 - the seven partitions 3+3, 3+2+1, 3+1+1+1, 2+2+2, 2+2+1+1, 2+1+1+1+1, 1+1+1+1+1+1.
5. Final answer: 7 - and the same method scales to any part set and target.

**GATE-level points:** what the exam does with this topic.

- GATE generating-function questions: match to standard series (1/(1-cx), (1+x)^n, 1/(1-x)^k) or extract a small coefficient - the short table of this lesson.
- Products of series mean constrained selection: coin-change and dice questions are coefficient extractions in costume.
- The recurrence-solving route (G equation, solve, read coefficients) is asked as a 2-mark: keep the algebra in fractions, never decimals.

**Common mistakes:** avoid these and half the wrong options die.

- Reading the coefficient of x^n as a(n+1) - indexing slips are the number-one error; anchor with the x^0 term.
- Using 1/(1-x) to generate 2^n - the scaling constant must enter as 1/(1-2x).
- Expanding products only to the needed order: coefficients beyond x^n are irrelevant - stop at x^n to save time.
- Confusing ordinary with exponential generating functions - GATE's combinatorics uses ordinary ones.

> **Quick revision:** *G(x) = sum a(n)x^n. 1/(1-x): ones; 1/(1-cx): c^n; (1+x)^n: C(n,k); 1/(1-x)^k: C(n+k-1,k-1). [x^3]\(1+x)^5 = 10; [x^2] 1/(1-x)^3 = 6. Change-making: product of 1/(1-x^k); {1,2,3} to make 6: 7 ways. Solve recurrences: shift (xG), sum, solve for G, read coefficients.*

## Section 5.4 - The GATE Combinatorics Families

Combinatorics questions come in four families: formula selection (the two adjectives), binomial identities, recurrence solving, and generating-function matching. This closing lesson drills them together with the arrangements-with-identical-items tool.

**What it means:** the families: (1) pick the formula (P, C, n^k, C(n+k-1,k)); (2) binomial sums and coefficients; (3) set up and solve recurrences; (4) read generating functions. Plus one more tool: arranging n items where groups are identical gives n! divided by the factorials of the group sizes.

**Why it is needed:** mixed drilling is what the exam actually tests - one question can need an identical-items arrangement, then a complement, then a binomial sum; recognising the chain of tools is the skill.

**How it works:** (1) Identical items: arrangements of MISSISSIPPI = 11!/(1! 4! 4! 2!) - divide by each repeated letter's factorial. (2) Complement: 'at least one' = total - none. (3) Chain tools: a selection count feeding into a binomial sum, or a recurrence verified against a brute-force enumeration for small n. (4) Sanity-check every answer with a small case your hand can enumerate.

**The identical-items division rule (verified):**

```text
ARRANGEMENTS WITH IDENTICAL ITEMS
  n items, groups of sizes s1, s2, ...:
  n! / (s1! s2! ... )

  MISSISSIPPI:  11 letters
    M 1, I 4, S 4, P 2
    11! / (1! 4! 4! 2!) = 34650

  AABBB: 5!/(2!3!) = 10

WHY: 11! arrangements of 'labelled'
letters; unlabelling 4 identical I's
divides by 4!, etc.  Each division
removes exactly the overcount of
permuting identical items.

THE SMALL-CASE CHECK (always)
  AAB: 3!/(2!1!) = 3 -> AAB, ABA, BAA
  - three, as the hand enumeration says.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Identical-items arrangements** | n!/(s1! s2! ...): divide the labelled count by each identical group's factorial - MISSISSIPPI: 34650. |
| **Complement counting** | 'at least one' = total - 'none'; the standard escape from awkward direct counting. |
| **Small-case check** | verify any formula on the smallest case your hand can enumerate - the cheapest bug-catcher in combinatorics. |
| **Tool chains** | selection count, then arrangement, then identity - multi-step questions are chains of single-step tools. |

**Simple example:** logic first - name the family, apply its one tool, and close with a small-case check; a chain is just that twice.

**A mixed drill in one table:**

```text
QUESTION                              FAMILY     TOOL
----------------------------------------------------------------
"5 books, 2 on a shelf"               formula    P(5,2) = 20
"5 books, 2 borrowed"                 formula    C(5,2) = 10
"sum of coefficients of (1+x)^6"     identity   2^6 = 64
"arrangements of AABBB"              identical  5!/(2!3!) = 10
"ways to make 6 from 1,2,3"          generating [x^6] product = 7
"h(5) for Hanoi h(n)=2h(n-1)+1"      recurrence 2^5 - 1 = 31
"valid strings length 5, no '11'"    setup      F(7) = 13

The costume varies - the family list
does not.
```

- Arrangements of identical items extend selections: C(n, k) itself is the identical-items rule for two groups (k chosen, n-k rejected): n!/(k!(n-k)!).
- 'At least one head in 4 tosses' = 2^4 - 1 = 15 - complement counting meeting probability halfway.
- The valid-strings recurrence (no consecutive 1s) is verified by brute force for n = 5: exactly 13 of the 32 binary strings qualify.
- Every final number in this chapter was machine-checked: binomial sums, recurrence iterations, coefficient extractions, the partition count 7 and MISSISSIPPI's 34650.

**Solved example - MISSISSIPPI, step by step:** worked slowly, step by step.

1. Question: how many distinct arrangements of the letters of MISSISSIPPI are there?
2. Count the letters: 11 total - M once, I four times, S four times, P twice.
3. Arrange 11 labelled items: 11! ways.
4. Unlabel: divide by 4! (the I's), 4! (the S's) and 2! (the P's): 11!/(1! 4! 4! 2!).
5. Final answer: 39916800/(1 x 24 x 24 x 2) = 34650 (verified by exact computation).

**Solved example - the complement shortcut:** worked slowly, step by step.

1. Question: how many 5-bit strings contain at least one 1?
2. Total strings: 2^5 = 32.
3. Strings with NO 1: exactly one (00000).
4. Complement: 32 - 1 = 31.
5. Final answer: 31 - and notice this equals Hanoi's h(5); two stories, one subtraction.

**GATE-level points:** what the exam does with this topic.

- Four families plus identical-items - the drill table of this lesson covers every combinatorics question of recent papers.
- The two adjectives (ordered? repetition?) and the two checks (small case, iteration) convert combinatorics from guesswork into procedure.
- Combinatorics feeds probability (Chapter 8): every 'random strings' question is a counting question in costume.

**Common mistakes:** avoid these and half the wrong options die.

- Dividing by factorials of DISTINCT items too - only identical groups get divided.
- Missing the complement when 'at least' appears - direct counting of 'at least one' is the slow road.
- Skipping the small-case check - every formula in this chapter fails gracefully on a 3-letter case if misapplied.
- Answerering a chain's first step and forgetting the second (selection then arrangement) - reread the question for a second verb.

> **Quick revision:** *Families: formula (two adjectives), identities (2^n, 2^(n-1), alternating 0), recurrences (characteristic equation + iteration check), generating functions (standard series + coefficients). Identical items: n!/(s1!s2!...) - MISSISSIPPI 34650. Complement: at least one = total - none. Small-case check always.*

## Chapter 5 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formulas and standard series, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Sum rule** | for disjoint alternatives, ADD: 8 or 5 choices = 13 - the 'or' rule. |
| **Product rule** | for independent stages, MULTIPLY: 8 x 5 - the 'and' rule; the engine behind n^k and P(n,k). |
| **Permutation** | an ordered selection: P(n,k) = n!/(n-k)!; P(5,2) = 20 ordered pairs. |
| **Combination** | an unordered selection: C(n,k) = n!/(k!(n-k)!); C(5,2) = 10 pairs; symmetry C(n,k) = C(n,n-k). |
| **Stars and bars** | unordered selection with repetition: C(n+k-1, k); choosing 3 ice creams among 4 flavours = C(6,3) = 20. |
| **Binomial coefficient** | C(n,k) is the k-th coefficient of (x+y)^n; rows of Pascal's triangle sum to 2^n. |
| **Recurrence relation** | a sequence rule defining a(n) via earlier terms plus initial conditions; the natural output of stage-wise counting. |
| **Linear homogeneous (constant coefficients)** | a(n) = c1 a(n-1) + c2 a(n-2) with constant c's - the class solved by characteristic equations. |
| **Characteristic equation** | assume a(n) = r^n: the recurrence becomes r^2 = c1 r + c2; its roots build the general solution. |
| **General solution** | distinct roots: A r1^n + B r2^n; repeated root: (A + Bn) r^n; A and B come from the initial conditions. |
| **Non-homogeneous recurrence** | extra term g(n) on the right: solve the homogeneous part, add a particular solution of g's shape. |
| **Iteration check** | compute 3-4 terms by hand from the recurrence and from the closed form - they must agree; this check is mandatory in exams. |
| **Generating function** | G(x) = sum of a(n) x^n - the sequence stored as a power series; 'the sequence is the coefficients'. |
| **Geometric series** | 1 + x + x^2 + ... = 1/(1-x) for \|x\| < 1 - the base series of the whole subject. |
| **Scaling** | the sequence a(n) = c^n generates 1/(1 - cx); x2^n generates 1/(1-2x). |
| **Convolution** | the product of two generating functions sums over all splits: (fg)(n) = a(0)b(n) + ... + a(n)b(0) - the algebra under Vandermonde's identity. |
| **Coefficient extraction** | [x^n] G(x): reading one term; (1+x)^n gives C(n,k), 1/(1-x)^k gives C(n+k-1, k-1)... with k = 3: C(n+2, 2). |
| **Partition generating function** | 1/((1-x)(1-x^2)(1-x^3)) counts selections from parts 1, 2, 3 - each factor a geometric series in x^k. |
| **Identical-items arrangements** | n!/(s1! s2! ...): divide the labelled count by each identical group's factorial - MISSISSIPPI: 34650. |
| **Complement counting** | 'at least one' = total - 'none'; the standard escape from awkward direct counting. |
| **Small-case check** | verify any formula on the smallest case your hand can enumerate - the cheapest bug-catcher in combinatorics. |
| **Tool chains** | selection count, then arrangement, then identity - multi-step questions are chains of single-step tools. |
| **Combinatorial species** | the class of structures being counted - strings, selections, arrangements, partitions - which the two adjectives and the identical-groups rule fully describe for GATE purposes. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **The four selection counts** | ordered+repeat n^k; ordered P(n,k) = n!/(n-k)!; unordered C(n,k) = n!/(k!(n-k)!); unordered+repeat C(n+k-1,k). |
| **Circular arrangements: (n-1)! (necklaces: (n-1)!/2)** | 5 people round a table: 4! = 24. |
| **Binomial sums** | sum C(n,k) = 2^n (n = 6: 64); alternating 0; halves 2^(n-1) = 32. |
| **Identical items: n!/(s1! s2! ...)** | MISSISSIPPI: 11!/(1!4!4!2!) = 34650; AABBB: 10. |
| **Characteristic equation: r^2 = c1 r + c2** | roots r1, r2 -> a(n) = A r1^n + B r2^n; a(n) = 5a(n-1) - 6a(n-2) gives 3^(n+1) - 2^(n+1). |
| **Hanoi: h(n) = 2^n - 1** | h(5) = 31. |
| **Fibonacci iterates** | 0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55 - a(10) = 55; no-'11' strings of length 5: 13. |
| **Standard series** | 1/(1-x): ones; 1/(1-cx): c^n; (1+x)^n: C(n,k); 1/(1-x)^k: C(n+k-1, k-1). |
| **Coefficient facts** | [x^3]\(1+x)^5 = 10; [x^2] 1/(1-x)^3 = C(4,2) = 6; {1,2,3}-parts making 6: 7 ways. |

### Important concepts

- The two adjectives - ordered or not, repetition or not - select the counting formula.
- Recurrences capture stage-wise counting; characteristic equations solve them; iteration verifies them.
- Generating functions store sequences as series; products convolve (Vandermonde); each factor 1/(1-x^k) allows unlimited copies of part k.
- Complement counting turns 'at least one' into a subtraction.
- Identical items divide the labelled count by the group factorials.
- The two checks - small-case enumeration and closed-form-vs-iteration agreement - make combinatorics self-verifying.

### Common mistakes

- Using C(n,k) where order matters - passwords, rankings, podiums are ordered.
- Dividing by k! when the k items were never distinguishable by position - only ordered counts get the k! division.
- Forgetting the circular fix: tables give (n-1)!, not n!.
- Counting 'at least one' directly instead of complementing ('none' subtracted from total).
- Writing the characteristic equation as r^2 + c1 r + c2 = 0 instead of r^2 = c1 r + c2 - the roots come out wrong (test them in the recurrence).
- Fitting A and B with a(1), a(2) when the recurrence starts at a(0), a(1) - use the values you actually own.
- Forgetting the +1 particular-solution shift in Hanoi-style non-homogeneous recurrences (the answer is 2^n - 1, not 2^n).
- Submitting a closed form without the iteration check - the check takes ten seconds and catches every sign slip.
- Reading the coefficient of x^n as a(n+1) - indexing slips are the number-one error; anchor with the x^0 term.
- Using 1/(1-x) to generate 2^n - the scaling constant must enter as 1/(1-2x).
- Expanding products only to the needed order: coefficients beyond x^n are irrelevant - stop at x^n to save time.
- Confusing ordinary with exponential generating functions - GATE's combinatorics uses ordinary ones.
- Dividing by factorials of DISTINCT items too - only identical groups get divided.
- Missing the complement when 'at least' appears - direct counting of 'at least one' is the slow road.
- Skipping the small-case check - every formula in this chapter fails gracefully on a 3-letter case if misapplied.
- Answerering a chain's first step and forgetting the second (selection then arrangement) - reread the question for a second verb.
- Answering with the right formula and the wrong adjectives - the options are built from exactly those sibling formulas.

### GATE examination notes

- Combinatorics is the official topic counting; recurrence relations; generating functions - the three lessons 5.2, 5.3 and this one's families map one-to-one onto it.
- These same counts power the binomial distribution in Chapter 8 - learn C(n,k) once, use it in two subjects.
- All practice questions below are original GATE-style items; every numeric answer was verified by exact computation (recurrences by iteration, coefficients by polynomial expansion).

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) In how many ways can 2 students be chosen (unordered) from 5?

- (A) 10
- (B) 20
- (C) 25
- (D) 5

**Q2.** (E) In how many ordered ways can 2 of 5 books fill 2 shelf slots?

- (A) 10
- (B) 20
- (C) 25
- (D) 40

**Q3.** (M) What is the sum of all binomial coefficients in (1 + x)^6?

- (A) 32
- (B) 64
- (C) 120
- (D) 720

**Q4.** (M) In how many ways can 5 people sit around a round table (rotations identical)?

- (A) 120
- (B) 60
- (C) 24
- (D) 12

**Q5.** (M) The Tower of Hanoi recurrence h(n) = 2h(n-1) + 1 with h(1) = 1 gives h(5) =

- (A) 16
- (B) 31
- (C) 32
- (D) 33

**Q6.** (M) a(n) = 2a(n-1) with a(0) = 1. What is a(5)?

- (A) 16
- (B) 25
- (C) 32
- (D) 64

**Q7.** (H) How many distinct arrangements do the letters of MISSISSIPPI have?

- (A) 11!/4!
- (B) 34650
- (C) 11!/(4!4!)
- (D) 4989600

**Q8.** (H) a(n) = 5a(n-1) - 6a(n-2) with a(0) = 1, a(1) = 5. What is a(2)?

- (A) 19
- (B) 25
- (C) 13
- (D) 31

**Q9.** (H) What is the coefficient of x^2 in 1/(1-x)^3?

- (A) 3
- (B) 4
- (C) 6
- (D) 9

**Q10.** (H) With a(1) = 1, a(2) = 1 and a(n) = a(n-1) + a(n-2), what is a(10)?

- (A) 34
- (B) 55
- (C) 89
- (D) 144

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **A** | C(5,2) = 5!/(2!3!) = 10. |
| 2 | **B** | P(5,2) = 5 x 4 = 20. |
| 3 | **B** | Substitute x = 1: 2^6 = 64. |
| 4 | **C** | Circular: (n-1)! = 4! = 24. |
| 5 | **B** | h(n) = 2^n - 1: h(5) = 31 (1, 3, 7, 15, 31 by iteration). |
| 6 | **C** | a(n) = 2^n: a(5) = 32. |
| 7 | **B** | 11!/(1!4!4!2!) = 34650 - divide by the factorials of each identical group. |
| 8 | **A** | Iterate: 5 x 5 - 6 x 1 = 19 (the closed form 3^(n+1) - 2^(n+1) gives 27 - 8 = 19 too). |
| 9 | **C** | [x^n] 1/(1-x)^3 = C(n+2,2): C(4,2) = 6. |
| 10 | **B** | The Fibonacci iterates reach 55 at n = 10 (1, 1, 2, 3, 5, 8, 13, 21, 34, 55). |

</details>
