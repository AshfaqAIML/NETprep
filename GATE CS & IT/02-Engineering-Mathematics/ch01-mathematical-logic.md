# Chapter 1 - Propositional and First-Order Logic

> Subject: Engineering Mathematics (Section 1 of the CS paper)
> Place in the textbook: Engineering Mathematics Volume, Chapter 1 of 8
> Covers the official topic: propositional and first order logic
> Prepared: 16 December 2026

Logic is the grammar of proof: every later chapter of this volume - relations, groups, graph theorems - states its facts as logical statements, and GATE tests logic directly with some of the most predictable marks on the paper. This chapter builds it from single sentences to statements about whole sets.

How this chapter works: four lessons. First propositions and the five connectives, then the implication family (the source of most logic mistakes), then logical equivalences, tautologies and satisfiability, and finally first-order logic with its two quantifiers.

Prerequisites: none - this is the entry point of Engineering Mathematics. One habit from the first page: translate every English statement into symbols BEFORE judging it; the English is where the traps live, and the symbols are where they die.

## Section 1.1 - Propositions and Connectives

A proposition is a sentence that is definitely true or definitely false - never both, never neither. Connectives are the five glue words that join propositions into compound ones.

**What it means:** '2 + 2 = 4' is a proposition (true). 'Is it raining?' is not (a question). 'x > 5' is not (it depends on x - it is an open sentence, true or false only after x is fixed). The connectives: NOT (negation, written not-p), AND (conjunction, p and q), OR (disjunction, the inclusive p or q or both), IMPLIES (if p then q), and IFF (biconditional, p if and only if q).

**Why it is needed:** every logic question begins by deciding what is actually a proposition and how a compound statement's truth depends on its parts - and that dependency is one fixed table, worth memorising once and forever.

**How it works:** each connective is defined by its rows in the truth table. AND is true only when both parts are true; OR is false only when both parts are false; NOT flips; p implies q is false only in the single case p true and q false; and p iff q is true exactly when p and q agree. The precedence order to apply when brackets are missing: NOT, then AND, then OR, then IMPLIES, then IFF.

**The master truth table (the one table to memorise):**

```text
p     q    not-p  p AND q  p OR q  p -> q  p IFF q
------------------------------------------------------
T     T      F       T        T       T        T
T     F      F       F        T       F        F
F     T      T       F        T       T        F
F     F      T       F        F       T        T

Reading the two famous columns:
  p -> q is FALSE in exactly ONE row:
       p true, q false (a promise broken).
  p IFF q is TRUE in exactly the two rows
       where p and q AGREE.

A formula with n variables has 2^n rows:
  2 vars -> 4 rows;  3 -> 8;  4 -> 16.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Proposition** | a declarative sentence with exactly one truth value: 'Every BST is a tree' (true). Commands, questions and open sentences (with free variables) are not propositions. |
| **Connective** | a joiner of propositions: NOT, AND, OR, IMPLIES (->), IFF - each fully defined by its truth-table rows. |
| **Inclusive OR** | p OR q is true when at least one part is true - both true still gives true; the 'exclusive or' (exactly one) is a different connective (XOR). |
| **Implication (p -> q)** | 'if p then q': false only when p is true and q is false; a false p makes it true regardless of q (vacuously). |
| **Biconditional (p IFF q)** | 'p if and only if q': true exactly when both sides share one truth value. |
| **Truth-table size** | a formula over n distinct variables has 2^n rows - the first quick-answer of many questions. |

**Simple example:** logic first - count the variables, draw the 2^n rows, fill column by column from innermost brackets outward.

**Evaluating (p -> q) AND r by hand:**

```text
Variables: p, q, r -> 2^3 = 8 rows.
Build helper column (p -> q) first, then
AND it with r:

p q r | p->q | (p->q) AND r
------------------------------
T T T |  T   |    T
T T F |  T   |    F
T F T |  F   |    F
T F F |  F   |    F
F T T |  T   |    T
F T F |  T   |    F
F F T |  T   |    T
F F F |  T   |    F

