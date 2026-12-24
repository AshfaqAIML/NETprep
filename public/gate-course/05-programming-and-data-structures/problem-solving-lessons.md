# Problem-Solving Lessons - Programming and Data Structures

*Programming and Data Structures - Five Levels from First Principles to GATE*

The eight chapters of this series taught the content; the closing sets drilled it against the clock. This book teaches the craft that sits between them: how to take a question you have never seen and solve it, step by step, the way a GATE topper does. Every problem here is dissected with the same nine-step scalpel - what the question says, what it is really asking, what is given, what must be found, which concept applies, the solution steps, the reason each step exists, the final answer, and the trap that catches most students.

The problems climb through five levels, from single-definition checks to multi-concept GATE questions, and every one of them is traced by hand in full - no answer is asserted without the work that produces it. After the fifteen taught problems, an independent practice section of ten questions lets you run the method yourself; its answers and explanations sit in a separate section at the end, so the attempt comes first and the marking second.

## How to use these lessons

- Attempt each problem BEFORE reading its nine-step treatment - the treatment teaches only if it checks a genuine attempt.
- Work with paper and pen: reproduce every trace (variable values, stack states, tree shapes) by hand as you read.
- Read the 'Why each step' block even for problems you got right: GATE rewards knowing WHY the method works, not just the answer.
- Read the 'Common mistake' block carefully - each one is drawn from a real, frequent error on this exact question type.
- Shortcuts appear only AFTER the full method, never before; earn them by walking the normal solution first.
- Finish all five levels, then do the Independent Practice in one sitting before opening the Answer Section at the end.

## The Five Levels

The lesson begins very simple and grows harder on purpose: each level trains one layer of the solving skill, and Level 5 is full GATE standard.

| Level | What it trains | Problems |
| --- | --- | --- |
| Level 1 - Basic Understanding | Concept checks: does the student understand the definition at all? | Problems L1.1 - L1.3 |
| Level 2 - Basic Application | Use one formula, definition, or simple rule to get a value. | Problems L2.1 - L2.3 |
| Level 3 - Intermediate | Two or more steps chained: traces, small computations, ordered rules. | Problems L3.1 - L3.3 |
| Level 4 - GATE-Level | Proper reasoning and calculations at exam difficulty. | Problems L4.1 - L4.3 |
| Level 5 - Advanced | Multiple concepts combined; careful, multi-stage problem-solving. | Problems L5.1 - L5.3 |

## Level 1 - Basic Understanding

These three questions do nothing but check that a definition is really understood - not memorised. Nothing here needs more than one idea, and that is the point: the exam's first marker separates students who know the words from students who can use them.

### L1.1 — Rebuilding a number from its quotient and remainder

*Chapter 1 - Starting with C — What does this program print?*

```text
int main() {
    printf("%d", 23 / 5 * 5 + 23 % 5);
    return 0;
}
```

**What it is asking:** The expression mixes integer division (/), multiplication (*), and remainder (%) - the question wants the single integer value the whole expression evaluates to.

**Given:** All operands are int values, so / truncates toward zero (it never produces 4.6) and % returns the leftover after division.

**To find:** One integer: the value of 23 / 5 * 5 + 23 % 5.

**Concept used:** Integer division truncates; the identity a = (a / b) * b + a % b always rebuilds the original number.

**Step-by-step solution:**

1. Fix the order of evaluation: / , * and % share one precedence level and associate left to right, so the expression is ((23 / 5) * 5) + (23 % 5).
2. Compute 23 / 5 = 4 - integer division throws the fraction away (not 4.6, not 5).
3. Compute 4 * 5 = 20 - this is the largest whole multiple of 5 inside 23.
4. Compute 23 % 5 = 3 - because 23 = 4 * 5 + 3.
5. Add: 20 + 3 = 23.

**Why each step:**

1. Precedence and associativity decide the grouping before any arithmetic happens; guessing the order is the classic error.
2. Truncation is the whole difference between int math and school division.
3. The multiplication reverses the division, so only the remainder was lost.
4. The remainder operator returns exactly what truncation discarded.
5. Multiple plus remainder restores the original number - the identity in action.

**Answer:** **23 - the expression rebuilds the number it started from.**

**Common mistake:** Computing 23 / 5 as 4.6 and continuing with decimals (4.6 * 5 + 3 = 26), or 'rounding' 4.6 up to 5. In int arithmetic, 23 / 5 is exactly 4, always.

**Shortcut:** Shortcut (after the method): (a / b) * b + a % b equals a for any positive a and b - no computation needed. The full method above is what earns the shortcut.

### L1.2 — Matching structures to their jobs

*Chapter 4 - Arrays, Stacks and Queues — Three applications: a browser's back button (return to the most recently visited page), a printer's job queue (serve jobs in arrival order), and the chain of pending function returns. Which linear structure is the natural fit for each: stack or queue?*

