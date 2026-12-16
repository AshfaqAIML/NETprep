# Chapter 4 - Graph Traversals: BFS and DFS

> Subject: Algorithms (Section 5 of the CS paper)
> Place in the textbook: Algorithms Volume, Chapter 4 of 6
> Covers the official topic: graph traversals (BFS and DFS), with topological sort
> Prepared: 16 December 2026

A graph is stored, then walked. The two walks - breadth-first with a queue, depth-first with a stack - are the engines behind connectivity, distances, colourings, cycles, dependencies and every later graph algorithm in this volume. This chapter walks them slowly enough to be reproducible on paper.

How this chapter works: four lessons. The two standard representations first (adjacency matrix versus list - the choice every graph question opens with), then breadth-first search: the queue mechanics, the level structure, shortest distances in edges and the bipartite test; then depth-first search: the recursion, discovery and finish times, the four edge types and cycle detection; and finally topological sort: dependencies ordered two ways - by DFS finish times and by Kahn's indegree queue.

Prerequisites: Programming and Data Structures Chapter 8 (the graph vocabulary and the two representations) and Chapter 1 (the O(V+E) arithmetic). The exam habit for this chapter: every traversal question is answered by simulating - queue in hand, timestamps in hand - and every trace in this chapter was simulated in the project's checker before printing.

## Section 4.1 - Graphs and Their Representations

Before any walking, a choice: the adjacency matrix (a V x V grid) or the adjacency list (V lists of neighbours). Every algorithm's complexity in this chapter depends on that choice.

**What it means:** the adjacency matrix stores a 1 at cell (i, j) when the edge i-j (or i to j) exists: Theta(V^2) space regardless of edge count, O(1) edge test, O(V) to enumerate a vertex's neighbours. The adjacency list stores one list per vertex containing just its neighbours: Theta(V + E) space, O(deg(i)) to enumerate i's neighbours, but an edge test costs a list search (O(deg)). The handshake laws frame the arithmetic: an undirected graph's degrees sum to 2E, so the average degree is 2E/V, and a simple graph has at most V(V-1)/2 undirected (V(V-1) directed) edges.

**Why it is needed:** the representation fixes the traversal's bill: BFS and DFS cost O(V+E) on lists but O(V^2) on a matrix - the same algorithm, different storage, different complexity. Dense graphs (E near V^2) justify the matrix; sparse graphs (E near V) demand lists. GATE asks the space of each, the edge-test time of each, and the traversal complexity under each - three questions, one table.

**How it works:** (1) Count space: matrix V^2 cells; list V list headers + 2E entries (undirected; E directed). (2) Time an edge test (u, v): matrix O(1); list O(deg u). (3) Time a neighbour scan: matrix O(V) per vertex; list O(deg u). (4) A traversal visits every vertex once and every edge once or twice: O(V + E) on lists; the matrix forces scanning all V^2 cells - O(V^2). (5) The anchor graph of this chapter has V = 8 and E = 9: list traversal work = 17 units; matrix = 64.

**The anchor graph of this chapter (drawn and listed):**

```text
THE ANCHOR GRAPH (undirected)

   1 ------- 2 ------- 4
   |         |         |
   |         |         |
   3         5         8
    \        |        /
     \       |       /
      6 ---- 7 ---- +

  EDGES (9): 1-2, 1-3, 2-4, 2-5,
             3-6, 6-7, 5-7, 5-8, 4-8

ADJACENCY LISTS (sorted)
  1: 2, 3
  2: 1, 4, 5
  3: 1, 6
  4: 2, 8
  5: 2, 7, 8
  6: 3, 7
  7: 5, 6
  8: 4, 5

DEGREES: 1:2  2:3  3:2  4:2
         5:3  6:2  7:2  8:2
  sum = 18 = 2E (handshake)

SPACE, V = 8, E = 9
  matrix: 8 x 8 = 64 cells
  list:   8 headers + 18
          entries = 26
  (a SPARSE graph: 9 of
   28 possible edges)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Adjacency matrix** | V x V grid; cell (i, j) marks the edge; Theta(V^2) space always, O(1) edge test, O(V) neighbour scan - the dense-graph choice. |
| **Adjacency list** | one neighbour list per vertex; Theta(V+E) space, O(deg) operations - the sparse-graph choice behind every O(V+E) claim in this chapter. |
| **Handshake law** | undirected degrees sum to 2E; directed: in-degrees and out-degrees each sum to E. |
| **Simple graph** | no self-loops, no parallel edges: at most V(V-1)/2 undirected edges, V(V-1) directed. |
| **Dense / sparse** | E near V^2 (matrix pays off) versus E near V (list is far smaller): the representation decision in one word. |
| **Degree** | undirected: number of incident edges; directed splits into in-degree and out-degree. |

**Simple example:** logic first - check density first, choose representation second: the arithmetic is space (V^2 versus V+E) and the edge test (O(1) versus O(deg)).

**One decision, two graphs:**

```text
GRAPH A: V = 1000, E = 2500
  (sparse: avg degree 5)
  matrix: 10^6 cells
  list:   1000 + 5000
          = 6000 entries
  -> list, 166x smaller

GRAPH B: V = 1000,
  E = 499,000
  (dense: avg degree 998)
  matrix: 10^6 cells
  list:   1000 + 998,000
          ~ 10^6 entries
  -> comparable space;
     matrix now wins on
     the O(1) edge test

TRAVERSAL COST
  BFS/DFS on A:
    list: O(V+E) = 3500
    matrix: O(V^2) = 10^6
  -> 285x gap on sparse
  -> near-parity on dense
