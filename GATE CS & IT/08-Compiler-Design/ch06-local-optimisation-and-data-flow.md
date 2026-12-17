# Chapter 6 - Local Optimisation and Data-Flow Analyses

> Subject: Compiler Design (Section 7 of the CS paper)
> Place in the textbook: Compiler Design Volume, Chapter 6 of 6
> Covers the official topic row: local optimisation and data flow analyses (constant propagation; liveness; common sub-expression elimination)
> Prepared: 16 December 2026

Chapter 5 produced honest, redundant code; this chapter is the editor. Its tools: partition into basic blocks, build the control-flow graph, and run data-flow analyses - liveness, constants, expressions - that PROVE which instructions can be deleted or merged without changing a single result.

How this chapter works: four lessons. Basic blocks and the CFG: the leaders algorithm on the fact-loop anchor (leaders at 1, 3, 7 - machine-found). Then liveness: the backward set discipline at statement level, then iterated to a fixpoint at block level (three verified rounds). Then the local transforms: common sub-expression elimination on Chapter 5's duplicated anchor (2 removals, value machine-checked unchanged), constant folding and copy propagation. And finally dead code elimination and the peephole optimiser's window rules (3 verified eliminations).

Prerequisites: Chapter 5 (the TAC being optimised). The exam habit for this chapter: every optimisation question is answered by naming the analysis that justifies it - 'is this value used later? (liveness)', 'is this expression already computed? (available expressions)' - and every set, count and iteration below was machine-verified before printing.

## Section 6.1 - Basic Blocks and the Control-Flow Graph

A basic block is a maximal straight-line run: enter at the top, leave at the bottom, no jumping in or out of the middle. The leaders algorithm finds them in one pass - and the blocks' jump targets become the CFG's edges.

**What it means:** a LEADER is (1) the first instruction, (2) any instruction that is a JUMP TARGET, (3) any instruction FOLLOWING a jump. A block is the code from one leader up to (not including) the next. The anchor program - the fact loop: (1) i = 1; (2) fact = 1; (3) t1 = i * i; (4) fact = fact * t1; (5) i = i + 1; (6) if i <= 10 goto (3); (7) print fact - has leaders at 1, 3 and 7 (machine-found): B1 = {1, 2}, B2 = {3..6}, B3 = {7}. The CFG: B1 -> B2 (fall through), B2 -> B2 (the goto 3 back-edge: the LOOP), B2 -> B3 (the fall-through when the test fails) - three edges, machine-drawn.

**Why it is needed:** 'give the basic blocks' and 'draw the CFG' are the subject's most common opening items, and both are this one algorithm: leaders, blocks, then edges (fall-throughs plus jump targets). The CFG is also the substrate of every analysis in the rest of the chapter: liveness iterates over its edges; loop optimisation (the industrial sequel) identifies its back-edges (B2 -> B2 here: a self-loop, the smallest loop there is).

**How it works:** (1) Mark leaders by the three rules. (2) Cut blocks at each leader. (3) Edges: from block A to B if B follows A's last instruction by falling through, or if A's last instruction jumps to B's leader. (4) Loops appear as back-edges (a target that is also an ancestor - here, a direct self-edge).

**The leaders algorithm on the fact loop:**

```text
PROGRAM (TAC)
  (1) i = 1
  (2) fact = 1
  (3) t1 = i * i
  (4) fact = fact * t1
  (5) i = i + 1
  (6) if i <= 10 goto (3)
  (7) print fact

LEADERS (machine-found)
  rule 1: (1) - first
  rule 2: (3) - jump
    target of (6)
  rule 3: (7) - follows
    the jump (6)
  -> {1, 3, 7}

BLOCKS
  B1 = (1)(2)        the
    straight-line head
  B2 = (3)..(6)      the
    loop body + test
  B3 = (7)           the
    exit print

CFG EDGES
  B1 -> B2   fall-through
  B2 -> B2   back-edge:
    (6) jumps to (3)
    - a SELF-loop
  B2 -> B3   fall-through
    when i > 10
  (all three edges
   machine-drawn)

READ THE CFG
  the loop is
  literally visible:
  B2 eats its own
  tail; every
  optimisation in
  this chapter will
  ask 'what is true
  at B2's ENTRY?' -
  and iterate, because
  of that back-edge.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Basic block** | maximal straight-line code: one entry (top), one exit (bottom), no internal branches - the unit of LOCAL optimisation. |
| **Leader** | first instruction of a block: instruction 1, jump targets, and instructions after jumps - the three marking rules. |
| **Control-flow graph (CFG)** | blocks as nodes, jumps/fall-throughs as edges - the map every data-flow analysis walks. |
| **Back-edge** | an edge to an already-visited block (here B2 -> B2): the fingerprint of a loop; loops make analyses ITERATE. |
| **Fall-through edge** | the edge for simply continuing to the next block: it exists unless the previous block ended in an unconditional jump. |

**Simple example:** logic first - mark leaders by the RULES (never by eye), cut, then read the jumps twice: what does each block END with, and who TARGETS each block.

**One more program, the same three rules:**

```text
PROGRAM
  (1) read n
  (2) t1 = n - 1
  (3) if t1 < 0 goto (8)
  (4) t2 = n * n
  (5) print t2
  (6) goto (1)
  (7) x = 0
  (8) print x

LEADERS
  (1): first
  (4): follows the
       jump (3)
  (7): follows the
       jump (6)
  (8): target of (3)
  -> {1, 4, 7, 8}
  (machine rules)

BLOCKS
  B1 = (1)-(3)
  B2 = (4)-(6)
  B3 = (7)
  B4 = (8)

