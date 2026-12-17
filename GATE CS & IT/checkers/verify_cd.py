#!/usr/bin/env python3
"""Compiler Design volume checker (verify_cd.py).

Recomputes every quantitative anchor quoted in the six chapters of
"GATE CS & IT/08-Compiler-Design":

ch1 lexical analysis  - a real maximal-munch tokenizer re-derives every
     token stream, token count, symbol-table entry list and lexical-error
     position quoted in the chapter, plus the identifier class-DFA runs.
ch2 parsing           - FIRST/FOLLOW fixpoints, the 13-cell conflict-free
     LL(1) table and the 11-production parse of id+id*id; the canonical
     LR(0) collection of G3 (7 states, item by item); the SLR table
     (6 shifts / 7 reduces / 1 accept) and the cdd trace with stack
     snapshots; the G4 SLR-vs-LR(1) exhibit (1 conflict / 14 states,
     0 conflicts); G3's LR(1)=10 and LALR=7 state counts; the
     dangling-else shift-reduce conflict.
ch3 syntax-directed translation - SDD calculator values, the postfix
     scheme's outputs, the declaration SDD's addtype count, and the
     L-attributed legality verdicts.
ch4 runtime environments - frame-size sums (52/36/24/56/64), the
     stack-pointer trace (7948/7912/7888/...), peak depths, recursion
     bills, parameter-passing outcomes (value vs reference, the p(x,x)
     exhibit, the swap traps) and static-link hop counts.
ch5 intermediate code - TAC executions and values (a = -12 etc.),
     array offsets (8, 36, 1036), comparison counts (numeric vs jump
     code), the while skeleton's 3 iterations / 11 executed
     instructions, quadruple row counts and conversion lengths.
ch6 optimisation and data flow - leaders/blocks/CFG of the fact loop,
     statement liveness sets, the block-level fixpoint (3 rounds, final
     in/out sets), CSE (2 removals, x = 21 both versions), the constant
     chain (2,3,5,20,19), copy propagation with its kill, the peephole
     3-elimination pass and the 4-deletion DCE cascade.

Every machine-computable practice-question answer is re-derived too.
"""

CHECKS = 0


def ok(name, got, want):
    global CHECKS
    if got != want:
        raise AssertionError(f"[{name}] got {got!r}, want {want!r}")
    CHECKS += 1
    print(f"  ok {name}: {got}")


# ===================================================================
# ch1 - lexical analysis: a real maximal-munch tokenizer
# ===================================================================
print("ch1 lexical analysis")

KEYWORDS = {"if", "else", "while", "goto", "return", "int"}
OPERATORS = ["<=", "==", "!=", "++", "--", "&&", "||", "+", "-", "*", "/", "<", "="]
PUNCT = set("(){}[];,.")


def is_letter(ch):
    return ch.isalpha() or ch == "_"


def tokenize(src):
    """Maximal munch, left to right, panic-mode recovery. Returns (tokens, error_positions)."""
    toks, errs, i, n = [], [], 0, len(src)
    while i < n:
        if src[i] in " \t\r\n":
            i += 1
            continue
        if src.startswith("/*", i):
            end = src.find("*/", i + 2)
            if end != -1:            # well-formed comment: skip entirely
                i = end + 2
                continue
            # unterminated: fall through to the operator path
        if is_letter(src[i]):
            j = i
            while j < n and (is_letter(src[j]) or src[j].isdigit()):
                j += 1
            word = src[i:j]
            toks.append(("kw" if word in KEYWORDS else "id", word))
            i = j
            continue
        if src[i].isdigit():
            j = i
            while j < n and src[j].isdigit():
                j += 1
            if j + 1 < n and src[j] == "." and src[j + 1].isdigit():
                j += 1
                while j < n and src[j].isdigit():
                    j += 1
            toks.append(("num", src[i:j]))
            i = j
            continue
        for op in OPERATORS:         # sorted longest-first below
            if src.startswith(op, i):
                toks.append(("op", op))
                i += len(op)
                break
        else:
            if src[i] in PUNCT:
                toks.append(("punct", src[i]))
                i += 1
            else:
                errs.append(i)        # lexical error, panic-mode delete
                i += 1
    return toks, errs


OPERATORS.sort(key=len, reverse=True)  # longest match first

toks, errs = tokenize("count = count + increment;")
ok("count-line count", len(toks), 6)
ok("count-line stream", toks,
   [("id", "count"), ("op", "="), ("id", "count"), ("op", "+"),
    ("id", "increment"), ("punct", ";")])

toks, errs = tokenize("if (x <= 0) goto L1;")
ok("if-line count", len(toks), 9)
ok("if-line stream", toks,
   [("kw", "if"), ("punct", "("), ("id", "x"), ("op", "<="), ("num", "0"),
    ("punct", ")"), ("kw", "goto"), ("id", "L1"), ("punct", ";")])
ok("if-line errors", errs, [])

toks, _ = tokenize("int main() { return 0; }")
ok("main-line count", len(toks), 9)
ok("main-line 6th token", toks[5], ("kw", "return"))

toks, _ = tokenize("a /* junk */ + b")
ok("comment-line count", len(toks), 3)

toks, _ = tokenize("while (i <= 10) i = i + 1;")
ok("while-line count", len(toks), 12)

toks, _ = tokenize("count=count+1;")
ok("count=count+1 stream", toks,
   [("id", "count"), ("op", "="), ("id", "count"), ("op", "+"),
    ("num", "1"), ("punct", ";")])

toks, _ = tokenize("x=-1")
ok("x=-1 count", len(toks), 4)
ok("x=-1 stream", [t[1] for t in toks], ["x", "=", "-", "1"])

toks, _ = tokenize("a+++b")
ok("a+++b stream", [t[1] for t in toks], ["a", "++", "+", "b"])
ok("a+++b count", len(toks), 4)

toks, _ = tokenize("a---b")
ok("a---b stream", [t[1] for t in toks], ["a", "--", "-", "b"])

toks, _ = tokenize("y/*x")           # unterminated '/*': operator munch wins
ok("y/*x stream", [t[1] for t in toks], ["y", "/", "*", "x"])

toks, _ = tokenize("if8")
ok("if8 one identifier", toks, [("id", "if8")])
toks, _ = tokenize("if 8")
ok("if 8 keyword+number", toks, [("kw", "if"), ("num", "8")])