**What it is asking:** For each of the three behaviours described, the question asks which structure serves items in the order that behaviour needs - last-in-first-out or first-in-first-out.

**Given:** Back button: the LAST page visited must be the FIRST one returned to. Printer: the FIRST job submitted must be the FIRST served. Function returns: the LAST function called must return FIRST.

**To find:** A stack-or-queue verdict for each of the three applications.

**Concept used:** LIFO (stack: last in, first out) versus FIFO (queue: first in, first out). The service ORDER decides the structure - not what is stored.

**Step-by-step solution:**

1. Back button: pages arrive in visit order, and 'back' must undo the most recent visit first - newest out. That is LIFO: stack.
2. Printer jobs: documents arrive in arrival order and must be served oldest first - first out. That is FIFO: queue.
3. Function returns: when f calls g and g calls h, h returns first, then g, then f - the most recent call closes first. LIFO again: stack (the call stack).

**Why each step:**

1. Name the order in which items must LEAVE; that single fact decides everything.
2. A queue is exactly the 'first come, first served' discipline.
3. This is why Chapter 2's recursion traces unwind in reverse winding order - the same stack, seen from the language side.

**Answer:** **Back button: stack. Printer jobs: queue. Pending function returns: stack.**

**Common mistake:** Matching the printer to a stack because it 'stores documents too'. Both structures store - the ORDER of service is the only question. The same error sends the back button to a queue.

**Shortcut:** undefined

### L1.3 — The tallest thin binary tree

*Chapter 6 - Trees and BSTs — A binary tree has 7 nodes. What is the GREATEST possible height it can have? (This material counts height in EDGES on the longest root-to-leaf path; a single node has height 0.)*

**What it is asking:** Among all possible binary trees on 7 nodes, the largest height any of them can reach.

**Given:** 7 nodes; binary tree (each node has at most 2 children); height counted in edges.

**To find:** The maximum possible height, in edges.

**Concept used:** Every node except the root hangs below exactly one parent, so each new node can add at most 1 edge of depth: the chain maximises height, the perfect tree minimises it.

**Step-by-step solution:**

1. To make the tree as tall as possible, give every node exactly ONE child - no siblings, one long path.
2. With 7 nodes on a single path, the root sits at level 0 and the deepest node at level 6 - that is 6 edges.
3. Check the ceiling: a 7th edge would need an 8th node to hang from, so 6 is the maximum.

**Why each step:**

1. A second child makes the tree WIDER, never taller - height only comes from the single path.
2. Counting edges: 7 nodes in a chain carry exactly 6 parent-child links.
3. Every edge needs a node below it; nodes, not edges, are the limited resource.

**Answer:** **Height 6 (the chain of 7 nodes).**

**Common mistake:** Answering 7 by counting NODES instead of edges, or answering 2 (= floor(log2 7)) - that is the MINIMUM height (the perfect tree), the opposite extreme. The exam loves this pair of traps.

**Shortcut:** Shortcut (after the method): maximum height = n - 1 (a chain); minimum height = floor(log2 n) (a perfect tree). Both formulas only earn trust after the reasoning above.

## Level 2 - Basic Application

Level 2 applies one formula, definition, or simple rule and reads off a value. The skill being trained is knowing WHICH rule the question is quietly citing - the numbers themselves are easy once the rule is named.

### L2.1 — sizeof versus strlen on a declared buffer

*Chapter 3 - Pointers, Arrays and Memory — What does this program print?*

```text
int main() {
    char s[20] = "hello";
    printf("%d %d", (int)sizeof(s), (int)strlen(s));
    return 0;
}
```

**What it is asking:** Two different size questions about the same array: the memory it occupies, and the text it currently holds.

**Given:** s is declared as char[20] and initialised with the 5-character string "hello".

**To find:** The two printed integers.

**Concept used:** sizeof(s) is a property of the ARRAY (fixed at declaration: 20 bytes). strlen(s) counts characters from the start until the first \0 (5).

**Step-by-step solution:**

1. sizeof asks 'how big is the box?' - the box is char[20], so sizeof(s) = 20, regardless of what is inside it.
2. The literal "hello" needs 6 bytes (h, e, l, l, o, \0), but the array was given 20 - the declaration wins.
3. strlen asks 'how far is the text?' - it walks h, e, l, l, o and stops on the \0: 5 characters.
4. Print: 20 5.

**Why each step:**

1. sizeof is resolved at compile time from the declaration, never from the contents.
2. A longer literal would overflow - the initialiser must fit, but it does not resize the array.
3. strlen stops at the terminator and never counts it.
4. The two numbers measure different things - that difference IS the question.

**Answer:** **20 5**

**Common mistake:** Answering 6 5 (the size of the literal plus terminator) or 5 5 (the string length twice). The declared size 20 is decided the moment char s[20] is written; the contents cannot change it.

