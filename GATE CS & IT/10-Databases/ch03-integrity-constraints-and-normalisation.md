# Chapter 3 - Integrity Constraints and Normalisation

> Subject: Databases (Section 9 of the CS paper)
> Place in the textbook: Databases Volume, Chapter 3 of 5
> Covers the official topic: integrity constraints, normal forms
> Prepared: 16 December 2026

A badly shaped table lies in three ways: the same fact stored twice drifts apart (update anomaly), a fact about a new thing cannot exist alone (insert anomaly), and deleting one row erases unrelated truths (delete anomaly). Normalisation is the cure, priced in one question: does every non-key fact depend on the whole key and nothing but the key?

How this chapter works: five lessons. The four declared constraints first (domain, key, entity, referential) and the foreign-key actions. Then functional dependencies with Armstrong's axioms and the closure computation - the engine everything else runs on. Then candidate-key hunting on the standing example. Then the anomaly zoo and the normal-form ladder 1NF to BCNF, each with its own worked decomposition. And finally the two quality guarantees of any decomposition - lossless join and dependency preservation - with the BCNF example that sacrifices one.

Prerequisites: Chapter 1's keys, Chapter 2's table vocabulary. Every closure, candidate key and decomposition verdict in this chapter was re-computed by the project's checker before printing.

## Section 3.1 - The Declared Constraints

Constraints come in two flavours: declared once (domain, key, entity, referential) and enforced by the schema's shape (normal forms - the rest of the chapter).

**What it means:** a domain constraint types the values (grade in {A, B, C}); a NOT NULL forbids absent values; a UNIQUE forbids duplicates; the entity integrity rule says primary keys are never NULL; referential integrity says foreign keys match existing keys or are NULL - with three configurable actions when the referenced row changes: CASCADE (follow the change), SET NULL (orphan the reference), RESTRICT/NO ACTION (refuse the change).

**Why it is needed:** "which constraint rejects this INSERT/UPDATE" is a fast mark, and the ON DELETE CASCADE semantics appear both as one-liners and inside multi-action questions.

**How it works:** (1) INSERT fails if: a candidate-key column duplicates, a declared NOT NULL is absent, a domain check fails, or a foreign key dangles. (2) UPDATE fails by the same tests on the new values. (3) DELETE normally fails if other rows reference the victim - unless ON DELETE CASCADE (delete the referencing rows too) or SET NULL (nullify their foreign keys) was declared. (4) The referential check is one lookup: does the referenced key exist? - and NULL always passes.

**The constraint card:**

```text
THE FOUR DECLARED
  domain:  type/check
  NOT NULL: value present
  UNIQUE / KEY:
           no duplicates
  entity integrity:
           primary keys
           NEVER NULL
  referential:
           FK matches an
           existing key
           or is NULL

FK ACTIONS (on delete
 of the referenced
 row)
  CASCADE   delete the
            referencing
            rows too
  SET NULL  nullify their
            FK columns
  RESTRICT  refuse the
            delete

  (the same trio
   applies to
   updates of the
   referenced key)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Entity integrity** | Primary-key columns never hold NULL. |
| **Referential integrity** | Foreign keys resolve to real rows (or NULL). |
| **CASCADE / SET NULL / RESTRICT** | The three reactions to a referenced row's death. |

**Simple example:** logic first - a constraint item hands you one statement; name the rule it breaks.

**The rejection drill:**

```text
INSERT (S9, C1, 'Z')
  into the sample
  Enroll
  'Z' outside domain?
    -> domain
  S9 unknown?
    -> referential
  sid NULL?
    -> entity
    integrity (sid in
    the KEY)

DELETE S1 while
 Enroll rows reference
 it
  RESTRICT default:
  refused
  CASCADE: the S1
  enrollments die
  too
