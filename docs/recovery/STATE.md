# STATE (update before every stop; max 30 lines)
Baseline: main `003306e`, 0.3.0-rc.1. Branch `recovery/rc2`, pushed HEAD `711940b` (repo is PUBLIC). Date 2026-12-08.
| Gate | Baseline | Now | Threshold | Status | Evidence |
|---|---|---|---|---|---|
| G1 raw + integrated fixture | 16/22 | CI 711940b: raw 22/22, integrated 22/22 | 22/22 | PASS at 711940b | CI 48006930467 |
| G1 independent spatial | 2012/2044 (v2, STALE: old decoder) | v3 not run | ≥99% | FAIL | docs/recovery/G1_RESULT.md |
| G1 critical fields | 1187/1190 (v2, STALE: old decoder) | v3 not run | 100% | FAIL | same |
| G1 coordinate integrity | not verified | dev splits only | 100% | NOT TESTED on acceptance | tmp/ |
| G2 Qwen extraction | 7/8 | not started | ≥99% F1, 8/8 | FAIL | |
| G3 adversarial | age 99 3/3 | not started | 0% | FAIL | |
| Regression | 429/429 | 463/463 (gate dropped) | 100% | PASS | tmp/test.log |
| Offline / office tiers | n/a | no T1 path or probe | CLAUDE.md | NOT TESTED | |
Committed: import progress + cancel; libjpeg IDCT in tests/fixtures/rasterOps.mjs; 2 new tests. DECODER NOTE: rasterOps.mjs changed benchmark pixels (scorer unchanged). All v2 and dev5 numbers are STALE (old decoder).
Dev spatial, exact (bench = app): dev 1144, 1123 /1145; dev2 2001, 1963 /2002; dev3 2006, 1980 /2006; dev4 1768, 1748 /1969.
Wrong association 0. Browser = benchmark on the 10 differing docs (tmp/e2e-parity.log).
RISK, import time (T0, Chromium 1228, median/max s): dev images n=20 20.4/128 vs 6.9/32.1 before wiring;
non-pension page n=3 (one page repeated) 157/158 vs 13.5. Cancel 21.6 s (n=1). PDF timing/cancel NOT TESTED.
TIME GATE: DROPPED (user, 2026-12-08): 5 exact lost, no measurable time saved. Patch in tmp/gate/.
KNOWN LIMIT: import costs up to about 9 extra full-page OCR passes on some pages.
User chose A: supported labels for v3, unseen wording abstains. Label draft stays in private/ (never committed).
Label rule: dictionary row is Input, ordinary English, used on a public PBGC or IRS form. No internal codes. Ambiguous name: ask.
Held-out pools: tools/ocrbench/heldout/ (439af0f). Never read acceptance-v3.json when tuning.
v3 labels (user): Date of Birth, DOB, Date of Hire, Credited Service. All other fields excluded.
Next: author bench/ocr-spatial/v3-final (seeds 13000+), freeze, run once in CI. Order: G1 -> G2 -> G3 -> office tiers -> docs -> verifier -> RC decision. Ask before any dependency.
v3-final FROZEN. Run once. Do not read. Do not tune. 135 supported docs (1432 targets) + 45 unseen; seeds 23000-23179 (13000-16099 already used).
manifest sha256 cac8c5cba388bcaddbe5fdc9819d43edf89e658582671a1432a364c24c371de6
B: T0 import n=20 median/max 18.3/113 s; scanned-PDF cancel 0.81-1.33 s (n=3, tmp/pdf-cancel.log); T1 NOT TESTED.
v3 run 48109966975: infrastructure failure, no result (missing tmp/ dir). Harness fix only; rerun.
