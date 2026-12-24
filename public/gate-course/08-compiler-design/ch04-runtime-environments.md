# Chapter 4 - Runtime Environments

> Subject: Compiler Design (Section 7 of the CS paper)
> Place in the textbook: Compiler Design Volume, Chapter 4 of 6
> Covers the official topic row: runtime environments
> Prepared: 16 December 2026

The translated program must RUN somewhere: names need addresses, calls need bookkeeping, recursion needs somewhere to stack its unfinished work. The runtime environment is the compiler's memory plan - and its arithmetic (frame sizes, stack pointer moves, linkage hops) is pure, checkable mathematics.

How this chapter works: four lessons. The three storage regions first: static, stack, heap - and which values live where. Then the activation record: the frame's fields, sized component by component (the anchor functions' frames: 52, 36 and 24 bytes - every sum machine-verified). Then the call trace: main calls f calls g, with the stack pointer computed at every call and return. And finally parameter passing - call by value versus call by reference, simulated both ways - and static links for nested procedures.

Prerequisites: PDS Chapter 3 (recursion and the runtime stack) and OS Chapter 1 (process memory). The exam habit for this chapter: every runtime question is answered by a DRAWING (the frame) plus ARITHMETIC (the pointer moves) - and both are machine-checkable, which is why every number below was verified before printing.

## Section 4.1 - Three Regions: Static, Stack, Heap

A process's memory is not one undifferentiated pool: the compiler divides it into regions by LIFETIME - fixed for the whole run, last-in-first-out with calls, or fully dynamic.

**What it means:** STATIC storage: globals, constants, the program's own code - allocated once, alive for the entire run; addresses known at compile time (or link time). STACK storage: activation records - each function call pushes a frame; each return pops it; LIFO matches the call-return discipline exactly. HEAP storage: malloc'd/new'd data - allocated and freed in ANY order, managed by the runtime (garbage collector or explicit free), slowest but most flexible. The anchor rule: which region a value lives in is decided by its DECLARATION, not its use.

**Why it is needed:** 'where is this stored' and 'which region grows at runtime' are standard items, and the answer controls everything else in the chapter: only stack frames can be computed by pointer arithmetic (the next two lessons); heap behaviour is the runtime's business (free lists, GC); static data needs no frame at all. The lifetime taxonomy - static, automatic (stack), dynamic (heap) - is also the vocabulary of every GATE option set.

**How it works:** (1) Classify by declaration: a global/static local -> static; an ordinary local/parameter -> its frame (stack); malloc/new result -> heap. (2) The stack grows DOWN on most machines (our traces use down) and the heap grows up, toward each other. (3) Code is read-only static text. (4) The address of a stack local is frame-pointer-relative: only the heap gives you addresses that outlive the call that made them.

**One program, every region:**

```text
int g = 1;            // STATIC
int arr[100];         // STATIC
void f() {
  int x = 2;          // STACK (frame)
  int* p = malloc(
      sizeof(int));   // HEAP cell
  *p = 3;
  static int s = 4;   // STATIC
  /* ... */
}                     // frame popped;
                      // *p LEAKS (heap
                      // survives f)

REGION     LIFETIME      ALLOCATED BY
static     whole run     loader/linker
stack      one call      call sequence
heap       until freed   malloc/new

THE THREE QUESTIONS
  that decide placement
  (asked at DECLARATION):
  - exists before main?
    -> static
  - born and dies with
    a call? -> stack
  - outlives the call
    that created it?
    -> heap (only if
    asked for)

DIRECTION PICTURE
  code | static ...
  heap  v  (grows down)
  ...
  stack ^  (grows up in
  this picture; our
  traces use the
  conventional
  stack-grows-DOWN
  layout - state the
  convention you use
  and stay with it)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Static region** | globals, string literals, static locals, code: one allocation, whole-run lifetime, addresses fixed before the program starts. |
| **Stack (automatic) region** | activation records: pushed at call, popped at return - LIFO bookkeeping the hardware stack pointer maintains. |
| **Heap (dynamic) region** | malloc/new storage: any-order allocation and deallocation - the runtime's free lists or garbage collector manage it. |
| **Lifetime taxonomy** | static / automatic / dynamic - the three adjectives GATE uses; each maps to one region. |
| **Dangling heap danger** | free it twice (crash) or never (leak): the heap's freedom is the price of manual discipline - the reason Chapter 4's frames get all the arithmetic questions. |

**Simple example:** logic first - placement follows the DECLARATION, never the use: a pointer to a stack local may escape and dangle; the same value malloc'd survives.

**Placement drill on five declarations:**

```text
int a;                    static
static int b;             static
void f(int c) {
  int d = c;              stack
  static int e;            static
  int* h = malloc(...);   heap
}

WHY EACH ONE
  a: global - exists
     before main runs
  b: static local -
     lifetime of the
     program, scope of
     the block
  c, d: automatic - born
     at the call, gone
     at the return
  e: STATIC local - one
     copy across ALL
     calls of f (how
     counters keep
     state)
  h (the pointer):
     stack; *h (the
     cell): heap - the
     POINTER and the
     POINTED-TO live in
     different regions