```

- The entity-integrity rule is narrower than NOT NULL: only KEY columns carry the absolute ban.
- CASCADE is transitive: if Enroll cascades and another table references Enroll, the wave continues.
- The exam's classic: deleting a department - RESTRICT refuses if employees exist; CASCADE removes them; the "right" answer is a business decision, not a technical one.

**Solved example - the multi-constraint INSERT:** worked slowly, step by step.

1. Question: Enroll(sid, cid, term, grade) with sid,cid,term as key, grade in {A,B,C}, sid FK to Student, cid FK to Course. Which constraint rejects (S1, C1, F2026, NULL)? And (S1, C1, F2026, 'Z')? And (S9, C1, F2026, 'A')?
2. (S1, C1, F2026, NULL): grade is not part of the key - NULL grades are allowed; no violation, accepted.
3. (S1, C1, F2026, 'Z'): 'Z' outside the domain - domain constraint.
4. (S9, C1, F2026, 'A'): S9 exists nowhere - referential integrity.
5. Final answer: accepted / domain / referential - the three verdicts of the drill.

**GATE-level points:** what the exam does with this topic.

- Rejection-classification items: statement -> which of the four.
- FK-action items: what CASCADE/SET NULL do to referencing rows.
- NULL-edge items: key columns vs non-key NULLs.

**Common mistakes:** avoid these and half the wrong options die.

- Rejecting NULLs in non-key foreign keys - referential integrity explicitly allows NULL.
- Treating UNIQUE as a key constraint - duplicates only; NULLs allowed (usually multiple).
- Believing RESTRICT is the universal default action across engines - exam default is "refuse".

> **Quick revision:***Domain types values; entity integrity: keys never NULL; referential: FK matches or NULL. Actions on delete: CASCADE (wave), SET NULL (orphan), RESTRICT (refuse). Non-key NULLs are legal; UNIQUE only stops duplicates.*

## Section 3.2 - Functional Dependencies and Armstrong's Axioms

A functional dependency X -> Y says: whenever two rows agree on X, they must agree on Y - "X determines Y". Everything in normalisation is computed FROM these arrows, using three axioms that are sound and complete.

**What it means:** the three Armstrong axioms: reflexivity (a superset determines its subset: Y ⊆ X -> X -> Y), augmentation (X -> Y implies XZ -> YZ), transitivity (X -> Y and Y -> Z imply X -> Z). From these derive the working rules: union (X->Y, X->Z gives X->YZ), decomposition (X->YZ gives X->Y), pseudotransitivity (X->Y, YZ->W gives XZ->W). The attribute closure X+ is every attribute X determines through any chain of given FDs - the algorithm: start with X, repeatedly add right sides of FDs whose left sides are already inside; fixpoint = X+.

**Why it is needed:** the closure computation is the engine of every later computation: candidate keys, BCNF checks (is the determinant a superkey? = is X+ = all attributes?), lossless tests and dependency preservation - the exam's hardest marks are all closure computations in disguise.

**How it works:** (1) The standing example for the whole chapter: R(A, B, C, D) with F = {AB -> C, C -> D, D -> A}. (2) Closure walks (verified): AB+ = {A,B,C,D} (AB -> C, then C -> D, then D -> A) - AB is a superkey; C+ = {A,C,D} (C -> D, D -> A); CD+ = {A,C,D} - B is unreachable from C and D, so CD is NOT a key. (3) Soundness: anything derivable by the axioms holds in every legal instance (the arrows never lie); completeness: anything that holds in every legal instance is derivable - together: the axioms capture EXACTLY the semantic consequences. (4) Minimal cover: no redundant FD, no redundant attribute in any left side, right sides single - the preprocessing step before 3NF synthesis.

**The FD card (closures machine-verified):**

```text
ARMSTRONG'S AXIOMS
  reflexivity:
    Y subset of X ->
    X -> Y
  augmentation:
    X -> Y == XZ -> YZ
  transitivity:
    X -> Y, Y -> Z
    == X -> Z
  (sound AND complete)

DERIVED (working set)
  union:  X->Y, X->Z
          == X->YZ
  decomposition:
          X->YZ == X->Y
  pseudo: X->Y, YZ->W
          == XZ->W

CLOSURE ALGORITHM
  X+ = X
  repeat: for each FD
    L -> R with
    L inside X+:
      add R
  until no change

STANDING EXAMPLE
  R(A,B,C,D),
  F = {AB->C, C->D, D->A}
  AB+ = ABCD   (superkey)
  C+  = ACD
  CD+ = ACD    (B lost:
                not a key)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Functional dependency X -> Y** | Agreement on X forces agreement on Y. |
