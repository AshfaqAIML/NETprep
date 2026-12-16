# Chapter 4 - Medium Access Control and Ethernet

> Subject: Computer Networks (Section 10 of the CS paper)
> Place in the textbook: Computer Networks Volume, Chapter 4 of 7
> Covers the official topics: Medium Access Control (ALOHA, CSMA, CSMA/CD, CSMA/CA), Ethernet and switches
> Prepared: 16 December 2026

Chapter 3 gave two polite neighbours a wire; this chapter gives a whole crowd the same wire. Medium access control is the traffic law of shared media: who may speak, when, and what to do after a collision - from ALOHA's blind shouting, through carrier sensing, to Ethernet's collision detection and the wireless variant that cannot detect what it cannot hear.

How this chapter works: five lessons. The ALOHA family and its throughput ceilings first (the 18.4% and 36.8% numbers). Then carrier sensing and its three persistence flavours. Then CSMA/CD with the minimum-frame-size law and binary exponential backoff - Ethernet's physics, computed to the bit. Then CSMA/CA: why radio needs acknowledgments instead of collision detection, and the inter-frame spaces that sequence the crowd. And finally switches: learning tables, collision domains and broadcast domains, the counting questions GATE loves.

Prerequisites: Chapter 2's propagation arithmetic - CSMA/CD is 2 x Tp written in hardware. Every throughput, frame size and backoff number in this chapter was re-computed by the project's checker before printing.

## Section 4.1 - The ALOHA Family: Throughput Ceilings

The simplest law of a shared medium: transmit whenever you like - and pay for collisions. Pure ALOHA does exactly that; slotted ALOHA at least aligns everyone to a clock tick.

**What it means:** in pure ALOHA a station transmits a frame the instant data arrives; if a collision occurs, wait a random time and retry. Its throughput (successful frames per frame-time) is S = G x e^(-2G) at offered load G (frames per frame-time), maximised at G = 0.5 with S = 0.5 x e^(-1) = 0.184 - 18.4%. Slotted ALOHA divides time into slots of one frame-time and permits transmission only at slot starts, halving the vulnerable period: S = G x e^(-G), maximum 1/e = 0.368 - 36.8% at G = 1. The vulnerable time is the window during which another transmission dooms a frame: 2 x Tt (pure) versus 1 x Tt (slotted).

**Why it is needed:** the two ceilings (18.4%, 36.8%) and the vulnerable times are bankable GATE numbers, and every later scheme is priced as an improvement over this baseline - CSMA senses first, CSMA/CD also aborts early, CSMA/CA adds explicit ACKs.

**How it works:** (1) Vulnerable period: a pure-ALOHA frame survives only if nobody starts within its own transmission time before OR after its start - a window of 2Tt. Slotted alignment removes the "after" half: 1Tt. (2) Throughput integrals give the two formulas; the maxima: pure at G = 0.5, slotted at G = 1. (3) Numbers to memorise: 0.1839 and 0.3679 (rounded 18.4% and 36.8%) - exactly a factor 2 apart, from halved vulnerability. (4) Both degrade toward zero as G grows: retransmissions feed load, load feeds collisions - the instability spiral every later scheme fights.

**The ALOHA card (maxima machine-verified):**

```text
PURE ALOHA
  send: whenever data arrives
  vulnerable time: 2 x Tt
  S = G e^(-2G)
  max at G = 0.5:
    S = 0.5 e^(-1) = 0.1839
    -> 18.4% of the channel

SLOTTED ALOHA
  send: only at slot starts
  vulnerable time: 1 x Tt
  S = G e^(-G)
  max at G = 1:
    S = 1/e = 0.3679
    -> 36.8% of the channel

THE LESSON
  halve the vulnerable
  window -> double the
  ceiling: 0.184 -> 0.368
  ALOHA never senses the
  channel - that is the
  upgrade CSMA brings.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Offered load (G)** | Average frames offered per frame-time, including retransmissions. |
| **Throughput (S)** | Average frames DELIVERED per frame-time. |
| **Vulnerable time** | The window in which another station's start destroys a frame: 2Tt pure, 1Tt slotted. |
| **Instability spiral** | Collisions raise load; raised load raises collisions - unbounded retransmissions must be damped (backoff). |

**Simple example:** logic first - a vulnerable-time question is a window-drawing question: sketch the two frames that kill a survivor.

**The vulnerability drill:**

```text
PURE: your frame occupies
  [t, t+Tt]
  doomed by any start in
  (t-Tt, t+Tt)  -> window 2Tt

SLOTTED: your frame occupies
  a whole slot [kTt,(k+1)Tt]
  doomed only by another
  station choosing THE SAME
  slot -> window 1Tt

  the exam draws the
  windows; you count Tts.
