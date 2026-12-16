# Chapter 1 - System Calls, Processes, Threads and IPC

> Subject: Operating Systems (Section 8 of the CS paper)
> Place in the textbook: Operating Systems Volume, Chapter 1 of 6
> Covers the official topic: system calls, processes, threads, inter-process communication
> Prepared: 16 December 2026

The operating system exists because programs cannot be trusted with the machine: hardware work in two modes - user code runs unprivileged, and every privileged job (read a file, take the CPU, send a byte) happens only through the OS's front door, the system call. Above that door stands the whole process machinery: running programs with private memory, their lighter parts (threads), and the pipes and channels they talk through.

How this chapter works: five lessons. The dual-mode protection ring and the system call's mechanics first. Then the process: its image, its control block, the state machine every GATE diagram draws, and the context switch. Then the fork/exec/wait UNIX trio - the counting questions this volume simulates. Then threads: user versus kernel, the models of multiplexing, and why threads share what processes do not. And finally IPC: shared memory versus message passing, pipes, and sockets.

Prerequisites: Computer Organisation's dual-mode and interrupt vocabulary helps but is not required. Every fork count, print count and child count in this chapter was re-computed by the project's checker before printing.

## Section 1.1 - Dual Mode and the System Call

Protection is one bit wide: the mode bit says whether this instruction is yours to run. Everything the OS sells - files, memory, devices, time - passes the same checkpoint: the trap.

**What it means:** the CPU runs in kernel mode (privileged: I/O instructions, memory-map changes, interrupt control) or user mode (everything else). A user program requests a service by executing a trap instruction: the hardware saves the program counter, switches to kernel mode, and jumps to a fixed vector - the OS takes over, identifies the service by the system-call number, executes it with full privilege, and returns with a mode switch back. A mode switch is cheap (trap + return); a context switch (Section 1.3) is expensive (swap the whole process).

**Why it is needed:** "which of these instructions traps" and "mode switch vs context switch cost" are standing one-liners - both answered by the dual-mode picture.

**How it works:** (1) The border instructions - starting I/O, setting the timer, halting, changing the page-table register - are legal in kernel mode only; attempting them in user mode traps. (2) The system call sequence: push parameters -> trap -> kernel dispatches by call number -> do the work -> return-from-trap (mode flips back). (3) The timer interrupt is the same mechanism in reverse - the OS reclaims the CPU from any user program. (4) Everything protected in the rest of this volume - scheduling, memory, files - hangs on this single privilege checkpoint.

**The protection card:**

```text
DUAL MODE
  kernel mode: all
    instructions legal
    (I/O, timer, maps)
  user mode: same,
    minus privileged
  the mode BIT travels
  with every context

THE TRAP MECHANISM
  user code
    -> trap (with a
       syscall number)
    -> hardware: save
       PC, switch to
       kernel mode,
       jump to vector
    -> OS handles
    -> return-from-
       trap (mode back
       to user)

TWO COSTS
  mode switch: cheap
    (trap + return)
  context switch:
    swap the whole
    process (next
    section)

WHY THE TIMER?
  the periodic
  interrupt is how
  the OS takes the
  CPU back - no
  program can hog
  the machine.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Mode bit** | The one-bit privilege flag: kernel or user. |
| **Trap instruction** | The hardware door from user code into the kernel. |
| **System-call number** | The index into the kernel's service table carried by the trap. |
| **Mode switch vs context switch** | Flip privilege cheaply / swap the running process expensively. |

**Simple example:** logic first - a "does this trap?" question is a privilege question: does the instruction touch the machine or just the program?

**The privilege drill:**

```text
"read a file" -> via
  syscall (trap):
  the disk is the
  machine's
"add two registers"
  -> no trap: it is
  your own program
"set the page table"
  -> kernel only
"set your alarm with
 a 10 ms syscall"
  -> one trap,
     two mode
     switches, zero
     context
     switches
