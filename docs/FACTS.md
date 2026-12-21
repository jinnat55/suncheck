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
