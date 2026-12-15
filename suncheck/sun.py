"""Solar elevation (low-precision NOAA-style formulae, ~0.1 degree) and local-time helpers."""
import numpy as np
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

J2000 = datetime(2000, 1, 1, 12, tzinfo=timezone.utc)

def days_since_j2000(utc_dt):
    """Days since 2000-01-01 12:00 UTC for an aware datetime."""
    return (utc_dt - J2000).total_seconds() / 86400.0

def local_to_utc_days(naive_dt, tz):
    """Camera clocks write naive local time. tz is a fixed UTC offset in hours (recommended: most
    cameras are set once and never follow daylight saving) or an IANA name. Returns days since J2000 (UTC)."""
    if isinstance(tz, (int, float)):
        return days_since_j2000(naive_dt.replace(tzinfo=timezone.utc)) - tz / 24.0
    return days_since_j2000(naive_dt.replace(tzinfo=ZoneInfo(tz)).astimezone(timezone.utc))

def elevation(n, lat, lon):
    """Sun elevation in degrees. n = days since J2000 (UTC), array-like."""
    n = np.asarray(n, dtype=float)
    L = np.radians((280.460 + 0.9856474 * n) % 360)
    g = np.radians((357.528 + 0.9856003 * n) % 360)
    lam = L + np.radians(1.915 * np.sin(g) + 0.020 * np.sin(2 * g))
    eps = np.radians(23.439 - 0.0000004 * n)
    dec = np.arcsin(np.sin(eps) * np.sin(lam))
    ra = np.arctan2(np.cos(eps) * np.sin(lam), np.cos(lam))
    gmst = np.radians((280.46061837 + 360.98564736629 * n) % 360)
    H = gmst + np.radians(lon) - ra
    la = np.radians(lat)
    return np.degrees(np.arcsin(np.sin(la) * np.sin(dec) + np.cos(la) * np.cos(dec) * np.cos(H)))

def subsolar_point(n):
    """(lat, lon) in degrees where the sun is directly overhead."""
    n = np.asarray(n, dtype=float)
    L = np.radians((280.460 + 0.9856474 * n) % 360)
    g = np.radians((357.528 + 0.9856003 * n) % 360)
    lam = L + np.radians(1.915 * np.sin(g) + 0.020 * np.sin(2 * g))
    eps = np.radians(23.439 - 0.0000004 * n)
    dec = np.degrees(np.arcsin(np.sin(eps) * np.sin(lam)))
    ra = np.arctan2(np.cos(eps) * np.sin(lam), np.cos(lam))
    gmst = np.radians((280.46061837 + 360.98564736629 * n) % 360)
    lon = (np.degrees(ra - gmst) + 180) % 360 - 180
    return dec, lon