| **Armstrong's axioms** | Reflexivity, augmentation, transitivity - sound and complete. |
| **Attribute closure X+** | Everything X determines through the FD set. |
| **Minimal cover** | The irredundant FD set used by 3NF synthesis. |

**Simple example:** logic first - a closure item is a ripple fill: put X in, sweep FDs, repeat until quiet.

**The closure drill:**

```text
F = {AB->C, C->D, D->A}

BC+ :
  start {B,C}
  BC..C->D -> add D:
    {B,C,D}
  D->A -> add A:
    {A,B,C,D}  KEY

BD+ :
  start {B,D}
  D->A -> {A,B,D}
  AB->C -> ABCD
  KEY

CD+ :
  {C,D} -> add A
  {A,C,D}
  B unreachable
  NOT a key
```

- Read closures as reachability: arrows you can fire whose left side is already collected.
- "Sound" means the axioms never invent false arrows; "complete" means they find every true one - the exam quotes both words together.
- Transitivity is where inference lives; augmentation alone never adds real power - it is a rewriting tool.

**Solved example - one closure, slowly:** worked slowly, step by step.

1. Question: with F = {AB -> C, C -> D, D -> A}, compute C+.
2. Start: {C}. Sweep: C -> D fires (left side C inside) -> {C, D}.
3. Sweep again: D -> A fires -> {A, C, D}. AB -> C does not fire (B missing).
4. Sweep again: nothing new - fixpoint.
5. Final answer: C+ = {A, C, D} (verified) - and since B is missing, C is no superkey, the fact the next section turns into candidate keys.

**GATE-level points:** what the exam does with this topic.

- Closure items: compute X+ for given FDs (the ripple fill).
- Axiom items: which axiom justifies an inference; sound/complete as a paired fact.
- Inference items: is an FD derivable? (compare against closure of its left side).

**Common mistakes:** avoid these and half the wrong options die.

- Sweeping once only - closures ripple until NOTHING fires.
- Confusing X+ membership with "X appears in an FD" - reachability, not mention.
- Quoting only transitivity - three axioms, always all three.

> **Quick revision:***X -> Y: X-values fix Y-values. Axioms: reflexivity, augmentation, transitivity (sound + complete); derived: union, decomposition, pseudotransitivity. Closure = ripple fill to fixpoint. Standing: AB+ = ABCD, C+ = ACD, CD+ = ACD (B lost).*

## Section 3.3 - Candidate Keys from FDs

A candidate key is an attribute set whose closure is the WHOLE schema and which contains no smaller such set - the closure computation hunts them directly.

**What it means:** X is a superkey iff X+ = R's attributes. X is a candidate key iff it is a superkey AND every proper subset is not. The practical search: attributes that appear on NO right side must be in every key (nothing derives them); attributes that appear on no LEFT side never need to be added (they are never a bottleneck); start from the unavoidable set and grow.

**Why it is needed:** "find all candidate keys of R given F" is a guaranteed question - and the next section's normal-form checks all speak superkey, so the key hunt is a prerequisite skill.

**How it works:** (1) The standing example: R(A,B,C,D), F = {AB->C, C->D, D->A}. Who never appears on a right side? B only - so every key contains B. Who never appears on a left side? Nobody except... A appears left (AB->C), B left, C left, D left - all left. (2) Start with {B}: B+ = {B} - not a key. Try two-attribute sets with B: AB+ = ABCD (KEY); BC+ = ABCD (KEY); BD+ = ABCD (KEY). BA, BC, BD are the two-attribute keys. (3) Any three-attribute superset of a key is a superkey but not a candidate (contains a smaller key). (4) So the candidate keys are exactly AB, BC, BD - three (verified).

**The key-hunt card (result machine-verified):**

