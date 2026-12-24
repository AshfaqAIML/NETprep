# Chapter 3 - Memory Hierarchy and Input/Output

> Subject: Computer Organisation and Architecture (Section 4 of the CS paper)
> Place in the textbook: Computer Organisation and Architecture Volume, Chapter 3 of 3
> Covers the official topics: memory hierarchy - cache, main memory and secondary storage; I/O interface (interrupt and DMA mode)
> Prepared: 16 December 2026

No memory is both fast and large and cheap - so machines stack memories: a little fast one near the processor, a bigger slower one behind it, a huge slow one behind that. The cache is the top of the stack, virtual memory maps addresses down it, and I/O connects everything beyond the processor's direct reach.

How this chapter works: four lessons. The hierarchy and its locality principle first (with the SRAM/DRAM choice), then cache organisation (mapping, address splits, hit ratios, write policies and replacement), then main memory, virtual memory and secondary storage, and finally the three I/O modes - programmed, interrupt and DMA.

Prerequisites: Chapter 2's stall arithmetic (a miss is just another stall) and Digital Logic Chapter 3 (address bits and binary fields). The exam habit for this chapter: every mapping question splits an address, every performance question averages an access time - all arithmetic, all verifiable, and all of it verified in the project's checker.

## Section 3.1 - Locality and the Memory Hierarchy

Programs revisit what they just used (temporal locality) and touch what is next to it (spatial locality) - the two behaviours that make a small fast memory serve most accesses. The hierarchy exploits them level by level.

**What it means:** the levels: registers (a handful of words, sub-nanosecond), L1/L2/L3 caches (tens of KB to several MB, SRAM, 1-40 cycles), main memory (GBs, DRAM, tens of nanoseconds), secondary storage (disk/SSD, TBs, microseconds to milliseconds). The orderings are approximate but the GAPS are enormous - each level is roughly an order of magnitude (or three) larger and slower than the one above it. SRAM cells (6 transistors, a flip-flop) are fast and expensive; DRAM cells (1 transistor + 1 capacitor, refreshed) are dense and cheap - that is why caches are SRAM and main memory is DRAM.

**Why it is needed:** the hierarchy is the bargain that makes computers affordable at all - and every question about a level's technology (SRAM vs DRAM) or its price arithmetic (averages, next lesson) stands on this picture.

**How it works:** (1) Temporal locality: reuse soon after use - recently accessed lines are kept. (2) Spatial locality: nearby addresses arrive together - blocks (lines) of 16-128 bytes move as units. (3) Inclusion: each level holds a subset of the one below. (4) The performance question: what fraction of accesses does the small level catch - the hit ratio - which prices everything in the next lesson. (5) Interleaving: spread consecutive words across memory banks so sequential access overlaps banks - bandwidth without faster cells.

**The hierarchy card (sizes and times are typical orders):**

```text
LEVEL        SIZE (typical)  TIME (typical)
registers    ~32 words      < 1 cycle
L1 cache     32-64 KB       1-4 cycles (SRAM)
L2 cache     256 KB-1 MB    ~10 cycles (SRAM)
L3 cache     4-32 MB        ~40 cycles (SRAM)
main memory  4-64 GB        ~50-100 ns (DRAM)
SSD          TBs            ~100 us
HDD          TBs            ~5-10 ms
(the GAPS are the story: each
step down multiplies capacity
and slows access by 10x or
more - approximate figures,
the point is the ordering)

SRAM vs DRAM
  SRAM: 6T cell (a flip-flop),
        no refresh, fast, big
        cell -> expensive: CACHE
  DRAM: 1T + 1C cell (charge on
        a capacitor), refreshed
        periodically, small cell
        -> dense: MAIN MEMORY

LOCALITY, SEEN IN A LOOP
  for i in range(n):
      s = s + a[i]      # a[i],
                        # a[i+1]...
  a[i] is used once
  (temporal: s), but a[i+1]
  arrives right after a[i]
  (spatial: the array sweep) -
  a 64-byte line carries 16
  consecutive ints per miss.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Temporal locality** | a location used now is likely used again soon - the justification for keeping recent lines in cache. |
| **Spatial locality** |  neighbours of a used location are likely used soon - the justification for multi-byte blocks/lines. |
| **Memory hierarchy** | registers -> caches (SRAM) -> main memory (DRAM) -> secondary storage; each level smaller, faster and costlier per byte than the one below. |
| **SRAM / DRAM** | flip-flop cell (fast, 6T, no refresh, cache-grade) versus capacitor cell (dense, 1T1C, refreshed, memory-grade). |
| **Memory interleaving** | consecutive words spread across banks; sequential streams overlap bank accesses - bandwidth without faster cells. |
| **Hit ratio** | fraction of accesses the level catches - the number every hierarchy performance question turns on. |

**Simple example:** logic first - for any two-level question, name the hit ratio and the two times; everything else is one weighted average away.

**The averaging idea, previewed:**

```text
"If the cache catches 95% of
 accesses in 1 ns and a miss
 costs 100 ns extra, what is the
 average access time?"

AMAT = 0.95 x 1
     + 0.05 x (1 + 100)
     = 0.95 + 5.05
     = 6 ns

THE INTUITION
  the 5% misses contribute 84% of
  the time (5.05 of 6 ns) - rare
  events dominate averages when
  the penalty is 100x.  That is
  the whole subject's tension:
  push the hit ratio up or the
  penalty down.  (Full treatment
  in Lesson 3.2; verified by
  computation.)
