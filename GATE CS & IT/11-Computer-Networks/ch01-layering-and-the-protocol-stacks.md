# Chapter 1 - Layering and the Protocol Stacks

> Subject: Computer Networks (Section 10 of the CS paper)
> Place in the textbook: Computer Networks Volume, Chapter 1 of 7
> Covers the official topic: principles of layering
> Prepared: 16 December 2026

A network is too complex for any single blueprint: cables that carry volts, adapters that draw frames, routers that read addresses, programs that speak names. Layering is the discipline that makes the monster tractable - give each job to exactly one layer, let each layer talk only to its two neighbours, and the whole system becomes a set of small, replaceable machines.

How this chapter works: four lessons. The three words that make layering precise (service, interface, protocol), then the OSI reference model - seven layers each with one job you can say in a sentence. Then the TCP/IP stack, which is what actually runs, and the hourglass shape that explains why the internet replaced protocols above and below without ever touching IP. And finally encapsulation: how a message becomes a segment becomes a packet becomes a frame, and the address pairs that ride along.

Prerequisites: none - this is the entry chapter of the volume. The exam habit for this chapter: name the layer, name its protocol data unit, name its address - GATE asks the mapping, and every number in the arithmetic card of Section 1.4 was re-computed by the project's checker before printing.

## Section 1.1 - Services, Interfaces and Protocols

Before the stack, the vocabulary. A layer is a machine with a contract, and the contract has three parts - what it does for the layer above (the service), how you must address it (the interface), and how its two remote copies agree to do the work (the protocol).

**What it means:** a service is what a layer offers upward - the data-link layer offers "I will hand your frame to the next machine, maybe intact"; the transport layer offers "I will give your process a reliable pipe". An interface (or SAP - service access point) is the point of contact: the port number where the transport service is consumed, the socket address an application calls. A protocol is the peer-to-peer agreement between two copies of the SAME layer on different machines: the format of a TCP segment, the rules of a DNS query. Protocols are between peers; services are between neighbours.

**Why it is needed:** every architecture question GATE asks resolves onto this triangle. "Is TCP a service or a protocol?" - a protocol (between peer transport entities) that implements a service (reliable byte pipe) for applications above. Confusing the vertical relation (service) with the horizontal one (protocol) is the root error the options exploit.

**How it works:** (1) The layer above sends a service primitive - request, and later gets a response (the four primitives: request, indication, response, confirm). (2) The layer below executes by exchanging messages with its peer using its protocol. (3) The peer's layer delivers upward by indication. (4) The service hides the protocol entirely: an application asks TCP for a connection without knowing a three-way handshake exists.

**The contract card:**

```text
THE THREE WORDS
  SERVICE    what a layer does for the
             layer ABOVE it
             (vertical, local)
  INTERFACE  the door the service is
             consumed at - the SAP:
             port numbers, socket
             addresses
  (SAP)
  PROTOCOL   the rules two REMOTE copies
             of the same layer follow
             (horizontal, end-to-end)

SERVICE PRIMITIVES (4)
  request     -->      N+1 asks N to work
  indication  -->  N tells the REMOTE N+1
  response    -->  remote N+1 answers
  confirm     -->      N tells N+1: done

WHY IT HOLDS THE STACK TOGETHER
  protocols may be swapped
  (IPv4 -> IPv6) while the service
  above is untouched: only the
  interface must stay compatible.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Service** | What a layer provides to the layer above - a promise, not a mechanism. |
| **Service access point (SAP)** | The address where a service is consumed: a port for transport, a socket for applications. |
| **Protocol** | The message formats and rules two peer entities of the same layer use to cooperate. |
| **Service primitive** | One of the four commands (request/indication/response/confirm) that crosses an interface. |
| **Peer entities** | Two copies of the same layer on different machines that run the same protocol. |

**Simple example:** logic first - a GATE item here is a classification: given a sentence, which of the three words is it describing?

**Classifying the three words:**

```text
"TCP offers a reliable byte
 stream to applications"
  -> SERVICE (upward promise)

