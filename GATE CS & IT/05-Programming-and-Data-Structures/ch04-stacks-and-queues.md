# Chapter 4 - Arrays, Stacks and Queues - The Simple Linear Structures

> Subject: Programming and Data Structures (Section 4)
> Place in the textbook: Part B, Unit B1 - Linear Data Structures
> Follows: the approved chapter structure (Step 3)
> Prepared: 15 December 2026

Part A taught you to read and write C. Part B starts the data structures themselves: ways of organising data so that the operations a program needs are cheap. This chapter builds the three simplest structures - the plain array, the stack and the queue - all three still built from plain C arrays.

How this chapter works: every section is one complete lesson, starting from zero, defining every technical word, showing code with its expected output, and working solved examples step by step. The cost of every operation (its O(...) class) is stated as we go, because choosing structures by cost is the real GATE skill.

Prerequisites: Chapters 1-3, especially arrays (Section 3.3), pointers (3.2) and the call stack (2.2). The stack of this chapter IS that call stack, met again on purpose.

## Section 4.1 - Arrays as Structures

You already know arrays as a C feature. This lesson looks at them again as a data structure: a container holding a collection, judged by what operations cost - searching, inserting and deleting.

**What it means:** used as a structure, an array holds n items side by side and gives each an index. Visiting every item is a traversal; finding a value is a search; inserting or deleting in the middle requires shifting the neighbours, and that shift cost is the price of the array's instant access.

**Why it is needed:** every later structure is judged against the array. If you cannot say what an array's operations cost, you cannot say why a linked list (Chapter 5) or a tree (Chapter 8) is ever worth the trouble. The array is the baseline.

**How it works:** three operations and one picture of two dimensions. Traversal and search are one loop over the indexes. Insertion at index i moves everything from i rightward one box further; deletion moves them back. In two dimensions the array is stored row by row - the row-major idea - which fixes the address of every element.

| Operation (array of n items) | How it is done | Cost | Why |
| --- | --- | --- | --- |
| Traverse (visit all) | one loop, i = 0..n-1 | O(n) | touch each box once |
| Linear search (unsorted) | scan until found or end | O(n) | may check all n boxes |
| Access a[i] directly | index arithmetic | O(1) | address = base + i * size |
| Insert at index i | shift items i..n-1 one right | O(n) | up to n moves (n-i) |
| Delete at index i | shift items i+1..n-1 one left | O(n) | up to n-1 moves |

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Traversal** | visiting every element of a structure once, usually in order. |
| **Linear search** | checking elements one by one until the target is found or the end is reached; works on unsorted data. |
| **Shift** | moving a block of elements one position over to make or close a gap in an array. |
| **Shift cost** | inserting or deleting in the middle moves about n/2 elements on average - the O(n) price arrays pay for O(1) access. |
| **Row-major storage** | C stores a 2D array one full row after another in memory; element [i][j] sits at base + (i * cols + j) * element_size. |
| **Baseline structure** | the plain array, against which the costs of all other structures are measured. |

**Simple example:** logic first - linear search checks one box at a time and stops at the first match; the trace below the code shows exactly which boxes it touches.

**Code:**

```text
#include <stdio.h>
int search(int a[], int n, int key) {
    int i;
    for (i = 0; i < n; i++)      /* check every box      */
        if (a[i] == key)
            return i;            /* found: give the index */
    return -1;                   /* not found            */
}
int main() {
    int a[6] = {30, 10, 50, 20, 60, 40};
    printf("%d %d\n", search(a, 6, 20), search(a, 6, 99));
    return 0;
}
```

**Output:**

```text
3 -1
```

- The search for 20 touched a[0], a[1], a[2], a[3] - four checks - and returned the index 3.
- The search for 99 touched all six boxes and returned -1: the standard 'not here' signal.
- Cost: at best 1 check, at worst n, on average about n/2 - written O(n). Sorting enables binary search (O(log n)) in a later subject; unsorted data gets linear search.

**Solved example - counting shifts for a middle insertion:** worked slowly, step by step.

