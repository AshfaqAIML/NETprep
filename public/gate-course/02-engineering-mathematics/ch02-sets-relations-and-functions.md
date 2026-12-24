# Chapter 2 - Sets, Relations, Functions, Partial Orders and Lattices

> Subject: Engineering Mathematics (Section 1 of the CS paper)
> Place in the textbook: Engineering Mathematics Volume, Chapter 2 of 8
> Covers the official topic: sets; relations; functions; partial orders; lattices
> Prepared: 16 December 2026

This chapter is the mathematics of organised collections: sets gather items, relations connect them, functions map them, partial orders rank them, and lattices are the ordered structures where every pair has a clean join and meet. Four-fifths of discrete-mathematics GATE questions live here.

How this chapter works: four lessons. Sets and their counting rules first (every later count depends on them), then relations and their four defining properties, then partial orders, Hasse diagrams and lattices, and finally functions and the pigeonhole principle.

Prerequisites: Chapter 1's logic (the properties below are stated as logical formulas). Keep a pencil ready: every structure in this chapter is drawn as a small box-and-arrow picture, and the picture answers questions faster than the symbols.

## Section 2.1 - Sets and Set Operations

A set is a collection with no order and no repeats. The whole chapter's arithmetic rests on four counting rules: the power-set rule, the product rule, the subset rule, and inclusion-exclusion.

**What it means:** A is a subset of B when every element of A is in B. The power set P(A) is the set of ALL subsets of A; a set with n elements has exactly 2^n subsets. The Cartesian product A x B collects all ordered pairs (a, b), |A x B| = |A| x |B|. Union, intersection and difference combine sets, and inclusion-exclusion counts unions without double counting.

**Why it is needed:** 'How many subsets / relations / functions / antichains' questions are all power-set or product-rule questions in costume - and three-set inclusion-exclusion is a recurring 2-mark item.

**How it works:** (1) Power set: each element is either IN or OUT of a subset - n binary choices, 2^n subsets, and P of the empty set is the one-element set containing the empty set. (2) Inclusion-exclusion for two sets: |A OR B| = |A| + |B| - |A AND B|; for three sets subtract the pairwise overlaps and add back the triple. (3) The subset count by size: n choose k subsets of size k - the bridge to combinatorics.

**The counting rules on real numbers (all verified):**

```text
POWER SET
  |A| = n  ->  |P(A)| = 2^n
  P(empty) = { empty }  (size 1)
  A = {a, b, c} -> 8 subsets

CARTESIAN PRODUCT
  |A| = 3, |B| = 4  ->  |A x B| = 12
  (each of 3 a's pairs with each of 4 b's)

INCLUSION-EXCLUSION (3 sets, one table)
  100 students:  45 tea, 35 coffee, 40 milk
  tea AND coffee 15, coffee AND milk 12,
  tea AND milk 10, all three 5.
  |tea OR coffee OR milk|
    = 45 + 35 + 40 - 15 - 12 - 10 + 5 = 88
  drinking none = 100 - 88 = 12

SUBSETS BY SIZE (n = 4)
  sizes 0,1,2,3,4 -> 1, 4, 6, 4, 1 (sum 16)
  the size-2 layer is the largest - this
  fact returns as Sperner's antichain.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Set** | an unordered collection of distinct items: {2, 4, 6}; braces with elements listed once - repeats and order mean nothing. |
| **Subset** | A is contained in B when every element of A is in B; every set has the empty subset and itself (2 guaranteed subsets of the 2^n). |
| **Power set P(A)** | the set of all subsets of A; \|P(A)\| = 2^n; the empty set's power set is {empty}, size 1 - never 0, a classic 1-mark trap. |
| **Cartesian product A x B** | all ordered pairs (a, b): \|A x B\| = \|A\|\|B\|; relations on A live inside A x A, which has n^2 pairs. |
| **Inclusion-exclusion** | count a union by adding singles, subtracting pairwise overlaps, adding back the triple: 3 sets -> +a +b +c -ab -bc -ca +abc. |
| **Venn regions** | a 3-set Venn diagram has 8 regions (2^3) - every 'exactly one set' or 'exactly two sets' question is region counting. |

**Simple example:** logic first - name the region before computing: is the question asking the union, the overlap, or the complement of the union?

**Region arithmetic before formula arithmetic:**

```text
"Exactly how many drink tea AND coffee
 but NOT milk?"  (table above)

Start inside: tea AND coffee = 15.
Remove those who also take milk: 5.
15 - 5 = 10.

Check by regions: exactly-two regions are
  tea-coffee only 10, coffee-milk only 7,
  tea-milk only 5; exactly-one 25 + 13 + 23
  (tea 45-10-5-5; coffee 35-10-7-5;
   milk 40-7-5-5).
  Sum with exactly-three 5 and none 12
  = 100  - every student accounted for.
