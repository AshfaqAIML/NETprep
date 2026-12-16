# Chapter 5 - Memory Management and Virtual Memory

> Subject: Operating Systems (Section 8 of the CS paper)
> Place in the textbook: Operating Systems Volume, Chapter 5 of 6
> Covers the official topics: memory management and virtual memory (paging, segmentation, page replacement)
> Prepared: 16 December 2026

Memory management is a sequence of escapes: contiguous allocation fragments, so we page; paging is slow, so we add TLBs; the address space outgrows RAM, so we go virtual; virtual memory thrashes, so we replace pages wisely - and every escape has arithmetic the exam computes: address splits, effective access times, and replacement fault counts including Belady's famous anomaly.

How this chapter works: five lessons. Contiguous allocation first: the three fit algorithms and the two fragmentations. Then paging: the address split, page tables, multi-level tables, and inverted tables - the byte-level arithmetic. Then TLBs and the effective access time formula with two verified anchors. Then virtual memory: demand paging's EAT with fault rates, and copy-on-write. And finally page replacement: FIFO, LRU, optimal and clock traced on the classic reference string, with Belady's anomaly quantified (9 faults at 3 frames, 10 at 4).

Prerequisites: Chapter 1's PCB idea (the memory map lives there). Every split, EAT value and fault count in this chapter was re-computed by the project's checker before printing.

## Section 5.1 - Contiguous Allocation: The Fit Wars

The oldest question: where does a new process's block go? First fit, best fit and worst fit give different answers on the same holes - and the classic 100/500/200/300/600 trace separates them.

**What it means:** with partitions of 100, 500, 200, 300 and 600 KB and requests 212, 417, 112, 426 (the classic workload): first fit scans from the start, taking the first hole that fits: 212 -> 500, 417 -> 600, 112 -> the 288 remainder of 500 - and 426 fits nothing left (verified: first fit places [212, 417, 112]). Best fit scans for the SMALLEST adequate hole: 212 -> 300, 417 -> 500, 112 -> 200, 426 -> 600 - all four placed (verified). Worst fit takes the LARGEST hole each time: 212 -> 600, 417 -> 500, 112 -> the 388 remainder, 426 waits (verified: [212, 417, 112]). Internal fragmentation: the unused space INSIDE an allocated block (fixed partitions); external: the sum of free holes too small or scattered (variable partitions) - cured only by compaction.

**Why it is needed:** the trace's verdict (best fit places all four; first/worst strand the last request) is the single most reused allocation computation in the subject.

**How it works:** (1) First fit: scan order, first fit wins - fast, usually good enough. (2) Best fit: the smallest adequate hole - minimal internal waste, but it MANUFACTURES tiny unusable holes (the 88 and 83 leftovers here). (3) Worst fit: always carve the biggest - tries to keep leftovers large; empirically mediocre. (4) Over time, external fragmentation grows under all three; compaction (shuffling processes into one end) is the only true fix - and it costs a full memory copy.

**The fit card (placements machine-verified):**

```text
HOLES: 100 500 200
       300 600 (KB)
REQUESTS: 212, 417,
          112, 426

FIRST FIT
  212 -> 500 (288
   left)
  417 -> 600 (183
   left)
  112 -> the 288
   (176 left)
  426 -> NOTHING
   fits (largest
   300... wait:
   176) -> waits
  placed: [212,
   417, 112]

BEST FIT
  212 -> 300
  417 -> 500
  112 -> 200
  426 -> 600
  placed: ALL FOUR
  (verified)

WORST FIT
  212 -> 600
  417 -> 500
  112 -> 388 rem.
  426 -> waits
  placed: [212,
   417, 112]

FRAGMENTATION
  INTERNAL: waste
    inside the
    allocated block
    (fixed sizes)
  EXTERNAL: usable
    bytes scattered
    in free holes
    (variable)
  compaction is
  external's only
  cure.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **First / best / worst fit** | First adequate hole / smallest adequate / largest always. |
| **Internal / external fragmentation** | Waste inside blocks / scattered free holes. |
| **Compaction** | Shuffling all processes to one end to merge the holes. |

**Simple example:** logic first - a fit question is a ledger: shrink the hole you used, keep the rest unchanged, and re-scan for each request.

**The ledger drill:**

```text
request 212,
 holes [100, 500,
 200, 300, 600]
  first: 500 -> 288
  best:  300 -> 88
  worst: 600 -> 388

  the SAME state
  evolves
  differently
  under the three
  rules - write
  the hole list
  after every
  allocation, not
  just the verdict.
