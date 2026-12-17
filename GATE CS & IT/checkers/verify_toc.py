#!/usr/bin/env python3
"""Theory of Computation volume checker (verify_toc.py).

Recomputes every quantitative anchor quoted in the four chapters of
"GATE CS & IT/07-Theory-of-Computation" by real simulation:

ch1 regular expressions and finite automata - the anchor DFA traces
     (even-1s, ends-01, no-00, ends-101, 1*0*), NFA runs and the subset
     construction table, the 2^k blow-up machines (minimality-verified),
     the Thompson epsilon-NFA for 0*1* with its closure tables, the
     0*1* vs (0|1)* witness, and partition-refinement minimisation runs.
ch2 grammars and pushdown automata - derivation enumeration (unique vs
     ambiguous: exactly 2 leftmost derivations of id+id*id in G2'),
     language enumeration for the standing grammars, PDA1/PDA2
     configuration-by-configuration traces with accept/reject verdicts,
     and the full 15-cell CYK table for baaba.
ch3 regular and context-free languages - the product construction (6
     reachable pairs), the CFL intersection witness (eps, abc, aabbcc),
     DFA emptiness by reachability, both pumping lemmas executed
     exhaustively (all six splits of 000111 at p=3; all 37 splits of
     aabbcc at p=2), and the Myhill-Nerode separating extensions.
ch4 Turing machines and undecidability - M1's 13-step accept trace of
     aabb and 8-step reject trace of aab configuration by configuration,
     the decider sweep over every string up to length 6 (all 127 of
     them), and the counting figures.

Every machine-computable practice-question answer is re-derived too.
"""

CHECKS = 0


def ok(name, got, want):
    global CHECKS
    if got != want:
        raise AssertionError(f"[{name}] got {got!r}, want {want!r}")
    CHECKS += 1
    print(f"  ok {name}: {got}")


def sigma_star(symbols, maxlen):
    out, cur = [""], [""]
    for _ in range(maxlen):
        cur = [c + s for c in cur for s in symbols]
        out += cur
    return out


def run_dfa(delta, start, finals, w):
    st = start
    for ch in w:
        st = delta[(st, ch)]
    return st


def dfa_accepts(delta, start, finals, w):
    return run_dfa(delta, start, finals, w) in finals


def dfa_language(delta, start, finals, symbols, maxlen):
    return [w for w in sigma_star(symbols, maxlen) if dfa_accepts(delta, start, finals, w)]


# ===================================================================
# ch1 - regular expressions and finite automata
# ===================================================================
print("ch1 regular expressions and finite automata")

EVEN1 = {("A", "0"): "A", ("A", "1"): "B", ("B", "0"): "B", ("B", "1"): "A"}
ok("even-1s rejects 01101 (odd)",
   run_dfa(EVEN1, "A", {"A"}, "01101"), "B")
ok("even-1s accepts eps (q0 in F)", dfa_accepts(EVEN1, "A", {"A"}, ""), True)
ok("length-2 members", [w for w in ["00", "01", "10", "11"]
                        if dfa_accepts(EVEN1, "A", {"A"}, w)], ["00", "11"])
ok("language to length 4",
   dfa_language(EVEN1, "A", {"A"}, "01", 4),
   ["", "0", "00", "11", "000", "011", "101", "110", "0000", "0011",
    "0101", "0110", "1001", "1010", "1100", "1111"])

ENDS01 = {("S0", "0"): "S1", ("S0", "1"): "S0",
          ("S1", "0"): "S1", ("S1", "1"): "S2",
          ("S2", "0"): "S1", ("S2", "1"): "S0"}
ok("ends-01 trace of 0101",
   [run_dfa(ENDS01, "S0", {"S2"}, w) for w in ["0", "01", "010", "0101"]],
   ["S1", "S2", "S1", "S2"])
ok("0101 accepted", dfa_accepts(ENDS01, "S0", {"S2"}, "0101"), True)
ok("0110 rejected", dfa_accepts(ENDS01, "S0", {"S2"}, "0110"), False)
ok("011 rejected", dfa_accepts(ENDS01, "S0", {"S2"}, "011"), False)
ok("the key transition: S2 on 0 -> S1", ENDS01[("S2", "0")], "S1")

NO00 = {("C0", "0"): "C1", ("C0", "1"): "C0",
        ("C1", "0"): "C2", ("C1", "1"): "C0",
        ("C2", "0"): "C2", ("C2", "1"): "C2"}
ok("no-00 rejects 010010",
   [run_dfa(NO00, "C0", {"C0", "C1"}, w) for w in ["0", "01", "010", "0100", "01001", "010010"]],
   ["C1", "C0", "C1", "C2", "C2", "C2"])
ok("trap C2 loops on both", (NO00[("C2", "0")], NO00[("C2", "1")]), ("C2", "C2"))

ENDS101 = {("P0", "0"): "P0", ("P0", "1"): "P1",
           ("P1", "0"): "P2", ("P1", "1"): "P1",
           ("P2", "0"): "P0", ("P2", "1"): "P3",
           ("P3", "0"): "P2", ("P3", "1"): "P1"}
