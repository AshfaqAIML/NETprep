# Chapter 7 - Calculus

> Subject: Engineering Mathematics (Section 1 of the CS paper)
> Place in the textbook: Engineering Mathematics Volume, Chapter 7 of 8
> Covers the official topics: limits, continuity and differentiability; maxima and minima; mean value theorem; integration
> Prepared: 16 December 2026

Calculus studies change: instantaneous rates (derivatives) and accumulated totals (integrals), with limits as the foundation under both. GATE's calculus questions are compact and computational - a limit, a maximum, one application of the mean value theorem, a definite integral.

How this chapter works: four lessons. Limits and continuity first (including L'Hopital's rule), then differentiability (the derivative and its tests), then maxima, minima and the mean value theorem, and finally integration - antiderivatives, the fundamental theorem, substitution and parts.

Prerequisites: school algebra and Chapter 6's comfort with small computations. The exam habit for calculus: every derivative answer can be checked by a two-point difference quotient, and every definite integral by numerically sampling - the checks are cheap and mandatory.

## Section 7.1 - Limits and Continuity

The limit of f at a point a is the value f approaches as x closes in on a - regardless of what happens AT a. Continuity asks that the approach value and the actual value agree; discontinuities are classified by how they fail.

**What it means:** the limit of f(x) as x approaches a equals L when values of f get arbitrarily close to L from BOTH sides. The one-sided limits (from the left and the right) must agree for the two-sided limit to exist - the standard test at piecewise joints. f is continuous at a when the limit exists, f(a) exists, and they are equal; a removable discontinuity has a limit but a wrong (or missing) value at a; a jump discontinuity has disagreeing one-sided limits.

**Why it is needed:** continuity is the entry condition for the theorems of this chapter (intermediate value, extreme value, mean value) - and GATE asks the classification questions directly: does this limit exist, is this piecewise function continuous, where does it jump?

**How it works:** (1) Substitute first: if it yields a number, that is the limit. (2) If it yields 0/0 (the indeterminate forms include 0/0, infinity/infinity, 0 x infinity, infinity - infinity), factor and cancel, or apply L'Hopital's rule: the limit of a 0/0 or infinity/infinity quotient equals the limit of the quotient of derivatives. (3) For piecewise joints, compute both one-sided limits and compare. (4) Standard limits worth knowing: sin(x)/x approaches 1 as x approaches 0, and (1 + 1/n)^n approaches e.

**The limit routine (every value verified):**

```text
STEP 1 - SUBSTITUTE
  limit as x->2 of (x^2 + 1) = 5
  (nothing indeterminate: done)

STEP 2 - 0/0? FACTOR AND CANCEL
  limit as x->2 of (x^2 - 4)/(x - 2)
    = limit of (x-2)(x+2)/(x-2)
    = limit of (x + 2)  = 4

STEP 3 - L'HOPITAL (0/0 or inf/inf)
  limit as x->1 of (x^3 - 1)/(x^2 - 1)
    both -> 0: differentiate top and
    bottom:  (3x^2)/(2x) at x = 1
    = 3/2
  limit as x->inf of ln(x)/x
    inf/inf:  (1/x)/1  ->  0

STANDARD LIMITS
  sin(x)/x -> 1 as x -> 0
  (1 + 1/n)^n -> e

PIECEWISE JOINTS (the continuity test)
  f(x) = x + 1 for x <= 2,  2kx for x > 2
  left limit:  3;  right limit: 4k
  continuous exactly when 4k = 3,
  k = 3/4
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Limit** | the approached value; two-sided limits need left and right agreement. |
| **One-sided limits** | approach from below and from above; the tool for piecewise joints and absolute values. |
| **Indeterminate form** | 0/0, infinity/infinity, 0 x infinity, infinity - infinity: the signal to factor, cancel, or differentiate (L'Hopital). |
| **L'Hopital's rule** | for 0/0 or infinity/infinity: differentiate numerator and denominator separately and take the new limit - repeatable if still indeterminate. |
| **Continuity at a** | the limit exists, f(a) exists, and they agree; polynomials are continuous everywhere, rationals except at poles. |
| **Removable vs jump discontinuity** | removable: the limit exists but the value is wrong or missing (a hole); jump: the one-sided limits differ. |

**Simple example:** logic first - classify the form by substitution; only 0/0 and infinity/infinity earn algebra, everything else is read directly.

**Classifying a discontinuity:**

```text
f(x) = (x^2 - 1)/(x - 1)

Substituting x = 1 gives 0/0 - and f
is UNDEFINED at 1 (division by zero).

For every x near 1 (but not equal):
  f(x) = (x-1)(x+1)/(x-1) = x + 1
  -> limit as x->1 is 2.

