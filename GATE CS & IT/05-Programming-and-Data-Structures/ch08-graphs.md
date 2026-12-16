# Chapter 8 - Graphs - Structures that Connect

> Subject: Programming and Data Structures (Section 4)
> Place in the textbook: Part C, Units C1 and C2 - Non-Linear Data Structures
> Follows: the approved chapter structure (Step 3)
> Prepared: 15 December 2026

A linked list is a line; a tree is a branching line. A graph gives up even the branching rule: any item may connect to any other. That freedom makes graphs the subject's most general structure - and the last one to store, to count and to walk.

How this chapter works: six lessons. First the vocabulary, then the two counting laws (degrees, handshake, maximum edges), then the two standard computer storages (adjacency matrix and adjacency list), the rule for choosing between them, and finally the two walking styles - BFS and DFS - which reunite this chapter with the queue and the stack of Chapter 4.

Prerequisites: linked lists (Chapter 5 - the adjacency list is an array of them), queues and stacks (Chapter 4 - BFS and DFS run on them), and trees (Chapter 6 - a tree is exactly a connected graph with no cycles, a fact this chapter uses freely).

## Section 8.1 - Graph Words

Graphs have their own vocabulary, and like tree words (Section 6.1) every later lesson depends on it. One running example graph G carries the whole chapter - learn its shape once and reuse it everywhere.

**What it means:** a graph G = (V, E) is a set V of vertices (the items) and a set E of edges (the connections between pairs). Edges may be undirected (two-way: A-B means reachable both ways) or directed - a digraph, whose one-way edges are called arcs. A weight on an edge is a number attached to it (a distance, a cost). A simple graph has no self-loops and no parallel edges - one edge per pair at most.

**Why it is needed:** graphs model anything made of things and connections: cities and roads, people and friendships, web pages and links, tasks and dependencies. Every structure met so far is a special graph - a linked list is a chain, a tree is a connected acyclic graph - so graph vocabulary is the subject's lingua franca.

**How it works:** draw vertices as dots and edges as lines (arrows for a digraph). Two vertices joined by an edge are adjacent (neighbours). A path is a sequence of edges leading from one vertex to another; a cycle is a path that returns to its start; a graph is connected when every pair has a path between them. A tree is a connected acyclic graph - the exact graph restatement of Chapter 6.

**The running example G, undirected and simple:**

```text
G :  V = {A, B, C, D, E}     5 vertices
     E = {A-B, A-C, B-D, C-D, C-E}     5 edges

        A ---- B
        |      |
        C ---- D
         \
          E

A is adjacent to B and C (not to D).
Path A to E :  A - C - E.
Cycle in G  :  A - B - D - C - A  (length 4).
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Vertex** | an item of the graph (a node); the set of vertices is V. |
| **Edge** | a connection between two vertices; the set of edges is E; joins adjacent vertices. |
| **Adjacent (neighbour)** | two vertices joined by an edge. |
| **Undirected graph** | every edge works both ways: A-B is one street between A and B. |
| **Digraph (directed graph)** | edges are arcs with a direction: A->B does not imply B->A. |
| **Weight** | a number attached to an edge (distance, cost, capacity); a weighted graph has them. |
| **Simple graph** | no self-loops (edge A-A) and no parallel (duplicate) edges. |
| **Path** | a sequence of edges from one vertex to another. |
| **Cycle** | a path that starts and ends at the same vertex. |
| **Connected** | every vertex reachable from every other by some path. |
| **Tree = connected acyclic graph** | connected, no cycles, and therefore exactly V - 1 edges (Chapter 6's structure, seen as a graph). |

**Simple example:** logic first - the definitions are visual: adjacency needs one edge, a path may reuse nothing (in a simple path), a cycle needs a way back.

**Reading G like a map:**

```text
Is A adjacent to C?   edge A-C exists -> YES.
Is A adjacent to D?   no edge A-D     -> NO.
Path from B to E?     B - D - C - E  (or B-A-C-E).
Cycle through E?      E has one edge; leaving E needs
                      the same edge back -> none.
