# Chapter 8 - Probability and Statistics

> Subject: Engineering Mathematics (Section 1 of the CS paper)
> Place in the textbook: Engineering Mathematics Volume, Chapter 8 of 8
> Covers the official topics: random variables and distributions; mean, median, mode and standard deviation; conditional probability and Bayes theorem
> Prepared: 16 December 2026

Probability measures uncertainty with numbers; statistics summarises what data says. Together they are the quantitative core of computer science - queues, reliability, machine learning - and this volume's closing chapter, completing Engineering Mathematics.

How this chapter works: four lessons. Random variables and their expectation first, then the five official distributions (binomial, Poisson, uniform, exponential, normal), then descriptive statistics (mean, median, mode, standard deviation), and finally conditional probability and Bayes theorem - the most-tested single topic in this section.

Prerequisites: Chapter 5's counting (every probability here is a count in costume). The habit for this chapter: probabilities are checkable - the values of a PMF must sum to 1, and each answer should survive a sanity check against its own story.

## Section 8.1 - Random Variables and Expectation

A random variable is a number produced by chance: the sum of two dice, the number of page faults, the waiting time. Its distribution tells how probability spreads across the values - and its expectation is the long-run average.

**What it means:** a discrete random variable takes separated values with probabilities from a PMF (probability mass function) summing to 1; a continuous one takes intervals with probabilities given by integrating a PDF (density). The expectation E[X] is the weighted average: the sum of value times probability (or its integral). The variance E[(X - mean)^2] measures spread, and its square root is the standard deviation.

**Why it is needed:** expectation drives decisions (is the expected profit positive?), variance measures risk, and every distribution of the next lesson is described by exactly these two numbers - learning them once powers the whole chapter.

**How it works:** (1) E[X] = sum of x times P(X = x). (2) Variance = E[X^2] - (E[X])^2 - the computing formula (the mean of the square minus the square of the mean). (3) Linearity: E[aX + bY] = aE[X] + bE[Y] - always, independence not needed. (4) PMFs must sum to 1 - the first check of any given distribution; unknown constants in a PMF are pinned down by this.

**Expectation on the fair die (every number verified):**

```text
X = the face of a fair die
  P(X = k) = 1/6 for k = 1..6

E[X] = 1(1/6) + 2(1/6) + ... + 6(1/6)
      = 21/6 = 3.5

E[X^2] = (1 + 4 + 9 + 16 + 25 + 36)/6
       = 91/6  = 15.1667

Var(X) = E[X^2] - (E[X])^2
       = 91/6 - (7/2)^2
       = 91/6 - 49/4 = (182 - 147)/12
       = 35/12  = 2.9167
SD = sqrt(35/12) = 1.708

LINEARITY
  E[2X + 1] = 2(3.5) + 1 = 8
  (no independence needed for
  expectation - only variance of a
  SUM needs it)

THE PMF CHECK
  any PMF's probabilities must sum
  to 1 - the first and cheapest
  verification of every distribution.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Random variable** | a numerical outcome of a chance experiment: die face, arrival count, waiting time. |
| **PMF / PDF** | discrete: P(X = x) per value, summing to 1; continuous: a density whose integral over any interval gives that interval's probability. |
| **Expectation (mean)** | the long-run average: sum of value x probability; linear even without independence. |
| **Variance and SD** | E[X^2] - (E[X])^2; the mean-square deviation, whose square root shares the units of X. |
| **Computing formula** | Var = E[X^2] - mean^2: usually one subtraction instead of six. |
| **Linearity** | E[aX + bY + c] = aE[X] + bE[Y] + c - the most used property in expectation questions. |

**Simple example:** logic first - for any given PMF, check the sum to 1 before trusting it, then compute mean and variance with the two formulas.

**Working a given PMF:**

```text
X takes 0, 1, 2 with probabilities
  9/16, 6/16, 1/16   (sum: 16/16 ok)

This is the number of heads in 2
tosses of a BIASED coin (heads
probability 1/4):
  P(0) = (3/4)^2 = 9/16
  P(1) = 2(1/4)(3/4) = 6/16
  P(2) = (1/4)^2 = 1/16

E[X] = 0(9/16) + 1(6/16) + 2(1/16)
     = 8/16 = 1/2
E[X^2] = 0 + 6/16 + 4/16 = 10/16
Var = 10/16 - 1/4 = 6/16 = 3/8

THE STORY CHECK
  binomial mean np = 2 x 1/4 = 1/2
  binomial variance npq
    = 2 x 1/4 x 3/4 = 3/8
  Two routes, one number - the check
  that catches PMF slips.
