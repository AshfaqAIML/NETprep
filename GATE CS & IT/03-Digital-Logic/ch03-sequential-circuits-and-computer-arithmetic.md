# Chapter 3 - Sequential Circuits and Computer Arithmetic

> Subject: Digital Logic (Section 3 of the CS paper)
> Place in the textbook: Digital Logic Volume, Chapter 3 of 3
> Covers the official topics: sequential circuits; number representations and computer arithmetic (fixed and floating point)
> Prepared: 16 December 2026

A sequential circuit remembers: its outputs depend on the current inputs AND the stored state. One bit of memory - the flip-flop - expands into registers, counters and the finite state machines that control every processor. The chapter closes with how numbers live inside machines: two's complement integers and IEEE 754 floating point.

How this chapter works: four lessons. Latches and flip-flops first (SR, D, JK, T - behaviour, characteristic equations, excitation tables), then registers and counters, then finite state machines (Mealy and Moore, with a fully simulated sequence detector), and finally number representations and computer arithmetic - signed encodings, overflow, Gray and BCD codes, fixed point and IEEE 754.

Prerequisites: Chapter 2's combinational logic. The exam habit for this chapter: every flip-flop's next state can be checked from its characteristic equation, and every counter or FSM can be simulated for a few clocks - the project's verifier simulates exactly that for every claim made here.

## Section 3.1 - Latches and Flip-Flops

The SR latch is memory's seed: cross-coupled gates that hold a bit. Adding a clock input and shaping the behaviour gives the standard flip-flops - D, JK and T - each with a characteristic equation that predicts the next state from the inputs and the present state.

**What it means:** the SR latch: S = 1 sets Q to 1; R = 1 resets Q to 0; S = R = 0 holds; S = R = 1 is forbidden (both outputs try to go 0). The D flip-flop stores D at the clock edge: Q+ = D. The JK flip-flop is the complete version - hold, set, reset and toggle: Q+ = J Q' + K' Q. The T flip-flop toggles when T = 1: Q+ = T XOR Q.

**Why it is needed:** flip-flops are the atoms of state - registers (next lesson) are rows of them, counters are loops of them, and FSMs are flip-flops plus combinational logic; GATE asks their tables and equations directly.

**How it works:** (1) Characteristic equations answer 'given inputs and present Q, what is Q+': D: Q+ = D; JK: Q+ = JQ' + K'Q; T: Q+ = T XOR Q; SR: Q+ = S + R'Q (with SR = 0 as the constraint). (2) Excitation tables answer the reverse: 'to move Q to Q+, what inputs suffice?' - the design direction for counters and FSMs. (3) Level-triggered JK with J = K = 1 oscillates while the clock stays high (race-around); the master-slave arrangement and edge triggering fix it. (4) Edge-triggered devices sample only at the transition - setup and hold windows around it.

**The flip-flop card (every row machine-verified):**

```text
SR LATCH
  S R | Q+      (S=R=1 forbidden:
  0 0 | Q       both outputs forced)
  1 0 | 1
  0 1 | 0
  characteristic:  Q+ = S + R'Q

D FLIP-FLOP (store at the edge)
  Q+ = D     (no forbidden input)

JK FLIP-FLOP (the complete one)
  J K | Q+
  0 0 | Q        (hold)
  1 0 | 1        (set)
  0 1 | 0        (reset)
  1 1 | Q'       (toggle!)
  characteristic:  Q+ = JQ' + K'Q

T FLIP-FLOP (the toggler)
  T | Q+
  0 | Q
  1 | Q'
  characteristic:  Q+ = T XOR Q

EXCITATION TABLES (design direction)
  desired  D    T       J K
  Q -> Q+       (Q XOR  (flexible -
               Q+)     X = don't
  0 -> 0   0    0       0 X
  0 -> 1   1    1       1 X
  1 -> 0   0    1       X 1
  1 -> 1   1    0       X 0

RACE-AROUND: level-triggered JK with
J=K=1 and a long clock toggles many
times per pulse.  FIXES: master-
slave (two stages, opposite enables)
or edge triggering (sample once).
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Latch** | level-sensitive memory: transparent while the enable is high - the SR latch is the primitive. |
| **Flip-flop** | edge-triggered memory: samples inputs only at the clock transition - the design-grade element. |
| **Characteristic equation** | Q+ as a function of inputs and Q - the flip-flop's next-state law (JK: Q+ = JQ' + K'Q). |
| **Excitation table** | the characteristic equation read backwards: required inputs for each Q -> Q+ transition - the counter/FSM design tool. |
| **Race-around condition** | a level-triggered JK with J = K = 1 toggling repeatedly during one long clock pulse; master-slave and edge triggering eliminate it. |
| **Master-slave arrangement** | two latches in series with opposite enables: the master follows, the slave copies - one clean state change per clock. |

**Simple example:** logic first - for any flip-flop question, write the characteristic equation, substitute the present state and inputs, and read off Q+.

**The characteristic equations at work:**

```text
JK with Q = 1, J = 1, K = 0:
  Q+ = JQ' + K'Q = 1x0 + 1x1 = 1
  (set-confirmed hold: J=1,K=0 -> 1,
   regardless of Q - the row says so)

JK with Q = 0, J = 1, K = 1:
  Q+ = 1x1 + 0x0 = 1
  (toggle lifts 0 to 1)

T with Q = 1, T = 1:
  Q+ = 1 XOR 1 = 0     (toggle drops
                        the stored 1)

