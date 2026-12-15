/**
 * Concept-template registry (Prompt 13 — "original question generation").
 *
 * Each row is a human-curated concept with its canonical statement and three
 * documented misconceptions (the distractors). Questions are assembled from
 * the row by the engine; the independent solver re-looks the canonical
 * statement up in THIS registry through its own code path and checks that the
 * stamped answer matches — option-order bugs, duplicate options and wrong
 * letters cannot survive that check. Registry content mirrors the official
 * syllabus statements (doc 14 taxonomy) and was authored for NETPrep.
 */

import type { CandidateDifficulty, ExpansionResponseType, TemplateTopic } from './templates'

export interface ConceptRow {
  id: string
  /** Two accepted stem phrasings; the engine picks one by seed. */
  stems: [string, string]
  /** The canonical correct statement. */
  correct: string
  /** Three misconception-based distractors with their rationale. */
  misconceptions: Array<{ text: string; why: string }>
  /** Explanation body composed into the final solution. */
  note: string
}

export interface ConceptTemplateSpec {
  id: string
  title: string
  description: string
  responseTypes: readonly ExpansionResponseType[]
  anchorTags: readonly string[]
  topics: readonly TemplateTopic[]
  minCount: number
  maxCount: number
  rows: readonly ConceptRow[]
}

// ---------------------------------------------------------------------------
// UGC NET Paper I — Unit 1: Teaching Aptitude
// ---------------------------------------------------------------------------