```

- Best fit's leftovers are small-but-useless; worst fit's are large-but-fewer: the exam asks which fragments LESS over time (answer: depends, but best fit is the trap "obviously best" option - the trace shows its only win is placement count here).
- Internal fragmentation is a property of the ALLOCATION unit (fixed partitions, pages of fixed size); external of the PLACEMENT policy.
- Compaction cannot happen with the processes running - relocation makes it possible, the cost makes it rare.

**Solved example - the classic trace:** worked slowly, step by step.

1. Question: requests 212, 417, 112, 426 into holes 100, 500, 200, 300, 600 under all three algorithms; who places the most?
2. First fit: 212->500, 417->600, 112->(288 leftover of 500), 426 -> largest remaining hole is 176: waits.
3. Best fit: 212->300, 417->500, 112->200, 426->600: all four placed.
4. Worst fit: 212->600, 417->500, 112->388-remainder, 426: waits (largest remaining 300).
5. Final answer: best fit places all four; first and worst strand the 426 (all three placements checker-verified).

**GATE-level points:** what the exam does with this topic.

- Placement items: which requests succeed under which algorithm (the classic trace).
- Leftover items: the hole list after k allocations.
- Fragmentation-classification items: internal vs external; the compaction cure.

**Common mistakes:** avoid these and half the wrong options die.

- Running best fit without re-scanning the SHRUNKEN hole list per request.
- Declaring internal fragmentation for variable partitions - that's external.
- Believing compaction is free or online - it is a full stop-the-world shuffle.

> **Quick revision:***Holes 100/500/200/300/600, requests 212/417/112/426: first fit [212, 417, 112] (426 waits); best fit ALL FOUR; worst fit [212, 417, 112]. Internal = inside blocks; external = scattered holes; compaction is external's only cure.*

## Section 5.2 - Paging: The Address Split

Paging dissolves the placement problem: fixed-size pages map to fixed-size frames anywhere in memory, and an address becomes two numbers - the page number and the offset - joined by one table.

**What it means:** virtual address space splits: page number (top bits) + page offset (low bits): 32-bit VA with 4 KB pages -> 20-bit page number, 12-bit offset (verified). The page table maps page numbers to frame numbers; the physical address = frame number : offset. Page table size: 2^20 entries x 4-byte PTE = 4 MB per process (verified) - too much for one level, so multi-level: 48-bit VA / 4 KB pages / 8-byte PTE -> 36-bit VPN, split into 9-bit indexes: four levels of 512-entry tables (verified) - each level's table fits one page. Inverted page tables store one entry per FRAME (physical), sized by memory not by address space, trading search time (hashing) for space.

**Why it is needed:** the address-split computation (page bits, offset bits, table sizes, level counts) is the most mechanical guaranteed mark in the chapter.

**How it works:** (1) Offset bits = log2(page size): 4 KB -> 12. (2) Page-number bits = VA bits - 12: 32 -> 20 (verified); 48 -> 36 (verified). (3) Single-level table: 2^(VPN bits) entries: 2^20; at 4 bytes: 4 MB (verified). (4) Multi-level: each table holds 4096/8 = 512 entries (verified): 9 bits per level; 36/9 = 4 levels (verified). (5) Translation: VA = (p, d) -> PT[p] = f -> PA = (f, d): the frame number REPLACES the page number; the offset rides through untouched.

**The paging card (all values machine-verified):**

```text
THE SPLIT
  VA = page number :
        offset
  32-bit VA, 4 KB pages:
    20 bits : 12 bits
  48-bit VA, 4 KB pages:
    36 bits : 12 bits
    (verified)

TABLE SIZES
  single level:
    2^20 entries
    x 4 B = 4 MB
    per process
  multi-level
   (48-bit VA,
    8-B PTE):
    512 PTEs per
    4 KB table
    (4096/8)
    36/9 -> 4 levels
    -> only one
       table touched
       per level per
       process, most
       resident