"The FTP client reads port 21
 on the server"
  -> INTERFACE (a SAP door)

"A TCP segment carries a
 sequence number echoed in
 every ACK"
  -> PROTOCOL (peer agreement)
```

- The same thing can be all three at once: TCP is a protocol to the remote TCP, a service to the browser, and an interface to the OS as port numbers.
- Connection-oriented services still exist in a connectionless layer stack - the service type is a choice, not forced by the layer position.
- Protocol vs service is the most examined single line of the whole chapter: peers run protocols, neighbours buy services.

**Solved example - the swap question:** worked slowly, step by step.

1. Question: IPv6 replaces IPv4 at the network layer. Which layers must change their protocols, assuming the transport service must stay identical?
2. Identify who talks to IPv4: below it (data link adapters) and above it (TCP, UDP) - the interface between network and transport is what must stay compatible.
3. IPv4 and IPv6 are peer protocols at the SAME layer; the change is inside the layer, invisible as a service.
4. So no transport-protocol change is needed (TCP runs over both); the data-link frames now carry a different EtherType; address formats change at the interface.
5. Final answer: nothing above the network layer changes its protocol - the service contract survives; only the network-layer protocol and the interfaces to it adapt (this is exactly how the internet migrated).

**GATE-level points:** what the exam does with this topic.

- Definition items: match "service / interface / protocol" to sentences; protocol is always between peers.
- Primitive items: which of the four primitives crosses which direction (request/confirm at the caller, indication/response at the callee).
- Design items: why layering at all - replaceability, decoupling, independent evolution - with the IPv6 example as the standing proof.

**Common mistakes:** avoid these and half the wrong options die.

- Calling a protocol "a service between peers" - a service is always vertical, between adjacent layers.
- Believing each layer needs a direct physical wire to its peer - peers communicate THROUGH the layers below, virtually.
- Mixing SAP with protocol address: the port is the interface address; the IP address below it belongs to another layer's contract.
- Treating service primitives as protocol messages - primitives never leave the machine.

> **Quick revision:** *Service = upward promise (vertical). Interface = SAP door (port, socket). Protocol = peer rules (horizontal, remote). Primitives: request, indication, response, confirm. Peers run protocols; neighbours buy services; swapping a protocol under a stable service is what lets the internet evolve.*

## Section 1.2 - The OSI Reference Model: Seven Layers, One Job Each

OSI is the map every network conversation is drawn on - not because the internet runs it, but because it names the jobs correctly and in the right order.

**What it means:** OSI orders the work from wire upward: physical (bits on the medium), data link (frames between neighbours), network (packets across many networks), transport (end-to-end delivery to a process), session (dialogue control), presentation (syntax: formats, encryption, compression), application (the user's networked programs). The rule of thumb you must internalise: layers 1-3 are hop by hop - they exist on every switch and router in the path; layers 4-7 are end to end - they exist only in the two communicating hosts.

**Why it is needed:** GATE asks "at which layer does X live?" constantly - a router is a question about layer 3, a switch about layer 2, a gateway about layer 4 and up. The seven jobs also justify the split of this volume's chapters: each later chapter is one OSI layer with its exam questions.

**How it works:** (1) Walk the jobs bottom-up once, saying each in a sentence: 1 moves bits, 2 moves frames to the next node, 3 moves packets to the destination host, 4 moves messages to the destination process, 5 manages the dialogue, 6 standardises the form, 7 does the work. (2) Attach the exam anchors: reliability at 4, routing at 3, MAC and framing at 2, modulation at 1. (3) Keep the mnemonic short: Please Do Not Throw Sausage Pizza Away.

**The seven-layer card:**

```text
OSI - BOTTOM TO TOP
 7 APPLICATION   user's network programs
                 (HTTP, SMTP, DNS ...)
 6 PRESENTATION  syntax: encoding,
                 compression, encryption
 5 SESSION       dialogue setup and
                 checkpoints
 4 TRANSPORT     process-to-process,
                 end-to-end; reliability
                 lives here (TCP, UDP)
 3 NETWORK       host-to-host across
                 networks; routing and
                 addressing (IP)
 2 DATA LINK     node-to-node frames;
                 framing, MAC, error
                 detection (Ethernet)
 1 PHYSICAL      raw bits on wires,
                 fibre, radio

