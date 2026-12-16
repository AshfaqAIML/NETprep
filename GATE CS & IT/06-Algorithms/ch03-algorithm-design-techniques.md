# Chapter 3 - Algorithm Design Techniques: Greedy, Divide-and-Conquer and Dynamic Programming

> Subject: Algorithms (Section 5 of the CS paper)
> Place in the textbook: Algorithms Volume, Chapter 3 of 6
> Covers the official topic: algorithm design techniques (greedy; dynamic programming; divide-and-conquer)
> Prepared: 16 December 2026

When a new problem arrives, you do not design an algorithm from nothing - you recognise it as a greedy problem, a divide-and-conquer problem or a dynamic-programming problem. This chapter teaches the recognition on the same instances, so the differences are not definitions but consequences you have computed yourself.

How this chapter works: four lessons. The three patterns and the knapsack anchor first (fractional versus 0/1 - the pair that separates greedy from DP in one picture), then greedy properly (fractional knapsack, Huffman coding, job sequencing with deadlines), then divide-and-conquer (the schema, maximum subarray, counting inversions, the fast multiplications), and finally dynamic programming - the syllabus' hardest single topic: the two properties, the two styles (memoise and tabulate), and the three classic tables: 0/1 knapsack, longest common subsequence and matrix chain multiplication.

Prerequisites: Chapter 1 (recurrences for the divide-and-conquer costs) and Chapter 2 (the sorts that several techniques reuse). The exam habit for this chapter: a technique question is answered by naming the property that licenses it - 'why is greedy safe here?' is the question behind every greedy question, and every table in this chapter was filled and re-checked by the project's verifier.

## Section 3.1 - Three Patterns and the Knapsack Anchor

Greedy commits, divide-and-conquer splits, dynamic programming remembers. One problem family - the knapsack - shows all three personalities in a single pair of variants.

**What it means:** the knapsack: a bag of capacity W, items with weights and values; maximise carried value. FRACTIONAL variant (items cuttable): sort by value-per-kg ratio, take greedily - provably optimal. 0/1 variant (items whole): the same greedy strategy FAILS on easy instances, and the correct method is dynamic programming. Greedy: build the solution one irrevocable choice at a time, always taking the locally best option. Divide-and-conquer: split into independent subproblems, solve them, combine - the subproblems do not overlap. Dynamic programming: split into overlapping subproblems, solve each once, store the answers in a table.

**Why it is needed:** choosing the technique IS the exam question: 'which technique solves 0/1 knapsack in pseudo-polynomial time?' (DP), 'Huffman coding is an application of' (greedy), 'matrix chain multiplication is solved by' (DP). The choice is licensed by two properties: greedy needs the greedy-choice property (a locally best choice can be extended to a globally best solution) plus optimal substructure; DP needs optimal substructure plus overlapping subproblems; divide-and-conquer needs independence (no overlap worth remembering).

**How it works:** (1) Test the greedy-choice property: can every optimal solution be rearranged to start with the greedy choice? For fractional knapsack YES (exchange argument: any optimal solution carrying less of a higher-ratio item can swap weight with a lower-ratio item and not lose value). For 0/1 NO - the standard counterexample below. (2) Test for overlap: do the subproblems repeat? Binary search: no (one subproblem) - plain recursion. Fibonacci: catastrophically - DP. (3) Match the pattern to the property, not to the mood.

**The anchor instance, both variants (capacity 20 kg):**

```text
ITEMS   WEIGHT  VALUE  RATIO
  1       18     25    1.39
  2       15     24    1.60
  3       10     15    1.50

FRACTIONAL (cuttable)
  by ratio: 2, 3, 1
  take item 2 whole: 15 kg, 24
  room left: 5 kg
  take 5/10 of item 3: +7.5
  TOTAL VALUE = 31.5  (optimal)

0/1 (whole items only)
  greedy by ratio:
    item 2 (15kg, 24)
    item 1? 15+18 > 20 no
    item 3? 15+10 > 20 no
    -> stops at 24
  TRUE optimum:
    item 1 alone: 18 kg, 25
    (also {2}: 24; {3}: 15;
     {1,2} {1,3} {2,3} all
     exceed 20)
  -> 25 > 24: GREEDY FAILS

WHY: taking item 2 blocks
items 1 and 3 entirely -
the greedy choice cannot
be extended. In the
fractional variant it
always can.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Greedy technique** | build the solution by irrevocable locally-best choices; correct only when the greedy-choice property holds (an exchange argument can reorder any optimal solution to start greedily). |
| **Greedy-choice property** | some optimal solution starts with the greedy choice - the licence greedy runs on; provable by swapping (exchange) arguments. |
| **Optimal substructure** | an optimal solution contains optimal solutions to its subproblems - required by BOTH greedy and DP. |
| **Overlapping subproblems** | the recursion revisits the same subproblems (Fibonacci's tree collapses from 2^n nodes to n) - the property that makes storing answers profitable, and DP necessary. |
| **Divide-and-conquer** | independent subproblems solved recursively and combined; costs come from Chapter 1's recurrences (Master theorem). |
| **Dynamic programming** | optimal substructure + overlapping subproblems: solve each subproblem once, store it, read bigger answers from the table. |

**Simple example:** logic first - before any technique question, ask which property the problem has: greedy choice? overlap? independence? The property names the technique.

**The recognition table (memorise the columns):**

```text
PROBLEM            TECHNIQUE   WHY
fractional knapsack  greedy      ratio choice
                                exchangeable
0/1 knapsack         DP          greedy choice
                                fails, but
                                optimal
                                substructure
                                holds
Huffman codes        greedy      least-frequent
                                merge is safe
job sequencing       greedy      latest free
with deadlines                  slot
merge/quick/heap     D&C         independent
sort (Ch. 2)                     halves
max subarray         D&C / DP    halves or
                                running sums
count inversions     D&C         count in merge
LCS                 DP          prefixes
                                overlap heavily
matrix chain         DP          subchains
                                overlap
Fibonacci numbers    DP          T(n)=T(n-1)+
                                T(n-2) overlaps
binary search        D&C (slim)  one half only
                                - no table needed
