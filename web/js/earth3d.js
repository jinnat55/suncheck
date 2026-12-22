// A real 3D Earth (WebGL, three.js bundled in ../vendor) whose day/night line is driven by the same sun model as the audit.
// No images are fetched except the two small textures drawn by scripts/make_earth_texture.py.
import * as T from "../vendor/three.min.js";
import { subsolar } from "./sun.js";

const RAD = Math.PI / 180;
export const toVec = (lat, lon, r = 1) => new T.Vector3(r * Math.cos(lat * RAD) * Math.cos(lon * RAD), r * Math.sin(lat * RAD), -r * Math.cos(lat * RAD) * Math.sin(lon * RAD));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const norm180 = (d) => ((d + 540) % 360) - 180;

const EARTH_VS = `varying vec3 vN; varying vec2 vUv; varying vec3 vV;
void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position,1.0); vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp; }`;
const EARTH_FS = `uniform sampler2D dayMap; uniform sampler2D maskMap; uniform vec3 sunDir; varying vec3 vN; varying vec2 vUv; varying vec3 vV;
void main(){
  vec3 N = normalize(vN); float d = dot(N, normalize(sunDir)); vec3 tex = texture2D(dayMap, vUv).rgb; float land = texture2D(maskMap, vUv).r;
  float day = smoothstep(-0.07, 0.10, d);
  vec3 lit = tex * (0.42 + 0.78 * max(d, 0.0));
  vec3 R = reflect(-normalize(sunDir), N); float spec = pow(max(dot(R, vV), 0.0), 70.0) * (1.0 - land) * day;
  lit += vec3(0.75, 0.85, 1.0) * spec * 0.55;
  vec3 night = tex * vec3(0.075, 0.11, 0.27) + vec3(0.005, 0.01, 0.025);
  float tw = smoothstep(-0.22, -0.01, d) * (1.0 - smoothstep(-0.01, 0.16, d));            // dusk and dawn glow along the terminator
  vec3 col = mix(night, lit, day) + vec3(1.0, 0.46, 0.18) * tw * 0.34;
  float rim = pow(1.0 - max(dot(N, vV), 0.0), 3.2);
  col += vec3(0.28, 0.55, 1.0) * rim * (0.18 + 0.75 * day);
  gl_FragColor = vec4(col, 1.0); }`;
const ATM_VS = `varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position,1.0); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`;
const ATM_FS = `uniform vec3 sunDir; varying vec3 vN; varying vec3 vV;
void main(){ float f = pow(max(0.0, 0.55 - dot(normalize(vN), vV)), 2.4); float lit = 0.25 + 0.75 * smoothstep(-0.35, 0.35, dot(normalize(vN), normalize(sunDir)));
  gl_FragColor = vec4(vec3(0.30, 0.58, 1.0) * f * 1.6 * lit, f * lit); }`;

export function webglOk() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}

