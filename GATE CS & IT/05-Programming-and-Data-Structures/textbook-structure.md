# Programming and Data Structures — Textbook Structure

## The subject

- **Name:** Programming and Data Structures
- **Official place:** Section 4
- **Curriculum place:** Subject no. 2 in the learning order (the 'start here' subject of the curriculum)
- **Official topics:** Programming in C; Recursion; Arrays, stacks, queues, linked lists; Trees, binary search trees, binary heaps; Graphs
- **Note on General Aptitude:** General Aptitude (subject no. 1) is a daily practice habit, not a textbook subject, so this is the first full textbook structure of the plan.

## Parts

### Part A - The C Language

- **Units:** Units A1 and A2
- **Chapters:** 1, 2, 3
- **What it builds:** Reading and writing real C programs: variables, operators, decisions, loops, functions, recursion, pointers and memory.
- **Closing:** Part A closing practice set: 30 mixed code-tracing questions under time.

### Part B - Linear Data Structures

- **Units:** Unit B1
- **Chapters:** 4, 5
- **What it builds:** Structures that store items in a line: arrays, stacks, queues and linked lists.
- **Closing:** Part B closing practice set: 25 mixed operation-tracing questions.

### Part C - Non-Linear Data Structures

- **Units:** Units C1 and C2
- **Chapters:** 6, 7, 8
- **What it builds:** Structures that branch and connect: trees, binary search trees, binary heaps and graphs.
- **Closing:** Part C closing practice set: 25 mixed tree, heap and graph questions.

### Part D - Practice and Revision Sections

- **Units:** Units D1 and D2
- **Chapters:** 
- **What it builds:** The practice machinery of the subject: graded sets, timed GATE-pattern drills, flash cards and a spaced revision plan.
- **Closing:** 

## Units

| Unit | Part | Chapters | Focus |
| --- | --- | --- | --- |
| Unit A1 - Programs and Functions | A | Chapters 1-2 | Writing straight-line C code, then wrapping it into functions and recursion. |
| Unit A2 - Memory in C | A | Chapter 3 | Pointers, arrays, strings, structures and dynamic memory - how C really stores data. |
| Unit B1 - The Linear Structures | B | Chapters 4-5 | Arrays, stacks, queues and linked lists, with hand-runs of every operation. |
| Unit C1 - Trees and Heaps | C | Chapters 6-7 | Binary trees, traversals, binary search trees and binary heaps. |
| Unit C2 - Graphs | C | Chapter 8 | Graph vocabulary and the two standard ways to store a graph. |
| Unit D1 - Graded and Timed Practice | D | Practice sections P.1-P.4 | Per-chapter sets, part closing sets, timed GATE-pattern drills and full-subject mixed sets. |
| Unit D2 - Revision Tools | D | Practice sections P.5-P.6 | Formula flash cards and the spaced revision plan. |

## Chapter plan

### Chapter 1: Starting with C - Variables, Operators and Decisions

This is the very first chapter of the whole curriculum, so it assumes nothing. It teaches how a small C program is put together, how data is stored in variables, how operators combine values, and how a program makes decisions and repeats steps.

- **Covers:** Programming in C
- **Difficulty:** Beginner-friendly
- **Prerequisites:** No programming background is needed. School mathematics (arithmetic and simple logic) is enough. Basic binary numbers help but are not required yet.

**Topics:**

- Structure of a C program
- Data types, variables and constants
- Operators and their precedence
- Decisions: if, else, switch and the ternary operator
- Loops: for, while, do-while, break and continue
- Basic input and output with printf and scanf

**Sections:**

- **1.1 What a C program looks like:** Program structure; the main function; header files; how code becomes a running program (compile and link)
- **1.2 Data types and variables:** int, float, double, char; declaring variables; constants; type sizes and ranges; the sizeof operator
- **1.3 Operators:** Arithmetic; relational; logical; bitwise; assignment; increment and decrement; precedence and associativity; short-circuit evaluation
- **1.4 Making decisions:** if and else; else-if ladders; nested if; switch and its fall-through; the ternary operator ?:
- **1.5 Loops:** for; while; do-while; break and continue; nested loops; loop counting
- **1.6 Basic input and output:** printf and format specifiers (%d, %f, %c, %s); scanf basics; return values in a nutshell

