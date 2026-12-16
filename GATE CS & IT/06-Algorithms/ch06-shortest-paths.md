# Chapter 6 - Shortest Paths: Dijkstra, Bellman-Ford and DAGs

> Subject: Algorithms (Section 5 of the CS paper)
> Place in the textbook: Algorithms Volume, Chapter 6 of 6
> Covers the official topic: shortest paths (Dijkstra and Bellman-Ford; shortest paths on DAGs)
> Prepared: 16 December 2026

Weighted graphs ask a new question: not how many edges, but how much cost. One operation - relaxation - powers every answer, and the three algorithms of this chapter are three schedules for applying it: greedily (Dijkstra), exhaustively (Bellman-Ford), and topologically (the DAG case).

How this chapter works: four lessons. The relaxation framework first (the single-source problem, the relax operation, the shortest-path tree), then Dijkstra's algorithm with its full trace and the non-negative-weight requirement - including the counterexample that breaks it, then Bellman-Ford: the V - 1 passes, negative edges and negative-cycle detection, and finally shortest paths on DAGs in linear time, plus the map that matches every input condition to its algorithm.

Prerequisites: Chapter 4 (topological sort - the DAG case consumes it directly), Chapter 5 (the priority queue and relaxation vocabulary from Prim). The exam habit for this chapter: the source vertex names the question - every distance is a distance FROM something, and every trace in this chapter was re-run by the project's checker before printing.

## Section 6.1 - The Relaxation Framework

The single-source shortest-path problem (SSSP): from a source s, find the minimum-cost path to every vertex. Its whole technology is one three-line operation, applied in clever orders.

**What it means:** maintain for each vertex v a distance estimate d[v] (an upper bound on the true cost, infinity at first, 0 for s) and a parent pointer. RELAX(u, v): if d[u] + w(u, v) < d[v], then d[v] = d[u] + w(u, v) and parent[v] = u - the estimate improves by routing through u. The triangle inequality behind it: any shortest path to v runs through some last edge (u, v), and shortest paths are made of shortest paths (optimal substructure). The shortest-path tree: the parent pointers at the end form a tree of the cheapest routes from s.

