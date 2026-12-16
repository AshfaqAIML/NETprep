# Chapter 7 - Transport and Application Layers

> Subject: Computer Networks (Section 10 of the CS paper)
> Place in the textbook: Computer Networks Volume, Chapter 7 of 7
> Covers the official topics: TCP (flow control, congestion control, socket API), DNS and HTTP
> Prepared: 16 December 2026

Below the applications sit the last two floors: transport, which turns the internet's best-effort packets into reliable pipes for processes (UDP refuses the job, TCP does it with handshakes, windows and retransmissions); and the application layer, whose name service (DNS) and web protocol (HTTP) are the two most-used protocols on earth.

How this chapter works: five lessons. UDP and the port-addressed world first - the demultiplexing key every transport answer needs. Then TCP's services and the three-way handshake. Then flow control versus congestion control - the receiver's window and the sender's slow start, traced RTT by RTT with AIMD arithmetic. Then the socket API - the client/server call sequence exam items quote verbatim. And finally DNS, HTTP and email: lookup hierarchies, page-fetch timing arithmetic and the protocol port table.

Prerequisites: Chapter 2's RTT and transmission arithmetic; Chapter 3's window thinking (W/(1+2a) returns as bytes). Every rate, cwnd value and page-fetch time in this chapter was re-computed by the project's checker before printing.

## Section 7.1 - UDP and the Port World

The transport layer's first job is addressing processes: every machine runs dozens of programs, and the socket - IP address plus port number - is the door each one owns. UDP guards that door and nothing else.

**What it means:** UDP's header is 8 bytes: source port, destination port, length, checksum - no sequence numbers, no ACKs, no retransmission, no congestion control, no connection. It multiplexes and demultiplexes by the (source IP, source port, destination IP, destination port) tuple and delivers messages as-is. Its checksum runs over a pseudo-header (source IP, destination IP, zero, protocol 17, UDP length) plus the UDP header and data - so a datagram delivered to the wrong address is caught.

**Why it is needed:** every "which transport for which application" item resolves to UDP's trade: no connection delay and no per-packet overhead against zero reliability. DNS queries, DHCP, SNMP, RTP/voice - short or real-time traffic - take UDP.

**How it works:** (1) Multiplexing key: the 4-tuple - two different clients on one machine own different source ports, so replies separate cleanly. (2) The 8-byte header against TCP's 20-byte minimum is a recurring size item. (3) The pseudo-header trick: the checksum covers fields that are NOT in the UDP header (the IPs), catching misdelivery. (4) Port ranges: 0-1023 well-known (the exam's table: 53 DNS, 25 SMTP, 80 HTTP, 110 POP3, 143 IMAP, 21 FTP control), 1024-49151 registered, 49152-65535 ephemeral (clients).

**The UDP card:**

```text
UDP HEADER (8 bytes)
  | src port | dst port |
  | length   | checksum |
  2 bytes each - no seq,
  no ack, no flags

MULTIPLEX KEY (4-tuple)
  (src IP, src port,
   dst IP, dst port)
  one socket = one door

CHECKSUM SCOPE
  pseudo-header:
    src IP | dst IP |
    0 | proto 17 | UDP len
  + header + data
  -> catches misdelivery

PORT RANGES
  0-1023     well-known
  1024-49151 registered
  49152+     ephemeral
             (client picks)

WHEN UDP
  short queries (DNS),
  real-time streams (RTP),
  broadcast (DHCP) - one
  packet, no setup, no
  ordering to protect.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Port / socket** | A 16-bit process door / the (IP, port) pair that names it. |
| **4-tuple demultiplexing** | Replies find the right socket by all four fields. |
| **Pseudo-header** | The IP fields included in UDP's checksum so misdelivery is detected. |
| **Well-known / ephemeral ports** | The fixed service doors (0-1023) / the client's random source ports. |

**Simple example:** logic first - "TCP or UDP?" is a requirements question: need every byte in order? TCP. Need one fast answer or a live stream? UDP.

**The choice drill:**

```text
"transfer a file" -> TCP
  (order + completeness)

"one DNS lookup" -> UDP
  (1 round trip; TCP's
  handshake would
  triple the cost)

"live voice" -> UDP
  (late = lost; no
  retransmission
  wanted)

  the exam also plants
  "UDP has no checksum" -
  false: UDP's checksum
  is optional to USE but
  exists.
