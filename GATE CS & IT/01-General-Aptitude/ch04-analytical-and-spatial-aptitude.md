# Chapter 4 - Analytical and Spatial Aptitude - Patterns and Pictures

> Subject: General Aptitude (15 marks of every GATE paper)
> Place in the textbook: General Aptitude Volume, Chapter 4 of 4
> Covers the official topics: logic (deduction and induction); analogy; numerical relations; transformation of shapes
> Prepared: 15 December 2026

The last GA chapter covers reasoning that is neither arithmetic nor language: drawing sure conclusions from statements, matching relationships, seeing hidden number rules, and transforming shapes in the mind's eye. These questions carry no formulas - they carry methods, and the methods are short.

How this chapter works: four lessons. Deduction and induction first (what follows and what does not), then analogy (the relationship-naming skill), then numerical relations and reasoning (series beyond Chapter 2's probes), and finally spatial aptitude - translations, rotations, mirroring, assembling, paper folding and cutting, and 2D/3D patterns.

Prerequisites: Chapter 2's series probes (this chapter pushes them further). A habit to keep from the first page: state the rule in a full sentence before touching the options - a rule you can say is a rule you can check.

## Section 4.1 - Logic: Deduction and Induction

Deduction applies general rules to a case and yields certainty; induction watches examples and guesses the rule. GA asks two questions about them: which conclusion FOLLOWs, and which rule the examples suggest.

**What it means:** deduction: from 'all BSTs are trees' and 'all trees are graphs', it follows with certainty that 'all BSTs are graphs'. Induction: from 1, 3, 5, 7, the rule 'odd numbers, 2n - 1' is guessed - it fits everything seen, but nothing guarantees the next term; the next example could always break it (the black swan).

**Why it is needed:** the 'which conclusion follows' question appears in GA every year, and it is scored purely by avoiding the three classic invalid moves - reversing an 'all', passing through an undistributed middle, and trusting induction as certainty.

**How it works:** (1) Convert each statement to an arrow: 'all A are B' becomes A -> B. (2) Valid chains follow arrows forward: A -> B and B -> C give A -> C. (3) The contrapositive is valid: A -> B is exactly NOT-B -> NOT-A. (4) The reverse (B -> A) is NOT valid - 'all cats are animals' does not make all animals cats. (5) 'Some' statements stay weak: 'some A are B' never chains onward with certainty.

**The valid moves and the three traps:**

```text
VALID
  all A are B;  all B are C   =>  all A are C
      A -> B    B -> C               A -> C
  contrapositive: A -> B  <=>  not-B -> not-A

TRAP 1 - REVERSING
  all cats are animals  =/=>  all animals are cats
  ('all A are B' does NOT give 'all B are A')

TRAP 2 - THE UNDISTRIBUTED MIDDLE
  all engineers are graduates
  some graduates are managers
  =/=> some engineers are managers
  (the managers may all be the OTHER graduates)

TRAP 3 - INDUCTION AS CERTAINTY
  1, 3, 5, 7 -> 'odd numbers'?  PROBABLE -
  until 9, 9, 9 appears, the rule is a guess.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Deduction** | reasoning from rules to a case; the conclusion is CERTAIN if the statements are true. |
| **Induction** | reasoning from examples to a rule; the rule is PROBABLE only - the next example can always break it. |
| **Syllogism** | a two-statement argument; valid only when the arrows chain forward (A -> B, B -> C). |
| **Contrapositive** | the one valid flip: A -> B equals NOT-B -> NOT-A - 'if it compiles it was written carefully' means 'if it was not written carefully, it does not compile'. |
| **Undistributed middle** | the invalid pattern 'all A are B; some B are C; therefore some A are C' - the C's may live entirely outside A. |
| **Negation** | the logical NOT of a statement; the negation of 'all swans are white' is 'SOME swan is not white' - not 'no swans are white'. |

**Simple example:** logic first - draw the arrows, follow them forward, and demand that every step of the conclusion walk along an arrow that was actually given.

**Testing a conclusion step by step:**

```text
Statements:
  All trees are graphs.        T -> G
  All BSTs are trees.          B -> T
Conclusion offered:
  'Some graphs are not BSTs'   ???

Chain what IS given:  B -> T -> G
  => all BSTs are graphs. Valid.
What about 'some graphs are not BSTs'?
  Nothing given says any graph lies
  outside the BSTs - it COULD be true,
  but it does NOT FOLLOW.
  (It is 'not necessarily true' -
   the standard wording of the answer.)

RULE: a conclusion must WALK the arrows;
      it may not invent one.
```

- 'Does not follow' is the answer when the conclusion is merely POSSIBLE - GA wording separates 'must be true' from 'could be true'.
- One counterexample kills a universal rule: to refute 'all logs are sorted', one unsorted log suffices.
- The negation of 'all X are Y' is 'some X is not Y' - the some-version, never the none-version.
- In seating puzzles (a deduction applied to positions), place the FIXED statements first, then the extremes, and let the leftovers fill the last seats.

**Solved example - the seating deduction (a row puzzle):** worked slowly, step by step.

1. Question: five friends L, M, N, O, P sit in one row. N is second from the left; L sits immediately to the right of N; M is at one end; O is at the extreme right; P is not next to M. Who sits in the middle seat?
2. Fix the anchors: N in seat 2, L in seat 3, O in seat 5.
3. M is at an end - the only free end is seat 1, so M is in seat 1.
4. P takes the only remaining seat, seat 4 - and the check holds: P (seat 4) is not next to M (seat 1).
5. Final answer: the row is M, N, L, P, O - the middle seat (seat 3) holds L.

**Solved example - the contrapositive question:** worked slowly, step by step.

1. Question: 'If a graph is a tree, then it has exactly V - 1 edges.' Which statement is logically equivalent?
2. The equivalent flip of A -> B is NOT-B -> NOT-A - negate BOTH sides and swap the direction.
3. A = 'it is a tree'; B = 'it has exactly V - 1 edges'.
4. NOT-B -> NOT-A reads: 'if a graph does not have exactly V - 1 edges, it is not a tree.'
5. Final answer: that statement - and only that one; the plain reverse ('V - 1 edges makes it a tree') forgets connectedness and is invalid.

**GATE-level points:** what the exam does with this topic.

- GA logic questions are 2-marks as often as 1-marks; the options are usually 'follows / does not follow / cannot be determined' or one of four candidate conclusions.
- The three traps (reverse, undistributed middle, induction-as-certainty) are the source of EVERY wrong option in this family.
- Seating and ordering puzzles are deduction wearing positions - anchor the fixed statements first and write the row down; never hold it in your head.

**Common mistakes:** avoid these and half the wrong options die.

- Reversing an 'all' statement - 'all A are B' never gives 'all B are A'.
- Chaining through a 'some' - 'some' never transmits certainty to the next link.
- Believing the negation of 'all' is 'none' - it is 'some ... not'.
- Solving seating puzzles without writing the seats - working memory is not a valid data structure.

> **Quick revision:** *Deduction = certain (arrows chained forward: A->B, B->C => A->C); contrapositive NOT-B -> NOT-A is the only valid flip. Reverse is invalid; undistributed middle is invalid; 'some' never chains. Induction = probable rules from examples (1, 3, 5, 7 -> 2n - 1, until broken). Negation of 'all' = 'some not'.*

## Section 4.2 - Analogy

An analogy says: 'A is related to B the same way C is related to what?' The question is never about the words - it is about the RELATIONSHIP, which must be named in a sentence before any option is judged.

**What it means:** an analogy is a pair whose relationship is the rule: 'nurse : hospital' = 'works in'. A word analogy asks the option pair with the SAME relationship; a letter analogy shifts letters by fixed steps (CAT : DBU shifts each letter one forward); a number analogy applies a rule to numbers (8 : 64 = 'squared').

**Why it is needed:** analogy is GA's most repeated reasoning type - verbal analogies (worker : workplace), letter analogies (position shifts), and number analogies (a hidden function) - and all three fall to the same discipline: state the relation first.

**How it works:** (1) Read the given pair and WRITE the relationship as a sentence: 'a nurse WORKS IN a hospital'. (2) Apply the same sentence to the third word: 'a teacher WORKS IN a school'. (3) Only now scan the options; the right one completes YOUR sentence. (4) For letter pairs, write the alphabet positions and find the shift per letter; for number pairs, try the two standard rules first - square and (n^2 + 1) - then differences and ratios.

**The three analogy families (all verified):**

```text
WORD ANALOGY  (name the relation)
  nurse : hospital  = "works in"
  teacher : ?       -> school
  pen : writer      = "tool of the"
  stethoscope : doctor -> scalpel : surgeon

LETTER ANALOGY (positions A=1 .. Z=26)
  CAT : DBU
     C(3)->D(4); A(1)->B(2); T(20)->U(21)
     rule: EVERY letter +1
  DOG : ?   -> E P H    (D->E, O->P, G->H)

NUMBER ANALOGY (try square, then n^2+1)
  8 : 64    -> 8^2 = 64, rule 'square'
  12 : ?    -> 144
  3 : 10    -> 3^2 + 1 = 10, rule 'n^2 + 1'
  4 : 17    -> 4^2 + 1 = 17  (same rule)

LETTER POSITION SUMS (A=1..Z=26)
  MANGO = M(13) + A(1) + N(14) + G(7) + O(15)
        = 50
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Analogy** | a relationship carried from one pair to another; the relation is the answer, the words are only carriers. |
| **Relation sentence** | the one-line statement of the relationship ('works in', 'tool of', 'young one of') - written before looking at options. |
| **Letter shift** | the fixed movement of alphabet positions: +1 turns CAT into DBU; a mixed shift must be stated per position. |
| **Number analogy** | a hidden function between the pair: square, cube, n^2 + 1, x2 + 1 - tested on the given pair before applied to the question pair. |
| **Alphabet position** | A = 1 through Z = 26; letter arithmetic is done in positions and translated back. |

**Simple example:** logic first - a relation you cannot say in a sentence is a relation you cannot check; say it, then hunt for it.

**Naming the relation before the options:**

```text
"Curd : Milk :: Brick : ?"

Relation sentence for the given pair:
  'curd is MADE FROM milk'.

Apply it:  'a brick is MADE FROM ?'
  -> clay.

Now the options cannot mislead: 'mason'
  (a maker, not a material) and 'wall'
  (a product, not a source) fail the SAME
  sentence that the given pair passed.
```

- State the relation with the right DIRECTION: 'curd is made from milk' is not 'milk is made from curd' - direction errors make half the wrong options.
- In letter analogies, check whether the shift is constant (+1 each) or positional (+1, +2, +3...); both appear, and the given pair tells you which.
- In number analogies, verify the candidate rule on the GIVEN pair completely, then apply once - never test rules directly on the options.
- Word analogies love the classic relations: worker : workplace, tool : user, part : whole, cause : effect, degree ('breeze : storm').

**Solved example - the letter analogy (a constant shift):** worked slowly, step by step.

1. Question: DOG : EPH :: CAT : ?
2. Read the given pair's shift in alphabet positions: D(4) -> E(5) is +1; O(15) -> P(16) is +1; G(7) -> H(8) is +1 - a constant +1 per letter.
3. Apply the same shift to CAT: C(3) -> D(4); A(1) -> B(2); T(20) -> U(21).
4. The result is DBU.
5. Final answer: DBU.

**Solved example - the number analogy (two rules, one answer):** worked slowly, step by step.

1. Question: 8 : 64 :: 12 : ?
2. Test the standard rules on the GIVEN pair: 8^2 = 64 - the rule is 'square'.
3. Apply it: 12^2 = 144.
4. Reject the decoys: 8 x 8 is the same square rule in disguise; 'double' would give 16 for the first pair, not 64.
5. Final answer: 144.

**GATE-level points:** what the exam does with this topic.

- GA analogy questions mix the three families freely - word, letter, number - and each family has exactly one method, stated above.
- The wrong options are built by direction errors (worker for workplace), degree errors (huge for large), and near-miss rules (doubling instead of squaring).
- Two-mark analogies sometimes chain two rules (square, then +1); test on the given pair until BOTH numbers fit - one fitting number proves nothing.

**Common mistakes:** avoid these and half the wrong options die.

- Scanning options before naming the relation - the option then chooses the relation for you, and the examiner chose it to be wrong.
- Ignoring direction in the relation sentence ('made from' vs 'makes').
- Assuming every letter shift is constant - the given pair may shift +1, +2, +3 across positions.
- Testing a number rule on the QUESTION pair instead of the GIVEN pair - the given pair is the ground truth.

> **Quick revision:** *Analogy = a relation carried across pairs. Method: relation sentence first, options second. Letter: positions A=1..Z=26, state the shift. Number: try square, n^2+1, x2+1 - verify on the GIVEN pair, apply once. Relations: worker:workplace, tool:user, part:whole, cause:effect, degree.*

## Section 4.3 - Numerical Relations and Reasoning

This family hides a rule inside numbers and letters: find the next term, the missing term, or the value of a coded word. It extends Chapter 2's series probes with the harder patterns GA actually uses.

**What it means:** a numerical relation is a rule connecting terms: multiply by 2 and add 1 (5, 11, 23, 47...), growing differences (+1, +2, +3, +4...), self-powers (1, 4, 27, 256...), or letter-position sums (a word scored by A=1..Z=26).

**Why it is needed:** these are the highest-frequency GA 1-marks, and the rule families are few - growing differences, ratio-with-a-twist, powers, and codes - so the family list itself is most of the training.

**How it works:** run Chapter 2's probes first (differences, ratios, shapes). If they fail, escalate to the harder families: (1) x2 + c (test: 5 -> 11 -> 23 -> 47 doubles plus one); (2) growing differences (+1, +2, +3, ...: 2, 3, 5, 8, 12, 17); (3) self-powers (1^1, 2^2, 3^3, 4^4 = 1, 4, 27, 256); (4) alternating rules (odd positions one rule, even positions another). For coded words, convert letters to positions and test the sum.

**The harder families on real series (all verified):**

```text
x2 + 1
  5, 11, 23, 47, ?
    5x2+1=11; 11x2+1=23; 23x2+1=47
    next: 47 x 2 + 1 = 95

GROWING DIFFERENCES (+1, +2, +3, +4, +5)
  2, 3, 5, 8, 12, ?
    gaps: 1, 2, 3, 4 -> next gap 5
    next: 12 + 5 = 17

SELF-POWERS
  1, 4, 27, 256, ?
    1^1, 2^2, 3^3, 4^4 -> next 5^5 = 3125

ALTERNATING RULES
  1, 10, 3, 20, 5, 30, ?
    odd positions: 1, 3, 5 (+2)
    even positions: 10, 20, 30 (x10 steps of 10)
    next (position 7): 7

LETTER-POSITION CODE (A=1..Z=26)
  MANGO: 13 + 1 + 14 + 7 + 15 = 50
  GATE : 7 + 1 + 20 + 5 = 33
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **x2 + c family** | each term = previous x 2 plus a constant; spotted by testing 5 -> 11 (x2 + 1) - ratios near 2 with a constant gap. |
| **Growing differences** | the gaps themselves form a series (+1, +2, +3, ...) - the differences probe of Chapter 2, one level deeper. |
| **Self-powers** | n^n: 1, 4, 27, 256, 3125 - the family to try when terms explode faster than squares. |
| **Alternating rules** | two interleaved series (odd positions and even positions each with their own rule) - suspected whenever the single-series probes fail. |
| **Letter-position code** | a word converted to numbers by A=1..Z=26; questions ask for the sum or the coded value of a word. |

**Simple example:** logic first - every candidate rule must reproduce EVERY given term; two fitting terms make a rule probable, one fitting term makes nothing.

**Escalating probes until one rule fits everywhere:**

```text
5, 11, 23, 47, ?

Differences: 6, 12, 24  -> DOUBLING gaps!
Ratios     : 11/5 = 2.2, 23/11 = 2.09... ~2
Family test: x2 + 1
  5 x 2 + 1 = 11 ✓
  11 x 2 + 1 = 23 ✓
  23 x 2 + 1 = 47 ✓
Every term fits -> the rule is certain.
Next: 47 x 2 + 1 = 95.

The differences column (6, 12, 24 - doubling)
is the FINGERPRINT of x2 + c.
```

- Doubling differences (6, 12, 24, ...) mean x2 + c - read them as a fingerprint, not a coincidence.
- When a series explodes (1, 4, 27, 256), stop testing squares and try self-powers n^n.
- Interleaved series hide two simple rules inside one scary list - split odd and even positions the moment single-rule probes fail.
- In coded-word questions, write the position table (A=1..Z=26) once on your rough sheet and reuse it for every question of the family.

**Solved example - the missing-term question (one rule, verified twice):** worked slowly, step by step.

1. Question: find the next term of 5, 11, 23, 47, ...
2. Differences: 6, 12, 24 - doubling gaps, the fingerprint of x2 + c.
3. Fit c: 5 x 2 + 1 = 11, and the same rule gives 11 -> 23 and 23 -> 47 - three confirmations.
4. Next term: 47 x 2 + 1 = 95.
5. Final answer: 95.

**Solved example - the coded word (letter positions):** worked slowly, step by step.

1. Question: if A = 1, B = 2, ... , Z = 26, what is the total of the letter values in the word GATE?
2. Convert each letter: G = 7, A = 1, T = 20, E = 5.
3. Sum: 7 + 1 + 20 + 5 = 33.
4. Final answer: 33 (and the method transfers to any word - for MANGO the same sum is 13 + 1 + 14 + 7 + 15 = 50).

**GATE-level points:** what the exam does with this topic.

- GA numerical-relation questions reward the escalation order: Chapter 2's probes, then x2 + c, then interleaving, then self-powers - in that order, every time.
- Wrong options are the near-miss rules: 94 (forgot the +1), 96 (added 2 instead of 1), and the previous term's rule applied once more.
- Coded-word questions are 1-marks - write the position table once and bank the marks quickly.

**Common mistakes:** avoid these and half the wrong options die.

- Trusting a rule that fits only the LAST gap - every given term must fit, or the rule is a coincidence.
- Testing self-powers before differences - always escalate from the simple families upward.
- Forgetting 26 letters: position arithmetic that runs past 26 needs to wrap (Z = 26, not 0).
- Mixing the two interleaved rules in alternating series - split first, solve each half separately.

> **Quick revision:** *Escalation: differences -> ratios -> shapes -> x2 + c (doubling gaps) -> interleaved series -> self-powers (n^n: 1, 4, 27, 256, 3125). Letter code A=1..Z=26: GATE = 33, MANGO = 50. A rule must fit EVERY given term.*

## Section 4.4 - Spatial Aptitude: Transformation of Shapes

Spatial questions move shapes in the mind: sliding, turning, growing, flipping, cutting and reassembling them, and unfolding punched paper. No formula survives here - only trained seeing, and every transformation has a precise definition to train on.

**What it means:** translation slides a shape without turning it; rotation turns it about a point (90, 180, 270 degrees are the exam favourites); scaling grows or shrinks it (shape kept, size changed); mirroring flips it across a line - left becomes right. Assembling fits pieces into a whole; grouping picks the shapes made of the same pieces; paper folding and cutting asks what the sheet looks like UNFOLDED; patterns extend in 2D and 3D.

**Why it is needed:** the official GA syllabus names this family explicitly, and it is the purest marks-per-second on the paper: each question is one trained rule, not one computation.

**How it works:** (1) Rotation: track ONE landmark corner - where it lands tells you the whole shape. (2) Mirror: read the shape as facing you, then swap left and right across the mirror line (up and down stay for a side mirror). Letters that mirror to themselves in a vertical mirror: A, H, I, M, O, T, U, V, W, X, Y. (3) Folding: each fold doubles the layers under a punch; the unfolded pattern repeats the punch across every fold line. (4) Counting cuts: a cube divided into 4 x 4 x 4 needs 3 cuts per direction = 9 cuts. (5) On a standard die, opposite faces add to 7 - so 1 faces 6, 2 faces 5, 3 faces 4.

**The transformations, one box each (all verified):**

```text
ROTATION (track one corner)
  the letter 'L' rotated 90 degrees clockwise:
  its foot (pointing right) now points down.

MIRRORING (vertical mirror line)
  b <-> d    p <-> q
  SELF-MIRROR letters (vertical mirror):
  A H I M O T U V W X Y
  the word 'MOM' mirrors to itself.

SCALING
  sides x k -> area x k^2 -> volume x k^3
  (the scale rules of Chapter 3)

PAPER FOLDING + PUNCHING
  fold once    -> 2 layers -> 1 punch = 2 holes
  fold twice   -> 4 layers -> 1 punch = 4 holes
  fold twice   -> 2 punches = 8 holes
  holes repeat ACROSS every fold line when
  the sheet is opened.

DICE OPPOSITES (standard die)
  1-6, 2-5, 3-4 (each pair sums to 7)

CUTTING A CUBE
  4 x 4 x 4 small cubes: 3 cuts per axis
  -> 3 + 3 + 3 = 9 cuts

DIAGONALS OF A SQUARE (both drawn)
  4 small triangles + 4 half-square triangles
  = 8 triangles in the figure
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Translation** | a slide: every point moves the same distance in the same direction; shape and orientation unchanged. |
| **Rotation** | a turn about a point by a fixed angle; shape and size unchanged; track one landmark to see the whole turn. |
| **Scaling** | a resize: lengths multiply by k, areas by k^2, volumes by k^3; shape preserved. |
| **Mirroring (reflection)** | a flip across a line: left and right swap (vertical mirror), top and bottom stay; b and d are mirror partners. |
| **Paper folding and cutting** | each fold doubles the layers under the punch; unfolding repeats each hole across every fold line. |
| **Assembly and grouping** | which pieces join into a whole shape, and which shapes are built from the same set of pieces. |
| **Dice rule** | on a standard die, opposite faces sum to 7 and 1, 2, 3 meet at one corner. |

**Simple example:** logic first - never rotate a whole picture at once; pin one corner and let the rest of the shape follow it.

**Tracking one corner through a rotation:**

```text
An arrow points UP-RIGHT, like the corner
of a square at its top-right:

   /|
  / |
 ----

Rotate the figure 90 degrees CLOCKWISE.
Track the tip (the landmark):

  tip was  : up-right
  tip now  : down-right

The whole shape follows the one tracked
point - the same trick answers 'which
figure is the rotation?' in seconds:
options whose landmarks land elsewhere
are eliminated before any detail is read.
```

- Rotation preserves shape AND size; scaling preserves shape but not size - 'which is a rotation of the given figure' first eliminates every option of a different size.
- Mirror words: write the word on paper and flip the PAGE (not the word) - the fastest legal mirror in the exam hall.
- Unfolding repeats holes ACROSS the fold lines: fold left-half over right, punch, unfold - the hole appears on both halves, mirror-placed.
- In 3D questions (dice, cubes), neighbouring faces are what you SEE; opposite faces are what you must DEDUCE (die: sums to 7).

**Solved example - the punched-and-unfolded sheet:** worked slowly, step by step.

1. Question: a square sheet is folded twice - right half onto the left half, then top onto the bottom - and one hole is punched through all layers. How many holes does the opened sheet have?
2. Count layers, not folds: after two folds the punch passes through 4 layers.
3. One punch x 4 layers = 4 holes.
4. Their positions: the punches mirror across the vertical fold line and the horizontal fold line - one hole in each quadrant.
5. Final answer: 4 holes, one in each quarter of the opened sheet.

**Solved example - the rotation question (landmark tracking):** worked slowly, step by step.

1. Question: a right triangle sits on its base with the right angle at the bottom-left. Which figure shows it rotated 180 degrees?
2. Track the landmark - the right-angle corner at the bottom-left.
3. A 180-degree turn moves it to the TOP-RIGHT, and the hypotenuse (currently the top side) becomes the bottom side.
4. The correct option has the right angle top-right; options with the right angle top-left or bottom-right are reflections, not rotations.
5. Final answer: the figure with the right angle at the top-right - one tracked point decided the whole question.

**GATE-level points:** what the exam does with this topic.

- GA spatial questions are picture-based multiple choice; the four families are rotation/mirror, folding/cutting, assembly/grouping, and pattern continuation in 2D/3D.
- The folding rule (holes = punches x layers, mirrored across fold lines) converts the whole family into arithmetic - count layers first.
- Dice and cube questions run on the opposite-face rule (sum 7) and the corner rule (1, 2, 3 meet); draw the cube and write the numbers before answering.

**Common mistakes:** avoid these and half the wrong options die.

- Confusing a reflection with a rotation - a rotation keeps the face 'reading order', a mirror swaps it; track the landmark to tell them apart.
- Counting folds instead of layers when a punched sheet is opened - each fold DOUBLES the layers.
- Forgetting that scaling changes size but not shape, and that rotations change NEITHER - mismatched size disqualifies a 'rotation' option instantly.
- Answering 3D questions without drawing the cube - the third dimension is invisible for a reason.

> **Quick revision:** *Translation slides; rotation turns (landmark tracking); scaling resizes (x k, k^2, k^3); mirroring flips (b<->d; self-mirror letters A H I M O T U V W X Y). Folding: holes = punches x layers (2 layers per fold), mirrored across fold lines. Die opposites sum to 7. Cube 4x4x4 = 9 cuts. Square with both diagonals = 8 triangles.*

## Chapter 4 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the reasoning rules that decide these questions, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Deduction** | reasoning from rules to a case; the conclusion is CERTAIN if the statements are true. |
| **Induction** | reasoning from examples to a rule; the rule is PROBABLE only - the next example can always break it. |
| **Syllogism** | a two-statement argument; valid only when the arrows chain forward (A -> B, B -> C). |
| **Contrapositive** | the one valid flip: A -> B equals NOT-B -> NOT-A - 'if it compiles it was written carefully' means 'if it was not written carefully, it does not compile'. |
| **Undistributed middle** | the invalid pattern 'all A are B; some B are C; therefore some A are C' - the C's may live entirely outside A. |
| **Negation** | the logical NOT of a statement; the negation of 'all swans are white' is 'SOME swan is not white' - not 'no swans are white'. |
| **Analogy** | a relationship carried from one pair to another; the relation is the answer, the words are only carriers. |
| **Relation sentence** | the one-line statement of the relationship ('works in', 'tool of', 'young one of') - written before looking at options. |
| **Letter shift** | the fixed movement of alphabet positions: +1 turns CAT into DBU; a mixed shift must be stated per position. |
| **Number analogy** | a hidden function between the pair: square, cube, n^2 + 1, x2 + 1 - tested on the given pair before applied to the question pair. |
| **Alphabet position** | A = 1 through Z = 26; letter arithmetic is done in positions and translated back. |
| **x2 + c family** | each term = previous x 2 plus a constant; spotted by testing 5 -> 11 (x2 + 1) - ratios near 2 with a constant gap. |
| **Growing differences** | the gaps themselves form a series (+1, +2, +3, ...) - the differences probe of Chapter 2, one level deeper. |
| **Self-powers** | n^n: 1, 4, 27, 256, 3125 - the family to try when terms explode faster than squares. |
| **Alternating rules** | two interleaved series (odd positions and even positions each with their own rule) - suspected whenever the single-series probes fail. |
| **Letter-position code** | a word converted to numbers by A=1..Z=26; questions ask for the sum or the coded value of a word. |
| **Translation** | a slide: every point moves the same distance in the same direction; shape and orientation unchanged. |
| **Rotation** | a turn about a point by a fixed angle; shape and size unchanged; track one landmark to see the whole turn. |
| **Scaling** | a resize: lengths multiply by k, areas by k^2, volumes by k^3; shape preserved. |
| **Mirroring (reflection)** | a flip across a line: left and right swap (vertical mirror), top and bottom stay; b and d are mirror partners. |
| **Paper folding and cutting** | each fold doubles the layers under the punch; unfolding repeats each hole across every fold line. |
| **Assembly and grouping** | which pieces join into a whole shape, and which shapes are built from the same set of pieces. |
| **Dice rule** | on a standard die, opposite faces sum to 7 and 1, 2, 3 meet at one corner. |
| **Reasoning family** | the GA question types that test pure thinking: syllogisms, analogies, numerical relations, series, coding, seating orders, and spatial transformations. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Valid deduction: arrows chain forward** | A -> B and B -> C give A -> C; the contrapositive NOT-B -> NOT-A is the only valid flip. |
| **Three invalid moves** | reversing an 'all'; the undistributed middle (some B are C); trusting induction as certainty. |
| **Analogy method** | name the relation in a sentence BEFORE reading options; direction matters ('made from'). |
| **Letter arithmetic** | positions A=1..Z=26; CAT : DBU is +1 per letter; GATE = 33, MANGO = 50. |
| **x2 + c fingerprint** | doubling differences (6, 12, 24) mean the rule is x2 + c: 5, 11, 23, 47 -> 95. |
| **Series escalation order** | differences -> ratios -> shapes -> x2 + c -> interleaved -> self-powers (1, 4, 27, 256, 3125). |
| **Folding rule** | holes = punches x layers; each fold doubles layers; 2 folds + 2 punches = 8 holes. |
| **Dice rule** | opposite faces sum to 7 (1-6, 2-5, 3-4). |
| **Cube cutting** | 4 x 4 x 4 needs 3 cuts per axis = 9 cuts. |

### Important concepts

- Deduction walks arrows forward; the contrapositive is the only valid reversal; 'some' never chains.
- Induction gives probable rules - one counterexample refutes a universal claim.
- Analogy answers are relation sentences applied with the right direction.
- Numerical relations escalate through a fixed family list; the rule must fit every given term.
- Spatial answers come from tracked landmarks, layer counts, and the die's opposite-face sums - not from staring.
- Seating puzzles are deductions on positions: anchor the fixed statements, then the ends, then the leftovers.

### Common mistakes

- Reversing an 'all' statement - 'all A are B' never gives 'all B are A'.
- Chaining through a 'some' - 'some' never transmits certainty to the next link.
- Believing the negation of 'all' is 'none' - it is 'some ... not'.
- Solving seating puzzles without writing the seats - working memory is not a valid data structure.
- Scanning options before naming the relation - the option then chooses the relation for you, and the examiner chose it to be wrong.
- Ignoring direction in the relation sentence ('made from' vs 'makes').
- Assuming every letter shift is constant - the given pair may shift +1, +2, +3 across positions.
- Testing a number rule on the QUESTION pair instead of the GIVEN pair - the given pair is the ground truth.
- Trusting a rule that fits only the LAST gap - every given term must fit, or the rule is a coincidence.
- Testing self-powers before differences - always escalate from the simple families upward.
- Forgetting 26 letters: position arithmetic that runs past 26 needs to wrap (Z = 26, not 0).
- Mixing the two interleaved rules in alternating series - split first, solve each half separately.
- Confusing a reflection with a rotation - a rotation keeps the face 'reading order', a mirror swaps it; track the landmark to tell them apart.
- Counting folds instead of layers when a punched sheet is opened - each fold DOUBLES the layers.
- Forgetting that scaling changes size but not shape, and that rotations change NEITHER - mismatched size disqualifies a 'rotation' option instantly.
- Answering 3D questions without drawing the cube - the third dimension is invisible for a reason.
- Staring at spatial figures instead of tracking one landmark - the eye is the slowest instrument in the exam hall.

### GATE examination notes

- This chapter plus Chapter 2 covers the full official analytical and numerical-relation space of GA; Chapter 1 carried the verbal half and Chapter 3 the statistical half.
- These questions are typically 1-mark each but appear in numbers - trained methods compound across five or six marks.
- All practice questions below are original GATE-style items; every numeric answer was verified by computation.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) All compilers are programs. All programs are software. Which conclusion follows?

