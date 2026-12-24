# GATE 2027 CS & IT — The Official Syllabus

The eleven subjects of the GATE 2027 Computer Science and Information Technology paper, subject by subject and unit by unit, in the official wording, each line with an easy-English reading. All sources were verified on 15 December 2026.

## The syllabus at a glance

| Subject | Main units | What the subject is about |
| --- | --- | --- |
| General Aptitude (GA) | Verbal; Quantitative; Analytical; Spatial | Basic English, maths, logic and shape reasoning. This part is common to all GATE papers and carries 15 marks. |
| Engineering Mathematics (Section 1) | Discrete Mathematics; Linear Algebra; Calculus; Probability and Statistics | The mathematical tools that are used across all computer science subjects. |
| Digital Logic (Section 2) | Boolean algebra and minimisation; combinational and sequential circuits; number representation and arithmetic | How computers compute: gates, logic simplification, circuits and the storing of numbers. |
| Computer Organization and Architecture (Section 3) | Instructions and addressing; ALU and control unit design; memory; I/O; pipelining | How a CPU is built and how it runs programs. |
| Programming and Data Structures (Section 4) | C programming; recursion; arrays, stacks, queues, linked lists; trees, heaps; graphs | How to write programs and how to organise data inside them. |
| Algorithms (Section 5) | Searching, sorting, hashing; complexity; design techniques; graph algorithms | How to solve problems with efficient, step-by-step methods. |
| Theory of Computation (Section 6) | Finite automata and regular languages; grammars and push-down automata; Turing machines; undecidability | What computers can compute and what they can never compute. |
| Compiler Design (Section 7) | Lexical analysis to parsing; runtime environments; intermediate code; optimisation and data flow | How a programming language is translated into machine code. |
| Operating System (Section 8) | Processes and threads; synchronisation; deadlock; scheduling; memory; file systems | How the system software manages the machine and its programs. |
| Databases (Section 9) | ER model; relational model and SQL; constraints and normal forms; file organisation and indexing; transactions | How data is stored, queried and kept correct. |
| Computer Networks (Section 10) | Layering; switching; data link; routing; IPv4; TCP; DNS and HTTP | How computers talk to each other over a network. |

## The subjects, unit by unit

### General Aptitude (GA)

*Common to all GATE papers - 15 marks*

#### Verbal Aptitude

- **Basic English grammar** (tenses, articles, adjectives, prepositions, conjunctions, verb-noun agreement, other parts of speech) — Questions test simple grammar: the correct verb form and the correct small words such as 'a' and 'the'.
- **Basic vocabulary** (words, idioms, phrases in context) — Know common words and common sayings (idioms), and choose the word that fits the sentence.
- **Reading and comprehension** (narrative sequencing) — Read a short passage and answer questions about it; also put the events of a story in the correct order.

#### Quantitative Aptitude

- **Data interpretation** (data graphs (bar graphs, pie charts and other graphs representing data), 2- and 3-dimensional plots, maps, tables) — Read numbers from graphs, charts, plots, maps and tables, and answer questions about them.
- **Numerical computation and estimation** (ratios, percentages, powers, exponents and logarithms, permutations and combinations, series) — Do quick maths: ratios, percentages, powers, logarithms, counting arrangements, and number series.
- **Mensuration and geometry** — Find lengths, areas and volumes of simple shapes using basic formulas.
- **Elementary statistics and probability** — Use simple ideas of data (average, spread) and chance to answer questions.

#### Analytical Aptitude

- **Logic: deduction and induction** (deduction, induction) — Draw sure conclusions from given statements (deduction), or find the likely rule behind examples (induction).
- **Analogy** — See how one pair of things is related, then match another pair in the same way.
- **Numerical relations and reasoning** — Find hidden patterns and relations between numbers, and use them to answer questions.

#### Spatial Aptitude

- **Transformation of shapes** (translation, rotation, scaling, mirroring, assembling, grouping, paper folding, cutting, patterns in 2 and 3 dimensions) — Picture how shapes move, turn, grow, flip, join or fold, both on paper and in your mind.

### Engineering Mathematics

*Section 1*

#### Discrete Mathematics

