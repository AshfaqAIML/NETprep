# Chapter 6 - Routing: Algorithms and Protocols

> Subject: Computer Networks (Section 10 of the CS paper)
> Place in the textbook: Computer Networks Volume, Chapter 6 of 7
> Covers the official topics: routing - distance vector and link state
> Prepared: 16 December 2026

Every router faces the same question a thousand times a second: which neighbour leads toward the destination? Two families of algorithms answer it - Dijkstra's all-knowing map search, and Bellman-Ford's neighbourly gossip - and the two great internet protocols (OSPF and RIP) are exactly these two algorithms dressed for deployment.

How this chapter works: five lessons. Link-state routing first: every node learns the full map, then runs Dijkstra - traced step by step on a six-node graph. Then distance-vector routing: the same graph, solved instead by gossiping distance tables over rounds - traced round by round. Then the pathology of gossip, count-to-infinity, with its two classic cures. Then the protocols themselves: RIP, OSPF and BGP as deployment shapes of the algorithms. And finally the hierarchy that holds the whole internet together.

Prerequisites: Chapter 2's graph-delay thinking; Algorithm Chapter 4's BFS/DFS vocabulary helps but is not required. Every distance, settle order, table round and hop count in this chapter was re-computed by the project's checker before printing.

## Section 6.1 - Link State and Dijkstra: The Map Search

Link state's strategy is radical honesty: flood the entire network's topology to every router, let each build the same map, and let each compute its own shortest paths with Dijkstra's algorithm - global knowledge, local computation.

**What it means:** each router periodically sends a link-state packet (LSP) naming ITS links and costs to every other router (reliable flooding); assembled, the LSPs are one identical map in every node. Dijkstra then grows a shortest-path tree from the node itself: repeatedly settle the unsettled node with the smallest tentative distance, relax its edges, and never revisit a settled node - the greedy invariant that makes the algorithm correct for non-negative weights.

**Why it is needed:** Dijkstra traces are among the most repeated numerical items in the subject, and OSPF is the internet's deployed link-state protocol - the exam asks both from the same table of numbers.

**How it works:** (1) The standing graph (used for both algorithms in this chapter): six nodes, edges 1-2 (2), 1-3 (5), 2-3 (1), 2-4 (6), 3-4 (2), 3-5 (6), 4-5 (3), 4-6 (5), 5-6 (1). (2) Dijkstra from node 1: settle 1 (0); relax: d2 = 2, d3 = 5; settle 2 (2); relax: d3 = min(5, 2+1) = 3, d4 = 8; settle 3 (3); relax: d4 = min(8, 3+2) = 5, d5 = 9; settle 4 (5); relax: d5 = min(9, 5+3) = 8, d6 = 10; settle 5 (8); relax: d6 = min(10, 8+1) = 9; settle 6 (9). (3) Final distances: [0, 2, 3, 5, 8, 9]; settle order 1, 2, 3, 4, 5, 6; next hops for 4, 5 and 6 are all node 2 (the tree runs 1-2-3-4-5-6 along the path). (4) Complexity: O(n^2) naive, O((V+E) log V) with a heap - the exam quotes n^2 for the plain form.

**The Dijkstra card (distances and order machine-verified):**

```text
THE STANDING GRAPH
  edges: 1-2:2  1-3:5  2-3:1
         2-4:6  3-4:2  3-5:6
         4-5:3  4-6:5  5-6:1

RUN FROM NODE 1
  settle 1 (0):
    d2=2   d3=5
  settle 2 (2):
    d3=min(5, 3)=3   d4=8
  settle 3 (3):
    d4=min(8, 5)=5   d5=9
  settle 4 (5):
    d5=min(9, 8)=8   d6=10
  settle 5 (8):
    d6=min(10, 9)=9
  settle 6 (9)

RESULTS
  distances: 0 2 3 5 8 9
  settle order: 1 2 3 4 5 6
  tree path to 6: 1-2-3-4-5-6
  next hop for 4,5,6: node 2

LINK-STATE RECIPE
  1 flood LSPs (all links
    of THIS node)
  2 build the common map
  3 run Dijkstra locally
  -> identical maps,
     independent crashes,
     instant re-route on
     new LSPs.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Link-state packet (LSP)** | A router's declaration of its own links and costs, flooded to all. |
| **Reliable flooding** | Forward an LSP everywhere, exactly once (sequence numbers discard stale copies). |
| **Dijkstra's algorithm** | Greedy shortest-path: settle the smallest tentative node, relax its edges, never resettle. |
| **Settled / tentative sets** | Dijkstra's invariant: a settled node's distance is final (non-negative weights). |

**Simple example:** logic first - a Dijkstra trace is a table you fill row by row; the only skill is NOT resettling finished nodes.

**The trace drill:**

```text
keep columns: tentative
(dist, via) for unsettled
nodes; one settle per row.