```

- Block size is a locality bet: too small wastes spatial locality; too large dilutes the cache with data never used (and lengthens transfers).
- The hierarchy works because miss ratios compound down: a 95% L1 rate and an 80% L2 rate leave DRAM serving only 1% of accesses.
- Interleaving hides bank latency: 4 banks with staggered accesses can deliver 4 words in little more than 1 word's latency.
- Every level's technology choice is the SRAM/DRAM trade at a different budget: speed when small, density when large.

**Solved example - reading the locality of a loop:** worked slowly, step by step.

1. Question: which variables of 'for i: s = s + a[i]' show temporal locality, and which show spatial?
2. s is read and written every iteration - reused immediately: temporal locality.
3. a[i] is touched once per pass, but a[i+1] follows a[i] in memory: spatial locality.
4. So the cache keeps s in a register or line (temporal) and fetches a[] in 64-byte lines (spatial).
5. Final answer: s - temporal; a[] - spatial; the two localities are served by two different mechanisms.

**Solved example - choosing the technology:** worked slowly, step by step.

1. Question: why are caches built from SRAM and main memory from DRAM?
2. Caches are small (KB-MB) and speed is everything - SRAM's fast flip-flop cell wins, cost per byte is tolerable at that size.
3. Main memory is large (GB) and density is everything - DRAM's 1-transistor cell is far smaller, so capacity per chip is far higher.
4. The DRAM refresh penalty (charge leaks) is amortised by row-buffered access - acceptable at memory speed, fatal at cache speed.
5. Final answer: SRAM for small-and-fast, DRAM for large-and-dense - the budget decides, at every level.

**GATE-level points:** what the exam does with this topic.

- Locality items: classify a given access pattern as temporal or spatial (the loop example is the standard form).
- Technology items: SRAM (6T, fast, cache) versus DRAM (1T1C, refreshed, main memory) - a standing matching question.
- Hierarchy ordering items: speed, size and cost per byte move together or apart in fixed directions - memorise the table's three monotonicities.

**Common mistakes:** avoid these and half the wrong options die.

- Treating the level sizes/times as exact constants - they are typical orders; the ORDERING is what the syllabus tests.
- Believing DRAM's refresh makes it unusable - refresh is periodic and amortised; density is the point.
- Confusing spatial locality with temporal: NEIGHBOURS used soon is spatial; THE SAME location used soon is temporal.
- Forgetting inclusion: the cache holds a copy of a subset of memory - it is not extra memory.

> **Quick revision:** *Levels: registers -> L1/L2/L3 (SRAM) -> DRAM -> SSD/HDD; sizes grow, times grow ~10x+ per step. Temporal: reuse soon (s in the loop); spatial: neighbours next (a[i] sweep). SRAM 6T fast/no-refresh; DRAM 1T1C dense/refreshed. Hit ratio is the master number; 95%/1 ns/100 ns -> 6 ns.*

## Section 3.2 - Cache Organisation

Where a block lives in the cache is a placement policy: exactly one place (direct-mapped), anywhere (fully associative), or a small set of places (set-associative). The address splits accordingly - and hit ratios, write policies and replacement rules complete the design.

**What it means:** a 32-bit address, a 16 KB cache with 16-byte blocks has 1024 lines: offset 4 bits (byte in block), index 10 bits (which line), tag 18 bits (is it the right block). Address 0x12345678 splits as tag 0x48D1, index 0x167, offset 0x8. Direct-mapped: one candidate line, cheap, conflict-prone. Fully associative: any line, tag = address 28 bits, expensive to search. K-way set-associative: k candidates per set - a 2-way 16 KB cache has 512 sets, index 9 bits, tag 19 bits. AMAT = hit time + miss rate x miss penalty. Replacement: LRU, FIFO, random; write policies: write-through (memory always fresh, many writes) versus write-back (dirty bit, one write on eviction).

**Why it is needed:** address-split and AMAT questions are the section's most exact numericals; the mapping trade-offs and replacement simulations are the standard two-mark concepts - Belady's anomaly is a named result GATE expects you to know.

**How it works:** (1) Split the address: offset = log2(block size), index = log2(lines or sets), tag = the rest. (2) Count comparisons: direct-mapped 1, k-way k, fully associative = all lines. (3) AMAT = t_hit + (1 - h) x penalty (or the fully expanded h x t_hit + (1-h) x (t_hit + t_miss)). (4) Replacement: simulate the reference string - count misses. (5) Writes: write-through + write buffer, or write-back + dirty bit; write-allocate loads the line on a write miss, no-write-allocate writes around the cache.

**The address splits (machine-verified):**

```text
CONFIG: 32-bit address, 16 KB
cache, 16-byte blocks, direct-mapped

  block size 16 B -> offset = 4
  lines = 16 KB / 16 B = 1024
        = 2^10 -> index = 10
  tag = 32 - 10 - 4 = 18 bits

ADDRESS 0x12345678
  binary: 0001 0010 0011 0100
          0101 0110 0111 1000
  tag (18) index (10) offset (4)
  = 010010001101000101 | 0110 0111
    0111 | 1000
  tag = 0x48D1
  index = 0x167 (= 359)
  offset = 0x8

