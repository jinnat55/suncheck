import { clockToDays, elevation, zoneKnown, standardOffsetHours, dstSpan } from "./sun.js";
import { explainCorrection } from "./tzcheck.js";
import { impact, drawImpact } from "./impact.js";
import { drawDome } from "./sundome.js";
import { createEarth, webglOk } from "./earth3d.js";
import { initHero } from "./hero.js";
import { features } from "./features.js";
import { Forest } from "./model.js";
import { makeEstimator, circ } from "./estimate.js";
import { readExifDate, parseTimestamp } from "./exif.js";
import { Globe, loadLand } from "./globe.js";

const $ = (s) => document.querySelector(s);
const fmtH = (h) => (h >= 0 ? "+" : "−") + Math.abs(h).toFixed(1) + " h";
const pad = (n) => String(n).padStart(2, "0");
const fmtClock = (ms) => { const d = new Date(ms); const h = d.getUTCHours(); return `${(h % 12) || 12}:${pad(d.getUTCMinutes())} ${h < 12 ? "AM" : "PM"}`; };
const fmtDate = (ms) => new Date(ms).toISOString().slice(0, 10);

let forest, est, globe = null, earthCard = null, cams = [], cur = null, selected = null;
const tileCanvas = Object.assign(document.createElement("canvas"), { width: 80, height: 60 });
const tctx = tileCanvas.getContext("2d", { willReadFrequently: true }); tctx.imageSmoothingQuality = "high";

async function init() {
  const [model] = await Promise.all([fetch("model.json").then((r) => r.json()), loadLand("land.json")]);
  forest = new Forest(model); est = makeEstimator(forest);
  initHero();                                                    // 3D hero; falls back by itself when WebGL is missing
  if (webglOk()) { try { earthCard = await createEarth($("#earth-card-host"), { still: new URLSearchParams(location.search).has("still"), autoRotate: false, label: "3D Earth at the moment the selected photo was taken. The pin is the camera." }); } catch (e) { earthCard = null; } }
  if (!earthCard) { $("#earth-card-host").hidden = true; $("#globe").hidden = false; globe = new Globe($("#globe"), 300); }
  const zones = Intl.supportedValuesOf ? Intl.supportedValuesOf("timeZone") : [];
  $("#zones").innerHTML = zones.map((z) => `<option value="${z}">`).join("");
  $("#zone").value = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  fetch("demo/finding.json").then((r) => r.json()).then(renderFinding).catch(() => {});
  $("#btn-demo").addEventListener("click", runDemo);
  if (new URLSearchParams(location.search).has("demo")) runDemo();
}

