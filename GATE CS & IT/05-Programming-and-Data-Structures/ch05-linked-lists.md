# Chapter 5 - Linked Lists - Structures that Grow

> Subject: Programming and Data Structures (Section 4)
> Place in the textbook: Part B, Unit B1 - Linear Data Structures
> Follows: the approved chapter structure (Step 3)
> Prepared: 15 December 2026

Arrays pay for instant access with expensive insertion (Section 4.1: O(n) shifts). The linked list pays for cheap insertion with slow access - and grows one box at a time, never needing to know its size in advance. This chapter is where the pointers of Chapter 3 finally become a data structure.

How this chapter works: seven lessons, each with defined terms, simple code, expected output and solved examples. Every single idea here is drawn as boxes and arrows - if you can draw the picture, you can answer the question; if you cannot, no amount of code reading will save you. This is the most drawing-heavy chapter of the subject.

Prerequisites: Chapter 3 in working order, especially struct pointers and -> (Section 3.6), and malloc/free (3.7). Every operation below is a small pointer exercise from that chapter, done in a fixed order.

## Section 5.1 - The Node Idea

One small struct plus one pointer creates the whole family of list structures. This lesson builds the node, the head, and the empty list - the three words that the next six lessons use constantly.

**What it means:** a node is a box holding some data plus a pointer named next that stores the ADDRESS of the next node. A linked list is a chain of such boxes; a pointer called head holds the address of the first box. The last node's next is NULL - the chain's end mark.

**Why it is needed:** an array's boxes must sit side by side, so inserting in the middle means physically shifting neighbours. Nodes live anywhere in memory - to insert a new node, only pointers change, nothing moves. That freedom is why lists can grow one node at a time.

**How it works:** the node is the self-referencing struct of Section 3.6: struct node { int data; struct node *next; }. The head pointer is NOT a node - it is a box holding the first node's address. If the list is empty, head holds NULL.

**The list picture (draw this for every question):**

```text
head
 |
 v
+--------+      +--------+      +--------+
| 10 | --+-->   | 20 | --+-->   | 30 | --+--> NULL
+--------+      +--------+      +--------+
 node 1          node 2          node 3

head          = address of node 1
head->data    = 10          (first node's data)
head->next    = address of node 2
head->next->data = 20

empty list:  head == NULL     (no boxes at all)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Node** | one box of the list: a data field plus a next pointer. |
| **Data field** | the value the node carries (int data above). |
| **Next pointer** | the address of the following node; NULL in the last node. |
| **Head** | the pointer to the first node; the list's only entry door. |
| **NULL list (empty list)** | a list with no nodes: head == NULL. |
| **Chain** | the whole sequence of nodes reached by following next from the head. |
| **Traversal** | walking the chain from head to NULL, one ->next at a time. |

**Simple example:** logic first - build three nodes by hand with malloc, link them, then walk the chain with while (p != NULL): print, step, repeat until NULL.

**Code:**

```text
#include <stdio.h>
#include <stdlib.h>
struct node { int data; struct node *next; };

int main() {
    struct node *head = NULL, *p;

    head = malloc(sizeof(struct node));       /* node 1 */
    head->data = 10;
    head->next = malloc(sizeof(struct node)); /* node 2 */
    head->next->data = 20;
    head->next->next = malloc(sizeof(struct node));
    head->next->next->data = 30;              /* node 3 */
    head->next->next->next = NULL;            /* end mark */

    p = head;                    /* start walking at the head */
    while (p != NULL) {          /* stop AT the NULL            */
        printf("%d ", p->data);  /* visit this node            */
        p = p->next;             /* step to the next           */
    }
    return 0;
}
```

**Output:**

```text
10 20 30
```

- The walk visits every node exactly once - O(n) for n nodes, and n is also the only way to learn the length (no length field exists).
- p = p->next is the entire mechanism of this chapter: it moves the walker one node forward.
- Building by hand like this is only for teaching - real code inserts at the head or after a node (next lesson).

**Solved example - reading -> chains, step by step:** worked slowly, step by step.

1. Question: with the 3-node list above (10, 20, 30), what are head->next->data and head->next->next->next?
2. head is node 1. head->next is node 2's address, so head->next->data = 20.
3. head->next->next is node 3's address; one more ->next gives node 3's next, which is NULL.
4. Final answer: 20 and NULL. Reading a chain is always left to right: each -> follows one arrow; count the arrows to know which node you reach.

**GATE-level points:** what the exam does with this topic.

- Empty-list condition: head == NULL - asked as a one-mark true/false more often than it should be.
- Long chains like head->next->next->data appear in output questions: count the arrows to locate the node, then read its data.
- Traversal cost O(n) with no random access: reaching the 500th node needs 500 steps - the list's standing weakness against arrays.

**Common mistakes:** avoid these and half the wrong options die.

- Testing while (p->next != NULL) in the walk - it stops ONE node early (the loop ends while standing on the last node, whose data is never printed).
- Confusing head with the first node: head HOLDS an address; *head / head->data is the node itself.
- Losing head - if head is overwritten before its value is saved, the whole chain becomes unreachable (and unfreeable).

> **Quick revision:** *Node = data + next pointer; list = chain of nodes; head = address of first node; last node's next = NULL; empty list: head == NULL. Walk with p = head; while (p != NULL) { ...; p = p->next; }. Count arrows to read chains like head->next->next->data.*

## Section 5.2 - Singly Linked Lists

Now the list as a working structure: the four everyday operations - insert at the front, insert after a node, delete a node, and traverse with a count. Each is a short sequence of pointer moves whose ORDER is everything.

**What it means:** a singly linked list is the chain of Section 5.1 with one-way arrows only. Insertion links a new node in by changing one or two pointers; deletion unlinks a node and frees it. No element ever moves - only arrows change.

**Why it is needed:** inserting at the front of an array costs O(n) shifts (Section 4.6); inserting at the front of a list costs two pointer assignments - O(1), forever, at any size. When a program's hot operation is 'add and remove at the ends', the list wins.

**How it works:** the two insert orders to memorise. Insert at front: newNode->next = head; head = newNode - save the old head FIRST. Insert after node p: newNode->next = p->next; p->next = newNode - point the newcomer at p's old successor before redirecting p. Delete needs the PREVIOUS node: prev->next = cur->next; free(cur).

**Insert at the front (the order is the whole lesson):**

```text
struct node *newNode = malloc(sizeof(struct node));
newNode->data = 15;

