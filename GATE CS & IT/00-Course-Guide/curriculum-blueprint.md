# GATE 2027 CS & IT — Curriculum Blueprint

The plan assumes about twelve months of preparation at roughly three to four focused hours per day, ending with mock tests. If you have more or less time, keep the phase ORDER unchanged and stretch or squeeze the phases instead. The suggested percentages of study time add up to exactly 100 percent across the eleven subjects.

General Aptitude is deliberately first in the table below and also outside it: it is a daily habit that runs through every phase, not a subject to finish and forget. The table shows all eleven subjects in learning order, with their official syllabus place, the phase in which they are studied, their difficulty for a beginner, and the suggested share of study time.

## The five phases

| Phase | What you study | Goal when the phase ends |
| --- | --- | --- |
| Phase 1 — Foundations (about months 1-3) | Start General Aptitude practice (daily, forever). Learn C programming, recursion, pointers and the linear data structures. Start Engineering Mathematics with Discrete Mathematics. | You can read, write and trace C programs on paper, and you are fluent with logic, sets, relations and functions. |
| Phase 2 — Core hardware and full maths (about months 3-6) | Finish Programming and Data Structures (trees, heaps, graphs). Study Digital Logic, then Computer Organization and Architecture. Finish Engineering Mathematics (linear algebra, calculus, probability and statistics). | You can explain how a CPU runs a program, and every base maths tool is now ready for the subjects that follow. |
| Phase 3 — Abstract models and algorithms (about months 6-8) | Study Theory of Computation and Algorithms, with daily problem practice. These are the two 'thinking' subjects of GATE. | You can solve standard automata, grammar and algorithm questions without help, and your complexity arithmetic is fast. |
| Phase 4 — Systems software (about months 8-10) | Study Operating System, then Compiler Design, then Databases. Each one reuses your Phase 1-3 skills: C memory, grammars and trees. | The software stack is complete - from process scheduling to SQL queries - with numerical accuracy. |
| Phase 5 — Integration and exam mode (about months 10-12) | Study Computer Networks, then switch to full-syllabus revision and mock tests in exam conditions. Tick every topic twice in the completion checklist. | Exam-ready: full papers attempted in time, every mistake analysed by topic. |

## The eleven subjects in learning order

| Subject (in learning order) | Official syllabus | Difficulty | Study time |
| --- | --- | --- | --- |
| 1. General Aptitude | Common section (GA) - 15 marks for every paper | Easy to moderate | 10% |
| 2. Programming and Data Structures | Section 4 | Moderate (pointers and trees feel hard at first) | 12% |
| 3. Engineering Mathematics | Section 1 | Moderate to demanding (proof-style thinking) | 12% |
| 4. Digital Logic | Section 2 | Beginner-friendly | 5% |
| 5. Computer Organization and Architecture | Section 3 | Moderate (many formulas, very numerical) | 9% |
| 6. Theory of Computation | Section 6 | Demanding (abstract, but very pattern-based) | 9% |
| 7. Algorithms | Section 5 | Demanding (the hardest practice, the most repeatable marks) | 12% |
| 8. Operating System | Section 8 | Moderate (concept plus calculation) | 10% |
| 9. Compiler Design | Section 7 | Moderate to demanding (pattern-based once learned) | 6% |
| 10. Databases | Section 9 | Moderate (very trainable) | 8% |
| 11. Computer Networks | Section 10 | Moderate | 7% |

## Subject notes

### 1. General Aptitude

- **What it teaches:** General Aptitude is the common section of every GATE paper. It has four parts: verbal aptitude (grammar, vocabulary, reading), quantitative aptitude (data interpretation, numerical computation, mensuration, elementary statistics and probability), analytical aptitude (logic, analogy, numerical relations) and spatial aptitude (shape transformations, paper folding and patterns). It does not test computer science at all.
- **Why this place in the order:** GA carries 15 marks out of 100, which is more than most single technical subjects. These are the cheapest marks in the paper, because they need habit rather than genius. Fifteen marks can decide your rank band, so a steady daily habit beats any last-month push.
- **Prerequisites:** School-level English and school-level maths only. Nothing from the technical subjects is needed. — You can start GA on day one of preparation, before any technical subject.
- **Chapters planned:** Ch 1: Verbal aptitude practice (Basic English grammar; Basic vocabulary; Reading and comprehension); Ch 2: Quantitative aptitude practice (Data interpretation; Numerical computation and estimation; Mensuration and geometry; Elementary statistics and probability); Ch 3: Analytical aptitude practice (Logic: deduction and induction; Analogy; Numerical relations and reasoning); Ch 4: Spatial aptitude practice (Transformation of shapes)

