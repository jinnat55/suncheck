// The first screen: one real photo from Caltech camera 7 (clock about 12 h off in summer 2011) and the Earth at two moments.
import { createEarth, webglOk } from "./earth3d.js";
import { clockToDays, position } from "./sun.js";

const $ = (s) => document.querySelector(s);
const NAIVE = Date.UTC(2011, 6, 3, 13, 0, 48), CLOCK = { zone: "America/Los_Angeles", followsDst: true }, LAT = 34.1, LON = -118.1, FIX_H = 12;
const fmtEl = (e) => (e >= 0 ? "+" : "−") + Math.abs(e).toFixed(0) + "°";

export async function initHero() {
  const rec = clockToDays(NAIVE, CLOCK), fix = rec + FIX_H / 24;
  const eRec = position(rec, LAT, LON).elevation, eFix = position(fix, LAT, LON).elevation;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let mode = "rec", earth = null, touched = false;
  const read = {
    rec: `<div class="row"><span>Recorded</span><b>Jul 3, 2011 · 1:00 PM</b></div><div class="row"><span>Sun above the camera</span><b>${fmtEl(eRec)} (high in the sky)</b></div><div class="row"><span>The photo</span><b>looks like night</b></div><p class="verdict-line bad">✗ The clock and the picture disagree</p>`,
    fix: `<div class="row"><span>Corrected (+12 h)</span><b>Jul 4, 2011 · 1:00 AM</b></div><div class="row"><span>Sun above the camera</span><b>${fmtEl(eFix)} (well below the horizon)</b></div><div class="row"><span>The photo</span><b>looks like night</b></div><p class="verdict-line good">✓ The clock and the picture agree</p><p class="m-foot">SunCheck finds about +12 h for this camera in summer 2011 (assuming the clock follows daylight saving).</p>`,
  };
  const set = async (m, user) => {
    if (user) touched = true; if (m === mode && earth) return;
    const from = mode === "rec" ? rec : fix; mode = m;
    $("#m-rec").setAttribute("aria-pressed", m === "rec"); $("#m-fix").setAttribute("aria-pressed", m === "fix"); $("#m-read").innerHTML = read[m];
    if (earth) await earth.animateSun(from, m === "rec" ? rec : fix, 1900);
  };
  $("#m-read").innerHTML = read.rec;
  $("#m-rec").addEventListener("click", () => set("rec", true)); $("#m-fix").addEventListener("click", () => set("fix", true));
  if (!webglOk()) { $("#no-webgl-note").hidden = false; document.body.classList.add("no-webgl"); return; }
  try {
    const shift = () => (innerWidth > 1000 ? 0.2 : 0);
    earth = await createEarth($("#earth-host"), { still: new URLSearchParams(location.search).has("still"), shift: shift(), label: "3D Earth. The yellow pin marks the camera. The line between day and night moves when you switch between the recorded and the corrected clock." });
    earth.setPin(LAT, LON); earth.setSun(rec); earth.view.lat = 18; earth.view.lon = LON - 40; earth.view.dist = 4.6; earth.resize();
    earth.focus(LAT - 8, LON + 18, 3.9, reduced ? 1 : 2200);
    addEventListener("resize", () => earth.setShift(shift()));
    window.__earth = earth;
    if (!reduced && !new URLSearchParams(location.search).has("still")) setTimeout(() => { if (!touched && scrollY < 200) set("fix"); }, 4200);
  } catch (e) { console.warn("3D Earth unavailable:", e); $("#no-webgl-note").hidden = false; document.body.classList.add("no-webgl"); }
}
