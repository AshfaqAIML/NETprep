/**
 * CS Prep UGC-NET original practice bank — Paper II, Unit P2-U09
 * Data Communication and Computer Networks — Batch B1 (questions 101-110).
 *
 * All questions are original practice material authored for CS Prep.
 */

import type { UgcQuestion } from '../types'

export const questions: UgcQuestion[] = [
  {
    code: 'UGC-P2-U09-101',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Network Architecture and OSI Model',
    subtopic: 'Transport layer functions',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'easy',
    cognitiveSkill: 'remember',
    presentationType: 'text',
    questionText:
      'Two application processes running on different hosts exchange a long message across the internet. Which OSI layer is responsible for end-to-end, process-to-process delivery of the complete message, including segmentation at the sender and reassembly at the receiver?',
    options: {
      A: 'Network layer — host-to-host delivery of packets with logical addressing and best-effort routing',
      B: 'Transport layer — process-to-process delivery with segmentation and reassembly',
      C: 'Data-link layer — hop-to-hop delivery of frames between adjacent nodes',
      D: 'Session layer — dialogue control and synchronisation between the two applications',
    },
    correctAnswer: 'B',
    explanation:
      'The transport layer (layer 4) provides end-to-end, process-to-process delivery: it uses port numbers to identify the communicating processes, splits the application message into segments at the sender and reassembles them in order at the receiver. The network layer only delivers packets host-to-host using IP addresses, the data-link layer moves frames over a single link between adjacent nodes, and the session layer manages the dialogue and synchronisation points without delivering data. Hence option B is correct.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for CS Prep; layer responsibilities were checked against the standard OSI reference-model description.',
    tags: ['osi-model', 'transport-layer'],
    learningObjective:
      'Identify the OSI layer responsible for process-to-process delivery of a complete message.',
    batch: 'P2-U09-B1',
  },
  {
    code: 'UGC-P2-U09-102',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Network Architecture and OSI Model',
    subtopic: 'Encapsulation and headers',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'understand',
    presentationType: 'text',
    questionText:
      'During encapsulation in the OSI model, most layers wrap the data received from the layer above with a header of control information. At which layer is BOTH a header and a trailer added around the data?',
    options: {
      A: 'Network layer, which adds an IP header and a frame check sequence trailer',
      B: 'Transport layer, which adds a header with port numbers and a checksum trailer',
      C: 'Data-link layer, which adds a MAC header and a frame check sequence trailer',
      D: 'Physical layer, which adds synchronisation bits before and after the data',
    },
    correctAnswer: 'C',
    explanation:
      'The data-link layer is the only layer that encapsulates with both a header and a trailer: the header carries source and destination MAC addresses with control fields, while the trailer carries the frame check sequence (typically a CRC) used for error detection. The transport and network layers add only headers — their checksums live inside the header — and the physical layer transmits the finished frame as signals without adding protocol encapsulation. Options A and B misplace the trailer, and option D confuses line coding with encapsulation.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original encapsulation question written for CS Prep; header and trailer placement was checked against standard data-link framing practice.',
    tags: ['osi-model', 'encapsulation', 'data-link'],
    learningObjective:
      'Recognise that the data-link layer is the only layer that adds both a header and a trailer.',
    batch: 'P2-U09-B1',
  },
  {
    code: 'UGC-P2-U09-103',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Network Architecture and OSI Model',
    subtopic: 'OSI vs TCP-IP layer mapping',
    questionType: 'assertion-reason',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'analyse',
    presentationType: 'text',
    questionText:
      'Consider the following statements about protocol-suite architecture. Assertion (A): In the TCP/IP protocol suite, the network access (link) layer performs the combined functions of the physical and the data-link layers of the OSI model. Reason (R): The TCP/IP suite was designed to treat everything below its internet layer as a single network interface whose internal structure is left unspecified. Which of the following is correct?',
    options: {
      A: 'Both A and R are true, and R is the correct explanation of A.',
      B: 'Both A and R are true, but R is not the correct explanation of A.',
      C: 'A is true, but R is false.',
      D: 'A is false, but R is true.',
    },
    correctAnswer: 'A',
    explanation:
      'Both statements are true. The four-layer TCP/IP model has a network access layer covering OSI layers 1 and 2, an internet layer matching OSI layer 3, a transport layer matching layer 4, and an application layer covering OSI layers 5 to 7. R states the design reason for this grouping: TCP/IP was built to run over any network technology, so it specifies only a single interface to whatever carries IP datagrams, merging physical and data-link concerns into one layer. Because R gives precisely this rationale, it is the correct explanation of A.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original assertion-reason question written for CS Prep; the OSI-to-TCP/IP layer mapping was checked against the standard four-layer TCP/IP model.',
    tags: ['osi-model', 'tcp-ip', 'network-architecture'],
    learningObjective:
      'Relate the TCP/IP layers to the OSI layers and justify the mapping.',
    batch: 'P2-U09-B1',
  },
  {
    code: 'UGC-P2-U09-104',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Network Architecture and OSI Model',
    subtopic: 'Protocol data units',
    questionType: 'match',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'analyse',
    presentationType: 'table',
    tableMarkdown: `| List-I (OSI layer) | List-II (Protocol data unit) |
| --- | --- |
| 1. Transport | a. Frame |
| 2. Network | b. Bits |
| 3. Data-link | c. Segment |
| 4. Physical | d. Packet |`,
    questionText:
      'Match each OSI layer in List-I with the protocol data unit it produces in List-II, and select the option that shows the correct mapping.',
    options: {
      A: '1-d, 2-c, 3-a, 4-b',
      B: '1-c, 2-d, 3-b, 4-a',
      C: '1-a, 2-d, 3-c, 4-b',
      D: '1-c, 2-d, 3-a, 4-b',
    },
    correctAnswer: 'D',
    explanation:
      'Protocol data units are named as data moves down the stack: the transport layer hands segments to the network layer, which wraps each segment in an IP header to form a packet (datagram); the data-link layer frames the packet by adding a MAC header and an FCS trailer; and the physical layer transmits the frame as a stream of bits. Thus the mapping is 1-c, 2-d, 3-a, 4-b. Option A swaps the segment and the packet, option B swaps the frame and the bits, and option C swaps the segment and the frame.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original matching question written for CS Prep; PDU names were checked against the standard OSI encapsulation terminology.',
    tags: ['osi-model', 'pdu', 'encapsulation'],
    learningObjective: 'Map OSI layers to their protocol data units.',
    batch: 'P2-U09-B1',
  },
  {
    code: 'UGC-P2-U09-105',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Network Architecture and OSI Model',
    subtopic: 'Connection-oriented vs connectionless service',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'understand',
    presentationType: 'text',
    questionText:
      'Which statement correctly describes packet forwarding in a connectionless (datagram) subnet?',
    options: {
      A: 'Each packet carries the complete destination address and is routed independently, so successive packets between the same two hosts may travel along different paths and may arrive out of order.',
      B: 'A virtual circuit is established before any data is sent, and every packet of the session follows the same fixed path through the network.',
      C: 'Each packet carries a circuit identifier instead of a destination address, and the network guarantees in-order delivery.',
      D: 'The complete message is stored in full at every intermediate node before it is forwarded to the next node.',
    },
    correctAnswer: 'A',
    explanation:
      'In a datagram (connectionless) subnet there is no setup phase: every packet carries the full destination address and each router forwards it independently, so packets may follow different routes and may arrive out of order, duplicated or lost; reordering is repaired at the destination if the transport service requires it. Option B describes a virtual-circuit subnet, option C describes the header and delivery guarantees of virtual circuits, and option D describes message switching, a different technique altogether.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for CS Prep; datagram and virtual-circuit service properties were checked against standard network-layer service descriptions.',
    tags: ['network-layer', 'datagram', 'virtual-circuit'],
    learningObjective:
      'Distinguish datagram service from virtual-circuit service and message switching.',
    batch: 'P2-U09-B1',
  },
  {
    code: 'UGC-P2-U09-106',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Physical Layer and Multiplexing',
    subtopic: 'Nyquist bit rate',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'apply',
    presentationType: 'mathematical',
    questionText:
      'A noiseless channel of bandwidth $B = 4000$ Hz uses a line coding scheme with $M = 16$ distinct signal levels. Using the Nyquist formula for the maximum data rate, $2B\\log_2(M)$ bits per second, what is the maximum data rate of the channel?',
    options: {
      A: '8000 bps',
      B: '32000 bps',
      C: '16000 bps',
      D: '64000 bps',
    },
    correctAnswer: 'B',
    explanation:
      'The Nyquist rate for a noiseless channel is $2B\\log_2 M$ bits per second. With $B = 4000$ Hz and $M = 16$ levels, $\\log_2 16 = 4$ bits are carried per signal element, so the rate is $2 \\times 4000 \\times 4 = 32000$ bps. Option A (8000 bps) uses the bandwidth alone as if one level carried one bit, option C (16000 bps) forgets the factor of 2, and option D (64000 bps) wrongly uses five bits per element as if there were 32 levels.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original calculation written for CS Prep; the Nyquist formula was evaluated independently by the bank validator.',
    verification: {
      kind: 'math',
      expression: '2 * 4000 * (log(16) / log(2))',
      expected: 32000,
      note: 'Nyquist: 2 × 4000 Hz × log2(16) = 2 × 4000 × 4.',
    },
    tags: ['physical-layer', 'nyquist', 'calculation'],
    learningObjective:
      'Compute the maximum Nyquist data rate from bandwidth and number of signal levels.',
    batch: 'P2-U09-B1',
  },
  {
    code: 'UGC-P2-U09-107',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Physical Layer and Multiplexing',
    subtopic: 'Shannon capacity',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'hard',
    cognitiveSkill: 'apply',
    presentationType: 'mathematical',
    questionText:
      'A noisy channel has bandwidth $B = 3000$ Hz and a signal-to-noise power ratio $S/N = 1023$. According to the Shannon capacity theorem, $C = B\\log_2(1 + S/N)$, what is the maximum error-free capacity of the channel?',
    options: {
      A: '60000 bps',
      B: '3000 bps',
      C: '30000 bps',
      D: '36000 bps',
    },
    correctAnswer: 'C',
    explanation:
      'Shannon capacity is $C = B\\log_2(1 + S/N) = 3000 \\times \\log_2(1 + 1023) = 3000 \\times \\log_2 1024 = 3000 \\times 10 = 30000$ bps, because $1024 = 2^{10}$. Option B (3000 bps) is just the bandwidth with the noise contribution ignored; option A (60000 bps) wrongly applies the factor 2 of the Nyquist formula; option D (36000 bps) comes from treating 1024 as $2^{12}$. The capacity depends only on bandwidth and the signal-to-noise ratio, not on the coding levels.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original calculation written for CS Prep; the Shannon capacity formula was evaluated independently by the bank validator.',
    verification: {
      kind: 'math',
      expression: '3000 * (log(1024) / log(2))',
      expected: 30000,
      note: 'Shannon: 3000 Hz × log2(1 + 1023) = 3000 × 10.',
    },
    tags: ['physical-layer', 'shannon-capacity', 'calculation'],
    learningObjective:
      'Compute Shannon capacity from bandwidth and signal-to-noise ratio.',
    batch: 'P2-U09-B1',
  },
  {
    code: 'UGC-P2-U09-108',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Data Link Layer and Error Control',
    subtopic: 'Hamming codes',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'hard',
    cognitiveSkill: 'apply',
    presentationType: 'mathematical',
    questionText:
      'A single-error-correcting Hamming code with $r$ parity bits and $m$ data bits must satisfy the Hamming bound $2^r \\ge m + r + 1$. If the code uses $r = 4$ parity bits, what is the maximum number of data bits $m$ that can be protected?',
    options: {
      A: '16 data bits',
      B: '12 data bits',
      C: '15 data bits',
      D: '11 data bits',
    },
    correctAnswer: 'D',
    explanation:
      'Substituting $r = 4$ into the bound gives $2^4 = 16 \\ge m + 4 + 1 = m + 5$, so $m \\le 16 - 5 = 11$ data bits; the full codeword is then $m + r = 15$ bits long. Option A (16) is just $2^r$ itself, option B (12) forgets the "+1" of the inequality, and option C (15) subtracts the 1 but forgets the four parity positions. Hence the maximum is 11 data bits.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original calculation written for CS Prep; the Hamming bound was evaluated independently by the bank validator.',
    verification: {
      kind: 'math',
      expression: 'pow(2, 4) - 4 - 1',
      expected: 11,
      note: 'Hamming bound: 2^4 − 4 − 1 = 11 data bits.',
    },
    tags: ['data-link', 'error-control', 'hamming-code', 'calculation'],
    learningObjective:
      'Apply the Hamming bound to find the maximum number of data bits for a given number of parity bits.',
    batch: 'P2-U09-B1',
  },
  {
    code: 'UGC-P2-U09-109',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Physical Layer and Multiplexing',
    subtopic: 'TDM variants',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'understand',
    presentationType: 'text',
    questionText:
      'Which statement correctly distinguishes statistical time-division multiplexing from synchronous time-division multiplexing?',
    options: {
      A: 'Statistical TDM allocates a time slot to a source only when that source has data to send, so idle sources waste no slots, but each slot must carry addressing information.',
      B: 'Statistical TDM gives every source a fixed slot in every frame whether or not it has data, wasting capacity when sources are idle.',
      C: 'Statistical TDM assigns each source its own frequency band of the shared link for the whole session.',
      D: 'Statistical TDM is used only to combine several optical carriers of different wavelengths on one fibre.',
    },
    correctAnswer: 'A',
    explanation:
      'In synchronous TDM every source owns a fixed slot in every frame, so slots are wasted whenever a source is silent, and the slot position itself identifies the source. Statistical TDM transmits a slot only when data is available, which raises link utilisation but destroys slot-position identity, so each slot must carry the address of its source. Option C describes frequency-division multiplexing, option D describes wavelength-division multiplexing, and option B describes synchronous TDM itself.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for CS Prep; TDM variants were checked against standard multiplexing descriptions.',
    tags: ['multiplexing', 'tdm', 'physical-layer'],
    learningObjective:
      'Contrast statistical TDM with synchronous TDM, FDM and WDM.',
    batch: 'P2-U09-B1',
  },
  {
    code: 'UGC-P2-U09-110',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U09',
    unitName: 'Data Communication and Computer Networks',
    topic: 'Data Link Layer and Error Control',
    subtopic: 'Piggybacking and sliding window',
    questionType: 'assertion-reason',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'analyse',
    presentationType: 'text',
    questionText:
      'Consider the following statements about efficient sliding-window operation on a full-duplex link. Assertion (A): In a protocol that uses piggybacking, the receiver delays its acknowledgment briefly so that the acknowledgment can be carried in the control field of its next data frame travelling in the reverse direction. Reason (R): A separate acknowledgment frame would consume an entire frame transmission on the reverse channel just to carry a few acknowledgment bits. Which of the following is correct?',
    options: {
      A: 'Both A and R are true, but R is not the correct explanation of A.',
      B: 'Both A and R are true, and R is the correct explanation of A.',
      C: 'A is true, but R is false.',
      D: 'A is false, but R is true.',
    },
    correctAnswer: 'B',
    explanation:
      'Both statements are true. Piggybacking means the acknowledgment number rides in the header field of the next reverse-direction data frame, usually guarded by a timer that forces a pure acknowledgment if no data becomes ready, so the delay stays bounded. R gives exactly the efficiency argument that motivates this design: on a full-duplex link, spending a whole frame transmission to deliver only a few control bits is wasteful, so folding the acknowledgment into an outgoing data frame uses the channel better. R therefore explains why the behaviour described in A is adopted.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original assertion-reason question written for CS Prep; piggybacking behaviour was checked against standard sliding-window flow-control descriptions.',
    tags: ['data-link', 'flow-control', 'piggybacking'],
    learningObjective:
      'Explain piggybacking and the channel-efficiency reason for using it.',
    batch: 'P2-U09-B1',
  },
]