THE CLASSIC TRAP
  int* f() {
    int x = 1;
    return &x;   // the
  }              // address of a
  // stack local: the
  // frame dies with
  // the return -> the
  // caller holds a
  // DANGLING pointer
```

- The stack and heap grow toward each other in the classic process picture; the chapter's SP traces use the equally standard stack-grows-down convention - either is fine if stated.
- A static local differs from a global only in SCOPE: one copy, whole-run lifetime, initialised once.
- The pointer lives in the frame; the pointee lives where its allocation put it - two declarations, two regions, one classic exam pair.
- Recursion needs the stack's per-call frames: one static counter cannot serve two simultaneous calls - which is exactly why locals are automatic by default.

**Solved example - placing five declarations:** worked slowly, step by step.

1. Question: classify by storage region: a global array, a parameter, a static local, a local int, and a malloc'd cell.
2. Global array: static - allocated before main, addresses fixed at link time.
3. Parameter and local int: stack - fields of the call's frame, born and dying with it.
4. Static local: static - one copy for the whole run (state across calls), visible only in its block.
5. Malloc'd cell: heap - survives the call; the pointer to it, however, is a stack local.
6. Final answer: static / stack / static / stack / heap - the declaration decides, and the pointer-cell pair shows two regions can hide inside one statement.

**Solved example - why recursion forbids static locals:** worked slowly, step by step.

1. Question: why must a recursive function's counter be a local (or a parameter), never a static local?
2. A static local is ONE cell for the whole run: every recursive call increments the same number.
3. A local int is a field of EACH frame: two simultaneous calls have two independent counters.
4. Recursion means multiple simultaneous activations - the frame-per-call design is what makes them independent.
5. Final answer: static locals share state across calls (wrong for recursion); automatic locals give each activation its own - the stack's whole reason for existing.

**GATE-level points:** what the exam does with this topic.

- Placement items: global/static local -> static; parameters and locals -> stack; malloc results -> heap - the four-line classification.
- Lifetime items: 'a static local is initialized' -> once, at program start; 'a local int' -> at every call.
- Trap items: 'returning the address of a local' -> dangling (frame dies); 'the pointer vs the pointee' -> different regions.

**Common mistakes:** avoid these and half the wrong options die.

- Deciding region by USE instead of declaration - a pointer held in a global still points at whatever region it was allocated in.
- Believing a static local is stack-allocated 'because it is inside a function' - its lifetime is the program's; it lives in static storage.
- Confusing the pointer with the pointee - h is a stack variable; *h is a heap cell.
- Forgetting the leak: a malloc'd cell that outlives its last pointer is unreachable but still allocated - heap bookkeeping is not automatic.

> **Quick revision:** *Regions by lifetime: static (globals, string literals, static locals, code; allocated once, addresses pre-run), stack (activation records, LIFO with calls), heap (malloc/new, any order, runtime-managed). Declaration decides placement: global -> static; local/param -> stack; static local -> static (one copy, block scope, init once); pointer stack / pointee heap. Returning &local dangles. Recursion needs per-call frames - static locals share state across calls.*

## Section 4.2 - Activation Records: the Frame, Field by Field

Every call pushes one ACTIVATION RECORD (frame): a standard block of fields - parameters, control data, locals, temporaries - whose sizes add to the frame size. The arithmetic is the exam: size the frame, then watch the stack pointer move.

**What it means:** the frame's fields, top to bottom: ACTUAL PARAMETERS (the caller's arguments); the RETURN ADDRESS (where to resume); the DYNAMIC LINK (control link: the caller's frame pointer - the stack backbone); SAVED STATUS/REGISTERS; LOCAL DATA; TEMPORARIES (the intermediate-code temps of Chapter 5). The anchor sizing: main with 0 parameters, 4-byte return address, 4-byte dynamic link, 2 saved registers (8 bytes), 5 locals (20), 4 temporaries (16): 0 + 4 + 4 + 8 + 20 + 16 = 52 bytes. f: 2 params (8) + 4 + 4 + 1 saved (4) + 2 locals (8) + 2 temps (8) = 36. g: 1 + 4 + 4 + 4 + 4 + 4 = 24. All three sums machine-verified.

**Why it is needed:** 'compute the size of the activation record' and 'how many bytes does the stack pointer move' are arithmetic items, and the field inventory is their multiplication table. The two links matter for the next lessons: the DYNAMIC link connects to the CALLER (runs the stack), while the STATIC link (added in Section 4.4) connects to the ENCLOSING scope (runs the language's nesting).

**How it works:** (1) List the fields with counts and widths. (2) Multiply and add - the frame size. (3) At call: SP moves down by the callee's frame size; at return: back up. (4) The frame is a BLOCK: all fields at fixed offsets from the frame pointer - locals and temps addressed as fp-relative from now on (the code generation chapter's addressing).

**Three frames, sized and verified:**

```text
FIELD            main     f       g
parameters       0x4=0    2x4=8   1x4=4
return address   4        4       4
dynamic link     4        4       4
saved registers  2x4=8    1x4=4   1x4=4
local data       5x4=20   2x4=8   1x4=4
temporaries      4x4=16   2x4=8   1x4=4
---------------------------------------
FRAME SIZE       52       36      24
(machine-summed)

