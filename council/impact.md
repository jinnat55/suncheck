# SunCheck: Impact judge review (GenHacks 2026, Healthcare & Environmental)
Reviewed: README.md, docs/FACTS.md, SUBMISSION_v2.md, captions.srt, 13 video frames (1 per 8 s), web search. No repo files edited.

## Scores (1-10, 25% each)
- **Impact: 6.** Real but niche, and the demo's proof is staged. Evidence: frames 1-3 show a 12 h flip; frame 5 shows "You added an error of -2.3 h" (README: "Break the clock" injects it). The only organic findings are camera 7 and the noon bug.
- **Technical execution: 8.** Camera-level held-out split, refusal rules, JS/Python parity, limits stated. Evidence: README eval table (177 test cameras, 94.1% answered, ~1% wrong >1.5 h, median 20 min). Thresholds sit at the grid edge and were not re-searched (README says so).
- **Creativity: 7.** Using the sun as a free clock reference is neat; the 3D day/night Earth is the novel visual. Sundial (arXiv:1901.09670) already did day/night timestamp reconstruction. The README admits it and the Devpost text omits it.
- **Presentation: 8.** The video hooks in 6 s ("1 PM... it is night", frames 1-3). The honest-limits slide (frame 12) is rare. Captions are clean. Weak spots: no human face or field context; the stats slides (frames 9-10) are generic.
- **Weighted overall: 7.25.**

## Who uses it, and do they feel it?
Users: camera-trap ecologists, wildlife-monitoring data managers, and benchmark curators (LILA, Wildlife Insights-type pipelines). The pain is real and felt:
- camtrapR ships `timeShiftImages` for the purpose, and its Google-group threads show users stuck with wrong time stamps.
- Camelot has threads titled "Time Stamp Error", "Changing Timestamps" and "Timestamp Issue".
- `ct::ct_correct_datetime` exists too. These tools apply a shift the user already knows. The user typically finds out by noticing odd activity or by logging a visit. Nobody I found estimates it from photos. That is the real gap, and it is the pitch's best line. I found no source for how common large errors are. The deck never says how many users, cameras or studies are affected.
- Prior art: Sundial (day/night timestamp reconstruction) is cited in the README only.
- The "Healthcare" half of the track is not served. The framing is wildlife and environmental only.

## Is every number sourced? (against docs/FACTS.md)
Supported in FACTS: 178/177 split, 560 trials, 94.1%, ~1% (Caltech 0/~130, Wellington 1.5%), 20 min, 92% within 1 h, 138 clean/19 "about 1 h", 40%->15% (288 photos), 74/400, hero photo +79 / -33 deg.
**Not in FACTS (claim has no source row):**
1. 95.9% accuracy vs 85.5% baseline (README table).
2. 100-photo row: 0 wrong, 90.9% answered.
3. "~5,000 (range 4,100-6,200)" and "91 of 400 banners readable" (README, Devpost). Labeled an extrapolation, but the row is missing.
4. Camera 7: "3 of 13 months", 330 photos, +11.8 h Jul/Aug, +10.5 h Dec (video frame 4, caption, README). No source row.
5. 27,889 noon vs 273 midnight photos (README, app).
6. Parity figures (3e-5, 0.003, 75 thumbnails).
7. "camtrapR and ct apply but do not estimate" (README, FACTS "Never claim" only covers "nobody else"). My search supports it, but FACTS should cite the docs.
8. "CamTrapTools detect clock resets" (README).
Other issues:
- 40%->15% is shown with one uniform correction, but the month panel shows 3 different shifts and "38% photos still disagree". The 15% residual is never explained (it is model error plus dusk/dawn). A skeptical judge reads that as "the fix still leaves 15% wrong".
- "Wrong by more than 1.5 h, ~1%" is easy to over-read. A clock off by 20-60 min, the common drift or DST case, is below the tool's resolution. The 14% "about 1 h off" cameras are unexplained.

## Problem real beyond the dataset?
Yes for the problem: camtrapR, `ct` and Camelot all treat clock correction as routine. Unproven for the tool: both datasets are old, public, hand-curated Caltech and Wellington sets. No camera from a live project is audited, and the equator and polar sites are untested. Unproven for the user: nobody has used it, and no ecologist is quoted.

## 15-second test for a non-ecologist
Passes on the hook: one image, a 1 PM stamp and a night photo. It is a clear "something is wrong". The stakes line ("night life counted as daytime activity") only arrives at 0:50. The 3D Earth hero adds beauty but explains nothing about stakes.

## What would make a judge say "whoa" (reusing existing assets only)
1. **Lead the video and the Devpost with the benchmark bug** (frame 11: 12:22 AM stored as noon, thousands of photos). It is real, found, checkable, and the only organic discovery. Move it from 1:18 to 0:10. The "Break the clock" +2.0 h card stays as a demo, labeled "simulated".
2. **Put the camtrapR/ct gap on screen**: "They apply a shift. SunCheck finds it." Use the existing export button (timeShiftTable, `time_offset_seconds`). It turns the tool from a viewer into a pipeline step, and answers "who uses it" in one line.
3. **Show the real-vs-injected split plainly**: label camera 7 (organic, 3 bad months) as the real find and Break-the-clock as a test. Add the missing FACTS rows. Say once that the residual 15% is model error. That earns trust faster than another stat.

## Single biggest weakness
The impact case rests on a staged or large-error demo (12 h flip, injected +2 h) while the realistic cases, drift of minutes and DST of 1 h, are exactly where the tool is unsure ("19 of 138 about 1 h off, unverified"). The user pain is real (camtrapR/Camelot), but the submission never shows a real-world error the tool caught that a human would otherwise have missed. Camera 7 and the noon bug are the closest, and neither is confirmed against ground truth.