// ---------- reading photos ---------------------------------------------------
function tileFromBitmap(bmp) { tctx.imageSmoothingQuality = "high"; tctx.clearRect(0, 0, 80, 60); tctx.drawImage(bmp, 0, 0, 80, 60); return tctx.getImageData(0, 0, 80, 60).data; }
function loadImage(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
function setProgress(p, text) { $("#progress").hidden = false; $("#bar").style.width = Math.round(p * 100) + "%"; $("#progress-text").textContent = text; }

async function runDemo() {
  $("#btn-demo").disabled = true; setProgress(0, "Reading sample photos…");
  const demo = await (await fetch("demo/demo.json")).json();
  const total = demo.reduce((a, c) => a + c.photos.length, 0); let done = 0; cams = [];
  for (const d of demo) {
    const photos = [];
    for (const p of d.photos) {
      const img = await loadImage("demo/" + p.f);
      photos.push({ src: "demo/" + p.f, naive: parseTimestamp(p.t), q: forest.predict(features(tileFromBitmap(img))), name: p.f });
      if (++done % 20 === 0) { setProgress(done / total, `Looking at photo ${done} of ${total}…`); await new Promise(requestAnimationFrame); }
    }
    cams.push(makeCamera(d.id, d.title, d.sub, photos, d.site));
  }
  finish();
}

function makeCamera(id, title, sub, photos, site) {
  photos.sort((a, b) => a.naive - b.naive);
  return { id, title, sub, photos, site, view: null };
}

function analyse(cam) {
  const { lat, lon, zone, dst } = cam.site, results = [];
  const options = dst === "auto" ? [false, true] : [dst === "yes"];
  for (const followsDst of options) {
    const clock = { zone, followsDst };
    const days = cam.photos.map((p) => clockToDays(p.naive, clock)), q = cam.photos.map((p) => p.q);
    const r = est.audit(days, q, lat, lon);
    const monthly = {}; const groups = {};
    cam.photos.forEach((p, i) => (groups[new Date(p.naive).toISOString().slice(0, 7)] ||= []).push(i));
    for (const [m, ix] of Object.entries(groups)) monthly[m] = est.audit(ix.map((i) => days[i]), ix.map((i) => q[i]), lat, lon, { minImages: 25 });
    results.push({ clock, days, r, monthly, ll: r.maxLogLik ?? -Infinity });
  }
  results.sort((a, b) => b.ll - a.ll);
  Object.assign(cam, { best: results[0], clockChoice: results[0].clock.followsDst });
  cam.dstNote = options.length === 2 ? (cam.clockChoice ? "clock follows daylight saving" : "clock stays on standard time") : "";
}

function finish() {
  $("#progress").hidden = true; $("#workspace").hidden = false; $("#btn-demo").disabled = false;
  cams.forEach(analyse); renderCamList(); select(cams[0]); renderOverview();
  $("#workspace").scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------- UI ---------------------------------------------------------------
const LABEL = { ok: "Clock OK", small: "About 1 h off", shifted: "Clock is off", unsure: "Can't tell" };
function chipText(r) { return r.status === "unsure" ? "Can't tell" : r.status === "ok" ? `Clock OK (${fmtH(r.correction)})` : `${fmtH(r.correction)} off`; }
function monthSummary(cam) {
  const ms = Object.values(cam.best.monthly).filter((r) => r.status === "shifted").length;
  return ms ? `${ms} month${ms > 1 ? "s" : ""} off` : "";
}
function renderCamList() {
  $("#cam-list").innerHTML = cams.map((c, i) => {
    const r = c.best.r, mo = monthSummary(c);
    const status = r.status === "unsure" && mo ? "shifted" : r.status;
    const text = r.status === "unsure" && mo ? mo : chipText(r);
    return `<button class="cam" data-i="${i}" aria-pressed="false"><b>${c.title}</b><small>${c.sub} · ${c.photos.length} photos</small><br><span class="chip ${status}">${text}</span></button>`;
  }).join("");
  document.querySelectorAll(".cam").forEach((b) => b.addEventListener("click", () => select(cams[+b.dataset.i])));
}

function select(cam) {
  cur = cam; selected = null; $("#few-out").hidden = true;
  document.querySelectorAll(".cam").forEach((b, i) => b.setAttribute("aria-pressed", cams[i] === cam));
  const r = cam.best.r;
  cam.view = { shift: r.correction ?? 0 };
  $("#shift").value = cam.view.shift; $("#by-month").checked = true;
  const lat = cam.site.lat, lon = cam.site.lon;
  if (globe) globe.setView(lat, lon);
  if (earthCard) { earthCard.setPin(lat, lon); earthCard.focus(lat, lon, 3.0, 900); }
  renderVerdict(); renderMonths(); redraw(); renderEvidence();
  pickPhoto(cam.photos[Math.floor(cam.photos.length / 2)]);
}

/** "What kind of mistake is this?" in plain words; the daylight-saving sentence is about what the photos can and cannot tell apart. */
function causeNote(cam, r, spanBoth) {
  if (r.status !== "small" && r.status !== "shifted") return "";
  let t = explainCorrection(r.correction, standardOffsetHours(cam.site.zone)).text;
  if (r.status === "small" && cam.site.dst === "auto")
    t += spanBoth ? " These photos cover both summer and winter time, so daylight saving alone is unlikely to explain it."
      : " These photos fall in only one season of the daylight-saving cycle, so a daylight-saving mismatch cannot be told apart from a real one-hour error. Check the clock setting of the camera.";
  return t;
}

function renderVerdict() {
  const cam = cur, r = cam.best.r, mo = Object.entries(cam.best.monthly).filter(([, x]) => x.status === "shifted");
  let cls = r.status, title, big = "";
  const spanBoth = dstSpan(cam.photos.map((p) => p.naive), cam.site.zone).both;
  if (r.status === "ok") { title = "The clock agrees with the sun"; big = fmtH(r.correction); }
  else if (r.status === "small") { title = spanBoth ? "About an hour off" : "About an hour off, maybe daylight saving"; big = fmtH(r.correction); }
  else if (r.status === "shifted") { title = `The clock is ${Math.abs(r.correction).toFixed(1)} hours off`; big = fmtH(r.correction); }
  else if (mo.length) { cls = "shifted"; const all = Object.values(cam.best.monthly), judged = all.filter((x) => x.status !== "unsure").length, rest = all.length - judged; title = `The clock is wrong in ${mo.length} of ${judged} months it can judge${rest ? ` (${rest} have too little evidence)` : ""}`; big = "Jumps mid-way"; }
  else { title = "Can't tell, and that is an honest answer"; big = "?"; }
  const why = r.status === "unsure" ? (mo.length ? "Over the whole deployment the photos fit no single shift, which is what a clock that was reset or flipped looks like. Month by month, it is clear." : r.reason) :
    `Needed correction to the recorded time: <b>${fmtH(r.correction)}</b>. ${cam.dstNote ? "Detected: " + cam.dstNote + " (a guess; the confidence below is about the shift, not about this choice, and a wrong choice moves the answer by about 1 h)." : ""} ${causeNote(cam, r, spanBoth)}`;
  $("#verdict").className = "card verdict " + cls;
  $("#verdict").innerHTML = `<div><div class="big">${big}</div><h3>${title}</h3><p class="sub">${why}</p></div>
   <div class="stats"><div class="stat"><b>${r.n}</b><span>photos used</span></div><div class="stat"><b>${r.confidence && !(r.status === "unsure" && mo.length) ? Math.round(r.confidence * 100) + "%" : "–"}</b><span>confidence in one shift</span></div><div class="stat"><b id="stat-bad">–</b><span>photos still disagree</span></div></div>`;
}

function renderMonths() {
  $("#months").innerHTML = Object.entries(cur.best.monthly).map(([m, r]) => {
    const t = r.status === "unsure" ? (r.n < 25 ? "few" : "?") : fmtH(r.correction).replace(" h", "h");
    return `<div class="m ${r.status}" title="${m}: ${r.status === "unsure" ? r.reason : "correction " + fmtH(r.correction)} (${r.n} photos)"><b>${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+m.slice(5,7)-1]} ${m.slice(2,4)}</b>${t}</div>`;
  }).join("");
}

// per-photo shift used by the chart: month-level correction if allowed and available
function shiftFor(i) {
  const cam = cur, m = new Date(cam.photos[i].naive).toISOString().slice(0, 7), r = cam.best.monthly[m];
  if ($("#by-month").checked && r && r.status !== "unsure") return r.correction;
  return cam.view.shift;
}

function redraw() {
  const cam = cur, cv = $("#chart"), dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr; const c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const L = 56, Rm = 12, T = 12, B = 30, pw = W - L - Rm, ph = H - T - B;
  const t0 = cam.photos[0].naive, t1 = cam.photos[cam.photos.length - 1].naive, day = 86400000;
  const d0 = Math.floor(t0 / day) * day - 3 * day, d1 = Math.ceil(t1 / day) * day + 3 * day;
  const yOf = (ms) => T + ((ms - d0) / (d1 - d0)) * ph, xOf = (h) => L + (h / 24) * pw;
  c.fillStyle = "#0b1226"; c.fillRect(0, 0, W, H);
  // night shading for the current shift
  const monthShift = (ms) => { const r = $("#by-month").checked && cam.best.monthly[new Date(ms).toISOString().slice(0, 7)]; return r && r.status !== "unsure" ? r.correction : cam.view.shift; };
  const rows = Math.min(ph, 220), cols = 96, lat = cam.site.lat, lon = cam.site.lon, clock = cam.best.clock;
  for (let ry = 0; ry < rows; ry++) {
    const ms = d0 + ((ry + 0.5) / rows) * (d1 - d0), dayMs = Math.floor(ms / day) * day, base = clockToDays(dayMs, clock), sh = monthShift(ms) / 24;
    for (let cx = 0; cx < cols; cx++) {
      const e = elevation(base + (cx + 0.5) / cols + sh, lat, lon);
      if (e < est_th()) { c.fillStyle = e < -12 ? "#26398a" : "#1d2c6c"; c.fillRect(L + (cx / cols) * pw, T + (ry / rows) * ph, pw / cols + 1, ph / rows + 1); }
    }
  }
  // axes
  c.fillStyle = "#7f8db8"; c.font = "12px Inter"; c.textAlign = "center";
  for (let h = 0; h <= 24; h += (W < 600 ? 6 : 3)) { const x = xOf(h); c.fillText(h === 24 ? "24" : String(h).padStart(2, "0") + ":00", x, H - 10); c.fillStyle = "#1c2850"; c.fillRect(x, T, 1, ph); c.fillStyle = "#7f8db8"; }
  c.textAlign = "right";
  const nMonths = Math.round((d1 - d0) / (30.4 * day)), every = Math.max(1, Math.ceil(nMonths / (ph / 22))); let mi = 0;
  for (let m = new Date(d0); m.getTime() < d1; m = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1))) {
    const ms = Date.UTC(m.getUTCFullYear(), m.getUTCMonth(), 1); if (ms < d0) continue; const y = yOf(ms);
    c.fillStyle = "#1c2850"; c.fillRect(L, y, pw, 1); if (mi++ % every === 0) { c.fillStyle = "#7f8db8"; c.fillText(m.toISOString().slice(0, 7), L - 8, y + 4); }
  }
  // photos
  cam.photos.forEach((p, i) => {
    const h = ((p.naive % day) / 3600000), x = xOf(h), y = yOf(p.naive), night = p.q > 0.5;
    const e = elevation(clockToDays(p.naive, clock) + shiftFor(i) / 24, lat, lon), sunNight = est.pNight(e) > 0.5, bad = sunNight !== night;
    cam.photos[i].bad = bad; cam.photos[i].elev = e;
    c.beginPath(); c.arc(x, y, bad ? 4.5 : 3.6, 0, 7); c.fillStyle = night ? "#6fd3ff" : "#ffc247"; c.globalAlpha = 0.92; c.fill(); c.globalAlpha = 1;
    if (bad) { c.strokeStyle = "#ff6b6b"; c.lineWidth = 2; c.stroke(); }
  });
  if (selected) { const i = cam.photos.indexOf(selected), x = xOf((selected.naive % day) / 3600000), y = yOf(selected.naive); c.strokeStyle = "#fff"; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 9, 0, 7); c.stroke(); }
  const nbad = cam.photos.filter((p) => p.bad).length;
  const aligned = nbad / cam.photos.length < 0.12;
  const byMonth = $("#by-month").checked && Object.values(cam.best.monthly).some((x) => x.status === "shifted");
  const statBad = $("#stat-bad"); if (statBad) statBad.textContent = Math.round((100 * nbad) / cam.photos.length) + "%";
  $("#chart-sub").textContent = `Each dot is a photo (x: time of day on the recorded clock, y: date). Shaded = sun below the horizon ${byMonth ? "with the detected month-by-month corrections applied" : `after a ${fmtH(cam.view.shift)} correction`}. ${nbad} of ${cam.photos.length} photos disagree.`;
  $("#shift-out").textContent = fmtH(cam.view.shift); $("#shift-out").style.color = aligned ? "var(--ok)" : "var(--text)";
  cam.geom = { L, T, pw, ph, d0, d1, xOf, yOf };
  renderImpact();
}
function shiftOfCam(cam, i) {
  const r = cam.best.monthly[new Date(cam.photos[i].naive).toISOString().slice(0, 7)];
  if (r && r.status !== "unsure") return r.correction;
  return cam.best.r.correction ?? 0;
}
function camImpact(cam, shiftOf) {
  const days = cam.photos.map((p) => clockToDays(p.naive, cam.best.clock));
  return impact(cam.photos, days, shiftOf, cam.site.lat, cam.site.lon, est.pNight, elevation);
}
const pct = (x) => Math.round(x * 100) + "%";
function renderImpact() {
  const cam = cur, r = camImpact(cam, (i) => shiftFor(i));
  if (!r.night) { $("#impact-nums").innerHTML = `<p class="sub">No photo in this camera looks like night, so there is nothing to compare.</p>`; $("#impact-chart").getContext("2d").clearRect(0, 0, 9999, 9999); $("#impact-note").textContent = ""; return; }
  $("#impact-nums").innerHTML = `<p class="sub">Photos that look like night but are filed in daylight (${r.night} night-looking photos)</p><div><span class="big2 ${r.shareStamped > 0.2 ? "bad" : "good"}">${pct(r.shareStamped)}</span><span class="arrow">→</span><span class="big2 ${r.shareFixed < 0.2 ? "good" : "bad"}">${pct(r.shareFixed)}</span></div><p class="sub">as stamped, then after the correction shown on the slider</p>`;
  drawImpact($("#impact-chart"), r, cam.site.lat, cam.site.lon);
  $("#impact-note").textContent = r.shareStamped > 0.2 ? "An analysis of when animals are active would count these night photos as daytime activity. This uses each photo's own brightness, not species labels. What is left after correction is photos where the picture and the corrected sun still disagree, for example dusk, dawn or an image the model misreads." : "The stamped clock already agrees with the pictures, so an activity analysis would not be bent by it. This uses each photo's own brightness, not species labels.";
}
function renderOverview() {
  const rows = cams.map((c, i) => {
    const r = c.best.r, mo = monthSummary(c), st = r.status === "unsure" && mo ? "shifted" : r.status;
    const im = camImpact(c, (k) => shiftOfCam(c, k)), corr = r.status === "unsure" ? (mo ? "varies by month" : "–") : fmtH(r.correction);
    const why = r.status === "unsure" ? (mo ? `Wrong in ${mo.replace(" off", "")}.` : r.reason) : explainCorrection(r.correction, standardOffsetHours(c.site.zone)).text;
    c._ov = { st, corr, im };
    return `<tr data-i="${i}"><td><button class="lnk" data-i="${i}">${c.title}</button><span class="why">${c.sub}</span></td><td><span class="chip ${st}">${st === "unsure" ? "Can't tell" : st === "ok" ? "Clock OK" : st === "small" ? "About 1 h off" : "Clock is off"}</span></td><td>${corr}</td><td>${im.night ? pct(im.shareStamped) + " → " + pct(im.shareFixed) : "–"}</td><td>${c.photos.length}<span class="why">${why}</span></td></tr>`;
  }).join("");
  $("#overview").innerHTML = `<table class="ov"><thead><tr><th>Camera</th><th>Verdict</th><th>Correction</th><th>Filed in daylight</th><th>Photos / what it looks like</th></tr></thead><tbody>${rows}</tbody></table>`;
  document.querySelectorAll("#overview .lnk").forEach((b) => b.addEventListener("click", () => { select(cams[+b.dataset.i]); $("#workspace").scrollIntoView({ behavior: "smooth", block: "start" }); }));
  $("#overview-card").hidden = false;
}
function buildReport() {
  const lab = { ok: "Clock OK", small: "About 1 h off", shifted: "Clock is off", unsure: "Can't tell" };
  const rows = cams.map((c) => { const r = c.best.r, o = c._ov, months = Object.entries(c.best.monthly).filter(([, x]) => x.status === "shifted").map(([m, x]) => `${m} (${fmtH(x.correction)})`).join(", ");
    return `<tr><td><b>${c.title}</b><br>${c.sub}</td><td class="s-${o.st}">${lab[o.st]}</td><td>${o.corr}</td><td>${r.confidence ? pct(r.confidence) : "–"}</td><td>${o.im.night ? pct(o.im.shareStamped) + " → " + pct(o.im.shareFixed) : "–"}</td><td>${c.photos.length}${months ? "<br>Months off: " + months : ""}</td></tr>`; }).join("");
  $("#report").innerHTML = `<h1>SunCheck audit report</h1><p class="meta">Made ${new Date().toISOString().slice(0, 10)} in the browser. No photo left the computer.</p>
   <table><thead><tr><th>Camera</th><th>Verdict</th><th>Correction to add to the recorded time</th><th>Confidence</th><th>Night-looking photos filed in daylight (stamped → corrected)</th><th>Photos</th></tr></thead><tbody>${rows}</tbody></table>
   <h2>How to read this</h2><ul><li>SunCheck compares what each photo looks like (day or night) with where the sun was at the recorded time and place, and searches for the clock shift that makes them agree.</li><li>"Can't tell" means the evidence was too weak. It is not a pass.</li><li>It finds the hour, not the date. A wrong time zone or wrong coordinates moves the answer by hours.</li><li>About one hour can be a daylight-saving mismatch rather than a real clock error.</li></ul>
   <p class="foot">SunCheck, GenHacks 2026. Code and evaluation: github.com/jinnat55/suncheck</p>`;
  $("#report").hidden = false;
}
function est_th() { return forest.sun.threshold_deg; }

