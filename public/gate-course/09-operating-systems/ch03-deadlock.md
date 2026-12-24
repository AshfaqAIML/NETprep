# Chapter 3 - Deadlock

> Subject: Operating Systems (Section 8 of the CS paper)
> Place in the textbook: Operating Systems Volume, Chapter 3 of 6
> Covers the official topic: deadlock - characterisation, prevention, avoidance and detection
> Prepared: 16 December 2026

A deadlock is a waiting that never ends: a circle of processes, each holding a resource the next one needs. This chapter builds the disease in four conditions, kills it by attack (prevention), keeps it at arm's length (avoidance - the Banker's algorithm, traced completely on the classic five-process system), or lets it happen and hunts it (detection and recovery).

How this chapter works: five lessons. The four conditions and the resource-allocation graph first - why a cycle is sometimes enough and sometimes not. Then prevention: one countermeasure per condition. Then avoidance: safe states and the Banker's algorithm with the full Need matrix, the canonical safe sequence, and the grant/deny of two sample requests (all verified). Then detection: the algorithm that finds the deadlocked set, traced with and without one extra request. And finally recovery and the ostrich.

Prerequisites: Chapter 2's hold-and-wait vocabulary. Every matrix, safe sequence and verdict in this chapter was re-computed by the project's checker before printing.

## Section 3.1 - Four Conditions and the Resource-Allocation Graph

Deadlock needs four conditions at once - mutual exclusion, hold-and-wait, no preemption, circular wait - and the resource-allocation graph (RAG) draws them: if the four hold, look for the cycle.

**What it means:** mutual exclusion: the resource cannot be shared (one printer, one lock). Hold-and-wait: a process holds resources while waiting for more. No preemption: the resource cannot be forcibly taken. Circular wait: P1 waits on P2, P2 on P3, ..., Pn on P1 - the circle. All four are NECESSARY; together (with the usual assumptions of one-shot requests and no outside rescuers) they are sufficient. The RAG: processes as circles, resources as squares, request edges P -> R and assignment edges R -> P. In SINGLE-INSTANCE resources, a cycle is exactly deadlock; with MULTIPLE instances, a cycle is necessary but not sufficient - extra instances may let the circle unwind.

**Why it is needed:** the four conditions are four one-mark definitions, and the cycle-iff-deadlock theorem for single instances is the graph question the exam keeps asking.

**How it works:** (1) Read the RAG: an assignment edge into a process means it HOLDS; a request edge out means it WAITS. (2) Cycle hunt: for single-instance resources, find the cycle, declare deadlock; for multi-instance, apply the detection algorithm of Section 3.4. (3) The conditions are attacked one by one in prevention (next section) - so each must be nameable in one clause.

**The conditions card:**

```text
THE FOUR (Coffman
 CONDITIONS)
  MUTUAL EXCLUSION
    the resource is
    unshareable
  HOLD-AND-WAIT
    holding some,
    waiting for more
  NO PREEMPTION
    cannot be taken
    by force
  CIRCULAR WAIT
    P1 -> P2 -> ...
    -> Pn -> P1

  necessary;
  jointly
  sufficient.

THE RAG
  circles: processes
  squares: resources
  P -> R: request
    (waiting)
  R -> P: assignment
    (holding)

CYCLE vs DEADLOCK
  single instance
  per resource:
    cycle <-->
    deadlock
  multiple
  instances:
    cycle necessary,
    NOT sufficient
    (unwinding may
     remain)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Coffman conditions** | The four necessary conditions (ME, hold-and-wait, no preemption, circular wait). |
| **RAG** | Process/resource graph: request edges out, assignment edges in. |
| **Cycle theorem (single instance)** | Cycle = deadlock, exactly. |

**Simple example:** logic first - a "can this deadlock?" question checks the four conditions, then hunts the cycle; a "is this cycle a deadlock?" question checks instance counts.

**The RAG drill:**

```text
P1 holds R1,
 waits R2
P2 holds R2,
 waits R1
 -> 2-cycle, single
    instances ->
    DEADLOCK

