# G1 baseline diagnosis (raw OCR 16/22)

Baseline commit: `003306ed94d6fea494b0e8646ce66efddd22efe4`. Version: `0.3.0-rc.1`.
Reproduction: GitHub Actions run 47871581105, branch `recovery/rc2`.
Machine-readable report: `baseline-raw-ocr-run47871581105.json`.

Result reproduced: TP 16, FP 0, FN 6, recall 72.73%, wrong-page 0, literals 36/48.

| Page | Condition | OCR confidence | Rows lost | Cause class | Evidence |
|---|---|---|---|---|---|
| 8 | pixels rotated 90 | 47 | 2 | Incorrect orientation (preprocessing) | Text is noise. Headers not found. |
| 9 | pixels rotated 180 | 38 | 2 | Incorrect orientation (preprocessing) | Text is mirrored-order noise. Headers not found. |
| 10 | pixels rotated 270 | 58 | 2 | Incorrect orientation (preprocessing) | Text is noise. Headers not found. |

Not failures: pages 1-7, 12 pass 2/2 each. Page 11 abstains by design (intervening numeric column; required abstention, not counted in the 22).

Classification of the six failures:
- Character recognition error: 6/6 (a consequence of orientation).
- Bounding box, reading order, row/column segmentation, label-value association, coordinate transform: 0/6 observed. These layers never receive valid words.
- Root cause: raw path runs Tesseract at rotation 0 only.

Existing evidence: the blind 4-way orientation selector (`src/ocrOrientation.ts`) already recovers 3/3 pages and 6/6 pairs, 0 FP. Raw 22/22 needs this selector inside the raw path.

Open definition: "raw OCR" must be defined as "no image repair except orientation selection". This is a scope decision recorded here; it is not a hidden change.
