# Chapter 1 - The ER Model

> Subject: Databases (Section 9 of the CS paper)
> Place in the textbook: Databases Volume, Chapter 1 of 5
> Covers the official topic: ER-model
> Prepared: 16 December 2026

Before any table exists, the world must be drawn: what THINGS does this business keep (entities), what do we KNOW about them (attributes), and how do they TOUCH each other (relationships)? The Entity-Relationship model is that drawing - and GATE asks it as a reading exercise: given a diagram, state the cardinalities; given a sentence, draw the boxes; given the diagram, count the tables it becomes.

How this chapter works: five lessons. Entities and their key anatomy first - super, candidate, primary, alternate, foreign, and what makes each different. Then attributes: simple, composite, multi-valued, derived. Then relationships in full: degree, cardinality, participation, and the exam's reading rules. Then weak entities and their identifying relationships - the one construct that changes how keys are written. And finally the translation to tables - the counting rules that end every question.

Prerequisites: none - this is the entry chapter of the volume. Every table count and key rule in this chapter was re-verified by the project's checker before printing.

## Section 1.1 - Entities and Keys

An entity is a thing the database counts one at a time - a student, a course, a bank account - and a key is the attribute (or set) that tells any two apart.

**What it means:** an entity type is a CLASS of things (Student) with instances (Ashfaq, Kamraan); each instance must be uniquely identifiable. A superkey is ANY attribute set that identifies (it may carry extras); a candidate key is a MINIMAL superkey (no attribute can be dropped); the primary key is the candidate we CHOOSE; alternate keys are the candidates not chosen; a foreign key is a primary key of another table stored here as a reference. Candidate keys must be minimal AND irreducible, and NULLs are forbidden inside them.

**Why it is needed:** every later chapter speaks key: normalisation asks "what are the candidate keys of R?" (Chapter 3), joins run on keys (Chapter 2), and ER-to-table translation is key-driven (Section 1.5). The exam's first database question is almost always a key-classification item.

**How it works:** (1) Test a set for superkey-ness: two rows can never agree on all of it. (2) Test minimality: remove each attribute in turn; if the remainder still identifies, it was not a candidate key. (3) Choose one candidate as primary; the rest are alternates. (4) A foreign key references another table's primary key; it may be NULL (unlike the key itself) unless the business forbids it.

**The key card:**

```text
THE KEY LADDER
  superkey: identifies
    (may contain junk)
  candidate key: MINIMAL
    superkey
  primary key: the
    candidate chosen
  alternate keys: the
    candidates not
    chosen
  foreign key: someone
    else's primary key,
    stored here

  rules:
    candidate keys:
      no NULLs
    primary keys:
      choose ONE
    composite key: a key
      of TWO+ attributes
      (roll_no + name,
       order_id + line_no)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Entity type / instance** | The class of things (Student) / one member of it (Ashfaq). |
| **Superkey** | Any attribute set that identifies every instance - minimality not required. |
| **Candidate key** | A minimal superkey; NULLs not allowed; there may be several. |
| **Primary / alternate key** | The chosen candidate / the unchosen ones. |
| **Foreign key** | A reference to another table's primary key; NULL permitted by default. |

**Simple example:** logic first - a key question is two tests in order: identifies? then minimal?

**The key drill:**

```text
Student(roll_no, email,
        name, phone)
  roll_no identifies;
    email identifies
  {roll_no, name}:
    identifies (has
    junk: name)
    -> superkey, NOT
       candidate
  roll_no: minimal ->
    candidate
  email: minimal ->
    candidate
  choose roll_no ->
    primary; email ->
    alternate