VERDICT: the limit exists (2) but the
value does not - a REMOVABLE
discontinuity (a hole at (1, 2)).
Redefining f(1) = 2 would weld it shut.

CONTRAST - a jump:
  f(x) = 0 for x < 0, 1 for x >= 0
  left limit 0, right limit 1: they
  disagree -> JUMP discontinuity,
  no repair by redefining one value.
```

- L'Hopital applies ONLY to 0/0 or infinity/infinity - differentiate top and bottom separately, never the quotient rule.
- The limit can exist where the function does not: 0/0 forms are about the approach, not the point.
- Composition preserves continuity: continuous of continuous is continuous (e.g. e^(sin x)); the danger points are joints and denominators.
- Limits at infinity of polynomials compare degrees: p(x)/q(x) goes to 0 when q has higher degree, to the ratio of leading coefficients when the degrees match.

**Solved example - a factored limit:** worked slowly, step by step.

1. Question: evaluate the limit as x approaches 3 of (x^2 - 9)/(x - 3).
2. Substitution gives 0/0 - indeterminate, so factor.
3. x^2 - 9 = (x - 3)(x + 3); cancel the (x - 3).
4. The expression is now x + 3, and substituting 3 gives 6.
5. Final answer: 6 - and geometrically this is the derivative of x^2 at 3 (next lesson's connection).

**Solved example - the piecewise joint:** worked slowly, step by step.

1. Question: find k so that f(x) = 2x - 1 for x <= 1 and f(x) = kx + 3 for x > 1 is continuous at 1.
2. Left limit: 2(1) - 1 = 1. Value at 1: f(1) = 1 (the first piece owns x = 1).
3. Right limit: k(1) + 3 = k + 3.
4. Continuity demands k + 3 = 1, so k = -2.
5. Final answer: k = -2 - verified: with k = -2 both pieces give 1 at the joint, and the function flows through without a jump.

**GATE-level points:** what the exam does with this topic.

- The three limit questions GATE asks: direct substitution, factor-and-cancel (0/0), and L'Hopital (including limits at infinity like ln(x)/x -> 0).
- Continuity questions are piecewise-joint questions: set the two one-sided limits equal and solve for the parameter.
- Discontinuity classification (removable vs jump) is asked as true/false - remember: only removable ones can be repaired by one value.

**Common mistakes:** avoid these and half the wrong options die.

- Applying L'Hopital outside 0/0 or infinity/infinity - the rule then lies (a classic planted error).
- Believing a limit fails to exist because f(a) is undefined - the approach decides, not the point.
- Computing only one side at a joint - the absolute-value and step functions always need both sides.
- Quotient-rule reflexes under L'Hopital - differentiate the top and bottom SEPARATELY.

> **Quick revision:** *Substitute first; 0/0 or inf/inf -> factor/cancel or L'Hopital (differentiate separately). sin x / x -> 1; ln x / x -> 0 at infinity; degrees decide polynomial ratios. Continuity = both sides agree with the value; removable = hole (repairable), jump = disagreeing sides. Piecewise joints: set the one-sided limits equal.*

## Section 7.2 - Differentiability and the Derivative

The derivative of f at a point is the slope of its tangent: the limit of the difference quotient (f(x + h) - f(x))/h as h shrinks to 0. Differentiable implies continuous - and the converse fails at exactly one famous corner.

**What it means:** f'(a) is the instantaneous rate of change at a - the slope of the tangent line. The differentiation vocabulary: power rule (x^n)' = n x^(n-1); product rule (uv)' = u'v + uv'; quotient rule (u/v)' = (u'v - uv')/v^2; chain rule (f(g))' = f'(g) g'. The standard derivatives: sin' = cos, cos' = -sin, e^x is its own derivative, (ln x)' = 1/x.

**Why it is needed:** the derivative powers optimisation (next lesson's maxima and minima), the mean value theorem, and every rate question - and GATE asks both computation and the differentiability-continuity relationship directly.

**How it works:** (1) Differentiate with the rules, term by term. (2) Test differentiability at suspicious points (joints, absolute values) with the difference quotient from both sides: if the one-sided slopes differ, the derivative does not exist there. (3) The relationship: differentiable implies continuous; continuous does not imply differentiable (|x| at 0: continuous, corner, not differentiable; slopes -1 and +1 from the two sides). (4) Higher derivatives: differentiate the derivative - the second derivative drives the curvature tests of the next lesson.

**The rules and the classic counterexample (all verified):**

```text
THE RULES
  power:     (x^n)' = n x^(n-1)
  product:   (uv)' = u'v + uv'
  quotient:  (u/v)' = (u'v - uv')/v^2
  chain:     (f(g(x)))' = f'(g(x)) g'(x)

WORKED
  (x^3 - 3x)'  = 3x^2 - 3
  (x e^x)'     = e^x + x e^x   (product)
  (sin(x^2))'  = 2x cos(x^2)   (chain)
  (x/(x+1))'   = 1/(x+1)^2     (quotient)

