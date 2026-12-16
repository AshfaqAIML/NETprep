# Chapter 2 - Functions and Recursion - Functions that Call Themselves

> Subject: Programming and Data Structures (Section 4)
> Place in the textbook: Part A, Unit A1 - The C Language
> Follows: the approved chapter structure (Step 3)
> Prepared: 15 December 2026

Chapter 1 built straight-line programs. This chapter first teaches functions - named blocks that turn code into reusable parts - and then recursion, an official syllabus topic by itself. Recursion is the thinking tool behind trees and graphs later, and it is one of the most reliably tested skills in GATE, so this chapter practises it slowly and deeply.

How this chapter works: every section is one complete lesson, starting from zero, defining every technical word, showing code with its expected output, and working solved examples step by step. The tracing method of Section 2.4 is the heart of the chapter - master it and every exam question in this topic becomes a slow, safe procedure.

Prerequisites: Chapter 1 completely (loops, decisions, operators, variables). Nothing else is needed.

## Section 2.1 - Functions in C

A function wraps a piece of work behind a name. This lesson teaches how a function is declared, defined and called, and the one rule that decides most GATE questions about functions: pass by value.

**What it means:** a function is a named block of code that takes some inputs (parameters), does its job, and hands back a result with return. Writing the name with arguments - a call - runs the block.

**Why it is needed:** without functions, a long program is one endless main. Functions let you name an idea (max, area, gcd), reuse it, test it alone, and read the program as a list of names. They are also the door to recursion: a function that can call others can call itself.

**How it works:** C wants to know a function's shape before you call it. The prototype (declaration) states the shape: return type, name, parameter types. The definition gives the body. The call runs the body with your arguments.

**The three pieces of a function:**

```text
int max(int a, int b);          /* 1. PROTOTYPE (declaration):
                                     "there is a function max that
                                      takes two ints and returns int" */

int max(int a, int b) {           /* 2. DEFINITION: the body    */
    if (a > b)
        return a;                /*    return = hand back and stop */
    return b;
}                                /*    return type promised: int */

int x = max(7, 9);               /* 3. CALL: 7 and 9 are the
                                     ARGUMENTS; x becomes 9     */
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Function** | a named block of code that does one job and may return a result. |
| **Prototype (declaration)** | a one-line promise of the function's shape, ending with a semicolon: int max(int a, int b); |
| **Definition** | the function's actual body - the code that runs when it is called. |
| **Call** | writing the function name with arguments; the program jumps into the body and comes back when it returns. |
| **Parameter** | the input variable named inside the function's brackets (a and b above). |
| **Argument** | the real value you send in a call (7 and 9 above). |
| **Return type** | the type of the value the function hands back; void means it hands back nothing. |
| **return statement** | ends the function immediately and hands back the value; control returns to the caller. |
| **Pass by value** | C copies each argument into its parameter: the function works on the COPY, never on the caller's original. |
| **Local variable** | a variable created inside a function; it is born at the call and dies when the function returns. |

**Simple example:** logic first - a function that returns the bigger of two numbers, called three times on different arguments.

**Code:**

```text
#include <stdio.h>

int max(int a, int b);              /* prototype */

int main() {
    printf("%d\n", max(7, 9));      /* call 1 */
    printf("%d\n", max(12, 3));     /* call 2 */
    printf("%d\n", max(5, 5));      /* call 3 */
    return 0;
}

int max(int a, int b) {             /* definition */
    if (a > b)
        return a;
    return b;
}
```

**Output:**

```text
9
12
5
```

- Each call gets its own fresh copies of a and b - the copies are filled from the arguments.
- The first true return ends the call at once; a second return line would simply never run.
- Call 3 shows the else path: 5 > 5 is false, so b (also 5) is returned.

**Solved example - why swap fails (pass by value):** worked slowly, step by step.

1. Question: what does this program print?
2. **The program:**
    ```text
    #include <stdio.h>

    void swap(int a, int b) {
        int t = a;
        a = b;
        b = t;
    }

    int main() {
        int x = 3, y = 4;
        swap(x, y);
        printf("x = %d, y = %d\n", x, y);
        return 0;
    }
    ```
3. The call swap(x, y) COPIES x into parameter a and y into parameter b. Inside the function, a and b are swapped - the copies are exchanged.
4. But the caller's variables x and y are separate boxes in memory; copying went one way only. Nothing ever writes back to them.
5. When swap returns, its parameters a and b die. x and y still hold 3 and 4.
6. Final answer: x = 3, y = 4 - the swap changed nothing. To really swap, the function needs the variables' addresses (pointers, Chapter 3) - a preview of why pointers exist.

**GATE-level points:** what the exam does with this topic.

- Pass by value is the single most profitable rule here: any function that assigns to its own parameters cannot change the caller's variables - answer options claiming it can are wrong.
- The return statement ends the function immediately - code after a taken return is dead; GATE asks what a function returns, and the answer is always the first executed return.
- Prototypes: calling a function without a prior declaration or definition is an error the exam may ask you to spot.
- void functions hand back nothing - using them inside an expression (x = f(y)) is an error.

**Common mistakes:** avoid these and half the wrong options die.

- Expecting a function to change the caller's variables through its parameters - it only has copies.
- Forgetting the return statement in a non-void function - the returned value is then garbage.
- Calling a function before any prototype or definition of it appears - a compile error.
- Using a function's local variable after the call - locals die when the function returns.

> **Quick revision:** *A function has a prototype (shape promise), a definition (body) and calls (uses). Arguments are copied into parameters - pass by value - so the function never changes the caller's originals. return ends the call and hands back the value; void hands back nothing; locals are born and die with the call.*

## Section 2.2 - How a Call Works: the Call Stack

Functions can call functions that call functions. To keep track, the computer uses the call stack - and once you can draw it, recursion stops being scary. This lesson builds that drawing skill.

**What it means:** the call stack is a pile of frames, one per function that is still running. Each frame holds that call's parameters, its local variables and the return address - the exact place to continue when the call finishes.

**Why it is needed:** when a function calls another, the first one is paused, not deleted - its locals must survive until it continues. Frames are how the computer remembers every paused call and returns to the right line every time.

**How it works:** a call PUSHES a new frame on top of the stack; a return POPS the top frame and control jumps to the stored return address. Only the top frame is active; everything below is paused, waiting. The stack behaves exactly like the stack of Chapter 4 - last in, first out (LIFO).

**main calls f, f calls g - the stack grows:**

```text
int g(int v) { int t = v * 2; return t; }
int f(int v) { return g(v + 1) + 1; }
int main()   { printf("%d", f(3)); }

