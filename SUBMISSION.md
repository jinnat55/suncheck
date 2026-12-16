# Devpost submission text: SunCheck (GenHacks 2026)

**Track:** Healthcare & Environmental
**Tagline:** Every photo knows if it was day or night. Does your camera's clock agree?
**Video:** (add the YouTube link here, embedding on, public or unlisted)
**Code:** https://github.com/jinnat55/suncheck

## Inspiration
Camera traps are how ecologists learn when wild animals are active. Every analysis of "nocturnal vs diurnal" trusts the camera's clock, and clocks drift, get reset, or are set to the wrong zone. Nobody can see that mistake in a spreadsheet, but a night photo stamped at noon is obvious to anyone who looks at the picture and knows where the sun was.

## What it does
SunCheck audits camera-trap timestamps in the browser. For each photo it estimates "looks like day or night". It computes where the sun was at the recorded time and place, then searches for the clock correction that makes the two agree. It reports the shift with a confidence, a month-by-month verdict (to catch clocks that jumped), the photos that still disagree, and corrected timestamps as CSV. When the evidence is weak (too few photos, no day/night variation, photos that fit no single clock) it says **unsure** instead of guessing. You can turn the clock yourself with a slider, or press "Break the clock" to inject a random error and watch SunCheck find it. Photos never leave your computer.

## What we found
In the public Caltech Camera Traps metadata, 27,889 photos are stamped in the 12 o'clock hour of the day and only 273 in the 12 o'clock hour of the night. The cameras print their own time on the photo, and OCR of 400 random "noon" photos shows that 12:xx AM was stored as 12:xx, which reads as noon. At least 74 of the 400 were provably after midnight (a lower bound: most banners were unreadable), so thousands of dark infrared photos carry a noon timestamp. SunCheck also flags one Caltech camera whose clock was about 12 hours off in July, August and December 2011.

## How we built it
* Python: a 40-tree random forest on 14 brightness/colour features of an 80x60 tile of each photo; a NOAA-style solar elevation model; a tempered likelihood over 144 candidate clock shifts; refusal rules. Trained and evaluated with **whole cameras held out** (178 train, 177 test).
* JavaScript: the same feature code, forest and estimator re-implemented for the browser (feature differences below 3e-5, 100% class agreement on 75 test thumbnails), canvas charts, an orthographic globe with the day/night terminator, EXIF reading for your own photos.
* Data: Caltech Camera Traps and Wellington Camera Traps (LILA BC, CDLA-Permissive 1.0).

## Evaluation (unseen cameras, injected clock errors)
With 40 photos per camera: answers 94% of the time, wrong by more than 1.5 h in 0.2% of 560 trials, median error 20 min, 92% within one hour. With 100 photos: 0 wrong in 55 trials. Day/night accuracy on unseen cameras 95.9% (colour-only baseline 85.5%).

## Challenges
Flash-lit colour night photos fool a brightness model (SunCheck refuses those cameras instead of guessing). Daylight saving time looked like a 1-hour clock error until we modelled "follows DST" and "fixed standard time" separately. Our first sun model was too soft, and we calibrated it on training cameras only.

## Accomplishments
A tool that is honest about its limits: it says "unsure", it was tested on cameras it never saw, and it found a real bug in a public benchmark.

## Limits (we say this in the app and README too)
Needs day and night photos; finds the hour, not the date; wrong coordinates or zone shift the answer by hours; tested only on southern California and New Zealand; 19 of 138 clean test cameras (14%) were reported "about 1 h off" (the size of a daylight-saving mismatch; none was reported as more than 1.5 h off) and we could not verify whether those are real; Caltech coordinates are approximate.

## What's next
Date recovery, more climates (tropics, high latitude), audio recorders (AudioMoth), and a Python CLI for batch audits.

## AI tools used
Claude (Anthropic) for research, code and writing. The demo video narration is an AI voice (Piper TTS, en_US-lessac-high). Final numbers come from the scripts in the repo.

## Built with
python, scikit-learn, numpy, javascript, html5-canvas, css, playwright, ffmpeg, piper-tts, LILA BC datasets
