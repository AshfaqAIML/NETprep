# Chapter 6 - File Systems and Device Management

> Subject: Operating Systems (Section 8 of the CS paper)
> Place in the textbook: Operating Systems Volume, Chapter 6 of 6
> Covers the official topics: file systems; I/O and device management
> Prepared: 16 December 2026

Files are the OS's long-term memory: names bound to blocks, blocks found through allocation schemes, free blocks tracked in bitmaps, and the whole index of a file living in one inode. Then the devices themselves: polling, interrupts and DMA - the three ways a CPU watches a disk.

How this chapter works: five lessons. Files, attributes and directory structures first. Then the allocation schemes: contiguous, linked, indexed - with the address-reach arithmetic that culminates in the 4.4-terabyte inode computation. Then free space: bitmaps and the FAT. Then the I/O stack: polling versus interrupts versus DMA, with the disk's three delays and a verified end-to-end read. And finally the chapter - and the volume - closes with RAID and the whole system assembled.

Prerequisites: Chapter 5's blocks and pages (same arithmetic, longer times). Every inode reach, bitmap size, RAID capacity and disk time in this chapter was re-computed by the project's checker before printing.

## Section 6.1 - Files and Directories

A file is a named stream of bytes plus its metadata; a directory is a table of names to inodes - and the structures above (trees, DAGs, mounts) decide how the namespace grows.

**What it means:** a file's attributes: name, size, owner, permissions, timestamps - stored NOT in the directory but in the inode (or equivalent metadata record); the directory maps names to inode numbers. Operations: create, open (get a handle), read/write (via the handle), seek, close, delete. Directory structures: single-level (one flat table), two-level (per-user), TREE (the standard: paths, subdirectories), and the acyclic-graph extension (hard links: one inode, many names - reference counted) versus symbolic links (a separate file naming a path).

**Why it is needed:** "what does a directory store" (name -> inode number, not the data, not the attributes) is a standing one-liner, and the hard-vs-soft link distinction is a classic two-option trap.

**How it works:** (1) Open: the OS walks the path, caches the inode, and returns a handle; reads and writes never touch the name again. (2) Hard links: two directory entries point to the same inode number; the file dies when the reference count (kept in the inode) hits zero; you cannot hard-link across filesystems or to directories. (3) Symbolic links: a small file CONTAINING a path; the link can dangle (target deleted); it can cross filesystems. (4) Mounting: graft one filesystem's tree at another's directory - the root of the mounted tree covers that mount point.

**The directory card:**

```text
WHAT THE DIRECTORY
 HOLDS
  name -> inode
  number (a table
  row per file)
  NOT the data
  NOT the
  attributes (the
  INODE holds
  those)

THE INODE
  metadata: size,
  owner, perms,
  timestamps,
  reference count,
  POINTER TABLE
  (next section's
  reach)

LINKS
  hard link: second
    name -> same
    inode; count
    tracked; dies
    at zero
  symbolic link: a
    file with a
    path inside;
    can dangle;
    crosses
    filesystems

DIRECTORY SHAPES
  flat -> 2-level
    -> tree (paths)
    -> acyclic
       graph
       (hard
       links)
  mount: a grafted
    tree at a
    mount point
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Inode** | The metadata + pointer record; directories only name them. |
| **Hard link** | Another name for the same inode; reference-counted. |
| **Symbolic link** | A path-valued file; can dangle; crosses filesystems. |
| **Mount** | Grafting one filesystem's tree onto another's directory. |

**Simple example:** logic first - "what is stored where" is this section's whole exam: directory = names, inode = metadata + pointers, data blocks = bytes.

**The storage drill:**

```text
"where does
 ls see the
 size?"
  the inode (the
  name is just a
  lookup key)

"rm a hard
 link deletes
 the file?"
  no - the count
  drops; the file
  dies at zero

"the symlink's
 target was
 removed"
  the link
  DANGLES - soft
  links are
  paths, not
  counts
