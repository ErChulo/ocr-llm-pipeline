# STATE (update before every stop; max 30 lines)

Baseline: main `003306e`, 0.3.0-rc.1. Branch `recovery/rc2`, pushed HEAD `a73637a` (repo is PUBLIC). Date 2026-12-08.

| Gate | Baseline | Now | Threshold | Status | Evidence |
|---|---|---|---|---|---|
| G1 raw + integrated fixture | 16/22 | CI a73637a: raw 22/22, integrated 22/22 (a7e7762 same) | 22/22 | PASS at a73637a; NOT TESTED on uncommitted code | CI 47990123992, 47990095333 |
| G1 independent spatial | 2012/2044 (v2, STALE: old decoder) | v3 not run | ≥99% | FAIL | docs/recovery/G1_RESULT.md |
| G1 critical fields | 1187/1190 (v2, STALE: old decoder) | v3 not run | 100% | FAIL | same |
| G1 coordinate integrity | not verified | dev splits only | 100% | NOT TESTED on acceptance | tmp/ |
| G2 Qwen extraction | 7/8 | not started | ≥99% F1, 8/8 | FAIL | |
| G3 adversarial | age 99 3/3 | not started | 0% | FAIL | |
| Regression | 429/429 | 463/463, build exit 0 (uncommitted) | 100% | PASS | tmp/test-final.log |
| Offline / office tiers | n/a | no T1 path or probe | CLAUDE.md | NOT TESTED | |

Committed: import progress + cancel; libjpeg IDCT in tests/fixtures/rasterOps.mjs; 2 new tests.
DECODER NOTE: rasterOps.mjs changed benchmark pixels (scorer unchanged). All v2 and dev5 numbers are STALE (old decoder).
Dev spatial, exact (bench = app): dev 1144, 1123 /1145; dev2 2001, 1963 /2002; dev3 2006, 1980 /2006; dev4 1768, 1748 /1969.
Wrong association 0. Browser = benchmark on the 10 differing docs (tmp/e2e-parity.log).
RISK, import time (T0, Chromium 1228, median/max s): dev images n=20 20.4/128 vs 6.9/32.1 before wiring;
non-pension page n=3 (one page repeated) 157/158 vs 13.5. Cancel 21.6 s (n=1). PDF timing/cancel NOT TESTED.
User chose A: supported labels for v3, unseen wording abstains. Label draft stays in private/ (never committed).
Label rule: dictionary row is Input, ordinary English, used on a public PBGC or IRS form. No internal codes. Ambiguous name: ask.
dev5 STALE (old decoder; unseen wording, run once): spatial 1656/2014, critical 857/1161, wrong association 0/2014.
Held-out pools: tools/ocrbench/heldout/ (439af0f). Never read acceptance-v3.json when tuning.
To confirm: mappings in src/ocrLabels.ts. Audit 2db076f: report accepted rate separately.
Next: user decisions; cut import time; commit; CI again; verifier; author v3 (seeds 13000+) once.
Order: G1 -> G2 -> G3 -> office tiers -> docs -> verifier -> RC decision. Ask before any dependency.
