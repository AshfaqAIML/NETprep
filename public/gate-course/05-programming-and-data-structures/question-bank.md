# The Question Bank - Programming and Data Structures

*Programming and Data Structures - 30 Original GATE-Style Questions with Detailed Solutions*

This bank holds thirty original questions written in the style and difficulty of the GATE CS examination - none of them is a previous-year question, and none is labelled as one. They were written for this project, chapter by chapter, and every single answer was checked by machine: each C program was compiled and run, and each trace, count and construction was simulated in code before it was allowed into the key.

The bank covers all three GATE formats and all eight chapters of the study material. Work through it the way you would work through the paper: attempt a full section before opening the Answer Key, mark yourself strictly, and then read the solution of every question - including the ones you got right, because the solutions explain why each wrong option is wrong, and that is where marks are protected on the real paper.

## How to use this bank

- Attempt each question with paper and pen before looking at anything below it - the Answer Key and Detailed Solutions sit at the end of the book.
- For MSQ questions, remember GATE rules: one or more options are correct, and there is no partial credit - every correct option must be identified.
- For NAT questions, decide the format first (here: always a plain integer), compute exactly, and only then check.
- Give Easy questions about 1 minute, Moderate about 2, Difficult and Advanced about 3 - that is roughly the real paper's pace.
- Read the solution of every question you attempted, right or wrong: the 'why the others fail' part is the defence against near-miss traps.
- Every question here is original GATE-STYLE material written for this project; it is not a previous-year question and does not claim to be.

## Question formats

| Format | What it looks like | Where it appears |
| --- | --- | --- |
| MCQ - Multiple Choice | Four options, exactly one correct. Negative marking applies on the real paper. | QB1-QB19 (most questions) |
| MSQ - Multiple Select | Four options, one or more correct. All correct options must be chosen; no partial credit. | QB7, QB15, QB18, QB20, QB21 |
| NAT - Numerical Answer Type | No options; the answer is a number typed in. This bank's NAT answers are plain integers - no rounding is needed. | QB22-QB27 |

Thirty questions in seven groups. The first four groups climb from easy to advanced GATE level; the last three collect concept, numerical and multi-concept questions. Numbering runs QB1 to QB30 across the whole bank.

## Group 1 - Easy Questions

Single-definition and single-step questions: one idea, one answer, about a minute each. They exist to confirm the basics are solid before the paper pushes harder.

**QB1.** (MCQ — Chapter 1)

What is the value of the C expression (5 > 3) + (2 < 1)?

- (A) 0
- (B) 1
- (C) 2
- (D) the program does not compile

<details><summary><b>Answer</b></summary>

**B** — In C, a comparison produces an integer: true is 1 and false is 0. The expression adds two comparison results, so it is ordinary integer addition of 1s and 0s.

1. 5 > 3 is true, so its value is 1.
2. 2 < 1 is false, so its value is 0.
3. Add: 1 + 0 = 1.

**Why this works:** Option (B) is correct because both comparisons evaluate to plain integers (1 and 0) and their sum is 1. C has no separate boolean type in expressions of this kind - the comparison itself IS the number.

**Why the wrong options fail:**

- (A) 0 would need both comparisons false, but 5 > 3 is clearly true.
- (C) 2 would need both comparisons true, but 2 < 1 is false.
- (D) is tempting because the expression looks odd, but comparisons are valid operands of + in C; the program compiles and prints a number.

</details>

**QB2.** (MCQ — Chapter 4)

Starting from an empty stack, the operations are: push(1), push(2), push(3), push(4), pop(), pop(), push(5), pop(). What does the LAST pop return?

- (A) 3
- (B) 4
- (C) 5
- (D) 2

<details><summary><b>Answer</b></summary>

**C** — Track only the top of the stack as the operations run; the pop answer depends on what the last push left on top.

1. After push(1), push(2), push(3), push(4): the stack is 1, 2, 3, 4 with 4 on top.
2. pop() removes 4; pop() removes 3. The stack is now 1, 2 with 2 on top.
3. push(5) puts 5 on top: the stack is 1, 2, 5.
4. The last pop() removes the top, which is 5.

**Why this works:** Option (C) is correct: the most recent push (5) is the top when the final pop happens - last in, first out is the whole rule of the structure.

**Why the wrong options fail:**

- (A) 3 was the value of the SECOND pop, not the last one.
- (B) 4 was the value of the FIRST pop.
- (D) 2 is the top after the two pops, but the push(5) that follows covers it.

</details>

**QB3.** (MCQ — Chapter 6)

A binary tree has 12 nodes. What is the MINIMUM possible height it can have? (Height is counted in edges on the longest root-to-leaf path.)

- (A) 2
- (B) 3
- (C) 4
- (D) 11

<details><summary><b>Answer</b></summary>

**B** — The fattest possible tree - a perfect tree - packs 2^(h+1) - 1 nodes into height h. Find the smallest h whose perfect tree can hold 12 nodes.

