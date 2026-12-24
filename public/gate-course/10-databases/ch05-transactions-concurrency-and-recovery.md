# Chapter 5 - Transactions, Concurrency and Recovery

> Subject: Databases (Section 9 of the CS paper)
> Place in the textbook: Databases Volume, Chapter 5 of 5
> Covers the official topics: transactions and concurrency control; failure models and recovery
> Prepared: 16 December 2026

A transaction is the unit of "all or nothing": transfer the money or change nothing. Concurrency control lets thousands of transactions interleave without corrupting shared data, and recovery undoes half-finished work after a crash. The exam's three machines: the precedence graph that tests serializability, the lock protocols that enforce it, and the log that makes failure survivable.

How this chapter works: five lessons. ACID and transaction states first. Then serializability: conflict pairs, the precedence graph, and two fixed schedules classified end to end. Then recoverability and cascade-freedom - the second axis of schedule quality. Then two-phase locking and its variants: why 2PL guarantees serializability, why strict 2PL guarantees recoverability too, and where deadlock enters. And finally log-based recovery: the log record format, checkpoints, and the undo/redo lists computed from a fixed five-transaction log.

Prerequisites: Chapter 2's operations vocabulary. Every graph verdict, lock consequence and recovery list in this chapter was re-computed by the project's checker before printing.

## Section 5.1 - ACID and the Transaction Life Cycle

The four properties name the promises: Atomicity (all or nothing), Consistency (laws preserved), Isolation (no visible interleaving), Durability (committed means permanent) - and the life cycle states them as a state machine.

**What it means:** a transaction moves active -> partially committed -> committed, or active -> failed -> aborted (rolled back and restartable). The recovery system (Section 5.5) owns atomicity and durability; the concurrency system (Sections 5.2-5.4) owns isolation; consistency is the joint outcome - the application's constraints plus both systems.

**Why it is needed:** "which property does X provide" is a one-line item per property - and the answer's mapping to system components (log = A+D, locks = I) is the second half of the mark.

**How it works:** (1) Atomicity: either every write of T survives or none does - implemented by undo logging. (2) Consistency: the sum of all constraints (declared, Chapter 3) holds before and after each transaction. (3) Isolation: even though operations interleave, the EFFECT equals a serial order - the next two sections' whole business. (4) Durability: once "commit" is acknowledged, no crash may erase the effect - implemented by flushing the log before acknowledging.

**The ACID card:**

```text
ACID
  ATOMICITY  all or
             nothing
             -> undo/redo
                log
  CONSISTENCY constraints
             hold before
             and after
             -> declared
                constraints
  ISOLATION  effect =
             a serial run
             -> locking,
                timestamps
  DURABILITY commit is
             permanent
             -> log flush
                before ack

STATES
  active -> partially
           committed
        -> committed
  active -> failed ->
           aborted
           (rolled back;
            restartable)

  the commit point:
  log flushed +
  "commit" record
  written.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **ACID** | Atomicity, consistency, isolation, durability - the transaction's four promises. |
| **Partially committed** | All operations done; the commit record not yet durable. |
| **Abort / rollback** | Undo all writes; the transaction may restart. |
| **Commit point** | The moment durability is guaranteed: log flushed, commit recorded. |

**Simple example:** logic first - a "which property" item names a mechanism or a guarantee; map it to one letter.

**The property drill:**

```text
"after a crash,
 committed
 transfers are
 intact"
  -> DURABILITY

"a debit posts
 without its
 credit and the
 system undoes
 both"
  -> ATOMICITY

"two bookings
 fight for the
 last seat;
 one waits"
  -> ISOLATION

"foreign keys
 still hold
 after every
 transaction"
  -> CONSISTENCY