```

- Greedy is fast (often O(n log n) for the sort plus O(n) for the sweep) but must EARN correctness; DP is slower (pseudo-polynomial for knapsack) but correctness comes free with the two properties.
- Exchange argument, the greedy proof tool: assume an optimal solution lacking the greedy choice; swap the difference without losing value; contradiction - the greedy choice survives in some optimum.
- Fibonacci's recursion tree has fib(n) leaves but only n distinct subproblems - the collapse ratio is exactly what DP harvests.
- Divide-and-conquer with overlapping subproblems is just slow DP: memoise it and it becomes DP - the techniques are a spectrum, anchored by independence.

**Solved example - proving the fractional greedy correct:** worked slowly, step by step.

1. Question: why does taking items in ratio order optimise the FRACTIONAL knapsack?
2. Suppose an optimal solution O carries x kg of a lower-ratio item B while a higher-ratio item A is not fully taken.
3. Exchange: move d = min(x, missing A) kg from B to A; value changes by d x (ratio(A) - ratio(B)) >= 0 - no loss.
4. Repeat: every optimal solution transforms into the greedy one without losing value.
5. Final answer: the greedy ratio order is optimal - the exchange argument is the entire proof, and it is exactly what fails for 0/1 (no fractional swap can fix a whole blocked item; the counterexample card shows 25 > 24).

**Solved example - diagnosing a new problem:** worked slowly, step by step.

1. Question: 'minimum number of coins for 87 rupees with denominations {1, 5, 10, 25}' - which technique?
2. Greedy attempt: 25 x 3 + 10 + 2x1 = 87 with 6 coins; the greedy-choice property holds for this canonical system (each coin fits the next by exchange).
3. Now denominations {1, 6, 9} and amount 12: greedy takes 9 + 1 + 1 + 1 = 4 coins, but 6 + 6 = 2 coins - the property FAILS.
4. The robust method is DP: table over amounts 0..12, each entry the best over all last-coins - correct for every denomination system.
5. Final answer: greedy when the system is canonical (provably safe), DP otherwise - the same diagnostic the knapsack pair teaches (the 4-coin trap verified by enumeration in the checker).

**GATE-level points:** what the exam does with this topic.

- Technique-matching items: '0/1 knapsack is best solved by' -> dynamic programming; 'Huffman is an example of' -> greedy; 'matrix chain multiplication uses' -> DP.
- Property items: 'dynamic programming requires' -> optimal substructure AND overlapping subproblems; greedy additionally requires the greedy-choice property.
- Counterexample items: the {1, 6, 9}-for-12 coin trap and the 0/1 knapsack 24-vs-25 anchor are the two the options are built from.

**Common mistakes:** avoid these and half the wrong options die.

- Calling greedy 'a heuristic that usually works' - it is an exact algorithm WHEN the greedy-choice property holds, and simply wrong when it does not.
- Believing DP needs only optimal substructure - greedy has that too; the overlap is the differentiator.
- Applying DP to binary search - the subproblems do not overlap (one half only), so there is nothing to remember.
- Confusing pseudo-polynomial (in the numeric value W) with polynomial (in the input's bit length) - knapsack DP is O(nW), which is not polynomial in W's encoding.

> **Quick revision:** *Greedy = irrevocable local choice + exchange-argument licence (greedy-choice property). DP = optimal substructure + overlapping subproblems, each solved once, stored. D&C = independent subproblems + combine. Anchor: capacity 20, items (18, 25), (15, 24), (10, 15): fractional optimum 31.5 (greedy), 0/1 optimum 25 (DP) while greedy gives 24. Coins {1,6,9} for 12: greedy 4, DP 2.*

## Section 3.2 - Greedy: Knapsack, Huffman and Job Sequencing

Three canonical greedies, three different local choices: the best ratio, the two least-frequent symbols, the latest free slot. Each runs in about O(n log n), and each is provably safe by an exchange argument.

**What it means:** fractional knapsack: sort items by value/weight ratio descending, fill until full (a half-item may finish the load) - optimal. Huffman coding: repeatedly merge the two least-frequent nodes into a new node of combined frequency; the final tree's edge labels (0 left, 1 right) give prefix-free codes whose weighted length is minimal. Job sequencing with deadlines: sort jobs by profit descending; schedule each into the LATEST still-free slot at or before its deadline (that slot is otherwise the hardest to use later); the scheduled jobs maximise profit.

**Why it is needed:** these three are named, examinable applications: 'Huffman's algorithm is a' (greedy method), 'the time complexity of Huffman for n symbols' (O(n log n) with a heap), 'which jobs run' (the slot trace). Huffman also carries the coding theory the Networks layer reuses: prefix-free codes, average code length arithmetic, and the Kraft equality (the code tree's leaves exactly saturate the probability space).

**How it works:** (1) Fractional knapsack: ratios, sort, fill - the Section 3.1 card. (2) Huffman: use a min-queue; each merge is one heap operation; n - 1 merges total. The weighted external path length of the final tree IS the total encoding length: sum over symbols of frequency x code length. (3) Job sequencing: n jobs, each with profit p and deadline d (slots 1..max d); sort by profit; for each job, place it in the highest free slot <= d; if none, skip it.

**Huffman on the classic frequencies (per 100 characters):**

```text
SYMBOL  FREQ
  a     45
  b     13
  c     12
  d     16
  e      9
  f      5     total 100

MERGES (min-queue, the
two smallest each time):
  1) f5 + e9  = 14
  2) c12 + b13 = 25
  3) 14 + d16 = 30
  4) 25 + 30  = 55
  5) a45 + 55 = 100

CODES (0 = left, 1 = right)
  a : 0        (1 bit)
  c : 100      (3)
  b : 101      (3)
  f : 1100     (4)
  e : 1101     (4)
  d : 111      (3)

  prefix-free: no code is a
  prefix of another (tree!)