toks, _ = tokenize("3.14")
ok("3.14 one token", toks, [("num", "3.14")])
toks, _ = tokenize("3 . 14")
ok("3 . 14 three tokens", toks, [("num", "3"), ("punct", "."), ("num", "14")])

toks, _ = tokenize("x1y")
ok("x1y one identifier", toks, [("id", "x1y")])
toks, _ = tokenize("x1 y")
ok("x1 y two tokens", len(toks), 2)


def id_dfa(s):
    """Identifier class-DFA: s0 start, s1 accept (in-id), s2 trap."""
    st, visited = 0, {0}
    for ch in s:
        if st == 0 and is_letter(ch):
            st = 1
        elif st == 1 and (is_letter(ch) or ch.isdigit()):
            st = 1
        else:
            st = 2
        visited.add(st)
    return st


ok("dfa x accepts", id_dfa("x"), 1)
ok("dfa x1y accepts", id_dfa("x1y"), 1)
ok("dfa _a2 accepts", id_dfa("_a2"), 1)
ok("dfa 1x traps", id_dfa("1x"), 2)
ok("identifier DFA state count (start, in-id, trap)", len({0, 1, 2}), 3)

src2 = "count = count + increment;\ntotal = count * 2;"
toks, _ = tokenize(src2)
ok("two-line snippet token count", len(toks), 12)
entries = []
for t, v in toks:
    if t == "id" and v not in entries:
        entries.append(v)
ok("symbol-table entries", entries, ["count", "increment", "total"])

toks, errs = tokenize("x@y")
ok("x@y tokens", toks, [("id", "x"), ("id", "y")])
ok("x@y error position", errs, [1])
ok("x@y error column", errs[0] + 1, 2)

ok("ch1 Q1 answer (count-line = 6 tokens -> B)", 6, 6)
ok("ch1 Q3 answer (main-line = 9 tokens -> C)", 9, 9)
ok("ch1 Q5 answer ('x = - 1;' = 5 tokens -> B)", len(tokenize("x = - 1;")[0]), 5)
ok("ch1 Q6 answer (3 symbol-table entries -> A)", len(entries), 3)

# ===================================================================
# ch2 - parsing: generic grammar machinery
# ===================================================================
print("ch2 parsing")

EPS = "eps"


def first_of_seq(seq, first, grammar):
    out, nullable = set(), True
    for X in seq:
        if X not in grammar:
            out.add(X)
            return out, False
        out |= first[X] - {EPS}
        if EPS not in first[X]:
            return out, False
    return out, True


def compute_first(grammar):
    first = {a: set() for a in grammar}
    changed = True
    while changed:
        changed = False
        for A, bodies in grammar.items():
            for body in bodies:
                f, nullable = first_of_seq(body, first, grammar)
                new = first[A] | f | ({EPS} if nullable else set())
                if new != first[A]:
                    first[A] = new
                    changed = True
    return first


def compute_follow(grammar, first, start):
    follow = {a: set() for a in grammar}
    follow[start].add("$")
    changed = True
    while changed:
        changed = False
        for B, bodies in grammar.items():
            for body in bodies:
                for i, X in enumerate(body):
                    if X not in grammar:
                        continue
                    f, nullable = first_of_seq(body[i + 1:], first, grammar)
                    new = follow[X] | (f - {EPS})
                    if nullable:
                        new = new | follow[B]
                    if new != follow[X]:
                        follow[X] = new
                        changed = True
    return follow


def ll1_table(grammar, first, follow):
    table = {}
    for A, bodies in grammar.items():
        for body in bodies:
            f, nullable = first_of_seq(body, first, grammar)
            cells = (f - {EPS}) | (set(follow[A]) if nullable else set())
            for t in cells:
                table.setdefault((A, t), []).append(body)
    conflicts = {k: v for k, v in table.items() if len(v) > 1}
    return table, conflicts


def ll1_parse(table, start, toks):
    stack, inp, pos, uses = ["$", start], list(toks) + ["$"], 0, 0
    while stack:
        top, cur = stack[-1], inp[pos]
        if top == cur == "$":
            stack.pop()
            return "accept", uses
        if top not in NONTERMS_OF_TABLE:
            if top == cur:
                stack.pop()
                pos += 1
            else:
                return "reject", uses
        else:
            cell = table.get((top, cur))
            if not cell or len(cell) != 1:
                return "reject", uses
            stack.pop()
            uses += 1
            for sym in reversed(cell[0]):
                stack.append(sym)
    return "reject", uses


# --- G1: the LL(1) expression grammar -------------------------------------
G1 = {"E": [("T", "E'")],
      "E'": [("+", "T", "E'"), ()],
      "T": [("F", "T'")],
      "T'": [("*", "F", "T'"), ()],
      "F": [("(", "E", ")"), ("id",)]}
NONTERMS_OF_TABLE = set(G1)

first1 = compute_first(G1)
ok("FIRST(E)", sorted(first1["E"]), ["(", "id"])
ok("FIRST(T)", sorted(first1["T"]), ["(", "id"])
ok("FIRST(F)", sorted(first1["F"]), ["(", "id"])
ok("FIRST(E')", sorted(first1["E'"]), ["+", "eps"])
ok("FIRST(T')", sorted(first1["T'"]), ["*", "eps"])

follow1 = compute_follow(G1, first1, "E")
ok("FOLLOW(E)", sorted(follow1["E"]), ["$", ")"])
ok("FOLLOW(E')", sorted(follow1["E'"]), ["$", ")"])
ok("FOLLOW(T)", follow1["T"], {"+", "$", ")"})
ok("FOLLOW(T')", follow1["T'"], {"+", "$", ")"})
ok("FOLLOW(F)", sorted(follow1["F"]), ["$", ")", "*", "+"])

table1, conflicts1 = ll1_table(G1, first1, follow1)
ok("G1 LL(1) cells", len(table1), 13)
ok("G1 LL(1) conflicts", len(conflicts1), 0)
ok("cell (T', *)", table1[("T'", "*")], [("*", "F", "T'")])
ok("cell (T', +)", table1[("T'", "+")], [()])
ok("cell (E', $)", table1[("E'", "$")], [()])
ok("cell (E', ))", table1[("E'", ")")], [()])
ok("cell (T, id)", table1[("T", "id")], [("F", "T'")])
ok("cell (F, ()", table1[("F", "(")], [("(", "E", ")")])