**You will learn to:**

- Read a small C program and explain what each line does.
- Predict the output of expressions that mix operators and precedence.
- Trace loops by hand and count how many times they run.
- Spot the classic traps: = instead of ==, integer division, switch fall-through.
- Write simple programs that read input and print results.

**Key rules:**

- **Integer division cuts the fraction: 7 / 2 gives 3, and 7 % 2 gives 1.** — % works only on whole numbers in C.
- **= stores a value; == compares two values.** — if (a = 0) is an assignment trap, not a comparison.
- **Any non-zero value counts as true; only 0 counts as false.** — if (5) runs; if (0) does not.
- **&& and || evaluate from left to right and stop early when the answer is known (short-circuit).** — In (a != 0 && b/a > 1) the second part never runs when a is 0.
- **Precedence order (high to low): ! then arithmetic, then relational, then &&, then ||, then assignment.** — Memorise this small order instead of the full table.

**GATE question shapes:**

- Predict the output of a short code fragment (2-6 lines).
- Operator precedence and associativity puzzles.
- Loop counting: how many times does the body run?
- Switch fall-through and break traps.
- Find the error or the corrected line in a small program.

**Exercises:**

- 25 code-reading drills: say the output before running.
- 10 predict-the-output exercises with mixed operators.
- 10 loop-tracing exercises with a state table (variable values per iteration).
- 5 fix-the-error exercises using the classic traps.

### Chapter 2: Functions and Recursion - Functions that Call Themselves

This chapter first teaches functions - how C wraps code into reusable pieces - and then recursion, the official syllabus topic where a function calls itself. Recursion is the thinking tool for trees and graphs later, so it gets double time here.

- **Covers:** Recursion (plus the functions part of Programming in C)
- **Difficulty:** Moderate - the first real jump in difficulty
- **Prerequisites:** Chapter 1 fully absorbed (loops, decisions, operators).

**Topics:**

- Functions: declaration, definition and call
- Parameter passing (pass by value) and return values
- How calls work: the call stack and activation records
- Recursion: base case and recursive case
- Tracing recursion: call-stack pictures and recursion trees
- Classic recursion patterns: factorial, Fibonacci, GCD, power, sum of digits, tower of Hanoi
- Recursion versus iteration

**Sections:**

- **2.1 Functions in C:** Defining a function; the return type; parameters and arguments; calling a function; function prototypes
- **2.2 How a call works:** The call stack; activation record (frame); local variables; what happens at return
- **2.3 Recursion basics:** Base case; recursive case; factorial; sum of digits; why missing base cases crash the program
- **2.4 Tracing recursion:** Drawing the call stack step by step; recursion trees; the order of output when the print sits before or after the recursive call; counting total calls
- **2.5 Classic patterns:** Fibonacci; GCD by Euclid; fast power; tower of Hanoi; recursive binary search idea
- **2.6 Recursion versus iteration:** When recursion is natural (trees, divide and conquer); when iteration wins; stack cost; tail recursion in simple words

**You will learn to:**

- Write and call functions with correct prototypes.
- Trace any recursive function using a call-stack drawing.
- Predict the exact output order of recursive prints.
- Count how many times a recursive function runs.
- Convert a simple recursive function into a loop and back.
- Spot a missing or wrong base case instantly.

**Key rules:**

- **Every recursion needs a base case that is reached by every input.** — No base case means infinite calls and a stack crash.
- **Print before the recursive call shows the winding order; print after it shows the unwinding order.** — One line moved changes the whole output.
- **Tower of Hanoi with n disks takes 2^n - 1 moves.** — A favourite counting question.
- **Stack depth equals the longest chain of open calls.** — Depth of factorial(n) is about n; depth of a balanced divide-and-conquer is about log n.
- **Pass by value means the function gets a copy.** — Changing a parameter inside a normal function does not change the caller's variable.