1. A tree of height 2 holds at most 2^3 - 1 = 7 nodes - too few for 12.
2. A tree of height 3 holds at most 2^4 - 1 = 15 nodes - enough for 12.
3. So 12 nodes can be packed into height 3, but never into height 2.

**Why this works:** Option (B) is correct: the minimum height is the smallest h with 2^(h+1) - 1 at least n, which for n = 12 is h = 3 - equivalently floor(log2 12) = 3.

**Why the wrong options fail:**

- (A) 2 is impossible: height 2 caps a tree at 7 nodes.
- (C) 4 is a valid height for 12 nodes but not the minimum.
- (D) 11 is the MAXIMUM height (a chain of 12 nodes), the opposite extreme.

</details>

## Group 2 - Moderate Questions

Two-step questions: a definition applied, a short trace, or a small computation. The trained skill is choosing the right rule before touching the numbers.

**QB4.** (MCQ — Chapter 2)

A recursive function is defined by f(0) = 1 and f(n) = f(n - 1) + 2 for n > 0. What does f(4) return?

- (A) 7
- (B) 8
- (C) 9
- (D) 10

<details><summary><b>Answer</b></summary>

**C** — Unroll the recurrence from the base case upward, or evaluate downward - either way, write every level; do not jump.

1. f(0) = 1 (the base case).
2. f(1) = f(0) + 2 = 3.
3. f(2) = f(1) + 2 = 5; f(3) = f(2) + 2 = 7.
4. f(4) = f(3) + 2 = 9.

**Why this works:** Option (C) is correct: the recursion adds 2 exactly four times on top of the base value 1, giving 1 + 2 x 4 = 9. In closed form f(n) = 2n + 1.

**Why the wrong options fail:**

- (A) 7 is f(3) - stopping one level early, a classic off-by-one.
- (B) 8 counts the additions but forgets the base value is 1, not 0.
- (D) 10 adds 2 five times or starts the recurrence at the wrong base.

</details>

**QB5.** (MCQ — Chapter 3)

What is the value of a[1] after this code runs?

- (A) 20
- (B) 22
- (C) 25
- (D) 30

<details><summary><b>Answer</b></summary>

**C** — Follow the pointer, then the write. p starts at the array; p++ moves it one ELEMENT forward; the += 5 writes through it into the array itself.

1. p = a makes p point at a[0].
2. p++ moves p to a[1] - pointer arithmetic steps in whole elements, so one increment means one int forward.
3. *p += 5 writes through p: a[1] = 20 + 5 = 25.

**Why this works:** Option (C) is correct: the write goes through the pointer INTO the array - p addresses a[1], so a[1] becomes 25. A pointer into an array is a direct window onto the array's memory, not a copy.

**Why the wrong options fail:**

- (A) 20 assumes the += 5 changed a copy of the value; pointers write into the original box.
- (B) 22 treats p++ as adding 5 bytes or some byte-level step; p++ moves by one whole int.
- (D) 30 is a[2] - the pointer landed on a[1], not a[2], after ONE increment.

</details>

**QB6.** (MCQ — Chapter 5)

A doubly linked list keeps a tail pointer. A new node is APPENDED at the end. How many pointer assignments are made in total, counting the update of the tail pointer itself?

- (A) 2
- (B) 3
- (C) 4
- (D) 5

<details><summary><b>Answer</b></summary>

**C** — List every wire that must be connected, one by one: the new node's two links, the old tail's forward link, and the tail pointer itself.

1. new->prev = tail - the new node's backward link to the old last node.
2. new->next = NULL - the new node is last, so its forward link is empty.
3. tail->next = new - the old last node's forward link to the new node.
4. tail = new - the list's tail pointer now names the new last node.

**Why this works:** Option (C) is correct: four assignments - two inside the new node, one in the old tail node, one to the list's tail pointer. Each is a different wire, and all four are needed.

**Why the wrong options fail:**

- (A) 2 only links the new node and forgets the old tail's next and the tail update - the list would break.
- (B) 3 usually forgets the tail = new update; the list would work until the next append.
- (D) 5 double-counts: the head pointer is NOT touched when appending at the end.

</details>

**QB7.** (MSQ — Chapter 7)

Which of the following arrays are valid MIN-heaps? (1-based indexing; a node must be less than or equal to its children.)

- (A) [2, 4, 3, 8, 5]
- (B) [3, 2, 4]
- (C) [1, 5, 3, 9, 7]
- (D) [4, 6, 5, 10]

<details><summary><b>Answer</b></summary>

**A, C, D** — A min-heap check is parent-versus-child, node by node: for every index i, the nodes at 2i and 2i+1 (if they exist) must be at least a[i]. Check each array completely.

1. (A) [2, 4, 3, 8, 5]: parent 2 beats children 4, 3; parent 4 beats children 8, 5. Valid.
2. (B) [3, 2, 4]: parent 3 must beat its left child 2 - but 3 > 2 fails the min-heap rule. Invalid.
3. (C) [1, 5, 3, 9, 7]: parent 1 beats 5, 3; parent 5 beats 9, 7. Valid.
4. (D) [4, 6, 5, 10]: parent 4 beats 6, 5; parent 6 beats 10. Valid.

