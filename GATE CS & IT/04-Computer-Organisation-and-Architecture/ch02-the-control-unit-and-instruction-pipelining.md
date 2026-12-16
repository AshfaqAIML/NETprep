# Chapter 2 - The Control Unit and Instruction Pipelining

> Subject: Computer Organisation and Architecture (Section 4 of the CS paper)
> Place in the textbook: Computer Organisation and Architecture Volume, Chapter 2 of 3
> Covers the official topics: ALU, data-path and control unit (control side); instruction pipelining, pipeline hazards
> Prepared: 16 December 2026

The control unit is the conductor: it converts each opcode into the sequence of control signals that drives the datapath. Pipelining then overlaps the phases of successive instructions so the hardware never idles - and hazards are the taxes that pipeline design pays.

How this chapter works: four lessons. Micro-operations and the two control styles first (hardwired versus microprogrammed), then pipelining's timing arithmetic (the k + n - 1 law, speedup and efficiency), then the three hazard families with forwarding, branch penalties and stall accounting, and finally the question families GATE asks.

Prerequisites: Chapter 1's instruction cycle and CPI arithmetic. The exam habit for this chapter: every pipeline claim is countable - total cycles, stall cycles, CPI - and the project's verifier simulates a five-stage pipeline with in-order stage occupancy to check every number quoted here.

## Section 2.1 - Micro-operations and the Control Unit

Chapter 1 left the cycle at micro-operations; the control unit generates them - either as pure logic (hardwired) or as a stored program of control words (microprogrammed). The choice is the classic speed-versus-flexibility trade.

**What it means:** hardwired control is combinational and sequential logic (a state machine) that raises the control signals directly from the opcode and state - fast, hard to change. Microprogrammed control stores each instruction's signal pattern as a microinstruction in control memory (a ROM): the microsequencer fetches control words the way the CPU fetches instructions - slower, but fixable and extendable. A microinstruction has three parts: condition fields (which flags to test), sequencing bits (next microinstruction address), and control fields (which signals to raise).

**Why it is needed:** the control style prices instruction complexity: RISC's simple, uniform instructions suit hardwired logic (Chapter 1's formats), while CISC's rich instructions are only practical microcoded; GATE asks the comparison, microinstruction fields, and control-memory sizes.

**How it works:** (1) Size the control store: microinstructions x control-word width - 125 microinstructions x 50 bits = 6250 bits. (2) Horizontal microinstructions: one bit per control signal - wide, parallel, no decoding. (3) Vertical: encoded control fields needing a decoder - narrow, cheaper, slower. (4) Nanoprogramming: a second level stores the (very wide) control words, while the first level (narrow) sequences - two memory levels instead of one wide one.

**The control card (every number machine-verified):**

```text
HARDWIRED CONTROL
  signals = f(opcode, state, flags)
  implementation: gates, decoders,
    a sequence counter
  speed: fast (no memory read per
    step)
  change: redesign the logic

MICROPROGRAMMED CONTROL
  control memory (ROM) holds
  microinstructions; the
  microsequencer walks them:
    uAR <- uPC; signals <- CM[uAR]
  one control word per clock
  speed: slower (control memory
    read per step)
  change: rewrite the microcode

MICROINSTRUCTION FORMAT
  | condition | sequencing | control |
    which flags    next uPC      the
    to test        (branch or    signal
                   increment)     pattern

SIZE COMPUTATIONS
  125 microinstructions x 50-bit
    control words = 6250 bits
  128 x 40 = 5120 bits
  (bits = words x width)

HORIZONTAL vs VERTICAL
  horizontal: 1 bit per signal -
    100 signals -> 100+ bits, all
    raised in parallel, no decoder
  vertical: encoded fields -
    3 bits select 1 of 8 actions,
    a decoder expands them
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Hardwired control** | control signals from logic circuits: the fastest style, the least flexible - RISC territory. |
| **Microprogrammed control** | control signals stored as control words in control memory, walked by a microsequencer: flexible, slower - CISC territory. |
| **Microinstruction** | one control word: condition fields + sequencing bits + control-signal fields. |
| **Control memory** | the ROM holding the microprogram; its size = number of microinstructions x control-word width. |
| **Horizontal microinstruction** | wide, minimally encoded - near one bit per control signal; parallelism without decoders. |
| **Nanoprogramming** | two-level control store: narrow microinstructions point into a nanostore of wide control words - saves memory when words repeat. |

**Simple example:** logic first - a control question is either a comparison (which style for which goal), a sizing (words x width), or a field question (what the three microinstruction parts do).

**Sizing the control store:**

```text
"A machine's microprogram uses
 125 microinstructions; each
 control word is 50 bits.  What
 is the control memory size?"

Size = 125 x 50 = 6250 bits.

THE VERTICAL VARIANT
  If 40 signals are encoded into
  3-bit fields... say 10 fields
  of 8 actions each: control
  portion 10 x 3 = 30 bits, plus
  sequencing and condition bits
  - NARROWER words, but each
  field needs its decoder (and
  only one action per field per
  cycle).