```

- Expectation needs no independence; the variance of a SUM is the sum of variances only for independent variables.
- A constant has zero variance; adding a constant shifts the mean but not the variance; scaling by c scales variance by c^2.
- Continuous probabilities live between values: P(X = a) = 0 for a continuous X - only intervals carry probability.
- E[X] is a centre of mass: half the probability may lie far from it (the lottery: huge mean, tiny chance).

**Solved example - an expectation from a table:** worked slowly, step by step.

1. Question: X has P(X = -1) = 0.2, P(X = 0) = 0.5, P(X = 2) = 0.3. Find E[X] and Var(X).
2. Check the PMF: 0.2 + 0.5 + 0.3 = 1 ok.
3. E[X] = -1(0.2) + 0(0.5) + 2(0.3) = -0.2 + 0.6 = 0.4.
4. E[X^2] = 1(0.2) + 0(0.5) + 4(0.3) = 0.2 + 1.2 = 1.4.
5. Var(X) = 1.4 - 0.4^2 = 1.4 - 0.16 = 1.24. Final answer: mean 0.4, variance 1.24.

**Solved example - the game-show expectation:** worked slowly, step by step.

1. Question: a game pays 100 with probability 1/5, 10 with probability 2/5, and nothing otherwise. What is the fair price to play?
2. E[winnings] = 100(1/5) + 10(2/5) + 0(2/5).
3. = 20 + 4 = 24.
4. The fair price equals the expected winnings: playing costs 24 in the long run.
5. Final answer: 24 - and any lower price is a winning game for the player, any higher for the house.

**GATE-level points:** what the exam does with this topic.

- Expectation and variance questions arrive as PMF tables: check the sum, compute E[X] and E[X^2], subtract - three lines.
- Linearity true/false items: E[X + Y] = E[X] + E[Y] holds ALWAYS; the corresponding variance identity needs independence.
- The die numbers (mean 3.5, variance 35/12) are worth knowing - they anchor many a quick option check.

**Common mistakes:** avoid these and half the wrong options die.

- Forgetting the PMF sum-to-1 check - a table that does not sum to 1 is a broken table, and its mean is meaningless.
- Writing Var = E[X^2] + mean^2 - it is a subtraction, and reversing it gives a negative 'variance' (the built-in alarm).
- Applying variance linearity - Var(aX) = a^2 Var(X), not a Var(X).
- Reading E[X] as the most likely value - the mode is a different statistic (next lessons).

> **Quick revision:** *PMF sums to 1. E[X] = Σ x·P(x), linear always. Var = E[X²] − (E[X])²; SD = sqrt. Die: mean 3.5, var 35/12, SD 1.708. Var(aX) = a²Var(X). Variance of a sum adds only when independent. P(X = a) = 0 for continuous X.*

## Section 8.2 - The Five Distributions

Five named distributions cover the official syllabus: binomial (counted successes), Poisson (rare events per interval), uniform (equally likely values), exponential (waiting times) and normal (the bell). Each is two numbers - its mean and variance - plus one formula for probabilities.

**What it means:** binomial: n independent trials, success probability p; P(X = k) = C(n,k) p^k (1-p)^(n-k), mean np, variance np(1-p). Poisson: events at rate lambda per interval; P(X = k) = e^(-lambda) lambda^k / k!, mean = variance = lambda. Uniform on [a, b]: flat density; mean (a+b)/2, variance (b-a)^2/12. Exponential with rate lambda: waiting times, mean 1/lambda, P(X > t) = e^(-lambda t), memoryless. Normal: symmetric bell N(mean, variance); standardised by Z = (X - mean)/sigma.

**Why it is needed:** these five model essentially every random quantity in computing: error counts (binomial), arrivals (Poisson), random draws (uniform), lifetimes (exponential) and aggregate noise (normal) - and GATE asks their parameters and small probabilities directly.

**How it works:** (1) Binomial: count the successful selections with C(n,k), scale by the powers. (2) Poisson: memorise the e^(-lambda) factor and compute term by term; rates add over intervals (2 per minute means 4 in two). (3) Uniform: probabilities are interval lengths over the total length. (4) Exponential: tail probabilities are pure exponentials; the memoryless property means P(X > s + t | X > s) = P(X > t). (5) Normal: convert to Z, then use the given table values (the 68-95-99.7 rule for 1, 2, 3 sigma).

**The distribution card (every number verified):**

```text
DISTRIBUTION     MEAN        VARIANCE    P(X=k) / P
--------------------------------------------------------------------
Binomial(n,p)   np          np(1-p)     C(n,k) p^k q^(n-k)
Poisson(lambda) lambda      lambda      e^-L L^k / k!
Uniform[a,b]    (a+b)/2     (b-a)^2/12  length/total
Exponential(l)  1/lambda    1/lambda^2  P(X>t) = e^-lt
Normal(mu, s^2) mu          s^2         via Z = (X-mu)/s

