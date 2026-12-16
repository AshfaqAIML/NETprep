# Chapter 2 - Searching, Sorting and Hashing

> Subject: Algorithms (Section 5 of the CS paper)
> Place in the textbook: Algorithms Volume, Chapter 2 of 6
> Covers the official topic: searching, sorting, hashing
> Prepared: 16 December 2026

Three everyday jobs of computing - find a value, put data in order, jump straight to a key - and three families of methods with three different complexity stories: halving, merging and hashing. This chapter builds all three into traceable, countable method.

How this chapter works: four lessons. Binary search with its invariant and its decision-tree lower bound first, then the three quadratic sorts traced by hand (bubble, selection, insertion - the exam's favourite counting items), then the three efficient sorts (merge, quick, heap) with the n log n comparison bound that rules them all, and finally hash tables: chaining, open addressing, probe sequences and the load-factor arithmetic.

Prerequisites: Chapter 1 (the notation, the three cases and the Master theorem are used throughout) and Programming and Data Structures Chapter 7 (the binary heap that powers both heap sort and priority queues). The exam habit for this chapter: every sort question is answered by TRACING on the given array - and every trace in this chapter was run by the project's checker before it was printed.

## Section 2.1 - Searching: Binary Search

On sorted data, one comparison removes half the candidates. Binary search is that sentence repeated until the target is found or the interval is empty - and its worst-case count is a ceiling of a logarithm, provably optimal.

**What it means:** maintain a candidate interval [lo, hi]; compare the middle element with the target; if equal, done; if the middle is smaller, the target can only be in the right half (lo = mid + 1); if larger, only the left half (hi = mid - 1). The invariant: if the target exists, it lies inside [lo, hi]. Each comparison at least halves the interval length (n -> n/2 + 1 at worst), so after k comparisons at most about n/2^k candidates remain: the worst case is ceil(log2(n+1)) comparisons.

**Why it is needed:** binary search is the canonical logarithmic algorithm - the recurrence T(n) = T(n/2) + 1 of Chapter 1 made visible. It is also optimal for searching by comparisons: a decision tree with n + 1 outcomes (n found positions plus absent) is a binary tree of height at least ceil(log2(n+1)) - no comparison-based search can do better. GATE asks the count, the invariant, the recursion and the optimality bound, all four.

**How it works:** (1) Preconditions matter: the array must be sorted - binary search on unsorted data silently returns nonsense. (2) mid = lo + (hi - lo) / 2 avoids the overflow bug of (lo + hi)/2. (3) Loop while lo <= hi; the +1/-1 updates guarantee progress (a stale mid causes infinite loops). (4) Count iterations for the worst case: k = ceil(log2(n+1)); for n = 8 that is 4, for n = 1000 it is 10, for n = 2^k elements it is k + 1 at worst.

**One array, three searches (n = 8):**

```text
ARRAY (sorted):
  idx: 0  1  2  3   4   5   6   7
  val: 3  7  11 19  25  31  43  47

SEARCH 43 (present):
  [0..7] mid=3 -> 19 < 43
  [4..7] mid=5 -> 31 < 43
  [6..7] mid=6 -> 43 FOUND
  -> 3 comparisons

SEARCH 47 (last element):
  [0..7] mid=3 -> 19 < 47
  [4..7] mid=5 -> 31 < 47
  [6..7] mid=6 -> 43 < 47
  [7..7] mid=7 -> 47 FOUND
  -> 4 comparisons (worst)

SEARCH 5 (absent):
  [0..7] mid=3 -> 19 > 5
  [0..2] mid=1 -> 7 > 5
  [0..0] mid=0 -> 3 < 5
  lo=1 > hi=0 -> ABSENT
  -> 3 comparisons

COUNTS
  worst case, n = 8:
  ceil(log2 9) = 4
  n = 1000 -> ceil(log2 1001)
            = 10
  n = 16  -> ceil(log2 17) = 5
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Binary search** | on sorted data: compare the middle element, discard half the interval, repeat - Theta(log n) worst-case comparisons, provably optimal. |
| **Invariant** | the property preserved by every step: 'if present, the target is within [lo, hi]' - every correct loop keeps it; every buggy loop breaks it. |
| **Decision tree** | the tree of all comparison sequences; n + 1 outcomes require height >= ceil(log2(n+1)) - the optimality proof of binary search. |
| **Halving recurrence** | T(n) = T(n/2) + 1 -> T(n) = Theta(log n): one comparison per halving, log2 n halvings. |
| **mid = lo + (hi-lo)/2** | the overflow-safe midpoint: (lo+hi)/2 can overflow for large indices - a classic code-level trap. |
| **Precondition** | a fact that must hold before an algorithm runs: sortedness for binary search - checking it is not the algorithm's job, honouring it is the caller's. |

**Simple example:** logic first - when a search question hands you n, the answer is a ceiling of log2; when it hands you an array, the answer is a trace.

**The optimality argument in four lines:**

```text
WHY NO SEARCH CAN BEAT
ceil(log2(n+1)) COMPARISONS

  every comparison-based
  search = a binary tree:
    internal node = comparison
    leaf = an answer
  answers needed: n "found
    at i" + 1 "absent"
    = n + 1 leaves

  a binary tree with L
  leaves has height
  >= ceil(log2 L)

  so height >=
  ceil(log2(n+1))

  n = 8: 9 outcomes,
  2^3 = 8 < 9 <= 16 = 2^4
  -> at least 4 - exactly
  what binary search uses
```

- Sortedness is a precondition, not an effect: binary search never sorts - on unsorted input it may miss an existing target (and that is the standard trick question).
- One comparison per level, log2(n) levels: for n = 10^6, at most 20 comparisons - a million-fold job becomes twenty steps.
- The same halving idea powers binary search on answers (is x >= target?) - 'find the first bad version', 'minimise the maximum' - GATE's harder applications reuse this exact loop.
- Interpolation search (estimating the position from key values) can beat log n on smooth data but degrades to O(n) - mention-only level, not in the official syllabus list.

**Solved example - the worst-case count for a million:** worked slowly, step by step.

1. Question: at most how many comparisons does binary search make on 1,000,000 sorted elements?
2. Formula: ceil(log2(n + 1)).
3. Compute: 2^19 = 524,288 < 1,000,001 <= 1,048,576 = 2^20.
4. So ceil(log2(1,000,001)) = 20.
5. Final answer: 20 comparisons - and 19 are not enough, because 2^19 outcomes cannot distinguish a million positions plus absent (checked by exact powers).

**Solved example - the rotated-array trap:** worked slowly, step by step.

1. Question: does binary search still work on [25, 31, 43, 47, 3, 7, 11, 19] (a sorted array rotated by 4)?
2. The precondition (globally sorted) is broken: searching 5 with the plain loop compares mid 47 > 5, sets hi = mid - 1 = 3, and never looks at where 5 could live.
3. Plain binary search can miss present elements on rotated input - the answer to the trick question is NO.
4. The repaired method compares the endpoints of the current interval to decide which half is sorted, then tests whether the target lies in the sorted half - same log n shape, one extra comparison per level.
5. Final answer: plain binary search fails; the rotated variant keeps Theta(log n) by first identifying the sorted half at each step.

**GATE-level points:** what the exam does with this topic.

- Count items: 'maximum comparisons for n = 16' -> 5; for n = 1024 -> 11 (k + 1 for 2^k elements).
- Trace items: a given 8-element array and target - the three probes and their comparisons, exactly the worked card above.
- Optimality items: 'the minimum number of comparisons to find an element among 4 sorted ones' -> 3 (= ceil(log2 5)), not 2 - the decision-tree bound, not the algorithm, decides.

**Common mistakes:** avoid these and half the wrong options die.

- Using (lo + hi)/2 in code discussions when the exam tests the overflow-safe form - know mid = lo + (hi - lo)/2 by name.
- Setting hi = mid instead of mid - 1 (or lo = mid instead of mid + 1) - intervals that never shrink produce infinite loops.
- Applying binary search to unsorted data 'to try' - without the precondition it is not an algorithm at all, just a wrong answer generator.
- Confusing the count for n versus n + 1 outcomes: present-only search needs ceil(log2 n) in some framings, the standard with-absent search needs ceil(log2(n+1)) - read which one the question asks.

> **Quick revision:** *Invariant: target in [lo, hi]; compare mid, take one half. Worst comparisons ceil(log2(n+1)): n=8 -> 4, n=16 -> 5, n=1000 -> 10, n=2^k -> k+1. Optimal by decision tree: n+1 outcomes need height ceil(log2(n+1)). Sortedness is a precondition. Overflow-safe mid = lo + (hi-lo)/2. Traces on [3,7,11,19,25,31,43,47]: 43 -> 3 probes, 47 -> 4, 5 (absent) -> 3.*

## Section 2.2 - The Quadratic Sorts: Bubble, Selection, Insertion

Three sorts, one complexity class Theta(n^2), three different personalities: bubble moves light elements up, selection minimises swaps, insertion is fast on nearly-sorted data. The exam does not ask whether they are quadratic - it asks for the exact counts, the traces and the properties.

**What it means:** bubble sort compares adjacent pairs and swaps them when out of order; after pass i the largest i elements are in final position at the end; with an early-exit flag a pass with zero swaps stops the sort (best case n - 1 comparisons on sorted input). Selection sort scans the unsorted region for its minimum and does one swap per pass - exactly n - 1 swaps in the worst case, the minimum possible data movement. Insertion sort takes the next element and slides it left into its place among the already-sorted prefix - n - 1 comparisons on sorted input, up to n(n-1)/2 shifts on reverse-sorted.

**Why it is needed:** these three sorts carry the exam's most countable questions: how many comparisons did this pass do, how many swaps for this input, which sort is stable, which one moves data least, which one wins on nearly-sorted input. They are also the base cases of real systems: insertion sort is the cutoff inside industrial merge sorts (small arrays), and Timsort (Python's sort) is merge sort with insertion runs - the 'toy' sorts survive inside the fast ones.

**How it works:** (1) Counts first: bubble does (n-1) + (n-2) + ... + 1 = n(n-1)/2 comparisons without the flag - 45 for n = 10; selection always does exactly n(n-1)/2 comparisons; insertion does between n - 1 and n(n-1)/2. (2) Stability: bubble and insertion are stable (adjacent or prefix-ordered moves preserve equal-key order); selection is NOT - one distant swap can jump an equal key over another. (3) Adaptivity: insertion sort's count falls as the input's disorder falls; the other two do not care (selection always pays full comparisons). (4) In-place: all three are O(1) auxiliary space.

**Three sorts on five elements, counted exactly:**

```text
BUBBLE on [5, 1, 4, 2, 8]
  pass 1: (5,1)(5,4)(5,2) swap;
          (5,8) ok
    -> [1, 4, 2, 5, 8]  3 swaps
  pass 2: (1,4) ok; (4,2) swap;
          (4,5) ok
    -> [1, 2, 4, 5, 8]  1 swap
  pass 3: 0 swaps -> STOP
  comparisons: 4 + 3 + 2 = 9
  (without the flag: 10
   = 5x4/2)

SELECTION on [29, 10, 14, 37, 13]
  pass 1: min 10, swap with 29
    -> [10, 29, 14, 37, 13]
  pass 2: min 13, swap with 29
    -> [10, 13, 14, 37, 29]
  pass 3: min 14 in place
  pass 4: min 29, swap with 37
    -> [10, 13, 14, 29, 37]
  comparisons: ALWAYS 10
  swaps: 3 (<= n - 1)

INSERTION on [12, 11, 13, 5, 6]
  11: 1 comparison, 1 shift
  13: 1 comparison, 0 shifts
  5 : 3 comparisons, 3 shifts
  6 : 4 comparisons, 3 shifts
  -> 9 comparisons, 7 shifts
  (sorted input: 4 = n - 1
   reverse-sorted: 10)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Bubble sort** | adjacent compare-and-swap passes; each pass fixes the largest remaining element at the end; stable; with the flag, Theta(n) best case. |
| **Selection sort** | scan the unsorted region for the minimum, swap it into place; exactly n(n-1)/2 comparisons always, at most n - 1 swaps; not stable. |
| **Insertion sort** | grow a sorted prefix, sliding each new element left into position; Theta(n) on sorted input; the standard cutoff sort inside bigger sorts; stable. |
| **Stability** | equal keys keep their input order - required when a later pass sorts by another key (sort by name, then by department: the second sort must be stable). |
| **Adaptive sort** | running time improves when the input is already partly ordered - insertion sort is the standard example. |
| **Inversions** | pairs (i, j) with i < j and a[i] > a[j]: the exact disorder measure; insertion sort does one shift per inversion - its full theory. |

**Simple example:** logic first - match the requirement to the sort: fewest swaps -> selection; nearly-sorted input -> insertion; teaching adjacent-swap logic -> bubble.

**Why selection is not stable (one picture):**

```text
INPUT (equal keys tagged):
  [2a, 2b, 1]

selection, pass 1:
  minimum 1 sits at
  index 2
  swap a[0] <-> a[2]:

  [1, 2b, 2a]

  2a now FOLLOWS 2b -
  equal keys reversed:
  stability broken

INSERTION on the same:
  [2a] prefix; insert
  2b: not less than 2a
  -> stays behind it
  insert 1: slides left
  -> [1, 2a, 2b]
  equal keys intact:
  STABLE

THE EXAM ANGLE
  "which of these sorts
  is stable?"
  bubble, insertion,
  merge: yes
  selection, quick,
  heap: no
```

- n(n-1)/2 for n = 10 is 45 - the single most repeated sort arithmetic in the exam; also 55 for n = 11, 15 for n = 6.
- Selection sort's comparisons are input-independent: 45 for n = 10 whether the array is sorted, random or reversed.
- Insertion sort is the adaptive one: its comparisons = n - 1 + (number of inversions) - sorted input pays n - 1, reverse pays n(n-1)/2.
- All three are in-place (O(1) extra); none beats Theta(n^2) worst case - that wall is the lower bound's job, Section 2.3.

**Solved example - the swap-minimising sort:** worked slowly, step by step.

1. Question: an array of large records must be sorted with the fewest possible data moves; comparisons are cheap. Which quadratic sort?
2. Bubble sort swaps adjacent pairs: up to n(n-1)/2 moves - each swap fixes at most one inversion.
3. Selection sort performs at most n - 1 swaps regardless of disorder - each element moves once into final place.
4. Insertion sort shifts once per inversion - as bad as bubble on reversed data.
5. Final answer: selection sort, with at most n - 1 swaps (exactly n - 1 when every pass's minimum sits off-place); the price is the fixed n(n-1)/2 comparisons - movement is the optimised resource.

**Solved example - counting insertion's work on one array:** worked slowly, step by step.

1. Question: how many comparisons and shifts does insertion sort make on [12, 11, 13, 5, 6]?
2. Insert 11: compare with 12, shift it - 1 comparison, 1 shift.
3. Insert 13: compare with 12 (prefix already in order) - 1 comparison, 0 shifts.
4. Insert 5: compare with 13, 12, 11 - 3 comparisons, 3 shifts.
5. Insert 6: compare with 13, 12, 11, 5 - 4 comparisons, 3 shifts (6 stops after 5).
6. Final answer: 9 comparisons and 7 shifts (every count re-verified by simulation in the checker).

**GATE-level points:** what the exam does with this topic.

- Count batteries: 'bubble sort comparisons on n = 10 without early exit' -> 45; 'with early exit on sorted input' -> 9; 'selection sort comparisons on n = 10' -> 45 (input-independent).
- Property-matching: stable + O(1) space + adaptive -> insertion; minimum swaps -> selection; passes equal to the largest displacement -> bubble.
- Trap items: 'selection sort is stable' (false - the distant-swap picture), 'insertion sort is always Theta(n^2)' (false - sorted input is Theta(n)).

**Common mistakes:** avoid these and half the wrong options die.

- Believing bubble's best case is 0 comparisons - one full pass without swaps is needed to PROVE sortedness: n - 1 comparisons.
- Giving selection sort credit for adaptivity - its comparison count never drops; only its (already minimal) swaps vary.
- Calling selection sort stable - the [2a, 2b, 1] counterexample is the whole refutation.
- Forgetting that insertion comparisons = shifts + 1 per element (the final comparison fails) - off-by-one counts fail the exam question.

> **Quick revision:** *Bubble: adjacent swaps, 45 comparisons for n=10 (no flag), 9 with early exit on sorted [5,1,4,2,8] trace; stable. Selection: always n(n-1)/2 comparisons, <= n-1 swaps, unstable. Insertion: comparisons = n-1 + inversions; [12,11,13,5,6] -> 9 comparisons, 7 shifts; stable, adaptive, O(1) space. n(n-1)/2: 15, 45, 55 for n = 6, 10, 11.*

## Section 2.3 - The Efficient Sorts and the Comparison Lower Bound

Merge, quick and heap - three sorts that beat n^2 by exploiting structure: divide-and-conquer merging, partitioning, and the heap property. All three are Θ(n log n) in typical or worst time; the comparison model itself cannot beat n log n, and that bound is an exam regular.

**What it means:** merge sort splits, sorts both halves recursively, and merges in linear time: T(n) = 2T(n/2) + Theta(n) -> Theta(n log n) in EVERY case, with worst-case comparisons exactly n log2 n - n + 1 for n a power of two (17 for n = 8); it is stable but needs Theta(n) extra space. Quick sort partitions around a pivot (elements smaller left, larger right) and recurses on both sides: average Theta(n log n) (about 1.39 n log2 n comparisons), worst Theta(n^2) on adversarial pivots (sorted input with an end pivot), in-place with O(log n) average stack, not stable. Heap sort builds a max-heap in Theta(n) then repeatedly swaps the root out and repairs: worst-case Theta(n log n) with O(1) extra space, not stable, not adaptive.

**Why it is needed:** these three cover the design space the exam tests: guaranteed n log n + stability (merge), practical speed + in-place (quick), guaranteed n log n + O(1) space (heap). And the information-theoretic bound closes the story: any comparison sort needs at least ceil(log2(n!)) comparisons in the worst case, which is Theta(n log n) - so merge sort's 17-for-8 is essentially optimal (the bound says 16). Choosing among them is always a trade-off question, and GATE asks the trade-off.

**How it works:** (1) Merge: the merge of two sorted halves of total length n costs at most n - 1 comparisons; log2 n levels give the n log n - n + 1 worst case for powers of two. (2) Partition (Lomuto): pivot at the end; walk j; keep a boundary i such that everything left of i is below the pivot; swap in-place; end with the pivot at its final index i + 1. (3) Build-heap: heapify from the last internal node down to the root - Theta(n) total (most nodes sit near the bottom where repair is cheap); each of the n - 1 extractions pays at most 2 x floor(log2 n) comparisons. (4) Lower bound: n! possible input orders; a comparison sort's execution is a binary decision tree; distinguishing n! outcomes needs height >= log2(n!) = Theta(n log n) (Stirling). For n = 4: ceil(log2 24) = 5.

**The lower bound and the three guarantees:**

```text
COMPARISON-SORT LOWER BOUND
  n! input orders to
  distinguish; each
  comparison splits the
  remaining orders into
  two classes
  -> any decision tree
     has >= n! leaves
  -> height >=
     ceil(log2(n!))
  n=3: log2 6 = 2.58 -> 3
  n=4: log2 24 = 4.58 -> 5
  n=8: log2 40320
     = 15.30 -> 16
  and log2(n!) =
  Theta(n log n)
  (Stirling:
   n! ~ (n/e)^n)

THE THREE SORTS
  merge : every case
          n log n;
          worst comps
          n=8 -> 17;
          stable; O(n) space
  quick : average
          ~1.39 n log2 n;
          worst n^2
          (sorted input,
           end pivot);
          in-place; unstable
  heap  : worst
          n log n, O(1)
          space; build-heap
          Theta(n);
          unstable

  1.39 x 8 x 3 = 33
  (average quick,
   n = 8)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Merge sort** | split, recursively sort, merge; Theta(n log n) every case; stable; Theta(n) extra space; worst-case comparisons n log2 n - n + 1 for n = 2^k. |
| **Quick sort** | partition around a pivot, recurse on both sides; average Theta(n log n), worst Theta(n^2); in-place; not stable; the cache-friendly one. |
| **Partition (Lomuto)** | pivot at the end; maintain boundary i (all below pivot); after the walk swap the pivot to i + 1 - its FINAL sorted position. |
| **Build-heap** | heapify internal nodes from bottom-right to root in Theta(n) total - cheaper than n insertions (O(n log n)) by the level-count arithmetic. |
| **Comparison lower bound** | ceil(log2(n!)) = Theta(n log n) comparisons needed in the worst case by ANY comparison sort - the wall behind all three sorts. |
| **Heap sort** | build a max-heap, then swap the max out n - 1 times, repairing with bubble-down: Theta(n log n) guaranteed, O(1) space, not stable. |

**Simple example:** logic first - when a question fixes a property (stability, worst-case time, space), exactly one of the three survives; memorise the property table, not the code.

**Lomuto partition, traced (pivot = 70):**

```text
ARRAY: [10, 80, 30, 90, 40, 50, 70]
        i = -1 (boundary: nothing
                below pivot yet)

j = 0: 10 < 70 -> i=0,
       swap a[0],a[0] (no-op)
j = 1: 80 >= 70 -> nothing
j = 2: 30 < 70 -> i=1,
       swap a[1],a[2]
     -> [10, 30, 80, 90,
         40, 50, 70]
j = 3: 90 >= 70 -> nothing
j = 4: 40 < 70 -> i=2,
       swap a[2],a[4]
     -> [10, 30, 40, 90,
         80, 50, 70]
j = 5: 50 < 70 -> i=3,
       swap a[3],a[5]
     -> [10, 30, 40, 50,
         80, 90, 70]
end:  swap a[4],a[6]
     -> [10, 30, 40, 50,
         70, 90, 80]

PIVOT 70 lands at index 4
- its FINAL position:
  4 elements below it
  (10, 30, 40, 50),
  2 above (90, 80)
```

- Merge sort's comparisons for n = 2^k are exactly n log2 n - n + 1 in the worst case: 17 for n = 8, 5 for n = 4 - one above the information bound's 16 and 4.
- Quick sort's worst case is sorted or reverse-sorted input with an end pivot: T(n) = T(n-1) + n - 1 -> n(n-1)/2 comparisons; random or median-of-three pivots make this astronomically unlikely.
- Heap sort on [4, 10, 3, 5, 1]: build-heap gives [10, 5, 3, 4, 1] in 6 comparisons; the four extractions use 3, 2, 1, 0 - 12 comparisons total for the whole sort (simulated in the checker).
- n log2 n for n = 1000 is about 9966 - merge sort's comparisons at a million elements are about 2 x 10^7, versus 5 x 10^11 for insertion sort: the n log n wall is the whole subject.

**Solved example - merge sort's exact worst case:** worked slowly, step by step.

1. Question: how many comparisons does merge sort make in the worst case on 8 elements?
2. Structure: 3 levels of merging - four 2-merges, two 4-merges, one 8-merge.
3. A merge of two sorted lists of total length m needs at most m - 1 comparisons (one list empties, the rest copies free).
4. Worst-case totals: four 2-merges at most 4 x 1 = 4; two 4-merges at most 2 x 3 = 6; the final 8-merge at most 7 - total 17.
5. Final answer: 17 = 8 log2 8 - 8 + 1, matching the closed form n log2 n - n + 1 for powers of two - and the absolute minimum any comparison sort needs is ceil(log2 8!) = 16 (both bounds machine-checked).

**Solved example - choosing under three constraints:** worked slowly, step by step.

1. Question: stable, Theta(n log n) guaranteed, on a memory-tight device - which sort?
2. Stability eliminates heap sort (the distant swaps break equal-key order).
3. Memory eliminates merge sort (its Theta(n) buffer is exactly what the device lacks).
4. Quick sort fails the guarantee: its worst case is Theta(n^2), and 'guaranteed' is in the question.
5. Final answer: the constraints CONFLICT - no standard sort offers all three; the exam's answer is to state the trade-off: quicksort with random pivots for expected n log n and tiny stack, or merge sort if the n-buffer is affordable - recognising the impossibility IS the tested skill.

**GATE-level points:** what the exam does with this topic.

- Lower-bound items: 'minimum comparisons to sort 4 elements' -> 5 = ceil(log2 24); 'can any comparison sort guarantee 3n comparisons' -> no: log2(n!) = Theta(n log n) beats it for large n.
- Partition items: the traced array, pivot at a named index, 'how many elements end up left of the pivot' - the Lomuto trace above is the template.
- Trade-off items: worst-case n log n + O(1) space -> heap; stability + every-case n log n -> merge; average-speed + in-place -> quick.

**Common mistakes:** avoid these and half the wrong options die.

- Calling quicksort 'always n log n' - the Theta(n^2) worst case on sorted input with an end pivot is a standard question.
- Counting build-heap as O(n log n) - bottom-up heapify is Theta(n); only n successive insertions would cost O(n log n).
- Believing merge sort is in-place - its merge buffer is Theta(n), the property heap sort uniquely owns among the three.
- Quoting the lower bound as n log n exactly - it is ceil(log2(n!)): 5 for n = 4, 16 for n = 8; the n log n form is asymptotic, the exam wants the ceiling.

> **Quick revision:** *Merge: every case Theta(n log n), worst comps n log2 n - n + 1 (n=8 -> 17), stable, O(n) space. Quick: Lomuto trace [10,80,30,90,40,50,70] pivot 70 -> index 4, [10,30,40,50,70,90,80]; worst n(n-1)/2 on sorted + end pivot; ~1.39 n log2 n average; in-place; unstable. Heap: build Theta(n) ([4,10,3,5,1] -> [10,5,3,4,1], 6 comps; full sort 12 comps), n log n worst, O(1) space. Lower bound ceil(log2 n!): n=3 -> 3, n=4 -> 5, n=8 -> 16 = Theta(n log n).*

## Section 2.4 - Hashing: the Search That Skips the Comparison

Sorting then searching still pays a log. Hashing drops the log entirely: compute the key's address arithmetically, handle the collisions that equal addresses create, and searching becomes O(1) expected - the load factor, not n, is the cost driver.

**What it means:** a hash function h maps keys to table slots 0..m-1 (division method: h(k) = k mod m, with m prime to spread patterns). Load factor alpha = n/m (n keys, m slots). Separate chaining: slot i holds a linked list of the keys mapped there; expected probes for an unsuccessful search = 1 + alpha, for a successful search about 1 + alpha/2 (the average list scanned is half of alpha). Open addressing: all keys live in the table itself; on collision, probe onward - linear probing (h+1, h+2, ... - suffers primary clustering), quadratic probing (h+1, h+4, h+9, ... - secondary clustering), double hashing (h + i x h2(k), i = 1, 2, ... - the quality approach); expected unsuccessful probes under uniform hashing are about (1/2)(1 + 1/(1-alpha)^2) for linear and (1/2)(1 + 1/(1-alpha)) for double hashing - both explode as alpha -> 1.

**Why it is needed:** hash tables back symbol tables in compilers, dictionaries in languages, database indexes and caches - whenever 'find by key' must be effectively constant. GATE asks exactly three things: the slot of a key (arithmetic), the table state after an insertion sequence (traces with collisions), and the expected probe counts (the load-factor formulas). No comparison-sort bound applies here - hashing is outside the comparison model entirely.

**How it works:** (1) Compute slots: 15 mod 7 = 1, 11 mod 7 = 4, 27 mod 7 = 6, 8 mod 7 = 1 (collision with 15), 22 mod 7 = 1 (collision with both). (2) Chaining resolves by lists; open addressing by probing: in linear probing with m = 7, key 8 probes slots 1, 2 -> lands in 2; key 22 probes 1, 2, 3 -> lands in 3. (3) Alpha arithmetic: m = 7, n = 5 -> alpha = 0.714; unsuccessful chaining search = 1 + 0.714 = 1.714; successful about 1.36. (4) Deletion in open addressing needs tombstones (a deleted slot cannot just be emptied - it would break later probe chains); chaining deletes freely.

**One key set, two organisations (m = 7, h = k mod 7):**

```text
KEYS: 15, 11, 27, 8, 22
h:  15->1  11->4  27->6
    8 ->1  22->1

SEPARATE CHAINING
  slot 1: 15 -> 8 -> 22
  slot 4: 11
  slot 6: 27
  (others empty)

  search 22 (present):
    slot 1, scan 15, 8,
    then 22 -> 3 probes
  search 29 (absent):
    29 mod 7 = 1, scan
    the whole chain
    15, 8, 22 -> 3 probes

OPEN ADDRESSING,
LINEAR PROBING
  15 -> slot 1
  11 -> slot 4
  27 -> slot 6
  8  -> 1 busy -> 2
  22 -> 1, 2 busy -> 3

  table: [_|15| 8|22|11|_ |27]

  search 22: probes
    1 (15), 2 (8), 3 (22)
    -> 3 probes
  search 12 (12 mod 7
    = 5): slot 5 empty
    -> 1 probe, miss

alpha = 5/7 = 0.714
  chaining miss:
    1 + alpha = 1.71
  chaining hit:
    ~1 + alpha/2 = 1.36
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Hash function / division method** | h(k) = k mod m with m prime (avoid powers of two when keys share low-bit patterns) - arithmetic replaces comparison. |
| **Load factor (alpha)** | n/m: keys per slot; the ONLY driver of expected search cost - alpha = 0.5, 0.9, 0.95 anchor every formula. |
| **Separate chaining** | each slot holds a linked list; expected unsuccessful search 1 + alpha probes, successful about 1 + alpha/2; deletion is easy. |
| **Open addressing** | all entries in the table; collisions probe onward; needs alpha <= 1; deletion requires tombstones. |
| **Linear / quadratic probing** | slots h + i, h + 2i, ... (primary clustering: runs of occupied slots grow) versus h + i^2, i = 1, 2, ... (musters secondary clustering; may miss slots unless m prime and alpha < 1/2). |
| **Double hashing** | h + i x h2(k) with h2 coprime to m: probe sequences spread by key; expected miss ~ (1/2)(1 + 1/(1-alpha)) - the near-uniform ideal. |

**Simple example:** logic first - hash questions are arithmetic questions: mod first, collision policy second, count probes third; the load factor prices the average.

**The clustering explosion (expected probes, unsuccessful):**

```text
ALPHA   LINEAR      DOUBLE
        1/2(1+1/(1-a)^2)  1/2(1+1/(1-a))
0.10    1.12        1.06
0.50    2.50        1.50
0.75    8.50        2.50
0.90   50.50        5.50
0.95  200.50       10.50

  at alpha = 0.9 linear
  probing costs ~10x
  double hashing:
  CLUSTERS - runs of
  consecutive full
  slots - are what
  long probes traverse,
  and linear probing
  manufactures them:
  every collision
  extends a run.

CHAINING (for scale)
  miss = 1 + alpha:
  0.5 -> 1.5
  0.9 -> 1.9
  (chaining tolerates
   alpha > 1; open
   addressing cannot
   exceed 1)
```

- Same keys, same m: chaining and open addressing disagree about addresses after collisions - always trace the policy, never assume the slot.
- Open addressing degrades catastrophically near alpha = 1 (linear: 50.5 expected probes at 0.9, 200.5 at 0.95); resizing at about 0.7 keeps it constant-time in practice.
- Quadratic probing can fail to find an empty slot even when one exists, unless m is prime and alpha < 1/2 - the classic 'why prime m' question.
- Deletion: chaining removes an element in O(1 + list length); open addressing must leave a tombstone (DELETED marker) so later probes continue past it - lazy deletion.

**Solved example - the full linear-probing trace:** worked slowly, step by step.

1. Question: insert 15, 11, 27, 8, 22 into an open-addressed table of size 7 with h(k) = k mod 7 and linear probing. Where does each key land?
2. 15 mod 7 = 1 -> slot 1 is empty -> 15 sits at 1.
3. 11 mod 7 = 4 -> empty -> 4. 27 mod 7 = 6 -> empty -> 6.
4. 8 mod 7 = 1 -> occupied by 15 -> probe 2 (empty) -> 8 sits at 2.
5. 22 mod 7 = 1 -> occupied -> probe 2 (8) -> probe 3 (empty) -> 22 sits at 3.
6. Final answer: table [_, 15, 8, 22, 11, _, 27]; searching 22 takes 3 probes (slots 1, 2, 3) - every state re-verified by simulation.

**Solved example - pricing the average search:** worked slowly, step by step.

1. Question: 350 keys in a chained table of 500 slots - expected probes for an unsuccessful and a successful search?
2. Load factor: alpha = 350/500 = 0.7.
3. Unsuccessful: 1 + alpha = 1.7 probes (compute the slot, scan a whole average list of 0.7).
4. Successful: about 1 + alpha/2 = 1.35 (the found key sits, on average, halfway along its list).
5. Final answer: 1.7 and about 1.35 - both constants, independent of n itself: that is the hash table's whole promise (formulas and arithmetic machine-checked).

**GATE-level points:** what the exam does with this topic.

- Slot-arithmetic items: h(k) = k mod m on given keys - 15, 8, 22 all collide at 1 for m = 7: the designed collision set.
- Trace items: the insertion sequence under linear or quadratic probing - exactly the card's [_, 15, 8, 22, 11, _, 27] pattern; count the probes for a named key.
- Formula items: expected unsuccessful probes at alpha = 0.5 for linear probing (2.5) or double hashing (1.5); chaining successful at alpha = 0.9 (1.45).

**Common mistakes:** avoid these and half the wrong options die.

- Mixing the policies mid-trace: chaining has no probing, open addressing has no lists - pick from the question's first sentence.
- Forgetting alpha <= 1 is a hard constraint for open addressing (it is a table, not lists) while chaining happily runs at alpha > 1.
- Emptying a slot on open-addressed deletion - the probe chains of later keys break; tombstones are mandatory.
- Using h(k) = k mod 2^k with structured keys (all even, say) - patterns survive; prime m is the standard defence and the standard exam answer.

> **Quick revision:** *h(k) = k mod m (m prime), alpha = n/m. Keys 15, 11, 27, 8, 22 (m=7): slots 1, 4, 6, 1, 1. Chaining: slot 1 list 15->8->22; miss 1+alpha, hit ~1+alpha/2 (alpha=0.714 -> 1.71, 1.36). Linear probing: 8->2, 22->3; table [_,15,8,22,11,_,27]; miss ~ 1/2(1+1/(1-a)^2): 0.5 -> 2.5, 0.9 -> 50.5. Double hashing miss ~ 1/2(1+1/(1-a)): 0.9 -> 5.5. Deletion: tombstones in open addressing; free in chaining.*

## Chapter 2 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Binary search** | on sorted data: compare the middle element, discard half the interval, repeat - Theta(log n) worst-case comparisons, provably optimal. |
| **Invariant** | the property preserved by every step: 'if present, the target is within [lo, hi]' - every correct loop keeps it; every buggy loop breaks it. |
| **Decision tree** | the tree of all comparison sequences; n + 1 outcomes require height >= ceil(log2(n+1)) - the optimality proof of binary search. |
| **Halving recurrence** | T(n) = T(n/2) + 1 -> T(n) = Theta(log n): one comparison per halving, log2 n halvings. |
| **mid = lo + (hi-lo)/2** | the overflow-safe midpoint: (lo+hi)/2 can overflow for large indices - a classic code-level trap. |
| **Precondition** | a fact that must hold before an algorithm runs: sortedness for binary search - checking it is not the algorithm's job, honouring it is the caller's. |
| **Bubble sort** | adjacent compare-and-swap passes; each pass fixes the largest remaining element at the end; stable; with the flag, Theta(n) best case. |
| **Selection sort** | scan the unsorted region for the minimum, swap it into place; exactly n(n-1)/2 comparisons always, at most n - 1 swaps; not stable. |
| **Insertion sort** | grow a sorted prefix, sliding each new element left into position; Theta(n) on sorted input; the standard cutoff sort inside bigger sorts; stable. |
| **Stability** | equal keys keep their input order - required when a later pass sorts by another key (sort by name, then by department: the second sort must be stable). |
| **Adaptive sort** | running time improves when the input is already partly ordered - insertion sort is the standard example. |
| **Inversions** | pairs (i, j) with i < j and a[i] > a[j]: the exact disorder measure; insertion sort does one shift per inversion - its full theory. |
| **Merge sort** | split, recursively sort, merge; Theta(n log n) every case; stable; Theta(n) extra space; worst-case comparisons n log2 n - n + 1 for n = 2^k. |
| **Quick sort** | partition around a pivot, recurse on both sides; average Theta(n log n), worst Theta(n^2); in-place; not stable; the cache-friendly one. |
| **Partition (Lomuto)** | pivot at the end; maintain boundary i (all below pivot); after the walk swap the pivot to i + 1 - its FINAL sorted position. |
| **Build-heap** | heapify internal nodes from bottom-right to root in Theta(n) total - cheaper than n insertions (O(n log n)) by the level-count arithmetic. |
| **Comparison lower bound** | ceil(log2(n!)) = Theta(n log n) comparisons needed in the worst case by ANY comparison sort - the wall behind all three sorts. |
| **Heap sort** | build a max-heap, then swap the max out n - 1 times, repairing with bubble-down: Theta(n log n) guaranteed, O(1) space, not stable. |
| **Hash function / division method** | h(k) = k mod m with m prime (avoid powers of two when keys share low-bit patterns) - arithmetic replaces comparison. |
| **Load factor (alpha)** | n/m: keys per slot; the ONLY driver of expected search cost - alpha = 0.5, 0.9, 0.95 anchor every formula. |
| **Separate chaining** | each slot holds a linked list; expected unsuccessful search 1 + alpha probes, successful about 1 + alpha/2; deletion is easy. |
| **Open addressing** | all entries in the table; collisions probe onward; needs alpha <= 1; deletion requires tombstones. |
| **Linear / quadratic probing** | slots h + i, h + 2i, ... (primary clustering: runs of occupied slots grow) versus h + i^2, i = 1, 2, ... (musters secondary clustering; may miss slots unless m prime and alpha < 1/2). |
| **Double hashing** | h + i x h2(k) with h2 coprime to m: probe sequences spread by key; expected miss ~ (1/2)(1 + 1/(1-alpha)) - the near-uniform ideal. |
| **Hash table** | an array addressed by h(key) rather than by position: expected O(1) search at load factor alpha < 1 (open addressing) or any alpha (chaining). |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Binary search count** | worst case ceil(log2(n+1)) comparisons: n = 8 -> 4, n = 16 -> 5, n = 1000 -> 10, n = 2^k -> k + 1; optimal by the decision-tree bound. |
| **Quadratic-sort arithmetic** | comparisons n(n-1)/2: 15 for n = 6, 45 for n = 10; insertion = n - 1 + inversions; selection always n(n-1)/2 comparisons, <= n - 1 swaps. |
| **Merge sort worst case** | n log2 n - n + 1 comparisons for n = 2^k: 5 for n = 4, 17 for n = 8; the general lower bound is ceil(log2(n!)): 5 for n = 4, 16 for n = 8. |
| **Quick sort** | average about 1.39 n log2 n comparisons; worst n(n-1)/2 (sorted input, end pivot); Lomuto on [10,80,30,90,40,50,70] pivot 70 -> index 4. |
| **Heap sort** | build-heap Theta(n); n - 1 extractions at O(log n); on [4,10,3,5,1]: build -> [10,5,3,4,1] (6 comparisons), whole sort 12 comparisons. |
| **Chaining expectations** | unsuccessful 1 + alpha; successful about 1 + alpha/2; alpha = 5/7 -> 1.71 and 1.36 probes. |
| **Open addressing** | linear unsuccessful ~ (1/2)(1 + 1/(1-alpha)^2): 2.5 at 0.5, 50.5 at 0.9; double hashing ~ (1/2)(1 + 1/(1-alpha)): 1.5 at 0.5, 5.5 at 0.9; alpha < 1 mandatory. |
| **The probe trace** | m = 7, h = k mod 7, keys 15, 11, 27, 8, 22: linear probing -> [_, 15, 8, 22, 11, _, 27]; 8 lands at 2 (two probes), 22 at 3 (three probes). |

### Important concepts

- Sortedness turns search into halving; the decision tree makes log2(n+1) both achieved and optimal.
- The three quadratic sorts trade adaptivity (insertion), minimum movement (selection) and simplicity (bubble) - all three in-place, only bubble and insertion stable.
- Merge (stable, every-case n log n, O(n) space), quick (fast average, in-place, n^2 worst), heap (guaranteed n log n, O(1) space): the choice is a property table, not a speed contest.
- The comparison lower bound ceil(log2 n!) = Theta(n log n) ends the search for a faster comparison sort; hashing leaves the comparison model to reach O(1) expected.
- The load factor, not the table size, prices hashing; clustering is the enemy that linear probing feeds and double hashing starves.
- Deletion semantics differ by organisation: lists unlink freely; open addressing must tombstone to keep probe chains alive.

### Common mistakes

- Using (lo + hi)/2 in code discussions when the exam tests the overflow-safe form - know mid = lo + (hi - lo)/2 by name.
- Setting hi = mid instead of mid - 1 (or lo = mid instead of mid + 1) - intervals that never shrink produce infinite loops.
- Applying binary search to unsorted data 'to try' - without the precondition it is not an algorithm at all, just a wrong answer generator.
- Confusing the count for n versus n + 1 outcomes: present-only search needs ceil(log2 n) in some framings, the standard with-absent search needs ceil(log2(n+1)) - read which one the question asks.
- Believing bubble's best case is 0 comparisons - one full pass without swaps is needed to PROVE sortedness: n - 1 comparisons.
- Giving selection sort credit for adaptivity - its comparison count never drops; only its (already minimal) swaps vary.
- Calling selection sort stable - the [2a, 2b, 1] counterexample is the whole refutation.
- Forgetting that insertion comparisons = shifts + 1 per element (the final comparison fails) - off-by-one counts fail the exam question.
- Calling quicksort 'always n log n' - the Theta(n^2) worst case on sorted input with an end pivot is a standard question.
- Counting build-heap as O(n log n) - bottom-up heapify is Theta(n); only n successive insertions would cost O(n log n).
- Believing merge sort is in-place - its merge buffer is Theta(n), the property heap sort uniquely owns among the three.
- Quoting the lower bound as n log n exactly - it is ceil(log2(n!)): 5 for n = 4, 16 for n = 8; the n log n form is asymptotic, the exam wants the ceiling.
- Mixing the policies mid-trace: chaining has no probing, open addressing has no lists - pick from the question's first sentence.
- Forgetting alpha <= 1 is a hard constraint for open addressing (it is a table, not lists) while chaining happily runs at alpha > 1.
- Emptying a slot on open-addressed deletion - the probe chains of later keys break; tombstones are mandatory.
- Using h(k) = k mod 2^k with structured keys (all even, say) - patterns survive; prime m is the standard defence and the standard exam answer.
- Treating hash-table search as O(1) without the load-factor condition - the guarantee is expected, at bounded alpha, under simple-uniform-hashing assumptions.

### GATE examination notes

- The official topic 'searching, sorting, hashing' maps onto this chapter; the six sorts named in the official syllabus (selection, bubble, insertion, merge, quick, heap) are all traced here.
- Every trace, count and expectation in this chapter was verified by exact simulation or computation in the project's checker (verify_algo.py).
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) The maximum number of comparisons needed by binary search on 16 sorted elements is:

- (A) 4
- (B) 5
- (C) 8
- (D) 16

**Q2.** (E) Which sorting algorithm is stable and runs in Theta(n log n) in the worst case?

- (A) heap sort
- (B) quick sort
- (C) merge sort
- (D) selection sort

**Q3.** (M) Bubble sort (without early exit) on 10 elements makes how many comparisons?

- (A) 10
- (B) 45
- (C) 55
- (D) 100

**Q4.** (M) Insertion sort on [12, 11, 13, 5, 6] performs how many element shifts?

- (A) 6
- (B) 7
- (C) 9
- (D) 10

**Q5.** (M) The minimum number of comparisons any comparison-based sort needs to sort 4 elements is:

- (A) 4
- (B) 5
- (C) 6
- (D) 3

**Q6.** (M) In the worst case, merge sort on 8 elements makes how many comparisons?

- (A) 16
- (B) 17
- (C) 24
- (D) 12

**Q7.** (M) Keys 15, 11, 27, 8, 22 are hashed with h(k) = k mod 7 into a chained table. An unsuccessful search for 29 examines how many keys?

- (A) 0
- (B) 1
- (C) 3
- (D) 5

**Q8.** (H) The same keys inserted with linear probing into an open-addressed table of size 7: where does 22 finally land?

- (A) slot 1
- (B) slot 2
- (C) slot 3
- (D) slot 4

**Q9.** (H) With load factor alpha = 0.9, the expected number of probes for an unsuccessful search under linear probing (uniform hashing model) is about:

- (A) 1.9
- (B) 5.5
- (C) 10.5
- (D) 50.5

**Q10.** (H) Lomuto partitioning [10, 80, 30, 90, 40, 50, 70] with the last element as pivot places the pivot at final index:

- (A) 3
- (B) 4
- (C) 5
- (D) 6

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | ceil(log2(16+1)) = ceil(4.09) = 5: 16 found-positions plus one absent outcome need 5 binary decisions. |
| 2 | **C** | Merge sort: every case n log n, and merging preserves the order of equal keys; heap and quick are unstable, selection is Theta(n^2). |
| 3 | **B** | 9 + 8 + ... + 1 = 10 x 9/2 = 45 - the arithmetic-series total for n = 10. |
| 4 | **B** | 11 shifts 1, 13 shifts 0, 5 shifts 3, 6 shifts 3 - total 7 shifts (with 9 comparisons). |
| 5 | **B** | ceil(log2 4!) = ceil(log2 24) = ceil(4.58) = 5 - the decision-tree bound; 5-comparison networks exist, so it is achieved. |
| 6 | **B** | n log2 n - n + 1 = 8 x 3 - 8 + 1 = 17: four 1-merges, two 3-merges, one 7-merge at worst. |
| 7 | **C** | 29 mod 7 = 1, and slot 1's chain is 15 -> 8 -> 22: all three are examined before the miss is declared. |
| 8 | **C** | 22 mod 7 = 1; slots 1 (15) and 2 (8) are occupied, so 22 probes to slot 3 - three probes in total. |
| 9 | **D** | (1/2)(1 + 1/(1-0.9)^2) = (1/2)(1 + 100) = 50.5 - clustering makes near-full linear-probed tables crawl; double hashing would cost about 5.5. |
| 10 | **B** | Elements below 70 are 10, 30, 40, 50 - four of them, so the pivot lands at index 4, giving [10, 30, 40, 50, 70, 90, 80]. |

</details>
