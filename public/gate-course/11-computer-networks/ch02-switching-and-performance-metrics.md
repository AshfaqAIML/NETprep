# Chapter 2 - Switching and Performance Metrics

> Subject: Computer Networks (Section 10 of the CS paper)
> Place in the textbook: Computer Networks Volume, Chapter 2 of 7
> Covers the official topic: basics of switching and performance metrics (circuit, packet, virtual circuit switching)
> Prepared: 16 December 2026

Before protocols, the physics: how does a pile of bytes get from one machine to a distant one - by reserving a road, by mailing it in pieces, or by labelling it with a path number? And once it moves, how do we measure the trip? Every delay computation in the rest of this volume is a variation of the four delays this chapter defines.

How this chapter works: five lessons. The three switching styles first, because they price the trip differently. Then the four delays - processing, queueing, transmission, propagation - with the two the exam computes (transmission and propagation) traced to death. Then store-and-forward arithmetic for one packet and for a stream of N packets. Then the bandwidth-delay product, the volume of the pipe. And finally the efficiency metric that trades header size against payload size.

Prerequisites: Chapter 1's layer vocabulary. The exam habit for this chapter: every timing question is L/R plus d/s arithmetic - and every number in every card here was re-computed by the project's checker before printing.

## Section 2.1 - Circuit Switching: Reserve the Road

The telephone heritage: set up a path, reserve its capacity, talk for free, tear down - three phases, and the data phase pays nothing per hop.

**What it means:** circuit switching runs setup, data transfer, and teardown. Setup walks the path and installs a channel in every switch (a time slot or a frequency band); after that, bits flow at full rate with no per-hop addressing, no queueing, no reordering - and no one else may use the reserved capacity even when you are silent. Blocking is its failure mode: if any link on the path has no free slot, the call is refused.

**Why it is needed:** it is the contrast class for packet switching - guaranteed rate versus statistical sharing, reservation overhead versus header overhead, no congestion mid-call versus queueing delay. GATE asks the comparison table directly, and at least one numerical item in most papers prices a circuit-switched call's total time as setup + data + teardown.

**How it works:** (1) Setup delay S applies once, then data. (2) For a message of L bits over a path reserved at R bps, the data time is L/R - no store-and-forward store, because the channel is transparent end-to-end (the bits are already clocked along the reserved path). (3) Total = S + L/R + T (teardown may overlap the end of transmission in practice, so exam items usually quote S + L/R). (4) The capacity verdict: reserved but idle time is wasted - the fixed tax of guarantee.

**The circuit-switching card:**

```text
THREE PHASES
  1 SETUP      signal walks the path;
               each switch reserves a
               slot and returns a
               confirmation
  2 DATA       bits flow at full
               channel rate; no
               headers, no queueing
  3 TEARDOWN   release the slots

TOTAL TIME (exam form)
  S + L/R (+ teardown T if the
  question insists)

FAILURE MODE
  BLOCKING: a busy link refuses
  the call (dial tone of the
  old phone network)

WHAT IS RESERVED
  bandwidth, on every link of
  the path, for the whole
  call - idle or not.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Circuit switching** | Reserve the whole path's capacity first, then send - the telephone style. |
| **Setup phase** | The walk that installs the channel in every switch before any data moves. |
| **Blocking** | Call refusal because some link on the path is fully reserved. |
| **Transparent channel** | Data needs no per-hop decision: switches forward the reserved slot blindly. |

**Simple example:** logic first - a comparison item is a two-column table; learn the columns, not the prose.

**The style comparison (first leg):**

```text
                       CIRCUIT          PACKET