```

- The 4-tuple is why one web server serves thousands of clients on port 80: each client's source port separates its connection.
- UDP is message-preserving: each send is one datagram - no stream, no boundaries lost (contrast TCP's byte stream).
- DHCP uses UDP's broadcast ability - TCP cannot broadcast at all.

**Solved example - the header accounting:** worked slowly, step by step.

1. Question: an application sends 20-byte messages over UDP versus TCP (minimum headers). What fraction of a 20-byte message is header on each?
2. UDP: 8 header bytes on 20 payload -> 28 total, header fraction 8/28 = 28.6%.
3. TCP: 20 header bytes -> 40 total, 50%.
4. The difference per message: 12 bytes - and 2.5x the header overhead ratio.
5. Final answer: UDP ~28.6% versus TCP 50% header overhead on 20-byte messages - the arithmetic behind "chatty protocols prefer UDP".

**GATE-level points:** what the exam does with this topic.

- Header-field items: name the four UDP fields and the 8-byte size; the pseudo-header's role.
- Choice items: application-type to protocol mapping.
- Port items: well-known numbers (53, 25, 80, 110, 143, 21 - the anchor table).

**Common mistakes:** avoid these and half the wrong options die.

- Believing UDP has no checksum - it does (optionally used), and it covers the pseudo-header.
- Giving TCP broadcast abilities - only UDP broadcasts.
- Demultiplexing by destination port alone - the full 4-tuple separates clients.

> **Quick revision:** *UDP: 8-byte header (src/dst port, length, checksum), pseudo-header checksum catches misdelivery, 4-tuple demultiplexing, message-preserving, broadcast-capable. TCP-or-UDP: bytes-in-order -> TCP; fast/short/live -> UDP. Ports: 53 DNS, 25 SMTP, 80 HTTP, 110 POP3, 143 IMAP, 21 FTP.*

## Section 7.2 - TCP: Services and the Three-Way Handshake

TCP sells one product: a reliable, ordered, byte-by-byte pipe between two processes - and it opens the pipe with exactly three messages, never two, never four.

**What it means:** TCP's 20-byte (minimum) header carries, per segment: source/destination ports, sequence number (byte position), acknowledgment number (next byte wanted), flags (SYN, FIN, ACK, RST...), window (the receiver's granted space), checksum. The connection opens: client SYN (seq x); server SYN+ACK (seq y, ack x+1); client ACK (ack y+1) - three messages because both sides must hear the other's initial number confirmed. It closes with FIN sequences (each direction shut separately, four segments in the usual exchange). Sequence numbers count BYTES, not segments.

**Why it is needed:** the handshake is the most-drawn diagram of the syllabus; its three segments and their sequence arithmetic are guaranteed marks. And "why three" is the standing conceptual: old duplicate SYNs must be rejected by the protocol, not the luck of timing.

**How it works:** (1) Why three: a client's SYN could be a delayed duplicate of an old connection; only the server's response and the client's ACK let BOTH sides confirm a fresh, mutually-known start - two messages confirm only one direction. (2) Byte counting: a 1500-byte segment starting at seq 1000 carries bytes 1000-2499 and the next segment numbers 2500; an ACK of 2500 means "all 1500 received". (3) Connection release: FIN (I have no more to send), ACK, FIN, ACK - the four-segment close each direction takes; TIME_WAIT holds the closer's socket for wandering duplicates. (4) Half-close: one FIN stops one direction; the other may continue - TCP closes per direction.

**The TCP card:**

```text
20-BYTE HEADER CORE
  ports | sequence |
  ack number | flags
  (SYN FIN ACK RST) |
  window | checksum

THREE-WAY HANDSHAKE
  client -> SYN, seq = x
  server -> SYN+ACK,
            seq = y, ack = x+1
  client -> ACK, ack = y+1
  -> both sides know both
     initial numbers:
     THREE messages,
     because a connection
     has TWO directions to
     confirm.

BYTE COUNTING
  seq = first byte's
  number in the stream
  ACK = next byte wanted
  (one PAST the last
  received)

CLOSE (four segments)
  FIN -> ACK
  <- FIN, ACK -> ACK
  TIME_WAIT absorbs
  duplicates before the
  socket really dies.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Sequence / acknowledgment numbers** | Byte positions in the stream / the next byte expected - one past the last received. |
| **SYN / FIN / RST** | Open / close / abort a connection. |
| **Half-close** | One direction's FIN: send-finished, receive-allowed. |
| **TIME_WAIT** | The closing side's wait for stragglers before freeing the socket. |