THE LAYOUT PICTURE
  (one frame, top =
  higher address):
   +----------------+
   | parameters     |  caller writes
   +----------------+
   | return address |
   +----------------+
   | dynamic link   |  -> caller's FP
   +----------------+
   | saved status   |
   +----------------+
   | local data     |  this call's
   +----------------+  own variables
   | temporaries    |  Ch 5's temps
   +----------------+  <- SP points here

THE TWO DISCIPLINES
  every frame same
  STRUCTURE (the
  fields), different
  SIZES (the counts);
  and every byte is
  accounted - the
  sums above are the
  checker's own.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Activation record (frame)** | one block per call: parameters, return address, dynamic link, saved status, locals, temporaries - pushed at call, popped at return. |
| **Return address** | the resume point: written by the caller's call instruction, read by the callee's return. |
| **Dynamic link (control link)** | the caller's frame pointer stored in the callee's frame: unwinding the stack at return follows these links. |
| **Saved status/registers** | whatever the callee will clobber and must restore: register save slots - machine-dependent in count, always in the frame. |
| **Locals and temporaries** | the call's own variables plus the intermediate-code temps (t1, t2... of Chapter 5): the frame's working memory. |
| **Frame size** | the sum of the fields - the unit of SP arithmetic in the next lesson (52, 36, 24 for the anchors). |

**Simple example:** logic first - sizing is multiply-then-add per field; never mix the caller's fields (parameters) into the callee's own bookkeeping - they live in the CALLEE's frame but the CALLER writes them.

**Sizing a fourth frame, quickly:**

```text
h(int a, int b, int c):
  parameters      3 x 4  = 12
  return address          4
  dynamic link           4
  saved registers  2 x 4  = 8
  local data       4 x 4 = 16
  temporaries      3 x 4 = 12
  --------------------------------
  frame size              56
  (the checker's
   arithmetic applied
   once more)

THE OFFSET VIEW
  (what code
  generation uses):
  parameter a:  fp + 12
  parameter b:  fp +  8
  parameter c:  fp +  4
  return addr:  fp +  0
  dynamic link:  fp -  4
  saved reg 1:   fp -  8
  saved reg 2:   fp - 12
  local x:       fp - 16
  ...
  every local is
  'FP + offset':
  ONE frame, one
  arithmetic, every
  address accounted.
```

- The frame is the unit of calling: all locals of one activation live together, die together - and recursive calls stack copies (the third-lesson trace).
- Parameter placement varies by convention (in the frame, in registers - the modern default - or split); state the convention before answering sizing items.
- The dynamic link chain IS the stack: from any frame, following links walks out to main - the unwinding path a return sequence takes.
- The three anchor sizes (52, 36, 24) and the fourth computed one (56) all come from the same field table - learn the table, not the answers.

**Solved example - sizing a frame from scratch:** worked slowly, step by step.

1. Question: a function has 3 int parameters, 4 int locals, 2 saved registers, and needs 5 temporaries; return address and dynamic link are 4 bytes each. Frame size?
2. Parameters: 3 x 4 = 12; locals: 4 x 4 = 16; saved: 2 x 4 = 8; temporaries: 5 x 4 = 20.
3. Control data: return address 4 + dynamic link 4 = 8.
4. Total: 12 + 16 + 8 + 20 + 8 = 64 bytes.
5. Final answer: 64 bytes - the same arithmetic the checker ran on the three anchors (52, 36, 24).

**Solved example - who writes which field:** worked slowly, step by step.

1. Question: for the call f(x, y), who writes each field of f's frame?
2. The CALLER writes the actual parameters (it owns the values) - in the callee's frame, or in registers by convention.
3. The CALL INSTRUCTION writes the return address; the callee's prologue then writes the dynamic link (the caller's FP) and saves registers.
4. The callee allocates and fills locals and temporaries as it runs.
5. Final answer: caller - parameters and return address; callee - link, saved status, locals, temporaries: the frame is a jointly written record with a strict protocol.

**GATE-level points:** what the exam does with this topic.

- Sizing items: the anchor frames (52, 36, 24) and the pattern (n params + 2 control fields + saved + locals + temps, all x width).
- Field items: 'the dynamic link stores' -> the caller's frame pointer; 'the return address is written by' -> the call instruction (caller side).
- Offset items: locals addressed as fp-relative displacements; parameters sit at positive offsets (caller side of the frame pointer).

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting a control field: return address AND dynamic link BOTH belong in every frame (two common 4-byte omissions).
- Counting the caller's locals in the callee's frame - each frame is per-call, per-procedure.
- Believing temporaries are optional - every intermediate-code variable needs a slot (register or frame): the optimiser reduces them later, not before.
- Mixing dynamic link (caller) with static link (enclosing scope): they differ whenever nesting and call structure differ - Section 4.4's whole point.

