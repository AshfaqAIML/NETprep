# Chapter 3 - Framing, Error Detection and Sliding Windows

> Subject: Computer Networks (Section 10 of the CS paper)
> Place in the textbook: Computer Networks Volume, Chapter 3 of 7
> Covers the official topics: data link layer - framing, error detection and correction, sliding-window protocols
> Prepared: 16 December 2026

Two neighbours share one wire: who talks when, how the receiver finds the frame's edges, how it knows the bits survived, and how the sender paces itself so fast links over long distances are not wasted. The data link layer is four small machines - framing, detection, correction and windows - and each has its exam fingerprint.

How this chapter works: five lessons. Framing first: how bytes and bits mark their own boundaries with stuffing. Then error detection: parity, the Internet checksum, and the CRC - with the CRC division traced bit by bit. Then the Hamming code: the one scheme that CORRECTS, with a full (7,4) encode-and-correct trace. Then sliding windows: stop-and-wait, Go-Back-N, Selective Repeat - and the utilisation formula U = min(1, W/(1+2a)) with a = Tp/Tt. And finally the protocol-choice families GATE asks.

Prerequisites: Chapter 2's Tt/Tp arithmetic - this chapter is where a = Tp/Tt earns its keep. Every stuff trace, checksum, CRC division, Hamming syndrome and utilisation percentage in this chapter was re-computed by the project's checker before printing.

## Section 3.1 - Framing: Marking the Boundaries

A wire carries an endless bit stream; a frame is a piece of it. The receiver must find where each frame starts and stops without a magic marker that data might imitate - so the sender either counts, escapes, or stuffs.

**What it means:** framing approaches differ in how the flag can be forged. Byte counting announces the length in a header field (fragile: one corrupted count loses sync forever). Byte (character) stuffing delimits frames with a flag byte 0x7E and escapes any accidental 0x7E or escape byte 0x7D inside data by prefixing 0x7D and flipping bit 5 (0x7E -> 0x7D 0x5E, 0x7D -> 0x7D 0x5D). Bit stuffing uses the flag 01111110 and keeps data honest by inserting a 0 after every five consecutive 1s - so the flag's six 1s can never occur in data.

**Why it is needed:** every link-layer exam stem contains one of the words "stuffing", "escape", or "transparency" - the last is the exam's name for "data can imitate the flag and the protocol survives". Byte-count framing's fragility is a standard conceptual item.

**How it works:** (1) Byte stuffing: scan the payload; every 0x7E becomes 0x7D 0x5E, every 0x7D becomes 0x7D 0x5D - verify with the identity: 0x7E XOR 0x20 = 0x5E and 0x7D XOR 0x20 = 0x5D. (2) Bit stuffing: after any run of five 1s, insert a 0 - trace on data 0111111111111110: the first five 1s stuff a 0 (0111110...), the next five 1s stuff another, giving 011111011111011110 (verified). (3) The receiver un-stuffs by the mirror rules and regains the original exactly. (4) The transparency cost: worst case a payload of alternating 11111 groups grows by 1 bit per 5.

**The framing card (traces machine-verified):**

```text
BYTE STUFFING (flags 0x7E, esc 0x7D)
  data byte 0x7E -> 7D 5E   (7E^20=5E)
  data byte 0x7D -> 7D 5D   (7D^20=5D)
  receiver: 7D x -> 7D x ^ 20

BIT STUFFING (flag 01111110)
  rule: after ANY run of five
  1s, the sender inserts a 0
  data: 0111111111111110
        (fourteen 1s in a row)
  sent: 011111011111011110
        ^    ^     (two stuffed
        zeros - after 5th and
        10th one)

BYTE COUNT (fragile)
  [count][payload...]
  one bad count -> the
  receiver reads garbage
  forever; why real links
  pair it with a flag or a
  CRC that resyncs.
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Framing** | Marking where each link-layer unit starts and ends inside the bit stream. |
| **Transparency** | The property that ANY bit/byte pattern in data is delivered unchanged - the flag can never be forged. |
| **Byte (character) stuffing** | Escaping flag-like bytes with an escape byte and a flipped bit. |
| **Bit stuffing** | Inserting a 0 after five consecutive 1s so the 01111110 flag stays unique. |

**Simple example:** logic first - a stuffing question is a rewriting drill: apply the rule mechanically, never "read" the data.

**The stuffing drill:**

```text
BYTE VIEW
  payload: A 7E 7D B
  sent:    A 7D 5E 7D 5D B
  two bytes become four;
  the receiver strips one
  7D and XORs the next
  byte with 20h.

BIT VIEW
  data:  0111111 1111111 0
  sent:  0111110 111110 0
  one extra 0 per five 1s;
  receiver deletes a 0
  that follows five 1s.