- (A) All software are programs
- (B) All compilers are software
- (C) Some programs are not software
- (D) All software are compilers

**Q2.** (E) Find the odd one out: rectangle, square, triangle, circle.

- (A) rectangle
- (B) square
- (C) triangle
- (D) circle

**Q3.** (E) What comes next: A, C, E, G, ...?

- (A) H
- (B) I
- (C) J
- (D) F

**Q4.** (M) DOG : EPH :: CAT : ?

- (A) DBU
- (B) BZS
- (C) DCT
- (D) UBD

**Q5.** (M) What is the next term: 5, 11, 23, 47, ...?

- (A) 94
- (B) 95
- (C) 96
- (D) 70

**Q6.** (M) Which of these letters looks the same in a vertical mirror?

- (A) B
- (B) E
- (C) A
- (D) D

**Q7.** (M) In the row M, N, L, P, O (seats 1 to 5, from the puzzle in Section 4.1), who sits in the middle seat?

- (A) M
- (B) L
- (C) P
- (D) N

**Q8.** (H) What is the next term: 1, 4, 27, 256, ...?

- (A) 625
- (B) 512
- (C) 3125
- (D) 1024

**Q9.** (H) A sheet is folded twice (making 4 layers) and two holes are punched through all layers. How many holes are in the opened sheet?