```

- The O(V+E) that headlines every traversal is a LIST complexity; on a matrix the same code is Theta(V^2) - read the storage before believing the bound.
- The handshake law (degrees sum to 2E) converts degree sequences into edge counts and back - a standard quick item.
- Directed graphs store the matrix asymmetrically (i to j is a 1 at (i,j), j to i not implied); the list has out-lists (and, if needed, separate in-lists).
- Weighted graphs store the weight instead of the 1: cell (i,j) = w or list entries (j, w) - the same two shapes, one payload change.

**Solved example - choosing the representation:** worked slowly, step by step.

1. Question: a road network with 10,000 intersections and 15,000 roads must answer 'is there a direct road between u and v?' in the fastest possible time. Which representation?
2. Space first: matrix = 10^8 cells (impractical); list = 10,000 + 30,000 = 40,000 entries (trivial).
3. But the edge test: matrix O(1) versus list O(deg u) - and the average degree is 2E/V = 3, so the list test averages 3 steps.
4. Three steps is effectively constant - the matrix's theoretical O(1) buys nothing practical here, at 2,500 times the memory.
5. Final answer: adjacency list; the average-degree arithmetic (2E/V = 3) settles what the asymptotics alone leave open.

**Solved example - reading degrees off a structure:** worked slowly, step by step.

1. Question: the anchor graph's adjacency lists show 1: [2,3], 2: [1,4,5], ..., 8: [4,5]. How many edges, and what does the degree sum equal?
2. Count list entries: 2 + 3 + 2 + 2 + 3 + 2 + 2 + 2 = 18.
3. Undirected: every edge appears in two lists, so E = 18/2 = 9.
4. Handshake check: the degrees are exactly the list lengths; their sum 18 = 2E.
5. Final answer: 9 edges, degree sum 18 - the two counts agree, as the handshake law demands (verified against the edge list).

**GATE-level points:** what the exam does with this topic.

- Space items: adjacency matrix of 100 vertices = 10,000 cells; list of V = 100, E = 300 = 100 + 600 entries - know both formulas cold.
- Complexity items: 'DFS on a graph given as an adjacency MATRIX is' -> Theta(V^2); 'on adjacency lists' -> Theta(V+E).
- Handshake items: 'a graph on 7 vertices with degrees 6, 5, 4, 3, 2, 1, 0' - impossible, the degree sum must be even (21 is odd).

**Common mistakes:** avoid these and half the wrong options die.

- Quoting O(V+E) without checking that the input is a list - on a matrix it is Theta(V^2), and the options test exactly this.
- Counting undirected list entries as E - each undirected edge lives in two lists; divide by two.
- Assuming a directed matrix is symmetric - it is asymmetric by definition (i to j does not imply j to i).
- Forgetting the diagonal: self-loops occupy (i, i); simple graphs exclude them, so the diagonal is all zeros there.

> **Quick revision:** *Matrix: V^2 space, O(1) edge test, O(V) neighbour scan, traversal Theta(V^2). List: V+E space, O(deg) test, traversal Theta(V+E). Handshake: sum deg = 2E. Anchor graph: V=8, E=9, degrees 2,3,2,2,3,2,2,2 (sum 18), lists 26 entries vs 64 cells. Sparse -> list; dense -> matrix.*

## Section 4.2 - Breadth-First Search: the Queue and the Levels

BFS explores a graph in rings: all neighbours of the start, then all vertices two steps away, then three. A FIFO queue enforces the discipline, and the ring structure hands over the graph's edge-distances for free.

**What it means:** BFS from s: mark s visited with distance 0; repeat - dequeue u, and for every unvisited neighbour v mark it visited, set dist[v] = dist[u] + 1, record parent[v] = u, enqueue v. The queue always holds at most two consecutive levels. When it empties, every vertex reachable from s has its exact edge-distance from s, and the parent pointers form the BFS tree - the shortest-path tree in unweighted graphs. The visited-marking happens at ENQUEUE time, never at dequeue time - the classic bug is marking late, which enqueues duplicates.

**Why it is needed:** the level property is the point: dist[v] as computed IS the length of the shortest path from s to v in edges - GATE's standard 'minimum number of edges' family. The BFS tree has exactly V - 1 edges (connected case), the non-tree edges connect same-level or adjacent-level vertices (never skipping a level), and a 2-colouring by level parity tests bipartiteness: an odd cycle forces a same-level edge. BFS also counts connected components (restart from every unvisited vertex) - three applications, one traversal.

**How it works:** (1) Simulate on the anchor graph from vertex 1 with sorted adjacency. (2) Read distances and parents off the final table. (3) Reconstruct a shortest path by following parent pointers backwards. (4) Bipartite test: colour by distance parity, then check EVERY edge - a same-level edge would prove an odd cycle; in the anchor every edge joins opposite colours, so it is bipartite (the card verifies all nine). (5) Complexity: each vertex enqueued once, each list walked once - O(V+E).

**BFS on the anchor graph, from vertex 1 (full trace):**

```text
QUEUE TRACE (adjacency sorted)

  [1]                 visit 1: d=0
  dequeue 1 -> neighbours 2, 3
    d[2]=1 (parent 1)
    d[3]=1 (parent 1)
  [2, 3]
  dequeue 2 -> 1 seen; 4, 5 new
    d[4]=2 (parent 2)
    d[5]=2 (parent 2)
  [3, 4, 5]
  dequeue 3 -> 1 seen; 6 new
    d[6]=2 (parent 3)
  [4, 5, 6]
  dequeue 4 -> 2 seen; 8 new
    d[8]=3 (parent 4)
  [5, 6, 8]
  dequeue 5 -> 2, 8 seen; 7 new
    d[7]=3 (parent 5)
  [6, 8, 7]  -> drains

