from suncheck.tzcheck import explain_correction as ex

def kind(h, std=-8):
    return ex(h, std)[0]

def test_ampm_both_signs():
    assert kind(12.0) == "ampm" and kind(-11.8) == "ampm"

def test_utc_set_instead_of_local():
    assert kind(-8.0) == "utc" and kind(-7.0) == "utc"      # standard and daylight offsets of Los Angeles
    assert kind(5.0, 5.0 * -1) != "ampm"

def test_whole_hour_zone_error():
    assert kind(3.0) == "zone" and kind(-2.0) == "zone"

def test_one_hour_is_dst_not_failure():
    assert kind(1.0) == "dst" and kind(-1.2) == "dst"

def test_small_and_odd_values():
    assert kind(0.3) == "none" and kind(2.5) == "other"

def test_python_and_js_rules_agree():
    # same table as tests/js_checks.mjs
    table = [(12.0, "ampm"), (-8.0, "utc"), (-7.0, "utc"), (3.0, "zone"), (1.0, "dst"), (0.3, "none"), (2.5, "other")]
    assert all(kind(h) == k for h, k in table)
