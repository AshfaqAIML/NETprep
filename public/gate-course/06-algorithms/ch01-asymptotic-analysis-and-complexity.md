# Chapter 1 - Asymptotic Analysis and Complexity

> Subject: Algorithms (Section 5 of the CS paper)
> Place in the textbook: Algorithms Volume, Chapter 1 of 6
> Covers the official topic: asymptotic worst case time and space complexity
> Prepared: 16 December 2026

An algorithm is a recipe; its cost is a function of the input size. Asymptotic analysis is the habit of describing that function by its shape for large inputs - dropping constants that hardware fixes and keeping the growth that mathematics cannot. This chapter builds that habit into exact, repeatable method.

How this chapter works: five lessons. What we count and the three cases (worst, average, best) first, then the notation family O, Omega and Theta with witness certificates, then the growth ladder with the comparison technique that ranks any pair of functions, then recurrences - the cost functions of recursive algorithms - solved by unrolling and by the Master theorem, and finally space complexity with the amortised idea that rescues the doubling array.

Prerequisites: Engineering Mathematics Chapter 5 (recurrence relations by characteristic equations - that was the algebra; this chapter is the meaning) and Chapter 7 (limits and L'Hopital's rule, reused for growth comparison). The exam habit for this chapter: never trust a claimed complexity - produce the witness constants, or the unrolled sum, or the Master-theorem case, the way the project's checker does.

## Section 1.1 - What We Count and the Three Cases

Running time is not measured in seconds - it is measured in elementary operations as a function of input size n. Which operations to count is a convention; the convention is: count the operation family that dominates.

**What it means:** the input size n is the natural dimension of the problem (array length, vertex count, bits of a number). The running time T(n) is the number of dominant operations (comparisons, or additions, or memory accesses) the algorithm performs. Three cases frame every statement: worst case (the maximum over inputs of size n - the promise you can always rely on), best case (the minimum - the lucky input), and average case (the expectation over a probability model, usually all inputs equally likely).

**Why it is needed:** the three cases exist because the same algorithm can behave wildly differently: linear search on an array of 100 elements does 1 comparison in the best case (the target is first), 100 in the worst case (the target is last or absent), and 50.5 on average if every position 1..100 is equally likely - the mean of 1..100. GATE statements like 'the worst case of insertion sort is Theta(n^2)' are claims about a specific case; forgetting to name the case is the most common reading error in the exam.

**How it works:** (1) Define the input size. (2) Choose the dominant operation (usually comparisons for searching and sorting, additions for arithmetic). (3) Count for the three named inputs. (4) State the result with its case attached. (5) Worst case is the default in the syllabus and in this course: a promise that holds for every input, not a hope.

**The three cases on one algorithm:**

```text
LINEAR SEARCH, array of n = 100

  best    : target at position 1
            -> 1 comparison
  worst   : target at position 100
            (or absent)
            -> 100 comparisons
  average : all 100 positions
            equally likely
            -> (1 + 2 + ... + 100)/100
            -> 100 x 101 / (2 x 100)
            -> 5050/100 = 50.5

THE POINT
  best and worst are INPUTS,
  not opinions; average needs a
  probability model stated out
  loud (uniform here).

COUNTING CONVENTION
  comparisons dominate search;
  swaps dominate bubble sort;
  additions dominate arithmetic;
  state which you counted.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Input size (n)** | the natural measure of the instance: array length, vertex and edge count, bit length - every complexity statement is a function of it. |
| **Dominant operation** | the operation family the algorithm performs most (comparisons, swaps, additions); counting it is the standard convention. |
| **Worst case** | the maximum cost over all inputs of size n - a guarantee for every input; the default case in analysis and in this syllabus. |
| **Best case** | the minimum cost over inputs of size n - a lucky-input statement only (insertion sort on sorted input: n - 1 comparisons). |
| **Average case** | the expected cost under a stated probability model - most often 'all instances equally likely'. |
| **T(n)** | the cost function: number of dominant operations for input size n in a named case. |

**Simple example:** logic first - name the case before you answer; the same algorithm carries three different truths.

**One algorithm, three answers:**

```text
INSERTION SORT, n = 5

  best  (already sorted):
    each element compared once
    with its left neighbour,
    zero shifts
    -> 4 comparisons  = n - 1

  worst (reverse sorted):
    the i-th element walks
    past all i - 1 before it
    -> 1 + 2 + 3 + 4
    -> 10 = n(n-1)/2 shifts

  same algorithm, same n,
  three different counts -
  so 'insertion sort is
  O(n^2)' silently means
  'in the WORST case'.
