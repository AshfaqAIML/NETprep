# Part A Closing Practice Set - The C Language

*The C Language - Mixed Code Tracing under Time*

Part A built the machine-room skills: reading C expression by expression (Chapter 1), following calls and recursion (Chapter 2), and watching values move through pointers and memory (Chapter 3). This closing set drills exactly that: every question is a short C program or fragment, and the job is to trace it to its output - on paper, against the clock.

The questions follow the chapter-end format: multiple choice with exactly one correct option, difficulty marked as (E) easy, (M) moderate or (H) hard. Nothing needs a computer; everything can be checked by hand. That is the whole point of tracing practice - the eye learns to execute the code.

## How to use this set

- Work on paper, in one sitting, closed book - about 75 minutes for all 30 questions (two and a half minutes each: this set is timed training, not casual reading).
- Mark yourself GATE-style: +1 per correct answer, -1/3 per wrong answer, 0 for unattempted.
- Trace honestly: write the variable values after each statement. Speed comes from the same hand that traces slowly today.
- Attempt every question before opening the answer key; the -1/3 penalty is part of the training against guessing.
- After marking, read the one-line reason for EVERY question: each names the exact rule or step that decided the output.
- Use the topic column of the key to find your weak chapter, then return to that chapter's Quick revision boxes and solved examples before retrying.

## The Thirty Questions

Topics are deliberately interleaved: C basics, functions and recursion, pointers and memory. Difficulty markers: (E) easy, (M) moderate, (H) hard. Exactly one option is correct.

**Q1.** (E) *Ch 1 - Starting with C*

What does this program print?

```text
int main() {
    int a = 7 / 2;
    printf("%d", a);
    return 0;
}
```

- (A) 3.5
- (B) 3
- (C) 4
- (D) 3.0

<details><summary><b>Answer</b></summary>

**B** — integer division truncates: 7/2 is 3, not 3.5.

</details>

**Q2.** (E) *Ch 2 - Functions and Recursion*

What does this program print?

```text
int twice(int x) { return 2 * x; }

int main() {
    printf("%d", twice(twice(3)));
    return 0;
}
```

- (A) 6
- (B) 9
- (C) 12
- (D) 8

<details><summary><b>Answer</b></summary>

**C** — inner call 2*3 = 6, outer call 2*6 = 12.

</details>

**Q3.** (M) *Ch 3 - Pointers, Arrays and Memory*

What does this program print?

```text
int main() {
    int a = 3;
    int *p = &a, *q = &a;
    *p += 1;
    *q += 2;
    printf("%d", a);
    return 0;
}
```

- (A) 3
- (B) 4
- (C) 5
- (D) 6

<details><summary><b>Answer</b></summary>

**D** — both pointers aim at one box: 3 + 1 + 2 = 6.

</details>

**Q4.** (M) *Ch 1 - Starting with C*

What does this program print?

```text
int main() {
    int x = 2 + 3 * 4 - 6 / 2;
    printf("%d", x);
    return 0;
}
```

- (A) 11
- (B) 14
- (C) 7
- (D) 17

<details><summary><b>Answer</b></summary>

**A** — precedence: 2 + 12 - 3 = 11.

</details>

**Q5.** (M) *Ch 2 - Functions and Recursion*

What does this program print?

```text
void f(int n) {
    if (n == 0) return;
    printf("%d ", n);
    f(n - 1);
}

int main() {
    f(3);
    return 0;
}
```

- (A) 3 2 1
- (B) 1 2 3
- (C) 3 3 3
- (D) 1 1 1

<details><summary><b>Answer</b></summary>

**A** — print happens while winding (before the call): 3, 2, 1.

</details>

**Q6.** (M) *Ch 3 - Pointers, Arrays and Memory*

What does this program print?

```text
int main() {
    int arr[4] = {10, 20, 30, 40};
    printf("%d", *(arr + 2));
    return 0;
}
```

- (A) 20
- (B) 30
- (C) 22
- (D) 60

<details><summary><b>Answer</b></summary>

