# FACTS: every number and claim in the app, README, form and video, with its source

As of 22 Dec 2026. Evaluation numbers come from `docs/eval.json` (made by `scripts/train_eval.py`); none changed in v2.

| Claim | Value | Source |
|---|---|---|
| Held-out split | 178 train / 177 test cameras | docs/eval.json `n_train_cams`, `n_test_cams` |
| Trials at 40 photos per camera | 560 | docs/eval.json `by_n.40.all.trials` |
| Answered | 94.1% of trials | `by_n.40.all.answered` |
| Wrong by more than 1.5 h | about 1% of answered trials: Caltech 0 of about 130, Wellington 1.5% (about 6 of 400), pooled about 6 of 530 = 1.1% | `by_n.40.cct` and `by_n.40.wel`. The `all` row (0.2%) came from a separate random draw and is not quoted |
| Median error | 20 minutes (0.333 h) | `by_n.40.all.median_err_h` |
| Within 1 h (of answered) | 92% | `by_n.40.all.within_1h` |
| Clean cameras | 138; 0 called "clock is off"; 19 (14%) "about 1 h off", possibly daylight saving, unverified | README table, scripts/dst_check.py |
| Night-looking photos in daylight, demo camera 7 | 40% as stamped, 15% after correction (288 photos) | computed live in the browser from the photos (web/js/impact.js) |
| Noon finding | at least 74 of 400 sampled "noon" photos were after midnight (lower bound) | scripts/make_finding.py, scripts/verify_ampm.py |
| Hero photo | Caltech camera 7, 3 Jul 2011 13:00:48 recorded, sun +79 deg recorded, -33 deg at +12 h | web/js/sun.js (position) |
| Narration | AI voice (Piper TTS, en_US-ryan-high) | video build files |
| AI help | Claude (Anthropic): research, code, writing | README |

## Never claim
- That the "about 1 h off" cameras are daylight saving (unverified).
- That nobody else built a similar tool (only: "I did not find one").
- That the Earth texture is satellite imagery (it is stylised, from Natural Earth outlines).
- That SunCheck recovers the date, or works near the equator or at polar summers (untested).
- That it used Deployxa.

## More sourced numbers (added 22 Dec after review)
| Claim | Value | Source |
|---|---|---|
| Day/night accuracy on unseen cameras | 95.9%; colour-only baseline 85.5% | docs/eval.json `image_accuracy`, `colour_only_accuracy` |
| 100 photos per camera | 55 trials, 90.9% answered, 0 wrong, all Caltech (Wellington has no 100-photo trials) | `by_n.100` |
| Injected clock error in the evaluation | uniform from -12 h to +11 h 50 min, 10-minute steps | scripts/train_eval.py line 71; `injected_offset_hours` |
| Pooled error rate at 40 photos | 6 wrong of 530 answered = 1.1% (derived by hand from the two dataset rows) | `by_n_40_pooled_from_datasets` |
| Noon photos in the benchmark | 27,889 in the 12 o'clock hour of the day, 273 in the 12 o'clock hour of the night | scripts/make_finding.py on the LILA metadata (data not in repo) |
| Banners read by OCR | 91 readable of 400 (74 AM, 17 PM) | data/ampm_ocr.json |
| Camera 7 | 330 photos; flagged months Jul 2011 +11.8 h, Aug 2011 +11.8 h, Dec 2011 +10.5 h; 3 of 3 judged months are off; the other 10 of 13 have too little evidence | computed live by the app (month audit, minimum 25 photos per month) |
| camtrapR and `ct` apply a shift and do not estimate it | camtrapR `timeShiftImages` takes a time shift table; `ct_correct_datetime` takes a correction table | search.r-project.org camtrapR timeShiftImages; rdrr.io ct_correct_datetime (read 22 Dec). "I did not find a tool that estimates it" is the safe wording |
| Prior art | Sundial (arXiv:1901.09670) reconstructs timestamps from day/night; SunCheck differs by using the sun model per camera and refusing when unsure | README "Limits" |

## Honest framing to keep
- Camera 7 was chosen because it is a real broken camera. It is not part of the clean evaluation. Say so.
- "Break the clock" is a simulation (a random 2-8 h error added by the app). Say so.
- The 15% left after correction is photos where the model and the corrected sun still disagree (model error, and month shifts that differ); it is not unexplained.
- The "likely cause" text is a hint from a lookup table of common mistakes, not a measurement.
- The 5,000 noon-photo figure is an extrapolation; only "at least 74 of 400 sampled" is a count.