newNode->next = head;    /* 1. new node points at the OLD first */
head = newNode;          /* 2. head points at the new node     */

/* WRONG order: head = newNode; newNode->next = head;
   - the head was overwritten before being saved:
     the whole old list is now UNREACHABLE.            */
```

**Insert after node p  /  delete node cur:**

```text
/* insert newNode after p */
newNode->next = p->next;   /* 1. adopt p's successor  */
p->next = newNode;         /* 2. p adopts newNode      */

/* delete cur, where prev is the node before cur */
prev->next = cur->next;    /* 1. unlink cur           */
free(cur);                 /* 2. return the memory    */
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Singly linked list** | a chain of nodes with next pointers only (no way back). |
| **Insert at front** | the O(1) operation: link the new node before the current head. |
| **Insert after** | link a new node behind a given node p; also O(1) once p is held. |
| **Delete** | unlink a node (prev->next = cur->next) and free it. |
| **Traverse** | the head-to-NULL walk of Section 5.1. |
| **Count** | a traversal that increments a counter per node; the only way to measure a list. |
| **Previous pointer (prev)** | during a delete walk, the pointer holding the node BEFORE the current one - deletions need it. |

**Simple example:** logic first - insert 5, then 10, then 15, each at the FRONT; each new node becomes the head, so the print order is the reverse of the insertion order.

**Code:**

```text
#include <stdio.h>
#include <stdlib.h>
struct node { int data; struct node *next; };

struct node *insertFront(struct node *head, int x) {
    struct node *n = malloc(sizeof(struct node));
    n->data = x;
    n->next = head;      /* old head first */
    return n;             /* the new head  */
}
int main() {
    struct node *head = NULL, *p;
    head = insertFront(head, 5);
    head = insertFront(head, 10);
    head = insertFront(head, 15);
    for (p = head; p != NULL; p = p->next)
        printf("%d ", p->data);
    return 0;
}
```

**Output:**

```text
15 10 5
```

- The list prints 15 10 5 - the reverse of 5, 10, 15 - because every new node jumped the queue to the front.
- Each insertFront is a fixed 3-4 steps regardless of list length: O(1). No shifting, ever.
- The function returns the new head because C has no reference passing - the caller's head must be updated (pass by value, Section 2.1).

**Solved example - insert-after trace:** worked slowly, step by step.

1. Question: the list is 10 -> 20 -> 30 and p points at the node holding 20. After insertAfter(p, 99), what does the traversal print?
2. Draw before: 10 -> 20 -> 30, with p standing on 20.
3. newNode->next = p->next: 99's next becomes 30.
4. p->next = newNode: 20's next becomes 99.
5. The chain is now 10 -> 20 -> 99 -> 30. Final answer: 10 20 99 30.
6. Swap the two lines' order and 99->next would point at 99 itself, losing 30 - the same order rule as front insertion.

**Solved example - delete trace, including the head case:** worked slowly, step by step.

1. Question: the list is 10 -> 20 -> 30. Delete the node holding 20, then delete the head node. What remains?
2. Delete 20: the walk finds prev = the 10-node, cur = the 20-node. prev->next = cur->next links 10 directly to 30; free(cur) removes 20. List: 10 -> 30.
3. Delete the head: there is no prev - the head case is special: head = head->next, then free the old head. List: 30.
4. Final answer: 30 remains, the single node, with head pointing at it.
5. Both deletions are O(1) pointer work - but finding the node was a walk, O(n). The next lesson prices this exactly.

**GATE-level points:** what the exam does with this topic.

- The wrong-order insert (head overwritten before saving) is the single most-asked linked list bug - recognise it instantly.
- Insert-at-front O(1) versus array front-insert O(n) is the standing comparison (Section 5.7 prices it fully).
- Delete questions hide the head case: deleting the first node needs head = head->next, not prev->next.
- Traverse/count loops are the default output questions - trace them node by node on the drawing.

**Common mistakes:** avoid these and half the wrong options die.

- Assigning head = newNode before newNode->next = head - the entire old list is lost.
- Freeing cur before saving cur->next - the walk then reads freed memory (dangling, Section 3.8).
- Forgetting the head deletion has no prev - test it separately.
- Expecting insertFront to change the caller's head automatically - it cannot; the caller must use the returned head (or pass &head).

> **Quick revision:** *Insert front: n->next = head; head = n (save old head first) - O(1). Insert after p: n->next = p->next; p->next = n. Delete cur: prev->next = cur->next; free(cur); head deletion is the special case head = head->next. Traverse/count walks head to NULL. Only pointers change - no shifting, ever.*

## Section 5.3 - Pointer Surgery

Two techniques so standard they have names: in-place reversal (rewiring every arrow backwards) and the slow-and-fast pointer pair (finding the middle in one walk). Both are pure Chapter 3 pointer moves, done in a fixed choreography.

**What it means:** reversal walks the chain once, flipping each node's next to point backwards; it needs exactly three pointers: prev (already flipped), cur (being flipped now), next (saved forward position). Slow/fast sends two walkers round the chain together, the slow one hopping one node per step, the fast one two - when fast reaches the end, slow stands on the middle.

