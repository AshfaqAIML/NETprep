# Chapter 4 - Turing Machines and Undecidability

> Subject: Theory of Computation (Section 6 of the CS paper)
> Place in the textbook: Theory of Computation Volume, Chapter 4 of 4
> Covers the official topic: Turing machines and undecidability
> Prepared: 16 December 2026

Remove every limit but one: an unbounded tape, a head that reads and writes, a table of rules. That is the Turing machine - the most powerful computing device that can be defined - and this chapter's shocking result is that even IT has problems it can never solve.

How this chapter works: four lessons. The machine itself: the formalism, and one machine for a^n b^n traced configuration by configuration - thirteen steps on aabb, every tape snapshot printed and verified. Then what a machine can promise: deciders (always halt) versus recognisers (halt on yes), the looping machine that never halts, the variants that change nothing, and the Church-Turing thesis. Then the diagonal argument: why A_TM - 'does machine M accept input w?' - can be recognised but never decided, proved by the machine D that cannot exist. And finally reductions and Rice's theorem: how one undecidable problem breeds a family of them, and which questions (the DFA and CFG ones of Chapters 1-3) remain decidable.

Prerequisites: Chapter 3 (the fence-building habit - here the fences become absolute). The exam habit for this chapter: a TM question is answered by writing configurations, and an undecidability question by naming the reduction - and the anchor machine's full trace was simulated by the project's checker on every string up to length 6 before printing.

## Section 4.1 - The Turing Machine: Formalism and Trace

A finite control, an infinite tape, a read-write head: the Turing machine stores state in the control and DATA on the tape - and that one change unlocks everything computable.

**What it means:** the 7-tuple M = (Q, Sigma, Gamma, delta, q0, qaccept, qreject): states, input alphabet, TAPE alphabet (Gamma adds the blank _ and working symbols), the transition function delta: Q x Gamma -> Q x Gamma x {L, R} (read one symbol, write one, move one cell), and the three special states. A CONFIGURATION is written u q v: the tape contents with the state marking the head position (the head sits on the first symbol of v). One COMPUTATION STEP applies delta once; the language L(M) is the set of inputs that reach qaccept.

**Why it is needed:** the configuration trace is the exam's TM question - 'give the computation of M on w' means the list u q v, one per step. The anchor machine re-solves a^n b^n (Chapter 2's PDA already handled it) with a technique that SCALES: the sweep-and-cross skeleton extends to a^n b^n c^n - a language beyond every PDA - because the TAPE keeps every count simultaneously. The full 13-step trace on aabb (and the 8-step rejection of aab) are the chapter's most valuable card.