TRUE in exactly 2 of 8 rows - counting the
true rows of a table is itself a GATE
question family.
```

- Exclusive OR (XOR, written + in a circle) is true when exactly one side is true: over p, q it is true in 2 of the 4 rows - and p XOR q is equivalent to (p OR q) AND NOT(p AND q).
- NAND and NOR (AND/OR followed by NOT) are each functionally complete - every formula can be built from either one alone.
- 'This sentence is false' is not a proposition: assigning either truth value creates a contradiction (the liar paradox).
- The number of distinct truth functions over n variables is 2^(2^n): 4 functions over one variable, 16 over two.

**Solved example - which sentences are propositions?:** worked slowly, step by step.

1. Question: which of these are propositions? (i) 'Sorting a sorted array is fast.' (ii) 'Is 7 prime?' (iii) 'x + 1 = 5' (iv) 'Every even number greater than 2 is the sum of two primes.'
2. (i) is subjective - 'fast' has no fixed truth value - so it is not a proposition (in logic).
3. (ii) is a question: no truth value, not a proposition.
4. (iii) contains the free variable x: true for x = 4, false otherwise - an open sentence, not a proposition until x is fixed or a quantifier is attached.
5. (iv) (Goldbach's statement) has a definite truth value even though nobody knows which - it IS a proposition. A proposition does not need a KNOWN truth value, only a definite one.
6. Final answer: only (iv).

**Solved example - counting true rows of a compound:** worked slowly, step by step.

1. Question: in how many of the 8 rows of its truth table is (p OR q) AND NOT r true?
2. (p OR q) is false in 2 of 8 rows (p = F, q = F) and true in 6.
3. NOT r is true in the 4 rows where r = F.
4. The AND needs both: rows with (p OR q) true AND r false - of the 4 rows with r = F, those where p or q is true: all except (F, F, F), so 3 rows.
5. Final answer: 3 of 8 rows (verified by enumeration in the project's checker).

**GATE-level points:** what the exam does with this topic.

- GATE logic questions cluster into: translate English to symbols, find the equivalent formula among options, count truth-table rows, and tautology/satisfiability checks - all four are trained in this chapter.
- Options usually include the three false friends: converse instead of contrapositive, AND instead of OR under negation (De Morgan slips), and XOR instead of OR.
- When stuck, draw the table - with 3 variables it is only 8 rows, and the question is then pure bookkeeping.

**Common mistakes:** avoid these and half the wrong options die.

- Treating 'or' as exclusive in English - in logic OR includes both, and the exclusive version must be asked for explicitly.
- Reading p -> q as 'p causes q' - it is a truth function, false only in the T, F row; no causation is needed.
- Forgetting a false hypothesis makes any implication true ('if 2 is odd then ...' is automatically true).
- Missing the row count: a 4-variable question has 16 rows, not 8 - the most common quick-answer slip.

> **Quick revision:** *Proposition = one definite truth value. NOT flips; AND true only both-true; OR false only both-false; p->q false only T,F; IFF true when sides agree. Precedence: NOT, AND, OR, ->, IFF. n variables -> 2^n rows; XOR true in 2 of 4 rows; NAND and NOR are functionally complete.*

## Section 1.2 - The Implication Family

The implication p -> q is the most-tested connective because English clothes it in half a dozen phrases - and each phrase either means p -> q or its reverse, and mixing them up is exactly the designed error.

**What it means:** from p -> q ('if p then q', 'p is sufficient for q', 'q is necessary for p', 'p only if q') three relatives arise: the converse q -> p, the inverse NOT-p -> NOT-q, and the contrapositive NOT-q -> NOT-p. Only the contrapositive is equivalent to the original; the converse and inverse are equivalent to each other, but not to the original.

**Why it is needed:** half of GATE logic is one of two questions: 'which formula is equivalent?' (answer: contrapositive) and 'translate this sentence' (answer: it depends on if/only-if/every/unless). Both are decided by the phrase dictionary below.

**How it works:** memorise the dictionary, then always draw the 4-row mini-table of the original and the candidate: the columns that agree everywhere are the equivalent ones. For 'unless': 'p unless q' means 'if not q then p' (equivalently, p OR q). For 'only if': 'p only if q' means p -> q; 'p if q' means q -> p - one tiny word moves the arrow.

**The phrase dictionary and the three relatives:**

```text
ALL OF THESE MEAN  p -> q
  'if p then q'        'p implies q'
  'p is sufficient for q'
  'q is necessary for p'
  'p only if q'         (NOT 'q only if p'!)

THE THREE RELATIVES OF  p -> q
  converse    :  q -> p
  inverse     :  not-p -> not-q
  contrapositive : not-q -> not-p   == p -> q

'p unless q'  =  'if not q then p'  =  p OR q

