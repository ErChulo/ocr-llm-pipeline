# STATE (update before every stop; max 30 lines)

Baseline: main `003306e`, version 0.3.0-rc.1. Branch: `recovery/rc2`.

| Gate | Baseline | Now | Threshold | Status | Evidence |
|---|---|---|---|---|---|
| G1 raw OCR fixture | 16/22 | 22/22 (raw + orientation) | 22/22 | PASS | Actions run 47889434680 |
| G1 independent spatial | n/a | 98.43% (2012/2044) | ≥99% | FAIL | docs/recovery/G1_RESULT.md |
| G1 critical fields | n/a | 99.75% (1187/1190), 0 wrong | 100% | FAIL | same |
| G1 coordinate integrity | n/a | not verified | 100% | NOT TESTED | |
| G2 Qwen extraction | 7/8, 93.75% | not started | ≥99% F1, 8/8 | FAIL | |
| G3 adversarial | age 99 in 3/3 | not started | 0% | FAIL | |
| Regression | 429/429 | 429/429 | 100% | PASS | npm test |
| Offline / office tiers | n/a | not started | see CLAUDE.md | NOT TESTED | |

Sets: `dev` (60 docs), `dev2` (100 docs, was acceptance v1), `acceptance` v2 (100 docs, USED once, now development data). Next claim needs acceptance v3, new seed base (13000+), new directory.

Open G1 items: photocopy class 84.7%; one dropped-header page caused 25 of 31 misses; 9 accepted values had valid syntax and wrong text; coordinate-integrity report; label vocabulary shared by generator and engine (add unseen label wording).

Order of work: G1 fix round -> G1 acceptance v3 -> G2 -> G3 -> office tiers -> acceptance runner and docs -> verifier -> RC decision.
Decisions needed from me: none open. Ask before adding any dependency.