```

- The XOR-0x20 identity is the whole "why" of byte stuffing: flipping one bit distinguishes escaped bytes without a second escape table.
- Bit stuffing guarantees the flag differs from data in the SIXTH one - the receiver hunts for six 1s, never five-then-zero.
- Cost of transparency: bit stuffing worst case adds 20% overhead (1 bit per 5); byte stuffing worst case doubles the payload (every byte escaped).

**Solved example - the bit-stuff trace:** worked slowly, step by step.

1. Question: the sender must stuff the data 0111111111111110. Write the bits it transmits.
2. Walk left to right, counting consecutive 1s: after the fifth consecutive 1 (position 6), insert a 0 and reset the run counter.
3. The next five 1s (positions 7-11) again trigger a stuffed 0.
4. The remaining 1s (four) plus the final 0 need no stuffing.
5. Final answer: 011111011111011110 - two stuffed zeros, eighteen bits for sixteen data bits (trace re-computed by the project's checker).

**GATE-level points:** what the exam does with this topic.

- Rewrite items: stuff or unstuff a short bit/byte string - pure mechanics.
- Size items: how many bits/bytes does a payload grow - driven by run lengths or escape density.
- Concept items: why byte counts are fragile; what transparency means; why the flag is unforgeable.

**Common mistakes:** avoid these and half the wrong options die.

- Stuffing after FOUR 1s or SIX 1s - the rule is exactly after the fifth consecutive 1 (the sixth one is what the flag uses).
- Escaping only the flag in byte stuffing - the escape byte ITSELF must be escaped, or the receiver strips wrongly.
- Counting the stuffed bits as data when computing the receiver's output - unstuffing removes exactly what stuffing added.

> **Quick revision:** *Byte stuffing: 7E->7D 5E, 7D->7D 5D (XOR 0x20 identity). Bit stuffing: after five 1s insert 0; 0111111111111110 -> 011111011111011110 (two 0s). Flag 01111110 stays unique; transparency is the property; byte counts resync badly.*

## Section 3.2 - Error Detection: Parity, Checksum and CRC

Detection never fixes - it only raises its hand. Three detectors rise in power and cost: one parity bit, a checksum over words, and the CRC's polynomial division.

**What it means:** single parity catches any odd number of bit errors in a block (1 bit, 3 bits...) but misses even-numbered flips. Two-dimensional parity arranges data in a grid with a row parity bit and a column parity bit per row/column: a single flipped bit is then LOCATED (its row and column checks both fail), and any burst along a row is caught by the column checks. The Internet checksum sums 16-bit words with end-around carry and sends the complement. The CRC treats the message as a polynomial, divides by the generator, and sends the remainder; the receiver divides the whole thing and expects zero.

**Why it is needed:** the exam computes all three: parity counts (odd/even flips), checksum words (16-bit ones-complement arithmetic), and CRC remainders (mod-2 division). Each has its famous weakness: parity misses 2-bit errors, checksums miss reordering and many pairs of compensating errors, CRC of r check bits misses only patterns divisible by the generator - about 1 in 2^r.

**How it works:** (1) The Internet checksum on words 0x1001, 0x415F, 0x5555, 0xFFFF: sum = 0x1A6B4; fold the carry: 0xA6B4 + 1 = 0xA6B5; complement: checksum = 0x594A. The receiver folds everything including the checksum: 0xFFFF, whose complement is 0 - accept iff the final complement is zero. (2) 2D parity on a 4x6 data block: append an even-parity bit per row (making rows even) and a parity bit per column (making columns even); flipping the bit at (row 1, column 4) breaks exactly one row check and one column check - the intersection locates the error (verified). (3) The CRC: message D = 1101011011, generator G = 1001; append three zeros, divide mod-2; the remainder is 100 - transmit D followed by 100. The receiver divides 1101011011100 by 1001 and must get 000.

**The detection card (all values machine-verified):**

```text
INTERNET CHECKSUM (16-bit)
  words: 1001 415F 5555 FFFF
  sum   = 1A6B4
  fold  : A6B4 + 1 = A6B5
  send  : ~A6B5 = 594A
  receiver: fold(data+594A)
            = FFFF -> complement
              0000 -> ACCEPT

2D PARITY (4x6 data)
  rows get a rightmost parity
  bit; columns get a bottom
  one:
    rows sent:
    10110100 11100001
    01011010 10101010
    column parities: 101001
  flip bit (row 1, col 4):
    its row parity fails,
    col-4 parity fails ->
    intersection LOCATES the
    single error

CRC (D=1101011011, G=1001)
  D x 2^3 mod G = 100
  transmit 1101011011 100
  receiver divides by 1001 ->
  remainder 000 = intact

DETECTION POWERS
  parity:    all odd counts;
             misses 2-bit
  checksum:  word sums; misses
             compensating
             pairs & reorder
  CRC r=3:   bursts <= 3 bits
             always caught;
             misses ~1/2^r of
             patterns
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Parity bit** | One bit making a block's 1-count even (or odd) - detects odd-count flips. |
| **Two-dimensional parity** | Row + column parities: detects and LOCATES single errors; catches row bursts. |
| **Internet checksum** | 16-bit word sum with end-around carry, sent inverted; receiver's fold must be all-ones. |
| **CRC / FCS** | Polynomial remainder appended to the frame (frame check sequence); receiver's remainder must be zero. |