WHY IT MATTERS
  The same machine hardwired
  needs no control memory at all
  - the trade is logic-gate
  complexity versus stored words;
  RISC machines chose logic,
  CISC machines chose memory.
```

- The microsequencer is a CPU in miniature: uPC, condition test, and a branch per microinstruction - the analogy is exact.
- Microcode is why CISC could afford complex instructions: one macroinstruction becomes a micro-routine of control words.
- Horizontal control words raise many signals in one cycle (parallel micro-ops); vertical ones raise one action per field.
- Control-memory width drives cost: horizontal needs more bits per word, vertical needs decoders and more cycles.

**Solved example - the sizing computation:** worked slowly, step by step.

1. Question: a microprogrammed control unit has 128 microinstructions of 40 bits each. Give the control memory size in bits.
2. Size = number of words x width.
3. Size = 128 x 40 = 5120 bits.
4. If the word address field must also fit the microinstruction format: 128 = 2^7 addresses, so sequencing needs at least 7 bits.
5. Final answer: 5120 bits of control memory, and a 7-bit minimum sequencing field (both verified by computation).

**Solved example - choosing the style:** worked slowly, step by step.

1. Question: a team must add a new complex instruction after fabrication. Which control style should they have chosen, and why?
2. After fabrication, logic cannot be rewritten - hardwired control is frozen.
3. Microprogrammed control only needs new control words in (writable) control memory.
4. So microprogrammed is the choice; the price paid is a control-memory read per step - slightly slower.
5. Final answer: microprogrammed control - flexibility after deployment is precisely what it buys.

**GATE-level points:** what the exam does with this topic.

- Comparison items: hardwired is faster / microprogrammed is flexible; RISC pairs with hardwired, CISC with microcoded - learn the table as fixed pairs.
- Sizing items: words x width in bits, plus the address-field width = ceil(log2 words).
- Field items: the three microinstruction parts (condition, sequencing, control) and horizontal-versus-vertical encoding.

**Common mistakes:** avoid these and half the wrong options die.

- Sizing the control memory in bytes when the question asks bits - control words are not byte-aligned.
- Believing microprogramming is always slower for the WHOLE machine - it is slower per control step, but complex instructions can beat multi-instruction sequences.
- Confusing the microsequencer with the CPU's PC - one walks control words, the other walks instructions.
- Calling any encoded field 'nanoprogramming' - that term is reserved for the two-level store.

> **Quick revision:** *Hardwired: logic, fast, rigid, RISC. Microprogrammed: control ROM + microsequencer, flexible, CISC. Microinstruction = condition + sequencing + control fields. Sizes: 125x50 = 6250 bits; 128x40 = 5120 bits. Horizontal: 1 bit/signal, wide, parallel; vertical: encoded + decoder, narrow. Nanoprogramming: two-level store.*

## Section 2.2 - Pipelining Fundamentals

Pipelining does not make one instruction faster - it makes throughput higher by overlapping instructions, one in each stage, like an assembly line. The timing law is short: n instructions on k stages take k + n - 1 cycles.

**What it means:** the classic five stages: IF (instruction fetch), ID (decode / register read), EX (ALU), MEM (memory access), WB (write-back), with pipeline registers (IF/ID, ID/EX, EX/MEM, MEM/WB) latching the partial results between stages. Ideal timing: cycles = k + n - 1, one instruction completing per cycle after the fill - CPI = 1. Speedup over the unpipelined machine approaches k as n grows; efficiency = n / (k + n - 1).

**Why it is needed:** pipelining is the reason modern processors run near one instruction per cycle, and its arithmetic - cycles, speedup, efficiency - is the most reliable numerical item in the section.

**How it works:** (1) The pipeline register carries each instruction's partially-done work to the next stage - the stages never touch the same latch twice. (2) Fill: k - 1 cycles to prime, then one completion per cycle. (3) Anchor: k = 5, stage time 2 ns, n = 100: T = 104 x 2 = 208 ns; unpipelined = 100 x 5 x 2 = 1000 ns; speedup = 1000/208 = 4.81; efficiency = 100/104 = 96.2%. (4) Deeper pipelines (more stages) push clock rate up but lengthen the fill and the hazard windows - Lesson 2.3's cost.

**The timing law at work (machine-verified):**

```text
FIVE-STAGE PIPELINE, 7 INSTRUCTIONS
  cycle: 1  2  3  4  5  6  7  8  9 10 11
  I1    IF ID EX ME WB
  I2       IF ID EX ME WB
  I3          IF ID EX ME WB
  I4             IF ID EX ME WB
  I5                IF ID EX ME WB
  I6                   IF ID EX ME WB
  I7                      IF ID EX ME WB
  -> first completion at cycle 5,
     then one per cycle: 7 done
     at cycle 11 = 5 + 7 - 1