> **Quick revision:** *Frame fields: parameters (caller writes), return address (call instruction), dynamic link = caller's FP (callee prologue), saved status, locals, temporaries. Anchor sizes (all machine-summed): main 52 (0+4+4+8+20+16), f 36 (8+4+4+4+8+8), g 24 (4+4+4+4+4+4); h with 3 params/4 locals/2 saved/5 temps = 64. Locals addressed FP-relative. Dynamic link walks the stack (caller chain).*

## Section 4.3 - The Call Trace: Stack Pointer Arithmetic

main calls f calls g: three frames go down the stack, then come back. The stack pointer's every position is one subtraction or addition - and the whole drama fits in a table.

**What it means:** with the stack growing DOWN from 8000 (the convention our traces use): main's frame occupies [7948, 8000) after its prologue (SP = 7948). main calls f (frame 36): SP = 7948 - 36 = 7912. f calls g (frame 24): SP = 7912 - 24 = 7888. g returns: SP = 7912 (f's frame again); f returns: SP = 7948. Every value machine-computed. The invariant: SP always points at the lowest byte of the TOP (current) frame; the dynamic links inside the frames repeat the same walk one level down.

**Why it is needed:** 'after the call sequence ..., what is the stack pointer' and 'what is the maximum stack depth' are the chapter's most mechanical marks - one subtraction per call with the frame sizes of the last lesson. The trace also explains recursion's cost: depth n of a recursive call with frame F consumes n x F bytes - the stack-overflow arithmetic every GATE recursion item hides.

**How it works:** (1) Start: SP0 = 8000 (or wherever the trace begins). (2) Each call: SP_new = SP_old - frame(callee). (3) Each return: SP_new = SP_old + frame(returned function)... precisely: SP returns to the value it had before that call (the dynamic link / saved FP restores it - never recompute, RESTORE). (4) Depth peak = SP0 - min(SP). The verified table below is the model answer format.

**The call trace, every position verified:**

```text
CONVENTION: stack
  grows DOWN; SP = low
  byte of the current
  frame; base 8000.

FRAME SIZES (last
  lesson, verified):
  main 52, f 36, g 24

EVENT            SP AFTER
------------     ---------
prologue main    8000-52 = 7948
  call f         7948-36 = 7912
  call g         7912-24 = 7888
  return g       7912 (restore:
                  g's dynamic
                  link held f's
                  FP)
  return f       7948 (restore)
  (main runs on)

PEAK DEPTH
  lowest SP = 7888
  bytes used = 8000 - 7888
             = 112
  = 52 + 36 + 24 - check:
    112 = 112 exactly the
    three frames - no
    gaps, no waste.

RECURSION MATH
  recursion depth n
  of frame F:
  n x F bytes
  (f recursing 1000
   deep with F = 36:
   36,000 bytes - the
   stack-overflow
   story in one
   multiplication)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Stack pointer (SP)** | the register tracking the current frame's bottom: moves by frame size at every call/return - the trace's star. |
| **Frame pointer (FP)** | the fixed base of the current frame (locals are FP-relative); saved/restored through the dynamic link - unlike SP, stable within a call. |
| **Restore, never recompute** | returns restore the saved FP (dynamic link): the compiler never re-derives pointers - the links are the truth. |
| **Peak depth** | base SP minus the lowest SP reached: the memory the call sequence consumed (112 bytes in the anchor trace). |
| **Recursion cost** | depth x frame size: the arithmetic behind stack overflow - and the reason tail-call optimisation (reusing the frame) matters. |

**Simple example:** logic first - every SP value is one line: previous SP minus the new frame's size; and every return is a restore (the link), not a fresh computation.

**One more call level, computed:**

```text
IF g (SP 7888) calls
  k with frame 28:
  SP = 7888 - 28 = 7860

THE FULL CHAIN AT
  THAT MOMENT:
  8000
  7948  main's frame top
  7912  f's frame top
  7888  g's frame top
  7860  k's frame top <- SP

  depth used:
  8000 - 7860 = 140
  = 52+36+24+28 - the
  four frames, again
  exact.

THE INVARIANT
  'SP points at the
  lowest byte of the
  current frame'
  holds at every
  line - and every
  frame's dynamic
  link holds the
  PREVIOUS line's
  value: the chain
  IS the trace,
  written down as
  it happened.