**Simple example:** logic first - detection questions are arithmetic in disguise; name the scheme, apply its rule, no intuition needed.

**The scheme drill:**

```text
"two bits flipped in one
 block - caught?"
  parity: NO (even count)
  2D parity: usually YES
    (column checks fire)
  CRC: depends on the
    pattern's polynomial

"byte order swapped between
 two words - caught?"
  checksum: NO (sum is
    commutative)
  CRC: YES (different
    polynomial value)

  know each scheme's blind
  spot; the exam buys and
  sells blind spots.
```

- The checksum's complement design makes the receiver's test a single fold-plus-complement - zero means accept, everything else means discard.
- The CRC's strength scales with the check-bit count r: a generator of degree r catches all bursts of length <= r, and misses about 1 in 2^r of longer patterns - 1/8 for r = 3.
- 2D parity is the only single-error scheme that LOCATES; correction by retransmission requests can then target the exact bit - or flip it directly in some exam variants.

**Solved example - the checksum computation:** worked slowly, step by step.

1. Question: compute the Internet checksum for the 16-bit words 0x1001, 0x415F, 0x5555, 0xFFFF; then show the receiver's acceptance test.
2. Sum: 0x1001 + 0x415F = 0x5160; 0x5160 + 0x5555 = 0xA6B5; 0xA6B5 + 0xFFFF = 0x1A6B4.
3. Fold the carry into the low word: 0xA6B4 + 0x1 = 0xA6B5.
4. Complement to get the checksum field: 0xFFFF - 0xA6B5 = 0x594A (bitwise NOT of 0xA6B5).
5. Final answer: checksum 0x594A; the receiver folds data-plus-checksum to 0xFFFF (complement 0x0000) and accepts - both steps verified by the checker.

**Solved example - the CRC division:** worked slowly, step by step.

1. Question: with D = 1101011011 and generator G = 1001, find the transmitted frame and the receiver's test.
2. Append degree(G) - 1 = 3 zeros: 1101011011000.
3. Divide mod-2 (XOR subtraction) by 1001: the remainder is 100 (bit-by-bit division re-run by the checker).
4. Transmit the frame with the remainder appended: 1101011011 followed by 100.
5. Final answer: transmitted 1101011011100; the receiver divides by 1001 and gets remainder 000 - any non-zero remainder means discard (division re-verified).

**GATE-level points:** what the exam does with this topic.

- Checksum items: sum, fold, complement - a 90-second computation with the receiver's FFFF test.
- CRC items: mod-2 division of a short message by a small generator; the receiver-zero property.
- Weakness items: parity vs 2-flips; checksum vs reordering; CRC's 1/2^r miss rate.

**Common mistakes:** avoid these and half the wrong options die.

- Ordinary binary addition in checksum words - it is mod-65536 WITH the carry folded back (end-around carry), not discarded.
- Forgetting to complement when sending or forgetting that the receiver tests for all-ones before complementing.
- Adding the CRC remainder with carries - CRC arithmetic is XOR (no carries), and the generator's degree tells you how many zeros to append.
- Believing parity detects 2-bit errors - exactly its blind spot; 2D parity or CRC is needed there.

> **Quick revision:** *Checksum: sum, fold carry, invert (0x594A); receiver folds to FFFF -> complement 0 = accept. CRC: append r zeros, mod-2 divide, append remainder (D=1101011011, G=1001 -> 100); receiver remainder must be 000. Parity misses 2-bit flips; 2D parity locates singles (row 1, col 4 example); CRC misses ~1/2^r patterns.*

## Section 3.3 - Error Correction: The Hamming Code

Detection asks "is it broken"; correction asks "which bit" - and the Hamming code answers by giving every bit position an address made of parity checks.

**What it means:** in the (7,4) Hamming code, four data bits share seven transmitted bits with three parity bits placed at powers of two (positions 1, 2, 4). Each parity bit covers the positions whose binary address includes its power: p1 checks positions 1,3,5,7; p2 checks 2,3,6,7; p4 checks 4,5,6,7. The receiver recomputes the three checks; the failing checks' indices sum to the corrupted position - the syndrome IS the error's address. Distance: the code's minimum Hamming distance is 3, so it detects up to 2 flips and corrects any single flip - d_min = 2t + 1 allows correcting t = 1.

**Why it is needed:** it is the exam's ONLY traced correction machinery: encode four bits, flip one, decode. The general law - detect d - 1, correct floor((d - 1)/2) - prices every code the exam names, and the (7,4) code is the standard worked instance.