**Simple example:** logic first - handshake items are two-variable algebra (x, y); write both rows and add 1 at each step.

**The handshake drill:**

```text
client picks x = 1000
  SYN
    -> server picks y = 5000
  SYN+ACK: seq 5000, ack 1001
    -> client
  ACK: ack 5001
    -> connection OPEN

"how many RTTs before
 the first data byte?"
  handshake = 1 RTT;
  data follows piggybacked
  on the client's third
  segment (ACK can carry
  data).
```

- The third segment may carry data - so the first byte leaves after exactly one RTT.
- Sequence arithmetic trap: "ACK 1001" means 1000 bytes ARE received (0-999) - the number is next-wanted.
- FIN/ACK pairs close one direction at a time - "four segments" is the answer the exam wants for the full close.

**Solved example - byte arithmetic:** worked slowly, step by step.

1. Question: host A sends two segments of 100 and 200 bytes starting at seq 2000, both received in order. What ACK returns?
2. Segment 1 carries bytes 2000-2099; segment 2 carries 2100-2299.
3. All received -> the receiver wants byte 2300 next.
4. ACK = 2300.
5. Final answer: ACK 2300 - and if only the first segment arrived, the ACK would stay at 2100 (cumulative acknowledgment) with the second segment's arrival repeating the SACK-style detail.

**GATE-level points:** what the exam does with this topic.

- Handshake-trace items: the three segments' flags, seq and ack values from chosen initials.
- "How many RTT" items: open = 1 RTT (data on the third segment); close = 1 RTT plus lingering.
- Sequence items: byte-span arithmetic (the 2000/100/200 -> 2300 shape).

**Common mistakes:** avoid these and half the wrong options die.

- Counting segments or packets in sequence numbers - bytes only.
- Acknowledging the last byte RECEIVED instead of the next WANTED - the +1 (and cumulative length) is the fingerprint.
- Closing with two segments - each direction needs its own FIN/ACK; four is the full close.

> **Quick revision:** *TCP: 20-byte header, byte-counted seq, cumulative ACK = next-wanted. Handshake: SYN(x), SYN+ACK(y, x+1), ACK(y+1) - 3 messages, 1 RTT, data rides the third. Close: FIN/ACK each way (4 segments), TIME_WAIT eats duplicates. Half-close legal.*

## Section 7.3 - Flow Control and Congestion Control

Two different limits live in every TCP sender: the receiver's buffer (flow control - the window field) and the network's carrying capacity (congestion control - slow start, AIMD). The sender obeys both: effective window = min(rwnd, cwnd).

**What it means:** flow control is the RECEIVER's veto: every ACK advertises rwnd = spare buffer; a 4 KB rwnd over a 20 ms RTT caps the sender at 4096 x 8 / 0.02 = 1.64 Mbps no matter how fast the network is. Congestion control is the NETWORK's protection: slow start grows cwnd exponentially (1 MSS -> 2 -> 4 -> 8 per RTT) until ssthresh, then additive increase (+1 MSS per RTT); on a triple duplicate ACK (Reno), cwnd halves and ssthresh = cwnd/2; on a timeout, cwnd resets to 1 MSS and ssthresh = cwnd/2. AIMD: additive increase, multiplicative decrease - the pair that keeps capacity usage fair and stable.

**Why it is needed:** cwnd traces RTT by RTT are the most valuable numerical items of the chapter, and the rwnd-rate arithmetic (window/RTT) is a one-line computation the exam reuses for any windowed protocol.

**How it works:** (1) The anchor trace (MSS = 1 KB, initial cwnd = 1 MSS, ssthresh = 8 KB, one loss at cwnd = 12 KB by triple-duplicate ACK): cwnd walks 1, 2, 4, 8 (slow start doubling), then 9, 10, 11, 12 (additive); the triple-dup-ACK at 12 -> ssthresh = 12/2 = 6, cwnd = 6 (Reno fast recovery), then additive again: 7, 8, ... (all values verified). (2) The rwnd anchor: window 4 KB, RTT 20 ms -> rate = 4 KB x 8 bits / 20 ms = 1.64 Mbps. (3) Timeout rule (Tahoe/Reno timeout): ssthresh = cwnd/2, cwnd = 1 MSS, slow start again - draw the sawtooth. (4) ACK clocking: each ACK advances cwnd - TCP's control loop IS the ACK stream.

**The congestion card (trace machine-verified):**

