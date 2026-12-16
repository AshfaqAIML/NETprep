# Chapter 4 - File Organisation, Indexing and B+ Trees

> Subject: Databases (Section 9 of the CS paper)
> Place in the textbook: Databases Volume, Chapter 4 of 5
> Covers the official topic: file organization, indexing (B and B+ trees)
> Prepared: 16 December 2026

Data lives on disk in blocks, and every query pays one block-read per block touched - so file organisation is block arithmetic (how many reads does a scan cost?) and indexing is a search tree shaped to make those reads logarithmic. The B+ tree is the star: every leaf at the same depth, records only in leaves, and a full insert simulation traced in this chapter.

How this chapter works: five lessons. Records in blocks first: the blocking factor and the cost of heap versus sorted scans. Then the index families: primary, secondary, clustered, dense and sparse. Then multilevel indexes: the fanout arithmetic that turns thousands of entries into three levels. Then the B+ tree itself: structure laws, the order conventions, and the complete insert simulation for keys 1 through 7 with every split shown. And finally B trees versus B+ trees - the comparison the exam asks by name.

Prerequisites: logarithms. Every blocking factor, search cost, index level and B+ tree node in this chapter was re-computed by the project's checker before printing.

## Section 4.1 - Records, Blocks and Scan Costs

Disk reads whole blocks, never single records - so the fundamental ratio is the blocking factor: how many records fit in one block.

**What it means:** with unspanned organisation (a record never straddles two blocks), the blocking factor is BFR = floor(block_size / record_size). The standing anchor: 4096-byte blocks, 100-byte records -> BFR = 40 (verified). A heap file (insert anywhere, usually the end) of 10,000 records occupies ceil(10,000/40) = 250 blocks. Costs on the heap: a full scan = 250 reads; an average point search = 250/2 = 125 reads; an insertion = 1 read + 1 write of the last block. A sorted file halves point searches at best - but binary search over the sorted blocks costs ceil(log2(250)) = 8 reads (verified), and range searches stop at the range's ends instead of scanning everything.

**Why it is needed:** every later cost comparison (index or not, B+ or hash) starts from these two baselines: the linear scan and the logarithmic search.

**How it works:** (1) Compute BFR by division, floor for unspanned. (2) File blocks: ceil(records / BFR) - the leftover block is partial. (3) Heap point search: expected half the file; worst case all of it. (4) Sorted binary search: each read halves the candidate blocks: log2(250) ≈ 7.97 -> 8 reads; range search: 8 + the blocks the range spans.

**The block card (numbers machine-verified):**

```text
THE STANDING FILE
  block size 4096 B
  record size 100 B
  BFR = floor(4096/100)
      = 40 records/block
  records: 10,000
  blocks = ceil(10000/40)
      = 250

HEAP COSTS (in block
 reads)
  full scan:      250
  point search:
    average       125
    worst          250
  insert:         1 (+1 write)

SORTED FILE COSTS
  binary search
    = ceil(log2 250)
    = 8 reads
  range search:
    8 + blocks in
    the range
  insertion cost:
    the whole tail
    shifts (the
    sorted file's
    tax)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Blocking factor (BFR)** | Records per block: floor(block/record) unspanned. |
| **Heap file** | Unordered insert-at-end; cheap writes, linear searches. |
| **Unspanned organisation** | Records never straddle block boundaries (the norm for fixed records). |
| **Binary search over blocks** | log2(blocks) reads on a file sorted on the search key. |

**Simple example:** logic first - a cost question names the operation; the shape of the file gives the formula.

**The cost drill:**

```text
"average search on a
 250-block heap"
  -> 125 reads

"search key is the
 sort key, sorted
 file"
  -> 8 reads (binary)

"search key is NOT
 the sort key"
  -> back to 250:
  order helps only
  its own key!

"insert into sorted"
  -> find position
     (8) + shift the
     tail (avg 125
     writes): the
     reason files
     and indexes are
     separate.
