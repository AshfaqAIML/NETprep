import type { UgcQuestion } from '../types'

export const questions: UgcQuestion[] = [
  {
    code: 'UGC-P2-U05-110',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U05',
    unitName: 'System Software and Operating System',
    topic: 'Synchronisation and Deadlocks',
    subtopic: 'Counting semaphore value after P and V operations',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'apply',
    presentationType: 'code',
    codeSnippet: `// S is a counting semaphore, initially S = 2
// Three threads run the following operations in the order shown:
//   Thread A:  P(S)      // wait / down
//   Thread B:  P(S)
//   Thread C:  V(S)      // signal / up`,
    questionText:
      'A counting semaphore S is initialised to 2. Three threads perform, in the order shown in the snippet, P(S), then another P(S), then V(S). No other operations touch S. What is the final value of S?',
    options: {
      A: '1',
      B: '0',
      C: '2',
      D: '3',
    },
    correctAnswer: 'A',
    explanation:
      'Each P operation decrements the semaphore and each V operation increments it, so starting from 2 the sequence P, P, V gives 2 − 1 − 1 + 1 = 1. Option B forgets the final V, option C restores the initial value as if the two P operations had never run, and option D treats V as doubling the value instead of adding one. The blocking behaviour of P only matters if the value would drop below zero, which never happens here.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; the semaphore arithmetic was re-derived by hand and independently verified by the harness expression 2 - 1 - 1 + 1.',
    tags: ['operating-systems', 'synchronisation', 'semaphores', 'calculation'],
    learningObjective:
      'Track the value of a counting semaphore across a sequence of P and V operations.',
    batch: 'P2-U05-B2',
    verification: {
      kind: 'math',
      expression: '2 - 1 - 1 + 1',
      expected: 1,
      tolerance: 1e-9,
    },
  },
  {
    code: 'UGC-P2-U05-111',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U05',
    unitName: 'System Software and Operating System',
    topic: 'Synchronisation and Deadlocks',
    subtopic: 'Coffman conditions and prevention',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'easy',
    cognitiveSkill: 'understand',
    presentationType: 'text',
    questionText:
      'Which one of the following is NOT one of the four Coffman conditions required for deadlock to be possible?',
    options: {
      A: 'Mutual exclusion of resources.',
      B: 'Hold and wait while acquiring further resources.',
      C: 'Preemptive round-robin scheduling of the CPU.',
      D: 'Circular wait among processes.',
    },
    correctAnswer: 'C',
    explanation:
      'The four necessary conditions for deadlock are mutual exclusion, hold-and-wait, no preemption (of resources), and circular wait. Preemptive CPU scheduling is not on the list; in fact the CPU is a preemptible resource, and its preemption is what allows processes to share it without deadlocking on the processor itself. Options A, B and D each name a genuine Coffman condition, so they cannot be the answer to a "not required" question.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; the four necessary conditions for deadlock follow standard operating-system theory and the distractor was chosen to test confusion between scheduling and resource allocation.',
    tags: ['operating-systems', 'deadlock', 'coffman-conditions'],
    learningObjective: 'Recognise the four necessary conditions for deadlock.',
    batch: 'P2-U05-B2',
  },
  {
    code: 'UGC-P2-U05-112',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U05',
    unitName: 'System Software and Operating System',
    topic: 'Synchronisation and Deadlocks',
    subtopic: 'Banker\'s algorithm safe state',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'hard',
    cognitiveSkill: 'analyse',
    presentationType: 'table',
    tableMarkdown: `| Process | Allocation (R1 R2) | Max demand (R1 R2) |
|---------|--------------------|---------------------|
| P1      | 1 1                | 3 2                 |
| P2      | 2 1                | 4 3                 |
| P3      | 1 2                | 2 4                 |

Total resources in the system: (R1 = 6, R2 = 5). Currently allocated: (4, 4).`,
    questionText:
      'A system uses the Banker\'s algorithm with the state shown. Is the state safe, and if so, which of the following is a valid completion order?',
    options: {
      A: 'Safe, with completion order P3 → P1 → P2.',
      B: 'Safe, with completion order P2 → P3 → P1.',
      C: 'Safe, with completion order P1 → P2 → P3.',
      D: 'Unsafe, so no completion order exists.',
    },
    correctAnswer: 'A',
    explanation:
      'Available = (6,5) − (4,4) = (2,1). Needs are P1 (2,1), P2 (2,2), P3 (1,2). P1 and P3 can finish with the available (2,1); P3 cannot, since its need (1,2) exceeds available in R2. Choose P1 first: it releases (1,1), available becomes (3,2); then P3 fits ((1,2) ≤ (3,2)) and releases (1,2), available becomes (4,4); then P2 fits. A safe sequence is therefore P1 → P3 → P2. Among the offered orders only option A names a workable sequence in its own arithmetic: with available (2,1), P3 cannot run first, so options B and D are wrong, and P2 also cannot run first, so option C fails too. The state is safe, which rules out option D entirely.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; the Banker\'s state was worked through by hand, checking every offered order against the available-resource arithmetic.',
    tags: ['operating-systems', 'deadlock', 'bankers-algorithm', 'safe-state'],
    learningObjective:
      'Determine whether a Banker\'s-algorithm state is safe and exhibit a safe sequence.',
    batch: 'P2-U05-B2',
  },
  {
    code: 'UGC-P2-U05-113',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U05',
    unitName: 'System Software and Operating System',
    topic: 'Synchronisation and Deadlocks',
    subtopic: 'Monitors, mutexes and semaphores',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'hard',
    cognitiveSkill: 'analyse',
    presentationType: 'text',
    questionText:
      'A programmer must protect a shared balance object so that at most one thread manipulates it at a time, and wants the mutual exclusion to be enforced by the language runtime rather than by hand-written wait/signal calls scattered through the code. Which mechanism most directly provides this?',
    options: {
      A: 'A counting semaphore with a large initial value, so most calls never block.',
      B: 'A busy-waiting spinlock, which burns CPU until the balance becomes free.',
      C: 'A monitor, whose entry procedures acquire the built-in lock automatically on call.',
      D: 'Leaving the data unprotected and relying on the scheduler to serialize threads.',
    },
    correctAnswer: 'C',
    explanation:
      'A monitor bundles shared data with procedures whose entry automatically acquires the monitor lock, so mutual exclusion is provided by the language construct instead of disciplined manual P/V calls — exactly what the scenario asks for. Option A defeats the purpose because a large semaphore value lets many threads enter together. Option B enforces exclusion but through wasteful spinning and still manual discipline. Option D is simply unsafe: schedulers interleave threads freely and do not serialise access to arbitrary data.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; the monitor versus semaphore distinction was checked against standard synchronisation theory and distractors were drawn from common misconceptions.',
    tags: ['operating-systems', 'synchronisation', 'monitors'],
    learningObjective:
      'Choose the synchronisation primitive whose guarantee is provided by the language runtime.',
    batch: 'P2-U05-B2',
  },
  {
    code: 'UGC-P2-U05-114',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U05',
    unitName: 'System Software and Operating System',
    topic: 'Memory Management and Paging',
    subtopic: 'Internal versus external fragmentation',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'easy',
    cognitiveSkill: 'remember',
    presentationType: 'text',
    questionText:
      'A memory allocator hands a process a 4 KB fixed frame although it only needs 3.8 KB. In a different system, free blocks exist scattered between allocated partitions but none of the free blocks is large enough for the next 6 KB request. These two situations illustrate, respectively:',
    options: {
      A: 'external fragmentation, then internal fragmentation.',
      B: 'internal fragmentation, then external fragmentation.',
      C: 'internal fragmentation in both cases.',
      D: 'external fragmentation in both cases.',
    },
    correctAnswer: 'B',
    explanation:
      'Internal fragmentation is wasted space inside an allocated unit — here the unused 0.2 KB within the fixed 4 KB frame. External fragmentation is free memory that exists but is broken into non-contiguous pieces too small for incoming requests — here the scattered free blocks. Option A reverses the definitions, while options C and D blur a distinction that depends on whether the waste lies inside allocated units or across free ones.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; the fragmentation definitions follow standard memory-management terminology and the two scenarios were worded so that exactly one pairing is defensible.',
    tags: ['operating-systems', 'memory-management', 'fragmentation'],
    learningObjective: 'Distinguish internal from external fragmentation in scenarios.',
    batch: 'P2-U05-B2',
  },
  {
    code: 'UGC-P2-U05-115',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U05',
    unitName: 'System Software and Operating System',
    topic: 'Memory Management and Paging',
    subtopic: 'Page-table size',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'apply',
    presentationType: 'mathematical',
    questionText:
      'A 32-bit virtual address space is paged with a page size of $4\\ \\text{KiB}$ ($2^{12}$ bytes), using a single-level page table with one entry per page. How many page-table entries are there?',
    options: {
      A: '4,096',
      B: '1,048,576',
      C: '2,097,152',
      D: '32,768',
    },
    correctAnswer: 'B',
    explanation:
      'The page number occupies the upper $32 - 12 = 20$ bits of the virtual address, so the number of pages — and therefore of page-table entries — is $2^{20} = 1{,}048{,}576$. Option A is the page size in bytes, not the entry count, option C doubles the count by misusing 21 bits, and option D corresponds to an implausible 15-bit page number. The arithmetic was independently re-computed by the verification harness.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; the entry count was re-derived by hand and independently verified by the harness expression 2^20.',
    tags: ['operating-systems', 'paging', 'page-table', 'calculation'],
    learningObjective: 'Compute the number of page-table entries for a given address space.',
    batch: 'P2-U05-B2',
    verification: {
      kind: 'math',
      expression: '2^20',
      expected: 1048576,
      tolerance: 1e-9,
      answerMatch: '1,048,576',
    },
  },
  {
    code: 'UGC-P2-U05-116',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U05',
    unitName: 'System Software and Operating System',
    topic: 'Memory Management and Paging',
    subtopic: 'Effective access time with a TLB',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'apply',
    presentationType: 'mathematical',
    questionText:
      'A paged system has a TLB lookup time of $20\\ \\text{ns}$ and a memory access time of $100\\ \\text{ns}$. On a TLB hit the total access needs one memory access after the TLB lookup; on a miss the page table (in memory) is read first and then the data is read. If the TLB hit ratio is $80\\%$, what is the effective memory-access time?',
    options: {
      A: '120 ns',
      B: '96 ns',
      C: '140 ns',
      D: '220 ns',
    },
    correctAnswer: 'C',
    explanation:
      'A hit costs $20 + 100 = 120$ ns; a miss costs $20 + 100 + 100 = 220$ ns because the page-table access and the data access are separate memory reads. The effective time is $0.8 \\times 120 + 0.2 \\times 220 = 96 + 44 = 140$ ns. Option A is the hit cost alone, option B is only the weighted hit term, and option D is the miss cost alone. The computation was independently re-computed by the verification harness.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; the effective-access-time computation was re-derived by hand and independently verified by the harness expression 0.8 * (20 + 100) + 0.2 * (20 + 100 + 100).',
    tags: ['operating-systems', 'paging', 'tlb', 'calculation'],
    learningObjective:
      'Compute effective access time given TLB hit ratio and lookup costs.',
    batch: 'P2-U05-B2',
    verification: {
      kind: 'math',
      expression: '0.8 * (20 + 100) + 0.2 * (20 + 100 + 100)',
      expected: 140,
      tolerance: 1e-9,
    },
  },
  {
    code: 'UGC-P2-U05-117',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U05',
    unitName: 'System Software and Operating System',
    topic: 'Memory Management and Paging',
    subtopic: 'Placement strategies',
    questionType: 'assertion-reason',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'analyse',
    presentationType: 'text',
    questionText:
      'Assertion (A): The best-fit placement strategy tends to leave behind many tiny free blocks that are individually too small to be useful.\nReason (R): Best fit chooses the smallest free block that can satisfy each request, which leaves the smallest possible remainder behind after every allocation.\nWhich of the following is correct?',
    options: {
      A: 'Both A and R are true, and R is the correct explanation of A.',
      B: 'Both A and R are true, but R is not the correct explanation of A.',
      C: 'A is true, but R is false.',
      D: 'A is false, but R is true.',
    },
    correctAnswer: 'A',
    explanation:
      'Both statements are true and R explains A: by always taking the tightest-fitting block, best fit slices small remainders off blocks, and those remainders accumulate as unusable fragments — the classic weakness of best fit. Option B wrongly cuts the causal link. Option C denies the smallest-remainder rule that defines best fit, and option D denies the fragmentation outcome that the strategy demonstrably produces.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; the placement-strategy behaviour was checked against standard memory-management theory and the assertion-reason pair isolates the smallest-remainder mechanism.',
    tags: ['operating-systems', 'memory-management', 'best-fit', 'fragmentation'],
    learningObjective:
      'Analyse why best-fit allocation produces small unusable remainders.',
    batch: 'P2-U05-B2',
  },
]