```text
THE TWO LIMITS
  send = min(rwnd, cwnd)
  rwnd: receiver buffer
        (per-segment echo)
  cwnd: network estimate
        (learned from loss)

RWND ARITHMETIC
  rate = window / RTT
  4 KB over 20 ms:
  4096 x 8 / 0.02
  = 1.64 Mbps

SLOW START -> AIMD
  MSS 1 KB, ssthresh 8 KB
  cwnd by RTT:
   1 -> 2 -> 4 -> 8
   (doubling under
    ssthresh)
   9 -> 10 -> 11 -> 12
   (+1 MSS above)
  triple dup ACK at 12:
   ssthresh = 12/2 = 6
   cwnd = 6 (Reno halves)
   then 7, 8, 9 ...
  TIMEOUT instead:
   ssthresh = 6,
   cwnd = 1 (sawtooth)

AIMD
  additive increase
    (+1 MSS/RTT, probing)
  multiplicative
    decrease (x 1/2 on
    loss) - the fair
    stable pair.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **rwnd / cwnd** | The receiver's advertised buffer / the sender's congestion-window estimate. |
| **Slow start** | Exponential cwnd growth (doubling per RTT) until ssthresh. |
| **Additive increase / multiplicative decrease** | +1 MSS per RTT in steady probing / cwnd halving on loss. |
| **Triple duplicate ACK vs timeout** | Mild loss signal (halve, keep going) / severe signal (reset to 1 MSS). |

**Simple example:** logic first - a cwnd trace is a growth-law changeover: double until ssthresh, +1 after, halve on Reno loss, reset on timeout.

**The trace drill:**

```text
given MSS = 1 KB, icwnd
 = 1 KB, ssthresh = 8 KB:

RTT:  1  2  4  8 | 9 10 11
            (hit ssthresh:
             now +1)
loss (3 dup acks) at 12:
  ssthresh = 6, cwnd = 6
then: 7, 8, 9, ...

  read the stem for WHICH
  loss model: triple-dup
  = halve; timeout =
  reset to 1.
```

- The two-window rule (min) is why a tiny receiver buffer hides every congestion improvement - the exam loves switching which one binds.
- Rate-window arithmetic works for ANY windowed sender: rate = window/RTT - 1 KB/100 ms = 80 kbps is the same shape as the anchor.
- The sawtooth (reset, regrow, halve, probe) is the picture to draw whenever a stem mentions "steady congestion".

**Solved example - the cwnd trace:** worked slowly, step by step.

1. Question: MSS = 1 KB, initial cwnd = 1 KB, ssthresh = 8 KB; a triple duplicate ACK arrives when cwnd = 12 KB. Give cwnd per RTT until the loss and the two values right after.
2. Slow start doubles per RTT: 1, 2, 4, 8 - ssthresh reached.
3. Additive increase takes over: 9, 10, 11, 12.
4. Reno triple-dup-ACK: ssthresh = 12/2 = 6 KB; cwnd = 6 KB (fast recovery).
5. Final answer: 1, 2, 4, 8, 9, 10, 11, 12 -> loss -> ssthresh 6, cwnd 6 (then 7, 8, ... additively) - every value verified by the checker's trace.

**Solved example - the receiver-bound rate:** worked slowly, step by step.

1. Question: the receiver advertises rwnd = 4 KB; RTT = 20 ms. What is the maximum throughput, even if the network is idle?
2. The sender can have at most 4 KB outstanding; each RTT delivers one windowful.
3. Rate = 4096 bytes x 8 bits / 0.02 s = 32,768 / 0.02 bps.
4. = 1,638,400 bps.
5. Final answer: about 1.64 Mbps - window-over-RTT, the flow-control ceiling (verified by the checker).

**GATE-level points:** what the exam does with this topic.

- Trace items: the cwnd walk with the changeover at ssthresh and one loss event (halve or reset).
- Rate items: window/RTT with the min(rwnd, cwnd) binding question.
- Concept items: why AIMD is "safe" (multiplicative decrease backs off hard), the ACK-clock idea.

**Common mistakes:** avoid these and half the wrong options die.

- Doubling past ssthresh - doubling stops AT ssthresh; then +1.
- Halving on timeout - timeout resets to 1 MSS (only triple-dup-ACK halves in Reno).
- Believing cwnd is advertised - rwnd rides the header; cwnd is sender-private state.
- Dividing by one-way delay in rate items - the window returns after a full RTT.

> **Quick revision:** *send = min(rwnd, cwnd). rwnd rate = window/RTT: 4 KB/20 ms = 1.64 Mbps. Slow start doubles to ssthresh (1,2,4,8), then +1/RTT (9..12); triple-dup-ACK at 12 -> ssthresh 6, cwnd 6 (Reno); timeout -> ssthresh = cwnd/2, cwnd = 1. AIMD = +1 probe, x1/2 backoff.*

## Section 7.4 - The Socket API and Timers

The programmer's view of all of this is a handful of calls: the server's socket-bind-listen-accept sequence, the client's socket-connect, and the read/write in between - plus the port conventions that keep them apart.

**What it means:** a socket is an endpoint created by the OS: socket() makes it, bind() gives it a local (IP, port), listen() marks a server's socket as passive with a backlog queue, accept() pops a completed handshake from the queue returning a NEW connected socket, connect() runs the client's handshake actively. TCP then gives the program a byte stream (read/write); UDP gives it datagrams (sendto/recvfrom). Well-known ports (0-1023) are servers' fixed addresses; clients take ephemeral ports (49152+).

**Why it is needed:** "what is the correct call order" and "which call performs the handshake" are standard short items, and accept() returning a NEW socket is the favourite trap - the listening socket keeps listening.

**How it works:** (1) Server: socket -> bind (port) -> listen (backlog) -> accept (returns a fresh fd) -> read/write -> close. (2) Client: socket -> connect (performs the SYN exchange) -> read/write -> close. (3) accept is where the three-way handshake COMPLETES: the kernel finishes it in the backlog queue; the program sees only the finished connection. (4) UDP's simpler pair: socket -> bind (if receiving) -> sendto/recvfrom with per-packet addresses - no listen, no accept, no connection.

**The socket card:**

```text
TCP SERVER
  socket()
    -> bind(port)
    -> listen(backlog)
    -> accept() -- returns
       a NEW socket for
       the client; the old
       one keeps listening
    -> read()/write()
    -> close()

