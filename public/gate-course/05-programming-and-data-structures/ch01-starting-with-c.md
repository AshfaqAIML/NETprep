# Chapter 1 - Starting with C - Variables, Operators and Decisions

> Subject: Programming and Data Structures (Section 4)
> Place in the textbook: Part A, Unit A1 - The C Language
> Follows: the approved chapter structure (Step 3)
> Prepared: 15 December 2026

This is the first chapter of the whole curriculum, and it assumes you have never written a program. It teaches the four things every C program is built from: data kept in variables, work done by operators, choices made with decisions, and repetition done with loops. A short section at the end adds input and output, so you can write complete small programs.

How this chapter works: every section below is one complete lesson. Each lesson starts from zero, defines every technical word in a table, shows simple code with its expected output, works through a solved example step by step, ends with GATE-level points, common mistakes and a quick revision box. Do the lessons in order - nothing is used before it is taught.

Prerequisites: none. School arithmetic is enough. Every example and every term is defined the first time it appears.

## Section 1.1 - What a C Program Looks Like

Before writing anything, you will learn what a C program is made of and how the text you type becomes a running program. This lesson also fixes the vocabulary - words like compiler, statement and header - that every later lesson uses.

**What it means:** a C program is a text file full of instructions written in the C language. The computer cannot run text directly; a tool called the compiler translates your text into machine code (the computer's own language), and the result is an executable file that runs.

**Why it is needed:** C is called a middle-level language: close enough to English for humans to write, close enough to the machine to run fast and control memory directly. That control is exactly why operating systems and data structures are taught in C.

**How it works:** every C program starts its work inside a function called main. When you run the program, main runs from top to bottom, one statement at a time. The journey from text to a running program has fixed steps, shown below.

**From text to a running program:**

```text
your file: hello.c  (source code, plain text)
        |
        v   [compiler]  translates C text to machine code
object file: hello.o
        |
        v   [linker]  joins your code with ready-made library code (e.g. printf)
executable file: hello.exe (or a.out)
        |
        v   [run]  the computer loads it and starts at main()
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Program** | a set of instructions that a computer can run to do a job. |
| **Source code** | the text you write in the C language. |
| **Compiler** | the tool that translates source code into machine code, reporting errors. |
| **Linker** | the tool that joins your translated code with library code to make one executable file. |
| **Executable** | the finished file that the computer can run. |
| **Header file** | a ready-made definitions file you include, e.g. stdio.h gives printf and scanf; the line starts with #include. |
| **Statement** | one instruction, ended by a semicolon ; - like one sentence of the program. |
| **Comment** | a note for humans that the compiler ignores: /* ... */ for many lines, // ... for one line. |
| **Function** | a named block of code that does one job; main is the function where every program starts. |
| **Return value** | the answer a function gives back; return 0 from main tells the system the program succeeded. |

**Simple example:** the smallest useful C program, with every important line explained after the code.

**Code:**

```text
#include <stdio.h>          /* 1: bring in printf */

int main() {                /* 2: program starts here    */
    printf("Hello, GATE\n");    /* 3: print, \n = new line  */
    printf("Let us begin.\n"); /* 4: second statement      */
    return 0;                /* 5: success, program ends  */
}
```

**Output:**

```text
Hello, GATE
Let us begin.
```

- Line 1: #include <stdio.h> is not a statement (no semicolon). It tells the compiler: read the file stdio.h, which describes printf and scanf.
- Line 2: int main() - every program starts running at main. The { opens the body; the matching } closes it.
- Lines 3-4: two printf statements. The 
 inside the quotes is not printed - it moves the cursor to the next line.
- Line 5: return 0 ends main and reports success. The 0 is the return value.

**Solved example - predict the output (comments and 
):** worked slowly, step by step.

1. Read the program below from top to bottom, line by line. Note that one printf has no 
, one printf is inside a comment, and one prints two characters.
2. **The program:**
    ```text
    #include <stdio.h>
    int main() {
        printf("A");
        printf("B\n");
        /* printf("C\n"); */
        printf("D");
        return 0;
    }
    ```
3. printf("A") prints A but does not move to a new line, so the cursor stays right after A.
4. printf("B\n") prints B right after A and then moves to a new line. The screen now shows AB on the first line.
5. The whole line /* printf("C\n"); */ is a comment, so the compiler removes it - nothing is printed for it.
6. printf("D") prints D on the new line. Nothing after it, and no 
, so the cursor stops after D.
7. Final answer: the output is AB on the first line and D on the second line.

**GATE-level points:** what the exam does with this topic.

- GATE rarely asks definitions directly; it tests this lesson by asking what a program prints - so learn to read code like the compiler does: top to bottom, comments gone, 
 only moving lines.
- A statement without its semicolon and an unbalanced brace are the most common 'find the error' answers.
- main is where execution starts, even if it is written at the bottom of the file - but in exam code it is almost always at the top.

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting the semicolon ; at the end of a statement - the error is reported on the NEXT line, which confuses beginners.
- Writing comments inside comments (/* /* */ */ ) - the first */ closes everything.
- Forgetting the 
: output that should be on several lines runs together on one line.
- Thinking #include needs a semicolon - it does not.

> **Quick revision:** *C source code is compiled to machine code and linked into an executable; every program starts at main and runs top to bottom; statements end with ;, comments are erased by the compiler, and 
 inside printf starts a new line.*

## Section 1.2 - Data Types and Variables

Programs work on data: marks, prices, names. This lesson teaches how C stores data - in named boxes called variables - and how the type of a box decides its size and what may go inside it.

**What it means:** a variable is a box in memory with a name you choose. The data type of the variable says how big the box is and how the bits inside it are read - as a whole number, as a fraction, or as a character.

**Why it is needed:** memory holds only raw bits (0s and 1s). Without a type, the same bits could mean anything. The type lets the compiler reserve the right amount of memory, pick the right machine instruction, and check that you use the value sensibly.

**How it works:** you declare a variable by writing its type and a name, and you may give it a starting value (initialisation) at the same time. A picture makes it clear - each box has an address (its place in memory), a name and a value.

**A variable in memory:**

```text
declaration:  int marks = 72;

   name: marks        type: int  (a whole number)
  +---------------+
  |      72       |     value stored inside the box
  +---------------+
   address: 1000 (where the box lives in memory; the exact
   number is decided by the machine, and matters later)
```

| Type | Typical size | What it stores | Example value | printf specifier |
| --- | --- | --- | --- | --- |
| char | 1 byte | one character or a tiny whole number (-128 to 127) | 'A' | %c |
| int | 4 bytes | a whole number, roughly -2 billion to +2 billion | 72 | %d |
| float | 4 bytes | a fractional number, about 7 significant digits | 86.5 | %f |
| double | 8 bytes | a fractional number, about 15 significant digits | 3.141592653589 | %f |

The sizes in the table are typical 32-bit desktop sizes, and GATE questions use exactly these. The operator sizeof tells the size of any type or variable, in bytes - one byte is 8 bits.

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Variable** | a named box in memory that holds one value of one type. |
| **Declaration** | the line that creates the variable: int marks; |
| **Initialisation** | giving the first value at declaration: int marks = 72; |
| **Data type** | the kind and size of data a variable can hold. |
| **Byte and bit** | a bit is one 0-or-1; a byte is 8 bits and the standard unit of memory size. |
| **sizeof** | an operator that gives the size of a type or variable in bytes. |
| **Overflow** | what happens when a value is too big for its box - the extra bits are lost and the number wraps around. |
| **Constant** | a value that cannot change; written as const int max = 100; or as a literal like 42. |
| **Format specifier** | the placeholder inside printf/scanf that says how a value is printed or read, e.g. %d for int. |

**Simple example:** declare one variable of each basic type, print them, and measure sizes with sizeof. Logic first: declare and initialise, then print each one with its matching specifier.

**Code:**

```text
#include <stdio.h>
int main() {
    int    marks   = 72;      /* whole number           */
    float  percent = 86.5f;   /* fractional number      */
    char   grade   = 'A';     /* ONE character, in ' '  */
    double pi      = 3.141592653589;

    printf("marks   = %d\n", marks);
    printf("percent = %f\n", percent);
    printf("grade   = %c\n", grade);
    printf("int uses    %d bytes\n", (int)sizeof(int));
    printf("double uses %d bytes\n", (int)sizeof(double));
    return 0;
}
```

**Output:**

```text
marks   = 72
percent = 86.500000
grade   = A
int uses    4 bytes
double uses 8 bytes
```

- A character is written inside single quotes: 'A'. Inside printf it is printed with %c.
- %f prints a float with six digits after the point by default - that is why 86.5 becomes 86.500000.
- sizeof(int) gives 4; the (int) in front of it just converts the result to a plain int so %d can print it.
- The f after 86.5f marks the literal as a float; without it, 86.5 is a double and some compilers warn.

**Solved example - size arithmetic (a GATE favourite):** worked slowly, step by step.

1. Question: on a typical machine, what is the total number of bytes in one int, one char and one double?
2. Write the sizes from the table: sizeof(char) = 1, sizeof(int) = 4, sizeof(double) = 8.
3. Add them: 4 + 1 + 8 = 13.
4. Final answer: 13 bytes. Such questions are pure table recall plus one addition - free marks if the table is memorised.

Overflow, in one small picture: an unsigned char is a 1-byte box, so it can hold 0 to 255. If you add 1 to 255, the box cannot hold 256 - the top bits fall off and the value wraps back to 0. GATE tests this idea later with bigger types; the picture stays the same.

**GATE-level points:** what the exam does with this topic.

- Learn the sizes table by heart: char 1, int 4, float 4, double 8 - sizeof questions appear almost every year in some form.
- Format-specifier mismatch is a classic trap: printing a float with %d or an int with %f gives garbage - check the type before the specifier.
- Uninitialised variables hold garbage; code that reads them before assigning is a favourite 'find the bug' answer.

**Common mistakes:** avoid these and half the wrong options die.

- Using a variable before giving it a value - it then holds whatever was in that memory before (garbage).
- Printing a float with %d (or an int with %f) - the output is meaningless; match specifier to type.
- Writing char grade = "A" - double quotes are for strings; a single character uses single quotes 'A'.
- Expecting 1/4 to be 0.25 - both operands are ints, so integer division gives 0 (the next lesson makes this exact).

> **Quick revision:** *A variable is a typed box in memory: int 4 bytes, float 4, double 8, char 1. Declare before use, initialise before reading, and always print with the matching specifier - %d, %f, %c. sizeof measures bytes; a value too big for its box wraps around (overflow).*

## Section 1.3 - Operators

Data is only half of a program; the work is done by operators. This lesson covers all the operator families C uses, the order in which they apply (precedence), and the two or three traps that GATE builds questions from.

**What it means:** an operator is a symbol that takes one or two values and produces a result - + adds two numbers, ! flips true to false. The values it works on are called operands, and a chain like 2 + 3 * 4 is called an expression.

**Why it is needed:** every calculation, every comparison and every decision condition is an expression. Reading expressions exactly the way C reads them is the single most tested skill of this chapter.

**How it works:** C applies operators by precedence - a fixed priority list. Higher-precedence operators bind their operands first. When two operators have the same precedence, associativity says whether to go left to right (most) or right to left (assignment).

| Priority | Operators | Family | Example (values) | Result |
| --- | --- | --- | --- | --- |
| 1 (highest) | ++ -- ! (unary) | increment, not | !0 | 1 (true) |
| 2 | * / % | multiplicative | 17 % 5 | 2 |
| 3 | + - | additive | 17 / 5 + 1 | 4 |
| 4 | < <= > >= | relational | 3 < 5 | 1 (true) |
| 5 | == != | equality | 3 == 3 | 1 (true) |
| 6 | && | logical AND | 1 && 0 | 0 (false) |
| 7 | \|\| | logical OR | 1 \|\| 0 | 1 (true) |
| 8 (lowest) | = += -= ... | assignment | x = 5 | x becomes 5 |

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Operand** | a value an operator works on; in a + b, a and b are the operands. |
| **Expression** | any combination of values and operators that produces a result. |
| **Precedence** | the priority list that decides which operator applies first. |
| **Associativity** | the direction (left to right, or right to left) used when precedence is equal. |
| **Short-circuit evaluation** | && and \|\| stop as soon as the answer is known: for &&, if the left side is false the right side never runs; for \|\|, if the left side is true the right side never runs. |
| **Truth value** | in C, zero means false and ANY non-zero value means true; comparisons return 1 or 0. |
| **Bitwise operators** | operators that work on the individual bits of a value: & (and), \| (or), ^ (exclusive or), << >> (shift). |
| **Compound assignment** | shorthand that updates in place: x += 3 means x = x + 3. |

**Simple example:** the division rules of C, shown once and for all. Logic first: when BOTH operands are whole numbers, / throws away the fraction (integer division) and % keeps the remainder; if even ONE operand is fractional, / does real division.

**Code:**

```text
#include <stdio.h>
int main() {
    printf("%d  %d\n",  7 / 2,   7 % 2);   /* int / int  */
    printf("%f\n",     7 / 2.0);           /* one double */
    printf("%d\n",     -7 / 2);            /* toward zero */
    int x = 10;
    x += 5;                                /* same as x = x + 5 */
    printf("%d\n", x);
    return 0;
}
```

**Output:**

```text
3  1
3.500000
-3
15
```

- 7 / 2 with two ints gives 3, not 3.5 - the fraction is cut off toward zero.
- 7 % 2 gives 1 - the remainder of 7 divided by 2. % needs whole numbers on both sides.
- 7 / 2.0 mixes int and double; the int is converted to 7.0 and real division gives 3.5.
- -7 / 2 gives -3: integer division throws away the fraction toward zero, not down to -4.

**Solved example - precedence, step by step:** worked slowly, step by step.

1. Question: what is the value of  2 + 3 * 4 % 5 ?
2. List the operators present: + (priority 3), * (priority 2), % (priority 2).
3. * and % outrank +, so they happen first. * and % have equal priority, so left-to-right: 3 * 4 = 12, then 12 % 5 = 2.
4. Now the lowest operator: 2 + 2 = 4.
5. Final answer: 4. Reading order in a table: 3*4 first, then %5, then +2.
6. The same method works for every expression: sort by priority, break ties by direction, evaluate one small step at a time.

**Bitwise operators:** these work on the binary form of a number, one bit at a time. The table shows 5 (binary 101) and 3 (binary 011) combined - write the numbers in binary, one under the other, and apply the rule column by column.

| Expression | In binary | Rule | Answer |
| --- | --- | --- | --- |
| 5 & 3 | 101 & 011 | bit is 1 only where BOTH have 1 | 001 = 1 |
| 5 \| 3 | 101 \| 011 | bit is 1 where AT LEAST ONE has 1 | 111 = 7 |
| 5 ^ 3 | 101 ^ 011 | bit is 1 where the bits DIFFER | 110 = 6 |

**Solved example - i++ versus ++i (the increment trap):** worked slowly, step by step.

1. i++ (post-increment) uses the OLD value first, then adds 1; ++i (pre-increment) adds 1 first, then uses the NEW value.
2. Case A: int i = 5; printf("%d", i++); - the old value 5 is printed, and only afterwards i becomes 6.
3. Case B: int i = 5; printf("%d", ++i); - i becomes 6 first, so 6 is printed.
4. Inside a lone statement, i++; and ++i; are identical - the difference only appears when the value is used in the same expression.
5. GATE wraps this into longer expressions; solve them by writing the value used at each step, never by guessing.

**GATE-level points:** what the exam does with this topic.

- Direct output questions on % and / with negative and mixed types appear again and again - the rules above settle every case.
- Short-circuit evaluation is examinable as safety: in (a != 0 && b/a > 1) the right side never runs when a is 0, so the code does not crash.
- Relational and logical expressions return 1 or 0 - so printf("%d", 3 < 5) prints 1.
- Assignment inside a condition (if (a = 0)) assigns and tests the new value - always a trap option.

**Common mistakes:** avoid these and half the wrong options die.

- Writing = (assign) where == (compare) was meant - if (a = 0) is always false because the value assigned is 0.
- Using % with floating point numbers - % needs whole numbers; 7.5 % 2 is an error.
- Assuming evaluation order can be rearranged: solve strictly by priority and direction, one step at a time.
- Forgetting that && binds tighter than || - a || b && c means a || (b && c).

> **Quick revision:** *Precedence top to bottom: ! and ++, then * / %, then + -, then relational, then == !=, then &&, then ||, then assignment. Integer division cuts the fraction toward zero; % gives the remainder. Zero is false, anything else is true, comparisons return 1 or 0, and && / || stop the moment the answer is known.*

## Section 1.4 - Making Decisions

Straight-line programs are boring; real programs choose. This lesson teaches the three ways C chooses - if/else, switch and the ternary operator - plus the two traps GATE loves: missing break in switch, and the dangling else.

**What it means:** a decision tests a condition and runs one block of code when it is true, and optionally another block when it is false. The condition is any expression - remember, zero is false, anything else is true.

**Why it is needed:** a program that prints the same thing every time is a list, not a program. Decisions let the same code react to different data - pass or fail, even or odd, this grade or that grade.

**How it works:** if tests a condition in brackets; else names the alternative. Several ranges use an else-if ladder, read from top to bottom: the FIRST true branch wins, the rest are skipped. The picture shows the flow:

**Flow of an if/else:**

```text
             ( condition )
            /           \\
        true             false
         /                 \\
  +------v------+     +------v------+
  |   if-block |     | else-block  |
  +------+------+     +------+-----+
         \                  /
          +---->  continue after the if
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Condition** | the expression inside ( ) that decides the branch; non-zero = true, zero = false. |
| **Branch** | one of the alternative blocks of code. |
| **else-if ladder** | a chain of if ... else if ... else if ... else; only the first true branch runs. |
| **Nested if** | an if written inside another if. |
| **Dangling else** | an else always belongs to the NEAREST if that does not already have one - indentation lies, braces tell the truth. |
| **switch** | a multi-way jump: compare one integer or char value against case labels and jump to the matching one. |
| **Fall-through** | inside switch, after a case matches, execution continues into the next cases until a break (or the end). |
| **default** | the switch case that runs when no label matches (like the final else). |
| **Ternary operator** | a one-line if/else written  condition ? valueIfTrue : valueIfFalse. |

**Simple example:** logic first - read a mark, then climb an else-if ladder from the top; the first condition that is true prints its grade and the whole ladder is finished.

**Code:**

```text
#include <stdio.h>
int main() {
    int mark = 72;
    if (mark >= 90)
        printf("Grade A\n");
    else if (mark >= 75)
        printf("Grade B\n");
    else if (mark >= 60)
        printf("Grade C\n");        /* 72 >= 60 -> this one  */
    else
        printf("Grade D\n");
    return 0;
}
```

**Output:**

```text
Grade C
```

- 72 is not >= 90 and not >= 75, but it is >= 60, so Grade C prints and every later branch is skipped.
- The order of the ladder matters: testing >= 60 first would print Grade C for every mark above 60.
- No braces are needed when a branch is a single statement; with more statements, braces are required.

**Solved example - switch fall-through (the exam classic):** worked slowly, step by step.

1. Question: what does this program print?
2. **The program:**
    ```text
    int x = 2;
    switch (x) {
        case 1: printf("one ");
        case 2: printf("two ");
        case 3: printf("three ");
        default: printf("none ");
    }
    ```
3. x is 2, so the jump goes to case 2. printf("two ") runs.
4. The next line is case 3 - but there is no break, so execution does NOT stop; it falls through and printf("three ") runs too.
5. Still no break, so execution falls into default and printf("none ") runs as well.
6. Only the end of the switch stops it. Final answer: the output is 'two three none '.
7. The one-word rule: no break means keep going. Add a break after each case and the output would be just 'two '.

**The ternary operator:** a decision that produces a value can be written in one line. The expression  (a > b) ? a : b  reads 'if a > b then a, else b'. It is the same logic as if/else, just as a value - handy inside printf and assignments.

**GATE-level points:** what the exam does with this topic.

- Fall-through tracing is the number-one switch question: match the case, then run everything below it until a break.
- Dangling else appears as 'which if does this else belong to?': always the nearest if without braces - draw the braces yourself before answering.
- switch works only on whole numbers and characters (int/char), never on float or double - a favourite true/false option.
- Ternary questions usually nest: a ? b : (c ? d : e) - evaluate the inner condition first, left to right.

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting break in a switch - the most common wrong-answer cause; in GATE code, ALWAYS scan for breaks first.
- Writing if (a = 5) - that assigns 5 to a and tests 5 (true); the comparison needed ==.
- Trusting indentation for which else belongs to which if - braces decide, not spaces.
- Putting a float or double inside switch(x) - not allowed; switch needs an integer or character value.
- Expecting case labels to be tested in order like an else-if ladder - switch jumps directly to the matching label, order of labels does not matter.

> **Quick revision:** *if/else branches on a condition (non-zero true, zero false); an else-if ladder runs its FIRST true branch only; an else binds to the nearest if; switch jumps to the matching case and falls through every case below it until a break; switch needs int or char values; the ternary a ? b : c is a one-line if/else producing a value.*

## Section 1.5 - Loops

The last building block is repetition. This lesson teaches the three loops of C, the two jump words break and continue, and the trace-table method that turns every loop question into an easy one.

**What it means:** a loop repeats a block of statements while a condition stays true. The loop variable usually counts the passes, and one pass through the body is called an iteration.

**Why it is needed:** without loops you would copy the same lines 100 times to add 100 numbers. With a loop, three lines of code do the same work - and the same code works for 100 or 1,000,000 numbers.

**How it works:** the for loop gathers everything in one line: for (init; test; update) - init runs once, the test runs BEFORE each pass, the body runs when the test is true, and the update runs AFTER each pass.

**The for loop, step by step:**

```text
for (init; test; update) { body }
        |       |       |
        |       |       +-- runs AFTER every body pass
        |       +---------- checked BEFORE every pass
        +------------------ runs ONCE, before everything

   init -> [test?] --false--> exit loop
              |
            true
              v
           { body }  -> update -> back to [test?]
```

| Loop | Where the test happens | Runs at least | Best for |
| --- | --- | --- | --- |
| for | before each pass | 0 times | counting a known number of passes |
| while | before each pass | 0 times | repeat while some state holds; count unknown |
| do-while | after each pass | 1 time | menus, 'ask again' input - must run once |

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Iteration** | one pass through the loop body. |
| **Loop variable** | the variable that changes each pass, usually the counter i. |
| **Infinite loop** | a loop whose test never becomes false - often because the update is missing. |
| **Off-by-one error** | running the loop one time too many or too few, e.g. i <= 10 instead of i < 10. |
| **break** | leave the loop (or switch) immediately, from any depth of the body. |
| **continue** | skip the rest of THIS pass and jump straight to the next test. |
| **Nested loop** | a loop inside another loop; the inner one restarts fully for every pass of the outer one. |
| **Accumulator** | a variable that collects a running result, e.g. sum = sum + i. |

**Simple example:** the classic accumulator. Logic first: start sum at 0; for every i from 1 to 100, add i into sum; after the loop, sum holds the total.

**Code:**

```text
#include <stdio.h>
int main() {
    int sum = 0;
    for (int i = 1; i <= 100; i++) {
        sum = sum + i;      /* or: sum += i */
    }
    printf("%d\n", sum);
    return 0;
}
```

**Output:**

```text
5050
```

- The trace of the first passes: after i=1, sum=1; after i=2, sum=3; after i=3, sum=6 - each pass adds one more i.
- sum starts at 0 so the first addition is clean; forgetting to initialise the accumulator is a classic bug.
- The loop runs exactly 100 times (i = 1..100) - count the iterations, not the values.

**Solved example - counting iterations (the GATE method):** worked slowly, step by step.

1. Question: how many times does the printf run?  for (i = 2; i < 10; i += 3) printf("*");
2. Write the values of the loop variable that REACH the body: i starts at 2, the test is i < 10.
3. Pass 1: i=2, test 2<10 true. Pass 2: i=5, true. Pass 3: i=8, true. Pass 4: i=11, test 11<10 false - body skipped.
4. The body ran for i = 2, 5, 8 - that is 3 times.
5. Final answer: 3. The general method: list the values in one line, count them, done. Never answer a loop-count question without the list.

**Solved example - do-while runs first, asks later:** worked slowly, step by step.

1. Question: how many stars does this print?  int i = 10; do { printf("*"); i++; } while (i < 5);
2. do-while tests the condition AFTER the body, so the body always runs at least once.
3. Pass 1: printf runs (one star), i becomes 11; the test 11 < 5 is false, so the loop ends.
4. Final answer: exactly one star. Compare: the same test in a while loop (test first) would print nothing.

**Cost of loops (first look at complexity):** a loop that touches each of n items once does work proportional to n - written O(n), read 'order n'. Two nested loops, each up to n passes, give about n x n = n^2 work, written O(n^2). This notation becomes a full subject later; for now remember: one loop over n is O(n), a loop inside a loop is O(n^2).

**GATE-level points:** what the exam does with this topic.

- Iteration counting is the most common loop question - answer it by listing the loop-variable values, never by mental arithmetic.
- break and continue questions ask the state at exit: after break, the loop variable KEEPS its current value; after the loop ends normally, the variable has already failed the test.
- do-while 'runs at least once' is a standard easy mark.
- Watch for the semicolon trap: for (i=0;i<3;i++); { body } - the loop does nothing, and the body runs once.

**Common mistakes:** avoid these and half the wrong options die.

- Off-by-one: i <= n runs n+1 times when values are 0..n; decide < or <= before writing the loop.
- Forgetting the update (i++) - the test stays true forever: infinite loop.
- Putting a semicolon right after for (...) - the loop body becomes empty and the block below runs once.
- Changing the loop variable inside the body as well as in the update - the count becomes hard to predict; in exam code, track it in the trace table.
- Assuming continue stops the loop - it only skips the rest of the current pass.

> **Quick revision:** *for (init; test; update) - init once, test before each pass, update after each pass. while tests before (may run 0 times); do-while tests after (runs at least 1 time). break exits; continue skips to the next pass. Count iterations by listing the loop-variable values. One loop over n items is O(n); a loop inside a loop is O(n^2).*

## Section 1.6 - Basic Input and Output

The last lesson of the chapter connects your program to the outside: reading numbers typed at the keyboard and printing results on the screen. The heart of it is the format specifier - the little code that says how a value must travel between the program and the text world.

**What it means:** printf writes text and values to the screen; scanf reads values that the user types. Both take a format string - the text with placeholders like %d - followed by the values to print or the places to store what was read.

**Why it is needed:** without input, every program would compute the same fixed thing. Input makes the same code serve any data - one area program for every radius the user types.

**How it works:** each placeholder in the format string is paired, left to right, with one value after the comma. For printf, each value is printed in place of its placeholder; for scanf, each placeholder stores what was typed into the variable whose ADDRESS (the & place-marker) you pass. The & is explained fully in Chapter 3 - for now, always write it.

| Specifier | Used for | Example | With the value | Prints |
| --- | --- | --- | --- | --- |
| %d | int (whole number) | printf("%d", 42) | 42 | 42 |
| %f | float / double in printf | printf("%f", 86.5) | 86.5 | 86.500000 |
| %c | one character | printf("%c", 65) | 65 | A |
| %s | a string of characters | printf("%s", "GATE") | GATE | GATE |
| %lf | double in scanf | scanf("%lf", &x) | typed 3.14 | x = 3.14 |

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Format string** | the quoted text with placeholders, e.g. "Total = %d\n". |
| **Placeholder / specifier** | the % code that marks where a value goes and how it is formatted. |
| **Standard output** | the default place printf writes (the screen); standard input is where scanf reads (the keyboard). |
| **& (address-of)** | in scanf, &r means 'the address of r' - the place where the typed value must be stored. |
| **Field width** | a number between % and the letter: %5d prints the number in a field of 5 characters, right-aligned. |
| **Newline** | the character \n, which moves output to the next line. |

**Simple example:** logic first: read the radius, multiply, print the area. The program pauses at scanf until the user types a number and presses Enter.

**Code:**

```text
#include <stdio.h>
int main() {
    int r;
    printf("Enter radius: ");
    scanf("%d", &r);                  /* &r = address of r */
    printf("Area = %f\n", 3.14159 * r * r);
    return 0;
}
```

**One run (the user types 7):**

```text
Enter radius: 7
Area = 153.937910
```

- The prompt 'Enter radius: ' has no \n, so the typed 7 appears on the same line - that is normal and fine.
- %f printed the double result with six digits after the point: 3.14159 * 49 = 153.93791 becomes 153.937910.
- If the & were forgotten, scanf would receive the VALUE of r instead of its address - undefined behaviour, a classic bug question.

**Solved example - character codes and width, step by step:** worked slowly, step by step.

1. Question A: what does printf("%c", 65); print?
2. The character type stores small numbers that are read as letters. The code 65 is the letter A (the ASCII table fixes this - 'A' is 65, 'a' is 97, '0' is 48).
3. %c prints the letter whose code is 65. Answer: A.
4. Question B: what does printf("[%5d]", 42); print?
5. %5d means: print 42 in a field 5 characters wide, right-aligned. 42 needs 2 characters, so 3 spaces are added on the left.
6. Answer: [   42] - three spaces, then 42, inside the brackets.
7. Both facts are one-mark GATE material: character codes and right-aligned width.

**GATE-level points:** what the exam does with this topic.

- scanf questions are usually bug-hunts: the missing & is the answer to look for first.
- Printing an int with %f or a double with %d gives nonsense output - GATE shows the program and asks what appears; matching specifier to type is the whole method.
- %c with a number (65 -> A) and %d with a char ('A' -> 65) both appear in exams; remember A=65, a=97, 0=48.
- Reading a double needs %lf in scanf even though printf uses %f - a detail the exam has tested.

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting & in scanf (scanf("%d", r)) - reads into a wrong place; program may crash.
- Using %d for a double in scanf - the value stored is garbage; doubles need %lf.
- Mismatching the number of placeholders and values - extra values are ignored, missing ones print garbage.
- Expecting printf("%f", 5) to print 5.000000 - an int printed with %f is wrong; types must match at both ends.

> **Quick revision:** *printf writes, scanf reads, both driven by a format string of placeholders matched to values left to right: %d int, %f float/double (printf), %c char, %s string, %lf double in scanf. scanf needs & before the variable name. %c with 65 prints A; %5d right-aligns in a 5-wide field; \n starts a new line.*

## Chapter 1 Summary and Revision

Everything of Chapter 1 in one place: the definitions collected from all six lessons, the rules that answer most questions, the concepts that carry the chapter, the mistakes to avoid, the GATE notes, and ten practice questions of mixed difficulty. Full step-by-step solutions to the questions are the next project step.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Program** | a set of instructions that a computer can run to do a job. |
| **Source code** | the text you write in the C language. |
| **Compiler** | the tool that translates source code into machine code, reporting errors. |
| **Linker** | the tool that joins your translated code with library code to make one executable file. |
| **Executable** | the finished file that the computer can run. |
| **Header file** | a ready-made definitions file you include, e.g. stdio.h gives printf and scanf; the line starts with #include. |
| **Statement** | one instruction, ended by a semicolon ; - like one sentence of the program. |
| **Comment** | a note for humans that the compiler ignores: /* ... */ for many lines, // ... for one line. |
| **Function** | a named block of code that does one job; main is the function where every program starts. |
| **Return value** | the answer a function gives back; return 0 from main tells the system the program succeeded. |
| **Variable** | a named box in memory that holds one value of one type. |
| **Declaration** | the line that creates the variable: int marks; |
| **Initialisation** | giving the first value at declaration: int marks = 72; |
| **Data type** | the kind and size of data a variable can hold. |
| **Byte and bit** | a bit is one 0-or-1; a byte is 8 bits and the standard unit of memory size. |
| **sizeof** | an operator that gives the size of a type or variable in bytes. |
| **Overflow** | what happens when a value is too big for its box - the extra bits are lost and the number wraps around. |
| **Constant** | a value that cannot change; written as const int max = 100; or as a literal like 42. |
| **Format specifier** | the placeholder inside printf/scanf that says how a value is printed or read, e.g. %d for int. |
| **Operand** | a value an operator works on; in a + b, a and b are the operands. |
| **Expression** | any combination of values and operators that produces a result. |
| **Precedence** | the priority list that decides which operator applies first. |
| **Associativity** | the direction (left to right, or right to left) used when precedence is equal. |
| **Short-circuit evaluation** | && and \|\| stop as soon as the answer is known: for &&, if the left side is false the right side never runs; for \|\|, if the left side is true the right side never runs. |
| **Truth value** | in C, zero means false and ANY non-zero value means true; comparisons return 1 or 0. |
| **Bitwise operators** | operators that work on the individual bits of a value: & (and), \| (or), ^ (exclusive or), << >> (shift). |
| **Compound assignment** | shorthand that updates in place: x += 3 means x = x + 3. |
| **Condition** | the expression inside ( ) that decides the branch; non-zero = true, zero = false. |
| **Branch** | one of the alternative blocks of code. |
| **else-if ladder** | a chain of if ... else if ... else if ... else; only the first true branch runs. |
| **Nested if** | an if written inside another if. |
| **Dangling else** | an else always belongs to the NEAREST if that does not already have one - indentation lies, braces tell the truth. |
| **switch** | a multi-way jump: compare one integer or char value against case labels and jump to the matching one. |
| **Fall-through** | inside switch, after a case matches, execution continues into the next cases until a break (or the end). |
| **default** | the switch case that runs when no label matches (like the final else). |
| **Ternary operator** | a one-line if/else written  condition ? valueIfTrue : valueIfFalse. |
| **Iteration** | one pass through the loop body. |
| **Loop variable** | the variable that changes each pass, usually the counter i. |
| **Infinite loop** | a loop whose test never becomes false - often because the update is missing. |
| **Off-by-one error** | running the loop one time too many or too few, e.g. i <= 10 instead of i < 10. |
| **break** | leave the loop (or switch) immediately, from any depth of the body. |
| **continue** | skip the rest of THIS pass and jump straight to the next test. |
| **Nested loop** | a loop inside another loop; the inner one restarts fully for every pass of the outer one. |
| **Accumulator** | a variable that collects a running result, e.g. sum = sum + i. |
| **Format string** | the quoted text with placeholders, e.g. "Total = %d\n". |
| **Placeholder / specifier** | the % code that marks where a value goes and how it is formatted. |
| **Standard output** | the default place printf writes (the screen); standard input is where scanf reads (the keyboard). |
| **& (address-of)** | in scanf, &r means 'the address of r' - the place where the typed value must be stored. |
| **Field width** | a number between % and the letter: %5d prints the number in a field of 5 characters, right-aligned. |
| **Newline** | the character \n, which moves output to the next line. |
| **Program structure** | a C program is one or more functions; execution starts at main and runs top to bottom. |
| **Loop** | a construct that repeats a block of statements (taught fully in Section 1.5). |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **7 / 2 = 3 and 7 % 2 = 1** | integer division cuts the fraction toward zero; % keeps the remainder; both need whole numbers. |
| **One operand fractional = real division** | 7 / 2.0 = 3.5 - mixing types converts the int upward. |
| **= stores, == compares** | if (a = 0) assigns 0 and tests false; if (a == 0) compares. |
| **Non-zero is true, 0 is false** | any value except 0 acts as true in conditions; comparisons return 1 or 0. |
| **Precedence: ! ++ then * / % then + - then relational then == != then && then \|\| then =** | solve every expression by this order; ties go left to right (assignment right to left). |
| **Short-circuit: && stops on false left side, \|\| stops on true left side** | the right side may never run - that is safety in a != 0 && b/a > 1. |
| **i++ uses then adds; ++i adds then uses** | only matters when the value is used in the same expression. |
| **sizeof: char 1, int 4, float 4, double 8 (typical)** | pure recall marks; add sizes for 'total bytes' questions. |

### Important concepts

- A program is compiled and linked into an executable; it starts at main and runs top to bottom, statement by statement.
- A variable is a typed box in memory - the type fixes the size and the meaning of the bits inside.
- Operators apply in a fixed order; reading an expression the way C reads it is a skill built by writing one step per line.
- Decisions branch the flow: if/else for two-way choices, else-if ladders for ranges, switch for one value against a list.
- switch falls through without break; else binds to the nearest if.
- Loops repeat a block; for, while and do-while differ only in where the test happens - before the body (for, while) or after it (do-while, which therefore runs at least once).
- break leaves the loop or switch; continue jumps to the next pass of the loop.
- printf and scanf move values between variables and the screen/keyboard using format specifiers matched to types.

### Common mistakes

- Forgetting the semicolon ; at the end of a statement - the error is reported on the NEXT line, which confuses beginners.
- Writing comments inside comments (/* /* */ */ ) - the first */ closes everything.
- Forgetting the 
: output that should be on several lines runs together on one line.
- Thinking #include needs a semicolon - it does not.
- Using a variable before giving it a value - it then holds whatever was in that memory before (garbage).
- Printing a float with %d (or an int with %f) - the output is meaningless; match specifier to type.
- Writing char grade = "A" - double quotes are for strings; a single character uses single quotes 'A'.
- Expecting 1/4 to be 0.25 - both operands are ints, so integer division gives 0 (the next lesson makes this exact).
- Writing = (assign) where == (compare) was meant - if (a = 0) is always false because the value assigned is 0.
- Using % with floating point numbers - % needs whole numbers; 7.5 % 2 is an error.
- Assuming evaluation order can be rearranged: solve strictly by priority and direction, one step at a time.
- Forgetting that && binds tighter than || - a || b && c means a || (b && c).
- Forgetting break in a switch - the most common wrong-answer cause; in GATE code, ALWAYS scan for breaks first.
- Writing if (a = 5) - that assigns 5 to a and tests 5 (true); the comparison needed ==.
- Trusting indentation for which else belongs to which if - braces decide, not spaces.
- Putting a float or double inside switch(x) - not allowed; switch needs an integer or character value.
- Expecting case labels to be tested in order like an else-if ladder - switch jumps directly to the matching label, order of labels does not matter.
- Off-by-one: i <= n runs n+1 times when values are 0..n; decide < or <= before writing the loop.
- Forgetting the update (i++) - the test stays true forever: infinite loop.
- Putting a semicolon right after for (...) - the loop body becomes empty and the block below runs once.
- Changing the loop variable inside the body as well as in the update - the count becomes hard to predict; in exam code, track it in the trace table.
- Assuming continue stops the loop - it only skips the rest of the current pass.
- Forgetting & in scanf (scanf("%d", r)) - reads into a wrong place; program may crash.
- Using %d for a double in scanf - the value stored is garbage; doubles need %lf.
- Mismatching the number of placeholders and values - extra values are ignored, missing ones print garbage.
- Expecting printf("%f", 5) to print 5.000000 - an int printed with %f is wrong; types must match at both ends.
- Reading exam code with your eyes instead of tracing it - trace with a table and the 'hard' questions become easy.

### GATE examination notes

- Chapter 1 is tested almost entirely as 'predict the output' and 'count the iterations' - accuracy comes from slow, written tracing, not speed.
- The recurring traps are a small set: = vs ==, integer division, missing break in switch, off-by-one loop bounds, and format-specifier mismatch. Every wrong option in a GATE question is usually one of these traps applied.
- When a question shows a loop, build a small table with one column per variable and one row per iteration - the answer falls out of the last row.
- Exam code is short (2-8 lines); if your trace is long, you are overthinking it.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) What does this print?

