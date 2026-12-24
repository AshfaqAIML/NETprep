# Chapter 3 - Regular and Context-Free Languages: the Pumping Lemma

> Subject: Theory of Computation (Section 6 of the CS paper)
> Place in the textbook: Theory of Computation Volume, Chapter 3 of 4
> Covers the official topic: regular and context-free languages, pumping lemma
> Prepared: 16 December 2026

Chapters 1 and 2 built machines; this chapter draws their borders. The tool is elegant: every long string in a regular (or context-free) language must contain a stretch that can be pumped - repeated forever - without leaving the language. Find one long string that cannot be pumped, and the language is outside the class.

How this chapter works: five lessons. The class zoo first - which languages sit where, with the standard witnesses on display. Then the closure and decision properties: what constructions regular and context-free languages admit, including the product construction for intersection and the two CFLs whose intersection is not context-free. Then the two pumping lemmas - the regular one proved on 0^n 1^n with every split enumerated, the CFL one on a^n b^n c^n with the window argument. And finally Myhill-Nerode: distinguishability of prefixes, the infinite-family test, and its twin life as the minimisation algorithm.

Prerequisites: Chapters 1-2 fully absorbed (the curriculum's orderNote is explicit about this). The exam habit for this chapter: a pumping-lemma proof is a TEMPLATE - choose the string, examine every split, find the pumping that breaks - and the template is drilled here until it is mechanical, with the project's checker enumerating every split behind every claim.

## Section 3.1 - The Class Zoo: What Sits Where

Three fenced regions and their canonical animals: the regular languages, the context-free ones, and the wild beyond. Knowing the standard residents by name is half the exam.

**What it means:** REGULAR (the finite automata's class): strings ending in 01, even-1s, no-00, a*b*, palindromes OF BOUNDED LENGTH, every finite language. CONTEXT-FREE but not regular: a^n b^n (counting one pair), palindromes (unbounded mirrors), w c w-reversed (one mirror around a centre). NOT context-free: a^n b^n c^n (two independent counts), w w (unmarked mirror - no centre to steer by), and everything undecidable (Chapter 4's world). The inclusions are strict: regular inside context-free inside everything, each fence proven by a pumping lemma.

**Why it is needed:** 'Is this language regular / context-free?' is the subject's most repeated yes/no family, and the answers are remembered as residents of the zoo, not re-derived each time: a^n b^n is the canonical counting witness, a^n b^n c^n doubles it, w c w-reversed vs w w is the marked-vs-unmarked mirror pair (one centre symbol changes the class!). The pumping lemmas of Sections 3.3-3.4 are the fence-builders; this lesson is the map.

**How it works:** (1) Test for a bounded memory need: can a fixed set of prefix-facts decide membership (regular)? (2) Test for ONE unbounded counter or mirror (context-free). (3) Two independent counters, or an unmarked mirror, exceed the stack. (4) Cross-check with closure: L1 = a^n b^n c^m and L2 = a^n b^m c^n are context-free, but their intersection is a^n b^n c^n - not context-free (Section 3.2's verified computation) - a fence drawn algebraically.

**The zoo, cage by cage:**

```text
REGULAR (DFA says so)
  ends in 01; even # of 1s
  no two 0s; a*b*; 1*0*
  any FINITE language
  palindromes up to
    length 100 (finite:
    a DFA of 2^101-ish
    states exists)

CONTEXT-FREE, NOT
  REGULAR (one counter
  or one mirror):
  a^n b^n       (count)
  palindromes   (mirror,
                 no centre)
  w c w^R       (mirror
                 around c)
  a^n b^n c^m   (ONE
                 counter +
                 free c's)

NOT CONTEXT-FREE
  a^n b^n c^n   (TWO
                 independent
                 counts)
  w w           (unmarked
                 mirror)
  a^n b^n a^n

THE MARKED-MIRROR PAIR
  w c w^R : CFL
  w w     : NOT CFL
  - one centre symbol
    is the whole fence:
    the stack pops
    against a KNOWN
    centre; without
    the c, the pop
    start is a guess
    no PDA can verify.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **The zoo habit** | classify by shape: fixed memory (regular), one counter/mirror (CFL), two counters or unmarked repetition (beyond). |
| **Counting witness** | a^n b^n: the canonical CFL-not-regular exhibit - one equality to maintain, one stack suffices. |
| **Double-counting witness** | a^n b^n c^n: two equalities, one stack short - the canonical not-CFL exhibit. |
| **Marked vs unmarked mirror** | w c w^R (context-free) vs w w (not): the centre marker tells the PDA when to switch from pushing to popping. |
| **Finite languages** | always regular: a DFA can hard-wire every member - and hence every bounded version of an unbounded language is regular. |
| **Strict inclusions** | regular inside CFL inside everything: each fence has a pumping-lemma proof and a named witness on the outside. |

**Simple example:** logic first - count the unbounded obligations: zero (regular), one (CFL), two or an unmarked mirror (beyond).

**Classifying six languages in one pass:**

```text
L = a*b*           REGULAR
  (no obligation:
   order, no counts)

L = a^n b^n        CFL, not regular
  (one count)

L = a^n b^n c^m    CFL, not regular
  (one count + free
   tail; Chapter 2's
   grammar G4)

L = a^n b^n c^n    NOT CFL
  (two counts)

L = w c w^R        CFL, not regular
  (mirror with a
   centre mark)

L = w w            NOT CFL
  (mirror without
   a mark)

THE COUNTING RULE
  obligations =
  independent
  equalities to keep
  stack cells can
  keep ONE at a time
  -> 1: CFL ok
  -> 2: not CFL
```

- Complements of zoo members stay inside their class (regular and CFL both closed under complement - the CFL case is subtle but true); intersections can DROP a class (Section 3.2's verified witness).
- The bounded version of any language is regular: palindromes of length at most 100 form a finite set - finiteness is a class all its own at the bottom.
- w c w-reversed's PDA (Chapter 2's PDA2) is the constructive proof of its context-freeness; w w's non-context-freeness needs the CFL pumping lemma (Section 3.4's template applies identically).
- Every zoo placement in this card is backed either by a machine in Chapters 1-2 or by a pumping lemma proved in this chapter - nothing here is folklore.

**Solved example - one symbol, one class:** worked slowly, step by step.

1. Question: a^n b^n c^m is context-free - why does adding ONE equality to it break the class?
2. Chapter 2 built the grammar: S -> Sc | T; T -> aTb | eps - one counter (a's = b's) plus free c's: context-free.
3. Requiring m = n too (a^n b^n c^n) adds a SECOND equality to maintain - but the stack empties when the c-check begins: the a-count is gone.
4. The stack can save one number (the a's) and spend it once (on the b's); the c's have nothing left to be checked against.
5. Final answer: one stack cell counts one obligation; two simultaneous equalities exceed the organ - the fence that Sections 3.3-3.4 prove formally.

**Solved example - the centre-mark fence:** worked slowly, step by step.

1. Question: why is w c w-reversed context-free but w w not?
2. PDA2 pushed w, consumed the KNOWN centre c, then popped against the reversed input - the mark announces the phase switch.
3. For w w the machine must GUESS where the first w ends; a wrong guess is indistinguishable from a right one at the moment of commitment.
4. Formally: the CFL pumping lemma (Section 3.4) applied to w w finds, in any long member, a pumpable middle that breaks the mirror - the proof is the same template as a^n b^n c^n's.
5. Final answer: the centre symbol is the difference between a phase switch (PDA-friendly) and an unverifiable guess (PDA-impossible) - the cleanest one-symbol class change in the syllabus.

**GATE-level points:** what the exam does with this topic.

- Classification batteries: five languages, five classes - the zoo residents (a^n b^n, a^n b^n c^n, w c w^R, w w, a*b*) ARE the options.
- Trap items: 'palindromes are never regular' (false: bounded ones are; and eps is always a member); 'a^n b^n c^m is not context-free' (false: one counter only).
- Bridge items: which Chapter 2 machine witnesses each membership claim (PDA2 for w c w^R, G4 for a^n b^n c^m).

**Common mistakes:** avoid these and half the wrong options die.

- Calling a^n b^n c^m non-context-free - it has ONE equality; only the second one breaks the class.
- Believing a PDA can peek below the stack top to re-check the a-count during the c-phase - the count is spent; that is the entire proof of the fence.
- Confusing 'finite' with 'regular' - finite implies regular, but regular does not imply finite (a*b*).
- Forgetting that the class of a language can change with ONE symbol: w c w^R vs w w is the standing counterexample.

> **Quick revision:** *Regular: fixed-memory facts (endings, parity, no-00, a*b*, finite languages, bounded anything). CFL not regular: a^n b^n, palindromes, w c w^R, a^n b^n c^m (one counter/mirror). Not CFL: a^n b^n c^n (two counts), w w (unmarked mirror). Rule: 0 obligations = regular, 1 = CFL, 2/unmarked = beyond. The c in w c w^R is the phase mark; w w lacks it.*

## Section 3.2 - Closure and Decision Properties

Two tables govern the algebra of the classes: which operations preserve membership, and which questions about a machine are decidable. Regular languages are rich in both; context-free languages lose exactly the intersection-complement pair - and one verified example shows the loss.

**What it means:** REGULAR closure: union, intersection, complement, difference, concatenation, star, reversal, homomorphism - all preserved, most with direct machine constructions (union: new start with epsilons; complement: swap accepting and non-accepting states - a DFA-only trick; intersection: the PRODUCT machine running both DFAs in parallel). CFL closure: union, concatenation, star, reversal, homomorphism - preserved by grammar surgery - but NOT intersection and NOT complement. The witness: L1 = a^n b^n c^m and L2 = a^n b^m c^n are context-free, but L1 intersect L2 = a^n b^n c^n, which is not: the checker enumerates every string of length at most 6 in both languages and finds exactly eps, abc, aabbcc - the a^n b^n c^n pattern.

**Why it is needed:** closure questions are cheap marks ('CFLs are closed under union but not intersection - TRUE') and the product construction is a standing constructive item. Decision properties close the loop: for DFAs, emptiness (is any accepting state REACHABLE?), finiteness (is there a reachable cycle that can reach an accepting state?), membership (simulate) and equivalence (minimise both and compare) are all decidable; for CFGs, membership (CYK) and emptiness (reachability of a productive variable) are decidable, but EQUIVALENCE of CFGs is not.

**How it works:** (1) Product construction for intersection: states are pairs, each step feeds both machines; accept on both accepting. Even-1s x ends-01: 6 reachable pair-states, accepting exactly where both agree - verified cell by cell. (2) Emptiness: BFS from the start; is any accepting state reached? The ends-01 machine reaches S2 (non-empty); a machine whose only accepting state is unreachable accepts nothing - verified. (3) The CFL intersection witness: enumerate to length 6 - {eps, abc, aabbcc} - exactly the double-count pattern.

**The product machine and the CFL's lost property:**

```text
PRODUCT (intersection),
  verified on all
  strings to length 6:
  even-1s DFA x
  ends-01 DFA
  states: 6 reachable
  pairs
    (A,S0) (A,S1) (A,S2)
    (B,S0) (B,S1) (B,S2)
  accepting: pairs with
    A AND S2: (A,S2)
  accepts: 101, 0101,
    101101, 1001101...
  (even 1s AND ends 01
   - every verdict
   machine-checked)

CFL INTERSECTION
  L1 = a^n b^n c^m  (CFL)
  L2 = a^n b^m c^n  (CFL)
  L1 & L2 = a^n b^n c^n
    (NOT CFL!)

  verified: all strings
  of length <= 6 in
  BOTH languages:
     eps, abc, aabbcc
  - exactly the double-
    count pattern.

  => CFLs are NOT
     closed under
     intersection
  => (by De Morgan)
     not under
     complement either.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Product construction** | states are pairs; run both DFAs in lockstep; accept iff both accept - the intersection machine, verified here on 6 reachable pairs. |
| **Complement trick (DFA)** | swap accepting and non-accepting states: the machine must be COMPLETE (trap states) for the swap to be sound. |
| **CFL closure list** | union, concatenation, star, reversal, homomorphism: yes; intersection, complement, difference: no - the L1/L2 witness carries the whole story. |
| **Emptiness decision** | BFS from the start state: non-empty iff an accepting state is reachable - the orphan-accept machine is the cautionary example. |
| **Equivalence of DFAs** | minimise both, compare: decidable; equivalence of CFGs: undecidable - the boundary this table draws for Chapter 4. |
| **De Morgan consequence** | closed under union + complement would GIVE intersection (and vice versa); since intersection fails, complement must fail too. |

**Simple example:** logic first - complement-swap needs a complete DFA (add traps first); intersection needs the product machine; and a CFL 'not closed' claim needs a witness, never a shrug.

**Decidability, the two rows:**

```text
QUESTION          REGULAR (DFA)   CFG
membership        YES - simulate  YES - CYK
                  (O(|w|))        (O(n^3))
emptiness         YES - is an    YES - any
                  accept state   productive,
                  reachable?     reachable
                                 variable?
finiteness        YES - cycle    YES -
                  analysis       (pump-free)
equivalence       YES -         NO
                  minimise +
                  compare
"is L = Sigma*?"  YES            NO

  WHY DFA EMPTINESS
  WORKS: reachable
  states = the
  futures that CAN
  happen; an
  unreachable
  accept state is
  furniture, not
  function.

  WHY CFG
  EMPTINESS WORKS:
  mark variables
  that derive SOME
  terminal string;
  climb backwards;
  S marked = non-
  empty.
```

- The complement swap is a DFA-only luxury: an NFA's accepting swap needs determinisation first (the subset construction), and a PDA's is impossible in general.
- Regular languages are closed under difference too (A - B = A intersect complement-B) - the algebra all flows from union + complement.
- The verified intersection enumeration (eps, abc, aabbcc up to length 6) is worth memorising verbatim: it is the standard exam witness with its strings attached.
- Every decidability YES above comes with an ALGORITHM named (simulate, BFS, minimise, CYK) - Chapter 4's undecidability proofs will kill exactly the questions with no algorithm.

**Solved example - the product machine, verified:** worked slowly, step by step.

1. Question: build the DFA for 'even number of 1s AND ends in 01' and give its state count.
2. Product construction: pairs (parity-state, suffix-state); both machines step on the same symbol.
3. From (A, S0) all six pairs are reachable: the parity and suffix behaviours are independent enough to combine every way.
4. Accepting pairs: parity A and suffix S2 - exactly (A, S2).
5. Final answer: 6 reachable states (the checker walks every string to length 6 and confirms the language is exactly 'even 1s and ends 01': 101, 0101, 101101 are in; 01, 10101, 1101 are out).

**Solved example - an emptiness check, both ways:** worked slowly, step by step.

1. Question: a 4-state DFA's only accepting state S9 has no incoming transitions - is its language empty?
2. BFS from the start: the reachable states are S0, S1 and D0 - S9 is never reached.
3. No reachable accepting state: the language is EMPTY - and simulation agrees (no string to length 5 is accepted).
4. Contrast: the ends-01 machine reaches S2 in one step (input 01): non-empty.
5. Final answer: empty - the orphan accepting state is unreachable furniture; both verdicts machine-verified.

**GATE-level points:** what the exam does with this topic.

- Closure batteries: 'CFLs are closed under union' (true), 'under intersection' (false - the L1/L2 witness), 'regular languages under complement' (true - swap, after traps).
- Decision batteries: 'CFG equivalence is decidable' (false), 'DFA emptiness' (true - reachability), 'CFL membership' (true - CYK).
- Witness items: 'L1 intersect L2 for L1 = a^n b^n c^m, L2 = a^n b^m c^n' -> a^n b^n c^n (members up to length 6: eps, abc, aabbcc).

**Common mistakes:** avoid these and half the wrong options die.

- Swapping accepting states of an NFA or PDA to complement it - the trick is sound for complete DFAs only.
- Claiming CFLs are closed under complement 'because regular ones are' - the intersection witness forbids it (De Morgan).
- Confusing emptiness with infiniteness tests - emptiness is reachability; finiteness needs the cycle analysis.
- Answering closure questions from the grammar's shape - closure is about the CLASS, and the witness (never a shrug) is the proof.

> **Quick revision:** *Regular closed: union, intersection (product: 6 pairs verified), complement (swap, DFA-complete), difference, concat, star, reversal, homomorphism. CFL closed: union, concat, star, reversal, homomorphism; NOT intersection/complement: L1 = a^n b^n c^m and L2 = a^n b^m c^n are CFL; L1 and L2 = a^n b^n c^n (length <= 6 members: eps, abc, aabbcc). Decidable: DFA membership/emptiness (reachability)/finiteness/equivalence (minimise+compare); CFG membership (CYK) and emptiness (productive variables); CFG equivalence: undecidable.*

## Section 3.3 - The Regular Pumping Lemma: the 0^n 1^n Proof

A DFA has finitely many states; a long string must revisit one. Between two visits of the same state lies a loop - and a loop can be walked zero times, once, or forever. That is the whole lemma: long members must contain a pumpable loop.

**What it means:** the statement: if L is regular, there is a pumping length p such that EVERY string w in L with |w| >= p splits as w = xyz with |xy| <= p, |y| >= 1, and x y^i z in L for every i >= 0. The pigeonhole proof: on the first p + 1 symbols some state repeats; the stretch between the repeats is the loop y (within the first p + 1 symbols, so |xy| <= p and y nonempty); rerouting through that loop i times gives x y^i z - all accepted by the same machine.

**Why it is needed:** contrapositive: if SOME long member of L cannot be pumped - every legal split breaks at some i - then L is NOT regular. That is the template's engine, and 0^n 1^n is its canonical deployment: pumping deletes or repeats 0s inside the first p symbols, breaking the n = n equality. The necessary-not-sufficient warning completes the lesson: the lemma can NEVER prove regularity - every finite language is pumpable trivially... more precisely, some non-regular languages also satisfy the pumping condition, so the implication runs one way only.

**How it works:** THE TEMPLATE (four moves): (1) Assume L regular with pumping length p. (2) Choose a smart w in L with |w| >= p - for 0^n 1^n: w = 0^p 1^p. (3) The constraints force y: since |xy| <= p, y lies entirely in the 0-block: y = 0^k with 1 <= k <= p. (4) Pump to a contradiction: i = 0 gives 0^(p-k) 1^p - now p - k < p 1's count mismatch... the a-count is p - k, the 1-count p: unequal, so xz is NOT in L. Contradiction; L is not regular. The checker enumerates all 6 splits for p = 3 and confirms every one breaks.

**The proof on 0^n 1^n, with every split listed:**

```text
CLAIM: L = {0^n 1^n}
  is NOT regular.

Assume it is, with
pumping length p.
CHOOSE w = 0^p 1^p
  (in L; |w| = 2p >= p)

Every legal split
w = xyz has |xy| <= p
and |y| >= 1, so y =
0^k, 1 <= k <= p:
  x=eps  y=0      z=0^(p-1) 1^p
  x=eps  y=00     z=0^(p-2) 1^p
  x=eps  y=000    z=1^p
  x=0    y=0      z=0^(p-2) 1^p
  x=0    y=00     z=1^p
  x=00   y=0      z=1^p
  (at p = 3: exactly
   SIX splits - all
   machine-listed)

PUMP EACH ONE DOWN
  i = 0: xz =
  0^(p-k) 1^p
  p-k zeros vs p
  ones: UNEQUAL ->
  xz NOT in L.

  (i = 2 doubles the
   zeros instead:
   0^(p+k) 1^p - also
   unequal.)

CONCLUSION
  every legal split
  fails -> w cannot
  be pumped -> L is
  not regular. QED
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Pumping length (p)** | the bound the lemma guarantees: every member of length >= p contains the loop - for a DFA, p <= number of states suffices. |
| **The split constraints** | w = xyz with \|xy\| <= p (the loop sits early) and \|y\| >= 1 (the loop is real): the two facts that FORCE y's shape in every proof. |
| **Pump (xy^i z)** | walk the loop i times: i = 0 deletes the loop, i = 2 doubles it - the two standard contradiction moves. |
| **Contrapositive use** | the lemma proves NON-regularity only: one unpumpable long member kills the class claim. |
| **Template (four moves)** | assume; choose w; force y's shape from the constraints; pump to a string outside L - identical for every proof in this family. |
| **Necessary, not sufficient** | pumpability does NOT imply regularity - the lemma is a one-way street; never use it to certify a language regular. |

**Simple example:** logic first - the string choice makes or breaks the proof: choose w so the constraints force y into one block (0^p 1^p), never something like (01)^p where y could straddle benignly.

**The pumpable contrast: (01)* IS regular:**

```text
L = (01)* is regular
  (a 2-state DFA
  exists). The lemma
  holds with p = 2:

  w = (01)^2 = 0101,
  |w| = 4 >= p.

  split x = eps,
        y = 01,
        z = 01:
    i=0: 01   in L
    i=1: 0101 in L
    i=2: 010101 in L
    i=any: (01)^i in L
  - a working split
    EXISTS (the lemma
    only promises
    existence).

  the checker runs
  EVERY member of
  length 4..8 and
  finds a working
  split for each:
  pumping is EASY for
  regular languages -
  the loop is
  genuine.

THE DIRECTION TRAP
  "pumpable => regular"
  is FALSE. The lemma
  says regular =>
  pumpable, and proof
  of non-regularity
  uses its
  contrapositive -
  the converse is
  not a theorem.
```

- The smart string usually exposes one block to the first p symbols: 0^p 1^p for counting, a^p for palindromes... choose so that y is FORCED into a position whose pumping visibly breaks the language.
- i = 0 (delete) and i = 2 (double) are the only pumps you need in 95% of proofs - the checker confirms one of them suffices for all six splits of 000111.
- The pigeonhole proof also sizes p: a DFA with s states pumps at p = s - useful when a question hands you the state count.
- Every proof in this family ends identically: 'every legal split fails, so no pumping length exists, so L is not regular' - write the template, fill the blanks.

**Solved example - the template, executed once more:** worked slowly, step by step.

1. Question: prove that {0^n 1^n : n >= 1} is not regular, using the pumping lemma.
2. Assume L regular with pumping length p; choose w = 0^p 1^p (member, length 2p).
3. For any split w = xyz with |xy| <= p and |y| >= 1: y = 0^k with 1 <= k <= p - the split constraints confine y to the 0-block.
4. Pump with i = 0: xz = 0^(p-k) 1^p has p - k zeros and p ones, p - k < p - unequal, so xz is not in L.
5. Every legal split fails the same way - no pumping length exists.
6. Final answer: L is not regular - and the checker enumerates all six splits at p = 3 (x in {eps, 0, 00} x y in {0, 00, 000} legally paired) and machine-verifies each breaks.

**Solved example - a wrong string, diagnosed:** worked slowly, step by step.

1. Question: why would w = (01)^p be a poor choice against 0^n 1^n?
2. It is not even a member of the language: 0^n 1^n requires all 0s before all 1s - the choice violates move (2) of the template.
3. Even a member choice with alternating structure invites trouble: the constraints might allow y to straddle a boundary where pumping stays in the language.
4. The discipline: pick the member that forces y into the position the language is most fragile about.
5. Final answer: w must be a member AND must force y's shape - 0^p 1^p does both; (01)^p does neither (the template's move 2 checks membership first).

**GATE-level points:** what the exam does with this topic.

- Statement items: the three constraints (|xy| <= p, |y| >= 1, all i) - options love to swap or drop one.
- Proof items: complete the 0^n 1^n proof: the split analysis, the i = 0 pump, the conclusion - the card is the full model answer.
- Direction traps: 'the pumping lemma proves regularity' (false), 'pumpable implies regular' (false), 'every regular language is pumpable' (true - the only true direction).

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting to check that w is IN the language before splitting it - move 2 of the template, skipped at full marks' cost.
- Letting y straddle the 0-1 boundary - the constraint |xy| <= p forbids it when the 0-block is length p; USE the constraint, do not hope.
- Pumping i = 1 - the original string pumps trivially; the contradiction needs i = 0 or 2.
- Concluding regularity from pumpability - the lemma is necessary-only; the converse is false and examiners place it as bait every year.

> **Quick revision:** *Regular pumping lemma: regular => exists p: every w in L, |w| >= p splits w = xyz, |xy| <= p, |y| >= 1, xy^i z in L for all i >= 0. Proof: pigeonhole on the first p+1 symbols. 0^p 1^p: y = 0^k (1<=k<=p); i=0: 0^(p-k) 1^p unequal -> not regular. At p=3: exactly 6 splits, all break (machine-listed). (01)*: p=2, y=01 works - regular languages pump easily. NEVER use the lemma to prove regularity: one-way street.*

## Section 3.4 - The CFL Pumping Lemma: the a^n b^n c^n Proof

One level up, the same pigeonhole with a window: in a context-free language, every long member contains two short stretches (v and y, close together) that can be pumped in step. For a language with two equalities to break, that is fatal.

**What it means:** the statement: if L is context-free, there is p such that every w in L with |w| >= p splits as w = uvxyz with |vxy| <= p, |vy| >= 1, and u v^i x y^i z in L for all i >= 0. The shape: v and y are pumped TOGETHER (the parse tree's two subtrees of a long path - the pigeonhole applies to the grammar's variable depth), and the WINDOW vxy is short - at most p symbols, so it cannot span the whole of a three-block string.

**Why it is needed:** the window is the weapon: in w = a^p b^p c^p, the window |vxy| <= p covers at most TWO of the three blocks. Pumping (i = 0 or i = 2) changes only what the window touches - at most two blocks grow or shrink, the third stands still - and the three-way equality dies. Either order breaks (if v and y straddle a boundary, pumping scrambles the a-b-c order) or the counts break: every case contradicts membership. The checker verifies the honest way: all 37 legal splits of aabbcc at p = 2, every single one fails at i = 0 or i = 2.

**How it works:** THE TEMPLATE (four moves, upgraded): (1) Assume L context-free with pumping length p. (2) Choose w = a^p b^p c^p. (3) Force the window: |vxy| <= p means vxy lies within one block or straddles one boundary (a-block, a-b, b-block, b-c, or c-block). (4) Pump: if v, y contain two different letters - i = 2 repeats them, scrambling the order (a...b becomes a b a b inside a b c-ordered string: not even the right shape). If v, y contain one letter each or share a block - at most two blocks change, the third count stands: unequal. Contradiction; not context-free.

**The window argument on a^p b^p c^p:**

```text
CLAIM: L = a^n b^n c^n
  is NOT context-free.

Assume it is, with
pumping length p.
CHOOSE w = a^p b^p c^p
  (in L, |w| = 3p)

THE WINDOW
  |vxy| <= p: the five
  possible window
  positions:
    1. inside the a's
    2. straddling a-b
    3. inside the b's
    4. straddling b-c
    5. inside the c's
  (never all three
   blocks at once -
   the window is too
   short)

PUMP, CASE BY CASE
  window in ONE block
  (1, 3, 5): pumping
    changes that one
    count; the other
    two stand: e.g.
    window in b's,
    i=0: a^p b^(p-j) c^p
    with j = |vy| >= 1:
    b-count drops:
    UNEQUAL.

  window STRADDLING a
  boundary (2, 4):
    v and y can hold
    different letters;
    i=2 repeats v then
    y: ...a b a b...
    INSIDE the string -
    the a-b-c ORDER
    breaks: not even
    the right shape.

  either way: out of
  L. ALL splits fail.

CONCLUSION: not
  context-free. QED

  (the checker
   enumerates all 37
   legal splits of
   aabbcc at p = 2:
   not one pumps.)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **CFL pumping lemma** | context-free => exists p: every w, \|w\| >= p splits w = uvxyz with \|vxy\| <= p, \|vy\| >= 1, uv^i x y^i z in L for all i >= 0. |
| **The window (vxy)** | the short middle span: at most p symbols - too short to touch all three blocks of a^p b^p c^p; the entire proof lives in this fact. |
| **Paired pumping** | v and y grow together (i copies of both): the two variable-depth subtrees of the grammar pigeonhole - contrast the regular lemma's single loop. |
| **Order-scrambling case** | v and y holding different letters: pumping interleaves blocks - the string leaves the language by SHAPE, before any counting. |
| **Count-breaking case** | v, y within at most two blocks: pumping moves two counts, the third is frozen - the equality (or rather, the equalities) die. |
| **The two-step fence** | the regular lemma kills a^n b^n; this lemma kills a^n b^n c^n; each lemma is strictly stronger than the one below it. |

**Simple example:** logic first - everything reduces to the window's position: name the five window cases, and every one dies by order or by count.

**One split of each kind, worked slowly:**

```text
w = aabbcc (p = 2,
  the checker's
  smallest honest
  case)

COUNT-BREAKING SPLIT
  u = a, v = b,
  x = eps, y = b,
  z = cc
  (window 'bb' inside
   the b's, |vxy| = 2)
  i = 0: a . cc =
    a^1 b^0 c^2:
    NOT in L
  i = 2: a bbbb cc =
    a^1 b^4 c^2:
    NOT in L

ORDER-BREAKING SPLIT
  u = a, v = ab,
  x = eps, y = eps,
  z = bcc
  (window 'ab' on the
   a-b boundary,
   |vxy| = 2, |vy| = 2)
  i = 2: a abab bcc =
    aababbcc - a 'ba'
    appears inside:
    not even the
    a+ b+ c+ shape:
    NOT in L
  i = 0: a bcc =
    abcc = a^1 b^1 c^2:
    NOT in L either

  every split dies
  at i = 0 or i = 2 -
  machine-verified,
  all 37 of them.
```

- The regular lemma is the CFL lemma's shadow: replace 'uvxyz, window p' by 'xyz, y within the first p' and the templates align move for move.
- The same template kills w w and a^n b^n a^n: choose the member, place the window, break by order or count - practise until the case list writes itself.
- i = 0 and i = 2 remain the only pumps you need; the checker confirms one of them handles every one of the 37 splits at p = 2.
- The lemma proves NON-context-freeness only - the direction trap is identical to the regular case: pumpability never certifies the class.

**Solved example - the template, executed:** worked slowly, step by step.

1. Question: prove that a^n b^n c^n is not context-free.
2. Assume it is with pumping length p; choose w = a^p b^p c^p (member, length 3p).
3. Force the window: |vxy| <= p places vxy inside one block or across one boundary - never over all three blocks.
4. If v and y touch two different letters (boundary window), pump i = 2: the repeated v, y interleaves letters, breaking the a-b-c order.
5. Otherwise v, y live in at most two blocks: pump i = 0 - at least one block loses symbols (|vy| >= 1) while another stands: counts unequal.
6. Final answer: not context-free - and the small-scale verification: at p = 2, all 37 legal splits of aabbcc fail at i = 0 or i = 2, machine-checked one by one.

**Solved example - which lemma to deploy:** worked slowly, step by step.

1. Question: for each language, which pumping lemma applies - (a) 0^n 1^n, (b) a^n b^n c^n, (c) w w?
2. (a) One equality to break: the REGULAR lemma (DFA class claim) with w = 0^p 1^p - Section 3.3's proof.
3. (b) Two equalities: the CFL lemma with w = a^p b^p c^p - the window cannot span three blocks.
4. (c) Unmarked mirror: CFL lemma with w = a^p b^p a^p b^p (or a^p b^{2p} a^p b^{2p}); the window covers one region, pumping misaligns the two halves.
5. Final answer: regular lemma for one-count languages, CFL lemma for two-count and mirror languages - the class claim names the lemma, the lemma names the string.

**GATE-level points:** what the exam does with this topic.

- Statement items: |vxy| <= p (the window), |vy| >= 1, and the PAIRED pump u v^i x y^i z - options swap in the regular lemma's unpaired y.
- Proof items: complete the a^n b^n c^n proof - the five window cases, the order-break and the count-break, the conclusion.
- Family items: 'the same template proves w w not context-free' (true), 'a^n b^n needs the CFL lemma' (false - the regular one suffices).

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting the window is |vxy| <= p (not |vy|) - the three-symbol span is what cannot cross all three blocks.
- Pumping v and y independently - they move TOGETHER: u v^i x y^i z; the pairing is the CFL lemma's signature.
- Missing the boundary case: a window straddling a-b can have v = a-ish and y = b-ish - pump i = 2 and check the ORDER, not just counts.
- Using the regular pumping lemma to prove a language not CONTEXT-FREE - the regular lemma only ever concludes 'not regular' (true for a^n b^n c^n, but a weaker and uninteresting claim here); the context-free claim needs the CFL lemma with its window argument.

> **Quick revision:** *CFL pumping lemma: CFL => exists p: every w, |w| >= p splits uvxyz, |vxy| <= p, |vy| >= 1, u v^i x y^i z in L for all i. Window at most p spans <= 2 blocks of a^p b^p c^p. One-block window: count breaks (i=0). Boundary window with mixed letters: order breaks (i=2). Conclusion: a^n b^n c^n not CFL (37/37 splits verified at p=2). Same template: w w, a^n b^n a^n. Direction trap identical: never proves context-freeness.*

## Section 3.5 - Myhill-Nerode: Distinguishability as a Weapon

Why exactly can no DFA count 0^n 1^n? Because its prefixes never stop being distinguishable - every 0^i carries a different obligation, and a finite machine runs out of states to record them. Myhill-Nerode makes that intuition a theorem - and quietly powers the minimisation you already ran.

**What it means:** for a language L, two strings s and t are DISTINGUISHABLE if some extension z makes exactly one of sz, tz a member of L. The verified pairs for 0^n 1^n: eps vs 0 (extension '1': eps1 = 1 not in L, 01 in L); 0 vs 00 (extension '1': 01 in, 001 not); eps vs 00 (extension '11': 11 not in, 0011 in); 0 vs 000 ('111': 0111 not in, 000111 in). Every pair (0^i, 0^j) is distinguishable by 1^j - the extension that completes j but not i... precisely: 0^i 1^j has i < j zeros... unequal when i differs from j, so exactly one of the two is a member.

**Why it is needed:** the THEOREM: L is regular iff its distinguishable-prefix classes are finite in number (then the minimal DFA's states ARE the classes). Contrapositive: infinitely many pairwise-distinguishable prefixes => no DFA exists - a proof of non-regularity WITHOUT the pumping lemma (and for some languages the only workable one). The same classes explain Chapter 1's minimisation: the refinement algorithm is exactly the mechanical search for the classes, and the minimal DFA is unique because the classes are.

**How it works:** (1) To prove non-regularity: exhibit infinitely many pairwise-distinguishable strings - for 0^n 1^n: the family eps, 0, 00, 000, ... (each 0^i vs 0^j distinguished by 1^j - all pairs verified). (2) To minimise: the classes ARE the states - the refinement algorithm computes them. (3) To count minimal states: count the classes: even-1s has 2 (even/odd), ends-01 has 3 - the same numbers Chapter 1's refinement produced.

**The distinguishability table, verified pair by pair:**

```text
L = {0^n 1^n}

PAIR           EXTENSION    VERDICTS
eps vs 0       "1"          1 not in L;
                            01 in L
                            -> separated

0 vs 00        "1"          01 in L;
                            001 not in L
                            -> separated

eps vs 00      "11"         11 not in L;
                            0011 in L
                            -> separated

0 vs 000       "111"        0111 not in;
                            000111 in L
                            -> separated

00 vs 0000     "1111"       001111 not;
                            00001111 in
                            -> separated

THE FAMILY
  eps, 0, 00, 000, 0000, ...
  every pair 0^i, 0^j
  (i < j) separated by
  the extension 1^j:
    0^i 1^j : i zeros,
      j ones: i < j:
      NOT in L
    0^j 1^j : EQUAL:
      in L
  -> infinitely many
  pairwise
  distinguishable
  prefixes

MYHILL-NERODE
  L regular <=> finitely
  many classes
  => 0^n 1^n is NOT
  regular (infinitely
  many classes),
  WITHOUT the pumping
  lemma.

  and the classes of
  a regular L ARE the
  minimal DFA's
  states:
    even-1s: 2 classes
    ends-01: 3 classes
  (Chapter 1's
  refinement numbers,
  explained.)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Distinguishable strings** | s, t with an extension z where exactly one of sz, tz is in L - z is the witness extension. |
| **Equivalence classes of prefixes** | strings indistinguishable from each other; a DFA's states can do no better than one state per class. |
| **Myhill-Nerode theorem** | L regular iff finitely many classes; the minimal DFA has exactly one state per class - uniqueness included. |
| **The family proof** | exhibit eps, 0, 00, ... pairwise distinguishable (extension 1^j for 0^i vs 0^j) - infinitely many classes, no DFA. |
| **Second proof of non-regularity** | the pumping lemma and Myhill-Nerode both kill 0^n 1^n; some languages yield only to the second. |
| **Refinement = class search** | Chapter 1's partition refinement is the algorithmic Myhill-Nerode: blocks converge exactly to the classes. |

**Simple example:** logic first - to separate two prefixes, find the extension that finishes one into a member and the other into a non-member; think 'what does each prefix still OWE the language?'

**Two proofs of the same fence:**

```text
0^n 1^n IS NOT REGULAR

PROOF 1 (pumping):
  assume regular, p;
  w = 0^p 1^p; y = 0^k;
  i = 0 breaks counts.
  (Section 3.3)

PROOF 2 (Myhill-
  Nerode):
  eps, 0, 00, ...
  pairwise separated
  (extension 1^j);
  infinitely many
  classes -> no DFA.

WHICH TO USE?
  counting
  languages: both
  work; pumping is
  the exam default.
  conditional /
  arithmetic
  languages (e.g.
  {0^n : n prime},
  {1^n : n = m^2}):
  Myhill-Nerode or
  closure, because
  the pumping
  analysis of
  scattered
  structure is
  clumsy.

CLOSURE, THE THIRD
  ROAD:
  {0^n 1^n} =
  {0^i 1^j, i = j} =
  0*1* minus
  {0^i 1^j : i != j}
  ... closure proofs
  shine when a
  language is an
  algebraic mix of
  known classes.
```

- Every pair in the printed table was machine-verified: the extension separates exactly as claimed - the exam answer is this table with its witnesses.
- The extension completes the SHORTFALL: 0^i owes i ones; the extension 1^j pays exactly j - the pair's verdicts split whenever i differs from j.
- Minimal-state counts are class counts: 2 for even-1s, 3 for ends-01 - Myhill-Nerode explains the numbers Chapter 1's algorithm produced.
- The theorem's converse direction is constructive: finitely many classes => build the DFA with one state per class, transitions by 'class of sz from class of s'.

**Solved example - separating one pair, formally:** worked slowly, step by step.

1. Question: show that eps and 00 are distinguishable for L = {0^n 1^n}.
2. Try the extension z = 11.
3. eps + 11 = 11: one 1-block of two 1s and zero 0s - 0^0 1^2 has 0 differs from 2: not in L.
4. 00 + 11 = 0011 = 0^2 1^2: equal counts: in L.
5. The same z gives different verdicts: the pair is separated.
6. Final answer: z = 11 distinguishes eps from 00 - one line, machine-verified (and the same pattern separates any 0^i from 0^j by 1^j).

**Solved example - the two-classes machine:** worked slowly, step by step.

1. Question: what are the Myhill-Nerode classes of 'even number of 1s', and what machine do they dictate?
2. Class A: prefixes with an even number of 1s (eps, 0, 11, 0110...) - every extension keeps the parity verdict identical for all members.
3. Class B: odd prefixes (1, 01, 10, 111...).
4. No third class: any two even prefixes accept exactly the same extensions - indistinguishable; likewise any two odd prefixes.
5. Final answer: two classes, hence the two-state minimal DFA - exactly Chapter 1's machine, whose refinement blocks are these classes (verified).

**GATE-level points:** what the exam does with this topic.

- Pair items: 'which extension distinguishes eps and 00 for 0^n 1^n' -> 11; '0 and 000' -> 111 - the table's witnesses are the options.
- Theorem items: 'L is regular iff' -> finitely many equivalence classes; 'the minimal DFA's states are' -> the classes.
- Proof-choice items: 'a language with pairwise distinguishable family eps, 0, 00, ...' -> not regular by Myhill-Nerode, no pumping needed.

**Common mistakes:** avoid these and half the wrong options die.

- Testing one extension and quitting - a pair is distinguishable by ANY separating z; but to PROVE indistinguishability you must check ALL extensions (that is why classes are usually proven by structure, not enumeration).
- Confusing the extension direction - z is appended to BOTH strings (sz and tz), never inserted.
- Writing 'infinitely many states' as the conclusion - the theorem's conclusion is 'not regular'; the states sentence is the intuition.
- Forgetting that the classes double as the minimisation algorithm's blocks - the two lessons are one theory.

> **Quick revision:** *Distinguishable: some z with exactly one of sz, tz in L. 0^n 1^n pairs: (eps, 0) by 1; (0, 00) by 1; (eps, 00) by 11; (0, 000) by 111; (00, 0000) by 1111. Family eps, 0, 00, ... pairwise separated by 1^j (0^i 1^j not in L for i<j; 0^j 1^j in L). Myhill-Nerode: L regular <=> finite classes; classes = minimal DFA states (even-1s: 2; ends-01: 3 - the Chapter 1 numbers explained). Non-regularity proofs: pumping lemma (default), Myhill-Nerode (families), closure (algebraic mixes).*

## Chapter 3 Summary and Revision

The chapter compressed: the definitions collected from all five lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **The zoo habit** | classify by shape: fixed memory (regular), one counter/mirror (CFL), two counters or unmarked repetition (beyond). |
| **Counting witness** | a^n b^n: the canonical CFL-not-regular exhibit - one equality to maintain, one stack suffices. |
| **Double-counting witness** | a^n b^n c^n: two equalities, one stack short - the canonical not-CFL exhibit. |
| **Marked vs unmarked mirror** | w c w^R (context-free) vs w w (not): the centre marker tells the PDA when to switch from pushing to popping. |
| **Finite languages** | always regular: a DFA can hard-wire every member - and hence every bounded version of an unbounded language is regular. |
| **Strict inclusions** | regular inside CFL inside everything: each fence has a pumping-lemma proof and a named witness on the outside. |
| **Product construction** | states are pairs; run both DFAs in lockstep; accept iff both accept - the intersection machine, verified here on 6 reachable pairs. |
| **Complement trick (DFA)** | swap accepting and non-accepting states: the machine must be COMPLETE (trap states) for the swap to be sound. |
| **CFL closure list** | union, concatenation, star, reversal, homomorphism: yes; intersection, complement, difference: no - the L1/L2 witness carries the whole story. |
| **Emptiness decision** | BFS from the start state: non-empty iff an accepting state is reachable - the orphan-accept machine is the cautionary example. |
| **Equivalence of DFAs** | minimise both, compare: decidable; equivalence of CFGs: undecidable - the boundary this table draws for Chapter 4. |
| **De Morgan consequence** | closed under union + complement would GIVE intersection (and vice versa); since intersection fails, complement must fail too. |
| **Pumping length (p)** | the bound the lemma guarantees: every member of length >= p contains the loop - for a DFA, p <= number of states suffices. |
| **The split constraints** | w = xyz with \|xy\| <= p (the loop sits early) and \|y\| >= 1 (the loop is real): the two facts that FORCE y's shape in every proof. |
| **Pump (xy^i z)** | walk the loop i times: i = 0 deletes the loop, i = 2 doubles it - the two standard contradiction moves. |
| **Contrapositive use** | the lemma proves NON-regularity only: one unpumpable long member kills the class claim. |
| **Template (four moves)** | assume; choose w; force y's shape from the constraints; pump to a string outside L - identical for every proof in this family. |
| **Necessary, not sufficient** | pumpability does NOT imply regularity - the lemma is a one-way street; never use it to certify a language regular. |
| **CFL pumping lemma** | context-free => exists p: every w, \|w\| >= p splits w = uvxyz with \|vxy\| <= p, \|vy\| >= 1, uv^i x y^i z in L for all i >= 0. |
| **The window (vxy)** | the short middle span: at most p symbols - too short to touch all three blocks of a^p b^p c^p; the entire proof lives in this fact. |
| **Paired pumping** | v and y grow together (i copies of both): the two variable-depth subtrees of the grammar pigeonhole - contrast the regular lemma's single loop. |
| **Order-scrambling case** | v and y holding different letters: pumping interleaves blocks - the string leaves the language by SHAPE, before any counting. |
| **Count-breaking case** | v, y within at most two blocks: pumping moves two counts, the third is frozen - the equality (or rather, the equalities) die. |
| **The two-step fence** | the regular lemma kills a^n b^n; this lemma kills a^n b^n c^n; each lemma is strictly stronger than the one below it. |
| **Distinguishable strings** | s, t with an extension z where exactly one of sz, tz is in L - z is the witness extension. |
| **Equivalence classes of prefixes** | strings indistinguishable from each other; a DFA's states can do no better than one state per class. |
| **Myhill-Nerode theorem** | L regular iff finitely many classes; the minimal DFA has exactly one state per class - uniqueness included. |
| **The family proof** | exhibit eps, 0, 00, ... pairwise distinguishable (extension 1^j for 0^i vs 0^j) - infinitely many classes, no DFA. |
| **Second proof of non-regularity** | the pumping lemma and Myhill-Nerode both kill 0^n 1^n; some languages yield only to the second. |
| **Refinement = class search** | Chapter 1's partition refinement is the algorithmic Myhill-Nerode: blocks converge exactly to the classes. |
| **Pumping lemma (both forms)** | the long-member loop guarantee: regular languages pump one loop (w = xyz, \|xy\| <= p), context-free languages pump a paired window (w = uvxyz, \|vxy\| <= p) - and each guarantee is a fence against the class above. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **The class zoo** | regular: endings, parity, a*b*, finite/bounded languages; CFL not regular: a^n b^n, palindromes, w c w^R, a^n b^n c^m; not CFL: a^n b^n c^n (two counts), w w (unmarked mirror). |
| **Regular closure** | union, intersection (product machine: 6 reachable pairs verified for even-1s x ends-01), complement (swap accepting states of a COMPLETE DFA), difference, concat, star, reversal, homomorphism. |
| **CFL closure** | yes: union, concat, star, reversal, homomorphism; no: intersection and complement - witness L1 = a^n b^n c^m, L2 = a^n b^m c^n, both CFL, L1 and L2 = a^n b^n c^n (length <= 6 members: eps, abc, aabbcc). |
| **Decision table** | DFA: membership, emptiness (reachable accept state), finiteness, equivalence - all decidable; CFG: membership (CYK), emptiness - decidable; CFG equivalence - undecidable. |
| **Regular pumping lemma** | regular => exists p: every w in L, \|w\| >= p splits w = xyz, \|xy\| <= p, \|y\| >= 1, xy^i z in L for all i >= 0; 0^p 1^p: y = 0^k, i = 0 gives 0^(p-k) 1^p - unequal: not regular (all 6 splits at p = 3 verified). |
| **CFL pumping lemma** | CFL => exists p: splits uvxyz, \|vxy\| <= p, \|vy\| >= 1, u v^i x y^i z in L; the window spans at most 2 blocks of a^p b^p c^p: count-break or order-break: not CFL (37 splits at p = 2, all fail). |
| **Myhill-Nerode** | distinguishable: some z separates sz, tz; L regular <=> finitely many classes; classes = minimal DFA states (even-1s: 2; ends-01: 3); family eps, 0, 00, ... separated by 1^j: 0^n 1^n not regular, pumping-free. |

### Important concepts

- Classify by unbounded obligations: zero (regular), one counter or mirror (CFL), two counts or an unmarked mirror (beyond).
- Closure is construction: the product machine builds intersections; the accepting-swap builds complements - and the CFL's missing complement shows in the missing construction.
- The pumping lemmas are templates with four moves: assume, choose the member, force the split's shape, pump to a contradiction - and they prove only NON-membership in a class, never membership.
- The window (|vxy| <= p) is the CFL lemma's weapon: it cannot span all three blocks, so some equality stands still while others move.
- Myhill-Nerode turns prefix obligations into classes: infinitely many distinguishable prefixes means no DFA - and finitely many means exactly the minimal machine.
- Every split, verdict, pair, class count and intersection member in this chapter was machine-verified before printing.

### Common mistakes

- Calling a^n b^n c^m non-context-free - it has ONE equality; only the second one breaks the class.
- Believing a PDA can peek below the stack top to re-check the a-count during the c-phase - the count is spent; that is the entire proof of the fence.
- Confusing 'finite' with 'regular' - finite implies regular, but regular does not imply finite (a*b*).
- Forgetting that the class of a language can change with ONE symbol: w c w^R vs w w is the standing counterexample.
- Swapping accepting states of an NFA or PDA to complement it - the trick is sound for complete DFAs only.
- Claiming CFLs are closed under complement 'because regular ones are' - the intersection witness forbids it (De Morgan).
- Confusing emptiness with infiniteness tests - emptiness is reachability; finiteness needs the cycle analysis.
- Answering closure questions from the grammar's shape - closure is about the CLASS, and the witness (never a shrug) is the proof.
- Forgetting to check that w is IN the language before splitting it - move 2 of the template, skipped at full marks' cost.
- Letting y straddle the 0-1 boundary - the constraint |xy| <= p forbids it when the 0-block is length p; USE the constraint, do not hope.
- Pumping i = 1 - the original string pumps trivially; the contradiction needs i = 0 or 2.
- Concluding regularity from pumpability - the lemma is necessary-only; the converse is false and examiners place it as bait every year.
- Forgetting the window is |vxy| <= p (not |vy|) - the three-symbol span is what cannot cross all three blocks.
- Pumping v and y independently - they move TOGETHER: u v^i x y^i z; the pairing is the CFL lemma's signature.
- Missing the boundary case: a window straddling a-b can have v = a-ish and y = b-ish - pump i = 2 and check the ORDER, not just counts.
- Using the regular pumping lemma to prove a language not CONTEXT-FREE - the regular lemma only ever concludes 'not regular' (true for a^n b^n c^n, but a weaker and uninteresting claim here); the context-free claim needs the CFL lemma with its window argument.
- Testing one extension and quitting - a pair is distinguishable by ANY separating z; but to PROVE indistinguishability you must check ALL extensions (that is why classes are usually proven by structure, not enumeration).
- Confusing the extension direction - z is appended to BOTH strings (sz and tz), never inserted.
- Writing 'infinitely many states' as the conclusion - the theorem's conclusion is 'not regular'; the states sentence is the intuition.
- Forgetting that the classes double as the minimisation algorithm's blocks - the two lessons are one theory.
- Answering 'is L regular?' by pumping the language INTO membership - the lemma is one-way; only the contrapositive ever concludes anything.

### GATE examination notes

- The official topic 'regular and context-free languages, pumping lemma' maps onto this whole chapter; the zoo, the closure tables and both proofs are the question families.
- All pumping splits, closure witnesses, product states, intersection members and Myhill-Nerode pairs were machine-verified in the project's checker (verify_toc.py, 168 checks across the volume).
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) In the pumping-lemma proof that {0^n 1^n} is not regular, with w = 0^p 1^p, the split x = eps, y = 0, z = 0^(p-1) 1^p pumped at i = 0 gives:

- (A) 0^p 1^p, still in L
- (B) 0^(p-1) 1^p, not in L
- (C) 0^(p+1) 1^p, not in L
- (D) 1^p, in L

**Q2.** (M) The number of legal splits (satisfying |xy| <= 3, |y| >= 1) of w = 000111 with p = 3 is:

- (A) 3
- (B) 4
- (C) 6
- (D) 9

**Q3.** (M) Which statement about closure is TRUE?

- (A) CFLs are closed under intersection
- (B) CFLs are closed under complement
- (C) regular languages are closed under intersection
- (D) CFLs are closed under difference

**Q4.** (M) For L1 = {a^n b^n c^m} and L2 = {a^n b^m c^n} (both context-free), the intersection L1 AND L2 contains:

- (A) only eps
- (B) exactly {eps, abc, aabbcc} among strings of length at most 6
- (C) no strings at all
- (D) all of a* b* c*

**Q5.** (H) For L = {0^n 1^n}, the strings eps and 00 are distinguished by the extension:

- (A) eps
- (B) 0
- (C) 1
- (D) 11

**Q6.** (M) The product (intersection) DFA of the even-1s machine and the ends-01 machine has how many reachable states?

- (A) 4
- (B) 5
- (C) 6
- (D) 9

**Q7.** (H) Which of these is TRUE of the pumping lemma for regular languages?

- (A) it can prove a language regular
- (B) every language that satisfies the pumping condition is regular
- (C) it can prove a language NOT regular
- (D) it applies to any language with finite strings

**Q8.** (M) In the CFL pumping lemma, the split w = uvxyz must satisfy:

- (A) |v| <= p and |y| >= 1
- (B) |uv| <= p and |y| >= 1
- (C) |vxy| <= p and |vy| >= 1
- (D) |vx| <= p and |vy| >= 2

**Q9.** (H) In the proof that a^n b^n c^n is not context-free (w = a^p b^p c^p), a window straddling the a-b boundary is killed by:

- (A) pumping i = 0, which deletes the window
- (B) pumping i = 2, which repeats v and y and breaks the a-b-c order or the counts
- (C) the constraint |vy| >= 1
- (D) nothing - that case survives

**Q10.** (M) By the Myhill-Nerode theorem, the minimal DFA for a regular L has exactly as many states as:

- (A) the number of states of any DFA for L
- (B) the number of equivalence classes of L's prefixes
- (C) the pumping length of L
- (D) the alphabet size plus one

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | Deleting y removes one 0: p-1 zeros against p ones - unequal, so xz is not in L; the checker verifies this split and all five others at p = 3. |
| 2 | **C** | x in {eps, 0, 00} with y of length p - \|x\| or less and at least 1: (1,1), (1,2), (1,3), (2,1), (2,2), (3,1) - exactly six, all machine-enumerated, all failing. |
| 3 | **C** | Regular languages have the product construction for intersection; CFLs lose intersection, complement and difference - the a^n b^n c^m / a^n b^m c^n witness proves it. |
| 4 | **B** | Both memberships force n = n = n... L1 wants a-count = b-count, L2 wants a-count = c-count: together a^n b^n c^n - machine-verified members up to length 6: eps, abc, aabbcc. |
| 5 | **D** | eps+11 = 11 (0 zeros, 2 ones: not in L); 00+11 = 0011 (2 and 2: in L) - the same extension, different verdicts (machine-verified). |
| 6 | **C** | All six pairs (A,B) x (S0,S1,S2) are reachable - the checker builds the product and confirms 6, with the language exactly 'even 1s AND ends 01'. |
| 7 | **C** | Only the contrapositive concludes anything: an unpumpable long member means not regular. Pumpability does NOT imply regularity - the classic direction trap. |
| 8 | **C** | The window vxy is at most p long, and v with y together are nonempty: u v^i x y^i z must stay in L for all i >= 0. |
| 9 | **B** | If v and y hold different letters, i = 2 repeats them, interleaving blocks (order break); if not, only two blocks change while the third count stands (count break) - all 37 splits at p = 2 die this way. |
| 10 | **B** | The classes ARE the states: even-1s has 2 classes (2 states), ends-01 has 3 (3 states) - the same numbers Chapter 1's refinement computed. |

</details>