PROOF BY MINI-TABLE (the only 4 rows
that matter):
p  q | p->q | not-q -> not-p
--------------------------------
T  T |  T   |    T
T  F |  F   |    F
F  T |  T   |    T
F  F |  T   |    T
Columns identical row by row:
contrapositive == original.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Converse** | q -> p, the reversed implication; NOT equivalent to p -> q - 'if it is a BST then it is a tree' is true, its converse is not. |
| **Inverse** | NOT-p -> NOT-q; equivalent to the CONVERSE (and equally not to the original). |
| **Contrapositive** | NOT-q -> NOT-p; the one relative equivalent to p -> q - the workhorse of proofs. |
| **Necessary condition** | q is necessary for p when p -> q: without q, p cannot happen. |
| **Sufficient condition** | p is sufficient for q when p -> q: p alone guarantees q. |
| **Unless** | 'p unless q' = 'if not q then p' = p OR q - the one English word students translate backwards. |

**Simple example:** logic first - name the arrow's direction before touching the options: which phrase is on the left of 'if', and which side owns 'only'.

**Translating before deciding:**

```text
"You receive a certificate only if you
 pass the exam."

'p only if q'  =  p -> q
  p = receive certificate
  q = pass exam
=>  certificate -> passed.

So: receiving guarantees passing
(but passing alone may not guarantee
receiving - there may be extra rules).

Contrapositive (equivalent):
  did NOT pass -> does NOT receive.
```

- 'p if q' and 'p only if q' differ by one word and reverse the arrow: 'p if q' = q -> p; 'p only if q' = p -> q.
- Necessary vs sufficient in one line: 'passing the exam is necessary for the certificate' = certificate -> passed; 'winning the lottery is sufficient for being rich' = won -> rich.
- A statement and its contrapositive share truth tables; a statement and its converse generally do not - when both hold, that is the biconditional IFF.
- 'p unless q' = NOT-q -> p = p OR q - test it: 'the alarm rings unless disarmed' = alarm OR disarmed.

**Solved example - the converse that is not equivalent:** worked slowly, step by step.

1. Question: 'If a graph is a tree then it is connected.' Which of these is logically equivalent? (i) if a graph is connected then it is a tree (ii) if a graph is not a tree then it is not connected (iii) if a graph is not connected then it is not a tree.
2. Original: tree -> connected (true as a statement about graphs).
3. (i) is the converse - connected -> tree; not equivalent (a cycle is connected, not a tree).
4. (ii) is the inverse - not-tree -> not-connected; equivalent to the converse, so also wrong.
5. (iii) is the contrapositive - not-connected -> not-tree; equivalent by definition.
6. Final answer: (iii) only - and as a bonus, (iii) is also plainly true: a disconnected graph cannot be a tree.

**Solved example - translating 'necessary' and 'unless':** worked slowly, step by step.

1. Question: 'A program compiles only if it has no syntax error. A program runs unless it has a bug.' Write both in symbols (C = compiles, S = has a syntax error, R = runs, B = has a bug).
2. Sentence 1 uses ONLY IF: C -> NOT S (compiling guarantees no syntax error).
3. Sentence 2 uses UNLESS: 'R unless B' = NOT B -> R = R OR B.
4. Careful with sentence 1's phrasing: 'only if it has no syntax error' carries the NOT inside the condition.
5. Final answer: C -> NOT S, and R OR B (equivalently NOT-B -> R).

**GATE-level points:** what the exam does with this topic.

- The equivalence options are almost always: contrapositive (correct), converse, inverse, and a De Morgan mangling - the dictionary decides in seconds.
- Necessary/sufficient questions in GATE often wear probability or programming clothes; the translation step is identical.
- If the options are formulas, a 4-row mini-table of the original against each candidate ends all doubt mechanically.

**Common mistakes:** avoid these and half the wrong options die.

- Assuming the converse follows from a true implication - the classic 'affirming the consequent' error.
- Translating 'only if' as 'if' - the two differ exactly by arrow direction.
- Forgetting that inverse and converse are equivalent to each OTHER, and thinking the inverse is the equivalent one.
- Rendering 'p unless q' as q -> p instead of NOT-q -> p.

> **Quick revision:** *p -> q reads: if p then q; p sufficient for q; q necessary for p; p only if q. Contrapositive NOT-q -> NOT-p is THE equivalent. Converse q -> p and inverse NOT-p -> NOT-q are equivalent to each other, not to the original. 'p unless q' = NOT-q -> p = p OR q.*

## Section 1.3 - Equivalences, Tautologies and Satisfiability

Two formulas are equivalent when their truth tables agree in every row. A formula true in every row is a tautology; false in every row, a contradiction; mixed, a contingency. Satisfiability asks the milder question: is there at least one true row?