**B** — *(arr + 2) is arr[2]: pointer arithmetic in elements, not bytes.

</details>

**Q7.** (E) *Ch 1 - Starting with C*

What is the value of 17 % 5?

- (A) 3
- (B) 3.4
- (C) 2
- (D) 0

<details><summary><b>Answer</b></summary>

**C** — 17 = 3*5 + 2: the remainder is 2.

</details>

**Q8.** (E) *Ch 2 - Functions and Recursion*

What does this program print?

```text
void f(int x) { x = 99; }

int main() {
    int a = 5;
    f(a);
    printf("%d", a);
    return 0;
}
```

- (A) 99
- (B) garbage value
- (C) compile error
- (D) 5

<details><summary><b>Answer</b></summary>

**D** — call by value: f receives a COPY, so a never changes.

</details>

**Q9.** (M) *Ch 3 - Pointers, Arrays and Memory*

What does this program print?

```text
int main() {
    char s[] = "abc";
    printf("%d %d", (int)sizeof(s), (int)strlen(s));
    return 0;
}
```

- (A) 3 3
- (B) 4 4
- (C) 3 4
- (D) 4 3

<details><summary><b>Answer</b></summary>

**D** — sizeof counts the \0 terminator (4); strlen stops before it (3).

</details>

**Q10.** (H) *Ch 1 - Starting with C*

What does this program print?

```text
int main() {
    int n = 2, s = 0;
    switch (n) {
        case 1: s += 1;
        case 2: s += 2;
        case 3: s += 3; break;
        case 4: s += 4;
    }
    printf("%d", s);
    return 0;
}
```

- (A) 2
- (B) 5
- (C) 6
- (D) 9

<details><summary><b>Answer</b></summary>

**B** — matches case 2, falls into case 3 (no break after 2): 2 + 3 = 5.

</details>

**Q11.** (M) *Ch 2 - Functions and Recursion*

What does this program print?

```text
void f(int n) {
    if (n == 0) return;
    f(n - 1);
    printf("%d ", n);
}

int main() {
    f(3);
    return 0;
}
```

- (A) 1 2 3
- (B) 3 2 1
- (C) 0 1 2
- (D) 2 1 0

<details><summary><b>Answer</b></summary>

**A** — print happens while unwinding (after the call): 1, 2, 3.

</details>

**Q12.** (M) *Ch 3 - Pointers, Arrays and Memory*

What does this program print?

```text
void swap(int *x, int *y) {
    int t = *x;
    *x = *y;
    *y = t;
}

int main() {
    int a = 2, b = 7;
    swap(&a, &b);
    printf("%d %d", a, b);
    return 0;
}
```

- (A) 2 7
- (B) 7 7
- (C) 7 2
- (D) 2 2

<details><summary><b>Answer</b></summary>

**C** — the pointers pass the ADDRESSES, so the swap reaches the caller's boxes.

</details>

**Q13.** (M) *Ch 1 - Starting with C*

What does this program print?

```text
int main() {
    int i = 5;
    int j = i++;
    int k = ++i;
    printf("%d %d %d", i, j, k);
    return 0;
}
```

- (A) 6 5 7
- (B) 7 5 7
- (C) 5 5 7
- (D) 7 6 7

<details><summary><b>Answer</b></summary>

**B** — j takes 5 (then i = 6); ++i makes i = 7 and k = 7.

</details>

**Q14.** (H) *Ch 2 - Functions and Recursion*

What does this program print?

```text
int calls = 0;

int fib(int n) {
    calls++;
    if (n <= 1) return n;
    return fib(n - 1) + fib(n - 2);
}

int main() {
    fib(3);
    printf("%d", calls);
    return 0;
}
```

- (A) 3
- (B) 4
- (C) 5
- (D) 7

<details><summary><b>Answer</b></summary>

**C** — call tree: fib(3), fib(2), fib(1), fib(1), fib(0) - 5 entries.

</details>

**Q15.** (H) *Ch 3 - Pointers, Arrays and Memory*

What does this program print?