```

- The empty set is a subset of every set, so it appears in every power set - that is one of the 2^n.
- Ordered pairs are ordered: (1, 2) differs from (2, 1), so A x B differs from B x A unless A = B - 'ordered' is the whole point.
- A set with n elements has 2^n subsets of which 2^(n-1) contain any fixed element - handy for 'how many subsets contain 3' style questions (choose the rest freely).
- De Morgan for sets mirrors Chapter 1: complement of (A AND B) = complement-A OR complement-B.

**Solved example - the three-set inclusion-exclusion:** worked slowly, step by step.

1. Question (the table above): how many of the 100 students drink at least one of tea, coffee, milk?
2. Add the three singles: 45 + 35 + 40 = 120 - the over-count starts here.
3. Subtract the three pairwise overlaps: 120 - 15 - 12 - 10 = 83 - but the all-three students were now removed three times and added three times... they must come back once.
4. Add the triple: 83 + 5 = 88.
5. Final answer: 88 drink at least one; the remaining 12 drink none.

**Solved example - the power-set trap:** worked slowly, step by step.

1. Question: what is the size of the power set of the power set of {a, b}?
2. First: P({a, b}) has 2^2 = 4 elements (the subsets: empty, {a}, {b}, {a,b}).
3. Second: the power set of a 4-element set has 2^4 = 16 elements.
4. Final answer: 16 - the trap is answering 4 (forgetting the outer power set) or 2 (forgetting both).

**GATE-level points:** what the exam does with this topic.

- GATE asks inclusion-exclusion in survey language (tea/coffee/milk) or set language - translate the words to regions first, then compute.
- 'At least one' = union; 'exactly two' = pairwise minus triple; 'none' = complement of the union - three formulas cover the family.
- Power-set questions double-book with the 'number of subsets containing/excluding a given element' variant: 2^(n-1) each.

**Common mistakes:** avoid these and half the wrong options die.

- Stopping at one subtraction: in the 3-set formula the triple overlap must be ADDED back once - leaving it out is the designed error.
- Answering |P(empty)| = 0 - it is 1: the set containing the empty set.
- Treating A x B and B x A as the same product - order lives in the pair.
- Double counting the 'exactly one' regions by using the pairwise overlaps without removing the triple.

> **Quick revision:** *|P(A)| = 2^n; P(empty) has 1 element; |A x B| = |A||B|. Two sets: |A OR B| = |A| + |B| - |A AND B|. Three: +singles -pairs +triple. Subsets of size k: n choose k; by size for n = 4: 1, 4, 6, 4, 1.*

## Section 2.2 - Relations and Their Four Properties

A relation on a set A is any collection of ordered pairs from A x A. Four properties - reflexive, symmetric, antisymmetric, transitive - sort all relations, and two special families grow from them: equivalence relations (which partition the set) and partial orders (next lesson).

**What it means:** R relates a to b when (a, b) is in R. Reflexive: every (a, a) is present. Symmetric: every (a, b) comes with (b, a). Antisymmetric: the only way both (a, b) and (b, a) are present is a = b. Transitive: (a, b) and (b, c) force (a, c).

**Why it is needed:** the four-property checklist is the most repeated 1-mark question in discrete mathematics - GATE hands you a small relation and asks which properties hold, and the answer is a four-line audit, not a guess.

**How it works:** audit each property mechanically. Reflexive: check the n diagonal pairs. Symmetric: the matrix is symmetric across the diagonal (or the arrows come in return pairs). Antisymmetric: no off-diagonal pair in both directions. Transitive: for every 2-step path, the shortcut must exist - with a matrix, watch the composition. Count relations: any subset of the n^2 pairs works, so there are 2^(n^2) relations; forcing reflexive fixes the n diagonal pairs (2^(n^2-n) left); forcing symmetric halves the free choices to 2^(n(n+1)/2).

**The audit table for R = {(1,1), (2,2)} on A = {1, 2, 3}:**

```text
R  =  {(1,1), (2,2)}        (a 'partial identity')

REFLEXIVE?   need (1,1),(2,2),(3,3):
             (3,3) missing  -> NO
SYMMETRIC?   every pair present is on the
             diagonal; no (a,b) lacks (b,a)
             -> YES
ANTISYMMETRIC? no off-diagonal pair at all
             -> YES
TRANSITIVE?  the only 2-step paths are
             (1,1)+(1,1) and (2,2)+(2,2);
             both shortcuts exist -> YES

A relation can be symmetric AND
antisymmetric at once - the two fight only
over off-diagonal pairs.

