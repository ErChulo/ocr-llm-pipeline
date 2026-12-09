# Session 1b prompt: G1 bake-off, arms A2 and A3

Owner step before this session (in a terminal, from `tmp/bakeoff` only):

```
cd tmp/bakeoff
npm init -y
npm i --save-exact paddleocr@1.2.1 onnxruntime-web@1.23.2
npm ls --depth=0 > install-check.log 2>&1
cd ../.. && git status --short
```

`git status` must show no change to the repo `package.json` or lockfile.
The agent cannot read `node_modules` (deny rule). It reads `tmp/bakeoff/install-check.log` instead.
Reason: a project settings rule denies `npm i` for the agent. The agent obeyed it. The owner installs.

Then `/clear` and paste: `Read docs/recovery/PROMPT_S1B_BAKEOFF.md and follow it.`

```
GATE: G1 bake-off part 2. Arms A2 and A3 only. DEV DATA ONLY. No G1 claim. No sweep.
Read CLAUDE.md, STATE.md, docs/recovery/PROMPT_S1_BAKEOFF.md. Its arms, promote rule and
airgap checks stay as written. Never read acceptance dirs. Never Read bench jpgs.
Logs to tmp/bakeoff/*.log. Delegate runs to bench-runner. Report: 15 lines.
STATE first: "G1 bake-off part 2. Now: A3, then A2."

Fixed facts. A0 = 1350/1432, accepted-wrong 3. A1 (page PSM 11) = 1339, lost 65 correct
items, dev1-5 loss 8-10%: REJECTED. Do not rerun it. Promote rule is unchanged:
exact >= 1384, new wrong = 0, accepted-wrong <= 3, dev1-5 loss <= 0.3%.

0. Read tmp/bakeoff/install-check.log. Do not list or read node_modules (deny rule).
   The log must show paddleocr@1.2.1 and onnxruntime-web@1.23.2. If not, stop and report.
   git status: repo package.json and lockfile unchanged. Report what the untracked
   root file tmp.json is (bytes, first 3 lines). Do not delete it.
1. Models. Official PaddlePaddle sources only. Detector: PP-OCRv5 mobile det (ONNX).
   Recognizer: English mobile recognizer if an official ONNX exists, else the PP-OCRv5
   mobile recognizer (ONNX) with its dictionary. State which. Record sha256 and bytes.
   If a download is denied: stop, report the exact URL, do not look for another way.
2. A3 first (boxes unchanged, no adapter). Replace the value re-read recognizer with the
   PP-OCRv5 recognizer on the same crop: 3x view and darkened view, same agree rule,
   same syntax check, confidence never raised.
3. A2 second. Instrument check BEFORE the 640-doc run: adapter box agreement with truth
   (IoU >= 0.5) on the v3 target values /1432. Below 90%: report and stop. The adapter
   is invalid. Adapter: each detected text box becomes MeasuredOcrWord entries split on
   spaces. Split box width by character count. Spatial layer unchanged. Keep the current
   value re-read.
4. Per arm report: exact /1432; failure map by type (missed, dropped decimal, extra,
   digit, other) beside the A0 map; closed vs A0; new wrong; accepted-wrong; flagged
   correct and flagged wrong; dev1-5 delta in percent; median and max seconds per page
   (record only); model bytes.
5. Promote rule applies as written. No promote: stop. Do not combine A2 and A3.
6. Promoted arm only: step 7 of PROMPT_S1_BAKEOFF.md (CSP, file://, workers and threads
   off, and the four airgap checks).
7. Licence list for every package and model used (name, version, licence, source URL).
8. npm test 479+. Scorer frozen. Repo src unchanged unless an arm promotes and the owner
   approves. Update STATE (max 30 lines). Commit STATE.md only. Push. Report in 15 lines.
   Stop.
Wait for shards with `wait`. No pgrep waiters.
```