**Why this works:** Options (A), (C) and (D) are correct: in each of them, every parent is less than or equal to every child it has. The check is local - only parent-child pairs matter, never siblings.

**Why the wrong options fail:**

- (B) fails because the root 3 is LARGER than its left child 2 - the single most important pair in the whole heap. A min-heap's smallest element must sit at the root.

</details>

## Group 3 - Difficult Questions

Full traces and constructions at moderate GATE difficulty: a DFS walk, a two-level pointer write, a tree built key by key, and an expression conversion.

**QB8.** (MCQ — Chapter 8)

A graph on vertices 1 to 5 has edges {1,2}, {1,3}, {2,4}, {3,4}, {4,5}. DFS starts at vertex 1 and always moves to the smallest-numbered unvisited neighbour. What is the visit order?

- (A) 1 2 4 3 5
- (B) 1 2 3 4 5
- (C) 1 3 4 2 5
- (D) 1 2 4 5 3

<details><summary><b>Answer</b></summary>

**A** — Walk the graph like DFS does: go as deep as possible through the smallest unvisited neighbour, and backtrack only when stuck. Write each move down.

1. Visit 1. Its neighbours are 2 and 3; smallest unvisited is 2 - go there.
2. Visit 2. Neighbours: 1 (visited), 4 - go to 4.
3. Visit 4. Neighbours: 2 (visited), 3, 5; smallest unvisited is 3 - go to 3.
4. Visit 3. Neighbours: 1 and 4, both visited - backtrack to 4.
5. From 4, neighbour 5 is unvisited - visit 5. Order: 1, 2, 4, 3, 5.

**Why this works:** Option (A) is correct: depth-first means diving to a dead end before backtracking; the detour through 4 to reach 3 (before 5) is exactly what 'smallest unvisited neighbour' produces on this graph.

**Why the wrong options fail:**

- (B) 1 2 3 4 5 is breadth-first-style thinking: from 2 the walk cannot jump to 3 - there is no edge 2-3.
- (C) 1 3 4 2 5 picks 3 first, but 2 is the smaller neighbour of the start vertex.
- (D) 1 2 4 5 3 grabs 5 before 3 at vertex 4 - only when 3 and 5 are both unreachable would that be legal, but 3 is reachable and smaller.

</details>

**QB9.** (MCQ — Chapter 3)

What does this program print?

- (A) 5
- (B) 6
- (C) 25
- (D) the program does not compile

<details><summary><b>Answer</b></summary>

**B** — Follow the arrows one at a time: q points to p, p points to x, so **q IS x. The statement reads x through the chain, adds 1, and writes it back through the same chain.

1. q holds the address of p; p holds the address of x.
2. *q is p; **q is *p, which is x itself - both reads and writes through **q land directly on x.
3. **q = **q + 1 reads x = 5, adds 1, and stores 6 into x.
4. printf prints x, which is now 6.

**Why this works:** Option (B) is correct: two levels of indirection still address the same single box x - the chain of pointers changes WHERE the write goes, not WHAT the box holds. Each * peels one pointer level.

**Why the wrong options fail:**

- (A) 5 assumes the write went to a copy; **q = ... is a real assignment into x's memory.
- (C) 25 squares the value - nothing here multiplies; the + 1 is plain addition.
- (D) the code is perfectly legal C; int **q = &p is exactly how a pointer to a pointer is declared.

</details>

**QB10.** (MCQ — Chapter 6)

The keys 15, 25, 10, 5, 12, 30 are inserted into an empty BST in that order. What is the height of the resulting tree? (Height is counted in edges.)

- (A) 1
- (B) 2
- (C) 3
- (D) 4

<details><summary><b>Answer</b></summary>

**B** — Build the tree key by key with the left-smaller / right-larger rule, then measure the longest root-to-leaf path in edges.

1. 15 becomes the root. 25 > 15: right child. 10 < 15: left child.
2. 5: less than 15 (left), less than 10 (left) - left child of 10.
3. 12: less than 15 (left), greater than 10 (right) - right child of 10.
4. 30: greater than 15 (right), greater than 25 (right) - right child of 25.
5. Longest paths: 15-10-5, 15-10-12, 15-25-30 - all exactly 2 edges.

**Why this works:** Option (B) is correct: every root-to-leaf path takes at most two edges, and at least one path takes two, so the height is 2.

**Why the wrong options fail:**

- (A) 1 is impossible: 6 nodes cannot fit in a height-1 tree (at most 3 nodes).
- (C) 3 would be the height if the keys had arrived in an order that chains them (for example 15, 10, 5, 3, 2, 1).
- (D) 4 is the height of a fully skewed chain of 6 keys - this insertion order produces no such chain.

</details>

**QB11.** (MCQ — Chapter 4)

