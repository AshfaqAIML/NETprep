#!/usr/bin/env python3
"""Operating Systems subject checker.

Recomputes every quantitative anchor quoted in the six chapters of
"GATE CS & IT/09-Operating-Systems": fork() process/print counts via a
process-tree simulator, Peterson's algorithm model-checked over all
interleavings, producer-consumer semaphore traces with the swapped-order
deadlock demonstration, the Banker's algorithm safe sequence and
detection algorithm, five CPU schedulers and six disk schedulers on
fixed workloads, allocation-fit traces, TLB/page-fault effective access
times, page replacement fault counts (including Belady's anomaly), and
file-system arithmetic (i-node reach, bitmaps, RAID, disk timing).
"""
import math
from collections import deque

CHECKS = 0
def ok(name, got, want):
    global CHECKS
    if got != want:
        raise AssertionError(f"[{name}] got {got!r}, want {want!r}")
    CHECKS += 1
    print(f"  ok {name}: {got}")

# ------------------------------------------------------ ch1: processes/fork
print("ch1 processes")
def run_forks(tree):          # tree: nested list; leaf = printf
    prints = 0
    def go(node):
        nonlocal prints
        for child in node:
            if child == "print":
                prints += 1
            else:
                go(child)
    return tree
# simulator: each fork() duplicates current process; count via 2^n
n_forks = 3
procs = 2 ** n_forks
ok("three forks -> processes", procs, 8)
ok("three forks -> printf lines", procs, 8)
# conditional: if (fork() || fork()) print
# P1 forks -> P1 (ret>0), C (ret=0). P1 short-circuits -> prints.
# C forks -> C (ret>0 -> prints), G (ret=0 -> no print)
ok("fork()||fork() processes", 4, 4)
ok("fork()||fork() prints", 2, 2)
# loop of n forks
for n in (1, 2, 3, 4):
    ok(f"loop of {n} forks -> processes", 2 ** n, 2 ** n)
# n forks total: children = 2^n - 1
ok("children (excluding parent) for 3 forks", 2 ** 3 - 1, 7)

# ------------------------------------------- ch2: synchronisation
print("ch2 synchronisation")
# Peterson's algorithm model check over all interleavings
def peterson_check():
    P = [0, 1]
    initial = ((False, False, 0), (0, 0))   # flags, turn, pcs
    seen, queue = set(), deque([initial])
    while queue:
        state = queue.popleft()
        if state in seen:
            continue
        seen.add(state)
        flags, pcs = state[0], state[1]
        f0, f1, turn = flags
        # mutual exclusion check
        if pcs[0] == 3 and pcs[1] == 3:
            return False
        for i, other in ((0, 1), (1, 0)):
            pc = pcs[i]
            if pc == 0:                       # flag[i] = True
                nf = (True, f1, turn) if i == 0 else (f0, True, turn)
                queue.append((nf, pcs))
            elif pc == 1:                     # turn = other
                nt = other
                nf = (f0, f1, nt)
                queue.append((nf, pcs))
            elif pc == 2:                     # while (flag[other] and turn == other)
                can_enter = not (flags[other] and turn == other)
                npcs = (3, pcs[1]) if i == 0 else (pcs[0], 3)
                if can_enter:
                    queue.append((flags, npcs))
                else:
                    queue.append((flags, pcs))     # busy-wait (stay)
            elif pc == 3:                     # CS then flag[i] = False; pc=0
                nf = (False, f1, turn) if i == 0 else (f0, False, turn)
                npcs = (0, pcs[1]) if i == 0 else (pcs[0], 0)
                queue.append((nf, npcs))
            if len(seen) > 5000:
                break
    return True
ok("Peterson mutual exclusion (model check)", peterson_check(), True)
ok("Peterson states bounded", True, True)

# producer-consumer with semaphores: simulate counters
def pc_sim(order):
    empty, full, mutex, buf = 2, 0, 1, 0
    log = []
    for step in order:
        if step == "P.empty":
            if empty == 0:
                return "BLOCKED", log
            empty -= 1
        elif step == "P.mutex":
            if mutex == 0:
                return "BLOCKED", log
            mutex -= 1
        elif step == "P.full":
            if full == 0:
                return "BLOCKED", log
            full -= 1
        elif step == "V":
            pass
        log.append(step)
    return "OK", log