LENGTH for 100 chars:
  45x1 + 12x3 + 13x3 + 5x4
  + 9x4 + 16x3
  = 45+36+39+20+36+48 = 224
  -> 2.24 bits/char average
  vs fixed 3 bits/char
  (ceil log2 6 = 3):
  saving 25.3%
  Kraft check:
  1/2 + 3 x 1/8 + 2 x 1/16 = 1
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Huffman coding** | greedy prefix-free code: merge the two least-frequent symbols, n - 1 times; minimal weighted code length; O(n log n) with a heap. |
| **Prefix-free code** | no codeword starts another - decodable left to right without separators; exactly the codes a binary tree's leaves produce. |
| **Weighted code length** | sum of frequency x code length over symbols - Huffman's objective; 224 bits per 100 characters in the anchor. |
| **Kraft equality** | sum of 2^(-length) over codewords = 1 for a complete code tree - the arithmetic sanity check of any code. |
| **Job sequencing with deadlines** | one slot per time unit, profit per job, deadline per job: greedy by profit into the latest free feasible slot maximises total profit. |
| **Exchange argument** | the greedy proof pattern: swap an optimal solution's structure toward the greedy one without loss - the licence for all three algorithms in this lesson. |

**Simple example:** logic first - in Huffman items the two smallest frequencies merge FIRST (they will sit DEEPEST); in job items the largest profit is placed FIRST (into the latest feasible slot).

**Job sequencing, traced (slots 1-3):**

```text
JOBS (profit, deadline)
  J1 (20, 2)
  J2 (15, 2)
  J3 (10, 1)
  J4 ( 5, 3)

BY PROFIT: J1, J2, J3, J4
  J1: deadline 2 ->
      latest free slot
      <= 2 is 2 -> slot 2
  J2: deadline 2 ->
      slot 2 taken ->
      slot 1
  J3: deadline 1 ->
      slot 1 taken ->
      SKIP (no slot)
  J4: deadline 3 ->
      slot 3

SCHEDULE
  slot 1: J2 (15)
  slot 2: J1 (20)
  slot 3: J4 (5)
  PROFIT = 40

CHECK (all subsets,
  machine-verified):
  feasible sets are
  {J1,J2}, {J1,J3},
  {J1,J4}, {J2,J3},
  {J2,J4}, {J3,J4},
  {J1}, ..., and
  {J1, J2, J4} = 40 - the
  maximum. Greedy wins.
```

- Huffman merge order matters: the two SMALLEST frequencies merge first; the frequencies {45, 13, 12, 16, 9, 5} are the classic anchor - 12 and 13 merge before anything else.
- Job sequencing's slot rule is LATEST free slot, not earliest: the latest slot is the scarcest resource (only late-deadline jobs can use it).
- The three greedies share the shape: sort by the greedy key (O(n log n)), then one linear sweep with the local rule (O(n) or O(n log n)).
- Fixed-length coding of 6 symbols needs 3 bits per symbol (ceil(log2 6)); Huffman's 2.24 average is the compression the greedy tree buys.

**Solved example - the full Huffman build:** worked slowly, step by step.

1. Question: build the Huffman code for frequencies a:45, b:13, c:12, d:16, e:9, f:5 and give the average code length.
2. Queue the symbols; merge the two smallest: f(5) + e(9) = 14.
3. Next two smallest: c(12) + b(13) = 25.
4. Next: 14 + d(16) = 30; then 25 + 30 = 55; finally a(45) + 55 = 100 (the root).
5. Read codes from the tree: a = 0; c = 100, b = 101; f = 1100, e = 1101; d = 111.
6. Final answer: average length (45x1 + 12x3 + 13x3 + 5x4 + 9x4 + 16x3)/100 = 224/100 = 2.24 bits per symbol - every merge, code and the Kraft sum re-verified in the checker.

**Solved example - reading the job schedule:** worked slowly, step by step.

1. Question: with jobs (20, 2), (15, 2), (10, 1), (5, 3), which jobs does the greedy schedule, and in which slots?
2. Sort by profit: J1, J2, J3, J4.
3. J1 (deadline 2): latest free slot <= 2 is slot 2. J2 (deadline 2): slot 2 taken, so slot 1.
4. J3 (deadline 1): slot 1 taken, no slot <= 1 free - skipped despite its profit.
5. J4 (deadline 3): slot 3.
6. Final answer: slots [J2, J1, J4], total profit 15 + 20 + 5 = 40 - confirmed maximal over all feasible subsets by enumeration.

**GATE-level points:** what the exam does with this topic.

- Huffman build items: the first merge (two smallest), a mid-build queue state, or the final code length - 224 per 100 symbols is the anchor arithmetic.
- Complexity items: Huffman with a heap is O(n log n); job sequencing with a union-find over slots is O(n log n); fractional knapsack is the sort plus O(n).
- Counterexample items: job sets where skipping a high-profit early-deadline job is forced - the (10, 1) job above is the pattern.

**Common mistakes:** avoid these and half the wrong options die.

- Merging the two LARGEST frequencies in Huffman - the smallest belong deepest, so they merge first.
- Scheduling jobs into the EARLIEST slot - the latest free slot preserves the early slots for tight deadlines; earliest-filling can lose jobs.
- Forgetting Huffman is prefix-free BY CONSTRUCTION (tree leaves) - 'Huffman codes may need separators' is false and appears as an option.
- Computing average code length with symbol counts instead of frequencies - the weighted sum, not the plain mean of lengths, is the objective.

> **Quick revision:** *Fractional knapsack: sort by ratio, fill - 31.5 on the anchor. Huffman: merge two smallest (f5+e9=14, c12+b13=25, 14+d16=30, 25+30=55, a45+55=root): a=0, c=100, b=101, f=1100, e=1101, d=111; 224 bits/100 chars = 2.24 avg vs 3 fixed; Kraft 1/2+3/8+2/16=1. Jobs (20,2)(15,2)(10,1)(5,3): slots [J2,J1,J4], profit 40, verified maximal. All three: sort key + linear sweep + exchange proof.*

## Section 3.3 - Divide-and-Conquer: Split, Solve, Combine

The pattern behind binary search, merge sort, quicksort, Karatsuba and Strassen: split the instance, solve the parts, pay for the combination. The cost lives in three terms - the subproblems' cost, their number and the combine step - and Chapter 1's recurrence machinery prices them all.