from node 1 (standing
 graph):
 row0: 2:(2) 3:(5)
 settle 2
 row1: 3:(3) 4:(8)
 settle 3
 row2: 4:(5) 5:(9)
 settle 4
 row3: 5:(8) 6:(10)
 settle 5
 row4: 6:(9)
 settle 6

  the answer to any
  "distance to k" question
  is the settled value;
  any "via which
  neighbour" question is
  the FIRST hop of the
  tree path.
```

- The greedy invariant is the exam's conceptual hook: why can a settled node never improve? Because any alternative path would pass through a node already farther away (non-negative weights).
- The next-hop table (one entry per destination per node) is what the router actually installs - Dijkstra's tree walked backward to the root.
- Complexity items quote O(n^2) with n nodes for the naive scan, O(E log V) heap version - match to the stem's variables.

**Solved example - the full trace:** worked slowly, step by step.

1. Question: on the standing graph, compute shortest distances and the settle order from node 1, and the first hop toward node 6.
2. Settle 1 (0); tentative: 2 = 2 (direct), 3 = 5 (direct).
3. Settle 2 (2); relax: 3 improves to 3 (via 2), 4 = 8.
4. Settle 3 (3); relax: 4 improves to 5, 5 = 9.
5. Settle 4 (5), then 5 (8, via 4), then 6 (9, via 5) - distances [0, 2, 3, 5, 8, 9], settle order 1-2-3-4-5-6, and the tree path to 6 is 1-2-3-4-5-6, so the first hop is node 2 (all verified by the checker).

**GATE-level points:** what the exam does with this topic.

- Trace items: distances and/or settle order on a small graph - the standing graph's answers above.
- Next-hop items: the first hop of the tree path, not the predecessor.
- Property items: greedy invariant, non-negative requirement (Dijkstra fails on negative edges - the classic distractor, Bellman-Ford's selling point).

**Common mistakes:** avoid these and half the wrong options die.

- Resettling an already settled node after seeing a better later path - the algorithm's guarantee forbids it.
- Reading the predecessor as the next hop - walk the tree ALL the way back to the source.
- Relaxing through unsettled nodes with stale values - relax only from the node you just settled.
- Quoting heap complexity when the stem describes the naive table scan.

> **Quick revision:** *Link state: flood LSPs -> common map -> local Dijkstra. Standing graph from 1: distances [0,2,3,5,8,9], order 1-2-3-4-5-6, first hop toward 4/5/6 all node 2. Invariant: settled = final (non-negative weights). O(n^2) naive; negative edges break Dijkstra.*

## Section 6.2 - Distance Vector and Bellman-Ford: The Gossip

Distance vector's strategy is the opposite of maps: tell your neighbours only your distances, never your links, and iterate to truth - Bellman-Ford distributed over gossip.

**What it means:** each node keeps a vector (distance to every destination via every neighbour implied) and periodically sends its CURRENT vector to its neighbours; on receiving a neighbour's vector, it recomputes: d_me(x) = min over neighbours n of (cost(me, n) + d_n(x)) - the Bellman-Ford relaxation, applied over and over until nothing changes (convergence).

**Why it is needed:** DV is the easier protocol to simulate in exam questions: the round tables are small, and the convergence count is a direct comparison item against Dijkstra's one-shot computation.

**How it works:** (1) On the standing graph from node 1, synchronous rounds (each round uses the previous round's table as a snapshot): round 1: node 1's neighbours learn: d2 = 2, d3 = 5. Round 2: d3 improves to 3 (2+1), d4 = 7 (via 3's stale 5: 5+2), d5 = 11 (5+6). Round 3: d4 = 5 (3+2), d5 = 9 (3+6), d6 = 12 (7+5). Round 4: d5 = 8 (5+3), d6 = 10 (5+5). Round 5: d6 = 9 (8+1) - converged to Dijkstra's answers [2, 3, 5, 8, 9]. (2) The snapshot rule explains the wobble: round 2's d4 = 7 came from node 3's ROUND-1 value 5, not its fresh 3 - synchronous DV ripples improvements outward. (3) Convergence speed is bounded by path length: about diameter rounds for good news; bad news is the next section's disaster.

**The gossip card (rounds machine-verified):**

```text
DISTANCE VECTOR FROM NODE 1
(synchronous snapshots)

 round 1:  d2=2  d3=5
 round 2:  d2=2  d3=3
           d4=7  d5=11
 round 3:  d4=5  d5=9  d6=12
 round 4:  d5=8  d6=10
 round 5:  d6=9   (stable)

