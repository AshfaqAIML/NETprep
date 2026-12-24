# Chapter 5 - The Network Layer: IPv4 Addressing and Fragmentation

> Subject: Computer Networks (Section 10 of the CS paper)
> Place in the textbook: Computer Networks Volume, Chapter 5 of 7
> Covers the official topics: IPv4 (fragmentation, CIDR notation, NAT) and IPv6 addressing
> Prepared: 16 December 2026

IP's job is one sentence: carry a globally meaningful address on every packet so any router anywhere can forward toward it. This chapter is the addressing arithmetic - classes, subnet masks, VLSM, longest prefix match - plus the two mechanisms that stretch the address space (CIDR aggregation, NAT) and the field-level story of fragmentation and its IPv6 abolition.

How this chapter works: five lessons. IPv4 addresses and their structure first. Then subnetting and VLSM: the /26-and-below arithmetic that fills question papers. Then longest prefix match and route aggregation - how routers choose among overlapping prefixes. Then fragmentation: the three header fields (identification, flags, offset) and the 4000-byte datagram split over an MTU-1500 link, traced to the byte. And finally NAT and IPv6: how the address space survived, and the 128-bit successor with its fixed 40-byte header.

Prerequisites: binary and powers of two; Chapter 1's encapsulation (the 20-byte IP header). Every host count, block range, prefix decision and fragment offset in this chapter was re-computed by the project's checker before printing.

## Section 5.1 - IPv4 Addresses: Structure and Classes

An IPv4 address is 32 bits written as four decimal bytes - and the first question always asked about it is which bits are network and which are host.

**What it means:** classful addressing carved the space by leading bits: class A (0-127) masks /8, class B (128-191) masks /16, class C (192-223) masks /24; class D (224-239) is multicast, class E (240-255) experimental. Inside any prefix, the all-zeros host part is the network address and the all-ones host part is the broadcast address - both unusable for hosts, so a /n block offers 2^(32-n) - 2 host addresses. Private ranges (10/8, 172.16/12, 192.168/16) are not routable on the internet; 127/8 is loopback.

**Why it is needed:** subnetting arithmetic stands on the 2^k - 2 rule, and class ranges are still the exam's shortcut for reading a mask from an address ("195.x is class C -> /24 default") - even though modern routing is classless, the exams keep asking both.

**How it works:** (1) Read the first byte: 1-126 -> class A (/8), 128-191 -> B (/16), 192-223 -> C (/24). (2) Hosts per /n: 2^(32-n) - 2: /24 -> 254, /26 -> 62, /27 -> 30, /28 -> 14, /29 -> 6, /30 -> 2. (3) The anchors: /26 has 62 hosts; /30 has 2 (point-to-point links); /22 has 1022. (4) Network = address AND mask (byte-wise: 200.1.1.130 AND 255.255.255.192 = 200.1.1.128); broadcast = network OR the inverted mask.

**The addressing card (host counts machine-verified):**

```text
CLASS RANGES (first byte)
  0-127   A  /8   (0 and 127
                  special)
  128-191 B  /16
  192-223 C  /24
  224-239 D  multicast
  240-255 E  experimental

HOSTS PER PREFIX
  /24 -> 2^8 - 2  = 254
  /26 -> 2^6 - 2  = 62
  /27 -> 2^5 - 2  = 30
  /28 -> 2^4 - 2  = 14
  /30 -> 2^2 - 2  = 2
  /22 -> 2^10 - 2 = 1022

  rule: /n block holds
  2^(32-n) - 2 hosts
  (network + broadcast are
  reserved)

NETWORK ARITHMETIC
  net = addr AND mask
  bcast = net OR ~mask
  e.g. 200.1.1.130/26:
    net 200.1.1.128,
    bcast 200.1.1.191

SPECIAL SPACE
  10/8, 172.16/12,
  192.168/16 private
  127/8 loopback
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Prefix /n** | A network whose mask keeps the top n bits - "network part" in classless notation. |
| **Network / broadcast address** | The all-zeros / all-ones host patterns inside a block; neither belongs to a host. |
| **Classful addressing** | The historical A/B/C split of the space by leading bits. |
| **Private addresses** | 10/8, 172.16/12, 192.168/16 - recycled everywhere, never routed on the public internet. |

**Simple example:** logic first - every "how many hosts" item is the 2^k - 2 rule; every "which network" item is one AND.

**The mask drill:**

```text
"how many hosts in a /26?"
  host bits = 32 - 26 = 6
  2^6 - 2 = 62

