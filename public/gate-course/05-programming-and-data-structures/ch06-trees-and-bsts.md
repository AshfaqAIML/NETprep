# Chapter 6 - Trees and Binary Search Trees - Structures that Branch

> Subject: Programming and Data Structures (Section 4)
> Place in the textbook: Part C, Units C1 and C2 - Non-Linear Data Structures
> Follows: the approved chapter structure (Step 3)
> Prepared: 15 December 2026

Every structure so far was a line: one item after another. The tree is the first structure that branches - and branching is what makes searching fast: each branch decision throws away half the possibilities. This chapter builds the vocabulary of trees, the four ways to walk them, the art of rebuilding them from walk records, and the binary search tree - the structure this whole subject keeps returning to.

How this chapter works: six lessons, each with defined terms, code where it helps, expected outputs, and solved examples built step by step. One small tree is reused across lessons 6.3 and 6.4 so the traversals and the rebuild procedure are seen on the same shape.

Prerequisites: linked lists (Chapter 5 - a tree node is a list node with two next pointers), recursion and the call stack (Chapter 2 - tree algorithms are recursive by nature), and queues (Chapter 4 - level order runs on a queue).

## Section 6.1 - Tree Words

Trees have a precise vocabulary, and GATE uses it without mercy. This lesson fixes every word - root, leaf, parent, child, height, depth, degree - and the one identity that follows from them: a tree with n nodes has n - 1 edges.

**What it means:** a tree is a connected collection of nodes with no cycles: exactly one node has no parent (the root), and every other node has exactly one parent. Family words describe positions: parent, child, sibling, ancestor. Measurement words describe size: height (measured downwards from a node), depth (measured upwards from the root), degree (how many children a node has).

**Why it is needed:** the rest of this subject speaks in these words - 'the height of the tree', 'a leaf node', 'the left child'. Questions are unsolvable without exact definitions, because height conventions (with or without counting the root) change every numerical answer.

**How it works:** draw the tree with the root on top; edges connect parent to child. Height of a node = number of EDGES on the longest downward path from it to a leaf. Depth of a node = number of EDGES from the root down to it. The tree's height = the root's height; a single node has height 0. Counting edges instead of nodes gives the identity: n nodes carry n - 1 edges.

**The vocabulary tree used throughout this chapter:**

```text
            A            <- root (no parent)
          /   \
         B     C          <- children of A; B and C are siblings
        / \     \
       D   E     F        <- D, E, F are LEAVES (degree 0)

depth(D) = 2 edges down from A
height(B) = 1 edge down to its deepest leaf (D or E)
height(A) = height of tree = 2
degree(A) = 2 children;  degree(F) = 0 (a leaf)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Root** | the single node with no parent; the top of the tree. |
| **Parent / child** | an edge joins them; the node above is the parent, the node below is the child. |
| **Sibling** | nodes sharing the same parent. |
| **Leaf** | a node with no children (degree 0) - a dead end of the structure. |
| **Internal node** | a node with at least one child (every non-leaf). |
| **Degree of a node** | the number of children it has (not the number of edges). |
| **Depth of a node** | edges on the path from the ROOT down to the node. |
| **Height of a node** | edges on the longest downward path from the NODE to a leaf; the tree's height is the root's height; a single node has height 0. |
| **Subtree** | any node together with all its descendants - a smaller tree inside the tree. |
| **Edge** | one parent-child link; a tree with n nodes has n - 1 edges. |

**Simple example:** logic first - counting edges is counting parent links: every node except the root contributes exactly one edge (the link to its parent), so n nodes give n - 1 edges.

**Code (counting nodes and edges by hand, the exam way):**

```text
Tree above:  nodes = A,B,C,D,E,F  -> n = 6
             edges = A-B, A-C, B-D, B-E, C-F -> 5
             check: n - 1 = 6 - 1 = 5  (always matches)
```

- The identity holds for EVERY tree: connected (a path joins any two nodes) and acyclic (no loops) forces exactly n - 1 edges.
- Height 0 for a single node is the edge-counting convention; the whole book uses it (the structure's rules state it explicitly).
- The empty tree is usually given height -1; a one-node tree height 0 - a classic true/false pair.

**Solved example - the leaf identity n0 = n2 + 1, derived not memorised:** worked slowly, step by step.

1. Question: prove that in any binary tree, the number of leaves (n0) is one more than the number of two-child nodes (n2).
2. Count nodes by children: n = n0 + n1 + n2 (nodes with 0, 1 or 2 children).
3. Count edges by children: every node except the root has one incoming edge, so edges = n - 1. Edges also equal total children = n1 + 2*n2 (one-child nodes give 1, two-child nodes give 2).
4. Equate: n0 + n1 + n2 - 1 = n1 + 2*n2. Cancel n1 from both sides: n0 - 1 = n2.
5. Final answer: n0 = n2 + 1. Check on the tree above: leaves D, E, F = 3; two-child nodes A, B = 2; indeed 3 = 2 + 1.

**Solved example - height and depth of a specific node:** worked slowly, step by step.

1. Question: in the tree above, what are depth(F) and height(C)?
2. Depth counts edges from the root down: the path A - C - F has 2 edges, so depth(F) = 2.
3. Height counts edges from the node down to its deepest leaf: below C the only path is C - F, 1 edge, so height(C) = 1.
4. Final answer: depth(F) = 2, height(C) = 1. Note depth and height answer different questions: 'how far from the top' versus 'how far to the bottom'.

**GATE-level points:** what the exam does with this topic.

- The counting identities are one-mark bankers: n nodes -> n - 1 edges; n0 = n2 + 1; and for binary trees n <= 2^(h+1) - 1 for height h.
- Height-convention traps: single node -> height 0 (edges); a question counting NODES on the path gets answers one larger - read which one is asked.
- Degree questions: the degree of a tree is the MAXIMUM degree of any node; degree of a leaf is 0.

**Common mistakes:** avoid these and half the wrong options die.

- Confusing height with depth: height looks DOWN from a node, depth looks UP from the root; only for the root are both the same number.
- Counting nodes instead of edges in height/depth (answers off by one everywhere).
- Calling any bottom node a leaf - a leaf has NO children; a node with one child far below is internal, not a leaf.
- Forgetting the root is the ONLY parentless node; a 'forest' with two roots is not one tree.

> **Quick revision:** *Root = the one parentless node; leaf = degree 0; height = edges down to deepest leaf (single node = 0); depth = edges down from the root; degree = children count. A tree with n nodes has n - 1 edges. Binary tree identity: leaves = two-child nodes + 1 (n0 = n2 + 1).*

## Section 6.2 - Binary Trees

Restrict every node to at most two children and the tree becomes binary - the shape behind search trees (this chapter), heaps (Chapter 7) and half the subject. This lesson fixes the special shapes - full, complete, perfect, skewed - and the doubling law of level capacities.

**What it means:** a binary tree gives every node at most two children, named left and right (order matters: a node with only a right child differs from one with only a left child). The special shapes: full = every node has 0 or 2 children; complete = every level full except possibly the last, which is filled left to right; perfect = all levels completely full; skewed = every internal node has exactly one child - the tree degenerates into a chain.

**Why it is needed:** the complete shape is what an array can store without waste (Chapter 7 heaps); the balanced/short shape is what makes search fast (Section 6.6); the skewed shape is the disaster case every analysis warns about. Naming the shape names the cost.

**How it works:** levels double. The root sits alone at level 0; level i holds at most 2^i nodes. Adding up all levels of a perfect tree of height h gives 1 + 2 + 4 + ... + 2^h = 2^(h+1) - 1 nodes - the doubling law.

**The four shapes, side by side (same 4 nodes):**

```text
FULL: every node has 0 or 2 children
        x
       / \
      x   x
     / \
    x   x