```

- Libraries like C's read() wrap the trap - the CALL is user code; the WORK is kernel code; the boundary is the trap instruction itself.
- Interrupts and traps share the mechanism but differ in origin: hardware interrupts come from devices, traps from executing code.
- The exam's cost ranking: mode switch < process context switch - and both are far below process creation (fork).

**Solved example - counting switches:** worked slowly, step by step.

1. Question: a program calls read() twice and between the calls the timer fires and the OS switches to another process. Count mode switches and context switches.
2. Each read() = trap + return = two mode switches: 4.
3. The timer interrupt = one more trap into the kernel: +2 (enter to handle, leave).
4. The OS choosing a new process = one context switch.
5. Final answer: 6 mode switches, 1 context switch - and zero of either were visible to the program.

**GATE-level points:** what the exam does with this topic.

- Classification items: which instructions trap; mode bit semantics.
- Counting items: mode switches and context switches in a short timeline.
- Mechanism items: parameter passing (registers), the syscall number, the timer's role.

**Common mistakes:** avoid these and half the wrong options die.

- Counting a function call as a mode switch - only traps cross the boundary.
- Believing user code can disable interrupts - that is a privileged instruction.
- Mixing mode switches with context switches: the cheap flip and the expensive swap.

> **Quick revision:** *Mode bit: kernel vs user. Trap: hardware door; syscall number dispatches. Mode switch: cheap. Context switch: whole process. Timer: the OS's way home. read() = trap + kernel work + return.*

## Section 1.2 - The Process and Its States

A process is a program in flight: its code, its data, its stack, its registers - plus one kernel record, the PCB, that names it. The state machine with five states and its transitions is the most-drawn diagram of the subject.

**What it means:** the process image is code + globals + heap + stack + registers + open files; the PCB (process control block) is the kernel's filing card: state, program counter, registers, memory map, accounting. The five states: new (being created), ready (runnable, waiting for the CPU), running (on the CPU), blocked/waiting (waiting for an event - I/O, a lock - NOT the CPU), terminated. The legal transitions: new -> ready (admit); ready -> running (dispatch); running -> ready (timer - preemption); running -> blocked (await event, e.g. I/O request); blocked -> ready (event arrives); running -> terminated (exit).

**Why it is needed:** state-diagram items are guaranteed: "which transition is impossible" (blocked -> running is the classic) and "which state does a disk-waiting process sit in" (blocked, not ready).

**How it works:** (1) Dispatch takes ready to running - only the scheduler's choice does this. (2) Preemption (running -> ready) is TIME-driven; blocking (running -> blocked) is EVENT-driven - different causes, same source state, and never confused in a correct answer. (3) An interrupt never makes a process blocked: interrupts are invisible plumbing; only an awaited EVENT blocks. (4) The seven-state extension adds suspended variants (swapped out) - the same machine with a suspend/resume pair.

**The state card:**

```text
THE FIVE STATES
  new --admit--> ready
  ready --dispatch--> running
  running --preempt--> ready
      (timer, higher-
       priority arrival)
  running --await--> blocked
  blocked --event--> ready
  running --exit--> terminated

THE ILLEGAL ARROWS
  blocked -> running
  ready -> blocked
  new -> running
  (learn the three
   impossible ones;
   every paper asks
   one)

WHAT BLOCKS
  disk read, lock
  wait, child wait,
  keyboard input
  - EVENTS, not the
  CPU

PCB CONTENTS
  PC, registers,
  state, memory map,
  open files,
  accounting
  -> the context
     switch swaps
     exactly this.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Process image** | Code, data, stack, heap + registers: everything the program needs to run. |
| **PCB** | The kernel's record of one process - the thing a context switch swaps. |
| **Ready vs blocked** | Waiting for the CPU / waiting for an event. |
| **Preemption** | Forced running -> ready: the timer or a higher priority arrives. |

**Simple example:** logic first - a state question names a cause; match the cause to the arrow: timer -> preempt; disk -> block; scheduler -> dispatch; event -> unblock.

**The state drill:**

```text
"the quantum expires"
  -> running -> READY
  (preemption)

"the process starts
 a disk read"
  -> running ->
     BLOCKED

"the read completes"
  -> blocked -> READY
  (not running!
   the scheduler
   still decides)

"a higher-priority
 process arrives"
  -> running -> ready
   (preemption
    again)
```

- Blocked -> ready -> running, never blocked -> running: the completion of an I/O does not hand over the CPU.
- Two transitions leave running (preempt, block) and one enters from blocked - the arrows to memorise and the arrows to forbid.
- Suspend (swapped to disk) is a memory-management action, not a wait - the seven-state machine adds it as a second axis.

