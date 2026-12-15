// Image tile (80x60 RGBA) -> 14 features. Must match suncheck/features.py.
export const TW = 80, TH = 60, R0 = 7, R1 = 53;

function percentile(sorted, p) {            // numpy 'linear'
  const k = (sorted.length - 1) * p / 100, f = Math.floor(k), c = Math.min(f + 1, sorted.length - 1);
  return sorted[f] + (sorted[c] - sorted[f]) * (k - f);
}
const mean = (a) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s / a.length; };

export function features(rgba) {
  const rows = R1 - R0, n = rows * TW;
  const g = new Float32Array(n); let satSum = 0, colour = 0, dark = 0, bright = 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < TW; x++) {
    const o = ((y + R0) * TW + x) * 4, r = rgba[o], gg = rgba[o + 1], b = rgba[o + 2];
    const v = (r + gg + b) / 3, s = Math.max(r, gg, b) - Math.min(r, gg, b), i = y * TW + x;
    g[i] = v; satSum += s; if (s > 12) colour++; if (v < 25) dark++; if (v > 200) bright++;
  }
  const third = Math.floor(rows / 3) * TW;
  const top = g.subarray(0, third), mid = g.subarray(third, 2 * third), bot = g.subarray(2 * third);
  const sorted = Float32Array.from(g).sort(), topSorted = Float32Array.from(top).sort();
  const m = mean(g); let v = 0; for (let i = 0; i < n; i++) v += (g[i] - m) ** 2;
  const topMean = mean(top), botMean = mean(bot);
  const topMed = (topSorted[topSorted.length / 2 - 1] + topSorted[topSorted.length / 2]) / 2;
  return [Math.min(satSum / n, 40), m, percentile(sorted, 10), percentile(sorted, 50), percentile(sorted, 90),
    topMean, mean(mid), botMean, topMed, dark / n, bright / n, Math.sqrt(v / n), topMean - botMean, colour / n];
}
