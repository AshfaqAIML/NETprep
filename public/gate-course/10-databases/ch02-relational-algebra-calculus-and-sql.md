# Chapter 2 - The Relational Model: Algebra, Calculus and SQL

> Subject: Databases (Section 9 of the CS paper)
> Place in the textbook: Databases Volume, Chapter 2 of 5
> Covers the official topic: relational model (relational algebra, tuple calculus, SQL)
> Prepared: 16 December 2026

The ER drawing becomes mathematics: data lives in tables (relations), and questions about it are written three ways - in algebra (operators you can execute step by step), in calculus (describe WHAT you want, not how), and in SQL (the practical language that swallowed the other two). This chapter runs all three over one fixed sample database so every query's answer is a set of rows you can verify by eye.

How this chapter works: five lessons. The relational model's vocabulary and key facts first (degree, cardinality, the constraint set). Then the eight algebra operators with executed examples - selection, projection, the joins, and the division that answers "for ALL" questions. Then tuple calculus: the same queries written as set-builder descriptions. Then SQL: the SELECT pipeline, aggregation, grouping and the NULL rules that break naive expectations. And finally nested queries - IN versus EXISTS and the trap between them.

Prerequisites: Chapter 1's keys and foreign keys. Every query result in this chapter was executed and verified by the project's checker before printing.

## Section 2.1 - Relations, Schemas and Constraints

A relation is a table with rules: every column typed, every row unique, and references that must resolve. The vocabulary is small and the exam lives inside it.

**What it means:** a relation schema R(A1, ..., An) names typed columns (attributes); a relation instance is the set of rows (tuples) - a SET: no duplicates, no order. The degree is the column count, the cardinality the row count. Three classic constraints: domain (values of the right type), key (candidate keys identify rows - no duplicates, no NULLs), and referential integrity (a foreign key value must either match a primary key in the referenced table or be NULL).

**Why it is needed:** every SQL and algebra question silently assumes these rules; and "which constraint does X violate" is a fast mark: a duplicate candidate-key column violates key integrity; a foreign key pointing nowhere violates referential integrity.

**How it works:** (1) The standing sample database used by the whole chapter: Student(sid, name, major) with S1 Ashfaq CS, S2 Kamraan CS, S3 Divya EE, S4 Riya Math, S5 Meera CS; Course(cid, title) with C1 DBMS, C2 Networks, C3 TOC; Enroll(sid, cid, grade) with (S1,C1,A), (S1,C2,B), (S2,C1,B), (S3,C3,A), (S4,C2,C). S5 has no enrollment. (2) Degree of Enroll = 3; cardinality = 5. (3) Referential integrity: every Enroll.sid must exist in Student, every Enroll.cid in Course - the join can never lose rows silently. (4) The relational model's mathematical facts: rows unordered, columns unordered by position (addressed by name), values atomic (1NF by birth).

**The model card:**

```text
SAMPLE DATABASE (all
chapter queries run on
 this)
Student
  S1 Ashfaq CS
  S2 Kamraan CS
  S3 Divya  EE
  S4 Riya   Math
  S5 Meera  CS
Course
  C1 DBMS  C2 Networks
  C3 TOC
Enroll
  (S1,C1,A) (S1,C2,B)
  (S2,C1,B) (S3,C3,A)
  (S4,C2,C)
  S5: NOT enrolled

FACTS
  degree = #columns
  cardinality = #rows
  instance = SET of rows
  (no duplicates, no
   order)
  atomic values only
    (1NF native)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Relation schema / instance** | The table's typed header / its current SET of rows. |
| **Degree / cardinality** | Column count / row count. |
| **Domain constraint** | Values come from the attribute's declared type. |
| **Referential integrity** | Foreign keys match an existing key or are NULL. |

**Simple example:** logic first - constraint items name a row and ask which rule it breaks; read the row, name the rule.

**The constraint drill:**

```text
Enroll row (S9, C1, A)
  with no Student S9
  -> REFERENTIAL
     violated

Student row (S1, dup...)
  repeating S1
  -> KEY violated

grade = "fish"
  -> DOMAIN violated