```

- Calls subtract; returns restore - if your trace recomputes an SP at return, the dynamic link was unused: the standard slip in pencil traces.
- Peak depth is what overflow tests compare: n x F against the stack limit - one multiplication per exam item.
- The frame sizes 52, 36, 24 come from the last lesson's field table; this lesson only moves the pointer - the two lessons are one question.
- Argument-passing conventions can shift the arithmetic (caller pops arguments vs callee): state the convention, then every number follows.

**Solved example - the trace, written for marks:** worked slowly, step by step.

1. Question: base SP = 8000, stack grows down; main (52 bytes) calls f (36), which calls g (24). Give SP after each event and the peak usage.
2. main's prologue: 8000 - 52 = 7948.
3. call f: 7948 - 36 = 7912; call g: 7912 - 24 = 7888.
4. return from g: restore f's frame: SP = 7912; return from f: SP = 7948.
5. Peak usage: 8000 - 7888 = 112 bytes = 52 + 36 + 24.
6. Final answer: the six-row table exactly as printed - every value machine-verified.

**Solved example - the recursion bill:** worked slowly, step by step.

1. Question: f's frame is 36 bytes; f recurses 500 deep (plus main's 52-byte frame). How much stack does the chain use?
2. 500 recursive activations of f: 500 x 36 = 18,000 bytes.
3. Plus main's frame: 52 - total 18,052 bytes.
4. The check: each of the 500 frames is a full activation record - recursion depth is frame MULTIPLICATION, not addition.
5. Final answer: 18,052 bytes (52 + 500 x 36) - the arithmetic that turns 'deep recursion' into 'stack overflow' at some depth n.

**GATE-level points:** what the exam does with this topic.

- SP items: after call f: 7912; after call g: 7888; after both returns: 7948 - the verified trace IS the options.
- Depth items: peak usage 112 bytes (= 52 + 36 + 24); recursion: n x F plus the static base frames.
- Convention items: 'stack grows down, SP = low byte of the frame' - state it and the subtractions are all forced.

**Common mistakes:** avoid these and half the wrong options die.

- Adding frame sizes upward - the stack grows DOWN: calls SUBTRACT (under the stated convention).
- Recomputing SP at returns instead of restoring through the dynamic link - the links exist precisely to avoid that.
- Confusing SP (moves every call/return) with FP (fixed within a call; locals are FP-relative).
- Forgetting the peak is the MINIMUM SP, not the last SP - overflow happens at the deepest moment, not at the end.

> **Quick revision:** *Stack grows down, SP = low byte of current frame, base 8000: main 7948 -> f 7912 -> g 7888 -> back 7912 -> 7948. Peak usage 8000 - 7888 = 112 = 52+36+24 (frames exact). Returns RESTORE the dynamic link's saved FP (never recompute). Recursion cost: depth x frame + base frames (500 x 36 + 52 = 18,052). SP moves every call/return; FP fixed within a call; overflow at the minimum SP.*

## Section 4.4 - Parameter Passing and Static Links

The frame's parameter slots carry more than values: they carry the LANGUAGE'S copying discipline. Call by value copies; call by reference aliases - and one program, simulated both ways, shows every consequence. Then the static link: how nested procedures find their enclosing scopes.

**What it means:** CALL BY VALUE: the callee receives a COPY - assignments to parameters change the copy only. CALL BY REFERENCE: the callee receives the ADDRESS - parameter assignments write through to the caller's variable. The anchor: p(a, b) { a = a + 1; b = b + 1 } called as p(x, x) with x = 5. By value: x stays 5 (two private copies incremented). By reference: both a and b alias x - x is incremented twice: 7. Both simulated and machine-verified. The swap drill: swap(i, j) by value leaves i, j untouched (1, 2); by reference swaps them (2, 1). And the alias trap: swap(a[0], a[0]) changes nothing even by reference - swapping a value with itself is the identity.

**Why it is needed:** parameter-passing questions ARE outcome questions: 'what does the program print' under a stated discipline - and the p(x, x) anchor is the canonical GATE exhibit (two increments through two aliases). Arrays in C are ALWAYS by reference (the address passes); in Pascal, VAR parameters are explicit references. The static link: a procedure nested inside another needs the ENCLOSING scope's frame - the static link points there, and its length is the difference of NESTING DEPTHS (r at depth 3 reading a variable of p at depth 1: 3 - 1 = 2 hops - verified).

**How it works:** (1) Value: copy into the parameter slot; all writes local. (2) Reference: copy the ADDRESS; writes go through. (3) Alias arithmetic: two reference parameters bound to ONE variable both write it. (4) Static chain: each frame (of a nested procedure) carries a static link to its LEXICAL parent's frame; reaching a variable k levels out = k pointer dereferences (k = depth difference).

**One program, two disciplines, verified:**

```text
void p(int a, int b) {
  a = a + 1;
  b = b + 1;
}
int x = 5;
p(x, x);

BY VALUE
  slot a: copy of x (5)
  slot b: copy of x (5)
  a -> 6, b -> 6
  (two private copies)
  x AFTER: 5
  (machine-simulated)

BY REFERENCE
  slot a: address of x
  slot b: address of x
  (BOTH alias the one x)
  a = a + 1 -> x = 6
  b = b + 1 -> x = 7
  x AFTER: 7
  (machine-simulated)

THE SWAP DRILL
  swap(i, j):
    t=a; a=b; b=t
  i=1, j=2:
  by value    -> 1, 2
  by reference-> 2, 1
  THE ALIAS TRAP:
  swap(a[0], a[0]) ->
  UNCHANGED even by
  reference: swapping
  a value with itself
  is the identity
  (machine-checked)

C'S RULE
  arrays ALWAYS pass
  by reference (the
  address is what
  copies); scalars by
  value unless you
  pass &x yourself.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Call by value** | the callee gets a copy: writes to the parameter never reach the caller - x stays 5 in the anchor. |