function pickPhoto(p) {
  selected = p; const cam = cur, i = cam.photos.indexOf(p);
  const days = clockToDays(p.naive, cam.best.clock) + shiftFor(i) / 24;
  if (globe) globe.draw(days, { lat: cam.site.lat, lon: cam.site.lon });
  if (earthCard) earthCard.setSun(days);
  const dm = drawDome($("#dome"), clockToDays(p.naive, cam.best.clock), shiftFor(i), cam.site.lat, cam.site.lon);
  $("#dome-cap").textContent = `Sun at the recorded time: ${dm.recorded.elevation.toFixed(0)}°. After the correction: ${dm.corrected.elevation.toFixed(0)}°. (Below 0° the sun is under the horizon.)`;
  const e = elevation(days, cam.site.lat, cam.site.lon), looks = p.q > 0.5 ? "night" : "day";
  $("#selected").innerHTML = `<img src="${p.src}" alt="Camera trap photo recorded at ${fmtClock(p.naive)}"><figcaption>Recorded <b>${fmtDate(p.naive)} ${fmtClock(p.naive)}</b><br>Photo looks like <b>${looks}</b> · sun was <b>${e >= 0 ? "+" : ""}${e.toFixed(0)}°</b> ${e > 0 ? "above" : "below"} the horizon after the correction</figcaption>`;
  redrawMarker();
}
function redrawMarker() { redraw(); }