2-WAY SET-ASSOCIATIVE (same cache)
  sets = 1024 / 2 = 512 = 2^9
  index = 9, tag = 19, offset 4
  address -> tag 0x91A2, index
  0x167, offset 0x8 (2 candidates
  per set, 2 comparators)

FULLY ASSOCIATIVE (same capacity)
  no index: tag = 28 bits, all
  1024 lines are candidates
  (1024 comparators - or a search)

THE HARDWARE LESSON
  direct: 1 comparator
  2-way: 2   |  fully: 1024
  associativity buys fewer
  conflicts with more hardware.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Direct-mapped cache** | each block has exactly one home line: index bits select it; fast, but conflict misses when two hot blocks share a line. |
| **Set-associative cache** | each block maps to a set of k lines: k candidates, k comparators - the compromise everyone ships. |
| **Fully associative cache** | a block may live anywhere: tag comparison against all lines - the ideal placement, the worst search cost. |
| **Tag / index / offset** | the address split: offset = log2 block size; index = log2 (lines or sets); tag = the remaining (checking) bits. |
| **AMAT** | average memory access time = hit time + miss rate x miss penalty: 1 + 0.05 x 100 = 6 ns in this chapter's anchor. |
| **Write-through / write-back** | every write goes to memory immediately (simple, heavy traffic) versus write the line only on eviction, tracked by a dirty bit (light traffic, stale memory risk). |
| **Belady's anomaly** | FIFO replacement can miss MORE with a larger cache - 9 misses with 3 frames, 10 with 4 on the classic string; LRU never shows this. |

**Simple example:** logic first - any mapping question is the split: block size gives offset, line/set count gives index, the rest is tag; write the three numbers before touching the options.

**Replacement, simulated (machine-verified):**

```text
REFERENCE STRING: 1 2 3 4 1 2 5
                      1 2 3 4 5

FIFO, 3 FRAMES        FIFO, 4 FRAMES
 1 M [1]                1 M [1]
 2 M [1,2]              2 M [1,2]
 3 M [1,2,3]            3 M [1,2,3]
 4 M evict 1 [2,3,4]    4 M [1,2,3,4]
 1 M evict 2 [3,4,1]    1 H
 2 M evict 3 [4,1,2]    2 H
 5 M evict 4 [1,2,5]    5 M evict 1 [2,3,4,5]
 1 H                    1 M evict 2 [3,4,5,1]
 2 H                    2 M evict 3 [4,5,1,2]
 3 M evict 5 [1,2,3]    3 M evict 4 [5,1,2,3]
 4 M evict 1 [2,3,4]    4 M evict 5 [1,2,3,4]
 5 M evict 2 [3,4,5]    5 M evict 1 [2,3,4,5]
 TOTAL: 9 misses        TOTAL: 10 misses

BELADY'S ANOMALY: adding a
frame INCREASED the misses
(9 -> 10).  LRU on the same
string: 10 misses with 3
frames, 8 with 4 - no anomaly
(stack property).  (All four
counts verified by
simulation.)
```

- Conflict misses are the direct-mapped tax: two hot blocks fighting for one line; a second way (2-way) ends the fight.
- The dirty bit is write-back's ledger: a line leaves memory fresh only if it was never written - eviction writes happen only for dirty lines.
- Write-allocate vs no-write-allocate: loads the block on a write miss (typical with write-back) versus writes around the cache (typical with write-through).
- Multi-level AMAT nests the formula: AMAT = t_L1 + m1 x (t_L2 + m2 x t_mem) - the same average one level down.

**Solved example - the address split, end to end:** worked slowly, step by step.

1. Question: a 32-bit machine, 16 KB direct-mapped cache, 16-byte blocks. Split address 0x12345678.
2. Offset = log2(16) = 4 bits; lines = 16 KB / 16 B = 1024, index = 10 bits; tag = 32 - 10 - 4 = 18 bits.
3. Offset: low 4 bits of 0x...0111 1000 = 0x8.
4. Index: next 10 bits = 0x167 (359); tag: remaining 18 bits = 0x48D1.
5. Final answer: tag 0x48D1, index 0x167, offset 0x8 - the cache compares the tag of line 359 (machine-verified).

**Solved example - the AMAT computation:** worked slowly, step by step.

1. Question: hit time 1 ns, miss penalty 100 ns, hit ratio 95%. Find AMAT.
2. AMAT = hit time + miss rate x penalty.
3. AMAT = 1 + 0.05 x 100 = 1 + 5 = 6 ns.
4. The expanded form agrees: 0.95 x 1 + 0.05 x 101 = 0.95 + 5.05 = 6 ns.
5. Final answer: 6 ns - and the misses, 5% of accesses, cause 5 of the 6 ns (verified by computation).

**GATE-level points:** what the exam does with this topic.