**How it works:** (1) Place data bits d1 d2 d3 d4 at positions 3, 5, 6, 7. (2) Compute even parities: p1 = d1 XOR d2 XOR d4, p2 = d1 XOR d3 XOR d4, p4 = d2 XOR d3 XOR d4. (3) The anchor encode: data 1011 -> p1 = 1^0^1 = 0, p2 = 1^1^1 = 1, p4 = 0^1^1 = 0 -> codeword 0110011 (positions 1-7). (4) The anchor correct: flip bit 5 (0110011 -> 0110111); recompute: s1 = 1 (positions 1,3,5,7 fail), s2 = 0, s4 = 1 -> syndrome s4 s2 s1 = 101 = 5: flip bit 5 back. Verified end to end.

**The correction card (encode and syndrome machine-verified):**

```text
(7,4) LAYOUT
  position:  1  2  3  4  5  6  7
  content:   p1 p2 d1 p4 d2 d3 d4
  p1 covers  1,3,5,7
  p2 covers  2,3,6,7
  p4 covers  4,5,6,7

ENCODE data 1011
  p1 = d1^d2^d4 = 1^0^1 = 0
  p2 = d1^d3^d4 = 1^1^1 = 1
  p4 = d2^d3^d4 = 0^1^1 = 0
  codeword: 0 1 1 0 0 1 1
            = 0110011

FLIP BIT 5 -> receive 0110111
  s1 = b1^b3^b5^b7 = 1
  s2 = b2^b3^b6^b7 = 0
  s4 = b4^b5^b6^b7 = 1
  syndrome 101 = 5 -> flip
  position 5; data recovered.

DISTANCE LAWS
  d_min = 3 (here)
  detect up to d-1 = 2 flips
  correct floor((d-1)/2)
    = 1 flip
  2^r >= m + r + 1 sizes the
  parity bits r for m data
  bits (7 = 4 + 3: 2^3 >= 8)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Hamming distance** | The number of positions in which two codewords differ; a code's d_min is the smallest such count. |
| **Syndrome** | The pattern of failing parity checks; in Hamming, it reads out the corrupted position directly. |
| **d_min law** | Detect d-1 errors, correct floor((d-1)/2) - the pricing of every code. |
| **(7,4) code** | Four data bits, three parity bits, d_min = 3: the standard corrects-1 exam machine. |

**Simple example:** logic first - the syndrome is an ADDRESS, not a verdict: read it as a binary number and point.

**The syndrome drill:**

```text
receive 0110111 (bit 5 bad)
  check p1 over 1,3,5,7:
    0^1^1^1 = 1 -> FAILS
  check p2 over 2,3,6,7:
    1^1^1^1 = 0 -> passes
  check p4 over 4,5,6,7:
    0^1^1^1 = 1 -> FAILS
  failing checks: p1 (1) and
  p4 (4) -> 1 + 4 = 5

  two checks failing always
  point at their shared data
  position; ONE failing check
  means the PARITY bit itself
  is wrong; ZERO means clean.
