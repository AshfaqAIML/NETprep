# Part B Closing Practice Set - Linear Data Structures

*Linear Data Structures - Mixed Operation Tracing*

Part B built the linear world: arrays as the fixed line (Chapter 4), stacks and queues as its two disciplines, and linked lists as the line that grows (Chapter 5). This closing set drills operation tracing: a structure starts in a given state, a sequence of operations arrives, and the question asks what the state becomes - or which pointer moved.

The questions follow the chapter-end format: multiple choice with exactly one correct option, difficulty marked as (E) easy, (M) moderate or (H) hard. Where a picture helps (a stack trace, a cycle), the question carries it; everything else is traceable on paper in a few lines.

## How to use this set

- Work on paper, in one sitting, closed book - about 60 minutes for all 25 questions (roughly two and a half minutes each).
- Mark yourself GATE-style: +1 per correct answer, -1/3 per wrong answer, 0 for unattempted.
- Trace every operation: draw the stack/queue/list after EACH step. Memory of the final answer is not a method; the drawn trace is.
- Attempt every question before opening the answer key; the -1/3 penalty trains against guessing.
- After marking, read the one-line reason for EVERY question: each names the rule (LIFO, FIFO, pointer order) that decided the answer.
- Use the topic column of the key to find your weak chapter, then return to that chapter's Quick revision boxes and solved examples before retrying.

## The Twenty-Five Questions

Topics are deliberately interleaved: stacks, queues and arrays on one side, linked lists on the other. Difficulty markers: (E) easy, (M) moderate, (H) hard. Exactly one option is correct.

**Q1.** (E) *Ch 4 - Arrays, Stacks and Queues*

A stack starts empty. The operations arrive: push(1), push(2), push(3), pop(), pop(). What is on top afterwards?

```text
push(1) -> [1]
push(2) -> [1, 2]
push(3) -> [1, 2, 3]
pop()   -> [1, 2]        (3 leaves)
pop()   -> [1]           (2 leaves)
```

- (A) 2
- (B) 3
- (C) 1
- (D) the stack is empty

<details><summary><b>Answer</b></summary>

**C** — LIFO: the two pops remove 3 then 2; only 1 survives on top.

</details>

**Q2.** (E) *Ch 5 - Linked Lists*

The list 10 -> 20 -> 30 gets 5 inserted at the FRONT (the new node 5 becomes the head). How many pointer assignments does the insertion need?

- (A) 2
- (B) 1
- (C) 3
- (D) it must traverse the whole list first

<details><summary><b>Answer</b></summary>

**A** — new->next = head; head = new - two assignments, no traversal.

</details>

**Q3.** (M) *Ch 4 - Arrays, Stacks and Queues*

The postfix expression 5 2 3 * + is evaluated with a stack. What is the result?

- (A) 10
- (B) 11
- (C) 25
- (D) 30

<details><summary><b>Answer</b></summary>

**B** — 2 * 3 = 6 first, then 5 + 6 = 11.

</details>

**Q4.** (M) *Ch 5 - Linked Lists*

The value 40 is appended at the END of the singly linked list 10 -> 20 -> 30 (only the head pointer is known). How many existing nodes must be visited?

- (A) 0
- (B) 1
- (C) 4
- (D) 3

<details><summary><b>Answer</b></summary>

**D** — the walk must reach the last node: 10, 20, 30 - three visits.

</details>

**Q5.** (H) *Ch 4 - Arrays, Stacks and Queues*

The infix expression A + B * C is converted to postfix (operator precedence respected). What is the postfix form?

- (A) ABC*+
- (B) AB+C*
- (C) A+BC*
- (D) ABC+*

<details><summary><b>Answer</b></summary>

**A** — * binds tighter: B*C comes first, so A (B C *) + = ABC*+.

</details>

**Q6.** (E) *Ch 5 - Linked Lists*

A node of a DOUBLY linked list holds its data plus how many link fields?

- (A) 1
- (B) 3
- (C) 2
- (D) 0

<details><summary><b>Answer</b></summary>

**C** — two: prev and next - the price of walking both ways.

</details>

**Q7.** (E) *Ch 4 - Arrays, Stacks and Queues*

A queue starts empty. The operations arrive: enqueue(1), enqueue(2), enqueue(3), dequeue(), dequeue(). What is at the front afterwards?

- (A) 1
- (B) 3
- (C) 2
- (D) the queue is empty

