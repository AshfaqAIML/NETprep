# Chapter 3 - Quantitative Aptitude II - Data, Shapes and Chance

> Subject: General Aptitude (15 marks of every GATE paper)
> Place in the textbook: General Aptitude Volume, Chapter 3 of 4
> Covers the official topics: data interpretation; mensuration and geometry; elementary statistics and probability
> Prepared: 15 December 2026

This chapter carries the second half of GA quantitative: reading numbers off charts and tables, measuring shapes with the standard formulas, and reasoning about averages and chance. The three look different, but they share one skill - turning a picture or a word problem into one clean computation.

How this chapter works: three lessons. Data interpretation first (reading bar charts, pie charts and tables - including the percentage arithmetic they always demand), then mensuration and geometry (lengths, areas and volumes of the standard shapes, plus the triangle facts that unlock them), and finally elementary statistics and probability (mean, median, mode, spread, and the counting way into probability).

Prerequisites: Chapter 2's percentages (growth rates and shares are percentage questions wearing charts). Keep a pencil ready: every figure in this chapter is a table in the text, and every table should be re-drawn by hand before solving - the reading is part of the method.

## Section 3.1 - Data Interpretation

A bar chart, a pie chart or a table is only a pile of numbers until a question is asked. GA asks three things about them: which is biggest, how much did it grow, and what is the average - and all three answers are read, then computed, in that order.

**What it means:** a bar chart compares quantities by bar length (one axis is a scale); a pie chart divides a whole into slices (the whole is 360 degrees or 100%); a table gives the raw numbers directly. Reading means converting the picture into the exact numbers it encodes.

**Why it is needed:** every branch of engineering reports in charts - CPU load over hours, defect counts by module, bandwidth by month. GA tests whether the numbers inside the picture can be pulled out exactly and combined correctly.

**How it works:** (1) Read the axes or the legend first - units and scale decide everything. (2) A pie chart converts both ways: share = slice angle / 360, so 25% is 90 degrees and 15% is 54 degrees. (3) Growth between two bars = (later - earlier) / earlier x 100 - the percentage-change rule of Chapter 2. (4) Averages are plain means over the values actually shown. (5) For maps and mixed charts, read only the question's series - the rest is decoration.

**The running example: yearly sales of one product (units):**

```text
BAR CHART AS DATA (units sold)
  2021 : 40      2023 : 50
  2022 : 55      2024 : 70

QUESTIONS THE PAPER ASKS
  Biggest year            -> 2024 (70)
  Biggest ABSOLUTE rise   -> 2024 (+20 over 2023)
  Year that fell          -> 2023 (55 -> 50)
  Growth 2023 -> 2024     -> 20/50 x 100 = 40%
  Growth 2021 -> 2022     -> 15/40 x 100 = 37.5%
  Average yearly sales    -> 215/4 = 53.75 units

PIE CHART CONVERSIONS (a department budget)
  slice angle = share x 360
  25% -> 90 degrees;  35% -> 126 degrees
  a slice of 54 degrees -> 54/360 = 15%
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Bar chart** | quantities compared by bar length on a common scale; always check the scale's step before comparing by eye. |
| **Pie chart** | a whole divided into slices; the full circle is 360 degrees = 100%, so angle = share x 360 and share = angle / 360. |
| **Growth rate** | (later - earlier) / earlier x 100 - the denominator is the EARLIER value, exactly as in Chapter 2. |
| **Table with a missing value** | a table whose row or column totals close the gap: missing = total - sum of the known entries. |
| **Scale** | the units-per-division of an axis; reading a bar as 70 when the scale is 5-per-division and the bar spans 14 divisions is the same fact, read two ways. |

**Simple example:** logic first - never compute from the picture alone: write the two numbers you need, THEN run the one formula the question asks for.

**Extracting the numbers before the arithmetic:**

```text
"By what percent did sales grow from 2023
  to 2024?"  (chart above)

Step 1 - pull the two bars: 2023 = 50,
          2024 = 70.
Step 2 - name the formula: growth =
          (later - earlier)/earlier x 100.
