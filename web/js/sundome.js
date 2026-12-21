// The sky above the camera: the sun's path on the day of one photo, with the recorded and the corrected moment marked.
import { position } from "./sun.js";
const RAD = Math.PI / 180;

/** days: UTC days of the photo on the recorded clock; shiftH: correction in hours. */
export function drawDome(canvas, days, shiftH, lat, lon, labels = {}) {
  const S = canvas.clientWidth || 260, dpr = devicePixelRatio || 1; canvas.width = S * dpr; canvas.height = S * dpr;
  const c = canvas.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, S, S);
  const LOW = -20, cx = S / 2, cy = S / 2, R = (S / 2 - 14) / ((90 - LOW) / 90);
  const pt = (el, az) => { const r = (90 - Math.max(el, LOW)) / 90 * R, a = az * RAD; return [cx + r * Math.sin(a), cy - r * Math.cos(a)]; };
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, "#27428f"); g.addColorStop(1, "#0f1a45");
  c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill(); c.strokeStyle = "#3a4a86"; c.lineWidth = 1.5; c.stroke();
  c.strokeStyle = "#2b3a74"; c.lineWidth = 1;
  for (const el of [30, 60]) { c.beginPath(); c.arc(cx, cy, (90 - el) / 90 * R, 0, 7); c.stroke(); }
  c.beginPath(); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.stroke();
  c.setLineDash([3, 5]); c.strokeStyle = "#3a4a8688"; c.beginPath(); c.arc(cx, cy, (90 - LOW) / 90 * R, 0, 7); c.stroke(); c.setLineDash([]);
  c.fillStyle = "#9aa7cd"; c.font = "600 12px Inter"; c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText("N", cx, cy - R - 12); c.fillText("S", cx, cy + R + 12); c.fillText("E", cx + R + 12, cy); c.fillText("W", cx - R - 12, cy);
  // path across the whole local day (sampled every 6 min); below-horizon part drawn faint
  // the 24 hours around the photo (sampled every 6 min); the part below the horizon is drawn faint
  let prev = null;
  for (let m = 0; m <= 1440; m += 6) {
    const p = position(days - 0.5 + m / 1440, lat, lon), q = pt(p.elevation, p.azimuth);
    if (prev) { c.strokeStyle = p.elevation >= 0 ? "#ffc247" : "#6f82c8"; c.globalAlpha = p.elevation >= 0 ? 0.95 : 0.55; c.lineWidth = p.elevation >= 0 ? 3 : 1.5; c.beginPath(); c.moveTo(prev[0], prev[1]); c.lineTo(q[0], q[1]); c.stroke(); }
    prev = q;
  }
  c.globalAlpha = 1;
  const rec = position(days, lat, lon), fix = position(days + shiftH / 24, lat, lon), a = pt(rec.elevation, rec.azimuth), b = pt(fix.elevation, fix.azimuth);
  c.strokeStyle = "#ffffff99"; c.setLineDash([4, 4]); c.lineWidth = 1.5; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.setLineDash([]);
  c.lineWidth = 3; c.strokeStyle = "#ff8a8a"; c.fillStyle = "#0b1226"; c.beginPath(); c.arc(a[0], a[1], 8, 0, 7); c.fill(); c.stroke();
  c.fillStyle = "#5fe3a1"; c.strokeStyle = "#0b1226"; c.beginPath(); c.arc(b[0], b[1], 8, 0, 7); c.fill(); c.stroke();
  return { recorded: rec, corrected: fix };
}