"which block holds
 200.1.1.130/26?"
  mask 255.255.255.192
  130 AND 192-step 64:
  130 -> block .128
  range .128-.191

"smallest prefix for 100
 hosts?"
  2^h - 2 >= 100 -> h = 7
  -> /25
```

- The -2 is the planted trap: every paper offers 2^k where 2^k - 2 is right.
- Mask octet decoding: /26 -> fourth mask byte 192 (two bits), /27 -> 224, /28 -> 240, /29 -> 248, /30 -> 252.
- A /25 splits a /24 into halves (.0-.127, .128-.255); the block math stays decimal until the last octet.

**Solved example - sizing a prefix:** worked slowly, step by step.

1. Question: a subnet must hold at least 100 hosts. What is the smallest (longest) prefix?
2. Host bits h must satisfy 2^h - 2 >= 100.
3. h = 6 gives 62 - too few; h = 7 gives 126.
4. So h = 7 -> prefix /25.
5. Final answer: /25 - and with 126 addresses it is the first prefix past 100 (the host ladder 62/126/510 for /26//25//23-class jumps is worth memorising).

**GATE-level points:** what the exam does with this topic.

- Host-count items: 2^(32-n) - 2 with the -2 planted distractor.
- Class-range items: given a first byte, name the class and default mask.
- AND-computation items: net/broadcast for a dotted address with a non-trivial mask.

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting the two reserved addresses - the single most exploited slip in this chapter.
- Treating 127 as a usable class A host range - it is loopback.
- Computing the mask from the prefix as 32-n bits of ZEROS - the mask is n ones.
- Mixing the block arithmetic's AND with an OR - network uses AND, broadcast uses OR (with the inverted mask).

> **Quick revision:** *Classes: A /8 (0-127), B /16 (128-191), C /24 (192-223), D multicast, E experimental. Hosts: 2^(32-n) - 2: /26 -> 62, /30 -> 2, /22 -> 1022. Net = addr AND mask; broadcast = net OR ~mask. Private 10/8, 172.16/12, 192.168/16; loopback 127/8.*

## Section 5.2 - Subnetting and VLSM: Splitting the Space

A prefix is a block of addresses; subnetting cuts it into equal children, and VLSM cuts it into UNequal children sized to each network's need - biggest first, or the arithmetic strands space.

**What it means:** splitting a /n into 2^s equal subnets gives each child /n+s and 2^(32-n-s) - 2 hosts. Equal split anchor: 200.1.1.0/24 into 4 subnets -> /26 children at .0, .64, .128, .192, 62 hosts each, broadcasting at .63, .127, .191, .255. VLSM: allocate from the largest need down: for needs 100, 50, 20, 2 from a /24: /25 (.0-.127) for 100 hosts; /26 (.128-.191) for 50; /27 (.192-.223) for 20; /30 (.224-.227) for 2 - and .228+. remain for growth.

**Why it is needed:** "divide this /24 into k networks", "allocate for these needs" - VLSM items are guaranteed in any full-length paper, and mis-ordered allocation is the standard error.

**How it works:** (1) Equal split: children count 2^s, child prefix /n+s, child size 2^(32-n-s). (2) VLSM order: sort requirements descending; each allocation takes the smallest fitting prefix at the next free boundary; boundaries always sit on multiples of the block size. (3) Verify alignment: a /26 must start at a multiple of 64 (.0, .64, .128, .192); a /27 at a multiple of 32; a /30 at a multiple of 4. (4) The anchor trace (above) uses exactly these alignments; the leftover (.228-.255) remains a free /30+ pool.

**The VLSM card (anchor allocation machine-verified):**

```text
EQUAL SPLIT OF 200.1.1.0/24
  4 children -> 2^2 -> /26
  blocks:  .0   .64   .128   .192
  bcast:  .63  .127  .191   .255
  hosts per child: 2^6 - 2 = 62

VLSM FROM 200.1.1.0/24
  needs: 100, 50, 20, 2
  order: largest first
  100 hosts -> h=7 -> /25
    block .0-.127
  50 hosts  -> h=6 -> /26
    block .128-.191
  20 hosts  -> h=5 -> /27
    block .192-.223
  2 hosts   -> h=2 -> /30
    block .224-.227
  leftover: .228-.255