**Objectives when done:**

- Answer grammar and vocabulary questions with a fixed, quick method.
- Read a short passage once and answer its questions without re-reading everything.
- Pull numbers from graphs, tables and charts without panic.
- Recognise analogy, logic and pattern question types at a glance.
- Mentally rotate, fold and transform simple shapes.
- Reach steady accuracy on timed GA sets of 15 questions.

**Connections forward:**

- **All subjects:** GA is independent of the technical subjects. Treat it as a daily habit attached to whatever phase you are in, not as a subject to finish.

### 2. Programming and Data Structures

- **What it teaches:** This subject teaches you how to write programs in the C language and how to store data inside a program. You start with simple C programs and functions, then meet recursion (functions that call themselves), then pointers and memory. After that you study the classic data structures one by one: arrays, stacks, queues, linked lists, trees, binary search trees, binary heaps and graphs.
- **Why this place in the order:** Almost every other subject silently assumes you can read C code. Question papers show C fragments and ask what they print, and every tree or graph question in Algorithms, Databases and Compiler Design is built on the structures you learn here. Of all subjects, this one gives the highest return on study time, which is why it comes second in the plan and carries about 12 percent of your study hours.
- **Prerequisites:** No programming background is needed. School maths (basic arithmetic and simple logic) is enough. Be ready to work on paper, because GATE is a pen-and-paper style exam. — Chapter 3 (pointers) is the first hard step for almost everyone - allow extra days for it.
- **Chapters planned:** Ch 1: C language basics (Programming in C); Ch 2: Functions and recursion (Recursion; after Chapter 1); Ch 3: Pointers, arrays and memory (Programming in C (pointers, arrays, memory - supporting detail); after Chapters 1-2); Ch 4: Arrays, stacks and queues (Arrays, stacks, queues, linked lists (arrays, stacks, queues); after Chapter 3); Ch 5: Linked lists (Arrays, stacks, queues, linked lists (linked lists); after Chapter 4); Ch 6: Trees and binary search trees (Trees, binary search trees, binary heaps (trees, BST); after Chapter 5); Ch 7: Binary heaps (Trees, binary search trees, binary heaps (heaps); after Chapter 6); Ch 8: Graphs and their representations (Graphs; after Chapters 4-6)

**Objectives when done:**

- Read any small C program and say exactly what it prints.
- Write and trace recursive functions, including the call stack.
- Work with pointers and memory without guessing.
- Choose the right structure (array, stack, queue, list, tree, heap, graph) for a given task.
- Do insert, delete, search and traverse operations by hand on every structure.
- Answer GATE code-tracing questions in under two minutes each.

**Connections forward:**

- **Algorithms:** Every structure you build here gets an algorithm there: trees become traversals, graphs become BFS and DFS.
- **Operating System:** Processes, stacks and memory management reuse the pointer and memory picture from Chapter 3.
- **Databases:** B and B+ tree indexes are direct children of your Chapter 6 trees.
- **Compiler Design:** The compiler walks your C code using the tree and stack ideas from here.
- **Computer Networks:** The socket API is used from a C-style program.

### 3. Engineering Mathematics

