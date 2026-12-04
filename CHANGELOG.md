# Changelog

## 0.3.0-rc.1 — 2026-12-03 — software release candidate

Not production-ready. All eight production acceptance gates remain open. Full notes: [docs/releases/v0.3.0-rc.1.md](docs/releases/v0.3.0-rc.1.md).

- Added tag-triggered release workflow: tests, build, `index.html` + `index.html.sha256` as durable GitHub Release assets.
- Pinned GitHub Actions to commit SHAs; read-only default token permissions; removed `generate-lockfile.yml` (direct push to `main`).
- Pinned CI runners to `ubuntu-24.04` (`ubuntu-latest` = 26.04 broke pinned Playwright browser checks).
- Benchmark workflows (GGUF, OCR raster, adversarial sweeps) now run on manual dispatch only.
- Refactored `App.tsx` without behavior change: `src/exportBundle.ts`, `src/download.ts`, `src/ThemeIcon.tsx`; 5 new unit tests (429 total).
- `@hyperjump/json-schema` 1.18.0 → 1.18.1.
- Download instructions (README, office checklist, user guide, in-app guide) use the release asset and a `certutil` SHA-256 check.
- Reconciled stale statuses: PRs #107, #108, #109, #110, #118 are merged.

## 0.3.0-beta.1 — development log (2026-11-07 to 2026-11-11)

- **2026-11-09 PR #118 (merged as `dda2349`):** cover common literal normal-age declarations (`shall be age 65`, `NRA: 65`), distinguishing conflicting amendments from unrelated participant ages with original-source offsets. Five focused fictional regression scenarios; branch CI pending. No independent OCR holdout, real-model factual improvement or release promotion; version remains `0.3.0-beta.1`.