**GATE question shapes:**

- What does this recursive function print for this input?
- How many total calls are made (call counting)?
- What is the maximum stack depth?
- Which line must change to fix the base case?
- Convert this loop to recursion or the reverse.
- Tower of Hanoi move counting.

**Exercises:**

- 20 recursion-tracing exercises with full call-stack drawings.
- 10 output-order exercises (print before versus after the call).
- 5 call-counting exercises (including Fibonacci-style trees).
- 5 write-your-own exercises (factorial to GCD to Hanoi).

### Chapter 3: Pointers, Arrays and Memory - How C Sees Memory

This is the chapter most beginners fear, so it moves slowly and uses pictures of memory everywhere. Pointers are marked as a supporting detail inside the official topic 'Programming in C', but every later structure (linked lists, trees, graphs) is built from them, so they are taught fully here.

- **Covers:** Programming in C (pointers, arrays, strings, structures, dynamic memory - supporting detail)
- **Difficulty:** Demanding - allow double time
- **Prerequisites:** Chapters 1-2. Loops and functions must be automatic before starting this chapter.

**Topics:**

- Memory and addresses
- Pointers: declaration, dereferencing, NULL, pointer to pointer
- Arrays and indexing
- Pointer arithmetic and the link between arrays and pointers
- Strings as character arrays
- Structures and pointers to structures
- Dynamic memory: malloc and free (supporting detail)
- Common pointer traps

**Sections:**

- **3.1 Memory and addresses:** What memory looks like; the address-of operator &; drawing boxes for variables
- **3.2 Pointers:** Declaring a pointer; the dereference operator *; NULL; pointer to pointer (**); why pointers exist
- **3.3 Arrays:** Declaring arrays; indexing from 0; the length question; out-of-bounds danger; passing arrays to functions
- **3.4 Pointers and arrays together:** a[i] means *(a+i); pointer arithmetic scales by the type size; walking an array with a pointer; the difference between pointer and array
- **3.5 Strings:** char arrays; the end marker \0; strlen and friends; printing strings; char* versus char[]
- **3.6 Structures:** Defining a struct; the dot operator; pointers to structs and the arrow operator ->; arrays of structs
- **3.7 Dynamic memory:** malloc and free; stack versus heap; why dynamic memory matters for growable structures (supporting detail)
- **3.8 Common traps:** Uninitialised pointers; dangling pointers; off-by-one indexing; confusing *p++ and (*p)++

**You will learn to:**

- Draw the memory picture of any pointer code.
- Predict pointer and array outputs, including *(p+i) forms.
- Compute sizeof results for types, arrays and structs.
- Trace strings and know why \0 ends them.
- Use . and -> correctly on structs and struct pointers.
- Recognise the classic pointer traps in code.

**Key rules:**

- **a[i] is exactly *(a+i).** — Arrays and pointer arithmetic are two views of the same memory.
- **Pointer arithmetic moves in steps of the pointed-to type: p+1 adds sizeof(type) bytes.** — For int (4 bytes), p+1 moves 4 bytes, not 1.
- **A string is an array of chars ending with \0.** — strlen counts the chars before \0; the array needs one extra slot.
- **sizeof gives the memory used; strlen gives the chars before \0.** — sizeof("abc") is 4, strlen("abc") is 3.
- **p->x is short for (*p).x.** — Arrow = dereference + member access.
- **The array name decays to a pointer to its first element when passed to a function.** — The function loses size information - that is why lengths travel as extra parameters.

**GATE question shapes:**

- Predict the output of pointer-heavy code fragments.
- sizeof questions (types, arrays, strings, structs).
- Pointer arithmetic: what is p+3 for a given type?
- String tracing with \0 and string functions.
- Spot the pointer bug (dangling, uninitialised, off-by-one).

**Exercises:**