CONVERGED VECTOR
  [to 2: 2, to 3: 3, to 4: 5,
   to 5: 8, to 6: 9]
  == Dijkstra's tree values

BELLMAN-FORD RELAXATION
  d_me(x) = min_n
    ( link(me,n) + d_n(x) )

  note round-2 d4=7: it
  came from d3's STALE 5
  (5+2); the fresh 3
  arrives next round ->
  snapshots make ripples.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Distance vector** | A node's current one-hop-distance table to all destinations. |
| **Bellman-Ford relaxation** | d_me(x) = min over neighbours of (link + neighbour's distance). |
| **Convergence** | The rounds until no table changes - good news travels one edge per round. |
| **Snapshot semantics** | A round computes from the PREVIOUS round's vectors - the source of ripples. |

**Simple example:** logic first - a DV question hands you one row per round; read the deltas and the stale values.

**The rounds drill:**

```text
"which entry uses a stale
 neighbour value?"
  any improvement two
  rounds in a row (7 -> 5
  for d4) - the first was
  computed from gossip
  one round old.

"how many rounds to
 reach every node?"
  bounded by the path
  length: the farthest
  node at hop-count 5
  needs ~5 rounds of
  good news (matches the
  5-round trace above).

"which algorithm
 converges faster on a
 topology change?"
  link state: one flood +
  one Dijkstra beats
  edge-by-edge gossip.
```

- The relaxation formula is the exam's most quotable protocol equation - write it exactly (min over n of cost + distance).
- DV tables are symmetric knowledge: your neighbour's vector tells you what the neighbour THINKS, and stale thinks are the visible wobble.
- Comparisons: link state needs more memory (the whole map) but computes at once; DV needs only neighbour vectors but converges slowly - a standing two-column item.

**Solved example - reading the rounds:** worked slowly, step by step.

1. Question: in the five-round trace above, which destinations first become reachable in round 3, and why is d4 = 7 (not 5) in round 2?
2. Round 3's newcomers: d6 (12, via node 4's round-2 value 7) and the improvements d4 = 5, d5 = 9.
3. Round 2's d4: node 1 has no direct link to 4; it hears only node 3's round-1 distance (5): 5 + 2 = 7.
4. In round 3, node 3's round-2 value (3) propagates: 3 + 2 = 5 - the fresh truth, one round late.
5. Final answer: round 3 introduces node 6 and corrects 4 and 5; d4 = 7 was the snapshot artifact of node 3's stale 5 (the whole trace re-run by the checker).

**GATE-level points:** what the exam does with this topic.

- Round-table items: fill/extend a DV table over rounds from a graph - the trace above's numbers.
- Relaxation-formula items: apply cost + distance once.
- Comparison items: memory (map vs vectors), speed (once vs rounds), message size (LSP vs vector).

**Common mistakes:** avoid these and half the wrong options die.

- Using same-round values in a synchronous trace - snapshots only; mixing fresh and stale corrupts the table.
- Treating convergence as one round - good news travels one EDGE per round.
- Believing DV sends the map - it sends only distances, never links.

> **Quick revision:** *DV: send my distance vector to neighbours; d_me(x) = min(cost + d_n(x)). Standing graph, 5 rounds: [2,5] -> [2,3,7,11] -> [2,3,5,9,12] -> [2,3,5,8,10] -> [2,3,5,8,9]. Stale snapshots ripple; good news is edge-per-round; converged = Dijkstra.*

## Section 6.3 - Count to Infinity: Bad News Travels Slowly

Good news hops along one edge per round; bad news can CIRCLE forever - the count-to-infinity pathology and its two classic cures are the exam's favourite DV story.

**What it means:** when a link's cost RISES (or dies), a node may accept a neighbour's stale route that runs through the node itself - a loop - and each round the looped distance grows by the loop's length. In RIP, "infinity" is the number 16: any distance reaching 16 is declared unreachable - which stops the count but only after 16 rounds of circulating lies.