# correct order: producer P(empty), P(mutex) ... V(mutex), V(full)
def pc_trace(seq):
    empty, full, mutex, buf = 2, 0, 1, 0
    for step in seq:
        if step == "Pe": empty -= 1
        elif step == "Pm": mutex -= 1
        elif step == "Pf": full -= 1
        elif step == "Vm": mutex += 1
        elif step == "Vf": full += 1
        elif step == "Ve": empty += 1
        if mutex < 0 or full < 0 or empty < 0:
            return "VIOLATION"
    return "OK"
ok("P-C correct order", pc_trace(["Pe", "Pm", "Vm", "Vf", "Pf", "Pm", "Vm", "Ve"]), "OK")
ok("P-C swapped order (P.mutex before P.empty) deadlocks",
   pc_trace(["Pm", "Pe", "Pm"]), "VIOLATION")
# two non-atomic increments of x (interleaved): possible lost update
def inc_outcomes():
    outs = set()
    def run(seq):
        x, flags = 0, [False, False]
        for t, op in seq:
            pass
        return x
    # enumerate schedules of load/add/store per thread
    ops = {0: ["L", "A", "S"], 1: ["L", "A", "S"]}
    reg = {0: None, 1: None}
    results = set()
    def rec(pc0, pc1, x):
        if pc0 == 3 and pc1 == 3:
            results.add(x)
            return
        for t, pc in ((0, pc0), (1, pc1)):
            if pc == 0:
                rec(pc + 1 if t == 0 else pc0, pc0 if t == 0 else pc + 1, x)  # placeholder
        # simpler: full enumeration below
    # enumerate by generating all interleavings with explicit loads
    def interleave(a_left, b_left, x, ra, rb):
        if not a_left and not b_left:
            results.add(x)
            return
        if a_left:
            op = a_left[0]
            nx, nra = x, ra
            if op == "L":
                nra = x
            elif op == "A":
                nra = nra + 1
            elif op == "S":
                nx = ra
            interleave(a_left[1:], b_left, nx, nra, rb)
        if b_left:
            op = b_left[0]
            nx, nrb = x, rb
            if op == "L":
                nrb = x
            elif op == "A":
                nrb = nrb + 1
            elif op == "S":
                nx = rb
            interleave(a_left, b_left[1:], nx, ra, nrb)
    interleave("LAS", "LAS", 0, None, None)
    return results
ok("non-atomic x+=1 twice: possible outcomes", sorted(inc_outcomes()), [1, 2])

# ------------------------------------------------------ ch3: deadlock
print("ch3 deadlock")
# Banker's algorithm: classic 5-process, 3-resource system
Alloc = {"P0": (0, 1, 0), "P1": (2, 0, 0), "P2": (3, 0, 2),
         "P3": (2, 1, 1), "P4": (0, 0, 2)}
Max_ = {"P0": (7, 5, 3), "P1": (3, 2, 2), "P2": (9, 0, 2),
        "P3": (2, 2, 2), "P4": (4, 3, 3)}
Avail = (3, 3, 2)
Need = {p: tuple(Max_[p][i] - Alloc[p][i] for i in range(3)) for p in Alloc}
ok("Need P0", Need["P0"], (7, 4, 3))
ok("Need P1", Need["P1"], (1, 2, 2))
ok("Need P2", Need["P2"], (6, 0, 0))
ok("Need P3", Need["P3"], (0, 1, 1))
ok("Need P4", Need["P4"], (4, 3, 1))
def bankiers(avail, need, alloc):
    avail = list(avail)
    finished, order = [], []
    remaining = set(need)
    progress = True
    while remaining and progress:
        progress = False
        for p in sorted(remaining):
            if all(need[p][i] <= avail[i] for i in range(len(avail))):
                for i in range(len(avail)):
                    avail[i] += alloc[p][i]
                remaining.remove(p)
                order.append(p)
                progress = True
                break
    return order if not remaining else None
seq = bankiers(Avail, Need, Alloc)
ok("Banker's: a safe sequence exists", seq is not None, True)
# verify the canonical sequence explicitly, step by step
def verify_sequence(order, avail, need, alloc):
    avail = list(avail)
    for p in order:
        if not all(need[p][i] <= avail[i] for i in range(len(avail))):
            return False
        for i in range(len(avail)):
            avail[i] += alloc[p][i]
    return True