**How it works:** The anchor M1 for a^n b^n (tape alphabet {a, b, x, y, _}): q0 crosses the leftmost a (write x, go right, q1); q1 skips a's and y's rightward until the leftmost b: cross it (write y, go LEFT, q2); q2 skips leftward to the x frontier (q0 resumes); when q0 sees y (all a's crossed) it switches to q4, the verifier that skips y's rightward to the blank and accepts. Missing transitions mean reject - and a blank at q1 (an a unmatched) rejects explicitly.

**M1 on aabb: all 13 configurations, verified:**

```text
M1 = {a^n b^n}
TRANSITIONS
  q0: a -> x R q1   cross LEFTMOST a
      y -> y R q4   all a's done: verify
      _ -> _ R qacc empty input
  q1: a -> a R; y -> y R   skip right
      b -> y L q2   cross LEFTMOST b
      _ -> _ R qrej  an a had no b
  q2: a,y -> L       return to frontier
      x -> x R q0    resume at q0
  q4: y -> y R       verify phase
      _ -> _ R qacc  all crossed: ACCEPT

TRACE aabb (13 steps):
   q0 aabb
  x q1 abb
  xa q1 bb
  x q2 ayb
   q2 xayb
  x q0 ayb
  xx q1 yb
  xxy q1 b
  xx q2 yy
  x q2 xyy
  xx q0 yy
  xxy q4 y
  xxyy q4 _
  xxyy_ qacc      ACCEPT

THE SHAPE
  each a is crossed
  with a matched b:
  x's and y's grow
  together; the head
  sweeps between the
  frontiers; the
  verifier demands
  NOTHING BUT y's
  between the x's
  and the blank.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Turing machine (7-tuple)** | (Q, Sigma, Gamma, delta, q0, qaccept, qreject) with delta: Q x Gamma -> Q x Gamma x {L, R} - read, write, move: three verbs per step. |
| **Configuration u q v** | a complete snapshot: tape contents, head position (at the first symbol of v), current state - the unit of TM traces. |
| **Tape alphabet (Gamma)** | the input symbols PLUS working symbols: the blank _ and the crossing marks x, y - the machine's scratch paper. |
| **Crossing technique** | replace matched symbols with x, y: the a^n b^n machine's counting - the tape remembers what is already paired. |
| **qreject by omission** | a missing transition means reject (the machine halts): the trace on ba dies at step 1 - no rule for (q0, b). |
| **L(M)** | the inputs whose computation reaches qaccept - for M1 exactly a^n b^n (simulated on every string up to length 6). |

**Simple example:** logic first - read a TM question as 'follow the head': every step is (state, symbol) -> (state, write, move); write configurations aligned, one per line, exactly as the machine does.

**The rejection, equally instructive:**

```text
TRACE aab (8 steps):
   q0 aab
  x q1 ab
  xa q1 b
  x q2 ay
   q2 xay
  x q0 ay
  xx q1 y
  xxy q1 _
  xxy_ qrej     REJECT

WHAT WENT WRONG
  two a's were
  crossed but only
  one b (the y);
  the second sweep
  finds y then BLANK
  at q1: the second
  a's b never came:
  (q1, _) -> qrej.

  the machine not
  only rejects - the
  trace SHOWS the
  surplus a (the x's
  outnumber the y's:
  xx vs y).

OTHER VERDICTS
  (all machine-run)
  eps: q0 reads _ ->
    qacc at step 1
  ab, aabb, aaabbb:
    ACCEPT
  ba: reject at
    step 1 (no rule)
  abab, aabbb, a, b,
  bb: REJECT - each
  with its own
  tell-tale trace.
```

- One step = one delta application: read the symbol under the head, write one symbol in its place, move one cell, change state - the trace's every line.
- The head may run off the written region: the tape is padded with blanks forever (xxyy_ qacc: the final blank IS a cell).
- M1 is a DECIDER: it halts on every input - accept or reject, never loops; the looping machine of the next lesson shows the third behaviour.
- The same sweep-cross structure solves a^n b^n c^n - a machine the PDA could never be: with two sweep phases the tape keeps BOTH counts (the exercises build it on the same skeleton).

**Solved example - reading the trace, five steps in:** worked slowly, step by step.

1. Question: in the aabb trace, what has happened by the configuration 'x q0 ayb' (after five steps)?
2. Steps 1-3 crossed one matched pair: the leftmost a became x and the leftmost b became y (tape: x a y b).
3. Step 4 returned the head leftward over the y and the a to the x frontier.
4. Step 5 resumed at q0, now reading the SECOND a - one pair is done, the second a is about to be crossed.
5. Final answer: exactly half the work is complete - one x and one y on the tape, and the machine-verified trace continues 'xx q1 yb' one step later.

**Solved example - the verifier phase, step by step:** worked slowly, step by step.

1. Question: what do the last three configurations of the aabb trace mean?
2. At ' xx q0 yy' the machine has crossed both a's (both pairs matched) and reads y - the 'all a's done' signal: q0 hands over to q4.
3. ' xxy q4 y': q4 skips the first y.
4. ' xxyy q4 _': the second y; the next cell is blank.
5. ' xxyy_ qacc': the blank at q4 accepts - every symbol between the x-frontier and the tape's end is a crossed b, so the b's were exactly as many as the a's.
6. Final answer: the verifier confirms the tape is xx followed only by y's - accept (the entire trace simulated and verified by the checker).

**GATE-level points:** what the exam does with this topic.

- Trace items: 'the configuration after step 4 of M1 on aabb' - the 13-line card is the template; alignment (state BEFORE the scanned symbol) is the notation to reproduce.
- Transition-table items: 'delta(q1, b) =' -> (q2, y, L): read the three-verb rule format (write, move, state) fluently.
- Design items: 'a TM for a^n b^n' - the sweep-cross machine; 'a TM for a^n b^n c^n' - the same skeleton with a second sweep phase.

**Common mistakes:** avoid these and half the wrong options die.

- Writing the state AFTER the scanned symbol - the convention is u q v with the head on the FIRST symbol of v.
- Forgetting the blank is a real tape symbol: '_ -> _ R' transitions and blank-padded cells appear in correct traces; a trace that never shows a blank never ended.
- Treating a missing transition as a loop - a missing transition REJECTS (halts); looping requires an explicit forever-cycle.
- Confusing write-then-move order: delta outputs (new state, written symbol, direction) - the write happens on the cell the head LEAVES.

> **Quick revision:** *TM = (Q, Sigma, Gamma, delta, q0, qacc, qrej); delta: read one symbol, write one, move L/R. Configuration u q v (head at first symbol of v). M1 (a^n b^n): q0 crosses leftmost a (x, R, q1); q1 skips a/y right, crosses leftmost b (y, L, q2); q2 returns left to x (R, q0); q0 on y -> q4 verifies y's to blank -> accept; q1 on _ -> reject. aabb: 13 steps, tape xxyy_ accept; aab: 8 steps, xxy_ reject; ba: step-1 reject; eps: accept. All strings <= 6 machine-verified.*

## Section 4.2 - Deciders, Recognisers and the Limits of Promise

A machine can accept, reject, or... never answer. The three-way split defines the two great classes: languages a machine always settles (decidable) and languages it merely confirms positively (recognisable) - and the difference is the whole of undecidability.

**What it means:** a DECIDER halts on every input - like M1, which reaches qacc or qrej everywhere; its language is DECIDABLE (recursive). A RECOGNISER halts (accepts) on members but may run forever on non-members; its language is RECOGNISABLE (recursively enumerable). The looping machine: TM2 with the single rule (q0, _) -> (q0, _, R) walks right on blank tape forever - a member of the third behaviour, verified to still be running at step 200. L-complement fact: the decidable languages are closed under complement (run the decider, flip the verdict); the recognisable ones are not necessarily.

**Why it is needed:** the exam's classification questions live on the decider/recogniser line: 'A_TM is recognisable but not decidable' (next lesson), 'the complement of A_TM is not even recognisable' - and the halting problem's family all the way down. The variants section closes the lesson: multitape machines, nondeterministic machines, machines with two-way infinite tapes - every one computes exactly the same class (the Church-Turing thesis: this class IS 'effectively computable').

**How it works:** (1) Classify by behaviour: always halts = decider; halts-on-yes only = recogniser. (2) Closure by complement: decidable yes (flip); recognisable no (in general). (3) Variants: multitape simulates single-tape by interleaving (constant slowdown); nondeterministic simulates deterministic by breadth-first over choice sequences (exponential slowdown); a two-way tape folds in half. (4) The practical reading: every real computer is a TM in disguise - and every TM program can be written as a transition table, which is why TMs can be LISTED (the next lesson's counting argument).

**Three behaviours on display:**

```text
M1 on aabb: 13 steps
  -> qacc: DECIDED (yes)

M1 on aab: 8 steps
  -> qrej: DECIDED (no)

TM2 (the runner):
  single rule:
    (q0, _) -> (q0, _, R)
  on the empty tape:
    q0 _
    _ q0 _
    _ _ q0 _
    ... the head
    marches right
    forever, writing
    nothing.
  machine-verified:
    after 200 steps:
    STILL RUNNING.
  on no input does
  it reach qacc or
  qrej: a pure
  LOOPER.

THE CLASSES
  DECIDABLE (recursive):
    a decider exists
    (M1's class, the
    DFA/CFG questions
    of Chapter 3)
  RECOGNISABLE (RE):
    a recogniser
    exists (halts
    yes; may loop no)
  DECIDABLE is inside
    RE: a decider IS
    a recogniser.

COMPLEMENT FACT
  decidable: closed
    under complement
    (run the decider,
    flip the verdict)
  RE: NOT closed in
    general - the
    fence the next
    lesson breaks.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Decider** | halts on EVERY input, in qacc or qrej - the machine-level promise; its language is decidable (recursive). |
| **Recogniser** | halts and accepts every member, but may loop forever on non-members - the weaker promise; recognisable = recursively enumerable. |
| **Looping computation** | the third behaviour: no halt in either direction - TM2's endless right-march is the minimal example (verified non-halting at 200 steps). |
| **Closure under complement** | decidable yes (flip the decider); recognisable no - the asymmetry that undecidability exploits. |
| **Variant equivalence** | multitape, nondeterministic, two-way-infinite: every variant computes exactly the same languages (standard simulations). |
| **Church-Turing thesis** | the informal 'effectively computable' coincides with the TM-computable - a thesis (belief), not a theorem, and true of every real machine so far. |

**Simple example:** logic first - before classifying a language ask: can I ALWAYS answer, or only confirm yes? The answer names the class.

**Simulating the variants (the standard sketches):**

```text
MULTITAPE -> SINGLE TAPE
  one tape, blocks:
    [T1] # [T2] # [T3]
  with block markers;
  each multitape step
  = one sweep:
  update every block,
  shift as needed.
  slowdown: constant
  factor.

NONDETERMINISTIC ->
  DETERMINISTIC
  three tapes:
    input, choices
    (0/1 string),
    simulated tape.
  deterministic sim:
    for each choice
    string (length
    1, 2, 3, ...)
    in order: run.
  if ANY branch
  accepts: accept.
  slowdown:
  exponential - but
  the CLASS is
  unchanged.

TWO-WAY INFINITE
  TAPE -> ONE-WAY
  fold at the start
  cell: even cells
  left half, odd
  cells right half
  (with a marker).

  SAME LANGUAGES,
  every time: the
  machine model is
  ROBUST - which is
  why 'computable'
  does not depend
  on the flavour.
```

- M1 is a decider because its head always makes progress toward the x-frontier or the blank - every loop in its table is a SLEEP cycle; the design discipline: make progress or halt.
- Decidable inside recognisable: every decider is a recogniser that happens to halt on no's as well - the containment is strict (A_TM, next lesson).
- The three-way outcome (accept / reject / loop) is intrinsic: no convention (reject by omission, accept by omission) removes looping - TM2 loops under every convention.
- Every variant simulation PRESERVES the outcome - including looping: the deterministic simulation of a looping branch simply never finishes that branch's turn.

**Solved example - classifying by promise:** worked slowly, step by step.

1. Question: is {a^n b^n} decidable?
2. M1 halts on every input: strings of the form a*b* get a verdict; malformed strings (like ba or abab) die at a missing transition - qrej.
3. Every input reaches qacc or qrej: the machine is a decider.
4. Final answer: {a^n b^n} is decidable (M1 is the witness; the checker ran it on every string up to length 6 with verdicts matching the definition exactly).

**Solved example - a machine that outgrows every automaton:** worked slowly, step by step.

1. Question: sketch why a TM can decide {a^n b^n c^n} - beyond every DFA and PDA.
2. Phase 1: cross the leftmost a with the leftmost b (sweep between them, writing x and y) - the a^n b^n skeleton.
3. Phase 2: when the a's are exhausted, verify the b's count equals the c's by crossing y's against c's (a second sweep pair).
4. The TAPE keeps both counts as marks - the resource no stack could supply twice.
5. Final answer: a three-sweep decider exists: a^n b^n c^n is decidable - context-free was never the ceiling of computability (the same skeleton solves any fixed number of blocks).

**GATE-level points:** what the exam does with this topic.

- Definition items: 'a decider halts on' -> every input; 'a recogniser may' -> loop on non-members; 'decidable is contained in recognisable' (true, strictly).
- Closure items: 'decidable languages are closed under complement' (true - flip), 'recognisable languages are closed under complement' (false - the standard option pair).
- Variant items: 'nondeterministic TMs compute strictly more' (false - same class, exponential simulation slowdown).

**Common mistakes:** avoid these and half the wrong options die.

- Calling every TM a decider - looping is a legal, unavoidable third outcome; deciders are the machines that promise never to use it.
- Assuming a 'reject by omission' convention prevents looping - omission halts; looping needs a cycle, and TM2 has one.
- Believing nondeterminism buys power (it buys only SPEED for TMs - the class is identical), or that multitape buys power (constant factor only).
- Confusing the complement closure of decidable with that of recognisable - only the first survives the flip.

> **Quick revision:** *Behaviours: accept, reject, LOOP. Decider = halts everywhere -> decidable (recursive); recogniser = halts on members only -> recognisable (RE). Decidable C RE, strictly. Decidable closed under complement; RE not (in general). TM2 = (q0,_)->(q0,_,R): loops forever (no halt at step 200 - machine-checked). Variants (multitape, nondeterministic, two-way tape): same class (constant / exponential simulations). Church-Turing: 'effectively computable' = TM-computable.*

## Section 4.3 - The Diagonal Argument: A_TM Is Undecidable

Count the machines, count the languages, and count again: the Turing machines are countably many, the languages uncountably many - most languages are not even recognisable. And the diagonal argument sharpens the count into a single, famous, undecidable language.

**What it means:** the counting: strings over a finite alphabet are countable (length-0, length-1, length-2 blocks: 127 strings up to length 6 over a two-symbol alphabet - the checker's count). Each TM is a finite table, encodable as a string: countably many machines. But languages are subsets of the countable string set: uncountably many (Cantor: subsets always outnumber elements). So most languages have NO machine. The named fence: A_TM = {<M, w> : M accepts w} - 'does machine M accept input w?' It is RECOGNISABLE (simulate M on w and report) but NOT DECIDABLE - proven by the diagonal machine D that cannot exist.

**Why it is needed:** the diagonal argument is the syllabus's one great proof, and its pieces are separately examinable: the countability steps, the D-machine paradox, and the two corollaries (the complement of A_TM is not recognisable; the halting problem is undecidable - Section 4.4). Mastering ONE paradox buys a whole family of results through reductions.

**How it works:** THE PARADOX: suppose H decides A_TM (H(<M, w>) accepts iff M accepts w, rejects otherwise). Build D: on input <M>, run H(<M, <M>>); if H accepts, D REJECTS; if H rejects, D ACCEPTS - D does the opposite of 'does M accept its own description?'. Now run D on <D>: D accepts <D> iff H says D accepts <D>, in which case D REJECTS <D> - contradiction in both directions. No such H; A_TM is undecidable. COROLLARY: complement of A_TM is not recognisable - if it were, running the A_TM-recogniser and the complement-recogniser in parallel would decide A_TM (one of them must halt on every input).

**The counting, then the paradox:**

```text
STEP 1: STRINGS ARE
  COUNTABLE
  over {a,b}:
    len 0: 1 (eps)
    len 1: 2
    len 2: 4
    ...
    total to length 6:
    1+2+4+...+64
    = 127
    (machine-counted;
     in general 2^(n+1)-1)

STEP 2: MACHINES ARE
  COUNTABLE
  a TM = a finite
  transition table;
  encode the table as
  a string <M>;
  strings are
  countable ->
  machines are
  countable.

STEP 3: LANGUAGES ARE
  UNCOUNTABLE
  languages =
  subsets of the
  string set; by
  Cantor, a set's
  subsets strictly
  outnumber its
  elements:
  |P(S)| > |S|.
  -> SOME languages
     have no machine
     (most of them).

THE PARADOX (D)
  assume H DECIDES
  A_TM:
    H(<M,w>) = yes
      iff M accepts w

  D(<M>):
    run H(<M, <M>>)
    if yes: REJECT
    if no:  ACCEPT
  D flips the
  diagonal: 'does M
  accept its own
  encoding?'

  feed D its own
  encoding:
    D accepts <D>
      iff
    H says D accepts
    <D>
      iff D REJECTS
    <D>.
  both directions
  contradict:
  H cannot exist.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **A_TM** | {<M, w> : M accepts w} - the acceptance problem: recognisable (simulate and report) but undecidable (the diagonal proof). |
| **Encoding <M>** | a TM written as a finite string: the trick that makes machines themselves INPUTS to machines - and countable. |
| **Countability, three steps** | strings countable (1+2+4+...: 127 to length 6); machines countable (finite tables encoded as strings); languages uncountable (Cantor: subsets outnumber elements). |
| **The diagonal machine D** | D(<M>) accepts iff M does NOT accept <M> - running D on <D> contradicts itself in both directions; the standard one-page proof. |
| **Complement corollary** | A_TM-complement is not recognisable: otherwise interleaving two recognisers (for A_TM and its complement) would decide A_TM - and A_TM is undecidable. |
| **Halting problem (preview)** | HALT_TM = {<M, w> : M halts on w} - undecidable by reduction from A_TM (Section 4.4's first move). |

**Simple example:** logic first - every diagonal proof is self-reference plus negation: a machine that answers a question about machines-answering-questions cannot answer it about itself.

**The two-row table that IS the proof:**

```text
ASSUME H decides
A_TM. Then for
every M, w:

  H(<M, w>) =
    accept  if M accepts w
    reject  if M does not

DEFINE D from H:
  D(<M>):
    opposite of
    H(<M, <M>>)

NOW THE DIAGONAL:
  every machine has
  a row; D's row is
  the NEGATION of
  the diagonal
  cell <M, <M>>:

        M:   <M1> <M2> <M3> ... <D>
  M1:    a     r    a        ...
  M2:    r     a    r        ...
  M3:    a     a    r        ...
   ...
  D:   OPPOSITE OF EACH
       DIAGONAL CELL

  the D-row's cell
  under its own
  column <D> must
  be the opposite of
  itself:
  impossible.

  CONCLUSION: no H;
  A_TM undecidable;
  (but RECOGNISABLE:
  simulate M on w).
```

- The recogniser for A_TM is trivial: simulate M on w step by step and report its verdict - the undecidability lives on the NON-members, where the simulation may loop.
- The D-machine needs H as a SUBROUTINE: this is the first appearance of the reduction idea - one machine built from another's promised behaviour.
- The complement corollary's parallel trick: run both recognisers turn by turn; on any input one of them must eventually accept - a decider in disguise; since A_TM is undecidable, the complement recogniser cannot exist.
- The same diagonal shape proves Cantor's theorem (|P(S)| > |S|): the two-row table and the flip are one pattern wearing two subjects.

**Solved example - the contradiction, both directions:** worked slowly, step by step.

1. Question: spell out the D-machine contradiction in full.
2. Suppose H decides A_TM; define D: on <M>, accept iff H(<M, <M>>) rejects.
3. Case 1: suppose D accepts <D>. Then H(<D, <D>>) said 'no' - that D does NOT accept <D>. But H is correct (it is a decider): contradiction with D accepting <D>.
4. Case 2: suppose D rejects <D>. Then H said 'yes' - D DOES accept <D>: contradiction again.
5. Both cases die; the machine D cannot exist, so H cannot exist.
6. Final answer: A_TM is undecidable - one paragraph, both directions, no hand-waving (the proof is the exam's most requested reproduction).

**Solved example - the counting, with the numbers attached:** worked slowly, step by step.

1. Question: how many strings over {a, b} have length at most 6, and what does that have to do with undecidable languages?
2. Count by length: 1 + 2 + 4 + 8 + 16 + 32 + 64 = 127 strings.
3. Every TM is a finite table, encodable as one of these strings (over a richer alphabet, same counting principle): machines are countable.
4. Languages over {a, b} are subsets of the countable string set: by Cantor there are strictly more subsets than elements - uncountably many languages.
5. Final answer: 127 (verified by enumeration); countable machines versus uncountable languages - so most languages are not even recognisable, before any diagonal argument is needed.

**GATE-level points:** what the exam does with this topic.

- Counting items: strings to length n: 2^(n+1) - 1 (127 for n = 6); machines countable, languages uncountable - the three-step chain.
- Proof items: reproduce D's definition and the two-direction contradiction - 'D accepts <D> iff D rejects <D>' is the sentence to land.
- Corollary items: A_TM recognisable (yes), decidable (no), its complement recognisable (no) - the three-line classification.

**Common mistakes:** avoid these and half the wrong options die.

- Believing the undecidability of A_TM means 'no machine can simulate M on w' - simulation is easy; the SIMULATION MAY NOT HALT is the entire problem.
- Losing the self-reference: D uses H on <M, <M>> (M's OWN encoding as input) - the diagonal cell, not a general pair.
- Flipping only one direction of the contradiction - both cases (accept and reject) must be shown impossible.
- Concluding 'A_TM is not recognisable' - it IS recognisable; the complement is the one that is not.

> **Quick revision:** *Counting: strings 1+2+...+2^6 = 127 (2^(n+1)-1); machines countable (finite tables encoded as strings); languages uncountable (Cantor) -> most languages unrecognisable. A_TM = {<M,w> : M accepts w}: recognisable (simulate), NOT decidable. Proof: assume decider H; D(<M>) = opposite of H(<M,<M>>); D on <D> contradicts both ways. Corollary: A_TM-complement not recognisable (parallel recognisers would decide). Preview: HALT_TM undecidable by reduction.*

## Section 4.4 - Reductions, Rice's Theorem and the Decidable Island

Undecidability spreads by reduction: build, from any would-be solver of the new problem, a solver of a known-unsolvable one. One master proof (A_TM) then powers every 'not decidable' verdict in the syllabus - with Rice's theorem automating most of them.

**What it means:** a reduction from A to B: a computable function f with x in A iff f(x) in B - 'if B had a decider, so would A' (compose f with it). Since A_TM has no decider, anything A_TM reduces TO is undecidable. The first instance: HALT_TM (does M halt on w?) - if HALT had a decider R, decide A_TM by: run R on <M, w>; if R says 'never halts', reject; if 'halts', simulate M on w to its verdict - a decider for A_TM: contradiction. Rice's theorem automates the family: EVERY nontrivial property of the LANGUAGE a machine recognises (emptiness, finiteness, containing a specific string) is undecidable - 'nontrivial' means some machine has it and some does not.

**Why it is needed:** the exam's undecidable list is long but completely mechanical: E_TM (is L(M) empty?), EQ_TM (are two machines equivalent?), REGULAR_TM (is L(M) regular?), the halting problem on the blank tape, Post's Correspondence Problem - every one answered 'undecidable' by one reduction or one line of Rice. The decidable island anchors the other side: A_DFA, E_DFA, EQ_DFA, A_CFG, E_CFG (Chapter 3's algorithms) - and the boundary is exactly: questions about the MACHINE'S DATA (states, tables) are decidable; questions about the LANGUAGE RECOGNISED are not.

**How it works:** (1) To prove problem B undecidable by reduction from A_TM: given a machine M and input w (an A_TM instance), CONSTRUCT a machine M_w with a behaviour solvable exactly by answering B's question about M_w. (2) The E_TM template: M_w ignores its own input, simulates M on w, and accepts iff M accepts: L(M_w) empty iff M does NOT accept w. An E_TM decider would then decide A_TM. (3) Rice for speed: name the property ('is L(M) empty?' - nontrivial), invoke, done.

**The reduction pattern, once and for all:**

```text
REDUCTION A <= B:
  computable f with
    x in A <=> f(x) in B
  if B decidable:
    decide A by f +
    B's decider.
  so if A is KNOWN
  undecidable, B is
  undecidable too.

HALT_TM <= (from) A_TM
  given <M, w>:
  want: M's verdict
  IF it halts.
  HALT decider R
  would give it:
    R(<M,w>) = 'no
    halt' -> M does
    not accept: REJECT
    R = 'halts' ->
    simulate M on w
    (it ends):
    report verdict.
  => A_TM decider
  from R: impossible
  => HALT undecidable

E_TM (Rice, or the
  same pattern)
  M_w(x): simulate
  M on w (ignore x);
  accept iff M does.
  L(M_w) = Sigma*
    if M accepts w
  L(M_w) = {} else
  => E_TM decider
  would decide A_TM.

RICE'S THEOREM
  every NONTRIVIAL
  property of
  L(M) is
  undecidable:
    'L(M) empty?'
    'L(M) finite?'
    'L(M) = Sigma*?'
    'L(M) regular?'
    'a specific
     string in L(M)?'
  (nontrivial: some
   machine has the
   property, another
   has not - machine
   behaviour about
   the DATA (states,
   tables) is
   decidable;
   about the
   LANGUAGE, never.)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Reduction (A to B)** | computable f with x in A iff f(x) in B: a B-solver becomes an A-solver; undecidability flows backwards through the arrow. |
| **HALT_TM** | {<M, w> : M halts on w}: undecidable via reduction from A_TM (halt-check, then simulate); recognisable; its complement is not recognisable (the same parallel-recogniser argument as A_TM's). |
| **Rice's theorem** | every nontrivial semantic property of L(M) is undecidable - the licence that converts 'about the language' into 'undecidable' in one line. |
| **E_TM / EQ_TM / REGULAR_TM** | emptiness, equivalence and regularity of L(M): all undecidable (Rice; EQ_TM needs a two-sided argument). |
| **The decidable island** | A_DFA, E_DFA, EQ_DFA, A_CFG, E_CFG - Chapter 3's algorithms: machine DATA is finite and inspectable; language BEHAVIOUR is not. |
| **Post's Correspondence Problem (context)** | PCP: do two lists of strings align front-to-back? Undecidable - the classic bridge from TM undecidability into combinatorics (mention-level for GATE). |

**Simple example:** logic first - a reduction is a CONSTRUCTION: 'build me a machine whose B-question answers the A-question' - describe the built machine precisely and the proof writes itself.

**The map of everything, in one table:**

```text
PROBLEM              DECIDABLE?  WHY
A_DFA (membership)   YES         simulate the DFA
E_DFA (emptiness)   YES         BFS to an accept
EQ_DFA              YES         minimise + compare
A_CFG (membership)  YES         CYK (Chapter 2)
E_CFG (emptiness)   YES         productive variables
EQ_CFG              NO          reduction/Rice
A_TM                NO          diagonal (RE)
HALT_TM             NO          from A_TM (RE)
E_TM (L(M) empty?)  NO          Rice
REGULAR_TM          NO          Rice
EQ_TM               NO          Rice-flavoured

THE BORDER
  questions about a
  machine's DATA
  (tables, states,
  derivations):
  DECIDABLE.
  questions about a
  machine's LANGUAGE
  (what it accepts,
  in the abstract):
  UNDECIDABLE
  (if nontrivial).

THE EXAM USE
  see a TM-language
  property: is it
  nontrivial? -> say
  'undecidable, by
  Rice's theorem'.
  see a DFA/CFG data
  property: name the
  algorithm.
```

- Reductions TRANSFER undecidability backwards: from known-unsolvable A to every B with A <= B; the construction f is the whole proof.
- The E_TM template (M_w ignores its input, simulates M on w) is the most reused gadget: emptiness, regularity and finiteness variants all start from it.
- Rice's theorem needs the property to be about the LANGUAGE, and NONTRIVIAL: 'L(M) has at least 5 strings' (undecidable), 'M has at most 5 states' (decidable - data, not language!).
- EQ_TM hides a subtlety: it is a property of a PAIR - the standard route is: if EQ_TM were decidable, then E_TM would be (compare with the empty machine) - and E_TM is not.

**Solved example - the halting reduction, written as a proof:** worked slowly, step by step.

1. Question: prove HALT_TM = {<M, w> : M halts on w} undecidable.
2. Suppose R decides HALT_TM.
3. Build a decider for A_TM: on input <M, w>, first run R on <M, w>.
4. If R says 'M never halts on w', then M does not accept w: reject.
5. If R says 'M halts', simulate M on w to completion (it ends, by R) and report M's verdict.
6. This decides A_TM - contradiction with the diagonal proof; so HALT_TM is undecidable (and recognisable: simulate with the halting check in the same step).

**Solved example - rice in one line, checked for nontriviality:** worked slowly, step by step.

1. Question: is {<M> : L(M) contains the string aba} decidable?
2. The property is SEMANTIC - about the language recognised, not the machine's data.
3. Is it nontrivial? Yes: some machine has aba in its language (a one-state acceptor) and some does not (a machine rejecting everything).
4. Rice's theorem applies: undecidable.
5. Final answer: undecidable by Rice - the two-line method (semantic? nontrivial?) that settles the whole family.

**GATE-level points:** what the exam does with this topic.

- Reduction items: 'HALT_TM undecidable because' -> an A_TM decider would follow from a HALT decider (describe the two-step construction).
- Rice items: 'is L(M) = Sigma* decidable to test?' -> no (nontrivial semantic property); 'does M have an odd number of states?' -> YES (data property, just read the table).
- Classification batteries: the big table verbatim - the DFA/CFG island decidable, the TM-language questions not, PCP undecidable.

**Common mistakes:** avoid these and half the wrong options die.

- Applying Rice to syntactic properties - 'M has 17 states' is decidable; Rice covers only LANGUAGE properties.
- Forgetting the nontriviality check: a property every machine has (or none has) is trivially decidable (constant answer) - Rice requires both sides nonempty.
- Writing 'HALT is undecidable' with no construction - the reduction (halt-check then simulate) is the marks.
- Assuming undecidable means unrecognisable - HALT_TM and A_TM are RE; only their complements fall out of the class.

> **Quick revision:** *Reduction: computable f, x in A iff f(x) in B; undecidability flows from A to B. HALT_TM undecidable (from A_TM: halt-check then simulate). Rice: every nontrivial property of L(M) undecidable (E_TM, REGULAR_TM, 'aba in L(M)?'); syntactic data questions (state counts) stay decidable. Decidable island: A_DFA (simulate), E_DFA (reachability), EQ_DFA (minimise+compare), A_CFG (CYK), E_CFG (productive variables); EQ_CFG, A_TM, HALT_TM, E_TM, EQ_TM, PCP: undecidable. Border: machine DATA decidable, machine LANGUAGE behaviour not.*

## Chapter 4 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Turing machine (7-tuple)** | (Q, Sigma, Gamma, delta, q0, qaccept, qreject) with delta: Q x Gamma -> Q x Gamma x {L, R} - read, write, move: three verbs per step. |
| **Configuration u q v** | a complete snapshot: tape contents, head position (at the first symbol of v), current state - the unit of TM traces. |
| **Tape alphabet (Gamma)** | the input symbols PLUS working symbols: the blank _ and the crossing marks x, y - the machine's scratch paper. |
| **Crossing technique** | replace matched symbols with x, y: the a^n b^n machine's counting - the tape remembers what is already paired. |
| **qreject by omission** | a missing transition means reject (the machine halts): the trace on ba dies at step 1 - no rule for (q0, b). |
| **L(M)** | the inputs whose computation reaches qaccept - for M1 exactly a^n b^n (simulated on every string up to length 6). |
| **Decider** | halts on EVERY input, in qacc or qrej - the machine-level promise; its language is decidable (recursive). |
| **Recogniser** | halts and accepts every member, but may loop forever on non-members - the weaker promise; recognisable = recursively enumerable. |
| **Looping computation** | the third behaviour: no halt in either direction - TM2's endless right-march is the minimal example (verified non-halting at 200 steps). |
| **Closure under complement** | decidable yes (flip the decider); recognisable no - the asymmetry that undecidability exploits. |
| **Variant equivalence** | multitape, nondeterministic, two-way-infinite: every variant computes exactly the same languages (standard simulations). |
| **Church-Turing thesis** | the informal 'effectively computable' coincides with the TM-computable - a thesis (belief), not a theorem, and true of every real machine so far. |
| **A_TM** | {<M, w> : M accepts w} - the acceptance problem: recognisable (simulate and report) but undecidable (the diagonal proof). |
| **Encoding <M>** | a TM written as a finite string: the trick that makes machines themselves INPUTS to machines - and countable. |
| **Countability, three steps** | strings countable (1+2+4+...: 127 to length 6); machines countable (finite tables encoded as strings); languages uncountable (Cantor: subsets outnumber elements). |
| **The diagonal machine D** | D(<M>) accepts iff M does NOT accept <M> - running D on <D> contradicts itself in both directions; the standard one-page proof. |
| **Complement corollary** | A_TM-complement is not recognisable: otherwise interleaving two recognisers (for A_TM and its complement) would decide A_TM - and A_TM is undecidable. |
| **Halting problem (preview)** | HALT_TM = {<M, w> : M halts on w} - undecidable by reduction from A_TM (Section 4.4's first move). |
| **Reduction (A to B)** | computable f with x in A iff f(x) in B: a B-solver becomes an A-solver; undecidability flows backwards through the arrow. |
| **HALT_TM** | {<M, w> : M halts on w}: undecidable via reduction from A_TM (halt-check, then simulate); recognisable; its complement is not recognisable (the same parallel-recogniser argument as A_TM's). |
| **Rice's theorem** | every nontrivial semantic property of L(M) is undecidable - the licence that converts 'about the language' into 'undecidable' in one line. |
| **E_TM / EQ_TM / REGULAR_TM** | emptiness, equivalence and regularity of L(M): all undecidable (Rice; EQ_TM needs a two-sided argument). |
| **The decidable island** | A_DFA, E_DFA, EQ_DFA, A_CFG, E_CFG - Chapter 3's algorithms: machine DATA is finite and inspectable; language BEHAVIOUR is not. |
| **Post's Correspondence Problem (context)** | PCP: do two lists of strings align front-to-back? Undecidable - the classic bridge from TM undecidability into combinatorics (mention-level for GATE). |
| **Undecidability** | the wall at the top of the hierarchy: problems (about machine behaviour) for which no algorithm can answer every instance - proven for A_TM by self-reference, spread to the family by reductions and Rice. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **TM formalism** | (Q, Sigma, Gamma, delta, q0, qacc, qrej); delta: Q x Gamma -> Q x Gamma x {L, R}; configuration u q v (head on the first symbol of v); missing transition = reject. |
| **M1 (a^n b^n) trace** | q0 crosses leftmost a (x R q1); q1 skips a/y right, crosses leftmost b (y L q2); q2 returns to x (R q0); q0 on y -> q4 verifies y's; q1 on _ -> reject. aabb: 13 steps to xxyy_ qacc; aab: 8 steps to xxy_ qrej; ba: step-1 reject; eps: accept. |
| **The three behaviours** | accept, reject, LOOP; decider = halts everywhere (decidable); recogniser = halts on members (RE); decidable strictly inside RE; decidable closed under complement, RE not. |
| **Counting** | strings to length n: 2^(n+1) - 1 (127 for n = 6); machines countable (finite tables as strings); languages uncountable (Cantor): most languages unrecognisable. |
| **The diagonal proof** | assume decider H for A_TM; D(<M>) = opposite of H(<M, <M>>); D on <D> contradicts both ways: A_TM undecidable (but recognisable: simulate); A_TM's complement: not recognisable. |
| **Reductions + Rice** | HALT_TM: from A_TM (halt-check, then simulate). E_TM template: M_w ignores input, simulates M on w; L(M_w) empty iff M does not accept w. Rice: every nontrivial LANGUAGE property undecidable (E_TM, REGULAR_TM, EQ_TM). |
| **The map** | decidable: A_DFA, E_DFA, EQ_DFA, A_CFG, E_CFG (simulate / reachability / minimise+compare / CYK / productive variables). undecidable: A_TM, HALT_TM, E_TM, EQ_TM, REGULAR_TM, EQ_CFG, PCP. |

### Important concepts

- The tape is the resource that unlocks computation: crossing marks let the a^n b^n machine count without a stack's one-shot limit.
- Decider versus recogniser is a promise about NON-members: everything recognisable can be confirmed; not everything can be denied.
- Self-reference is the engine of impossibility: a machine answering questions about machines cannot answer about itself.
- Reductions turn one impossibility into a family; Rice's theorem turns the family into a two-line check (semantic? nontrivial?).
- The decidable island sits entirely on machine DATA; undecidability begins where questions aim at LANGUAGE behaviour.
- Every configuration, step count, verdict and counting figure in this chapter was machine-verified before printing.

### Common mistakes

- Writing the state AFTER the scanned symbol - the convention is u q v with the head on the FIRST symbol of v.
- Forgetting the blank is a real tape symbol: '_ -> _ R' transitions and blank-padded cells appear in correct traces; a trace that never shows a blank never ended.
- Treating a missing transition as a loop - a missing transition REJECTS (halts); looping requires an explicit forever-cycle.
- Confusing write-then-move order: delta outputs (new state, written symbol, direction) - the write happens on the cell the head LEAVES.
- Calling every TM a decider - looping is a legal, unavoidable third outcome; deciders are the machines that promise never to use it.
- Assuming a 'reject by omission' convention prevents looping - omission halts; looping needs a cycle, and TM2 has one.
- Believing nondeterminism buys power (it buys only SPEED for TMs - the class is identical), or that multitape buys power (constant factor only).
- Confusing the complement closure of decidable with that of recognisable - only the first survives the flip.
- Believing the undecidability of A_TM means 'no machine can simulate M on w' - simulation is easy; the SIMULATION MAY NOT HALT is the entire problem.
- Losing the self-reference: D uses H on <M, <M>> (M's OWN encoding as input) - the diagonal cell, not a general pair.
- Flipping only one direction of the contradiction - both cases (accept and reject) must be shown impossible.
- Concluding 'A_TM is not recognisable' - it IS recognisable; the complement is the one that is not.
- Applying Rice to syntactic properties - 'M has 17 states' is decidable; Rice covers only LANGUAGE properties.
- Forgetting the nontriviality check: a property every machine has (or none has) is trivially decidable (constant answer) - Rice requires both sides nonempty.
- Writing 'HALT is undecidable' with no construction - the reduction (halt-check then simulate) is the marks.
- Assuming undecidable means unrecognisable - HALT_TM and A_TM are RE; only their complements fall out of the class.
- Treating 'undecidable' as 'uncomputable in any sense' - recognisers still confirm members; it is the refutations that fail.

### GATE examination notes

- The official topic 'Turing machines and undecidability' maps onto this whole chapter; configuration traces, the diagonal proof, and the decidable/undecidable classification are the three question families.
- All TM traces and verdicts (every string up to length 6) and the counting figures were machine-verified in the project's checker (verify_toc.py, 168 checks across the volume).
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) The anchor TM M1 (crossing a's with x's and b's with y's, then verifying) on input aabb:

- (A) loops forever
- (B) accepts after 13 steps
- (C) rejects after 13 steps
- (D) accepts after 8 steps

**Q2.** (E) A Turing machine's configuration is written u q v. The head is positioned:

- (A) on the last symbol of u
- (B) on the first symbol of v
- (C) between u and v, on a blank
- (D) it depends on the move direction

**Q3.** (M) M1 on input aab ends, after 8 steps, in qrej because:

- (A) the input has odd length
- (B) the second a's b never came: q1 reads the blank after the last y
- (C) q0 reads a y too early
- (D) the machine writes an x on a blank

**Q4.** (M) Which statement about A_TM = {<M, w> : M accepts w} is TRUE?

- (A) A_TM is decidable
- (B) A_TM is recognisable but not decidable
- (C) A_TM's complement is recognisable
- (D) A_TM is not recognisable

**Q5.** (H) By Rice's theorem, which problem is UNDECIDABLE?

- (A) whether a given DFA accepts the string 01
- (B) whether a given TM has at most 10 states
- (C) whether L(M) = Sigma* for a given TM M
- (D) whether a given CFG has any productive variables

**Q6.** (M) The looping machine TM2 with the single rule (q0, _) -> (q0, _, R), started on the empty tape:

- (A) rejects after one step
- (B) accepts when it finds a non-blank
- (C) never halts - the head marches right forever
- (D) halts after 200 steps

**Q7.** (M) The number of strings over {a, b} of length at most 6 is:

- (A) 64
- (B) 65
- (C) 126
- (D) 127

**Q8.** (H) In the diagonal proof, the machine D built from the assumed decider H for A_TM is defined by:

- (A) D(<M>) accepts iff M accepts w
- (B) D(<M>) accepts iff H(<M, <M>>) rejects
- (C) D(<M>) accepts iff H accepts every input
- (D) D(<M>) loops on every input

**Q9.** (H) If HALT_TM had a decider R, then A_TM would be decidable by:

- (A) running R twice and ANDing the answers
- (B) asking R whether M halts on w, then simulating M on w to its verdict if it does
- (C) asking R whether M accepts w
- (D) running M on R's description

**Q10.** (M) Which of these problems about a machine is DECIDABLE?

- (A) whether L(M) is empty, for a TM M
- (B) whether two TMs recognise the same language
- (C) whether a DFA accepts any string at all
- (D) whether L(M) is regular, for a TM M

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | The verified trace runs 13 configurations from q0 aabb to xxyy_ qacc: two crossed pairs, then the verifier phase over the y's to the blank. |
| 2 | **B** | The convention: the state sits immediately LEFT of the scanned cell, so the head reads the first symbol of v - every printed trace follows it. |
| 3 | **B** | Two a's were crossed but only one b: the second sweep reaches (q1, _) - the explicit reject rule for an unmatched a (verified trace: xxy_ qrej). |
| 4 | **B** | Simulate M on w to confirm members (recognisable); the diagonal proof forbids a decider; and if the complement were also recognisable, running both in parallel would decide A_TM - contradiction. |
| 5 | **C** | 'L(M) = Sigma*' is a nontrivial property of the language recognised - Rice applies. (A), (B) and (D) are data questions with algorithms (simulate, read the table, mark productive variables). |
| 6 | **C** | Every step writes the blank it reads and moves right: the machine-verified run is still going at step 200 - the minimal looper, and the reason recognisers differ from deciders. |
| 7 | **D** | 1 + 2 + 4 + 8 + 16 + 32 + 64 = 2^7 - 1 = 127 (machine-counted) - the countability step of the diagonal argument. |
| 8 | **B** | D flips the diagonal cell: it does the opposite of what M does on M's OWN encoding - then D on <D> requires D to be the opposite of itself, the contradiction. |
| 9 | **B** | If R says 'never halts', M does not accept: reject. If 'halts', the simulation terminates: report its verdict - an A_TM decider, contradiction; so HALT_TM is undecidable. |
| 10 | **C** | DFA emptiness is reachability of an accepting state - Chapter 3's BFS. The TM questions (A), (B) and (D) are nontrivial language properties: undecidable by Rice (EQ_TM via comparison with the empty machine). |

</details>