const teachingAptitude: ConceptTemplateSpec = {
  id: 'concept-ugc-p1-u01',
  title: 'Teaching Aptitude: concepts',
  description: 'Canonical definitions from the UGC NET Paper I Teaching Aptitude unit.',
  responseTypes: ['single'],
  anchorTags: ['teaching-aptitude', 'levels-of-teaching', 'evaluation'],
  minCount: 1,
  maxCount: 12,
  topics: [
    {
      family: 'UGC_NET', examName: 'UGC NET', bankCode: 'ugc-net-original',
      paper: 'I', syllabusUnit: 'P1-U01', gateSection: null,
      subject: 'General Paper I', topicName: 'Teaching Aptitude',
      subtopic: 'teaching-concepts', marks: 2, taxonomyId: 'UGC-P1-U01',
    },
  ],
  rows: [
    {
      id: 'ta-memory-level',
      stems: [
        'Which of the following best characterises the memory level of teaching?',
        'A teacher makes learners recite definitions exactly as given in the textbook. Which level of teaching does this reflect?',
      ],
      correct: 'Learners reproduce facts and definitions as presented, with hardly any exploration of reasons behind them',
      misconceptions: [
        { text: 'Learners compare facts, interpret evidence and draw generalisations', why: 'that describes the reflective level, where reasoning dominates recall' },
        { text: 'Learners grasp the concept through controlled examples and illustrations', why: 'that describes the understanding level, which sits between memory and reflection' },
        { text: 'Learners design their own experiments and question the content itself', why: 'autonomous experimentation goes beyond the three classical levels and describes enquiry learning, not the memory level' },
      ],
      note: 'The three classical levels of teaching are memory, understanding and reflective. At the memory level the teacher drills facts, definitions and formulae so that learners can recall them verbatim; the cognitive demand stops at recall.',
    },
    {
      id: 'ta-reflective-level',
      stems: [
        'Which level of teaching asks learners to compare facts, weigh evidence and arrive at reasoned generalisations?',
        'In which level of teaching does the classroom move beyond recall towards structured reasoning over concepts?',
      ],
      correct: 'The reflective level of teaching',
      misconceptions: [
        { text: 'The memory level of teaching', why: 'the memory level keeps learners at verbatim recall, with no comparison of facts' },
        { text: 'The understanding level of teaching', why: 'the understanding level fixes concepts through illustrations, but does not demand evidence-based generalisation' },
        { text: 'The micro level of teaching', why: 'micro-teaching is a teacher-training technique for practising one skill at a time, not a classroom level' },
      ],
      note: 'At the reflective level, teaching engages learners in the very reasoning process of the discipline: facts are compared, assumptions are examined and generalisations are drawn under the teacher\'s guidance.',
    },
    {
      id: 'ta-learner-centred',
      stems: [
        'Which of the following is the defining feature of a learner-centred method of teaching?',
        'A course is redesigned so that learners choose projects, set pace and discuss among themselves. Which approach does this illustrate?',
      ],
      correct: 'The learner\'s needs, interests and participation drive the design of learning activities',
      misconceptions: [
        { text: 'The teacher transmits a fixed lecture and the learners record it', why: 'a fixed transmission with passive recording is teacher-centred instruction' },
        { text: 'Content is streamed through a single national broadcast channel', why: 'broadcasting a single stream to everyone is still a one-way, teacher-centred delivery' },
        { text: 'Assessment happens only through a final summative examination', why: 'a single final examination controls neither the design of activities nor the learner\'s role in them' },
      ],
      note: 'Learner-centred methods (discussion, project work, heuristic method) place the learner\'s active participation at the centre; the teacher acts as a facilitator rather than a transmitter.',
    },
    {
      id: 'ta-formative-evaluation',
      stems: [
        'Which type of evaluation is conducted DURING instruction mainly to improve ongoing teaching and learning?',
        'A teacher gives short quizzes with immediate feedback to adjust the next lesson. Which kind of evaluation is this?',
      ],
      correct: 'Formative evaluation',
      misconceptions: [
        { text: 'Summative evaluation', why: 'summative evaluation judges achievement at the end of a course, not during it' },
        { text: 'Norm-referenced placement testing', why: 'placement testing sorts learners before instruction begins; it does not feed back into ongoing teaching' },
        { text: 'Diagnostic remediation records', why: 'diagnostic evaluation probes specific learning difficulties after weaknesses appear, which is a different purpose from continuous improvement feedback' },
      ],
      note: 'Formative evaluation is embedded in the ongoing instructional process and its results are used to refine teaching and learning while the unit is still being taught.',
    },
    {
      id: 'ta-ict-support',
      stems: [
        'Which of the following best describes ICT-based teaching support systems?',
        'A college replaces printed handouts with a learning-management system carrying recorded lectures and online tests. Which support system is in use?',
      ],
      correct: 'They digitise content delivery, interaction and assessment through networked platforms',
      misconceptions: [
        { text: 'They are limited to printed correspondence material sent by post', why: 'postal correspondence describes the traditional distance-learning support system, not ICT-based support' },
        { text: 'They consist only of classroom furniture and laboratory equipment', why: 'furniture and laboratory hardware are conventional support systems, not ICT-based ones' },
        { text: 'They make the teacher redundant by replacing instruction with self-study alone', why: 'ICT complements the teacher; the teacher\'s role shifts toward facilitation rather than disappearing' },
      ],
      note: 'ICT-based support systems (LMS platforms, virtual classrooms, e-content portals) digitise delivery, interaction and assessment, and are the modern tier of the traditional, modern and ICT classification of teaching support systems.',
    },
    {
      id: 'ta-adult-learner',
      stems: [
        'Which statement about adult learners in higher education is correct according to learner characteristics?',
        'While planning an evening course for working professionals, which characteristic of adult learners should the instructor rely on?',
      ],
      correct: 'Adult learners draw on accumulated experience and learn best when content connects to their real-life roles',
      misconceptions: [
        { text: 'Adult learners depend on the teacher for every decision because they lack prior experience', why: 'adults bring substantial experience and autonomy; total dependence contradicts andragogy' },
        { text: 'Adult learners respond only to extrinsic rewards such as grades and certificates', why: 'adults are predominantly intrinsically motivated; certificates alone do not sustain their engagement' },
        { text: 'Adult learners prefer purely rote memorisation of textbook definitions', why: 'meaningful learning tied to their professional context is what adult learning theory prescribes' },
      ],
      note: 'Andragogy holds that adult learners are self-directed, experience-rich and motivated by relevance to their life roles; instruction for adults should build on that experience rather than ignore it.',
    },
  ],
}

// ---------------------------------------------------------------------------
// UGC NET Paper I — Unit 2: Research Aptitude
// ---------------------------------------------------------------------------