**Solved example - tracing a lifetime:** worked slowly, step by step.

1. Question: a process is created, dispatched, runs 3 ms, requests a disk read, the read finishes, then it is dispatched again and exits. Name every state in order.
2. Created: new -> admitted: ready.
3. Dispatched: running (3 ms of work).
4. Disk request: running -> blocked (event wait).
5. Read completes: blocked -> ready; dispatched: running; exit: terminated. Final sequence: new, ready, running, blocked, ready, running, terminated - six distinct states, seven visits.

**GATE-level points:** what the exam does with this topic.

- Impossible-transition items: the three forbidden arrows.
- Cause-matching items: which event triggers which transition.
- PCB-content items: what a context switch actually saves.

**Common mistakes:** avoid these and half the wrong options die.

- Blocked -> running - the eternal wrong option.
- Treating an interrupt as blocking the interrupted process - interrupts are invisible; only awaited events block.
- Placing a CPU-waiting process in blocked - ready is the CPU wait; blocked is the event wait.

> **Quick revision:** *Five states: new, ready, running, blocked, terminated. Timer: running->ready. Event wait: running->blocked; event done: blocked->READY. Forbidden: blocked->running, ready->blocked, new->running. PCB = swap unit of the context switch.*

## Section 1.3 - fork, exec and wait: Creating Processes

UNIX's trio is brutally minimal: fork clones the caller, exec replaces the clone's program, wait collects the dead. The exam's version is counting: how many processes, how many lines printed - both simulated by this project's checker.

**What it means:** fork() creates a child that is an almost-exact copy of the parent (memory, code, open files) - the only difference is the return value: parent gets the child's PID, child gets 0. exec() REPLACES the current process's program with a new one (PID unchanged - same process, new program). wait() blocks the parent until a child exits and reaps its entry - unreaped children become zombies (terminated, entry retained) and orphans (parent dead, adopted by init).

**Why it is needed:** the counting questions ("how many processes after these forks", "how many times does printf run") are among the most reliable marks in the paper - all solved by the 2^n law and its conditional variants.

**How it works:** (1) The plain law: n plain fork() calls create 2^n processes total (1 original + 2^n - 1 children); every process runs the code AFTER the fork point - so a printf after three forks prints 2^3 = 8 times (verified). (2) fork() in a loop of n iterations: the loop runs in each process - still 2^n total (verified: 1 -> 2, 2 -> 4, 3 -> 8, 4 -> 16). (3) The conditional: if (fork() || fork()) - short-circuiting skips the second fork where the first returned non-zero: 4 processes, 2 prints (verified). (4) Counting recipe: simulate the process tree, not algebra - each fork doubles the current subtree below its call site.

**The fork card (counts machine-verified):**

```text
THE LAW
  n plain forks ->
    2^n processes
    (2^n - 1 children
    + the parent)
  3 forks -> 8
    processes, 8
    printf runs

  fork(); fork(); fork();
    printf("hi\n");
  -> 8 processes,
     8 lines (verified)

LOOP VERSION
  for (i = 0; i < n;
       i++) fork();
  -> same 2^n (each
     process runs its
     own remaining
     iterations)

THE SHORT-CIRCUIT
  if (fork() ||
      fork())
    printf("A\n");
  -> parent: first
     fork nonzero ->
     skips second ->
     prints A
  -> child: zero ->
     runs second
     fork -> its
     child prints A
  -> 4 processes,
     2 prints
     (verified)

ZOMBIE / ORPHAN
  exited child,
  unreaped: zombie
  (entry retained)
  parent died:
  orphan (init
  adopts, reaps)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **fork()** | Clone the caller; parent sees child PID, child sees 0. |
| **exec()** | Replace this process's program - PID survives, code does not. |
| **wait()** | Parent blocks for a child's exit; reaps the zombie. |
| **Zombie / orphan** | Terminated but unreaped / parentless (adopted by init). |

**Simple example:** logic first - a fork question is a tree drawn on the code: each fork duplicates the flow below it.

**The counting drill:**

```text
fork(); printf();
  -> 2 processes,
     2 lines

fork(); fork();
 printf();
  -> 4 processes,
     4 lines

if (fork() == 0)
  fork();