-- while g(4) is running, the stack looks like:   TOP

    |  frame of g(4)   | t = 8 (being computed)  |  active
    |------------------|
    |  frame of f(3)   | v = 3  | paused at '+1'  |
    |------------------|
    |  frame of main   |        | paused at printf|
    +------------------+       BOTTOM (first frame)

g returns 8 -> its frame is POPPED; f resumes:
'8 + 1' = 9 -> f returns 9 -> its frame pops;
main's printf prints 9.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Call stack** | the pile of frames of all currently running calls; it grows on calls and shrinks on returns. |
| **Frame (activation record)** | one call's private area: parameters, local variables and the return address. |
| **Return address** | the exact line where execution continues after the call ends. |
| **Push and pop** | add a frame on top (call) and remove the top frame (return). |
| **LIFO** | last in, first out - the rule of stacks: the most recent call finishes first. |
| **Stack overflow** | the crash when the stack grows beyond its memory limit - the fate of recursion without a base case. |

**Simple example:** trace of the program above, written as a timeline. Logic first: each call adds a frame; each return removes one; the answer travels back up the chain.

**Trace:**

```text
1. main starts                     stack: [main]
2. main calls f(3)                stack: [main, f(3)]
3. f calls g(4)                   stack: [main, f(3), g(4)]
4. g computes t = 8, returns 8    stack: [main, f(3)]      (g popped)
5. f computes 8 + 1 = 9, returns 9 stack: [main]           (f popped)
6. printf prints 9                stack: [main]
```

- The deepest the stack ever gets here is 3 frames - that depth is called the maximum stack depth.
- The return value travels back one frame at a time: g gives 8 to f, f gives 9 to main.
- Total frames pushed over the whole run: 3 (main, f, g) - but never more than 3 at once.

**Solved example - reading a stack snapshot:** worked slowly, step by step.

1. Question: while the program above is inside g(4), how many frames are on the stack, and which one is active?
2. List the calls that have started and not yet finished: main (waiting at printf), f (waiting at '+1'), g (running).
3. Count them: 3 frames, with g's frame on top as the active one.
4. Final answer: 3 frames, g(4) active; main and f are paused below it, each holding its own variables.

**GATE-level points:** what the exam does with this topic.

- Maximum stack depth questions: count the longest chain of calls open at the same time - for a recursion that reduces n by 1, depth is about n frames.
- Every frame costs memory - that is why deep recursion can crash with stack overflow while a loop doing the same job never would.
- GATE shows small programs and asks which frame holds which value - draw the stack, one frame per line, values inside.

**Common mistakes:** avoid these and half the wrong options die.

- Thinking a returned function's variables are still somewhere - its frame is gone, its locals are gone.
- Confusing the call stack (frames) with memory in general - the heap of Chapter 3 is a different area.
- Counting total calls when the question asks for stack depth - depth is simultaneous frames, not total.

> **Quick revision:** *Each call pushes a frame (parameters, locals, return address); each return pops it. Only the top frame runs; the rest are paused. Stack depth = the most frames open at once; total calls can be far larger. No base case = unbounded pushing = stack overflow crash.*

## Section 2.3 - Recursion Basics

Now the official topic itself. A function that calls itself is recursive, and it solves problems whose shape repeats inside itself. This lesson builds the two-part skeleton every correct recursion must have.

**What it means:** recursion is when a function calls itself with a smaller input, and the chain of calls stops at a base case - the case so small the answer is known directly, with no further calls.

**Why it is needed:** some problems are self-similar: the factorial of 4 contains the factorial of 3; a tree contains smaller trees. Recursion expresses such problems in code exactly the way they are defined in mathematics - and later, tree traversals in Chapter 6 become three lines each, where loops would tangle.

**How it works:** every correct recursion has exactly two parts. First the base case: the input size where the answer is known immediately. Second the recursive case: solve the same problem on a SMALLER input, then build the full answer from it. Each call must move strictly closer to the base case.

**The two-part skeleton, on factorial:**

```text
long fact(int n) {
    if (n <= 1)              /*  BASE CASE: the answer for a
                                 tiny input is known at once  */
        return 1;
    return n * fact(n - 1);  /*  RECURSIVE CASE: the answer for
                                 n uses the answer for n-1     */
}
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Recursion** | a technique where a function calls itself on a smaller input. |
| **Base case** | the input whose answer is returned directly, without recursion - the stopping condition. |
| **Recursive case** | the rule that builds the answer from a recursive call on a smaller input. |
| **Winding phase** | the phase of new calls going deeper (frames being pushed). |
| **Unwinding phase** | the phase of returns coming back (frames popping, answers combining). |
| **Infinite recursion** | calls that never reach a base case - the stack fills up and the program crashes (stack overflow). |

**Simple example:** logic first: fact(4) = 4 x fact(3), and fact(3) = 3 x fact(2), ... down to fact(1) = 1; then the multiplications happen on the way back up. Watch the two phases in the trace.

**Code:**

```text
#include <stdio.h>