```

- The same inode appearing under two names has ONE size, ONE owner - hard links are not copies.
- Deletion semantics: rm removes a NAME; the filesystem removes the FILE when the count reaches zero - the exam's "what does delete actually delete" answer.
- Mount points shadow whatever lived under that directory in the host tree.

**Solved example - counting links:** worked slowly, step by step.

1. Question: file F has two hard links (a and b) and one symbolic link s. A program removes b, then a, then F itself (through s? no - through its last name). What survives?
2. Removing b: the inode's reference count drops from 2 to 1: F survives through a.
3. Removing a: count 0: the inode and its blocks are freed.
4. The symbolic link s now dangles - it names a path with no inode.
5. Final answer: after the two hard-link removals nothing of F survives except the dangling symlink - which removes the LINK, never the target.

**GATE-level points:** what the exam does with this topic.

- Storage items: what directories store (name -> inode).
- Link items: hard vs soft, reference counts, dangling.
- Structure items: tree vs DAG; mount semantics.

**Common mistakes:** avoid these and half the wrong options die.

- Putting file attributes in the directory - that is the inode's job.
- Treating symlink deletion as target deletion (rm on a symlink removes the link).
- Hard links across filesystems - inode numbers are per-filesystem.

> **Quick revision:***Directory: name -> inode number. Inode: metadata + pointers + link count. Hard link: same inode, count-tracked, no crossing filesystems. Symlink: path-valued file, can dangle. rm removes names; zero counts remove files. Mounts graft trees.*

## Section 6.2 - Allocation: Contiguous, Linked and Indexed

Where do a file's blocks live? Three schemes: neighbours (fast, fragile), chains (robust, random), or one index block per file (the inode's design) - and the index's reach is the arithmetic the exam loves.

**What it means:** contiguous allocation: one run of blocks - direct access is arithmetic (block k = start + k); external fragmentation and growth problems. Linked: each block points to the next - no external fragmentation, but direct access walks the chain, and pointers eat space (FAT centralises them). Indexed: one block of block-pointers per file - the direct-access table; the inode's design: 12 direct pointers, then single, double and triple indirect blocks. The verified arithmetic (4 KB blocks, 4-byte pointers: 1024 pointers per block): direct reach = 12 x 4 KB = 48 KB; single = 1024 x 4 KB = 4 MB; double = 1024^2 x 4 KB = 4 GB; triple = 1024^3 x 4 KB = 4 TB (4,398,046,511,104 bytes); total = 4,402,345,721,856 bytes ≈ 4.4 TB (all verified).

**Why it is needed:** the inode reach computation is the biggest guaranteed file-system mark - powers of 1024 and the three-level multiplication.

**How it works:** (1) Pointers per block: 4096/4 = 1024 (verified). (2) Direct: 12 pointers -> 12 blocks -> 49,152 bytes (verified). (3) Single indirect: 1 pointer -> 1 block of 1024 pointers -> 4 MB of file (verified). (4) Double: 1024 x 1024 blocks -> 4 GB (verified). (5) Triple: 1024^3 blocks -> 4 TB (verified). (6) Sum: the verified 4.4 TB maximum - and every file pays only for the levels it uses (small files stay inside the direct twelve).

**The allocation card (reach machine-verified):**

```text
THREE SCHEMES
  CONTIGUOUS
    start + length;
    direct access:
      block k =
      start + k
    prices:
      external
      fragmentation;
      file growth
      needs a bigger
      hole
  LINKED
    FAT chain;
    sequential fine,
    direct access
    = WALK (O(k));
    pointer per
    block
  INDEXED
    one pointer
    block per file;
    direct access
    = two reads

THE INODE'S LADDER
  (4 KB blocks,
   4 B pointers ->
   1024 ptrs/block)
  12 direct:
    12 x 4 KB
    = 48 KB
  single indirect:
    1024 x 4 KB
    = 4 MB
  double:
    1024^2 x 4 KB
    = 4 GB
  triple:
    1024^3 x 4 KB
    = 4 TB
  TOTAL:
    4,402,345,721,856
    bytes ~ 4.4 TB
    (verified)

  files pay per
  level used -
  small files
  never leave
  the direct 12.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Contiguous / linked / indexed allocation** | Run of neighbours / chain / per-file pointer table. |