- (A) 2
- (B) 4
- (C) 8
- (D) 16

**Q10.** (H) If a graph is a tree, it has exactly V - 1 edges. Which statement is logically equivalent?

- (A) If a graph has exactly V - 1 edges, it is a tree
- (B) If a graph does not have exactly V - 1 edges, it is not a tree
- (C) All graphs with V - 1 edges are trees
- (D) A graph with a cycle has V - 1 edges

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | Arrows chain forward: compilers -> programs -> software. The other options reverse the arrows. |
| 2 | **D** | The circle is the only figure with no straight side and no vertex. |
| 3 | **B** | Positions skip one each time: A(1), C(3), E(5), G(7) -> I(9). |
| 4 | **A** | Each letter shifts +1 (D->E, O->P, G->H), so CAT -> DBU. |
| 5 | **B** | Rule x2 + 1: 47 x 2 + 1 = 95 (94 forgets the +1; 96 adds 2). |
| 6 | **C** | A is among the self-mirror letters (A H I M O T U V W X Y); B, E and D flip to different shapes. |
| 7 | **B** | The full row is M(1), N(2), L(3), P(4), O(5) - the middle seat holds L. |
| 8 | **C** | Self-powers: 1^1, 2^2, 3^3, 4^4 -> 5^5 = 3125 (625 is 5^4, the squares-family trap). |
| 9 | **C** | Holes = punches x layers = 2 x 4 = 8, mirrored across every fold line. |
| 10 | **B** | The contrapositive NOT-B -> NOT-A is the only equivalent flip; (A) and (C) are the invalid reverse, forgetting connectedness. |

</details>
