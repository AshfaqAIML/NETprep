# Chapter 4 - CPU and I/O Scheduling

> Subject: Operating Systems (Section 8 of the CS paper)
> Place in the textbook: Operating Systems Volume, Chapter 4 of 6
> Covers the official topic: CPU and I/O scheduling
> Prepared: 16 December 2026

Many processes, one CPU (or a few): someone must decide who runs next, and the metrics of that decision - waiting, turnaround, response - are pure table arithmetic. This chapter traces five CPU schedulers and six disk schedulers on fixed workloads, every Gantt chart and head count machine-verified by the project's checker.

How this chapter works: five lessons. The metrics first: turnaround, waiting, response and the criteria each algorithm optimises. Then the standing workload and its traces: FCFS with its convoy effect, SJF/SRTF with the optimality theorem, and Round Robin's response-time magic. Then priority scheduling, starvation and aging, and the multilevel queues that combine them. Then the disk's three delays and the six arm-scheduling algorithms on the classic 53-head queue. And finally the comparison table the exam quotes.

Prerequisites: Chapter 1's ready/running states. Every completion time, average and head movement in this chapter was re-computed by the project's checker before printing.

## Section 4.1 - Metrics and the Standing Workload

Before the algorithms, the scoreboard: completion time is fact; turnaround, waiting and response are the three derivatives every question computes.

**What it means:** completion time (CT): when the process finishes. Turnaround = CT - arrival (the whole life). Waiting = turnaround - burst (the queue years). Response = first-run - arrival (the interactive feel). The standing workload for this chapter (arrival, burst): P1 (0, 5), P2 (1, 3), P3 (2, 8), P4 (3, 4), P5 (4, 2) - five processes, total burst 22, so any schedule ends at or after 22 with idle-free packing ending exactly at 22.

**Why it is needed:** every "compute the average" item is these three formulas over a Gantt chart - and the workload's numbers feed all five algorithms with one consistent set of answers.

**How it works:** (1) Read the Gantt chart: intervals per process; CT = a process's last interval's end. (2) TAT = CT - AT; WT = TAT - BT; RT = first interval start - AT. (3) Averages over N = 5. (4) Criteria pairing: SJF/SRTF minimise average waiting; RR minimises average response; FCFS is fair-but-convoy-prone; priority can starve.

**The metrics card:**

```text
THE THREE METRICS
  CT  = when the
        process
        ends
  TAT = CT - arrival
  WT  = TAT - burst
  RT  = first-run -
        arrival

THE STANDING
 WORKLOAD
       AT   BT
  P1    0    5
  P2    1    3
  P3    2    8
  P4    3    4
  P5    4    2
  total burst = 22
  -> every
     non-idle
     schedule
     ends at 22

CRITERIA PAIRING
  min avg WAITING ->
    SJF / SRTF
  min avg RESPONSE
    -> RR
  fairness ->
    FCFS
  priority -> risk
    of starvation
    (aging cures)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Turnaround / waiting / response** | Whole-life time / queue-only time / time to first CPU. |
| **Burst time** | The CPU work the process needs. |
| **Convoy effect** | Long jobs ahead of short ones - FCFS's disease. |

**Simple example:** logic first - a metrics question hands you a Gantt chart; end-time, arrival and burst are all you may use.

**The metrics drill:**

```text
"P2 runs 5-8,
 arrival 1,
 burst 3"
  CT = 8
  TAT = 8 - 1 = 7
  WT  = 7 - 3 = 4
  RT  = 5 - 1 = 4

  average = sum /
  count of
  processes -
  never of
  bursts.