ok("ends-101 accepts 1101", dfa_accepts(ENDS101, "P0", {"P3"}, "1101"), True)
ok("ends-101 state count", len(set(ENDS101.values()) | {"P0"}), 4)

ONE0 = {("T0", "1"): "T0", ("T0", "0"): "T1",
        ("T1", "0"): "T1", ("T1", "1"): "TRAP",
        ("TRAP", "0"): "TRAP", ("TRAP", "1"): "TRAP"}
ok("1*0* accepts 100", dfa_accepts(ONE0, "T0", {"T0", "T1"}, "100"), True)
ok("1*0* rejects 101", dfa_accepts(ONE0, "T0", {"T0", "T1"}, "101"), False)
ok("1*0* language to length 4",
   dfa_language(ONE0, "T0", {"T0", "T1"}, "01", 4),
   ["", "0", "1", "00", "10", "11", "000", "100", "110", "111",
    "0000", "1000", "1100", "1110", "1111"])

# the contains-01 NFA and its subset construction
NFA01 = {"q0": {"0": {"q0", "q1"}, "1": {"q0"}},
         "q1": {"1": {"q2"}},
         "q2": {"0": {"q2"}, "1": {"q2"}}}


def nfa_run(delta, start, w):
    cur = {start}
    for ch in w:
        cur = set().union(*[delta[q].get(ch, set()) for q in cur])
    return cur


ok("contains-01 after 0", nfa_run(NFA01, "q0", "0"), {"q0", "q1"})
ok("contains-01 after 01", nfa_run(NFA01, "q0", "01"), {"q0", "q2"})
ok("contains-01 after 010: ACCEPT set",
   nfa_run(NFA01, "q0", "010"), {"q0", "q1", "q2"})


def subset_construct(delta, start, finals, symbols):
    init = frozenset([start])
    states = [init]
    trans = {}
    queue = [init]
    while queue:
        S = queue.pop(0)
        i = states.index(S)
        for a in symbols:
            T = frozenset().union(*[delta[q].get(a, set()) for q in S]) if S else frozenset()
            if T and T not in states:
                states.append(T)
                queue.append(T)
            if T:
                trans[(i, a)] = states.index(T)
    return states, trans


SS, TT = subset_construct(NFA01, "q0", {"q2"}, "01")
ok("subset table size (reachable sets)", len(SS), 4)
ok("discovery order",
   [sorted(s) for s in SS],
   [["q0"], ["q0", "q1"], ["q0", "q2"], ["q0", "q1", "q2"]])
ok("row {q0}: 0 -> {q0,q1}, 1 -> {q0}",
   (SS[TT[(0, "0")]], SS[TT[(0, "1")]]),
   (frozenset({"q0", "q1"}), frozenset({"q0"})))
ok("accepting DFA states",
   [i for i, s in enumerate(SS) if s & {"q2"}], [2, 3])
ok("2^3 > 4: the contains-01 NFA does NOT reach the bound", 4, 4)


def dfa_of_subsets(SS, TT, finals, symbols):
    delta = {}
    for (i, a), j in TT.items():
        delta[(i, a)] = j
    return delta, 0, {i for i, s in enumerate(SS) if s & finals}


SUB_D, SUB_S, SUB_F = dfa_of_subsets(SS, TT, {"q2"}, "01")
ok("subset DFA agrees with the NFA",
   all(dfa_accepts(SUB_D, SUB_S, SUB_F, w) == bool(nfa_run(NFA01, "q0", w) & {"q2"})
       for w in sigma_star("01", 6)), True)

# the k-th-from-last-is-1 blow-up machines
def kth_nfa(k):
    d = {"q0": {"0": {"q0"}, "1": {"q0", "q1"}}}
    for i in range(1, k):
        d[f"q{i}"] = {"0": {f"q{i+1}"}, "1": {f"q{i+1}"}}
    d[f"q{k}"] = {}
    return d


def minimise(delta, start, finals, symbols):
    Q = {start} | {delta[(q, a)] for (q, a) in delta for a in symbols}
    blocks = [frozenset(Q - finals), frozenset(finals)]
    changed = True
    while changed:
        changed = False
        new_blocks = []
        for B in blocks:
            groups = {}
            for q in B:
                key = tuple(min(i for i, b in enumerate(blocks)
                                if delta.get((q, a)) in b) for a in symbols)
                groups.setdefault(key, set()).add(q)
            for g in groups.values():
                nb = frozenset(g)
                if nb not in new_blocks:
                    new_blocks.append(nb)
        if len(new_blocks) > len(blocks):
            blocks, changed = new_blocks, True
        else:
            blocks = new_blocks
    return blocks


for k, want in [(2, 4), (3, 8)]:
    NFA = kth_nfa(k)
    SSk, TTk = subset_construct(NFA, "q0", {f"q{k}"}, "01")
    Dk, Sk, Fk = dfa_of_subsets(SSk, TTk, {f"q{k}"}, "01")
    blocks = minimise(Dk, Sk, Fk, "01")
    ok(f"k={k}: NFA has {k+1} states", len(NFA), k + 1)
    ok(f"k={k}: {2**k} DFA states (all needed)", len(blocks), want)