COUNTING RELATIONS (n elements)
  total        : 2^(n^2)     n=2 -> 16;  n=3 -> 512
  reflexive    : 2^(n^2-n)   n=2 -> 4;   n=3 -> 64
  symmetric    : 2^(n(n+1)/2) n=2 -> 8;   n=3 -> 64
  (n = 3 makes reflexive and symmetric
   counts coincide - 64 - a designed trap)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Relation on A** | any subset of A x A; n elements give n^2 candidate pairs and 2^(n^2) relations. |
| **Reflexive** | every element relates to itself: all n diagonal pairs present. |
| **Symmetric** | relating a to b implies relating b to a: arrows come in back-pairs; the matrix mirrors across the diagonal. |
| **Antisymmetric** | if (a, b) and (b, a) are both present then a = b: no two-way arrows between different elements - the order property. |
| **Transitive** | 2-step paths have shortcuts: (a,b) and (b,c) force (a,c); the property every equivalence and every order must have. |
| **Equivalence relation** | reflexive + symmetric + transitive - and every equivalence relation IS a partition into classes (and every partition IS one). |

**Simple example:** logic first - write the four checks as a fixed audit list; a property either fails on a named pair or holds by a one-line reason.

**Congruence mod 3 on {1, ..., 9} - an equivalence relation:**

```text
a R b  when  a - b is a multiple of 3.

Classes (all members relate to each other,
to nobody else):
  [1] = {1, 4, 7}
  [2] = {2, 5, 8}
  [3] = {3, 6, 9}

REFLEXIVE  1-1 = 0 is a multiple of 3 -> yes
SYMMETRIC  if a-b is a multiple, so is b-a
TRANSITIVE (a-b) + (b-c) = a-c  -> yes

The classes PARTITION the set: every
element in exactly one class, 9 elements
in 3 classes of size 3.

EQUIVALENCE RELATIONS ON A 3-SET = 5
(the Bell number: the partitions
 123 | 1|23 | 2|13 | 3|12 | 1|2|3 )
```

- An empty relation on a non-empty set is symmetric, antisymmetric and transitive, but never reflexive - the classic 'which properties' answer.
- Symmetric and antisymmetric together are possible (identity-style relations) - they conflict only on two-way off-diagonal pairs.
- Transitivity audits are path work: list all 2-step paths, demand each shortcut; missing ONE shortcut kills the property.
- Equivalence classes are equal-sized only for special relations like congruence mod k - in general, sizes may differ (partitions are arbitrary).

**Solved example - auditing a full relation:** worked slowly, step by step.

1. Question: R = {(1,2), (2,1), (2,3)} on {1, 2, 3}. Which of the four properties hold?
2. Reflexive: (1,1), (2,2), (3,3) all absent - NO.
3. Symmetric: (2,3) is present but (3,2) is not - NO.
4. Antisymmetric: (1,2) and (2,1) are BOTH present with 1 different from 2 - NO.
5. Transitive: path 1 -> 2 -> 3 requires (1,3), which is absent - NO. Final answer: none of the four.

**Solved example - counting relations with a condition:** worked slowly, step by step.

1. Question: how many symmetric relations are there on a 3-element set?
2. A symmetric relation chooses pairs consistently above AND below the diagonal: 3 diagonal pairs (free) and 3 off-diagonal positions (chosen as back-pairs).
3. Free binary choices: 3 + 3 = 6, so 2^6 = 64.
4. For contrast, reflexive relations also number 2^6 = 64 (6 free off-diagonal pairs) - equal only at n = 3; at n = 2 they differ (8 vs 4).
5. Final answer: 64.

**GATE-level points:** what the exam does with this topic.

- The four-property audit appears nearly every year - train it as a fixed checklist with named witnesses for every failure.
- Counting relations (total, reflexive, symmetric) is a formula family: 2^(n^2), 2^(n^2-n), 2^(n(n+1)/2) - remember the n = 3 coincidence trap.
- Equivalence-relation questions pair with partitions: 'number of equivalence relations on a 3-set' = 5 = Bell(3); classes = blocks of the partition.

**Common mistakes:** avoid these and half the wrong options die.

- Believing symmetric and antisymmetric are opposites - they are independent; only the two-way off-diagonal pairs cause conflict.
- Auditing transitivity on single edges instead of 2-step paths.
- Forgetting a relation can hold ALL FOUR properties on a set (identity-like) or none (the example above).
- Mixing 'equivalence relation' (reflexive+symmetric+transitive) with 'partial order' (reflexive+antisymmetric+transitive) - the middle property is the entire difference.

> **Quick revision:** *Four checks: reflexive (all diagonals), symmetric (back-pairs), antisymmetric (no two-way off-diagonals), transitive (2-step paths have shortcuts). Counts: 2^(n^2) total, 2^(n^2-n) reflexive, 2^(n(n+1)/2) symmetric (n=3: 64 = 64 coincidence). Equivalence = R+S+T = partition; on a 3-set: 5 (Bell). Empty relation: S, A, T hold, R fails.*