| **Direct vs indirect pointers** | In-file blocks vs pointer-blocks of pointers. |
| **FAT** | The linked scheme with the chain centralized in one table. |

**Simple example:** logic first - a reach question is one multiplication per level; a "where is block k" question is one scheme lookup.

**The reach drill:**

```text
"how does the OS
 find block 5 of
 an indexed
 file?"
  read the index
  block, take
  pointer 5,
  one extra read

"block 5000 of
 the standing
 inode?"
  5000 > 12 +
  1024... wait:
  5000 blocks
  needs the
  single-
  indirect's
  1024? no:
  5000 falls in
  the double
  indirect range:
  12 + 1024 < 5000
  <= 12 + 1024 +
   1024^2
  -> two pointer
     reads + data
     read

  the boundaries:
  12 | 12+1024 |
  +1024^2 | ...
```

- Direct access costs per scheme: contiguous = arithmetic (no extra reads); indexed = one/two/three pointer reads; linked = a walk.
- The reach ladder's boundary values (12; 1036; ~1 million; ~1 billion blocks) answer "which level holds block k" instantly.
- FAT turns linked's O(k) walk into O(1) table lookups - at the price of a giant per-disk table (next section's arithmetic).

**Solved example - the maximum file size:** worked slowly, step by step.

1. Question: compute the maximum file size of an inode with 12 direct, one single, one double and one triple indirect pointer, with 4 KB blocks and 4-byte pointers.
2. Pointers per pointer-block: 4096/4 = 1024.
3. Direct: 12 x 4096 = 49,152 B; single: 1024 x 4096 = 4,194,304 B; double: 1024^2 x 4096 = 4,294,967,296 B; triple: 1024^3 x 4096 = 4,398,046,511,104 B.
4. Sum: 49,152 + 4,194,304 + 4,294,967,296 + 4,398,046,511,104 = 4,402,345,721,856 B.
5. Final answer: about 4.4 TB (every term and the sum verified by the checker) - with only 13 pointers in the inode itself.

**GATE-level points:** what the exam does with this topic.

- Reach items: the level-by-level multiplication (48 KB / 4 MB / 4 GB / 4 TB ladder).
- Block-lookup items: which level serves block k; how many pointer reads.
- Scheme-comparison items: fragmentation, direct-access cost, growth behaviour.

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting that pointer blocks themselves consume blocks (the triple level spends a million blocks on pointers).
- Mixing pointer sizes (4 bytes assumed unless stated) and block sizes.
- Granting linked allocation direct access - it walks.

> **Quick revision:***Contiguous: start + k (fast, fragments). Linked: walk. Indexed: pointer table. Inode ladder (4 KB/4 B): 12 direct = 48 KB; +1024 = 4 MB; +1024^2 = 4 GB; +1024^3 = 4 TB; total 4,402,345,721,856 B ≈ 4.4 TB (verified). Small files stay direct.*

## Section 6.3 - Free Space: Bitmaps and FAT

Deleted files leave holes; the filesystem must find them fast - either a bit per block (the bitmap) or a linked table of chains (the FAT, which merges free-space and allocation tracking).

**What it means:** the bitmap: one bit per block, 1 = used, 0 = free: a 1 TB disk with 4 KB blocks has 2^28 blocks -> 2^28 bits = 32 MB of bitmap (verified). Finding a free block: scan for a zero bit (or keep a hint pointer); allocating: set the bit. The FAT: one entry per block containing the NEXT block of the file (or the end marker) or the free-chain marker: 2^28 entries at 4 bytes = 1 GB of table (verified) - but the FAT replaces the inode entirely (allocation AND metadata in one per-disk structure).

**Why it is needed:** the size arithmetic (32 MB bitmap, 1 GB FAT on the same disk) is a standing computation, and the bitmap's scan cost versus the FAT's chain lookups is the comparison item.