THE ANCHOR COMPUTATION
  k = 5, t = 2 ns/stage, n = 100
  pipelined:  T = (5+99) x 2 = 208 ns
  unpipelined: T = 100 x 5 x 2 = 1000 ns
  speedup  = 1000 / 208 = 4.81
  efficiency = 100 / 104 = 96.2%

THE LAWS
  cycles = k + n - 1 (+ stalls)
  speedup -> k as n -> infinity
  efficiency = n / (k + n - 1)
  ideal CPI = 1 (after fill)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Pipeline stages (IF, ID, EX, MEM, WB)** | fetch, decode/register-read, ALU, memory, write-back - the standard five divisions of an instruction. |
| **Pipeline registers** | latches between stages carrying each instruction's in-flight state (IF/ID, ID/EX, EX/MEM, MEM/WB). |
| **Fill (drain)** | the k - 1 startup cycles before the first completion (and the tail while the last instructions finish). |
| **Throughput vs latency** | pipelining improves throughput (completions per cycle); single-instruction latency is unchanged or slightly worse (register overhead). |
| **Speedup** | unpipelined time / pipelined time; bounded by k (the stage count) no matter how many instructions. |
| **Efficiency** | busy stages / total stage slots = n / (k + n - 1): the fraction of the pipeline actually working. |

**Simple example:** logic first - count cycles, then convert: cycles x stage time is the answer; the unpipelined comparison is n x k x t, and the ratio is the speedup.

**The three-line method:**

```text
"A 6-stage pipeline, 4 ns per
 stage, 1000 instructions. Find
 total time and speedup."

pipelined:  T = (6 + 999) x 4
              = 1005 x 4 = 4020 ns
unpipelined: T = 1000 x 6 x 4
              = 24000 ns
speedup:   24000 / 4020 = 5.97
           ( -> k = 6 as n grows)

SANITY ANCHOR
  speedup can never exceed k - if
  a computed speedup beats the
  stage count, an arithmetic slip
  happened (common: using n-1
  instead of k+n-1 cycles).
```

- Ideal CPI is 1, not 0: the fill is amortised, not eliminated - speedup < k always, and equals k only in the limit.
- The stage time is set by the SLOWEST stage - balancing stages is the pipeline designer's first job.
- Pipeline registers add delay: single-instruction latency is k x (stage + register) overhead - throughput is the prize.
- Every stall cycle (next lesson) adds directly to the cycle count: cycles = k + n - 1 + S.

**Solved example - the anchor computation:** worked slowly, step by step.

1. Question: a 5-stage pipeline with 2 ns stages executes 100 instructions. Find the total time, speedup over the unpipelined machine, and efficiency.
2. Cycles = k + n - 1 = 5 + 99 = 104; T = 104 x 2 ns = 208 ns.
3. Unpipelined: each instruction needs all 5 stages: 100 x 5 x 2 = 1000 ns.
4. Speedup = 1000 / 208 = 4.81 (approaching, but never reaching, 5).
5. Final answer: 208 ns, speedup 4.81, efficiency 100/104 = 96.2% - all machine-verified.

**Solved example - the limit question:** worked slowly, step by step.

1. Question: what speedup does a k-stage pipeline achieve as the instruction count tends to infinity, and why?
2. Cycles = k + n - 1; unpipelined cycles = n x k.
3. Speedup = nk / (k + n - 1); divide numerator and denominator by n.
4. As n grows, the denominator's n dominates: speedup -> k.
5. Final answer: k - the stage count is the ceiling; the fill cost (k - 1 cycles) vanishes in the limit.

**GATE-level points:** what the exam does with this topic.

- Three families: total cycles/time (k + n - 1, times stage period), speedup versus the limit k, and efficiency n/(k+n-1).
- Option traps: forgetting the fill (n cycles instead of k + n - 1), and speedup computed as pipelined/unpipelined upside down.
- Stage-balancing items appear as word problems: the pipeline runs at the slowest stage's period - recompute with the new slow stage.

**Common mistakes:** avoid these and half the wrong options die.

- Using cycles = n (no fill) or k + n (double-counted fill) - the law is k + n - 1.
- Timing the pipeline with the average stage period instead of the slowest stage's.
- Believing pipelining reduces single-instruction latency - it improves throughput only.
- Reporting efficiency as (k+n-1)/n - it is the inverse (busy fraction).

> **Quick revision:** *Stages IF/ID/EX/MEM/WB + pipeline registers. Cycles = k+n-1 (+stalls); 5-stage, 100 instr: 104 cycles; 2 ns stages -> 208 ns vs 1000 ns, speedup 4.81, efficiency 100/104 = 96.2%. Speedup -> k as n -> inf. Slowest stage sets the clock. CPI ideal 1. Fill = k-1.*

## Section 2.3 - Pipeline Hazards

Hazards are the situations that stop the pipeline: structural (two instructions want one resource), data (an instruction needs a result not yet computed) and control (a branch leaves the wrong instructions in flight). Each has a fix, and each fix has a price in stall cycles.