D with D = 0:
  Q+ = 0               (store, always)

THE EXCITATION REVERSAL (why JK
designs are cheap):
  want 0 -> 1?  J=1, K=X (either K
  works: Q+ = 1x1 + K'x0 = 1 for
  both K) - verified by evaluating
  the equation for both X values.
That X is what shrinks counter
circuits - the don't-cares of
Chapter 2 reappear as free wiring.
```

- The D flip-flop is the register element (one per bit); the T flip-flop is the counter element (toggle on demand).
- JK does everything SR does, with toggle instead of the forbidden state - the reason designs prefer it.
- Every excitation row can be checked against the characteristic equation by substituting both values of each X.
- Setup and hold times: the input must be stable slightly before and after the clock edge - the timing constraint behind maximum clock frequencies.

**Solved example - reading the JK characteristic equation:** worked slowly, step by step.

1. Question: a JK flip-flop holds Q = 1. The inputs are J = 0, K = 0. What is Q after the next clock edge?
2. Characteristic equation: Q+ = JQ' + K'Q.
3. Substitute: Q+ = 0 x 0 + 0' x 1 = 0 + 0 x 1 = 0... carefully: K' = 1 when K = 0, so Q+ = 0 + 1 x 1 = 1.
4. So Q+ = 1 - the hold state (J = K = 0 keeps the bit).
5. Final answer: Q stays 1 (verified by the JK table's first row and by equation, both in the checker).

**Solved example - the excitation reversal:** worked slowly, step by step.

1. Question: a design needs one flip-flop to move from Q = 1 to Q+ = 0 at a certain clock. What T input achieves it?
2. T's characteristic equation: Q+ = T XOR Q.
3. We need 0 = T XOR 1, so T = 1 (XOR with 1 flips the bit).
4. The T excitation table row (1 -> 0, T = 1) confirms it.
5. Final answer: T = 1 - the single-toggle behaviour that makes T flip-flops natural counters.

**GATE-level points:** what the exam does with this topic.

- Flip-flop questions: apply the characteristic equation to a given (Q, inputs) row, or fill an excitation table - both are two-mark quick work once the equations are memorised.
- The race-around question: level-triggered JK with J = K = 1 during a long pulse; the fix is master-slave or edge triggering.
- Option traps: T XOR Q written as T + Q, and the JK equation's complemented K (the K' - not K - multiplies Q).

**Common mistakes:** avoid these and half the wrong options die.

- Reading the JK equation as JQ' + KQ - it is K'Q (K = 1 means reset).
- Believing latches and flip-flops are synonyms - latches are level-sensitive, flip-flops edge-triggered.
- Forgetting the SR forbidden row (S = R = 1): both outputs attempt 0 - undefined, not 'both 1'.
- Confusing excitation tables with truth tables: excitation is the REVERSE direction (desired transition -> required inputs).

> **Quick revision:** *SR: Q+ = S + R'Q, S=R=1 forbidden. D: Q+ = D. JK: Q+ = JQ' + K'Q (11 toggles). T: Q+ = T XOR Q. Excitation: JK (0->0: 0X; 0->1: 1X; 1->0: X1; 1->1: X0), D = Q+, T = Q XOR Q+. Race-around: level JK with J=K=1; fixes: master-slave, edge trigger. Latch = level, FF = edge.*

## Section 3.2 - Registers and Counters

A register is a row of flip-flops sharing a clock - the machine's scratchpad. Shift registers move bits along it; counters cycle through number sequences, and every counter stage halves the clock frequency - the property that makes counters dividers.

**What it means:** a shift register moves its stored word one position per clock (serial-in serial-out takes n clocks for n bits; parallel load takes one). A ring counter circulates a single 1 (n states, one-hot); a Johnson counter feeds the last output back inverted (2n states). An asynchronous (ripple) counter chains T flip-flops, each clocked by the previous output: an n-bit ripple counter counts 0 to 2^n - 1, and the k-th stage's output divides the clock by 2^(k+1). A mod-N counter needs ceil(log2 N) flip-flops and resets on reaching N.

**Why it is needed:** registers are where data waits and counters are where time is counted - instruction counts, baud rates, clock dividers; GATE asks state counts, flip-flop counts, frequency division and shift sequencing directly.

**How it works:** (1) Shifting: each clock, every flip-flop takes its neighbour's value - serial input enters one end, the far end spills out. (2) Ripple counting: LSB toggles every clock; each higher bit toggles when the bit below completes its full cycle - which is why Q2 of a 3-bit counter is the clock divided by 8. (3) Mod-N: count 0..N-1, then decode N and force a reset (a 6-detector on a mod-6 counter). (4) Synchronous counters clock every flip-flop together and compute toggles with combinational logic - faster, no ripple delay.

**The counter card (every behaviour machine-verified):**

```text
SHIFT REGISTER (4-bit, serial in)
  load 1011, serial input 0,
  right shift each clock:
    start: 1011
    clock1: 0101    (bits shift
    clock2: 0010     right; 0
    clock3: 0001     enters the
    clock4: 0000     left end)
  4 clocks to shift out 4 bits.

RIPPLE (ASYNCHRONOUS) 3-BIT COUNTER
  chain of T flip-flops (T = 1),
  each clocked by the previous Q:
  000 -> 001 -> 010 -> 011 -> 100
       -> 101 -> 110 -> 111 -> 000
  (8 states = 2^3; Q0 toggles every
  clock, Q1 every second, Q2 every
  fourth)

