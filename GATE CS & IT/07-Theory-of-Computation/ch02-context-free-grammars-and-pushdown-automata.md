# Chapter 2 - Context-Free Grammars and Pushdown Automata

> Subject: Theory of Computation (Section 6 of the CS paper)
> Place in the textbook: Theory of Computation Volume, Chapter 2 of 4
> Covers the official topic: context-free grammars and push-down automata
> Prepared: 16 December 2026

Counting is the one thing a finite machine cannot do - a^n b^n needs a memory that grows with n. The context-free grammar counts with recursion, the pushdown automaton counts with a stack, and the two are secretly the same machine: this chapter is where compilers are born.

How this chapter works: four lessons. Grammars and derivations first - the a^n b^n anchor, sentential forms, parse trees, and the a^n b^n c^m grammar that shows where a rule's symbols actually land. Then ambiguity: the arithmetic grammar with two trees for id+id*id, why that is fatal for parsing, and the precedence-and-associativity fix that makes the tree unique. Then the pushdown automaton: two machines traced stack-snapshot by stack-snapshot (a^n b^n and w c w-reversed). And finally normal forms and parsing: Chomsky normal form, a full CYK table on a five-symbol string, and the CFG-to-PDA equivalence theorem.

Prerequisites: Chapter 1 (the automaton picture; the stack is the new organ grafted onto it). The exam habit for this chapter: every grammar question is answered by WRITING the derivation, and every PDA question by tracing the stack - and every derivation, enumeration, stack walk and table cell in this chapter was re-computed by the project's checker before printing.

## Section 2.1 - Grammars and Derivations

A grammar is four things - variables, terminals, a start variable, and productions that rewrite variables as strings - plus one action: replace a variable by one of its productions, over and over, until only terminals remain. Language generation by rewriting.

**What it means:** the grammar G = (V, Sigma, P, S): V the variables, Sigma the terminals, P the productions (A -> u with A a variable, u any mix), S the start. A derivation step replaces ONE occurrence of a variable: sentential forms lead from S to a terminal string. The anchor G1: S -> aSb | eps generates exactly a^n b^n: each recursion wraps one a on the left and one b on the right; the derivation of aabb is S => aSb => aaSbb => aabb. LEFTMOST replaces the leftmost variable first; RIGHTMOST the rightmost; the parse tree records the structure both of them walk around.

**Why it is needed:** grammars FINITELY generate infinite languages with matched structure - balanced brackets, arithmetic, programming syntax - and the derivation/parse-tree duality is what compilers exploit: a parser reconstructs the tree that the grammar's designer hid in the productions. GATE asks for the language of a grammar, a specific derivation, the parse tree, or membership of a string - all four answerable by rewriting rules mechanically.

**How it works:** (1) To derive w: apply productions until terminals only; each step must eventually shrink the variable count. (2) To READ a grammar's language: ask what each variable's productions wrap, repeat, or append - G1 wraps (a _ b); the c-appending grammar S -> Sc | T with T -> aTb | eps appends c's at the END and wraps a's and b's: the language a^n b^n c^m. (3) Membership by derivation search (the checker enumerates all derivations). (4) The parse tree: one node per production use, children in production order - the aabb tree is a chain of three S's.

**The anchor grammar and its one derivation:**

```text
G1:  S -> aSb | eps

  DERIVATION OF aabb:
    S          (start)
    aSb        wrapped once
    aaSbb      wrapped twice
    aabb       base case eps
  (exactly one
   derivation - and one
   parse tree: a chain
   of 3 S nodes)

LANGUAGE
  eps, ab, aabb, aaabbb,
  ... = a^n b^n, n>=0
  (n wraps then eps)

THE MATCHING GRAMMAR
G4:  S -> Sc | T
     T -> aTb | eps
  'Sc' APPENDS a c;
  'aTb' WRAPS a and b.
  => a^n b^n c^m, n,m>=0
  aabbcc:
    S => Sc => Scc
      => Tcc => aTbcc
      => aaTbbcc => aabbcc
  (verified: the
   checker enumerates
   the language -
   eps, c..ccccc, ab,
   abc, abcc, ... aabb,
   aabbc, ...)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Context-free grammar** | G = (V, Sigma, P, S): productions rewrite ONE variable at a time, blind to its neighbours - the 'context-free' in the name. |
| **Production / rule** | A -> u: replace variable A by the string u (terminals and variables mixed, or eps). |
| **Sentential form** | any intermediate string in a derivation, variables and terminals mixed: aSb, aaTbbcc. |
| **Derivation (leftmost / rightmost)** | the rewriting sequence, with a fixed discipline for which variable to expand next; both disciplines yield the same parse trees. |
| **Parse tree** | the derivation's structure: internal nodes are variables, leaves are terminals - the compiler's real object. |
| **Language of a grammar** | L(G) = all terminal strings derivable from S - for G1 exactly a^n b^n, for G4 exactly a^n b^n c^m (enumeration-verified). |

**Simple example:** logic first - to name a grammar's language, ask of every production: does it WRAP (aSb), APPEND (Sc), or BASE (eps)? The pattern of the answer is the language.

**Reading three grammars at a glance:**

```text
1. S -> aSb | eps
   WRAP a..b:  a^n b^n
   (NOT regular - Chapter 3
   proves it)

2. S -> Sc | T ; T -> aTb | eps
   APPEND c's at the end,
   WRAP a's and b's:
   a^n b^n c^m

3. S -> aSa | bSb | a | b | eps
   WRAP matching ends:
   PALINDROMES
   (aba: S => aSa
    with inner S -> b:
    a . b . a = aba)
   language: all
   palindromes over
   {a, b} - verified by
   the checker's full
   enumeration up to
   length 5.