The infix expression (A + B) * (C - D) converts to which postfix form?

- (A) A B + C D - *
- (B) A B C + D - *
- (C) A B + C D * -
- (D) A B C D * - +

<details><summary><b>Answer</b></summary>

**A** — Convert each bracketed piece first (brackets are already precedence zones), then apply the outer operator to the two finished pieces.

1. A + B in brackets becomes A B + - the operands first, the operator after.
2. C - D becomes C D -.
3. The outer * combines the two results: A B + C D - *.

**Why this works:** Option (A) is correct: postfix reads exactly as the expression evaluates - compute A + B, compute C - D, then multiply the two results. Each operator appears immediately after the operands it consumes.

**Why the wrong options fail:**

- (B) A B C + D - * treats the first bracket as A * (B + C) - it pulls the * inside, reversing the structure.
- (C) A B + C D * - subtracts the product C*D from A + B - the subtraction has stolen the multiplication's operands.
- (D) A B C D * - + computes A - (B - (C*D)) - the wrong shape entirely.

</details>

## Group 4 - Advanced GATE-Level Questions

Full exam difficulty: multi-swap heap insertions, recursive pointer walks over strings, traversal identities, and stack-permutation reasoning. Nothing here is guessable; each answer is a completed trace.

**QB12.** (MCQ — Chapter 7)

The min-heap [5, 8, 6, 12, 9] (1-based) receives the key 7 and then the key 4, each bubbling up as far as needed. What does the array look like after both insertions?

- (A) [4, 8, 5, 12, 9, 7, 6]
- (B) [5, 8, 6, 12, 9, 7, 4]
- (C) [4, 8, 5, 12, 9, 6, 7]
- (D) [5, 8, 7, 12, 9, 6, 4]

<details><summary><b>Answer</b></summary>

**A** — Insert one key at a time and let it CLIMB while it is smaller than its parent - a bubble-up can need more than one swap, so keep climbing until it stops.

1. Insert 7 at index 6. Parent index 3 holds 6; 7 > 6, so 7 STAYS. Array: [5, 8, 6, 12, 9, 7].
2. Insert 4 at index 7. Parent index 3 holds 6; 4 < 6, swap. Array: [5, 8, 4, 12, 9, 7, 6].
3. 4 now sits at index 3. Parent index 1 holds 5; 4 < 5, swap. Array: [4, 8, 5, 12, 9, 7, 6].
4. 4 is now at the root - nowhere higher to climb. Final array: [4, 8, 5, 12, 9, 7, 6].

**Why this works:** Option (A) is correct: 7 needed no swap at all (its parent 6 was already smaller), while 4 needed two swaps - with 6 and then with 5 - to reach the root. The lesson: always check whether the bubble-up continues after the first swap.

**Why the wrong options fail:**

- (B) never lets 4 climb: the 4 lands at the bottom with 6 above it - a heap violation, since every parent must be at most its children.
- (C) wrongly swaps 7 past its parent 6 (7 > 6 must STAY in a min-heap) while bubbling 4 correctly - so 7 and 6 trade places in the final array.
- (D) makes both errors: 7 wrongly swaps with 6, and 4 never bubbles at all.

</details>

**QB13.** (MCQ — Chapters 2 and 3)

What does this program print?

- (A) gate
- (B) etag
- (C) g
- (D) ateg

<details><summary><b>Answer</b></summary>

**B** — The printf sits AFTER the recursive call, so characters print during the unwinding - deepest call first. The recursion walks to the string's end, then the prints come back in reverse.

1. pr("gate") starts at 'g', but the printf waits: first it calls pr("ate").
2. pr("ate") calls pr("te") calls pr("e") calls pr("") - which returns on the terminator.
3. Now the waiting printfs run in reverse order: 'e' prints first, then 't', then 'a', then 'g'.
4. Output: etag.

**Why this works:** Option (B) is correct: the same winding-unwinding rule from the recursion chapter, applied to a string - work done BEFORE the call happens in order, work done AFTER the call happens in reverse. A statement placed after the recursive call prints the string backwards.

**Why the wrong options fail:**

- (A) gate is what a printf BEFORE the call would print.
- (C) g would print only the first character - the terminator check stops the call, not the printing, and each level prints exactly one character on the way back.
- (D) ateg is neither order - a half-remembered guess.

</details>

**QB14.** (MCQ — Chapter 6)

The preorder traversal of a BST with distinct keys is 30, 20, 10, 25, 40. What is its inorder traversal?

- (A) 10 20 25 30 40
- (B) 30 20 10 25 40
- (C) 10 20 30 25 40
- (D) 30 10 20 25 40

<details><summary><b>Answer</b></summary>

**A** — Do not rebuild the tree - use the property: the inorder traversal of ANY BST lists the keys in sorted order, because left subtree keys are smaller and right subtree keys are larger at every node.

1. The tree is a BST with distinct keys - that fact alone fixes the inorder.
2. Inorder = left, node, right; in a BST every left key is smaller and every right key is larger than the node.
3. So the inorder sequence must be the keys in ascending order: 10, 20, 25, 30, 40.