Is G connected?       every vertex reaches every other -> YES.
```

- One example graph, three structures inside: G itself (5 edges, has a cycle), G minus edge B-D (4 edges - a TREE), G plus edge A-D (a chord - two cycles share it).
- Direction changes everything: in a digraph the path question becomes one-way - the next solved example shows the same connections failing to connect.
- The tree definition bridges chapters: connected + acyclic forces exactly V - 1 edges, so 'is this graph a tree?' is a counting question (Section 8.2).

**Solved example - is this graph a tree? (counting decides):** worked slowly, step by step.

1. Question: G has 5 vertices and 5 edges (A-B, A-C, B-D, C-D, C-E). Is G a tree? If not, which single edge can be removed to make it one?
2. A tree = connected acyclic graph, and on V vertices a tree has exactly V - 1 = 4 edges.
3. G has 5 edges and is connected - one too many: connected with V edges must contain a cycle. Indeed A-B-D-C-A is a cycle.
4. Remove any edge of that cycle - say B-D: 5 vertices, 4 edges, still connected (B still reaches D via B-A-C-D), no cycles left.
5. Final answer: G is not a tree (a cycle exists); removing B-D (or any one cycle edge) leaves a tree - connected, acyclic, V - 1 edges.

**Solved example - the same edges, now directed (a digraph reading):** worked slowly, step by step.

1. Question: the digraph has arcs A->B, A->C, B->D, C->D, C->E. Is there a directed path from A to E? From D to A?
2. A to E: A->C then C->E - two arcs, a valid directed path.
3. D to A: D has NO outgoing arc (D only receives B->D and C->D) - every walk from D is dead immediately.
4. Note the contrast: the undirected version connects D back to A through the same picture - direction deleted the route.
5. Final answer: A to E yes (A->C->E); D to A no. In a digraph, reachability is one-way unless arcs come in pairs.

**GATE-level points:** what the exam does with this topic.

- Vocabulary appears inside bigger questions: 'adjacent', 'incident', 'connected', 'cycle' are never defined in the paper - they are assumed known.
- The tree = connected acyclic graph equivalence is asked directly and used in counting questions (V - 1 edges).
- Weighted graphs in this subject mostly serve Dijkstra/Prim (later subjects); here only the storage of weights matters (Section 8.3).

**Common mistakes:** avoid these and half the wrong options die.

- Treating a drawn edge as directed - unless the question says digraph or draws arrowheads, edges are undirected.
- Confusing path with adjacency: a path may pass through other vertices; adjacency is one direct edge.
- Calling any closed walk a simple cycle - a cycle should not repeat vertices (except the start/end).
- Forgetting a tree IS a graph - tree properties (V - 1 edges) answer graph questions about trees.

> **Quick revision:** *Graph G = (V, E): vertices + edges; undirected vs digraph (arcs, one-way); weights on edges; simple = no self-loops, no parallel edges. Adjacent = directly joined; path = edge sequence; cycle = returning path; connected = everything reachable. A tree is a connected acyclic graph with exactly V - 1 edges.*

## Section 8.2 - Degrees and Counting

Graph questions love counting: how many edges can there be, how many must there be, what do the degrees add up to? Two laws - the handshake rule and the complete-graph maximum - decide almost all of them.

**What it means:** the degree of a vertex is the number of edge-ends at it (how many edges touch it). The handshake rule: the sum of degrees of all vertices = 2E, because every edge contributes exactly one end to each of its two vertices. The maximum edge counts: an undirected simple graph on V vertices has at most V(V-1)/2 edges; a directed one at most V(V-1) - the complete-graph counts.

**Why it is needed:** these are the identities exam questions are built from: given all degrees, find E; given V, bound E; spot an impossible degree sequence. One multiplication answers each - after the law is known.

**How it works:** shake hands: each edge is a handshake between two vertices - counted once at each side, so the degree total is twice the edge count. The maximum is the complete graph K(V): every pair joined, so the number of pairs: V choose 2 = V(V-1)/2; directed arcs count ordered pairs: V(V-1).

**The laws on the running example G:**

```text
degrees:  A:2   B:2   C:3   D:2   E:1

handshake: 2 + 2 + 3 + 2 + 1 = 10 = 2E
           -> E = 10 / 2 = 5   (G indeed has 5 edges)

maximum for V = 5 vertices (the complete graph K5):
           undirected: V(V-1)/2 = 5*4/2 = 10 edges
           directed  : V(V-1)   = 5*4   = 20 arcs

G uses 5 of the 10 possible undirected edges.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Degree** | the number of edges touching a vertex; of C in G: A-C, C-D, C-E -> 3. |
| **Handshake rule** | sum of degrees = 2E: every edge counts at both its ends. |
| **Complete graph K(V)** | every pair of vertices joined by an edge; the densest simple graph possible. |
| **Maximum edges** | undirected simple: V(V-1)/2; directed: V(V-1) - the complete-graph counts. |
| **Isolated vertex** | degree 0: no edges touch it. |
| **Odd-degree fact** | the number of odd-degree vertices is always EVEN (a direct corollary of the handshake rule). |
| **Bipartite idea** | vertices split into two groups with every edge crossing between the groups; equivalent to 2-colourability; no odd cycle can exist in a bipartite graph. |

**Simple example:** logic first - the handshake rule turns a degree list into an edge count and back: divide the total by 2.

**From degrees to edges, and the impossible list:**

```text
degrees (6 vertices): 4, 3, 3, 2, 2, 1, 1
sum = 16 = 2E  ->  E = 8 edges.

sanity check: V = 6 -> max = 6*5/2 = 15 >= 8  OK.

impossible list: 3, 3, 3  (three vertices only)
sum = 9 = 2E -> E = 4.5: NOT an integer -
no graph has an odd degree sum (odd number of
odd degrees can never happen).
```

- The parity check is free: an odd sum of degrees is impossible in ANY graph - a favourite 'which list is invalid' option.
- K4 has 4*3/2 = 6 edges; K5 has 10; the complete graph's edges are V-choose-2, and every vertex in K(V) has degree V-1.
- In a digraph, count separately: in-degree (arcs arriving) and out-degree (arcs leaving); the sum of out-degrees = sum of in-degrees = E.

**Solved example - the bipartite idea on G (the two-colour test):** worked slowly, step by step.

1. Question: is G (edges A-B, A-C, B-D, C-D, C-E) bipartite?
2. Try to 2-colour: put A red; its neighbours B and C must be blue.
3. B's neighbour D: D touches blue B, so D is red. C's neighbours D and E: D already red (consistent), E touches blue C so E is red.
4. Colouring found: red = {A, D, E}, blue = {B, C}. Check every edge crosses: A-B, A-C, B-D, C-D, C-E - all red-blue. YES, bipartite.
5. Why it worked: G's only cycle A-B-D-C-A has even length (4) - and bipartite graphs are exactly the graphs with no odd cycle.

**Solved example - maximum edges and the impossible list:** worked slowly, step by step.

1. Question: (a) What is the maximum number of edges of a simple graph on V = 6 vertices, undirected and directed? (b) Is the degree list 3, 3, 2, 2, 1 (5 vertices) realisable?
2. (a) Undirected maximum: V(V-1)/2 = 6*5/2 = 15 (the complete graph K6). Directed maximum: V(V-1) = 30 ordered arcs.
3. (b) Parity first: sum = 3+3+2+2+1 = 11 - ODD.
4. An odd sum violates the handshake rule (sum must equal 2E, an even number): no graph, however drawn, has an odd degree total.
5. Final answer: (a) 15 and 30; (b) impossible - reject by parity in one line, before trying to draw anything.

**GATE-level points:** what the exam does with this topic.

