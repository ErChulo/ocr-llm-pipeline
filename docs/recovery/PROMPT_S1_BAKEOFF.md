# Session 1 prompt: G1 OCR engine bake-off

Paste to Claude Code after /clear: `Read docs/recovery/PROMPT_S1_BAKEOFF.md and follow it.`

```
GATE: G1 OCR engine bake-off. DEV DATA ONLY. No G1 claim. One gate. Four arms. No sweep.
Read CLAUDE.md, STATE.md, docs/recovery/AUDIT_2026-12-09.md. Never read acceptance dirs.
Never Read bench jpgs (code may load them). Logs to tmp/bakeoff/*.log.
Delegate runs to bench-runner. Reports: 15 lines.
STATE first: "G1 bake-off. Now: A0-A3 on the r5 640 docs."

0. git push origin recovery/rc2 (includes 35b4420). git ls-files private must be empty.
1. Write in STATE before any run: arms, metric, promote rule. Do not change them after.
2. Scratch only: tmp/bakeoff/ with its own package.json. Repo package.json and lockfile
   stay unchanged. Never commit models. Record sha256 of every model file.
3. Data: the same 640 docs as r5. Scorer tests/fixtures/associationMetrics.mjs (frozen).
   A0 = tmp/g1r5/before cache (1350/1432).
4. Arms. One change each. No combinations.
   A0 current pipeline.
   A1 Tesseract page read with tessedit_pageseg_mode 11. Nothing else changes.
   A2 PP-OCRv5 mobile detector + English mobile recognizer (official PaddlePaddle ONNX
      models) on onnxruntime-web WASM, 1 thread, run in Node. Use the npm package
      `paddleocr` or `ppu-paddle-ocr`. State which one and pin the version.
      Adapter: each detected text box becomes MeasuredOcrWord entries split on spaces.
      Split box width by character count. Spatial layer unchanged.
      Keep the current value re-read.
   A3 Current pipeline. The value re-read uses the PP-OCRv5 English recognizer on the same
      crop (3x view and darkened view, same agree rule). Boxes unchanged.
5. Per arm report: exact /1432; failure map by type (missed, dropped decimal, extra, digit,
   other); closed vs A0; new wrong; accepted-wrong; dev1-5 delta; box agreement with truth
   (IoU >= 0.5) /1432; median and max seconds per page (record only); model bytes.
6. Promote rule, fixed now. An arm promotes only if: exact >= A0+34 (half the gap of 68),
   new wrong = 0, accepted-wrong <= 3, dev1-5 loss <= 0.3%.
   No arm promotes: stop. Do not combine arms. Do not tune.
7. Promoted arm only: feasibility test under the release CSP in Chromium from file://, with
   workers and threads forced off. Load the model, read one crop. Report PASS or FAIL and
   the single-file HTML size delta. Do not wire it into the app.
   Airgap checks, same run: (a) model bytes and WASM binary embedded, no CDN path;
   (b) all network blocked in Chromium, log requests, 0 allowed;
   (c) the package's own fetch stubbed to throw, engine still reads the crop;
   (d) list every http:// or https:// string in the built bundle, each one justified.
   Any FAIL = the arm does not promote.
8. Licence list: name, version, licence, source URL for each model and library. No copied text.
9. npm test 479+. Scorer frozen. Update STATE (max 30 lines, fix audit defects 3 and 4).
   Commit STATE.md only. Push. Report in 15 lines. Stop.
Wait for shards with `wait`. No pgrep waiters.
```

## Owner decisions (2026-12-09)

| Decision | Answer | Condition |
|---|---|---|
| G1 metric | Option 1: spatial accuracy on true text >=99%, accepted-wrong = 0, OCR misses flagged. | Record in `RC_SPEC.md` in Session 2, before v4. Every report also shows end-to-end exact /1432. |
| `onnxruntime-web` as runtime dependency | Approved only if arm A2 or A3 promotes. | Airgap checks pass, licence list done, size delta reported. Until then it stays in `tmp/bakeoff/`. |
| Airgap rows | Added to step 7 above and to the OFFLINE gate (Session 6). | |