- 25 pointer-tracing exercises with memory drawings.
- 10 sizeof drills across types, arrays and strings.
- 10 string exercises (length, copy, compare by hand).
- 5 struct exercises using . and ->.
- 5 trap-spotting exercises from the common-traps list.

### Chapter 4: Arrays, Stacks and Queues - The Simple Linear Structures

With C in hand, the data-structures work begins. This chapter first revisits arrays as a structure with costs, then teaches stacks and queues - the two simplest official structures - including the expression work that GATE loves.

- **Covers:** Arrays, stacks, queues, linked lists (arrays, stacks, queues)
- **Difficulty:** Moderate
- **Prerequisites:** Chapters 1-3 (arrays and pointers in particular).

**Topics:**

- Arrays as data structures: insert, delete, search, traverse and their costs
- The stack idea (LIFO) and its array implementation
- Stack applications: brackets, expressions and function calls
- The queue idea (FIFO), its array implementation and the circular queue
- Queue applications
- Choosing between arrays, stacks and queues

**Sections:**

- **4.1 Arrays as structures:** Traversing; searching (linear); inserting and deleting with shifting; the cost of shifting; two-dimensional arrays in a nutshell
- **4.2 Stacks:** Push, pop and peek; overflow and underflow; array implementation; linked preview
- **4.3 Stack applications:** Balanced brackets; infix, postfix and prefix notation; converting infix to postfix; evaluating postfix; stacks behind recursion and function calls
- **4.4 Queues:** Enqueue and dequeue; the simple array problem of wasted slots; the circular queue with the modulo formula; front and rear
- **4.5 Queue applications:** Scheduling lines; buffering; BFS preview (breadth-first search uses a queue)
- **4.6 Comparing the three:** A cost table for access, insert and delete; when each structure fits a problem

**You will learn to:**

- Run every array, stack and queue operation by hand.
- Convert infix expressions to postfix step by step.
- Evaluate postfix expressions with a stack drawing.
- Simulate a circular queue through a sequence of operations.
- Choose the right structure for a described situation.

**Key rules:**

- **Stack: all operations (push, pop, peek) work on the top only, in O(1) time.** — Last in, first out.
- **Queue: enter at the rear, leave from the front, both O(1) when circular.** — First in, first out.
- **Circular queue movement: front = (front + 1) % n and rear = (rear + 1) % n.** — The modulo wraps the index back to 0.
- **Postfix evaluation: scan left to right; push numbers; on an operator, pop two, apply, push the result.** — No brackets are ever needed in postfix.
- **Infix to postfix: operators wait on the stack until a lower-precedence operator or the end arrives.** — The stack keeps the waiting operators ordered.
- **Array insert or delete in the middle shifts about n/2 elements on average.** — O(n) - the price arrays pay for instant access.

**GATE question shapes:**

- Evaluate this postfix (or prefix) expression with steps.
- Convert this infix expression to postfix.
- Give the stack state after this sequence of pushes and pops.
- Give the circular queue state after mixed enqueue/dequeue operations.
- Bracket-matching checks.
- Cost questions: how many shifts does this insert need?

**Exercises:**

- 10 postfix evaluations with full stack drawings.
- 5 infix-to-postfix conversions.
- 10 stack and queue operation simulations (state after each step).
- 5 circular-queue numericals including wrap-around.
- 5 structure-choice word problems.

### Chapter 5: Linked Lists - Structures that Grow

Arrays cannot grow and inserting into them is expensive. Linked lists fix both problems using exactly the pointers from Chapter 3. Every operation in this chapter is practised as a pointer drawing, because that is how GATE tests it.

- **Covers:** Arrays, stacks, queues, linked lists (linked lists)
- **Difficulty:** Moderate to demanding - pointer work returns
- **Prerequisites:** Chapter 3 (pointers and structures) must be fresh; Chapter 4 helps with the stack/queue comparison.

**Topics:**

- The node idea and why lists exist
- Singly linked lists: insert, delete, traverse, search
- Pointer surgery: reversing a list and finding the middle
- Loop detection with slow and fast pointers
- Doubly linked lists
- Circular lists
- Arrays versus linked lists: the full cost table