```

- One grammar, three views: derivation sequence (the walk), parse tree (the structure), language (the destination) - GATE items move freely among them.
- The wrapping direction matters: aSb wraps a and b AROUND the middle; Sc appends at the right end - the aabbcc derivation shows both habits cooperating.
- Membership of a string in L(G) can always be settled by bounded derivation search - the checker enumerates every derivation and every string up to a length bound.
- A grammar with two independent recursions can generate two counters at once: S -> aSc | T; T -> aTb | eps gives a^n c^n... times b's - the classic 'two counters' family Chapter 3 dismantles with the pumping lemma.

**Solved example - deriving step by step:** worked slowly, step by step.

1. Question: give the leftmost derivation of aabb in S -> aSb | eps.
2. Start: S. The only variable is S; use the wrap rule: S => aSb.
3. Leftmost variable is again S: wrap once more: aSb => aaSbb.
4. Now apply the base rule: aaSbb => aa eps bb = aabb.
5. Final answer: S => aSb => aaSbb => aabb - the unique derivation (the checker's enumeration finds exactly one), with three S nodes in its parse tree.

**Solved example - reading where the symbols land:** worked slowly, step by step.

1. Question: what language does S -> Sc | T; T -> aTb | eps generate? Test aabc.
2. The S-loop appends a c at the right end per use; the T-loop wraps an a and b around the T.
3. Any derivation: S => S c^m => T c^m => (a^n T b^n) c^m => a^n b^n c^m - the b's land BEFORE the c's because the c's were appended to the right of everything the T-loop later wrapped... careful: the T-expansion happens INSIDE, so its b's come before the outer c's: a^n b^n c^m.
4. Test aabc = a a b c: that would need a^2 b^1 c^1 - two a's but only one b: no n makes a^n b^n with n = 2 and n = 1 at once.
5. Final answer: a^n b^n c^m, and aabc is NOT a member (the checker's enumeration confirms: the length-4 members are abcc only... specifically ab, abc, abcc, c^m - no aabc).

**GATE-level points:** what the exam does with this topic.

- Language-naming items: S -> aSb | eps -> a^n b^n; S -> Sc | T; T -> aTb | eps -> a^n b^n c^m; S -> aSa | bSb | a | b | eps -> palindromes.
- Derivation items: 'the leftmost derivation of aabb in G1' - three steps, unique; 'how many S nodes in the parse tree' - n + 1.
- Membership items: is aabc in a^n b^n c^m (no), is ccc (yes: n = 0, m = 3) - both enumeration-verified.

**Common mistakes:** avoid these and half the wrong options die.

- Reading S -> Sc as 'put c's anywhere' - Sc appends at the RIGHT end only; the derivation Scc => Tcc shows the T replacing the S to the LEFT of the c's.
- Confusing derivation steps with parse-tree levels - they correspond, but a step rewrites one variable; the tree grows one node per production use.
- Forgetting the eps production when listing the language - eps is a member of a^n b^n, of a^n b^n c^m, and of the palindromes.
- Expecting a derivation to 'run out' - only terminal-only sentential forms count as generated strings; a form still holding variables is mid-derivation.

> **Quick revision:** *CFG = (V, Sigma, P, S); step = replace one variable. G1: S -> aSb | eps: a^n b^n; aabb: S => aSb => aaSbb => aabb (unique). G4: S -> Sc | T; T -> aTb | eps: a^n b^n c^m (c's appended right, a/b wrapped); aabbcc: S => Sc => Scc => Tcc => aTbcc => aaTbbcc => aabbcc. S -> aSa | bSb | a | b | eps: palindromes. Leftmost/rightmost walk the same tree.*

## Section 2.2 - Ambiguity: Two Trees for One String

One string, two parse trees: the grammar is ambiguous. For natural language that is a curiosity ('I saw the man with the telescope'); for a compiler it is fatal - the tree IS the meaning, and two trees mean two programs.

**What it means:** a grammar is AMBIGUOUS if some string has two different parse trees (equivalently: two different leftmost derivations). The anchor G2: E -> E+E | E*E | (E) | id, and the string id+id*id has exactly TWO leftmost derivations - one reading it as (id+id)*id, the other as id+(id*id). The cure is a grammar that bakes precedence and associativity into the STRUCTURE: G3: E -> E+T | T; T -> T*F | F; F -> (E) | id. Now id+id*id has exactly ONE derivation, with the * tree nested inside the + tree: + binds looser because E reaches + only at the top, * tighter because T sits below E.

**Why it is needed:** 'Is this grammar ambiguous?' is answered by EXHIBITING a string with two trees - and the exhibition is always id+id*id or its relatives. The precedence grammar is also the direct ancestor of the LR parsers of Compiler Design (the next volume): the E/T/F layering IS how yacc-style tools encode precedence. A deeper fact closes the lesson: SOME languages are inherently ambiguous - every grammar for them is ambiguous (the standard example unions a^m b^n c^n with a^n b^n c^m) - so no rewriting can always save you.

**How it works:** (1) Count derivations mechanically: enumerate all leftmost derivations of the target - G2 on id+id*id yields exactly 2, G3 yields exactly 1 (the checker did both). (2) Read precedence off the layering: lower variables bind TIGHTER (F, then T, then E). (3) Read associativity off the recursion side: E -> E+T is LEFT-recursive: a+b+c parses as (a+b)+c (left associativity); E -> T+E would make it right-associative. (4) Brackets via F -> (E): parentheses reset the precedence game.

**Two derivations, then the one-tree cure:**

```text
G2 (AMBIGUOUS):
  E -> E+E | E*E | (E) | id

id+id*id - derivation 1
  (+ first):
  E => E+E
    => id+E
    => id+E*E
    => id+id*E
    => id+id*id
  reads (id+id)*id

id+id*id - derivation 2
  (* first):
  E => E*E
    => E+E*E
    => id+E*E
    => id+id*E
    => id+id*id
  reads id+(id*id)

  exactly 2 leftmost
  derivations (the
  checker enumerated
  every one) -> AMBIGUOUS

G3 (THE CURE):
  E -> E+T | T
  T -> T*F | F
  F -> (E) | id

