# Part C Closing Practice Set - Non-Linear Data Structures

*Non-Linear Data Structures - Mixed Trees, Heaps and Graphs*

Part C built the branching half of the subject: trees and binary search trees (Chapter 6), binary heaps (Chapter 7) and graphs (Chapter 8). Each chapter ended with ten questions of its own; this set mixes all three topics so the skills must be recognised, not just repeated. No section tells you which chapter a question comes from - that is the point of a closing set.

The questions follow the chapter-end format: multiple choice with exactly one correct option, difficulty marked as (E) easy, (M) moderate or (H) hard. Everything needed appears in the question itself: trees and heaps are printed in the question, graphs are given as edge lists or arrays. Nothing needs a calculator.

## How to use this set

- Work on paper, in one sitting, closed book - about 60 to 70 minutes (GATE pace is roughly two and a half to three minutes per question).
- Mark yourself GATE-style: +1 per correct answer, -1/3 per wrong answer, 0 for unattempted.
- Attempt every question before opening the answer key - a wrong guess teaches more than a skipped question, and the -1/3 penalty is part of the training.
- After marking, read the one-line reason for EVERY question, including the ones you got right: the reasons name the rule that decided the answer.
- Use the topic column of the key to find your weak chapter, then return to that chapter's Quick revision boxes and solved examples before retrying the set.

## The Twenty-Five Questions

The topics are deliberately interleaved. Difficulty markers: (E) easy, (M) moderate, (H) hard. Exactly one option is correct in each question.

**Q1.** (E) *Ch 6 - Trees and BSTs*

A tree has 25 nodes. How many edges does it have?

- (A) 24
- (B) 25
- (C) 26
- (D) 49

<details><summary><b>Answer</b></summary>

**A** — a tree with n nodes has n - 1 edges.

</details>

**Q4.** (M) *Ch 6 - Trees and BSTs*

What is the postorder traversal of the tree below?

```text
      M
     / \
    N   Q
   / \
  O   P
```

- (A) O P N Q M
- (B) O P N M Q
- (C) M N O P Q
- (D) P O N Q M

<details><summary><b>Answer</b></summary>

**A** — LRN: left subtree (O, P, N), right subtree (Q), root last (M).

</details>

**Q7.** (M) *Ch 6 - Trees and BSTs*

The keys 40, 20, 60, 10, 30, 70 are inserted into an empty BST in that order. Where does the key 25 finally hang?

- (A) as the left child of 30
- (B) as the right child of 20
- (C) as the left child of 20
- (D) as the left child of 40

<details><summary><b>Answer</b></summary>

**A** — the insert path: 25 < 40 (left), 25 > 20 (right), 25 < 30 (left) - left child of 30.

</details>

**Q9.** (H) *Ch 6 - Trees and BSTs*

A binary tree's inorder is D B E A F C and its preorder is A B D E C F. What is the root of the RIGHT subtree?

- (A) B
- (B) C
- (C) F
- (D) A

<details><summary><b>Answer</b></summary>

**B** — root A splits inorder into left D B E and right F C; the right subtree's preorder piece is C F, so its root is C.

</details>

**Q12.** (H) *Ch 6 - Trees and BSTs*

A binary tree has 8 nodes with two children. How many leaves does it have (no other information needed)?

- (A) 7
- (B) 8
- (C) 9
- (D) cannot be determined

<details><summary><b>Answer</b></summary>

**C** — n0 = n2 + 1 always: 8 + 1 = 9 leaves, whatever the one-child count is.

</details>

**Q15.** (M) *Ch 6 - Trees and BSTs*

A node to be deleted from a BST turns out to be a leaf. What does the standard deletion do?

- (A) replaces it with its inorder successor
- (B) removes it and sets its parent's pointer to NULL
- (C) bypasses it: the parent adopts its child
- (D) rebuilds the whole tree

<details><summary><b>Answer</b></summary>

**B** — delete case 1: a leaf has nothing to reorganise - detach it.

</details>

**Q17.** (M) *Ch 6 - Trees and BSTs*

What is the MAXIMUM number of nodes in a binary tree of height 5 (height = edges on the longest path)?