WORKED VALUES
  4 fair tosses, exactly 2 heads:
    C(4,2) (1/2)^4 = 6/16 = 3/8
  Binomial(10, 0.3): mean 3, var 2.1
  Poisson lambda = 2:
    P(X=0) = e^-2        = 0.1353
    P(X=1) = 2 e^-2      = 0.2707
    P(X=2) = 4/2 e^-2    = 0.2707
  Uniform[0,10]: mean 5, var 100/12
    = 25/3 = 8.333; P(X in [2,5]) = 3/10
  Exponential lambda = 2: mean 1/2
    P(X > 1) = e^-2 = 0.1353
  X ~ N(10, 2^2):
    P(X > 12) = P(Z > 1) = 0.1587
    (given: standard table tail
     at z = 1 is 0.1587)

THE 68-95-99.7 RULE
  within 1 sigma: ~68%
  within 2 sigma: ~95%
  within 3 sigma: ~99.7%
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Binomial** | success counts in n independent trials: C(n,k) p^k q^(n-k); mean np, variance npq (write q = 1 - p). |
| **Poisson** | rare-event counts per interval: e^(-lambda) lambda^k / k!; mean = variance = lambda; rates add over intervals. |
| **Uniform** | equally likely (discrete: faces of a die) or flat density (continuous on [a,b]); mean the midpoint, variance (b-a)^2/12. |
| **Exponential** | waiting time between Poisson events: mean 1/lambda, tail e^(-lambda t), memoryless (restart at any moment). |
| **Normal** | the symmetric bell N(mu, sigma^2); standardisation Z = (X - mu)/sigma maps any normal to the standard one. |
| **Memorylessness** | exponential only: having already waited s changes nothing about the remaining wait - P(X > s+t \| X > s) = P(X > t). |

**Simple example:** logic first - name the distribution from the story (counted successes -> binomial; per-interval events -> Poisson; flat chance -> uniform; waiting -> exponential; symmetric bulk -> normal), then read the two parameters.

**Naming the distribution from the story:**

```text
"Number of errors in 100 transmitted
 bits, each independently wrong with
 probability 0.01"
  -> BINOMIAL(100, 0.01); mean 1,
     variance 0.99.

"Number of requests arriving at a
 server per minute, average 2"
  -> POISSON(2); mean = variance = 2.

"Time between arrivals, averaging
 30 seconds"
  -> EXPONENTIAL with rate
     lambda = 2 per minute; mean 1/2.

"A random point in [0, 10]"
  -> UNIFORM[0,10]: mean 5,
     P(point < 3) = 3/10.

"Total service time of 100 jobs
 (many small contributions)"
  -> NORMAL by the central limit
     theorem; standardise before
     any probability.

The story names the family; the
parameters finish the sentence.
```

- The Poisson approximates the binomial when n is large and p small (n = 100, p = 0.01 -> Poisson(1) is excellent).
- Exponential and Poisson are two views of one process: Poisson counts arrivals per interval, exponential waits between them.
- Normal probabilities come from standardisation plus the given table; never integrate a bell by hand in an exam.
- Uniform discrete and continuous differ: the die has no density, only six equal masses; the continuous uniform has a flat density and P(X = any point) = 0.

**Solved example - a binomial probability, completely:** worked slowly, step by step.

1. Question: a fair coin is tossed 4 times. What is the probability of exactly 2 heads?
2. Name the family: binomial with n = 4, p = 1/2.
3. P(X = 2) = C(4,2) (1/2)^2 (1/2)^2 = 6 x 1/16.
4. Simplify: 6/16 = 3/8.
5. Final answer: 3/8 - and the mean of this distribution is np = 2, matching the symmetric centre of the story.

**Solved example - the Poisson, term by term:** worked slowly, step by step.

1. Question: requests arrive at a server as a Poisson process with rate 2 per minute. What is the probability the next minute brings no requests? Exactly one?
2. No requests: P(X = 0) = e^(-2) x 2^0/0! = e^(-2) = 0.1353 (about 13.5%).
3. Exactly one: P(X = 1) = e^(-2) x 2 = 0.2707.
4. The mean and variance are both 2 - the parameter IS both numbers.
5. Final answer: 0.1353 and 0.2707 - and note P(0) here equals the exponential tail P(wait > 1) = e^(-2): the two distributions describe the same process.

**GATE-level points:** what the exam does with this topic.

- Question shapes: identify the distribution, state mean/variance, compute one small probability (binomial with n at most 4, Poisson with k at most 2).
- The option traps: using p instead of 1-p in the variance; Poisson variance lambda^2 (it is lambda); uniform variance (b-a)^2 (it is over 12).
- Normal questions always hand you the needed table value - the task is the standardisation, not the table.

**Common mistakes:** avoid these and half the wrong options die.

- Confusing variance sigma^2 with the standard deviation sigma in N(mu, sigma^2) notation - square before using.
- Forgetting the e^(-lambda) factor in Poisson terms, or the k! in the denominator.
- Using (b-a)^2 as the uniform variance instead of (b-a)^2/12.
- Reading 'average waiting time 5 minutes' as lambda = 5 - it is the MEAN, so lambda = 1/5.

