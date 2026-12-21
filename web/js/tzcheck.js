// "What kind of mistake does this look like?" Maps an estimated clock correction onto the usual causes.
// Mirror of suncheck/tzcheck.py (same rules, tested in tests/test_tzcheck.py and tests/js_checks.mjs).
import { standardOffsetHours } from "./sun.js";
const TOL = 0.4;                                              // hours; estimator resolution is 1/6 h, evidence is noisier
const near = (a, b) => Math.abs(a - b) <= TOL;
const fmt = (h) => (h >= 0 ? "+" : "−") + Math.abs(h).toFixed(0) + " h";

/** correctionH: hours to ADD to the recorded time. stdOffset: the site's standard UTC offset in hours (e.g. -8). */
export function explainCorrection(correctionH, stdOffset) {
  const h = correctionH, a = Math.abs(h);
  if (a < 0.75) return { kind: "none", text: "" };
  if (near(a, 12)) return { kind: "ampm", text: "A 12-hour error is the classic AM/PM or 12-hour-clock mix-up (12:30 AM stored as 12:30)." };
  if (stdOffset !== null && stdOffset !== undefined && stdOffset !== 0) {
    for (const off of [stdOffset, stdOffset + 1]) {            // UTC set instead of local standard time, or local daylight time
      if (near(h, off)) return { kind: "utc", text: `The camera may be set to UTC: local time is UTC ${fmt(off)} here, which is the correction found.` };
    }
  }
  if (a >= 1.5 && near(a, Math.round(a))) return { kind: "zone", text: `A whole-hour error (${fmt(Math.round(h))}) usually means the wrong time zone was set, for example the camera was programmed at home before it was put in the field.` };
  if (a <= 1.5) return { kind: "dst", text: "About one hour: often a daylight-saving mismatch (clock changed or not changed in spring or autumn)." };
  return { kind: "other", text: "" };
}
export { standardOffsetHours };