- **What it teaches:** Engineering Mathematics gives you the mathematical language of computer science. It has four parts. Discrete Mathematics covers logic, sets, relations, functions, partial orders, lattices, monoids, groups, graphs, and counting with recurrences and generating functions. Linear Algebra covers matrices, determinants, linear systems, eigenvalues and LU decomposition. Calculus covers limits, maxima and minima, the mean value theorem and integration. Probability and Statistics covers random variables, the famous distributions, summary numbers and Bayes theorem.
- **Why this place in the order:** This is not a side subject. Theory of Computation is literally built on logic, sets and relations. Algorithm analysis is recurrences and probability. Networks and Operating Systems use probability for performance questions. GATE also asks direct maths questions every year, and they are often the fastest marks in the paper once you know the method.
- **Prerequisites:** School maths: algebra, simple functions and basic set notation. No college maths is assumed. — If school maths feels rusty, refresh algebra for two or three days before Chapter 1.
- **Chapters planned:** Ch 1: Propositional and first-order logic (Propositional and first order logic); Ch 2: Sets, relations, functions, partial orders and lattices (Sets, relations, functions, partial orders and lattices; after Chapter 1); Ch 3: Monoids and groups (Monoids, Groups; after Chapter 2); Ch 4: Graphs: connectivity, matching, colouring (Graphs; after Chapter 2); Ch 5: Combinatorics: counting, recurrences, generating functions (Combinatorics; after Chapter 2); Ch 6: Matrices, determinants, linear systems (Matrices, determinants, system of linear equations); Ch 7: Eigenvalues, eigenvectors, LU decomposition (Eigenvalues and eigenvectors, LU decomposition; after Chapter 6); Ch 8: Limits, continuity, differentiability, maxima and minima (Limits, continuity and differentiability; Maxima and minima); Ch 9: Mean value theorem and integration (Mean value theorem; Integration; after Chapter 8); Ch 10: Random variables and distributions (Random variables and distributions; after Chapter 5); Ch 11: Mean, median, mode, standard deviation (Mean, median, mode and standard deviation; after Chapter 10); Ch 12: Conditional probability and Bayes theorem (Conditional probability and Bayes theorem; after Chapter 10)

**Objectives when done:**

- Turn English statements into logical formulas and back.
- Work fluently with sets, relations, functions, partial orders and lattices.
- Solve standard recurrence relations by substitution and by characteristic equation.
- Do matrix operations, determinants and eigenvalue calculations without slips.
- Find maxima, minima and simple integrals quickly.
- Compute probabilities, including conditional probability and Bayes theorem, with a tree diagram.

**Connections forward:**

- **Theory of Computation:** Logic, sets, relations and functions are the working language of automata and grammars.
- **Algorithms:** Recurrence relations become complexity expressions; probability explains average behaviour; combinatorics counts cases.
- **Computer Networks:** Probability and statistics appear directly in performance questions.
- **Digital Logic:** Boolean algebra is a cousin of the logic in Chapter 1.

### 4. Digital Logic

- **What it teaches:** Digital Logic shows how computers compute with only two values, 0 and 1. You learn Boolean algebra, and how to simplify logic with three official methods: algebraic rules, Karnaugh maps and the tabular method. Then you design combinational circuits (no memory, like adders) and sequential circuits (with memory, like counters), and finally you study how numbers are stored and processed in fixed point and floating point.
- **Why this place in the order:** This is the gentlest scoring subject in the syllabus: short chapters, small calculations and very repeatable question patterns. It is also the hardware base that Computer Organization and Architecture is built on - students who skip it usually get confused one phase later. The GATE 2027 syllabus openly names the three minimisation methods, so expect focused practice on them.
- **Prerequisites:** Binary numbers and simple algebra. No programming needed. — It is a good first hardware subject even if you have never opened a circuit book.
- **Chapters planned:** Ch 1: Boolean algebra and minimisation (Boolean algebra and minimisation (algebraic technique; Karnaugh map; tabular method)); Ch 2: Combinational circuit design (Design of combinational and sequential circuits (combinational part); after Chapter 1); Ch 3: Sequential circuit design (Design of combinational and sequential circuits (sequential part); after Chapter 2); Ch 4: Number representation and arithmetic (Number representation and arithmetic (fixed point; floating point))

**Objectives when done:**

- Simplify any Boolean expression with all three official methods.
- Design small combinational circuits from a truth table.
- Analyse and design flip-flop based sequential circuits and counters.
- Convert and compute in fixed point and floating point without sign errors.

**Connections forward:**

- **Computer Organization and Architecture:** The ALU and data paths of a CPU are built from the circuits you design here.
- **Programming and Data Structures:** Floating point explains how C stores decimal numbers.
- **Computer Networks:** Binary arithmetic returns in IPv4 addressing and subnetting.

### 5. Computer Organization and Architecture