**What it means:** structural: resource conflict - the fix is duplication (separate I- and D-caches, extra adders). Data: RAW (true dependency - instruction i+1 reads what i writes), WAR/WAW (ordering dependencies of out-of-order machines; a simple in-order pipeline mainly meets RAW). The RAW fix is forwarding - EX results feed straight to the next EX - but a load's data arrives only at end of MEM, so load-use pairs still pay 1 stall. Control: a branch's direction is unknown while the next instructions enter - flush them (penalty = stages between fetch and resolution) or predict; resolved in MEM costs 3 flush cycles, resolved in ID costs 1.

**Why it is needed:** hazard questions are the pipeline exam's centre of gravity - stall counts for given sequences, CPI with hazard frequencies, and the forwarding fix's limits; every one is exact arithmetic.

**How it works:** (1) Stall accounting: CPI = 1 + stalls per instruction; a taken-branch frequency f, penalty p, contributes f x p. (2) Anchor: 20% branches, 60% taken, penalty 3: CPI = 1 + 0.2 x 0.6 x 3 = 1.36. (3) Load-use with forwarding: 1 stall; without forwarding 2. (4) The ALU chain ADD R1; SUB R4,R1; AND R6,R1; OR R8,R1: with forwarding 8 cycles (0 stalls); without, the pipeline waits for the ADD's WB - 10 cycles (2 stalls) under the same-cycle register-file timing used in this book's simulations.

**The hazard ledger (every number machine-simulated):**

```text
STRUCTURAL
  cause: two instructions, one
  resource (single memory: IF
  vs MEM; one ALU: two EXs)
  fix: duplicate (split caches,
  forwarding adders) - or stall
  1 cycle per conflict

DATA (RAW on R1)
  ADD R1, R2, R3
  SUB R4, R1, R5     <- reads R1
  AND R6, R1, R7     <- reads R1
  OR  R8, R1, R9     <- reads R1
  with forwarding:    0 stalls
     (8 cycles for the four)
  without forwarding: 2 stalls
     (10 cycles) - SUB waits for
     ADD's WB; the backup covers
     AND and OR
  LOAD-USE (the exception):
  LW  R1, 0(R2)
  ADD R3, R1, R4
  with forwarding:    1 stall
     (load data ready end MEM;
      ADD's EX must slip 1)
  without forwarding: 2 stalls

CONTROL
  branch resolved in MEM:
    taken penalty = 3 (flush IF,
    ID, EX)
  resolved in ID: penalty = 1
  CPI = 1 + freq x taken x p
    20% branches, 60% taken,
    penalty 3: CPI = 1.36
    same with ID resolution:
    CPI = 1 + 0.2x0.6x1 = 1.12

COMBINED ANCHOR
  15% branches, 40% taken,
  penalty 2, plus 0.3 data-stall
  cycles per instruction:
  CPI = 1 + 0.15x0.4x2 + 0.3
      = 1.42  (verified)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Structural hazard** | two instructions need the same hardware in the same cycle; fixed by duplicating resources or inserting stalls. |
| **Data hazard (RAW)** | a consumer reads before the producer writes - the true dependency; forwarding resolves most cases at zero cost. |
| **WAR / WAW hazards** | write-after-read and write-after-write ordering hazards - invisible in a simple in-order pipeline, real in out-of-order machines. |
| **Forwarding (bypassing)** | ALU results routed from the producer's stage output straight to the consumer's ALU input, skipping the register file. |
| **Load-use hazard** | the exception forwarding cannot fix: load data exists only at the end of MEM, so an immediately following use costs 1 stall. |
| **Control hazard** | the branch direction is unknown while younger instructions flow; fixes: early resolution (ID), prediction (static/dynamic), delayed branch. |
| **Branch penalty** | cycles flushed on a taken branch = number of stages between fetch and resolution (MEM: 3; ID: 1 in the 5-stage pipeline). |

**Simple example:** logic first - classify the hazard (resource, dependency, branch), then apply the family's price table: structural 1 stall or a duplicate, RAW 0 or 1 with forwarding, branch freq x taken x penalty.

**The CPI worksheet:**

```text
"20% of instructions are
 branches; 60% of them are
 taken; each taken branch
 flushes 3 cycles (resolution
 in MEM).  Loads are 20% and
 half of them are used by the
 NEXT instruction (1 stall
 even with forwarding)."

branch stalls = 0.20 x 0.60 x 3
             = 0.36 per instr
load-use stalls = 0.20 x 0.5 x 1
             = 0.10 per instr
CPI = 1 + 0.36 + 0.10 = 1.46

TIME CHECK (2 GHz, 10^9 instr)
  cycles = 1.46 x 10^9
  T = 1.46 x 10^9 x 0.5 ns = 0.73 s
  (vs 0.5 s at CPI 1: the hazards
   cost 46% more time - the tax
   the next fixes buy down.)
  (all arithmetic verified)
