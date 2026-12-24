# Chapter 3 - Syntax-Directed Translation

> Subject: Compiler Design (Section 7 of the CS paper)
> Place in the textbook: Compiler Design Volume, Chapter 3 of 6
> Covers the official topic row: syntax-directed translation (inside 'lexical analysis, parsing, syntax-directed translation')
> Prepared: 16 December 2026

Chapter 2 rebuilt the tree; this chapter computes WITH it. A syntax-directed definition hangs ATTRIBUTES on the parse tree's nodes and rules on its edges - and the tree becomes a program that evaluates to types, code, or answers. This is where syntax becomes semantics.

How this chapter works: four lessons. The vocabulary: synthesized and inherited attributes and their flows. Then the anchor machine: an S-attributed desk calculator whose annotated parse tree computes 3 * 5 + 4 = 19 - value by value, machine-verified. Then translation schemes: grammar rules with EMBEDDED ACTIONS that print postfix as they parse - outputs verified character by character. And finally L-attributed definitions: the inherited-attribute discipline that keeps top-down evaluation possible, with the declaration grammar's type flow as the anchor.

Prerequisites: Chapter 2 (parse trees) and ToC Chapter 2 (grammars). The exam habit for this chapter: an SDT question is answered by drawing the tree and filling the attributes from the leaves up (synthesized) or the root down (inherited) - the four worked cards drill exactly that.

## Section 3.1 - Attributes: the Grammar Grows Values

An attribute is a named value attached to a grammar symbol - a node's number, type, or string. Rules move values between nodes: upward from children, or downward and sideways from the context.

**What it means:** a syntax-directed definition (SDD) = grammar + attributes + semantic rules: for each production A -> X Y, rules like A.val = X.val + Y.val (SYNTHESIZED: computed from the children) or Y.inh = A.type (INHERITED: computed from the parent or left siblings). An ANNOTATED parse tree is the parse tree with every attribute's final value written at its node. Synthesized attributes flow bottom-up; inherited flow top-down (and left to right).

**Why it is needed:** attributes are the bridge from syntax to everything a compiler actually does: type checking (types flow up and down), code generation (code strings synthesize bottom-up), and the postfix printer of the next lessons. The two flow classes decide HOW evaluation is possible: synthesized-only trees evaluate with any bottom-up order (and any LR parser can compute them on the fly); inherited attributes need the L-attributed discipline (Section 3.4) for one-pass top-down evaluation.

**How it works:** (1) Attach attributes to symbols: val, type, code. (2) Write one rule per production: E.val = E1.val + T.val for E -> E1 + T. (3) Evaluate: leaves first for synthesized (post-order), parent-first for inherited (pre-order). (4) The annotated tree IS the answer format. The classification facts: S-attributed (all synthesized) is a subset of L-attributed (inherited only from parent and LEFT siblings); the desk calculator is S-attributed; the declaration grammar is L-attributed but not S-attributed.

**Two flows, one picture:**

```text
SYNTHESIZED (bottom-up)
        E.val = 19
       /    |    \
   E.val  +   T.val
    = 15       = 4
   /  |  \      ...
  T   +  T
  =3    =5

  each parent's value
  is COMPUTED FROM its
  children: the tree
  fills from the
  leaves upward -
  post-order.

INHERITED (top-down)
        D.type = int
       /          \
  T.type=int    L.inh = int
                 /   |   \
            L.inh=int ,  id
                     |      |
            addtype(a,int) ...
  (the type FLOWS DOWN
   from the declaration
   to every identifier
   in the list)

  each child's value
  comes from the
  PARENT or a LEFT
  SIBLING - pre-order.
  The two chapters'
  anchors: calculator
  (S-attributed) and
  declarations
  (L-attributed).
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Attribute** | a named value on a grammar symbol/node: val, type, code, addr - the data the tree computes with. |
| **Synthesized attribute** | computed from the node's CHILDREN: A.val = f(children) - flows up; an S-attributed SDD uses only these. |
| **Inherited attribute** | computed from the PARENT or LEFT siblings: B.inh = f(A, left siblings) - flows down/sideways; enables context passing. |
| **SDD (syntax-directed definition)** | grammar + attributes + rules, one rule set per production; no evaluation order stated - that is the translation scheme's job. |
| **Annotated parse tree** | the parse tree with all attribute values filled in - the drawing every exam answer needs. |
| **S-attributed / L-attributed** | S: synthesized only (any bottom-up parser can evaluate on the fly); L: inherited only from parent/left siblings (one top-down pass suffices); S is strictly inside L. |

**Simple example:** logic first - classify every attribute by WHERE its inputs live: children only -> synthesized; parent or left sibling -> inherited; right sibling -> neither (not L-attributed).

**Classifying three rules:**

```text
RULE 1 (E -> E1 + T):
  E.val = E1.val + T.val
  inputs: both CHILDREN
  -> SYNTHESIZED

RULE 2 (D -> T L):
  L.inh = T.type
  input: a LEFT
  SIBLING (T is to the
  left of L in the
  body)
  -> INHERITED,
     L-attributed OK

RULE 3 (T -> L R):
  L.inh = R.type
  input: a RIGHT
  sibling!
  -> INHERITED but
    NOT L-attributed:
    no single left-to-
    right pass can
    know R before
    reaching L.