DISTANCES      PARENTS
  1: 0           -
  2: 1           1
  3: 1           1
  4: 2           2
  5: 2           2
  6: 2           3
  7: 3           5
  8: 3           4

BFS TREE EDGES (7 = V-1):
  1-2, 1-3, 2-4, 2-5, 3-6,
  5-7, 4-8
NON-TREE EDGES (2):
  6-7 (levels 2-3),
  5-8 (levels 2-3)

  shortest 1 -> 7: three
  edges (1-2-5-7 or
  1-3-6-7); the parent
  chain gives 1-2-5-7.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Breadth-first search** | ring-by-ring traversal from a source using a FIFO queue; Theta(V+E) on lists; produces distances and a shortest-path tree. |
| **Level / distance** | dist[v] = number of edges on the shortest path from the source - BFS computes it exactly on unweighted graphs. |
| **BFS tree** | the parent-pointer tree: V - 1 edges in a connected graph; every non-tree edge joins same or adjacent levels. |
| **Enqueue-time marking** | a vertex is marked visited when ENQUEUED (not when dequeued) - the discipline that keeps each vertex in the queue once. |
| **Connected components** | the connected pieces of an undirected graph; BFS from every unvisited vertex counts them - a spanning tree per piece. |
| **Bipartite test** | 2-colour by BFS level parity; the graph is bipartite iff no edge joins two vertices of the same colour (equivalently: no odd cycle). |

**Simple example:** logic first - a 'minimum number of edges' question is a BFS question; a 'visit everything nearby first' phrasing is the same signal.

**The bipartite test on the anchor (and its failure mode):**

```text
2-COLOUR BY LEVEL (BFS)

  level 0: {1}        colour A
  level 1: {2, 3}     colour B
  level 2: {4, 5, 6}   colour A
  level 3: {7, 8}     colour B

CHECK EVERY EDGE (9):
  1-2 A-B   1-3 A-B
  2-4 B-A   2-5 B-A
  3-6 B-A   6-7 A-B
  5-7 A-B   5-8 A-B
  4-8 B-A   -> ALL
  cross-colour

  ANCHOR IS BIPARTITE
  partition: {1,4,5,6}
       and   {2,3,7,8}
  (every cycle here is
   even - e.g. 1-2-5-7-
   6-3-1: length 6)

FAILURE MODE: a triangle
  a-b-c-a: BFS from a
  -> b, c both level 1
  -> edge b-c joins the
  SAME level/colour
  -> odd cycle present:
  NOT bipartite.
  equivalence: bipartite
  <=> no odd cycle.
```

- Distances are exact only in UNWEIGHTED graphs - with weights, BFS's level counts are edge counts, not path costs (Chapter 6 fixes that).
- The BFS tree's shape depends on the adjacency order: the anchor's tree differs for different neighbour listings - the exam says 'assume sorted adjacency' for exactly this reason.
- Non-tree edges never skip levels: they connect equal-level or adjacent-level vertices - a property GATE asks as true/false.
- Counting components: run BFS from 1; then from the lowest unvisited vertex; repeat - the number of restarts is the component count.

**Solved example - the shortest path by parent pointers:** worked slowly, step by step.

1. Question: in the anchor graph, what is the length of the shortest path from 1 to 7, and one such path?
2. Run BFS from 1 (the traced table): d[7] = 3.
3. Walk the parents back from 7: parent[7] = 5, parent[5] = 2, parent[2] = 1.
4. Reversed: 1 - 2 - 5 - 7, three edges.
5. Final answer: 3 edges, one witness path 1-2-5-7 (the alternative 1-3-6-7 has the same length - BFS finds one of the shortest, not all).

**Solved example - counting the components:** worked slowly, step by step.

1. Question: a graph has vertices {1..8} and two edge sets: the anchor's nine edges, plus nothing on vertex 9 if it existed... concretely: the anchor graph plus an isolated vertex 9 - how many connected components?
2. BFS from 1 reaches {1, 2, 3, 4, 5, 6, 7, 8} - the anchor is connected (the trace visited all eight).
3. Vertex 9 has no edges: its own component.
4. Components: the 8-vertex blob plus the isolated vertex = 2.
5. Final answer: 2 components - each BFS restart is one component; isolated vertices count as components of size one.

**GATE-level points:** what the exam does with this topic.

- Distance items: 'the minimum number of edges from 1 to 7 in the anchor graph' -> 3 - BFS levels read directly.
- Trace items: the queue after processing vertex 2, the parent of vertex 7, the number of BFS tree edges (V - 1 = 7 here) - all from the card.
- Bipartite items: 'a graph is bipartite if and only if' -> it contains no odd cycle; the triangle-is-not-bipartite fact is the option bait.

**Common mistakes:** avoid these and half the wrong options die.

- Marking visited at DEQUEUE time - duplicates enter the queue and the trace diverges from every published answer.
- Reading BFS levels as weighted distances - levels count EDGES; weights need Chapter 6's relaxation machinery.
- Forgetting that a non-tree edge may join ADJACENT levels (like 6-7) - 'non-tree edges always join the same level' is the trap false statement.
- Claiming BFS finds ALL shortest paths - it finds one shortest path tree; several equal-length paths may exist (1 to 7 here).

> **Quick revision:** *BFS: FIFO queue, mark at enqueue; dist = level; parent tree = shortest paths (unweighted). Anchor from 1: d = [0,1,1,2,2,2,3,3]; parents 2,3<-1; 4,5<-2; 6<-3; 8<-4; 7<-5; tree edges 7; non-tree 6-7, 5-8. Path 1-2-5-7 (3 edges). Bipartite iff no odd cycle; 2-colour by level parity; anchor partition {1,4,5,6}/{2,3,7,8}. Complexity Theta(V+E) on lists, Theta(V^2) on matrix. Components = BFS restarts.*