THE GOLDEN DIVIDE
  layers 4-7: end systems only
  layers 1-3: every hop (each
    router re-runs 1-3)
  -> that is why reliability must
     be END-TO-END at 4: no single
     hop can guarantee it.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Physical layer** | Turns bits into signals and back; cables, encoding, bit rate. |
| **Data link layer** | Delivers frames between directly connected nodes; owns framing, MAC and error detection. |
| **Network layer** | Delivers packets host-to-host across interconnected links; owns logical addressing and routing. |
| **Transport layer** | Delivers data process-to-process, end to end; owns reliability, flow control, ports. |
| **Session / Presentation layers** | Dialogue control and data syntax (formats, encryption) - thin in the real internet. |
| **Gateway** | A device joining two different protocol stacks - operates above the network layer. |

**Simple example:** logic first - "which device works at which layer" is the most bankable family.

**The device-to-layer table:**

```text
DEVICE         OSI LAYER   EXAM SENTENCE
hub/repeater     1         repeats bits to
                           every port - one
                           collision domain
switch/bridge    2         learns MAC
                           addresses, filters
                           frames per port
router           3         forwards by IP
                           prefix, separates
                           broadcast domains
gateway          4+        translates between
                           protocols/stacks

  more separation power ->
  {hub < switch < router <
   gateway}
```

- A repeater has no addresses at all; a bridge has MAC addresses; a router has interfaces with IP addresses - the addressing rises with the layer.
- Switches forward FRAMES, routers forward PACKETS: the forwarding unit is the exam's fingerprint for the layer.
- Broadcast domains: broken by routers only - that pair of facts (hub: collisions; router: broadcasts) answers many counting questions in Chapter 4.

**Solved example - placing a function:** worked slowly, step by step.

1. Question: "Detecting and correcting a corrupted frame by retransmission" - which OSI layer's job?
2. Correction by retransmission is a data-link service for hop-by-hop media: the frame belongs to one link.
3. Note the contrast: transport also detects and retransmits - but end-to-end, for a process, over many hops.
4. The question says FRAME, the single-link word: layer 2.
5. Final answer: data link layer - and the distractor "transport" dies the moment you see "frame".

**GATE-level points:** what the exam does with this topic.

- Layer-identification items: given a duty (framing, routing, reliable pipe, encryption), name the layer.
- Device items: hub/switch/router/gateway placed on the ladder; each device's forwarding unit.
- End-to-end vs hop-by-hop items: which layers exist at intermediate routers (only 1-3).

**Common mistakes:** avoid these and half the wrong options die.

- Putting routing at layer 2 - switching is by MAC on ONE network; routing is by IP ACROSS networks.
- Giving encryption to the application - in OSI it is presentation's named job (in TCP/IP it drifts upward, but OSI items are asked against OSI).
- Believing a router executes the transport layer - routers run 1-3 only; transport lives in the two endpoints.
- Calling every box that joins networks a gateway - the exam grades hub < switch < router < gateway by layer.

> **Quick revision:** *OSI: 1 bits, 2 frames, 3 packets, 4 process-to-process, 5 dialogue, 6 syntax, 7 application. Devices: hub L1, switch L2, router L3, gateway L4+. Layers 1-3 hop-by-hop (in routers), 4-7 end-to-end (hosts only). Frame = L2 word, packet = L3 word, segment = L4 word.*

## Section 1.3 - The TCP/IP Stack and the Hourglass

The internet did not grow OSI's seven layers; it grew four - and the comparison, plus the famous waist of the hourglass, is a standing GATE item.