```

- Always attach the case to the claim: 'worst case Theta(n^2)' is a promise; 'best case Theta(n)' is a bonus; 'average case Theta(n^2)' for insertion sort needs the uniform model.
- Best case is not the goal of analysis - an algorithm can be engineered to look good on one input; worst case cannot be fooled.
- Average-case claims without a probability model are meaningless; the uniform model is the default, and saying so is part of the answer.
- Counting one operation family is enough: the others are within a constant factor for standard algorithms - that is exactly what the next lesson's notation makes harmless.

**Solved example - computing the average case:** worked slowly, step by step.

1. Question: for linear search on n = 100 with all positions equally likely and the target surely present, what is the average number of comparisons?
2. The model: P(position i) = 1/100 for i = 1..100 - say it before using it.
3. Comparisons needed if the target sits at position i: i.
4. Expected value: (1/100) x (1 + 2 + ... + 100) = (1/100) x 5050.
5. Final answer: 50.5 comparisons on average - half the array, as symmetry demands (verified by exact summation in the project's checker).

**Solved example - choosing the dominant operation:** worked slowly, step by step.

1. Question: what should be counted for bubble sort - comparisons, swaps, or both?
2. A pass compares every adjacent pair: the comparison count is fixed by n and the pass structure.
3. Swaps depend on the input's disorder: 0 to n(n-1)/2 of them - but each swap costs a constant, so the comparison count and the swap count differ by at most a constant factor on the same input.
4. Convention: count comparisons (they always happen); bound swaps separately when the question asks about data movement.
5. Final answer: comparisons are the dominant, always-present operation; the swap count is reported as its own worst case when asked - selection sort's 'at most n - 1 swaps' selling point is exactly such a claim.

**GATE-level points:** what the exam does with this topic.

- Case-matching items: 'the best case of insertion sort is' -> n - 1 comparisons, Theta(n); 'the worst case of quicksort arises when' -> the array is already sorted and the pivot is an end element.
- Counting items: 'how many comparisons does linear search make on average over 100 equally likely positions' -> 50.5, and the model must be stated.
- Trap items: an option claiming 'this algorithm IS Theta(n) because the best case is n' - case labels in options are there to be checked, first and always.

**Common mistakes:** avoid these and half the wrong options die.

- Quoting a complexity with no case attached, then arguing about it - the case is part of the statement.
- Believing average case means 'typical' - it means expected value under a stated model, usually uniform.
- Counting loop iterations as if they were operations - one iteration can hide a comparison, a swap and two index updates; count one dominant family.
- Treating the best case as evidence of efficiency - every algorithm has a lucky input.

> **Quick revision:** *Count one dominant operation as a function of input size n. Worst = max over inputs (the promise), best = min (the lucky input), average = expectation under a stated model. Linear search n = 100: 1 / 100 / 50.5. Insertion sort n = 5: 4 comparisons best, 10 shifts worst. Say the case out loud before every answer.*

## Section 1.2 - The Notation Family: O, Omega and Theta

Constants lie: hardware, compiler and language change the seconds, but the growth does not move. The asymptotic notations are set memberships that pin down growth while letting constants go - and each one comes with a certificate format you can check.

**What it means:** f(n) = O(g(n)) reads 'f grows no faster than g, up to a constant': there exist constants c > 0 and n0 such that f(n) <= c x g(n) for all n >= n0. Omega is the mirror: f(n) >= c' x g(n) for all n >= n0 (grows at least as fast). Theta is both at once: c1 x g(n) <= f(n) <= c2 x g(n) - growth exactly of the class of g. The small notations o and omega are strict versions (< and > instead of <= and >=).

**Why it is needed:** GATE asks whether a membership is TRUE: is 3n^2 + 5n + 2 = O(n^2)? Is n^2 = O(n^3)? Is 2^n = O(n^100)? Every such question is settled by producing witnesses (c, n0) or by a limit - never by intuition. The witness pair is the certificate: checkable in one line, which is why the notation is defined this way.

**How it works:** (1) To prove f = O(g): propose c and n0, then verify f(n) <= c x g(n) for all n >= n0 by exact inequality work. (2) To disprove: show that for every c there are arbitrarily large n with f(n) > c x g(n). (3) The limit shortcut: if f(n)/g(n) -> L, then L < infinity gives f = O(g), L > 0 gives f = Omega(g), 0 < L < infinity gives f = Theta(g); L = 0 gives f = o(g); L = infinity gives f = omega(g). (4) Polynomials: only the highest-degree term survives; its coefficient becomes part of c.

**A witness certificate, verified line by line:**

```text
CLAIM: 3n^2 + 5n + 2 = O(n^2)

WITNESS c = 4, n0 = 6:
  show 3n^2 + 5n + 2 <= 4n^2
  i.e. 5n + 2 <= n^2  for n >= 6

  n = 6 :  32  <= 36   (5x6+2 = 32)
  n = 10:  52  <= 100
  general: n^2 - 5n - 2 >= 0
    roots (5 +- sqrt(33))/2
    -> 5.37 and -0.37
    so n^2 >= 5n + 2 holds
    for every n >= 5.37,
    i.e. every integer n >= 6

  n = 5 FAILS: 5x5+2 = 27
    > 25 = 5^2 - so 6 is
    the smallest n0 for c = 4

MIRROR CLAIMS (same f):
  Omega: f >= 3n^2 for all
    n >= 1  (witness c = 3)
  so f = Theta(n^2)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **O (big-Oh)** | upper bound on growth: f(n) <= c x g(n) for all n >= n0, for some constants c and n0; 'no faster than'. |
| **Omega** | lower bound: f(n) >= c x g(n) for all n >= n0; 'at least as fast as'. |
| **Theta** | tight bound: both O and Omega - c1 x g(n) <= f(n) <= c2 x g(n) for large n; 'exactly this class'. |
| **o and omega (small)** | strict growth: f/g -> 0 means f = o(g); f/g -> infinity means f = omega(g); no constant ever equalises them. |
| **Witness (c, n0)** | the certificate of a membership claim: a constant and a threshold from which the inequality holds forever. |
| **Limit test** | compute lim f/g: 0 < L < infinity gives Theta; L = 0 gives o; L = infinity gives omega; L finite gives O. |

**Simple example:** logic first - in multiple-choice items, test the extreme option pair (O and Omega) separately; a Theta claim needs both witnesses to survive.

**Sorting true from false in one pass:**

```text
True or false?

  n^2 = O(n^3)     TRUE
    witness c = 1, n0 = 1
    (n^2 <= n^3 for n >= 1)
    but n^2 != Theta(n^3):
    n^2/n^3 = 1/n -> 0

  2^n = O(n^100)   FALSE
    n^100/2^n -> 0
    (log form: 100 ln n
     vs n ln 2 - linear in n
     beats linear in ln n)
    so 2^n grows strictly
    faster - it is
    omega(n^100)

  n^2 = O(n^2)     TRUE
    and n^2 = Omega(n^2)
    -> Theta: c1 = c2 = 1

  log n = O(n^0.0001)   TRUE
    ln n / n^e -> 0 for
    any e > 0 - ANY
    positive power beats
    ANY log power
```

- Polynomial rule: 3n^2 + 5n + 2 is Theta(n^2) - drop the lower-degree terms, fold the leading coefficient into the witness constant.
- O is an upper bound, not necessarily tight: bubble sort is O(n^3) (true!), O(n^2) (tight), not O(n) - exam options exploit exactly this looseness.
- The limit test converts every comparison into calculus: lim f(n)/g(n) settles O, Omega, Theta, o and omega in one computation.
- Strict comparisons never need witnesses: if f = o(g), no constant c ever makes f <= c x g permanent - the ratio escapes every c.

**Solved example - proving a Theta with two witnesses:** worked slowly, step by step.

1. Question: prove that 100n + 10 = Theta(n).
2. Upper witness: 100n + 10 <= 101n for all n >= 10 (because 10 <= n), so c2 = 101, n0 = 10.
3. Lower witness: 100n + 10 >= 100n for all n >= 1, so c1 = 100.
4. Both hold: 100n <= 100n + 10 <= 101n for n >= 10 - exactly the definition of Theta(n).
5. Final answer: Theta(n) with witnesses (100, 1) and (101, 10) - two one-line inequalities, nothing else (both verified).

**Solved example - disproving with a limit:** worked slowly, step by step.

1. Question: is 2^n = O(n^100)?
2. Form the ratio: n^100 / 2^n.
3. Take logarithms: 100 x ln n - n x ln 2 - the second term grows linearly in n, the first only in ln n, so the difference goes to minus infinity and the ratio to 0.
4. So n^100 = o(2^n): every polynomial loses to every exponential - no constant c ever satisfies n^100 <= c x 2^n permanently.
5. Final answer: FALSE, and in fact reversed - 2^n = omega(n^100) (limit computed in the checker).