**What it means:** equivalence (written = with three bars, or <=>) is row-by-row equality of truth tables. The standard equivalences are a short list of algebra laws - De Morgan's pair, the implication law, distributivity, idempotence - that let you reshape formulas without ever drawing a table.

**Why it is needed:** GATE asks 'which of the following is equivalent to ...' more often than it asks for truth tables - and tautology/satisfiability questions are the CS-theory preview (the same vocabulary returns in Theory of Computation as SAT and validity).

**How it works:** (1) The implication law first: p -> q = NOT-p OR q - it turns every implication into OR form. (2) De Morgan: NOT(p AND q) = NOT-p OR NOT-q, and NOT(p OR q) = NOT-p AND NOT-q - the NOT crosses the connective and flips it. (3) Distributivity works like algebra: p AND (q OR r) = (p AND q) OR (p AND r), and dually. (4) Satisfiability is decided by finding one true row; unsatisfiable is the contradiction. A formula and its negation can never BOTH be unsatisfiable - and F is a tautology exactly when NOT-F is a contradiction, the duality worth carrying into every 'always true' question.

**The law sheet (every line verified by enumeration):**

```text
IMPLICATION LAW
  p -> q            =  NOT-p OR q

DE MORGAN (both directions)
  NOT(p AND q)      =  NOT-p OR NOT-q
  NOT(p OR q)       =  NOT-p AND NOT-q

DISTRIBUTIVITY
  p AND (q OR r)    =  (p AND q) OR (p AND r)
  p OR (q AND r)    =  (p OR q) AND (p OR r)

IDENTITY / IDEMPOTENT / ABSORPTION
  p AND T = p;      p OR F = p
  p AND p = p;      p OR p = p
  p OR (p AND q) = p

TAUTOLOGY / CONTRADICTION / CONTINGENCY
  p OR NOT-p        : tautology   (all T)
  p AND NOT-p       : contradiction (all F)
  p OR q            : contingency (some T, some F)

A SAMPLE TAUTOLOGY (hypothetical syllogism)
  [(p -> q) AND (q -> r)] -> (p -> r)   : all T
  - the shape behind every chain proof,
    and behind GA Chapter 4's arrow rule.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Logical equivalence** | two formulas with identical truth tables; the laws let you prove it without drawing the table. |
| **Tautology** | true under every assignment of variables (all rows T). |
| **Contradiction** | false under every assignment (all rows F); also called unsatisfiable. |
| **Contingency** | neither extreme - true in some rows, false in others. |
| **Satisfiable** | at least one row is true; a formula and its negation cannot both be unsatisfiable, and one of them is always satisfiable. |
| **Implication law** | p -> q = NOT-p OR q - the translation that turns any formula into AND/OR form. |

**Simple example:** logic first - simplify by law before you table; the table is the judge of last resort, not the first tool.

**Simplifying with laws, not tables:**

```text
Simplify:  NOT( NOT-p OR q )

De Morgan on the outside:
     = NOT(NOT-p) AND NOT-q
     = p AND NOT-q

Check against the direct reading:
  NOT-p OR q is FALSE only when p=T, q=F
  (that is exactly when p AND NOT-q = T).

