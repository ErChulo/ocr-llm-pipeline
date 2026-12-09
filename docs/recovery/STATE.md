# STATE (update before every stop; max 30 lines)
Branch `recovery/rc2`. Date 2026-12-09. Baseline main `003306e`. Repo PUBLIC; private/ never committed.
G1 r10 DONE, G1 DEV WORK FROZEN (owner). DEV data only. Logs tmp/g1r10, tmp/g1r10b (reproduction, identical).
r10 D1+D2 (shipped): exact 1350/1432, missing 38 (U covers 15, unflagged 0), flagged 371=25.9%, aw 2 (v3-085 #16,#17), new wrong 0, dev1-5 delta 0.00%, U fires 5 docs, false U 2 docs.
D1 RESTORED by owner. Rule 'false U on any document' retired (false U = one look; missing unflagged = silent loss). False U is reported as a count. Ceiling 30% stays.
KNOWN G1 RISKS: v3-085 aw 2; 3 header-match failures; U precision 3/5 docs. Threshold not weakened. G1 critical fields FAIL (dev). RC_SPEC 3.4.1. npm test 488/488.
(r9 below, shortened)
r8 F1 (cut 90, in code src/ocrRecognize.ts flagLowConfidence): exact 1350/1432 (=A0), missing 38, flagged 371/1432=25.9% (<=30%), aw 2 (v3-085 #16,#17; A0 3), new wrong 0, dev1-5 0.00%. Log tmp/g1r8/report.log. Truth-token fail 4/1432 (tmp/g1r8/spatial.log).
G1 r7: Engine search closed (Tesseract.js stays). Now: metric record, accepted-wrong, row grouping. DEV data only (v3, dev1-5). No G1 claim.
Metric (RC_SPEC 3.4.1, commit 1d9f976): truth-token spatial >=99%, accepted-wrong = 0, missing/low-conf flagged; exact reported, not gated.
Terms: missing = no value; flagged = value + review flag; accepted-wrong = wrong, no flag; new wrong = correct in A0, accepted-wrong now.
Bake-off (S1/S1b, logs tmp/bakeoff): A0 1350/1432; A1 PSM11 1339 NOT PROMOTED; A2 adapter invalid 293/1432 NOT TESTED; A3 PP-OCRv5 re-read 1305 NOT PROMOTED.
A0: truth-token fail 4/1432; 82 fails = 38 missing + 44 wrong (41 flagged, 3 accepted-wrong). Header-match fails (3) not fixed by design.
Step 2 flag predicate: flagged = `syntaxValid===false` (shown "not accepted", src/OcrAssociationReview.tsx:33).
 Set at src/ocrAssociate.ts:199 (`valid = pattern && (!numeric || conf>=MIN_DIGIT_CONFIDENCE=80)`) and src/ocrRecognize.ts:130 (`kept>=80`, after re-read).
 v3-134 DOB: conf 85 after re-read, 85>=80, so syntaxValid=true, not flagged, wrong. Re-read trigger is 90 (ocrRecognize.ts:95), flag cut is 80: values 80..89 pass. F1 allowed.
Steps R, F1(cut 90, 25.9%>25%), F2 (33.8%) REVERTED in r7: tmp/g1r7/report-{R,F1,F2}.log. Owner raised ceiling to 30% (RC_SPEC 88a83c4).
| Gate | Baseline | Now | Threshold | Status | Evidence |
|---|---|---|---|---|---|
| G1 raw + integrated fixture | 16/22 | CI 711940b 22/22; HEAD NOT TESTED | 22/22 | NOT TESTED at HEAD | CI 48006930467 |
| G1 independent spatial | v2 2012/2044 | A0 truth-token 1428/1432 = 99.72% (dev data, no claim) | >=99% | NOT TESTED (needs v4) | tmp/g1r5/spatial.log |
| G1 critical fields | v2 1187/1190 | dev: aw 3 | aw 0 | FAIL (dev) | tmp/g1r5 |
| G1 coordinate integrity | n/a | 4526/4526 (v3) | 100% | PASS (v3) | tmp/g1r5 |
| G2 / G3 | FAIL (baseline) | NOT TESTED at HEAD | | FAIL | |
| Regression | 429/429 | 480/480 (tmp/g1r8/npm-test-final.log) | 100% | PASS | tmp/g1r8/npm-test-final.log |
| Offline / tiers | n/a | no probe, no T1 path | CLAUDE.md | NOT TESTED | |
OPEN: model reads unfiltered doc.text (G3). Order: G1 -> G2 -> G3 -> tiers -> docs -> verifier.