three printers
 (R2 has 3
  instances):
P1, P2, P3 each
 hold one and wait
 for a second
 -> a cycle forms,
 but P4 may free
 one -> NO
 deadlock yet
 -> detection
    algorithm
    decides.
```

- Starvation is NOT deadlock: someone runs; a deadlocked circle runs nothing.
- The four conditions in the exam arrive as scenario sentences - map each to its name.
- Multi-instance cycles are why Section 3.4's algorithm exists.

**Solved example - reading the graph:** worked slowly, step by step.

1. Question: P1 requests R (R's 2 instances: one assigned to P2); P2 requests S (S's 1 instance, assigned to P1). Is the system deadlocked?
2. Edges: P1 -> R, R -> P2, P2 -> S, S -> P1 - a cycle through P1, P2.
3. Instances: R has 2, one free; S has 1, held by P1.
4. P1's request can be granted from R's free instance - the cycle unwinds; P1 completes and releases S to P2.
5. Final answer: cycle but no deadlock - the free instance breaks the sufficiency (the detection algorithm formalises exactly this reasoning).

**GATE-level points:** what the exam does with this topic.

- Condition-identification items: sentences to condition names.
- Cycle items: single-instance verdicts; multi-instance non-verdicts.
- Graph items: read requests/assignments; count the components.

**Common mistakes:** avoid these and half the wrong options die.

- Declaring every cycle a deadlock - only single-instance cycles are exact.
- Forgetting that all four conditions are needed - three alone never deadlock.
- Mixing assignment direction (resource TO process) with request direction.

> **Quick revision:***Four conditions: mutual exclusion, hold-and-wait, no preemption, circular wait - necessary, jointly sufficient. RAG: request P->R, assignment R->P. Single instance: cycle = deadlock. Multiple: cycle necessary, not sufficient. Starvation != deadlock.*

## Section 3.2 - Prevention: Attack Each Condition

Deadlock cannot form if any ONE condition dies: make resources shareable (kill ME), request everything at once (kill hold-and-wait), allow taking (kill no-preemption), or impose a global order (kill circular wait).

**What it means:** attack mutual exclusion: spooling - the printer becomes a shareable queue (but locks cannot be spooled). Attack hold-and-wait: request ALL resources in one shot at the start - the process either gets everything or waits holding nothing. Attack no-preemption: on a blocked request, take the process's resources away and restart it (works for CPU, memory - not for printers). Attack circular wait: impose a global ordering (all processes request resources only in increasing order) - a cycle needs an edge pointing "backward", which the order forbids.

**Why it is needed:** "which condition does mechanism X attack" is a recurring one-liner, and the ordering strategy is the practical answer (lock hierarchies in real code).

**How it works:** (1) The shareability test: can the resource be spooled or virtualised? Printers and files yes; a database row lock no - ME is not always attackable. (2) The one-shot rule costs throughput: a process holding a tape drive it will not use for an hour blocks others. (3) Preemption by restart is safe for preemptable state (registers, memory pages) and unsafe for devices mid-operation. (4) The ordering rule: number every resource type; every process must request in increasing order - the cheapest, most-used prevention.

**The prevention card:**

```text
ATTACK MAP
  kill ME: spool
    (printers,
    files) - not
    possible for
    locks
  kill HOLD-AND-
    WAIT: all-or-
    nothing requests
    at start
  kill NO-PREEMP:
    take resources
    from blocked
    processes
    (restart)
  kill CIRCULAR
    WAIT: global
    ordering -
    request only in
    increasing
    resource order

THE PRICES
  spooling: only
    virtualisable
    resources
  one-shot: poor
    utilization,
    starvation of
    big-need
    processes
  preemption:
    rolls back work
  ordering: the
    programmer's
    discipline -
    the one that
    ships
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Spooling** | Making an unshareable device shareable via a queue. |
| **One-shot request** | All resources up front - kills hold-and-wait. |
| **Resource ordering** | The global increasing-request rule - kills circular wait. |