**Sections:**

- **5.1 The node idea:** A struct with data and a pointer; building a list node by node; the head pointer; empty list (head = NULL)
- **5.2 Singly linked lists:** Insert at the front, at the end and after a given node; delete by value or position; traverse and count; search
- **5.3 Pointer surgery:** Reversing a list with three pointers (prev, cur, next); finding the middle with slow/fast; merging idea in plain words
- **5.4 Loops in lists:** What a cycle is; Floyd's slow/fast detection; why they must meet inside the loop
- **5.5 Doubly linked lists:** Prev and next pointers; insert and delete in both directions; the extra pointer cost
- **5.6 Circular lists:** The last node points to the first; traversal stop conditions; circular queue with a linked list in a nutshell
- **5.7 Arrays versus lists:** Access, insert, delete, memory and cache costs on one table; choosing by operation pattern

**You will learn to:**

- Draw a linked list and every pointer change of an operation.
- Insert and delete at any position, on paper, without losing nodes.
- Reverse a list with the three-pointer method.
- Detect a loop and explain why slow/fast works.
- Move comfortably between singly, doubly and circular lists.
- Pick between array and list for a described workload.

**Key rules:**

- **Insert or delete at the head costs O(1); anywhere else costs O(n) to reach the spot.** — The walk dominates; the relink itself is cheap.
- **Reversal uses three pointers: prev, cur, next - never fewer.** — Save cur->next before changing cur->next.
- **Floyd's rule: a slow pointer (1 step) and a fast pointer (2 steps) meet if and only if the list has a cycle.** — The standard loop-detection question.
- **Doubly linked list delete is O(1) when you already hold the node pointer.** — Because prev and next are both known.
- **A circular list has no NULL at the end; stop when you return to the head.** — Infinite-loop trap if you test for NULL.

**GATE question shapes:**

- Give the list state (pointers and all) after this sequence of operations.
- Predict the output of pointer-manipulation code on a list.
- How many pointer changes does this insert/delete need?
- Detect or prove a loop with slow/fast pointers.
- Array versus list cost comparisons.
- Reverse a list: which pointer changes at step k?

**Exercises:**

- 20 dry-run exercises: list drawing after operations.
- 5 full reversal exercises (write the pointer table for every step).
- 5 loop-detection exercises with slow/fast position tables.
- 5 cost-table comparisons for described workloads.

### Chapter 6: Trees and Binary Search Trees - Structures that Branch

Linear structures are finished; now the shapes branch. This chapter builds the vocabulary of trees, then the three traversals, then binary search trees - the structure that turns searching into a short walk. It is the longest chapter of the subject and the base for heaps, B+ trees and graph algorithms later.

- **Covers:** Trees, binary search trees, binary heaps (trees, BST)
- **Difficulty:** Demanding - the heart of the subject
- **Prerequisites:** Chapters 1-5. Recursion (Chapter 2) is used everywhere; linked-list pointers return as node links.

**Topics:**

- Tree vocabulary: root, leaf, level, depth, height, degree
- Binary trees and their kinds: full, complete, perfect, skewed
- Binary tree properties and node counting
- Traversals: inorder, preorder, postorder, level order
- Building a tree from traversal pairs
- Binary search trees: search, insert, delete
- BST shape, height and performance

**Sections:**

- **6.1 Tree words:** Root, parent, child, sibling, leaf; degree of a node; depth, level and height; edges and nodes
- **6.2 Binary trees:** Definition (at most 2 children); full, complete, perfect and skewed trees; counting nodes per level
- **6.3 Tree traversals:** Inorder (LNR), preorder (NLR), postorder (LRN); recursive tracing; level order with a queue; what each traversal is good for
- **6.4 Building trees from traversals:** Inorder + preorder builds a unique tree; why one traversal alone is not enough; counting how many trees fit two orders
- **6.5 Binary search trees:** The BST rule; search; insert; delete (leaf, one child, two children with predecessor/successor); minimum and maximum; inorder gives sorted order
- **6.6 BST analysis:** Best shape (balanced, log n); worst shape (chain, n); average in simple words; why balance matters (preview of AVL idea, non-official)