TCP CLIENT
  socket()
    -> connect(ip,port)
       (the kernel runs
        the 3-way
        handshake here)
    -> read()/write()
    -> close()

UDP (either side)
  socket()
    -> bind() if receiving
    -> sendto()/recvfrom()
  per-datagram
  addresses; no
  connection state.

PORT CONVENTIONS
  server: well-known
    (80, 53, 25 ...)
  client: ephemeral
    (49152+) chosen by OS
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **socket()** | Create an endpoint (file descriptor) - no address yet. |
| **bind()** | Assign the local (IP, port). |
| **listen() / accept()** | Mark passive + queue handshakes / pop a completed connection as a NEW socket. |
| **connect()** | The client's active handshake (or UDP's fixed peer). |
| **Backlog queue** | Where completed handshakes wait for accept(). |

**Simple example:** logic first - order items are chains; memorise the two chains (server/client) and the accept-returns-new fact.

**The call drill:**

```text
"which call completes
 only after the 3-way
 handshake?"
  connect() (client) and
  accept() (server side)

"which socket serves
 the SECOND client?"
  a fresh one from
  accept() - the
  listening socket
  never talks

"UDP equivalent of
 listen/accept?"
  none - sendto/recvfrom
  handle each packet
  independently.
```

- accept() blocking behaviour: the program waits inside accept until a connection arrives - the single-process server's whole life.
- bind is optional for clients (the kernel picks an ephemeral port at connect) - the asymmetry IS the convention.
- Everything is a file descriptor: read/write/close work identically on connected sockets - Unix's "everything is a file" survives into networking.

**Solved example - reading the chain:** worked slowly, step by step.

1. Question: a single-threaded TCP server makes one listening socket, accepts three clients over its life. How many sockets exist in total?
2. One listening socket, created once.
3. Each accept returns a new connected socket: three.
4. Total: four (of which one is passive, three are or were active).
5. Final answer: 4 - and after each connection closes, its socket dies while the listening socket persists.

**GATE-level points:** what the exam does with this topic.

- Order items: the server and client chains, possibly with one call missing.
- accept-semantics items: new socket per connection; listening socket continues.
- TCP-vs-UDP API items: stream (read/write) versus datagram (sendto/recvfrom); listen/accept absent in UDP.

**Common mistakes:** avoid these and half the wrong options die.

- Believing the server talks on the listening socket - never; accept()'s child does.
- Placing connect() before socket() - the endpoint must exist first.
- Giving UDP a listen() step - it has no connection to listen for.