**Shortcut:** undefined

### L2.2 — Removing the head of a list

*Chapter 5 - Linked Lists — The singly linked list 4 -> 8 -> 15 has its FIRST node deleted. Which pointer changes, from what to what - and what must be saved before the free?*

**What it is asking:** Not 'what does the list become' (obviously 8 -> 15) but exactly which pointer is rewritten and why one value must be rescued first.

**Given:** head points at the node holding 4; the nodes hold 4, 8, 15 in order.

**To find:** The pointer that changes, its old and new targets, and the save step.

**Concept used:** Deleting the head does not relink any node - it moves head to the successor and frees the old head. The successor must be read BEFORE the free.

**Step-by-step solution:**

1. Identify the victim: the node 4, which head currently points at.
2. Save the escape route: temp = head; successor = head->next (which is 8) - once 4 is freed, head->next is unreadable.
3. Move the head: head = head->next - head changes from 4 to 8.
4. Release the memory: free(temp).

**Why each step:**

1. Only the entry point can reach the first node; there is no node BEFORE it to relink.
2. After free(4), reading its next field is undefined behaviour - the save must come first.
3. One assignment re-roots the whole list at 8; 8 -> 15 needs no change at all.
4. The free returns the memory; skipping it is the classic leak.

**Answer:** **head changes, from the node holding 4 to the node holding 8; head->next is saved before the free.**

**Common mistake:** Trying to change 4's next pointer 'to bypass it' - the bypass trick belongs to MIDDLE deletions, where a previous node exists. For the head there is no previous node; the head pointer itself is what moves.

**Shortcut:** undefined

### L2.3 — The heap's family addresses

*Chapter 7 - Binary Heaps — In the 1-based level-order array storage of a binary heap, the node stored at index 7 - at which indexes are its parent and its two children (if the array is long enough)?*

**What it is asking:** For one given index, the three family positions in the heap array.

**Given:** 1-based storage, so the root is at index 1 and the formulas are parent(i) = floor(i / 2) and children(i) = 2i and 2i + 1.

**To find:** Parent index and the two children indexes of index 7.

**Concept used:** The 1-based index formulas: parent = floor(i / 2), children = 2i and 2i + 1.

**Step-by-step solution:**

1. Parent: floor(7 / 2) = floor(3.5) = 3.
2. Left child: 2 * 7 = 14.
3. Right child: 2 * 7 + 1 = 15.

**Why each step:**

1. Each level doubles the index range, so halving (rounded down) climbs exactly one level.
2. The left child slot of i sits at the double of i - that is how level order maps to the array.
3. The right child is always the slot immediately after the left child.

**Answer:** **Parent at index 3; children at indexes 14 and 15.**

**Common mistake:** Mixing conventions inside one answer - using the 0-based children formula (2i + 1, 2i + 2, which would give 15 and 16) together with the 1-based parent formula. Decide the convention FIRST from the question (here: 1-based, root at index 1) and stay inside it.

**Shortcut:** Shortcut (after the method): in 1-based storage, even indexes are left children and odd indexes (except 1) are right children - index 7 is a right child, so its sibling is 6 and its parent is 3. Verify with the formula, not instead of it.

## Level 3 - Intermediate Problems

Level 3 chains two or more steps: a trace that runs in order, an evaluation that carries state, a construction that grows item by item. The trained skill is bookkeeping - nothing exotic, just no skipped lines.

### L3.1 — Printing on the way in and on the way out

*Chapter 2 - Functions and Recursion — What does this program print?*

```text
void f(int n) {
    if (n == 0) return;
    printf("%d ", n);
    f(n - 1);
    printf("%d ", n);
}

int main() {
    f(3);
    return 0;
}
```

**What it is asking:** One recursive function with a printf BEFORE the recursive call and another AFTER it - the exact order of all six printed numbers.

**Given:** f(3) is called; the base case returns at n = 0; both printfs print n with a space.

**To find:** The output sequence of f(3).

**Concept used:** Winding versus unwinding: statements before the call run while the calls pile up (n = 3, 2, 1); statements after the call run while the calls return (n = 1, 2, 3).

**Step-by-step solution:**

1. f(3) starts: prints 3, then calls f(2).
2. f(2) starts: prints 2, then calls f(1).
3. f(1) starts: prints 1, then calls f(0).
4. f(0) hits the base case and returns immediately - nothing printed.
5. f(1) resumes after its call: prints 1, returns.
6. f(2) resumes: prints 2, returns. f(3) resumes: prints 3, returns.

**Why each step:**