long fact(int n) {
    if (n <= 1)
        return 1;
    return n * fact(n - 1);
}

int main() {
    printf("%ld\n", fact(4));
    return 0;
}
```

**The trace (read down, then up):**

```text
WINDING (going down, frames pushed):
  fact(4) = 4 * fact(3)     needs fact(3)
  fact(3) = 3 * fact(2)     needs fact(2)
  fact(2) = 2 * fact(1)     needs fact(1)
  fact(1) = 1               BASE CASE reached

UNWINDING (coming back, frames popped):
  fact(2) = 2 * 1  = 2
  fact(3) = 3 * 2  = 6
  fact(4) = 4 * 6  = 24
```

**Output:**

```text
24
```

- Four frames were open at the deepest point (fact 4,3,2,1) - the winding phase pushed them one by one.
- No multiplication happened until the base case answered; then each returning frame multiplied and handed the product up.
- The recursive case moved n DOWN by exactly 1 each call - that is what guarantees the base case is reached.

**Solved example - checking a base case (spot the bug):** worked slowly, step by step.

1. Question: this function should compute the sum 1 + 2 + ... + n. What happens when it is called with sum(4)?
2. **The function:**
    ```text
    int sum(int n) {
        if (n == 0)
            return 0;
        return n + sum(n - 2);
    }
    ```
3. Trace the inputs: sum(4) calls sum(2) - so far fine, 4 then 2 is even.
4. sum(2) calls sum(0) - and sum(0) hits the base case, returning 0.
5. Unwinding: sum(2) = 2 + 0 = 2; sum(4) = 4 + 2 = 6. Correct for even n.
6. Now call it with sum(3): sum(3) calls sum(1), and sum(1) calls sum(-1) - the input stepped OVER the base case 0.
7. sum(-1), sum(-3), sum(-5), ... forever: infinite recursion, the stack fills, and the program crashes.
8. Final answer: works for even n; crashes for odd n. The rule to remember: the base case must be reachable from EVERY input, not just some.

**GATE-level points:** what the exam does with this topic.

- Missing or unreachable base case is the standard 'why does this crash' answer: infinite recursion ends in stack overflow.
- The smallest inputs are exam favourites - know fact(0) = 1 and fact(1) = 1 by the base case n <= 1.
- Some questions flip it: 'which line must be added so the function stops correctly?' - the base case line is the answer.

**Common mistakes:** avoid these and half the wrong options die.

- No base case at all - every call makes another call until the stack overflows.
- Stepping over the base case (n - 2 with base 0, as above) - moving toward it is not enough; you must LAND on it.
- Forgetting the return in the base case branch - the value returned is then garbage.
- Writing the recursion as fact(n - 1) * n and worrying about order - the product is the same; what matters is that n shrinks.

> **Quick revision:** *Recursion = base case (direct answer, no call) + recursive case (answer built from a call on a smaller input). Calls wind down until the base case, then answers unwind back up. Every input must land exactly on the base case; missing it means infinite recursion and a stack overflow crash.*

## Section 2.4 - Tracing Recursion

GATE does not ask you to WRITE recursion; it asks you to READ it. This lesson is pure method: how to trace any recursive function on paper, how to predict the exact print order, and how to count calls.

**What it means:** tracing means executing a recursive function by hand, writing down each call, each print and each return - the way the computer would, but slowly enough to see every step.

**Why it is needed:** recursion questions look hard only when solved in the head. On paper they are mechanical: one line per event, and the answer reads itself off the page. The trace is also the proof you show in the exam margin.

**How it works:** two tools. (1) The stack picture: write each call as a line, deepest at the bottom; a print BEFORE the recursive call happens on the way down (winding), a print AFTER happens on the way back (unwinding). (2) The recursion tree: one node per call, children below; the number of nodes is the total number of calls.

**The two print positions (memorise this picture):**

```text
void f(int n) {
    if (n == 0) return;
    printf("%d ", n);      /* A: prints BEFORE the call - on the
                              way DOWN: order is n, n-1, ... 1  */
    f(n - 1);
    printf("%d ", n);     /* B: prints AFTER the call - on the way
                              BACK UP: order is ... n-1, n       */
}
/* call f(3):  A alone -> "3 2 1"     B alone -> "1 2 3"
   both A and B -> "3 2 1 1 2 3"                            */
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Trace** | a written, step-by-step record of a run: calls, prints, returns. |
| **Call stack picture** | the stack drawn as lines, one per open frame, deepest at the bottom. |
| **Recursion tree** | a diagram with one node per function call; an arrow from each call to the calls it makes; total nodes = total calls. |
| **Winding order** | the order of events while calls are being made (top of the recursion down to the base case). |
| **Unwinding order** | the order of events while returns are coming back (base case up to the first call). |
| **Call count** | the total number of times the function runs, including base-case calls; count the tree nodes. |

**Simple example:** one function, two ways. Logic first: everything before the recursive call belongs to the winding phase; everything after it belongs to the unwinding phase.

**Code:**

```text
#include <stdio.h>

void count(int n) {
    if (n == 0)
        return;                 /* base case: no print, no call */
    printf("%d ", n);           /* BEFORE the call: winding     */
    count(n - 1);
}

int main() { count(3); return 0; }
```

**Trace (winding only):**

```text
count(3) prints 3, then calls count(2)
count(2) prints 2, then calls count(1)
count(1) prints 1, then calls count(0)
count(0) returns immediately (base case)
output: 3 2 1
```

Now move the SAME printf line below the recursive call. The winding phase is identical, but printing now waits until each frame returns:

**The same function with the print AFTER the call:**

```text
void count(int n) {
    if (n == 0) return;
    count(n - 1);           /* go all the way down first    */
    printf("%d ", n);       /* print while coming back up   */
}
/* call count(3): output: 1 2 3  */
```

**Solved example - the classic output-order question:** worked slowly, step by step.

1. Question: what does this function print when called with f(3)?
2. **The function:**
    ```text
    void f(int n) {
        if (n == 0) return;
        printf("%d ", n);
        f(n - 1);
        printf("%d ", n);
    }
    ```
3. Winding (going down): f(3) prints 3; f(2) prints 2; f(1) prints 1; f(0) returns at once and prints nothing.
4. Unwinding (coming back): f(1) prints 1; f(2) prints 2; f(3) prints 3.
5. Combine the phases in time order: 3 2 1 (down) then 1 2 3 (up).
6. Final answer: 3 2 1 1 2 3. The rule: the before-print and after-print of the same call sandwich everything the inner calls do.

**Solved example - counting calls with a recursion tree:** worked slowly, step by step.

1. Question: how many times does fib(3) run in total (base cases fib(0), fib(1) answer directly)?
2. Draw one node per call. fib(3) calls fib(2) and fib(1); fib(2) calls fib(1) and fib(0); the base calls make no calls.
3. **The tree:**
    ```text
                  fib(3)                  <- call 1
                 /      \\
            fib(2)      fib(1)           <- calls 2, 3
            /    \\         |
        fib(1)  fib(0)   (base)          <- calls 4, 5
         (base)  (base)
    ```
4. Count the nodes: 1 + 2 + 2 = 5 calls in total.
5. Check with the counting rule C(n) = C(n-1) + C(n-2) + 1: C(3) = C(2) + C(1) + 1 = 3 + 1 + 1 = 5. It agrees.
6. Final answer: 5. The tree also shows why naive Fibonacci is expensive: fib(5) already needs 15 calls (1, 1, 3, 5, 9, 15 for n = 0..5).

**GATE-level points:** what the exam does with this topic.

- Print placement is the whole game: before the call = descending order; after the call = ascending order; both = palindrome (3 2 1 1 2 3).
- 'How many calls' is answered by counting tree nodes - never by guessing; the sequence 1, 1, 3, 5, 9, 15 settles all small Fibonacci counts.
- 'Maximum depth' is the longest root-to-leaf chain in the tree (5 for fact(5)) - depth is simultaneous frames, total calls is all nodes; GATE tests that you know the difference.

**Common mistakes:** avoid these and half the wrong options die.

- Reading the code top-to-bottom and assuming prints happen in written order - the CALL between two prints splits them into two phases.
- Forgetting that base-case calls also count as calls - every node in the tree counts.
- Confusing total calls (all nodes) with stack depth (longest chain) - they differ, and options include both.
- Skipping the writing - mental traces of double recursion are where mistakes are born; the tree is faster than the regret.

> **Quick revision:** *Print before the recursive call = winding order (n, n-1, ...); print after = unwinding order (..., n-1, n); both prints sandwich the inner work. Count calls by drawing the recursion tree and counting nodes (Fibonacci: 1, 1, 3, 5, 9, 15). Stack depth = longest root-to-leaf chain.*

## Section 2.5 - Classic Recursion Patterns

A handful of recursive patterns cover almost every exam question ever asked. This lesson builds each one - countdown and factorial are done, so here come Fibonacci, Euclid's gcd, power, and the tower of Hanoi with its famous formula derived step by step.

**What it means:** a pattern is a shape of recursion that repeats across problems: count down and combine on the way up (factorial), call yourself twice (Fibonacci), shrink both numbers (gcd), or move a stack of things with two smaller moves (Hanoi). Learn the shape once, reuse it everywhere.

**Why it is needed:** exam questions are variations of these patterns. Recognising WHICH pattern a question uses is half the answer: a double call means tree thinking and call counting; a shrinking pair means Euclid; 'solve for n' from 'solve for n-1' means the factorial shape.

**How it works:** each pattern below gives its rule, its code and its cost. The rule is what you actually use in the exam - the code only proves the rule works.

**Simple example:** the four working code blocks below - one per pattern - are this section's examples; each is the pattern's smallest complete form, with its expected values stated next to it.

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Fibonacci numbers** | the sequence 0, 1, 1, 2, 3, 5, 8, ...; each number is the sum of the two before it. |
| **Euclid's rule** | the greatest common divisor rule gcd(a, b) = gcd(b, a mod b); the chain ends at gcd(a, 0) = a. |
| **mod (modulo)** | the remainder after division: 17 mod 5 = 2. |
| **Recurrence** | a rule that defines a value from smaller values, e.g. T(n) = 2*T(n-1) + 1. |
| **Tower of Hanoi** | the puzzle of moving n disks from one peg to another, one disk at a time, never putting a bigger disk on a smaller one. |
| **Divide and conquer** | solving a big problem by solving smaller copies and combining - Fibonacci shape it is not (it recomputes); this idea returns in the Algorithms subject. |
| **Overlapping subproblems** | when the same smaller call is made again and again (naive Fibonacci); avoiding them (by storing answers) is 'memoisation', a later-subject idea. |

**Pattern 1 - Fibonacci (two recursive calls):** rule: F(0) = 0, F(1) = 1, and F(n) = F(n-1) + F(n-2) for n >= 2. The code follows the definition exactly.

**Code:**

```text
int fib(int n) {
    if (n <= 1)                 /* base cases 0 and 1 */
        return n;
    return fib(n - 1) + fib(n - 2);
}
/* fib(6) = 8; the sequence: 0 1 1 2 3 5 8 */
```