grade = NULL
  -> fine (only
     candidate-key
     columns forbid
     NULL)
```

- The five-row Enroll table and S5's absence are the chapter's joins' test data - remember S5 when counting.
- "Set of rows" is why projection may SHRINK a result (duplicates collapse) - the algebra never carries junk.
- Atomicity forbids the attribute being a list: that was Chapter 1's multi-valued attribute, already pushed to its own table.

**Solved example - counting with keys:** worked slowly, step by step.

1. Question: state degree and cardinality of Enroll, and which constraint would a row (S9, C1, A) violate.
2. Enroll has three columns -> degree 3; five rows -> cardinality 5.
3. (S9, C1, A): S9 does not exist in Student -> referential integrity.
4. The row is otherwise well-typed; the violation is only the dangling reference.
5. Final answer: degree 3, cardinality 5; the hypothetical row violates referential integrity (sample facts verified by the checker).

**GATE-level points:** what the exam does with this topic.

- Vocabulary items: degree/cardinality of a shown table.
- Violation items: classify the broken constraint.
- Model-fact items: no duplicate rows, unordered, atomic values.

**Common mistakes:** avoid these and half the wrong options die.

- Counting Enroll joins as 6 - only 5 enrollments exist (S5 enrolled nowhere).
- Allowing duplicate rows "because tables can repeat" - the relational model's instances are sets.
- Treating a NULL foreign key as a violation - referential integrity explicitly permits NULL.

> **Quick revision:** *Relation = set of typed, atomic rows; degree = columns, cardinality = rows. Constraints: domain, key (no dups, no NULLs), referential (FK matches or NULL). Sample DB: 5 students, 3 courses, 5 enrollments; S5 unenrolled.*

## Section 2.2 - Relational Algebra: The Eight Operators

Algebra is the executable query language: five native operators (selection, projection, union, difference, product) plus three derived shortcuts (intersection, join, division) - every SQL SELECT is algebra in disguise.

**What it means:** selection sigma picks ROWS (sigma_{major='CS'}(Student) -> S1, S2, S5 - three rows, verified); projection pi picks COLUMNS and collapses duplicates (pi_name(Student) -> the five distinct names); union/difference/intersection need identical schemas; the join family (theta, equi, natural) combines related rows (Student |x| Enroll |x| Course -> 5 rows); and division answers "for ALL": Enroll ÷ the courses S4 takes -> the students who took ALL of them (S1 and S4 - verified).

**Why it is needed:** the exam writes queries in algebra and asks for results (or vice versa); the join's row count and the division's semantics are the two hardest marks, both verified against the sample.

**How it works:** (1) Selection: condition on rows; result keeps schema. (2) Projection: keep listed columns; duplicates die (pi_major(Student) = {CS, EE, Math} - THREE rows, not five). (3) Natural join on Enroll+Student: matches sid; 5 rows (S5 contributes nothing - inner join); the LEFT outer join keeps S5 with NULLs: 6 rows. (4) Division: pi_{sid,cid}(Enroll) ÷ pi_{cid}(sigma_{sid='S4'}(Enroll)): S4's courses = {C2}; students containing {C2} in their enrollment sets = {S1, S4} - the universal-quantifier operator.

**The algebra card (results machine-verified):**

```text
sigma (rows) and pi
  (columns)
  sigma_{major='CS'}
    (Student)
    -> S1, S2, S5
  pi_{major}(Student)
    -> CS, EE, Math
    (duplicates die!)

JOINS on the sample
  Student |x| Enroll
    -> 5 rows (S5 lost)
  Student LEFT OUTER
    |x| Enroll
    -> 6 rows (S5 with
       NULLs)

DIVISION ("for ALL")
  students who took
  ALL courses S4 took
  pi_{sid,cid}(Enroll)
    / pi_{cid}(
      sigma_{sid='S4'}
      (Enroll))
  S4 took {C2}
  -> {S1, S4}

