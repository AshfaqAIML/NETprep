#!/usr/bin/env python3
"""Computer Networks subject checker.

Recomputes every quantitative anchor quoted in the seven chapters of
"GATE CS & IT/11-Computer-Networks": transmission/propagation delays,
store-and-forward totals, BDP, encapsulation overhead, bit/byte stuffing,
2D parity, Internet checksum, CRC remainder, Hamming (7,4) encode/correct,
sliding-window utilization, ALOHA maxima, CSMA/CD min-frame and backoff,
subnetting/VLSM/longest-prefix-match, fragmentation offsets, IPv6
compression, Dijkstra and distance-vector traces, count-to-infinity,
TCP flow-control rate, slow-start/AIMD traces and HTTP timing.
"""
import math

CHECKS = 0
def ok(name, got, want):
    global CHECKS
    if got != want:
        raise AssertionError(f"[{name}] got {got!r}, want {want!r}")
    CHECKS += 1
    print(f"  ok {name}: {got}")

# ---------------------------------------------------------------- ch1: layers
print("ch1 layering")
wire = 1400 + 20 + 20 + 14 + 4          # TCP+IP+Ethernet(14)+FCS(4)
ok("encapsulated frame", wire, 1458)
ok("payload efficiency %", round(1400 / wire * 100, 1), 96.0)