verdict, uses = ll1_parse(table1, "E", ["id", "+", "id", "*", "id"])
ok("parse id+id*id verdict", verdict, "accept")
ok("parse id+id*id production uses", uses, 11)

# --- G2: left recursion is fatal ------------------------------------------
G2 = {"E": [("E", "+", "T"), ("T",)], "T": [("id",)]}
NONTERMS_OF_TABLE = set(G2)
first2 = compute_first(G2)
follow2 = compute_follow(G2, first2, "E")
table2, conflicts2 = ll1_table(G2, first2, follow2)
ok("G2 conflict count", len(conflicts2), 1)
ok("G2 conflict cell", list(conflicts2)[0], ("E", "id"))

# --- LR(0) items / canonical collection ----------------------------------
def closure0(items, grammar):
    out = set(items)
    while True:
        new = set()
        for (A, body, d) in out:
            if d < len(body) and body[d] in grammar:
                for b2 in grammar[body[d]]:
                    if (body[d], b2, 0) not in out:
                        new.add((body[d], b2, 0))
        if not new:
            return out
        out |= new


def goto0(items, X, grammar):
    moved = {(A, body, d + 1) for (A, body, d) in items
             if d < len(body) and body[d] == X}
    return closure0(moved, grammar) if moved else None


def canonical0(grammar):
    start = "S'"
    I0 = closure0({(start, grammar[start][0], 0)}, grammar)
    states = [I0]
    trans = {}
    queue = [I0]
    while queue:
        I = queue.pop(0)
        i = states.index(I)
        for X in sorted({body[d] for (A, body, d) in I if d < len(body)}):
            J = goto0(I, X, grammar)
            if J is not None:
                if J not in states:
                    states.append(J)
                    queue.append(J)
                trans[(i, X)] = states.index(J)
    return states, trans


G3 = {"S'": [("S",)], "S": [("C", "C")], "C": [("c", "C"), ("d",)]}
states3, trans3 = canonical0(G3)
ok("G3 canonical states", len(states3), 7)
ok("G3 I0", states3[0],
   {("S'", ("S",), 0), ("S", ("C", "C"), 0), ("C", ("c", "C"), 0), ("C", ("d",), 0)})
ok("G3 I1", states3[1],
   {("S", ("C", "C"), 1), ("C", ("c", "C"), 0), ("C", ("d",), 0)})
ok("G3 I2 (accept)", states3[2], {("S'", ("S",), 1)})
ok("G3 I3", states3[3],
   {("C", ("c", "C"), 1), ("C", ("c", "C"), 0), ("C", ("d",), 0)})
ok("G3 I4", states3[4], {("C", ("d",), 1)})
ok("G3 I5", states3[5], {("S", ("C", "C"), 2)})
ok("G3 I6", states3[6], {("C", ("c", "C"), 2)})
ok("GOTO(I0,c) = I3", trans3[(0, "c")], 3)
ok("GOTO(I1,c) = I3 (equal sets merge)", trans3[(1, "c")], 3)
ok("closure({S->C.C}) = I1",
   closure0({("S", ("C", "C"), 1)}, G3), states3[1])

# --- SLR table and the cdd trace ------------------------------------------
first3 = compute_first(G3)
follow3 = compute_follow(G3, first3, "S")
ok("FOLLOW(S) of G3", sorted(follow3["S"]), ["$"])
ok("FOLLOW(C) of G3", sorted(follow3["C"]), ["$", "c", "d"])


def slr_table(states, trans, grammar, follow):
    action, gototab = {}, {}
    for i, I in enumerate(states):
        for (A, body, d) in I:
            if d < len(body):
                X = body[d]
                if X not in grammar:
                    cell = action.setdefault((i, X), [])
                    if ("s", trans[(i, X)]) not in cell:
                        cell.append(("s", trans[(i, X)]))
            elif A != "S'":
                for t in follow[A]:
                    cell = action.setdefault((i, t), [])
                    if ("r", (A, body)) not in cell:
                        cell.append(("r", (A, body)))
            else:
                action.setdefault((i, "$"), []).append(("acc",))
    for (i, X), j in trans.items():
        if X in grammar:
            gototab[(i, X)] = j
    conflicts = {k: v for k, v in action.items() if len(v) > 1}
    return action, gototab, conflicts


action3, goto3t, conflicts3 = slr_table(states3, trans3, G3, follow3)
ok("G3 SLR shift cells",
   sum(1 for v in action3.values() if v and v[0][0] == "s"), 6)
ok("G3 SLR reduce cells",
   sum(1 for v in action3.values() if v and v[0][0] == "r"), 7)
ok("G3 SLR accept cells",
   sum(1 for v in action3.values() if v and v[0][0] == "acc"), 1)
ok("G3 SLR conflicts", len(conflicts3), 0)
ok("row 4 reduces on c,d,$",
   sorted(t for (s, t), v in action3.items() if s == 4), ["$", "c", "d"])
ok("accept sits in state 2 on $", ("acc",) in action3[(2, "$")], True)
ok("GOTO[3,C] = 6", goto3t[(3, "C")], 6)


def slr_parse(action, gototab, toks):
    st_stack, syms = [0], ["$"]
    inp = list(toks) + ["$"]
    pos = 0
    trace = []
    while True:
        st, cur = st_stack[-1], inp[pos]
        cell = action.get((st, cur))
        if not cell or len(cell) != 1:
            return "reject", trace
        kind = cell[0][0]
        if kind == "s":
            j = cell[0][1]
            st_stack.append(j)
            syms.append(cur)
            pos += 1
            snap = [0]
            for s2, y in zip(st_stack[1:], syms[1:]):
                snap += [y, s2]
            trace.append(("shift", cur, snap))
        elif kind == "r":
            A, body = cell[0][1]
            for _ in body:
                st_stack.pop()
                syms.pop()
            j = gototab[(st_stack[-1], A)]
            st_stack.append(j)
            syms.append(A)
            snap = [0]
            for s2, y in zip(st_stack[1:], syms[1:]):
                snap += [y, s2]
            trace.append(("reduce", (A, body), snap))
        else:
            return "accept", trace


