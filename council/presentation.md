# SunCheck – Presentation & Track Judge review (GenHacks 2026, Healthcare & Environmental)
Evidence: suncheck_demo_v2.mp4 (frames every 5 s), captions.srt, SUBMISSION_v2.md, thumbnail.png, README.md, docs/FACTS.md, app ?demo&still.

## Track fit
Environmental: yes, clean (wildlife-research data integrity). Healthcare: none; the form never says why it belongs here (no biodiversity/One Health/disease link). Fits the Environmental half only. Say so deliberately in the form, one line, or a judge does the mapping for you and may shrug.

## First 15 seconds
Words are strong (0:00-0:06: "one in the afternoon, sun high overhead... But look at the picture. It is night."). Pictures are not. Frames 0:00-0:15 are one near-static screen: landing page, headline, a thumbnail-size dark grey IR photo in a card. The viewer is told "it is night" but the photo is small, grey, and not obviously night on a dark UI. The hook is heard, not seen. The first visual change is the Earth/slider turn at ~0:15-0:19. Gripping by script, medium by picture.
- Attention drops: **~0:41-0:44** (the cause list "AM/PM, UTC, time zone, DST" while a static "+2.0 h" card sits on screen, repeated in two identical frames), and again hard at **~1:15** (three static stat tiles for ~15 s while 94/1/20 min are read out).
- One line I remember: **"Midnight became noon"** (finding slide) and "Does your camera's clock agree with the sun?". Not the 94% numbers.
- First question to the team: *"Your 40%→15% uses one correction on a camera whose clock is wrong in only 3 of 13 months. Is the correction applied per month, or 12 h to everything? And what is the remaining 15%?"*

## One story, identical numbers?
Mostly yes. 94% / ~1% / 20 min / 178-177 / 560 trials / 3 of 13 months / 288 photos / 40→15% / 74 of 400 match across video, form, README and FACTS. Mismatches:
1. Form says "about 5,000 photos (4,100-6,200)" for the noon bug; video says only "at least 74 of 400". Fine, but README and form lead with the extrapolation, video with the lower bound. Not wrong, inconsistent emphasis.
2. README "What is new in v2" lists a camtrapR/ct export; form and video never mention it. The best "this plugs into real workflows" fact is invisible in the pitch.
3. Video slide shows "1% ... (Wellington 1.5%)", but the narration says "about one percent". Matches FACTS (pooled 1.1%). OK. The README table's "Day/night accuracy 95.9%" is in neither video nor form.
4. Video narrates "Narrated by an AI voice" and "Built with Claude" over a near-unreadable limits slide.
Unsupported by FACTS: none outright. Soft spots: "the picture and the sky agree" (FACTS supports sun -33 deg at +12 h only); "That looks like an AM and PM bug" (FACTS: 91 of 400 banners readable, 74 AM; ok as "looks like"); "40%→15%" FACTS says computed live, but the video does not say the 15% is not zero or why.

## Scores (1-10)
- **Impact 7.** Real data-integrity problem, one concrete consequence (night life counted as daytime, 40%→15%, gallery_3_impact). Dock: only one dataset-level consequence shown, no named user or study; Healthcare link absent; domain is niche.
- **Technical execution 8.** Held-out by camera (178/177), refusal rules chosen on train only, JS/Python parity, FACTS file with "never claim" list. Dock: eval not re-runnable from the repo (README says so); DST ambiguity in 19/138 clean cameras is admitted, not solved.
- **Creativity 8.** Using the sun as a clock reference from photo content; "refuse when unsure"; the midnight-became-noon discovery is the standout. Prior art (Sundial) is disclosed honestly.
- **Presentation 6.** Voice, captions and honesty are good; the thumbnail and hero are handsome. But: ~35% of the runtime is static cards under narration (0:00-0:15 hero, +2.0 h card, 94/1/20 tiles); the "Honest limits" slide (~1:28-1:36) is a wall of ~7 pt text, unreadable at 1080p and over in 8 s; the best moment (finding) gets ~10 s; no moving demo of the app being used (no click, no drag, no Break the clock).

Total (avg): 7.25.

## What would make a judge say "whoa"
Existing assets only, no new features:
1. **Open on the evidence, full-screen.** Cut the first 6 s to: the actual dark IR photo filling the frame with its burned-in banner "1:00 PM", then the sun +79 deg. Existing frames, existing narration. Make "It is night" visible, not announced.
2. **Show the slider move.** Record the existing "turn the clock" drag/Break-the-clock live in real time (the app has both) for the 0:15-0:25 and 0:36-0:44 slots, replacing the held +2.0 h card. The Earth's terminator sweeping while the verdict flips from red x to green check is the whoa. It exists; it is currently a 2 s blip.
3. **Promote the finding.** Move "midnight became noon" (evidence cards already built) to right after the hook (~0:25), say "at least 74 of 400" with the banner crops zoomed, and cut the 94/1/20 tile hold to ~5 s. Replace the limits wall with 3 large lines (day AND night photos; hour not date; says "maybe" on DST) and keep the rest in the README.
(Small fix: add one form line for Healthcare track relevance, or drop the claim to a primary Environmental fit.)

## Single biggest weakness
The video explains instead of demonstrating. A judge hears about month-by-month audits, causes and a sky chart over static screenshots, and never sees the product respond to a hand. The product is interactive and visual; the video presents it as a slide deck, and the only live "aha" (clock turns, sky agrees) is under 3 seconds long.