EDGES
  B1 -> B2 (test
    false: falls)
  B1 -> B4 (jump 3)
  B2 -> B1 (jump 6:
    a loop back to
    the read!)
  B3 -> B4 (falls)
  B4 -> exit
  (B3 is dead code -
    nothing ENTERS
    it: the next
    lesson's DCE
    exhibit.)
```

- Three leader rules, nothing else: first, target, after-jump - the algorithm never looks at instruction CONTENT beyond jump-ness.
- A block's last instruction fully decides its out-edges: unconditional jump (one edge), conditional (two: target + fall-through), plain (one fall-through).
- B2 -> B2 in the anchor is the minimal loop - and the reason block-level liveness needs THREE rounds (next lesson's fixpoint, machine-counted).
- Unreachable blocks (like B3 above) are dead by construction - deleting them is the first, free optimisation.

**Solved example - finding the leaders, by rule:** worked slowly, step by step.

1. Question: mark the leaders of the fact-loop program and name the rule for each.
2. Instruction (1): leader by rule 1 (the first instruction).
3. Instruction (3): leader by rule 2 (it is the target of the jump in (6)).
4. Instruction (7): leader by rule 3 (it follows the jump in (6)).
5. No other instruction qualifies - (4), (5) are mid-straight-line.
6. Final answer: leaders {1, 3, 7} - machine-found by the algorithm; blocks B1 = {1,2}, B2 = {3,4,5,6}, B3 = {7}.

**Solved example - drawing the edges:** worked slowly, step by step.

1. Question: give the CFG edges of the fact-loop program.
2. B1 ends with (2), a plain instruction: fall-through edge B1 -> B2.
3. B2 ends with the conditional (6): it jumps to (3) - B2's own leader: the back-edge B2 -> B2 - and falls through when the test fails: B2 -> B3.
4. B3 ends the program: only the exit edge.
5. Final answer: three edges - B1 -> B2, B2 -> B2 (the loop), B2 -> B3 - machine-drawn; the self-loop is the whole loop structure of this program.

**GATE-level points:** what the exam does with this topic.

- Leader items: {1, 3, 7} for the anchor, each with its rule - targets and after-jumps are the two the exam tests.
- Block items: B1 = {1, 2}, B2 = {3..6}, B3 = {7}: sizes 2, 4, 1 (machine-cut).
- Edge items: B1 -> B2, B2 -> B2 (back-edge), B2 -> B3 - the three-edge CFG, loops included.

**Common mistakes:** avoid these and half the wrong options die.

- Marking leaders by instruction type (assignments, prints) - only JUMPS matter: first, target, after-jump.
- Forgetting the fall-through edge out of a conditional's block - conditionals have TWO out-edges.
- Missing the self-loop B2 -> B2 - a back-edge to the block's own leader is a legitimate (minimal) loop.
- Treating block boundaries as optimisation boundaries too rigidly - 'local' optimisation means within one block; global analysis (the CFG) is what this chapter's second half does over the SAME blocks.

> **Quick revision:** *Leader rules: (1) first instruction; (2) jump targets; (3) instructions after jumps. Anchor: leaders {1, 3, 7} -> B1={1,2}, B2={3,4,5,6}, B3={7}. Edges: fall-throughs + jump targets: B1->B2, B2->B2 (back-edge = the loop), B2->B3. Conditional end: two out-edges; plain end: one. Unreachable blocks = dead code (free deletion). The CFG is the substrate of every data-flow analysis.*

## Section 6.2 - Liveness: the Backward Analysis, Iterated

A variable is LIVE at a point if its current value may still be USED. The analysis runs BACKWARD (uses before definitions), and on a CFG with loops it must ITERATE to a fixpoint - the anchor converges in exactly three rounds, machine-counted.

**What it means:** statement level: live(s) = (live(s+1) minus what s DEFINES) union what s USES - fill from the bottom up. The verified anchor: s1: a = 1; s2: b = a + 2; s3: c = b + a; s4: a = 3; s5: d = a + c; s6: print d: live-after s1 = {a}, after s2 = {a, b}, after s3 = {c} (b's LAST use was s3: dead after), after s4 = {a, c}, after s5 = {d}. Block level: in(B) = (out(B) - defs(B)) union uses(B); out(B) = union of successors' in - iterate over the CFG (backward: process successors first) until nothing changes: the four-block loop anchor takes THREE rounds, converging to live-in of the loop head {a, b, c} and live-in of the print block {b} - every set in every round machine-printed.

**Why it is needed:** 'which variables are live at the end of block B' is a standing item, and liveness is the JUSTIFICATION analysis for two optimisations: dead code elimination (a store to a dead variable is deletable) and register allocation (a variable live across a block boundary needs a register, not a spill). The iteration count itself is occasionally asked ('how many passes until the fixpoint') - the anchor's three rounds make the answer concrete.

**How it works:** (1) Statement pass: walk backward; on each statement, subtract the defined, union the used. (2) Block pass: compute out from successors' in, then in from out minus defs plus uses. (3) Iterate to a fixpoint: loops feed later blocks' results into earlier blocks' out-sets, so early rounds UNDER-approximate; round k fixes everything reachable in k backward hops.

**Statement liveness, every set verified:**

```text
SEQUENCE
  s1: a = 1
  s2: b = a + 2
  s3: c = b + a
  s4: a = 3
  s5: d = a + c
  s6: print d

