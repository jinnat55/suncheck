import csv, json, sys, datetime as dt, collections
import numpy as np
sys.path.insert(0, "/home/claude/suncheck")
from suncheck.sun import local_to_utc_days
from suncheck.estimate import audit, circ, Params
import suncheck.estimate as est
est.SUN_TH, est.SUN_W, est.SUN_EPS = 0, 2, 0.02
q = np.load("data/q_test_model.npy"); sp = json.load(open("data/split.json"))["split"]
P = Params(**{k: v for k, v in json.load(open("docs/eval.json"))["params"].items() if k != "night_range"})
SITES = {"cct": (34.1, -118.1, "America/Los_Angeles"), "wel": (-41.29, 174.78, 12)}
rows = []
for ds in ("cct", "wel"):
    for r in csv.DictReader(open(f"/home/claude/tt/data/scan_{ds}.csv")):
        rows.append((ds, r["cam"], dt.datetime.fromisoformat(r["t"]), r["url"]))
ok = np.concatenate([np.load(f"data/tiles_{ds}.npz")["ok"] for ds in ("cct", "wel")])
by = collections.defaultdict(list)
for i, (ds, c, t, u) in enumerate(rows):
    if ok[i] and not (ds == "cct" and t.hour == 12): by[(ds, c)].append(i)
out = []
for (ds, c), idx in by.items():
    if len(idx) < 60: continue
    la, lo, tz = SITES[ds]
    U = np.array([local_to_utc_days(rows[i][2], tz) for i in idx]); r = audit(U, q[idx], la, lo, P)
    out.append((ds, c, len(idx), r.status, r.correction_h, r.confidence, sp[f"{ds}:{c}"], rows[idx[0]][2].date(), rows[idx[-1]][2].date()))
for o in sorted(out, key=lambda x: -x[2])[:25]: print(o)
print(len(out))
print("---- wellington")
for o in sorted([o for o in out if o[0]=="wel"], key=lambda x: -x[2])[:8]: print(o)
print("---- cam 7 by month")
idx = [i for i, (ds, c, t, u) in enumerate(rows) if ds == "cct" and c == "7" and ok[i] and t.hour != 12]
print(len(idx))
mon = collections.defaultdict(list)
for i in idx: mon[rows[i][2].strftime("%Y-%m")].append(i)
for m, v in sorted(mon.items()):
    la, lo, tz = SITES["cct"]
    U = np.array([local_to_utc_days(rows[i][2], tz) for i in v]); r = audit(U, q[v], la, lo, Params(min_images=8, min_conf=0.8, max_mismatch=0.4))
    print(m, len(v), r.status, r.correction_h, round(r.confidence, 2), round(r.mismatch, 2), r.reason[:50])