## Section 4.3 - Depth-First Search: Timestamps and Edge Types

DFS dives: from a vertex, go as deep as possible before backtracking. A recursion (or explicit stack) drives it, and two timestamps per vertex - discovery and finish - turn the dive into a structure the exam reads like a clock: the parenthesis theorem, four edge types, cycles.

**What it means:** DFS visits u, stamps d[u] (time now), recurses into each unvisited neighbour, then stamps f[u] (time now). The interval [d[u], f[u]] behaves like parentheses: for any two vertices, one's interval nests inside the other's, or the two are disjoint - never partially overlapping. Directed edges classify by the intervals: TREE (discovery edge), BACK (to an ancestor still on the stack - a cycle), FORWARD (to an already-finished descendant), CROSS (to a finished non-descendant). In UNDIRECTED DFS only tree and back exist - every non-tree edge returns to an ancestor.

**Why it is needed:** edge classification is a standing GATE item ('the edge u -> v is a ___ edge') and cycle detection is its payoff: a directed graph is acyclic if and only if DFS produces no back edge; an undirected graph has a cycle if and only if DFS finds a back edge to a non-parent. The finish times also produce topological order (next lesson) - DFS is the most consequential single traversal in the syllabus.

**How it works:** (1) Simulate on the anchor graph from vertex 1, sorted adjacency, global clock starting at 1. (2) Read the d/f table. (3) Classify the two non-tree edges (undirected: both back). (4) For directed classification, use the 5-vertex directed example below - it contains all four edge types in seven edges. (5) Complexity: every vertex discovered once, every edge examined once (twice undirected) - Theta(V+E) on lists.

**DFS on the anchor graph, from vertex 1 (timestamps):**

```text
CLOCK starts at 1; sorted
adjacency; undirected.

dive: 1 -> 2 -> 4 -> 8
        -> 5 -> 7 -> 6 -> 3

  d[1]=1
  d[2]=2   (1's first)
  d[4]=3   (2's next)
  d[8]=4   (4's next)
  d[5]=5   (8's next)
  d[7]=6   (5's next)
  d[6]=7   (7's next)
  d[3]=8   (6's next)

  3: no new -> f[3]=9
  6: done   -> f[6]=10
  7: done   -> f[11]
  5: done   -> f[12]
  8: done   -> f[13]
  4: done   -> f[14]
  2: done   -> f[15]
  1: done   -> f[16]

TREE PATH (7 edges):
  1-2, 2-4, 4-8, 8-5,
  5-7, 7-6, 6-3
NON-TREE (undirected):
  2-5: 5's look back at 2
       (ancestor, gray)
       -> BACK edge
  1-3: 3's look back at 1
       -> BACK edge
  (only tree and back
   exist undirected)

DEPTH: the dive reaches
  depth 8 - the whole
  graph in one chain.
  f[2]=15 > f[3]=9:
  3's interval nests
  inside 2's.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **DFS discovery/finish (d, f)** | the two timestamps bracketing a vertex's active period; intervals nest or are disjoint (parenthesis theorem). |
| **Parenthesis theorem** | [d[u], f[u]] and [d[v], f[v]] never partially overlap - one nests, or they are separate: the classification engine. |
| **Tree edge** | the edge along which a vertex was first discovered - the recursion's spine. |
| **Back edge** | to an ancestor still open (gray): in a directed graph, back edge <=> cycle exists. |
| **Forward edge** | directed only: to an already-finished DESCENDANT (u discovered v's subtree). |
| **Cross edge** | directed only: to a finished NON-descendant - intervals disjoint, v finished before u was discovered. |

**Simple example:** logic first - classify by the target's state: white (tree), gray ancestor (back), black descendant (forward), black non-descendant (cross).

**All four edge types in one directed graph:**

```text
DIRECTED GRAPH
  V = {1, 2, 3, 4, 5}
  E = 1->2, 2->3, 3->4,
      4->2, 1->3, 1->5,
      5->3

DFS from 1 (sorted
adjacency), clock at 1:

  d[1]=1
    d[2]=2
      d[3]=3
        d[4]=4
        4->2: 2 is GRAY
        ancestor -> BACK
        f[4]=5
      f[3]=6
    2->4: black, done
    f[2]=7
  1->3: 3 black, and 3
    is a DESCENDANT of 1
    -> FORWARD
  1->5: white ->
    d[5]=8
    5->3: 3 black, NOT
    a descendant of 5
    -> CROSS
    f[5]=9
  f[1]=10

TALLY
  tree    : 1->2, 2->3,
            3->4, 1->5
  back    : 4->2   (cycle:
                 2-3-4-2)
  forward : 1->3
  cross   : 5->3

CYCLE DETECTION
  a back edge EXISTS
  (4->2) -> the graph
  is cyclic - exactly
  the 2-3-4 loop.
