# Chapter 6 - Linear Algebra

> Subject: Engineering Mathematics (Section 1 of the CS paper)
> Place in the textbook: Engineering Mathematics Volume, Chapter 6 of 8
> Covers the official topics: matrices; determinants; system of linear equations; eigenvalues and eigenvectors; LU decomposition
> Prepared: 16 December 2026

Linear algebra is the mathematics of number tables and simultaneous equations - the machinery behind graphics, machine learning, and every solver of linear systems. GATE tests it with small matrices where every number is computable by hand.

How this chapter works: four lessons. Matrices and determinants first (the arithmetic and the tests they enable), then systems of linear equations (consistency, uniqueness, Gaussian elimination, Cramer's rule), then eigenvalues and eigenvectors, and finally LU decomposition - the factorisation that turns solving into two cheap triangular sweeps.

Prerequisites: Chapter 2 (functions and counting) and comfort with 2 x 2 arithmetic. The exam habit for this chapter: every answer here is verifiable by substitution - an inverse, a solution or an eigenvalue can always be checked in thirty seconds, so never leave one unchecked.

## Section 6.1 - Matrices and Determinants

A matrix is a rectangular table of numbers; its determinant is a single number that measures the matrix's 'volume scale' - and is zero exactly when the matrix destroys information and cannot be inverted.

**What it means:** an m x k times a k x n matrix multiplies to an m x n matrix (inner dimensions must agree). The transpose swaps rows and columns: (A^T)ij = Aji. For square matrices, the inverse A^-1 (with A A^-1 = I) exists exactly when the determinant is nonzero. For 2 x 2: det = ad - bc, and the inverse swaps a and d, negates b and c, and divides by the determinant.

**Why it is needed:** determinants decide invertibility (and unique solutions); products and transposes organise transformations; and every later lesson - systems, eigenvalues, LU - reduces to determinant and matrix arithmetic.

**How it works:** (1) Determinant laws: swapping two rows flips the sign; scaling a row scales the determinant; adding a multiple of one row to another leaves it unchanged; det(AB) = det(A)det(B); det(A^T) = det(A); det(I) = 1. (2) A 3 x 3 determinant expands along any row: det = a(ei - fh) - b(di - fg) + c(dh - eg) - the checkerboard of signs (+ - +) applies. (3) Triangular matrices: the determinant is the product of the diagonal. (4) A matrix is singular (non-invertible) exactly when det = 0 - rows dependent.

**The arithmetic, with every number verified:**

```text
2 x 2 DETERMINANT AND INVERSE
  A = [ 4  7 ]
      [ 2  6 ]
  det(A) = 4x6 - 7x2 = 10  (invertible)
  A^-1 = (1/10) [ 6  -7 ]      (swap a,d;
                 [ -2  4 ]       negate b,c)
  CHECK: A A^-1 = I (verified)

TRANSPOSE LAW
  (A B)^T = B^T A^T  (order flips!)
  (A^T)^T = A;  (A + B)^T = A^T + B^T

DETERMINANT LAWS
  det(AB) = det(A) det(B)
  det(A^T) = det(A);  det(I) = 1
  det(kA) = k^n det(A)  (n x n)
  row swap -> sign flip
  row addition -> unchanged

3 x 3 EXPANSION (along row 1)
  [ 1  2  3 ]
  [ 4  5  6 ]  det = 1(5x9 - 6x8)
  [ 7  8  9 ]        - 2(4x9 - 6x7)
                       + 3(4x8 - 5x7)
                     = 1(-3) - 2(-6) + 3(-3)
                     = -3 + 12 - 9 = 0
  -> singular: rows in arithmetic
     progression, dependent (r3 - r2 = r2 - r1)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Matrix product** | (AB)ij = row i of A dot column j of B; m x k times k x n gives m x n - the inner dimensions must match. |
| **Transpose** | rows become columns; (AB)^T = B^T A^T - the reversal is the remembered law. |
| **Determinant** | the volume-scaling number; det of 2 x 2 is ad - bc; zero determinant = singular = not invertible. |
| **Singular matrix** | det = 0: rows (or columns) dependent - the matrix collapses space and has no inverse. |
| **Triangular determinant** | for upper or lower triangular matrices, det = product of diagonal entries - the shortcut behind LU-based determinants. |
| **Cofactor expansion** | det = sum over a row (or column) of entry x sign x minor; signs alternate in a checkerboard starting +. |

**Simple example:** logic first - before any inverse or product, check the shape (m x k times k x n) and, for inverses, the determinant; zero determinant means stop and answer 'singular'.

**The thirty-second inverse:**

```text
Invert  A = [ 3  1 ]
             [ 5  2 ]

det = 3x2 - 1x5 = 1

A^-1 = (1/1) [ 2  -1 ]
              [ -5  3 ]

CHECK by multiplication:
  [ 3  1 ][ 2  -1 ]   [ 3x2+1x(-5)  3x(-1)+1x3 ]
  [ 5  2 ][ -5  3 ] = [ 5x2+2x(-5)  5x(-1)+2x3 ]
                     = [ 1  0 ]
                       [ 0  1 ]   = I  ok

The check costs ten seconds; a
wrong inverse never survives it.
```

- Multiplication is associative but NOT commutative: AB differs from BA in general - order is part of the question.
- A product AB is invertible exactly when both A and B are (and then (AB)^-1 = B^-1 A^-1 - reversed order, like transposes).
- The 1, 4, 7 / 2, 5, 8 / 3, 6, 9 pattern: rows in arithmetic progression always give determinant 0 - a GATE favourite worth recognising on sight.
- Rank = number of independent rows = number of independent columns; det of full rank (rank n) is nonzero, and rank is computed by Gaussian elimination (next lesson).

**Solved example - the singular-on-sight determinant:** worked slowly, step by step.

1. Question: is the matrix [1 2 3; 4 5 6; 7 8 9] invertible?
2. Expand along row 1: 1(45 - 48) - 2(36 - 42) + 3(32 - 35).
3. Each minor: -3, +6, -3.
4. So det = -3 + 12 - 9 = 0.
5. Final answer: no - determinant zero means singular; the shortcut: row3 - row2 = row2 - row1, so the rows are dependent and the determinant had to vanish.

**Solved example - the transpose-order trap:** worked slowly, step by step.

1. Question: simplify (A B)^T (A B).
2. First the transpose law: (A B)^T = B^T A^T.
3. So (A B)^T (A B) = B^T A^T A B.
4. No further collapse is legal in general: A^T A is not I (that identity holds only for orthogonal A).
5. Final answer: B^T A^T A B - the reversal in the middle is exactly the point the exam tests.

**GATE-level points:** what the exam does with this topic.

- Determinant questions: 2 x 2 inverse, singularity by row dependence, det(AB) = det(A)det(B), and triangular = product of diagonal.
- The laws det(A^T) = det(A) and (AB)^T = B^T A^T are asked as true/false pairs - the order-reversal is the designed error.
- A singular-matrix question usually hides as 'for which value of k does the system have no unique solution' - next lesson's link.

**Common mistakes:** avoid these and half the wrong options die.

- Assuming AB = BA - matrix multiplication reverses on transposes and inverses, but not itself.
- Computing det(A+B) = det(A) + det(B) - false in general; only products multiply.
- Forgetting the alternating signs (-1)^(i+j) in cofactor expansion.
- Inverting a matrix without checking det is nonzero first - and without multiplying back to check.

> **Quick revision:** *2x2 inverse: swap a,d, negate b,c, divide by det = ad-bc. det(AB) = detA detB; det(A^T) = detA; row swap flips sign; triangular: product of diagonal; AP rows -> det 0. (AB)^T = B^T A^T; (AB)^-1 = B^-1 A^-1. Singular = det 0 = dependent rows.*

## Section 6.2 - Systems of Linear Equations

A system of linear equations asks where several lines or planes meet. Gaussian elimination finds out; the determinant and rank decide whether the answer is unique, infinite or nothing at all - and those three verdicts are the exam's real question.

**What it means:** in matrix form A x = b. Unique solution when det(A) is nonzero. When det(A) = 0, the system has either no solution (inconsistent - contradictory equations) or infinitely many (the equations are dependent). Homogeneous systems (b = 0) ALWAYS have the trivial solution x = 0; they have nontrivial solutions exactly when det(A) = 0. Cramer's rule solves 2 x 2 systems with determinants.

**Why it is needed:** linear systems model circuits, networks, equilibria and least squares - and the consistent/inconsistent/unique trichotomy is the single most-tested linear algebra concept in GATE.

**How it works:** (1) Gaussian elimination: add multiples of rows to clear below, reaching an upper triangular system, then back-substitute. (2) Rank test: rank(A) = rank([A|b]) means consistent; equal to n (number of unknowns) means unique; less than n means infinitely many. (3) Cramer for 2 x 2: x = det of A with column 1 replaced by b / det(A); y likewise with column 2. (4) Homogeneous: nontrivial solutions exist iff det(A) = 0 - the standard way unknown parameters get pinned down in questions.

**One system solved three ways (all verified):**

```text
THE SYSTEM
  x + y = 3
 2x + 4y = 8        (A = [1 1; 2 4], b = [3; 8])

GAUSSIAN ELIMINATION
  R2 -> R2 - 2R1:   x +  y = 3
                    0 + 2y = 2
  back-substitute:  y = 1, x = 2
  CHECK in both equations: 2+1=3, 4+4=8 ok

CRAMER'S RULE
  det(A) = 1x4 - 1x2 = 2
  x = det([3 1; 8 4]) / det(A) = (12-8)/2 = 2
  y = det([1 3; 2 8]) / det(A) = (8-6)/2 = 1

THE VERDICTS (2 equations, 2 unknowns)
  det != 0            -> UNIQUE solution
  det = 0, consistent -> INFINITELY many
  det = 0, inconsistent -> NO solution

HOMOGENEOUS (b = 0)
  x + 2y = 0
  2x + 4y = 0   -> det = 0 -> nontrivial
  solutions:  y = -x/2 for ANY x
  (e.g. (2, -1));  (0,0) always solves.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Gaussian elimination** | row-reduce to upper triangular, then back-substitute - the algorithm every solver implements. |
| **Rank** | the number of independent rows; rank(A) = rank([A\|b]) means consistent, and consistency plus rank n means unique. |
| **Consistent system** | at least one solution; inconsistent systems contain a contradiction (0 = 1) after elimination. |
| **Cramer's rule** | each unknown = a ratio of determinants: replace that unknown's column with b; det(A) in the denominator - 2 x 2 exam speed. |
| **Homogeneous system** | b = 0: always consistent (trivial solution x = 0); nontrivial solutions exist exactly when det(A) = 0. |
| **Free variable** | an unknown not pinned by a pivot; each free variable gives one dimension of infinitely many solutions. |

**Simple example:** logic first - for a square system, compute det(A) before anything else: nonzero means unique (just solve), zero means the trichotomy question.

**The parameter question (GATE's costume):**

```text
"For which value of k does the system
 have a NONTRIVIAL solution?"
  (k+2)x +     2y = 0
      3x + (k-2)y = 0

Homogeneous + nontrivial -> det = 0:
  (k+2)(k-2) - 6 = 0
  k^2 - 4 - 6 = 0
  k^2 = 10  ->  k = +- sqrt(10)

The det-zero condition IS the answer;
solving it is algebra. (Verified: for
k^2 = 10 the rows are dependent.)
```

- Geometric picture: two lines in the plane - intersecting (unique), parallel (none), coincident (infinitely many); three planes give the same trichotomy in 3D.
- A homogeneous system with more unknowns than equations ALWAYS has a nontrivial solution (rank < unknowns - pigeonhole for pivots).
- Cramer's rule fails exactly when det(A) = 0 - the same condition that classifies the system.
- Row operations never change the solution set - the reason elimination is legal; they DO change the determinant (row swap flips sign), so track multipliers.

**Solved example - an inconsistent system, exposed by elimination:** worked slowly, step by step.

1. Question: solve x + y = 2 and 2x + 2y = 6.
2. Eliminate: R2 - 2R1 gives 0 = 2.
3. A false statement: the system is inconsistent - no solution.
4. The determinant view: det = 1x2 - 1x2 = 0, so uniqueness was already impossible; the contradiction then decides 'none' rather than 'infinitely many'.
5. Final answer: no solution - the two lines have the same slope (-1) with different intercepts, so they are parallel and never meet.

**Solved example - an infinite family:** worked slowly, step by step.

1. Question: solve x + y = 2 and 2x + 2y = 4.
2. The second equation is the first one doubled - dependent equations.
3. Elimination: R2 - 2R1 gives 0 = 0 - no contradiction, but only one genuine equation for two unknowns.
4. One free variable: x = t, y = 2 - t for any t - infinitely many solutions along the line x + y = 2.
5. Final answer: infinitely many (the two equations describe the same line).

**GATE-level points:** what the exam does with this topic.

- The parameter question (find k so that the system is consistent / has nontrivial solutions / is unique) is the standard 2-mark - it reduces to one determinant equation.
- The trichotomy verdicts: det nonzero = unique; det zero + no contradiction = infinite; contradiction = none.
- Homogeneous + more unknowns than equations = nontrivial solutions guaranteed - a one-line answer worth knowing cold.

**Common mistakes:** avoid these and half the wrong options die.

- Declaring 'no solution' when the determinant is zero - zero determinant means NOT unique; consistency then decides between none and infinitely many.
- Forgetting the trivial solution always exists for homogeneous systems - the question asks about NONTRIVIAL ones.
- Dropping a sign during Cramer's rule - always substitute the answer back into the original equations.
- Counting equations instead of ranks - dependent equations count once.

> **Quick revision:** *Ax = b: det != 0 -> unique (solve by elimination or Cramer). det = 0: contradiction -> none; dependent -> infinitely many. Homogeneous: always trivial solution; nontrivial iff det = 0. More unknowns than equations (homogeneous) -> nontrivial guaranteed. Rank test: consistent iff rank(A) = rank([A|b]); unique iff also = n.*

## Section 6.3 - Eigenvalues and Eigenvectors

An eigenvector of a matrix is a direction the matrix does not turn: it only stretches it, and the stretch factor is the eigenvalue. Eigenvalues compress a matrix's geometry into a short list of numbers.

**What it means:** A v = lambda v for a nonzero vector v. Eigenvalues solve the characteristic equation det(A - lambda I) = 0; for 2 x 2 matrices this is lambda^2 - (trace) lambda + det = 0. Each eigenvalue's eigenvectors come from (A - lambda I) v = 0. Three properties: the trace is the sum of eigenvalues, the determinant is their product, and a triangular matrix's eigenvalues are its diagonal entries.

**Why it is needed:** eigenvalues decide the stability of iterative processes (does x(k+1) = A x(k) blow up or settle), the modes of networks, and the principal directions of data - and GATE asks for them on 2 x 2 and 3 x 3 matrices directly.

**How it works:** (1) Form lambda^2 - (trace)A lambda + det = 0 and factor. (2) For each root, solve (A - lambda I) v = 0 by elimination - one free variable gives the eigenvector direction (any nonzero multiple is valid). (3) Verify: multiply A v and confirm lambda v. (4) Special values: eigenvalue 0 means singular; eigenvalues of the identity are all 1; eigenvalues of a diagonal matrix are its entries.

**The standard worked example (every step verified):**

```text
A = [ 2  1 ]
    [ 1  2 ]

CHARACTERISTIC EQUATION
  trace = 4,  det = 3
  lambda^2 - 4 lambda + 3 = 0
  (lambda - 1)(lambda - 3) = 0
  ->  lambda = 1, 3

EIGENVECTORS
  lambda = 1: (A - I) v = 0
    [ 1  1 ] v = 0  ->  v = (1, -1)
    [ 1  1 ]
  lambda = 3: (A - 3I) v = 0
    [ -1  1 ] v = 0  ->  v = (1, 1)
    [ 1  -1]

VERIFY  A(1,-1) = (2-1, 1-2) = (1, -1) = 1 x (1,-1)  ok
        A(1, 1) = (2+1, 1+2) = (3, 3)  = 3 x (1, 1)  ok

THE PROPERTIES CHECK (same matrix)
  sum of eigenvalues  1 + 3  = 4  = trace  ok
  product             1 x 3  = 3  = det    ok

TRIANGULAR SHORTCUT
  [ 2  5 ]  eigenvalues 2 and 3
  [ 0  3 ]  (the diagonal)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Eigenvalue** | a scalar lambda with A v = lambda v for some nonzero v; roots of det(A - lambda I) = 0. |
| **Eigenvector** | a nonzero direction the matrix preserves up to scale; defined up to any nonzero multiple. |
| **Characteristic equation** | det(A - lambda I) = 0; for 2 x 2: lambda^2 - (trace) lambda + det = 0 - write it down first, always. |
| **Trace** | sum of diagonal entries = sum of eigenvalues. |
| **Spectral facts** | det = product of eigenvalues; eigenvalue 0 present means singular; triangular matrices own their diagonal as eigenvalues. |
| **Diagonalisation** | A = P D P^-1 with D diagonal of eigenvalues and P of eigenvectors; n distinct eigenvalues guarantee it. |

**Simple example:** logic first - write trace and determinant, form the quadratic, factor; the numbers in exam matrices are chosen to factor cleanly, so a non-factorable quadratic usually means an arithmetic slip.

**The sixty-second eigenvalue routine:**

```text
B = [ 5  4 ]
    [ 1  2 ]

trace = 7,  det = 10 - 4 = 6
lambda^2 - 7 lambda + 6 = 0
(lambda - 1)(lambda - 6) = 0
->  lambda = 1, 6

Checks: 1 + 6 = 7 = trace ok
        1 x 6 = 6 = det ok

Eigenvector for 6: (B - 6I) v = 0
  [ -1  4 ] v = 0  ->  v = (4, 1)
  [ 1  -4 ]
VERIFY: B(4,1) = (20+4, 4+2) = (24, 6)
        = 6 x (4, 1)  ok
```

- Eigenvectors are directions, not fixed vectors: (1, -1) and (-2, 2) are the SAME eigenvector for scaling purposes.
- A matrix is singular exactly when 0 is an eigenvalue (since det = product of eigenvalues).
- If lambda is an eigenvalue of A, then lambda^k is an eigenvalue of A^k, and 1/lambda of A^-1 (when invertible).
- Distinct eigenvalues give independent eigenvectors - the reason n distinct eigenvalues guarantee diagonalisability.

**Solved example - a 3 x 3 with a triangular trick:** worked slowly, step by step.

1. Question: find the eigenvalues of the matrix with diagonal (2, 3, 5) and zeros below the diagonal (upper triangular).
2. For a triangular matrix the characteristic determinant factors completely into (2 - lambda)(3 - lambda)(5 - lambda).
3. The eigenvalues are exactly the diagonal entries: 2, 3, 5.
4. Checks: trace = 2 + 3 + 5 = 10 = sum of eigenvalues; det = 2 x 3 x 5 = 30 = product.
5. Final answer: 2, 3 and 5 - no expansion ever needed; the diagonal IS the answer for triangular matrices.

**Solved example - the parameter eigenvalue question:** worked slowly, step by step.

1. Question: the matrix [3 1; 2 k] has an eigenvalue 1. What is k?
2. Eigenvalue 1 means det(A - I) = 0.
3. A - I = [2 1; 2 k-1], so det = 2(k - 1) - 2 = 2k - 4.
4. Setting 2k - 4 = 0 gives k = 2.
5. Final answer: k = 2 - and the matrix becomes [3 1; 2 2] with trace 5, det 4, eigenvalues 1 and 4 (verified: they sum to the trace and multiply to the determinant).

**GATE-level points:** what the exam does with this topic.

- The 2 x 2 routine (trace, det, factor) plus the two properties (sum = trace, product = det) answer most eigenvalue questions without ever computing det(A - lambda I) directly.
- Options typically include the eigenvalues swapped into a vector, one wrong root of the quadratic, and the diagonal of a non-triangular matrix - the checks kill all three.
- Eigenvalue questions pair with stability ('iterating A converges iff all |lambda| < 1') - a one-line final answer when asked.

**Common mistakes:** avoid these and half the wrong options die.

- Using det(A - lambda I) with a sign error in the 2 x 2 formula - write lambda^2 - (trace) lambda + det = 0 instead.
- Reporting the eigenvector's wrong sign pairing: check each eigenvector against ITS eigenvalue by multiplication.
- Forgetting eigenvalue 0 means singular - and that a singular matrix always has 0 among its eigenvalues.
- Claiming distinct eigenvectors for a repeated eigenvalue - a repeated eigenvalue may or may not give two independent eigenvectors.

> **Quick revision:** *Av = lambda v; char: lambda^2 - (tr)lambda + det = 0. Sum of eigenvalues = trace; product = det; triangular: diagonal. Eigenvector: solve (A - lambda I)v = 0 (free variable, any multiple). Singular iff 0 is an eigenvalue. lambda^k for A^k, 1/lambda for A^-1. Verify by multiplication - always.*

## Section 6.4 - LU Decomposition

LU decomposition factors a square matrix into a lower triangular L and an upper triangular U: A = L U. Solving A x = b then becomes two triangular solves - forward with L, backward with U - each a straight walk instead of a full elimination.

**What it means:** L holds the multipliers used during Gaussian elimination (Doolittle: 1's on its diagonal, so L is unit lower triangular); U is the elimination's upper triangular result. The decomposition exists whenever elimination runs without row swaps (all leading principal minors nonzero); with swaps, the general form is P A = L U with a permutation matrix P.

**Why it is needed:** once A = L U is computed, every new right side b is solved cheaply - the standard structure of numerical solvers - and det(A) reads off as the product of U's diagonal (since L's diagonal is all 1's).

**How it works:** (1) Run Gaussian elimination on A, recording each multiplier m = (entry to kill) / (pivot) in the cell it cleared. (2) The resulting upper triangular matrix is U; the multipliers (with 1's on the diagonal) form L. (3) Solve L y = b forward (top down), then U x = y backward (bottom up). (4) Verify A = L U by multiplying out.

**A full decomposition (verified by multiplication):**

```text
A = [ 4  3 ]
    [ 6  3 ]

ELIMINATION
  pivot 4;  kill A[2][1] = 6:
    multiplier m = 6/4 = 3/2
    R2 -> R2 - (3/2) R1:  [ 4   3    ]
                          [ 0   3-9/2]
    U = [ 4    3    ]       (3 - 4.5 = -1.5 = -3/2)
        [ 0   -3/2 ]

L = [ 1     0  ]    (multiplier 3/2 in the
    [ 3/2   1  ]     cleared cell)

CHECK  L U = [ 1x4,  1x3 ]      = [ 4  3 ] = A  ok
             [ 3/2x4, 3/2x3 + (-3/2) ]
           = [ 6, 9/2 - 3/2 ]    = [ 6  3 ]  ok

SOLVE  A x = [ 10 ]
            [ 12 ]
forward (L y = b, top-down):
  y1 = 10
  (3/2)(10) + y2 = 12  ->  y2 = -3
backward (U x = y, bottom-up):
  (-3/2) x2 = -3  ->  x2 = 2
  4 x1 + 3(2) = 10  ->  x1 = 1
CHECK in A x:  4(1) + 3(2) = 10 ok
               6(1) + 3(2) = 12 ok

The two sweeps ARE the method; the
final check is one multiplication.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **LU decomposition** | A = L U with L lower triangular (unit diagonal in Doolittle form) and U upper triangular; records Gaussian elimination's work. |
| **Multiplier** | the m = entry/pivot stored in L at the position it cleared; L is the multipliers plus 1's on the diagonal. |
| **Forward substitution** | solve L y = b top-down: each y comes directly from the ones above it. |
| **Backward substitution** | solve U x = y bottom-up: each x from the ones below it. |
| **Leading principal minor** | the determinant of the top-left k x k block; LU (without pivoting) exists exactly when they are all nonzero. |
| **Permutation form** | P A = L U when elimination needs row swaps; P records the swaps. |

**Simple example:** logic first - do the elimination, never the algebra twice: U is elimination's output, L is its bookkeeping, and the final check is one matrix multiplication.

**The multiplier bookkeeping rule:**

```text
Cell (i, j) of L = the multiplier that
cleared row i using pivot row j
   = (entry killed) / (pivot)

Example: pivot row 1 = (4, ...), the
entry 6 below it -> multiplier 6/4.
After clearing, that cell is 0 in U but
3/2 in L.

U's diagonal holds the pivots, so
  det(A) = det(L) x det(U)
         = 1 x (product of U's diagonal)
For the example: 4 x (-3/2) = -6,
and directly det(A) = 4x3 - 3x6
= 12 - 18 = -6  ok.
```

- The decomposition is done once; every new b costs two triangular sweeps - the point of the method.
- Doolittle: L has 1's on the diagonal; Crout: U has them; Cholesky: A = L L^T for symmetric positive definite matrices - the named variants GATE may reference.
- det(A) = product of U's diagonal entries (with unit-diagonal L) - the fastest determinant after a decomposition.
- When a pivot is zero, elimination without swaps fails; either swap rows (adding the P factor) or declare 'no LU without pivoting'.

**Solved example - decompose, then solve:** worked slowly, step by step.

1. Question: factor A = [4 3; 6 3] as L U and solve A x = (10, 12).
2. Eliminate: m = 6/4 = 3/2; U = [4 3; 0 -3/2]; L = [1 0; 3/2 1].
3. Forward: L y = (10, 12) gives y1 = 10 and (3/2)(10) + y2 = 12, so y2 = -3.
4. Backward: U x = y gives (-3/2)x2 = -3, so x2 = 2; then 4x1 + 3(2) = 10, so x1 = 1.
5. Final answer: x = (1, 2) - verified by direct multiplication: 4(1) + 3(2) = 10 and 6(1) + 3(2) = 12.

**Solved example - the determinant from the factors:** worked slowly, step by step.

1. Question: using the decomposition above, what is det(A)?
2. det(A) = det(L) det(U); L is unit lower triangular, so det(L) = 1.
3. det(U) = product of its diagonal = 4 x (-3/2) = -6.
4. So det(A) = -6.
5. Final answer: -6 - and the direct formula 4x3 - 3x6 = -6 confirms it; the two routes must always agree.

**GATE-level points:** what the exam does with this topic.

- GATE LU questions: carry out a small decomposition, fill a missing L or U entry, or extract the determinant from U's diagonal.
- The multiplier rule (entry over pivot, stored where it cleared) generates both L and the options' distractors.
- Existence: LU without pivoting needs nonzero leading principal minors - asked as true/false with a zero-pivot counterexample.

**Common mistakes:** avoid these and half the wrong options die.

- Storing multipliers in U's cells - L keeps the multipliers, U keeps the elimination result.
- Mixing forward and backward substitution directions - L is top-down, U is bottom-up.
- Forgetting L's unit diagonal in Doolittle form (writing the pivots into L).
- Solving U x = b instead of U x = y - the forward sweep must happen first.

> **Quick revision:** *A = LU: L = multipliers + unit diagonal (Doolittle); U = elimination result. Multiplier = entry-to-kill / pivot, stored in the cleared cell. Solve: L y = b forward, then U x = y backward. det(A) = product of U's diagonal. Exists without pivoting iff leading principal minors nonzero; swaps give P A = L U.*

## Chapter 6 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formulas and shortcuts, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Matrix product** | (AB)ij = row i of A dot column j of B; m x k times k x n gives m x n - the inner dimensions must match. |
| **Transpose** | rows become columns; (AB)^T = B^T A^T - the reversal is the remembered law. |
| **Determinant** | the volume-scaling number; det of 2 x 2 is ad - bc; zero determinant = singular = not invertible. |
| **Singular matrix** | det = 0: rows (or columns) dependent - the matrix collapses space and has no inverse. |
| **Triangular determinant** | for upper or lower triangular matrices, det = product of diagonal entries - the shortcut behind LU-based determinants. |
| **Cofactor expansion** | det = sum over a row (or column) of entry x sign x minor; signs alternate in a checkerboard starting +. |
| **Gaussian elimination** | row-reduce to upper triangular, then back-substitute - the algorithm every solver implements. |
| **Rank** | the number of independent rows; rank(A) = rank([A\|b]) means consistent, and consistency plus rank n means unique. |
| **Consistent system** | at least one solution; inconsistent systems contain a contradiction (0 = 1) after elimination. |
| **Cramer's rule** | each unknown = a ratio of determinants: replace that unknown's column with b; det(A) in the denominator - 2 x 2 exam speed. |
| **Homogeneous system** | b = 0: always consistent (trivial solution x = 0); nontrivial solutions exist exactly when det(A) = 0. |
| **Free variable** | an unknown not pinned by a pivot; each free variable gives one dimension of infinitely many solutions. |
| **Eigenvalue** | a scalar lambda with A v = lambda v for some nonzero v; roots of det(A - lambda I) = 0. |
| **Eigenvector** | a nonzero direction the matrix preserves up to scale; defined up to any nonzero multiple. |
| **Characteristic equation** | det(A - lambda I) = 0; for 2 x 2: lambda^2 - (trace) lambda + det = 0 - write it down first, always. |
| **Trace** | sum of diagonal entries = sum of eigenvalues. |
| **Spectral facts** | det = product of eigenvalues; eigenvalue 0 present means singular; triangular matrices own their diagonal as eigenvalues. |
| **Diagonalisation** | A = P D P^-1 with D diagonal of eigenvalues and P of eigenvectors; n distinct eigenvalues guarantee it. |
| **LU decomposition** | A = L U with L lower triangular (unit diagonal in Doolittle form) and U upper triangular; records Gaussian elimination's work. |
| **Multiplier** | the m = entry/pivot stored in L at the position it cleared; L is the multipliers plus 1's on the diagonal. |
| **Forward substitution** | solve L y = b top-down: each y comes directly from the ones above it. |
| **Backward substitution** | solve U x = y bottom-up: each x from the ones below it. |
| **Leading principal minor** | the determinant of the top-left k x k block; LU (without pivoting) exists exactly when they are all nonzero. |
| **Permutation form** | P A = L U when elimination needs row swaps; P records the swaps. |
| **Linear system trichotomy** | unique solution (det nonzero), infinitely many (dependent), or none (inconsistent) - the complete verdict list for square systems. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **2 x 2: det = ad - bc; inverse = (1/det)[d -b; -c a]** | example [4 7; 2 6]: det 10, inverse [6 -7; -2 4]/10. |
| **det(AB) = det(A)det(B); det(A^T) = det(A); (AB)^T = B^T A^T** | the order-reversal laws; det(A+B) has no rule. |
| **Triangular determinant = product of diagonal; AP rows -> det 0** | [1 2 3; 4 5 6; 7 8 9]: det 0 (row3 - row2 = row2 - row1). |
| **System verdicts** | det != 0: unique; det = 0 + contradiction: none; det = 0 + dependent: infinitely many. Worked: x + y = 3, 2x + 4y = 8 -> (2, 1). |
| **Cramer's rule** | x = det([b, col2])/det(A), y = det([col1, b])/det(A) - worked: x = 2, y = 1. |
| **Homogeneous: nontrivial iff det = 0; more unknowns than equations -> nontrivial guaranteed** | x + 2y = 0, 2x + 4y = 0: solutions y = -x/2. |
| **Characteristic: lambda^2 - (trace) lambda + det = 0; sum = trace, product = det** | [2 1; 1 2]: lambda = 1, 3 with eigenvectors (1,-1), (1,1); [5 4; 1 2]: lambda = 1, 6. |
| **Triangular eigenvalues = diagonal** | [2 5; 0 3]: eigenvalues 2, 3. |
| **LU: A = LU, L = multipliers + 1's, U = pivots** | [4 3; 6 3] = [1 0; 3/2 1][4 3; 0 -3/2]; det = 4 x (-3/2) = -6; solves x + y = 3-style systems in two sweeps. |

### Important concepts

- Determinants test invertibility and decide the system verdict; their laws (products, transposes, row operations) drive every computation.
- Gaussian elimination computes both the solution and the rank; the trichotomy is decided by det and consistency.
- Eigenvalues compress a matrix's action into scalars; trace and determinant are their sum and product; eigenvectors come from (A - lambda I) v = 0.
- LU decomposition is Gaussian elimination's bookkeeping: L stores multipliers, U the pivots; solving splits into forward and backward sweeps.
- Every matrix quantity here is checkable: substitute solutions, multiply A A^-1 = I, verify A v = lambda v, confirm L U = A.
- The chapter's numbers are small by design - accuracy, not speed, is the differentiator.

### Common mistakes

- Assuming AB = BA - matrix multiplication reverses on transposes and inverses, but not itself.
- Computing det(A+B) = det(A) + det(B) - false in general; only products multiply.
- Forgetting the alternating signs (-1)^(i+j) in cofactor expansion.
- Inverting a matrix without checking det is nonzero first - and without multiplying back to check.
- Declaring 'no solution' when the determinant is zero - zero determinant means NOT unique; consistency then decides between none and infinitely many.
- Forgetting the trivial solution always exists for homogeneous systems - the question asks about NONTRIVIAL ones.
- Dropping a sign during Cramer's rule - always substitute the answer back into the original equations.
- Counting equations instead of ranks - dependent equations count once.
- Using det(A - lambda I) with a sign error in the 2 x 2 formula - write lambda^2 - (trace) lambda + det = 0 instead.
- Reporting the eigenvector's wrong sign pairing: check each eigenvector against ITS eigenvalue by multiplication.
- Forgetting eigenvalue 0 means singular - and that a singular matrix always has 0 among its eigenvalues.
- Claiming distinct eigenvectors for a repeated eigenvalue - a repeated eigenvalue may or may not give two independent eigenvectors.
- Storing multipliers in U's cells - L keeps the multipliers, U keeps the elimination result.
- Mixing forward and backward substitution directions - L is top-down, U is bottom-up.
- Forgetting L's unit diagonal in Doolittle form (writing the pivots into L).
- Solving U x = b instead of U x = y - the forward sweep must happen first.
- Leaving answers unverified - a linear algebra answer that has not been substituted back is only a hypothesis.

### GATE examination notes

- The official topics - matrices; determinants; system of linear equations; eigenvalues and eigenvectors; LU decomposition - map one-to-one onto this chapter's four lessons.
- Eigenvalue questions also feed the Algorithms and Machine Learning contexts (spectral graph theory, PCA) - the same routine, different costumes.
- All practice questions below are original GATE-style items; every answer was verified by exact computation (inverses by multiplication, eigenvalues by the characteristic equation, LU by matrix product).

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) What is the determinant of [3 1; 6 2]?

- (A) 0
- (B) 6
- (C) 12
- (D) -12

**Q2.** (E) For matrices A (2x3) and B (3x4), the product AB has shape:

- (A) 2x4
- (B) 3x3
- (C) 4x2
- (D) undefined

**Q3.** (M) The eigenvalues of [2 1; 1 2] are:

- (A) 1 and 2
- (B) 1 and 3
- (C) 2 and 3
- (D) 0 and 3

**Q4.** (M) A 2x2 matrix has trace 5 and determinant 6. Its eigenvalues are:

- (A) 2 and 3
- (B) 1 and 5
- (C) -1 and -6
- (D) 1 and 6

**Q5.** (M) The system x + y = 2, x - y = 0 has:

- (A) no solution
- (B) the unique solution (1, 1)
- (C) infinitely many solutions
- (D) the unique solution (2, 0)

**Q6.** (M) A homogeneous square system has a nontrivial solution exactly when:

- (A) the determinant is nonzero
- (B) the determinant is zero
- (C) the trace is zero
- (D) always

**Q7.** (H) The eigenvalues of the upper triangular [2 5; 0 3] are:

- (A) 2 and 5
- (B) 2 and 3
- (C) 5 and 3
- (D) 6 and 15

**Q8.** (H) In the LU decomposition (Doolittle) of [4 3; 6 3], the entry U[2][2] is:

- (A) 3/2
- (B) -3/2
- (C) 6
- (D) 0

**Q9.** (H) A 3x3 matrix has eigenvalues 1, 2 and 3. Its determinant and trace are:

- (A) 6 and 6
- (B) 5 and 6
- (C) 6 and 5
- (D) 3 and 1

**Q10.** (H) If A has eigenvalue 2 (with eigenvector v), then A^3 v equals:

- (A) 2v
- (B) 6v
- (C) 8v
- (D) cannot be determined

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **A** | 3x2 - 1x6 = 0 - singular (row 2 = 2 x row 1). |
| 2 | **A** | Inner dimensions agree (3); the result is 2 x 4. |
| 3 | **B** | lambda^2 - 4lambda + 3 = 0 -> (lambda-1)(lambda-3) = 0; sum 4 = trace, product 3 = det. |
| 4 | **A** | lambda^2 - 5lambda + 6 = 0 -> 2 and 3 (they sum to 5, multiply to 6). |
| 5 | **B** | det = -2 nonzero -> unique; solving gives x = y = 1. |
| 6 | **B** | det = 0 makes A singular: some nonzero v has A v = 0. |
| 7 | **B** | Triangular matrices own their diagonal as eigenvalues. |
| 8 | **B** | R2 - (3/2)R1: 3 - 4.5 = -1.5 = -3/2 (and L[2][1] = 3/2). |
| 9 | **A** | Product 1x2x3 = 6 = det; sum 1+2+3 = 6 = trace. |
| 10 | **C** | A^3 has eigenvalue 2^3 = 8: A(A(Av)) = A(A 2v) = A 4v = 8v. |

</details>