## Section 2.3 - Partial Orders and Lattices

A partial order is a ranking that allows ties of a special kind: some pairs simply cannot be compared. Drawn as Hasse diagrams, partial orders are the cleanest pictures in discrete mathematics, and lattices are the elite among them - every pair gets a least upper bound and a greatest lower bound.

**What it means:** a poset (partially ordered set) is a set with a reflexive, antisymmetric, transitive relation - the standard example is divisibility: a is 'at most' b when a divides b. The Hasse diagram draws the order bottom-up with transitive edges removed. In the diagram, a maximal element has nothing above it; a greatest element sits above EVERYTHING; dually minimal and least. LUB(a, b) (join) is the least element above both; GLB(a, b) (meet) the greatest below both. A lattice is a poset where EVERY pair has both a LUB and a GLB.

**Why it is needed:** poset and lattice questions are cheap marks: identify the Hasse diagram, read off maximal/minimal elements, compute joins and meets for divisibility posets (LUB = lcm, GLB = gcd), and decide lattice or not - all picture work, no long computation.

**How it works:** (1) Draw from bottom: the divisors of 12 ordered by divisibility. (2) For divisibility posets: LUB = lcm, GLB = gcd - immediately computable. (3) Greatest/least are unique when they exist; maximal/minimal may be many. (4) To refute a lattice, exhibit ONE pair missing a join or meet. (5) Every power set under inclusion is a lattice: LUB = union, GLB = intersection; and a chain (total order) is trivially a lattice.

**The running example: divisors of 12 under divisibility:**

```text
Poset D12 = {1, 2, 3, 4, 6, 12},  a <= b
means a divides b.   Hasse diagram:

            12
           /  \
          4    6
          |  X |        (2 below both 4 and 6;
          2    3         3 below only 6)
           \  /
            1

READINGS
  maximal: 12 (nothing above)  - also the
           GREATEST element (above all).
  minimal: 1  - also the LEAST.
  LUB(4, 6) = 12   (lcm(4,6) = 12)
  GLB(4, 6) = 2    (gcd(4,6) = 2)
  LUB(2, 3) = 6    (lcm(2,3) = 6)
  GLB(2, 3) = 1    (gcd(2,3) = 1)
Every pair has both -> D12 IS a lattice.

NOT A LATTICE: {1, 2, 3, 5, 30}
  LUB(2, 3) would be lcm(2,3) = 6, and 6 is
  NOT in the set (also missing 10, 15) -
  one missing join kills the lattice claim.

A CHAIN (total order) is always a lattice:
  any two elements are comparable, so the
  larger is the LUB, the smaller the GLB.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Poset** | a set with a reflexive, antisymmetric, transitive relation; 'partial' because some pairs may be incomparable. |
| **Hasse diagram** | the poset's picture: edges cover immediate successors; reflexive and transitive edges are not drawn. |
| **Maximal / minimal** | nothing above / below; there can be several of each (in {2,3,4} under divisibility, both 3 and 4 are maximal). |
| **Greatest / least** | above / below EVERY element; unique when they exist - a poset may have maximal elements but no greatest. |
| **LUB (join) / GLB (meet)** | least element above a pair / greatest below it; for divisibility posets: lcm and gcd. |
| **Lattice** | a poset where EVERY pair has both a LUB and a GLB; power sets under inclusion qualify (union / intersection). |
| **Chain (total order)** | a poset with no incomparable pairs - every pair comparable; trivially a lattice. |

**Simple example:** logic first - in a divisibility poset never search the picture for joins and meets: compute lcm and gcd, then only CHECK they belong to the set.

**The lcm/gcd shortcut:**

```text
Poset {1, 2, 3, 4, 6, 12} (divides):

  LUB(4, 6):
    lcm(4, 6) = 12   in the set  -> 12
  GLB(4, 6):
    gcd(4, 6) = 2    in the set  -> 2
  LUB(3, 4):
    lcm(3, 4) = 12   in the set  -> 12
  GLB(3, 4):
    gcd(3, 4) = 1    in the set  -> 1

Refuting: poset {1, 2, 3, 5, 30}
  LUB(2, 3) = lcm = 6  NOT in the set.
  -> join missing -> NOT a lattice.
  One missing join is the whole refutation.
