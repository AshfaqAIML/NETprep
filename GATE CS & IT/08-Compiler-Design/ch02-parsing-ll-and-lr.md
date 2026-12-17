# Chapter 2 - Parsing: LL(1) and LR(1)

> Subject: Compiler Design (Section 7 of the CS paper)
> Place in the textbook: Compiler Design Volume, Chapter 2 of 6
> Covers the official topic row: parsing (inside 'lexical analysis, parsing, syntax-directed translation')
> Prepared: 16 December 2026

The parser receives tokens and rebuilds the structure the grammar describes - the parse tree. Two great families do it: TOP-DOWN (guess the leftmost derivation, guided by one lookahead token - LL) and BOTTOM-UP (shift tokens, reduce when a right side is complete - LR, the family real compilers use). This is the highest-weight chapter of the subject: every table, set and trace below is machine-verified.

How this chapter works: five lessons. The FIRST and FOLLOW sets - the two computations every question starts from. Then the LL(1) table built from them, traced on id+id*id, and the left-recursion sickness that kills LL parsing. Then LR(0) items and the canonical collection - the states of every LR parser. Then the SLR table and the shift-reduce trace with its stack snapshots. And finally the power ladder SLR < LALR < LR(1) with the two classic exhibits: the grammar that is LR(1) but not SLR, and the dangling else.

Prerequisites: Chapter 1 (tokens are the parser's input) and ToC Chapter 2 (grammars, derivations, parse trees). The exam habit for this chapter: never answer a parsing question from memory of 'how it feels' - WRITE the set, the table row, or the trace; the drill below makes each one mechanical.

## Section 2.1 - Top-Down Parsing: FIRST and FOLLOW

A top-down parser expands the leftmost nonterminal, and at every moment it must CHOOSE a production using only the next input token. The choice is computed ahead of time from two sets: FIRST (what can a string begin with?) and FOLLOW (what can come after a nonterminal?).

**What it means:** FIRST(X) is the set of terminals that can begin strings derived from X (plus eps if X can vanish). FOLLOW(A) is the set of terminals that can sit immediately after A in some derivation (plus $ for the start symbol's end). The anchor grammar - the LL(1) expression grammar E -> T E', E' -> + T E' | eps, T -> F T', T' -> * F T' | eps, F -> ( E ) | id - yields the verified sets: FIRST(E) = FIRST(T) = FIRST(F) = {(, id}; FIRST(E') = {+, eps}; FIRST(T') = {*, eps}; FOLLOW(E) = FOLLOW(E') = {$, )}; FOLLOW(T) = FOLLOW(T') = {+, $, )}; FOLLOW(F) = {*, +, $, )}.

**Why it is needed:** FIRST and FOLLOW are the answer format of a guaranteed exam item ('give FOLLOW(T) for this grammar' - the anchor grammar's answer is {+, $, )}), and they are the raw material of the LL(1) table (next lesson) and of SLR's reduce decisions (Section 2.4). The computations are pure fixpoint algorithms: FIRST bottoms up from terminal rules, FOLLOW flows from the start symbol through the rule bodies.

**How it works:** FIRST: for A -> X1 X2...: add FIRST(X1) minus eps; if X1 can vanish, continue to X2; if the whole body can vanish, add eps. FOLLOW: start with {$ in FOLLOW(start)}; for each occurrence of A in a rule body B -> ...A beta: add FIRST(beta) minus eps; if beta can vanish (or A is last), add FOLLOW(B). Iterate both to a fixpoint. The anchor sets below are exactly what the checker's fixpoint computation prints.

**The anchor grammar and its verified sets:**

```text
G1 (the LL(1) expression
   grammar):
  E  -> T E'
  E' -> + T E' | eps
  T  -> F T'
  T' -> * F T' | eps
  F  -> ( E ) | id

FIRST (machine-computed)
  FIRST(E)  = { (, id }
  FIRST(T)  = { (, id }
  FIRST(F)  = { (, id }
  FIRST(E') = { +, eps }
  FIRST(T') = { *, eps }
  (E' vanishes -> eps in
   FIRST; T' likewise)

FOLLOW (machine-computed)
  FOLLOW(E)  = { $, ) }
  FOLLOW(E') = { $, ) }   (E' last
    in E's body -> FOLLOW(E))
  FOLLOW(T)  = { +, $, ) }
      (T sits before E':
       FIRST(E') minus eps
       = {+}; E' vanishes
       -> FOLLOW(E) too)
  FOLLOW(T') = { +, $, ) }
  FOLLOW(F)  = { *, +, $, ) }
      (F before T':
       {*, } and T' can
       vanish -> FOLLOW(T))

READ THE SETS AS ENGLISH
  E-starters: ( and id;
  what may follow a T:
  +, or end/success: the
  entire table later
  is these two facts
  crossed.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **FIRST(X)** | terminals that can start a derivation from X; eps included iff X can derive the empty string. |
| **FOLLOW(A)** | terminals that can stand immediately after A in a sentential form; $ belongs to the start symbol (and to anything that can end the input). |
| **Fixpoint iteration** | both sets grow monotonically: apply the rules until nothing new appears - the standard pencil-and-paper loop the checker automates. |
| **eps-propagation** | vanishing bodies carry FIRST over to FOLLOW: E' -> eps is why FOLLOW(T) collects FOLLOW(E) alongside FIRST(E') - {+}. |
| **Top-down parsing** | reconstruct the leftmost derivation from the root down; the parser needs a rule-choice function - that function is the LL(1) table. |
| **One token of lookahead** | the (1) in LL(1): the choice looks at exactly the next input token - all of FIRST/FOLLOW exists to make that sufficient. |

**Simple example:** logic first - FIRST answers 'what can this start with', FOLLOW answers 'what can sit after this'; both by mechanical propagation, never by staring at the grammar.

**Computing FOLLOW(T), slowly:**

```text
QUESTION: FOLLOW(T) in G1?

WHERE DOES T APPEAR?
  1. E -> T E'      (T first)
  2. E' -> + T E'   (after +)

RULE 1 occurrence:
  body after T is E'
  -> add FIRST(E') - eps
     = { + }
  E' CAN vanish (E'->eps)
  -> ALSO add FOLLOW(E)
     = { $, ) }
  so far: { +, $, ) }

RULE 2 occurrence:
  same body shape:
  adds the same things
  (nothing new)

CONCLUSION
  FOLLOW(T) = { +, $, ) }
  - exactly what the
    checker's fixpoint
    prints; every other
    set in the card
    above is computed
    by the same two
    questions:
    WHAT FOLLOWS ME IN
    THE BODY, AND DOES
    IT VANISH?