```

- Undirected DFS knows only two edge types: tree and back - a 'forward edge in an undirected DFS' option is always false.
- Cycle conditions: directed - some back edge exists iff a cycle exists; undirected - a back edge to a NON-PARENT exists iff a cycle exists.
- The ancestor/descendant test by timestamps: v is a descendant of u iff d[u] < d[v] < f[v] < f[u] - no tree redrawing needed.
- DFS's recursion depth can reach V (a path graph) - the implicit stack costs O(V) space in the worst case, unlike BFS's O(width).

**Solved example - classifying two edges:** worked slowly, step by step.

1. Question: in the directed example, classify 1->3 and 5->3 given the timestamps d[1]=1, f[1]=10, d[3]=3, f[3]=6, d[5]=8, f[5]=9.
2. Edge 1->3: 3 is finished (black) when 1 looks at it after returning from 2's subtree.
3. Descendant test: d[1] < d[3] < f[3] < f[1] (1 < 3 < 6 < 10) - yes, 3's interval nests inside 1's: 3 is a descendant of 1.
4. So 1->3 is a FORWARD edge.
5. Edge 5->3: d[5]=8 > f[3]=6 - 3 finished before 5 was even discovered; intervals disjoint, no nesting: not a descendant.
6. Final answer: 1->3 forward, 5->3 cross - both classified by timestamps alone (verified by simulation).

**Solved example - the cycle verdict:** worked slowly, step by step.

1. Question: does the directed graph {1->2, 2->3, 3->4, 4->2, 1->3, 1->5, 5->3} contain a directed cycle?
2. Run DFS; the classification found one back edge: 4->2 (2 is a gray ancestor when 4 explores it).
3. A back edge points to a vertex still on the recursion stack - the stack path from 2 down to 4 plus the back edge closes a cycle.
4. The cycle: 2 -> 3 -> 4 -> 2.
5. Final answer: cyclic, with witness 2-3-4-2; the back-edge test is both necessary and sufficient - no back edges anywhere means a DAG.

**GATE-level points:** what the exam does with this topic.

- Classification items: given d/f stamps, classify an edge - the timestamp nest test is the whole method; the 5-vertex example holds all four types.
- Cycle items: 'a directed graph is acyclic iff DFS finds no' -> back edges; 'undirected graph is a tree iff DFS finds no' -> back edges to non-parents.
- Timestamp items: 'which pair of intervals can occur for two vertices u, v' - nesting or disjoint only; overlapping-but-not-nested is impossible (parenthesis theorem).

**Common mistakes:** avoid these and half the wrong options die.

- Calling an undirected non-tree edge 'cross' or 'forward' - undirected DFS only produces tree and back edges.
- Testing ancestry by redrawing the tree instead of the timestamps - d[u] < d[v] < f[v] < f[u] is faster and examinable.
- Confusing the directed cycle condition (any back edge) with the undirected one (back edge to a NON-PARENT - the edge to the parent is just the tree edge seen twice).
- Assuming DFS distances are shortest - DFS finds a spanning tree, never a shortest-path tree.

> **Quick revision:** *DFS: recursion/stack; d[u] and f[u] timestamps; intervals nest or are disjoint. Anchor from 1: dive 1-2-4-8-5-7-6-3; d = [1, 2, 8, 3, 5, 7, 6, 4] and f = [16, 15, 9, 14, 12, 10, 11, 13] (by vertex 1..8); tree path 1-2, 2-4, 4-8, 8-5, 5-7, 7-6, 6-3; back edges 2-5, 1-3. Directed example: tree 1->2, 2->3, 3->4, 1->5; back 4->2 (cycle 2-3-4-2); forward 1->3; cross 5->3. Directed: cyclic iff a back edge. Undirected: cycle iff back edge to non-parent. Theta(V+E) on lists; stack depth up to V.*

## Section 4.4 - Topological Sort: Ordering under Dependencies

A directed acyclic graph (DAG) is a dependency system: edges say 'this before that'. A topological order is any linear order honouring every edge. Two algorithms produce one - DFS finish times, and Kahn's indegree queue - and both are traceable in a minute.

**What it means:** topological order: a listing v1, v2, ..., vn such that every edge vi -> vj has i < j. DFS method: run DFS on the DAG and list vertices by DECREASING finish time - the last finished comes first. Kahn's method: compute in-degrees; repeatedly remove any vertex of in-degree 0 (and its out-edges) into the output; if the output stops before all vertices are listed, a cycle blocks it - the algorithm detects cycles as a bonus. A DAG's topological order is unique exactly when consecutive vertices are forced - equivalently, when a Hamiltonian path exists in the DAG.

**Why it is needed:** build systems (compile dependencies), course prerequisites, spreadsheet recalculation, instruction scheduling, and the DAG shortest-path algorithm of Chapter 6 - all of them open with a topological order. GATE asks for a valid order among options, the count of valid orders, the first vertex of every valid order, or the cycle-detection twist when the graph is NOT a DAG.

**How it works:** (1) The example DAG: vertices 1-6, edges 3->1, 3->2, 1->4, 2->4, 4->5, 4->6, 5->6 (three chains out of 3, funnelling into 6). (2) DFS method: the finish-time order, reversed, is a topological order. (3) Kahn: in-degrees 1:1, 2:1, 3:0, 4:2, 5:1, 6:2; start from 3 (the only in-degree-0 vertex - every valid order must start there); trace the queue. (4) Both orders below are valid - the DAG has several; neither vertex 1 nor 2 forces the other.

**The example DAG, ordered both ways:**

```text
DAG (a prerequisite tree):
  edges: 3->1, 3->2, 1->4,
         2->4, 4->5, 4->6,
         5->6

  picture:  3 -> 1 \
                  4 -> 5 -> 6
            3 -> 2 /
        (4->6 also direct)

IN-DEGREES
  1:1   2:1   3:0
  4:2   5:1   6:2

KAHN'S QUEUE (any order
  of equal candidates):
  [3]              take 3
    -> 1 drops to 0, 2 drops to 0
  [1, 2]           take 1
    -> 4 drops to 1
  [2]              take 2
    -> 4 drops to 0
  [4]              take 4
    -> 5 drops to 0, 6 to 1
  [5]              take 5
    -> 6 drops to 0
  [6]              take 6
  ORDER: 3, 1, 2, 4, 5, 6
  (3, 2, 1, 4, 5, 6 is
   equally valid)