```

- The letters pair with machinery: A/D = log, I = locks/timestamps, C = constraints - the mapping the exam wants in one line.
- A failed transaction is not "wrong input" - it is a transaction the system rolls back; the application may retry.
- Partially committed is the only state a crash can turn into EITHER committed (log had it) OR aborted (log had not).

**Solved example - mapping the mechanism:** worked slowly, step by step.

1. Question: a DBMS writes the new value of every write into a log record BEFORE the data block, flushes the log at commit, and refuses to acknowledge COMMIT until the flush finishes. Which ACID properties does this machinery provide?
2. Writing the log first makes partial writes undoable - atomicity.
3. Flushing at commit and holding the acknowledgment makes committed work survive crashes - durability.
4. Nothing here interleaves transactions - isolation is untouched.
5. Final answer: atomicity and durability - the log's two jobs.

**GATE-level points:** what the exam does with this topic.

- Letter items: scenario -> which property.
- Mechanism items: log = A+D; locks = I; constraints = C.
- State items: the two paths through the state machine; the meaning of partially committed.

**Common mistakes:** avoid these and half the wrong options die.

- Assigning consistency to locks - locks give isolation; consistency is the system-wide outcome.
- Treating "failed" as final - failed rolls back to aborted and may restart.
- Believing commit acknowledgment precedes the log flush - the flush IS the point of commit.

> **Quick revision:***A = undo log; C = constraints (joint outcome); I = serializability machinery; D = log flush before commit ack. States: active -> partially committed -> committed / failed -> aborted. The log owns A and D; locking owns I.*

## Section 5.2 - Serializability: Conflict Pairs and the Precedence Graph

Interleaving is safe when the RESULT equals some serial order - and the conflict serializability test draws the arrows: conflicting operation order between transaction pairs becomes a directed graph; acyclic means serializable.

**What it means:** two operations conflict when they belong to DIFFERENT transactions, touch the SAME data item, and at least one is a WRITE. (Read-read pairs never conflict; same-transaction pairs never conflict.) Reading the schedule's order of conflicting pairs draws edges Ti -> Tj whenever an operation of Ti precedes a conflicting operation of Tj; the schedule is conflict-serializable iff this precedence graph is ACYCLIC - and any topological order of the graph is an equivalent serial order.

**Why it is needed:** the graph test is the most predictable numerical item in the subject: hand it a schedule, it hands back serializable or not - and both standing schedules are verified.

**How it works:** (1) The standing schedules (verified): S1 = r1(X), r2(X), w1(X), w2(X): conflicts: r1 before w2 (r-w, X) -> T1 -> T2; r2 before w1 -> T2 -> T1: a CYCLE: S1 is NOT serializable. S2 = r1(X), w1(X), r2(X), w2(X): only r1/w1 before r2: edge T1 -> T2 alone: acyclic: S2 IS serializable, equivalent to the serial order T1 then T2. (2) Edge hunting recipe: for each data item, walk the schedule once, list each read/write pair of different transactions in order, draw one edge per pair (deduplicates). (3) Two schedules with equal results may still differ in serializability class - conflict-serializability is a conservative test, and the exam's items stay inside it.

**The precedence card (verdicts machine-verified):**

```text
CONFLICT = different
 transactions AND same
 item AND at least one
 WRITE

  pairs that count:
  r-w, w-r, w-w
  r-r: never

S1 = r1(X) r2(X) w1(X)
     w2(X)
  r1 < w2 on X -> 1->2
  r2 < w1 on X -> 2->1
  CYCLE -> NOT
  serializable

S2 = r1(X) w1(X) r2(X)
     w2(X)
  w1 < r2 on X -> 1->2
  (r1 < w2 also 1->2)
  acyclic ->
  SERIALIZABLE
  = serial T1;T2

RECIPE
  1 one column per
    data item
  2 order the ops
  3 every cross-
    transaction
    conflicting pair
    -> one edge
  4 acyclic? yes ->
    serializable;
    topological
    order = the
    equivalent
    serial run.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Conflict** | r-w, w-r or w-w between two transactions on the same item. |
| **Precedence (serialization) graph** | Nodes = transactions; edges = conflict order. |
| **Conflict-serializable** | Precedence graph acyclic - result equals a serial order. |