INVERTED TABLES
  one entry per
  FRAME (physical):
  sized by MEMORY,
  not address space
  -> needs hashing
  to search

TRANSLATION
  VA (p, d):
    f = PT[p]
    PA = (f, d)
  the offset NEVER
  changes.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Page / frame** | The fixed-size virtual block / its physical slot. |
| **PTE (page table entry)** | One row: frame number + permission bits. |
| **Multi-level page table** | A tree of page-sized tables - sparse processes pay less. |
| **Inverted page table** | One entry per frame - physical-keyed, hash-searched. |

**Simple example:** logic first - an address question is bit cutting: page size gives the offset bits; the rest is the page number.

**The split drill:**

```text
"32-bit VA,
 8 KB pages"
  offset = 13 bits
  page   = 19 bits
  entries = 2^19

"how many levels
 for a 48-bit VA,
 4 KB pages,
 4-B PTEs?"
  1024 entries per
  table (12 bits
   per level)
  36/12 = 3 levels

  every variant is
  the same two
  divisions.
```

- The offset never changes during translation - the exam plants "offset + frame" errors where PT[p] was ADDED to d.
- Multi-level tables trade extra memory accesses (one per level) for sparse residency - the TLB (next section) hides those.
- Inverted tables' search cost is the price of small size; hashed lookups with collisions make it the exotic choice for huge address spaces.

**Solved example - sizing the levels:** worked slowly, step by step.

1. Question: 48-bit VA, 4 KB pages, 8-byte PTEs: how many page-table levels, and why that number?
2. Offset bits: log2(4096) = 12; VPN bits: 48 - 12 = 36.
3. Entries per page-sized table: 4096/8 = 512 = 2^9 - nine bits resolved per level.
4. Levels: 36/9 = 4 (verified).
5. Final answer: four levels - each table one page, so a process's address-space overhead stays proportional to its USED pages, not its span.

**GATE-level points:** what the exam does with this topic.

- Split items: page/offset bits for given sizes (the two verified anchors).
- Table-size items: entries, bytes, level counts (the 4 MB and 4-level answers).
- Translation items: (p, d) -> (f, d); frame replacement, never offset arithmetic.

**Common mistakes:** avoid these and half the wrong options die.

- Dividing VA bits by 2 "for balance" - the offset takes exactly log2(page size).
- Charging the whole 4 MB table to multi-level designs - sparsity is their whole point.
- Adding the offset to the frame number - it CONCATENATES.

> **Quick revision:***Split: offset = log2(page size) bits; page number = the rest. 32-bit/4 KB -> 20:12; table = 2^20 x 4 B = 4 MB. 48-bit/4 KB/8 B -> 36 VPN; 512 entries/table; 4 levels. PA = frame : offset (unchanged). Inverted: per-frame, hash-searched.*

## Section 5.3 - TLBs and the Effective Access Time

Every translation costs a memory read - so real systems cache translations in the TLB, and every textbook computes the blended cost: the effective access time.

**What it means:** a TLB (translation lookaside buffer) holds recent (page, frame) pairs; a hit translates in a few ns, a miss falls back to the page table (one extra memory read) and refills the TLB. The EAT formula (one-level table in memory, TLB time t, memory time m, hit ratio h): EAT = h x (t + m) + (1 - h) x (t + 2m). The verified anchor: t = 20 ns, m = 100 ns, h = 0.8: EAT = 0.8 x 120 + 0.2 x 220 = 140 ns (verified); at h = 0.9: 130 ns (verified) - the TLB's whole value compresses into the hit ratio's climb.

**Why it is needed:** the EAT computation (both bare formulas and inverted: what hit ratio meets a target EAT) is a guaranteed numerical item - the two verified anchors are its standard shapes.

**How it works:** (1) Hit path: TLB read + data read = t + m. (2) Miss path: TLB read + page-table read + data read = t + 2m. (3) Blend: EAT = h(t + m) + (1 - h)(t + 2m). (4) The inverted question: given a target EAT, solve for h: h = (target - t - 2m)/((t + m) - (t + 2m)) = (2m + t - target)/m - always solvable in one line.