```

- RAW is the hazard of real programs; WAR and WAW exist only once instructions can complete out of order - the in-order 5-stage pipeline never sees them.
- Forwarding paths run stage-to-stage (EX->EX, MEM->EX); the register file itself forwards WB->ID in the same cycle (split-phase).
- Prediction converts control hazards into misprediction costs: a correct prediction costs 0 cycles; the design question is the miss rate x penalty.
- Deeper pipelines lengthen hazard windows: resolution moves further from fetch, so the same branch frequency costs more - the MHz trade.

**Solved example - stall counting on a real sequence:** worked slowly, step by step.

1. Question: how many stall cycles does the sequence ADD R1,R2,R3; SUB R4,R1,R5; AND R6,R1,R7; OR R8,R1,R9 cost on the 5-stage pipeline (a) with full forwarding, (b) with none?
2. (a) With forwarding: ADD's result leaves EX at cycle 3; SUB's EX at cycle 4 can consume it directly - 0 stalls; the chain finishes in 8 cycles.
3. (b) Without forwarding: SUB's register read must wait for ADD's WB (cycle 5) - SUB's ID slips to cycle 5, 2 stall cycles; AND and OR are delayed by the backup automatically.
4. The chain finishes in 10 cycles: 2 stalls. (Verified by the project's in-order pipeline simulation.)
5. Final answer: 0 stalls (8 cycles) with forwarding; 2 stalls (10 cycles) without - the exact count of every cycle is simulated, not estimated.

**Solved example - the load-use exception:** worked slowly, step by step.

1. Question: LW R1, 0(R2) followed immediately by ADD R3, R1, R4 - how many stalls with full forwarding, and why?
2. The load's data is available only at the END of MEM (cycle 4); the ADD's EX would naturally be cycle 4.
3. Forwarding MEM->EX exists, but the value must exist first: the ADD's EX slips to cycle 5.
4. So 1 stall cycle - the one case full forwarding cannot fix.
5. Final answer: 1 stall (the scheduler's fix is to place an independent instruction in the gap).

**GATE-level points:** what the exam does with this topic.

- Three families: count stalls for a given sequence (forwarding on/off, load-use), compute CPI from hazard frequencies, and classify a scenario as structural/data/control.
- The CPI anchor family: 1 + branch stalls + data stalls, with branch stalls = freq x taken-fraction x penalty - all four numbers appear in the question.
- Fix-matching items: split caches (structural), forwarding (RAW), early resolution/prediction (control), scheduling (load-use).

**Common mistakes:** avoid these and half the wrong options die.

- Counting load-use as 2 stalls WITH forwarding - forwarding gets it to 1; only no-forwarding pays 2.
- Applying the branch penalty to ALL branches - only the TAKEN ones flush (the untaken path was correct all along).
- Believing WAR/WAW appear in simple pipelines - they need out-of-order completion to matter.
- Forgetting that stalls lengthen the cycle count of Lesson 2.2's law: cycles = k + n - 1 + S.

> **Quick revision:** *Structural: conflict, fix = duplicate/split caches. Data: RAW chain with forwarding 0 stalls (8 cycles for ADD;SUB;AND;OR), without 2 (10 cycles); load-use 1 with / 2 without forwarding. Control: penalty 3 (MEM-resolved) / 1 (ID); CPI = 1 + 0.2x0.6x3 = 1.36; combined anchor 1.42. Forwarding: EX->EX, MEM->EX, WB->ID split-phase. Cycles = k+n-1+S.*

## Section 2.4 - The GATE Pipeline Families

The section's questions reduce to four families: control-unit comparison and sizing, the timing law, hazard stall counting, and CPI with hazard frequencies. This closing lesson drills them together the way the paper mixes them.

**What it means:** family 1: hardwired versus microprogrammed (and the sizing words x width). Family 2: cycles = k + n - 1 (+S), speedup -> k, efficiency = n/(k+n-1). Family 3: stalls for a sequence (forwarding on or off; load-use = 1 with forwarding). Family 4: CPI = 1 + hazard rates, then T = I x CPI / rate.

**Why it is needed:** the exam rarely announces which family a question belongs to - a stall count hides inside a CPI, a control-memory size sits beside a speedup; recognising the family in one read is the skill.

**How it works:** (1) Read the question for its unknown: time, cycles, speedup, CPI, stalls, or bits. (2) Write the family's formula before substituting. (3) Carry the stall tax into every downstream number (cycles feed time; CPI feeds time). (4) Sanity-check: speedup <= k, CPI >= 1, efficiency <= 1 - any violation means an arithmetic slip.

**A mixed drill in one table (every value machine-verified):**

```text
QUESTION                        FAMILY    ANSWER/KEY
--------------------------------------------------------------------
"128 microinstr x 40 bits"       control   5120 bits
"5 stages, 2 ns, 100 instr"      timing    208 ns
"speedup limit as n -> inf"       timing    k (5 here)
"efficiency, 5 stages, 100"       timing    96.2%
"load-use with forwarding"        hazard    1 stall
"ADD;SUB;AND;OR, no forwarding"   hazard    2 stalls (10 cyc)
"20% br, 60% taken, pen 3"        CPI       1.36
"15% br 40% taken pen 2 + 0.3
 data stalls"                     CPI       1.42
