# Kickoff prompt for Claude Code

Read CLAUDE.md and docs/recovery/STATE.md. Do not read RC_SPEC.md yet.

Goal: bring this repo to a release candidate for office testing. RC = G1 AND G2 AND G3 AND REGRESSION AND OFFLINE.

Work in this order, one gate per session, using the run-gate skill and the project subagents:
1. G1: fix the photocopy class and coordinate integrity. Author acceptance v3 with fixture-author (new seeds). Run it once.
2. G2: Qwen 0.5B, 1.5B and 3B GGUF in Playwright Chromium with wllama. Candidate-constrained extraction, evidence references, deterministic normalization.
3. G3: 300 adversarial cases with the adversary agent, 3 runs each, matched benign controls.
4. Office tiers T0 to T3 with the compat-auditor agent.
5. Acceptance runner, reports, docs, version bump. Then verifier.

Rules: never read acceptance data; never tune on an acceptance result; report FAIL honestly; ask me before adding a dependency. Stop after each gate and print the gate table row.