- **What it teaches:** This subject explains how a CPU is built and how it runs your program, step by step. You study the instruction set and addressing modes, the design of the arithmetic and logic unit (ALU), the control unit in its two forms (hardwired and microprogrammed), memory interfacing and the memory hierarchy with cache mapping and performance, input/output using interrupts and DMA, and instruction pipelining with its hazards.
- **Why this place in the order:** COA is where the machine behind your code becomes visible. GATE loves its numerical questions: cache hit rates, average access time and pipeline speedup appear year after year. The GATE 2027 syllabus now openly names control unit design and cache memory mapping, so those areas deserve extra drills. COA is also the bridge subject - the OS manages exactly this hardware, and Networks reuses its performance thinking.
- **Prerequisites:** Digital Logic (gates, number representation) and the ability to read simple C code. — If DL minimisation is still slow, fix that first; ALU questions assume it.
- **Chapters planned:** Ch 1: Instruction set and addressing modes (Instruction set and addressing modes); Ch 2: Design of the ALU (Design of arithmetic and logic unit (ALU); after Chapter 1); Ch 3: Control unit: hardwired and microprogrammed (Design of control unit (hardwired; microprogrammed); after Chapter 2); Ch 4: Memory interfacing and hierarchy: performance, cache mapping (Memory interfacing and hierarchy (performance; cache memory mapping); after Chapter 1); Ch 5: I/O interface: interrupts and DMA (I/O interface (interrupt; DMA); after Chapter 1); Ch 6: Instruction pipelining and hazards (Instruction pipelining, pipeline hazards; after Chapters 1-3)

**Objectives when done:**

- Explain how one instruction executes, from fetch to write-back.
- Compute cache hit rates, average access time and memory performance numbers.
- Compare hardwired and microprogrammed control with clear reasons.
- Explain interrupt-driven I/O and DMA and when each is used.
- Calculate pipeline speedup and detect hazards in a given instruction sequence.

**Connections forward:**

- **Operating System:** The OS manages exactly the hardware described here - interrupts become system calls, memory becomes pages.
- **Digital Logic:** Your circuits become the ALU and data paths.
- **Computer Networks:** Performance metrics and speedup thinking are shared.
- **Programming and Data Structures:** Recursion and the call stack become visible in the machine.

### 6. Theory of Computation

- **What it teaches:** Theory of Computation answers a deep question with simple tools: what can a machine compute? You study regular expressions and finite automata, context-free grammars and push-down automata, the classes of regular and context-free languages with the pumping lemma, and finally Turing machines and problems that no computer can ever solve (undecidability).
- **Why this place in the order:** Students fear this subject because it looks abstract, yet its question patterns are among the most repeatable in GATE: convert this, minimise that, apply the pumping lemma here. It is also the direct foundation of Compiler Design - the parser is literally a push-down automaton built from a grammar. Learn it once well, and two subjects become easier.
- **Prerequisites:** Engineering Mathematics chapters 1-2 (logic, sets, relations, functions) must be solid. — If relation properties (reflexive, symmetric, transitive) feel shaky, revise them before Chapter 1.
- **Chapters planned:** Ch 1: Regular expressions and finite automata (Regular expressions and finite automata; after Maths chapters 1-2); Ch 2: Context-free grammars and push-down automata (Context-free grammars and push-down automata; after Chapter 1); Ch 3: Regular and context-free languages; pumping lemma (Regular and context-free languages, pumping lemma; after Chapters 1-2); Ch 4: Turing machines and undecidability (Turing machines and undecidability; after Chapter 3)

**Objectives when done:**

- Convert between regular expressions, NFAs and DFAs with confidence.
- Build parse trees and run a PDA on a given string.
- Apply the pumping lemma to prove that a language is not regular (or not context-free).
- Explain what a Turing machine can and cannot decide.
- Recognise the standard undecidable problems on sight.

**Connections forward:**

- **Compiler Design:** Grammars and automata become the parser; FIRST and FOLLOW sets come from context-free grammars.
- **Engineering Mathematics:** The proof-style thinking you trained in logic is used in every pumping-lemma proof.
- **Algorithms:** The same habit of exact case analysis.

### 7. Algorithms