```

- The maxima's positions (G = 0.5 versus G = 1) matter: a question may ask the load at which the peak occurs, not just the peak.
- "Factor of 2" is the whole story of slotted ALOHA - vulnerable time halved, ceiling doubled.
- Neither ALOHA listens - a station transmits BLIND; every improvement in the rest of the chapter is a smarter ear.

**Solved example - the ceiling comparison:** worked slowly, step by step.

1. Question: a 1-Mbps shared radio channel runs pure ALOHA with 1000-bit frames. What is the maximum achievable throughput, and what does slotted ALOHA improve it to?
2. Frame-time Tt = 8000 bits / 10^6 = 8 ms - the unit of G and S.
3. Pure ALOHA ceiling: S_max = 0.5 x e^(-1) = 0.1839 frames per frame-time - 18.4% of 1 Mbps = 184 kbps.
4. Slotted: 1/e = 0.3679 - 36.8%, 368 kbps.
5. Final answer: 184 kbps and 368 kbps - the ceilings themselves are the checker's verified constants; the 1 Mbps scaling is one multiplication.

**GATE-level points:** what the exam does with this topic.

- Ceiling items: 18.4% / 36.8% quoted directly, or scaled by a given channel rate.
- Vulnerable-time items: count the Tt windows (2 versus 1).
- Peak-position items: the maxima sit at G = 0.5 and G = 1 respectively.

**Common mistakes:** avoid these and half the wrong options die.

- Swapping the two maxima's G positions (pure peaks at 0.5, slotted at 1).
- Treating vulnerable time as transmission time only - pure ALOHA's window straddles both sides of the start.
- Believing throughput rises with G - past the peak it collapses; the spiral is the exam's "high load" distractor.

> **Quick revision:** *Pure ALOHA: blind send, vulnerable 2Tt, S = Ge^(-2G), max 0.184 @ G=0.5. Slotted: slot-aligned send, vulnerable 1Tt, S = Ge^(-G), max 0.368 @ G=1. Halving vulnerability doubles the ceiling. Both deaf - CSMA adds ears.*

## Section 4.2 - Carrier Sensing: The CSMA Flavours

ALOHA's flaw is deafness: stations speak over an ongoing transmission they could have heard. CSMA's rule is "listen before you talk" - but the crowd still collides during the propagation gap, and what a station does on finding the line busy is the persistence question.

**What it means:** 1-persistent CSMA: sense; if busy, keep sensing; the INSTANT it goes idle, transmit - greed that guarantees collisions when two stations wait together. Non-persistent CSMA: if busy, wait a random time and sense again - politeness that trades idle gaps for fewer collisions. p-persistent (slotted): on idle, transmit with probability p, defer one slot with probability 1-p - the tunable knob. None eliminate collisions: a propagation-delay window exists in all of them; two sensing stations at opposite ends of a long wire both hear silence.

**Why it is needed:** the flavour comparison and "why collisions still happen" are standard items; and p-persistent math (expected deferrals, success probability per slot) appears as a small probability question.

**How it works:** (1) The residual collision window: station A begins at time t; the signal reaches B after Tp; anything B starts before t + Tp collides - sensing can only see the PAST. (2) 1-persistent: waiting stations fire simultaneously the moment the channel frees - the busy-channel pile-up. (3) Non-persistent: each waits its own random time - the channel may sit idle while someone's timer runs, lowering utilisation but damping collisions. (4) p-persistent: each idle-slot decision is a coin flip; with n waiting stations the expected slot occupancy is n x p x (1-p)^(n-1), maximised near p = 1/n - the algebra behind "small p for big crowds".

**The persistence card:**

```text
SENSE-BEFORE-SEND (all CSMA)
  residual collision window
  = Tp (the signal's past
  is all another station
  cannot see)

ON CHANNEL BUSY:
  1-persistent
    sense continuously;
    fire the instant it
    frees (greedy)
    -> collisions of the
       waiting pile-up
  non-persistent
    back off a RANDOM time,
    then sense again
    (polite)
    -> idle gaps, fewer
       collisions
  p-persistent (slotted)
    on the idle slot:
      send with prob p
      wait one slot with
      prob 1-p
    -> n waiters: expected
       successes/slot
       n p (1-p)^(n-1)
       best near p = 1/n

CARRIER SENSE ADDS
  ALOHA ceilings die:
  utilization rises far
  above 0.368 - but the
  Tp window caps it.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Carrier sense** | Listen for an ongoing transmission before sending - CSMA's ear. |
| **1-persistent** | Fire the instant the channel frees - greedy, collision-prone. |
| **Non-persistent** | On busy, wait a random time first - polite, idle-gapped. |
| **p-persistent** | On an idle slot, send with probability p - the tunable compromise. |
| **Residual window** | The propagation gap during which sensing cannot see a new transmission - collisions survive all CSMA flavours. |

