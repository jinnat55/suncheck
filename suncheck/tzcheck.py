"""What kind of mistake does an estimated clock correction look like? Mirror of web/js/tzcheck.js (same rules)."""
TOL = 0.4   # hours

def _near(a, b):
    return abs(a - b) <= TOL

def explain_correction(correction_h, std_offset):
    """correction_h: hours to ADD to the recorded time. std_offset: the site's standard UTC offset (e.g. -8).
    Returns (kind, text); kind is one of none, ampm, utc, zone, dst, other."""
    h, a = correction_h, abs(correction_h)
    if a < 0.75:
        return "none", ""
    if _near(a, 12):
        return "ampm", "A 12-hour error is the classic AM/PM or 12-hour-clock mix-up."
    if std_offset:
        for off in (std_offset, std_offset + 1):
            if _near(h, off):
                return "utc", "The camera may be set to UTC."
    if a >= 1.5 and _near(a, round(a)):
        return "zone", "A whole-hour error usually means the wrong time zone was set."
    if a <= 1.5:
        return "dst", "About one hour: often a daylight-saving mismatch."
    return "other", ""