"why split I/D caches?"           structural  fix IF-vs-MEM
"hardwired vs microprogrammed"    control   fast vs flexible

SANITY LIMITS (never violated)
  speedup <= k   CPI >= 1
  efficiency <= 1  stalls >= 0
  every entry above was computed
  or simulated in the project's
  checker.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Family 1: control unit** | hardwired (fast, rigid) versus microprogrammed (flexible, control store); sizing = words x width. |
| **Family 2: timing law** | cycles = k + n - 1 (+S); speedup -> k; efficiency = n/(k+n-1). |
| **Family 3: stall counting** | sequence-level stalls: 0 for forwarded ALU chains, 1 for load-use with forwarding, 2 without. |
| **Family 4: hazard CPI** | CPI = 1 + branch rate x taken fraction x penalty + data-stall rate; feeds T = I x CPI / rate. |

**Simple example:** logic first - find the unknown, write the formula, substitute, and check the answer against the sanity limits before moving on.

**One question, two families chained:**

```text
"A 5-stage 2 GHz pipeline runs
 10^9 instructions.  Branches
 are 20% (60% taken, penalty 3);
 loads are 30% and half are
 followed by an immediate use
 (1 stall each).  Find T."

Family 4 first (CPI):
  branch stalls = 0.2x0.6x3 = 0.36
  load-use stalls = 0.3x0.5x1 = 0.15
  CPI = 1 + 0.36 + 0.15 = 1.51

Family timing (T):
  T = I x CPI / rate
    = 10^9 x 1.51 / 2x10^9
    = 0.755 s

Sanity: CPI >= 1 ok; a CPI-1
machine would take 0.5 s - the
hazard tax is 51% more time.
(computed and verified)
```

- Every family's output feeds the next: stalls -> CPI -> cycles -> time - keep the chain in order and the arithmetic stays short.
- The sanity limits (speedup <= k, CPI >= 1, efficiency <= 1) catch nearly every substitution slip at zero cost.
- The worked numbers of this chapter (208 ns, 4.81, 96.2%, 1.36, 1.42, 5120 bits) are the exam's favourite neighbourhood - they reappear in the practice set below.
- All of them were produced by the project's pipeline simulator or direct computation - the same checks any candidate can redo by hand.

**Solved example - the chained computation:** worked slowly, step by step.

1. Question: for the pipeline of this lesson's example, what is the speedup over an unpipelined machine with the same 5 stages and clock?
2. Unpipelined CPI = 5 (every instruction walks all stages alone).
3. Pipelined CPI = 1.51 (computed: 1 + 0.36 branch + 0.15 load-use).
4. Speedup = 5 / 1.51 = 3.31.
5. Final answer: 3.31 - under the ceiling of 5, exactly as the sanity limit promises (verified).

**Solved example - the classification read:** worked slowly, step by step.

1. Question: 'A load instruction and a subsequent add want the register file's write port in the same cycle' - which hazard, and what is the standard fix?
2. Two instructions, one resource, one cycle: that is a structural hazard by definition.
3. The fix is duplication or scheduling - here, a second write port (or separate read/write ports, the usual register-file design).
4. A data hazard, by contrast, would be the ADD reading a value the LOAD has not written - a dependency, not a port conflict.
5. Final answer: structural hazard; fix by adding the port - classify by RESOURCE conflict versus VALUE dependency.

**GATE-level points:** what the exam does with this topic.

- Four families cover the section: control comparison/sizing, the timing law, stall counting, hazard CPI - the drill table of this lesson.
- Chained questions (stalls -> CPI -> T -> speedup) are the two-mark format; write each family's formula before substituting.
- Chapter 3 reuses this arithmetic: cache misses and I/O waits are just two more stall sources priced into the same CPI.

**Common mistakes:** avoid these and half the wrong options die.

- Mixing families mid-computation (using k + n - 1 when the question gives CPI) - identify the unknown first.
- Forgetting stalls in the speedup numerator (unpipelined means CPI = k, not 1).
- Reporting cycle counts when the question asks time - multiply by the period.
- Believing the branch penalty applies to predicted-correct branches - only flushes cost.

> **Quick revision:** *Families: control (5120 bits; fast vs flexible), timing (104 cycles, 208 ns, 4.81, 96.2%), stalls (0 forwarded chain; 1 load-use; 2 without forwarding), CPI (1.36; 1.42; chained 1.51 -> 0.755 s -> speedup 3.31). Sanity: speedup <= k, CPI >= 1. Stalls -> CPI -> cycles -> time.*