One law pair, no table - and the
mini-check above is how you confirm
you did not flip a connective.
```

- The fastest equivalence route for implications: apply the implication law to BOTH sides before comparing.
- A formula is a tautology exactly when its negation is a contradiction; GATE's 'always true' options mean tautology.
- XOR facts worth knowing: p XOR q = (p OR q) AND NOT(p AND q), and p XOR p = F - XOR of a formula with itself is always false.
- With n variables there are 2^n rows: a tautology has all true, a contradiction none, a contingency at least one of each.

**Solved example - equivalence by laws (with a table audit):** worked slowly, step by step.

1. Question: is NOT(p AND q) -> NOT-p equivalent to NOT-p OR q?
2. Apply the implication law to the left side: NOT(NOT(p AND q)) OR NOT-p.
3. The double negation cancels: (p AND q) OR NOT-p.
4. Distribute: (NOT-p OR p) AND (NOT-p OR q); the first bracket is a tautology, so the whole thing = NOT-p OR q.
5. Final answer: yes - both sides equal NOT-p OR q (confirmed row-by-row in the project's checker: all 4 rows agree).

**Solved example - tautology, contradiction, or contingency?:** worked slowly, step by step.

1. Question: classify (p -> q) AND p -> q.
2. The main connective is the final ->; the hypothesis is (p -> q) AND p.
3. Case: if the hypothesis is false, the whole implication is automatically true.
4. Case: hypothesis true - then p -> q is true and p is true, so q must be true, making the conclusion q true as well.
5. Final answer: true in every row - a TAUTOLOGY (this shape is modus ponens, the inference rule every proof uses).

**GATE-level points:** what the exam does with this topic.

- The three GATE question shapes here: 'which is equivalent', 'which is a tautology', and 'which is satisfiable' - and their options recycle the same law list of this lesson.
- 'Always true' = tautology; 'never true' = contradiction/unsatisfiable; 'can be true' = satisfiable - read the option wording with this dictionary.
- Two equivalent formulas have identical truth tables; two contradictories have opposite tables - when stuck, audit the 8 rows of the 3-variable case.

**Common mistakes:** avoid these and half the wrong options die.

- Distributing NOT across AND or OR without flipping the connective - De Morgan's flip is the whole point.
- Believing a contingency is a tautology because it holds in the rows you happened to check - ALL rows must hold.
- Confusing 'equivalent' (same table) with 'both can be true' (much weaker).
- Forgetting the implication law when one side has -> and the other only AND/OR - first move: convert every implication.

> **Quick revision:** *p -> q = NOT-p OR q. De Morgan: NOT crosses AND/OR and flips. Distribute like algebra. Tautology all-T, contradiction all-F, contingency mixed; satisfiable = at least one T. Modus ponens (p->q AND p) -> q is a tautology; hypothetical syllogism chains arrows.*

## Section 1.4 - First-Order Logic: Predicates and Quantifiers

Propositional logic cannot say 'every program has a bug' - that sentence talks about ALL members of a set at once. First-order logic (FOL) adds predicates (properties with variables) and the two quantifiers: 'for all' and 'there exists'.

**What it means:** a predicate P(x) is a statement that becomes a proposition once x is fixed: P(x) = 'x > 0'. The universal quantifier (for all x, written with an upside-down A) makes it true when P holds for EVERY element of the domain; the existential quantifier (there exists x, a backwards E) needs at least ONE element with P(x) true.

**Why it is needed:** FOL is the language of the whole GATE syllabus - 'every regular language is context-free', 'there exists an undecidable problem', Bayes theorem conditions - and GATE tests its two trip-wires: negating quantifiers and the order of nested quantifiers.

**How it works:** (1) Negation swaps the quantifier and pushes NOT inside: NOT(for all x, P(x)) = there exists x with NOT P(x); NOT(there exists x, P(x)) = for all x, NOT P(x). (2) Nested quantifiers: 'for all x there exists y' lets y DEPEND on x; 'there exists y for all x' uses ONE y for every x - the strong version; the strong version implies the weak one on any domain. (3) Over a finite domain, check quantified statements by direct evaluation - the safest method for small domains in exams.

**Quantifier mechanics on the domain D = {1, 2, 3}:**

```text
Statement:  for all x  there exists y : y > x
  x = 1 -> y = 2 ok;  x = 2 -> y = 3 ok
  x = 3 -> NO y in D is > 3.
  => statement FALSE on D.
  (Add y = 4 to D and it becomes TRUE:
   the domain decides quantified truth.)

ORDER MATTERS (same domain D = {1, 2, 3},
predicate  y is not equal to x)

  WEAK  : for all x  there exists y : y != x
     each x picks one of the OTHER two
     elements  -> TRUE (and y may change
     with x - that is allowed).

  STRONG : there exists y  for all x : y != x
     ONE y must differ from EVERY x -
     including x = y itself: impossible.
     -> FALSE.

  THE LAW: strong implies weak always (its
  single witness serves as each x's
  witness). Weak does NOT repay the favour
  - this pair is the standard witness.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Predicate** | a statement with free variables: P(x, y) = 'x divides y' - becomes a proposition for each fixed pair. |
| **Domain (universe of discourse)** | the set the variables range over; quantified truth DEPENDS on it - the same statement can flip when the domain changes. |
| **Universal quantifier (for all)** | true when the predicate holds for every domain element; one counterexample kills it. |
| **Existential quantifier (there exists)** | true when at least one domain element satisfies the predicate; one witness proves it. |
| **Quantifier negation** | NOT crosses the quantifier and flips it: not-forall = exists-not; not-exists = forall-not. |
| **Quantifier order** | 'for all x exists y' is the weak claim (y may depend on x); 'exists y for all x' is the strong claim (one y serves all) - strong implies weak, never the reverse in general. |