- (A) 32
- (B) 63
- (C) 64
- (D) 31

<details><summary><b>Answer</b></summary>

**B** — 2^(h+1) - 1 = 2^6 - 1 = 63.

</details>

**Q20.** (H) *Ch 6 - Trees and BSTs*

A perfectly balanced BST holds 511 nodes. Its height, and the maximum number of nodes one search examines, are...

- (A) height 8, at most 9
- (B) height 8, at most 10
- (C) height 9, at most 9
- (D) height 9, at most 10

<details><summary><b>Answer</b></summary>

**A** — 511 = 2^9 - 1 -> height 8; a search walks one path: at most height + 1 = 9 nodes.

</details>

**Q23.** (M) *Ch 6 - Trees and BSTs*

A BST contains the keys 15, 10, 25, 5, 12, 20, 30. Its inorder traversal prints them...

- (A) in ascending order
- (B) in descending order
- (C) in insertion order
- (D) level by level

<details><summary><b>Answer</b></summary>

**A** — a BST's inorder is always sorted ascending - the BST signature.

</details>

**Q2.** (M) *Ch 7 - Binary Heaps*

In 1-based array storage of a heap: what is the parent of index 10, and what are the children of index 5?

- (A) parent 5; children 10 and 11
- (B) parent 4; children 10 and 11
- (C) parent 5; children 6 and 7
- (D) parent 5; children 9 and 11

<details><summary><b>Answer</b></summary>

**A** — parent(i) = floor(i/2) -> 5; left(5) = 10, right(5) = 11.

</details>

**Q5.** (H) *Ch 7 - Binary Heaps*

Key 1 is inserted into the min-heap [3, 5, 4, 8, 7]. How many swaps does the bubble-up perform?

- (A) 1
- (B) 2
- (C) 3
- (D) 5

<details><summary><b>Answer</b></summary>

**B** — 1 beats parent(6)=4, then parent(3)=3, and lands at the root: 2 swaps.

</details>

**Q8.** (M) *Ch 7 - Binary Heaps*

The array [2, 4, 3, 9, 6] (1-based, level-order storage) is which of the following?

- (A) a min-heap (even though it is not sorted)
- (B) not a heap, because 9 > 6
- (C) not a heap, because a heap array must be sorted
- (D) not a heap, because it lacks a full last level

<details><summary><b>Answer</b></summary>

**A** — parents 2|4,3 and 4|9,6 all hold - and heaps are never sorted anyway.

</details>

**Q11.** (M) *Ch 7 - Binary Heaps*

Extract-min is performed on the min-heap [1, 4, 2]. What is the new root afterwards?

- (A) 2
- (B) 3
- (C) 4
- (D) the heap becomes empty

<details><summary><b>Answer</b></summary>

**A** — 1 is extracted; the last key 2 takes the root; 2 < 4 so it stays.

</details>

**Q13.** (E) *Ch 7 - Binary Heaps*

In a max-heap of 10 distinct keys, where is the largest key?

- (A) at the root
- (B) at the leftmost leaf
- (C) at the last array index
- (D) anywhere - it depends on the insertion order

<details><summary><b>Answer</b></summary>

**A** — root = extreme: the heap property forces the maximum to the root.

</details>

**Q18.** (E) *Ch 7 - Binary Heaps*

Inserting one key into a heap of n keys costs at most...

- (A) O(1)
- (B) O(log n)
- (C) O(n)
- (D) O(n log n)

<details><summary><b>Answer</b></summary>

**B** — the bubble-up climbs at most the height: floor(log2 n) swaps.

</details>

**Q22.** (M) *Ch 7 - Binary Heaps*

Bottom-up build-heap on an array of n items starts heapifying from which index?

- (A) 1
- (B) n
- (C) floor(n/2)
- (D) floor(n/2) + 1

<details><summary><b>Answer</b></summary>

**C** — the last internal node: leaves (indexes above n/2) are already heaps.

</details>

**Q25.** (H) *Ch 7 - Binary Heaps*

Repeated extract-min on a min-heap returns the keys in which order?