DFS METHOD (clock at 1,
  loop 1..6, sorted adj.)
  d[1]=1 -> 4 -> 5 -> 6
  f[6]=5, f[5]=6, f[4]=7,
  f[1]=8
  d[2]=9, f[2]=10
  d[3]=11, f[3]=12
  FINISH ORDER:
    6, 5, 4, 1, 2, 3
  DECREASING FINISH:
    3, 2, 1, 4, 5, 6
  (valid - check every
   edge: all point
   forward)

BOTH ARE ANSWERS:
  the first vertex is
  ALWAYS 3 (the only
  in-degree-0 source)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **DAG** | directed acyclic graph: a dependency structure; topological orders exist exactly for DAGs. |
| **Topological order** | a linear listing where every edge points forward; a DAG of n vertices has between 1 and n! valid orders. |
| **DFS finish-time order** | list vertices by decreasing f[]: a topological order of the DAG - the deepest-finishing dependencies land last-first. |
| **Kahn's algorithm** | queue of in-degree-0 vertices; output one, decrement its targets; enqueue new zeros - Theta(V+E), and a premature stall proves a cycle. |
| **In-degree / out-degree** | edges into / out of a vertex; Kahn's queue holds exactly the in-degree-0 vertices. |
| **Uniqueness condition** | the topological order is unique exactly when the DAG has a Hamiltonian path (every consecutive pair forced by an edge). |

**Simple example:** logic first - check the FIRST vertex first: it must have in-degree 0; in a one-source DAG every valid order starts there, which kills half the options instantly.

**Why decreasing finish time works (the one-line proof):**

```text
CLAIM: for every edge
u -> v in a DAG,
  f[u] > f[v]

CASE A: u discovers v
  (tree edge) - v
  finishes before the
  recursion returns to
  u: f[v] < f[u].
  obvious.

CASE B: v already
  finished (black) when
  u explores u -> v:
  f[v] < d[u] < f[u].
  done.

CASE C: v gray when u
  explores the edge -
  v is an ANCESTOR of
  u: back edge: a
  CYCLE - impossible
  in a DAG.

So in a DAG every edge
u -> v has f[u] > f[v]
-> listing by DECREASING
finish time places u
before v: a topological
order. QED.

  (The example DAG's
   finish times:
   3:12 > 2:10 > 1:8 >
   4:7 > 5:6 > 6:5 -
   and the order
   3,2,1,4,5,6.)
```

- Every valid order starts with an in-degree-0 vertex; if exactly one exists (vertex 3 here), the order's first element is certain.
- Kahn's stalls exactly on cycles: fewer than V outputs when the queue empties early - topological sort doubles as the DAG test.
- Both methods are Theta(V+E) on adjacency lists - the same bill as BFS and DFS.
- The example DAG admits several orders (1 and 2 are swappable); uniqueness would require an edge forcing each consecutive pair - a Hamiltonian path.

**Solved example - validating an offered order:** worked slowly, step by step.

1. Question: for the DAG with edges 3->1, 3->2, 1->4, 2->4, 4->5, 4->6, 5->6, is 1, 2, 3, 4, 5, 6 a valid topological order?
2. Check every edge's positions: 3->1 requires 3 before 1.
3. In the offered order, 1 sits at position 1 and 3 at position 3 - 3 comes AFTER 1.
4. The edge 3->1 points backward: invalid.
5. Final answer: NO - one violated edge is enough; 3, 1, 2, 4, 5, 6 and 3, 2, 1, 4, 5, 6 are the valid shapes here (both machine-checked).

**Solved example - the cycle that breaks everything:** worked slowly, step by step.

1. Question: add the edge 6->3 to the example DAG. What happens to topological sorting?
2. The cycle closes: 3 -> ... -> 6 -> 3 (e.g., 3->1->4->6->3).
3. Kahn's: in-degrees become 3:1, everything else at least 1 - no vertex of in-degree 0, the queue starts empty, output is empty.
4. DFS's: the added edge 6->3 is explored while 3 is gray (on the stack) - a back edge, and the finish-time property's proof breaks at exactly Case C.
5. Final answer: no topological order exists - Kahn's empty start and DFS's back edge are the two standard detections (both simulated in the checker).

**GATE-level points:** what the exam does with this topic.

- Valid-order items: four offered orders, one (or two) valid - check the sources first, then spot a single backward edge.
- First-vertex items: 'every topological order of this DAG begins with' -> the unique in-degree-0 vertex when one exists (3 here).
- Cycle items: Kahn's stalls / DFS finds a back edge - both phrasings of 'the graph is not a DAG' appear as options.

**Common mistakes:** avoid these and half the wrong options die.

- Listing by INCREASING finish time - the order is DECREASING finish: dependencies finish last, so they list first.
- Assuming a topological sort always exists - only for DAGs; a single directed cycle empties Kahn's queue early.
- Believing the order is unique - the example DAG has several (1 and 2 commute); uniqueness needs a Hamiltonian path.
- Treating undirected graphs as topological-sortable - the concept is directed-only; the undirected analogue is just a vertex order.

> **Quick revision:** *Topological order: every edge forward; exists iff DAG. Example DAG (3->1, 3->2, 1->4, 2->4, 4->5, 4->6, 5->6): in-degrees 1:1, 2:1, 3:0, 4:2, 5:1, 6:2; Kahn order 3,1,2,4,5,6; DFS finish 6,5,4,1,2,3 -> decreasing: 3,2,1,4,5,6. Every valid order starts 3. Proof: f[u] > f[v] for every DAG edge (3 cases). Kahn stalls on cycles. Theta(V+E). Unique iff Hamiltonian path.*