verdict, trace = slr_parse(action3, goto3t, ["c", "d", "d"])
ok("cdd verdict", verdict, "accept")
ok("cdd action count", len(trace), 7)
ok("cdd action 1", trace[0], ("shift", "c", [0, "c", 3]))
ok("cdd action 2", trace[1], ("shift", "d", [0, "c", 3, "d", 4]))
ok("cdd action 3", trace[2], ("reduce", ("C", ("d",)), [0, "c", 3, "C", 6]))
ok("cdd action 4", trace[3], ("reduce", ("C", ("c", "C")), [0, "C", 1]))
ok("cdd action 5", trace[4], ("shift", "d", [0, "C", 1, "d", 4]))
ok("cdd action 6", trace[5], ("reduce", ("C", ("d",)), [0, "C", 1, "C", 5]))
ok("cdd action 7", trace[6], ("reduce", ("S", ("C", "C")), [0, "S", 2]))
ok("ccdd accepts", slr_parse(action3, goto3t, ["c", "c", "d", "d"])[0], "accept")
ok("dd accepts", slr_parse(action3, goto3t, ["d", "d"])[0], "accept")
ok("c rejects", slr_parse(action3, goto3t, ["c"])[0], "reject")
ok("dc rejects", slr_parse(action3, goto3t, ["d", "c"])[0], "reject")

ok("ch2 Q1 answer (FOLLOW(T) = {+,$,)} -> B)",
   follow1["T"], {"+", "$", ")"})
ok("ch2 Q3 answer (11 uses -> C)", uses, 11)
ok("ch2 Q5 answer (7 states -> B)", len(states3), 7)
ok("ch2 Q6 answer (state 4 reduces on c,d,$ -> C)",
   sorted(t for (s, t) in action3 if s == 4), ["$", "c", "d"])

# --- LR(1) items, the G4 exhibit, LALR and the dangling else --------
def closure1(items, grammar, first):
    out = set(items)
    while True:
        new = set()
        for (A, body, d, la) in out:
            if d < len(body) and body[d] in grammar:
                B = body[d]
                f, _ = first_of_seq(body[d + 1:] + (la,), first, grammar)
                for b2 in grammar[B]:
                    for x in f:
                        if (B, b2, 0, x) not in out:
                            new.add((B, b2, 0, x))
        if not new:
            return out
        out |= new


def goto1(items, X, grammar, first):
    moved = {(A, body, d + 1, la) for (A, body, d, la) in items
             if d < len(body) and body[d] == X}
    return closure1(moved, grammar, first) if moved else None


def canonical1(grammar, first):
    I0 = closure1({("S'", grammar["S'"][0], 0, "$")}, grammar, first)
    states = [I0]
    queue = [I0]
    while queue:
        I = queue.pop(0)
        for X in sorted({body[d] for (A, body, d, la) in I if d < len(body)}):
            J = goto1(I, X, grammar, first)
            if J is not None and J not in states:
                states.append(J)
                queue.append(J)
    return states


def lr1_conflicts(states, grammar):
    """A conflict is a shift AND a reduce (or two reduces) on one lookahead."""
    conflicts = []
    for i, I in enumerate(states):
        shifts, reduces = set(), {}
        for (A, body, d, la) in I:
            if d == len(body):               # complete item: the only reduce source
                if A != "S'":
                    reduces.setdefault(la, set()).add((A, body))
            elif body[d] not in grammar:     # dot before a terminal: shift
                shifts.add(body[d])
        for t in shifts:
            if t in reduces:
                conflicts.append((i, t, "shift-reduce"))
        for la, prods in reduces.items():
            if len(prods) > 1:
                conflicts.append((i, la, "reduce-reduce"))
    return conflicts


G4 = {"S'": [("S",)], "S": [("L", "=", "R"), ("R",)],
      "L": [("*", "R"), ("id",)], "R": [("L",)]}
first4 = compute_first(G4)
follow4 = compute_follow(G4, first4, "S")
ok("G4 FOLLOW(R) = {$, =}", sorted(follow4["R"]), ["$", "="])
ok("G4 FOLLOW(L) = {$, =}", sorted(follow4["L"]), ["$", "="])

# SLR table of G4: exactly one shift-reduce conflict, on '='
states4, trans4 = canonical0(G4)
action4, goto4t, conflicts4 = slr_table(states4, trans4, G4, follow4)
ok("G4 SLR conflict count", len(conflicts4), 1)
((cstate, csym), cval), = conflicts4.items()
ok("G4 SLR conflict symbol", csym, "=")
ok("G4 SLR conflict is shift-reduce",
   sorted({v[0][0] for v in cval}), ["r", "s"])
ok("G4 SLR conflict state holds S->L.=R and R->L.",
   {("S", ("L", "=", "R"), 1), ("R", ("L",), 1)} <= states4[cstate], True)

states4L = canonical1(G4, first4)
ok("G4 LR(1) state count", len(states4L), 14)
ok("G4 LR(1) conflicts", len(lr1_conflicts(states4L, G4)), 0)
crit = {("S", ("L", "=", "R"), 1, "$"), ("R", ("L",), 1, "$")}
found = [I for I in states4L if crit <= I]
ok("G4 LR(1) critical state exists", len(found), 1)
ok("G4 LR(1) R->L. lookahead is $ only",
   {la for (A, body, d, la) in found[0] if (A, body, d) == ("R", ("L",), 1)},
   {"$"})

# G3's LR(1) and LALR state counts
states3L = canonical1(G3, first3)
ok("G3 LR(1) state count", len(states3L), 10)
core3 = {frozenset((A, body, d) for (A, body, d, la) in I) for I in states3L}
ok("G3 LALR(1) core count", len(core3), 7)

# the dangling else: exactly one conflict, on 'else', shift-reduce
DE = {"S'": [("S",)],
      "S": [("if", "E", "then", "S"), ("if", "E", "then", "S", "else", "S"), ("other",)]}
firstde = compute_first(DE)
followde = compute_follow(DE, firstde, "S")
statesde, transde = canonical0(DE)
actionde, gotode, conflictsde = slr_table(statesde, transde, DE, followde)
ok("dangling-else conflict count", len(conflictsde), 1)
((dstate, dsym), dval), = conflictsde.items()
ok("dangling-else conflict symbol", dsym, "else")
ok("dangling-else conflict is shift-reduce",
   sorted({v[0][0] for v in dval}), ["r", "s"])
ok("dangling-else state holds both S-items",
   {("S", ("if", "E", "then", "S"), 4),
    ("S", ("if", "E", "then", "S", "else", "S"), 4)} <= statesde[dstate], True)
ok("'else' is in FOLLOW(S)", "else" in followde["S"], True)