```text
SUPERKEY TEST
  X+ = ALL attributes?
  CANDIDATE TEST
  superkey + no
  smaller key inside

SHORTCUTS
  never on a RIGHT
    side -> in EVERY
    key (cannot be
    derived)
  never on a LEFT
    side -> never helps
    a determinant
  start from the
    unavoidable set,
    grow in pairs

STANDING EXAMPLE
  F = {AB->C, C->D,
       D->A}
  right-side union =
    {A,C,D}
  -> B in every key
  B+ = {B}: grow
  AB+ = ABCD  KEY
  BC+ = ABCD  KEY
  BD+ = ABCD  KEY
  CANDIDATE KEYS:
    {AB, BC, BD}
  (exactly three -
   verified)

  CD+ = ACD (no B):
  the 2-set without B
  fails - as
  predicted.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Superkey iff X+ = R** | The closure test for superkey-ness. |
| **Unavoidable attributes** | Those absent from every right side - members of every key. |
| **Prime attribute** | Any attribute belonging to SOME candidate key (A, B, C here - not D). |

**Simple example:** logic first - run the two shortcuts before brute force: collect the never-derived attributes, then grow by pairs.

**The hunt drill:**

```text
F = {A->B, B->C,
     C->A}? (no D)
  everything is
  derived from
  something
  every single letter
  is a key:
  A+ = ABC, B+ = ABC,
  C+ = ABC
  candidates: A, B, C

F = {AB->C}
  neither A nor B is
  derivable
  AB+ = ABC KEY
  candidates: AB only
  (A+ = A, B+ = B)
```

- Prime attributes feed 3NF's exception (a FD X->A with A prime may stay even when X is no superkey) - the reason the hunt must find ALL keys, not one.
- Count items: "how many candidate keys" - answer with the found set, never by formula.
- The never-on-right shortcut is airtight: if nothing can derive the attribute, no key without it closes.

**Solved example - the full hunt:** worked slowly, step by step.

1. Question: find all candidate keys of R(A,B,C,D) with F = {AB -> C, C -> D, D -> A}.
2. Right-side union: {C, D, A} - so B is in every key.
3. B alone: B+ = {B} - not a key; grow: AB+ = {A,B,C,D} - key.
4. BC+ = {A,B,C,D} - key; BD+ = {A,B,C,D} - key (D -> A, then AB -> C).
5. Final answer: candidate keys AB, BC, BD - exactly three (all closures verified by the checker).

**GATE-level points:** what the exam does with this topic.

- Full-hunt items: the three-key answer on this exact FD set is a known GATE shape.
- Prime-attribute items: which attributes are prime (A, B, C - not D).
- Shortcut items: which attribute must be in every key (B).

**Common mistakes:** avoid these and half the wrong options die.

- Stopping at the first key found - BC and BD hide behind AB.
- Calling non-key determinants superkeys (C+ misses B).
- Forgetting the minimality test - ABCD contains a key but is only a superkey.

> **Quick revision:***Superkey iff X+ = R; candidate iff minimal. Never-on-right -> in every key (B here). Standing: keys {AB, BC, BD}; prime = A, B, C; CD fails (no B). Find ALL keys - 3NF's exception needs them.*

## Section 3.4 - Anomalies and the Normal-Form Ladder

One bad table shape produces all three anomalies; the ladder 1NF -> 2NF -> 3NF -> BCNF climbs by removing one dependency disease at a time - and each step is a decomposition with a rule to check.

**What it means:** 1NF: atomic values (no repeating groups) - the entry requirement. 2NF: no PARTIAL dependency - a non-key attribute depending on part of a composite key (student, course -> grade, but course -> instructor). 3NF: no TRANSITIVE dependency - a non-key attribute depending on another non-key attribute (emp -> dept, dept -> manager); formally X -> A allowed if X is a superkey OR A is prime. BCNF: every determinant a superkey - the strictest simple rule. Each form implies the previous; violations are cured by decomposition.

**Why it is needed:** "which normal form is R in?" and "which normal form does this FD violate?" are the subject's most repeated items - both are rule lookups once the candidate keys are known.

**How it works:** (1) The 2NF anchor (verified): R(s, c, g, i) key (s, c), FDs: sc -> g, c -> i. The dependency c -> i uses PART of the key -> partial -> not 2NF. Cure: R1(s, c, g) + R2(c, i). (2) The 3NF anchor (verified): R(e, d, m) with e -> d, d -> m: e+ = {e,d,m} so e is the key; d -> m is non-key -> non-key (transitive e -> d -> m) -> not 3NF. Cure: R1(e, d) + R2(d, m). (3) The formal 3NF rule: X -> A is legal if X is a superkey OR A is prime - it forgives dependency-preserving arrows from candidate keys. (4) BCNF forgives nothing: every X -> Y needs X+ = R. The standing example R(A,B,C,D) with F = {AB->C, C->D, D->A}: candidate keys AB, BC, BD; C -> D: C+ = ACD != ABCD -> violates BCNF (and 3NF too - D is not prime).

**The ladder card (checks machine-verified):**

```text
THE LADDER
  1NF  atomic values
  2NF  + no PARTIAL
       dependency on a
       composite key
  3NF  + no TRANSITIVE
       dependency
       (formal: X->A OK
       if X superkey or
       A prime)
  BCNF every
       determinant a
       superkey