Step 3 - compute: 20/50 x 100 = 40%.

The other three years' bars are decoration
for THIS question - unread is unmisleading.
```

- Pie charts hide the totals: two slices of 30% and 54 degrees may come from different-sized pies - a share is meaningless until the whole is known.
- Averages over charts are means of the SHOWN values only - if four years are drawn, divide by four, whatever the years around them did.
- When a bar or slice is 'a quarter of the rest', convert the sentence into an equation first: value = (1/4) x (total - value).
- Estimation still rules: a growth answer near 40% should be visible in the picture (70 is a bit less than half again of 50) before any division confirms it.

**Solved example - the pie-slice question (angle to share):** worked slowly, step by step.

1. Question: a pie chart divides a lab's 200-hour monthly computing budget among projects. The ML project's slice measures 54 degrees. How many hours does ML get?
2. Convert the angle to a share: 54 / 360 = 0.15 = 15%.
3. Apply the share to the whole: 15% of 200 hours = 30 hours.
4. Check the size by eye: 54 degrees is about one-sixth of the circle (60 degrees), and 30 is about one-sixth of 200 - consistent.
5. Final answer: 30 hours.

**Solved example - the table with a missing value:** worked slowly, step by step.

1. Question: a shop's table shows unit production P = 40, Q = ?, R = 25, and the production total is 100. What is Q?
2. The total closes the gap: Q = 100 - 40 - 25 = 35.
3. Cross-check with the sales column if one exists: if sales were P = 36, Q = 31, R = 25 with total 92, then unsold = 100 - 92 = 8 units - tables love a one-line follow-up like this.
4. The method: missing = total - sum of the known - no other computation is ever needed.
5. Final answer: Q = 35.

**GATE-level points:** what the exam does with this topic.

- GA data questions pair a chart with 2-3 sub-questions: biggest change, growth percent, and an average or share - read all sub-questions before computing anything, because they share the same extracted numbers.
- Wrong options come from the two denominator slips (dividing growth by the LATER value) and from reading the wrong bar - both are designed, not accidental.
- If a chart gives percentages only, remember they must total 100 - a quick sanity check that costs three seconds and catches misread legends.

**Common mistakes:** avoid these and half the wrong options die.

- Computing growth with the later value in the denominator - the denominator is always the earlier value.
- Comparing pie slices of different charts as if the pies were the same size - shares are not amounts.
- Reading the bar's top against the wrong gridline - always run a pencil along the scale line before trusting an eye-read.
- Dividing a total by the number of DRAWN items when the question speaks about a longer period.

> **Quick revision:** *Bar: read scale, then bars; growth = (later - earlier)/earlier x 100. Pie: angle = share x 360; share = angle/360; 54 degrees = 15%. Tables: missing = total - known. Averages cover the shown values only.*

## Section 3.2 - Mensuration and Geometry

Mensuration is the measurement of shapes: lengths, areas and volumes. GA keeps to the standard shapes - rectangle, triangle, circle, cuboid, cylinder, cone, sphere - and to the triangle facts that unlock the rest.

**What it means:** perimeter is the boundary length, area is the surface inside, volume is the space enclosed. Each standard shape carries one formula: a square of side a has area a^2; a circle of radius r has area pi r^2 and circumference 2 pi r; a cylinder of radius r and height h has volume pi r^2 h.

**Why it is needed:** GA geometry questions are formula applications wrapped in a sentence - a pipe's capacity, a plot's price, a dome's paint. Once the shape is named, the question is a substitution.

**How it works:** (1) Name the shape from the sentence's nouns (a tank on a circular base of radius 6 and height 7 is a cylinder). (2) Write the formula BEFORE substituting. (3) Keep pi as pi until the last step; when the numbers invite it, use pi = 22/7 (it pairs with radii 7, 14, 21...). (4) Scale rules for fast answers: double a radius -> four times the area; double all lengths -> eight times the volume.

**The formula sheet (the whole lesson in one box):**

```text
2D SHAPES
  square side a      area a^2,          perimeter 4a
  rectangle l x w    area l x w
  triangle           area (1/2) x base x height
  equilateral s      area (sqrt3/4) s^2 (approx 0.433 s^2)
  circle radius r    area pi r^2,       circumference 2 pi r