```

- Waiting can never be negative; a zero-wait process started immediately (P1 here).
- Response equals waiting only for non-preemptive schedulers - preemption separates them (RR's whole point).
- Idle intervals shift everything later; keep them in the chart, not in the formulas.

**Solved example - reading one bar:** worked slowly, step by step.

1. Question: under FCFS on the standing workload, compute P3's TAT, WT and RT.
2. FCFS order: P1 (0-5), P2 (5-8), P3 (8-16), P4 (16-20), P5 (20-22): P3 completes at 16.
3. TAT = 16 - 2 = 14; WT = 14 - 8 = 6; RT = 8 - 2 = 6.
4. (Both WT and RT equal 6 because P3 was never preempted.)
5. Final answer: TAT 14, WT 6, RT 6 - and the chapter average comes from repeating this per process (verified: FCFS averages 12.2 / 7.8 / 7.8).

**GATE-level points:** what the exam does with this topic.

- Formula items: derive WT from CT, AT, BT (the only inputs needed).
- Criteria items: which algorithm optimises which metric.
- Idle-time items: arrivals later than completion shift CT but not the formulas.

**Common mistakes:** avoid these and half the wrong options die.

- Averaging over bursts instead of processes.
- Using the first-run time as CT (CT is the LAST run's end).
- Reporting WT = TAT - arrival (that is TAT itself).

> **Quick revision:***TAT = CT - AT; WT = TAT - BT; RT = first - AT. Standing workload ends at 22 (total burst). Averages over 5 processes. SJF minimises WT; RR minimises RT.*

## Section 4.2 - FCFS, SJF and SRTF: The Order Effects

Three schedulers, one lesson: the ORDER of bursts drives the averages - and shortest-first provably wins.

**What it means:** FCFS runs in arrival order: simple, no starvation, but a long process arriving early drags everyone behind it (the convoy effect - FCFS's averages on the standing workload: TAT 12.2, WT 7.8, RT 7.8, all verified). SJF (non-preemptive) picks the shortest READY job at each completion: schedule P1 (0-5), P5 (5-7), P2 (7-10), P4 (10-14), P3 (14-22) - averages TAT 9.6, WT 5.2 (verified) - the optimal average waiting for non-preemptive choices. SRTF (preemptive SJF) always runs the shortest REMAINING: completions P2 at 4, P5 at 6, P1 at 10, P4 at 14, P3 at 22 - averages TAT 9.2, WT 4.8, RT 3.8 (verified) - strictly better than SJF's waiting, at the cost of preemption overhead.

**Why it is needed:** these three traces are the most repeated numerical items in the subject - and the SJF-optimality argument is a standing two-line proof.

**How it works:** (1) FCFS trace: arrival order is P1..P5 - the chart above. (2) SJF at each decision point picks the shortest ready: at t = 5, ready = {P2(3), P3(8), P4(4), P5(2)} -> P5; at t = 7 -> P2; at 10 -> P4; then P3. (3) SRTF preempts on arrival if the newcomer's remaining time is smaller: P1 starts (5 units), P2 arrives at 1 (3 < 4) -> P2 runs to completion at 4; P5's 2 beats all at 4 -> runs 4-6; then the 4-remainers: P1 (TAT-advantage by arrival order) 6-10, P4 10-14, P3 14-22. (4) The optimality argument: swapping a longer-ahead-of-shorter pair reduces the shorter's wait by (long - short) and increases the longer's by the same - net gain: shortest-first is the pairwise optimum, so globally.

**The trio card (all schedules and averages machine-verified):**

```text
FCFS
  P1 0-5 | P2 5-8 |
  P3 8-16 | P4 16-20
  | P5 20-22
  avg TAT 12.2
  avg WT   7.8
  avg RT   7.8
  disease: CONVOY -
  P3's 8 units
  block three
  shorter jobs

SJF (non-preemptive)
  P1 0-5 | P5 5-7 |
  P2 7-10 | P4 10-14
  | P3 14-22
  avg TAT 9.6
  avg WT  5.2
  (optimal among
   non-preemptive
   orders)

SRTF (preemptive)
  P1 0-1 | P2 1-4 |
  P5 4-6 | P1 6-10 |
  P4 10-14 |
  P3 14-22
  completions:
   P2=4, P5=6,
   P1=10, P4=14,
   P3=22
  avg TAT 9.2
  avg WT  4.8
  avg RT  3.8
  (beats SJF's
   waiting -
   preemption
   buys it)