function renderEvidence() {
  const cam = cur;
  // strongest contradictions at zero correction: photo looks one way, sun says the other
  const sc = cam.photos.map((p, i) => { const e = elevation(clockToDays(p.naive, cam.best.clock), cam.site.lat, cam.site.lon); const night = p.q > 0.5; return { p, e, s: (night ? 1 : -1) * e * Math.abs(p.q - 0.5) * 2 }; })
    .filter((x) => x.s > 0 && Math.abs(x.p.q - 0.5) > 0.4 && Math.abs(x.e) > 15).sort((a, b) => b.s - a.s).slice(0, 8);
  $("#evidence").innerHTML = sc.length ? sc.map(({ p, e }) => `<button class="ev" data-n="${p.name}"><img src="${p.src}" alt=""><div><b>Recorded ${fmtClock(p.naive)}</b>${fmtDate(p.naive)}<br><span class="bad">${p.q > 0.5 ? "looks like night" : "looks like day"}, sun ${e >= 0 ? "+" : ""}${e.toFixed(0)}°</span></div></button>`).join("") :
    `<p class="sub" style="grid-column:1/-1">No photo contradicts the sun at zero correction. That is what a healthy clock looks like.</p>`;
  document.querySelectorAll(".ev").forEach((b) => b.addEventListener("click", () => pickPhoto(cur.photos.find((x) => x.name === b.dataset.n))));
}