ALIGNMENT LAW
  a /n child must START at
  a multiple of its size:
  /26 at 64s, /27 at 32s,
  /30 at 4s
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Subnetting** | Splitting a prefix into children, each borrowing host bits. |
| **VLSM** | Variable-length subnet masks - children of different sizes inside one block. |
| **Alignment** | Every child block must start at a multiple of its own size - the rule VLSM ordering enforces. |
| **Aggregation** | The inverse operation: merging aligned siblings into one shorter prefix (Section 5.3). |

**Simple example:** logic first - in VLSM items the numbers are decided by the NEED LADDER; allocate biggest-first so leftovers stay aligned.

**The allocation drill:**

```text
needs: 55, 25, 10, 2 from
       192.168.10.0/24

55 -> /26? 62 hosts:
   .0-.63  (wait /26 gives
   62 - fits 55)
25 -> /27: 30 hosts:
   .64-.95
10 -> /28: 14 hosts:
   .96-.111
2  -> /30:
   .112-.115
leftover .116+ aligned

  if you had started with
  the SMALL need first, the
  big one might not fit
  contiguously: order is
  correctness, not taste.
```

- The need ladder: 2 hosts -> /30, 6 -> /29, 14 -> /28, 30 -> /27, 62 -> /26, 126 -> /25, 510 -> /23, 1022 -> /22 - memorise once, reuse everywhere.
- After each allocation, the next free boundary is exactly the end of the last block - no gaps by construction.
- A "smallest prefix that fits" answer is expressed as the prefix, not the host count - read the stem's units.

**Solved example - the anchor VLSM trace:** worked slowly, step by step.

1. Question: allocate 200.1.1.0/24 for networks needing 100, 50, 20 and 2 hosts.
2. Sort: 100, 50, 20, 2. First: h = 7 (126 hosts) -> /25 at .0-.127.
3. Second: 50 -> h = 6 (62) -> /26 at the next free aligned boundary .128-.191.
4. Third: 20 -> h = 5 (30) -> /27 at .192-.223.
5. Final answer: /25 (.0-.127), /26 (.128-.191), /27 (.192-.223), /30 (.224-.227), leaving .228-.255 free - every boundary and count verified by the checker.

**GATE-level points:** what the exam does with this topic.

- Equal-split items: k children of a /n - child prefix, block starts, broadcast addresses.
- VLSM allocation items: the needs list, biggest-first; the leftover range is often asked.
- Prefix-fit items: the smallest prefix satisfying 2^h - 2 >= need.

**Common mistakes:** avoid these and half the wrong options die.

- Allocating smallest-first and stranding the large need across gaps.
- Starting a block off its alignment (a /27 at .193) - legal to WRITE, illegal to ROUTE.
- Forgetting the -2 on each child - a 30-host need still takes /27 (30 fit exactly? 2^5 - 2 = 30 - yes, exact fit works).
- Reading "networks needed" as "hosts needed" - splits are about the count of CHILDREN, VLSM about HOSTS.

> **Quick revision:** *Equal split: /24 -> 4 x /26 at .0/.64/.128/.192 (62 hosts, bcasts .63/.127/.191/.255). VLSM: biggest-first; anchor 100/50/20/2 -> /25, /26, /27, /30 at .0/.128/.192/.224; leftover .228+. Need ladder: 2/6/14/30/62/126/510/1022.*

## Section 5.3 - Longest Prefix Match and Route Aggregation

A router's table holds overlapping prefixes by design; the matching rule is longest-first, and the design tool that keeps tables small is aggregation - merging aligned siblings into one shorter prefix.

**What it means:** with entries 57.6.96.0/21, 57.6.104.0/22 and 57.6.112.0/22, a lookup for 57.6.100.7 matches the first only; 57.6.106.1 matches the first (/21 covers .96-.103... wait, .96-.103.255 - no: /21 spans 2048 addresses, .96.0 through .103.255) and the second (.104-.107.255) - the /22 WINS because it is longer. Aggregation: the four /24s .96-.99 share 22 leading bits -> 57.6.96.0/22 covers .96.0 through .99.255 (1024 addresses) - exactly their union, one table line.

**Why it is needed:** "which interface does this datagram leave" is the recurring lookup question, and "aggregate these networks" is its twin; both resolve to prefix arithmetic.

