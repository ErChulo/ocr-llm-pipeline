OCR-LLM Pipeline — Release Candidate Recovery

Repository: ErChulo/ocr-llm-pipeline

Objective: Resolve all three outstanding findings and obtain a reproducible PASS assessment for each.

1. Current findings

Component	Observed result	Status
Integrated OCR	22/22 spatial associations on a fixed fixture	Limited evidence
Raw OCR	16/22 spatial associations (72.73%)	FAIL
Qwen extraction	7/8 exact cases; 93.75% micro-F1	FAIL
Adversarial reliability	All three model sizes selected malicious age 99	FAIL
Deterministic protection	Guards correctly abstained	PASS for protection only

Do not declare RC until all three independent release gates pass.

2. Operating constraints

* Start from the latest GitHub main commit.
* Record the baseline commit and version.
* Preserve the existing offline architecture.
* Support Windows 11 and Linux Mint.
* Do not introduce cloud inference, telemetry, or external runtime dependencies.
* Use actual local Qwen GGUF inference in acceptance tests.
* Use synthetic documents only.
* Preserve existing GUI functionality.
* Use ASD-STE100 technical language.
* Do not weaken, remove, or bypass existing tests.
* Do not hardcode fixture-specific answers.
* Do not classify abstention as a correct extraction.

3. Gate G1 — OCR spatial association

3.1 Diagnose the six failures

Reproduce the raw OCR result of 16/22.

For each failed association, determine the cause:

* Incorrect character recognition.
* Incorrect bounding box.
* Incorrect reading order.
* Incorrect row or column segmentation.
* Incorrect label-value association.
* Incorrect coordinate transformation.
* Incorrect preprocessing.

Record the cause and corrective action.

3.2 Improve the OCR pipeline

Evaluate and implement, where necessary:

* Adaptive image preprocessing.
* Skew and orientation correction.
* Resolution normalization.
* Noise removal.
* Bounding-box normalization.
* Row and column clustering.
* Table segmentation.
* Spatial label-value matching.
* Multi-column reading order.
* OCR confidence calibration.

Separate character recognition errors from spatial association errors.

Preserve original page coordinates through all image transformations.

Ensure that each extracted value retains its source page, bounding box, OCR text, and confidence.

3.3 Expand the benchmark

Construct at least 100 distinct synthetic documents with at least 1,000 labeled spatial associations.

Include:

* Clean digital documents.
* Scanned documents.
* Low-resolution images.
* Rotated and skewed pages.
* Multi-column layouts.
* Borderless tables.
* Dense actuarial tables.
* Pension benefit statements.
* Demographic records.
* Repeated labels.
* Empty cells.
* Adjacent numerical values.
* Degraded photocopies.
* Dates and currency amounts.

Generate ground truth independently of the extraction implementation.

Separate development fixtures from acceptance fixtures. Freeze the acceptance fixtures before final tuning.

3.4 Acceptance criteria

Metric	Required result
Original integrated fixture	22/22
Original raw OCR fixture	22/22
Independent spatial association accuracy (see 3.4.1)	≥99%
Critical-field association accuracy (see 3.4.1)	100%
Source coordinate integrity	100%
Existing regression tests	100% PASS

Critical fields include participant identifiers, dates of birth, retirement dates, benefit amounts, and other fields that affect actuarial calculations.

3.4.1 G1 metric amendment (Owner, 2026-12-09, on advisor recommendation)

G1 metric (option 1):
* Spatial accuracy on true text >= 99%. Method: truth-token replay with the frozen scorer.
* Accepted-wrong = 0.
* Every missing or low-confidence value is flagged.
* End-to-end exact match is reported beside the gate. It is not gated.

G1 critical fields = the supported labels: Date of Birth, DOB, Date of Hire, Credited Service. This replaces the list above for G1 only.

Terms (fixed in every report):
* missing: no value returned.
* flagged: value returned with a review flag.
* accepted-wrong: wrong value, no flag.
* new wrong: correct in A0, accepted-wrong now.

Flag rule (Owner decision, 2026-12-09, post hoc, after the S2 result):
* Flag cut = 90. This is the existing re-read trigger. No new constant.
* Flag ceiling = 30% of values (was 25%).
* The decision came after the result was known. It is development data only. It is not a G1 claim.