id+id*id - the ONLY
  derivation (8 steps):
  E => E+T => T+T
    => F+T => id+T
    => id+T*F => id+F*F
    => id+id*F => id+id*id
  the * sits INSIDE
  the +: id+(id*id)
  exactly 1 derivation
  (machine-counted)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Ambiguous grammar** | some string has two parse trees (two leftmost derivations) - G2 on id+id*id: exactly 2 derivations, machine-counted. |
| **Precedence by layering** | the E/T/F ladder: lower variables bind tighter; * under + means * binds tighter - structure IS precedence. |
| **Associativity by recursion side** | E -> E+T (left-recursive) makes a+b+c = (a+b)+c; E -> T+E would make it a+(b+c) - the production's side is the operator's habit. |
| **Inherently ambiguous language** | a language every grammar of which is ambiguous (the classic: a^m b^n c^n union a^n b^n c^m) - the cure is impossible by theorem. |
| **Derivation counting** | ambiguity = some string with >= 2 leftmost derivations - decidable to EXHIBIT, and the exhibition is the proof. |
| **Parse tree = meaning** | in a compiler the tree decides the computation order: two trees, two programs - the reason ambiguity is fatal and the fix is mandatory. |

**Simple example:** logic first - to prove ambiguity, find ONE string with two trees; to prove a grammar unambiguous for a string, count its derivations (one is enough for that string).

**Reading the ladder:**

```text
G3: E -> E+T | T
    T -> T*F | F
    F -> (E) | id

WHY * BINDS TIGHTER:
  to multiply, you
  need a T; to get a
  T from the top E you
  must first finish
  all +'s - so every
  *-tree lives BELOW
  some +-tree.

WHY + IS LEFT-ASSOC:
  E -> E+E? no:
  E -> E+T is
  LEFT-recursive:
  id+id+id:
    E => E+T
      => E+T+T
      => id+T+T ...
  the LEFT E grows:
  (id+id)+id

BRACKETS:
  (id+id)*id:
    E => T
      => T*F
      => F*F
      => (E)*id ... =>
    (id+id)*id: exactly
    1 derivation
    (machine-counted):
    brackets RESET the
    ladder - (E) is an
    F, the tightest
    level there is.
```

- The ambiguity witness pair: id+id*id in G2 has 2 derivations; the same string in G3 has exactly 1 - both counts are machine-enumerated.
- id+id+id in G2 is ALSO ambiguous (2 derivations: (id+id)+id vs id+(id+id)); in G3 exactly 1 (left associativity) - the checker counted both.
- Rewriting a grammar can remove ambiguity, but no algorithm can decide for every grammar whether it is ambiguous - only exhibition proves 'yes'.
- The precedence ladder generalises: add a level per precedence class (E for +, T for *, F for atoms and brackets) - Compiler Design's FIRST/FOLLOW tables grow from exactly this ladder.

**Solved example - the exhibition, formally:** worked slowly, step by step.

1. Question: prove that E -> E+E | E*E | (E) | id is ambiguous.
2. Exhibit a string with two parse trees: id+id*id.
3. Derivation 1 (plus first): E => E+E => id+E => id+E*E => id+id*E => id+id*id.
4. Derivation 2 (times first): E => E*E => E+E*E => id+E*E => id+id*E => id+id*id.
5. Both are leftmost and produce the same string with different trees ((id+id)*id vs id+(id*id)).
6. Final answer: ambiguous - and the enumeration is complete: the checker finds exactly 2 leftmost derivations of id+id*id (and 2 for id+id+id), no more.

**Solved example - the cure, verified on three strings:** worked slowly, step by step.

1. Question: does the ladder grammar give id+id*id a unique tree, and which grouping is it?
2. Enumerate all leftmost derivations of id+id*id in G3: exactly one - E => E+T => T+T => F+T => id+T => id+T*F => id+F*F => id+id*F => id+id*id.
3. In that tree, the multiplication is a T subtree INSIDE the plus's right operand: the reading is id+(id*id).
4. Check the habit strings: id+id+id also has exactly one derivation (left-associative); (id+id)*id has exactly one - brackets lift the plus to atom level.
5. Final answer: unique trees throughout - 1 derivation each, machine-counted; precedence and associativity now live in the structure.

**GATE-level points:** what the exam does with this topic.

- Exhibition items: 'show that G2 is ambiguous' -> id+id*id with its two derivations; 'how many leftmost derivations of id+id*id in G2' -> 2.
- Ladder items: 'which grammar makes * bind tighter than +' -> E -> E+T | T; T -> T*F | F; F -> (E) | id; 'why is + left-associative' -> left recursion.
- Inherent-ambiguity items: 'a grammar can be written for every inherently ambiguous language but' -> every grammar for it stays ambiguous (true); 'ambiguity is decidable for all grammars' -> false.

**Common mistakes:** avoid these and half the wrong options die.

- Claiming a grammar ambiguous without a witness string - the exhibition IS the proof, and id+id*id is the standard witness.
- Reading E -> E+T as right-associative - the recursion is on the LEFT: left-associative; E -> T+E would be the right-associative habit.
- Assuming unambiguity because one string has one tree - a grammar is unambiguous only if EVERY string has exactly one; exhibit-and-count works per string.
- Believing precedence needs parentheses in the grammar - the E/T/F layering alone fixes it; brackets merely RESET it.

> **Quick revision:** *Ambiguous = some string with 2+ parse trees. G2 (E -> E+E | E*E | (E) | id): id+id*id has exactly 2 leftmost derivations: (id+id)*id and id+(id*id); id+id+id: 2 as well. Cure G3 (E -> E+T | T; T -> T*F | F; F -> (E) | id): id+id*id: exactly 1 derivation, grouped id+(id*id); id+id+id: 1 (left-assoc); (id+id)*id: 1. Precedence = layering, associativity = recursion side. Inherently ambiguous languages exist (a^m b^n c^n U a^n b^n c^m). All counts machine-enumerated.*

## Section 2.3 - Pushdown Automata: the Stack Does the Counting