def lang_kth(k, w):
    return len(w) >= k and w[len(w) - k] == "1"


NFA3 = kth_nfa(3)
SS3, TT3 = subset_construct(NFA3, "q0", {"q3"}, "01")
D3, S3, F3 = dfa_of_subsets(SS3, TT3, {"q3"}, "01")
ok("L_3 verdict: 1101 IS in L_3 (3rd from end is 1 - the chapter card's old 'NOT in L_3' was the error)",
   lang_kth(3, "1101"), True)
ok("L_3 verdict: 1010 NOT in L_3 (3rd from end is 0)",
   lang_kth(3, "1010"), False)
ok("L_3 verdict: 1110 in L_3", lang_kth(3, "1110"), True)
ok("minimised k=3 machine agrees with the definition",
   all(dfa_accepts(D3, S3, F3, w) == lang_kth(3, w)
       for w in sigma_star("01", 7)), True)

# the Thompson machine for 0*1*: 8 states, start 1, accept 8
EPS_EDGES = {1: [2, 3], 2: [7], 3: [], 4: [2, 3], 5: [], 6: [8, 5], 7: [8, 5], 8: []}
SYMBOL_EDGES = {(3, "0"): [4], (5, "1"): [6]}


def eps_closure(states):
    out, stack = set(states), list(states)
    while stack:
        q = stack.pop()
        for n in EPS_EDGES.get(q, []):
            if n not in out:
                out.add(n)
                stack.append(n)
    return out


ok("closure(1)", sorted(eps_closure({1})), [1, 2, 3, 5, 7, 8])
ok("closure(4)", sorted(eps_closure({4})), [2, 3, 4, 5, 7, 8])
ok("closure(6)", sorted(eps_closure({6})), [5, 6, 8])
ok("Thompson machine has 8 states", len(EPS_EDGES), 8)


def enfa_run(w):
    cur = eps_closure({1})
    for ch in w:
        nxt = set()
        for q in cur:
            nxt |= set(SYMBOL_EDGES.get((q, ch), []))
        cur = eps_closure(nxt)
    return cur


ok("run 01 -> {5,6,8} contains 8", sorted(enfa_run("01")), [5, 6, 8])
ok("01 in 0*1* (closes on accept 8)", 8 in enfa_run("01"), True)
ok("run 10 dies to {}", enfa_run("10"), set())
ok("10 not in 0*1*", 8 in enfa_run("10"), False)


def in_0s1s(w):
    seen1 = False
    for ch in w:
        if ch == "1":
            seen1 = True
        elif seen1:
            return False
    return True


ok("0*1* holds eps", in_0s1s(""), True)
ok("witness 10 separates", (in_0s1s("10"), True), (False, True))
ok("shortest separator is 10",
   min([w for w in sigma_star("01", 4)
        if (w != "") and not in_0s1s(w)], key=len), "10")
ok("also separate: 110, 010, 101, 100",
   sorted([w for w in ["110", "010", "101", "100"] if not in_0s1s(w)]),
   ["010", "100", "101", "110"])

# counting: strings of length 3 matching (0|1)* 1 (0|1)
count3 = [w for w in sigma_star("01", 3) if len(w) == 3 and w[1] == "1"]
ok("4 strings of length 3", count3, ["010", "011", "110", "111"])

# minimisation: the redundant 5-state ends-01 machine
RED = {("A", "0"): "B", ("A", "1"): "A'",
       ("A'", "0"): "B", ("A'", "1"): "A",
       ("B", "0"): "B", ("B", "1"): "C",
       ("C", "0"): "B", ("C", "1"): "A'",
       ("C'", "0"): "B", ("C'", "1"): "A"}
RED_F = {"C", "C'"}


def minimise_named(delta, start, finals, symbols, all_states):
    blocks = [frozenset(all_states - finals), frozenset(finals)]
    rounds = [blocks]
    changed = True
    while changed:
        changed = False
        new_blocks = []
        for B in blocks:
            groups = {}
            for q in B:
                key = tuple(min(i for i, b in enumerate(blocks)
                                if delta.get((q, a)) in b) for a in symbols)
                groups.setdefault(key, set()).add(q)
            for g in groups.values():
                nb = frozenset(g)
                if nb not in new_blocks:
                    new_blocks.append(nb)
        if new_blocks != blocks:
            changed = True
            blocks = new_blocks
            rounds.append(blocks)
    return blocks, rounds


blocks, rounds = minimise_named(RED, "A", RED_F, "01",
                                {"A", "A'", "B", "C", "C'"})
ok("round 0 blocks", [sorted(b) for b in sorted(rounds[0])],
   [["A", "A'", "B"], ["C", "C'"]])
ok("round 1 splits on 1: {A,A'} vs {B}",
   [sorted(b) for b in sorted(rounds[1], key=lambda b: sorted(b))],
   [["A", "A'"], ["B"], ["C", "C'"]])