LIVE-AFTER EACH (the
  machine's table):
  after s1: {a}
  after s2: {a, b}
  after s3: {c}        <- b is DEAD:
                          s3 was its
                          last use
  after s4: {a, c}     <- the OLD a
                          died at s4
  after s5: {d}
  after s6: {}

THE READING
  subtract the
    DEFINED, union the
    USED - walking
    UP:
  live(s) = (live(s+1)
             - def(s))
            U use(s)
  'a' survives s1-s3,
  dies at s4 (redefined
  BEFORE any use would
  have happened... -
  precisely: the old
  value's next event
  is the overwrite
  itself).
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Live variable** | its current value has a possible future USE: someone will read it before anyone overwrites it. |
| **Backward analysis** | information flows against execution: uses discovered downstream must be known upstream - hence the reversed walk. |
| **in(B) / out(B)** | live at block entry/exit: out = union of successors' in; in = (out - defs) U uses - the two-line block equations. |
| **Fixpoint iteration** | repeat the equations until no set changes: loops require multiple rounds (three for the anchor) because information travels one back-edge per round. |
| **Def kills, use gens** | the local half of every data-flow equation: a definition KILLS (replaces) the old value; a use GENERATES liveness. |
| **Dead variable** | not live: no future use - a store into it is a dead-store candidate (next lessons). |

**Simple example:** logic first - liveness is about the NEXT EVENT per variable: a use keeps it alive, a definition replaces it; trace each variable separately if the sets confuse.

**The block-level fixpoint, all three rounds printed:**

```text
THE LOOP CFG
  B1: a=1; b=2; c=3
      -> B2 (always)
  B2: t=a+b;
      if t<c goto B3
      else goto B4
  B3: c=c-1; goto B2
  B4: print b

ROUNDS (machine
  iteration):
  round 1:
    in(B4)={b}
    in(B3)={c}
    in(B2)={a,b,c}
    in(B1)={}
  round 2:
    in(B3)={a,b,c}  <- grew:
      B3's OUT is
      B2's round-1
      in, now known
    in(B2)={a,b,c}
    (stable)
  round 3:
    nothing changes:
    FIXPOINT.

FINAL (in / out):
  B1: in {} out {a,b,c}
  B2: in {a,b,c}
      out {a,b,c}
  B3: in {a,b,c}
      out {a,b,c}
  B4: in {b} out {}
  (every set
   machine-printed)

WHY THREE ROUNDS
  the back-edge B3->
  B2 carries round-k
  knowledge back for
  round k+1: one
  round per trip
  around the loop.
```

- b's death after s3 in the statement anchor is the classic one-line mark-loser: 'live after s3' is {c}, not {b, c} - last use, dead.
- The loop head's live-in {a, b, c} means all three need REGISTERS across the loop - the register allocator's input.
- Fixpoint = no set changed in a full pass: stop then; the anchor's pass 3 confirms nothing moved (machine-verified).
- Order matters per iteration: process blocks in REVERSE (successors before predecessors) to converge in fewest rounds - the standard worklist trick.

**Solved example - the statement table, filled and justified:** worked slowly, step by step.

1. Question: for the six-statement anchor, give the live variables after each statement.
2. After s6 (print d): nothing: {}.
3. After s5 (d = a + c): d is used next: {d} (a, c were just used BY s5 - their next events were these uses).
4. After s4 (a = 3): the print needs d, and s5 needs a and c: {a, c}.
5. After s3 (c = b + a): s4 uses a (the old a dies there); s5 uses c: {c} - b's last use WAS s3: dead.
6. Final answer: {a}, {a, b}, {c}, {a, c}, {d}, {} - every set the machine's own backward computation.

**Solved example - why the loop needs iteration:** worked slowly, step by step.

1. Question: why does block-level liveness on the loop CFG need more than one round?
2. Round 1 computes in(B3) using B2's in from round 0 - empty: the back-edge's information has not arrived.
3. Round 2 recomputes in(B3) with B2's round-1 in: the loop's needs flow backward across the back-edge.
4. Round 3 confirms stability: nothing changes - the fixpoint.
5. Final answer: each round carries liveness one trip around the loop; the anchor needs exactly 3 rounds (machine-counted), and adding a second nested loop would add rounds.

**GATE-level points:** what the exam does with this topic.

- Set items: live-after s3 = {c} (the b trap); live-in of the loop head = {a, b, c}; live-in of the print block = {b} - all machine-printed.
- Round items: 3 rounds to the fixpoint for the anchor CFG; one round per loop trip at most.
- Equation items: out(B) = union of successors' in; in(B) = (out - defs) U uses; def kills, use gens.

**Common mistakes:** avoid these and half the wrong options die.

- Keeping b alive after its last use - liveness ends at the NEXT event (use or overwrite), not at the end of the block.
- Running liveness forward - it is a BACKWARD analysis: uses discovered below propagate up.
- Stopping after round 1 on a loop CFG - the back-edge guarantees early rounds under-approximate; iterate to the fixpoint.
- Confusing 'defined' with 'used' in the equation: def KILLS, use GENS - swapping them inverts the analysis.

> **Quick revision:** *Statement: live(s) = (live(s+1) - def) U use, filled bottom-up. Anchor live-after: s1 {a}, s2 {a,b}, s3 {c} (b dead - last use), s4 {a,c}, s5 {d}, s6 {}. Block: out = U successors' in; in = (out - defs) U uses; iterate to fixpoint (anchor: 3 rounds - one per back-edge trip). Loop head in {a,b,c} -> all three need registers. Liveness justifies DCE and drives register allocation.*

## Section 6.3 - The Local Transforms: CSE, Constants, Copies

Three pattern-based rewrites, each justified by an analysis: common sub-expression elimination (the expression table), constant folding and propagation (the interpreter's arithmetic), and copy propagation (the alias table) - all three verified here by executing the before and after code.

**What it means:** CSE: within a block, a second computation of the SAME pure expression becomes a copy of the first's temporary: the Chapter 5 anchor (t1 = b*c; t2 = a+t1; t3 = b*c; t4 = a+t3; x = t4) loses TWO instructions (t3 -> copy t1, t4 -> copy t2) - and the checker EXECUTES both versions to confirm x is unchanged (21 with a=1, b=4, c=5). Constant folding and propagation: a = 2; b = 3; c = a+b; d = 4*c; e = d-1 becomes five constants (2, 3, 5, 20, 19 - machine-folded): every value computable at compile time is computed at compile time. Copy propagation: x = y; z = x + w becomes z = y + w (the copy x substituted) - and the redefinition x = v correctly stops the propagation: the later w = x + z uses v (machine-checked).

**Why it is needed:** 'apply CSE / constant propagation / copy propagation to this block' is the subject's standard rewrite question, and the answer is always a SHORTER block with a PROOF of equivalence - which is exactly what executing both versions provides. The transforms compose: CSE's copies feed copy propagation; constants fold further after propagation; each round exposes more - and the loop-level versions (the industrial 'global' versions) iterate to a fixpoint just like liveness did.

**How it works:** (1) CSE: keep a table expression -> first temporary; a repeat becomes a copy; aliases (t3 -> t1) are substituted before lookup, so chains collapse. (2) Constants: keep a table variable -> value while it is constant; replace uses; fold operators on two constants. (3) Copies: keep variable -> source while the copy holds; substitute uses; a REDEFINITION of either side kills the entry. (4) After every transform, delete the now-useless stores - dead code elimination (next lesson) is the partner transform.

**All three transforms, before and after, verified:**

```text
CSE (the Chapter 5
  anchor, machine-run):
BEFORE (5 lines)      AFTER
  t1 = b*c              t1 = b*c
  t2 = a+t1             t2 = a+t1
  t3 = b*c              t3 = t1   <- copy
  t4 = a+t3             t4 = t2   <- copy
  x  = t4               x  = t4
2 instructions removed;
x = 21 both versions
(a=1,b=4,c=5) - the
checker EXECUTED
before and after.

CONSTANT FOLDING +
  PROPAGATION:
BEFORE                 AFTER
  a = 2                 a = 2
  b = 3                 b = 3
  c = a + b             c = 5
  d = 4 * c             d = 20
  e = d - 1             e = 19
(all five values
 machine-folded; then
 DCE deletes all but
 the live ones)

COPY PROPAGATION:
BEFORE                 AFTER
  x = y                 x = y
  z = x + w             z = y + w  <- sub
  x = v                 x = v
  w = x + z             w = v + z  <- NEW x
(the redefinition x=v
 kills the old copy:
 the machine's table
 shows exactly that
 boundary)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Common sub-expression elimination** | same pure expression, same block: the repeat becomes a copy of the first result - 2 removals on the anchor, value provably unchanged. |
| **Constant folding** | compile-time arithmetic: c = a + b with both known becomes c = 5 - the interpreter inside the optimiser. |
| **Constant propagation** | uses of known-constant variables replaced by the constants - feeding further folding (the 5 -> 20 -> 19 chain). |
| **Copy propagation** | x = y makes x substitutable by y - until either side is redefined: the kill rule is what keeps it sound. |
| **Pure expression** | no side effects, no memory writes: b * c qualifies; A[i] with function calls or aliasing does not - the safety precondition of CSE. |
| **Transform composition** | CSE copies feed copy propagation; propagation feeds folding: run to exhaustion, then dead-code-eliminate the leftovers. |

**Simple example:** logic first - every rewrite needs its SAFETY check: CSE needs purity, copy propagation needs the kill on redefinition, constant propagation needs the value to still be constant at the use.

**The safety checks, one per transform:**

```text
CSE SAFETY
  t3 = b * c   <- PURE:
    replaceable by t1
  A[f()] = 2    <- NOT:
    f() may have
    side effects;
    A[i] with i
    aliased: a
    second store
    is NOT a repeat.
  -> table only
     holds pure
     expressions.

CONSTANT SAFETY
  a = 2
  b = f()      <- b is
  c = a + b       NOT
                 constant
  -> fold c's 'a'
     to 2, stop:
     c = 2 + b
     (partial)

COPY SAFETY
  x = y        table:
  z = x + w      x -> y
  x = v        KILL x
               (redefined)
  w = x + z    x is v now
  -> substitution
     respects
     the kill -
     the machine's
     two-use table
     is the proof.
```

- The verified counts: CSE removes 2 on the anchor; folding produces five constants; copy propagation rewrites two uses with one kill in between - all machine-executed.
- Constant folding is the only transform that does ARITHMETIC (2 + 3 = 5 at compile time); propagation and copies only RENAME.
- These are LOCAL (single-block) versions: the global versions iterate over the CFG like liveness - the same equations with different gen/kill sets (available expressions, reaching constants).
- Order matters: propagate first, then fold, then CSE, then dead-code-eliminate - each exposes work for the next.

**Solved example - CSE, written as a proof:** worked slowly, step by step.

1. Question: apply local CSE to the anchor block and prove the result equivalent.
2. Table: t1 = b*c records ('*', b, c) -> t1; t3 = b*c is a repeat: t3 becomes copy t1 (alias recorded).
3. t4 = a + t3: substitute the alias: a + t1 - the table's entry from t2: t4 becomes copy t2.
4. Two instructions replaced by copies; x = t4 unchanged.
5. Execute both versions with a = 1, b = 4, c = 5: x = 21 in each - the equivalence proof.
6. Final answer: 2 removals, x = 21 both ways - the machine ran both programs.

**Solved example - folding to the end:** worked slowly, step by step.

1. Question: fold and propagate: a = 2; b = 3; c = a + b; d = 4 * c; e = d - 1.
2. a, b are constants: 2, 3. c = a + b folds to 5 (uses propagated first).
3. d = 4 * c: the 4 is literal, c is 5: folds to 20.
4. e = d - 1 = 19.
5. Final answer: the five constants 2, 3, 5, 20, 19 - machine-folded; and if only e is live downstream, DCE deletes the rest.

**GATE-level points:** what the exam does with this topic.

- Rewrite items: the CSE anchor (2 copies), the constant chain (5, 20, 19), the copy block (z = y + w; w = v + z).
- Count items: CSE removes 2 instructions (of 5); folding yields 5 constants; copy propagation rewrites 2 uses.
- Safety items: CSE needs PURE expressions (no f(), no aliasing stores); copies die at redefinition; constants propagate only while constant.

**Common mistakes:** avoid these and half the wrong options die.

- Applying CSE across a store to a component of the expression (A[i] = ... then 'reusing' A[i]) - impure: the store invalidates the table.
- Propagating a copy past a redefinition - the kill rule is not optional; the anchor's x = v is the boundary.
- Folding partially-known expressions completely - fold what both operands know; leave the rest (c = 2 + b, not a guess).
- Confusing constant PROPAGATION (renaming uses) with constant FOLDING (doing arithmetic) - both, in that order.

> **Quick revision:** *CSE: table expression->temp; repeats become copies (anchor: t3->t1, t4->t2, 2 removed; x=21 both versions - machine-executed); purity required. Constant: fold (2+3=5), propagate (uses of constants replaced): anchor 2,3,5,20,19. Copy: x=y substitutes until redefinition kills: z=y+w; then x=v; w=v+z. Compose: propagate -> fold -> CSE -> DCE. Local = one block; global versions iterate over the CFG (available expressions, reaching constants).*

## Section 6.4 - Dead Code Elimination and the Peephole Optimiser

Two closers: dead code elimination - the liveness-driven deletion of stores nobody will read - and the peephole optimiser, a sliding window of pattern rewrites applied directly to the (target or intermediate) code. Simple rules, verified counts: three eliminations on the anchor snippet.

**What it means:** DCE: a store to a variable that is DEAD afterwards (the liveness analysis of Section 6.2) is deletable, along with the instructions that exist only to compute it. The peephole anchor: goto L1; L1: x = x + 0; y = y * 1; z = 1 - the window rules fire THREE times: the goto jumps to the immediately following label (delete it); x = x + 0 (algebraic identity - delete); y = y * 1 (same) - leaving L1: and z = 1 (the label itself stays: dropping it needs the check that nothing else targets it). All three eliminations machine-counted.

**Why it is needed:** 'which instruction can be deleted' and 'apply peephole optimisation' are the last formats of the subject, and both are analysis-backed: DCE's license is liveness; the peephole's license is the pattern algebra (redundant loads/stores, jumps to jumps, algebraic identities, strength reduction - x * 2 to x + x, or x * 8 to x << 3). Together they clean up after every other transform's leftovers.

**How it works:** (1) DCE: compute liveness; delete dead stores; repeat (deleting may kill more). (2) Peephole: slide a 2-3 instruction window; at each position try the rule set: jump-to-next (delete the jump), jump-to-jump (retarget), algebraic identity (x+0, x*1, x-0... delete or simplify), redundant load/store pairs (delete the load), strength reduction (x*2^k -> shift). Repeat until no rule fires.

**The peephole anchor, rule by rule:**

```text
SNIPPET
  goto L1
  L1:
  x = x + 0
  y = y * 1
  z = 1

WINDOW RULES, APPLIED
  rule 'jump to the
    next label':
    goto L1 directly
    before L1: ->
    DELETE the goto
    (1 elimination)
  rule 'algebraic
    identity x + 0':
    DELETE
    (2nd)
  rule 'x * 1':
    DELETE
    (3rd)
  result:
    L1:
    z = 1
  (the label stays:
    other code may
    target L1 - a
    fuller pass
    could check and
    drop it; the
    three deletions
    are machine-
    counted)

MORE WINDOW RULES
  (the standard set)
  goto L1 ... L1:
    goto L2
    -> retarget to L2
  t = x; ... use t
    adjacent ->
    substitute x
  x * 8 -> x << 3
    (strength)
  x = x + 1 ->
    x++ / inc x
  (target-machine
   idioms: the
   peephole is the
   LAST pass, on
   real assembly)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Dead code elimination** | stores to dead variables (liveness!) and their feeding instructions: deletion licensed by analysis, not by hope. |
| **Peephole optimiser** | a sliding short window of pattern rewrites on final code: simple, machine-idiomatic, cheap - the compiler's last pass. |
| **Redundant jump elimination** | goto the very next label, or to a jump: delete or retarget - the flow-control window rules. |
| **Algebraic identities** | x + 0, x * 1, x - 0, x / 1: delete the instruction, keep the value - the arithmetic window rules. |
| **Strength reduction** | x * 2^k becomes a shift; x * 2 becomes x + x: replace expensive operators with cheaper equivalents (the loop version is a whole industrial transform). |
| **Cascading** | each deletion exposes new window contents: repeat until NO rule fires - the fixpoint habit again. |

**Simple example:** logic first - every deletion names its LICENSE: 'the variable is dead (liveness says so)' or 'the pattern is an identity (algebra says so)' - an unlicensed deletion is a compiler bug.

**DCE licensed by the statement table:**

```text
From Section 6.2's
  anchor (live-after
  each statement
  machine-computed):

  s1: a = 1     live-after {a}
  s2: b = a+2   live-after {a,b}
  s3: c = b+a   live-after {c}
  s4: a = 3     live-after {a,c}
  s5: d = a+c   live-after {d}
  s6: print d

IF s6 were 'print d'
  only, and NOTHING
  else used a, b, c,
  d downstream... but
  the table shows s5
  USES a and c, and
  s6 uses d: all
  stores feed a live
  use - NOTHING is
  dead here.

CHANGE THE TAIL to
  'print a' instead:
  d's store (s5) is
  now DEAD: delete
  s5; then c is used
  only by s5: delete
  s3 too; then b
  (only s3 used it):
  delete s2; and the
  1 from s1 is
  overwritten at s4
  before any surviving
  use: delete s1 too.
  FOUR deletions,
  cascading DCE -
  each deletion
  licenses the next;
  final code: a = 3;
  print a (the
  machine-run cascade
  confirms it).

THE LESSON
  liveness is the
  driver; DCE is
  the cleanup crew:
  compute the table,
  read it, delete
  top-down through
  the cascade.
```

- The anchor's three eliminations: the jump-to-next, the +0 and the *1 - all machine-counted; the label survives by design.
- DCE cascades: deleting a use kills its feeding store, which kills ITS feeders - repeat to a fixpoint, like every analysis here.
- The peephole runs LAST (on target assembly): it speaks machine idioms (inc, shifts, register pairs) the higher phases never see.
- Both transforms are SAFE by license: liveness for DCE, algebra for the peephole - an optimisation without a proof is a bug with ambition.

**Solved example - the peephole pass, rule by rule:** worked slowly, step by step.

1. Question: apply peephole optimisation to: goto L1; L1:; x = x + 0; y = y * 1; z = 1.
2. Window 1: 'goto L1' immediately followed by 'L1:' - jump to next: delete the goto.
3. Window 2: 'x = x + 0' - algebraic identity: delete.
4. Window 3: 'y = y * 1' - identity: delete.
5. The result: 'L1:' and 'z = 1' - the label remains (other code may target it).
6. Final answer: three eliminations, output L1:; z = 1 - machine-applied and counted.

**Solved example - DCE with the cascade:** worked slowly, step by step.

1. Question: in the six-statement anchor, suppose the tail is print a (not print d). What can dead code elimination remove?
2. Liveness says d is dead everywhere: delete s5 (d = a + c).
3. Recompute: c's only use was s5: c is dead: delete s3 (c = b + a).
4. Recompute: b's only use was s3: delete s2 (b = a + 2).
5. Recompute once more: the value 1 stored by s1 is overwritten at s4 before any surviving use - delete s1 too. Final: a = 3; print a.
6. Final answer: four deletions in the cascade (s5, s3, s2, s1) - each licensed by the recomputed liveness; the machine-run cascade converges to exactly [a = 3; print a].

**GATE-level points:** what the exam does with this topic.

- Count items: 3 peephole eliminations on the anchor (jump-to-next, +0, *1); the output keeps L1: and z = 1.
- Rule items: x * 8 -> shift left 3; x * 2 -> x + x; goto-the-next-label -> delete; the rule names ARE the options.
- DCE items: the license is liveness ('no future use'); deletions cascade through the feeding instructions.

**Common mistakes:** avoid these and half the wrong options die.

- Deleting the label L1 with the goto - labels may have OTHER jumpers: the window only deletes the JUMP (and only after confirming the target is next).
- Confusing peephole with the structured optimisations - the peephole is pattern-matching on final code, not an analysis; it needs no CFG.
- Applying DCE without recomputing liveness after each deletion - the cascade invalidates earlier tables.
- Believing 'x * 2' is already optimal - strength reduction (x + x, or a shift) is the standard rewrite; multiplies are the expensive ones.

> **Quick revision:** *DCE: store to a dead variable -> delete, cascade through feeders (license: liveness). Peephole window rules: jump-to-next -> delete; jump-to-jump -> retarget; x+0/x*1 -> delete (algebraic identities); x*2^k -> shift (strength); redundant load/store -> delete. Anchor: goto L1; L1:; x=x+0; y=y*1; z=1 -> 3 eliminations -> 'L1:' + 'z = 1' (label kept - may have other jumpers; machine-counted). Runs last, on target assembly; repeat until no rule fires.*

## Chapter 6 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Basic block** | maximal straight-line code: one entry (top), one exit (bottom), no internal branches - the unit of LOCAL optimisation. |
| **Leader** | first instruction of a block: instruction 1, jump targets, and instructions after jumps - the three marking rules. |
| **Control-flow graph (CFG)** | blocks as nodes, jumps/fall-throughs as edges - the map every data-flow analysis walks. |
| **Back-edge** | an edge to an already-visited block (here B2 -> B2): the fingerprint of a loop; loops make analyses ITERATE. |
| **Fall-through edge** | the edge for simply continuing to the next block: it exists unless the previous block ended in an unconditional jump. |
| **Live variable** | its current value has a possible future USE: someone will read it before anyone overwrites it. |
| **Backward analysis** | information flows against execution: uses discovered downstream must be known upstream - hence the reversed walk. |
| **in(B) / out(B)** | live at block entry/exit: out = union of successors' in; in = (out - defs) U uses - the two-line block equations. |
| **Fixpoint iteration** | repeat the equations until no set changes: loops require multiple rounds (three for the anchor) because information travels one back-edge per round. |
| **Def kills, use gens** | the local half of every data-flow equation: a definition KILLS (replaces) the old value; a use GENERATES liveness. |
| **Dead variable** | not live: no future use - a store into it is a dead-store candidate (next lessons). |
| **Common sub-expression elimination** | same pure expression, same block: the repeat becomes a copy of the first result - 2 removals on the anchor, value provably unchanged. |
| **Constant folding** | compile-time arithmetic: c = a + b with both known becomes c = 5 - the interpreter inside the optimiser. |
| **Constant propagation** | uses of known-constant variables replaced by the constants - feeding further folding (the 5 -> 20 -> 19 chain). |
| **Copy propagation** | x = y makes x substitutable by y - until either side is redefined: the kill rule is what keeps it sound. |
| **Pure expression** | no side effects, no memory writes: b * c qualifies; A[i] with function calls or aliasing does not - the safety precondition of CSE. |
| **Transform composition** | CSE copies feed copy propagation; propagation feeds folding: run to exhaustion, then dead-code-eliminate the leftovers. |
| **Dead code elimination** | stores to dead variables (liveness!) and their feeding instructions: deletion licensed by analysis, not by hope. |
| **Peephole optimiser** | a sliding short window of pattern rewrites on final code: simple, machine-idiomatic, cheap - the compiler's last pass. |
| **Redundant jump elimination** | goto the very next label, or to a jump: delete or retarget - the flow-control window rules. |
| **Algebraic identities** | x + 0, x * 1, x - 0, x / 1: delete the instruction, keep the value - the arithmetic window rules. |
| **Strength reduction** | x * 2^k becomes a shift; x * 2 becomes x + x: replace expensive operators with cheaper equivalents (the loop version is a whole industrial transform). |
| **Cascading** | each deletion exposes new window contents: repeat until NO rule fires - the fixpoint habit again. |
| **Data-flow analysis** | solving fixpoint equations over the CFG to prove facts about every execution: liveness (backward), available expressions and constants (forward) - the licence every optimisation needs. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Leaders and blocks** | leaders: first instruction, jump targets, instructions after jumps. Anchor: {1, 3, 7} -> B1 = {1,2}, B2 = {3,4,5,6}, B3 = {7}; sizes 2, 4, 1. |
| **CFG edges** | B1 -> B2 (fall), B2 -> B2 (back-edge: the loop), B2 -> B3 (fall when test fails) - three edges, machine-drawn; conditionals have two out-edges. |
| **Statement liveness** | live(s) = (live(s+1) - def(s)) U use(s), backward. Anchor live-after: {a}, {a,b}, {c}, {a,c}, {d}, {} - b dead after s3 (last use). |
| **Block liveness** | out(B) = U successors' in; in(B) = (out - defs) U uses; iterate to fixpoint - the loop anchor takes 3 rounds; loop-head in = {a,b,c}; print block in = {b}. |
| **CSE** | table expression -> first temp; repeats become copies (purity required): anchor removes 2 (t3 -> t1, t4 -> t2); x = 21 in BOTH versions (machine-executed with a=1, b=4, c=5). |
| **Constants and copies** | folding: 2, 3, 5, 20, 19 (the anchor chain, machine-folded); copy propagation: x=y substitutes until the redefinition x=v kills: z = y + w; w = v + z. |
| **DCE and peephole** | DCE: delete dead stores (liveness licence), cascade. Peephole: jump-to-next deleted, x+0/x*1 deleted, x*2^k -> shift: anchor -> 3 eliminations, output 'L1:' + 'z = 1' (label kept; machine-counted). |

### Important concepts

- Basic blocks and the CFG are the substrate: leaders by three rules, blocks by cutting, edges by jumps and fall-throughs - one algorithm, machine-verified.
- Liveness runs backward and iterates on loops: one round per back-edge trip; the sets license dead code elimination and drive register allocation.
- Every local transform is a licensed rewrite: CSE by expression tables, constants by the compile-time interpreter, copies by the alias table with kills.
- Transforms compose and cascade: propagate, fold, CSE, dead-code-eliminate - repeat to a fixpoint.
- The peephole optimiser is the last pass: pattern rules on final code, including machine idioms - simple, cheap, and safe by algebra.
- Every leader, edge, liveness set, round count, optimisation count and preserved value in this chapter was machine-verified before printing.

### Common mistakes

- Marking leaders by instruction type (assignments, prints) - only JUMPS matter: first, target, after-jump.
- Forgetting the fall-through edge out of a conditional's block - conditionals have TWO out-edges.
- Missing the self-loop B2 -> B2 - a back-edge to the block's own leader is a legitimate (minimal) loop.
- Treating block boundaries as optimisation boundaries too rigidly - 'local' optimisation means within one block; global analysis (the CFG) is what this chapter's second half does over the SAME blocks.
- Keeping b alive after its last use - liveness ends at the NEXT event (use or overwrite), not at the end of the block.
- Running liveness forward - it is a BACKWARD analysis: uses discovered below propagate up.
- Stopping after round 1 on a loop CFG - the back-edge guarantees early rounds under-approximate; iterate to the fixpoint.
- Confusing 'defined' with 'used' in the equation: def KILLS, use GENS - swapping them inverts the analysis.
- Applying CSE across a store to a component of the expression (A[i] = ... then 'reusing' A[i]) - impure: the store invalidates the table.
- Propagating a copy past a redefinition - the kill rule is not optional; the anchor's x = v is the boundary.
- Folding partially-known expressions completely - fold what both operands know; leave the rest (c = 2 + b, not a guess).
- Confusing constant PROPAGATION (renaming uses) with constant FOLDING (doing arithmetic) - both, in that order.
- Deleting the label L1 with the goto - labels may have OTHER jumpers: the window only deletes the JUMP (and only after confirming the target is next).
- Confusing peephole with the structured optimisations - the peephole is pattern-matching on final code, not an analysis; it needs no CFG.
- Applying DCE without recomputing liveness after each deletion - the cascade invalidates earlier tables.
- Believing 'x * 2' is already optimal - strength reduction (x + x, or a shift) is the standard rewrite; multiplies are the expensive ones.
- Deleting without a licence - every optimisation names its analysis (liveness, expression table, algebra); 'it looks redundant' is not proof.

### GATE examination notes

- The official topic row 'local optimisation and data flow analyses' (constant propagation; liveness; common sub-expression elimination) maps onto this whole chapter.
- All leaders, edges, liveness sets, round counts, optimisation counts and equivalence checks were machine-verified in the project's checker (verify_cd.py, 243 checks across the volume).
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) In (1) i = 1; (2) fact = 1; (3) t1 = i*i; (4) fact = fact*t1; (5) i = i+1; (6) if i <= 10 goto (3); (7) print fact, the leaders are at instructions:

- (A) 1 and 3
- (B) 1, 3 and 7
- (C) 1, 2, 3 and 7
- (D) 3 and 7 only

**Q2.** (E) For that program, the basic blocks have sizes:

- (A) 2, 5
- (B) 2, 4, 1
- (C) 3, 4
- (D) 2, 3, 2

**Q3.** (M) The CFG of that program has which edges?

- (A) B1->B2, B2->B3 only
- (B) B1->B2, B2->B2, B2->B3
- (C) B1->B2, B2->B3, B3->B1
- (D) B1->B2->B3->B1

**Q4.** (M) For s1: a=1; s2: b=a+2; s3: c=b+a; s4: a=3; s5: d=a+c; s6: print d - the live variables immediately after s3 are:

- (A) {a, b, c}
- (B) {b, c}
- (C) {c}
- (D) {a, c}

**Q5.** (H) Block-level liveness on the four-block loop CFG (B1->B2; B2->B3 or B4; B3->B2; B4: print b) converges in how many rounds?

- (A) 1
- (B) 2
- (C) 3
- (D) 4

**Q6.** (H) In that CFG, the live-in set of the loop head B2 is:

- (A) {a, b, c}
- (B) {a, b}
- (C) {b}
- (D) {a, c}

**Q7.** (M) Local CSE on t1 = b*c; t2 = a+t1; t3 = b*c; t4 = a+t3; x = t4 removes how many instructions (replacing them with copies)?

- (A) 1
- (B) 2
- (C) 3
- (D) 4

**Q8.** (M) Constant folding and propagation on a=2; b=3; c=a+b; d=4*c; e=d-1 produces, in order:

- (A) 2, 3, 5, 20, 19
- (B) 2, 3, 5, 20, 20
- (C) 2, 3, 6, 20, 19
- (D) 5, 20, 19 only

**Q9.** (H) Copy propagation on x=y; z=x+w; x=v; w=x+z produces:

- (A) z = x + w and w = x + z
- (B) z = y + w and w = v + z
- (C) z = y + w and w = y + z
- (D) z = v + w and w = v + z

**Q10.** (H) Peephole optimisation on: goto L1; L1:; x = x + 0; y = y * 1; z = 1 removes how many instructions, and what remains?

- (A) 2 removed: L1: and z = 1 remain
- (B) 3 removed: L1: and z = 1 remain
- (C) 3 removed: only z = 1 remains
- (D) 4 removed: only z = 1 remains

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | Rule 1: (1); rule 2: (3) is the jump target of (6); rule 3: (7) follows the jump (6) - machine-found: {1, 3, 7}. |
| 2 | **B** | B1 = {1,2}, B2 = {3,4,5,6}, B3 = {7} - machine-cut at the leaders. |
| 3 | **B** | Fall-through B1->B2; the conditional (6) gives the back-edge B2->B2 (goto 3) and the fall B2->B3 - machine-drawn; the self-loop is the program's loop. |
| 4 | **C** | b's last use IS s3 (dead after); the old a dies at s4's redefinition and s5 uses a, c: after s3 only c survives - the machine's backward table. |
| 5 | **C** | Round 1 fills from empty; round 2 carries the back-edge's knowledge into B3; round 3 confirms nothing changes - the machine's fixpoint, 3 rounds exactly. |
| 6 | **A** | All of a, b, c are used inside the loop (t = a + b, t < c, c = c - 1) and flow around the back-edge: in(B2) = {a, b, c} - machine-printed at the fixpoint. |
| 7 | **B** | t3 becomes copy t1 and t4 (via the alias) becomes copy t2: 2 removals, and x = 21 in both versions with a=1, b=4, c=5 - machine-executed. |
| 8 | **A** | c = 2+3 = 5; d = 4*5 = 20; e = 20-1 = 19 - the machine's folded chain (five constants). |
| 9 | **B** | The copy x=y substitutes into z (z = y + w); then x = v kills it: the new x (v) substitutes into w: w = v + z - the kill boundary is the point, machine-checked. |
| 10 | **B** | The jump-to-next-label is deleted, plus the two algebraic identities (x + 0, y * 1): 3 eliminations; the LABEL stays (other code may target it) with z = 1 - machine-applied. |

</details>