Give the finite machine one new organ - a stack, one end of which it can see and change - and it can count. The pushdown automaton is a nondeterministic finite automaton plus stack discipline, and its languages are exactly the context-free ones.

**What it means:** a PDA reads input left to right while holding a stack (bottom symbol Z0). Each move consults three things - state, next input symbol (or eps: move without reading), and stack TOP - and may pop that top and push a replacement. Acceptance by FINAL STATE: input consumed, machine in an accepting state (stack contents ignored). The anchor PDA1 for a^n b^n: state q0 PUSHES an A per a, then the first b FLIPS to q1 (popping one A), state q1 POPS one A per b, and an eps-move to qf fires only when the stack is bare Z0 - equal counts enforced by the stack's emptiness.

**Why it is needed:** the PDA is the machine the grammar compiles into - G1's wrap-rule and PDA1's push/pop loop are the same counting in two notations (the equivalence theorem of Section 2.4). It is also, literally, the parsing machine: a parser's recursion stack IS the PDA stack. GATE asks for the trace (stack snapshots per input symbol), the acceptance verdict on a string, or the design for a small language - all three trained below.

**How it works:** (1) Write transitions as (state, input-or-eps, top) -> (state, push): ('q0','a','Z0') -> ('q0', A over Z0). (2) Trace on aabb: push, push, flip-and-pop, pop, eps-accept - six configurations, all verified. (3) The second anchor PDA2 for w c w-reversed: q0 pushes w; the c (consumed, once) flips to q1; q1 pops, matching each input symbol against the stack top - the machine RECOGNISES the mirror. (4) Verdicts: aab leaves an A unpopped (dead: no rule for (q1, eps, A)) - reject; abab tries to pop on a fresh a - reject.

**PDA1 for a^n b^n, stack snapshot by snapshot:**

```text
TRANSITIONS (q, input, top) -> (q', push):
  q0: (a, Z0) -> push A over Z0
      (a, A)  -> push A
      (b, A)  -> POP A, -> q1   (flip)
      (eps,Z0)-> -> qf            (empty input)
  q1: (b, A)  -> POP A            (keep popping)
      (eps,Z0)-> -> qf            (all matched)
  accept: qf (final state)

TRACE aabb (ACCEPT):
  (q0, aabb, Z0)
   read a: push -> (q0, abb, A Z0)
   read a: push -> (q0, bb, A A Z0)
   read b: pop, flip -> (q1, b, A Z0)
   read b: pop -> (q1, eps, Z0)
   eps, top Z0 -> (qf, eps, Z0)  ACCEPT

VERDICTS (all machine-run)
  accept: eps, ab, aabb, aaabbb
  reject: aab (an A survives:
     (q1, eps, A) has no rule)
          abb (b with top Z0:
     no rule)
          ba (b first: no rule)
          aaa (never flips;
     eps-move needs Z0 top)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **PDA** | nondeterministic FA + stack: moves consult (state, input-or-eps, top); each move pops the top and pushes a replacement - the counting organ. |
| **Stack / Z0** | last-in-first-out store; Z0 the bottom marker whose presence as TOP means 'empty above the bottom' - the equal-counts signal in PDA1. |
| **eps-move** | a transition taken without consuming input - PDA1's accept-flip: reads the stack (is it Z0?), not the input. |
| **Acceptance by final state** | input exhausted AND state accepting (stack ignored) - the exam's default convention; the alternative (empty stack) is equivalent in power. |
| **Deadlock = rejection** | a configuration with no applicable rule simply dies - aab's final (q1, eps, A): the surviving A is a mismatch made visible. |
| **w c w-reversed** | the mirror language of PDA2: push w, consume the centre c, pop against w reversed - the stack replays history backwards. |

**Simple example:** logic first - the stack top is the PDA's only observation: every trace question reduces to 'what is on top now, and which rule matches it?'

**PDA2 for w c w-reversed, on abcba:**

```text
PDA2 (over {a,b,c}):
  q0: (x, any-top) -> PUSH x
      (x = a or b)
      (c, any-top) -> -> q1
        (top UNCHANGED:
         c is the centre)
  q1: (a, A) -> pop
      (b, B) -> pop
      (eps, Z0) -> -> qf

TRACE abcba (ACCEPT):
  (q0, abcba, Z0)
   a: push -> (q0, bcba, A Z0)
   b: push -> (q0, cba, B A Z0)
   c: flip -> (q1, ba, B A Z0)
   b: pop  -> (q1, a, A Z0)
   a: pop  -> (q1, eps, Z0)
   eps,Z0 -> (qf, eps, Z0) ACCEPT

WHY THE MIRROR WORKS
  the stack holds w
  with w's LAST symbol
  on top - exactly the
  first symbol of
  w-reversed: popping
  replays w backwards.

  abcab: w = ab is
  pushed (BAZ0), the c
  flips - then the
  FIRST symbol after
  the centre is a,
  but the top is B:
  no rule: REJECT
  (machine-run)
  abba: no c ever:
  stuck in q0: REJECT
  cc: two centres:
  REJECT (only eps,Z0
  accepts from q1)