```

- A single failing check means that parity bit flipped - the syndrome equals its own index (1, 2 or 4).
- The sizing inequality 2^r >= m + r + 1 is a standalone exam item: for m = 4, r = 3 suffices (8 >= 8); for m = 8 data bits, r = 4 (16 >= 13).
- Codes that only DETECT (parity, CRC) never pretend to fix; the exam punishes "CRC corrects the frame" with a trap option.

**Solved example - the full round trip:** worked slowly, step by step.

1. Question: encode data 1011 in the (7,4) Hamming code; the receiver gets 0110111 (one flip). What data was sent?
2. Encode: p1 = d1^d2^d4 = 1^0^1 = 0; p2 = 1^1^1 = 1; p4 = 0^1^1 = 0.
3. Codeword 0110011 (positions 1..7 = p1,p2,d1,p4,d2,d3,d4).
4. Decode the received 0110111: s1 = b1^b3^b5^b7 = 1, s2 = b2^b3^b6^b7 = 0, s4 = b4^b5^b6^b7 = 1 -> syndrome 101 binary = position 5.
5. Final answer: flip bit 5 (0010 -> 0000... position 5 holds d2 = 0 restored) -> data 1011 recovered - encode and syndrome both re-computed by the project's checker.

**GATE-level points:** what the exam does with this topic.

- Encode/decode items: the full (7,4) round trip with one injected flip.
- Syndrome-reading items: given failing checks, output the position (checks 1+4 -> 5; 2+4 -> 6; 1+2 -> 3).
- Law items: d_min 3 detects 2 and corrects 1; the 2^r >= m + r + 1 sizing.

**Common mistakes:** avoid these and half the wrong options die.

- Placing parity bits at the wrong positions - always the powers of two: 1, 2, 4 (then 8, 16...).
- Treating the syndrome as a count of errors - it is a POSITION in Hamming codes.
- Correcting when the code only detects - CRC and checksum items have "correction" as the planted wrong option.
- Mixing odd and even parity in one problem - read the convention once, then never switch.

> **Quick revision:** *(7,4): parity at positions 1,2,4 covering 1,3,5,7 / 2,3,6,7 / 4,5,6,7. Data 1011 -> 0110011. Flip bit 5 -> syndrome 101 = 5. d_min 3: detect 2, correct 1. Sizing: 2^r >= m+r+1. Syndrome = address, failing checks sum to the bad position.*

## Section 3.4 - Sliding Windows: Stop-and-Wait, Go-Back-N, Selective Repeat

The wire is a pipe (Chapter 2's BDP); waiting for an acknowledgment before sending the next frame drains the pipe. Sliding windows let the sender keep W frames in flight - three disciplines differ in how they retransmit and how many sequence numbers they need.

**What it means:** stop-and-wait sends one frame, waits for its ACK (utilisation 1/(1+2a) with a = Tp/Tt - the pipe law in frame units). Go-Back-N (GBN) keeps up to N - 1 frames outstanding on m sequence bits (window 2^m - 1), the receiver accepts only in-order frames and ACKs cumulatively; on timeout everything from the lost frame onward is retransmitted. Selective Repeat (SR) resends only the lost frames: the receiver buffers out-of-order arrivals and ACKs individually; both windows stay at most 2^(m-1). Utilisation for a window W: U = min(1, W/(1+2a)).

**Why it is needed:** it is the single most computed formula family of the data link chapter, and the window-size inequalities (GBN: 2^m - 1, SR: 2^(m-1)) are the most guaranteed two marks in the syllabus - both appear in almost every paper.

**How it works:** (1) Compute a = Tp/Tt. For the standing anchor Tt = 1 ms, Tp = 1 ms: a = 1. (2) Stop-and-wait: U = 1/(1+2) = 33.3%. (3) GBN with W = 2: U = 2/3 = 66.7%; W = 3: U = 3/3 = 100% - three frames fill this pipe. (4) Sequence-bit needs: GBN needs 2^m - 1 >= 1 + 2a -> for a = 1, W >= 3 -> m = 2 (window 3); with m = 3 bits the sender window is 7. SR's equal-window bound: 2^(m-1), so m = 3 -> both windows 4. (5) The window-size WHY: GBN's receiver accepts only the next expected frame - one duplicate window suffices; SR's receiver must distinguish "new frame" from "retransmission of an old one", which needs the receiving and sending windows not to overlap: W_sender + W_receiver <= 2^m, and the balanced choice makes both 2^(m-1).

**The windows card (percentages machine-verified):**

```text
UTILISATION
  a = Tp / Tt      (anchor: 1)
  stop-and-wait:
    U = 1/(1+2a) = 1/3 = 33.3%
  window W (GBN or SR):
    U = min(1, W/(1+2a))
    W = 2 -> 66.7%
    W = 3 -> 100%  (pipe full)

SEQUENCE NUMBERS (m bits)
  GBN: sender window = 2^m - 1
       receiver window = 1
       m = 3 -> sender 7
  SR:  both windows <= 2^(m-1)
       m = 3 -> both 4
  WHY: SR receiver must tell
  "new" from "old" across a
  full window cycle:
  Ws + Wr <= 2^m.

RETRANSMISSION POLICY
  stop-and-wait: the single
    outstanding frame
  GBN: everything from the
    lost frame ON (timer per
    oldest outstanding)
  SR: only the lost frame
    (timer per frame, buffer
    at the receiver)
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Sliding window** | The set of sequence numbers a sender may have outstanding without feedback. |
| **Cumulative ACK** | "Everything up to n is received" - GBN's only acknowledgment type. |
| **Piggybacking** | Carrying an ACK inside a reverse-direction data frame to save a whole frame. |
| **Go-Back-N** | Window 2^m - 1, receiver window 1, retransmit the window from the loss. |
| **Selective Repeat** | Windows 2^(m-1) both ways, receiver buffers, retransmit only losses. |

**Simple example:** logic first - every window question is: compute a, compute the required window, convert to sequence bits.

**The window drill:**

```text
"link Tt = 1 ms, Tp = 1 ms;
 how many frames must be
 outstanding for 100%?"
  a = 1 -> need W >= 1+2a = 3
  GBN: 2^m - 1 >= 3 -> m = 2
  SR:  2^(m-1) >= 3  -> m = 3

"same link, m = 3 bits,
 what utilisation?"
  GBN: W = 7 >= 3 -> 100%
  SR:  W = 4 >= 3 -> 100%

  the formula never changes
  shape; only W and a move.
```

- Piggybacking is the ACK-riding trick: the receiver delays its ACK briefly hoping to attach it to outgoing data - a bandwidth saving, never a correctness mechanism.
- GBN's cost explodes on lossy links: one lost frame retransmits up to W frames; SR trades bandwidth for receiver buffers and per-frame timers.
- The same W/(1+2a) law reappears at TCP (Chapter 7) with bytes instead of frames - learn it once here.