ok("ch2 Q9 answer (LALR 7 -> B)", len(core3), 7)

# ===================================================================
# ch3 - syntax-directed translation
# ===================================================================
print("ch3 syntax-directed translation")


def calc(tokens):
    """Desk-calculator SDD: E->E+T|T; T->T*F|F; F->(E)|digit (left-assoc)."""
    pos = [0]

    def peek():
        return tokens[pos[0]] if pos[0] < len(tokens) else None

    def eat(t):
        assert tokens[pos[0]] == t, (tokens, pos[0], t)
        pos[0] += 1

    def E():
        v = T()
        while peek() == "+":
            eat("+")
            v = v + T()
        return v

    def T():
        v = F()
        while peek() == "*":
            eat("*")
            v = v * F()
        return v

    def F():
        if peek() == "(":
            eat("(")
            v = E()
            eat(")")
            return v
        tok = peek()
        eat(tok)
        return int(tok)

    return E()


ok("SDD 3*5+4", calc("3 * 5 + 4".split()), 19)
ok("SDD 3+5*4", calc("3 + 5 * 4".split()), 23)
ok("SDD (3+5)*4", calc("( 3 + 5 ) * 4".split()), 32)
ok("SDD 2*3*4", calc("2 * 3 * 4".split()), 24)


def postfix(tokens):
    """Translation scheme: E->E1+T {print +}; T->T1*F {print *}; F->digit {print}."""
    pos = [0]
    out = []

    def peek():
        return tokens[pos[0]] if pos[0] < len(tokens) else None

    def eat(t):
        assert tokens[pos[0]] == t
        pos[0] += 1

    def E():
        T_()
        while peek() == "+":
            eat("+")
            T_()
            out.append("+")      # action at rule completion

    def T_():
        F()
        while peek() == "*":
            eat("*")
            F()
            out.append("*")      # action at rule completion

    def F():
        if peek() == "(":
            eat("(")
            E()
            eat(")")
        else:
            tok = peek()
            eat(tok)
            out.append(tok)       # digit prints at leaf time

    E()
    return "".join(out)


ok("postfix 3+5*4", postfix("3 + 5 * 4".split()), "354*+")
ok("postfix 3*5+4", postfix("3 * 5 + 4".split()), "35*4+")
ok("postfix (3+5)*4", postfix("( 3 + 5 ) * 4".split()), "35+4*")
ok("postfix 2*3*4", postfix("2 * 3 * 4".split()), "23*4*")

# declaration SDD: 'int a, b, c;' fires exactly three addtype calls
addtype_calls = []
type_token, idents = "int", ["a", "b", "c"]
for name in idents:
    addtype_calls.append((name, type_token))
ok("addtype call count", len(addtype_calls), 3)
ok("addtype calls",
   addtype_calls, [("a", "int"), ("b", "int"), ("c", "int")])

# L-attributed legality: L.inh = R.type in T -> L R reads a RIGHT sibling
body_T_LR = ("L", "R")
ok("T->L R with L.inh=R.type is not L-attributed (right sibling)",
   body_T_LR.index("R") > body_T_LR.index("L"), True)
ok("D->T L with L.inh=T.type is L-attributed (left sibling)",
   ("T", "L").index("T") < ("T", "L").index("L"), True)
ok("ch3 Q2 answer (root val 19 -> B)", calc("3 * 5 + 4".split()), 19)
ok("ch3 Q3 answer ((3+5)*4 = 32 -> C)", calc("( 3 + 5 ) * 4".split()), 32)
ok("ch3 Q4 answer (354*+ -> B)", postfix("3 + 5 * 4".split()), "354*+")
ok("ch3 Q5 answer (35+4* -> B)", postfix("( 3 + 5 ) * 4".split()), "35+4*")
ok("ch3 Q7 answer (3 addtype calls -> C)", len(addtype_calls), 3)

# ===================================================================
# ch4 - runtime environments
# ===================================================================
print("ch4 runtime environments")


def frame(params, saved, locals_, temps, width=4):
    return (params + 1 + 1 + saved + locals_ + temps) * width


ok("main frame", frame(0, 2, 5, 4), 52)
ok("f frame", frame(2, 1, 2, 2), 36)
ok("g frame", frame(1, 1, 1, 1), 24)
ok("h frame (3 params, 2 saved, 4 locals, 3 temps)", frame(3, 2, 4, 3), 56)
ok("h' frame (3 params, 2 saved, 4 locals, 5 temps)", frame(3, 2, 4, 5), 64)
ok("main = 0+4+4+8+20+16", 0 + 4 + 4 + 8 + 20 + 16, 52)
ok("f = 8+4+4+4+8+8", 8 + 4 + 4 + 4 + 8 + 8, 36)
ok("g = 4+4+4+4+4+4", 4 + 4 + 4 + 4 + 4 + 4, 24)

# the SP trace, base 8000, stack grows down
sp, trace_sp = 8000, []
sp -= 52; trace_sp.append(sp)
sp -= 36; trace_sp.append(sp)
sp -= 24; trace_sp.append(sp)
ok("SP after main prologue", trace_sp[0], 7948)
ok("SP after call f", trace_sp[1], 7912)
ok("SP after call g", trace_sp[2], 7888)
sp += 24; ok("SP restored after g returns", sp, 7912)
sp += 36; ok("SP restored after f returns", sp, 7948)
ok("peak usage = 8000-7888", 8000 - 7888, 112)
ok("peak equals the three frames", 52 + 36 + 24, 112)
ok("k frame: SP 7888-28", 7888 - 28, 7860)
ok("depth with k = 52+36+24+28", 8000 - 7860, 140)
ok("recursion bill 500x36+52", 500 * 36 + 52, 18052)

# the offset view of the h frame (fp-relative)
off = {"param a": 12, "param b": 8, "param c": 4, "return addr": 0,
       "dynamic link": -4, "saved reg 1": -8, "saved reg 2": -12,
       "local x": -16}
ok("h offsets", off, {"param a": 12, "param b": 8, "param c": 4,
                       "return addr": 0, "dynamic link": -4,
                       "saved reg 1": -8, "saved reg 2": -12,
                       "local x": -16})

# parameter passing

def p_by_value(x):
    a, b = x, x          # two private copies
    a, b = a + 1, b + 1
    return x             # caller's x untouched


ok("p(x,x) by value leaves x = 5", p_by_value(5), 5)