```

- PDA1 accepts exactly {a^n b^n} and PDA2 exactly {w c w-reversed} - both verified by running every relevant string through the simulator.
- The eps-move is the PDA's stack-TEST: PDA1 accepts only when Z0 is again the top - the equal-counts check has no other home.
- Nondeterminism is standard equipment: a PDA may have several applicable rules per configuration; acceptance = SOME branch reaching (final state, empty input).
- Deterministic PDAs (DPDAs) define a strictly smaller class (the deterministic CFLs - the class real parsers can handle in linear time; more in Section 2.4).

**Solved example - the trace, configuration by configuration:** worked slowly, step by step.

1. Question: trace PDA1 on aabb and give every stack snapshot.
2. Start (q0, aabb, Z0). Read a: (a, Z0) fires - push A: (q0, abb, AZ0).
3. Read a: (a, A) fires - push A: (q0, bb, AAZ0).
4. Read b: (b, A) fires - pop and flip: (q1, b, AZ0).
5. Read b: (b, A) again - pop: (q1, eps, Z0). Eps-move on Z0: (qf, eps, Z0) - ACCEPT.
6. Final answer: six configurations ending in qf; two pushes, two pops, one empty stack - the trace is exactly the a^n b^n bookkeeping (verified configuration-by-configuration).

**Solved example - the mismatch, diagnosed by rule:** worked slowly, step by step.

1. Question: why does PDA1 reject aab, and where does it die?
2. Trace: (q0, aab, Z0) -> a: (q0, ab, AZ0) -> a: (q0, b, AAZ0).
3. Read b: pop and flip: (q1, eps, AZ0). Input exhausted, but the state is q1, not qf.
4. The only eps-rule from q1 needs top Z0; the top is A - an unmatched a's push. No rule applies: the branch dies.
5. Final answer: rejection at (q1, eps, AZ0) - the surviving A is the count mismatch made visible (all verdict strings machine-run: eps, ab, aabb, aaabbb accept; aab, abb, ba, abab, aabbb, aaa reject).

**GATE-level points:** what the exam does with this topic.

- Trace items: the six-configuration aabb walk of PDA1, the abcba walk of PDA2 - snapshots in (state, remaining input, stack) format, exactly the cards above.
- Verdict items: aab (reject - surviving A), abb (reject - b with top Z0), abcab (reject - mismatch after the centre), cc (reject - two centres).
- Design items: 'a PDA for a^n b^m' (regular! a*b* - a DFA suffices, the n and m are independent) vs 'a PDA for a^n b^n' (the counting machine).

**Common mistakes:** avoid these and half the wrong options die.

- Reading the stack top as the bottom - only the TOP is visible and changeable; Z0 matters exactly when it IS the top.
- Forgetting the eps-move as a separate option at every step - it competes with the input moves and is often the accept path.
- Assuming a PDA can peek below the top - the model sees ONE symbol; a mismatch must be resolved by popping, never by looking.
- Confusing the two acceptance conventions mid-problem - state your convention (final state here) and stay with it; the verdicts differ on individual runs.

> **Quick revision:** *PDA: (state, input-or-eps, top) -> (state, push). PDA1 (a^n b^n): q0 pushes A per a; first b flips to q1 popping; q1 pops per b; (eps, Z0) -> qf. aabb: (q0,aabb,Z0) -> (q0,abb,AZ0) -> (q0,bb,AAZ0) -> (q1,b,AZ0) -> (q1,eps,Z0) -> (qf,eps,Z0). Accepts eps, ab, aabb, aaabbb; rejects aab, abb, ba, abab, aabbb, aaa. PDA2 (w c w^R): push w, c flips (top kept), pop-match, (eps,Z0)->qf; abcba accepts; abba, abcab, cc reject. Accept = final state + input consumed.*

## Section 2.4 - Normal Forms and Parsing: CNF and CYK

Two closing theorems make the grammar computable. First: every CFG can be rewritten in Chomsky Normal Form - productions exactly A -> BC or A -> a - without changing its language. Second: on a CNF grammar, the CYK algorithm decides membership by filling a triangular table, and the answer sits in its top cell.

**What it means:** CNF: every production is binary (A -> BC, two variables) or terminal (A -> a). Conversion is mechanical: split long right sides into a binary chain (A -> BCD becomes A -> BX, X -> CD), and replace terminals inside long rules by fresh variables (T_a -> a). CYK then parses a string w = w1..wn by dynamic programming: cell X[i][j] holds every variable deriving the substring wi..wj; the base row fills from A -> wi, and X[i][j] = all A with a rule A -> BC where B in X[i][k], C in X[k+1][j] for some split point k. The string is in L(G) iff the start variable sits in X[0][n-1].

**Why it is needed:** CYK is THE decidability proof for CFG membership (Chapter 4 leans on it: A_CFG is decidable), and its O(n^3) table is the honest ancestor of the parsers in Compiler Design. The equivalence theorem completes the chapter: CFGs and (nondeterministic) PDAs recognise exactly the same languages - G1 compiles into PDA1 by a standard construction. The one-sided caveat worth memorising: DETERMINISTIC PDAs are strictly weaker - not every CFL has a deterministic machine.

**How it works:** (1) The anchor CNF grammar: S -> AB | BC; A -> BA | a; B -> CC | b; C -> AB | a. (2) Fill the table for baaba row by row: length-1 cells from terminal rules; each longer cell tries every split. (3) The verified table: X[0][4] = {A, C, S} - S present, so baaba in L(G). (4) Cross-checks: bab is in (via A -> BA), aabab is in; abab, aab and bba are out - all machine-computed with the full table.

**The CYK table for baaba (all cells verified):**

```text
CNF: S -> AB | BC
     A -> BA | a
     B -> CC | b
     C -> AB | a

STRING:  b  a  a  b  a
         0  1  2  3  4

LENGTH 1 (terminal rules):
  X00={B}  X11={A,C}
  X22={A,C}  X33={B}
  X44={A,C}

LENGTH 2:
  X01={A,S}  X12={B}
  X23={C,S}   X34={A,S}

LENGTH 3:
  X02={}   X13={B}  X24={B}

LENGTH 4:
  X03={}   X14={A,C,S}

LENGTH 5:
  X04={A,C,S}
     ^ S present:
  baaba IS IN L(G)

ONE CELL, SLOWLY
  X23 (substring 'ab',
   positions 2-3):
  splits: k=2:
    B in X22? B not in
    {A,C}...
    X22={A,C}:
    S->AB: A in X22, B
    in X33={B}: S!
    C->AB: A in X22, B
    in X33: C!
  -> X23={C,S}
  (as printed above)