- **What it teaches:** Algorithms teaches you how to solve problems with efficient step-by-step methods. You learn searching, sorting and hashing, how to measure running time and memory in the worst case using asymptotic notation, and the three great design techniques: greedy choice, dynamic programming and divide-and-conquer. Then you apply everything to graphs: traversals (breadth-first and depth-first), minimum spanning trees and shortest paths.
- **Why this place in the order:** This is the subject where GATE tests thinking, not memory: trace this code, compare these complexities, fill this DP table. It is also the subject that decides your speed - a student who knows data structures but not algorithms gets stuck on exactly the questions that carry high marks. Twelve percent of your study time goes here, second to none.
- **Prerequisites:** All of Programming and Data Structures, plus Engineering Mathematics chapters 5 and 10-12 (recurrences and probability). — Do not start this subject before finishing trees and graphs in the data structures part.
- **Chapters planned:** Ch 1: Asymptotic worst-case time and space complexity (Asymptotic worst case time and space complexity; after PDS chapters 1-8; Maths chapter 5); Ch 2: Searching, sorting and hashing (Searching, sorting, hashing; after Chapter 1); Ch 3: Design techniques: greedy, dynamic programming, divide-and-conquer (Algorithm design techniques (greedy; dynamic programming; divide-and-conquer); after Chapter 2); Ch 4: Graph traversals: BFS and DFS (Graph traversals; after PDS chapter 8); Ch 5: Minimum spanning trees (Minimum spanning trees; after Chapter 4); Ch 6: Shortest paths (Shortest paths; after Chapter 4)

**Objectives when done:**

- Derive and compare the Big-O, Big-Omega and Theta of code fragments.
- Trace every standard sort and explain when each one wins.
- Choose between greedy, dynamic programming and divide-and-conquer for a new problem.
- Fill a DP table correctly and read the answer out of it.
- Run BFS, DFS, Kruskal/Prim-style MST and shortest-path computations on small graphs by hand.

**Connections forward:**

- **Programming and Data Structures:** Every structure you studied gets its algorithm here.
- **Engineering Mathematics:** Recurrence relations become complexity expressions; probability explains average behaviour.
- **Computer Networks:** Routing problems are shortest-path problems in disguise.
- **Databases:** Index searching reuses sorting and tree thinking.

### 8. Operating System

- **What it teaches:** The operating system is the program that manages everything, and this subject studies it fully: system calls, processes, threads and inter-process communication, concurrency and synchronisation, deadlock, CPU and I/O scheduling, memory management and virtual memory, and file systems.
- **Why this place in the order:** OS is GATE's favourite subject for numerical questions: scheduling timelines, page replacement counts, semaphore values. The ideas also make two later subjects easier - Databases borrows locks and concurrency, and Networks borrows processes and IPC for the socket API. Almost every OS question can be solved with a diagram, which makes it very trainable.
- **Prerequisites:** COA (how the CPU, interrupts and memory work) and PDS Chapter 3 (pointers and memory). — The COA chapters on memory and interrupts should be fresh when you start.
- **Chapters planned:** Ch 1: System calls, processes, threads and IPC (System calls, processes, threads, inter-process communication; after COA chapter 5); Ch 2: Concurrency and synchronization (Concurrency and synchronization; after Chapter 1); Ch 3: Deadlock (Deadlock; after Chapter 2); Ch 4: CPU and I/O scheduling (CPU and I/O scheduling; after Chapter 1); Ch 5: Memory management and virtual memory (Memory management and virtual memory; after COA chapter 4); Ch 6: File systems (File systems; after Chapter 1)

**Objectives when done:**

- Explain process states, context switches and the role of system calls.
- Solve classic synchronisation problems with semaphores and monitors.
- Reason about deadlock conditions, prevention, avoidance and detection.
- Compute turnaround and waiting times for the standard scheduling algorithms.
- Compute page faults for FIFO, LRU and optimal replacement on a given reference string.
- Explain paging, virtual memory and file-system layout clearly.

**Connections forward:**

- **Computer Organization and Architecture:** The OS manages exactly that hardware; interrupts become system calls.
- **Databases:** Locks and concurrency become transactions and isolation.
- **Computer Networks:** Processes and IPC become sockets and connections.
- **Programming and Data Structures:** Queues become scheduling queues; the call stack becomes a process stack.

### 9. Compiler Design

