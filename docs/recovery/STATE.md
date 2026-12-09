# STATE (update before every stop; max 30 lines)
Branch `recovery/rc2`. Date 2026-12-09. Baseline main `003306e`. Repo PUBLIC; private/ never committed.
G1 r8 STOPPED (missing unflagged 15>0). DEV data only. Logs tmp/g1r8. Needs owner decision.
r8 F1 (cut 90, in code src/ocrRecognize.ts flagLowConfidence): exact 1350/1432 (=A0), missing 38, flagged 371/1432=25.9% (<=30%), aw 2 (v3-085 #16,#17; A0 3), new wrong 0, dev1-5 0.00%. Log tmp/g1r8/report.log. Truth-token fail 4/1432 (tmp/g1r8/spatial.log).
r8 L (gap>1.5x median pitch): REVERTED (rule: aw>0). L fired on 3 docs, 0 false flags, covered 0 missing. All 15 unflagged missing = lost TRAILING rows (v3-084 row 6 is last; v3-102 keeps 2 rows, <3 so no pitch). No gap exists: limit. v3-085 aw: ordinal skip (row 4 unread) pairs truth row with a neighbour row.
G1 r7: Engine search closed (Tesseract.js stays). Now: metric record, accepted-wrong, row grouping. DEV data only (v3, dev1-5). No G1 claim.
Metric (RC_SPEC 3.4.1, commit 1d9f976): truth-token spatial >=99%, accepted-wrong = 0, missing/low-conf flagged; exact reported, not gated.
Terms: missing = no value; flagged = value + review flag; accepted-wrong = wrong, no flag; new wrong = correct in A0, accepted-wrong now.
Bake-off (S1/S1b, logs tmp/bakeoff): A0 1350/1432; A1 PSM11 1339 NOT PROMOTED; A2 adapter invalid 293/1432 NOT TESTED; A3 PP-OCRv5 re-read 1305 NOT PROMOTED.
A0: truth-token fail 4/1432; 82 fails = 38 missing + 44 wrong (41 flagged, 3 accepted-wrong). Header-match fails (3) not fixed by design.
Step 2 flag predicate: flagged = `syntaxValid===false` (shown "not accepted", src/OcrAssociationReview.tsx:33).
 Set at src/ocrAssociate.ts:199 (`valid = pattern && (!numeric || conf>=MIN_DIGIT_CONFIDENCE=80)`) and src/ocrRecognize.ts:130 (`kept>=80`, after re-read).
 v3-134 DOB: conf 85 after re-read, 85>=80, so syntaxValid=true, not flagged, wrong. Re-read trigger is 90 (ocrRecognize.ts:95), flag cut is 80: values 80..89 pass. F1 allowed.
Step 3 missing: page-level "Field not found" (notFoundLabels) covered 17/38 v3 missing. 21 were silent. Added notFoundRows (src/ocrAssociationRun.ts) + "Value not found: label, row N" in OcrAssociationReview. Row gaps cover 6 more (A0 dets: 23/38). 15/38 still silent: v3-084 row 6, v3-102 rows 3-7 (rows lost whole, no sibling shows the gap). Test in tests/ocrAssociationRun.test.mjs.
Steps R, F1(cut 90, 25.9%>25%), F2 (33.8%) REVERTED in r7: tmp/g1r7/report-{R,F1,F2}.log. Owner raised ceiling to 30% (RC_SPEC 88a83c4).
Remaining aw 3 (A0): v3-085 hire_date#5 read 05/02/1984 (truth 07/11/1983) conf 83; v3-085 dob#5 read 10/07/1954 (truth 05/14/1964) conf 82; v3-134 dob 91/07/1959 (truth 01/07/1959) conf 85. All conf 82-85: pass the 80 cut, fail 90. Flag cut 90 costs 25.9% flagged. Needs owner choice (cap or cut). STOPPED, no more rules.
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