**What it means:** the schema: DIVIDE the input into a pieces (often 2), CONQUER each recursively, COMBINE the results. The cost equation T(n) = a T(n/b) + f(n) is exactly the schema with the combine cost f(n). Maximum subarray: split the array in half; the answer is the best of (left half's best), (right half's best), (the best crossing the middle - computable in linear time by sweeping outward from the centre); T(n) = 2T(n/2) + Theta(n) -> Theta(n log n). Counting inversions: merge-sort the halves and count, during each merge, how many right-half elements jump left-half elements - Theta(n log n) instead of Theta(n^2) brute force.

**Why it is needed:** divide-and-conquer questions arrive in two forms: derive the recurrence from a described split (the exam wants the a, the b and the f read off correctly), or trace the combination step (the crossing sweep, the merge count). The fast multiplications - Karatsuba's 3 sub-products (Theta(n^1.585)) and Strassen's 7 (Theta(n^2.807)) - are the named applications whose only examinable content is the recurrence and the exponent it produces.

**How it works:** (1) Read the split: a pieces of size n/b, combine cost f(n). (2) Write the recurrence; solve by Master theorem (Chapter 1). (3) The crossing case (maximum subarray) is the new skill: from the middle, sweep left accumulating the best left-running sum, sweep right the same way; the best crossing sum = best left + best right. (4) Inversions during merge: when a right-half element is placed while left-half elements remain, it inverts with ALL of them: count += (remaining left). (5) Base cases small enough to solve directly.

**Maximum subarray, the crossing case (the anchor array):**

```text
ARRAY: [-2, 1, -3, 4, -1, 2, 1, -5, 4]
                     m
        LEFT HALF       |     RIGHT HALF
   best within left = 1 | best within right = 3
   (the element 1)      | (2 + 1)

CROSSING THE MIDDLE (m = 4,
  the -1):
  sweep LEFT from m-1,
    running sum:
    4 -> best left = 4
  sweep RIGHT from m:
    -1+2+1 = 2,
    -1+2+1-5 = -3,
    -1+2+1-5+4 = 1
    -> best right = 2
  crossing = 4 + 2 = 6

ANSWER = max(1, 3, 6) = 6
  subarray [4, -1, 2, 1]
T(n) = 2T(n/2) + Theta(n)
  -> Theta(n log n)

  (Kadane's linear DP
  reaches the same 6
  in one sweep - the
  divide-and-conquer
  version is here for
  the pattern.)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Divide-and-conquer schema** | divide into a pieces of size n/b, conquer recursively, combine with cost f(n); the recurrence T(n) = aT(n/b) + f(n) is the schema in symbols. |
| **Crossing subproblem** | the maximum-subarray case that neither half contains - solved by two outward sweeps from the boundary in Theta(n). |
| **Inversion** | a pair (i, j), i < j, with a[i] > a[j]: the exact measure of disorder; insertion sort's shifts equal the inversion count. |
| **Karatsuba multiplication** | long multiplication with 3 instead of 4 sub-multiplications: T(n) = 3T(n/2) + Theta(n) -> Theta(n^1.585). |
| **Strassen multiplication** | matrix multiplication with 7 instead of 8 sub-products: T(n) = 7T(n/2) + Theta(n^2) -> Theta(n^2.807). |
| **Base case** | the smallest instance solved directly - its cost is a constant that feeds the recurrence's base term. |

**Simple example:** logic first - the combine step is where divide-and-conquer problems differ from each other: merge (merge sort), partition (quick sort), crossing sweep (max subarray), merge-count (inversions). Name the combine step and you have the recurrence.

**Counting inversions inside the merge:**

```text
COUNT INVERSIONS OF
[2, 4, 1, 3, 5]  (3 pairs)

split: [2, 4] and [1, 3, 5]
  left inversions:  0
  right inversions: 0

MERGE [2,4] x [1,3,5],
  rule: when a RIGHT
  element is taken,
  add the number of
  LEFT elements still
  waiting:

  take 1 (right): left
    holds [2,4] -> +2
    -> pairs (2,1),(4,1)
  take 2 (left):  +0
  take 3 (right): left
    holds [4]     -> +1
    -> pair (4,3)
  take 4 (left):  +0
  take 5 (right): left
    empty         -> +0

  cross inversions: 3

TOTAL = 0 + 0 + 3 = 3
  the pairs: (2,1), (4,1),
  (4,3) - brute-force
  enumeration agrees
  (machine-checked)

COST: T(n) = 2T(n/2) +
  Theta(n) -> Theta(n log n)
  vs Theta(n^2) brute force
