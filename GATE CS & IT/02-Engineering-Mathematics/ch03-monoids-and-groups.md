# Chapter 3 - Monoids and Groups

> Subject: Engineering Mathematics (Section 1 of the CS paper)
> Place in the textbook: Engineering Mathematics Volume, Chapter 3 of 8
> Covers the official topic: monoids; groups
> Prepared: 16 December 2026

Abstract algebra studies sets with one carefully chosen operation, and asks which laws the operation obeys. Three nested families matter for GATE: semigroups (associativity), monoids (plus an identity) and groups (plus inverses) - the hierarchy that this chapter climbs once, carefully.

How this chapter works: four lessons. The axioms and the hierarchy first, with a table of standard examples; then groups, element orders and cyclic groups; then subgroups, cosets and Lagrange's theorem; and finally the GATE question patterns - operation tables, the classic small groups, and the checks that decide family membership in seconds.

Prerequisites: Chapter 2 (modular arithmetic and functions appear throughout). The single most valuable habit here: before answering any question about a structure, name WHICH axiom is on trial - associativity, identity, inverse or commutativity - because every wrong option is a specific failed axiom.

## Section 3.1 - Binary Operations, Semigroups and Monoids

A binary operation on a set swallows two elements and returns one from the same set. Four laws an operation may or may not obey - closure, associativity, identity, inverses - generate the entire hierarchy of this chapter.

**What it means:** an operation on S is closed when combining two elements of S always lands back in S. It is associative when the grouping does not matter: (a * b) * c = a * (b * c). An identity e leaves every element unchanged: e * a = a * e = a. Each element a has an inverse a' when a * a' = a' * a = e. A semigroup is closed + associative; a monoid adds the identity; a group adds the inverses - and every group is therefore also a monoid and a semigroup.

**Why it is needed:** GATE asks 'is (S, *) a group / monoid / semigroup?' for a named S and operation - and the answer is always 'which axiom fails', so the marks come from knowing the standard table of examples cold.

**How it works:** test the axioms in the order closure, associativity, identity, inverse. Associativity of a table-defined operation is checked by testing triples (heavy) or by recognising the operation as composition, addition mod n, or multiplication mod n (known associative). For the identity: scan for the row and column that copy the header. For inverses: find e in each row (each element must have e somewhere in its row AND its column).