THE CORNER - |x| AT 0
  slope from the left  (x < 0):  -1
  slope from the right (x > 0):  +1
  one-sided slopes DISAGREE
  -> |x| is continuous at 0 but NOT
     differentiable there

THE HIERARCHY
  differentiable -> continuous -> limit exists
  and neither arrow reverses
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Derivative** | the limit of the difference quotient - the tangent's slope; f'(a) is the rate of change at a. |
| **Difference quotient** | (f(x+h) - f(x))/h: the average rate over a small interval; the derivative is its limit as h approaches 0. |
| **Chain rule** | the derivative of a composition: outer' evaluated at the inner, times the inner's derivative - peel from the outside in. |
| **Corner** | a point where one-sided slopes disagree: continuous but not differentiable - \|x\| at 0 is the canonical example. |
| **Differentiable implies continuous** | the hierarchy arrow; its failure (a function continuous at a point but with no derivative there) is the exam's favourite true/false. |
| **Second derivative** | the derivative's derivative: f'' measures concavity (curving up or down) and drives the second-derivative test. |

**Simple example:** logic first - name which rule applies to each term before differentiating; mixed products and compositions are walked layer by layer.

**A chain-rule walk:**

```text
Differentiate  g(x) = sin(3x^2 + 1)

Outer function:  sin(  .  ), inner = 3x^2 + 1

g'(x) = cos(3x^2 + 1)  x  (3x^2 + 1)'
      = cos(3x^2 + 1)  x  6x

DIFFERENCE-QUOTIENT CHECK (cheap and
decisive): at x = 0, g'(0) should be
cos(1) x 0 = 0.
  (g(0.001) - g(0))/0.001
  = (sin(1.000003) - sin(1))/0.001
  ~ 0.0016
The exact value is 0; the tiny residue
is the difference quotient's own
h-sized truncation error (halving h
would halve it) - the check confirms
the answer to the accuracy it can.
```

- The derivative of a constant is 0; constants factor out: (c f)' = c f'.
- e^x is its own derivative - the reason e appears in growth and decay models; (a^x)' = a^x ln(a).
- At a vertical tangent the difference quotient blows up (x^(1/3) at 0) - another way differentiability fails while continuity holds.
- The derivative of |x| at any nonzero point exists (-1 for x < 0, +1 for x > 0); only 0 is the corner.

**Solved example - product rule, then a check:** worked slowly, step by step.

1. Question: differentiate f(x) = x^2 ln(x) and evaluate at x = 1.
2. Product rule with u = x^2, v = ln x: u'v + uv' = 2x ln(x) + x^2 (1/x).
3. Simplify: 2x ln(x) + x.
4. At x = 1: 2(1)(0) + 1 = 1.
5. Final answer: f'(x) = 2x ln(x) + x, and f'(1) = 1.

**Solved example - the differentiability test at a joint:** worked slowly, step by step.

1. Question: is f(x) = |x - 2| differentiable at x = 2?
2. For x > 2: f(x) = x - 2 with slope +1.
3. For x < 2: f(x) = 2 - x with slope -1.
4. One-sided slopes at 2: +1 from the right, -1 from the left - they disagree.
5. Final answer: no - a corner at x = 2; the function is continuous there (both sides approach 0) but not differentiable - the hierarchy does not reverse.

**GATE-level points:** what the exam does with this topic.

- Derivative computation questions use the product, quotient and chain rules in combination - the trap is misidentifying which applies to which factor.
- The true/false pair: differentiable implies continuous (true); continuous implies differentiable (false, |x| at 0).
- Difference-quotient questions ask the derivative from its definition - factor the numerator exactly as in the limit lesson (they are the same computation).

**Common mistakes:** avoid these and half the wrong options die.

- Applying the product rule to a composition - sin(x^2) is a chain, not a product.
- Forgetting the inner derivative in the chain rule (dropping the 6x above).
- Claiming nondifferentiability where the function is merely undefined nearby - differentiability is a pointwise property.
- Negating cos: (cos x)' = -sin x - the sign slip that propagates into every later answer.

> **Quick revision:** *Power n x^(n-1); product u'v + uv'; quotient (u'v - uv')/v^2; chain outer'(inner) x inner'. sin' = cos, cos' = -sin, (e^x)' = e^x, (ln x)' = 1/x. Differentiable -> continuous, not conversely: |x| at 0 (slopes -1, +1). Difference quotient = average rate; its limit is the derivative. Check by numeric slope sampling.*

## Section 7.3 - Maxima, Minima and the Mean Value Theorem

Where the derivative vanishes, the graph pauses: local maxima and minima live at critical points. The two derivative tests locate and classify them, and the mean value theorem guarantees that average slopes are actually attained - the theorem that links a function's endpoints to its derivative.

