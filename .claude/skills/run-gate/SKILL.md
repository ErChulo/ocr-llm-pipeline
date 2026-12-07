---
name: run-gate
description: Run one RC gate end to end with minimal tokens. Use when asked to run, rerun or report G1, G2, G3, compat or regression.
---
1. Read `docs/recovery/STATE.md` only.
2. Spawn `bench-runner` with the gate command from CLAUDE.md. Do not run it yourself.
3. If a gate fails: classify by layer, spawn the matching engineer, rerun on dev splits only.
4. Run an acceptance split once, only after the set is committed and hashed. Record the commit.
5. Spawn `verifier`. Update STATE. Print the gate table row. Stop.