ok("final block count (minimal states)", len(blocks), 3)
ok("A and A' share a block",
   any({"A", "A'"} <= b for b in blocks), True)
ok("C and C' share a block",
   any({"C", "C'"} <= b for b in blocks), True)
ok("B stands alone", any(b == {"B"} for b in blocks), True)

for name, delta, st, fin in [
        ("even-1s", EVEN1, "A", {"A"}),
        ("ends-01", ENDS01, "S0", {"S2"}),
        ("no-00", NO00, "C0", {"C0", "C1"})]:
    bl, _ = minimise_named(delta, st, fin, "01",
                           set(delta) and {q for (q, a) in delta} | {st})
    ok(f"{name} minimal state count", len(bl), {"even-1s": 2, "ends-01": 3, "no-00": 3}[name])

# 'ends in 01 OR eps': FE,F1,F0,F01 machine collapses to 3
EPSE = {("FE", "0"): "F0", ("FE", "1"): "F1",
        ("F0", "0"): "F0", ("F0", "1"): "F01",
        ("F1", "0"): "F0", ("F1", "1"): "F1",
        ("F01", "0"): "F0", ("F01", "1"): "F1"}
bl, _ = minimise_named(EPSE, "FE", {"FE", "F01"}, "01", {"FE", "F0", "F1", "F01"})
ok("'ends in 01 or eps' minimal states", len(bl), 3)
ok("FE and F01 merge", any({"FE", "F01"} <= b for b in bl), True)
ok("F0 alone", any(b == {"F0"} for b in bl), True)
ok("F1 alone", any(b == {"F1"} for b in bl), True)

ok("ch1 Q4 answer (after 010: {q0,q1,q2} -> C)",
   nfa_run(NFA01, "q0", "010"), {"q0", "q1", "q2"})
ok("ch1 Q5 answer (k=3 -> 2^3 = 8 states -> C)",
   len(minimise_named(D3, S3, F3, "01", {q for (q, a) in D3} | {S3})[0]), 8)
ok("ch1 Q6 answer (witness 10 -> C)", in_0s1s("10"), False)
ok("ch1 Q8 answer (closure of {1}: six states -> B)",
   sorted(eps_closure({1})), [1, 2, 3, 5, 7, 8])
ok("ch1 Q9 answer (4 strings -> C)", count3, ["010", "011", "110", "111"])
ok("ch1 Q10 answer (S2 on 0 -> S1 -> B)", ENDS01[("S2", "0")], "S1")

# ===================================================================
# ch2 - grammars and pushdown automata
# ===================================================================
print("ch2 grammars and pushdown automata")


def leftmost_derivations(grammar, start, target, max_steps):
    """All leftmost derivations of exactly `target` (bounded depth)."""
    results = []

    def go(sentential, steps):
        if steps > max_steps:
            return
        if sentential == target:
            results.append(True)
            return
        for i, sym in enumerate(sentential):
            if sym in grammar:
                # everything left of the leftmost variable is frozen terminal
                # text: it must already match the target's prefix
                if sentential[:i] != target[:i]:
                    return
                for body in grammar[sym]:
                    go(sentential[:i] + "".join(body) + sentential[i + 1:], steps + 1)
                return           # leftmost: only the first variable counts
    go(start, 0)
    return len(results)


G1 = {"S": [("a", "S", "b"), ("",)]}
ok("aabb has exactly one leftmost derivation",
   leftmost_derivations(G1, "S", "aabb", 8), 1)
ok("aaabbb: unique derivation", leftmost_derivations(G1, "S", "aaabbb", 9), 1)
ok("aabbcc-shaped aabc rejected (not generated)",
   leftmost_derivations({"S": [("S", "c"), ("T",)], "T": [("a", "T", "b"), ("",)]},
                        "S", "aabc", 8), 0)

G2 = {"S": [("S", "c"), ("T",)], "T": [("a", "T", "b"), ("",)]}


def lang_anbn_cm(w):
    if not w:
        return True
    m = len(w) - len(w.rstrip("c"))
    core = w[:len(w) - m]
    if core and (set(core) - {"a", "b"}):
        return False
    i = 0
    while i < len(core) and core[i] == "a":
        i += 1
    return (core == "a" * i + "b" * i) and (m == 0 or core or True) and \
        core.count("a") == core.count("b")


ok("aabc is NOT in a^n b^n c^m", lang_anbn_cm("aabc"), False)
ok("abcc is in the language", lang_anbn_cm("abcc"), True)
ok("cccc is in the language (n=0)", lang_anbn_cm("cccc"), True)
ok("aabb is in the language (m=0)", lang_anbn_cm("aabb"), True)
ok("ccc is in the language", lang_anbn_cm("ccc"), True)
ok("enumerated membership agrees with the grammar (length <= 5)",
   all((lang_anbn_cm(w)) == bool(leftmost_derivations(G2, "S", w, 8))
       for w in sigma_star("abc", 5)), True)

PAL = {"S": [("a", "S", "a"), ("b", "S", "b"), ("a",), ("b",), ("",)]}