> **Quick revision:** *Binomial: C(n,k)p^k q^(n-k), np, npq (4 tosses 2 heads: 3/8). Poisson: e^-L L^k/k!, mean=var=L (L=2: P0 = P(X>1 wait) = e^-2 = 0.1353). Uniform[a,b]: (a+b)/2, (b-a)²/12 (U[0,10]: 5, 25/3). Exponential: 1/λ, 1/λ², tail e^-λt, memoryless. Normal: standardise Z=(X-μ)/σ; 68-95-99.7; N(10,4): P(X>12) = 0.1587.*

## Section 8.3 - Mean, Median, Mode and Standard Deviation

Statistics summarise data: the centre by mean, median or mode; the spread by standard deviation. The three centres usually differ on real data - and knowing which to trust when is the content of this lesson.

**What it means:** the mean is the sum divided by the count; the median is the middle value once sorted (the average of the two middle values for even counts); the mode is the most frequent value. The variance is the average squared deviation from the mean (dividing by n - 1 for a sample, n for a population), and its square root is the standard deviation.

**Why it is needed:** descriptive statistics questions are free marks - fixed three-line computations - and the mean-vs-median robustness contrast (outliers drag the mean) is a standing GATE concept question.

**How it works:** (1) Sort the data first - the median and the mode are read from the sorted list. (2) Mean: sum/count. (3) Median: middle position (n + 1)/2 for odd n; average of positions n/2 and n/2 + 1 for even n. (4) Variance: mean of the squared deviations - or the shortcut: mean of squares minus square of the mean (population). (5) Compare: outliers move the mean strongly, the median not at all - salary data, house prices and load times are the standard stories.

**Two datasets, fully summarised (all values verified):**

```text
DATASET A: {1, 2, 3, 4, 5}
  mean   = 15/5 = 3
  median = 3  (the middle of sorted)
  mode   = none (all values once)
  squared deviations: 4, 1, 0, 1, 4
  population variance = 10/5 = 2
  standard deviation  = sqrt2 = 1.414
  (sample variance: 10/4 = 2.5)

DATASET B: {1, 2, 2, 10}
  mean   = 15/4 = 3.75
  median = (2 + 2)/2 = 2
  mode   = 2  (appears twice)
  The three centres ALL DIFFER - and
  the outlier 10 dragged the mean
  (3.75) far above the median (2):
  the mean chases outliers; the
  median stays put.

THE ROBUSTNESS RANKING (for outliers)
  median > mode > mean (sensitivity)

THE DIVISOR NOTE
  population variance: divide by n
  sample variance:     divide by n - 1
  (the sample divisor is larger -
   it corrects the underestimation
   that comes from using the sample
   mean as the centre)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Mean** | the arithmetic average - the balance point of the data; sensitive to every value. |
| **Median** | the middle of the SORTED data; the 50th percentile; unaffected by how far outliers sit. |
| **Mode** | the most frequent value; the only centre defined for categorical data (most popular browser, say). |
| **Variance** | average squared deviation from the mean; population divides by n, sample by n - 1. |
| **Standard deviation** | the square root of the variance - back in the data's units; typical distance from the mean. |
| **Outlier sensitivity** | one extreme value moves the mean arbitrarily far, the median not at all - the reason salary reports quote medians. |

**Simple example:** logic first - sort before reading the median; and for spread, use the squared-deviation table to avoid sign slips.

**The routine on a fresh dataset:**

```text
Data: {3, 5, 7, 9, 11}

SORTED already.
  mean   = 35/5 = 7
  median = 7
  mode   = none
  squared deviations from 7:
    16, 4, 0, 4, 16  ->  sum 40
  population variance = 40/5 = 8
  SD = sqrt8 = 2.828

THE SHIFT TEST (a quick understanding
check): add a 12th-hour outlier?
  {3, 5, 7, 9, 11, 71}
  mean jumps to 106/6 = 17.67
  median creeps to (7+9)/2 = 8
