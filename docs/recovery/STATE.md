# STATE (update before every stop; max 30 lines)
Branch `recovery/rc2`. Date 2026-12-09. Baseline main `003306e`. Repo PUBLIC; private/ never committed.
G1 r9 DONE, STOPPED (missing unflagged 15>0). DEV data only. Logs tmp/g1r9 (report.log). Needs owner decision.
r9 v3 (1432 items): exact 1350 (=r8), missing 38, flagged 371=25.9%, aw 2 (v3-085 #16,#17), new wrong 0, dev1-5 8540->8540 (0.00%), boxes changed 0/640. npm test 488/488.
r9 aw cause: v3-085 row at y370 (truth row 4) gets ordinal 5. Line y349 holds noise '5'(conf 96, unknown col) + '13.10' fragment, split off by skew from the row line y360. `filled` branch (ocrAssociate.ts ~L337) counts it as a row. Row 5 (y416) unread, so truth row 5 pairs with row 4 values, conf 96, not flagged (app and scorer agree). Not a flag/scorer mismatch. Fix not made (ordinal by pitch needed; also breaks row 6 pairing).
r9 L restored (src/ocrAssociationRun.ts lostRows, gap>1.5x pitch): fires v3-130, v3-099, v3-085; covers 0 missing; 0 false. L kept (aw 2<=2, flagged 25.9%).
r9 U (src/ocrUnreadInk.ts, INK_BELOW=140): fires 0 docs, covers 0/15 missing unflagged (v3-084 row 6; v3-102 rows 3-7), 0 false U. Cause: (1) ink band 15-18 px < median detected word height 27 (v3-084) / 23 (v3-102), inflated by tall noise boxes; (2) noise boxes overlap the lost rows (1-3 per band). Ink exists (445-624 px in lost cell). U inert, no revert rule hit, kept.
Options for owner: median of box heights from digit-pattern words only; ignore boxes with conf<30 in the overlap test. Both change the stated rule.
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
