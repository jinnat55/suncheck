"""Train the night detector, choose refusal thresholds on TRAIN cameras only, report results on held-out TEST cameras."""
import csv, json, sys, itertools, collections, datetime as dt
import numpy as np
from sklearn.ensemble import RandomForestClassifier
sys.path.insert(0, "/home/claude/suncheck")
from suncheck.sun import local_to_utc_days, elevation
from suncheck.features import features, NAMES
import suncheck.estimate as est
from suncheck.estimate import Params, audit, circ

D = "/home/claude/suncheck/data/"
SRC = "/home/claude/tt/data/"
SITES = {"cct": (34.1, -118.1, "America/Los_Angeles"), "wel": (-41.29, 174.78, 12)}   # Caltech cameras follow daylight saving; Wellington ones do not
EP = dt.datetime(2000, 1, 1)

rows, tiles = [], []
for ds in ("cct", "wel"):
    R = list(csv.DictReader(open(SRC + f"scan_{ds}.csv")))
    z = np.load(D + f"tiles_{ds}.npz"); T, ok = z["tiles"], z["ok"]
    la, lo, tz = SITES[ds]
    for r, t, k in zip(R, T, ok):
        if not k: continue
        t0 = dt.datetime.fromisoformat(r["t"])
        rows.append(dict(ds=ds, cam=r["cam"], t=t0, U=local_to_utc_days(t0, tz), lat=la, lon=lo, url=r["url"]))
        tiles.append(t)
X = np.array([features(t) for t in tiles]); print("images", len(rows), "features", X.shape)
E = np.array([float(elevation(r["U"], r["lat"], r["lon"])) for r in rows])
cam_key = np.array([f"{r['ds']}:{r['cam']}" for r in rows])
hour12_cct = np.array([r["ds"] == "cct" and r["t"].hour == 12 for r in rows])   # contaminated by the AM/PM bug
BROKEN = {"cct:7"}                                                               # clock verified wrong by eye
usable = ~hour12_cct & ~np.isin(cam_key, list(BROKEN))
label_ok = usable & ((E < -8) | (E > 12))
cams = sorted({k for k in cam_key})
split = {c: ("train" if i % 2 == 0 else "test") for i, c in enumerate(cams)}
is_train = np.array([split[c] == "train" for c in cam_key]); is_test = ~is_train
print("train cams", sum(v == "train" for v in split.values()), "test cams", sum(v == "test" for v in split.values()))

def fit(mask):
    m = RandomForestClassifier(40, max_depth=8, min_samples_leaf=15, random_state=0, n_jobs=2)
    return m.fit(X[mask & label_ok], (E[mask & label_ok] < 0))
model = fit(is_train)
q = model.predict_proba(X)[:, 1]

# ---- image-level accuracy on held-out cameras (confident day/night only)
m = is_test & label_ok
acc = ((q[m] > .5) == (E[m] < 0)).mean()
sat_only = ((X[m, 0] < 3) == (E[m] < 0)).mean()
print(f"held-out image accuracy: forest {acc:.3f} | colour-only baseline {sat_only:.3f}")
per_ds = {ds: float(((q[m & (np.array([r['ds'] for r in rows]) == ds)] > .5) == (E[m & (np.array([r['ds'] for r in rows]) == ds)] < 0)).mean()) for ds in ("cct", "wel")}
print("per dataset", per_ds)

# ---- out-of-fold probabilities for the TRAIN cameras (to pick thresholds without peeking at test cameras)
tr_cams = [c for c in cams if split[c] == "train"]
A = {c for i, c in enumerate(tr_cams) if i % 2 == 0}
fa = np.isin(cam_key, list(A)); fb = is_train & ~fa
q_oof = q.copy()
mA = fit(is_train & ~fa); mB = fit(is_train & ~fb)
q_oof[fa] = mA.predict_proba(X[fa])[:, 1]; q_oof[fb] = mB.predict_proba(X[fb])[:, 1]

by = collections.defaultdict(list)
for i, k in enumerate(cam_key):
    if usable[i]: by[k].append(i)

def simulate(cam_list, qq, params, n, seeds=3, inject=True):
    rng = np.random.default_rng(1); out = []
    for c in cam_list:
        idx = by[c]
        if len(idx) < n: continue
        for _ in range(seeds):
            ii = rng.choice(idx, n, replace=False)
            true = rng.integers(-72, 72) * 10 / 60 if inject else 0.0           # hours the clock is wrong by
            U = np.array([rows[i]["U"] for i in ii]) - true / 24                # recorded clock = truth - error
            r = audit(U, qq[ii], rows[ii[0]]["lat"], rows[ii[0]]["lon"], params)
            err = None if r.status == "unsure" else abs(circ(r.correction_h - true))
            out.append(err)
    return out