// ---------- controls ------------------------------------------------------------
$("#shift").addEventListener("input", (e) => { cur.view.shift = +e.target.value; $("#by-month").checked = false; redraw(); if (selected) pickPhoto(selected); });
$("#by-month").addEventListener("change", () => { redraw(); if (selected) pickPhoto(selected); });
$("#btn-auto").addEventListener("click", () => { cur.view.shift = cur.best.r.correction ?? 0; $("#shift").value = cur.view.shift; $("#by-month").checked = true; redraw(); if (selected) pickPhoto(selected); });
$("#btn-break").addEventListener("click", () => {
  // inject a random clock error into every photo of this camera, then run the audit again
  const err = (Math.floor(Math.random() * 36) + 12) / 6 * (Math.random() < 0.5 ? -1 : 1);        // 2..8 h
  cur.photos.forEach((p) => (p.naive += err * 3600000)); cur.injected = (cur.injected || 0) + err;
  cur.title = cur.title.replace(/ \(clock broken by .*\)$/, "") + ` (clock broken by ${fmtH(circ(cur.injected))})`;
  analyse(cur); renderCamList(); select(cur); renderOverview();
  const r = cur.best.r; $("#verdict h3").insertAdjacentHTML("afterend", `<p class="sub">Simulation: you added <b>${fmtH(err)}</b>${Math.abs(cur.injected - err) > 0.01 ? `, so the clock is now off by <b>${fmtH(circ(cur.injected))}</b> in total` : ""}. SunCheck ${r.status === "unsure" ? "says it can't tell." : `finds a correction of <b>${fmtH(r.correction)}</b>, which misses the true error by ${Math.abs(circ(r.correction + cur.injected)).toFixed(1)} h.`}</p>`);
});
$("#btn-few").addEventListener("click", () => {
  // run the same audit on 20 evenly spaced photos of this camera: below the 25-photo minimum, so it must refuse
  const k = Math.min(20, cur.photos.length), pick = Array.from({ length: k }, (_, i) => cur.photos[Math.floor((i * cur.photos.length) / k)]);
  const r = est.audit(pick.map((p) => clockToDays(p.naive, cur.best.clock)), pick.map((p) => p.q), cur.site.lat, cur.site.lon);
  $("#few-out").innerHTML = r.status === "unsure" ? `<b>With only ${k} of these photos: can't tell.</b> ${r.reason}. SunCheck refuses instead of guessing.` : `With ${k} photos: ${fmtH(r.correction)}.`;
  $("#few-out").hidden = false;
});
$("#chart").addEventListener("click", (ev) => {
  const g = cur.geom, r = $("#chart").getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top; let best = null, bd = 1e9;
  cur.photos.forEach((p) => { const px = g.xOf((p.naive % 86400000) / 3600000), py = g.yOf(p.naive), d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = p; } });
  if (best && bd < 24) pickPhoto(best);
});
window.addEventListener("resize", () => cur && redraw());