printf();
  -> parent + child
     (child forks
      again):
     4 processes,
     4 lines

  draw the tree,
  never do the
  algebra in your
  head.
```

- printf buffering is a real trap: unflushed buffers are COPIED by fork - a "\n" or setvbuf decision can change visible line counts; the exam's standard assumption is flushed output.
- exec erases the code AFTER it: any statement after a successful exec never runs (a standing "what does this print" option).
- fork's copy-on-write (Chapter 5) makes cloning cheap - pages are shared until written.

**Solved example - the short-circuit trace:** worked slowly, step by step.

1. Question: if (fork() || fork()) printf("A\n"); - count processes and prints.
2. First fork: P (gets child PID > 0) and C (gets 0).
3. P evaluates fork() || ... - left side true, short-circuits: prints A, never calls the second fork.
4. C evaluates 0 || fork() - calls the second fork: C (non-zero -> prints A) and G (0 -> no print).
5. Final answer: 4 processes, 2 prints of A (both verified by the checker's simulation).

**GATE-level points:** what the exam does with this topic.

- Count items: 2^n processes; lines printed after the forks.
- Short-circuit items: && and || guarding second forks - simulate, never assume.
- Zombie/orphan items: who reaps; what init does.

**Common mistakes:** avoid these and half the wrong options die.

- Counting 2^n children instead of 2^n processes (children = 2^n - 1).
- Believing exec creates a process - it replaces a program; the PID survives.
- Algebra with short-circuits: the tree simulation is the only safe method.
- Forgetting printf copies (buffer contents duplicated at fork).

> **Quick revision:***n forks -> 2^n processes, 2^n prints (3 -> 8/8). Loop of n -> same. Short-circuit if (fork()||fork()) -> 4 processes, 2 prints. exec: new program, same PID. wait reaps; unreaped exit = zombie; parentless = orphan (init adopts).*

## Section 1.4 - Threads: The Lighter Half of a Process

A process owns an address space; a thread owns only a register set and a stack. Many threads in one process share everything - code, globals, heap, open files - which is both the speed (no copy, no switch of maps) and the danger (any thread can smash any data).

**What it means:** a thread has its own: PC, registers, stack, state. It shares: code, data, heap, files, signals. Benefits: fast creation (no address space), fast switch (no map reload), cheap communication (shared globals - Chapter 2's whole problem), and responsiveness (one thread blocks on I/O, another keeps the interface alive). User threads live in a library the kernel cannot see; kernel threads are kernel-scheduled entities; the multiplexing models: many-to-one (all user threads on one kernel thread - one blocking call freezes all), one-to-one (every user thread a kernel thread - the Linux model), many-to-many (k kernel threads serve n user threads).

**Why it is needed:** "user vs kernel thread" and the blocking behaviour of many-to-one are standing conceptual items, and the share/own split answers half the exam's "which is shared?" option lists.

**How it works:** (1) The table: own = PC, registers, stack, state; shared = code, globals, heap, files. (2) Many-to-one's flaw: the single kernel thread means one thread's blocking system call blocks the whole process - even non-blocked siblings. (3) One-to-one's cost: every thread is a full scheduling entity - more overhead, true parallelism on multiple cores. (4) Thread vs process creation: a fork copies an address space (or sets up copy-on-write); a thread creation allocates a stack and a control block - microseconds against milliseconds (qualitatively).

**The thread card:**

```text
OWN vs SHARED
  each thread owns:
    PC, registers,
    stack, state
  threads share:
    code, globals,
    heap, open files,
    signals

USER vs KERNEL
  user thread: a
    library's
    scheduleable
    unit - invisible
    to the OS
  kernel thread: a
    kernel-scheduled
    entity

MODELS
  many-to-one:
    n user -> 1
    kernel
    ONE blocking
    call freezes
    all (the flaw)
  one-to-one:
    each user thread
    a kernel thread
    (Linux)
  many-to-many:
    k kernel serve
    n user

BENEFITS
  create fast, switch
  fast, share free,
  stay responsive
  while one thread
  waits on I/O
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Thread** | A register set + stack inside a process; the scheduled unit of modern systems. |
| **User / kernel thread** | Library-scheduled / kernel-scheduled. |
| **Many-to-one blocking flaw** | One kernel thread: any blocking call blocks every sibling. |
| **Copy-on-write** | fork's lazy copy - pages duplicated only when written (Chapter 5). |