**Simple example:** logic first - when the domain is small and finite, replace every quantifier with ANDs and ORs and just evaluate; when it is infinite, reason with the negation rules.

**Unrolling quantifiers over a finite domain:**

```text
Domain D = {a, b}.

 for all x, P(x)     =  P(a) AND P(b)
 there exists x, P(x)  =  P(a) OR P(b)

If P(a) = TRUE and P(b) = FALSE:
  for all x, P(x)        FALSE
  there exists x, P(x)   TRUE
  NOT(for all x, P(x))   TRUE
   = there exists x, NOT-P(x)  TRUE
     (witness: b) - the negation law
     confirmed on real values.
```

- One counterexample refutes a universal claim; one witness proves an existential one - the asymmetric working style of the two quantifiers.
- Nested same-direction quantifiers commute: forall-forall = forall-forall; exists-exists likewise. Only MIXED pairs hide the order trap.
- 'for all x exists y' + 'for all y exists x' do not add up to 'exists y for all x' - mixing directions in English hides inside sentences like 'every student has a mentor' vs 'one mentor advises everyone'.
- A valid FOL formula (true in every domain under every interpretation) is the tautology notion of FOL; satisfiable means true in at least one.

**Solved example - negating a nested quantified statement:** worked slowly, step by step.

1. Question: write the negation of 'for every program p there exists a test t that kills p's last bug' in clean English.
2. Symbolise: for all p, there exists t, K(p, t).
3. Push NOT inward: NOT for all = exists; NOT exists = for all; NOT K = does not kill.
4. Result: there exists a program p such that for every test t, t does not kill p's last bug.
5. Final answer: some program no test can fix - the quantifiers both flipped, exactly as the two negation rules demand.

**Solved example - the order trap on a small domain:** worked slowly, step by step.

1. Question: on D = {1, 2, 3}, is 'for all x there exists y such that y > x' true? Is 'there exists y such that for all x, y > x' true?
2. Statement 1 (weak): for each x pick a y - 1 -> 2, 2 -> 3, 3 -> nothing bigger in D. FALSE.
3. Statement 2 (strong): one y must exceed 1, 2 AND 3 - no single element of D does. FALSE.
4. Enlarge D to {1, 2, 3, 4}: statement 1 becomes TRUE (x = 4 still fails: no y > 4)... on D = {1, 2, 3, 4}, x = 4 has no y above it - still FALSE. Only an unbounded or open domain like the natural numbers makes statement 1 TRUE - and statement 2 FALSE even there (no natural number exceeds all naturals).
5. Final answer: on D both are FALSE; on the naturals, statement 1 is TRUE and statement 2 is FALSE - the domain and the order both matter.

**GATE-level points:** what the exam does with this topic.

- GATE FOL questions are exactly three families: negate (swap quantifiers, push NOT in), compare mixed orders, and valid-vs-satisfiable on a stated domain.
- When a finite domain is given, unroll into ANDs/ORs and evaluate - it is the fastest error-proof method.
- The strong-to-weak implication (exists-forall implies forall-exists) is a recurring 2-mark item; the converse is the trap.

**Common mistakes:** avoid these and half the wrong options die.

- Negating a quantifier without flipping it - NOT for-all is THERE-EXISTS-not, not for-all-not.
- Reading 'for all x there exists y' as 'there exists y for all x' - the y of the weak version changes with x.
- Forgetting the domain: quantified truth is a property of statement AND domain together.
- Trying to prove a universal by examples - examples illustrate, only a general argument (or a counterexample) decides.

> **Quick revision:** *Predicate + domain + quantifiers. Negation flips: not-forall = exists-not; not-exists = forall-not. Mixed order: forall-exists (weak, y depends on x) vs exists-forall (strong, one y) - strong implies weak. Finite domain: unroll to AND/OR and evaluate. Valid = true in every interpretation.*