- **Propositional and first order logic** — Write statements as true/false symbols, including statements with 'for all' and 'there exists'. This is the base of logic questions.
- **Sets, relations, functions, partial orders and lattices** (sets, relations, functions, partial orders, lattices) — Study groups of items (sets), how items connect (relations, functions), and special ordered structures (partial orders, lattices).
- **Monoids, Groups** (monoids, groups) — Study algebraic systems built on one operation; groups are the most important of them.
- **Graphs** (connectivity, matching, colouring) — Study dots joined by lines: whether parts are connected, how to pair items (matching), and how to colour nodes so neighbours differ.
- **Combinatorics** (counting, recurrence relations, generating functions) — Count arrangements without listing them, and work with sequences that build on earlier terms.

#### Linear Algebra

- **Matrices, determinants, system of linear equations** (matrices, determinants, system of linear equations) — Work with number tables (matrices), their determinant values, and how to solve many equations together.
- **Eigenvalues and eigenvectors, LU decomposition** (eigenvalues and eigenvectors, LU decomposition) — Find the special numbers and directions of a matrix, and split a matrix into simple factors (LU).

#### Calculus

- **Limits, continuity and differentiability** — Check what a function approaches, whether it flows without jumps, and whether it has a slope at a point.
- **Maxima and minima** — Find the highest and lowest points of a function using derivatives.
- **Mean value theorem** — A rule saying that somewhere on a smooth curve the slope equals the average slope of the whole curve.
- **Integration** — Add up tiny pieces to find areas and totals; it is the reverse of differentiation.

#### Probability and Statistics

- **Random variables and distributions** (random variables, uniform distribution, normal distribution, exponential distribution, Poisson distribution, binomial distribution) — Study random quantities and their common patterns, such as the normal and the Poisson distributions.
- **Mean, median, mode and standard deviation** — Summarise data with a centre value (mean, median or mode) and a spread value (standard deviation).
- **Conditional probability and Bayes theorem** — Update the chance of an event when new information arrives, using the famous Bayes rule.

### Digital Logic

*Section 2*

#### (whole subject)

- **Boolean algebra and minimisation** (algebraic technique, Karnaugh map, tabular method) — Simplify logic expressions to use fewer gates, using the three official methods: algebra rules, Karnaugh maps, and the tabular method.
- **Design of combinational and sequential circuits** (combinational circuits, sequential circuits) — Build circuits without memory (combinational, like adders) and circuits with memory (sequential, like counters).
- **Number representation and arithmetic** (fixed point, floating point) — How computers store numbers (fixed and floating point) and how they add, subtract, multiply and divide them.

### Computer Organization and Architecture

*Section 3*

#### (whole subject)

- **Instruction set and addressing modes** (instruction set, addressing modes) — The commands a CPU understands, and the different ways one command can point to its data.
- **Design of arithmetic and logic unit (ALU)** — How the calculating part of the CPU is built to do maths and logic operations.
- **Design of control unit** (hardwired, microprogrammed) — How the CPU controller is built: as fixed circuits (hardwired) or as a small internal program (microprogrammed).
- **Memory interfacing and hierarchy** (performance, cache memory mapping) — How the CPU connects to memory, why memory comes in levels, how fast each level is, and how cache maps memory blocks.
- **I/O interface** (interrupt, DMA) — How the CPU talks to input and output devices: by interruption, or by direct memory access (DMA).
- **Instruction pipelining, pipeline hazards** (instruction pipelining, pipeline hazards) — How a CPU works like an assembly line, and the problems (hazards) that stall the line.

### Programming and Data Structures

*Section 4*

#### (whole subject)

- **Programming in C** — C is the only programming language named in the syllabus; code questions are asked in C.
- **Recursion** — Functions that call themselves to solve a problem in smaller steps.
- **Arrays, stacks, queues, linked lists** (arrays, stacks, queues, linked lists) — Basic ways to store data in order: numbered lists, last-in-first-out stacks, first-in-first-out queues, and chains of nodes.
- **Trees, binary search trees, binary heaps** (trees, binary search trees, binary heaps) — Branching structures: general trees, ordered binary search trees, and heaps that serve priority queues.
- **Graphs** — How to represent and use networks of nodes and edges inside programs.

### Algorithms

*Section 5*

#### (whole subject)