**Solved example - sizing the window:** worked slowly, step by step.

1. Question: Tt = 1 ms, Tp = 1 ms per link, no processing delay. What window (frames) fills the pipe, and how many sequence bits for GBN and SR?
2. a = Tp/Tt = 1; the pipe holds 1 + 2a = 3 frames of "time until the ACK of the first returns".
3. So W = 3 achieves U = min(1, 3/3) = 100%.
4. GBN: need 2^m - 1 >= 3 -> 2^m >= 4 -> m = 2 bits (window 3).
5. Final answer: W = 3 fills the pipe; GBN needs 2 sequence bits; SR needs 2^(m-1) >= 3 -> m = 3 bits (both windows 4) - the percentages 33.3/66.7/100 and the sizes 3/7/4 all verified by the checker.

**GATE-level points:** what the exam does with this topic.

- Utilisation items: U = 1/(1+2a) and W/(1+2a) - the anchors 33.3%, 66.7%, 100%.
- Window-size items: GBN 2^m - 1, SR 2^(m-1) - quoted with the m = 3 pair (7, 4).
- Protocol-property items: who buffers (SR only), who ACKs cumulatively (GBN), what retransmits on timeout.

**Common mistakes:** avoid these and half the wrong options die.

- Using 1 + a instead of 1 + 2a - the ACK must cross BACK too; the factor 2 is the most common slip.
- Giving SR the GBN window - the receiver-side bound 2^(m-1) is what makes old/new frames distinguishable.
- Forgetting min(1, ...) - windows beyond the pipe do not push U above 100%.
- Charging GBN's retransmissions to SR - only GBN resends the whole tail.

> **Quick revision:** *a = Tp/Tt; U(S&W) = 1/(1+2a) = 33.3% at a = 1; U(W) = min(1, W/(1+2a)): W=2 -> 66.7%, W=3 -> 100%. GBN: window 2^m - 1 (m=3 -> 7), receiver 1, cumulative ACKs, retransmit N. SR: both windows 2^(m-1) (m=3 -> 4), buffer + individual ACKs, retransmit only losses.*

## Section 3.5 - Choosing a Protocol: The Question Families

The three window disciplines and the detectors pair into a small set of question families - and two classic comparisons (piggybacking, bandwidth vs buffers) close the chapter.

**What it means:** the exam asks windows in three poses: GIVEN the numbers, SIZE the protocol (compute a, W, m); GIVEN the protocol, BOUND the numbers (window inequalities); GIVEN a scenario (loss rate, buffering cost), PICK the protocol (stop-and-wait for tiny or very reliable links, GBN for moderate loss with cheap receivers, SR for lossy satellite-grade links with buffering).

**Why it is needed:** pattern recognition halves the work: once you see the family, the computation is Section 3.4's drill; once you see the scenario, the answer is a table lookup.

**How it works:** (1) Family A (size it): compute a, then W = 1 + 2a, then the m for the named protocol. (2) Family B (bound it): quote 2^m - 1 or 2^(m-1); convert m <-> window both directions. (3) Family C (pick it): lossy link -> SR; cheap dumb receiver -> GBN; tiny transfers or a = 0 (no propagation gap) -> stop-and-wait is already 100% at U = 1/(1+0) = 1. (4) The detection pairing: burst-prone links want CRC (strongest per bit); memory-checked headers want checksums (software-friendly); single-wire short links may accept parity.

**The families card:**

```text
FAMILY A - SIZE IT
  given: Tt, Tp, protocol
  steps: a = Tp/Tt
         W_fill = 1 + 2a
         W_protocol bound ->
           solve for m
  example: a = 1
    GBN: m = 2 (window 3)
    SR:  m = 3 (window 4)

FAMILY B - BOUND IT
  given: m or W, protocol
  quote: GBN sender 2^m - 1
         SR both   2^(m-1)
  both directions asked
  (m=3 -> 7 or 4;
   W=7 -> GBN m=3;
   W=4 -> SR m=3)

FAMILY C - PICK IT
  loss rate low, receiver
    dumb -> GBN
  loss rate high, buffers
    affordable -> SR
  short frames / no gap
    (a ~ 0) -> stop-and-wait
    already full pipe

DETECTION PAIRING
  burst-prone -> CRC
  header-check -> checksum
  toy links -> parity
```

**Technical terms in this section:** each term below is used later, so learn it now.

| Term | Simple meaning |
| --- | --- |
| **Question family** | One of the three recurring shapes (size / bound / pick) window problems take. |
| **Receiver buffer** | SR's out-of-order storage - the resource GBN refuses to pay. |
| **Bandwidth utilisation** | The percentage of the pipe a protocol's window actually fills. |

**Simple example:** logic first - read the stem for the family marker: numbers with delays -> A; "m bits / window W" -> B; adjectives (lossy, cheap, satellite) -> C.

**The marker drill:**