**Why this works:** Option (A) is correct: sorting the keys gives the inorder directly. The preorder was needed only to know WHICH keys exist - the BST property does the rest. (For the record, the tree is 30 root, 20 left, 10 left of 20, 25 right of 20, 40 right of 30 - and its inorder is indeed the sorted list.)

**Why the wrong options fail:**

- (B) copies the preorder - the classic reflex answer when a traversal question is read too fast.
- (C) sorts almost correctly but swaps 30 and 25 back - a careless sort, since 25 < 30.
- (D) is a mixed sequence that is neither preorder nor sorted.

</details>

**QB15.** (MSQ — Chapter 4)

The numbers 1, 2, 3, 4 are pushed onto an empty stack in this order, but pushes and pops may interleave freely. Which of the following could be the sequence in which the numbers are POPPED?

- (A) 1 2 3 4
- (B) 2 1 4 3
- (C) 4 1 2 3
- (D) 3 2 4 1

<details><summary><b>Answer</b></summary>

**A, B, D** — For each candidate, replay it: push numbers in order, and pop only when the required value is on top. A sequence is possible exactly when this replay never gets stuck.

1. (A) push 1, pop 1; push 2, pop 2; push 3, pop 3; push 4, pop 4 - pops 1 2 3 4. Possible.
2. (B) push 1, 2; pop 2, pop 1; push 3, 4; pop 4, pop 3 - pops 2 1 4 3. Possible.
3. (C) after 4 is popped (push all four first), the top is 3, but 1 is required - 1 is buried under 3 and 2. Stuck. Impossible.
4. (D) push 1, 2, 3; pop 3, pop 2; push 4; pop 4; pop 1 - pops 3 2 4 1. Possible.

**Why this works:** Options (A), (B) and (D) are correct: each has a legal push/pop script. The general rule: once a larger number has been popped, no smaller number buried beneath still-unpopped larger numbers can come out before them.

**Why the wrong options fail:**

- (C) is impossible: to pop 4 first, all four numbers must be pushed; then 3 and 2 sit on top of 1, so the next pop must be 3 - the required 1 cannot be reached.

</details>

## Group 5 - Concept-Based Questions

These six test understanding itself - why a rule exists, what a structure guarantees, what a definition excludes. Every option is a statement to judge, not a number to compute.

**QB16.** (MCQ — Chapter 1)

Which C operator CANNOT be applied to two float or double operands?

- (A) *
- (B) /
- (C) %
- (D) -

<details><summary><b>Answer</b></summary>

**C** — Recall what each operator promises about its operands. Three of them work on any numeric type; one is defined only for integer operands.

1. * , / and - are defined for all arithmetic types, including float and double.
2. % computes the REMAINDER after integer division - 'the leftover' only has a meaning when division can leave a leftover, which requires integers.
3. For floating-point remainders C provides the library function fmod(), but the % operator itself rejects float and double operands.

**Why this works:** Option (C) is correct: a % b is defined only when a and b are integers; applying % to floats is a compile error, not a wrong answer - the program does not build.

**Why the wrong options fail:**

- (A) * multiplies floating-point values perfectly well - it is the everyday floating-point operation.
- (B) / divides floats (5.0 / 2.0 = 2.5); it only truncates when BOTH operands are integers.
- (D) - subtracts floats as normal; nothing about subtraction demands integers.

</details>

**QB17.** (MCQ — Chapter 5)

Inserting at the FRONT of a singly linked list costs O(1), while inserting at the END costs O(n) when no tail pointer is kept. What is the correct reason?

- (A) The head pointer already names the exact insertion point, so no node needs to be traversed
- (B) Front nodes are stored in faster memory than the other nodes
- (C) The front insertion does not allocate a new node
- (D) The end insertion must first delete the current last node

<details><summary><b>Answer</b></summary>

**A** — Cost questions about linked lists come down to one thing: how many nodes must be VISITED before the operation can happen.

1. A front insertion connects the new node to the head and moves the head - both are single pointer assignments, no traversal.
2. To insert at the END without a tail pointer, the list must be walked node by node until the last one is found - n visits for n nodes.
3. So the difference is entirely about the number of nodes visited, not about memory or allocation.

**Why this works:** Option (A) is correct: the head pointer hands the insertion point over instantly; the tail has no such pointer, so reaching it costs a full walk. Keeping a tail pointer removes exactly that walk and makes end insertion O(1) too.

**Why the wrong options fail:**

- (B) all nodes are equal in memory; a linked list has no fast and slow zones.
- (C) a new node is allocated in BOTH cases - allocation is not the difference.
- (D) end insertion DELETES nothing; it walks to the end and links after the last node.

</details>

**QB18.** (MSQ — Chapter 6)

Which of the following statements are TRUE for EVERY binary tree with n nodes (n0 = leaves, n2 = nodes with two children)?