**Simple example:** logic first - "which of these does a thread NOT share?" - the four owns (stack, registers, PC, state) against everything else.

**The sharing drill:**

```text
"two threads of one
 process - do they
 share the stack?"
  NO: each thread
  has its OWN stack
  (that is why
  recursion is
  thread-private)

"share the heap?"
  YES: heap is the
  process's

"share open files?"
  YES: the file
  table is
  process-wide

"many-to-one: one
 thread calls
 blocking read -"
  ALL threads of
  the process block
  (the model's
  defining flaw)
```

- The stack answer is the exam's most exploited trap: stacks are per-thread, code and heap are not.
- A blocking system call is the test the models are graded on: many-to-one fails it; one-to-one survives it at higher cost.
- Language "threads" (pthreads) map onto the OS models differently per platform - the exam asks the models, not the libraries.

**Solved example - the responsiveness argument:** worked slowly, step by step.

1. Question: a single-threaded server handles a request that blocks on disk for 10 ms, then a new request arrives. Under a two-thread design, what happens?
2. Single thread: the whole server freezes - the new request waits 10 ms plus its own service.
3. Two threads (one per request): thread A blocks on disk; thread B runs - the new request is served meanwhile.
4. The address space is shared - no process fork needed per request: cheaper creation AND cheaper switch.
5. Final answer: the second design serves the arrival immediately - responsiveness is threads' headline benefit, and it needs kernel threads (many-to-one would still freeze).

**GATE-level points:** what the exam does with this topic.

- Own-vs-shared items: the four-private/else-shared table.
- Model items: many-to-one's blocking flaw; one-to-one's cost; many-to-many's compromise.
- Comparison items: thread vs process creation/switch cost (direction, not numbers).

**Common mistakes:** avoid these and half the wrong options die.

- Sharing stacks across threads - never; each owns one.
- Giving user threads independent kernel scheduling - only in one-to-one.
- Treating threads as cheaper ALWAYS: kernel-thread models pay real scheduling overhead per thread.

> **Quick revision:***Thread owns: PC, registers, stack, state. Shares: code, globals, heap, files. Models: many-to-one (one blocking call freezes all), one-to-one (Linux), many-to-many. Benefits: fast create/switch, free sharing, I/O responsiveness - the Chapter 2 race conditions are the price.*

## Section 1.5 - Inter-Process Communication

Two processes own separate spaces - the OS must build the bridge: either a shared region both map (fast, unmanaged) or a kernel-mediated message channel (managed, slower). Pipes and sockets are the named channels.

**What it means:** shared-memory IPC: the kernel attaches one physical region into two address spaces - writes are visible instantly, no kernel crossing per message; but synchronisation is the programmers' problem (Chapter 2). Message passing: send/receive through kernel primitives, blocking or non-blocking - safer and structured, paying one syscall per message. Pipes are one-directional byte streams (anonymous: parent-child only; named FIFO: any processes); sockets are two-way endpoints that cross machines.

**Why it is needed:** "shared memory vs message passing" is a two-column item, and the blocking semantics of send/receive (rendezvous) explain every producer-consumer question of the next chapter.

**How it works:** (1) Shared memory: shmget/shmat (or mmap MAP_SHARED): one region, two maps - the kernel maps once, then vanishes from the data path. (2) Message queues: fixed-size messages, kernel-buffered; send blocks if full (blocking mode) or fails (non-blocking); receive blocks if empty - the rendezvous vocabulary. (3) A pipe is a bounded kernel buffer with two ends: writes up to the capacity, readers consume in order; anonymous pipes pass parent->child (inherited fd); FIFOs live in the filesystem by name. (4) Sockets: an endpoint (IP, port) pair; the same send/receive discipline, but across machines - Chapter 7 of Computer Networks elaborates.

**The IPC card:**