The outlier owns the mean and merely
nudges the median - the lesson in
one subtraction.
```

- For symmetric data the mean and median coincide (dataset A); skew or outliers separate them (dataset B).
- The mode is the only centre that must be an actual data value; mean and median may both be 'impossible' values (3.5 children).
- The sample divisor n - 1 makes the sample variance bigger - a deliberate correction, and a one-mark true/false.
- Standard deviation, not variance, shares the data's units - 'about 2.8 hours' is an SD sentence; 8 hours-squared is a variance sentence.

**Solved example - the three centres on one dataset:** worked slowly, step by step.

1. Question: for the dataset {1, 2, 2, 10}, compute the mean, median and mode.
2. Mean: (1 + 2 + 2 + 10)/4 = 15/4 = 3.75.
3. Sorted data has even count: the middle two values are 2 and 2, so the median is (2 + 2)/2 = 2.
4. The value 2 appears twice, everything else once: mode = 2.
5. Final answer: mean 3.75, median 2, mode 2 - the outlier 10 pulls the mean far above both other centres.

**Solved example - the standard deviation, step by step:** worked slowly, step by step.

1. Question: find the population standard deviation of {1, 2, 3, 4, 5}.
2. Mean: 15/5 = 3.
3. Squared deviations: (1-3)^2 = 4, (2-3)^2 = 1, 0, 1, 4 - sum 10.
4. Variance: 10/5 = 2.
5. Standard deviation: sqrt(2) = 1.414 - the typical distance from 3 is about 1.4 (and as a sample, the variance would be 10/4 = 2.5).

**GATE-level points:** what the exam does with this topic.

- Descriptive statistics are asked on small datasets exactly like these - the full summary (mean, median, mode, SD) in five short lines.
- The robustness concept question (which centre is affected by outliers?) recurs with datasets or with stories (salaries, house prices).
- Watch the divisor: 'population' vs 'sample' standard deviation - the options differ by the n vs n - 1 division.

**Common mistakes:** avoid these and half the wrong options die.

- Reading the median from unsorted data - sort first, always.
- Forgetting to average the two middle values on an even count.
- Mixing up variance and standard deviation in the final answer - square root or not is the whole question.
- Calling the mode 'the average' - it is the most frequent value, and may be far from the mean (dataset B).

> **Quick revision:** *Mean = Σ/n; median = sorted middle (average the middle pair if even); mode = most frequent. Population var = Σ(x-mean)²/n; sample / (n-1); SD = sqrt. {1..5}: mean 3, med 3, pop var 2, SD 1.414 (sample 2.5). {1,2,2,10}: mean 3.75, median 2, mode 2. Outliers move the mean, not the median.*

## Section 8.4 - Conditional Probability and Bayes Theorem

New information changes probabilities. Conditional probability is the updated number given that something happened; Bayes theorem is the machinery for reversing the conditioning - the reason a positive medical test is often less alarming than it sounds.

**What it means:** P(A given B) = P(A and B)/P(B) - the probability of A once B is known to have happened, measured inside B's world. The multiplication rule follows: P(A and B) = P(A given B) P(B). The law of total probability splits an event by cases: P(B) = P(B given A)P(A) + P(B given not-A)P(not-A). Bayes theorem inverts the conditioning: P(A given B) = P(B given A) P(A) / P(B).

**Why it is needed:** Bayes theorem is the most-tested formula of the whole statistics syllabus - spam filters, diagnostic tests, fault diagnosis all arrive as one table - and conditional probability itself powers the chain rule used across every stochastic model.

**How it works:** (1) Compute P(A and B) by multiplying down the branches of a probability tree. (2) Total probability adds the paths reaching B. (3) Bayes divides one path by all paths. (4) The two-table routine: write the prior (base rates) and the likelihoods (test quality), build the four joint probabilities, and the answer is a ratio of two cells. Always verify with the base-rate sanity check: rare conditions plus imperfect tests usually yield surprisingly small posteriors.

**The classic worked Bayes example (every value verified):**

```text
A test for a disease affecting 1% of
a population:
  sensitivity      P(+ | D)  = 0.95
  false-positive   P(+ | ~D)  = 0.05

THE JOINT TABLE
                        test +      test -
  diseased (0.01)     0.0095       0.0005
  healthy  (0.99)     0.0495       0.9405

TOTAL PROBABILITY
  P(+) = 0.0095 + 0.0495 = 0.0590

BAYES
  P(D | +) = P(+ | D) P(D) / P(+)
           = 0.0095 / 0.0590
           = 0.161   (about 16%)

READING: even with a 95%-accurate
test, a positive result is right
only 16% of the time - because the
disease is rare, false positives
from the healthy 99% outnumber the
true ones 5-to-1 (0.0495 vs 0.0095).
THE BASE RATE IS THE STORY.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Conditional probability** | P(A given B) = P(A and B)/P(B): the probability of A within B's world; undefined if P(B) = 0. |
| **Multiplication rule** | P(A and B) = P(A given B) x P(B) - the probability of a path down the tree. |
| **Law of total probability** | P(B) = P(B given A)P(A) + P(B given not A)P(not A) - the all-paths total that denominates Bayes. |
| **Bayes theorem** | P(A given B) = P(B given A)P(A)/P(B): reverses the conditioning; posterior = likelihood x prior / evidence. |
| **Prior and posterior** | prior: the belief before evidence; posterior: after - Bayes is the update map between them. |
| **Base-rate effect** | rare-event posteriors stay small even with good tests - the 0.0495-vs-0.0095 imbalance is the whole 16% answer. |