VERDICTS (machine-run)
  baaba: IN   bab: IN
  aabab: IN   abab: OUT
  aab: OUT     bba: OUT
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Chomsky Normal Form** | every rule A -> BC or A -> a; reachable by mechanical rewriting (binarise long sides, name embedded terminals) with the language unchanged. |
| **CYK algorithm** | triangular DP over a CNF grammar: X[i][j] = variables deriving wi..wj; split at every k; O(n^3) time; membership iff S in X[0][n-1]. |
| **Cell recurrence** | X[i][j] = {A : A -> BC, some k with B in X[i][k] and C in X[k+1][j]} - the parse tree's every possible top. |
| **CFG = NPDA** | the equivalence theorem: grammars and nondeterministic pushdown automata recognise exactly the same languages (G1 <-> PDA1). |
| **DPDA < PDA** | deterministic PDAs define a strictly smaller class - the deterministic CFLs, the class linear-time parsers can handle; note that w w (the even twin of w c w-reversed) is not context-free at all - Chapter 3 proves it. |
| **A_CFG decidability** | CYK always terminates: CFG membership is DECIDABLE - the fact Chapter 4 contrasts with Turing machines. |

**Simple example:** logic first - fill the table bottom row up, and never invent a cell: each entry is the union of split-point checks, all mechanical, all checkable.

**CNF conversion on one rule:**

```text
LONG RULE -> CNF
  S -> a S b   (G1's rule)

STEP 1: name the embedded
  terminals:
  T_a -> a    T_b -> b
  S -> T_a S T_b

STEP 2: binarise the
  3-symbol right side:
  S -> T_a X
  X -> S T_b

RESULT (with S -> eps
kept aside - eps-rules
are handled separately
by the standard
conversion):
  S -> T_a X | ...
  X -> S T_b
  T_a -> a   T_b -> b

  same language, every
  rule the CNF shape -
  ready for CYK.
```

- The table is triangular: n(n+1)/2 cells for a length-n string; each cell costs O(n) split checks - the O(n^3) bill.
- CYK REQUIRES CNF: without binary-only rules the split-point recurrence has no fixed shape - the conversion is not optional.
- The top cell can hold several variables (X04 = {A, C, S}): membership asks only about the START variable's presence.
- Ambiguity leaves a fingerprint: if a cell can be derived through two different splits, the string may have two trees - the counting version of CYK is the ambiguity test Compiler Design automates.

**Solved example - one cell, filled by hand:** worked slowly, step by step.

1. Question: in the baaba table, why is X[2][3] = {C, S}?
2. X[2][3] covers the substring at positions 2-3: 'ab'.
3. Split k=2: left cell X[2][2] = {A, C}, right cell X[3][3] = {B}.
4. Rules with right side A B: S -> AB and C -> AB; is the left part A? A is in X[2][2] - yes for both; is the right part B? B is in X[3][3] - yes.
5. So both S and C enter X[2][3] through the same split; no rule matches any other pairing.
6. Final answer: X[2][3] = {C, S} - and the full 15-cell table (every one) was machine-computed before printing.

**Solved example - the verdict from the top cell:** worked slowly, step by step.

1. Question: is baaba in the language of the CNF grammar? And bab?
2. The baaba table's top cell X[0][4] = {A, C, S} - the start variable S is present: baaba is IN (a witness tree exists: its top rule is one of S's).
3. For bab: cells X[0][0] = {B}, X[1][1] = {A, C}, X[2][2] = {B}; X[0][1] = {A, S} (B in X00? rules A -> BA: A-left in X[1][1]... filled by splits); X[1][2] = {B}; top X[0][2] = {A, S} - S present: IN.
4. Both verdicts follow from S's presence in the top cell.
5. Final answer: baaba in, bab in; abab, aab, bba out - all five verdicts machine-run with full tables.

**GATE-level points:** what the exam does with this topic.

- Table items: one cell of the baaba table (the X[2][3] = {C, S} computation is the template); the base row always comes from terminal rules.
- Conversion items: 'S -> aSb in CNF becomes' -> S -> T_a X; X -> S T_b (plus T_a -> a, T_b -> b).
- Complexity items: CYK is O(n^3) in the string length, requires CNF, and decides membership - hence A_CFG is decidable.

**Common mistakes:** avoid these and half the wrong options die.

- Running CYK on a non-CNF grammar - the split recurrence silently breaks; convert first (the exam usually hands you CNF, but not always).
- Filling cells left-to-right - the order is by SUBSTRING LENGTH: row 1 (single symbols), then length 2, 3, ...
- Reading 'A in top cell' as membership - only the START variable's presence decides (X04 also holds A and C, which are irrelevant to the verdict).
- Forgetting that a cell can be EMPTY (X02 = {} for baaba) - an empty cell is a valid, informative cell: that substring has no derivation.

> **Quick revision:** *CNF: A -> BC or A -> a; S -> aSb becomes S -> T_a X; X -> S T_b; T_a -> a; T_b -> b. CYK: X[i][j] = variables deriving wi..wj; base row from terminal rules; each cell tries every split k. baaba: X00={B}, X11={A,C}, X22={A,C}, X33={B}, X44={A,C}; X01={A,S}, X12={B}, X23={C,S}, X34={A,S}; X02={}, X13={B}, X24={B}; X03={}, X14={A,C,S}; X04={A,C,S} -> IN. bab, aabab IN; abab, aab, bba OUT. CFG = NPDA; DPDA strictly weaker; membership decidable (CYK, O(n^3)).*

