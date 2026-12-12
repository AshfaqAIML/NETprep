# 14 — Syllabus Taxonomy (Official, Year-Verified)

| | |
|---|---|
| **Document** | NETPrep Unified CBT — Syllabus Taxonomy |
| **Series** | Phase B — Examination rules verification (Prompt 3) |
| **Syllabus sources verified on** | 2026-12-12 |
| **Scope** | UGC NET Paper I (code 00), UGC NET Paper II Computer Science & Applications (code 87), GATE 2027 CS, GATE 2027 DA, GATE 2027 GA (common) |

> **Independence statement.** NETPrep is an independent preparation platform, not affiliated with NTA, UGC, the IITs or IISc. Syllabi below are transcribed from the authorities' official documents (source IDs U4, U5, G4, G5, G6 — see [`13-exam-rule-verification-register.md`](./13-exam-rule-verification-register.md) §2) so that every question in the banks can be mapped to an official, year-verified syllabus node.

> **2027 revision warning.** "The syllabi for the GATE 2027 test papers have been revised." (GATE 2027 official website, rule `GC-17`). The GATE sections below are the **2027** lists. Any question bank seeded from pre-2027 GATE syllabi must be re-mapped before use. The UGC NET syllabus documents (U4/U5) are the current NET Bureau issues referenced by the December 2026 bulletin (rule `UG-08` context).

---

## 1. Taxonomy design

### 1.1 Goals

1. **One bank, many exams.** Questions carry stable taxonomy IDs so the same verified item can serve UGC NET Paper II, GATE CS or GATE DA where the official topics genuinely overlap (see §7).
2. **Year pinning.** Taxonomy nodes record the source document and verification date; when an authority revises a syllabus (as GATE did for 2027), a new taxonomy version is created and old mappings remain intact for historical attempts.
3. **Blueprint addressing.** Exam-profile sections select questions by taxonomy ID ranges (e.g. "GATE-CS-S05" for Algorithms), never by free-text tags.

### 1.2 ID scheme

| Scope | Pattern | Example |
|---|---|---|
| UGC NET Paper I units | `UGC-P1-U{01..10}` | `UGC-P1-U01` = Teaching Aptitude |
| UGC NET Paper I topics | `UGC-P1-U{nn}-T{nn}` | `UGC-P1-U01-T01` = Teaching: concept, objectives, levels |
| UGC NET Paper II CS units | `UGC-P2-CS87-U{01..10}` | `UGC-P2-CS87-U01` = Discrete Structures and Optimization |
| GATE CS sections | `GATE-CS-S{01..10}` | `GATE-CS-S01` = Engineering Mathematics |
| GATE DA sections | `GATE-DA-S{01..07}` | `GATE-DA-S01` = Probability and Statistics |
| GATE GA (common) | `GATE-GA-S{01..04}` | `GATE-GA-S02` = Quantitative Aptitude |

Stable IDs are **never renumbered**; a removed topic is retired in place, and new topics append.

### 1.3 Mapping to the content architecture

The repo's existing authoring layer (`content/ugc-net/paper-1/u01-b1.ts`, `content/ugc-net/paper-2/u03-b1.ts`, manifest in `content/ugc-net/manifest.ts`) already follows the ten-unit structure of both UGC papers; the taxonomy IDs formalize that mapping (`u01-b1` ≡ `UGC-P1-U01` block 1). GATE banks (future) will use `GATE-CS-*` / `GATE-DA-*` IDs.

---

## 2. UGC NET — Paper I (code 00), 10 units

Source: U4 (UGC NET Bureau syllabus, "GENERAL PAPER ON TEACHING & RESEARCH APTITUDE", Code No. 00). Paper I assesses "teaching and research capabilities … comprehension, analysis, evaluation, understanding the structure of arguments, deductive and inductive reasoning … general awareness about teaching and learning processes in higher education … interaction between people, environment, natural resources and their impact on quality of life."

**Official distribution rule (`UG-35`):** "Five questions each carrying 2 marks are to be set from each Module" — i.e. **5 questions per unit**, 10 units → 50 questions / 100 marks. This is the only UGC NET paper with an officially published unit-wise distribution.

**Official accessibility provision (`UG-36`):** "Whenever graphical/pictorial question(s) are set for sighted candidates, a passage followed by equal number of questions and weightage be set for visually impaired candidates."