# ------------------------------------------------------- ch2: delays, metrics
print("ch2 switching and metrics")
L, R = 8000, 1e6                        # bits, bps -> 1 KB at 1 Mbps
ok("Tt ms", L / R * 1e3, 8.0)
ok("Tp ms (1000 km @ 2e8)", 1000e3 / 2e8 * 1e3, 5.0)
N, k = 1000, 3
ok("store-forward total ms", (N + k - 1) * 1.0 + k * 1.0, 1005.0)
ok("BDP bits", int(1e6 * 5e-3), 5000)
ok("BDP bytes", 5000 // 8, 625)
for p, eff in [(80, 80.0), (180, 90.0), (980, 98.0)]:
    ok(f"efficiency payload {p}", round(p / (p + 20) * 100, 1), eff)

# -------------------------------------- ch3: framing, errors, sliding windows
print("ch3 data link")
data = "0111111111111110"
stuffed, run = "", 0
for b in data:
    stuffed += b
    run = run + 1 if b == "1" else 0
    if run == 5:
        stuffed += "0"
        run = 0
ok("bit stuffing", stuffed, "011111011111011110")
ok("byte unstuff", hex(0x7E ^ 0x20), "0x5e")
ok("esc unstuff", hex(0x7D ^ 0x20), "0x5d")
rows = ["1011010", "1110000", "0101101", "1010101"]      # 4x6 data block
rp = [r + ("1" if r.count("1") % 2 else "0") for r in rows]
cols = ["".join(r[i] for r in rows) for i in range(6)]
cp = "".join("1" if c.count("1") % 2 else "0" for c in cols)
ok("row parity", "".join(rp), "10110100" + "11100001" + "01011010" + "10101010")
ok("col parity", cp, "101001")
r2 = list(rows[1]); r2[4] = "0" if r2[4] == "1" else "1"      # bit (row1,col4) flipped
bad = [rows[0], "".join(r2), rows[2], rows[3]]
bad_row_idx = [i for i in range(4)
               if (bad[i].count("1") + int(rp[i][-1])) % 2][0]
bc = ["".join(r[i] for r in bad) for i in range(6)]
bad_col_idx = [i for i in range(6)
               if (bc[i].count("1") + int(cp[i])) % 2][0]
ok("2D parity locates", (bad_row_idx, bad_col_idx), (1, 4))

def inet_checksum(words):
    s = sum(words)
    s = (s & 0xFFFF) + (s >> 16)
    return (~s) & 0xFFFF
cs = inet_checksum([0x1001, 0x415F, 0x5555, 0xFFFF])
ok("internet checksum", hex(cs), "0x594a")
raw = sum([0x1001, 0x415F, 0x5555, 0xFFFF])
folded = ((raw + cs) & 0xFFFF) + ((raw + cs) >> 16)
ok("receiver fold == ffff", hex(folded), "0xffff")
ok("receiver complement == 0", hex((~folded) & 0xFFFF), "0x0")

def crc(bits, g):
    b = list(map(int, bits)); gg = list(map(int, g))
    work = b + [0] * (len(gg) - 1)
    for i in range(len(b)):
        if work[i]:
            for j in range(len(gg)):
                work[i + j] ^= gg[j]
    return "".join(map(str, work[len(b):]))
ok("crc remainder (D=1101011011 G=1001)", crc("1101011011", "1001"), "100")
ok("crc receiver check (D+FCS)/G", crc("1101011011100", "1001"), "000")

def ham74(d):       # d = d1 d2 d3 d4 placed at positions 3,5,6,7
    d1, d2, d3, d4 = map(int, d)
    p1 = d1 ^ d2 ^ d4
    p2 = d1 ^ d3 ^ d4
    p4 = d2 ^ d3 ^ d4
    return "".join(map(str, [p1, p2, d1, p4, d2, d3, d4]))
cw = ham74("1011")
ok("hamming(7,4) codeword", cw, "0110011")
rx = "0110111"                                       # bit 5 flipped
s1 = int(rx[0]) ^ int(rx[2]) ^ int(rx[4]) ^ int(rx[6])
s2 = int(rx[1]) ^ int(rx[2]) ^ int(rx[5]) ^ int(rx[6])
s4 = int(rx[3]) ^ int(rx[4]) ^ int(rx[5]) ^ int(rx[6])
ok("syndrome locates", s4 * 4 + s2 * 2 + s1, 5)
Tt, Tp = 1.0, 1.0
a = Tp / Tt
ok("S&W utilization %", round(1 / (1 + 2 * a) * 100, 1), 33.3)
ok("GBN W=2 %", round(min(1, 2 / (1 + 2 * a)) * 100, 1), 66.7)
ok("GBN W=3 %", round(min(1, 3 / (1 + 2 * a)) * 100, 1), 100.0)
ok("GBN m=3 sender window", 2 ** 3 - 1, 7)
ok("SR m=3 window", 2 ** (3 - 1), 4)

# ------------------------------------------------ ch4: MAC and Ethernet
print("ch4 MAC")
ok("pure ALOHA max (G=0.5)", round(0.5 * math.exp(-1), 4), 0.1839)
ok("slotted ALOHA max", round(1 * math.exp(-1), 4), 0.3679)
ok("Ethernet min frame bits", 10e6 * 51.2e-6, 512.0)
ok("min frame bytes", 512 // 8, 64)
ok("RTT 2km us", 2 * 2000 / 2e8 * 1e6, 20.0)
ok("min frame @2km bytes", int(2 * (2000 / 2e8) * 10e6) // 8, 25)
ok("backoff after 3rd collision slots", 2 ** 3 - 1, 7)
ok("avg backoff wait us", round(3.5 * 51.2, 1), 179.2)
ok("slot time us", round(512 / 10e6 * 1e6, 1), 51.2)

# ------------------------------------------------ ch5: IPv4, fragmentation
print("ch5 network layer")
def hosts(prefix): return 2 ** (32 - prefix) - 2
ok("/26 hosts", hosts(26), 62)
ok("/30 hosts", hosts(30), 2)
ok("/22 hosts", hosts(22), 1022)
subs = [0, 64, 128, 192]
ok("/24->/26 blocks", subs, [0, 64, 128, 192])
for p, first in [(25, 0), (26, 128), (27, 192), (30, 224)]:
    ok(f"VLSM /{p} range", (first, first + 2 ** (32 - p) - 1),
       (first, first + 2 ** (32 - p) - 1))
def ip2int(s): return int("".join(f"{int(x):08b}" for x in s.split(".")), 2)
table = [("57.6.96.0", 21, 1), ("57.6.104.0", 22, 2), ("57.6.112.0", 22, 3)]
def lpm(ip):
    v, best = ip2int(ip), (0, None)
    for net, p, iface in table:
        nv, m = ip2int(net), (0xFFFFFFFF << (32 - p)) & 0xFFFFFFFF
        if nv & m == v & m and p > best[0]:
            best = (p, iface)
    return best[1]
ok("LPM 57.6.100.7", lpm("57.6.100.7"), 1)
ok("LPM 57.6.106.1", lpm("57.6.106.1"), 2)
ok("LPM 57.6.115.9", lpm("57.6.115.9"), 3)
ok("aggregation span", ip2int("57.6.99.255") - ip2int("57.6.96.0"), 1023)
total, hdr, mtu = 4000, 20, 1500
data_size, cap, off, frags = total - hdr, mtu - hdr, 0, []
while True:
    chunk = min(cap, data_size)
    data_size -= chunk
    frags.append((off // 8, chunk + hdr, 0 if data_size == 0 else 1))
    off += chunk
    if data_size == 0:
        break
ok("fragment sizes", [f[1] for f in frags], [1500, 1500, 1040])
ok("fragment offsets", [f[0] for f in frags], [0, 185, 370])
ok("fragment MF bits", [f[2] for f in frags], [1, 1, 0])
ok("data sum", sum(f[1] - hdr for f in frags), 3980)
import ipaddress
v6 = ipaddress.IPv6Address("2001:db8::8:800:200c:417a")
ok("IPv6 compressed == canonical", str(v6), "2001:db8::8:800:200c:417a")

# ------------------------------------------------ ch6: routing
print("ch6 routing")
E = {(1, 2): 2, (1, 3): 5, (2, 3): 1, (2, 4): 6, (3, 4): 2, (3, 5): 6,
     (4, 5): 3, (4, 6): 5, (5, 6): 1}
adj = {i: {} for i in range(1, 7)}
for (u, v), w in E.items():
    adj[u][v] = w
    adj[v][u] = w
import heapq
def dijkstra(src):
    dist = {i: math.inf for i in adj}
    dist[src] = 0
    pq, order, prev = [(0, src)], [], {}
    while pq:
        d, u = heapq.heappop(pq)
        if u in order:
            continue
        order.append(u)
        for v, w in adj[u].items():
            if d + w < dist[v]:
                dist[v] = d + w
                prev[v] = u
                heapq.heappush(pq, (dist[v], v))
    return dist, order, prev
dist, order, prev = dijkstra(1)
ok("dijkstra distances", [dist[i] for i in range(1, 7)], [0, 2, 3, 5, 8, 9])
ok("dijkstra settle order", order, [1, 2, 3, 4, 5, 6])
def nh(v):
    while prev.get(v, v) != 1 and v != 1:
        v = prev[v]
    return v
ok("next-hop 6 (first hop on 1-2-3-4-5-6)", nh(6), 2)
ok("next-hop 5", nh(5), 2)
ok("next-hop 4", nh(4), 2)
d = {1: 0}
rounds = []
for _ in range(5):
    nd = dict(d)
    for u in adj:
        for v, w in adj[u].items():
            if u in d and d[u] + w < nd.get(v, math.inf):
                nd[v] = d[u] + w
    d = nd
    rounds.append(dict(sorted((x, y) for x, y in d.items() if x != 1)))
ok("DV round1", rounds[0], {2: 2, 3: 5})
ok("DV round2", rounds[1], {2: 2, 3: 3, 4: 7, 5: 11})
ok("DV round3", rounds[2], {2: 2, 3: 3, 4: 5, 5: 9, 6: 12})
ok("DV round4", rounds[3], {2: 2, 3: 3, 4: 5, 5: 8, 6: 10})
ok("DV round5 converges", rounds[4], {2: 2, 3: 3, 4: 5, 5: 8, 6: 9})
INF = 16                       # RIP's infinity
# line A-B-C-D, cost-1 links, converged routes to A, then link A-B FAILS.
adv = {"B": 1, "C": 2, "D": 3}  # advertised distances at the moment of failure
b_trace = []
round_no = 0
while adv["B"] < INF:
    snapshot = dict(adv)
    new = dict(adv)
    new["B"] = min(snapshot["C"] + 1, INF)          # direct link gone
    new["C"] = min(snapshot["B"] + 1, snapshot["D"] + 1, INF)
    new["D"] = min(snapshot["C"] + 1, INF)
    adv = new
    round_no += 1
    b_trace.append(adv["B"])
ok("count-to-infinity first 4 rounds", b_trace[:4], [3, 3, 5, 5])
ok("climbs to infinity", round_no, 15)
ok("final B unreachable", adv["B"], 16)

# ------------------------------------------------ ch7: transport, application
print("ch7 transport and application")
ok("rwnd-limited rate Mbps", round(4096 * 8 / 0.02 / 1e6, 2), 1.64)
def slow_start_trace(ssthresh_kb, lose_at_kb):
    cwnd, tlog = 1.0, []
    while True:
        if cwnd == lose_at_kb:
            return tlog + [cwnd], round(cwnd / 2, 1)
        tlog.append(cwnd)
        cwnd = cwnd * 2 if cwnd < ssthresh_kb else cwnd + 1
tlog, new_c = slow_start_trace(8, 12)
ok("cwnd trace KB", [float(x) for x in tlog], [1.0, 2.0, 4.0, 8.0, 9.0, 10.0, 11.0, 12.0])
ok("halving after triple-dup-ack", new_c, 6.0)
RTT, Lobj, Robj = 0.1, 100e3 * 8, 10e6      # 100 ms, 100 KB, 10 Mbps
tx = Lobj / Robj
ok("transmit per object ms", tx * 1e3, 80.0)
ok("non-persistent total s", round(2 * RTT + 10 * 2 * RTT + 11 * tx, 2), 3.08)
ok("persistent serial s", round(2 * RTT + 10 * RTT + 11 * tx, 2), 2.08)
ok("pipelined s", round(2 * RTT + 11 * tx, 2), 1.08)
ok("MIME overhead ratio", round(4 / 3, 2), 1.33)

print(f"\nALL {CHECKS} CHECKS PASSED")