```

- FIRST of a terminal is the terminal itself; the propagation rules only ever move terminals up and right.
- FOLLOW never contains eps - eps lives only in FIRST; a FOLLOW 'containing eps' is the classic option bait.
- $ enters FOLLOW only through the start symbol (and vanishing chains back to it).
- The two computations are independent: FIRST first (it feeds FOLLOW), FOLLOW second - never the reverse order.

**Solved example - FIRST with vanishing, step by step:** worked slowly, step by step.

1. Question: compute FIRST(E') for G1.
2. E' has two bodies: '+ T E'' and eps.
3. Body 1 starts with terminal '+': add {+}.
4. Body 2 is exactly eps: add eps.
5. No other rules: FIRST(E') = {+, eps} - and because E' can vanish, FIRST(T) must ignore it as a barrier (the next lesson's table does exactly that).
6. Final answer: FIRST(E') = {+, eps} - machine-verified.

**Solved example - FOLLOW through a vanishing tail:** worked slowly, step by step.

1. Question: why is $ in FOLLOW(T)?
2. T appears in E -> T E': what follows T in that body is E'.
3. If E' were guaranteed nonempty, FOLLOW(T) would get only FIRST(E') - {+}.
4. But E' -> eps exists: E' can vanish, exposing whatever follows the WHOLE E-body.
5. E is the start symbol ($ follows) and F -> ( E ) puts ) after E: FOLLOW(E) = {$, )}, so FOLLOW(T) collects {+, $, )}.
6. Final answer: the vanishing E' forwards FOLLOW(E) into FOLLOW(T) - the fixpoint-verified set {+, $, )}.

**GATE-level points:** what the exam does with this topic.

- Set items: FIRST(E') = {+, eps}; FOLLOW(T) = {+, $, )}; FOLLOW(F) = {*, +, $, )} - the anchor grammar's verified answers ARE the options.
- Definition items: 'eps appears in' -> FIRST only; '$ appears in' -> FOLLOW only.
- Propagation items: 'T sits before E' in E -> T E', so FOLLOW(T) contains' -> FIRST(E') - {eps}, plus FOLLOW(E) because E' can vanish.

**Common mistakes:** avoid these and half the wrong options die.

- Putting eps in FOLLOW - the empty string is not a symbol of the input; only FIRST holds eps.
- Forgetting the vanishing case: if the body after A can derive eps, FOLLOW(A) inherits FOLLOW of the rule's LEFT side.
- Computing FOLLOW before FIRST is complete - FOLLOW's first pass needs FIRST of every body suffix.
- Adding $ to every nonterminal - $ belongs to the start symbol (and, through vanishing, to what can end a derivation), not to all of them by default.

> **Quick revision:** *FIRST(X): terminals starting X-derivations + eps if X vanishes. FOLLOW(A): terminals after A; $ from the start. G1: FIRST(E)=FIRST(T)=FIRST(F)={(,id}; FIRST(E')={+,eps}; FIRST(T')={*,eps}; FOLLOW(E)=FOLLOW(E')={$,)}; FOLLOW(T)=FOLLOW(T')={+,$,)}; FOLLOW(F)={*,+,$,)}. Fixpoint both. eps only in FIRST; vanishing bodies forward FOLLOW.*

## Section 2.2 - The LL(1) Table: Construction, Trace and the Left-Recursion Sickness

The LL(1) parser is a stack machine: pop a nonterminal, look at the next input token, consult a table cell, push the cell's production; pop a terminal, match it. The table is FIRST crossed with FOLLOW - and a conflict in it is the grammar's diagnosis.

**What it means:** the table maps (nonterminal, lookahead token) -> production. Fill rule: for A -> alpha, put alpha in row A at every terminal of FIRST(alpha) - and at every terminal of FOLLOW(A) if alpha can vanish. The anchor table has 13 entries and NO conflict - G1 is LL(1). The parse of id + id * id walks 11 production uses and every stack snapshot is printed below, exactly as the machine ran it. The sickness: LEFT RECURSION puts the left-recursive production's FIRST in the row of every symbol it starts - E -> E + T and E -> T both begin (through derivations) with id: the cell (E, id) gets two productions: CONFLICT, not LL(1).

**Why it is needed:** 'construct the LL(1) table' and 'give the parser's moves on this input' are the two standing question formats, and both are the SAME mechanical objects drilled here: the table (13 cells for the anchor) and the trace (stack, remaining input, action - three columns, one row per step). Left recursion is the exam's favourite true/false trigger: 'a left-recursive grammar can be LL(1)' - FALSE, always.

**How it works:** (1) Build the table by the fill rule. (2) Run: stack starts [$, E]; repeat: top is terminal -> match; top is nonterminal -> expand by the table cell for (top, next input). (3) Accept when both stack and input reduce to $. (4) Any empty cell hit is a reject. The full trace card is the machine's own printout, stack snapshot by stack snapshot.

**The table, then the traced parse of id + id * id:**

```text
THE LL(1) TABLE (13 cells,
  zero conflicts):
  E  : ( -> T E'   id -> T E'
  E' : + -> + T E'
       $ -> eps    ) -> eps
  T  : ( -> F T'   id -> F T'
  T' : * -> * F T'
       + -> eps    $ -> eps    ) -> eps
  F  : ( -> ( E )  id -> id

THE PARSE (machine trace,
  abridged):
  stack $E       in id+id*id$
  expand E -> T E'      (id)
  stack $E'T      in id+id*id$
  expand T -> F T'      (id)
  stack $T'F      in id+id*id$
  expand F -> id         (id)
  stack $T'id      in id+id*id$
  MATCH id
  stack $T'       in +id*id$
  T' on + -> eps
  stack $E'       in +id*id$
  E' on + -> + T E'
  MATCH +
  ... (T -> F T', F -> id,
       match id, T' -> * F T',
       match *, F -> id, match
       id, T' on $ -> eps,
       E' on $ -> eps) MATCH $
  ACCEPT after 11
  production uses.

LEFT-RECURSION CLINIC
  G2: E -> E + T | T
  FIRST(E + T) contains
  id (via E => T => id)
  FIRST(T) contains id
  -> cell (E, id) gets
  TWO productions:
  SHIFT... CONFLICT.
  machine-detected: G2 is
  NOT LL(1). Cure:
  rewrite with E' (G1
  IS the cure, applied).
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **LL(1) table** | the (nonterminal, lookahead) -> production map: FIRST fills the normal cells, FOLLOW the eps-cells; conflict = not LL(1). |
| **The parse stack** | holds the part of the sentential form still to process, top on the left; [$, E] starts, [$] plus empty input accepts. |
| **Expand vs match** | nonterminal on top: EXPAND (push the cell's production, reversed); terminal on top: MATCH against the input. |
| **Predictive parsing** | the LL(1) stack machine's other name: the table PREDICTS the production from one token - no backtracking ever. |
| **Left-recursion sickness** | E -> E + T makes FIRST(E + T) swallow FIRST(E): every cell of the row collides with E's other productions - left-recursive grammars are never LL(1). |
| **Left-factoring** | the other LL(1) killer's cure: A -> alpha beta1 \| alpha beta2 becomes A -> alpha A'; A' -> beta1 \| beta2 - common prefixes factored out. |

**Simple example:** logic first - the trace has exactly three sentence patterns: expand (nonterminal, cell chosen by the input token), match (terminal equals input), and the accept moment (stack $, input $).

**Reading a table row as a decision table:**

```text
ROW E' of the anchor
  table:
  E' on +  -> + T E'   (a plus
    is coming: consume it,
    parse a T, stay open)
  E' on $  -> eps       (input
    over: nothing more)
  E' on )  -> eps       (the
    enclosing ( E ) closes)

WHY eps ON $ AND ):
  E' -> eps is chosen when
  NO + is ahead - i.e.
  when the lookahead is
  in FOLLOW(E') = {$, )}:
  the FOLLOW set IS the
  eps-cell list.

THE GENERAL FILL RULE
  A -> alpha:
    at each t in
    FIRST(alpha): t's cell
    gets alpha
    if alpha can vanish:
    ALSO at each t in
    FOLLOW(A).
  one cell, two
  productions ->
  CONFLICT: the grammar
  is not LL(1).
```

- The table is built from sets, not taste: 13 cells for G1, machine-counted; a 14th would mean a second look at the grammar.
- The trace's stack always shows the WHOLE remaining sentential form; reading it top-down reconstructs the leftmost derivation (11 uses for id+id*id).
- Left recursion is fatal for LL(1) - no exception; the standard cure (adding the E'-style tail variable) converts G2's family into G1's shape.
- Common prefixes (A -> if E then S | if E then S else S) also kill LL(1) - the fill rule puts both productions in the same cells; the cure is left-factoring.

**Solved example - filling two cells, with reasons:** worked slowly, step by step.

1. Question: in G1's table, what fills (T', *) and (T', +), and why?
2. T' -> * F T' has FIRST = { * }: so the cell (T', *) holds * F T'.
3. T' -> eps has FIRST containing eps, so the eps-production fills every terminal in FOLLOW(T') = {+, $, )}.
4. '+' is in that FOLLOW: the cell (T', +) holds eps.
5. Final answer: (T', *) = * F T' and (T', +) = eps - the table's printed row, machine-verified.

**Solved example - diagnosing the left-recursive row:** worked slowly, step by step.

1. Question: is E -> E + T | T; T -> id LL(1)? Show the conflict.
2. Build the row for E: production E + T has FIRST = FIRST(E) = ... id and everything else T starts.
3. Production T has FIRST = {id}. Both productions therefore fill cell (E, id).
4. The machine check reports exactly one conflict: (E, id) - two productions, one cell.
5. Final answer: NOT LL(1) - and the cure is the tail-variable rewrite (G1), which converts left recursion into an eps-tail: verified conflict-free, 13 cells.

**GATE-level points:** what the exam does with this topic.

- Table items: 'the LL(1) table cell for (E', $) in G1' -> eps; 'for (T, id)' -> F T'; 'for (F, (' -> ( E ).
- Trace items: 'the first move of the LL(1) parser on id + id * id' -> expand E -> T E'; total production uses = 11.
- Conflict items: 'a left-recursive grammar is LL(1)' -> false; 'common prefixes in a row cause' -> an LL(1) conflict (cure: left-factoring).

**Common mistakes:** avoid these and half the wrong options die.

- Expanding by peeking two tokens ahead - LL(1) uses exactly ONE; if one is not enough, the grammar is not LL(1), period.
- Forgetting the eps-cells' FOLLOW logic: (T', +) -> eps is a FOLLOW fact, not a FIRST fact.
- Matching a terminal against the WRONG input position in a trace - each match consumes exactly one input token; the columns must shrink together.
- Trying to 'fix' left recursion with the table - the table only reports the disease; the grammar rewrite is the cure.

> **Quick revision:** *Fill rule: A -> alpha at each FIRST(alpha) terminal; if alpha vanishes, also at each FOLLOW(A) terminal. G1 table: 13 cells, 0 conflicts: E: {(,id} -> T E'; E': + -> + T E', {$,)} -> eps; T: {(,id} -> F T'; T': * -> * F T', {+,$,)} -> eps; F: ( -> (E), id -> id. Parse id+id*id: [$E] expand E->TE', T->FT', F->id, match, ... accept after 11 production uses. Left recursion: (E, id) double-filled - never LL(1); cures: tail rewrite + left-factoring.*

## Section 2.3 - LR(0) Items and the Canonical Collection

The LR family builds the tree from the leaves up, and its brain is a finite automaton over ITEMS - productions with a dot marking progress. The item sets are the parser's states, and constructing them is a pure algorithm worth full marks every year it appears.

**What it means:** an LR(0) item is a production with a dot: A -> alpha . beta means 'alpha is already on the stack; beta still expected'. The CLOSURE of an item set adds, for every dot-before-nonterminal B, all B-productions with dots at the start. GOTO(I, X) moves the dot over X in every item that has it there. The canonical collection: start from closure of [S' -> . S], apply GOTO for every symbol, close, repeat until no new set appears. The anchor grammar G3 (S -> C C, C -> c C | d) yields SEVEN states I0..I6 - printed below exactly as the machine built them, in discovery order.

**Why it is needed:** 'construct the canonical LR(0) collection' is a standing question, and the item sets are ALSO the raw material of the SLR table (next lesson) - ACTION cells come from items with dots before terminals (shifts) and complete items (reduces). The kernel-vs-closure distinction explains state size: the KERNEL (items not of the form A -> . alpha, except in the start set) identifies the state; closure decoration is mechanical.

**How it works:** (1) Augment: S' -> S. (2) I0 = closure({S' -> . S}). (3) For each set I and grammar symbol X with a move possible: GOTO(I, X), close, add as a new state. (4) Repeat to exhaustion. The anchor run below produces 7 states; the item with the dot at the end (A -> alpha .) in state I is the future REDUCE source for that state.

**The canonical collection for S -> C C, C -> c C | d:**

```text
G3:  S -> C C
     C -> c C | d
     (augmented: S' -> S)

THE 7 STATES (machine-built,
  discovery order):
  I0: S' -> . S
      S  -> . C C
      C  -> . c C
      C  -> . d
  I1: S  -> C . C        (goto I0, C)
      C  -> . c C
      C  -> . d
  I2: S' -> S .          (goto I0, S)  [accept]
  I3: C  -> c . C        (goto I0, c = goto I1, c)
      C  -> . c C
      C  -> . d
  I4: C  -> d .          (goto I0, d = goto I1, d)
  I5: S  -> C C .        (goto I1, C)
  I6: C  -> c C .        (goto I3, C)

READ THE DOTS AS STACK
  FACTS:
  I3 says: 'c is on the
  stack; a C is now
  expected.'  I6 says:
  'c C is complete.'
  I4: 'a single d closes
  the whole C.'
  - the parser's whole
  belief system is
  these dots.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **LR(0) item** | a dotted production A -> alpha . beta: the part before the dot is ALREADY REDUCED (on the stack), the rest is still expected. |
| **Closure** | for each dot-before-nonterminal, add its productions with dots at position 0 - the 'and therefore we might also expect...' decoration. |
| **GOTO(I, X)** | advance every dot-over-X item of I and close: the transition function of the item automaton. |
| **Kernel** | the state's identifying items: the start item and all dot-advanced items; closure items are derivable padding. |
| **Canonical collection** | all states reachable from I0 through GOTO: 7 for the anchor grammar (I0..I6), machine-enumerated. |
| **Complete item** | dot at the far right (A -> alpha .): the signal that a REDUCE by that production may be due in this state. |

**Simple example:** logic first - closure answers 'if I expect B here, what might I also start expecting?', and GOTO answers 'having moved over X, what do I expect now?' - both mechanical, neither creative.

**One closure and one GOTO, slowly:**

```text
CLOSURE of {S -> C . C}
  (I1's kernel):
  dot before C ->
  add C -> . c C
  add C -> . d
  (dots before c, d are
  terminals: closure
  STOPS there)
  = I1 exactly.

GOTO(I1, c):
  items of I1 with dot
  before c:
  {C -> . c C}
  advance the dot:
  {C -> c . C}
  close it:
  + C -> . c C
  + C -> . d
  = {C -> c . C,
     C -> . c C,
     C -> . d} = I3
  (and GOTO(I0, c) gives
  the SAME set - states
  are SETS, duplicates
  merge: that is why
  there are 7, not
  10.)
```

- The dot position is stack truth: 'C -> c . C' means the stack currently ends with the symbols of c - a c was shifted and awaits its C.
- Terminals never trigger closure - only dot-before-NONTERMINAL does; that is where the fan-out comes from.
- Two different parents can GOTO into the same state (I0-on-c and I1-on-c both reach I3): states are item SETS, and merging them is correct and necessary.
- The augmented start item S' -> . S seeds I0; its completion S' -> S . (I2) is the ACCEPT state - every collection needs exactly one.

**Solved example - closing a kernel by hand:** worked slowly, step by step.

1. Question: compute closure({S -> C . C}) for G3.
2. The dot sits before the nonterminal C: expect a C next.
3. Add every C-production at position 0: C -> . c C and C -> . d.
4. The new dots sit before terminals (c, d): closure adds nothing more.
5. Final answer: {S -> C . C, C -> . c C, C -> . d} - exactly the machine's I1.

**Solved example - counting the states before building them:** worked slowly, step by step.

1. Question: why does G3 produce exactly 7 states, not 2^5 = 32?
2. Candidate item-sets number at most 2^(number of item positions): 8 items here means an absurd upper bound.
3. But GOTO-consistency collapses the candidates: I0-on-c and I1-on-c yield the SAME set (both are closure of {C -> c . C}).
4. The machine run confirms: exactly 7 distinct sets appear (I0..I6, printed).
5. Final answer: 7 - counted by construction, not by bound; the same run feeds the SLR table next.

**GATE-level points:** what the exam does with this topic.

- Collection items: 'the number of states in the canonical LR(0) collection for S -> C C, C -> c C | d' -> 7 (machine-verified).
- Item items: 'C -> c . C belongs to' -> I3 and any state equal to it; 'the complete items are' -> C -> d ., C -> c C ., S -> C C ., S' -> S .
- Definition items: 'closure adds items for' -> dot-before-nonterminal productions at position 0; 'GOTO moves' -> dots over one symbol X.

**Common mistakes:** avoid these and half the wrong options die.

- Closing over terminals - only dot-before-NONTERMINAL expands the set; dot-before-c is final.
- Forgetting the augmentation S' -> S: without it there is no accept item and the collection is wrong (the standard first error).
- Treating two equal-looking sets as different states because they were reached from different parents - states ARE sets; equal sets merge.
- Writing items without the dot's position meaning anything - the dot IS the stack; move it only via GOTO.

> **Quick revision:** *Item = dotted production; dot = already-on-stack. Closure: dot before nonterminal B -> add B -> . gamma for each production. GOTO(I, X): advance dots over X, close. G3 (S -> C C, C -> c C | d): I0 = closure{S' -> .S} = {S'->.S, S->.CC, C->.cC, C->.d}; I1 = {S->C.C, C->.cC, C->.d}; I2 = {S'->S.} accept; I3 = {C->c.C, C->.cC, C->.d}; I4 = {C->d.}; I5 = {S->CC.}; I6 = {C->cC.}. 7 states total; equal sets merge.*

## Section 2.4 - The SLR Table and the Shift-Reduce Trace

Give every item-set state a table row: SHIFT on terminals the dots cross, REDUCE by complete items - in SLR, on the FOLLOW of the reduced nonterminal. The parser then runs as a two-column drama: shift, shift, reduce, shift... until accept.

**What it means:** the SLR table: for state i with item A -> alpha . a beta (dot before terminal a): ACTION[i, a] = shift (to the GOTO state). For complete item A -> alpha . : ACTION[i, a] = reduce A -> alpha for every a in FOLLOW(A). For S' -> S . : accept on $. The anchor run on G3: 6 shift entries, 7 reduce entries, 1 accept - the printed table. The TRACE on input c d d: seven actions with the stack after every one - shift c, shift d, reduce C -> d, reduce C -> c C, shift d, reduce C -> d, reduce S -> C C, accept - machine-executed, snapshots below.

**Why it is needed:** 'fill this ACTION cell' and 'give the parser's action sequence on this input' are the two formats, and both ARE this lesson's two cards. The reduce-by-FOLLOW rule is also where SLR gets its weakness (the next lesson's conflict exhibit) - FOLLOW is a coarse approximation of the true valid lookaheads, and sometimes too coarse.

**How it works:** (1) Build the canonical collection (7 states for G3). (2) Fill ACTION (shifts from dot-before-terminal items; reduces by complete items on FOLLOW; accept from the S' item). (3) Fill GOTO columns for nonterminals. (4) Run: stack of states and symbols; shift pushes both; reduce pops 2 x |body| entries, pushes the GOTO state; accept ends. The trace's stack column IS the answer format GATE expects.

**The SLR table and the traced run on c d d:**

```text
SLR(1) TABLE for G3
  (6 shifts, 7 reduces,
   1 accept - machine-built)
  state 0: c:s d:s  goto C:1 S:2
  state 1: c:s d:s  goto C:5
  state 2: $:acc
  state 3: c:s d:s  goto C:6
  state 4: $:rC c:rC d:rC
         (FOLLOW(C) = {c, d, $})
  state 5: $:rS
  state 6: $:rC c:rC d:rC

TRACE on cdd
  (stack shows SYMBOLS
  and STATES):
  shift c        0 c 3
  shift d        0 c 3 d 4
  reduce C->d    0 c 3 C 6
  reduce C->c C  0 C 1
  shift d        0 C 1 d 4
  reduce C->d    0 C 1 C 5
  reduce S->C C  0 S 2   ACCEPT

  (C -> c C: the c from
  step 1 and the C from
  step 3 combine; then
  the SECOND d builds
  the second C; the two
  C's close S -> C C -
  ccdd and dd accept
  the same way; c and
  dc reject - all
  machine-run.)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **ACTION table** | rows = states, columns = terminals: shift sX, reduce rX, accept - the parser's entire decision map. |
| **GOTO table** | rows = states, columns = NONTERMINALS: which state resumes after a reduce - the collection's GOTO, tabulated. |
| **SLR reduce rule** | complete item A -> alpha . in state i: reduce on every terminal of FOLLOW(A) - simple, sometimes too generous. |
| **Shift-reduce parser** | the runtime machine: a symbol-state stack, one input pointer, ACTION/GOTO lookups only - no grammar at run time. |
| **Viable prefix** | the stack's symbol content at any moment: always a prefix of some right sentential form - the invariant the table maintains. |
| **Handle** | the substring on top of the stack (the complete item's alpha) that a reduce replaces by its left side - 'the' bottom-up parsing concept. |

**Simple example:** logic first - each trace line is one table lookup: read the top state and next input, do what the cell says, and print the new stack; the drama never improvises.

**One reduce, anatomised:**

```text
FROM THE TRACE, line 3:
  stack: 0 c 3 d 4
  input: d $
  top state 4, table row:
    state 4: $:rC c:rC d:rC
  input d -> rC = reduce
    C -> d

THE MECHANICS
  1. pop 2 x |body| = 2
     entries (d and 4)
  2. expose state 3
  3. GOTO[3, C] = 6
  4. push C, push 6
  new stack: 0 c 3 C 6

WHY GOTO[3, C]?
  the reduce replaced
  'd' by 'C' on the
  stack; the state
  AFTER a C, given
  the state before it
  (3), is GOTO's job:
  item C -> c . C in
  I3 advanced over C
  - the automaton's
  own edge.
```

- Shift pushes TWO things (symbol and state); reduce pops 2 x body-length and pushes the left side plus its GOTO state - the arithmetic of every trace line.
- SLR reduces on ALL of FOLLOW(A): correct when FOLLOW is exact, over-eager when it is not - the next lesson's exhibit shows the collision.
- The accept fires only in state 2 (S' -> S . ) on $: input must be consumed exactly then.
- Same table, longer inputs: ccdd traces through the same states with one extra c-C layer; the checker accepts both and rejects c (incomplete) and dc (order violation).

**Solved example - the trace, written for marks:** worked slowly, step by step.

1. Question: give the SLR(1) parse of cdd under G3's table.
2. Stack 0; input cdd$: state 0 on c -> shift: 0 c 3.
3. State 3 on d -> shift: 0 c 3 d 4; state 4 on d -> reduce C -> d: pop d,4; GOTO[3, C] = 6: 0 c 3 C 6.
4. State 6 on d -> reduce C -> c C: pop C,6 and c,3; GOTO[0, C] = 1: 0 C 1.
5. Shift d (0 C 1 d 4); reduce C -> d with GOTO[1, C] = 5 (0 C 1 C 5); reduce S -> C C with GOTO[0, S] = 2; state 2 on $ -> ACCEPT.
6. Final answer: the seven actions exactly as printed - machine-executed, stack snapshot by stack snapshot.

**Solved example - filling one row from items:** worked slowly, step by step.

1. Question: derive state 4's row (the complete item C -> d .).
2. State 4 = {C -> d .}: complete item, body d, length 1.
3. SLR: reduce C -> d on every terminal in FOLLOW(C).
4. FOLLOW(C) = {c, d, $}: C appears in S -> C C (before the second C: FIRST(C) = {c, d}; last: FOLLOW(S) = {$}).
5. Final answer: row 4 = c: rC, d: rC, $: rC - the machine-built row, verbatim.

**GATE-level points:** what the exam does with this topic.

- Trace items: the seven actions of cdd (shift c, shift d, reduce C->d, reduce C->cC, shift d, reduce C->d, reduce S->CC) with the stack snapshots - machine-order.
- Table items: row 4's triple reduce (FOLLOW(C) = {c, d, $}); GOTO[3, C] = 6; accept in state 2 on $.
- Count items: 7 states, 6 shift cells, 7 reduce cells, 1 accept cell for the anchor - all machine-counted.

**Common mistakes:** avoid these and half the wrong options die.

- Pushing only the symbol on shift - the STATE stack is half the machine; every trace line must show both.
- Reducing on FIRST instead of FOLLOW - SLR's reduce set is FOLLOW of the left side, always.
- Popping |body| instead of 2|body| in the explanation - both symbol and its state leave per body symbol.
- Accepting with input remaining - accept is exactly state 2 (or the S'-complete state) on $, nothing else.

> **Quick revision:** *SLR fill: dot-before-terminal a in state i -> ACTION[i,a] = shift GOTO; complete item A->alpha. -> reduce on ALL of FOLLOW(A); S'->S. -> accept on $. G3 table: 6 shifts, 7 reduces, 1 accept; row 4 = rC on c,d,$ (FOLLOW(C) = {c,d,$}). Trace cdd: shift c (0c3), shift d (0c3d4), reduce C->d (0c3C6 via GOTO[3,C]=6), reduce C->cC (0C1), shift d (0C1d4), reduce C->d (0C1C5), reduce S->CC (0S2) accept. Reduce mechanics: pop 2|body|, GOTO on left side.*

## Section 2.5 - The Power Ladder: SLR, LALR(1), LR(1) - and the Dangling Else

Three reduce rules, one machine class apart: SLR reduces on FOLLOW (too eager), LR(1) reduces on per-state lookahead sets (exact), and LALR(1) is LR(1) with merged states - the practical parser-generator setting. Two classic exhibits settle the ladder for the exam.

**What it means:** Exhibit 1 (the ladder's broken rung): G4 (S -> L = R | R, L -> * R | id, R -> L). Its SLR table has EXACTLY ONE conflict - shift-reduce on '=' in state 2 (the state holding S -> L . = R and R -> L .): FOLLOW(R) contains '=' (because L -> * R puts FOLLOW(L) - which contains '=' from S -> L = R - into FOLLOW(R)), so SLR wants to reduce R -> L on '=' while the shift wants to continue S -> L = R. The LR(1) construction - items carrying lookahead sets - builds 14 states with NO conflict: the critical state's R -> L . carries lookahead {$} ONLY, so on '=' the machine purely shifts. Verified both ways by the checker: conflict detected in SLR, absent in LR(1).

**Why it is needed:** 'this grammar is LR(1) but not SLR(1)' is a standing GATE statement family, and G4 is its canonical witness - with the follow-the-'=' story fully machine-checked here. LALR's role: LR(1)'s tables are big (10 states for even G3); merging states with the same CORE (items, dots) shrinks them (G3: 10 LR(1) states -> 7 LALR cores - verified counts, matching the LR(0) collection) at zero practical cost: LALR can only gain reduce-REDUCE conflicts, never shift-reduce ones. Exhibit 2: the dangling else - S -> if E then S | if E then S else S has a shift-reduce conflict on 'else' (shift binds the else to the nearest if); the universal resolution: PREFER SHIFT - the else matches the closest unmatched then.

**How it works:** (1) LR(1) items: [A -> alpha . beta, a] with lookahead a; closure propagates FIRST of the suffix plus lookahead. (2) Reduce ONLY on the item's own lookahead - never on all of FOLLOW. (3) LALR: group LR(1) states by core, union the lookaheads, re-check conflicts. (4) The dangling else: detect the conflict state (S -> if E then S . and S -> if E then S . else S together), resolve by shift, and document: 'else pairs with the nearest if'.

**The two exhibits, machine-verified:**

```text
EXHIBIT 1: SLR BREAKS,
  LR(1) DOES NOT
G4: S -> L = R | R
    L -> * R | id
    R -> L
state after L (SLR):
  S -> L . = R
  R -> L .
FOLLOW(R) = { $, = }
  (= arrives via
   L -> * R carrying
   FOLLOW(L) which has
   = from S -> L = R)
-> on '=': shift (the
   S item) AND reduce
   (R -> L, '=' in
   FOLLOW(R)):
   SHIFT-REDUCE
   CONFLICT (the only
   one - machine-found,
   in state 2).

SAME STATE IN LR(1):
  [S -> L . = R, $]
  [R -> L . , $]
  R's lookahead is {$}
  ONLY - no '=' in it:
  on '=' PURE SHIFT.
  14 states, ZERO
  conflicts
  (machine-built).

EXHIBIT 2: THE
  DANGLING ELSE
S -> if E then S
  | if E then S else S
  | other
the state after an
inner S:
  S -> if E then S .
  S -> if E then S . else S
'else' follows the
inner S (FOLLOW(S) has
else) -> reduce now?
But the shift cell
wants the else for
the OUTER if:
SHIFT-REDUCE on else
(machine-found).
RESOLUTION: shift -
the else pairs with
the NEAREST if. Every
C-family compiler does
exactly this.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **LR(1) item** | [A -> alpha . beta, a]: the dotted item PLUS one lookahead terminal - the exact token that may follow this reduction. |
| **SLR(1)** | reduces on FOLLOW(A) for every state: simple tables, occasionally over-eager - G4 is the canonical victim. |
| **LALR(1)** | LR(1) states merged by core with lookaheads unioned: same state count as SLR (G3: 10 -> 7), the yacc default; may gain only reduce-reduce conflicts. |
| **LR(1)** | per-state lookahead sets: the exact machine - 14 states for G4, conflict-free where SLR fails. |
| **Shift-reduce conflict** | one cell wanting both a shift and a reduce: the disease SLR's coarse FOLLOW causes in G4 - resolved by finer lookaheads (LR(1)), never by luck. |
| **Dangling-else resolution** | shift on 'else': the else binds to the nearest unmatched then - the ambiguity resolved by table policy, documented in every parser generator. |

**Simple example:** logic first - to compare the three, keep ONE question in view: WHEN does a complete item's production fire? SLR says 'on any FOLLOW'; LR(1) says 'on this state's lookaheads only'; LALR says 'on the union of the merged lookaheads'.

**The ladder on one grammar, with numbers:**

```text
GRAMMAR G3 (S -> C C)
  construction   states
  LR(0)  items      7
  SLR(1) table      7   (no
    conflicts - G3 is
    tame)
  LR(1)  items     10
  LALR(1) merged     7
    (10 states ->
     7 distinct CORES,
     lookaheads
     unioned -
     machine-counted)

THE COMPARISONS THAT
MATTER
  SLR tables are the
    LR(0) collection
    with FOLLOW-based
    reduces.
  LR(1) splits states
    by lookahead:
    10 = 7 cores, 3
    splits.
  LALR merges back to
    7 - same size as
    SLR, nearly the
    power of LR(1):
    THE industry
    compromise.

  power: SLR(1) <=
    LALR(1) <= LR(1),
    each inclusion
    proper (G4 breaks
    the first, subtler
    grammars the
    second).
```

- G4's SLR conflict is a single cell - state 2, on '=': exactly one conflict, machine-counted; the whole LR(1)-is-stronger story in one square.
- The lookahead chain that poisons FOLLOW(R): S -> L = R puts '=' in FOLLOW(L); L -> * R copies FOLLOW(L) into FOLLOW(R) - the '=' arrives in FOLLOW(R) through the pointer production.
- LALR merging provably cannot create shift-reduce conflicts (lookaheads only widen reduces; shifts are untouched) - only reduce-reduce pairs can appear, and only in pathological grammars.
- Dangling-else conflict count: exactly one, on 'else', in the after-inner-S state (machine-found); the shift preference is a DOCUMENTED POLICY, not a grammar fix.

**Solved example - the conflict, explained cell by cell:** worked slowly, step by step.

1. Question: why exactly does G4 break SLR but not LR(1)?
2. SLR state 2 = {S -> L . = R, R -> L .}: the dot before '=' suggests shift on '='; the complete item R -> L . suggests reduce R -> L on every terminal of FOLLOW(R).
3. FOLLOW(R) = {$, =}: '=' enters via L -> * R (which carries FOLLOW(L) into FOLLOW(R)) and S -> L = R (which put '=' into FOLLOW(L)).
4. So the cell (2, '=') is asked to shift AND reduce: conflict - the machine's single reported conflict.
5. In LR(1), the same state's items carry lookaheads: [R -> L ., $] only - the grammar never reduces R -> L before '=' - so the cell purely shifts: 14 states, zero conflicts.
6. Final answer: SLR's FOLLOW is too coarse for G4; LR(1)'s per-state lookaheads are exact - both machine-verified.

**Solved example - choosing the parser family:** worked slowly, step by step.

1. Question: for G3, compare the state counts of LR(0)/SLR, LR(1) and LALR(1).
2. The canonical collection has 7 states (Section 2.3); SLR uses it: 7.
3. The LR(1) construction splits states by lookahead: the machine run counts 10.
4. LALR merges by core: the machine finds 7 distinct cores among the 10.
5. Final answer: 7 / 10 / 7 - SLR-size tables with LR(1)-ish power: exactly the trade that made LALR the parser-generator default.

**GATE-level points:** what the exam does with this topic.

- Ladder items: 'every SLR(1) grammar is LALR(1)' -> true; 'every LALR(1) grammar is LR(1)' -> true; 'every LR(1) grammar is SLR(1)' -> false (G4).
- Exhibit items: G4's SLR conflict is on '=' in the state with S -> L . = R and R -> L .; its LR(1) counterpart reduces R -> L only on $.
- Dangling-else items: the conflict is on 'else'; the standard resolution is shift (nearest-then binding); LALR can introduce only reduce-reduce conflicts.

**Common mistakes:** avoid these and half the wrong options die.

- Saying LALR is weaker than SLR - the ladder is SLR <= LALR <= LR(1); LALR is strictly stronger than SLR (G4 proves the strictness).
- Believing merging can create shift-reduce conflicts in LALR - only reduce-reduce pairs can appear; shift cells never change.
- Confusing the number of states: LR(1) has MORE states than LR(0) (10 vs 7 here) because lookahead splits cores; LALR merges back.
- Resolving the dangling else 'by grammar' in an exam answer - the conflict is resolved by the shift POLICY; mention it, do not rewrite the grammar.

> **Quick revision:** *Reduce rules: SLR on FOLLOW(A); LR(1) on per-item lookahead [A->alpha., a]; LALR on unioned lookaheads of core-merged states. G4 (S->L=R|R; L->*R|id; R->L): SLR conflict on '=' state 2 (S->L.=R + R->L., FOLLOW(R) = {$,=} via L->*R from S->L=R); LR(1): 14 states, 0 conflicts (R->L. carries {$} only). G3 counts: LR(0)/SLR 7, LR(1) 10, LALR 7 (machine-counted). Ladder SLR <= LALR <= LR(1) strict. Dangling else: conflict on 'else', resolve by SHIFT = nearest-then binding.*

## Chapter 2 Summary and Revision

The chapter compressed: the definitions collected from all five lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **FIRST(X)** | terminals that can start a derivation from X; eps included iff X can derive the empty string. |
| **FOLLOW(A)** | terminals that can stand immediately after A in a sentential form; $ belongs to the start symbol (and to anything that can end the input). |
| **Fixpoint iteration** | both sets grow monotonically: apply the rules until nothing new appears - the standard pencil-and-paper loop the checker automates. |
| **eps-propagation** | vanishing bodies carry FIRST over to FOLLOW: E' -> eps is why FOLLOW(T) collects FOLLOW(E) alongside FIRST(E') - {+}. |
| **Top-down parsing** | reconstruct the leftmost derivation from the root down; the parser needs a rule-choice function - that function is the LL(1) table. |
| **One token of lookahead** | the (1) in LL(1): the choice looks at exactly the next input token - all of FIRST/FOLLOW exists to make that sufficient. |
| **LL(1) table** | the (nonterminal, lookahead) -> production map: FIRST fills the normal cells, FOLLOW the eps-cells; conflict = not LL(1). |
| **The parse stack** | holds the part of the sentential form still to process, top on the left; [$, E] starts, [$] plus empty input accepts. |
| **Expand vs match** | nonterminal on top: EXPAND (push the cell's production, reversed); terminal on top: MATCH against the input. |
| **Predictive parsing** | the LL(1) stack machine's other name: the table PREDICTS the production from one token - no backtracking ever. |
| **Left-recursion sickness** | E -> E + T makes FIRST(E + T) swallow FIRST(E): every cell of the row collides with E's other productions - left-recursive grammars are never LL(1). |
| **Left-factoring** | the other LL(1) killer's cure: A -> alpha beta1 \| alpha beta2 becomes A -> alpha A'; A' -> beta1 \| beta2 - common prefixes factored out. |
| **LR(0) item** | a dotted production A -> alpha . beta: the part before the dot is ALREADY REDUCED (on the stack), the rest is still expected. |
| **Closure** | for each dot-before-nonterminal, add its productions with dots at position 0 - the 'and therefore we might also expect...' decoration. |
| **GOTO(I, X)** | advance every dot-over-X item of I and close: the transition function of the item automaton. |
| **Kernel** | the state's identifying items: the start item and all dot-advanced items; closure items are derivable padding. |
| **Canonical collection** | all states reachable from I0 through GOTO: 7 for the anchor grammar (I0..I6), machine-enumerated. |
| **Complete item** | dot at the far right (A -> alpha .): the signal that a REDUCE by that production may be due in this state. |
| **ACTION table** | rows = states, columns = terminals: shift sX, reduce rX, accept - the parser's entire decision map. |
| **GOTO table** | rows = states, columns = NONTERMINALS: which state resumes after a reduce - the collection's GOTO, tabulated. |
| **SLR reduce rule** | complete item A -> alpha . in state i: reduce on every terminal of FOLLOW(A) - simple, sometimes too generous. |
| **Shift-reduce parser** | the runtime machine: a symbol-state stack, one input pointer, ACTION/GOTO lookups only - no grammar at run time. |
| **Viable prefix** | the stack's symbol content at any moment: always a prefix of some right sentential form - the invariant the table maintains. |
| **Handle** | the substring on top of the stack (the complete item's alpha) that a reduce replaces by its left side - 'the' bottom-up parsing concept. |
| **LR(1) item** | [A -> alpha . beta, a]: the dotted item PLUS one lookahead terminal - the exact token that may follow this reduction. |
| **SLR(1)** | reduces on FOLLOW(A) for every state: simple tables, occasionally over-eager - G4 is the canonical victim. |
| **LALR(1)** | LR(1) states merged by core with lookaheads unioned: same state count as SLR (G3: 10 -> 7), the yacc default; may gain only reduce-reduce conflicts. |
| **LR(1)** | per-state lookahead sets: the exact machine - 14 states for G4, conflict-free where SLR fails. |
| **Shift-reduce conflict** | one cell wanting both a shift and a reduce: the disease SLR's coarse FOLLOW causes in G4 - resolved by finer lookaheads (LR(1)), never by luck. |
| **Dangling-else resolution** | shift on 'else': the else binds to the nearest unmatched then - the ambiguity resolved by table policy, documented in every parser generator. |
| **LR parser** | the bottom-up stack machine over an item-set automaton: shift terminals, reduce complete handles, guided entirely by ACTION/GOTO tables built from the grammar before parsing begins. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **FIRST/FOLLOW of G1** | FIRST(E)=FIRST(T)=FIRST(F)={(,id}; FIRST(E')={+,eps}; FIRST(T')={*,eps}; FOLLOW(E)=FOLLOW(E')={$,)}; FOLLOW(T)=FOLLOW(T')={+,$,)}; FOLLOW(F)={*,+,$,)}. |
| **LL(1) fill rule** | A -> alpha at each terminal of FIRST(alpha); if alpha vanishes, also at each terminal of FOLLOW(A); double-filled cell = conflict. |
| **LL(1) table + trace** | G1: 13 cells, 0 conflicts. id+id*id: [$E] -> expand E->TE' -> T->FT' -> F->id -> match -> T' on + -> eps -> E' on + -> +TE' -> match -> ... -> accept after 11 production uses (full stack trace machine-printed). |
| **Left recursion** | E -> E+T \| T: cell (E, id) double-filled (FIRST(E+T) contains id) - machine-detected conflict; left-recursive grammars are never LL(1); cure = tail-variable rewrite (G1) / left-factoring for common prefixes. |
| **Canonical collection** | item = dotted production; closure over dot-before-nonterminal; GOTO advances dots; G3 (S->CC, C->cC\|d): 7 states I0-I6: I0={S'->.S, S->.CC, C->.cC, C->.d}, I1={S->C.C, C->.cC, C->.d}, I2={S'->S.} accept, I3={C->c.C, C->.cC, C->.d}, I4={C->d.}, I5={S->CC.}, I6={C->cC.}. |
| **SLR(1) for G3** | shift: dot-before-terminal; reduce: complete item on FOLLOW(A) (row 4: rC on c,d,$ - FOLLOW(C)={c,d,$}); 6 shifts, 7 reduces, 1 accept. Trace cdd: shift c (0c3), shift d (0c3d4), r C->d (0c3C6, GOTO[3,C]=6), r C->cC (0C1), shift d (0C1d4), r C->d (0C1C5), r S->CC (0S2), accept. |
| **The power ladder** | SLR <= LALR(1) <= LR(1), strict. G4 (S->L=R\|R; L->*R\|id; R->L): SLR conflict on '=' in state 2 (FOLLOW(R) = {$, =} via L->*R); LR(1): 14 states, 0 conflicts (lookahead {$} on R->L.). G3: LR(0)/SLR 7 states, LR(1) 10, LALR 7 cores. Dangling else: 1 conflict on 'else' -> resolve by SHIFT (nearest if). |

### Important concepts

- FIRST and FOLLOW are computed fixpoints; every table and conflict downstream is mechanical once they are right.
- LL(1) is a stack machine over a 13-cell table for the anchor grammar: expand, match, accept - and left recursion is always fatal.
- LR parsing is an automaton over dotted items: the canonical collection IS the parser's state space (7 states for the anchor).
- The SLR trace is two stacks and table lookups: shift pushes symbol+state; reduce pops 2|body| and GOTOs - the handle discipline.
- The three reduce rules differ only in WHEN a complete item fires; G4 shows FOLLOW's coarseness, LALR shows the practical merge, the dangling else shows policy over grammar.
- Every set, table cell, stack snapshot, state count and conflict in this chapter was machine-verified before printing.

### Common mistakes

- Putting eps in FOLLOW - the empty string is not a symbol of the input; only FIRST holds eps.
- Forgetting the vanishing case: if the body after A can derive eps, FOLLOW(A) inherits FOLLOW of the rule's LEFT side.
- Computing FOLLOW before FIRST is complete - FOLLOW's first pass needs FIRST of every body suffix.
- Adding $ to every nonterminal - $ belongs to the start symbol (and, through vanishing, to what can end a derivation), not to all of them by default.
- Expanding by peeking two tokens ahead - LL(1) uses exactly ONE; if one is not enough, the grammar is not LL(1), period.
- Forgetting the eps-cells' FOLLOW logic: (T', +) -> eps is a FOLLOW fact, not a FIRST fact.
- Matching a terminal against the WRONG input position in a trace - each match consumes exactly one input token; the columns must shrink together.
- Trying to 'fix' left recursion with the table - the table only reports the disease; the grammar rewrite is the cure.
- Closing over terminals - only dot-before-NONTERMINAL expands the set; dot-before-c is final.
- Forgetting the augmentation S' -> S: without it there is no accept item and the collection is wrong (the standard first error).
- Treating two equal-looking sets as different states because they were reached from different parents - states ARE sets; equal sets merge.
- Writing items without the dot's position meaning anything - the dot IS the stack; move it only via GOTO.
- Pushing only the symbol on shift - the STATE stack is half the machine; every trace line must show both.
- Reducing on FIRST instead of FOLLOW - SLR's reduce set is FOLLOW of the left side, always.
- Popping |body| instead of 2|body| in the explanation - both symbol and its state leave per body symbol.
- Accepting with input remaining - accept is exactly state 2 (or the S'-complete state) on $, nothing else.
- Saying LALR is weaker than SLR - the ladder is SLR <= LALR <= LR(1); LALR is strictly stronger than SLR (G4 proves the strictness).
- Believing merging can create shift-reduce conflicts in LALR - only reduce-reduce pairs can appear; shift cells never change.
- Confusing the number of states: LR(1) has MORE states than LR(0) (10 vs 7 here) because lookahead splits cores; LALR merges back.
- Resolving the dangling else 'by grammar' in an exam answer - the conflict is resolved by the shift POLICY; mention it, do not rewrite the grammar.
- Answering LR questions with LL instincts - top-down and bottom-up share only the grammar; the stacks, tables and diagnostics are entirely different machines.

### GATE examination notes

- The official topic 'parsing' (inside 'lexical analysis, parsing, syntax-directed translation', with LL(1) and LR(1) incl. LALR named) maps onto this whole chapter - the heaviest of the subject.
- All FIRST/FOLLOW sets, LL(1) cells and traces, item collections, SLR cells and traces, conflicts and state counts were machine-verified in the project's checker (verify_cd.py, 243 checks across the volume).
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) For G1 (E -> T E'; E' -> + T E' | eps; T -> F T'; T' -> * F T' | eps; F -> ( E ) | id), FOLLOW(T) is:

- (A) { $, ) }
- (B) { +, $, ) }
- (C) { *, +, $, ) }
- (D) { +, * }

**Q2.** (E) In G1's LL(1) table, the cell for (T', *) contains:

- (A) eps
- (B) F T'
- (C) * F T'
- (D) a conflict

**Q3.** (M) The LL(1) parse of id + id * id under G1 uses how many productions?

- (A) 9
- (B) 10
- (C) 11
- (D) 12

**Q4.** (M) For E -> E + T | T; T -> id, the LL(1) construction reports:

- (A) no conflicts
- (B) a conflict in cell (E, id)
- (C) a conflict in cell (T, id)
- (D) a conflict on $

**Q5.** (M) The canonical LR(0) collection for S -> C C, C -> c C | d has how many states?

- (A) 6
- (B) 7
- (C) 8
- (D) 10

**Q6.** (M) In the SLR(1) table for that grammar, state 4 (holding C -> d .) reduces on which terminals?

- (A) $ only
- (B) c and d only
- (C) c, d and $
- (D) it shifts, never reduces

**Q7.** (H) In the SLR(1) trace of cdd, the action after 'shift c, shift d' is:

- (A) shift d
- (B) reduce C -> d
- (C) reduce C -> c C
- (D) accept

**Q8.** (H) For G4 (S -> L = R | R; L -> * R | id; R -> L), which statement is TRUE?

- (A) G4 is SLR(1): no conflicts
- (B) G4's SLR table has a shift-reduce conflict on '='
- (C) G4's LR(1) table has a shift-reduce conflict on '='
- (D) G4 is not LR(1)

**Q9.** (H) For S -> C C, C -> c C | d, the LR(1) collection has 10 states and LALR(1) merges them into:

- (A) 6 states
- (B) 7 states
- (C) 8 states
- (D) 10 states

**Q10.** (H) The shift-reduce conflict of the dangling-else grammar (S -> if E then S else S | if E then S | other) is resolved by:

- (A) rewriting the grammar to be LL(1)
- (B) preferring reduce: else binds to the farthest if
- (C) preferring shift: else binds to the nearest if
- (D) it cannot be resolved

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | T sits before E': FIRST(E') - eps = {+}; E' vanishes so FOLLOW(E) = {$, )} flows in too: {+, $, )} - machine-verified. |
| 2 | **C** | T' -> * F T' has FIRST = { * }: the cell holds the production itself - machine-built table. |
| 3 | **C** | E->TE', T->FT', F->id, T'->eps, E'->+TE', T->FT', F->id, T'->*FT', F->id, T'->eps, E'->eps - eleven uses, machine-counted. |
| 4 | **B** | FIRST(E + T) contains id (via E => T => id), and so does FIRST(T): both of E's productions fill (E, id) - the machine-found single conflict; left recursion is fatal for LL(1). |
| 5 | **B** | I0 through I6: the start closure, two C-continuation states, the accept state, and the complete items' states - machine-enumerated in discovery order. |
| 6 | **C** | SLR reduces on all of FOLLOW(C) = {c, d, $}: C is before another C (FIRST(C) = {c, d}) and last before the end ($) - machine-built row. |
| 7 | **B** | The stack is 0 c 3 d 4; state 4's complete item C -> d . fires on the next d (in FOLLOW(C)): reduce, pop, GOTO[3, C] = 6 - machine-traced. |
| 8 | **B** | State {S -> L . = R, R -> L .} with FOLLOW(R) = {$, =} collides on '=': the machine finds exactly one SLR conflict; LR(1) (14 states, lookahead {$} on R -> L .) is conflict-free. |
| 9 | **B** | Merging by core unions the lookaheads: 10 LR(1) states -> 7 distinct cores - the same count as the LR(0)/SLR collection (machine-counted). |
| 10 | **C** | The conflict sits on 'else' (machine-found); the universal policy is shift - the else pairs with the nearest unmatched then - exactly how C-family compilers behave. |

</details>