```

- Every finite lattice has a least and a greatest element (iterate the join / meet); a non-lattice poset may have neither, either or both.
- Antichain: a set of pairwise incomparable elements; in the power set P({1,2,3,4}) under inclusion the largest antichain is the 2-element subsets - 6 of them (Sperner: the middle layer is biggest).
- Duality: reverse every relation (flip the Hasse diagram) and every LUB becomes a GLB - 'dual poset' questions are picture flips.
- The divisibility lattice of all divisors of n is the classic GATE lattice; its picture is the prime-factorisation grid.

**Solved example - maximal is not greatest:** worked slowly, step by step.

1. Question: in the poset {2, 3, 4} ordered by divisibility (2 divides 4; 3 incomparable with both), list the maximal, minimal, greatest and least elements.
2. Above 2: the element 4. Above 3: nothing. Above 4: nothing.
3. Maximal (nothing above): 3 and 4. Minimal (nothing below): 2 and 3.
4. Greatest must sit above 2, 3 AND 4 - no element does; least must sit below all - none does.
5. Final answer: maximal {3, 4}, minimal {2, 3}, no greatest, no least - and no LUB(3, 4) either, so this poset is not a lattice.

**Solved example - the power-set lattice:** worked slowly, step by step.

1. Question: in P({a, b}) ordered by inclusion, what are LUB({a}, {b}) and GLB({a}, {b})?
2. Elements above {a} that are above {b} too: only {a, b} - and it is the least such, so LUB = {a, b}.
3. Elements below both {a} and {b}: only the empty set - the greatest such, so GLB = empty set.
4. In power sets these are always union and intersection: LUB = A OR-union B, GLB = A AND-intersection B.
5. Final answer: LUB = {a, b}, GLB = empty - and every pair having both makes P({a,b}) a lattice (with least = empty, greatest = {a,b}).

**GATE-level points:** what the exam does with this topic.

- GATE poset questions: draw the Hasse diagram, then read maximal/minimal, or compute lcm/gcd for joins and meets - two skills, endlessly recycled.
- The not-a-lattice option is refuted with one missing join - compute the lcm/gcd first and check membership in the set.
- Sperner's fact (largest antichain in a power set = the middle layer, size C(n, n/2)) appears as 'maximum pairwise incomparable subsets'.

**Common mistakes:** avoid these and half the wrong options die.

- Calling a maximal element the greatest - greatest must beat EVERY element, and it is unique when it exists.
- Forgetting to check that the computed lcm/gcd is IN the set before declaring a join or meet.
- Reading Hasse diagrams with transitive edges 'already drawn' - only cover edges appear.
- Assuming every poset is a lattice - one missing join or meet (a broken pair) ends the claim.

> **Quick revision:** *Poset = reflexive + antisymmetric + transitive. Divisibility: LUB = lcm, GLB = gcd (check membership!). Maximal/minimal may be many; greatest/least unique when present. Lattice = every pair has both join and meet; power set: join = union, meet = intersection; chains are lattices; {1,2,3,5,30} is not (6, 10, 15 missing). Largest antichain in P({1..4}): C(4,2) = 6.*

## Section 2.4 - Functions and the Pigeonhole Principle

A function is a relation with no argument confusion: every input maps to exactly one output. Three adjectives - injective, surjective, bijective - sort them, and counting functions is a power-set-sized playground of exact formulas.

**What it means:** f : A -> B is injective (one-to-one) when different inputs never share an output; surjective (onto) when every element of B is hit; bijective when both - and then the inverse function exists. Composition g after f applies f first; the pigeonhole principle says mapping n + 1 items into n boxes forces a shared box.

**Why it is needed:** function-counting questions (how many functions / injections / bijections between small sets) are pure GATE arithmetic; injectivity and surjectivity decide when inverses and perfect matchings exist - the vocabulary returns in databases (keys) and algorithms (hashing collisions).

**How it works:** counting with |A| = m, |B| = n: each of the m inputs picks one of n outputs independently - n^m functions. Injections need distinct outputs: n(n-1)...(n-m+1) = P(n, m) when n is at least m (else 0). Bijections require m = n and count n!; surjections in general need inclusion-exclusion, but when m = n they coincide with bijections (n! again). Pigeonhole: more pigeons than holes guarantees a collision; to force k + 1 pigeons in one hole, take k times the holes plus one.

**The counting formulas on real numbers (all verified):**

```text
FUNCTIONS      |A| = m, |B| = n
  total        n^m
     m=3, n=2  ->  2^3 = 8
     m=2, n=3  ->  3^2 = 9
  injections   n(n-1)...(n-m+1), zero if m > n
     m=2, n=3  ->  3 x 2 = 6
     m=3, n=2  ->  0
  bijections   m = n:  n!
     n = 4     ->  24

INJECTIVE + SURJECTIVE = BIJECTIVE
  finite sets of the SAME size:
  injective -> surjective -> bijective
  (three adjectives collapse into one)

