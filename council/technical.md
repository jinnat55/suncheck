# SunCheck: Technical Judge review (GenHacks 2026, Healthcare & Environmental)

Checked: pytest (19 pass), `node tests/js_checks.mjs` (ok), README, docs/FACTS.md, docs/eval.json, SUBMISSION_v2.md, captions.srt, 13 video frames (one per 8 s), web/js source. I did not re-run training (LILA data is not in the repo; the README says so).

## Does it really work?
Mostly yes, with caveats.
- The pipeline is real. `web/js/` has sun.js, features.js, estimate.js, model.js, a 155 KB forest in model.json, and exif.js for user photos. Math.random appears only in the "Break the clock" error injection (app.js:269, 2 to 8 h) and the star field. The 40% to 15% panel is computed in impact.js from the photos' own P(night), not hard-coded.
- Evaluation is split by camera (178/177) and is conservative. The refusal behaviour is measured: at 20 photos it answers 0 of 735 trials (eval.json `by_n.20`).
- The video's "+2.0 h, error 0.3 h" card is a live injected-error run. It is real, but the error is random, not a tough case.
- Python/JS parity is claimed in parity.py. I did not run it.

## What looks faked or overclaimed
1. **The hero is cherry-picked.** Camera 7 is the one known-broken camera, excluded from the clean eval (eval.json note: "cct:7 excluded, known broken"). It was chosen because it is broken. The video never says so. The video and form are fine to show it, but they should call it a hand-picked broken camera.
2. **eval.json disagrees with the headline.** `by_n.40.all.wrong_over_1p5h` is 0.0019 (0.2%). The README, form and video say "about 1%". FACTS.md explains it ("separate random draw, not quoted"), but a judge opening eval.json sees 0.2% beside cct 0% and wel 1.5%, and a pooled figure of 0.2% cannot sit between those. The `all` row is not the pool of the other two rows, which looks like a bug. The 1% is not in the file; it is derived by hand from the cct and wel rows. That is **unsupported by eval.json as written** (supported only by FACTS.md's own arithmetic).
3. **Clean-run counts conflict.** eval.json `clean_run` says ok 120 / shifted 8 / unsure 9. The README says 110 / 19 / 9. The README's numbers match `clean_run_app_buckets` (39+71 ok, 9+10 small, 1+8 unsure), so it is explainable, but the top-level key is stale.
4. **Hint text says "usually" with no evidence.** The video card says a +2 h error "usually means the wrong time zone". The tzcheck rule is a lookup against common causes, never validated (README says "a hint, not a proof"). The video's own caption "an AM and PM flip" is narrated over a card showing a time-zone cause. That is a visual and audio mismatch.
5. **The 5,000-photo figure is an extrapolation.** The README labels it as one. The form's "probably more" is not supported by FACTS.md. FACTS.md supports only "at least 74 of 400".
6. **Eval offsets.** "Random injected offset" has no range stated in README or form. The demo button injects 2 to 8 h. If the eval used a different range, the two are not the same test.
7. **"Real 3D Earth"** is accurate (three.js). The texture is stylised, and the README says so.

## Is the hard part on screen?
Partly. The hard parts are the held-out evaluation, the refusal logic, and the sun-versus-image search. The video shows the sun-versus-image idea well (frames 1 to 3, 0:00 to 0:24). The refusal is shown only as text: a stat card and one line of narration ("says it cannot tell"). No refused camera is shown. No uploaded-photos run is shown (`Use my own photos`). The limits slide at the end is honest but static.

## Scores (1-10)
- **Impact: 7.** The 40% to 15% panel (impact.js, video frame 7) and the "midnight became noon" finding (README, frame 12) show real harm to real studies. Held back by narrow audience (camera-trap researchers) and a demo camera that is hand-picked.
- **Technical execution: 7.** It is real and tested (19 py tests, JS checks, camera-level split, refusal measured, DST handled). Held back by the eval.json inconsistency, evaluation not re-runnable, two datasets only, and 14% of clean cameras flagged "about 1 h" with the cause unverified.
- **Creativity: 8.** Using the sun as free ground truth to audit clocks, plus refusing when unsure, plus the AM/PM dataset bug, is a fresh angle. Prior art (Sundial) is cited honestly.
- **Presentation: 7.** The video is clean: voiceover, captions, readable cards, a 1:45 length, and honest limits at the end. Weaknesses: the 3D Earth is decoration, not evidence; the "Break the clock" card carries the AM/PM mismatch; the stat cards read like a table slide for 20 s of the second half.

## What would make a judge say "whoa" (3 changes, no new features)
1. **Open the video with the AM/PM finding.** The 12:22 AM stored as 12:22 evidence cards (frame 12) are the most surprising item and are buried at 1:17. Lead with "a famous benchmark has ~5,000 midnight photos filed at noon", then show the tool catching it.
2. **Show a refusal on screen.** Run the sample audit on a camera that returns "unsure" (9 clean cameras do) next to the camera that is confidently broken. That makes "refuses when unsure" visible instead of spoken.
3. **Show the user-photo flow for ten seconds** (drop a folder, enter coordinates, get the CSV and camtrapR export). The export is already in the app and README, but not in the video, so judges cannot see that it is usable.

## Single biggest weakness
The headline accuracy claim cannot be checked from the repo. eval.json's own pooled row says 0.2%, the docs say about 1%, the numbers cannot be re-run, and the video's hero camera is the one excluded from the evaluation. A skeptical judge will find the inconsistency in two minutes. Fix the `all` row (or drop it), say "hand-picked broken camera" on screen, and state the injected offset range in the README.