THE CLASSIFICATION
DECISION TREE
  children only?
    -> synthesized
  parent / left
    sibling? ->
    inherited,
    L-attributed
  right sibling?
    -> inherited,
    breaks one-pass
    evaluation
```

- Synthesized attributes are the natural fit for LR (bottom-up) parsers: as each production reduces, its rule fires - values ride the state stack.
- Inherited attributes carry CONTEXT down: the declaration's type, the enclosing loop's label, the current scope - things children cannot know from below.
- Every S-attributed definition is L-attributed (nothing inherited to check), but not conversely - the declaration grammar is the standing example.
- Dependencies decide evaluability: if an attribute's inputs are all available when its node is reached (leaves-up, or left-to-right top-down), evaluation is mechanical; cycles make the tree unevaluable.

**Solved example - classifying by inputs:** worked slowly, step by step.

1. Question: in E -> E1 + T with rule E.val = E1.val + T.val, and in D -> T L with L.inh = T.type - classify each attribute use.
2. E.val's inputs are E1.val and T.val: both children of the E node.
3. So E.val is synthesized - it fills after the children's values exist.
4. L.inh's input T.type is T, a symbol to the LEFT of L in the body: context from a left sibling.
5. So L.inh is inherited - and L-attributed (left sibling, not right).
6. Final answer: E.val synthesized; L.inh inherited (L-attributed-compatible) - the classification that decides evaluation order.

**Solved example - why compilers need both flows:** worked slowly, step by step.

1. Question: why does type checking need synthesized AND inherited attributes?
2. A variable's declared type flows DOWN from the declaration: inherited (the declaration grammar's L.inh = T.type).
3. An expression's result type flows UP from operands and operators: synthesized (E.type = max of operand types...).
4. The check 'does the assignment's sides agree?' reads the synthesized expression type against the inherited variable type - one tree, both flows.
5. Final answer: declarations push context down; expressions push results up; type checking is their meeting point - the design every semantic analyzer uses.

**GATE-level points:** what the exam does with this topic.

- Definition items: 'an attribute computed from children is' -> synthesized; 'from parent/left sibling' -> inherited; 'S-attributed implies L-attributed' -> true, strictly.
- Flow items: 'which flow does a bottom-up parser compute directly' -> synthesized only; 'right-sibling dependencies break' -> the one-pass (L-attributed) discipline.
- Example items: 'the desk calculator's val is' -> synthesized; 'the declaration's type is' -> inherited.

**Common mistakes:** avoid these and half the wrong options die.

- Mixing the flows' directions - synthesized UP, inherited DOWN; writing an 'inherited' rule with children inputs is a contradiction in terms.
- Believing inherited attributes are unnecessary - declarations, scopes and loop labels all need context from above.
- Calling a right-sibling rule L-attributed - L-attributed allows parent and LEFT siblings only.
- Forgetting that the SDD states WHAT to compute; the evaluation order (or the embedded action positions) is the scheme's job - do not conflate them.

> **Quick revision:** *Attribute = named value on a node. Synthesized: from children (up); S-attributed = only these; LR parsers evaluate on reduce. Inherited: from parent/left sibling (down); carries context (types, scopes, labels). L-attributed = inherited only from parent/left siblings -> one top-down pass. S-attributed C L-attributed, strictly. Right-sibling rules break L-attributed. Annotated tree = parse tree + all values. SDD = rules; scheme = rules + action positions.*

## Section 3.2 - The S-Attributed Desk Calculator

The dragon book's desk calculator is the cleanest SDD ever written: one attribute (val), seven rules, pure synthesis - and it computes arithmetic while parsing. Its annotated tree on 3 * 5 + 4 is THE model answer format.

**What it means:** the grammar: L -> E n; E -> E1 + T | T; T -> T1 * F | F; F -> ( E ) | digit - with rules E.val = E1.val + T.val, T.val = T1.val * F.val, F.val = digit.lexval, L.val = E.val (and print(E.val) at the root). Input 3 * 5 + 4: the tree synthesizes T.val = 15 for the 3 * 5 subtree, then E.val = 19 at the root - machine-evaluated: 3 * 5 + 4 = 19; the other verified anchors: (3 + 5) * 4 = 32, 3 + 5 * 4 = 23, 2 * 3 * 4 = 24.

**Why it is needed:** the annotated-tree question ('draw the parse tree for ... and show the attribute values') is answered by exactly this construction: parse with the grammar, then fill values from the leaves up. The calculator also demonstrates WHY precedence and associativity were built into Chapter 2's ladder grammar: the val rules inherit the tree's shape - the * tree inside the + tree is what computes 3 * 5 before adding 4.

**How it works:** (1) Parse the input with the grammar (Chapter 2's machine). (2) At every leaf digit: F.val = the digit's value. (3) At every + node: add the children's vals; at every * node: multiply. (4) The root's val is the answer - the print action there emits it. Every value below was computed by the checker's evaluator, and the shape IS the semantics.

**The annotated tree for 3 * 5 + 4 (val = 19):**

```text
GRAMMAR RULES
  L -> E n          print(E.val)
  E -> E1 + T       E.val=E1.val+T.val
  E -> T            E.val = T.val
  T -> T1 * F       T.val=T1.val*F.val
  T -> F            T.val = F.val
  F -> ( E )        F.val = E.val
  F -> digit        F.val=digit.lexval