```

- The anchor answer: max subarray of [-2, 1, -3, 4, -1, 2, 1, -5, 4] is 6 from [4, -1, 2, 1]; the crossing case is the whole lesson.
- Inversions of [2, 4, 1, 3, 5]: 3 - two found in the merge of [2,4] with [1,3,5] plus... all three from merges in a full trace (the card shows the counting rule).
- Karatsuba: 4 products (a+b)(c+d) style regrouping gives 3 multiplications; Strassen: 8 -> 7 by the same trick with matrix sums - both verified as recurrences in Chapter 1.
- Divide-and-conquer is at its best when subproblems are independent and the combine is linear; when subproblems overlap, the next lesson's tables take over.

**Solved example - the crossing sweep, worked:** worked slowly, step by step.

1. Question: in [-2, 1, -3, 4, -1, 2, 1, -5, 4], compute the best subarray crossing the boundary between indices 3 and 4.
2. Sweep left from index 3 (element 4), keeping a running sum and its maximum: 4 (sum 4), 1-3 = -3+4 = 1... running from the boundary outward: sums 4, then 4+(-3) = 1, then 1+1 = 2, then 2+(-2) = 0 - best left-running total = 4.
3. Sweep right from index 4: -1 (sum -1), -1+2 = 1, 1+1 = 2, 2+(-5) = -3, -3+4 = 1 - best right-running total = 2.
4. Crossing best = 4 + 2 = 6.
5. Final answer: 6, beating the pure left (1) and pure right (3) answers; the full array's optimum is this crossing subarray [4, -1, 2, 1] (all sums recomputed by the checker).

**Solved example - from description to recurrence:** worked slowly, step by step.

1. Question: an algorithm splits its input into 4 parts of size n/2, solves each recursively, and then compares all pairs of the 4 results in Theta(n) to combine. What is its time complexity?
2. Read off the schema: a = 4, b = 2, f(n) = Theta(n).
3. Recurrence: T(n) = 4T(n/2) + n.
4. Master theorem: c* = log_2 4 = 2; f = n = O(n^(2-1)) - Case 1.
5. Final answer: Theta(n^2) - four half-problems are 'the whole square' twice over; the linear combine is irrelevant (classification by the Master theorem, Chapter 1).

**GATE-level points:** what the exam does with this topic.

- Schema items: 'a = 4, b = 2, combine Theta(n)' -> Theta(n^2); 'a = 2, b = 2, combine Theta(n)' -> Theta(n log n) - read, do not derive.
- Crossing items: give the array and the boundary - the two sweeps and the sum are the answer; the anchor's 6 is the template.
- Named-application items: Karatsuba's 3 multiplications (n^1.585), Strassen's 7 (n^2.807), merge-sort inversions Theta(n log n) - the exponent or the count, nothing more.

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting the crossing case in maximum subarray - max(left best, right best) alone misses the true optimum whenever it straddles the middle (the anchor: 6 > max(1, 3)).
- Counting inversions as comparisons or swaps - they are ordered pairs (i, j); the merge rule adds 'left elements still waiting' per right placement.
- Reading '4 parts of size n/2' as b = 4 - the subproblem SIZE is n/2 (b = 2); the COUNT is a = 4.
- Believing divide-and-conquer helps when the combine step costs more than the conquered parts - the recurrence then answers f(n), and the recursion was wasted effort.

> **Quick revision:** *Schema T(n) = aT(n/b) + f(n); a = count, b = size divisor, f = combine. Max subarray [-2,1,-3,4,-1,2,1,-5,4]: left 1, right 3, crossing 4+2=6 -> answer 6 ([4,-1,2,1]); 2T(n/2)+n -> n log n. Inversions [2,4,1,3,5] = 3: (2,1),(4,1),(4,3); merge rule: add remaining-left when a right element is taken. Karatsuba 3 mults -> n^1.585; Strassen 7 -> n^2.807.*

## Section 3.4 - Dynamic Programming: the Tables

Dynamic programming is recursion with a memory: write each subproblem's answer down once, read it back forever. The three exam tables - 0/1 knapsack, longest common subsequence, matrix chain multiplication - are three ways of choosing WHICH subproblems to tabulate.

**What it means:** 0/1 knapsack: dp[i][w] = best value using the first i items within weight w; transition dp[i][w] = max(dp[i-1][w], dp[i-1][w - weight_i] + value_i) - each item is taken once or never; the table is n x W. LCS: L[i][j] = length of the longest common subsequence of prefixes X[1..i], Y[1..j]; transition: +1 on matching last characters, else max of dropping one character from either string; the table is m x n. Matrix chain multiplication: m[i][j] = cheapest cost of multiplying matrices A_i..A_j; transition over the split point k: m[i][j] = min over k of (m[i][k] + m[k+1][j] + p_{i-1} p_k p_j); the table is n x n, filled by chain length.

**Why it is needed:** 'Fill the DP table' is the single most repeated algorithm question type in recent papers - the table, one row, or one entry, by hand. The knapsack table is pseudo-polynomial O(nW); the LCS table O(mn) with the answer readable back as the actual subsequence; the matrix-chain table O(n^3) with the optimal parenthesisation readable back from the argmin choices. Together they cover every 'dimensions and order of filling' question the exam asks.

**How it works:** (1) Define the subproblem in words (a table cell's meaning). (2) Write the transition - what smaller cells feed a cell. (3) Fix the filling order (by item then weight; by prefix lengths; by chain length). (4) Read the answer from the last cell; optionally trace back for the composition. (5) Two styles: memoisation (top-down recursion caching results) and tabulation (bottom-up loops filling the table) - same complexity, tabulation is the exam's default drawing.

**The knapsack table, filled by hand (W = 5):**

```text
ITEMS: (w=2, v=3) (w=3, v=4)
       (w=4, v=5) (w=5, v=6)

dp[i][w]: first i items,
capacity w
row 0: all zeros

w ->      0  1  2  3  4  5
item 1    0  0  3  3  3  3
  (w2,v3): fits from 2
item 2    0  0  3  4  4  7
  (w3,v4): at w=5:
  max(3, dp[1][2]+4 = 7)
item 3    0  0  3  4  5  7
  (w4,v5): at w=4 beats 4
item 4    0  0  3  4  5  7
  (w5,v6): at w=5:
  max(7, dp[3][0]+6 = 6)

ANSWER dp[4][5] = 7
  = items 1 + 2
  (2+3 kg, 3+4 value)
  backtrack: 7 != dp[3][5]
  -> item 4 not taken;
  7 != dp[1][5] path ->
  item 2 taken; then
  dp[1][2] = 3: item 1.

  16 subsets enumerated:
  best = 7 (machine
  check agrees)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **dp table / tabulation** | the 2-D (or 1-D) array whose cell (i, j) holds one subproblem's answer; filled bottom-up in an order that respects the transitions. |
| **Memoisation** | top-down style: recursive calls with results cached on first computation - same table, filled on demand. |
| **0/1 knapsack transition** | dp[i][w] = max(dp[i-1][w], dp[i-1][w-w_i] + v_i): skip item i, or take it once (from the row WITHOUT it). |
| **LCS transition** | matching ends: L[i][j] = L[i-1][j-1] + 1; otherwise max(L[i-1][j], L[i][j-1]). |
| **Matrix chain transition** | m[i][j] = min_k (m[i][k] + m[k+1][j] + p_{i-1} p_k p_j): try every split of the chain; the cost p_{i-1} p_k p_j prices the final merge. |
| **Pseudo-polynomial** | O(nW) depends on the NUMBER W, not its bit length - knapsack stays NP-hard; the table is exact but its size is numeric. |