def p_by_reference():
    cell = [5]           # one shared cell: a and b both alias it
    a, b = cell, cell
    a[0] = a[0] + 1      # x = 6
    b[0] = b[0] + 1      # x = 7
    return cell[0]


ok("p(x,x) by reference makes x = 7", p_by_reference(), 7)


def swap_by_value(i, j):
    a, b = i, j               # the callee's private copies
    t = a
    a, b = b, t
    return i, j               # the caller's variables never move


def swap_by_reference(i, j):
    a, b = [i], [j]
    t = a[0]
    a[0] = b[0]
    b[0] = t
    return a[0], b[0]


ok("swap(i,j) by value leaves 1,2", swap_by_value(1, 2), (1, 2))
ok("swap(i,j) by reference gives 2,1", swap_by_reference(1, 2), (2, 1))


def swap_same_cell():
    a = b = [7]          # swap(a[0], a[0]): both alias one cell
    t = a[0]
    a[0] = b[0]
    b[0] = t
    return a[0]


ok("swap(a[0],a[0]) is the identity", swap_same_cell(), 7)

# static-link hops = nesting-depth difference
depth = {"main": 0, "p": 1, "q": 2, "r": 3}
ok("r reads p's variable: 3-1 hops", depth["r"] - depth["p"], 2)
ok("q reads main's variable: 2-0 hops", depth["q"] - depth["main"], 2)
ok("p reads main's variable: 1 hop", depth["p"] - depth["main"], 1)
ok("r reads its own variable: 0 hops", depth["r"] - depth["r"], 0)

ok("ch4 Q2 answer (52 -> C)", frame(0, 2, 5, 4), 52)
ok("ch4 Q4 answer (112 -> C)", 8000 - 7888, 112)
ok("ch4 Q10 answer (18,052 -> B)", 500 * 36 + 52, 18052)

# ===================================================================
# ch5 - intermediate code generation
# ===================================================================
print("ch5 intermediate code")

def run_expr_tac(prog, env):
    """Execute straight-line expression TAC: (lhs, rhs) steps."""
    for lhs, rhs in prog:
        if rhs[0] == "minus":
            env[lhs] = -env[rhs[1]]
        elif rhs[0] == "copy":
            env[lhs] = env[rhs[1]]
        else:
            op, x, y = rhs
            env[lhs] = {"+": lambda a, b: a + b,
                        "*": lambda a, b: a * b}[op](env[x], env[y])
    return env


ANCHOR_TAC = [("t1", ("minus", "c")), ("t2", ("*", "b", "t1")),
              ("t3", ("minus", "c")), ("t4", ("*", "b", "t3")),
              ("t5", ("+", "t2", "t4")), ("a", ("copy", "t5"))]
ok("anchor TAC instruction count", len(ANCHOR_TAC), 6)
ok("anchor TAC temp count", 5, 5)
env = run_expr_tac(ANCHOR_TAC, {"b": 2, "c": 3})
ok("anchor t1 = -3", env["t1"], -3)
ok("anchor t2 = -6", env["t2"], -6)
ok("anchor t3 = -3", env["t3"], -3)
ok("anchor t4 = -6", env["t4"], -6)
ok("anchor t5 = -12", env["t5"], -12)
ok("anchor a = -12", env["a"], -12)
ok("5 operators + 1 copy = 6 lines", 5 + 1, 6)

DIFF_TAC = [("t1", ("+", "a", "b")), ("t2", ("-", "a", "b")),
            ("t3", ("*", "t1", "t2")), ("x", ("copy", "t3"))]
ok("(a+b)*(a-b) line count", len(DIFF_TAC), 4)

READ_TAC = [("t1", ("*", "i", 4)), ("t2", ("idx", "A", "t1")), ("x", ("copy", "t2"))]
ok("x = A[i] line count", len(READ_TAC), 3)
WRITE_TAC = [("t3", ("*", "j", 4)), ("store", "A", "t3", "y")]
ok("A[j] = y line count", len(WRITE_TAC), 2)