- **Searching, sorting, hashing** (searching, sorting, hashing) — Classic methods to find items, put items in order, and jump straight to data using a hash function.
- **Asymptotic worst case time and space complexity** — How to measure how slow and how memory-hungry an algorithm can be in its worst case, using Big-O style notation.
- **Algorithm design techniques** (greedy, dynamic programming, divide-and-conquer) — Three famous problem-solving patterns: take the best local choice (greedy), remember past results (dynamic programming), and split the problem (divide-and-conquer).
- **Graph traversals** — Visiting every node of a graph in a planned order, mainly breadth-first and depth-first search.
- **Minimum spanning trees** — The cheapest set of edges that still connects all nodes of a graph.
- **Shortest paths** — Finding the smallest-cost route between nodes in a weighted graph.

### Theory of Computation

*Section 6*

#### (whole subject)

- **Regular expressions and finite automata** (regular expressions, finite automata) — Simple pattern languages and the small machines (finite automata) that recognise them.
- **Context-free grammars and push-down automata** (context-free grammars, push-down automata) — Grammar rules for nested structures, and the stack machines that recognise them.
- **Regular and context-free languages, pumping lemma** (regular languages, context-free languages, pumping lemma) — The language classes these machines accept, and the pumping lemma used to prove that some languages fall outside a class.
- **Turing machines and undecidability** (Turing machines, undecidability) — The most general model of computation, and problems that no computer can ever solve (undecidable problems).

### Compiler Design

*Section 7*

#### (whole subject)

- **Lexical analysis, parsing, syntax-directed translation** (lexical analysis, parsing, syntax-directed translation) — The front part of a compiler: splitting code into tokens, checking its structure, and attaching meaning rules to the grammar.
- **Runtime environments** — How a program's data is arranged in memory while it runs, such as the stack of function calls.
- **Intermediate code generation** — Turning the checked code into a middle form that is easy to improve and to translate.
- **Local optimisation and data flow analyses** (constant propagation, liveness analysis, common sub-expression elimination) — Making code better: spreading known constant values, tracking which values are still needed, and removing repeated work.

### Operating System

*Section 8*

#### (whole subject)

- **System calls, processes, threads, inter-process communication** (system calls, processes, threads, inter-process communication) — How a program asks the OS for services, how running programs and their lighter parts (threads) work, and how they exchange data.
- **Concurrency and synchronization** — Making many tasks run together safely, using tools such as locks and semaphores.
- **Deadlock** — When tasks wait on each other forever: how it happens, and how to prevent or break it.
- **CPU and I/O scheduling** (CPU scheduling, I/O scheduling) — The rules that decide which task runs next on the CPU and which input/output request is served first.
- **Memory management and virtual memory** (memory management, virtual memory) — How the OS divides memory among processes and gives each one the feeling of more memory than is physically present.
- **File systems** — How the OS stores, names and protects files on the disk.

### Databases

*Section 9*

#### (whole subject)

- **ER-model** — Drawing the design of a database as entities, attributes and relationships before building the tables.
- **Relational model** (relational algebra, tuple calculus, SQL) — Data in tables, with the formal query languages (relational algebra, tuple calculus) and the practical one (SQL).
- **Integrity constraints, normal forms** (integrity constraints, normal forms) — Rules that keep data correct, and clean table designs (normal forms) that avoid repeated data.
- **File organization, indexing** (file organization, indexing (B and B+ trees)) — How records are stored on disk, and how indexes such as B and B+ trees make search fast.
- **Transactions and concurrency control** (transactions, concurrency control) — How databases keep each unit of work all-or-nothing (a transaction) and keep many users from corrupting shared data.

### Computer Networks

*Section 10*

#### (whole subject)

- **Principles of layering** — Why networks are built as layers, where each layer does one job and serves the layer above it.
- **Basics of switching and performance metrics** (circuit switching, packet switching, virtual circuit switching, performance metrics) — The ways data moves through a network (fixed circuits, small packets, virtual circuits) and how network speed and quality are measured.
- **Data link layer** (error detection, Medium Access Control, Ethernet) — The layer that moves frames between directly connected machines: finding errors, taking turns on the shared medium (MAC), and the Ethernet standard.
- **Routing** (distance vector routing, link state routing) — How routers choose paths: by asking neighbours (distance vector) or by building a full map of the network (link state).
- **IPv4** (fragmentation, CIDR notation, network address translation (NAT)) — The main internet addressing system: splitting big packets (fragmentation), grouping addresses (CIDR), and letting many devices share one public address (NAT).
- **TCP** (flow control, congestion control, socket API) — The reliable transport protocol: controlling the sender's speed (flow and congestion control) and the socket interface that programs use.
- **DNS and HTTP** (DNS, HTTP) — The name service that turns website names into addresses (DNS), and the main protocol of the web (HTTP).