The cost: the tree of fib(6) has 25 calls, and fib(5) has 15 - roughly doubling each step, which is the sign of exponential work, written O(2^n) in words: 'growth like 2 to the power n'. For counting questions use the exact chain 1, 1, 3, 5, 9, 15, 25 for n = 0..6.

**Pattern 2 - Euclid's gcd (two shrinking numbers):** rule: gcd(a, b) = gcd(b, a mod b), until the second number is 0; then the answer is the first number. Each step makes the numbers smaller fast.

**Code:**

```text
int gcd(int a, int b) {
    if (b == 0)
        return a;               /* base case        */
    return gcd(b, a % b);        /* recursive case   */
}
```

**Solved example - gcd(48, 18), step by step:** worked slowly, step by step.

1. Start: a = 48, b = 18. The second number is not 0, so apply the rule.
2. gcd(48, 18) = gcd(18, 48 mod 18) = gcd(18, 12), because 48 = 2*18 + 12.
3. gcd(18, 12) = gcd(12, 18 mod 12) = gcd(12, 6), because 18 = 1*12 + 6.
4. gcd(12, 6) = gcd(6, 12 mod 6) = gcd(6, 0), because 12 = 2*6 + 0.
5. Now b = 0: the base case answers a = 6.
6. Final answer: gcd(48, 18) = 6, in four applications of the rule. Each pair shrinks quickly, which is why this gcd is fast - about logarithmic, O(log n).

**Pattern 3 - power (multiply on the way up):** rule: power(m, 0) = 1 (base), and power(m, n) = m * power(m, n - 1). It is the factorial shape with multiplication by m instead of by n - same skeleton, different base value.

**Code:**

```text
int power(int m, int n) {
    if (n == 0)
        return 1;
    return m * power(m, n - 1);
}
/* power(2, 10) = 1024; depth = 10 frames */
```

**Pattern 4 - the tower of Hanoi (and its formula, derived):** rule: to move n disks from a start peg to a goal peg using a spare peg - first move the top n-1 disks to the spare, then move the biggest disk to the goal, then move the n-1 disks from the spare onto the goal. Three steps, two of them smaller versions of the same puzzle.

**Code (print each disk move):**

```text
void hanoi(int n, char from, char to, char spare) {
    if (n == 1) {                       /* base: one disk     */
        printf("move disk 1: %c -> %c\n", from, to);
        return;
    }
    hanoi(n - 1, from, spare, to);      /* step 1: park n-1  */
    printf("move disk %d: %c -> %c\n", n, from, to);  /* step 2 */
    hanoi(n - 1, spare, to, from);      /* step 3: un-park   */
}
```

**Solved example - deriving T(n) = 2^n - 1 (step by step):** worked slowly, step by step.

1. Let T(n) be the number of moves for n disks. T(1) = 1: a single disk moves once.
2. For n disks the rule makes: one move of the big disk, plus two complete (n-1)-disk puzzles. So T(n) = T(n-1) + 1 + T(n-1) = 2*T(n-1) + 1.
3. Build small cases from the recurrence: T(1) = 1; T(2) = 2*1 + 1 = 3; T(3) = 2*3 + 1 = 7; T(4) = 2*7 + 1 = 15; T(5) = 31.
4. Guess the closed form: each value is one less than a power of two - 1, 3, 7, 15, 31 match 2^1-1, 2^2-1, 2^3-1, 2^4-1, 2^5-1.
5. Check the guess against the recurrence: if T(n-1) = 2^(n-1) - 1, then T(n) = 2*(2^(n-1) - 1) + 1 = 2^n - 2 + 1 = 2^n - 1. The guess survives, so it is proved.
6. Final answer: T(n) = 2^n - 1 - for example 31 moves for 5 disks, 1023 for 10. This doubling is why Hanoi is the classic story of exponential work, O(2^n).

**GATE-level points:** what the exam does with this topic.

- Know the pattern list by name: countdown/factorial (one call, combine on return), Fibonacci (two calls, count the tree), gcd (pair shrinks), power (factorial shape), Hanoi (recurrence 2*T(n-1)+1).
- Fibonacci call counts: 1, 1, 3, 5, 9, 15, 25 for n = 0..6 - both the sequence and the rule C(n) = C(n-1)+C(n-2)+1 are worth memorising.
- Hanoi move counts: 1, 3, 7, 15, 31, 63, ..., 2^n - 1 - asked directly and inside true/false options ('64 disks take 2^64 - 1 moves' - true).
- gcd questions are arithmetic traces: apply gcd(a,b) = gcd(b, a mod b) and count the steps; the answer is the last non-zero first number.

**Common mistakes:** avoid these and half the wrong options die.

- Mixing up Fibonacci the sequence (0, 1, 1, 2, 3, 5, ...) with the call-count sequence (1, 1, 3, 5, 9, ...) - they are different lists.
- Writing Hanoi moves as 2^n instead of 2^n - 1 - the minus one is exactly the wrong option the exam offers.
- Forgetting the gcd base case is 'second number 0' and trying to stop when the numbers are equal.
- Calling power(m, 0) anything other than 1 - the base of all powers is 1, never 0.

> **Quick revision:** *Patterns: factorial/power = one call, combine on the way up; Fibonacci = two calls, count with the tree (1, 1, 3, 5, 9, 15); gcd(a,b) = gcd(b, a mod b) down to gcd(a,0)=a; Hanoi T(n) = 2*T(n-1)+1 = 2^n - 1. Recognise the pattern first, then answer with its rule.*

## Section 2.6 - Recursion versus Iteration

Every recursion can be rewritten as a loop, and every loop as a recursion. The last lesson of the chapter explains when each is the better tool - and the special form of recursion, tail recursion, that sits exactly between them.