/** opts: {dayUrl, maskUrl, shift (0..0.4 of the width to push the globe right), still (no animation loop; for tests), autoRotate} */
export async function createEarth(host, opts = {}) {
  if (!webglOk()) throw new Error("WebGL is not available");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement; canvas.className = "earth-canvas"; host.appendChild(canvas);
  canvas.tabIndex = 0; canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", opts.label || "3D Earth showing where it is day and night");
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, 0.1, 100);
  const loader = new T.TextureLoader();
  const load = (u) => new Promise((res, rej) => loader.load(u, (t) => { t.anisotropy = 8; t.minFilter = T.LinearMipmapLinearFilter; res(t); }, undefined, rej));
  const [dayMap, maskMap] = await Promise.all([load(opts.dayUrl || "earth_day.jpg"), load(opts.maskUrl || "earth_mask.png")]);

  const sunDir = new T.Vector3(1, 0.2, 0.3).normalize();
  const earth = new T.Mesh(new T.SphereGeometry(1, 128, 96), new T.ShaderMaterial({ vertexShader: EARTH_VS, fragmentShader: EARTH_FS, uniforms: { dayMap: { value: dayMap }, maskMap: { value: maskMap }, sunDir: { value: sunDir } } }));
  const atm = new T.Mesh(new T.SphereGeometry(1.07, 96, 64), new T.ShaderMaterial({ vertexShader: ATM_VS, fragmentShader: ATM_FS, uniforms: { sunDir: { value: sunDir } }, side: T.BackSide, blending: T.AdditiveBlending, transparent: true, depthWrite: false }));
  scene.add(earth, atm);
  // stars
  const N = 1400, pos = new Float32Array(N * 3); let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < N; i++) { const u = rnd() * 2 - 1, a = rnd() * 6.2832, s = Math.sqrt(1 - u * u), r = 40 + rnd() * 10; pos.set([r * s * Math.cos(a), r * u, r * s * Math.sin(a)], i * 3); }
  const sg = new T.BufferGeometry(); sg.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  scene.add(new T.Points(sg, new T.PointsMaterial({ color: 0xbcd0ff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.75 })));

  // camera pin: glowing head, a beam into the sky, a pulsing ring
  const pin = new T.Group(); pin.visible = false; scene.add(pin);
  const head = new T.Mesh(new T.SphereGeometry(0.016, 20, 14), new T.MeshBasicMaterial({ color: 0xffc247 }));
  const beam = new T.Mesh(new T.CylinderGeometry(0.0035, 0.0035, 0.32, 10), new T.MeshBasicMaterial({ color: 0xffc247, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false })); beam.position.y = 0.16;
  const ringGeo = new T.RingGeometry(0.03, 0.038, 64); ringGeo.rotateX(-Math.PI / 2);
  const ring = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: 0xffc247, transparent: true, opacity: 0.8, side: T.DoubleSide, depthWrite: false }));
  pin.add(head, beam, ring);

  const view = { lat: 20, lon: -40, dist: 3.4 }, st = { drag: null, idle: 0, auto: opts.autoRotate ?? !reduced, shift: opts.shift ?? 0, tweens: [], t0: performance.now(), visible: true };
  let W = 1, H = 1;
  function applyCamera() {
    const v = toVec(view.lat, view.lon, view.dist); camera.position.copy(v); camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0);
    if (st.shift) { camera.setViewOffset(W, H, -st.shift * W, 0, W, H); } else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  function resize() {
    W = host.clientWidth || 600; H = host.clientHeight || 600; renderer.setSize(W, H, false); canvas.style.width = W + "px"; canvas.style.height = H + "px";
    camera.aspect = W / H; applyCamera(); draw();
  }
  function draw() { renderer.render(scene, camera); }
  let curDays = 0;
  function setSunDays(n) { curDays = n; const s = subsolar(n), v = toVec(s.lat, s.lon); sunDir.copy(v); draw(); return s; }
  function tween(ms, fn, done) { const t = { t0: performance.now(), ms: reduced ? 1 : ms, fn, done }; st.tweens.push(t); if (opts.still) fn(1); loop(); return t; }

  const api = {
    renderer, camera, view, canvas, draw,
    setSun: setSunDays,
    sunDays: () => curDays,
    /** swing the terminator from one moment to another (days since J2000); resolves when finished */
    animateSun(from, to, ms = 1600) { return new Promise((res) => tween(ms, (p) => { const e = ease(p); setSunDays(from + (to - from) * e); }, res)); },
    setPin(lat, lon) { if (lat === null) { pin.visible = false; draw(); return; } pin.visible = true; const v = toVec(lat, lon); pin.position.copy(v); pin.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().normalize()); draw(); },
    focus(lat, lon, dist = view.dist, ms = 1400) {
      const a = { ...view }, dLon = norm180(lon - view.lon);
      return new Promise((res) => tween(ms, (p) => { const e = ease(p); view.lat = a.lat + (lat - a.lat) * e; view.lon = a.lon + dLon * e; view.dist = a.dist + (dist - a.dist) * e; applyCamera(); draw(); }, res));
    },
    setShift(s) { st.shift = s; applyCamera(); draw(); },
    setAutoRotate(b) { st.auto = b && !reduced; loop(); },
    resize, dispose() { cancelAnimationFrame(st.raf); ro.disconnect(); io.disconnect(); renderer.dispose(); canvas.remove(); },
  };

  // pointer and keyboard control
  canvas.addEventListener("pointerdown", (e) => { st.drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = "grabbing"; });
  canvas.addEventListener("pointermove", (e) => { if (!st.drag) return; const k = 0.28 * (view.dist / 3.4); view.lon -= (e.clientX - st.drag.x) * k; view.lat = Math.max(-75, Math.min(75, view.lat + (e.clientY - st.drag.y) * k)); st.drag = { x: e.clientX, y: e.clientY }; st.idle = performance.now(); applyCamera(); draw(); });
  const up = () => { st.drag = null; canvas.style.cursor = "grab"; st.idle = performance.now(); };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up); canvas.style.cursor = "grab"; canvas.style.touchAction = "pan-y";
  canvas.addEventListener("keydown", (e) => { const m = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[e.key]; if (!m) return; e.preventDefault(); view.lon += m[0]; view.lat = Math.max(-75, Math.min(75, view.lat + m[1])); st.idle = performance.now(); applyCamera(); draw(); });

  function frame(now) {
    st.raf = 0;
    if (!st.visible || document.hidden) return;
    let busy = false;
    for (const t of [...st.tweens]) { const p = Math.min(1, (now - t.t0) / t.ms); t.fn(p); if (p >= 1) { st.tweens.splice(st.tweens.indexOf(t), 1); t.done && t.done(); } else busy = true; }
    if (st.auto && !st.drag && now - st.idle > 3500 && !opts.still) { view.lon += 0.035 * 1; applyCamera(); busy = true; }
    if (!reduced && pin.visible) { const k = ((now - st.t0) % 2200) / 2200; ring.scale.setScalar(1 + 2.6 * k); ring.material.opacity = 0.8 * (1 - k); busy = true; }
    draw();
    if ((busy || st.auto) && !opts.still) st.raf = requestAnimationFrame(frame);
  }
  function loop() { if (!st.raf && st.visible) st.raf = requestAnimationFrame(frame); }
  api.loop = loop;
  const ro = new ResizeObserver(resize); ro.observe(host);
  const io = new IntersectionObserver((es) => { st.visible = es[0].isIntersecting; if (st.visible) loop(); }); io.observe(host);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) loop(); });
  resize(); loop();
  return api;
}