3D SHAPES
  cuboid l,b,h       volume l x b x h
  cube side a        volume a^3,  space diagonal sqrt(3) x a
  cylinder r,h       volume pi r^2 h,   curved surface 2 pi r h
  cone r,h           volume (1/3) pi r^2 h
  sphere r           volume (4/3) pi r^3,  surface 4 pi r^2

TRIANGLE FACTS
  angles sum to 180;  exterior angle = sum of the two
  remote interior angles
  right triangle:  a^2 + b^2 = c^2  (hypotenuse c)
  standard triples: 3-4-5, 5-12-13, 8-15-17
  isosceles: two equal sides, two equal base angles

SCALE RULES
  length x k -> area x k^2, volume x k^3
  radius doubled -> area x 4
  all lengths doubled -> volume x 8
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Perimeter / circumference** | the boundary length; a circle's boundary is called circumference: 2 pi r. |
| **Area** | the 2D surface inside a boundary - measured in square units; scales as the SQUARE of the length scale. |
| **Volume** | the 3D space enclosed - measured in cubic units; scales as the CUBE of the length scale. |
| **Hypotenuse** | the longest side of a right triangle, opposite the right angle: a^2 + b^2 = c^2. |
| **Pythagorean triple** | whole-number right triangles: 3-4-5, 5-12-13, 8-15-17 - GA's favourite side-lengths. |
| **Space diagonal of a cube** | the longest stick inside a cube of side a: sqrt(3) x a - about 1.73 a. |

**Simple example:** logic first - name the shape, write the formula, substitute last; pi = 22/7 whenever the radius is a multiple of 7, because the 7 cancels.

**The pi = 22/7 cancellation at work:**

```text
A circular track has circumference 44 m.
Radius?

  C = 2 pi r  ->  r = 44 / (2 x 22/7)
              = 44 x 7 / 44  = 7 m

Area = pi r^2 = (22/7) x 49 = 154 m^2

Both end exact - that is the sign pi = 22/7
was the intended value. Radius 7 -> clean
answers throughout.
```

- Scale rules replace substitution: if a pizza's radius doubles, its area (and dough) quadruples - no formula needed on the day.
- A cone is exactly one-third of the cylinder with the same base and height - the factor 1/3 answers many 'compare' questions.
- An equilateral triangle of side s has height (sqrt3/2) s: for s = 6 the height is 3 sqrt3, about 5.2.
- Units are marks: an answer in square metres for a volume question is a designed wrong option, not a rounding slip.

**Solved example - the tank question (cone volume, clean numbers):** worked slowly, step by step.

1. Question: a conical tank has base radius 6 m and height 7 m. Using pi = 22/7, how many cubic metres of water fills it exactly to the brim?
2. Name the shape: cone. Formula: V = (1/3) pi r^2 h.
3. Substitute: V = (1/3) x (22/7) x 36 x 7.
4. The 7s cancel: (1/3) x 22 x 36 = 264.
5. Final answer: 264 cubic metres.

**Solved example - the scale question (radius doubled):** worked slowly, step by step.

1. Question: a cylindrical server rack's cylindrical cooling loop has radius r and fixed height h. If the radius is doubled, by what factor does the volume grow?
2. Formula: V = pi r^2 h; only r changes.
3. New radius 2r: V' = pi (2r)^2 h = 4 pi r^2 h = 4V.
4. The area factor is squared (r -> r^2), so the volume grows by 2^2 = 4 - height untouched.
5. Final answer: 4 times (the scale rule: length x 2 -> volume x 4 only because one dimension is squared here).

**GATE-level points:** what the exam does with this topic.

- GA geometry questions are one formula each - the marks are in naming the shape correctly and keeping units straight, not in hard algebra.
- The designed wrong options: using the diameter as the radius (area x 4 too big), forgetting the 1/3 in cone volume, and perimeter given for area.
- When both 22/7 and 3.14 could be used, the question's numbers (multiples of 7) tell you which one gives the clean answer.