**Why it is needed:** the pathology motivates split horizon and poison reverse - two one-line protocol cures the exam asks by name - and the number 16 explains RIP's 15-hop diameter limit.

**How it works:** (1) The anchor: a line A - B - C - D (all link costs 1) converged to A: d_B = 1, d_C = 2, d_D = 3. The A - B link DIES. (2) B still hears C's stale "2" and adopts 2 + 1 = 3 (a route through C - which itself routes through B: the invisible loop). (3) Rounds (snapshot): B's distance to A walks 3, 3, 5, 5, 7, 7 ... - two rounds per +2, each side feeding the other - until 16: unreachable after 15 rounds (the full walk verified by the checker). (4) Cures: split horizon - never advertise a route back on the interface it was learned on; poison reverse - advertise it back as infinity (16), killing the loop in one round.

**The pathology card (round walk machine-verified):**

```text
LINE A - B - C - D, cost 1
  converged to A:
  d_B=1  d_C=2  d_D=3

EVENT: link A-B DIES
  B loses the direct 1.
  B still hears C's
  STALE "2":
    d_B = 2 + 1 = 3
  C hears B's 3:
    d_C = 3 + 1 = 4
  ...each round the
  numbers walk up by
  the loop.

B's DISTANCE TO A, BY
ROUND (synchronous):
  3, 3, 5, 5, 7, 7, 9, 9,
  11, 11, 13, 13, 15, 15,
  16 (round 15)

  16 = RIP's INFINITY:
  the route is declared
  dead; but 15 rounds of
  loop preceded it.

THE CURES
  split horizon: do not
    send a route back on
    the port it came from
  poison reverse: DO send
    it back, but as 16
    (unreachable) - one
    round of truth instead
    of 15 of counting

RIP's DIAMETER
  15 hops usable; 16 =
  unreachable by design.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Count to infinity** | A dead route whose looped advertisement keeps rising until the protocol's infinity. |
| **Infinity (RIP)** | The literal value 16 - unreachable; hence RIP's 15-hop limit. |
| **Split horizon** | Never advertise a route back on the interface it was learned from. |
| **Poison reverse** | Advertise it back as infinity - the aggressive variant that kills loops in one round. |

**Simple example:** logic first - the pathology needs ONE ingredient: a node believing a route that secretly passes through itself; every cure cuts exactly that ingredient.

**The loop drill:**

```text
"B accepts C's 2 after the
 A-B link dies. What is
 the loop?"
  C's own best route to A
  was THROUGH B - so B's
  new route goes
  B -> C -> B -> ...
  (invisible, because
  vectors do not carry
  paths)

"which cure kills it
 fastest?"
  poison reverse: C tells
  B "16" on the next
  exchange; the count
  stops immediately.

"why does link state
 never count to
 infinity?"
  routers see the dead
  link in the flooded map;
  no lie can circulate.