**You will learn to:**

- Use every tree word exactly and compute height, depth and degree.
- Apply the level and node-counting formulas.
- Produce all four traversals of any tree by hand.
- Rebuild a unique tree from inorder + preorder.
- Search, insert and delete in a BST, including the two-child delete.
- Say whether a BST is balanced and what it costs to search it.

**Key rules:**

- **Maximum nodes at level i of a binary tree: 2^i (root is level 0).** — Levels double: 1, 2, 4, 8, ...
- **Maximum nodes in a binary tree of height h: 2^(h+1) - 1 (height = edges on the longest path).** — Add the level capacities.
- **In any binary tree: number of leaves = number of two-child nodes + 1 (n0 = n2 + 1).** — The most-asked counting identity.
- **A tree with n nodes has n - 1 edges.** — Every node except the root has one parent edge.
- **BST inorder traversal prints the keys in sorted order.** — One quick check for 'is this a BST'.
- **BST delete with two children: replace by the inorder predecessor or successor, then delete that node.** — The standard exam procedure.
- **Complete binary tree with n nodes has height floor(log2 n).** — Links directly to the heap chapter.

**GATE question shapes:**

- Give the inorder/preorder/postorder of this tree.
- Rebuild the tree from inorder + preorder (or say if it is impossible).
- Count nodes, leaves or levels (formula questions).
- Draw the BST after this insert sequence.
- Draw the BST after a delete (which case?).
- Is this traversal possible for a BST / is this tree a BST?
- Search cost in a given BST shape.

**Exercises:**

- 20 traversal drills across the four orders.
- 10 tree-rebuild exercises from traversal pairs.
- 10 counting exercises using the node formulas.
- 10 BST operation sequences (insert, then delete) drawn step by step.
- 5 'is this a valid BST' exercises with inorder checks.

### Chapter 7: Binary Heaps - Fast Priority Order

A binary heap is a complete binary tree with one extra rule, stored inside a plain array. This small idea gives fast minimum/maximum access and is the engine behind priority queues and heapsort. The array formulas of this chapter are pure marks.

- **Covers:** Trees, binary search trees, binary heaps (binary heaps)
- **Difficulty:** Moderate - formula-driven
- **Prerequisites:** Chapter 6 (binary tree shapes and the complete-tree height formula).

**Topics:**

- The heap property: min-heaps and max-heaps
- The array representation of a complete tree
- Insert with bubble-up (heapify-up)
- Delete root with bubble-down (heapify-down)
- Building a heap from an array (build-heap)
- Heaps as priority queues; heapsort in outline

**Sections:**

- **7.1 The heap idea:** Complete binary tree + the order rule; min-heap versus max-heap; where the smallest/largest item always sits
- **7.2 Heap as an array:** Index formulas parent/left/right; why no pointers are needed; reading a heap array as a tree
- **7.3 Insert:** Place at the end, then bubble up; worst number of swaps equals the height
- **7.4 Delete root:** Move the last element to the root, then bubble down to the better child; swap counting
- **7.5 Build-heap:** Heapify from the last parent down to the root; counting comparisons and swaps; the known O(n) result stated simply
- **7.6 Heap uses:** Priority queue operations and costs; heapsort outline (build, then repeatedly delete root); heap versus BST in plain words

**You will learn to:**

- Convert between heap arrays and heap trees in both directions.
- Apply the parent/left/right formulas without hesitation.
- Insert and delete with exact swap counts.
- Build a heap from an array and count the work.
- State and use the costs of every priority-queue operation.

**Key rules:**