| Unit ID | Unit name | Official topics (transcribed) |
|---|---|---|
| `UGC-P1-U01` | **Teaching Aptitude** | Teaching: concept, objectives, levels of teaching (Memory, Understanding and Reflective), characteristics and basic requirements. Learner's characteristics: characteristics of adolescent and adult learners (Academic, Social, Emotional and Cognitive), individual differences. Factors affecting teaching related to: Teacher, Learner, Support material, Instructional facilities, Learning environment and Institution. Methods of teaching in institutions of higher learning: Teacher-centred vs. Learner-centred methods; Off-line vs. On-line methods (Swayam, Swayamprabha, MOOCs etc.). Teaching support system: Traditional, Modern and ICT-based. Evaluation systems: Elements and types of evaluation, evaluation in Choice Based Credit System in higher education, computer-based testing, innovations in evaluation systems. |
| `UGC-P1-U02` | **Research Aptitude** | Research: meaning, types and characteristics, positivism and post-positivistic approach to research. Methods of research: Experimental, Descriptive, Historical, Qualitative and Quantitative methods. Steps of research. Thesis and article writing: format and styles of referencing. Application of ICT in research. Research ethics. |
| `UGC-P1-U03` | **Comprehension** | A passage of text is given; questions are asked from the passage to be answered. |
| `UGC-P1-U04` | **Communication** | Communication: meaning, types and characteristics of communication. Effective communication: Verbal and Non-verbal, Inter-Cultural and group communications, Classroom communication. Barriers to effective communication. Mass-Media and Society. |
| `UGC-P1-U05` | **Mathematical Reasoning and Aptitude** | Types of reasoning. Number series, letter series, codes and relationships. Mathematical aptitude (Fraction, Time & Distance, Ratio, Proportion and Percentage, Profit and Loss, Interest and Discounting, Averages etc.). |
| `UGC-P1-U06` | **Logical Reasoning** | Understanding the structure of arguments: argument forms, structure of categorical propositions, Mood and Figure, Formal and Informal fallacies, uses of language, connotations and denotations of terms, Classical square of opposition. Evaluating and distinguishing deductive and inductive reasoning. Analogies. Venn diagram: simple and multiple use for establishing validity of arguments. Indian Logic: means of knowledge. Pramanas: Pratyaksha (Perception), Anumana (Inference), Upamana (Comparison), Shabda (Verbal testimony), Arthapatti (Implication) and Anupalabddhi (Non-apprehension). Structure and kinds of Anumana (inference), Vyapti (invariable relation), Hetvabhasas (fallacies of inference). |
| `UGC-P1-U07` | **Data Interpretation** | Sources, acquisition and classification of data. Quantitative and qualitative data. Graphical representation (Bar-chart, Histograms, Pie-chart, Table-chart and Line-chart) and mapping of data. Data interpretation. Data and governance. |
| `UGC-P1-U08` | **Information and Communication Technology (ICT)** | ICT: general abbreviations and terminology. Basics of Internet, Intranet, E-mail, Audio and Video-conferencing. Digital initiatives in higher education. ICT and governance. |
| `UGC-P1-U09` | **People, Development and Environment** | Development and environment: Millennium Development and Sustainable Development Goals. Human and environment interaction: anthropogenic activities and their impacts on environment. Environmental issues: local, regional and global; air, water, soil, noise pollution; waste (solid, liquid, biomedical, hazardous, electronic); climate change and its socio-economic and political dimensions. Impacts of pollutants on human health. Natural and energy resources: Solar, Wind, Soil, Hydro, Geothermal, Biomass, Nuclear and Forests. Natural hazards and disasters: mitigation strategies. Environmental Protection Act (1986), National Action Plan on Climate Change, international agreements/efforts — Montreal Protocol, Rio Summit, Convention on Biodiversity, Kyoto Protocol, Paris Agreement, International Solar Alliance. |
| `UGC-P1-U10` | **Higher Education System** | Institutions of higher learning and education in ancient India. Evolution of higher learning and research in post-independence India. Oriental, conventional and non-conventional learning programmes in India. Professional, technical and skill-based education. Value education and environmental education. Policies, governance and administration. |

---

## 3. UGC NET — Paper II: Computer Science and Applications (code 87), 10 units

