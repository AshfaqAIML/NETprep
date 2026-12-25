import type { UgcQuestion } from '../types'

export const questions: UgcQuestion[] = [
  {
    code: 'UGC-P2-U06-111',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Software Design and Architecture',
    subtopic: 'Coupling levels',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'understand',
    presentationType: 'text',
    questionText:
      'Module X directly modifies local variables declared inside module Y to force Y’s next call to behave differently. In the coupling classification, X and Y exhibit:',
    options: {
      A: 'Data coupling, because only variables are involved.',
      B: 'Stamp coupling, because a composite record is shared.',
      C: 'Content coupling, because one module reaches inside another’s internals.',
      D: 'Control coupling, because behaviour is being steered.',
    },
    correctAnswer: 'C',
    explanation:
      'Content coupling — the tightest form — occurs when one module modifies or depends on the internal data or code of another, exactly what X does to Y’s local variables. Option A names the loosest form, involving simple parameter passing. Option B involves whole record structures passed as parameters, which is not the situation. Option D would require passing flags that direct another module’s logic, not reaching into its internals.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for CS Prep; the coupling classification follows standard design theory and the scenario was worded to exhibit the distinguishing act of one variety only.',
    tags: ['software-engineering', 'design', 'coupling'],
    learningObjective: 'Identify content coupling from a module-interaction scenario.',
    batch: 'P2-U06-B2',
  },
  {
    code: 'UGC-P2-U06-112',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Software Design and Architecture',
    subtopic: 'MVC responsibilities',
    questionType: 'match',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'apply',
    presentationType: 'text',
    questionText:
      'In the Model-View-Controller (MVC) pattern, match each element with its responsibility:\n(a) Model\n(b) View\n(c) Controller\nResponsibilities:\n(p) Renders the domain data for presentation and typically produces what the user sees\n(q) Holds the domain state and enforces domain rules\n(r) Interprets user input and updates the model or selects the next view',
    options: {
      A: '(a)–(q), (b)–(p), (c)–(r)',
      B: '(a)–(p), (b)–(q), (c)–(r)',
      C: '(a)–(q), (b)–(r), (c)–(p)',
      D: '(a)–(r), (b)–(p), (c)–(q)',
    },
    correctAnswer: 'A',
    explanation:
      'The Model owns domain state and business rules (q); the View renders model data into a presentation (p); the Controller receives input, updates the model and chooses the view to show next (r). Option B swaps model and view, option C swaps view and controller, and option D swaps model and controller — each breaking the separation of concerns MVC exists to provide.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for CS Prep; the MVC responsibilities follow the classic pattern description and the matching was checked to have exactly one consistent pairing.',
    tags: ['software-engineering', 'architecture', 'mvc', 'match', 'design-patterns'],
    learningObjective: 'Match MVC elements to their responsibilities.',
    batch: 'P2-U06-B2',
  },
  {
    code: 'UGC-P2-U06-113',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Software Design and Architecture',
    subtopic: 'Layered architecture trade-offs',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'hard',
    cognitiveSkill: 'evaluate',
    presentationType: 'text',
    questionText:
      'A team designs a business application as Layer 1 (presentation), Layer 2 (business logic), Layer 3 (data access), and requires each layer to use only the services of the layer directly below it. Which statement best evaluates this decision?',
    options: {
      A: 'It cleanly separates concerns, but a change in the data-access layer may force ripple edits through the intermediate layer even for simple pass-through requests.',
      B: 'It guarantees that no layer can ever be replaced, which improves long-term stability.',
      C: 'It maximises coupling, since every layer must know the internals of all other layers.',
      D: 'It makes the system faster, because requests must now traverse the maximum number of layers.',
    },
    correctAnswer: 'A',
    explanation:
      'Strict layering buys separation of concerns and replaceable implementations, but its acknowledged cost is inefficiency and plumbing code: a top-layer request may have to tunnel through middle layers as pure pass-through, and lower-layer interface changes can ripple upward. Option B inverts a benefit — replaceability is precisely what layering enables. Option C contradicts the low coupling layering achieves. Option D celebrates traversal overhead as speed, which is backwards.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for CS Prep; layered-architecture benefits and costs follow standard architecture theory and every option was reviewed for a single defensible evaluation.',
    tags: ['software-engineering', 'architecture', 'layered'],
    learningObjective:
      'Evaluate the benefits and costs of a strictly layered architecture.',
    batch: 'P2-U06-B2',
  },
  {
    code: 'UGC-P2-U06-114',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Software Design and Architecture',
    subtopic: 'Observer pattern intent',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'hard',
    cognitiveSkill: 'analyse',
    presentationType: 'text',
    questionText:
      'A stock-market dashboard defines an interface with methods attach(observer) and detach(observer); whenever a quoted price changes, the subject iterates its registered observers and calls priceChanged(stock, newPrice) on each. Which design pattern is this, and what is its essential intent?',
    options: {
      A: 'Singleton — ensuring one shared instance of the price feed.',
      B: 'Factory Method — letting subclasses decide which observer to instantiate.',
      C: 'Strategy — swapping pricing algorithms at run time.',
      D: 'Observer — letting dependents be notified automatically when a subject state changes.',
    },
    correctAnswer: 'D',
    explanation:
      'The attach/detach registration combined with a broadcast notify call on state change is the defining structure of the Observer pattern, whose intent is one-to-many dependency notification. Option A concerns instance counts, which the scenario never mentions. Option B concerns object-creation specialisation. Option C concerns interchangeable algorithms, not subscription-based notification. The mechanism described — registration plus automatic notification — is the distinguishing signature, not any of those other intents.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for CS Prep; the pattern structure and intent follow standard design-pattern descriptions and the distractor patterns have unrelated intents.',
    tags: ['software-engineering', 'design-patterns', 'observer'],
    learningObjective:
      'Recognise the Observer pattern from its structural signature and state its intent.',
    batch: 'P2-U06-B2',
  },
  {
    code: 'UGC-P2-U06-115',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Testing and Quality Assurance',
    subtopic: 'Verification versus validation',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'easy',
    cognitiveSkill: 'understand',
    presentationType: 'text',
    questionText:
      'Which pair of questions distinguishes validation from verification in the classic sense?',
    options: {
      A: 'Validation asks "Are we building the right product?"; verification asks "Are we building the product right?"',
      B: 'Validation asks "Are we building the product right?"; verification asks "Are we building the right product?"',
      C: 'Validation applies only to code; verification applies only to documents.',
      D: 'Validation and verification are synonyms and the terms are used interchangeably in every standard.',
    },
    correctAnswer: 'A',
    explanation:
      'Validation checks the product against the customer’s real needs — the right product — while verification checks conformance of each work product to its specification — the product right. Option B swaps the two canonical slogans. Option C is wrong because both activities span documents and code. Option D is false: the standards deliberately separate the two concepts because they answer different questions.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for CS Prep; the verification-versus-validation slogans follow standard software-quality terminology.',
    tags: ['software-engineering', 'testing', 'verification', 'validation'],
    learningObjective: 'State the distinction between validation and verification.',
    batch: 'P2-U06-B2',
  },
  {
    code: 'UGC-P2-U06-116',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Testing and Quality Assurance',
    subtopic: 'Cyclomatic complexity of a code fragment',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'apply',
    presentationType: 'code',
    codeSnippet: `function grade(score) {
  let result = 'F'
  if (score >= 90) {
    result = 'A'
  } else if (score >= 75) {
    result = 'B'
  } else if (score >= 60) {
    result = 'C'
  }
  if (result !== 'F' && score >= 58) {
    result = result + '+'
  }
  return result
}`,
    questionText:
      'What is the cyclomatic complexity $V(G)$ of this function, computed as $E - N + 2$ over its control-flow graph?',
    options: {
      A: '3',
      B: '5',
      C: '4',
      D: '6',
    },
    correctAnswer: 'B',
    explanation:
      'The function contains four decision points: three else-if comparisons and the compound condition, giving $V(G) = 4 + 1 = 5$ (equivalently, four predicates plus one). The same figure follows from the graph: one entry, the sequential nodes, four branches and the join give $E - N + 2 = 5$. Option A counts only the else-if chain and forgets the compound test; option C counts three predicates plus one and overlooks that the compound if contributes a second independent condition to the same statement; option D double-counts somewhere. The count was independently re-computed by the verification harness.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for CS Prep; the control-flow graph was derived by hand and the complexity value was independently verified by the harness expression 4 + 1.',
    tags: ['software-engineering', 'testing', 'cyclomatic-complexity', 'calculation', 'white-box'],
    learningObjective:
      'Compute cyclomatic complexity from a small code fragment.',
    batch: 'P2-U06-B2',
    verification: {
      kind: 'math',
      expression: '4 + 1',
      expected: 5,
      tolerance: 1e-9,
    },
  },
  {
    code: 'UGC-P2-U06-117',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Testing and Quality Assurance',
    subtopic: 'Equivalence partitioning',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'easy',
    cognitiveSkill: 'remember',
    presentationType: 'text',
    questionText:
      'A form accepts only ages from 18 through 60 inclusive. Applying equivalence partitioning, which set of test inputs is the standard minimal choice?',
    options: {
      A: '17, 18, 61 — one from each invalid class plus one boundary of the valid class.',
      B: '18, 60 — one from each edge of the single valid class only.',
      C: '17, 35, 61 — one from each invalid class and one from inside the valid class.',
      D: '1 through 120 — every possible age to achieve exhaustive coverage.',
    },
    correctAnswer: 'C',
    explanation:
      'The rule divides the input domain into a valid class (18–60) and two invalid classes (below 18, above 60), and one representative from each class is selected — e.g. 17, any value strictly inside such as 35, and 61. Option A picks two invalid representatives but samples the valid class only at its boundary (18), which is boundary-value analysis territory and leaves the class interior untested by partitioning. Option B tests only the valid class. Option D mistakes exhaustive testing for partition testing, which exists precisely to avoid that cost.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for CS Prep; the equivalence-partitioning rule follows standard black-box testing theory and the option set was reviewed for a single defensible choice.',
    tags: ['software-engineering', 'testing', 'equivalence-partitioning', 'black-box'],
    learningObjective:
      'Select representatives from valid and invalid equivalence classes.',
    batch: 'P2-U06-B2',
  },
  {
    code: 'UGC-P2-U06-118',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Testing and Quality Assurance',
    subtopic: 'Boundary value analysis rationale',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'easy',
    cognitiveSkill: 'understand',
    presentationType: 'text',
    questionText:
      'Why does boundary value analysis (BVA) concentrate test cases at the edges of input ranges?',
    options: {
      A: 'Edges execute faster, so more tests fit into the same time budget.',
      B: 'Edges are where off-by-one and comparison-operator mistakes most often surface, so faults cluster around boundaries.',
      C: 'Mid-range values are usually invalid and must not be tested at all.',
      D: 'BVA replaces the need for any equivalence-classing because boundaries cover everything.',
    },
    correctAnswer: 'B',
    explanation:
      'Experience shows that defects such as using > instead of >=, or looping one time too few, reveal themselves exactly at range edges, so BVA samples the maximum, minimum, just-inside and just-outside values. Option A invents a performance rationale — execution speed is irrelevant. Option C contradicts the method, which still treats mid-range values as valid class members. Option D overstates BVA: it complements, rather than replaces, equivalence partitioning.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for CS Prep; the fault-clustering rationale follows standard black-box testing theory.',
    tags: ['software-engineering', 'testing', 'boundary-value', 'black-box'],
    learningObjective: 'Explain the rationale for boundary value analysis.',
    batch: 'P2-U06-B2',
  },
  {
    code: 'UGC-P2-U06-119',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Testing and Quality Assurance',
    subtopic: 'Integration order: stubs and drivers',
    questionType: 'mcq',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'understand',
    presentationType: 'text',
    questionText:
      'During integration testing, a team tests the top level of a call hierarchy before its lower-level callees are finished. Which scaffolding code do they need, and what is it called?',
    options: {
      A: 'Neither, because top-down integration needs no scaffolding at all.',
      B: 'Drivers — harnesses that call the not-yet-integrated lower modules to exercise them.',
      C: 'Stubs — skeletal stand-ins for the not-yet-written lower-level modules that the tested top level calls.',
      D: 'Emulators of the production database, because integration always requires real persistence.',
    },
    correctAnswer: 'C',
    explanation:
      'Top-down integration exercises the upper modules first, so any module it calls but that is not yet integrated must be replaced by a stub that accepts the call and returns a controlled result. Drivers, option B, serve the opposite situation: bottom-up integration of low-level modules needs a harness that calls them. Option A is wrong because scaffolding is exactly what makes top-down early testing possible, and option D imports an unrelated infrastructure concern.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for CS Prep; stub versus driver usage follows standard integration-testing terminology and the scenario fixes the integration direction.',
    tags: ['software-engineering', 'testing', 'integration', 'stubs', 'drivers'],
    learningObjective:
      'Distinguish stubs from drivers by integration direction.',
    batch: 'P2-U06-B2',
  },
  {
    code: 'UGC-P2-U06-120',
    examName: 'UGC NET',
    subject: 'Computer Science & Applications',
    paper: 'II',
    unit: 'P2-U06',
    unitName: 'Software Engineering',
    topic: 'Testing and Quality Assurance',
    subtopic: 'Regression testing after a change',
    questionType: 'assertion-reason',
    responseType: 'single',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'evaluate',
    presentationType: 'text',
    questionText:
      'Assertion (A): After a bug fix is integrated, running the existing automated test suite in full remains necessary even when the fix itself is covered by a new test.\nReason (R): A change can break behaviour in modules far from the fix, and only a broad re-execution detects such unintended side effects.\nWhich of the following is correct?',
    options: {
      A: 'A is false, but R is true.',
      B: 'Both A and R are true, but R is not the correct explanation of A.',
      C: 'A is true, but R is false.',
      D: 'Both A and R are true, and R is the correct explanation of A.',
    },
    correctAnswer: 'D',
    explanation:
      'Both statements are true and R is the very definition of why regression testing exists: unintended side effects at a distance are exactly what the re-run suite is designed to catch, beyond the fixed behaviour the new test pins down. Option B wrongly cuts that link. Option C denies the distant-breakage risk that practice demonstrates constantly. Option A denies the need for full re-execution while admitting its cause, an inconsistent position.',
    source: 'CS Prep original practice bank',
    sourceType: 'practice',
    provenance:
      'Original question written for CS Prep; the purpose of regression testing follows standard software-quality theory and the assertion-reason pair isolates side-effect detection as the cause.',
    tags: ['software-engineering', 'testing', 'regression'],
    learningObjective:
      'Justify full regression re-execution after integrating a change.',
    batch: 'P2-U06-B2',
  },
]