**What it means:** iteration (a loop) repeats a block by jumping back to its start; recursion repeats by calling itself. Both repeat work; they differ in how they remember where they are.

**Why it is needed:** choosing badly costs real money: a recursion where a loop belongs wastes stack memory and can crash; a loop where recursion belongs (like tree traversal) produces tangled code that is slow to write and hard to get right.

**How it works:** the loop keeps its state in ordinary variables; the recursion keeps it in stack frames. The comparison table gives the full picture, and the example below shows the same sum computed both ways.

| Aspect | Iteration (loop) | Recursion |
| --- | --- | --- |
| How it repeats | jumps back to the start of the block | calls itself, pushing a new frame each time |
| Memory | a few variables - constant extra memory | one frame per open call - grows with depth |
| Danger | wrong condition -> infinite loop (runs forever, no crash) | no base case -> stack overflow (crash) |
| Best for | simple counting and accumulation: sum, max, scan every item | problems self-similar by shape: trees, divide and conquer, Hanoi |
| Speed | no call overhead - slightly faster | call and frame overhead - slightly slower |
| Code size | sometimes longer | often shorter and closer to the definition |

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Iteration** | repetition by a loop (for, while, do-while). |
| **State** | the set of values that describes where a computation is; a loop keeps it in variables, a recursion in frames. |
| **Tail recursion** | the form where the recursive call is the function's LAST operation - nothing is left to do after it returns. |
| **Tail-call optimisation** | a compiler trick that reuses the frame of a tail-recursive call, turning it effectively into a loop (not guaranteed - assume it does NOT happen unless told). |
| **Accumulator** | a parameter that carries the running result, the usual way to make a recursion tail-recursive. |

**Simple example:** the same job both ways. Logic first: sum 1..n by counting upward with a running total (loop), or by trusting sum(n-1) and adding n (recursion).

**Code:**

```text
int sum_loop(int n) {          /* iterative */
    int s = 0;
    for (int i = 1; i <= n; i++)
        s += i;
    return s;
}

int sum_rec(int n) {           /* recursive */
    if (n == 0)
        return 0;
    return n + sum_rec(n - 1);
}
/* both return 15 for n = 5 */
```

- The loop version keeps its running total in one variable s and never calls anything - constant extra memory.
- The recursive version keeps five partial sums in five frames (for n = 5) - memory grows with n.
- Both compute 15; the choice is about memory and clarity, never about the answer.

**Solved example - recognising tail recursion:** worked slowly, step by step.

1. Question: which of these is tail recursive?  (i) return n + f(n-1);   (ii) return f(n-1);   (iii) return f(n-1) * n;
2. The test: after the recursive call returns, does anything still have to happen before the function can return?
3. (i): after f(n-1) answers, n must still be ADDED - work remains after the call, so it is NOT tail recursive.
4. (ii): after f(n-1) answers, its answer is returned as is - nothing remains - this IS tail recursive.
5. (iii): after the call, the result must still be MULTIPLIED by n - not tail recursive.
6. Final answer: only (ii). Making (i) tail recursive needs an accumulator parameter that carries the running total into the call - then the call can be the last act.

**GATE-level points:** what the exam does with this topic.

- Expect one comparison question of this type: 'which is true about recursion vs iteration?' - the safe true statements are: recursion uses more memory (frames), every recursion can be converted to iteration, and deep recursion risks stack overflow.
- 'Which function is tail recursive?' is a recurring one-mark question - apply the nothing-remains-after-the-call test.
- Costs to quote: loop over n items = O(n) time with constant extra space; the same as recursion in TIME, but recursion adds O(n) space for frames (depth n).

**Common mistakes:** avoid these and half the wrong options die.

- Claiming recursion is always slower or always clearer - it depends on the problem's shape; the table is the answer.
- Believing tail recursion is guaranteed to become a loop - the standard does not promise it; assume frames are still spent.
- Converting recursion to iteration by deleting the base case - the base case becomes the loop's stopping condition, it never disappears.
- Forgetting that an infinite loop just runs forever while infinite recursion crashes - the exam words the difference exactly this way.

> **Quick revision:** *Loop = repetition with variables, constant space, infinite-loop risk. Recursion = repetition with frames, space that grows with depth, stack-overflow risk. Choose recursion for self-similar shapes (trees, Hanoi, divide and conquer); tail recursion (call is the last act) is the loop-shaped recursion, convertible with an accumulator.*

## Chapter 2 Summary and Revision

