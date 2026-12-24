# Chapter 3 - Pointers, Arrays and Memory - How C Sees Memory

> Subject: Programming and Data Structures (Section 4)
> Place in the textbook: Part A, Unit A2 - The C Language
> Follows: the approved chapter structure (Step 3)
> Prepared: 15 December 2026

This chapter teaches the part of C most learners fear - and does it slowly, with a memory drawing beside every idea. Pointers are marked as a supporting detail inside the official topic 'Programming in C', but every structure later in the subject (linked lists, trees, graphs) is built from them, so they are taught completely here.

How this chapter works: eight lessons, each with defined terms, simple code, expected output and solved examples. Draw the pictures yourself as you read - in this chapter, the drawing IS the understanding. Expect to spend about double the time of Chapter 1 here; that is normal.

Prerequisites: Chapters 1-2, with loops and functions fully automatic. If function calls feel shaky, redo Section 2.1 first.

## Section 3.1 - Memory and Addresses

Everything in this chapter rests on one picture: memory as a giant row of numbered boxes. Get this picture and pointers stop being magic.

**What it means:** a computer's memory is a very long row of bytes, and every byte has a number - its address. Programs keep their variables in these bytes; a variable is a few consecutive bytes at some address.

**Why it is needed:** to say 'change the variable at this place', a program must be able to name the place. Addresses are those names. A pointer (next lesson) is simply a variable that stores such a name.

**How it works:** the operator & (read: 'address of') gives a variable's address. In the drawing below, each int owns 4 bytes, so the variables sit 4 apart - the machine chooses the numbers, and exam questions always tell you the numbers to use.

