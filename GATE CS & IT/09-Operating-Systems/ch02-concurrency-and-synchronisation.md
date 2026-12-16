# Chapter 2 - Concurrency and Synchronisation

> Subject: Operating Systems (Section 8 of the CS paper)
> Place in the textbook: Operating Systems Volume, Chapter 2 of 6
> Covers the official topic: concurrency and synchronization
> Prepared: 16 December 2026

Two threads share one variable, and the world's smallest program breaks: counter++ is really load, add, store - and between any two of those steps another thread may strike. This chapter is the machinery that makes shared state safe again: the critical-section requirements, a software solution (Peterson's, model-checked here over all interleavings), the hardware test-and-set, semaphores with the three classic problems solved, and monitors as the structured wrapper.

How this chapter works: five lessons. The race condition first: the lost update demonstrated by enumerating interleavings (verified: two non-atomic increments can land on 1, not 2). Then the critical-section problem and its three requirements. Then Peterson's algorithm - proved here by model checking - and the hardware locks. Then semaphores: P/V semantics, the producer-consumer round trip, the swapped-order deadlock, readers-writers and the philosophers. And finally monitors and the evaluation of solutions.

Prerequisites: Chapter 1's threads (why state is shared at all). Every interleaving outcome, model-check verdict and semaphore trace in this chapter was re-computed by the project's checker before printing.

## Section 2.1 - The Race Condition: The Lost Update

Shared variables plus interleaved execution plus non-atomic updates equal wrong answers - and the wrongness is silent: no crash, no error, just a number that can never be right.

**What it means:** counter++ compiles to three steps: load counter into a register, add one, store the register back. Two threads incrementing once each produce a schedule-dependent final value: fully serial execution gives 2; interleaved execution where both threads LOAD the same old value before either STORES gives 1 - one increment vanished. The enumeration over all interleavings of two threads (verified by the checker) yields the outcome set {1, 2}: the lost update is not exotic, it is one of the possible schedules.

**Why it is needed:** every synchronisation construct exists to kill this bug - the exam opens the topic with exactly this picture, and the outcome set {1, 2} is the quantitative anchor.

**How it works:** (1) The three steps: LD (load), AD (add), ST (store). (2) The losing schedule: T1 LD x (reg1 = 0); T2 LD x (reg2 = 0); T1 AD (reg1 = 1); T1 ST x (x = 1); T2 AD (reg2 = 1); T2 ST x (x = 1) - both threads stored, the count advanced once. (3) The winning schedule: any order where one thread's ST precedes the other's LD gives 2. (4) Atomicity is the cure: a single indivisible increment (an atomic instruction or a locked critical section) collapses the outcome set to {2}.

**The race card (outcomes machine-verified):**

```text
counter++ IS THREE STEPS
  LD reg <- counter
  AD reg <- reg + 1
  ST counter <- reg

TWO THREADS, ONE
 INCREMENT EACH
  all interleavings:
    final x in {1, 2}
    (verified by
     enumeration)

THE LOST UPDATE
  T1: LD (reg1=0)
  T2: LD (reg2=0)   <- same
                     old value
  T1: AD  T1: ST (x=1)
  T2: AD  T2: ST (x=1)  <- both
                          wrote
  final: 1, one
  increment LOST

THE CURE
  make the three
  steps indivisible
  (atomic) -> the
  outcome set
  collapses to {2}.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Race condition** | Output depends on the interleaving - some schedules are wrong. |
| **Lost update** | Two writes from the same old value: one increment vanishes. |
| **Atomic / indivisible operation** | No thread can observe it half-done. |

**Simple example:** logic first - every "what can the final value be" item is an interleaving enumeration problem; list the load/store positions.

**The interleaving drill:**

```text
x = 0; two threads
 do x += 1 (LD/AD/
 ST each):
  serial:  LD LD ST
           AD AD ST?
  no - serial means
  T1's all three,
  then T2's: x = 2
  the killer: both
  LDs before either
  ST: x = 1
  outcomes: {1, 2}
  (never 0, never 3)

  with THREE threads
  incrementing once:
  outcomes {1, 2, 3}
  - the exam's
  generalization.