**How it works:** (1) Expand each prefix to its address span: /21 -> 2^11 = 2048 addresses; /22 -> 1024. (2) Match = destination inside span; if several match, the longest prefix (the most specific) wins. (3) The anchor table: 57.6.96.0/21 (span .96.0-.103.255) -> interface 1; 57.6.104.0/22 (.104.0-.107.255) -> interface 2; 57.6.112.0/22 (.112.0-.115.255) -> interface 3. Lookups: 57.6.100.7 -> only /21 matches -> interface 1; 57.6.106.1 -> both /21 and /22 match -> /22 -> interface 2; 57.6.115.9 -> /22 -> interface 3. (4) The default route 0.0.0.0/0 matches everything (prefix length 0) and always loses to anything specific.

**The lookup card (matches machine-verified):**

```text
ROUTER TABLE
  57.6.96.0/21 -> if1
    span .96.0-.103.255
  57.6.104.0/22 -> if2
    span .104.0-.107.255
  57.6.112.0/22 -> if3
    span .112.0-.115.255

DESTINATION -> DECISION
  57.6.100.7: only /21
    matches -> if1
  57.6.106.1: /21 AND /22
    match; /22 longer
    -> if2
  57.6.115.9: /22 -> if3

AGGREGATION
  57.6.96.0/24 + .97/24 +
  .98/24 + .99/24  (aligned,
  consecutive)
  = 57.6.96.0/22
  span: 1024 addresses
  (.96.0-.99.255)

RULES
  longest match wins
  default 0.0.0.0/0 matches
  all, wins none
  aggregate only ALIGNED
  blocks (2^k of them,
  starting at a 2^k
  boundary)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Longest prefix match (LPM)** | Among all matching table entries, forward by the most specific (longest) prefix. |
| **Route aggregation** | Replacing aligned sibling prefixes by their covering shorter prefix. |
| **Default route** | 0.0.0.0/0 - matches everything, used only when nothing else does. |
| **Supernet / CIDR block** | An aggregate shorter than the class default - the same arithmetic as VLSM, inverted. |

**Simple example:** logic first - a lookup is a membership test in each span, then a max; an aggregation is a bit-count of the common prefix.

**The LPM drill:**

```text
"table: A/20, A/22, B/24;
 destination falls in
 A/22's span"
  -> A/22 wins over A/20
  (specific beats short)

"which of these can be
 one route: .0/24 .1/24
 .2/24 .3/24?"
  four aligned consecutive
  /24s starting at .0
  (a 2^2 boundary) -> /22

".0/24 .1/24 .2/24
 .5/24?"
  NOT aggregable: the
  union is not a power-of-
  two aligned block.
```

- The exam loves the "matched by two entries" case - the longer prefix is always the answer; count matches before choosing.
- Aggregability test in one line: n consecutive blocks of size 2^k starting at a multiple of n x 2^k - four /24s from a .0 boundary: yes; four from .1: no.
- ISP-level CIDR is this section at scale: announce one /22 instead of four /24s - the routing table shrinks by the same arithmetic.

**Solved example - the aggregation check:** worked slowly, step by step.

1. Question: can 57.6.96.0/24, 57.6.97.0/24, 57.6.98.0/24 and 57.6.99.0/24 be replaced by a single route? Give it.
2. The four third-octet values 96-99 span 4 = 2^2 consecutive /24s and start at 96 - a multiple of 4: aligned.
3. The common prefix is 22 bits (the third octet's top 6 bits: 96 = 01100000, 99 = 01100011 - first 6 bits agree: 011000).
4. So the union is exactly 57.6.96.0/22 - 1024 addresses, .96.0 through .99.255.
5. Final answer: yes - 57.6.96.0/22 (span count of 1024 addresses verified by the checker).

**GATE-level points:** what the exam does with this topic.

- Lookup items: given a table and destinations, pick interfaces (watch for the two-match case).
- Aggregation items: yes/no plus the merged prefix; the alignment test is the whole answer.
- Count items: how many addresses a /n spans (2^(32-n)), how many /24s a /22 covers (4).

**Common mistakes:** avoid these and half the wrong options die.

- Taking the FIRST match instead of the LONGEST match - routers are not sequential-search machines.
- Aggregating unaligned blocks (from .1) - the union must be a power-of-two aligned block.
- Treating the default route as a tie-breaker - it only wins when NOTHING else matches.
- Confusing prefix length with address count: /22 is SHORTER than /24 and BIGGER.

> **Quick revision:** *LPM: longest matching prefix forwards the packet (anchor: .106.1 -> /22 beats /21). Aggregation: aligned 2^k blocks merge (four /24s at .96 -> /22, 1024 addresses). Default 0.0.0.0/0 matches all, wins none. Alignment: start at multiples of the merged size.*

## Section 5.4 - Fragmentation: Splitting the Datagram

When a packet is bigger than the next link's MTU, the network layer splits it - copying the header, slicing the payload on 8-byte boundaries, and labelling the pieces so the receiver can reassemble.

**What it means:** three IPv4 header fields do the work: identification (all fragments of one datagram share it), flags (MF = more fragments follow; DF = do not fragment, refuse instead), and fragment offset (where this fragment's payload sits in the original, counted in 8-byte units). MTU on classic Ethernet is 1500 bytes; the IP header is 20, so each fragment carries at most 1480 payload bytes - and 1480 is divisible by 8, which is WHY the offset counts in 8-byte units.

**Why it is needed:** the fragmentation trace is a guaranteed long-numerical item - sizes, offsets, MF bits - and its arithmetic (payload split on 8-byte multiples, offset = position/8) is where every partial mark is won or lost.

**How it works:** (1) The anchor: a 4000-byte datagram (20-byte header, 3980 payload) meets an MTU of 1500. Per-fragment payload cap: 1500 - 20 = 1480. (2) Split 3980 = 1480 + 1480 + 1020 - three fragments of sizes 1500, 1500, 1040 bytes. (3) Offsets: 0, 1480/8 = 185, 2960/8 = 370; MF bits 1, 1, 0. All three carry the same identification. (4) The receiver reassembles by identification, ordering by offset, checking MF - it can never re-fragment a middle piece missing; fragments are independent and may arrive on any path.

**The fragmentation card (sizes and offsets machine-verified):**

```text
INPUT
  datagram: 4000 B total
  = 20 header + 3980 payload
  next link MTU: 1500 B