<details><summary><b>Answer</b></summary>

**B** — FIFO: 1 and 2 left in arrival order; 3 is now the front.

</details>

**Q8.** (H) *Ch 5 - Linked Lists*

Given ONLY a pointer to a node (not the head), the O(1) deletion trick - copy the next node's data and unlink the next - fails when the node is...

- (A) the first node
- (B) a middle node
- (C) the head node
- (D) the last node

<details><summary><b>Answer</b></summary>

**D** — the last node has NO next to copy from - the trick dies there.

</details>

**Q9.** (M) *Ch 4 - Arrays, Stacks and Queues*

A bracket checker (using a stack) reads the string ([)]. What verdict does it reach?

- (A) accepted
- (B) rejected when '(' is popped
- (C) rejected when ')' arrives
- (D) rejected when ']' arrives

<details><summary><b>Answer</b></summary>

**C** — at ')' the top is '[': the expected '(' is missing - mismatch, rejected.

</details>

**Q10.** (M) *Ch 5 - Linked Lists*

In the singly linked list 10 -> 20 -> 30, the node 20 is deleted (the walker holds prev = 10, cur = 20). Which pointer actually changes?

- (A) 10's next is set to 30
- (B) 20's next is set to 30
- (C) 30's next is set to 10
- (D) head is reset to 20

<details><summary><b>Answer</b></summary>

**A** — bypass: prev->next = cur->next - 10 jumps over 20 to 30.

</details>

**Q11.** (H) *Ch 4 - Arrays, Stacks and Queues*

A circular array queue of capacity 5 holds 4 items with front = 0 and rear = 4. What does the NEXT enqueue find?

- (A) free space at index 5
- (B) full: (4 + 1) % 5 == front = 0
- (C) it overwrites the front item
- (D) it doubles the array

<details><summary><b>Answer</b></summary>

**B** — (rear + 1) % n == front is the full signal - index 0 is the front, not free space.

</details>

**Q12.** (M) *Ch 5 - Linked Lists*

Which loop correctly prints every value of a singly linked list (cur starts at head)?

- (A) while (cur->data != 0) - stops early if data 0 exists
- (B) for (i = 0; i < n; i++) - needs the node count n first
- (C) while (cur->next != NULL) - misses the last node
- (D) while (cur != NULL) - visits every node once

<details><summary><b>Answer</b></summary>

**D** — cur != NULL is exactly 'a node exists here' - every node, including the last.

</details>

**Q13.** (M) *Ch 4 - Arrays, Stacks and Queues*

Linear search looks for 9 in the array [7, 3, 9, 1, 5]. How many element comparisons happen until the search stops?

- (A) 2
- (B) 1
- (C) 3
- (D) 4

<details><summary><b>Answer</b></summary>

**C** — 7 no (1), 3 no (2), 9 hit (3) - the third comparison finds it.

</details>

**Q14.** (H) *Ch 5 - Linked Lists*

The list 1 -> 2 -> 3 is reversed into 3 -> 2 -> 1. After the reversal, the ORIGINAL head node (holding 1) points to...

- (A) NULL
- (B) 2
- (C) 3
- (D) itself

<details><summary><b>Answer</b></summary>

**A** — the first node becomes the last: last->next is NULL.

</details>

**Q15.** (H) *Ch 4 - Arrays, Stacks and Queues*

The 2-D array int a[3][4] starts at address 1000 (4-byte ints, row-major). What is the address of a[1][2]?

- (A) 1020
- (B) 1040
- (C) 1008
- (D) 1024

<details><summary><b>Answer</b></summary>

**D** — offset = (1 * 4 + 2) ints = 6 ints = 24 bytes: 1000 + 24 = 1024.

</details>

**Q16.** (M) *Ch 5 - Linked Lists*

From the list 10 -> 20 -> 30 -> 40, the node 30 is deleted. The resulting list is...

- (A) 10 -> 20
- (B) 10 -> 20 -> 40
- (C) 20 -> 40
- (D) 10 -> 20 -> 30

<details><summary><b>Answer</b></summary>

**B** — 20's next bypasses 30 straight to 40.

</details>

**Q17.** (M) *Ch 4 - Arrays, Stacks and Queues*

The numbers 1, 2, 3 arrive into a stack S and, separately, into a queue Q. One pop() from S and one dequeue() from Q return...

