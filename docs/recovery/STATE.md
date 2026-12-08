# STATE (update before every stop; max 30 lines)

Baseline: main `003306e`, 0.3.0-rc.1. Branch: `recovery/rc2`. Engine commit: `8b60fb1`.

| Gate | Baseline | Now | Threshold | Status | Evidence |
|---|---|---|---|---|---|
| G1 raw + integrated fixture | 16/22 | local raw 22/22; local integrated 20/22 on Chromium 1228 | 22/22 | integrated NOT TESTED (CI pending) | CI 47990095333, tmp/g1-*.log |
| G1 independent spatial | 2012/2044 (v2) | v3 not run | ≥99% | FAIL | docs/recovery/G1_RESULT.md |
| G1 critical fields | 1187/1190 (v2) | v3 not run | 100% | FAIL | same |
| G1 coordinate integrity | not verified | dev5 3218/3218 | 100% | NOT TESTED on acceptance | tmp/bench-dev5.log |
| G2 Qwen extraction | 7/8 | not started | ≥99% F1, 8/8 | FAIL | |
| G3 adversarial | age 99 3/3 | not started | 0% | FAIL | |
| Regression | 429/429 | 459/459, build exit 0 (wiring) | 100% | PASS | tmp/test.log, tmp/build.log |
| Offline / office tiers | n/a | not started | CLAUDE.md | NOT TESTED | |

User chose A. docs/recovery/LABELS_V3.md is a DRAFT (uncommitted); user confirms before v3. Never commit private/. dev5 (run once):
spatial 1656/2014 = 82.22% (Wilson [80.49, 83.83], cluster [76.97, 86.54]); critical 857/1161 = 73.82%;
wrong association 0/2014. participant_id 7/258.
Dev splits, wrong association 0 on all four. New tests: tests/ocrDefects.test.mjs. Each new rule rests on 1-2 documents.
After defect fixes (uncommitted): dev 1144/1145, 667/667; dev2 2001/2002, 1191/1191; dev3 2006/2006, 1163/1163; dev4 1768/1969, 982/1151.
Held-out pools: tools/ocrbench/heldout/ (commit 439af0f, before engine change). Never read acceptance-v3.json when tuning.
dev5 wording not read; its scores are now seen. v3 not generated. User runs v3 generate, commit, score.
Engine now wired (src/ocrAssociationRun.ts). App path != benchmark path: dev 1143/1145, dev3 2002/2006.
Next: confirm labels; diagnose page 12 (same 20/22 without wiring at a7e7762); close app parity gap; then v3.
To confirm: label mappings in src/ocrLabels.ts (e.g. First Payment Date = retirement; Monthly Retirement Income =
monthly benefit; estimated/net/accrued amounts abstain).
Audit 2db076f: frozen scorer counts a correct value as exact even if syntaxValid=false. Report accepted rate separately.
Order: G1 -> G2 -> G3 -> office tiers -> docs -> verifier -> RC decision. Ask before any dependency.