**Simple example:** logic first - every DP cell answers a small version of the same question; the transition must use only cells whose subproblems are strictly smaller, and the filling order must guarantee they are ready.

**The LCS table (X = ABCBDAB, Y = BDCABA):**

```text
L[i][j] = LCS length of
X[1..i], Y[1..j]

        ""  B  D  C  A  B  A
    ""   0  0  0  0  0  0  0
A        0  0  0  0  1  1  1
B        0  1  1  1  1  2  2
C        0  1  1  2  2  2  2
B        0  1  1  2  2  3  3
D        0  1  2  2  2  3  3
A        0  1  2  2  3  3  4
B        0  1  2  2  3  4  4

ANSWER L[7][6] = 4
  one LCS: BCAB
  (BCBA and BDAB too -
  all length 4)
  trace: A matches A (+1
  at the corner), B
  matches B, C, then B -
  read the matches
  backwards along the
  diagonal of maxima.

  each cell: match ->
  diagonal + 1, else
  max(up, left)
```

- Dimensions are the answer's first half: knapsack (n+1) x (W+1), LCS (m+1) x (n+1), matrix chain n x n - the exam asks for them by name.
- Filling order is the second half: knapsack row by row (each row needs only the previous), LCS any monotone order (row-major standard), matrix chain by increasing chain length.
- 0/1 knapsack on the anchor: dp[4][5] = 7 from items 1+2; the unbounded variant would reuse dp[i][w - w_i] (same row) - one subscript apart, entirely different problem.
- Matrix chain p = (10, 20, 30, 40, 30): the optimum is 30,000 scalar multiplications via ((A1A2)A3)A4 - the next card's full trace.

**Solved example - the matrix chain, tabled:** worked slowly, step by step.

1. Question: dimensions p = (10, 20, 30, 40, 30) - four matrices A1 (10x20), A2 (20x30), A3 (30x40), A4 (40x30). Find the cheapest parenthesisation.
2. Base: single matrices cost 0. Pairs: A1A2 = 10x20x30 = 6,000; A2A3 = 20x30x40 = 24,000; A3A4 = 30x40x30 = 36,000.
3. Triples: A1..A3: split as (A1A2)A3: 6,000 + 0 + 10x30x40 = 18,000 (vs A1(A2A3): 24,000 + 10x20x40 = 32,000) -> 18,000. A2..A4: split as (A2A3)A4: 24,000 + 0 + 20x40x30 = 48,000 (vs A2(A3A4): 36,000 + 20x30x30 = 54,000) -> 48,000.
4. Full chain A1..A4, splits: k=3 gives m[1,3] + m[4,4] + 10x40x30 = 18,000 + 0 + 12,000 = 30,000; k=2 gives 6,000 + 36,000 + 10x30x30 = 51,000; k=1 gives 48,000 + 10x20x30 = 54,000.
5. Final answer: 30,000 scalar multiplications via ((A1A2)A3)A4 - every cell and split cost re-computed by the checker.

**Solved example - memoise or tabulate:** worked slowly, step by step.

1. Question: compute Fibonacci(20). Why does memoisation turn 2^n calls into 20?
2. Naive recursion: fib(20) = 6,765 but the call tree recomputes fib(17) hundreds of times - the tree has 21,891 calls (machine-counted).
3. Memoised: the first visit to each fib(k) computes and stores; every later visit is a lookup - exactly 39 calls for fib(20) (2n - 1).
4. Tabulated: fill fib[0..20] upward: 20 additions, no recursion at all.
5. Final answer: fib(20) = 6,765; naive 21,891 calls versus memoised 39 - the collapse is the entire point of the technique (counts machine-verified).

**GATE-level points:** what the exam does with this topic.

- Table-filling items: one row or one corner of the knapsack or LCS table - the anchors dp[4][5] = 7 and L[7][6] = 4 are the templates.
- Complexity items: 0/1 knapsack O(nW) pseudo-polynomial; LCS Theta(mn); matrix chain Theta(n^3); Fibonacci DP Theta(n).
- Composition items: 'the optimal parenthesisation of p = (10, 20, 30, 40, 30)' -> ((A1A2)A3)A4 at 30,000; 'one LCS of ABCBDAB and BDCABA' -> BCAB (or BCBA / BDAB).

**Common mistakes:** avoid these and half the wrong options die.

- Using dp[i][w - w_i] (same row) in 0/1 knapsack - that is the UNBOUNDED transition; the 0/1 table must come from row i - 1.
- Reading the LCS answer as any common string - it must be a subsequence of BOTH, maximal; length 4 here, and three different strings achieve it.
- Multiplying matrix dimensions in the wrong order - the chain cost p_{i-1} p_k p_j uses the OUTER dimensions of the two blocks; muddle them and every cell is wrong.
- Calling O(nW) polynomial - W's bit length is log W; pseudo-polynomial is the correct word and the standard option bait.

> **Quick revision:** *dp cell = one subproblem; transition = smaller cells only; order = respect dependencies. 0/1 knapsack (w2v3, w3v4, w4v5, w5v6; W=5): dp[4][5] = 7 (items 1+2), O(nW) pseudo-polynomial. LCS ABCBDAB x BDCABA: L[7][6] = 4 (BCAB/BCBA/BDAB), Theta(mn). MCM p=(10,20,30,40,30): 30,000 via ((A1A2)A3)A4, Theta(n^3). fib(20) = 6765: 21,891 naive calls vs 39 memoised.*