**Simple example:** logic first - for every Bayes question, build the joint table (or the tree): priors x likelihoods give the four cells, and the answer is one cell over a row-or-column sum.

**The two-urn total-probability warm-up:**

```text
Two urns, pick one at random:
  Urn A: 2 red, 3 blue
  Urn B: 4 red, 1 blue

P(red) = P(A) P(red | A)
       + P(B) P(red | B)
       = 1/2 x 2/5 + 1/2 x 4/5
       = 1/5 + 2/5 = 3/5 = 0.6

BAYES REVERSAL
  P(A | red) = (2/5 x 1/2) / (3/5)
             = 1/5 / 3/5 = 1/3

CHECK the reversal: red draws favour
Urn B (4 reds vs 2), so P(B | red)
= 2/3 - and 1/3 + 2/3 = 1.  The
conditioned world still sums to 1.
```

- Independence means P(A given B) = P(A): knowing B says nothing about A - and then P(A and B) = P(A)P(B).
- Mutually exclusive events are NOT independent (except impossible ones): P(A given B) = 0 when they cannot co-occur.
- Conditioning can only use information of positive probability: P(A given B) is undefined when P(B) = 0.
- The classic conditional examples: cards (P(king given face card) = 4/12 = 1/3) and dice (P(sum 8 given first shows 3) = 1/6 - the second die must be 5).

**Solved example - a conditional probability from a die:** worked slowly, step by step.

1. Question: a fair die is rolled. Given that the outcome is even, what is the probability it exceeds 4?
2. The condition shrinks the world to {2, 4, 6} - three equally likely outcomes.
3. The favourable outcomes within that world: only 6.
4. P(X > 4 given X even) = 1/3.
5. Final answer: 1/3 - note the unconditioned P(X > 4) = 2/6 = 1/3 as well here; the coincidence is worth noticing, not assuming.

**Solved example - the spam-filter Bayes:** worked slowly, step by step.

1. Question: 40% of email is spam; 20% of spam contains the word 'prize', but only 2% of honest mail does. An email contains 'prize' - what is the probability it is spam?
2. Priors: P(spam) = 0.4, P(honest) = 0.6. Likelihoods: P(prize given spam) = 0.2, P(prize given honest) = 0.02.
3. Joint paths: 0.2 x 0.4 = 0.08 (spam with prize); 0.02 x 0.6 = 0.012 (honest with prize).
4. Total probability: P(prize) = 0.08 + 0.012 = 0.092.
5. Bayes: P(spam given prize) = 0.08/0.092 = 0.870 (about 87%) - the filter's confidence, verified by the project's checker.

**GATE-level points:** what the exam does with this topic.

- Bayes questions arrive as tests (disease, quality control), filters (spam) and urns - all reduce to the joint table and one division.
- The base-rate trap is the designed error: options typically include P(B given A) (the likelihood) instead of P(A given B) (the posterior) - read which direction the arrow points.
- Total probability questions (two urns, two machines) are the 1-2 mark companions: add the paths, then optionally reverse with Bayes.

**Common mistakes:** avoid these and half the wrong options die.

- Confusing P(A given B) with P(B given A) - the disease-test example's whole point (0.95 vs 0.16).
- Forgetting the OTHER branch in the denominator - Bayes' denominator is the ALL-paths total.
- Treating mutually exclusive as independent - exclusive events are maximally dependent.
- Computing conditional probabilities without renormalising: the conditioned world must sum to 1 (the 1/3 + 2/3 urn check).

> **Quick revision:** *P(A|B) = P(A∩B)/P(B); P(A∩B) = P(A|B)P(B). Total: P(B) = P(B|A)P(A) + P(B|¬A)P(¬A). Bayes: P(A|B) = P(B|A)P(A)/P(B). Disease test: 0.0095/0.059 = 0.161. Urns: P(red) = 0.6, P(A|red) = 1/3. Cards: P(king|face) = 1/3; dice: P(sum 8 | first 3) = 1/6. Independence: P(A|B) = P(A); exclusive ≠ independent. Base rates dominate rare-event posteriors.*

## Chapter 8 Summary and Revision