$("#btn-report").addEventListener("click", () => { buildReport(); addEventListener("afterprint", () => { $("#report").hidden = true; }, { once: true }); print(); });
$("#btn-csv").addEventListener("click", () => {
  const rows = [["file", "camera", "recorded_time", "corrected_time", "correction_hours", "time_offset_seconds", "basis"]];
  cams.forEach((cam) => cam.photos.forEach((p) => {
    const m = new Date(p.naive).toISOString().slice(0, 7), mr = cam.best.monthly[m], cr = cam.best.r;
    let h = null, basis = "can't tell";
    if (mr && mr.status !== "unsure") { h = mr.correction; basis = "month"; } else if (cr.status !== "unsure" && !Object.values(cam.best.monthly).some((x) => x.status === "shifted" && Math.abs(x.correction - cr.correction) > 1.5)) { h = cr.correction; basis = "camera"; }
    const iso = (ms) => new Date(ms).toISOString().slice(0, 19).replace("T", " ");
    rows.push([p.name, cam.title.replace(/,/g, " "), iso(p.naive), h === null ? "" : iso(p.naive + h * 3600000), h === null ? "" : h.toFixed(2), h === null ? "" : Math.round(h * 3600), basis]);
  }));
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(",")).join("\n")], { type: "text/csv" })), download: "suncheck-corrected-times.csv" });
  a.click(); URL.revokeObjectURL(a.href);
});