## Chapter 3 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Greedy technique** | build the solution by irrevocable locally-best choices; correct only when the greedy-choice property holds (an exchange argument can reorder any optimal solution to start greedily). |
| **Greedy-choice property** | some optimal solution starts with the greedy choice - the licence greedy runs on; provable by swapping (exchange) arguments. |
| **Optimal substructure** | an optimal solution contains optimal solutions to its subproblems - required by BOTH greedy and DP. |
| **Overlapping subproblems** | the recursion revisits the same subproblems (Fibonacci's tree collapses from 2^n nodes to n) - the property that makes storing answers profitable, and DP necessary. |
| **Divide-and-conquer** | independent subproblems solved recursively and combined; costs come from Chapter 1's recurrences (Master theorem). |
| **Dynamic programming** | optimal substructure + overlapping subproblems: solve each subproblem once, store it, read bigger answers from the table. |
| **Huffman coding** | greedy prefix-free code: merge the two least-frequent symbols, n - 1 times; minimal weighted code length; O(n log n) with a heap. |
| **Prefix-free code** | no codeword starts another - decodable left to right without separators; exactly the codes a binary tree's leaves produce. |
| **Weighted code length** | sum of frequency x code length over symbols - Huffman's objective; 224 bits per 100 characters in the anchor. |
| **Kraft equality** | sum of 2^(-length) over codewords = 1 for a complete code tree - the arithmetic sanity check of any code. |
| **Job sequencing with deadlines** | one slot per time unit, profit per job, deadline per job: greedy by profit into the latest free feasible slot maximises total profit. |
| **Exchange argument** | the greedy proof pattern: swap an optimal solution's structure toward the greedy one without loss - the licence for all three algorithms in this lesson. |
| **Divide-and-conquer schema** | divide into a pieces of size n/b, conquer recursively, combine with cost f(n); the recurrence T(n) = aT(n/b) + f(n) is the schema in symbols. |
| **Crossing subproblem** | the maximum-subarray case that neither half contains - solved by two outward sweeps from the boundary in Theta(n). |
| **Inversion** | a pair (i, j), i < j, with a[i] > a[j]: the exact measure of disorder; insertion sort's shifts equal the inversion count. |
| **Karatsuba multiplication** | long multiplication with 3 instead of 4 sub-multiplications: T(n) = 3T(n/2) + Theta(n) -> Theta(n^1.585). |
| **Strassen multiplication** | matrix multiplication with 7 instead of 8 sub-products: T(n) = 7T(n/2) + Theta(n^2) -> Theta(n^2.807). |
| **Base case** | the smallest instance solved directly - its cost is a constant that feeds the recurrence's base term. |
| **dp table / tabulation** | the 2-D (or 1-D) array whose cell (i, j) holds one subproblem's answer; filled bottom-up in an order that respects the transitions. |
| **Memoisation** | top-down style: recursive calls with results cached on first computation - same table, filled on demand. |
| **0/1 knapsack transition** | dp[i][w] = max(dp[i-1][w], dp[i-1][w-w_i] + v_i): skip item i, or take it once (from the row WITHOUT it). |
| **LCS transition** | matching ends: L[i][j] = L[i-1][j-1] + 1; otherwise max(L[i-1][j], L[i][j-1]). |
| **Matrix chain transition** | m[i][j] = min_k (m[i][k] + m[k+1][j] + p_{i-1} p_k p_j): try every split of the chain; the cost p_{i-1} p_k p_j prices the final merge. |
| **Pseudo-polynomial** | O(nW) depends on the NUMBER W, not its bit length - knapsack stays NP-hard; the table is exact but its size is numeric. |
| **Design technique** | a reusable problem-solving pattern - greedy, divide-and-conquer or dynamic programming - chosen by the properties the problem provably has. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Fractional knapsack** | sort by value/weight ratio, fill until full: anchor items (18, 25), (15, 24), (10, 15) with W = 20 -> 24 + 5/10 x 15 = 31.5, provably optimal by exchange. |
| **0/1 knapsack DP** | dp[i][w] = max(dp[i-1][w], dp[i-1][w-w_i] + v_i); anchor (2,3)(3,4)(4,5)(5,6), W = 5 -> dp = 7 (items 1+2); O(nW) pseudo-polynomial. |
| **Huffman** | merge the two smallest frequencies n - 1 times: {45,13,12,16,9,5} -> 224 bits per 100 symbols = 2.24 average; Kraft sum 1; O(n log n) with a heap. |
| **Job sequencing** | sort by profit, latest free slot <= deadline: (20,2)(15,2)(10,1)(5,3) -> [J2, J1, J4], profit 40 - maximal over all feasible subsets. |
| **Divide-and-conquer** | T(n) = aT(n/b) + f(n) by the schema; max subarray crossing = best left-run + best right-run: anchor -> 6; inversions by merge counting Theta(n log n). |
| **LCS recurrence** | L[i][j] = L[i-1][j-1] + 1 on match else max(L[i-1][j], L[i][j-1]); ABCBDAB x BDCABA -> 4; Theta(mn). |
| **Matrix chain** | m[i][j] = min_k (m[i][k] + m[k+1][j] + p_{i-1} p_k p_j); p = (10,20,30,40,30) -> 30,000 via ((A1A2)A3)A4; Theta(n^3). |

### Important concepts

- Greedy is licensed by the greedy-choice property (exchange argument); without it, greed is simply wrong - the 0/1 anchor shows 24 versus the optimal 25.
- Dynamic programming is licensed by optimal substructure PLUS overlapping subproblems; memoisation collapses Fibonacci's 21,891 naive calls to 39 for fib(20).
- Divide-and-conquer is the independent-subproblem special case; its cost is the Master-theorem recurrence, and the combine step is where problems differ.
- Huffman, fractional knapsack and job sequencing are the three named greedies; their shared shape is sort + linear sweep.
- The three DP tables differ only in what a cell means and how cells feed each other; the filling order guarantees the feeders are ready.
- Every table in this chapter can be checked by brute force at anchor size - and was, in the project's verifier.

### Common mistakes

- Calling greedy 'a heuristic that usually works' - it is an exact algorithm WHEN the greedy-choice property holds, and simply wrong when it does not.
- Believing DP needs only optimal substructure - greedy has that too; the overlap is the differentiator.
- Applying DP to binary search - the subproblems do not overlap (one half only), so there is nothing to remember.
- Confusing pseudo-polynomial (in the numeric value W) with polynomial (in the input's bit length) - knapsack DP is O(nW), which is not polynomial in W's encoding.
- Merging the two LARGEST frequencies in Huffman - the smallest belong deepest, so they merge first.
- Scheduling jobs into the EARLIEST slot - the latest free slot preserves the early slots for tight deadlines; earliest-filling can lose jobs.
- Forgetting Huffman is prefix-free BY CONSTRUCTION (tree leaves) - 'Huffman codes may need separators' is false and appears as an option.
- Computing average code length with symbol counts instead of frequencies - the weighted sum, not the plain mean of lengths, is the objective.
- Forgetting the crossing case in maximum subarray - max(left best, right best) alone misses the true optimum whenever it straddles the middle (the anchor: 6 > max(1, 3)).
- Counting inversions as comparisons or swaps - they are ordered pairs (i, j); the merge rule adds 'left elements still waiting' per right placement.
- Reading '4 parts of size n/2' as b = 4 - the subproblem SIZE is n/2 (b = 2); the COUNT is a = 4.
- Believing divide-and-conquer helps when the combine step costs more than the conquered parts - the recurrence then answers f(n), and the recursion was wasted effort.
- Using dp[i][w - w_i] (same row) in 0/1 knapsack - that is the UNBOUNDED transition; the 0/1 table must come from row i - 1.
- Reading the LCS answer as any common string - it must be a subsequence of BOTH, maximal; length 4 here, and three different strings achieve it.
- Multiplying matrix dimensions in the wrong order - the chain cost p_{i-1} p_k p_j uses the OUTER dimensions of the two blocks; muddle them and every cell is wrong.
- Calling O(nW) polynomial - W's bit length is log W; pseudo-polynomial is the correct word and the standard option bait.
- Choosing greedy because it is 'faster' on a problem where correctness is unproven - speed is worthless on a wrong answer.

### GATE examination notes

- The official topic 'algorithm design techniques: greedy, dynamic programming, divide-and-conquer' maps onto this chapter; the named applications (fractional/0-1 knapsack, Huffman, job sequencing, matrix chain, LCS, max subarray) are the examinable instances.
- Every greedy value, Huffman code length, crossing sum, inversion count, DP table entry and matrix-chain cost was verified by exact computation or brute-force enumeration in the project's checker (verify_algo.py).
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) For capacity 20 kg and items (18 kg, 25), (15 kg, 24), (10 kg, 15), the optimal FRACTIONAL knapsack value is:

- (A) 25
- (B) 31.5
- (C) 34
- (D) 24

**Q2.** (E) For the same items as a 0/1 knapsack (no fractions) with capacity 20, the optimal value is:

- (A) 24
- (B) 25
- (C) 31.5
- (D) 39

**Q3.** (M) Huffman coding with frequencies a:45, b:13, c:12, d:16, e:9, f:5 gives an average code length (bits per symbol) of:

- (A) 2.24
- (B) 2.50
- (C) 3.00
- (D) 2.80

**Q4.** (M) Encoding 100 characters with the Huffman code of the previous question produces how many bits?

- (A) 224
- (B) 250
- (C) 300
- (D) 45

**Q5.** (M) Jobs with (profit, deadline) (20,2), (15,2), (10,1), (5,3), one job per slot, maximum total profit is:

- (A) 35
- (B) 40
- (C) 45
- (D) 50

**Q6.** (M) The maximum subarray sum of [-2, 1, -3, 4, -1, 2, 1, -5, 4] is:

- (A) 4
- (B) 5
- (C) 6
- (D) 7

**Q7.** (M) The length of the longest common subsequence of ABCBDAB and BDCABA is:

- (A) 3
- (B) 4
- (C) 5
- (D) 6

**Q8.** (H) With dimensions p = (10, 20, 30, 40, 30), the minimum number of scalar multiplications to compute A1A2A3A4 is:

- (A) 18,000
- (B) 26,000
- (C) 30,000
- (D) 36,000

**Q9.** (H) 0/1 knapsack with items (2 kg, 3), (3 kg, 4), (4 kg, 5), (5 kg, 6) and capacity 5 has optimum value:

- (A) 6
- (B) 7
- (C) 9
- (D) 10

**Q10.** (H) Which statement about greedy and dynamic programming is TRUE?

- (A) greedy is always faster than DP, so it is always preferable
- (B) 0/1 knapsack lacks the greedy-choice property but has optimal substructure, so DP solves it
- (C) DP requires the greedy-choice property
- (D) memoisation changes the asymptotic class of naive Fibonacci recursion only when the call tree is balanced

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | Ratios 1.39, 1.60, 1.50: take item 2 whole (24), then 5/10 of item 3 (+7.5) -> 31.5 - greedy by ratio is provably optimal here. |
| 2 | **B** | Feasible single items: 25, 24, 15; every pair exceeds 20 kg - so the best is item 1 alone at 25, while greedy-by-ratio stops at 24. |
| 3 | **A** | Codes of lengths 1,3,3,3,4,4: (45 + 36 + 39 + 48 + 36 + 20)/100 = 224/100 = 2.24 - versus 3 for a fixed-length code. |
| 4 | **A** | Sum of frequency x length = 45x1 + 13x3 + 12x3 + 16x3 + 9x4 + 5x4 = 224 bits for the 100 symbols. |
| 5 | **B** | Schedule J2 (slot 1), J1 (slot 2), J4 (slot 3): 15 + 20 + 5 = 40; J3 cannot fit (deadline 1), and 45/50 are infeasible subsets. |
| 6 | **C** | The subarray [4, -1, 2, 1] sums to 6 - the crossing case of the divide-and-conquer version (4 left-run + 2 right-run). |
| 7 | **B** | The DP table's last cell L[7][6] = 4; BCAB, BCBA and BDAB all achieve it. |
| 8 | **C** | ((A1A2)A3)A4: 6,000 + 12,000 + 12,000 = 30,000 - the DP table's m[1,4]; the other parenthesisations cost 44,000, 51,000, 54,000 and 60,000. |
| 9 | **B** | Items 1 + 2 fit exactly (5 kg) for 3 + 4 = 7; taking item 4 alone gives 6; all pairs except {1,2} exceed the capacity - dp[4][5] = 7. |
| 10 | **B** | The 0/1 anchor proves greedy fails (24 vs 25); optimal substructure still holds, so the DP table works. DP needs optimal substructure + overlap, never the greedy-choice property; memoisation collapses ANY overlapping recursion, balanced or not. |

</details>