PIGEONHOLE
  13 people, 12 birth months
    -> some month shared by >= 2
  to guarantee 3 people in one month:
    2 x 12 + 1 = 25
  general: k x H + 1 pigeons force
    k + 1 in one of H holes
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Function** | a relation where each element of A has exactly one image in B; no input splits, some outputs may be unused. |
| **Injective (one-to-one)** | different inputs, different outputs: f(a) = f(b) forces a = b; on finite sets of equal size, injective implies surjective. |
| **Surjective (onto)** | every element of B is the image of something: the range equals the whole codomain. |
| **Bijective** | injective and surjective: a perfect pairing; exactly what makes an inverse function exist. |
| **Composition** | (g after f)(x) = g(f(x)): apply f, then g; composition of bijections is a bijection. |
| **Pigeonhole principle** | more items than boxes forces a shared box; k x H + 1 items force k + 1 in one box - the counting argument behind hashing collisions and shared birthdays. |

**Simple example:** logic first - state m and n before picking a formula; most wrong answers are right formulas with m and n swapped.

**Reading a counting question carefully:**

```text
"How many functions from a 3-element set
 to a 2-element set? How many are
 injective?"

m = 3 (domain),  n = 2 (codomain).
Functions: each of the 3 inputs chooses
  one of 2 outputs:  2^3 = 8.
Injective: the 3 inputs would need 3
  DISTINCT outputs, but only 2 exist
  -> impossible -> 0.

The same question with the sets swapped
(2 into 3): 3^2 = 9 functions, and
3 x 2 = 6 injections - the direction of
the arrow is the whole question.
```

- For finite A and B with |A| = |B|, injective, surjective and bijective are equivalent - a favourite 1-mark fact.
- The inverse of f exists exactly when f is bijective; (f inverse) after f = identity.
- An injection from A to B forces |A| <= |B|; a surjection forces |B| <= |A|; a bijection forces equality - cardinality comparison by arrows.
- Pigeonhole with numbers: among any n + 1 integers, two leave the same remainder mod n - the classic application (divisibility of differences).

**Solved example - the birthday-style pigeonhole:** worked slowly, step by step.

1. Question: how many students must a class have to guarantee that at least 3 share a birth month (12 months)?
2. Worst case without a triple: every month holds exactly 2 students - 24 students, no triple yet.
3. One more student lands somewhere, creating the first month with 3.
4. So 2 x 12 + 1 = 25 students force a shared triple month.
5. Final answer: 25 - the general rule is k x H + 1 pigeons force k + 1 in one hole.

**Solved example - injective or not, on sight:** worked slowly, step by step.

1. Question: f(x) = x^2 from the integers to the integers - injective? surjective? And f(x) = 2x + 1?
2. f(x) = x^2: f(2) = f(-2) = 4 - two inputs, one output - NOT injective; and negative numbers are never squares - NOT surjective.
3. f(x) = 2x + 1: equal outputs mean 2a + 1 = 2b + 1, so a = b - injective; odd numbers are all hit, but evens are not - not surjective (onto the integers).
4. Restricted to the odd integers as codomain, 2x + 1 becomes bijective - the codomain is part of the question.
5. Final answer: x^2 neither; 2x + 1 injective always, surjective only onto the odds.

**GATE-level points:** what the exam does with this topic.

- Function-counting questions are formula applications: read m and n, then n^m / P(n,m) / m! - and check m <= n before counting injections.
- The equal-size collapse (inj = surj = bij on finite same-size sets) is a recurring true/false 1-mark.
- Pigeonhole questions arrive as birthdays, remainders, hairs on heads - strip the story to items and boxes, then apply k x H + 1.

**Common mistakes:** avoid these and half the wrong options die.

- Swapping domain and codomain - the direction of the arrow decides which of n^m and m^n you compute.
- Counting injections when m > n (the answer is 0, not a negative factorial).
- Forgetting the codomain in surjectivity: onto WHAT is the question - a function is never surjective 'in general'.
- Using pigeonhole with exactly H + 1 pigeons when the question demands a triple - k + 1 in one hole needs k x H + 1.

> **Quick revision:** *Functions n^m; injections P(n, m) = n(n-1)...(n-m+1), 0 if m > n; bijections n! (m = n). Same finite size: inj = surj = bij. Inverse exists iff bijective. Pigeonhole: k x H + 1 pigeons force k + 1 in one of H holes; n + 1 integers force a repeated remainder mod n.*