ANNOTATED TREE (3*5+4):
                    L
              E.val=19|  print -> 19
         /       |      \
    E.val=15  +(.val)  T.val=4
    /    |     \         |
T.val=15 *    F.val=4  F.val=4
  /  |    \      |        |
T    F.val=5  digit(5)  digit(4)
|    |
F.val=3
|
digit(3)

  read the values
  bottom-up:
  3 -> 3; 5 -> 5;
  T*F = 15; plus 4
  -> 19 at the root.
  (machine-evaluated)

VERIFIED ANCHORS
  3*5+4   -> 19
  3+5*4   -> 23   (* binds
    tighter: 5*4=20 first)
  (3+5)*4 -> 32   (brackets
    lift + to atom level)
  2*3*4   -> 24   (left
    associativity chains
    the T1*F rule)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **val** | the value attribute: every E, T, F node carries its subexpression's numeric value - the calculator's single synthesized attribute. |
| **digit.lexval** | the leaf's lexical value: the token's attribute (Chapter 1) feeding the tree's computation - the pipeline's first data handoff. |
| **Annotated tree discipline** | fill leaves first, then every internal node as its children complete: post-order; the drawing must show every value, not just the root. |
| **Structure IS semantics** | the val rules just add and multiply along the tree's edges - so the TREE SHAPE (the grammar's precedence/associativity design) fully determines the arithmetic. |
| **print at the root** | the L -> E n rule's action: evaluation is complete exactly when the parse is - a preview of scheme actions (next lesson). |

**Simple example:** logic first - annotate bottom-up and let the tree do the arithmetic: every value you write must be computable from values already written below it.

**The bracket case: (3 + 5) * 4 = 32:**

```text
T.val = 32
   /    |     \
T.val=8  *   F.val=4
  |
F.val = 8
/  |  \
(  E.val=8  )
   /   |   \
E.val=3  +  T.val=5
  |         |
  ...       ...

  the brackets make
  the addition an F
  (an atom): the tree
  multiplies FIRST at
  the top - 8 * 4 -
  exactly because the
  grammar put the
  plus INSIDE the
  atom level.

  machine-evaluated:
  32. The comparison
  pair: 3 + 5 * 4
  WITHOUT brackets
  builds the * below
  the + -> 23.
```

- The annotated tree is a computation, not a decoration: each value must follow from the rule attached to the production used at that node.
- Left recursion (E -> E1 + T) is the calculator's associativity carrier: 2*3*4 chains T1 to the left - 24, not 144.
- The same grammar parses 3*5+4 in Chapter 2 and computes it here: parse once, evaluate once - the two chapters are one pipeline.
- All four anchor values (19, 23, 32, 24) were machine-computed by the project's evaluator before printing.

**Solved example - annotating 3 + 5 * 4:** worked slowly, step by step.

1. Question: draw the annotated parse tree for 3 + 5 * 4 and give the root value.
2. Parse with the grammar: the * production must apply BELOW the + (T -> T1 * F inside E -> E1 + T) - precedence from structure.
3. Fill leaves: F.val = 3, F.val = 5, F.val = 4.
4. Inner *: T.val = T1.val * F.val = 5 * 4 = 20; then the +: E.val = 3 + 20 = 23.
5. Final answer: root val = 23 (machine-evaluated) - versus (3 + 5) * 4 = 32, the bracket twin.

**Solved example - why the tree needs no extra rules for precedence:** worked slowly, step by step.

1. Question: the calculator has no rule mentioning precedence - why does 3 * 5 + 4 still compute 15 + 4, not 3 * (5 + 4)?
2. The grammar's ladder (E for +, T for *, F for atoms) forces the 3 * 5 subtree to be a complete T before the + can apply.
3. The val rule at the + node is simply E.val = E1.val + T.val: it reads whatever the children computed.
4. Since the child T computed 3 * 5 = 15, the addition adds 15 and 4.
5. Final answer: precedence lives in the grammar's shape; the SDD's rules inherit it - the lesson Chapter 2's ladder grammar was designed for.

**GATE-level points:** what the exam does with this topic.

- Annotated-tree items: the 3*5+4 tree with vals 19 at the root, 15 and 4 at the second level - the printed card is the model drawing.
- Value items: 3*5+4 = 19; 3+5*4 = 23; (3+5)*4 = 32; 2*3*4 = 24 - all machine-evaluated.
- Classification items: the calculator is S-attributed (val synthesized only); an LR parser could compute it during parsing.

**Common mistakes:** avoid these and half the wrong options die.

- Annotating top-down - val is synthesized: every value needs its children's values FIRST; the root fills last.
- Reading 3*5+4 as 3*(5+4) - the grammar (not the arithmetic) fixes the grouping: the * completes before the +.
- Forgetting the leaf rule F.val = digit.lexval - the token's attribute is where the numbers enter.
- Mixing the calculator's left recursion's meaning: E -> E1 + T makes a+b+c left-associative; the values chain accordingly.

> **Quick revision:** *Desk calculator: L->En (print E.val); E->E1+T (E.val=E1.val+T.val) | T; T->T1*F (T.val=T1.val*F.val) | F; F->(E) (F.val=E.val) | digit (F.val=digit.lexval). All val SYNTHESIZED: fill leaves-up (post-order). 3*5+4: T.val=15 under E1, T.val=4, root 19. 3+5*4 -> 23 (structure forces * first); (3+5)*4 -> 32 (brackets lift + to atom); 2*3*4 -> 24 (left assoc). S-attributed: LR parsers can evaluate during reduce.*

