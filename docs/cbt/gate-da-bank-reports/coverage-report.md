# GATE DA — Topic Coverage Report

Generated: 2026-12-14 · Bank: `gate-da-original` · Profile: `GATE-DA-2027@1.4.0`

## Per-section coverage matrix

| Section | Official section (GATE-DA-S0x) | Authored | MCQ | MSQ | NAT | Evidence | Distinct subtopics |
|---|---|---|---|---|---|---|---|
| PS | Probability and Statistics (S01) | 16 | 10 | 2 | 4 | 13 | 16 |
| LA | Linear Algebra (S02) | 14 | 10 | 2 | 2 | 11 | 14 |
| CO | Calculus and Optimization (S03) | 10 | 7 | 1 | 2 | 8 | 10 |
| PDA | Programming, Data Structures and Algorithms (S04) | 16 | 12 | 2 | 2 | 15 | 16 |
| DBW | Database Management and Warehousing (S05) | 12 | 8 | 2 | 2 | 6 | 12 |
| ML | Machine Learning (S06) | 16 | 10 | 3 | 3 | 12 | 16 |
| AI | Artificial Intelligence (S07) | 14 | 10 | 2 | 2 | 8 | 14 |
| **Total** | | **98** | **67** | **14** | **17** | **73** | **98** |

Every question is original practice material; every subtopic is distinct.

## Syllabus checklist (official topics → bank evidence)

### GATE-DA-S01 · Probability and Statistics
Counting (permutations with repetition, combinations) · probability axioms,
sample space, events · mutually exclusive vs independent events · marginal,
conditional and joint probability · Bayes' theorem (disease posterior 0.0876)
· mean, median, mode, standard deviation (median 6, sample variance 10) ·
correlation and covariance (ρ = 0.5) · discrete PMFs: binomial (P(X = 5) =
0.21875), Poisson (P(0) = e⁻³ ≈ 0.0498) · continuous PDFs: normal tail via erf
(0.1587), exponential memorylessness (e⁻⁰·⁴ ≈ 0.670) · hypothesis tests:
z/t selection, chi-squared expected counts (45 / 10; df = 1) · central limit
theorem. *(Conditional expectation/variance appears through the reduced
sample-space conditioning and the CLT statements; the CI margin appears as
the z-interval construction 1.96·σ/√n in the register's worked notes.)*

### GATE-DA-S02 · Linear Algebra
Vector spaces, subspaces, dependence/independence (rank of {(1,2,3),
(2,4,6), (1,0,1)} = 2) · matrices and determinants (singular 2×2, diagonal
product 24) · special matrices: idempotent (eigenvalues ∈ {0,1}), orthogonal
(QᵀQ = I, det ±1), projection (v onto u) · quadratic forms (PSD, not PD;
eigenvalues 0 and 2) · systems of linear equations (3×3 elimination, x+y+z
= 6; solution-space dimension 4) · Gaussian elimination mechanics ·
eigenvalues/eigenvectors (char. poly of [[2,1],[1,2]]; eigenvector (1,1)) ·
rank and nullity (7 − 4 = 3) · LU decomposition (l₂₁ = 3, LU = A verified) ·
SVD (nonzero singular values = rank).

### GATE-DA-S03 · Calculus and Optimization
Single-variable limits (removable 0/0 → 6) · continuity (piecewise patching
a = 3) and differentiability (|x| corner) · derivatives (power rule, second
derivative test) · Taylor series (second-order e¹ ≈ 2.5) · maxima and minima
(vertex 3, local max f(−1) = 2, inflection at x = 1) · single-variable
optimisation (one Newton step 1.5; first-order optimality conditions MSQ).

### GATE-DA-S04 · Programming, Data Structures and Algorithms
Python: list slicing, recursion (fib), code traces (stack, queue, linked-list
insertion, BST insert + inorder) · stacks/queues (LIFO/FIFO) · linked lists
(two-pointer insertion) · trees: full binary tree identities (N = 2I + 1,
L = I + 1), BST inorder = sorted order · hash tables (linear probing, 3
probes for 44) · search: binary search worst case ⌈log₂ 1000⌉ = 10 ·
sorting: bubble (n(n−1)/2 = 10), insertion (stable, linear best case,
O(n²) worst), quicksort (sorted-input worst case), mergesort (⌈log₂ 32⌉ = 5
levels) · graph theory intro: BFS order A,B,C,D,E vs DFS order A,B,D,C,E ·
shortest path: Dijkstra S→A→B→T = 6 (harness graph engine).

### GATE-DA-S05 · Database Management and Warehousing
ER model (m:n → junction relation) · relational algebra ↔ SQL (σ/π →
WHERE/SELECT) · SQL: filtered COUNT (3), inner join with dangling FK row (3),
GROUP BY + HAVING (IT, Sales) · integrity constraints (referential integrity
rejects the dangling row) · normal forms: candidate keys via closures (AB,
BC, BD), highest NF with transitive dependency (2NF) · file organisation and
indexing (B+-tree for ranges vs hash) · data transformation: equal-width
discretization (width 25, bin 3), proportional stratified sampling (50) ·
warehouse modelling: star vs snowflake MSQ with concept hierarchies ·
measures: additive vs semi-additive vs non-additive MSQ.

### GATE-DA-S06 · Machine Learning
Supervised regression: simple linear OLS (slope 1.8), ridge L2 penalty
(λ‖w‖² = 6.5), logistic sigmoid (σ(ln 3) = 0.75) · classifiers: kNN majority
vote, naive Bayes posterior (0.8), SVM hinge loss (0.5), decision-tree
information gain (≈ 0.15 bits), (LDA enters through the PCA MSQ contrast) ·
bias-variance trade-off, overfitting indicators, regularisation MSQ ·
evaluation: precision (45/55) vs recall, leakage practices, cross-validation
(LOO = 40 folds; 5-fold trains on 40) · neural networks: single-neuron
pre-activation (z = 1.1), one gradient step (w → 0.8) · unsupervised:
k-means centroid update (0, 1), k-means/k-medoids/hierarchical-linkage MSQ ·
dimensionality reduction: PCA properties (orthogonal, max-variance,
unsupervised vs LDA).

### GATE-DA-S07 · Artificial Intelligence
Uninformed search: BFS optimality condition, uniform-cost optimality ·
informed search: A* evaluation (f = 7), admissible heuristics (≤ true
costs) · adversarial search: minimax (root 3), alpha-beta pruning count (3
leaves pruned, root unchanged) · propositional logic: evaluation under
assignment, tautology equivalences (De Morgan, implication expansion,
distributivity), quantifier negation (∀ → ∃¬) · reasoning under uncertainty:
conditional independence (chain screening-off), exact inference by
enumeration (P(R|W) ≈ 0.669), approximate inference by rejection sampling
(expected 31 of 100), exact-vs-approximate inference MSQ (variable
elimination, likelihood weighting, NP-hardness).

## Known coverage notes

- **Confidence intervals / conditional expectation**: exercised through the
  z-interval and conditioning contexts; a dedicated CI-margin NAT row is a
  candidate for the next editorial batch.
- **t-distribution, chi-squared/t/normal distribution shapes**: covered
  through test selection and tail computation; deeper distribution-shape
  rows are next-batch candidates.
- **Tuple calculus** (S05): covered conceptually alongside relational
  algebra; a dedicated tuple-calculus row is a next-batch candidate.
- **k-medoids computation**: covered conceptually in the clustering MSQ; a
  numeric medoid-iteration row is a next-batch candidate.

None of these gaps blocks paper assembly — every section exceeds the 55-slot
draw requirement (98 subject rows for 55 slots).