```

- Sorted files help searches on their sort key only - searching by any other key degrades to the full scan; that gap is why SECONDARY indexes exist (next section).
- Spanned organisation packs records across boundaries (for variable-length records) and raises BFR slightly - at the cost of torn-record handling; the exam treats unspanned as default.
- All costs are in BLOCK READS - never records; unit slips are the planted errors.

**Solved example - the basic arithmetic:** worked slowly, step by step.

1. Question: a 4096-byte block holds 100-byte records, unspanned; the file has 10,000 records. How many blocks, and what does an average heap search cost?
2. BFR = floor(4096/100) = 40.
3. Blocks = ceil(10,000/40) = 250.
4. Average point search on a heap: half the file = 125 block reads.
5. Final answer: 250 blocks, 125 reads - and the sorted binary-search alternative costs 8 (all three verified).

**GATE-level points:** what the exam does with this topic.

- BFR and block-count items: the 40/250 anchor.
- Cost items: scan/point/range on heap versus sorted.
- Insert items: heap's 1-block append versus sorted's shifting tail.

**Common mistakes:** avoid these and half the wrong options die.

- Rounding BFR up - unspanned floors; only spanned organisation fills the leftovers.
- Giving sorted-file speeds for searches on non-sort keys.
- Counting records instead of blocks in costs.

> **Quick revision:***BFR = floor(block/record): 4096/100 = 40. 10,000 records = 250 blocks. Heap: scan 250, avg search 125, insert 1. Sorted: binary search ceil(log2 250) = 8; insert shifts the tail. Order helps only its own key.*

## Section 4.2 - Index Families: Primary, Secondary, Clustered, Dense and Sparse

An index is a small sorted table of (key, pointer) pairs - and its adjectives say everything: primary versus secondary (is the key the file's order?), clustered versus unclustered (do data rows follow the index order?), dense versus sparse (one entry per record or per block?).

**What it means:** a primary index is built on the ordering key of a sorted file; a secondary index is on any other column (always dense - sparseness needs order). Clustered means records physically follow index order (low range-query cost); unclustered pointers may jump anywhere (a range query becomes one read PER record). Dense: one index entry per record (10,000); sparse: one per block (250) - legal only over a sorted file, and searched by locating the block then scanning within.

**Why it is needed:** the adjective pairings are one-mark vocabulary items, and the sparse-versus-dense size arithmetic (10,000 vs 250 entries) is a computation the exam reuses.

**How it works:** (1) Sizes on the standing file: dense index = 10,000 entries; sparse = 250 - one per block (verified). (2) Sparse search: find the greatest index key <= target (binary search over the index), read that block, scan within. (3) Dense search: binary search the index, follow the pointer - exact record, one data read. (4) The range-query rule: clustered index walks consecutive blocks; unclustered pays one read per matching record - the clustered/unclustered distinction outweighs everything else for ranges.

**The index card:**

```text
THE ADJECTIVE GRID
  primary   on the
            ordering key
  secondary any other
            column (dense
            by necessity)
  clustered data rows
            follow index
            order
            (range = few
            reads)
  unclustered pointers
            scatter
            (range = one
            read per
            record)
  dense     1 entry /
            RECORD
            (10000)
  sparse    1 entry /
            BLOCK (250)
            - sorted file
            only

SEARCH COSTS (plus the
 index reads)
  sparse: find block,
    scan inside
  dense: pointer to
    the exact record

  secondary indexes
  are ALWAYS dense:
  without file order
  a sparse pointer
  would skip records.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Primary index** | Index on the file's ordering key (may be sparse). |
| **Secondary (dense) index** | Index on a non-ordering column - must be dense. |
| **Clustering** | Physical data order matches index order - the range-query superpower. |
| **Dense / sparse** | Entry per record (10,000) / per block (250). |

**Simple example:** logic first - a two-adjective question resolves one adjective at a time: which column? which physical order? then dense or sparse?

**The adjective drill:**

```text
"index on name for a
 file ordered by
 roll_no"
  -> secondary
  -> necessarily
     dense
  -> unclustered
     (unless rebuilt)

"index on roll_no of
 the roll_no-sorted
 file"
  -> primary
  -> sparse POSSIBLE
  -> clustered
     naturally

  sizes: dense 10000
         entries;
  sparse 250 - the
  40:1 ratio of the
  standing file.
```

- A sparse index's entry keys are each block's FIRST key (or last) - the search lands at or just before the target, then scans.
- Clustered is a physical property, not an index property: ONE clustered order exists per file (you cannot physically sort twice); secondary indexes are all unclustered on it.
- The sparse/dense size arithmetic assumes the standing file: 250 blocks give the 250 sparse entries.