- **parent(i) = floor(i/2); left(i) = 2i; right(i) = 2i + 1 (1-based indexing).** — The three formulas behind every heap question.
- **A heap with n nodes has height floor(log2 n).** — Complete trees stay short.
- **Insert and delete-root cost at most O(log n) swaps.** — The height bounds the bubbling.
- **Peek (read the root) costs O(1); extract (remove it) costs O(log n).** — Priority queue price list.
- **Build-heap on n items is O(n) overall, even though one insert is O(log n).** — State it as the known result; GATE asks it directly.
- **A heap is not sorted - only the root is special; the array is not a sorted array.** — Classic true/false trap.

**GATE question shapes:**

- Is this array a valid min-heap (or max-heap)?
- Give the heap array after these inserts/deletes.
- Convert this heap array to the tree drawing (or the reverse).
- Count the swaps needed by build-heap or by one insert.
- Cost questions: time for peek, insert, extract, build.
- Heapsort step: what does the array look like after k extract steps?

**Exercises:**

- 15 insert/delete drills with swap counts.
- 10 array-tree conversion exercises.
- 5 build-heap exercises counting comparisons and swaps.
- 5 valid-heap checking exercises.

### Chapter 8: Graphs - Structures that Connect

The last chapter of the subject widens the view: trees were graphs with no cycles, and now any connection pattern is allowed. Here the focus is the official groundwork - vocabulary and the two storage forms (adjacency matrix and adjacency list) - because the traversals and algorithms built on them belong to the Algorithms subject that follows.

- **Covers:** Graphs
- **Difficulty:** Moderate
- **Prerequisites:** Chapter 6 (trees) and comfort with arrays (Chapter 3) and lists (Chapter 5) - they become the two storage forms.

**Topics:**

- Graph vocabulary: vertices, edges, directed and undirected, weighted
- Degree, handshake counting and special graphs
- Adjacency matrix representation
- Adjacency list representation
- Space and lookup costs of the two forms
- Connected components and a first look at BFS/DFS as a preview

**Sections:**

- **8.1 Graph words:** Vertex and edge; directed versus undirected; weighted edges; loops and parallel edges; a tree as a special graph
- **8.2 Degrees and counting:** Degree of a vertex; in-degree and out-degree; the handshake rule; maximum edge counts; special graphs (complete, cycle, bipartite in plain words)
- **8.3 Adjacency matrix:** Building the V x V matrix; symmetric matrices for undirected graphs; edge lookup; the diagonal; space cost
- **8.4 Adjacency list:** Array of lists; list length = degree; space formula; when lists beat matrices
- **8.5 Comparing the two:** Lookup and space table; dense versus sparse graphs; updating edges
- **8.6 Traversal preview and components:** Walking neighbours; the visited idea; BFS uses a queue, DFS uses recursion or a stack (full algorithms come in the Algorithms subject); connected components in plain words

**You will learn to:**

- Use graph vocabulary precisely (vertex, edge, degree, directed).
- Apply the handshake rule and the maximum-edge formulas.
- Write the adjacency matrix and adjacency list of any graph.
- Choose the right representation from V, E and the operations needed.
- Trace a simple neighbour walk with a visited array (preview of BFS/DFS).

**Key rules:**

- **Handshake rule: the degrees of all vertices add up to 2E.** — Every edge touches two vertices (or counts twice at one vertex).
- **Maximum edges: undirected V(V-1)/2; directed V(V-1).** — The complete-graph counts.
- **Adjacency matrix needs O(V^2) space and answers 'is there an edge?' in O(1).** — Best for dense graphs.
- **Adjacency list needs O(V + E) space; finding an edge costs O(degree).** — Best for sparse graphs.
- **An undirected adjacency matrix is symmetric: matrix[i][j] = matrix[j][i].** — A quick check in matrix questions.
- **Tree = connected graph with V - 1 edges and no cycles.** — Connects this chapter back to Chapter 6.

**GATE question shapes:**

- Compute the space needed for a matrix or list of a given graph.
- Write the adjacency matrix or list after adding/removing edges.
- Degree and handshake counting questions.
- Dense versus sparse: which representation and why?
- How many edges can this graph have at most?
- Simple neighbour-walk / visited-array traces (BFS/DFS preview).

**Exercises:**