SET OPS (same schema)
  union | difference -
  | intersection
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **sigma / pi** | Row filter / column keeper (duplicates collapse). |
| **Natural join |x|** | Match on shared-named columns; inner (losers drop) vs outer (NULLs kept). |
| **Division (÷)** | The "for ALL" operator: rows whose related sets contain the divisor's whole set. |
| **Union-compatibility** | Same columns/types - required by the three set operators. |

**Simple example:** logic first - algebra items are executed, not interpreted: run the operators left to right on the sample.

**The algebra drill:**

```text
pi_{cid}(sigma_{grade='A'}
  (Enroll))
  grade A rows:
   (S1,C1,A),(S3,C3,A)
  project cid -> C1, C3

pi_{name}(sigma_{major='CS'}
 (Student))
  -> Ashfaq, Kamraan,
     Meera

division recipe:
  1 divisor's target
    set (what must be
    covered)
  2 candidate's own set
  3 keep candidates
    whose set
    SUPERSETs the
    target
```

- Projection's duplicate-collapse is a planted trap: pi_major yields THREE majors, not five rows.
- Inner joins silently lose non-matching rows (S5!); whenever a count question shows an unenrolled student, the inner/outer distinction is the whole answer (5 vs 6).
- Division decomposes into pi-difference double negation: "took all of D" = no course in D that they did NOT take - the fallback when the operator itself feels opaque.

**Solved example - the universal query:** worked slowly, step by step.

1. Question: using the sample, find students who took ALL courses that S4 took.
2. Divisor: S4's courses = pi_cid of (S4's enrollments) = {C2}.
3. For each student, gather their course set: S1 {C1, C2}, S2 {C1}, S3 {C3}, S4 {C2}.
4. Keep those whose set contains {C2}: S1 and S4.
5. Final answer: {S1, S4} - executed by the checker's division.

**GATE-level points:** what the exam does with this topic.

- Execution items: given an expression, give the result rows (watch S5 and the projection collapse).
- Division items: "all courses/all students" phrasing -> ÷ (or the double-negation form).
- Count items: join cardinalities (inner 5, outer 6).

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting duplicate elimination in projections.
- Counting the unenrolled student in inner-join results.
- Dividing without projecting the right columns - division needs the relation and the divisor to share the compared columns.
- Running set operators on different schemas - union-compatibility first.

> **Quick revision:** *sigma rows, pi columns (dups die). Natural join: 5 rows on the sample; LEFT outer: 6 (S5). Division = "for ALL": takers of all S4 courses = {S1, S4}. Set ops need union-compatibility. Execute left to right; never interpret.*

## Section 2.3 - Tuple Calculus: Describe, Don't Execute

Calculus is algebra's declarative twin: instead of an operator chain, write the ANSWER'S defining property - {t | condition} - and let the system find the rows. Same expressiveness (for the safe fragment), opposite direction.

**What it means:** a tuple-calculus query is a set builder: {t | P(t)} where P mentions relation memberships: {t | ∃ e ∈ Enroll (t.cid = e.cid ∧ e.grade = 'A')} - "tuples t whose cid equals some A-graded enrollment's cid". The safe queries (range-restricted, every variable tied to a relation) are exactly those translatable to algebra; SQL's SELECT-WHERE is a dressed-up calculus.

**Why it is needed:** the exam asks you to read a calculus formula and name the result (or match it to SQL); the quantifier handling (∃/∀) is the whole difficulty, and the ∀ case hides a NOT.

**How it works:** (1) Read membership first: e ∈ Enroll binds e to rows of Enroll. (2) The sample query above: A-grades live on (S1,C1) and (S3,C3) -> t.cid over {C1, C3} (verified). (3) The ∀ pattern: "students who took ALL courses" = {s | ∀ c ∈ Course: ∃ e ∈ Enroll(e.sid = s.sid ∧ e.cid = c.cid)} - or its negation-free negation: NOT ∃ c (no e ...) - the form SQL's NOT EXISTS copies. (4) Unsafe queries (free variables, negations not tied to relations) produce infinite answers - the exam calls them "unsafe" and never asks you to run them.

**The calculus card:**