- Handshake numericals come in two flavours: sum of degrees given -> E = sum/2; E given -> the degree total is 2E (spot the wrong listed sum).
- Max-edge questions are direct formula answers: V(V-1)/2 and V(V-1); memorise both WITH the directed/undirected distinction.
- The even-odd-degree fact: 'a graph has 3 vertices of odd degree' is always FALSE - instantly.
- Bipartite appears as the 2-colouring / no-odd-cycle test; the smallest non-bipartite graph is the triangle.

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting the factor 2: sum of degrees is 2E, not E (each edge was counted twice).
- Using V(V-1) for an undirected graph - that counts every edge twice (both directions); undirected maximum is V(V-1)/2.
- Counting a self-loop as degree 1 - a self-loop contributes 2 to the degree (both ends at the same vertex); simple graphs have none anyway.
- Assuming the degree sum must be even for each vertex - only the TOTAL is even; individual degrees can be odd (an even number of them).

> **Quick revision:** *Degree = edges at a vertex. Handshake: sum of degrees = 2E. Max edges: undirected V(V-1)/2, directed V(V-1) (complete graph counts). Number of odd-degree vertices is even. Bipartite = 2-colourable = no odd cycle. G's degrees 2,2,3,2,1 sum to 10 = 2 x 5 edges.*

## Section 8.3 - Adjacency Matrix

How does a graph live in a computer? Answer one: a V x V grid of 0s and 1s - the adjacency matrix. Simple, uniform, and instant to query; the price is memory that grows with the square of the vertices.

**What it means:** number the vertices 0..V-1 (or A=1..E=5 in the running example); the adjacency matrix is a 2-D array where matrix[i][j] = 1 if an edge joins i and j, 0 otherwise. For a weighted graph the cell holds the weight instead of 1.

**Why it is needed:** the matrix gives an O(1) edge check: 'is there an edge A-C?' is one array read, no searching. The degree of a vertex is its row's sum. And the whole graph sits in one plain 2-D array (Chapter 3's structure) - no pointers anywhere.

**How it works:** for an undirected graph, every edge A-B sets TWO cells: matrix[A][B] = matrix[B][A] = 1 - so the undirected adjacency matrix is symmetric: matrix[i][j] = matrix[j][i] always. The space cost is O(V^2) - the V x V grid - no matter how few edges exist.

**G's adjacency matrix (A..E as 1..5):**

```text
        A  B  C  D  E
    A [ 0  1  1  0  0 ]      edges: A-B, A-C,
    B [ 1  0  0  1  0 ]             B-D, C-D, C-E
    C [ 1  0  0  1  1 ]
    D [ 0  1  1  0  0 ]
    E [ 0  0  1  0  0 ]

mirror-symmetric across the diagonal (undirected!)
row sums = degrees: A:2, B:2, C:3, D:2, E:1
matrix[A][C] = 1 (edge),  matrix[A][D] = 0 (no edge)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Adjacency matrix** | the V x V array storing 1/0 (or a weight) per vertex pair. |
| **matrix[i][j]** | the cell for the pair i, j: 1 = edge present, 0 = absent. |
| **Symmetric matrix** | an undirected graph's matrix obeys matrix[i][j] = matrix[j][i]; only half of it is free information. |
| **O(1) edge check** | 'is there an edge?' answered by one array access - the matrix's superpower. |
| **O(V^2) space** | the V x V cells, whether the graph holds V(V-1)/2 edges or none. |
| **Row sum = degree** | counting the 1s in a vertex's row gives its degree. |

**Simple example:** logic first - the matrix is the edge set written as a grid: each edge lights up two mirrored cells; everything else is 0.

**Code (build G's matrix and read degrees from it):**

```text
#include <stdio.h>
int m[6][6];              /* 1-based: index 0 unused */

void addEdge(int u, int v) {
    m[u][v] = 1;
    m[v][u] = 1;          /* undirected: BOTH cells */
}
int main() {
    int i, j, deg, sum = 0;
    addEdge(1,2); addEdge(1,3); addEdge(2,4);
    addEdge(3,4); addEdge(3,5);
    for (i = 1; i <= 5; i++) {
        deg = 0;
        for (j = 1; j <= 5; j++) deg += m[i][j];
        printf("degree of %c: %d\n", 'A'+i-1, deg);
        sum += deg;
    }
    printf("sum of degrees: %d (= 2E -> E = %d)\n",
           sum, sum / 2);
    return 0;
}
```

**Output:**

```text
degree of A: 2
degree of B: 2
degree of C: 3
degree of D: 2
degree of E: 1
sum of degrees: 10 (= 2E -> E = 5)
```

- The handshake rule reappears as code: the sum of all matrix cells is 2E (each edge lights exactly two cells).
- A digraph's matrix is NOT symmetric: arc A->B sets only m[A][B]; rows then sum to out-degrees, columns to in-degrees.
- Weighted graphs store the weight in the cell (and 0 or a large sentinel for 'no edge') - same grid, numbers instead of 1s.

**Solved example - build the matrix, then read it back:** worked slowly, step by step.

1. Question: a graph has vertices A, B, C, D and edges A-B, B-C, C-A, plus D isolated. Write its adjacency matrix; then use it to find E and the degree of B.
2. Fill: A-B sets (A,B),(B,A); B-C sets (B,C),(C,B); C-A sets (C,A),(A,C); D touches nothing.
3. Matrix rows: A: [0,1,1,0], B: [1,0,1,0], C: [1,1,0,0], D: [0,0,0,0] - symmetric, and D's zero row marks the isolated vertex.
4. Count edges: total 1s = 6, each edge counted twice -> E = 6/2 = 3. Degree of B: row sum = 2.
5. Final answer: the matrix above; E = 3; degree(B) = 2. One grid, all three answers - no drawing needed.

**GATE-level points:** what the exam does with this topic.

- Matrix questions test three facts: symmetry (undirected), row sum = degree, and total 1s = 2E.
- The O(1) edge check vs O(V^2) space trade is asked as a statement pair - Section 8.5 turns it into a choice.
- A symmetric check catches typos in hand-built matrices: if m[i][j] != m[j][i] in an undirected graph, the matrix is wrong.

**Common mistakes:** avoid these and half the wrong options die.

- Setting only one cell for an undirected edge - BOTH matrix[u][v] and matrix[v][u] must be 1.
- Indexing off by one: the running example uses 1..V; code often uses 0..V-1 - match the question's indexing.
- Believing the diagonal holds meaning - in a simple graph it is all 0s (no self-loops).
- Expecting the matrix to be symmetric for digraphs - directed edges break the mirror.

> **Quick revision:** *Adjacency matrix: V x V grid; matrix[i][j] = 1 (or weight) for an edge, 0 otherwise. Undirected -> symmetric (both cells set). O(1) edge check; O(V^2) space; row sum = degree; total 1s = 2E. Digraph: one cell per arc, no symmetry.*

## Section 8.4 - Adjacency List

Storage answer two: one list per vertex holding that vertex's neighbours. Where the matrix spends V x V cells, the list spends only what the edges actually need - which is why almost every serious graph program chooses it.

**What it means:** an adjacency list is an array of V entries; entry i is a list of neighbours - every vertex j adjacent to i appears once in i's list. Each vertex's list has exactly its degree's length: degree-length lists.

**Why it is needed:** real graphs are usually sparse - far from the V(V-1)/2 maximum. The matrix of 1000 vertices and 2000 edges pays 1,000,000 cells to store 2000 facts; the list pays V + E. The adjacency list is also Chapter 5's linked list doing real work: an array of list heads, one chain per vertex.

**How it works:** for each edge A-B, insert B into A's list and A into B's list (both directions - an undirected edge lives in two lists). Total list entries: sum of degrees = 2E. To find whether i and j are adjacent, walk i's list: cost O(degree) - the trade against the matrix's O(1).

**G's adjacency list:**

```text
A -> [B, C]
B -> [A, D]
C -> [A, D, E]
D -> [B, C]
E -> [C]

