# G1 result (branch recovery/rc2)

Status: **FAIL** (acceptance run 1 of the frozen v2 set). Not a release candidate.

| Metric | Required | Measured | Status |
|---|---|---|---|
| Original integrated fixture | 22/22 | 22/22 (prior CI, unchanged) | PASS |
| Original raw OCR fixture (raw + measured orientation selection) | 22/22 | 22/22, 0 FP (Actions run 47889434680) | PASS |
| Independent spatial association accuracy | ≥99% | 98.43% (2012/2044); Wilson 95% [97.80, 98.89]; document-cluster bootstrap 95% [95.72, 99.88] | FAIL |
| Critical-field association accuracy | 100% | 99.75% (1187/1190); 0 wrong, 3 abstained | FAIL |
| Source coordinate integrity | 100% | Not yet verified end to end (see below) | NOT TESTED |
| Existing regression tests | 100% | 429/429 | PASS |

Acceptance set: 100 documents, 2044 labelled associations, seeds 9000+, frozen at commit 9dfe823.
Acceptance v1 scored 93.51% on first run; it was then used for diagnosis and became development set `dev2`. Acceptance v2 used new seeds.

## Layer attribution (acceptance v2)
- Character recognition: 26 value-text errors (association correct, text wrong). Not counted as spatial failures.
- Spatial association: 1 wrong association, 31 abstentions.
- 25 of 31 abstentions come from one document (acceptance-048, photocopy, dense actuarial): OCR dropped the header row.
- Remaining abstentions: photocopy noise (3 documents), low-resolution and skew (2 documents).
- Accepted values with valid syntax but wrong text: 9. These are OCR digit errors that pass the syntax check. Downstream gates must not trust syntax alone.

## Method notes
- Cell identity criterion: predicted box covers ≥50% of the authored value cell and ≥35% of the box lies inside it. Tightness (IoU ≥ 0.5) is reported separately: 1943/2044.
- The scorer criterion was changed twice during development, before any acceptance run of v2. v1 was scored with the first criterion only.
- Engine was tuned on dev and dev2. Dev scored 99.91% while v1 scored 93.51%. This gap shows overfit to development layouts.
- Ground truth comes from drawing code (`tools/ocrbench/generate.py`). It does not import extraction code.
- Label vocabulary is shared between generator and engine. Unseen label wording is not tested.
- Synthetic strips use one font family set and 1100 px width. Real scans differ.

## Open items
- Source coordinate integrity: add a check that every returned box lies in the original frame for all rotations. The scorer checks frame bounds and page; a dedicated 100% report is still missing.
- Photocopy class: 84.69% spatial. Needs stronger preprocessing or acceptance of abstention as a defined outcome.
- Fresh acceptance set v3 is required before any new G1 claim.