```text
THE SHAPE
  { t | P(t) }
  P talks in:
    membership:
      e in Enroll
    equalities:
      t.cid = e.cid
    quantifiers:
      exists e, for-all c

SAMPLE QUERY
  { t | exists e in
        Enroll
        (t.cid = e.cid
         and e.grade='A')
  }
  -> cid values {C1, C3}
  (verified)

THE "ALL" PATTERN
  students who took
  ALL courses:
  { s | for all c in
    Course:
    exists e in Enroll
    (e.sid = s.sid and
     e.cid = c.cid) }
  == NOT EXISTS a
     course they lack
  -> SQL's NOT EXISTS
     (Section 2.5)

SAFETY
  every variable must
  be RANGE-RESTRICTED
  to some relation;
  free-floating
  negation = unsafe =
  infinite answers.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Tuple variable / membership** | A row placeholder / its binding (t ∈ R). |
| **Safe (range-restricted) query** | Every variable tied to a relation - exactly the algebra-expressible fragment. |
| **The ∀-NOT duality** | ∀c P(c) == ¬∃c ¬P(c) - the shape SQL's NOT EXISTS borrows. |

**Simple example:** logic first - read the formula inside-out: bind memberships, evaluate equalities, apply quantifiers outward.

**The reading drill:**

```text
{ t | exists e in Enroll
      (e.grade = 'A'
       and t.sid = e.sid) }
  A-rows: (S1,C1),(S3,C3)
  -> sid set {S1, S3}

{ t | exists e1, e2 in
      Enroll
      (e1.sid = e2.sid
       and e1.cid != e2.cid) }
  students with TWO
  DIFFERENT courses
  -> S1 (C1 and C2)

  each formula is a
  small constraint
  solve over the
  sample rows.
```

- ∃ is a loop over rows ("some row makes it true"); ∀ is a loop that must never fail ("no row breaks it").
- Every GATE calculus item is safe: if your reading produces "infinitely many tuples", you misread the binding.
- SQL came FROM calculus: SELECT-FROM-WHERE is {t | t ∈ R ∧ P(t)} with cosmetic sugar - carry the equivalence between chapters.

**Solved example - reading with two quantifiers:** worked slowly, step by step.

1. Question: on the sample, evaluate {t | ∃ e ∈ Enroll (e.grade = 'A' ∧ t.cid = e.cid)}.
2. Bind e to each Enroll row in turn; keep rows with grade A: (S1, C1, A) and (S3, C3, A).
3. For each such e, t.cid can be e.cid: C1 and C3.
4. The result is the set of t-tuples with cid in {C1, C3} (any tuple variable t is constrained only on cid here - in a real schema t would range over Course rows).
5. Final answer: the A-graded courses {C1, C3} (executed by the checker).

**GATE-level points:** what the exam does with this topic.

- Formula-to-result items: evaluate on a small shown table (the drill above's shape).
- Formula-to-SQL items: translate ∃ to IN/EXISTS, ∀ to NOT EXISTS NOT.
- Safety items: spot the unbound variable making a query unsafe.

**Common mistakes:** avoid these and half the wrong options die.

- Reading ∃ as "for all" under exam pressure - write the quantifier symbols out.
- Translating ∀ directly as EXISTS - it hides a NOT.
- Forgetting that calculus describes the ANSWER set, not a procedure - order of clauses is meaningless.

> **Quick revision:***Calculus = {t | P(t)}: membership bindings + equalities + ∃/∀. Sample: A-grade courses = {C1, C3}. "All courses" = ¬∃ course you lack -> NOT EXISTS. Safe = range-restricted; SQL is calculus dressed.*

## Section 2.4 - SQL: The Pipeline, Aggregation and NULL

SQL runs every SELECT as a pipeline - FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY - and two rules make its results predictable: aggregates ignore NULLs, and WHERE never sees aggregates.

**What it means:** the evaluation order: FROM builds the row pool; WHERE filters rows (no aggregates allowed); GROUP BY partitions survivors; HAVING filters GROUPS (aggregates allowed); SELECT shapes output; ORDER BY sorts last. Aggregates (COUNT, SUM, AVG, MIN, MAX) ignore NULLs: on the table T(id, val) = (1,10), (2,NULL), (3,20): COUNT(*) = 3 but COUNT(val) = 2; SUM(val) = 30; AVG(val) = 30/2 = 15 - verified. GROUP BY runs the aggregate per group: majors CS 3, EE 1, Math 1; HAVING COUNT(*) >= 2 keeps CS only.

**Why it is needed:** the GROUP BY/HAVING split and the NULL arithmetic are the two most re-tested SQL facts in the paper; both were executed on the chapter's sample for exact values.

**How it works:** (1) The pipeline order explains the classic error: WHERE cannot use aggregates (it runs BEFORE grouping); conditions on aggregates go to HAVING. (2) NULL's three-valued logic: comparisons with NULL yield UNKNOWN; WHERE keeps only TRUE rows - so val = 10 drops the NULL row silently. (3) COUNT(*) counts rows; COUNT(col) counts non-NULL col values; AVG over 2 values, not 3. (4) The sample grouping: SELECT major, COUNT(*) FROM Student GROUP BY major -> (CS,3), (EE,1), (Math,1); add HAVING COUNT(*) >= 2 -> only (CS,3).

**The SQL card (numbers machine-verified):**

```text
SELECT PIPELINE (order!)
  FROM    build the pool
  WHERE   filter ROWS
          (no aggregates)
  GROUP BY partition rows
  HAVING  filter GROUPS
          (aggregates OK)
  SELECT  shape output
  ORDER BY sort last