- (A) 3 from S, 1 from Q
- (B) 1 from S, 3 from Q
- (C) 3 from both
- (D) 1 from both

<details><summary><b>Answer</b></summary>

**A** — LIFO serves the newest (3); FIFO serves the oldest (1).

</details>

**Q18.** (H) *Ch 5 - Linked Lists*

Floyd's cycle detection sends a slow pointer (1 step) and a fast pointer (2 steps) around a list that HAS a cycle. What is guaranteed?

- (A) the fast pointer reaches the end and stops
- (B) they meet exactly at the cycle's first node
- (C) they meet at some node inside the cycle
- (D) they never meet

<details><summary><b>Answer</b></summary>

**C** — inside the cycle the gap shrinks by 1 each round - a meeting is forced, but not necessarily at the entry.

</details>

**Q19.** (H) *Ch 4 - Arrays, Stacks and Queues*

The infix expression (A + B) * C is converted to postfix. What is the postfix form?

- (A) ABC+*
- (B) AB+C*
- (C) A+BC*
- (D) ABC*+

<details><summary><b>Answer</b></summary>

**B** — the brackets force A + B first: AB+, then the * with C: AB+C*.

</details>

**Q20.** (E) *Ch 5 - Linked Lists*

Every node of a singly linked list stores its data and...

- (A) its position index
- (B) the head's address
- (C) the count of nodes behind it
- (D) one pointer, to the next node

<details><summary><b>Answer</b></summary>

**D** — data + next: the chain's single link per node.

</details>

**Q21.** (M) *Ch 4 - Arrays, Stacks and Queues*

pop() is called on an empty stack. The honest result is...

- (A) an underflow error
- (B) it returns 0
- (C) it returns garbage silently
- (D) it waits for the next push

<details><summary><b>Answer</b></summary>

**A** — removing from an empty structure is underflow - an error, not a value.

</details>

**Q22.** (H) *Ch 5 - Linked Lists*

The value 20 is inserted between 15 and 25 in the list ... 15 -> 25 ... (both neighbours known). Which pair of assignments does it correctly?

- (A) 15->next = 20; then 20->next = 15->next
- (B) 15->next = 20->next; then 20->next = 15
- (C) 20->next = 15->next; then 15->next = 20
- (D) 20->next = 15; then 15->next = 20

<details><summary><b>Answer</b></summary>

**C** — copy before overwriting: 20->next = 15->next (= 25), THEN 15->next = 20. Option A self-loops 20 to 20.

</details>

**Q23.** (H) *Ch 4 - Arrays, Stacks and Queues*

The infix expression A - B + C is converted to postfix (equal precedence, left to right). What is the postfix form?

- (A) ABC+-
- (B) AB-C+
- (C) AB+C-
- (D) ACB-+

<details><summary><b>Answer</b></summary>

**B** — left associativity groups (A - B) + C: AB- then C then +: AB-C+.

</details>

**Q24.** (H) *Ch 5 - Linked Lists*

The list below has a cycle. At which node does the cycle START (the entry node)?

```text
10 -> 20 -> 30 -> 40
      ^          |
      +----------+
```

- (A) 10
- (B) 30
- (C) 40
- (D) 20

<details><summary><b>Answer</b></summary>

**D** — 40 points back to 20, so the loop runs 20 -> 30 -> 40 -> 20...: entry 20.

</details>

**Q25.** (M) *Ch 5 - Linked Lists*

An array and a singly linked list each hold n items. Which operation is O(1) in the linked list but NOT in the array?

- (A) insert a new item at the front
- (B) access the i-th item
- (C) update the i-th item
- (D) reach the last item

<details><summary><b>Answer</b></summary>

**A** — front insertion is two pointer assignments in a list; an array must shift all n items.

</details>

## Answer Key and Self-Assessment

Answers are hidden under each question above — click **Answer** to reveal. Score yourself below.

| Score | Verdict |
| --- | --- |
| 22 - 25 | The linear structures are traced fluently. Move to the full step-by-step solutions (the next project step) to polish speed and model reasoning. |
| 16 - 21 | Solid command. Note the topics of your wrong answers, redo those chapters' solved examples on paper, then retry the set. |
| 10 - 15 | The traces are half-formed. Re-read each flagged chapter's Quick revision boxes first, then redo its solved examples before retrying. |
| Below 10 | Return to Chapters 4 and 5 from the start: draw every operation by hand until the pointer moves are automatic. |