$("#btn-camtrapr").addEventListener("click", () => {
  // camtrapR timeShiftImages table: "+" moves image dates into the future (the camera clock lagged behind the real time).
  const rows = [["Station", "timeshift", "sign"]]; let skipped = 0;
  cams.forEach((cam) => {
    const r = cam.best.r, mixed = Object.values(cam.best.monthly).some((x) => x.status === "shifted" && Math.abs(x.correction - r.correction) > 1.5);
    if (r.status === "unsure" || mixed) { skipped++; return; }
    const s = Math.round(Math.abs(r.correction) * 3600), pad = (n) => String(n).padStart(2, "0");
    rows.push([String(cam.id).replace(/[^\w.-]/g, "_"), `0:0:0 ${Math.floor(s / 3600)}:${pad(Math.floor(s % 3600 / 60))}:${pad(s % 60)}`, r.correction >= 0 ? "+" : "-"]);
  });
  $("#own-msg").textContent = skipped ? `${skipped} camera(s) left out of the camtrapR table: no single reliable shift.` : "";
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" })), download: "suncheck-camtrapR-timeShiftTable.csv" });
  a.click(); URL.revokeObjectURL(a.href);
});

function renderFinding(items) {
  $("#finding-cards").innerHTML = items.map((x) => `<div class="fc"><img src="demo/${x.img}" alt="Dark infrared photo with a printed banner reading ${x.banner}"><div><b>Metadata says ${x.meta}</b>Photo banner says <i>${x.banner}</i></div></div>`).join("");
}