```text
int main() {
    int arr[5] = {1, 2, 3, 4, 5};
    int *p = arr + 1;
    printf("%d", *(p + 2));
    return 0;
}
```

- (A) 3
- (B) 5
- (C) 2
- (D) 4

<details><summary><b>Answer</b></summary>

**D** — p = arr[1]; p + 2 = arr[3] = 4.

</details>

**Q16.** (M) *Ch 1 - Starting with C*

What does this program print?

```text
int main() {
    int x = 0, y = 5;
    if (x != 0 && ++y > 5)
        printf("%d", y + 1);
    else
        printf("%d", y);
    return 0;
}
```

- (A) 6
- (B) 5
- (C) 0
- (D) 1

<details><summary><b>Answer</b></summary>

**B** — short-circuit: x != 0 is false, so ++y never runs; y stays 5.

</details>

**Q17.** (M) *Ch 2 - Functions and Recursion*

The function below is called as gcd(48, 18). What is the FIRST recursive call it makes?

```text
int gcd(int a, int b) {
    if (b == 0) return a;
    return gcd(b, a % b);
}
```

- (A) gcd(48, 18)
- (B) gcd(18, 12)
- (C) gcd(12, 18)
- (D) gcd(18, 48)

<details><summary><b>Answer</b></summary>

**B** — the next call is gcd(b, a % b) = gcd(18, 48 % 18 = 12).

</details>

**Q18.** (M) *Ch 3 - Pointers, Arrays and Memory*

What does this program print?

```text
int main() {
    int a = 1, b = 2;
    int *p = &a;
    p = &b;
    *p = 9;
    printf("%d %d", a, b);
    return 0;
}
```

- (A) 9 2
- (B) 1 2
- (C) 1 9
- (D) 9 9

<details><summary><b>Answer</b></summary>

**C** — p is re-targeted to b; writing *p touches b only: a = 1, b = 9.

</details>

**Q19.** (E) *Ch 1 - Starting with C*

What does this program print?

```text
int main() {
    char c = 'A' + 2;
    printf("%c", c);
    return 0;
}
```

- (A) A
- (B) B
- (C) C
- (D) E

<details><summary><b>Answer</b></summary>

**C** — char arithmetic: 'A' + 2 has the code of 'C'.

</details>

**Q20.** (M) *Ch 2 - Functions and Recursion*

The Tower of Hanoi is solved optimally with 3 disks. How many disk moves does that take?

- (A) 6
- (B) 7
- (C) 8
- (D) 9

<details><summary><b>Answer</b></summary>

**B** — Hanoi moves = 2^n - 1 = 2^3 - 1 = 7.

</details>

**Q21.** (E) *Ch 3 - Pointers, Arrays and Memory*

What does this program print?

```text
int main() {
    int a = 10;
    int *p = &a;
    *p = *p + 5;
    printf("%d", a);
    return 0;
}
```

- (A) 15
- (B) 10
- (C) 5
- (D) an address

<details><summary><b>Answer</b></summary>

**A** — *p is a: the write goes through the pointer into the box: 10 + 5 = 15.

</details>

**Q22.** (M) *Ch 1 - Starting with C*

What does this program print? (Count the spaces carefully.)

```text
int main() {
    printf("[%5d]", 42);
    return 0;
}
```

- (A) [42   ]
- (B) [  42]
- (C) [   42]
- (D) [42]

<details><summary><b>Answer</b></summary>

**C** — field width 5: 42 is right-aligned, padded with 3 spaces on the left.

</details>

**Q23.** (M) *Ch 2 - Functions and Recursion*

What does this program print?

```text
int sq(int n) { return n * n; }

int main() {
    printf("%d", sq(3) + sq(2));
    return 0;
}
```

- (A) 13
- (B) 25
- (C) 12
- (D) 9

<details><summary><b>Answer</b></summary>

**A** — 9 + 4 = 13 - both calls return before the addition.

</details>

**Q24.** (H) *Ch 3 - Pointers, Arrays and Memory*

What does this program print?