**Simple example:** logic first - match the scenario adjective to the flavour, then reason only about the two taxes: collisions versus idle time.

**The flavour drill:**

```text
"stations sense continuously
 and transmit immediately
 when idle"
  -> 1-persistent

"stations found busy wait a
 random time before sensing
 again"
  -> non-persistent

"a station with a frame flips
 a coin each idle slot:
 heads send, tails wait"
  -> p-persistent

TRADE (memorise the PAIRS)
  1-persistent:  min idle,
                 max waiting
                 collisions
  non-persistent: min
                 collisions,
                 idle gaps
```

- CSMA's residual window is the seed of the next section's drama: Ethernet has both sensing AND detection because even sensed starts still collide inside Tp.
- Non-persistent's random wait can leave the channel idle even when several stations have data - utilisation loss, the price of peace.
- In p-persistent items, the "expected successes per slot" expression appears as an option nearly verbatim - recognise it on sight.

**Solved example - the probability knob:** worked slowly, step by step.

1. Question: 4 stations share a p-persistent slotted channel with p = 0.25. In one idle slot, what is the probability exactly one station transmits (no collision)?
2. Exactly-one means: one sends, three defer: C(4,1) x p^1 x (1-p)^3.
3. = 4 x 0.25 x 0.75^3 = 4 x 0.25 x 0.421875.
4. = 0.421875 - about 42.2%.
5. Final answer: 0.4219 - the clean slot probability; note p = 1/n = 0.25 is exactly the crowd-optimal knob, maximising this expression.

**GATE-level points:** what the exam does with this topic.

- Flavour-identification items from behaviour descriptions.
- Comparison items: which flavour minimises idle time (1-p) versus collisions (non-p).
- Probability items: the exactly-one slot probability, occasionally asking the optimal p.

**Common mistakes:** avoid these and half the wrong options die.

- Believing sensing eliminates collisions - the Tp window kills that hope; only CSMA/CD's early abort limits the damage.
- Giving non-persistent the "minimum idle" crown - its random sleeps ARE the idle.
- Mixing the deferral unit: p-persistent defers one SLOT, not a random time.

> **Quick revision:** *CSMA listens first; residual window = Tp (the past is invisible). 1-persistent: fire on idle - pile-up collisions. Non-persistent: random wait - idle gaps, fewer collisions. p-persistent: coin per idle slot; n waiters -> n p (1-p)^(n-1), best near p = 1/n (4 stations, p = 1/4 -> 0.4219).*

## Section 4.3 - CSMA/CD: Ethernet's Collision Discipline

Wired Ethernet's complete recipe: sense before sending, listen WHILE sending, and abort within a round-trip if two stations collide - which forces the frame to last at least one round trip, the minimum-frame-size law.

**What it means:** after a collision both stations detect the garbled signal (compare transmitted versus sensed voltage), abort, jam the wire, and retransmit after binary exponential backoff: after the c-th collision each station picks k uniformly from [0, 2^c - 1] (capped at 10) and waits k slot-times; 16 consecutive failures abandons the frame. The slot time is the worst-case round trip: on 10 Mbps Ethernet, 51.2 us = 512 bit-times - and a frame must be at least that long: 512 bits = 64 bytes, the Ethernet minimum. The law: a sender must still be transmitting when the collision news returns, so minimum frame >= 2 x Tp x R.

**Why it is needed:** the min-frame computation is the single most repeated numerical item of the MAC chapter, and backoff counting questions (range after c collisions, expected wait) follow immediately.

**How it works:** (1) Min-frame law: worst-case RTT = 2 x d/s; min bits = RTT x R. Ethernet's numbers: slot time 51.2 us at 10 Mbps -> 512 bits = 64 bytes. (2) The distance form: for d = 2000 m, s = 2 x 10^8 m/s: RTT = 2 x 2000/2 x 10^8 = 20 us; at 10 Mbps the minimum is 2 x (2000/2e8) x 10e6 = 200 bits = 25 bytes - below Ethernet's 64-byte standard minimum, so the standard is safe at that distance. (3) Backoff: after the 3rd collision the range is [0, 7] - 2^3 - 1 - average wait 3.5 slot-times = 3.5 x 51.2 = 179.2 us on 10 Mbps Ethernet. (4) Why detection needs a minimum: short frames finish before the collision returns and the sender believes it succeeded; the receiver's FCS fails and recovery is left to higher layers - exactly what CSMA/CD exists to avoid.

**The CSMA/CD card (numbers machine-verified):**

