"""Find the clock correction that makes 'looks like night' agree with the sun, or refuse."""
from dataclasses import dataclass
import numpy as np
from .sun import elevation

STEP_MIN = 10
SHIFTS = np.arange(-72, 72) * STEP_MIN / (24 * 60)      # candidate corrections, in days (-12h .. +11h50)

# Sun model: probability that a photo looks like night as a function of sun elevation.
SUN_TH, SUN_W, SUN_EPS = 0.0, 2.0, 0.02  # calibrated on train cameras (docs/eval.json)

@dataclass
class Params:
    beta: float = 1.0          # tempering: photos from one camera are correlated, so shrink the evidence
    min_conf: float = 0.70     # posterior mass within +-1.5 h of the best shift
    max_mismatch: float = 0.30 # share of photos that disagree with the sun even at the best shift
    min_images: int = 25
    night_range: tuple = (0.07, 0.93)  # need both day and night photos

@dataclass
class Result:
    status: str                # "ok" | "small" | "shifted" | "unsure"
    correction_h: float        # hours to ADD to the recorded time (None if unsure)
    confidence: float
    mismatch: float
    reason: str
    n: int

def p_night_given_sun(elev):
    return SUN_EPS + (1 - 2 * SUN_EPS) / (1 + np.exp(np.clip((elev - SUN_TH) / SUN_W, -50, 50)))

def posterior(U, q, lat, lon, beta):
    """U: days since J2000 (UTC) of the recorded clock; q: P(night) from the image model."""
    E = elevation(U[None, :] + SHIFTS[:, None], lat, lon)
    pn = p_night_given_sun(E)
    qc = np.clip(q, 0.02, 0.98)
    L = np.log(qc[None, :] * pn + (1 - qc[None, :]) * (1 - pn)).sum(1) * beta
    P = np.exp(L - L.max())
    return P / P.sum(), pn

def circ(h):
    return (h + 12) % 24 - 12

def audit(U, q, lat, lon, params=Params(), tolerance_h=1.0):
    U = np.asarray(U, float); q = np.asarray(q, float)
    n = len(U)
    if n < params.min_images:
        return Result("unsure", None, 0.0, 0.0, f"only {n} photos (need {params.min_images})", n)
    frac_night = float((q > .5).mean())
    if not params.night_range[0] <= frac_night <= params.night_range[1]:
        return Result("unsure", None, 0.0, 0.0, "all photos look like day (or all night), so the clock cannot be tested", n)
    P, pn = posterior(U, q, lat, lon, params.beta)
    b = int(P.argmax())
    h = float(SHIFTS[b] * 24)
    conf = float(P[np.abs(circ((SHIFTS - SHIFTS[b]) * 24)) <= 1.5].sum())
    mism = float(((pn[b] > .5) != (q > .5)).mean())
    if mism > params.max_mismatch:
        return Result("unsure", None, conf, mism, "photos fit no single clock shift (flash-lit colour night photos or a clock that jumped)", n)
    if conf < params.min_conf:
        return Result("unsure", None, conf, mism, "evidence too weak to pick a shift", n)
    a = abs(circ(h))
    status = "ok" if a <= 0.75 else "small" if a <= 1.5 else "shifted"   # same buckets as the web app
    return Result(status, h, conf, mism, "", n)

def audit_months(times, U, q, lat, lon, params=Params(), min_images=10):
    """Month-by-month audit, to catch a clock that was reset or jumped part-way through a deployment.
    times: list of datetime (recorded clock). Returns {YYYY-MM: Result}."""
    from collections import defaultdict
    groups = defaultdict(list)
    for i, t in enumerate(times):
        groups[t.strftime("%Y-%m")].append(i)
    p = Params(**{**params.__dict__, "min_images": min_images})
    return {m: audit(np.asarray(U)[ix], np.asarray(q)[ix], lat, lon, p) for m, ix in sorted(groups.items())}
