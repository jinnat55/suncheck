# SunCheck: does your camera trap's clock agree with the sun?

**A wrong camera clock quietly bends wildlife research.** Animals look nocturnal when they are not, and a night photo gets filed at noon.
SunCheck looks at what each photo *looks like* (day or night), compares it with where the sun *was* at the recorded time and place,
finds the clock error, and says **"can't tell"** when the evidence is weak. It runs entirely in the browser. No photo is ever uploaded.

Built for GenHacks 2026 · Track: Healthcare & Environmental (it fits the Environmental half: wildlife-research data quality) · [MIT license](LICENSE)

![SunCheck v2: a 3D Earth shows the day/night line for the recorded and the corrected clock](docs/v2_hero.png)

![What a wrong clock does to a study, and the sky above the camera](docs/v2_impact.png)

![Simulation: a clock broken by 5.5 h on purpose, and the correction SunCheck finds](docs/gallery_3_break.png)

## Try it

```bash
cd web && python3 -m http.server 8765
# open http://localhost:8765/       (add ?demo to jump straight into the sample audit)
```

* **Audit the sample cameras**: real cameras from public datasets (Caltech Camera Traps, Wellington Camera Traps). Drag the slider to turn the clock until the sun agrees, or press **Break the clock** to inject an error and watch SunCheck find it.
* **Use my own photos**: pick a folder of JPEGs (EXIF time) or add a `filename,YYYY-MM-DD HH:MM:SS` CSV, enter latitude, longitude, time zone. Photos are decoded locally to an 80x60 tile and thrown away.
* Download the corrected timestamps as CSV.

## How it works

1. **Image to P(night).** A random forest (40 trees, depth 8, exported to `web/model.json`, 155 KB) on 14 simple brightness/colour features of an 80x60 tile of each photo (info banners cropped).
2. **Sun model.** Solar elevation from the recorded time, place and a candidate clock shift (`suncheck/sun.py`, NOAA-style formulae, about 0.1 degree). P(night | elevation) is a logistic curve calibrated on training cameras only.
3. **Search the clock shift.** Grid search over -12 h to +11 h 50 min in 10-minute steps; the likelihood is tempered (photos from one camera are correlated). Confidence is the posterior mass within 1.5 h of the best shift.
4. **Refuse when unsure.** Fewer than 25 photos, no day/night variation, too many photos that fit no single shift, or low confidence: the verdict is **"unsure"**, not a guess.
5. **Month by month.** A clock that was reset or flipped part-way shows up in a per-month audit (a month needs 25+ photos).
6. **Daylight saving.** Both "follows DST" (IANA zone) and "fixed standard time" are tried; the better fit wins.
7. **Explain the correction** (`tzcheck`). A found shift is compared with common mistakes: AM/PM flip (12 h), UTC stamped as local, a whole-hour time-zone mix-up, or one hour of daylight saving. This is a hint to check, not a proof; when a camera's photos span both daylight-saving regimes the app says the cause is ambiguous.

## What is new in v2

- **Hands the shift to the tools researchers already use.** An export button writes a `timeShiftTable` for the R package camtrapR (`timeShiftImages`), and the CSV has a `time_offset_seconds` column like the R package `ct` (`ct_correct_datetime`). Both tools apply a shift, but neither estimates it from the photos; SunCheck does. Cameras with no single reliable shift are left out of the table.

- **Turn the clock.** A slider on the first screen turns the recorded clock by up to 12 h either way. The 3D Earth's day/night line, the sun's height and a day-or-night verdict follow it, so you can see the photo and the sky agree at +12 h.

* **3D Earth** (three.js, MIT, bundled in `web/vendor/`): the hero shows the real day/night line for the moment a photo was recorded and for the corrected time. Drag to turn it. Without WebGL the app falls back to the flat 2D globe; `prefers-reduced-motion` stops the animation. The land texture is stylised, drawn from Natural Earth outlines by `scripts/make_earth_texture.py` (no satellite imagery).
* **What a wrong clock does to a study**: for the selected camera, the share of night-looking photos filed in daylight before and after the correction, and the hour-of-day histogram. It uses each photo's own brightness, not species labels.
* **Sky chart**: where the sun was above the camera for the picked photo, at the recorded and the corrected time.
* **See it refuse.** "Try only 20 photos" runs the same audit on too little evidence, and it answers "can't tell".
* **All cameras at a glance** table and a printable one-page report (Print or save the report).
* No evaluation numbers changed: v2 adds views and explanations, not a new model.

The same code exists in Python (`suncheck/`, used for training and evaluation) and JavaScript (`web/js/`, used by the app). `scripts/parity.py` checks that they agree: feature differences below 3e-5, forest output within 0.003, and 100% class agreement on 75 demo thumbnails.

## Evaluation (held-out cameras)

Camera 7 in the demo was chosen because it is a real broken camera; it is not part of the clean evaluation. The "Break the clock" button is a simulation: it adds a random 2 to 8 h error.

The wrong-answer rate quoted below is pooled from the two per-dataset rows (6 of 530 answered trials, 1.1%). The `all` rows in `eval.json` come from a separate random draw and are not quoted.