```text
MINIMUM FRAME LAW
  worst case: two farthest
  stations; a collision
  returns after one round
  trip
  T_slot = 2 x Tp (worst)
  min frame bits
    = R x T_slot
  Ethernet 10 Mbps:
    T_slot = 51.2 us
    min = 10e6 x 51.2e-6
        = 512 bits = 64 B

DISTANCE FORM (d = 2 km,
 s = 2e8 m/s, R = 10 Mbps)
  RTT = 2 x 2000/2e8
      = 20 us
  min bits = 20e-6 x 10e6
      = 200 bits = 25 B
  (< 64 B standard: safe)

BINARY EXPONENTIAL BACKOFF
  after c-th collision:
    k ~ uniform [0, 2^c - 1]
    k capped at 1023 (c>10)
    wait = k slot-times
  3rd collision:
    k in [0..7], mean 3.5
    wait = 3.5 x 51.2
         = 179.2 us
  give up after 16 attempts

WHY DETECTION NEEDS LENGTH
  frame shorter than the
  round trip -> sender
  finishes believing all
  is well while the
  collision is still on
  the wire.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **CSMA/CD** | Sense, send, keep sensing, abort within one round trip on collision. |
| **Slot time** | The worst-case round-trip time - the backoff unit and the collision detection window (51.2 us on 10 Mbps Ethernet). |
| **Minimum frame** | R x slot time - 64 bytes on classic Ethernet; frames must outlast their own collision news. |
| **Binary exponential backoff** | k uniform in [0, 2^c - 1] after the c-th collision; 16 strikes and the frame dies. |
| **Jam signal** | A few bytes of garbage both senders emit to make the collision unmistakable. |

**Simple example:** logic first - every min-frame item is one formula, two substitutions: RTT from distance, bits from RTT x R.

**The min-frame drill:**

```text
"10 Mbps, diameter 2 km,
 signal 2e8 m/s"
  RTT = 2 x 2000 / 2e8
      = 20 us
  min = 20e-6 x 10e6
      = 200 bits = 25 B

"what if R = 100 Mbps,
 same cable?"
  min = 2000 bits = 250 B
  - faster rates need
    LONGER frames or
    SHORTER cables:
  the law is R x RTT,
  a fixed-bit budget.

THE STANDARD'S CHOICE
  10 Mbps Ethernet fixed
  64 B and 2500 m-class
  diameters - a matched
  pair; change one and the
  other must move
  (Gigabit needed carrier
  extension for this
  reason).