**Memory as a picture (the chapter's base diagram):**

```text
int a = 10;
int b = 20;

address:   1000        1004
           +-----------+-----------+
           | a = 10    | b = 20   |     each int = 4 bytes
           +-----------+-----------+

  &a  is 1000     ("the address of a")
  &b  is 1004
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Memory** | the computer's storage area where running programs keep their data. |
| **Byte** | 8 bits; the unit in which addresses are counted. |
| **Address** | the number of a byte in memory - the 'place' of a variable. |
| **& (address-of)** | the operator that gives the address of a variable: &a reads 'address of a'. |
| **Memory diagram** | a drawing of variables as boxes with their addresses written beside them - the tool for this whole chapter. |

**Simple example:** logic first - declare variables, then print their values with %d and their addresses with %p (the pointer-print placeholder; on the machine below the addresses come out as shown).

**Code:**

```text
#include <stdio.h>
int main() {
    int a = 10, b = 20;
    printf("values:    %d %d\n", a, b);
    printf("addresses: %p %p\n", (void*)&a, (void*)&b);
    return 0;
}
```

**Output (on this machine - yours will differ):**

```text
values:    10 20
addresses: 0x1000 0x1004
```

- The values 10 and 20 are INSIDE the boxes; the addresses 1000 and 1004 are the NUMBERS OF THE BOXES.
- Addresses print in hexadecimal (0x...); in exam questions they are given as plain numbers like 1000 - use them as given.
- Two neighbouring int variables are 4 bytes apart, because an int is 4 bytes wide.

**Solved example - reading a memory diagram:** worked slowly, step by step.

1. Question: from the diagram below, what is &x and what value is stored at address 2004?
2. **The diagram:**
    ```text
    address: 2000          2004          2008
             +--------------+--------------+
             | x = 3        | y = 8        |     (two ints)
             +--------------+--------------+
    ```
3. &x is the address of the x box: 2000.
4. The value stored AT 2004 is the value in the y box: 8 - an address names a box, the box holds the value.
5. Final answer: &x = 2000; the value at 2004 is 8. Keep the two questions apart: 'which box' versus 'what is inside'.

**GATE-level points:** what the exam does with this topic.

- Addresses themselves are almost never asked alone - they are the given information in pointer-output questions. Learn now to copy them faithfully into your memory drawing.
- When a question says 'suppose a is at 1000', every later answer is computed FROM that number - never invent your own addresses.

**Common mistakes:** avoid these and half the wrong options die.

- Confusing the value of a variable (10) with its address (1000) - one is inside the box, the other is the box's number.
- Assuming addresses are small or fixed - they are machine-chosen; questions supply them.
- Forgetting that & applies to variables, not to values: &(a+1) is meaningless and wrong.

> **Quick revision:** *Memory is a row of numbered bytes; a variable occupies some bytes at an address; &x gives x's address. Value = what is inside the box; address = the box's number. In drawings, write addresses beside the boxes and values inside them.*

## Section 3.2 - Pointers

Now the famous idea. A pointer is nothing but a variable whose content is an address - a box holding the number of another box. This lesson teaches the three skills: declaring, assigning and dereferencing.

**What it means:** a pointer variable stores the address of another variable. Declaring int *p says p will hold the address of an int. Assigning p = &a stores a's address in p. Dereferencing with *p means 'the variable at the address in p' - reach through p and touch a itself.

**Why it is needed:** three reasons that carry the whole subject: (1) functions can change the caller's variables - the swap of Chapter 2 finally works; (2) programs can request memory at run time (Section 3.7); (3) linked lists and trees are built as boxes that hold each other's addresses.

**How it works:** read every pointer line in two columns: the left side is about the pointer's own box, the right side is about the pointed-to box. The drawing below is the pattern for every pointer question you will ever meet.

**The pointer picture (draw this every time):**

```text
int a = 10;
int *p;          /* p is a box that can hold ONE address */
p = &a;          /* now p's box contains 1000            */

   p's box              a's box
  +----------+        +----------+
  |  1000    | ----->  |   10     |
  +----------+  holds  +----------+
   address 1008          address 1000

  p      = 1000   (the address p holds)
 *p      = 10     (the value in the box p points to)
 *p = 25;         (now a is 25 - we wrote THROUGH p)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Pointer** | a variable that stores the address of another variable. |
| **Declaration int *p** | creates p - a box able to hold the address of one int. Read: 'p is a pointer to int'. |
| **Assignment p = &a** | stores a's address into p; p now points at a. |
| **Dereference *p** | in an expression, *p means 'the variable p points at'; *p = 25 writes 25 into that variable. |
| **NULL** | the special pointer value meaning 'points at nothing'; dereferencing NULL crashes the program. |
| **Pointer to pointer** | a variable holding the address of a pointer: int **q; q = &p; then **q reaches a through two hops. |
| **Uninitialised pointer** | a pointer declared but never assigned - it holds garbage, and using it is undefined behaviour. |

**Simple example:** logic first - point p at a, read a through p, then write a through p. The output proves that *p IS a, seen from another door.

**Code:**

```text
#include <stdio.h>
int main() {
    int a = 10;
    int *p = &a;        /* p holds a's address       */

    printf("%d\n", a);      /* the value directly     */
    printf("%d\n", *p);     /* the value through p    */
    *p = 25;                /* writes THROUGH p into a */
    printf("%d\n", a);      /* a changed!             */
    return 0;
}
```

**Output:**

```text
10
10
25
```

- *p and a are the same box reached two ways - printing either gives the same value.
- *p = 25 does not touch p's own box; it writes into the box p points at, which is a.
- Printing p itself (not *p) would show the address, 1000 in our drawing - rarely what a question wants, always what a confused answer gives.

**Solved example - two variables, one pointer (a GATE staple):** worked slowly, step by step.

1. Question: what does this print?
2. **The program:**
    ```text
    int a = 5, b = 9;
    int *p;
    p = &a;         /* p -> a          */
    *p = 7;         /* a becomes 7     */
    p = &b;         /* p -> b now      */
    *p = 8;         /* b becomes 8     */
    printf("%d %d", a, b);
    ```
3. Draw two boxes: a = 5, b = 9. Draw p's box; after p = &a, write an arrow from p to a.
4. *p = 7: reach along the arrow into a. a = 7. (b is untouched - p points at a, not at b.)
5. p = &b: move the arrow to b. *p = 8: reach into b. b = 8.
6. Final answer: 7 8. The method is always the same: keep the arrow current, and apply every *p to whatever the arrow touches NOW.

**Solved example - the pointer that fixes swap (why pointers exist):** worked slowly, step by step.

1. Question: what does this print?
2. **The program:**
    ```text
    void swap(int *x, int *y) {
        int t = *x;
        *x = *y;
        *y = t;
    }

    int main() {
        int a = 3, b = 4;
        swap(&a, &b);
        printf("%d %d", a, b);
    }
    ```
3. The call sends the ADDRESSES &a and &b, so x holds a's address and y holds b's address.
4. t = *x: copy a's value (3) into t.
5. *x = *y: write b's value (4) through x into a. Now a = 4.
6. *y = t: write 3 through y into b. Now b = 3.
7. Final answer: 4 3 - the swap WORKS, because this time the function wrote into the caller's own boxes, not into copies. This is the exact fix promised in Section 2.1.

**GATE-level points:** what the exam does with this topic.

- Output questions with 2-4 pointer statements are the standard form - solve them with the arrow drawing, one line per statement.
- The pointer-based swap is a favourite: recognise that passing &a means the function can change a.
- Pointer-to-pointer (int **q) appears in harder options: two hops, **q is the final int; apply the arrows one at a time.

**Common mistakes:** avoid these and half the wrong options die.

- Using *p before p holds a valid address - p is uninitialised, so the write lands at a garbage address (crash or corruption).
- Confusing p (the address it holds) with *p (the value it points at) - printing the wrong one is the classic wrong option.
- Assigning p = a instead of p = &a - a type error; a pointer needs an address, not an int.
- Dereferencing NULL - immediate crash; check for NULL before using a pointer that may not have been set.

> **Quick revision:** *A pointer holds an address: int *p; p = &a; makes p point at a; *p is then another name for a; *p = 25 changes a. p = &b moves the arrow. Passing &a into a function lets it change a - how swap finally works. NULL points at nothing; dereferencing it crashes.*

## Section 3.3 - Arrays

A hundred marks without a hundred variables - that is an array. This lesson teaches the declaration, the zero-based indexing and the two dangers (out-of-bounds access and size loss when passing arrays to functions).

**What it means:** an array is a fixed number of boxes of the same type, placed side by side in memory, under one name. int a[5] creates 5 int boxes; a[i] names box number i - and the numbering starts at 0.

**Why it is needed:** code that processes 'all students' needs one loop over one array, not 100 copies of the same statement. Arrays are also the storage behind strings (Section 3.5) and the fixed-size stacks and queues of Chapter 4.

**How it works:** the boxes are consecutive: a[0] at some address, a[1] exactly 4 bytes later (for int), and so on. The declaration fixes the count for the program's life - the size cannot change (that needs Section 3.7).

**The array picture:**

```text
int a[5] = {5, 2, 8, 1, 9};

index:      0     1     2     3     4
          +-----+-----+-----+-----+-----+
          |  5  |  2  |  8  |  1  |  9  |
          +-----+-----+-----+-----+-----+
addr:     1000  1004  1008  1012  1016
                              ^ a[3] lives here
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Array** | a fixed number of same-type values stored side by side under one name. |
| **Element** | one box of the array, named a[i]. |
| **Index (subscript)** | the number in the brackets; valid indexes for a[5] are 0 to 4. |
| **Zero-based indexing** | counting starts at 0, so the last element of a[n] is a[n-1]. |
| **Initialiser list** | the { ... } that fills the array at declaration: int a[3] = {7, 8, 9}; |
| **Out of bounds** | using a[5] on a 5-element array - not an error message, just a read/write of some other memory: garbage results. |
| **Length** | the number of elements; in the declaring function only, computable as sizeof(a)/sizeof(a[0]). |

**Simple example:** logic first - declare with an initialiser list, then loop from 0 to 4 to print and to total.

**Code:**

```text
#include <stdio.h>
int main() {
    int a[5] = {5, 2, 8, 1, 9};
    int i, sum = 0;
    for (i = 0; i < 5; i++)         /* i = 0..4, NOT 1..5 */
        sum += a[i];
    printf("sum = %d\n", sum);
    printf("length = %d\n", (int)(sizeof(a)/sizeof(a[0])));
    return 0;
}
```

**Output:**

```text
sum = 25
length = 5
```

- sizeof(a) is the whole array's bytes (20); sizeof(a[0]) is one element (4); the division gives the count 5.
- The loop condition i < 5 exactly matches indexes 0..4 - the most common place to be off by one.
- a[5] would NOT be refused by the compiler - it silently reads the 4 bytes after the array (garbage).

**Solved example - indexed indexing: a[a[1]]:** worked slowly, step by step.

1. Question: with int a[5] = {5, 2, 8, 1, 9}; what is a[a[1]]?
2. Always evaluate the inner bracket first: a[1] = 2.
3. Substitute: a[a[1]] becomes a[2].
4. Read a[2] from the picture: 8.
5. Final answer: 8. The rule: inner brackets first, then read the box the resulting number names - a small favourite of exams.

**GATE-level points:** what the exam does with this topic.

- sizeof questions on arrays: 5 ints = 20 bytes; know also a char array's size (chars are 1 byte each).
- a[a[i]] and a[i]+2 style expressions test that you evaluate inner brackets first and never mix up value with index.
- When an array is passed to a function, what arrives is only the starting address - the length does NOT travel with it, which is why array functions take the length as a second parameter.

**Common mistakes:** avoid these and half the wrong options die.

- Counting indexes from 1 - a[5] has indexes 0..4; the fifth element is a[4], not a[5].
- Looping with i <= n on an n-element array - the last pass reads out of bounds; use i < n.
- Trying to change an array's size after declaration - arrays are fixed; growing data needs dynamic memory (Section 3.7) or a list (Chapter 5).
- Expecting the compiler to catch a[10] on a[5] - it does not check bounds; the bug just produces garbage.

> **Quick revision:** *int a[n] = n same-type boxes, indexes 0..n-1, consecutive in memory (int steps of 4 bytes). sizeof(a)/sizeof(a[0]) gives the length - only where the array was declared. Out-of-bounds access is silent garbage. Passing an array passes its starting address, never its length.*

## Section 3.4 - Pointers and Arrays Together

The two ideas of this chapter now merge into one: an array's name behaves as the address of its first element, and pointer arithmetic walks along the boxes. This lesson holds the formulas that pay the most marks per line in the whole chapter.

**What it means:** the name a of an array acts as a pointer to its first element. Therefore a[i] and *(a + i) are the SAME element, and a pointer p set to a can walk the array with p++, *(p+i) and so on.

**Why it is needed:** one mechanism - 'an address plus a step count' - then serves arrays, strings, and later the node-to-node jumps of linked lists. It also lets functions receive arrays of any length: they receive a starting address, not a copy of boxes.

**How it works:** the one rule to memorise: pointer arithmetic counts in ELEMENTS, not bytes. p + 1 moves forward by one element, i.e. by sizeof(type) bytes: 4 for int, 1 for char, 8 for double. The table shows every useful form.

| Expression | Means | With int a[5] at 1000 | Result |
| --- | --- | --- | --- |
| a | address of element 0 | 1000 | 1000 |
| *a | the first element = a[0] | *a | 5 |
| a[i] | element i | a[2] | 8 |
| *(a + i) | same as a[i] | *(a+2) | 8 |
| &a[i] | address of element i | &a[3] | 1012 |
| p + 1 | one element forward | 1000 + 4 bytes | 1004 |
| *(p + i) | element i from p | *(p+4) | 9 |

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Pointer arithmetic** | adding to or subtracting from a pointer; steps count elements, each of sizeof(type) bytes. |
| **Array decay** | in most expressions (and always when passed to a function) the array name becomes a plain pointer to its first element. |
| **Walk (traversal)** | visiting every element once, usually by p = a then p++ in a loop. |
| **Base address** | the address of element 0, where the array starts. |

**Simple example:** logic first - set p to the array's start, then use *p to read the current box and p++ to step to the next one; the loop ends when p has passed the last box.

**Code:**

```text
#include <stdio.h>
int main() {
    int a[5] = {5, 2, 8, 1, 9};
    int *p = a;                  /* same as p = &a[0]  */
    int i;
    for (i = 0; i < 5; i++) {
        printf("%d ", *p);       /* the box p stands on */
        p++;                     /* step to the next box */
    }
    return 0;
}
```

**Output:**

```text
5 2 8 1 9
```

- p = a sets p to the base address 1000 - no & and no *; the array name already IS an address.
- Each p++ adds 4 bytes (one int): p moves 1000 -> 1004 -> 1008 -> 1012 -> 1016.
- *p reads the box under p - the pair (p++, *p) walks any array.

**Solved example - address arithmetic, step by step:** worked slowly, step by step.

1. Question: int a[6] starts at address 2000. What are &a[1], &a[4], and the value of (char*)0 arithmetic is NOT used - stay in ints: what address is a+3?
2. Elements are 4 bytes apart (int), so element i sits at 2000 + 4*i.
3. &a[1] = 2000 + 4*1 = 2004.
4. &a[4] = 2000 + 4*4 = 2016.
5. a + 3 is a pointer expression: three elements past the base = 2000 + 12 = 2012 (which is also &a[3]).
6. Final answer: 2004, 2016 and 2012. One formula answers all: address of element i = base + i * sizeof(int).

**Solved example - the two readings of *(p + 2):** worked slowly, step by step.

1. Question: with int a[5] = {5, 2, 8, 1, 9}; and int *p = a; what is *(p + 2), and what is *p + 2?
2. Brackets first: (p + 2) is the address of the element two boxes past p - the same as &a[2].
3. The outer * reads that box: *(p + 2) = a[2] = 8.
4. Now *p + 2: the * applies to p alone (precedence), giving a[0] = 5; then 2 is added: 7.
5. Final answer: *(p+2) = 8 but *p + 2 = 7. The brackets decide everything; one missing pair of brackets is a whole wrong option.

**GATE-level points:** what the exam does with this topic.

- Address arithmetic numericals ('a starts at 1000; what is &a[3]?') are pure formula marks: base + i * sizeof(int).
- The identity a[i] = *(a + i) is tested directly ('which pairs are the same?') - add also &a[i] = a + i.
- sizeof differs: on the array itself sizeof(a) = 20, but on a pointer to it sizeof(p) = 8 (a pointer is one address, not the boxes) - a favourite true/false.

**Common mistakes:** avoid these and half the wrong options die.

- Believing p + 1 adds 1 BYTE - it adds one ELEMENT (4 bytes for int, 1 for char, 8 for double).
- Writing p = &a - p needs an element address: use p = a or p = &a[0] (&a is the whole-array address, a different thing).
- Mixing up *(p + i) with *p + i - brackets change the answer completely (8 versus 7 above).
- Assuming sizeof(a) inside a receiving function gives 20 - the function only has a pointer, so sizeof gives 8, the pointer's size.

> **Quick revision:** *Array name = address of element 0. a[i] = *(a + i); &a[i] = a + i. Pointer steps count elements: p+1 moves sizeof(type) bytes; address of element i = base + i * sizeof(type). sizeof(array) = total bytes where declared, but a passed array is just a pointer. Brackets before stars: *(p+2) is not *p + 2.*

## Section 3.5 - Strings as Character Arrays

C has no built-in string type. A string is simply an array of characters that ends with a special marker - and almost every string bug is a forgotten marker. This lesson teaches the marker and the two functions that count characters differently.

**What it means:** a string is a char array whose last used character is followed by the null terminator \0 - the character with code 0, written '\0'. Every function that reads strings (printf with %s, strlen, scanf) stops at the first \0.

**Why it is needed:** an array has a size, but a string's text can be shorter than its box: "A" and "GATE" both fit in a 10-byte box. The terminator is how C knows where the actual text ends, at any length.

**How it works:** writing char s[] = "GATE"; asks for 5 boxes and fills G, A, T, E, \0 automatically. sizeof counts boxes; strlen counts letters before the terminator. The picture fixes both.

**"GATE" in memory:**

```text
char s[] = "GATE";

index:     0     1     2     3     4
         +-----+-----+-----+-----+-----+
         | 'G' | 'A' | 'T' | 'E' | '\\0' |
         +-----+-----+-----+-----+-----+

sizeof(s) = 5        (5 boxes, terminator included)
strlen(s) = 4        (4 letters, stops AT the terminator)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **String** | a character array ended by the null terminator. |
| **Null terminator \0** | the character with code 0; the marker that ends every C string. |
| **strlen(s)** | a library function counting the characters before the first \0 - the text length. |
| **sizeof** | the operator counting bytes of the array - including the terminator's slot. |
| **String literal** | text in double quotes, like "GATE"; the compiler stores it with its \0 and it must not be modified. |
| **char *s** | a pointer to a character - often the first character of a string; compare with char s[] (the boxes themselves). |

**Simple example:** logic first - declare a string in a box bigger than the text; print it with %s, then measure the text and the box separately.

**Code:**

```text
#include <stdio.h>
#include <string.h>
int main() {
    char s[10] = "GATE";      /* 10 boxes, text uses 5   */
    printf("%s\n", s);
    printf("strlen = %d\n", (int)strlen(s));
    printf("sizeof = %d\n", (int)sizeof(s));
    return 0;
}
```

**Output:**

```text
GATE
strlen = 4
sizeof = 10
```

- The 10 boxes hold G, A, T, E, \0 - and then 5 unused boxes; strlen stops at position 4, ignoring the rest.
- sizeof gives 10 (the declared box count) here; for char t[] = "GATE" without a size it would give 5 - the exact text plus terminator.
- %s prints from the first character up to (not including) the terminator.

**Solved example - the terminator decides (a GATE-style trace):** worked slowly, step by step.

1. Question: with char s[6] = {'G', 'A', 'T', 'E', '\0', 'X'}; what are strlen(s) and sizeof(s)?
2. sizeof(s) = 6: the box count is declared, so all 6 count, whatever is inside.
3. strlen walks from s[0]: G(1), A(2), T(3), E(4), then hits \0 at index 4 and stops.
4. The 'X' at index 5 is after the terminator - it is not part of the string and strlen never reaches it.
5. Final answer: strlen = 4, sizeof = 6. And printing s shows GATE, not GATEX - the terminator hides everything behind it.

**GATE-level points:** what the exam does with this topic.

- sizeof/strlen pairs are near-guaranteed marks: remember 'sizeof counts the box, strlen stops at the \0' and every version falls.
- For char t[] = "GATE": sizeof = 5, strlen = 4 - the fixed one-slot difference.
- Printing past a missing terminator reads garbage into the output - a standard 'what is wrong with this code' answer.

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting the \0 needs a slot: char s[4] = "GATE"; has no room for the terminator - wrong (and never write this).
- Modifying a string literal through char *s = "GATE"; s[0] = 'g'; - undefined behaviour; only char s[] copies are yours to change.
- Using sizeof where the text length was meant - sizeof counts boxes, including empty ones.
- Comparing strings with == (s1 == s2 compares addresses, not letters) - letters need strcmp, a library function.

> **Quick revision:** *A string is a char array ending in \0. %s and strlen stop at the first \0; sizeof counts all boxes. char t[] = "GATE" gives sizeof 5 / strlen 4 - the terminator's slot is the difference. Literals (char *) cannot be modified; char s[] copies can.*

## Section 3.6 - Structures

Arrays hold many of the same thing; structures hold one thing made of different parts. This lesson teaches structs - and the self-referencing struct that is literally the building block of every structure from Chapter 5 onward.

**What it means:** a structure (struct) is a bundle of variables of different types under one new type name: one student with a name (char array), a mark (int) and a grade (char). The parts are called members, reached with a dot: s.mark.

**Why it is needed:** a student is not three separate variables - it is one thing. Structs let code pass one whole student around, make arrays of students, and - the big one - build nodes: a struct that contains data plus a pointer to another struct of the same kind.

**How it works:** define the shape once, then declare variables of it. On a plain struct use the dot (s.mark); on a POINTER to a struct use the arrow (p->mark), which is exactly the same as (*p).mark.

**The three ways to touch a member:**

```text
struct student {          /* 1. the shape (a new type)  */
    char name[20];
    int  mark;
    char grade;
};

struct student s = {"Asha", 88, 'A'};    /* 2. one student       */
struct student *p = &s;                  /* 3. a pointer to it   */

s.mark            /* the dot:  member of the struct     -> 88  */
(*p).mark         /* dereference, then dot              -> 88  */
p->mark           /* the arrow: shorthand for (*p).mark -> 88  */
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Structure (struct)** | a user-defined type bundling members of different types into one unit. |
| **Member** | one variable inside the structure, reached with . (on the struct) or -> (on a pointer to it). |
| **Struct tag** | the name after the word struct (student above) identifying the shape. |
| **Arrow operator ->** | p->m is short for (*p).m - reach through the pointer, then take the member. |
| **Array of structures** | struct student class[60]; - many complete structs side by side; class[3].mark is student 4's mark. |
| **Self-referencing structure** | a struct containing a pointer to its own type - the node of linked lists, trees and graphs. |

**Simple example:** logic first - define the shape, make a small array of two students, then loop over the array printing members.

**Code:**

```text
#include <stdio.h>
struct student {
    char name[20];
    int  mark;
};
int main() {
    struct student class[2] = { {"Asha", 88}, {"Ravi", 71} };
    int i;
    for (i = 0; i < 2; i++)
        printf("%-6s %d\n", class[i].name, class[i].mark);
    return 0;
}
```

**Output:**

```text
Asha   88
Ravi   71
```

- class[i] is ONE whole student; class[i].mark is that student's mark - array indexing first, then the dot.
- The initialiser fills the structs in order, inner braces per student.
- %-6s prints the name left-aligned in 6 characters - the minus sign aligns, the 6 sets the width.

**Solved example - the node: a struct that knows the next box (preview of Chapter 5):** worked slowly, step by step.

1. Question: what does this program print?
2. **The program:**
    ```text
    struct node {
        int data;
        struct node *next;    /* points at another node */
    };

    int main() {
        struct node a, b;
        a.data = 10;
        b.data = 20;
        a.next = &b;          /* a points to b          */
        b.next = 0;           /* b points to nothing    */
        printf("%d", a.next->data);
        return 0;
    }
    ```
3. a and b are two complete nodes, each with an int and a pointer member.
4. a.next = &b makes a's next member hold b's address - draw an arrow from a's box to b's box.
5. a.next->data reads right to left: a.next is b's address; the arrow follows it to b; ->data takes b's member.
6. b.data is 20. Final answer: 20.
7. This arrow-in-a-box picture IS a linked list - Chapter 5 just repeats this node many times.

**GATE-level points:** what the exam does with this topic.

- -> versus . is the standard struct question: on a pointer, only -> (or (*p).m); on a struct, only the dot.
- Self-referencing structs appear early in Chapter 5 questions - recognise struct node { int data; struct node *next; } on sight.
- sizeof of a struct is usually the sum of member sizes (name 20 + int 4 + ...); compilers may add padding for alignment - treat 'size = sum of members' as the exam default unless told otherwise.

**Common mistakes:** avoid these and half the wrong options die.

- Writing p.mark where p is a pointer - the dot needs the struct itself; a pointer must use ->.
- Writing p->mark where p is a plain struct - the arrow needs a pointer.
- Forgetting the struct keyword in declarations (student s; fails unless typedef is used - exam code usually writes struct student s;).
- Thinking a.next = b; copies b into a - pointers need addresses; the correct line is a.next = &b;

> **Quick revision:** *A struct bundles members of different types; s.mark uses the dot, p->mark is (*p).mark on a pointer. Arrays of structs give lists of records. The self-referencing struct node { int data; struct node *next; } plus &b wiring is the seed of every later structure - the box that knows the next box.*

## Section 3.7 - Dynamic Memory

Arrays are fixed at declaration; programs often cannot know their sizes until run time. C's answer is the heap - memory you request while the program runs, take responsibility for, and return by hand. This lesson is the supporting-detail foundation for every growable structure in Part B.

**What it means:** malloc(n) asks the system for n bytes of fresh memory and returns a pointer to them; free(p) hands that memory back. This heap memory is separate from the stack: the stack is managed automatically for you; the heap is managed by you.

**Why it is needed:** linked lists grow one node at a time, trees branch unpredictably, and an input file may hold 10 numbers or 10,000 - none of these sizes are known at compile time. malloc is how a program buys exactly the memory it needs, exactly when it needs it.

**How it works:** request, use, return - three steps. The idiom below requests 5 int boxes and works with them exactly like an array.

**The three-step idiom:**

```text
#include <stdlib.h>                     /* malloc, free live here */

int *p = (int *)malloc(5 * sizeof(int));  /* 1. REQUEST: 5 int boxes
                                              from the heap            */
if (p == 0) { /* out of memory: handle it */ }

p[0] = 1;  p[1] = 4;                      /* 2. USE: like an array    */
p[2] = 9;  p[3] = 16;  p[4] = 25;

free(p);                                  /* 3. RETURN: give it back  */
```

| Aspect | Stack (automatic memory) | Heap (dynamic memory) |
| --- | --- | --- |
| Who manages it | the program - frames pushed and popped for you | you - malloc to take, free to return |
| What lives there | local variables and parameters | memory you request at run time |
| Lifetime | until the function returns | from malloc until you call free (or the program ends) |
| Size known | at compile time | at run time - the whole point |
| Failure mode | stack overflow (too-deep recursion) | memory leak (forgot free); dangling pointer (freed too early) |

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Heap** | the pool of memory from which malloc hands out blocks; your responsibility, not automatic. |
| **malloc(size)** | returns a pointer to size fresh bytes, or NULL if none are left. |
| **free(p)** | returns the block p points at; p itself is unchanged - it now points at returned memory. |
| **Memory leak** | heap memory that is no longer reachable but was never freed - lost until the program ends. |
| **Dangling pointer** | a pointer that still holds the address of memory that was freed - using it is undefined behaviour. |
| **NULL return** | malloc's way of saying 'no memory left'; checking for it before use is correct style. |

**Simple example:** logic first - buy 5 boxes, fill them with squares, print, return them. The program does the same work as an array program, but the box count could have come from the user.

**Code:**

```text
#include <stdio.h>
#include <stdlib.h>
int main() {
    int n = 5;                          /* could be scanf("%d", &n) */
    int *p = (int *)malloc(n * sizeof(int));
    int i;
    for (i = 0; i < n; i++)
        p[i] = (i + 1) * (i + 1);       /* squares: 1 4 9 16 25 */
    for (i = 0; i < n; i++)
        printf("%d ", p[i]);
    free(p);
    return 0;
}
```

**Output:**

```text
1 4 9 16 25
```

- p is used exactly like an array name - p[i] works because both are 'a base address plus index times element size'.
- The only new risk is discipline: every malloc needs exactly one matching free, or the memory is lost.
- If malloc could fail (big requests), check p against NULL before using it.

**Solved example - spot the leak:** worked slowly, step by step.

1. Question: this function is called in a loop, thousands of times. What goes wrong?
2. **The function:**
    ```text
    void remember(int v) {
        int *box = (int *)malloc(sizeof(int));
        *box = v;
        /* end of function */
    ```
3. Each call mallocs one box and stores v in it - so far correct.
4. The function ends without free(box), and box is a local variable: its value dies with the frame.
5. Result: the box is still allocated on the heap but NO variable can ever reach it again.
6. Final answer: every call leaks 4 bytes; a thousand calls leak 4,000 bytes until the program ends. The fix is one line - free(box) before the return - or returning box to the caller so someone can free it later.

**GATE-level points:** what the exam does with this topic.

- The two heap bugs are asked by name: no free = memory leak; free then use = dangling pointer. Know which is which.
- Stack versus heap placement ('where does this variable live?') is a classic: locals and frames on the stack; malloc blocks on the heap.
- malloc(n * sizeof(T)) is the idiom expected in options - requests counting in BYTES, so the sizeof is essential.

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting free - the leak is invisible in short programs and fatal in long ones.
- Using p after free(p) - the pointer still holds the old address; the memory is gone. Set p to NULL after freeing to make the bug obvious.
- Freeing the same block twice - undefined behaviour, a favourite 'what is wrong' answer.
- malloc(5) for 5 ints - malloc counts BYTES; 5 ints need 5 * sizeof(int) = 20 bytes.

> **Quick revision:** *malloc buys bytes on the heap at run time and returns a pointer (or NULL); free returns them; use the block like an array. Stack = automatic frames, heap = your responsibility. No free = leak; use after free = dangling pointer; every malloc needs exactly one free.*

## Section 3.8 - Common Pointer Traps

The last lesson of the chapter - and of Part A - is a trap catalogue. GATE's 'find the bug' questions and the trickiest output questions are built almost entirely from these four bugs, so learn them as patterns, not as accidents.

**What it means:** each trap below is a two-line code pattern that compiles happily and then misbehaves - reading or writing memory that was never valid, or combining operators in a way that surprises.

**Why it is needed:** knowing the four patterns by sight converts the hardest-looking questions into instant recognition. They also protect your own code in the chapters ahead, where pointer bugs are the number-one cause of broken linked lists.

**How it works:** four traps, each with its broken code, its reason and its fix.

**Trap 1 - the uninitialised pointer:**

```text
int *p;        /* p holds GARBAGE - some random address */
*p = 5;        /* writes 5 to a random place: crash or
                  silent corruption                        */
/* FIX: int a; int *p = &a;  (or p = malloc(...)) */
```

**Trap 2 - the dangling pointer:**

```text
int *p = (int *)malloc(sizeof(int));
*p = 9;
free(p);        /* the box goes back to the system       */
printf("%d", *p);   /* DANGLING: reads returned memory  */
/* FIX: after free(p); write p = NULL; then any use crashes
   loudly instead of corrupting quietly                     */
```

**Trap 3 - off-by-one indexing:**

```text
int a[5] = {1, 2, 3, 4, 5};
int i;
for (i = 0; i <= 5; i++)     /* one pass too many: i = 5   */
    a[i] = 0;               /* a[5] writes PAST the array */
/* FIX: the condition is i < 5 - count the passes on paper */
```

**Trap 4 - the precedence mix (*p++ versus (*p)++):**

```text
int a[3] = {10, 20, 30};
int *p = a;

*p++      /* ++ binds to p:  USE the old box (10),
              THEN move p                          */
(*p)++    /* brackets first: the BOX p points at
              gets +1 (a[0] = 11); p does NOT move */
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Uninitialised pointer** | used before it holds any valid address - the number one crash cause. |
| **Dangling pointer** | still holding the address of freed (or dead) memory. |
| **Off-by-one error** | touching one element past the end of an array (index n on size n). |
| **Precedence (with * and ++)** | *p++ means *(p++): use the old box, then step; (*p)++ adds 1 to the pointed-at value. |

**Simple example:** logic first - one line per trap in the order the exam mixes them; check the picture after each line.

**Code (all four traps, fixed):**

```text
int a[3] = {10, 20, 30};
int v = 0;
int *p = &v;       /* FIX of trap 1: p is initialised */

p = a;             /* p -> a[0]                        */
printf("%d ", *p++);   /* 10, p now -> a[1]           */
printf("%d ", (*p)++); /* prints old 20, then box a[1]
                          becomes 21; p does not move  */
printf("%d %d", *p, a[1]);
/* output: 10 20 21 21 */
```

- Line 1: *p++ hands printf the OLD box (a[0] = 10), then steps p to a[1].
- Line 2: (*p)++ hands printf the current value (20) and afterwards adds 1 to that box - a[1] becomes 21; p stays.
- Line 3: *p is 21 (p still points at a[1]) and a[1] is 21 - the increments stuck around, unlike p's step which moved on.

**Solved example - the full trap trace (exam style):** worked slowly, step by step.

1. Question: what does this print?
2. **The program:**
    ```text
    int a[3] = {10, 20, 30};
    int *p = a;
    printf("%d ", *p++);
    printf("%d ", *p);
    (*p)++;
    printf("%d %d", *p, a[1]);
    ```
3. Set up the picture: boxes 10, 20, 30; p at a[0].
4. printf 1: *p++ uses the old box 10 and steps p to a[1]. So far: '10 '.
5. printf 2: *p is a[1] = 20. Printed: '10 20 '.
6. (*p)++: the box a[1] becomes 21; p does not move. Nothing printed here.
7. printf 3: *p is 21, a[1] is 21. Printed: '10 20 21 21'.
8. Final answer: 10 20 21 21 - two of the three numbers come from the SAME box at different times; that is the whole trick.

**GATE-level points:** what the exam does with this topic.

- 'Find the bug' options: match the code to the trap - uninitialised use, use after free, index n on size n, or the *p++ mix - and the question answers itself.
- Output questions love the mixed trace above; solve with the box-and-arrow picture, one statement per line, values updated in place.
- The fix patterns are also asked: 'which line repairs this code?' - initialise the pointer, add free or p = NULL, change <= to <, or add the brackets.

**Common mistakes:** avoid these and half the wrong options die.

- Reading *p++ as 'increase the pointed-at value' - the ++ binds to p; the star only reads.
- Reading (*p)++ as 'move the pointer' - brackets trap the star; the VALUE changes, the pointer stays.
- Believing an off-by-one write fails loudly - it writes quietly into neighbouring memory and the bug appears somewhere else entirely.
- Calling free twice or freeing then using - both undefined; both common wrong-answer options.

> **Quick revision:** *Four traps, four fixes: initialise pointers before use; never use freed memory (free once, then NULL); keep loop bounds at i < n; and keep the two increment forms apart - *p++ = use then move, (*p)++ = change the value, stay put. Every pointer question in this subject is some mixture of the moves from Sections 3.2-3.4 plus one of these traps.*

## Chapter 3 Summary and Revision

The whole chapter compressed: definitions collected from all eight lessons, the formulas that decide pointer questions, the key concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Full step-by-step solutions follow in the next project step.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Memory** | the computer's storage area where running programs keep their data. |
| **Byte** | 8 bits; the unit in which addresses are counted. |
| **Address** | the number of a byte in memory - the 'place' of a variable. |
| **& (address-of)** | the operator that gives the address of a variable: &a reads 'address of a'. |
| **Memory diagram** | a drawing of variables as boxes with their addresses written beside them - the tool for this whole chapter. |
| **Pointer** | a variable that stores the address of another variable. |
| **Declaration int *p** | creates p - a box able to hold the address of one int. Read: 'p is a pointer to int'. |
| **Assignment p = &a** | stores a's address into p; p now points at a. |
| **Dereference *p** | in an expression, *p means 'the variable p points at'; *p = 25 writes 25 into that variable. |
| **NULL** | the special pointer value meaning 'points at nothing'; dereferencing NULL crashes the program. |
| **Pointer to pointer** | a variable holding the address of a pointer: int **q; q = &p; then **q reaches a through two hops. |
| **Uninitialised pointer** | a pointer declared but never assigned - it holds garbage, and using it is undefined behaviour. |
| **Array** | a fixed number of same-type values stored side by side under one name. |
| **Element** | one box of the array, named a[i]. |
| **Index (subscript)** | the number in the brackets; valid indexes for a[5] are 0 to 4. |
| **Zero-based indexing** | counting starts at 0, so the last element of a[n] is a[n-1]. |
| **Initialiser list** | the { ... } that fills the array at declaration: int a[3] = {7, 8, 9}; |
| **Out of bounds** | using a[5] on a 5-element array - not an error message, just a read/write of some other memory: garbage results. |
| **Length** | the number of elements; in the declaring function only, computable as sizeof(a)/sizeof(a[0]). |
| **Pointer arithmetic** | adding to or subtracting from a pointer; steps count elements, each of sizeof(type) bytes. |
| **Array decay** | in most expressions (and always when passed to a function) the array name becomes a plain pointer to its first element. |
| **Walk (traversal)** | visiting every element once, usually by p = a then p++ in a loop. |
| **Base address** | the address of element 0, where the array starts. |
| **String** | a character array ended by the null terminator. |
| **Null terminator \0** | the character with code 0; the marker that ends every C string. |
| **strlen(s)** | a library function counting the characters before the first \0 - the text length. |
| **sizeof** | the operator counting bytes of the array - including the terminator's slot. |
| **String literal** | text in double quotes, like "GATE"; the compiler stores it with its \0 and it must not be modified. |
| **char *s** | a pointer to a character - often the first character of a string; compare with char s[] (the boxes themselves). |
| **Structure (struct)** | a user-defined type bundling members of different types into one unit. |
| **Member** | one variable inside the structure, reached with . (on the struct) or -> (on a pointer to it). |
| **Struct tag** | the name after the word struct (student above) identifying the shape. |
| **Arrow operator ->** | p->m is short for (*p).m - reach through the pointer, then take the member. |
| **Array of structures** | struct student class[60]; - many complete structs side by side; class[3].mark is student 4's mark. |
| **Self-referencing structure** | a struct containing a pointer to its own type - the node of linked lists, trees and graphs. |
| **Heap** | the pool of memory from which malloc hands out blocks; your responsibility, not automatic. |
| **malloc(size)** | returns a pointer to size fresh bytes, or NULL if none are left. |
| **free(p)** | returns the block p points at; p itself is unchanged - it now points at returned memory. |
| **Memory leak** | heap memory that is no longer reachable but was never freed - lost until the program ends. |
| **Dangling pointer** | a pointer that still holds the address of memory that was freed - using it is undefined behaviour. |
| **NULL return** | malloc's way of saying 'no memory left'; checking for it before use is correct style. |
| **Off-by-one error** | touching one element past the end of an array (index n on size n). |
| **Precedence (with * and ++)** | *p++ means *(p++): use the old box, then step; (*p)++ adds 1 to the pointed-at value. |
| **Pointer (supporting detail)** | a variable holding an address - marked as supporting detail inside the official topic 'Programming in C', but the backbone of Chapters 5-8. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **a[i] is exactly *(a + i); &a[i] is exactly a + i** | two names for one element - tested directly and used everywhere. |
| **p + i moves i * sizeof(type) bytes** | pointer steps count elements: 4-byte steps for int, 1 for char, 8 for double. |
| **Address of element i = base + i * sizeof(type)** | the one-line method for every address numerical. |
| **A string needs one extra slot: char s[] = "GATE" uses 5 bytes (4 letters + \0)** | sizeof("GATE") = 5, strlen("GATE") = 4. |
| **sizeof counts the terminator, strlen counts the letters** | sizeof gives the box count, strlen runs to the first \0. |
| **p->x is short for (*p).x** | arrow = dereference + member access on a struct pointer. |
| **The array name decays to a pointer to its first element when passed** | the length does not travel with it - pass it separately; sizeof then gives the pointer's size, not the array's. |
| ***p++ = use the box, then step: value taken is the old *p, then p moves one element** | precedence: ++ binds to p; the star reads the old box (Section 3.8 trace). |
| **malloc(n * sizeof(T)) returns a pointer to n fresh boxes; free(p) returns them** | asked memory comes from the heap; unfreed memory is a leak, used-after-free is dangling. |

### Important concepts

- Memory is a row of numbered bytes; a variable is boxes at an address; &x gives that address.
- A pointer stores an address: int *p = &a; then *p is another name for a; *p = 25 writes into a.
- Moving the pointer moves the arrow: p = &b; then *p works on b.
- Passing &a into a function lets it change a - the pointer-based swap works where the copy-based one failed.
- An array is n same-type boxes, indexes 0..n-1, fixed size, consecutive in memory.
- The array name acts as the address of element 0; a[i] = *(a + i); pointer arithmetic counts elements.
- A string is a char array ending in \0; sizeof and strlen differ by exactly that terminator.
- A struct groups different types under one name; use . on a struct, -> on a pointer to a struct; a struct containing a pointer to its own kind is the node of every later structure.
- malloc requests boxes at run time from the heap; free returns them; stack frames are automatic, heap memory is manual.
- The four classic traps: uninitialised pointers, dangling pointers, off-by-one indexing, and the precedence mix of *p++ versus (*p)++.

### Common mistakes

- Confusing the value of a variable (10) with its address (1000) - one is inside the box, the other is the box's number.
- Assuming addresses are small or fixed - they are machine-chosen; questions supply them.
- Forgetting that & applies to variables, not to values: &(a+1) is meaningless and wrong.
- Using *p before p holds a valid address - p is uninitialised, so the write lands at a garbage address (crash or corruption).
- Confusing p (the address it holds) with *p (the value it points at) - printing the wrong one is the classic wrong option.
- Assigning p = a instead of p = &a - a type error; a pointer needs an address, not an int.
- Dereferencing NULL - immediate crash; check for NULL before using a pointer that may not have been set.
- Counting indexes from 1 - a[5] has indexes 0..4; the fifth element is a[4], not a[5].
- Looping with i <= n on an n-element array - the last pass reads out of bounds; use i < n.
- Trying to change an array's size after declaration - arrays are fixed; growing data needs dynamic memory (Section 3.7) or a list (Chapter 5).
- Expecting the compiler to catch a[10] on a[5] - it does not check bounds; the bug just produces garbage.
- Believing p + 1 adds 1 BYTE - it adds one ELEMENT (4 bytes for int, 1 for char, 8 for double).
- Writing p = &a - p needs an element address: use p = a or p = &a[0] (&a is the whole-array address, a different thing).
- Mixing up *(p + i) with *p + i - brackets change the answer completely (8 versus 7 above).
- Assuming sizeof(a) inside a receiving function gives 20 - the function only has a pointer, so sizeof gives 8, the pointer's size.
- Forgetting the \0 needs a slot: char s[4] = "GATE"; has no room for the terminator - wrong (and never write this).
- Modifying a string literal through char *s = "GATE"; s[0] = 'g'; - undefined behaviour; only char s[] copies are yours to change.
- Using sizeof where the text length was meant - sizeof counts boxes, including empty ones.
- Comparing strings with == (s1 == s2 compares addresses, not letters) - letters need strcmp, a library function.
- Writing p.mark where p is a pointer - the dot needs the struct itself; a pointer must use ->.
- Writing p->mark where p is a plain struct - the arrow needs a pointer.
- Forgetting the struct keyword in declarations (student s; fails unless typedef is used - exam code usually writes struct student s;).
- Thinking a.next = b; copies b into a - pointers need addresses; the correct line is a.next = &b;
- Forgetting free - the leak is invisible in short programs and fatal in long ones.
- Using p after free(p) - the pointer still holds the old address; the memory is gone. Set p to NULL after freeing to make the bug obvious.
- Freeing the same block twice - undefined behaviour, a favourite 'what is wrong' answer.
- malloc(5) for 5 ints - malloc counts BYTES; 5 ints need 5 * sizeof(int) = 20 bytes.
- Reading *p++ as 'increase the pointed-at value' - the ++ binds to p; the star only reads.
- Reading (*p)++ as 'move the pointer' - brackets trap the star; the VALUE changes, the pointer stays.
- Believing an off-by-one write fails loudly - it writes quietly into neighbouring memory and the bug appears somewhere else entirely.
- Calling free twice or freeing then using - both undefined; both common wrong-answer options.
- Doing pointer questions without a drawing - in this chapter the drawing IS the method; three boxes and an arrow settle most questions.

### GATE examination notes

- Pointer output questions come in one shape - 2 to 6 statements, then a printf: draw boxes, write values beside them, update after every statement, read the final line.
- Free marks live in the formulas: address arithmetic (base + i * sizeof), a[i] = *(a+i), sizeof versus strlen on strings, p->x = (*p).x.
- 'Find the bug' options are almost always one of the four traps of Section 3.8 - learn them and the question answers itself.
- Struct questions focus on -> versus . and on the self-referencing node; remember it as 'a box that knows where the next box is' - the seed of linked lists.
- Chapter 5 rebuilds every rule of this chapter into nodes and arrows; whatever feels shaky here WILL be needed there.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) What does this print?

- (A) 10
- (B) the address of a
- (C) 0
- (D) garbage

```text
int a = 10;
int *p = &a;
printf("%d", *p);
```

**Q2.** (E) What is sizeof("abc")?

- (A) 3
- (B) 4
- (C) 1
- (D) depends on strlen

**Q3.** (M) An int array a starts at address 2000. What is &a[3]?

- (A) 2003
- (B) 2004
- (C) 2012
- (D) 2016

**Q4.** (M) With int a[5] = {5, 2, 8, 1, 9}; what is a[a[1]]?

- (A) 2
- (B) 8
- (C) 5
- (D) 1

**Q5.** (M) With char s[6] = {'G', 'A', 'T', 'E', '\0', 'X'}; what are strlen(s) and sizeof(s)?

- (A) 4 and 6
- (B) 5 and 6
- (C) 6 and 6
- (D) 4 and 5

**Q6.** (M) Using the pointer-based swap (swap(&a, &b) with a = 3, b = 4), what does printf show?

- (A) 3 4
- (B) 4 3
- (C) 3 3
- (D) garbage

**Q7.** (H) What does this print?

- (A) 10 20 20
- (B) 10 20 10
- (C) 20 20 10
- (D) 10 10 10

```text
int a[3] = {10, 20, 30};
int *p = a;
printf("%d ", *p++);
printf("%d %d", *p, a[0]);
```

**Q8.** (M) What does this print?

- (A) 20
- (B) 21
- (C) garbage
- (D) compile error

```text
struct s { int age; };
struct s x = {20};
struct s *p = &x;
p->age = p->age + 1;
printf("%d", x.age);
```

**Q9.** (H) A function does p = malloc(10 * sizeof(int)); uses p; and returns without calling free(p). What is the consequence?

- (A) compile error
- (B) dangling pointer
- (C) memory leak
- (D) nothing - the stack frees it

**Q10.** (H) What does this print?

- (A) 5
- (B) the address of a
- (C) the address of p
- (D) garbage

```text
int a = 5;
int *p = &a;
int **q = &p;
printf("%d", **q);
```

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **A** | *p reads the box p points at, which holds a's value 10. |
| 2 | **B** | 3 letters plus the \0 terminator = 4 bytes. |
| 3 | **C** | 2000 + 3 * 4 = 2012. |
| 4 | **B** | a[1] = 2, so a[a[1]] = a[2] = 8. |
| 5 | **A** | strlen stops at the first \0 (4 letters); sizeof counts all 6 boxes. |
| 6 | **B** | the function receives addresses and writes into the caller's own boxes. |
| 7 | **B** | *p++ prints the old box (10) and steps p to a[1]; *p is then 20; a[0] was never written and stays 10. |
| 8 | **B** | p->age reaches x.age through the pointer; 20 + 1 = 21. |
| 9 | **C** | heap memory is not automatic; unfreed memory stays lost until the program ends - a leak. |
| 10 | **A** | two hops: *q is p, **q is the value p points at, which is a = 5. |

</details>