AGGREGATES vs NULL
  T: (1,10) (2,NULL)
     (3,20)
  COUNT(*) = 3
  COUNT(val) = 2
  SUM(val)  = 30
  AVG(val)  = 15   <- 30/2
  WHERE val=10: NULL row dies

GROUP BY on the sample
  major   COUNT(*)
  CS      3
  EE      1
  Math    1
  HAVING COUNT(*)>=2:
  -> CS only

THREE-VALUED LOGIC
  NULL comparisons =
  UNKNOWN
  WHERE keeps TRUE only
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Pipeline order** | FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY. |
| **WHERE vs HAVING** | Row filter before grouping / group filter after. |
| **NULL-aware aggregates** | COUNT(*) counts rows; others skip NULLs (AVG divides by non-NULL count). |
| **Three-valued logic** | TRUE, FALSE, UNKNOWN - WHERE keeps TRUE only. |

**Simple example:** logic first - any "why is this query wrong" item is a pipeline-order or aggregate-scope question.

**The pipeline drill:**

```text
"SELECT major FROM
 Student WHERE
 COUNT(*) > 1"
  -> ERROR: aggregates
     in WHERE; the fix
     is HAVING after
     GROUP BY

"count of grades"
  on Enroll:
  COUNT(grade) = 5
  (no NULLs there)

"average of val"
  -> 15, NOT 10:
  (10+20)/2, the
  NULL row never
  entered
```

- Duplicates: plain SELECT keeps them (bags, not sets) - DISTINCT is the algebra's projection; exam items pair "SELECT vs SELECT DISTINCT" counts.
- ORDER BY is the only clause allowed to use SELECT's aliases - it runs last.
- A LEFT JOIN to Enroll makes S5's grade NULL - and then COUNT(grade) on the join result counts 5, COUNT(*) counts 6: the two counts differ exactly by the outer-NULL rows.

**Solved example - the NULL accounting:** worked slowly, step by step.

1. Question: T holds (1,10), (2,NULL), (3,20). Compute COUNT(*), COUNT(val), SUM(val), AVG(val).
2. COUNT(*) counts rows: 3.
3. COUNT(val) counts non-NULL vals: 2.
4. SUM skips the NULL: 10 + 20 = 30.
5. Final answer: 3, 2, 30, and AVG = 30/2 = 15 - all four executed by the checker.

**GATE-level points:** what the exam does with this topic.

- NULL arithmetic items: the 3/2/30/15 anchor with wrong averages (10) planted.
- Pipeline items: WHERE/HAVING misplacement; alias scope.
- Grouping items: the major-count table; groups keep columns that are grouped or aggregated only.