**Common mistakes:** avoid these and half the wrong options die.

- Substituting the diameter for the radius - the single most common wrong option in circle questions.
- Dropping the 1/3 from the cone or the 4/3 from the sphere.
- Mixing square and cubic units when the question scales a shape - area scales as k^2, volume as k^3.
- Assuming a right triangle where none is stated - the 3-4-5 pattern is a fact only when the angle is right.

> **Quick revision:** *Square a^2; rectangle lw; triangle (1/2)bh; equilateral (sqrt3/4)s^2; circle pi r^2 and 2 pi r. Cuboid lbh; cube a^3, diagonal sqrt(3)a; cylinder pi r^2 h; cone (1/3)pi r^2 h; sphere (4/3)pi r^3. Angles sum 180; a^2 + b^2 = c^2; triples 3-4-5, 5-12-13. Scale: lengths x k -> areas x k^2, volumes x k^3.*

## Section 3.3 - Elementary Statistics and Probability

Statistics summarises data with a few numbers - centre (mean, median, mode) and spread (range, standard deviation). Probability measures chance between 0 and 1, and every GA probability question is really a counting question in disguise.

**What it means:** the mean is the sum divided by the count; the median is the middle value after sorting (even count: average of the two middle values); the mode is the most frequent value. Probability of an event = favourable outcomes / total outcomes, when every outcome is equally likely.

**Why it is needed:** GA asks for medians of small lists, the effect of adding a constant, and the classic chance questions - dice, cards, coins, bags of balls. Each has a two-line method; together they are worth 2 to 4 marks every year.

**How it works:** (1) Always SORT before taking a median - the raw order is a trap. (2) Adding the same constant to every value shifts the mean and median but changes NEITHER the range nor the standard deviation. (3) Probability: list or count the total equally likely outcomes, then count the favourable ones - two dice give 36 ordered pairs, a card deck gives 52. (4) 'Or' adds (subtracting the overlap); independent events multiply; the complement rule finds 'not'.

**The running examples (all verified):**

```text
CENTRE VALUES
  data {2, 4, 4, 5, 7, 9, 10}
    mean  = 41/7  = 5.86 (approx)
    median = 5    (4th of 7 sorted values)
    mode   = 4    (appears twice)
  data {3, 7, 9, 12}  (EVEN count)
    median = (7 + 9)/2 = 8
  data {12, 15, 18, 21}
    mean = 66/4 = 16.5

SPREAD
  range = max - min
  {2,4,6} and {12,14,16}: same range (4),
  same standard deviation - adding 10 to
  every value moves the CENTRE only

PROBABILITY
  two dice, sum 8:
    (2,6)(3,5)(4,4)(5,3)(6,2) = 5 pairs
    P = 5/36
  a card: king or heart
    4 + 13 - 1 = 16 cards -> 16/52 = 4/13
  three coins, all heads: (1/2)^3 = 1/8
  bag 4 red + 6 blue, two draws, both red:
    (4/10) x (3/9) = 2/15
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Mean** | sum / count - the balance point of the data; sensitive to every value, including extremes. |
| **Median** | the middle value after sorting; with an even count, the average of the two middle values; unaffected by extremes. |
| **Mode** | the most frequent value; a list can have none, one, or several. |
| **Range** | maximum - minimum: the simplest spread measure. |
| **Standard deviation** | the typical distance of values from the mean; adding a constant to all values does NOT change it, and neither does subtracting one. |
| **Equally likely outcomes** | the requirement before dividing: a fair die's six faces, a shuffled deck's 52 cards, both sides of a fair coin. |
| **Complement rule** | P(not A) = 1 - P(A); the fastest route to 'at least one' questions. |

**Simple example:** logic first - probability is counted, never guessed: total outcomes first, favourable outcomes second, and only then the fraction.

**The two-count method on a bag:**

```text
Bag: 5 white, 3 black. Two drawn, no
replacement. P(both black)?