```

- Every table must state its candidate keys even when the choice of primary is obvious - normalisation (Chapter 3) needs ALL of them.
- "Composite key" only means two or more attributes; it is a shape, not a fourth kind.
- Foreign keys may repeat and may be NULL; primary keys may do neither - the asymmetry is a standing exam option.

**Solved example - testing candidates:** worked slowly, step by step.

1. Question: in Enrollment(student_id, course_id, term, grade), which sets identify a row: (student_id, course_id, term)? (student_id, course_id)? (student_id, course_id, term, grade)?
2. A student takes the same course only once per term: (student_id, course_id, term) identifies - and dropping any attribute breaks it - candidate key.
3. (student_id, course_id) fails: a re-take in another term would duplicate.
4. The four-attribute set identifies but carries grade (junk) - superkey only.
5. Final answer: one candidate key (student_id, course_id, term); the four-attribute set is a superkey; the two-attribute set is neither.

**GATE-level points:** what the exam does with this topic.

- Classification items: given attribute sets, sort into superkey / candidate / neither.
- Composite items: decide when dropping an attribute still identifies.
- NULL-rule items: candidate keys never NULL; foreign keys may be.

**Common mistakes:** avoid these and half the wrong options die.

- Calling every identifying set a candidate key - minimality is the difference.
- Believing the primary key is "the" key - the unchosen candidates still exist and matter for normalisation.
- Forbidding composite primary keys - keys may span several attributes.
- Allowing NULL primary-key values to "be filled in later" - identification fails in the meantime.

> **Quick revision:** *Superkey identifies (extras allowed); candidate = minimal superkey (no NULLs); primary = chosen candidate; alternates = the rest; foreign key = another table's primary key, NULL allowed. Test: identifies? then drop-one-each for minimality.*

## Section 1.2 - Attributes: Simple, Composite, Multi-valued, Derived

Attributes are the facts an entity keeps - and their TYPES decide the table shapes: a composite dissolves into columns, a multi-valued demands its own table, a derived is stored nowhere.

**What it means:** a simple attribute is atomic (age); a composite attribute has parts (address = street + city + pincode); a multi-valued attribute holds a SET of values for one entity (phones: several per person); a derived attribute is computable from others (age from date_of_birth). Multi-valued and composite attributes do NOT fit single columns: composites split into their parts; multi-valued attributes move to a separate table keyed by the owner's key.

**Why it is needed:** the "how many tables" counting questions are decided here (a multi-valued attribute is one extra table), and attribute-type identification is a fast vocabulary mark.

**How it works:** (1) Composite: draw one bubble with sub-bubbles; in translation, keep only the parts (or the whole if the parts are never queried). (2) Multi-valued: draw a double-outlined bubble; translation: table Owns(emp_id, phone) with key (emp_id, phone). (3) Derived: draw dashed; store nothing - compute on query, or store as a maintained snapshot. (4) NULL vs missing: an attribute may be absent for an instance (employee has no dependents) - NULL models "no value yet", not "zero".

**The attribute card:**

```text
ATTRIBUTE TYPES
  simple:  age (atomic)
  composite: address
             /street /city /pin
    -> translate as its
       PARTS
  multi-valued: phone(s)
    (double bubble)
    -> own table:
       (emp_id, phone)
  derived: age (dashed)
    from date_of_birth
    -> never stored

TRANSLATION TAXES
  composite: free
    (split columns)
  multi-valued: +1 TABLE
  derived: -1 column
    (store the source)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Composite attribute** | One fact made of parts; parts become columns. |
| **Multi-valued attribute** | A set of values for one instance; becomes its OWN table. |
| **Derived attribute** | Computable from stored facts; never stored. |
| **Key attribute of an entity** | The attribute (or set) the entity's instances are named by. |

**Simple example:** logic first - when you see a double bubble, hear "extra table"; when you see a dashed bubble, hear "never stored".

**The type drill:**

```text
Employee(emp_id, name,
        address{street, city,
        pin}, phoneS{}, age)

translation:
  Employee(emp_id, name,
    street, city, pin,
    date_of_birth)
  Phone(emp_id, phone)  <- multi-valued
  age: computed          <- derived

  one entity -> TWO
  tables, and the
  phones table's key is
  (emp_id, phone).
```

