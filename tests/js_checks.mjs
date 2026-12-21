// Run: node tests/js_checks.mjs   (checks the JS sun/tz helpers against known values)
import { elevation, position, dstSpan } from "../web/js/sun.js";
import { explainCorrection } from "../web/js/tzcheck.js";
import assert from "node:assert/strict";
const n = (iso) => (Date.parse(iso) - Date.UTC(2000, 0, 1, 12)) / 86400000;
// position() must agree with elevation()
for (const [iso, la, lo] of [["2011-07-04T20:00:00Z", 34.1, -118.1], ["2015-03-15T01:00:00Z", -41.29, 174.78], ["2020-12-21T12:00:00Z", 60, 10]])
  assert.ok(Math.abs(position(n(iso), la, lo).elevation - elevation(n(iso), la, lo)) < 1e-9, iso);
// equinox noon on the equator: sun almost overhead; solar noon at lat 40 N in June: azimuth ~180 (south)
assert.ok(position(n("2020-03-20T12:00:00Z"), 0, 0).elevation > 85);
const noon = position(n("2020-06-21T17:00:00Z"), 40, -75);          // local solar noon near 75 W is ~17:00 UTC
assert.ok(Math.abs(noon.azimuth - 180) < 8 && noon.elevation > 70, JSON.stringify(noon));
// morning sun is in the east, evening sun in the west
assert.ok(position(n("2020-06-21T12:00:00Z"), 40, -75).azimuth < 120);
assert.ok(position(n("2020-06-21T23:00:00Z"), 40, -75).azimuth > 240);
// DST span: Los Angeles in July is DST, in January is standard
const ms = (s) => Date.parse(s + "Z");
assert.deepEqual(dstSpan([ms("2011-07-01T12:00:00")], "America/Los_Angeles"), { dst: 1, standard: 0, both: false });
assert.equal(dstSpan([ms("2011-07-01T12:00:00"), ms("2012-01-10T12:00:00")], "America/Los_Angeles").both, true);
// explanations
assert.equal(explainCorrection(12.0, -8).kind, "ampm");
assert.equal(explainCorrection(-11.8, -8).kind, "ampm");
assert.equal(explainCorrection(-8.0, -8).kind, "utc");
assert.equal(explainCorrection(-7.0, -8).kind, "utc");
assert.equal(explainCorrection(3.0, -8).kind, "zone");
assert.equal(explainCorrection(1.0, -8).kind, "dst");
assert.equal(explainCorrection(0.3, -8).kind, "none");
assert.equal(explainCorrection(2.5, -8).kind, "other");
console.log("js checks ok");