// ---------- own photos ------------------------------------------------------------
const own = { files: [], csv: null };
function ownReady() {
  const latS = $("#lat").value, lonS = $("#lon").value, zone = $("#zone").value, lat = +latS, lon = +lonS;
  const msgs = []; let block = false;
  if (latS !== "" && (Math.abs(lat) > 90)) { block = true; msgs.push(Math.abs(lat) <= 180 && lonS !== "" && Math.abs(lon) <= 90 ? "Latitude must be between -90 and 90. Latitude and longitude look swapped." : "Latitude must be between -90 and 90."); }
  if (lonS !== "" && Math.abs(lon) > 180) { block = true; msgs.push("Longitude must be between -180 and 180."); }
  if (zone !== "" && !zoneKnown(zone)) { block = true; msgs.push("Time zone not recognised. Pick one from the list, for example America/Los_Angeles."); }
  if (!block && latS !== "" && lonS !== "" && zone !== "" && zoneKnown(zone)) {
    const off = standardOffsetHours(zone), expect = lon / 15;
    const diff = Math.min(Math.abs(off - expect), 24 - Math.abs(off - expect));
    if (diff > 3.5) msgs.push(`Check the signs: this time zone is ${off >= 0 ? "+" : ""}${off} h from UTC, but longitude ${lon} suggests about ${expect >= 0 ? "+" : ""}${expect.toFixed(0)} h. West of Greenwich and south of the equator are negative.`);
  }
  $("#own-check").textContent = msgs.join(" ");
  const ok = own.files.length && latS !== "" && lonS !== "" && zoneKnown(zone) && !block;
  $("#btn-own").disabled = !ok;
}
["#lat", "#lon", "#zone"].forEach((s) => $(s).addEventListener("input", ownReady));
for (const s of ["#files", "#files-dir"]) $(s).addEventListener("change", (e) => { own.files = [...e.target.files].filter((f) => /jpe?g$/i.test(f.name)); $("#own-msg").textContent = `${own.files.length} JPEG photos selected.`; ownReady(); });
$("#csv").addEventListener("change", async (e) => {
  own.csv = new Map(); (await e.target.files[0].text()).split(/\r?\n/).forEach((l) => { const [f, ...t] = l.split(","); const ms = parseTimestamp(t.join(",")); if (f && ms !== null) own.csv.set(f.trim().split(/[\\/]/).pop(), ms); });
});
$("#btn-own").addEventListener("click", async () => {
  $("#btn-own").disabled = true; setProgress(0, "Reading your photos…");
  const groups = new Map(); let skipped = 0;
  for (let k = 0; k < own.files.length; k++) {
    const f = own.files[k]; let ms = await readExifDate(f); if (ms === null && own.csv) ms = own.csv.get(f.name) ?? null;
    if (ms === null) { skipped++; continue; }
    const bmp = await createImageBitmap(f, { resizeWidth: 320, resizeHeight: 240, resizeQuality: "high" });
    const q = forest.predict(features(tileFromBitmap(bmp))); bmp.close();
    const cam = (f.webkitRelativePath || "").split("/").slice(-2, -1)[0] || "Camera 1";
    (groups.get(cam) || groups.set(cam, []).get(cam)).push({ src: URL.createObjectURL(f), naive: ms, q, name: f.name });
    if (k % 10 === 0) { setProgress(k / own.files.length, `Looking at photo ${k + 1} of ${own.files.length}…`); await new Promise(requestAnimationFrame); }
  }
  const site = { lat: +$("#lat").value, lon: +$("#lon").value, zone: $("#zone").value, dst: $("#dst").value };
  cams = [...groups].map(([n, ph]) => makeCamera("own-" + n, n, `${site.lat.toFixed(2)}, ${site.lon.toFixed(2)}`, ph, site));
  $("#own-msg").textContent = skipped ? `${skipped} photos had no readable time and were skipped.` : "Done.";
  if (!cams.length) { $("#progress").hidden = true; $("#own-msg").textContent = "None of the photos had a readable time. Add a CSV with filename,timestamp."; $("#btn-own").disabled = false; return; }
  finish(); $("#btn-own").disabled = false;
});
init();