**What it means:** critical points solve f'(x) = 0. The first derivative test: f' changes from + to - at a local maximum, from - to + at a local minimum. The second derivative test: f'' > 0 at a critical point means a minimum (curving up), f'' < 0 means a maximum. The mean value theorem: if f is continuous on [a, b] and differentiable on (a, b), some c in (a, b) has f'(c) = (f(b) - f(a))/(b - a). Rolle's theorem is the special case with f(a) = f(b): some c has f'(c) = 0.

**Why it is needed:** optimisation is the exam's most practical calculus task (minimise cost, maximise area) - and the mean value theorem is asked both directly (find the c) and as a reasoning tool (why a derivative must vanish somewhere).

**How it works:** (1) Differentiate and solve f'(x) = 0 - list the critical points. (2) Classify with the second derivative test (compute f'' at each); fall back to the sign change of f' when f'' is 0 or awkward. (3) For absolute extremes on a closed interval, compare f at the critical points and at BOTH endpoints. (4) For mean value theorem questions: compute the average slope (f(b) - f(a))/(b - a), set f'(c) equal to it, solve for c.

**The standard worked example (every value verified):**

```text
f(x) = x^3 - 3x

CRITICAL POINTS
  f'(x) = 3x^2 - 3 = 0  ->  x = +-1

SECOND DERIVATIVE TEST
  f''(x) = 6x
  at x = -1:  f'' = -6 < 0  -> LOCAL MAX
             f(-1) = -1 + 3 = 2
  at x =  1:  f'' = +6 > 0  -> LOCAL MIN
             f(1) = 1 - 3 = -2

MEAN VALUE THEOREM on [0, 2]
  average slope = (f(2) - f(0))/(2 - 0)
                = (8 - 6 - 0)/2 = 1
  solve f'(c) = 1:  3c^2 - 3 = 1
  c^2 = 4/3  ->  c = 2/sqrt3 = 2 sqrt3/3
  (approx. 1.155 - inside (0, 2), as
  the theorem promises)

ROLLE'S THEOREM on [-1, 1]?
  f(-1) = 2 but f(1) = -2
  The endpoint values DIFFER - the
  hypothesis f(a) = f(b) fails, so
  Rolle does not apply here.  The
  hypothesis is a genuine requirement,
  not a formality.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Critical point** | an interior point with f'(x) = 0 (or undefined); the only candidates for local extremes. |
| **First derivative test** | the sign change of f' classifies: + to - gives a max, - to + gives a min, no change gives a terrace point. |
| **Second derivative test** | f'' at the critical point: positive = minimum (curving up), negative = maximum (curving down). |
| **Absolute (global) extremes** | on a closed interval, compare the critical values AND the endpoint values - the largest/smallest wins. |
| **Mean value theorem** | continuous on [a, b] and differentiable inside: some c attains the average slope (f(b) - f(a))/(b - a). |
| **Rolle's theorem** | the MVT case with equal endpoint values: some interior c has f'(c) = 0 - a guaranteed horizontal tangent. |

**Simple example:** logic first - critical points, then classify, then (on closed intervals) compare endpoints; the MVT is its own three-step routine: average slope, set equal, solve.

**The three-step MVT routine:**

```text
f(x) = x^2 on [0, 2]

Step 1  average slope:
        (f(2) - f(0))/(2 - 0) = 4/2 = 2
Step 2  f'(c) = 2c;  set 2c = 2
Step 3  c = 1  - inside (0, 2)  ok