- (A) 3.5
- (B) 3
- (C) 4
- (D) 1

```text
printf("%d", 7 / 2);
```

**Q2.** (E) What is the value of 17 % 5?

- (A) 3
- (B) 2
- (C) 3.4
- (D) 0

**Q3.** (M) What is the value of 2 + 3 * 4 % 5?

- (A) 14
- (B) 4
- (C) 2
- (D) 24

**Q4.** (M) How many times does the body of this loop run?

- (A) 4
- (B) 5
- (C) 20
- (D) 6

```text
int i;
for (i = 0; i < 20; i += 4) { printf("*"); }
```

**Q5.** (M) What does this print?

- (A) two 
- (B) two three 
- (C) two three none 
- (D) none 

```text
int x = 2;
switch (x) {
    case 1: printf("one ");
    case 2: printf("two ");
    case 3: printf("three ");
    default: printf("none ");
}
```

**Q6.** (M) With int a = 0, does this condition crash the program?

- (A) yes, division by zero
- (B) no, it prints yes
- (C) no, && stops early so 10/a never runs
- (D) no, it is a syntax error

```text
if (a != 0 && 10 / a > 1) printf("yes");
```

**Q7.** (H) What does this print?

- (A) 5 5
- (B) 5 6
- (C) 6 6
- (D) 6 5