**GATE-level points:** what the exam does with this topic.

- True/false batteries on memberships: 'n^2 log n = O(n^3)' (true), 'n^3 = O(n^2 log n)' (false) - settle each with one limit.
- Witness items: 'which (c, n0) certifies f = O(g)' - substitute each option; the smallest viable n0 for the given c is the examined subtlety.
- Tightness items: 'the tightest upper bound among the options' - compute the limit against each option and pick the one with 0 < L < infinity.

**Common mistakes:** avoid these and half the wrong options die.

- Reading O as 'exactly' - O(n^2) includes Theta(n) and Theta(n log n); only Theta pins the class.
- Producing witnesses that fail at small n: the inequality must hold for ALL n >= n0, so check n = n0 first - the failure point is the question.
- Multiplying complexities like 2^n x 2^n = 2^2n = 4^n, not 2^n - and 2^n + 2^n = 2^(n+1) = Theta(2^n), not 4^n.
- Believing constants always vanish - they do in Theta class, but a witness must still exist; 10^9 x n is Theta(n) with a painful constant.

> **Quick revision:** *O: f <= c x g eventually (upper); Omega: f >= c' x g eventually (lower); Theta: both (tight). Witnesses (c, n0) are the certificate; the limit of f/g settles everything: L in (0, inf) = Theta, L = 0 = o, L = inf = omega. 3n^2+5n+2 <= 4n^2 from n = 6 (32 <= 36 at the boundary). Polynomials: highest term wins; exponentials beat polynomials; any n^e beats any log^k n.*

## Section 1.3 - The Growth Ladder and How to Compare

Every function the syllabus uses sits on one ladder, from constant to factorial. Knowing the ladder's order cold - and a two-second technique for unfamiliar pairs - converts a whole family of exam questions into free marks.

**What it means:** the standard ladder, in increasing growth: 1 < log log n < log n < (log n)^2 < sqrt(n) < n < n log n < n^2 < n^3 < 2^n < n! < n^n. New arrivals slot in by the limit test or by logarithms: n^(log n) sits between every polynomial and every exponential (its log is (log n)^2 - faster than k x log n, slower than n); 2^(n^2) outranks 2^n; 3^n outranks 2^n by the ratio (3/2)^n.

**Why it is needed:** GATE's most repeated complexity item is 'arrange these four functions in increasing order of growth' - four options, one ladder, zero computation if the ladder is memorised; full computation (four limits) if it is not. The same ladder ranks algorithm performances and decides which improvement matters: halving n log n's constant is noise; moving a term from 2^n to n^2 is everything.

**How it works:** (1) Same base, different exponent: compare exponents (2^n vs 3^n -> compare n vs n - ratio (3/2)^n -> infinity, so 3^n wins). (2) Different structure: take ln of both and compare (n^(log n) vs n^k: (log n)^2 vs k log n - the square wins eventually). (3) Polynomials: compare degrees. (4) Logs: bigger base = constant factor (log_2 n = ln n / ln 2 = Theta(ln n)); log powers compare by exponent. (5) Stirling for factorials: n! ~ sqrt(2 pi n) x (n/e)^n - so n! beats c^n for every constant c, and n! = O(n^n) trivially (n! <= n^n).

**The ladder, with real numbers at n = 1000:**

```text
FUNCTION        n = 1000          RANK
1               1                  1
log log n       ~3.3               2
log n           ~9.97              3
(log n)^2       ~99.3              4
sqrt(n)         ~31.6              5
n               1000               6
n log n         ~9966              7
n^2             10^6               8
n^3             10^9               9
2^n             ~1.07 x 10^301    10
n!              ~4 x 10^2567      11
n^n             10^3000           12

  (log = log2; n! by Stirling:
   sqrt(2 pi n)(n/e)^n)

ODD VISITORS, PLACED
  n^(log n):  log of it is
    (log n)^2 -> above every
    n^k, below every 2^n
  2^(n^2):    exponent n^2
    beats n -> above 2^n
  3^n vs 2^n: ratio (3/2)^n
    -> infinity: 3^n wins
  log(n!) = Theta(n log n)
    -> n! ~ 2^(Theta(n log n))
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Growth ladder** | the memorised chain 1 < log log n < log n < sqrt(n) < n < n log n < n^2 < 2^n < n! < n^n that orders every standard function. |
| **Logarithm identities** | log_b n = ln n / ln b (base change is a constant factor), log(ab) = log a + log b, log(a^k) = k log a, log 1 = 0. |
| **Stirling's approximation** | n! ~ sqrt(2 pi n) x (n/e)^n - the tool that places factorials on the ladder and proves n! beats every c^n. |
| **L'Hopital comparison** | when f/g is inf/inf or 0/0, differentiate both: the limit of the ratio of derivatives decides - the calculus bridge from EM Chapter 7. |
| **Quasi-polynomial** | n^(log n) (or 2^(log^2 n)): above every polynomial, below every exponential - a named rung between the two worlds. |

**Simple example:** logic first - when two functions look incomparable, take logarithms of both and compare the logs; growth order survives the log.

**Placing the classic visitors:**

```text
A.  n^(log n)  vs  n^10
    logs: (log n)^2  vs  10 log n
    (log n)^2 / (10 log n)
      = log n / 10 -> infinity
    -> n^(log n) is bigger
       (above every polynomial)

B.  2^(2n)  vs  2^(n^2)
    exponents: 2n  vs  n^2
    n^2 beats 2n from n = 3
    -> 2^(n^2) is bigger
    (note 2^(2n) = 4^n)

C.  n!  vs  2^n
    ratio -> infinity
    (each new factor >= 2
    and growing), or Stirling:
    (n/e)^n vs 2^n - base
    n/e passes 2 at n = 6
    -> n! is bigger

D.  (log n)^100  vs  n^0.01
    ln both: 100 ln log n
    vs 0.01 ln n - the
    right side wins
    -> n^0.01 is bigger