- (A) The tree has exactly n - 1 edges
- (B) n0 = n2 + 1
- (C) Every binary tree with at least two nodes has at least two leaves
- (D) The height of the tree is at most n - 1

<details><summary><b>Answer</b></summary>

**A, B, D** — Judge each statement against the extreme shapes: the perfect tree (balanced) and the chain (unbalanced). A statement true for every binary tree must survive both.

1. (A) Every node except the root has exactly one parent edge, so n nodes carry exactly n - 1 edges - true for every tree.
2. (B) The identity n0 = n2 + 1 holds in EVERY binary tree (each two-child node adds a net one leaf); check a chain (n2 = 0, n0 = 1) and a perfect tree of 3 nodes (n2 = 1, n0 = 2) - both fit.
3. (C) A chain of 10 nodes has exactly ONE leaf - so 'at least two leaves' is false.
4. (D) The tallest a tree can be is a chain: n nodes, height n - 1 - so height is at most n - 1, true.

**Why this works:** Options (A), (B) and (D) are correct - they are the three identities that hold unconditionally in every binary tree, and the chain plus the perfect tree are the two witnesses to test any claimed identity against.

**Why the wrong options fail:**

- (C) is false: the chain is a binary tree (every node has at most one child) and has a single leaf no matter how long it is.

</details>

**QB19.** (MCQ — Chapter 8)

In the adjacency matrix of an undirected graph, what does the sum of all entries in row i equal?

- (A) the degree of vertex i
- (B) the number of edges of the graph
- (C) the number of vertices
- (D) twice the number of edges

<details><summary><b>Answer</b></summary>

**A** — Read what one row holds: for every vertex j, matrix[i][j] is 1 exactly when i and j are joined by an edge.

1. Row i has one column per vertex; each 1 in the row marks a neighbour of i.
2. Summing row i counts i's neighbours - and the number of neighbours IS the degree of vertex i.
3. Row sums differ per vertex, which already rules out graph-wide quantities.

**Why this works:** Option (A) is correct: a row sum counts that vertex's edges, which is its degree. (Summing ALL rows then gives the total degree, which is twice the number of edges - that is the handshake rule, one level up.)

**Why the wrong options fail:**

- (B) the number of edges is what ALL rows together (divided by 2) give, not one row.
- (C) the number of vertices is the SIZE of the row, not its sum.
- (D) 2E is the sum over all rows, not a single row.

</details>

**QB20.** (MSQ — Chapter 4)

Which of the following statements about linear structures are TRUE?

- (A) In an array-based stack, top = -1 signals that the stack is empty
- (B) If the same four items enter a stack and a queue, the queue's output order is the reverse of the stack's
- (C) Postfix expressions are evaluated without any precedence or associativity rules
- (D) A circular array queue of capacity n can always store n elements

<details><summary><b>Answer</b></summary>

**A, B, C** — Take each statement slowly and check it against the definition it cites: stack top convention, LIFO versus FIFO, why postfix exists, and the circular queue's full/empty boundary.

1. (A) With top starting at -1, an empty stack is exactly top = -1 - the standard convention. True.
2. (B) A stack reverses its input (last in, first out); a queue preserves it (first in, first out) - so for the same input sequence, the queue's output is the reverse of the stack's. True.
3. (C) Postfix needs no precedence: each operator sits immediately after the operands it consumes, so a single left-to-right stack scan decides everything. True.
4. (D) With the standard one-empty-slot convention, a circular queue of capacity n distinguishes full from empty only by keeping one slot unused - it stores at most n - 1 elements. False.

**Why this works:** Options (A), (B) and (C) are correct: they restate the defining conventions of the structures. Note (B) works because FIFO and LIFO are exact mirror disciplines on the same input stream.

**Why the wrong options fail:**

- (D) is false: when front == rear could mean both 'empty' and 'full', the two cases are told apart only by sacrificing one slot - the classic circular-queue design point.

</details>

**QB21.** (MSQ — Chapter 8)

For a graph with V vertices and E edges, which of the following are TRUE?

- (A) The adjacency lists of an undirected graph hold 2E entries in total
- (B) The adjacency matrix stores V x V cells
- (C) DFS can be implemented with recursion or with an explicit stack
- (D) DFS always visits vertices in increasing label order

<details><summary><b>Answer</b></summary>

**A, B, C** — Check storage facts and traversal facts separately. Storage: count how many times each edge is recorded. Traversal: remember what discipline DFS follows and what it does not guarantee.

1. (A) Each undirected edge appears in two lists - once for each endpoint - so the lists hold 2E entries. True.
2. (B) The matrix has a row and a column for every vertex: V x V cells regardless of E. True.
3. (C) DFS goes deep and backtracks - recursion models this naturally, and an explicit stack reproduces the same order. True.
4. (D) DFS follows edges, not labels: its order depends on the adjacency order and the graph's shape, not on numeric order. False.

**Why this works:** Options (A), (B) and (C) are correct. Statement (A) is also the reason adjacency lists win on sparse graphs: 2E entries versus V x V cells.