1. Question: an array of 6 elements {10, 20, 30, 40, 50, 60} must receive a new value at index 2 (making 30 the third box's new neighbour). How many elements shift, and in which direction?
2. The new value needs a free box at index 2, so everything from index 2 to the end must move one box RIGHT.
3. Shifting must start from the far end (index 5 down to 2) so no value is overwritten before it is copied.
4. Count the movers: indexes 2, 3, 4, 5 - that is 4 elements.
5. Final answer: 4 shifts, rightward. General rule: inserting at index i in n items shifts n - i elements; at the front that is n shifts, at the end 0.
6. The same rule read backwards gives deletion: deleting at index i shifts the n - i - 1 elements after it one box LEFT.

**Solved example - row-major addressing, step by step:** worked slowly, step by step.

1. Question: int a[3][4] starts at address 1000 (int = 4 bytes). What is the address of a[1][2]?
2. Row-major means row 0 is stored first (4 boxes), then row 1, then row 2.
3. To reach a[1][2], skip all of row 0 (4 ints), then 2 more ints inside row 1: skip 4 + 2 = 6 ints.
4. Each int is 4 bytes: 6 * 4 = 24 bytes after 1000.
5. Final answer: 1000 + 24 = 1024. One formula does every case: address of a[i][j] = base + (i * cols + j) * 4.

**GATE-level points:** what the exam does with this topic.

- Count-the-shifts and find-the-address questions are pure formula marks: n - i shifts for insertion at index i, base + (i*cols + j)*size for row-major.
- Access O(1) versus insert/delete O(n) is the array's trade - questions ask exactly this comparison against linked lists (Section 5.7).
- Linear search cost questions: best case 1, worst case n, average about n/2 - all under the umbrella O(n).

**Common mistakes:** avoid these and half the wrong options die.

- Shifting from the wrong end when inserting - starting at index i overwrites values before they are copied; always start from the far end.
- Forgetting that deletion shifts LEFT while insertion shifts RIGHT.
- Mixing up rows and columns in row-major: [i][j] skips i FULL rows plus j boxes inside the row - the column count, not the row count, is the multiplier of i.
- Believing array access is O(n) because the loop over all n items is O(n) - one access is O(1); only the full traversal is O(n).

> **Quick revision:** *Array as structure: access by index O(1); traverse and linear search O(n); insert/delete at index i shift n - i (or n - i - 1) elements - O(n), the shift cost. 2D arrays are stored row-major: a[i][j] lives at base + (i * cols + j) * element_size.*

## Section 4.2 - Stacks

The stack is the first structure with rules of its own: you may only touch one end. That single restriction creates the Last-In-First-Out behaviour that runs function calls, bracket matching and expression evaluation.

**What it means:** a stack is a pile where all activity happens at the top: push puts a new item on top, pop takes the top item off, peek reads the top without removing it. The last item pushed is the first popped - LIFO.

**Why it is needed:** whenever the most recent unfinished thing must be finished first, a stack is the natural shape: the most recent function call returns first (Chapter 2's call stack), the most recently opened bracket must close first, the most recent edit is the first undone.

**How it works:** an array plus one index called top. Empty stack: top = -1. Push: top++, then a[top] = x (if there is room). Pop: x = a[top], then top-- (if there is something). Peek: a[top]. No room = overflow; nothing to take = underflow.

**An array stack of size 5, as it changes:**

```text
start:        [ . . . . . ]   top = -1     (empty)
push(10):     [ 10 . . . . ]   top = 0
push(20):     [ 10 20 . . . ]   top = 1
push(30):     [ 10 20 30 . . ]   top = 2   <- 30 is the TOP
pop() -> 30:  [ 10 20 . . . ]   top = 1   <- LIFO: last in, first out
peek() -> 20  (no change)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Stack** | a structure where items enter and leave at the same end, the top. |
| **LIFO** | Last In, First Out - the defining behaviour of a stack. |
| **Top** | the only accessible position; in an array implementation, the index of the newest item. |
| **push(x)** | put x on the top; error if full (overflow). |
| **pop()** | remove and return the top item; error if empty (underflow). |
| **peek() / top()** | read the top item without removing it. |
| **Overflow** | pushing onto a full array stack - the memory set aside is used up. |
| **Underflow** | popping an empty stack - there is no top to take. |

**Simple example:** logic first - the three operations as code on an array, each one guarded by its error check.

**Code:**

```text
#include <stdio.h>
int a[5], top = -1;                  /* empty stack          */

void push(int x) {
    if (top == 4) { printf("overflow\n"); return; }
    a[++top] = x;                    /* top++, then store    */
}
int pop(void) {
    if (top == -1) { printf("underflow\n"); return -1; }
    return a[top--];                /* read, then top--     */
}
int main() {
    push(10); push(20); push(30);
    printf("%d\n", pop());
    printf("%d\n", pop());
    printf("%d\n", pop());
    printf("%d\n", pop());          /* empty now            */
    return 0;
}
```

**Output:**

```text
30
20
10
underflow
```

- The three pops print 30, 20, 10 - exactly the reverse of the push order. That reversal IS LIFO.
- The fourth pop finds top = -1 and reports underflow.
- push and pop are each a fixed handful of steps regardless of stack size - O(1) per operation, the stack's great strength.

**Solved example - a mixed operation trace (the exam form):** worked slowly, step by step.

1. Question: starting empty, the operations are push(1), push(2), pop(), push(3), peek(). What is on top at the end, and how many items are in the stack?
2. push(1): stack [1], top = 1.
3. push(2): stack [1, 2], top = 2.
4. pop(): removes 2 (the top). Stack [1], top = 1. (If that popped value were printed it would be 2.)
5. push(3): stack [1, 3], top = 3.
6. peek(): reads 3, changes nothing.
7. Final answer: top item 3, and 2 items in the stack (1 below 3). Mixed traces like this are solved by one line per operation, writing the stack's contents after each.

**GATE-level points:** what the exam does with this topic.

- State-after-operations questions (push/pop/peek sequences) are the standard easy marks - write the stack contents after every line.
- top = -1 as the empty mark (and top starting there) appears in code questions; count pushes minus pops to find top's index.
- Overflow/underflow are asked by name: full array stack + push = overflow; empty stack + pop = underflow.

**Common mistakes:** avoid these and half the wrong options die.

- Starting top at 0 instead of -1 - the stack then looks full of one phantom item.
- Popping before checking empty - underflow is an error, not a returned value.
- Reading a pop question as FIFO - the first pushed item comes out LAST; the reversal surprises nobody who writes the states down.
- Believing peek removes the item - it only reads; only pop removes.

> **Quick revision:** *Stack = one-ended pile: push (top++, store), pop (read, top--), peek (read only), all O(1). Empty: top = -1. Full: top = size-1, further pushes overflow; pops on empty underflow. Last in, first out - pops reverse the push order.*

## Section 4.3 - Stack Applications

A structure earns its place by its applications. This lesson shows the stack at work in its three classic jobs: matching brackets, evaluating expressions written without brackets (postfix), and managing function calls - the call stack met in Chapter 2, now seen from the structure side.

**What it means:** in bracket matching, each open bracket is pushed and each close bracket pops and must match the top. In postfix expressions (operand operand operator, like 2 3 +), a single left-to-right scan evaluates with a stack: push numbers, and on an operator pop two, apply, push the result. In function calls, the call stack pushes a frame per call and pops it at the return.

**Why it is needed:** bracket matching and expression evaluation are the compiler's daily work; postfix needs no brackets and no precedence rules at all, which is why calculators and compilers love it. And without the call stack, functions (and recursion) could not exist - this is the same stack, third time round, now fully understood.

**How it works:** postfix evaluation has one rule, applied left to right: number -> push it; operator -> pop the RIGHT operand first, then the LEFT, apply, push the answer. Infix-to-postfix conversion uses the same waiting idea: operators sit on a stack until a lower-precedence operator (or the end) lets them out.

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Infix** | the usual writing order: operator between operands, e.g. A + B; needs brackets and precedence rules. |
| **Postfix (Reverse Polish)** | operator AFTER its operands: A B +; needs no brackets and no precedence. |
| **Prefix (Polish)** | operator BEFORE its operands: + A B; the third notation, less used but asked in comparisons. |
| **Operand** | a value the operator works on; in A + B both A and B are operands. |
| **Operator** | the symbol doing the work: + - * / % and friends. |
| **Evaluation stack** | the number stack on which postfix evaluation runs. |
| **Bracket matching** | using a stack to check that every closing bracket matches the most recent still-open bracket of the same kind. |

**Simple example:** logic first - evaluate 2 3 4 * + by scanning left to right: push numbers; when * arrives, 4 and 3 are the top two; when + arrives, use the two results.

**Trace of 2 3 4 * +   (the infix 2 + 3 * 4):**

```text
token   action                    stack (right = top)
2       push 2                    [2]
3       push 3                    [2, 3]
4       push 4                    [2, 3, 4]
*       pop 4, pop 3, 3*4=12      [2, 12]
          push 12
+       pop 12, pop 2, 2+12=14    [14]
          push 14
end     answer = top = 14
```

- Multiplication happened first with NO precedence table - the order of the tokens already encodes it.
- The pop order matters for non-commutative operators: for A - B in postfix (A B -), pop B first (right), then A (left), compute A - B.
- At the end, exactly one value must remain on the stack - the answer; two left over means the expression was malformed.

**Solved example - a longer postfix evaluation:** worked slowly, step by step.

1. Question: evaluate  5 1 2 + 4 * + 3 -
2. Push 5: [5]. Push 1: [5, 1]. Push 2: [5, 1, 2].
3. +: pop 2 and 1, compute 1 + 2 = 3, push: [5, 3].
4. Push 4: [5, 3, 4].
5. *: pop 4 and 3, compute 3 * 4 = 12, push: [5, 12].
6. +: pop 12 and 5, compute 5 + 12 = 17, push: [17].
7. Push 3: [17, 3].
8. -: pop 3 (right) and 17 (left), compute 17 - 3 = 14, push: [14].
9. Final answer: 14. (Check: this is the infix 5 + (1 + 2) * 4 - 3 = 14.) Every postfix question is this same table, one row per token.

**Solved example - infix to postfix, step by step:** worked slowly, step by step.

1. Question: convert  (A + B) * C  to postfix.
2. A goes out at once (operand). '(' is pushed: stack [ ( ].
3. + is pushed above it (inside brackets): stack [ (, + ].
4. B goes out. Now ')' arrives: pop and emit until the '(' - out comes +, then the ( is discarded. Output so far: A B +.
5. * arrives with an empty stack: push it. C goes out: output A B + C.
6. End: pop the remaining *. Final answer: A B + C *  - which evaluated left to right does the bracketed sum first, then multiplies by C, no brackets needed.

**Solved example - bracket matching, step by step:** worked slowly, step by step.

1. Question: is the string  ( [ ) ]  correctly bracketed?
2. (: push. Stack: [ ( ].
3. [: push. Stack: [ (, [ ].
4. ): pop - the top is [ , but ) matches ( - MISMATCH.
5. Final answer: not matched; the close bracket must match the most recent open bracket, which is exactly what the stack top holds.
6. The correct string ( [ ] ) would work: ( pushed, [ pushed, ] pops [ and matches, ) pops ( and matches, stack ends empty - matched.

**GATE-level points:** what the exam does with this topic.

- Postfix evaluation and infix-to-postfix conversion are among the most repeated numerical questions in this subject - both are one-line-per-token tables.
- Pop order for - / % is the built-in trap: right operand pops FIRST; writing A - B as B - A is the standard wrong answer.
- Statement questions: postfix needs no brackets/precedence (true); a compiler/calculator uses a stack for both evaluation and matching (true); the call stack is LIFO (true).
- For conversion, remember the waiting rule: a waiting operator leaves the stack only when a lower-or-equal precedence operator (or a closing bracket, or the end) arrives.

**Common mistakes:** avoid these and half the wrong options die.

- Scanning postfix right to left - postfix is evaluated strictly LEFT to right.
- Popping the left operand first for subtraction or division - the right operand is on top; pop it first.
- Forgetting that at the end of evaluation the stack must hold exactly one value.
- In conversion, popping the stack before comparing precedence - the waiting rule decides WHO leaves.

> **Quick revision:** *Postfix: numbers push; an operator pops right then left, applies, pushes; one value remains at the end. Conversion: operators wait on the stack until a lower-precedence arrival or the end. Bracket matching: open pushes, close pops and must match the top. Function calls: the call stack pushes a frame per call, pops at return - the same LIFO structure third time round.*

## Section 4.4 - Queues

The stack serves the most recent item first; often that is unfair. The queue is the structure of fairness: first come, first served. Its array implementation hides one clever trick - the circular wrap - that GATE loves to test numerically.

**What it means:** a queue has two ends: items enter at the rear (enqueue) and leave from the front (dequeue). The first item in is the first item out - FIFO, like a line of people at a counter.

**Why it is needed:** whenever waiting must be fair - processes waiting for the processor, print jobs waiting for the printer, keystrokes waiting to be read - the arrival order must be the service order. A stack would serve the newest arrival first, which is exactly wrong for a waiting line.

**How it works:** in an array, enqueue writes at rear and moves rear forward; dequeue reads at front and moves front forward. Left alone, both walk to the right and abandon empty boxes behind them - so the array is bent into a circle: both indexes move with (index + 1) % n, wrapping back to 0 after the last box.

**A plain array queue growing to the right (and its problem):**

```text
size 5:  [ . . . . . ]   front=0 rear=-1  (empty)
enq A:   [ A . . . . ]   rear=0
enq B:   [ A B . . . ]   rear=1
enq C:   [ A B C . . ]   rear=2
deq ->A: [ . B C . . ]   front=1    <- box 0 is now DEAD:
                                       no new item can ever use it
Problem: after n enqueues and n dequeues the queue looks
"full" (rear = n-1) even though every box is empty.
```

**The same queue made circular (size 5):**

```text
front=0, rear=-1
enq A: rear=0    enq B: rear=1    enq C: rear=2
deq:   front=1                          (A leaves)
enq D: rear=3    enq E: rear=4          (queue nearly full)
enq F: rear = (4 + 1) % 5 = 0  <- WRAP: F reuses A's old box

boxes:  [ F B C D E ]  front=1, rear=0
        the queue now lives on boxes 1,2,3,4,0 - a circle.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Queue** | a structure with two ends: enter at the rear, leave from the front. |
| **FIFO** | First In, First Out - the defining behaviour of a queue. |
| **Front** | the leaving end; the next item to be served sits there. |
| **Rear (tail)** | the entering end; new items join here. |
| **enqueue(x)** | add x at the rear; error if the queue is full (overflow). |
| **dequeue()** | remove and return the front item; error if empty (underflow). |
| **Circular queue** | an array queue whose indexes wrap around with modulo, reusing freed boxes. |
| **Wrap-around** | the moment (rear + 1) % n returns to 0 - the index walks off the end and re-enters at the start. |
| **(rear + 1) % n** | the circular movement rule: advance one box, and the % n bends the path back to 0. |

**Simple example:** logic first - serve in arrival order: the front item is the one that entered earliest, and each departure moves front one step forward.

**Code (plain queue on an array):**

```text
#include <stdio.h>
int q[5], front = 0, rear = -1, count = 0;

void enqueue(int x) {
    if (count == 5) { printf("overflow\n"); return; }
    rear = (rear + 1) % 5;        /* circular movement */
    q[rear] = x;
    count++;
}
int dequeue(void) {
    int x;
    if (count == 0) { printf("underflow\n"); return -1; }
    x = q[front];
    front = (front + 1) % 5;       /* circular movement */
    count--;
    return x;
}
int main() {
    enqueue(10); enqueue(20); enqueue(30);
    printf("%d\n", dequeue());
    printf("%d\n", dequeue());
    return 0;
}
```

**Output:**

```text
10
20
```

- 10 entered first, so 10 is served first - the pops print in the SAME order as the arrivals (compare with the stack's reversed pops).
- The count variable answers 'empty?' (count == 0) and 'full?' (count == n) without sacrificing a box - the textbook alternative keeps one box always empty and tests (rear + 1) % n == front for full.
- Both ends move with the same modulo step - only the direction of travel differs (items flow front to rear).

**Solved example - circular index arithmetic (the exam form):** worked slowly, step by step.

1. Question: a circular queue of size n = 6 has front = 3, rear = 3, count = 0 (empty). After enqueue P, enqueue Q, dequeue, dequeue, enqueue R, what are front and rear?
2. enqueue P: rear = (3 + 1) % 6 = 4. enqueue Q: rear = (4 + 1) % 6 = 5.
3. dequeue: front = (3 + 1) % 6 = 4 (P served). dequeue: front = (4 + 1) % 6 = 5 (Q served).
4. enqueue R: rear = (5 + 1) % 6 = 0 - the WRAP; R sits in box 0.
5. Final answer: front = 5, rear = 0. Every step is the same small act: add one, take mod n. Never answer a wrap question without recomputing each step.

**GATE-level points:** what the exam does with this topic.

- Circular queue numericals are (x + 1) % n drills: after k enqueues from empty, rear = (start + k) % n - and the wrap is the whole point of the question.
- Full and empty are the two classic traps: with the count scheme full is count == n and empty is count == 0; with the one-slot scheme full is (rear + 1) % n == front and empty is front == rear.
- A queue can be implemented with two stacks (and asked about in the Algorithms subject) - here, know the array circular form exactly.

**Common mistakes:** avoid these and half the wrong options die.

- Letting the queue grow only to the right - the plain array queue wastes every freed box; the modulo movement is what makes it circular.
- Swapping the roles: entering at the FRONT and leaving from the rear turns a queue into... a queue served backwards - items enter at the rear and leave at the front, always.
- Computing wraps 'by eye' - (5 + 1) % 6 is 0, not 6; always apply the modulo.
- Confusing overflow (enqueue onto full) with underflow (dequeue from empty).

> **Quick revision:** *Queue = FIFO: enqueue at the rear, dequeue from the front, both O(1). Array queues go circular: front = (front + 1) % n, rear = (rear + 1) % n; the wrap reuses freed boxes. Full: count == n or (rear + 1) % n == front (one-slot scheme); empty: count == 0 or front == rear. Dequeues print in arrival order - the same order, not reversed.*

## Section 4.5 - Queue Applications

Wherever waiting must be organised fairly, a queue appears. This lesson visits the four standard applications and traces one of them, so the FIFO behaviour becomes familiar as a working tool, not just a rule.

**What it means:** a queue application is any system that collects requests as they arrive and serves them in arrival order: the printer serving print jobs, the processor serving processes, the keyboard buffer holding keystrokes, and the level-order traversal that reads a tree floor by floor.

**Why it is needed:** serving requests in arrival order is the definition of fair sharing - without it, one unlucky request could wait forever while later ones jump ahead. The queue is the mechanism that makes waiting predictable.

**How it works:** requests enqueue on arrival; the server dequeues whenever it is free. If requests arrive faster than they are served, the queue simply grows - which is exactly what a buffer is: a queue that absorbs bursts.

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Scheduling** | deciding which waiting process runs next; a queue keeps the choice fair by arrival order. |
| **Round-robin scheduling** | each process runs for a fixed slice, then re-joins the rear of the queue - the queue in a circle. |
| **Buffer** | a queue that temporarily holds items arriving faster than they can be processed (keyboard buffer, print spool). |
| **Burst** | a short flood of arrivals that a buffer absorbs so no arrival is lost. |
| **Level-order traversal** | visiting a tree level by level (all of floor 1, then all of floor 2...) - done with a queue; the preview of the tree chapter. |
| **BFS (breadth-first search)** | graph exploration that visits neighbours first - also queue-driven; its stack counterpart DFS goes deep first. |

**Simple example:** logic first - a printer takes jobs in arrival order; the queue below shows what happens when a burst arrives while the printer is busy.

**Trace: jobs arrive while the printer is busy:**

```text
time  event                queue (front -> rear)
 1    job A enqueues        [A]
 2    job B enqueues        [A, B]
 3    printer takes A        [B]           (A is dequeued and printed)
 4    job C enqueues        [B, C]
 5    job D enqueues        [B, C, D]
 6    printer takes B        [C, D]
...
service order: A, B, C, D  - arrival order, always
```

- C arrived during printing and still waits behind B - no jumping the line.
- Had this been a stack, the service order would be D, C, B - the newest first, chaos for a printer.
- If arrivals outpace service, the line simply grows (D waits longest); that growth is the buffer's job.

**Solved example - reading a scheduling trace:** worked slowly, step by step.

1. Question: processes P1, P2, P3 enqueue in that order. Each takes 2 time units to run, one at a time, and no new processes arrive. In what order do they finish, and who waits longest before starting?
2. The queue serves arrival order: P1 runs first (time 0-2), P2 second (2-4), P3 third (4-6).
3. P1 starts immediately (wait 0), P2 waits 2 units, P3 waits 4 units.
4. Final answer: completion order P1, P2, P3 (the arrival order); P3 waits longest (4 units). FIFO service makes the start order and the arrival order identical - the whole content of the question.

**GATE-level points:** what the exam does with this topic.

- Statement questions to recognise: level-order traversal uses a queue (true); DFS uses a stack (true); a keyboard buffer is a queue (true).
- Round-robin re-queues the running process at the REAR after its slice - a favourite descriptive question in the operating-systems overlap.
- Output-order questions: a queue's dequeue order equals its enqueue order; a stack's is reversed - one line decides many options.

**Common mistakes:** avoid these and half the wrong options die.

- Scheduling the most recent arrival first - that is stack behaviour; queues serve the oldest waiter.
- Mixing up the traversal tools: queue = level order/BFS (wide first), stack = DFS (deep first).
- Thinking a buffer prevents waiting - it only organises it; the jobs still wait in FIFO order.

> **Quick revision:** *Queue applications: scheduling (fair process order, round-robin re-queues at the rear), buffers (absorb bursts of keystrokes/print jobs), level-order traversal and BFS (wide-first exploration uses a queue; deep-first DFS uses a stack). Service order = arrival order, always.*

## Section 4.6 - Comparing the Three

The last lesson of the chapter assembles the cost table for the three structures and practises the real skill: given a scenario, choose the structure whose costs fit.

**What it means:** each structure makes some operations cheap by making others expensive. The array buys O(1) access at the price of O(n) middle insertion; the stack buys O(1) push/pop by forbidding access everywhere except the top; the queue buys O(1) enqueue/dequeue by allowing only front-out/rear-in.

**Why it is needed:** structure choice is the essence of this whole subject - and of many GATE questions. There is no best structure; there is only the best structure FOR a pattern of operations.

**How it works:** the cost table states the trade; the choice procedure reads a scenario, lists which operations dominate, and picks the structure that makes THOSE operations cheap.

| Operation | Array | Stack | Queue (circular) |
| --- | --- | --- | --- |
| Access by position | O(1) | only the top | only the front/rear |
| Insert at end | O(1) | O(1) push | O(1) enqueue |
| Insert at front | O(n) shift | - | O(1) enqueue |
| Insert in middle | O(n) shift | not allowed | not allowed |
| Delete at front | O(n) shift | not allowed | O(1) dequeue |
| Delete the newest | O(1) | O(1) pop | not allowed |
| Search (unsorted) | O(n) | O(n) walk | O(n) walk |

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Cost table** | the table of big-O costs of each operation on each structure - the decision tool. |
| **Structure choice** | picking the structure whose CHEAP operations match the scenario's FREQUENT operations. |
| **Trade-off** | every cheap operation is paid for by a restriction or by an expensive one; no structure is best at everything. |

**Simple example:** logic first - read the scenario, name the two dominant operations, then find their row in the cost table.

**Three scenarios, three choices:**

```text
Scenario 1: a program must jump instantly to the
           500th saved score.
  Dominant operation: access by position -> ARRAY (O(1)).

Scenario 2: an editor's undo feature.
  Dominant operations: add latest action, remove latest
           action (the newest must go first).
  -> STACK (push and pop, both O(1)).

Scenario 3: a shared printer receiving jobs from many
           computers.
  Dominant operations: jobs join, jobs served in arrival
           order.
  -> QUEUE (enqueue and dequeue, both O(1)).
```

**Solved example - choose the structure (exam form):** worked slowly, step by step.

1. Question: which structure fits 'a system where the item that arrived FIRST must be removed first, and the newest item must NOT be reachable'?
2. List the demands: remove-first = the oldest item leaves; newest not reachable = no top access.
3. A stack fails immediately: its removal (pop) takes the NEWEST item.
4. An array could do it (index 0 in, index 0 out) but costs O(n) shifts per front removal - legal, not cheap.
5. A queue matches exactly: dequeue removes the front (oldest), and nothing but that end is reachable.
6. Final answer: the queue. The method - list the demanded operations, scan the cost table's columns - decides every version of this question.

**GATE-level points:** what the exam does with this topic.

- The cost table above, known cold, answers both direct comparison questions and scenario-picking questions.
- 'Which structure makes X cheapest / most expensive?' - read off the table; the classic pairs are array access O(1) versus array middle-insert O(n).
- Note what the table hides: the stack and queue here are ARRAY implementations; Chapter 5 re-does this table with linked lists, where middle insertion flips the trade.

**Common mistakes:** avoid these and half the wrong options die.

- Hunting for the 'best' structure in general - the answer is always 'best for WHICH operations'; that is the structure-choice question.
- Reading the array column as all-O(n) because traversal is O(n) - access is O(1); only whole-collection operations are O(n).
- Forgetting that the stack and queue restrictions are what make their operations cheap - removing the restriction removes the guarantee.

> **Quick revision:** *Cost table: array - access O(1), middle insert/delete O(n) shifts; stack - push/pop/peek O(1), top only; queue - enqueue/dequeue O(1), ends only. Structure choice = match the scenario's frequent operations to the structure's cheap operations. Every structure is a trade-off; the exam question is always 'cheap for what?'.*

## Chapter 4 Summary and Revision

The chapter in one place: definitions collected from all six lessons, the formulas that decide stack and queue questions, the core concepts, the common mistakes, the GATE notes, and ten practice questions of mixed difficulty. Full step-by-step solutions follow in the next project step.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Traversal** | visiting every element of a structure once, usually in order. |
| **Linear search** | checking elements one by one until the target is found or the end is reached; works on unsorted data. |
| **Shift** | moving a block of elements one position over to make or close a gap in an array. |
| **Shift cost** | inserting or deleting in the middle moves about n/2 elements on average - the O(n) price arrays pay for O(1) access. |
| **Row-major storage** | C stores a 2D array one full row after another in memory; element [i][j] sits at base + (i * cols + j) * element_size. |
| **Baseline structure** | the plain array, against which the costs of all other structures are measured. |
| **Stack** | a structure where items enter and leave at the same end, the top. |
| **LIFO** | Last In, First Out - the defining behaviour of a stack. |
| **Top** | the only accessible position; in an array implementation, the index of the newest item. |
| **push(x)** | put x on the top; error if full (overflow). |
| **pop()** | remove and return the top item; error if empty (underflow). |
| **peek() / top()** | read the top item without removing it. |
| **Overflow** | pushing onto a full array stack - the memory set aside is used up. |
| **Underflow** | popping an empty stack - there is no top to take. |
| **Infix** | the usual writing order: operator between operands, e.g. A + B; needs brackets and precedence rules. |
| **Postfix (Reverse Polish)** | operator AFTER its operands: A B +; needs no brackets and no precedence. |
| **Prefix (Polish)** | operator BEFORE its operands: + A B; the third notation, less used but asked in comparisons. |
| **Operand** | a value the operator works on; in A + B both A and B are operands. |
| **Operator** | the symbol doing the work: + - * / % and friends. |
| **Evaluation stack** | the number stack on which postfix evaluation runs. |
| **Bracket matching** | using a stack to check that every closing bracket matches the most recent still-open bracket of the same kind. |
| **Queue** | a structure with two ends: enter at the rear, leave from the front. |
| **FIFO** | First In, First Out - the defining behaviour of a queue. |
| **Front** | the leaving end; the next item to be served sits there. |
| **Rear (tail)** | the entering end; new items join here. |
| **enqueue(x)** | add x at the rear; error if the queue is full (overflow). |
| **dequeue()** | remove and return the front item; error if empty (underflow). |
| **Circular queue** | an array queue whose indexes wrap around with modulo, reusing freed boxes. |
| **Wrap-around** | the moment (rear + 1) % n returns to 0 - the index walks off the end and re-enters at the start. |
| **(rear + 1) % n** | the circular movement rule: advance one box, and the % n bends the path back to 0. |
| **Scheduling** | deciding which waiting process runs next; a queue keeps the choice fair by arrival order. |
| **Round-robin scheduling** | each process runs for a fixed slice, then re-joins the rear of the queue - the queue in a circle. |
| **Buffer** | a queue that temporarily holds items arriving faster than they can be processed (keyboard buffer, print spool). |
| **Burst** | a short flood of arrivals that a buffer absorbs so no arrival is lost. |
| **Level-order traversal** | visiting a tree level by level (all of floor 1, then all of floor 2...) - done with a queue; the preview of the tree chapter. |
| **BFS (breadth-first search)** | graph exploration that visits neighbours first - also queue-driven; its stack counterpart DFS goes deep first. |
| **Cost table** | the table of big-O costs of each operation on each structure - the decision tool. |
| **Structure choice** | picking the structure whose CHEAP operations match the scenario's FREQUENT operations. |
| **Trade-off** | every cheap operation is paid for by a restriction or by an expensive one; no structure is best at everything. |
| **Data structure** | a way of organising data so that the operations a program needs are cheap - the subject of Part B onward. |
| **Linear structure** | a structure whose items sit in a sequence: array, stack, queue, linked list. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Stack: push, pop, peek all work on the top only, all O(1)** | Last in, first out; empty when top = -1, full when top = size - 1. |
| **Push: a[++top] = x; Pop: a[top--]** | update the index first on the way in, last on the way out. |
| **Queue: enter at the rear, leave from the front; circular: front = (front + 1) % n and rear = (rear + 1) % n** | the modulo wraps the index back to 0 - the circular movement. |
| **Circular queue with one-slot-empty scheme: full when (rear + 1) % n == front; empty when front == rear** | one box is sacrificed so full and empty differ. |
| **Postfix evaluation: scan left to right; push numbers; on an operator pop two (right first), apply, push; one value remains** | no brackets, no precedence - the order encodes everything. |
| **Infix to postfix: operators wait on the stack until a lower-precedence operator, a closing bracket, or the end** | the stack keeps the waiting operators ordered by precedence. |
| **Array insert or delete in the middle shifts about n/2 elements on average** | O(n) - the price arrays pay for instant access. |
| **Insert at index i shifts n - i elements (delete shifts n - i - 1)** | front insert is the worst: n shifts; end insert is free. |
| **Row-major: address of a[i][j] = base + (i * cols + j) * element_size** | 2D arrays are stored row after row. |

### Important concepts

- An array is the baseline structure: O(1) access by index, O(n) search, O(n) insert/delete by shifting.
- A stack restricts access to one end; the restriction gives LIFO, and all three operations are O(1).
- Reversal by popping: the pop order of a sequence is the reverse of its push order.
- Postfix needs no brackets and no precedence; evaluation and conversion are single left-to-right scans with a stack.
- Bracket matching, expression evaluation and function calls are all the same LIFO pattern.
- A queue is the fair structure: first in, first out; array queues become circular to reuse freed boxes.
- The modulo step (rear + 1) % n is what makes the queue circular - it wraps the index back to 0.
- Structure choice is cost choice: undo/calls/brackets -> stack; waiting lines/buffers/level order -> queue; random access -> array.

### Common mistakes

- Shifting from the wrong end when inserting - starting at index i overwrites values before they are copied; always start from the far end.
- Forgetting that deletion shifts LEFT while insertion shifts RIGHT.
- Mixing up rows and columns in row-major: [i][j] skips i FULL rows plus j boxes inside the row - the column count, not the row count, is the multiplier of i.
- Believing array access is O(n) because the loop over all n items is O(n) - one access is O(1); only the full traversal is O(n).
- Starting top at 0 instead of -1 - the stack then looks full of one phantom item.
- Popping before checking empty - underflow is an error, not a returned value.
- Reading a pop question as FIFO - the first pushed item comes out LAST; the reversal surprises nobody who writes the states down.
- Believing peek removes the item - it only reads; only pop removes.
- Scanning postfix right to left - postfix is evaluated strictly LEFT to right.
- Popping the left operand first for subtraction or division - the right operand is on top; pop it first.
- Forgetting that at the end of evaluation the stack must hold exactly one value.
- In conversion, popping the stack before comparing precedence - the waiting rule decides WHO leaves.
- Letting the queue grow only to the right - the plain array queue wastes every freed box; the modulo movement is what makes it circular.
- Swapping the roles: entering at the FRONT and leaving from the rear turns a queue into... a queue served backwards - items enter at the rear and leave at the front, always.
- Computing wraps 'by eye' - (5 + 1) % 6 is 0, not 6; always apply the modulo.
- Confusing overflow (enqueue onto full) with underflow (dequeue from empty).
- Scheduling the most recent arrival first - that is stack behaviour; queues serve the oldest waiter.
- Mixing up the traversal tools: queue = level order/BFS (wide first), stack = DFS (deep first).
- Thinking a buffer prevents waiting - it only organises it; the jobs still wait in FIFO order.
- Hunting for the 'best' structure in general - the answer is always 'best for WHICH operations'; that is the structure-choice question.
- Reading the array column as all-O(n) because traversal is O(n) - access is O(1); only whole-collection operations are O(n).
- Forgetting that the stack and queue restrictions are what make their operations cheap - removing the restriction removes the guarantee.
- Answering stack or queue questions 'in the head' - both are state machines; writing the contents after every operation makes them trivial.

### GATE examination notes

- Three question families dominate this chapter: operation traces (push/pop/peek, enqueue/dequeue), postfix arithmetic, and circular queue index arithmetic with the modulo.
- Circular queue numericals are pure (x + 1) % n drills - always recompute, never 'see' the wrap.
- Cost comparison questions (array vs stack vs queue operations) are statement-based; know the cost table of Section 4.6 cold.
- Level-order traversal (tree chapter) uses a queue and DFS uses a stack - the exam states this as a fact to recognise, and it previews Part D.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) Starting empty, the operations are push(1), push(2), pop(), push(3), peek(). What does the final peek return?

- (A) 1
- (B) 2
- (C) 3
- (D) underflow

**Q2.** (E) Items 10, 20, 30 are pushed in that order onto an empty stack, then all are popped. In what order do they come out?

- (A) 10, 20, 30
- (B) 30, 20, 10
- (C) 20, 10, 30
- (D) 10, 30, 20

**Q3.** (M) Evaluate the postfix expression 2 3 4 * +.

- (A) 14
- (B) 24
- (C) 20
- (D) 9

**Q4.** (M) The infix expression A + B * C converts to which postfix form?

- (A) A B + C *
- (B) A B C * +
- (C) A B C + *
- (D) * + A B C

**Q5.** (M) In a circular queue of size n = 5, rear is at index 4. After one enqueue, what is rear?

- (A) 5
- (B) 4
- (C) 0
- (D) 1

**Q6.** (M) How many elements must shift to insert a new item at the FRONT of an array holding 6 items?

- (A) 0
- (B) 1
- (C) 5
- (D) 6

**Q7.** (H) Evaluate the postfix expression 5 1 2 + 4 * + 3 -.

- (A) 14
- (B) 12
- (C) 17
- (D) 25

**Q8.** (M) An array stack starts with top = -1. After 3 pushes and 1 pop, what is the value of top?

- (A) 1
- (B) 2
- (C) 3
- (D) 0

**Q9.** (E) Customers A, B, C arrive in that order at a single queue and are served one by one. Who is served first?

- (A) A
- (B) C
- (C) B
- (D) unpredictable

**Q10.** (H) An int array a[3][4] (4 columns) starts at address 1000. What is the address of a[2][3]?

- (A) 1040
- (B) 1044
- (C) 1048
- (D) 1036

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **C** | pop removes 2; the stack then holds 1 and 3, with 3 on top. |
| 2 | **B** | LIFO: the pops reverse the push order. |
| 3 | **A** | 3*4 = 12, then 2 + 12 = 14. |
| 4 | **B** | * has higher precedence, so B C * forms first, then A + that. |
| 5 | **C** | (4 + 1) % 5 = 0 - the index wraps around. |
| 6 | **D** | all 6 elements move one box right; front insertion is the worst case. |
| 7 | **A** | (1+2)*4 = 12; 5 + 12 = 17; 17 - 3 = 14. |
| 8 | **A** | 3 pushes take top to 2; the pop brings it back to 1. |
| 9 | **A** | a queue is FIFO: first in, first out. |
| 10 | **B** | skip 2 full rows (8 ints) + 3 = 11 ints: 1000 + 11 * 4 = 1044. |

</details>