```text
int i = 5;
printf("%d ", i++);
printf("%d", i);
```

**Q8.** (M) How many times does the body run?

- (A) 0
- (B) 1
- (C) 5
- (D) infinite

```text
int i = 10;
do { printf("x"); i++; } while (i < 5);
```

**Q9.** (E) On a typical machine, what is sizeof(int) + sizeof(char)?

- (A) 5
- (B) 4
- (C) 8
- (D) 1

**Q10.** (H) How many stars does this print in total?

- (A) 7
- (B) 12
- (C) 3
- (D) 4

```text
int i, j, count = 0;
for (i = 0; i < 3; i++)
    for (j = 0; j < 4; j++)
        count++;
printf("%d", count);
```

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | int / int is integer division; the fraction is cut off. |
| 2 | **B** | 17 = 5*3 + 2; the remainder is 2. |
| 3 | **B** | 3*4 = 12, 12 % 5 = 2, 2 + 2 = 4. |
| 4 | **B** | i takes 0, 4, 8, 12, 16 - five passes; at 20 the test fails. |
| 5 | **C** | case 2 matches and no break follows, so everything after it runs too. |
| 6 | **C** | a != 0 is false, so short-circuit && skips the division. |
| 7 | **B** | i++ uses the old value 5 first, then i becomes 6 before the second printf. |
| 8 | **B** | do-while tests AFTER the body, so the body runs once even when the test is false. |
| 9 | **A** | 4 + 1 = 5 bytes. |
| 10 | **B** | the inner loop runs 4 times per outer pass: 3 x 4 = 12. |

</details>
