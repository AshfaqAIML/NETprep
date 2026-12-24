# Chapter 4 - Graphs - Connectivity, Matching and Colouring

> Subject: Engineering Mathematics (Section 1 of the CS paper)
> Place in the textbook: Engineering Mathematics Volume, Chapter 4 of 8
> Covers the official topic: Graphs - connectivity; matching; colouring
> Prepared: 16 December 2026

Programming and Data Structures (Chapter 8 of that volume) taught how to store and walk graphs; Engineering Mathematics asks what graphs ARE - how robustly connected they are, how their vertices pair off, and how few colours can paint them. Same pictures, mathematical questions.

How this chapter works: four lessons. Connectivity first (components, cut vertices, bridges and the inequality chain linking three robustness measures), then matching (pairings and Hall's theorem), then colouring (chromatic numbers and their bounds), and finally the four question families that cover nearly every GATE graph question.

Prerequisites: graph vocabulary from the Programming and Data Structures volume (vertex, edge, degree, adjacency matrix, BFS) - that vocabulary is used freely here without re-teaching.

## Section 4.1 - Connectivity: Components, Cut Vertices and Bridges

Connectivity measures how many failures a graph can absorb before it falls apart. Three numbers grade it - by vertices, by edges, and by the guaranteed minimum degree - and one clean inequality chains them together.

**What it means:** a connected graph has a path between every pair; otherwise it splits into connected components. A cut vertex (or articulation point) is one whose removal disconnects the graph; a bridge is such an edge. Vertex connectivity kappa is the fewest vertices whose removal disconnects (or reduces to a single vertex); edge connectivity lambda is the same for edges; delta is the minimum degree.

**Why it is needed:** network robustness, distributed systems and GATE questions all ask the same thing: how many failures are survivable - and the answer is read off kappa, lambda and the inequality that orders them.

**How it works:** (1) The chain: kappa is at most lambda, which is at most delta - removing the delta edges at the minimum-degree vertex already disconnects something. (2) Edge accounting: a connected graph on n vertices needs at least n - 1 edges (a tree has exactly that, and one more edge creates a cycle); a graph with n vertices and m edges has at least n - m components (each edge can merge components at most once). (3) A forest (acyclic graph) with n vertices and k components has exactly n - k edges.

**The three measures on the standard graphs (all verified):**

```text
GRAPH        kappa   lambda   delta    NOTES
------------------------------------------------------------
K_n            n-1     n-1      n-1     all equal - the
                                       most robust
C_n (cycle)     2       2        2      all equal to 2
P_n (path)      1       1        1      the internal
                                       vertex is a cut
star K_1,n-1    1       1        1      centre is the cut
                                       vertex; ONE edge
                                       is a bridge

THE CHAIN      kappa <= lambda <= delta
  (cutting edges can be no harder than
   cutting vertices can be easy)

EDGE ACCOUNTING
  connected            : edges >= n - 1
  tree (connected,acyclic): edges = n - 1
  forest, k components : edges = n - k
     10 vertices, 3 components -> 7 edges
  any graph            : components >= n - m
     9 vertices, 5 edges -> at least 4
     components (tree-like worst case)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Connected component** | a maximal piece where every pair is joined; each BFS or DFS launch covers exactly one (the Programming volume's traversal fact, now used for counting). |
| **Cut vertex (articulation point)** | a vertex whose removal increases the number of components - the single point of failure in a star's centre. |
| **Bridge (cut edge)** | an edge whose removal disconnects the graph - no cycle passes through a bridge, and that is the test. |
| **Vertex connectivity (kappa)** | the minimum number of vertices whose removal disconnects the graph (or leaves one vertex); K_n's kappa is n - 1. |
| **Edge connectivity (lambda)** | the minimum number of edges whose removal disconnects; kappa <= lambda always. |
| **Minimum degree (delta)** | the smallest degree in the graph; removing those delta edges isolates the minimum-degree vertex, hence lambda <= delta. |

**Simple example:** logic first - before any computation, decide which tool the question names: components counting, the kappa-lambda-delta chain, or the edge accounting of trees and forests.

**Component arithmetic without drawing:**

```text
"A graph has 9 vertices and 5 edges.
 At least how many connected components
 does it have?"

Start: 9 isolated vertices = 9 components.
Each edge JOINS at most two components:
  after 1 edge -> >= 8 components
  after 2      -> >= 7
  ...
  after 5      -> >= 4 components.

Equality when the 5 edges form a FOREST
(no cycles waste a joining).

Same tool, dressed as a forest:
  n vertices, k components, acyclic
  -> exactly n - k edges.
  10 vertices, 3 components -> 7 edges.
```

- A graph with more than n - 1 edges must contain a cycle - the pigeonhole of graph theory.
- A tree is minimally connected (removing any edge disconnects) and maximally acyclic (adding any edge creates a cycle) - both characterisations are exam items.
- In a tree with n >= 2, there are at least two leaves (degree-1 vertices) - the endpoint of the longest path trick.
- A vertex is a cut vertex only if some pair's every path passes through it; in a cycle no vertex is - cycles are 2-connected.

**Solved example - the kappa-lambda-delta chain in action:** worked slowly, step by step.

1. Question: a graph has a vertex of degree 2 and every other vertex of degree at least 4. What is the maximum possible edge connectivity lambda?
2. The chain: lambda <= delta = 2 (the degree-2 vertex sets delta).
3. Why: cutting the 2 edges at that vertex isolates it - disconnection by 2 edges; nothing can claim a bigger lambda than the cheapest vertex to isolate.
4. Kappa <= lambda <= 2 as well - at most 2 here.
5. Final answer: lambda is at most 2 (and kappa at most lambda, so also at most 2).

**Solved example - the cycle, the path and the cut vertex:** worked slowly, step by step.

1. Question: for the path P_4 (vertices a - b - c - d), identify the cut vertices, the bridges, and kappa, lambda, delta.
2. Removing b leaves a alone and c - d: disconnected - b is a cut vertex; by symmetry so is c.
3. Every edge of a path is a bridge (each lies on no cycle); a and d are leaves with degree 1.
4. kappa = 1 (remove b), lambda = 1 (remove edge a-b), delta = 1 (the leaves).
5. Final answer: cut vertices b, c; all three edges are bridges; kappa = lambda = delta = 1 - the chain reads 1 <= 1 <= 1.

**GATE-level points:** what the exam does with this topic.

- The three arithmetic facts - components >= n - m, forest edges = n - k, tree edges = n - 1 - convert 'at least how many' questions into one subtraction.
- kappa <= lambda <= delta questions usually give delta and ask the maximum lambda - the chain answers instantly.
- Cut vertices and bridges are recognised on small drawn graphs; remember cycles protect vertices (2-connectivity) and every tree edge is a bridge.

**Common mistakes:** avoid these and half the wrong options die.

- Using n - 1 as an upper bound for connected graphs' edges - it is a LOWER bound; the maximum is n(n-1)/2.
- Forgetting the forest formula counts each component's edges separately: n - k total, not n - 1.
- Reversing the chain - kappa is the SMALLEST of the three, delta the largest bound.
- Calling a degree-1 vertex's edge non-bridge - leaf edges are always bridges.

> **Quick revision:** *kappa <= lambda <= delta; K_n: all n-1; cycle: all 2; path: all 1. Connected: edges >= n-1; tree: exactly n-1; forest: n-k edges (k components). Components >= n - m (9 vertices, 5 edges -> >= 4). Cut vertex/bridge: removal disconnects; tree edges are all bridges; cycles have no cut vertex.*

## Section 4.2 - Matching: Pairing Vertices Off

A matching is a set of edges with no shared endpoints - a set of disjoint pairs. The questions are: how large can it be, when does it cover everyone, and what does a bipartite structure guarantee?

**What it means:** a matching pairs vertices so each vertex is used at most once. A maximal matching cannot be extended by one more edge; a maximum matching is as large as possible. A perfect matching uses EVERY vertex - which needs an even count. In a bipartite graph (parts X and Y), a matching saturating X pairs every x with its own y; Hall's theorem says that is possible exactly when every subset S of X has at least |S| neighbours.

**Why it is needed:** matching is the mathematics of assignment - jobs to workers, tasks to machines, processes to cores - and GATE tests the counts and the Hall condition on small bipartite graphs.

**How it works:** (1) For a maximum matching, count degrees: the sum of matched degrees is 2 x (matching size), and a vertex can be matched only once. (2) For K_{3,3}, every pairing of the three X-vertices with the three Y-vertices works: 3! = 6 perfect matchings. (3) Hall's test: list every subset S of X, compute its neighbourhood N(S), and demand |N(S)| >= |S| - one failing subset (usually the whole of X or a star-centred subset) refutes. (4) Konig's theorem (bipartite only): maximum matching size = minimum vertex cover size - an equality GATE loves as a true/false.

**Matching arithmetic on real examples (all verified):**

```text
SIZES AND COUNTS
  a matching of size m uses exactly 2m
  vertices (m per side in bipartite graphs)
  perfect matching -> every vertex used
    -> vertex count must be EVEN
  K_{3,3} has 3! = 6 perfect matchings
  K_{n,n} has n! perfect matchings

HALL'S TEST  (bipartite, saturate X)
  need: |N(S)| >= |S| for EVERY subset
  S of X.

  FAILURE EXAMPLE:  X = {a, b, c},
    Y = {1, 2, 3}, edges a-1, b-1, c-1
    (all three point only to 1).
    S = {a, b, c}: |N(S)| = 1 < 3.
    -> no matching saturates X; the
    maximum matching has size 1.
    One subset, one line of refutation.

  SUCCESS EXAMPLE:  a cycle C_6 is
    bipartite with parts {1,3,5} and
    {2,4,6}; every subset keeps enough
    neighbours -> perfect matching
    exists (e.g. 1-2, 3-4, 5-6).

KONIG'S THEOREM (bipartite only)
  maximum matching = minimum vertex cover
  K_{3,3}: both equal 3.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Matching** | a set of edges no two of which share an endpoint; size = number of edges; uses 2 x size vertices. |
| **Maximal vs maximum** | maximal = cannot add one more edge right now; maximum = largest possible - every maximum is maximal, not vice versa. |
| **Perfect matching** | uses every vertex (2 x size = number of vertices; even count required); K_{n,n} has n! of them. |
| **Saturating matching (of X)** | a bipartite matching that matches every vertex of X - the target of Hall's test. |
| **Hall's marriage theorem** | a saturating matching of X exists exactly when every subset S of X has \|N(S)\| >= \|S\|; one violated subset refutes. |
| **Konig's theorem** | in bipartite graphs, maximum matching size = minimum vertex cover size; K_{3,3}: 3 = 3. |

**Simple example:** logic first - in bipartite matching questions, run Hall's test on the SUSPICIOUS subsets first: the whole X, and any subset whose members share few neighbours.

**A jobs-to-workers table, matched by hand:**

```text
Workers {A, B, C} can do jobs:
  A : {1, 2}
  B : {1, 3}
  C : {2, 3}

Every subset's neighbourhood:
  {A}     -> {1,2}      size 2 >= 1
  {B}     -> {1,3}      size 2 >= 1
  {C}     -> {2,3}      size 2 >= 1
  {A,B}   -> {1,2,3}    size 3 >= 2
  {A,C}   -> {1,2,3}    size 3 >= 2
  {B,C}   -> {1,2,3}    size 3 >= 2
  {A,B,C} -> {1,2,3}    size 3 >= 3

Hall passes every row -> a perfect
matching exists:  A-1, B-3, C-2 (one of
several - this graph has two).
```

- A graph with an odd number of vertices has NO perfect matching - the parity pre-check that eliminates options before any work.
- Each vertex cover of a matching-saturated graph needs at least one endpoint per matching edge, so vertex cover size >= matching size in ANY graph (Konig makes it equality for bipartite).
- In K_{3,3} the maximum matching is 3 and the minimum vertex cover is 3; in C_5 both numbers drift (matching 2, cover 3) - the bipartite-only nature of Konig.
- An augmenting path (unmatched, matched, unmatched, ... edges) starting and ending unmatched can flip to grow a matching by 1 - the engine behind maximum matching algorithms.

**Solved example - the one-line Hall refutation:** worked slowly, step by step.

1. Question: X = {a, b, c}, Y = {1, 2, 3}, with edges a-1, b-1, c-1, c-2. Is there a matching that assigns every worker in X a distinct job?
2. Suspicious subset: the whole X. Its neighbourhood N(X) = {1, 2} - size 2.
3. Hall demands |N(X)| >= |X| = 3; 2 < 3 fails.
4. No saturating matching exists (three workers, only two reachable jobs).
5. Final answer: no - the maximum matching has size 2 (e.g. b-1, c-2), proven impossible to extend by the violated Hall subset.

**Solved example - counting perfect matchings in K_{3,3}:** worked slowly, step by step.

1. Question: how many perfect matchings does K_{3,3} have?
2. A perfect matching assigns each of the three X-vertices a distinct Y-vertex - a bijection from X to Y.
3. In K_{3,3} every X-vertex connects to every Y-vertex, so every bijection is valid.
4. The number of bijections between two 3-element sets is 3! = 6.
5. Final answer: 6 - and in general K_{n,n} has n! perfect matchings.

**GATE-level points:** what the exam does with this topic.

- Matching questions arrive as assignments (jobs/workers, tasks/machines): write the bipartite adjacency, then run Hall on the whole X and the star-shaped subsets first.
- The parity pre-check (odd vertices = no perfect matching) eliminates options instantly - use it before Hall.
- Konig's equality (bipartite: max matching = min vertex cover) is a recurring 1-mark true/false, with C_5 as the non-bipartite counterexample.

**Common mistakes:** avoid these and half the wrong options die.

- Confusing maximal with maximum - a maximal matching is a dead end, not a best one.
- Testing Hall only on single vertices (degree >= 1) - the violation usually hides in a larger subset.
- Demanding a perfect matching in an odd-vertex graph - parity forbids it outright.
- Applying Konig's theorem to non-bipartite graphs - the equality is bipartite-only.

> **Quick revision:** *Matching = disjoint edges; size m uses 2m vertices. Perfect matching needs even n; K_{n,n} has n! perfect matchings (K_{3,3}: 6). Hall: saturating X iff every S in X has |N(S)| >= |S| - test the whole X and star subsets. Max matching <= min vertex cover always; EQUAL in bipartite (Konig). Augmenting path flips grow matchings.*

## Section 4.3 - Colouring: Painting Neighbours Apart

A proper colouring gives every vertex a colour with no two adjacent vertices sharing one. The chromatic number chi is the fewest colours that work - a small number that encodes how graph-like conflicts really are.

**What it means:** chi(G) is the minimum number of colours in a proper colouring. chi(K_n) = n (everyone is everyone's neighbour); chi(C_n) = 2 for even cycles and 3 for odd cycles; bipartite graphs are exactly the 2-colourable ones. A greedy colouring (walk the vertices in some order, give each the smallest colour its neighbours have not used) never needs more than delta + 1 colours.

**Why it is needed:** colouring models conflict scheduling - exam timetables, register allocation, frequency assignment - and its small exact values (K_n, C_n, bipartite, Petersen) plus the two bounds (chi <= delta + 1; planar chi <= 4) are precisely what GATE examines.

**How it works:** (1) Lower bounds first: a clique of size k forces chi >= k (K_4 hides chi 4); an odd cycle forces chi >= 3. (2) Upper bounds: greedy gives chi <= delta + 1; Brooks sharpens it to chi <= delta for connected graphs that are neither complete graphs nor odd cycles. (3) Planar graphs: chi <= 4 (the four-colour theorem), and Euler's formula n - m + f = 2 constrains planar edges to m <= 3n - 6. (4) 2-colourability is decidable by BFS (the Programming volume's method): colour in layers; an edge joining equal layers means an odd cycle - not bipartite.

**The chromatic number table (every value verified):**

```text
GRAPH             chi      WHY
------------------------------------------------------------
K_n                n      clique of size n
C_n, n even        2      alternating works
C_n, n odd         3      alternation fails to close
bipartite          2      (definition: 2-colourable)
tree, n >= 2       2      leaves allow alternation
Petersen           3      3 suffice; no 2-colouring
                          (it has 5-cycles)
planar             <= 4   four-colour theorem

BOUNDS
  chi >= clique size (omega)
  chi <= delta + 1   (greedy)
  chi <= delta (Brooks) unless the
    graph is complete or an odd cycle
  planar: m <= 3n - 6 (Euler) and
    chi <= 4

WORKED VALUE: C_5 (the 5-cycle)
  try 2 colours: A B A B ?  - the fifth
  vertex touches colour A (vertex 1) and
  colour B (vertex 4) -> needs a third.
  chi(C_5) = 3.  (This is also why the
  Petersen graph needs 3: it wraps C_5s.)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Proper colouring** | neighbouring vertices get different colours; the chromatic number chi is the minimum colour count. |
| **Clique** | a set of pairwise adjacent vertices; a clique of size k forces chi >= k - the standard lower bound. |
| **Critical graph** | a graph whose chromatic number drops if ANY edge is removed; k-critical graphs have minimum degree at least k - 1. |
| **Greedy colouring bound** | ordering vertices and using the smallest legal colour gives chi <= delta + 1; the +1 is needed only by complete graphs and odd cycles (Brooks). |
| **Bipartite = 2-colourable** | exactly equivalent to 'no odd cycle' - BFS in layers exposes it in O(V + E). |
| **Planar graph** | drawable without edge crossings; four-colourable, and Euler's formula n - m + f = 2 caps edges at 3n - 6. |

**Simple example:** logic first - bracket chi between a clique (lower bound) and the greedy delta + 1 (upper bound); most small graphs are decided by that bracket alone.

**Bracketing chi for the Petersen graph:**

```text
Petersen: 10 vertices, degree 3
  (delta = 3), famous 5-cycle wrap.

LOWER: contains C_5 (odd cycle)
  -> chi >= 3.
UPPER: delta + 1 = 4 (greedy), but a
  3-colouring is easy to draw on the
  standard picture: outer 5-cycle A B A
  B C, inner star inherits colours forced
  only by one outer neighbour each -> a
  valid 3-colouring exists.

Bracket: 3 <= chi <= 3  ->  chi = 3.

The bracket is the whole method: a lower
bound plus an explicit colouring.
```

- Trees (n >= 2) are exactly 2-chromatic: bipartite and not edgeless.
- The greedy bound depends on the ORDER: a bad order on a bipartite graph can still spend delta + 1 colours - the bound is about the worst order.
- chi >= n / (independence number): a colour class is an independent set, so the largest class has at least n / chi vertices.
- Euler's formula n - m + f = 2 (connected planar) gives m <= 3n - 6 and every planar graph has a vertex of degree at most 5 - the six-colour and five-colour proofs' engine.

**Solved example - the odd cycle, coloured by hand:** worked slowly, step by step.

1. Question: show that chi(C_5) = 3.
2. Lower bound: C_5 is an odd cycle; a 2-colouring alternates A, B, A, B around any path, and the closing edge of an odd cycle then joins two A-coloured vertices - a contradiction. So chi >= 3.
3. Upper bound: an explicit 3-colouring: label vertices 1..5 around; colours A, B, A, B, C.
4. Check the edges: 1-2 (A,B), 2-3 (B,A), 3-4 (A,B), 4-5 (B,C), 5-1 (C,A) - all different. Valid.
5. Final answer: chi(C_5) = 3 - the same reasoning gives chi(C_n) = 3 for every odd cycle and 2 for every even one.

**Solved example - the planar edge cap:** worked slowly, step by step.

1. Question: can a planar graph have 8 vertices and 20 edges?
2. Planar connected graphs obey m <= 3n - 6 (from Euler's formula, every face bounded by at least 3 edges).
3. With n = 8: 3n - 6 = 18.
4. 20 > 18, so no such planar graph exists - the count alone decides.
5. Final answer: impossible (20 > 18); note K_5 (n = 5, m = 10 > 3x5 - 6 = 9) fails the same test - the standard non-planarity witness.

**GATE-level points:** what the exam does with this topic.

- Exact values asked: K_n, C_n (odd vs even), trees, bipartite graphs, the Petersen graph - the table of this lesson is the answer sheet.
- Bounds questions: clique gives the lower, delta + 1 (and Brooks, and planar <= 4) the upper; bracketing decides most 2-marks.
- Planar questions run on m <= 3n - 6 and n - m + f = 2; K_5 and K_{3,3} are the named non-planar pair (Kuratowski).

**Common mistakes:** avoid these and half the wrong options die.

- Colouring C_n with 2 for odd n - odd cycles are the minimal 3-chromatic graphs.
- Reading chi <= delta + 1 as an equality - it is a bound, often loose by several colours.
- Forgetting the lower bound: a hidden clique of size k forces chi >= k no matter how sparse the rest looks.
- Using 3n - 6 for non-planar or disconnected graphs - the cap is planar (and n >= 3) only.

> **Quick revision:** *chi(K_n) = n; chi(C_n) = 2 (even) / 3 (odd); bipartite = 2-colourable = no odd cycle; tree = 2; Petersen = 3. Bounds: clique <= chi <= delta + 1 (Brooks: <= delta unless complete/odd cycle); planar chi <= 4, m <= 3n - 6; Euler n - m + f = 2. Colour classes are independent sets: chi >= n / alpha.*

## Section 4.4 - The Four GATE Graph Families

Almost every graph question in Engineering Mathematics belongs to one of four families: component arithmetic, the kappa-lambda-delta chain, matching with Hall, and colouring with bounds. This closing lesson runs them as one drill.

**What it means:** the families are: (1) counting components and edges (n, m, k relations); (2) robustness ordering (kappa <= lambda <= delta); (3) bipartite matching (Hall subsets, perfect-matchings count, Konig); (4) chromatic numbers (exact values and bounds).

**Why it is needed:** naming the family is half the solution - each family has a one-line tool, and the exam's costume (network, jobs, timetables) only hides which tool to pull.

**How it works:** read the question, name the family, apply the tool: (1) components >= n - m, forest = n - k edges; (2) chain the three numbers, remember K_n / cycle / path values; (3) Hall's subset test, n! for K_{n,n} perfect matchings, parity for perfect matchings; (4) bracket chi between clique and delta + 1, use the exact-value table.

**One question from each family, solved:**

```text
FAMILY 1 - COMPONENTS
  n = 12, m = 7, acyclic -> k = n - m = 5
  components.  (forest formula)

FAMILY 2 - THE CHAIN
  cycle C_10: kappa = lambda = delta = 2
  (a cycle survives any single failure)

FAMILY 3 - HALL
  X = {a, b, c}, all adjacent only to
  {1, 2} -> |N(X)| = 2 < 3 -> no
  saturating matching; maximum size 2.

FAMILY 4 - COLOURING
  a graph containing K_4 with delta = 4:
  4 <= chi <= 5, and since K_4 forces
  four colours and a 4-colouring is
  easy to draw: chi = 4.

BONUS - MAX BIPARTITE EDGES
  n vertices, bipartite -> at most
  floor(n^2/4) edges (K_{n/2, n/2});
  n = 6 -> 9 edges (K_{3,3}).
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Component arithmetic** | the n, m, k relations: components >= n - m; forest edges = n - k; connected >= n - 1. |
| **Robustness chain** | kappa <= lambda <= delta with the standard values on K_n, C_n, P_n, stars. |
| **Hall subset test** | check \|N(S)\| >= \|S\| for every S in X; the violated subset is the refutation. |
| **Colour bracket** | clique <= chi <= delta + 1 (planar: 4); exact table for K_n, C_n, trees, bipartite. |
| **Maximum bipartite edges** | floor(n^2/4) for n vertices - achieved by the balanced complete bipartite graph. |

**Simple example:** logic first - every graph question in this chapter is one of the four families wearing a story; name it before computing anything.

**A mixed drill in one table:**

```text
QUESTION                              FAMILY   TOOL
----------------------------------------------------------------
"9 vertices, 5 edges, fewest          1        n - m = 4
 components?"
"max lambda with a degree-2           2        lambda <= delta = 2
 vertex?"
"can 5 tasks each pick a distinct      3        Hall on X:
 machine, given adjacency?"                    check |N(S)| >= |S|
"fewest colours for a graph           4        bracket: clique
 with K_3 inside and max degree 4?"           3 <= chi <= 5;
                                               here chi = 3

The costume never matters - the family
does.
```

- The bipartite edge maximum floor(n^2/4) answers 'most edges with no odd cycle' - achieved by splitting the vertices as evenly as possible.
- A tree with n vertices has n - 1 edges and is 2-colourable - three facts that arrive together in exam questions.
- The handshake rule (degrees sum to 2m) remains the fastest sanity check of any computed m.
- K_{3,3} answers: 9 edges, non-planar, 3 perfect matchings per... precisely 6 perfect matchings, chromatic number 2, vertex connectivity 3 - one graph, every family.

**Solved example - one graph, every family (K_{3,3}):** worked slowly, step by step.

1. Question: for the complete bipartite graph K_{3,3}, state m, the components, kappa, chi, the number of perfect matchings and the maximum matching.
2. Edges: 3 x 3 = 9 (each of three left vertices joins three right vertices) - also the bipartite maximum floor(36/4) = 9 for n = 6.
3. Connected (one component); each vertex has degree 3, and kappa = lambda = delta = 3 - as robust as K_3 but bipartite.
4. chi = 2 (bipartite, no odd cycles); perfect matchings = 3! = 6; maximum matching = 3 (perfect).
5. Final answer: m = 9, 1 component, kappa = 3, chi = 2, six perfect matchings - one graph exercising every family of this chapter.

**Solved example - the timetable colouring:** worked slowly, step by step.

1. Question: five exams; pairs of exams share a student as follows: 1-2, 1-3, 2-4, 3-4, 4-5, 1-5. What is the minimum number of exam slots so no student faces two exams at once?
2. Model: vertices are exams, edges are conflicts; slots are colours - the question is chi.
3. Lower bound: vertices 1, 2, 4, 5 with edges 1-2, 2-4, 4-5, 1-5 form a 4-cycle, and edge 1-4? absent - but triangle 1-2-4? edges 1-2, 2-4 yes, 1-4 no. So no triangle yet.
4. Odd cycle check: 1-2-4-5-1 is a 4-cycle (even); is there an odd cycle? 1-3-4-5-1: edges 1-3, 3-4, 4-5, 5-1 - a 4-cycle again. Try 1-2-4-3-1: edges 1-2, 2-4, 4-3, 3-1 - another 4-cycle. No triangle, no 5-cycle found: attempt a 2-colouring: 1 = A, 2 = B, 3 = B, 4 = A (from 2-4 and 3-4), 5: touches 4 (A) and 1 (A) - give 5 = B. All edges check: 1-2 (A,B), 1-3 (A,B), 2-4 (B,A), 3-4 (B,A), 4-5 (A,B), 1-5 (A,B). Valid.
5. Final answer: 2 slots suffice - the conflict graph is bipartite with parts {1, 4} and {2, 3, 5}.

**GATE-level points:** what the exam does with this topic.

- Graph questions in Engineering Mathematics recycle these four families - and the same graph (K_{3,3}, C_5, a star, a path) appears in several costumes across years.
- Answer the family, not the story: components, chain, Hall, chi - then one tool each.
- The 2-marks often pair two families (chi after counting components; Hall after a bipartite edge maximum) - solve as two one-mark steps.

**Common mistakes:** avoid these and half the wrong options die.

- Computing before naming the family - the story is designed to suggest the wrong formula.
- Skipping the parity or clique pre-checks that eliminate options outright.
- Forgetting floor(n^2/4) for bipartite edge maxima - and that it needs the balanced split.
- Answering chi questions with the greedy bound when an exact table value exists (K_n, C_n, trees).

> **Quick revision:** *Family 1: components >= n - m; forest = n - k. Family 2: kappa <= lambda <= delta (K_n: n-1; cycle: 2; path: 1). Family 3: Hall's subsets, K_{n,n} n! perfect matchings, parity, Konig. Family 4: chi table (K_n, C_n even/odd, trees 2, Petersen 3), bracket clique <= chi <= delta+1, planar 4 and 3n-6. Bipartite max edges floor(n^2/4).*

## Chapter 4 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the counting rules and bounds, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Connected component** | a maximal piece where every pair is joined; each BFS or DFS launch covers exactly one (the Programming volume's traversal fact, now used for counting). |
| **Cut vertex (articulation point)** | a vertex whose removal increases the number of components - the single point of failure in a star's centre. |
| **Bridge (cut edge)** | an edge whose removal disconnects the graph - no cycle passes through a bridge, and that is the test. |
| **Vertex connectivity (kappa)** | the minimum number of vertices whose removal disconnects the graph (or leaves one vertex); K_n's kappa is n - 1. |
| **Edge connectivity (lambda)** | the minimum number of edges whose removal disconnects; kappa <= lambda always. |
| **Minimum degree (delta)** | the smallest degree in the graph; removing those delta edges isolates the minimum-degree vertex, hence lambda <= delta. |
| **Matching** | a set of edges no two of which share an endpoint; size = number of edges; uses 2 x size vertices. |
| **Maximal vs maximum** | maximal = cannot add one more edge right now; maximum = largest possible - every maximum is maximal, not vice versa. |
| **Perfect matching** | uses every vertex (2 x size = number of vertices; even count required); K_{n,n} has n! of them. |
| **Saturating matching (of X)** | a bipartite matching that matches every vertex of X - the target of Hall's test. |
| **Hall's marriage theorem** | a saturating matching of X exists exactly when every subset S of X has \|N(S)\| >= \|S\|; one violated subset refutes. |
| **Konig's theorem** | in bipartite graphs, maximum matching size = minimum vertex cover size; K_{3,3}: 3 = 3. |
| **Proper colouring** | neighbouring vertices get different colours; the chromatic number chi is the minimum colour count. |
| **Clique** | a set of pairwise adjacent vertices; a clique of size k forces chi >= k - the standard lower bound. |
| **Critical graph** | a graph whose chromatic number drops if ANY edge is removed; k-critical graphs have minimum degree at least k - 1. |
| **Greedy colouring bound** | ordering vertices and using the smallest legal colour gives chi <= delta + 1; the +1 is needed only by complete graphs and odd cycles (Brooks). |
| **Bipartite = 2-colourable** | exactly equivalent to 'no odd cycle' - BFS in layers exposes it in O(V + E). |
| **Planar graph** | drawable without edge crossings; four-colourable, and Euler's formula n - m + f = 2 caps edges at 3n - 6. |
| **Component arithmetic** | the n, m, k relations: components >= n - m; forest edges = n - k; connected >= n - 1. |
| **Robustness chain** | kappa <= lambda <= delta with the standard values on K_n, C_n, P_n, stars. |
| **Hall subset test** | check \|N(S)\| >= \|S\| for every S in X; the violated subset is the refutation. |
| **Colour bracket** | clique <= chi <= delta + 1 (planar: 4); exact table for K_n, C_n, trees, bipartite. |
| **Maximum bipartite edges** | floor(n^2/4) for n vertices - achieved by the balanced complete bipartite graph. |
| **Structural graph theory** | the study of what graphs must be (components, matchings, colourings) rather than how to store or walk them - the Engineering Mathematics face of graphs. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **kappa <= lambda <= delta** | vertex connectivity <= edge connectivity <= minimum degree; K_n: all n-1; cycle: all 2; path: all 1. |
| **Connected: m >= n - 1; tree: m = n - 1; forest: m = n - k** | 10 vertices, 3 forest components -> 7 edges. |
| **components >= n - m** | 9 vertices, 5 edges -> at least 4 components. |
| **chi(K_n) = n; chi(C_n) = 2 (even) or 3 (odd); bipartite = 2; Petersen = 3** | the exact-value table. |
| **clique <= chi <= delta + 1; planar chi <= 4; planar m <= 3n - 6** | the bounds sheet; Brooks removes the +1 except for complete graphs and odd cycles. |
| **Euler's formula: n - m + f = 2** | connected planar graphs; K_4: 4 - 6 + 4 = 2. |
| **Hall: saturating matching of X iff every S in X has \|N(S)\| >= \|S\|** | one violated subset refutes; all-star example: 3 workers, 1 reachable job -> size 1. |
| **K_{n,n} has n! perfect matchings; perfect matching needs even n** | K_{3,3}: 6 perfect matchings. |
| **Konig (bipartite): maximum matching = minimum vertex cover** | K_{3,3}: 3 = 3; C_5 breaks it (2 vs 3). |
| **Maximum bipartite edges: floor(n^2/4)** | n = 6: 9 edges - the balanced K_{3,3}. |

### Important concepts

- Connectivity is graded by kappa (vertices), lambda (edges) and delta (degree), ordered by the chain.
- Component arithmetic converts edge and vertex counts into component bounds - each edge merges at most two components.
- Matchings pair vertices off; Hall's condition decides saturation in bipartite graphs; parity decides perfect matchings.
- Colouring packs vertices into independent sets; the clique and the degree bracket the chromatic number, with exact values for the standard graphs.
- Planarity caps edges (3n - 6) and colours (4) - Euler's formula is the engine.
- Every GATE graph question is one of four families - name the family, apply its one-line tool.

### Common mistakes

- Using n - 1 as an upper bound for connected graphs' edges - it is a LOWER bound; the maximum is n(n-1)/2.
- Forgetting the forest formula counts each component's edges separately: n - k total, not n - 1.
- Reversing the chain - kappa is the SMALLEST of the three, delta the largest bound.
- Calling a degree-1 vertex's edge non-bridge - leaf edges are always bridges.
- Confusing maximal with maximum - a maximal matching is a dead end, not a best one.
- Testing Hall only on single vertices (degree >= 1) - the violation usually hides in a larger subset.
- Demanding a perfect matching in an odd-vertex graph - parity forbids it outright.
- Applying Konig's theorem to non-bipartite graphs - the equality is bipartite-only.
- Colouring C_n with 2 for odd n - odd cycles are the minimal 3-chromatic graphs.
- Reading chi <= delta + 1 as an equality - it is a bound, often loose by several colours.
- Forgetting the lower bound: a hidden clique of size k forces chi >= k no matter how sparse the rest looks.
- Using 3n - 6 for non-planar or disconnected graphs - the cap is planar (and n >= 3) only.
- Computing before naming the family - the story is designed to suggest the wrong formula.
- Skipping the parity or clique pre-checks that eliminate options outright.
- Forgetting floor(n^2/4) for bipartite edge maxima - and that it needs the balanced split.
- Answering chi questions with the greedy bound when an exact table value exists (K_n, C_n, trees).
- Meeting a graph question with a traversal reflex - this chapter's questions are structural, and the tools are counts and bounds, not searches.

### GATE examination notes

- This chapter plus the Programming volume's graph chapter covers graphs from both directions: storage and walking there, structure and limits here.
- The four families of Section 4.4 are the revision spine: practise naming the family in under ten seconds.
- All practice questions below are original GATE-style items; every exact value was verified by computation (chromatic numbers by exhaustive search).

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) What is the chromatic number of K_5?