Total path:  8 balls then 7 balls.
Favourable:  black then black:
  first:  3/8   (3 of 8 are black)
  second: 2/7   (2 of the remaining 7)
P = (3/8) x (2/7) = 6/56 = 3/28

Without replacement MULTIPLIES shrinking
fractions - the denominator falls because
the ball is not put back.
```

- Median questions are lost to sorting: {6, 2, 9, 11} sorted is 2, 6, 9, 11 - median (6+9)/2 = 7.5, not 9.
- Mean vs median vs which to trust: one huge outlier drags the mean; the median stays put - GA asks exactly this as a concept question.
- Two dice questions count ORDERED pairs (36 total) - (3,5) and (5,3) are different outcomes; forgetting the order halves the count.
- 'At least one' is a complement: P(at least one head in 3 tosses) = 1 - P(no heads) = 1 - 1/8 = 7/8.

**Solved example - the dice-sum question:** worked slowly, step by step.

1. Question: two fair dice are rolled. What is the probability that the sum is 7?
2. Total equally likely outcomes: 6 x 6 = 36 ordered pairs.
3. Favourable pairs summing to 7: (1,6), (2,5), (3,4), (4,3), (5,2), (6,1) - six pairs.
4. P = 6/36 = 1/6.
5. Final answer: 1/6 (note: 7 is the MOST likely sum - its six pairs beat every other total).

**Solved example - the shifted-data question (spread untouched):** worked slowly, step by step.

1. Question: every server's response time increased by exactly 20 ms. What happens to the mean, median and standard deviation of the response times?
2. Mean: every value rose by 20, so the mean rose by exactly 20.
3. Median: the sorted order is unchanged, each middle value rose by 20 - the median rose by 20.
4. Standard deviation: it measures DISTANCES from the centre; the whole set slid 20 to the right together, so every distance is unchanged - the SD stays the same (and so does the range).
5. Final answer: mean +20, median +20, standard deviation unchanged.

**GATE-level points:** what the exam does with this topic.

- GA statistics questions live on small lists (4 to 8 values): mean, median (sorted!), mode, and the shift/spread concept - the last one is the 2-mark favourite.
- Probability questions are drawn from dice (36 pairs), cards (52), coins, and bags without replacement - all four appear in this chapter's worked set.
- Answer-format awareness: probability answers appear as fractions (5/36) and percentages alike - read what the options use.

**Common mistakes:** avoid these and half the wrong options die.

- Taking the median of an unsorted list - the raw order is decoration, not data.
- Counting two-dice outcomes as 21 unordered pairs instead of 36 ordered ones.
- Adding probabilities of events that can happen together (king and heart overlap in the king of hearts) - subtract the overlap.
- Believing a constant shift changes the spread - only stretching or squeezing the values changes SD.

> **Quick revision:** *Mean = sum/count; median = middle of SORTED data (even: average the two middles); mode = most frequent. Range = max - min; a constant shift leaves SD and range unchanged. P = favourable/total (equally likely); two dice 36 ordered pairs; cards: king or heart = 16/52 = 4/13; without replacement: multiply shrinking fractions; complement: at least one = 1 - none.*

## Chapter 3 Summary and Revision

The chapter compressed: the definitions collected from all three lessons, the formulas that decide these questions, the core concepts, the classic mistakes, the GATE notes, and ten practice questions of mixed difficulty. Answers are in the key at the end.

### Important definitions

| Term | Definition in one line |
| --- | --- |
| **Bar chart** | quantities compared by bar length on a common scale; always check the scale's step before comparing by eye. |
| **Pie chart** | a whole divided into slices; the full circle is 360 degrees = 100%, so angle = share x 360 and share = angle / 360. |
| **Growth rate** | (later - earlier) / earlier x 100 - the denominator is the EARLIER value, exactly as in Chapter 2. |
| **Table with a missing value** | a table whose row or column totals close the gap: missing = total - sum of the known entries. |
| **Scale** | the units-per-division of an axis; reading a bar as 70 when the scale is 5-per-division and the bar spans 14 divisions is the same fact, read two ways. |
| **Perimeter / circumference** | the boundary length; a circle's boundary is called circumference: 2 pi r. |
| **Area** | the 2D surface inside a boundary - measured in square units; scales as the SQUARE of the length scale. |
| **Volume** | the 3D space enclosed - measured in cubic units; scales as the CUBE of the length scale. |
| **Hypotenuse** | the longest side of a right triangle, opposite the right angle: a^2 + b^2 = c^2. |
| **Pythagorean triple** | whole-number right triangles: 3-4-5, 5-12-13, 8-15-17 - GA's favourite side-lengths. |
| **Space diagonal of a cube** | the longest stick inside a cube of side a: sqrt(3) x a - about 1.73 a. |
| **Mean** | sum / count - the balance point of the data; sensitive to every value, including extremes. |
| **Median** | the middle value after sorting; with an even count, the average of the two middle values; unaffected by extremes. |
| **Mode** | the most frequent value; a list can have none, one, or several. |
| **Range** | maximum - minimum: the simplest spread measure. |
| **Standard deviation** | the typical distance of values from the mean; adding a constant to all values does NOT change it, and neither does subtracting one. |
| **Equally likely outcomes** | the requirement before dividing: a fair die's six faces, a shuffled deck's 52 cards, both sides of a fair coin. |
| **Complement rule** | P(not A) = 1 - P(A); the fastest route to 'at least one' questions. |
| **Data interpretation** | the skill of pulling exact numbers out of bars, pies and tables, then applying Chapter 2's percentage rules to them. |

### Important formulas and rules

| Rule / formula | What it means and when to use it |
| --- | --- |
| **Pie chart: angle = share x 360** | 25% is 90 degrees; a 54-degree slice is 54/360 = 15% of the whole. |
| **Growth from a chart: (later - earlier)/earlier x 100** | the denominator is the earlier value - the same rule as Chapter 2, applied to chart values. |
| **Area formulas: square a^2; rectangle lw; triangle (1/2)bh; equilateral (sqrt3/4)s^2; circle pi r^2** | circumference 2 pi r; use pi = 22/7 when the radius is a multiple of 7. |
| **Volume formulas: cuboid lbh; cube a^3; cylinder pi r^2 h; cone (1/3)pi r^2 h; sphere (4/3)pi r^3** | cone = one third of the matching cylinder; cube space diagonal sqrt(3) a. |
| **Scale rules: lengths x k -> area x k^2, volume x k^3** | radius doubled -> area x 4; all lengths doubled -> volume x 8. |
| **Triangle: angles 180; a^2 + b^2 = c^2** | standard triples 3-4-5, 5-12-13, 8-15-17. |
| **Mean = sum/count; median = middle of sorted; mode = most frequent** | even count: median = average of the two middle values. |
| **P(event) = favourable/total; complement 1 - P(A)** | two dice: 36 ordered pairs; P(sum 7) = 6/36 = 1/6; P(sum 8) = 5/36. |
| **Without replacement: multiply shrinking fractions** | two red from 4 red + 6 blue: (4/10)(3/9) = 2/15. |

### Important concepts

- Chart questions are percentage questions after two numbers are extracted - extraction first, formula second.
- Geometry questions are naming questions: name the shape, write the formula, substitute last.
- Scale rules answer comparison questions without any substitution at all.
- Median needs sorting; even counts average the two middles; outliers move the mean more than the median.
- A constant shift moves centre measures (mean, median) and leaves spread measures (range, SD) untouched.
- Probability is two counts - total equally likely outcomes and favourable ones - and the fraction between them.

### Common mistakes

- Computing growth with the later value in the denominator - the denominator is always the earlier value.
- Comparing pie slices of different charts as if the pies were the same size - shares are not amounts.
- Reading the bar's top against the wrong gridline - always run a pencil along the scale line before trusting an eye-read.
- Dividing a total by the number of DRAWN items when the question speaks about a longer period.
- Substituting the diameter for the radius - the single most common wrong option in circle questions.
- Dropping the 1/3 from the cone or the 4/3 from the sphere.
- Mixing square and cubic units when the question scales a shape - area scales as k^2, volume as k^3.
- Assuming a right triangle where none is stated - the 3-4-5 pattern is a fact only when the angle is right.
- Taking the median of an unsorted list - the raw order is decoration, not data.
- Counting two-dice outcomes as 21 unordered pairs instead of 36 ordered ones.
- Adding probabilities of events that can happen together (king and heart overlap in the king of hearts) - subtract the overlap.
- Believing a constant shift changes the spread - only stretching or squeezing the values changes SD.
- Answering in the wrong units - square for volume, metres for area: check the unit against the question's noun before marking.

### GATE examination notes

- This chapter's three topics are official: data interpretation; mensuration and geometry; elementary statistics and probability - expect at least two of the three in every paper.
- The 2-mark versions combine two rules (a pie converted to an amount, then a percentage change; a scale change on a volume) - solve them as two one-mark steps.
- All practice questions below are original GATE-style items; answers were verified by computation.

### Ten practice questions (mixed difficulty)

Attempt these on paper first. Difficulty is marked as (E) easy, (M) moderate or (H) hard.

**Q1.** (E) What is the mean of 4, 8, 10 and 14?

- (A) 8
- (B) 9
- (C) 10
- (D) 36

**Q2.** (E) What is the median of 3, 8, 5?

- (A) 3
- (B) 5
- (C) 8
- (D) 5.33

**Q3.** (E) A square plot has side 7 m. What is its area?

- (A) 14 m^2
- (B) 28 m^2
- (C) 49 m^2
- (D) 49 m

**Q4.** (M) Sales were 50 units in 2023 and 70 units in 2024. What was the growth rate?

- (A) 20%
- (B) 28.6%
- (C) 40%
- (D) 40 units

**Q5.** (M) A pie slice measures 90 degrees. What share of the whole is it?

- (A) 90%
- (B) 25%
- (C) 30%
- (D) 45%

**Q6.** (M) Two fair dice are rolled. What is the probability that the sum is 7?

- (A) 1/12
- (B) 1/6
- (C) 5/36
- (D) 7/36

**Q7.** (M) What is the median of 6, 2, 9, 11?

- (A) 7.5
- (B) 9
- (C) 6
- (D) 2.5

**Q8.** (H) One card is drawn from a standard 52-card deck. What is the probability that it is a heart or a king?

- (A) 17/52
- (B) 4/13
- (C) 1/2
- (D) 3/13

**Q9.** (H) A conical tank has base radius 6 m and height 7 m. Using pi = 22/7, what is its volume?

- (A) 792 cubic m
- (B) 264 cubic m
- (C) 132 cubic m
- (D) 88 cubic m

**Q10.** (H) A bag has 5 white and 3 black balls. Two are drawn without replacement. What is the probability that both are black?

- (A) 3/28
- (B) 9/64
- (C) 3/8
- (D) 1/14

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | (4 + 8 + 10 + 14)/4 = 36/4 = 9. |
| 2 | **B** | Sorted: 3, 5, 8 - the middle value is 5. |
| 3 | **C** | Area = 7^2 = 49 square metres (the 'm' option has the wrong unit). |
| 4 | **C** | (70 - 50)/50 x 100 = 40%; 28.6% is the wrong-denominator trap (20/70). |
| 5 | **B** | 90/360 = 1/4 = 25%. |
| 6 | **B** | Six ordered pairs of 36: 6/36 = 1/6 (5/36 is the sum-8 count). |
| 7 | **A** | Sorted: 2, 6, 9, 11 - even count, so (6 + 9)/2 = 7.5. |
| 8 | **B** | 13 hearts + 4 kings - 1 overlap (the king of hearts) = 16 cards; 16/52 = 4/13. |
| 9 | **B** | (1/3) x (22/7) x 36 x 7 = (1/3) x 22 x 36 = 264 (132 forgets the 36's factor; 792 forgets the 1/3). |
| 10 | **A** | (3/8) x (2/7) = 6/56 = 3/28 (9/64 is the WITH-replacement answer). |

</details>