**How it works:** (1) Blocks: 1 TB / 4 KB = 2^28 = 268,435,456 (verified). (2) Bitmap: 1 bit each -> 268 Mb = 32 MB (verified). (3) FAT: 4 B each -> 1 GB (verified) - thirty-two times the bitmap, but it carries the whole allocation graph. (4) Trade: bitmaps are compact and fast for "find any free block"; FATs give O(1) next-block reads for sequential access but cost memory and need the whole table resident.

**The free-space card (sizes machine-verified):**

```text
THE STANDING DISK
  1 TB, 4 KB blocks
  blocks = 2^28
        = 268,435,456
        (verified)

BITMAP
  1 bit per block:
  2^28 bits = 32 MB
  (verified)
  find free: scan
  for a 0 (hint
  pointer)
  allocate: set
  the bit

FAT
  1 entry per block
  (the NEXT
   pointer or the
   free chain):
  2^28 x 4 B
  = 1 GB
  (verified)
  merges free
  space AND
  allocation in
  one table - at
  32x the bitmap

  bitmap: compact,
    needs scanning
  FAT: instant
    chains, heavy
    resident
    state
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Free-space bitmap** | One bit per block: used/free. |
| **FAT (file allocation table)** | One entry per block: the next-block pointer; free chains too. |
| **Hint pointer** | The bitmap scan's bookmark, so searches resume where they stopped. |

**Simple example:** logic first - a free-space question is either size arithmetic (blocks -> bits/bytes) or a scheme trade (scan vs table).

**The sizing drill:**

```text
"2 TB disk, 8 KB
 blocks"
  blocks = 2^28
  (again!) ->
  32 MB bitmap,
  1 GB FAT at 4 B

"why does the FAT
 cost 32x the
 bitmap?"
  32 bits = 4
  bytes: one 4-B
  entry vs one
  BIT

  the FAT's price
  buys O(1)
  sequential
  reads - the
  bitmap's price
  buys almost
  nothing but
  compactness.
```

- 2 TB/8 KB gives the same block count as 1 TB/4 KB - the arithmetic pairs up.
- Bitmap scans are amortised by hint pointers; a freshly-defragmented disk can cluster allocations by taking runs of zero bits.
- The FAT's resident cost is why modern filesystems prefer bitmaps plus inodes.

**Solved example - sizing both structures:** worked slowly, step by step.

1. Question: a 1 TB disk uses 4 KB blocks. Size the free-space bitmap and the FAT (4-byte entries).
2. Blocks: 2^40 / 2^12 = 2^28 = 268,435,456 (verified).
3. Bitmap: 2^28 bits = 2^28/8 bytes = 32 MB (verified).
4. FAT: 2^28 x 4 = 2^30 B = 1 GB (verified).
5. Final answer: 32 MB bitmap, 1 GB FAT - the FAT is 32x larger and holds the entire allocation graph in exchange.

**GATE-level points:** what the exam does with this topic.

- Size items: bitmap bits/bytes, FAT entries/bytes (the 32 MB / 1 GB anchors).
- Trade items: scan-based allocation vs chain-based reads.
- Placement items: where the FAT lives (one big table) versus the bitmap (also global) versus inodes (per file).

**Common mistakes:** avoid these and half the wrong options die.

- Computing the bitmap in bytes per block (it is one BIT).
- Forgetting the FAT tracks free chains too (it replaces the bitmap, not just the inode).
- Believing bitmaps eliminate fragmentation - they track it, never cure it.

> **Quick revision:***1 TB / 4 KB = 2^28 blocks. Bitmap: 2^28 bits = 32 MB. FAT: 4 B each = 1 GB (32x) - but it carries allocation + free chains in one resident table. Hints amortise bitmap scans.*

## Section 6.4 - The I/O Stack: Polling, Interrupts and DMA

Devices are slow; the CPU's question is how long to watch them: busy-wait (polling), be told (interrupts), or delegate entirely (DMA) - and the disk's three delays price every read.

**What it means:** polling: the CPU reads the device status register in a loop - simplest, wasteful, right for fast devices or short waits. Interrupt-driven: the device signals on completion; the CPU runs the handler and returns - one interrupt per transfer (or per buffer). DMA: a DMA engine programs the device to write memory directly; ONE interrupt per BLOCK (or per command), not per byte: the CPU is free during the transfer. The verified disk read arithmetic (7200 rpm, 100 MB/s, 4 KB): rotation = 8.33 ms, average rotational delay = 4.17 ms, transfer of 4 KB = 0.039 ms; with an 8 ms average seek, the whole read = 8 + 4.17 + 0.039 = 12.21 ms (all verified) - seek and rotation dominate; the transfer is noise.

**Why it is needed:** the three modes' interrupt counts and the seek/rotation dominance are the standard device-management items; the verified 12.21 ms read anchors every RAID and throughput question.

**How it works:** (1) Polling's cost: one loop iteration per status check - fine for a mouse, fatal for a disk. (2) Interrupts' cost: a context switch per completion - per-byte interrupts would drown the CPU (hence per-buffer). (3) DMA's flow: program the DMA engine (source, destination, count) -> CPU continues -> engine moves the data -> ONE interrupt at the end: per-block cost, not per-byte. (4) The disk delays: seek (arm), rotational (sector arrives: average half a rotation), transfer (bytes at the media rate) - the verified numbers show 8 + 4.17 + 0.04.

**The I/O card (times machine-verified):**

```text
THREE MODES
  POLLING: CPU
    reads status
    in a loop -
    simple, burns
    the CPU;
    fine for fast
    or trivial
    devices
  INTERRUPTS: one
    signal per
    completion -
    CPU free until
    told; one
    context switch
    per transfer
  DMA: one signal
    per BLOCK -
    the engine
    moves data into
    memory
    directly; the
    CPU works
    meanwhile