The chapter in one place: definitions collected from all six lessons, the formulas that settle exam questions, the core concepts, the common mistakes, the GATE notes, and ten practice questions of mixed difficulty. Full step-by-step solutions are the next project step.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Function** | a named block of code that does one job and may return a result. |
| **Prototype (declaration)** | a one-line promise of the function's shape, ending with a semicolon: int max(int a, int b); |
| **Definition** | the function's actual body - the code that runs when it is called. |
| **Call** | writing the function name with arguments; the program jumps into the body and comes back when it returns. |
| **Parameter** | the input variable named inside the function's brackets (a and b above). |
| **Argument** | the real value you send in a call (7 and 9 above). |
| **Return type** | the type of the value the function hands back; void means it hands back nothing. |
| **return statement** | ends the function immediately and hands back the value; control returns to the caller. |
| **Pass by value** | C copies each argument into its parameter: the function works on the COPY, never on the caller's original. |
| **Local variable** | a variable created inside a function; it is born at the call and dies when the function returns. |
| **Call stack** | the pile of frames of all currently running calls; it grows on calls and shrinks on returns. |
| **Frame (activation record)** | one call's private area: parameters, local variables and the return address. |
| **Return address** | the exact line where execution continues after the call ends. |
| **Push and pop** | add a frame on top (call) and remove the top frame (return). |
| **LIFO** | last in, first out - the rule of stacks: the most recent call finishes first. |
| **Stack overflow** | the crash when the stack grows beyond its memory limit - the fate of recursion without a base case. |
| **Recursion** | a technique where a function calls itself on a smaller input. |
| **Base case** | the input whose answer is returned directly, without recursion - the stopping condition. |
| **Recursive case** | the rule that builds the answer from a recursive call on a smaller input. |
| **Winding phase** | the phase of new calls going deeper (frames being pushed). |
| **Unwinding phase** | the phase of returns coming back (frames popping, answers combining). |
| **Infinite recursion** | calls that never reach a base case - the stack fills up and the program crashes (stack overflow). |
| **Trace** | a written, step-by-step record of a run: calls, prints, returns. |
| **Call stack picture** | the stack drawn as lines, one per open frame, deepest at the bottom. |
| **Recursion tree** | a diagram with one node per function call; an arrow from each call to the calls it makes; total nodes = total calls. |
| **Winding order** | the order of events while calls are being made (top of the recursion down to the base case). |
| **Unwinding order** | the order of events while returns are coming back (base case up to the first call). |
| **Call count** | the total number of times the function runs, including base-case calls; count the tree nodes. |
| **Fibonacci numbers** | the sequence 0, 1, 1, 2, 3, 5, 8, ...; each number is the sum of the two before it. |
| **Euclid's rule** | the greatest common divisor rule gcd(a, b) = gcd(b, a mod b); the chain ends at gcd(a, 0) = a. |
| **mod (modulo)** | the remainder after division: 17 mod 5 = 2. |
| **Recurrence** | a rule that defines a value from smaller values, e.g. T(n) = 2*T(n-1) + 1. |
| **Tower of Hanoi** | the puzzle of moving n disks from one peg to another, one disk at a time, never putting a bigger disk on a smaller one. |
| **Divide and conquer** | solving a big problem by solving smaller copies and combining - Fibonacci shape it is not (it recomputes); this idea returns in the Algorithms subject. |
| **Overlapping subproblems** | when the same smaller call is made again and again (naive Fibonacci); avoiding them (by storing answers) is 'memoisation', a later-subject idea. |
| **Iteration** | repetition by a loop (for, while, do-while). |
| **State** | the set of values that describes where a computation is; a loop keeps it in variables, a recursion in frames. |
| **Tail recursion** | the form where the recursive call is the function's LAST operation - nothing is left to do after it returns. |
| **Tail-call optimisation** | a compiler trick that reuses the frame of a tail-recursive call, turning it effectively into a loop (not guaranteed - assume it does NOT happen unless told). |
| **Accumulator** | a parameter that carries the running result, the usual way to make a recursion tail-recursive. |
| **Recursion (official topic)** | a function calling itself on smaller inputs until a base case - the syllabus topic of this chapter. |
| **Activation record** | another name for a frame - one call's parameters, locals and return address on the call stack. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Every recursion = base case + recursive case** | the base case answers directly; the recursive case must shrink the input and must land exactly on the base case. |
| **Pass by value: parameters are copies** | a function cannot change the caller's variables through plain parameters - why swap fails. |
| **Stack depth = longest chain of open frames** | recursion shrinking n by 1 gives depth about n; depth counts simultaneous frames, not total calls. |
| **Print BEFORE the recursive call = winding order (largest first); print AFTER = unwinding order (smallest first)** | one moved line reverses the output - the most tested recursion fact. |
| **Hanoi: T(1) = 1 and T(n) = 2*T(n-1) + 1, so T(n) = 2^n - 1 moves** | build the small cases 1, 3, 7, 15, 31 and double-plus-one from there. |
| **Naive Fibonacci call count: C(n) = C(n-1) + C(n-2) + 1, with C(0) = C(1) = 1** | gives 1, 1, 3, 5, 9, 15, ... for n = 0, 1, 2, 3, 4, 5; also equals 2*F(n+1) - 1. |
| **Euclid: gcd(a, b) = gcd(b, a mod b), ending at gcd(a, 0) = a** | each step shrinks the numbers fast; example gcd(48, 18) = 6. |
| **First executed return ends the function** | a function returns at its first taken return - later ones are dead code. |

### Important concepts

- A function is a named, reusable block: prototype promises the shape, definition supplies the body, calls supply arguments.
- Arguments are copied into parameters (pass by value); the caller's originals are untouchable without pointers (Chapter 3).
- Every call pushes a frame; every return pops it; only the top frame runs - drawing the stack turns recursion into bookkeeping.
- A correct recursion has a reachable base case and a recursive case that strictly shrinks the input.
- The winding phase pushes frames and defers the work; the unwinding phase pops frames and combines answers.
- Print placement decides output order: before the call prints on the way down, after the call prints on the way up.
- Classic patterns worth memorising: factorial, countdown, Fibonacci, Euclid's gcd, power, tower of Hanoi.
- Recursion costs stack frames; iteration costs none - choose recursion when the problem itself is recursive (trees, divide and conquer).
- Tail recursion (the recursive call is the last operation) is the form a compiler can turn back into a loop.

### Common mistakes

