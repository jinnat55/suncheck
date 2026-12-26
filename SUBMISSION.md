# SunCheck: Devpost submission text

- **Name:** SunCheck
- **Tagline:** Does your camera trap's clock agree with the sun?
- **Track:** Healthcare & Environmental
- **Live demo:** https://jinnat55.github.io/suncheck/
- **Code (MIT):** https://github.com/jinnat55/suncheck

## Inspiration
Wildlife researchers use camera traps to learn when animals are active, and that analysis trusts the time stamp on every photo. When a camera's clock is wrong, a night photo gets filed in daytime and nothing warns you. While working with a public camera-trap benchmark we found photos stamped in the noon hour whose own printed banner says they were taken just after midnight.

## What it does
SunCheck audits a camera trap's clock using only the photos. It estimates whether each photo looks like day or night, compares that with where the sun really was at the recorded time and place, and searches for the clock shift that makes the two agree. When the evidence is weak, it says "can't tell".

- A 3D Earth shows the day/night line for the recorded time and for the corrected time.
- A month-by-month audit finds clocks that were reset or flipped part-way through a deployment.
- It shows what a wrong clock does to a study: on the demo camera, 40% of night-looking photos are filed in daylight as stamped and 15% after correction.
- "Break the clock" adds a random error (a simulation) so you can watch SunCheck find it.
- "Try only 20 photos" shows it refusing when there is too little evidence.
- Researchers can download corrected timestamps (CSV) or a time shift table for the R package camtrapR.

Everything runs in the browser. No photo is uploaded.

This is an Environmental entry: it is about the quality of wildlife research data.

## How we built it
Python for training and evaluation, JavaScript for the app. A 40-tree random forest on 14 brightness and colour features of an 80x60 tile of each photo gives the probability of night. NOAA-style solar position, a logistic curve for how likely night is at each sun height, and a search over 144 clock shifts in 10-minute steps. The 3D Earth uses three.js with a custom shader; the land texture is drawn from Natural Earth outlines. Data: Caltech Camera Traps and Wellington Camera Traps (LILA BC).

## Results on held-out cameras
Cameras, not photos, are split into 178 for training and 177 for testing. With 40 photos per camera and a random injected clock error (560 trials), SunCheck answered 94% of trials. About 1% of its answers were wrong by more than 1.5 hours (6 of 530). The median error was 20 minutes.

## Challenges
- Colour night photos from flash cameras can fool the image model, so SunCheck refuses when the photos fit no single shift.
- Daylight saving: of 138 clean test cameras none was called "clock is off", but 19 came out "about 1 h off". We could not verify whether these are daylight saving or real small errors, so the app words it as a question.

## Accomplishments
- Refusal thresholds were chosen on training cameras only, then tested on unseen cameras.
- A dataset finding: at least 74 of 400 sampled "noon" photos in Caltech Camera Traps show an AM banner.
- It explains what the clock error would do to a study, not only that it exists.

## What we learned
A tool that says "can't tell" is easier to trust than one that always answers.

## What's next
Check the "about 1 h off" cameras with photos from both seasons, recover the date as well as the hour, and test near the equator and in polar summers.

## Related work
Sundial (arXiv:1901.09670) reconstructs timestamps from daylight. camtrapR and the R package ct apply a clock shift you already know; we did not find a tool that estimates it from camera-trap photos and refuses when unsure.

## Built with
python, numpy, scikit-learn, javascript, three.js, webgl, glsl, html5, css3, github-pages, playwright, ffmpeg, piper

## AI tools used
Claude (Anthropic) helped with research, code and writing. The video narration is an AI voice (Piper TTS).