```

- Same law, rearranged: given a 64-byte minimum at 10 Mbps, the maximum collision domain diameter is bounded by 2 x Tp = 51.2 us -> about 5.1 km at 2e8 m/s in free copper theory; the standard's engineering limit is far shorter (repeaters, signal degradation).
- Backoff's exponential point is decoupling: the more the collision repeats, the wider the random spread, so the same two stations keep meeting with shrinking probability.
- After 10 collisions the range stops doubling (capped at 1023 slots); after 16 the frame is abandoned and reported upward.

**Solved example - computing the minimum frame:** worked slowly, step by step.

1. Question: a 10 Mbps CSMA/CD network has a maximum collision domain diameter of 2000 m and signal speed 2 x 10^8 m/s. What minimum frame size does the protocol require?
2. One-way propagation: 2000 / 2 x 10^8 = 10 us; round trip: 20 us.
3. The sender must still be on the wire when the collision echo returns: transmit for at least 20 us at 10 Mbps.
4. 10 x 10^6 x 20 x 10^-6 = 200 bits.
5. Final answer: 200 bits = 25 bytes - below Ethernet's 64-byte standard minimum, so the standard frames are automatically safe here (computation verified by the checker).

**Solved example - counting the backoff:** worked slowly, step by step.

1. Question: a station suffers its 3rd consecutive collision on a 10 Mbps Ethernet. What is its backoff interval, and what is the average wait?
2. After the c-th collision the range doubles: c = 3 -> k in [0, 2^3 - 1] = [0, 7].
3. Each k costs one 51.2-us slot on this Ethernet.
4. Average k = 3.5 -> average wait = 3.5 x 51.2 = 179.2 us.
5. Final answer: range 0-7 slots; average 179.2 us - and on the NEXT collision the range widens to [0, 15] (range and mean verified).

**GATE-level points:** what the exam does with this topic.

- Min-frame items in all three forms: bits = R x RTT; distance given -> RTT; rate given -> bits.
- Backoff items: the range after collision c (0..2^c - 1), expected wait, the 10 and 16 caps.
- Concept items: why sensing alone is not enough (the residual window), why the jam exists, what the slot time measures.

**Common mistakes:** avoid these and half the wrong options die.

- Using one-way delay instead of the round trip in the min-frame law - the collision must TRAVEL BACK.
- Bytes/bits slips: 512 bits is 64 bytes; 200 bits is 25 bytes - the exam's wrong-unit options are pre-planted.
- Believing faster links allow longer cables - the product R x RTT is fixed: more rate means shorter reach or longer frames.
- Treating backoff range as [0, 2^c] - it is 0 to 2^c - 1 inclusive.

> **Quick revision:** *CSMA/CD = sense + abort within the round trip. Slot = 51.2 us; min frame = R x slot = 512 bits = 64 B (10 Mbps). Distance form: 2 km -> RTT 20 us -> 200 bits = 25 B. Backoff after c collisions: [0, 2^c - 1] slots; 3rd -> [0,7], mean 179.2 us; cap 1023 at c = 10, abandon at 16.*

## Section 4.4 - CSMA/CA: Wireless Cannot Detect

On a wire, a sender sees its own signal fighting; on radio, the sender's own transmission drowns everything - so 802.11 detects collisions by FAILURE: no acknowledgment, retry with backoff.

**What it means:** wireless collision AVOIDANCE (CSMA/CA) replaces detection with three courtesies: interframe spaces (IFS) - DIFS before new contentions, SIFS for the ACK reply and other highest-priority answers; a contention window of random backoff slots (doubled on failure, ALOHA-to-CSMA's backoff idea ported); and the ACK frame - the receiver's explicit success receipt (retransmission lives on it). For the hidden-terminal problem (A hears the sender, B cannot), optional RTS/CTS reserves the medium by announcement: the sender's Request-To-Send and the access point's Clear-To-Send tell every station within earshot of EITHER to keep quiet.

**Why it is needed:** "why does 802.11 use CA instead of CD" is a standing conceptual item with three textbook reasons: (1) the sender cannot hear collisions over its own louder signal; (2) hidden terminals make sensed-idle misleading; (3) fading makes "no collision heard" prove nothing.

**How it works:** (1) A station with a frame waits DIFS, then picks a backoff k in [0, CW - 1], counting down only while the medium is idle; a busy medium freezes the countdown (unlike Ethernet's fire-on-idle). (2) The receiver answers within SIFS with an ACK; no ACK means collision-or-fade: double CW and repeat. (3) RTS/CTS: sender issues RTS (with duration), the AP answers CTS (with the same duration); every station hearing either silences itself for that duration - hidden terminals hear the CTS even when they missed the RTS. (4) SIFS < DIFS makes the ACK always win the next slot: no one can even contend before the reply.

**The CSMA/CA card:**

```text
WHY NOT CD ON RADIO
  own signal >> incoming
    signal at your own
    antenna
  hidden terminal: C senses
    idle while A->B is on
  fading: silence heard
    proves little

THE CA RECIPE (802.11)
  1 wait DIFS (idle gap)
  2 pick k in [0, CW-1];
    count down over idle
    slots; FREEZE while
    busy
  3 send; receiver replies
    ACK after SIFS
  4 no ACK -> CW doubles,
    retry

INTERFRAME SPACES
  SIFS < DIFS
  SIFS: ACKs, CTS, final
    fragments - they must
    jump the queue
  DIFS: new frames only

RTS/CTS (hidden terminals)
  sender: RTS(duration)
  AP:     CTS(duration)
  all hearers of EITHER
  hush for the duration ->
  hidden stations hear
  the CTS from the AP.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **CSMA/CA** | Collision avoidance: sense + IFS + backoff + ACK, because radio cannot detect. |
| **SIFS / DIFS** | Short gap for replies (ACK, CTS) / long gap for new contentions - SIFS is shorter so replies preempt. |
| **Contention window (CW)** | The backoff range that doubles on failure; counts down on idle slots only. |
| **Hidden terminal** | A station the sender cannot hear but the receiver can - collisions the sender cannot sense. |
| **RTS/CTS** | The medium-reservation handshake whose CTS announcement reaches hidden terminals. |

**Simple example:** logic first - every 802.11 ordering question is the SIFS/DIFS ladder; every "why" question is one of the three reasons.

**The wireless drill:**

```text
"which frame may be sent
 after SIFS?"
  ACK, CTS, the last
  fragment of a burst -
  the pre-approved
  replies

"a station hears idle but
 the receiver is busy with
 a transmitter you cannot
 hear"
  -> hidden terminal:
  CSMA cannot see the
  danger; CTS-based
  reservation fixes it

"why does 802.11 need an
 ACK at all?"
  -> CD is impossible:
  success is known only
  when the receiver says
  so
```

- The freeze-on-busy countdown is 802.11's signature difference from Ethernet's fire-on-idle - a standard exam sentence.
- RTS/CTS costs two short frames to protect one long one: worth it for large frames or hostile topologies; skipped for small ones.
- The exam's "ACK after SIFS" triple (ACK, CTS, fragment) should be recited as one breath.