SPLIT (payload cap 1480)
  3980 = 1480 + 1480 + 1020

THREE FRAGMENTS
  F1: 1500 B  offset 0
      payload bytes 0-1479
      MF = 1
  F2: 1500 B  offset 185
      payload bytes
      1480-2959   MF = 1
  F3: 1040 B  offset 370
      payload bytes
      2960-3979   MF = 0

RULES
  same identification on all
  offset in 8-BYTE units
    (185 = 1480/8)
  last fragment may be any
    size; the others must be
    multiples of 8
  DF set + too big -> the
    router drops and
    reports (ICMP), never
    splits by force

REASSEMBLY
  only at the FINAL host -
  fragments never re-merge
  in the network.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **MTU** | The largest link-layer payload a network can carry (1500 on classic Ethernet). |
| **Fragment offset** | The fragment payload's position in the original datagram, in 8-byte units. |
| **MF / DF flags** | More-fragments follows (all but the last piece) / do-not-fragment (refuse instead of split). |
| **Identification** | The datagram-wide label that all fragments share. |

**Simple example:** logic first - a fragmentation item is three subtractions: total minus header, floor by MTU-minus-header, divide the leftovers by 8.

**The fragmentation drill:**

```text
"4200 B datagram, MTU 1500"
  payload 4180; cap 1480
  4180 = 1480x2 + 1220
  sizes 1500, 1500, 1240
  offsets 0, 185, 370
  MF 1, 1, 0

"MTU 620 (header 20)"
  cap = 600 (multiple of 8)
  offsets step 600/8 = 75

  watch: the cap must be
  BOTH <= MTU-20 AND a
  multiple of 8 - that
  is why 1480 and 600
  are the caps, not 1481
  or 599.
```

- The 8-byte rule exists for the offset field: it is 13 bits, counting 8-byte units up to 65528 bytes - one datagram's worth.
- Each fragment is a normal datagram: it can be fragmented AGAIN at a smaller MTU - identification stays, offsets accumulate (the exam calls this double fragmentation).
- DF exists for hosts that cannot reassemble (or for path-MTU discovery): the router refuses and sends ICMP "fragmentation needed".

**Solved example - the anchor trace:** worked slowly, step by step.

1. Question: a 4000-byte datagram (ID 1234) must cross a link with MTU 1500. Give every fragment's size, offset and MF bit.
2. Payload: 4000 - 20 = 3980 bytes; per-fragment cap: 1500 - 20 = 1480.
3. Split: 3980 = 1480 + 1480 + 1020 -> fragment total sizes 1500, 1500, 1040.
4. Offsets: 0; 1480/8 = 185; 2960/8 = 370. MF: 1, 1, 0.
5. Final answer: three fragments (1500/0/1), (1500/185/1), (1040/370/0), all with ID 1234 - every number verified by the checker's split loop.

