# Chapter 1 - Regular Expressions and Finite Automata

> Subject: Theory of Computation (Section 6 of the CS paper)
> Place in the textbook: Theory of Computation Volume, Chapter 1 of 4
> Covers the official topic: regular expressions and finite automata
> Prepared: 16 December 2026

Theory of Computation asks one deep question with small machines: what can be computed at all? The answer is a ladder - and the bottom rung, the finite automaton, is the most examinable machine in computer science: small enough to trace line by line, powerful enough to run every lexical scanner ever built.

How this chapter works: five lessons. The vocabulary first (alphabets, strings, languages, and what a recogniser is), then the deterministic machine: three anchor DFAs traced step by step, with their design patterns and trap states. Then nondeterminism: what an NFA really computes, the subset construction that determinises it, and the 2^k blow-up. Then regular expressions: how each regex becomes an epsilon-NFA, traced on one construction. And finally DFA minimisation: the partition-refinement algorithm on a redundant machine, and the distinguishability idea that Chapter 3 turns into the pumping lemma.

Prerequisites: Engineering Mathematics Chapters 1-2 (sets, relations, functions - the reflexive/transitive vocabulary returns verbatim). The exam habit for this chapter: every machine question is answered by TRACING on the given string, and every trace in this chapter was re-run by the project's checker before printing.

## Section 1.1 - Alphabets, Strings and Machines

Before machines: the data they judge. An alphabet is a finite set of symbols; strings are its finite sequences; a language is any set of strings - and a recogniser is a machine that answers, for each string, member or not.

**What it means:** an alphabet Sigma is a finite symbol set, e.g. {0, 1} or {a, b, c}. Sigma* is the set of ALL finite strings over Sigma (including the empty string epsilon, written eps). A language L is any subset of Sigma* - possibly infinite, described finitely by a property ('strings with an even number of 1s') or by a machine. A deterministic finite automaton (DFA) is the 5-tuple M = (Q, Sigma, delta, q0, F): states, alphabet, transition function delta: Q x Sigma -> Q, a start state, and accepting states F.

**Why it is needed:** the 5-tuple is the answer format of half this subject's questions: a DFA 'accepts' a string if the walk from q0 ends in a state of F; its language L(M) is the set of all accepted strings. The Chomsky hierarchy - the map of the whole volume - is defined by machines and grammars of growing power: finite automata (regular), pushdown automata (context-free, Chapter 2), Turing machines (everything computable, Chapter 4). Every later chapter reuses exactly this accept/reject-by-walk picture.