- **What it teaches:** Compiler Design shows how your C program becomes machine code. You study lexical analysis (splitting source into tokens), parsing (checking structure against a grammar), syntax-directed translation (attaching meaning to the grammar), runtime environments (how memory is arranged while the program runs), intermediate code generation, and optimisation with data-flow analyses: constant propagation, liveness analysis and common sub-expression elimination.
- **Why this place in the order:** This subject turns your Theory of Computation knowledge into a working tool - the parser is a grammar machine, and GATE's questions about parse trees, FIRST and FOLLOW sets and three-address code are quick to score once the patterns are known. It is a small subject (about 6 percent of study time) with a high marks-per-hour ratio for a prepared student.
- **Prerequisites:** TOC chapters 2-3 (grammars, languages) and PDS (trees, recursion, memory layout). — Do not swap the order with TOC - grammars must come first.
- **Chapters planned:** Ch 1: Lexical analysis (Lexical analysis, parsing, syntax-directed translation (lexical analysis); after TOC chapters 2-3); Ch 2: Parsing (Lexical analysis, parsing, syntax-directed translation (parsing); after Chapter 1); Ch 3: Syntax-directed translation (Lexical analysis, parsing, syntax-directed translation (SDT); after Chapter 2); Ch 4: Runtime environments (Runtime environments; after PDS chapter 3; OS chapter 1); Ch 5: Intermediate code generation (Intermediate code generation; after Chapter 3); Ch 6: Local optimisation and data-flow analyses (Local optimisation and data flow analyses (constant propagation; liveness; common sub-expression elimination); after Chapter 5)

**Objectives when done:**

- Split source code into tokens by hand.
- Build parse trees and compute FIRST and FOLLOW sets.
- Run LL and LR style parse steps on small grammars.
- Write three-address code for expressions and control flow.
- Explain activation records and the runtime stack.
- Apply constant propagation, liveness and common sub-expression elimination to small code blocks.

**Connections forward:**

- **Theory of Computation:** Grammars and automata drive the parser; closure properties help understand language hierarchies.
- **Programming and Data Structures:** Trees, recursion and the runtime stack are used everywhere.
- **Operating System:** Runtime environments reuse the memory layout of processes.

### 10. Databases

- **What it teaches:** Databases teaches how data is stored, queried and kept correct. You study the ER-model (drawing a database before building it), the relational model with its three query languages (relational algebra, tuple calculus and SQL), integrity constraints and normal forms, file organization and indexing with B and B+ trees, and transactions with concurrency control.
- **Why this place in the order:** Database questions are among the most predictable in the paper: SQL queries, normal-form decomposition and B+ tree insertion appear in almost every cycle. Practice converts directly into marks here, which is why the subject earns 8 percent of your study time. Its ideas also complete your systems picture - locking and concurrency come from the OS, and B+ trees come from your data-structures work.
- **Prerequisites:** PDS Chapter 6 (trees) and Engineering Mathematics chapters 1-2 (sets and relations). OS Chapter 2 helps with transactions. — Weak tree drawing slows down Chapter 4 - revise BSTs first if needed.
- **Chapters planned:** Ch 1: ER-model (ER-model); Ch 2: Relational model: relational algebra, tuple calculus, SQL (Relational model (relational algebra; tuple calculus; SQL); after Maths chapter 2); Ch 3: Integrity constraints and normal forms (Integrity constraints, normal forms; after Chapter 2); Ch 4: File organization and indexing (B and B+ trees) (File organization, indexing (B and B+ trees); after PDS chapter 6); Ch 5: Transactions and concurrency control (Transactions and concurrency control; after OS chapter 2)

**Objectives when done:**

- Draw an ER diagram from a plain-English requirement.
- Write the same query in relational algebra, tuple calculus and SQL.
- Decompose a relation into a given normal form and check what is preserved.
- Build, search and insert into B and B+ trees by hand.
- Check conflict-serializability with a precedence graph and explain recovery basics.

**Connections forward:**

- **Programming and Data Structures:** B and B+ trees are tree structures; SQL needs structured thinking.
- **Engineering Mathematics:** Sets and relations are the exact foundation of the relational model.
- **Operating System:** Locks and concurrency become transaction control.

### 11. Computer Networks