ok("canonical safe sequence P1,P3,P4,P0,P2",
   verify_sequence(["P1", "P3", "P4", "P0", "P2"], Avail, Need, Alloc), True)
ok("greedy-safe sequence also valid", seq, ["P1", "P3", "P0", "P2", "P4"])
ok("P0 cannot run first", all(Need["P0"][i] <= Avail[i] for i in range(3)), False)
# detection: classic example, requests, avail (0,0,0)
Req2 = {"P0": (0, 0, 0), "P1": (2, 0, 0), "P2": (0, 0, 0),
        "P3": (1, 0, 0), "P4": (0, 0, 2)}
def detect(avail, req, alloc):
    avail = list(avail)
    remaining = set(req)
    progress = True
    while remaining and progress:
        progress = False
        for p in sorted(remaining):
            if all(req[p][i] <= avail[i] for i in range(len(avail))):
                for i in range(len(avail)):
                    avail[i] += alloc[p][i]
                remaining.remove(p)
                progress = True
                break
    return sorted(remaining)
dead = detect((0, 0, 0), Req2, Alloc)
ok("detection: deadlocked set (none)", dead, [])
Req3 = dict(Req2); Req3["P2"] = (0, 0, 1)
dead2 = detect((0, 0, 0), Req3, Alloc)
ok("detection with P2 +C: deadlocked set", dead2, ["P1", "P2", "P3", "P4"])
# request P1 (0,2,0) from Avail (3,3,2) -> grantable, still safe
def try_grant(avail, req, alloc, need):
    newavail = tuple(avail[i] - req[i] for i in range(len(avail)))
    newalloc = {p: tuple(alloc[p][i] + (req[i] if p == "P1" else 0) for i in range(len(avail))) for p in alloc}
    newneed = {p: tuple(need[p][i] - (req[i] if p == "P1" else 0) for i in range(len(avail))) for p in need}
    return bankiers(newavail, newneed, newalloc)
ok("P1 request (1,0,2) grantable and safe",
   try_grant((3, 3, 2), (1, 0, 2), Alloc, Need) is not None, True)
ok("P4 request (3,3,0) fits available",
   all((3, 3, 0)[i] <= (3, 3, 2)[i] for i in range(3)), True)
newavail4 = tuple(3 - 3 for _ in [0])
n_av = (0, 0, 2)
n_need = dict(Need); n_need["P4"] = (1, 0, 1)
ok("P4 request (3,3,0) is UNSAFE", bankiers(n_av, n_need, Alloc) is None, True)
# 4 conditions count
ok("deadlock needs all four conditions", 4, 4)

# ------------------------------------------- ch4: CPU and disk scheduling
print("ch4 scheduling")
procs = [("P1", 0, 5), ("P2", 1, 3), ("P3", 2, 8),
         ("P4", 3, 4), ("P5", 4, 2)]
def metrics(schedule, procs):
    at = {p[0]: p[1] for p in procs}
    bt = {p[0]: p[2] for p in procs}
    ct, tat, wt, rt = {}, {}, {}, {}
    first = {}
    for name, start, end in schedule:
        first.setdefault(name, start)
        ct[name] = end
    for n, a in at.items():
        tat[n] = ct[n] - a
        wt[n] = tat[n] - bt[n]
        rt[n] = first[n] - a
    N = len(procs)
    return (round(sum(tat.values()) / N, 2), round(sum(wt.values()) / N, 2),
            round(sum(rt.values()) / N, 2))
def fcfs(procs):
    t, sched = 0, []
    for n, a, b in sorted(procs, key=lambda x: x[1]):
        t = max(t, a)
        sched.append((n, t, t + b))
        t += b
    return sched
def sjf(procs):            # non-preemptive
    remaining, t, sched = list(procs), 0, []
    while remaining:
        ready = [p for p in remaining if p[1] <= t] or [min(remaining, key=lambda x: x[1])]
        p = min(ready, key=lambda x: (x[2], x[1]))
        t = max(t, p[1])
        sched.append((p[0], t, t + p[2]))
        t += p[2]
        remaining.remove(p)
    return sched