## Chapter 4 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Adjacency matrix** | V x V grid; cell (i, j) marks the edge; Theta(V^2) space always, O(1) edge test, O(V) neighbour scan - the dense-graph choice. |
| **Adjacency list** | one neighbour list per vertex; Theta(V+E) space, O(deg) operations - the sparse-graph choice behind every O(V+E) claim in this chapter. |
| **Handshake law** | undirected degrees sum to 2E; directed: in-degrees and out-degrees each sum to E. |
| **Simple graph** | no self-loops, no parallel edges: at most V(V-1)/2 undirected edges, V(V-1) directed. |
| **Dense / sparse** | E near V^2 (matrix pays off) versus E near V (list is far smaller): the representation decision in one word. |
| **Degree** | undirected: number of incident edges; directed splits into in-degree and out-degree. |
| **Breadth-first search** | ring-by-ring traversal from a source using a FIFO queue; Theta(V+E) on lists; produces distances and a shortest-path tree. |
| **Level / distance** | dist[v] = number of edges on the shortest path from the source - BFS computes it exactly on unweighted graphs. |
| **BFS tree** | the parent-pointer tree: V - 1 edges in a connected graph; every non-tree edge joins same or adjacent levels. |
| **Enqueue-time marking** | a vertex is marked visited when ENQUEUED (not when dequeued) - the discipline that keeps each vertex in the queue once. |
| **Connected components** | the connected pieces of an undirected graph; BFS from every unvisited vertex counts them - a spanning tree per piece. |
| **Bipartite test** | 2-colour by BFS level parity; the graph is bipartite iff no edge joins two vertices of the same colour (equivalently: no odd cycle). |
| **DFS discovery/finish (d, f)** | the two timestamps bracketing a vertex's active period; intervals nest or are disjoint (parenthesis theorem). |
| **Parenthesis theorem** | [d[u], f[u]] and [d[v], f[v]] never partially overlap - one nests, or they are separate: the classification engine. |
| **Tree edge** | the edge along which a vertex was first discovered - the recursion's spine. |
| **Back edge** | to an ancestor still open (gray): in a directed graph, back edge <=> cycle exists. |
| **Forward edge** | directed only: to an already-finished DESCENDANT (u discovered v's subtree). |
| **Cross edge** | directed only: to a finished NON-descendant - intervals disjoint, v finished before u was discovered. |
| **DAG** | directed acyclic graph: a dependency structure; topological orders exist exactly for DAGs. |
| **Topological order** | a linear listing where every edge points forward; a DAG of n vertices has between 1 and n! valid orders. |
| **DFS finish-time order** | list vertices by decreasing f[]: a topological order of the DAG - the deepest-finishing dependencies land last-first. |
| **Kahn's algorithm** | queue of in-degree-0 vertices; output one, decrement its targets; enqueue new zeros - Theta(V+E), and a premature stall proves a cycle. |
| **In-degree / out-degree** | edges into / out of a vertex; Kahn's queue holds exactly the in-degree-0 vertices. |
| **Uniqueness condition** | the topological order is unique exactly when the DAG has a Hamiltonian path (every consecutive pair forced by an edge). |
| **Graph traversal** | a systematic visit of every reachable vertex exactly once: breadth-first (queue, rings) or depth-first (stack, dives) - the base of every graph algorithm. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Representation costs** | matrix: Theta(V^2) space, O(1) edge test, Theta(V^2) traversal; list: Theta(V+E) space, O(deg) test, Theta(V+E) traversal. |
| **Handshake law** | sum of undirected degrees = 2E; anchor graph degrees 2,3,2,2,3,2,2,2 sum to 18 = 2 x 9 edges. |
| **BFS distances (anchor, from 1)** | d = [0, 1, 1, 2, 2, 2, 3, 3]; parents: 2,3 <- 1; 4,5 <- 2; 6 <- 3; 8 <- 4; 7 <- 5; tree edges 7; non-tree 6-7, 5-8; path 1-2-5-7 (3 edges). |
| **Bipartite test** | 2-colour by BFS level parity; bipartite iff no edge joins equal colours iff no odd cycle; anchor partition {1,4,5,6} / {2,3,7,8}. |
| **DFS timestamps (anchor, from 1)** | dive 1-2-4-8-5-7-6-3; d = [1,2,8,3,5,7,6,4]; f = [16,15,9,14,12,10,11,13]; tree path 7 edges; back edges 2-5, 1-3. |
| **Edge classification (directed)** | target white -> tree; gray ancestor -> back (cycle); black descendant (d[u] < d[v] < f[v] < f[u]) -> forward; black non-descendant -> cross; example: 4->2 back, 1->3 forward, 5->3 cross. |
| **Topological sort** | decreasing DFS finish time, or Kahn's indegree-0 queue; example DAG: order 3,1,2,4,5,6 (or 3,2,1,4,5,6); every valid order starts with the unique source 3; exists iff acyclic. |

### Important concepts

- The representation decides the bill: O(V+E) traversals exist only on adjacency lists.
- BFS's levels ARE shortest edge-distances; the parent pointers rebuild one shortest path.
- DFS's timestamps give the parenthesis theorem, the four directed edge types, and both cycle tests.
- Bipartiteness is an odd-cycle question, and BFS's level colouring answers it constructively.
- Topological order exists exactly for DAGs; the DFS proof is the three-case finish-time argument; Kahn's queue is the constructive twin that also detects cycles.
- BFS memory scales with width, DFS memory with depth - both Theta(V+E) time on lists.

### Common mistakes

- Quoting O(V+E) without checking that the input is a list - on a matrix it is Theta(V^2), and the options test exactly this.
- Counting undirected list entries as E - each undirected edge lives in two lists; divide by two.
- Assuming a directed matrix is symmetric - it is asymmetric by definition (i to j does not imply j to i).
- Forgetting the diagonal: self-loops occupy (i, i); simple graphs exclude them, so the diagonal is all zeros there.
- Marking visited at DEQUEUE time - duplicates enter the queue and the trace diverges from every published answer.
- Reading BFS levels as weighted distances - levels count EDGES; weights need Chapter 6's relaxation machinery.
- Forgetting that a non-tree edge may join ADJACENT levels (like 6-7) - 'non-tree edges always join the same level' is the trap false statement.
- Claiming BFS finds ALL shortest paths - it finds one shortest path tree; several equal-length paths may exist (1 to 7 here).
- Calling an undirected non-tree edge 'cross' or 'forward' - undirected DFS only produces tree and back edges.
- Testing ancestry by redrawing the tree instead of the timestamps - d[u] < d[v] < f[v] < f[u] is faster and examinable.
- Confusing the directed cycle condition (any back edge) with the undirected one (back edge to a NON-PARENT - the edge to the parent is just the tree edge seen twice).
- Assuming DFS distances are shortest - DFS finds a spanning tree, never a shortest-path tree.
- Listing by INCREASING finish time - the order is DECREASING finish: dependencies finish last, so they list first.
- Assuming a topological sort always exists - only for DAGs; a single directed cycle empties Kahn's queue early.
- Believing the order is unique - the example DAG has several (1 and 2 commute); uniqueness needs a Hamiltonian path.
- Treating undirected graphs as topological-sortable - the concept is directed-only; the undirected analogue is just a vertex order.
- Answering 'is this order topological' by feel - scan every edge's positions; one backward edge invalidates the whole order.

### GATE examination notes

- The official topic 'graph traversals' maps onto Sections 4.2 and 4.3; topological sort is examined with the traversals and anchors Chapter 6's DAG shortest paths.
- Every queue snapshot, timestamp, edge classification, colouring and order in this chapter was verified by exact simulation in the project's checker (verify_algo.py).
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) Breadth-first search uses which data structure to manage the frontier?