## Chapter 1 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the equivalence laws and quantifier rules, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Proposition** | a declarative sentence with exactly one truth value: 'Every BST is a tree' (true). Commands, questions and open sentences (with free variables) are not propositions. |
| **Connective** | a joiner of propositions: NOT, AND, OR, IMPLIES (->), IFF - each fully defined by its truth-table rows. |
| **Inclusive OR** | p OR q is true when at least one part is true - both true still gives true; the 'exclusive or' (exactly one) is a different connective (XOR). |
| **Implication (p -> q)** | 'if p then q': false only when p is true and q is false; a false p makes it true regardless of q (vacuously). |
| **Biconditional (p IFF q)** | 'p if and only if q': true exactly when both sides share one truth value. |
| **Truth-table size** | a formula over n distinct variables has 2^n rows - the first quick-answer of many questions. |
| **Converse** | q -> p, the reversed implication; NOT equivalent to p -> q - 'if it is a BST then it is a tree' is true, its converse is not. |
| **Inverse** | NOT-p -> NOT-q; equivalent to the CONVERSE (and equally not to the original). |
| **Contrapositive** | NOT-q -> NOT-p; the one relative equivalent to p -> q - the workhorse of proofs. |
| **Necessary condition** | q is necessary for p when p -> q: without q, p cannot happen. |
| **Sufficient condition** | p is sufficient for q when p -> q: p alone guarantees q. |
| **Unless** | 'p unless q' = 'if not q then p' = p OR q - the one English word students translate backwards. |
| **Logical equivalence** | two formulas with identical truth tables; the laws let you prove it without drawing the table. |
| **Tautology** | true under every assignment of variables (all rows T). |
| **Contradiction** | false under every assignment (all rows F); also called unsatisfiable. |
| **Contingency** | neither extreme - true in some rows, false in others. |
| **Satisfiable** | at least one row is true; a formula and its negation cannot both be unsatisfiable, and one of them is always satisfiable. |
| **Implication law** | p -> q = NOT-p OR q - the translation that turns any formula into AND/OR form. |
| **Predicate** | a statement with free variables: P(x, y) = 'x divides y' - becomes a proposition for each fixed pair. |
| **Domain (universe of discourse)** | the set the variables range over; quantified truth DEPENDS on it - the same statement can flip when the domain changes. |
| **Universal quantifier (for all)** | true when the predicate holds for every domain element; one counterexample kills it. |
| **Existential quantifier (there exists)** | true when at least one domain element satisfies the predicate; one witness proves it. |
| **Quantifier negation** | NOT crosses the quantifier and flips it: not-forall = exists-not; not-exists = forall-not. |
| **Quantifier order** | 'for all x exists y' is the weak claim (y may depend on x); 'exists y for all x' is the strong claim (one y serves all) - strong implies weak, never the reverse in general. |
| **First-order logic (FOL)** | propositional logic extended with predicates, variables, domains and the two quantifiers - the language of every theorem statement in computer science. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **p -> q = NOT-p OR q** | the implication law: converts any formula into AND/OR form for comparison. |
| **NOT(p AND q) = NOT-p OR NOT-q (and dually)** | De Morgan: NOT crosses the connective and flips it. |
| **Contrapositive NOT-q -> NOT-p = p -> q** | the only equivalent relative; converse and inverse are equivalent to each other. |
| **'p only if q' = p -> q; 'p if q' = q -> p; 'p unless q' = NOT-q -> p** | the phrase dictionary that decides translation questions. |
| **Tautology all-T; contradiction all-F; contingency mixed** | satisfiable = at least one true row; n variables give 2^n rows. |
| **(p -> q) AND p -> q is a tautology (modus ponens)** | the inference shape behind every direct proof. |
| **NOT(for all x, P(x)) = exists x, NOT P(x)** | negation swaps the quantifier and pushes NOT inward. |
| **exists-y-forall-x implies forall-x-exists-y** | the strong nested form implies the weak one; not conversely. |

### Important concepts

- A proposition has one definite truth value; open sentences and questions are not propositions.
- The master truth table: AND true only both-true; OR false only both-false; p->q false only T,F; IFF true when sides agree.
- Equivalence is row-by-row table equality, provable by laws (implication law, De Morgan, distributivity) instead of tables.
- Implication relatives: contrapositive equivalent; converse and inverse are each other's equivalents, not the original's.
- Quantified statements are domain-dependent; universals die by one counterexample, existentials live by one witness.
- Quantifier order: the weak forall-exists lets the witness depend on x; the strong exists-forall uses one witness for all.

### Common mistakes