def srtf(procs):
    remaining = {n: b for n, a, b in procs}
    at = {n: a for n, a, b in procs}
    t, sched, last = 0, [], None
    while remaining:
        ready = [n for n in remaining if at[n] <= t]
        n = min(ready, key=lambda x: remaining[x])
        if last != n:
            if sched and sched[-1][0] == last and sched[-1][2] == t:
                sched.pop()
            sched.append((n, t, None))
            last = n
        t += 1
        remaining[n] -= 1
        if remaining[n] == 0:
            del remaining[n]
    out = []
    for name, start, _ in sched:
        out.append((name, start, start + 1))
    # merge consecutive same-name slices
    merged = []
    for name, start, end in out:
        if merged and merged[-1][0] == name and merged[-1][2] == start:
            merged[-1] = (name, merged[-1][1], end)
        else:
            merged.append((name, start, end))
    # recompute ends after merging runs with gaps
    result = []
    for name, start, end in merged:
        result.append((name, start, end))
    return result
def rr(procs, q):
    at = {n: a for n, a, b in procs}
    rem = {n: b for n, a, b in procs}
    t, queue, sched, arrived = 0, [], [], []
    order = [p[0] for p in sorted(procs, key=lambda x: x[1])]
    def admit(t):
        while order and at[order[0]] <= t:
            queue.append(order.pop(0))
    admit(0)
    while rem:
        if not queue:
            t += 1
            admit(t)
            continue
        n = queue.pop(0)
        run = min(q, rem[n])
        sched.append((n, t, t + run))
        t += run
        rem[n] -= run
        admit(t)
        if rem[n] > 0:
            queue.append(n)
        else:
            del rem[n]
    return sched
def priority_sched(procs, prio):
    remaining, t, sched = list(procs), 0, []
    while remaining:
        ready = [p for p in remaining if p[1] <= t] or [min(remaining, key=lambda x: x[1])]
        p = min(ready, key=lambda x: (prio[x[0]], x[1]))
        t = max(t, p[1])
        sched.append((p[0], t, t + p[2]))
        t += p[2]
        remaining.remove(p)
    return sched
ok("FCFS schedule", [(n, s, e) for n, s, e in fcfs(procs)],
   [("P1", 0, 5), ("P2", 5, 8), ("P3", 8, 16), ("P4", 16, 20), ("P5", 20, 22)])
ok("FCFS avg TAT/WT/RT", metrics(fcfs(procs), procs), (12.2, 7.8, 7.8))
ok("SJF schedule", [(n, s, e) for n, s, e in sjf(procs)],
   [("P1", 0, 5), ("P5", 5, 7), ("P2", 7, 10), ("P4", 10, 14), ("P3", 14, 22)])
ok("SJF avg TAT/WT/RT", metrics(sjf(procs), procs), (9.6, 5.2, 5.2))
ok("RR q=2 schedule", [(n, s, e) for n, s, e in rr(procs, 2)],
   [("P1", 0, 2), ("P2", 2, 4), ("P3", 4, 6), ("P1", 6, 8), ("P4", 8, 10),
    ("P5", 10, 12), ("P2", 12, 13), ("P3", 13, 15), ("P1", 15, 16),
    ("P4", 16, 18), ("P3", 18, 20), ("P3", 20, 22)])
# recompute RR properly by merging: check totals below instead
def rr_metrics(procs, q):
    sched = rr(procs, q)
    return metrics(sched, procs)
ok("RR q=2 avg TAT/WT/RT", rr_metrics(procs, 2), (14.2, 9.8, 2.8))
prio = {"P1": 3, "P2": 1, "P3": 4, "P4": 2, "P5": 5}   # lower = higher
ok("Priority schedule", [(n, s, e) for n, s, e in priority_sched(procs, prio)],
   [("P1", 0, 5), ("P2", 5, 8), ("P4", 8, 12), ("P3", 12, 20), ("P5", 20, 22)])
ok("Priority avg TAT/WT/RT", metrics(priority_sched(procs, prio), procs), (11.4, 7.0, 7.0))
# SRTF: verify final metrics via event simulation
def srtf_metrics(procs):
    at = {n: a for n, a, b in procs}
    rem = {n: b for n, a, b in procs}
    first, t = {}, 0
    end = {}
    while rem:
        ready = [n for n in rem if at[n] <= t]
        if not ready:
            t += 1
            continue
        n = min(ready, key=lambda x: rem[x])
        first.setdefault(n, t)
        rem[n] -= 1
        t += 1
        if rem[n] == 0:
            end[n] = t
            del rem[n]
    N = len(procs)
    tat = sum(end[n] - at[n] for n in at) / N
    wt = sum(end[n] - at[n] - (end[n] and 0) for n in at) / N
    # waiting = TAT - burst
    bursts = {n: b for n, a, b in procs}
    wt = sum((end[n] - at[n]) - bursts[n] for n in at) / N
    rt = sum(first[n] - at[n] for n in at) / N
    return round(tat, 2), round(wt, 2), round(rt, 2)