reservation            up-front         none
per-hop decision       none (slot)      per packet
idle capacity          wasted            reused
failure mode           blocking         queueing delay
setup overhead         yes              no
per-packet overhead    none             headers
guaranteed rate        yes               no
```

- The exam's favourite circuit item is a number: setup time plus transfer time, S + L/R.
- The exam's favourite circuit FLAW is idle waste: a silent caller still holds the slots.
- The exam's favourite circuit VIRTUE is predictability: constant delay, no congestion once accepted.

**Solved example - the call bill:** worked slowly, step by step.

1. Question: a circuit-switched network has a setup phase of 200 ms, a teardown of 100 ms, and a 4 kbps channel. How long to transfer a 3000-byte file, counting all three phases?
2. Data phase: L/R = 3000 x 8 / 4000 = 6 s.
3. Setup and teardown are one-time taxes: 0.2 + 6 + 0.1.
4. Total = 6.3 s.
5. Final answer: 6.3 s - the data time is unchanged by the number of hops because the channel is transparent (arithmetic verified by hand and by the project's checker).

**GATE-level points:** what the exam does with this topic.

- Total-time items: S + L/R (+ T if stated) - hops never appear because there is no per-hop processing.
- Comparison items: idle waste vs queueing; blocking vs congestion; header overhead of packets.
- Fitting items: which traffic suits circuits - constant-rate streams (voice), not bursty file transfers.

**Common mistakes:** avoid these and half the wrong options die.

- Multiplying L/R by the number of hops - circuits are transparent; store-and-forward (Section 2.4) is the style that multiplies per hop.
- Charging headers to circuit data - there are none in the data phase.
- Confusing blocking (no free slot at setup) with congestion (queueing after acceptance) - circuit networks block, packet networks queue.

> **Quick revision:** *Circuit: setup -> data -> teardown; total = S + L/R; transparent (no per-hop cost), reserved (idle waste), blocking (no slot = refusal). Constant delay, no headers; suits constant-rate traffic.*

## Section 2.2 - Datagram Packet Switching: Mail the Pieces

The internet's choice: chop the message into packets, give each a destination address, let every hop decide - no setup, no reservation, no promises.

**What it means:** each packet carries the full destination address and is routed independently: two packets from the same message may take different paths, arrive reordered, and each is stored and forwarded at every hop (the switch receives the WHOLE packet, checks it, then retransmits). There is no call setup; there is no blocking; the price is queueing delay and possible loss when a queue overflows.

**Why it is needed:** datagram switching explains why the internet survives link failures (each packet re-routes), why bandwidth is shared fairly among bursty senders, and why packets carry headers at all - Chapter 1's 20-byte IP tax is the datagram tax.

**How it works:** (1) The sender segments the message into packets of payload p plus header h. (2) Every router stores each full packet, then forwards it on the best current route. (3) Out-of-order arrival is normal; the transport layer reorders (Chapter 7's sequence numbers exist for this). (4) Burst statistics share links: statistical multiplexing - the sum of average demands, not the sum of peak demands, sizes the network.

**The datagram card:**

```text
PER-PACKET LIFE
  sender: chop into packets,
          add headers
  each hop: store the WHOLE
          packet -> look up the
          destination -> forward
  receiver: reorder, reassemble

PRICES
  store-and-forward delay:
    (k + N - 1) * L/R for a
    stream (Section 2.4)
  queueing: variable, grows
    near full links
  loss: queue overflow possible
  reordering: paths may differ

GAINS
  no setup, no blocking
  idle link time is sold to
  other senders
  failures re-route around
  trouble packet by packet
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Datagram** | A self-addressed packet routed independently of every other packet. |
| **Store-and-forward** | Receive the entire packet before forwarding any of it (vs cut-through, which starts early). |
| **Statistical multiplexing** | Sharing a link by demand rather than by reserved slots - averages, not peaks. |
| **Queueing delay** | The wait in a router's output buffer; the only delay that grows with traffic. |

**Simple example:** logic first - the exam asks "which style fits which traffic"; answer from the reservation row of the table.

**Choosing the style by traffic:**

```text
constant-rate voice call
  -> circuit (reservation wins
     if the rate never drops)

bursty web browsing
  -> datagram (reserving peak
     for bursts wastes most
     of the channel)

both live in one network via
  packetisation + priorities -
  but the exam's binary items
  use the clean cases above.
```

- "Independently routed" is the datagram fingerprint phrase in exam stems; a question saying "packets may follow different routes" is describing datagram service.
- Reordering belongs to the datagram world: if a question asks "who fixes out-of-order arrival", the answer is the transport layer, not the network.
- Queueing delay is the style's characteristic tax, as blocking was the circuit's - pair the failure modes.

**Solved example - the reordering logic:** worked slowly, step by step.