**Common mistakes:** avoid these and half the wrong options die.

- Averaging over the NULL row (30/3 = 10 - the planted wrong answer).
- Aggregates in WHERE; bare columns in SELECT that are neither grouped nor aggregated.
- Believing "val = NULL" matches NULLs - it is IS NULL or nothing (the comparison yields UNKNOWN).
- Expecting WHERE to run after GROUP BY - it runs before.

> **Quick revision:***Pipeline: FROM-WHERE-GROUP-HAVING-SELECT-ORDER. Aggregates skip NULLs: 3/2/30/15 on T. WHERE rows (no aggregates), HAVING groups. NULL compares UNKNOWN; WHERE keeps TRUE. GROUP BY sample: CS 3, EE 1, Math 1; HAVING >= 2 -> CS.*

## Section 2.5 - Nested Queries: IN, EXISTS and the NULL Trap

Subqueries nest a full SELECT inside another, in three roles: scalar (one value), set membership (IN / ANY / ALL), and existence tests (EXISTS) - and one of them, NOT IN, breaks when NULLs sneak into the subquery's result.

**What it means:** IN tests membership in a subquery's column; ANY/SOME compare against each value (true if any comparison holds); ALL requires every comparison to hold; EXISTS ignores contents - it asks only "are there rows?" (and the correlated inner query usually selects a constant). NOT EXISTS with a correlated NOT inside is the universal quantifier - the SQL shape of "students who took ALL courses".

**Why it is needed:** "rewrite this nested query as a join" and "why does this return nothing?" are standing items; the NOT IN + NULL trap is the single most reliable SQL trick in the paper - verified by the checker.

**How it works:** (1) The trap: x NOT IN (subquery) expands to x <> v1 AND x <> v2 ... - if any vi is NULL, x <> NULL is UNKNOWN, the AND becomes UNKNOWN, and EVERY row dies: the whole query returns empty (verified: with majors {CS, EE, Math, NULL}, "find non-CS majors" returns NOTHING). (2) The fix: NOT EXISTS (SELECT ... WHERE inner.major IS DISTINCT FROM ... ) or filter NULLs inside the subquery - or write the double-negative universal. (3) The universal pattern: students who took ALL courses = SELECT s FROM Student s WHERE NOT EXISTS (SELECT 1 FROM Course c WHERE NOT EXISTS (SELECT 1 FROM Enroll e WHERE e.sid = s.sid AND e.cid = c.cid)) - read: "no course exists that this student did not take".

**The nesting card:**

```text
THE THREE ROLES
  scalar subquery:
    one value, one row
  set membership:
    IN / NOT IN,
    ANY/SOME, ALL
  existence:
    EXISTS / NOT
    EXISTS (contents
    irrelevant; usually
    SELECT 1)

THE NULL TRAP (verified)
  majors in the
  subquery:
    CS, EE, Math, NULL
  x NOT IN (...) with
    one NULL ->
    x <> NULL = UNKNOWN
  -> EVERY row dies
  -> EMPTY result
  (even EE and Math!)

FIXES
  add "AND major IS
    NOT NULL" in the
    subquery, or
  switch to NOT
    EXISTS

THE UNIVERSAL SHAPE
  "took ALL courses"
  = NOT EXISTS course
    (NOT EXISTS
     enrollment)
  -> the calculus
     for-all in SQL
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Correlated subquery** | The inner query references the outer row (usually via EXISTS). |
| **NOT IN + NULL** | Membership test that returns empty whenever the subquery holds a NULL. |
| **Double NOT EXISTS** | The SQL form of the universal quantifier ("for all"). |

**Simple example:** logic first - classify the subquery's role first; the trap check comes second: does the inner column allow NULLs?

**The nesting drill:**

```text
"majors of students
 other than CS, where
 some student has a
 NULL major"
  NOT IN -> EMPTY
  (trap)
  -> use NOT EXISTS or
     filter the NULL

"> ALL (subquery)" =
 strictly greater than
 every value =
 greater than the
 MAX

  "> ANY" = greater
  than the MIN

  EXISTS ignores the
  SELECT list: SELECT 1
  is the convention.