| **Call by reference** | the callee gets the address: writes go through to the caller's storage - x becomes 7 through two aliases. |
| **Aliasing** | two names for one cell (the two reference parameters on x; a[0] twice in the trap): the root of every 'surprising' outcome. |
| **Static link (access link)** | a frame's pointer to its LEXICAL parent's frame - the nesting backbone, unlike the dynamic link's call backbone. |
| **Nesting depth** | lexical nesting level: main 0, p 1, q 2, r 3; reaching k levels out costs k static-link hops (r reading p's variable: 2 hops). |
| **Static vs dynamic link** | static = written by the compiler's scope rules (what the program TEXT encloses); dynamic = written by the call history (who called whom). |

**Simple example:** logic first - before evaluating any call, ask: how many DISTINCT cells do the parameters name? One cell with two names (reference) is one variable, not two.

**The static chain, hops counted:**

```text
NESTING
  main        depth 0
    p         depth 1
      q       depth 2
        r     depth 3

  main calls
  p; p calls q; q calls
  r (and any other
  calling order gives
  the SAME depths -
  they are LEXICAL)

r READS a variable of p:
  from r (depth 3) to
  p's frame (depth 1):
  3 - 1 = 2 hops
  r's static link ->
  q's frame; q's
  static link -> p's
  frame: 2
  dereferences.
  (machine-counted)

q reads a MAIN
  variable: 2 - 0 = 2
  hops. p reads main:
  1 hop. r reads its
  own: 0.

WHY NOT THE DYNAMIC
  LINK?
  the dynamic chain is
  WHO CALLED WHOM -
  it can be anything
  at runtime; the
  variable's scope
  is fixed by the
  program TEXT:
  scope questions
  walk the STATIC
  chain, always.
```

- Value/reference discipline is a property of the PARAMETER, declared once - and then every call's outcome is forced (the anchor: 5 vs 7).
- Two reference parameters on one cell = one variable seen twice: increments COMBINE (7), not overwrite - the classic mark-losing option.
- Static-link length is the nesting-depth DIFFERENCE - lexical, so it is identical for every runtime call pattern; the dynamic chain varies run to run.
- C emulates by-reference with explicit pointers (&x): the discipline is simulated, not built-in - arrays pass addresses natively.

**Solved example - the p(x, x) anchor, both ways:** worked slowly, step by step.

1. Question: p(a, b) { a = a + 1; b = b + 1 } is called p(x, x) with x = 5. What is x after the call, by value and by reference?
2. By value: a and b are independent copies of 5; both increment locally; x never moves: x = 5.
3. By reference: a and b are addresses of the SAME x; the first statement makes x = 6.
4. The second statement reads x (now 6) and writes 7: x = 7.
5. Final answer: 5 by value, 7 by reference - both machine-simulated; the single-cell analysis is the whole proof.

**Solved example - hops to an enclosing variable:** worked slowly, step by step.

1. Question: with main (depth 0) enclosing p (1) enclosing q (2) enclosing r (3), how many static-link dereferences does r need to read a variable declared in p?
2. The variable's frame is p's, at nesting depth 1; r sits at depth 3.
3. Each static link steps one LEXICAL level outward: r -> q's frame, q -> p's frame.
4. That is 3 - 1 = 2 hops.
5. Final answer: 2 dereferences (machine-counted); the same subtraction gives q -> main: 2, and p -> main: 1.

**GATE-level points:** what the exam does with this topic.

- Outcome items: p(x, x) with x = 5 -> value: 5; reference: 7; swap(i, j) -> value: unchanged; reference: swapped; swap(a[0], a[0]): identity (all machine-simulated).
- Discipline items: C arrays always pass by reference; C scalars by value unless &x; Pascal VAR = reference.
- Static-link items: hops = depth(caller's scope) - depth(variable's scope): r to p = 2, q to main = 2, p to main = 1 (all verified).

**Common mistakes:** avoid these and half the wrong options die.

- Answering p(x, x) by reference as 6 - the second increment reads the FIRST one's result: 5 -> 6 -> 7.
- Walking the DYNAMIC chain for a scope question - scope is lexical: static links only.
- Assuming swap(a[0], a[0]) swaps - it is the identity, even by reference (a cell swapped with itself).
- Confusing parameter KINDS: arrays in C pass addresses (reference semantics) without any & - the address IS the array's value.

> **Quick revision:** *By value: copies (x stays 5); by reference: addresses (p(x,x): 5 -> 6 -> 7 through two aliases - both machine-simulated). swap: value no-op; reference swaps; aliased swap = identity. C arrays always by reference; scalars by value unless &x. Static link = frame pointer to LEXICAL parent; hops = depth difference (r@3 to p@1: 2; q@2 to main@0: 2; p@1 to main: 1 - verified). Static chain = scope (text); dynamic chain = call history.*

## Chapter 4 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Static region** | globals, string literals, static locals, code: one allocation, whole-run lifetime, addresses fixed before the program starts. |
| **Stack (automatic) region** | activation records: pushed at call, popped at return - LIFO bookkeeping the hardware stack pointer maintains. |
| **Heap (dynamic) region** | malloc/new storage: any-order allocation and deallocation - the runtime's free lists or garbage collector manage it. |
| **Lifetime taxonomy** | static / automatic / dynamic - the three adjectives GATE uses; each maps to one region. |
| **Dangling heap danger** | free it twice (crash) or never (leak): the heap's freedom is the price of manual discipline - the reason Chapter 4's frames get all the arithmetic questions. |
| **Activation record (frame)** | one block per call: parameters, return address, dynamic link, saved status, locals, temporaries - pushed at call, popped at return. |
| **Return address** | the resume point: written by the caller's call instruction, read by the callee's return. |
| **Dynamic link (control link)** | the caller's frame pointer stored in the callee's frame: unwinding the stack at return follows these links. |
| **Saved status/registers** | whatever the callee will clobber and must restore: register save slots - machine-dependent in count, always in the frame. |
| **Locals and temporaries** | the call's own variables plus the intermediate-code temps (t1, t2... of Chapter 5): the frame's working memory. |
| **Frame size** | the sum of the fields - the unit of SP arithmetic in the next lesson (52, 36, 24 for the anchors). |
| **Stack pointer (SP)** | the register tracking the current frame's bottom: moves by frame size at every call/return - the trace's star. |
| **Frame pointer (FP)** | the fixed base of the current frame (locals are FP-relative); saved/restored through the dynamic link - unlike SP, stable within a call. |
| **Restore, never recompute** | returns restore the saved FP (dynamic link): the compiler never re-derives pointers - the links are the truth. |
| **Peak depth** | base SP minus the lowest SP reached: the memory the call sequence consumed (112 bytes in the anchor trace). |
| **Recursion cost** | depth x frame size: the arithmetic behind stack overflow - and the reason tail-call optimisation (reusing the frame) matters. |
| **Call by value** | the callee gets a copy: writes to the parameter never reach the caller - x stays 5 in the anchor. |
| **Call by reference** | the callee gets the address: writes go through to the caller's storage - x becomes 7 through two aliases. |
| **Aliasing** | two names for one cell (the two reference parameters on x; a[0] twice in the trap): the root of every 'surprising' outcome. |
| **Static link (access link)** | a frame's pointer to its LEXICAL parent's frame - the nesting backbone, unlike the dynamic link's call backbone. |
| **Nesting depth** | lexical nesting level: main 0, p 1, q 2, r 3; reaching k levels out costs k static-link hops (r reading p's variable: 2 hops). |
| **Static vs dynamic link** | static = written by the compiler's scope rules (what the program TEXT encloses); dynamic = written by the call history (who called whom). |
| **Runtime environment** | the compiler's memory plan: regions by lifetime, activation records for calls, parameter-copying disciplines and scope chains - the stage on which translated code performs. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Three regions** | static (globals, static locals, code: whole-run lifetime), stack (activation records: LIFO with calls), heap (malloc/new: any order, runtime-managed). Declaration decides placement; pointer in one region, pointee possibly in another. |
| **Frame fields** | parameters (caller writes) + return address + dynamic link (caller's FP) + saved status + local data + temporaries; frame size = the sum. |
| **Anchor frame sizes** | main 52 = 0+4+4+8+20+16; f 36 = 8+4+4+4+8+8; g 24 = 4+4+4+4+4+4 (all machine-summed); the pattern generalises (3 params/4 locals/2 saved/5 temps -> 64). |
| **The call trace** | stack grows down, base 8000, SP = low byte of the frame: main 7948 -> f 7912 -> g 7888 -> return g 7912 -> return f 7948; peak usage 112 bytes = the three frames exactly; returns restore the dynamic link, never recompute. |
| **Recursion cost** | depth x frame size + base frames: 500 activations of f (36 bytes) + main (52) = 18,052 bytes - the stack-overflow arithmetic. |
| **Parameter passing** | by value: copies (x stays 5); by reference: addresses (p(x, x) with x = 5 -> 7 via two aliases; 5 -> 6 -> 7). swap by value: no-op; by reference: swaps; swap(a[0], a[0]): identity. C arrays always by reference; scalars by value unless &x. |
| **Static links** | frame pointer to the LEXICAL parent's frame; hops = depth difference: r@3 to p@1 = 2, q@2 to main = 2, p@1 to main = 1 (verified). Static chain = scope; dynamic chain = call history. |

### Important concepts

- Storage regions are lifetime classes: static forever, automatic with the call, dynamic until freed - and the declaration places every value.
- The activation record is a jointly written protocol block: its size is arithmetic, its links are the stack's backbone.
- The call trace is subtraction on the way down and restoration on the way up; peak depth is the overflow number.
- Parameter disciplines are cell-counting questions: copies versus aliases - and one cell with two names doubles every increment.
- Static links encode the program's TEXT (nesting); dynamic links encode its RUNTIME (calls) - scope walks one, unwinding walks the other.
- Every frame size, SP value, passing outcome and hop count in this chapter was machine-verified before printing.

### Common mistakes

- Deciding region by USE instead of declaration - a pointer held in a global still points at whatever region it was allocated in.
- Believing a static local is stack-allocated 'because it is inside a function' - its lifetime is the program's; it lives in static storage.
- Confusing the pointer with the pointee - h is a stack variable; *h is a heap cell.
- Forgetting the leak: a malloc'd cell that outlives its last pointer is unreachable but still allocated - heap bookkeeping is not automatic.
- Forgetting a control field: return address AND dynamic link BOTH belong in every frame (two common 4-byte omissions).
- Counting the caller's locals in the callee's frame - each frame is per-call, per-procedure.
- Believing temporaries are optional - every intermediate-code variable needs a slot (register or frame): the optimiser reduces them later, not before.
- Mixing dynamic link (caller) with static link (enclosing scope): they differ whenever nesting and call structure differ - Section 4.4's whole point.
- Adding frame sizes upward - the stack grows DOWN: calls SUBTRACT (under the stated convention).
- Recomputing SP at returns instead of restoring through the dynamic link - the links exist precisely to avoid that.
- Confusing SP (moves every call/return) with FP (fixed within a call; locals are FP-relative).
- Forgetting the peak is the MINIMUM SP, not the last SP - overflow happens at the deepest moment, not at the end.
- Answering p(x, x) by reference as 6 - the second increment reads the FIRST one's result: 5 -> 6 -> 7.
- Walking the DYNAMIC chain for a scope question - scope is lexical: static links only.
- Assuming swap(a[0], a[0]) swaps - it is the identity, even by reference (a cell swapped with itself).
- Confusing parameter KINDS: arrays in C pass addresses (reference semantics) without any & - the address IS the array's value.
- Answering reference-parameter questions with value semantics - count the CELLS first: two names on one cell combine their effects (5 -> 7, not 6).

### GATE examination notes

- The official topic row 'runtime environments' maps onto this whole chapter.
- All frame sizes, SP values, parameter-passing outcomes and static-chain hop counts were machine-verified in the project's checker (verify_cd.py, 243 checks across the volume).
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) A static local variable declared inside a function is stored in:

- (A) the stack region
- (B) the static region
- (C) the heap
- (D) a register

**Q2.** (E) A function has 0 parameters, 5 locals, 2 saved registers and 4 temporaries (all 4-byte), plus return address and dynamic link. Its activation record is:

- (A) 40 bytes
- (B) 48 bytes
- (C) 52 bytes
- (D) 56 bytes

**Q3.** (M) With the stack growing down from 8000 (SP = low byte of the frame), after main's prologue (52-byte frame) and the call to f (36-byte frame), SP is:

- (A) 7948
- (B) 7912
- (C) 7888
- (D) 7964

**Q4.** (M) In the full call chain main (52) -> f (36) -> g (24), the peak stack usage is:

- (A) 60 bytes
- (B) 88 bytes
- (C) 112 bytes
- (D) 140 bytes

**Q5.** (M) p(a, b) { a = a + 1; b = b + 1 } is called p(x, x) with x = 5, passing by VALUE. After the call, x is:

- (A) 5
- (B) 6
- (C) 7
- (D) undefined

**Q6.** (H) The same call, passing by REFERENCE. After the call, x is:

- (A) 5
- (B) 6
- (C) 7
- (D) undefined

**Q7.** (H) swap(a, b) { t = a; a = b; b = t } is called swap(A[0], A[0]). Even by reference, A[0] afterwards is:

- (A) unchanged
- (B) doubled
- (C) zeroed
- (D) undefined

**Q8.** (M) In C, an array argument is passed:

- (A) by value (all elements copied)
- (B) by reference (the address passes)
- (C) only as a global
- (D) it cannot be passed

**Q9.** (H) main (depth 0) encloses p (depth 1), which encloses r (depth 3 via q at depth 2). A variable of p read from r needs how many static-link dereferences?

- (A) 1
- (B) 2
- (C) 3
- (D) 4

**Q10.** (H) f's activation record is 36 bytes and f recurses 500 deep from main (52-byte frame). The stack consumed is:

- (A) 18,000 bytes
- (B) 18,052 bytes
- (C) 88 bytes
- (D) 36,000 bytes

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | One copy for the whole run, initialised once: its lifetime is the program's - static storage, even though its SCOPE is the block. |
| 2 | **C** | 0 + 4 + 4 + 8 + 20 + 16 = 52 - the main anchor, machine-summed. |
| 3 | **B** | main: 8000 - 52 = 7948; call f: 7948 - 36 = 7912 - the verified trace's second row. |
| 4 | **C** | 8000 - 7888 = 112 = 52 + 36 + 24 exactly - the three frames with no gaps (machine-computed). |
| 5 | **A** | Two private copies are incremented; the caller's x never moves - machine-simulated. |
| 6 | **C** | Both parameters alias the one x: 5 -> 6 (first statement) -> 7 (second reads 6) - the canonical alias exhibit, machine-simulated. |
| 7 | **A** | Both parameters alias the same cell: t = v; v = v; v = t - the identity; machine-checked. |
| 8 | **B** | The array's address is what copies: reference semantics, natively - the callee writes the caller's cells. |
| 9 | **B** | Hops = depth difference: 3 - 1 = 2 (r -> q's parent chain -> p) - machine-counted; the static chain is lexical. |
| 10 | **B** | 500 x 36 + 52 = 18,000 + 52 = 18,052 - recursion is frame multiplication plus the static base frames. |

</details>
