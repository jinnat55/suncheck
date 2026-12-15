// Solar position + camera-clock helpers. Port of suncheck/sun.py (same formulae).
const RAD = Math.PI / 180;
export const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
export const msToDays = (ms) => (ms - J2000_MS) / 86400000;

export function elevation(n, lat, lon) {
  const L = ((280.460 + 0.9856474 * n) % 360 + 360) % 360 * RAD;
  const g = ((357.528 + 0.9856003 * n) % 360 + 360) % 360 * RAD;
  const lam = L + (1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD;
  const eps = (23.439 - 0.0000004 * n) * RAD;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
  const gmst = ((280.46061837 + 360.98564736629 * n) % 360 + 360) % 360 * RAD;
  const H = gmst + lon * RAD - ra;
  const la = lat * RAD;
  return Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H)) / RAD;
}

export function subsolar(n) {
  const L = ((280.460 + 0.9856474 * n) % 360 + 360) % 360 * RAD;
  const g = ((357.528 + 0.9856003 * n) % 360 + 360) % 360 * RAD;
  const lam = L + (1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD;
  const eps = (23.439 - 0.0000004 * n) * RAD;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam)) / RAD;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
  const gmst = ((280.46061837 + 360.98564736629 * n) % 360 + 360) % 360 * RAD;
  let lon = ((ra - gmst) / RAD + 180) % 360; if (lon < 0) lon += 360; lon -= 180;
  return { lat: dec, lon };
}

// ---- time zones -----------------------------------------------------------
const fmtCache = {};
function zoneOffsetMs(zone, utcMs) {
  const f = fmtCache[zone] || (fmtCache[zone] = new Intl.DateTimeFormat("en-US", {
    timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric", second: "numeric" }));
  const p = {}; for (const x of f.formatToParts(new Date(utcMs))) p[x.type] = +x.value;
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(utcMs / 1000) * 1000;
}
export function standardOffsetHours(zone) {
  const y = new Date().getUTCFullYear();
  return Math.min(zoneOffsetMs(zone, Date.UTC(y, 0, 1)), zoneOffsetMs(zone, Date.UTC(y, 6, 1))) / 3600000;
}
/** naiveMs = Date.UTC(y,m,d,h,mi,s) of the digits written on the photo.
 *  clock = {zone, followsDst}. Returns days since J2000 (UTC). */
export function clockToDays(naiveMs, clock) {
  let utc;
  if (clock.followsDst) {
    utc = naiveMs - zoneOffsetMs(clock.zone, naiveMs);
    utc = naiveMs - zoneOffsetMs(clock.zone, utc);
  } else {
    utc = naiveMs - standardOffsetHours(clock.zone) * 3600000;
  }
  return msToDays(utc);
}
export function zoneKnown(zone) { try { new Intl.DateTimeFormat("en-US", { timeZone: zone }); return true; } catch { return false; } }