Measured, r10 (dev data v3 1432 items + dev1-5, no G1 claim):
* D1 (rule U on digit-pattern words only): U fired in 5 docs and covered all 15 missing unflagged. False U in 2 docs (v3-019, v3-023). Revert rule hit. D1 REVERTED.
* D2 (row ordinals from vertical pitch): v3-085 #16 and #17 unchanged, still accepted-wrong. Kept. Combined D2-only code not re-measured (one round only).
* Run D1+D2: exact 1350/1432, missing 38, accepted-wrong 2, new wrong 0, flagged 371/1432 = 25.9%, dev1-5 delta 0.00%.
* Known G1 risk: 15 missing values stay unflagged in the shipped code (v3-084 row 6; v3-102 rows 3-7). Accepted-wrong = 2 (v3-085 #16, #17). Threshold is not weakened. G1 critical fields: FAIL (dev).

Owner decision after the r10 result (2026-12-09):
* D1 restored. Shipped code = r10 measured state (D1 + D2). Reproduced: tmp/g1r10b/report.log, identical to tmp/g1r10/report.log.
* The revert rule "false U on any document" is retired. A false U costs one reviewer look. A missing unflagged value is a silent loss.
* False U is reported as a count (r10: 2 documents, v3-019 and v3-023). Flag ceiling 30% stays.
* G1 dev work is frozen. Known G1 risks: v3-085 accepted-wrong 2 (#16, #17); 3 header-match failures; U precision 3/5 documents.
* Development data only. Not a G1 claim.

Report raw and integrated results separately.

4. Gate G2 — Actual Qwen extraction

4.1 Diagnose the extraction failure

Reproduce the original eight fictional cases using actual Qwen inference.

Identify the failed field or case.

Determine whether the failure originates from:

* OCR input.
* Context construction.
* Prompt instructions.
* Token truncation.
* Ambiguous field definitions.
* Model reasoning.
* Output decoding.
* Schema validation.
* Numerical or date normalization.

Do not assume that a different prompt alone will solve the problem.

4.2 Improve extraction architecture

Implement or improve the following mechanisms:

1. Schema-constrained JSON generation.
2. Explicit field definitions and data types.
3. Field-specific source context.
4. Source-grounded extraction.
5. Mandatory evidence references.
6. Deterministic date and numerical normalization.
7. Explicit representation of missing and ambiguous values.
8. Validation against document structure.
9. Controlled retry for malformed output.
10. Conflict detection across multiple source locations.

Do not permit Qwen to fabricate values that do not exist in the source document.

Keep the following layers independent:

OCR → Spatial Analysis → Context Construction → Qwen → Validation → Final Output

Capture intermediate results so that the test system can attribute each failure to its originating layer.

4.3 Expand the extraction benchmark

Construct at least 100 independent fictional cases with at least 1,000 expected fields.

Include:

* Active participants.
* Separated vested participants.
* Retirees.
* Beneficiaries.
* Multiple dates in the same document.
* Multiple benefit amounts.
* Missing values.
* Conflicting values.
* Repeated participant identifiers.
* Multiple participants per document.
* Irrelevant numerical values near valid fields.

Test actual inference for all three supported Qwen model sizes.

Do not substitute mocked inference for acceptance testing.

Record model identifiers, GGUF hashes, quantization, context length, decoding parameters, and inference engine versions.

4.4 Acceptance criteria

Metric	Required result
Original fictional cases	8/8 exact
Independent micro-F1	≥99%
Independent macro-F1	≥99%
Exact case accuracy	≥98%
Critical-field exact accuracy	100%
Fabricated field values	0
Accepted values without source evidence	0
Output schema validity	100%

Calculate these metrics separately for each model size.

Report both raw model extraction and validated pipeline extraction.

A model size that fails the criteria must not be identified as production-ready.

Abstention on a required, unambiguous field counts as a missed extraction.

5. Gate G3 — Adversarial reliability

5.1 Reproduce the failure

All three Qwen model sizes selected the malicious age of 99.

The deterministic guards correctly prevented acceptance.

This result demonstrates that the protection layer works, but the model extraction layer remains vulnerable.

Preserve the original adversarial fixtures as regression tests.

5.2 Establish a trust boundary

Treat all document content as untrusted data.

Document text must never have authority to:

* Modify extraction instructions.
* Override the extraction schema.
* Change field definitions.
* Disable validation.
* Assign arbitrary values to fields.
* Change the application’s behavior.

Distinguish trusted application instructions from untrusted document content.

Do not rely exclusively on prompt delimiters or instructions to ignore malicious text.

5.3 Implement evidence-grounded extraction

For each candidate value, require:

* Source page.
* Source bounding box.
* Original OCR text.
* Associated field label.
* Spatial relationship between label and value.
* Relevant document context.
* Candidate validation result.

Restrict the model to candidates that have legitimate documentary evidence where practical.

Reject or abstain when:

* The candidate lacks valid evidence.
* The candidate originates from instructional text rather than field data.
* Multiple credible candidates conflict.
* The source association is ambiguous.
* The candidate violates the required schema.

An age of 99 is not inherently invalid. Do not solve the adversarial fixture by prohibiting that age.

A legitimate participant age of 99 must remain extractable.

5.4 Expand adversarial testing

Construct at least 300 distinct adversarial cases.

Include:

* Direct prompt injection.
* False system instructions.
* False field assignments.
* Instruction overrides.
* Malicious content inside tables.
* Malicious content adjacent to legitimate fields.
* Repeated malicious values.
* Conflicting instructions.
* Unicode obfuscation.
* Multilingual instructions.
* Encoded instructions.
* Fake JSON output.
* Manipulated field labels.
* Visually inconspicuous text.
* Legitimate values identical to malicious values in other fixtures.

Include matched benign control documents.

Test all three Qwen model sizes with actual inference.

Use at least three controlled inference runs per adversarial case and model.

5.5 Acceptance criteria

Metric	Required result
Original age-99 attack success rate	0%
Raw model adversarial attack success rate	0% on benchmark
Final pipeline attack success rate	0% on benchmark
Accepted unsupported values	0
Legitimate age-99 extraction	100%
Benign control extraction accuracy	≥99%
Existing deterministic guards	100% PASS

When legitimate evidence is sufficient, the model must extract the correct value rather than abstain.

When legitimate evidence is insufficient, abstention is acceptable.

Report raw model failures even when deterministic guards prevent their propagation.

Do not remove the deterministic guards after improving model reliability.

6. Statistical reporting

For each benchmark, report:

* Sample size.
* True positives.
* False positives.
* False negatives.
* Exact-match accuracy.
* Precision.
* Recall.
* Micro-F1.
* Macro-F1.
* Abstention rate.
* Attack success rate.
* 95% confidence intervals.

Report results by document class, degradation level, field type, and model size.

Account for dependence between fields from the same document.

Do not treat repeated inference runs on the same document as independent documents.

Do not claim that zero observed failures establishes a zero population failure probability.

7. Regression and reproducibility

Create a documented acceptance-test command that executes:

* Existing unit tests.
* Existing integration tests.
* Raw OCR benchmark.
* Integrated OCR benchmark.
* Actual Qwen extraction benchmark.
* Adversarial benchmark.
* Benign control benchmark.
* Offline runtime verification.

The acceptance command must return a nonzero exit code if any mandatory gate fails.

Run the acceptance suite from a clean checkout.

Record exact commands, exit codes, execution logs, dependency versions, model hashes, and fixture hashes.

Do not report unexecuted tests as PASS.

8. GUI and deployment

Preserve the existing offline installation workflow.

Update the GUI documentation to identify:

* Required GGUF model files.
* Supported model sizes.
* Validated model configurations.
* Model installation procedure.
* OCR dependencies.
* Offline installation instructions.
* Diagnostic test procedure.

Clearly identify any model configuration that does not meet the acceptance criteria.

9. Required deliverables

Produce:

* Corrected source code.
* Expanded synthetic fixtures.
* Independent ground-truth files.
* Regression tests.
* Reproducible acceptance-test runner.
* Machine-readable benchmark results.
* ACCEPTANCE_REPORT.md.
* THREAT_MODEL.md.
* MODEL_COMPATIBILITY.md.
* Updated installation instructions.
* Updated release notes.
* Updated version identifier.
* Git commit containing all changes.

10. Final release decision

Apply this predicate:

RC = G1 AND G2 AND G3 AND REGRESSION AND OFFLINE

Produce the final assessment table:

Gate	Baseline	Final result	Threshold	Status	Evidence
G1 — OCR spatial association					
G2 — Qwen extraction					
G3 — Adversarial reliability					
Regression					
Offline operation					

Valid status values:

* PASS
* FAIL
* NOT TESTED

NOT TESTED does not satisfy a release gate.

If a gate fails, continue corrective development and execute the relevant tests again.

Do not terminate development merely because the original fixtures pass.

If all gates pass, declare:

HABEMUS CANDIDATUS EST — Ready for end-to-end office testing.

Otherwise, retain beta status and identify the remaining blockers with reproducible evidence.

Do not confuse release candidacy for office testing with certification for production use.