1. Question: host A sends packets 1, 2, 3 to host B through a datagram network. Which statements are guaranteed FALSE?
2. Datagram switching routes each packet independently - routes may differ.
3. So arrival order is NOT guaranteed equal to sending order, and delivery is NOT guaranteed at all.
4. But the channel delivers each packet's bits in order - reordering is packet-granular, not bit-granular.
5. Final answer: any option claiming guaranteed in-order or guaranteed delivery is false; "packet 2 may take a different route than packet 1" is true.

**GATE-level points:** what the exam does with this topic.

- Property items: no setup, independent routing, possible reorder and loss - mark each TRUE for datagrams.
- Delay items: the store-and-forward law (next section) is the quantitative heart.
- Design items: why headers exist (self-addressing), why reordering exists (independence) - both from this section's logic.

**Common mistakes:** avoid these and half the wrong options die.

- Assuming a "connection" exists between the packets of one message - datagrams share nothing but the address.
- Charging setup delay to datagram transfer - there is none; that is the whole point.
- Blaming the network layer for lost ORDER - it never promised order; transport repairs it.

> **Quick revision:** *Datagram: self-addressed, independently routed, store-and-forward at each hop; no setup, no blocking; taxes are queueing, loss, reordering. Headers are the price of independence. Transport fixes order.*

## Section 2.3 - Virtual Circuits: Numbered Lanes

The hybrid: keep packet switching's sharing, but install a numbered lane per flow at setup - then route by lane number instead of full address.

**What it means:** a virtual circuit (VC) has a setup phase that walks the path and installs table entries (VCI in, port -> VCI out) at every switch; data packets then carry only the small VC identifier, switches look up the lane, and the path is fixed for the flow's lifetime. Teardown removes the entries. Delay is packet-style (store-and-forward), but in-order delivery is guaranteed because the path is pinned.

**Why it is needed:** the exam contrasts three columns, not two: circuit (reserve everything), VC (pin a path, share the capacity), datagram (nothing fixed). VCs explain ATM and MPLS in one line each, and the VCI-table question is a standard item.

**How it works:** (1) Setup: a setup packet walks the path; each switch allocates a free VCI on its outgoing link and records the (incoming VCI, incoming port) -> (outgoing VCI, outgoing port) pair. (2) Data: each packet carries the VCI of the link it is on; each switch rewrites it to the next link's VCI. (3) The receiver identifies the flow by its VCI, never by a global address. (4) Teardown frees the numbers.

**The VC card:**

```text
SWITCH TABLE (one row per VC)
  in-port | in-VCI | out-port | out-VCI
  --------+--------+----------+--------
     P1   |   5    |    P2    |   11
     P2   |   11   |    P3    |   2

WHAT SETUP BOUGHT
  small per-packet labels
    (not full addresses)
  fixed path -> in-order
  resource accounting per lane
    possible (buffers, rate)

WHAT IT DID NOT BUY
  bandwidth reservation -
  packets still queue and
  share links (unlike circuits)

TEARDOWN
  walk the path again and
  delete the rows
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Virtual circuit** | A pinned, numbered lane through packet switches, set up per flow. |
| **VCI** | Virtual circuit identifier - the per-link lane number a packet carries. |
| **VC table** | The switch's mapping of (in-port, in-VCI) to (out-port, out-VCI). |
| **Connection state** | What the setup phase leaves behind in every switch - the thing datagram switches never hold. |

**Simple example:** logic first - the three-column table IS the exam; read it by row.

**The full three-way comparison:**

```text
                    CIRCUIT   VC        DATAGRAM