const researchAptitude: ConceptTemplateSpec = {
  id: 'concept-ugc-p1-u02',
  title: 'Research Aptitude: concepts',
  description: 'Canonical definitions from the UGC NET Paper I Research Aptitude unit.',
  responseTypes: ['single'],
  anchorTags: ['research-aptitude', 'research-methods', 'research-ethics'],
  minCount: 1,
  maxCount: 12,
  topics: [
    {
      family: 'UGC_NET', examName: 'UGC NET', bankCode: 'ugc-net-original',
      paper: 'I', syllabusUnit: 'P1-U02', gateSection: null,
      subject: 'General Paper I', topicName: 'Research Aptitude',
      subtopic: 'research-concepts', marks: 2, taxonomyId: 'UGC-P1-U02',
    },
  ],
  rows: [
    {
      id: 'ra-positivism',
      stems: [
        'Which statement correctly describes the positivist approach to research?',
        'A researcher insists that only observations measurable through the senses, expressed quantitatively, can count as knowledge. Which approach is this?',
      ],
      correct: 'Knowledge claims must rest on observable, measurable evidence verified through empirical methods',
      misconceptions: [
        { text: 'Knowledge is constructed subjectively and validated through the researcher\'s lived experience', why: 'subjective, experience-validated knowledge belongs to the interpretivist and post-positivist critiques, not to positivism' },
        { text: 'Truth is whatever a community of scholars agrees to accept at a given time', why: 'consensus-dependent truth is a post-positivist, social-constructionist position' },
        { text: 'Research findings should be judged mainly by their practical usefulness to sponsors', why: 'sponsor utility is not an epistemological criterion of validity in positivism' },
      ],
      note: 'Positivism holds that authentic knowledge is derived from sensory experience measured empirically; post-positivism retains the empirical ideal while accepting that observations are theory-laden and fallible.',
    },
    {
      id: 'ra-experimental-method',
      stems: [
        'Which of the following is the defining feature of the experimental method of research?',
        'A study deliberately manipulates one variable while controlling others to observe the effect. Which research method is being used?',
      ],
      correct: 'Deliberate manipulation of an independent variable under controlled conditions to measure its effect',
      misconceptions: [
        { text: 'Recording behaviour and opinions in a natural setting without any intervention', why: 'non-intrusive observation in natural settings describes descriptive or ethnographic research' },
        { text: 'Tracing the development of an institution through archival records', why: 'archival reconstruction of the past is the historical method' },
        { text: 'Collecting verbal accounts of experience through open-ended interviews', why: 'open-ended interview accounts belong to the qualitative method' },
      ],
      note: 'The experimental method isolates causal relationships by manipulating an independent variable and holding confounding variables constant, so the observed effect can be attributed to the manipulation.',
    },
    {
      id: 'ra-steps',
      stems: [
        'Which of the following orders the steps of research correctly?',
        'Arrange the research process: from defining the problem to reporting the findings. Which sequence is correct?',
      ],
      correct: 'Define the problem, review literature, formulate a hypothesis, collect data, analyse data, interpret and report',
      misconceptions: [
        { text: 'Collect data, define the problem, review literature, analyse data, formulate a hypothesis', why: 'data cannot be collected before the problem is defined; the hypothesis cannot follow the analysis' },
        { text: 'Formulate a hypothesis, report findings, define the problem, review literature, collect data', why: 'reporting precedes problem definition here, which inverts the whole process' },
        { text: 'Review literature, report findings, collect data, define the problem, analyse data', why: 'this order places reporting second and the problem definition fourth, which is impossible in practice' },
      ],
      note: 'The logical sequence of research is: problem definition, literature review, hypothesis formulation, data collection, analysis, interpretation and reporting. Each step feeds the next.',
    },
    {
      id: 'ra-plagiarism',
      stems: [
        'Which of the following constitutes plagiarism in academic writing?',
        'A scholar paraphrases a published argument closely, keeps the source\'s structure, and cites only at the end of the paragraph. What has the scholar done?',
      ],
      correct: 'Presenting another author\'s ideas or expression as one\'s own without adequate citation',
      misconceptions: [
        { text: 'Quoting a source verbatim inside quotation marks with a full citation', why: 'properly attributed verbatim quotation is legitimate scholarly practice' },
        { text: 'Summarising a well-known textbook fact with the textbook cited in the references', why: 'summarising common knowledge with the source listed is acceptable attribution' },
        { text: 'Disagreeing with a published study and stating the disagreement openly', why: 'open academic disagreement is critique, not plagiarism' },
      ],
      note: 'Plagiarism is the appropriation of another\'s work, words or ideas without adequate acknowledgement; close paraphrase without inline citation still counts, because the intellectual debt is hidden.',
    },
    {
      id: 'ra-quantitative',
      stems: [
        'Which of the following is a hallmark of quantitative research?',
        'A study tests a hypothesis using statistical inference over numerical measurements. What kind of research is it?',
      ],
      correct: 'Numerical measurement and statistical analysis are used to test pre-stated hypotheses',
      misconceptions: [
        { text: 'Rich narrative descriptions emerge from prolonged field immersion', why: 'narrative description from immersion is qualitative research' },
        { text: 'The researcher refines the questions continuously as themes emerge from the data', why: 'emergent, data-driven questions characterise qualitative designs, not hypothesis-testing studies' },
        { text: 'Findings are validated purely by the participants\' agreement with the report', why: 'participant validation is a qualitative trustworthiness technique' },
      ],
      note: 'Quantitative research operationalises variables numerically, states hypotheses in advance, and applies statistical tests; qualitative research instead works with narrative data and emergent themes.',
    },
    {
      id: 'ra-sampling-random',
      stems: [
        'What is the main purpose of random sampling in survey research?',
        'Why does a researcher draw a probability sample rather than a convenience sample?',
      ],
      correct: 'To give every member of the population a known, non-zero chance of selection so results generalise',
      misconceptions: [
        { text: 'To make sure the sample contains equal numbers from every category the researcher cares about', why: 'guaranteed category quotas describe stratified or quota sampling designs, not the core idea of random sampling' },
        { text: 'To reduce the cost and time of data collection', why: 'probability sampling is usually more expensive than convenience sampling, so cost is not its purpose' },
        { text: 'To ensure the sample mean always equals the population mean exactly', why: 'no sampling design can guarantee an exact match for a single draw; random sampling supports probabilistic inference, not certainty' },
      ],
      note: 'Random (probability) sampling underwrites statistical generalisation: selection is by chance with known probabilities, which allows sampling error to be quantified.',
    },
  ],
}