**Why it is needed:** reversal is a favourite exam trace because every step is visible; slow/fast finds middles (and detects loops, next lesson) in ONE pass without counting - the trick behind several GATE classics.

**How it works:** the reversal loop is four lines, and their order protects the chain: save cur->next BEFORE changing cur->next; then advance prev and cur. The middle-finder is two statements inside one walk: slow = slow->next; fast = fast->next->next.

**In-place reversal (the three-pointer walk):**

```text
struct node *prev = NULL, *cur = head, *next = NULL;
while (cur != NULL) {
    next = cur->next;    /* 1. SAVE where cur was going   */
    cur->next = prev;    /* 2. FLIP the arrow backwards  */
    prev = cur;          /* 3. advance prev              */
    cur = next;          /* 4. advance cur               */
}
head = prev;             /* old last node is the new head */
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Pointer surgery** | changing a structure by editing its pointers, not its data. |
| **In-place reversal** | rewiring the same nodes backwards - no new memory, no copying. |
| **prev / cur / next** | the three-pointer team: behind, current, ahead. Never fewer. |
| **Slow and fast pointers** | two walkers at different speeds in one walk: slow = slow->next, fast = fast->next->next. |
| **Middle node** | for n nodes, the ceiling position n/2 + 1 counted from the head; slow lands there when fast lands on the end. |

**Simple example:** logic first - reverse 10 -> 20 -> 30 with the four-line loop; the table shows all three pointers after every pass, and the picture shows the arrows flipping one per pass.

**Trace table for 10 -> 20 -> 30:**

```text
start:   prev=NULL  cur=10 -> 20 -> 30

pass 1:  next=20;  10->next=NULL (flip)
         prev=10  cur=20
         10 -> NULL      20 -> 30

pass 2:  next=30;  20->next=10 (flip)
         prev=20  cur=30
         30 -> 20 -> 10 -> NULL

pass 3:  next=NULL; 30->next=20 (flip)
         prev=30  cur=NULL   -> loop ends

