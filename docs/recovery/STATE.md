# STATE (update before every stop; max 30 lines)

Baseline: main `003306e`, version 0.3.0-rc.1. Branch: `recovery/rc2`.

| Gate | Baseline | Now | Threshold | Status | Evidence |
|---|---|---|---|---|---|
| G1 raw OCR fixture | 16/22 | 22/22 (CI, before 2026-12-07 edits) | 22/22 | NOT TESTED on new code | Actions run 47889434680 |
| G1 independent spatial | 98.43% (2012/2044, v2) | v3 not run | ≥99% | FAIL | docs/recovery/G1_RESULT.md |
| G1 critical fields | 99.75% (1187/1190, v2) | v3 not run | 100% | FAIL | same |
| G1 coordinate integrity | not verified | dev+dev2 6126/6126, dev3 3910/3910 boxes | 100% | NOT TESTED on acceptance | tmp/bench-*.log |
| G2 Qwen extraction | 7/8, 93.75% | not started | ≥99% F1, 8/8 | FAIL | |
| G3 adversarial | age 99 in 3/3 | not started | 0% | FAIL | |
| Regression | 429/429 | 445/445 | 100% | PASS | npm test |
| Offline / office tiers | n/a | not started | see CLAUDE.md | NOT TESTED | |

Dev results (tuned, not claims), spatial / critical: dev 1144/1145, 667/667; dev2 1996/2002, 1186/1191; dev3 2005/2006, 1162/1163.
dev3 before label fix: 1539/2006. Unseen label wording is the main field risk.
Sets: `dev`, `dev2`, `dev3` (seeds 12000+). `acceptance` v2 used. `acceptance-v3` defined (seeds 13000+), NOT generated.
v3 shares its label pool with dev3: it does not test unseen wording.
Claude cannot write or read acceptance* (permission rule). User runs v3 generate, commit, score.

Decisions needed from me: (1) v3 wording pool: shared with dev3, or held out. (2) Confirm mappings: Pension/Benefit Amount = monthly; Years of/Pensionable Service = credited; Original Hire Date = hire; Plan/Employment Status = status; *Start Date = retirement; Normal Pension Age = NRA; Employee ID = participant ID.

Order of work: G1 acceptance v3 -> G2 -> G3 -> office tiers -> acceptance runner and docs -> verifier -> RC decision.
Audit 2db076f: scorer (frozen) counts a correct value as exact even if syntaxValid=false (confidence gate). Report accepted rate separately.
Ask before adding any dependency.