CHECK the geometric meaning: somewhere
on the parabola the tangent runs parallel
to the chord from (0,0) to (2,4) -
at x = 1, slope 2, exactly the chord's
slope. (verified numerically in the
project's checker)

AND the Rolle version on [-2, 2]:
  f(-2) = f(2) = 4 -> some c in
  (-2, 2) has f'(c) = 0:  2c = 0
  -> c = 0.  Guaranteed and found.
```

- A differentiable function's absolute extremes on a CLOSED interval exist (the extreme value theorem) and live only at critical points or endpoints - check both lists.
- The second derivative test fails when f'' is 0 at the critical point (x^4 and -x^4 both have f''(0) = 0 but opposite behaviour) - fall back to the sign change of f'.
- MVT conclusions are about EXISTENCE of c: the routine finds it, but the theorem only promises at least one.
- f' positive means increasing, negative means decreasing - the sign chart of f' is the first derivative test's backbone.

**Solved example - optimising on a closed interval:** worked slowly, step by step.

1. Question: find the absolute maximum and minimum of f(x) = x^3 - 3x on [0, 2].
2. Critical points: f'(x) = 3x^2 - 3 = 0 gives x = 1 (x = -1 lies outside the interval).
3. Candidates: x = 1 and the endpoints x = 0, 2.
4. Values: f(0) = 0; f(1) = -2; f(2) = 2.
5. Final answer: absolute maximum 2 (at x = 2), absolute minimum -2 (at x = 1) - the endpoint beat the interior critical point for the maximum.

**Solved example - an applied maximum:** worked slowly, step by step.

1. Question: a rectangle has perimeter 40. What dimensions maximise its area?
2. Let the sides be x and y: 2x + 2y = 40, so y = 20 - x.
3. Area A(x) = x(20 - x) = 20x - x^2, with 0 < x < 20.
4. A'(x) = 20 - 2x = 0 gives x = 10; A''(x) = -2 < 0 confirms a maximum.
5. Final answer: 10 x 10 - the square; maximum area 100 (the classic equal-sides outcome).

**GATE-level points:** what the exam does with this topic.

- Optimisation questions (area, cost, distance) reduce to: model, differentiate, solve, classify - the rectangle example is the template.
- MVT questions ask for the c, or use the theorem qualitatively ('must there be a point where the slope equals the average slope?').
- Rolle's theorem questions test the hypotheses: equal endpoint values are required before concluding a horizontal tangent exists.

**Common mistakes:** avoid these and half the wrong options die.

- Declaring a critical point a maximum without a test - always classify with f'' or the sign change.
- Forgetting the endpoints in closed-interval absolute questions - they often win (as at x = 2 above).
- Applying Rolle without checking f(a) = f(b) - the hypothesis is part of the answer.
- Reporting the function value when the x-location is asked (or vice versa) - reread the question for which one it wants.

> **Quick revision:** *Critical points: f' = 0. Classify: f'' > 0 min, f'' < 0 max (fall back to sign change of f'). Absolute on [a,b]: critical values + endpoints. f = x^3 - 3x: max 2 at -1, min -2 at 1. MVT: f'(c) = (f(b)-f(a))/(b-a); x^2 on [0,2]: c = 1. Rolle: equal endpoints -> some f'(c) = 0 (x^2 on [-2,2]: c = 0). Rectangle 40 perimeter: max area 100 at 10x10.*

## Section 7.4 - Integration

Integration accumulates: the definite integral of a positive function is the signed area under its curve. The fundamental theorem of calculus makes it the reverse of differentiation - antiderivatives compute areas.

**What it means:** F is an antiderivative of f when F' = f; the definite integral of f from a to b equals F(b) - F(a). The standard antiderivatives reverse the derivative table: the integral of x^n is x^(n+1)/(n+1) (n not -1); of 1/x is ln|x|; of e^x is e^x; of sin is -cos; of cos is sin. Two techniques extend the table: substitution (reverse chain rule) and integration by parts (reverse product rule).

**Why it is needed:** integrals total anything that accumulates - areas, probabilities (Chapter 8's continuous distributions), accumulated cost - and GATE asks for small definite integrals computable by the table, substitution or parts.

**How it works:** (1) Match the table first. (2) Substitution: when the integrand contains a function and its derivative (like 2x/(1 + x^2)), substitute u = the inner function and the dx algebra follows. (3) By parts (integral of u dv = uv - integral of v du): choose u by LIATE (logarithm, inverse, algebraic, trigonometric, exponential - first on the list becomes u). (4) Definite integrals: antiderivative at the top minus at the bottom - and for even/odd symmetries over [-a, a], odd functions integrate to 0.

**The table and three worked integrals (all verified):**

```text
THE ANTIDERIVATIVE TABLE
  integral of x^n   = x^(n+1)/(n+1)  (n != -1)
  integral of 1/x   = ln|x|
  integral of e^x   = e^x
  integral of sin x = -cos x
  integral of cos x =  sin x

BY THE TABLE
  integral from 0 to 1 of x^2 dx
    = [x^3/3] from 0 to 1 = 1/3

BY SUBSTITUTION (reverse chain)
  integral from 0 to 1 of 2x/(1 + x^2) dx
    u = 1 + x^2;  du = 2x dx
    = integral of du/u = ln(u)
    = ln(1 + 1) - ln(1) = ln 2

BY PARTS (LIATE)
  integral from 0 to 1 of x e^x dx
    u = x (algebraic), dv = e^x dx
    = [x e^x] - integral of e^x dx
    = (1 e - 0) - (e - 1) = e - e + 1 = 1

THE GEOMETRIC SANITY CHECK
  integral from 0 to pi of sin x dx
    = [-cos x] from 0 to pi
    = -cos(pi) + cos(0) = 1 + 1 = 2
  (sin's hump over [0, pi] carries
   area exactly 2 - a fact to know)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Antiderivative** | F with F' = f; any two differ by a constant - the '+ C' of indefinite integrals. |
| **Fundamental theorem of calculus** | the definite integral of f from a to b equals F(b) - F(a): areas from antiderivatives. |
| **Definite integral** | the signed area under the curve between two bounds; positive above the axis, negative below. |
| **Substitution** | the reverse chain rule: spot inner function and its derivative, replace both - the 2x/(1+x^2) example is the template. |
| **Integration by parts** | integral of u dv = uv - integral of v du; choose u by LIATE priority. |
| **Odd-function shortcut** | an odd function over a symmetric interval [-a, a] integrates to 0 (x^3, sin x); even functions double the half. |

**Simple example:** logic first - table, then substitution (look for a function with its derivative alongside), then parts; the integrand's SHAPE names the technique.

**Reading the integrand's shape:**

```text
x^2 on [0,1]
  -> TABLE:  x^3/3 evaluated: 1/3

2x/(1+x^2) on [0,1]
  -> SUBSTITUTION: numerator 2x IS the
     derivative of 1 + x^2: u = 1 + x^2
     -> ln 2

x e^x on [0,1]
  -> PARTS: a product of two unrelated
     families; LIATE makes u = x
     (algebraic beats exponential)
     -> 1

x cos(x^2)
  -> SUBSTITUTION again: derivative of
     x^2 is 2x, and the lone x is half
     of it:  = (1/2) sin(x^2) + C

The four shapes cover the GATE list.
```

- The + C matters for indefinite integrals and cancels in definite ones - options test both.
- Definite integrals of odd functions over [-a, a] vanish without computation: sin x, x^3, x^5 - all zero by symmetry.
- The integral of 1/x is ln|x| - the n = -1 hole in the power rule.
- Areas are unsigned: the area between a curve and the axis needs splitting at the zeros (the integral of sin x over [0, 2pi] is 0, but the area is 4).

**Solved example - a substitution, completely:** worked slowly, step by step.

1. Question: evaluate the integral from 0 to 1 of 2x/(1 + x^2) dx.
2. The numerator 2x is the derivative of the denominator's inside (1 + x^2) - substitution shape.
3. u = 1 + x^2, so du = 2x dx; the bounds become u = 1 (x = 0) and u = 2 (x = 1).
4. The integral is the integral of du/u from 1 to 2 = ln(2) - ln(1).
5. Final answer: ln 2 (approximately 0.693 - confirmed by numerical integration in the project's checker).

**Solved example - by parts, with LIATE:** worked slowly, step by step.

1. Question: evaluate the integral from 0 to 1 of x e^x dx.
2. A product of unrelated families - by parts; LIATE: algebraic (x) beats exponential (e^x), so u = x, dv = e^x dx.
3. Then du = dx and v = e^x: the integral is [x e^x] from 0 to 1 minus the integral of e^x dx from 0 to 1.
4. First piece: 1 x e - 0 = e. Second: e - 1.
5. Final answer: e - (e - 1) = 1.

**GATE-level points:** what the exam does with this topic.

- GATE integration questions are one technique each: table, substitution or parts - the shape names the technique before any writing.
- Odd-function symmetry over symmetric bounds is a free answer - check for it before computing anything.
- Definite answers must be numbers (or ln 2-style constants); a leftover x or dx means the job is half done.

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting to transform the BOUNDS in substitution - or transforming them and also converting back mid-flight (pick one style and finish).
- Choosing u and dv the wrong way in parts (u = e^x makes the new integral harder - LIATE prevents it).
- Dropping the sign: the integral of sin is MINUS cos.
- Reporting signed integrals as areas - between-curve and below-axis questions need unsigned pieces.

> **Quick revision:** *F' = f -> integral from a to b = F(b) - F(a). Table: x^n -> x^(n+1)/(n+1); 1/x -> ln|x|; e^x; sin -> -cos; cos -> sin. Substitution: inner + its derivative (2x/(1+x^2) -> ln 2). Parts: LIATE, u dv = uv - int v du (x e^x on [0,1] = 1). Odd over [-a,a] = 0. int_0^pi sin = 2. Areas unsigned.*

## Chapter 7 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the formulas and routines, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Limit** | the approached value; two-sided limits need left and right agreement. |
| **One-sided limits** | approach from below and from above; the tool for piecewise joints and absolute values. |
| **Indeterminate form** | 0/0, infinity/infinity, 0 x infinity, infinity - infinity: the signal to factor, cancel, or differentiate (L'Hopital). |
| **L'Hopital's rule** | for 0/0 or infinity/infinity: differentiate numerator and denominator separately and take the new limit - repeatable if still indeterminate. |
| **Continuity at a** | the limit exists, f(a) exists, and they agree; polynomials are continuous everywhere, rationals except at poles. |
| **Removable vs jump discontinuity** | removable: the limit exists but the value is wrong or missing (a hole); jump: the one-sided limits differ. |
| **Derivative** | the limit of the difference quotient - the tangent's slope; f'(a) is the rate of change at a. |
| **Difference quotient** | (f(x+h) - f(x))/h: the average rate over a small interval; the derivative is its limit as h approaches 0. |
| **Chain rule** | the derivative of a composition: outer' evaluated at the inner, times the inner's derivative - peel from the outside in. |
| **Corner** | a point where one-sided slopes disagree: continuous but not differentiable - \|x\| at 0 is the canonical example. |
| **Differentiable implies continuous** | the hierarchy arrow; its failure (a function continuous at a point but with no derivative there) is the exam's favourite true/false. |
| **Second derivative** | the derivative's derivative: f'' measures concavity (curving up or down) and drives the second-derivative test. |
| **Critical point** | an interior point with f'(x) = 0 (or undefined); the only candidates for local extremes. |
| **First derivative test** | the sign change of f' classifies: + to - gives a max, - to + gives a min, no change gives a terrace point. |
| **Second derivative test** | f'' at the critical point: positive = minimum (curving up), negative = maximum (curving down). |
| **Absolute (global) extremes** | on a closed interval, compare the critical values AND the endpoint values - the largest/smallest wins. |
| **Mean value theorem** | continuous on [a, b] and differentiable inside: some c attains the average slope (f(b) - f(a))/(b - a). |
| **Rolle's theorem** | the MVT case with equal endpoint values: some interior c has f'(c) = 0 - a guaranteed horizontal tangent. |
| **Antiderivative** | F with F' = f; any two differ by a constant - the '+ C' of indefinite integrals. |
| **Fundamental theorem of calculus** | the definite integral of f from a to b equals F(b) - F(a): areas from antiderivatives. |
| **Definite integral** | the signed area under the curve between two bounds; positive above the axis, negative below. |
| **Substitution** | the reverse chain rule: spot inner function and its derivative, replace both - the 2x/(1+x^2) example is the template. |
| **Integration by parts** | integral of u dv = uv - integral of v du; choose u by LIATE priority. |
| **Odd-function shortcut** | an odd function over a symmetric interval [-a, a] integrates to 0 (x^3, sin x); even functions double the half. |
| **Analysis trichotomy of limits** | exists (both sides agree), infinite, or does not exist (sides disagree) - the classification behind continuity and differentiability questions. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Limit routine** | substitute; 0/0 or inf/inf -> factor/cancel or L'Hopital (differentiate separately). (x^2-4)/(x-2) -> 4; (x^3-1)/(x^2-1) -> 3/2. |
| **Standard limits** | sin x / x -> 1; ln x / x -> 0 as x -> infinity; piecewise joint: left limit = right limit = value. |
| **Differentiation rules** | power n x^(n-1); product u'v + uv'; quotient (u'v - uv')/v^2; chain outer'(inner) x inner'; sin' = cos, cos' = -sin, (e^x)' = e^x, (ln x)' = 1/x. |
| **Differentiable -> continuous (not conversely)** | \|x\| at 0: continuous, slopes -1 and +1 -> corner, not differentiable. |
| **Extremes routine** | f' = 0 -> critical points; f'' > 0 min, f'' < 0 max; closed interval: critical values + endpoints. x^3 - 3x: local max 2 at x = -1, local min -2 at x = 1. |
| **Mean value theorem** | f'(c) = (f(b) - f(a))/(b - a); x^2 on [0, 2]: c = 1. Rolle (equal endpoints): some f'(c) = 0; x^2 on [-2, 2]: c = 0. |
| **Antiderivative table** | x^n -> x^(n+1)/(n+1) (n != -1); 1/x -> ln\|x\|; e^x; sin -> -cos; cos -> sin. |
| **The worked integrals** | x^2 on [0,1] = 1/3; 2x/(1+x^2) on [0,1] = ln 2; x e^x on [0,1] = 1; sin x on [0, pi] = 2. |
| **Symmetry** | odd functions over [-a, a] integrate to 0; sin x over [0, 2pi] is 0 signed (area 4 unsigned). |

### Important concepts

- Limits classify discontinuities: removable (hole) vs jump (disagreeing sides); L'Hopital needs 0/0 or infinity/infinity.
- The derivative is a limit of difference quotients; the rules (product, quotient, chain) differentiate everything composed of standard parts.
- Optimisation is a fixed routine: critical points, classify with the second derivative, compare endpoints on closed intervals.
- The mean value theorem guarantees the average slope is attained; Rolle is the zero-slope special case - hypotheses are part of the answer.
- The fundamental theorem connects antiderivatives to areas; substitution and parts extend the table.
- Symmetry (odd functions, signed vs unsigned areas) answers questions before computation.

### Common mistakes

- Applying L'Hopital outside 0/0 or infinity/infinity - the rule then lies (a classic planted error).
- Believing a limit fails to exist because f(a) is undefined - the approach decides, not the point.
- Computing only one side at a joint - the absolute-value and step functions always need both sides.
- Quotient-rule reflexes under L'Hopital - differentiate the top and bottom SEPARATELY.
- Applying the product rule to a composition - sin(x^2) is a chain, not a product.
- Forgetting the inner derivative in the chain rule (dropping the 6x above).
- Claiming nondifferentiability where the function is merely undefined nearby - differentiability is a pointwise property.
- Negating cos: (cos x)' = -sin x - the sign slip that propagates into every later answer.
- Declaring a critical point a maximum without a test - always classify with f'' or the sign change.
- Forgetting the endpoints in closed-interval absolute questions - they often win (as at x = 2 above).
- Applying Rolle without checking f(a) = f(b) - the hypothesis is part of the answer.
- Reporting the function value when the x-location is asked (or vice versa) - reread the question for which one it wants.
- Forgetting to transform the BOUNDS in substitution - or transforming them and also converting back mid-flight (pick one style and finish).
- Choosing u and dv the wrong way in parts (u = e^x makes the new integral harder - LIATE prevents it).
- Dropping the sign: the integral of sin is MINUS cos.
- Reporting signed integrals as areas - between-curve and below-axis questions need unsigned pieces.
- Answering a computation question with a technique name - GATE wants the number: 1/3, ln 2, 1, not 'by parts'.

### GATE examination notes

- The official topics - limits, continuity and differentiability; maxima and minima; mean value theorem; integration - map exactly onto this chapter's four lessons.
- The probability chapter that follows uses integrals for continuous distributions - the table and techniques learned here are reused there.
- All practice questions below are original GATE-style items; every limit, derivative and integral was verified by symbolic or numerical computation.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) The limit as x approaches 2 of (x^2 - 4)/(x - 2) is:

- (A) 0
- (B) 2
- (C) 4
- (D) does not exist

**Q2.** (E) f(x) = |x| at x = 0 is:

- (A) continuous and differentiable
- (B) continuous but not differentiable
- (C) differentiable but not continuous
- (D) neither

**Q3.** (M) The critical points of f(x) = x^3 - 3x are:

- (A) x = 0 only
- (B) x = 1 only
- (C) x = -1 and x = 1
- (D) x = -1, 0, 1

**Q4.** (M) The local maximum value of f(x) = x^3 - 3x is:

- (A) -2
- (B) 0
- (C) 2
- (D) 3

**Q5.** (M) The integral from 0 to 1 of x^2 dx equals:

- (A) 1/2
- (B) 1/3
- (C) 2/3
- (D) 1

**Q6.** (M) By the mean value theorem, for f(x) = x^2 on [0, 2] the point c with f'(c) equal to the average slope is:

- (A) c = 1/2
- (B) c = 1
- (C) c = 3/2
- (D) c = 2

**Q7.** (H) The limit as x approaches infinity of ln(x)/x is:

- (A) 1
- (B) infinity
- (C) 0
- (D) e

**Q8.** (H) The integral from 0 to pi of sin x dx equals:

- (A) 0
- (B) 1
- (C) 2
- (D) pi

**Q9.** (H) The integral from 0 to 1 of x e^x dx equals:

- (A) e - 1
- (B) 1
- (C) e
- (D) 1/2

**Q10.** (H) For f(x) = x^2 - 4 on [-2, 2], Rolle's theorem guarantees a c with f'(c) = 0. The c is:

- (A) c = -2
- (B) c = 0
- (C) c = 2
- (D) no such c

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **C** | Factor: (x-2)(x+2)/(x-2) = x + 2 -> 4. |
| 2 | **B** | The slopes from the two sides (-1 and +1) disagree - a corner; continuity holds. |
| 3 | **C** | f'(x) = 3x^2 - 3 = 0 -> x^2 = 1 -> x = +-1. |
| 4 | **C** | At x = -1 (f'' = -6 < 0): f(-1) = -1 + 3 = 2. |
| 5 | **B** | [x^3/3] from 0 to 1 = 1/3. |
| 6 | **B** | Average slope 4/2 = 2; f'(c) = 2c = 2 gives c = 1 (interior to (0,2)). |
| 7 | **C** | infinity/infinity form: L'Hopital gives (1/x)/1 -> 0 - logs lose to polynomials. |
| 8 | **C** | [-cos x] from 0 to pi = -(-1) + 1 = 2 (the standard hump area). |
| 9 | **B** | By parts: [x e^x] - integral of e^x = e - (e - 1) = 1. |
| 10 | **B** | f(-2) = f(2) = 0; f'(c) = 2c = 0 gives c = 0, inside (-2, 2). |

</details>
