"""Build the demo cameras: 160x120 thumbnails + timestamps for a few real LILA cameras."""
import csv, io, json, sys, os, urllib.request, datetime as dt, collections, random
import numpy as np, joblib
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
sys.path.insert(0, "/home/claude/suncheck")
from suncheck.features import features
from suncheck.sun import local_to_utc_days
from suncheck.estimate import audit, Params
import suncheck.estimate as est
ev = json.load(open("docs/eval.json")); sm = ev["sun_model"]; est.SUN_TH, est.SUN_W, est.SUN_EPS = sm["threshold_deg"], sm["width_deg"], sm["eps"]
P = Params(**{k: v for k, v in ev["params"].items() if k != "night_range"})
model = joblib.load("data/forest_final.joblib")
OUT = "web/demo"; os.makedirs(OUT, exist_ok=True)
B = "https://storage.googleapis.com/public-datasets-lila/"
random.seed(4)

def thumb(url):
    for _ in range(3):
        try:
            im = Image.open(io.BytesIO(urllib.request.urlopen(url, timeout=40).read())).convert("RGB")
            return im.resize((240, 180), Image.BOX)
        except Exception: pass
def tile_of(th): return np.asarray(th.resize((80, 60), Image.BOX), dtype=np.uint8)

def rows_for(ds, cam):
    out = []
    src = "feat2.csv" if cam == "7" else f"scan_{ds}.csv"
    for r in csv.DictReader(open("/home/claude/tt/data/" + src)):
        if cam == "7":
            if r["ds"] != "cct7": continue
        elif r["cam"] != cam: continue
        t = dt.datetime.fromisoformat(r["t"])
        if ds == "cct" and t.hour == 12: continue          # these timestamps are corrupted by the AM/PM bug (see README)
        out.append((t, r["url"]))
    return sorted(out)

SPEC = [("cct", "7", 330), ("cct", "120", 110), ("wel", "106", 72)]
SITE = {"cct": dict(lat=34.1, lon=-118.1, tz="America/Los_Angeles", dst=True), "wel": dict(lat=-41.29, lon=174.78, tz="Pacific/Auckland", dst=False)}
demo = []
for ds, cam, n in SPEC:
    R = rows_for(ds, cam)
    if len(R) > n: R = [R[i] for i in sorted(random.sample(range(len(R)), n))]
    with ThreadPoolExecutor(24) as ex: T = list(ex.map(lambda r: thumb(r[1]), R))
    photos = []
    for k, ((t, url), th) in enumerate(zip(R, T)):
        if th is None: continue
        f = f"{ds}{cam}_{k:03d}.jpg"; th.save(f"{OUT}/{f}", quality=70)
        photos.append(dict(f=f, t=t.strftime("%Y-%m-%d %H:%M:%S")))
    X = np.array([features(tile_of(Image.open(f"{OUT}/{p['f']}"))) for p in photos]); q = model.predict_proba(X)[:, 1]
    s = SITE[ds]
    U = np.array([local_to_utc_days(dt.datetime.fromisoformat(p["t"]), s["tz"] if s["dst"] else 12) for p in photos])
    r = audit(U, q, s["lat"], s["lon"], P)
    print(ds, cam, len(photos), r)
    demo.append(dict(id=f"{ds}-{cam}", ds=ds, cam=cam, photos=photos))
META = {"cct-7": ("Caltech · camera 7", "Southern California, 2011–12"), "cct-120": ("Caltech · camera 120", "Southern California, colour flash, 2011–12"), "wel-106": ("Wellington · camera 106", "New Zealand, 2015")}
for d in demo:
    s = SITE[d["ds"]]; d["title"], d["sub"] = META[d["id"]]
    d["site"] = dict(lat=s["lat"], lon=s["lon"], zone=s["tz"] if s["dst"] else "Pacific/Auckland", dst="auto")
    del d["ds"], d["cam"]
json.dump(demo, open(f"{OUT}/demo.json", "w"), separators=(",", ":"))