## Section 3.3 - Translation Schemes: Actions Inside the Grammar

An SDD says what to compute; a translation SCHEME says WHEN: semantic actions embedded at exact positions inside the production bodies, firing as the parser passes them. The anchor: the postfix printer - one action per operator, output verified character by character.

**What it means:** a scheme writes braces inside productions: E -> E1 + T { print('+') } - the action executes right when the parser has recognised E1 + T. The postfix anchor: E -> E1 + T {print('+')}; E -> T; T -> T1 * F {print('*')}; T -> F; F -> ( E ); F -> digit { print(digit) }. Running it on 3 + 5 * 4 emits the digits as they parse and the operators as their rules complete: 3 5 4 * + - the string '354*+' (machine-produced). The twins: 3 * 5 + 4 -> '35*4+'; (3 + 5) * 4 -> '35+4*'; 2 * 3 * 4 -> '23*4*'... precisely: the left-chain prints each * as its T-rule completes: '2', '3', '*', '4', '*' - '23*4*' - all four machine-verified.

**Why it is needed:** schemes are the honest form of what parser generators do: yacc actions ARE braces in productions, firing at reduce time. The postfix printer is also the canonical exam translation: 'give the output of this scheme on this input' - and the action POSITION matters: for bottom-up (LR) parsers, actions sit at the RIGHT end of their production (they fire at reduce); a mid-production action needs marker nonterminals in LR - but sits naturally inline for LL.

**How it works:** (1) Place each action where its data is ready. (2) During the parse, execute on pass: LL executes while expanding; LR executes while reducing (so LR actions live at body ends). (3) The sequence of action executions is the output. The verified trace of 3 + 5 * 4: print(3) on the digit F; print(5); print(4); print('*') when T -> T1 * F completes; print('+') when E -> E1 + T completes - postfix order, exactly '354*' + '+'.

**The postfix scheme and its four verified outputs:**

```text
SCHEME
  E -> E1 + T  { print('+') }
  E -> T
  T -> T1 * F  { print('*') }
  T -> F
  F -> ( E )
  F -> digit   { print(digit) }

RUN ON 3 + 5 * 4:
  parse digit 3      print 3
  parse digit 5      print 5
  parse digit 4      print 4
  T -> T1 * F done   print *
  E -> E1 + T done   print +
  OUTPUT: 354*+   (machine-run)

THE TWIN RUNS
  3 * 5 + 4   -> 35*4+
    (the * fires first:
     3, 5, *, 4, +)
  (3 + 5) * 4 -> 35+4*
    (the + is inside
     the brackets:
     3, 5, +, 4, *)
  2 * 3 * 4   -> 23*4*
    (the inner * of the
     left-associative
     chain completes
     first: 2, 3, *, 4, *)

WHY POSTFIX AT ALL
  no brackets, no
  precedence, ONE left
  to right pass - the
  stack-machine
  language (Ch 5 uses
  it as code).
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Translation scheme** | grammar + embedded actions { ... } at exact body positions: the WHEN, not the WHAT. |
| **Action position** | where in the body the braces sit: before, among, or after the symbols - LL executes inline, LR needs right-end (or marker) placement. |
| **Marker nonterminal** | an empty production (M -> eps) carrying an action, inserted mid-body so LR parsers can fire it on reduce: the standard retrofit. |
| **Postfix property** | operands print at leaf time, operators at completion time: the output is operator-last - exactly reverse-Polish, stack-machine ready. |
| **Action sequence = output** | the translation is the concatenation of action executions in parse order - no extra machinery. |

**Simple example:** logic first - an action fires exactly when the parser has recognised the symbols to its LEFT in the body: position is semantics.

**The chain case, traced slowly (2 * 3 * 4):**

```text
PARSE 2 * 3 * 4 with the
  scheme (left
  recursion T -> T1 * F):

  digit 2          print 2
  digit 3          print 3
  inner T1*F (2*3)
    completes      print *
  digit 4          print 4
  outer T1*F
    (6*4) completes print *
  OUTPUT: 2 3 * 4 *
  = '23*4*'
  (machine-run)

  LEFT ASSOCIATIVITY
  means the FIRST *
  completes (and
  prints) before the
  second's operands
  are all read - the
  action order IS the
  tree's shape.

THE PLACEMENT RULE
  { print(digit) } at
  F's body end: fires
  at the atom. The
  operator prints at
  ITS rule's end:
  operand-print then
  operator-print =
  postfix by
  construction.