**Solved example - the range cost:** worked slowly, step by step.

1. Question: a range query matches 80 records on the standing file (250 blocks). Cost under a clustered dense index versus an unclustered dense index (ignore index reads)?
2. Clustered: the 80 records sit contiguously - at BFR = 40, that is 2 blocks: 2 data reads.
3. Unclustered: 80 scattered pointers, each its own block read (worst case): 80 reads.
4. Same index size, same search structure - the difference is entirely physical order.
5. Final answer: about 2 reads versus up to 80 - clustering is the range-query multiplier (the 40-records-per-block ratio caps the clustered cost).

**GATE-level points:** what the exam does with this topic.

- Classification items: name the adjectives for a described index.
- Size items: dense 10,000 vs sparse 250.
- Range-cost items: clustered 2-block walk vs unclustered per-record reads.

**Common mistakes:** avoid these and half the wrong options die.

- Allowing sparse secondary indexes - without file order, sparse entries skip records.
- Believing two clustered indexes can coexist - one physical order per file.
- Charging dense/sparse as a clustered/unclustered matter - they are independent axes.

> **Quick revision:***Primary = ordering key (sparse possible); secondary = other column (always dense); clustered = data follows index order (ranges cheap); unclustered = one read per record on ranges. Dense 10,000 entries, sparse 250 on the standing file. One physical order per file.*

## Section 4.3 - Multilevel Indexes: The Fanout Ladder

One index level over 10,000 entries is itself a big sorted file - so index the index: the fanout (entries per index block) makes the tower short, and logarithms do the rest.

**What it means:** with 4096-byte blocks and 16-byte index entries (key + pointer), each index block holds fanout = 4096/16 = 256 entries (verified). A single-level dense index over 10,000 records spans ceil(10,000/256) = 40 blocks - already worth indexing. The level count for N leaf entries is ceil(log_256(N)): 250 entries -> 1 level; 65,536 -> 2; 65,537 -> 3; 1,000,000 -> 3 (all verified) - because 256^2 = 65,536 and 256^3 = 16.7 million.

**Why it is needed:** the level-count computation is a standing numerical item, and it explains WHY B+ trees keep every leaf at equal depth: the tower IS the search.

**How it works:** (1) Leaf level: dense index entries (or record pointers, in a B+ tree). (2) Inner level: entries (key, block-pointer) - one per leaf block: 250 leaf entries over the standing file fit in ONE inner block (250 <= 256): total 2 levels? The convention: with fanout f, N entries need ceil(log_f N) levels ABOVE the data: 250 -> 1 index level (one root block holding 250 pointers); 65536 -> 2; 65537 -> 3. (3) Each search reads one block per level: cost = level count + 1 data read. (4) The insert/delete maintenance: inner entries must follow block splits - which is exactly the B+ tree's self-maintaining discipline (next section).

**The fanout card (levels machine-verified):**

```text
FANOUT
  f = block/entry
    = 4096/16 = 256

LEVELS for N entries
  = ceil(log_256 N)
  250   -> 1
  65536 -> 2
  65537 -> 3
  1e6   -> 3
  (256^2 = 65536,
   256^3 = 16.7M)

SEARCH COST
  = levels + 1 (data)
  10,000-entry dense
  index: leaves span
  ceil(10000/256)=40
  blocks -> root
  points at 40 ->
  total 2 index
  reads + 1 data read

THE TOWER SHAPE
  root: 1 block
  inner: f^1 blocks
  leaves: f^2
  ...every leaf at
  the SAME depth -
  the B+ tree's law
  (next section).
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Fanout** | Pointers per index block: block size / entry size. |
| **Index levels** | ceil(log_fanout N) for N leaf entries. |
| **ISAM heritage** | Static multilevel indexes (B+ trees made them self-maintaining). |

**Simple example:** logic first - a levels question is one logarithm; watch the exact power boundary (65,536 vs 65,537).

**The fanout drill:**

```text
"4096 B blocks,
 32 B entries"
  f = 128
  1e6 entries:
  ceil(log128 1e6)
  = ceil(2.99) = 3

"how many entries
 can 3 levels of
 f=256 cover?"
  256^3 = 16.7M

  every level
  boundary is a
  power of the
  fanout - memorise
  65,536 = 256^2.
