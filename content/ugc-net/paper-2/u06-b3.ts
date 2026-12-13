import type { UgcQuestion } from '../types'

export const questions: UgcQuestion[] = [
  {
    code: 'UGC-P2-U06-121',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Estimation, Metrics and Project Management',
    subtopic: 'Team velocity from sprint history',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'apply',
    presentationType: 'code',
    codeSnippet: `const completedStoryPoints = [8, 12, 17, 13, 12]
let total = 0
for (const points of completedStoryPoints) {
  total += points
}
console.log(total / completedStoryPoints.length)`,
    questionText:
      'An agile team tracks the story points completed in each of its five sprints. What does this program print, and what does the value represent?',
    options: {
      A: '12.4 — the average story points completed per sprint, commonly called the team velocity.',
      B: '62 — the total story points finished across the sprints.',
      C: '5 — the number of sprints observed.',
      D: '17 — the best sprint the team has recorded.',
    },
    correctAnswer: 'A',
    explanation:
      'The loop sums the completed points, $8 + 12 + 17 + 13 + 12 = 62$, and the program prints $62/5 = 12.4$, the mean completed points per sprint — the usual definition of velocity used for forecasting how much work future sprints can absorb. Option B is the intermediate total rather than the printed average. Option C is the divisor, not the output. Option D picks a single observation that the program never isolates.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; the program was executed and its output independently verified by the harness code check printing the same value.',
    tags: ['software-engineering', 'agile', 'velocity', 'estimation', 'calculation'],
    learningObjective:
      'Read a velocity computation and interpret its output for planning.',
    batch: 'P2-U06-B3',
    verification: {
      kind: 'code',
      language: 'javascript',
      code: 'const a = [8, 12, 17, 13, 12]; let t = 0; for (const p of a) t += p; console.log(t / a.length);',
      expectedOutput: '12.4',
    },
  },
  {
    code: 'UGC-P2-U06-122',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Estimation, Metrics and Project Management',
    subtopic: 'Critical path length',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'apply',
    presentationType: 'table',
    tableMarkdown: `| Task | Depends on | Duration (weeks) |
|------|-----------|------------------|
| A    | —         | 3                |
| B    | A         | 5                |
| C    | A         | 4                |
| D    | C         | 2                |
| E    | B         | 2                |
| F    | D, E      | 3                |`,
    questionText:
      'Using the task network above, what is the length of the critical path (the longest dependency chain) in weeks?',
    options: {
      A: '10 weeks',
      B: '12 weeks',
      C: '13 weeks',
      D: '14 weeks',
    },
    correctAnswer: 'C',
    explanation:
      'The chains are A→B→E→F with length $3+5+2+3 = 13$ and A→C→D→F with length $3+4+2+3 = 12$. The critical path is the longest chain, so it is A→B→E→F at 13 weeks. Option A truncates the first chain before F, option B is exactly the shorter chain’s length, and option D overstates the longest chain by one. The arithmetic was independently re-computed by the verification harness.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; both dependency chains were traced by hand and the critical-path length was independently verified by the harness expression 3 + 5 + 2 + 3.',
    tags: ['software-engineering', 'project-management', 'critical-path', 'calculation'],
    learningObjective:
      'Compute the critical path of a small task network.',
    batch: 'P2-U06-B3',
    verification: {
      kind: 'math',
      expression: '3 + 5 + 2 + 3',
      expected: 13,
      tolerance: 1e-9,
    },
  },
  {
    code: 'UGC-P2-U06-123',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Estimation, Metrics and Project Management',
    subtopic: 'Risk exposure',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'apply',
    presentationType: 'mathematical',
    questionText:
      'A project risk register states: "Payment gateway integration may fail certification, with probability $0.30$; if it occurs, the estimated loss is $\\text{Rs}\\ 2{,}00{,}000$." What is the risk exposure?',
    options: {
      A: 'Rs 60,000',
      B: 'Rs 2,00,000',
      C: 'Rs 1,40,000',
      D: 'Rs 6,00,000',
    },
    correctAnswer: 'A',
    explanation:
      'Risk exposure is probability times loss: $0.30 \\times 2{,}00{,}000 = 60{,}000$ rupees. Option B is the raw loss with the probability ignored, option C is the complement-weighted loss instead of the expected loss, and option D multiplies by a factor instead of the probability. The arithmetic was independently re-computed by the verification harness.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; the risk-exposure formula follows standard risk-management practice and the product was independently verified by the harness expression 0.30 * 200000.',
    tags: ['software-engineering', 'risk', 'risk-exposure', 'calculation'],
    learningObjective: 'Compute risk exposure from probability and loss.',
    batch: 'P2-U06-B3',
    verification: {
      kind: 'math',
      expression: '0.30 * 200000',
      expected: 60000,
      tolerance: 1e-9,
      answerMatch: '60,000',
    },
  },
  {
    code: 'UGC-P2-U06-124',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Estimation, Metrics and Project Management',
    subtopic: 'COCOMO project modes',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'remember',
    presentationType: 'text',
    questionText:
      'In basic COCOMO, which project mode is characterised by a small, experienced team building a flexible product with relaxed requirements in a familiar in-house environment?',
    options: {
      A: 'Embedded mode, where the product must operate under tight hardware and operational constraints.',
      B: 'Semi-detached mode, mixing experienced and inexperienced staff on a medium-size product.',
      C: 'Organic mode, exactly the small experienced-team, flexible-product situation described.',
      D: 'Real-time mode, which basic COCOMO reserves for hard-deadline control systems.',
    },
    correctAnswer: 'C',
    explanation:
      'Organic mode in basic COCOMO covers small teams of experienced developers working on familiar, flexible problems with relaxed requirements; embedded mode is tightly constrained by hardware, interfaces and regulations; and semi-detached mode lies between the two, typically with a mixed-experience team on a medium product. Option A describes embedded, option B describes semi-detached, and option D invents a mode that the model does not define.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; the three basic-COCOMO modes follow the original model description and the distractors name the other modes.',
    tags: ['software-engineering', 'estimation', 'cocomo'],
    learningObjective:
      'Recognise the COCOMO project mode from a project profile.',
    batch: 'P2-U06-B3',
  },
  {
    code: 'UGC-P2-U06-125',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Estimation, Metrics and Project Management',
    subtopic: 'Function point calculation',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'hard',
    cognitiveSkill: 'apply',
    presentationType: 'mathematical',
    questionText:
      'A system has an unadjusted function point (UFP) count of $320$. The fourteen general system characteristics have a total rating of $\\Sigma F_i = 35$. Using $FP = UFP \\times (0.65 + 0.01 \\times \\Sigma F_i)$, what is the adjusted function point total?',
    options: {
      A: '208',
      B: '288',
      C: '352',
      D: '320',
    },
    correctAnswer: 'D',
    explanation:
      'The value adjustment factor is $0.65 + 0.01 \\times 35 = 0.65 + 0.35 = 1.0$, so the adjusted total is $320 \\times 1.0 = 320$. Option A applies only the base rate $0.65$, option B subtracts the characteristics influence from the total, and option C adds the influence once instead of scaling — none of which equals the product demanded by the formula. The arithmetic was independently re-computed by the verification harness.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; the function-point formula follows standard measurement practice and the values were chosen so the adjustment factor is exactly 1.0; the product was independently verified by the harness expression 320 * (0.65 + 0.01 * 35).',
    tags: ['software-engineering', 'estimation', 'function-points', 'calculation'],
    learningObjective:
      'Apply the function-point adjustment formula and interpret a factor of 1.0.',
    batch: 'P2-U06-B3',
    verification: {
      kind: 'math',
      expression: '320 * (0.65 + 0.01 * 35)',
      expected: 320,
      tolerance: 1e-9,
    },
  },
  {
    code: 'UGC-P2-U06-126',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Maintenance, Configuration Management and Risk',
    subtopic: 'Maintenance type classification',
    questionType: 'match',
    responseType: 'single',
    marks: 2,
    difficulty: 'easy',
    cognitiveSkill: 'remember',
    presentationType: 'text',
    questionText:
      'Match each maintenance activity with the standard ISO/IEC classification:\n(a) The vendor changes its REST API, so the team updates the client code\n(b) A user reports a crash when a discount code is applied twice\n(c) The team restructures the code to remove duplicated logic without changing behaviour\n(d) An audit finds obsolete error handling; the team reworks it to prevent future failures\nClassifications:\n(p) Corrective maintenance\n(q) Adaptive maintenance\n(r) Preventive maintenance\n(s) Perfective maintenance',
    options: {
      A: '(a)–(s), (b)–(p), (c)–(q), (d)–(r)',
      B: '(a)–(p), (b)–(q), (c)–(r), (d)–(s)',
      C: '(a)–(q), (b)–(p), (c)–(r), (d)–(s)',
      D: '(a)–(q), (b)–(p), (c)–(s), (d)–(r)',
    },
    correctAnswer: 'D',
    explanation:
      'Adapting to an environment change (new API) is adaptive maintenance (a–q); fixing a reported fault (the crash) is corrective maintenance (b–p); improving internal structure without changing external behaviour is perfective maintenance (c–s); and reworking code to forestall future failures is preventive maintenance (d–r). Options A, B and C each misclassify at least one scenario, for example treating refactoring as preventive or an environment change as a fault fix.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; the maintenance classification follows the ISO/IEC taxonomy and each scenario was written to exhibit exactly one category.',
    tags: ['software-engineering', 'maintenance', 'match'],
    learningObjective:
      'Classify maintenance activities using the standard taxonomy.',
    batch: 'P2-U06-B3',
  },
  {
    code: 'UGC-P2-U06-127',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Maintenance, Configuration Management and Risk',
    subtopic: 'Reverse engineering versus re-engineering',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'easy',
    cognitiveSkill: 'understand',
    presentationType: 'text',
    questionText:
      'A team recovers the design and data structures of a legacy system from its code, producing documentation, and then uses that understanding to restructure and improve the system itself. Which pairing of terms is correct?',
    options: {
      A: 'The recovery step is re-engineering; the follow-on improvement is reverse engineering.',
      B: 'The recovery step is reverse engineering; the follow-on improvement is re-engineering.',
      C: 'Both steps are forward engineering, because code and documentation both move forward.',
      D: 'Both steps are black-box testing, because only observed behaviour is used.',
    },
    correctAnswer: 'B',
    explanation:
      'Reverse engineering analyses an existing system to recover representations at a higher level of abstraction (here, design and documentation), typically without changing it; re-engineering then examines and restructures the system to improve it while preserving its external behaviour. Option A swaps the definitions. Option C misuses the term forward engineering, which describes normal development from specifications. Option D confuses static recovery with behaviour observation.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; the two terms follow standard software-maintenance terminology and the scenario stages them in the correct order.',
    tags: ['software-engineering', 'maintenance', 'reverse-engineering', 're-engineering'],
    learningObjective:
      'Distinguish reverse engineering from re-engineering in a legacy-system scenario.',
    batch: 'P2-U06-B3',
  },
  {
    code: 'UGC-P2-U06-128',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Maintenance, Configuration Management and Risk',
    subtopic: 'SCM baselines',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'hard',
    cognitiveSkill: 'analyse',
    presentationType: 'text',
    questionText:
      'In software configuration management, what does establishing a baseline for a released version achieve?',
    options: {
      A: 'It tags the build for the release manager but leaves the items freely modifiable by any developer.',
      B: 'It freezes the source tree permanently, after which no change may ever be committed for any reason.',
      C: 'It records a formally reviewed set of configuration items that can thereafter be changed only through the change-control procedure.',
      D: 'It guarantees the absence of defects, because reviewed items cannot contain errors.',
    },
    correctAnswer: 'C',
    explanation:
      'A baseline is a formally agreed snapshot of configuration items at a point in time; from that moment onward, changes to baselined items flow only through formal change control. Option B overstates the freeze — baselines are changeable through the procedure, not forever immutable. Option A describes a mere label without any enforcement, which a baseline is not. Option D confuses review with correctness; baselines discipline change, they do not certify defect freedom.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; the baseline concept follows standard configuration-management theory and distractors were drawn from common misconceptions.',
    tags: ['software-engineering', 'scm', 'baseline', 'change-control'],
    learningObjective:
      'Explain the effect of baselining in configuration management.',
    batch: 'P2-U06-B3',
  },
  {
    code: 'UGC-P2-U06-129',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Maintenance, Configuration Management and Risk',
    subtopic: 'Continuous integration versus continuous delivery',
    questionType: 'assertion-reason',
    responseType: 'single',
    marks: 2,
    difficulty: 'hard',
    cognitiveSkill: 'analyse',
    presentationType: 'text',
    questionText:
      'Assertion (A): A team practising continuous integration but not continuous delivery still needs an automated build-and-test pipeline triggered on every commit.\nReason (R): Continuous integration is defined by frequently integrating each developer’s work into a shared mainline, verified by automated builds and tests so that integration defects surface within hours.\nWhich of the following is correct?',
    options: {
      A: 'Both A and R are true, but R is not the correct explanation of A.',
      B: 'Both A and R are true, and R is the correct explanation of A.',
      C: 'A is true, but R is false.',
      D: 'A is false, but R is true.',
    },
    correctAnswer: 'B',
    explanation:
      'Both statements are true and R supplies exactly the justification for A: the frequent integrations that define CI are only useful when each integration is automatically verified, which is the pipeline’s job; delivery is a later stage about keeping the artifact release-ready. Option A cuts the definitional link. Option C denies the automated-verification core of CI. Option D denies the pipeline need while affirming its cause, which is incoherent.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; the CI and CD definitions follow standard DevOps terminology and the pair isolates automated verification as the distinguishing requirement.',
    tags: ['software-engineering', 'devops', 'continuous-integration', 'ci-cd'],
    learningObjective:
      'Distinguish continuous integration from continuous delivery by their defining practices.',
    batch: 'P2-U06-B3',
  },
  {
    code: 'UGC-P2-U06-130',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Maintenance, Configuration Management and Risk',
    subtopic: 'Technical debt and refactoring',
    questionType: 'assertion-reason',
    responseType: 'single',
    marks: 2,
    difficulty: 'hard',
    cognitiveSkill: 'evaluate',
    presentationType: 'text',
    questionText:
      'Assertion (A): Accepting some technical debt by shipping a quick, imperfect design can be a rational short-term business decision.\nReason (R): Like financial debt, technical debt accrues interest in the form of extra effort on future changes, so the decision is rational only when the delayed payoff of shipping now outweighs that accumulating interest.\nWhich of the following is correct?',
    options: {
      A: 'A is false, but R is true.',
      B: 'Both A and R are true, but R is not the correct explanation of A.',
      C: 'A is true, but R is false.',
      D: 'Both A and R are true, and R is the correct explanation of A.',
    },
    correctAnswer: 'D',
    explanation:
      'Both statements are true and R is the reasoning that makes A defensible: the debt metaphor is useful precisely because it forces an explicit trade-off between immediate value and future interest, and a deliberate, time-boxed debt can be rational when shipping first wins more than the interest costs. Option B removes the cost-benefit link that makes the acceptance rational. Option C denies the interest mechanism at the heart of the metaphor. Option A denies the possibility of rational debt, which the reason’s own framing supports.',
    source: 'NETPrep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for NETPrep; the technical-debt metaphor and its trade-off logic follow standard software-engineering usage and the options were reviewed for a single defensible key.',
    tags: ['software-engineering', 'technical-debt', 'refactoring', 'maintenance'],
    learningObjective:
      'Evaluate when taking on technical debt is a rational decision.',
    batch: 'P2-U06-B3',
  },
]