- Split items: tag/index/offset for a given config (the 0x12345678 walkthrough is the template); also line and set counts.
- AMAT items: hit time + miss rate x penalty, single or multi-level; and the hit-ratio-from-miss-count inversion.
- Policy items: write-through vs write-back (dirty bit, traffic), LRU vs FIFO (Belady's anomaly as the named result), write-allocate questions.

**Common mistakes:** avoid these and half the wrong options die.

- Using the cache size instead of the line count for the index width - divide by block size first.
- Forgetting that 2-way HALVES the sets: index drops by one bit, tag gains one.
- Computing AMAT as hit rate x hit time + miss rate x miss time - the miss path also PAYS the hit time (the lookup precedes the miss).
- Assuming more frames always means fewer misses - Belady's FIFO anomaly is the counterexample the examiners love.

> **Quick revision:** *Split: offset = log2(block), index = log2(lines/sets), tag = rest. 16 KB/16 B: 1024 lines, 18/10/4; 0x12345678 -> tag 0x48D1, index 0x167, offset 0x8; 2-way: 512 sets, 19/9/4. AMAT = t + (1-h)xpenalty = 1 + 0.05x100 = 6 ns. Write-through (fresh, heavy) vs write-back (dirty bit, light). Belady: FIFO 3 frames 9 misses < 4 frames 10; LRU 10 -> 8 (no anomaly).*

## Section 3.3 - Virtual Memory and Secondary Storage

Virtual memory gives every program a huge private address space, mapped onto a smaller physical one page by page - the TLB caches the mapping. Below DRAM, disks hold the overflow; their mechanics (seek, rotation, transfer) price every access in milliseconds.

**What it means:** the MMU translates virtual page numbers (VPN) to physical frame numbers via page tables; a 48-bit VA with 4 KB pages has a 36-bit VPN, and at 8 bytes per entry a flat page table would need 2^36 x 8 B = 512 GiB - hence multi-level tables and TLBs. The TLB caches translations: with 90% hit rate, 2 ns TLB and 100 ns memory, EAT = 0.9 x (2 + 100) + 0.1 x (2 + 100 + 100) = 112 ns. Disks: access time = seek + rotational latency + transfer; at 7200 RPM the average rotation is 8.33/2 = 4.17 ms.

**Why it is needed:** TLB effective-access-time and disk-timing questions are classic exact-arithmetic items; the page-table sizing explains WHY the TLB exists at all.

**How it works:** (1) Page size 4 KB = 2^12: the low 12 VA bits are the page offset (never translated). (2) TLB hit: one memory access after the 2 ns lookup; miss: the page table walk (another memory access) before the data access. (3) Disk: 7200 RPM = 8.33 ms per rotation, average latency half of that; transfer = bytes / rate. (4) Page faults push the principle to the limit: the penalty is milliseconds, so the OS pages in bulk and schedules around faults.

**The translation card (machine-verified):**

```text
PAGE TABLE SIZING (the WHY)
  48-bit VA, 4 KB pages:
    VPN = 48 - 12 = 36 bits
    entries = 2^36 = 6.9 x 10^9
    8 B each -> flat table
    = 2^36 x 8 B = 512 GiB
  -> multi-level tables (only
    the used portions exist) +
    a TLB to hide the walks

TLB EFFECTIVE ACCESS TIME
  TLB lookup: 2 ns (hit 90%)
  memory access: 100 ns
  hit:  2 + 100        = 102 ns
  miss: 2 + 100 (walk) + 100 (data)
                      = 202 ns
  EAT = 0.9 x 102 + 0.1 x 202
      = 91.8 + 20.2 = 112 ns

DISK ACCESS TIME (7200 RPM)
  rotation = 60 / 7200 = 8.33 ms
  avg latency = 8.33 / 2 = 4.17 ms
  seek = 8 ms (given)
  transfer 1 MB at 100 MB/s = 10 ms
  total = 8 + 4.17 + 10 = 22.17 ms
  (all values verified by
  computation)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Virtual memory** | each program's private address space, mapped onto physical frames page by page - isolation plus oversubscription. |
| **Page / page table** | fixed-size block (4 KB typical) of the mapping; the page table holds the VPN-to-frame translations plus permission bits. |
| **TLB (translation lookaside buffer)** | a cache of recent translations inside the MMU - without it every access would pay a page-table walk. |
| **Effective access time** | the weighted average over TLB hits and misses: 0.9 x 102 + 0.1 x 202 = 112 ns in the anchor. |
| **Seek / rotational latency / transfer** | the disk's three delays: arm movement, waiting for the sector to spin by, and reading the bytes. |
| **Page fault** | the accessed page is not in memory: the millisecond-scale miss that makes the OS page in bulk and schedule around faults. |

**Simple example:** logic first - translation questions are two-branch weighted averages (TLB hit/miss); disk questions are three added terms; both are single-formula arithmetic.

**The TLB worksheet:**

```text
"TLB access 20 ns, memory 100
 ns, TLB hit rate 80%.  EAT?"

hit  = 20 + 100 = 120 ns
miss = 20 + 100 + 100 = 220 ns
EAT  = 0.8 x 120 + 0.2 x 220
     = 96 + 44 = 140 ns

THE PATTERN (identical every
 time):
  EAT = h(t_tlb + t_mem)
        + (1-h)(t_tlb + 2 t_mem)
expand carefully when the
question gives a WALK cost
different from t_mem - read
whether the page table itself
is cached.

CHECK THE BOUNDS
  EAT must lie between the pure
  hit time (120) and the pure
  miss time (220): 140 does.
```

- The page offset (low 12 bits for 4 KB pages) is never translated - virtual and physical addresses share it.
- Multi-level tables trade walk depth for table size: only used regions occupy memory (the 512 GiB flat table is the reductio).
- Disk arithmetic: 5400 RPM -> 5.56 ms rotation; 7200 -> 8.33; 10,000 -> 6.0 - the latency is always half the rotation.
- SSDs remove seek and rotation, leaving (large) transfer - the reason the hierarchy's bottom is speeding up.

**Solved example - the TLB average:** worked slowly, step by step.

1. Question: TLB lookup 2 ns, memory 100 ns, TLB hit rate 90%. Find the effective access time.
2. TLB hit path: 2 + 100 = 102 ns (translation, then data).
3. TLB miss path: 2 + 100 (page-table walk) + 100 (data) = 202 ns.
4. EAT = 0.9 x 102 + 0.1 x 202 = 91.8 + 20.2 = 112 ns.
5. Final answer: 112 ns - between the pure hit (102) and pure miss (202) times, as any average must be (verified).

**Solved example - the disk access time:** worked slowly, step by step.

1. Question: a 7200 RPM disk with 8 ms average seek, 100 MB/s transfer rate. Time to read 1 MB?
2. Rotation period = 60 / 7200 = 8.33 ms; average latency (half a rotation) = 4.17 ms.
3. Transfer = 1 MB / 100 MB/s = 10 ms.
4. Total = seek 8 + latency 4.17 + transfer 10 = 22.17 ms.
5. Final answer: 22.17 ms - note the transfer alone nearly equals seek + latency: streaming reads amortise positioning (verified).

**GATE-level points:** what the exam does with this topic.

- TLB items: the two-branch average (sometimes with a different walk cost); the bound check (between hit and miss times) catches slips.
- Page-table items: entries = virtual space / page size; table size = entries x PTE width; then the multi-level observation.
- Disk items: seek + latency + transfer with the RPM-to-latency conversion (half the rotation period) - always three terms.

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting the page-table walk's own memory access in the TLB-miss branch - three terms, not two.
- Using the FULL rotation as average latency - it is half (the sector is on average half a turn away).
- Translating the page offset - it is copied, never translated.
- Quoting page-table sizes in bytes when asked in GiB - 2^36 x 8 B = 512 GiB exactly (powers of two).

> **Quick revision:** *4 KB page -> 12 offset bits; 48-bit VA -> 36-bit VPN; flat table 2^36 x 8 B = 512 GiB -> multi-level + TLB. EAT = h(t_tlb+t_mem) + (1-h)(t_tlb+2 t_mem): 0.9x102 + 0.1x202 = 112 ns; variant 20/100/80% -> 140 ns. Disk: seek + rotation/2 + transfer: 7200 RPM -> 4.17 ms; anchor total 22.17 ms.*

## Section 3.4 - Input/Output: Programmed, Interrupt and DMA

The processor talks to devices through three protocols: poll (the CPU asks, in a loop), interrupt (the device calls), and DMA (a controller moves data while the CPU works). Each is priced by who waits - and the arithmetic decides which to use when.

**What it means:** programmed I/O: the CPU polls a status register until the device is ready - simplest, but the CPU spins. Interrupt-driven: the device signals, the CPU jumps to a handler (vector table, priority, masking) - the CPU is free between events. DMA: a DMA controller transfers a whole block between device and memory on its own, stealing bus cycles from the CPU (cycle stealing) or taking the bus in a burst; the CPU only sets up and gets one completion interrupt. Anchor arithmetic: moving 8 KB (2048 words) by word-interrupts at 200 cycles each costs 409,600 CPU cycles; by DMA it costs 2048 stolen bus cycles plus one interrupt.

**Why it is needed:** the I/O mode choice is a cost question with exact answers, and GATE asks both the CPU-fraction computations and the mechanism facts (vectors, priorities, cycle stealing versus burst).

**How it works:** (1) Polling cost = transfer rate x poll cycles per transfer: a 1 MB/s device in 4-byte words at 20 cycles per poll = 250,000 x 20 = 5 x 10^6 cycles/s = 0.25% of a 2 GHz CPU. (2) Interrupt cost = transfer rate x handler cycles: 250,000 x 200 = 5 x 10^7 cycles/s = 2.5% - for FAST devices polling can be cheaper (no context switch). (3) DMA: the controller arbitrates for the bus; cycle stealing takes one bus slot per word; burst takes them all at once. (4) Priority: higher-priority interrupts preempt lower ones; masking gates them; the vector tells the CPU where the handler lives.

**The I/O mode card (every number machine-verified):**

```text
PROGRAMMED I/O (POLLING)
  CPU: "ready?" - loop until yes
  cost: 20 cycles per poll
  1 MB/s device, 4 B words ->
  250,000 polls/s x 20 cycles
  = 5 x 10^6 cycles/s
  = 0.25% of a 2 GHz CPU

INTERRUPT-DRIVEN
  device signals; CPU saves
  state, vectors to the ISR,
  services, restores
  cost: 200 cycles per transfer
  250,000 x 200 = 5 x 10^7
  cycles/s = 2.5% of the CPU
  (for this FAST device polling
  was cheaper - interrupts win
  on slow, irregular events)

DMA
  CPU programs the controller:
  source, destination, count;
  the DMA engine moves the
  block, then ONE completion
  interrupt
  8 KB block = 2048 words:
    by word interrupts: 2048 x
      200 = 409,600 CPU cycles
    by DMA: 2048 stolen bus
      cycles + 1 interrupt (~
      200 cycles) - about 1000x
      less CPU involvement

MODES OF DMA
  burst: controller takes the
    bus for the whole block
    (CPU stalls throughout)
  cycle stealing: one bus cycle
    per word, interleaved with
    the CPU (2048 steals here)
  transparent: uses only idle
    bus cycles (CPU never waits,
    slowest transfer)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Programmed I/O (polling)** | the CPU busy-waits on a device status register: zero hardware, all CPU - fine for slow or urgent-quick devices. |
| **Interrupt** | the device raises a line; the CPU finishes its instruction, saves state, vectors to the handler, and returns - event-driven CPU sharing. |
| **Interrupt vector / priority / masking** | the vector indexes the handler address; priority orders simultaneous requests (higher preempts lower); masking gates lines off. |
| **DMA (direct memory access)** | a controller transfers a block between device and memory without the CPU, under programmed setup - one interrupt per block, not per word. |
| **Cycle stealing** | the DMA controller takes one bus cycle per word from the CPU - a 2048-word block steals 2048 bus cycles. |
| **Burst (block) mode** | the controller holds the bus for the entire transfer - fastest DMA, but the CPU stalls throughout. |

**Simple example:** logic first - price the question: per-transfer CPU cost x transfer rate = CPU fraction; DMA replaces per-word costs with per-block costs.

**Pricing the three modes:**

```text
DEVICE: 1 MB/s, 4-byte words
CPU: 2 GHz (0.5 ns/cycle)

  polling (20 cyc/poll):
    250,000/s x 20 = 5x10^6 c/s
    -> 0.25% CPU
  interrupts (200 cyc/intr):
    250,000/s x 200 = 5x10^7 c/s
    -> 2.5% CPU
  DMA (8 KB blocks, 1 setup +
    1 completion, ~1000 cycles
    each, plus steals):
    128 blocks/s x 2000 = 2.6x10^5
    c/s -> 0.013% CPU
    + 2048 steals per block x
      128 = 262,144 stolen bus
      cycles/s (bus, not CPU)

THE LESSON
  fast devices: polling beats
    interrupts (no handler
    overhead)
  slow devices: interrupts win
    (the CPU sleeps between
    events)
  bulk transfers: DMA wins by
    three orders of magnitude
  (all four numbers verified
  by computation)
```

- The interrupt sequence: finish current instruction -> save PC/status -> load handler PC from the vector table -> execute ISR -> restore and return.
- Vectored interrupts skip the polling of devices; priority hardware decides WHO wins when several lines rise together.
- DMA's cycle stealing competes for the BUS, not the CPU - a memory-bound CPU still slows (its bus slots are taken).
- I/O-mapped versus memory-mapped interfaces: separate port addresses versus ordinary memory addresses for device registers.

**Solved example - the polling fraction:** worked slowly, step by step.

1. Question: a 1 MB/s device transfers 4-byte words; each poll costs 20 cycles on a 2 GHz CPU. What fraction of the CPU does polling consume?
2. Transfers per second: 1 MB/s / 4 B = 250,000.
3. Cycles per second: 250,000 x 20 = 5 x 10^6.
4. Fraction: 5 x 10^6 / 2 x 10^9 = 0.0025 = 0.25%.
5. Final answer: 0.25% of the CPU - and the same device at 200 cycles per interrupt would cost 2.5%: polling wins here (verified).

**Solved example - the DMA saving:** worked slowly, step by step.

1. Question: an 8 KB block moves to memory. Compare word-at-a-time interrupts (200 cycles each) with DMA (2048 stolen bus cycles + one 200-cycle completion interrupt).
2. Interrupt route: 2048 words x 200 cycles = 409,600 CPU cycles.
3. DMA route: 2048 stolen BUS cycles (the CPU loses only those slots) + 1 x 200 CPU cycles.
4. CPU involvement: 409,600 cycles versus about 200 - a factor of about 2000 less.
5. Final answer: interrupts cost 409,600 CPU cycles; DMA about 200 - the per-word to per-block change is the whole game (verified).

**GATE-level points:** what the exam does with this topic.

- Three families: CPU-fraction computations (poll/interrupt), DMA cycle counts (words = block/word-size; steals), and mechanism facts (vector, priority, masking, burst vs cycle stealing vs transparent).
- The comparison trap: 'interrupts are always better' is false - the 0.25% vs 2.5% anchor is the counterexample GATE builds options around.
- Mode-matching items: keyboard -> interrupt; video frame -> DMA; a one-word status read -> programmed I/O.

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting to divide the data rate by the word size before multiplying per-transfer costs.
- Counting DMA steals in CPU cycles - they are BUS cycles; the CPU only stalls when it needs the bus.
- Believing the ISR runs with interrupts always disabled - handlers often enable higher priorities (nesting).
- Confusing burst mode with cycle stealing: burst takes the bus entirely; stealing interleaves one cycle at a time.

> **Quick revision:** *Polling: 250K/s x 20 = 0.25% of 2 GHz. Interrupts: x200 -> 2.5% (fast device: polling wins; slow: interrupts). Interrupt: finish instruction, save, vector, ISR, restore. DMA: setup + block + 1 interrupt; 8 KB = 2048 words: 2048 steals (cycle stealing) or full-bus burst; 409,600 interrupt cycles vs ~200 DMA CPU cycles. Transparent DMA uses idle cycles only.*

## Chapter 3 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Temporal locality** | a location used now is likely used again soon - the justification for keeping recent lines in cache. |
| **Spatial locality** |  neighbours of a used location are likely used soon - the justification for multi-byte blocks/lines. |
| **Memory hierarchy** | registers -> caches (SRAM) -> main memory (DRAM) -> secondary storage; each level smaller, faster and costlier per byte than the one below. |
| **SRAM / DRAM** | flip-flop cell (fast, 6T, no refresh, cache-grade) versus capacitor cell (dense, 1T1C, refreshed, memory-grade). |
| **Memory interleaving** | consecutive words spread across banks; sequential streams overlap bank accesses - bandwidth without faster cells. |
| **Hit ratio** | fraction of accesses the level catches - the number every hierarchy performance question turns on. |
| **Direct-mapped cache** | each block has exactly one home line: index bits select it; fast, but conflict misses when two hot blocks share a line. |
| **Set-associative cache** | each block maps to a set of k lines: k candidates, k comparators - the compromise everyone ships. |
| **Fully associative cache** | a block may live anywhere: tag comparison against all lines - the ideal placement, the worst search cost. |
| **Tag / index / offset** | the address split: offset = log2 block size; index = log2 (lines or sets); tag = the remaining (checking) bits. |
| **AMAT** | average memory access time = hit time + miss rate x miss penalty: 1 + 0.05 x 100 = 6 ns in this chapter's anchor. |
| **Write-through / write-back** | every write goes to memory immediately (simple, heavy traffic) versus write the line only on eviction, tracked by a dirty bit (light traffic, stale memory risk). |
| **Belady's anomaly** | FIFO replacement can miss MORE with a larger cache - 9 misses with 3 frames, 10 with 4 on the classic string; LRU never shows this. |
| **Virtual memory** | each program's private address space, mapped onto physical frames page by page - isolation plus oversubscription. |
| **Page / page table** | fixed-size block (4 KB typical) of the mapping; the page table holds the VPN-to-frame translations plus permission bits. |
| **TLB (translation lookaside buffer)** | a cache of recent translations inside the MMU - without it every access would pay a page-table walk. |
| **Effective access time** | the weighted average over TLB hits and misses: 0.9 x 102 + 0.1 x 202 = 112 ns in the anchor. |
| **Seek / rotational latency / transfer** | the disk's three delays: arm movement, waiting for the sector to spin by, and reading the bytes. |
| **Page fault** | the accessed page is not in memory: the millisecond-scale miss that makes the OS page in bulk and schedule around faults. |
| **Programmed I/O (polling)** | the CPU busy-waits on a device status register: zero hardware, all CPU - fine for slow or urgent-quick devices. |
| **Interrupt** | the device raises a line; the CPU finishes its instruction, saves state, vectors to the handler, and returns - event-driven CPU sharing. |
| **Interrupt vector / priority / masking** | the vector indexes the handler address; priority orders simultaneous requests (higher preempts lower); masking gates lines off. |
| **DMA (direct memory access)** | a controller transfers a block between device and memory without the CPU, under programmed setup - one interrupt per block, not per word. |
| **Cycle stealing** | the DMA controller takes one bus cycle per word from the CPU - a 2048-word block steals 2048 bus cycles. |
| **Burst (block) mode** | the controller holds the bus for the entire transfer - fastest DMA, but the CPU stalls throughout. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Address split** | offset = log2(block size); index = log2(lines or sets); tag = remaining bits. 16 KB, 16 B blocks: 1024 lines -> 18/10/4 bits; 0x12345678 -> tag 0x48D1, index 0x167, offset 0x8; 2-way: 512 sets -> 19/9/4. |
| **AMAT** | hit time + miss rate x penalty = 1 + 0.05 x 100 = 6 ns; multi-level nests the same form. |
| **Replacement** | reference 1 2 3 4 1 2 5 1 2 3 4 5: FIFO 3 frames = 9 misses, 4 frames = 10 (Belady's anomaly); LRU 10 with 3, 8 with 4 (no anomaly). |
| **Write policies** | write-through: every store to memory (write buffer); write-back: dirty-bit lines written on eviction; write-allocate loads on write misses. |
| **Virtual memory** | 4 KB page -> 12 offset bits; 48-bit VA -> 2^36 entries x 8 B = 512 GiB flat table -> multi-level + TLB. |
| **TLB effective access time** | h(t_tlb + t_mem) + (1-h)(t_tlb + 2 x t_mem): 0.9 x 102 + 0.1 x 202 = 112 ns (2 ns TLB, 100 ns memory, 90%); variant 20/100/80% -> 140 ns. |
| **Disk access time** | seek + rotation/2 + transfer: 7200 RPM -> 8.33 ms rotation, 4.17 ms average latency; anchor 8 + 4.17 + 10 = 22.17 ms. |
| **I/O CPU fractions** | polling: 250,000/s x 20 cycles = 0.25% of 2 GHz; interrupts: x 200 = 2.5%; DMA 8 KB: 2048 stolen bus cycles, ~200 CPU cycles vs 409,600 interrupt cycles. |

### Important concepts

- Locality (temporal and spatial) is why a small fast level can serve most accesses.
- Mapping trades comparators against conflicts: direct (1), k-way (k), fully associative (all lines).
- AMAT prices misses: rare events dominate when the penalty is 100x.
- Belady's anomaly belongs to FIFO; LRU's stack property forbids it.
- Virtual memory isolates and oversubscribes; the TLB hides translation; multi-level tables keep the page table itself affordable.
- I/O modes price differently: per-poll, per-interrupt, per-block (DMA) - fast devices can favour polling; bulk transfers always favour DMA.

### Common mistakes

- Treating the level sizes/times as exact constants - they are typical orders; the ORDERING is what the syllabus tests.
- Believing DRAM's refresh makes it unusable - refresh is periodic and amortised; density is the point.
- Confusing spatial locality with temporal: NEIGHBOURS used soon is spatial; THE SAME location used soon is temporal.
- Forgetting inclusion: the cache holds a copy of a subset of memory - it is not extra memory.
- Using the cache size instead of the line count for the index width - divide by block size first.
- Forgetting that 2-way HALVES the sets: index drops by one bit, tag gains one.
- Computing AMAT as hit rate x hit time + miss rate x miss time - the miss path also PAYS the hit time (the lookup precedes the miss).
- Assuming more frames always means fewer misses - Belady's FIFO anomaly is the counterexample the examiners love.
- Forgetting the page-table walk's own memory access in the TLB-miss branch - three terms, not two.
- Using the FULL rotation as average latency - it is half (the sector is on average half a turn away).
- Translating the page offset - it is copied, never translated.
- Quoting page-table sizes in bytes when asked in GiB - 2^36 x 8 B = 512 GiB exactly (powers of two).
- Forgetting to divide the data rate by the word size before multiplying per-transfer costs.
- Counting DMA steals in CPU cycles - they are BUS cycles; the CPU only stalls when it needs the bus.
- Believing the ISR runs with interrupts always disabled - handlers often enable higher priorities (nesting).
- Confusing burst mode with cycle stealing: burst takes the bus entirely; stealing interleaves one cycle at a time.
- Quoting typical hierarchy sizes/times as exact - they are orders of magnitude; the ordering and the gaps are the examinable content.

### GATE examination notes

- The official topics 'memory hierarchy: cache, main memory and secondary storage' and 'I/O interface (interrupt and DMA mode)' map onto this chapter; virtual memory appears here as the address-translation layer (the OS volume covers its software side).
- Every address split, hit ratio, effective access time, replacement trace and transfer count was verified by exact computation or simulation in the project's checker.
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) A cache with 16-byte blocks has an offset field of how many bits?

- (A) 2
- (B) 4
- (C) 8
- (D) 16

**Q2.** (E) Cache memories are built from:

- (A) DRAM
- (B) SRAM
- (C) EEPROM
- (D) flash

**Q3.** (M) A 16 KB direct-mapped cache with 16-byte blocks has how many lines, and how many index bits?

- (A) 1024 lines, 10 bits
- (B) 512 lines, 9 bits
- (C) 2048 lines, 11 bits
- (D) 1024 lines, 4 bits

**Q4.** (M) With hit time 1 ns, miss penalty 100 ns and hit ratio 0.95, the AMAT is:

- (A) 5 ns
- (B) 6 ns
- (C) 5.05 ns
- (D) 95 ns

**Q5.** (M) The write policy that writes a line to memory only on eviction, tracked by a dirty bit, is:

- (A) write-through
- (B) write-back
- (C) write-allocate
- (D) no-write-allocate

**Q6.** (M) The same 16 KB cache reorganised as 2-way set-associative has how many sets?

- (A) 1024
- (B) 512
- (C) 256
- (D) 2048

**Q7.** (H) For the reference string 1 2 3 4 1 2 5 1 2 3 4 5 with FIFO replacement, misses with 3 versus 4 frames are:

- (A) 9 and 8
- (B) 9 and 10
- (C) 10 and 9
- (D) 10 and 8

**Q8.** (H) TLB access 2 ns, memory 100 ns, TLB hit rate 90%. The effective access time is:

- (A) 102 ns
- (B) 110 ns
- (C) 112 ns
- (D) 202 ns

**Q9.** (H) A 7200 RPM disk with 8 ms average seek and 100 MB/s transfer takes how long to read 1 MB?

- (A) 12.17 ms
- (B) 18.17 ms
- (C) 22.17 ms
- (D) 30 ms

**Q10.** (H) A DMA controller moves an 8 KB block in 4-byte words by cycle stealing. How many bus cycles does it steal?

- (A) 256
- (B) 1024
- (C) 2048
- (D) 8192

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | log2(16) = 4 - the offset selects the byte within the block. |
| 2 | **B** | SRAM: fast, no refresh, expensive per byte - the cache trade; DRAM's density belongs in main memory. |
| 3 | **A** | 16 KB / 16 B = 1024 lines = 2^10: a 10-bit index (4-bit offset, 18-bit tag for 32-bit addresses). |
| 4 | **B** | AMAT = 1 + 0.05 x 100 = 6 ns (the expanded form 0.95x1 + 0.05x101 agrees). |
| 5 | **B** | Write-back defers the memory write to eviction; the dirty bit marks lines that must be written. |
| 6 | **B** | Sets = lines / ways = 1024 / 2 = 512 (index drops to 9 bits, tag rises to 19). |
| 7 | **B** | FIFO: 9 misses with 3 frames but 10 with 4 - Belady's anomaly (LRU gives 10 and 8, no anomaly). |
| 8 | **C** | 0.9 x (2+100) + 0.1 x (2+100+100) = 91.8 + 20.2 = 112 ns. |
| 9 | **C** | 8 (seek) + 8.33/2 = 4.17 (latency) + 10 (transfer) = 22.17 ms. |
| 10 | **C** | 8 KB / 4 B = 2048 words, one stolen bus cycle each (versus 2048 interrupts word-at-a-time). |

</details>
