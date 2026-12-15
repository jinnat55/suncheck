import json, pathlib
from datetime import datetime, timedelta
import numpy as np
import pytest
from suncheck import estimate as est
from suncheck.sun import elevation, local_to_utc_days

ROOT = pathlib.Path(__file__).resolve().parents[1]
LAT, LON = 34.1, -118.1  # southern California


def test_sun_overhead_at_equator_equinox():
    n = local_to_utc_days(datetime(2024, 3, 20, 12, 0), 0)
    assert elevation(n, 0, 0) > 85
    assert elevation(n + 0.5, 0, 0) < -85


def test_sun_solstice_noon_los_angeles():
    # Solar noon near 12:00 PST + ~16 min; elevation ~ 90 - (34.1 - 23.44) = 79.3
    n = local_to_utc_days(datetime(2024, 6, 20, 12, 0), -8) + 0.5 / 24 * 0
    best = max(elevation(n + d / 24, LAT, LON) for d in np.linspace(-0.5, 0.5, 61))
    assert 78 < best < 81


def _synthetic(true_shift_h, n=80, seed=0, noise=0.05):
    """Photos at random times of day over a year; the recorded clock is off by -true_shift_h."""
    rng = np.random.default_rng(seed)
    start = datetime(2024, 1, 1)
    times = [start + timedelta(days=float(rng.uniform(0, 365)), hours=float(rng.uniform(0, 24))) for _ in range(n)]
    true_utc = np.array([local_to_utc_days(t, -8) for t in times])      # true moment (fixed UTC-8)
    q = est.p_night_given_sun(elevation(true_utc, LAT, LON))
    q = np.clip(q + rng.normal(0, noise, n), 0.02, 0.98)
    U_rec = true_utc - true_shift_h / 24.0                                # clock reads earlier by shift
    return U_rec, q


@pytest.mark.parametrize("shift", [0.0, 2.0, -3.5, 6.0, 12.0])
def test_recovers_injected_offset(shift):
    U, q = _synthetic(shift)
    r = est.audit(U, q, LAT, LON)
    assert r.status in ("ok", "shifted")
    err = abs(est.circ(r.correction_h - shift))
    assert err <= 0.5


def test_refuses_too_few_photos():
    U, q = _synthetic(2.0, n=10)
    assert est.audit(U, q, LAT, LON).status == "unsure"


def test_refuses_when_only_daytime_photos():
    U, q = _synthetic(0.0, n=80)
    q = np.full_like(q, 0.03)
    r = est.audit(U, q, LAT, LON)
    assert r.status == "unsure" and "cannot be tested" in r.reason


def test_refuses_on_random_evidence():
    rng = np.random.default_rng(3)
    U, _ = _synthetic(0.0, n=80)
    q = rng.uniform(0.02, 0.98, 80) > 0.5
    r = est.audit(U, q.astype(float) * 0.9 + 0.05, LAT, LON)
    assert r.status == "unsure"


def test_month_audit_catches_a_jump():
    U1, q1 = _synthetic(0.0, n=200, seed=1)
    U2, q2 = _synthetic(6.0, n=200, seed=2)
    times = [datetime(2024, 1, 1) + timedelta(days=float(d) - float(U1.min())) for d in U1]
    # first half of year clock fine, second half 6 h off
    cut = np.median(U1)
    U = np.where(U1 < cut, U1, U2[: len(U1)] * 0 + (U1 - 6 / 24.0))
    q = np.where(U1 < cut, q1, q1)
    times = [datetime(2000, 1, 1, 12) + timedelta(days=float(u)) for u in U]
    res = est.audit_months(times, U, q, LAT, LON, min_images=10)
    shifts = [r.correction_h for r in res.values() if r.status in ("ok", "shifted")]
    assert any(abs(h) < 1 for h in shifts) and any(abs(est.circ(h - 6)) < 1.5 for h in shifts)


def test_exported_forest_exists_and_is_small():
    m = json.load(open(ROOT / "web" / "model.json"))
    assert len(m["trees"]) == 40 and (ROOT / "web" / "model.json").stat().st_size < 400_000
    assert m["sun_model"]["width_deg"] == 2


def test_eval_numbers_are_consistent():
    e = json.load(open(ROOT / "docs" / "eval.json"))
    assert e["image_accuracy"] > e["colour_only_accuracy"]
    assert e["sun_model"]["eps"] == est.SUN_EPS and e["params"]["beta"] == est.Params().beta