## Chapter 2 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the counting formulas, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Set** | an unordered collection of distinct items: {2, 4, 6}; braces with elements listed once - repeats and order mean nothing. |
| **Subset** | A is contained in B when every element of A is in B; every set has the empty subset and itself (2 guaranteed subsets of the 2^n). |
| **Power set P(A)** | the set of all subsets of A; \|P(A)\| = 2^n; the empty set's power set is {empty}, size 1 - never 0, a classic 1-mark trap. |
| **Cartesian product A x B** | all ordered pairs (a, b): \|A x B\| = \|A\|\|B\|; relations on A live inside A x A, which has n^2 pairs. |
| **Inclusion-exclusion** | count a union by adding singles, subtracting pairwise overlaps, adding back the triple: 3 sets -> +a +b +c -ab -bc -ca +abc. |
| **Venn regions** | a 3-set Venn diagram has 8 regions (2^3) - every 'exactly one set' or 'exactly two sets' question is region counting. |
| **Relation on A** | any subset of A x A; n elements give n^2 candidate pairs and 2^(n^2) relations. |
| **Reflexive** | every element relates to itself: all n diagonal pairs present. |
| **Symmetric** | relating a to b implies relating b to a: arrows come in back-pairs; the matrix mirrors across the diagonal. |
| **Antisymmetric** | if (a, b) and (b, a) are both present then a = b: no two-way arrows between different elements - the order property. |
| **Transitive** | 2-step paths have shortcuts: (a,b) and (b,c) force (a,c); the property every equivalence and every order must have. |
| **Equivalence relation** | reflexive + symmetric + transitive - and every equivalence relation IS a partition into classes (and every partition IS one). |
| **Poset** | a set with a reflexive, antisymmetric, transitive relation; 'partial' because some pairs may be incomparable. |
| **Hasse diagram** | the poset's picture: edges cover immediate successors; reflexive and transitive edges are not drawn. |
| **Maximal / minimal** | nothing above / below; there can be several of each (in {2,3,4} under divisibility, both 3 and 4 are maximal). |
| **Greatest / least** | above / below EVERY element; unique when they exist - a poset may have maximal elements but no greatest. |
| **LUB (join) / GLB (meet)** | least element above a pair / greatest below it; for divisibility posets: lcm and gcd. |
| **Lattice** | a poset where EVERY pair has both a LUB and a GLB; power sets under inclusion qualify (union / intersection). |
| **Chain (total order)** | a poset with no incomparable pairs - every pair comparable; trivially a lattice. |
| **Function** | a relation where each element of A has exactly one image in B; no input splits, some outputs may be unused. |
| **Injective (one-to-one)** | different inputs, different outputs: f(a) = f(b) forces a = b; on finite sets of equal size, injective implies surjective. |
| **Surjective (onto)** | every element of B is the image of something: the range equals the whole codomain. |
| **Bijective** | injective and surjective: a perfect pairing; exactly what makes an inverse function exist. |
| **Composition** | (g after f)(x) = g(f(x)): apply f, then g; composition of bijections is a bijection. |
| **Pigeonhole principle** | more items than boxes forces a shared box; k x H + 1 items force k + 1 in one box - the counting argument behind hashing collisions and shared birthdays. |
| **Discrete structure** | a mathematical object built from distinct items - sets, relations, functions, posets, lattices - the native world of computer science. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **\|P(A)\| = 2^n; \|A x B\| = \|A\|\|B\|** | power set of empty has size 1; pairs are ordered. |
| **Inclusion-exclusion (3 sets)** | \|A OR B OR C\| = \|A\|+\|B\|+\|C\| - \|AB\|-\|BC\|-\|CA\| + \|ABC\| (worked: 88 of 100). |
| **Relation counts** | total 2^(n^2); reflexive 2^(n^2-n); symmetric 2^(n(n+1)/2); n = 3: 512, 64, 64. |
| **Equivalence = R + S + T = partition** | equivalence relations on a 3-set = 5 (Bell number); classes are the blocks. |
| **Divisibility poset: LUB = lcm, GLB = gcd** | check the result is in the set - one missing join refutes a lattice ({1,2,3,5,30}: 6 missing). |
| **Power set under inclusion: LUB = union, GLB = intersection** | the standard example of a lattice; greatest = full set, least = empty set. |
| **Function counts** | n^m total; P(n,m) injections; n! bijections; 3->2: 8 functions, 0 injections; 2->3: 9 functions, 6 injections. |
| **Pigeonhole: k x H + 1 pigeons force k + 1 in one of H holes** | 25 students force 3 in a birth month; n + 1 integers force equal remainders mod n. |

### Important concepts

- Sets count by 2^n (subsets), |A||B| (products) and inclusion-exclusion (unions).
- The four relation properties are audited mechanically with named witnesses; symmetric and antisymmetric are independent.
- Equivalence relations and partitions are the same thing seen from two sides.
- Posets read from Hasse diagrams: maximal vs greatest, lcm/gcd for joins and meets, one broken pair kills a lattice.
- Function adjectives (injective, surjective, bijective) collapse on equal finite sizes; inverses need bijections.
- Pigeonhole converts 'guarantee' language into k x H + 1 arithmetic.