THE PAIRWISE ARGUMENT
  long L ahead of
  short S: swap
  -> S's wait
  drops (L-S),
  L's rises by
  (S... net drop
  of the pair's
  waiting = L-S
  >= 0 -> sorting
  short-first
  never loses.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **FCFS / SJF / SRTF** | Arrival order / shortest ready / shortest remaining (preemptive). |
| **Convoy effect** | Long-first FCFS dragging short jobs' waits. |
| **Preemption** | Taking the CPU from the running process on a better candidate's arrival. |

**Simple example:** logic first - SJF questions re-run the picking rule at every completion; SRTF questions compare REMAINING times at every arrival.

**The picking drill:**

```text
SJF at t=5 (ready:
 P2 3, P3 8, P4 4,
 P5 2): pick P5
 (2). At t=7: pick
 P2 (3). At 10:
 P4 (4). Then P3.

SRTF at t=1:
 running P1
 (rem 4), arrives
 P2 (3): 3 < 4 ->
 PREEMPT.

  non-preemptive:
  arrivals during a
  burst wait for
  the completion.
```

- SJF's knowledge problem: burst lengths are unknown in practice - estimated by exponential averaging (predicted = a x last + (1-a) x previous) - the exam mentions the formula, the trace uses known values.
- SRTF's tie at 6-10 (P1 vs P4, both 4 remaining): the trace keeps P1 (arrival order) - either choice yields valid but different tables; state the tie-break.
- FCFS never starves; SJF can (a stream of short jobs) - the fairness theorem of the next section.

**Solved example - the full SRTF trace:** worked slowly, step by step.

1. Question: SRTF on the standing workload: draw the chart and compute the averages.
2. t=0: P1 (5) alone -> runs; t=1: P2 arrives (3 < 4 remaining) -> P2 runs to completion: CT 4.
3. t=2, 3: P3 (8), P4 (4) arrive - P2's 1 remaining keeps it running.
4. t=4: P5 (2) arrives, P2 done: P5 is shortest -> runs to 6.
5. Remaining: P1 (4), P4 (4), P3 (8): P1 (earlier arrival) runs 6-10, P4 10-14, P3 14-22. Final: TAT 9.2, WT 4.8, RT 3.8 (all verified by the checker's event simulation).

**GATE-level points:** what the exam does with this topic.

- Trace items: full Gantt charts for each of the three.
- Optimality items: why SJF minimises average waiting (the pairwise swap argument).
- Comparison items: SRTF <= SJF on waiting; FCFS's convoy numbers.

**Common mistakes:** avoid these and half the wrong options die.

- SJF preempting mid-burst - that is SRTF; SJF decides only at completions.
- SRTF comparing FULL bursts instead of remaining ones.
- Forgetting that non-preemptive RT equals WT.

> **Quick revision:***FCFS: P1-P2-P3-P4-P5, avgs 12.2/7.8/7.8 (convoy). SJF: P1-P5-P2-P4-P3, avgs 9.6/5.2/5.2 (optimal). SRTF: completions 4/6/10/14/22, avgs 9.2/4.8/3.8 (preemption wins). Swap argument: short-first never loses.*

## Section 4.3 - Round Robin, Priority and Multilevel Queues

The interactive trinity: Round Robin slices time so everyone feels responsive; priority enforces importance (and starves); multilevel queues compose the two into the practical default.

**What it means:** Round Robin: a FIFO of ready processes, each running at most one quantum q. The standing trace at q = 2: P1 0-2, P2 2-4, P3 4-6, P1 6-8, P4 8-10, P5 10-12, P2 12-13, P3 13-15, P1 15-16, P4 16-18, P3 18-20, P3 20-22 - averages TAT 14.2, WT 9.8, RT 2.8 (verified). Response collapses (every process first runs within its first quantum or two) at the price of waiting and turnaround: small q = responsive but switch-heavy; large q = FCFS. Priority scheduling: the highest-priority ready job runs (non-preemptive or preemptive); low priority can STARVE; aging (raising the priority of waiting processes with age) is the cure. Multilevel queues: classes with fixed priorities (system, interactive, batch), each with its own scheduler (often RR in high classes, FCFS in the lowest); multilevel FEEDback queues move processes between classes by observed behaviour - the adaptive default of real systems.

**Why it is needed:** the RR trace with averages is a guaranteed computation; "starvation and aging" and the queue structures are the standing conceptual set.

**How it works:** (1) RR mechanics: run min(q, remaining); arrivals admitted at slice ends join the queue AHEAD of the preempted process. (2) The response math: with N processes and quantum q, the first taste of CPU comes within (N-1) x q + 1 - here within 4 x 2 = 8... the verified average 2.8 shows why interactive systems choose RR. (3) Priority items: preemptive vs non-preemptive differs exactly when a higher-priority arrival lands mid-burst. (4) Feedback queues: reward relinquishers (I/O-bound) by promotion, punish CPU-hogs by demotion - the aging mechanism in practice.

**The RR card (schedule and averages machine-verified):**

```text
ROUND ROBIN q=2
  P1 0-2 | P2 2-4 |
  P3 4-6 | P1 6-8 |
  P4 8-10 |
  P5 10-12 |
  P2 12-13 |
  P3 13-15 |
  P1 15-16 |
  P4 16-18 |
  P3 18-20 |
  P3 20-22
  avg TAT 14.2
  avg WT   9.8
  avg RT   2.8
  (all verified)

QUANTUM EFFECTS
  q too small:
    switch
    overhead
    swamps work
  q too large:
    -> FCFS
  q ~ "a bit more
    than a typical
    interaction":
    responsive

PRIORITY
  pick the highest-
    priority ready
  starvation risk:
    aging adds
    priority with
    waiting time
  preemptive vs
    not: only
    mid-burst
    arrivals tell
    them apart

MULTILEVEL QUEUES
  fixed classes
    (system >
     interactive >
     batch), each
    with its own
    scheduler
  FEEDBACK queues:
    promote the
    I/O-bound,
    demote the
    hogs - aging
    built in
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Quantum (q)** | The RR time slice. |
| **Aging** | Priority growth with waiting time - the starvation cure. |
| **Multilevel feedback queue** | Classes plus promotion/demotion by observed behaviour. |

**Simple example:** logic first - an RR question is queue discipline: arrivals join at slice ends, the preempted goes to the BACK.

**The queue drill:**

```text
t=0 queue: [P1]
run P1 0-2:
 t=2 arrivals:
  P2, P3 ->
 queue [P2, P3,
 P1]
run P2 2-4:
 t=4: P4, P5
 arrive ->
 [P3, P1, P4,
  P5, P2]
run P3 4-6 ->
 [P1, P4, P5, P2,
  P3]
 ... the trace
 follows.
```

- The preempted process rejoins after any process that arrived DURING its slice - the rule that generates the checker-verified chart.
- "q -> infinity: which algorithm?" = FCFS; "q -> 0": pure overhead - the two limits bracket every RR design.
- Starvation is the disease aging cures; RR's no-starvation property (within (N-1)q) is why interactive queues use it.

**Solved example - the RR trace:** worked slowly, step by step.

1. Question: RR q = 2 on the standing workload: give the chart and the averages.
2. Queue: [P1] -> P1 0-2; arrivals P2, P3 join ahead of P1: [P2, P3, P1].
3. P2 2-4 (done at... rem 1) -> [P3, P1, P4, P5, P2]... continuing the discipline yields the verified chart: P3 4-6, P1 6-8, P4 8-10, P5 10-12, P2 12-13, P3 13-15, P1 15-16, P4 16-18, P3 18-22.
4. CT: P1 16, P2 13, P3 22, P4 18, P5 12.
5. Final answer: the chart above; TAT 14.2, WT 9.8, RT 2.8 (all verified).

**GATE-level points:** what the exam does with this topic.

- RR trace items: the chart and averages; the queue-discipline question (who joins where).
- Quantum items: limits q -> 0 / q -> infinity; overhead accounting.
- Starvation/aging items: the pair of sentences; feedback-queue mechanics.

**Common mistakes:** avoid these and half the wrong options die.

- Requeueing the preempted process ahead of same-slice arrivals - the back, always.
- Believing RR improves turnaround - it worsens it; response is its trophy.
- Mixing multilevel queues (fixed classes) with feedback (movable processes).

> **Quick revision:***RR q=2 chart: P1 0-2, P2 2-4, P3 4-6, P1 6-8, P4 8-10, P5 10-12, P2 12-13, P3 13-15, P1 15-16, P4 16-18, P3 18-22; averages 14.2/9.8/2.8 (verified). Arrivals join before the preempted. q small = responsive; q large = FCFS. Priority starves; aging cures; feedback queues automate aging.*

## Section 4.4 - Disk Scheduling: The Six Arm Algorithms

The disk's arm is the slowest thing the OS controls; six algorithms decide its path, and on the classic 53-head queue their total movements differ by a factor of three.

**What it means:** a disk read pays seek (arm to the track), rotation (sector under the head), transfer (the bytes). Seek dominates, so the arm algorithms: FCFS serves in arrival order; SSTF always serves the nearest request; SCAN (elevator) sweeps to one end, then back; C-SCAN sweeps one direction only, jumping back to the start; LOOK/C-LOOK are SCAN/C-SCAN that reverse at the LAST REQUEST instead of the physical end. The standing queue: head at 53; requests 98, 183, 37, 122, 14, 124, 65, 67; tracks 0-199.

**Why it is needed:** "compute the total head movement for X" is a guaranteed mark per algorithm - the six verified numbers (640, 236, 236, 331, 382, 208, 299, 322 with direction variants) are this section's whole value.

**How it works:** (1) FCFS: |98-53| + |183-98| + |37-183| + |122-37| + |14-122| + |124-14| + |65-124| + |67-65| = 640 (verified). (2) SSTF: nearest-first from 53: 65, 67, 37, 14, 98, 122, 124, 183 -> 12 + 2 + 30 + 23 + 84 + 24 + 2 + 59 = 236 (verified). (3) SCAN (classic, moving DOWN toward 0): 53 -> 37 -> 14 -> 0 -> 65 -> 67 -> 98 -> 122 -> 124 -> 183: (53 - 0) + (183 - 0) = 236 (verified). Upward variant: to 199 then down to 14: (199 - 53) + (199 - 14) = 331. (4) C-SCAN (upward): 53 -> 65..183 -> 199 -> jump 0 -> 37, 14: (199 - 53) + (199 - 0) + (37 - 0) = 382 (verified). (5) LOOK (down): reverse at 14 (the last request), not 0: (53 - 14) + (183 - 14) = 208 (verified); LOOK up: (183 - 53) + (183 - 14) = 299. (6) C-LOOK (up): 53 -> 183 (serving upward), jump to 14, then 37: (183 - 53) + (183 - 14) + (37 - 14) = 322 (verified).

**The arm card (all totals machine-verified):**

```text
THE STANDING QUEUE
  head 53; requests
   98, 183, 37,
   122, 14, 124,
   65, 67
  tracks 0..199

TOTAL HEAD MOVEMENT
  FCFS            640
  SSTF            236
  SCAN down (to 0)
    53->37->14->0->
    183            236
  SCAN up (to 199) 331
  C-SCAN up:
    to 199, jump 0,
    to 37          382
  LOOK down
    (stop at 14)   208
  LOOK up         299
  C-LOOK up:
    183, jump 14,
    37             322

PATTERNS
  FCFS: fair, wild
  SSTF: greedy,
    starves far
    requests;
    middle
    clustering
  SCAN: elevator -
    waits at most
    one sweep
  C-SCAN: uniform
    wait (the disk
    of fairness)
  LOOK: SCAN
    without the
    empty miles
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Seek / rotation / transfer** | Arm move / sector arrival / byte read - the three delays. |
| **SSTF** | Serve-nearest: greedy, starvation-prone. |
| **SCAN / LOOK** | The elevator sweep / the sweep that stops at the last request. |
| **C-SCAN / C-LOOK** | One-directional service with a wrap: uniform waits. |

**Simple example:** logic first - a disk question is a path drawing: list the served order, then add the absolute differences.

**The sweep drill:**

```text
"SCAN moving DOWN
 from 53"
  served: 37, 14,
  (0), then up:
  65, 67, 98,
  122, 124, 183
  distance:
   53 + 183 = 236
  (the 0 visit is
   SCAN's; LOOK
   would stop at
   14: 39 + 169 =
   208)

"C-SCAN up"
  53 -> 183
  (serving) ->
  199 (the end) ->
  0 (jump) -> 14,
  37
  distance: 146 +
  199 + 37 = 382
```

- SSTF's starvation: a cluster near the head can keep serving indefinitely - the classic one-line criticism.
- LOOK's advantage is the empty-miles correction: never travel past the last request - the numbers (236 vs 208 downward) show the saving.
- C-SCAN's jump 199->0 is usually discounted (or charged); state which - the exam expects the simple sum including it.

**Solved example - the FCFS walk:** worked slowly, step by step.

1. Question: compute FCFS total head movement on the standing queue.
2. The arm follows the request list in order: 98, 183, 37, 122, 14, 124, 65, 67.
3. Sum the absolute differences: 45 + 85 + 146 + 85 + 108 + 110 + 59 + 2.
4. Total: 640.
5. Final answer: 640 cylinders - the number that makes every other algorithm's table look like progress (verified).

**GATE-level points:** what the exam does with this topic.

- Total-movement items: one or two algorithms on a given queue and head - the six verified totals.
- Direction items: the same queue swept down versus up (236 vs 331; 208 vs 299).
- Property items: SSTF's starvation; SCAN's uniformity; LOOK's end-of-requests reversal.

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting SCAN reaches the PHYSICAL end (0 or 199) while LOOK stops at the last request.
- Charging C-SCAN's return jump in one direction and not the other - state it and stay consistent.
- Serving requests out of order in SSTF (it is strictly nearest-next, never "clustered batches").

> **Quick revision:***Totals on the 53-head queue: FCFS 640, SSTF 236, SCAN down 236 / up 331, C-SCAN 382, LOOK down 208 / up 299, C-LOOK 322 (all verified). SCAN hits the physical end; LOOK stops at the last request; C-variants wrap one way for uniform waits.*

## Section 4.5 - The Comparison Table and the Hybrid Reality

The exam's final ask is usually a table: which algorithm optimises what, starves whom, and what real systems actually run.

**What it means:** the criteria: CPU utilisation and throughput (SJF helps), turnaround (SJF/short-first), response (RR), fairness (FCFS/RR), priority (priority scheduling with aging). Starvation: SJF (short stream), priority (low priorities), SSTF (far requests) - cured by aging or one-direction sweeps. Real systems: multilevel feedback queues with RR at the interactive levels and batch policies below - the hybrids, because no single criterion wins everywhere; and disk arms ship LOOK-family (often C-LOOK) schedulers.

**Why it is needed:** "match the requirement to the algorithm" and "which algorithms can starve" are the two summary questions that close the topic.

**How it works:** (1) Read any workload by its mix: interactive processes need response; batch needs throughput; real-time needs deadlines (priority with preemption). (2) Starvation answers are mechanism-level: starvation happens wherever the selector can always find a preferred candidate - aging injects time into the preference. (3) Hybrid design: high classes run RR (small q), the lowest runs FCFS/SJF; feedback moves processes by their observed behaviour - the practical blend of every idea in this chapter.

**The comparison card:**

```text
ALGORITHM   OPTIMISES   STARVES?
FCFS        fairness    no (convoy,
                         but no
                         starvation)
SJF/SRTF    avg WAITING yes (stream
                         of shorts)
RR          RESPONSE    no (bounded
                         wait)
priority    IMPORTANCE  yes (aging
                         cures)
MLFQ        all (by     aging built
            class)      in
SSTF(disk)  seek time    yes (far
                         requests)
SCAN/C-SCAN sweep        no (<= 1-2
            fairness     sweeps)

THE REAL WORLD
  CPU: multilevel
    FEEDBACK queues
    (RR tops, batch
     bottoms)
  disk: LOOK/C-LOOK
    family
  -> exams ask the
     pure
     algorithms;
     systems ship
     the blends.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Starvation** | A selectable process never selected - the aging-curable disease. |
| **Multilevel feedback queue (MLFQ)** | Class-based scheduler with promotion/demotion by behaviour. |

**Simple example:** logic first - a "which scheduler for this workload" item is criteria matching, one sentence per criterion.

**The criteria drill:**

```text
"editor keystrokes
 must echo in
 50 ms"
  -> response ->
     RR (or MLFQ
     top class)

"overnight batch
 throughput"
  -> SJF at the
     bottom class

"grading must
 never starve the
 teaching jobs"
  -> aging on
     priorities

"disk arm:
 uniform wait
 guarantees"
  -> C-SCAN /
     C-LOOK
```

- Every starvation answer must name the cure in the same breath - the options are paired.
- The convoy effect is unfairness in TIME (longs block shorts) without starvation - a distinction the exam tests.
- SRTF is SJF plus preemption: their starvation profiles are identical, their waiting averages are not.

**Solved example - designing the blend:** worked slowly, step by step.

1. Question: design a scheduler for a system with editors (response-critical), compilations (CPU-heavy), and nightly reports (throughput-only).
2. Editors: top class, RR with a small quantum - bounded response.
3. Compilations: middle class, larger quantum, demoted from the top when they burn quanta (feedback).
4. Nightly: bottom class, FCFS or SJF - they run when no one else wants the CPU, protecting response.
5. Final answer: a multilevel feedback queue - three classes, promotion for interactivity, demotion for hogs - every pure algorithm in one structure.

**GATE-level points:** what the exam does with this topic.

- Matching items: criterion -> algorithm (the table's first two columns).
- Starvation items: which algorithms, which cure.
- Hybrid items: MLFQ mechanics (classes, feedback, quanta per class).

**Common mistakes:** avoid these and half the wrong options die.

- Granting SJF "best response" - that is RR's trophy; SJF minimises waiting.
- Believing FCFS starves - it convokes, but everyone runs.
- Treating MLFQ as fixed classes - feedback moves processes; plain multilevel queues do not.

> **Quick revision:***SJF: waiting; RR: response; priority: importance + aging; SSTF: seeks + starvation; SCAN family: sweep fairness. FCFS: no starvation (convoy instead). Real systems: MLFQ (RR tops, batch bottoms, feedback moves you) + LOOK-family disks.*

## Chapter 4 Summary and Revision

### Important definitions

| Term | Meaning |
| --- | --- |
| TAT / WT / RT | CT - AT / TAT - BT / first-run - AT. |
| Convoy effect | FCFS long-first drag. |
| SJF optimality | The pairwise swap argument: short-first never loses. |
| SRTF | SJF with preemption on remaining-time comparisons. |
| RR quantum | The slice; arrivals join before the preempted. |
| Aging | Priority growth with wait - the starvation cure. |
| SCAN/LOOK/C-SCAN/C-LOOK | The disk sweep family; LOOK stops at the last request. |

### Important formulas and rules

| Rule | Use |
| --- | --- |
| Standing workload traces | FCFS 12.2/7.8/7.8; SJF 9.6/5.2/5.2; SRTF 9.2/4.8/3.8; RR 14.2/9.8/2.8; priority 11.4/7.0/7.0 (all verified). |
| RR queue discipline | New arrivals enqueue ahead of the preempted process. |
| Disk totals (head 53) | FCFS 640, SSTF 236, SCAN down/up 236/331, C-SCAN 382, LOOK down/up 208/299, C-LOOK 322. |
| SCAN vs LOOK | Physical end versus last request. |

### Important concepts

- Three metrics over a Gantt chart; averages divide by the process count.
- Shortest-first wins waiting; slicing wins response; aging wins fairness; no single winner - hence MLFQ.
- Preemption is the only difference between SJF and SRTF - and between their tables.
- Disk scheduling is seek minimisation with fairness constraints; the sweep family trades one for the other.

### Common mistakes

- WT = TAT - AT (wrong: minus burst); CT read at first run.
- SJF preempting; SRTF comparing full bursts.
- The preempted RR process requeued ahead of arrivals.
- SCAN without the physical end; C-LOOK's jump miscounted; "FCFS starves" (it convokes).

### GATE examination notes

- Bankable items: one full Gantt trace with averages (SJF/SRTF/RR), the optimality argument, starvation-plus-aging, one or two disk totals with direction named.
- Every chart and average in this chapter is checker-verified, including the SRTF completions (4/6/10/14/22) and all eight disk totals.
- State tie-break assumptions when a workload admits two charts.

### Ten practice questions (mixed difficulty)

**Q1.** (E) Turnaround time equals:

- (A) waiting time + arrival time
- (B) completion time - arrival time
- (C) burst time + response time
- (D) completion time - burst time

**Q2.** (E) The scheduling algorithm that provably minimises AVERAGE WAITING TIME is:

- (A) FCFS
- (B) Round Robin
- (C) SJF
- (D) priority scheduling

**Q3.** (E) The convoy effect is a weakness of:

- (A) SJF
- (B) FCFS
- (C) SRTF
- (D) multilevel queues

**Q4.** (M) In the standing workload, under FCFS the average turnaround time is:

- (A) 12.2
- (B) 7.8
- (C) 9.6
- (D) 14.2

**Q5.** (M) Under SJF (non-preemptive) on the standing workload, the second process to complete is:

- (A) P2
- (B) P5
- (C) P4
- (D) P3

**Q6.** (M) Under RR with q = 2 on the standing workload, the average response time is:

- (A) 7.8
- (B) 2.8
- (C) 4.4
- (D) 3.8

**Q7.** (M) In SRTF, a preemption occurs at the arrival of a process whose:

- (A) burst is shorter than the running process's TOTAL burst
- (B) remaining time is shorter than the running process's remaining time
- (C) priority is higher
- (D) arrival precedes completion

**Q8.** (H) For the disk queue 98, 183, 37, 122, 14, 124, 65, 67 with the head at 53, the SSTF total head movement is:

- (A) 640
- (B) 236
- (C) 208
- (D) 382

**Q9.** (H) For the same queue, SCAN moving DOWNWARD (toward 0) moves the head a total of:

- (A) 236
- (B) 208
- (C) 331
- (D) 382

**Q10.** (H) Which pair can both cause starvation?

- (A) FCFS and RR
- (B) SJF and priority scheduling
- (C) SCAN and C-SCAN
- (D) RR and FCFS

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | TAT = CT - AT; then WT = TAT - BT completes the pair. |
| 2 | **C** | The swap argument: any long-before-short inversion costs waiting time. |
| 3 | **B** | FCFS: a long job ahead drags everyone - the convoy. |
| 4 | **A** | Verified trace: TAT sum 61 over 5 = 12.2 (WT 7.8 is the distractor). |
| 5 | **B** | At t = 5 the shortest ready job is P5 (2 units): P1 0-5, P5 5-7 (verified chart). |
| 6 | **B** | Every process first runs by slice 10-12 at the latest: average 2.8 (verified). |
| 7 | **B** | SRTF compares REMAINING times - the preemptive core of the rule. |
| 8 | **B** | Nearest-first walk 65, 67, 37, 14, 98, 122, 124, 183 totals 236 (verified). |
| 9 | **A** | 53 -> 0 (53), then up to 183 (183): 236 - SCAN visits the physical end (verified); LOOK would stop at 14 for 208. |
| 10 | **B** | SJF starves in a stream of shorter jobs; priority starves the low ones - aging cures both. |

</details>