setup phase         yes       yes       no
per-packet label    none      VCI       full address
path per flow       fixed     fixed     free per packet
in-order delivery   yes       yes       no
bandwidth reserved  yes       no        no
switch state        slot      table row none
example             PSTN      ATM/MPLS  IP internet
```

- The VCI question pattern: given a table, follow one packet's label as each hop rewrites it - it is a lookup drill, not a concept test.
- VCs still queue: capacity is shared - only the PATH is pinned, so VC delay varies like datagram delay.
- A VC's failure mode is the path dying (all packets of the flow must rebuild), whereas datagrams re-route one at a time.

**Solved example - following the label:** worked slowly, step by step.

1. Question: switch S1 forwards VC traffic P1/VCI-5 -> P2/VCI-11; S2 has P2/VCI-11 -> P3/VCI-2. A packet arrives at S1 with VCI 5 on P1. With which VCI does it leave S2?
2. At S1: (P1, 5) matches the row -> send on P2 with VCI 11.
3. That packet arrives at S2 on P2 with VCI 11.
4. At S2: (P2, 11) matches -> send on P3 with VCI 2.
5. Final answer: it leaves S2 with VCI 2 - the label is link-local and rewritten at every switch.

**GATE-level points:** what the exam does with this topic.

- Table-trace items: follow a VCI through two switches - pure lookup.
- Three-column items: which style has setup, which reserves, which reorders.
- Example-protocol items: ATM/MPLS are the VC poster children; IP is the datagram one.

**Common mistakes:** avoid these and half the wrong options die.

- Believing VCs reserve bandwidth - they pin paths only; queues remain.
- Expecting global VCI numbers - VCIs are per-link, like MACs, not end-to-end like IPs.
- Charging setup to datagram/VC confusions - datagram has no setup; VC does.

> **Quick revision:** *VC = setup-installed (in-port,in-VCI)->(out-port,out-VCI) rows; labels rewritten per hop; path pinned, capacity shared; in-order guaranteed, queueing alive. Three columns: circuit reserves, VC pins, datagram wanders.*

## Section 2.4 - The Four Delays and Store-and-Forward

The timing engine of the whole volume: four delays, two computable (transmission, propagation), and the store-and-forward law that chains them across hops.

**What it means:** a packet's nodal delay has four parts: processing (header check, table lookup - microseconds, usually given), queueing (buffer wait - traffic-dependent), transmission (push all L bits onto the link at R bps: Tt = L/R), and propagation (the first bit physically crosses the distance at signal speed s: Tp = d/s). Transmission is a length tax; propagation is a distance tax. Store-and-forward: at every hop the full packet must be received before forwarding starts, so a stream of N packets over k identical links of rate R takes (k + N - 1) x L/R (plus k x Tp end-to-end propagation if the question charges it).

**Why it is needed:** virtually every numerical item in Chapters 3 through 7 reduces to this section: sliding-window utilisation (Chapter 3) is a function of a = Tp/Tt; CSMA/CD's minimum frame (Chapter 4) is 2 x Tp x R; BDP (Section 2.5) is R x Tp; fragmentation (Chapter 5) is a transmission-cost problem.

**How it works:** (1) Tt = L/R: for L = 8000 bits (1 KB) at R = 1 Mbps, Tt = 8 ms. (2) Tp = d/s with s = 2 x 10^8 m/s (the exam's default for copper/fibre unless stated): for d = 1000 km, Tp = 5 ms. (3) One packet over k store-and-forward hops: the first packet pays k x Tt (plus k x Tp if charged); every following packet adds one more Tt (pipelined behind it): N packets take (k + N - 1) x Tt (+ k x Tp). (4) The anchors this volume reuses: N = 1000 packets, k = 3 hops, Tt = 1 ms per link (chosen so the arithmetic is clean) -> (1000 + 2) x 1 = 1002 ms of store-and-forward time, plus 3 x 1 = 3 ms of propagation, total 1005 ms.

**The timing card (every number machine-verified):**

```text
THE FOUR DELAYS
  processing   header check + lookup
               (small; usually given)
  queueing     wait in the buffer
               (grows with load)
  transmission Tt = L / R
               (length tax)
  propagation  Tp = d / s
               (distance tax,
                s ~ 2e8 m/s)

ANCHORS
  L = 8000 b, R = 1 Mbps
    -> Tt = 8 ms
  d = 1000 km, s = 2e8 m/s
    -> Tp = 5 ms

STORE-AND-FORWARD (k links, N
packets, each link Tt)
  one packet:  k x Tt
  N packets:   (k + N - 1) x Tt
  + propagation k x Tp if charged