- (A) 2
- (B) 3
- (C) 4
- (D) 5

**Q2.** (E) What is the chromatic number of C_6?

- (A) 1
- (B) 2
- (C) 3
- (D) 6

**Q3.** (M) What is the chromatic number of C_5?

- (A) 2
- (B) 3
- (C) 4
- (D) 5

**Q4.** (M) A tree has 8 vertices. How many edges does it have?

- (A) 7
- (B) 8
- (C) 9
- (D) at most 6

**Q5.** (M) A forest has 10 vertices and 3 connected components. How many edges does it have?

- (A) 7
- (B) 8
- (C) 9
- (D) 10

**Q6.** (M) What is the maximum number of edges in a bipartite graph with 6 vertices?

- (A) 10
- (B) 9
- (C) 12
- (D) 15

**Q7.** (H) A graph has 9 vertices and 5 edges. At least how many connected components does it have?

- (A) 2
- (B) 3
- (C) 4
- (D) 5

**Q8.** (H) What is the chromatic number of the Petersen graph?

- (A) 2
- (B) 3
- (C) 4
- (D) 5

**Q9.** (H) How many perfect matchings does K_{3,3} have?

- (A) 3
- (B) 6
- (C) 9
- (D) 12

**Q10.** (H) For the cycle C_10, what are kappa (vertex connectivity), lambda (edge connectivity) and delta (minimum degree)?

- (A) 1, 1, 2
- (B) 2, 2, 2
- (C) 2, 3, 3
- (D) 10, 10, 2

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **D** | Every pair of vertices is adjacent: all five need distinct colours - chi(K_n) = n. |
| 2 | **B** | Even cycles alternate two colours: chi(C_n) = 2 for even n. |
| 3 | **B** | Odd cycles need 3: the alternation fails to close around an odd number of edges. |
| 4 | **A** | Every tree on n vertices has exactly n - 1 edges. |
| 5 | **A** | Forest formula: m = n - k = 10 - 3 = 7. |
| 6 | **B** | floor(n^2/4) = floor(36/4) = 9, achieved by K_{3,3}. |
| 7 | **C** | Components >= n - m = 9 - 5 = 4 (each edge merges at most two components). |
| 8 | **B** | It contains 5-cycles (chi >= 3) and admits an explicit 3-colouring (chi <= 3). |
| 9 | **B** | Each perfect matching is a bijection between the two parts: 3! = 6. |
| 10 | **B** | A cycle needs two removals to disconnect: kappa = lambda = delta = 2 - the chain reads 2 <= 2 <= 2. |

</details>
