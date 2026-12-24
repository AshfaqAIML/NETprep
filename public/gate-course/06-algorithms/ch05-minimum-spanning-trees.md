# Chapter 5 - Minimum Spanning Trees: Prim and Kruskal

> Subject: Algorithms (Section 5 of the CS paper)
> Place in the textbook: Algorithms Volume, Chapter 5 of 6
> Covers the official topic: minimum spanning trees (Prim and Kruskal)
> Prepared: 16 December 2026

Connect every vertex as cheaply as possible: that is the spanning-tree problem, and it sits under cables, pipelines, networks and clustering. Two greedys solve it - Prim grows one tree outward, Kruskal grows a forest that fuses - and one theorem, the cut property, proves them both correct.

How this chapter works: four lessons. The problem and the cut/cycle properties first (the exchange arguments behind every MST proof), then Prim's algorithm with its key-array trace, then Kruskal's with union-find and its accept/reject trace, and finally the properties the exam loves: uniqueness with distinct weights, MST versus shortest-path tree, and the counting questions.

Prerequisites: Chapter 4 (graph representations and traversals) and Chapter 2's heap ideas (the binary heap from PDS Chapter 7 is Prim's priority queue). The exam habit for this chapter: every MST question is answered by TRACING the named algorithm on the given edge list - and both traces in this chapter were verified edge by edge in the project's checker.

## Section 5.1 - The Problem and the Cut and Cycle Properties

A spanning tree is any subgraph that reaches all vertices with no cycle - V vertices, V - 1 edges. A minimum one is the cheapest such; finding it is the MST problem, and two exchange properties govern it completely.

**What it means:** the CUT property: for any partition of the vertices into two non-empty sets, the lightest edge crossing the partition belongs to some MST (to every MST when weights are distinct). The CYCLE property is the mirror: on any cycle, the heaviest edge belongs to no MST (distinct weights). Cut = lightest crossing edge is safe; cycle = heaviest cycling edge is doomed. Prim and Kruskal are just two schedules for applying the cut property - edge by edge across the growing tree's boundary (Prim) or globally by weight (Kruskal).

**Why it is needed:** every MST argument in the exam reduces to one of the two properties: 'why does Kruskal reject 1-3?' (cycle property: it closes a cycle), 'must the lightest edge be in the MST?' (cut property: take S = its endpoints), 'what if all weights are equal?' (every spanning tree is minimum - uniqueness fails). The properties also settle correctness proofs: greedy choice = cut property; that is the whole proof of both algorithms.

**How it works:** (1) Cut property proof sketch: let e be the lightest edge across cut (S, V-S) and T an MST without it; T + e creates a cycle that crosses the cut twice, so it contains another crossing edge e'; swapping e for e' cannot increase the weight (e is lightest) - so some MST contains e. (2) Cycle property: same exchange, reversed - the heaviest cycle edge can always be swapped out. (3) Distinct weights make both properties say 'every' and 'no' instead of 'some' - the uniqueness theorem follows.

**The anchor graph and its two governing properties:**

```text
ANCHOR GRAPH (all weights
distinct: 1,2,3,4,5,6,7,
8,10)

   1 --1-- 2 --5-- 4
   |       |     / | \
   4       2    8  3  6
   |       |   /   |   \
   3 --10-- 5--3---+    6
        (5-6: 7)

  EDGE LIST (sorted by weight)
  1-2 (1)   2-3 (2)
  4-5 (3)   1-3 (4)
  2-4 (5)   4-6 (6)
  5-6 (7)   3-4 (8)
  3-5 (10)

CUT PROPERTY (the engine)
  take any partition, e.g.
  S = {1, 2, 3}:
  crossing edges:
    1-3? no (inside) ->
    2-4 (5), 3-4 (8),
    3-5 (10)
  lightest crossing:
    2-4 (5)
  -> 2-4 is in THE MST
    (distinct weights ->
     every MST)

CYCLE PROPERTY
  cycle 1-2-3-1:
    edges 1, 2, 4
  heaviest: 1-3 (4)
  -> 1-3 is in NO MST

MST PREVIEW (verified):
  edges 1-2, 2-3, 4-5,
  2-4, 4-6
  weight = 1+2+3+5+6 = 17
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Spanning tree** | a subgraph reaching every vertex, connected and acyclic: exactly V - 1 edges; V = 6 -> 5 edges. |
| **Minimum spanning tree** | the spanning tree of least total weight; with distinct weights it is unique; all-equal weights make every spanning tree minimum. |
| **Cut property** | the lightest edge across any partition belongs to some MST - with distinct weights, to every MST; the correctness engine of Prim and Kruskal. |
| **Cycle property** | the heaviest edge on any cycle belongs to no MST (distinct weights) - the rejection rule behind Kruskal's skips. |
| **Exchange argument** | the proof pattern of both properties: build a cycle through the disputed edge, swap, compare weights - the same machinery as Chapter 3's greedy proofs. |
| **Cayley's formula (context)** | the complete graph K_n has n^(n-2) spanning trees: K4 has 16 - a count item that appears as a one-liner. |

**Simple example:** logic first - 'is edge e in some/every/no MST?' is always a property question: lightest across SOME cut -> yes; heaviest on SOME cycle -> no (with distinct weights).

**Settling three edges with the properties:**

```text
Q1: must 1-2 (weight 1)
    be in the MST?
  cut S = {1}, V-S = rest:
  crossing edges from 1:
    1-2 (1), 1-3 (4)
  lightest: 1-2
  -> CUT PROPERTY: in
     EVERY MST.