```

- Vectors carry DISTANCES, not paths - that is why the loop is invisible to the protocol: a fundamental limitation, not an implementation bug.
- Split horizon handles two-node loops; poison reverse is stronger and both ship in RIP; neither cures ALL multi-node loops (that needs path information or DUAL, EIGRP's answer - beyond syllabus but a known distractor).
- RIP resets: when a route reaches 16 it is purged after a timeout; the 15-hop network diameter is the same number wearing a different hat.

**Solved example - tracing the count:** worked slowly, step by step.

1. Question: in the A-B-C-D line with A-B dead, trace B's advertised distance to A for the first four synchronous rounds and state when the route dies.
2. Round 1: B hears C's stale 2 -> d_B = 3 (loop born: C actually routes through B).
3. Round 2: C hears B's 3 -> d_C = 4; B re-evaluates on C's stale 2 snapshot -> stays 3.
4. Rounds 3-4: B -> 5 (via C's 4), C -> 6, B -> 5 again: the pair walks 3, 3, 5, 5.
5. Final answer: B's distance walks 3, 3, 5, 5 over four rounds and continues +2 per two rounds until 16 at round 15, when RIP declares A unreachable (walk verified by the checker's simulation).

**GATE-level points:** what the exam does with this topic.

- Trace items: the first rounds of the count (3, 3, 5, 5) and the infinity-16 endpoint.
- Cure items: match split horizon and poison reverse to their one-line definitions.
- Comparison items: why link state is immune (maps see the truth); RIP's 15-hop diameter.

**Common mistakes:** avoid these and half the wrong options die.

- Believing the count grows by 1 per round - it grows by the LOOP's length per loop traversal (2 per two rounds here).
- Treating 16 as "the 16th hop works" - 16 IS unreachable; 15 is the last usable distance.
- Reversing the cures: split horizon sends NOTHING back; poison reverse sends INFINITY back.

> **Quick revision:** *Bad news: A-B dies, B adopts C's stale 2 -> 3 -> walks 3, 3, 5, 5 ... to 16 at round 15. Cures: split horizon (silence backward), poison reverse (16 backward). Vectors hide paths, so loops hide inside. Link state sees the map - immune. RIP: 15 hops, 16 = infinity.*

## Section 6.4 - The Protocols: RIP, OSPF and BGP

The two algorithms ship as the two interior protocols - RIP (distance vector) and OSPF (link state) - and the autonomous systems of the world glue together with BGP (path vector). The exam asks their one-line identities.

**What it means:** RIP: DV over UDP (port 520), hop-count metric (not delay), 30-second table broadcasts, 15-hop diameter, split horizon and poison reverse shipped. OSPF: link state directly over IP (protocol 89), Dijkstra over the flooded LSPs, cost metric (reference bandwidth / link bandwidth), hierarchical areas with a backbone (area 0), fast convergence and authentication. BGP: the exterior protocol between autonomous systems (AS), path-vector - advertisements carry the whole AS path (loop detection by inspection), policy-driven (business beats bandwidth), TCP port 179.

**Why it is needed:** "which protocol uses which algorithm/metric/port" is a table question with three rows and about six columns - one of the cheapest marks in the chapter if the table is memorised.

**How it works:** (1) Identity table (memorise as fixed pairs): RIP - DV - UDP 520 - hops - 30 s - 15 hops. OSPF - link state - IP - cost = ref/bw - areas with area 0 backbone. BGP - path vector - TCP 179 - policy + AS paths - between ASes. (2) Interior vs exterior: OSPF/RIP run INSIDE an AS (an organisation's own network); BGP runs BETWEEN ASes, where the route choice reflects contracts, not shortest paths. (3) OSPF's hierarchy: areas stub off a backbone so floods and Dijkstra runs stay local - the reason big networks choose it over RIP. (4) RIP's metric warning: hop count ignores bandwidth - a 2-hop satellite path beats a 3-hop LAN path in RIP's eyes; OSPF's cost prefers the LAN.

**The protocols card:**

```text
          RIP        OSPF       BGP
type      interior  interior   exterior
algorithm dist vec  link state path vector
transport UDP 520    IP (89)    TCP 179
metric    hop count  cost       policy +
          (15 max)  ref/bw     AS path
update    30 s      on change  on change
diameter  15 hops    areas      the globe
cures     split      (immune:   (paths
          horiz,    sees map)   visible)
          poison

IDENTITY SENTENCES
  RIP: distance vector,
       UDP, hops, 30 s
  OSPF: link state,
       Dijkstra, areas,
       cost = ref/bw
  BGP: path vector,
       policy, AS paths,
       between ASes
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Autonomous system (AS)** | A network under one administration - the unit the exterior protocol connects. |
| **Interior / exterior protocol** | Routing inside an AS (RIP, OSPF) / between ASes (BGP). |
| **OSPF area / backbone (area 0)** | A flooding and Dijkstra locality boundary; all areas attach to area 0. |
| **Path vector** | BGP's advertisement carrying the full AS path - loops visible by inspection. |

**Simple example:** logic first - protocol items are row lookups; read the column the question names.

**The identity drill:**

```text
"which interior protocol
 is distance vector over
 UDP?"
  RIP (520)

"which runs its own
 Dijkstra on flooded
 maps and supports
 areas?"
  OSPF

"which one chooses
 routes by CONTRACT
 and carries AS paths?"
  BGP (TCP 179)

"why does RIP pick the
 slow satellite link?"
  its metric counts
  HOPS, ignoring
  bandwidth - the
  classic RIP flaw
  item.
```

- OSPF's cost = reference bandwidth / interface bandwidth (defaults make a 100 Mbps link cost 1) - the metric direction matters: FASTER links get SMALLER costs.
- BGP's policy power: a provider may prefer an expensive customer path over a cheap peer path - "shortest" is a policy sentence, not a number.
- The three transports are exam-favourite trivia: RIP rides UDP, OSPF rides IP directly, BGP rides TCP.