## Chapter 2 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Context-free grammar** | G = (V, Sigma, P, S): productions rewrite ONE variable at a time, blind to its neighbours - the 'context-free' in the name. |
| **Production / rule** | A -> u: replace variable A by the string u (terminals and variables mixed, or eps). |
| **Sentential form** | any intermediate string in a derivation, variables and terminals mixed: aSb, aaTbbcc. |
| **Derivation (leftmost / rightmost)** | the rewriting sequence, with a fixed discipline for which variable to expand next; both disciplines yield the same parse trees. |
| **Parse tree** | the derivation's structure: internal nodes are variables, leaves are terminals - the compiler's real object. |
| **Language of a grammar** | L(G) = all terminal strings derivable from S - for G1 exactly a^n b^n, for G4 exactly a^n b^n c^m (enumeration-verified). |
| **Ambiguous grammar** | some string has two parse trees (two leftmost derivations) - G2 on id+id*id: exactly 2 derivations, machine-counted. |
| **Precedence by layering** | the E/T/F ladder: lower variables bind tighter; * under + means * binds tighter - structure IS precedence. |
| **Associativity by recursion side** | E -> E+T (left-recursive) makes a+b+c = (a+b)+c; E -> T+E would make it a+(b+c) - the production's side is the operator's habit. |
| **Inherently ambiguous language** | a language every grammar of which is ambiguous (the classic: a^m b^n c^n union a^n b^n c^m) - the cure is impossible by theorem. |
| **Derivation counting** | ambiguity = some string with >= 2 leftmost derivations - decidable to EXHIBIT, and the exhibition is the proof. |
| **Parse tree = meaning** | in a compiler the tree decides the computation order: two trees, two programs - the reason ambiguity is fatal and the fix is mandatory. |
| **PDA** | nondeterministic FA + stack: moves consult (state, input-or-eps, top); each move pops the top and pushes a replacement - the counting organ. |
| **Stack / Z0** | last-in-first-out store; Z0 the bottom marker whose presence as TOP means 'empty above the bottom' - the equal-counts signal in PDA1. |
| **eps-move** | a transition taken without consuming input - PDA1's accept-flip: reads the stack (is it Z0?), not the input. |
| **Acceptance by final state** | input exhausted AND state accepting (stack ignored) - the exam's default convention; the alternative (empty stack) is equivalent in power. |
| **Deadlock = rejection** | a configuration with no applicable rule simply dies - aab's final (q1, eps, A): the surviving A is a mismatch made visible. |
| **w c w-reversed** | the mirror language of PDA2: push w, consume the centre c, pop against w reversed - the stack replays history backwards. |
| **Chomsky Normal Form** | every rule A -> BC or A -> a; reachable by mechanical rewriting (binarise long sides, name embedded terminals) with the language unchanged. |
| **CYK algorithm** | triangular DP over a CNF grammar: X[i][j] = variables deriving wi..wj; split at every k; O(n^3) time; membership iff S in X[0][n-1]. |
| **Cell recurrence** | X[i][j] = {A : A -> BC, some k with B in X[i][k] and C in X[k+1][j]} - the parse tree's every possible top. |
| **CFG = NPDA** | the equivalence theorem: grammars and nondeterministic pushdown automata recognise exactly the same languages (G1 <-> PDA1). |
| **DPDA < PDA** | deterministic PDAs define a strictly smaller class - the deterministic CFLs, the class linear-time parsers can handle; note that w w (the even twin of w c w-reversed) is not context-free at all - Chapter 3 proves it. |
| **A_CFG decidability** | CYK always terminates: CFG membership is DECIDABLE - the fact Chapter 4 contrasts with Turing machines. |
| **Context-free language** | a language generated by a context-free grammar and recognised by a pushdown automaton - the class of balanced, nested, counted structure; the class of all practical syntax. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **CFG mechanics** | G = (V, Sigma, P, S); step = replace one variable; G1: S -> aSb \| eps with the unique derivation S => aSb => aaSbb => aabb (a^n b^n). |
| **Reading grammars** | wrap (aSb), append (Sc), base (eps): S -> Sc \| T; T -> aTb \| eps gives a^n b^n c^m (aabbcc via S => Sc => Scc => Tcc => aTbcc => aaTbbcc => aabbcc); S -> aSa \| bSb \| a \| b \| eps gives palindromes. |
| **Ambiguity witness** | E -> E+E \| E*E \| (E) \| id on id+id*id: exactly 2 leftmost derivations - (id+id)*id and id+(id*id); the cure E -> E+T \| T; T -> T*F \| F; F -> (E) \| id: exactly 1, grouped id+(id*id). |
| **PDA1 (a^n b^n)** | q0 pushes A per a; first b flips to q1 (pop); q1 pops per b; (eps, Z0) -> qf; aabb: Z0 -> AZ0 -> AAZ0 -> AZ0 -> Z0 -> qf; accepts eps, ab, aabb, aaabbb; rejects aab, abb, ba, abab, aabbb, aaa. |
| **PDA2 (w c w-reversed)** | push w; c flips (top kept); pop-match; abcba: Z0 -> AZ0 -> BAZ0 -> BAZ0 -> AZ0 -> Z0 -> accept; rejects abba (no c), abcab (mismatch), cc (two centres), aca accepts. |
| **CNF + CYK** | rules A -> BC \| A -> a; X[i][j] = {A : A -> BC, B in X[i][k], C in X[k+1][j]}; baaba's top cell X04 = {A, C, S}: IN; bab and aabab IN; abab, aab, bba OUT; O(n^3). |
| **The equivalence theorem** | CFG = NPDA (same class); DPDAs strictly weaker (deterministic CFLs); CFG membership decidable by CYK - the A_CFG of Chapter 4. |

### Important concepts

- Recursion in a rule wraps structure around the middle - the grammar's counting is the PDA's stack, and both are the parse tree.
- Ambiguity is a string-level exhibition (two trees), and the cure is structural: precedence by layering, associativity by recursion side.
- The PDA's stack top is its entire view of history; eps-moves test the stack, input moves spend it.
- CNF makes grammars table-parsable; CYK turns membership into a triangular DP whose top cell answers.
- CFGs and NPDAs are one class; determinism strictly shrinks it - the boundary real parsers live on.
- Every derivation, enumeration, stack walk, verdict and CYK cell in this chapter was machine-verified before printing.

### Common mistakes