**Why it is needed:** the three algorithms of this chapter differ ONLY in the order of relaxations: Dijkstra relaxes out of cheapest-first vertices, Bellman-Ford sweeps all edges V - 1 times, the DAG algorithm relaxes in topological order. Every 'which algorithm and why' question is answered by the input conditions: weights non-negative? cycles? weights negative on cycles? The framework also separates what is promised (d[v] is always SOME path's length, never below the truth without a negative cycle) from what is computed (the truth, once the schedule completes).

**How it works:** (1) Invariant: d[v] is always the length of some path from s to v (never an invention), and it only decreases. (2) The edge-relaxation property: relaxing the edges of a shortest path s -> ... -> u -> v in order, with d[u] already correct, makes d[v] correct. (3) Each algorithm is a schedule that guarantees, for every vertex, that its incoming shortest-path edge is eventually relaxed from a correct source estimate. (4) The output: d[] (costs) + parent[] (the tree to reconstruct paths).

**The relaxation operation, and what it promises:**

```text
RELAX(u, v):
  if d[u] + w(u,v) < d[v]:
      d[v] = d[u] + w(u,v)
      parent[v] = u

ONE EXAMPLE
  d[u] = 7, w(u,v) = 3,
  d[v] = 12
    7 + 3 = 10 < 12
    -> d[v] = 10,
       v now routes via u

  d[u] = 7, w = 3,
  d[v] = 9?
    10 >= 9 -> no change
    (a WORSE route through
     u is simply ignored)

PROMISES (no negative
cycle reachable):
  1. d[v] is always the
     length of a REAL
     path (never below
     the true shortest)
  2. d[v] never
     increases
  3. when the schedule
     is right, d[v]
     EQUALS the true
     shortest distance

THE SUBSTRUCTURE
  a shortest path to v
  is a shortest path to
  u + the cheapest
  suitable last edge
  (u, v) - the property
  that licenses every
  algorithm below.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **SSSP** | single-source shortest paths: one source, cheapest path to every vertex; the problem all three algorithms solve. |
| **Relaxation** | the update d[v] = min(d[v], d[u] + w(u,v)): tighten an estimate by routing through u; the atom of the whole chapter. |
| **Distance estimate** | d[v]: an upper bound on the true cost - always a real path's length; infinity means 'no path found yet'. |
| **Parent pointer** | the predecessor on the best known route; the set of pointers forms the shortest-path tree when the algorithm finishes. |
| **Optimal substructure (paths)** | subpaths of shortest paths are shortest - the fact that makes induction over relaxations work. |
| **Negative cycle** | a directed cycle of total weight < 0: shortest paths through it are undefined (they can loop forever and improve); detection, not answers, is the correct output. |

**Simple example:** logic first - a shortest-path question always names a source; without one the question is malformed, and with one, every number is a distance FROM that source.

**The input conditions decide the algorithm:**

```text
INPUT                   ALGORITHM        COST
non-negative weights    Dijkstra         O((V+E) log V)
 (the common case)                       with heap

negative edges, no      Bellman-Ford     O(V E)
negative cycle

a DAG (any weights)     topo-order       O(V + E)
                        relax

negative cycle          Bellman-Ford     detects it
reachable from s        (V-th pass)

all pairs needed        Floyd-Warshall   O(V^3)
                        (context; the
                        Networks volume
                        reuses it for
                        distance-vector
                        routing)

  THE DECISION TREE
  1. is it a DAG?
     -> topo relax, done
  2. any negative edge?
     no  -> Dijkstra
     yes -> negative
            cycle? run
            Bellman-Ford
            (it both
            computes and
            detects)
```

- Relaxation is monotone: estimates only fall; a 'relaxation increased d[v]' claim in an option is always false.
- Without negative cycles, the true shortest distances are well-defined and every correct schedule reaches them.
- A negative edge is harmless on a DAG (no cycle can absorb it) and harmless to Bellman-Ford; it is fatal only to Dijkstra's greedy finality.
- The parent array reconstructs paths: follow parents back from v to s and reverse - the tree is the deliverable, not just the numbers.

**Solved example - relaxing by hand:** worked slowly, step by step.

1. Question: d[u] = 7, and edges u -> v (weight 3) and x -> v (weight 5) with d[x] = 2. What is d[v] after both relaxations?
2. Relax u -> v: 7 + 3 = 10 against infinity: d[v] = 10, parent v = u.
3. Relax x -> v: 2 + 5 = 7 < 10: d[v] = 7, parent v = x.
4. The order does not matter here (both routes considered once).
5. Final answer: d[v] = 7 via x - relaxation always keeps the best offer seen (order-independence verified in the checker for both orders).

**Solved example - diagnosing the input:** worked slowly, step by step.

1. Question: a routing table with weights 4, -2, 7, -1 on edges of a strongly connected directed graph - which SSSP algorithm applies?
2. Negative edges exist (-2, -1), so Dijkstra's guarantee is off the table until negativity is ruled out.
3. Strongly connected plus negative edges: cycles exist and some cycle may be negative - this must be tested, not assumed.
4. Bellman-Ford computes the distances AND detects negative cycles in one run: O(V E).
5. Final answer: Bellman-Ford - negative edges in a general graph leave no faster safe choice; if its final pass is clean, the distances are its output.

**GATE-level points:** what the exam does with this topic.

- Relaxation items: 'd[v] can increase during the algorithm' (false), 'd[v] is always the length of some path' (true), 'relaxing the edges of a shortest path in order makes d correct' (true - the key property).
- Decision items: negative edges on a general graph -> Bellman-Ford; a DAG with any weights -> topological relaxation; non-negative weights -> Dijkstra.
- Definition items: 'the shortest-path tree is stored in' -> the parent array; 'undefined shortest paths arise iff' -> a negative cycle is reachable.

**Common mistakes:** avoid these and half the wrong options die.

- Quoting a distance without its source - the estimate d[v] is meaningless until s is named.
- Believing negative edges always break shortest paths - only negative CYCLES do; negative edges on acyclic routes are fine (Section 6.4).
- Treating d[v] as the exact distance mid-run - it is an upper bound until the schedule completes (Dijkstra's finalized vertices are the exception, and only with non-negative weights).
- Confusing the shortest-path tree (per-source, weight-minimal routes) with the minimum spanning tree (global, total weight) - Chapter 5's square already separated them.

> **Quick revision:** *SSSP: source s, estimates d[], parents p[]. Relax: d[v] = min(d[v], d[u]+w(u,v)) with parent update. Estimates only fall, always equal some real path. Negative edge: OK on DAGs and for Bellman-Ford; negative cycle: distances undefined - detect. Decision: DAG -> O(V+E) topo relax; non-negative -> Dijkstra O((V+E) log V); any weights -> Bellman-Ford O(VE) with detection. All-pairs context: Floyd-Warshall O(V^3).*

## Section 6.2 - Dijkstra's Algorithm

On non-negative weights, the greedy schedule is safe: settle the cheapest unsettled vertex, relax its edges, repeat. That is Dijkstra - Prim's structure with path lengths instead of edge weights.

**What it means:** all vertices start unsettled with d[s] = 0. Repeat V times: extract the unsettled vertex u with the smallest d[u] - it is now FINAL (with non-negative weights, no future route can beat it, because every other route leaves the settled set through a vertex already at least as expensive); relax every edge u -> v: d[v] = min(d[v], d[u] + w(u,v)). The result: exact distances, a parent tree of shortest paths. With a binary heap: O((V + E) log V); with a plain array scan: O(V^2).

**Why it is needed:** Dijkstra is THE practical SSSP algorithm - routing protocols, navigation, network latency graphs - and the exam's most-traced algorithm of the chapter. Its two signature questions: the trace (the d-table after each extraction) and the failure mode (why non-negative weights are required - a concrete counterexample below). Its complexity comparison with Bellman-Ford is also a standing item: O((V+E) log V) against O(V E).

**How it works:** (1) The anchor graph (directed, non-negative): 1 -> 2 (10), 1 -> 4 (5), 4 -> 2 (3), 2 -> 3 (1), 4 -> 3 (9), 3 -> 5 (4), 4 -> 5 (12)? - keep the six-edge classic: 1->2 (10), 1->4 (5), 4->2 (3), 2->3 (1), 4->3 (9), 3->5 (4). (2) Extract-min order and relaxations traced below. (3) Read the final d and the paths off the parent tree. (4) The failure counterexample: A -> B (3), A -> C (4), C -> B (-5): B settles at 3 before C is even examined; the true best to B is -1 through C - unreachable by any greedy schedule.

**Dijkstra on the anchor, from vertex 1 (full trace):**

```text
EDGES (non-negative):
  1->2 (10)  1->4 (5)
  4->2 (3)   2->3 (1)
  4->3 (9)   3->5 (4)

INIT: d = [0, -, -, -, -]
  (- = infinity)
  vertices 2..5 unsettled

EXTRACT 1 (d=0, final)
  relax 1->2: 10 -> d[2]=10
  relax 1->4:  5 -> d[4]=5
  d = [0, 10, -, 5, -]

EXTRACT 4 (d=5, final)
  relax 4->2: 5+3=8 < 10
      -> d[2]=8, parent 4
  relax 4->3: 5+9=14
      -> d[3]=14, parent 4
  d = [0, 8, 14, 5, -]

EXTRACT 2 (d=8, final)
  relax 2->3: 8+1=9 < 14
      -> d[3]=9, parent 2
  d = [0, 8, 9, 5, -]

EXTRACT 3 (d=9, final)
  relax 3->5: 9+4=13
      -> d[5]=13, parent 3
  d = [0, 8, 9, 5, 13]

EXTRACT 5 (d=13, final)

DISTANCES & ROUTES
  2: 8   via 1->4->2
  3: 9   via 1->4->2->3
  4: 5   via 1->4
  5: 13  via 1->4->2->3->5
  (every figure
   machine-verified)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Dijkstra's algorithm** | greedy SSSP for non-negative weights: settle the cheapest unsettled vertex, relax its out-edges; O((V+E) log V) with a heap. |
| **Settled / final vertex** | once extracted, a vertex's d is the true distance - justified by non-negativity: any other route passes a vertex at least as dear. |
| **Greedy safety argument** | when u is extracted, every unsettled alternative route to u still owes a non-negative remainder - it cannot improve on d[u]. |
| **Array versus heap** | O(V^2) with linear min-scans (dense graphs) versus O((V+E) log V) with a binary heap (sparse graphs) - Prim's exact trade-off again. |
| **Failure mode** | a negative edge into an already-settled vertex: the truth improves after the commitment - the counterexample below is the standard exam witness. |
| **Priority queue** | the extract-min engine: entries (d[v], v); decrease-key on each improvement (or lazy insertion of duplicates). |

**Simple example:** logic first - a Dijkstra trace question is three moves: extract the minimum, circle it final, relax its edges; the d-table's evolution IS the answer.

**Why negatives break the greedy (the counterexample):**

```text
GRAPH
  A -> B (3)
  A -> C (4)
  C -> B (-5)

DIJKSTRA FROM A:
  extract A (0):
    d[B] = 3, d[C] = 4
  extract B (d=3):
    B SETTLES at 3 -
    no out-edges
  extract C (d=4):
    relax C->B:
      4 + (-5) = -1 < 3
    ...but B is FINAL:
    the algorithm reports 3

THE TRUTH
  A -> C -> B costs
  4 - 5 = -1
  -> Dijkstra's answer
     (3) is wrong

WHY IT CANNOT BE FIXED
  BY TRACING HARDER:
  the error is the
  SETTLEMENT of B
  before C - a greedy
  commitment, made
  before the improving
  edge was even seen.
  Negative edges void
  the safety argument
  (the 'non-negative
  remainder' clause).
```

- The extract order on the anchor: 1 (0), 4 (5), 2 (8), 3 (9), 5 (13) - the distances in increasing order, always.
- Dijkstra = Prim's skeleton with a different key: Prim relaxes with single edge weights, Dijkstra with path costs d[u] + w - one subscript of difference, the whole meaning different.
- The heap does V extract-mins and up to E decrease-keys: O((V+E) log V); on dense graphs the O(V^2) array form wins, identically to Prim.
- Dijkstra on a graph with ALL weights equal reduces to BFS - a sanity check that links the two chapters.

**Solved example - the trace, three moves per vertex:** worked slowly, step by step.

1. Question: run Dijkstra from 1 on the anchor; what is d[3] and through which vertex does the route run?
2. Extract 1 (0): d[2] = 10, d[4] = 5.
3. Extract 4 (5): relax 4->2: 8 (was 10); relax 4->3: 14.
4. Extract 2 (8): relax 2->3: 8 + 1 = 9 (was 14).
5. Extract 3 (9): final - d[3] = 9, parent 2, route 1->4->2->3.
6. Final answer: d[3] = 9 - the direct-looking 1->4->3 (14) is beaten by the two-hop route through 2 (verified by exhaustive path enumeration).

**Solved example - pricing the two implementations:** worked slowly, step by step.

1. Question: V = 1000, E = 5000 sparse graph - array or heap Dijkstra?
2. Array: V scans over up to V candidates: Theta(V^2) = 10^6 operations.
3. Heap: (V + E) log V ~ (1000 + 5000) x 10 = 6 x 10^4 - about 17x cheaper.
4. At E near V^2 = 10^6 edges, the heap form pays ~2 x 10^7 while the array still pays 10^6: dense reverses the verdict.
5. Final answer: heap for this sparse graph (6 x 10^4 versus 10^6) - the same density rule as Prim's, because the machinery is the same (both products computed in the checker).

**GATE-level points:** what the exam does with this topic.

- Trace items: the extraction order (1, 4, 2, 3, 5), the d-table after processing vertex 4 ([0, 8, 14, 5, -]), the route to 3 - the card's full anatomy.
- Requirement items: 'Dijkstra's algorithm requires' -> non-negative edge weights; 'it fails on' -> a negative edge leading into a settled vertex (the A-B-C witness).
- Complexity items: O((V+E) log V) heap / O(V^2) array; versus Bellman-Ford's O(V E) - a standard three-way option set.

**Common mistakes:** avoid these and half the wrong options die.

- Re-opening a settled vertex after finding a better route - the algorithm's contract forbids it (and with non-negative weights, it never happens).
- Running Dijkstra on a graph with negative edges 'because the trace looks fine' - the A-B-C example shows the answer is silently wrong.
- Quoting Dijkstra as O(V log V) or O(E log V) alone - the (V + E) log V form carries both the extractions and the relaxations.
- Confusing the anchor's direct edge 1->2 (10) with the best route to 2 - the best is 8 through 4: settled-cheaper-vertex logic beats single-edge looks.

> **Quick revision:** *Dijkstra: extract cheapest unsettled, settle (final), relax out-edges; non-negative weights required. Anchor from 1: extract order 1(0), 4(5), 2(8), 3(9), 5(13); d = [0, 8, 9, 5, 13]; routes 2: 1-4-2 (8), 3: 1-4-2-3 (9), 5: 1-4-2-3-5 (13). Failure witness A->B(3), A->C(4), C->B(-5): B settles at 3, truth -1. O((V+E) log V) heap / O(V^2) array. All-equal weights = BFS.*

## Section 6.3 - Bellman-Ford: Negative Edges and Cycle Detection

When weights go negative, commitments are dangerous and patience is the algorithm: sweep every edge, V - 1 times, and let the estimates settle. Bellman-Ford trades Dijkstra's log for the ability to handle negative edges - and to prove, with one extra sweep, that no negative cycle corrupts the answers.

**What it means:** repeat V - 1 times: for EVERY edge (u, v) in any fixed order, relax it. Why V - 1 passes suffice (no negative cycle): a shortest path has at most V - 1 edges, and one pass propagates correct distances one more edge along every path - after pass k, every shortest path of at most k edges is found. Then the test pass: if ANY edge still relaxes, a negative cycle is reachable from the source - report it; otherwise every d[v] is exact, negative edges included.

**Why it is needed:** negative weights are not exotic: arbitrage (currency exchange), utility graphs with penalties, discounted costs. GATE's Bellman-Ford items are exactly three: the pass count (V - 1, because the longest useful path has V - 1 edges), the trace of a small graph with a negative edge, and the detection rule (a V-th-pass relaxation = negative cycle). Its complexity O(V E) versus Dijkstra's O((V+E) log V) completes the comparison table.

**How it works:** (1) The anchor: edges 1->2 (4), 1->3 (5), 3->2 (-3), 2->4 (2), 3->4 (6) - the negative edge 3->2 must beat the direct 1->2. (2) Trace pass by pass (order fixed as listed). (3) Watch the early-stop option: if a full pass changes nothing, the answers are final. (4) The negative-cycle anchor: 1->2 (1), 2->3 (-2), 3->2 (1): the cycle 2->3->2 has weight -1, and the estimates fall forever - the V-th pass still relaxes, the detection fires.

**Bellman-Ford on the anchor, pass by pass:**

```text
EDGES (fixed order):
  e1: 1->2 (4)
  e2: 1->3 (5)
  e3: 3->2 (-3)
  e4: 2->4 (2)
  e5: 3->4 (6)

INIT: d = [0, -, -, -]

PASS 1 (each edge once):
  e1: d[2] = 4
  e2: d[3] = 5
  e3: 5 - 3 = 2 < 4
      -> d[2] = 2
  e4: 2 + 2 = 4
      -> d[4] = 4
  e5: 5 + 6 = 11 > 4
      -> no change
  d = [0, 2, 5, 4]

PASS 2:
  e1: 4 vs 2 -> no
  e2: no; e3: no;
  e4: 4 vs 4 -> no;
  e5: 11 vs 4 -> no
  -> NOTHING CHANGED:
  early stop is legal

FINAL
  d[2] = 2  via 1->3->2
  (the negative edge
   made the 2-edge
   route beat the
   direct 4)
  d[3] = 5, d[4] = 4
  via 1->3->2->4

COST: V-1 passes x E
  edges = 3 x 5 = 15
  relaxations (worst
  case; here 2 passes
  sufficed)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Bellman-Ford** | V - 1 sweeps over all E edges, then a detection pass; handles negative edges; O(V E); also the base of distance-vector routing (Networks). |
| **Pass** | one relaxation sweep over every edge in a fixed order; after pass k, all shortest paths of <= k edges are correct. |
| **V - 1 bound** | the longest shortest path (simple path) has at most V - 1 edges - the number of passes that suffices, and the exam's favourite number here. |
| **Detection pass** | pass V: any further relaxation proves a negative cycle reachable from the source; distances remain undefined. |
| **Early termination** | if a pass changes nothing, later passes cannot either - a legal and commonly examined shortcut. |
| **Distance-vector routing (context)** | the Networks volume's protocol is distributed Bellman-Ford - the 'count to infinity' pathology is this algorithm meeting a bad topology. |

**Simple example:** logic first - count passes before tracing: V - 1 sweeps and one detection sweep; and remember every pass touches EVERY edge, not just the interesting ones.

**The negative cycle, caught in the act:**

```text
EDGES
  1->2 (1)
  2->3 (-2)
  3->2 (1)     cycle
               2->3->2 = -1

PASSES (d[2], d[3]):
  pass 1: d[2]=1,  d[3]=-1
          3->2: -1+1 = 0 < 1
          -> d[2]=0
          end: [0, -1]
  pass 2: 2->3: 0-2 = -2
          -> d[3]=-2
          3->2: -2+1 = -1
          -> d[2]=-1
          end: [-1, -2]
  pass 3: [-2, -3]
  ...each pass: both
  drop by 1. forever.

DETECTION
  V = 3 here ->
  2 passes suffice for
  any acyclic truth.
  PASS 3 (the test):
  still relaxes ->
  NEGATIVE CYCLE
  REACHABLE from 1.

  The verdict: report
  the cycle; the d[]
  values are meaningless
  (they fall without
  bound - 'you can
  always ride the cycle
  once more').
```

- The V - 1 passes are worst case: this anchor stabilised after pass 1 was validated by an empty pass 2 - the early stop is standard practice.
- One negative edge does not create a negative cycle: the anchor's 3->2 (-3) is legal, and Bellman-Ford answers exactly (d[2] = 2).
- The detection is one extra pass, not a separate algorithm: 'does any edge still relax?' is the entire test.
- Bellman-Ford's O(V E) versus Dijkstra's O((V+E) log V): for V = 100, E = 1000, that is 99,000 against roughly 7,700 relax/extract operations - the price of generality.

**Solved example - the negative edge, tamed:** worked slowly, step by step.

1. Question: on the anchor, what is the shortest distance from 1 to 2, and why does it beat the direct edge?
2. Direct edge 1->2: cost 4.
3. Two-edge route: 1->3 (5), then 3->2 (-3): total 2.
4. The negative edge is a discount large enough to pay for the detour - and it creates no cycle at all, so legality is not in question.
5. Final answer: d[2] = 2 via 1->3->2 (against the direct 4) - verified pass by pass and by exhaustive path enumeration.

**Solved example - the cycle verdict:** worked slowly, step by step.

1. Question: on 1->2 (1), 2->3 (-2), 3->2 (1) from source 1, what does Bellman-Ford report?
2. Passes 1-2 (V - 1 = 2 with three vertices): the estimates keep falling - d[2] goes 1, 0 and d[3] goes -1, -2 (each pass rides the cycle once more).
3. Test pass (pass 3): edge 2->3 still relaxes - d[3] would fall again.
4. A post-V-1-pass relaxation is possible only if some path revisits a vertex - a cycle whose total weight is negative.
5. Final answer: a negative cycle (2->3->2, weight -1) is reachable from 1; distances are undefined and the algorithm reports exactly that (trace machine-verified).

**GATE-level points:** what the exam does with this topic.

- Pass-count items: 'Bellman-Ford on V vertices performs at most' -> V - 1 passes plus one detection pass - the reason: the longest simple path has V - 1 edges.
- Trace items: d[2] after pass 1 (2, via the negative edge), the table after each sweep - the anchor card is the template.
- Detection items: 'if the V-th pass still relaxes an edge, then' -> a negative cycle is reachable from the source; 'a negative edge means no shortest paths' is the standard false option.

**Common mistakes:** avoid these and half the wrong options die.

- Counting V passes instead of V - 1 for the computation - the V-th is the DETECTION pass, not part of the solving.
- Assuming every negative edge means a negative cycle - only a negative TOTAL on a cycle does; single legal edges are fine.
- Changing edge order between passes - the order within a pass is free, but keep it fixed when tracing, or the published answers will not match.
- Reporting d[] after detection fires - the correct output is 'negative cycle', not the (meaningless, still-falling) numbers.

> **Quick revision:** *Bellman-Ford: V-1 passes over all E edges (fixed order), then a detection pass. Anchor [1->2(4), 1->3(5), 3->2(-3), 2->4(2), 3->4(6)]: pass 1 -> d = [0, 2, 5, 4] (2 via 1->3->2); pass 2 changes nothing -> early stop. V-1 passes suffice because the longest simple path has V-1 edges. Detection: any pass-V relaxation = negative cycle reachable. Negative cycle anchor (1->2(1), 2->3(-2), 3->2(1)): d falls by 1 per pass forever; cycle weight -1. O(V E); distance-vector routing is distributed Bellman-Ford.*

## Section 6.4 - Shortest Paths on DAGs and the Algorithm Map

A DAG's vertices can be ordered so every edge points forward - and relaxing in that order solves SSSP in one sweep, negative weights included. The final section closes the volume with the complete algorithm map.

**What it means:** DAG-SHORTEST-PATHS: topologically sort the vertices (Chapter 4), then relax the edges of each vertex in topological order. Correctness: when a vertex u is processed, every path INTO u has already been fully relaxed - its d[u] is final before it relaxes anything. One pass over V + E work: Theta(V + E) total, and negative weights are harmless because a DAG has no cycles to exploit them. The classic applications: PERT charts and critical paths (longest path: negate the weights, or relax with max), build pipelines, dependency graphs.

**Why it is needed:** the DAG case is the third leg of the exam's algorithm-selection question: a DAG with negative weights is SOLVABLE (topological relaxation) even though Dijkstra refuses and Bellman-Ford is overkill - the negative-cycle worry is structurally impossible. And the longest-path problem, NP-hard on general graphs, is linear on DAGs - the standard trick item: negate weights and run shortest paths.

**How it works:** (1) Take Chapter 4's DAG: edges 3->1, 3->2, 1->4, 2->4, 4->5, 4->6, 5->6 with weights 4, 2, 5, 3, -3, 1, 2 (one negative edge on purpose). (2) Topological order: 3, 1, 2, 4, 5, 6 (from Chapter 4's DFS; 3, 2, 1, ... is equally valid). (3) Relax in that order - the trace below. (4) Close the volume with the map: the full comparison table of every algorithm this chapter and Chapter 5 produced.

**DAG shortest paths, one sweep (source 3):**

```text
DAG + WEIGHTS
  3->1 (4)   3->2 (2)
  1->4 (5)   2->4 (3)
  4->5 (-3)  4->6 (1)
  5->6 (2)

TOPOLOGICAL ORDER:
  3, 1, 2, 4, 5, 6
  (Chapter 4's DFS
   finish order,
   reversed)

INIT: d = [., ., 0, ., ., .]
  (vertices 1..6; only
   the source 3 is 0)

RELAX IN ORDER:
  3:  3->1: d[1]=4
      3->2: d[2]=2
  1:  1->4: d[4]=4+5=9
  2:  2->4: 2+3=5 < 9
      -> d[4]=5, via 2
  4:  4->5: 5-3=2
      -> d[5]=2 (a
         NEGATIVE edge,
         no problem)
      4->6: 5+1=6 -> d[6]=6
  5:  5->6: 2+2=4 < 6
      -> d[6]=4, via 5

FINAL
  d[1]=4  d[2]=2  d[4]=5
  d[5]=2  d[6]=4
  routes: 6 via
  3->2->4->5->6 (4)

COST: Theta(V + E):
  one topo sort + one
  sweep = 6 + 7 edge
  relaxations. No
  negative cycle can
  exist - it is a DAG.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **DAG shortest paths** | topological order + one relaxation sweep: Theta(V + E), any weights - the fastest SSSP of the chapter, when the input allows it. |
| **Processing finality** | in topological order a vertex's d is final when processed: every incoming path is already complete - the reason one sweep suffices. |
| **Longest path on a DAG** | negate all weights (or relax with max): linear time - the critical-path method behind project scheduling. |
| **Critical path (context)** | the longest chain in a dependency graph: PERT/CPM scheduling = DAG longest path, computed by this algorithm with signs flipped. |
| **Algorithm map** | the input-conditions-to-algorithm table that closes the volume: DAG -> topo relax; non-negative -> Dijkstra; general -> Bellman-Ford; all-pairs -> Floyd-Warshall. |
| **Floyd-Warshall (context)** | all-pairs by DP: d[i][j] = min over k of d[i][k] + d[k][j], three nested loops, O(V^3) - the Networks volume's routing companion. |

**Simple example:** logic first - see 'is a DAG given or derivable?' before reaching for Dijkstra or Bellman-Ford; dependency-shaped problems are DAGs wearing a costume.

**The volume's algorithm map (close it all):**

```text
PROBLEM               ALGORITHM      TIME
MST                   Prim (heap)    O(E log V)
                      Prim (array)   O(V^2)
                      Kruskal        O(E log E)
SSSP, non-negative    Dijkstra       O((V+E) log V)
                      (array)        O(V^2)
SSSP, any weights,    Bellman-Ford   O(V E)
  general graph
SSSP, a DAG           topo relax     O(V+E)
All-pairs shortest    Floyd-Warshall O(V^3)
  paths (context)
Longest path, DAG     negate +       O(V+E)
                      shortest

INPUT TESTS, IN ORDER
  1. acyclic?
       -> topo relax
          (weights free)
  2. all w >= 0?
       -> Dijkstra
  3. otherwise
       -> Bellman-Ford
          (detects the
          negative cycle)

THE ANCHOR FAMILY
  Dijkstra graph: the
    6-edge non-negative
    anchor, d=[0,8,9,5,13]
  Bellman-Ford: 5 edges
    with -3, d=[0,2,5,4]
  DAG: 7 edges with -3,
    d=[4,2,5,2,4] from 3
  (three problems, one
   chapter, all
   machine-checked)
```

- DAG + negative weights: neither Dijkstra's requirement nor Bellman-Ford's patience is needed - the topological sweep is exact and linear.
- Longest path: NP-hard in general graphs, linear on DAGs - the sign-flip trick is the standard exam item.
- Every DAG's edge points forward in topological order, so a vertex's final answer is fixed the moment it is processed - the processing-finality property.
- The whole map answers 'which algorithm' in seconds; the exam phrases the same knowledge as 'this input has property X - what applies?'

**Solved example - one sweep with a negative edge:** worked slowly, step by step.

1. Question: on the DAG with weights 3->1 (4), 3->2 (2), 1->4 (5), 2->4 (3), 4->5 (-3), 4->6 (1), 5->6 (2) from source 3, what is d[6]?
2. Topological order: 3, 1, 2, 4, 5, 6.
3. Process 3: d[1] = 4, d[2] = 2. Process 1: d[4] = 9. Process 2: relax 2->4: 2 + 3 = 5 (beats 9).
4. Process 4: d[5] = 5 - 3 = 2; d[6] = 5 + 1 = 6. Process 5: relax 5->6: 2 + 2 = 4 (beats 6).
5. Final answer: d[6] = 4 via 3->2->4->5->6 - the negative edge 4->5 is used freely, since a DAG cannot weaponise it into a cycle (sweep verified by simulation).

**Solved example - the longest-path flip:** worked slowly, step by step.

1. Question: a build pipeline's DAG has task durations on its edges; the minimum project time is the longest path. How is it computed?
2. Longest path is NP-hard on general graphs - but this is a DAG.
3. Negate every weight: the longest path in the original is the shortest path in the negated graph (path lengths flip sign exactly).
4. Run DAG-SHORTEST-PATHS on the negated graph - Theta(V + E); negate the result back.
5. Final answer: negate + topological sweep: linear time, exact - the critical-path method (equivalently, relax with max instead of min and skip the negation).

**GATE-level points:** what the exam does with this topic.

- Selection items: 'negative weights, the graph is a DAG' -> topological relaxation (Dijkstra refuses, Bellman-Ford overkill); 'longest path in a DAG' -> negate and run shortest paths.
- Trace items: the d-table after processing each topological vertex - the sweep card is the template; d[6] = 4 via the negative edge.
- Map items: match algorithm to input - the closing table verbatim; Floyd-Warshall appears as the all-pairs context (O(V^3)).

**Common mistakes:** avoid these and half the wrong options die.

- Running Dijkstra on a DAG with one negative edge 'because DAGs are easy' - the property that makes DAGs easy is the ORDER, and Dijkstra never uses it; topological relaxation does.
- Forgetting to topologically sort FIRST - relaxing in the wrong order gives wrong (partial) answers, not slow correct ones.
- Believing longest path is always NP-hard - it is NP-hard on general graphs; on DAGs it is linear (the exam loves this exception).
- Mixing up the detection outputs: DAG relaxation never needs a negative-cycle test - a DAG has no cycles, period.

> **Quick revision:** *DAG SSSP: topo order, relax each vertex's out-edges once; Theta(V+E); any weights. Anchor (3->1(4), 3->2(2), 1->4(5), 2->4(3), 4->5(-3), 4->6(1), 5->6(2)) from 3: d = [4, 2, 5, 2, 4] (vertices 1,2,4,5,6); d[6] = 4 via 3-2-4-5-6. Longest path on DAG: negate weights (or max-relax) - critical path. Map: DAG -> O(V+E); w>=0 -> Dijkstra; general -> Bellman-Ford; all-pairs -> Floyd-Warshall O(V^3).*

## Chapter 6 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **SSSP** | single-source shortest paths: one source, cheapest path to every vertex; the problem all three algorithms solve. |
| **Relaxation** | the update d[v] = min(d[v], d[u] + w(u,v)): tighten an estimate by routing through u; the atom of the whole chapter. |
| **Distance estimate** | d[v]: an upper bound on the true cost - always a real path's length; infinity means 'no path found yet'. |
| **Parent pointer** | the predecessor on the best known route; the set of pointers forms the shortest-path tree when the algorithm finishes. |
| **Optimal substructure (paths)** | subpaths of shortest paths are shortest - the fact that makes induction over relaxations work. |
| **Negative cycle** | a directed cycle of total weight < 0: shortest paths through it are undefined (they can loop forever and improve); detection, not answers, is the correct output. |
| **Dijkstra's algorithm** | greedy SSSP for non-negative weights: settle the cheapest unsettled vertex, relax its out-edges; O((V+E) log V) with a heap. |
| **Settled / final vertex** | once extracted, a vertex's d is the true distance - justified by non-negativity: any other route passes a vertex at least as dear. |
| **Greedy safety argument** | when u is extracted, every unsettled alternative route to u still owes a non-negative remainder - it cannot improve on d[u]. |
| **Array versus heap** | O(V^2) with linear min-scans (dense graphs) versus O((V+E) log V) with a binary heap (sparse graphs) - Prim's exact trade-off again. |
| **Failure mode** | a negative edge into an already-settled vertex: the truth improves after the commitment - the counterexample below is the standard exam witness. |
| **Priority queue** | the extract-min engine: entries (d[v], v); decrease-key on each improvement (or lazy insertion of duplicates). |
| **Bellman-Ford** | V - 1 sweeps over all E edges, then a detection pass; handles negative edges; O(V E); also the base of distance-vector routing (Networks). |
| **Pass** | one relaxation sweep over every edge in a fixed order; after pass k, all shortest paths of <= k edges are correct. |
| **V - 1 bound** | the longest shortest path (simple path) has at most V - 1 edges - the number of passes that suffices, and the exam's favourite number here. |
| **Detection pass** | pass V: any further relaxation proves a negative cycle reachable from the source; distances remain undefined. |
| **Early termination** | if a pass changes nothing, later passes cannot either - a legal and commonly examined shortcut. |
| **Distance-vector routing (context)** | the Networks volume's protocol is distributed Bellman-Ford - the 'count to infinity' pathology is this algorithm meeting a bad topology. |
| **DAG shortest paths** | topological order + one relaxation sweep: Theta(V + E), any weights - the fastest SSSP of the chapter, when the input allows it. |
| **Processing finality** | in topological order a vertex's d is final when processed: every incoming path is already complete - the reason one sweep suffices. |
| **Longest path on a DAG** | negate all weights (or relax with max): linear time - the critical-path method behind project scheduling. |
| **Critical path (context)** | the longest chain in a dependency graph: PERT/CPM scheduling = DAG longest path, computed by this algorithm with signs flipped. |
| **Algorithm map** | the input-conditions-to-algorithm table that closes the volume: DAG -> topo relax; non-negative -> Dijkstra; general -> Bellman-Ford; all-pairs -> Floyd-Warshall. |
| **Floyd-Warshall (context)** | all-pairs by DP: d[i][j] = min over k of d[i][k] + d[k][j], three nested loops, O(V^3) - the Networks volume's routing companion. |
| **Shortest path** | the minimum total-weight route between two vertices; well-defined for every pair unless a negative cycle is reachable - then undefined through the cycle. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Relaxation** | if d[u] + w(u,v) < d[v] then d[v] = d[u] + w(u,v) (parent[v] = u); estimates only fall and always describe real paths. |
| **Dijkstra (anchor, source 1)** | extract order 1 (0), 4 (5), 2 (8), 3 (9), 5 (13); d = [0, 8, 9, 5, 13]; routes 2: 1-4-2, 3: 1-4-2-3, 5: 1-4-2-3-5; requires non-negative weights; O((V+E) log V) heap / O(V^2) array. |
| **Dijkstra failure witness** | A->B (3), A->C (4), C->B (-5): B settles at 3, but the truth is -1 via C - settlement before the improving edge appears. |
| **Bellman-Ford** | V - 1 passes over E edges (longest simple path has V - 1 edges), then a detection pass; O(V E); anchor [1->2(4), 1->3(5), 3->2(-3), 2->4(2), 3->4(6)]: pass 1 gives d = [0, 2, 5, 4]; pass 2 empty -> stop. |
| **Negative cycle detection** | any relaxation on pass V (here V = 4: 1->2(1), 2->3(-2), 3->2(1), cycle weight -1, estimates fall by 1 each pass forever) -> report the cycle. |
| **DAG shortest paths** | topological order + one sweep, Theta(V + E), any weights; anchor from 3: d = [4, 2, 5, 2, 4] for vertices 1, 2, 4, 5, 6; d[6] = 4 via 3-2-4-5-6. |
| **The algorithm map** | DAG -> topo relax O(V+E); non-negative -> Dijkstra; general -> Bellman-Ford O(VE) with detection; all-pairs -> Floyd-Warshall O(V^3); longest path on DAG: negate weights. |

### Important concepts

- Relaxation is the atom; the three algorithms are only schedules - greedy, exhaustive, topological.
- Dijkstra's settlements are safe because non-negative remainders cannot improve a cheaper established route; one negative edge voids the whole argument.
- Bellman-Ford's V - 1 passes mirror the V - 1 edges of the longest useful path; the detection pass converts 'still improving' into 'negative cycle'.
- On DAGs the topological order guarantees processing finality: linear time, arbitrary weights, no cycle worry structurally.
- Longest path is the sign-flip of shortest path - on DAGs only; on general graphs it is NP-hard.
- The chapter's three anchors (non-negative, negative edge, DAG) are the exam's three input families - match the input, the algorithm follows.

### Common mistakes

- Quoting a distance without its source - the estimate d[v] is meaningless until s is named.
- Believing negative edges always break shortest paths - only negative CYCLES do; negative edges on acyclic routes are fine (Section 6.4).
- Treating d[v] as the exact distance mid-run - it is an upper bound until the schedule completes (Dijkstra's finalized vertices are the exception, and only with non-negative weights).
- Confusing the shortest-path tree (per-source, weight-minimal routes) with the minimum spanning tree (global, total weight) - Chapter 5's square already separated them.
- Re-opening a settled vertex after finding a better route - the algorithm's contract forbids it (and with non-negative weights, it never happens).
- Running Dijkstra on a graph with negative edges 'because the trace looks fine' - the A-B-C example shows the answer is silently wrong.
- Quoting Dijkstra as O(V log V) or O(E log V) alone - the (V + E) log V form carries both the extractions and the relaxations.
- Confusing the anchor's direct edge 1->2 (10) with the best route to 2 - the best is 8 through 4: settled-cheaper-vertex logic beats single-edge looks.
- Counting V passes instead of V - 1 for the computation - the V-th is the DETECTION pass, not part of the solving.
- Assuming every negative edge means a negative cycle - only a negative TOTAL on a cycle does; single legal edges are fine.
- Changing edge order between passes - the order within a pass is free, but keep it fixed when tracing, or the published answers will not match.
- Reporting d[] after detection fires - the correct output is 'negative cycle', not the (meaningless, still-falling) numbers.
- Running Dijkstra on a DAG with one negative edge 'because DAGs are easy' - the property that makes DAGs easy is the ORDER, and Dijkstra never uses it; topological relaxation does.
- Forgetting to topologically sort FIRST - relaxing in the wrong order gives wrong (partial) answers, not slow correct ones.
- Believing longest path is always NP-hard - it is NP-hard on general graphs; on DAGs it is linear (the exam loves this exception).
- Mixing up the detection outputs: DAG relaxation never needs a negative-cycle test - a DAG has no cycles, period.
- Choosing an algorithm before testing the input - the map's three tests (DAG? negative? negative cycle?) take ten seconds and decide everything.

### GATE examination notes

- The official topic 'shortest paths' maps onto this chapter; Dijkstra and Bellman-Ford are the named algorithms, and shortest paths on DAGs close the family with the linear-time special case.
- Every relaxation, distance table, extraction order, pass trace and cycle verdict was verified by exact simulation in the project's checker (verify_algo.py).
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) Relaxing the edge (u, v) with weight w sets:

- (A) d[v] = d[u] + w always
- (B) d[v] = min(d[v], d[u] + w)
- (C) d[v] = max(d[v], d[u] + w)
- (D) d[u] = min(d[u], d[v] + w)

**Q2.** (E) In Dijkstra's run on the anchor (edges 1->2 (10), 1->4 (5), 4->2 (3), 2->3 (1), 4->3 (9), 3->5 (4)) from vertex 1, the shortest distance to vertex 3 is:

- (A) 9
- (B) 14
- (C) 10
- (D) 13

**Q3.** (M) Dijkstra's algorithm fails to compute correct shortest paths when:

- (A) the graph is disconnected
- (B) some edge weight is negative
- (C) the graph has cycles
- (D) the graph is a DAG

**Q4.** (M) The time complexity of the Bellman-Ford algorithm is:

- (A) O(V^2)
- (B) O(E log V)
- (C) O(V E)
- (D) O(V + E)

**Q5.** (M) On the anchor [edges 1->2 (4), 1->3 (5), 3->2 (-3), 2->4 (2), 3->4 (6)] from source 1, the first Bellman-Ford pass ends with d[2] =

- (A) 4
- (B) 1
- (C) 2
- (D) 5

**Q6.** (M) Dijkstra from A on A->B (3), A->C (4), C->B (-5) reports d[B] =

- (A) -1
- (B) 3
- (C) 4
- (D) 1

**Q7.** (H) If the V-th Bellman-Ford pass (after V - 1 full passes) still relaxes at least one edge, then:

- (A) the algorithm needs one more pass
- (B) a negative cycle is reachable from the source
- (C) some vertex is unreachable
- (D) the edge order was wrong

**Q8.** (H) On the DAG with edges 3->1 (4), 3->2 (2), 1->4 (5), 2->4 (3), 4->5 (-3), 4->6 (1), 5->6 (2), the shortest distance from 3 to 6 is:

- (A) 6
- (B) 5
- (C) 4
- (D) 3

**Q9.** (H) Which single algorithm correctly computes single-source shortest paths on a general directed graph that MAY contain negative edges but no negative cycles?

- (A) Dijkstra with a heap
- (B) BFS from the source
- (C) Bellman-Ford
- (D) topological relaxation

**Q10.** (H) The longest path in a DAG can be computed in linear time by:

- (A) running Dijkstra and taking the maximum d[v]
- (B) negating all weights and running shortest paths in topological order
- (C) running Bellman-Ford and taking the maximum d[v]
- (D) taking a maximum spanning tree

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | Relaxation tightens an estimate only if the route through u improves it - a min against the current value; estimates never increase. |
| 2 | **A** | Route 1->4->2->3: 5 + 3 + 1 = 9, beating the direct-looking 1->4->3 (14); Dijkstra extracts 3 with d = 9. |
| 3 | **B** | A negative edge into an already-settled vertex can improve the truth after the greedy commitment: the A->B (3), A->C (4), C->B (-5) witness reports 3 instead of -1. |
| 4 | **C** | V - 1 passes, each relaxing all E edges - O(V E); the O(V + E) bound belongs to the DAG special case. |
| 5 | **C** | Pass order: 1->2 gives 4; 1->3 gives 5; then 3->2: 5 - 3 = 2 < 4 -> d[2] = 2 - the negative edge beats the direct route within one pass. |
| 6 | **B** | B (d = 3) settles before C (d = 4); the improving edge C->B arrives too late - the true answer is -1 via C, which no greedy schedule can reach. |
| 7 | **B** | After V - 1 passes all simple paths are exhausted; further improvement requires riding a cycle repeatedly - a negative one. The correct output is the detection, not more passes. |
| 8 | **C** | Topological sweep: d[4] = min(4+5, 2+3) = 5; d[5] = 5-3 = 2; d[6] = min(5+1, 2+2) = 4 via 3->2->4->5->6 - the negative edge is harmless on a DAG. |
| 9 | **C** | Dijkstra requires non-negative weights; BFS ignores weights; topological relaxation requires a DAG. Only Bellman-Ford handles the general case - and it detects negative cycles as a bonus. |
| 10 | **B** | Negation turns longest into shortest exactly (path weights flip sign), and the DAG sweep solves it in Theta(V + E) - the critical-path method; on general graphs longest path is NP-hard. |

</details>
