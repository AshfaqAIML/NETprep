# Chapter 1 - Machine Instructions, Addressing Modes and the Datapath

> Subject: Computer Organisation and Architecture (Section 4 of the CS paper)
> Place in the textbook: Computer Organisation and Architecture Volume, Chapter 1 of 3
> Covers the official topics: machine instructions and addressing modes; ALU, data-path and control unit (datapath side)
> Prepared: 16 December 2026

A machine instruction is a command encoded in bits; the datapath is the wiring of registers and ALU that obeys it. Between them stands the addressing mode - the convention that turns an instruction's address field into a real memory or register location.

How this chapter works: four lessons. The instruction cycle and its register set first (PC, IR, MAR, MDR and the fetch-decode-execute register transfer language), then the addressing modes with one worked scenario that runs all nine modes, then the ALU with its status flags and instruction formats (RISC versus CISC, endianness, sub-routine linkage), and finally performance - CPI, execution time and MIPS - with the section's question families.

Prerequisites: Digital Logic Chapter 3 (registers and flip-flops, two's complement arithmetic - both return here as MAR/MDR behaviour and the overflow flag). The exam habit for this chapter: every effective address is arithmetic on a small register/memory picture, so every question can be simulated - and the project's verifier simulates all of them.

## Section 1.1 - The Instruction Cycle and the Register Set

The processor is a loop: fetch the next instruction, decode it, execute it, repeat. A handful of dedicated registers make the loop work, and their choreography - written in register transfer language - is the micro-operation level of description.

**What it means:** the PC holds the address of the next instruction; the IR holds the instruction currently executing; the MAR drives the address lines and the MDR buffers the data lines - the CPU's only windows onto memory. The fetch: MAR <- PC, MDR <- M[MAR], PC <- PC + 1, IR <- MDR. Then decode (the IR's opcode selects the control sequence), execute (the datapath performs the operation), and finally the interrupt check - pending requests are honoured before the next fetch.

**Why it is needed:** the cycle is the frame in which every later topic lives - addressing modes modify the execute step, pipelining overlaps the cycle across instructions, and interrupts hijack the loop between instructions; GATE asks the register roles and the RTL directly.

**How it works:** (1) Register roles: PC - next instruction's address; IR - current instruction; MAR - memory address register (address bus driver); MDR (or MBR) - memory data register (data bus buffer); AC/accumulator or GPRs - working data. (2) Micro-operations: one register transfer per clock cycle, e.g. R1 <- R2 + R3 in the execute phase. (3) The PC increment (or PC <- PC + instruction length) happens during fetch so the next fetch is ready. (4) A subroutine CALL saves the PC (after increment) and loads the target; RET restores it.

**The fetch-decode-execute cycle in RTL:**

```text
FETCH (3 micro-operations)
  T0:  MAR <- PC
  T1:  MDR <- M[MAR];  PC <- PC + 1
  T2:  IR <- MDR
  (the PC increments during
   fetch - the next fetch is
   always ready)

DECODE
  opcode of IR selects the
  control sequence (hardwired
  logic or a microprogram -
  Chapter 2's theme)

EXECUTE (example: ADD R1, R2)
  T3:  Y <- R1;  R1 <- ... the ALU
       latches one operand,
       the bus carries the other
  T4:  Z <- Y + R2   (ALU output)
  T5:  R1 <- Z

INTERRUPT CHECK
  after execute (and before the
  next fetch): if a request is
  pending, save state, PC <- ISR
  address, and the loop resumes
  in the handler.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Program Counter (PC)** | the address of the NEXT instruction - incremented during fetch, overwritten by branches, calls and interrupts. |
| **Instruction Register (IR)** | holds the executing instruction; its opcode field drives the decode step. |
| **MAR / MDR** | the CPU's memory interface: MAR holds the address going out, MDR buffers the data coming in or out. |
| **Micro-operation (micro-op)** | an elementary register transfer performed in one clock cycle - the RTL is the instruction set's finest granularity. |
| **Register transfer language (RTL)** | notation for micro-operations: R1 <- R2 + R3 means the ALU adds and the result latches into R1. |
| **Bus** | the shared wiring (single or multiple) over which registers and memory exchange values; a single-bus CPU needs the temporary registers Y and Z. |

**Simple example:** logic first - name the register by its traffic: what goes OUT to memory is MAR (address) and MDR (data); what comes IN is MDR then IR or a GPR.

**Tracing the registers on one load:**

```text
"LOAD R1, 900"  (direct addressing)

FETCH
  MAR <- PC (say 1000)
  MDR <- M[1000]; PC <- 1001
  IR <- MDR   (the LOAD instruction)

EXECUTE (direct mode: EA = 900)
  MAR <- 900
  MDR <- M[900]
  R1  <- MDR