Q2: can 1-3 (weight 4)
    be in the MST?
  cycle 1-2-3-1 has
  weights 1, 2, 4:
  1-3 is the HEAVIEST
  -> CYCLE PROPERTY:
     in NO MST.
  (Kruskal will indeed
   reject it.)

Q3: must 4-5 (weight 3)
    be in?
  cut S = {4, 5}:
  crossing: 2-4 (5),
    3-4 (8), 4-6 (6),
    5-6 (7), 3-5 (10)
  lightest crossing:
    4-5 itself
  -> in EVERY MST.
  (The property can
   certify an edge the
   algorithms have not
   even reached.)
```

- Every spanning tree has exactly V - 1 edges - the MST question is only WHICH V - 1; the anchor's answer is 5 of the 9 edges.
- Distinct weights => unique MST (both properties become absolute); with ties, several MSTs of equal weight can exist.
- The cut property proves Prim (its cut is the tree-versus-rest boundary, every step); Kruskal invokes it globally at each acceptance.
- Cayley: K_n has n^(n-2) spanning trees - K4: 16, K5: 125; brute force is hopeless, properties are mandatory.

**Solved example - the lightest edge is always safe:** worked slowly, step by step.

1. Question: is the globally lightest edge of a graph (weights distinct) always in the MST?
2. Let e = (u, v) be the lightest edge. Take the cut S = {u}, V - S = rest.
3. Edge e crosses this cut.
4. By the cut property, the lightest crossing edge - which is e, since e is globally lightest - belongs to the MST.
5. Final answer: YES - and by the same argument with S = {v}: it belongs to every MST. The heaviest edge, symmetrically, survives only if no cycle contains it.

**Solved example - ties break uniqueness:** worked slowly, step by step.

1. Question: a triangle with weights 5, 5, 5 - how many MSTs?
2. Any 2 of the 3 edges form a spanning tree of weight 10.
3. There are 3 such trees - all minimum.
4. Distinctness is what made the uniqueness theorem absolute; with ties, 'every MST' weakens to 'some MST' in both properties.
5. Final answer: 3 minimum spanning trees - and each edge of the triangle is excluded from one of them, showing no per-edge guarantee survives a tie.

**GATE-level points:** what the exam does with this topic.

- Property items: 'the lightest edge of the graph is in every MST' (true, distinct weights); 'the heaviest edge is in no MST' (false in general - true only if it lies on a cycle).
- Counting items: the MST of a V-vertex graph has V - 1 edges; K4 has 16 spanning trees (Cayley).
- Tie items: all-equal weights -> all spanning trees are minimum; the exam asks 'how many MSTs' on small tie graphs.

**Common mistakes:** avoid these and half the wrong options die.

- Quoting the cut property without the cut - every 'safe edge' claim must exhibit a specific partition the edge crosses lightest.
- Applying the cycle property to non-cycles - the heaviest edge is doomed only if some cycle actually contains it.
- Assuming MST uniqueness always - it needs distinct weights; one tie can fork several optima.
- Confusing spanning tree count (exponential, Cayley's n^(n-2) for K_n) with MST count (usually 1, more with ties).

> **Quick revision:** *Spanning tree: V-1 edges, connected, acyclic. Cut property: lightest edge across ANY cut is in some (distinct: every) MST - the exchange argument swaps it for a heavier crossing edge. Cycle property: heaviest edge on a cycle is in no MST. Anchor graph (9 edges, weights 1,2,3,4,5,6,7,8,10): MST = {1-2, 2-3, 4-5, 2-4, 4-6}, weight 17; 1-3 (4) is the cycle-1-2-3 reject. Distinct weights -> unique MST. Cayley: K_n has n^(n-2) spanning trees.*

## Section 5.2 - Prim's Algorithm: Grow One Tree

Prim starts from one vertex and always swallows the cheapest edge leaving the tree - the cut property applied, step after step, to the boundary between the tree and everything else. A key array (best known cost to attach each outside vertex) drives the choice.

**What it means:** maintain a set T of tree vertices; for every outside vertex v, key[v] = the cheapest single edge from T to v (infinity while unreachable). Each step: extract the minimum-key vertex u, add it with its attaching edge, then relax: for every neighbour v outside T, key[v] = min(key[v], w(u, v)). After V - 1 steps the tree is complete. The key array makes each step a minimum extraction - a binary heap turns the whole algorithm into O(E log V); a plain array makes it O(V^2).

**Why it is needed:** Prim is the MST algorithm that stays connected throughout - the right mental model for network build-out (start at a city, keep cabling the nearest unconnected one). Its complexity story is a standing exam item: O(E log V) with a heap, O(V^2) with an array, and the choice between them mirrors Chapter 4's representation choice: dense graphs favour the array form, sparse graphs the heap.

**How it works:** (1) Start at vertex 1 with key[1] = 0, all other keys infinity. (2) Extract-min, record the attaching edge, relax the neighbours. (3) Trace on the anchor graph - the full key-array evolution below. (4) Sum the accepted edges at the end. (5) Complexity: each vertex extracted once (V log V with the heap), each edge relaxed at most twice (E decrease-keys at O(log V)) -> O(E log V); the array form does V scans of V keys -> O(V^2) regardless of E.

**Prim on the anchor graph, from vertex 1 (key table):**

```text
key[v] = cheapest edge
from the tree to v

START: T = {1}
  key: 1:0   2:inf  3:inf
       4:inf 5:inf 6:inf

STEP 1: extract 1 (key 0)
  relax 1's edges:
   2: min(inf, w(1,2)=1)=1
   3: min(inf, 4) = 4
  T = {1, 2}  (edge 1-2)

