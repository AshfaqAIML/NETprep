# Chapter 7 - Binary Heaps - Fast Priority Order

> Subject: Programming and Data Structures (Section 4)
> Place in the textbook: Part C, Units C1 and C2 - Non-Linear Data Structures
> Follows: the approved chapter structure (Step 3)
> Prepared: 15 December 2026

A queue serves whoever came first; a stack serves whoever came last; real systems often need something else - the MOST IMPORTANT item first, whoever arrived whenever. The heap serves the extreme item instantly, and keeps serving it cheaply. It is also the subject's champion of array trickery: a tree living inside a plain array with no pointers at all.

How this chapter works: six lessons, one running example heap traced through every operation. The heap property comes first, then the array layout and its three index formulas, then the two repair operations (bubble-up and bubble-down), then building heaps from scratch, and finally what heaps are for.

Prerequisites: binary trees (Chapter 6, especially the complete shape and floor(log2 n) height) and arrays (Chapter 4). The heap is a complete binary tree stored in an array - nothing more than those two ideas combined with one ordering rule.

## Section 7.1 - The Heap Idea

Two rules define a heap: a shape rule and an order rule. Together they guarantee that the extreme item always sits exactly where you can reach it instantly - the root.

**What it means:** a binary heap is a complete binary tree (Section 6.2's shape - every level full except perhaps the last, packed left to right) whose keys satisfy the heap property: every parent's key is at most (min-heap) or at least (max-heap) its children's keys. In a min-heap the root is the smallest key; in a max-heap the largest: the root = extreme, always.

**Why it is needed:** queues and stacks care about arrival; priority systems care about importance - the emergency room serves the most critical patient, not the first to walk in. The heap answers 'who is most important?' in one step, and stays correct after every insertion and removal.

**How it works:** completeness guarantees the tree is short (height floor(log2 n)) and gap-free, which is exactly what lets it live inside an array (Section 7.2). The heap property guarantees the extreme at the root, and weakly orders everything else - a heap is NOT sorted, only the root is special.

**One heap, two genders (the same 7 keys):**

```text
MIN-HEAP (parent <= children)     MAX-HEAP (parent >= children)

          1                                   7
        /   \                               /   \
       3      2                            3      6
      / \    / \                          / \    / \
     6   5  4    7                       1  2   4   5

root = 1 = the SMALLEST             root = 7 = the LARGEST

Both are COMPLETE: packed levels, last level
left-to-right - the shape rule is the same.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Binary heap** | a complete binary tree with keys ordered by the heap property. |
| **Heap property** | every parent is at most its children (min-heap) or at least its children (max-heap) - order between generations, no order among siblings. |
| **Min-heap** | parent <= children; the smallest key sits at the root. |
| **Max-heap** | parent >= children; the largest key sits at the root. |
| **Root = extreme** | the minimum in a min-heap, the maximum in a max-heap - the heap's whole purpose in three words. |
| **Completeness** | the shape rule: all levels full except possibly the last, filled left to right; it forces height floor(log2 n). |
| **Priority order** | serving by importance rather than arrival; the need heaps exist to fill. |

**Simple example:** logic first - the heap property is checked one parent against its own children; nothing else in the tree needs comparing.

**Checking the min-heap property on 4 nodes:**

```text
        2
       / \
      3   1        <- is this a min-heap?

parent 2 vs children 3 and 1: 2 <= 3 true, 2 <= 1 FALSE.
NOT a heap: the property must hold at EVERY parent.
```

- The failure above is instructive: 1 is SMALLER than the root 2, yet sits below - in a heap nothing below the root may beat it.
- Siblings never compare: 6, 5, 4, 7 in the min-heap picture are in no order among themselves - and that is legal.
- A heap is not sorted - only the root is special. The array of a heap is NOT a sorted array; confusing the two is the classic true/false trap.

**Solved example - is this array a heap? (the eye-check method):** worked slowly, step by step.

1. Question: is  2, 3, 1  (as a 3-node complete tree: 2 with children 3 and 1) a min-heap?
2. Draw the tree: root 2, left child 3, right child 1.
3. Check every parent: parent 2 against children 3 and 1. 2 <= 3 holds; 2 <= 1 fails.
4. One violated parent is enough: the heap property is universal (every parent), not average.
5. Final answer: no - the 1 below the root beats the root, so the smallest key is not at the root (root = extreme is broken).

**Solved example - siblings out of order - still a heap:** worked slowly, step by step.

1. Question: is the array [1, 5, 3, 7, 6] (1-based, level-order storage) a min-heap? Is it sorted?
2. Draw the tree: root 1; children 5 and 3; 5's children 7 and 6 (index 2's children are 4 and 5).
3. Check every parent: 1 <= 5 and 1 <= 3; 5 <= 7 and 5 <= 6 - all four comparisons hold.
4. So it IS a min-heap. But the array is NOT sorted: 5 stands before 3 (level 1), 7 before 6 (level 2).
5. Final answer: a valid min-heap that is not sorted - sibling order (5 before 3) is free, and only the root is guaranteed. The two rules of Section 7.1 in one example: complete? yes. Ordered parent-to-child? yes. Sorted? never promised.

**GATE-level points:** what the exam does with this topic.

- The definition is asked as true/false sets: heap = complete + heap property; the root is the extreme; siblings unordered; the array is not sorted.
- Know BOTH genders: GATE's default 'heap' is whichever the question says; option pairs usually include min-heap answers in max-heap questions.
- Completeness is not optional: a heap-order tree with a gap is not a heap - it must be a complete binary tree.

**Common mistakes:** avoid these and half the wrong options die.

- Believing a heap is a sorted structure - only the root is guaranteed; reading a heap array as sorted is the number-one trap.
- Checking order between siblings - the property binds parent to child only; siblings are free.
- Forgetting completeness - a sparse tree with perfect parent-child order is still not a heap.
- Mixing the genders mid-question: half the wrong answers in heap numericals are max-heap answers to min-heap questions.

> **Quick revision:** *Heap = complete binary tree + heap property (parent <= children = min-heap; parent >= children = max-heap). Root = extreme: smallest (min-heap) or largest (max-heap). Siblings unordered, array not sorted. Completeness forces height floor(log2 n) and the array layout of the next section.*

## Section 7.2 - Heap as an Array

Because a heap is complete, its nodes have no gaps - so a level order walk meets them in a fixed order, and they can live in a plain array with the indexes doing all the work of pointers. Three formulas replace every pointer in the tree.

**What it means:** stored by level-order storage (the level order traversal of Section 6.3 written into an array), the children of index i always sit at 2i and 2i + 1, and the parent of index i always sits at floor(i/2) - with 1-based indexing: parent(i) = floor(i/2), left(i) = 2i, right(i) = 2i + 1.

**Why it is needed:** no pointers means no node struct, no malloc, no overhead (Section 5.7's per-node cost) - and better: any index i computes its relatives with one multiplication, so navigation is pure arithmetic. This is the array's O(1) access (Chapter 4) made to carry a tree.

**How it works:** place the root at index 1; its two children at 2 and 3; their children at 4, 5, 6, 7 - each level filling the next indexes left to right. The completeness guarantees no holes, so the parent/child formulas never miss.

**The running example heap as a picture and as an array:**

```text
            1            index: 1
          /   \
         3      2         indexes: 2, 3
        / \    / \
       6   5  4   7      indexes: 4, 5, 6, 7

array (1-based):   [1,  3,  2,  6,  5,  4,  7]
index:              1   2   3   4   5   6   7

parent(6) = floor(6/2) = 3      node 4's parent is node 2
left(3)    = 6                  node 2's left child is node 4
right(3)   = 7                  node 2's right child is node 7
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Level-order storage** | storing the nodes in level order (root, then level 1 left-to-right, then level 2...) into consecutive array slots. |
| **parent(i) = floor(i/2)** | the parent's index in 1-based array storage. |
| **left(i) = 2i** | the left child's index. |
| **right(i) = 2i + 1** | the right child's index. |
| **1-based indexing** | root at index 1, which makes the three formulas exact; (0-based storage uses left = 2i+1, right = 2i+2, parent = floor((i-1)/2)). |
| **Leaf range** | indexes above floor(n/2) are leaves (their children would exceed n); indexes 1..floor(n/2) are internal. |

**Simple example:** logic first - the formulas are pure arithmetic: to find a relative, compute the index; to check the heap property, compare parent(i) with 2i and 2i+1.

**Code (heap property check on an array):**

```text
#include <stdio.h>
int h[8] = {0, 1, 3, 2, 6, 5, 4, 7};   /* index 0 unused */
int n = 7;

int isMinHeap(void) {
    int i;
    for (i = 1; i <= n / 2; i++) {          /* internal only */
        if (2*i <= n && h[i] > h[2*i])      /* left child   */
            return 0;
        if (2*i + 1 <= n && h[i] > h[2*i + 1]) /* right child */
            return 0;
    }
    return 1;
}
int main() {
    printf("%d\n", isMinHeap());
    return 0;
}
```

**Output:**

```text
1
```

- The loop runs only to n/2: only internal nodes have children - the leaf range i > floor(n/2) needs no checking.
- Each check compares a parent with at most its two children - the whole verification is O(n) with no tree walking at all.
- The same array, read as a tree via the formulas, IS the heap: no second data structure exists.

**Solved example - navigating with the three formulas:** worked slowly, step by step.

1. Question: in a 10-node heap (indexes 1..10), what are the children of index 4, the parent of index 9, and all the leaf indexes?
2. Children of 4: left(4) = 2*4 = 8, right(4) = 2*4 + 1 = 9.
3. Parent of 9: floor(9/2) = 4.
4. Leaf range: indexes i with 2i > 10, i.e. i > 5: indexes 6, 7, 8, 9, 10 are leaves; 1..5 are internal.
5. Final answer: children 8 and 9; parent 4; leaves 6-10. Note index 4 is the parent of 9 AND 8 - the formulas never collide because completeness leaves no gaps.

**GATE-level points:** what the exam does with this topic.

- The three formulas are one-mark bankers: parent(i) = floor(i/2), left(i) = 2i, right(i) = 2i + 1 (1-based); also know the 0-based variants.
- Leaf/internal range questions: leaves are indexes floor(n/2) + 1 .. n - asked directly and used in build-heap (Section 7.5).
- Index-vs-position: with n = 7, index 7's parent is floor(7/2) = 3 - the floor matters for odd indexes; forgetting it is the standard wrong option.

**Common mistakes:** avoid these and half the wrong options die.

- Using 0-based formulas on a 1-based picture (or vice versa) - the root at index 1 is the 1-based tell; check it first.
- Forgetting the floor: parent(7) is 3, not 3.5 or 4.
- Testing children beyond n: 2i or 2i+1 may run past the array's end - always bounds-check in code questions.
- Drawing pointers: the heap array has NO pointers; relatives are computed, never stored (that is the point).

> **Quick revision:** *Level-order storage turns a heap into an array: parent(i) = floor(i/2), left(i) = 2i, right(i) = 2i + 1 (1-based). Leaves: indexes > floor(n/2). No pointers, no nodes - one array, three formulas, and O(1) index arithmetic for every family relation.*

## Section 7.3 - Insert

Adding a key must keep both heap rules intact: completeness is easy (the new node takes the next free slot - the end of the array), and the heap property is repaired by walking the newcomer UP while it beats its parent.

**What it means:** to insert, append the new key at index n+1 (preserving completeness), then bubble-up: while the new key beats its parent (smaller in a min-heap), swap the two. The newcomer rises until its parent is no worse.

**Why it is needed:** insertion is the heap's daily operation (every arriving task, every incoming request). It must be fast: at most one swap per LEVEL, so at most height = floor(log2 n) swaps - O(log n), guaranteed by the complete shape staying short.

**How it works:** the bubble-up loop is two lines: compare with parent(i) = floor(i/2), swap if out of order, i = floor(i/2), repeat. Each swap lifts the key exactly one level; the walk stops at the root or at a parent that is already in order.

**Insert 0 into the running example (min-heap):**

```text
start:  [1,  3,  2,  6,  5,  4,  7]          n = 7
append 0 at index 8 (next free slot - completeness kept):
       [1,  3,  2,  6,  5,  4,  7,  0]

bubble-up at i = 8: parent(8) = 4, h[4] = 6;  0 < 6  -> swap
       [1,  3,  2,  0,  5,  4,  7,  6]
i = 4: parent(4) = 2, h[2] = 3;  0 < 3  -> swap
       [1,  0,  2,  3,  5,  4,  7,  6]
i = 2: parent(2) = 1, h[1] = 1;  0 < 1  -> swap
       [0,  1,  2,  3,  5,  4,  7,  6]
i = 1: the root - stop.  Swap count: 3.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Insert (heap)** | append at the end, then bubble-up: the two-step procedure. |
| **Bubble-up (sift-up)** | repeatedly swap a violating node with its parent until the heap property holds again. |
| **Swap count** | the number of swaps an insert performs - at most the height, floor(log2 n); GATE asks for the exact count on small heaps. |
| **Percolate** | another textbook name for the bubbling repair (up on insert, down on delete). |

**Simple example:** logic first - the new key can only disturb ONE path (its ancestors); everything else was already ordered, so the repair walks that single path upward.

**Code (insert into the array):**

```text
void insert(int h[], int *n, int x) {
    int i;
    (*n)++;            /* the new slot        */
    i = *n;
    h[i] = x;          /* append (completeness) */
    while (i > 1 && h[i] < h[i / 2]) {   /* bubble-up  */
        swap(&h[i], &h[i / 2]);
        i = i / 2;     /* climb one level     */
    }
}
/* insert(h, &n, 0) on the example performs exactly
   3 swaps, as traced above: 6 <- 0 <- ... */
```

**Output (state after insert):**

```text
[0, 1, 2, 3, 5, 4, 7, 6]     n = 8
still a min-heap: check parents 1..4 - all hold
```

- The insert path is one root-to-leaf line turned upside down: at most height swaps = floor(log2 n) = 3 for 7-8 nodes.
- A large key inserted into a min-heap may need ZERO swaps - it lands and stays; the worst case is a new extreme rising to the root.
- Each swap fixes the property between exactly one parent-child pair; the loop condition (beats parent?) is the entire algorithm.

**Solved example - counting the swaps (exam form):** worked slowly, step by step.

1. Question: insert key 5 into the min-heap [10, 20, 15, 30, 25] (n = 5). How many swaps does the bubble-up perform?
2. Append: [10, 20, 15, 30, 25, 5], new key at index 6.
3. parent(6) = 3: h[3] = 15; 5 < 15 -> swap. [10, 20, 5, 30, 25, 15]; i = 3.
4. parent(3) = 1: h[1] = 10; 5 < 10 -> swap. [5, 20, 10, 30, 25, 15]; i = 1.
5. At the root: stop. Swap count = 2.
6. Final answer: 2 swaps, and 5 - the new minimum - ends at the root, exactly where a min-heap keeps its extreme.

**GATE-level points:** what the exam does with this topic.

- Swap-count questions on 5-8 node heaps are the standard numerical - trace them exactly as above; never answer 'about log n' when a number is wanted.
- The bound: at most floor(log2 n) swaps per insert - O(log n); a zero-swap insert (key already larger than parent) is a favourite trick option.
- The newcomer only ever meets its ANCESTORS - the rest of the heap is untouched; that is why the cost is the path, not the tree.

**Common mistakes:** avoid these and half the wrong options die.

- Bubbling DOWN on insert - the newcomer climbs; only the deleted root sinks (Section 7.4).
- Inserting at index 1 or at the root - completeness demands the NEXT FREE SLOT at the end; the root position is earned by bubbling, never taken.
- Comparing with the wrong parent: parent(i) = floor(i/2) - for i = 5 that is 2, not 2.5.
- Stopping one swap early: the loop continues while the key beats the parent, INCLUDING the case where the parent is the root.

> **Quick revision:** *Insert = append at n+1 (completeness), then bubble-up: while key < parent (min-heap), swap with parent(i) = floor(i/2) and climb. At most floor(log2 n) swaps -> O(log n). Trace the swap count exactly on small heaps; a large key may swap zero times.*

## Section 7.4 - Delete Root

Serving the extreme means removing the root - but the root cannot just vanish: the tree must stay complete. The standard trick: the LAST key takes the throne, then sinks to wherever it belongs.

**What it means:** delete root (extract): save the root key (the answer), move the array's LAST key to the root slot, then bubble-down: while the moved key is worse than a child, swap it with the better child - in a min-heap, the SMALLER child. The better-child rule keeps the smaller key above, where it can legally sit.

**Why it is needed:** extracting the extreme is a priority queue's whole job (Section 7.6). It must preserve both rules at once: moving the last key keeps completeness for free, and the sink repairs the property.

**How it works:** after the root key is taken and the last key moved to index 1, the bubble-down loop at index i compares the key with left(2i) and right(2i+1): if the better (smaller) child beats the key, swap with THAT child and descend; stop when both children are no better or a leaf is reached.

**Extract-min from the running example:**

```text
start:  [1,  3,  2,  6,  5,  4,  7]        n = 7
answer = root = 1; move LAST key (7) to the root:
       [7,  3,  2,  6,  5,  4]              n = 6

bubble-down at i = 1 (key 7):
  children: h[2] = 3, h[3] = 2; better child = 2 (index 3)
  7 > 2 -> swap:  [2,  3,  7,  6,  5,  4]
descend to i = 3 (key 7):
  children: h[6] = 4 (h[7] does not exist); better child = 4
  7 > 4 -> swap:  [2,  3,  4,  6,  5,  7]
descend to i = 6: no children (12 > 6) - stop.

final heap: [2, 3, 4, 6, 5, 7]   swaps: 2    extracted: 1
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Delete root (extract)** | remove the extreme: save it, move the last key to the root, bubble-down. |
| **Extract-min / extract-max** | the delete-root operation on a min-heap / max-heap - the priority queue's serve. |
| **Bubble-down (sift-down)** | repeatedly swap a violating node with its better child until the property holds. |
| **Better-child rule** | in a min-heap, sink toward the SMALLER child (the max-heap: the larger) - so the child that rises is the one that may sit above the other. |
| **Last-key move** | copying the array's last element to the root - the step that preserves completeness. |

**Simple example:** logic first - one key is out of place (the moved one); everything else was fine, so the repair walks ONE root-to-leaf path downward.

**Code (extract-min):**

```text
int extractMin(int h[], int *n) {
    int root = h[1], i = 1, best;
    h[1] = h[*n];        /* last key takes the throne  */
    (*n)--;               /* array shrinks             */
    while (2*i <= *n) {   /* while a left child exists  */
        best = 2*i;                       /* left child    */
        if (2*i + 1 <= *n && h[2*i + 1] < h[best])
            best = 2*i + 1;               /* better child  */
        if (h[i] <= h[best]) break;       /* order restored */
        swap(&h[i], &h[best]);
        i = best;        /* sink one level            */
    }
    return root;
}
```

**Output (on the example):**

```text
returns 1; heap becomes [2, 3, 4, 6, 5, 7]  (2 swaps)
```

- The sinking key swaps at most once per level: at most floor(log2 n) swaps - O(log n), the height bound again.
- Why the better child: sinking toward the LARGER child in a min-heap would put a larger key above a smaller one - property broken.
- Reading the root WITHOUT removing it (peek, get-min) is just h[1]: O(1) - the contrast with extract's O(log n) is the price list of Section 7.6.

**Solved example - extract, then extract again:** worked slowly, step by step.

1. Question: the min-heap is [1, 3, 2] (n = 3). Extract twice; show each final heap.
2. First extract: answer 1; last key 2 moves to the root: [2, 3]; bubble-down at 1: child h[2] = 3; 2 < 3, order holds - stop. Heap: [2, 3].
3. Second extract: answer 2; last key 3 moves to the root: [3]; no children - no bubbling. Heap: [3].
4. Final answer: extraction order 1, then 2 (ascending - extraction always serves the current extreme); final heap [3].
5. Note the contrast: the FIRST extract needed zero swaps (the moved key happened to fit), the standard extract up to log n - 'at most' is the guarantee, traces give the exact count.

**Solved example - extract-max from a max-heap (the gender flip):** worked slowly, step by step.

1. Question: extract-max from the max-heap [9, 5, 7, 1, 3, 6] (n = 6). Show the resulting heap and the swap count.
2. The answer returned is the root, 9. The LAST key (6) moves to the root: [6, 5, 7, 1, 3], n = 5.
3. Bubble-down at index 1 (key 6): children h[2] = 5, h[3] = 7. For a MAX-heap the better child is the LARGER: 7 at index 3.
4. 6 < 7 -> swap: [7, 5, 6, 1, 3]; descend to index 3. Children would be indexes 6 and 7 - both beyond n = 5: stop.
5. Final answer: heap [7, 5, 6, 1, 3], extracted 9, exactly 1 swap. Verify: 7 >= 5, 6 and 5 >= 1, 3 - a max-heap, and the better-child rule flipped to larger exactly as in the build-heap example of Section 7.5.

**GATE-level points:** what the exam does with this topic.

- Extract traces (final heap + swap count) are the standard numerical - always move the LAST key first, then sink along the better-child path.
- The cost pair: peek O(1) versus extract O(log n) - asked as statements repeatedly.
- n successive extracts from a heap emit the keys in sorted order (min-heap: ascending) - the observation behind heapsort (Section 7.6).

**Common mistakes:** avoid these and half the wrong options die.

- Deleting the root by shifting the array left - heaps never shift; the last key jumps to the root.
- Sinking toward the worse child - the better-child rule (smaller child in a min-heap) is what keeps the property intact.
- Comparing the moved key with only one child - check BOTH children and pick the better (when both exist).
- Forgetting that extract returns a value: the extracted key is the answer, and the heap must be shown AFTER the repair.

> **Quick revision:** *Extract: save root (the answer); move the LAST key to index 1; bubble-down - swap with the better child (smaller in a min-heap) while out of order. At most floor(log2 n) swaps: O(log n). Peek is O(1), extract is O(log n). Successive extracts emit the keys in sorted order.*

## Section 7.5 - Build-Heap

A heap usually starts as a pile of unorganised keys, not as an empty structure. Building it in one pass - rather than inserting key after key - has a celebrated surprise: the total work is O(n), not O(n log n).

**What it means:** build-heap turns an arbitrary array into a heap in place: bottom-up heapify - starting at the last internal node (index floor(n/2)) and walking down to 1, bubble-down each subtree's root so that every subtree becomes a heap.

**Why it is needed:** priority queues are born full (a day's tasks dumped at once), and heapsort's first move is a build-heap. Doing it the naive way - n inserts at O(log n) each - costs O(n log n); the bottom-up pass costs only O(n), the known result GATE asks by name.

**How it works:** leaves are already 1-node heaps (nothing to fix), so the first interesting node is the last parent, index floor(n/2). Repair it by bubble-down, move one index left, repeat. Each repair sinks a key at most to the bottom of ITS subtree - and the left half of the array has almost no height to sink through.

**Bottom-up heapify of [4, 10, 3, 5, 1] into a min-heap:**

```text
array:  [4, 10, 3, 5, 1]      n = 5, first parent i = floor(5/2) = 2

i = 2 (key 10): children h[4]=5, h[5]=1; better child = 1
   10 > 1 -> swap (1 swap):   [4, 1, 3, 5, 10]
   sank to index 5: no children (10 > 5) - stop.

i = 1 (key 4): children h[2]=1, h[3]=3; better child = 1
   4 > 1 -> swap (1 swap):    [1, 4, 3, 5, 10]
   sank to index 2: children 5, 10 - 4 < 5, order holds - stop.

total swaps: 2   result: [1, 4, 3, 5, 10] - a min-heap
(1|4,3 holds; 4|5,10 holds) - and NOT sorted.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Build-heap** | converting an arbitrary array into a heap in place, in one pass. |
| **Bottom-up heapify** | repairing subtrees from the last parent (floor(n/2)) down to the root, each by bubble-down. |
| **Last parent** | index floor(n/2): the deepest node with children; where the build pass starts. |
| **O(n) result** | the total work of bottom-up heapify: heights are small where nodes are many - the famous build-heap bound. |
| **In place** | no second array is used: the heap grows inside the original one. |

**Simple example:** logic first - only the internal half can be broken; leaves are trivially heaps, so the pass simply fixes parents from right to left, deepest first.

**Code (the whole build):**

```text
void buildHeap(int h[], int n) {
    int i;
    for (i = n / 2; i >= 1; i--)   /* last parent up to root */
        bubbleDown(h, n, i);        /* the Section 7.4 sink  */
}
/* buildHeap([4,10,3,5,1], 5):
   i=2: one swap; i=1: one swap  ->  [1,4,3,5,10] */
```

- The pass runs bubble-down (Section 7.4's routine) - no new machinery, only the order of application.
- Why O(n) overall: about n/2 nodes have height 0 or 1 and sink barely; only a handful of nodes near the root can sink far. Summed: about 2n units of work.
- Contrast the naive way: 5 separate inserts on the same array cost up to 5 x O(log 5) - the same size, worse bound.

**Solved example - build a MAX-heap (the gender flip):** worked slowly, step by step.

1. Question: build a max-heap from [4, 10, 3, 5, 1] by bottom-up heapify.
2. i = 2 (key 10): children 5, 1; the better child for a MAX-heap is the LARGER: 5. But 10 > 5 already - order holds, no swap.
3. i = 1 (key 4): children 10 and 3; better (larger) child = 10. 4 < 10 -> swap: [10, 4, 3, 5, 1]; sank to index 2: child 5; 4 < 5 -> swap: [10, 5, 3, 4, 1].
4. Final answer: [10, 5, 3, 4, 1], 2 swaps - the better-child rule flipped to larger, everything else identical.

**GATE-level points:** what the exam does with this topic.

- The O(n) result is asked as a fact: 'build-heap is O(n)' - state it; the derivation (most nodes are near the bottom) explains it.
- Trace questions use n = 5..7: first parent = floor(n/2), repairs right-to-left, count the exact swaps.
- Build-heap fixes SUBTREES bottom-up: each node's repair assumes its own subtree's children are already heaps - that is why the pass runs right-to-left, deepest first.

**Common mistakes:** avoid these and half the wrong options die.

- Starting the pass at the root instead of the last parent - top-down repairing does not have the O(n) guarantee and produces a different swap count.
- Skipping the floor: the first parent is floor(n/2) (index 2 for n = 5, index 3 for n = 6).
- Heapifying leaves - indexes above n/2 have no children; repairing them does nothing.
- Expecting a sorted array from build-heap - only the heap property is established; the result is a heap, not a sort.

> **Quick revision:** *Build-heap = bottom-up heapify: for i = floor(n/2) down to 1, bubble-down node i. Leaves (i > n/2) are already heaps. Total cost O(n) - the famous result. Same array in place; min-heap or max-heap by the better-child rule (smaller / larger child). The result is a heap, NOT a sorted array.*

## Section 7.6 - Heap Uses

What is all this machinery for? Two things: the priority queue - the structure that serves by importance - and heapsort, the array-based O(n log n) sort. Both are priced by the heap's operations.

**What it means:** a priority queue serves the most important item first; implemented as a heap, its price list reads: get-min O(1) (read the root), extract O(log n) (remove the root, bubble-down), insert O(log n) (append, bubble-up). The heapsort outline: build-heap the array in O(n), then extract all n keys - each O(log n) - so the total is O(n log n).

**Why it is needed:** operating systems run ready queues by priority; Dijkstra's shortest path (a later subject) picks the closest unsettled city from a priority queue; event simulations always process the next-soonest event. And heapsort is the sort that needs no extra memory at all - in place, unlike merge sort.

**How it works:** the heap keeps the extreme ONE step away; every operation is one bubbling pass, so the log-depth shortness of the complete tree prices everything. Heapsort's two phases: build the heap (O(n)), then repeatedly swap the root with the last element and shrink the heap - extracting in sorted position without a second array.

| Operation | What happens | Cost |
| --- | --- | --- |
| get-min / get-max (peek) | read h[1]; nothing moves | O(1) |
| insert | append at the end, bubble-up | O(log n) |
| extract-min / extract-max | remove root, last key up, bubble-down | O(log n) |
| build-heap | bottom-up heapify of n keys | O(n) |
| heapsort | build-heap + n extracts | O(n log n) overall |

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Priority queue** | an abstract structure serving the highest-priority item first - implemented by a heap (min- or max-heap by convention). |
| **Heapsort outline** | phase 1: build-heap O(n); phase 2: n extractions x O(log n); total O(n log n), in place. |
| **Get-min (peek)** | reading the root without removing it: O(1). |
| **Extract** | removing and returning the extreme: O(log n) - the removal is what costs. |
| **In-place sort** | sorting inside the original array without significant extra memory; heapsort's selling point. |

**Simple example:** logic first - the priority queue is just the heap's operations wearing an application's clothes; the outline below traces one day of tasks.

**A priority queue in action (min-heap of deadlines):**

```text
insert(3)  insert(1)  insert(2)      -> heap [1, 3, 2]
get-min    -> 1  (peek: O(1), root only)
extract    -> 1  served; heap [2, 3]
insert(0)                     -> heap [0, 2, 3]
extract    -> 0  served; heap [2, 3]
extract    -> 2  served; heap [3]

service order: 1, 0, 2 - always the current minimum,
arrivals changing nothing about who comes next.
```

**Solved example - pricing a sequence of operations:** worked slowly, step by step.

1. Question: on a heap of n = 1000 keys, a program performs 1 build-heap (from the raw array), then 50 get-min calls, then 20 extracts. Give the total cost in big-O terms.
2. build-heap: O(n) = O(1000).
3. 50 get-min calls: each O(1) -> O(50).
4. 20 extracts: each O(log n) = O(log 1000) = about 10 swaps -> O(20 log n).
5. Final answer: O(n) + O(1) + O(log n) sums dominated by the build: O(n) overall - reading is free, serving is cheap, building is linear.

**Solved example - heapsort on three keys, phase by phase:** worked slowly, step by step.

1. Question: heapsort the array [4, 1, 3] ascending. Use a max-heap and show both phases.
2. Phase 1 - build a max-heap: first parent is index floor(3/2) = 1 (key 4); children 1 and 3; the larger is 3, and 4 >= 3 - order holds, no swap. Heap: [4, 1, 3].
3. Phase 2 - repeatedly swap the root with the LAST heap key, shrink the heap, repair: swap 4 and 3 -> [3, 1, 4]: the 4 is sorted at the end. Heap part is [3, 1]; bubble-down the moved 3: child 1; 3 >= 1, holds.
4. Swap the root 3 with the last heap key 1 -> [1, 3, 4]: the 3 joins the sorted tail. Heap part is [1] - one key, done.
5. Final answer: [1, 3, 4], with 0 build swaps and 2 extraction rounds. The heap shrinks as the sorted tail grows - in place, no second array, O(n log n) by the price list.

**GATE-level points:** what the exam does with this topic.

- The price list is asked statement by statement: get-min O(1), insert O(log n), extract O(log n), build O(n), heapsort O(n log n).
- Heapsort is stated as the outline: build + repeated extract - and noted as IN PLACE (versus merge sort's O(n) extra).
- Priority-queue identification questions: 'which structure serves the smallest/largest first?' - the heap, not a stack, queue or BST (the BST also serves order but at O(h) with pointer overhead).

**Common mistakes:** avoid these and half the wrong options die.

- Charging get-min O(log n) - reading the root is ONE array access; only REMOVAL (extract) pays the log.
- Charging build-heap O(n log n) - the bottom-up pass is O(n); only n separate INSERTS would be O(n log n).
- Believing successive extracts return keys in arbitrary order - they return the keys SORTED (ascending from a min-heap); that is heapsort's mechanism.
- Confusing the heap (the structure) with the priority queue (the job description) - the heap is the standard implementation, not the definition.

> **Quick revision:** *Priority queue = serve-the-extreme, implemented by a heap. Price list: get-min O(1); insert O(log n); extract O(log n); build-heap O(n); heapsort = build + n extracts = O(n log n), in place. Successive extracts emit sorted order. Heaps serve importance; queues serve arrival; stacks serve recency.*

## Chapter 7 Summary and Revision

The chapter compressed: definitions collected from all six lessons, the index formulas and cost rules that decide heap questions, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Full step-by-step solutions follow in the next project step.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Binary heap** | a complete binary tree with keys ordered by the heap property. |
| **Heap property** | every parent is at most its children (min-heap) or at least its children (max-heap) - order between generations, no order among siblings. |
| **Min-heap** | parent <= children; the smallest key sits at the root. |
| **Max-heap** | parent >= children; the largest key sits at the root. |
| **Root = extreme** | the minimum in a min-heap, the maximum in a max-heap - the heap's whole purpose in three words. |
| **Completeness** | the shape rule: all levels full except possibly the last, filled left to right; it forces height floor(log2 n). |
| **Priority order** | serving by importance rather than arrival; the need heaps exist to fill. |
| **Level-order storage** | storing the nodes in level order (root, then level 1 left-to-right, then level 2...) into consecutive array slots. |
| **parent(i) = floor(i/2)** | the parent's index in 1-based array storage. |
| **left(i) = 2i** | the left child's index. |
| **right(i) = 2i + 1** | the right child's index. |
| **1-based indexing** | root at index 1, which makes the three formulas exact; (0-based storage uses left = 2i+1, right = 2i+2, parent = floor((i-1)/2)). |
| **Leaf range** | indexes above floor(n/2) are leaves (their children would exceed n); indexes 1..floor(n/2) are internal. |
| **Insert (heap)** | append at the end, then bubble-up: the two-step procedure. |
| **Bubble-up (sift-up)** | repeatedly swap a violating node with its parent until the heap property holds again. |
| **Swap count** | the number of swaps an insert performs - at most the height, floor(log2 n); GATE asks for the exact count on small heaps. |
| **Percolate** | another textbook name for the bubbling repair (up on insert, down on delete). |
| **Delete root (extract)** | remove the extreme: save it, move the last key to the root, bubble-down. |
| **Extract-min / extract-max** | the delete-root operation on a min-heap / max-heap - the priority queue's serve. |
| **Bubble-down (sift-down)** | repeatedly swap a violating node with its better child until the property holds. |
| **Better-child rule** | in a min-heap, sink toward the SMALLER child (the max-heap: the larger) - so the child that rises is the one that may sit above the other. |
| **Last-key move** | copying the array's last element to the root - the step that preserves completeness. |
| **Build-heap** | converting an arbitrary array into a heap in place, in one pass. |
| **Bottom-up heapify** | repairing subtrees from the last parent (floor(n/2)) down to the root, each by bubble-down. |
| **Last parent** | index floor(n/2): the deepest node with children; where the build pass starts. |
| **O(n) result** | the total work of bottom-up heapify: heights are small where nodes are many - the famous build-heap bound. |
| **In place** | no second array is used: the heap grows inside the original one. |
| **Priority queue** | an abstract structure serving the highest-priority item first - implemented by a heap (min- or max-heap by convention). |
| **Heapsort outline** | phase 1: build-heap O(n); phase 2: n extractions x O(log n); total O(n log n), in place. |
| **Get-min (peek)** | reading the root without removing it: O(1). |
| **Extract** | removing and returning the extreme: O(log n) - the removal is what costs. |
| **In-place sort** | sorting inside the original array without significant extra memory; heapsort's selling point. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **parent(i) = floor(i/2); left(i) = 2i; right(i) = 2i + 1 (1-based indexing)** | the three formulas behind every heap question; 0-based: left 2i+1, right 2i+2, parent floor((i-1)/2). |
| **Heap = complete binary tree + heap property (min: parent <= children; max: parent >= children)** | completeness is as much a part of the definition as the ordering. |
| **A heap with n nodes has height floor(log2 n)** | complete trees stay short - links directly to Chapter 6. |
| **Insert and delete-root cost at most O(log n) swaps** | the height bounds the bubbling: at most one swap per level. |
| **Peek (read the root) costs O(1); extract (remove it) costs O(log n)** | the priority queue price list. |
| **Build-heap on n items is O(n) overall, even though one insert is O(log n)** | bottom-up heapify's summed cost; state it as the known result. |
| **Leaf indexes of an n-node heap: floor(n/2) + 1 .. n** | build-heap starts heapifying at floor(n/2) and walks down to 1. |
| **A heap is not sorted - only the root is special; the array is not a sorted array** | classic true/false trap. |

### Important concepts

- The heap answers priority questions: root = extreme (min or max), reachable in one step.
- Completeness does double duty: it keeps the height floor(log2 n) AND enables pointer-free array storage.
- Level-order storage plus the three index formulas replace every pointer in the tree.
- Insert appends at the end, then bubbles up along one path of ancestors.
- Delete-root moves the last key to the root, then bubbles down along the better-child path.
- Build-heap repairs parents bottom-up in O(n) - cheaper than n separate O(log n) inserts.
- The priority queue price list: get-min O(1), insert O(log n), extract O(log n).
- Heapsort = build-heap O(n) + n extracts x O(log n) = O(n log n) - sorting without a BST.

### Common mistakes

- Believing a heap is a sorted structure - only the root is guaranteed; reading a heap array as sorted is the number-one trap.
- Checking order between siblings - the property binds parent to child only; siblings are free.
- Forgetting completeness - a sparse tree with perfect parent-child order is still not a heap.
- Mixing the genders mid-question: half the wrong answers in heap numericals are max-heap answers to min-heap questions.
- Using 0-based formulas on a 1-based picture (or vice versa) - the root at index 1 is the 1-based tell; check it first.
- Forgetting the floor: parent(7) is 3, not 3.5 or 4.
- Testing children beyond n: 2i or 2i+1 may run past the array's end - always bounds-check in code questions.
- Drawing pointers: the heap array has NO pointers; relatives are computed, never stored (that is the point).
- Bubbling DOWN on insert - the newcomer climbs; only the deleted root sinks (Section 7.4).
- Inserting at index 1 or at the root - completeness demands the NEXT FREE SLOT at the end; the root position is earned by bubbling, never taken.
- Comparing with the wrong parent: parent(i) = floor(i/2) - for i = 5 that is 2, not 2.5.
- Stopping one swap early: the loop continues while the key beats the parent, INCLUDING the case where the parent is the root.
- Deleting the root by shifting the array left - heaps never shift; the last key jumps to the root.
- Sinking toward the worse child - the better-child rule (smaller child in a min-heap) is what keeps the property intact.
- Comparing the moved key with only one child - check BOTH children and pick the better (when both exist).
- Forgetting that extract returns a value: the extracted key is the answer, and the heap must be shown AFTER the repair.
- Starting the pass at the root instead of the last parent - top-down repairing does not have the O(n) guarantee and produces a different swap count.
- Skipping the floor: the first parent is floor(n/2) (index 2 for n = 5, index 3 for n = 6).
- Heapifying leaves - indexes above n/2 have no children; repairing them does nothing.
- Expecting a sorted array from build-heap - only the heap property is established; the result is a heap, not a sort.
- Charging get-min O(log n) - reading the root is ONE array access; only REMOVAL (extract) pays the log.
- Charging build-heap O(n log n) - the bottom-up pass is O(n); only n separate INSERTS would be O(n log n).
- Believing successive extracts return keys in arbitrary order - they return the keys SORTED (ascending from a min-heap); that is heapsort's mechanism.
- Confusing the heap (the structure) with the priority queue (the job description) - the heap is the standard implementation, not the definition.
- Tracing heaps without writing the array indexes under the keys - the formulas need the indexes visible.

### GATE examination notes

- Four question families: is-it-a-heap checks, index formula drills, swap-count traces for insert/extract, and the cost statements (O(1)/O(log n)/O(n)).
- Build-heap O(n) is asked as a statement to KNOW, not derive - alongside 'heap array is not sorted' as the top true/false traps.
- Min-heap and max-heap versions of the same numerical appear as option pairs - mark the gender before computing.
- Chapters beyond this subject (Algorithms) extend this heap into priority-queue-based algorithms (Dijkstra, Prim, heapsort analysis).

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) In a min-heap of 10 distinct keys, where is the smallest key?

- (A) at the root
- (B) at a leaf
- (C) at index 10
- (D) anywhere

**Q2.** (E) A binary heap is always which kind of binary tree?

- (A) full
- (B) complete
- (C) perfect
- (D) skewed

**Q3.** (M) In 1-based array storage, what is the parent index of index 9?

- (A) 4
- (B) 4.5
- (C) 5
- (D) 8

**Q4.** (M) In 1-based storage, the children of index 3 are at indexes...

- (A) 5 and 6
- (B) 6 and 7
- (C) 4 and 5
- (D) 7 and 8

**Q5.** (M) The array [1, 3, 2, 6, 5, 4, 7] (1-based) is stored level-order. Is it a min-heap?

- (A) yes
- (B) no - 6 > 5 breaks it
- (C) no - it is not sorted
- (D) no - index 4 has no children

**Q6.** (H) Key 0 is inserted into the min-heap [1, 3, 2, 6, 5, 4, 7]. How many swaps does the bubble-up perform?

- (A) 0
- (B) 1
- (C) 3
- (D) 7

**Q7.** (M) Extract-min is performed on the min-heap [1, 3, 2] (1-based). What is the new root?

- (A) 1
- (B) 2
- (C) 3
- (D) the heap becomes empty

**Q8.** (H) Building a heap from n arbitrary items with the bottom-up heapify procedure costs...

- (A) O(1)
- (B) O(log n)
- (C) O(n)
- (D) O(n log n)

**Q9.** (E) Reading (without removing) the minimum of a min-heap costs...

- (A) O(1)
- (B) O(log n)
- (C) O(n)
- (D) O(n log n)

**Q10.** (H) An extract-min performs at most how many swaps, in terms of the heap size n?

- (A) 1
- (B) floor(log2 n) - the height
- (C) n - 1
- (D) n

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **A** | the heap property forces the minimum to the root: root = extreme. |
| 2 | **B** | completeness is part of the definition - full/perfect/skewed are not guaranteed. |
| 3 | **A** | floor(9/2) = 4 - the floor matters for odd indexes. |
| 4 | **B** | left(3) = 2*3 = 6 and right(3) = 2*3 + 1 = 7. |
| 5 | **A** | every parent <= its children (1\|3,2; 3\|6,5; 2\|4,7); being unsorted is legal in a heap. |
| 6 | **C** | 0 beats 6, then 3, then 1 on its climb to the root: three swaps. |
| 7 | **B** | remove 1; the last key 2 moves to the root; 2 < 3, so it stays: [2, 3]. |
| 8 | **C** | the summed repair work is O(n) - the known result, cheaper than n separate inserts. |
| 9 | **A** | peek reads the root: one array access. |
| 10 | **B** | the sinking key swaps at most once per level, and a heap's height is floor(log2 n). |

</details>