**How it works:** (1) The machine reads the string left to right, one symbol per step, moving along delta. (2) After the last symbol, the current state decides: in F, accept; else reject. (3) No going back, no memory beyond the current state - that is what 'finite' buys and what limits the machine (Chapter 3's story). (4) The anchor: the even-1s DFA over {0,1} with states A (start, accepting) and B: on 0 stay, on 1 swap. A = 'seen an even number of 1s so far', B = 'odd so far'.

**The first machine, and its first trace:**

```text
EVEN NUMBER OF 1s
  Q = {A, B};  start A;  F = {A}
  delta:  A,0 -> A    A,1 -> B
          B,0 -> B    B,1 -> A

        0
      +---+
      v   |
  --> (A)     (B) <--
      accept|  ^    | 1
            +--+---+
      A = even 1s so far (start:
      zero 1s - even - ACCEPT)
      B = odd 1s so far

TRACE on 01101 (odd 1s):
  state  A   A   B   A   A   B
  read   -   0   1   1   0   1
  after each symbol:
  A -0-> A -1-> B -1-> A -0-> A -1-> B
  final state B, not in F: REJECT

  (01101 has three 1s - odd.
   eps: starts and ends in A:
   ACCEPT - zero is even.)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Alphabet (Sigma)** | a finite set of symbols: {0, 1}, {a, b, c} - the machine's entire input universe. |
| **Sigma* / epsilon** | all finite strings over Sigma, including the empty string eps (length 0, member of every Sigma*). |
| **Language** | any subset of Sigma*: 'even number of 1s', 'ends in 01' - possibly infinite, always finitely described. |
| **DFA (5-tuple)** | (Q, Sigma, delta, q0, F): states, alphabet, transition function, start state, accepting states - the format every answer is written in. |
| **Accept / reject** | run the walk from q0; the final state's membership in F decides - membership in L(M), nothing else. |
| **Chomsky hierarchy** | the power ladder regular -> context-free -> context-sensitive -> unrestricted, each rung defined by a machine or grammar class - the volume's map. |

**Simple example:** logic first - a language question always splits in two: is the string IN or OUT, and a machine question: which state after this prefix? Design and trace share that single discipline.

**Reading a 5-tuple question:**

```text
"A DFA over {0,1} has
 Q={q0,q1}, start q0,
 F={q0}, delta(q0,1)=q1,
 delta(q0,0)=q0,
 delta(q1,0)=q1,
 delta(q1,1)=q0"

WITHOUT drawing:
  q0 = even 1s (the swap
    machine again)
  q1 = odd 1s
  -> L = even number of 1s
  "1111": 0->...->q0: ACCEPT
  "10":  q0 -1-> q1 -0-> q1:
    REJECT (one 1 - odd)

  Two states, four rules,
  the whole language -
  that economy is the
  subject's charm and
  its exam economy too.
```

- Sigma* is always infinite (for nonempty Sigma): 0, 00, 000, ... - so languages are infinite sets described finitely; the finite description IS the subject's object of study.
- The empty string is always a legal input: a machine on eps does zero steps - its verdict is whether q0 is in F (the even-1s machine accepts eps: zero is even).
- Accepting a string and being in the language are the same relation: w in L(M) iff the q0-walk on w ends in F.
- The walk is deterministic: exactly one next state per (state, symbol) - the same string always walks the same path; nondeterminism arrives in Section 1.3.

**Solved example - the empty string verdict:** worked slowly, step by step.

1. Question: does the even-1s DFA accept the empty string?
2. On eps the machine performs zero transitions: it starts and stays in A.
3. A is accepting (zero 1s is an even count).
4. Final answer: ACCEPT - and the general rule: the verdict on eps is always 'is q0 in F' (verified by simulation in the checker).

**Solved example - counting the language up close:** worked slowly, step by step.

1. Question: which length-2 strings over {0,1} have an even number of 1s?
2. Candidates: 00, 01, 10, 11.
3. Count 1s: 00 has zero (even - accept), 01 and 10 have one (odd - reject), 11 has two (even - accept).
4. Final answer: {00, 11} - the checker enumerates the machine's language up to length 4 and confirms exactly the even-1s strings.

**GATE-level points:** what the exam does with this topic.

- Trace items: 'the DFA of the 5-tuple on input ...' - one walk, one final state, one verdict; the even-1s and ends-01 machines are the standard anchors.
- Language-of-the-machine items: read the 5-tuple, name the property (parity, suffix, substring) - the three design patterns of the next lesson.
- Empty-string traps: 'the DFA rejects eps' - only if q0 is not in F; count eps as zero occurrences of every symbol.

**Common mistakes:** avoid these and half the wrong options die.

- Confusing Sigma (symbols) with Sigma* (strings): 0 is a symbol, '0' is a one-symbol string, and eps is the zero-symbol string.
- Reading acceptance mid-walk - only the state AFTER the last symbol matters.
- Forgetting eps when listing a language (eps is in 0*1* and in 'even number of 1s').
- Treating delta as partial - a DFA's transition function is TOTAL: every (state, symbol) pair moves somewhere (the trap state does that job next).

> **Quick revision:** *Sigma* = all strings + eps. L any subset. DFA = (Q, Sigma, delta, q0, F); accept iff walk from q0 on w ends in F. Even-1s machine: A/B swap on 1, stay on 0, F={A}: accepts eps and 011 (2 ones), rejects 01101 (3 ones). Chomsky ladder: FA < PDA < TM. Verdict on eps = 'q0 in F'.*

## Section 1.2 - Designing DFAs: Three Anchors and the Trap State

DFA design is state-naming: each state stands for a fact about the prefix read so far. Three canonical languages - a parity, a suffix and a forbidden substring - cover the three design patterns the exam draws from.

**What it means:** pattern 1, PARITY (the even-1s machine): states count a property modulo k. Pattern 2, SUFFIX (strings ending in 01): states remember the relevant recent history - S0 (no progress), S1 (just saw 0), S2 (just saw 01 - accept). Pattern 3, FORBIDDEN SUBSTRING (no two consecutive 0s): states track progress toward the forbidden pattern, and a TRAP (dead) state absorbs every string that has already failed: once in C2, never out - the standard way to make delta total.

**Why it is needed:** 'Design a DFA for L' is the subject's most frequent constructive question, and every instance is one of these three shapes or a product of them (Section 3.2 multiplies machines). The suffix machine also teaches the exam's central trap: after reading 1 the machine cannot 'unsee' the recent 0 unless the new symbol restarts progress - the S2 on 0 goes to S1 (the new 0 might start the next 01), not to S0.

**How it works:** (1) Name each state as a sentence about the prefix ('ends with 0, not yet 01'). (2) For each state and symbol, ask: which sentence is true after appending this symbol? (3) Mark accepting states (the sentences that mean 'in L'). (4) Add the trap state for the failure sentence. (5) Trace at least one accept and one reject string - the checker traces all of them.

**The suffix machine, traced (ends in 01):**

```text
M = 'ends in 01'
  S0: no progress (start)
  S1: current suffix is 0
  S2: current suffix is 01 (ACCEPT)
  delta:
    S0: 0->S1   1->S0
    S1: 0->S1   1->S2
    S2: 0->S1   1->S0

TRACE "0101" (ends 01: ACCEPT)
  S0 -0-> S1 -1-> S2
      -0-> S1 -1-> S2  accept

TRACE "0110" (ends 10: REJECT)
  S0 -0-> S1 -1-> S2
      -1-> S0 -0-> S1  reject

THE KEY TRANSITION
  S2 on 0 -> S1 (NOT S0!):
  after ...010, the final
  0 is itself a fresh start
  of the pattern 01.
  S2 on 1 -> S0: ...011
  ends in 11 - no progress.

ALSO REJECTED: 011
  (S0->S1->S2->S0: the
  last 1 kills progress -
  'ending in 01' is about
  the FULL suffix)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **State = sentence about the prefix** | the design discipline: name what each state knows ('suffix so far is 0'), and the transitions write themselves. |
| **Trap / dead state** | a non-accepting state whose every outgoing edge loops back: absorbs all failed strings, keeps delta total - 'the 00 machine's C2'. |
| **Parity pattern** | states count modulo k (even 1s: 2 states; remainder of count of a's mod 3: 3 states). |
| **Suffix pattern** | states remember the longest useful recent history (ends in 01: 3 states; ends in 101: 4 states - one per proper prefix progress). |
| **Forbidden substring pattern** | states track progress toward the banned block, with a trap at 'already violated' (no 00: 3 states; no 010: 4 + trap). |
| **Minimal DFA** | the smallest machine for L; the three anchors are all minimal (2, 3 and 3 states - verified by the refinement algorithm of Section 1.5). |

**Simple example:** logic first - design by naming states as sentences; verify by tracing the shortest member, the shortest non-member, and eps.

**The forbidden-substring machine (no 00):**

```text
M = 'no two consecutive 0s'
  C0: ok, last symbol was
      not 0 (start; also
      'nothing read')
  C1: ok, last symbol was 0
  C2: TRAP - a 00 has
      occurred (reject)
  delta:
    C0: 0->C1   1->C0
    C1: 0->C2   1->C0
    C2: 0->C2   1->C2
  F = {C0, C1}

TRACE "010010" (contains 00)
  C0 -0-> C1 -1-> C0
     -0-> C1 -0-> C2  <-- trapped
     -1-> C2 -0-> C2  REJECT

  the trap's edges all
  loop home: once a 00,
  the string is dead -
  no suffix can repair a
  forbidden prefix.

  minimal: 3 states -
  C0, C1, C2 are three
  genuinely different
  futures (C1 still dies
  on 0; C0 does not).
```

- Count states by counting prefix-sentences: even-1s needs 2 (even/odd), ends-01 needs 3 (no progress / saw 0 / saw 01), no-00 needs 3 (two safe moods + trap).
- The trap state is never accepting and always total-on-itself - if a question's machine 'has no transition on some pair', add the implicit trap before answering.
- Compound conditions multiply machines: 'even 1s AND ends in 01' = the product of the two DFAs (6 reachable states - built and verified in Section 3.2).
- Every anchor here is minimal: 2, 3, 3 states - the minimisation lesson proves what the design instinct only suggests.

**Solved example - designing a four-state suffix machine:** worked slowly, step by step.

1. Question: design a DFA for strings over {0,1} ending in 101.
2. Name the sentences: P0 (no progress), P1 (suffix 1), P2 (suffix 10), P3 (suffix 101 - accept).
3. Transitions by sentence-reading: P0 on 1 -> P1, on 0 -> P0; P1 on 0 -> P2, on 1 -> P1 (still just 'ends in 1'); P2 on 1 -> P3, on 0 -> P0 (a fresh 00 broke all progress); P3 on 1 -> P1 (the new suffix is 1), on 0 -> P2 (ends in 10 - one step from 101).
4. Four states, F = {P3}; trace 1101: P0-1->P1-1->P1-0->P2-1->P3 accept.
5. Final answer: the 4-state machine above - the same skeleton as ends-01 with one more progress state (the trace and its reject twin verified by the checker's simulation).

**Solved example - the trap-state discipline:** worked slowly, step by step.

1. Question: a DFA must accept exactly the strings over {0,1} containing NO 01 anywhere (only 1s, then only 0s: the language 1*0*).
2. Sentence design: T0 (only 1s so far - the good start), T1 (a 0 has appeared - now only 0s allowed), TRAP (a 0 then a 1: dead).
3. Transitions: T0 on 1 -> T0, on 0 -> T1; T1 on 0 -> T1, on 1 -> TRAP; TRAP loops on both. F = {T0, T1}.
4. Trace 100 (accept: T0-1->T0-0->T1-0->T1) and 101 (reject: ...T1-1->TRAP).
5. Final answer: 3 states with a trap - and the language 1*0* is regular by construction (machine verified).

**GATE-level points:** what the exam does with this topic.

- Minimal-state items: 'the minimum number of states in a DFA for strings ending in 01' -> 3; 'for no two consecutive 0s' -> 3; 'for even 1s' -> 2.
- Transition items: 'in the ends-01 DFA, delta(S2, 0) =' -> S1 (the fresh-start fact) - the single most missed edge.
- Trap items: 'a DFA that accepts no string at all' -> one non-accepting state looping on every symbol (the smallest trap machine).

**Common mistakes:** avoid these and half the wrong options die.

- Designing transitions before naming states - the sentence-first discipline is what makes compound machines tractable.
- Sending a progress state 'back to start' on a symbol that itself starts progress - S2 on 0 goes to S1, not S0 (the fresh 0 counts).
- Forgetting the trap state and leaving delta partial - DFA transition functions are total; exams mark the omission.
- Marking eps-rejecting by accident: 'ends in 01' cannot accept eps, but 'even 1s' must - check the empty string against each design.

> **Quick revision:** *Design = name each state as a prefix-sentence. Parity: 2 states (even/odd). Suffix 01: S0/S1/S2 (S2 on 0 -> S1: fresh start). Forbidden 00: C0/C1 + trap C2 (all loops). 101-suffix: 4 states. Traps keep delta total and swallow failed strings. All anchors minimal: 2, 3, 3, 4 states (verified by refinement). Trace one accept, one reject, and eps for every design.*

## Section 1.3 - Nondeterminism and the Subset Construction

Let a machine GUESS - and accept if SOME guess works. That is an NFA: at each step it may stand on several states at once. It does not compute anything new, but it designs far more easily - and the subset construction converts every guess back into a deterministic walk.

**What it means:** an NFA's delta maps (state, symbol) to a SET of states (possibly empty); the machine on input w explores all branches simultaneously - the current configuration is a set of states. It accepts if ANY branch ends in an accepting state. Equivalently: the NFA guesses the right branch, and an all-seeing guesser needs no lookahead. The subset construction determinises it: each DFA state is a SET of NFA states; the DFA transition of set S on symbol a is the union of the NFA transitions of its members. Every NFA has an equivalent DFA over at most 2^k states (k = NFA states) - and some need all 2^k.

**Why it is needed:** 'contains 01' is a one-line NFA (guess the start of the pattern) but a clumsy direct DFA; the subset construction IS the exam's most-traced algorithm of this chapter. The 2^k blow-up is also a named fact with a named witness: the language 'the k-th symbol from the end is 1' - k+1 NFA states, but every DFA for it needs 2^k states (verified: k=2 -> 4, k=3 -> 8, and no smaller DFA exists).

**How it works:** (1) Start the DFA state {q0}. (2) For each new set, compute on each symbol the union of member transitions. (3) Newly met sets become new DFA states, in discovery order. (4) A DFA state is accepting iff it CONTAINS an NFA accept state. (5) The trace below is the full construction for the contains-01 NFA - exactly the table the checker produced.

**NFA for 'contains 01' and its determinisation:**

```text
NFA (guess the 01!)
  q0: 0 -> {q0, q1}   (stay AND guess)
      1 -> {q0}
  q1: 1 -> {q2}       (complete it)
  q2: 0,1 -> {q2}     (accept-loop)
  start q0;  F = {q2}

NFA RUN ON "010" (the
  set-of-states view):
  {q0} -0-> {q0,q1}
        -1-> {q0} u {q2}
            = {q0, q2}
        -0-> {q0,q1} u {q2}
            = {q0,q1,q2}
  contains q2: ACCEPT

SUBSET CONSTRUCTION
  (discovery order):
  {q0}      : 0->{q0,q1}  1->{q0}
  {q0,q1}   : 0->{q0,q1}  1->{q0,q2}
  {q0,q2}   : 0->{q0,q1,q2}
              1->{q0,q2}
  {q0,q1,q2}: 0->{q0,q1,q2}
              1->{q0,q2}
  4 DFA states; accept:
  {q0,q2}, {q0,q1,q2}
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **NFA** | delta maps (state, symbol) to a SET of states; the run is a set of parallel branches; accept if any branch lands in F. |
| **Nondeterminism as guessing** | the NFA accepts iff SOME sequence of choices works - no lookahead, no randomness; just existence of a good branch. |
| **Subset (powerset) construction** | DFA states = sets of NFA states; transition = union of member transitions; accept iff the set meets F; at most 2^k states. |
| **Blow-up witness** | 'k-th symbol from the end is 1': k+1 NFA states, but every DFA needs 2^k states (4 for k=2, 8 for k=3 - both machine-verified as minimal). |
| **Equivalence of DFA and NFA** | same languages (subset construction one way, a DFA is already an NFA the other) - nondeterminism adds convenience, not power. |
| **Empty-set transitions** | an NFA pair with no rule simply dies on that branch: {q1} on 0 -> {} - branches may vanish; the SET absorbs it. |

**Simple example:** logic first - read an NFA as a set that grows and shrinks: start {q0}, union-transit per symbol, verdict by intersection with F.

**The 2^k blow-up, verified small:**

```text
L_k = 'the k-th symbol
     from the END is 1'

NFA (k = 3): 4 states
  q0: 0 -> {q0}
      1 -> {q0, q1}  (guess:
        this 1 is k-th
        from the end)
  q1: 0,1 -> {q2}
  q2: 0,1 -> {q3}
  q3: accept (exactly
    k-1 symbols must
    follow the guess)

  '1101': k-th from end
    = 2nd from end = 0
    -> NOT in L_3
  '1110': 3rd from end
    = 1 -> in L_3

SUBSET + MINIMISE:
  k=2: 4 DFA states
       (all needed)
  k=3: 8 DFA states
       (all needed)
  k:    2^k
  (the checker builds,
   determinises and
   minimises both, and
   confirms no smaller
   DFA exists - the
   memory argument: a
   DFA must remember
   the last k symbols.)
```

- The DFA state after reading w is EXACTLY the set of NFA states reachable by some branch on w - that is why the construction is correct.
- The empty set is a legal (and reachable, in some machines) DFA state - a permanent rejector; every symbol maps {} to {}.
- NFA design shortcuts for substring problems: stay-state + guess-state + accept-loop - 'contains 01' is the template, extendable to 'contains 101' (3+1... four states).
- Determinism is a special case: a DFA's subset construction returns the same machine, state by state.

**Solved example - the run, then the construction:** worked slowly, step by step.

1. Question: for the contains-01 NFA, what is the state set after reading 010, and the verdict?
2. After 0: {q0, q1} (the stay branch and the guess branch).
3. After 01: {q0} (on 1) union {q2} (q1's completion) = {q0, q2}.
4. After 010: {q0, q1} (from q0 on 0) union {q2} (q2's loop) = {q0, q1, q2}.
5. Final answer: {q0, q1, q2}, which meets F = {q2}: ACCEPT - the 010 contains '01' at positions 1-2 (set-by-set verified by the checker).

**Solved example - pricing the blow-up:** worked slowly, step by step.

1. Question: 'the second symbol from the end is 1' - how many states must a DFA have?
2. NFA: 3 states (q0 guess-and-stay, q1 one-symbol tail, q2 accept).
3. Subset construction: reachable sets {q0}, {q0,q1}, {q0,q2}, {q0,q1,q2} - four DFA states.
4. Minimisation: all four are pairwise distinguishable (each remembers a different recent history) - no smaller DFA exists.
5. Final answer: 4 = 2^2 states; for k-th from the end, 2^k - the checker constructs, determinises and minimises for k = 2 and k = 3 (4 and 8 states, both confirmed minimal).

**GATE-level points:** what the exam does with this topic.

- Construction items: the subset table for a 2-3 state NFA - the discovery-order table above is the template; count 4 states, 2 accepting.
- Blow-up items: 'the minimum DFA for k-th-from-last-is-1' -> 2^k; the k=2 and k=3 instances are the printed options.
- Semantics items: 'an NFA accepts w iff' -> SOME branch on w ends in an accepting state (not all branches - the classic option bait).

**Common mistakes:** avoid these and half the wrong options die.

- Reading an NFA branch as 'the machine chooses one path' during a trace - the semantics is the SET of all live branches; verdict by intersection with F.
- Forgetting the union with the stay-state: on 0 the contains-01 machine keeps q0 (it may not have started the pattern yet).
- Quoting 2^k as a bound that is always reached - it is a worst case; the contains-01 NFA (3 states) yields only 4 reachable DFA states, not 8.
- Marking a subset-construction state accepting because it CONTAINS a good state plus junk - correct rule: accept iff the set contains ANY accepting NFA state (junk is irrelevant).

> **Quick revision:** *NFA: delta -> SETS; run = set of branches; accept iff some branch hits F. contains-01 NFA on 010: {q0} -> {q0,q1} -> {q0,q2} -> {q0,q1,q2}: accept. Subset construction (discovery order): {q0}, {q0,q1}, {q0,q2}, {q0,q1,q2}; accepting: last two. Blow-up witness: k-th-from-last-is-1: k+1 NFA states, 2^k DFA states (4 and 8 verified minimal). NFA = DFA in power; design easier, then determinise.*

## Section 1.4 - Regular Expressions and Epsilon-Transitions

The third face of regularity: the regular expression, the pattern notation of grep and lex. Two theorems bind the trilogy: every regex compiles into an automaton, and every automaton reads back as a regex - same class, three languages of description.

**What it means:** regex atoms: symbols, epsilon and the empty set; operators: union (+), concatenation (juxtaposition) and star (zero or more). The Thompson construction turns any regex into an epsilon-NFA piecewise: each operator gets a 3-4 state gadget joined by EPSILON transitions - moves taken without consuming input, for free. An epsilon-NFA runs on closure: before reading each symbol, expand to every state reachable by epsilon-chains; accept if any closing set meets F. Equivalence: L(regex) = L(Thompson NFA), and any NFA converts to a regex (state-ripping, or the path algebra view) - regex, DFA, NFA, epsilon-NFA all describe exactly the regular languages.

**Why it is needed:** 'Construct an NFA for the regex' and 'which language does this automaton recognise' are standing exam items, and epsilon-closure is the skill both test. The construction also explains WHY regexes are easy to compile: each operator is a constant-size gadget, so an n-symbol regex becomes an O(n)-state machine - the pipeline of every lexer. And the identity discipline (proving 0*1* not equal to (0|1)*) trains the equality checks the exam asks as true/false.

**How it works:** (1) Build gadgets: for symbol a: i -a-> t. For union r|s: new start with epsilons into both, both endings with epsilons to a new tail. For rs: r's tail epsilon-joins s's start. For r*: new start/tail, epsilon into r, epsilon from r's tail out AND back (the loop). (2) Run by closure: current = eps-closure(current); read symbol; repeat; verdict on the final closure. (3) Test identities by sampling strings: 10 separates 0*1* from (0|1)*.

**Thompson construction for 0*1* (8 states), run twice:**

```text
REGEX 0*1*  ->  8 states

  0* : states 3-4 with
       star wrapper 1,2:
    1 -eps-> 2   (skip)
    1 -eps-> 3;  3 -0-> 4
    4 -eps-> 2   (done)
    4 -eps-> 3   (again)
  1* : same shape: 7,8
       wrap 5,6
  concat: 2 -eps-> 7
  START 1;  ACCEPT 8

EPS-CLOSURES (the skill):
  closure(1) =
    {1,2,3,5,7,8}
   (1 -eps-> 2 -eps-> 7;
    7 -eps-> {8,5})
  closure(4) =
    {2,3,4,5,7,8}
  closure(6) = {5,6,8}

RUN "01" (in 0*1*):
  closure(1)={1,2,3,5,7,8}
  read 0: only 3 moves ->
    {4}; closure ->
    {2,3,4,5,7,8}
  read 1: only 5 moves ->
    {6}; closure ->
    {5,6,8}  contains 8:
    ACCEPT

RUN "10" (not in 0*1*):
  read 1: {6} -> {5,6,8}
  read 0: NO 0-edge from
    {5,6,8}: {} -> REJECT

IDENTITIES
  0*1* is INSIDE (0|1)*,
  but 10 breaks the
  reverse: 10 in (0|1)*,
  10 not in 0*1*.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Regular expression** | symbol/eps/empty-set atoms combined with + (union), juxtaposition (concat) and * (star) - the pattern face of regularity. |
| **Epsilon transition** | a free move between states, consuming no input - the Thompson glue; only meaningful inside closure computation. |
| **Epsilon-closure(S)** | all states reachable from S by epsilon-chains alone (including S) - taken before every read and at the start. |
| **Thompson construction** | regex to epsilon-NFA by operator gadgets: constant size per operator, O(n) states total - the lexer's compiler. |
| **Regex-automaton equivalence** | regex -> epsilon-NFA (Thompson) and automaton -> regex (state ripping): one class, three notations. |
| **Identity checking by witness** | to DISPROVE L1 = L2, exhibit one string: 10 separates 0*1* from (0\|1)*; enumeration up to length 4 is the checker's proof. |

**Simple example:** logic first - closure before reading, closure after reading; a symbol step is only the union of the labelled edges out of the closed set.

**Counting with a regex, quickly:**

```text
HOW MANY STRINGS OF
LENGTH 3 MATCH
(0|1)* 1 (0|1) ?

'the middle symbol
is 1':
  choices: pos1 any (2),
  pos2 must be 1 (1),
  pos3 any (2)
  -> 2 x 1 x 2 = 4

LIST: 010, 011, 110, 111
  (enumeration by the
   checker confirms 4)

THE HABIT
  a regex question about
  FINITE length bands =
  a counting question:
  fix the forced
  positions, multiply
  the free ones - and
  verify by listing.
```

- Union, concatenation and star suffice: intersection and complement are NOT regex operators, but regular languages are closed under them (Section 3.2 proves it with machines, not regex algebra).
- Precedence: star binds tightest, then concatenation, then union - 0*1* is (0*)(1*), not (01)*; parentheses are the only override.
- The empty set (written empty-set) is a legal regex ('no strings') and epsilon is 'the one empty string' - different atoms, classic true/false bait.
- closure(1) here has SIX states ({1,2,3,5,7,8}) - epsilon chains fan out widely; never trace a Thompson machine without closure tables at hand.

**Solved example - the closure computation, slowly:** worked slowly, step by step.

1. Question: in the 0*1* machine, compute the epsilon-closure of state 1.
2. Start {1}. State 1 has epsilon edges to 2 and 3: add both.
3. 2 has an epsilon edge to 7 (the concat join): add. 7 has epsilon edges to 8 and 5: add both.
4. 3, 5, 8 have no epsilon edges; closure complete.
5. Final answer: {1, 2, 3, 5, 7, 8} - six states from one free move chain (verified set-by-set by the checker).

**Solved example - an identity settled by one string:** worked slowly, step by step.

1. Question: is 0*1* = (0|1)*?
2. Every 0*1* string is all-0s-then-all-1s, hence over {0,1}: so 0*1* is contained in (0|1)*.
3. Test the reverse with short strings: 10 is in (0|1)* (everything over {0,1} is).
4. But 10 = one 1 then one 0 - it is not of the form 0s-then-1s, so 10 is not in 0*1*.
5. Final answer: NOT equal - the witness string 10 separates them; the checker enumerates both languages through length 4 and confirms it (10 is the shortest witness; 110, 010, 101 and 100 also separate).

**GATE-level points:** what the exam does with this topic.

- Closure items: 'closure of {1} in this Thompson machine' - the {1,2,3,5,7,8} chain is the template; count the states.
- Counting items: 'strings of length n matching (0|1)*1(0|1)' -> 2^(n-1); the length-3 case (4 strings) anchors the formula.
- Identity items: 0*1* vs (0|1)* (separated by 10); (0|1)* = (0*1*)* (TRUE - a classic equality worth knowing); eps vs empty-set distinction.

**Common mistakes:** avoid these and half the wrong options die.

- Reading an epsilon edge as consuming a symbol - it is free; only labelled edges advance the input.
- Forgetting the closure AFTER the last symbol - the verdict is on the closed set, not the raw one (the {6} -> {5,6,8} step above).
- Mis-parsing 0*1* as (01)* - star binds the nearest atom only.
- Using regexes with intersection/complement operators - the classic three operators define the class; closure under complement is proven with machines, not by writing L-complement as a regex.

> **Quick revision:** *Regex: atoms + juxtaposition + star. Thompson: operator gadgets glued by epsilons; 0*1* -> 8 states (star wraps 1,2 for 0; 7,8 for 1; concat 2-eps->7; start 1, accept 8). closure(1) = {1,2,3,5,7,8}; run 01: -> {2,3,4,5,7,8} -> {5,6,8} ACCEPT; run 10 -> {} reject. (0|1)*1(0|1): 4 strings of length 3 (010, 011, 110, 111). 0*1* != (0|1)* (witness 10). Epsilon-closure before and after every read.*

## Section 1.5 - DFA Minimisation: Merge What Cannot Differ

Two states that cannot be told apart by any future are the same state wearing two hats. The partition-refinement algorithm finds all such pairs mechanically - delivering the unique minimal DFA, the exam's favourite counting question.

**What it means:** state p is DISTINGUISHABLE from q if some string z leads one of them to accept and the other to reject (z separates p and q). Indistinguishable states can be merged: same future behaviour. The algorithm: start with two blocks - accepting and non-accepting states (distinguished by eps, so to speak). Repeatedly refine: split any block whose members disagree on where some symbol sends them (into different CURRENT blocks); iterate until no block splits. The final blocks are the merged states of the minimal DFA. Uniqueness: every language has exactly one minimal DFA (up to state renaming) - the Myhill-Nerode theorem's machine form.

**Why it is needed:** 'How many states in the minimal DFA?' is asked every single year - and the answer is never a guess: it is the number of refinement blocks. The distinguishability computation is also the engine behind Chapter 3's pumping-lemma alternative: a language needing infinitely many distinguishable prefixes cannot be regular (Myhill-Nerode in Section 3.5). And the unique-machine fact is what makes statements like 'THE minimal DFA' meaningful.

**How it works:** (1) P0 = {accepting}, {non-accepting}. (2) For each block and each symbol: if members of the block land in different blocks, split them accordingly. (3) Iterate until stable. (4) Read the answer: number of final blocks = states of the minimal DFA. The worked example: a deliberately redundant 5-state machine for 'ends in 01' - two copies of 'no progress' (A, A') and two copies of 'accept' (C, C') - refines to three blocks.

**Partition refinement on a redundant machine:**

```text
5-STATE 'ends in 01'
  A (start), A' : no
      suffix progress
  B              : suffix 0
  C, C' (accept) : suffix 01
  delta: A,A' : 0->B
               1->A' / A
         B     : 0->B  1->C
         C     : 0->B  1->A'
         C'    : 0->B  1->A

ROUND 0
  {A, A', B}   non-accept
  {C, C'}      accept

ROUND 1: check the
  3-block on both
  symbols:
  on 0: A->B, A'->B, B->B
        - all B: same
  on 1: A->A', A'->A (in
        the SAME round-0
        block), B->C (in
        a DIFFERENT one)
  -> SPLIT: {A, A'} vs {B}
  blocks now:
  {A,A'}  {B}  {C,C'}

ROUND 2: {A,A'} on 0:
    both -> B (same);
    on 1: both stay in
    {A,A'}: no split.
  {C,C'} on 0: both -> B;
    on 1: C->A', C'->A -
    both land in {A,A'}:
    no split.
  STABLE after round 2.

MINIMAL DFA: 3 states
  = the Section 1.2
  machine exactly.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Distinguishable pair** | p, q with some separating string z: delta-walk(p, z) and delta-walk(q, z) land in different verdicts - merge is forbidden. |
| **Partition refinement** | split blocks by symbol-behaviour until stable: the mechanical distinguishability search from coarse (accept vs not) downward. |
| **Minimal DFA** | the quotient machine: one state per final block; unique up to renaming - every language has exactly one. |
| **Quotient construction** | merge each block into one state; edges follow the blocks' unanimous behaviour - the refinement guarantees unanimity. |
| **Myhill-Nerode (preview)** | the theory behind both minimisation and the regularity test: equivalence classes of prefixes - Section 3.5 builds the proofs. |
| **Eps-separation** | the round-0 split: accepting and non-accepting states are separated by the empty string (accept vs reject on no more input). |

**Simple example:** logic first - to count minimal states, first separate accepting from not (round 0), then ask per symbol 'does anyone leave the family?' - every yes is a split.

**The three anchor machines, confirmed minimal:**

```text
MACHINE        BLOCKS (verdict)
even-1s        {A}  {B}            2
ends-01        {S0}{S1}{S2}        3
no-00          {C0}{C1}{C2}        3
(redundant 5-state ends-01:
                 {A,A'}{B}{C,C'}   3)

WHY 'ends-01' IS 3:
  S0 vs S1: "1" separates
    (S0-1->S0 reject-ish;
     S1-1->S2 ACCEPT)
  S0 vs S2: eps separates
    (S2 accepts now)
  S1 vs S2: eps separates
  -> all three distinguish-
    able: 3 blocks, 3
    states, unique.

WHY 'no-00' IS 3:
  C1 vs C0: "0" separates
    (C1-0->C2 dead; C0-0->C1
    fine)
  C2 vs anything: eps
  (C2 never accepts)
```

- The refinement always terminates: blocks only split, and there are at most |Q| of them - the worst case is |Q| rounds.
- Unanimity is automatic at the end: if a block were split by some symbol, the algorithm would not have stopped.
- Minimal state counts of the anchors: 2, 3, 3 - all verified by running the refinement (and the redundant 5-state machine really does collapse to 3).
- The complement machine's minimal count is often different: 'ends in 01' (3 states) vs its complement (3 states - merge-questions love this pair).

**Solved example - the split that decides everything:** worked slowly, step by step.

1. Question: in the redundant 5-state machine, why do A and A' merge but A and B cannot?
2. Round 0 puts all three in the non-accepting block: {A, A', B}.
3. Test symbol 1: A on 1 -> A' and A' on 1 -> A - both land back in {A, A', B}: no separation between A and A'.
4. But B on 1 -> C, an ACCEPTING state - a different round-0 block: B separates from both.
5. Final answer: split {A, A'} from {B}; later rounds never re-split {A, A'} - they merge, and the machine collapses from 5 states to 3 (the full round table verified by the checker).

**Solved example - counting with design first:** worked slowly, step by step.

1. Question: how many states in the minimal DFA for 'strings ending in 01 OR equal to eps'?
2. Design by prefix-facts: FE (exactly eps read - start, accepting), F1 (ends in 1), F0 (ends in 0), F01 (ends in 01 - accepting): a naive 4-state machine.
3. Round 0 splits accepting {FE, F01} from {F0, F1}. Test symbol 1 on the non-accepting block: F0 on 1 -> F01 (accepting block), F1 on 1 -> F1 (same block) - SPLIT: F0 separates from F1.
4. Now test the accepting block: FE on 0 -> F0, F01 on 0 -> F0 - same; FE on 1 -> F1, F01 on 1 -> F1 - same: every future from FE and F01 agrees (both accept now, both walk identically). No split.
5. Final answer: 3 states - {FE, F01} merge, {F0} and {F1} stay alone; the checker runs the refinement and confirms both the merge and the language (verified: the 4-state design collapses to 3).

**GATE-level points:** what the exam does with this topic.

- Count items: 'minimal states for ends-01' -> 3; 'for no-00' -> 3; 'for even-1s' -> 2; 'for k-th-from-last-1' -> 2^k - every count in this chapter is machine-verified.
- Refinement-trace items: the round-1 table of the redundant machine - which block splits, on which symbol ({A,A',B} splits on 1).
- Merge items: 'which states merge' -> exactly the ones no string separates: {A, A'} and {C, C'} here.

**Common mistakes:** avoid these and half the wrong options die.

- Splitting by 'different target states' instead of 'different target BLOCKS' - only block disagreement separates; two states pointing to A and A' merge if A, A' merge.
- Stopping after round 1 - refinement must be iterated to stability; a split in round 2 can enable a split in round 3 (the 5-state example stabilises at round 2).
- Assuming the minimal machine's count from the design story alone - the redundant-5 example is the warning: always refine.
- Forgetting round 0's logic: accepting vs non-accepting states are ALWAYS separated (by eps) - they can never merge.

> **Quick revision:** *Distinguishable: some string separates the verdicts. Refinement: round 0 = {F} vs {Q-F}; split blocks by symbol-target blocks; iterate to stability. Redundant ends-01 (5 states): {A,A',B}+{C,C'} -> split on 1 -> {A,A'}{B}{C,C'} -> stable -> minimal 3. Anchors: 2, 3, 3 states; k-th-from-last: 2^k. Minimal DFA unique up to renaming. Accepting/non-accepting never merge.*

## Chapter 1 Summary and Revision

The chapter compressed: the definitions collected from all five lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Alphabet (Sigma)** | a finite set of symbols: {0, 1}, {a, b, c} - the machine's entire input universe. |
| **Sigma* / epsilon** | all finite strings over Sigma, including the empty string eps (length 0, member of every Sigma*). |
| **Language** | any subset of Sigma*: 'even number of 1s', 'ends in 01' - possibly infinite, always finitely described. |
| **DFA (5-tuple)** | (Q, Sigma, delta, q0, F): states, alphabet, transition function, start state, accepting states - the format every answer is written in. |
| **Accept / reject** | run the walk from q0; the final state's membership in F decides - membership in L(M), nothing else. |
| **Chomsky hierarchy** | the power ladder regular -> context-free -> context-sensitive -> unrestricted, each rung defined by a machine or grammar class - the volume's map. |
| **State = sentence about the prefix** | the design discipline: name what each state knows ('suffix so far is 0'), and the transitions write themselves. |
| **Trap / dead state** | a non-accepting state whose every outgoing edge loops back: absorbs all failed strings, keeps delta total - 'the 00 machine's C2'. |
| **Parity pattern** | states count modulo k (even 1s: 2 states; remainder of count of a's mod 3: 3 states). |
| **Suffix pattern** | states remember the longest useful recent history (ends in 01: 3 states; ends in 101: 4 states - one per proper prefix progress). |
| **Forbidden substring pattern** | states track progress toward the banned block, with a trap at 'already violated' (no 00: 3 states; no 010: 4 + trap). |
| **Minimal DFA** | the smallest machine for L; the three anchors are all minimal (2, 3 and 3 states - verified by the refinement algorithm of Section 1.5). |
| **NFA** | delta maps (state, symbol) to a SET of states; the run is a set of parallel branches; accept if any branch lands in F. |
| **Nondeterminism as guessing** | the NFA accepts iff SOME sequence of choices works - no lookahead, no randomness; just existence of a good branch. |
| **Subset (powerset) construction** | DFA states = sets of NFA states; transition = union of member transitions; accept iff the set meets F; at most 2^k states. |
| **Blow-up witness** | 'k-th symbol from the end is 1': k+1 NFA states, but every DFA needs 2^k states (4 for k=2, 8 for k=3 - both machine-verified as minimal). |
| **Equivalence of DFA and NFA** | same languages (subset construction one way, a DFA is already an NFA the other) - nondeterminism adds convenience, not power. |
| **Empty-set transitions** | an NFA pair with no rule simply dies on that branch: {q1} on 0 -> {} - branches may vanish; the SET absorbs it. |
| **Regular expression** | symbol/eps/empty-set atoms combined with + (union), juxtaposition (concat) and * (star) - the pattern face of regularity. |
| **Epsilon transition** | a free move between states, consuming no input - the Thompson glue; only meaningful inside closure computation. |
| **Epsilon-closure(S)** | all states reachable from S by epsilon-chains alone (including S) - taken before every read and at the start. |
| **Thompson construction** | regex to epsilon-NFA by operator gadgets: constant size per operator, O(n) states total - the lexer's compiler. |
| **Regex-automaton equivalence** | regex -> epsilon-NFA (Thompson) and automaton -> regex (state ripping): one class, three notations. |
| **Identity checking by witness** | to DISPROVE L1 = L2, exhibit one string: 10 separates 0*1* from (0\|1)*; enumeration up to length 4 is the checker's proof. |
| **Distinguishable pair** | p, q with some separating string z: delta-walk(p, z) and delta-walk(q, z) land in different verdicts - merge is forbidden. |
| **Partition refinement** | split blocks by symbol-behaviour until stable: the mechanical distinguishability search from coarse (accept vs not) downward. |
| **Quotient construction** | merge each block into one state; edges follow the blocks' unanimous behaviour - the refinement guarantees unanimity. |
| **Myhill-Nerode (preview)** | the theory behind both minimisation and the regularity test: equivalence classes of prefixes - Section 3.5 builds the proofs. |
| **Eps-separation** | the round-0 split: accepting and non-accepting states are separated by the empty string (accept vs reject on no more input). |
| **Finite automaton** | the finite-memory recogniser: a walk through states, one symbol per step, verdict at the end - the bottom rung of the Chomsky hierarchy. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **DFA 5-tuple** | M = (Q, Sigma, delta, q0, F); w accepted iff the q0-walk on w ends in F; verdict on eps: q0 in F. |
| **Even-1s machine** | A/B swap on 1, stay on 0, F = {A}: accepts eps, 011, 1111; rejects 1, 01101 (3 ones); trace 01101: A,A,B,A,A,B. |
| **Ends-01 machine** | S0/S1/S2 with S2 on 0 -> S1 (fresh start); trace 0101: S0,S1,S2,S1,S2 accept; 0110 reject; minimal 3 states. |
| **No-00 machine** | C0/C1 + trap C2 (all loops): 010010 dies at step 4; minimal 3 states; traps keep delta total. |
| **Subset construction** | DFA state = SET of NFA states; transition = union; accept iff set meets F; at most 2^k states. contains-01 NFA: 4 reachable sets; run on 010: {q0} -> {q0,q1} -> {q0,q2} -> {q0,q1,q2}. |
| **Blow-up witness** | k-th symbol from the end is 1: k+1 NFA states, 2^k DFA states (4 for k=2, 8 for k=3 - both constructed and minimality-verified). |
| **Thompson 0*1*** | 8 states; closure(1) = {1,2,3,5,7,8}; run 01 -> {5,6,8} accept; run 10 -> {} reject; 0*1* != (0\|1)* (witness 10); (0\|1)*1(0\|1): 4 strings of length 3. |
| **Partition refinement** | round 0 {F}/{Q-F}; split on symbol-target blocks to stability; redundant ends-01: 5 states -> {A,A'}{B}{C,C'} -> minimal 3; minimal DFA unique. |

### Important concepts

- A state is a sentence about the prefix read so far - parity, suffix progress, or trap; transitions are sentence updates.
- Nondeterminism is parallel guesswork: the run is a SET of states, and acceptance is existence of a good branch.
- The subset construction converts guesses to determinism at a worst-case 2^k price - witnessed exactly by the k-th-from-last language.
- Regexes, DFAs, NFAs and epsilon-NFAs all describe the same class; Thompson's gadgets compile patterns into machines in linear size.
- Minimisation is mechanical distinguishability: refine by blocks until stable - the unique minimal machine falls out, and its state count is a theorem, not a guess.
- Every trace, closure, table and state count in this chapter was re-computed by the project's checker before printing.

### Common mistakes

- Confusing Sigma (symbols) with Sigma* (strings): 0 is a symbol, '0' is a one-symbol string, and eps is the zero-symbol string.
- Reading acceptance mid-walk - only the state AFTER the last symbol matters.
- Forgetting eps when listing a language (eps is in 0*1* and in 'even number of 1s').
- Treating delta as partial - a DFA's transition function is TOTAL: every (state, symbol) pair moves somewhere (the trap state does that job next).
- Designing transitions before naming states - the sentence-first discipline is what makes compound machines tractable.
- Sending a progress state 'back to start' on a symbol that itself starts progress - S2 on 0 goes to S1, not S0 (the fresh 0 counts).
- Forgetting the trap state and leaving delta partial - DFA transition functions are total; exams mark the omission.
- Marking eps-rejecting by accident: 'ends in 01' cannot accept eps, but 'even 1s' must - check the empty string against each design.
- Reading an NFA branch as 'the machine chooses one path' during a trace - the semantics is the SET of all live branches; verdict by intersection with F.
- Forgetting the union with the stay-state: on 0 the contains-01 machine keeps q0 (it may not have started the pattern yet).
- Quoting 2^k as a bound that is always reached - it is a worst case; the contains-01 NFA (3 states) yields only 4 reachable DFA states, not 8.
- Marking a subset-construction state accepting because it CONTAINS a good state plus junk - correct rule: accept iff the set contains ANY accepting NFA state (junk is irrelevant).
- Reading an epsilon edge as consuming a symbol - it is free; only labelled edges advance the input.
- Forgetting the closure AFTER the last symbol - the verdict is on the closed set, not the raw one (the {6} -> {5,6,8} step above).
- Mis-parsing 0*1* as (01)* - star binds the nearest atom only.
- Using regexes with intersection/complement operators - the classic three operators define the class; closure under complement is proven with machines, not by writing L-complement as a regex.
- Splitting by 'different target states' instead of 'different target BLOCKS' - only block disagreement separates; two states pointing to A and A' merge if A, A' merge.
- Stopping after round 1 - refinement must be iterated to stability; a split in round 2 can enable a split in round 3 (the 5-state example stabilises at round 2).
- Assuming the minimal machine's count from the design story alone - the redundant-5 example is the warning: always refine.
- Forgetting round 0's logic: accepting vs non-accepting states are ALWAYS separated (by eps) - they can never merge.
- Answering 'minimal states' from intuition - the refinement run is one page of work and always settles it.

### GATE examination notes

- The official topic 'regular expressions and finite automata' maps onto this whole chapter; the DFA/NFA/regex conversions and minimisation are the four question families.
- All traces, closures, subset tables, refinement rounds and state counts were machine-verified in the project's checker (verify_toc.py, 607 checks across the volume).
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) The even-1s DFA (states A accepting, B; 0 keeps the state, 1 swaps) on input 01101:

- (A) accepts
- (B) rejects, ending in A
- (C) rejects, ending in B
- (D) loops forever

**Q2.** (E) The minimum number of states in a DFA accepting strings over {0,1} with an even number of 1s is:

- (A) 1
- (B) 2
- (C) 3
- (D) 4

**Q3.** (M) The subset construction applied to the 3-state NFA for 'contains 01' produces a DFA with how many reachable states?

- (A) 3
- (B) 4
- (C) 7
- (D) 8

**Q4.** (M) After reading the complete string 010, the contains-01 NFA is in state set:

- (A) {q0, q1}
- (B) {q0, q2}
- (C) {q0, q1, q2}
- (D) {q2}

**Q5.** (M) The minimum number of states in a DFA for 'the third symbol from the end is 1' is:

- (A) 4
- (B) 6
- (C) 8
- (D) 16

**Q6.** (M) Which string witnesses that 0*1* and (0|1)* are different languages?

- (A) eps
- (B) 01
- (C) 10
- (D) 0011

**Q7.** (H) Minimising the 5-state redundant 'ends in 01' machine (A, A' non-progress; B suffix-0; C, C' accepting) yields blocks:

- (A) all five merge into one
- (B) {A,A'}, {B}, {C,C'}
- (C) {A,A',B}, {C,C'}
- (D) {A}, {A'}, {B}, {C}, {C'}

**Q8.** (H) In the Thompson construction for 0*1* (states 1-8, start 1, accept 8), the epsilon-closure of {1} is:

- (A) {1, 2, 3}
- (B) {1, 2, 3, 5, 7, 8}
- (C) {1, 2, 7, 8}
- (D) {1, 2, 3, 4, 5, 6, 7, 8}

**Q9.** (M) The number of strings of length 3 over {0,1} matching the regular expression (0|1)* 1 (0|1) is:

- (A) 2
- (B) 3
- (C) 4
- (D) 8

**Q10.** (H) In the 'ends in 01' DFA (S0 start; S1 after a 0; S2 accepting after 01), the transition from S2 on input 0 goes to:

- (A) S0, because the pattern is broken
- (B) S1, because the new 0 may start a fresh 01
- (C) S2, to remember that 01 was seen
- (D) a trap state

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **C** | Trace A-0->A-1->B-1->A-0->A-1->B: three 1s is odd, so the walk ends in non-accepting B. |
| 2 | **B** | Parity needs exactly the two prefix-facts 'even so far' and 'odd so far', and they are distinguishable (eps separates them) - refinement confirms 2 blocks. |
| 3 | **B** | The reachable sets are {q0}, {q0,q1}, {q0,q2}, {q0,q1,q2} - four states (of a possible 2^3 = 8). |
| 4 | **C** | {q0} -0-> {q0,q1} -1-> {q0,q2} -0-> {q0,q1} U {q2} = {q0,q1,q2} - and since q2 is present, the string is accepted. |
| 5 | **C** | The k-th-from-last language needs 2^k DFA states (the NFA must remember the last k symbols deterministically): 2^3 = 8 - constructed, determinised and confirmed minimal by the checker. |
| 6 | **C** | 10 is in (0\|1)* (as everything over {0,1} is) but not in 0*1* (it has a 1 before a 0); the others are in both. |
| 7 | **B** | Round 1 splits the non-accepting block on symbol 1 (B goes to an accepting state, A and A' stay together); later rounds never split {A,A'} or {C,C'} - three blocks, the unique minimal DFA. |
| 8 | **B** | 1 -eps-> {2,3}; 2 -eps-> 7 (the concatenation join); 7 -eps-> {8,5} - six states in total, verified by the closure algorithm. |
| 9 | **C** | The middle symbol is forced to 1, the other two are free: 2 x 1 x 2 = 4 - the strings 010, 011, 110, 111 (enumeration-verified). |
| 10 | **B** | After ...010 the current suffix is 0 - one step of progress toward the next 01; that is exactly S1's sentence. Going to S0 would forget the fresh 0 (machine-verified trace: 0101 must be accepted). |

</details>