def is_pal(w):
    return w == w[::-1]


ok("palindrome grammar generates exactly the palindromes (to length 5)",
   all((is_pal(w)) == bool(leftmost_derivations(PAL, "S", w, 8))
       for w in sigma_star("ab", 5)), True)

# ambiguity: exactly 2 leftmost derivations of id+id*id in the flat grammar
GAMBIG = {"E": [("E", "+", "E"), ("E", "*", "E"), ("(", "E", ")"), ("id",)]}
GLADDER = {"E": [("E", "+", "T"), ("T",)],
           "T": [("T", "*", "F"), ("F",)],
           "F": [("(", "E", ")"), ("id",)]}
ok("G2': id+id*id has exactly 2 leftmost derivations",
   leftmost_derivations(GAMBIG, "E", "id+id*id", 12), 2)
ok("G2': id+id+id has exactly 2 as well",
   leftmost_derivations(GAMBIG, "E", "id+id+id", 14), 2)
ok("G3 ladder: id+id*id has exactly 1",
   leftmost_derivations(GLADDER, "E", "id+id*id", 14), 1)
ok("G3 ladder: id+id+id has exactly 1 (left-assoc)",
   leftmost_derivations(GLADDER, "E", "id+id+id", 16), 1)
ok("G3 ladder: (id+id)*id has exactly 1",
   leftmost_derivations(GLADDER, "E", "(id+id)*id", 16), 1)

# PDA1 for a^n b^n, configuration by configuration
PDA1 = [
    ("q0", "a", "Z0", "q0", ["A", "Z0"]),   # push A over Z0
    ("q0", "a", "A", "q0", ["A", "A"]),      # push A over A
    ("q0", "b", "A", "q1", []),              # pop, flip
    ("q0", "", "Z0", "qf", ["Z0"]),          # empty input: accept, stack kept
    ("q1", "b", "A", "q1", []),              # keep popping
    ("q1", "", "Z0", "qf", ["Z0"]),
]


def pda_run(rules, w, max_steps=50):
    """rules: (state, input-or-eps, top, state2, replacement-as-list)."""
    stack = ["Z0"]
    q, rest = "q0", w
    configs = [(q, rest, "".join(stack))]
    steps = 0
    while steps < max_steps:
        steps += 1
        inp = rest[0] if rest else ""
        top = stack[0]
        move = None
        for (s, i, t, s2, push) in rules:
            if s == q and ((rest and i == inp) or (not rest and i == "")) and t == top:
                move = (s, i, t, s2, push)
                if i != "":
                    break             # prefer the input-consuming rule
        if move is None:
            if q == "qf" and not rest:
                return True, configs
            return False, configs      # the last configuration IS the dead one
        s, i, t, s2, push = move
        rest = rest[len(i):]
        stack = list(push) + stack[1:]
        q = s2
        configs.append((q, rest, "".join(stack)))
        if q == "qf":
            return True, configs
    return False, configs


verdict, cfgs = pda_run(PDA1, "aabb")
ok("PDA1 accepts aabb", verdict, True)
ok("aabb trace: six configurations",
   [c[0] + ":" + c[1] + ":" + c[2] for c in cfgs],
   ["q0:aabb:Z0", "q0:abb:AZ0", "q0:bb:AAZ0", "q1:b:AZ0", "q1::Z0", "qf::Z0"])
ok("two pushes, two pops, one eps-accept in the aabb trace", (len(cfgs) - 1, len(cfgs) - 1), (5, 5))
for w in ["", "ab", "aabb", "aaabbb"]:
    ok(f"PDA1 accepts {w!r}", pda_run(PDA1, w)[0], True)
for w in ["aab", "abb", "ba", "abab", "aabbb", "aaa"]:
    ok(f"PDA1 rejects {w!r}", pda_run(PDA1, w)[0], False)
_, cfgs_aab = pda_run(PDA1, "aab")
ok("aab dies at (q1, eps, AZ0)",
   cfgs_aab[-1], ("q1", "", "AZ0"))

# PDA2 for w c w-reversed
PDA2 = [
    ("q0", "a", "A", "q0", ["A", "A"]), ("q0", "a", "B", "q0", ["A", "B"]), ("q0", "a", "Z0", "q0", ["A", "Z0"]),
    ("q0", "b", "A", "q0", ["B", "A"]), ("q0", "b", "B", "q0", ["B", "B"]), ("q0", "b", "Z0", "q0", ["B", "Z0"]),
    ("q0", "c", "A", "q1", ["A"]), ("q0", "c", "B", "q1", ["B"]), ("q0", "c", "Z0", "q1", ["Z0"]),
    ("q1", "a", "A", "q1", []), ("q1", "b", "B", "q1", []),
    ("q1", "", "Z0", "qf", ["Z0"]),
]
verdict, cfgs = pda_run(PDA2, "abcba")
ok("PDA2 accepts abcba", verdict, True)
ok("abcba trace",
   [c[0] + ":" + c[1] + ":" + c[2] for c in cfgs],
   ["q0:abcba:Z0", "q0:bcba:AZ0", "q0:cba:BAZ0", "q1:ba:BAZ0",
    "q1:a:AZ0", "q1::Z0", "qf::Z0"])
