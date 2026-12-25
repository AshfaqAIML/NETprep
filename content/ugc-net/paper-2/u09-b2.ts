/**
 * CS Prep UGC-NET original practice bank — Paper II, Unit P2-U09
 * Data Communication and Computer Networks — Batch B2 (questions 111-119).
 *
 * All questions are original practice material authored for CS Prep.
 */

import type { UgcQuestion } from '../types'

export const questions: UgcQuestion[] = [
  {
    code: 'UGC-P2-U09-111',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'MAC and LAN Technologies',
    subtopic: 'CSMA-CD minimum frame size',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'hard',
    cognitiveSkill: 'apply',
    presentationType: 'text',
    questionText:
      'A half-duplex Ethernet operates at 10 Mbps, and the worst-case round-trip propagation time (the slot time) is 51.2 microseconds. So that a station is guaranteed to still be transmitting when a collision signal returns, the minimum frame size must equal the transmission rate multiplied by the slot time. What is the minimum frame size in bits?',
    options: {
      A: '256 bits',
      B: '64 bits',
      C: '1024 bits',
      D: '512 bits',
    },
    correctAnswer: 'D',
    explanation:
      'At 10 Mbps a station transmits 10 bits per microsecond, so during the 51.2 microsecond slot time it sends $10 \\times 51.2 = 512$ bits. A shorter frame could finish before the collision signal returns, and the collision would go undetected — this is why classic Ethernet enforces a minimum frame of 512 bits, that is 64 bytes. Option A (256 bits) covers only the one-way propagation delay, option C (1024 bits) doubles the slot time, and option B (64) is the well-known minimum expressed in bytes rather than bits.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original calculation written for CS Prep; the minimum frame size was recomputed by the bank validator from the transmission rate and slot time.',
    verification: {
      kind: 'math',
      expression: '10 * 51.2',
      expected: 512,
      note: '10 Mbps = 10 bits per microsecond; 10 × 51.2 µs = 512 bits.',
    },
    tags: ['mac', 'csma-cd', 'ethernet', 'calculation'],
    learningObjective:
      'Derive the minimum CSMA/CD frame size from the transmission rate and the slot time.',
    batch: 'P2-U09-B2',
  },
  {
    code: 'UGC-P2-U09-112',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'MAC and LAN Technologies',
    subtopic: 'CSMA-CA on wireless LANs',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'understand',
    presentationType: 'text',
    questionText:
      'Why do IEEE 802.11 wireless LANs use CSMA/CA with interframe spaces, random backoff and acknowledgements instead of the CSMA/CD used by classical Ethernet?',
    options: {
      A: 'A wireless station can always detect collisions while transmitting, but avoidance simply reacts faster than detection.',
      B: 'Collisions cannot corrupt 802.11 frames because forward error correction repairs them at the receiver.',
      C: 'A wireless radio cannot reliably detect a collision while it is transmitting, and a receiver may miss a transmission the sender cannot sense, so collisions are avoided by backoff and confirmed by an acknowledgement.',
      D: '802.11 interfaces run full duplex, so a collision can never occur in the first place.',
    },
    correctAnswer: 'C',
    explanation:
      'Most 802.11 radios are half duplex: while transmitting, the station cannot hear another station because its own signal dominates, and the hidden-terminal problem means the sender may sense an idle medium even though a distant station interferes at the receiver. Collision detection is therefore unreliable, so 802.11 avoids collisions using interframe spaces and random backoff (optionally RTS/CTS) and detects lost frames through link-layer acknowledgements. Option A contradicts the radio physics, option B confuses error repair with collision prevention, and option D is false because stations share one channel half duplex.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for CS Prep; the CSMA/CA rationale was checked against the IEEE 802.11 medium-access description.',
    tags: ['mac', 'csma-ca', 'wireless'],
    learningObjective:
      'Explain why wireless LANs must avoid collisions rather than detect them.',
    batch: 'P2-U09-B2',
  },
  {
    code: 'UGC-P2-U09-113',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'MAC and LAN Technologies',
    subtopic: 'Transparent switching and learning',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'apply',
    presentationType: 'text',
    questionText:
      'A layer-2 switch has just booted with an empty forwarding table. It receives a frame on port 1; the frame has source MAC address S and destination MAC address D, and D does not appear in the table. What does the switch do?',
    options: {
      A: 'It records D against port 1 and forwards the frame out of every port, including port 1.',
      B: 'It discards the frame silently, because the destination is unknown.',
      C: 'It broadcasts a query frame to all attached hosts, asking which port leads to D.',
      D: 'It records S against port 1 and floods the frame out of every port except port 1.',
    },
    correctAnswer: 'D',
    explanation:
      'A transparent switch learns from the SOURCE address of every incoming frame, so it records that S lies behind port 1. Because the destination D is unknown, it floods the frame out of all ports except the incoming port, which still guarantees delivery to D; when D replies, the switch learns the port leading to D and later forwards unicasts directly. Option A learns from the wrong field, option B would break connectivity for unknown destinations, and option C confuses switch behaviour with ARP, which is a layer-3 mechanism run by hosts, never by switches.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original scenario written for CS Prep; switch learning and flooding behaviour was checked against standard transparent-switching descriptions.',
    tags: ['lan', 'switching', 'bridges'],
    learningObjective:
      'Predict how a learning switch treats a frame whose destination is unknown.',
    batch: 'P2-U09-B2',
  },
  {
    code: 'UGC-P2-U09-114',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'MAC and LAN Technologies',
    subtopic: 'VLANs and broadcast domains',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'easy',
    cognitiveSkill: 'understand',
    presentationType: 'text',
    questionText:
      'All machines of a college are attached to one physical switch, but the network administrator must ensure that layer-2 broadcast frames (for example ARP or DHCP broadcasts) of the Finance section never reach the HR section. Which switch feature accomplishes this?',
    options: {
      A: 'Enable the Spanning Tree Protocol on the switch.',
      B: 'Place the Finance and HR ports in separate VLANs on the switch.',
      C: 'Enable port security so that each port accepts only one MAC address.',
      D: 'Configure all ports for full-duplex operation.',
    },
    correctAnswer: 'B',
    explanation:
      'A VLAN partitions one physical switch into several isolated broadcast domains: a broadcast sent in the Finance VLAN is forwarded only to that VLAN member ports, so it never reaches HR ports, and communication between the two VLANs must pass through routing. The Spanning Tree Protocol only blocks redundant links to prevent loops, port security only limits which MAC addresses may use a port, and full-duplex mode merely disables CSMA/CD collision detection. None of these contains broadcast traffic.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for CS Prep; VLAN broadcast-domain behaviour was checked against standard LAN-switching descriptions.',
    tags: ['lan', 'vlan'],
    learningObjective:
      'State how VLANs separate broadcast domains on a single physical switch.',
    batch: 'P2-U09-B2',
  },
  {
    code: 'UGC-P2-U09-115',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'MAC and LAN Technologies',
    subtopic: 'Token passing access',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'understand',
    presentationType: 'text',
    questionText:
      'Which property most clearly distinguishes a token-passing medium access control method from CSMA/CD?',
    options: {
      A: 'A station may transmit only while it holds the token, so collisions do not occur and the maximum time a ready station must wait is bounded.',
      B: 'A station transmits whenever it senses the medium idle and resolves collisions by binary exponential backoff.',
      C: 'Token passing works only on a bus topology, whereas CSMA/CD works only on a star topology.',
      D: 'Token passing is more efficient than CSMA/CD under every load condition, including very light load.',
    },
    correctAnswer: 'A',
    explanation:
      'In token passing a small control frame circulates and grants exclusive transmission permission, so stations never collide and the worst-case access delay can be computed from the token rotation time — access is deterministic. CSMA/CD, described in option B, is contention-based and probabilistic: under heavy load repeated collisions make the delay unbounded. Option C is false because token rings exist while classical Ethernet also ran on a bus, and option D is false because at very light load a station must still wait for the token to come around, which wastes time compared with transmitting at once.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for CS Prep; token-passing access properties were checked against standard medium-access-control descriptions.',
    tags: ['mac', 'token-passing', 'lan'],
    learningObjective:
      'Contrast deterministic token-passing access with contention-based CSMA/CD.',
    batch: 'P2-U09-B2',
  },
  {
    code: 'UGC-P2-U09-116',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'IP Addressing and Routing',
    subtopic: 'Subnetting with IPv4',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'apply',
    presentationType: 'text',
    questionText:
      'An organisation subnets the block 192.168.20.0/24 by applying the mask 255.255.255.192 (a /26 prefix) to every subnet. How many usable host addresses does one such subnet provide?',
    options: {
      A: '64 usable host addresses',
      B: '32 usable host addresses',
      C: '62 usable host addresses',
      D: '126 usable host addresses',
    },
    correctAnswer: 'C',
    explanation:
      'A /26 mask leaves $32 - 26 = 6$ bits for the host part, giving $2^6 = 64$ addresses per subnet. The all-zeros host address names the subnet itself and the all-ones host address is the directed broadcast, so $64 - 2 = 62$ addresses remain usable by hosts. Option A (64) forgets these two reserved addresses, option B (32) corresponds to the five host bits of a /27, and option D (126) is the count for a /25 with seven host bits.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original calculation written for CS Prep; the usable-host count was recomputed by the bank validator from the /26 host-bit count.',
    verification: {
      kind: 'math',
      expression: 'pow(2, 6) - 2',
      expected: 62,
      note: 'Host bits = 32 − 26 = 6; usable hosts = 2^6 − 2.',
    },
    tags: ['subnetting', 'ip-addressing', 'calculation'],
    learningObjective:
      'Count the usable host addresses of a subnet from its mask.',
    batch: 'P2-U09-B2',
  },
  {
    code: 'UGC-P2-U09-117',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'IP Addressing and Routing',
    subtopic: 'Count-to-infinity and split horizon',
    questionType: 'assertion-reason',
    responseType: 'single',
    marks: 2,
    difficulty: 'hard',
    cognitiveSkill: 'analyse',
    presentationType: 'text',
    questionText:
      'Consider the following statements about distance-vector routing. Assertion (A): The split-horizon rule forbids a router from advertising a route back out of the interface through which that route was learned. Reason (R): Readvertising a route towards its source lets adjacent routers echo a failed route back and forth while repeatedly increasing its metric, which is the count-to-infinity problem. Which of the following is correct?',
    options: {
      A: 'Both A and R are true, and R is the correct explanation of A.',
      B: 'Both A and R are true, but R is not the correct explanation of A.',
      C: 'A is true, but R is false.',
      D: 'A is false, but R is true.',
    },
    correctAnswer: 'A',
    explanation:
      'Both statements are true. If router X learns "network N is reachable via neighbour Y" and advertises that route back to Y, Y can be fooled into believing X has an independent path to N. When N dies, X and Y keep swapping the route with metrics 4, 5, 6, ... each time, each thinking the other still reaches N — the classic count-to-infinity loop. Split horizon removes precisely this reverse advertisement, so R describes the exact failure mode that the rule in A exists to break, making R the correct explanation of A.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original assertion-reason question written for CS Prep; split horizon and count-to-infinity behaviour were checked against standard distance-vector routing descriptions.',
    tags: ['routing', 'distance-vector', 'count-to-infinity'],
    learningObjective:
      'Link the split-horizon rule to the count-to-infinity problem it prevents.',
    batch: 'P2-U09-B2',
  },
  {
    code: 'UGC-P2-U09-118',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Congestion Control',
    subtopic: 'Token bucket burst length',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'hard',
    cognitiveSkill: 'apply',
    presentationType: 'text',
    questionText:
      'A token bucket has a capacity of 3 MB, is refilled at a steady rate of 1 MB per second, and starts full. The attached interface can transmit at up to 4 MB per second. For how long can the interface sustain transmission at the full 4 MB per second rate?',
    options: {
      A: '0.75 seconds',
      B: '3 seconds',
      C: '1 second',
      D: '1.33 seconds',
    },
    correctAnswer: 'C',
    explanation:
      'While transmitting at 4 MB/s the bucket drains at the net rate of $4 - 1 = 3$ MB/s, because new tokens keep arriving at 1 MB/s. The 3 MB capacity is therefore consumed in $3 \\div 3 = 1$ second, after which the interface can continue only at the 1 MB/s token rate. Option A (0.75 s) divides the capacity by the full drain rate ($3 \\div 4$), option B (3 s) divides by the refill rate alone ($3 \\div 1$), and option D (1.33 s) swaps capacity and drain rate ($4 \\div 3$).',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original calculation written for CS Prep; the burst duration was recomputed by the bank validator from the token-bucket capacity and the two rates.',
    verification: {
      kind: 'math',
      expression: '3 / (4 - 1)',
      expected: 1,
      note: 'Burst duration = capacity ÷ (drain rate − fill rate) = 3 ÷ 3.',
    },
    tags: ['congestion-control', 'token-bucket', 'calculation'],
    learningObjective:
      'Compute the maximum burst duration supported by a token bucket.',
    batch: 'P2-U09-B2',
  },
  {
    code: 'UGC-P2-U09-119',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Congestion Control',
    subtopic: 'TCP slow start and AIMD',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'apply',
    presentationType: 'text',
    questionText:
      'A TCP connection begins with congestion window cwnd = 1 MSS and slow-start threshold ssthresh = 8 MSS. Every segment sent is acknowledged in time and no loss occurs. How does cwnd evolve as the connection proceeds?',
    options: {
      A: 'It grows by exactly one MSS in every RTT from the very beginning.',
      B: 'It doubles in every RTT during slow start until it reaches ssthresh, and afterwards it grows additively by one MSS per RTT in congestion avoidance.',
      C: 'It doubles in every RTT for the entire lifetime of the connection.',
      D: 'It is reset to 1 MSS after every RTT in which no loss occurs.',
    },
    correctAnswer: 'B',
    explanation:
      'During slow start each arriving acknowledgement enlarges the window, so cwnd grows exponentially — 1, 2, 4, 8 MSS over successive RTTs. When cwnd reaches the threshold of 8 MSS, slow start ends and congestion avoidance (the additive part of AIMD) begins: the window grows by one MSS per RTT, that is 9, 10, 11, ... until loss is detected, at which point multiplicative decrease halves it. Option A describes additive increase from the start, option C wrongly keeps exponential growth forever, and option D states the opposite of what happens.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for CS Prep; slow-start and congestion-avoidance growth rules were checked against standard TCP congestion-control descriptions.',
    tags: ['tcp', 'congestion-control', 'slow-start'],
    learningObjective:
      'Trace congestion-window growth from slow start into congestion avoidance.',
    batch: 'P2-U09-B2',
  },
]