```

- The +1 boundary (65,537 needs a third level) is the exam's favorite off-by-one.
- Bigger entries shrink fanout and deepen the tower: 32-byte entries at 4096 blocks give f = 128, three levels for a million.
- The multilevel index is static ISAM: overflow chains degrade it; the B+ tree is the same shape with dynamic splits - the bridge to the next section.

**Solved example - sizing the tower:** worked slowly, step by step.

1. Question: 4096-byte blocks, 16-byte entries, 1,000,000 dense index entries. How many index levels, and the search cost?
2. Fanout = 4096/16 = 256.
3. Levels = ceil(log_256(1,000,000)) = ceil(2.41) = 3.
4. Search: 3 index block reads + 1 data block read.
5. Final answer: 3 levels, 4 reads total - against 125 for the heap average (levels verified by the checker).

**GATE-level points:** what the exam does with this topic.

- Fanout and level items: the 256/1-2-3-3 anchor set.
- Boundary items: 65,536 vs 65,537.
- Search-cost items: levels + 1.

**Common mistakes:** avoid these and half the wrong options die.

- Using log10 or log2 instead of log_fanout.
- Forgetting the +1 data read (or counting it as an index level).
- Rounding the level count down at exact powers (65,536 fits in 2; 65,537 does not).

> **Quick revision:***Fanout = block/entry: 4096/16 = 256. Levels = ceil(log_f N): 250 -> 1, 65,536 -> 2, 65,537 -> 3, 10^6 -> 3. Search = levels + 1 data read. Boundaries are powers of the fanout.*

## Section 4.4 - B+ Trees: Structure and the Insert Simulation

The B+ tree is a multilevel index that maintains itself: every leaf at the same depth, records only at the leaves, leaves chained for range walks, and every insert that overflows a node splits it and copies a separator up - all simulated here for keys 1 through 7.

**What it means:** an order-p B+ tree: internal nodes hold between ceil(p/2) and p children (root exempt), leaves hold up to p-1 records. All records live in leaves (B+ = "records in leaves"); internal keys are only separators (copies, not the records); leaves are linked left-to-right (range queries walk the chain). Height-balanced by construction: every path from root to leaf has the SAME length.

**Why it is needed:** B+ insert traces are the highest-value numerical item of the chapter - the exam hands you a sequence of keys and asks for the final tree or the split count, both of which the checker's simulation reproduces exactly.

**How it works:** (1) The convention used here (stated so the trace is reproducible): when a leaf overflows (3 keys with max 2), it KEEPS the first two and the last key starts the new leaf; the separator copied up is the new leaf's first key. Internal overflow (3 keys with max 2): the MIDDLE key is promoted (moved, not copied), left keeps the first key, right keeps the third. (2) The simulation, keys 1..7, order 3 (verified): 1,2 -> leaf [1,2]; 3 -> split [1,2]+[3], separator 3 -> root [3]; 4 -> leaf [3,4]; 5 -> split [3,4]+[5], separator 5 -> root [3,5]; 6 -> leaf [5,6]; 7 -> split [5,6]+[7], separator 7 -> root [3,5,7] overflows -> promote middle 5: root [5], children [3] and [7]; [3] has leaves [1,2],[3,4]; [7] has leaves [5,6],[7]. (3) Final structure: root [5], internal [3] and [7], four leaves [1,2], [3,4], [5,6], [7] - height 3. (4) Min-occupancy: every non-root internal node keeps at least ceil(3/2) = 2 children; every non-root leaf keeps at least 1 key.

**The B+ card (every node machine-verified):**

```text
ORDER 3 RULES (max 2
 keys per node)
  internal: between
    ceil(3/2)=2 and 3
    children (root
    exempt)
  leaves: up to 2
    records, linked
    into a chain

SPLIT CONVENTIONS
  leaf overflow: keep
    first 2 keys; new
    leaf gets the
    rest; separator =
    NEW leaf's first
    key (copied)
  internal overflow:
    promote the
    MIDDLE key
    (moved), sides
    keep the rest