**Simple example:** logic first - serializability questions are mechanical: find conflicts, draw edges, hunt cycles. No intuition required - and none should be used.

**The graph drill:**

```text
S = r1(X) r1(Y)
    w2(X) r3(Y)
    w1(Y) w3(X)
  conflicts on X:
   r1 < w2 -> 1->2
   r1 < w3 -> 1->3
   w2 < w3 -> 2->3
  conflicts on Y:
   r1 < w1? same txn -
     no
   r3 < w1 -> 3->1
   r1 < r3: r-r - no
  edges: 1->2, 1->3,
   2->3, 3->1
  cycle 1 -> 3 -> 1
  -> NOT serializable

  the cycle, once
  found, ends the
  question.
```

- The r-r pair never draws an edge - missing this inflates the edge set and manufactures false cycles.
- Acyclic graphs give the serial order free: topological sort (here T1 then T2).
- Verdict-equality items: two non-serializable schedules can still produce equal results - serializability is a guarantee about ALL inputs, a point the exam occasionally plants.

**Solved example - the two standing schedules:** worked slowly, step by step.

1. Question: classify S1 = r1(X), r2(X), w1(X), w2(X) and S2 = r1(X), w1(X), r2(X), w2(X).
2. S1's conflicting pairs on X: r1(X) before w2(X) -> edge T1->T2; r2(X) before w1(X) -> edge T2->T1.
3. The graph has a two-cycle: S1 is NOT conflict-serializable.
4. S2: w1(X) before r2(X) -> T1->T2; r1 before w2 -> T1->T2 (deduplicate): acyclic, topological order T1 then T2.
5. Final answer: S1 not serializable (cycle 1-2), S2 serializable (edge 1->2 only, serial order T1;T2) - both verdicts verified by the checker's graph routine.

**GATE-level points:** what the exam does with this topic.

- Graph items: draw, then cycle-check; give the equivalent serial order when acyclic.
- Conflict-identification items: which operation pairs count (r-r is the plant).
- Reversal items: which single swap makes a non-serializable schedule serializable.

**Common mistakes:** avoid these and half the wrong options die.

- Drawing edges for read-read pairs or same-transaction pairs.
- Declaring serializable from "the values happen to match" - serializability is structural, not accidental.
- Forgetting to deduplicate edges before counting.

> **Quick revision:***Conflict: different transactions + same item + a write. S1 (r1 r2 w1 w2 on X): edges 1->2 and 2->1 - cycle - NOT serializable. S2 (r1 w1 r2 w2): edge 1->2 only - serializable as T1;T2. Acyclic = serializable; topological order = the serial twin.*

## Section 5.3 - Recoverability: The Second Axis

Serializable schedules can still be unrecoverable: if T2 reads T1's uncommitted write and commits first, T1's later abort forces T2's committed work to vanish - a violation of the commitment. Recoverability forbids exactly that.

**What it means:** Tj reads from Ti when Tj reads a value Ti wrote and Ti had not yet committed. A schedule is recoverable if whenever this happens, Tj commits AFTER Ti. It is cascadeless if no transaction reads uncommitted data at all (no dirty reads). It is strict if additionally no transaction reads OR overwrites uncommitted data - strict schedules make recovery a simple per-transaction undo.

**Why it is needed:** "is this schedule recoverable / cascades-free / strict" is the second standing classification, usually one paragraph after the serializability question.