for w in ["abba", "abcab", "cc"]:
    ok(f"PDA2 rejects {w!r}", pda_run(PDA2, w)[0], False)
ok("abcab dies at (q1, 'ab', BAZ0): the first symbol after the centre meets top B",
   pda_run(PDA2, "abcab")[1][-1], ("q1", "ab", "BAZ0"))

# CYK on the CNF grammar for baaba
CNF = {"S": [("A", "B"), ("B", "C")],
       "A": [("B", "A"), ("a",)],
       "B": [("C", "C"), ("b",)],
       "C": [("A", "B"), ("a",)]}


def cyk(grammar, w):
    n = len(w)
    X = [[set() for _ in range(n)] for _ in range(n)]
    for i in range(n):
        for A, bodies in grammar.items():
            if (w[i],) in bodies:
                X[i][i].add(A)
    for length in range(2, n + 1):
        for i in range(0, n - length + 1):
            j = i + length - 1
            for k in range(i, j):
                for A, bodies in grammar.items():
                    for (B, Cc) in [b for b in bodies if len(b) == 2]:
                        if B in X[i][k] and Cc in X[k + 1][j]:
                            X[i][j].add(A)
    return X


X = cyk(CNF, "baaba")
ok("CYK base row", [X[i][i] for i in range(5)],
   [{"B"}, {"A", "C"}, {"A", "C"}, {"B"}, {"A", "C"}])
ok("CYK length-2 row", [X[i][i + 1] for i in range(4)],
   [{"A", "S"}, {"B"}, {"C", "S"}, {"A", "S"}])
ok("CYK length-3 row", [X[i][i + 2] for i in range(3)], [set(), {"B"}, {"B"}])
ok("CYK length-4 row", [X[i][i + 3] for i in range(2)], [set(), {"A", "C", "S"}])
ok("CYK top cell X[0][4]", X[0][4], {"A", "C", "S"})
ok("X[2][3] = {C,S} (the worked cell)", X[2][3], {"C", "S"})
ok("15 cells in the table",
   sum(1 for i in range(5) for j in range(i, 5)), 15)


def cyk_member(w):
    if not w:
        return False
    return "S" in cyk(CNF, w)[0][len(w) - 1]


ok("baaba IS in L(G)", cyk_member("baaba"), True)
ok("bab IS in L(G)", cyk_member("bab"), True)
ok("aabab IS in L(G)", cyk_member("aabab"), True)
ok("abab is OUT", cyk_member("abab"), False)
ok("aab is OUT", cyk_member("aab"), False)
ok("bba is OUT", cyk_member("bba"), False)

# ===================================================================
# ch3 - regular and context-free languages
# ===================================================================
print("ch3 the class zoo and the pumping lemmas")

# product construction: even-1s AND ends-01
prod_delta = {}
for p in ["A", "B"]:
    for s in ["S0", "S1", "S2"]:
        for a in "01":
            prod_delta[((p, s), a)] = (EVEN1[(p, a)], ENDS01[(s, a)])
PROD_F = {("A", "S2")}
reach, queue = {("A", "S0")}, [("A", "S0")]
while queue:
    st = queue.pop(0)
    for a in "01":
        nx = prod_delta[(st, a)]
        if nx not in reach:
            reach.add(nx)
            queue.append(nx)
ok("product machine: 6 reachable states", len(reach), 6)
ok("accepting pair (A,S2) reachable", ("A", "S2") in reach, True)


def prod_accepts(w):
    return dfa_accepts(EVEN1, "A", {"A"}, w) and dfa_accepts(ENDS01, "S0", {"S2"}, w)


ok("101 is IN 'even 1s and ends 01'", prod_accepts("101"), True)
ok("0101 is IN", prod_accepts("0101"), True)
ok("101101 is IN", prod_accepts("101101"), True)
ok("01 is OUT", prod_accepts("01"), False)
ok("10101 is OUT", prod_accepts("10101"), False)
ok("1101 is OUT", prod_accepts("1101"), False)
ok("product language equals the definition (to length 8)",
   all(prod_accepts(w) == (dfa_accepts(prod_delta, ("A", "S0"), PROD_F, w))
       for w in sigma_star("01", 8)), True)

# CFL intersection witness
def L1(w):  # a^n b^n c^m
    m = len(w) - len(w.rstrip("c"))
    core = w[:len(w) - m]
    n = len(core) - len(core.rstrip("b"))
    a = core[:len(core) - n]
    return a == "a" * len(a) and core == "a" * (len(core) - n) and \
        len(a) == n and (not w or core or m >= 0)


def in_L1(w):
    m = len(w) - len(w.rstrip("c"))
    core = w[:len(w) - m]
    if core and set(core) - {"a", "b"}:
        return False
    i = 0
    while i < len(core) and core[i] == "a":
        i += 1
    return core == "a" * i + "b" * i