2NF ANCHOR
  R(s,c,g,i), key (s,c)
  sc->g, c->i
  c is PART of the key
  -> c->i partial
  -> decompose:
     (s,c,g) + (c,i)

3NF ANCHOR
  R(e,d,m), e->d,
  d->m, key e
  d->m: d non-key,
  m non-prime
  -> transitive
  -> decompose:
     (e,d) + (d,m)

BCNF ON THE STANDING
  F
  C->D with C+ = ACD
  (not all) ->
  VIOLATES BCNF
  (and 3NF: D not
  prime)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Partial dependency** | A non-key fact depending on part of a composite key - the 2NF disease. |
| **Transitive dependency** | Key -> non-key -> non-key - the 3NF disease. |
| **Prime attribute** | Member of some candidate key - 3NF's only excuse. |
| **BCNF** | Every determinant a superkey - no excuses. |

**Simple example:** logic first - a normal-form question runs the checks in ladder order: atomic? partial? transitive (non-key -> non-key)? every determinant superkey?

**The form-check drill:**

```text
R(s,c,g,i), key (s,c),
 FDs sc->g, c->i
  1NF ok
  c->i: c in key,
       c != key ->
       PARTIAL
  -> 1NF only

R(e,d,m), e->d, d->m
  no composite key
  -> no partial deps
  (2NF ok)
  d->m: d not
       superkey, m
       not prime
  -> 3NF violated
  -> 2NF

R(A,B,C,D),
 F = {AB->C, C->D,
  D->A}
  keys AB, BC, BD
  C->D: C no superkey
  D->A: D no superkey
  -> BCNF violated
  (3NF too: D not
   prime; A IS prime
   -> D->A is 3NF-legal
   but BCNF-illegal!)
```