**Simple example:** logic first - a prevention question names a mechanism; the answer names the killed condition.

**The attack drill:**

```text
"a process must
 request all its
 resources before
 starting"
  -> kills
     hold-and-wait

"all mutexes are
 numbered and
 always taken in
 increasing order"
  -> kills
     circular wait

"the O/S takes a
 blocked process's
 memory and gives
 it elsewhere"
  -> kills
     no-preemption

  the exam's
  mechanism-to-
  condition map
  has exactly
  these four
  rows.
```

- The ordering rule is the only prevention with no efficiency horror - and it is the one real codebases use (document your lock hierarchy).
- One-shot requesting can starve: a process needing many popular resources may wait forever while two-need processes interleave - prevention bought with starvation.
- ME is unattackable for inherently exclusive resources - the row that explains why prevention cannot be universal.

**Solved example - proving the order kills the circle:** worked slowly, step by step.

1. Question: why does increasing-order requesting make circular wait impossible?
2. Suppose a cycle P1 -> P2 -> ... -> Pn -> P1 exists, each edge meaning "waits for a resource the next holds".
3. Write the resource numbers along the cycle: each process holds r_i and waits for r_i+1 with r_i+1 > r_i (the order rule).
4. Around the circle: r_1 < r_2 < ... < r_n < r_1 - a contradiction.
5. Final answer: the order forbids the "backward edge" every cycle needs - prevention by contradiction (no numbers needed; the checker's Chapter 2 philosophers fix is this rule in disguise).

**GATE-level points:** what the exam does with this topic.

- Mapping items: mechanism -> condition killed.
- Trade-off items: one-shot's utilization cost; ordering's discipline.
- Applicability items: which resources can be spooled/preempted.

**Common mistakes:** avoid these and half the wrong options die.

- Believing prevention is free - every attack has a listed price.
- Forgetting that ME is sometimes unattackable (locks).
- Reversing the ordering rule (decreasing requests) - the backward edge is the circle's oxygen.

> **Quick revision:***Kill one condition, kill deadlock: spool (ME), all-at-once (hold-and-wait), take-away (no-preemption), global order (circular wait). Ordering is the practical one. One-shot starves; ME is sometimes forever.*

## Section 3.3 - Avoidance: Safe States and the Banker's Algorithm

Instead of forbidding requests, judge them: grant only if the system can still order every remaining process to completion - the Banker's algorithm, with Need = Max - Allocation as its lens, traced here on the classic five-process system.

**What it means:** a state is SAFE if an order exists in which every process can run to completion with its Maximum demand (each finishing process returns its resources to the pool); UNSAFE states are not yet deadlock - they merely permit a doomed order. The Banker's algorithm: on a request, pretend-grant it; compute Need; run the safety algorithm: repeatedly find a process whose Need fits Available, add its Allocation back, mark it finished; if all finish, the sequence found is a safe sequence - grant; if stuck, deny (the system would be unsafe).

**Why it is needed:** the full Banker's trace is the biggest numerical item of the chapter - the Need matrix, the canonical sequence, and the grant/deny verdicts on two famous requests are all verified by the checker.

**How it works:** (1) The standing system (the classic): five processes, three resources; Allocation and Max as in the card; Available = (3,3,2). (2) Need = Max - Allocation (verified): P0 (7,4,3), P1 (1,2,2), P2 (6,0,0), P3 (0,1,1), P4 (4,3,1). (3) The safety pass: P1 fits ((1,2,2) <= (3,3,2)) -> Available grows by P1's Allocation (2,0,0) to (5,3,2); P3 fits -> (7,4,3); P4 fits -> (7,4,5); P0 fits -> (7,5,5); P2 fits -> (10,5,7). The canonical safe sequence: P1, P3, P4, P0, P2 (verified). (4) Requests: P1 asks (1,0,2): fits Available, pretend-grant leaves a safe system - GRANT (verified). P4 asks (3,3,0): it fits Available (3,3,2), but the pretend-granted state has no runnable process - UNSAFE - DENY (verified).

**The Banker's card (all values machine-verified):**

```text
THE STANDING SYSTEM
         Allocation   Max        Need
  P0     0 1 0        7 5 3      7 4 3
  P1     2 0 0        3 2 2      1 2 2
  P2     3 0 2        9 0 2      6 0 0
  P3     2 1 1        2 2 2      0 1 1
  P4     0 0 2        4 3 3      4 3 1
  Available: (3, 3, 2)

SAFETY PASS
  P1 (1,2,2) fits
    (3,3,2) -> Avail
    (5,3,2)
  P3 (0,1,1) fits ->
    (7,4,3)
  P4 (4,3,1) fits ->
    (7,4,5)
  P0 (7,4,3) fits ->
    (7,5,5)
  P2 (6,0,0) fits ->
    (10,5,7)
  CANONICAL SAFE
  SEQUENCE:
    P1, P3, P4,
    P0, P2
  (P0 first FAILS:
   (7,4,3) >
   (3,3,2))

TWO REQUESTS
  P1 asks (1,0,2):
    grant -> still
    safe -> GRANT
  P4 asks (3,3,0):
    fits Available
    BUT pretend-grant
    leaves nothing
    runnable ->
    UNSAFE -> DENY
  (both verdicts
   verified)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Safe state** | Some completion order exists for all processes at their Maxima. |
| **Need matrix** | Max - Allocation: the worst-case remaining demand. |
| **Safety algorithm** | The find-a-fitting-process loop that certifies safety. |

**Simple example:** logic first - a Banker's item is the loop: scan for a process whose Need fits Available, add back its Allocation, repeat; denial means the loop stalls with processes unfinished.

**The safety drill:**

```text
start Available
 (3,3,2):
 try P0: Need
 (7,4,3)? 7 > 3 -
 NO
 try P1: (1,2,2)?
 1<=3 2<=3 2<=2 -
 YES -> Avail
 (3,3,2)+(2,0,0)
 = (5,3,2)
 ...
 the trick: after
 each finish, the
 finished one's
 FULL allocation
 returns.

  safe = at least
  one order;
  the exam's
  sequence must
  be verified
  stepwise, not
  asserted.
```

- Unsafe is not deadlock: it is the LOSS OF GUARANTEE - the exam's most repeated subtlety.
- The Banker's pessimism: Need is Max-based, so processes that never reach their Maxima leave the system cautious - the price of avoidance.
- A safe sequence is rarely unique (the greedy order P1, P3, P0, P2, P4 also works - verified); any valid one earns the marks.

**Solved example - the two requests, judged:** worked slowly, step by step.

1. Question: from the standing state, judge P1's request (1,0,2) and P4's request (3,3,0).
2. P1: (1,0,2) <= Available (3,3,2) -> pretend-grant: Available (2,3,0), P1 Allocation (3,0,2), Need (0,2,0).
3. Safety: P1 fits ((0,2,0) <= (2,3,0)) -> Available (5,3,2); the rest unwinds as before - SAFE -> GRANT.
4. P4: (3,3,0) <= (3,3,2) -> pretend-grant: Available (0,0,2), P4 Need (1,0,1).
5. Safety: P1's (1,2,2) does not fit (1 > 0); P3's (0,1,1) does not fit (1 > 0); P4's (1,0,1) does not fit (1 > 0); P0 and P2 far worse - NO process runs: UNSAFE -> DENY (both verdicts checker-verified).

**GATE-level points:** what the exam does with this topic.

- Need-matrix items: compute Need from Max and Allocation.
- Safety items: find a safe sequence (or prove none) - the canonical P1, P3, P4, P0, P2.
- Request items: grant/deny with the pretend-grant discipline.
- Concept items: unsafe != deadlocked; avoidance needs declared Maxima.

**Common mistakes:** avoid these and half the wrong options die.

- Using Allocation instead of Need in the safety test.
- Forgetting to ADD BACK the full Allocation after a process finishes (the pool grows).
- Denying requests that exceed Available as "unsafe" - that is a different rejection (cannot grant now) than unsafe (grantable but doomed).
- Declaring deadlock at an unsafe state.

> **Quick revision:***Safe state: an order exists. Banker's: Need = Max - Alloc; loop: fit -> finish -> add back Allocation. Standing: Available (3,3,2); sequence P1, P3, P4, P0, P2 (P0 can't start). P1 (1,0,2): GRANT; P4 (3,3,0): fits but UNSAFE -> DENY. Unsafe != deadlock.*

## Section 3.4 - Detection: Finding the Deadlocked Set

If you let requests flow, you must sweep for circles - the detection algorithm is the safety loop with actual requests in place of Maxima: whoever cannot finish, in ANY order, is deadlocked.

**What it means:** detection uses the REQUEST matrix (what processes are asking NOW, not their worst-case Need): mark each process that can be granted its requests from Available; when a process is marked, release its Allocation back; repeat. The unmarked remainder at fixpoint is the deadlocked set. If the set is empty, the system merely has waiting, not deadlock.

**Why it is needed:** "which processes are deadlocked" is a standing trace item - the classic example (five processes, requests, Available (0,0,0)) is verified twice: with P2 requesting (0,0,0): NO deadlock; the moment P2 requests (0,0,1): {P1, P2, P3, P4} are deadlocked (P0 escaped by finishing first).

**How it works:** (1) The classic detection system: same Allocation as the Banker's example, Available (0,0,0), requests: P0 (0,0,0), P1 (2,0,0), P2 (0,0,0), P3 (1,0,0), P4 (0,0,2). (2) Sweep: P0 requests nothing -> marked, releases (0,1,0); P2 requests nothing -> marked, releases (3,0,2); P1's (2,0,0) now fits -> marked, releases (2,0,0); P3, P4 follow -> all finish: no deadlock (verified). (3) The variant: P2 requests (0,0,1): after P0 finishes, Available is (0,1,0) - P2's request misses (0 needed... 1 > 0 in C), P1 misses (2 > 0), P3 misses (1 > 0), P4 misses (2 > 0) - no one else can run: deadlocked set {P1, P2, P3, P4} (verified). (4) P0 escaped because it asked for nothing and finished BEFORE the requests bit.

**The detection card (verdicts machine-verified):**

```text
DETECTION ALGORITHM
  inputs: Alloc,
          Request,
          Available
  mark: process whose
    Request <=
    Available
    (and those with
     zero requests
     immediately)
  on marking:
    Available +=
    its Allocation
  repeat to
  fixpoint.
  UNMARKED at the
  end = deadlocked.

THE CLASSIC TRACE
  Request:
   P0 (0,0,0)
   P1 (2,0,0)
   P2 (0,0,0)
   P3 (1,0,0)
   P4 (0,0,2)
  Available (0,0,0)
  -> P0, P2 finish
     first (zero
     requests),
     releasing
     enough: P1,
     P3, P4 follow
  -> NO deadlock
     (verified)

THE ONE-UNIT VARIANT
  P2 requests
   (0,0,1)
  -> after P0:
     Available
     (0,1,0)
  -> nobody's
     request fits
  -> deadlocked:
     P1, P2, P3, P4
     (P0 escaped)
     (verified)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Detection algorithm** | Safety loop with actual Request (not Need); unmarked = deadlocked. |
| **Request matrix** | What each process is asking right now. |

**Simple example:** logic first - detection is a fixpoint sweep: mark what fits, grow the pool, repeat; whoever never fits is stuck.

**The sweep drill:**

```text
Available (0,0,0):
 pass 1: zero-request
  processes mark
  immediately
 pass 2: with their
  allocations
  returned, larger
  requests fit
 ...
 fixpoint: the
  unmarked set is
  the answer.

  the difference
  from Banker's:
  Request (now)
  vs Need (worst
  case) - the
  same loop,
  different lens.
```

- Zero-request processes always finish first - scan for them before anything else.
- Detection asks "is anyone stuck NOW"; avoidance asked "could anyone EVER get stuck" - the same machinery, different input.
- After a detection find, recovery (next section) picks victims; detection itself only reports.

**Solved example - the one-unit variant, traced:** worked slowly, step by step.

1. Question: in the classic detection system, P2 requests one more unit of C. Find the deadlocked set.
2. Available (0,0,0); P0 requests nothing -> marked, releases (0,1,0): Available (0,1,0).
3. P2 requests (0,0,1): C needed 1 > 0 - cannot mark. P1 (2,0,0): A needed 2 > 0 - no. P3 (1,0,0): 1 > 0 - no. P4 (0,0,2): 2 > 0 - no.
4. Fixpoint: marked = {P0} only.
5. Final answer: deadlocked set {P1, P2, P3, P4} (verified) - P0 escaped by finishing before the crunch.

**GATE-level points:** what the exam does with this topic.

- Sweep items: compute the deadlocked set from Alloc/Request/Available.
- Variant items: one request changed, re-derive the set - the one-unit C is the classic.
- Contrast items: Request vs Need; detection vs avoidance.

**Common mistakes:** avoid these and half the wrong options die.

- Using Need in detection (that is avoidance) - the lens swap is the whole difference.
- Forgetting zero-request processes mark instantly.
- Declaring the marked set deadlocked - it is the UNmarked remainder.

> **Quick revision:***Detection = safety loop over Request, not Need; unmarked at fixpoint = deadlocked. Classic: Available (0,0,0), zero-request P0/P2 start; all finish -> none deadlocked. With P2 asking +1 C: only P0 finishes -> deadlocked {P1, P2, P3, P4} (verified).*

## Section 3.5 - Recovery and the Ostrich

Finding a deadlock is half the job; breaking it costs work: kill processes or take resources - and most general-purpose systems simply refuse to play.

**What it means:** recovery options: process termination - kill all deadlocked processes at once (expensive) or one at a time (re-run detection after each victim) until the circle breaks; resource preemption - take resources from victims and give them to waiters, requiring the victims to roll back to a safe checkpoint (victim selection: priorities, progress, resource holdings). The prices: lost work, possible starvation of always-chosen victims. The ostrich algorithm: do nothing - if deadlocks are rare (a few times a year), the operator reboots; Linux and Windows take this position for most resources because prevention/avoidance cost more than the disease.

**Why it is needed:** "which recovery is cheapest" and "what does the ostrich do" are one-line items - and the economics justifies the whole chapter's position in real systems.

**How it works:** (1) Termination: the all-at-once variant wastes everything; the iterative variant wastes a minimum but re-runs detection per kill. (2) Preemption needs checkpoints: a victim must restart from a rollback point - only safe where the work is idempotent. (3) Starvation guard: never pick the same victim twice - fold age into the selection. (4) The ostrich trade: correctness against cost - deadlock frequency x damage must exceed prevention's tax to justify the machinery.

**The recovery card:**

```text
RECOVERY MENU
  TERMINATION
    kill all: one
      sweep, all
      work lost
    kill one,
      re-detect,
      repeat:
      minimal
      victims
  PREEMPTION
    take from a
    victim, give
    to a waiter
    -> victim rolls
       back to a
       checkpoint
    -> needs
       rollbackable
       work

VICTIM SELECTION
  lowest priority,
  least progress,
  fewest resources
  held... and AGE
  (never starve
  the same
  process twice)

THE OSTRICH
  do nothing;
  reboot on
  detection.
  chosen when:
   deadlock
   frequency is
   low AND damage
   is small
  -> Linux/
     Windows for
     most
     resources.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Victim selection** | The cost-ranked choice of whom to kill or preempt. |
| **Rollback** | Restarting a victim from a checkpoint so preemption is safe. |
| **Ostrich algorithm** | Ignore deadlock; reboot when it bites - the economic choice. |

**Simple example:** logic first - a "what should the system do" item balances the four costs: detection frequency, victim work, prevention tax, damage.

**The economics drill:**

```text
"embedded heart-
 control with
 hard deadlines"
  -> prevention/
     avoidance -
  correctness
  beats cost

"a batch server
 deadlocking once
 a year"
  -> ostrich +
  operator restart

"a database
 server"
  -> detection +
  victim aborts
  (transactions
  roll back
  cheaply)

  the exam's
  "why not always
  Banker's?" ->
  declared maxima
  + pessimism
  tax.
```

- Database systems detect and abort transactions - the rollback IS the checkpoint, making preemption cheap there.
- The ostrich is a decision, not a bug: with rare deadlock and cheap reboots, the tax of avoidance never pays.
- Victim selection always includes age or the same process starves - the bounded-waiting requirement, back for revenge.

**Solved example - choosing the policy:** worked slowly, step by step.

1. Question: a general web server deadlocks once per quarter (operator restart, 10 minutes lost); a spacecraft controller cannot restart at all. Choose policies.
2. Web server: prevention machinery would tax every request; the quarterly cost is 10 minutes - the ostrich wins.
3. Spacecraft: restart is impossible; deadlock is fatal - prevention (ordering) or avoidance must be built in.
4. The deciding axes: failure cost, restart availability, deadlock frequency.
5. Final answer: ostrich for the server; ordering-based prevention for the controller - the same four-condition theory, two different economies.

**GATE-level points:** what the exam does with this topic.

- Policy-choice items: which recovery under which constraints.
- Cost items: kill-all versus iterative killing.
- Ostrich items: what it is, and when it is rational.

**Common mistakes:** avoid these and half the wrong options die.

- Believing the ostrich is negligence - it is priced neglect.
- Rolling back a victim to nowhere - preemption needs a checkpoint discipline.
- Starving victims by age-blind selection.

> **Quick revision:***Recovery: kill all (simple, wasteful) or one-by-one (minimal, re-detect); preempt + rollback (needs checkpoints). Victims: priority/progress/age. Ostrich: ignore rare deadlocks, reboot - rational when damage < prevention tax.*

## Chapter 3 Summary and Revision

### Important definitions

| Term | Meaning |
| --- | --- |
| Coffman conditions | ME, hold-and-wait, no preemption, circular wait - necessary, jointly sufficient. |
| RAG | Requests out, assignments in; single-instance cycle = deadlock. |
| Prevention | Spool / all-at-once / preempt / global order - one condition each. |
| Safe state | A completion order exists at declared Maxima; unsafe != deadlocked. |
| Need = Max - Allocation | The avoidance lens. |
| Safety algorithm | Fit -> finish -> return Allocation; the sequence certifies safety. |
| Detection | The safety loop over actual Requests; unmarked = deadlocked. |
| Recovery / ostrich | Kill or preempt with rollback / ignore rare deadlocks economically. |

### Important formulas and rules

| Rule | Use |
| --- | --- |
| Need = Max - Allocation | The standing Need matrix: (7,4,3), (1,2,2), (6,0,0), (0,1,1), (4,3,1). |
| Safety loop | Canonical sequence P1, P3, P4, P0, P2 from Available (3,3,2). |
| Grant/deny discipline | P1 (1,0,2) -> grant; P4 (3,3,0) -> fits but unsafe -> deny. |
| Detection sweep | Zero-request first; classic: none deadlocked; +1 C: {P1, P2, P3, P4}. |
| Ordering contradiction | r1 < r2 < ... < r1 is impossible - circles die. |

### Important concepts

- Four conditions in, cycle hunt next; instance counts decide what a cycle means.
- Prevention trades utilization for certainty; ordering is the shippable one.
- Avoidance: pretend-grant, then prove an order; denial means loss of guarantee, not deadlock.
- Detection swaps Need for Request and reports the unmarked; recovery pays with work.
- The ostrich prices deadlock against the tax of avoiding it.

### Common mistakes

- Cycles declared fatal with multi-instance resources.
- One-shot requesting called free; ME called always attackable.
- Allocation used where Need belongs; released Allocation forgotten.
- Unsafe called deadlock; marked (not unmarked) sets called deadlocked.
- Ostrich called a bug; victims starved by age-blind selection.

### GATE examination notes

- Bankable items: the Need matrix, the safe sequence (stepwise-verified), one grant/deny verdict, one detection sweep, one prevention mapping.
- The standing system's every matrix, sequence and verdict is checker-verified - including the P0-cannot-start fact.
- Unsafe-versus-deadlocked appears every year in some form - answer it explicitly.

### Ten practice questions (mixed difficulty)

**Q1.** (E) Which condition makes a cycle of waiting processes sufficient for deadlock by itself?

- (A) hold-and-wait
- (B) single instance per resource type
- (C) multiple instances
- (D) preemption allowed

**Q2.** (E) Spooling the printer as a shareable queue attacks which condition?

- (A) mutual exclusion
- (B) hold-and-wait
- (C) no preemption
- (D) circular wait

**Q3.** (E) In the standing Banker's system, Need of P3 is:

- (A) (2,2,2)
- (B) (0,1,1)
- (C) (4,3,3)
- (D) (2,1,1)

**Q4.** (M) A safe state is one in which:

- (A) no process is waiting
- (B) all processes have finished
- (C) some order of completion exists for all processes at their declared Maxima
- (D) deadlock is impossible ever again

**Q5.** (M) In the standing system with Available (3,3,2), which process can the safety algorithm mark FIRST?

- (A) P0
- (B) P1
- (C) P2
- (D) P4

**Q6.** (M) P4 requests (3,3,0) in the standing system. The request:

- (A) exceeds Available and is refused immediately
- (B) fits Available but leaves an unsafe state, so it is denied
- (C) is granted
- (D) causes immediate deadlock

**Q7.** (M) The detection algorithm differs from the safety algorithm by using:

- (A) Need instead of Allocation
- (B) Request instead of Need
- (C) Max instead of Request
- (D) Available instead of Allocation

**Q8.** (H) In the classic detection system (Available (0,0,0); requests P0 (0,0,0), P1 (2,0,0), P2 (0,0,1), P3 (1,0,0), P4 (0,0,2)), the deadlocked set is:

- (A) none
- (B) {P0, P1, P2, P3, P4}
- (C) {P1, P2, P3, P4}
- (D) {P1, P3, P4}

**Q9.** (H) The global resource-ordering rule prevents deadlock because:

- (A) it converts all resources into spoolable ones
- (B) a cycle would need a request that violates the increasing order
- (C) it preempts all blocked processes
- (D) it forces all requests to be one-shot

**Q10.** (H) The ostrich algorithm is rational when:

- (A) deadlocks are frequent and cheap to fix
- (B) deadlocks are rare and the cost of prevention exceeds the damage
- (C) the system cannot be restarted
- (D) resources are all preemptable

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | Single instance per resource type: cycle iff deadlock (multi-instance cycles can unwind). |
| 2 | **A** | Spooling makes the device shareable - mutual exclusion dies first. |
| 3 | **B** | Max (2,2,2) - Allocation (2,1,1) = (0,1,1) (verified). |
| 4 | **C** | Safety = existence of a completion order at declared Maxima - not the absence of waiting. |
| 5 | **B** | P1's Need (1,2,2) fits (3,3,2); P0's (7,4,3) does not. |
| 6 | **B** | (3,3,0) <= (3,3,2), but the pretend-granted state has no runnable process - unsafe, denied (verified). |
| 7 | **B** | Detection judges actual requests; avoidance judged worst-case Need. |
| 8 | **C** | P0 (zero request) finishes; nobody else's request fits - {P1, P2, P3, P4} are deadlocked (verified). |
| 9 | **B** | A cycle would need a "backward" request - the increasing order forbids it (the contradiction r1 < ... < r1). |
| 10 | **B** | Priced neglect: rare deadlock + cheap damage + costly prevention machinery = ignore and reboot. |

</details>