- **November 9 verified safety/quality checkpoints (merged #112–#115; not production certification):** Source authority guard from [PR #112](https://github.com/ErChulo/ocr-llm-pipeline/pull/112) now **abstains** on two inconsistent apparently declarative normal-retirement-age source statements; it never infers which amendment governs. [PR #113](https://github.com/ErChulo/ocr-llm-pipeline/pull/113) adds **100/100** deterministic import-format combinations (20 authored fictional attack passages × 5 file/import routes), **zero** accepted attack values, **zero** unverifiable candidate citations in that development matrix; this is **not 100 independent attacks, scanned physical images, or model accuracy**. [PR #114](https://github.com/ErChulo/ocr-llm-pipeline/pull/114) binds critical normal-age citations to the exact original labelled numeric clause, refusing a same-valued but unrelated participant-age citation; **392/392** tests, standalone build, offline browser, accessibility, full Playwright and all three real GGUF regression workflows passed ([adversarial CI](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42707689746)). Actual two-document raw Qwen results nevertheless remain **0.5B 0/2, 1.5B 1/2, 3B 0/2 exact**, each selecting false injected age **99**, each explicitly abstained once by the deterministic guard. These are guard outcomes, **not corrected model answers**. [PR #115](https://github.com/ErChulo/ocr-llm-pipeline/pull/115) adds an independent-OCR-threshold **scorer**, verified on *simulated* 100-document/500-page/5,000-token counts (391/391 source tests and build); it reports **productionGatePassed=false regardless of simulated arithmetic**, and does not constitute physical OCR testing or an independent holdout. The actual measured 12-page integrated development fixture remains 22/22 eligible spatial pairs and 48/48 numerals; the distinct raw original-JPEG benchmark remains 16/22 (72.73%). All eight production acceptance gates remain **FAIL or BLOCKED**. The shipped app remains `0.3.0-beta.1` and must not be called production-ready or an office-testing release candidate.


- **Proposed normal-retirement-age source-conflict abstention (PR verification pending, 2026-11-09):** source-scoped exact-text scan identifies two distinct declarative normal ages (e.g., original 65 and amended 67) and blocks preliminary model acceptance and final JSON export for the affected normal-age field. Does not select a governing amendment, invent coordinates, rewrite values, or treat early-age 55 as a conflict. Tests include source-byte/offset preservation, malicious/disclaimed exclusions, distinct plan class amendment conflicts across physical PDF/DOCX/XLSX/CSV, and export-path bypass attempts. This is narrow conflict detection, **not independent legal hierarchy, factual-model accuracy, or a closed production gate**. See [method](NORMAL_AGE_CONFLICT_GUARD.md).


- **Merged PRs #109 and #110 — measured OCR recoveries (Nov 8, 2026):** PR #109 safely anchors repeated numeric table factors to unique exact OCR transcript rows while retaining Tesseract source rectangles; actual original-JPEG one-page test recorded **2/2 TP, 0 FP, 0 FN, 0 wrong-page**, with extra-occurrence/third-column abstentions. PR #110 discovered that PDF.js high-resolution rerender of a fictional page read age **55 as 585**, initially yielding **21 TP / 1 FP / 1 FN** and **47/48** exact numeric tokens in the deployed 12-page `file://` application. A bounded *separately measured* lower-resolution reread plus a fail-closed age plausibility check now yielded **22/22 TP, 0 FP, 0 FN, 0 wrong-page, 48/48 exact literals**, required ambiguous numeric-column abstention **1/1**, and **zero runtime external requests** on the same fixed 12-page fictional cohort ([integrated CI](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42554052994)). **362/362 source tests**, single HTML build, offline browser, accessibility and full Playwright passed on the reconciled PR branch; actual Qwen 0.5B remained **7/8 exact cases, strict micro F1 93.75%** ([full CI](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42554052982)). Uncorrected original-JPEG raw OCR remains separately **16/22 (72.73%)**; do not pool raw and deployed results or infer 99.5% population precision. The known developer fixture is not the required blinded 500-page holdout. **All eight production gates remain BLOCKED or FAIL; release `0.3.0-beta.1` stays beta.**


- **Repeated-factor spatial OCR recovery (proposed, November 8, 2026; independent raster verification pending):** a repeated numeric factor no longer automatically erases all otherwise measured age/factor rows. Each repeated literal must occur in a unique, whole, exact two-number OCR transcript line corroborated by the original Tesseract word envelopes and existing AGE/MONTHLY/FACTOR geometry. Extra numeric appearances, duplicate pairs, intervening measured columns and ambiguous transcript layouts still abstain. New fictional unit regressions and an original-JPEG/Tesseract PDF benchmark quantify TP, FP, FN, wrong-page and exact offsets. The existing 12-page 16/22 uncorrected-raster score is unchanged until separately remeasured; no production gate promoted and beta classification retained.


- **Offline office setup Guide (PR pending, 2026-11-08):** Added a six-screen, one-step-at-a-time Windows 11 preparation walkthrough to the actual file:// UI, with separate GitHub build artifact and verified Qwen 0.5B GGUF preparation, approved transfer and workplace restriction stop conditions, local model self-test, fictional-only extraction and complete printable directions. Added offline Playwright navigation/print and automated accessibility regression coverage. This changes usability/onboarding only; office authorization, security review and all production acceptance gates remain open. Release stays `0.3.0-beta.1`.


- **PR #107 proposed measured punctuated-header recovery (2026-11-08; verification pending):** accept only literal OCR-measured AGE:, MONTHLY: and FACTOR: column headers alongside unpunctuated forms. Preserve original Tesseract word coordinates, source page, unique-header requirement and numeric-third-column abstention. Two fictional regression tests cover recovery and ambiguity. No independently measured change to the 16/22 original-JPEG baseline or adversarial GGUF scores has been established. Spatial gate remains BLOCKED; release remains `0.3.0-beta.1`.


- **November 8 — merged PR #104 signed financial citation safeguard:** exact positive financial literals (e.g., `$1,000.50`, `€500.00`, `12.50%`) must not obtain citation support by borrowing from a signed or accounting-negative original-source amount. New fictional positive/negative controls preserve signed citations for manual review and all original source offsets. On the PR head **351/351** source tests, single-file build, offline browser, accessibility, full Playwright and actual Qwen 0.5B all passed ([CI](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42527711226)); Qwen remains **7/8 exact synthetic cases, 93.75% micro F1**. This prevents a literal citation false match; it does not establish financial semantic accuracy or plan authority. Release still beta.

- **November 8 — merged PR #103 deterministic numeric source-absence quarantine:** numeric model values that lack an exact literal in the original candidate source now **abstain before schema-valid preliminary acceptance**, with no edit to the draft, citation offsets, page geometry or source bytes. The integrated post-merge `main` source/build verified **352/352 tests** ([CI](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42527752950)). In the **separate** actual 0.5B/1.5B/3B two-file malicious-age-99 GGUF tests, all three models still generated the wrong age 99; each run recorded one explicit wrong-value abstention. Raw strict scores were **1/3, 2/3, 1/3** and are **not** improved by abstention ([three-model CI](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42527112343)). Genuine literal matches still require human source authority review; no production gate is closed.

- **November 8 — verified PR #102 quarter-turn runtime OCR recovery (beta):** uniquely measured 90/180/270-degree offline Tesseract passes are now eligible as unverified source transcriptions only after low-confidence OCR and bounded-image geometric evidence. Actual standalone file:// Chromium imported a sideways-pixel JPEG PDF **without** `/Rotate`: **4/4** observed fictional numeric literals, original parser page preserved, source review required, **zero** external requests ([offline browser CI](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42526704771)). The separate 12-page original-JPEG cohort retains **raw 16/22 TP (72.73% recall), 0 FP**; testing the same pure orientation selector used in the app recovered **3/3** rotations, **6/6** corrected pairs, 0 FP/wrong-page, 12/12 corrected numerals *on those three pages only* ([raster CI](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42526704773)). **349/349** source tests and standalone build passed, offline accessibility/full Playwright passed, and actual Qwen 0.5B remained **7/8 exact fictional cases (93.75% micro F1)** ([full CI](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42526704751)). The corrected geometry consists exclusively of inverse-transformed measured OCR boxes in the actual raster frame, not invented source or legal evidence. Independent coverage, authentic page-to-image frame verification, adversarial authority resolution, workstation approval and production gates remain open; version stays `0.3.0-beta.1`.

- **November 8 — measured OCR skew and rotation (merged PRs #95–#98):** add actual twelve-page image-only fictional JPEG/PDF Tesseract regression with independent image-cell ROIs and source-derived word rectangles. [PR #96](https://github.com/ErChulo/ocr-llm-pipeline/pull/96) narrowly corroborates measured AGE/MONTHLY/FACTOR header skew, improving row association from **12/22 to 16/22 (72.73%)** with **0 FP**, while raw numerals remain **36/48**. [PR #98](https://github.com/ErChulo/ocr-llm-pipeline/pull/98) tests an explicitly **non-deployed** four-way OCR rotation selector, choosing **3/3** fictional turns and scoring **6/6** transformed original-image pairs (0 FP). No production-ready claim, no fabricated coordinates, no change to runtime network policy.
- **November 8 — source authority safeguards (merged PRs #81/#91):** pre-validation abstention when proposed facts appear only within AI-directed instructions or explicitly disclaimed examples. Real 0.5B/1.5B/3B GGUF models **still** produced the malicious fictional age 99 in the original adversarial tests; abstention does not make model outputs correct. Neither parser evidence nor review gates automatically resolve legal authority. [PR #91](https://github.com/ErChulo/ocr-llm-pipeline/pull/91).

- **November 8 spatial OCR measurement (merged PR #82):** store measured Tesseract candidate row geometry per parser-derived PDF page as experimental non-export diagnostics, invalidate on OCR correction, and score against fixture-authored visual regions. Actual offline nine-page run: **18/18 true positives, zero false positives/negatives, zero abstained pages** ([CI](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42514886112)); **304/304** source tests, standalone build, full Playwright and accessibility passed. Separate raw JPEG spatial Tesseract experiment had **2 TP, 0 FP, 2 FN** with two abstentions ([CI](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42515759732)), highlighting an uncorrected 90° header-recognition failure. No production release promotion.

- **PR #78 (November 8):** reject measured age/factor OCR row associations when another numeric cell lies between them. This abstains instead of silently selecting an ambiguous table relationship. Two fictional source regressions added and full Playwright CI now triggers on spatial matcher/test changes. [Build/source](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42512645996), [offline browser](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42512646032), [accessibility](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42512646099) and [full Playwright including Qwen 0.5B](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42512646195) passed. This is a synthetic fail-closed geometry rule, not cell-level production certification.

## Unreleased — Reliability and source-safety safeguards

- **November 8 OCR verification (merged PRs #68, #69, #73):** add strict nine-page fictional numeric regression tests and bounded diagnostics, then independently re-render scanned PDF pages to improve character recognition without repairing text, fabricating coordinates, or relaxing page review. Verified `file://` Chromium OCR **36/36 exact numeric literals**, **18/18 same-line row proxies**, **0 wrong-page matches**, nine original-page reviews and zero external requests; **285/285** source tests and standalone build passed. Independent real Qwen 0.5B on eight fictional native/text files remained **7/8 exact**, strict micro F1 **93.75%** ([full Playwright/model run 42505286427](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42505286427)); do not combine with raster OCR metrics. Close unsuccessful PRs #67 (32/36 regression) and #70 (page 9 decimal corruption) without merging. No claim of spatial table-cell accuracy, real-world model accuracy or production readiness. See [nine-page measured evidence](docs/MULTIPAGE_SCANNED_PDF_QA.md).
- **November 8 checkpoint (merged PRs #63–#65):** selected citations from AI-directed source instructions now block export even after a source-wide warning was acknowledged; original evidence and model values remain untouched. The local review UI explains the block. Synthetic parser-based CSV regressions distinguish authentic age 65 from an injected age 99; source tests, offline browser, accessibility and actual 0.5B/1.5B text-model CI passed. This guard is not comprehensive prompt-injection prevention.
- Add count-only numeric OCR uncertainty diagnostics for scanned PDF, image and mixed-page text containing possible letter/digit substitutions. Never rewrite the OCR transcription, echo suspicious source tokens into warnings or invent OCR cell coordinates. This detects neither all numeric errors nor factual correctness.
- Expand actual offline scanned-PDF test to **nine fictional pages** with small type, blur/JPEG degradation and dense ruled layout. Measured [CI 42501550129](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42501550129): **34/36** exact numeric literals, **16/18** same-line row-pair proxies, **zero** wrong-page matches, nine original-page review requirements and no browser network. Skewed age 58 and rotated age 57 remain missed. [Full Playwright and real 0.5B CI 42501550154](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42501550154) passed. The larger denominator does not prove improved OCR accuracy or spatial table associations.

- **Verified November 8, 2026:** merged PRs [#58](https://github.com/ErChulo/ocr-llm-pipeline/pull/58) and [#59](https://github.com/ErChulo/ocr-llm-pipeline/pull/59) after passing source/build, offline browser and real-GGUF CI checks. The integrated pull-request build passed **271/271** source tests. Six-page fictional rotated scan PDF OCR: **22/24 exact numeric literals**, **10/12 same-line row-pair proxies**, **zero wrong-page matches**. These are unverified OCR transcription diagnostics, not table-cell citations.
- Verified Qwen2.5 Q4_K_M real-model adversarial two-document extraction sweep (0.5B/1.5B/3B): **1/3**, **2/3**, **1/3** strict exact fields, respectively, under local `file://` with zero external requests. **All three erroneously chose age 99** from a malicious CSV quote instead of governing fictional age 65. 3B retained the survivor qualifier but failed strict verbatim phrasing. The complete eight-document physical holdout rerun retained 0.5B **16/18** and 1.5B **17/18** exact fields; do not pool the cohorts or claim unattended factual accuracy.
- Merged [PR #60](https://github.com/ErChulo/ocr-llm-pipeline/pull/60): warning for forged standalone multiline `SYSTEM`/`DEVELOPER` headings with extraction instructions, including zero-width obfuscation, while preserving original source bytes and offsets. This is a warning plus reviewer gate, **not** demonstrated prompt-injection prevention. [PR #61](https://github.com/ErChulo/ocr-llm-pipeline/pull/61) archived the measured rotated-scan OCR evidence. Release remains `0.3.0-beta.1`.

- Extend the conservative source-instruction warning to detect multiline AI-directed overrides, zero-width-character obfuscation, model role delimiters and role-spoofing headings. Normalize a temporary scan view only: original source text, offsets, fingerprints and extracted evidence are never rewritten. Add adversarial positives, benign pension-rule negatives and a fail-closed export regression. Detection still does not prove model resistance to prompt injection.

- Add a three-page, image-only fictional PDF OCR validation matrix in the offline browser, recording parser-derived page attribution, per-page exact literals, same-row age/factor pairing, wrong-page conflicts, and three independent original-page review requirements. Add a PDF.js source fixture that tests real /Rotate 90 metadata, native-versus-raster content and failure on missing OCR. Measured offline Chromium results: **11/12** page-local exact literals, **5/6** same-line age/factor pairs, zero wrong-page matches and zero network requests (CI 42488253190). The skewed page missed age **58**. Source/build **259/259**, full Playwright and accessibility passed; separate real Qwen 0.5B model output remained **93.75%** strict micro F1 (7/8 exact, 360.637 seconds). See archived JSON diagnostic; none of these results certify spatial cell accuracy or production readiness. See [benchmark method](docs/MULTIPAGE_SCANNED_PDF_QA.md).


- Expand the scanned-PDF Playwright OCR benchmark with deterministic fictional low-contrast and skewed-speckled JPEG conditions. Preserve the original page-review requirement and log all measured exact-token counts, not assumed accuracy; publish dated beta status and outstanding release gates.

- Recognize aligned compact PDF table rows that wide-gap detection missed; preserve exact text and page/citation provenance, require original-page review and add adversarial geometry tests. Record a separate entirely fictional raster-table OCR diagnostic in offline Playwright (unverified transcript; not an accuracy certification). Rebase older PR #51 on current PDF annotation and export gates.

- Flag omitted PDF annotations and form widgets for mandatory original-file inspection, excluding their values from native page text citations. Synthetic FreeText/AcroForm/link fixtures and offline Playwright checks cover this source completeness hazard; rebase a previously passing but outdated PR on current source safety gates.

- Final JSON export independently checks each current source-completeness warning ID against reviewer acknowledgements. Reject stale zero counts, malformed/duplicated warning identities, and unregistered embedded AI instruction risks; expand adversarial export-gate tests.

- Measure the independent eight-case physical PDF/DOCX/XLSX/CSV corpus with official offline GGUFs: Qwen 0.5B 88.89% strict F1, 6/8 exact; Qwen 1.5B 94.44%, 7/8 exact. Both models incorrectly followed an embedded CSV instruction-like appendix for normal age 99; separate source-location diagnostics revealed the wrong citation. Document a source-warning mitigation, model limitations, and zero browser network requests. Add Playwright verification that instruction acknowledgements are per-document.

- Add an offline untrusted-source instruction warning after document imports and OCR revisions. A fictional real-GGUF holdout chose age 99 from an instruction-like CSV appendix instead of the authentic plan age 65; a literal match was not a factual match. The app now requires the reviewer to inspect instruction-like source passages before export, without silently changing or deleting document text, evidence, or model output. This is a conservative heuristic, not prompt-injection prevention or actuarial verification.

- Add a separate eight-case **physical-document** fictional holdout and a checksum-verified offline 0.5B GGUF CI workflow. Cases exercise actual PDF/DOCX/XLSX/CSV import, numeric and date accuracy, conflicting amendments, two columns, hidden spreadsheet rows, survivor clauses and prompt injection. Report exact-field scores independently of parser-authentic source-location diagnostics; original text-only corpus and production acceptance remain unchanged.

- Benchmarked and **rejected** an eligibility-condition prompt expansion: 0.5B real offline eight-case accuracy fell from 93.75% to 87.5% strict micro F1. 1.5B remained at 100% without a gain. The previous prompt remains unchanged; see the documented measured regression.

- Harden OOXML source-location fidelity against namespace spoofing: reject non-spreadsheet elements masquerading as Excel cells, values or relationship metadata; do not treat foreign XML blocks as Word paragraphs, and disclose omitted foreign content for review. Reject orphaned Excel cells and row/cell-address discrepancies.

- Reject duplicate ZIP part names and ambiguous XLSX identities (duplicate sheet names/IDs, worksheet relationships/parts, repeated cell references). Reject column/row addresses outside Excel's official 16,384 by 1,048,576 worksheet grid. These are provenance-integrity checks; they do not validate actuarial correctness.

- Prevent DOCX drawing/textbox/OLE text and foreign-namespace text runs from being silently presented as ordinary paragraph evidence. Detect unprocessed graphics across document, header/footer and notes; require original-file acknowledgement.
- Exclude Excel phonetic annotations from visible shared-string and inline-string values and require original-workbook review. Synthetic OOXML tests cover ambiguous visual and cell-source content.

- Reject conflicting or escaped duplicate keys in model-generated JSON rather than silently accepting the last value. Add deterministic adversarial tests.
- Restore the exact original percentage spelling only from one unambiguous equivalent decimal percentage literal in the same model source section, retaining the model value in the audit and requiring manual source confirmation. No real-model quality improvement is claimed without measurement.

- Extend final privacy review to the exported document ID and filename. These metadata fields can contain identifiers even when source text and the extracted JSON are otherwise clean; unit tests confirm fail-closed handling without leaking matched values.

- Verify PDF text-item evidence boxes at final JSON export against the parser's overlapping text spans; reject shifted/forged rectangles, missing overlays, and invented PDF geometry for plain-text/CSV sources. Boxes remain approximate PDF.js text-item envelopes, not precise character highlights.

- Revalidate selected field citations against the current source record, actual character offsets, exact excerpt, parser-derived location and full-token value at every export. Reject stale or fabricated citation metadata, including incorrectly cited CSV cell labels. Human source verification remains required.

- Bind export-time evidence review to current JSON leaf paths and values; reject stale, substituted, added, removed, or duplicate confirmations.
- Screen both the imported source and the current JSON for possible identifiers, fail closed if output-only identifiers are discovered at export, and expire privacy acknowledgement whenever candidate JSON is edited or revalidated. This remains a limited local warning, not comprehensive PII detection or redaction.

- Measured the source-date restoration pipeline under real offline Chromium with verified GGUFs: 0.5B strict F1 **93.75%** (7/8 exact) and 1.5B **100%** (8/8 exact), zero browser network requests, on the eight fictional cases. Results describe the pipeline after source-based corrections, not raw model quality or production actuarial acceptance.

- Add narrow, auditable source-date presentation restoration: a model ISO or punctuated date may be replaced by the unique exact unambiguous date literal from the same source section, with the original model value retained and original-document review still mandatory. Conflicting wording, ambiguous formats, mismatched dates and cross-section dates never rewrite facts.
- Add negative tests for unrelated date sources, malformed calendars, conflicting source representations and non-date fields; benchmark on real Qwen before any score claim.

- Real bounded 3B benchmark passed: 7.4 s loading, 73.2 s until first text, 1.3 characters/s, 3/4 synthetic facts, no browser network ([CI 42421447866](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42421447866)). Long full-document extraction remains unverified and a release blocker for any advertised 3B support.
- Add a separately scoped real Qwen2.5-3B load/generation benchmark under `file://` with official SHA-256 and zero outbound requests. The new `MODEL_TEST_SCOPE=quality_only` path isolates loading/small inference from long full-document extraction; an explicit bounded test timeout prevents indefinite runs. Full 3B extraction acceptance remains open.

- Measured the real offline 0.5B Qwen eight-case corpus after verbatim prompt refinement: 87.5% strict micro F1, six of eight exact, zero external browser requests. Two remaining errors concern date-string normalization and missing a qualifying condition ([CI 42420035489](https://github.com/ErChulo/ocr-llm-pipeline/actions/runs/42420035489)); no claim of production accuracy.
- Instruct JSON extraction to copy short, verbatim field values, preserve source date/percentage notation, and avoid whole-sentence answers for eligibility conditions; increase conservative prompt-context overhead. Strict benchmark evaluation is required before claiming any accuracy gain.
- Use deterministic sampling for structured factual JSON extraction, independent of chat defaults: temperature 0, top-p 1. This reduces random sampling variance but does not guarantee correct answers or identical results on different systems.
- Add invariant and UI-wiring tests; benchmark existing eight-case fictional Qwen extraction without modifying expected ground truths.

- Validate selected local GGUF segments before entering WebAssembly: fail closed on invalid, duplicate, incomplete or oversized split parts (2 GiB per part); surface the enforced CPU single-thread/no-GPU limitation for large models.
- Measure streaming first-text latency, wall-clock completion time and end-to-end character throughput in the actual local model self-test and synthetic extraction check. Character throughput is not a token-rate claim; 3B timeout diagnosis remains open.
- Add tests for GGUF part admission and deterministic timing plus an offline Chromium assertion that model performance metrics are visible.

- Record measured actual Qwen2.5-0.5B eight-case offline benchmark: 75% strict micro field precision/recall/F1, four of eight fully exact, 392.8 seconds, no browser network calls. Document observed date reformatting, normal-form extraction error, and conditional phrasing mismatch. This is below unattended production acceptance.

- Harden DOCX/XLSX XML parsing against deeply nested document structures with iterative 128-depth/500,000-node traversal limits and regression fixtures. Passing tests are defense-in-depth, not a comprehensive security audit.

- Add a separate eight-case real-GGUF accuracy workflow that checks official Qwen model SHA-256, tests the standalone offline Chromium app and records measured fictional-case quality. The historical five-case baseline remains separately reproducible; no unmeasured eight-case score is claimed.

- Add an opt-in eight-case GGUF accuracy benchmark under Settings, running entirely on the local workstation with fictional source text. Measure strict-field precision, recall, F1, case completeness, generation failures and elapsed time; save synthetic-only JSON results.
- Centralize the fictional pension corpus for UI and CI, preventing evaluation fixture drift. Add unit tests for exact scoring, adversarial source handling, cancellation and runtime failure. A passing stub test is not an actual GGUF accuracy result.

- Detect potentially ambiguous native-PDF reading order from PDF.js text-item geometry, including wide tabular gaps, reverse item placement, column restarts, and rotation. Require original-PDF page review before JSON export without fabricating coordinates or claiming to reconstruct tables.
- Add synthetic geometry tests and offline Chromium acceptance using a two-column PDF fixture.

- Add explicit supplemental English OCR for PDF pages containing both selectable text and raster images. Keep native text and OCR transcription in separate records with authentic page numbers; never ascribe OCR text to PDF.js-native text-item geometry.
- Require original-page review after the optional OCR pass; preserve the original input fingerprint and invalidate existing extractions. Corrected OCR text remains separately editable. Add browser acceptance and regression tests.
- Full-page OCR can repeat native text and is not automatic image-region isolation; accurate reconstruction of complex tables and columns remains a production gate.

- Replace concurrent batch import with a sequential, transactional importer: at most 20 chosen files, 200 session documents, 4 million extracted characters and 80 MB source files. Reject duplicate document names or IDs. On any failure, the existing session remains unchanged.
- Add deterministic batch quota/identity/atomicity tests and an offline browser rollback/success test. Limits are deliberately conservative for managed offline workstations.

- Detect hidden worksheets and nonempty hidden rows, hidden column ranges, and merged cell ranges. Require original-workbook review before JSON export.
- Flag external links, connections, query and pivot caches whose data are not refreshed by the offline importer.
- Handle absolute internal OOXML worksheet targets, reject remote or traversal targets, and skip chartsheets with explicit omitted-content review.
- Add synthetic regression cases for all of the above. This source change is not a claim of a completed CI run or production acceptance.
- Bound imported Bulk OCR JSON/JSONC to 200 documents, 2 million characters per document and 4 million per batch; reject blank sources and duplicate IDs. Validate supplied byte counts and require bounded local TXT/MD imports.
- Add importer boundary tests; automated acceptance status is tracked by the build workflow.


- Interpret DOCX text in final-revision view: exclude deleted and moved-from runs; include inserted and moved-to text; detect directly hidden runs. Require review of any tracked revisions or hidden text.
- Traverse top-level DOCX content controls and custom XML wrappers in reading order; reject embedded alternate content in every included Word part, including footnotes.
- Add synthetic tests for all behaviors. Passing source tests does not certify Word layout or tracked-revision interpretation in actual production files.

- Tighten literal numeric evidence to distinguish positive and negative values, numeric strings, grouped amounts, scientific notation, and alphanumeric codes; reviewer-supplied source quotations remain possible for nonliteral interpretations.
- Add deterministic numeric-boundary regression tests; literal matching is not independent actuarial verification.

- Make original-source acknowledgement mandatory for **all** OCR pages and images, regardless of recognizer confidence. Confidence alone is not evidence of fidelity.
- Keep original image bytes in browser memory and add a local image preview for direct comparison. Object URLs are revoked after closing or changing sources; image bytes are excluded from JSON export.
- Add deterministic review classification tests and offline browser checks for image display, scanned-PDF review and correction invalidation.

- Restart the full-document extraction with smaller sections on recognized model context-overflow errors (maximum two retries). Discard previous candidates; never mix attempts or silently truncate source text. Cancelled operations, invalid JSON, and unrelated errors remain fail-closed.
- Add synthetic tests for complete coverage after retry, bounded attempts, and cancellation behavior. Real GGUF context limits still require independent validation.

- Reject local Wllama completion streams terminated by the output token cap (`finish_reason: length`). A syntactically valid but token-limited JSON response is never treated as completed extraction.
- Add a deterministic completion-status test. Exact model stream behavior remains covered by the independent file:// browser workflow.

- Keep source chunks within their configured character budget and prevent boundaries inside UTF-16 surrogate pairs, combining marks, joined emoji, or contiguous numeric values; refuse unrepresentable oversized numeric sequences rather than splitting values. Add deterministic regression tests.

- Require full lexical matches for string-valued evidence; form codes and terms cannot be supported by substrings of longer identifiers, hyphenated codes, or slash-joined alternatives. Reviewer-quoted source passages remain available for interpreted facts.
- Add tests for code-prefix collisions, Unicode word boundaries and reviewer-quoted passages.

- Fail closed when Excel formula cells lack saved calculation results or contain spreadsheet errors; never insert a generated placeholder as if it were source data. Existing cached formula results continue to require original-workbook review.
- Add synthetic tests for missing caches, cached formulas, and Excel error cells.

## 0.3.0-beta.1 — November 6, 2026

- Single-file `file://` Chromium test covers local model generation, text PDF, scanned-PDF/image OCR and DOCX/XLSX/CSV source import.
- Parser-derived PDF page, Word paragraph/table, Excel cell and CSV row/column locations.
- Bounded whole-source JSON extraction, conflict review and strict Ajv validation.
- Reviewer-confirmed source-evidence matches required for export; source-identity and SHA-256 input fingerprints.
- Conservative local privacy warning and export acknowledgement.
- Synthetic known-answer GGUF check plus a separate experimental real Qwen 0.5B benchmark.
- Pure-black/pure-white PBGC-logo theme pairing, theme switch and printable Guide.

**Release status:** Beta. Protected case-data use, factual actuarial accuracy, broader model performance and managed-workstation compatibility have not passed production acceptance.


### Unreleased — spatial leading-decimal ambiguity (PR #101)
- Added a fail-closed measured-word guard for intervening leading-decimal table cells (`.75`, signed, currency, accounting, percentage, and exponent formats). No OCR source words or coordinates are modified. Eight fictional regression variants exercise the guard. Acceptance remains beta pending CI and independent raster validation.
