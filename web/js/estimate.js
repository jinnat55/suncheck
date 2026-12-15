// Port of suncheck/estimate.py. Finds the clock correction that makes 'looks like night' agree with the sun.
import { elevation } from "./sun.js";
export const SHIFTS_H = Array.from({ length: 144 }, (_, i) => (i - 72) / 6);   // -12h .. +11h50, 10 min steps
export const circ = (h) => ((h + 12) % 24 + 24) % 24 - 12;

export function makeEstimator(model) {
  const sun = model.sun, P = model.params;
  const pNight = (e) => sun.eps + (1 - 2 * sun.eps) / (1 + Math.exp(Math.max(-50, Math.min(50, (e - sun.threshold_deg) / sun.width_deg))));
  const clip = (q) => Math.min(0.98, Math.max(0.02, q));

  /** log-likelihood of every candidate shift. days = UTC days (recorded clock), q = P(night). */
  function logLik(days, q, lat, lon, beta = P.beta) {
    const L = new Float64Array(SHIFTS_H.length);
    for (let s = 0; s < SHIFTS_H.length; s++) {
      const sh = SHIFTS_H[s] / 24; let acc = 0;
      for (let i = 0; i < days.length; i++) {
        const pn = pNight(elevation(days[i] + sh, lat, lon)), qc = clip(q[i]);
        acc += Math.log(qc * pn + (1 - qc) * (1 - pn));
      }
      L[s] = acc * beta;
    }
    return L;
  }
  function audit(days, q, lat, lon, opts = {}) {
    const minImages = opts.minImages ?? P.min_images ?? 25, n = days.length;
    const res = (status, corr, conf, mism, reason, extra = {}) => ({ status, correction: corr, confidence: conf, mismatch: mism, reason, n, ...extra });
    if (n < minImages) return res("unsure", null, 0, 0, `only ${n} photos (need ${minImages})`);
    const fracNight = q.filter((v) => v > 0.5).length / n;
    if (fracNight < P.night_range[0] || fracNight > P.night_range[1])
      return res("unsure", null, 0, 0, "all photos look like day (or all night), so the clock cannot be tested");
    const L = logLik(days, q, lat, lon, opts.beta);
    let b = 0; for (let s = 1; s < L.length; s++) if (L[s] > L[b]) b = s;
    let z = 0, near = 0; const w = SHIFTS_H.map((_, s) => Math.exp(L[s] - L[b]));
    for (let s = 0; s < w.length; s++) { z += w[s]; if (Math.abs(circ(SHIFTS_H[s] - SHIFTS_H[b])) <= 1.5) near += w[s]; }
    const conf = near / z, h = SHIFTS_H[b], sh = h / 24;
    let mism = 0; for (let i = 0; i < n; i++) if ((pNight(elevation(days[i] + sh, lat, lon)) > 0.5) !== (q[i] > 0.5)) mism++;
    mism /= n;
    const extra = { maxLogLik: L[b], mismatchList: null };
    if (mism > P.max_mismatch) return res("unsure", null, conf, mism, "photos fit no single clock shift (colour flash photos at night, or a clock that jumped)", extra);
    if (conf < P.min_conf) return res("unsure", null, conf, mism, "evidence too weak to pick a shift", extra);
    const a = Math.abs(circ(h));
    return res(a <= 0.75 ? "ok" : a <= 1.5 ? "small" : "shifted", h, conf, mism, "", extra);
  }
  /** share of photos whose look disagrees with the sun at a given shift (used by the slider) */
  function disagreement(days, q, lat, lon, shiftH) {
    const sh = shiftH / 24; let bad = 0;
    for (let i = 0; i < days.length; i++) if ((pNight(elevation(days[i] + sh, lat, lon)) > 0.5) !== (q[i] > 0.5)) bad++;
    return bad / days.length;
  }
  return { audit, disagreement, pNight, logLik };
}