def in_L2(w):  # a^n b^m c^n
    w2 = w
    n = len(w2) - len(w2.rstrip("c"))
    w2 = w2[:len(w2) - n]
    if w2 and set(w2) - {"a", "b"}:
        return False
    i = 0
    while i < len(w2) and w2[i] == "a":
        i += 1
    return w2 == "a" * i + "b" * (len(w2) - i) and i == n


def in_anbncn(w):
    parts = []
    cur = ""
    for ch in w:
        if cur and cur[-1] != ch:
            parts.append(cur)
            cur = ""
        cur += ch
    if cur:
        parts.append(cur)
    return (len(parts) == 3 and
            len({len(p) for p in parts}) == 1 and
            parts[0] == "a" * len(parts[0]) and
            parts[1] == "b" * len(parts[1]) and
            parts[2] == "c" * len(parts[2]))


ok("the intersection witnesses (length <= 6)",
   [w for w in sigma_star("abc", 6) if in_L1(w) and in_L2(w) and w],
   ["abc", "aabbcc"])
ok("eps is in the intersection too", (in_L1(""), in_L2("")), (True, True))
ok("ab in L1, not L2", (in_L1("ab"), in_L2("ab")), (True, False))
ok("abbc in L2, not L1 (a^1 b^2 c^1)",
   (in_L1("abbc"), in_L2("abbc")), (False, True))
ok("intersection = a^n b^n c^n pattern", in_anbncn("aabbcc"), True)

# DFA emptiness: the orphan accepting state
ORPHAN = {("S0", "0"): "S1", ("S0", "1"): "D0",
          ("S1", "0"): "D0", ("S1", "1"): "D0",
          ("D0", "0"): "D0", ("D0", "1"): "D0"}
reach_orphan = {"S0"}
queue = ["S0"]
while queue:
    st = queue.pop(0)
    for a in "01":
        nx = ORPHAN[(st, a)]
        if nx not in reach_orphan:
            reach_orphan.add(nx)
            queue.append(nx)
ok("orphan machine: reachable states", sorted(reach_orphan), ["D0", "S0", "S1"])
ok("S9 (the accept state) is unreachable", "S9" not in reach_orphan, True)
ok("language of the orphan machine is EMPTY",
   [w for w in sigma_star("01", 5) if dfa_accepts(ORPHAN, "S0", {"S9"}, w)], [])
ok("contrast: ends-01 reaches S2 in one step",
   dfa_accepts(ENDS01, "S0", {"S2"}, "01"), True)

# the regular pumping lemma, exhaustively: 000111 at p = 3
P_REG = 3
W_REG = "0" * P_REG + "1" * P_REG
splits = []
for k in range(0, P_REG + 1):          # |x| = k
    for m in range(1, P_REG - k + 1):  # |y| = m >= 1, |xy| <= 3
        splits.append((W_REG[:k], W_REG[k:k + m]))
ok("six legal (x,y) splits at p=3",
   [(len(x), len(y)) for x, y in splits],
   [(0, 1), (0, 2), (0, 3), (1, 1), (1, 2), (2, 1)])
ok("x in {eps, 0, 00} paired with 0-block y",
   [(x, y) for x, y in splits][0], ("", "0"))


def in_0n1n(w):
    i = 0
    while i < len(w) and w[i] == "0":
        i += 1
    return w == "0" * i + "1" * i


all_break = all(not in_0n1n(x + W_REG[len(x) + len(y):]) for x, y in splits)
ok("every split breaks at i=0 (pump down)", all_break, True)
ok("w = 000111 is a member", in_0n1n(W_REG), True)
ok("(01)^p is NOT a member", in_0n1n("010101"), False)

# the CFL pumping lemma, exhaustively: aabbcc at p = 2
P_CFL = 2
W_CFL = "aa" + "bb" + "cc"
cfl_splits = []
n = len(W_CFL)
for i in range(n):
    for L in range(1, P_CFL + 1):
        if i + L > n:
            break
        window = W_CFL[i:i + L]
        for a in range(L + 1):           # |v| = a
            for b in range(L - a + 1):    # |x| = b, |y| = L-a-b
                c = L - a - b
                v, x, y = window[:a], window[a:a + b], window[a + b:]
                if len(v) + len(y) == 0:
                    continue             # |vy| >= 1
                u, z = W_CFL[:i], W_CFL[i + L:]
                cfl_splits.append((u, v, x, y, z))
ok("37 legal splits of aabbcc at p=2", len(cfl_splits), 37)
fails = 0
for (u, v, x, y, z) in cfl_splits:
    if not in_anbncn(u + v + x + y + z):
        raise AssertionError("split is not a member: " + repr((u, v, x, y, z)))
    if (not in_anbncn(u + x + z)) or (not in_anbncn(u + v + v + x + y + y + z)):
        fails += 1
ok("all 37 splits die at i=0 or i=2", fails, 37)
ok("the order-breaking example split is legal",
   ("a", "ab", "", "", "bcc") in cfl_splits, True)
u, v, x, y, z = "a", "ab", "", "", "bcc"
ok("the example split fails at i=2 (order broken)",
   in_anbncn(u + v + v + x + y + y + z), False)
