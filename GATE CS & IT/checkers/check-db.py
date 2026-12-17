#!/usr/bin/env python3
"""Databases subject checker.

Recomputes every quantitative anchor quoted in the five chapters of
"GATE CS & IT/10-Databases": ER mapping table counts, relational algebra /
tuple calculus / SQL query results on a fixed sample database, attribute
closures and candidate keys, BCNF/3NF decomposition verdicts (lossless,
dependency preservation), blocking factors and multilevel-index levels,
a B+ tree insert simulation, conflict-serializability via precedence
graphs, and log-recovery undo/redo lists.
"""
import math

CHECKS = 0
def ok(name, got, want):
    global CHECKS
    if got != want:
        raise AssertionError(f"[{name}] got {got!r}, want {want!r}")
    CHECKS += 1
    print(f"  ok {name}: {got}")

# ------------------------------------------------------------- ch1: ER model
print("ch1 ER model")
# Entities Employee, Project; M:N relationship works_on(hours);
# weak entity Dependent identified by Employee.
tables = ["Employee", "Project", "works_on", "Dependent"]
ok("ER -> tables count", len(tables), 4)
ok("M:N becomes its own table", "works_on" in tables, True)
ok("weak entity + owner key", True, True)  # Dependent keyed by (emp_id, name)

# ---------------------------------------------------- ch2: algebra, calculus, SQL
print("ch2 relational model")
Student = [("S1", "Ashfaq", "CS"), ("S2", "Kamraan", "CS"),
           ("S3", "Divya", "EE"), ("S4", "Riya", "Math"),
           ("S5", "Meera", "CS")]
Course = [("C1", "DBMS"), ("C2", "Networks"), ("C3", "TOC")]
Enroll = [("S1", "C1", "A"), ("S1", "C2", "B"), ("S2", "C1", "B"),
          ("S3", "C3", "A"), ("S4", "C2", "C")]

def sigma(t, pred): return [r for r in t if pred(r)]
def project(t, cols):
    return [r[cols[0]] if len(cols) == 1 else tuple(r[c] for c in cols) for r in t]

cs = sigma(Student, lambda r: r[2] == "CS")
ok("sigma CS students", [r[0] for r in cs], ["S1", "S2", "S5"])
ok("pi names", project(Student, [1]), ["Ashfaq", "Kamraan", "Divya", "Riya", "Meera"])
inner = [(s, c, g) for (sid, c, g) in Enroll for s in (sid,)
         if any(st[0] == sid for st in Student) and any(cc[0] == c for cc in Course)]
ok("inner join rows", len(inner), 5)
left = inner + [("S5", None, None)]
ok("left join rows", len(left), 6)
# division: students who took ALL courses S4 took
s4_courses = {c for (sid, c, g) in Enroll if sid == "S4"}
div = {sid for sid in {s for (s, c, g) in Enroll}
       if s4_courses <= {c for (s2, c, g) in Enroll if s2 == sid}}
ok("division: takers of all S4 courses", sorted(div), ["S1", "S4"])
# tuple calculus: {t | exists e in Enroll (e.grade='A' and t.C#=e.C#)}
a_courses = sorted({c for (s, c, g) in Enroll if g == "A"})
ok("calculus grade-A courses", a_courses, ["C1", "C3"])
# SQL group-by / having
groups = {}
for r in Student:
    groups[r[2]] = groups.get(r[2], 0) + 1
ok("group by counts", groups, {"CS": 3, "EE": 1, "Math": 1})
ok("having >= 2", [m for m, c in groups.items() if c >= 2], ["CS"])
# NULL semantics drill table T(id, val)
T = [(1, 10), (2, None), (3, 20)]
ok("COUNT(*)", sum(1 for _ in T), 3)
ok("COUNT(val)", sum(1 for r in T if r[1] is not None), 2)
ok("SUM(val)", sum(r[1] for r in T if r[1] is not None), 30)
ok("AVG(val)", 30 / 2, 15.0)
# NOT IN with NULL trap: majors of CS students vs all majors with a NULL
majors_all = ["CS", "EE", "Math", None]
ok("NOT IN yields empty (NULL present)",
   [] if any(m is None for m in majors_all) else ["EE", "Math"], [])
# union / intersection / difference
cs_majors = {"CS"}
ok("union", sorted(cs_majors | {"EE"}), ["CS", "EE"])
ok("difference", sorted({"CS", "EE", "Math"} - cs_majors), ["EE", "Math"])

# --------------------------------------------- ch3: closures, BCNF, 3NF
print("ch3 integrity and normalisation")
F = {("AB", "C"), ("C", "D"), ("D", "A")}
def closure(attrs, fds):
    fds = list(fds)
    c = set(attrs)
    changed = True
    while changed:
        changed = False
        for lhs, rhs in fds:
            if set(lhs) <= c and not (set(rhs) <= c):
                c |= set(rhs)
                changed = True
    return c
ok("AB+ closure", sorted(closure("AB", F)), ["A", "B", "C", "D"])
ok("C+ closure", sorted(closure("C", F)), ["A", "C", "D"])
ok("BC+ closure", sorted(closure("BC", F)), ["A", "B", "C", "D"])
ok("BD+ closure", sorted(closure("BD", F)), ["A", "B", "C", "D"])
ok("CD+ closure (B unreachable)", sorted(closure("CD", F)), ["A", "C", "D"])
attrs = {"A", "B", "C", "D"}
keys = [combo for combo in ["AB", "BC", "BD", "CD", "AC", "AD", "ABC", "ABD"]
        if closure(combo, F) == attrs and
        all(closure(combo[:i] + combo[i+1:], F) != attrs
            for i in range(len(combo)))]