## What is different in the GATE 2027 text

| Subject | The change | What it means for you |
| --- | --- | --- |
| General Aptitude (GA) | No change. | The 2027 wording matches the 2026 wording. Your GA preparation does not change. |
| Engineering Mathematics (Section 1) | No change. | All four units (Discrete Mathematics, Linear Algebra, Calculus, Probability and Statistics) are worded exactly as before. |
| Digital Logic (Section 2) | Rewritten. Minimisation now names its three methods (algebraic technique, Karnaugh map, tabular method). Circuit work now openly says 'design of' combinational and sequential circuits. | Practise all three simplification methods, not only K-maps, and be ready to design circuits, not just read them. |
| Computer Organization and Architecture (Section 3) | Rewritten. The control unit is now split into hardwired and microprogrammed design. Memory now names interfacing, performance and cache memory mapping. The old words 'data-path' and 'main memory and secondary storage' no longer appear. | Give extra time to control unit design and to cache mapping, because the new wording points straight at them. |
| Sections 4 to 9 (Programming and Data Structures, Algorithms, Theory of Computation, Compiler Design, Operating System, Databases) | No change. | The 2027 wording matches the 2026 wording for all six of these subjects. |
| Computer Networks (Section 10) | Rewritten and shortened. Switching now also includes performance metrics. The named items are: principles of layering; switching and performance metrics; error detection, Medium Access Control and Ethernet; distance vector and link state routing; IPv4 (fragmentation, CIDR, NAT); TCP (flow control, congestion control, socket API); DNS and HTTP. The 2026 text additionally named the OSI and TCP/IP protocol stacks, framing, Ethernet bridging, shortest path and flooding routing, the IP support protocols (ARP, DHCP, ICMP), UDP, SMTP, FTP and Email; these words are not present in the 2027 text. | Study exactly the 2027 list. Old books and old question papers may use the older, longer list, so always check against the 2027 wording first. |

## Sources used

| Official source | Link (verified 15 December 2026) | How it was used |
| --- | --- | --- |
| GATE 2027 official website (IIT Madras) | [https://gate2027.iitm.ac.in](https://gate2027.iitm.ac.in) | Home of the organising institute. It states that the GATE 2027 syllabi have been revised. |
| GATE 2027 - papers and syllabus page | [https://gate2027.iitm.ac.in/exam_papers_and_syllabus](https://gate2027.iitm.ac.in/exam_papers_and_syllabus) | Lists every paper and its official syllabus PDF; source of the marks split (100 marks per paper, GA 15 marks). |
| GATE 2027 CS syllabus (official PDF) | [https://gate2027.iitm.ac.in/static/doc/GATE2027_Syllabus/CS_GATE2027_Syllabus.pdf](https://gate2027.iitm.ac.in/static/doc/GATE2027_Syllabus/CS_GATE2027_Syllabus.pdf) | The official Computer Science and Information Technology syllabus reproduced in this document. |
| GATE 2027 GA syllabus (official PDF) | [https://gate2027.iitm.ac.in/static/doc/GATE2027_Syllabus/GA_GATE2027_Syllabus.pdf](https://gate2027.iitm.ac.in/static/doc/GATE2027_Syllabus/GA_GATE2027_Syllabus.pdf) | The official General Aptitude syllabus reproduced in this document. |
| GATE 2026 CS syllabus (official PDF) | [https://gate2026.iitg.ac.in/doc/GATE2026_Syllabus/CS_2026_Syllabus.pdf](https://gate2026.iitg.ac.in/doc/GATE2026_Syllabus/CS_2026_Syllabus.pdf) | Previous year's CS syllabus, used only for the change comparison in Section 5. |
| GATE 2026 GA syllabus (official PDF) | [https://gate2026.iitg.ac.in/doc/GATE2026_Syllabus/GA_2026_Syllabus.pdf](https://gate2026.iitg.ac.in/doc/GATE2026_Syllabus/GA_2026_Syllabus.pdf) | Previous year's GA syllabus, used only for the change comparison in Section 5. |