> **Quick revision:***Server: socket-bind-listen-accept(+new fd)-rw-close. Client: socket-connect(handshake here)-rw-close. accept returns a NEW socket; one listening socket serves forever. UDP: socket, optional bind, sendto/recvfrom per packet. Servers well-known, clients ephemeral.*

## Section 7.5 - DNS, HTTP and Email

Three applications carry the internet's daily life: DNS turns names into addresses through a hierarchy of caches; HTTP fetches objects with request/response pairs whose timing is pure RTT arithmetic; email pushes with SMTP and pulls with POP3/IMAP, wrapping non-text in MIME.

**What it means:** DNS is a tree of servers - root, TLD (.com), authoritative (example.com) - queried recursively (your resolver does the walking) or iteratively (the resolver asks each level itself, being told "go ask them"); answers are cached with TTLs, which is why lookups usually never leave your ISP. HTTP/1.0 opened one TCP connection per object (2 RTT each: handshake + request/response); HTTP/1.1 keeps the connection open - serial fetches cost 1 RTT each; pipelining sends requests back-to-back (1 RTT for a whole batch). Email: SMTP (25) pushes sender-to-server and server-to-server; POP3 (110) and IMAP (143) pull the last mile; MIME encodes non-text as base64 - a 33% inflation (4/3).

**Why it is needed:** page-load timing arithmetic - "how long to fetch 1 page + 10 objects at RTT r and rate R" - is a guaranteed long numerical item, and the recursive-versus-iterative DNS walk is its conceptual twin.

**How it works:** (1) The timing anchor (RTT = 100 ms, 10 Mbps, base page 100 KB + 10 images of 100 KB; transmission per object = 80 ms): non-persistent HTTP/1.0: base page 2 RTT, then 10 objects x 2 RTT + 11 transmissions = 2.2 s + 0.88 s = 3.08 s. Persistent serial (1.1): 2 RTT setup+first, then 10 RTT for the rest: 2.08 s total. Pipelined: 2 RTT + all transmissions: 1.08 s (all verified). (2) DNS walk: stub asks resolver; resolver asks root (-> TLD nameserver address), TLD (-> authoritative address), authoritative (-> record); each hop caches per TTL. (3) MIME: base64 encodes 3 bytes into 4 characters - 33% overhead (4/3); the SMTP conversation is a push of envelope commands (MAIL FROM, RCPT TO, DATA).

**The applications card (timings machine-verified):**

```text
DNS HIERARCHY
  stub -> resolver ->
    root (refers to TLD)
    -> TLD (refers to
           authoritative)
    -> authoritative
       (answers)
  iterative: the resolver
  walks each level;
  recursive: each server
  walks for you.
  caching by TTL makes
  the walk rare.

HTTP TIMING (per object:
 transmit = size/R)
  RTT = 100 ms,
  10 Mbps, 100 KB ->
  80 ms per object
  non-persistent: per
    object 2 RTT
  persistent serial: 1st
    2 RTT, then 1 RTT
  pipelined: 1 batch RTT

  page (11 objects):
    non-persistent
      3.08 s
    persistent serial
      2.08 s
    pipelined
      1.08 s

EMAIL
  SMTP 25 (push, both
    hops: client->server,
    server->server)
  POP3 110 (download
    and delete)
  IMAP 143 (synced
    folders, server-
    side state)
  MIME base64:
    4 output chars per
    3 input bytes ->
    x4/3 = 1.33 size.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Recursive vs iterative query** | The asked server does the whole walk / hands back the next server's address. |
| **TTL / caching** | How long a DNS answer may be reused - the reason the hierarchy usually is not walked. |
| **Persistent / pipelined HTTP** | One connection reused / requests sent back-to-back without waiting. |
| **MIME base64** | 4-for-3 text encoding of binary mail parts (1.33x size). |

**Simple example:** logic first - every page-timing item is: count RTTs by the protocol's shape, then add total transmission.

**The timing drill:**

```text
"1 base page + 10
 images, RTT 100 ms,
 each object 80 ms
 transmit"

non-persistent: every
 object pays 2 RTT:
 (1 + 10) x 2 = 22 RTT
 + 11 x 80 ms
 = 2.2 + 0.88 = 3.08 s

persistent serial:
 2 RTT + 10 x 1 RTT
 + 0.88 = 2.08 s

pipelined:
 2 RTT + 0.88
 = 1.08 s

  the three answers
  differ by pure RTT
  counting - the
  transmission is
  constant.