each list's length = that vertex's degree (2,2,3,2,1)
total entries = 2+2+3+2+1 = 10 = 2E   (handshake!)
space: V + E = 5 + 5 = 10 entries (+ 5 list heads)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Adjacency list** | an array of V lists; entry i holds all vertices adjacent to i. |
| **List of neighbours** | the list hanging at one vertex - the exact set of its direct connections. |
| **O(V+E) space** | V list heads plus 2E entries (undirected) or E entries (digraph) - the sparse graph's budget. |
| **Degree-length lists** | each list's length equals its vertex's degree - a quick self-check on hand-built lists. |
| **Edge find costs O(degree)** | checking 'is j adjacent to i?' walks i's list; in a dense graph that list is long. |
| **Out-neighbours** | in a digraph, the list holds only the heads of arcs LEAVING the vertex (in-neighbours need a second list or a reversed graph). |

**Simple example:** logic first - each edge writes itself into exactly two lists, so the total number of list entries is always 2E in an undirected graph.

**Code (build G's lists and count the entries):**

```text
#include <stdio.h>
int main() {
    /* lists written as arrays for reading ease */
    int A[] = {2, -1, -1};      /* A -> B, C           */
    int B[] = {0, 3, -1};       /* B -> A, D           */
    int C[] = {0, 3, 4};        /* C -> A, D, E        */
    int D[] = {1, 2, -1};       /* D -> B, C           */
    int E[] = {2, -1, -1};      /* E -> C              */
    int *lists[5] = {A, B, C, D, E};
    int sizes[5]  = {2, 2, 3, 2, 1};
    int i, j, total = 0;
    for (i = 0; i < 5; i++) {
        printf("degree of %c: %d\n", 'A'+i, sizes[i]);
        total += sizes[i];
    }
    printf("total entries: %d (= 2E -> E = %d)\n",
           total, total / 2);
    return 0;
}
```

**Output:**

```text
degree of A: 2
degree of B: 2
degree of C: 3
degree of D: 2
degree of E: 1
total entries: 10 (= 2E -> E = 5)
```

- The handshake rule IS the space count: total entries 2E, so the list storage is O(V+E) - vertices for the heads, edges for the entries.
- The matrix needed 25 cells for G; the list needs 10 entries + 5 heads - and the gap explodes as V grows with few edges.
- For a digraph, each arc appears in exactly ONE list (the tail's), so total entries = E.

**Solved example - sizing the storage before building it:** worked slowly, step by step.

1. Question: an undirected graph has V = 6 vertices and E = 7 edges. (a) How many entries do its adjacency lists hold in total? (b) How many cells would its adjacency matrix need?
2. (a) Each of the 7 edges appears in two lists: 2E = 14 entries (plus 6 heads).
3. (b) The matrix always pays V x V = 36 cells - full stop, edges or none.
4. Check both against the maximum: complete K6 would need 15 edges = 30 entries vs the same 36 cells - the matrix only wins near the maximum.
5. Final answer: (a) 14 entries; (b) 36 cells. For any E below about V/2 the list is already smaller - the sparse reality of Section 8.5.

**GATE-level points:** what the exam does with this topic.

- List questions are counting questions: total entries = 2E (undirected) or E (directed); list length = degree; the array size = V.
- The edge-find cost O(degree) vs the matrix's O(1) is asked as the mirrored trade - know both directions.
- Space O(V+E) is the phrase to quote; on sparse graphs it is near-linear while O(V^2) explodes - the numericals do the arguing.

**Common mistakes:** avoid these and half the wrong options die.

- Storing an undirected edge in only ONE list - it belongs in both endpoints' lists (2E entries).
- Writing the space as O(E) and forgetting the V heads - the full budget is O(V+E).
- Assuming adjacency lists are ordered - the neighbours appear in whatever order they were inserted (unless sorted deliberately).
- Reading a list as 'the vertices reachable from i' - only DIRECT neighbours are listed, not paths.

> **Quick revision:** *Adjacency list: array of V lists; each holds that vertex's neighbours; length = degree. Undirected edge -> appears in two lists; total entries 2E; space O(V+E). Edge find: walk the list, O(degree). Digraph: one entry per arc (out-neighbours).*

## Section 8.5 - Comparing the Two

Matrix or list? The graph's density decides. This lesson puts the two storages side by side and states the choice rule that exam questions and real programs both follow.

**What it means:** a dense graph's E is close to the maximum V(V-1)/2 (most pairs joined); a sparse graph's E is close to V (few pairs joined). The choice rule: dense graphs (or small V) -> adjacency matrix, for its O(1) edge check and simple code; sparse graphs -> adjacency list, for its O(V+E) space.

**Why it is needed:** choosing wrong is expensive in both directions: a matrix on a sparse 10,000-vertex, 20,000-edge graph wastes 100,000,000 cells on mostly 0s; a list on a dense graph pays pointer overhead per entry while the matrix would have been smaller anyway. Storage is an engineering decision, not a habit.

**How it works:** compare the budget: matrix cells = V^2; list entries = V + 2E. When 2E approaches V^2 (dense), the two storages cost about the same and the matrix's O(1) edge check wins. When E is small (sparse), the list wins by orders of magnitude - and iterating a vertex's neighbours (the daily operation of traversal) walks one short list instead of scanning V matrix cells.

| Property | Adjacency matrix | Adjacency list |
| --- | --- | --- |
| Space | O(V^2) - always | O(V+E) - pays for real edges |
| Is there an edge (u, v)? | O(1) - one array access | O(degree) - walk u's list |
| List all neighbours of u | O(V) - scan the row | O(degree) - the list IS them |
| Best for | dense graphs, small V, quick edge checks | sparse graphs, traversals, large V |
| Undirected storage | symmetric V x V grid | each edge in two lists (2E entries) |

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Dense graph** | E close to the maximum V(V-1)/2; most pairs joined; matrix territory. |
| **Sparse graph** | E close to V; few joins; list territory; most real networks (roads, web links). |
| **Choice rule** | dense or small -> matrix (O(1) edge check); sparse -> list (O(V+E) space). |
| **Memory blow-up** | what O(V^2) does on a sparse graph: 1,000,000 cells for 2,000 edges. |
| **Neighbour iteration** | the traversal's core operation - O(degree) on lists, O(V) per vertex on the matrix. |

**Simple example:** logic first - compute both budgets and compare; the numbers, not taste, make the choice.

**Two graphs, two verdicts:**

```text
Graph 1: V = 10, E = 40      (dense: max = 45)
  matrix: 10 x 10   = 100 cells
  list  : 10 + 80   = 90 entries  -> close race,
                              matrix's O(1) check wins -> MATRIX

Graph 2: V = 10,000, E = 20,000  (sparse: max ~ 50,000,000)
  matrix: 10,000 x 10,000 = 100,000,000 cells
  list  : 10,000 + 40,000  = 50,000 entries
  -> list wins by a factor of 2,000 -> LIST
```

- The borderline is around E ~ V^2/2 - the complete graph's edge count; graphs far below it are sparse.
- Neighbour iteration decides traversals: BFS/DFS on a matrix scans V cells per vertex (O(V^2) total); on a list it touches only real edges (O(V+E)).
- Code simplicity is a real (minor) factor: the matrix is one 2-D array with two-line edge insertion - fine for small V whatever the density.

**Solved example - applying the choice rule to scenarios:** worked slowly, step by step.

1. Question: which representation for (a) a complete graph on 10 vertices, (b) a road network with 10,000 intersections and 15,000 roads, (c) a graph on 4 vertices with 2 edges?
2. (a) Dense (E = 45 = the maximum): matrix - 100 cells, O(1) checks, nothing wasted.
3. (b) Sparse (E = 15,000 vs maximum ~ 50,000,000): list - about 40,000 entries instead of 100,000,000 cells.
4. (c) Tiny graph (V = 4): matrix - 16 cells, simplest code; the list's 6 entries + 4 heads save nothing worth caring about.
5. Final answer: (a) matrix, (b) list, (c) matrix (small V exempts the rule). Note the two different reasons for the matrix: density in (a), smallness in (c).

**GATE-level points:** what the exam does with this topic.

- The comparison appears as paired statements: matrix = O(V^2) space + O(1) edge check; list = O(V+E) space + O(degree) edge find - every option is some swap of these.
- Numerical versions give V and E and ask the reasonable storage: compare V^2 against V + 2E - one multiplication each.
- The neighbour-scan difference (O(V) per vertex on matrix vs O(degree) on list) explains why traversals on lists are O(V+E).

**Common mistakes:** avoid these and half the wrong options die.

- Calling a graph dense because V is large - density is about E relative to the MAXIMUM V(V-1)/2, not V alone.
- Choosing the list for its space but being surprised by slow edge checks - the O(degree) find is the accepted price.
- Forgetting the small-V exemption: on 4-5 vertices the matrix is fine even for sparse graphs; simplicity wins.
- Comparing V^2 with E (forgetting the 2): the list budget is V + 2E for undirected graphs.

> **Quick revision:** *Dense: E near V(V-1)/2 -> matrix (O(1) edge check, O(V^2) space). Sparse: E near V -> list (O(V+E) space, edge find O(degree)). Neighbour iteration: O(V) per vertex on the matrix, O(degree) on the list. Choice rule: compare V^2 vs V + 2E; small V exempts the rule.*

## Section 8.6 - Traversal Preview and Components

Trees were walked in four orders (Section 6.3); graphs add a complication - cycles mean a walker can return somewhere it has already been. One small invention fixes it: the visited array. With it, the queue and the stack return for their second appearance of the book.

**What it means:** a visited array is a boolean flag per vertex, set when the vertex is first entered - a traversal never enters a visited vertex again. BFS (breadth-first search) explores with a queue: first all neighbours of the source, then their neighbours - level by level by distance. DFS (depth-first search) explores with a stack (or recursion): it dives as deep as possible, backtracking only at dead ends.

**Why it is needed:** a traversal must visit every vertex exactly once; without the visited array a cycle (like G's A-B-D-C-A) traps the walker in a loop. And the two orders serve different later purposes: BFS finds shortest paths in unweighted graphs (a later subject's foundation), DFS exposes structure (cycles, ordering). Here we build the mechanics.

**How it works:** BFS: enqueue the source, mark it visited; repeatedly dequeue a vertex, and for each of its neighbours - if not visited: mark, enqueue. DFS: from the current vertex, move to its first unvisited neighbour; when none exists, backtrack (the recursion's return / the stack's pop). Each launch of either traversal covers exactly ONE connected component - the vertices reachable from its start.

**BFS on G from A (the queue trace):**

```text
visited: [A]           queue: [A]
dequeue A -> neighbours B, C: visit both, enqueue
  visited: [A,B,C]     queue: [B,C]
dequeue B -> neighbours A (visited), D: visit, enqueue
  visited: [A,B,C,D]   queue: [C,D]
dequeue C -> neighbours A, D (visited), E: visit, enqueue
  visited: [A,B,C,D,E] queue: [D,E]
dequeue D -> neighbours B, C: visited
dequeue E -> neighbour C: visited

BFS order: A, B, C, D, E   (distance 0, then all
distance 1, then all distance 2 - level by level)
```

**DFS on G from A (the dive and the backtrack):**

```text
A  -> first unvisited neighbour: B
B  -> A visited, D next
D  -> B visited, C next
C  -> A visited, D visited, E next
E  -> C visited: DEAD END - backtrack to C
C  -> no unvisited left - backtrack to D, then B, then A
stack empties: done

DFS order: A, B, D, C, E   (the dive shape: it went
A -> B -> D -> C -> E, cutting deep before widening)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Visited array** | a boolean flag per vertex; set on first entry; guards against re-entering through cycles. |
| **BFS (breadth-first search)** | queue-driven exploration: all distance-1 vertices, then all distance-2, ... - level by level. |
| **DFS (depth-first search)** | stack- or recursion-driven exploration: dive deep along one path, backtrack at dead ends. |
| **Source** | the vertex a traversal starts from; the traversal covers exactly its component. |
| **Connected component** | a maximal set of vertices mutually reachable; each BFS/DFS launch covers exactly one. |
| **Backtrack** | DFS's retreat from a dead end - the recursion's return, or a stack pop. |

**Simple example:** logic first - the same graph, walked twice by different tools: the queue keeps the walk wide (BFS), the stack keeps it deep (DFS).

**Code (BFS core - queue plus visited array):**

```text
#include <stdio.h>
int visited[6];               /* the guard flags   */
int q[100], head = 0, tail = 0;
void bfs(int start, int g[][6], int V) {
    int i;
    q[tail++] = start;        /* enqueue           */
    visited[start] = 1;
    while (head < tail) {
        int u = q[head++];    /* dequeue            */
        printf("%c ", 'A' + u - 1);
        for (i = 1; i <= V; i++)
            if (g[u][i] && !visited[i]) {
                visited[i] = 1;   /* mark BEFORE enqueue */
                q[tail++] = i;
            }
    }
}
/* bfs(1, G, 5) prints: A B C D E */
```

**Output:**

```text
A B C D E
```

- Mark visited WHEN ENQUEUING, not when dequeuing - otherwise a vertex can enter the queue twice.
- BFS visits vertices in increasing distance from the source - that is what 'level by level' means, and why BFS later finds shortest paths.
- Both traversals cost O(V+E) on adjacency lists (every vertex and every list entry touched once) and O(V^2) on a matrix (a row scan per vertex).

**Solved example - counting connected components:** worked slowly, step by step.

1. Question: a graph consists of G (5 vertices, edges A-B, A-C, B-D, C-D, C-E) PLUS an isolated vertex F. How many connected components? How many BFS launches cover everything?
2. F has no edges: F reaches only itself - its own component.
3. G's five vertices are mutually reachable (connected - Section 8.1) - one component.
4. So the graph has TWO connected components: {A,B,C,D,E} and {F}.
5. BFS launches: one from A covers 5 vertices; F remains unvisited, so a second launch from F covers it. Two launches = two components - the general rule: count the starts.

**Solved example - BFS from a different source (the order follows the start):** worked slowly, step by step.

1. Question: run BFS on G (edges A-B, A-C, B-D, C-D, C-E) from source C. Give the visit order.
2. Enqueue C, mark visited. Dequeue C: neighbours A, D, E - all unvisited: mark and enqueue. Queue: [A, D, E].
3. Dequeue A: neighbours B (unvisited - mark, enqueue), C (visited). Queue: [D, E, B].
4. Dequeue D: neighbours B (already visited now), C (visited) - nothing new. Dequeue E: neighbour C visited. Dequeue B: A, D visited.
5. Final answer: C, A, D, E, B - same graph, different source, different order. The structure (queue + visited array) is identical; only the starting point moved.

**GATE-level points:** what the exam does with this topic.

- Order traces are the standard question: BFS order (queue trace) and DFS order (dive with backtracking) on 4-6 vertex graphs.
- The tool pairing is asked directly: BFS-queue, DFS-stack (or recursion) - the mirror of Section 6.3's level-order-queue fact.
- Component counting: number of launches = number of components; an isolated vertex is a component of size 1.
- 'Visited when enqueued or when dequeued?' is a genuine bug-finding option - enqueued is correct.

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting the visited array - with cycles, the traversal loops forever; this is THE graph-specific rule versus tree traversal.
- Marking visited at dequeue time - the vertex sits in the queue twice; harmless output-wise here, wrong in general.
- Believing BFS's order is 'alphabetical' or 'any' - it is distance-then-insertion-order, fully determined by the storage order.
- Counting components by eye on a big graph - count BFS/DFS launches instead; the eye misses one-vertex components.

> **Quick revision:** *Graph traversal = visited array + queue (BFS: level by level by distance) or stack/recursion (DFS: dive deep, backtrack). Mark visited at enqueue. One launch covers exactly one connected component; components = number of launches. Costs: O(V+E) on lists, O(V^2) on the matrix. BFS on G from A: A,B,C,D,E; DFS from A: A,B,D,C,E.*

## Chapter 8 Summary and Revision

The chapter compressed: definitions collected from all six lessons, the counting laws and storage costs that decide graph questions, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Full step-by-step solutions follow in the next project step.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Vertex** | an item of the graph (a node); the set of vertices is V. |
| **Edge** | a connection between two vertices; the set of edges is E; joins adjacent vertices. |
| **Adjacent (neighbour)** | two vertices joined by an edge. |
| **Undirected graph** | every edge works both ways: A-B is one street between A and B. |
| **Digraph (directed graph)** | edges are arcs with a direction: A->B does not imply B->A. |
| **Weight** | a number attached to an edge (distance, cost, capacity); a weighted graph has them. |
| **Simple graph** | no self-loops (edge A-A) and no parallel (duplicate) edges. |
| **Path** | a sequence of edges from one vertex to another. |
| **Cycle** | a path that starts and ends at the same vertex. |
| **Connected** | every vertex reachable from every other by some path. |
| **Tree = connected acyclic graph** | connected, no cycles, and therefore exactly V - 1 edges (Chapter 6's structure, seen as a graph). |
| **Degree** | the number of edges touching a vertex; of C in G: A-C, C-D, C-E -> 3. |
| **Handshake rule** | sum of degrees = 2E: every edge counts at both its ends. |
| **Complete graph K(V)** | every pair of vertices joined by an edge; the densest simple graph possible. |
| **Maximum edges** | undirected simple: V(V-1)/2; directed: V(V-1) - the complete-graph counts. |
| **Isolated vertex** | degree 0: no edges touch it. |
| **Odd-degree fact** | the number of odd-degree vertices is always EVEN (a direct corollary of the handshake rule). |
| **Bipartite idea** | vertices split into two groups with every edge crossing between the groups; equivalent to 2-colourability; no odd cycle can exist in a bipartite graph. |
| **Adjacency matrix** | the V x V array storing 1/0 (or a weight) per vertex pair. |
| **matrix[i][j]** | the cell for the pair i, j: 1 = edge present, 0 = absent. |
| **Symmetric matrix** | an undirected graph's matrix obeys matrix[i][j] = matrix[j][i]; only half of it is free information. |
| **O(1) edge check** | 'is there an edge?' answered by one array access - the matrix's superpower. |
| **O(V^2) space** | the V x V cells, whether the graph holds V(V-1)/2 edges or none. |
| **Row sum = degree** | counting the 1s in a vertex's row gives its degree. |
| **Adjacency list** | an array of V lists; entry i holds all vertices adjacent to i. |
| **List of neighbours** | the list hanging at one vertex - the exact set of its direct connections. |
| **O(V+E) space** | V list heads plus 2E entries (undirected) or E entries (digraph) - the sparse graph's budget. |
| **Degree-length lists** | each list's length equals its vertex's degree - a quick self-check on hand-built lists. |
| **Edge find costs O(degree)** | checking 'is j adjacent to i?' walks i's list; in a dense graph that list is long. |
| **Out-neighbours** | in a digraph, the list holds only the heads of arcs LEAVING the vertex (in-neighbours need a second list or a reversed graph). |
| **Dense graph** | E close to the maximum V(V-1)/2; most pairs joined; matrix territory. |
| **Sparse graph** | E close to V; few joins; list territory; most real networks (roads, web links). |
| **Choice rule** | dense or small -> matrix (O(1) edge check); sparse -> list (O(V+E) space). |
| **Memory blow-up** | what O(V^2) does on a sparse graph: 1,000,000 cells for 2,000 edges. |
| **Neighbour iteration** | the traversal's core operation - O(degree) on lists, O(V) per vertex on the matrix. |
| **Visited array** | a boolean flag per vertex; set on first entry; guards against re-entering through cycles. |
| **BFS (breadth-first search)** | queue-driven exploration: all distance-1 vertices, then all distance-2, ... - level by level. |
| **DFS (depth-first search)** | stack- or recursion-driven exploration: dive deep along one path, backtrack at dead ends. |
| **Source** | the vertex a traversal starts from; the traversal covers exactly its component. |
| **Connected component** | a maximal set of vertices mutually reachable; each BFS/DFS launch covers exactly one. |
| **Backtrack** | DFS's retreat from a dead end - the recursion's return, or a stack pop. |
| **Graph** | G = (V, E): vertices and edges - the most general structure of the subject; lists and trees are special graphs. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Handshake rule: the degrees of all vertices add up to 2E** | every edge touches two vertices; the fastest E-from-degrees or degrees-from-E conversion. |
| **Maximum edges: undirected V(V-1)/2; directed V(V-1)** | the complete-graph counts; the upper bound on any simple graph's edges. |
| **Number of odd-degree vertices is always even** | corollary of the handshake rule; invalid degree lists are exposed by an odd total. |
| **Tree = connected graph with V - 1 edges and no cycles** | connects this chapter back to Chapter 6; connected + V edges forces a cycle. |
| **Adjacency matrix needs O(V^2) space and answers 'is there an edge?' in O(1)** | best for dense graphs; symmetric for undirected graphs; row sum = degree; total 1s = 2E. |
| **Adjacency list needs O(V+E) space; finding an edge costs O(degree)** | best for sparse graphs; each list's length is that vertex's degree. |
| **BFS explores level by level with a queue; DFS dives with a stack (or recursion); both need a visited array** | each visits exactly one connected component per launch. |
| **Number of connected components = number of BFS/DFS launches needed to cover all vertices** | start a traversal wherever a vertex is still unvisited; count the starts. |

### Important concepts

- Graph = vertices + edges; undirected vs digraph; weights; simple graphs; tree = connected acyclic graph.
- Degree counting: handshake rule (sum = 2E), complete-graph maximums V(V-1)/2 and V(V-1), even number of odd-degree vertices.
- Bipartite = 2-colourable across two groups = no odd cycle; G passes with groups {A,D,E} and {B,C}.
- Adjacency matrix: V x V grid, symmetric for undirected graphs, O(1) edge check, O(V^2) space, row sums are degrees.
- Adjacency list: one neighbour list per vertex, length = degree, O(V+E) space, edge find costs O(degree).
- Dense (E near V^2) favours the matrix; sparse (E near V) favours the list - the choice rule.
- BFS (queue) and DFS (stack/recursion) both rely on a visited array because graphs have cycles.
- Each traversal launch covers exactly one connected component; counting launches counts components.

### Common mistakes

- Treating a drawn edge as directed - unless the question says digraph or draws arrowheads, edges are undirected.
- Confusing path with adjacency: a path may pass through other vertices; adjacency is one direct edge.
- Calling any closed walk a simple cycle - a cycle should not repeat vertices (except the start/end).
- Forgetting a tree IS a graph - tree properties (V - 1 edges) answer graph questions about trees.
- Forgetting the factor 2: sum of degrees is 2E, not E (each edge was counted twice).
- Using V(V-1) for an undirected graph - that counts every edge twice (both directions); undirected maximum is V(V-1)/2.
- Counting a self-loop as degree 1 - a self-loop contributes 2 to the degree (both ends at the same vertex); simple graphs have none anyway.
- Assuming the degree sum must be even for each vertex - only the TOTAL is even; individual degrees can be odd (an even number of them).
- Setting only one cell for an undirected edge - BOTH matrix[u][v] and matrix[v][u] must be 1.
- Indexing off by one: the running example uses 1..V; code often uses 0..V-1 - match the question's indexing.
- Believing the diagonal holds meaning - in a simple graph it is all 0s (no self-loops).
- Expecting the matrix to be symmetric for digraphs - directed edges break the mirror.
- Storing an undirected edge in only ONE list - it belongs in both endpoints' lists (2E entries).
- Writing the space as O(E) and forgetting the V heads - the full budget is O(V+E).
- Assuming adjacency lists are ordered - the neighbours appear in whatever order they were inserted (unless sorted deliberately).
- Reading a list as 'the vertices reachable from i' - only DIRECT neighbours are listed, not paths.
- Calling a graph dense because V is large - density is about E relative to the MAXIMUM V(V-1)/2, not V alone.
- Choosing the list for its space but being surprised by slow edge checks - the O(degree) find is the accepted price.
- Forgetting the small-V exemption: on 4-5 vertices the matrix is fine even for sparse graphs; simplicity wins.
- Comparing V^2 with E (forgetting the 2): the list budget is V + 2E for undirected graphs.
- Forgetting the visited array - with cycles, the traversal loops forever; this is THE graph-specific rule versus tree traversal.
- Marking visited at dequeue time - the vertex sits in the queue twice; harmless output-wise here, wrong in general.
- Believing BFS's order is 'alphabetical' or 'any' - it is distance-then-insertion-order, fully determined by the storage order.
- Counting components by eye on a big graph - count BFS/DFS launches instead; the eye misses one-vertex components.
- Answering graph questions without drawing the picture - like trees, every trace in this chapter assumes paper.

### GATE examination notes

- Five question families: degree/handshake counting, max-edge formulas, matrix properties (symmetry, row sums), list space counts, and BFS/DFS order traces.
- The storage trade (O(V^2) vs O(V+E)) is asked both as statements and as 'which representation for this graph'.
- BFS/DFS appear here as mechanics (orders, structures, visited array); the algorithmic treatment (shortest paths, applications) belongs to later subjects.
- This chapter closes Part C: trees (structure), heaps (priority), graphs (connection) - the three non-linear views of data.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) In the graph G (edges A-B, A-C, B-D, C-D, C-E), what is the degree of vertex C?

- (A) 2
- (B) 3
- (C) 4
- (D) 5

**Q2.** (E) The degrees of all vertices of a graph sum to 16. How many edges are there?

- (A) 8
- (B) 16
- (C) 32
- (D) 4

**Q3.** (M) What is the maximum number of edges in a SIMPLE UNDIRECTED graph with 6 vertices?

- (A) 12
- (B) 15
- (C) 30
- (D) 36

**Q4.** (M) The adjacency matrix of an undirected graph is always...

- (A) all 1s
- (B) symmetric
- (C) triangular
- (D) diagonal

**Q5.** (M) In an adjacency matrix, checking whether vertices u and v are joined costs...

- (A) O(1)
- (B) O(V)
- (C) O(E)
- (D) O(V^2)

**Q6.** (H) A graph has V = 1000 vertices and E = 2000 edges. Which storage is more reasonable, and roughly how much memory?

- (A) matrix, about 1,000,000 cells
- (B) list, about 3,000 entries
- (C) matrix, about 3,000 cells
- (D) list, about 1,000,000 entries

**Q7.** (M) In an adjacency list of an undirected graph, the length of vertex v's list equals...

- (A) V
- (B) E
- (C) the degree of v
- (D) always 2

**Q8.** (M) BFS on a graph uses which auxiliary structure?

- (A) a stack
- (B) a queue
- (C) a heap
- (D) a BST

**Q9.** (H) Starting at A and always visiting the FIRST unvisited neighbour, DFS on G visits vertices in which order?

- (A) A, B, C, D, E
- (B) A, B, D, C, E
- (C) A, C, E, D, B
- (D) A, B, D, E, C

```text
G:  A-B, A-C, B-D, C-D, C-E
```

**Q10.** (H) A connected graph has n vertices and n edges. Which statement is TRUE?

- (A) it must be a tree
- (B) it must contain a cycle
- (C) it cannot be connected
- (D) it must be complete

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | edges at C: A-C, C-D, C-E - three. |
| 2 | **A** | handshake: sum = 2E -> E = 16/2 = 8. |
| 3 | **B** | V(V-1)/2 = 6*5/2 = 15 (the complete graph K6). |
| 4 | **B** | every undirected edge sets both matrix[i][j] and matrix[j][i]. |
| 5 | **A** | one array access: read matrix[u][v]. |
| 6 | **B** | sparse: list = O(V+E) = 3000 entries vs the matrix's O(V^2) = 1,000,000 cells. |
| 7 | **C** | one list entry per incident edge - degree-length lists. |
| 8 | **B** | breadth-first waits level by level - waiting is the queue's job. |
| 9 | **B** | dive: A -> B -> D -> C -> E, backtracking at dead ends. |
| 10 | **B** | a connected acyclic graph (tree) has exactly n-1 edges; one more forces a cycle. |

</details>