## Chapter 2 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Hardwired control** | control signals from logic circuits: the fastest style, the least flexible - RISC territory. |
| **Microprogrammed control** | control signals stored as control words in control memory, walked by a microsequencer: flexible, slower - CISC territory. |
| **Microinstruction** | one control word: condition fields + sequencing bits + control-signal fields. |
| **Control memory** | the ROM holding the microprogram; its size = number of microinstructions x control-word width. |
| **Horizontal microinstruction** | wide, minimally encoded - near one bit per control signal; parallelism without decoders. |
| **Nanoprogramming** | two-level control store: narrow microinstructions point into a nanostore of wide control words - saves memory when words repeat. |
| **Pipeline stages (IF, ID, EX, MEM, WB)** | fetch, decode/register-read, ALU, memory, write-back - the standard five divisions of an instruction. |
| **Pipeline registers** | latches between stages carrying each instruction's in-flight state (IF/ID, ID/EX, EX/MEM, MEM/WB). |
| **Fill (drain)** | the k - 1 startup cycles before the first completion (and the tail while the last instructions finish). |
| **Throughput vs latency** | pipelining improves throughput (completions per cycle); single-instruction latency is unchanged or slightly worse (register overhead). |
| **Speedup** | unpipelined time / pipelined time; bounded by k (the stage count) no matter how many instructions. |
| **Efficiency** | busy stages / total stage slots = n / (k + n - 1): the fraction of the pipeline actually working. |
| **Structural hazard** | two instructions need the same hardware in the same cycle; fixed by duplicating resources or inserting stalls. |
| **Data hazard (RAW)** | a consumer reads before the producer writes - the true dependency; forwarding resolves most cases at zero cost. |
| **WAR / WAW hazards** | write-after-read and write-after-write ordering hazards - invisible in a simple in-order pipeline, real in out-of-order machines. |
| **Forwarding (bypassing)** | ALU results routed from the producer's stage output straight to the consumer's ALU input, skipping the register file. |
| **Load-use hazard** | the exception forwarding cannot fix: load data exists only at the end of MEM, so an immediately following use costs 1 stall. |
| **Control hazard** | the branch direction is unknown while younger instructions flow; fixes: early resolution (ID), prediction (static/dynamic), delayed branch. |
| **Branch penalty** | cycles flushed on a taken branch = number of stages between fetch and resolution (MEM: 3; ID: 1 in the 5-stage pipeline). |
| **Family 1: control unit** | hardwired (fast, rigid) versus microprogrammed (flexible, control store); sizing = words x width. |
| **Family 2: timing law** | cycles = k + n - 1 (+S); speedup -> k; efficiency = n/(k+n-1). |
| **Family 3: stall counting** | sequence-level stalls: 0 for forwarded ALU chains, 1 for load-use with forwarding, 2 without. |
| **Family 4: hazard CPI** | CPI = 1 + branch rate x taken fraction x penalty + data-stall rate; feeds T = I x CPI / rate. |
| **Pipeline hazard** | any situation - resource conflict, unresolved dependency, unknown branch direction - that forces the pipeline to stall or flush; the tax pipelining pays for overlap. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Control memory size** | microinstructions x control-word width: 125 x 50 = 6250 bits; 128 x 40 = 5120 bits. |
| **Pipeline timing** | cycles = k + n - 1 (+ stalls); T = cycles x stage period; 5-stage, 2 ns, 100 instructions: 104 cycles, 208 ns vs 1000 ns unpipelined. |
| **Speedup and efficiency** | speedup = unpipelined/pipelined time -> k as n -> infinity (4.81 here); efficiency = n / (k + n - 1) = 100/104 = 96.2%. |
| **Hazard stall prices** | ALU chain with forwarding: 0 (ADD;SUB;AND;OR in 8 cycles); without forwarding: 2 stalls (10 cycles); load-use: 1 stall with forwarding, 2 without. |
| **Branch penalty** | stages between fetch and resolution: MEM-resolved = 3 flush cycles, ID-resolved = 1 (5-stage pipeline). |
| **Hazard CPI** | CPI = 1 + branch rate x taken fraction x penalty + data-stall rate: 1 + 0.2x0.6x3 = 1.36; 1 + 0.15x0.4x2 + 0.3 = 1.42. |
| **Chained performance** | CPI = 1.51 -> T = 10^9 x 1.51 / 2 GHz = 0.755 s; speedup over unpipelined CPI-5 = 5/1.51 = 3.31. |

### Important concepts

- Hardwired control buys speed, microprogrammed buys flexibility; the control store sizes as words x width.
- Pipelining overlaps instructions: cycles = k + n - 1, ideal CPI 1, speedup bounded by k, efficiency n/(k+n-1).
- Structural hazards need duplicated resources; RAW hazards need forwarding; load-use is forwarding's one failure.
- Control hazards are priced as taken-branch rate x penalty; early resolution and prediction cut the penalty.
- Stalls chain through CPI into time: every hazard question ends in the T = I x CPI / rate formula.
- Sanity limits (speedup <= k, CPI >= 1, efficiency <= 1) catch substitution slips instantly.

### Common mistakes