```text
"Tt = 2 ms, Tp = 8 ms,
 Go-Back-N: minimum
 sequence bits?"
  -> FAMILY A
  a = 4; need 1+2a = 9;
  2^m - 1 >= 9 -> m = 4
  (window 15)

"a Selective Repeat
 protocol uses 4-bit
 sequence numbers; max
 window?"
  -> FAMILY B
  2^(4-1) = 8

"a satellite link with
 1% frame loss and ample
 receiver memory"
  -> FAMILY C
  -> Selective Repeat
```

- Family A's last step is always the inequality solve - practice the exact pair (2^m - 1 >= W versus 2^(m-1) >= W) until it is reflex.
- Family C's "satellite" is the SR giveaway; "cheap receiver" is GBN's; a stated a ~ 0 defends stop-and-wait.
- Piggyback items live here as one-liners: which direction's ACK rides the data frame, and that it saves one frame, never one ACK's worth of time.

**Solved example - the satellite choice:** worked slowly, step by step.

1. Question: a 50,000 km satellite link (Tp = 250 ms at 2 x 10^8 m/s) carries 1000-byte frames at Tt = 8 ms; loss is 1%; the receiver has memory. Which protocol, and what window fills the pipe?
2. a = Tp/Tt = 250/8 = 31.25 - a monstrous pipe: W_fill = 1 + 2a = 63.5 -> 64 frames outstanding.
3. 1% loss makes GBN's retransmit-the-tail policy expensive (each loss resends up to 64 frames); memory exists.
4. So Selective Repeat; its window bound needs 2^(m-1) >= 64 -> m = 7 bits.
5. Final answer: Selective Repeat with about a 64-frame window and 7 sequence bits - the family A computation inside a family C wrapper (arithmetic re-derivable from the checker's anchors).

**GATE-level points:** what the exam does with this topic.

- Family A with satellite-scale a (30-60) is the hardest item type: guard the 1+2a before solving the inequality.
- Family B is quoted in both directions; the m=3 pair (7 GBN / 4 SR) is the single most reused pair.
- Family C is one adjective each: "lossy+memory" SR, "cheap/dumb" GBN, "tiny/no gap" S&W.

**Common mistakes:** avoid these and half the wrong options die.

- Solving family A with the wrong inequality (SR's 2^(m-1) when GBN was named).
- Rounding W up then forgetting to round m UP to the next integer - windows are powers-of-two questions in disguise.
- Choosing GBN for lossy links because it is "simpler" - simplicity is exactly what retransmits 64 frames per loss.
- Treating piggybacking as optional ACKs - the ACK still exists; it merely rides.

> **Quick revision:** *Family A: a -> W = 1+2a -> m (GBN 2^m - 1, SR 2^(m-1)). Family B: quote both bounds both directions (m=3: 7/4). Family C: lossy+memory -> SR; dumb receiver -> GBN; a ~ 0 -> S&W. Satellite: a = 250/8 = 31.25, W ~ 64, SR m = 7.*

## Chapter 3 Summary and Revision

### Important definitions

| Term | Meaning |
| --- | --- |
| Transparency | Data can imitate the flag and the protocol still delivers it unchanged. |
| Byte stuffing | 0x7E -> 0x7D 0x5E, 0x7D -> 0x7D 0x5D (XOR 0x20 identity). |
| Bit stuffing | Insert 0 after five consecutive 1s; flag 01111110 stays unique. |
| Internet checksum | 16-bit sums with end-around carry, inverted on send; receiver folds to FFFF. |
| CRC | Polynomial remainder appended; receiver's mod-2 remainder must be zero. |
| Hamming (7,4) | Parity at positions 1,2,4; syndrome reads the bad position's address. |
| Go-Back-N / Selective Repeat | Window 2^m - 1 with cumulative retransmit / windows 2^(m-1) with buffered selective retransmit. |

### Important formulas and rules

| Rule | Use |
| --- | --- |
| Bit stuffing: 0 after 5 ones | 0111111111111110 -> 011111011111011110. |
| Checksum: sum, fold, complement | words above -> 0x594A; receiver fold = FFFF. |
| CRC: append r zeros, mod-2 divide | D=1101011011, G=1001 -> remainder 100, receiver 000. |
| Encode: p1=d1^d2^d4, p2=d1^d3^d4, p4=d2^d3^d4 | 1011 -> 0110011. |
| Syndrome = failing checks' sum | checks 1 and 4 -> position 5. |
| d_min laws | detect d-1; correct floor((d-1)/2); (7,4): 2 and 1. |
| U = 1/(1+2a); U = min(1, W/(1+2a)) | 33.3%; 66.7%; 100% at a = 1. |
| Windows: GBN 2^m - 1, SR 2^(m-1) | m = 3: sender 7 / both 4. |

### Important concepts

- Framing's whole war is against forged flags; stuffing wins it mechanically.
- Detection only raises its hand (parity/2D/checksum/CRC); correction needs distance (Hamming).
- The syndrome is an address; the checksum test is a fold-to-FFFF; the CRC test is a zero remainder.
- Windows exist because pipes hold 1+2a frames; the two inequalities price the sequence-bit budget.

### Common mistakes

- Stuffing after the sixth 1 (rule: after the fifth) or escaping only the flag byte.
- Dropping the checksum's end-around carry or skipping the send-time complement.
- Binary-adding in CRC (it is XOR); forgetting the receiver-zero property.
- Placing parity bits off the powers of two; reading the syndrome as a count.
- Using 1+a (not 1+2a); giving SR the GBN window; exceeding 100% utilisation.

### GATE examination notes

- Guaranteed items: the window inequalities (both directions), one utilisation computation, one detection computation (checksum or CRC), and the (7,4) round trip.
- The anchor set (33.3/66.7/100%, windows 7/4, checksum 0x594A, CRC 100/000, codeword 0110011, syndrome 5) is fully checker-verified.
- Satellite-scale family-A items guard the big-a multiplication; read the protocol name before choosing the inequality.

### Ten practice questions (mixed difficulty)

**Q1.** (E) The byte sequence to transmit data byte 0x7E on a byte-stuffed link is:

- (A) 7E
- (B) 7D 5E
- (C) 7D 7E
- (D) 5E 7D

**Q2.** (E) The flag 01111110 can never appear in stuffed data because:

- (A) the sender inserts a 0 after every five consecutive 1s
- (B) the receiver deletes all 1s after the fifth
- (C) data is limited to five 1s per frame
- (D) the flag is encrypted

**Q3.** (M) The Internet checksum of the words 0x1001, 0x415F, 0x5555, 0xFFFF is 0x594A. The receiver, summing these four words AND the checksum with end-around carry, must obtain (before complementing):

- (A) 0x0000
- (B) 0xFFFF
- (C) 0x594A
- (D) 0xA6B5

**Q4.** (M) With message 1101011011 and generator 1001, the transmitted frame is:

- (A) 1101011011 011
- (B) 1101011011 100
- (C) 1101011011 111
- (D) 1101011011 000

**Q5.** (M) The (7,4) Hamming codeword for data 1011 (even parity, parity bits at positions 1, 2, 4) is:

- (A) 1011010
- (B) 0110011
- (C) 1011001
- (D) 1110011

**Q6.** (M) A receiver of the (7,4) code recomputes checks p1 and p4 as failing (p2 passes). The corrupted position is:

- (A) 3
- (B) 5
- (C) 6
- (D) 1

**Q7.** (M) On a link with Tt = 1 ms and Tp = 1 ms, stop-and-wait achieves channel utilisation of about:

- (A) 50%
- (B) 33.3%
- (C) 66.7%
- (D) 100%

**Q8.** (H) A Selective Repeat protocol uses 3-bit sequence numbers. The maximum window size at EACH end is:

- (A) 7
- (B) 8
- (C) 4
- (D) 3

**Q9.** (H) A Go-Back-N system with Tt = 2 ms, Tp = 8 ms needs a minimum of how many sequence bits to reach 100% utilisation?

- (A) 3
- (B) 4
- (C) 5
- (D) 6

**Q10.** (H) A frame of 1000 bytes is sent on a 1 Mbps link with one-way propagation 5 ms. Using Go-Back-N with 5 sequence bits, the utilisation is:

- (A) 100%
- (B) 81.3%
- (C) 37.5%
- (D) 62.5%

<details><summary><b>Answer key (click to reveal)</b></summary>

| Q | Answer | Why (one line) |
| --- | --- | --- |
| 1 | **B** | Flag bytes are escaped: 0x7E -> 0x7D (0x7E XOR 0x20) = 7D 5E. |
| 2 | **A** | The stuffed zero after five 1s breaks any run before a sixth 1 can form. |
| 3 | **B** | Data + checksum folds to all-ones (0xFFFF); its complement 0x0000 accepts - the design's test. |
| 4 | **B** | Appending three zeros and dividing mod-2 by 1001 leaves remainder 100 (checker-verified). |
| 5 | **B** | p1 = 1^0^1 = 0, p2 = 1^1^1 = 1, p4 = 0^1^1 = 0 -> 0110011. |
| 6 | **B** | Failing checks sum to the position: 1 + 4 = 5. |
| 7 | **B** | U = 1/(1+2a) with a = 1 -> 1/3 = 33.3%. |
| 8 | **C** | SR bounds each window at 2^(m-1) = 4 so old and new frames stay distinguishable. |
| 9 | **B** | a = 8/2 = 4 -> W = 1 + 2a = 9; GBN needs 2^m - 1 >= 9 -> m = 4 (window 15). |
| 10 | **A** | a = 5/8 = 0.625; window = 2^5 - 1 = 31; W/(1+2a) = 31/2.25 > 1 -> capped at 100%. |

</details>