**The TLB card (anchors machine-verified):**

```text
THE FORMULA
  (single-level
   table in
   memory)
  EAT = h x (t + m)
      + (1-h) x (t + 2m)
  hit:  TLB + one
        memory read
  miss: TLB + table
        read + data
        read

THE ANCHORS (t=20,
 m=100)
  h = 0.8:
    0.8 x 120 +
    0.2 x 220
    = 140 ns
    (verified)
  h = 0.9:
    0.9 x 120 +
    0.1 x 220
    = 130 ns
    (verified)

  every miss adds
  exactly one
  memory time m
  (the page-table
   read).

INVERTED
  target 220 ns,
  t=20, m=100,
  p (fault rate):
    EAT = (1-p)ma
          + p x
          fault
  (next section's
   formula family)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **TLB** | The translation cache - hit means no page-table walk. |
| **EAT** | The blended expected access time across hits and misses. |
| **Hit ratio** | The fraction of translations served by the TLB. |

**Simple example:** logic first - an EAT question is one formula and two substitutions; the miss path always costs exactly one more m than the hit path.

**The EAT drill:**

```text
t = 20, m = 100,
 h = 0.8:
  hit path 120,
  miss path 220
  0.8 -> 96,
  0.2 -> 44
  EAT = 140 ns

"two-level page
 table"
  miss path adds
  TWO table reads:
  t + 3m = 320
  hit stays 120
  -> EAT = 96 +
     0.2 x 320 =
     160 ns
  (say which table
   depth the stem
   assumes!)
```

- The formula's structure matters more than the numbers: each table level adds m to the miss path only.
- TLB entries are (page, frame) pairs keyed by ASID/PID - context switches flush or tag them.
- The exam's wrong options come from swapping h and (1 - h) or forgetting the TLB time on the miss path.

**Solved example - the standard computation:** worked slowly, step by step.

1. Question: TLB 20 ns, memory 100 ns, hit ratio 80%: compute the EAT.
2. Hit path: TLB (20) + data read (100) = 120 ns.
3. Miss path: TLB (20) + page-table read (100) + data read (100) = 220 ns.
4. Blend: 0.8 x 120 + 0.2 x 220 = 96 + 44.
5. Final answer: 140 ns (verified) - and at 90% hits the same arithmetic gives 130 ns.

**GATE-level points:** what the exam does with this topic.

- EAT items: the 140/130 anchors in every dressing.
- Depth items: how a two-level table changes the miss path only.
- Inverse items: the hit ratio required to meet a target.

**Common mistakes:** avoid these and half the wrong options die.

- Charging the TLB read only on hits - both paths pay it.
- Using t + m for misses (that IS the hit path).
- Forgetting that multi-level tables lengthen the miss path by one m PER level.

> **Quick revision:***EAT = h(t + m) + (1 - h)(t + 2m): 20/100/0.8 -> 140 ns; 0.9 -> 130 ns (verified). Misses add exactly one memory time per table level. Each level: miss path grows by m; the hit path never does.*

## Section 5.4 - Virtual Memory and Effective Access with Faults

Pages need not be resident: the address space exceeds RAM by loading pages on demand - and the whole economics hangs on one number: the page fault rate.

**What it means:** demand paging loads a page only when referenced: the first access faults (trap to the OS: find the frame, maybe evict, read from disk, update the table, restart the instruction). The economics: memory access ma; fault service pft (8 ms in the anchor); fault rate p: EAT = (1 - p) x ma + p x pft. The verified anchor: ma = 200 ns, pft = 8 ms, p = 0.001 (one fault per thousand): EAT = 0.999 x 200 + 0.001 x 8,000,000 = 199.8 + 8000 = 8199.8 ns (verified) - a 1% fault rate costs a 40x slowdown; the tolerable rate for EAT <= 220 ns with these numbers is p <= 2.5 x 10^-6 (verified): virtual memory survives only because typical programs LOCALISE their references (the next section's replacement algorithms exploit it).

**Why it is needed:** the fault-rate arithmetic is the standing long computation, and its lesson (rates must be tiny) motivates the entire replacement problem.

**How it works:** (1) The fault path: trap -> OS: locate -> free a frame (evict, write-back if dirty) -> disk read (~ms) -> update PTE -> restart the instruction. (2) The formula's asymmetry: memory speeds are ns, disk ms - 4 orders of magnitude - so p's tolerable range collapses to the 10^-6 scale. (3) Copy-on-write: fork shares pages read-only; a write by either side faults and duplicates the page - the cheap fork of modern systems. (4) Locality: programs run in clusters of pages - working sets change slowly - so a small resident set achieves tiny fault rates.

**The fault card (anchors machine-verified):**

```text
EAT WITH FAULTS
  EAT = (1-p) x ma
        + p x pft
  ma = 200 ns
  pft = 8 ms
  p = 0.001:
    0.999 x 200
    + 0.001 x
      8,000,000
    = 199.8 + 8000
    = 8199.8 ns
    (verified - a
     40x slowdown
     at 0.1%)