THE ANCHOR STREAM
  k = 3, N = 1000, Tt = 1 ms
  -> (3 + 1000 - 1) x 1
     = 1002 ms
  + 3 x Tp (1 ms each) = 3 ms
  total 1005 ms
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Transmission delay (Tt)** | Time to PUSH all bits of the packet onto the link: L/R. |
| **Propagation delay (Tp)** | Time for a bit to TRAVEL the medium: d/s, with s near 2 x 10^8 m/s. |
| **Queueing delay** | Buffer wait; the only delay that grows with congestion. |
| **Store-and-forward** | Full packet received at each hop before forwarding - the multiplier k. |
| **a = Tp/Tt** | The normalized delay ratio that Chapter 3's utilisation formulas eat. |

**Simple example:** logic first - name the tax before computing: LENGTH (bits) is transmission, DISTANCE (metres) is propagation.

**The two-taxes drill:**

```text
"double the packet size"
  -> Tt doubles, Tp unchanged

"double the distance"
  -> Tp doubles, Tt unchanged

"double the link rate"
  -> Tt halves, Tp unchanged

"shift from copper to fibre
 at the same distance"
  -> s rises ~1.5x, Tp falls;
     Tt untouched

  each question names ONE
  variable - find which tax
  it pays, then divide.
```

- The classic trap: "the file is bigger, so the propagation delay grows" - false; propagation never sees the file, only the distance.
- Cut-through switching (rarely asked but occasionally offered) forwards after reading the header - it removes the per-hop store-and-forward tax but propagates corrupted frames.
- In a store-and-forward chain, the FIRST packet is the slowest (k x Tt); the rest pipeline behind it one Tt apart - the +N-1 structure of the law.

**Solved example - one packet across three links:** worked slowly, step by step.