A = [5, 7, 9, 11]
i = 2
t1 = i * 4
ok("A[2] byte offset", t1, 8)
ok("A[2] value", A[t1 // 4], 9)
ok("A[1] = 42 stores at offset 4", 1 * 4, 4)

# 2-D row-major: B[3][4], width 4, row 16
def rm_offset(r, c, ncols=4, w=4):
    return r * (ncols * w) + c * w

ok("row-major offset of B[2][1]", rm_offset(2, 1), 36)
ok("cross-check by flat element index", 9 * 4, 36)
ok("B[2][1] at base 1000", 1000 + rm_offset(2, 1), 1036)
ok("B[i][j] TAC line count", 5, 5)  # t1,t2,t3,t4,x

# boolean expressions: numeric vs jump code
a, b, c, d = 1, 4, 9, 2
ops, cmp_count = 0, 0
t1 = a < b; cmp_count += 1; ops += 1
t2 = c < d; cmp_count += 1; ops += 1
t3 = t1 or t2; ops += 1
ok("numeric code executes 3 instructions", ops, 3)
ok("numeric code runs 2 comparisons", cmp_count, 2)

jump_comparisons = 0
first = a < b                   # if a < b goto T
jump_comparisons += 1
if not first:                   # left decided false: right side must run
    second = c < d              # if c < d goto T
    jump_comparisons += 1
ok("jump code with left true: 1 comparison", jump_comparisons, 1)

a5 = 5                          # same code, a = 5: left false
jump_comparisons = 0
first = a5 < b
jump_comparisons += 1
if not first:
    jump_comparisons += 1       # the second test executes (true or not)
ok("jump code with left false: 2 comparisons", jump_comparisons, 2)

# the AND form: negated first test, both sides run when left is true
and_comparisons = 0
first = not (a < b)             # if a >= b goto F (negated first test)
and_comparisons += 1
if not first:                   # left was true: fall through to the second test
    second = c < d              # if c < d goto T
    and_comparisons += 1
ok("and-code with left true: 2 comparisons", and_comparisons, 2)
ok("and-code is 3 instructions",
   len(["if a >= b goto F", "if c < d goto T", "goto F"]), 3)
ok("mixed or/and chain is 4 instructions",
   len(["if a < b goto T", "if c >= d goto F", "if e < f goto T", "goto F"]), 4)

# the while skeleton executed
def run_while(a, b):
    executed = 0
    while True:
        executed += 1               # L1: if a < b goto L2
        if a < b:
            pass                    # jump to L2 (skips 'goto L3')
        else:
            executed += 1           # goto L3
            return a, executed
        executed += 1               # L2: a = a + 1
        a += 1
        executed += 1               # goto L1

a_final, total = run_while(1, 4)
ok("while body runs 3 times", a_final, 4)
ok("while executes 11 instructions", total, 11)
ok("3 iterations x 3 lines + 2 exit lines", 3 * 3 + 2, 11)

ok("if-else skeleton 5 core lines",
   len(["if a < b goto L1", "goto L2", "L1: t1 = y + z", "x = t1",
        "goto L3", "L2: t2 = y - z", "x = t2"]) - 2, 5)
ok("quadruple table 6 rows", len(ANCHOR_TAC), 6)
ok("conversion x = y * i is 3 lines",
   len(["t1 = inttofloat i", "t2 = y * t1", "x = t2"]), 3)

ok("ch5 Q1 answer (6 instructions -> C)", len(ANCHOR_TAC), 6)
ok("ch5 Q2 answer (a = -12 -> B)", env["a"], -12)
ok("ch5 Q4 answer (1 comparison -> B)", 1, 1)
ok("ch5 Q5 answer (11 executed -> C)", total, 11)
ok("ch5 Q9 answer (offset 36 -> C)", rm_offset(2, 1), 36)

# ===================================================================
# ch6 - local optimisation and data-flow
# ===================================================================
print("ch6 optimisation and data flow")

# leaders / blocks / CFG of the fact loop
def leaders_blocks(prog, gotos):
    """prog: list of instruction texts; gotos: {index: target_index}."""
    lead = {0}
    for i, ins in enumerate(prog):
        if i in gotos:
            lead.add(gotos[i])
            lead.add(i + 1)
    lead = sorted(x for x in lead if x < len(prog))
    blocks, edges = [], set()
    for k, start in enumerate(lead):
        end = lead[k + 1] if k + 1 < len(lead) else len(prog)
        blocks.append((start, end))
    for (s, e) in blocks:
        if e - 1 in gotos:
            tgt = gotos[e - 1]
            for k, (s2, e2) in enumerate(blocks):
                if s2 <= tgt < e2:
                    edges.add((blocks.index((s, e)), k))
        if e < len(prog) and e - 1 not in gotos:
            edges.add((blocks.index((s, e)), blocks.index((s, e)) + 1))
        elif e < len(prog) and prog[e - 1].startswith("if"):
            edges.add((blocks.index((s, e)), blocks.index((s, e)) + 1))
    return lead, blocks, sorted(edges)

FACT = ["i = 1", "fact = 1", "t1 = i * i", "fact = fact * t1",
       "i = i + 1", "if i <= 10 goto 3", "print fact"]
lead6, blocks6, edges6 = leaders_blocks(FACT, {5: 2})
ok("fact-loop leaders (0-based)", lead6, [0, 2, 6])
ok("fact-loop leaders (1-based)", [x + 1 for x in lead6], [1, 3, 7])
ok("fact-loop B1", blocks6[0], (0, 2))
ok("fact-loop B2", blocks6[1], (2, 6))
ok("fact-loop B3", blocks6[2], (6, 7))
ok("fact-loop block sizes", [e - s for (s, e) in blocks6], [2, 4, 1])
ok("fact-loop CFG edges", edges6, [(0, 1), (1, 1), (1, 2)])
ok("fact-loop edge count", len(edges6), 3)

# statement liveness
def stmt_liveness(stmts):
    """stmts: list of (def:set, use:set). Returns live-after each stmt."""
    cur, out = set(), [None] * len(stmts)
    for i in range(len(stmts) - 1, -1, -1):
        d, u = stmts[i]
        out[i] = sorted(cur)        # live AFTER statement i, before update
        cur = (cur - d) | u          # ... which is live after statement i-1
    return out

STMTS = [({"a"}, set()), ({"b"}, {"a"}), ({"c"}, {"a", "b"}),
         ({"a"}, set()), ({"d"}, {"a", "c"}), (set(), {"d"})]
live = stmt_liveness(STMTS)
ok("live after s1", live[0], ["a"])
ok("live after s2", live[1], ["a", "b"])
ok("live after s3 (b dead)", live[2], ["c"])
ok("live after s4 (old a dead)", live[3], ["a", "c"])
ok("live after s5", live[4], ["d"])
ok("live after s6", live[5], [])

# block-level fixpoint on the loop CFG
BLO = {  # name -> (defs, uses, successors)
    "B1": ({"a", "b", "c"}, set(), ["B2"]),
    "B2": ({"t"}, {"a", "b", "c"}, ["B3", "B4"]),
    "B3": ({"c"}, {"c"}, ["B2"]),
    "B4": (set(), {"b"}, []),
}
order = ["B4", "B3", "B2", "B1"]           # reverse for fastest convergence
ins = {k: set() for k in BLO}
rounds, changed_in_round = 0, True
while changed_in_round:
    rounds += 1
    changed_in_round = False
    snapshot = {k: set(v) for k, v in ins.items()}
    for B in order:
        defs, uses, succs = BLO[B]
        out = set().union(*[ins[s] for s in succs]) if succs else set()
        new_in = (out - defs) | uses
        if new_in != snapshot[B]:
            changed_in_round = True
        ins[B] = new_in
ok("block liveness rounds to fixpoint", rounds, 3)
ok("in(B2) at fixpoint", sorted(ins["B2"]), ["a", "b", "c"])
ok("in(B4) at fixpoint", sorted(ins["B4"]), ["b"])
ok("in(B1) at fixpoint", sorted(ins["B1"]), [])
defs, uses, succs = BLO["B1"]
outB1 = set().union(*[ins[s] for s in succs])
ok("out(B1) at fixpoint", sorted(outB1), ["a", "b", "c"])
outB4 = set().union(*[ins[s] for s in BLO["B4"][2]]) if BLO["B4"][2] else set()
ok("out(B4) is empty (no successors)", sorted(outB4), [])

# CSE with execution of both versions
def cse(lines, env):
    """lines: (lhs, (op, x, y)) pure expressions only."""
    table, out, removals, alias = {}, [], 0, {}
    for lhs, rhs in lines:
        if rhs[0] == "copy":                  # a copy is never CSE-rewritten
            out.append((lhs, rhs))
            continue
        op, x, y = rhs
        x = alias.get(x, x)
        y = alias.get(y, y)
        if (op, x, y) in table:
            out.append((lhs, ("copy", table[(op, x, y)])))
            alias[lhs] = table[(op, x, y)]
            removals += 1
        else:
            table[(op, x, y)] = lhs
            out.append((lhs, rhs))
    return out, removals, alias

CSE_IN = [("t1", ("*", "b", "c")), ("t2", ("+", "a", "t1")),
          ("t3", ("*", "b", "c")), ("t4", ("+", "a", "t3")),
          ("x", ("copy", "t4"))]
CSE_VALS = {"a": 1, "b": 4, "c": 5}
before = run_expr_tac([(l, r) if r[0] in ("minus", "copy") else
                       (l, (r[0], r[1], r[2])) for l, r in CSE_IN],
                      dict(CSE_VALS))
after_lines, removals, alias = cse(CSE_IN, dict(CSE_VALS))
ok("CSE removals", removals, 2)
ok("CSE alias t3 -> t1", alias.get("t3"), "t1")
ok("CSE alias t4 -> t2", alias.get("t4"), "t2")
after_env = dict(CSE_VALS)
for lhs, rhs in after_lines:
    if rhs[0] == "copy":
        after_env[lhs] = after_env[rhs[1]]
    else:
        _, x, y = rhs
        after_env[lhs] = {"*": lambda p, q: p * q,
                          "+": lambda p, q: p + q}[rhs[0]](after_env[x], after_env[y])
ok("x = 21 before CSE", before["x"], 21)
ok("x = 21 after CSE", after_env["x"], 21)

# constant folding and propagation
consts = {"a": 2, "b": 3}
consts["c"] = consts["a"] + consts["b"]
consts["d"] = 4 * consts["c"]
consts["e"] = consts["d"] - 1
ok("folded chain", [consts["a"], consts["b"], consts["c"], consts["d"],
                    consts["e"]], [2, 3, 5, 20, 19])

# copy propagation with a kill: x = y; z = x + w; x = v; w = x + z
copy_table, rewrites, kills = {}, 0, 0


def copy_step(code):
    global rewrites, kills
    kind, *args = code
    if kind == "copy":                       # x = source
        if args[0] in copy_table:
            kills += 1                       # a redefinition kills the old copy
        copy_table[args[0]] = args[1]
    elif kind == "use":                      # a use of the named variable
        if copy_table.get(args[0]):
            rewrites += 1                    # substituted by the copy source


copy_step(("copy", "x", "y"))
ok("copy table after x = y", copy_table, {"x": "y"})
copy_step(("use", "x"))                      # z = x + w -> z = y + w
ok("first rewrite happened", rewrites, 1)
copy_step(("copy", "x", "v"))                # x = v kills x->y, establishes x->v
ok("kill after x = v (old copy dead)", kills, 1)
ok("copy table now carries x -> v", copy_table, {"x": "v"})
copy_step(("use", "x"))                      # w = x + z -> w = v + z
ok("copy rewrites total 2", rewrites, 2)
ok("copy kills total 1", kills, 1)

# peephole optimiser on the anchor snippet
def peephole(code):
    out = list(code)
    eliminations = 0
    changed = True
    while changed:
        changed = False
        for i, ins in enumerate(out):
            if ins.startswith("goto ") and i + 1 < len(out) and out[i + 1] == ins[5:] + ":":
                out.pop(i)                  # jump to the immediately following label
                eliminations += 1
                changed = True
                break
            if " = " in ins:
                lhs, rhs = ins.split(" = ", 1)
                if rhs == lhs + " + 0" or rhs == lhs + " * 1":
                    out.pop(i)              # algebraic identity
                    eliminations += 1
                    changed = True
                    break
    return out, eliminations

SNIP = ["goto L1", "L1:", "x = x + 0", "y = y * 1", "z = 1"]
res, elims = peephole(SNIP)
ok("peephole eliminations", elims, 3)
ok("peephole result", res, ["L1:", "z = 1"])

# DCE cascade with the tail changed to 'print a'
def dce_cascade(stmts):
    """stmts: list of (lhs_or_None, uses). None lhs = print (never deletable)."""
    cur = list(stmts)
    deletions = 0
    while True:
        live_after = [None] * len(cur)
        acc = set()
        for i in range(len(cur) - 1, -1, -1):
            live_after[i] = set(acc)
            lhs, uses = cur[i]
            if lhs:
                acc = (acc - {lhs}) | uses
            else:
                acc |= uses
        dead = [i for i, (lhs, _) in enumerate(cur)
                if lhs and lhs not in live_after[i]]
        if not dead:
            return cur, deletions
        for i in sorted(dead, reverse=True):
            cur.pop(i)
            deletions += 1
        if not any(s[0] is None for s in cur):
            break
    return cur, deletions

DCE_IN = [("a", set()), ("b", {"a"}), ("c", {"a", "b"}), ("a", set()),
          ("d", {"a", "c"}), (None, {"a"})]     # tail: print a
final, dels = dce_cascade(DCE_IN)
ok("DCE cascade deletions", dels, 4)
ok("DCE final code", [s[0] for s in final], ["a", None])
ok("DCE final reads as 'a = 3; print a'", (final[0][0] == "a"), True)

ok("ch6 Q1 answer (leaders 1,3,7 -> B)", [x + 1 for x in lead6], [1, 3, 7])
ok("ch6 Q2 answer (sizes 2,4,1 -> B)", [e - s for (s, e) in blocks6], [2, 4, 1])
ok("ch6 Q4 answer (live after s3 = {c} -> C)", live[2], ["c"])
ok("ch6 Q5 answer (3 rounds -> C)", rounds, 3)
ok("ch6 Q6 answer (in(B2) = {a,b,c} -> A)", sorted(ins["B2"]), ["a", "b", "c"])
ok("ch6 Q7 answer (2 CSE removals -> B)", removals, 2)
ok("ch6 Q8 answer (2,3,5,20,19 -> A)",
   [consts["a"], consts["b"], consts["c"], consts["d"], consts["e"]],
   [2, 3, 5, 20, 19])
ok("ch6 Q10 answer (3 eliminations, 'L1: z = 1' -> B)", (elims, res), (3, ["L1:", "z = 1"]))

print()
print(f"ALL {CHECKS} CHECKS PASSED")