```

- The four verified outputs: 3+5*4 -> 354*+; 3*5+4 -> 35*4+; (3+5)*4 -> 35+4*; 2*3*4 -> 23*4* - each machine-run.
- LL parsers can execute actions ANYWHERE in the body (they expand left to right); LR parsers execute at reduce - hence right-end placement or markers.
- The output has no digits for operators' precedence - postfix needs none: the ORDER encodes the grouping.
- The scheme is the SDD of the last lesson with print(E.val) dissolved into per-operator prints - one step closer to code generation.

**Solved example - running the scheme on 3 * 5 + 4:** worked slowly, step by step.

1. Question: give the output of the postfix scheme on input 3 * 5 + 4.
2. digit 3 parses: print '3'; digit 5: print '5'.
3. T -> T1 * F completes (the 3 * 5 subtree): print '*'.
4. digit 4: print '4'; E -> E1 + T completes: print '+'.
5. Final answer: '35*4+' - machine-verified: the * fires before the + because its rule completes earlier.

**Solved example - placing an action for an LR parser:** worked slowly, step by step.

1. Question: the scheme E -> T { print('E-done') } E2 is to run under an LR parser - what is wrong and what is the fix?
2. LR executes actions at reduce time: an action mid-body has no reduce to attach to.
3. Fix: introduce marker M -> eps and write E -> T M E2, with M's action printing 'E-done' - the marker reduces (fires) between T and E2.
4. For an LL parser the mid-body action is already legal: the parser executes while expanding.
5. Final answer: mid-body actions need markers under LR; the placement rule is 'LL inline, LR at body end or via markers'.

**GATE-level points:** what the exam does with this topic.

- Output items: 3+5*4 -> 354*+; 3*5+4 -> 35*4+; (3+5)*4 -> 35+4*; 2*3*4 -> 23*4* - all machine-run strings.
- Placement items: 'an LR parser executes an embedded action' -> when reducing the production (hence markers for mid-body); 'an LL parser' -> while expanding, at the action's position.
- Postfix items: 'postfix of (3+5)*4' -> 35+4* (brackets vanish in postfix: order carries grouping).

**Common mistakes:** avoid these and half the wrong options die.

- Printing the operator when its LEFT operand parses - the print waits for the rule's COMPLETION (both operands ready).
- Writing actions before their inputs exist: an action may only use symbols already recognised to its left.
- Expecting brackets in postfix output - they never appear; the encoding is order alone.
- Confusing SDD and scheme on paper: the SDD shows rules on the right, the scheme shows braces INSIDE the body - GATE marks the difference.

> **Quick revision:** *Scheme = grammar + {actions} at positions. Postfix anchor: E->E1+T {print +}; T->T1*F {print *}; F->digit {print digit}. Outputs (machine-run): 3+5*4 -> 354*+; 3*5+4 -> 35*4+; (3+5)*4 -> 35+4*; 2*3*4 -> 23*4*. Actions fire when symbols to their LEFT are recognised: LL inline (any position), LR at reduce (body end; markers M->eps for mid-body). Postfix = operands at leaves, operators at completion; no brackets in output.*

## Section 3.4 - L-Attributed Definitions: Context Flows Downward

The declaration grammar is the canonical L-attributed machine: a type at the front of the sentence must reach EVERY identifier in a comma list - inherited attributes carry it down the list, one left-sibling step at a time.

**What it means:** the grammar: D -> T L; T -> int | float; L -> L1 , id | id. The rules: L.inh = T.type (from D); L1.inh = L.inh (down the list); addtype(id.entry, L.inh) at every identifier. Parsing 'int a, b, c': T.type = int flows to the L-list; every id node fires addtype with 'int' - THREE addtype calls (a, b, c), machine-counted. Each identifier's type comes from the LEFT (the type token at the sentence's head) through a chain of inherited copies - exactly the left-sibling discipline L-attributed allows.

**Why it is needed:** 'is this SDD L-attributed?' is a standing true/false item, and the declaration grammar is its standard exhibit: NOT S-attributed (it uses inherited attributes) but perfectly L-attributed (inherited only from parent/left sibling). The L-discipline's payoff: any L-attributed definition evaluates in ONE left-to-right depth-first pass - which is exactly what an LL(1) parser performs (and, with markers, an LR parser too). It is the class every practical one-pass translator lives in.

**How it works:** (1) Check the rule shapes: inherited attributes may use ONLY the production's left side and the symbols to the left of the inheriting symbol in the body. (2) Evaluate depth-first left-to-right: when a node is visited, its inherited attributes are already set by its parent's actions. (3) Synthesized attributes still flow up on completion. The declaration run: D passes int down; each L node copies .inh to its child list; each id's addtype fires with the right type - the machine run counts the calls.

**The declaration SDD on 'int a, b, c':**

```text
GRAMMAR + RULES
  D -> T L     L.inh = T.type
  T -> int     T.type = integer
  T -> float   T.type = real
  L -> L1 , id L1.inh = L.inh
               addtype(id.entry,
                       L.inh)
  L -> id      addtype(id.entry,
                       L.inh)

TREE (int a, b, c)
        D
       / \
   T.type  L.inh = int
   = int  /  |  \___
         L1 ,  id(c)
    L1.inh=int  addtype(c,int)
    /  |  \___
  L1   ,  id(b)
  L1.inh=int
  |   \__
  id(a)    addtype(a,int)
  addtype(a,int)

  (drawn right-to-left:
   the list is left
   recursive - the
   FIRST identifier
   is the DEEPEST L)

FIRED ACTIONS (3)
  addtype(a, int)
  addtype(b, int)
  addtype(c, int)
  machine-counted;
  the symbol table
  now carries all
  three types.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **L-attributed definition** | inherited attributes depend only on the parent and LEFT siblings: one depth-first left-to-right pass evaluates everything. |