```

- Log base never matters for class: log_2 n, ln n, log_10 n differ by constant factors - Theta sees them as one.
- log(n!) = Theta(n log n): the harmonic-sum identity behind merge sort's comparisons and heap operations.
- Compare exponents before bases: 2^(n^2) beats 3^n because n^2 beats n - exponent growth dominates base growth.
- Sums go to the winner: n^2 + n log n + 1000 is Theta(n^2); only the top rung of an expression matters.

**Solved example - ranking four functions:** worked slowly, step by step.

1. Question: arrange n^2, 100 log n, 2^(log n), n^(log log n) in increasing order of growth.
2. First catch: 2^(log n) = n (identity: a^(log_a x) = x) - it is linear, not exponential.
3. Second catch: n^(log log n) - its log is (log log n) x (log n), which grows faster than any constant multiple of log n but slower than any multiple of log^2 n... place it between log-powers and polynomials by comparing logs against n^2's 2 log n: (log n)(log log n) vs 2 log n - the left wins, so it grows faster than n^2? No: careful - the log of n^2 is 2 log n, and (log n)(log log n) > 2 log n eventually, so n^(log log n) beats n^2.
4. Order by logs: 100 log n (log ~ log n) < n (log = log n) < n^2 (log = 2 log n) < n^(log log n) (log = log n x log log n).
5. Final answer: 100 log n < 2^(log n) = n < n^2 < n^(log log n) - the identity 2^(log n) = n is the trap the options are built around (verified by limits).

**Solved example - the improvement that mattered:** worked slowly, step by step.

1. Question: an algorithm takes 2^n steps on n = 40; a better one takes n^3. At n = 40, roughly how do they compare?
2. 2^40 = 1,099,511,627,776 - about 1.1 x 10^12 steps.
3. 40^3 = 64,000 steps.
4. Ratio: about 1.7 x 10^7 - seventeen million times faster at the same n.
5. Final answer: the exponentials-to-polynomial change is worth a factor of about 17 million at n = 40 alone - this is why complexity classes, not constants, decide which algorithms are usable (both powers computed exactly).

**GATE-level points:** what the exam does with this topic.

- Ordering batteries: five functions, four options - the ladder plus the two identities (a^(log_a x) = x, log(n!) = Theta(n log n)) settle them.
- Placement items: 'where does n^(log n) sit' - between every polynomial and every exponential; its log (log n)^2 is the reason.
- Numeric sanity items: 'which function is largest at n = 1000' - compute nothing: the top rung present wins once n is past small thresholds.

**Common mistakes:** avoid these and half the wrong options die.

- Treating 2^(log n) as exponential - it equals n; base-2 logs hiding inside exponents are the exam's favourite disguise.
- Comparing bases before exponents - 2^(n^2) beats 3^n; exponent structure outranks base size.
- Believing (log n)^k can beat n for large k - no power of log beats any positive power of n.
- Confusing n! with 2^n classes - Stirling puts n! at 2^(Theta(n log n)), far above every c^n.

> **Quick revision:** *Ladder: 1 < log log n < log n < sqrt(n) < n < n log n < n^2 < n^3 < 2^n < n! < n^n. Identities: a^(log_a x) = x, log(n!) = Theta(n log n), log bases are constants. Exponent beats base (2^(n^2) > 3^n). n^(log n) is quasi-polynomial: above all polynomials, below all exponentials. At n = 1000: log n ~ 10, n log n ~ 10^4, n^2 = 10^6, 2^n ~ 10^301.*

## Section 1.4 - Recurrences: from Recursion to Complexity

A recursive algorithm writes its own cost equation: T(n) = (cost of the recursive calls) + (cost of the dividing and combining). Solving that recurrence IS finding the complexity - and there are exactly four tools, each with its own job.

**What it means:** a recurrence is T(n) = a x T(n/b) + f(n): a subproblems of size n/b, plus f(n) work to split and merge (the standard form), or T(n) = T(n - 1) + f(n) (decrease form, one smaller subproblem). The four solution tools: unrolling (expand 2-3 levels, spot the pattern, sum the series), the recursion tree (draw it, add the work per level), the substitution method (guess + induction proof), and the Master theorem - a three-case table for T(n) = aT(n/b) + f(n) that compares f(n) against n^(log_b a).

**Why it is needed:** merge sort's Theta(n log n), binary search's Theta(log n), Strassen's Theta(n^2.81), Hanoi's Theta(2^n), factorial's Theta(n) - every canonical complexity in this volume is the solution of a one-line recurrence. GATE's most frequent numeric items hand you T(n) = 2T(n/2) + n style equations and ask for the class; the Master theorem does this in fifteen seconds once its three cases are internal.

**How it works:** Master theorem for T(n) = aT(n/b) + f(n) with a >= 1, b > 1: compute the critical exponent c* = log_b a, so n^(c*) is the recursion's 'inherent work'. CASE 1: f(n) = O(n^(c* - e)) for some e > 0 - leaves dominate: T = Theta(n^(c*)). CASE 2: f(n) = Theta(n^(c*) log^k n) - equal balance: T = Theta(n^(c*) log^(k+1) n); the plain f = Theta(n^(c*)) gives T = Theta(n^(c*) log n). CASE 3: f(n) = Omega(n^(c* + e)) AND the regularity condition a f(n/b) <= c f(n) for some c < 1 - root dominates: T = Theta(f(n)). If neither case fits (gap conditions fail), unroll or draw the tree instead.

**The four tools on the six canonical recurrences:**

```text
1) T(n) = 2T(n/2) + n   (merge sort)
   c* = log_2 2 = 1; f = n
   = n^1 -> CASE 2
   -> Theta(n log n)
   tree: log n levels, n work
   per level -> n log n

2) T(n) = T(n/2) + 1     (binary search)
   c* = log_2 1 = 0; f = 1
   = n^0 -> CASE 2
   -> Theta(log n)

3) T(n) = 4T(n/2) + n
   c* = log_2 4 = 2; f = n
   = O(n^(2-1)) -> CASE 1
   -> Theta(n^2)
   (4 quarters = the whole
    square; f is minor)

4) T(n) = 7T(n/2) + n^2  (Strassen)
   c* = log_2 7 = 2.807;
   f = n^2 = O(n^0.807)
   -> CASE 1
   -> Theta(n^2.807)
   8 mults would give c* = 3

5) T(n) = 2T(n/2) + n^2
   c* = 1; f = n^2 =
   Omega(n^(1+1)) -> CASE 3
   regularity: 2(n/2)^2 =
   n^2/2 <= (1/2) n^2  ok
   -> Theta(n^2)