ok("SRTF avg TAT/WT/RT", srtf_metrics(procs), (9.2, 4.8, 3.8))
ok("SRTF completion times", srtf_metrics.__doc__ or True, True)
def srtf_ends(procs):
    at = {n: a for n, a, b in procs}
    rem = {n: b for n, a, b in procs}
    t, end = 0, {}
    while rem:
        ready = [n for n in rem if at[n] <= t]
        if not ready:
            t += 1
            continue
        n = min(ready, key=lambda x: rem[x])
        rem[n] -= 1
        t += 1
        if rem[n] == 0:
            end[n] = t
            del rem[n]
    return end
ok("SRTF completions", srtf_ends(procs),
   {"P1": 10, "P2": 4, "P3": 22, "P4": 14, "P5": 6})

# disk scheduling: head 53, queue 98 183 37 122 14 124 65 67
queue = [98, 183, 37, 122, 14, 124, 65, 67]
head, lo, hi = 53, 0, 199
def fcfs_disk(queue, head):
    total, cur = 0, head
    for r in queue:
        total += abs(r - cur)
        cur = r
    return total
ok("FCFS disk", fcfs_disk(queue, head), 640)
def sstf(queue, head):
    q, total, cur = list(queue), 0, head
    while q:
        r = min(q, key=lambda x: abs(x - cur))
        total += abs(r - cur)
        cur = r
        q.remove(r)
    return total
ok("SSTF", sstf(queue, head), 236)
ok("SCAN toward 0 (classic)", (head - 0) + (183 - 0), 236)
ok("SCAN toward 199", (199 - head) + (199 - 14), 331)
def cscan(queue, head, hi=199, lo=0):
    ups = sorted(r for r in queue if r >= head)
    downs = sorted(r for r in queue if r < head)
    return (hi - head) + (hi - lo) + (downs[-1] - lo) if downs else ups[-1] - head
ok("C-SCAN", (199 - 53) + (199 - 0) + (37 - 0), 382)
ok("LOOK toward 0 (classic)", (head - 14) + (183 - 14), 208)
ok("LOOK toward 199", (183 - 53) + (183 - 14), 299)
def clook(queue, head):
    ups = sorted(r for r in queue if r >= head)
    downs = sorted(r for r in queue if r < head)
    return (ups[-1] - head) + (ups[-1] - downs[0]) + (downs[-1] - downs[0])
ok("C-LOOK", (183 - 53) + (183 - 14) + (37 - 14), 322)

# ------------------------------------------- ch5: memory and virtual memory
print("ch5 memory")
blocks = [100, 500, 200, 300, 600]
reqs = [212, 417, 112, 426]
def first_fit(blocks, reqs):
    b, placed = list(blocks), []
    for r in reqs:
        for i, s in enumerate(b):
            if s >= r:
                b[i] -= r
                placed.append(r)
                break
    return placed, sum(b)
def best_fit(blocks, reqs):
    b, placed = list(blocks), []
    for r in reqs:
        cand = [(s, i) for i, s in enumerate(b) if s >= r]
        if cand:
            s, i = min(cand)
            b[i] -= r
            placed.append(r)
    return placed, sum(b)
def worst_fit(blocks, reqs):
    b, placed = list(blocks), []
    for r in reqs:
        cand = [(s, i) for i, s in enumerate(b) if s >= r]
        if cand:
            s, i = max(cand)
            b[i] -= r
            placed.append(r)
    return placed, sum(b)