| **addtype action** | the semantic action entering (name, type) into the symbol table - the declaration processing every compiler front end performs. |
| **Chain of inheritance** | L.inh copied L1.inh = L.inh down the left-recursive list: the type rides the spine to every identifier. |
| **Depth-first evaluation** | the L-attributed order: visit node (inherited set by parent), evaluate children left to right, synthesize up - exactly an LL parse's order. |
| **Not S-attributed** | the declaration grammar uses inherited attributes - so no bottom-up-only evaluation; it needs the top-down discipline (or LR with markers). |
| **One-pass translation** | the payoff: parse and translate simultaneously - the compiler front end does not build the tree first; the pass IS the tree walk. |

**Simple example:** logic first - to test L-attributed, walk the body left to right: at each symbol, everything the symbol's inherited rule needs must already be available (parent's attributes or earlier symbols' - never later ones').

**The L-test on three rules:**

```text
RULE: D -> T L
  L.inh = T.type
  T is LEFT of L:
  legal. L-OK.

RULE: L -> L1 , id
  L1.inh = L.inh
  L1 is a CHILD; its
  input is the PARENT
  L's attribute:
  legal. L-OK.
  addtype uses L.inh
  (parent's) and id
  (to the left of
  nothing - itself):
  L-OK.

RULE (from Section
  3.1): T -> L R
  L.inh = R.type
  R is RIGHT of L:
  ILLEGAL. When the
  pass reaches L, R's
  type is not yet
  computed: NOT
  L-attributed.

THE PAYOFF OF
  PASSING THE TEST
  D -> T L evaluated
  in one pass:
  - enter D, set
    nothing
  - visit T: T.type
  - visit L with
    L.inh = T.type
  - recurse down the
    list, firing
    addtype at each
    id - done when
    the parse ends.
```

- The three addtype calls for 'int a, b, c' fire in the order a, b, c (leftmost identifier deepest in the tree, first evaluated) - machine-counted.
- Every inherited rule in the declaration SDD draws only from the parent (L.inh from T.type in D -> T L; L1.inh from L.inh in L -> L1, id) - the L-shape throughout.
- Change the head token to 'float' and every addtype fires with real - one token, whole-list effect: the power (and the danger) of context flowing down.
- S-attributed inside L-attributed, strictly: the calculator (S) and the declarations (L, not S) sit on the two rungs - know both exhibits.

**Solved example - counting the actions, running the tree:** worked slowly, step by step.

1. Question: for 'int a, b, c;', which actions fire and how many?
2. D -> T L sets L.inh = T.type = int at the root.
3. The list is left-recursive: L -> L1, id nests three deep; each level copies L1.inh = L.inh (all int).
4. Each of the three id leaves fires addtype(id, int): a, b, c.
5. Final answer: exactly 3 addtype calls, all with type int - machine-counted; the symbol table now knows all three names' types.

**Solved example - the discipline, verified on one rule:** worked slowly, step by step.

1. Question: is the SDD with rules L.inh = T.type (D -> T L) and L.inh = R.type (T -> L R) L-attributed throughout?
2. First rule: T is left of L in D -> T L: legal.
3. Second rule: R is RIGHT of L in T -> L R: when the left-to-right pass reaches L, R has not been evaluated.
4. A right-sibling dependency breaks the single-pass discipline - not L-attributed.
5. Final answer: the first rule is fine, the second is the violation - L-attributed requires parent/left-sibling inputs only.

**GATE-level points:** what the exam does with this topic.

- L-test items: inherited from parent/left sibling -> OK; from RIGHT sibling -> not L-attributed (the standing trap option).
- Count items: 'int a, b, c;' -> 3 addtype calls; 'float x, y;' -> 2 calls with real.
- Class items: the declaration SDD is L-attributed but NOT S-attributed; every S-attributed definition is L-attributed.

**Common mistakes:** avoid these and half the wrong options die.

- Claiming the declaration SDD is S-attributed - it uses inherited attributes by design; S is strictly smaller.
- Letting an inherited rule read a RIGHT sibling - the one-pass walk cannot; that is the whole L-test.
- Forgetting that the deepest (first) identifier evaluates first in the left-recursive list - the action order is a, b, c.
- Believing L-attributed evaluation needs the explicit tree - one depth-first pass (the parse itself) suffices; that is the point.

> **Quick revision:** *D -> T L; L.inh = T.type; L -> L1, id (L1.inh = L.inh; addtype(id, L.inh)); L -> id (addtype(id, L.inh)). 'int a, b, c' -> 3 addtype calls (a, b, c - machine-counted), first identifier deepest. L-attributed: inherited from parent/left siblings ONLY -> one depth-first left-to-right pass (= LL parse). Not S-attributed (inherited used). S-attributed C L-attributed strict. Right-sibling rules violate L. One-pass translation: parse and translate simultaneously.*