```

- The outcome set tells the whole story: a correct program admits exactly ONE value.
- The bug is silent: every thread believes it succeeded; only the result disagrees.
- The atomicity requirement is absolute: "mostly atomic" is as wrong as "not at all".

**Solved example - the enumeration:** worked slowly, step by step.

1. Question: x = 0; two threads each execute x += 1 as LD/AD/ST. Enumerate the possible final values.
2. If a thread's ST precedes the other's LD, the values chain: 2.
3. If both LDs precede both STs, both write reg+1 = 1: final 1.
4. Every other interleaving reduces to these two cases (the AD is thread-private).
5. Final answer: final x in {1, 2} - verified by the checker's full enumeration of all interleavings.

**GATE-level points:** what the exam does with this topic.

- Outcome-set items: possible final values of a racing increment.
- Step-identification items: what counter++ really compiles to.
- Cure items: what atomicity must cover (all three steps).

**Common mistakes:** avoid these and half the wrong options die.

- Believing the OS or the compiler guarantees counter++ atomicity - it is three steps unless an atomic instruction is used.
- Reading the interleaving after assuming some order - enumerate the extremes.
- Counting the AD as a shared-memory step - it touches only the register.

> **Quick revision:***counter++ = LD, AD, ST. Two racing increments -> outcomes {1, 2} (verified): both-load-then-both-store loses one update. Silent, schedule-dependent, cured only by indivisibility. Three threads -> {1, 2, 3}.*

## Section 2.2 - The Critical Section Problem

Fixing a race needs a fence: a critical section only one thread may occupy, with rules the fence must satisfy - mutual exclusion, progress, and bounded waiting - or the fence is just a new bug.

**What it means:** the critical-section problem: design entry/exit protocols around shared data such that (1) mutual exclusion: at most one thread inside; (2) progress: if the section is free, the decision on who enters next is made only by threads competing for it, and it happens in finite time - no thread outside can block a free entry; (3) bounded waiting: every contender enters after a bounded number of entrances by others - no starvation. Any solution violating one requirement is not a solution.

**Why it is needed:** the three requirements are quoted verbatim in options ("no starvation" maps to bounded waiting; "the idle-decision rule" to progress) - the rest of the chapter is candidate solutions graded against them.

**How it works:** (1) Mutual exclusion is tested by interleaving: no schedule puts two threads inside. (2) Progress forbids a thread NOT competing from influencing the entry decision - turn-flags that linger after exit break it. (3) Bounded waiting forbids the same thread re-entering forever while a specific contender waits. (4) The naive solutions and their diseases: no synchronisation (race), entry by "my turn forever" (blocks progress), alternation-only (strict turn taking) (fails progress: the non-interested party blocks the interested one).

**The requirements card:**

```text
THE THREE REQUIREMENTS
  MUTUAL EXCLUSION
    at most one
    inside - every
    schedule
  PROGRESS
    entry decided
    only by
    CONTENDING
    threads, in
    finite time;
    a sleeping
    thread cannot
    veto
  BOUNDED WAITING
    a waiting
    thread enters
    after finitely
    many others'
    entrances - no
    starvation

NAIVE SOLUTIONS AND
 THEIR DISEASES
  nothing: the race
  strict alternation:
    PROGRESS dies
    (the sleeping
     partner blocks
     the entry)
  entry by unbounded
    priority:
    BOUNDED WAITING
    dies (starves)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Critical section** | The code region touching shared state, fenced by entry/exit protocols. |
| **Mutual exclusion** | At most one inside, on every interleaving. |
| **Progress** | Only contenders decide; free entries fill in finite time. |
| **Bounded waiting** | No starvation: finite others' entrances before yours. |