1. Each call prints its own n the moment it STARTS - so the starts print 3, 2, 1.
2. The recursive call happens while the first printf is already done - stack a frame for n = 2.
3. Same rule one level deeper.
4. The base case stops the descent: no print, no further call.
5. Now the stack UNWINDS in reverse order - each level's second printf runs as that level finishes.
6. Unwinding restores n = 1, then 2, then 3: exactly the mirror of the winding.

**Answer:** **3 2 1 1 2 3**

**Common mistake:** Printing both numbers per level as the call happens - '3 3 2 2 1 1'. The second printf does not exist yet while winding; it waits, stacked, until everything below has returned. Writing both printfs of a level in one column of the trace is how the error starts.

**Shortcut:** undefined

### L3.2 — Evaluating postfix with a stack

*Chapter 4 - Arrays, Stacks and Queues — Evaluate the postfix expression 4 5 2 * + 8 - using the stack method.*

**What it is asking:** A single number: the value of the expression, produced by the left-to-right stack scan.

**Given:** The tokens in order: 4, 5, 2, *, +, 8, -. Numbers push; an operator pops two values, applies, and pushes the result.

**To find:** The final value left on the stack.

**Concept used:** Postfix evaluation: push numbers; on an operator pop the RIGHT operand first, then the LEFT, apply, push the result.

**Step-by-step solution:**

1. Token 4: push -> stack [4].
2. Token 5: push -> [4, 5].
3. Token 2: push -> [4, 5, 2].
4. Token *: pop 2 (right), pop 5 (left), compute 5 * 2 = 10, push -> [4, 10].
5. Token +: pop 10 (right), pop 4 (left), compute 4 + 10 = 14, push -> [14].
6. Token 8: push -> [14, 8].
7. Token -: pop 8 (right), pop 14 (left), compute 14 - 8 = 6, push -> [6].
8. End of tokens: the single value on the stack is the answer.

**Why each step:**

1. Numbers never trigger arithmetic - they only wait.
2. Stacking keeps the most recent operands on top, which is exactly what the next operator needs.
3. The operator needs two operands below it, now present.
4. FIRST pop is the RIGHT operand: multiplication is commutative here, so order is invisible - but the discipline must already be correct.
5. Addition merges everything computed so far with the waiting 4.
6. The second operand of the subtraction enters last, as postfix demands.
7. Subtraction is NOT commutative: 14 - 8, never 8 - 14.
8. One expression, one surviving value - if more remain, the expression was malformed.

**Answer:** **6**

**Common mistake:** Subtracting in pop order: 8 - 14 = -6. The first value popped is the RIGHT operand. Commutative operators (*, +) hide this habit - the first '-' or '/' exposes it.

**Shortcut:** undefined

### L3.3 — Growing a BST one key at a time

*Chapter 6 - Trees and BSTs — The keys 50, 30, 70, 40, 20, 60, 80 are inserted into an empty BST in exactly that order. What is the left child of the node holding 70?*

**What it is asking:** After all seven insertions, one structural fact: which key hangs on the left of 70.

**Given:** Insert order 50, 30, 70, 40, 20, 60, 80; BST rule - smaller keys go left, larger go right.

**To find:** The left child of node 70.

**Concept used:** Each insertion walks from the root, going left on smaller / right on larger, and becomes a leaf; the tree is the ORDER's product, not the sorted list's.

**Step-by-step solution:**

1. Insert 50: empty tree - it becomes the root.
2. Insert 30: 30 < 50, go left, empty there - 30 is the left child of 50.
3. Insert 70: 70 > 50, go right - 70 is the right child of 50.
4. Insert 40: 40 < 50 left; 40 > 30 right - 40 is the right child of 30.
5. Insert 20: 20 < 50 left; 20 < 30 left - 20 is the left child of 30.
6. Insert 60: 60 > 50 right; 60 < 70 left - 60 is the left child of 70.
7. Insert 80: 80 > 50 right; 80 > 70 right - 80 is the right child of 70.

**Why each step:**

1. The first key claims the root; everything else navigates around it.
2. One comparison per level walked - the path is decided by comparisons, not by the key's rank.
3. 70 settles on the right wing at depth 1.
4. 40 is less than 50 but greater than 30: the walk turned once at each level.
5. Same logic, opposite direction - 20 lands at the same depth as 40.
6. This is the step that answers the question: the walk reaches 70 and turns left into the empty slot.
7. 80 fills the last slot on the right wing.

**Answer:** **60 - the node holding 60 is the left child of the node holding 70.**

**Common mistake:** Drawing a balanced tree from the sorted list (50 root, 30/70 children, 20/40/60/80 leaves) - which happens to give the same answer here by luck of the numbers - or assuming the keys arrange themselves by rank. A BST is built by the INSERT ORDER; change the order and the same keys give a different tree. Trace every key.

**Shortcut:** undefined

## Level 4 - GATE-Level Problems

Level 4 is exam difficulty: multi-line calculations with formulas that interact, and structures that must be simulated correctly, not guessed. The trained skill is holding a method steady across four or five steps while the numbers keep changing.