Source: U5 (UGC NET Bureau syllabus, "COMPUTER SCIENCE AND APPLICATIONS", Code No. 87 — official document issued as an "English Only" version, `UG-37`). No unit-wise question distribution is published for Paper II (`GC-26`-style gap; see Doc 12 §7).

| Unit ID | Unit name | Official topics (transcribed, condensed) |
|---|---|---|
| `UGC-P2-CS87-U01` | **Discrete Structures and Optimization** | Mathematical logic: propositional and predicate logic, equivalences, normal forms, quantifiers, rules of inference. Sets and relations: operations, representation and properties, equivalence relations, partial ordering. Counting, mathematical induction and discrete probability: basics of counting, pigeonhole, permutations and combinations, inclusion–exclusion, Bayes' theorem. Group theory: groups, subgroups, semi-groups, products/quotients, isomorphism/homomorphism/automorphism, rings, integral domains, fields, applications. Graph theory: simple/multigraph/weighted graphs, paths and circuits, shortest paths, Eulerian/Hamiltonian paths and circuits, planner graphs, graph colouring, bipartite graphs, trees, rooted trees, prefix codes, traversals, spanning trees and cut-sets. Boolean algebra: functions and representation, simplification. Optimization: linear programming (model, graphical solution, simplex and dual simplex, sensitivity analysis), integer programming, transportation and assignment models, PERT–CPM (diagram representation, critical path, resource levelling, cost considerations in project scheduling). |
| `UGC-P2-CS87-U02` | **Computer System Architecture** | Digital logic circuits and components (gates, Boolean algebra, map simplification, combinational and sequential circuits, flip-flops, ICs, decoders, multiplexers, registers, counters, memory unit). Data representation (number systems, complements, fixed/floating point, error detection codes, computer arithmetic algorithms). Register transfer and micro-operations. Basic computer organization and design (stored program organization, instruction codes, timing and control, instruction cycle, memory-reference instructions, I/O, interrupt). Programming the basic computer (machine/assembly language, assembler, loops, subroutines, I/O programming). Microprogrammed control (control memory, address sequencing). CPU (general register and stack organization, instruction formats, addressing modes, RISC/CISC). Pipeline and vector processing (parallel processing, arithmetic/instruction pipeline, vector processing, array processors). Input-output organization (peripherals, interface, asynchronous transfer, modes of transfer, priority interrupt, DMA, serial communication). Memory hierarchy (main, auxiliary, associative, cache, virtual memory, management hardware). Multiprocessors (characteristics, interconnection, arbitration, communication and synchronization, cache coherence, multicore). |
| `UGC-P2-CS87-U03` | **Programming Languages and Computer Graphics** | Language design and translation issues (concepts, paradigms, environments, virtual computers, binding times, syntax, translation stages, formal transition models). Elementary data types (properties; scalar and composite). Programming in C (tokens, identifiers, data types, sequence/subprogram control, arrays, structures, unions, strings, pointers, functions, file handling, command-line arguments, preprocessors). Object-oriented programming (class, object, instantiation, inheritance, encapsulation, abstract class, polymorphism). Programming in C++ (tokens, operators, control statements, parameter passing, virtual functions, constructors/destructors, overloading, templates, exception/event handling, streams/files, multi-file programs). Web programming (HTML, DHTML, XML, scripting, Java, servlets, applets). Computer graphics (video-display devices, raster-scan and random-scan systems, monitors, input devices, points/lines, line-drawing algorithms, mid-point circle/ellipse, scan-line fill, boundary/flood fill). 2-D geometrical transforms and viewing (translation, scaling, rotation, reflection, shear; matrix and homogeneous coordinates; composite transforms; coordinate-system transforms; viewing pipeline; window-to-viewport; clipping algorithms). 3-D object representation, geometric transformations and viewing (polygon/quadric surfaces, spline representations, Bezier and B-spline curves and surfaces, illumination models, polygon rendering, projections). |
| `UGC-P2-CS87-U04` | **Database Management Systems** | Database system concepts and architecture (models, schemas, instances, three-schema architecture, data independence, languages, centralized and client/server architectures). Data modelling (ER diagram, relational model: constraints, languages, design and programming, schemas, updates and constraint violations; relational algebra and calculus; Codd rules). SQL (DDL and data types, constraints, queries, insert/delete/update, views, stored procedures and functions, triggers, SQL injection). Normalization (functional dependencies, algorithms for query processing and optimization, transaction processing, concurrency control, recovery, object and object-relational databases, security and authorization). Enhanced data models (temporal, multimedia, deductive, XML/internet, mobile, GIS, genome, distributed databases). Data warehousing and data mining (modelling for warehouses, concept hierarchy, OLAP/OLTP, association rules, classification, clustering, regression, SVM, k-NN, HMM, summarization, dependency modelling, link analysis, sequencing analysis, social network analysis). Big data systems (characteristics, types, architecture, Map-Reduce, Hadoop, distributed file systems, HDFS). NoSQL (query optimization, products, querying and managing, indexing and ordering, NoSQL in cloud). |
| `UGC-P2-CS87-U05` | **System Software and Operating System** | System software (machine/assembly/high-level languages, compilers and interpreters, loading/linking/relocation, macros, debuggers). OS basics (structure, operations and services, system calls, design and implementation, system boot). Process management (scheduling and operations, IPC, client–server communication, synchronization, critical section, Peterson's solution, semaphores). Threads (multicore programming, multithreading models, libraries, implicit threading, threading issues). CPU scheduling (criteria, algorithms, thread/real-time scheduling). Deadlocks (characterization, handling, prevention, avoidance, detection, recovery). Memory management (contiguous allocation, swapping, paging, segmentation, demand paging, page replacement, frame allocation, thrashing, memory-mapped files). Storage management (mass storage, disk structure/scheduling/management, RAID). File and I/O systems (access methods, directories, file-system structure/implementation/mounting/sharing, allocation methods, free-space management, recovery; I/O hardware, application interface, kernel I/O subsystem). Security (protection, access matrix, access control, revocation, program and system/network threats, cryptography, user authentication, defenses). Virtual machines (types, implementations, virtualization). Linux OS (design principles, kernel modules, process management, scheduling, memory, file systems, I/O, IPC, network structure). Windows OS (design principles, system components, terminal services, file system, networking). Distributed systems (network-based OS types, communication protocols, robustness, design issues, distributed file systems). |
| `UGC-P2-CS87-U06` | **Software Engineering** | Software process models (generic process model, task sets, process patterns; lifecycle, prescriptive models, project management, component-based and aspect-oriented development, formal methods; agile — XP, adaptive, Scrum, DSDM, FDD, Crystal, web engineering). Software requirements (functional/non-functional, eliciting, use cases, analysis and modelling, review, SRS). Software design (abstraction, architecture, patterns, separation of concerns, modularity, information hiding, functional independence, cohesion/coupling, OO design, data/architectural/UI/component design). Software quality (McCall's and ISO 9126 factors, quality control/assurance, risk management — RMMM, reliability). Estimation and scheduling (software sizing, LOC/FP, cost and effort, COCOMO, scheduling/staffing, timeline charts). Software testing (V&V, error/fault/bug/failure, unit and integration, white-box and black-box, basis path, control-structure testing, test-case derivation, alpha/beta, regression, performance, stress). SCM (change control, version control, reuse, re-engineering, reverse engineering). |
| `UGC-P2-CS87-U07` | **Data Structures and Algorithms** | Data structures (arrays and applications, sparse matrices, stacks, queues, priority queues, linked lists, trees, forests, binary trees, threaded binary trees, BST, AVL, B/B+/B* trees, sets, graphs; sorting and searching; hashing). Performance analysis (time/space complexity, asymptotic notation, recurrence relations). Design techniques (divide and conquer, dynamic programming, greedy, backtracking, branch and bound). Lower bound theory (comparison trees, reductions). Graph algorithms (BFS, DFS, shortest paths, max flow, MST). Complexity theory (P, NP, NP-completeness, reducibility). Selected topics (number-theoretic algorithms, polynomial arithmetic, FFT, string matching). Advanced algorithms (parallel sorting/searching/merging, approximation, randomized). |
| `UGC-P2-CS87-U08` | **Theory of Computation and Compilers** | Theory of computation (formal language, non-computational problems, diagonal argument, Russell's paradox). Regular language models (DFA, NDFA, equivalence, regular languages/grammars/expressions, properties, pumping lemma, non-regular languages, lexical analysis). Context-free languages (PDA, NPDA, CFG, Chomsky/Greibach normal forms, ambiguity, parse trees, equivalence of PDA and CFG, properties). Turing machines (standard and variations, universal TM, models of computation, Church–Turing thesis, recursive and recursively-enumerable languages, context-sensitive languages, unrestricted grammars, Chomsky hierarchy). Unsolvable problems and complexity (halting problem, Post correspondence problem, unsolvable problems for CFLs, measuring and classifying complexity, tractable/intractable). Syntax analysis (associativity, precedence, grammar transformations, top-down parsing, recursive descent, LL(1), bottom-up LR, LALR(1)). Semantic analysis (attribute grammars, syntax-directed definitions, inherited/synthesized attributes, dependency graphs, S/L-attributed definitions, type checking). Run-time system (storage organization, activation tree/record, stack allocation, parameter passing, symbol table). Intermediate code generation (IRs, translation of declarations/assignments/control flow/booleans/procedure calls). Code generation and optimization (control-flow/data-flow analysis, local/global/loop optimization, peephole, instruction scheduling). |
| `UGC-P2-CS87-U09` | **Data Communication and Computer Networks** | Data communication (components, simplex/half/full duplex; analog/digital signals; noiseless/noisy channels; bandwidth, throughput, latency; transmission, encoding, modulation; broadband/baseband; multiplexing; media; errors and handling). Computer networks (topologies, LAN/MAN/WAN, wireless, Internet). Network models (layered architecture, OSI and TCP/IP, addresses, switching). OSI/TCP-IP layers (framing, error detection/correction, flow/error control, sliding window, HDLC, multiple access — CSMA/CD, CSMA/CA, reservation, polling, token passing, FDMA/CDMA/TDMA; network devices, backbones, VLANs; IPv4 structure/addressing, classful/classless, datagram, fragmentation, checksum; IPv6; ARP; routing algorithms; TCP/UDP/SCTP; flow/error/congestion control in TCP/SCTP). WWW (URL, DNS, email architecture, SMTP/POP/IMAP, TELNET/FTP). Network security (malware, cryptography, steganography, secret/public key algorithms, digital signatures, VPNs, firewalls). Mobile technology (GSM/CDMA architecture, mobile computing middleware, Mobile IP, satellites, wireless networks/topologies, cellular, MANETs, geolocation, GPRS, SMS). Cloud computing and IoT (SaaS/PaaS/IaaS, public/private cloud, virtualization, cloud storage, SLA, IoT basics). |
| `UGC-P2-CS87-U10` | **Artificial Intelligence (AI)** | Approaches to AI (Turing test, rational agents; state-space representation, heuristic search, game playing, min-max, alpha-beta cutoffs). Knowledge representation (logic, semantic networks, frames, rules, scripts, conceptual dependency, ontologies; expert systems; handling uncertainty). Planning (components, linear/non-linear, goal stack, hierarchical, STRIPS, partial-order). NLP (grammar and language, parsing, semantic analysis, pragmatics). Multi-agent systems (agents vs objects/expert systems, generic structure, semantic web, agent communication, knowledge sharing via ontologies, development tools). Fuzzy sets (membership functions, fuzzification/defuzzification, operations, linguistic variables, fuzzy relations/rules/inference, fuzzy control systems). Genetic algorithms (encoding, operators, fitness, GA cycle, problem solving). ANN (supervised/unsupervised/reinforcement learning, single/multi-layer perceptron, self-organizing maps, Hopfield networks). |

---

## 4. GATE 2027 — CS: Computer Science and Information Technology

### 4.1 General Aptitude (common section, 15 marks) — `GATE-GA-*`

Source: G6 (official GA syllabus PDF). Applies to **all** GATE 2027 papers incl. CS and DA.

| Section ID | Section | Topics (transcribed) |
|---|---|---|
| `GATE-GA-S01` | **Verbal Aptitude** | Basic English grammar: tenses, articles, adjectives, prepositions, conjunctions, verb-noun agreement, other parts of speech. Basic vocabulary: words, idioms, phrases in context. Reading and comprehension, narrative sequencing. |
| `GATE-GA-S02` | **Quantitative Aptitude** | Data interpretation: data graphs (bar graphs, pie charts, other graphs representing data), 2- and 3-dimensional plots, maps, tables. Numerical computation and estimation: ratios, percentages, powers, exponents and logarithms, permutations and combinations, series. Mensuration and geometry. Elementary statistics and probability. |
| `GATE-GA-S03` | **Analytical Aptitude** | Logic: deduction and induction. Analogy, numerical relations and reasoning. |
| `GATE-GA-S04` | **Spatial Aptitude** | Transformation of shapes: translation, rotation, scaling, mirroring, assembling, grouping; paper folding, cutting, and patterns in 2 and 3 dimensions. |

### 4.2 Subject sections (85 marks = Engineering Mathematics 13 + CS core 72) — `GATE-CS-*`

Source: G4 (official CS 2027 syllabus PDF, 10 sections; 2027-revised).

| Section ID | Section | Topics (transcribed) |
|---|---|---|
| `GATE-CS-S01` | **Engineering Mathematics** (13 marks, `GCS-02`, `GCS-04`) | *Discrete Mathematics:* propositional and first-order logic; sets, relations, functions, partial orders and lattices; monoids, groups; graphs — connectivity, matching, colouring; combinatorics — counting, recurrence relations, generating functions. *Linear Algebra:* matrices, determinants, system of linear equations, eigenvalues and eigenvectors, LU decomposition. *Calculus:* limits, continuity and differentiability, maxima and minima, mean value theorem, integration. *Probability and Statistics:* random variables, uniform, normal, exponential, Poisson and binomial distributions; mean, median, mode and standard deviation; conditional probability and Bayes' theorem. |
| `GATE-CS-S02` | **Digital Logic** | Boolean algebra and minimization — algebraic technique, Karnaugh map, tabular method. Design of combinational and sequential circuits. Number representation and arithmetic (fixed and floating point). |
| `GATE-CS-S03` | **Computer Organization and Architecture** | Instruction set and addressing modes. Design of ALU. Design of control unit — hardwired and microprogrammed. Memory interfacing and hierarchy: performance, cache memory mapping. I/O interface (interrupt and DMA). Instruction pipelining, pipeline hazards. |
| `GATE-CS-S04` | **Programming and Data Structures** | Programming in C. Recursion. Arrays, stacks, queues, linked lists, trees, binary search trees, binary heaps, graphs. |
| `GATE-CS-S05` | **Algorithms** | Searching, sorting, hashing. Asymptotic worst-case time and space complexity. Algorithm design techniques: greedy, dynamic programming, divide-and-conquer. Graph traversals, minimum spanning trees, shortest paths. |
| `GATE-CS-S06` | **Theory of Computation** | Regular expressions and finite automata. Context-free grammars and push-down automata. Regular and context-free languages, pumping lemma. Turing machines and undecidability. |
| `GATE-CS-S07` | **Compiler Design** | Lexical analysis, parsing, syntax-directed translation. Runtime environments. Intermediate code generation. Local optimisation, data-flow analyses: constant propagation, liveness analysis, common sub-expression elimination. |
| `GATE-CS-S08` | **Operating System** | System calls, processes, threads, inter-process communication, concurrency and synchronization. Deadlock. CPU and I/O scheduling. Memory management and virtual memory. File systems. |
| `GATE-CS-S09` | **Databases** | ER-model. Relational model: relational algebra, tuple calculus, SQL. Integrity constraints, normal forms. File organization, indexing (e.g., B and B+ trees). Transactions and concurrency control. |
| `GATE-CS-S10` | **Computer Networks** | Principles of layering; basics of switching (circuit, packet and virtual circuit) and performance metrics. Data link layer: error detection, medium access control, Ethernet; distance vector and link state routing; IPv4 — fragmentation, CIDR notation, network address translation; TCP — flow control and congestion control, socket API; DNS and HTTP. |

---

## 5. GATE 2027 — DA: Data Science and Artificial Intelligence

Subject sections: **85 marks, 55 subject questions, no separate Engineering Mathematics component** (`GDA-02`, `GDA-03`). Source: G5 (official DA 2027 syllabus PDF; 2027-revised).

| Section ID | Section | Topics (transcribed) |
|---|---|---|
| `GATE-DA-S01` | **Probability and Statistics** | Counting (permutation and combinations), probability axioms, sample space, events, independent events, mutually exclusive events, marginal, conditional and joint probability, Bayes theorem, conditional expectation and variance, mean, median, mode and standard deviation, correlation and covariance, random variables, discrete random variables and probability mass functions, uniform, Bernoulli, binomial distribution; continuous random variables and probability distribution function, uniform, exponential, Poisson, normal, standard normal, t-distribution, chi-squared distributions, cumulative distribution function, conditional PDF, central limit theorem, confidence interval, z-test, t-test, chi-squared test. |
| `GATE-DA-S02` | **Linear Algebra** | Vector space, subspaces, linear dependence and independence of vectors, matrices, projection matrix, orthogonal matrix, idempotent matrix, partition matrix and their properties, quadratic forms, systems of linear equations and solutions; Gaussian elimination, eigenvalues and eigenvectors, determinant, rank, nullity, projections, LU decomposition, singular value decomposition. |
| `GATE-DA-S03` | **Calculus and Optimization** | Functions of a single variable, limit, continuity and differentiability, Taylor series, maxima and minima, optimization involving a single variable. |
| `GATE-DA-S04` | **Programming, Data Structures and Algorithms** | Programming in Python, basic data structures: stacks, queues, linked lists, trees, hash tables; search algorithms: linear search and binary search; basic sorting algorithms: selection sort, bubble sort, insertion sort; divide and conquer: mergesort, quicksort; introduction to graph theory; basic graph algorithms: traversals and shortest path. |
| `GATE-DA-S05` | **Database Management and Warehousing** | ER-model, relational model: relational algebra, tuple calculus, SQL, integrity constraints, normal form, file organization, indexing, data types, data transformation such as normalization, discretization, sampling, compression; data warehouse modelling: schema for multidimensional data models, concept hierarchies, measures: categorization and computations. |
| `GATE-DA-S06` | **Machine Learning** | Supervised learning: regression and classification problems, simple linear regression, multiple linear regression, ridge regression, logistic regression, k-nearest neighbour, naive Bayes classifier, linear discriminant analysis, support vector machine, decision trees, bias-variance trade-off, cross-validation methods such as leave-one-out (LOO) and k-folds, multi-layer perceptron, feed-forward neural network. Unsupervised learning: clustering algorithms, k-means/k-medoid, hierarchical clustering, top-down, bottom-up: single-linkage, multiple-linkage, dimensionality reduction, principal component analysis. |
| `GATE-DA-S07` | **AI** | Search: informed, uninformed, adversarial; logic: propositional, predicate; reasoning under uncertainty topics — conditional independence representation, exact inference through variable elimination, approximate inference through sampling. |

---

## 6. Question tagging rules (normative for bank authors)

1. **One primary node per question.** Every question carries exactly one primary taxonomy ID (the node it *tests*); optional secondary IDs for cross-cutting context (e.g. a GATE CS TOC question written as C code: primary `GATE-CS-S06`, secondary `GATE-CS-S04`).
2. **Exam + year on the question record**, taxonomy node on the content. The question's exam applicability (e.g. `GATE-2027`) plus its node (`GATE-CS-S05`) drives blueprint selection; nothing is inferred from tags alone.
3. **GATE GA questions** use `GATE-GA-*` IDs and are shared across CS and DA papers (GA is a common section, rule `GC-07`).
4. **UGC NET comprehension/data-interpretation units** (`UGC-P1-U03`, `UGC-P1-U07`) are passage/graphics-based presentation types (`passage`, `data-interpretation`) — the presentation type must match the profile's allowed `presentationTypes`.
5. **Retirement:** when a syllabus revision removes a topic, the node is retired (never deleted) and questions mapped to it are excluded from new papers of the affected exam-year while remaining available for historical years.
6. **Pictorial questions in Paper I** must have a passage-based visually-impaired alternative of equal weightage (`UG-36`) — store as a paired variant of the same question with `presentationType: 'passage'`.

---

## 7. Cross-examination overlap map (shared bank potential)

Verified topic-level overlaps between the official syllabi (identical or near-identical topics):

| Topic cluster | UGC NET nodes | GATE CS nodes | GATE DA nodes | Sharing guidance |
|---|---|---|---|---|
| Probability & distributions, Bayes' theorem | `UGC-P2-CS87-U01` (discrete probability) | `GATE-CS-S01` (Probability & Statistics) | `GATE-DA-S01` | Same concepts; difficulty and marks differ (2-mark UGC single-select vs 1/2-mark GATE MCQ/MSQ/NAT) — share the *content*, re-author the *envelope* |
| Linear algebra (matrices, eigenvalues, LU) | `UGC-P2-CS87-U01` (partial) | `GATE-CS-S01` | `GATE-DA-S02` | DA adds SVD, quadratic forms |
| Graph theory & combinatorics | `UGC-P2-CS87-U01` | `GATE-CS-S01` (discrete math) | `GATE-DA-S04` (intro only) | UGC/GATE-CS overlap is strong; DA only needs basic graph algorithms |
| Algorithms & complexity | `UGC-P2-CS87-U07` | `GATE-CS-S05` | `GATE-DA-S04` (basic sorts/traversals only) | Separate DA items: DA expects Python-flavoured, simpler algorithm set |
| Data structures | `UGC-P2-CS87-U07` | `GATE-CS-S04` | `GATE-DA-S04` | DA adds hash tables explicitly; UGC adds threaded/B*/AVL trees |
| DBMS (ER, relational algebra, SQL, normalization) | `UGC-P2-CS87-U04` | `GATE-CS-S09` | `GATE-DA-S05` | DA adds warehousing/modelling; UGC adds big data/NoSQL |
| Operating systems | `UGC-P2-CS87-U05` | `GATE-CS-S08` | — | Strong overlap; GATE is deeper on synchronization/scheduling |
| Theory of computation & compilers | `UGC-P2-CS87-U08` | `GATE-CS-S06`, `GATE-CS-S07` | — | Shared core (FA, CFG, TM); UGC adds Chomsky hierarchy detail |
| Digital logic & architecture | `UGC-P2-CS87-U02` | `GATE-CS-S02`, `GATE-CS-S03` | — | Overlap on Boolean algebra/arithmetic |
| AI / ML | `UGC-P2-CS87-U10` (ANN, GA, fuzzy) | — | `GATE-DA-S06`, `GATE-DA-S07` | Partial overlap (ANN ↔ MLP; UGC adds fuzzy sets, GA) — tag carefully |
| Programming (C vs C++ vs Python) | `UGC-P2-CS87-U03` (C, C++, Java/web) | `GATE-CS-S04` (C) | `GATE-DA-S04` (Python) | Language differs per exam — never share verbatim code questions across families |
| English/verbal, reasoning, data interpretation | `UGC-P1-U03`, `U05`, `U06`, `U07` | `GATE-GA-S01..S04` | `GATE-GA-S01..S04` | Closest natural overlap (comprehension, series, DI) — share passages with different question sets |

**Rule:** overlapping topics justify a shared *question bank*, never a shared *exam profile*. Marks, formats, negative marking and duration stay per-profile (Doc 12 §5).

---

## 8. Distributions: published vs not published

| Examination | Officially published distribution | Source |
|---|---|---|
| UGC NET Paper I | **5 questions × 2 marks per module** (10 modules) | U4 NOTE (i), `UG-35` |
| UGC NET Paper II (CS 87) | **None** — unit-wise split not published | — (see Doc 12 §7) |
| GATE GA | **5 × 1-mark + 5 × 2-mark** (all papers) | G1 §7.3.1, `GC-07` |
| GATE CS subject component | Marks only: EM **13** + core **72**; question counts per component **not published** | G1 §7.3, `GCS-02`, `GCS-06` |
| GATE DA subject component | Marks only: **85**; 1/2-mark question split **not published** | G2, `GDA-02`, `GDA-05` |

Consequence for practice blueprints: NETPrep must label any intra-component 1/2-mark split or Paper II unit weighting as a **NETPrep blueprint choice**, displayed as such, never as an official rule.

---

## 9. Maintenance

1. **Adding a future exam** (e.g. GATE 2028, UGC NET June 2027): fetch the new official syllabus, add nodes under a new year-pinned set of IDs only where the syllabus actually changed; unchanged sections keep their IDs and gain a new `verifiedFor` year. Record the new sources in Doc 13 §2 and bump this document's verification date.
2. **Version control**: this taxonomy is the single source of truth for syllabus nodes; the database `SyllabusSubject/SyllabusUnit/SyllabusTopic` entities (Doc 07) mirror it with the same stable IDs.
3. **Never renumber** IDs; retire in place (see §6.5).
4. Questions must cite the taxonomy node at authoring time; review (admin queue) verifies the mapping before the question becomes bank-eligible (`requireVerifiedQuestions: true`).