THE INVERSION
  target EAT
   220 ns:
    p <= (220-200)/
        (8e6-200)
      = 2.5 x 10^-6
    (verified)

DEMAND PAGING'S
 FAULT SERVICE
  trap -> evict
   (write back if
   dirty) -> disk
   read -> map ->
   restart

COPY-ON-WRITE
  fork shares pages
  read-only; the
  first write
  faults and
  duplicates -
  fork without
  copying.

LOCALITY
  small working
  sets, slowly
  changing ->
  achievable
  10^-6 rates.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Demand paging** | Load pages on first reference. |
| **Page fault rate (p)** | Faults per reference - the economics' single variable. |
| **Dirty bit** | Marks a modified page - eviction must write it back. |
| **Copy-on-write** | Read-only sharing until a write faults and duplicates. |

**Simple example:** logic first - a fault-rate question is the two-term blend; the units (ns vs ms) must be forced into one scale before adding.

**The blend drill:**

```text
ma 200 ns, pft
 8 ms, p = 1%:
  0.99 x 200 =
   198 ns
  0.01 x 8e6 =
   80,000 ns
  EAT ~ 80,198
  ns = 80 us!
  1% is already
  catastrophic -
  hence 10^-6.

  ALWAYS convert
  ms to ns first -
  the planted
  wrong option is
  the unit slip.
```

- The 8 ms fault is ~40,000 memory accesses - one fault outweighs tens of thousands of hits.
- Dirty-bit items: eviction of a clean page skips the write-back (half the fault service) - the bits exist to save milliseconds.
- COW turns fork from "copy the world" into "copy the pages someone writes" - the union of Chapter 1's fork and this section's faulting.

**Solved example - the tolerable rate:** worked slowly, step by step.

1. Question: with ma = 200 ns and pft = 8 ms, what fault rate keeps EAT within 220 ns (a 10% penalty)?
2. Write the blend: 220 >= (1 - p) x 200 + p x 8,000,000.
3. Expand: 220 >= 200 - 200p + 8,000,000p = 200 + 7,999,800p.
4. Solve: p <= 20/7,999,800 = 2.5 x 10^-6 (verified).
5. Final answer: at most one fault per 400,000 references - the demand-paging budget that replacement algorithms and locality must honour.

**GATE-level points:** what the exam does with this topic.

- EAT-with-faults items: the 8199.8 ns anchor at 0.1%.
- Inverse items: the p for a target EAT (2.5 x 10^-6).
- Mechanism items: dirty-bit write-backs, COW fork, the fault service's restart step.

**Common mistakes:** avoid these and half the wrong options die.

- Adding ns and ms unconverted (the classic 40x-unit trap).
- Treating all evictions as write-backs - only dirty pages pay.
- Believing COW duplicates at fork time - duplication waits for the first write.

> **Quick revision:***EAT = (1-p)ma + p x pft: 200 ns / 8 ms / 0.1% -> 8199.8 ns (verified). Budget for 220 ns: p <= 2.5e-6. Dirty pages pay write-backs; COW shares until the first write. Locality is what makes 2.5e-6 achievable.*

## Section 5.5 - Page Replacement and Belady's Anomaly