(full: the two internal nodes have 2 children, leaves 0)

COMPLETE: all levels full except the last,
          which fills LEFT TO RIGHT
        x
       / \
      x   x
     /
    x                 <- gap allowed only at the RIGHT of the last level

PERFECT: full AND complete - every level full
        x               (2^(h+1)-1 nodes: 1, 3, 7, 15, ...)

SKEWED: every node one child - a chain
    x
     \
      x
       \
        x           <- this is really a linked list standing up
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Binary tree** | a tree where every node has at most two children: a left child and a right child (positions matter). |
| **Full binary tree** | every node has either 0 or 2 children - nobody has exactly one. |
| **Complete binary tree** | every level is completely full except possibly the last, which is filled from the left with no gaps; n nodes give height floor(log2 n). |
| **Perfect binary tree** | all levels completely full: height h means exactly 2^(h+1) - 1 nodes; every leaf at the same level. |
| **Skewed binary tree** | every internal node has exactly one child, all on one side: a chain; height n - 1 for n nodes - the worst shape. |
| **Level capacity 2^i** | level i of a binary tree holds at most 2^i nodes (root level 0: 1 node, then 2, 4, 8...). |
| **Balanced** | informally: close to complete - short and bushy, height near log2 n; the shape fast structures maintain. |

**Simple example:** logic first - each level at most doubles the previous one, so the totals follow the powers of two.

**The doubling table:**

```text
level i : max nodes 2^i        cumulative max
   0    :     1                  1      = 2^1 - 1
   1    :     2                  3      = 2^2 - 1
   2    :     4                  7      = 2^3 - 1
   3    :     8                 15      = 2^4 - 1
   h    :   2^h              2^(h+1) - 1

height 3: at most 15 nodes, at least 4 (h+1, a chain),
          and the leaves of a perfect one number 2^h = 8
```

- Every level doubles: 1, 2, 4, 8, 16 ... - the level capacity 2^i rule in one look.
- A tree of height h holds between h + 1 nodes (a skewed chain) and 2^(h+1) - 1 nodes (perfect).
- A complete binary tree of n nodes has height floor(log2 n): the short shape, directly because the levels are packed.

**Solved example - level and total capacity questions:** worked slowly, step by step.

1. Question: (a) What is the maximum number of nodes at level 4 of a binary tree? (b) What is the maximum number of nodes in a binary tree of height 4? (c) And the minimum at that same height?
2. (a) Level capacity 2^i with i = 4: 2^4 = 16 nodes.
3. (b) Perfect tree of height 4: 2^(4+1) - 1 = 31 nodes.
4. (c) The emptiest tree of height 4 still needs a 4-edge path: a skewed chain with one node per level: 4 + 1 = 5 nodes.
5. Final answer: 16, 31, 5. The three answers come from one law: levels hold up to 2^i, totals up to 2^(h+1) - 1, chains need h + 1.

**GATE-level points:** what the exam does with this topic.

- Learn the shapes by definition, not by picture: 'complete' allows a gap only at the RIGHT END of the last level - options test exactly that.
- The complete-tree height formula floor(log2 n) links this chapter to heaps: n = 7 -> height 2, n = 1000 -> height 9.
- Perfect tree numbers are formula answers: leaves 2^h, total 2^(h+1) - 1; both directions (nodes -> height, height -> nodes) are asked.

**Common mistakes:** avoid these and half the wrong options die.

- Mixing up full and complete: full constrains the NUMBER of children per node (0 or 2); complete constrains the POSITIONS of the last level's nodes.
- Assuming every complete tree is full - a left-leaning complete tree of 4 nodes has a one-child node (not full).
- Writing the maximum at level i as 2^(i+1) or 2^i - 1 - the level maximum is exactly 2^i (root = level 0 = 1 node).
- Forgetting left/right matter: a node's empty left child with a filled right child is legal in a binary tree but breaks completeness.