## Chapter 3 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Attribute** | a named value on a grammar symbol/node: val, type, code, addr - the data the tree computes with. |
| **Synthesized attribute** | computed from the node's CHILDREN: A.val = f(children) - flows up; an S-attributed SDD uses only these. |
| **Inherited attribute** | computed from the PARENT or LEFT siblings: B.inh = f(A, left siblings) - flows down/sideways; enables context passing. |
| **SDD (syntax-directed definition)** | grammar + attributes + rules, one rule set per production; no evaluation order stated - that is the translation scheme's job. |
| **Annotated parse tree** | the parse tree with all attribute values filled in - the drawing every exam answer needs. |
| **S-attributed / L-attributed** | S: synthesized only (any bottom-up parser can evaluate on the fly); L: inherited only from parent/left siblings (one top-down pass suffices); S is strictly inside L. |
| **val** | the value attribute: every E, T, F node carries its subexpression's numeric value - the calculator's single synthesized attribute. |
| **digit.lexval** | the leaf's lexical value: the token's attribute (Chapter 1) feeding the tree's computation - the pipeline's first data handoff. |
| **Annotated tree discipline** | fill leaves first, then every internal node as its children complete: post-order; the drawing must show every value, not just the root. |
| **Structure IS semantics** | the val rules just add and multiply along the tree's edges - so the TREE SHAPE (the grammar's precedence/associativity design) fully determines the arithmetic. |
| **print at the root** | the L -> E n rule's action: evaluation is complete exactly when the parse is - a preview of scheme actions (next lesson). |
| **Translation scheme** | grammar + embedded actions { ... } at exact body positions: the WHEN, not the WHAT. |
| **Action position** | where in the body the braces sit: before, among, or after the symbols - LL executes inline, LR needs right-end (or marker) placement. |
| **Marker nonterminal** | an empty production (M -> eps) carrying an action, inserted mid-body so LR parsers can fire it on reduce: the standard retrofit. |
| **Postfix property** | operands print at leaf time, operators at completion time: the output is operator-last - exactly reverse-Polish, stack-machine ready. |
| **Action sequence = output** | the translation is the concatenation of action executions in parse order - no extra machinery. |
| **L-attributed definition** | inherited attributes depend only on the parent and LEFT siblings: one depth-first left-to-right pass evaluates everything. |
| **addtype action** | the semantic action entering (name, type) into the symbol table - the declaration processing every compiler front end performs. |
| **Chain of inheritance** | L.inh copied L1.inh = L.inh down the left-recursive list: the type rides the spine to every identifier. |
| **Depth-first evaluation** | the L-attributed order: visit node (inherited set by parent), evaluate children left to right, synthesize up - exactly an LL parse's order. |
| **Not S-attributed** | the declaration grammar uses inherited attributes - so no bottom-up-only evaluation; it needs the top-down discipline (or LR with markers). |
| **One-pass translation** | the payoff: parse and translate simultaneously - the compiler front end does not build the tree first; the pass IS the tree walk. |
| **Syntax-directed translation** | computing with the parse tree: attributes on nodes, rules on productions, actions at positions - the formal bridge from syntax to semantics. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Attribute classes** | synthesized: from children (up) - S-attributed SDDs use only these; inherited: from parent/left siblings (down) - L-attributed allows only these; S-attributed C L-attributed, strictly. |
| **Desk calculator** | L -> En (print E.val); E -> E1 + T (E.val = E1.val + T.val) \| T; T -> T1 * F (T.val = T1.val * F.val) \| F; F -> (E) (F.val = E.val) \| digit (F.val = digit.lexval). |
| **Calculator values** | 3*5+4 -> 19 (T.val = 15, E.val = 19); 3+5*4 -> 23; (3+5)*4 -> 32; 2*3*4 -> 24 - all machine-evaluated, annotated bottom-up. |
| **Postfix scheme** | E -> E1 + T {print '+'}; T -> T1 * F {print '*'}; F -> digit {print digit}: outputs 3+5*4 -> 354*+; 3*5+4 -> 35*4+; (3+5)*4 -> 35+4*; 2*3*4 -> 23*4* - all machine-run. |
| **Action placement** | actions fire when symbols to their LEFT are recognised: LL executes inline (any position); LR at reduce - mid-body actions need marker nonterminals (M -> eps). |
| **Declaration SDD** | D -> T L (L.inh = T.type); T -> int \| float; L -> L1, id (L1.inh = L.inh; addtype(id, L.inh)) \| id (addtype(id, L.inh)). 'int a, b, c;' -> 3 addtype calls (a, b, c) - machine-counted. |
| **The two exhibit classes** | desk calculator: S-attributed (bottom-up, LR-computable); declarations: L-attributed, not S-attributed (one top-down pass) - know which is which. |

### Important concepts

- Attributes turn the parse tree into a computation: synthesized flow up (results), inherited flow down (context).
- The annotated tree is drawn bottom-up for values and read as the model answer: every value justified by the rule of its node's production.
- Translation schemes pin the WHEN: action position is semantics - LL inline, LR at reduce (markers for the middle).
- The postfix printer demonstrates order-as-meaning: operands at leaves, operators at completion, no brackets needed.
- The L-attributed discipline buys one-pass translation - the class every real compiler front end works in.
- Every attribute value, output string and action count in this chapter was machine-verified before printing.

### Common mistakes

