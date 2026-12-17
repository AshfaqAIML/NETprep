# Chapter 5 - Intermediate Code Generation

> Subject: Compiler Design (Section 7 of the CS paper)
> Place in the textbook: Compiler Design Volume, Chapter 5 of 6
> Covers the official topic row: intermediate code generation
> Prepared: 16 December 2026

Between the syntax tree and machine code sits the compiler's honest middle: THREE-ADDRESS CODE - at most one operator per instruction, explicit temporaries, labels instead of flow. Simple to generate (Chapter 3's schemes do it), simple to optimise (Chapter 6's dataflow), and the exam's most-countable artefact.

How this chapter works: four lessons. The TAC anatomy: the anchor a = b * -c + b * -c becomes six instructions, evaluated by the checker (a = -12 with b = 2, c = 3). Then arrays: the width-arithmetic of A[i] reads and writes, offsets verified. Then boolean expressions: numeric (compute then test) versus jump code (short-circuit) - one anchor evaluated both ways, comparison counts machine-run. And finally control flow (if/while translated, executed and counted), the quadruple/triple families, and type conversions.

Prerequisites: Chapters 2-3 (the tree the code comes from) and PDS Chapter 2 (expression evaluation). The exam habit for this chapter: TAC questions are COUNTING and TRACING questions - and every sequence, count and value below was executed by the project's checker before printing.

## Section 5.1 - Three-Address Code: One Operator at a Time

TAC's grammar is tiny: x = y op z, x = op y, x = y, if x relop y goto L, goto L, param/call/return - and that poverty is the point: every high-level statement falls apart into baby steps a machine can almost run.

**What it means:** each TAC instruction has AT MOST ONE operator; intermediate results get NAMED TEMPORARIES (t1, t2, ...); the anchor: a = b * -c + b * -c becomes: t1 = minus c; t2 = b * t1; t3 = minus c; t4 = b * t3; t5 = t2 + t4; a = t5 - SIX instructions, five temporaries... precisely four temporaries plus t5 (the plus result) = five temps total, one per instruction except the final copy. With b = 2, c = 3: t1 = -3, t2 = -6, t3 = -3, t4 = -6, t5 = -12, a = -12 - the checker's own execution.

**Why it is needed:** 'give the three-address code for this expression' is the chapter's standing item, and the translation is one rule set: one temporary per operator use, evaluate in the tree's bottom-up order (the Chapter 3 order). The anchor is also Chapter 6's raw material: its duplicated b * -c subtrees are exactly what common-subexpression elimination will remove - the two chapters share the exhibit deliberately.

**How it works:** (1) Walk the expression tree post-order (the desk calculator's order). (2) Each internal node emits ONE instruction: a temporary receives the operator applied to its children's values. (3) Unary minus: t1 = minus c (the minus operator). (4) The final temporary is copied into the target: a = t5. The full table, values included, below is machine-executed.

**The anchor expression, translated and executed:**

```text
SOURCE: a = b * -c + b * -c

TAC (6 instructions):
  1: t1 = minus c
  2: t2 = b * t1
  3: t3 = minus c
  4: t4 = b * t3
  5: t5 = t2 + t4
  6: a  = t5

EXECUTION (b = 2, c = 3;
  the checker's run):
  t1 = -3
  t2 = 2 * -3 = -6
  t3 = -3
  t4 = 2 * -3 = -6
  t5 = -6 + -6 = -12
  a  = -12
  (machine-verified)

THE READING RULES
  - one operator per
    line (minus, *,
    minus, *, +, copy)
  - temporaries are
    FRESH names: t3
    does NOT reuse t1
    (the optimiser
    may later merge
    them - Chapter 6)
  - the DUPLICATED
    subtree b * -c
    appears twice:
    lines 1-2 and 3-4
    - the CSE exhibit
    of the next
    chapter, planted
    here on purpose.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Three-address code** | at most one operator per instruction: x = y op z; explicit temporaries; labels for flow - the portable middle form. |
| **Temporary (t1, t2...)** | a compiler-generated name for one intermediate result: fresh per use, frame slots in practice (Chapter 4's temporaries field). |
| **Unary minus as operator** | t1 = minus c: even one-operand operations get their own instruction - the one-operator rule has no exceptions. |
| **Post-order emission** | the tree's children evaluate first: the code lists the deepest subexpressions first (t1, t2 before t5) - the Chapter 3 evaluation order, printed. |
| **Copy instruction** | a = t5: the final hand-off; the optimiser's COPY PROPAGATION (Chapter 6) exists to remove these. |

**Simple example:** logic first - one operator, one temporary, one line; the TAC for an expression is the annotated parse tree of Chapter 3 with prints replaced by temporary assignments.

**One more expression, same rules:**

```text
SOURCE: x = (a + b) * (a - b)

TAC:
  t1 = a + b
  t2 = a - b
  t3 = t1 * t2
  x  = t3

  4 instructions, 3
  temporaries - the
  brackets became
  NOTHING: the
  temporary names
  ARE the brackets.

THE SHAPE RULE
  every internal node
  of the expression
  tree = exactly one
  temporary = exactly
  one TAC line:
  nodes -> lines,
  always. Count the
  operators in the
  source: that IS the
  instruction count
  (minus the final
  copy).
```

- Instruction count = operator count (+ the final copy): the anchor has five operators (minus, *, minus, *, +) and one copy = six lines - machine-verified.
- Temporaries are fresh names, never reused by generation logic: t3 duplicates t1's WORK but not its NAME - reuse is the optimiser's decision (Chapter 6), not the generator's.
- TAC is machine-neutral: no registers, no word sizes - portability before efficiency, optimisation after.
- The same tree that evaluated to 19 in Chapter 3's calculator generates TAC with the same post-order shape - one tree, three views: values, prints, temporaries.

**Solved example - translating step by step:** worked slowly, step by step.

1. Question: give the three-address code for a = b * -c + b * -c, and the value of a with b = 2, c = 3.
2. Deepest left: the first -c: t1 = minus c.
3. Then its product: t2 = b * t1; the mirrored right side: t3 = minus c; t4 = b * t3.
4. The sum: t5 = t2 + t4; the hand-off: a = t5.
5. Execute with b = 2, c = 3: t1 = -3, t2 = -6, t3 = -3, t4 = -6, t5 = -12, a = -12.
6. Final answer: six instructions as printed; a = -12 - every value machine-executed by the checker.

**Solved example - counting before translating:** worked slowly, step by step.

1. Question: how many TAC instructions for x = (a + b) * (a - b)?
2. Count the operators: +, -, * = three internal nodes -> three temporary instructions.
3. Add the final copy into x: one more.
4. Total: 4 instructions, 3 temporaries.
5. Final answer: 4 lines (t1 = a + b; t2 = a - b; t3 = t1 * t2; x = t3) - the nodes-to-lines rule applied before writing a single line.

**GATE-level points:** what the exam does with this topic.

- Translation items: the anchor's six lines (t1 = minus c ... a = t5) - the model answer.
- Count items: 5 operators + 1 copy = 6 instructions; 5 temporaries; (a+b)*(a-b) -> 4 instructions.
- Value items: with b = 2, c = 3: a = -12 (machine-executed) - options love 12, -6 and -3.

**Common mistakes:** avoid these and half the wrong options die.

- Two operators in one line ('t1 = b * -c') - the minus needs its own instruction: that is the entire definition of three-address.
- Reusing t1 for the second -c at GENERATION time - fresh temporaries; the duplication is deliberate CSE bait.
- Forgetting the final copy (a = t5) - the assignment is itself an instruction.
- Reading temporaries as registers - they are NAMES (frame slots in practice); register allocation is a much later phase.

> **Quick revision:** *TAC: x = y op z | x = op y | x = y | if x relop y goto L | goto L. One operator per line; fresh temporaries per node; final copy to target. a = b*-c + b*-c: t1=minus c; t2=b*t1; t3=minus c; t4=b*t3; t5=t2+t4; a=t5 (6 instructions, 5 temps; b=2,c=3 -> a=-12, machine-run). (a+b)*(a-b) -> 4 lines. Node count = instruction count (minus final copy). Duplicated subtree = Chapter 6 CSE exhibit.*

## Section 5.2 - Arrays: Addressing Arithmetic

A[i] is not a value until the address is COMPUTED: base + i x width. The TAC makes the arithmetic visible - one multiply per dimension, then an indexed access or store.

**What it means:** for int A[4] with element width w = 4 (base symbolic): reading x = A[i] becomes: t1 = i * 4; t2 = A[t1]; x = t2. Writing A[j] = y: t3 = j * 4; A[t3] = y. The verified execution with A = [5, 7, 9, 11] and i = 2: t1 = 8 (byte offset), the element at offset 8 is A[2] = 9, so x = 9; and A[1] = 42 stores into offset 4. Row-major for two dimensions: A[i][j] with widths (w2 = 4, row = 16): t1 = i * 16; t2 = t1 + j * 4... the full pattern: t1 = i * 16; t2 = j * 4; t3 = t1 + t2; t4 = A[t3].

**Why it is needed:** 'the TAC for x = A[i][j]' and 'which address does A[2][1] touch' are standard items, and both are width-arithmetic: row-major (C) stores rows contiguously (address = base + i x row_size + j x w), column-major (Fortran) the transpose. The one-dimensional case's verified numbers (offset 8 for index 2, width 4) are the seed of every higher-dimensional question.

**How it works:** (1) Compute the byte offset: index x width (per dimension, accumulated). (2) Read: t2 = A[offset] - an indexed LOAD instruction. (3) Write: A[offset] = y - an indexed STORE. (4) Two-dimensional row-major: offset = i x (number of columns x w) + j x w - the outer index pays for a whole row, the inner for one element.

**One dimension, then two, offsets verified:**

```text
int A[4]; w = 4
  (elements 5,7,9,11)

READ x = A[i] (i = 2):
  t1 = i * 4        offset 8
  t2 = A[t1]        A[2] = 9
  x  = t2           x = 9
  (machine-executed)

WRITE A[j] = y
  (j = 1, y = 42):
  t3 = j * 4        offset 4
  A[t3] = y         A[1] = 42
  (machine-executed)

TWO DIMENSIONS (C,
  row-major):
int B[3][4]; w = 4;
  row = 4 x 4 = 16

x = B[i][j] (i=2, j=1):
  t1 = i * 16       32
  t2 = j * 4        4
  t3 = t1 + t2      36
  t4 = B[t3]        offset 36:
    row 2 starts at
    32; +4 = element
    B[2][1]

ROW-MAJOR vs
  COLUMN-MAJOR
  row-major (C): the
  FIRST index pays
  for a row: i*16
  first. Column-major
  (Fortran): the
  LAST index pays:
  j*12 first. Same
  elements, different
  address
  arithmetic - and
  the wrong choice
  silently reads the
  wrong cell.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Element width (w)** | bytes per element: 4 for int (the anchors), 8 for double/long - the multiplier of every offset. |
| **Byte offset** | index x width: how far past the base the element sits - A[2] at offset 8, verified. |
| **Indexed access (A[t])** | the TAC load instruction: t2 = A[t1] reads the element at the base-plus-offset - the array's ONE hardware-flavoured instruction. |
| **Indexed store (A[t] = y)** | the symmetric write: A[t3] = y stores through the computed address. |
| **Row-major / column-major** | C lays rows contiguously (i x row_size + j x w); Fortran columns (j x col_size + i x w) - the layout decides the arithmetic. |
| **Row size** | columns x element width: 4 x 4 = 16 in the anchor - the multiplier of the outer index. |

**Simple example:** logic first - the offset is pure arithmetic; the TAC just makes each multiplication and addition its own temporary.

**Checking the arithmetic at the element level:**

```text
B[3][4], base 1000,
  w = 4, row = 16:

ADDRESS of B[2][1]
  = 1000 + 2*16 + 1*4
  = 1000 + 32 + 4
  = 1036

CROSS-CHECK by
  counting elements:
  B[2][1] is element
  number 2*4 + 1 = 9
  (zero-based) of the
  array; 1000 + 9*4
  = 1036 - the same
  answer from the
  other side.

  A[2] in the 1-D
  anchor: element 2;
  offset 2*4 = 8:
  the same two views
  (i*w vs index of
  the flat array) -
  and the checker
  executes the TAC
  to the same 9.
```

- The multiply IS the array cost: every subscript evaluates one multiply per dimension (a reason strength-reduction in loops matters - Chapter 6's sequel).
- Read and write are asymmetric in instruction ORDER but symmetric in arithmetic: both compute the offset first.
- Row-major vs column-major changes WHICH index pays the big multiplier - the same expression, two different TACs.
- Bounds checking adds a compare-and-branch around the access (0 <= i < n): GATE sometimes counts those instructions too - read the question's assumption.

**Solved example - translating a 2-D read:** worked slowly, step by step.

1. Question: give the TAC for x = B[i][j] with B a 3 x 4 int array (row-major).
2. Row size: 4 columns x 4 bytes = 16.
3. Outer index: t1 = i * 16; inner: t2 = j * 4.
4. Combine: t3 = t1 + t2; load: t4 = B[t3]; copy: x = t4.
5. Final answer: five instructions (t1, t2, t3, t4, x) - the 1-D anchor's pattern with one more layer; B[2][1] touches offset 36 (machine-cross-checked two ways).

**Solved example - the offset, both views:** worked slowly, step by step.

1. Question: A is int A[4] holding 5, 7, 9, 11. What does x = A[2] compute, in TAC and in value?
2. TAC: t1 = 2 * 4 = 8; t2 = A[8-offset]; x = t2.
3. The element at byte offset 8 is the third element: A[2] = 9.
4. Final answer: x = 9 with t1 = 8 - both machine-executed by the checker.

**GATE-level points:** what the exam does with this topic.

- TAC items: x = A[i]: t1 = i*4; t2 = A[t1]; x = t2 (3 lines); A[j] = y: t3 = j*4; A[t3] = y (2 lines).
- 2-D items: x = B[i][j] (3x4, row-major): t1 = i*16; t2 = j*4; t3 = t1+t2; t4 = B[t3]; x = t4.
- Address items: B[2][1] at base 1000 -> 1036 (2*16 + 1*4); A[2] -> offset 8 - arithmetic the checker cross-checks.

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting the width multiply (t2 = A[i] with i an INDEX, not an offset) - the address needs bytes: i * w.
- Row-major/column-major mixups: in C the FIRST index multiplies the row size; writing the Fortran arithmetic in a C question reads the wrong cell.
- Using i * number_of_elements instead of i * row_size for the outer index - the outer index pays per ROW (columns x w), not per element.
- Treating A[t] = y as needing another temporary - the indexed store is one instruction; the offset temporary was computed before it.

> **Quick revision:** *Read x = A[i]: t1 = i*w; t2 = A[t1]; x = t2. Write A[j] = y: t3 = j*w; A[t3] = y. A[2] with w=4: offset 8, value 9; A[1] = 42 stores offset 4 (all machine-run). 2-D row-major (B[3][4], w=4, row=16): t1 = i*16; t2 = j*4; t3 = t1+t2; t4 = B[t3]; x = t4; B[2][1] = base + 36 (element 9; cross-check 1000+9*4 = 1036). Column-major swaps the multipliers.*

## Section 5.3 - Boolean Expressions: Numeric or Jump Code

AND, OR and NOT have two translations: evaluate to 0/1 then test (numeric), or weave the TEST INTO THE CONTROL FLOW (jump code) - and the second is what every real compiler does, because it is lazier: it skips work.

**What it means:** NUMERIC: B = a < b or c < d becomes t1 = a < b; t2 = c < d; t3 = t1 or t2 - both comparisons ALWAYS evaluate. JUMP CODE (short-circuit): if a < b goto B.true; if c < d goto B.true; goto B.false - with a < b true, the machine never evaluates c < d at all. The verified counts: with (a, b, c, d) = (1, 4, 9, 2), the short-circuit form performs ONE comparison; the numeric form performs TWO (and a logical or on top) - the laziness is measurable, machine-run.

**Why it is needed:** 'short-circuit evaluation' is a definition item (C's && and ||, Pascal's and then / or else), and its TAC is the standard question: the if-goto chain with a single fall-through to false. The anchor shows WHY compilers bother: one comparison instead of two (and in general, the right side of an or is SKIPPED whenever the left is true). The same machinery next lesson becomes the condition of while loops.

**How it works:** (1) For B -> B1 or B2: jump to true if B1 true; else evaluate B2 (jump to true/false). (2) For B1 and B2: jump to FALSE if B1 false (the mirror); else B2 decides. (3) For not B: swap the true and false targets. (4) Backpatching (the implementation trick): generate with placeholder labels, patch the targets once known - the production detail GATE occasionally asks about by name.

**One expression, both translations, both executed:**

```text
B = a < b OR c < d
  evaluated with
  a = 1, b = 4,
  c = 9, d = 2
  (left TRUE)

NUMERIC CODE
  t1 = a < b      (1 < 4: true)
  t2 = c < d      (9 < 2: false)
  t3 = t1 or t2   (true)
  -> 2 comparisons
     + 1 or:
     THREE
     instructions
     executed
     (machine-run)

JUMP CODE
  if a < b goto B.true
  if c < d goto B.true
  goto B.false

  execution: first
  test 1 < 4 ->
  TRUE: JUMP
  B.true immediately.
  c < d NEVER RUNS.
  -> 1 comparison
     (machine-run)

  had a >= b, the
  second test would
  run - laziness is
  per-execution,
  not guaranteed.

BACKPATCHING (the
  implementation):
  emit 'if a<b goto _'
  with a blank;
  when B.true is
  finally known,
  patch the blank -
  one pass, labels
  resolved late.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Numeric (non-short-circuit) translation** | booleans as 0/1 values: every comparison evaluates, the logical operators run after - three instructions in the anchor. |
| **Jump code (short-circuit)** | the tests ARE the flow: if-goto chains; a true left operand of or jumps out immediately - one comparison in the anchor. |
| **Short-circuit semantics** | C's && and \|\|, Pascal's and then / or else: right operands evaluate only when they can still matter. |
| **Backpatching** | generate jumps with placeholder targets, patch later when the true/false labels exist - the one-pass trick for jump code. |
| **True chain / false chain** | the lists of instruction slots awaiting their true (or false) patch - the data structure backpatching walks. |
| **and-laziness** | the mirror: for B1 and B2, a FALSE B1 jumps to false immediately - the right side never runs. |

**Simple example:** logic first - or-jumps-out-on-true, and-jumps-out-on-false: the operator names which exit each test guards.

**The and-family, translated and traced:**

```text
B = a < b AND c < d
  (a = 1, b = 4,
   c = 9, d = 2:
   left TRUE, right
   FALSE)

JUMP CODE
  if a >= b goto B.false   <- note the
  if c < d goto B.true       NEGATED
  goto B.false               first test

  execution: 1 >= 4
  false -> fall through;
  9 < 2 false -> fall
  through -> B.false.
  -> 2 comparisons
  (both sides had to
   run: the left was
   true - laziness
   only skips when it
   CAN)

MIXED FORM (the GATE
  favourite):
  a < b OR c < d AND e < f
  precedence: and
  binds tighter:
  a<b OR (c<d AND e<f)

  if a < b goto T
  if c >= d goto F
  if e < f goto T
  goto F
  (4 tests possible,
   fewer on lucky
   inputs - trace
   the specific
   values given.)
```

- The verified counts: or-anchor with left true: 1 comparison (jump code) vs 2 comparisons + 1 or (numeric) - both machine-executed.
- Laziness is conditional: the right side runs exactly when the left side does NOT decide - trace the concrete values before counting.
- The first test of an AND is often emitted NEGATED (if a >= b goto false) - one fewer instruction than compare-then-branch twice.
- Backpatching exists because B.true/B.false labels are discovered AFTER the jumps to them: generate, record, patch - the two-pass-in-one trick.

**Solved example - tracing the lazy or:** worked slowly, step by step.

1. Question: for a = 1, b = 4, c = 9, d = 2, how many comparisons does the jump code for a < b or c < d execute?
2. First test: 1 < 4 is TRUE - the machine jumps to B.true immediately.
3. The c < d test is never reached.
4. Total: 1 comparison (the numeric form would run 2 plus the or).
5. Final answer: 1 - machine-counted; the identical code with a = 5 would run 2: laziness depends on the values.

**Solved example - emitting the mixed expression:** worked slowly, step by step.

1. Question: give the jump code for a < b or c < d and e < f.
2. Precedence: and binds tighter: the expression is a < b or (c < d and e < f).
3. The or's left test guards the true exit: if a < b goto T.
4. The and: first test negated (if c >= d goto F), then if e < f goto T.
5. Fall through to false: goto F - four instructions, both exits correct.
6. Final answer: the four-line chain exactly as printed - and with (a,b) making a < b true, only the first test runs.

**GATE-level points:** what the exam does with this topic.

- Count items: or-anchor (left true): 1 comparison vs 2 (both machine-run); numeric: 2 comparisons + 1 or.
- Definition items: 'C's && and || evaluate' -> short-circuit; 'backpatching resolves' -> jump targets after generation.
- Emission items: the negated first test of AND (if a >= b goto false) - the standard optimised shape.

**Common mistakes:** avoid these and half the wrong options die.

- Counting laziness as guaranteed - the right side runs whenever the left does not decide; trace the values.
- Writing the and-chain with the first test unnegated (if a < b goto ??) - the and's left test guards FALSE, so it emits negated.
- Confusing the two booleans of numeric code with jump code's labels - jump code has NO boolean temporaries at all.
- Forgetting precedence in mixed expressions: and binds tighter than or (the C family rule the exam assumes).

> **Quick revision:** *Numeric: t1 = a<b; t2 = c<d; t3 = t1 or t2 (always 2 comparisons + 1 op). Jump: if a<b goto T; if c<d goto T; goto F (1 comparison when left true - machine-run). and: negated first test (if a>=b goto F; if c<d goto T; goto F). Short-circuit = C's &&/||, Pascal's and then/or else. Backpatching: generate with blank targets, patch when labels known (true/false chains). and binds tighter than or.*

## Section 5.4 - Control Flow, Quadruples and Conversions

if and while translate to the same skeleton: test, jump, body, jump back. Then the instruction REPRESENTATIONS (quadruples, triples, indirect triples) and the one place types appear in TAC: explicit conversion instructions.

**What it means:** while (a < b) a = a + 1; becomes L1: if a < b goto L2; goto L3; L2: a = a + 1; goto L1; L3: - five lines, and executing with a = 1, b = 4: the body runs THREE times and the machine executes ELEVEN instructions (3 iterations x (test + body + back-jump) + final failing test + exit jump) - both numbers machine-counted. The if-else skeleton: if a < b goto L1; goto L2; L1: x = y + z; goto L3; L2: x = y - z; L3: - five core lines plus the two-branch bodies. Quadruples: the anchor a = b * -c + b * -c as a four-column table (op, arg1, arg2, result) - SIX rows; triples reference instruction NUMBERS instead of temporaries; indirect triples add a pointer list (reorderable).

**Why it is needed:** the while skeleton (test - skip-out - body - back) is the loop TAC every question expects, verbatim in shape; the instruction-count question ('how many instructions execute for three iterations') is the trace skill with a multiplication twist. Quadruples/triples/indirect triples is a pure format-matching item - know the three tables' ONE difference (named temps vs numbered instructions vs a pointer list). And x = y + z with mixed types inserts t1 = inttofloat(z); x = y + t1 - the conversion is an INSTRUCTION, countable (the anchor: 3 lines).

**How it works:** (1) while: label the test (L1), the body (L2), the exit (L3); emit test, exit-jump, body, back-jump. (2) if-else: two arms and a join label. (3) Quadruples: (op, arg1, arg2, result) rows; triples: (op, arg1, arg2) with results REFERENCED BY NUMBER; indirect: a separate list of pointers to triples. (4) Mixed types: widen explicitly - one conversion instruction per mismatched operand, placed before the operation.

**The loop skeleton, executed; the quadruple table:**

```text
WHILE (a < b) a = a+1;
  a = 1, b = 4

  L1: if a < b goto L2
      goto L3
  L2: a = a + 1
      goto L1
  L3: ...

EXECUTION (machine):
  iteration 1: test(T),
    body (a=2), jump
  iteration 2: test(T),
    body (a=3), jump
  iteration 3: test(T),
    body (a=4), jump
  test(4<4): F, goto L3
  = 3 body runs,
    11 INSTRUCTIONS
    executed
    (machine-counted)

QUADRUPLES for
  a = b * -c + b * -c:
  op    arg1 arg2 result
  minus  c    -    t1
  *      b    t1   t2
  minus  c    -    t3
  *      b    t3   t4
  +      t2   t4   t5
  =      t5   -    a
  (6 rows - the
  chapter's anchor,
  tabulated)

TRIPLES: same rows
  WITHOUT the result
  column - later rows
  reference (1), (2)...
  INDIRECT TRIPLES: a
  pointer LIST to
  triples - reorder
  the list, not the
  instructions.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **While skeleton** | L1: test, goto L2 body, goto L1, L3 exit - the four-part shape every loop translation reduces to. |
| **Instruction count** | executed lines for a given input: 11 for the anchor loop (3 iterations) - tracing with a counter, machine-run. |
| **Quadruple** | (op, arg1, arg2, result): four fixed columns; temporaries are NAMES - the table format of the anchor. |
| **Triple** | (op, arg1, arg2) with results referenced by instruction NUMBER: (2) means 'the result of row 2' - no result column. |
| **Indirect triple** | a list of POINTERS to triples: reordering the list reorders the program - the format that makes instruction movement cheap. |
| **Conversion instruction** | t1 = inttofloat(z): the explicit widening the TAC inserts before a mixed-type operation - countable, removable by the optimiser only with proof. |

**Simple example:** logic first - count iterations first, multiply by the per-iteration instruction count, then add the exit's two lines; the skeleton's arithmetic is the trace's.

**The if-else skeleton, and a conversion:**

```text
IF (a < b)
     x = y + z
   ELSE
     x = y - z

  if a < b goto L1
  goto L2
  L1: t1 = y + z
      x = t1
      goto L3
  L2: t2 = y - z
      x = t2
  L3: ...
  (5 core lines: test,
   two gotos, two
   bodies; the join
   label ends it -
   machine-structured)

CONVERSION:
  x = y * i
  with x, y float;
  i int:
    t1 = inttofloat i
    t2 = y * t1
    x  = t2
  -> 3 instructions
  (machine-counted);
  the widen happens
  ONCE, before the
  multiply - and the
  byte-level story
  (int 4 bytes ->
  float 8) is
  Chapter 4's width
  arithmetic again.

THE COUNTING HABIT
  for any control-flow
  TAC question:
  1. skeleton lines
  2. per-iteration
     body lines
  3. iterations
  4. multiply, add
     the exit lines -
  and verify against
  a real execution
  (the checker's
  11).
```

- The while count: 3 iterations x 3 lines (test, body, back-jump) + 2 exit lines = 11 - the machine's number; know the decomposition, not just the total.
- Quadruples vs triples: ONE difference - the result column (names vs numbers); indirect triples: ONE more - the pointer list.
- Conversions appear BEFORE the operation that needs them, one per mismatched operand - the anchor's single inttofloat widens i, then y * t1 is homogeneous.
- if and while share the if-goto machinery of the boolean lesson: the test IS jump code, the labels come from backpatching - the two lessons are one translation.

**Solved example - counting the loop's instructions:** worked slowly, step by step.

1. Question: for while (a < b) a = a + 1; translated to the 5-line skeleton, how many instructions execute with a = 1, b = 4?
2. Per passing iteration: test (1) + body (1) + back-jump (1) = 3 lines.
3. a goes 1 -> 2 -> 3 -> 4: three passing iterations: 9 lines.
4. The failing test (1) plus the exit jump (1): 2 more.
5. Final answer: 11 executed instructions, 3 body runs - machine-counted by actually running the skeleton.

**Solved example - choosing the representation:** worked slowly, step by step.

1. Question: which instruction representation makes reordering instructions cheapest, and why?
2. Quadruples: rows are independent (results are names) - but moving a row changes nothing structurally; to 'move' code you move rows.
3. Triples: results are instruction NUMBERS - moving a triple breaks every reference to its number.
4. Indirect triples: a pointer LIST points at the triples; reordering the LIST reorders execution without touching the numbered instructions.
5. Final answer: indirect triples - the pointer list is the indirection that makes movement free; the standard one-line reason.

**GATE-level points:** what the exam does with this topic.

- Count items: the while skeleton: 3 iterations -> 11 executed instructions (machine-counted); the conversion: 3 lines.
- Format items: quadruples have a result column; triples reference rows by number; indirect triples reorder via a pointer list.
- Skeleton items: the 5-line while (test, exit-jump, body, back-jump, exit label) and the if-else's two arms with the join label.

**Common mistakes:** avoid these and half the wrong options die.

- Counting SKELETON lines as executed lines - the 5-line while executes 11 times over 3 iterations: the trace multiplies.
- Writing triples with a result column - that is the quadruple; the triple's whole point is numbered references.
- Believing conversions are free - inttofloat is an INSTRUCTION (the anchor's third line); count it.
- Forgetting the goto L3 after the if's then-arm - without it, execution falls into the else: the classic one-line bug GATE tests.

> **Quick revision:** *while: L1: if a<b goto L2; goto L3; L2: a=a+1; goto L1; L3: - with a=1,b=4: 3 body runs, 11 executed instructions (machine-counted). if-else: if a<b goto L1; goto L2; L1: t1=y+z; x=t1; goto L3; L2: t2=y-z; x=t2; L3:. Quadruples: (op,arg1,arg2,result), 6 rows for the anchor. Triples: no result column, reference (1),(2)... Indirect triples: pointer list, cheap reordering. Conversion: x = y * i (y float, i int) -> t1 = inttofloat i; t2 = y * t1; x = t2 (3 lines).*

## Chapter 5 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Three-address code** | at most one operator per instruction: x = y op z; explicit temporaries; labels for flow - the portable middle form. |
| **Temporary (t1, t2...)** | a compiler-generated name for one intermediate result: fresh per use, frame slots in practice (Chapter 4's temporaries field). |
| **Unary minus as operator** | t1 = minus c: even one-operand operations get their own instruction - the one-operator rule has no exceptions. |
| **Post-order emission** | the tree's children evaluate first: the code lists the deepest subexpressions first (t1, t2 before t5) - the Chapter 3 evaluation order, printed. |
| **Copy instruction** | a = t5: the final hand-off; the optimiser's COPY PROPAGATION (Chapter 6) exists to remove these. |
| **Element width (w)** | bytes per element: 4 for int (the anchors), 8 for double/long - the multiplier of every offset. |
| **Byte offset** | index x width: how far past the base the element sits - A[2] at offset 8, verified. |
| **Indexed access (A[t])** | the TAC load instruction: t2 = A[t1] reads the element at the base-plus-offset - the array's ONE hardware-flavoured instruction. |
| **Indexed store (A[t] = y)** | the symmetric write: A[t3] = y stores through the computed address. |
| **Row-major / column-major** | C lays rows contiguously (i x row_size + j x w); Fortran columns (j x col_size + i x w) - the layout decides the arithmetic. |
| **Row size** | columns x element width: 4 x 4 = 16 in the anchor - the multiplier of the outer index. |
| **Numeric (non-short-circuit) translation** | booleans as 0/1 values: every comparison evaluates, the logical operators run after - three instructions in the anchor. |
| **Jump code (short-circuit)** | the tests ARE the flow: if-goto chains; a true left operand of or jumps out immediately - one comparison in the anchor. |
| **Short-circuit semantics** | C's && and \|\|, Pascal's and then / or else: right operands evaluate only when they can still matter. |
| **Backpatching** | generate jumps with placeholder targets, patch later when the true/false labels exist - the one-pass trick for jump code. |
| **True chain / false chain** | the lists of instruction slots awaiting their true (or false) patch - the data structure backpatching walks. |
| **and-laziness** | the mirror: for B1 and B2, a FALSE B1 jumps to false immediately - the right side never runs. |
| **While skeleton** | L1: test, goto L2 body, goto L1, L3 exit - the four-part shape every loop translation reduces to. |
| **Instruction count** | executed lines for a given input: 11 for the anchor loop (3 iterations) - tracing with a counter, machine-run. |
| **Quadruple** | (op, arg1, arg2, result): four fixed columns; temporaries are NAMES - the table format of the anchor. |
| **Triple** | (op, arg1, arg2) with results referenced by instruction NUMBER: (2) means 'the result of row 2' - no result column. |
| **Indirect triple** | a list of POINTERS to triples: reordering the list reorders the program - the format that makes instruction movement cheap. |
| **Conversion instruction** | t1 = inttofloat(z): the explicit widening the TAC inserts before a mixed-type operation - countable, removable by the optimiser only with proof. |
| **Intermediate code** | the machine-neutral middle form: three-address instructions with explicit temporaries - trivially generated from the tree, endlessly optimisable, countable on one hand. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **TAC anatomy** | one operator per line; fresh temporaries; final copy. Anchor: a = b*-c + b*-c -> t1 = minus c; t2 = b*t1; t3 = minus c; t4 = b*t3; t5 = t2+t4; a = t5: 6 instructions, and a = -12 with b = 2, c = 3 (machine-executed). (a+b)*(a-b) -> 4 instructions. |
| **Array addressing** | x = A[i]: t1 = i*w; t2 = A[t1]; x = t2. A[j] = y: t3 = j*w; A[t3] = y. A[2] with w=4: offset 8, value 9. Row-major 2-D (B[3][4], row=16): t1 = i*16; t2 = j*4; t3 = t1+t2; t4 = B[t3]; B[2][1] = base + 36. |
| **Boolean translations** | numeric: t1 = a<b; t2 = c<d; t3 = t1 or t2 (always both). Jump: if a<b goto T; if c<d goto T; goto F (1 comparison when the left is true; 2 when it is not - both machine-run). AND's first test emits negated (if a>=b goto F). |
| **Control flow** | while (a<b) a=a+1: L1: if a<b goto L2; goto L3; L2: a=a+1; goto L1; L3: - with a=1,b=4: 3 body runs, 11 executed instructions. if-else: two arms + join label, goto L3 after the then-arm. |
| **Instruction representations** | quadruples: (op, arg1, arg2, result) - 6 rows for the anchor; triples: results referenced by row number; indirect triples: pointer list, cheap reordering. |
| **Type conversion** | x = y * i with x, y float, i int: t1 = inttofloat i; t2 = y * t1; x = t2 - 3 lines, one widen before the operation. |

### Important concepts

- Three-address code is the tree in execution order: one node, one temporary, one line - so instruction counts are operator counts.
- Arrays are address arithmetic made visible: index x width per dimension, then the one indexed load or store.
- Jump code makes laziness literal: the true left side of an or exits immediately - one comparison instead of two (verified by execution).
- Control flow is labels and gotos around the boolean machinery: the while skeleton's five lines are every loop's shape.
- Quadruples, triples and indirect triples differ in exactly one thing each: the result column, numbered references, and the pointer list.
- Every TAC sequence, execution count, offset and conversion in this chapter was machine-verified before printing.

### Common mistakes

- Two operators in one line ('t1 = b * -c') - the minus needs its own instruction: that is the entire definition of three-address.
- Reusing t1 for the second -c at GENERATION time - fresh temporaries; the duplication is deliberate CSE bait.
- Forgetting the final copy (a = t5) - the assignment is itself an instruction.
- Reading temporaries as registers - they are NAMES (frame slots in practice); register allocation is a much later phase.
- Forgetting the width multiply (t2 = A[i] with i an INDEX, not an offset) - the address needs bytes: i * w.
- Row-major/column-major mixups: in C the FIRST index multiplies the row size; writing the Fortran arithmetic in a C question reads the wrong cell.
- Using i * number_of_elements instead of i * row_size for the outer index - the outer index pays per ROW (columns x w), not per element.
- Treating A[t] = y as needing another temporary - the indexed store is one instruction; the offset temporary was computed before it.
- Counting laziness as guaranteed - the right side runs whenever the left does not decide; trace the values.
- Writing the and-chain with the first test unnegated (if a < b goto ??) - the and's left test guards FALSE, so it emits negated.
- Confusing the two booleans of numeric code with jump code's labels - jump code has NO boolean temporaries at all.
- Forgetting precedence in mixed expressions: and binds tighter than or (the C family rule the exam assumes).
- Counting SKELETON lines as executed lines - the 5-line while executes 11 times over 3 iterations: the trace multiplies.
- Writing triples with a result column - that is the quadruple; the triple's whole point is numbered references.
- Believing conversions are free - inttofloat is an INSTRUCTION (the anchor's third line); count it.
- Forgetting the goto L3 after the if's then-arm - without it, execution falls into the else: the classic one-line bug GATE tests.
- Writing two operators in one TAC line - the one-operator rule is the definition; split it with a temporary.

### GATE examination notes

- The official topic row 'intermediate code generation' maps onto this whole chapter.
- All TAC sequences, execution counts, array offsets, comparison counts and conversion lengths were machine-verified in the project's checker (verify_cd.py, 243 checks across the volume).
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) The three-address code for a = b * -c + b * -c contains how many instructions?

- (A) 4
- (B) 5
- (C) 6
- (D) 7

**Q2.** (E) With b = 2 and c = 3, the anchor translation leaves a equal to:

- (A) -6
- (B) -12
- (C) 12
- (D) -3

**Q3.** (E) For int array A (width 4), the TAC for x = A[i] begins:

- (A) t1 = i * 4
- (B) t1 = i + 4
- (C) t1 = A + i
- (D) x = A[i] directly

**Q4.** (M) For a = 1, b = 4, c = 9, d = 2, the short-circuit (jump) code for a < b or c < d executes how many comparisons?

- (A) 0
- (B) 1
- (C) 2
- (D) 3

**Q5.** (M) The while skeleton (L1: if a < b goto L2; goto L3; L2: a = a + 1; goto L1; L3:) runs with a = 1, b = 4. Instructions executed:

- (A) 9
- (B) 10
- (C) 11
- (D) 12

**Q6.** (M) In the quadruple representation of a = b * -c + b * -c, the row for t2 = b * t1 is:

- (A) (*, b, t1, t2)
- (B) (b, *, t1, t2)
- (C) (*, t1, b, t2)
- (D) (=, b, t1, t2)

**Q7.** (M) Which representation allows reordering the instruction LIST without breaking references?

- (A) quadruples
- (B) triples
- (C) indirect triples
- (D) postfix strings

**Q8.** (H) For x = y * i with x, y float and i int, the TAC is:

- (A) t1 = y * i; x = t1
- (B) t1 = inttofloat i; t2 = y * t1; x = t2
- (C) t1 = floattoint y; t2 = t1 * i; x = t2
- (D) x = y *i i (annotated multiplication)

**Q9.** (H) For B[3][4] (int, row-major), the byte offset of B[2][1] from the base is:

- (A) 12
- (B) 24
- (C) 36
- (D) 48

**Q10.** (H) The TAC for the AND-test a < b and c < d (jump code) is:

- (A) if a < b goto T; if c < d goto T; goto F
- (B) if a >= b goto F; if c < d goto T; goto F
- (C) if a < b goto F; if c < d goto T; goto F
- (D) t1 = a < b; t2 = c < d; t3 = t1 and t2

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **C** | t1 = minus c; t2 = b*t1; t3 = minus c; t4 = b*t3; t5 = t2+t4; a = t5 - six lines: five operators plus the copy (machine-built). |
| 2 | **B** | t1 = -3, t2 = -6, t3 = -3, t4 = -6, t5 = -12: a = -12 - the checker's own execution. |
| 3 | **A** | The offset first: t1 = i * 4; then t2 = A[t1]; x = t2 - with A[2] = 9 at offset 8, machine-executed. |
| 4 | **B** | 1 < 4 is true: the first test jumps straight to B.true; c < d never runs - machine-counted (the numeric form runs 2). |
| 5 | **C** | 3 passing iterations x 3 lines + failing test + exit jump = 11, with the body running 3 times - machine-counted by real execution. |
| 6 | **A** | Four columns (op, arg1, arg2, result): the operator first, operands in order, the temporary last. |
| 7 | **C** | The pointer list IS the order; the triples keep their numbers - moving list entries is free, the standard one-line reason. |
| 8 | **B** | Widen the INT operand once, before the operation: 3 lines - the machine-counted anchor (widening the float instead would lose information). |
| 9 | **C** | 2 rows x 16 bytes + 1 element x 4 = 32 + 4 = 36 - cross-checked by flat element count: element 9 x 4 = 36 (both machine-verified). |
| 10 | **B** | The and's left test guards the FALSE exit, so it emits negated (a >= b jumps out); then the right test decides - the short-circuit and-form (D is the numeric form). |

</details>