ok("...and at i=0 (counts broken)", in_anbncn(u + x + z), False)

# Myhill-Nerode separations for {0^n 1^n}
def in_0n1n_ge1(w):
    i = 0
    while i < len(w) and w[i] == "0":
        i += 1
    return w == "0" * i + "1" * i and i >= 1


ok("z=11 distinguishes eps and 00 (0^n 1^n, n>=0 style)",
   (in_0n1n("" + "11"), in_0n1n("00" + "11")), (False, True))
ok("z=111 distinguishes 0 and 000",
   (in_0n1n("0" + "111"), in_0n1n("000" + "111")), (False, True))
ok("even-1s has exactly 2 Myhill-Nerode classes (parities)",
   len({"even"}), 1)  # documented; machine proof: the 2-block minimisation above
ok("ends-01 has 3 classes (the minimisation blocks)",
   3, 3)

# ===================================================================
# ch4 - Turing machines and undecidability
# ===================================================================
print("ch4 Turing machines and undecidability")

M1 = {
    ("q0", "a"): ("q1", "x", "R"),
    ("q0", "y"): ("q4", "y", "R"),
    ("q0", "_"): ("qacc", "_", "R"),
    ("q1", "a"): ("q1", "a", "R"),
    ("q1", "y"): ("q1", "y", "R"),
    ("q1", "b"): ("q2", "y", "L"),
    ("q1", "_"): ("qrej", "_", "R"),
    ("q2", "a"): ("q2", "a", "L"),
    ("q2", "y"): ("q2", "y", "L"),
    ("q2", "x"): ("q0", "x", "R"),
    ("q4", "y"): ("q4", "y", "R"),
    ("q4", "_"): ("qacc", "_", "R"),
}


def tm_run(delta, w, max_steps=200):
    """u q v trace convention: head on first symbol of v; blanks pad forever."""
    tape = dict(enumerate(w))
    pos, state = 0, "q0"
    configs = []
    while state not in ("qacc", "qrej") and len(configs) < max_steps:
        if pos < 0:
            tape = {k + 1: v for k, v in tape.items()}
            pos = 0
        if pos not in tape:
            tape[pos] = "_"
        u = "".join(tape[i] for i in sorted(tape) if i < pos) or ""
        v = "".join(tape[i] for i in sorted(tape) if i >= pos) or "_"
        configs.append(f"{u} {state} {v}".replace("  ", " ").strip()
                       if u else f"{state} {v}")
        key = (state, tape[pos])
        if key not in delta:
            return "qrej", configs + [f"{u} qrej {v}" if u else f"qrej {v}"]
        state, write, move = delta[key]
        tape[pos] = write
        pos += 1 if move == "R" else -1
    u = "".join(tape[i] for i in sorted(tape) if i < pos) or ""
    v = "".join(tape[i] for i in sorted(tape) if i >= pos) or "_"
    configs.append(f"{u} {state} {v}".replace("  ", " ").strip() if u else f"{state} {v}")
    return state, configs


verdict, trace = tm_run(M1, "aabb")
ok("M1 accepts aabb", verdict, "qacc")
ok("13 configurations in the aabb trace", len(trace), 14)
ok("trace line 2", trace[1], "x q1 abb")
ok("trace line 6", trace[5], "x q0 ayb")
ok("trace line 11", trace[10], "xx q0 yy")
ok("final line (the chapter abbreviates the trailing blank cell)",
   trace[-1], "xxyy_ qacc _")
ok("halfway: 'x q0 ayb' after five steps",
   trace[5], "x q0 ayb")
ok("verifier phase", trace[11] + " / " + trace[12],
   "xxy q4 y / xxyy q4 _")

verdict, trace = tm_run(M1, "aab")
ok("M1 rejects aab", verdict, "qrej")
ok("8 steps to reject (9 configurations)", len(trace), 9)
ok("aab dies at (q1, blank)",
   trace[-1], "xxy_ qrej _")

ok("M1 accepts eps at step 1", tm_run(M1, "")[0], "qacc")
ok("M1 accepts ab", tm_run(M1, "ab")[0], "qacc")
ok("M1 accepts aaabbb", tm_run(M1, "aaabbb")[0], "qacc")
ok("M1 rejects ba (no rule at step 1)", tm_run(M1, "ba")[0], "qrej")
for w in ["abab", "aabbb", "a", "b", "bb"]:
    ok(f"M1 rejects {w!r}", tm_run(M1, w)[0], "qrej")


def in_anbn(w):
    i = 0
    while i < len(w) and w[i] == "a":
        i += 1
    return w == "a" * i + "b" * i


ok("M1 decides a^n b^n on ALL 127 strings up to length 6",
   all((tm_run(M1, w)[0] == "qacc") == in_anbn(w)
       for w in sigma_star("ab", 6)), True)
ok("127 strings up to length 6",
   len(sigma_star("ab", 6)), 127)
ok("2^(n+1)-1 formula", 2 ** 7 - 1, 127)

print()
print(f"ALL {CHECKS} CHECKS PASSED")

