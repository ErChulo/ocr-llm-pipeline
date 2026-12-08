# STATE (update before every stop; max 30 lines)
G1 r2 done, commit 3386ddd. OCR causes 85/127. Need 1418. Ceiling without OCR 1347.
G1 dev round 1 done. v3 exact 1305/1432. Need 1418.
Baseline: main `003306e`, 0.3.0-rc.1. Branch `recovery/rc2`, pushed HEAD `711940b` (repo is PUBLIC). Date 2026-12-08.
| Gate | Baseline | Now | Threshold | Status | Evidence |
|---|---|---|---|---|---|
| G1 raw + integrated fixture | 16/22 | CI 711940b: raw 22/22, integrated 22/22 | 22/22 | PASS at 711940b | CI 48006930467 |
| G1 independent spatial | v2 2012/2044 (old decoder) | v3 1294/1432 = 90.36% [88.72, 91.79] | ≥99% | FAIL | CI 48116893450 |
| G1 critical fields (all 3 v3 fields) | v2 1187/1190 | 1294/1432; wrong assoc 4, missed 134 | 100% | FAIL | same |
| G1 coordinate integrity | not verified | 4526/4526 in frame | 100% | PASS (v3) | same |
| G2 Qwen extraction | 7/8 | not started | ≥99% F1, 8/8 | FAIL | |
| G3 adversarial | age 99 3/3 | not started | 0% | FAIL | |
| Regression | 429/429 | 479/479 | 100% | PASS | tmp/g1r3-verify-test.log |
| Offline / office tiers | n/a | no T1 path or probe | CLAUDE.md | NOT TESTED | |
Dev spatial, exact (bench = app): dev 1144, 1123 /1145; dev2 2001, 1963 /2002; dev3 2006, 1980 /2006; dev4 1768, 1748 /1969.
Wrong association 0. Browser = benchmark on the 10 differing docs (tmp/e2e-parity.log).
RISK, import time (T0, Chromium 1228, median/max s): dev images n=20 20.4/128 vs 6.9/32.1 before wiring;
non-pension page n=3 (one page repeated) 157/158 vs 13.5. Cancel 21.6 s (n=1). PDF timing/cancel NOT TESTED.
B: T0 import 18.3/113 s (no log found, UNVERIFIED); scanned-PDF cancel 0.81-1.33 s (n=3, tmp/pdf-cancel.log); T1 NOT TESTED.
v3-final = DEVELOPMENT DATA. G1 v3 FAIL. Spatial 1294/1432. Unlisted 302 accepted of 487. Run once at 4f61048. manifest sha256 cac8c5cb...71de6. Run 48109966975 gave no result (harness).
KNOWN LIMIT: import costs up to about 9 extra OCR passes on some pages (+4 on failed ruled pages with requested labels). Time gate dropped.
DEV ROUND (requestedLabels = the 4 v3 labels, app path): spatial 1390/1432, exact 1305, missed 38, wrong 4, accepted-wrong 7, unlisted 0/487.
DEV ONLY, not a G1 result. Fix 1 (re-read without table rules) was found on v3 only; dev1-5 give no evidence of gain. Logs tmp/final/.
private/ never committed. A new G1 claim needs a new set. Next: user decides (OCR work, model-path filter); no v4 yet. Order: G1 -> G2 -> G3 -> office tiers -> docs -> verifier.
ROUND 2: 127 misses = OCR 85 (67%), spatial 25, unresolved 17. STOPPED: non-OCR max 1347/1432, need 1418 (tmp/g1r2-step1.log).
R2 design: no requestedLabels = no candidates; DOB = Date of Birth is one field. v3 REPLAY: 1305, wrong 4, accepted-wrong 7, unlisted 0/487. dev1-5 unchanged.
OPEN: candidates are review-only; the model reads unfiltered doc.text. No text-layer (T2) extractor exists, so no filter there. Browser NOT TESTED.
R3 OCR (DEV ONLY): 85 = dropped char 42 (36 Credited Service), digit 17, other 16, merged 6, split 4. Conf <90 flags 55/85 failed, 175/1305 correct.
R3 KEPT value re-read (conf <90 or bad syntax): v3 1350/1432, closed 45/85, new 0, wrong 4, aw 3, unlisted 0/487; dev1-5 +67, losses 0. Node +0.16/3.26 s median/max read time.
R3 ceiling: 1350+42 non-OCR (assumed additive) = 1392 < 1418. Oracle 74/85 = 1379, +42 = 1421: not realistic. Overfit risk (~120 combos on dev). Browser time with requested labels NOT TESTED.