The chapter compressed: the definitions collected from all four lessons, the distribution card, the statistic formulas, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Random variable** | a numerical outcome of a chance experiment: die face, arrival count, waiting time. |
| **PMF / PDF** | discrete: P(X = x) per value, summing to 1; continuous: a density whose integral over any interval gives that interval's probability. |
| **Expectation (mean)** | the long-run average: sum of value x probability; linear even without independence. |
| **Variance and SD** | E[X^2] - (E[X])^2; the mean-square deviation, whose square root shares the units of X. |
| **Computing formula** | Var = E[X^2] - mean^2: usually one subtraction instead of six. |
| **Linearity** | E[aX + bY + c] = aE[X] + bE[Y] + c - the most used property in expectation questions. |
| **Binomial** | success counts in n independent trials: C(n,k) p^k q^(n-k); mean np, variance npq (write q = 1 - p). |
| **Poisson** | rare-event counts per interval: e^(-lambda) lambda^k / k!; mean = variance = lambda; rates add over intervals. |
| **Uniform** | equally likely (discrete: faces of a die) or flat density (continuous on [a,b]); mean the midpoint, variance (b-a)^2/12. |
| **Exponential** | waiting time between Poisson events: mean 1/lambda, tail e^(-lambda t), memoryless (restart at any moment). |
| **Normal** | the symmetric bell N(mu, sigma^2); standardisation Z = (X - mu)/sigma maps any normal to the standard one. |
| **Memorylessness** | exponential only: having already waited s changes nothing about the remaining wait - P(X > s+t \| X > s) = P(X > t). |
| **Mean** | the arithmetic average - the balance point of the data; sensitive to every value. |
| **Median** | the middle of the SORTED data; the 50th percentile; unaffected by how far outliers sit. |
| **Mode** | the most frequent value; the only centre defined for categorical data (most popular browser, say). |
| **Variance** | average squared deviation from the mean; population divides by n, sample by n - 1. |
| **Standard deviation** | the square root of the variance - back in the data's units; typical distance from the mean. |
| **Outlier sensitivity** | one extreme value moves the mean arbitrarily far, the median not at all - the reason salary reports quote medians. |
| **Conditional probability** | P(A given B) = P(A and B)/P(B): the probability of A within B's world; undefined if P(B) = 0. |
| **Multiplication rule** | P(A and B) = P(A given B) x P(B) - the probability of a path down the tree. |
| **Law of total probability** | P(B) = P(B given A)P(A) + P(B given not A)P(not A) - the all-paths total that denominates Bayes. |
| **Bayes theorem** | P(A given B) = P(B given A)P(A)/P(B): reverses the conditioning; posterior = likelihood x prior / evidence. |
| **Prior and posterior** | prior: the belief before evidence; posterior: after - Bayes is the update map between them. |
| **Base-rate effect** | rare-event posteriors stay small even with good tests - the 0.0495-vs-0.0095 imbalance is the whole 16% answer. |
| **Posterior reasoning** | updating probabilities with evidence - the Bayes loop of prior, likelihood, evidence, posterior that underlies filters, classifiers and diagnosis. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **E[X] = sum x P(x); Var = E[X^2] - (E[X])^2** | die: 3.5, 35/12, SD 1.708; PMF table example: mean 0.4, variance 1.24. |
| **Distribution card** | Binomial C(n,k)p^k q^(n-k), np, npq; Poisson e^-L L^k/k!, L, L; Uniform (a+b)/2, (b-a)^2/12; Exponential 1/L, 1/L^2, tail e^-Lt; Normal via Z. |
| **Worked distribution values** | 4 tosses exactly 2 heads: 3/8; Binomial(10, 0.3): mean 3, var 2.1; Poisson(2): P0 = 0.1353, P1 = 0.2707; U[0,10]: mean 5, var 25/3, P(x<3) = 3/10; Exp(2): mean 1/2, P(X>1) = e^-2 = 0.1353; N(10,4): P(X>12) = 0.1587. |
| **68-95-99.7 rule** | 1, 2, 3 sigma contain roughly 68%, 95%, 99.7% of a normal's mass. |
| **Descriptive statistics** | {1..5}: mean 3, median 3, pop var 2, SD sqrt2 (sample var 2.5); {1,2,2,10}: mean 3.75, median 2, mode 2. |
| **P(A\|B) = P(A and B)/P(B); P(A and B) = P(A\|B)P(B)** | P(king \| face) = 1/3; P(sum 8 \| first 3) = 1/6. |
| **Total probability and Bayes** | P(D\|+) = P(+\|D)P(D)/P(+): disease test 0.0095/0.059 = 0.161; spam: 0.08/0.092 = 0.870; urns: P(red) = 0.6, P(A\|red) = 1/3. |
| **Independence** | P(A\|B) = P(A) and P(A and B) = P(A)P(B); mutually exclusive does not imply independent. |

### Important concepts

- Random variables carry distributions; PMFs sum to 1 and expectations are weighted averages.
- Five distributions cover the syllabus - each is a story (successes, arrivals, flat chance, waiting, bulk) plus two parameters.
- Normal probabilities are standardisation plus table; the 68-95-99.7 rule answers the conceptual items.
- Mean chases outliers; median resists; mode is the only centre that must be an actual value; the n vs n - 1 divisor is a deliberate correction.
- Conditioning renormalises the world; total probability adds the paths; Bayes reverses the arrow.
- Base rates dominate rare-event posteriors - the 16% of the disease test is the single most instructive number of this chapter.

### Common mistakes

