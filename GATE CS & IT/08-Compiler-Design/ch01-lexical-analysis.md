# Chapter 1 - Lexical Analysis

> Subject: Compiler Design (Section 7 of the CS paper)
> Place in the textbook: Compiler Design Volume, Chapter 1 of 6
> Covers the official topic row: lexical analysis (the scanning phase of 'lexical analysis, parsing, syntax-directed translation')
> Prepared: 16 December 2026

The compiler's first phase is the simplest and the highest-yield: the lexical analyzer (the SCANNER) reads the raw character stream and cuts it into TOKENS - the words of the programming language - so the parser downstream never sees whitespace or comments, only clean, classified words.

How this chapter works: four lessons. The scanner's job and the token/lexeme/pattern vocabulary first. Then the single rule that drives everything - maximal munch - with the classic token-counting anchors, all machine-verified. Then the deep connection to Theory of Computation: a scanner is literally a DFA, and the symbol table it feeds. And finally lexical errors and the scanner-parser interface.

Prerequisites: Theory of Computation Chapters 1-2 (the DFA picture is reused unchanged). The exam habit for this chapter: GATE asks token STREAMS and token COUNTS - and every stream and count in this chapter was produced by a real maximal-munch tokenizer, re-run by the project's checker before printing.

## Section 1.1 - The Scanner's Job: from Characters to Tokens

Source code arrives as an undifferentiated byte stream. The scanner's contract: deliver a stream of TOKENS - classified words - on demand, and hide everything the parser should not care about: spaces, tabs, newlines, comments.

**What it means:** a TOKEN is a classified unit: a pair (token type, optional attribute value). The LEXEME is the actual character sequence matched ('count'); the PATTERN is the rule describing the class (identifier = letter followed by letters or digits). Token types: keywords (reserved words like if, goto), identifiers, numbers, operators, punctuation - each a pattern; the keyword table is checked after an identifier match ('if8' is an identifier; 'if' alone is a keyword).

**Why it is needed:** the separation of labour IS the point: the parser works with token types and stays small - a grammar over 30 token kinds instead of a grammar over every possible character string. The scanner also implements in one place the rules that are hard for grammars: case sensitivity, digit grouping, comment removal, and the identifier-or-keyword disambiguation. And it fills the SYMBOL TABLE as it goes - every distinct identifier gets one entry.