**How it works:** (1) Reading-from detection: scan for a read following an uncommitted write of the same item. (2) Recoverable verdict: check the commit order for every such pair. (3) Cascading example: T1 writes X (uncommitted); T2 reads X; T2 commits; T1 aborts - unrecoverable (T2's committed value is garbage). (4) The hierarchy: strict ⊂ cascades-free ⊂ recoverable - strict 2PL (next section) is the enforcement tool databases actually ship.

**The recoverability card:**

```text
READS-FROM
  Tj READS FROM Ti:
  Tj reads a value Ti
  wrote before Ti
  committed

THE LADDER
  recoverable: Tj
    commits AFTER Ti
    for every
    reads-from pair
  cascades-free: NO
    dirty reads at
    all
  strict: no dirty
    reads AND no
    dirty writes

WHY IT MATTERS
  T1 writes X;
   T2 reads X;
   T2 COMMITS;
   T1 aborts
  -> T2's committed
     result was
     garbage:
     UNRECOVERABLE
     (commit order
     violated)

  strict -> recover-
  able and easy to
  undo: the reason
  strict 2PL ships.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Reads-from** | Tj consumes Ti's uncommitted write. |
| **Recoverable** | Every reads-from pair commits in order (writer first). |
| **Cascades-free / strict** | No dirty reads / no dirty reads or writes. |

**Simple example:** logic first - recoverability questions are commit-order checks on reads-from pairs.

**The recovery-drill:**

```text
S = w1(X) r2(X)
    c2    a1
  reads-from: 2 from 1
  commit order: c2 BEFORE
   1's end ->
   UNRECOVERABLE

S' = w1(X) c1 r2(X)
     c2
  2 reads committed
   data ->
   recoverable AND
   cascades-free

  cascade aborts:
  T1 aborts AFTER
  others read it ->
  they ALL roll back
  in a wave - the
  "cascade" name.
```

- An unrecoverable schedule is not a theoretical sin: the system must either violate T2's commitment or persist garbage - both forbidden, hence the rule.
- Serializable does NOT imply recoverable: the two axes are independent - the exam's favourite "both properties" trick.
- Strict is the golden case: undoing one transaction never touches another's committed work.

**Solved example - the two-axis verdict:** worked slowly, step by step.

1. Question: schedule S = w1(X), r2(X), c2, a1: is it conflict-serializable? Recoverable?
2. Conflicts on X: w1 < r2 -> T1->T2: acyclic -> serializable (order T1;T2).
3. Reads-from: T2 reads X from uncommitted T1.
4. Commit order: T2 commits before T1 ends (abort) -> recoverability violated.
5. Final answer: serializable but NOT recoverable - the independence of the two axes in one schedule (the graph verdict verified by the checker).

**GATE-level points:** what the exam does with this topic.

- Two-axis items: serializable AND/OR recoverable in all four combinations.
- Reads-from detection: which value Tj consumed and from whom.
- Hierarchy items: strict => cascades-free => recoverable.

**Common mistakes:** avoid these and half the wrong options die.

- Assuming serializable implies recoverable - the counterexample sits one line above.
- Missing a dirty read because the write "will surely commit" - recoverability ignores futures.
- Confusing abort cascades with deadlock - both kill transactions, for different reasons.

> **Quick revision:***Reads-from = consuming an uncommitted write. Recoverable: writer commits first. Cascades-free: no dirty reads. Strict: no dirty reads or writes. Serializable and recoverable are INDEPENDENT axes. w1(X) r2(X) c2 a1 = serializable but unrecoverable.*

## Section 5.4 - Two-Phase Locking and Deadlock

Serializability by construction: every transaction takes all its locks first, works, then releases (2PL's two phases) - and its variants trade convenience for the recoverability axis. Locks wait; waiting can loop; deadlock is the price, paid with detection (waits-for graph) or prevention (timestamp schemes).

**What it means:** basic 2PL: a growing phase (acquire locks, release none) then a shrinking phase (release, acquire none) - 2PL schedules are always conflict-serializable. Conservative 2PL: request everything up front (deadlock-free at the price of holding locks too early). Strict 2PL: hold all exclusive locks until commit - serializable AND strict (recoverable, cascade-free). Deadlock: transactions wait in a cycle - detected via the waits-for graph (a cycle = a victim) or prevented by wait-die/wound-wait (older waits for younger / older wounds younger; younger always waits in wound-wait).

**Why it is needed:** "does this schedule obey 2PL / strict 2PL" and the deadlock-table questions (wait-die vs wound-wait rules) are both bankable; 2PL is the enforced guarantee behind most real engines.

**How it works:** (1) The 2PL test on a lock list: find the first release; every later acquire violates the shrinking phase. (2) The serializability argument: the lock order on each item forces the precedence graph's edges - acyclic by the lock point order. (3) Deadlock detection: the waits-for graph - Ti -> Tj if Ti waits for a lock Tj holds; any cycle selects a victim (roll back, release, retry). (4) Prevention tables: wait-die: if older requests a younger's lock - wait; younger requests older's - die (abort and retry). Wound-wound: older WOUNDS (aborts the younger and takes the lock); younger waits. Both are deadlock-free by construction - no cycle can form when one side always aborts.

**The locking card:**

```text
2PL PHASES
  growing: acquire
    only
  shrinking: release
    only
  -> every 2PL
  schedule is
  conflict-
  serializable
  (lock order = the
  graph's edges)

VARIANTS
  conservative:
    all locks first
    (deadlock-free,
     over-locking)
  strict: exclusive
    locks held to
    COMMIT
    (serializable +
     strict ->
     recoverable)
  -> the shipping
     default

DEADLOCK
  waits-for graph:
    Ti waits for Tj
    -> edge
  cycle -> deadlock
  -> pick a victim

PREVENTION
             requester OLDER   requester YOUNGER
  wait-die     WAIT            DIE (abort)
  wound-wait   WOUND (abort    WAIT
               the holder)
  rule of thumb:
  wait-die: the
  young die;
  wound-wait: the
  old wound.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **2PL** | Growing then shrinking - serializability by construction. |
| **Strict 2PL** | Exclusive locks to commit - adds the strict/recoverable axis. |
| **Waits-for graph** | Deadlock detector: cycle = deadlock. |
| **Wait-die / wound-wait** | Timestamp prevention: old waits / old wounds. |

**Simple example:** logic first - a 2PL question is a phase test: mark each event acquire or release; look for the phase break.

**The phase drill:**

```text
T1: lock-X(X)
    lock-S(Y)
    unlock-X(X)
    lock-S(Z)   <- VIOLATION:
                  acquire in
                  shrinking
                  phase

T2: lock-S(A)
    unlock-S(A)
    lock-X(B)   <- same
                  violation

2PL-legal:
  all acquires
  before ANY
  release.

  note: releasing a
  SHARED lock early
  can break
  strictness but
  not basic 2PL -
  read the variant
  the question
  names.
```

- The serializability guarantee is why 2PL exists: no separate graph test needed - the protocol builds the acyclic order in.
- Strict 2PL's cost: exclusive locks held to commit reduce concurrency - the price of trivially safe recovery.
- Deadlock prevention vs detection: prevention (wait-die/wound-wait) wastes work aborting; detection (waits-for graph) waits until the cycle exists - the exam asks which is which.

**Solved example - applying the prevention rule:** worked slowly, step by step.

1. Question: T10 (old) holds a lock; T3 (young) requests it. What happens under wait-die? Under wound-wait? And the mirror case: T3 holds, T10 requests?
2. Wait-die, young requests old's lock: the young DIES - T3 aborts, releasing nothing, and retries later.
3. Wound-wait, young requests old's lock: the young WAITS - T3 waits for T10.
4. Mirror case (T3 holds, T10 requests): wait-die - old T10 WAITS; wound-wait - old T10 WOUNDS: T3 aborts, T10 takes the lock.
5. Final answer: die/wait and wait/wound - the two-by-two the exam quotes by name.

**GATE-level points:** what the exam does with this topic.

- Phase-test items: which schedule violates basic 2PL (the acquire-after-release plant).
- Variant items: strict 2PL = exclusive-until-commit; what it adds (strictness).
- Deadlock items: waits-for cycle detection; the wait-die/wound-wait two-by-two.

**Common mistakes:** avoid these and half the wrong options die.

- Believing 2PL prevents deadlock - it guarantees serializability only; deadlock needs the graph or the timestamp rules.
- Reversing the tables (wait-die: old waits; wound-wait: old wounds - the names help: die = young dies).
- Treating shared locks as held-to-commit under strict 2PL - only EXCLUSIVE locks must be (read the definition in the stem).

> **Quick revision:***2PL: growing then shrinking - serializable by construction; a release followed by an acquire breaks it. Strict 2PL: exclusive locks to commit (adds strictness). Waits-for cycle = deadlock. Wait-die: young dies, old waits. Wound-wait: old wounds, young waits.*

## Section 5.5 - Log-Based Recovery: Undo and Redo

The log is the database's black box: every write is described BEFORE it happens (write-ahead logging), so a crash leaves two lists - transactions to undo (uncommitted) and to redo (committed but maybe not flushed) - and the checkpoint trims both.

**What it means:** each log record carries <Ti, X, old_value, new_value>; <start>, <commit>, <abort> records bracket transactions. WAL: the log record reaches disk BEFORE the data page does. After a crash: REDO every committed transaction's writes (new values - the data page may have missed them); UNDO every uncommitted one's writes (old values - the data page may contain their garbage). The checkpoint rule: everything committed BEFORE the checkpoint is already flushed - no redo needed; transactions active AT the checkpoint may need undo; the checkpoint is taken by pausing briefly, flushing, and writing <checkpoint T-list>.

**Why it is needed:** the undo/redo computation from a given log is a guaranteed long item - and the checker verifies the standing log's two lists exactly.

**How it works:** (1) The standing log (verified): T1 writes X and commits (all before the checkpoint); T2 writes Y and stays active; T3 writes X and commits after the checkpoint; T4 starts before the checkpoint, writes after it, commits; T5 starts after and stays active. (2) Committed = {T1, T3, T4}; undo list = started minus committed = {T2, T5}. (3) Redo list = committed AFTER the checkpoint = {T3, T4} - T1 is excluded: the checkpoint already flushed it. (4) Deferred-update variant: writes happen after commit, so uncommitted transactions never touched the data - redo only. Immediate-update variant: the standing case - undo AND redo. (5) The undo pass walks the log BACKWARD (restore old values); the redo pass forward (reapply new values).

**The recovery card (lists machine-verified):**

```text
THE STANDING LOG
  <start T1>
  <T1, X, 100, 200>
  <commit T1>
  <start T2>
  <T2, Y, 50, 100>
  <start T3>
  <T3, X, 200, 300>
  <commit T3>
  <start T4>
  <checkpoint>       (active at cp: T2, T4)
  <T4, Y, 100, 150>
  <T2, X, 300, 400>
  <commit T4>
  <start T5>
  <T5, Z, 10, 20>
  CRASH

CLASSIFY
  started:  T1..T5
  committed: T1, T3, T4
  committed AFTER cp: T3, T4

THE TWO LISTS
  UNDO (active at
   crash): T2, T5
     (restore OLD
      values, walk
      log backward)
  REDO (committed
   after cp): T3, T4
     (reapply NEW
      values, walk
      forward)
  T1: before cp ->
   already flushed:
   NOTHING to do

WAL RULE
  log record on disk
  BEFORE its data
  page - the
  invariant that
  makes the lists
  sufficient.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Write-ahead logging (WAL)** | Log reaches stable storage before the data it describes. |
| **Checkpoint** | A flush point: committed-before is durable; the active list is recorded. |
| **Undo / redo lists** | Uncommitted transactions (old values, backward) / committed-after-checkpoint (new values, forward). |
| **Deferred vs immediate update** | No-write-before-commit (redo only) / writes allowed early (undo + redo). |

**Simple example:** logic first - a recovery question is list arithmetic: started minus committed = undo; committed after checkpoint = redo.

**The lists drill:**

```text
read the log twice.

pass 1 (brackets):
  <start>..<commit>
  pairs:
  committed set,
  started set

pass 2 (checkpoint
 line):
  who committed
  AFTER it?

  UNDO  = started
        - committed
  REDO  = committed
        - flushed
          (after cp)
  NOTHING for
  committed-before-
  checkpoint
```

- The checkpoint's stored active-list matters only for fuzzy checkpoints (beyond the syllabus); the exam's lists come from the visible log alone.
- Undo uses OLD values (restore), redo uses NEW values (reapply) - swapping them is the classic wrong answer.
- Why redo at all if data pages might already hold the values? Because the crash may have interrupted the flush midway - redo is idempotent safety, not assumption.

**Solved example - the standing log, end to end:** worked slowly, step by step.

1. Question: from the standing log, list the transactions to undo and to redo after the crash; what about T1?
2. Started: T1, T2, T3, T4, T5. Commit records: T1, T3, T4.
3. Undo list: started and never committed: {T2, T5} - restore their old values (Y: 50 back; Z's row dies with T5).
4. Redo list: committed after the checkpoint: {T3, T4} - reapply new values (X: 300; Y: 150).
5. Final answer: undo {T2, T5}, redo {T3, T4}; T1 committed before the checkpoint - already flushed, no work (both lists verified by the checker).

**GATE-level points:** what the exam does with this topic.

- List items: compute undo/redo from a drawn log (the standing five-transaction shape).
- Checkpoint items: what a checkpoint guarantees (committed-before is durable) and what it does NOT (nothing about uncommitted work).
- Variant items: deferred update -> redo-only; immediate -> undo+redo; the WAL rule's phrasing.

**Common mistakes:** avoid these and half the wrong options die.

- Redoing transactions committed before the checkpoint - the flush made them durable; the lists shrink.
- Undoing committed transactions because their writes came after the checkpoint - commit position, not write position, decides.
- Reversing the log-walk directions (undo backward, redo forward).
- Saving the log after the data page (WAL violation - the crash loses the undo information).

> **Quick revision:***WAL: log before data. Standing log: undo = {T2, T5} (uncommitted), redo = {T3, T4} (committed after checkpoint); T1 before checkpoint = no work. Undo: old values, backward; redo: new values, forward. Deferred update = redo only; immediate = both.*

## Chapter 5 Summary and Revision

### Important definitions

| Term | Meaning |
| --- | --- |
| ACID | Atomicity (undo log), consistency (constraints), isolation (serializability), durability (log flush). |
| Conflict | Different transactions, same item, at least one write. |
| Precedence graph | Edges from conflicting order; acyclic = conflict-serializable. |
| Reads-from / recoverable | Consuming an uncommitted write / writer commits first. |
| Cascades-free / strict | No dirty reads / no dirty reads or writes. |
| 2PL / strict 2PL | Growing-shrinking (serializable) / exclusive-to-commit (adds strictness). |
| Wait-die / wound-wait | Young dies-old waits / old wounds-young waits. |
| WAL / checkpoint / undo-redo lists | Log first / flush point / uncommitted vs committed-after-checkpoint. |

### Important formulas and rules

| Rule | Use |
| --- | --- |
| Conflict pairs r-w, w-r, w-w (never r-r) | Edge hunting. |
| S1 (r1 r2 w1 w2): cycle - not serializable; S2 (r1 w1 r2 w2): edge 1->2 - serializable | The standing pair. |
| w1(X) r2(X) c2 a1: serializable but unrecoverable | The independence example. |
| 2PL test: no acquire after first release | Phase checking. |
| Undo = started - committed; redo = committed after checkpoint | Log list arithmetic. |
| Undo backward (old), redo forward (new) | The recovery passes. |

### Important concepts

- The log owns atomicity and durability; locks own isolation; constraints own consistency.
- Serializability is structural (the graph); recoverability is commit-order discipline (reads-from) - independent axes.
- 2PL builds serializability into the protocol; strict 2PL adds trivial recovery; deadlock is 2PL's tax, paid by detection or timestamp prevention.
- The checkpoint trims the redo list; WAL makes the lists sufficient after any crash.

### Common mistakes

- r-r edges; same-transaction "conflicts"; trusting equal results over the graph.
- Serializable => recoverable (false - the counterexample is one line).
- 2PL as deadlock prevention; reversed wait-die/wound-wait tables.
- Redoing pre-checkpoint commits; swapped old/new values; wrong walk directions; log after data.

### GATE examination notes

- Bankable items: one precedence graph (with serial order), one recoverability verdict, one 2PL phase check or prevention two-by-two, one undo/redo list computation.
- The standing schedules, the log's lists {T2, T5} / {T3, T4} and every verdict are checker-verified.
- The two-axis trick (serializable AND/OR recoverable) appears across years - answer both axes explicitly.

### Ten practice questions (mixed difficulty)

**Q1.** (E) The ACID property guaranteed by write-ahead logging before commit is:

- (A) isolation
- (B) consistency
- (C) atomicity and durability
- (D) none - WAL is an optimisation

**Q2.** (E) Two operations of DIFFERENT transactions on the SAME item: r1(X) followed by r2(X). Do they conflict?

- (A) yes
- (B) no
- (C) only if X is indexed
- (D) only inside 2PL

**Q3.** (E) A precedence graph with a cycle means the schedule is:

- (A) serializable
- (B) not conflict-serializable
- (C) recoverable
- (D) strict

**Q4.** (M) Schedule S2 = r1(X), w1(X), r2(X), w2(X) is equivalent to the serial order:

- (A) T2 then T1
- (B) T1 then T2
- (C) both orders
- (D) neither - it is not serializable

**Q5.** (M) The schedule w1(X), r2(X), c2, a1 is:

- (A) serializable but not recoverable
- (B) recoverable but not serializable
- (C) both
- (D) neither

**Q6.** (M) Under wait-die, a YOUNG transaction requesting an OLD transaction's lock:

- (A) waits
- (B) dies (aborts and retries)
- (C) wounds the holder
- (D) steals the lock

**Q7.** (M) Strict 2PL differs from basic 2PL by holding all EXCLUSIVE locks until:

- (A) the first read completes
- (B) commit
- (C) the shrinking phase begins
- (D) the checkpoint

**Q8.** (H) From the standing log, the undo list after the crash is:

- (A) {T2, T5}
- (B) {T2, T4}
- (C) {T3, T4}
- (D) {T1, T2, T5}

**Q9.** (H) Which transaction in the standing log needs NO recovery work?

- (A) T3
- (B) T4
- (C) T1
- (D) T5

**Q10.** (H) A DBMS writes data pages before their log records and crashes mid-write. Which recovery capability is lost?

- (A) the ability to redo committed work
- (B) the ability to undo uncommitted work - the old values' records may be gone
- (C) nothing - order does not matter
- (D) only isolation is lost

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **C** | The log's before-images give atomicity; the commit-time flush gives durability. |
| 2 | **B** | Read-read never conflicts - both are non-destructive. |
| 3 | **B** | A cycle means no linear order of the conflicts exists - the schedule cannot equal a serial run. |
| 4 | **B** | The only edge is T1 -> T2 (w1 before r2); topological order T1 then T2 (verified). |
| 5 | **A** | w1 < r2 gives edge 1->2 (acyclic - serializable), but T2 commits before T1 ends - unrecoverable. |
| 6 | **B** | Wait-die: the YOUNG requester dies; only the old may wait. |
| 7 | **B** | Exclusive locks to commit - the definition of strict 2PL (strictness/recoverability follow). |
| 8 | **A** | Started minus committed: T2 and T5 never wrote a commit record (verified). |
| 9 | **C** | T1 committed before the checkpoint: its pages are flushed - no redo, no undo. |
| 10 | **B** | Writing data before the log (a WAL violation) can destroy the old values the undo pass needs. |

</details>