- (A) a stack (LIFO)
- (B) a queue (FIFO)
- (C) a priority queue
- (D) a hash table

**Q2.** (E) In the anchor graph (edges 1-2, 1-3, 2-4, 2-5, 3-6, 6-7, 5-7, 5-8, 4-8), the BFS distance from vertex 1 to vertex 7 is:

- (A) 2
- (B) 3
- (C) 4
- (D) 1

**Q3.** (M) The space complexity of storing an adjacency list of a graph with V vertices and E edges is:

- (A) Theta(V^2)
- (B) Theta(E)
- (C) Theta(V + E)
- (D) Theta(V log E)

**Q4.** (M) The BFS tree of the anchor graph from vertex 1 has how many tree edges?

- (A) 8
- (B) 7
- (C) 9
- (D) 6

**Q5.** (M) In a DFS of an UNDIRECTED graph, the non-tree edges are always:

- (A) back edges
- (B) forward edges
- (C) cross edges
- (D) a mix of forward and cross edges

**Q6.** (M) In the directed example (timestamps d[1]=1, f[1]=10, d[3]=3, f[3]=6, d[5]=8, f[5]=9), the edge 5->3 is a:

- (A) tree edge
- (B) back edge
- (C) forward edge
- (D) cross edge

**Q7.** (H) For the DAG with edges 3->1, 3->2, 1->4, 2->4, 4->5, 4->6, 5->6, which of these is a valid topological order?

- (A) 1, 2, 3, 4, 5, 6
- (B) 3, 2, 1, 4, 5, 6
- (C) 2, 3, 1, 4, 5, 6
- (D) 3, 1, 2, 5, 4, 6

**Q8.** (H) In Kahn's algorithm on the same DAG, the initial queue (before any removal) contains:

- (A) 1, 2, 3
- (B) 3 only
- (C) 6 only
- (D) all six vertices

**Q9.** (M) A graph is bipartite if and only if:

- (A) it is connected
- (B) it has no odd cycle
- (C) it has no cycle at all
- (D) every vertex has even degree

**Q10.** (H) In the directed example (edges 1->2, 2->3, 3->4, 4->2, 1->3, 1->5, 5->3), the edge 1->3 is a:

- (A) tree edge
- (B) back edge
- (C) forward edge
- (D) cross edge

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | The FIFO discipline releases vertices in ring order - all of level k before any of level k+1; a stack would produce depth-first behaviour. |
| 2 | **B** | Level 3: 1-2-5-7 (or 1-3-6-7) - three edges, and BFS levels are exact edge-distances. |
| 3 | **C** | V list headers plus 2E entries (undirected) or E entries (directed) - Theta(V+E); the matrix's Theta(V^2) is the alternative. |
| 4 | **B** | Connected graph, 8 vertices: the BFS tree has V - 1 = 7 edges; the other 2 edges (6-7, 5-8) are non-tree. |
| 5 | **A** | Undirected DFS knows only tree and back: every non-tree edge is seen from the deeper endpoint back to a gray ancestor. |
| 6 | **D** | 3 finished (f=6) before 5 was discovered (d=8): intervals disjoint and 3 is not a descendant of 5 - a cross edge. |
| 7 | **B** | 3 before 1 and 2, 1 and 2 before 4, 4 before 5 and 6, 5 before 6 - option B honours all seven; A and C start before 3 (a violation), D places 5 before 4. |
| 8 | **B** | In-degrees are 1:1, 2:1, 3:0, 4:2, 5:1, 6:2 - vertex 3 is the only source, so every valid topological order starts with 3. |
| 9 | **B** | Two-colourable iff no odd cycle - BFS's level colouring tests it; even degrees and connectivity are unrelated conditions. |
| 10 | **C** | When 1 examines 1->3, vertex 3 is black and a descendant of 1 (d[1] < d[3] < f[3] < f[1]): a forward edge; 4->2 is the back edge closing the cycle 2-3-4-2. |

</details>