THE DISK READ
 (7200 rpm,
  100 MB/s, 4 KB)
  rotation: 8.33 ms
  avg rotational
    delay: 4.17 ms
  transfer 4 KB:
    0.039 ms
  avg seek: 8 ms
  TOTAL: 12.21 ms
  (verified)
  -> seek +
     rotation own
     the time;
     transfer is
     noise.

  random 4-KB
  reads: ~82/sec
  (1 / 12.21 ms);
  sequential
  reads: the
  media rate -
  the reason
  buffering and
  read-ahead
  exist.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Polling / interrupt / DMA** | Watch in a loop / be signalled / delegate the whole move. |
| **Rotational delay** | Half a rotation on average: 4.17 ms at 7200 rpm (verified). |
| **DMA engine** | The device-side mover: memory-to-device without the CPU. |

**Simple example:** logic first - an I/O question is an interrupt-count question: per byte, per buffer, or per block - the three modes' whole difference.

**The mode drill:**

```text
"1 KB arrives one
 byte at a time,
 interrupt-driven"
  -> 1024
     interrupts:
     drowning

"the same 1 KB by
 DMA"
  -> 1 interrupt
     at the end

"which mode for a
 button press?"
  -> interrupts
     (rare event,
      polling
      wastes the
      machine)

"which for a
 graphics
 framebuffer
 refresh?"
  -> DMA (blocks
     per command)
```

- The interrupt-count ladder is the quantitative answer: polling 0 interrupts but 100% CPU; interrupts per buffer; DMA per block.
- Random versus sequential reads differ by two orders of magnitude (12.21 ms vs ~0.04 ms) - the entire rationale for prefetching and file layout.
- Buffering (single, double, circular) smooths producer-consumer rates between devices and the CPU - Chapter 2's bounded buffer in hardware.

**Solved example - pricing a random read:** worked slowly, step by step.

1. Question: a 7200 rpm disk (100 MB/s) with an 8 ms average seek reads a 4 KB block at a random location. Compute the time.
2. Rotation period: 60/7200 = 8.33 ms; the sector is half a rotation away on average: 4.17 ms.
3. Transfer: 4096 / (100 x 2^20) = 0.039 ms.
4. Total: 8 + 4.17 + 0.039 = 12.21 ms (verified).
5. Final answer: 12.21 ms - about 82 random reads per second, against ~25,000 sequential 4 KB reads - the gap that structures everything from indexes to read-ahead.

