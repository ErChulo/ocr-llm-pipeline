# STATE (update before every stop; max 30 lines)
Branch `recovery/rc2`, pushed e2f6d52. Date 2026-12-09. Baseline main `003306e`. Repo PUBLIC; private/ never committed.
S1 bake-off (DEV only, no G1 claim). Metric: exact /1432 (frozen scorer), A0 = 1350. Fixed before any run.
PROMOTE only if exact >= 1384, new wrong = 0, accepted-wrong <= 3, dev1-5 loss <= 0.3%.
| Arm | Status | Result (640 docs) |
|---|---|---|
| A0 current | done | v3 1350/1432; aw 3; dev1-5 baseline |
| A1 page PSM 11 | done, NOT PROMOTED | v3 1339/1432 (-11); closed 54, lost 65; wrong 15; aw 1; dev1-5 lost 118/203/196/155/207 (8-10%); box changed 394 docs; spatial 1386 vs 1390; s/page med/max 2.86/34.3 vs 3.38/104.7. Logs tmp/bakeoff/A1-score.log |
| A2 PP-OCRv5 page | NOT TESTED | BLOCKED: `npm i paddleocr onnxruntime-web` in tmp/bakeoff denied by auto-mode check |
| A3 PP-OCRv5 re-read | NOT TESTED | same block |
Step 7 CSP feasibility: NOT TESTED (no promoted arm). Licence list: NOT TESTED (no install). Model sha256: none downloaded.
A1 note: PSM set with setParameters (page read only, reset to 3). Scratch variant tmp/bakeoff/recognizeX.ts; repo src unchanged.
S1b step 0 (2026-12-09): STOPPED. tmp/bakeoff has no package.json and no node_modules. Owner install not done. A2, A3 NOT TESTED. Repo package.json and lockfile unchanged.
S1b part 2 (2026-12-09): G1 bake-off part 2. Now: A3, then A2. Step 0 OK: install log shows paddleocr@1.2.1, onnxruntime-web@1.23.2; repo package.json+lock unchanged; tmp.json = 0 bytes (untracked, kept).
S1b step 1 (2026-12-09): STOPPED. Official HF repos PaddlePaddle/{PP-OCRv5_mobile_det,PP-OCRv5_mobile_rec,en_PP-OCRv5_mobile_rec} hold Paddle format only (inference.json, .pdiparams, .yml). No official ONNX. Nothing downloaded. A2, A3 NOT TESTED. Needs owner decision: paddle2onnx (new tool) or non-official ONNX source.
Prev next: owner runs the install block in PROMPT_S1B_BAKEOFF.md, then /clear and rerun the prompt.
| Gate | Baseline | Now | Threshold | Status | Evidence |
|---|---|---|---|---|---|
| G1 raw + integrated fixture | 16/22 | CI 711940b 22/22; HEAD NOT TESTED (rounds 3-6 changed OCR code) | 22/22 | NOT TESTED at HEAD | CI 48006930467 |
| G1 independent spatial | v2 2012/2044 | v3 1294/1432 = 90.36% [88.72, 91.79] (run 4f61048); dev exact 1350/1432 | >=99% | FAIL | CI 48116893450 |
| G1 critical fields | v2 1187/1190 | 1350/1432 dev; wrong 4; aw 3 | 100% | FAIL | tmp/g1r5 |
| G1 coordinate integrity | n/a | 4526/4526 (v3) | 100% | PASS (v3) | same |
| G2 Qwen extraction | 7/8 | FAIL (baseline); NOT TESTED at HEAD | >=99% F1, 8/8 | FAIL | |
| G3 adversarial | age 99 3/3 | FAIL (baseline); NOT TESTED at HEAD | 0% | FAIL | |
| Regression | 429/429 | 479/479 at e2f6d52 | 100% | PASS | tmp/bakeoff/npm-test.log |
| Offline / office tiers | n/a | no probe, no T1 path | CLAUDE.md | NOT TESTED | |
v3-final = DEVELOPMENT DATA. A new G1 claim needs a new set (v4). Open: owner metric for "independent spatial" (audit 2), spec amendment (audit 1).
OPEN: model reads unfiltered doc.text (G3). Import time risk up to ~9 extra OCR passes. Order: G1 -> G2 -> G3 -> tiers -> docs -> verifier.