Cameras, not photos, are split into train (178) and test (177) so the model never sees a test camera. Errors are injected into test cameras, uniform from -12 h to +11 h 50 min in 10-minute steps; numbers come from `docs/eval.json` (`scripts/train_eval.py` made them; it needs the LILA data, which is not in this repo, so the numbers can be read but not re-run from here).

| Check | Result |
|---|---|
| Day/night accuracy on unseen cameras | **95.9%** (colour-only baseline 85.5%) |
| 40 photos per camera, random injected offset (560 trials) | answered 94.1%, **wrong by more than 1.5 h in about 1% of answered trials** (Caltech 0 of about 130, Wellington 1.5%, about 6 of 400), median error 20 min, within 1 h: 92% |
| 100 photos per camera (55 trials, Caltech only) | answered 90.9%, **0 wrong**, within 1 h: 100% |
| 20 photos per camera | refuses by design (minimum is 25) |
| 138 clean test cameras, nothing injected | 110 OK, 9 unsure, 19 "about 1 h off", **0 called "clock is off" (over 1.5 h)** (see limits) |

Refusal thresholds (`beta=1.0, min_conf=0.7, max_mismatch=0.3`) were chosen on training cameras only. Two of them sit at the edge of the searched grid; test results stayed good, but a wider search was not done.

## Finding: in a public benchmark, midnight became noon

The Caltech Camera Traps metadata has 27,889 photos stamped in the 12 o'clock hour of the day and only 273 in the 12 o'clock hour of the night. The cameras print their own time on each photo, and it shows why: `12:22 AM` was stored as `12:22`, which reads as noon. OCR of the printed banner on 400 random "noon" photos could read 91 banners; 74 of those were AM. So an estimate from the readable banners is **about 5,000 (74/400 of 27,889; sampling range about 4,100 to 6,200)**, and probably more, because most banners were unreadable. At least 74 of the 400 sampled photos are certain. The 5,000 is an extrapolation, not a count. The sample cameras in the app skip that hour so the bug does not pollute the demo. Evidence cards are in the app; method in `scripts/verify_ampm.py`.

SunCheck also flags Caltech camera 7: its clock is about 12 h off in Jul and Aug 2011 and about 10.5 h off in Dec 2011 (month-by-month audit; months with fewer than 25 photos are reported as "can't tell").

## Limits (read before trusting a result)

* Needs **both day and night photos**. A camera that only fires at noon cannot be tested.
* Accuracy is minutes to tens of minutes, not seconds. A wrong time zone or coordinates moves the answer by hours.
* It finds the **hour, not the date**. A date off by weeks is not detected.
* Flash-lit colour night photos (some Cuddeback cameras) confuse the image model; SunCheck usually says "unsure" instead of guessing.
* Validated on two datasets (southern California and New Zealand). Other climates, the equator and polar summers are untested.
* **19 of 138 clean test cameras (14%) were reported "about 1 h off".** An hour is the size of a daylight-saving mismatch, and with a few dozen photos "follows DST" and "fixed standard time" are hard to tell apart. I could not verify whether these are real small clock errors or DST ambiguity, so the app words it "about an hour off, maybe daylight saving" and never as a failure. None was reported as more than 1.5 h off (`scripts/dst_check.py`).
* Caltech coordinates are approximate (the dataset gives no GPS).
* JS and Python parity was tested on 240x180 thumbnails; for your own full-size photos the browser resizes to 80x60 itself, which can differ slightly from the training tiles.
* Prior art: day/night-based timestamp reconstruction exists (e.g. [Sundial, arXiv:1901.09670](https://arxiv.org/abs/1901.09670)), and tools like CamTrapTools detect clock resets. I did not find an open, in-browser camera-trap tool that estimates the offset and refuses when unsure, but I did not search exhaustively.

## Data and credits

* [Caltech Camera Traps](https://lila.science/datasets/caltechcameratraps) (CDLA-Permissive 1.0). Beery, Van Horn, Perona. *Recognition in Terra Incognita*, ECCV 2018.
* [Wellington Camera Traps](https://lila.science/datasets/wellingtoncameratraps/) (CDLA-Permissive 1.0). Anton, Hartley, Geldenhuis, Wittmer. 2018. *Monitoring the mammalian fauna of urban areas using remote cameras and citizen science.* Journal of Urban Ecology 4(1). Both hosted by LILA BC.
* Fonts: Inter and Space Grotesk (SIL Open Font License, `web/vendor/fonts/`), served from the site itself.
* Land outlines: Natural Earth (public domain). 3D: [three.js](https://threejs.org) (MIT, `web/vendor/THREE_LICENSE.txt`).
* Demo thumbnails are small crops of dataset photos, (c) their contributors, shown under the dataset licenses.
* **AI tools used:** Claude (Anthropic) assisted with research, code and writing; all numbers above come from the scripts in this repo.

## Repo map

```
suncheck/   Python: sun.py, features.py, estimate.py, tzcheck.py
web/        the app (index.html, js/ incl. earth3d, hero, impact, sundome, tzcheck; model.json, demo/, vendor/)
scripts/    fetch_tiles, train_eval, make_demo, make_finding, verify_ampm, parity, screenshots
tests/      pytest: sun maths, offset recovery, refusal rules, model export, eval consistency
docs/       eval.json and screenshots
```

`python3 -m pytest -q tests` runs the tests (about 0.2 s); `node tests/js_checks.mjs` checks the JavaScript helpers.