head = prev = 30
final list: 30 -> 20 -> 10 -> NULL
```

**Solved example - what is the second node after reversal?:** worked slowly, step by step.

1. Question: the list 10 -> 20 -> 30 is reversed in place. What is head->next->data afterwards?
2. The final chain is 30 -> 20 -> 10 (from the trace table above).
3. head is the 30-node; head->next is the 20-node; its data is 20.
4. Final answer: 20. Reversal questions are solved by the final chain, never by watching values move - draw the end state first if you can.

**Solved example - slow and fast find the middle:** worked slowly, step by step.

1. Question: a 5-node list 1 -> 2 -> 3 -> 4 -> 5 is walked with slow = slow->next and fast = fast->next->next, both starting at the head. Which node does slow stand on when fast cannot advance?
2. Track both walkers: start slow = 1, fast = 1.
3. Step 1: slow = 2, fast = 3. Step 2: slow = 3, fast = 5 (the last node).
4. fast->next->next would go past the end: fast cannot advance, so the walk stops - slow stands on 3.
5. Final answer: the 3rd node, value 3 - the exact middle of 5 nodes. One walk, no counting pass; this is the standard middle-finder.

**GATE-level points:** what the exam does with this topic.

- Reversal traces (final list, or head->next->data after reversal) are near-annual - reproduce the four-line loop and its table exactly.
- The middle-node slow/fast result: odd n lands slow exactly on the middle; even n lands slow on the second of the two centres (for n = 4: slow ends on node 3).
- 'Save cur->next before flipping it' is both the exam answer and the reason the code needs exactly three pointers.

**Common mistakes:** avoid these and half the wrong options die.

- Changing cur->next before saving it into next - the rest of the chain is lost mid-surgery.
- Forgetting head = prev at the end - head still points at the old first node, now the LAST.
- Forgetting prev = NULL initially - the new last node's next would be garbage instead of NULL.
- Letting fast jump blind: fast = fast->next->next crashes when fast->next is NULL (even-length lists) - always check fast && fast->next before advancing.

> **Quick revision:** *Reversal: prev/cur/next; save next, flip cur->next to prev, advance both; end with head = prev. Slow/fast: slow one node, fast two per step; slow is on the middle when fast is stuck at the end. Both are one-pass, O(n), no extra memory - pure pointer surgery.*

## Section 5.4 - Loops in Lists

What if the last node's next is NOT NULL but points back at an earlier node? The chain becomes a circle with no end - a loop. Detecting one without getting stuck yourself is the job of Floyd's algorithm, one of the most famous named results in this subject.

**What it means:** a list has a cycle when following next from the head never reaches NULL - some node's next points back into the chain. From that node onward, the walk goes round forever.

**Why it is needed:** a plain traversal (while p != NULL) never ends on a cyclic list - the program hangs. Real programs create cycles by accident (two nodes pointing at each other); interviews and GATE both test the standard detector.

**How it works:** Floyd's tortoise and hare: send slow (1 step) and fast (2 steps) round together. If there is no cycle, fast reaches NULL and the walk ends. If there IS a cycle, the two runners are trapped inside it together - and inside a circle, a runner going twice as fast must lap the slower one: they MEET.

**Floyd's detection:**

```text
int hasCycle(struct node *head) {
    struct node *slow = head, *fast = head;
    while (fast != NULL && fast->next != NULL) {
        slow = slow->next;          /* tortoise: 1 step */
        fast = fast->next->next;    /* hare: 2 steps    */
        if (slow == fast)           /* same node?       */
            return 1;               /* cycle confirmed  */
    }
    return 0;   /* fast hit NULL: no cycle - the walk ended */
}
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Cycle (loop)** | a chain whose last node points back to an earlier node instead of NULL - no end reachable. |
| **Cyclic list** | a list containing a cycle; the tail before the cycle is followed by the circling part. |
| **Floyd's cycle detection** | slow-and-fast pointers; they meet if and only if the list has a cycle. |
| **Tortoise and hare** | the slow and fast pointers of Floyd's algorithm. |
| **Meeting point** | the node where slow == fast inside the cycle - proof a cycle exists (not the cycle's start). |

**Simple example:** logic first - on a list without a cycle, fast simply runs off the end; on a cyclic one, both runners enter the circle and the gap between them shrinks by one each step, so a meeting is forced.

**Trace on a cyclic list (cycle 2 -> 3 -> 4 -> back to 2):**

```text
list:  1 -> 2 -> 3 -> 4
              ^         |
              +---------+      (4 points back to 2)

start:  slow = 1, fast = 1
step 1: slow = 2, fast = 3
step 2: slow = 3, fast = 2   (fast lapped past slow!)
step 3: slow = 4, fast = 4   <- MEET at node 4: cycle found

why they must meet: inside the circle the gap changes by
+1 or -1 each step; it cannot jump over zero forever.
```

**Solved example - why no cycle means no meeting:** worked slowly, step by step.

1. Question: on the acyclic list 1 -> 2 -> 3 -> 4 -> NULL, why does Floyd's loop end without meeting?
2. Step 1: slow = 2, fast = 3. Step 2: slow = 3, fast = NULL (fast jumped 4 -> NULL).
3. The loop condition fast != NULL fails, so the while ends - return 0.
4. Final answer: fast reaches NULL first because nothing wraps it back; a meeting needs a closed circle to trap both runners. Acyclic means the walk is finite; finite means it ends at NULL.

**GATE-level points:** what the exam does with this topic.

- The Floyd statement is tested as true/false repeatedly: slow (1 step) and fast (2 steps) meet IF AND ONLY IF there is a cycle.
- The meeting point is proof of a cycle but NOT the cycle's start - finding the start is a further step (move one pointer to head, advance both by 1) and is asked in the Algorithms subject.
- Time cost: O(n) - the runners cross the whole list at most a constant number of laps; memory cost O(1) - two pointers only.
- A traversal that hangs (infinite loop) is the signature of a cycle in 'what is wrong with this code' questions.

**Common mistakes:** avoid these and half the wrong options die.

- Testing while (p != NULL) on a cyclic list - it never ends; that IS the bug.
- Believing fast catches slow exactly at the cycle's start - the meeting point can be anywhere in the circle.
- Moving fast without checking fast->next first - fast->next->next crashes when fast->next is NULL (the acyclic case).
- Confusing an intentional circular list (Section 5.6, by design) with an accidental cycle (a bug) - same shape, opposite meaning.

> **Quick revision:** *A cycle means no NULL is reachable; plain traversal hangs. Floyd: slow 1 step, fast 2 steps, both from head; they meet iff a cycle exists (gap shrinks inside the circle); fast hitting NULL proves no cycle. O(n) time, O(1) space. The meeting point proves the cycle, not its start.*

## Section 5.5 - Doubly Linked Lists

A singly linked list is a one-way street: to look backwards you must start over from the head. The doubly linked list adds a second pointer per node, and buys with it the two-way walk and the O(1) deletion that singly lists cannot offer.

**What it means:** each node of a doubly linked list (DLL) holds data, a next pointer forward AND a prev pointer backward. The chain can be walked in both directions: head to tail following next, tail to head following prev.

**Why it is needed:** two standing weaknesses of the singly list disappear: walking backwards (browsers' back button, undo history) and deleting a node you are ALREADY holding - in a DLL the node's own prev and next name both neighbours, so no walk to find the previous node is needed: O(1).

**How it works:** a DLL node is struct dnode { int data; struct dnode *prev, *next; }. Insertions and deletions update the pointers of BOTH neighbours - more assignments than a singly list, but no searching walks.

**A DLL of three nodes (draw arrows in both rows):**

```text
         head
          |
          v
NULL <- [10] <=> [20] <=> [30] -> NULL
 (prev)   |          |         |  (next)
          +--next--->+--next--->+
          +<--prev---+<--prev---+

head->next->data      = 20        (forward)
head->next->next->prev->data = 20 (a backward hop)
walking back from the last node:
30 -> 20 -> 10  using prev
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Doubly linked list (DLL)** | a list whose nodes carry both a next and a prev pointer. |
| **prev pointer** | the address of the previous node; NULL in the first node (there is nobody before it). |
| **Two-way walk** | traversing the chain forward (next) or backward (prev) from any starting point. |
| **Tail** | the last node; its next is NULL, and walking prev from it runs the list backwards. |
| **O(1) deletion with the node pointer** | holding the node is enough in a DLL: its prev and next give both neighbours, no walk needed. |

**Simple example:** logic first - build a small DLL, then run the backward walk from the tail to see the reversed order for free (no reversal surgery needed - the prev pointers already point the other way).

**Code (build + backward walk):**

```text
#include <stdio.h>
#include <stdlib.h>
struct dnode { int data; struct dnode *prev, *next; };

int main() {
    struct dnode *a, *b, *c, *p;
    a = malloc(sizeof(struct dnode));
    b = malloc(sizeof(struct dnode));
    c = malloc(sizeof(struct dnode));
    a->data = 10;  b->data = 20;  c->data = 30;
    a->prev = NULL; a->next = b;
    b->prev = a;    b->next = c;
    c->prev = b;    c->next = NULL;   /* c is the tail */

    p = c;                       /* start at the tail */
    while (p != NULL) {
        printf("%d ", p->data);
        p = p->prev;             /* walk BACKWARD */
    }
    return 0;
}
```

**Output:**

```text
30 20 10
```

- The same walk with p = p->next from the head prints 10 20 30 - direction is now a choice.
- No reversal algorithm ran anywhere: the prev chain already encodes the reverse order.
- The price is visible in the struct: two pointers per node (double the pointer overhead of a singly list).

**Solved example - O(1) middle deletion, pointer by pointer:** worked slowly, step by step.

1. Question: in the DLL 10 <=> 20 <=> 30, cur points at the 20-node. List every pointer assignment needed to delete cur, and how many there are.
2. cur->prev is the 10-node; cur->next is the 30-node. Both neighbours must be reconnected AROUND cur.
3. Assignment 1: cur->prev->next = cur->next - the 10-node now points forward at 30.
4. Assignment 2: cur->next->prev = cur->prev - the 30-node now points backward at 10.
5. free(cur). The chain is 10 <=> 30, and at no point did we walk from the head.
6. Final answer: 2 pointer assignments - O(1). In a singly list the same deletion first needs a walk to FIND the prev node: O(n).

**GATE-level points:** what the exam does with this topic.

- The headline DLL fact: delete is O(1) WHEN you already hold the node pointer; singly lists need the prev walk, O(n).
- Count-the-assignments questions: inserting into a DLL middle touches 4 pointers (new node's prev and next, and both neighbours); deleting touches 2.
- Overhead questions: 2 pointers per node versus 1 (singly) - a DLL costs about one extra pointer of memory per node.

**Common mistakes:** avoid these and half the wrong options die.

- Updating only one direction - a half-updated DLL has forward and backward walks disagreeing; every insertion must satisfy BOTH arrows.
- Dereferencing prev of the head or next of the tail - both are NULL; end-node updates need the special cases (new head, new tail).
- Forgetting the end cases in insertion: a new first node's prev must be set to NULL, not left garbage.
- Believing DLL deletion is always O(1) - only when the node pointer is already in hand; finding it still costs a walk.

> **Quick revision:** *DLL node = data + prev + next; walks run both ways; tail-to-head via prev gives the reverse order free. Delete with the node in hand: cur->prev->next = cur->next and cur->next->prev = cur->prev - 2 assignments, O(1) (singly list: O(n) walk first). Price: 2 pointers of overhead per node and twice the pointer bookkeeping.*

## Section 5.6 - Circular Lists

Cut the NULL off the end of a list and tie the last node back to the head, and the list becomes a ring. Circular lists have no end - so the entire skill of this lesson is knowing when to stop.

**What it means:** in a circular linked list the last node's next points back at the first node instead of NULL. From any node, following next eventually visits every node and returns to the start.

**Why it is needed:** some processes are naturally round-robin: players taking turns, processes sharing a processor, buffers that overwrite from the start when full. In a circular list, 'the next one' is always defined - even after the last item.

**How it works:** traversal must stop by POSITION, not by NULL: after starting at head, walk until the pointer comes back to head. The standard form is a do-while, because the stopping test only makes sense AFTER at least one step.

**The traversal end condition (the whole lesson):**

```text
/* circular list: 10 -> 20 -> 30 -> back to 10 */

p = head;
do {                    /* do-while: test AFTER stepping,
                           because p == head at the start */
    printf("%d ", p->data);
    p = p->next;
} while (p != head);   /* stop when back at the head */
/* prints: 10 20 30 - every node exactly once */

/* WRONG: while (p != NULL) ...  - there is no NULL in
   the ring: the loop NEVER ends (infinite loop)      */
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Circular list** | a list whose last node links back to the first - no NULL anywhere. |
| **Circular link** | the last node's next = head; the join that closes the ring. |
| **Traversal end condition** | stop when the walker returns to the starting node - by position, never by NULL. |
| **do-while form** | the natural loop for circular traversal: visit, step, then test p != head. |
| **Round-robin** | processing items in circle order, repeatedly - the application shape circular lists serve. |

**Simple example:** logic first - walk from the head and stop on return; the counter below proves exactly one visit per node.

**Code (count the ring):**

```text
#include <stdio.h>
struct node { int data; struct node *next; };

int main() {
    /* ring: 10 -> 20 -> 30 -> 10 */
    struct node n1 = {10, NULL}, n2 = {20, NULL}, n3 = {30, NULL};
    struct node *head = &n1, *p = head;
    n1.next = &n2;  n2.next = &n3;  n3.next = head;  /* the ring */
    int count = 0;
    do {
        count++;
        p = p->next;
    } while (p != head);
    printf("%d\n", count);
    return 0;
}
```

**Output:**

```text
3
```

- The walk visited 10, 20, 30 and stopped the moment p returned to head - 3 visits, none repeated.
- A while (p != NULL) loop here would print forever - the ring has no NULL to reach.
- Starting mid-ring works too: from any node the walk returns to that same node after one full lap.

**Solved example - one lap, starting anywhere:** worked slowly, step by step.

1. Question: in the ring 10 -> 20 -> 30 -> 10, the walk starts at the 20-node instead of the head. What does the do-while print, and when does it stop?
2. Start p at 20: visit 20, step to 30.
3. Visit 30, step to 10. Visit 10, step to 20 - and p == the starting node: stop.
4. Final answer: 20 30 10 - the same three nodes, in ring order, starting from wherever the walker began. Rings have no first node except by choice of starting point.

**GATE-level points:** what the exam does with this topic.

- The end condition p != head (after starting there) is the tested fact; the infinite-loop trap is testing for NULL.
- Circular versus cyclic: a circular list is closed BY DESIGN (every node reachable, no accidental tail); the cycle of Section 5.4 is an accident inside a list that should have ended. Same shape, different meaning - options exploit the confusion.
- The empty circular list still has head == NULL; the do-while must be guarded (if (head != NULL) ...) or it dereferences NULL once.

**Common mistakes:** avoid these and half the wrong options die.

- Testing for NULL in a circular traversal - infinite loop; the ring's only exit is the return-to-start test.
- Forgetting the head case: starting p = head and testing p != head BEFORE the first step would exit immediately - hence the do-while.
- Leaving the ring unguarded when it is empty (head == NULL) - the do-then-test form dereferences NULL once.
- Calling every closed chain a bug - circular is a design choice (round-robin); an unintended cycle in a singly list is the bug.

> **Quick revision:** *Circular list: last node's next = head, no NULL in the ring. Traverse with p = head; do { visit; p = p->next; } while (p != head); - stop by returning to the start. Starting anywhere works. while (p != NULL) never ends. Guard the empty case (head == NULL). Round-robin processing is the application.*

## Section 5.7 - Arrays versus Lists

The final lesson prices the two structures against each other - the trade that this whole Part B exists to teach. Every later structure (trees, hash tables, graphs) is chosen by exactly this kind of cost reasoning.

**What it means:** arrays give O(1) access by index but pay O(n) for middle insertion and cannot grow beyond their declared size; lists give O(1) insertion at the head and grow one node at a time, but pay O(n) to reach any position and carry a pointer of overhead in every node.

**Why it is needed:** 'which structure should I use?' is a professional question with a cost answer. GATE asks it as statements to mark true or false; knowing the exact trade answers every version of it.

**How it works:** the cost table below sets the whole trade at one glance; the overhead calculation prices the list's memory; the growth row explains why lists exist at all.

| Aspect | Array | Linked list |
| --- | --- | --- |
| Access i-th item | O(1) - index arithmetic | O(n) - walk from the head |
| Search (unsorted) | O(n) - linear scan | O(n) - linear walk |
| Insert at front | O(n) - shift everything | O(1) - two pointer assignments |
| Insert after a held node | O(n) - shift the tail | O(1) - two pointer assignments |
| Delete at front | O(n) - shift everything | O(1) - one pointer assignment |
| Size | fixed at declaration | grows node by node (malloc) |
| Memory overhead | none - data only | one pointer per node (two in DLL) |
| Memory layout | one contiguous block | nodes scattered, linked by pointers |
| Binary search | O(log n) - jumps by index | useless - reaching the middle is O(n) |

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **O(1) access** | the array's gift: address = base + i * size, no walking. |
| **O(n) search** | both structures scan item by item when data is unsorted. |
| **Growth** | the list's gift: one malloc per new node; an array must be declared bigger than needed or copied to a bigger block. |
| **Per-node overhead** | the pointer bytes in every node: one pointer (singly), two (doubly) - pure bookkeeping cost, not data. |
| **Contiguous memory** | the array's single block - friendly to caches and to address arithmetic; list nodes live wherever malloc put them. |

**Simple example:** logic first - price the memory of both containers for the same data, then read the costs off the table for the hot operation.

**100 integers, two ways (4-byte ints and pointers):**

```text
Array of 100 ints:
    100 * 4                = 400 bytes  (data only, zero overhead)

Singly linked list of 100 nodes:
    per node: 4 (int) + 4 (next pointer) = 8 bytes
    total:    100 * 8                     = 800 bytes
    of which pointers (OVERHEAD): 100 * 4 = 400 bytes

The list pays DOUBLE the memory - and in return,
inserting at the front is O(1) instead of O(n).
```

**Solved example - choose by cost (the exam form):** worked slowly, step by step.

1. Question: a program keeps 1,000 student records and (a) constantly jumps to record number 573 by position, (b) never inserts; which structure, and why?
2. The hot operation is access BY POSITION; nothing is ever inserted.
3. Array: access O(1) - the address is computed directly; insertion cost is irrelevant because it never happens.
4. List: access to position 573 walks 573 nodes - O(n) per jump; its insertion advantage is unused here.
5. Final answer: the array. The method every time: find the FREQUENT operations, then pick the structure whose cheap column they fall in - never pick by fashion.

**GATE-level points:** what the exam does with this topic.

- Classic true statements: array access is O(1), list access O(n); list front-insertion O(1), array's O(n); binary search needs random access, so on a linked list it degenerates to O(n).
- Overhead numericals: n nodes with data size d and pointer size p cost n * (d + p) bytes, of which n * p is overhead - compute, do not estimate.
- The growth statement: a list grows one node at a time with no copy; growing an array needs a bigger block plus copying every element.

**Common mistakes:** avoid these and half the wrong options die.

- Claiming lists are simply better - they win insertion and growth, lose access, search equally, and pay overhead; the scenario decides.
- Claiming binary search on a sorted linked list is O(log n) - reaching the middle already costs O(n), so the win evaporates.
- Forgetting per-node overhead in memory questions - the pointer bytes are real memory, not a detail.
- Assuming a fixed best answer - if the question's hot operation is random access, the array wins even against a beautifully coded list.

> **Quick revision:** *Array: O(1) access, O(n) front/middle insert, fixed size, no overhead, contiguous. List: O(1) head insert, O(n) access, grows by malloc, one pointer of overhead per node. Binary search needs the array's random access. Choose by the scenario's frequent operations; every structure is a trade.*

## Chapter 5 Summary and Revision

The whole chapter compressed: definitions collected from all seven lessons, the pointer rules that decide list questions, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Full step-by-step solutions follow in the next project step.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Node** | one box of the list: a data field plus a next pointer. |
| **Data field** | the value the node carries (int data above). |
| **Next pointer** | the address of the following node; NULL in the last node. |
| **Head** | the pointer to the first node; the list's only entry door. |
| **NULL list (empty list)** | a list with no nodes: head == NULL. |
| **Chain** | the whole sequence of nodes reached by following next from the head. |
| **Traversal** | walking the chain from head to NULL, one ->next at a time. |
| **Singly linked list** | a chain of nodes with next pointers only (no way back). |
| **Insert at front** | the O(1) operation: link the new node before the current head. |
| **Insert after** | link a new node behind a given node p; also O(1) once p is held. |
| **Delete** | unlink a node (prev->next = cur->next) and free it. |
| **Traverse** | the head-to-NULL walk of Section 5.1. |
| **Count** | a traversal that increments a counter per node; the only way to measure a list. |
| **Previous pointer (prev)** | during a delete walk, the pointer holding the node BEFORE the current one - deletions need it. |
| **Pointer surgery** | changing a structure by editing its pointers, not its data. |
| **In-place reversal** | rewiring the same nodes backwards - no new memory, no copying. |
| **prev / cur / next** | the three-pointer team: behind, current, ahead. Never fewer. |
| **Slow and fast pointers** | two walkers at different speeds in one walk: slow = slow->next, fast = fast->next->next. |
| **Middle node** | for n nodes, the ceiling position n/2 + 1 counted from the head; slow lands there when fast lands on the end. |
| **Cycle (loop)** | a chain whose last node points back to an earlier node instead of NULL - no end reachable. |
| **Cyclic list** | a list containing a cycle; the tail before the cycle is followed by the circling part. |
| **Floyd's cycle detection** | slow-and-fast pointers; they meet if and only if the list has a cycle. |
| **Tortoise and hare** | the slow and fast pointers of Floyd's algorithm. |
| **Meeting point** | the node where slow == fast inside the cycle - proof a cycle exists (not the cycle's start). |
| **Doubly linked list (DLL)** | a list whose nodes carry both a next and a prev pointer. |
| **prev pointer** | the address of the previous node; NULL in the first node (there is nobody before it). |
| **Two-way walk** | traversing the chain forward (next) or backward (prev) from any starting point. |
| **Tail** | the last node; its next is NULL, and walking prev from it runs the list backwards. |
| **O(1) deletion with the node pointer** | holding the node is enough in a DLL: its prev and next give both neighbours, no walk needed. |
| **Circular list** | a list whose last node links back to the first - no NULL anywhere. |
| **Circular link** | the last node's next = head; the join that closes the ring. |
| **Traversal end condition** | stop when the walker returns to the starting node - by position, never by NULL. |
| **do-while form** | the natural loop for circular traversal: visit, step, then test p != head. |
| **Round-robin** | processing items in circle order, repeatedly - the application shape circular lists serve. |
| **O(1) access** | the array's gift: address = base + i * size, no walking. |
| **O(n) search** | both structures scan item by item when data is unsorted. |
| **Growth** | the list's gift: one malloc per new node; an array must be declared bigger than needed or copied to a bigger block. |
| **Per-node overhead** | the pointer bytes in every node: one pointer (singly), two (doubly) - pure bookkeeping cost, not data. |
| **Contiguous memory** | the array's single block - friendly to caches and to address arithmetic; list nodes live wherever malloc put them. |
| **Linked list** | a structure of nodes joined by next pointers - the syllabus's core structure, asked by itself and inside every later chapter. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Insert or delete at the head costs O(1); anywhere else costs O(n) to reach the spot** | the walk dominates; the relink itself is a couple of assignments. |
| **Insert at front: newNode->next = head; head = newNode - save the old head first** | wrong order loses the entire list; the number-one exam bug. |
| **Insert after p: newNode->next = p->next; p->next = newNode** | the newcomer adopts p's successor before p adopts the newcomer. |
| **Delete cur: prev->next = cur->next; free(cur); head deletion: head = head->next** | the head has no prev - its case is special. |
| **Reversal uses three pointers: prev, cur, next - never fewer** | save cur->next before flipping it; end with head = prev. |
| **Slow and fast pointers: slow = slow->next, fast = fast->next->next per step** | slow sits on the middle when fast hits the end; they meet iff there is a cycle (Floyd). |
| **Floyd's rule: a slow pointer (1 step) and a fast pointer (2 steps) meet if and only if the list has a cycle** | the standard loop-detection question; O(n) time, O(1) space. |
| **Doubly linked delete with the node pointer in hand is O(1): prev and next are both known** | single-link delete needs a prev walk first: O(n). |
| **A circular list has no NULL at the end; stop when you return to the head** | testing for NULL loops forever - the infinite-loop trap. |
| **SLL node overhead: one pointer per node (about 4-8 bytes); DLL: two** | lists trade memory overhead for O(1) insertion; arrays pay it back with O(1) access. |

### Important concepts

- A node is data + next; the head holds the first node's address; NULL ends the chain; empty means head == NULL.
- Traversal is the p = p->next walk - O(n), and the only way to reach, count or search the list.
- Insertion and deletion relink pointers; no element ever shifts - O(1) surgery once the spot is reached.
- Order of assignment is everything in list surgery: save the forward pointer before redirecting anything.
- Reversal is the three-pointer walk; slow/fast finds middles and detects cycles in one pass.
- A cycle traps every traversal; Floyd's runners prove it exists by meeting inside it.
- Doubly linked lists add a prev pointer: two-way walks and O(1) deletion with the node in hand.
- Circular lists replace the end NULL with a link back to the head; the traversal end condition becomes 'back at head'.
- Arrays versus lists is a cost trade: O(1) access versus O(1) insertion, fixed size versus growth, zero versus per-node pointer overhead.

### Common mistakes

- Testing while (p->next != NULL) in the walk - it stops ONE node early (the loop ends while standing on the last node, whose data is never printed).
- Confusing head with the first node: head HOLDS an address; *head / head->data is the node itself.
- Losing head - if head is overwritten before its value is saved, the whole chain becomes unreachable (and unfreeable).
- Assigning head = newNode before newNode->next = head - the entire old list is lost.
- Freeing cur before saving cur->next - the walk then reads freed memory (dangling, Section 3.8).
- Forgetting the head deletion has no prev - test it separately.
- Expecting insertFront to change the caller's head automatically - it cannot; the caller must use the returned head (or pass &head).
- Changing cur->next before saving it into next - the rest of the chain is lost mid-surgery.
- Forgetting head = prev at the end - head still points at the old first node, now the LAST.
- Forgetting prev = NULL initially - the new last node's next would be garbage instead of NULL.
- Letting fast jump blind: fast = fast->next->next crashes when fast->next is NULL (even-length lists) - always check fast && fast->next before advancing.
- Testing while (p != NULL) on a cyclic list - it never ends; that IS the bug.
- Believing fast catches slow exactly at the cycle's start - the meeting point can be anywhere in the circle.
- Moving fast without checking fast->next first - fast->next->next crashes when fast->next is NULL (the acyclic case).
- Confusing an intentional circular list (Section 5.6, by design) with an accidental cycle (a bug) - same shape, opposite meaning.
- Updating only one direction - a half-updated DLL has forward and backward walks disagreeing; every insertion must satisfy BOTH arrows.
- Dereferencing prev of the head or next of the tail - both are NULL; end-node updates need the special cases (new head, new tail).
- Forgetting the end cases in insertion: a new first node's prev must be set to NULL, not left garbage.
- Believing DLL deletion is always O(1) - only when the node pointer is already in hand; finding it still costs a walk.
- Testing for NULL in a circular traversal - infinite loop; the ring's only exit is the return-to-start test.
- Forgetting the head case: starting p = head and testing p != head BEFORE the first step would exit immediately - hence the do-while.
- Leaving the ring unguarded when it is empty (head == NULL) - the do-then-test form dereferences NULL once.
- Calling every closed chain a bug - circular is a design choice (round-robin); an unintended cycle in a singly list is the bug.
- Claiming lists are simply better - they win insertion and growth, lose access, search equally, and pay overhead; the scenario decides.
- Claiming binary search on a sorted linked list is O(log n) - reaching the middle already costs O(n), so the win evaporates.
- Forgetting per-node overhead in memory questions - the pointer bytes are real memory, not a detail.
- Assuming a fixed best answer - if the question's hot operation is random access, the array wins even against a beautifully coded list.
- Working linked list questions without the box-and-arrow drawing - the drawing is not optional in this chapter.

### GATE examination notes

- Four question families dominate this chapter: final-list traces after inserts/deletes, reversal final states, slow/fast positions, and arrays-versus-lists cost statements.
- The bug-spotting favourites: insert-front in the wrong order, free before saving next, and traversal end conditions (NULL vs head).
- Cost statements to have cold: head insert O(1) vs array front insert O(n); access O(n) vs O(1); DLL delete with node pointer O(1).
- Chapters 6-8 reuse this chapter wholesale: trees are nodes with two nexts, and every traversal below the tree is a list walk.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) Which declaration correctly defines a linked list node?

- (A) struct node { int data; struct node *next; };
- (B) struct node { int data; int next; };
- (C) struct node { int data; struct node next; };
- (D) struct node { int *data; struct node next; };

**Q2.** (E) What is the condition for a singly linked list to be empty?

- (A) head->next == NULL
- (B) head == NULL
- (C) head->data == 0
- (D) head == 0->next

**Q3.** (M) Which sequence correctly inserts newNode at the FRONT of a list?

- (A) head = newNode; newNode->next = head;
- (B) newNode->next = head; head = newNode;
- (C) newNode->next = head->next; head = newNode;
- (D) head->next = newNode; newNode->next = head;

**Q4.** (M) Starting empty, insertFront is called with 5, then 10, then 15. What is head->data at the end?

- (A) 5
- (B) 10
- (C) 15
- (D) NULL

**Q5.** (M) How many times does the loop body run for a 3-node list?  for (p = head; p != NULL; p = p->next) count++;

- (A) 2
- (B) 3
- (C) 4
- (D) infinite

**Q6.** (H) The list 10 -> 20 -> 30 is reversed in place. What is head->next->data afterwards?

- (A) 10
- (B) 20
- (C) 30
- (D) NULL

**Q7.** (M) Floyd's algorithm uses a slow pointer (1 step) and a fast pointer (2 steps). The two pointers meet if and only if...

- (A) the list has an even number of nodes
- (B) the list has a cycle
- (C) the list is empty
- (D) the head equals the tail

**Q8.** (H) In a doubly linked list, you already hold a pointer to a MIDDLE node (not the head). How many pointer fields must be updated to delete that node (excluding free)?

- (A) 1
- (B) 2
- (C) 3
- (D) 4

**Q9.** (M) A circular singly linked list is traversed starting at head. What fills the blank so every node is printed exactly once?

- (A) p != NULL
- (B) p->next != NULL
- (C) p != head
- (D) p->data != NULL

```text
p = head;
do {
    printf("%d ", p->data);
    p = p->next;
} while ( ______ );
```

**Q10.** (H) A singly linked list has 100 nodes, each with an int data field (4 bytes) and one next pointer (4 bytes). How many bytes are pointer OVERHEAD (the pointers alone)?

- (A) 0
- (B) 100
- (C) 400
- (D) 800

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **A** | the next field must be a POINTER to the same struct type. |
| 2 | **B** | no nodes at all means the head pointer itself holds NULL. |
| 3 | **B** | the new node must adopt the old head before the head moves. |
| 4 | **C** | every insert becomes the new head, so the last inserted (15) is the head. |
| 5 | **B** | one pass per node; the walk ends at NULL. |
| 6 | **B** | the reversed chain is 30 -> 20 -> 10; head->next is the 20-node. |
| 7 | **B** | inside a cycle the gap shrinks until the runners collide; without one, fast reaches NULL. |
| 8 | **B** | prev's next and next's prev - the two neighbours' pointers to each other (cur->prev->next = cur->next; cur->next->prev = cur->prev). |
| 9 | **C** | the walk ends when p returns to the head; the do-while already visited it, and testing for NULL would never end. |
| 10 | **C** | one 4-byte pointer per node: 100 x 4 = 400 bytes of overhead. |

</details>