```text
TWO BRIDGES
  shared memory:
    map one region
    into both spaces
    - zero kernel
      crossings per
      message
    - synchronisation
      is YOUR job
  message passing:
    send/receive
    via kernel
    - structured,
      safe, one
      syscall per
      message

BLOCKING SEMANTICS
  blocking send:
    waits until
    received (or
    queued)
  non-blocking send:
    returns now
    (buffer/drop)
  blocking receive:
    wait for a
    message
  -> rendezvous =
     both sides
     block to meet

PIPES
  anonymous: parent
    <-> child only
    (inherited fd)
  named (FIFO): any
    processes by
    name
  one direction,
  byte stream,
  bounded buffer

SOCKETS
  two-way,
  cross-machine:
  (IP, port)
  endpoints - the
  same discipline
  at network
  scale
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Shared memory** | One region mapped into two address spaces - the fast, unsupervised bridge. |
| **Message passing** | Kernel-mediated send/receive, blocking or not. |
| **Rendezvous** | Blocking send meets blocking receive - both sides synchronised. |
| **Pipe / FIFO** | One-directional bounded byte stream / its named, any-process form. |

**Simple example:** logic first - an IPC question is usually a comparison or a blocking-semantics item: name the two sides and their modes.

**The bridge drill:**

```text
"highest throughput
 between two
 processes on one
 machine"
  -> shared memory
     (no per-message
      kernel cost)

"safest, most
 structured"
  -> message passing

"a producer writes
 faster than the
 consumer"
  -> blocking send
     throttles the
     producer to the
     consumer's pace
     (flow control
     for free)

"can unrelated
 processes use an
 anonymous pipe?"
  -> no: inherited
     fds only;
     use a FIFO or
     a socket