**Why the wrong options fail:**

- (D) is false: visiting '1, 2, 4, 3, 5' - as in QB8 - is a perfectly legal DFS order that is not increasing.

</details>

## Group 6 - Numerical Questions (NAT)

Six numerical-answer questions: no options, just a number. Every answer here is an exact integer - compute it fully; no rounding is ever needed.

**QB22.** (NAT — Chapter 3)

For the declarations int a[8]; int *p = &a[2]; int *q = &a[7]; what is the value of q - p?

<details><summary><b>Answer</b></summary>

**5** — Subtracting two pointers into the SAME array gives the number of elements between them - not bytes, not addresses.

1. p points at a[2]; q points at a[7].
2. From a[2] to a[7] is 7 - 2 = 5 element steps.
3. q - p is therefore 5.

**Why this works:** The answer is 5: pointer subtraction counts ELEMENTS. The compiler scales the byte difference by sizeof(int) automatically, so the subtraction is already in element units.

**The trap:** The classic trap is answering 20 (five elements times four bytes) - pointer subtraction is defined to return elements, and the scaling is done for you. A second trap is 4, counting the exclusive endpoints instead of the steps between them.

</details>

**QB23.** (NAT — Chapter 1)

How many times does the body of this loop run?

<details><summary><b>Answer</b></summary>

**6** — Halving a number repeatedly until it reaches 1 is the base-2 logarithm in action: count the halvings by hand, writing each value.

1. 64 -> 32 -> 16 -> 8 -> 4 -> 2 -> 1.
2. That is six halvings: 64 / 2^6 = 1.
3. The loop body runs exactly six times.

**Why this works:** The answer is 6, which is log2(64) - halving k times divides by 2^k, and the loop stops when the value hits 1. Integer division never gets stuck: 64 is a power of 2, so every halving is exact.

**The trap:** Two traps: answering 7 (counting the starting value 64 instead of the transitions) and answering 6.4-ish by 'dividing 64 by 10' - the loop count is a count, and 2^6 = 64 settles it.

</details>

**QB24.** (NAT — Chapter 6)

A tree has 21 edges. How many nodes does it have?

<details><summary><b>Answer</b></summary>

**22** — Use the fixed identity between nodes and edges in any tree: every node except the root has exactly one incoming edge.

1. In a tree, nodes and edges satisfy edges = nodes - 1.
2. So nodes = edges + 1 = 21 + 1 = 22.

**Why this works:** The answer is 22: each edge connects a parent to a child, and every node except the root is a child exactly once, so one edge exists per non-root node.

**The trap:** The trap is answering 21 - edges and nodes are never equal in a tree - or 20 by subtracting in the wrong direction (that would be the nodes-to-edges direction).

</details>

**QB25.** (NAT — Chapter 7)

A binary heap is stored in a 1-based array of 20 elements. How many of those elements are INTERNAL nodes (nodes with at least one child)?

<details><summary><b>Answer</b></summary>

**10** — In 1-based heap storage the children of index i sit at 2i and 2i+1, so an index is internal exactly when 2i is still inside the array.

1. Index i has a child exactly when 2i <= 20, that is, i <= 10.
2. So indexes 1 through 10 are internal nodes.
3. That is 10 internal nodes; indexes 11 through 20 are leaves.

**Why this works:** The answer is 10 = floor(20 / 2): in a 1-based heap array the leaves are exactly the last floor(n / 2) slots, and the internal nodes are the rest - which is also why bottom-up heap building starts at floor(n / 2).

**The trap:** The traps are 9 (forgetting that index 10 has a child at exactly 20 - 2 x 10 = 20 is still inside) and 11 (off-by-one in the boundary).

</details>

**QB26.** (NAT — Chapter 8)

A simple directed graph (no self-loops) on 6 vertices has 13 arcs. What is the sum of the in-degrees of all six vertices?

<details><summary><b>Answer</b></summary>

**13** — Count each arc's contribution: every arc enters exactly one vertex, so it adds exactly 1 to exactly one in-degree.

1. Each of the 13 arcs has one head - one vertex it points INTO.
2. So each arc adds 1 to the total in-degree sum.
3. Sum of in-degrees = 13 x 1 = 13.

**Why this works:** The answer is 13: the sum of in-degrees of a directed graph always equals the number of arcs (and so does the sum of out-degrees - each arc is counted once at each end). This is the directed version of the handshake rule.