**What it means:** the TCP/IP model is (host) application, transport, internet, link, with a physical half-layer added in modern texts (5 layers). Application absorbs OSI's application+session+presentation; internet is OSI network; link covers data link (+ physical). IP sits at the waist: above it, wildly diverse applications (HTTP, mail, games); below it, wildly diverse technologies (Ethernet, Wi-Fi, fibre, satellite); in the middle, ONE narrow protocol every host must speak - that shape is the hourglass.

**Why it is needed:** "which model has how many layers, and what are they called" is asked directly; and the hourglass explains the deepest design fact of networking - IP over everything, everything over IP.

**How it works:** (1) Draw the correspondence: OSI 5-7 collapse into TCP/IP application; OSI 4 = transport; OSI 3 = internet; OSI 2 (+1) = link. (2) The waist argument: IP must be the ONLY network-layer protocol because forwarding is global - everyone must agree on the one protocol, so it must be narrow; above and below, competition is safe because conversion is local. (3) The PDU names that this volume uses from Chapter 3 onward: message (application), segment (transport), packet (datagram, network), frame (link), bit (physical).

**The stack card:**

```text
TCP/IP (5-LAYER READING)      OSI EQUIVALENT
5 application      HTTP, DNS,
                   SMTP, FTP        <- OSI 7+6+5
4 transport        TCP, UDP
                   (ports)           <- OSI 4
3 internet         IP, ICMP,
                   routing           <- OSI 3
2 link             Ethernet, Wi-Fi
                   (frames, MAC)     <- OSI 2
1 physical         bits/signals      <- OSI 1

PDU NAMES (MEMORISE - exam vocabulary)
  application: message
  transport:    segment
  network:      packet (datagram)
  data link:    frame
  physical:     bit

THE HOURGLASS
  wide top:    many applications
  narrow waist ONE protocol: IP
  wide bottom: many link/physical
               technologies
  -> replace above or below freely;
     the waist never moves.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **TCP/IP model** | The 4/5-layer stack the internet actually runs: application, transport, internet, link (+physical). |
| **Hourglass** | The many-above/one-in-the-middle/many-below shape centered on IP. |
| **Segment / Packet / Frame** | The transport / network / data-link protocol data units - the naming is itself an exam item. |
| **Best-effort delivery** | IP's service: it tries, but promises no reliability - the transport layer above adds it. |

**Simple example:** logic first - given a protocol, name the TCP/IP layer; given the layer, name the PDU.

**Protocol placement drill:**

```text
DNS lookup for an email
 attachment travels as:

 application   SMTP message (MIME)
 transport     TCP segments (port 25)
 internet      IP packets
 link          Ethernet frames

  each layer keeps its OWN
  header and its OWN unit:
  the unit names ARE the
  layer names on the wire.