- Expecting a function to change the caller's variables through its parameters - it only has copies.
- Forgetting the return statement in a non-void function - the returned value is then garbage.
- Calling a function before any prototype or definition of it appears - a compile error.
- Using a function's local variable after the call - locals die when the function returns.
- Thinking a returned function's variables are still somewhere - its frame is gone, its locals are gone.
- Confusing the call stack (frames) with memory in general - the heap of Chapter 3 is a different area.
- Counting total calls when the question asks for stack depth - depth is simultaneous frames, not total.
- No base case at all - every call makes another call until the stack overflows.
- Stepping over the base case (n - 2 with base 0, as above) - moving toward it is not enough; you must LAND on it.
- Forgetting the return in the base case branch - the value returned is then garbage.
- Writing the recursion as fact(n - 1) * n and worrying about order - the product is the same; what matters is that n shrinks.
- Reading the code top-to-bottom and assuming prints happen in written order - the CALL between two prints splits them into two phases.
- Forgetting that base-case calls also count as calls - every node in the tree counts.
- Confusing total calls (all nodes) with stack depth (longest chain) - they differ, and options include both.
- Skipping the writing - mental traces of double recursion are where mistakes are born; the tree is faster than the regret.
- Mixing up Fibonacci the sequence (0, 1, 1, 2, 3, 5, ...) with the call-count sequence (1, 1, 3, 5, 9, ...) - they are different lists.
- Writing Hanoi moves as 2^n instead of 2^n - 1 - the minus one is exactly the wrong option the exam offers.
- Forgetting the gcd base case is 'second number 0' and trying to stop when the numbers are equal.
- Calling power(m, 0) anything other than 1 - the base of all powers is 1, never 0.
- Claiming recursion is always slower or always clearer - it depends on the problem's shape; the table is the answer.
- Believing tail recursion is guaranteed to become a loop - the standard does not promise it; assume frames are still spent.
- Converting recursion to iteration by deleting the base case - the base case becomes the loop's stopping condition, it never disappears.
- Forgetting that an infinite loop just runs forever while infinite recursion crashes - the exam words the difference exactly this way.
- Answering a recursion question by staring - always draw the stack or the recursion tree before choosing an option.

### GATE examination notes

- The four standard recursion question shapes: what does it print, how many total calls, maximum stack depth, which line fixes the base case - practise each shape separately.
- Call counting is safest with the recursion tree: one node per call, leaves are base cases; count the nodes.
- For 'how many calls' with Fibonacci-style double recursion, build the small cases (1, 3, 5, 9, 15) and extend by C(n) = C(n-1) + C(n-2) + 1.
- Hanoi move counts 2^n - 1 appear both directly and inside 'which of these is true' options - know 1, 3, 7, 15, 31, 63 by heart.
- Exam recursion is short (3-8 lines); if your drawing is getting long, you have misread which line executes first - restart the trace.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) What is the role of the base case in a recursive function?

- (A) it makes the function faster
- (B) it stops the recursion by returning directly
- (C) it stores the return address
- (D) it allocates the frame

**Q2.** (E) With the factorial of Section 2.3 (base n <= 1 returns 1), what does fact(5) return?

- (A) 24
- (B) 60
- (C) 120
- (D) 720

**Q3.** (M) What does this print?

- (A) 3 2 1
- (B) 1 2 3
- (C) 3 3 3
- (D) 1 1 1

```text
void f(int n) {
    if (n == 0) return;
    f(n - 1);
    printf("%d ", n);
}
/* call: f(3); */
```

**Q4.** (M) How many total calls are made by the naive Fibonacci fib(3) (base cases fib(0) and fib(1) return without recursion)?

- (A) 3
- (B) 5
- (C) 7
- (D) 9

**Q5.** (M) How many moves does the tower of Hanoi need for 5 disks?

- (A) 16
- (B) 25
- (C) 31
- (D) 32

**Q6.** (M) Using Euclid's rule gcd(a, b) = gcd(b, a mod b) until the second number is 0, what is gcd(48, 18)?

- (A) 2
- (B) 3
- (C) 6
- (D) 12

**Q7.** (H) Not counting main, what is the maximum number of stack frames open at once during fact(5) (which reduces n by 1, base n <= 1)?

- (A) 4
- (B) 5
- (C) 6
- (D) 120

**Q8.** (M) After the swap attempt of Section 2.1 (x = 3, y = 4), what does the printf show?

- (A) x = 4, y = 3
- (B) x = 3, y = 4
- (C) x = 0, y = 0
- (D) no output - compile error

**Q9.** (H) What does this print?

- (A) 2 1
- (B) 2 1 1 2
- (C) 1 2 2 1
- (D) 2 2 1 1

```text
void f(int n) {
    if (n == 0) return;
    printf("%d ", n);
    f(n - 1);
    printf("%d ", n);
}
/* call: f(2); */
```

**Q10.** (H) Which of these functions is tail recursive?

- (A) int f(int n){ if(n==0) return 0; return n + f(n-1); }
- (B) int f(int n){ if(n==0) return 0; return f(n-1); }
- (C) int f(int n){ if(n==0) return 0; return f(n-1) * n; }
- (D) int f(int n){ if(n==0) return 0; return n * f(n - 1); }

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | the base case is the case answered without any further call - the stopping condition. |
| 2 | **C** | 5*4*3*2*1 = 120. |
| 3 | **B** | the print sits AFTER the recursive call, so values print on the way back up (unwinding), smallest first. |
| 4 | **B** | C(3) = C(2) + C(1) + 1 = 3 + 1 + 1 = 5 calls. |
| 5 | **C** | 2^5 - 1 = 31. |
| 6 | **C** | gcd(48,18) -> gcd(18,12) -> gcd(12,6) -> gcd(6,0) = 6. |
| 7 | **B** | frames for fact(5), fact(4), fact(3), fact(2), fact(1) - five frames at the deepest point. |
| 8 | **B** | pass by value: the function swapped copies, so x and y are unchanged. |
| 9 | **B** | winding prints 2 then 1; unwinding prints 1 then 2. |
| 10 | **B** | tail recursion = the recursive call is the very last operation, with nothing left to do after it returns. |

</details>