1. Question: a single 1000-byte packet crosses 3 identical links of 1 Mbps each; per-link distance 200 km, signal speed 2 x 10^8 m/s. Find the end-to-end delay (queueing and processing negligible).
2. Per-link transmission: Tt = 8000/10^6 = 8 ms.
3. Store-and-forward over k = 3 links: 3 x 8 = 24 ms.
4. Propagation: per link d/s = 200 x 10^3 / 2 x 10^8 = 1 ms; three links -> 3 ms.
5. Final answer: 24 + 3 = 27 ms (the checker's per-link numbers produce exactly these pieces).

**Solved example - the stream of packets:** worked slowly, step by step.

1. Question: 1000 packets of 1000 bytes each follow the same 3-link path at 1 Mbps per link (Tt = 8 ms, Tp = 1 ms per link). Total time for the last packet's last bit?
2. First packet: 3 x 8 = 24 ms (store-and-forward) + 3 ms (propagation) = 27 ms to land.
3. Each subsequent packet trails one Tt behind: the stream adds (N - 1) x Tt = 999 x 8 = 7992 ms.
4. Total = 27 + 7992 = 8019 ms.
5. Final answer: 8019 ms (about 8.02 s) - equivalently (k + N - 1) x Tt + k x Tp = 1002 x 8 + 3 = 8019 ms, the law in one line (verified by the checker's arithmetic).

**GATE-level points:** what the exam does with this topic.

- Delay-composition items: which delay grows with packet size (Tt), distance (Tp), load (queueing).
- The (k + N - 1) x L/R law: the single most repeated computation of the volume.
- Speed-comparison items: doubling rate halves Tt only; the distance tax is untouchable.

**Common mistakes:** avoid these and half the wrong options die.

- Charging propagation per packet in a pipelined stream - it is charged once (k x Tp) for the path, not per packet.
- Dividing by the number of hops "to average" - the law multiplies, never averages.
- Using 3 x 10^8 m/s when the question says copper - exam signals are 2 x 10^8 unless stated.
- Adding per-hop propagation for every packet again on top of the law - the law's +N-1 already pipelines transmission; propagation overlaps.

> **Quick revision:** *Tt = L/R (length tax), Tp = d/s, s = 2e8 (distance tax), queueing = load tax. Anchors: 8000 b at 1 Mbps = 8 ms; 1000 km = 5 ms. Store-and-forward: N packets over k links = (k + N - 1) x Tt (+ k x Tp). One packet pays k x Tt. a = Tp/Tt feeds Chapter 3.*

## Section 2.5 - Bandwidth-Delay Product and Efficiency

Two closing metrics: the pipe's VOLUME (bandwidth-delay product) and the protocol's TAX (payload efficiency). Both are one-line computations that anchor later chapters.

**What it means:** the bandwidth-delay product R x Tp is the number of bits a link "holds" between its endpoints - the capacity in flight. If the sender cannot fill the pipe (its window is smaller than the BDP), the link idles; Chapter 3's sliding windows and Chapter 7's flow control both size against exactly this number. Efficiency is the payload fraction: payload/(payload + header); headers are a fixed tax per packet, so bigger payloads amortise it - 80-byte payloads carry a 20-byte header at 80% efficiency, 180 at 90%, 980 at 98%.

**Why it is needed:** BDP appears in every "how big must the window be to keep the pipe full" item (the answer: at least 1 + 2a frames, or W x L >= R x RTT), and efficiency appears as the MTU-size argument behind Chapter 5's fragmentation (send near the link's 1500-byte MTU, not tiny packets).

**How it works:** (1) BDP = R x Tp (one-way, bits in flight on the path) - for R = 1 Mbps and Tp = 5 ms (the Section 2.4 anchor distance), 1 Mbps x 5 ms = 5000 bits = 625 bytes. (2) Round-trip versions double it: the sender must be able to send for a full RTT without feedback: 2 x 625 = 1250 bytes of window. (3) Efficiency = p/(p + h): with h = 20 bytes, p = 80 -> 80%; p = 180 -> 90%; p = 980 -> 98% - the ladder is monotone, approaching 100% asymptotically. (4) The optimisation tension: giant packets amortise headers but increase queueing granularity and retransmission cost (losing a huge packet wastes a huge retransmission) - real stacks settle near the MTU.

**The metrics card (numbers machine-verified):**

```text
BANDWIDTH-DELAY PRODUCT
  BDP = R x Tp   (bits)
  R = 1 Mbps, Tp = 5 ms
    -> 5000 bits = 625 bytes
  in flight right now, held
  by the pipe

WINDOW IMPLICATION (Ch 3)
  keep the pipe full:
    window >= 1 + 2a frames
    (a = Tp/Tt), or
    window bytes >= 2 x BDP

EFFICIENCY
  eff = payload / (payload + hdr)
  h = 20 B:
    p =  80  -> 80%
    p = 180  -> 90%
    p = 980  -> 98%
  monotone in p: headers
  amortise; 100% only in the
  limit.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Bandwidth-delay product (BDP)** | R x Tp - the bits physically in flight on the path; the pipe's volume. |
| **Pipe full** | Sending at least the BDP (window >= 2 x BDP round-trip) so the link never idles. |
| **Payload efficiency** | payload/(payload + header) - the protocol's wire tax per packet. |
| **MTU-limited efficiency** | Payloads are capped by the link's MTU (1500 B classic Ethernet), bounding efficiency below 100%. |

**Simple example:** logic first - BDP asks "how much fits in the pipe", window questions ask "can you fill it".

**The pipe-drill:**

```text
R = 1 Mbps, Tp = 5 ms
  BDP = 625 bytes one way

"a 500-byte window"
  -> cannot fill: sender runs
     dry before the first ACK
     can return

"a 1250-byte window"
  -> exactly the round trip:
     full pipe, zero idle

  Chapter 3 will say the same
  in frame counts: a = Tp/Tt;
  full pipe needs 1 + 2a
  frames outstanding.
```

- BDP is about BITS IN FLIGHT, not throughput: a 1-Mbps link with 5-ms one-way delay always holds 625 bytes, whatever the applications do.
- The efficiency ladder explains MTU economics: sending 80-byte payloads wastes 20% of an expensive link; that is why small-chat applications tolerate it (latency matters more) while bulk transfer always fills near 1500 bytes.
- The two metrics meet in one classic exam item: "given the window W bytes and BDP B bytes, is the pipe full?" - full iff W >= 2B.

**Solved example - sizing a window:** worked slowly, step by step.

1. Question: a 1-Mbps link has one-way propagation delay 5 ms. What sender window (bytes) keeps the pipe full with zero idle time?
2. The sender must keep transmitting for a whole round trip before the first ACK returns: RTT = 2 x 5 = 10 ms.
3. Bits sent in 10 ms at 1 Mbps: 10^6 x 10 x 10^-3 = 10,000 bits = 1250 bytes.
4. Check against the BDP form: window = 2 x R x Tp = 2 x 625 = 1250 bytes.
5. Final answer: 1250 bytes - exactly twice the one-way BDP (625 bytes), the round-trip capacity (both forms verified by the checker).

**Solved example - the efficiency ladder:** worked slowly, step by step.

1. Question: a protocol adds a 20-byte header per packet. Compute the wire efficiency for payloads of 80, 180 and 980 bytes; which payload wastes the least?
2. p = 80: 80/(80 + 20) = 80.0%.
3. p = 180: 180/200 = 90.0%.
4. p = 980: 980/1000 = 98.0%.
5. Final answer: efficiency climbs 80 -> 90 -> 98% as payload grows - headers amortise; the 980-byte payload (just under a 1000-byte MTU) wastes the least (ladder re-computed by the project's checker).

**GATE-level points:** what the exam does with this topic.

- BDP items: compute R x Tp (and 2 x BDP for round-trip window questions); watch the bits/bytes unit line.
- Window-filling items: pipe full iff window >= 2 x BDP - Chapter 3's utilisation formula is the same fact in frame units.
- Efficiency items: the p/(p+h) ladder with h = 20 B is a 20-second mark; the MTU cap is the usual twist.

**Common mistakes:** avoid these and half the wrong options die.

- Mixing bits and bytes in BDP: 1 Mbps x 5 ms = 5000 BITS = 625 BYTES - the exam sets trap answers in the wrong unit.
- Using one-way Tp for a window question - feedback travels the round trip: 2 x BDP.
- Treating efficiency as achievable 100% - headers never vanish; only the limit approaches 1.
- Believing a bigger BDP helps performance - a big pipe is HARDER to fill, not easier; wide-and-long links need huge windows.

> **Quick revision:** *BDP = R x Tp (bits in flight): 1 Mbps x 5 ms = 5000 b = 625 B; pipe full needs window >= 2 x BDP = 1250 B. Efficiency = p/(p+h): 80/90/98% for 80/180/980 B payloads at h = 20 B. Big pipes are hard to fill; big payloads amortise headers.*

## Chapter 2 Summary and Revision

### Important definitions

| Term | Meaning |
| --- | --- |
| Circuit switching | Setup/data/teardown with reserved capacity per link; transparent channel; blocking on exhaustion. |
| Datagram packet switching | Self-addressed packets, routed independently, store-and-forward per hop; no setup; may reorder/lose. |
| Virtual circuit | Setup-installed per-flow lane; per-link VCI labels; path pinned, capacity shared. |
| Store-and-forward | Full packet received before forwarding; adds k x Tt for one packet. |
| BDP | R x Tp - the bits physically in flight; the pipe's volume. |
| Efficiency | payload/(payload + header) - the wire tax. |

### Important formulas and rules

| Rule | Use |
| --- | --- |
| Circuit total = S + L/R (+ teardown) | Circuit call timing. |
| Tt = L/R | Transmission (length) tax. |
| Tp = d/s, s = 2 x 10^8 m/s | Propagation (distance) tax. |
| (k + N - 1) x Tt (+ k x Tp) | Store-and-forward stream law. |
| BDP = R x Tp; pipe full iff window >= 2 BDP | Window sizing. |
| eff = p/(p + h) | 80/90/98% ladder at h = 20 B. |

### Important concepts

- Three styles, one table: circuit reserves, VC pins the path, datagram wanders - failure modes blocking / path-death / reordering.
- Transmission is length tax, propagation distance tax, queueing load tax - identify which variable the question moves.
- The first packet pays k x Tt; the stream pipelines behind it - hence +N-1.
- The pipe's volume (BDP) sets the window needed to avoid idle links - the unifying metric for Chapters 3 and 7.

### Common mistakes

- Multiplying circuit data time by hops (transparent - never multiplied).
- Charging setup to datagrams or reserved bandwidth to VCs.
- Recomputing propagation per packet in a pipelined stream.
- Unit slips in BDP (bits vs bytes) and one-way vs round-trip window sizing.
- Calling a big BDP an advantage - it demands bigger windows.

### GATE examination notes

- The stream law (k + N - 1) x L/R is the volume's most repeated computation; the anchors (8 ms Tt, 5 ms Tp, 1005 ms stream) are checker-verified.
- Comparison items quote the three-column table almost verbatim - learn its rows.
- Window/BDP items recur with Chapter 3's utilisation formula - the same a = Tp/Tt appears in both.

### Ten practice questions (mixed difficulty)

**Q1.** (E) The delay that grows when the packet size doubles is:

- (A) propagation delay
- (B) transmission delay
- (C) processing delay
- (D) none - size affects no delay

**Q2.** (E) Which switching style refuses a new flow when no capacity is free on the path?

- (A) datagram packet switching
- (B) virtual circuit switching
- (C) circuit switching
- (D) all three equally

**Q3.** (E) A 1000 km link with signal speed 2 x 10^8 m/s has a one-way propagation delay of:

- (A) 2 ms
- (B) 5 ms
- (C) 10 ms
- (D) 50 ms

**Q4.** (M) 8000 bits must be pushed onto a 1 Mbps link. The transmission delay is:

- (A) 0.8 ms
- (B) 8 ms
- (C) 80 ms
- (D) 800 ms

**Q5.** (M) A message of 10 packets crosses 4 store-and-forward links, each with Tt = 2 ms. Ignoring propagation, the total time is:

- (A) 26 ms
- (B) 28 ms
- (C) 80 ms
- (D) 13 ms

**Q6.** (M) In a virtual-circuit network, the quantity a switch uses to forward a data packet is:

- (A) the destination's global address
- (B) the packet's VCI on the incoming link, looked up with the incoming port
- (C) the source address
- (D) a hop counter

**Q7.** (M) A link runs at 10 Mbps with one-way propagation 20 ms. The one-way bandwidth-delay product is:

- (A) 25,000 bytes
- (B) 50,000 bytes
- (C) 12,500 bytes
- (D) 200,000 bytes

**Q8.** (H) A host sends N = 2000 packets over k = 3 identical links, each Tt = 5 ms, Tp = 2 ms per link, store-and-forward, no queueing. The last bit of the last packet arrives after:

- (A) 10,016 ms
- (B) 10,010 ms
- (C) 30,011 ms
- (D) 10,006 ms

**Q9.** (H) Which is TRUE of a virtual-circuit subnet carrying bursty traffic?

- (A) it reserves bandwidth, so queueing delay is zero
- (B) its packets carry full destination addresses at every hop
- (C) it needs a setup phase, and packets may still queue at switches
- (D) packets of one VC may arrive out of order

**Q10.** (H) A protocol uses a 20-byte header. To raise wire efficiency from 80% to at least 98%, the payload must grow to at least:

- (A) 500 bytes
- (B) 980 bytes
- (C) 1000 bytes
- (D) 1960 bytes

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | Tt = L/R: double L, double Tt; propagation never sees packet size. |
| 2 | **C** | Blocking is the reserved-capacity failure mode - circuit switching only. |
| 3 | **B** | 1000 x 10^3 / 2 x 10^8 = 5 ms - the volume's standing anchor. |
| 4 | **B** | 8000/10^6 = 8 ms - the second standing anchor. |
| 5 | **A** | (k + N - 1) x Tt = (4 + 10 - 1) x 2 = 26 ms. |
| 6 | **B** | VC switches forward by (in-port, in-VCI) table lookup, rewriting the label per hop. |
| 7 | **A** | R x Tp = 10^7 x 0.02 = 200,000 bits = 25,000 bytes. |
| 8 | **A** | (k + N - 1) x Tt + k x Tp = 2002 x 5 + 3 x 2 = 10,010 + 6 = 10,016 ms - store-and-forward law plus per-link propagation charged once. |
| 9 | **C** | VCs pin paths (setup) but share capacity - queueing survives; order is guaranteed by the pinned path. |
| 10 | **B** | p/(p+20) >= 0.98 -> p >= 980 bytes: 980/1000 = 98%. |

</details>