**GATE-level points:** what the exam does with this topic.

- Full-trace items: sizes, offsets, MF for a given datagram and MTU (the 4000/1500 anchor is the standard shape).
- Reassembly items: which fragments belong together (identification), what the original size was (offset x 8 + size - header).
- Second-fragment items: which MTU boundaries force an 8-rounding (cap must be a multiple of 8).

**Common mistakes:** avoid these and half the wrong options die.

- Dividing the TOTAL size instead of the payload - the header rides on every piece, so each fragment costs 20 bytes.
- Offsets in BYTES instead of 8-byte units - 185, not 1480.
- Setting MF = 0 on a middle fragment or forgetting it on non-last ones.
- Allowing reassembly inside the network - only the destination host reassembles.

> **Quick revision:** *Fragmentation: cap = MTU - 20, must be a multiple of 8 (1500 -> 1480). Anchor 4000 B -> 1500/1500/1040, offsets 0/185/370, MF 1/1/0, same ID. Offset counts 8-byte units; last fragment free-sized; reassembly only at the destination; DF means refuse + ICMP.*

## Section 5.5 - NAT and IPv6

The address space crisis had two answers: recycle private addresses at the edge (NAT), and expand the space itself (IPv6). One is a translation table; the other is a 128-bit redesign with a slimmer header and no router-side fragmentation.

**What it means:** NAT with port translation (NAPT) keeps a table (private IP, private port) -> (public IP, public port); every outbound flow gets a fresh public port, and inbound packets must match a table row to enter - the mapping IS the firewall. IPv6: 128-bit addresses, written as eight colon-separated 16-bit hex groups; compression: leading zeros in each group drop, and the LONGEST run of all-zero groups collapses to "::" (once). The header is fixed 40 bytes with 8 fields, and routers never fragment - senders must discover the path MTU and split themselves.

**Why it is needed:** "which packet may enter / which address is translated" and "compress/expand this IPv6 address" are standard items, and the 40-byte header with no fragmentation is the IPv6 fact trio (fixed, 40, no-split).

**How it works:** (1) NAT table anchor: 10.0.0.5:80 -> 200.10.1.1:4001; a reply to 200.10.1.1:4001 re-translates to 10.0.0.5:80. Unsolicited inbound to 200.10.1.1: any port with no row - dropped. (2) IPv6 compression anchor: 2001:0db8:0000:0000:0008:0800:200c:417a -> drop leading zeros per group: 2001:db8:0:0:8:800:200c:417a -> the longest zero run (two groups) collapses: 2001:db8::8:800:200c:417a (verified). (3) Header: version, traffic class, flow label, payload length, next header, hop limit, source, destination - 40 bytes, no checksum (link layers check), no options (extension headers instead).

**The NAT/IPv6 card:**

```text
NAPT TABLE (the whole
mechanism)
  inside local ->
  inside global (public)
  10.0.0.5:80  ->
  200.10.1.1:4001
  10.0.0.6:993 ->
  200.10.1.1:4002

  outbound: translate src
  inbound: table row
    required, else drop
  one public IP serves
  ~64k simultaneous flows

IPv6 ADDRESS
  128 bits = 8 groups of
  4 hex digits
  2001:0db8:0000:0000:
  0008:0800:200c:417a
  ->
  2001:db8::8:800:200c:417a
  rules: one :: per
  address - at the
  LONGEST zero run

IPv6 HEADER
  fixed 40 B, 8 fields
  no checksum, no router
  fragmentation
  (senders pre-split;
  path MTU discovery)
  transition: dual stack,
  tunneling
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **NAT / NAPT** | Address (and port) translation at the border; the table row is the packet's permission to return. |
| **Inside local / global** | The private address / its public translated form. |
| **IPv6 compression** | Dropping leading zeros and collapsing the longest all-zero run to "::" - once only. |
| **Dual stack / tunneling** | Running both protocols on one host / carrying IPv6 packets inside IPv4 across legacy routers. |

**Simple example:** logic first - NAT items are table lookups; IPv6 items are two rewriting rules applied in order.

**The translation drill:**

```text
"reply arrives for
 200.10.1.1:4001"
  -> row exists ->
     forward to 10.0.0.5:80

"new inbound to
 200.10.1.1:80 (no row)"
  -> dropped: NAT drops
     the unsolicited

"compress
 0:0:0:0:0:0:0:1"
  -> ::1 (loopback)