```

- The blocking send IS flow control: the producer cannot outrun the kernel buffer - the next chapter's semaphore discipline in one primitive.
- Pipes carry BYTES, not messages - message boundaries are the application's protocol; message queues preserve them.
- Shared memory without locks is a race factory - the bridge and the discipline always come together in the next chapter.

**Solved example - choosing the bridge:** worked slowly, step by step.

1. Question: two processes must exchange 1 million 100-byte records per second; then a browser must fetch a file from a distant server. Choose the IPC for each.
2. High-rate same-machine: kernel crossings dominate - shared memory wins (map once, exchange at memory speed).
3. Distant machine: shared memory cannot cross machines - sockets.
4. The record rate: 100 MB/s would drown a message queue's syscall-per-message design.
5. Final answer: shared memory; sockets - rate and distance are the two choosing axes.

**GATE-level points:** what the exam does with this topic.

- Comparison items: throughput (shared) vs structure (messages); who synchronises.
- Blocking-semantics items: what blocks when buffers are full/empty.
- Pipe items: directionality, anonymity vs FIFOs, byte-stream boundaries.

**Common mistakes:** avoid these and half the wrong options die.

- Expecting pipes to be two-way - they are one-directional (two pipes for a dialogue).
- Believing shared memory self-synchronises - it is raw bytes; Chapter 2 supplies the locks.
- Giving anonymous pipes to unrelated processes - inheritance only.

> **Quick revision:***Shared memory: one region, two maps, fastest, unsupervised. Messages: kernel-mediated, safe, syscall per message. Blocking send = free flow control (rendezvous). Pipes: one-way byte streams - anonymous (parent-child) or FIFO (named). Sockets: two-way, cross-machine.*

## Chapter 1 Summary and Revision

### Important definitions

| Term | Meaning |
| --- | --- |
| Mode bit / trap | Privilege flag / the hardware door into the kernel. |
| System call | Trap + number-dispatched kernel service; mode switch is cheap. |
| Process / PCB | Program in flight / the kernel's swap unit for it. |
| Five states | new, ready, running, blocked, terminated - with the three forbidden arrows. |
| fork/exec/wait | Clone (2^n law) / replace program, same PID / reap children. |
| Zombie / orphan | Exited but unreaped / parentless (init adopts). |
| Thread | Own registers+stack; shares code, globals, heap, files. |
| Many-to-one flaw | One blocking call freezes all sibling threads. |
| Shared memory vs messages | Mapped region (fast, raw) vs kernel channel (safe, per-message cost). |
| Pipe / FIFO / socket | One-way inherited stream / named stream / two-way network endpoint. |

### Important formulas and rules

| Rule | Use |
| --- | --- |
| n forks -> 2^n processes (children = 2^n - 1) | Counting. |
| Print after n forks runs 2^n times | Output counting. |
| if (fork() \|\| fork()) -> 4 processes, 2 prints | Short-circuit counting. |
| Running -> ready (preempt) vs running -> blocked (event) | State transitions. |
| Thread owns 4, shares the rest | Own/share classification. |

### Important concepts

- Protection is the mode bit; every privileged job is a trap away.
- States answer one question each: CPU wait (ready), event wait (blocked), transition legality.
- fork counts are tree simulations; exec replaces; wait reaps.
- Threads trade isolation for speed; the scheduling model decides the blocking behaviour.
- IPC: the shared bridge is fast and lawless; the kernel bridge is slow and structured.

### Common mistakes

- Mode vs context switch confusion; counting calls as traps.
- blocked -> running; interrupts treated as blocking events.
- 2^n children (should be 2^n processes); exec "creating" processes.
- Threads "sharing" stacks; many-to-one magically avoiding the freeze.
- Two-way pipes; self-synchronising shared memory.

### GATE examination notes

- Bankable items: one impossible-transition, one fork count (plain or short-circuit), one own/shared list, one model comparison, one IPC choice.
- The verified anchors: 8 processes/8 prints (3 forks), 4/2 (short-circuit), children 7.
- Blocking semantics reappear in Chapter 2 with semaphores - learn the rendezvous now.

### Ten practice questions (mixed difficulty)

**Q1.** (E) The trap instruction causes:

- (A) a context switch to another process
- (B) a mode switch into the kernel
- (C) a process termination
- (D) an I/O completion

**Q2.** (E) A process waiting for a disk read to complete is in state:

- (A) ready
- (B) running
- (C) blocked
- (D) new

**Q3.** (E) Which transition is IMPOSSIBLE?

- (A) running -> ready
- (B) blocked -> ready
- (C) blocked -> running
- (D) running -> blocked

**Q4.** (M) Code: fork(); fork(); fork(); printf("hi\n"); - how many "hi" lines are printed?

- (A) 3
- (B) 7
- (C) 8
- (D) 4

**Q5.** (M) A loop runs fork() exactly 4 times (one per iteration). Total processes created (including the original):

- (A) 8
- (B) 15
- (C) 16
- (D) 5

**Q6.** (M) Which of the following is NOT shared between threads of one process?

- (A) heap
- (B) global variables
- (C) the stack
- (D) open files

**Q7.** (M) Under the many-to-one threading model, a blocking system call made by one user thread:

- (A) blocks only that thread
- (B) blocks the entire process
- (C) is impossible
- (D) spawns a kernel thread

**Q8.** (H) In the code: if (fork() || fork()) printf("A\n"); - how many processes exist in total and how many "A" lines print?

- (A) 4 processes, 4 lines
- (B) 4 processes, 2 lines
- (C) 3 processes, 2 lines
- (D) 2 processes, 2 lines

**Q9.** (H) A child process terminates but its parent never calls wait(). The child is a:

- (A) orphan
- (B) zombie
- (C) stillborn
- (D) suspended process

**Q10.** (H) Two unrelated processes on one machine must exchange small messages with message boundaries preserved, at moderate rate. The BEST choice is:

- (A) an anonymous pipe
- (B) a shared memory region with hand-rolled boundaries
- (C) a message queue (kernel-mediated)
- (D) a file with locking

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | Trap flips the mode bit into the kernel - a cheap switch, not a process swap. |
| 2 | **C** | Event wait = blocked; only CPU waits are "ready". |
| 3 | **C** | An event completion moves blocked -> READY; the scheduler alone grants running. |
| 4 | **C** | 2^3 = 8 processes, each printing once (verified). |
| 5 | **C** | 2^4 = 16 total; children = 15. |
| 6 | **C** | Stacks are per-thread; code, globals, heap and files are shared. |
| 7 | **B** | One kernel thread serves all - its block freezes every sibling (the model's flaw). |
| 8 | **B** | Short-circuit: parent skips fork 2; the child's second fork adds two - 4 processes, 2 prints (verified). |
| 9 | **B** | Terminated + unreaped = zombie; orphan needs a DEAD parent. |
| 10 | **C** | Unrelated processes rule out the anonymous pipe; boundaries rule out raw shared memory; moderate rate makes the kernel queue's structure worth its syscall cost. |

</details>