REGISTER TRAFFIC LEDGER
  PC:  read (fetch), written (+1)
  IR:  written (decode's source)
  MAR: written TWICE (fetch, then
       operand address)
  MDR: written TWICE (instruction
       word, then operand data)
  - the same registers serve the
  cycle's every phase; only their
  CONTENTS change roles.
```

- The PC updates during fetch (not execute) - that is why a branch must REWRITE the PC during execute.
- MAR's width = memory address bits; MDR's width = word size - both smaller than the full register file in most machines.
- A single-bus CPU can move only one value per cycle, hence the temporary latches Y and Z in the ADD sequence.
- Sub-routine linkage: CALL pushes the incremented PC (or saves it in a link register); RET pops it back - the stack of DL Chapter 3 does the saving.

**Solved example - the RTL of a subroutine call:** worked slowly, step by step.

1. Question: write the micro-operations for CALL 2000 when SP = 2000 and PC = 1002 (already incremented past the CALL at 1000).
2. Save the return address: M[SP-1] <- PC, then SP <- SP - 1 (stack grows downward - push).
3. So: SP <- 1999, M[1999] <- 1002.
4. Load the target: PC <- 2000.
5. Final answer: three micro-operations (push PC, update SP, jump) - the next fetch now reads M[2000], and RET later pops 1002 back into the PC (verified by simulation in the project's checker).

**Solved example - register role identification:** worked slowly, step by step.

1. Question: during an instruction fetch, which register drives the address bus and which receives the instruction word?
2. The address going to memory is the next instruction's address - it is in the PC, but memory only listens to the MAR.
3. So the CPU first copies MAR <- PC; the memory responds with the instruction word.
4. The data returning from memory is caught by the MDR, then passed to the IR.
5. Final answer: MAR drives the bus, MDR receives, IR eventually holds the instruction - the PC never talks to memory directly.

**GATE-level points:** what the exam does with this topic.

- Register-role questions: 'which register holds the address of the next instruction' (PC), 'which connects to the data bus' (MDR), 'which is user-visible' (PC and GPRs yes; MAR/MDR/IR no).
- RTL items: order the fetch micro-operations, or spot the error in a given sequence (a classic: PC increment placed after the interrupt check).
- The cycle's phases appear as ordering questions: fetch -> decode -> execute -> interrupt check, always.

**Common mistakes:** avoid these and half the wrong options die.

- Saying the IR holds the next instruction's address - that is the PC's job; the IR holds the instruction WORD.
- Believing MAR/MDR are programmer-visible - they are internal; only a privileged few instructions touch them.
- Forgetting the PC increments during fetch - then branch timing and the return-address value come out wrong.
- Confusing the MDR's fetch role (carrying the instruction) with its execute role (carrying operand data) - same register, two costumes.

> **Quick revision:** *PC: next instruction address; IR: current instruction; MAR: address out; MDR: data in/out; AC/GPRs: work data. Fetch: MAR<-PC, MDR<-M[MAR], PC<-PC+1, IR<-MDR. Then decode (opcode selects control), execute (micro-ops), interrupt check. Single-bus CPU needs temp latches Y, Z. CALL pushes incremented PC; RET pops.*

## Section 1.2 - Addressing Modes

An instruction's address field is a promise, not an address: the addressing mode decides how the effective address (EA) - the location actually read or written - is computed from that field, the registers, and memory. Nine modes cover the standard set.

**What it means:** immediate: the operand IS the field (no memory access); direct (absolute): EA = the field itself; indirect: EA = M[field]; register direct: operand = R[s]; register indirect: EA = R[s]; displacement (base + offset): EA = R[base] + offset; indexed: EA = R[index] + field; auto-increment/decrement: EA = R[s], then R[s] +/- 1 (pointer stepping). Each mode trades instruction length and address range against memory traffic.

**Why it is needed:** addressing-mode questions are the most reliably repeatable items in the section - given a small register/memory picture, compute the EA and the operand - and mode choice explains real instruction-set design (why RISC keeps so few modes).

**How it works:** (1) Fix the picture: the register values and memory contents. (2) Apply the mode's EA formula. (3) Read the operand at EA (if the mode is a memory mode). (4) Count memory accesses: immediate 0, register 0, direct 1, register-indirect 1, indirect 2 - the access count is the speed question GATE asks.

**One scenario, all modes (machine-verified):**

```text
SETUP
  instruction:  LOAD AC, 600
  (address field = 600)
  PC = 1000, R1 = 200 (pointer),
  R2 = 350 (base), XR = 100 (index)
  memory: M[199] = 50
          M[200] = 1200
          M[600] = 900
          M[700] = 450
          M[800] = 700
          M[900] = 1500
          M[950] = 400
          M[1500] = 800

MODE             EA         AC
immediate        --         600
direct           600        M[600]  = 900
indirect         M[600]=900 M[900]  = 1500
register (R2)    --         R2      = 350
reg-indirect R1  R1 = 200   M[200]  = 1200
displacement     R2+600=950 M[950]  = 400
  (base R2, off 600)
indexed          XR+600=700 M[700]  = 450
auto-inc (R1)    R1 = 200   M[200]  = 1200
  (then R1 <- 201)
auto-dec (R1)    R1-1 = 199 M[199]  = 50
  (R1 <- 199 first)

MEMORY ACCESSES FOR THE OPERAND
  immediate / register: 0
  direct / reg-ind / disp /
  indexed / auto: 1
  indirect: 2 (address, then data)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Effective address (EA)** | the location the instruction actually reads or writes after the mode's computation - the question every mode item asks for. |
| **Immediate** | operand embedded in the instruction: no operand memory access, but fixed at assembly time (constants only). |
| **Direct / absolute** | EA = the address field: one access, but the field must be as wide as the full address space. |
| **Indirect** | EA = M[field]: the field points to a pointer - two accesses, but pointers can move without changing the instruction. |
| **Displacement (base + offset)** | EA = R[base] + offset: the workhorse of structures and stack frames - the base moves, the offset names the field. |
| **Indexed** | EA = R[index] + field: array traversal - the index moves, the field names the array's base. |
| **Auto-increment / auto-decrement** | use the register, then step it (or step it, then use): pointer walking in a single instruction. |

**Simple example:** logic first - classify the mode by WHERE the answer comes from: field alone (immediate/direct), a register (register modes), field plus register (displacement/indexed), or memory's content (indirect).

**The mode-identification drill:**

```text
"EA = R2 + 600"     -> displacement
                       (base + offset)
"EA = M[600]"       -> indirect
"operand = 350"     -> register direct
"EA = 100 + 600"    -> indexed (XR)
"AC = 600"          -> immediate
"EA = 200, then
 R1 <- 201"         -> auto-increment

THE TWO-SECOND SPEED TEST
  How many memory reads to
  fetch the OPERAND?
   immediate      0
   register       0
   direct         1
   reg-indirect   1
   displacement   1
   indexed        1
   indirect       2
  (every instruction fetch
  itself still costs 1 - the
  counts above are for the
  operand only.)
```

- Indirection chains can extend: double indirection EA = M[M[field]] costs 3 accesses (pointer to pointer to data).
- Displacement and indexed differ in intent, not arithmetic: base = a structure that MOVES, index = an array being SWEPT.
- A relative mode (EA = PC + offset) powers position-independent code and short branch encodings - the field is only the distance.
- RISC sets favour immediate, register, displacement and relative - few modes, uniform lengths, simple decode (Lesson 1.3's story).

**Solved example - the displacement computation:** worked slowly, step by step.

1. Question: with R2 = 350 (base) and the address field 600, what does LOAD AC, 600 in displacement mode load?
2. EA = R[base] + offset = 350 + 600 = 950.
3. The operand is M[950] = 400 (from the scenario table).
4. So AC <- 400, after exactly one operand memory access.
5. Final answer: AC = 400 - verified against the simulated memory in the project's checker.

**Solved example - the two-step of indirection:** worked slowly, step by step.

1. Question: in the same scenario, what does indirect mode load, and how many memory reads does the operand cost?
2. Step 1: the field 600 is read as an address: M[600] = 900.
3. Step 2: 900 is the effective address: the operand is M[900] = 1500.
4. So AC <- 1500, at the price of TWO operand accesses (the pointer, then the data).
5. Final answer: AC = 1500 with two reads - the slowest mode in the table, and the reason compilers cache pointed values in registers.

**GATE-level points:** what the exam does with this topic.

- The standard item: the scenario table as five options - identify the mode from the EA formula, or compute EA/operand from a given picture (all nine rows of this lesson's table are computable).
- The access-count variant: 'minimum memory accesses to fetch the operand' per mode - the immediate/register/direct/indirect ladder.
- Array questions: indexed mode with a loop - the EA arithmetic (base + i x element_size) repeats across iterations; keep the units straight.

**Common mistakes:** avoid these and half the wrong options die.

- Reading indirect mode's EA as the field - the field holds a POINTER; one more memory read is needed.
- Applying auto-increment before using the register - increment happens AFTER use (its dual steps first).
- Confusing register direct (operand in register) with register indirect (ADDRESS in register) - one memory access apart.
- Forgetting that immediate mode has NO EA - the operand never touches memory or a register.

> **Quick revision:** *Immediate: operand = field, 0 accesses. Direct: EA = field (600 -> 900). Indirect: EA = M[field] (900 -> 1500), 2 accesses. Register: operand = R. Reg-indirect: EA = R (R1=200 -> 1200). Displacement: EA = base + offset (950 -> 400). Indexed: EA = XR + field (700 -> 450). Auto-inc: use then +1; auto-dec: -1 then use. Relative: EA = PC + offset.*

## Section 1.3 - The ALU, Status Flags and Instruction Formats

The ALU computes and remembers: alongside the result, it raises status flags - zero, carry, sign, overflow - that later conditional branches read. Instruction formats then package opcode, registers and address fields into fixed bits, with RISC and CISC taking opposite bets on how.

**What it means:** flags: Z = (result is 0), C = carry out of the MSB (unsigned overflow), S = MSB of the result, V = signed overflow (same-sign operands, different-sign result - Digital Logic's rule). A 32-bit format (MIPS R-type): opcode 6, rs 5, rt 5, rd 5, shamt 5, funct 6 - so ADD R1, R2, R3 encodes as 0x430820. Endianness: the word 0x12345678 at address 0 stores bytes 12 34 56 78 (big-endian) or 78 56 34 12 (little-endian). RISC: few modes, fixed length, load/store architecture, register-rich; CISC: many modes, variable length, memory operands, microcoded.

**Why it is needed:** flags are how programs branch (every if compiles to a compare-and-branch pair); format questions are bit-packing exercises with exact answers; and the RISC/CISC contrast frames the whole design space GATE quizzes.

**How it works:** (1) Flag arithmetic: compute in n bits, then read Z/C/S/V off the result and the operands. (2) Encoding: shift each field to its position and OR - the five fields of R-type at widths 6/5/5/5/5/6 fill exactly 32 bits. (3) Decoding is the reverse: mask and shift. (4) Endianness never matters within a register - only when memory bytes are read back in a different order than stored.

**Flags and formats, computed (all values machine-verified):**

```text
FLAGS: 01100110 + 00011010
  = 102 + 26 = 128 = 10000000
  Z = 0   (result nonzero)
  S = 1   (MSB is 1)
  C = 0   (102 + 26 = 128 < 256,
           no carry out of bit 7)
  V = 1   (two positive operands,
           negative result - the
           signed-overflow rule
           from DL Chapter 3)

R-TYPE ENCODING (MIPS layout)
  ADD R1, R2, R3:
   opcode  rs    rt    rd  shamt funct
   000000 00010 00011 00001 00000 100000
  value = (2<<21)|(3<<16)|(1<<11)|32
        = 0x00430820
  (5+5+5+5+5+6 = 32 bits exactly)

ENDIANNESS
  word 0x12345678 at byte addr 0:
   big-endian:     12 34 56 78
   little-endian:  78 56 34 12
  (byte at address
   0 is 0x12 or 0x78)

RISC vs CISC
  RISC: fixed 32-bit, load/store,
        many registers, ~few modes,
        1-cycle ops, hardwired
        control
  CISC: variable length, memory
        operands, fewer registers,
        multi-cycle ops, micro-
        programmed control
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Status flags (Z, C, S, V)** | the ALU's four memoirs: zero, carry (unsigned overflow), sign (MSB), overflow (signed) - read by conditional branches. |
| **Instruction format** | the bit layout: opcode, register fields, address/immediate fields - fixed (RISC) or variable (CISC). |
| **Opcode / funct** | the major operation selector, plus a secondary function field when the opcode groups several ALU ops (MIPS R-type). |
| **Big-endian / little-endian** | byte order of a multi-byte word in memory: most-significant first (big) or least-significant first (little). |
| **Load/store architecture** | only LOAD and STORE touch memory; arithmetic works register-to-register - the RISC discipline that simplifies pipelining. |
| **Microcoded instruction** | a CISC instruction implemented as a small program of micro-operations in control memory - Chapter 2's opening subject. |

**Simple example:** logic first - flags are read from the RESULT and the OPERAND SIGNS, never guessed: compute, then read off four bits.

**The flag drill, four ways:**

```text
01100110 + 00011010 -> 10000000
  (102 + 26 = 128): Z0 C0 S1 V1

The same operands UNSIGNED:
  102 + 26 = 128, fits in 0..255
  -> C = 0 says: no UNSIGNED
     overflow - and 128 is legal.

SIGNED reading of the result:
  10000000 = -128 (two's
  complement) -> S = 1, and V = 1
  says the SIGNED world went
  wrong: 102 + 26 should be +128,
  but +128 does not fit in
  -128..+127.

That is the whole flag story:
  C guards unsigned, V guards
  signed, Z and S describe the
  raw result.  (All four values
  verified by computation in the
  project's checker.)
```

- Conditional branches are flag reads: BEQ tests Z, BLT tests S XOR V (signed less-than), BLTU tests C (unsigned).
- shamt encodes shift amounts - shifts need no second register, so the format reuses those bits.
- Endianness bites only in byte-granular access (network buffers, file formats); word access is transparent.
- The RISC bet: simpler formats decode faster and pipeline cleaner - Chapter 2's pipeline assumes this discipline.

**Solved example - encoding an instruction:** worked slowly, step by step.

1. Question: encode ADD R1, R2, R3 in the 6/5/5/5/5/6 R-type layout (opcode 0, funct 32).
2. Fields: rs = R2 = 2, rt = R3 = 3, rd = R1 = 1, shamt = 0.
3. Pack: (0 << 26) | (2 << 21) | (3 << 16) | (1 << 11) | (0 << 6) | 32.
4. The bit fields fill 32 bits exactly; the value is 0x00430820.
5. Final answer: 0x00430820 - decoded back field by field it reads (op 0, rs 2, rt 3, rd 1, funct 32), the round-trip check.

**Solved example - reading flags after an add:** worked slowly, step by step.

1. Question: an 8-bit ALU adds 01100110 and 00011010. Give Z, C, S, V.
2. Compute: 102 + 26 = 128 = 10000000 in binary.
3. Z = 0 (nonzero); C = 0 (no carry beyond bit 7); S = 1 (MSB set).
4. V: both operands positive, result's MSB is 1 - signed overflow, V = 1.
5. Final answer: Z = 0, C = 0, S = 1, V = 1 - unsigned arithmetic was fine (C = 0); signed arithmetic overflowed (V = 1).

**GATE-level points:** what the exam does with this topic.

- Flag items: given operands and width, report all four flags - or explain which flag a given conditional branch reads.
- Encoding items: pack or unpack a fixed-format instruction word - always a mask-and-shift exercise with a unique answer.
- RISC vs CISC appears as true/false and matching lists - fixed vs variable length, load/store vs memory operands, hardwired vs microprogrammed.

**Common mistakes:** avoid these and half the wrong options die.

- Reading V off the carry - V is the SIGN rule (same-sign operands, different-sign result), independent of C.
- Packing fields without shifting (ORing unshifted values overwrites bits) - every field must land in its own slice.
- Assuming endianness changes values inside registers - only the MEMORY byte order differs.
- Believing CISC's many modes make it faster - they add decode complexity and cycles; speed comes from implementation (Chapter 2's pipelines).

> **Quick revision:** *Flags: Z (zero), C (carry = unsigned overflow), S (MSB), V (signed overflow: same signs in, different sign out). 102+26 = 128 = 10000000 -> Z0 C0 S1 V1. R-type 6/5/5/5/5/6; ADD R1,R2,R3 = 0x00430820. Endianness: 0x12345678 -> 12 34 56 78 (BE) / 78 56 34 12 (LE). RISC: fixed, load/store, register-rich, hardwired; CISC: variable, memory operands, microcoded.*

## Section 1.4 - Performance: CPI, Time and MIPS

The single formula T = I x CPI x clock_period prices every machine: instructions executed, cycles per instruction, and seconds per cycle. Every performance question - including the pipeline questions of Chapter 2 - is arithmetic on these three factors.

**What it means:** CPU time = instruction count x CPI x clock period (or I x CPI / clock rate). MIPS = I / (T x 10^6) = clock rate / (CPI x 10^6). Amdahl's lesson applies: improving one factor only helps to the extent that factor dominates. The classic trap: higher clock rate or lower instruction count can LOSE to a better CPI - only T decides.

**Why it is needed:** performance items are guaranteed marks if the formula is fluent - GATE gives all three factors with clean numbers and expects an exact quotient; and the same arithmetic prices pipelines, caches and I/O strategies in the rest of the volume.

**How it works:** (1) Write T = I x CPI / rate. (2) Compare machines by T alone - never by rate, MIPS or CPI in isolation. (3) MIPS is load-dependent (a program with easier instructions inflates it); use it only when comparing the same instruction mix. (4) Worked anchor: I = 10^9, CPI = 1.25, rate = 2 GHz: T = 0.625 s, and 1600 MIPS.

**Two machines, one judgement (machine-verified):**

```text
ANCHOR EXAMPLE
  I = 10^9 instructions
  CPI = 1.25 (average)
  clock = 2 GHz  (0.5 ns/cycle)
  T = 10^9 x 1.25 x 0.5 ns = 0.625 s
  MIPS = 10^9 / (0.625 x 10^6 us)
       = 1600 MIPS

THE COMPARISON
  Machine A: 2 GHz, CPI 1.25 -> T = 0.625 s
  Machine B: 2.5 GHz, CPI 1.5 -> T = 10^9 x 1.5
                                 / 2.5 GHz
                                 = 0.600 s
  B is FASTER despite the worse
  CPI - the clock rate more than
  paid for it.  (Judge by T only.)

THE MIX DECOMPOSITION
  CPI = sum over classes of
        (frequency x CPI_class)
  e.g. 50% ALU @1, 30% load/store
       @2, 20% branch @2:
       CPI = 0.5 + 0.6 + 0.4 = 1.5
  (verified by computation)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **CPU time (T)** | I x CPI x clock period - the only measure that decides which machine runs a given program faster. |
| **CPI (cycles per instruction)** | the average over the instruction mix: sum of frequency x class CPI - a weighted mean. |
| **MIPS (millions of instructions per second)** | rate / (CPI x 10^6): convenient, but incomparable across different instruction sets. |
| **Instruction mix** | the frequency profile of instruction classes - what makes CPI program-dependent. |
| **Amdahl's principle** | speedup is limited by the unimproved fraction: make the common case fast, and only the common case. |

**Simple example:** logic first - convert everything to cycles, then cycles to seconds; the machine with the smaller T wins, whatever its MIPS or megahertz say.

**The one-line method:**

```text
"Machine A: 3 GHz, CPI 2.
 Machine B: 2 GHz, CPI 1.2.
 Which is faster on the same
 10^8-instruction program?"

A: T = 10^8 x 2 / 3e9 = 66.7 ms
B: T = 10^8 x 1.2 / 2e9 = 60.0 ms

B wins by 10% despite the
slower clock - the CPI
difference dominated.

THE HABIT
  rate -> never the answer
  MIPS -> only same-ISA
  CPI -> incomplete alone
  T = I x CPI / rate -> always
  (both examples verified by
  computation in the project's
  checker.)
```

- Clock period is the reciprocal of rate: 2 GHz = 0.5 ns, 2.5 GHz = 0.4 ns - convert before multiplying, not after.
- Compiler improvements cut I; microarchitecture cuts CPI; technology cuts the period - three separate levers on one formula.
- The weighted-CPI pattern (frequency x class CPI, summed) is also how pipeline stalls and cache misses price up in Chapters 2 and 3.
- Same program, same ISA: then MIPS comparisons are safe; across ISAs, only T is honest.

**Solved example - the three-factor computation:** worked slowly, step by step.

1. Question: a program runs 10^9 instructions at average CPI 1.25 on a 2 GHz machine. Find T and MIPS.
2. Cycles = 10^9 x 1.25 = 1.25 x 10^9.
3. T = cycles x period = 1.25 x 10^9 x 0.5 ns = 0.625 s.
4. MIPS = instructions / (T in microseconds x 10^3) - or directly rate / CPI = 2 x 10^9 / 1.25 = 1.6 x 10^9 ips = 1600 MIPS.
5. Final answer: T = 0.625 s, 1600 MIPS (both machine-verified).

**Solved example - the CPI mix decomposition:** worked slowly, step by step.

1. Question: a mix is 50% ALU (CPI 1), 30% loads/stores (CPI 2), 20% branches (CPI 2). Find the average CPI.
2. Weight each class: 0.50 x 1 = 0.50; 0.30 x 2 = 0.60; 0.20 x 2 = 0.40.
3. Sum: CPI = 0.50 + 0.60 + 0.40 = 1.5.
4. At 2 GHz this prices the program at 1.5 cycles x 0.5 ns per instruction - 0.75 ns per instruction on average.
5. Final answer: CPI = 1.5 - and Chapter 2 will recompute exactly this kind of mix with stall cycles added in.

**GATE-level points:** what the exam does with this topic.

- Three families: solve for the missing factor (T, CPI or rate given the other two); compare machines by T; decompose a mix into CPI.
- The trap options: comparing by MIPS across ISAs, or by clock rate alone - both are classic wrong-answer choices in the options list.
- These exact computations return with stalls (Chapter 2 adds them to CPI) and with memory (Chapter 3 prices misses into the average).

**Common mistakes:** avoid these and half the wrong options die.

- Multiplying by the clock RATE instead of the period - the units flip and T comes out as a frequency.
- Averaging class CPIs without the frequencies - the mean must be weighted by the mix.
- Comparing MIPS across different ISAs - instruction counts differ, so MIPS rewards the machine that does MORE, smaller instructions.
- Forgetting the 10^6 in MIPS - the classic order-of-magnitude slip.

> **Quick revision:** *T = I x CPI x period = I x CPI / rate. Anchor: 10^9 x 1.25 / 2 GHz = 0.625 s, 1600 MIPS. Mix CPI = sum(freq x class CPI): 0.5/0.3/0.2 at 1/2/2 -> 1.5. Judge by T only; MIPS same-ISA only. Amdahl: improve the common case; gains are capped by the unimproved fraction.*

## Chapter 1 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Program Counter (PC)** | the address of the NEXT instruction - incremented during fetch, overwritten by branches, calls and interrupts. |
| **Instruction Register (IR)** | holds the executing instruction; its opcode field drives the decode step. |
| **MAR / MDR** | the CPU's memory interface: MAR holds the address going out, MDR buffers the data coming in or out. |
| **Micro-operation (micro-op)** | an elementary register transfer performed in one clock cycle - the RTL is the instruction set's finest granularity. |
| **Register transfer language (RTL)** | notation for micro-operations: R1 <- R2 + R3 means the ALU adds and the result latches into R1. |
| **Bus** | the shared wiring (single or multiple) over which registers and memory exchange values; a single-bus CPU needs the temporary registers Y and Z. |
| **Effective address (EA)** | the location the instruction actually reads or writes after the mode's computation - the question every mode item asks for. |
| **Immediate** | operand embedded in the instruction: no operand memory access, but fixed at assembly time (constants only). |
| **Direct / absolute** | EA = the address field: one access, but the field must be as wide as the full address space. |
| **Indirect** | EA = M[field]: the field points to a pointer - two accesses, but pointers can move without changing the instruction. |
| **Displacement (base + offset)** | EA = R[base] + offset: the workhorse of structures and stack frames - the base moves, the offset names the field. |
| **Indexed** | EA = R[index] + field: array traversal - the index moves, the field names the array's base. |
| **Auto-increment / auto-decrement** | use the register, then step it (or step it, then use): pointer walking in a single instruction. |
| **Status flags (Z, C, S, V)** | the ALU's four memoirs: zero, carry (unsigned overflow), sign (MSB), overflow (signed) - read by conditional branches. |
| **Instruction format** | the bit layout: opcode, register fields, address/immediate fields - fixed (RISC) or variable (CISC). |
| **Opcode / funct** | the major operation selector, plus a secondary function field when the opcode groups several ALU ops (MIPS R-type). |
| **Big-endian / little-endian** | byte order of a multi-byte word in memory: most-significant first (big) or least-significant first (little). |
| **Load/store architecture** | only LOAD and STORE touch memory; arithmetic works register-to-register - the RISC discipline that simplifies pipelining. |
| **Microcoded instruction** | a CISC instruction implemented as a small program of micro-operations in control memory - Chapter 2's opening subject. |
| **CPU time (T)** | I x CPI x clock period - the only measure that decides which machine runs a given program faster. |
| **CPI (cycles per instruction)** | the average over the instruction mix: sum of frequency x class CPI - a weighted mean. |
| **MIPS (millions of instructions per second)** | rate / (CPI x 10^6): convenient, but incomparable across different instruction sets. |
| **Instruction mix** | the frequency profile of instruction classes - what makes CPI program-dependent. |
| **Amdahl's principle** | speedup is limited by the unimproved fraction: make the common case fast, and only the common case. |
| **Datapath** | the registers, ALU and buses that execute micro-operations - the hardware the control unit (Chapter 2) drives through the instruction cycle. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Fetch sequence** | MAR <- PC; MDR <- M[MAR]; PC <- PC + 1; IR <- MDR - then decode, execute, interrupt check. |
| **Register roles** | PC: next-instruction address; IR: current instruction; MAR: address to memory; MDR: data to/from memory; AC/GPRs: working values. |
| **Addressing-mode effective addresses (worked scenario)** | direct: EA = 600 -> 900; indirect: EA = M[600] = 900 -> 1500; register-indirect: EA = R1 = 200 -> 1200; displacement: EA = 350 + 600 = 950 -> 400; indexed: EA = 100 + 600 = 700 -> 450; immediate: operand = 600; register: operand = 350. |
| **Operand memory accesses** | immediate/register: 0; direct/register-indirect/displacement/indexed/auto: 1; indirect: 2. |
| **Status flags** | Z: result 0; C: carry out (unsigned overflow); S: result MSB; V: signed overflow (same signs in, different sign out). 102 + 26 = 128 = 10000000: Z0 C0 S1 V1. |
| **R-type encoding** | 6/5/5/5/5/6 = 32 bits; ADD R1, R2, R3 = 0x00430820 = (2<<21)\|(3<<16)\|(1<<11)\|32. |
| **Endianness** | 0x12345678 at address 0: big-endian 12 34 56 78; little-endian 78 56 34 12. |
| **Performance** | T = I x CPI / rate; 10^9 x 1.25 / 2 GHz = 0.625 s; MIPS = rate / CPI / 10^6 = 1600; mix CPI = sum(freq x class CPI). |

### Important concepts

- The instruction cycle is a register choreography: PC/IR/MAR/MDR exchange one value per micro-operation.
- Addressing modes are EA formulas over a small picture; each mode trades instruction length against memory traffic.
- Flags describe one result in two number systems at once: C for unsigned, V for signed.
- Fixed-width formats make encoding and decoding mask-and-shift exercises with unique answers.
- Endianness is a memory-order convention; values inside registers are immune.
- Only CPU time T = I x CPI / rate decides performance - rate, CPI, MIPS are each incomplete alone.

### Common mistakes

- Saying the IR holds the next instruction's address - that is the PC's job; the IR holds the instruction WORD.
- Believing MAR/MDR are programmer-visible - they are internal; only a privileged few instructions touch them.
- Forgetting the PC increments during fetch - then branch timing and the return-address value come out wrong.
- Confusing the MDR's fetch role (carrying the instruction) with its execute role (carrying operand data) - same register, two costumes.
- Reading indirect mode's EA as the field - the field holds a POINTER; one more memory read is needed.
- Applying auto-increment before using the register - increment happens AFTER use (its dual steps first).
- Confusing register direct (operand in register) with register indirect (ADDRESS in register) - one memory access apart.
- Forgetting that immediate mode has NO EA - the operand never touches memory or a register.
- Reading V off the carry - V is the SIGN rule (same-sign operands, different-sign result), independent of C.
- Packing fields without shifting (ORing unshifted values overwrites bits) - every field must land in its own slice.
- Assuming endianness changes values inside registers - only the MEMORY byte order differs.
- Believing CISC's many modes make it faster - they add decode complexity and cycles; speed comes from implementation (Chapter 2's pipelines).
- Multiplying by the clock RATE instead of the period - the units flip and T comes out as a frequency.
- Averaging class CPIs without the frequencies - the mean must be weighted by the mix.
- Comparing MIPS across different ISAs - instruction counts differ, so MIPS rewards the machine that does MORE, smaller instructions.
- Forgetting the 10^6 in MIPS - the classic order-of-magnitude slip.
- Treating MAR/MDR as programmer-visible registers - they belong to the memory interface, not the instruction set.

### GATE examination notes

- The official topics 'machine instructions and addressing modes' and the datapath side of 'ALU, data-path and control unit' map onto this chapter; the control side completes in Chapter 2.
- The addressing-mode scenario and all flag, encoding and performance numbers were verified by exact computation in the project's checker.
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) The register that holds the address of the next instruction to be fetched is the:

- (A) IR
- (B) PC
- (C) MAR
- (D) MDR

**Q2.** (E) In immediate addressing, the operand is:

- (A) in the register field
- (B) in the instruction itself
- (C) at M[address field]
- (D) at M[M[address field]]

**Q3.** (M) With the scenario of this chapter (M[600] = 900, M[900] = 1500), indirect addressing with field 600 loads:

- (A) 900
- (B) 1500
- (C) 600
- (D) 800

**Q4.** (M) With R1 = 200 and M[200] = 1200, register-indirect addressing through R1 loads:

- (A) 200
- (B) 1200
- (C) 1000
- (D) 1500

**Q5.** (M) With XR = 100 and the address field 600, indexed addressing gives an effective address of:

- (A) 600
- (B) 700
- (C) 950
- (D) 900

**Q6.** (M) Which pair of registers forms the CPU's interface to memory?

- (A) PC and IR
- (B) MAR and MDR
- (C) AC and IR
- (D) PC and SP

**Q7.** (H) An 8-bit ALU adds 01100110 and 00011010. The flags are:

- (A) Z=0, C=1, S=0, V=0
- (B) Z=0, C=0, S=1, V=1
- (C) Z=1, C=0, S=1, V=0
- (D) Z=0, C=1, S=1, V=1

**Q8.** (H) A program of 10^9 instructions runs at average CPI 1.25 on a 2 GHz machine. The CPU time is:

- (A) 0.5 s
- (B) 0.625 s
- (C) 0.8 s
- (D) 1.25 s

**Q9.** (H) The word 0x12345678 is stored at byte address 0 in little-endian order. The byte at address 0 is:

- (A) 0x12
- (B) 0x34
- (C) 0x56
- (D) 0x78

**Q10.** (H) In the encoding of ADD R1, R2, R3 in the 6/5/5/5/5/6 R-type format (opcode 0, funct 32), the rd field contains:

- (A) 1
- (B) 2
- (C) 3
- (D) 32

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | The PC (program counter) does; the IR holds the current instruction, MAR/MDR are the memory interface. |
| 2 | **B** | Immediate embeds the operand value in the instruction word - zero operand memory accesses. |
| 3 | **B** | EA = M[600] = 900, then the operand is M[900] = 1500 - two memory reads. |
| 4 | **B** | EA = R1 = 200, so the operand is M[200] = 1200. |
| 5 | **B** | EA = XR + field = 100 + 600 = 700 (displacement with base 350 would give 950). |
| 6 | **B** | MAR drives the address lines, MDR buffers the data lines - together they are the only path to memory. |
| 7 | **B** | 102 + 26 = 128 = 10000000: nonzero (Z=0), no carry (C=0), MSB set (S=1), positive+positive -> negative (V=1). |
| 8 | **B** | T = I x CPI / rate = 10^9 x 1.25 / 2 x 10^9 = 0.625 s (and 1600 MIPS). |
| 9 | **D** | Little-endian stores the least-significant byte first: 78 56 34 12. |
| 10 | **A** | rd is the DESTINATION register: R1 = 1 (rs = 2, rt = 3 are the sources; the whole word is 0x00430820). |

</details>