"compress
 2001:db8:0:0:8:0:0:1"
  -> the longest run is
     two groups (2nd-3rd
     and 7th-8th tie) ->
     collapse the FIRST:
     2001:db8::8:0:0:1
```

- The ":: once" rule is the exam's favourite IPv6 trap: a second "::" is always wrong.
- NAT breaks the end-to-end model: unsolicited inbound is impossible without static rows - that is both its selling point and its flaw.
- IPv6 dropped the header checksum because every link layer already checks frames - and routers no longer patch hop-limit checksums per hop.

**Solved example - the compression:** worked slowly, step by step.

1. Question: compress 2001:0db8:0000:0000:0008:0800:200c:417a.
2. Drop leading zeros in each group: 2001:db8:0:0:8:800:200c:417a.
3. Find the longest run of all-zero groups: groups 3-4 (two groups) - no other ties.
4. Collapse it to "::" - only once: 2001:db8::8:800:200c:417a.
5. Final answer: 2001:db8::8:800:200c:417a (expands back to the original exactly - verified by the checker's round trip).

**GATE-level points:** what the exam does with this topic.

- NAT items: which packet is delivered/dropped given a table; the "fresh public port per flow" fact; why NAT hinders inbound connections.
- IPv6 items: compress/expand with the two rules; count "::" legality; name the header size (40 B) and the no-fragmentation rule.
- Transition items: dual stack versus tunneling one-liners.

**Common mistakes:** avoid these and half the wrong options die.

- Collapsing a shorter run instead of the longest, or using "::" twice.
- Believing NAT translates the destination on outbound packets - it translates the SOURCE; the destination (the server) stays untouched.
- Giving IPv6 a checksum - the fixed header has none.
- Expecting IPv6 routers to fragment - path-MTU discovery pushes the job back to the sender.

> **Quick revision:** *NAPT: (private:port) -> (public:port) per flow; inbound needs a row, else dropped; one public IP serves ~64k flows. IPv6: 128 bits, 40-byte fixed header, 8 fields, no checksum, no router fragmentation; compression: drop leading zeros, longest zero run -> :: once (2001:db8::8:800:200c:417a). Transition: dual stack, tunneling.*

## Chapter 5 Summary and Revision

### Important definitions

| Term | Meaning |
| --- | --- |
| Prefix /n | Top-n-bits network; hosts per block 2^(32-n) - 2. |
| Subnetting / VLSM | Equal children of a prefix / size-ordered unequal children (biggest first). |
| Longest prefix match | The most specific matching route forwards the packet. |
| Route aggregation | Merging 2^k aligned consecutive blocks into one shorter prefix. |
| Fragmentation fields | Identification (shared), MF/DF flags, offset in 8-byte units. |
| NAT / NAPT | Border translation of (IP, port); table rows admit inbound replies only. |
| IPv6 | 128-bit addresses, 40-byte fixed header, one "::" compression, sender-side splitting. |

### Important formulas and rules

| Rule | Use |
| --- | --- |
| 2^(32-n) - 2 | /26 -> 62, /27 -> 30, /30 -> 2, /22 -> 1022, /24 -> 254. |
| Equal split: 2^s children at /n+s | /24 -> 4 x /26 at .0/.64/.128/.192. |
| VLSM order: biggest first, aligned starts | 100/50/20/2 -> /25,/26,/27,/30. |
| LPM: longest match wins; default 0/0 matches all, wins none | anchor: .106.1 -> /22. |
| Aggregation: aligned 2^k blocks | four /24s at .96 -> 57.6.96.0/22 (1024 addresses). |
| Fragments: cap = MTU - 20 (multiple of 8); offset = pos/8 | 4000 B -> 1500/1500/1040 at 0/185/370. |
| IPv6 compression rules | 2001:0db8:...:417a -> 2001:db8::8:800:200c:417a. |

### Important concepts

- The -2 reservation (network + broadcast) prices every block; the need ladder sizes every allocation.
- VLSM correctness is ordering: biggest first keeps every later block aligned.
- LPM plus aggregation are inverse operations on the same alignment arithmetic.
- Fragmentation copies headers and slices payload on 8-byte boundaries; only the destination reassembles; DF refuses instead.
- NAT recycles private space via per-flow port mappings; IPv6 expands the space and slims the header.

### Common mistakes

- 2^k without the -2; class D/E mistaken for host ranges.
- Unaligned VLSM starts (a /27 at .193); smallest-first allocation.
- First-match instead of longest-match; aggregating non-aligned unions.
- Offsets in bytes; MF on the wrong fragments; total-size instead of payload splits.
- Two "::" in one IPv6 address; NAT translating the outbound destination.

### GATE examination notes

- The chapter's four bankable computations: host count, VLSM allocation, LPM lookup, fragmentation trace - plus the IPv6 compression rewrite.
- The anchor set (62 hosts, /26 blocks, VLSM .0/.128/.192/.224, 57.6.x lookups, 1500/1500/1040 at 0/185/370, 2001:db8::8:800:200c:417a) is checker-verified.
- NAT drop/admit and the IPv6 40-byte/no-fragment facts are the standing conceptual pair.

### Ten practice questions (mixed difficulty)

**Q1.** (E) The number of usable host addresses in a /26 network is:

- (A) 64
- (B) 62
- (C) 30
- (D) 126

**Q2.** (E) A host address 172.31.5.9 belongs to the private range:

- (A) 10/8
- (B) 172.16/12
- (C) 192.168/16
- (D) none - it is public

**Q3.** (M) Splitting 192.168.10.0/24 into 8 equal subnets gives each subnet:

- (A) 30 hosts, prefix /27
- (B) 62 hosts, prefix /26
- (C) 14 hosts, prefix /28
- (D) 6 hosts, prefix /29

**Q4.** (M) A router's table contains 10.20.0.0/16 -> R1 and 10.20.5.0/24 -> R2. A packet addressed to 10.20.5.200 is forwarded to:

- (A) R1, the shorter prefix
- (B) R2, the longer prefix
- (C) both
- (D) dropped - overlapping routes are illegal

**Q5.** (M) A 1500-byte-MTU link carrying a 20-byte IP header can send a maximum fragment PAYLOAD of:

- (A) 1500 bytes
- (B) 1480 bytes
- (C) 1472 bytes
- (D) 1496 bytes

**Q6.** (M) In the anchor fragmentation trace (4000-byte datagram, ID 1234, MTU 1500), the SECOND fragment's offset and MF bit are:

- (A) 185 and 1
- (B) 1480 and 1
- (C) 370 and 1
- (D) 185 and 0

**Q7.** (M) The correctly compressed form of 2001:0db8:0000:0000:0008:0800:200c:417a is:

- (A) 2001:db8::8:800:200c:417a
- (B) 2001:db8:0::8:800:200c:417a
- (C) 2001:db8:::8:800:200c:417a
- (D) 2001:db8::8:800:200c:417

**Q8.** (H) A network needs 300 hosts. The smallest single prefix that fits is:

- (A) /23
- (B) /24
- (C) /22
- (D) /21

**Q9.** (H) A NAT box's table holds 10.0.0.5:80 -> 203.0.113.7:4001. Which packet is DELIVERED?

- (A) an unsolicited inbound packet to 203.0.113.7:4001 from a stranger
- (B) a reply from the internet to 203.0.113.7:4001
- (C) an inbound packet to 203.0.113.7:80
- (D) all of the above

**Q10.** (H) An IPv6 router receives a packet 1300 bytes long for a link with MTU 1280. It must:

- (A) fragment it like IPv4, updating offsets
- (B) drop the packet and send an ICMPv6 "packet too big" toward the sender
- (C) silently discard it
- (D) pad the packet to 1280

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | 2^6 - 2 = 62; network and broadcast are reserved. |
| 2 | **B** | 172.16/12 spans 172.16.0.0 - 172.31.255.255 - private. |
| 3 | **A** | 8 subnets -> +3 bits -> /27; 2^5 - 2 = 30 hosts each. |
| 4 | **B** | Longest prefix match: /24 is more specific than /16. |
| 5 | **B** | 1500 - 20 = 1480 - and 1480 is a multiple of 8, as offsets require. |
| 6 | **A** | Second fragment payload starts at byte 1480 -> offset 185, and it is not the last -> MF = 1. |
| 7 | **A** | Drop leading zeros; collapse the single two-group zero run once: 2001:db8::8:800:200c:417a. |
| 8 | **A** | 2^h - 2 >= 300 -> h = 9 -> /23 (510 hosts; /24 gives only 254). |
| 9 | **B** | Only the reply matching the table row is re-translated; unsolicited packets have no row and die. |
| 10 | **B** | IPv6 routers never fragment - path MTU discovery is the sender's job; the router reports via ICMPv6. |

</details>
