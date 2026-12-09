# Session 2 prompt: G1 close under owner metric (option 1)

Paste to Claude Code after /clear: `Read docs/recovery/PROMPT_S2_G1_CLOSE.md and follow it.`

```
GATE: G1 close, owner metric option 1. DEV DATA ONLY (v3, dev1-5). No G1 claim. One gate.
No sweep. No new dependency.
Read CLAUDE.md, STATE.md, docs/recovery/AUDIT_2026-12-09.md. Never read acceptance dirs.
Never Read bench jpgs. Do not list or read node_modules. Logs to tmp/g1r7/*.log.
Delegate runs to bench-runner. Report: 15 lines.
STATE first: "G1 r7. Engine search closed. Now: metric record, accepted-wrong, row grouping."

Fixed facts. Do not rerun them.
- A0 = 1350/1432 exact. Truth-token fail 4/1432 (1428 = 99.72%).
- The 82 failures = 38 missing + 44 wrong values (41 flagged, 3 accepted-wrong).
- Engine search closed: A1 = 1339, A3 = 1305, A2 adapter invalid (293/1432).
  Engine stays Tesseract.js.
- Do NOT fix the 3 header-match failures. Spatial on true text is already above 99%.

1. RC_SPEC.md first. Edit, commit and push this file alone, before any code run.
   a. G1 metric = option 1: spatial accuracy on true text >= 99% (truth-token replay,
      frozen scorer); accepted-wrong = 0; every missing or low-confidence value flagged.
      End-to-end exact is reported beside it, not gated.
      Source line: "Owner, 2026-12-09, on advisor recommendation."
   b. G1 critical fields = the supported labels (Date of Birth, DOB, Date of Hire,
      Credited Service). Public wording only. Do not copy anything from private/.
   c. One-line definitions: missing (no value returned), flagged (value returned with a
      review flag), accepted-wrong (wrong value, no flag), new wrong (correct in A0,
      accepted-wrong now). Keep these four terms fixed in every later report.
2. Flag predicate. In STATE, give the exact code condition (file:line) that decides
   "flagged". Explain why v3-134 (DOB, confidence 85 after the re-read, wrong) was not
   flagged.
3. Missing values. Write a unit test: every target with no value returns an explicit
   "not found" state in the output the user sees. Report the missing count on v3
   (expected 38). A missing value that returns empty and unflagged is a defect: fix it.
4. Steps R, F1, F2. One rule each. One run each. Write the rule text and the revert
   rule in STATE before the run.
   R  Row grouping (v3-085, v3-130). Assign each cell to the nearest row centre on that
      page. Start a new row only if the distance to every centre exceeds half the local
      row pitch (median gap between neighbouring row centres on that page).
      No fitted constant. No fixture-specific logic.
   F1 Confidence flag. A value with confidence < 90 after the re-read is flagged.
      Run F1 only if step 2 shows the current predicate lets such a value pass.
   F2 Structural flag. Values read from a row whose cells disagree with the page row
      structure are flagged. Design one rule from page geometry. State it before the run.
   Run R first. Run F1 and F2 only if accepted-wrong > 0 after R.
   Revert a step if any of these is true: new wrong > 0; accepted-wrong rises;
   flagged/1432 > 25% (A0: 284/1432 = 19.8%); dev1-5 exact loss > 0.3%.
5. Per step report: truth-token fail /1432; end-to-end exact /1432; missing; flagged
   correct; flagged wrong; accepted-wrong with doc ids; new wrong; closed; dev1-5 delta
   in percent; boxes changed /640.
6. Accepted-wrong still above 0 after the steps: report the cause per doc and stop.
   Do not add more rules.
7. npm test 479+. Scorer frozen. Update STATE (max 30 lines). Commit. Push. Report in
   15 lines. Stop.
Wait for shards with `wait`. No pgrep waiters.
```