**The example table (the chapter's core facts, all verified):**

```text
STRUCTURE                ASSOC  IDENTITY  INVERSES   FAMILY
--------------------------------------------------------------------
(N, +)                    yes    0        no         monoid
(Z, +)                    yes    0        yes        group
(N, x)                    yes    1        no         monoid
(Z, x)                    yes    1        no         monoid
(Q - {0}, x)              yes    1        yes        group
(even integers, x)        yes    NO 1     no         semigroup
(odd integers, x)         yes    1        no         monoid
(Z_5 - {0}, x mod 5)      yes    1        yes        group
(strings, concatenate)    yes    "" (eps) no         monoid
(n x n matrices, x)       yes    I        singular   monoid
(invertible n x n, x)     yes    I        yes        group
(Z_6, + mod 6)            yes    0        yes        group

READING THE TABLE
 (Z, x) fails to be a group ONLY because
 0 has no multiplicative inverse - it is
 a monoid.  (even integers, x) fails
 earlier: no identity at all, because 1
 is even-or-odd?  1 is odd - so the even
 integers lack the identity: semigroup.
 Strings concatenate associatively with
 identity "" - the FREE MONOID, the
 theoretical home of formal languages.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Binary operation** | a rule * on a set S with a * b in S for all a, b (closure) - the entry ticket of the whole subject. |
| **Associativity** | (a * b) * c = a * (b * c): the grouping of a chain is irrelevant - the law that lets products of many elements be written without brackets. |
| **Identity** | the element e with e * a = a * e = a for every a; unique when it exists (two identities would cancel each other into one). |
| **Inverse** | for each a, an element a' with a * a' = a' * a = e; in a group every element has exactly one. |
| **Semigroup / monoid / group** | closed+associative / +identity / +inverses: the nesting every GATE table question turns on. |
| **Free monoid** | all strings over an alphabet under concatenation, identity the empty string - the monoid that formal language theory is built on. |

**Simple example:** logic first - name the axiom on trial, then check it directly on one or two elements; a single failed witness settles membership.

**Testing (even integers, multiplication):**

```text
Question: group, monoid or semigroup?

CLOSURE      even x even = even          ok
ASSOCIATIVE  multiplication is          ok
IDENTITY     need e with e x a = a for
             every even a.  e = 1? 1 is
             NOT EVEN.  No even e works
             (e x 2 = 2 forces e = 1).   FAILS

=> not a monoid, not a group.
=> (even integers, x) is a SEMIGROUP.

Contrast: ODD integers under x - the
identity 1 IS odd, so they form a monoid
(still not a group: 3 x ? = 1 has no odd
integer answer).
```

- Identity is unique: if e and f are both identities, then e = e * f = f - a one-line proof worth knowing.
- In a group the cancellation laws hold: a * b = a * c implies b = c (multiply by a's inverse) - handy for solving equations inside Z_n.
- Commutativity is NOT in the hierarchy: it names abelian groups separately - matrix groups and permutation groups are the standard non-abelian examples.
- Multiplication mod n on Z_n - {0} is a group exactly when n is prime; for composite n some elements share factors with n and have no inverse.

**Solved example - checking an operation table for identity and inverses:** worked slowly, step by step.

1. Question: on S = {a, b, c} the table has row a: a, b, c; row b: b, c, a; row c: c, a, b (this is the cyclic group Z_3 relabelled, with a as identity). Confirm identity and inverses from the table.
2. Identity: row a copies the header and column a copies it too - a is the identity.
3. Inverses: find a in each row - row a contains a at a (a*a=a), row b contains a at c (b*c = a), row c contains a at b (c*b = a).
4. Every element pairs with one inverse: a with itself, b with c, c with b.
5. Final answer: identity a; inverses a' = a, b' = c, c' = b - a group (and the symmetric table shows it is abelian).

**Solved example - the modular multiplication test:** worked slowly, step by step.

1. Question: is (Z_5 - {0}, multiplication mod 5) a group? Is (Z_6 - {0}, multiplication mod 6)?
2. Z_5 (prime): every nonzero element multiplied by something gives 1 - 1x1, 2x3=6=1, 3x2=1, 4x4=16=1 mod 5: all inverses exist. GROUP.
3. Z_6 (composite): 2 has no inverse - 2x k mod 6 is always even, never 1. FAILS.
4. The general law: nonzero elements form a group under multiplication mod n exactly when n is prime.
5. Final answer: Z_5 - {0} is a group; Z_6 - {0} is only a monoid.

**GATE-level points:** what the exam does with this topic.

- GATE's structure questions are the example table of this lesson: (N,+), (Z,x), (Q-{0},x), even/odd integers, strings, matrices, Z_n - the answer is always which axiom fails.
- Tables are checked in the order identity row/column, inverses (find e per row), then commutativity by table symmetry; associativity is almost always given or known.
- The string monoid bridges to Theory of Computation: free monoids reappear as languages - learn it once, cash it in twice.

**Common mistakes:** avoid these and half the wrong options die.

- Believing every monoid is a group - inverses are the extra axiom, and (Z, x) is the standing counterexample.
- Testing the identity on one element only - e must work on BOTH sides for EVERY element.
- Assuming an operation must be commutative - the hierarchy says nothing about it; matrix and permutation groups refuse.
- Forgetting that multiplication mod n loses inverses exactly when elements share factors with n (composite n).

> **Quick revision:** *Semigroup = closed + associative; monoid = + identity (unique); group = + inverses. (N,+) monoid; (Z,+) group; (Z,x) monoid (0 fails); (Q-{0},x) group; even integers under x: semigroup (no identity); strings under concatenation: free monoid (identity empty string); Z_p - {0} under x: group iff p prime.*

## Section 3.2 - Groups, Element Orders and Cyclic Groups

A group is a monoid in which every element undoes itself. Once inside a group, two numbers describe everything: the order of the group (how many elements) and the order of an element (how many repetitions return to the identity).

**What it means:** an abelian group is one where a * b = b * a. The order of an element g is the smallest positive k with g^k = e (in additive writing: k times g = 0). A cyclic group has one element g whose powers generate the whole group - written <g>; Z_n under addition mod n is THE cyclic example, and every cyclic group is abelian.

**Why it is needed:** GATE's group arithmetic questions are order computations: the order of an element of Z_n, the number of generators, the possible element orders in a group of a given size - all one-formula facts trained below.

**How it works:** (1) In Z_n (addition mod n), the order of element k is n / gcd(k, n). (2) An element generates Z_n exactly when gcd(k, n) = 1, so the number of generators is the totient phi(n). (3) The order of every element divides the group order (Lagrange, next lesson). (4) For permutations, the order is the least common multiple of the cycle lengths - a fact that makes S_3 computable on sight.

**Order arithmetic (every number verified):**

```text
ORDERS IN Z_n  (addition mod n):
  order of k  =  n / gcd(k, n)

  Z_10 :  order of 2 = 10/2 = 5
                (2,4,6,8,10=0 - five steps)
          order of 5 = 10/5 = 2
          order of 6 = 10/2 = 5
          order of 1 = 10 (the generator)
  Z_6  :  order of 4 = 6/2 = 3
                (4, 8=2, 12=0 - three steps)

GENERATORS OF Z_n  = elements coprime
to n;  their number = phi(n)
  Z_6  : phi(6)  = 2   (elements 1, 5)
  Z_8  : phi(8)  = 4   (1, 3, 5, 7)
  Z_10 : phi(10) = 4   (1, 3, 7, 9)

PERMUTATION ORDERS = LCM of cycle lengths
  (1 2 3)            -> order 3
  (1 2)(3 4)         -> lcm(2,2) = 2
  (1 2)(3 4 5)       -> lcm(2,3) = 6
  identity           -> order 1

THE CLASSIC SMALL GROUPS
  Z_n        cyclic, abelian, order n
  V (Klein)  {e,a,b,c}: every element
             self-inverses - abelian,
             order 4, NOT cyclic (no
             element of order 4)
  S_3        permutations of 3 items:
             order 6, NOT abelian -
             the smallest non-abelian
             group
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Abelian group** | a group with a * b = b * a for all pairs; Z_n and V are abelian, S_3 and matrix groups are not. |
| **Order of a group** | the number of its elements: \|Z_n\| = n, \|V\| = 4, \|S_3\| = 6 (three items give 3! arrangements). |
| **Order of an element** | the smallest k > 0 with g^k = e; in Z_n it is n / gcd(k, n); the identity always has order 1. |
| **Cyclic group** | generated by one element: g, g^2, ..., g^n = e covers everything; every cyclic group is abelian (powers of g commute). |
| **Generator** | an element of order exactly n in a group of order n; Z_n has phi(n) of them (the numbers coprime to n). |
| **Euler's totient phi(n)** | the count of integers 1..n coprime to n: phi(6) = 2, phi(8) = 4, phi(10) = 4 - the generator count of Z_n. |

**Simple example:** logic first - in Z_n always reduce to gcd arithmetic: order of k is n/gcd(k,n), and k generates exactly when the gcd is 1.

**Computing an order step by step:**

```text
Order of 4 in Z_6 (addition mod 6):

gcd(4, 6) = 2
order = 6 / 2 = 3

Watch it happen:
  4        (1 step)
  4+4   = 8  mod 6 = 2   (2 steps)
  4+4+4 = 12 mod 6 = 0   (3 steps -> e)

0 reached in 3 steps, never earlier:
order 3 confirmed.

For contrast, the same element 4 in Z_12
has order 12/gcd(4,12) = 12/4 = 3 as
well - same answer, different arithmetic
(6/2 here, 12/4 there).  The formula does
the thinking; only the gcd changes.
```

- An element's order always divides the group order (Lagrange) - so in a group of order 6 the only possible element orders are 1, 2, 3 and 6.
- A group of prime order p is cyclic, and EVERY non-identity element generates it (orders must divide p: only 1 and p).
- The Klein four-group V has order 4 with all three non-identity elements of order 2 - proving order 4 does not force an element of order 4.
- S_3's six elements split into orders: identity (1), three transpositions (order 2), two 3-cycles (order 3).

**Solved example - the generator count:** worked slowly, step by step.

1. Question: how many generators does Z_10 have, and what are they?
2. A generator must have order 10 = n, and order of k is n/gcd(k,n) - so we need gcd(k, 10) = 1.
3. Check 1..10: coprime to 10 are 1, 3, 7, 9 (2, 4, 6, 8 share factor 2; 5 shares 5; 10 is 0).
4. So phi(10) = 4 generators: 1, 3, 7, 9.
5. Final answer: four generators (1, 3, 7, 9) - and adding any of them repeatedly visits all ten elements, including 0 at step 10.

**Solved example - the permutation order:** worked slowly, step by step.

1. Question: what is the order of the permutation (1 2)(3 4 5) in S_5?
2. Cycle lengths: 2 and 3.
3. Applying the permutation k times returns every cycle to start exactly when k is a multiple of each cycle length - the smallest such k is lcm(2, 3) = 6.
4. Check the shape: (1 2) needs an even count, (3 4 5) needs a multiple of 3; 6 is the first number that is both.
5. Final answer: 6.

**GATE-level points:** what the exam does with this topic.

- Three formulas answer most group questions: order of k in Z_n = n/gcd(k,n); generators = phi(n); permutation order = lcm of cycle lengths.
- The named examples to recognise on sight: Z_n (cyclic), Klein V (all order 2, order 4, abelian, not cyclic), S_3 (order 6, smallest non-abelian).
- 'Number of elements of order d' questions in cyclic groups: elements of order d exist only when d divides n, and then there are phi(d) of them - a 2-mark regular.

**Common mistakes:** avoid these and half the wrong options die.

- Confusing the order of an element with the order of the group - one divides the other, they are not the same number.
- Forgetting the identity has order 1 (by the smallest-positive definition, not 0).
- Counting generators as n - 1 instead of phi(n) - only coprime elements generate Z_n.
- Adding cycle lengths instead of taking the lcm for permutation orders.

> **Quick revision:** *Abelian = commutative. Order of k in Z_n = n/gcd(k,n); generators = phi(n) (coprime residues). Klein V: order 4, all three non-identity elements order 2, not cyclic. S_3: order 6, smallest non-abelian; element orders 1, 2, 3. Permutation order = lcm of cycle lengths: (12)(345) has order 6. Prime-order groups are cyclic; every non-identity element generates.*

## Section 3.3 - Subgroups, Cosets and Lagrange's Theorem

A subgroup is a group hiding inside a group, closed under the operation and inverses. Lagrange's theorem is the master counting rule: in a finite group, the order of every subgroup - and of every element - divides the order of the group.

**What it means:** H is a subgroup of G when H is a subset containing the identity that is closed under products and inverses. A coset aH collects a * h over all h in H; cosets tile the group into equal-size blocks, and that tiling is the proof of Lagrange: |G| = |H| x (number of cosets).

**Why it is needed:** Lagrange turns order questions into divisibility questions: possible subgroup orders, possible element orders, whether a group of a given size can contain an element of another size - GATE's favourite group 2-marks are direct applications.

**How it works:** (1) Possible subgroup orders of a group of order n: the divisors of n (necessary; for each divisor a subgroup need not EXIST - only its possibility is guaranteed). (2) Possible element orders: the divisors of n as well, since the powers of an element form a subgroup. (3) The coset tiling: every group of order 6, say, splits into cosets of a subgroup of order 3 as 2 blocks of 3 (or order 2 as 3 blocks of 2). (4) The quick subgroup test: a non-empty subset H is a subgroup when a, b in H implies a * b' in H (one-line test).

**Lagrange arithmetic (all verified):**

```text
GROUP ORDER 12
  possible subgroup orders: 1, 2, 3,
    4, 6, 12 (divisors of 12)
  possible element orders: same list
  (an element of order 8 is IMPOSSIBLE:
   8 does not divide 12)

GROUP ORDER 15
  divisors: 1, 3, 5, 15
  - a group of order 15 cannot contain
    an element of order 6? Correct -
    and none of order 4 either.

COSSET TILING in Z_6 (addition),
subgroup H = {0, 3} (order 2):
  cosets:  H       = {0, 3}
           1 + H   = {1, 4}
           2 + H   = {2, 5}
  three cosets x size 2 = 6 = |G| -
  the group tiles COMPLETELY, with no
  overlaps.  |G| / |H| = 3 cosets.

THE CAUTION
  Lagrange gives NECESSARY conditions:
  every subgroup order divides |G|.
  It does NOT promise that a subgroup
  of every divisor size exists (order 4
  groups have no order-3 subgroup even
  though... 3 does not divide 4 anyway -
  in groups of order 12, one needs more
  than Lagrange to decide whether an
  order-6 subgroup exists).
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Subgroup** | a subset of G that is itself a group under the same operation; it must contain the identity and be closed under products and inverses. |
| **Proper subgroup** | a subgroup that is neither the trivial {e} nor the whole group; Z_6 has proper subgroups {0,3} and {0,2,4}. |
| **Coset** | a * H = {a * h : h in H}; in abelian groups all cosets look like translations - the tiling blocks of the group. |
| **Lagrange's theorem** | the order of every subgroup divides the order of the finite group; equivalently \|G\| = \|H\| x number of cosets. |
| **Element order divides group order** | the powers of an element form a cyclic subgroup, so its order divides \|G\| - the most-used corollary in exams. |
| **Necessary vs sufficient** | dividing is necessary for a subgroup to exist, not a promise that it does - the exam's favourite subtlety. |

**Simple example:** logic first - convert every 'can a group of order n have...' question into divisibility of n, then check the wording: 'possible' means divides, 'must exist' is a stronger claim.

**Divisibility as the answer:**

```text
"Can a group of order 10 contain an
 element of order 4?"

Element order -> powers of the element
-> a cyclic subgroup of order 4.

Lagrange: 4 must divide 10.  10 / 4 is
not an integer.  IMPOSSIBLE.

"Can a group of order 10 contain a
subgroup of order 5?"  5 divides 10 ->
POSSIBLE by Lagrange - and in fact every
group of order 10 MUST contain one (the
element orders do the work) - but that
stronger claim is Sylow's business, one
level beyond GATE.
```

- The trivial subgroup {e} and G itself always exist; proper subgroups are the interesting ones.
- Z_6's subgroup lattice: {0}, {0,3}, {0,2,4}, Z_6 - orders 1, 2, 3, 6, exactly the divisors of 6.
- Cosets of a subgroup all have the same size as the subgroup (the map h -> a*h is a bijection) - the engine behind |G| = |H| x cosets.
- Groups of prime order p have NO proper non-trivial subgroups (nothing between 1 and p divides p) and are cyclic.

**Solved example - the possible-orders question:** worked slowly, step by step.

1. Question: a group has order 12. Which of these cannot be the order of an element: 2, 3, 4, 6, 8?
2. Element order must divide the group order (its powers form a subgroup).
3. Divisors of 12: 1, 2, 3, 4, 6, 12.
4. 2, 3, 4 and 6 divide 12 - all possible; 8 does not divide 12.
5. Final answer: 8 is impossible.

**Solved example - the coset tiling:** worked slowly, step by step.

1. Question: in Z_6 with H = {0, 2, 4}, list the cosets and count them.
2. 0 + H = {0, 2, 4}; 1 + H = {1, 3, 5}.
3. No third coset appears - 2 + H = {2, 4, 6=0} = H again; cosets repeat or tile, never overlap partially.
4. Number of cosets = |G| / |H| = 6 / 3 = 2.
5. Final answer: two cosets, H itself and {1, 3, 5} - the evens and the odds of Z_6, a complete tiling.

**GATE-level points:** what the exam does with this topic.

- The two Lagrange questions: list possible subgroup/element orders (divisors of |G|) and eliminate impossible ones (non-divisors) - instant marks.
- The subgroup lattice of Z_6 (one subgroup per divisor) is the standard picture; cyclic groups have exactly one subgroup per divisor of the order.
- Watch the wording: 'possible' (divides - Lagrange suffices) vs 'must exist' (needs more) - the trap lives between those two words.

**Common mistakes:** avoid these and half the wrong options die.

- Reading Lagrange as 'a subgroup of every divisor size exists' - only possibility is guaranteed.
- Forgetting the trivial subgroup {e} and G itself when listing subgroups.
- Computing cosets that 'overlap a bit' - cosets are equal or disjoint, and the check is redoing the arithmetic.
- Applying Lagrange to element orders in infinite groups - the theorem is finite.

> **Quick revision:** *Subgroup: contains e, closed under products and inverses. Lagrange: |H| divides |G|; |G| = |H| x #cosets; element orders divide |G|. Z_6 subgroups: {0}, {0,3}, {0,2,4}, Z_6. Cosets tile without overlap (Z_6, H={0,2,4}: evens and odds). Prime order: cyclic, no proper non-trivial subgroups. Dividing is necessary, not sufficient for existence.*

## Section 3.4 - GATE Patterns: Tables, Roots of Unity and Quick Tests

The exam recycles a small set of concrete structures: operation tables to classify, the cube roots of unity as a group under multiplication, the Klein four-group, and the standard number systems. This lesson collects the patterns and the quick tests.

**What it means:** the cube roots of unity 1, omega, omega-squared (omega a primitive cube root, omega^3 = 1) form a cyclic group of order 3 under multiplication: omega generates, omega squared is its inverse. The Klein four-group V = {e, a, b, c} has every element self-inverse. A table question hands you a partially filled operation table and asks for a missing entry or the family name.

**Why it is needed:** these exact examples carry most algebra marks: the roots of unity appear with the identity 1 + omega + omega-squared = 0 (used in gate checks), and table classification is a five-step recipe students can execute in under a minute.

**How it works:** (1) Roots of unity: omega^3 = 1, so omega's order is 3; 1 + omega + omega^2 = 0 (sum of all roots of x^3 = 1); the group is {1, omega, omega^2} - closed, every element invertible. (2) Klein four-group: a^2 = b^2 = c^2 = e and a*b = c, b*c = a, c*a = b - order 4, abelian, not cyclic. (3) Table tests: identity (the row/column copying the header), inverses (e once per row and column), commutativity (table symmetric across the diagonal), associativity (given or tested on triples). (4) Quick eliminations for multiple choice: if the table is not symmetric, the structure is not abelian - done.

**The classic structures side by side:**

```text
CUBE ROOTS OF UNITY (under x)
  elements  1, w, w^2   with w^3 = 1
  orders    1: 1;  w: 3;  w^2: 3
  identity  1;   inverses: w <-> w^2
  KEY IDENTITY:  1 + w + w^2 = 0
  (the sum of ALL roots of x^3 = 1)
  => a cyclic group of order 3.

KLEIN FOUR-GROUP  V = {e, a, b, c}
     x |  e  a  b  c
   ---------------
     e |  e  a  b  c
     a |  a  e  c  b      every element
     b |  b  c  e  a      SELF-INVERSE
     c |  c  b  a  e      (diagonal all e)
  symmetric table -> abelian
  no element of order 4 -> NOT cyclic
  (contrast Z_4, which is cyclic)

TABLE QUICK TESTS
  identity  : the row AND column that
              copy the header
  commutative: table symmetric across
              the main diagonal
  inverses  : e appears exactly once
              in each row and column
  group     : identity + inverses +
              (associativity) -> group;
              symmetry -> abelian
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Roots of unity** | complex solutions of x^n = 1; for n = 3: 1, omega, omega^2 - a cyclic group of order 3 under multiplication. |
| **1 + omega + omega^2 = 0** | the sum identity of the cube roots (all roots of x^3 - 1 sum to zero); GATE uses it in algebra and complex-number questions. |
| **Klein four-group** | {e, a, b, c} with every element self-inverse: abelian order 4, no element of order 4, not cyclic - the standard non-cyclic small group. |
| **Z_4 vs V** | both order 4, both abelian; Z_4 is cyclic (element of order 4), V is not - the pair that shows 'abelian order 4' splits into two groups. |
| **Table symmetry** | a commutative operation has a table symmetric across the main diagonal - the five-second abelian test. |

**Simple example:** logic first - classify from the table outward: identity, then symmetry, then inverses; associativity is the last thing to doubt (usually given).

**Reading a table under exam pressure:**

```text
Given:  4 x 4 table, diagonal all e,
headers repeated in row 2: a*a = e,
a*b = c, a*c = b...

Step 1  e is the identity (row e copies
        the header).
Step 2  table symmetric?  yes (a*b = c
        and b*a = c...)  -> abelian.
Step 3  e in every row exactly once
        -> every element invertible.
Step 4  recognise the SHAPE: diagonal
        all e, order 4 -> Klein V.

Conclusion in 30 seconds: an abelian
group of order 4 that is NOT cyclic -
the table was V all along.
```

- Any group of order 2 or 3 is cyclic (prime order); order 4 splits into Z_4 and the Klein four-group - the first fork in group theory.
- In ANY group the identity is its own inverse; elements equal to their own inverses satisfy a^2 = e.
- The inverse of a product reverses the order: (a*b)' = b' * a' - the socks-and-shoes rule (dress in order, undress in reverse).
- Complex-number questions: omega = -1/2 + i(sqrt3)/2, and multiplying by omega rotates the plane by 120 degrees - the geometric face of the group {1, omega, omega^2}.

**Solved example - the roots-of-unity identity:** worked slowly, step by step.

1. Question: given omega is a primitive cube root of unity, evaluate 1 + omega + omega-squared, and state the order of omega.
2. All three numbers solve x^3 = 1, whose left side factors as (x - 1)(x^2 + x + 1).
3. omega and omega^2 are the roots of x^2 + x + 1, so their sum is -1 and product is 1; adding the root x = 1 gives 1 + omega + omega^2 = 0.
4. omega's order: omega^1, omega^2 are not 1, and omega^3 = 1 - order exactly 3.
5. Final answer: 0, and order 3 - the two facts GATE extracts from this group.

**Solved example - the socks-and-shoes inverse:** worked slowly, step by step.

1. Question: in a group, express the inverse of a * b in terms of a' and b'.
2. Test the candidate b' * a': (a * b) * (b' * a') = a * (b * b') * a' = a * e * a' = a * a' = e.
3. The candidate a' * b' fails in general: (a*b)*(a'*b') cannot be rearranged to e unless the group is abelian.
4. So the inverse of a product reverses the order - like socks and shoes: put socks on first, take them off last.
5. Final answer: (a * b)' = b' * a'; equal to a' * b' only in abelian groups.

**GATE-level points:** what the exam does with this topic.

- The roots of unity, Klein V, Z_n arithmetic and Lagrange divisibility are the four question sources of this topic - all four are trained in this chapter.
- Table questions reward the fixed recipe: identity, symmetry, inverses, then name the group - never start with associativity.
- Complex roots also surface in the number-system true/false family ('the complex numbers form a group under multiplication' - no: 0 has no inverse).

**Common mistakes:** avoid these and half the wrong options die.

- Writing 1 + omega + omega^2 = 1 - the sum is 0, and it is worth one full mark to know it cold.
- Assuming every abelian group is cyclic - V is the standing counterexample.
- Inverting products without reversing the order: (a*b)' is b'*a', not a'*b'.
- Calling C (all complex numbers) a group under multiplication - the zero must be removed first.

> **Quick revision:** *Roots of unity: {1, w, w^2} cyclic of order 3; 1 + w + w^2 = 0; w and w^2 inverse pairs. Klein V: order 4, all self-inverse, abelian, NOT cyclic (Z_4 is its cyclic cousin). Table recipe: identity row/column, symmetry = abelian, e once per row = inverses. (a*b)' = b'*a'. C-{0} is a group under x; C is not (0). Prime order: cyclic; order 4: Z_4 or V.*

## Chapter 3 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the axioms and counting rules, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Binary operation** | a rule * on a set S with a * b in S for all a, b (closure) - the entry ticket of the whole subject. |
| **Associativity** | (a * b) * c = a * (b * c): the grouping of a chain is irrelevant - the law that lets products of many elements be written without brackets. |
| **Identity** | the element e with e * a = a * e = a for every a; unique when it exists (two identities would cancel each other into one). |
| **Inverse** | for each a, an element a' with a * a' = a' * a = e; in a group every element has exactly one. |
| **Semigroup / monoid / group** | closed+associative / +identity / +inverses: the nesting every GATE table question turns on. |
| **Free monoid** | all strings over an alphabet under concatenation, identity the empty string - the monoid that formal language theory is built on. |
| **Abelian group** | a group with a * b = b * a for all pairs; Z_n and V are abelian, S_3 and matrix groups are not. |
| **Order of a group** | the number of its elements: \|Z_n\| = n, \|V\| = 4, \|S_3\| = 6 (three items give 3! arrangements). |
| **Order of an element** | the smallest k > 0 with g^k = e; in Z_n it is n / gcd(k, n); the identity always has order 1. |
| **Cyclic group** | generated by one element: g, g^2, ..., g^n = e covers everything; every cyclic group is abelian (powers of g commute). |
| **Generator** | an element of order exactly n in a group of order n; Z_n has phi(n) of them (the numbers coprime to n). |
| **Euler's totient phi(n)** | the count of integers 1..n coprime to n: phi(6) = 2, phi(8) = 4, phi(10) = 4 - the generator count of Z_n. |
| **Subgroup** | a subset of G that is itself a group under the same operation; it must contain the identity and be closed under products and inverses. |
| **Proper subgroup** | a subgroup that is neither the trivial {e} nor the whole group; Z_6 has proper subgroups {0,3} and {0,2,4}. |
| **Coset** | a * H = {a * h : h in H}; in abelian groups all cosets look like translations - the tiling blocks of the group. |
| **Lagrange's theorem** | the order of every subgroup divides the order of the finite group; equivalently \|G\| = \|H\| x number of cosets. |
| **Element order divides group order** | the powers of an element form a cyclic subgroup, so its order divides \|G\| - the most-used corollary in exams. |
| **Necessary vs sufficient** | dividing is necessary for a subgroup to exist, not a promise that it does - the exam's favourite subtlety. |
| **Roots of unity** | complex solutions of x^n = 1; for n = 3: 1, omega, omega^2 - a cyclic group of order 3 under multiplication. |
| **1 + omega + omega^2 = 0** | the sum identity of the cube roots (all roots of x^3 - 1 sum to zero); GATE uses it in algebra and complex-number questions. |
| **Klein four-group** | {e, a, b, c} with every element self-inverse: abelian order 4, no element of order 4, not cyclic - the standard non-cyclic small group. |
| **Z_4 vs V** | both order 4, both abelian; Z_4 is cyclic (element of order 4), V is not - the pair that shows 'abelian order 4' splits into two groups. |
| **Table symmetry** | a commutative operation has a table symmetric across the main diagonal - the five-second abelian test. |
| **Algebraic structure** | a set with operations obeying named axioms - the semigroup/monoid/group ladder being the one-operation case GATE tests. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Semigroup -> monoid -> group** | closed+associative; +identity; +inverses - each family contains the next (nesting). |
| **Example table** | (N,+) monoid; (Z,+) group; (Z,x) monoid (0 fails); (Q-{0},x) group; even integers under x: semigroup; strings: free monoid; Z_p-{0} under x: group iff p prime. |
| **Order of k in Z_n = n / gcd(k, n)** | order of 2 in Z_10 = 5; of 5 in Z_10 = 2; of 4 in Z_6 = 3. |
| **Generators of Z_n = phi(n) elements** | Z_6: 2 (1, 5); Z_8: 4 (1, 3, 5, 7); Z_10: 4 (1, 3, 7, 9). |
| **Permutation order = lcm of cycle lengths** | (12)(345): lcm(2, 3) = 6. |
| **Lagrange: \|H\| divides \|G\|; element orders divide \|G\|** | order 12: subgroups/elements only of orders 1, 2, 3, 4, 6, 12; order 8 element impossible. |
| **\|G\| = \|H\| x number of cosets** | Z_6 with H = {0, 2, 4}: two cosets (evens, odds). |
| **1 + omega + omega^2 = 0** | cube roots of unity form a cyclic group of order 3 under multiplication. |
| **(a * b)' = b' * a'** | socks and shoes: undress in reverse order. |

### Important concepts

- The hierarchy is tested by which axiom fails - one witness settles each question.
- Modular arithmetic converts group questions to gcd arithmetic: orders, generators, inverses.
- The named small groups: Z_n (cyclic), Klein V (order 4, not cyclic), S_3 (order 6, smallest non-abelian), roots of unity (order 3).
- Lagrange turns existence questions into divisibility questions - necessary, not sufficient.
- Cosets tile a group into equal blocks; that tiling is the proof and the picture of Lagrange.
- Table classification is a fixed recipe: identity, symmetry, inverses, name the group.

### Common mistakes

- Believing every monoid is a group - inverses are the extra axiom, and (Z, x) is the standing counterexample.
- Testing the identity on one element only - e must work on BOTH sides for EVERY element.
- Assuming an operation must be commutative - the hierarchy says nothing about it; matrix and permutation groups refuse.
- Forgetting that multiplication mod n loses inverses exactly when elements share factors with n (composite n).
- Confusing the order of an element with the order of the group - one divides the other, they are not the same number.
- Forgetting the identity has order 1 (by the smallest-positive definition, not 0).
- Counting generators as n - 1 instead of phi(n) - only coprime elements generate Z_n.
- Adding cycle lengths instead of taking the lcm for permutation orders.
- Reading Lagrange as 'a subgroup of every divisor size exists' - only possibility is guaranteed.
- Forgetting the trivial subgroup {e} and G itself when listing subgroups.
- Computing cosets that 'overlap a bit' - cosets are equal or disjoint, and the check is redoing the arithmetic.
- Applying Lagrange to element orders in infinite groups - the theorem is finite.
- Writing 1 + omega + omega^2 = 1 - the sum is 0, and it is worth one full mark to know it cold.
- Assuming every abelian group is cyclic - V is the standing counterexample.
- Inverting products without reversing the order: (a*b)' is b'*a', not a'*b'.
- Calling C (all complex numbers) a group under multiplication - the zero must be removed first.
- Memorising structures as names only - GATE hands you a TABLE or a set with an operation, and the axioms must be checked in the given costume.

### GATE examination notes

- Monoids and groups is a compact official topic - the question families are: classify the structure, order/generator arithmetic, Lagrange divisibility, and the named examples.
- The free monoid (strings under concatenation) connects directly to Theory of Computation's languages - the same object, two syllabus homes.
- All practice questions below are original GATE-style items; every order and count was verified by computation.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) What is the identity element of (Z_5, + mod 5)?

- (A) 1
- (B) 5
- (C) 0
- (D) does not exist

**Q2.** (E) (N, +) is a monoid but not a group because:

- (A) addition is not associative on N
- (B) N has no identity for addition
- (C) elements of N have no additive inverses in N
- (D) addition is not commutative on N

**Q3.** (M) What is the order of the element 2 in (Z_6, +)?

- (A) 2
- (B) 3
- (C) 6
- (D) 1

**Q4.** (M) How many generators does Z_8 have?

- (A) 2
- (B) 3
- (C) 4
- (D) 7

**Q5.** (M) Which is a group?

- (A) (Z, x)
- (B) (Q, x)
- (C) (Q - {0}, x)
- (D) (even integers, x)

**Q6.** (M) The smallest non-abelian group has order:

- (A) 4
- (B) 5
- (C) 6
- (D) 8

**Q7.** (H) A group has order 15. Which element order is IMPOSSIBLE?

- (A) 3
- (B) 5
- (C) 6
- (D) 15

**Q8.** (H) What is the order of the permutation (1 2)(3 4 5) in S_5?

- (A) 5
- (B) 6
- (C) 2
- (D) 30

**Q9.** (H) Which can NOT be the order of a subgroup of a group of order 12?

- (A) 4
- (B) 6
- (C) 8
- (D) 12

**Q10.** (H) In {1, omega, omega-squared} under multiplication, the order of omega is:

- (A) 1
- (B) 2
- (C) 3
- (D) omega has no order

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **C** | 0 + a = a for every residue; additive identity is 0. |
| 2 | **C** | Identity 0 is in N, but negatives are not - e.g. 3 has no x in N with 3 + x = 0. |
| 3 | **B** | n/gcd(k,n) = 6/gcd(2,6) = 6/2 = 3: 2, 4, 6 = 0. |
| 4 | **C** | phi(8) = 4: the residues coprime to 8 are 1, 3, 5, 7. |
| 5 | **C** | Removing 0 gives every element a multiplicative inverse; the others fail on 0 or lack an identity. |
| 6 | **C** | All groups of order up to 5 are abelian; S_3 (order 6) is the first non-abelian one. |
| 7 | **C** | Element orders must divide 15; 6 does not (divisors: 1, 3, 5, 15). |
| 8 | **B** | lcm of cycle lengths: lcm(2, 3) = 6. |
| 9 | **C** | By Lagrange the subgroup order must divide 12; 8 does not. |
| 10 | **C** | omega^3 = 1 and no smaller power works - order 3 (also: 1 + omega + omega^2 = 0). |

</details>