- (A) ascending order
- (B) descending order
- (C) insertion order
- (D) an order that cannot be predicted

<details><summary><b>Answer</b></summary>

**A** — each extraction serves the current minimum - the mechanism behind heapsort.

</details>

**Q3.** (M) *Ch 8 - Graphs*

The degrees of all vertices of a graph sum to 24. How many edges does the graph have?

- (A) 12
- (B) 24
- (C) 48
- (D) 6

<details><summary><b>Answer</b></summary>

**A** — handshake rule: sum = 2E -> E = 12.

</details>

**Q6.** (E) *Ch 8 - Graphs*

What is the maximum number of arcs in a SIMPLE DIRECTED graph on 5 vertices (no self-loops)?

- (A) 10
- (B) 20
- (C) 25
- (D) 5

<details><summary><b>Answer</b></summary>

**B** — directed maximum V(V-1) = 5 x 4 = 20 (ordered pairs).

</details>

**Q10.** (E) *Ch 8 - Graphs*

BFS on a graph uses which auxiliary structure, besides the visited array?

- (A) a stack
- (B) a queue
- (C) a heap
- (D) a BST

<details><summary><b>Answer</b></summary>

**B** — breadth-first waits level by level - waiting is the queue's job.

</details>

**Q14.** (M) *Ch 8 - Graphs*

In the adjacency matrix of an UNDIRECTED graph, matrix[i][j] = 1 implies...

- (A) matrix[j][i] = 1
- (B) matrix[j][i] = 0
- (C) the graph is complete
- (D) vertex i has degree 1

<details><summary><b>Answer</b></summary>

**A** — undirected matrices are symmetric - every edge sets both mirrored cells.

</details>

**Q16.** (H) *Ch 8 - Graphs*

A graph has V = 1000 vertices and E = 2000 edges. The reasonable storage and its size:

- (A) adjacency matrix, about 1,000,000 cells
- (B) adjacency list, about 3,000 entries
- (C) adjacency matrix, about 3,000 cells
- (D) adjacency list, about 1,000,000 entries

<details><summary><b>Answer</b></summary>

**B** — sparse graph: list = O(V+E) = 3,000; the matrix pays V^2 = 1,000,000 cells.

</details>

**Q19.** (M) *Ch 8 - Graphs*

DFS starts at A on the graph below (neighbours in alphabetical order) and always moves to the first unvisited neighbour. What is the visit order?

```text
edges: A-B, A-C, B-D, C-D, C-E
```

- (A) A, B, D, C, E
- (B) A, B, C, D, E
- (C) A, C, E, D, B
- (D) A, D, B, C, E

<details><summary><b>Answer</b></summary>

**A** — dive deep: A -> B -> D -> C -> E, backtracking at the dead end.

</details>

**Q21.** (E) *Ch 8 - Graphs*

A tree is exactly a connected graph that has...

- (A) V - 1 edges and no cycles
- (B) V edges and one cycle
- (C) V + 1 edges
- (D) any number of edges

<details><summary><b>Answer</b></summary>

**A** — connected + acyclic forces exactly V - 1 edges.

</details>

**Q24.** (M) *Ch 8 - Graphs*

An undirected graph has V = 6 vertices and E = 7 edges. Its adjacency lists hold how many entries in total?

- (A) 7
- (B) 13
- (C) 14
- (D) 42

<details><summary><b>Answer</b></summary>

**C** — every edge appears in two lists: 2E = 14 entries.

</details>

## Answer Key and Self-Assessment

Answers are hidden under each question above — click **Answer** to reveal. Score yourself below.

| Score | Verdict |
| --- | --- |
| 22 - 25 | Part C mastered. Move to the full step-by-step solutions (the next project step) to polish speed and see model reasoning. |
| 16 - 21 | Solid command. Note the topics of your wrong answers, redo those chapters' solved examples on paper, then retry the set. |
| 10 - 15 | The structure is half-formed. Re-read each flagged chapter's Quick revision boxes first, then redo its solved examples before retrying. |
| Below 10 | Return to Chapters 6, 7 and 8 from the start: the material is built to be re-walked, and the closing set will still be here. |