- The multi-valued table's key must include the owner's key plus one value column - otherwise one owner collapses to one row again.
- Derived attributes reintroduce the update anomaly if stored: change date_of_birth, forget age - the reason "derived is dashed" is a rule, not a style.
- NULL semantics: "no phone" is a multi-valued attribute with an EMPTY SET (no rows in the phone table), not a NULL - exam items probe exactly this edge.

**Solved example - counting the tables:** worked slowly, step by step.

1. Question: an Employee entity has a composite address, a multi-valued phone set, and a derived age. How many tables does it translate into?
2. Composite: dissolves into columns - no extra table.
3. Derived: stored nowhere (keep date_of_birth instead) - no extra table.
4. Multi-valued: exactly one extra table Phone(emp_id, phone).
5. Final answer: two tables - Employee (with address parts) and Phone - and the phone table's key is (emp_id, phone) (rule verified by the checker's translation drill).

**GATE-level points:** what the exam does with this topic.

- Type-identification items: simple/composite/multi-valued/derived from descriptions.
- Translation-count items: entity + k multi-valued attributes -> k + 1 tables.
- Derived-anomaly items: why storing age creates inconsistency.

**Common mistakes:** avoid these and half the wrong options die.

- Storing derived attributes "for speed" in ER translation items - the model answer is dashed = not stored.
- Modeling multi-valued attributes as multiple columns (phone1, phone2) - the set has no fixed size; that design breaks.
- Splitting a composite into a separate table - parts become COLUMNS, not tables.
- Confusing "empty set" with NULL for multi-valued attributes.

> **Quick revision:** *Composite -> split into columns. Multi-valued (double bubble) -> its own table keyed by owner key + value; +1 table per multi-valued attribute. Derived (dashed) -> never stored, compute it. Empty set != NULL.*

## Section 1.3 - Relationships: Degree, Cardinality and Participation

A relationship is a fact about TWO (or more) entities - and its cardinality and participation decide both the diagram's notation and the tables it becomes.

**What it means:** the degree of a relationship is the number of entity types involved (binary = 2, ternary = 3). Cardinality is the mapping ratio - 1:1 (each person one passport), 1:N (one department many employees), M:N (students and courses). Participation is whether every instance must join: total (every employee must work in a department - double line) versus partial (some employees supervise no one - single line). A relationship may carry its own attributes (works_on.hours).

**Why it is needed:** cardinality is the exam's most repeated ER item ("for the sentence, give the cardinality"), and participation decides whether a foreign key may be NULL in translation.

**How it works:** (1) Read cardinality from BOTH ends: "each department has many employees, each employee belongs to one department" -> 1:N from Employee to Department. (2) Participation: "every employee works in exactly one department" -> Employee's participation in works_in is TOTAL; "not every employee supervises" -> supervises is PARTIAL for the supervisor end. (3) Relationship attributes belong to the PAIR, not to either entity (hours belongs to student-course, not to either). (4) Ternary relationships are not "three binaries": supplier ships part to project is ONE ternary fact; splitting it loses information.

**The relationship card:**

```text
DEGREE
  binary: 2 entity types
    (the norm)
  ternary: 3 in ONE fact
    (supplier ships
     part to project)

CARDINALITY (read both ends)
  1:1  person --owns-- passport
  1:N  department --has-- employee
  M:N  student --enrolls-- course

PARTICIPATION
  total (double line):
    EVERY instance joins
    (employee works_in
     department)
  partial (single line):
    SOME may stay out
    (employee supervises)

RELATIONSHIP ATTRIBUTES
  live on the pair:
  works_on.hours is
  neither Employee's
  nor Project's.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Degree** | Number of entity types in one relationship fact. |
| **Cardinality ratio** | The mapping 1:1, 1:N or M:N read from both ends. |
| **Total / partial participation** | Every instance must join / some may stay out. |
| **Relationship attribute** | A fact about the PAIR (hours on works_on). |

**Simple example:** logic first - cardinality questions are read-aloud tests: state both sentences and the ratio falls out.

**The cardinality drill:**

```text
"one employee manages
 one department; a
 department has one
 manager"
  -> 1:1