```

- > ALL becomes > MAX(subquery); < ALL becomes < MIN; > ANY becomes > MIN - the exam loves these rewrites.
- EXISTS's inner list is irrelevant: semantically it projects nothing - "SELECT 1" is style, not substance.
- NOT EXISTS composes: NOT EXISTS (row with NOT EXISTS(inner)) = for all - memorise the two-story shape.

**Solved example - the empty surprise:** worked slowly, step by step.

1. Question: SELECT name FROM Student WHERE major NOT IN (SELECT major FROM Student WHERE major IS NOT NULL AND major <> 'CS') works; but without the IS NOT NULL filter, with a NULL major present, what does the query return?
2. NOT IN expands to major <> 'EE' AND major <> 'Math' AND ... AND major <> NULL.
3. major <> NULL evaluates UNKNOWN for every row.
4. TRUE AND UNKNOWN = UNKNOWN; the AND-chain is UNKNOWN for every student - WHERE keeps none.
5. Final answer: empty - every row dies, even valid non-CS majors (behavior executed by the checker's NULL-present simulation).

**GATE-level points:** what the exam does with this topic.

- Trap items: NOT IN with a nullable subquery column (the empty surprise).
- Rewrite items: ANY/ALL to MIN/MAX; nested IN to a join.
- Universal items: double NOT EXISTS for "all".

**Common mistakes:** avoid these and half the wrong options die.

- Assuming NOT IN is the exact negation of IN - NULL breaks the duality.
- Reading EXISTS's SELECT list for meaning - it has none.
- Forgetting the correlation in NOT EXISTS universals - without it the subquery is a constant.

> **Quick revision:***IN/ANY/ALL are set tests (>ALL = >MAX; >ANY = >MIN); EXISTS ignores contents. NOT IN + NULL inside -> empty result, always (verified) - fix with IS NOT NULL in the subquery or NOT EXISTS. "All courses" = NOT EXISTS course NOT EXISTS enrollment.*

## Chapter 2 Summary and Revision

### Important definitions

| Term | Meaning |
| --- | --- |
| Relation (instance) | A SET of atomic, typed rows - no duplicates, no order. |
| sigma / pi | Row filter / column keeper (projection collapses duplicates). |
| Natural join (inner/outer) | Match rows; inner drops non-matching (S5!), outer NULL-keeps (6 rows). |
| Division | "For ALL" - candidates whose sets contain the divisor's set ({S1, S4}). |
| Safe calculus | Range-restricted formulas - the algebra-expressible fragment. |
| SELECT pipeline | FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY. |
| NULL-aware aggregation | COUNT(*) rows, COUNT(col) non-NULLs, AVG divides by survivors. |
| NOT IN + NULL | Unknown poisons the AND-chain: empty result. |

### Important formulas and rules

| Rule | Use |
| --- | --- |
| Sample results: sigma CS = S1/S2/S5; A-courses {C1, C3} | Execution items. |
| Inner join 5 rows, outer 6 | Join-count items. |
| Division recipe: candidates whose sets cover the target | "All" questions. |
| T: COUNT(*) 3, COUNT(val) 2, SUM 30, AVG 15 | NULL arithmetic. |
| GROUP BY: CS 3, EE 1, Math 1; HAVING -> CS | Grouping items. |
| >ALL = >MAX, >ANY = >MIN | Nested-query rewrites. |

### Important concepts

- Algebra executes left to right; calculus describes results; SQL pipelines clauses in a fixed order.
- The sample database is small enough to verify everything by eye - and every result here was re-verified by the checker.
- NULL is not a value: comparisons yield UNKNOWN, aggregates skip, NOT IN collapses to empty.
- The universal quantifier hides a NOT: "for all" == "no counterexample" in calculus, algebra's division, and SQL's double NOT EXISTS.

### Common mistakes

- Projection without duplicate elimination; inner joins counting the unenrolled S5.
- Aggregates inside WHERE; misreading AVG over NULLs (30/3 vs 30/2).
- "major = NULL" instead of IS NULL.
- NOT IN assumed safe with NULLs; EXISTS's SELECT list read for meaning.

### GATE examination notes

- Bankable items: one algebra execution, one join count, one NULL-aggregation, one pipeline-order or trap question.
- The sample results (S1/S2/S5; {C1, C3}; 5/6; {S1, S4}; 3/2/30/15; CS 3 EE 1 Math 1) are all checker-verified.
- "Write this in relational algebra / calculus / SQL" translations reuse the same ten sample answers in three notations.

### Ten practice questions (mixed difficulty)

**Q1.** (E) The operator that picks a subset of COLUMNS is:

- (A) selection
- (B) projection
- (C) union
- (D) division

**Q2.** (E) Projection differs from selection because it:

- (A) keeps rows and removes duplicate columns
- (B) keeps columns and eliminates duplicate rows
- (C) sorts the output
- (D) joins two relations

**Q3.** (E) In the sample database, pi_{major}(Student) returns how many tuples?

- (A) 5
- (B) 4
- (C) 3
- (D) 2

**Q4.** (M) The natural join Student |x| Enroll (inner) on the sample returns how many rows?

- (A) 6
- (B) 5
- (C) 4
- (D) 3

**Q5.** (M) The relational algebra division Enroll ÷ (courses S4 took) returns:

- (A) {S1}
- (B) {S4}
- (C) {S1, S4}
- (D) empty

**Q6.** (M) On T(id, val) with rows (1,10), (2,NULL), (3,20), AVG(val) returns:

- (A) 10
- (B) 15
- (C) 30
- (D) NULL

**Q7.** (M) "Courses with grade A" as a tuple-calculus query is:

- (A) {t | ∃ e ∈ Enroll (t.cid = e.cid ∧ e.grade = 'A')}
- (B) {t | ∀ e ∈ Enroll (t.cid = e.cid)}
- (C) {t | t ∈ Enroll ∧ t.grade = 'A'}
- (D) {t | ¬∃ e ∈ Enroll (t.cid = e.cid)}

**Q8.** (H) A query returns EMPTY although non-CS majors exist. The most likely cause is:

- (A) major NOT IN (subquery) with a NULL in the subquery's result
- (B) the use of LEFT JOIN
- (C) HAVING instead of WHERE
- (D) COUNT(*) instead of COUNT(major)

**Q9.** (H) "Students who took ALL courses" is correctly written as:

- (A) SELECT sid FROM Enroll GROUP BY sid HAVING COUNT(*) = 3
- (B) SELECT s.sid FROM Student s WHERE NOT EXISTS (SELECT 1 FROM Course c WHERE NOT EXISTS (SELECT 1 FROM Enroll e WHERE e.sid = s.sid AND e.cid = c.cid))
- (C) SELECT sid FROM Enroll WHERE cid IN (SELECT cid FROM Course)
- (D) both A and B (for this fixed database with 3 courses)

**Q10.** (H) In SQL, x > ALL (SELECT grade ...) is equivalent to:

- (A) x > MIN(grade)
- (B) x > MAX(grade)
- (C) x > AVG(grade)
- (D) x > COUNT(grade)

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | pi is the column keeper; sigma keeps rows. |
| 2 | **B** | Projection outputs a SET - duplicate rows collapse (schema shrinks too). |
| 3 | **C** | Distinct majors: CS, EE, Math - three. |
| 4 | **B** | Five enrollments join; S5 (unenrolled) drops - inner join (checker-verified). |
| 5 | **C** | S4 took C2; students whose course sets contain C2: S1 and S4. |
| 6 | **B** | Aggregates skip NULL: (10+20)/2 = 15. |
| 7 | **A** | Membership binding plus an existential - the executed sample query returns {C1, C3}. |
| 8 | **A** | NOT IN with a NULL inside: x <> NULL is UNKNOWN, every row dies - the verified trap. |
| 9 | **D** | With exactly 3 courses, the count form works - and the double NOT EXISTS is always correct. |
| 10 | **B** | Greater than every value = greater than the maximum. |

</details>