```

- ICMP lives at the internet layer in the exam's answer - it is IP's companion, not a transport protocol.
- Ethernet spans the exam's "link layer"; Wi-Fi's 802.11 splits into MAC (link) and PHY (physical) - say "link" when asked for the TCP/IP layer.
- The PDU naming ladder (bit, frame, packet, segment, message) is worth one guaranteed mark - learn it as five fixed pairs.

**Solved example - counting the correspondence:** worked slowly, step by step.

1. Question: How many OSI layers does the TCP/IP application layer cover, and exactly which?
2. The internet's applications bundle their dialogue control (sessions) and their data formats (presentation) into the application programs themselves.
3. So TCP/IP's application layer absorbs OSI layers 5, 6 and 7.
4. Count: three.
5. Final answer: layers 5-7 (session, presentation, application) - and the mapping line "4=transport, 3=internet, 2=link" completes the table the exam quotes.

**GATE-level points:** what the exam does with this topic.

- Layer-count items: OSI 7, TCP/IP 4 (or 5 with physical) - state which counting the question is using.
- Correspondence items: match a TCP/IP layer to the OSI layers it covers.
- PDU-naming items: segment vs packet vs frame, asked as vocabulary.

**Common mistakes:** avoid these and half the wrong options die.

- Answering 4 for OSI or 7 for TCP/IP - the two counts (7 vs 4/5) are the trap every paper tries once.
- Putting TCP at the internet layer - TCP is transport; IP is internet; the names of the layers and protocols align perfectly.
- Calling ICMP transport because it sends messages - it is an internet-layer companion of IP.

> **Quick revision:** *TCP/IP: application (= OSI 5-7), transport (= 4), internet (= 3), link (= 2, + physical = 1). PDU: message, segment, packet, frame, bit. Hourglass: many above, ONE IP in the middle, many below. IP is best-effort; reliability is a transport add-on.*

## Section 1.4 - Encapsulation: How Data Gains Headers

The stack works by wrapping: each layer adds its header around the one above, the receiver strips in reverse order - and every address pair in the building belongs to exactly one layer.

**What it means:** an application hands a message to transport, which prepends a TCP/UDP header (ports) making a segment; the internet layer prepends an IP header (addresses) making a packet; the link layer adds its header and trailer (MAC addresses, checksum) making a frame. Each layer addresses ITS peers: MAC addresses are rewritten at every hop, IP addresses stay the same host-to-host, port numbers are chosen once at the endpoints.

**Why it is needed:** every "how many bytes reach the wire" and "which address changes across a router" question is answered by this picture - and the overhead arithmetic is a small, fully checkable computation the exam loves.

**How it works:** (1) Count headers at each level: TCP header 20 bytes (fixed part), IP header 20 bytes, Ethernet header 14 plus a 4-byte trailer (FCS). (2) The anchor computation: a 1400-byte application payload rides as 1400 + 20 = 1420-byte segment, + 20 = 1440-byte packet, + 14 + 4 = 1458-byte frame. (3) Efficiency = payload / frame = 1400/1458 = 96.0%. (4) Address pairs per layer: (source port, destination port) at 4, (source IP, destination IP) at 3, (source MAC, destination MAC) at 2 - and only the MAC pair changes per hop.

**The encapsulation card (numbers machine-verified):**

```text
ONE 1400-BYTE PAYLOAD, DRESSED
  application  message  = 1400 B
  + TCP header  20 B     (ports)
  = segment    1420 B
  + IP header   20 B     (addresses)
  = packet      1440 B
  + Eth header  14 B + FCS 4 B
  = frame       1458 B  (MACs)

EFFICIENCY
  1400 / 1458 = 96.0%

ADDRESS PAIRS (per layer)
  L4 ports: chosen at the ends,
     never change en route
  L3 IP:   host-to-host, same in
     every hop
  L2 MAC:  link-local, REWRITTEN
     at every router
  -> a traceroute is the IP
     address watching the MAC
     address change under it.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Encapsulation** | Each layer adding its own header (and trailer) around the layer above's PDU. |
| **Multiplexing / demultiplexing** | Many applications sharing one network by tagging data with ports; the receiver strips the tag to deliver. |
| **MTU** | Maximum transmission unit - the largest LINK-layer payload (1500 B for Ethernet); larger packets must fragment (Chapter 5). |
| **Header overhead** | The bytes the stack adds per PDU; payload efficiency = payload / total. |

**Simple example:** logic first - overhead questions are counting questions; draw the onion and add.

**The overhead ladder:**

```text
"An application sends 1400 B of
 data over Ethernet. How many
 bytes reach the wire, and what
 fraction is payload?"

  1400 + 20 + 20 + 14 + 4
  = 1458 bytes on the wire
  efficiency = 1400/1458
             = 96.0%

  the same payload over Wi-Fi
  or PPP collects a DIFFERENT
  link tax; the TCP and IP
  taxes are constant.
```

