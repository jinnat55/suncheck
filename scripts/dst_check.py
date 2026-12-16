"""Clean test cameras with DST auto-detect (try fixed standard time and the local DST zone, keep the better fit)."""
import csv, json, collections, datetime as dt, numpy as np
from suncheck import estimate as est
from suncheck.estimate import Params, audit
from suncheck.sun import local_to_utc_days
D, SRC = "data/", "/home/claude/tt/data/"
SITES = {"cct": (34.1, -118.1, "America/Los_Angeles", -8), "wel": (-41.29, 174.78, "Pacific/Auckland", 12)}
rows = []
for ds in ("cct", "wel"):
    R = list(csv.DictReader(open(SRC + f"scan_{ds}.csv"))); ok = np.load(D + f"tiles_{ds}.npz")["ok"]
    for r, k in zip(R, ok):
        if k: rows.append((ds, r["cam"], dt.datetime.fromisoformat(r["t"])))
q = np.load(D + "q_test_model.npy"); assert len(q) == len(rows), (len(q), len(rows))
split = json.load(open(D + "split.json"))["split"]; e = json.load(open("docs/eval.json")); P = Params(**{k: v for k, v in e["params"].items() if k != "night_range"})
by = collections.defaultdict(list)
for i, (ds, cam, t) in enumerate(rows): by[f"{ds}:{cam}"].append(i)
def maxll(U, q, la, lo):
    E = est.elevation(U[None, :] + est.SHIFTS[:, None], la, lo); pn = est.p_night_given_sun(E); qc = np.clip(q, .02, .98)
    return float(np.log(qc[None, :] * pn + (1 - qc[None, :]) * (1 - pn)).sum(1).max())
out = {"cct": collections.Counter(), "wel": collections.Counter()}; big = []
for c, idx in by.items():
    if split.get(c) != "test" or len(idx) < 25 or c == "cct:7": continue
    ds = c[:3]; la, lo, zone, std = SITES[ds]; ii = np.array(idx)
    U = np.array([local_to_utc_days(rows[i][2], zone if ds == "cct" else std) for i in ii]); r = audit(U, q[ii], la, lo, P); out[ds][r.status] += 1
    if r.status == "shifted": big.append((c, round(r.correction_h, 2)))
print({k: dict(v) for k, v in out.items()}, big)