### L4.1 — Finding an address in row-major storage

*Chapters 3 and 4 - Arrays and Memory — The 2-D array int a[6][5] starts at address 5000, and each int occupies 4 bytes. Storage is row-major. What is the address of a[4][2]?*

**What it is asking:** One memory address: where the element in row 4, column 2 lives.

**Given:** Base address 5000; 6 rows, 5 columns; 4-byte ints; row-major (row 0 occupies the first 5 cells, then row 1, and so on).

**To find:** &a[4][2].

**Concept used:** Row-major address formula: &a[i][j] = base + (i * COLUMNS + j) * sizeof(element).

**Step-by-step solution:**

1. One full row = 5 ints = 5 * 4 = 20 bytes.
2. To reach row 4, skip 4 complete rows: 4 * 20 = 80 bytes.
3. Inside row 4, skip 2 ints to reach column 2: 2 * 4 = 8 bytes.
4. Total offset from base: 80 + 8 = 88 bytes.
5. Address = 5000 + 88 = 5088.

**Why each step:**

1. Rows are stored one after another, so the row stride is the fundamental unit.
2. Rows 0 to 3 all lie completely before row 4 begins.
3. Within a row, the column index counts single elements.
4. The two skips are independent - full rows first, then the partial row.
5. The formula (i * COLUMNS + j) * 4 is this same computation compressed.

**Answer:** **5088**

**Common mistake:** Two classics: computing 5000 + (2 * 6 + 4) * 4 = 5072 - column-major, using ROWS where COLUMNS belongs; and forgetting sizeof(int), adding just (4 * 5 + 2) = 22 to get 5022. The number of COLUMNS multiplies the row index; the element size multiplies everything.

**Shortcut:** Shortcut (after the method): count the cells skipped - (4 * 5 + 2) = 22 cells - then scale once: 5000 + 22 * 4 = 5088. Scaling once at the end is faster and less error-prone than scaling each part.

### L4.2 — Building a max-heap bottom-up

*Chapter 7 - Binary Heaps — The array [3, 9, 2, 12, 7, 5] (1-based indexing) is turned into a MAX-heap by the bottom-up heapify method: heapify each internal node from index floor(n/2) down to index 1, each time sifting the node down while it is smaller than its largest child. How many node swaps happen in total, and what does the array become?*

**What it is asking:** Two things: the total swap count across the whole build, and the final array.

**Given:** n = 6; 1-based array [3, 9, 2, 12, 7, 5]; bottom-up order; a swap happens each time a node exchanges with a child (a node sifting down two levels makes two swaps).

**To find:** Total swaps and the final heap array.

**Concept used:** Bottom-up build-heap: start at the last internal node floor(n/2) = 3, sift each node down, and remember a sifted node can keep falling.

**Step-by-step solution:**

1. floor(6 / 2) = 3 - heapify nodes 3, then 2, then 1.
2. i = 3 (value 2): children at 6 (value 5); 5 > 2, swap. Array [3, 9, 5, 12, 7, 2]. Swaps: 1. Node 3 now has no children (index 6 has none) - stop.
3. i = 2 (value 9): children at 4 (12) and 5 (7); largest child 12 > 9, swap. Array [3, 12, 5, 9, 7, 2]. Swaps: 2. Node 4 has no children - stop.
4. i = 1 (value 3): children at 2 (12) and 3 (5); largest child 12 > 3, swap. Array [12, 3, 5, 9, 7, 2]. Swaps: 3.
5. The swapped-down 3 (now at index 2) still has children at 4 (9) and 5 (7); largest child 9 > 3, swap. Array [12, 9, 5, 3, 7, 2]. Swaps: 4. Index 4 has no children - stop.
6. All internal nodes done: the array is a max-heap, root 12, in 4 swaps.

**Why each step:**

1. The last internal node is the parent of the last leaf (index 6) - starting lower would heapify leaves for nothing.
2. Each node is sifted ONCE, but its sift can cascade.
3. Node 2's subtree was already heapified, so one swap finishes it.
4. The root carries the deepest cascade - it started far from its final place.
5. The cascade is the step most students drop: after one swap the node is NOT done; it keeps falling while a child is larger.
6. The result satisfies the heap property everywhere: every parent dominates its children.

**Answer:** **4 swaps; final max-heap array [12, 9, 5, 3, 7, 2].**

**Common mistake:** Stopping the root's sift after its first swap (3 swaps, array [12, 3, 5, 9, 7, 2] - NOT a heap, since 3 < 9), or starting the build at index 1 top-down. The sift-down continues while ANY child is larger; count every exchange.

**Shortcut:** undefined

### L4.3 — Reading BFS order from adjacency lists