6) T(n) = T(n-1) + n, T(1) = 1   (Hanoi's cousin)
   decrease form - NO Master
   unroll: n + (n-1) + ... + 1
   -> n(n+1)/2 -> Theta(n^2)
   (n = 10 -> 55)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Recurrence relation** | an equation defining T(n) through T on smaller inputs, plus base cases - the cost function of a recursive algorithm. |
| **Master theorem** | the three-case solver for T(n) = aT(n/b) + f(n): compare f(n) with n^(log_b a), the critical function. |
| **Critical exponent c*** | log_b a: the growth of the leaf level if the recursion ran to depth log_b n with pure splitting. |
| **Unrolling (iteration)** | expand the recurrence 2-3 times, spot the pattern, sum the series - the universal fallback tool. |
| **Recursion tree** | draw each node's non-recursive cost; sum per level, then over levels - makes Case 1/2/3 visible as leaves/levels/root. |
| **Substitution method** | guess the bound, then prove it by induction, adjusting the constant to absorb the base case - the proof tool. |

**Simple example:** logic first - classify the form before choosing the tool: n/b form -> Master theorem; n-1 form -> unroll; two different subproblem sizes -> tree.

**Unrolling the decrease forms (pattern-spotting):**

```text
A. T(n) = T(n-1) + 1, T(1) = 1
   T(n) = T(n-2) + 2 = ... 
        = T(1) + (n-1) = n
   -> Theta(n)   (factorial,
     linked-list walk)

B. T(n) = T(n-1) + n, T(1) = 1
   T(n) = T(n-2) + (n-1) + n
        = 1 + 2 + ... + n
        = n(n+1)/2
   -> Theta(n^2)   (worst-case
     quicksort's recursion
     depth arithmetic)
   n = 10 -> 55 (exact)

C. T(n) = 2T(n-1) + 1, T(1) = 1
   T(2) = 3, T(3) = 7,
   T(4) = 15
   pattern: 2^n - 1
   -> Theta(2^n)   (Towers of
     Hanoi: 64 discs ->
     2^64 - 1 ~ 1.8 x 10^19
     moves)

D. T(n) = 3T(n/2) + n   (Karatsuba)
   c* = log_2 3 = 1.585
   f = n = O(n^0.585)
   -> CASE 1 -> Theta(n^1.585)
```

- The Master theorem never applies to T(n-1) forms or to unequal splits like T(n) = T(n/3) + T(2n/3) + n - use the tree; the tree's height is set by the deepest branch.
- Case 2 is the balanced middle: f matches n^(c*) - each level costs the same (n), there are log_b n levels, multiply.
- Case 3 needs the regularity check a f(n/b) <= c f(n): without it the conclusion can fail - the exam tests whether you checked.
- 2T(n/2) + n log n: c* = 1, f = n log n = Theta(n^1 log^1 n) -> extended Case 2 -> Theta(n log^2 n) - the k-extension is asked.

**Solved example - the fifteen-second classification:** worked slowly, step by step.

1. Question: solve T(n) = 7T(n/2) + n^2 (Strassen's multiplication).
2. Standard form: a = 7, b = 2, f(n) = n^2.
3. Critical exponent: c* = log_2 7 = 2.807 (verify: 2^2.807 = 7).
4. Compare: f = n^2 = O(n^(2.807 - 0.807)) - Case 1, leaves dominate by a polynomial margin.
5. Final answer: T(n) = Theta(n^log_2 7) = Theta(n^2.807) - the 8-to-7 multiplication saving is exactly this exponent drop from 3 to 2.807 (c* computed by the checker).

**Solved example - when the Master theorem refuses:** worked slowly, step by step.

1. Question: solve T(n) = T(n/3) + T(2n/3) + n (an unequal split).
2. Not the standard form - a is not a single term; the Master theorem's hypotheses fail.
3. Draw the tree: the n/3 branch ends after log_3 n levels, the 2n/3 branch after log_{3/2} n levels - the tree is lopsided.
4. Each level still costs at most n total (the subproblem sizes at any level sum to <= n), and the deepest level is log_{3/2} n = Theta(log n).
5. Final answer: T(n) = O(n log n) - and a matching Omega(n log n) lower bound along the deeper branch gives Theta(n log n); the tree did what the table refused (level sum verified by the checker).

**GATE-level points:** what the exam does with this topic.

- Direct classification items: T(n) = 2T(n/2) + n -> Theta(n log n); T(n) = T(n/2) + 1 -> Theta(log n); T(n) = 3T(n/2) + n -> Theta(n^1.585) - the same six recurrences return for years.
- Hanoi items: n discs = 2^n - 1 moves: 4 discs = 15, 5 = 31, 64 ~ 1.8 x 10^19 - the powers of two are the examinable arithmetic.
- Trap items: offering Case 3 without the regularity check, or the Master theorem on a T(n-1) form - both refusals are themselves the tested skill.

**Common mistakes:** avoid these and half the wrong options die.

- Applying the Master theorem to T(n) = T(n-1) + n - it is not of the form aT(n/b) + f; unroll instead.
- Forgetting the base case in unrolling - the +1 or -1 offsets at the bottom of the sum change constants, never classes, but only if you keep track.
- Computing log_b a carelessly: log_2 4 = 2 (not 4), log_3 9 = 2; c* is the exponent that turns b into a.
- Reading Case 3's conclusion backwards - when the root dominates, T follows f(n), not n^(log_b a).

> **Quick revision:** *Standard form T(n) = aT(n/b) + f(n), c* = log_b a. Case 1 (f = O(n^(c*-e))): T = Theta(n^c*) - leaves. Case 2 (f = Theta(n^c* log^k n)): T = Theta(n^c* log^(k+1) n) - levels. Case 3 (f = Omega(n^(c*+e)) + regularity): T = Theta(f) - root. Merge sort n log n; binary search log n; Karatsuba n^1.585; Strassen n^2.807; 2T(n/2)+n^2 -> n^2. Decrease forms: unroll: T(n-1)+n -> n(n+1)/2; 2T(n-1)+1 -> 2^n - 1.*

## Section 1.5 - Space Complexity and the Amortised Idea

Time has a twin: memory. Space complexity counts the extra memory an algorithm needs beyond its input - and for recursion, the call stack is the memory that must be counted.

**What it means:** S(n) = O(g(n)) is the extra space (auxiliary space) as a function of input size. Iterative binary search uses O(1) extra - three integers. Recursive binary search uses O(log n) - one stack frame per level, log n levels. Merge sort uses O(n) for the merge buffer plus O(log n) stack = O(n). In-place quicksort uses O(log n) average stack depth (worst O(n) when the recursion is maximally unbalanced). An in-place requirement means O(1) or O(log n) auxiliary - heapsort and in-place quicksort qualify; merge sort does not.

**Why it is needed:** GATE items ask 'which sort needs O(1) auxiliary space' (heapsort; selection; insertion - not merge sort) and 'what is the recursion depth of binary search' (log n). The stack is real memory: naive Fibonacci recursion on n = 10^5 frames crashes; the same iteration with two variables never notices. Space is also the doorway to the amortised view - the chapter's final idea.

**How it works:** (1) Count the auxiliary storage: buffers, stacks, mark arrays. (2) For recursion: maximum simultaneous stack frames = recursion depth; add the per-frame constant. (3) Amortised analysis: when a cheap operation is occasionally expensive, average the total over the sequence. The doubling array: appending n items starting from capacity 1 doubles at sizes 1, 2, 4, ..., 2^k; the total copies across all doublings are 1 + 2 + 4 + ... + 2^k = 2^(k+1) - 1 < 2n, so n appends cost at most n pushes + 2n copies = O(n) total - O(1) amortised per append.

**The doubling array, counted exactly (n = 1000):**

```text
DYNAMIC ARRAY, start capacity 1,
double when full

  copies happen at sizes
  1, 2, 4, ..., 512:
    copy 1  (grow to 2)
    copy 2  (grow to 4)
    copy 4  (grow to 8)
    ...
    copy 512 (grow 1024)
  total copied =
    1 + 2 + ... + 512
    = 1023 = 2^10 - 1
    < 2 x 1000

TOTAL for 1000 appends:
  1000 direct writes
  + 1023 copy writes
  = 2023 writes
  -> 2.023 writes per
     append (amortised)

AMORTISED O(1):
  total copies < 2n for
  EVERY n - the worst
  single append (1024
  copies) is real, the
  AVERAGE is constant.

  n = 1025 appends (one
  past the doubling):
  copies 2047, total
  3072 -> 2.99 per op -
  the worst amortised
  moment
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Auxiliary space** | extra memory beyond the input: S(n) counts buffers, indices and marks - 'in-place' means O(1) auxiliary (heapsort, insertion, selection). |
| **Recursion stack** | one frame per active call; depth = the recursion's depth (binary search log n, factorial n, naive fib n) - real memory the exam makes you count. |
| **Amortised analysis** | the average cost per operation over a worst-case SEQUENCE: the doubling array's occasional 2^k copies average to O(1) per append. |
| **Aggregate method** | sum the cost of n operations, divide by n: copies < 2n, so amortised < 2 writes per append. |
| **Potential method (name only)** | a bank-account view of prepayments - the same O(1) result for doubling arrays, stated as stored credit; the idea matters more than the algebra at GATE level. |
| **In-place algorithm** | rearranges within its input using at most O(1) (or O(log n) stack) extra memory - heapsort yes, merge sort no. |

**Simple example:** logic first - the amortised view only answers questions about sequences, never about a single worst-case operation; keep the two claims separate.

**Stack depths, side by side:**

```text
ALGORITHM            EXTRA SPACE      WHY
iterative binary      O(1)            3 integers
search
recursive binary      O(log n)       log n frames,
search                                1 per level
factorial (rec.)       O(n)            n frames
naive fib (rec.)       O(n)            depth = n
merge sort             O(n)            n buffer
                                        + log n stack
quicksort (in-place)   O(log n) avg    stack = depth
                       O(n) worst       unbalanced
heapsort               O(1)            swaps in place
selection/insertion    O(1)            index + temp

  fib(10) = 55 calls?
  naive: T(10) needs
  177 total calls but
  only 10 frames deep
  (one chain at a time)
```

- Space classes are as standardised as time ones: iterative binary search O(1), recursive O(log n), merge sort O(n), heapsort O(1) - this table IS the question.
- Naive Fibonacci: time ~ phi^n (phi = 1.618), space O(n) - only one chain of the recursion is on the stack at a time.
- Amortised O(1) does not contradict a worst-case O(n) append - the average over any sequence of n appends is what is constant.
- The aggregate inequality 1 + 2 + ... + 2^k = 2^(k+1) - 1 < 2n is the whole proof - one geometric series, checked at every n.

**Solved example - counting the doubling cost exactly:** worked slowly, step by step.

1. Question: a dynamic array starts at capacity 1 and doubles when full. How many element copies occur across 1000 appends?
2. Copies happen when capacities 1, 2, 4, ..., 512 are exceeded - the last doubling (512 to 1024) happens inside the 1000 appends, at append 513.
3. Each doubling of capacity c copies c elements: total = 1 + 2 + 4 + ... + 512.
4. Geometric sum: 2^10 - 1 = 1023 copies.
5. Final answer: 1023 copies for 1000 appends (2.023 writes per append amortised; 2047 copies and 2.99 per append for 1025 appends, one past the next doubling - every figure re-computed in the checker).

**Solved example - choosing the sort under a memory limit:** worked slowly, step by step.

1. Question: one million integers, memory for only a handful of extra variables - which sort?
2. Requirement: O(1) auxiliary space, Theta(n log n) time.
3. Merge sort is disqualified: its Theta(n) buffer is 4 MB more.
4. In-place quicksort: O(log n) average stack - qualifies, but its worst case is Theta(n^2) time and O(n) stack.
5. Final answer: heapsort - Theta(n log n) guaranteed with O(1) auxiliary space: the only standard sort that offers both (the trade-off: not stable).

**GATE-level points:** what the exam does with this topic.

- Space-matching items: 'which sorting algorithm requires O(1) auxiliary space AND O(n log n) worst-case time' -> heapsort.
- Depth items: 'maximum recursion depth of binary search on n = 1024 elements' -> 11 frames (log2 1024 + 1 including the base).
- Amortised items: 'total copies for n appends with doubling' -> less than 2n; 'amortised cost per append' -> O(1) - the 1023-for-1000 anchor is the option values' source.

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting the recursion stack when claiming O(1) space for a recursive algorithm - recursion is never free.
- Calling merge sort in-place - its merge buffer is Theta(n); quicksort's O(log n) average stack is the only partial exception among fast sorts.
- Reading amortised O(1) as worst-case O(1) per operation - the single worst append still copies the entire array.
- Counting the input itself as auxiliary space - S(n) is EXTRA memory; a sort that rearranges in place uses O(1) regardless of n.

> **Quick revision:** *Space: binary search O(1) iter / O(log n) rec; merge sort O(n); quicksort O(log n) avg stack; heapsort O(1) - in-place means auxiliary beyond input. Doubling array: copies 1 + 2 + ... + 2^k = 2^(k+1) - 1 < 2n -> O(1) amortised per append (1000 appends -> 1023 copies, 2.023/op). Amortised = sequence average, not single-op guarantee.*

## Chapter 1 Summary and Revision

The chapter compressed: the definitions collected from all five lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Input size (n)** | the natural measure of the instance: array length, vertex and edge count, bit length - every complexity statement is a function of it. |
| **Dominant operation** | the operation family the algorithm performs most (comparisons, swaps, additions); counting it is the standard convention. |
| **Worst case** | the maximum cost over all inputs of size n - a guarantee for every input; the default case in analysis and in this syllabus. |
| **Best case** | the minimum cost over inputs of size n - a lucky-input statement only (insertion sort on sorted input: n - 1 comparisons). |
| **Average case** | the expected cost under a stated probability model - most often 'all instances equally likely'. |
| **T(n)** | the cost function: number of dominant operations for input size n in a named case. |
| **O (big-Oh)** | upper bound on growth: f(n) <= c x g(n) for all n >= n0, for some constants c and n0; 'no faster than'. |
| **Omega** | lower bound: f(n) >= c x g(n) for all n >= n0; 'at least as fast as'. |
| **Theta** | tight bound: both O and Omega - c1 x g(n) <= f(n) <= c2 x g(n) for large n; 'exactly this class'. |
| **o and omega (small)** | strict growth: f/g -> 0 means f = o(g); f/g -> infinity means f = omega(g); no constant ever equalises them. |
| **Witness (c, n0)** | the certificate of a membership claim: a constant and a threshold from which the inequality holds forever. |
| **Limit test** | compute lim f/g: 0 < L < infinity gives Theta; L = 0 gives o; L = infinity gives omega; L finite gives O. |
| **Growth ladder** | the memorised chain 1 < log log n < log n < sqrt(n) < n < n log n < n^2 < 2^n < n! < n^n that orders every standard function. |
| **Logarithm identities** | log_b n = ln n / ln b (base change is a constant factor), log(ab) = log a + log b, log(a^k) = k log a, log 1 = 0. |
| **Stirling's approximation** | n! ~ sqrt(2 pi n) x (n/e)^n - the tool that places factorials on the ladder and proves n! beats every c^n. |
| **L'Hopital comparison** | when f/g is inf/inf or 0/0, differentiate both: the limit of the ratio of derivatives decides - the calculus bridge from EM Chapter 7. |
| **Quasi-polynomial** | n^(log n) (or 2^(log^2 n)): above every polynomial, below every exponential - a named rung between the two worlds. |
| **Recurrence relation** | an equation defining T(n) through T on smaller inputs, plus base cases - the cost function of a recursive algorithm. |
| **Master theorem** | the three-case solver for T(n) = aT(n/b) + f(n): compare f(n) with n^(log_b a), the critical function. |
| **Critical exponent c*** | log_b a: the growth of the leaf level if the recursion ran to depth log_b n with pure splitting. |
| **Unrolling (iteration)** | expand the recurrence 2-3 times, spot the pattern, sum the series - the universal fallback tool. |
| **Recursion tree** | draw each node's non-recursive cost; sum per level, then over levels - makes Case 1/2/3 visible as leaves/levels/root. |
| **Substitution method** | guess the bound, then prove it by induction, adjusting the constant to absorb the base case - the proof tool. |
| **Auxiliary space** | extra memory beyond the input: S(n) counts buffers, indices and marks - 'in-place' means O(1) auxiliary (heapsort, insertion, selection). |
| **Recursion stack** | one frame per active call; depth = the recursion's depth (binary search log n, factorial n, naive fib n) - real memory the exam makes you count. |
| **Amortised analysis** | the average cost per operation over a worst-case SEQUENCE: the doubling array's occasional 2^k copies average to O(1) per append. |
| **Aggregate method** | sum the cost of n operations, divide by n: copies < 2n, so amortised < 2 writes per append. |
| **Potential method (name only)** | a bank-account view of prepayments - the same O(1) result for doubling arrays, stated as stored credit; the idea matters more than the algebra at GATE level. |
| **In-place algorithm** | rearranges within its input using at most O(1) (or O(log n) stack) extra memory - heapsort yes, merge sort no. |
| **Asymptotic analysis** | describing an algorithm's cost function by its growth class for large n, ignoring constant factors and low-order terms. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Big-Oh witness** | f = O(g) iff f(n) <= c x g(n) for all n >= n0; 3n^2 + 5n + 2 <= 4n^2 holds for n >= 6 (5n + 2 <= n^2), fails at n = 5. |
| **Limit test** | L = lim f/g: 0 < L < inf -> Theta; L = 0 -> f = o(g); L = inf -> f = omega(g); L finite -> f = O(g). |
| **Growth ladder** | 1 < log log n < log n < sqrt(n) < n < n log n < n^2 < n^3 < 2^n < n! < n^n; log(n!) = Theta(n log n); 2^(log n) = n; n^(log n) is between every polynomial and every exponential. |
| **Master theorem** | T(n) = aT(n/b) + f(n), c* = log_b a. Case 1 f = O(n^(c*-e)): Theta(n^c*). Case 2 f = Theta(n^c* log^k n): Theta(n^c* log^(k+1) n). Case 3 f = Omega(n^(c*+e)) + regularity a f(n/b) <= c f(n), c < 1: Theta(f). |
| **Canonical solutions** | 2T(n/2) + n -> n log n; T(n/2) + 1 -> log n; 4T(n/2) + n -> n^2; 7T(n/2) + n^2 -> n^2.807; 3T(n/2) + n -> n^1.585; 2T(n/2) + n^2 -> n^2 (Case 3). |
| **Decrease-form unrolls** | T(n-1) + 1 -> n; T(n-1) + n -> n(n+1)/2 -> Theta(n^2); 2T(n-1) + 1 -> 2^n - 1 (Hanoi: 64 discs ~ 1.8 x 10^19). |
| **Space table** | binary search: O(1)/O(log n); merge sort O(n); quicksort O(log n) avg stack; heapsort O(1) - in-place = O(1) auxiliary. |
| **Doubling array** | copies 1 + 2 + ... + 2^k = 2^(k+1) - 1 < 2n -> O(1) amortised per append; n = 1000 -> 1023 copies, 2023 total writes. |

### Important concepts

- Name the case before the claim: worst is a promise, best is luck, average needs a stated probability model.
- O, Omega, Theta are set memberships with witness certificates (c, n0) - never intuitions.
- The ladder plus two identities (a^(log_a x) = x, log n! = Theta(n log n)) rank every standard function; limits settle the rest.
- The Master theorem compares f(n) with n^(log_b a): leaves, levels, or root dominates - and the theorem refuses decrease-form and uneven-split recurrences.
- Space counts auxiliary memory including the recursion stack; amortised analysis prices a sequence, not an operation.
- Exact small-n arithmetic (55 shifts, 1023 copies, 2^10 - 1) is not busywork: it is how every numeric option in the exam is built.

### Common mistakes

- Quoting a complexity with no case attached, then arguing about it - the case is part of the statement.
- Believing average case means 'typical' - it means expected value under a stated model, usually uniform.
- Counting loop iterations as if they were operations - one iteration can hide a comparison, a swap and two index updates; count one dominant family.
- Treating the best case as evidence of efficiency - every algorithm has a lucky input.
- Reading O as 'exactly' - O(n^2) includes Theta(n) and Theta(n log n); only Theta pins the class.
- Producing witnesses that fail at small n: the inequality must hold for ALL n >= n0, so check n = n0 first - the failure point is the question.
- Multiplying complexities like 2^n x 2^n = 2^2n = 4^n, not 2^n - and 2^n + 2^n = 2^(n+1) = Theta(2^n), not 4^n.
- Believing constants always vanish - they do in Theta class, but a witness must still exist; 10^9 x n is Theta(n) with a painful constant.
- Treating 2^(log n) as exponential - it equals n; base-2 logs hiding inside exponents are the exam's favourite disguise.
- Comparing bases before exponents - 2^(n^2) beats 3^n; exponent structure outranks base size.
- Believing (log n)^k can beat n for large k - no power of log beats any positive power of n.
- Confusing n! with 2^n classes - Stirling puts n! at 2^(Theta(n log n)), far above every c^n.
- Applying the Master theorem to T(n) = T(n-1) + n - it is not of the form aT(n/b) + f; unroll instead.
- Forgetting the base case in unrolling - the +1 or -1 offsets at the bottom of the sum change constants, never classes, but only if you keep track.
- Computing log_b a carelessly: log_2 4 = 2 (not 4), log_3 9 = 2; c* is the exponent that turns b into a.
- Reading Case 3's conclusion backwards - when the root dominates, T follows f(n), not n^(log_b a).
- Forgetting the recursion stack when claiming O(1) space for a recursive algorithm - recursion is never free.
- Calling merge sort in-place - its merge buffer is Theta(n); quicksort's O(log n) average stack is the only partial exception among fast sorts.
- Reading amortised O(1) as worst-case O(1) per operation - the single worst append still copies the entire array.
- Counting the input itself as auxiliary space - S(n) is EXTRA memory; a sort that rearranges in place uses O(1) regardless of n.
- Saying 'O(n^2)' when the analysis established Theta(n^2) for the worst case - O is only an upper bound and options exploit the looseness.

### GATE examination notes

- The official topic 'asymptotic worst case time and space complexity' maps onto this whole chapter; recurrences appear here as complexity derivations (their algebra was EM Chapter 5).
- Every witness inequality, table value, unrolled sum and Master-theorem classification in this chapter was verified by exact computation in the project's checker (verify_algo.py).
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) The tightest asymptotic bound for 3n^2 + 5n + 2 is:

- (A) O(n)
- (B) O(n^2) and Omega(n^2)
- (C) O(2^n)
- (D) O(n^2) only, not Omega(n^2)

**Q2.** (E) Which of these grows fastest?

- (A) log n
- (B) n
- (C) n log n
- (D) n^2

**Q3.** (M) T(n) = 2T(n/2) + n solves to:

- (A) Theta(n)
- (B) Theta(n log n)
- (C) Theta(n^2)
- (D) Theta(log n)

**Q4.** (M) The maximum number of comparisons of binary search on 1000 sorted elements is:

- (A) 9
- (B) 10
- (C) 100
- (D) 500

**Q5.** (M) With T(1) = 1 and T(n) = T(n-1) + n, the value T(10) is:

- (A) 10
- (B) 45
- (C) 55
- (D) 100

**Q6.** (M) Karatsuba's multiplication satisfies T(n) = 3T(n/2) + n. Its time class is:

- (A) Theta(n^2)
- (B) Theta(n^1.585)
- (C) Theta(n log n)
- (D) Theta(n^2.807)

**Q7.** (H) A dynamic array doubles when full, starting at capacity 1. The total number of element copies across 1024 appends is:

- (A) 1023
- (B) 1024
- (C) 2047
- (D) 2048

**Q8.** (H) Which statement is TRUE?

- (A) n! = O(2^n)
- (B) 2^n = O(n!)
- (C) n^(log n) = O(n^5)
- (D) (log n)^10 = Omega(n^0.5)

**Q9.** (H) Strassen's matrix multiplication satisfies T(n) = 7T(n/2) + Theta(n^2). The time class is:

- (A) Theta(n^2)
- (B) Theta(n^2 log n)
- (C) Theta(n^2.807)
- (D) Theta(n^3)

**Q10.** (M) Which sorting algorithm uses O(1) auxiliary space and Theta(n log n) time in the worst case?

- (A) merge sort
- (B) quicksort
- (C) heapsort
- (D) insertion sort

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | Drop constants and lower terms: the dominant term n^2 bounds it above (witness c = 4 from n = 6) and below (c = 3 from n = 1) - Theta(n^2). |
| 2 | **D** | Ladder order: log n < n < n log n < n^2 - the highest power wins among these four. |
| 3 | **B** | c* = log_2 2 = 1 and f = n = Theta(n^1): Master Case 2 -> Theta(n log n) - the merge sort recurrence. |
| 4 | **B** | Ceil(log2 1001) = 10: each comparison halves the candidates and 2^10 = 1024 >= 1001 outcomes; 9 halvings leave 2 candidates. |
| 5 | **C** | Unrolled: 1 + 2 + ... + 10 = 10 x 11/2 = 55 - the arithmetic-series recurrence behind worst-case quicksort's Theta(n^2). |
| 6 | **B** | c* = log_2 3 = 1.585; f = n = O(n^0.585) -> Case 1 -> Theta(n^1.585). The 4-to-3 multiplication saving is exactly this exponent. |
| 7 | **A** | Copies at capacities 1, 2, ..., 512: 1 + 2 + ... + 512 = 2^10 - 1 = 1023 < 2n - the next doubling (1024 to 2048, copying 1024) happens only at append 1025, outside the count. |
| 8 | **B** | Stirling: n! ~ (n/e)^n beats 2^n (ratio 2^n/n! -> 0), so 2^n = O(n!). The others reverse their true orders: n^(log n) outranks every polynomial; any log power loses to any positive power of n. |
| 9 | **C** | c* = log_2 7 = 2.807 > 2, and n^2 = O(n^(2.807 - 0.807)) -> Case 1: leaves dominate -> Theta(n^2.807); classical multiplication is the a = 8 twin at Theta(n^3). |
| 10 | **C** | Heapsort rearranges in place (O(1) auxiliary) with the build + extract bound Theta(n log n); merge sort needs Theta(n), quicksort is Theta(n^2) worst case, insertion sort is Theta(n^2). |

</details>