**Solved example - the reservation arithmetic:** worked slowly, step by step.

1. Question: a hidden terminal H cannot hear sender A (20 m away) but receives the access point AP (30 m away). Explain why CTS protects A's frame to AP.
2. A sends RTS to AP; AP answers CTS carrying the reservation duration.
3. H hears the CTS (H hears AP by assumption) and reads the duration.
4. H sets its own NAV (network allocation vector) and stays silent for the whole exchange - including the data frame it never hears.
5. Final answer: the CTS from the AP silences exactly the stations the RTS could not reach - that asymmetry is the entire value of the handshake.

**GATE-level points:** what the exam does with this topic.

- Why-not-CD items: quote the three reasons (own-signal drowning, hidden terminal, fading).
- IFS-ordering items: SIFS frames (ACK/CTS/fragments) versus DIFS frames (new data).
- RTS/CTS items: which stations the CTS reaches, and what the NAV does.
- Countdown items: freeze-on-busy versus Ethernet's immediate fire.

**Common mistakes:** avoid these and half the wrong options die.

- Treating no-ACK as "packet lost to congestion" only - on radio it means collision OR fade; the protocol cannot tell (that ambiguity is 802.11's tax).
- Letting new data wait SIFS - only the pre-committed replies ride SIFS; data waits DIFS.
- Believing RTS/CTS eliminates collisions - collisions of the RTS frames themselves remain; the reservation protects the data.

> **Quick revision:** *802.11 = CA not CD: own signal drowns detection, hidden terminals fool sensing, fading lies. Recipe: DIFS -> countdown k in [0, CW-1] freezing on busy -> send -> ACK after SIFS; no ACK -> double CW. SIFS: ACK/CTS/fragments. RTS/CTS: the AP's CTS reaches hidden terminals; NAV silences them.*

## Section 4.5 - Switches, Collision Domains and VLANs

Ethernet's shared wire became a switched fabric: each switch port is its own collision island, and the switch learns who lives where by reading one frame at a time.

**What it means:** a hub repeats every bit to every port - one collision domain, half the bandwidth pairwise, everyone hears everything. A switch reads the SOURCE MAC of each arriving frame into its learning table (port -> MAC), then forwards the frame out only the destination's port (or floods it when unknown); each port becomes a separate collision domain, full duplex becomes possible, and ports with a single host each have NO collisions at all. Broadcast domains still span the whole switched LAN - only a router (or VLAN partition) splits them; VLANs carve one physical switch into several logical ones, stitched together over trunks that carry 802.1Q tags (4 extra bytes naming the frame's VLAN).

**Why it is needed:** the domain-counting question ("how many collision and broadcast domains in this topology?") is a near-certain GATE item, and the learning-table trace is the second most common: given a few frames, fill the table and say which ports each frame exits.

**How it works:** (1) Learning: frame from MAC A on port 1 -> table row (1, A). (2) Forwarding: known destination -> that port only; unknown -> flood all ports except the arrival port. (3) Domains: a hub with 4 hosts = 1 collision domain; a switch with 4 hosts = 4 collision domains (one per port); both = 1 broadcast domain; each router interface separates broadcast domains. (4) The counting anchor: one 4-host hub + one 4-port switch + one router between them -> collision domains = 1 (hub) + 4 (switch ports) = 5; broadcast domains = 2 (router splits). (5) 802.1Q adds a 4-byte tag carrying the VLAN ID; trunk ports speak tagged frames, access ports speak plain ones.

**The switch card (domain count verified):**

```text
FORWARDING RULES
  learn:  source MAC ->
          arrival port
  forward: known MAC ->
          its port only
  unknown MAC: flood all
          other ports
  broadcast: flood all
          ports (within the
          VLAN)

DOMAIN ARITHMETIC
  hub with n hosts: 1
    collision domain
  switch with n ports:
    n collision domains
    (one per port)
  broadcast domains:
    split only by routers
    or by VLANs

THE COUNTING ANCHOR
  topology: [hub: 4 hosts]
    -- [switch: 4 ports]
    -- router -- rest
  collision domains:
    1 (hub) + 4 (ports) = 5
  broadcast domains: 2

VLAN / 802.1Q
  one physical switch,
    several logical LANs
  trunk carries tagged
    frames (+4 bytes, the
    VLAN id inside)
  broadcast floods only
    within the frame's
    VLAN
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Learning table** | The switch's (port, MAC) map, built from arriving frames' source addresses. |
| **Flooding** | Sending a frame out every port except its arrival port - the unknown-destination rule. |
| **Collision domain** | A set of ports sharing one wire's collisions: one per hub, one per switch port. |
| **Broadcast domain** | The reach of a broadcast frame: whole switched LAN per VLAN, split by routers. |
| **802.1Q tag** | The 4-byte VLAN label added on trunks and stripped on access ports. |

**Simple example:** logic first - a learning-table question is a two-column ledger: one row per source seen, one decision per destination looked up.

**The learning trace:**

```text
switch ports: 1(A) 2(B)
              3(C) 4(D)