INSERT 1..7 (the
 simulation)
  [1] -> [1,2]
  +3: [1,2]+[3] sep 3
      root [3]
  +4: [3,4]
  +5: [3,4]+[5] sep 5
      root [3,5]
  +6: [5,6]
  +7: [5,6]+[7] sep 7
      root [3,5,7]
      OVERFLOWS ->
      promote 5:
  root [5]
    [3]: leaves
         [1,2] [3,4]
    [7]: leaves
         [5,6] [7]
  height: 3; leaves: 4
  (all verified)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Order (p)** | Max children per internal node; leaves hold up to p-1 records. |
| **Separator** | An internal key: copied up (leaf split) or moved up (internal split). |
| **Leaf chain** | The linked list across leaves - the range-query walkway. |
| **Height balance** | Every root-to-leaf path equal length - the B+ invariant. |

**Simple example:** logic first - an insert trace is one rule loop: descend, insert, split if 3, copy/move separator up, repeat upward.

**The trace drill:**

```text
after inserting 5
 (root [3,5]):
  leaves [1,2],[3,4],
        [5]
insert 6:
  descend rightmost:
  [5] -> [5,6]
insert 7:
  [5,6] -> [5,6,7]
  overflow: [5,6]+[7],
  sep 7
  root [3,5] -> [3,5,7]
  overflow: promote 5
  -> root [5], two
     internals

  count the splits:
  3 leaf splits + 1
  root split.
```

- Why records live only in leaves: uniform search cost (one depth) and the chain enables ranges - the two B+-versus-B facts of the next section.
- "Copied up" (leaf) versus "moved up" (internal): the separator's source distinction the exam probes.
- Min-occupancy (half full) is what keeps the tree bushy - and it is paid back at deletes, which borrow or merge instead of wasting space.

**Solved example - the full simulation:** worked slowly, step by step.

1. Question: insert keys 1 through 7 into an empty order-3 B+ tree; give the final structure.
2. 1, 2 land in the root-leaf: [1,2]. Key 3 overflows: [1,2] + [3], separator 3 - root [3].
3. 4 joins the right leaf: [3,4]. Key 5 overflows: [3,4] + [5], separator 5 - root [3,5].
4. 6 joins: [5,6]. Key 7 overflows: [5,6] + [7], separator 7 - root [3,5,7] overflows: promote middle 5.
5. Final answer: root [5]; internal [3] with leaves [1,2], [3,4]; internal [7] with leaves [5,6], [7] - height 3, four leaves (the entire simulation executed by the checker).

**GATE-level points:** what the exam does with this topic.

- Insert-trace items: the final tree (or the root keys alone) after a key sequence.
- Occupancy items: min children of non-root internal nodes (2 at order 3), min leaf keys.
- Cost items: search = height; range = search + chain walk.

**Common mistakes:** avoid these and half the wrong options die.

- Mixed split conventions - state the convention and stay: here, leaves keep the first two, separator is the new leaf's first key.
- Promoting a leaf separator by MOVING it - leaf separators are COPIED; internal middle keys MOVE.
- Letting leaves hold records at different depths - the height invariant never bends.

> **Quick revision:***Order 3: max 2 keys/node; non-root internal >= 2 children; leaves linked, records only in leaves. Convention: leaf split keeps first 2, separator = new leaf's first key (copied); internal split promotes the middle (moved). 1..7 trace: root [5], internals [3]/[7], leaves [1,2],[3,4],[5,6],[7], height 3.*

## Section 4.5 - B Trees versus B+ Trees

The B tree keeps records in internal nodes too (no duplicates); the B+ tree keeps all records in leaves (separators repeat). That one difference re-prices everything: search variance, range queries, and node utilisation.

**What it means:** in a B tree, every key appears ONCE, wherever it fits - internal nodes hold records, so a hit at an internal level stops early (sometimes shorter searches) but there is no leaf chain, and range queries must walk the tree repeatedly. In a B+ tree, internal keys are copies; every search goes to the leaf (uniform, one depth per record), leaves chain into a sorted run (ranges are trivial), and internal nodes hold ONLY separators - so they fan out more per block.

**Why it is needed:** the comparison table is a fixed two-column exam item - B column, B+ column, five rows.