- **What it teaches:** Computer Networks explains how computers talk to each other. You study the principles of layering, the basics of switching (circuit, packet and virtual circuit) with performance metrics, the data link layer (error detection, medium access control, Ethernet), routing with distance vector and link state algorithms, IPv4 with fragmentation, CIDR notation and NAT, TCP with flow control, congestion control and the socket API, and finally DNS and HTTP.
- **Why this place in the order:** This subject comes last in the plan because it quietly uses almost everything before it: probability for performance, COA for metrics, OS processes for the socket API, and binary arithmetic for addressing. The GATE 2027 syllabus shortened this section, so focus exactly on the named topics - subnetting, TCP windows and DNS/HTTP questions repeat heavily.
- **Prerequisites:** COA (performance metrics), Engineering Mathematics chapters 10-12 (probability), OS Chapter 1 (processes and IPC), and comfort with binary arithmetic. — If binary conversion is slow, drill it for two days before Chapter 5.
- **Chapters planned:** Ch 1: Principles of layering (Principles of layering); Ch 2: Switching and performance metrics (Basics of switching and performance metrics (circuit; packet; virtual circuit); after Chapter 1); Ch 3: Data link layer: error detection, MAC, Ethernet (Data link layer (error detection; Medium Access Control; Ethernet); after Chapter 1); Ch 4: Routing: distance vector and link state (Routing (distance vector; link state); after Chapter 2); Ch 5: IPv4: fragmentation, CIDR, NAT (IPv4 (fragmentation; CIDR notation; network address translation); after Chapter 2); Ch 6: TCP: flow control, congestion control, socket API (TCP (flow control; congestion control; socket API); after OS chapter 1); Ch 7: DNS and HTTP (DNS and HTTP; after Chapter 5)

**Objectives when done:**

- Explain why layers exist and what each layer adds.
- Compare switching types and compute simple performance metrics.
- Detect errors with checksum-style methods and explain MAC protocols.
- Trace distance vector and link state routing table updates.
- Do subnetting and CIDR arithmetic quickly and correctly.
- Explain TCP windows, congestion control phases, the socket API, DNS resolution and HTTP request flow.

**Connections forward:**

- **Operating System:** Processes and IPC underlie the socket API.
- **Digital Logic and Engineering Mathematics:** Binary arithmetic powers IPv4 addressing and subnetting.
- **Computer Organization and Architecture:** Performance metrics and speedup thinking are shared.
- **Algorithms:** Routing is a shortest-path problem in disguise.

## Mathematics practice plan

| Subject | Topic | What to practise | Why |
| --- | --- | --- | --- |
| Engineering Mathematics | Recurrence relations (Maths Ch. 5) | Solve standard recurrences by repeated substitution and by characteristic equation. | They become algorithm complexity derivations in Algorithms Chapter 1. |
| Engineering Mathematics | Conditional probability and Bayes (Maths Ch. 12) | Tree-diagram problems until they feel mechanical. | Direct probability questions appear in Maths, Networks and GA. |
| Engineering Mathematics | Matrices, determinants, eigenvalues (Maths Ch. 6-7) | Daily 10-minute drills of multiplication and determinants. | Fast, error-free linear algebra is quick marks in the paper. |
| Engineering Mathematics | Counting and combinatorics (Maths Ch. 5) | Word problems separating permutations from combinations. | Counting returns in TOC, Algorithms analysis and GA. |
| Theory of Computation | Pumping lemma proofs (TOC Ch. 3) | Template proofs that a language is not regular / not context-free. | A fixed-format proof question that repeats almost every year. |
| Theory of Computation | Closure and decision properties | Small-table memorisation plus derivations. | Short conceptual questions that reward exact knowledge. |
| Digital Logic | Fixed and floating point arithmetic (DL Ch. 4) | Conversion and arithmetic drills in both formats. | Number representation questions are direct formula marks. |
| Computer Organization and Architecture | Cache and pipeline arithmetic (COA Ch. 4, 6) | Average access time, hit rate and speedup calculations. | The most repeated COA numericals. |
| Operating System | Scheduling and page replacement computations (OS Ch. 4-5) | Gantt charts and page-fault tables for every standard policy. | GATE asks these as numericals almost every year. |
| Databases | Serializability and decomposition checks (DB Ch. 3, 5) | Precedence graphs, lossless-join and dependency-preservation checks. | They are procedural: practice makes them free marks. |
| Computer Networks | CIDR and subnetting arithmetic (CN Ch. 5) | Powers of two, prefix lengths and address-block calculations. | IPv4 questions are quick once the arithmetic is automatic. |
| General Aptitude | Estimation, ratios, series (GA Ch. 2) | Mental-maths speed drills on ratios, percentages and series. | GA quantitative marks depend on speed, not depth. |