- 10 representation exercises (draw matrix and list for given graphs).
- 10 counting exercises (degrees, edges, maximum edges).
- 5 space-cost numericals for given V and E.
- 5 short neighbour-walk traces with a visited array.

## Practice sections

| ID | Name | What it is |
| --- | --- | --- |
| P.1 | Per-chapter practice sets | Every chapter ends with its own exercise list (field 8 of the chapter plan): code-tracing drills in Part A, operation traces in Part B, drawing and counting drills in Part C. Suggested rhythm: attempt the set within 48 hours of finishing the chapter, on paper. |
| P.2 | Part closing sets | At the end of each part, one mixed set covers all chapters of that part with no chapter labels - this trains recognition of the problem type, which is exactly the exam skill. |
| P.3 | Timed GATE-pattern drills | Short sets in strict exam style: 15 questions, 25 minutes, no notes. Start after Chapter 4 and run one per week until the exam. Log every mistake by chapter number. |
| P.4 | Full-subject mixed set | After Chapter 8, one full mixed set over all eight chapters in curriculum order, used as the subject's internal test before moving to the next subject. |
| P.5 | Formula flash-card drills | The formula and rule bank below, on cards: rule on one side, meaning and the chapter number on the other. Five minutes daily; a rule is 'known' only when answered correctly twice on different days. |
| P.6 | Spaced revision plan | Revisit each chapter at growing gaps: first after 2 weeks, then after 1 month, then after 3 months - using only the chapter's structure table and its exercise list. Mark each pass in the curriculum's topic completion checklist. |

## Formula bank

| Chapter | Rule | Use |
| --- | --- | --- |
| 1 | 7 / 2 = 3 and 7 % 2 = 1 (integer division, remainder) | predict output |
| 1 | Non-zero is true; 0 is false; = stores, == compares | trap spotting |
| 2 | Tower of Hanoi: 2^n - 1 moves | call counting |
| 2 | Stack depth = longest chain of open calls | recursion questions |
| 3 | a[i] = *(a + i); p + i moves i x sizeof(type) bytes | pointer output |
| 3 | sizeof counts the \0 in a string, strlen does not | sizeof drills |
| 4 | Circular queue: front = (front + 1) % n, rear = (rear + 1) % n | queue simulation |
| 4 | Postfix: numbers pushed, operator pops two and pushes one result | expression evaluation |
| 5 | Head insert/delete O(1); other positions O(n) to reach | cost comparison |
| 5 | Slow (1 step) and fast (2 steps) pointers meet iff the list has a cycle | loop detection |
| 6 | Max nodes at level i: 2^i; of height h: 2^(h+1) - 1 | counting |
| 6 | n0 = n2 + 1 (leaves = two-child nodes + 1) | counting |
| 6 | BST inorder = sorted order | BST checks |
| 7 | parent(i) = floor(i/2), left(i) = 2i, right(i) = 2i + 1 | heap arrays |
| 7 | Build-heap is O(n); insert and extract are O(log n) | cost questions |
| 8 | Sum of degrees = 2E; max edges V(V-1)/2 (undirected) | edge counting |
| 8 | Matrix O(V^2) space, O(1) lookup; list O(V+E) space, O(degree) lookup | representation choice |

## Question map

| Chapter | Question types | Topics |
| --- | --- | --- |
| 1 | Output prediction, precedence, loop counting, switch traps | Programming in C |
| 2 | Recursion output, call counting, stack depth, base-case repair | Recursion |
| 3 | Pointer output, sizeof, address arithmetic, string tracing | Programming in C |
| 4 | Postfix evaluation, infix conversion, stack/queue states, circular queue | Arrays, stacks, queues |
| 5 | List states after operations, pointer surgery, loop detection, costs | Linked lists |
| 6 | Traversals, tree rebuilds, counting formulas, BST insert/delete | Trees, BST |
| 7 | Heap validity, array-tree conversion, swap counting, costs | Binary heaps |
| 8 | Representations, space costs, degree counting, walk traces | Graphs |