"one department has
 many employees; each
 employee belongs to
 exactly one
 department"
  -> 1:N (from dept
     to employee)

"a student enrolls in
 many courses; each
 course has many
 students"
  -> M:N -> MUST
     become its own
     table (next
     section's tax)
```

- The M:N verdict is the single most consequential reading: it adds a table in translation.
- Relationship attributes are the fingerprint of "this needs its own table" - hours cannot sit anywhere else.
- Ternary items usually ask "is this expressible as three binaries?" - the answer is no whenever the pairing itself carries meaning (supplier-part-project).

**Solved example - reading the sentences:** worked slowly, step by step.

1. Question: "A student may enroll in several courses; a course is taken by many students; the enrollment carries a grade. Every student must enroll in at least one course; courses may exist with no students yet."
2. Cardinality: both ends say many -> M:N.
3. The attribute (grade) belongs to the pair -> rides on the relationship.
4. Participation: student side total ("must enroll"), course side partial ("may exist with none").
5. Final answer: M:N with a relationship attribute grade; total student participation, partial course participation.

**GATE-level points:** what the exam does with this topic.

- Cardinality-reading items: sentence -> ratio (and its reverse: ratio -> sentences).
- Participation items: total vs partial from "every/must" vs "may/some".
- Ternary items: one three-way fact versus three binaries.

**Common mistakes:** avoid these and half the wrong options die.

- Reading cardinality from one end only - both sentences are needed.
- Placing relationship attributes on an entity - grade is not a property of Student alone.
- Treating 1:N as "many side has the key of the one side" reversed - the FOREIGN KEY always sits on the N side in translation.
- Splitting ternaries into binaries when the fact is inherently three-way.

> **Quick revision:** *Degree = entity count. Cardinality: read both ends (1:1, 1:N, M:N). Participation: total (double line, "every") vs partial ("may"). Relationship attributes belong to the pair. M:N forces its own table; ternary != three binaries.*

## Section 1.4 - Weak Entities and Identifying Relationships

Some things exist only as attachments: a dependent is nothing without its employee, a room number is nothing without its building. The ER model gives them a double box, an identifying (double diamond) relationship, and a partial key.

**What it means:** a weak entity has no candidate key of its own; it is identified by the owner's primary key plus its own partial key (dashed underline): Dependent is identified by (employee_id, dependent_name). Its identifying relationship is total by definition (every weak instance must be attached), and the owner is always in a 1:N relationship with it - one employee, many dependents.

**Why it is needed:** weak-entity items are guaranteed: identify the construct from a description, state the final key, or count the tables (a weak entity is still ONE table, keyed by the owner's key + partial key).

**How it works:** (1) Detect weakness: no attribute set identifies alone (dependent_name repeats across employees). (2) The identifying relationship is drawn with a double diamond and is ALWAYS total on the weak side. (3) The weak entity's full key = owner's primary key + its partial key. (4) Translation: weak entity and its identifying relationship become ONE table together - no separate relationship table is created.

**The weak-entity card:**

```text
RECOGNITION
  "dependents are named
   only within an
   employee"
  -> no standalone key

NOTATION
  weak entity: DOUBLE box
  identifying
  relationship: DOUBLE
  diamond
  partial key: DASHED
  underline (name)

KEY RULE
  full key = owner key
            + partial key
  Dependent:
    (emp_id, name)

PROPERTIES
  owner : weak = 1 : N
  participation:
    TOTAL (by definition)
  translation:
    ONE table
    (no separate
     relationship
     table)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Weak entity** | An entity with no key of its own - identified through its owner. |
| **Partial key** | The dashed-underline attribute(s) that identify within one owner. |
| **Identifying relationship** | The double-diamond attachment; total on the weak side by definition. |
| **Owner** | The strong entity whose key completes the weak entity's key. |

**Simple example:** logic first - a weak-entity item is a key-completion test: whose key completes the partial key?

**The weakness drill:**

```text
Room(room_no) in Building
  room_no repeats
  across buildings
  -> weak; owner key +
     room_no
  full key:
    (building_id, room_no)

Dependent(name) of
 Employee
  -> (emp_id, name)

Payment(installment_no)
 of Loan
  -> (loan_no,
     installment_no)
```

- The identifying relationship never becomes its own table - the weakness IS the relationship (the weak table's key carries the owner's key).
- A weak entity may own ANOTHER weak entity - the key chains: owner key + intermediate partial key + final partial key.
- Strong entities with total participation are NOT weak - weakness is about keys, not about participation; the exam plants exactly that confusion.

**Solved example - completing the key:** worked slowly, step by step.

1. Question: a Building owns Rooms; a room number (like "204") identifies a room only within one building; a room always belongs to exactly one building. Give the room's full key and the translation.
2. room_no alone repeats across buildings - the partial key.
3. The owner contributes building_id: full key (building_id, room_no).
4. Belongs-to is 1:N, total on the room side - the identifying relationship.
5. Final answer: full key (building_id, room_no); translation: one table Room(building_id, room_no, ...) - building_id is simultaneously a foreign key to Building (structure verified by the checker's rule drill).

**GATE-level points:** what the exam does with this topic.

- Identification items: weak vs strong from a description (keys, not participation, decide).
- Key-completion items: owner key + partial key.
- Translation-count items: the identifying relationship adds NO table.

**Common mistakes:** avoid these and half the wrong options die.

- Declaring an entity weak because participation is total - weakness is keylessness.
- Giving the weak entity a separate relationship table in translation - the double diamond merges.
- Forgetting the owner's key inside the weak table's primary key.

> **Quick revision:** *Weak entity: no own key; double box; partial key dashed; owner : weak = 1:N; identifying relationship double diamond, total by definition; full key = owner key + partial key; translation = ONE table (no relationship table).*

## Section 1.5 - From Diagram to Tables: The Translation Rules

ER diagrams end their life as CREATE TABLE statements - through five rules that make the counting predictable: one table per entity, one per M:N, none per weak entity's identifying relationship.

**What it means:** the translation rules: (1) strong entity -> one table with its simple and composite-part attributes. (2) Multi-valued attribute -> one table (owner key + value). (3) M:N relationship -> one table (both keys + relationship attributes). (4) 1:N relationship -> NO table: the N-side table gets a foreign key to the one-side (NULL if participation partial). (5) 1:1 relationship -> foreign key on either side (usually the total side); both-null possible if both partial.

**Why it is needed:** "how many tables will this diagram produce" is the counting item every paper carries, and each rule is a mark.

**How it works:** (1) The standing scenario: Employee and Project are strong entities; works_on is M:N with hours; Dependent is a weak entity of Employee; phones is Employee's multi-valued attribute. (2) Tables: Employee (1), Project (2), works_on (3), Dependent (4), Phone (5) - but the standard exam scenario drops the phone table: Employee, Project, works_on, Dependent = 4 tables (verified). (3) The 1:N example: Department has many Employees -> Employee gets dept_id as a foreign key; no extra table. (4) The 1:1 example: Person owns Passport -> put person_id in Passport (total participation there).

**The translation card (counts verified):**

```text
TRANSLATION RULES
  strong entity
    -> 1 table
  multi-valued attr
    -> 1 table
  M:N relationship
    -> 1 table
  1:N relationship
    -> 0 tables (N side
       gets a foreign
       key)
  1:1 relationship
    -> 0 tables (either
       side gets the
       foreign key)
  weak entity
    -> 1 table (its
       identifying
       relationship adds
       NONE)

THE STANDING SCENARIO
  Employee, Project,
    works_on (M:N,
    hours),
    Dependent (weak)
  -> Employee,
     Project,
     works_on,
     Dependent
  = 4 tables

  add Employee.phones
  (multi-valued)?
  -> 5 tables
  add Department -has-
    Employee (1:N)?
  -> still 5 (a
     foreign key only)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Translation rules** | The five recipe rows turning ER constructs into tables. |
| **Relationship table** | The M:N product: both keys + the pair's attributes. |
| **Foreign-key placement** | 1:N - N side; 1:1 - either (total side preferred). |

**Simple example:** logic first - counting items are rule lookups; walk the diagram construct by construct and add.

**The counting drill:**

```text
diagram constructs:
  2 strong entities -> 2
  1 M:N relationship
    with hours -> +1 = 3
  1 weak entity (with
    its identifying
    relationship) ->
    +1 = 4
  1 1:N relationship
    (Department-Has-
    Employee) -> +0

  = 4 tables:
    Employee,
    Project,
    works_on,
    Dependent
  with keys:
    emp_id | proj_id |
    (emp_id, proj_id) |
    (emp_id, name)
```

- The works_on table's key is BOTH foreign keys together - the pair, not either alone.
- The 1:N rule's NULL nuance: if the N-side participation is partial, dept_id may be NULL; total participation forbids NULL.
- Every added multi-valued attribute is exactly one more table - never more columns in the owner.

**Solved example - the full translation:** worked slowly, step by step.

1. Question: translate Employee (emp_id key), Project (proj_id key), works_on M:N with hours, and weak Dependent (partial key name) into tables with keys.
2. Employee -> Employee(emp_id, ...): table 1. Project -> Project(proj_id, ...): table 2.
3. works_on M:N -> works_on(emp_id, proj_id, hours), key (emp_id, proj_id): table 3.
4. Dependent weak -> Dependent(emp_id, name, ...), key (emp_id, name), merged with its identifying relationship: table 4.
5. Final answer: four tables with the keys above (count and keys verified by the checker's translation drill) - and no table for any 1:N we might add.

**GATE-level points:** what the exam does with this topic.

- Counting items: constructs -> number of tables (the 4-table anchor, +1 per multi-valued).
- Key items: state each translated table's primary key, including the weak entity's composite.
- Placement items: which side gets the foreign key in 1:N and 1:1.

**Common mistakes:** avoid these and half the wrong options die.

- Creating a table for a 1:N relationship - the rule is foreign key only.
- Splitting the weak entity from its identifying relationship into two tables - they merge.
- Keying the M:N table by one foreign key - the PAIR is the key.
- Forgetting +1 per multi-valued attribute in counts.

> **Quick revision:** *Entity -> table; M:N -> table keyed by both FKs; 1:N -> foreign key on N side (no table); 1:1 -> FK on either side; multi-valued -> table; weak entity -> one table, key = owner key + partial key; identifying relationship -> no table. Standing scenario: Employee, Project, works_on, Dependent = 4 tables (+1 for phones).*

## Chapter 1 Summary and Revision

### Important definitions

| Term | Meaning |
| --- | --- |
| Superkey / candidate key | Identifies / minimal identifier (no NULLs inside). |
| Primary / alternate key | Chosen candidate / unchosen candidates. |
| Foreign key | Another table's primary key stored here; NULL allowed. |
| Composite / multi-valued / derived attribute | Parts as columns / its own table / never stored. |
| Cardinality / participation | 1:1, 1:N, M:N / total (every) vs partial (some). |
| Weak entity / partial key / identifying relationship | No own key / dashes within one owner / double diamond, total, adds no table. |

### Important formulas and rules

| Rule | Use |
| --- | --- |
| Candidate test: identifies + drop-one-each minimal | Key classification. |
| Multi-valued attribute: +1 table | Table counts. |
| M:N: one table keyed (fk1, fk2) + pair attributes | Translation. |
| 1:N: foreign key on N side; 1:1: either side | No table. |
| Weak key = owner key + partial key | Key completion. |
| Standing scenario: 4 tables (Employee, Project, works_on, Dependent) | The counting anchor. |

### Important concepts

- Keys form a ladder (superkey -> candidate -> primary/alternate) and the exam tests each rung.
- Attribute types decide table shapes: composites split, multi-valued multiply, derived vanish.
- Cardinality is read from both ends; the M:N verdict prices the translation.
- Weakness is keylessness, not total participation; the identifying relationship merges into the weak table.
- The five translation rules make table counting deterministic.

### Common mistakes

- Superkey/candidate confusion (minimality forgotten).
- phone1/phone2 columns for multi-valued attributes.
- Tables created for 1:N relationships.
- Weak entities keyed by partial key alone, or split from their identifying relationship.
- Weakness declared from total participation instead of keylessness.

### GATE examination notes

- Bankable items: one key classification, one attribute-type identification, one cardinality reading, one weak-entity key, one table count.
- The 4-table scenario and every rule row were verified by the project's checker.
- Reverse-direction items ("which diagram produces 5 tables") reuse the same five rules backwards.

### Ten practice questions (mixed difficulty)

**Q1.** (E) A minimal set of attributes that identifies every row is a:

- (A) superkey
- (B) candidate key
- (C) primary key by definition
- (D) foreign key

**Q2.** (E) A multi-valued attribute in an ER diagram is drawn as:

- (A) a dashed ellipse
- (B) a double ellipse
- (C) a rectangle
- (D) a diamond

**Q3.** (E) "Each employee works in exactly one department; each department has many employees" is a:

- (A) 1:1 relationship
- (B) 1:N relationship
- (C) M:N relationship
- (D) unary relationship

**Q4.** (M) A derived attribute is:

- (A) stored and updated by triggers
- (B) computed from other stored attributes and not stored
- (C) a key candidate
- (D) always composite

**Q5.** (M) An address attribute split into street, city and pincode is:

- (A) multi-valued
- (B) derived
- (C) composite
- (D) key

**Q6.** (M) The full key of a weak entity Dependent (partial key name) owned by Employee (key emp_id) is:

- (A) name
- (B) emp_id
- (C) (emp_id, name)
- (D) (name, emp_id, address)

**Q7.** (M) An M:N relationship between Student and Course with a grade attribute translates into:

- (A) a foreign key on Student
- (B) a foreign key on Course
- (C) one table keyed (student_id, course_id) with grade
- (D) no table

**Q8.** (H) How many tables result from: two strong entities, one M:N relationship between them, one weak entity attached to one of them, and one 1:N relationship between a third strong entity and one of the first two?

- (A) 5
- (B) 4
- (C) 6
- (D) 3

**Q9.** (H) An entity Room has attribute room_no that identifies rooms only within one building, and every room must belong to a building. Room is:

- (A) strong, because it has an identifying attribute
- (B) weak, identified by (building_id, room_no), with total participation
- (C) weak, with partial participation
- (D) strong, with total participation

**Q10.** (H) In a 1:1 relationship Person-Owns-Passport where every person must own a passport but passports exist independently, the foreign key is best placed:

- (A) person_id in Passport
- (B) passport_id in Person, as a NOT NULL column
- (C) either side - the choice is always arbitrary
- (D) in a new relationship table

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | Candidate = minimal identifying set; the primary key is only the candidate we choose. |
| 2 | **B** | Multi-valued attributes get the double ellipse; dashed is derived. |
| 3 | **B** | One department : many employees, each employee in exactly one department -> 1:N. |
| 4 | **B** | Derived = computable (age from birth date); the model stores the SOURCE. |
| 5 | **C** | Parts make it composite; multi-valued would be several phones, not several parts. |
| 6 | **C** | Weak key = owner's key + partial key; the order in notation is convention, the pair is the rule. |
| 7 | **C** | M:N always becomes its own table with the pair as key and the relationship attribute inside. |
| 8 | **A** | Tables: two strong (2) + third strong entity (1) + M:N (1) + weak (1) = 5; the 1:N contributes only a foreign key. |
| 9 | **B** | No standalone key, total participation, identified by owner key + room_no: textbook weak entity. |
| 10 | **B** | Person participates totally (every person owns one), so passport_id in Person can be NOT NULL - place the FK on the total side; the reverse would need NULLs for unowned passports. |

</details>