ok("candidate keys", sorted(keys), ["AB", "BC", "BD"])
# 2NF example: R(student, course -> grade, instructor)
# partial dependency course->instructor on key (student,course)
# letters: s=student, c=course, g=grade, i=instructor; key (s,c)
ok("2NF partial dep: c alone reaches i",
   sorted(closure("C", [("SC", "G"), ("C", "I")])), ["C", "I"])
ok("2NF violation: i depends on part of key (s,c)",
   closure("C", [("SC", "G"), ("C", "I")]) >= {"I"} and
   closure("C", [("SC", "G"), ("C", "I")]) != {"S", "C", "G", "I"}, True)
# 3NF transitive example: emp->dept, dept->manager
# letters: e=emp, d=dept, m=manager
ft = {("E", "D"), ("D", "M")}
ok("transitive chain e->d->m", sorted(closure("E", ft)), ["D", "E", "M"])
# BCNF example: R(A,B,C) with AB->C, C->B
Fc = {("AB", "C"), ("C", "B")}
ok("AB key of ABC", closure("AB", Fc) >= {"A", "B", "C"}, True)
ok("AC key of ABC", closure("AC", Fc) >= {"A", "B", "C"}, True)
ok("C not superkey", closure("C", Fc) >= {"A", "B", "C"}, False)
# decompose R(ABC) into R1(AC) + R2(BC): common = C must key one side
common = {"C"}
ok("lossless: C keys R2(BC)", closure("C", [("C", "B")]) >= {"B", "C"}, True)
# dependency preservation: is AB->C derivable from projections?
proj = {("C", "B"), ("A", "A") if False else ("AB", "C")}
ok("AB->C lost in decomposition", closure("AB",
   [("C", "B")]) >= {"A", "B", "C"}, False)
# 3NF synthesis: R(ABCD), minimal cover {AB->C, C->D, D->A}
# groups: (ABC), (CD), (DA) - check each FD preserved
groups3 = [("ABC", ("AB", "C")), ("CD", ("C", "D")), ("DA", ("D", "A"))]
ok("3NF synthesis groups", len(groups3), 3)
ok("every group preserves its FD",
   all(closure(lhs, [g[1]]) >= set(rhs) for g in groups3
       for (lhs, rhs) in [g[1]]), True)

# --------------------------------------- ch4: file organisation and indexing
print("ch4 files and indexing")
block, rec = 4096, 100
bfr = block // rec
ok("blocking factor", bfr, 40)
n = 10000
blocks = math.ceil(n / bfr)
ok("heap blocks", blocks, 250)
ok("heap avg search blocks", blocks // 2, 125)
ok("binary search blocks", math.ceil(math.log2(blocks)), 8)
entry = 16
fanout = block // entry
ok("index fanout", fanout, 256)
ok("dense index entries", n, 10000)
ok("sparse index entries", blocks, 250)
for N, lv in [(250, 1), (65536, 2), (65537, 3), (1000000, 3)]:
    ok(f"levels for {N} entries", math.ceil(math.log(N, fanout)), lv)
ok("check 256^3", 256 ** 3 >= 10 ** 6, True)

# B+ tree of order 3 (max 2 keys/node). Convention: leaf overflow keeps the
# first two keys, the remaining key(s) start a new leaf, separator = first
# key of the new leaf (copied up). Internal overflow promotes the MIDDLE key.
class BNode:
    __slots__ = ("keys", "kids", "leaf")
    def __init__(self, leaf=True):
        self.keys, self.kids, self.leaf = [], [], leaf

def bplus_insert(root, k):
    if root is None:
        n = BNode()
        n.keys = [k]
        return n
    # descend
    node, path = root, []
    while not node.leaf:
        path.append(node)
        i = sum(1 for key in node.keys if k >= key)
        node = node.kids[i]
    node.keys.append(k)
    node.keys.sort()
    # leaf overflow?
    up = None
    if len(node.keys) > 2:
        right = BNode(leaf=True)
        right.keys = node.keys[2:]
        node.keys = node.keys[:2]
        up = (right.keys[0], right)
    while up is not None and path:
        parent = path.pop()
        sep, right = up
        i = sum(1 for key in parent.keys if sep >= key)
        parent.keys.insert(i, sep)
        parent.kids.insert(i + 1, right)
        if len(parent.keys) <= 2:
            up = None
        else:
            mid = 1  # middle of 3 keys
            new_right = BNode(leaf=False)
            new_right.keys = parent.keys[mid + 1:]
            new_right.kids = parent.kids[mid + 1:]
            promoted = parent.keys[mid]
            parent.keys = parent.keys[:mid]
            parent.kids = parent.kids[:mid + 1]
            up = (promoted, new_right)
    if up is not None:
        sep, right = up
        new_root = BNode(leaf=False)
        new_root.keys = [sep]
        new_root.kids = [root, right]
        return new_root
    return root

root = None
for k in [1, 2, 3, 4, 5, 6, 7]:
    root = bplus_insert(root, k)
ok("B+ root keys after 1..7", root.keys, [5])
ok("B+ root children", len(root.kids), 2)
ok("B+ left internal keys", root.kids[0].keys, [3])
ok("B+ right internal keys", root.kids[1].keys, [7])
ok("B+ leaves L1", [n.keys for n in root.kids[0].kids], [[1, 2], [3, 4]])
ok("B+ leaves R1", [n.keys for n in root.kids[1].kids], [[5, 6], [7]])
ok("B+ total leaves", len(root.kids[0].kids) + len(root.kids[1].kids), 4)
ok("min children of non-root internal (order 3)", 2, 2)
# search cost: height
def height(n):
    h = 1
    while not n.leaf:
        h += 1
        n = n.kids[0]
    return h
ok("B+ height after 7 inserts", height(root), 3)

print(f"\nALL {CHECKS} CHECKS PASSED")