### Common mistakes

- Stopping at one subtraction: in the 3-set formula the triple overlap must be ADDED back once - leaving it out is the designed error.
- Answering |P(empty)| = 0 - it is 1: the set containing the empty set.
- Treating A x B and B x A as the same product - order lives in the pair.
- Double counting the 'exactly one' regions by using the pairwise overlaps without removing the triple.
- Believing symmetric and antisymmetric are opposites - they are independent; only the two-way off-diagonal pairs cause conflict.
- Auditing transitivity on single edges instead of 2-step paths.
- Forgetting a relation can hold ALL FOUR properties on a set (identity-like) or none (the example above).
- Mixing 'equivalence relation' (reflexive+symmetric+transitive) with 'partial order' (reflexive+antisymmetric+transitive) - the middle property is the entire difference.
- Calling a maximal element the greatest - greatest must beat EVERY element, and it is unique when it exists.
- Forgetting to check that the computed lcm/gcd is IN the set before declaring a join or meet.
- Reading Hasse diagrams with transitive edges 'already drawn' - only cover edges appear.
- Assuming every poset is a lattice - one missing join or meet (a broken pair) ends the claim.
- Swapping domain and codomain - the direction of the arrow decides which of n^m and m^n you compute.
- Counting injections when m > n (the answer is 0, not a negative factorial).
- Forgetting the codomain in surjectivity: onto WHAT is the question - a function is never surjective 'in general'.
- Using pigeonhole with exactly H + 1 pigeons when the question demands a triple - k + 1 in one hole needs k x H + 1.
- Computing a join or meet before checking set membership - an lcm outside the set is not a LUB, it is a refutation.

### GATE examination notes

- This chapter's four topics are one official syllabus line - sets; relations; functions; partial orders; lattices - and each has a fixed question family trained here.
- The Hasse diagram is the chapter's drawing skill: poset questions without a drawn diagram take three times longer.
- All practice questions below are original GATE-style items; every count was verified by computation.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) How many subsets does {a, b, c} have?

- (A) 6
- (B) 7
- (C) 8
- (D) 9

**Q2.** (E) |A| = 3 and |B| = 4. What is |A x B|?

- (A) 7
- (B) 12
- (C) 34
- (D) 64

**Q3.** (E) R = {(1,1), (2,2)} on {1, 2, 3}. Is R reflexive?

- (A) yes, all pairs present
- (B) no, (3,3) is missing
- (C) no, R is not symmetric
- (D) cannot be determined

**Q4.** (M) How many relations are there on a 2-element set?

- (A) 4
- (B) 8
- (C) 16
- (D) 64

**Q5.** (M) How many equivalence relations are there on a 3-element set?

- (A) 3
- (B) 4
- (C) 5
- (D) 6

**Q6.** (M) In the divisibility poset {1, 2, 3, 6}, what is GLB(2, 3)?

- (A) 1
- (B) 2
- (C) 3
- (D) 6

**Q7.** (M) How many functions are there from a 3-element set to a 2-element set?

- (A) 6
- (B) 8
- (C) 9
- (D) 2

**Q8.** (H) In the divisibility poset {1, 2, 3, 4, 6, 12}, what is LUB(4, 6)?

- (A) 2
- (B) 6
- (C) 12
- (D) does not exist

**Q9.** (H) How many injective functions are there from a 2-element set to a 3-element set?

- (A) 6
- (B) 8
- (C) 9
- (D) 3

**Q10.** (H) In P({1, 2, 3, 4}) ordered by inclusion, what is the size of the largest antichain?

- (A) 4
- (B) 6
- (C) 8
- (D) 16

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **C** | \|P(A)\| = 2^3 = 8. |
| 2 | **B** | \|A x B\| = 3 x 4 = 12 ordered pairs. |
| 3 | **B** | Reflexivity needs every diagonal pair; (3,3) is absent. |
| 4 | **C** | 2^(n^2) = 2^4 = 16 (a relation is any subset of the 4 pairs). |
| 5 | **C** | Equivalence relations = partitions = Bell(3) = 5. |
| 6 | **A** | GLB = gcd(2, 3) = 1, and 1 is in the set. |
| 7 | **B** | n^m = 2^3 = 8: each of 3 inputs picks one of 2 outputs. |
| 8 | **C** | LUB = lcm(4, 6) = 12, which is in the set. |
| 9 | **A** | P(3, 2) = 3 x 2 = 6 (9 is the total function count). |
| 10 | **B** | Sperner: the middle layer - 2-element subsets - C(4,2) = 6 pairwise incomparable subsets. |

</details>