> **Quick revision:** *Binary tree: max 2 children, named left and right. Full: 0 or 2 children. Complete: packed levels, last level left-to-right (array-storable). Perfect: all levels full. Skewed: a chain, height n-1. Level i holds up to 2^i nodes; height h holds up to 2^(h+1) - 1; complete tree of n nodes: height floor(log2 n).*

## Section 6.3 - Tree Traversals

A list is read left to right; a tree needs a decision - and exactly four standard orders exist. Three of them are one line of recursive code; the fourth runs on a queue. The traversal order strings they produce are the chapter's most-tested output.

**What it means:** a traversal visits every node exactly once, in a fixed order: inorder (Left, Node, Right), preorder (Node, Left, Right), postorder (Left, Right, Node), and level order (level by level, top to bottom, left to right). The string of keys a traversal prints is its traversal order string.

**Why it is needed:** the orders do different jobs: preorder copies a tree (root first, so structure can be rebuilt); inorder of a BST prints keys sorted (Section 6.5); postorder frees a tree (children first - the safe order to free); level order prints the tree as the eye sees it, floor by floor, with a queue (Chapter 4's preview, now delivered).

**How it works:** the three recursive orders differ only in WHERE the node itself is processed relative to its two recursive calls - the recursion and its call stack (Chapter 2) do the remembering. Level order is the odd one out: no recursion, a queue - enqueue the root, then repeatedly dequeue a node, print it, enqueue its children.

**The chapter's sample tree (reused in 6.4):**

```text
            A
          /   \
         B     C
        / \   /
       D   E F

inorder    (L N R):  D B E A F C
preorder   (N L R):  A B D E C F
postorder  (L R N):  D E B F C A
level order (queue):  A B C D E F
```

**The three one-line recursions:**

```text
void inorder(struct node *p) {
    if (p == NULL) return;
    inorder(p->left);        /* L */
    printf("%c ", p->data);  /* N */
    inorder(p->right);       /* R */
}
/* preorder: move the printf ABOVE the two calls (N L R)
   postorder: move the printf BELOW the two calls (L R N) */
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Traversal** | visiting every node of a tree exactly once, in a defined order. |
| **Inorder (LNR)** | left subtree, then the node, then the right subtree. |
| **Preorder (NLR)** | the node first, then left subtree, then right subtree. |
| **Postorder (LRN)** | left subtree, right subtree, then the node last. |
| **Level order** | level by level, top to bottom, left to right within a level; the queue-driven traversal. |
| **Traversal order string** | the sequence of keys a traversal prints - what exam questions ask you to produce. |
| **Position rule** | where the node is processed: N first = preorder, middle = inorder, last = postorder. |

**Simple example:** logic first - trace inorder by hand: run the full left subtree, print the node, run the full right subtree; the code below shows the call stack doing the bookkeeping.

**Trace of inorder on the sample tree:**

```text
inorder(A)
  inorder(B)                      <- go left of A
    inorder(D)                    <- go left of B
      left of D is NULL -> print D     D
    print B                              B
    inorder(E)
      left of E is NULL -> print E        E
  print A                                   A
  inorder(C)
    inorder(F)
      left of F is NULL -> print F          F
    print C                                    C
output: D B E A F C
```

- D prints before B because the whole left subtree of B finishes first - that IS 'left, node, right'.
- Every traversal is O(n): each node is visited once; the call stack depth equals the tree height, O(h) space.
- Level order needs the queue because after printing A, its children must WAIT their turn while B's level finishes - waiting is a queue's job (Section 4.5, the preview now in place).

**Solved example - producing all four traversal order strings:** worked slowly, step by step.

1. Question: for the sample tree above, write the inorder, preorder, postorder and level order strings.
2. Inorder (LNR): leftmost first - D, then B, E, A, then the right subtree: F, C. String: D B E A F C.
3. Preorder (NLR): A first; then its left subtree in preorder (B, D, E); then the right (C, F). String: A B D E C F.
4. Postorder (LRN): left subtree (D, E, B), right subtree (F, C), root last (A). String: D E B F C A.
5. Level order: level 0: A; level 1: B, C; level 2: D, E, F. String: A B C D E F.
6. Final answer: the four strings above. Verify each by the position rule - where the root lands in the string: first = preorder, middle = inorder, last = postorder, level-shaped = level order.

**GATE-level points:** what the exam does with this topic.

- Produce-the-string questions are the standard form - always draw the tree and apply the position rule; never 'run the code in your head'.
- The root's position identifies the traversal instantly: first symbol = preorder, last symbol = postorder, middle-ish = inorder.
- The tool match is asked as statements: the three recursive traversals use the call STACK; level order uses a QUEUE.
- Cost: every traversal is O(n) time; recursive space is O(h) - short trees cheap, skewed trees expensive.

**Common mistakes:** avoid these and half the wrong options die.

- Swapping the position rule - printing the node at the wrong moment silently turns inorder into preorder.
- Doing level order with a stack (or the recursive orders with a queue) - the tools are not interchangeable.
- Forgetting the right subtree of C: F is C's LEFT child; level order reads B C then D E F - eyes skip nodes that are not drawn symmetric.
- Believing inorder is always sorted - it is sorted only on a BST (Section 6.5); on a general tree it is just an order.

> **Quick revision:** *Inorder LNR, preorder NLR, postorder LRN - one line of recursion each, the node's position decides which. Level order: queue, level by level, left to right. Sample tree: D B E A F C / A B D E C F / D E B F C A / A B C D E F. All O(n); recursive ones use the stack, level order uses a queue.*

## Section 6.4 - Building Trees from Traversals

A traversal string is a record of a walk. Two records together - one telling you the roots, one telling you the sides - rebuild the whole tree. This is the chapter's signature construction, asked in some form nearly every year.

**What it means:** given the preorder and inorder strings of a binary tree with distinct keys, the tree is fully determined: taking the root from preorder (its first symbol), you split inorder at that root - everything left of it is the left subtree, everything right is the right subtree - and the same reasoning repeats inside each part.

**Why it is needed:** serialising a tree to text (storing it, sending it) requires exactly such records; the rebuild is the inverse. It is also the deepest test of traversal understanding - you cannot fake this procedure by memorising answers.

**How it works:** preorder's first symbol is the root (preorder prints nodes FIRST). Find that symbol in inorder: the symbols before it are the entire left subtree's inorder; those after, the right's. Count them off the FRONT of the remaining preorder to get each subtree's preorder, and repeat on both halves. Postorder works the same with the root as the LAST symbol.

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Rebuild** | reconstructing the tree from traversal strings. |
| **Root from preorder** | the first symbol of a preorder string is the tree's root (postorder's last symbol is the same root). |
| **Split inorder** | cutting the inorder string at the root: the left part is the left subtree's inorder, the right part the right subtree's. |
| **Uniqueness** | preorder + inorder (or postorder + inorder) determine exactly one binary tree. |
| **Counting possibilities** | when the record is insufficient - preorder alone, or preorder + postorder - the number of possible trees follows the Catalan numbers: 1, 1, 2, 5, 14, 42... for n = 0, 1, 2, 3, 4, 5 nodes. |

**Simple example:** logic first - the root splits the work; each subtree is a strictly smaller problem of the same kind, so the construction is itself recursive (it mirrors how the tree was printed).

**Rebuilding from preorder A B D E C F + inorder D B E A F C:**

```text
preorder : A B D E C F     -> root = A (first symbol)
inorder  : D B E [A] F C    -> split inorder at A:
            left  = D B E        right = F C
            (3 symbols)          (2 symbols)

left subtree takes the next 3 preorder symbols: B D E
  -> its root = B; inorder D [B] E
  -> left = D (single), right = E (single).  DONE: B(D,E)

right subtree takes the next 2 preorder symbols: C F
  -> its root = C; inorder F [C]
  -> left = F (single), right = empty.        DONE: C(F,-)

             A
           /   \
          B     C
         / \   /
        D   E F        <- the sample tree of 6.3, recovered
```

- Every step is the same three moves: root from the preorder end, split inorder, recurse on the halves.
- The tree matches the one used in Section 6.3 - its traversals were recorded there and are decoded here.
- Counting check: n symbols in each string, n nodes rebuilt, and the recursion always shrinks the pieces.

**Solved example - rebuild with postorder + inorder:** worked slowly, step by step.

1. Question: rebuild the binary tree from postorder D E B F C A and inorder D B E A F C.
2. The root is postorder's LAST symbol: A. Split inorder at A: left = D B E, right = F C.
3. Left subtree (3 nodes): its postorder is the first 3 symbols D E B - root B. Inorder part D [B] E: left D, right E.
4. Right subtree (2 nodes): its postorder is F C - root C. Inorder part F [C]: left F, right empty.
5. Final answer: the same tree as above (A with B(D,E) and C(F,-)). Preorder+inorder and postorder+inorder rebuild the SAME unique tree - two records, one shape.

**Solved example - counting possibilities when the record is short:** worked slowly, step by step.

1. Question: how many different binary trees can a preorder string of 3 distinct keys represent? And how many can preorder + postorder of 3 keys represent?
2. Preorder alone fixes the visiting order, not the shape - each node could be a left or right child.
3. Counting possibilities uses the Catalan numbers: for n = 3 nodes, C3 = 5 distinct shapes.
4. Preorder + postorder of a 3-key tree still leave the left-child-or-right-child question open for a single-child node - also not unique in general (it IS unique only when every node has 0 or 2 children - full trees).
5. Final answer: 5 trees either way; only a pair containing INORDER (preorder+inorder or postorder+inorder) pins the tree down uniquely.

**GATE-level points:** what the exam does with this topic.

- The two-sided rule: any traversal pair INCLUDING inorder determines the tree uniquely; preorder + postorder does not (unless the tree is full).
- The root-finding fact runs both directions: first of preorder / last of postorder = root; asked directly and used inside every rebuild.
- Catalan counts appear as 'number of binary trees with n unlabeled nodes': 1, 2, 5, 14 for n = 1, 2, 3, 4.
- Rebuild questions are systematic: write the root, split, tick off the preorder pieces - never try to 'see' the answer.

**Common mistakes:** avoid these and half the wrong options die.

- Taking the root from the FRONT of postorder (or the END of preorder) - the root is first in preorder, last in postorder.
- Splitting inorder at the wrong occurrence - keys are distinct in these questions, but only if you read them as distinct; if a question allows equal keys, the rebuild is not unique.
- Miscounting the preorder pieces: the left subtree's preorder length MUST equal the left side's inorder length.
- Believing preorder + postorder is enough - single-child nodes are ambiguous without inorder.

> **Quick revision:** *Rebuild procedure: root from preorder = first symbol (postorder = last); split inorder at the root into left and right halves; take each subtree's preorder/postorder piece (same sizes as the halves) and repeat. Uniqueness: preorder + inorder, or postorder + inorder -> exactly one tree; preorder + postorder alone -> not unique (Catalan counting: 1, 2, 5, 14 shapes for 1-4 nodes).*

## Section 6.5 - Binary Search Trees

Impose an order on the keys of a binary tree and searching becomes a guided walk: at every node, one comparison eliminates an entire subtree. This is the binary search tree - the structure that turns 'search a collection' into 'follow a path'.

**What it means:** the BST property: at every node, ALL keys in its left subtree are smaller than the node's key, and ALL keys in its right subtree are larger. Searching, inserting and deleting all follow the same guided walk down one path.

**Why it is needed:** an array search is O(n) (Section 4.1) and even sorted arrays pay O(n) to insert (Section 5.7). The BST does both in one structure: search walks a path, insertion hangs a new leaf at the path's end - O(h) each, and h is small when the tree is balanced.

**How it works:** the insert path: compare the new key with the node; smaller goes left, larger goes right; repeat until an empty spot is found and the new node becomes a leaf there. The delete cases: a leaf is simply removed; a one-child node is bypassed (parent adopts the child); a two-child node is replaced by its inorder successor - the leftmost node of the right subtree (the smallest key above it) - and that successor node is then deleted from where it sat.

**Building a BST: insert 50, 30, 70, 20, 40, 60, 80 in that order:**

```text
insert 50:  empty tree -> 50 becomes the root
insert 30:  30 < 50 -> go left; empty -> leaf
insert 70:  70 > 50 -> go right; empty -> leaf
insert 20:  20<50 L, 20<30 L -> leaf
insert 40:  40<50 L, 40>30 R -> leaf
insert 60:  60>50 R, 60<70 L -> leaf
insert 80:  80>50 R, 80>70 R -> leaf

             50
           /    \
         30      70
        /  \    /  \
      20    40 60    80

inorder traversal: 20 30 40 50 60 70 80   <- SORTED, always
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Binary search tree (BST)** | a binary tree whose keys satisfy the BST property at every node. |
| **BST property** | all left-subtree keys < node key < all right-subtree keys, holding for ENTIRE subtrees, not just immediate children. |
| **Insert path** | the root-to-leaf walk a new key follows: smaller -> left, larger -> right, until an empty child slot is found. |
| **Delete cases** | leaf: remove it; one child: bypass it; two children: replace the key by the inorder successor, then delete the successor node. |
| **Inorder successor** | the node that follows in sorted order: the leftmost (smallest) node of the right subtree. |
| **Sorted inorder** | the BST's signature: its inorder traversal lists the keys in ascending order. |
| **Search path** | the same guided walk as insertion: each comparison discards one whole subtree. |

**Simple example:** logic first - searching 60 on the tree above: 60 > 50 (go right), 60 < 70 (go left), found at 60. Two comparisons reached a node four levels of structure away.

**The search walk, as code:**

```text
struct node *search(struct node *p, int key) {
    while (p != NULL && p->data != key) {
        if (key < p->data)
            p = p->left;      /* discard the right subtree */
        else
            p = p->right;     /* discard the left subtree  */
    }
    return p;   /* the node, or NULL if absent */
}
/* search(50-tree, 60): 50 -> right -> 70 -> left -> 60
   two comparisons; a linear search would touch
   20 30 40 first: three comparisons already */
```

- Every comparison throws away half the remaining tree on average - the same halving spirit as binary search on arrays.
- The search walk's length is bounded by the tree height h - O(h), the number that Section 6.6 turns into O(log n) or O(n).
- Insertion IS a failed search: the same walk, ending at the empty slot where the new leaf hangs.

**Solved example - the two-children deletion, step by step:** worked slowly, step by step.

1. Question: from the BST above, delete the node holding 30. Show the resulting tree.
2. Node 30 has two children (20 and 40) - the third delete case: find its inorder successor, the leftmost node of 30's right subtree.
3. 30's right subtree holds only 40; its leftmost (and only) node is 40. So the successor is 40.
4. Copy the successor's key into the node: 30 becomes 40 (the node with children 20 and a now-empty right slot).
5. Delete the successor from where it sat (a leaf: just remove it). Result: 50's left child is the 40-node with 40's left child 20.
6. Final tree: root 50; left child 40 with left child 20; right child 70 with children 60 and 80. Inorder: 20 40 50 60 70 80 - still sorted, property intact.

**Solved example - is this a BST? (the sorted inorder check):** worked slowly, step by step.

1. Question: a binary tree's keys are A(left subtree: B), A(right subtree: C) with B = 30, A = 40, C = 35. Is it a BST?
2. Check the immediate children only: 30 < 40 on the left, 35 > 40 fails? 35 is on the RIGHT of 40 but 35 < 40 - violation.
3. The sorted inorder check confirms: inorder gives 30 40 35 - not ascending, so not a BST.
4. Final answer: not a BST. The property is about WHOLE subtrees: every key in the right subtree must exceed the node - one counterexample key anywhere below suffices.

**GATE-level points:** what the exam does with this topic.

- Insert-order traces are the standard mid-level question: draw the tree after each insertion; the inorder check (sorted) verifies it.
- Deletion questions center on the two-children case: replace by inorder successor (or predecessor - both legal, know both names).
- The sorted inorder fact is a free one-mark question AND the standard verification tool.
- 'Is this a BST' options hide the whole-subtree trap: a right child smaller than the root violates it even if the root's immediate children look correct.

**Common mistakes:** avoid these and half the wrong options die.

- Checking only immediate children for the BST property - it must hold for every key in the whole subtree.
- Picking the wrong replacement in deletion: the successor is the LEFTMOST node of the RIGHT subtree (not just the right child, not the largest key).
- Forgetting the successor delete: after copying its key, the successor node itself must still be removed - otherwise the key exists twice.
- Assuming a fixed tree shape - the insertion ORDER decides it, which is the whole point of Section 6.6.

> **Quick revision:** *BST property: entire left subtree < node < entire right subtree. Insert/search = the same guided walk (smaller left, larger right), O(h). Delete cases: leaf -> remove; one child -> bypass; two children -> replace by inorder successor (leftmost of right subtree), then delete it. Inorder of a BST is always sorted - the fastest check in the subject.*

## Section 6.6 - BST Analysis

The BST's speed promise - 'one path instead of the whole collection' - depends entirely on the tree's shape. This lesson prices both extremes and states the balance motivation that later self-balancing trees implement.

**What it means:** a balanced BST is short and bushy: height close to log2 n, so search, insert and delete cost O(log n). A skewed BST - the skewed chain of Section 6.2 - has height n - 1, and the same operations cost O(n): the BST has silently degenerated into a linked list with extra steps.

**Why it is needed:** the whole value of a BST is the O(log n) vs O(n) gap: 1 million keys mean about 20 comparisons balanced, a million skewed. Knowing WHICH insertion orders trigger the disaster is the practical skill.

**How it works:** every operation follows one root-to-leaf path, so its cost equals the path length, bounded by the height h. Balanced: h = floor(log2 n) (the complete-tree formula). Skewed: h = n - 1. The insertion order decides: sorted (or reverse-sorted) input builds a chain; mixed input builds shorter trees.

**The same data, two destinies (keys 10, 20, 30):**

```text
insert 10, 30, 20 (mixed order):
        20               <- root: 10, then 30, then 20
       /  \
     10    30           height 1: search = at most 2
                         comparisons. BALANCED.

insert 10, 20, 30 (sorted order):
     10
       \
        20            <- every key walks all the way right
          \
           30         height 2 = n-1: search for 30 = 3
                         comparisons. A SKEWED CHAIN.

n = 3 is small; at n = 1,000,000 the same gap is
20 comparisons  vs  1,000,000 comparisons.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Balanced** | height close to the minimum floor(log2 n): every leaf within one level of each other, roughly. |
| **Skewed chain** | a BST that has degenerated into a chain - height n - 1, all operations O(n). |
| **O(log n) vs O(n)** | the balanced-vs-skewed cost gap for search/insert/delete; the entire reason for caring about shape. |
| **Best case** | a perfectly balanced tree: height floor(log2 n), comparisons bounded by height + 1. |
| **Worst case** | sorted (or reverse-sorted) insertion order: the chain, n comparisons for the last key. |
| **Balance motivation** | the observation that a BST is only as fast as it is short - implemented by self-balancing BSTs (AVL trees, red-black trees), treated in later coursework. |

**Simple example:** logic first - count the path length: an operation's cost is the number of nodes on one root-to-leaf walk; the height bounds it from above.

**Cost of searching for the deepest key:**

```text
balanced, n = 1023 = 2^10 - 1  (perfect tree of height 9)
  search for ANY key: at most height + 1 = 10 nodes examined
  log2(1023) ~ 9.99 -> floor = 9 = height

skewed, same n = 1023
  search for the last key: all 1023 nodes examined
  the "BST" is a linked list standing on its side
```

- Balanced height: floor(log2 n) - the complete-tree formula of Section 6.2, because packing nodes tightly minimises height.
- The gap grows without bound: 20 vs 1,000,000 at a million keys - O(log n) vs O(n) is not a technicality.
- Average over random insertion orders is also O(log n) - the disaster needs specifically sorted input (or bad luck).

**Solved example - cost of an insertion sequence (exam form):** worked slowly, step by step.

1. Question: keys 1, 2, 3, 4, 5, 6, 7 are inserted into an empty BST in that order. What is the height, and how many comparisons does inserting the 7th key take?
2. Every new key is larger than all before it, so every insert walks to the rightmost position: the tree is a right-skewed chain 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7.
3. Height = n - 1 = 6 (edges down the chain).
4. Inserting 7: compare with 1, 2, 3, 4, 5, 6 - the walk examines all 6 existing nodes, then hangs 7 as the new rightmost leaf.
5. Final answer: height 6, and the 7th insert examines 6 nodes (O(n)). Inserting the SAME keys in the order 4, 2, 6, 1, 3, 5, 7 would build a perfect tree of height 2 - the shape is the order's fault, not the data's.

**GATE-level points:** what the exam does with this topic.

- Know both heights cold: balanced floor(log2 n), skewed n - 1; and that operation cost = O(height).
- Numericals are exact: n = 1023 balanced -> height 9, at most 10 nodes per search; n = 1023 skewed -> 1023 nodes worst case.
- The balance motivation is stated as a fact: self-balancing trees (AVL, red-black) keep height O(log n) by rotations - recognising the names is enough here.
- 'Worst case of BST search' as an option: O(n), never O(log n) - the log is the BALANCED promise.

**Common mistakes:** avoid these and half the wrong options die.

- Quoting O(log n) as the BST's worst case - it is the balanced/average case; the worst case is the skewed chain's O(n).
- Blaming the data - the insertion ORDER builds the shape; identical key sets give both extremes depending on order.
- Counting comparisons off by one: a path of h edges visits h + 1 nodes; know which the question asks.
- Believing a small number of insertions 'can't skew' - even 3 sorted keys already produce a chain.

> **Quick revision:** *All BST operations cost O(h). Balanced: h = floor(log2 n) -> O(log n) (1023 nodes: height 9, <= 10 nodes per search). Skewed chain (sorted insertions): h = n - 1 -> O(n). The shape is the insertion order's fault - this is the balance motivation behind AVL and red-black trees.*

## Chapter 6 Summary and Revision

The chapter compressed: definitions collected from all six lessons, the counting and structure rules that decide tree questions, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Full step-by-step solutions follow in the next project step.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Root** | the single node with no parent; the top of the tree. |
| **Parent / child** | an edge joins them; the node above is the parent, the node below is the child. |
| **Sibling** | nodes sharing the same parent. |
| **Leaf** | a node with no children (degree 0) - a dead end of the structure. |
| **Internal node** | a node with at least one child (every non-leaf). |
| **Degree of a node** | the number of children it has (not the number of edges). |
| **Depth of a node** | edges on the path from the ROOT down to the node. |
| **Height of a node** | edges on the longest downward path from the NODE to a leaf; the tree's height is the root's height; a single node has height 0. |
| **Subtree** | any node together with all its descendants - a smaller tree inside the tree. |
| **Edge** | one parent-child link; a tree with n nodes has n - 1 edges. |
| **Binary tree** | a tree where every node has at most two children: a left child and a right child (positions matter). |
| **Full binary tree** | every node has either 0 or 2 children - nobody has exactly one. |
| **Complete binary tree** | every level is completely full except possibly the last, which is filled from the left with no gaps; n nodes give height floor(log2 n). |
| **Perfect binary tree** | all levels completely full: height h means exactly 2^(h+1) - 1 nodes; every leaf at the same level. |
| **Skewed binary tree** | every internal node has exactly one child, all on one side: a chain; height n - 1 for n nodes - the worst shape. |
| **Level capacity 2^i** | level i of a binary tree holds at most 2^i nodes (root level 0: 1 node, then 2, 4, 8...). |
| **Balanced** | informally: close to complete - short and bushy, height near log2 n; the shape fast structures maintain. |
| **Traversal** | visiting every node of a tree exactly once, in a defined order. |
| **Inorder (LNR)** | left subtree, then the node, then the right subtree. |
| **Preorder (NLR)** | the node first, then left subtree, then right subtree. |
| **Postorder (LRN)** | left subtree, right subtree, then the node last. |
| **Level order** | level by level, top to bottom, left to right within a level; the queue-driven traversal. |
| **Traversal order string** | the sequence of keys a traversal prints - what exam questions ask you to produce. |
| **Position rule** | where the node is processed: N first = preorder, middle = inorder, last = postorder. |
| **Rebuild** | reconstructing the tree from traversal strings. |
| **Root from preorder** | the first symbol of a preorder string is the tree's root (postorder's last symbol is the same root). |
| **Split inorder** | cutting the inorder string at the root: the left part is the left subtree's inorder, the right part the right subtree's. |
| **Uniqueness** | preorder + inorder (or postorder + inorder) determine exactly one binary tree. |
| **Counting possibilities** | when the record is insufficient - preorder alone, or preorder + postorder - the number of possible trees follows the Catalan numbers: 1, 1, 2, 5, 14, 42... for n = 0, 1, 2, 3, 4, 5 nodes. |
| **Binary search tree (BST)** | a binary tree whose keys satisfy the BST property at every node. |
| **BST property** | all left-subtree keys < node key < all right-subtree keys, holding for ENTIRE subtrees, not just immediate children. |
| **Insert path** | the root-to-leaf walk a new key follows: smaller -> left, larger -> right, until an empty child slot is found. |
| **Delete cases** | leaf: remove it; one child: bypass it; two children: replace the key by the inorder successor, then delete the successor node. |
| **Inorder successor** | the node that follows in sorted order: the leftmost (smallest) node of the right subtree. |
| **Sorted inorder** | the BST's signature: its inorder traversal lists the keys in ascending order. |
| **Search path** | the same guided walk as insertion: each comparison discards one whole subtree. |
| **Skewed chain** | a BST that has degenerated into a chain - height n - 1, all operations O(n). |
| **O(log n) vs O(n)** | the balanced-vs-skewed cost gap for search/insert/delete; the entire reason for caring about shape. |
| **Best case** | a perfectly balanced tree: height floor(log2 n), comparisons bounded by height + 1. |
| **Worst case** | sorted (or reverse-sorted) insertion order: the chain, n comparisons for the last key. |
| **Balance motivation** | the observation that a BST is only as fast as it is short - implemented by self-balancing BSTs (AVL trees, red-black trees), treated in later coursework. |
| **Tree** | a connected, acyclic structure with one root - the branching structure everything non-linear is built on. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **A tree with n nodes has n - 1 edges** | every node except the root has exactly one parent edge. |
| **In any binary tree: leaves = two-child nodes + 1, i.e. n0 = n2 + 1** | the most-asked counting identity; derive it from edges = n - 1 = n1 + 2*n2. |
| **Maximum nodes at level i of a binary tree: 2^i (root is level 0)** | levels double: 1, 2, 4, 8, ... |
| **Maximum nodes in a binary tree of height h: 2^(h+1) - 1 (height = edges on the longest path)** | add the level capacities; a single node has height 0. |
| **Minimum nodes for height h: h + 1 (a skewed chain); a complete binary tree with n nodes has height floor(log2 n)** | the two extremes: chain and packed. |
| **Inorder: L N R; preorder: N L R; postorder: L R N; level order: queue, level by level** | the node's position in the recursive line decides which. |
| **Root from preorder = the FIRST symbol; root from postorder = the LAST symbol; then split inorder at the root** | preorder + inorder (or postorder + inorder) rebuilds the tree uniquely; preorder + postorder alone do not. |
| **BST property: every left subtree key < node key < every right subtree key** | holds for WHOLE subtrees, not just the immediate children. |
| **BST inorder traversal prints the keys in sorted order** | the quick check for 'is this a BST'. |
| **BST delete with two children: replace by the inorder predecessor or successor, then delete that node** | the standard exam procedure; successor = leftmost node of the right subtree. |
| **Balanced BST: height ~ log2 n, search/insert/delete O(log n); skewed BST: a chain, O(n)** | insertion order decides the shape; sorted input is the disaster. |

### Important concepts

- Tree words: root (no parent), leaf (no children), height (edges down), depth (edges from root), degree (children count).
- A tree with n nodes has n - 1 edges; in binary trees leaves outnumber two-child nodes by exactly one.
- Binary tree shapes - full (0 or 2 children), complete (packed levels), perfect (all full), skewed (chain) - and their costs.
- Levels hold up to 2^i nodes; a height-h tree holds up to 2^(h+1) - 1; a complete tree of n nodes has height floor(log2 n).
- The three recursive traversals differ only in when the node is printed; level order is the queue-driven one.
- Preorder + inorder rebuild a unique binary tree: the preorder root splits the inorder string into the two subtrees.
- The BST property organises keys for binary search: each comparison discards a whole subtree.
- BST inorder is sorted - the fastest structural check in the subject.
- BST deletion has three cases; the two-children case borrows the inorder successor (or predecessor).
- The shape a BST takes depends on the insertion order: sorted input builds a chain, balanced input builds a short tree - hence self-balancing trees exist.

### Common mistakes

- Confusing height with depth: height looks DOWN from a node, depth looks UP from the root; only for the root are both the same number.
- Counting nodes instead of edges in height/depth (answers off by one everywhere).
- Calling any bottom node a leaf - a leaf has NO children; a node with one child far below is internal, not a leaf.
- Forgetting the root is the ONLY parentless node; a 'forest' with two roots is not one tree.
- Mixing up full and complete: full constrains the NUMBER of children per node (0 or 2); complete constrains the POSITIONS of the last level's nodes.
- Assuming every complete tree is full - a left-leaning complete tree of 4 nodes has a one-child node (not full).
- Writing the maximum at level i as 2^(i+1) or 2^i - 1 - the level maximum is exactly 2^i (root = level 0 = 1 node).
- Forgetting left/right matter: a node's empty left child with a filled right child is legal in a binary tree but breaks completeness.
- Swapping the position rule - printing the node at the wrong moment silently turns inorder into preorder.
- Doing level order with a stack (or the recursive orders with a queue) - the tools are not interchangeable.
- Forgetting the right subtree of C: F is C's LEFT child; level order reads B C then D E F - eyes skip nodes that are not drawn symmetric.
- Believing inorder is always sorted - it is sorted only on a BST (Section 6.5); on a general tree it is just an order.
- Taking the root from the FRONT of postorder (or the END of preorder) - the root is first in preorder, last in postorder.
- Splitting inorder at the wrong occurrence - keys are distinct in these questions, but only if you read them as distinct; if a question allows equal keys, the rebuild is not unique.
- Miscounting the preorder pieces: the left subtree's preorder length MUST equal the left side's inorder length.
- Believing preorder + postorder is enough - single-child nodes are ambiguous without inorder.
- Checking only immediate children for the BST property - it must hold for every key in the whole subtree.
- Picking the wrong replacement in deletion: the successor is the LEFTMOST node of the RIGHT subtree (not just the right child, not the largest key).
- Forgetting the successor delete: after copying its key, the successor node itself must still be removed - otherwise the key exists twice.
- Assuming a fixed tree shape - the insertion ORDER decides it, which is the whole point of Section 6.6.
- Quoting O(log n) as the BST's worst case - it is the balanced/average case; the worst case is the skewed chain's O(n).
- Blaming the data - the insertion ORDER builds the shape; identical key sets give both extremes depending on order.
- Counting comparisons off by one: a path of h edges visits h + 1 nodes; know which the question asks.
- Believing a small number of insertions 'can't skew' - even 3 sorted keys already produce a chain.
- Answering tree questions without drawing the tree - every lesson of this chapter assumes a picture on paper.

### GATE examination notes

- Five question families: counting identities (n-1, n0 = n2+1, 2^i, 2^(h+1)-1, floor(log2 n)), traversal strings, rebuild-from-traversals, BST insert/delete traces, and height/cost analysis.
- The rebuild procedure is asked backwards too: 'which traversals are sufficient?' - any pair containing INORDER, not the preorder+postorder pair.
- BST traces are decided by the property, never by memorised answers: draw the tree after every operation.
- Heaps (Chapter 7) are complete trees - the floor(log2 n) height formula bridges the two chapters.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) A tree has 40 nodes. How many edges does it have?

- (A) 39
- (B) 40
- (C) 41
- (D) 79

**Q2.** (E) In the tree below, which node is the PARENT of F?

- (A) A
- (B) B
- (C) C
- (D) E

```text
      A
     / \
    B   C
   / \   \
  D   E   F
```

**Q3.** (M) A binary tree has 5 nodes with two children. How many leaves does it have?

- (A) 4
- (B) 5
- (C) 6
- (D) 7

**Q4.** (M) What is the MAXIMUM number of nodes in a binary tree of height 3?

- (A) 8
- (B) 15
- (C) 16
- (D) 31

**Q5.** (M) What is the postorder traversal of the tree below?

- (A) D E B C A
- (B) A B D E C
- (C) D B E A C
- (D) D E B A C

```text
      A
     / \
    B   C
   / \
  D   E
```

**Q6.** (H) Given the preorder and inorder strings of a binary tree with distinct keys, how many different binary trees can be built?

- (A) exactly 1
- (B) 2
- (C) 5
- (D) depends on the keys

**Q7.** (M) Which traversal of a binary search tree prints the keys in sorted order?

- (A) preorder
- (B) inorder
- (C) postorder
- (D) level order

**Q8.** (H) A BST node has two children. The standard deletion replaces its key with...

- (A) its left child's key
- (B) the inorder successor's key
- (C) the root's key
- (D) the largest key in the whole tree

**Q9.** (M) The keys 10, 20, 30 are inserted into an empty BST in that order. What shape results?

- (A) a balanced tree
- (B) a right-skewed chain
- (C) a left-skewed chain
- (D) a perfect tree

**Q10.** (H) A balanced BST holds 1023 nodes. What is its height, and at most how many nodes does one search examine?

- (A) height 9, at most 10
- (B) height 10, at most 10
- (C) height 9, at most 9
- (D) height 10, at most 11

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **A** | n - 1 edges always; every node but the root has one parent edge. |
| 2 | **C** | F hangs from C's right side. |
| 3 | **C** | n0 = n2 + 1 = 5 + 1 = 6. |
| 4 | **B** | 2^(3+1) - 1 = 15. |
| 5 | **A** | LRN: left subtree (D, E, B), right subtree (C), root (A) last. |
| 6 | **A** | preorder + inorder determine the tree uniquely. |
| 7 | **B** | L-N-R visits keys in ascending order in a BST. |
| 8 | **B** | the inorder successor (leftmost node of the right subtree) keeps the BST property; the predecessor works too. |
| 9 | **B** | each new key is larger, so every insert walks right: a chain. |
| 10 | **A** | floor(log2 1023) = 9; a search walks one path, at most height + 1 = 10 nodes. |

</details>