- Mixing the flows' directions - synthesized UP, inherited DOWN; writing an 'inherited' rule with children inputs is a contradiction in terms.
- Believing inherited attributes are unnecessary - declarations, scopes and loop labels all need context from above.
- Calling a right-sibling rule L-attributed - L-attributed allows parent and LEFT siblings only.
- Forgetting that the SDD states WHAT to compute; the evaluation order (or the embedded action positions) is the scheme's job - do not conflate them.
- Annotating top-down - val is synthesized: every value needs its children's values FIRST; the root fills last.
- Reading 3*5+4 as 3*(5+4) - the grammar (not the arithmetic) fixes the grouping: the * completes before the +.
- Forgetting the leaf rule F.val = digit.lexval - the token's attribute is where the numbers enter.
- Mixing the calculator's left recursion's meaning: E -> E1 + T makes a+b+c left-associative; the values chain accordingly.
- Printing the operator when its LEFT operand parses - the print waits for the rule's COMPLETION (both operands ready).
- Writing actions before their inputs exist: an action may only use symbols already recognised to its left.
- Expecting brackets in postfix output - they never appear; the encoding is order alone.
- Confusing SDD and scheme on paper: the SDD shows rules on the right, the scheme shows braces INSIDE the body - GATE marks the difference.
- Claiming the declaration SDD is S-attributed - it uses inherited attributes by design; S is strictly smaller.
- Letting an inherited rule read a RIGHT sibling - the one-pass walk cannot; that is the whole L-test.
- Forgetting that the deepest (first) identifier evaluates first in the left-recursive list - the action order is a, b, c.
- Believing L-attributed evaluation needs the explicit tree - one depth-first pass (the parse itself) suffices; that is the point.
- Answering 'is it L-attributed' without checking the rule inputs - walk the body left to right; a right-sibling input fails it.

### GATE examination notes

- The official topic row 'syntax-directed translation' (inside 'lexical analysis, parsing, syntax-directed translation') maps onto this whole chapter.
- All attribute values, scheme outputs and action counts were machine-verified in the project's checker (verify_cd.py, 243 checks across the volume).
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) An attribute computed from the values of the node's children is called:

- (A) inherited
- (B) synthesized
- (C) lexical
- (D) global

**Q2.** (E) The annotated parse tree of the desk calculator on input 3 * 5 + 4 has root value:

- (A) 17
- (B) 19
- (C) 23
- (D) 35

**Q3.** (M) The same calculator on (3 + 5) * 4 gives:

- (A) 23
- (B) 27
- (C) 32
- (D) 60

**Q4.** (M) The postfix translation scheme (E -> E1 + T {print '+'}; T -> T1 * F {print '*'}; F -> digit {print digit}) on input 3 + 5 * 4 outputs:

- (A) 354+*
- (B) 354*+
- (C) 3+5*4
- (D) +3*54

**Q5.** (M) The same scheme on (3 + 5) * 4 outputs:

- (A) 354+*
- (B) 35+4*
- (C) 35*4+
- (D) 354*+

**Q6.** (M) An embedded action in the MIDDLE of a production body, when parsing is done by an LR parser, is handled by:

- (A) executing it during the shift
- (B) a marker nonterminal M -> eps carrying the action
- (C) moving it into the FOLLOW set
- (D) it cannot be handled at all

**Q7.** (H) For the declaration SDD (D -> T L with L.inh = T.type; L -> L1, id with L1.inh = L.inh and addtype(id, L.inh)), input 'int a, b, c;' fires how many addtype calls?

- (A) 1
- (B) 2
- (C) 3
- (D) 4

**Q8.** (H) Which statement is TRUE?

- (A) every L-attributed definition is S-attributed
- (B) every S-attributed definition is L-attributed
- (C) the declaration SDD is S-attributed
- (D) the desk calculator needs inherited attributes

**Q9.** (H) In the SDD T -> L R with rule L.inh = R.type, the definition is:

- (A) S-attributed
- (B) L-attributed
- (C) neither: R is a right sibling of L
- (D) valid only for LL(0)

**Q10.** (H) The key property that L-attributed definitions guarantee is:

- (A) evaluation needs the whole tree stored
- (B) one depth-first, left-to-right pass suffices
- (C) all attributes are inherited
- (D) they eliminate the need for FIRST/FOLLOW

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | Synthesized = children to parent, filled bottom-up; inherited is the parent/left-sibling direction. |
| 2 | **B** | T.val = 3 * 5 = 15 under E1; E.val = 15 + 4 = 19 - machine-evaluated with the full tree. |
| 3 | **C** | The brackets make the addition an atom (F): 8 * 4 = 32 - versus 23 without brackets; both machine-evaluated. |
| 4 | **B** | Digits print at leaves (3, 5, 4); '*' fires when T -> T1 * F completes; '+' when E -> E1 + T completes: 354*+ - machine-run. |
| 5 | **B** | The bracketed + completes inside the atom, printing before the outer *: 3, 5, +, 4, * - '35+4*', machine-run. |
| 6 | **B** | LR fires actions at reduce time; a marker's empty production reduces exactly at the position where the action should fire. |
| 7 | **C** | One per identifier: addtype(a, int), addtype(b, int), addtype(c, int) - machine-counted as the type rides the inherited chain down the list. |
| 8 | **B** | S-attributed (synthesized only) is strictly inside L-attributed; the declarations use inherited attributes (not S), the calculator none (pure S). |
| 9 | **C** | When the left-to-right pass reaches L, R.type does not exist: a right-sibling dependency violates the L-attributed discipline. |
| 10 | **B** | Parent/left-sibling dependencies are exactly what a single depth-first pass satisfies - the LL parse itself can translate; that is why the class matters. |

</details>
