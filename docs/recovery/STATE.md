# STATE (update before every stop; max 30 lines)

Baseline: main `003306e`, 0.3.0-rc.1. Branch: `recovery/rc2`. Engine commit: `8b60fb1`.

| Gate | Baseline | Now | Threshold | Status | Evidence |
|---|---|---|---|---|---|
| G1 raw + integrated fixture | 16/22 | 22/22 on old code only | 22/22 | NOT TESTED on new code | Actions run 47889434680 |
| G1 independent spatial | 2012/2044 (v2) | v3 not run | ≥99% | FAIL | docs/recovery/G1_RESULT.md |
| G1 critical fields | 1187/1190 (v2) | v3 not run | 100% | FAIL | same |
| G1 coordinate integrity | not verified | dev5 3218/3218 | 100% | NOT TESTED on acceptance | tmp/bench-dev5.log |
| G2 Qwen extraction | 7/8 | not started | ≥99% F1, 8/8 | FAIL | |
| G3 adversarial | age 99 3/3 | not started | 0% | FAIL | |
| Regression | 429/429 | 450/450, build exit 0 | 100% | PASS | npm test, tmp/build.log |
| Offline / office tiers | n/a | not started | CLAUDE.md | NOT TESTED | |

BLOCKED: held-out wording (user decision) vs 99%. dev5 (unseen wording, run once, engine not tuned on it):
spatial 1656/2014 = 82.22% (Wilson [80.49, 83.83], cluster [76.97, 86.54]); critical 857/1161 = 73.82%;
wrong association 0/2014. participant_id 7/258. Do NOT run v3 until the user decides.
Development (tuned): spatial/critical dev 1144/1145, 667/667; dev2 1996/2002, 1186/1191; dev3 2005/2006, 1162/1163;
dev4 639/1969 before grammar, 1759/1969, 973/1151 after.
Held-out pools: tools/ocrbench/heldout/ (commit 439af0f, before engine change). Never read acceptance-v3.json when tuning.
dev5 wording not read; its scores are now seen. v3 not generated. User runs v3 generate, commit, score.
Open defects: dev4-088 table row shift (2 false positives on blank cells); dev4-008 one wrong value;
dev2-098 and dev3-001 unreadable header (6 critical misses, recognition layer) -> critical 100% at risk.
To confirm: label mappings in src/ocrLabels.ts (e.g. First Payment Date = retirement; Monthly Retirement Income =
monthly benefit; estimated/net/accrued amounts abstain).
Audit 2db076f: frozen scorer counts a correct value as exact even if syntaxValid=false. Report accepted rate separately.
Order: G1 -> G2 -> G3 -> office tiers -> docs -> verifier -> RC decision. Ask before any dependency.