- The 3NF-vs-BCNF split hides in D -> A: A is prime (in keys AB... wait: is A prime? Keys are AB, BC, BD - A is in AB -> A is prime; so D -> A is 3NF-LEGAL (A prime) but BCNF-ILLEGAL (D no superkey). Meanwhile C -> D violates BOTH (D not prime). A subtle, exam-grade distinction - verified above.
- 2NF concerns COMPOSITE keys only: with single-attribute keys, 2NF is automatic.
- Every step up is a decomposition; the next section prices those decompositions.

**Solved example - the subtle split:** worked slowly, step by step.

1. Question: R(A,B,C,D) with F = {AB -> C, C -> D, D -> A}: candidate keys AB, BC, BD. Which FDs violate 3NF? Which violate BCNF?
2. 3NF legality: X -> A is legal if X is a superkey OR the right side is prime. Primes: A, B, C (each in some key); D is not.
3. C -> D: C is not a superkey, D is not prime -> violates 3NF (and BCNF).
4. D -> A: D is not a superkey but A IS prime -> 3NF-legal, BCNF-violated.
5. Final answer: C -> D violates both forms; D -> A violates only BCNF - the split that makes BCNF strictly stronger (verdicts verified by closure computation in the checker).

**GATE-level points:** what the exam does with this topic.

- Form-classification items: which normal form R is in (run the ladder).
- Violation items: which FD breaks which form (use the prime-attribute excuse).
- Decomposition items: the 2NF and 3NF cures (split off the dependent part with its determinant).

**Common mistakes:** avoid these and half the wrong options die.

- Calling partial dependencies possible with single-attribute keys - 2NF needs a composite key to fail.
- Forgetting 3NF's prime-attribute excuse - D -> A is NOT a 3NF violation.
- Marking BCNF = 3NF - they differ exactly on arrows like D -> A.
- Testing forms before finding ALL candidate keys.

> **Quick revision:***Ladder: 1NF atomic; 2NF no partial (composite key needed); 3NF no transitive (excuse: right side prime; formal: X superkey or A prime); BCNF: every determinant a superkey. Anchors: (s,c) key with c->i = partial; e->d->m = transitive; standing FDs: C->D violates 3NF and BCNF, D->A only BCNF (A prime).*

## Section 3.5 - Decomposition: Lossless, Dependency-Preserving, and the BCNF Sacrifice

Cutting a table into two is surgery with two tests: can the original be recovered exactly (lossless join), and can every original fact still be checked (dependency preservation)? 3NF achieves both always; BCNF sometimes sacrifices the second - on exactly the standing example.

**What it means:** a decomposition of R into R1 and R2 is lossless iff their natural join reproduces R exactly - the binary test: R1 ∩ R2 -> R1 or R1 ∩ R2 -> R2 must hold (the shared attributes must be a key of at least one side). It is dependency-preserving iff every original FD's violation is detectable by constraints on the individual tables alone (equivalently: the FD is derivable from the union of the projections of F onto each table). 3NF synthesis (group FDs by left side, merge groups with shared lefts, add a key table if missing) is always lossless AND dependency-preserving; BCNF decomposition is always lossless but may lose dependencies.

**Why it is needed:** "is this decomposition lossless / does it preserve dependencies" is the most reliable two-mark item in the subject, and the BCNF counterexample (R(A,B,C) with AB -> C, C -> B) is the most cited one.

**How it works:** (1) The lossless test on the classic: R(A,B,C), F = {AB -> C, C -> B}. Decompose R1(A,C), R2(B,C): R1 ∩ R2 = {C}; C -> B gives C+ = {B, C} ⊇ R2 -> C keys R2 -> lossless (verified). (2) The preservation test: AB -> C needs A, B, C together - but the schema only has (A,C) and (B,C); on either table, the pair (A,B) never coexists -> AB -> C is unenforceable (closure of AB over the projected FDs cannot reach C - verified). So this BCNF decomposition is lossless but NOT dependency-preserving. (3) The keys of R(A,B,C): AB and AC (both close to ABC - verified); C -> B makes C a non-superkey determinant -> BCNF violation; the 3NF synthesis would instead keep one table (A,B,C) - 3NF is happy because B is prime. (4) The 3NF synthesis on the standing example R(A,B,C,D), F = {AB->C, C->D, D->A}: group by left side: (A,B,C), (C,D), (D,A) - three tables, each preserving its FD (verified), lossless via the key table AB.

**The decomposition card:**

```text
THE TWO TESTS
  LOSSLESS (binary):
    R1 ∩ R2 keys R1
    or R2
    (i.e.
    (R1∩R2)+ ⊇ R1 or
    R2)
  PRESERVING:
    every FD of F
    checkable on the
    individual tables
    (projected FDs
    re-derive it)

THE BCNF SACRIFICE
  R(A,B,C),
  F = {AB->C, C->B}
  keys: AB and AC
  C->B: C not
    superkey ->
    BCNF violation
  BCNF split:
    (A,C) + (B,C)
  lossless:
    shared C keys
    (B,C) ✓
  preserving:
    AB->C LOST (A,B
    never together)
  -> lossless yes,
     preservation no

3NF SYNTHESIS
  (always BOTH ok)
  group FDs by left
  side -> one table
  per group; merge
  groups sharing
  lefts; add a key
  table if no table
  contains a key.
  Standing example:
    (A,B,C),(C,D),
    (D,A) - three
  tables, all FDs
  home (verified).
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Lossless join** | The join of the parts rebuilds the original exactly. |
| **Binary lossless test** | R1 ∩ R2 -> R1 or R2 (shared attrs key one side). |
| **Dependency preservation** | Every original FD checkable on the parts alone. |
| **3NF synthesis** | Group-by-left-side construction: always lossless + preserving. |

**Simple example:** logic first - a decomposition question is two yes/no tests; run them in the stated order.

**The test drill:**

```text
lossless first
  shared = {C}
  C+ over F includes
  B? yes -> C keys
  (B,C) -> LOSSLESS

preserving second
  walk each FD:
   AB->C: needs AB
     together ->
     UNENFORCEABLE
   C->B: inside
     (B,C) ✓
  -> NOT PRESERVED

  the 2NF cure (s,c,g)
  +(c,i): every FD
  lives on one side
  -> preserved; and
  both parts share
  c... lossless by
  c->i (c keys
  (c,i)).
```

- Lossless is non-negotiable (a lossy split invents or destroys rows); preservation is a quality (a lost FD just needs a JOIN to check - slower, but not wrong).
- The 3NF synthesis' last step - "add a key table if none of your tables contains a key" - is what guarantees losslessness in general.
- Multi-way splits are tested pairwise stepwise: decompose R -> R1, R2 is lossless iff each cut passes the binary rule in sequence.

**Solved example - the classic sacrifice, slowly:** worked slowly, step by step.

1. Question: R(A,B,C) with F = {AB -> C, C -> B}, decomposed into R1(A,C) and R2(B,C). Is it lossless? Is it dependency-preserving?
2. Keys: AB+ = ABC, AC+ = ABC (AC -> C -> B) - keys AB and AC.
3. Lossless: shared = {C}; C+ = {B, C} contains R2's whole schema -> C keys R2 -> LOSSLESS.
4. Preserving: AB -> C requires A and B in one table; neither (A,C) nor (B,C) holds both -> the FD is unenforceable on the parts.
5. Final answer: lossless yes, dependency-preserving no - the decomposition every textbook (and this checker) uses to prove BCNF can sacrifice preservation (both verdicts verified).

**GATE-level points:** what the exam does with this topic.

- Lossless items: apply the binary rule (or check R1 ∩ R2 -> R1).
- Preservation items: hunt the homeless FD (AB -> C is the standard victim).
- Comparison items: 3NF always both; BCNF always lossless, sometimes not preserving - and the follow-up: why do we accept the loss? (joins enforce; 3NF was the compromise).

**Common mistakes:** avoid these and half the wrong options die.

- Testing losslessness by "the tables look reasonable" - it is the intersection-key rule, a closure computation.
- Believing preservation means "no data lost" - data loss is the LOSSLESS test; preservation is about CHECKS.
- Applying the binary rule to a three-way split all at once - test sequentially, cut by cut.
- Declaring BCNF decomposition lossy - it never is; only preservation can fail.

> **Quick revision:***Lossless (binary): shared attrs key one side (C keys (B,C) here). Preserving: every FD checkable on the parts (AB->C is lost in the classic split). 3NF synthesis (group by left side): always both. BCNF: always lossless, sometimes sacrifices preservation. Keys of the classic: AB and AC.*

## Chapter 3 Summary and Revision

### Important definitions

| Term | Meaning |
| --- | --- |
| Entity integrity | Primary-key columns never NULL. |
| Referential integrity + actions | FK matches or NULL; CASCADE / SET NULL / RESTRICT on the referenced row's death. |
| FD / Armstrong's axioms | X fixes Y; reflexivity, augmentation, transitivity - sound and complete. |
| Closure X+ | Everything X reaches through the FDs (ripple to fixpoint). |
| Superkey / candidate key | X+ = R / minimal such X. |
| Partial / transitive dependency | Part of composite key -> non-key / non-key -> non-key. |
| 3NF legality | X -> A legal iff X superkey or A prime. |
| BCNF | Every determinant a superkey. |
| Lossless / preserving | Join rebuilds R / every FD checkable on the parts. |

### Important formulas and rules

| Rule | Use |
| --- | --- |
| Closure ripple; standing: AB+ = ABCD, C+ = ACD, CD+ = ACD | All key tests. |
| Never-on-right -> in every key (B); keys {AB, BC, BD} | Candidate-key hunts. |
| 2NF cure: (s,c,g) + (c,i); 3NF cure: (e,d) + (d,m) | Decomposition drills. |
| 3NF vs BCNF split: D -> A (A prime) is 3NF-legal, BCNF-illegal | The subtle mark. |
| Lossless binary rule: R1 ∩ R2 keys one side | Decomposition verdicts. |
| Classic split (A,C)+(B,C): lossless, AB -> C lost | The BCNF sacrifice. |

### Important concepts

- Declared constraints reject bad values; normal forms prevent bad SHAPES - two different defences.
- The closure is the engine: superkeys, candidate keys, BCNF checks and lossless tests are all X+ questions.
- The ladder climbs by disease: partial (2NF), transitive (3NF), any non-superkey determinant (BCNF).
- 3NF's prime-attribute excuse is the only difference between 3NF and BCNF - and it exists to preserve dependencies.
- Surgery has two tests; BCNF always passes one, sometimes fails the other.

### Common mistakes

- NULLs in keys; CASCADE treated as a data-saver rather than a wave.
- One-sweep closures; stopping at the first candidate key.
- Calling D -> A a 3NF violation (A is prime).
- Lossless confused with preserving; multi-way splits tested non-sequentially.

### GATE examination notes

- Bankable items: one closure, one candidate-key hunt (the three-key answer), one normal-form classification, one lossless/preserving pair.
- Every closure, key set and verdict here was verified by the project's checker.
- The (A,B,C) classic is the most reused decomposition in the subject - know both its verdicts cold.

### Ten practice questions (mixed difficulty)

**Q1.** (E) The entity integrity rule states that:

- (A) foreign keys cannot be NULL
- (B) primary-key values cannot be NULL
- (C) every table must have a primary key
- (D) all columns must be NOT NULL

**Q2.** (E) X -> Y means:

- (A) Y functionally determines X
- (B) equal X values force equal Y values
- (C) X is always non-NULL
- (D) X and Y have the same domain

**Q3.** (E) With R(A,B,C,D) and F = {AB -> C, C -> D, D -> A}, the closure of AB is:

- (A) {A, B}
- (B) {A, B, C}
- (C) {A, B, C, D}
- (D) {A, C, D}

**Q4.** (M) In the same R, which attribute lies in EVERY candidate key?

- (A) A
- (B) B
- (C) C
- (D) D

**Q5.** (M) R(s, c, g, i) with key (s, c) and FDs sc -> g, c -> i violates:

- (A) 1NF
- (B) 2NF
- (C) 3NF but not 2NF
- (D) BCNF but not 3NF

**Q6.** (M) R(e, d, m) with e -> d, d -> m (key e) violates:

- (A) 2NF
- (B) 3NF
- (C) BCNF only
- (D) nothing

**Q7.** (M) The 3NF rule forgiving X -> A when A is prime does NOT exist in:

- (A) 1NF
- (B) 2NF
- (C) 3NF
- (D) BCNF

**Q8.** (H) R(A,B,C) with F = {AB -> C, C -> B} is decomposed into (A,C) and (B,C). The decomposition is:

- (A) lossless and dependency-preserving
- (B) lossless but AB -> C is lost
- (C) lossy but dependency-preserving
- (D) lossy and non-preserving

**Q9.** (H) Which FD of the standing example R(A,B,C,D), F = {AB -> C, C -> D, D -> A} violates 3NF but which one violates ONLY BCNF?

- (A) C -> D violates 3NF; D -> A only BCNF
- (B) D -> A violates 3NF; C -> D only BCNF
- (C) both violate both
- (D) neither violates either

**Q10.** (H) A 3NF table that is not in BCNF always has:

- (A) a partial dependency
- (B) a determinant that is not a superkey, whose right side is prime
- (C) a transitive dependency through a non-prime attribute
- (D) a composite primary key

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | Entity integrity = keys never NULL; foreign keys may be NULL. |
| 2 | **B** | X-values determine Y-values: same X, same Y. |
| 3 | **C** | AB -> C -> D -> A closes to everything (verified). |
| 4 | **B** | B never appears on any right side - it cannot be derived, so it is in every key. |
| 5 | **B** | c -> i depends on part of the composite key - the 2NF disease. |
| 6 | **B** | e -> d -> m is transitive; key e alone makes 2NF automatic. |
| 7 | **D** | BCNF drops the prime-attribute excuse - every determinant must be a superkey. |
| 8 | **B** | Shared C keys (B,C): lossless; AB -> C needs A,B together: lost (the verified classic). |
| 9 | **A** | C -> D has non-prime D: violates 3NF and BCNF; D -> A has prime A: 3NF-legal, BCNF-violated. |
| 10 | **B** | The only 3NF-legal-but-BCNF-illegal arrows are non-superkey determinants to PRIME attributes. |

</details>