**Solved example - choosing the metric:** worked slowly, step by step.

1. Question: a 2-hop path crossing one 64 kbps satellite link and a 3-hop path of 1 Gbps fibre - which does RIP choose, and which does OSPF choose (reference 100 Mbps)?
2. RIP sees only hop counts: 2 < 3 -> the satellite path.
3. OSPF costs: the satellite link: 100/0.064 = 1562; the fibre links: 100/1000 = 1 each -> satellite path costs ~1563, fibre path costs 3.
4. OSPF picks the 3-hop fibre path.
5. Final answer: RIP -> satellite (fewer hops); OSPF -> fibre (cost 3 versus 1563) - the metric is the whole story (the cost arithmetic is plain division).

**GATE-level points:** what the exam does with this topic.

- Identity items: match protocol to algorithm, transport, metric, update interval.
- Metric items: hop count versus cost - pick by the protocol named.
- Architecture items: interior vs exterior; areas; AS paths as loop control.

**Common mistakes:** avoid these and half the wrong options die.

- Giving RIP TCP or BGP UDP - the transports are RIP/UDP, OSPF/IP, BGP/TCP, as fixed pairs.
- Believing BGP optimises shortest path - it optimises POLICY.
- Reversing OSPF's cost direction - higher bandwidth, LOWER cost.
- Attributing split horizon to OSPF - OSPF needs no cures; the map sees the truth.

> **Quick revision:** *RIP: DV, UDP 520, hops, 30 s, 15 max, split horizon + poison reverse. OSPF: link state over IP, Dijkstra, cost = ref/bw (faster = cheaper), areas + backbone 0. BGP: path vector, TCP 179, AS paths visible, policy over distance, between ASes.*

## Section 6.5 - Hierarchy, Defaults and the Big Picture

Six nodes fit on one map; the planet does not. Routing scales by hierarchy - default routes, aggregation and the interior/exterior split - and the chapter closes with how the pieces interlock.