def score(out):
    ans = [e for e in out if e is not None]
    if not out: return 0.0, 0.0, float('nan')
    return len(ans) / len(out), (float(np.mean(np.array(ans) > 1.5)) if ans else 0.0), (float(np.median(ans)) if ans else float('nan'))

# calibrate the sun model (twilight threshold / width) on TRAIN cameras, clean data, out-of-fold probabilities
tr_idx = np.where(is_train & usable)[0]
sel = tr_idx[::3]
Us = np.array([rows[i]['U'] for i in sel]); Es = E[sel]; qs = np.clip(q_oof[sel], .02, .98)
bestc = None
for th in range(-12, 9):
    for w in (2, 4, 6, 8):
        for eps in (0.02, 0.04, 0.08):
            est.SUN_TH, est.SUN_W, est.SUN_EPS = th, w, eps
            pn = est.p_night_given_sun(Es)
            ll = np.log(qs * pn + (1 - qs) * (1 - pn)).sum()
            if bestc is None or ll > bestc[0]: bestc = (ll, th, w, eps)
est.SUN_TH, est.SUN_W, est.SUN_EPS = bestc[1:]
print("calibrated sun model (threshold deg, width deg, eps):", bestc[1:])
best = None
for beta, mc, mm in itertools.product((0.25, 0.4, 0.6, 1.0), (0.7, 0.8, 0.85, 0.9, 0.95), (0.2, 0.25, 0.3, 0.35, 0.4)):
    p = Params(beta=beta, min_conf=mc, max_mismatch=mm)
    a, w, _ = score(simulate(tr_cams, q_oof, p, 40))
    if w <= 0.02 and (best is None or a > best[0]): best = (a, beta, mc, mm, w)
print("chosen on train cameras (n=40 photos):", best)
P = Params(beta=best[1], min_conf=best[2], max_mismatch=best[3])

# ---- held-out TEST cameras
te_cams = [c for c in cams if split[c] == "test"]
res = {"sun_model": dict(threshold_deg=est.SUN_TH, width_deg=est.SUN_W, eps=est.SUN_EPS), "params": P.__dict__ | {"night_range": list(P.night_range)}, "image_accuracy": float(acc), "colour_only_accuracy": float(sat_only),
       "image_accuracy_by_dataset": per_ds, "n_train_cams": len(tr_cams), "n_test_cams": len(te_cams), "by_n": {}}
for n in (100, 40, 20):
    ev = collections.defaultdict(list)
    for ds in ("cct", "wel", "all"):
        cl = [c for c in te_cams if ds == "all" or c.startswith(ds)]
        out = simulate(cl, q, P, n, seeds=5)
        a, w, med = score(out); ans = np.array([e for e in out if e is not None])
        res["by_n"].setdefault(str(n), {})[ds] = dict(trials=len(out), answered=float(a), wrong_over_1p5h=float(w), median_err_h=float(med) if ans.size else None,
                                                   within_1h=float((ans <= 1).mean()) if ans.size else None, p90_err_h=float(np.percentile(ans, 90)) if ans.size else None)
        print(f"n={n:3d} {ds:3s} trials={len(out):3d} answered={a:.2f} wrong(>1.5h)={w:.3f} median={med:.2f}h within1h={res['by_n'][str(n)][ds]['within_1h']}")
# clean data, nothing injected: how often does the tool cry wolf?
fa_stat = collections.Counter(); detail = []
for c in te_cams:
    idx = by[c]
    if len(idx) < 25: continue
    ii = np.array(idx); r = audit(np.array([rows[i]["U"] for i in ii]), q[ii], rows[ii[0]]["lat"], rows[ii[0]]["lon"], P)
    fa_stat[r.status] += 1
    if r.status == "shifted": detail.append((c, r.correction_h, r.confidence))
res["clean_run"] = dict(fa_stat); res["clean_run_flagged"] = detail
print("no injection, test cameras:", dict(fa_stat), detail)
json.dump(res, open("/home/claude/suncheck/docs/eval.json", "w"), indent=1)

# ---- final model for the app = trained on ALL usable cameras
final = fit(np.ones(len(rows), bool))
def tree(t):
    T = t.tree_
    return dict(f=T.feature.tolist(), t=[round(float(x), 4) for x in T.threshold], l=T.children_left.tolist(), r=T.children_right.tolist(),
                v=[round(float(v[0][1] / v[0].sum()), 4) for v in T.value])
json.dump(dict(features=NAMES, trees=[tree(e) for e in final.estimators_], params=res["params"], sun_model=res["sun_model"]), open("/home/claude/suncheck/web/model.json", "w"), separators=(",", ":"))
np.save(D + "q_test_model.npy", q)
json.dump(dict(cams=cams, split=split), open(D + "split.json", "w"))
print("model.json bytes", len(open("/home/claude/suncheck/web/model.json").read()))
import joblib
joblib.dump(final, D + "forest_final.joblib")