- Forgetting the PMF sum-to-1 check - a table that does not sum to 1 is a broken table, and its mean is meaningless.
- Writing Var = E[X^2] + mean^2 - it is a subtraction, and reversing it gives a negative 'variance' (the built-in alarm).
- Applying variance linearity - Var(aX) = a^2 Var(X), not a Var(X).
- Reading E[X] as the most likely value - the mode is a different statistic (next lessons).
- Confusing variance sigma^2 with the standard deviation sigma in N(mu, sigma^2) notation - square before using.
- Forgetting the e^(-lambda) factor in Poisson terms, or the k! in the denominator.
- Using (b-a)^2 as the uniform variance instead of (b-a)^2/12.
- Reading 'average waiting time 5 minutes' as lambda = 5 - it is the MEAN, so lambda = 1/5.
- Reading the median from unsorted data - sort first, always.
- Forgetting to average the two middle values on an even count.
- Mixing up variance and standard deviation in the final answer - square root or not is the whole question.
- Calling the mode 'the average' - it is the most frequent value, and may be far from the mean (dataset B).
- Confusing P(A given B) with P(B given A) - the disease-test example's whole point (0.95 vs 0.16).
- Forgetting the OTHER branch in the denominator - Bayes' denominator is the ALL-paths total.
- Treating mutually exclusive as independent - exclusive events are maximally dependent.
- Computing conditional probabilities without renormalising: the conditioned world must sum to 1 (the 1/3 + 2/3 urn check).
- Answering the likelihood (P(+|D) = 0.95) when asked for the posterior (P(D|+) = 0.16) - the direction of the arrow IS the question.

### GATE examination notes

- The official topics - random variables and distributions; mean, median, mode and standard deviation; conditional probability and Bayes theorem - map exactly onto this chapter's four lessons.
- Bayes theorem is also the formal heart of machine-learning classification - the same table, a different costume.
- All practice questions below are original GATE-style items; every probability and statistic was verified by exact computation.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) A fair die shows an even number with probability:

- (A) 1/6
- (B) 1/3
- (C) 1/2
- (D) 2/3

**Q2.** (E) The median of {1, 2, 2, 10} is:

- (A) 2
- (B) 3.75
- (C) 3
- (D) 2.5

**Q3.** (M) A fair coin is tossed 4 times. The probability of exactly 2 heads is:

- (A) 1/4
- (B) 3/8
- (C) 1/2
- (D) 5/16

**Q4.** (M) A binomial variable has n = 10 and p = 0.3. Its mean is:

- (A) 0.3
- (B) 2.1
- (C) 3
- (D) 7

**Q5.** (M) The population variance of {1, 2, 3, 4, 5} is:

- (A) 1.414
- (B) 2
- (C) 2.5
- (D) 10

**Q6.** (M) Lifetimes are exponential with mean 1/2 hour. The rate lambda (per hour) is:

- (A) 1/2
- (B) 2
- (C) 1
- (D) 4

**Q7.** (H) Requests arrive as a Poisson process with rate 2 per minute. P(no requests in the next minute) is:

- (A) 2 e^-2
- (B) e^-2
- (C) 1 - e^-2
- (D) 4 e^-2

**Q8.** (H) X is uniform on [0, 10]. The variance of X is:

- (A) 25/3
- (B) 25
- (C) 100/3
- (D) 5

**Q9.** (H) A disease affects 1% of a population; a test is 95% sensitive with a 5% false-positive rate. Given a positive test, the probability of disease is about:

- (A) 0.95
- (B) 0.83
- (C) 0.16
- (D) 0.05

**Q10.** (H) X is normal with mean 10 and standard deviation 2. Using P(Z > 1) = 0.1587, the probability P(X > 12) is:

- (A) 0.8413
- (B) 0.5
- (C) 0.1587
- (D) 0.0228

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **C** | Three even faces out of six: 1/2. |
| 2 | **A** | Sorted, even count: average the middle two values (2, 2) -> 2. |
| 3 | **B** | C(4,2)(1/2)^4 = 6/16 = 3/8. |
| 4 | **C** | Mean = np = 10 x 0.3 = 3 (2.1 is the variance npq). |
| 5 | **B** | Mean 3; squared deviations 4,1,0,1,4 sum 10; 10/5 = 2 (2.5 is the sample variance; 1.414 the SD). |
| 6 | **B** | Mean = 1/lambda = 1/2 gives lambda = 2. |
| 7 | **B** | P(X = 0) = e^-lambda lambda^0/0! = e^-2, about 0.1353. |
| 8 | **A** | (b-a)^2/12 = 100/12 = 25/3 (about 8.33). |
| 9 | **C** | Bayes: (0.95 x 0.01)/(0.95 x 0.01 + 0.05 x 0.99) = 0.0095/0.059 = 0.161. |
| 10 | **C** | Standardise: Z = (12 - 10)/2 = 1, so P(X > 12) = P(Z > 1) = 0.1587. |

</details>
