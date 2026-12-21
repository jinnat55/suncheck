# SunCheck v2: Decision Brief (GenHacks 2026)

Status: approved by the user on 16 Dec 2026 (features A, B, C, D; full-screen 3D Earth hero). Build not started.

## Judging map (Verified, genhacks-open.devpost.com, read 16 Dec 2026)
Four criteria, 25% each: Impact, Technical execution, Creativity, Presentation. Track: Healthcare & Environmental. Submit before 26 Dec 2026 17:00 US Eastern (= 27 Dec 04:00 Dhaka). Internal deadline: 26 Dec 22:00 Dhaka. The project gallery is not published yet, so competitor projects are unknown. Judges are mostly early-career engineers, so the first 15 seconds of the video and the first screen decide Presentation.

## Where v1 is weak (honest)
| Criterion | v1 | Gap |
|---|---|---|
| Impact | strong finding, but no number showing what a wrong clock does to a study | B |
| Technical | solid, held-out evaluation | 19/138 "about 1 h off" unverified (D) |
| Creativity | sun + image vs clock is novel | hero is flat; 2D canvas globe (A) |
| Presentation | dense dark page | needs one unforgettable first screen (A) |

## Prior art (Verified by search, 16 Dec 2026; not exhaustive)
* camtrapR `timeShiftImages` and the R `ct` package `ct_correct_datetime` apply a correction you already know; they do not estimate it.
* Sundial (arXiv:1901.09670) reconstructs timestamps from sunlight for sensor motes, not camera-trap photos.
* Zhai-style and shadow-based tools verify time/place from shadows and need visible shadows and a known date; GT-Loc (arXiv:2507.10473) predicts time from images with deep learning.
* Vazquez et al. 2019 (Methods in Ecology and Evolution) show that analysing activity with untransformed clock time biases results (up to 2.5x for some designs), which supports why clock quality matters. I found no study that quantifies timestamp-error bias itself; B computes it on the app's own data and labels it as such.
* Not found: an open in-browser tool that estimates the clock offset of camera-trap photos and refuses when unsure. This stays "I did not find", never "nobody did".

## Features (priority order)
1. **A. Real 3D Earth hero + 3D sun dome.** Full-screen WebGL globe (three.js, vendored locally, MIT): terminator from `web/js/sun.js`, camera pin, a time scrubber. Key moment: the same camera at the *recorded* time (daylight) and at the *corrected* time (night), with the photo card. Sun dome: the sun's arc over the camera with photos placed at recorded vs corrected time. Fallback: current 2D globe if WebGL is missing; `prefers-reduced-motion` stops auto-rotation.
2. **B. "What a wrong clock does" panel.** From the photos' own day/night probability: share of night-looking photos that the stamped clock files as daytime, before vs after correction. Computed in-browser on the audited camera. No species labels (they are not in the repo); no claims beyond that.
3. **D. Close the known weakness.** (a) `scripts/dst_study.py`: for the 19 "about 1 h off" cameras report whether they span both seasons; where they do not, the verdict becomes "DST ambiguous, needs summer and winter photos" instead of "about 1 h off". Test by injecting +1 h in summer only. (b) `tzcheck`: flag offsets close to a whole number of hours as "looks like a time-zone or UTC mix-up", with the likely zone. Python and JS versions plus parity test.
4. **C. Project overview and report.** One page showing every audited camera with its verdict and a map; a printable report (print stylesheet) plus the CSV.

Cut list (drop in this order if time runs short): C report, sun dome, 3D photo cards. Never cut D (it removes a stated weakness). Out of scope: date recovery (needs a different method; stays in "limits").

## STRUCTURE (for the build model; do not redesign)
```
web/vendor/three.module.min.js      pinned three.js, MIT, copied from npm (no CDN at runtime)
web/js/earth3d.js                   scene, terminator shader (dot(normal, sunDir) + smoothstep), pins, camera moves
web/js/sundome.js                   hemisphere view of the sun arc for one day
web/js/impact.js                    before/after night-photo share (pure functions + tiny renderer)
web/js/tzcheck.js  + suncheck/tzcheck.py   offset -> "time-zone/UTC mix-up" flag
web/js/overview.js                  multi-camera summary
web/js/report.js + print.css        printable audit
web/js/globe.js                     KEEP as WebGL fallback
scripts/dst_study.py, tests/test_tzcheck.py, tests/test_impact.py
```
Interfaces: every new module takes the existing audit result object (`estimate.js` output) and returns data or DOM; none changes the estimator maths or `model.json`. The evaluation numbers in the README must not change unless the verdict rules in D change; if they do, rerun `scripts/train_eval.py` and update every place that quotes them.

Design rules (from the design skill): one accent (sun amber), cool night blue as the second tone, large type, glass cards over the globe, real data in every state, states for loading / no-WebGL / unsure / error, WCAG AA, keyboard use, reduced motion. Review loop: render with Playwright at 1440 and 390 px, look at the images, fix the 5 worst problems, repeat twice.

## Open items to check before building
* Earth texture source: a public-domain day map (NASA Blue Marble) if the sandbox can fetch it; otherwise a procedural texture from `land.json`. Licence goes in the README.
* three.js file size and load time on GitHub Pages; confirm the page stays under about 2 s on a laptop.
* The model split the user prefers: Opus reviews this STRUCTURE, Sonnet builds, Opus runs the final judge review.

## Schedule (Asia/Dhaka)
* 17 Dec: structure review; D (study, tzcheck, tests).
* 18-19 Dec: A vertical slice (3D Earth + scrubber), then the hero.
* 20 Dec: B and the sun dome. 21 Dec: C.
* 22 Dec: design review loop, accessibility, screenshots.
* 23 Dec: tests, parity, README, numbers re-checked against the scripts.
* 24 Dec: demo script, voiceover video (Piper), YouTube upload, test the link in a private window.
* 25 Dec: final judge-style review, fix the cheapest weaknesses, no new features.
* 26 Dec: register on Devpost (if not done), fill the form, submit by 22:00, verify the public page.

## Facts that must stay accurate
Held-out evaluation numbers, "at least 74 of 400" lower bound, "0 reported as over 1.5 h off", the AI-voice and AI-assistance statements, and the limits section stay as in the README.