FREQUENCY DIVISION
  Q0 = clock / 2
  Q1 = clock / 4
  Q2 = clock / 8   <- the k-th
  stage divides by 2^(k+1)

MOD-N COUNTER
  flip-flops: ceil(log2 N)
  mod-6: 3 FFs (2^3 = 8 >= 6),
  counts 0,1,2,3,4,5, then the
  6-detector (110) resets it;
  output frequency = clock / 6

RING vs JOHNSON (4 flip-flops)
  ring:     4 states (one 1
            circulates: 1000 ->
            0100 -> 0010 -> 0001)
  Johnson:  8 states (0000 ->
            1000 -> 1100 -> 1110 ->
            1111 -> 0111 -> 0011 ->
            0001 -> 0000; the
            inverted feedback
            doubles the states)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Shift register** | flip-flops in a row shifting one bit per clock; SISO, SIPO, PISO, PIPO differ only in how data enters and leaves. |
| **Ring counter** | the shift register's output fed straight back - a one-hot cycle of n states; no decoder needed. |
| **Johnson (switch-tail) counter** | the last output fed back inverted - 2n states, each adjacent pair differing in one bit. |
| **Ripple (asynchronous) counter** | each flip-flop clocked by the previous stage's output; simple, but the count ripples - cumulative delay. |
| **Synchronous counter** | all flip-flops share the clock; toggle logic is computed combinationally - fast, uniform delay. |
| **Mod-N counter** | counts 0 to N-1 and resets; needs ceil(log2 N) flip-flops - the count and the state count are N. |

**Simple example:** logic first - for frequency questions, remember each stage halves; for state-count questions, remember ripple n-bit cycles 2^n states and mod-N cycles N.

**The division arithmetic:**

```text
"A 1 MHz clock drives a 4-bit
 ripple counter. What appears at
 Q3, and what is the count
 sequence?"

Q3 = 4th stage = clock / 2^4 = 1 MHz
/ 16 = 62.5 kHz.

The full count cycles 0000..1111
(16 states), so Q3 - the MSB - is
high exactly half the time: one
full period per 16 clocks.

THE MOD-SIX CASE
  clock / 6: count 0-5, reset at
  6 (110).  If the clock is 60 kHz,
  the last flip-flop toggles at
  10 kHz... careful: only stages
  0 and 1 ever see regular division
  in a reset counter - the safe
  answer is the OUTPUT period: 60
  kHz / 6 = 10 kHz cycle rate
  (verified by state simulation).
```

