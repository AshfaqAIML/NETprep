/**
 * NETPrep UGC-NET original practice bank — Paper II, Unit P2-U09
 * Data Communication and Computer Networks — Batch B3 (questions 120-128).
 *
 * All questions are original practice material authored for NETPrep.
 */

import type { UgcQuestion } from '../types'

export const questions: UgcQuestion[] = [
  {
    code: 'UGC-P2-U09-120',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'IP Addressing and Routing',
    subtopic: 'Link-state routing with OSPF',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'hard',
    cognitiveSkill: 'understand',
    presentationType: 'text',
    questionText:
      'Which statement correctly describes the operation of a link-state routing protocol such as OSPF?',
    options: {
      A: 'Each router periodically sends its complete routing table to directly connected neighbours and recomputes routes with the Bellman-Ford algorithm.',
      B: 'Each router receives complete AS-level paths to destination prefixes from its neighbours and picks among them by applying administrative policy.',
      C: 'The network establishes a virtual circuit for every flow, and routers forward packets along the reserved circuits.',
      D: 'Each router floods link-state advertisements describing its links, builds an identical topology database, and computes shortest paths with the Dijkstra algorithm.',
    },
    correctAnswer: 'D',
    explanation:
      'In link-state routing every router describes its directly attached links and their costs in link-state advertisements, floods them reliably throughout the routing area, and stores them in an identical link-state database; each router then runs the Dijkstra shortest-path-first algorithm over that map to build its own routing table. Option A describes distance-vector routing (as in RIP), option B describes the path-vector protocol BGP used between autonomous systems, and option C describes circuit switching, which is a switching technique, not a routing algorithm.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; OSPF operation was checked against standard link-state routing descriptions.',
    tags: ['routing', 'ospf', 'link-state'],
    learningObjective:
      'Describe the LSA-flooding and Dijkstra-based operation of link-state routing.',
    batch: 'P2-U09-B3',
  },
  {
    code: 'UGC-P2-U09-121',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Transport and Application Protocols',
    subtopic: 'Choosing UDP vs TCP',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'easy',
    cognitiveSkill: 'evaluate',
    presentationType: 'text',
    questionText:
      'A live voice-over-IP application tolerates the loss of a few audio samples but is seriously degraded by delay and jitter. Which transport protocol should the application use, and why?',
    options: {
      A: 'TCP, because retransmitting every lost packet guarantees the best voice quality.',
      B: 'TCP, because its congestion control keeps one-way delay low on busy links.',
      C: 'UDP, because it guarantees that every packet arrives within a fixed delay bound.',
      D: 'UDP, because it has no connection setup and no retransmission or ordering overhead, so audio samples are played as they arrive.',
    },
    correctAnswer: 'D',
    explanation:
      'Real-time voice prefers timely delivery to completeness: a retransmitted sample arrives far too late to be played, so TCP with its connection setup, retransmissions, in-order delivery and congestion control only adds delay and jitter. UDP hands each sample to the network immediately, and the application simply skips samples that never arrive. Note that option C is still wrong: UDP guarantees nothing at all — it merely avoids adding delay, it does not bound it.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original scenario written for NETPrep; UDP and TCP service properties were checked against standard transport-layer descriptions.',
    tags: ['udp', 'tcp', 'transport-layer'],
    learningObjective:
      'Judge which transport protocol suits a delay-sensitive real-time application.',
    batch: 'P2-U09-B3',
  },
  {
    code: 'UGC-P2-U09-122',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Transport and Application Protocols',
    subtopic: 'TCP three-way handshake',
    questionType: 'sequence',
    responseType: 'single',
    marks: 2,
    difficulty: 'easy',
    cognitiveSkill: 'remember',
    presentationType: 'text',
    questionText:
      'A client opens a TCP connection to a listening server. Which option lists the segments exchanged during connection establishment in the correct order?',
    options: {
      A: 'Client sends SYN, then server sends SYN + ACK, then client sends ACK',
      B: 'Client sends SYN, then server sends ACK, then client sends SYN + ACK',
      C: 'Client sends ACK, then server sends SYN, then client sends SYN + ACK',
      D: 'Client sends SYN + ACK, then server sends SYN, then client sends ACK',
    },
    correctAnswer: 'A',
    explanation:
      'TCP connection establishment is the three-way handshake: the client first sends a SYN segment carrying its initial sequence number x; the server replies with a single SYN + ACK segment carrying its own initial sequence number y and acknowledgment number x + 1; finally the client sends an ACK with acknowledgment number y + 1. After these three exchanges both sides have synchronised sequence numbers in both directions and data transfer may begin. The other options split, invert or shuffle these steps and would leave at least one direction unsynchronised.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original sequencing question written for NETPrep; the handshake steps were checked against the standard TCP connection-establishment procedure.',
    tags: ['tcp', 'three-way-handshake', 'transport-layer'],
    learningObjective: 'Order the segments of the TCP three-way handshake.',
    batch: 'P2-U09-B3',
  },
  {
    code: 'UGC-P2-U09-123',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Transport and Application Protocols',
    subtopic: 'Well-known application ports',
    questionType: 'match',
    responseType: 'single',
    marks: 2,
    difficulty: 'easy',
    cognitiveSkill: 'remember',
    presentationType: 'table',
    tableMarkdown: `| List-I (Protocol) | List-II (Default port) |
| --- | --- |
| 1. HTTP | 25 |
| 2. SMTP | 53 |
| 3. DNS | 80 |
| 4. HTTPS | 443 |`,
    questionText:
      'Match each application protocol in List-I with its default (well-known) port number in List-II, and select the option that shows the correct mapping.',
    options: {
      A: '1-25, 2-80, 3-443, 4-53',
      B: '1-80, 2-53, 3-25, 4-443',
      C: '1-443, 2-25, 3-80, 4-53',
      D: '1-80, 2-25, 3-53, 4-443',
    },
    correctAnswer: 'D',
    explanation:
      'The standard well-known ports are HTTP on 80, SMTP on 25 for mail transfer, DNS on 53 (used for queries over UDP and zone transfers over TCP) and HTTPS on 443 for HTTP over TLS. Thus the mapping is 1-80, 2-25, 3-53, 4-443. Option B assigns SMTP 53 and DNS 25, option C swaps HTTP with HTTPS, and option A scrambles all four assignments.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original matching question written for NETPrep; the port numbers were checked against the standard IANA well-known port assignments.',
    tags: ['ports', 'application-protocols', 'dns'],
    learningObjective:
      'Match common application protocols with their default port numbers.',
    batch: 'P2-U09-B3',
  },
  {
    code: 'UGC-P2-U09-124',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Transport and Application Protocols',
    subtopic: 'DHCP DORA sequence',
    questionType: 'sequence',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'understand',
    presentationType: 'text',
    questionText:
      'A freshly connected host has no IPv4 configuration and uses DHCP to obtain one. Which option lists the DHCP messages exchanged, in the correct order?',
    options: {
      A: 'Discover, then Request, then Offer, then Acknowledge',
      B: 'Discover, then Offer, then Request, then Acknowledge',
      C: 'Offer, then Discover, then Acknowledge, then Request',
      D: 'Request, then Offer, then Discover, then Acknowledge',
    },
    correctAnswer: 'B',
    explanation:
      'The exchange is remembered by the acronym DORA: the client first broadcasts DHCPDISCOVER to locate servers, one or more servers answer with DHCPOFFER carrying a proposed address and lease terms, the client broadcasts DHCPREQUEST accepting one of the offers, and the chosen server confirms with DHCPACK, after which the host may use the address for the lease period. The other orders cannot occur: a server cannot offer before it has been discovered, and it cannot acknowledge before the client has requested.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original sequencing question written for NETPrep; the DHCP message order was checked against the standard DORA exchange description.',
    tags: ['dhcp', 'dora', 'application-protocols'],
    learningObjective: 'Order the four DHCP messages of the DORA exchange.',
    batch: 'P2-U09-B3',
  },
  {
    code: 'UGC-P2-U09-125',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Network Security and Cryptography',
    subtopic: 'Symmetric vs asymmetric cryptography',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'easy',
    cognitiveSkill: 'remember',
    presentationType: 'text',
    questionText:
      'Which statement correctly contrasts symmetric-key and asymmetric-key (public-key) cryptography?',
    options: {
      A: 'Symmetric cryptography encrypts with the sender\'s public key and decrypts with the private key, whereas asymmetric cryptography uses one shared secret key for both operations.',
      B: 'Symmetric cryptography uses a single shared secret key for both encryption and decryption, whereas asymmetric cryptography encrypts with the recipient\'s public key and decrypts with the recipient\'s private key.',
      C: 'Symmetric cryptography requires a separate key pair for every pair of communicating users, whereas asymmetric cryptography requires only one key per user.',
      D: 'Symmetric cryptography is used only for key exchange, whereas asymmetric cryptography is used only for digital signatures.',
    },
    correctAnswer: 'B',
    explanation:
      'Symmetric ciphers such as AES use one shared secret key for both directions: they are fast but create the key-distribution problem. Asymmetric systems such as RSA use a mathematically related public/private key pair — anyone may encrypt to the recipient with the public key, and only the recipient can decrypt with the private key. Option A reverses the two schemes, option C states the key counts backwards (asymmetric cryptography needs a pair of keys per user), and option D is false because in practice public-key methods transport session keys while symmetric ciphers carry the bulk data.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; key properties were checked against standard symmetric and public-key cryptography descriptions.',
    tags: ['network-security', 'cryptography', 'public-key'],
    learningObjective:
      'State how key usage differs in symmetric and asymmetric cryptography.',
    batch: 'P2-U09-B3',
  },
  {
    code: 'UGC-P2-U09-126',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Network Security and Cryptography',
    subtopic: 'Digital signatures',
    questionType: 'assertion-reason',
    responseType: 'single',
    marks: 2,
    difficulty: 'hard',
    cognitiveSkill: 'analyse',
    presentationType: 'text',
    questionText:
      'Consider the following statements about digital signatures. Assertion (A): Signing a message digest with the sender\'s private key allows anyone who holds the sender\'s public key to verify both the integrity and the origin of the message. Reason (R): Only the holder of the private key can produce a signature that verifies under the corresponding public key, and any alteration of the message changes the digest. Which of the following is correct?',
    options: {
      A: 'Both A and R are true, and R is the correct explanation of A.',
      B: 'Both A and R are true, but R is not the correct explanation of A.',
      C: 'A is true, but R is false.',
      D: 'A is false, but R is true.',
    },
    correctAnswer: 'A',
    explanation:
      'Both statements are true, and together they establish the claim in A. The signer hashes the message and encrypts the digest with the private key; any verifier decrypts the signature with the public key and compares it with a freshly computed digest. Integrity follows because any change to the message changes the digest, and origin (together with non-repudiation) follows because only the private-key holder can produce a signature that verifies under the matching public key. Note that this mechanism provides no confidentiality, since the message itself still travels in the clear.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original assertion-reason question written for NETPrep; the signature mechanism was checked against standard public-key cryptography descriptions.',
    tags: ['network-security', 'digital-signatures', 'cryptography'],
    learningObjective:
      'Explain how private-key signing with public-key verification yields integrity and origin assurance.',
    batch: 'P2-U09-B3',
  },
  {
    code: 'UGC-P2-U09-127',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Network Security and Cryptography',
    subtopic: 'Firewall types',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'evaluate',
    presentationType: 'text',
    questionText:
      'A campus gateway must block one specific external website for all users, allow internal users to browse the rest of the web normally, admit external replies only for connections that internal users initiated, and log which internal machine contacted which site. Which firewall design meets all of these requirements?',
    options: {
      A: 'A stateless packet-filtering router that decides each packet only from its source and destination addresses and port numbers.',
      B: 'Personal firewalls installed separately on every internal machine.',
      C: 'A stateful inspection firewall at the gateway that maintains a table of established connections, enforces the site-block rule, and logs all permitted flows.',
      D: 'An antivirus gateway that scans all incoming email attachments for malware.',
    },
    correctAnswer: 'C',
    explanation:
      'Only a stateful inspection firewall tracks the state of every TCP/UDP flow in a connection table, so it can admit inbound packets that belong to an internally initiated connection while rejecting unsolicited ones; its rule set blocks the prohibited site and its logging records every permitted flow. A stateless packet filter cannot distinguish a reply from a new inbound connection without opening broad port ranges, personal firewalls are host-local and cannot enforce one campus-wide policy, and an antivirus gateway inspects file content rather than controlling network access.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original scenario written for NETPrep; firewall capabilities were checked against standard network-security descriptions.',
    tags: ['network-security', 'firewalls'],
    learningObjective:
      'Select the firewall technology that satisfies state tracking, filtering and logging requirements.',
    batch: 'P2-U09-B3',
  },
  {
    code: 'UGC-P2-U09-128',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Web Technologies',
    subtopic: 'Roles of HTML, CSS and JavaScript',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'easy',
    cognitiveSkill: 'remember',
    presentationType: 'table',
    tableMarkdown: `| Task on a web page | Technology to assign |
| --- | --- |
| P. Marking up headings, paragraphs, lists and links | ? |
| Q. Setting colours, fonts and the page layout | ? |
| R. Validating a form and reacting to button clicks in the browser | ? |`,
    questionText:
      'Three client-side web technologies must be assigned to the tasks listed in the table. Which option assigns HTML, CSS and JavaScript to the tasks P, Q and R correctly?',
    options: {
      A: 'P - CSS, Q - JavaScript, R - HTML',
      B: 'P - HTML, Q - JavaScript, R - CSS',
      C: 'P - HTML, Q - CSS, R - JavaScript',
      D: 'P - JavaScript, Q - HTML, R - CSS',
    },
    correctAnswer: 'C',
    explanation:
      'HTML is the structural markup language that defines page elements such as headings, paragraphs, lists and links; CSS is the stylesheet language that controls presentation — colours, fonts, spacing and layout; and JavaScript is the client-side scripting language that manipulates the document object model to validate forms and respond to events such as button clicks. Therefore P-HTML, Q-CSS, R-JavaScript is the correct assignment; the other options merely permute the three roles. Server-side scripting languages, by contrast, run on the server before a page reaches the browser.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original matching question written for NETPrep; the division of roles was checked against standard client-side web-technology descriptions.',
    tags: ['web-technologies', 'html', 'css', 'javascript'],
    learningObjective:
      'Assign HTML, CSS and JavaScript to their roles in building a web page.',
    batch: 'P2-U09-B3',
  },
]