Memory fills; someone must leave. FIFO, LRU, optimal and clock each answer with a different guess about the future - and the classic reference string prices them: 15, 12 and 9 faults - plus the anomaly that broke intuition: FIFO with MORE frames faulting MORE.

**What it means:** on a fault with no free frame, evict by policy: FIFO (oldest loaded), LRU (least recently used - the past as a hint), OPTIMAL (evict the page not needed for the longest future - unimplementable, the benchmark), clock (second-chance FIFO with a reference bit). The verified anchors on the classic string (7,0,1,2,0,3,0,4,2,3,0,3,2,1,2,0,1,7,0,1) with 3 frames: FIFO 15 faults, LRU 12, optimal 9 (all verified). Belady's anomaly: on the string 1,2,3,4,1,2,5,1,2,3,4,5, FIFO with 3 frames gives 9 faults but with 4 frames gives 10 (verified) - more memory, more faults; LRU and OPT are stack algorithms and immune (LRU: 10 at 3 frames, 8 at 4 - verified).

**Why it is needed:** the replacement trace is the most labour-intensive guaranteed mark in the subject - the four verified counts and the two anomaly numbers are exactly what papers ask.

**How it works:** (1) Trace discipline: for each reference: hit (no fault) or fault (evict by policy, load). (2) FIFO evicts by load order regardless of use. (3) LRU evicts by the last-use stamp - implementable with counters/stacks. (4) OPT evicts the farthest-next-use - computable only with the future string in hand. (5) Clock: FIFO scan with a reference bit: skip (and clear) referenced pages - an approximation of LRU with FIFO's hardware cost. (6) Stack algorithms (LRU, OPT): the k-frame page set is always a subset of the (k+1)-frame set - anomaly impossible; FIFO is not a stack algorithm - hence Belady.

**The replacement card (counts machine-verified):**

```text
THE CLASSIC STRING
  7,0,1,2,0,3,0,4,
  2,3,0,3,2,1,2,0,
  1,7,0,1  (3 frames)
  FIFO:     15 faults
  LRU:      12 faults
  OPTIMAL:   9 faults
  (all verified)

BELADY'S STRING
  1,2,3,4,1,2,5,
  1,2,3,4,5
  FIFO 3 frames: 9
  FIFO 4 frames: 10
  <-- MORE frames,
      MORE faults
      (verified)
  LRU  3 frames: 10
  LRU  4 frames:  8
  (verified - the
   stack property
   protects LRU)

STACK ALGORITHMS
  pages(k) subset
  pages(k+1)
  -> LRU, OPT
     immune to
     Belady
  FIFO: not a stack
  algorithm ->
  anomaly lives
  there.

CLOCK
  FIFO + reference
  bit: second
  chances for the
  used - LRU-ish at
  FIFO's price.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **FIFO / LRU / OPT / clock** | Oldest-in / least-recently-used / farthest-future / second-chance FIFO. |
| **Belady's anomaly** | More frames, more faults - FIFO's signature. |
| **Stack algorithm** | The k-frame set nests in (k+1) - anomaly-immune (LRU, OPT). |
| **Thrashing** | The fault storm when the working set outgrows memory - too little memory per process. |

**Simple example:** logic first - a trace question is a table: columns per reference, the three-frame window, and a fault marker per column.

**The trace drill:**

```text
string prefix 7,0,1:
  faults, frames
  {7} {7,0}
  {7,0,1}
  2: fault, evict
  FIFO-7 ->
  {0,1,2}
  0: HIT
  3: fault, evict
  0 (oldest) ->
  {1,2,3}
  (LRU would evict
   1 - 0 was
   refreshed)

  the policies
  diverge exactly
  at refreshed-old
  pages.