- Treating 'or' as exclusive in English - in logic OR includes both, and the exclusive version must be asked for explicitly.
- Reading p -> q as 'p causes q' - it is a truth function, false only in the T, F row; no causation is needed.
- Forgetting a false hypothesis makes any implication true ('if 2 is odd then ...' is automatically true).
- Missing the row count: a 4-variable question has 16 rows, not 8 - the most common quick-answer slip.
- Assuming the converse follows from a true implication - the classic 'affirming the consequent' error.
- Translating 'only if' as 'if' - the two differ exactly by arrow direction.
- Forgetting that inverse and converse are equivalent to each OTHER, and thinking the inverse is the equivalent one.
- Rendering 'p unless q' as q -> p instead of NOT-q -> p.
- Distributing NOT across AND or OR without flipping the connective - De Morgan's flip is the whole point.
- Believing a contingency is a tautology because it holds in the rows you happened to check - ALL rows must hold.
- Confusing 'equivalent' (same table) with 'both can be true' (much weaker).
- Forgetting the implication law when one side has -> and the other only AND/OR - first move: convert every implication.
- Negating a quantifier without flipping it - NOT for-all is THERE-EXISTS-not, not for-all-not.
- Reading 'for all x there exists y' as 'there exists y for all x' - the y of the weak version changes with x.
- Forgetting the domain: quantified truth is a property of statement AND domain together.
- Trying to prove a universal by examples - examples illustrate, only a general argument (or a counterexample) decides.
- Answering symbol questions by ear - the English phrasing is exactly where the traps are planted; translate first, judge second.

### GATE examination notes

- Logic appears in the Engineering Mathematics section AND inside Digital Logic (circuit simplification uses the same laws) - the laws are learned once and cashed in twice.
- The four GATE families: translate English, pick the equivalent, tautology/satisfiability, and quantifier negation/order - every one is a 30-second question once trained.
- All practice questions below are original GATE-style items; every table-based answer was verified by enumeration.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) NOT(p AND q) is equivalent to:

- (A) NOT-p AND NOT-q
- (B) NOT-p OR NOT-q
- (C) NOT-p -> NOT-q
- (D) p OR q

**Q2.** (E) p -> q is equivalent to:

- (A) q -> p
- (B) NOT-q -> NOT-p only among these
- (C) p AND NOT-q
- (D) NOT-p AND NOT-q

**Q3.** (E) How many rows does the truth table of a formula with 4 variables have?

- (A) 8
- (B) 16
- (C) 32
- (D) 4

**Q4.** (M) 'You may enter only if you carry a badge' (E = enter, B = badge). In symbols:

- (A) B -> E
- (B) E -> B
- (C) E IFF B
- (D) NOT-B -> E

**Q5.** (M) The contrapositive of 'if the code is tested then it is trusted' is:

- (A) if trusted then tested
- (B) if not tested then not trusted
- (C) if not trusted then not tested
- (D) if trusted then not tested

**Q6.** (M) In how many rows of its 4-row table is p XOR q true?

- (A) 1
- (B) 2
- (C) 3
- (D) 4

**Q7.** (M) Which is a tautology?

- (A) (p -> q) -> (q -> p)
- (B) (p OR q) -> (p AND q)
- (C) (p AND (p -> q)) -> q
- (D) p AND NOT-p

**Q8.** (H) On the domain D = {1, 2}, with P(x) meaning 'x is even', the statement 'there exists x such that NOT P(x)' is:

- (A) true, witness x = 1
- (B) false, both are even
- (C) true, witness x = 2
- (D) cannot be determined

**Q9.** (H) On the domain {1, 2, 3}, 'for all x there exists y such that y > x' is:

- (A) true
- (B) false, because x = 3 has no y above it
- (C) false, because no y works for any x
- (D) true, because y = 3 works

**Q10.** (H) The negation of 'for every machine M there exists an input w on which M halts' is:

- (A) for every M and every w, M does not halt
- (B) there exists M such that for every w, M does not halt on w
- (C) there exists M and there exists w such that M does not halt on w
- (D) for every M there exists w on which M does not halt

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | De Morgan: NOT crosses AND and flips it to OR: NOT-p OR NOT-q. |
| 2 | **B** | The contrapositive is the only equivalent in the list (q->p is the converse). |
| 3 | **B** | n variables give 2^n rows: 2^4 = 16. |
| 4 | **B** | 'p only if q' = p -> q: entering guarantees carrying a badge. |
| 5 | **C** | Original T -> R; contrapositive NOT-R -> NOT-T. |
| 6 | **B** | XOR is true when exactly one side is true: rows (T,F) and (F,T). |
| 7 | **C** | Modus ponens: if p holds and p -> q, then q - true in every row. |
| 8 | **A** | 1 is in D and is not even; one witness suffices. |
| 9 | **B** | x = 3 kills the universal claim: no element of D exceeds 3. |
| 10 | **B** | Both quantifiers flip: exists a machine with NO halting input. |

</details>