**What it means:** at the edge, hosts install one default route (0.0.0.0/0) toward their gateway; inside an organisation, OSPF areas bound the flooding and Dijkstra work; at the border, the AS summarises its prefixes (Chapter 5's aggregation) into a few BGP advertisements; between ASes, BGP's path vectors pick the contracted route. A lookup at any router is therefore: longest prefix match locally, default route as the catch-all, and the AS paths carrying the traffic to the right organisation.

**Why it is needed:** "what does a host send to when it has no better route" (the default gateway) and "why does the internet not run one protocol" (scale + policy) are the two standing conceptual items - both answered by this hierarchy in one breath.

**How it works:** (1) Host-level: a home laptop's table is usually three lines - its own /24, the loopback, and the default via the home router; every destination beyond the LAN rides the default. (2) The default route's arithmetic: prefix length 0 matches everything and loses to every specific prefix (Chapter 5's rule - the hierarchy's first floor). (3) AS-level: an ISP with 200 customers aggregates them into a handful of /22s before advertising upstream - Chapter 5's aggregation is literally what keeps the global table at ~10^5 lines instead of ~10^8. (4) The three-layer lookup: longest prefix first, aggregation bounding the table, BGP choosing between ASes by path and policy.

**The hierarchy card:**

```text
THE EDGE
  host routing table:
    local /24 -> iface 0
    loopback
    0.0.0.0/0 -> home
      gateway
  everything else: DEFAULT

THE ORGANISATION
  OSPF areas bound floods:
    intra-area: 1 Dijkstra
    inter-area: via backbone
      (area 0)
  route aggregation at
    the borders (Chapter
    5 arithmetic)

THE GLOBE
  each AS advertises its
    aggregates via BGP
  paths = AS sequences:
    loops visible
  selection = policy

WHY IT SCALES
  defaults hide leaves;
  areas hide links;
  aggregation hides
  prefixes; AS paths hide
  interiors.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Default route (0.0.0.0/0)** | The catch-all every host owns; matches all, loses to all specifics. |
| **Intra- / inter-area routing** | OSPF's local Dijkstra / backbone-mediated routing between areas. |
| **Aggregation at the border** | Advertising one covering prefix for many internal ones. |

**Simple example:** logic first - when a question shows a small host table with a 0/0 entry, the answer is "default gateway" for anything not on the LAN.

**The edge drill:**

```text
"host table: 10.0.0.0/24
 if0; 0.0.0.0/0 ->
 10.0.0.1. Where does
 8.8.8.8 go?"
  -> longest match = 0/0
  -> gateway 10.0.0.1

"and 10.0.0.55?"
  -> matches the local
  /24 -> interface 0,
  no gateway

  host tables are THREE
  lines; the default
  carries the internet.
```

- The default route is the hierarchy's compression at the bottom; aggregation is the same compression in the middle; AS paths at the top.
- The three-layer view is why a traceroute shows: one or two local hops (your organisation), then AS-boundary routers (large hops), then the destination's AS - the chapter's picture printed on real traffic.
- Scale items: interior protocols are optimised for fast adaptation inside one administration; exterior for stability and policy - the exam's "why two families" answered.

**Solved example - the three-line host:** worked slowly, step by step.

1. Question: a host holds: 192.168.1.0/24 via eth0, 127.0.0.0/8 via lo, 0.0.0.0/0 via 192.168.1.1. Classify destinations 192.168.1.20, 127.0.0.1 and 172.217.4.46.
2. 192.168.1.20 matches the /24 -> delivered on eth0 (ARP for the MAC).
3. 127.0.0.1 matches loopback -> never leaves the machine.
4. 172.217.4.46 matches only 0.0.0.0/0 -> gateway 192.168.1.1.
5. Final answer: eth0 direct; loopback; default gateway - three matches, three different behaviours, one longest-prefix pass.

**GATE-level points:** what the exam does with this topic.

- Default-route items: which entry carries the destination; why 0/0 loses to every specific prefix.
- Architecture items: why hierarchy (scale), what areas bound (flooding and computation), what BGP adds (policy and AS loops).
- Trace items: reading a small host table (the three-line drill above).

**Common mistakes:** avoid these and half the wrong options die.

- Treating the default route as a high-priority catch-all - it is the LOWEST-priority match.
- Believing one routing protocol could run the planet - scale and policy both forbid it.
- Forgetting that aggregation, areas and defaults are all the SAME compression idea at different layers.

> **Quick revision:** *Hierarchy: hosts default to the gateway (0/0 loses to every specific); OSPF areas bound floods around backbone 0; ASes aggregate prefixes (Chapter 5) and speak BGP with visible AS paths; policy picks inter-AS routes. Defaults hide leaves, areas hide links, aggregates hide prefixes.*

## Chapter 6 Summary and Revision

### Important definitions

| Term | Meaning |
| --- | --- |
| Link state / LSP / flooding | Whole-map knowledge: every router floods its links; maps are identical. |
| Dijkstra (link state's engine) | Settle smallest tentative, relax, never resettle - correct for non-negative weights. |
| Distance vector / Bellman-Ford | Neighbourly distances: d_me(x) = min(cost + d_n(x)), iterated to convergence. |
| Count to infinity | Looping stale routes after a link dies; stopped by infinity = 16 (RIP). |
| Split horizon / poison reverse | Silence the route backward / advertise 16 backward - the DV cures. |
| RIP / OSPF / BGP | DV over UDP 520, hops, 30 s / link state, cost, areas / path vector, TCP 179, policy, AS paths. |

### Important formulas and rules

| Rule | Use |
| --- | --- |
| Dijkstra: settle smallest, relax edges from it | Standing graph: [0,2,3,5,8,9], order 1-2-3-4-5-6, next hops all node 2. |
| DV relaxation d = min(link + neighbour d), snapshots | Five-round trace: [2,5] -> [2,3,7,11] -> [2,3,5,9,12] -> [2,3,5,8,10] -> [2,3,5,8,9]. |
| RIP infinity 16; 15-hop diameter | Count-to-infinity walk: 3,3,5,5,...,16 at round 15. |
| OSPF cost = ref/bw | 64 kbps satellite: 1562; 1 Gbps fibre: 1. |

### Important concepts

- Link state: global map, local Dijkstra, immune to count-to-infinity; DV: local gossip, global convergence, stale-value ripples.
- Snapshot semantics explain every DV wobble; good news travels one edge per round.
- Vectors hide paths, hence loops; cures cut the reverse-acceptance; 16 prices the patience.
- The three protocols are algorithm identities: RIP/DV-UDP-hops, OSPF/LS-IP-cost-areas, BGP/PV-TCP-policy.
- Hierarchy is compression: defaults, areas, aggregation, AS paths - one idea, four floors.

### Common mistakes

- Resettling settled nodes; reading predecessors as next hops; running Dijkstra on negative edges.
- Using fresh values in synchronous DV rounds; expecting one-round convergence.
- Counting +1 per round in count-to-infinity (it is +loop length per loop traversal).
- Protocol transport slips (RIP/UDP, OSPF/IP, BGP/TCP); reversed OSPF cost direction; BGP "shortest path".

### GATE examination notes

- Bankable items: one Dijkstra trace (distances or order), one DV round table, the count-to-infinity first rounds (3, 3, 5, 5) and the 16 endpoint, the RIP/OSPF/BGP identity row.
- All standing-graph numbers (distances, rounds, walk) are checker-verified.
- The metric contrast (hops versus ref/bw) is the standard "which path" item - compute both protocols' answers.

### Ten practice questions (mixed difficulty)

**Q1.** (E) In Dijkstra's algorithm, a node whose shortest distance is finalised is called:

- (A) tentative
- (B) settled
- (C) relaxed
- (D) flooded

**Q2.** (E) The distance-vector protocol's per-destination update rule is:

- (A) d_me(x) = min over neighbours n of (link(me,n) + d_n(x))
- (B) d_me(x) = the neighbour with the largest link cost
- (C) d_me(x) = the first route learned
- (D) d_me(x) = link(me, x) always

**Q3.** (E) RIP declares a destination unreachable at distance:

- (A) 15
- (B) 16
- (C) 255
- (D) 32

**Q4.** (M) In the standing graph (edges 1-2:2, 1-3:5, 2-3:1, 2-4:6, 3-4:2, 3-5:6, 4-5:3, 4-6:5, 5-6:1), Dijkstra from node 1 settles the nodes in the order:

- (A) 1, 2, 3, 4, 5, 6
- (B) 1, 3, 2, 4, 5, 6
- (C) 1, 2, 4, 3, 5, 6
- (D) 1, 2, 3, 5, 4, 6

**Q5.** (M) In the same graph, the shortest distance from 1 to 6 is:

- (A) 8
- (B) 9
- (C) 10
- (D) 12

**Q6.** (M) The DV cure that advertises a route back on its arrival interface as infinity is:

- (A) split horizon
- (B) poison reverse
- (C) count to infinity
- (D) reliable flooding

**Q7.** (M) OSPF computes link cost as:

- (A) hop count
- (B) reference bandwidth divided by link bandwidth
- (C) link bandwidth divided by reference bandwidth
- (D) queue length

**Q8.** (H) In the count-to-infinity anchor (line A-B-C-D, cost 1 each, converged; then link A-B dies), B's advertised distance to A over the first FOUR synchronous rounds is:

- (A) 3, 4, 5, 6
- (B) 3, 3, 5, 5
- (C) 2, 3, 3, 5
- (D) 16, 16, 16, 16

**Q9.** (H) A router must choose between a 2-hop path (one 64 kbps link, OSPF reference 100 Mbps) and a 3-hop fibre path (1 Gbps). OSPF picks:

- (A) the 2-hop path, cost about 1563
- (B) the 3-hop path, cost 3
- (C) the 2-hop path, cost 2
- (D) either - OSPF uses hop count

**Q10.** (H) Which statement about BGP is FALSE?

- (A) it runs over TCP on port 179
- (B) its advertisements carry AS paths, making loops visible
- (C) it always selects the path with the fewest AS hops
- (D) it operates between autonomous systems

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | Settled nodes are final (non-negative weights) - the greedy invariant. |
| 2 | **A** | Bellman-Ford relaxation: minimum over neighbours of link cost plus neighbour's distance. |
| 3 | **B** | 16 is unreachable; 15 is the last usable distance (and the diameter limit). |
| 4 | **A** | Distances settle 0, 2, 3, 5, 8, 9 - exactly the order 1-2-3-4-5-6 (checker-verified). |
| 5 | **B** | Path 1-2-3-4-5-6 costs 2+1+2+3+1 = 9. |
| 6 | **B** | Poison reverse sends 16 back; split horizon sends nothing. |
| 7 | **B** | Cost = ref/bw: 100/1000 = 1 for gigabit - faster links get LOWER costs. |
| 8 | **B** | The snapshot walk: 3 (stale 2+1), 3, then 5, 5 - +2 per two rounds (checker-verified). |
| 9 | **B** | Satellite link cost = 100/0.064 = 1562; fibre path = 1+1+1 = 3 - OSPF takes fibre. |
| 10 | **C** | BGP selects by POLICY, not fewest hops - path length is one input, never the rule. |

</details>