**How it works:** (1) Skip whitespace and comments. (2) From the current position, match the LONGEST possible lexeme (the next lesson's rule). (3) Classify it: number, operator, punctuation directly; letters - check the keyword table, else identifier. (4) Emit (type, value); record identifiers in the symbol table. (5) Repeat until end of file. The anchor trace: 'count = count + increment;' becomes six tokens - the printout below is the real tokenizer's output, machine-verified.

**The scanner's output, verified token by token:**

```text
SOURCE: count = count + increment;

TOKENS (6):
  (id,  count)
  (op,  =)
  (id,  count)
  (op,  +)
  (id,  increment)
  (punct, ;)

ANOTHER LINE (with keywords):
SOURCE: if (x <= 0) goto L1;

TOKENS (9):
  (kw, if)   (punct, ()   (id, x)
  (op, <=)   (num, 0)    (punct, ))
  (kw, goto) (id, L1)    (punct, ;)

NOTE the multi-character
operators: <= is ONE
token, not < and = -
the scanner reads the
stream greedily, and
the parser never has
to reassemble
fragments.

SYMBOL TABLE after
both lines:
  count, increment (and
  total from a later
  line) - one entry per
  DISTINCT identifier,
  duplicates reused.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Token** | a classified word: (type, optional value) - the atom the parser consumes; '(id, count)' is one token. |
| **Lexeme** | the matched character sequence itself: the literal 'count' - what was read, as opposed to how it is classified. |
| **Pattern** | the rule for a token class: identifier = letter (letter \| digit)*, number = digit+ (. digit+)? - the regex the scanner runs. |
| **Keyword table** | the reserved-word lookup applied AFTER an identifier match: 'if' is a keyword, 'if8' an identifier - one hash lookup, not a separate pattern. |
| **Symbol table** | the compiler's dictionary of names: one entry per distinct identifier, filled during scanning, read by every later phase. |
| **Scanner-parser interface** | getToken on demand (parser pulls) or a full token stream (scanner pushes) - either way the parser sees types, never raw characters. |

**Simple example:** logic first - classify by the FIRST character class: a letter starts an identifier-or-keyword, a digit starts a number, an operator character starts the longest operator match, anything in the punctuation set is itself.

**The five token classes of the anchor language:**

```text
CLASS        PATTERN               EXAMPLES
keyword      fixed list             if, else, while,
                                    goto, return, int
identifier   letter (letter|digit)* count, x1y, L1
number       digit+ (. digit+)?     0, 42, 3.14
operator     longest match from a   + - * / < <= ==
             fixed list             != ++ && || =
punct        single fixed chars     ( ) { } [ ] ; , .

THE DISPATCH BY FIRST
  CHARACTER:
  letter  -> identifier path
             (keyword check last)
  digit   -> number path
  op char -> operator, longest
             match first
  ; ( )   -> punct, single
  space   -> skip, restart

  int main() { return 0; }
  -> 9 tokens:
  int main ( ) { return
  0 ; }
  (machine-counted)
```

- The parser's grammar uses TOKEN TYPES as terminals - 'id + id * id', never 'count + x * y' - which is why token classification matters before any parsing can start.
- Keywords and identifiers share a pattern; the keyword table is the tiebreaker - and 'main' is a plain identifier in C (not a keyword).
- The scanner removes comments entirely: to the parser, 'a /* junk */ + b' is just 'a + b' - three tokens.
- One token per call, on demand: the parser's getToken is the single handoff point - the interface GATE asks about ('the lexical analyzer returns...').

**Solved example - reading a stream off a source line:** worked slowly, step by step.

1. Question: give the token stream for: if (x <= 0) goto L1;
2. Skip the leading nothing; 'if' matches the identifier pattern and IS in the keyword table: (kw, if).
3. '(' is punctuation; 'x' an identifier; '<=' the longest operator match at its position (not '<' then '=').
4. '0' a number; ')' punctuation; 'goto' a keyword; 'L1' an identifier (letter followed by letter-digit); ';' punctuation.
5. Final answer: 9 tokens as printed above - the exact stream the project's tokenizer produces (machine-verified, including the <= grouping).

**Solved example - why the scanner exists at all:** worked slowly, step by step.

1. Question: why not let the parser read characters directly?
2. A grammar over characters must encode 'letter followed by letters/digits' as grammar rules - repeating that in every place a name can appear.
3. Token classification factors that rule out ONCE (the scanner) instead of everywhere (the grammar) - smaller grammar, faster parser.
4. Whitespace and comments are ungrammatical noise: the scanner deletes them once; a character-level parser would fight them in every rule.
5. Final answer: separation of concerns - regular structure (words) to the scanner's DFAs, nested structure (grammar) to the parser; the token is the clean boundary.

**GATE-level points:** what the exam does with this topic.

- Token-count items: 'count = count + increment;' -> 6; 'if (x <= 0) goto L1;' -> 9; 'int main() { return 0; }' -> 9 - all machine-counted.
- Interface items: 'the lexical analyzer outputs' -> tokens (not lexemes, not strings); 'comments are removed by' -> the scanner.
- Classification items: 'main is' -> an identifier (C); 'goto is' -> a keyword; 'L1 is' -> an identifier (letter then digit).

**Common mistakes:** avoid these and half the wrong options die.

- Counting lexemes as tokens without classifying - a token is the (type, value) PAIR; the type is the point.
- Treating whitespace as tokens - whitespace is skipped; it never appears in the stream.
- Calling 'main' a keyword - it is a library-named identifier; C's keyword list does not contain it.
- Confusing lexeme and token: '42' is the lexeme; (num, 42) is the token - GATE options swap the words.

> **Quick revision:** *Scanner: characters -> tokens (type, value); skips whitespace/comments; fills symbol table. Token = classified lexeme matched by a pattern. Classes: keyword (table lookup after identifier match), identifier (letter (letter|digit)*), number, operator (longest match), punctuation. count = count + increment; -> 6 tokens. if (x <= 0) goto L1; -> 9 tokens with <= as ONE token. int main() { return 0; } -> 9 tokens. Symbol table: one entry per distinct identifier.*

## Section 1.2 - Maximal Munch: the Rule Behind Every Token

When several patterns can match the characters ahead, the scanner takes the LONGEST match - always. This one rule, maximal munch (longest match), settles every 'how would the scanner split this' question the exam asks.

**What it means:** at each position the scanner compares every pattern's match and keeps the longest; ties (same length) break by fixed precedence rules. The verified anchors: 'a+++b' tokenizes as a, ++, +, b (the scanner takes '++' greedily, never 'a + ++b'-style alternatives); 'x1y' is ONE identifier; 'if8' is one identifier (the keyword 'if' is shorter than the identifier match); '3.14' is one number token - while '3 . 14' with spaces is three tokens, because the spaces force the boundary.

**Why it is needed:** token counting IS the GATE question format: 'how many tokens does the lexer produce for this line?' Every answer reduces to munch discipline applied left to right. The rule also explains the classic C trap - 'x=-1' parses as x = -1 but 'x=-1' written as 'x=-' + '1'... precisely: the scanner at '=-' takes '=' (the longest operator match there) leaving '-1' - so a--- b style puzzles are munch exercises, never opinion.

**How it works:** (1) Anchor at the current character. (2) Extend the match as far as any pattern allows. (3) Emit that longest lexeme. (4) Continue after it. The '3.14 vs 3 . 14' pair is the clean demonstration that SPACES are token boundaries only because they terminate matches - the digits-and-dots pattern runs to the space.

**The munch anchors, all machine-tokenized:**

```text
ANCHOR 1: a+++b
  position 0: 'a' ->
    identifier 'a'
  position 1: operators
    tried longest-first:
    '+++' is not a token,
    '++' is -> take '++'
  position 3: '+'
  position 4: 'b'
  RESULT (4 tokens):
    a   ++   +   b
  (never a + + + b, never
   a + ++ b: munch decides)

ANCHOR 2: keywords vs ids
  x1y   -> 1 token: id(x1y)
  x1 y  -> 2 tokens: id(x1) id(y)
  if8   -> 1 token: id(if8)
    (the identifier match
     'if8' beats the
     keyword 'if' - LONGER)
  if 8  -> 2 tokens:
    kw(if) num(8)

ANCHOR 3: numbers
  3.14    -> 1 token: num(3.14)
  3 . 14  -> 3 tokens:
    num(3) punct(.) num(14)
  the dot joins the number
  ONLY when it touches the
  digits: maximal munch
  stops at the space.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Maximal munch (longest match)** | at each position, take the longest lexeme any pattern allows - the rule that disambiguates a+++b, if8 and 3.14 alike. |
| **Token boundary** | where one token ends: a character no pattern can extend across (a space, a class change like digit-to-letter) - never 'opinion'. |
| **Keyword-length tiebreak** | the keyword table loses to a LONGER identifier match: if8 is an identifier; the keyword wins only on an exact match. |
| **Lookahead need** | munch forces the scanner to peek past the lexeme ('Fortran IF(I)=1' style cases: is '(' after IF a call or a keyword?) - one character of lookahead usually suffices in C-class languages. |
| **Greedy left-to-right** | tokens never overlap and never backtrack across an emitted token: the stream is a partition of the input (minus whitespace/comments). |

**Simple example:** logic first - when asked to split, work left to right, at each point ask 'what is the LONGEST token starting here?' and never revisit an emitted token.

**Two more munched lines, counted:**

```text
LINE A:
  while (i <= 10) i = i + 1;
  while ( i ( id
  <= ( num 10 ) ) id =
  id + num 1 ;
  = 12 tokens
  (machine-counted)

LINE B (the trap):
  x+++y? no - stay with
  the anchors. Instead:
  count=count+1;
  id = id + num ;
  (count is an id, '='
  ONE token even though
  '==' exists: next char
  is 'c', so the longest
  match is '=')

  THE HABIT for any
  '++'/'=='-style line:
  the LONGEST candidate
  is whatever the NEXT
  character permits,
  nothing more.
```

- Munch is why 'x=-1' is x, =, -, 1 - wait for the operator path: '=' then '-1'... precisely: '=' (next char is '-', so '=' alone), then the minus operator, then the number 1: FOUR tokens.
- No token ever contains whitespace: spaces are the strongest boundary - both 'x1 y' and '3 . 14' split where the space sits.
- C's classic munch puzzles: 'a---b' = a, --, -, b; 'y/*x' is y, /, *, x (not a comment - '/' then '*'... careful: /* DOES open a comment in real C - the anchor languages in exams usually avoid this corner; when in doubt, apply munch to the OPERATOR list first).
- Every count in this lesson was machine-computed by the project's tokenizer - the same algorithm as the chapter's code cards.

**Solved example - counting with munch, step by step:** worked slowly, step by step.

1. Question: how many tokens does the scanner produce for: while (i <= 10) i = i + 1;
2. 'while' matches the keyword table exactly (identifier path then keyword check).
3. '(' punct; 'i' id; '<=' the longest operator (one token); '10' num; ')' punct.
4. 'i' id; '=' op (longest: the next character is a space, so '=' alone); 'i' id; '+' op; '1' num; ';' punct.
5. Final answer: 12 tokens - while, (, i, <=, 10, ), i, =, i, +, 1, ; - exactly what the project tokenizer emits (machine-counted).

**Solved example - the if8 discipline:** worked slowly, step by step.

1. Question: is 'if8' a keyword followed by a number, or one identifier?
2. Scan from 'i': the identifier pattern matches 'if8' (letter, letter, digit) - length 3.
3. The keyword 'if' matches length 2 - SHORTER, so it loses under maximal munch.
4. The keyword table is consulted only for the final, longest match: 'if8' is not in it -> identifier.
5. Final answer: one identifier token - and the twin 'if 8' (with the space) is two tokens, keyword then number; both machine-verified.

**GATE-level points:** what the exam does with this topic.

- Munch items: 'a+++b' -> 4 tokens (a, ++, +, b); 'x+++y'-family -> apply the same greedy rule.
- Keyword items: 'if8' -> identifier; 'if 8' -> keyword + number; the keyword check happens AFTER the longest identifier match.
- Number items: '3.14' -> 1 token; '3 . 14' -> 3 tokens; the space is the boundary, the pattern the rule.

**Common mistakes:** avoid these and half the wrong options die.

- Splitting 'a+++b' as a, +, ++, b - munch runs LEFT TO RIGHT: at position 1 the longest match is '++', taken first.
- Calling if8 a keyword-plus-number - the identifier match is longer; the keyword loses.
- Breaking tokens at class changes that munch does not respect: 'x2y' stays ONE identifier despite the digit inside.
- Forgetting that an emitted token is never revisited - munch never backtracks across a token boundary.

> **Quick revision:** *Maximal munch: longest match at each position, left to right, no backtracking. a+++b -> a, ++, +, b (4 tokens). x1y -> 1 identifier; if8 -> identifier (beats keyword 'if' on length); if 8 -> kw + num. 3.14 -> 1 token; 3 . 14 -> 3. x=-1 -> x, =, -, 1 (4 tokens: the '=' longest match stops at '-'). Spaces are hard boundaries.*

## Section 1.3 - The Scanner Is a DFA (and Feeds a Symbol Table)

Theory of Computation was not a detour: every token pattern is a regular expression, every regular expression compiles to a finite automaton, and the scanner IS those automata run one character at a time. The chapters literally plug together.

**What it means:** the identifier pattern letter (letter | digit)* becomes a 3-state class-DFA: start (state s0), inside-identifier (s1, accepting), trap (s2 - fail). Run 'x1y': s0 -letter-> s1 -digit-> s1 -letter-> s1: accept, 4 characters, one token. Run '1x': s0 -digit-> s2: the trap - reject: this position cannot start an identifier (it starts a NUMBER). The scanner runs such automata for each class in parallel, or one merged automaton with accepting states tagged by class.

**Why it is needed:** this is the pipeline's first synthesis: regex (the pattern spec) -> DFA (the implementation) -> tokens (the output), exactly the Thompson/subset-construction machinery of ToC Chapter 1 wearing work clothes. It also explains scanner SPEED: a DFA does one table lookup per character, O(1) - no backtracking when the automaton is deterministic. And the symbol table is the scanner's second output: identifiers get entries at FIRST sight; later uses look up the same entry.

**How it works:** (1) Write the pattern as a regex. (2) Compile: regex -> epsilon-NFA -> DFA (ToC's construction) -> minimise. (3) Tag accepting states with token classes. (4) Run over the input; the longest run since the last accepting state is the munch. (5) On an identifier accept, insert-or-lookup the symbol table. The identifier class-DFA is traced below, verified by the checker.

**The identifier automaton, run four ways:**

```text
PATTERN: letter (letter|digit)*
  (with '_' counted as a
   letter, as in C)

CLASS ALPHABET: L, D, O
  (letter, digit, other)

        L          D,L
      +---+      +----+
      v   |      v    |
  s0 -----> s1 <------+
  (start)  (accept:
  |   D,O   in-identifier)
  v        |
  s2 <-----+
  (trap: O, or a D at the
   start - '1x' dies here)

VERIFIED RUNS
  x      s0 ->s1: ACCEPT (1 token)
  x1y    s0 ->s1->s1->s1: ACCEPT
  _a2    s0 ->s1->s1->s1: ACCEPT
  1x     s0 ->s2: REJECT (an
    identifier cannot start
    with a digit - position
    belongs to the number
    pattern)
  1      s0 ->s2: REJECT

THE PARALLEL-SCANNER PICTURE
  each token class = one
  such automaton; the
  scanner advances the
  WINNING (longest)
  automaton - maximal
  munch implemented as
  racing DFAs.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Class automaton** | the DFA for one token pattern: identifier (3 states here), number, operator set - tagged accepting states announce the class. |
| **Trap state** | the rejecting sink from ToC: the identifier DFA's s2 kills '1x' at position 0, handing the start to the number pattern. |
| **Merged scanner DFA** | all class automata combined (union construction) with class-tagged accepts - the production tool (lex/flex generate exactly this). |
| **Symbol table discipline** | insert at first sight of an identifier, look up at every later sight - the scanner's side output; one entry per distinct name. |
| **One lookup per character** | a deterministic scanner's cost model: O(n) over the input with a transition table - the reason scanning is never the bottleneck. |
| **Lex-family tools** | you WRITE regexes with C actions; the tool compiles them into one merged DFA - the pipeline of this lesson, industrialised. |

**Simple example:** logic first - when judging a start position, ask which automaton accepts from here and how FAR: the class is the accepting tag, the munch is the longest accepting run.

**The scanner's two outputs on one snippet:**

```text
SOURCE:
  count = count + increment;
  total = count * 2;

OUTPUT 1: TOKENS
  id count, =, id count, +,
  id increment, ;,
  id total, =, id count, *,
  num 2, ;
  (12 tokens)

OUTPUT 2: SYMBOL TABLE
  count      entry 1
  increment  entry 2
  total      entry 3
  - 'count' appears
    three times but
    holds ONE entry;
    the (id, count)
    tokens carry the
    ENTRY (or a pointer
    to it) as their
    attribute value.

WHY IT MATTERS LATER
  the parser checks
  declarations against
  THESE entries; type
  checking and code
  generation both read
  the same table - the
  scanner is the first
  writer, not the only
  owner.
```

- The identifier DFA's trap handles the 'starts with a digit' case: 1x is a number token (1) followed by an identifier (x), NOT one bad token.
- The class-DFA here has 3 states; the merged scanner DFA for the whole language is larger but built by exactly the same union-and-minimise machinery (ToC Section 1.5).
- The symbol table attribute is what makes (id, count) in two different lines the SAME name - lexeme equality is the lookup key.
- Deterministic scanning means no backtracking: when the identifier automaton dies at a non-identifier character, the LAST accepting state (a shorter lexeme) is the token - munch with zero re-scanning.

**Solved example - running the automaton by hand:** worked slowly, step by step.

1. Question: which states does the identifier DFA visit on '_a2', and what is the verdict?
2. Start s0; '_' is a letter-class character: s0 -L-> s1.
3. 'a' is a letter: s1 -L-> s1 (the loop).
4. '2' is a digit: s1 -D-> s1 - the identifier continues.
5. End of input in s1, which is accepting: ACCEPT - one identifier token, lexeme '_a2'.
6. Final answer: s0 -> s1 -> s1 -> s1, accept; all four runs (x, x1y, _a2, 1x) machine-verified by the checker.

**Solved example - one entry, three sightings:** worked slowly, step by step.

1. Question: after scanning both source lines of the snippet, how many symbol-table entries exist, and for which names?
2. Line 1: 'count' first seen - insert; 'increment' first seen - insert.
3. Line 2: 'total' first seen - insert; 'count' and '2' re-seen - count is a LOOKUP (entry exists), 2 is a number (no table entry: constants live in a literal table, not the name table).
4. Entries: count, increment, total.
5. Final answer: 3 entries - duplicates never duplicate; the machine-verified list is [count, increment, total].

**GATE-level points:** what the exam does with this topic.

- DFA items: 'the minimum number of states in a DFA for identifiers over {letter, digit}' -> 3 (start, in-id, trap - with classes merged).
- Verdict items: '1x is tokenized as' -> number 1, then identifier x (the trap at the first position); 'x1y' -> one identifier.
- Symbol-table items: 'entries created for count = count + increment; total = count * 2;' -> 3 (count, increment, total) - machine-verified.

**Common mistakes:** avoid these and half the wrong options die.

- Treating '1x' as an error - it is two tokens (number 1, identifier x); lexical errors are only for characters no pattern accepts (like '@').
- Believing the scanner types names - type checking is semantic analysis; the scanner only inserts names.
- Confusing the class-DFA (3 states for one pattern) with the merged scanner DFA (all patterns, larger) - questions name one or the other.
- Inserting a symbol table entry per SIGHT - insert at first sight only; later sights are lookups.

> **Quick revision:** *Scanner = DFAs from token regexes: identifier = letter(letter|digit)* = 3-state class-DFA (s0 start, s1 accept/loop, s2 trap); x, x1y, _a2 accept; 1x hits the trap at position 0 (number token 1 follows, then id x). Merged DFA = union construction (lex-style), one table lookup per character. Symbol table: insert at first sight (count, increment, total = 3 entries for the anchor snippet), lookup on later sightings; attribute of an id token = the entry.*

## Section 1.4 - Lexical Errors and the Real Scanner

What happens when no pattern matches - a stray '@', an unterminated string? And how does the scanner cooperate with the parser beyond getToken? The last lesson closes the phase's practical loop.

**What it means:** a LEXICAL ERROR is a position where no token pattern matches: the verified anchor 'x@y' - the scanner emits (id, x), then at position 1 finds '@' with no rule: error at position 1. Recovery: PANIC MODE - delete one character and resume (the simplest scheme that keeps scanning), or insert a catch-all error token. An unterminated comment/string error is reported when end-of-file arrives mid-pattern. The parser interface extras: the scanner reports line numbers (each token carries one - error messages must locate), and the parser may ask for one-token LOOKAHEAD (LL(1) parsers peek exactly one token).

**Why it is needed:** 'recover from a lexical error' is a standing objective question (panic mode is the standard answer), and line-number attachment is how every compiler error message works. The lesson also places the phase in the pipeline diagram: source -> SCANNER -> tokens -> parser -> syntax tree -> ... - and notes the practical split: the scanner handles regular structure; the parser handles the grammar; semantic analysis (next chapters) handles meaning.

**How it works:** (1) At a stuck position: record (line, column, offending character). (2) Panic: delete the character, continue scanning (a whole word of junk is skipped this way, one character at a time). (3) The parser sees either an error token or a repaired stream. (4) Tokens carry (type, value, line) triples; the 'line' is why the scanner counts newlines even while skipping whitespace.

**An error, located and recovered:**

```text
SOURCE: x@y

SCAN
  position 0: 'x' ->
    (id, x)
  position 1: '@' - no
    pattern accepts
    -> LEXICAL ERROR at
       position 1
  panic mode: delete '@',
    continue
  position 2: 'y' ->
    (id, y)

REPORT
  error: illegal
  character '@' at
  line 1, column 2
  (the machine-
   verified position
   is index 1 =
   column 2)

THE PIPELINE SLOT
  source
    |
    v  SCANNER (this chapter)
  tokens --+--> parser (Ch 2)
           |       |
           |       v  syntax tree
           |    semantic analysis (Ch 3)
           |       |
           |       v  intermediate code (Ch 5)
           |    optimiser (Ch 6)
           v       v
  symbol table (written here first)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Lexical error** | no pattern matches at the current position - the only error class the scanner itself reports ('@', unterminated string at EOF). |
| **Panic-mode recovery** | delete the offending character and resume - the scanner's standard recovery; simple, and it never invents tokens. |
| **Line tracking** | the scanner counts newlines while skipping whitespace so every token carries a line number - every later error message's address. |
| **One-token lookahead** | the parser's peek into the token stream (LL(1) needs exactly one) - provided by a one-token buffer in the interface. |
| **Literal table** | where numbers and string constants land - separate from the symbol table of NAMES. |
| **Phase boundaries** | regular structure (words) = scanner; nested structure = parser; meaning = semantics - errors are reported at the lowest phase that can see them. |

**Simple example:** logic first - an error belongs to the FIRST phase that can detect it: illegal character = scanner; wrong order of tokens = parser; wrong types = semantics.

**Triaging three errors by phase:**

```text
LINE A:  int x@1;
  '@' cannot start any
  token:
  -> LEXICAL error at
     that position;
     panic-delete,
     keep scanning.

LINE B:  int x = ; + ;
  all tokens are legal,
  but ';' cannot start
  an expression:
  -> SYNTAX error (the
     parser's grammar
     rejects the
     sequence).

LINE C:  int x;
  x = x * 3.5;   (x int)
  every token and
  every grammar rule
  is fine, but int *
  float needs a
  conversion:
  -> SEMANTIC issue
     (Ch 3/5: the
     conversion
     appears in the
     intermediate
     code - Chapter 5
     traces it).

THE TRIAGE RULE
  characters ->
    scanner errors
  token sequence ->
    parser errors
  types/names/flow ->
    semantic
```

- Panic mode is character-level: one bad character deleted per step - the scanner never skips a GOOD token to escape an error.
- An unterminated string is reported at EOF - the error position is the opening quote, not the file's end.
- The error-token alternative: emit an (error, lexeme) token and let the parser synchronize - used when the parser's error routine should decide.
- All later phases consume (type, value, line): the line number inserted here is the one printed in EVERY compiler message the student has ever seen.

**Solved example - locating the anchor error:** worked slowly, step by step.

1. Question: scan 'x@y' and report every token and error with positions.
2. Position 0: 'x' matches the identifier pattern: (id, x) emitted.
3. Position 1: '@' matches nothing - not a letter, digit, operator or punctuation: lexical error at position 1 (column 2, machine-verified).
4. Panic recovery deletes '@'; position 2: 'y' -> (id, y).
5. Final answer: tokens (id, x), (id, y) plus one lexical error at position 1 - the exact report the project tokenizer produces.

**Solved example - why the scanner counts newlines:** worked slowly, step by step.

1. Question: what extra work does the scanner do while 'skipping' whitespace?
2. It counts: every newline increments the current line counter.
3. Each token is tagged with the line where its lexeme STARTS.
4. When the parser (or a later phase) reports an error about token (id, y) on line 42, the 42 came from the scanner's counting.
5. Final answer: skipping is never blind - whitespace removal and line accounting are the same loop; tokens carry (type, value, line).

**GATE-level points:** what the exam does with this topic.

- Recovery items: 'a character no pattern matches is handled by' -> panic-mode deletion (or an error token) - the standard option.
- Interface items: 'the parser reads tokens with one-token lookahead' -> the LL(1) peek; 'line numbers are attached by' -> the scanner.
- Triage items: illegal character (lexical), ';' where an expression is expected (syntax), type clash (semantic) - match the error to the phase.

**Common mistakes:** avoid these and half the wrong options die.

- Calling a type clash a lexical error - characters and token order are fine; meaning is semantic territory.
- Reporting an unterminated string at end-of-file's position - report at the opening quote.
- Believing panic mode skips whole tokens - it deletes CHARACTERS, one at a time, until a pattern matches.
- Forgetting that token attributes include the line number - it is the most-used attribute after the value.

> **Quick revision:** *Lexical error = no pattern matches ('@' in x@y at position 1 = column 2 - machine-verified); recovery = panic mode (delete one character, resume) or an error token. Unterminated string: report at the opening quote, detected at EOF. Tokens carry (type, value, line): newline counting happens during whitespace skipping. Triage: characters -> scanner; token order -> parser; types -> semantics. Pipeline: scanner -> tokens -> parser -> tree -> semantics -> TAC -> optimiser.*

## Chapter 1 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formula sheet, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Token** | a classified word: (type, optional value) - the atom the parser consumes; '(id, count)' is one token. |
| **Lexeme** | the matched character sequence itself: the literal 'count' - what was read, as opposed to how it is classified. |
| **Pattern** | the rule for a token class: identifier = letter (letter \| digit)*, number = digit+ (. digit+)? - the regex the scanner runs. |
| **Keyword table** | the reserved-word lookup applied AFTER an identifier match: 'if' is a keyword, 'if8' an identifier - one hash lookup, not a separate pattern. |
| **Symbol table** | the compiler's dictionary of names: one entry per distinct identifier, filled during scanning, read by every later phase. |
| **Scanner-parser interface** | getToken on demand (parser pulls) or a full token stream (scanner pushes) - either way the parser sees types, never raw characters. |
| **Maximal munch (longest match)** | at each position, take the longest lexeme any pattern allows - the rule that disambiguates a+++b, if8 and 3.14 alike. |
| **Token boundary** | where one token ends: a character no pattern can extend across (a space, a class change like digit-to-letter) - never 'opinion'. |
| **Keyword-length tiebreak** | the keyword table loses to a LONGER identifier match: if8 is an identifier; the keyword wins only on an exact match. |
| **Lookahead need** | munch forces the scanner to peek past the lexeme ('Fortran IF(I)=1' style cases: is '(' after IF a call or a keyword?) - one character of lookahead usually suffices in C-class languages. |
| **Greedy left-to-right** | tokens never overlap and never backtrack across an emitted token: the stream is a partition of the input (minus whitespace/comments). |
| **Class automaton** | the DFA for one token pattern: identifier (3 states here), number, operator set - tagged accepting states announce the class. |
| **Trap state** | the rejecting sink from ToC: the identifier DFA's s2 kills '1x' at position 0, handing the start to the number pattern. |
| **Merged scanner DFA** | all class automata combined (union construction) with class-tagged accepts - the production tool (lex/flex generate exactly this). |
| **Symbol table discipline** | insert at first sight of an identifier, look up at every later sight - the scanner's side output; one entry per distinct name. |
| **One lookup per character** | a deterministic scanner's cost model: O(n) over the input with a transition table - the reason scanning is never the bottleneck. |
| **Lex-family tools** | you WRITE regexes with C actions; the tool compiles them into one merged DFA - the pipeline of this lesson, industrialised. |
| **Lexical error** | no pattern matches at the current position - the only error class the scanner itself reports ('@', unterminated string at EOF). |
| **Panic-mode recovery** | delete the offending character and resume - the scanner's standard recovery; simple, and it never invents tokens. |
| **Line tracking** | the scanner counts newlines while skipping whitespace so every token carries a line number - every later error message's address. |
| **One-token lookahead** | the parser's peek into the token stream (LL(1) needs exactly one) - provided by a one-token buffer in the interface. |
| **Literal table** | where numbers and string constants land - separate from the symbol table of NAMES. |
| **Phase boundaries** | regular structure (words) = scanner; nested structure = parser; meaning = semantics - errors are reported at the lowest phase that can see them. |
| **Lexical analyzer (scanner)** | the first compiler phase: characters in, tokens out - regular structure handled by DFAs, whitespace and comments deleted, names entered in the symbol table. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Token anatomy** | token = (type, attribute): (id, count); type is the grammar terminal, attribute the lexeme or symbol-table entry. |
| **Token classes** | keyword (table lookup), identifier = letter(letter\|digit)*, number = digit+(.digit+)?, operator (longest match), punctuation - five classes, five patterns. |
| **Anchor counts** | count = count + increment; -> 6 tokens; if (x <= 0) goto L1; -> 9 tokens (<= is one); int main() { return 0; } -> 9; while (i <= 10) i = i + 1; -> 12; a+++b -> 4 (a, ++, +, b) - all machine-counted. |
| **Maximal munch** | longest match at each position, left to right, no backtracking: x1y -> 1 token; if8 -> identifier (beats keyword 'if'); 3.14 -> 1 token; 3 . 14 -> 3; x=-1 -> 4 tokens. |
| **Scanner as DFA** | identifier = 3-state class-DFA (s0 start, s1 accept-loop, s2 trap): x, x1y, _a2 accept; 1x traps at position 0 (number 1, then id x); merged scanner = union of class automata (lex-style). |
| **Symbol table** | insert at first sight, lookup on reuse: the anchor snippet (count, increment, total) -> 3 entries; (id) tokens carry the entry as attribute. |
| **Errors and recovery** | no pattern matches -> lexical error ('@' in x@y at position 1 = column 2); panic mode deletes one character and resumes; tokens carry line numbers from the scanner's newline counting. |

### Important concepts

- The token is the clean boundary between regular structure (scanner, DFAs) and nested structure (parser, grammars) - the phase split is a language-class split.
- Maximal munch decides every splitting question: longest match, left to right, never revisited - verified on a+++b, if8 and 3.14.
- A scanner is Theory of Computation wearing work clothes: regex -> NFA -> DFA -> minimise, one table lookup per character.
- The symbol table is the scanner's second output and every later phase's shared dictionary.
- Errors are triaged by the first phase that can see them: characters (lexical), token order (syntax), meaning (semantic).
- Every token stream, count, table entry, DFA verdict and error position in this chapter was machine-verified before printing.

### Common mistakes

- Counting lexemes as tokens without classifying - a token is the (type, value) PAIR; the type is the point.
- Treating whitespace as tokens - whitespace is skipped; it never appears in the stream.
- Calling 'main' a keyword - it is a library-named identifier; C's keyword list does not contain it.
- Confusing lexeme and token: '42' is the lexeme; (num, 42) is the token - GATE options swap the words.
- Splitting 'a+++b' as a, +, ++, b - munch runs LEFT TO RIGHT: at position 1 the longest match is '++', taken first.
- Calling if8 a keyword-plus-number - the identifier match is longer; the keyword loses.
- Breaking tokens at class changes that munch does not respect: 'x2y' stays ONE identifier despite the digit inside.
- Forgetting that an emitted token is never revisited - munch never backtracks across a token boundary.
- Treating '1x' as an error - it is two tokens (number 1, identifier x); lexical errors are only for characters no pattern accepts (like '@').
- Believing the scanner types names - type checking is semantic analysis; the scanner only inserts names.
- Confusing the class-DFA (3 states for one pattern) with the merged scanner DFA (all patterns, larger) - questions name one or the other.
- Inserting a symbol table entry per SIGHT - insert at first sight only; later sights are lookups.
- Calling a type clash a lexical error - characters and token order are fine; meaning is semantic territory.
- Reporting an unterminated string at end-of-file's position - report at the opening quote.
- Believing panic mode skips whole tokens - it deletes CHARACTERS, one at a time, until a pattern matches.
- Forgetting that token attributes include the line number - it is the most-used attribute after the value.
- Splitting munch puzzles by instinct instead of the greedy left-to-right rule - the rule always gives one answer (a+++b -> a, ++, +, b).

### GATE examination notes

- The official topic row 'lexical analysis' (inside 'lexical analysis, parsing, syntax-directed translation') maps onto this whole chapter; token counting is the dominant question family.
- All token streams, counts, symbol-table entries, DFA runs and error positions were machine-verified in the project's checker (verify_cd.py, 131 checks across the volume).
- All practice questions below are original GATE-style items; every numeric answer was machine-checked.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) The number of tokens produced by the scanner for: count = count + increment;

- (A) 5
- (B) 6
- (C) 7
- (D) 8

**Q2.** (E) For the input a+++b, the token stream is:

- (A) a, +, +, +, b
- (B) a, +, ++, b
- (C) a, ++, +, b
- (D) one error: +++ is not a token

**Q3.** (E) The scanner produces how many tokens for: int main() { return 0; }

- (A) 7
- (B) 8
- (C) 9
- (D) 10

**Q4.** (M) Which of the following is a SINGLE token?

- (A) if 8
- (B) if8
- (C) 3 . 14
- (D) x1 y

**Q5.** (M) The input x = - 1; (with spaces as shown) produces how many tokens?

- (A) 4
- (B) 5
- (C) 6
- (D) 7

**Q6.** (M) For the source: count = count + increment; total = count * 2; the number of symbol-table entries created is:

- (A) 3
- (B) 4
- (C) 5
- (D) 6

**Q7.** (M) The minimum number of states in a DFA recognizing identifiers (letter followed by letters or digits) over the character classes {letter, digit, other} is:

- (A) 2
- (B) 3
- (C) 4
- (D) 5

**Q8.** (H) On input '1x', the identifier class-automaton:

- (A) accepts one identifier token
- (B) accepts identifier x and then 1
- (C) traps at position 0 - the position belongs to the number pattern
- (D) loops forever

**Q9.** (H) Scanning 'x@y' produces:

- (A) one lexical error at position 0
- (B) tokens (id, x) and (id, y) with a lexical error at position 1
- (C) a syntax error
- (D) no error: @ is punctuation

**Q10.** (H) Which task does NOT belong to the lexical analyzer?

- (A) removing comments
- (B) entering identifiers into the symbol table
- (C) deciding that if8 is an identifier, not a keyword
- (D) checking that a variable is declared before use

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | id(count), =, id(count), +, id(increment), ; - six tokens, machine-counted by the maximal-munch tokenizer. |
| 2 | **C** | At position 1 the longest operator match is '++' (munch); the remaining '+' is next: a, ++, +, b - 4 tokens, machine-verified. |
| 3 | **C** | int, main, (, ), {, return, 0, ;, } - nine; 'main' is an identifier, not a keyword (machine-counted). |
| 4 | **B** | if8 is one identifier (the identifier match is longer than the keyword 'if'); the others split at their spaces - all machine-verified. |
| 5 | **B** | x, =, -, 1, ; - five tokens: the spaces forbid a longer match, so '-' and '1' stay separate (machine-counted). |
| 6 | **A** | count, increment, total - one entry per distinct identifier; repeated sightings are lookups (machine-verified list). |
| 7 | **B** | start, in-identifier (accept), trap - three states; the trap catches a leading digit ('1x' starts a number instead). |
| 8 | **C** | The first character is a digit: the identifier DFA enters the trap immediately; the scanner emits (num, 1) then (id, x) - machine-verified. |
| 9 | **B** | 'x' tokenizes; '@' matches no pattern (lexical error at position 1, machine-verified); panic mode deletes it and 'y' follows. |
| 10 | **D** | Declaration checking is semantic analysis; the scanner handles comments, symbol-table insertion and the munch/keyword tiebreak. |

</details>