// ---------------------------------------------------------------------------
// GATE CS — Operating Systems
// ---------------------------------------------------------------------------

const osConcepts: ConceptTemplateSpec = {
  id: 'concept-gate-cs-os',
  title: 'Operating Systems: concepts',
  description: 'Canonical definitions from the GATE CS Operating System section.',
  responseTypes: ['single'],
  anchorTags: ['operating-system', 'deadlock', 'scheduling', 'virtual-memory'],
  minCount: 1,
  maxCount: 12,
  topics: [
    {
      family: 'GATE', examName: 'GATE CS & IT', bankCode: 'gate-cs-original',
      paper: 'I', syllabusUnit: null, gateSection: 'computer-science',
      subject: 'Computer Science & Information Technology', topicName: 'Operating System: Core Concepts',
      subtopic: 'os-concepts', marks: 2, taxonomyId: 'GATE-CS-S08',
    },
  ],
  rows: [
    {
      id: 'os-deadlock-conditions',
      stems: [
        'Which of the following is NOT one of the four necessary conditions for deadlock?',
        'A process waits for a resource while holding another. Which of the listed conditions is not actually required for deadlock?',
      ],
      correct: 'Bounded waiting, under which every request is eventually served in finite time',
      misconceptions: [
        { text: 'Mutual exclusion, where at least one resource is held non-sharably', why: 'mutual exclusion IS one of the four necessary Coffman conditions' },
        { text: 'Hold and wait, where a process holds one resource while requesting another', why: 'hold and wait IS one of the four necessary conditions' },
        { text: 'Circular wait, where a cycle of processes each waits for the next', why: 'circular wait IS one of the four necessary conditions' },
      ],
      note: 'The four necessary conditions for deadlock are mutual exclusion, hold and wait, no preemption and circular wait. Bounded waiting is a fairness property that deadlocked systems precisely fail to provide.',
    },
    {
      id: 'os-thrashing',
      stems: [
        'A paged system spends most of its time servicing page faults instead of executing processes. What is this phenomenon called?',
        'Which term describes severe performance collapse when the memory is oversubscribed by active pages?',
      ],
      correct: 'Thrashing',
      misconceptions: [
        { text: 'Internal fragmentation', why: 'internal fragmentation is wasted space inside fixed-size allocation units, not a fault-rate collapse' },
        { text: 'Starvation', why: 'starvation is indefinite denial of CPU or resource access to a specific process, not page-fault overload' },
        { text: 'Belady anomaly', why: 'the Belady anomaly is the counter-intuitive rise in faults when frames increase, observed in FIFO replacement' },
      ],
      note: 'Thrashing occurs when the sum of working sets of active processes exceeds physical memory: the fault rate dominates execution and CPU utilisation collapses. The remedy is admission control on the degree of multiprogramming.',
    },
    {
      id: 'os-system-call',
      stems: [
        'Which of the following operations must be performed through a system call?',
        'An application needs to read from a file on disk. Why does it cross into the kernel?',
      ],
      correct: 'Reading a file from disk, because the device is managed by the kernel in privileged mode',
      misconceptions: [
        { text: 'Adding two integers held in local variables', why: 'arithmetic on local data is plain user-mode computation' },
        { text: 'Copying a local array into another local array', why: 'memory operations inside the process address space stay in user mode' },
        { text: 'Calling a pure computation function from the math library', why: 'library math functions execute entirely in user mode' },
      ],
      note: 'A system call is the user process\'s controlled entry into the kernel for services it cannot perform itself: file I/O, device access, process creation, network sockets. Device access is privileged because it must be mediated by the kernel.',
    },
    {
      id: 'os-semaphore-wait',
      stems: [
        'What does the wait (P) operation on a counting semaphore do when the value is zero?',
        'A process executes P(S) while S = 0. What happens to the process?',
      ],
      correct: 'The process blocks until another process releases the resource through signal (V)',
      misconceptions: [
        { text: 'The process continues immediately with the value left at zero', why: 'continuing would break mutual exclusion; P must block when the count is zero' },
        { text: 'The semaphore value becomes -1 and the process keeps running', why: 'a counting semaphore never operates on a negative value; blocked processes are queued instead' },
        { text: 'The process is terminated and restarted later by the scheduler', why: 'termination is not the semantics of P; the process sleeps in the semaphore queue' },
      ],
      note: 'The wait/P operation decrements the semaphore when it is positive and otherwise blocks the caller; the signal/V operation increments and wakes one blocked waiter. P never lets a caller through at zero.',
    },
    {
      id: 'os-page-fault-cost',
      stems: [
        'Which event forces an instruction to restart after the fault is serviced in demand paging?',
        'What happens to the faulting instruction once the missing page is brought into memory?',
      ],
      correct: 'The instruction restarts after the page fault is handled, because the memory reference never completed',
      misconceptions: [
        { text: 'The whole process restarts from its first instruction', why: 'process restart is catastrophic and unnecessary: only the faulting reference is replayed' },
        { text: 'The instruction is skipped and execution continues with the next one', why: 'skipping would silently drop a memory access and corrupt program semantics' },
        { text: 'The page fault is ignored and the value zero is used instead', why: 'substituting a dummy value would be incorrect: the reference must complete with real data' },
      ],
      note: 'A page fault traps before the access completes; the kernel loads the page, updates the page table, and the faulting instruction restarts, now finding the page resident. Semantics are preserved transparently.',
    },
    {
      id: 'os-scheduling-criteria',
      stems: [
        'Which scheduling objective does Shortest Remaining Time First optimise directly?',
        'SRTF is chosen for a batch workload. Which metric does it improve the most?',
      ],
      correct: 'Average waiting time, by always running the job with the least remaining work',
      misconceptions: [
        { text: 'Fairness, by guaranteeing every process an equal share of the CPU', why: 'equal share is round-robin\'s objective; SRTF can starve long jobs' },
        { text: 'Response time for interactive users', why: 'interactive response is the round-robin goal; SRTF is a batch-oriented policy' },
        { text: 'Throughput by keeping the CPU busy with the largest job', why: 'SRTF picks the SHORTEST job; maximising CPU busy-ness with a large job is not its criterion' },
      ],
      note: 'Shortest Remaining Time First is provably optimal for average waiting time among non-preemptive-style orderings, but it risks starvation of long processes, which is why aging is added in practice.',
    },
  ],
}

export const CONCEPT_TEMPLATE_SPECS: readonly ConceptTemplateSpec[] = [
  teachingAptitude,
  researchAptitude,
  osConcepts,
]

export function conceptRowById(templateId: string, rowId: string): ConceptRow | null {
  const spec = CONCEPT_TEMPLATE_SPECS.find((spec) => spec.id === templateId)
  if (!spec) return null
  return spec.rows.find((row) => row.id === rowId) ?? null
}