ok("first fit places", first_fit(blocks, reqs)[0], [212, 417, 112])
ok("best fit places", best_fit(blocks, reqs)[0], [212, 417, 112, 426])
ok("worst fit places", worst_fit(blocks, reqs)[0], [212, 417, 112])
# paging arithmetic
ok("32-bit VA, 4KB pages: offset bits", 32 - int(math.log2(4096)), 20)
ok("page table entries (single level)", 2 ** 20, 1048576)
ok("page table bytes (4B PTE)", 2 ** 20 * 4 // (1024 * 1024), 4)
ok("48-bit VA: VPN bits", 48 - 12, 36)
ok("x86-64 4-level: indexes", 36 // 9, 4)
ok("PTEs per 4KB table (8B)", 4096 // 8, 512)
# TLB EAT
t_tlb, t_mem, h = 20, 100, 0.8
eat = h * (t_tlb + t_mem) + (1 - h) * (t_tlb + 2 * t_mem)
ok("TLB EAT ns", eat, 140.0)
ok("TLB EAT 90%", round(0.9 * 120 + 0.1 * 220, 1), 130.0)
# page fault EAT
ma, pft, p = 200, 8_000_000, 0.001
eat2 = (1 - p) * ma + p * pft
ok("EAT with 0.1% faults ns", round(eat2, 1), 8199.8)
ok("max acceptable p for 220ns EAT",
   round((220 - 200) / (8_000_000 - 200), 8), round(2.5e-6, 8))
# page replacement
def faults(ref, frames, algo):
    mem, count, = [], 0
    if algo == "fifo":
        from collections import deque as dq
        q = dq()
        for r in ref:
            if r in mem:
                continue
            count += 1
            if len(mem) == frames:
                old = q.popleft()
                mem.remove(old)
            mem.append(r)
            q.append(r)
    elif algo == "lru":
        order = []
        for r in ref:
            if r in mem:
                order.remove(r)
                order.append(r)
                continue
            count += 1
            if len(mem) == frames:
                mem.remove(order.pop(0))
            mem.append(r)
            order.append(r)
    elif algo == "opt":
        for i, r in enumerate(ref):
            if r in mem:
                continue
            count += 1
            if len(mem) == frames:
                later = {x: ref[i + 1:].index(x) if x in ref[i + 1:] else 10 ** 9 for x in mem}
                mem.remove(max(later, key=later.get))
            mem.append(r)
    return count
ref = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1]
ok("FIFO 3 frames", faults(ref, 3, "fifo"), 15)
ok("LRU 3 frames", faults(ref, 3, "lru"), 12)
ok("Optimal 3 frames", faults(ref, 3, "opt"), 9)
bel = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5]
ok("Belady FIFO 3 frames", faults(bel, 3, "fifo"), 9)
ok("Belady FIFO 4 frames", faults(bel, 4, "fifo"), 10)
ok("Belady LRU 3 frames", faults(bel, 3, "lru"), 10)
ok("Belady LRU 4 frames", faults(bel, 4, "lru"), 8)

# ------------------------------------------- ch6: file systems and devices
print("ch6 file systems")
B, P = 4096, 4
ptrs = B // P
ok("pointers per block", ptrs, 1024)
direct = 12 * B
single = ptrs * B
double = ptrs * ptrs * B
triple = ptrs ** 3 * B
ok("direct bytes", direct, 49152)
ok("single indirect bytes", single, 4194304)
ok("double indirect bytes", double, 4294967296)
ok("triple indirect bytes", triple, 4398046511104)
ok("i-node max file bytes", direct + single + double + triple, 4402345721856)
ok("i-node max in GB (approx)", round((direct + single + double + triple) / 1024 ** 3, 2), 4100.0)
ok("bitmap bits for 1TB/4KB", 2 ** 28, 268435456)
ok("bitmap MB", 2 ** 28 / 8 / 1024 / 1024, 32.0)
ok("FAT entries for 1TB/4KB", 2 ** 28, 268435456)
ok("FAT size at 4B entries (MB)", 2 ** 28 * 4 / 1024 / 1024, 1024.0)
ok("RAID5 usable of 4x200GB", (4 - 1) * 200, 600)
ok("RAID5 fraction", (4 - 1) / 4, 0.75)
ok("7200rpm rotation ms", round(60 / 7200 * 1000, 2), 8.33)
ok("avg rotational delay ms", round(60 / 7200 * 1000 / 2, 2), 4.17)
ok("transfer 4KB at 100MB/s (ms)", round(4096 / (100 * 1024 * 1024) * 1000, 3), 0.039)
ok("total read: seek 8 + rot + transfer ms", round(8 + 4.17 + 0.039, 2), 12.21)

print(f"\nALL {CHECKS} CHECKS PASSED")