STEP 2: extract 2 (key 1)
  relax:
   3: min(4, w(2,3)=2) = 2
   4: min(inf, 5) = 5
  T = {1,2,3}  (edge 2-3)

STEP 3: extract 3 (key 2)
  relax:
   4: min(5, w(3,4)=8)= 5
   5: min(inf, 10) = 10
  T += 4  (edge 2-4, key 5)

STEP 4: extract 4 (key 5)
  relax:
   5: min(10, w(4,5)=3)=3
   6: min(inf, 6) = 6
  T += 5  (edge 4-5)

STEP 5: extract 5 (key 3)
  relax:
   6: min(6, w(5,6)=7)=6
  T += 6  (edge 4-6)

MST EDGES (V-1 = 5):
  1-2 (1), 2-3 (2), 2-4 (5),
  4-5 (3), 4-6 (6)
WEIGHT = 1+2+5+3+6 = 17
  (Kruskal agrees - and
   the checker too)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Prim's algorithm** | grow one tree from a start vertex; each step adds the cheapest boundary edge; O(E log V) with a heap, O(V^2) with an array. |
| **Key array** | for each outside vertex, the cheapest single edge from the current tree; the extract-min driver of the whole algorithm. |
| **Relaxation (Prim's)** | after adding u: key[v] = min(key[v], w(u, v)) - the same verb Chapter 6's shortest paths use on path costs. |
| **Decrease-key** | the heap operation a relaxation may trigger; O(log V) each; E of them total - the E log V term's source. |
| **Connected throughout** | Prim's invariant: T is always a tree; Kruskal's is not (a forest until the end) - the structural difference between the two. |
| **Dense-graph choice** | O(V^2) array Prim beats O(E log V) when E approaches V^2: 10^6 versus ~10^6 x log - a fixed-point comparison at density. |

**Simple example:** logic first - in a Prim trace question, write the key row after every extraction; the extracted vertex's edge is the answer's backbone, and every accepted edge must leave the CURRENT tree.

**The complexity choice, priced:**

```text
V = 1000, E = 10,000 (sparse)

  PRIM, binary heap:
    V extractions  ~ 1000 x 10
    E relaxations  ~ 10000 x 10
    -> O(E log V) ~ 10^5

  PRIM, array:
    V scans of V keys
    -> O(V^2) = 10^6
    (10x slower)

  KRUSKAL:
    sort E: 10,000 log2
      10,000 ~ 133,000
    -> ~1.3 x 10^5, plus
      near-constant
      union-finds

V = 1000, E = 900,000
  (dense, near V^2)
  heap Prim:
    ~ 900,000 x 20
    = 1.8 x 10^7
  array Prim:
    10^6 (wins - and
    simpler to code)
  -> density decides,
     exactly as in
     Chapter 4's
     representation
     choice.
```

- The accepted edges after V - 1 steps form exactly one tree - Prim never creates a cycle (every accepted edge leaves the tree).
- The key array only ever DECREASES (min-relaxations) - a growing key in a hand trace is a mistake.
- The start vertex does not change the RESULT (the MST is unique here) - it changes only the trace's order.
- Prim's heap does V extract-mins (V log V) plus up to 2E decrease-keys (E log V): the E log V term dominates sparse graphs.

**Solved example - one full step, slowly:** worked slowly, step by step.

1. Question: in the anchor graph, Prim's tree is T = {1, 2, 3} with keys 4:5, 5:10, 6:inf. What is the next step?
2. Extract-min: the smallest key outside is 4 with key 5 - vertex 4 joins via edge 2-4 (weight 5).
3. Relax 4's neighbours: 5: min(10, w(4,5) = 3) = 3 - the key DROPS from 10 to 3; 6: min(inf, w(4,6) = 6) = 6; 2 and 3 are inside (skipped); 1 unreachable from 4? No: w(4,2) = 5 already used - inside, skipped.
4. New state: T = {1, 2, 3, 4}, keys 5:3, 6:6.
5. Final answer: add vertex 4 by edge 2-4; then key[5] falls to 3 and key[6] to 6 - the card's step 3-4 transition, machine-verified.

**Solved example - why the heap pays on sparse graphs:** worked slowly, step by step.

1. Question: V = 1000, E = 10,000 - which Prim implementation?
2. Array form: Theta(V^2) = 10^6 key scans, independent of E.
3. Heap form: V extract-mins (1000 x log 1000 ~ 10,000 steps) + E decrease-keys (10,000 x 10 ~ 10^5).
4. 10^5 versus 10^6: the heap wins by 10x on this sparse graph; at E near V^2 the array's fixed 10^6 would win instead.
5. Final answer: heap Prim here (and plain array Prim on dense inputs) - the density test first, arithmetic second (both products computed in the checker).

**GATE-level points:** what the exam does with this topic.

- Trace items: 'the third edge Prim adds from vertex 1' -> 2-4 (after 1-2, 2-3); key-row snapshots are the standard question shape.
- Complexity items: Prim with a binary heap = O(E log V); with an array = O(V^2); the density decides - a repeated paired option.
- Property items: 'the tree is connected at every step' (Prim, true; Kruskal, false until the end) - the invariant that separates the two algorithms.

**Common mistakes:** avoid these and half the wrong options die.

- Adding an edge INSIDE the tree because it is cheap - Prim only considers edges leaving T; interior edges are invisible to it.
- Forgetting to relax the new vertex's neighbours (the next extraction then reads a stale, too-large key).
- Quoting Prim as O(V log V) - the heap form is O(E log V): the edge relaxations, not the extractions, dominate.
- Letting a key value increase during a trace - relaxation is a min: the old key or the new edge's weight, whichever is smaller.

> **Quick revision:** *Prim: T grows by cheapest boundary edge. Anchor from 1: keys evolve 2:1/3:4 -> extract 2 -> 3:2/4:5 -> extract 3 -> 4:5/5:10 -> extract 4 -> 5:3/6:6 -> extract 5 -> extract 6. Edges: 1-2(1), 2-3(2), 2-4(5), 4-5(3), 4-6(6); weight 17. O(E log V) heap / O(V^2) array; density decides. Keys only decrease; start vertex changes the trace, not the tree.*

## Section 5.3 - Kruskal's Algorithm and Union-Find

Kruskal sorts all edges by weight and considers them one by one: accept unless it closes a cycle. A forest of pieces fuses into the tree - and the cycle test is delegated to the union-find structure, the chapter's second data-structure lesson.

**What it means:** sort the E edges ascending; maintain a set of components (initially V singletons); for each edge (u, v) in order: if find(u) != find(v), accept the edge and union the two components; otherwise reject it (it would close a cycle - the cycle property in action). After V - 1 acceptances, stop: the tree is complete. Union-find with path compression and union by rank answers each find in nearly O(1) amortised (inverse Ackermann), so the sort's O(E log E) dominates: Kruskal is O(E log E) = O(E log V).

**Why it is needed:** Kruskal is the MST algorithm for sparse graphs and for edge-list inputs (no adjacency structure needed), and union-find is a general tool that returns in Chapter 4's connected components and in networking problems. The exam's Kruskal question is the accept/reject trace: which edges are skipped, why, and what the components look like mid-run - all three answered by the table below.

**How it works:** (1) Sort by weight. (2) Walk the sorted list with the component sets in hand. (3) Accept: merge sets; Reject: same set already - a cycle. (4) Stop at V - 1 accepted edges (5 here - edges 3-4 (8) and 3-5 (10) are never even considered). (5) Union-find mechanics: find follows parent pointers to the root (compressing the path on the way); union attaches the smaller-rank root under the larger.

**Kruskal on the anchor graph (the full accept/reject table):**

```text
SORTED EDGES          COMPONENTS AFTER
                      (as sets)
1-2 (1)  ACCEPT  {1,2}{3}{4}{5}{6}
2-3 (2)  ACCEPT  {1,2,3}{4}{5}{6}
4-5 (3)  ACCEPT  {1,2,3}{4,5}{6}
1-3 (4)  REJECT  {1,2,3} already
                 same set -> cycle
                 1-2-3-1 (the
                 heaviest on that
                 cycle: 1-3)
2-4 (5)  ACCEPT  {1,2,3,4,5}{6}
4-6 (6)  ACCEPT  {1,2,3,4,5,6}
                 -> 5 edges:
                    STOP
5-6 (7)  (never
3-4 (8)  (considered
3-5 (10) (after stop)

MST = {1-2, 2-3, 4-5,
       2-4, 4-6}
WEIGHT = 1+2+3+5+6 = 17
  (same tree and weight
   as Prim - and the
   machine check)

UNION-FIND STATE, BRIEFLY
  parent[]: 1<-2? either
  root works: the SETS
  are what matters; with
  path compression +
  rank, each find is
  ~O(1) amortised.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Kruskal's algorithm** | edges sorted by weight; accept unless the endpoints already share a component; O(E log E) total. |
| **Union-find (disjoint set)** | components as rooted trees: find (with path compression) and union (by rank/size); nearly O(1) amortised per operation. |
| **Path compression** | after find walks to the root, every visited node is re-pointed directly at it - the flattening that keeps future finds short. |
| **Union by rank** | attach the shallower root under the deeper one; keeps trees logarithmic even before compression. |
| **Inverse Ackermann (name only)** | the amortised cost per operation of union-find with both optimisations - effectively constant for any realistic n. |
| **Forest invariant** | Kruskal's accepted edges always form a forest (no cycle by construction); it becomes one tree only at the final step. |

**Simple example:** logic first - before accepting an edge, ask the one question: are its endpoints already connected? Same set: reject; different sets: accept and merge. Nothing else enters the decision.

**The reject, seen through the cycle property:**

```text
EDGE 1-3 (weight 4)
  endpoints: 1 in
    {1,2,3}; 3 in
    {1,2,3} - SAME set
  -> REJECT

WHY IT IS SOUND:
  at this moment the
  accepted edges
  1-2 (1) and 2-3 (2)
  already connect 1
  and 3 by the path
  1-2-3 (weight 3)

  adding 1-3 closes
  cycle 1-2-3-1 with
  weights 1, 2, 4:
  the new edge is the
  HEAVIEST on that
  cycle

  -> CYCLE PROPERTY:
     no MST contains
     1-3. The reject
     was not caution -
     it was a theorem.

  The remaining edges
  (5-6, 3-4, 3-5) are
  never reached: the
  tree completes at
  4-6, after 5 = V-1
  acceptances. If the
  run continued, 5-6
  would meet the same
  verdict - endpoints
  already joined
  through 4.
```

- The trace needs only the sorted edge list and the component sets - no adjacency structure; that is Kruskal's structural advantage on edge-list inputs.
- Rejections are the cycle property firing; acceptances are the cut property firing (each accepted edge is, at that moment, the lightest crossing SOME cut).
- Early stop: once V - 1 edges are accepted, the remaining edges are skipped entirely - two of the anchor's nine edges are never considered.
- Union-find returns beyond MSTs: connected components (Chapter 4) and network-connectivity queries use it unchanged.

**Solved example - the trace on one line per edge:** worked slowly, step by step.

1. Question: run Kruskal on the anchor and list every decision in order.
2. Sorted: 1-2 (1), 2-3 (2), 4-5 (3), 1-3 (4), 2-4 (5), 4-6 (6), 5-6 (7), 3-4 (8), 3-5 (10).
3. 1-2: different sets - ACCEPT (merge {1,2}). 2-3: different - ACCEPT ({1,2,3}). 4-5: different - ACCEPT ({4,5}).
4. 1-3: same set {1,2,3} - REJECT (cycle 1-2-3). 2-4: different - ACCEPT ({1,2,3,4,5}). 4-6: different - ACCEPT (all six) - five edges, stop.
5. Final answer: accept 1-2, 2-3, 4-5, 2-4, 4-6; reject 1-3; skip 5-6, 3-4, 3-5; total weight 17 (every decision re-verified).

**Solved example - what the sort really costs:** worked slowly, step by step.

1. Question: Kruskal on V = 1000 vertices and E = 10,000 edges - where does the time go?
2. Sort: 10,000 x log2(10,000) ~ 10,000 x 13.3 ~ 133,000 comparisons.
3. Union-find: 2 finds + up to 1 union per edge, each effectively constant - a few thousand steps total.
4. The sort dominates completely; the graph could double and the balance would not shift.
5. Final answer: O(E log E) ~ 1.3 x 10^5 steps, dominated by sorting - which is exactly why Kruskal is the sparse-graph MST workhorse (comparison computed in the checker).

**GATE-level points:** what the exam does with this topic.

- Decision-trace items: the fourth edge's verdict (1-3: REJECT, cycle 1-2-3), the component set after three acceptances ({1,2,3} and {4,5} and {6}).
- Complexity items: O(E log E) with near-constant union-find; 'dominated by' -> the sort.
- Data-structure items: 'which structure answers are u and v already connected?' -> union-find; its two operations -> find (path compression) and union (by rank).

**Common mistakes:** avoid these and half the wrong options die.

- Rejecting an edge because it is heavy in itself - only connectivity decides; a heavy-but-safe edge (like 4-6, weight 6) is ACCEPTED when its turn comes.
- Continuing after V - 1 acceptances - the remaining edges are already known rejects or unreachable; the standard trace stops the moment the tree closes.
- Believing union-find needs the MST context - it is a standalone component tracker, used by Kruskal, not owned by it.
- Confusing Kruskal's forest stages with Prim's connected tree - 'connected at every intermediate step' is Prim's property alone.

> **Quick revision:** *Kruskal: sort ascending, accept iff find(u) != find(v). Anchor: accept 1-2(1), 2-3(2), 4-5(3); reject 1-3(4) (cycle 1-2-3, heaviest); accept 2-4(5), 4-6(6) -> stop (5 = V-1 edges). Weight 17. O(E log E) (sort dominates; union-find ~O(1) amortised with path compression + rank). 5-6, 3-4, 3-5 never considered.*

## Section 5.4 - MST Properties and Exam Patterns

Beyond the two traces, the exam loves the properties: uniqueness, the MST's stubborn refusal to equal the shortest-path tree, and the small theorems that turn 'which edge' questions into one-line answers.

**What it means:** uniqueness: all weights distinct -> exactly one MST (the anchor: one MST, weight 17). MST versus shortest-path tree: NOT the same object - the MST minimises total edge weight; the SPT minimises every path distance from a source. A single counterexample settles it: the square 1-2 (1), 2-3 (1), 3-4 (1), 4-1 (2): MST weight 3 (the three unit edges, dropping 4-1); SPT from 1 uses the DIRECT edge 1-4 (2) because d(4) = 2 < 3 - different trees. Other staples: the MST weight equals the sum of V - 1 edges; removing the heaviest MST edge splits it (every MST edge is a bridge of the MST); the MST minimises the maximum edge weight used (a minimax property behind bottleneck spanning trees).

**Why it is needed:** 'which of these is TRUE' batteries are built from exactly these properties: uniqueness conditions, MST != SPT, the cut and cycle properties, and complexity comparisons. The counterexample square is the standard disproof offered as a distractor - recognising that d(4) = 2 via the direct edge beats 3 via the tree is the whole answer.

**How it works:** (1) State the two objectives side by side: MST = min total weight; SPT = min per-vertex distance from a source. (2) Test both on the counterexample square. (3) The uniqueness theorem: distinct weights -> unique MST; the anchor's MST is unique. (4) The comparison table: Prim vs Kruskal vs (for contrast) Dijkstra - structure, invariant, complexity, data structure - closes the chapter for the exam.

**MST is not the SPT (one square settles it):**

```text
SQUARE GRAPH
  1 --1-- 2
  |       |
  2       1
  |       |
  4 --1-- 3

  edges: 1-2 (1), 2-3 (1),
         3-4 (1), 4-1 (2)

MST (min TOTAL weight):
  drop the heaviest cycle
  edge: 4-1 (2)
  -> {1-2, 2-3, 3-4}
  weight 3
  (any other spanning
  tree uses 4-1: >= 4)

SPT FROM 1 (min each
  DISTANCE):
  d(2) = 1   (edge 1-2)
  d(3) = 2   (1-2-3)
  d(4) = min(2 direct,
             1+1+1 = 3)
        = 2   (edge 4-1!)
  -> tree {1-2, 2-3, 1-4}

DIFFERENT TREES:
  MST has 3-4 (1);
  SPT has 4-1 (2).
  Total weight even:
  MST 3 < SPT 4 - but
  SPT is not minimising
  total weight. Each
  answers its own
  question only.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **MST vs SPT** | min total edge weight versus min distance from a source - different objectives, different trees; the square counterexample is the standard evidence. |
| **Uniqueness theorem** | distinct weights -> a unique MST; with ties, several equal-weight MSTs may exist. |
| **Bottleneck property (context)** | the MST also minimises the maximum edge used among spanning trees - the minimax reading behind 'minimax edge' questions. |
| **MST edges are bridges** | removing any one MST edge disconnects the tree - it was the unique connection across its cut. |
| **Property battery** | the true/false family built from cut, cycle, uniqueness and MST-vs-SPT - the exam's preferred MST format. |

**Simple example:** logic first - when an option says 'the MST from vertex s' or 'the MST equals the shortest-path tree', reach for the square; when it says 'unique', reach for distinctness.

**The chapter's comparison table:**

```text
              PRIM        KRUSKAL
grows          one tree    a forest
                            (fuses)
driven by     cheapest     cheapest
               boundary     edge
               edge         overall
data struct.   heap +       sort +
               key array    union-find
invariant     connected    forest
               throughout
complexity    O(E log V)   O(E log E)
               (heap)       = O(E log V)
               O(V^2) array
best input    dense        sparse /
                            edge lists
correctness   cut property cut property
               (local cut)  (per edge)

  Both produced the
  SAME tree on the
  anchor: weight 17 -
  uniqueness made
  them agree.
```

- The uniqueness theorem works forward too: an anchor like this one, all weights distinct, has exactly one MST - so Prim and Kruskal MUST agree (and did: 17).
- The SPT comparison needs a source named - 'the SPT' is meaningless without one; the square uses source 1.
- MST weight is the sum of exactly V - 1 edge weights: the anchor's 1+2+3+5+6 = 17 - a self-check on any trace.
- Dijkstra (Chapter 6) is the SPT algorithm and is NOT an MST algorithm - the square is the standard disproof option.

**Solved example - the square, both objectives:** worked slowly, step by step.

1. Question: on the square 1-2 (1), 2-3 (1), 3-4 (1), 4-1 (2), give the MST and the shortest-path tree from 1.
2. MST: the cycle has weights 1, 1, 1, 2 - the heaviest (4-1, weight 2) is excluded by the cycle property: MST = {1-2, 2-3, 3-4}, weight 3.
3. SPT from 1: d(2) = 1; d(3) = 2 via 2; d(4) = min(2 via the direct edge, 3 via 2 and 3) = 2.
4. The SPT is {1-2, 2-3, 1-4} - it contains the very edge the MST excluded.
5. Final answer: MST {1-2, 2-3, 3-4} (weight 3) versus SPT {1-2, 2-3, 1-4} (distances 1, 2, 2) - different trees, each optimal for its own question (both verified by enumeration).

**Solved example - a true/false battery:** worked slowly, step by step.

1. Question: true or false - (a) the lightest edge is in every MST; (b) the heaviest edge is in no MST; (c) if all weights are distinct, the MST is unique.
2. (a) TRUE: the cut S = {one endpoint} makes the globally lightest edge the lightest crossing edge - the cut property with distinct weights.
3. (b) FALSE in general: the heaviest edge is excluded only when some cycle contains it; a heavy bridge edge sits in EVERY spanning tree.
4. (c) TRUE: the uniqueness theorem - every cut property resolution becomes forced when no ties blur the choice.
5. Final answer: TRUE, FALSE, TRUE - each settled by naming the property, which is exactly how the options are designed.

**GATE-level points:** what the exam does with this topic.

- MST-vs-SPT items: the square counterexample as an option, or 'the MST of a tree graph' edge cases; 'Dijkstra's tree is the MST' - false.
- Uniqueness items: 'how many MSTs' for all-distinct (1) versus all-equal (all spanning trees) weight graphs.
- Comparison items: Prim's versus Kruskal's invariant (connected tree versus forest), data structure (heap/key versus sort/union-find), and the same O(E log V) headline.

**Common mistakes:** avoid these and half the wrong options die.

- Writing 'the MST from vertex s' - the MST has no source; the SPT does; the phrase itself signals a confusion the option exploits.
- Assuming the MST minimises distances - it minimises total weight only; the square's d(4) = 2 beats its tree path of 3.
- Claiming the heaviest edge is never in the MST - only its presence on a cycle kills it; bridges are unavoidable.
- Mixing up the two algorithms' invariants in comparison questions - Prim connected throughout, Kruskal forest until the end.

> **Quick revision:** *Uniqueness: distinct weights -> one MST (anchor: 17, unique; Prim and Kruskal must agree). MST != SPT: square 1-2(1), 2-3(1), 3-4(1), 4-1(2): MST = {1-2, 2-3, 3-4} (3) vs SPT from 1 = {1-2, 2-3, 1-4} (d4 = 2 < 3). Lightest edge: in every MST (cut {u}); heaviest: only excluded if on a cycle. Prim: connected throughout, heap+key, O(E log V)/O(V^2). Kruskal: forest, sort+union-find, O(E log E).*

## Chapter 5 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Spanning tree** | a subgraph reaching every vertex, connected and acyclic: exactly V - 1 edges; V = 6 -> 5 edges. |
| **Minimum spanning tree** | the spanning tree of least total weight; with distinct weights it is unique; all-equal weights make every spanning tree minimum. |
| **Cut property** | the lightest edge across any partition belongs to some MST - with distinct weights, to every MST; the correctness engine of Prim and Kruskal. |
| **Cycle property** | the heaviest edge on any cycle belongs to no MST (distinct weights) - the rejection rule behind Kruskal's skips. |
| **Exchange argument** | the proof pattern of both properties: build a cycle through the disputed edge, swap, compare weights - the same machinery as Chapter 3's greedy proofs. |
| **Cayley's formula (context)** | the complete graph K_n has n^(n-2) spanning trees: K4 has 16 - a count item that appears as a one-liner. |
| **Prim's algorithm** | grow one tree from a start vertex; each step adds the cheapest boundary edge; O(E log V) with a heap, O(V^2) with an array. |
| **Key array** | for each outside vertex, the cheapest single edge from the current tree; the extract-min driver of the whole algorithm. |
| **Relaxation (Prim's)** | after adding u: key[v] = min(key[v], w(u, v)) - the same verb Chapter 6's shortest paths use on path costs. |
| **Decrease-key** | the heap operation a relaxation may trigger; O(log V) each; E of them total - the E log V term's source. |
| **Connected throughout** | Prim's invariant: T is always a tree; Kruskal's is not (a forest until the end) - the structural difference between the two. |
| **Dense-graph choice** | O(V^2) array Prim beats O(E log V) when E approaches V^2: 10^6 versus ~10^6 x log - a fixed-point comparison at density. |
| **Kruskal's algorithm** | edges sorted by weight; accept unless the endpoints already share a component; O(E log E) total. |
| **Union-find (disjoint set)** | components as rooted trees: find (with path compression) and union (by rank/size); nearly O(1) amortised per operation. |
| **Path compression** | after find walks to the root, every visited node is re-pointed directly at it - the flattening that keeps future finds short. |
| **Union by rank** | attach the shallower root under the deeper one; keeps trees logarithmic even before compression. |
| **Inverse Ackermann (name only)** | the amortised cost per operation of union-find with both optimisations - effectively constant for any realistic n. |
| **Forest invariant** | Kruskal's accepted edges always form a forest (no cycle by construction); it becomes one tree only at the final step. |
| **MST vs SPT** | min total edge weight versus min distance from a source - different objectives, different trees; the square counterexample is the standard evidence. |
| **Uniqueness theorem** | distinct weights -> a unique MST; with ties, several equal-weight MSTs may exist. |
| **Bottleneck property (context)** | the MST also minimises the maximum edge used among spanning trees - the minimax reading behind 'minimax edge' questions. |
| **MST edges are bridges** | removing any one MST edge disconnects the tree - it was the unique connection across its cut. |
| **Property battery** | the true/false family built from cut, cycle, uniqueness and MST-vs-SPT - the exam's preferred MST format. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Cut property** | the lightest edge across any partition belongs to some MST - with distinct weights, to every MST; proof: exchange across the cycle the disputed edge closes. |
| **Cycle property** | the heaviest edge on any cycle belongs to no MST (distinct weights) - Kruskal's rejection rule in theorem form. |
| **Prim's trace (anchor, from 1)** | keys: 2:1, 3:4 -> extract 2; 3:2, 4:5 -> extract 3; 5:10 -> extract 4; 5:3, 6:6 -> extract 5; extract 6. Edges 1-2, 2-3, 2-4, 4-5, 4-6; weight 17. |
| **Kruskal's trace (anchor)** | accept 1-2 (1), 2-3 (2), 4-5 (3); reject 1-3 (4) (cycle 1-2-3); accept 2-4 (5), 4-6 (6); stop at 5 edges; weight 17. |
| **Complexities** | Prim: O(E log V) with a binary heap, O(V^2) with a key array; Kruskal: O(E log E) with near-constant union-find (path compression + union by rank). |
| **MST vs SPT (square)** | edges 1-2 (1), 2-3 (1), 3-4 (1), 4-1 (2): MST = {1-2, 2-3, 3-4} weight 3; SPT from 1 = {1-2, 2-3, 1-4} with d(4) = 2 < 3. |
| **Uniqueness theorem** | all weights distinct -> exactly one MST; with ties, several equal-weight MSTs can exist (triangle with weights 5, 5, 5 has three). |
| **Cayley's formula** | the complete graph K_n has n^(n-2) spanning trees: K4 -> 16, K5 -> 125. |

### Important concepts

- The cut property is the correctness engine of both algorithms - Prim applies it locally at the tree boundary, Kruskal globally at each sorted edge.
- Union-find answers 'already connected?' in nearly constant amortised time and returns throughout graph algorithms.
- Distinct weights force a unique MST - the reason Prim and Kruskal must agree on the anchor (both give 17).
- MST and SPT optimise different objectives; the four-vertex square is the disproof carried from exam to exam.
- The density of the graph chooses the implementation: array Prim on dense inputs, heap Prim or Kruskal on sparse ones.
- Every accepted edge is a bridge of the final MST - removing it disconnects the tree; that is the cut property read backwards.

### Common mistakes

- Quoting the cut property without the cut - every 'safe edge' claim must exhibit a specific partition the edge crosses lightest.
- Applying the cycle property to non-cycles - the heaviest edge is doomed only if some cycle actually contains it.
- Assuming MST uniqueness always - it needs distinct weights; one tie can fork several optima.
- Confusing spanning tree count (exponential, Cayley's n^(n-2) for K_n) with MST count (usually 1, more with ties).
- Adding an edge INSIDE the tree because it is cheap - Prim only considers edges leaving T; interior edges are invisible to it.
- Forgetting to relax the new vertex's neighbours (the next extraction then reads a stale, too-large key).
- Quoting Prim as O(V log V) - the heap form is O(E log V): the edge relaxations, not the extractions, dominate.
- Letting a key value increase during a trace - relaxation is a min: the old key or the new edge's weight, whichever is smaller.
- Rejecting an edge because it is heavy in itself - only connectivity decides; a heavy-but-safe edge (like 4-6, weight 6) is ACCEPTED when its turn comes.
- Continuing after V - 1 acceptances - the remaining edges are already known rejects or unreachable; the standard trace stops the moment the tree closes.
- Believing union-find needs the MST context - it is a standalone component tracker, used by Kruskal, not owned by it.
- Confusing Kruskal's forest stages with Prim's connected tree - 'connected at every intermediate step' is Prim's property alone.
- Writing 'the MST from vertex s' - the MST has no source; the SPT does; the phrase itself signals a confusion the option exploits.
- Assuming the MST minimises distances - it minimises total weight only; the square's d(4) = 2 beats its tree path of 3.
- Claiming the heaviest edge is never in the MST - only its presence on a cycle kills it; bridges are unavoidable.
- Mixing up the two algorithms' invariants in comparison questions - Prim connected throughout, Kruskal forest until the end.
- Saying 'the MST from vertex s' - an MST has no source; only the shortest-path tree does.

### GATE examination notes

- The official topic 'minimum spanning trees' maps onto this chapter; Prim and Kruskal are the named algorithms and both are traced on one shared anchor graph.
- Every acceptance, rejection, key value, component set, tree weight and counterexample in this chapter was verified by exact simulation or brute-force enumeration in the project's checker (verify_algo.py).
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) In Kruskal's algorithm on the anchor graph (edges sorted by weight 1, 2, 3, 4, 5, 6, 7, 8, 10), the first edge examined and accepted is:

- (A) 1-3 (4)
- (B) 1-2 (1)
- (C) 4-5 (3)
- (D) 2-3 (2)

**Q2.** (E) The total weight of the anchor graph's MST is:

- (A) 15
- (B) 16
- (C) 17
- (D) 18

**Q3.** (M) Which edge does Kruskal REJECT while processing the anchor graph?

- (A) 4-5 (3)
- (B) 2-4 (5)
- (C) 1-3 (4)
- (D) 4-6 (6)

**Q4.** (M) In Prim's algorithm on the anchor graph starting from vertex 1, the second edge added to the tree is:

- (A) 1-3 (4)
- (B) 2-3 (2)
- (C) 2-4 (5)
- (D) 1-2 (1)

**Q5.** (M) The time complexity of Kruskal's algorithm is dominated by:

- (A) the union-find operations
- (B) sorting the edges by weight
- (C) the cycle checks done by BFS
- (D) the V - 1 acceptance steps

**Q6.** (M) With a binary heap for the priority queue, Prim's algorithm runs in:

- (A) O(V^2)
- (B) O(E log V)
- (C) O(V log E)
- (D) O(E + V log V)

**Q7.** (H) If all edge weights of a connected graph are distinct, the number of minimum spanning trees is:

- (A) exactly 1
- (B) at least 2
- (C) V - 1
- (D) it depends on the graph

**Q8.** (H) On the square with edges 1-2 (1), 2-3 (1), 3-4 (1), 4-1 (2), which edge belongs to the shortest-path tree from 1 but NOT to the MST?

- (A) 1-2
- (B) 2-3
- (C) 3-4
- (D) 4-1

**Q9.** (H) The union-find structure in Kruskal's algorithm is used to:

- (A) sort edges by weight
- (B) test whether an edge's endpoints are already connected
- (C) find the minimum-weight edge
- (D) store the sorted adjacency lists

**Q10.** (H) Which statement is TRUE for a connected graph with distinct edge weights?

- (A) the heaviest edge is never in the MST
- (B) every MST edge is a bridge of the MST
- (C) the MST equals the shortest-path tree from any vertex
- (D) the lightest edge is in some MSTs but not necessarily all

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | The sorted order starts with 1-2 (weight 1); its endpoints are in different components, so it is accepted immediately. |
| 2 | **C** | Edges 1-2 (1), 2-3 (2), 4-5 (3), 2-4 (5), 4-6 (6) sum to 17 - by both Prim and Kruskal (the weights are distinct, so the MST is unique). |
| 3 | **C** | When 1-3 (weight 4) is examined, 1 and 3 already share the component {1,2,3} via 1-2 and 2-3: accepting would close the cycle 1-2-3, and as the heaviest edge of that cycle it belongs to no MST. |
| 4 | **B** | After 1-2, the keys are 2: internal, 3: 4 via 1-3 and 2 via 2-3 -> after relaxing, key[3] = 2 is the minimum: vertex 3 joins via 2-3. |
| 5 | **B** | Sorting costs O(E log E); each edge then costs one near-constant find-pair (inverse Ackermann) - the sort dominates completely. |
| 6 | **B** | V extract-mins (V log V) plus up to 2E decrease-keys (E log V) - the edge relaxations dominate on sparse graphs; the array form is the O(V^2) alternative for dense inputs. |
| 7 | **A** | The uniqueness theorem: distinct weights force every cut property resolution, so exactly one MST exists - Prim and Kruskal must produce it. |
| 8 | **D** | MST drops the heaviest cycle edge 4-1; but d(4) = 2 via the direct edge beats 3 through the tree, so the SPT keeps 4-1 - the standard MST-is-not-SPT witness. |
| 9 | **B** | find(u) == find(v) means the edge would close a cycle - reject; otherwise union merges the components. Sorting and min-selection are separate concerns. |
| 10 | **B** | Removing any MST edge disconnects the tree - each MST edge is the unique connection across its cut. The heaviest edge may survive (as a bridge), the SPT differs (the square), and with distinct weights the lightest edge is in EVERY MST. |

</details>