- n flip-flops give 2^n possible states; a mod-N counter uses N of them - the unused states matter only for self-starting checks.
- Ripple delay: the MSB settles last (n flip-flop delays deep) - the price of the simple chain; synchronous design removes it.
- The Johnson counter's sequence pairs differ in exactly one bit - its outputs are already Gray-coded, needing no decoder glitch-free logic.
- Serial transfer of n bits costs n clocks; parallel load costs one - the classic speed-versus-wires trade (also in Chapter 2's lookahead spirit).

**Solved example - the shift-out sequence:** worked slowly, step by step.

1. Question: a 4-bit right-shift register holds 1011 with serial input 0. What are its contents after each of the next two clock pulses?
2. Each clock: every bit moves one position right; the serial input (0) fills the leftmost bit; the rightmost bit leaves.
3. After clock 1: 0101.
4. After clock 2: 0010.
5. Final answer: 0101 then 0010 (verified by simulating the register bit by bit in the project's checker).

**Solved example - the flip-flop count for a mod-N counter:** worked slowly, step by step.

1. Question: how many flip-flops does a mod-6 counter need?
2. n flip-flops provide 2^n states; we need at least 6.
3. 2^2 = 4 is too few; 2^3 = 8 covers 6.
4. So 3 flip-flops, with 2 states unused (6 and 7 - the 6-detector resets the count before they can settle).
5. Final answer: 3 flip-flops (= ceil(log2 6)), counting 0 to 5 and resetting on 110.

**GATE-level points:** what the exam does with this topic.

- The four counter questions: flip-flop count (ceil(log2 N)), output frequency (clock / N for the cycle, clock / 2^k for ripple stages), state sequences (ripple 000..111), and register shift contents.
- Ring (n states) versus Johnson (2n states) is a standing one-mark item - the inverted feedback is the whole difference.
- Ripple versus synchronous: the cumulative-delay argument; expect it as a true/false rather than a computation.

**Common mistakes:** avoid these and half the wrong options die.

- Reading a mod-6 counter's frequency as clock/8 - the counter resets at 6, so the cycle is clock/6.
- Forgetting that ripple stages divide the CLOCK, not each other, when quoting Q2 = clock/8.
- Shifting the wrong way (left vs right) - track the serial input's end before writing the sequence.
- Counting Johnson states as n - the twisted feedback doubles the cycle to 2n.

> **Quick revision:** *Shift: n bits in n clocks; 1011 -> 0101 -> 0010 (right shift, 0 in). Ripple n-bit: 2^n states; Q_k divides clock by 2^(k+1); 3-bit: Q2 = clk/8. Mod-N: ceil(log2 N) FFs, cycle = clock/N; mod-6: 3 FFs, 0-5, reset at 110. Ring: n one-hot states; Johnson: 2n states. Synchronous: common clock, no ripple delay.*

## Section 3.3 - Finite State Machines

A finite state machine is the controlled merger of everything so far: flip-flops hold the state, combinational logic computes the next state and the output. Mealy machines attach outputs to transitions; Moore machines attach them to states - and sequence detectors are the canonical design exercise.

**What it means:** an FSM is (states, inputs, outputs, next-state function, output function). Mealy: output depends on state AND input - drawn on the arrows; Moore: output depends on state alone - written inside the state bubbles. For the overlap-allowed detector of the sequence 101, the Mealy machine needs 3 states (nothing yet, seen 1, seen 10) and the Moore machine 4 (the extra state encodes 'just matched' as an output).

**Why it is needed:** FSMs are the control units of every machine - protocol handlers, vending logic, pipeline controllers - and GATE asks state counts, transition tables and Mealy/Moore conversions on exactly the detector pattern.

**How it works:** (1) State the progress: S0 = no progress, S1 = seen a 1, S2 = seen 10. (2) Transitions: S0 on 1 -> S1; S1 on 0 -> S2; S2 on 1 -> S1 with OUTPUT 1 (match; the trailing 1 restarts, enabling overlap). (3) The remaining edges: S0 on 0 stays S0; S1 on 1 stays S1 (the last 1 is progress again); S2 on 0 falls back to S0. (4) Simulate on a test string - 10101 must detect twice with overlap.

**The 101 detector, Mealy, fully simulated:**

```text
STATES
  S0: no progress
  S1: seen '1'
  S2: seen '10'

TRANSITIONS (input/output)
  S0 --0/0--> S0      S0 --1/0--> S1
  S1 --0/0--> S2      S1 --1/0--> S1
  S2 --0/0--> S0      S2 --1/1--> S1
                                    ^
                    the match: '10'+1
                    completes 101;
                    landing on S1 lets
                    the trailing 1 serve
                    as the next '1'
                    (OVERLAP)

SIMULATION ON '10101'
  input : 1   0   1   0   1
  state : S0  S1  S2  S1  S2  S1
          |-> S1 S2  S1  S2  S1
  output: 0   0   1   0   1
  Two matches - positions 3 and 5 -
  because the detector reuses the
  trailing 1.  (Machine-simulated
  in the project's checker.)

MOORE VERSION
  needs a 4th state 'just matched'
  (output 1 written inside the
  bubble) because outputs attach
  to states, not edges: 4 states,
  one more flip-flop's worth of
  encoding.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Finite state machine** | states + inputs + outputs + transition and output functions; flip-flops store the state, logic computes the rest. |
| **Mealy machine** | outputs on transitions (depend on state and input) - fewer states, outputs synchronised to inputs. |
| **Moore machine** | outputs on states (depend on state alone) - one more state for the same job, but cleaner output timing. |
| **Sequence detector** | the canonical FSM exercise: output 1 exactly when the pattern (here 101) has been seen; 'overlap allowed' reuses pattern suffixes as prefixes. |
| **State transition table** | the machine as a table: rows states, columns inputs, entries (next state, output). |
| **Overlap** | the matched pattern's suffix counts as the next match's prefix - 10101 contains 101 twice (positions 3 and 5); 101010 also contains it twice (positions 3 and 5, with no sixth-bit match). |

**Simple example:** logic first - name what each state remembers, then the match edge, then the overlap edges; simulate one string before trusting the design.

**The design recipe:**

```text
"Detect 101, overlap allowed, Mealy."

1. PROGRESS STATES
   S0 nothing | S1 seen 1 | S2 seen 10

2. MATCH EDGE
   S2 --1--> output 1; land in S1
   (the final 1 is the next
   pattern's first 1 - overlap)

3. NON-MATCH EDGES (keep progress
   or fall back):
   S0 --0--> S0 (no progress)
   S1 --1--> S1 (fresh '1')
   S1 --0--> S2 (progress)
   S2 --0--> S0 (the '100' prefix
                 dies)

4. SIMULATE: '10101' -> outputs
   00101 (two detections); '1001'
   -> 0000 (the pattern never
   completes).  Both verified by
   machine simulation.

THE TEST STRINGS TO TRY
   101     -> one match
   10101   -> two (overlap)
   1010    -> one (no trailing 1
              to reuse)
   11      -> zero (never gets
              the '0')
```

- Mealy versus Moore state count: the Moore machine typically needs one extra state to carry the output (here 3 versus 4).
- The overlap rule in state form: after a match, do NOT return to S0 - land wherever the pattern's suffix leaves you (here S1).
- Number of flip-flops = ceil(log2(number of states)): 3 states need 2 flip-flops (4 encodings, 1 unused).
- Unused-state safety: a reset line or a default next state prevents lock-up - worth one sentence in any design answer.

**Solved example - the transition table for 101:** worked slowly, step by step.

1. Question: write the state transition table (with outputs) for the Mealy detector of 101.
2. Rows: S0, S1, S2; columns: input 0, input 1.
3. S0: on 0 stay S0 output 0; on 1 go S1 output 0.
4. S1: on 0 go S2 output 0; on 1 stay S1 output 0 (the new 1 restarts progress).
5. S2: on 0 go S0 output 0 (prefix dies); on 1 go S1 output 1 (match; the trailing 1 re-arms the machine) - final table verified by simulation on 10101 and 1001.

**Solved example - counting states and flip-flops:** worked slowly, step by step.

1. Question: how many flip-flops does the Mealy 101 detector need (3 states)?
2. Flip-flops must encode all states: n flip-flops give 2^n encodings.
3. 2^1 = 2 is too few; 2^2 = 4 covers 3.
4. So 2 flip-flops, with one encoding unused (a don't-care state to be safe-reset).
5. Final answer: 2 flip-flops - and the Moore version (4 states) still fits in 2 flip-flops exactly.

**GATE-level points:** what the exam does with this topic.

- FSM questions: state counts for a given detector (Mealy vs Moore), transition tables, and output traces on short input strings - the simulation habit of this lesson answers them.
- The overlap distinction is a designed trap: without overlap the machine returns to S0 after a match; with it, the suffix state is the landing state.
- Flip-flop counts: ceil(log2 states) - asked together with the state count in a single item.

**Common mistakes:** avoid these and half the wrong options die.

- Returning to S0 after a match even when overlap is allowed - the trailing symbols are lost progress.
- Writing Mealy outputs inside states - outputs belong to arrows in Mealy, bubbles in Moore.
- Forgetting the self-loops (S1 on 1 stays S1) - the strings 11 and 000 then misbehave.
- Designing without simulating - the two-minute trace on 10101 catches nearly every design error.

> **Quick revision:** *Mealy: outputs on edges (state + input); Moore: outputs in states. 101 detector, overlap: S0/S1/S2, match edge S2 --1/1--> S1; '10101' -> outputs 00101 (two matches); Moore needs 4 states. Flip-flops = ceil(log2 states): 3 states -> 2 FFs. Always simulate before finalising.*

## Section 3.4 - Number Representations and Computer Arithmetic

Machines store numbers in bits - and the encoding decides what fits, how negatives work and when addition goes wrong. Two's complement rules integer arithmetic; IEEE 754 rules floating point; both are stated once and used forever.

**What it means:** unsigned n bits: 0 to 2^n - 1. Two's complement n bits: -2^(n-1) to 2^(n-1) - 1, one zero; negation flips all bits and adds 1; subtraction becomes addition of the negated operand. Overflow: only same-sign additions can overflow, detected when the result's sign differs from the operands' (or carry-in to the sign bit differs from carry-out). BCD stores each decimal digit in 4 bits; Gray code changes one bit per step (G = B XOR (B shifted right 1)). IEEE 754 single: 1 sign bit, 8 exponent bits (bias 127), 23 mantissa bits - value = (-1)^s x 1.mantissa x 2^(exponent - 127).

**Why it is needed:** these encodings are the contract between hardware and software: overflow detection guards arithmetic, ranges explain type limits, and IEEE 754 details (bias, denormals, special values) are direct exam questions with exact answers.

**How it works:** (1) Two's complement negation: invert, add 1 - 5 (0101) becomes 1011 (-5) in 4 bits. (2) Addition is ordinary binary, ignoring the final carry: 3 + (-5) = 0011 + 1011 = 1110 = -2, no overflow. (3) Overflow check: 100 + 50 in 8-bit signed gives 10010110, which reads as -106 - wrong sign, so overflow (both operands were positive). (4) IEEE 754 encoding: normalise to 1.f x 2^e, add the bias 127 to e, store mantissa's fractional part; special patterns: exponent 255 with mantissa 0 is infinity, exponent 255 with nonzero mantissa is NaN, exponent 0 marks zero or denormals.

**The representation card (every encoding machine-verified):**

```text
SIGNED 4-BIT RANGES
  sign-magnitude : -7..+7 (two 0s)
  one's complement: -7..+7 (two 0s)
  two's complement: -8..+7 (one 0)
  -> the reason two's complement
     wins: one more negative value
     and a single zero.

NEGATION (two's complement)
  invert, then add 1:
  4-bit:  5 = 0101 -> 1010+1 = 1011
          (1011 = -5)
  8-bit:  5 = 00000101
          -> 11111011 = -5

ADDITION, AND OVERFLOW
  3 + (-5), 4-bit:
    0011 + 1011 = 1110 = -2  ok
    (different-sign addition
     NEVER overflows)
  100 + 50, 8-bit signed:
    01100100 + 00110010
    = 10010110 = -106??  no -
    it OVERFLOWED: two positives
    cannot produce a negative; the
    true 150 exceeds 127.

BCD AND GRAY
  BCD of 29: 0010 1001 (4 bits
  per decimal digit, 0-9 only)
  Gray of 1011: G = B XOR (B>>1)
    = 1011 XOR 0101 = 1110
  Gray sequence 0-7: 000,001,011,
    010,110,111,101,100 (one bit
    changes per step)

IEEE 754 SINGLE PRECISION
  1 sign | 8 exponent (bias 127) |
  23 mantissa
  value = (-1)^s x 1.mantissa
          x 2^(exponent - 127)
  -0.75 = -(1.1 x 2^-1):
    sign 1, exponent 127-1 = 126
    = 01111110, mantissa
    1000...0
  = 1 01111110 10000000000000000
    0000000  (= 0xBF400000)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Two's complement** | the signed encoding with one zero and an asymmetric range (-8..+7 in 4 bits); negation = invert and add 1; subtraction is addition of the negation. |
| **Overflow** | same-sign operands producing a different-sign result (equivalently carry into the sign bit not matching the carry out); different-sign addition never overflows. |
| **BCD (8421)** | binary-coded decimal: 4 bits per decimal digit, values 0-9; 29 = 0010 1001; wasteful (6 of 16 patterns unused) but decimal-exact. |
| **Gray code** | one bit changes between successive values: G = B XOR (B >> 1); the K-map axes of Chapter 2 are Gray-ordered for exactly this reason. |
| **IEEE 754 single precision** | 32 bits = 1 sign + 8 exponent (bias 127) + 23 mantissa; the stored mantissa omits the leading 1 (the hidden bit). |
| **Special values** | exponent 255 with mantissa 0 = infinity; exponent 255 with mantissa nonzero = NaN; exponent 0 = zero (mantissa 0) or denormals (mantissa nonzero, no hidden bit). |

**Simple example:** logic first - for encoding questions, write the three fields (sign, exponent, mantissa) before combining; for arithmetic questions, write the operand bits and check the sign rule before declaring overflow.

**Encoding 12.375 step by step:**

```text
ENCODE 12.375 AS IEEE 754 SINGLE

1. BINARY:  12.375 = 1100.011
   (8 + 4 + 1/4 + 1/8
    = 8 + 4 + 0.25 + 0.125)
2. NORMALISE: 1.100011 x 2^3
3. SIGN: 0 (positive)
4. EXPONENT: 3 + 127 = 130
   = 10000010
5. MANTISSA: 100011 then 0s
   (the leading 1 is hidden)

RESULT
  0 10000010 10001100000000000000000
  = 0x41460000  (verified by exact
    computation against the
    processor's own encoding)

THE OTHER ANCHORS (all verified)
  +1.0  : 0 01111111 000...0
          = 0x3F800000
  -0.75 : 1 01111110 1000...0
          = 0xBF400000
  smallest normalised:
          2^-126 ~ 1.18 x 10^-38
  23-bit mantissa ~ 7 decimal
  digits; double: 11 exponent bits
  (bias 1023), 52 mantissa bits.
```

- Fixed point: the binary point's position is FIXED - 4 integer bits + 4 fraction bits store values in steps of 1/16 (0110.1010 = 6.625); the range and the precision are frozen.
- Floating point buys range by trading uniform precision: every value carries its own exponent - hence 'floating'.
- Addition in floating point aligns exponents first: 1.5 + 2.25 = 1.1 x 2^0 + 1.001 x 2^1 = 0.11 x 2^1 + 1.001 x 2^1 = 1.111 x 2^1 = 3.75 (exact here; usually rounding follows).
- The bias (127) makes exponents compare as unsigned: larger bit pattern = larger floating value (for same sign) - the hardware comparator's free lunch.

**Solved example - the overflow question:** worked slowly, step by step.

1. Question: in 8-bit two's complement arithmetic, what does 100 + 50 produce, and why?
2. Encode: 100 = 01100100, 50 = 00110010.
3. Add: 10010110 - the sign bit is 1.
4. As signed, 10010110 reads as -106 - but two positive operands cannot legitimately give a negative result.
5. Final answer: overflow (the true sum 150 exceeds the maximum +127); the pattern reads -106, which is the wrong answer by exactly 256.

**Solved example - the negation drill:** worked slowly, step by step.

1. Question: write the 8-bit two's complement representation of -5.
2. Start: +5 = 00000101.
3. Invert every bit: 11111010.
4. Add 1: 11111011.
5. Final answer: 11111011 - and re-negating (invert: 00000100, add 1: 00000101) returns +5, the round-trip check.

**GATE-level points:** what the exam does with this topic.

- The four question types: ranges by encoding (4-bit and 8-bit), negation and subtraction, overflow detection on given operands, and IEEE 754 field values (exponent 126 for -0.75's encoding, 130 for 12.375's).
- The option traps: sign-magnitude ranges quoted for two's complement, 5's negation without the +1, and the mantissa written with its leading 1 (the hidden bit is NOT stored).
- Gray and BCD appear as one-mark items: G = B XOR (B >> 1) and 4-bits-per-digit - both answered in one line each.

**Common mistakes:** avoid these and half the wrong options die.

- Negating by invert-only - the +1 is what makes two's complement arithmetic close (a - b = a + (-b)).
- Declaring overflow on different-sign addition - it cannot overflow (the result always fits in range).
- Storing the hidden bit: IEEE 754's mantissa field holds only the fraction after the leading 1.
- Forgetting the bias direction: ADD 127 to the exponent when encoding, SUBTRACT when decoding.

> **Quick revision:** *Unsigned: 0..2^n-1. Two's complement: -2^(n-1)..2^(n-1)-1 (4-bit: -8..7; 8-bit: -128..127); negate = invert + 1 (5 -> 1011 in 4 bits; 8-bit -5 = 11111011). Overflow: same-sign operands, different-sign result; 100+50 (8-bit) = -106 pattern = overflow. BCD 29 = 0010 1001; Gray(1011) = 1110. IEEE 754: 1|8(bias 127)|23; -0.75 = 0xBF400000 (exp 126), 12.375 = 0x41460000 (exp 130), 1.0 = 0x3F800000; exp 255 = inf/NaN; smallest normalised 2^-126.*

## Chapter 3 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the equation and encoding sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Latch** | level-sensitive memory: transparent while the enable is high - the SR latch is the primitive. |
| **Flip-flop** | edge-triggered memory: samples inputs only at the clock transition - the design-grade element. |
| **Characteristic equation** | Q+ as a function of inputs and Q - the flip-flop's next-state law (JK: Q+ = JQ' + K'Q). |
| **Excitation table** | the characteristic equation read backwards: required inputs for each Q -> Q+ transition - the counter/FSM design tool. |
| **Race-around condition** | a level-triggered JK with J = K = 1 toggling repeatedly during one long clock pulse; master-slave and edge triggering eliminate it. |
| **Master-slave arrangement** | two latches in series with opposite enables: the master follows, the slave copies - one clean state change per clock. |
| **Shift register** | flip-flops in a row shifting one bit per clock; SISO, SIPO, PISO, PIPO differ only in how data enters and leaves. |
| **Ring counter** | the shift register's output fed straight back - a one-hot cycle of n states; no decoder needed. |
| **Johnson (switch-tail) counter** | the last output fed back inverted - 2n states, each adjacent pair differing in one bit. |
| **Ripple (asynchronous) counter** | each flip-flop clocked by the previous stage's output; simple, but the count ripples - cumulative delay. |
| **Synchronous counter** | all flip-flops share the clock; toggle logic is computed combinationally - fast, uniform delay. |
| **Mod-N counter** | counts 0 to N-1 and resets; needs ceil(log2 N) flip-flops - the count and the state count are N. |
| **Finite state machine** | states + inputs + outputs + transition and output functions; flip-flops store the state, logic computes the rest. |
| **Mealy machine** | outputs on transitions (depend on state and input) - fewer states, outputs synchronised to inputs. |
| **Moore machine** | outputs on states (depend on state alone) - one more state for the same job, but cleaner output timing. |
| **Sequence detector** | the canonical FSM exercise: output 1 exactly when the pattern (here 101) has been seen; 'overlap allowed' reuses pattern suffixes as prefixes. |
| **State transition table** | the machine as a table: rows states, columns inputs, entries (next state, output). |
| **Overlap** | the matched pattern's suffix counts as the next match's prefix - 10101 contains 101 twice (positions 3 and 5); 101010 also contains it twice (positions 3 and 5, with no sixth-bit match). |
| **Two's complement** | the signed encoding with one zero and an asymmetric range (-8..+7 in 4 bits); negation = invert and add 1; subtraction is addition of the negation. |
| **Overflow** | same-sign operands producing a different-sign result (equivalently carry into the sign bit not matching the carry out); different-sign addition never overflows. |
| **BCD (8421)** | binary-coded decimal: 4 bits per decimal digit, values 0-9; 29 = 0010 1001; wasteful (6 of 16 patterns unused) but decimal-exact. |
| **Gray code** | one bit changes between successive values: G = B XOR (B >> 1); the K-map axes of Chapter 2 are Gray-ordered for exactly this reason. |
| **IEEE 754 single precision** | 32 bits = 1 sign + 8 exponent (bias 127) + 23 mantissa; the stored mantissa omits the leading 1 (the hidden bit). |
| **Special values** | exponent 255 with mantissa 0 = infinity; exponent 255 with mantissa nonzero = NaN; exponent 0 = zero (mantissa 0) or denormals (mantissa nonzero, no hidden bit). |
| **Sequential circuit** | outputs depend on current inputs AND stored state - flip-flops hold the state that combinational logic computes from; the chapter's every block is one. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Flip-flop characteristic equations** | SR: Q+ = S + R'Q (S=R=1 forbidden); D: Q+ = D; JK: Q+ = JQ' + K'Q; T: Q+ = T XOR Q. |
| **Excitation tables** | JK: 0->0 (0X), 0->1 (1X), 1->0 (X1), 1->1 (X0); D = Q+; T = Q XOR Q+. |
| **Counter arithmetic** | ripple n-bit: 2^n states, stage k divides clock by 2^(k+1) (3-bit: Q2 = clk/8); mod-N: ceil(log2 N) FFs, cycle = clock/N (mod-6: 3 FFs, 0-5); ring: n states; Johnson: 2n. |
| **Shift register** | right shift with serial input 0: 1011 -> 0101 -> 0010 -> 0001 -> 0000 (n bits in n clocks). |
| **Signed ranges (n bits)** | two's complement: -2^(n-1)..2^(n-1)-1 (4-bit: -8..+7; 8-bit: -128..+127); sign-magnitude and one's complement: -(2^(n-1)-1)..+(2^(n-1)-1), two zeros. |
| **Negation and overflow** | negate = invert + 1 (8-bit: -5 = 11111011); overflow iff same-sign operands yield a different-sign result; 3 + (-5) = -2 ok; 100 + 50 (8-bit) overflows (pattern 10010110 = -106). |
| **Codes** | BCD: 29 = 0010 1001; Gray: G = B XOR (B>>1), Gray(1011) = 1110; Gray sequence changes one bit per step. |
| **IEEE 754 single precision** | 1 sign, 8 exponent (bias 127), 23 mantissa (hidden leading 1); -0.75 = 1 01111110 1000...0 = 0xBF400000; 12.375 = 0x41460000 (exp 130); 1.0 = 0x3F800000; exp 255 = inf (mantissa 0) / NaN (mantissa nonzero); smallest normalised 2^-126. |
| **Fixed point** | 4+4 bits step by 1/16: 0110.1010 = 6.625 - fixed range, fixed precision; floating point trades uniform precision for range. |

### Important concepts

- Flip-flops are one-bit memories; characteristic equations predict Q+, excitation tables reverse the question for design.
- Registers shift, counters cycle; every ripple stage halves the clock; mod-N resets at N and needs ceil(log2 N) flip-flops.
- FSMs = flip-flops + logic; Mealy hangs outputs on edges, Moore on states; the 101 detector with overlap runs on 3 states (Moore: 4).
- Two's complement gives one zero and an extra negative; overflow is a same-sign phenomenon, detectable from the sign bits alone.
- Gray code's one-bit property is why K-map axes are Gray-ordered; BCD keeps decimals exact at the cost of patterns.
- IEEE 754 = sign, biased exponent, hidden-bit mantissa; special patterns encode zero, denormals, infinity and NaN.

### Common mistakes

- Reading the JK equation as JQ' + KQ - it is K'Q (K = 1 means reset).
- Believing latches and flip-flops are synonyms - latches are level-sensitive, flip-flops edge-triggered.
- Forgetting the SR forbidden row (S = R = 1): both outputs attempt 0 - undefined, not 'both 1'.
- Confusing excitation tables with truth tables: excitation is the REVERSE direction (desired transition -> required inputs).
- Reading a mod-6 counter's frequency as clock/8 - the counter resets at 6, so the cycle is clock/6.
- Forgetting that ripple stages divide the CLOCK, not each other, when quoting Q2 = clock/8.
- Shifting the wrong way (left vs right) - track the serial input's end before writing the sequence.
- Counting Johnson states as n - the twisted feedback doubles the cycle to 2n.
- Returning to S0 after a match even when overlap is allowed - the trailing symbols are lost progress.
- Writing Mealy outputs inside states - outputs belong to arrows in Mealy, bubbles in Moore.
- Forgetting the self-loops (S1 on 1 stays S1) - the strings 11 and 000 then misbehave.
- Designing without simulating - the two-minute trace on 10101 catches nearly every design error.
- Negating by invert-only - the +1 is what makes two's complement arithmetic close (a - b = a + (-b)).
- Declaring overflow on different-sign addition - it cannot overflow (the result always fits in range).
- Storing the hidden bit: IEEE 754's mantissa field holds only the fraction after the leading 1.
- Forgetting the bias direction: ADD 127 to the exponent when encoding, SUBTRACT when decoding.
- Reporting the overflow pattern as the answer - state the overflow, then the wrong-sign reading that proves it.

### GATE examination notes

- The official topics 'sequential circuits' and 'number representations and computer arithmetic (fixed and floating point)' map one-to-one onto this chapter's lessons.
- IEEE 754 questions also anchor the Computer Organisation volume's arithmetic-logic discussions - the encoding learned here is reused there.
- All practice questions below are original GATE-style items; every characteristic equation, counter sequence, FSM trace and IEEE encoding was verified by exact computation or simulation.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) A JK flip-flop with J = K = 1 will:

- (A) hold its state
- (B) reset to 0
- (C) toggle every clock
- (D) enter a forbidden state

**Q2.** (E) The range of 4-bit two's complement integers is:

- (A) -7 to +7
- (B) -8 to +7
- (C) 0 to 15
- (D) -8 to +8

**Q3.** (M) A T flip-flop with T = 1 and Q = 0 produces Q+ =

- (A) 0
- (B) 1
- (C) undefined
- (D) high impedance

**Q4.** (M) The 8-bit two's complement representation of -5 is:

- (A) 11111010
- (B) 11111011
- (C) 10000101
- (D) 00000101

**Q5.** (M) A mod-6 counter requires how many flip-flops?

- (A) 2
- (B) 3
- (C) 4
- (D) 6

**Q6.** (M) In a 3-bit ripple counter, the output Q2 has frequency:

- (A) clock
- (B) clock/2
- (C) clock/4
- (D) clock/8

**Q7.** (H) In 8-bit two's complement arithmetic, 100 + 50:

- (A) gives 150 correctly
- (B) overflows, the pattern reading -106
- (C) overflows, the pattern reading -150
- (D) gives 106

**Q8.** (H) The IEEE 754 single precision encoding of -0.75 has exponent field:

- (A) 01111111 (127)
- (B) 01111110 (126)
- (C) 10000000 (128)
- (D) 10000010 (130)

**Q9.** (H) A Mealy machine detecting the sequence 101 (overlap allowed) needs how many states?

- (A) 2
- (B) 3
- (C) 4
- (D) 5

**Q10.** (H) The Gray code of the binary number 1011 is:

- (A) 1101
- (B) 1110
- (C) 1010
- (D) 0100

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **C** | Q+ = JQ' + K'Q = Q' - the toggle command; SR's forbidden case became JK's useful one. |
| 2 | **B** | -2^(n-1) to 2^(n-1) - 1: -8 to +7 - one zero and an extra negative (the -7..+7 ranges are sign-magnitude and one's complement). |
| 3 | **B** | Q+ = T XOR Q = 1 XOR 0 = 1 - the toggle. |
| 4 | **B** | Invert +5 = 00000101 -> 11111010, add 1 -> 11111011. |
| 5 | **B** | ceil(log2 6) = 3 (2^3 = 8 states, counting 0-5 with two unused encodings). |
| 6 | **D** | Stage k divides by 2^(k+1): Q2 = clock/2^3 = clock/8. |
| 7 | **B** | 01100100 + 00110010 = 10010110, which reads as -106: two positive operands, negative result - overflow (the pattern is off by exactly 256). |
| 8 | **B** | 0.75 = 1.1 x 2^-1: exponent = 127 - 1 = 126; the mantissa 1000...0 and sign 1 complete 0xBF400000. |
| 9 | **B** | S0 (no progress), S1 (seen 1), S2 (seen 10); the Moore version needs a 4th state for the output. |
| 10 | **B** | G = B XOR (B >> 1) = 1011 XOR 0101 = 1110 - one bit changes at each step in Gray order. |

</details>