```text
int main() {
    char s[6] = "gate";
    s[2] = '\0';
    printf("%d", (int)strlen(s));
    return 0;
}
```

- (A) 4
- (B) 6
- (C) 3
- (D) 2

<details><summary><b>Answer</b></summary>

**D** — strlen stops at the first \0: only "ga" counts, so 2.

</details>

**Q25.** (M) *Ch 1 - Starting with C*

What does this program print?

```text
int main() {
    int x = 5;
    if (x = 0)
        printf("A");
    else
        printf("B");
    return 0;
}
```

- (A) A
- (B) compile error
- (C) infinite loop
- (D) B

<details><summary><b>Answer</b></summary>

**D** — = stores 0 into x, the condition is 0 (false) - so the else branch prints B.

</details>

**Q26.** (M) *Ch 3 - Pointers, Arrays and Memory*

What does this program print?

```text
int main() {
    int a[3] = {1, 2, 3};
    int *p = a;
    *(p + 1) = *(p + 2);
    printf("%d %d %d", a[0], a[1], a[2]);
    return 0;
}
```

- (A) 1 2 3
- (B) 1 3 3
- (C) 3 3 3
- (D) 1 3 2

<details><summary><b>Answer</b></summary>

**B** — a[1] = a[2]: the middle slot becomes 3 - the array itself changed.

</details>

**Q27.** (M) *Ch 1 - Starting with C*

What does this program print? (Watch the indentation of the first else.)

```text
int main() {
    int a = 15;
    if (a > 10)
        if (a > 20)
            printf("X");
    else
        printf("Y");
    else
        printf("Z");
    return 0;
}
```

- (A) X
- (B) Z
- (C) Y
- (D) compile error

<details><summary><b>Answer</b></summary>

**C** — the else pairs with the NEAREST if (a > 20) despite the indentation; 15 > 20 is false, so Y prints.

</details>

**Q28.** (H) *Ch 3 - Pointers, Arrays and Memory*

What does this program print?

```text
int main() {
    char s[] = "abcd";
    char *p = s;
    int n = 0;
    while (*p) {
        n++;
        p++;
    }
    printf("%d", n);
    return 0;
}
```

- (A) 4
- (B) 3
- (C) 5
- (D) runs forever

<details><summary><b>Answer</b></summary>

**A** — *p is the \0 at the end: the loop counts exactly the 4 real characters.

</details>

**Q29.** (H) *Ch 2 - Functions and Recursion*

What does this program print?

```text
int f(int n) {
    if (n <= 0) return 1;
    return 2 * f(n - 1);
}

int main() {
    printf("%d", f(4));
    return 0;
}
```

- (A) 8
- (B) 32
- (C) 4
- (D) 16

<details><summary><b>Answer</b></summary>

**D** — each level doubles: 2^4 = 16.

</details>

**Q30.** (M) *Ch 2 - Functions and Recursion*

What does this program print?

```text
int f(int n) {
    if (n > 2) return f(n - 1) + f(n - 2);
    return n;
}

int main() {
    printf("%d", f(4));
    return 0;
}
```

- (A) 3
- (B) 4
- (C) 5
- (D) 6

<details><summary><b>Answer</b></summary>

**C** — f(4) = f(3) + f(2) = (f(2) + f(1)) + 2 = (2 + 1) + 2 = 5.

</details>

## Answer Key and Self-Assessment

Answers are hidden under each question above — click **Answer** to reveal. Score yourself below.

| Score | Verdict |
| --- | --- |
| 26 - 30 | The C core is traced fluently. Move to the full step-by-step solutions (the next project step) to polish speed and model reasoning. |
| 19 - 25 | Solid tracing. Note the topics of your wrong answers, redo those chapters' solved examples on paper, then retry the set against the clock. |
| 12 - 18 | The eye is still skipping steps. Re-read each flagged chapter's Quick revision boxes, then re-trace its solved examples line by line before retrying. |
| Below 12 | Return to Chapters 1, 2 and 3 from the start: tracing speed is built only by slow, complete traces - the clock comes later. |