- Small payloads waste wire: at 80-byte payloads with a 20-byte header, efficiency drops to 80% (Chapter 2 quotes the ladder 80 / 90 / 98 for payloads 80 / 180 / 980).
- The router's job in this picture: strip the frame (read MACs), keep the packet (read IPs), re-frame for the next link - that is exactly "layers 1-3 at every hop".
- Demultiplexing fields: Ethernet's EtherType picks IP, IP's protocol field picks TCP (6) or UDP (17), the port picks the process - three keys in a row.

**Solved example - the wire-count computation:** worked slowly, step by step.

1. Question: a 1400-byte application message is sent over Ethernet using TCP/IP. Count the bytes on the wire and the payload efficiency.
2. Transport: 1400 + 20 (TCP) = 1420-byte segment.
3. Network: 1420 + 20 (IP) = 1440-byte packet.
4. Link: 1440 + 14 (header) + 4 (FCS) = 1458-byte frame.
5. Final answer: 1458 bytes on the wire; efficiency 1400/1458 = 96.0% (both re-computed by the project's checker).

**GATE-level points:** what the exam does with this topic.

- Overhead/efficiency items: add 20 + 20 + link tax, divide payload by total - a 30-second guaranteed mark.
- Address-change items: which addressing stays fixed end-to-end (ports, IPs) and which is per-hop (MACs).
- Demultiplexing items: the chain EtherType to protocol field to port number.

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting the Ethernet trailer - the link layer is the only one in this stack with a TRAILER (4-byte FCS), so "18" not "14" bytes of link tax.
- Believing the router rewrites IP addresses - routers forward by IP; they rewrite MACs; NAT boxes (Chapter 5) are the deliberate exception.
- Computing efficiency against the segment instead of the frame - the question asks what the WIRE carries.
- Adding headers twice on the return path - the reply re-encapsulates fresh; nothing is cached.

> **Quick revision:** *Encapsulation: +20 TCP, +20 IP, +14+4 Ethernet -> 1400-byte payload = 1458-byte frame, 96.0% efficiency. Ports: endpoint-fixed. IP: host-to-host fixed. MAC: rewritten every hop. Demux chain: EtherType -> protocol -> port. MTU 1500 B is Chapter 5's fragmentation story.*

## Chapter 1 Summary and Revision

### Important definitions

| Term | Meaning |
| --- | --- |
| Service | A layer's upward promise to the layer above (vertical, local). |
| Interface / SAP | The address where a service is consumed (port, socket). |
| Protocol | Peer-to-peer agreement between remote copies of one layer. |
| OSI model | Seven jobs in order: physical, data link, network, transport, session, presentation, application. |
| TCP/IP model | Application (OSI 5-7), transport, internet, link (+physical). |
| Hourglass | One protocol (IP) at the waist; many above, many below. |
| Encapsulation | Each layer wraps the layer above with its header; receiver unwraps in reverse. |
| MTU | Largest link-layer payload; 1500 B on classic Ethernet. |

### Important formulas and rules

| Rule | Use |
| --- | --- |
| Frame = payload + 20 (TCP) + 20 (IP) + 18 (Ethernet) | Wire-size and efficiency items. |
| Efficiency = payload / frame | 1400/1458 = 96.0%; 80/(80+20) = 80%; 980/1000 = 98%. |
| Layers 1-3 hop-by-hop; 4-7 end-to-end | Which devices run which layers. |
| PDU ladder | message, segment, packet, frame, bit (top to bottom). |

### Important concepts

- Peers run protocols; neighbours buy services - the triangle behind every "is it a service or a protocol" item.
- The golden divide: routers execute only layers 1-3; endpoints carry the end-to-end half - which is why reliability lives at transport.
- The hourglass: replace applications and link technologies freely; the waist (IP) never moves.
- The address pairs: ports and IPs are endpoint facts, MACs are per-hop facts; traceroute is the visible proof.

### Common mistakes

- Calling a protocol a service (peers vs neighbours).
- Assigning 4 or 7 to the wrong model (OSI 7, TCP/IP 4 or 5).
- Placing encryption at application, routing at layer 2, or ICMP at transport.
- Forgetting the 4-byte Ethernet trailer in wire counts.
- Believing a router's copies of the transport layer exist - only 1-3 do.

### GATE examination notes

- Expect one classification item (service/interface/protocol), one layer-placement item (device or function), and one overhead computation (efficiency to one decimal).
- The efficiency numbers 80% / 90% / 98% for 80 / 180 / 980-byte payloads with a 20-byte header recur as quick options - they were verified by the project's checker for this chapter.
- When a question mentions a unit (frame, packet, segment), that word IS the layer hint - read it before reading anything else.

### Ten practice questions (mixed difficulty)

**Q1.** (E) "The data link layer promises to deliver a frame to the next machine" describes a:

- (A) protocol between peers
- (B) service offered upward
- (C) service access point
- (D) routing algorithm

**Q2.** (E) In the OSI model, routing and logical addressing live at:

- (A) layer 2
- (B) layer 3
- (C) layer 4
- (D) layer 7

**Q3.** (E) The PDU name at the transport layer is:

- (A) frame
- (B) packet
- (C) segment
- (D) message

**Q4.** (M) A host sends a 1400-byte application message over Ethernet with TCP/IP. The size of the frame on the wire is:

- (A) 1420 bytes
- (B) 1440 bytes
- (C) 1454 bytes
- (D) 1458 bytes

**Q5.** (M) Which address pair changes at every router hop along the path?

- (A) source and destination ports
- (B) source and destination IP addresses
- (C) source and destination MAC addresses
- (D) the application layer MIME type

**Q6.** (M) The TCP/IP application layer covers which OSI layers?

- (A) only layer 7
- (B) layers 6 and 7
- (C) layers 5, 6 and 7
- (D) layers 4 through 7

**Q7.** (M) The receiver-side demultiplexing chain for a TCP segment inside an IP packet inside an Ethernet frame reads the headers in the order:

- (A) port, then protocol, then EtherType
- (B) EtherType, then protocol, then port
- (C) protocol, then EtherType, then port
- (D) EtherType, then port, then protocol

**Q8.** (H) A company replaces its Ethernet links with PPP links (2-byte header, 2-byte trailer) but changes nothing above the network layer. The wire size of the frame carrying that 1400-byte application message becomes:

- (A) 1424 bytes
- (B) 1444 bytes
- (C) 1458 bytes
- (D) 1440 bytes

**Q9.** (H) "The transport layer guarantees in-order delivery" is false for which protocol used at that layer in the TCP/IP stack?

- (A) TCP
- (B) UDP
- (C) both TCP and UDP
- (D) neither - no transport-layer protocol guarantees order

**Q10.** (H) An intermediate router between two hosts, both running TCP connections, contains running copies of:

- (A) layers 1 through 4
- (B) layers 1 through 3 only
- (C) layers 1 and 2 only
- (D) all seven layers

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | A promise made upward to the adjacent layer is a service; protocols are between remote peers. |
| 2 | **B** | The network layer (layer 3) owns logical addressing and routing. |
| 3 | **C** | The fixed PDU ladder: message, segment, packet, frame, bit. |
| 4 | **D** | 1400 + 20 (TCP) + 20 (IP) + 14 + 4 (Ethernet) = 1458 bytes (checker-verified). |
| 5 | **C** | MAC addresses are link-local and rewritten per hop; ports and IPs stay endpoint-fixed. |
| 6 | **C** | TCP/IP's application layer absorbs OSI session (5), presentation (6) and application (7). |
| 7 | **B** | EtherType selects IP, IP's protocol field selects TCP, the port selects the process - outward-in. |
| 8 | **B** | 1400 + 20 + 20 + 2 + 2 = 1444 bytes - only the link tax changed (20-byte header assumption on the payload preserved). |
| 9 | **B** | UDP provides no ordering, no reliability - it is the best-effort transport; TCP guarantees both. |
| 10 | **B** | Routers execute layers 1-3 only (physical, data link, network) - transport lives in the endpoints. |

</details>
