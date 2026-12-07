# CLAUDE.md — ocr-llm-pipeline RC recovery

Offline OCR + local Qwen GGUF extraction. TypeScript, Vite, single-file `index.html`. Goal: release candidate (RC) for office testing.
Spec: `RC_SPEC.md` (read only the gate you work on). State: `docs/recovery/STATE.md` (read first, update before every stop, max 30 lines).

## Hard rules
1. RC = G1 AND G2 AND G3 AND REGRESSION AND OFFLINE. Status: PASS, FAIL, NOT TESTED. Never report an unexecuted test as PASS.
2. Frozen sets: never read or edit `bench/*/acceptance*/`. A failed acceptance run turns that set into development data. A new claim needs a new set (new seeds, new directory). Scorer `tests/fixtures/associationMetrics.mjs` is frozen; a change needs a STATE note.
3. No new runtime dependency. No dev dependency without asking me. No cloud, no telemetry.
4. Never weaken or skip an existing test. Never hardcode fixture answers.
5. Abstention is not a correct extraction. Age 99 stays extractable when evidence supports it.
6. Do not tune on acceptance results. Do not claim a population rate from zero failures.

## Token discipline
- Send command output to `tmp/*.log`. Show `tail -n 20` only. Never `cat` JSON or images. Use `python3 -c` or `jq` for one field.
- Delegate runs and log reading to `bench-runner` (returns 15 lines). Delegate attack authoring to `adversary`, audits to `verifier`.
- One gate per session. `/clear` between gates. Update STATE first.
- Do not re-read files you edited. Do not read `node_modules`, `bench/**/*.jpg`, `package-lock.json`.

## Commands
- Unit and integration: `npm test` (429 must pass)
- Association benchmark: `node --experimental-strip-types tests/association-benchmark.mjs <dev|dev2|acceptance>` -> `tmp/association-<split>.json`
- Regenerate fixtures: `python3 tools/ocrbench/generate.py bench/ocr-spatial/<split> --split <split>`. Windows: set `OCRBENCH_FONT_DIR` to a folder with Liberation fonts. Python is for authoring only. Committed fixtures need no Python.
- Browser and model benchmarks: Playwright Chromium + GGUF in `C:\models` or `~/models`. See `.github/workflows/*.yml` for exact invocations.
- Build: `npm run build`

## Architecture (keep layers independent)
OCR (`src/ocr*.ts`) -> Spatial (`src/ocrAssociate.ts`) -> Context -> Qwen -> Validation -> Output. Capture intermediate results per layer so a failure maps to one layer.
Raster ops are pure (`src/ocrPreprocess.ts`). Boxes always return in ORIGINAL image pixels.

## Office restrictions (tiers; Claude Code must audit and implement)
The office browser may block WebAssembly, Web Workers, `blob:`/`data:` workers, or `SharedArrayBuffer`. Build a capability probe and degrade, never fail silently:
- T0: WASM + workers (current).
- T1: WASM without workers or threads: single-thread wllama build, OCR on main thread in chunks, progress UI.
- T2: no WASM: PDF/DOCX/XLSX/CSV text layers (pdf.js without WASM) + deterministic extraction (`ocrAssociate`) + import of external OCR JSON (words, boxes, confidence). Windows 11 built-in OCR via PowerShell WinRT (`Windows.Media.Ocr`) may produce that JSON with no install. Verify it runs under the office PowerShell policy; do not assume.
- T3: manual source review only.
Each tier needs a test with the capability forced off, and a clear banner stating the active tier. Only T0 and T1 may claim model extraction.

## Language
Docs and replies: ASD-STE100, short sentences, tables over prose. Show numbers with their denominator.

## Done = evidence
Each gate: measured numbers, sample size, 95% interval, commit hash, log path. Final table: Gate | Baseline | Final | Threshold | Status | Evidence.