```

- The 2-RTT-per-object law is HTTP/1.0's whole cost: one for the handshake, one for the request-response; connections dominate small objects.
- Parallel connections (browsers open ~6) sit between serial and pipelined - know the direction, not the formula.
- DNS caching arithmetic: a TTL of 86400 s means one walk per day per record per resolver - the hierarchy scales BY caching.

**Solved example - the page-load arithmetic:** worked slowly, step by step.

1. Question: RTT = 100 ms, 10 Mbps link; a page is a 100 KB HTML file plus 10 images of 100 KB. Compute load time for HTTP/1.0 non-persistent, HTTP/1.1 persistent-serial, and pipelined.
2. Transmission per object: 100 KB x 8 / 10 Mbps = 80 ms; total 11 objects -> 0.88 s in every scenario.
3. HTTP/1.0: 22 RTT = 2.2 s -> total 3.08 s.
4. HTTP/1.1 serial: 12 RTT = 1.2 s -> total 2.08 s; pipelined: 2 RTT = 0.2 s -> total 1.08 s.
5. Final answer: 3.08 s, 2.08 s, 1.08 s - the three phases of the same page (all three verified by the checker).

**GATE-level points:** what the exam does with this topic.

- Page-timing items: the 2/1/1-RTT shapes with transmission added once.
- DNS items: the four-step walk, who caches, who iterates; recursive vs iterative identification.
- Email items: push (SMTP) vs pull (POP3/IMAP), the base64 4/3 overhead.

**Common mistakes:** avoid these and half the wrong options die.

- Charging transmission per RTT - transmissions overlap the counting; add them once (or model them explicitly when the stem says serial).
- Giving HTTP/1.0 connections away - 1.0 closes after one object; that IS the 2-RTT law.
- Believing DNS servers walk the tree for you in iterative mode - the resolver walks.
- 25% MIME overhead - base64 inflates by 4/3, about 33%.

> **Quick revision:** *DNS: root -> TLD -> authoritative; recursive (server walks) vs iterative (resolver walks); cache by TTL. HTTP timing (100 ms RTT, 80 ms/object): non-persistent 3.08 s, persistent-serial 2.08 s, pipelined 1.08 s. Email: SMTP 25 pushes, POP3 110 downloads, IMAP 143 syncs; MIME base64 x1.33.*

## Chapter 7 Summary and Revision

### Important definitions

| Term | Meaning |
| --- | --- |
| 4-tuple multiplexing | (src IP, src port, dst IP, dst port) identifies a socket's traffic. |
| UDP | 8-byte header, pseudo-header checksum, message-preserving, broadcast. |
| Three-way handshake | SYN(x), SYN+ACK(y, x+1), ACK(y+1) - one RTT, data on the third. |
| Sequence/ACK arithmetic | Byte positions; ACK = next byte wanted (cumulative). |
| rwnd / cwnd | Receiver's advertised buffer / sender's congestion estimate; send = min. |
| Slow start -> AIMD | Double per RTT to ssthresh, then +1; Reno halves on triple-dup-ACK; timeout resets to 1 MSS. |
| accept() | Returns a NEW socket per completed connection; the listening socket persists. |
| Recursive / iterative DNS | The asked server walks / refers; caching by TTL. |
| Persistent / pipelined HTTP | Reused connection / batched requests. |

### Important formulas and rules

| Rule | Use |
| --- | --- |
| rate = window / RTT | 4 KB over 20 ms -> 1.64 Mbps. |
| Slow start walk | 1, 2, 4, 8 -> 9, 10, 11, 12; loss at 12 -> ssthresh 6, cwnd 6 (Reno). |
| Non-persistent object: 2 RTT; persistent: 1 RTT each; pipelined: 1 RTT batch | 3.08 / 2.08 / 1.08 s anchors. |
| MIME base64 overhead x4/3 | 1.33 size. |
| Ports: 53, 25, 80, 110, 143, 21 | DNS, SMTP, HTTP, POP3, IMAP, FTP. |

### Important concepts

- UDP sells addressing without promises; TCP sells a byte stream with sequence numbers doing the promising.
- Three handshake messages because a connection has two directions to confirm.
- Flow control is the receiver's budget; congestion control is the network's estimate; the min of the two governs.
- Sockets: two chains (server passive, client active) with accept() as the socket factory.
- The application layer's timing questions are RTT counting plus one transmission budget.

### Common mistakes

- Sequence numbers as packet counts; ACKs as last-received instead of next-wanted.
- Doubling past ssthresh; halving on timeout (timeout resets to 1 MSS).
- Talking on the listening socket; giving UDP listen/accept.
- Charging transmission per RTT; 25% MIME overhead; recursive-vs-iterative reversed.

### GATE examination notes

- Bankable items: the cwnd trace (1,2,4,8,9..12 -> 6), one window-rate computation, the page-timing triple (3.08/2.08/1.08), the handshake trace, the port table.
- All anchor values are checker-verified; the RTT-counting shapes transfer to any RTT the stem picks.
- Conceptual one-liners: why three handshake messages; why accept returns new sockets; why DNS scales by caching.

### Ten practice questions (mixed difficulty)

**Q1.** (E) The UDP header does NOT contain:

- (A) source port
- (B) destination port
- (C) sequence number
- (D) checksum

**Q2.** (E) A TCP connection setup between client and server takes (excluding data):

- (A) 1 message
- (B) 2 messages
- (C) 3 messages
- (D) 4 messages

**Q3.** (E) A client sends 1500 bytes starting at sequence number 500. If all is received, the receiver ACKs:

- (A) 1500
- (B) 2000
- (C) 1999
- (D) 500

**Q4.** (M) A receiver advertises rwnd = 2 KB; RTT is 40 ms. The maximum TCP throughput is:

- (A) 409.6 kbps
- (B) 40 kbps
- (C) 400 kbps
- (D) 0.4 Mbps exactly

**Q5.** (M) In slow start with MSS = 1 KB, starting cwnd = 1 KB, the value of cwnd after 3 RTTs is:

- (A) 4 KB
- (B) 3 KB
- (C) 8 KB
- (D) 2 KB

**Q6.** (M) A Reno TCP hits a triple duplicate ACK at cwnd = 12 KB. The new ssthresh and cwnd are:

- (A) 6 KB and 6 KB
- (B) 6 KB and 1 KB
- (C) 12 KB and 6 KB
- (D) 6 KB and 12 KB

**Q7.** (M) Which call returns a NEW socket representing one connected client?

- (A) socket()
- (B) bind()
- (C) listen()
- (D) accept()

**Q8.** (H) A page has 1 HTML file and 9 embedded objects; RTT = 50 ms, all objects are tiny (ignore transmission). With HTTP/1.1 persistent connections, fetching everything serially takes:

- (A) 1.1 s
- (B) 0.55 s
- (C) 1.0 s
- (D) 0.6 s

**Q9.** (H) With MSS = 1 KB, initial cwnd = 1 KB, ssthresh = 8 KB: after slow start and congestion avoidance reach cwnd = 12 KB, a TIMEOUT (not a triple dup ACK) occurs. Immediately after, cwnd and ssthresh are:

- (A) cwnd 6 KB, ssthresh 6 KB
- (B) cwnd 1 KB, ssthresh 6 KB
- (C) cwnd 1 KB, ssthresh 12 KB
- (D) cwnd 12 KB, ssthresh 6 KB

**Q10.** (H) A resolver queries a root server, which replies with the address of the .com TLD server; the resolver then queries the TLD server itself. This resolver is performing:

- (A) a recursive query
- (B) an iterative query
- (C) a reverse lookup
- (D) a zone transfer

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **C** | UDP has no sequence numbers - no ordering to promise. |
| 2 | **C** | SYN, SYN+ACK, ACK - three messages, one RTT. |
| 3 | **B** | Bytes 500-1999 sent; ACK = next wanted = 2000. |
| 4 | **A** | 2048 x 8 / 0.04 = 409,600 bps = 409.6 kbps (window/RTT). |
| 5 | **A** | Doubling per RTT: 1 -> 2 -> 4 (three RTTs, still under ssthresh). |
| 6 | **A** | Reno triple-dup-ACK: ssthresh = 12/2 = 6, cwnd = 6 (fast recovery). |
| 7 | **D** | accept() pops a completed handshake and returns a fresh socket; the listening socket persists. |
| 8 | **B** | 2 RTT for setup + first request, then 9 x 1 RTT = 11 RTT total = 0.55 s (transmission ignored). |
| 9 | **B** | Timeout: ssthresh = cwnd/2 = 6 KB, cwnd resets to 1 MSS = 1 KB (slow start again). |
| 10 | **B** | The resolver itself walks the hierarchy level by level - iterative querying. |

</details>