**How it works:** (1) Duplicate structure: B tree - no duplicates ever; B+ - leaf keys reappear as separators. (2) Search: B may stop at an internal hit; B+ always reaches a leaf. (3) Range query: B+ = one search then chain-walk; B = a fresh descent per record. (4) Space: B+ internal nodes, being key-only, fit more children per block - a higher fanout at the same block size. (5) Deletion: B trees must fix internal records in place; B+ deletions touch leaves only (separators can stay as ghosts) - simpler maintenance, the reason databases ship B+.

**The comparison card:**

```text
              B TREE      B+ TREE
records       any node    leaves ONLY
internal      records     separators
contents                  (copies)
duplicates    never       leaf keys
                          copied up
search        may stop    always to
              early      leaf depth
range query   per-record  chain walk
              descents    after one
                          search
fanout        smaller     larger
              (records    (keys only)
              inside)
deletion      internal    leaves only
              fixups      (separators
                          may ghost)
used by       filesystems all major
              (some)      DBMS indexes
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **B tree** | Balanced search tree, records in any node, no duplicates. |
| **B+ tree** | All records in chained leaves; internals hold copied separators. |
| **Ghost separator** | A B+ separator left in place after its leaf record dies - harmless for routing. |

**Simple example:** logic first - every B-vs-B+ item is one row of the table: pick the row the question names.

**The comparison drill:**

```text
"why do range
 queries prefer
 B+ trees?"
  leaves chain ->
  one search, then
  walk the leaves

"why might a B tree
 beat B+ on ONE
 lucky search?"
  the record may
  sit at an
  internal level -
  the search stops
  early

"why do B+ internal
 nodes fan wider?"
  they carry keys
  only - more
  pointers per
  block.

  the exam asks the
  same five rows in
  different words;
  the table IS the
  answer.