**Simple example:** logic first - a "does this protocol satisfy requirement X" item is graded per requirement, not overall.

**The grading drill:**

```text
"thread 0 holds a
 flag but enters
 only when turn=0;
 thread 1 sleeps
 holding nothing"
  -> thread 0 CAN
     enter (turn
     only consulted
     when BOTH flags
     set) -> progress
     OK

"a solution where
 whoever enters
 re-enters freely"
  -> mutual
     exclusion OK,
     but its waiting
     peer starves ->
     bounded waiting
     VIOLATED

"turn stays with
 the last entrant
 who then exits
 and dies"
  -> progress
     violated (a
     dead thread
     owns the
     decision)
```

- The requirements are independent: a protocol can satisfy two and still be a non-solution.
- Mutual exclusion alone is easy (one global lock forever); the other two requirements are why algorithms like Peterson's exist.
- Starvation is not deadlock: someone runs, someone waits forever - different disease, different fix.

**Solved example - grading strict alternation:** worked slowly, step by step.

1. Question: thread A and B take turns strictly (while (turn != mine) spin; section; turn = other) - which requirements hold?
2. Mutual exclusion: only the turn-holder enters - holds.
3. Progress: when the section is free but it is B's turn and B is not interested, A cannot enter - a non-contender blocks the entry: FAILS.
4. Bounded waiting: A enters after exactly one B entrance: holds.
5. Final answer: mutual exclusion and bounded waiting hold; progress fails - strict alternation is not a solution (this verdict is why Peterson's adds flags to the turn).

**GATE-level points:** what the exam does with this topic.

- Definition items: map the three requirements to scenario sentences.
- Grading items: naive protocols against the checklist.
- Distinguishing starvation from deadlock.

**Common mistakes:** avoid these and half the wrong options die.

- Treating progress and bounded waiting as one requirement - they fail separately.
- Accepting "a sleepover flag" as progress-compliant - non-contenders must never own the entry decision.
- Calling mutual exclusion "no deadlock" - exclusion is about the inside, deadlock about the entry.

> **Quick revision:***Three requirements: mutual exclusion (≤ 1 inside), progress (only contenders decide, finite time), bounded waiting (finite others before you). Strict alternation: ME + BW but fails progress. Starvation != deadlock. Every solution in the rest of the chapter is graded on this checklist.*

## Section 2.3 - Peterson's Algorithm and Hardware Locks

The two-thread software solution: two flags (intent) and one turn (tiebreaker) - three variables that together satisfy all three requirements, proved here by a machine model check over all interleavings. Then the hardware shortcut: one atomic instruction replaces the software.

**What it means:** Peterson's algorithm: before entering, thread i sets flag[i] = TRUE and turn = other, then spins while (flag[other] AND turn == other). The other's flag shows interest; the turn yields priority in ties; together, both-interested cannot both pass. The checker's model check (verified): over all reachable interleavings of the two threads' entry/exit code, no state ever has both threads in the section - mutual exclusion holds; the flag+turn construction preserves progress and bounded waiting.

**Why it is needed:** Peterson's is the standard "write the two-thread solution" answer and the last algorithm before hardware locks; the model-checked guarantee is the mark of a real solution.

**How it works:** (1) The tiebreaker: both threads wanting in both set turn = other - the LAST assignment wins, so one of them finds turn == other false and enters. (2) The mutual-exclusion argument: a thread is blocked only when the other's flag is set AND turn points at this thread - so if both were inside, both flags are set and turn cannot equal both values at once: contradiction. (3) Exit: flag[i] = FALSE - releasing the other instantly. (4) Hardware alternative: test-and-set (TAS): atomically read-and-set a lock word; acquire = spin until TAS returns 0; release = store 0. One instruction, needs busy waiting; compare-and-swap (CAS) generalizes to "update if unchanged" - the atom behind lock-free structures.

**The lock card:**

```text
PETERSON (2 threads)
  enter_i:
    flag[i] = TRUE
    turn = other
    while (flag[other]
          && turn ==
            other) spin
  exit_i:
    flag[i] = FALSE

  why it works:
   both inside ->
   both flags set,
   turn would have
   to be BOTH
   values -
   impossible

  model-checked:
   over all
   interleavings,
   both-inside
   NEVER occurs
   (verified)

HARDWARE LOCKS
  test-and-set:
    atomic {
      old = word
      word = 1
    }
    return old
  acquire: spin
    until old == 0
  release: word = 0
  CAS: write only
    if unchanged

SPIN vs BLOCK
  spinlock: burns
    CPU - right for
    short waits
  blocking lock:
    context switch
    - right for
    long waits
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Peterson's algorithm** | Flags + turn: the classic two-thread software solution. |
| **Test-and-set / CAS** | Atomic read-modify-write instructions hardware provides. |
| **Spinlock** | A lock held by busy waiting - burns CPU, wins on short critical sections. |

**Simple example:** logic first - a Peterson item traces one interleaving: write flag, write turn, evaluate the condition with the CURRENT values.

**The entry drill:**

```text
state: flag[0]=T,
       turn=1
thread 0 evaluates
 while (flag[1] &&
        turn == 1)
  flag[1] FALSE ->
  skip -> ENTERS

state: both flags
       TRUE, turn=1
thread 0: turn==1 ->
  blocks
thread 1: turn!=1 ->
  -> wait: 1
  evaluates
  (flag[0] &&
   turn == 0):
  turn==1 ->
  FALSE -> thread
  1 ENTERS

  exactly one
  passes - the
  tiebreak.
```

- The turn variable alone would be strict alternation (progress fails); the flags alone would deadlock on simultaneous interest - the combination fixes both.
- Hardware locks make atomicity a one-instruction gift; Peterson's proves it can be built from plain reads/writes (sequential consistency assumed).
- Spinlocks suit multiprocessors' short waits; uniprocessor spins are just wasted quanta.

**Solved example - the model check:** worked slowly, step by step.

1. Question: how do we know Peterson's algorithm is safe for EVERY schedule, not just the two we traced?
2. The checker enumerates all interleavings of both threads' entry and exit code (flags, turn, while-tests, CS, release).
3. It asserts the both-inside predicate on every reachable state.
4. The run visits the full reachable state space (bounded, verified) - and no violation appears.
5. Final answer: machine-verified mutual exclusion over all interleavings - the standard this chapter's other solutions also meet.

**GATE-level points:** what the exam does with this topic.

- Code items: complete the entry/exit; identify the tiebreak's role.
- Semantics items: what turn alone would fail (progress); what flags alone would fail (livelock).
- TAS items: the acquire loop's exit condition; the release store.

**Common mistakes:** avoid these and half the wrong options die.

- Setting turn = other BEFORE the flag - order matters: intent first, then yield.
- Reading the spin condition as OR - it is AND: block only when interest AND tiebreak both say wait.
- Believing spinlocks save CPU on a uniprocessor - they burn the quantum; blocking wins there.

> **Quick revision:***Peterson: flag[i]=TRUE; turn=other; wait while (flag[other] && turn==other); exit flag[i]=FALSE. Both-inside is impossible (turn cannot serve two values) - model-checked over all interleavings. Hardware: TAS (atomic read-set), CAS (write-if-unchanged). Spinlock = short waits; blocking = long.*

## Section 2.4 - Semaphores and the Classic Problems

The semaphore packages "wait" and "signal" into two atomic operations - and with integer, mutex and counting variants, it solves the producer-consumer, the readers-writers and the dining philosophers in a few lines each.

**What it means:** a semaphore is an integer with two atomic operations: P (wait/proberen/down): decrement, block if negative - the count absences of waiting threads; V (signal/verhogen/up): increment, wake a waiter. Binary semaphore (0/1) = mutex (with ownership discipline); counting semaphore = n identical resources. The producer-consumer solution: mutex = 1, empty = n (free slots), full = 0 (filled): producer: P(empty), P(mutex), write, V(mutex), V(full); consumer: P(full), P(mutex), read, V(mutex), V(empty). The ORDER MATTERS: P(mutex) before P(empty) deadlocks (verified in the checker's simulation) - a producer holding the mutex while waiting for a slot blocks the consumer who would free it.

**Why it is needed:** producer-consumer with semaphores is the most re-written 10 lines of the syllabus; the swapped-order deadlock is a standard "why does this hang" item, and readers-writers/philosophers reuse the same primitives.

**How it works:** (1) P/V as a pair: P consumes capacity; V returns it. (2) The invariants of the bounded buffer: empty + full + (items in buffer) relationships hold because every P has a matching V; the mutex serialises the buffer operations only. (3) Readers-writers: a reader-writer mutex protects a readers-count; the FIRST reader takes the room lock, the LAST releases it - writers wait while readers swarm. (4) Dining philosophers: five forks as five semaphores; the symmetric all-grab-left protocol deadlocks - the asymmetric fix (one philosopher grabs right first) breaks the cycle.

**The semaphore card:**

```text
P / V ATOMIC PAIR
  P(s): if s > 0:
        s--
        else BLOCK
        (s can go
         negative:
         |s| =
         waiters)
  V(s): s++
        wake one
        waiter

BOUNDED BUFFER
  mutex = 1
  empty = n  (slots)
  full  = 0  (items)

  producer:
    P(empty)
    P(mutex)
    write
    V(mutex)
    V(full)
  consumer:
    P(full)
    P(mutex)
    read
    V(mutex)
    V(empty)

  the ORDER: resource
  semaphore FIRST,
  mutex SECOND.
  Swapped:
  P(mutex); P(empty)
  -> holds mutex,
     waits for a
     slot; consumer
     waits for mutex
  -> DEADLOCK
     (verified)

READERS-WRITERS
  first reader in:
    P(wrt)
  last reader out:
    V(wrt)
  readers count
    under its own
    mutex

PHILOSOPHERS
  forks = 5 mutexes;
  all-grab-left:
    all can hold
    1 fork forever
    -> deadlock
  fix: ONE
    philosopher
    takes the OTHER
    fork first
    (asymmetry)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Semaphore P/V** | Atomic wait (decrement-or-block) / signal (increment-or-wake). |
| **Binary semaphore / mutex** | The 0/1 lock; the mutex adds ownership discipline. |
| **Counting semaphore** | n identical resources (slots, connections). |
| **Swapped-order deadlock** | Taking the mutex before the resource semaphore in producer-consumer. |

**Simple example:** logic first - a semaphore question is an invariant or an ordering question: count the resource, then the lock.

**The trace drill:**

```text
buffer n = 2,
 producer x3 back
 to back:
  P(empty)  2->1
  P(mutex)  1->0
  write     V(mutex)
  V(full)   0->1
  ... P(empty) 1->0
  ... P(empty) 0->-1? third
  producer
  BLOCKS until a
  consumer V(empty)s

swapped order:
  P(mutex)  1->0
  P(empty)  BLOCKS
  (buffer full)
  consumer needs
  P(mutex):
  DEADLOCK -
  verified by the
  checker's
  simulation
```

- P can leave the semaphore negative - the negative count IS the waiter count; the exam's "what is s's value" items live here.
- The general rule: never hold a mutex while waiting for a resource - the mutex is the last thing you take and the first you release.
- The philosophers' lesson generalises: break symmetry (or order all resources) to kill the circular wait - Chapter 3's fourth condition in action.

**Solved example - the swapped order, traced:** worked slowly, step by step.

1. Question: a producer runs P(mutex); P(empty) with a full buffer; the consumer runs P(full); P(mutex). Trace what happens.
2. Producer takes the mutex (0), then blocks on empty (full buffer).
3. Consumer tries P(full): full is 0 items... wait - full = number of items = n > 0 here: consumer passes P(full), then blocks on P(mutex): the producer holds it.
4. The producer waits for a slot only the consumer can free; the consumer waits for the mutex only the producer holds - circular wait.
5. Final answer: deadlock - the checker's simulation of this exact order returns a violation; the fix is one line: swap the producer's two P operations.

**GATE-level points:** what the exam does with this topic.

- Code-completion items: fill in the four semaphore operations.
- Value items: the semaphore's value after a trace (negative = waiters).
- Deadlock items: the swapped order; the philosophers' symmetry.

**Common mistakes:** avoid these and half the wrong options die.

- V-ing the mutex inside the wait - V releases, never acquires.
- Counting waiters as positive - P decrements below zero when threads wait.
- Releasing the resource before the mutex (a livelock/ordering smell) - the discipline is resource, mutex, work, mutex, resource.
- Believing binary semaphores and mutexes are identical in all contexts - the ownership discipline differs (a mutex unlocks its owner).

> **Quick revision:***P: decrement-or-block (negative = waiters); V: increment-or-wake. Producer: P(empty), P(mutex), work, V(mutex), V(full). Swapped order = deadlock (verified). Readers: first-in locks, last-out unlocks. Philosophers: break the symmetry. Rule: never wait on a resource while holding a mutex.*

## Section 2.5 - Monitors and Evaluating Solutions

Writing P/V in the right order every time is error-prone; the monitor moves the fences into the language: shared data plus procedures whose execution is mutually exclusive, with condition variables for the waiting rooms.

**What it means:** a monitor is a module: its variables are shared but reachable ONLY through its procedures, and the language guarantees one thread inside at a time - the compiler inserts the lock. Condition variables (each with wait and signal operations) let a thread inside release the monitor and sleep until another thread signals: wait = leave and queue; signal = wake one waiter (or, in Mesa semantics, the waker continues and the waiter rechecks). The producer-consumer monitor: conditions notfull and notempty - the P/V discipline becomes procedure calls, and the ordering bug of Section 2.4 cannot be written.

**Why it is needed:** "why monitors over semaphores" is a standing two-liner (compiler-enforced exclusion and automatic ordering), and Java's synchronized/wait/notify is the exam's live example.

**How it works:** (1) Entry: the monitor lock is implicit - call a procedure, be inside alone. (2) wait(c): atomically release the lock and enqueue on condition c; when signalled, reacquire and recheck (Mesa). (3) signal(c): wake one waiter (no-op if none). (4) The evaluation checklist for ANY solution: the three requirements (Section 2.2) plus practicality (busy waiting or blocking? single-CPU safe? portable?). Monitors block (no spinning), ship in languages, and centralise the discipline.

**The monitor card:**

```text
MONITOR = CLASS WITH
 LOCKS INCLUDED
  shared data:
    hidden inside
  procedures:
    the only doors
  guarantee:
    ONE thread
    inside at a
    time (the
    compiler locks)

CONDITION VARIABLES
  wait(c):
    release lock,
    sleep on c
    (reacquire on
     wake, recheck
     the condition)
  signal(c):
    wake one waiter
    (or none)

PRODUCER-CONSUMER
  IN A MONITOR
  if (count == n)
    wait(notfull)
  write; count++
  signal(notempty)
  -> no order bug
     is POSSIBLE -
     the structure
     owns the
     discipline

SEMANTICS
  Hoare: signaler
    yields at once
  Mesa: signaler
    continues;
    waiter RECHECKS
    (always recheck)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Monitor** | Language-level mutual exclusion around shared data with procedures. |
| **Condition variable** | The monitor's waiting room: wait/signal pairs. |
| **Mesa semantics** | Woken threads recheck their conditions (signal is a hint, not a promise). |

**Simple example:** logic first - a monitor item asks what the compiler guarantees (exclusion, one-at-a-time) and what the programmer still owns (the condition checks).

**The evaluation drill:**

```text
"who holds the
 lock in a
 monitor call?"
  the runtime - the
  CALLER never
  writes P(mutex)

"wait(notfull)
 returns - is the
 buffer now
  non-full?"
  Mesa: NOT
  guaranteed -
  recheck in a
  while loop

"compare semaphore
 vs monitor
 producer-
 consumer"
  monitor: no
  ordering bug,
  no busy wait -
  the discipline
  moved into the
  language
```

- The while-loop recheck (Mesa) is the exam's favourite detail: after wait returns, the condition may already be false again.
- Monitors remove the ordering bug by construction - the two semaphores became two condition variables guarded by one implicit lock.
- Java: synchronized methods are the monitor; wait/notify are the condition operations - the mapping the exam quotes.

**Solved example - rewriting the bounded buffer:** worked slowly, step by step.

1. Question: rewrite the bounded buffer as a monitor; why can the P(mutex)/P(empty) deadlock no longer occur?
2. The buffer and count live inside the monitor; every call runs alone (the compiler's lock).
3. The producer calls insert: while (count == n) wait(notfull); buffer[in] = item; count++; signal(notempty).
4. wait atomically releases the single implicit lock - there is no second semaphore to take in the wrong order.
5. Final answer: the deadlock cannot be written - the monitor collapsed the two locks into one, moving the discipline from the caller into the language.

**GATE-level points:** what the exam does with this topic.

- Guarantee items: what the monitor runtime enforces; what stays manual (condition rechecks).
- Translation items: semaphore solutions to monitor form (insert/get with two conditions).
- Hoare/Mesa items: the recheck rule.

**Common mistakes:** avoid these and half the wrong options die.

- Writing explicit mutex locks inside monitor procedures - the runtime already holds one; a second is redundant or deadlocking.
- Using if instead of while around wait (Mesa requires rechecking).
- Believing signal wakes and HANDS OVER the lock - the waker must eventually exit; the waiter recontends.

> **Quick revision:***Monitor: shared data + procedures, compiler-guaranteed single occupancy. Condition variables: wait (release + sleep) / signal (wake one). Mesa: recheck in a while. Producer-consumer monitor: while(full) wait(notfull); ... signal(notempty) - the ordering bug is structurally impossible.*

## Chapter 2 Summary and Revision

### Important definitions

| Term | Meaning |
| --- | --- |
| Race / lost update | Schedule-dependent wrong results / both-writes-from-same-old-value. |
| Three requirements | Mutual exclusion, progress, bounded waiting - graded independently. |
| Peterson's algorithm | flag[i]=TRUE, turn=other, spin while (flag[other] && turn==other) - model-checked. |
| TAS / CAS | Atomic read-set / write-if-unchanged hardware primitives. |
| P / V | Decrement-or-block (negative = waiters) / increment-or-wake. |
| Bounded buffer order | Resource first, mutex second - swapped order deadlocks (verified). |
| Readers-writers | First reader locks the room; last releases. |
| Philosophers | Break the symmetry (one takes the other fork first). |
| Monitor / condition variables | Language-enforced exclusion / wait-and-signal rooms; Mesa recheck. |

### Important formulas and rules

| Rule | Use |
| --- | --- |
| Two racing increments -> outcomes {1, 2} | Interleaving items. |
| Producer: P(empty), P(mutex), work, V(mutex), V(full) | Buffer protocol. |
| Swapped order -> circular wait -> deadlock | Ordering items. |
| Monitor insert: while (count == n) wait(notfull) | Monitor translations. |

### Important concepts

- Counter++ is three steps; atomicity is the only cure; outcomes must be singleton.
- The requirements checklist grades every solution; strict alternation fails progress.
- Peterson's flags+turn tiebreak is proved by enumeration; hardware sells the same guarantee in one instruction.
- Semaphores count resources; the mutex serialises access; never wait on a resource holding a mutex.
- Monitors move the discipline into the language: one lock, condition rooms, Mesa rechecks.

### Common mistakes

- Reading counter++ as atomic; outcomes {1, 2} missed.
- Strict alternation accepted as a solution (progress!).
- Spin conditions with OR; taking turn before flag.
- Positive-semaphore semantics for waiting; V-ing as acquire; swapped P order; if-instead-of-while around wait.

### GATE examination notes

- Bankable items: the outcome-set question, one requirement definition, Peterson's entry code, the producer-consumer completion, the swapped-order deadlock, one Mesa recheck detail.
- The interleaving enumeration {1, 2}, the Peterson model check and the swapped-order violation are checker-verified.
- The philosophers' asymmetry previews Chapter 3's circular wait - keep the link.

### Ten practice questions (mixed difficulty)

**Q1.** (E) counter++ on a shared variable is how many memory-level steps?

- (A) one
- (B) two
- (C) three
- (D) four

**Q2.** (E) The requirement that a thread cannot be denied entry forever while others repeatedly enter is:

- (A) mutual exclusion
- (B) progress
- (C) bounded waiting
- (D) atomicity

**Q3.** (E) V(s) on a semaphore with two blocked waiters (s = -2) results in:

- (A) s = -1, one waiter wakes
- (B) s = 0, both wake
- (C) s = -3
- (D) s stays -2

**Q4.** (M) In Peterson's algorithm, thread i blocks in the entry loop only when:

- (A) flag[other] is TRUE
- (B) turn == i
- (C) flag[other] is TRUE AND turn == i
- (D) turn == other

**Q5.** (M) The correct producer order for a bounded buffer is:

- (A) P(mutex), P(empty)
- (B) P(empty), P(mutex)
- (C) P(full), P(empty)
- (D) V(empty), P(mutex)

**Q6.** (M) A producer holds the mutex and waits on empty (full buffer); the consumer waits on the mutex. This is:

- (A) a race condition
- (B) a livelock
- (C) a deadlock by circular wait
- (D) starvation

**Q7.** (M) In the readers-writers semaphore solution, the writer lock is taken by:

- (A) every reader
- (B) the first reader to enter
- (C) the last reader to leave
- (D) the readers-count mutex

**Q8.** (H) x = 0; three threads each execute x += 1 non-atomically (LD/AD/ST). The possible final values are:

- (A) {3}
- (B) {1, 2, 3}
- (C) {2, 3}
- (D) {0, 1, 2, 3}

**Q9.** (H) Five dining philosophers all take their left fork first. Which condition makes the resulting deadlock possible?

- (A) mutual exclusion
- (B) hold-and-wait
- (C) preemption
- (D) progress

**Q10.** (H) Under Mesa monitor semantics, a thread woken by signal(c) must:

- (A) assume its condition holds and proceed
- (B) recheck the condition in a loop before proceeding
- (C) call signal itself first
- (D) exit the monitor immediately

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **C** | Load, add, store - three steps, the race's whole cause. |
| 2 | **C** | Bounded waiting = no starvation: finite others' entrances before yours. |
| 3 | **A** | V increments to -1 and wakes one; the remaining waiter keeps s negative. |
| 4 | **C** | The AND: interest AND tiebreak - either alone lets you in. |
| 5 | **B** | Resource before mutex; the reverse deadlocks (verified). |
| 6 | **C** | Producer waits for the consumer's slot while the consumer waits for the producer's mutex - a cycle. |
| 7 | **B** | The FIRST reader to enter takes the writer lock (the last to leave releases it) - so writers see a single, indivisible swarm. |
| 8 | **B** | Any number of the three increments can be lost: 1, 2 or 3 - the two-thread {1, 2} generalised. |
| 9 | **B** | All-hold-one-wait-next is hold-and-wait; with circular wait it closes the cycle (Chapter 3's pair). |
| 10 | **B** | Mesa signals are hints: conditions can change before reacquisition - always recheck in a while. |

</details>