**The trap:** The traps are 26 (doubling, as if the graph were undirected - the handshake rule sums BOTH ends' degrees, but here only in-degrees are asked) and 12 (6 vertices x 2, confusing in-degree with a fixed per-vertex value).

</details>

**QB27.** (NAT — Chapter 5)

A singly linked list of 5 nodes is reversed in place with the standard three-pointer method (prev, curr, next), in which every node's next pointer is redirected exactly once. How many next pointers are redirected in total?

<details><summary><b>Answer</b></summary>

**5** — In the standard in-place reversal, the walk visits each node once and rewires only that node's next pointer - one redirect per node.

1. The walk starts with curr at the head and prev NULL.
2. For each node: save next, point curr->next to prev, advance prev and curr - exactly one next pointer is redirected per node.
3. 5 nodes, one redirect each: 5 redirects.

**Why this works:** The answer is 5: the reversal redirects each node's outgoing pointer once - the head's next becomes NULL, and every other node's next turns backwards. The count is exactly the number of nodes.

**The trap:** The traps are 4 ('n - 1, like edges in a tree' - but here it is nodes, not node-pairs, that are rewired) and 10 (counting the save of each next as a redirect - saving is reading, not writing).

</details>

## Group 7 - Questions Combining Multiple Concepts

Three questions that each need two chapters at once: a recurrence that counts tree nodes, a BST rebuilt inside a heap array, and a graph recognised as a tree from its numbers alone.

**QB28.** (MCQ — Chapters 2 and 6)

A recurrence is defined by N(0) = 1 and N(h) = 2 x N(h - 1) + 1. What is N(4)? (N(h) counts the nodes of a perfect binary tree of height h.)

- (A) 15
- (B) 16
- (C) 31
- (D) 32

<details><summary><b>Answer</b></summary>

**C** — Unroll the recurrence one level at a time - never skip a level - and watch the pattern that forms.

1. N(0) = 1.
2. N(1) = 2 x 1 + 1 = 3.
3. N(2) = 2 x 3 + 1 = 7; N(3) = 2 x 7 + 1 = 15.
4. N(4) = 2 x 15 + 1 = 31.

**Why this works:** Option (C) is correct: N(h) = 2^(h+1) - 1, and for h = 4 that is 2^5 - 1 = 31. The recurrence reads 'a perfect tree of height h is a root plus two perfect subtrees of height h - 1' - the same identity the tree chapter used for maximum node counts.

**Why the wrong options fail:**

- (A) 15 is N(3) - stopping one level early, the most common recurrence error.
- (B) 16 is 2^4 - the exponent is h + 1, not h, because the count includes the root's level.
- (D) 32 is 2^5 - forgetting the '- 1' that comes from counting the whole tree, not just the deepest doubling.

</details>

**QB29.** (MCQ — Chapters 6 and 7)

The keys 5, 9, 3 are inserted into an empty BST in that order. The resulting tree is then written into a 1-based array in LEVEL ORDER (the heap storage order). At which index does the key 3 land?

- (A) 1
- (B) 2
- (C) 3
- (D) 4

<details><summary><b>Answer</b></summary>

**B** — Two steps, in order: first build the BST by the left-smaller / right-larger rule, then read the tree level by level into the array.

1. Insert 5: it is the root. Insert 9: greater, right child. Insert 3: smaller, left child.
2. The tree is 5 at the root, 9 on the right, 3 on the left.
3. Level order: level 0 gives 5 (index 1), level 1 gives the left child 3 (index 2), then the right child 9 (index 3).
4. The key 3 lands at index 2.

**Why this works:** Option (B) is correct: level order fills the array level by level, left to right - root at 1, its left child at 2, its right child at 3. The BST step decides the SHAPE; the heap storage step decides the INDEX.

**Why the wrong options fail:**

- (A) index 1 is the root - that is where 5 sits, not 3.
- (C) index 3 is the root's RIGHT child - where 9 sits; swapping left and right children is the classic slip.
- (D) index 4 belongs to the left child of the left child in a deeper tree; with only three keys the array never reaches index 4.

</details>

**QB30.** (MCQ — Chapters 6 and 8)

A connected graph has 10 vertices and exactly 9 edges. Which of the following is TRUE?

- (A) It must be a tree
- (B) It cannot be a tree
- (C) It may or may not contain a cycle - the numbers do not decide it
- (D) It is a tree only if every vertex has degree at least 2

<details><summary><b>Answer</b></summary>

**A** — Combine two facts: connected plus n - 1 edges. Ask what the edge count FORCES when connectivity is already given.

1. A connected graph on V vertices needs at least V - 1 edges (every vertex after the first needs one edge to join it).
2. This graph has exactly V - 1 = 9 edges - the bare minimum.
3. A cycle would need one MORE edge beyond a spanning tree, exceeding 9 - so no cycle can exist.
4. Connected plus acyclic is the definition of a tree.

**Why this works:** Option (A) is correct: connected + (V - 1) edges forces acyclicity, and connected + acyclic is exactly a tree. The two number conditions pin the structure completely.

**Why the wrong options fail:**

- (B) reverses the fact - 9 edges on 10 connected vertices is precisely the tree signature.
- (C) 'the numbers do not decide' is the tempting distractor: separately, edges and vertices never decide - but TOGETHER with connectivity, they do: a cycle would require at least 10 edges.
- (D) a tree always has leaves (degree-1 vertices), so 'every vertex has degree at least 2' is impossible for any tree.

</details>