## Programming practice plan

| Subject | Topic | What to practise | Why |
| --- | --- | --- | --- |
| Programming and Data Structures | C code tracing (PDS Ch. 1-3) | Trace loops, pointer updates and output on paper, line by line. | The exam is pen-and-paper: tracing skill is the tested skill. |
| Programming and Data Structures | Recursion (PDS Ch. 2) | Write factorial, Fibonacci, sum-of-digits style functions and draw the call stack. | Recursion questions appear in PDS and reappear in trees and compiler questions. |
| Programming and Data Structures | Linked lists (PDS Ch. 5) | Dry-run insert, delete and reverse operations node by node. | Pointer logic becomes easy only through repetition. |
| Programming and Data Structures | Trees, BST, heaps (PDS Ch. 6-7) | Insert, delete and traverse by hand; build heaps from arrays. | Traversals are asked directly and reused in DBMS indexing. |
| Programming and Data Structures | Graph representations (PDS Ch. 8) | Build adjacency lists and matrices for small graphs. | Every graph algorithm question starts with a representation. |
| Algorithms | Sorting and hashing traces (Algo Ch. 2) | Run each sort on a small array; resolve hash collisions step by step. | Direct trace questions are common and fast. |
| Algorithms | BFS / DFS / MST / shortest paths (Algo Ch. 4-6) | Full hand-runs on small weighted graphs, tables included. | Graph algorithm questions are procedural once practised. |
| Databases | SQL writing (DB Ch. 2) | Write queries from plain-English specs, then verify against sample data. | Writing SQL is a different skill from reading it. |
| Computer Networks | Socket API sketches (CN Ch. 6) | Write the client-server socket call sequence from memory. | The socket API is named in the GATE 2027 syllabus. |
| Compiler Design | Three-address code (CD Ch. 5) | Translate expressions and if/while code into three-address code. | Code-generation questions are pure pattern practice. |
| Operating System | Semaphores (OS Ch. 2) | Write pseudo-code for producer-consumer and readers-writers. | Synchronisation pseudo-code questions repeat in the paper. |

## Key chapter dependencies

| Prerequisite chapter(s) | Unlocks this chapter | Why the link matters |
| --- | --- | --- |
| PDS Ch. 2-3 (recursion, pointers) | Algorithms Ch. 1 (complexity) | You cannot analyse code you cannot trace. |
| PDS Ch. 4-5 (linear structures) | OS Ch. 4 (scheduling queues) | Scheduling queues are the queues you already built. |
| PDS Ch. 6 (trees) | DB Ch. 4 (B and B+ trees) | An index is a tree with extra rules. |
| PDS Ch. 8 (graph structures) | Algo Ch. 4-6 (graph algorithms) | Algorithms run on the representations you learned first. |
| Maths Ch. 1-2 (logic, sets, relations) | TOC Ch. 1-3 (automata, grammars) | Automata speak the language of sets and relations. |
| Maths Ch. 5 (combinatorics, recurrences) | Algo Ch. 1 (complexity) | Recurrences are the working form of complexity. |
| Maths Ch. 10-12 (probability) | CN Ch. 2 (performance metrics) | Network performance questions are probability questions. |
| DL Ch. 1-4 (logic, circuits, numbers) | COA Ch. 2-4 (ALU, control, memory) | The CPU is built from your circuits and number systems. |
| COA Ch. 4-5 (memory, interrupts) | OS Ch. 5 (virtual memory), CN Ch. 2 (metrics) | Paging builds on the memory hierarchy; metrics share the same thinking. |
| TOC Ch. 2 (grammars, PDA) | CD Ch. 2 (parsing) | The parser is a grammar machine. |
| OS Ch. 2 (concurrency, locks) | DB Ch. 5 (transactions) | Transaction isolation reuses locks and schedules. |
| OS Ch. 1 (processes, IPC) | CN Ch. 6 (socket API) | A socket is a channel between processes. |