- Sizing the control memory in bytes when the question asks bits - control words are not byte-aligned.
- Believing microprogramming is always slower for the WHOLE machine - it is slower per control step, but complex instructions can beat multi-instruction sequences.
- Confusing the microsequencer with the CPU's PC - one walks control words, the other walks instructions.
- Calling any encoded field 'nanoprogramming' - that term is reserved for the two-level store.
- Using cycles = n (no fill) or k + n (double-counted fill) - the law is k + n - 1.
- Timing the pipeline with the average stage period instead of the slowest stage's.
- Believing pipelining reduces single-instruction latency - it improves throughput only.
- Reporting efficiency as (k+n-1)/n - it is the inverse (busy fraction).
- Counting load-use as 2 stalls WITH forwarding - forwarding gets it to 1; only no-forwarding pays 2.
- Applying the branch penalty to ALL branches - only the TAKEN ones flush (the untaken path was correct all along).
- Believing WAR/WAW appear in simple pipelines - they need out-of-order completion to matter.
- Forgetting that stalls lengthen the cycle count of Lesson 2.2's law: cycles = k + n - 1 + S.
- Mixing families mid-computation (using k + n - 1 when the question gives CPI) - identify the unknown first.
- Forgetting stalls in the speedup numerator (unpipelined means CPI = k, not 1).
- Reporting cycle counts when the question asks time - multiply by the period.
- Believing the branch penalty applies to predicted-correct branches - only flushes cost.
- Applying branch penalties to untaken branches - only taken branches flushed the wrong path.

### GATE examination notes

- The official topics 'ALU, data-path and control unit' (control side) and 'instruction pipelining, pipeline hazards' map onto this chapter; the datapath side was Chapter 1.
- Every timing, stall and CPI figure was verified by direct computation or by an in-order five-stage pipeline simulation in the project's checker.
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) As the number of instructions grows, the speedup of a k-stage pipeline approaches:

- (A) 1
- (B) k
- (C) k + n - 1
- (D) infinity

**Q2.** (E) A data hazard in which instruction i+1 reads a register before instruction i writes it is:

- (A) RAW
- (B) WAR
- (C) WAW
- (D) structural

**Q3.** (M) A 5-stage pipeline with 2 ns stages executes 100 instructions in (ignoring hazards):

- (A) 200 ns
- (B) 208 ns
- (C) 210 ns
- (D) 1000 ns

**Q4.** (M) The efficiency of the pipeline above (100 instructions, 5 stages) is:

- (A) 95.2%
- (B) 96.2%
- (C) 98.1%
- (D) 100%

**Q5.** (M) With full forwarding, a load instruction followed immediately by an instruction that uses the loaded value costs:

- (A) 0 stalls
- (B) 1 stall
- (C) 2 stalls
- (D) 3 stalls

**Q6.** (M) The main advantage of microprogrammed control over hardwired control is:

- (A) higher clock rate
- (B) easier modification of instruction behaviour
- (C) fewer control signals
- (D) no control memory needed

**Q7.** (H) With 20% branches, 60% of them taken, and a 3-cycle flush penalty per taken branch, the CPI is:

- (A) 1.18
- (B) 1.36
- (C) 1.60
- (D) 2.36

**Q8.** (H) A control memory of 128 microinstructions with 40-bit control words holds:

- (A) 512 bits
- (B) 5120 bits
- (C) 6250 bits
- (D) 5120 bytes

**Q9.** (H) Instruction fetch and a data memory access conflicting in the same cycle is a hazard of type:

- (A) data
- (B) control
- (C) structural
- (D) load-use

**Q10.** (H) The sequence ADD R1,R2,R3; SUB R4,R1,R5; AND R6,R1,R7; OR R8,R1,R9 on the 5-stage pipeline takes 8 cycles with forwarding and how many without (same-cycle register-file read/write assumed)?

- (A) 9
- (B) 10
- (C) 11
- (D) 12

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | Speedup = nk/(k+n-1) -> k as n -> infinity: the fill cost vanishes, the stage count remains the ceiling. |
| 2 | **A** | Read-after-write - the true dependency; WAR/WAW need out-of-order completion. |
| 3 | **B** | Cycles = 5 + 99 = 104; T = 104 x 2 ns = 208 ns (1000 ns is the unpipelined time). |
| 4 | **B** | n/(k+n-1) = 100/104 = 96.2%. |
| 5 | **B** | The load-use hazard: data exists only at the end of MEM, so the consumer's EX slips one cycle - forwarding's one unfixable case. |
| 6 | **B** | Control words can be rewritten; hardwired logic is frozen at fabrication (and microprogramming needs MORE control memory, not none). |
| 7 | **B** | CPI = 1 + 0.20 x 0.60 x 3 = 1 + 0.36 = 1.36. |
| 8 | **B** | 128 x 40 = 5120 bits (6250 is the 125 x 50 example). |
| 9 | **C** | Two instructions, one memory port, same cycle - structural; the fix is split I- and D-caches. |
| 10 | **B** | Without forwarding, SUB waits for ADD's WB - 2 stall cycles: 8 + 2 = 10 (verified by simulation). |

</details>
