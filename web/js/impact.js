// "What a wrong clock does to the science." Uses only what the audit already has: each photo's recorded time and its
// probability of looking like night. No species labels are involved; this counts night-looking photos that the clock files in daylight.
const HOUR = 3600000;

/** photos: [{naive (ms), q (P(night))}]; days: UTC days at the recorded clock (per photo); shiftOf(i): correction in hours for photo i.
 *  pNight: sun-model function of elevation; elevation: function(days, lat, lon). */
export function impact(photos, days, shiftOf, lat, lon, pNight, elevation) {
  const stamped = new Array(24).fill(0), fixed = new Array(24).fill(0);
  let night = 0, daylitStamped = 0, daylitFixed = 0;
  photos.forEach((p, i) => {
    if (p.q <= 0.5) return;
    night++;
    const h = shiftOf(i);
    if (pNight(elevation(days[i], lat, lon)) < 0.5) daylitStamped++;
    if (pNight(elevation(days[i] + h / 24, lat, lon)) < 0.5) daylitFixed++;
    const hr = (ms) => Math.floor((((ms % 86400000) + 86400000) % 86400000) / HOUR);
    stamped[hr(p.naive)]++; fixed[hr(p.naive + h * HOUR)]++;
  });
  return { night, daylitStamped, daylitFixed, stamped, fixed,
    shareStamped: night ? daylitStamped / night : 0, shareFixed: night ? daylitFixed / night : 0 };
}

/** Draw two 24-bin histograms (hour of the day filed) of the night-looking photos, as stamped and after correction. */
export function drawImpact(canvas, r, lat, lon) {
  const dpr = devicePixelRatio || 1, W = canvas.clientWidth, H = canvas.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr; const c = canvas.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const L = 8, B = 26, T = 8, pw = W - 2 * L, ph = H - B - T, bw = pw / 24, max = Math.max(1, ...r.stamped, ...r.fixed);
  c.clearRect(0, 0, W, H);
  c.fillStyle = "#16224a"; c.fillRect(L, T, bw * 6, ph); c.fillRect(L + bw * 20, T, bw * 4, ph);     // rough night hours, for orientation only
  for (let h = 0; h < 24; h++) {
    const x = L + h * bw, sh = (r.stamped[h] / max) * ph, fh = (r.fixed[h] / max) * ph;
    c.fillStyle = "#ff8a8a"; c.fillRect(x + 1, T + ph - sh, bw / 2 - 1, sh);
    c.fillStyle = "#5fe3a1"; c.fillRect(x + bw / 2, T + ph - fh, bw / 2 - 1, fh);
  }
  c.fillStyle = "#7f8db8"; c.font = "11px Inter"; c.textAlign = "center";
  for (let h = 0; h < 24; h += 3) c.fillText(String(h).padStart(2, "0"), L + h * bw + bw / 2, H - 8);
}