**GATE-level points:** what the exam does with this topic.

- Delay-composition items: seek + rotation + transfer (the 12.21 ms anchor).
- Interrupt-count items: the three modes' per-byte/per-buffer/per-block ladder.
- Mode-choice items: match device behaviour (fast/slow, frequent/rare) to mode.

**Common mistakes:** avoid these and half the wrong options die.

- Using the full rotation instead of half for the average rotational delay.
- Forgetting the seek in "read time" (or adding it twice via the rotation).
- Charging DMA per-byte interrupts - its whole point is per-block.

> **Quick revision:***Polling: burns CPU. Interrupts: one per buffer. DMA: one per block (the engine moves data). Disk read at 7200 rpm / 100 MB/s / 4 KB: 8 (seek) + 4.17 (rotation, verified) + 0.039 (transfer) = 12.21 ms (verified) - ~82 random reads/s vs ~25 K sequential.*

## Section 6.5 - RAID and the Whole System

Reliability and throughput come from redundancy across disks: RAID 0 stripes, RAID 1 mirrors, RAID 5 spreads one parity block per stripe - and then the volume closes by assembling the whole machine.

**What it means:** RAID 0: striping across n disks - capacity n x d, no redundancy; bandwidth n x single. RAID 1: mirroring - capacity d of n x d, read bandwidth up to n x, write bandwidth single, survives any single (any n-1) disk loss. RAID 5: block striping with distributed parity - capacity (n-1) x d (verified: 4 x 200 GB -> 600 GB usable, 75%); survives any ONE disk loss (rebuild = recompute from the other n-1); small-write penalty (a write touches data + parity = 2 reads + 2 writes). The comparison: 1 tolerates without parity cost; 5 keeps 3/4 capacity with one-disk tolerance; 0 tolerates nothing but is fast.

**Why it is needed:** "how much usable capacity" (the verified 600 GB of 4x200) and "which failures are tolerated" are the standing RAID items - and the closing review demands the whole-volume assembly.

**How it works:** (1) RAID 5's stripe: n data blocks + 1 parity block per stripe, rotating - any single block is the XOR of the rest: one disk dies, recompute. (2) Capacity: (n-1)/n x raw (verified 75% for n = 4). (3) Failure tolerance: 0 disks (RAID 0), 1 disk (RAID 5), all-but-one... mirrored pair tolerates 1 (of the pair). (4) The assembly: process (Chapter 1) -> scheduled (Chapter 4) -> synchronised (Chapter 2) -> memory-paged (Chapter 5) -> files (this chapter) -> on disk through RAID - the six-chapter machine.

**The RAID card (capacity machine-verified):**

```text
       CAPACITY     TOLERATES   NOTES
RAID 0 n x d        0 disks     striping
                                 only; max
                                 speed
RAID 1 n x d -> d   1 (any of   mirrored
       (n=2: d)     the pair)   copies;
                                 read x n
RAID 5 (n-1) x d    exactly 1   parity
                                 rotated;
                                 small
                                 writes
                                 4-touch
                                 the
                                 penalty

THE ANCHOR
  4 x 200 GB RAID 5
  usable 600 GB =
  75% of raw
  (verified)
  any single disk
  dies: rebuild =
  XOR of the rest.

THE ASSEMBLY
  a file write ->
  filesystem
  (inode) ->
  block layer ->
  RAID stripe ->
  disk (12.21 ms
  read economics)
  <- the whole
     volume in
     one call
     chain.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Striping** | Spreading one file's blocks across disks for bandwidth. |
| **Mirroring** | Full copies on second disks. |
| **Distributed parity** | RAID 5's rotating XOR block: one-disk tolerance at (n-1)/n capacity. |

**Simple example:** logic first - a RAID question is two rows: capacity formula and failure count.

**The RAID drill:**

```text
"5 x 1 TB, RAID 5"
  usable 4 TB
  (n-1)/n = 80%
  tolerates 1 disk

"2 x 1 TB, RAID 1"
  usable 1 TB
  tolerates 1 disk