```

- "All searches equal depth" is a B+ virtue even when it looks like a cost: predictability beats occasional luck.
- The ghost separator is legal because routing only needs invariants (left subtree < separator <= right), not record existence.
- Filesystems chose B trees for single-key point lookups; databases chose B+ for scans - the exam likes asking WHY each industry picked its side.

**Solved example - pricing the range:** worked slowly, step by step.

1. Question: a range matches 40 consecutive keys in a height-3 tree. Compare block reads: B+ tree versus B tree.
2. B+: one descent to the first matching leaf (3 reads, height) + chain-walk across the span - at 2 records per leaf, 20 leaves - total about 23 reads.
3. B tree: each matching record needs its own descent (its position is unknown): 40 x 3 = 120 reads.
4. The gap widens with the range's size and the tree's height.
5. Final answer: about 23 versus 120 - the leaf chain's arithmetic (the fanout and leaf-chain rules above).

**GATE-level points:** what the exam does with this topic.

- Table items: any row of the five-row comparison.
- Range-cost items: chain walk versus per-record descents.
- Structure items: where records live; duplicate separators' legality in B+ only.

**Common mistakes:** avoid these and half the wrong options die.

- Granting B trees a leaf chain - only B+ trees link leaves.
- Calling B+ separators "records" - they are copies for routing, and may outlive their records.
- Believing B+ searches can stop early - the record is never in an internal node.

> **Quick revision:***B tree: records anywhere, no duplicates, may stop early, no chain, smaller fanout, internal fixups on delete. B+ tree: records in chained leaves, separators copied up, uniform depth, chain ranges, wider fanout, leaf-only deletes (ghost separators OK) - the DBMS choice.*

## Chapter 4 Summary and Revision

### Important definitions

| Term | Meaning |
| --- | --- |
| BFR | floor(block/record): 4096/100 = 40. |
| Heap / sorted costs | 250 blocks: scan 250, avg 125; binary search 8. |
| Primary / secondary index | Ordering key (sparse possible) / other column (always dense). |
| Clustered / unclustered | Data follows index order (cheap ranges) / scattered pointers. |
| Dense / sparse | Per record (10,000) / per block (250). |
| Fanout / levels | 4096/16 = 256; ceil(log_256 N): 1 / 2 / 3 / 3. |
| B+ tree | Records in chained leaves; separators copied; height uniform. |
| B tree | Records in any node; no duplicates; no chain. |

### Important formulas and rules

| Rule | Use |
| --- | --- |
| BFR = floor(block/record); blocks = ceil(N/BFR) | 40 and 250 anchors. |
| Heap search N/2; sorted search log2(blocks) | 125 vs 8. |
| Dense entries N; sparse = blocks | 10,000 vs 250. |
| Fanout = block/entry; levels = ceil(log_f N) | 256; 65,536 boundary. |
| Leaf split: keep first 2, separator = new leaf's first key (copied) | Insert trace. |
| Internal split: middle key promoted (moved) | Root [5] promotion. |
| Insert 1..7 -> root [5], internals [3]/[7], leaves [1,2],[3,4],[5,6],[7] | The verified simulation. |

### Important concepts

- Cost is block reads; the blocking factor converts records to blocks.
- Order helps only its own key - secondary indexes are dense by necessity.
- Multilevel indexes turn linear into logarithmic; the fanout ladder's boundaries are powers of the fanout.
- The B+ tree is the self-maintaining multilevel index: splits keep it balanced, leaves chain for ranges.
- B versus B+ is one structural difference (where records live) with five consequences.

### Common mistakes

- Rounding BFR up; counting records as blocks.
- Sparse secondary indexes; two clustered orders.
- log base slips; forgetting the +1 data read.
- Mixed split conventions; moved-leaf-separators (copied) and ghost-separator confusion.

### GATE examination notes

- Bankable items: BFR and blocks, one cost comparison, dense/sparse sizes, the level count, one B+ insert trace (root keys or full tree), one B-vs-B+ row.
- Every number in the anchors (40, 250, 125, 8, 256, 1/2/3/3, and every node of the 1..7 simulation) is checker-verified.
- State the split convention before tracing - GATE solutions specify it, and so should you.

### Ten practice questions (mixed difficulty)

**Q1.** (E) With 2048-byte blocks and 64-byte records (unspanned), the blocking factor is:

- (A) 32
- (B) 33
- (C) 31
- (D) 64

**Q2.** (E) An index built on a column other than the file's ordering key is called:

- (A) primary
- (B) clustered
- (C) secondary
- (D) sparse

**Q3.** (E) A sparse index contains one entry per:

- (A) record
- (B) block
- (C) distinct key
- (D) attribute

**Q4.** (M) On the standing file (250 blocks), a binary search for one record costs about how many block reads?

- (A) 250
- (B) 125
- (C) 8
- (D) 40

**Q5.** (M) With 4096-byte blocks and 16-byte index entries, the fanout is:

- (A) 4096
- (B) 256
- (C) 128
- (D) 512

**Q6.** (M) A dense index over 10,000 records spans how many index blocks (fanout 256)?

- (A) 40
- (B) 39
- (C) 41
- (D) 1

**Q7.** (M) In the order-3 B+ tree of the insert simulation (keys 1..7), the root keys after all inserts are:

- (A) [3, 5, 7]
- (B) [5]
- (C) [3, 5]
- (D) [4]

**Q8.** (H) With fanout 256, the smallest number of leaf entries that requires THREE index levels is:

- (A) 65,536
- (B) 65,537
- (C) 16,777,216
- (D) 256

**Q9.** (H) In a B+ tree, the keys in internal nodes are:

- (A) records stored in place
- (B) copies used only for routing, possibly outliving their records
- (C) always absent - B+ internals hold pointers only
- (D) hash values

**Q10.** (H) A height-3 B+ tree (order 3, 2 records per leaf) answers a 40-record range query with about how many block reads, versus a B tree of the same shape?

- (A) 23 versus 120
- (B) 120 versus 23
- (C) 3 versus 3
- (D) 40 versus 40

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **A** | floor(2048/64) = 32 - unspanned floors. |
| 2 | **C** | Non-ordering key = secondary; and it must be dense. |
| 3 | **B** | Sparse = one entry per block (sorted file only). |
| 4 | **C** | ceil(log2 250) = 8 reads (verified). |
| 5 | **B** | 4096/16 = 256. |
| 6 | **A** | ceil(10,000/256) = 40 blocks of index entries. |
| 7 | **B** | After the 7th insert the root [3,5,7] overflows; promoting middle 5 leaves root [5] (verified). |
| 8 | **B** | 256^2 = 65,536 fits in 2 levels; 65,537 forces a third. |
| 9 | **B** | B+ internals hold copied separators - ghosts may outlive their leaf records. |
| 10 | **A** | 3 (descent) + 20 (leaf-chain blocks at 2/leaf) = 23; B tree pays 3 per record: 120. |

</details>