*Chapter 8 - Graphs — A graph on vertices 1 to 6 has these adjacency lists (neighbours in stored order): 1: [3, 2]; 2: [1, 5]; 3: [1, 4]; 4: [3, 6]; 5: [2, 6]; 6: [4, 5]. BFS starts at vertex 1, dequeues each visited vertex in turn, and enqueues each newly discovered neighbour in list order. What is the visit order?*

```text
adjacency lists (stored order):
1: 3, 2
2: 1, 5
3: 1, 4
4: 3, 6
5: 2, 6
6: 4, 5
```

**What it is asking:** The exact order in which BFS marks the six vertices.

**Given:** Adjacency lists in stored order; start vertex 1; BFS with a queue: visit on dequeue, enqueue unseen neighbours in list order.

**To find:** The sequence of visited vertices.

**Concept used:** BFS = a queue discipline over the graph: process vertices in the order they were discovered; discovery follows the adjacency list order.

**Step-by-step solution:**

1. Dequeue-and-visit 1 (the start). Enqueue its unseen neighbours in list order: 3, then 2. Queue: [3, 2].
2. Dequeue 3, visit it. Its neighbours [1, 4]: 1 is visited, 4 is new - enqueue 4. Queue: [2, 4].
3. Dequeue 2, visit it. Neighbours [1, 5]: 5 is new - enqueue 5. Queue: [4, 5].
4. Dequeue 4, visit it. Neighbours [3, 6]: 6 is new - enqueue 6. Queue: [5, 6].
5. Dequeue 5, visit it. Neighbours [2, 6]: both already discovered - nothing to enqueue. Queue: [6].
6. Dequeue 6, visit it. Queue empty: done.

**Why each step:**

1. The start vertex enters alone; every other discovery flows from it.
2. BFS visits in discovery order, NOT numeric order - 3 was discovered before 2, so 3 goes first.
3. Each dequeued vertex can only introduce its own unseen neighbours.
4. The discovery wave spreads level by level: neighbours of 1, then neighbours of those.
5. 5 has no new faces: the wave from this side already covered 6.
6. Six vertices, six visits, queue drained.

**Answer:** **1, 3, 2, 4, 5, 6**