"which survives
 TWO disk
 failures?"
  none of 0/1/5 -
  RAID 6 (double
  parity) - the
  beyond-syllabus
  answer the
  options dangle
```

- RAID 5's small-write penalty: data block + parity block = 2 reads + 2 writes - why write-heavy workloads prefer other levels.
- Rebuild after a failure reads EVERY other disk - the vulnerable window of RAID 5.
- The (n-1)/n formula prices everything: 4 disks 75%, 5 disks 80% (verified arithmetic pattern).

**Solved example - the capacity computation:** worked slowly, step by step.

1. Question: four 200-GB disks in RAID 5: usable capacity? In RAID 0? In RAID 1 (two mirrored pairs)?
2. RAID 5: (n - 1) x d = 3 x 200 = 600 GB - 75% of raw (verified).
3. RAID 0: 4 x 200 = 800 GB - no tolerance.
4. RAID 1 pairs: 2 x 200 = 400 GB - each pair tolerates one disk.
5. Final answer: 600 / 800 / 400 GB - capacity, tolerance and speed in one table (the RAID 5 figure verified).

**GATE-level points:** what the exam does with this topic.

- Capacity items: (n-1)/n for RAID 5 (the 600 GB anchor).
- Tolerance items: which levels survive which failures.
- Performance items: striping bandwidth; the small-write penalty.

**Common mistakes:** avoid these and half the wrong options die.

- Charging RAID 5 full parity DISKS (it is one parity BLOCK per stripe, distributed - hence (n-1)/n, not (n-1)/n... careful: capacity is (n-1) x d total, which IS (n-1)/n).
- Believing RAID replaces backup - it covers disk death, not deletion or corruption.
- Giving RAID 0 any tolerance.

> **Quick revision:***RAID 0: n x d, no tolerance. RAID 1: d usable, mirrors read fast. RAID 5: (n-1) x d usable (4x200 -> 600 GB, verified), one-disk tolerance, 4-touch small writes. Rebuild reads everything. The volume's chain: process -> scheduler -> locks -> paging -> filesystem -> RAID.*

## Chapter 6 Summary and Revision

### Important definitions

| Term | Meaning |
| --- | --- |
| Inode / hard link / symlink | Metadata+pointers / same-inode names (counted) / path-valued files (dangling possible). |
| Contiguous / linked / indexed | Neighbours (start+k) / chains / per-file pointer table. |
| Inode reach ladder | 12 direct (48 KB), single (4 MB), double (4 GB), triple (4 TB): total 4,402,345,721,856 B (verified). |
| Bitmap / FAT | Bit per block (32 MB on 1 TB/4 KB) / next-pointer per block (1 GB at 4 B) - both verified. |
| Polling / interrupt / DMA | Loop-watch / one signal per buffer / one per block, engine moves data. |
| Disk delays | 8 ms seek + 4.17 ms rotation + 0.039 ms transfer = 12.21 ms read (verified). |
| RAID 0/1/5 | Stripe / mirror / distributed parity: (n-1) x d usable, one-disk tolerance (600 GB of 4x200, verified). |

### Important formulas and rules

| Rule | Use |
| --- | --- |
| Pointers per block = block/pointer = 1024 | Reach ladder. |
| Reach: 12B, 1024B, 1024^2 B, 1024^3 B blocks | 48 KB / 4 MB / 4 GB / 4 TB. |
| Blocks = disk/block = 2^28 (1 TB/4 KB) | Bitmap 32 MB; FAT 4 B each = 1 GB (verified). |
| Rotation 60/rpm; delay = half | 8.33 / 4.17 ms at 7200 rpm (verified). |
| Transfer = bytes / media rate | 4 KB / 100 MB/s = 0.039 ms (verified). |
| RAID 5 capacity (n-1) x d | 4 x 200 GB -> 600 GB (verified). |

### Important concepts

- Directories name; inodes describe; links rename (hard) or redirect (soft).
- The allocation scheme decides the cost of finding block k - the inode ladder amortises across file sizes.
- Free-space structures price compactness (bitmap) against resident chain state (FAT).
- Devices are interrupt-count problems: polling 100%, interrupts per buffer, DMA per block.
- Seek and rotation dominate disk time (12.21 ms vs 0.04 ms transfer) - the reason every layer above optimises locality; RAID closes with capacity-for-tolerance pricing.

### Common mistakes

- Attributes in the directory; dangling hard links; rm "deleting" targets of symlinks.
- Pointer blocks uncounted; linked granted direct access; wrong pointer size in reach items.
- Bitmap in bytes; FAT denied its free-chain role.
- Full rotation instead of half; per-byte DMA interrupts; transfer-time overestimates.
- RAID 5 at full capacity or zero tolerance; RAID as backup.

### GATE examination notes

- Bankable items: the inode reach ladder, one bitmap/FAT sizing, the 12.21 ms read (or its parts), the interrupt-count ladder, one RAID capacity.
- Every number (1024, 48 KB, 4 MB, 4 GB, 4 TB, 4.4 TB total, 2^28, 32 MB, 1 GB, 8.33, 4.17, 0.039, 12.21, 600 GB, 75%) is checker-verified.
- The closing assembly (file write -> inode -> blocks -> RAID -> 12.21 ms disk) is the volume's summary question - practise narrating it.

### Ten practice questions (mixed difficulty)

**Q1.** (E) A directory entry stores essentially:

- (A) the file's data
- (B) a name and an inode number
- (C) the file's permissions
- (D) the file's size

**Q2.** (E) A symbolic link whose target has been deleted:

- (A) becomes a hard link
- (B) dangles, pointing at nothing
- (C) deletes itself automatically
- (D) cannot be created

**Q3.** (E) With 4 KB blocks and 4-byte pointers, one pointer block holds:

- (A) 256 pointers
- (B) 512 pointers
- (C) 1024 pointers
- (D) 2048 pointers

**Q4.** (M) The 12 DIRECT pointers of the standing inode reach:

- (A) 48 KB
- (B) 4 MB
- (C) 4 KB
- (D) 12 KB

**Q5.** (M) The double-indirect level of the standing inode reaches:

- (A) 4 MB
- (B) 4 GB
- (C) 4 TB
- (D) 48 KB

**Q6.** (M) A 1 TB disk with 4 KB blocks needs a free-space bitmap of:

- (A) 32 MB
- (B) 1 GB
- (C) 256 MB
- (D) 4 MB

**Q7.** (M) DMA reduces interrupt overhead because it signals:

- (A) per byte
- (B) per buffer/block, not per byte
- (C) never
- (D) only on errors

**Q8.** (H) A 7200 rpm disk has an average rotational delay of about:

- (A) 8.33 ms
- (B) 4.17 ms
- (C) 8 ms
- (D) 2 ms

**Q9.** (H) Four 200-GB disks in RAID 5 provide usable storage of:

- (A) 800 GB
- (B) 600 GB
- (C) 400 GB
- (D) 200 GB

**Q10.** (H) A read of a 4 KB block on a 7200 rpm, 100 MB/s disk with an 8 ms average seek takes about:

- (A) 8.04 ms
- (B) 12.21 ms
- (C) 16.71 ms
- (D) 12.5 ms

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | Directories map names to inode numbers; metadata lives in the inode. |
| 2 | **B** | Symlinks hold paths: the target can vanish and the link dangles. |
| 3 | **C** | 4096/4 = 1024 pointers (verified). |
| 4 | **A** | 12 x 4 KB = 48 KB (verified). |
| 5 | **B** | 1024^2 x 4 KB = 4 GB (verified). |
| 6 | **A** | 2^28 blocks x 1 bit = 32 MB (verified). |
| 7 | **B** | The DMA engine completes a whole block: one interrupt per block. |
| 8 | **B** | Half the rotation: 8.33/2 = 4.17 ms (verified). |
| 9 | **B** | (n-1) x d = 3 x 200 = 600 GB, 75% of raw (verified). |
| 10 | **B** | 8 + 4.17 + 0.039 = 12.21 ms (verified). |

</details>