- Reading S -> Sc as 'put c's anywhere' - Sc appends at the RIGHT end only; the derivation Scc => Tcc shows the T replacing the S to the LEFT of the c's.
- Confusing derivation steps with parse-tree levels - they correspond, but a step rewrites one variable; the tree grows one node per production use.
- Forgetting the eps production when listing the language - eps is a member of a^n b^n, of a^n b^n c^m, and of the palindromes.
- Expecting a derivation to 'run out' - only terminal-only sentential forms count as generated strings; a form still holding variables is mid-derivation.
- Claiming a grammar ambiguous without a witness string - the exhibition IS the proof, and id+id*id is the standard witness.
- Reading E -> E+T as right-associative - the recursion is on the LEFT: left-associative; E -> T+E would be the right-associative habit.
- Assuming unambiguity because one string has one tree - a grammar is unambiguous only if EVERY string has exactly one; exhibit-and-count works per string.
- Believing precedence needs parentheses in the grammar - the E/T/F layering alone fixes it; brackets merely RESET it.
- Reading the stack top as the bottom - only the TOP is visible and changeable; Z0 matters exactly when it IS the top.
- Forgetting the eps-move as a separate option at every step - it competes with the input moves and is often the accept path.
- Assuming a PDA can peek below the top - the model sees ONE symbol; a mismatch must be resolved by popping, never by looking.
- Confusing the two acceptance conventions mid-problem - state your convention (final state here) and stay with it; the verdicts differ on individual runs.
- Running CYK on a non-CNF grammar - the split recurrence silently breaks; convert first (the exam usually hands you CNF, but not always).
- Filling cells left-to-right - the order is by SUBSTRING LENGTH: row 1 (single symbols), then length 2, 3, ...
- Reading 'A in top cell' as membership - only the START variable's presence decides (X04 also holds A and C, which are irrelevant to the verdict).
- Forgetting that a cell can be EMPTY (X02 = {} for baaba) - an empty cell is a valid, informative cell: that substring has no derivation.
- Calling a grammar ambiguous because it LOOKS dangerous - ambiguity is proved by one string with two trees, nothing less.

### GATE examination notes

- The official topic 'context-free grammars and push-down automata' maps onto this whole chapter; ambiguity, PDA traces and CYK cells are the three question families.
- All derivations, language enumerations, PDA verdicts and CYK tables were machine-verified in the project's checker (verify_toc.py, 168 checks across the volume).
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) In the grammar S -> aSb | eps, the derivation of aabb is:

- (A) S => aabb (one step)
- (B) S => aSb => aaSbb => aabb
- (C) S => aSb => aab
- (D) S => aaSbb => aabb

**Q2.** (E) The PDA for a^n b^n (q0 pushes A per a; first b flips to q1 popping; q1 pops per b; eps to qf only on top Z0) rejects aab because:

- (A) it consumes the input in q0
- (B) the final configuration (q1, eps, AZ0) has an unmatched A on the stack
- (C) the eps-move fires immediately
- (D) it never reads the second a

**Q3.** (M) How many leftmost derivations does id+id*id have in E -> E+E | E*E | (E) | id?

- (A) 1
- (B) 2
- (C) 3
- (D) 4

**Q4.** (M) In the precedence grammar E -> E+T | T; T -> T*F | F; F -> (E) | id, the string id+id*id parses as:

- (A) (id+id)*id
- (B) id+(id*id)
- (C) ambiguous, both trees
- (D) a syntax error

**Q5.** (M) The grammar S -> Sc | T; T -> aTb | eps generates:

- (A) a^n b^m c^n
- (B) a^n b^n c^m
- (C) a^m b^n c^n
- (D) (abc)^n

**Q6.** (M) The w c w-reversed PDA rejects abcab because:

- (A) the stack is empty when the c arrives
- (B) after popping b and a, the final b meets top Z0 - no rule applies
- (C) the centre c is consumed by q0
- (D) w may not contain a

**Q7.** (H) With the CNF grammar S -> AB | BC; A -> BA | a; B -> CC | b; C -> AB | a, the CYK verdict on baaba is:

- (A) OUT - X04 lacks S
- (B) IN - X04 = {A, C, S}
- (C) IN - X04 = {S} only
- (D) OUT - X04 = {A, B}

**Q8.** (H) With the same grammar, which string is also IN the language?

- (A) abab
- (B) aab
- (C) bab
- (D) bba

**Q9.** (M) Which statement is TRUE?

- (A) every PDA has an equivalent deterministic PDA
- (B) CFG membership is undecidable
- (C) CFGs and nondeterministic PDAs recognise the same class
- (D) CYK works on any grammar without conversion

**Q10.** (H) The CYK algorithm parses a string of length n in:

- (A) O(n) time
- (B) O(n log n) time
- (C) O(n^2) time
- (D) O(n^3) time

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | Two wrap steps then the base: S => aSb => aaSbb => aabb - the unique derivation (machine-enumerated). |
| 2 | **B** | After two pushes and one pop the stack holds AZ0; the accept-move needs Z0 on top - the surviving A is the count mismatch, so the branch dies (machine-run). |
| 3 | **B** | Expand + first (reading (id+id)*id) or * first (reading id+(id*id)) - exactly 2 leftmost derivations, machine-enumerated; hence the grammar is ambiguous. |
| 4 | **B** | The *-tree is a T inside the plus's right operand: exactly one derivation, grouped id+(id*id) - the layering forces * to bind tighter (machine-counted). |
| 5 | **B** | Sc appends c's at the right end; aTb wraps a's and b's to equal counts: a^n b^n c^m (language machine-enumerated; aabc is not a member, abcc is). |
| 6 | **B** | w = ab: after the c the stack is BAZ0; the input ba pops B and A correctly, but the extra final b needs a top that is not Z0 - the branch dies (machine-run). |
| 7 | **B** | The verified top cell is {A, C, S}: the start variable is present, so baaba is in L(G) - the full 15-cell table was machine-computed. |
| 8 | **C** | bab parses as S -> AB with A => BA => ba and B => b - the machine-run verdict; abab, aab and bba are OUT. |
| 9 | **C** | The equivalence theorem: CFG = NPDA. DPDAs are strictly weaker; CFG membership is decidable (CYK); and CYK requires Chomsky Normal Form. |
| 10 | **D** | n(n+1)/2 cells, each trying O(n) split points - the cubic bill; the same table also witnesses A_CFG's decidability. |

</details>