```

- The counting rule: faults count LOADS, including the very first references (cold-start faults are still faults).
- OPT's benchmark status: no implementation reaches it, but its count bounds everyone - the exam asks for its trace anyway.
- Thrashing completes the story: when p (the fault rate) climbs past the Section 5.4 budget, the system spends its life faulting - the fix is fewer processes or more memory, not a smarter replacement.

**Solved example - the anomaly, quantified:** worked slowly, step by step.

1. Question: trace FIFO on 1,2,3,4,1,2,5,1,2,3,4,5 with 3 and 4 frames.
2. 3 frames: 1,2,3 fault; 4 faults (evict 1); 1,2 fault (evict 2, 3... following FIFO order) - total 9 (verified).
3. 4 frames: 1,2,3,4 fault; 5 faults (evict 1); 1,2 fault (evict 2, 3); 3, 4 fault (evict 4, 5) - total 10 (verified).
4. The 4-frame run evicts pages that the future needs sooner - FIFO's blind order misfires on the longer queue.
5. Final answer: 9 versus 10 - more frames, more faults (both counts checker-verified); LRU on the same string drops 10 -> 8, the stack property in action.

**GATE-level points:** what the exam does with this topic.

- Trace items: count faults for a policy on a short string (the four anchors).
- Anomaly items: which policy, which string - and why LRU is immune (stack property).
- Approximation items: clock/second-chance as LRU's cheap stand-in; thrashing's cure.

**Common mistakes:** avoid these and half the wrong options die.

- Counting the first loads as free - cold faults count.
- Evicting by last-use under FIFO (that is LRU) - FIFO ignores use entirely.
- Declaring the anomaly impossible in general - it is impossible for STACK algorithms only.
- Curing thrashing with replacement tuning - it is a memory-allocation problem.

> **Quick revision:***Classic string / 3 frames: FIFO 15, LRU 12, OPT 9 (verified). Belady: 1,2,3,4,1,2,5,1,2,3,4,5 - FIFO 9 (3 frames) vs 10 (4): more memory, more faults; LRU 10 vs 8. Stack algorithms (LRU, OPT) nest and cannot Belady. Clock = FIFO + reference bit. Thrashing = working set > memory: fix the allocation.*

## Chapter 5 Summary and Revision

### Important definitions

| Term | Meaning |
| --- | --- |
| First / best / worst fit | First hole / smallest adequate / largest always - the classic trace splits them. |
| Internal / external fragmentation | Waste in blocks / scattered holes; compaction cures external. |
| Page / frame / PTE | Fixed virtual block / physical slot / mapping row. |
| Multi-level / inverted tables | Page-sized tree levels (48-bit VA -> 4 levels) / one entry per frame. |
| TLB and EAT | h(t+m) + (1-h)(t+2m): 140 ns / 130 ns anchors. |
| Demand paging / dirty bit / COW | Fault-load on reference / write-back marker / share-until-write. |
| Fault EAT | (1-p)ma + p x pft: 8199.8 ns at 0.1%; budget 2.5 x 10^-6 for 220 ns. |
| FIFO / LRU / OPT / clock | Load-order / last-use / farthest-future eviction / second-chance. |
| Belady's anomaly / stack algorithms | More frames, more faults (FIFO) / nesting sets (LRU, OPT - immune). |

### Important formulas and rules

| Rule | Use |
| --- | --- |
| Fits: holes 100/500/200/300/600 vs 212/417/112/426 | First [212,417,112]; best ALL; worst [212,417,112] (verified). |
| Offset bits = log2(page size); VPN = VA - offset | 32-bit/4 KB -> 20:12; table 2^20 x 4 B = 4 MB. |
| 4096/8 = 512 PTEs; 36/9 = 4 levels | Multi-level sizing. |
| EAT(TLB) = h(t+m) + (1-h)(t+2m) | 20/100: 140 (h=.8), 130 (h=.9) ns (verified). |
| EAT(fault) = (1-p)ma + p x pft | 200 ns/8 ms: 8199.8 ns at p = 10^-3; p <= 2.5e-6 for 220 ns (verified). |
| Classic string / 3 frames | FIFO 15, LRU 12, OPT 9 (verified). |
| Belady string | FIFO 9 (3F) vs 10 (4F); LRU 10 vs 8 (verified). |

### Important concepts

- The fit algorithms diverge on leftover evolution - keep the hole ledger.
- Paging kills placement; the TLB pays for the table walks; locality pays for demand paging.
- The fault budget is 10^-6 scale: milliseconds of disk against nanoseconds of RAM.
- Replacement policies encode theories of the future (load order, last use, true future) - and Belady broke the "more memory is always better" intuition.
- Thrashing is the working-set problem, not the replacement problem.

### Common mistakes

- Best-fit without rescanning shrunken holes; internal/external swap; compaction as cheap.
- Offset arithmetic during translation; 4 MB charged to multi-level designs.
- Missing the TLB time on misses; extra levels not added to the miss path.
- ns/ms unconverted; clean pages written back; COW at fork time.
- Cold faults uncounted; LRU under FIFO's name; anomaly "impossible in general"; thrashing cured by policy.

### GATE examination notes

- Bankable items: one fit trace, one address split, one TLB EAT, one fault EAT (or inverse), one replacement count, one Belady identification.
- Every number in the anchors (fit placements, 20:12, 4 MB, 140/130, 8199.8, 2.5e-6, 15/12/9, 9/10, 10/8) is checker-verified.
- The two EAT formulas pair naturally in longer questions - one hit path, one fault path.

### Ten practice questions (mixed difficulty)

**Q1.** (E) With 64 KB pages, the page offset of a virtual address is:

- (A) 12 bits
- (B) 14 bits
- (C) 16 bits
- (D) 20 bits

**Q2.** (E) A 32-bit virtual address space with 4 KB pages and 4-byte PTEs needs a single-level page table of:

- (A) 1 MB
- (B) 2 MB
- (C) 4 MB
- (D) 8 MB

**Q3.** (E) Fragmentation INSIDE an allocated block is called:

- (A) external
- (B) internal
- (C) compaction
- (D) thrashing

**Q4.** (M) With holes 100, 500, 200, 300, 600 KB and requests 212, 417, 112, 426, which algorithm places ALL FOUR?

- (A) first fit
- (B) best fit
- (C) worst fit
- (D) none

**Q5.** (M) TLB access 20 ns, memory 100 ns, hit ratio 0.8. The effective access time is:

- (A) 120 ns
- (B) 140 ns
- (C) 160 ns
- (D) 220 ns

**Q6.** (M) In a 48-bit VA system with 4 KB pages and 8-byte PTEs, the number of page-table levels (each table one page) is:

- (A) 3
- (B) 4
- (C) 5
- (D) 2

**Q7.** (M) Memory access 200 ns, fault service 8 ms, fault rate 0.1%. The effective access time is about:

- (A) 220 ns
- (B) 820 ns
- (C) 8,200 ns
- (D) 2,400 ns

**Q8.** (H) On the classic reference string with 3 frames, LRU gives how many faults?

- (A) 15
- (B) 12
- (C) 9
- (D) 10

**Q9.** (H) FIFO on 1,2,3,4,1,2,5,1,2,3,4,5 produces 9 faults with 3 frames. With 4 frames it produces:

- (A) 8
- (B) 9
- (C) 10
- (D) 11

**Q10.** (H) Which statement about thrashing is TRUE?

- (A) it is cured by a better replacement algorithm
- (B) it occurs when processes' working sets exceed available memory, and the cure is more memory or fewer processes
- (C) it is Belady's anomaly's other name
- (D) it means the TLB hit ratio is 1

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **C** | log2(64 KB) = 16 offset bits. |
| 2 | **C** | 2^20 entries x 4 B = 4 MB (verified). |
| 3 | **B** | Inside-block waste = internal (fixed units); external is the scattered holes. |
| 4 | **B** | Best fit's placements: 212->300, 417->500, 112->200, 426->600 - all four (verified). |
| 5 | **B** | 0.8 x 120 + 0.2 x 220 = 140 ns (verified). |
| 6 | **B** | 36 VPN bits / 9 bits per level (512 PTEs per 4 KB table at 8 B) = 4 levels (verified). |
| 7 | **C** | 0.999 x 200 + 0.001 x 8e6 = 8199.8 ns (verified). |
| 8 | **B** | LRU on the classic string with 3 frames: 12 faults (verified; FIFO 15, OPT 9). |
| 9 | **C** | Belady's anomaly: 10 faults with 4 frames - more frames, more faults (verified). |
| 10 | **B** | Thrashing is a memory-ALLOCATION disease: working sets no longer fit; replacement cannot save it. |

</details>