**Common mistake:** Writing 1, 2, 3, 4, 5, 6 - visiting in numeric order, ignoring both the adjacency order (3 before 2 in vertex 1's list) and the queue discipline. The twin error is running DFS by reflex (1, 3, 4, 6, 5, 2): BFS never descends before finishing the current wave.

**Shortcut:** undefined

## Level 5 - Advanced Problems

Level 5 combines concepts from different chapters in one question - recursion with pointers, stacks with lists, tree identities with constraints. The trained skill is refusing to be rattled: the parts are each Level 2-4 material, and the method is to name both concepts before touching the numbers.

### L5.1 — Recursion writing through a pointer

*Chapters 2 and 3 - Recursion and Pointers — What does this program print?*

```text
void f(int *p, int n) {
    if (n == 0) return;
    *p += n;
    f(p, n - 1);
}

int main() {
    int s = 0;
    f(&s, 4);
    printf("%d", s);
    return 0;
}
```

**What it is asking:** The final value of s in main after the recursive call finishes.

**Given:** f receives a POINTER to s and a countdown n; each level adds n to *p then recurses; s starts at 0.

**To find:** The value of s after f(&s, 4) returns.

**Concept used:** Call by reference (the pointer reaches main's box) plus recursion: every level writes into the SAME box, so the additions accumulate.

**Step-by-step solution:**

1. f(&s, 4) runs: *p += 4 makes s = 4. Then it calls f(p, 3).
2. f(p, 3): *p += 3 makes s = 7. Calls f(p, 2).
3. f(p, 2): *p += 2 makes s = 9. Calls f(p, 1).
4. f(p, 1): *p += 1 makes s = 10. Calls f(p, 0).
5. f(p, 0) hits the base case and returns; the levels unwind, but they no longer change anything.
6. main prints s, which is 4 + 3 + 2 + 1 = 10.

**Why each step:**

1. The pointer p carries the ADDRESS of s into every level - all levels share one box.
2. The addition happens BEFORE the recursive call (on the way down), so the values pile up in order.
3. The same box, the next addend.
4. The last level adds the final 1.
5. After the base case, the remaining code in each level is just the return - the writing is done.
6. This is exactly a recursive sum, with the total kept in the caller's variable.

**Answer:** **10**

**Common mistake:** Applying call-by-value intuition: 'each level has its own s, so the answer is 4 (or 1)'. With a plain int parameter that would be TRUE - Chapter 2 proved it. The pointer is the whole difference: f(&s, ...) hands over the address, so every level edits the one real s.

**Shortcut:** undefined

### L5.2 — Reversing a list with a stack

*Chapters 4 and 5 - Stacks and Linked Lists — A singly linked list A -> B -> C -> D is reversed using a stack: the list is traversed and every node's value is pushed, then values are popped one by one and written into the list's nodes starting from the head. (a) What is the first value popped? (b) How many stack operations (pushes plus pops) does the full reversal take? (c) What does the list become?*

**What it is asking:** Three small facts about one combined algorithm: the first pop, the operation count, and the final list.

**Given:** List of 4 nodes; algorithm = push all (traverse head to tail), then pop all (write head to tail).

**To find:** First popped value; total push + pop count; the resulting list.

**Concept used:** A stack reverses any sequence by itself: pushing a sequence and popping it all outputs the sequence backwards (LIFO).

**Step-by-step solution:**

1. Push phase, in list order: push A, push B, push C, push D. Stack (bottom to top): A, B, C, D. That is 4 pushes.
2. First pop: the top is D - so D is the first value out.
3. Write phase: pop D into the head node; pop C into the next; pop B; pop A. That is 4 pops.
4. Total operations: 4 + 4 = 8 = 2n for n nodes.
5. The nodes now read, from the head: D, C, B, A - the list is reversed.

**Why each step:**

1. Traversal order is head to tail, Pushing preserves that order INSIDE the stack, with the tail on top.
2. LIFO serves the newest first - the last pushed, which is the tail D.
3. Each pop overwrites one node, walking the same list from the head.
4. Every node is pushed once and popped once - no operation is skipped or repeated.
5. The writes apply the reversed sequence onto the original nodes: the pointers never change, only the data.

**Answer:** **(a) D; (b) 8 operations (2n in general); (c) D -> C -> B -> A.**

**Common mistake:** Answering A for the first pop (queue intuition: 'first in, first out') - or counting only the pushes (4). The stack exists precisely because its output order is the reverse of its input order; that reversal is the entire algorithm.

**Shortcut:** undefined

### L5.3 — Counting leaves in a full binary tree

*Chapter 6 - Trees and BSTs — A full binary tree (every node has either 0 or 2 children - no node has exactly 1) has 15 nodes in total. How many leaves does it have?*

**What it is asking:** The number of leaf nodes (0 children) in a 15-node tree where no node has exactly one child.

**Given:** Total nodes n = 15; full tree: every node has 0 or 2 children.

**To find:** n0, the number of leaves.

**Concept used:** Two identities together: any binary tree satisfies n0 = n2 + 1 (leaves = two-child nodes + 1), and 'full' forces n1 = 0 (no single-child nodes).

**Step-by-step solution:**

1. Classify the nodes: n0 leaves (0 children), n1 single-child nodes, n2 two-child nodes. Total: n0 + n1 + n2 = 15.
2. Full tree: n1 = 0. So n0 + n2 = 15.
3. Apply the leaf identity: n0 = n2 + 1, so n2 = n0 - 1.
4. Substitute: n0 + (n0 - 1) = 15, so 2 * n0 = 16, so n0 = 8.
5. Check: n2 = 7, and 8 + 7 = 15 with no single-child nodes - consistent (a perfect tree of height 3 is exactly this shape).

**Why each step:**

1. Every node falls in exactly one class - the classification covers the whole tree.
2. 'Full' eliminates the middle class; this is the extra constraint that makes the count solvable.
3. The identity n0 = n2 + 1 holds in EVERY binary tree (each two-child node 'creates' branching that must end in one extra leaf).
4. Now one equation, one unknown.
5. A perfect check: 15 = 2^4 - 1 is the perfect tree size, and its 8 leaves confirm the arithmetic.

**Answer:** **8 leaves.**

**Common mistake:** Answering 7 ('about half of 15') or splitting 15 into 7 + 8 the wrong way round (7 leaves). Without the identity, half-and-half guessing is a coin flip - and the identity also catches the impossible case: a full binary tree must have an ODD number of nodes, since 2 * n0 - 1 is always odd.

**Shortcut:** Shortcut (after the method): for a full binary tree, n = 2 * n0 - 1, so n0 = (n + 1) / 2 - memorise only after deriving it once, as above.

## Independent Practice

Ten questions, no answers on this page - run the nine-step method yourself. The answers and explanations live in the Answer Section at the end of this book: attempt all ten in one honest sitting (about 30 minutes) before you turn to them.

**P1.** *Chapter 1* — What does this program print?

```text
int main() {
    int n = 3, s = 0;
    switch (n) {
        case 1: s += 1; break;
        case 2: s += 2; break;
        case 3: s += 3;
        case 4: s += 4; break;
    }
    printf("%d", s);
    return 0;
}
```

**P2.** *Chapter 2* — What does this program print?

```text
int g(int n) {
    if (n <= 1) return 1;
    return g(n - 1) + g(n - 1);
}

int main() {
    printf("%d", g(4));
    return 0;
}
```

**P3.** *Chapter 3* — What does this program print?

```text
int main() {
    int a[5] = {2, 4, 6, 8, 10};
    int *p = a + 4;
    printf("%d", *(p - 2) + *(a + 1));
    return 0;
}
```

**P4.** *Chapter 4* — A circular array queue of capacity 6 holds front = 2, rear = 4. Two enqueues and then one dequeue are performed. What are front and rear afterwards?

**P5.** *Chapter 5* — The sorted singly linked list 5 -> 9 -> 13 -> 17 receives the value 11, inserted in its sorted position. What is the resulting list?

**P6.** *Chapter 6* — For the tree below: how many leaves does it have, and what is its height (in edges)?

```text
        A
       / \\
      B   C
     / \\
    D   E
   /
  F
```

**P7.** *Chapter 7* — The array [15, 10, 12, 4, 8] (1-based) is a max-heap. One extract-max is performed. What is the new root, and what does the array become?

**P8.** *Chapter 8* — An undirected graph has 9 vertices, and every vertex has degree 4. How many edges does the graph have?

**P9.** *Chapter 2* — Euclid's algorithm gcd(a, b) = gcd(b, a mod b) until b = 0 is run on gcd(60, 24). Counting the FIRST call, how many calls run in total, and what is the answer?

**P10.** *Chapter 6* — The keys 8, 3, 10, 1, 6 are inserted into an empty BST in that order. What are the two children of the root, and where does the key 6 finally hang?

## Answer Section - Independent Practice

Mark yourself strictly: a practice question is 'correct' only if the final value or structure matches AND the method you used would survive a different number. Each explanation names the deciding step.

<details><summary><b>Answers — independent practice</b></summary>

| # | Answer | Explanation |
| --- | --- | --- |
| 1 | **7** | n = 3 matches case 3 (no break after it), so execution FALLS THROUGH into case 4: s = 3 + 4 = 7, then break. The breaks on cases 1 and 2 are never reached. The fall-through after case 3 - not the match itself - is what adds the second term. |
| 2 | **8** | g(1) = 1; g(2) = g(1) + g(1) = 2; g(3) = g(2) + g(2) = 4; g(4) = g(3) + g(3) = 8. Each level doubles - the value is 2^(n-1). The common mistake is adding instead of doubling (answer 4): both recursive calls return the SAME value for the same argument. |
| 3 | **10** | p = a + 4, so p - 2 points at a[2] = 6; a + 1 points at a[1] = 4. The sum is 6 + 4 = 10. Pointer arithmetic moves in ELEMENTS, not bytes - and the two expressions a[2] and a[1] are simply the array slots reached. |
| 4 | **front = 3, rear = 0** | Enqueue 1: rear = (4 + 1) % 6 = 5. Enqueue 2: rear = (5 + 1) % 6 = 0 - the wrap-around the modulo exists for. Dequeue: front = (2 + 1) % 6 = 3. Two separate counters moving independently, each by one step mod 6. |
| 5 | **5 -> 9 -> 11 -> 13 -> 17** | The sorted-insert walk compares 11 with 5 (go right), 9 (go right), 13 (stop - 11 < 13); 11 is linked between 9 and 13: 9's next = 11, 11's next = 13. Copy the old link BEFORE overwriting it (Problem L5.2's lesson, applied to insertion). |
| 6 | **3 leaves; height 3** | Leaves have no children: E, F, and C - that is 3 (D has child F, B has D and E, A has B and C). The longest root-to-leaf path is A - B - D - F: 3 edges, so height 3. Counting D or B as leaves (they are internal) is the common slip. |
| 7 | **New root 12; array [12, 10, 8, 4]** | Extract-max removes 15 and moves the LAST element (8) to the root: [8, 10, 12, 4]. Sift down: children 10 and 12, the larger is 12 > 8, so swap: [12, 10, 8, 4]. Index 4 has no children, so 8 stops. Root = 12. |
| 8 | **18 edges** | Degree sum = 9 vertices * 4 = 36; every edge is counted at BOTH its ends, so edges = 36 / 2 = 18. The check: the sum of degrees must be even (36 is), otherwise no such graph exists. |
| 9 | **3 calls; gcd = 12** | Call 1: gcd(60, 24); 60 mod 24 = 12. Call 2: gcd(24, 12); 24 mod 12 = 0. Call 3: gcd(12, 0) - the base case returns 12. Total 3 calls. Counting only the recursive calls (2) forgets that the first call is also a call. |
| 10 | **Left child 3, right child 10; 6 hangs as the RIGHT child of 3** | 8 is the root; 3 < 8 goes left; 10 > 8 goes right; 1 < 8, then 1 < 3 goes left of 3; 6 < 8, then 6 > 3 goes RIGHT of 3. So the root's children are 3 (left) and 10 (right), and 6 ends as 3's right child. |

</details>
