// Orthographic globe with a live day/night terminator, drawn on a canvas. No libraries.
import { subsolar } from "./sun.js";
const RAD = Math.PI / 180;
let LAND = null;
export async function loadLand(url) { LAND = await (await fetch(url)).json(); }

export class Globe {
  constructor(canvas, size = 340) {
    this.c = canvas; this.S = size; const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = canvas.height = size * dpr; canvas.style.width = canvas.style.height = size + "px";
    this.dpr = dpr; this.ctx = canvas.getContext("2d");
    this.work = document.createElement("canvas"); this.work.width = this.work.height = size; this.wctx = this.work.getContext("2d");
    this.view = null;
  }
  setView(lat0, lon0) {              // pre-compute the geometry for every pixel once per view
    const S = this.S, R = S / 2 - 10, n = S * S;
    this.R = R; this.lat0 = lat0; this.lon0 = lon0;
    const sinLat = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n), inside = new Uint8Array(n), latA = new Float32Array(n), lonA = new Float32Array(n);
    const p0 = lat0 * RAD, l0 = lon0 * RAD;
    for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
      const x = (px - S / 2) / R, y = (S / 2 - py) / R, rho = Math.hypot(x, y), i = py * S + px;
      if (rho > 1) continue;
      const c = Math.asin(rho), sc = Math.sin(c), cc = Math.cos(c);
      const lat = rho === 0 ? p0 : Math.asin(cc * Math.sin(p0) + (y * sc * Math.cos(p0)) / rho);
      const lon = l0 + Math.atan2(x * sc, rho * Math.cos(p0) * cc - y * Math.sin(p0) * sc);
      latA[i] = lat; lonA[i] = lon; sinLat[i] = Math.sin(lat); A[i] = Math.cos(lat) * Math.cos(lon); B[i] = Math.cos(lat) * Math.sin(lon); inside[i] = 1;
    }
    this.geo = { sinLat, A, B, inside, latA, lonA };
    this.drawBase();
  }
  project(lat, lon) {
    const p = lat * RAD, l = lon * RAD, p0 = this.lat0 * RAD, l0 = this.lon0 * RAD, R = this.R, S = this.S;
    const cosc = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l - l0);
    return { x: S / 2 + R * Math.cos(p) * Math.sin(l - l0), y: S / 2 - R * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l - l0)), visible: cosc > 0 };
  }
  drawBase() {
    // land mask (equirectangular, built once) sampled per pixel -> robust at any view, no polygon clipping needed
    if (!Globe.mask) {
      const m = document.createElement("canvas"); m.width = 720; m.height = 360; const c = m.getContext("2d", { willReadFrequently: true });
      c.fillStyle = "#fff";
      for (const ring of LAND || []) { c.beginPath(); ring.forEach(([lon, lat], k) => { const x = (lon + 180) * 2, y = (90 - lat) * 2; k ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); c.fill(); }
      Globe.mask = c.getImageData(0, 0, 720, 360).data;
    }
    const S = this.S, { latA, lonA, inside } = this.geo, base = this.wctx.createImageData(S, S), d = base.data, R = this.R;
    for (let i = 0; i < S * S; i++) {
      if (!inside[i]) continue;
      const x = ((lonA[i] / RAD + 180) % 360 + 360) % 360, y = 90 - latA[i] / RAD;
      const land = Globe.mask[(Math.min(359, Math.max(0, Math.floor(y * 2))) * 720 + Math.min(719, Math.floor(x * 2))) * 4] > 127;
      const px = i % S, py = (i / S) | 0, lit = 0.78 + 0.22 * (1 - Math.hypot(px - S / 2 + R * .3, py - S / 2 + R * .3) / (R * 1.6));
      const o = i * 4;
      if (land) { d[o] = 118 * lit; d[o + 1] = 160 * lit; d[o + 2] = 98 * lit; } else { d[o] = 36 * lit; d[o + 1] = 98 * lit; d[o + 2] = 160 * lit; }
      d[o + 3] = 255;
    }
    this.base = base;
  }
  /** days = UTC days since J2000 of the moment to show; pin = {lat, lon} of the camera */
  draw(days, pin) {
    const S = this.S, { sinLat, A, B, inside } = this.geo, sub = subsolar(days);
    const sd = Math.sin(sub.lat * RAD), cd = Math.cos(sub.lat * RAD), cl = Math.cos(sub.lon * RAD), sl = Math.sin(sub.lon * RAD);
    const out = this.wctx.createImageData(S, S), src = this.base.data, dst = out.data;
    for (let i = 0; i < S * S; i++) {
      if (!inside[i]) continue;
      const e = Math.asin(sinLat[i] * sd + cd * (A[i] * cl + B[i] * sl)) / RAD;       // sun elevation at this point
      const t = Math.min(1, Math.max(0, (e + 8) / 10)), day = t * t * (3 - 2 * t);       // twilight ramp
      const m = 0.16 + 0.84 * day, o = i * 4, warm = Math.exp(-(((e - 1) / 3) ** 2)) * 40;
      dst[o] = src[o] * m * (0.8 + 0.2 * day) + warm; dst[o + 1] = src[o + 1] * m * (0.88 + 0.12 * day) + warm * .45; dst[o + 2] = src[o + 2] * m * (1.1 - 0.1 * day); dst[o + 3] = 255;
    }
    const ctx = this.ctx; ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); ctx.clearRect(0, 0, S, S);
    const halo = ctx.createRadialGradient(S / 2, S / 2, this.R * .96, S / 2, S / 2, this.R * 1.08);
    halo.addColorStop(0, "rgba(120,190,255,.45)"); halo.addColorStop(1, "rgba(120,190,255,0)");
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(S / 2, S / 2, this.R * 1.08, 0, 7); ctx.fill();
    this.wctx.putImageData(out, 0, 0); ctx.drawImage(this.work, 0, 0);
    const sp = this.project(sub.lat, sub.lon);
    if (sp.visible) { ctx.fillStyle = "#ffd25e"; ctx.shadowColor = "#ffb020"; ctx.shadowBlur = 16; ctx.beginPath(); ctx.arc(sp.x, sp.y, 6, 0, 7); ctx.fill(); ctx.shadowBlur = 0; }
    const p = this.project(pin.lat, pin.lon);
    if (p.visible) {
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.fillStyle = "#ff5d5d"; ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, 7); ctx.stroke();
    }
    return { sunLat: sub.lat, sunLon: sub.lon };
  }
}