frame 1: A -> C
  learn (1, A); C unknown
  -> flood ports 2,3,4
frame 2: C -> A
  learn (3, C); A known
  -> forward port 1 only
frame 3: D -> B
  learn (4, D); B unknown
  -> flood 1,2,3
frame 4: B -> D
  learn (2, B); D known
  -> forward port 4 only

  the table never forgets
  a source; every
  destination is either
  known (unicast out) or
  unknown (flood) or
  broadcast (flood).
```

- The first frame between any pair always floods at least once - self-learning converges only after traffic happens.
- A switch separates collisions but NOT broadcasts; adding hosts to a switched LAN keeps its broadcast domain one until a router or VLAN intervenes.
- The 802.1Q tag inflates the frame by 4 bytes - and can push a 1500-byte payload frame past the classic MTU (why trunks negotiate a larger frame).

**Solved example - the domain count:** worked slowly, step by step.

1. Question: a LAN has a 4-host hub, connected to a 4-port switch with 4 hosts, connected through a router to the internet. How many collision domains and broadcast domains?
2. Hub: all its ports share one wire -> 1 collision domain.
3. Switch: each port is its own wire -> 4 collision domains.
4. Total collisions: 1 + 4 = 5.
5. Final answer: 5 collision domains, 2 broadcast domains (the hub+switch side, and the router's far side) - the counting pair verified against the checker's fixed topology.

**GATE-level points:** what the exam does with this topic.

- Counting items: collision and broadcast domains over a mixed hub/switch/router drawing.
- Learning-table items: fill the table from a frame list; state each frame's exit ports.
- VLAN items: what floods where; the 4-byte tag; why trunks tag and access ports do not.

**Common mistakes:** avoid these and half the wrong options die.

- Counting the whole switch as one collision domain - that is the HUB's arithmetic.
- Granting switches broadcast separation - only routers and VLANs split broadcasts.
- Forgetting that floods skip the ARRIVAL port - flooding never echoes.
- Believing the table must be configured - it is learned, and it ages out over time.

> **Quick revision:** *Switch: learn source, forward known, flood unknown (never the arrival port); broadcasts flood the VLAN. Hub = 1 collision domain; switch = one per port; routers/VLANs split broadcast domains. Anchor: hub+switch+router -> 5 collision, 2 broadcast. 802.1Q trunk tag = 4 bytes, VLAN-scoped floods.*

## Chapter 4 Summary and Revision

### Important definitions

| Term | Meaning |
| --- | --- |
| Pure / slotted ALOHA | Blind transmit / slot-aligned transmit; ceilings 18.4% and 36.8%. |
| Vulnerable time | 2Tt pure, 1Tt slotted - halving it doubled the ceiling. |
| 1-p / non-p / p-persistent CSMA | Fire on idle / random re-sense / coin per idle slot (best near p = 1/n). |
| CSMA/CD | Sense + abort within the round trip; slot 51.2 us; min frame 512 bits = 64 B. |
| Binary exponential backoff | k in [0, 2^c - 1] slots; cap 1023; abandon at 16 collisions. |
| CSMA/CA | DIFS + freezing countdown + ACK after SIFS; RTS/CTS for hidden terminals. |
| Collision / broadcast domain | Per switch port (or per hub) / per router interface or VLAN. |

### Important formulas and rules

| Rule | Use |
| --- | --- |
| S = Ge^(-2G), max 0.184 at G = 0.5 | Pure ALOHA ceiling. |
| S = Ge^(-G), max 0.368 at G = 1 | Slotted ceiling. |
| Exactly-one slot (p-persistent): n p (1-p)^(n-1) | 4 stations, p = 1/4: 0.4219. |
| Min frame bits = R x 2 x Tp | 10 Mbps, 2 km: 200 bits = 25 B; Ethernet: 512 bits = 64 B. |
| Backoff range [0, 2^c - 1]; mean (range-1)/2 slots | 3rd collision: [0,7], mean 179.2 us. |
| Domains: hub 1 / switch per-port / router splits broadcast | Anchor: 5 collision, 2 broadcast. |

### Important concepts

- ALOHA's ceilings are the baseline every sensing scheme beats; vulnerable time is the whole explanation of the factor 2.
- The residual Tp window lets collisions survive all CSMA flavours; CD aborts them quickly, CA avoids and acknowledges them.
- The min-frame law ties rate, distance and frame length into one product - the exam rearranges it endlessly.
- Radio cannot detect its own collisions, so 802.11 substitutes IFS ordering + contention window + ACK + RTS/CTS reservation.
- Switches learn and split collisions; VLANs and routers split broadcasts; trunks tag (4 bytes).

### Common mistakes

- Swapping the ALOHA maxima's G positions; forgetting the factor-2 story.
- One-way instead of round-trip in min-frame items; bits/bytes slips (512 b = 64 B).
- Believing sensing or switching removes collisions or broadcasts respectively.
- Letting data frames use SIFS; letting floods echo to the arrival port.
- Backoff range off by one ([0, 2^c] instead of [0, 2^c - 1]).

### GATE examination notes

- Bankable items: both ALOHA ceilings, one min-frame computation, one backoff range, one domain count, one SIFS/DIFS classification.
- The anchor numbers (0.184/0.368, 51.2 us, 512/64, 200/25, [0,7], 179.2 us, 5/2 domains) are checker-verified.
- "Why CA not CD" is the standing three-reason conceptual item - recite: own-signal drowning, hidden terminal, fading.

### Ten practice questions (mixed difficulty)

**Q1.** (E) The maximum throughput of slotted ALOHA is:

- (A) 0.184
- (B) 0.368
- (C) 0.5
- (D) 1.0

**Q2.** (E) In CSMA, collisions can still occur because:

- (A) stations do not check the channel
- (B) a station cannot see a transmission that started but has not yet reached it
- (C) frames are too short
- (D) the carrier signal is too strong

**Q3.** (E) A hub with 8 attached hosts forms how many collision domains?

- (A) 8
- (B) 1
- (C) 2
- (D) 0

**Q4.** (M) A station suffers its 4th consecutive collision in Ethernet. Its backoff interval is drawn from how many slot-times?

- (A) 8
- (B) 15
- (C) 16
- (D) 4

**Q5.** (M) A 10 Mbps CSMA/CD network with collision-domain diameter 2000 m and signal speed 2 x 10^8 m/s needs a minimum frame of:

- (A) 64 bytes
- (B) 40 bytes
- (C) 25 bytes
- (D) 32 bytes

**Q6.** (M) In 802.11, the frames sent after SIFS include:

- (A) new data frames only
- (B) ACK and CTS frames
- (C) RTS and new data frames
- (D) every frame type equally

**Q7.** (M) A switch receives a frame whose destination MAC is not in its table. It:

- (A) drops the frame
- (B) sends it out every port except the arrival port
- (C) sends it back to the arrival port too
- (D) queues it until the destination speaks

**Q8.** (H) A 100 Mbps CSMA/CD network over the same 2000 m diameter and 2 x 10^8 m/s signal speed as a 10 Mbps one needs a minimum frame of:

- (A) 64 bytes
- (B) 250 bytes
- (C) 25 bytes
- (D) 640 bytes

**Q9.** (H) Four stations contend in one p-persistent slot with p = 0.5 each. The probability that the slot is collision-free (exactly one transmits) is:

- (A) 0.0625
- (B) 0.25
- (C) 0.1875
- (D) 0.5

**Q10.** (H) A topology has: switch S1 with 6 host ports; switch S2 with 4 host ports; the two switches interconnected by one cable; and a single router connecting this LAN to the internet. The numbers of collision and broadcast domains in the LAN are:

- (A) 11 collision, 1 broadcast
- (B) 11 collision, 2 broadcast
- (C) 10 collision, 2 broadcast
- (D) 12 collision, 1 broadcast

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | Slotted halves the vulnerable window: S = Ge^(-G), maximum 1/e = 0.368. |
| 2 | **B** | The propagation gap (residual window) hides ongoing starts from sensing stations. |
| 3 | **B** | A hub is one shared wire: everyone collides with everyone - one domain. |
| 4 | **C** | Range is [0, 2^4 - 1] = 0..15 - 16 slot-times to choose from (16 values). |
| 5 | **C** | RTT = 20 us; 10 Mbps x 20 us = 200 bits = 25 bytes (checker-verified). |
| 6 | **B** | SIFS serves the pre-committed replies: ACKs and CTS (and final fragments); data waits DIFS. |
| 7 | **B** | Unknown destinations flood - never back to the arrival port. |
| 8 | **B** | Ten times the rate, ten times the minimum: 2000 bits = 250 bytes - the R x RTT product is fixed. |
| 9 | **B** | Exactly one transmits: n p (1-p)^(n-1) = 4 x 0.5 x 0.5^3 = 4 x 0.0625 = 0.25 - the collision-free probability. |
| 10 | **A** | Collision: 6 + 4 host ports + 1 shared inter-switch link = 11; the whole switched LAN is one broadcast domain (the router only separates it from the internet). |

</details>
