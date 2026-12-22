# SunCheck: Devpost submission text (v2)

Track: Healthcare & Environmental
Live demo: https://jinnat55.github.io/suncheck/
Code (MIT): https://github.com/jinnat55/suncheck
Video: https://youtu.be/7RiewGR6zhQ   (file: suncheck_demo_v2.mp4, 1:45, AI voiceover, captions in captions.srt)

## Tagline (under 60 characters)
Does your camera trap's clock agree with the sun?

## Inspiration
Wildlife researchers use camera traps to learn when animals are active. That analysis trusts the time stamp on every photo. When a camera's clock is wrong, a night photo is filed at noon and the result is bent without any warning. While reading a public camera-trap benchmark, I found photos stamped "12 o'clock noon" that were taken after midnight.

## What it does
SunCheck audits a camera trap's clock using only the photos. For each photo it estimates how bright the scene looks (day or night), compares that with where the sun really was at the recorded time and place, and searches for the clock shift that makes the two agree. It says "can't tell" when the evidence is weak.

New in v2:
- A real 3D Earth shows the day/night line for the recorded time and for the corrected time, over one real photo.
- A month-by-month audit finds clocks that were reset or flipped part-way through a deployment.
- A panel shows what a wrong clock does to a study: the share of night-looking photos filed in daylight, before and after the correction (40% to 15% for the demo camera).
- A sky chart shows where the sun was above the camera at both times.
- SunCheck suggests a likely cause for a shift (AM/PM flip, UTC stamped as local, time-zone mix-up, daylight saving) and says when daylight saving cannot be told apart from a real one-hour error.
- An overview of all audited cameras and a printable report.
Everything runs in the browser. No photo is uploaded.

## How I built it
- Python for training and evaluation (`suncheck/`), JavaScript for the app (`web/js/`). A parity test checks that both give the same answers.
- A 40-tree random forest on 14 simple brightness and colour features of an 80x60 tile of each photo gives P(night). It is exported as a 155 KB JSON file.
- NOAA-style solar elevation, a logistic curve P(night | elevation), and a grid search over 144 clock shifts (10-minute steps) with a tempered likelihood.
- Refusal rules: at least 25 photos, enough day/night variation, a limit on photos that fit no shift, and a confidence floor.
- three.js (MIT, bundled) with a custom shader for the 3D Earth. The land texture is drawn from Natural Earth outlines, not satellite imagery.
- Data: Caltech Camera Traps and Wellington Camera Traps (LILA BC).

## Evaluation (held-out cameras)
Cameras, not photos, are split into train (178) and test (177). With 40 photos per camera and a random injected offset (560 trials): answered in 94% of trials, wrong by more than 1.5 h in about 1% of answered trials (Caltech 0 of about 130, Wellington 1.5%), median error 20 minutes. Numbers are in `docs/eval.json` and the README; the evaluation data is not bundled, so they can be read but not re-run from the repo.

## Challenges
- Colour night photos from flash cameras and dense fog look like day or night in odd ways, so SunCheck refuses instead of guessing.
- Daylight saving: on 138 clean test cameras, none was called "clock is off", but 19 (14%) came out "about 1 h off", which may be daylight saving. This is not verified. The app now says so.
- The first version of the 3D hero was too heavy for software rendering, so I added a still mode for tests and a 2D fallback when WebGL is missing.

## Accomplishments
- Held-out evaluation by camera, with the refusal rules chosen on training cameras only.
- A dataset finding: at least 74 of 400 sampled "noon" photos in Caltech Camera Traps were taken after midnight (a sample result; scaled up it suggests about 5,000 photos, range 4,100 to 6,200, probably more because many banners are unreadable).
- A tool that explains what the clock error would do to a study, not only that it exists.

## What I learned
Refusing is a feature. A tool that says "can't tell" is easier to trust than one that always answers.

## What's next
- Check the "about 1 h off" cameras with photos from both seasons.
- Recover the date, not only the hour.
- More climates: near the equator and polar summers are untested.

## Built with
Python, NumPy, scikit-learn, JavaScript, three.js, WebGL (GLSL), HTML/CSS, GitHub Pages, Piper TTS (voiceover), ffmpeg, Playwright

## AI tools used
Claude (Anthropic) helped with research, code and writing. The video narration is an AI voice (Piper TTS). All numbers come from the scripts in the repository.

## Image captions
1. thumbnail.png: One real photo, two clocks. The camera says 1:00 PM, the photo looks like night.
2. gallery_1_hero_corrected.png: After a +12 h correction the sun is 33 degrees below the horizon and the photo and the sky agree.
3. gallery_2_verdict.png: Month-by-month audit: this camera's clock is wrong in all 3 months that can be judged (the other 10 have too little evidence).
4. gallery_3_impact.png: What a wrong clock does to a study: 40% of night-looking photos are filed in daylight as stamped, 15% after correction.
5. gallery_4_sky.png: The sky above the camera at the recorded time (red ring) and the corrected time (green dot).
6. gallery_5_cause.png: After Break the clock adds a random error, SunCheck finds it and suggests a likely cause.
7. gallery_6_finding.png: Dataset finding: photos stamped 12 o'clock noon that were taken after midnight.

## Do not tick
"Best Use of Deployxa": SunCheck is hosted on GitHub Pages, not Deployxa.


## Added 22 Dec (after review)
- Track fit: the entry fits the Environmental half (data quality for wildlife research).
- Prior art: Sundial (arXiv:1901.09670) reconstructs timestamps from day and night. camtrapR timeShiftImages and the R package ct apply a given shift but I did not find a tool that estimates it from the photos; SunCheck exports a camtrapR time shift table.
- Camera 7 is a hand-picked real broken camera, outside the clean evaluation. Break the clock is a simulation.
