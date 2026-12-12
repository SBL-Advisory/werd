# Content sources

## Where the Azkar come from

| Source | What it supplies | Reuse status |
|---|---|---|
| Hisn al-Muslim by Sa'id bin Ali bin Wahf al-Qahtani, as published on https://sunnah.com/hisn | Arabic, English translation, English references (268 items, 132 chapters) | Permission not yet recorded. sunnah.com reportedly forbids mass copying and points to its API; the English translation's rights holder is unknown |
| Dorar azkar encyclopedia, https://dorar.net/azkar | Arabic wording, hadith evidence, grading notes (921 rows) | Permission not yet recorded |
| Tanzil Quran text, https://tanzil.net | Quran verses, verbatim, by surah and ayah | The official download's notice (CC BY 3.0) allows verbatim copies in apps, with the source credited and a link to tanzil.net. Changing the text is not allowed. Files and notice are in `content-public/quran/` |

Nothing in the app's religious content is written, paraphrased or recalled from memory by a developer or by an AI assistant.

## Where the files live

- The source CSVs are in the **private** repository `SBL-Advisory/werd-content`, under `sources/`, pinned by `sources/SHA256SUMS`. Corrections are commits there, which makes its history the content changelog.
- This public repository reads them from `WERD_CONTENT_DIR`, default `../werd-content`.
- `npm run content:build` writes the app bundle to `src/content/generated/` (ignored by git) and the review report to `reports/review-report.md` in the private repository, because the report quotes source text.
- Review decisions are recorded here by ID only: `src/content/merge-decisions.ts`, `disputed.ts`, `verses.ts` and `collections.ts`. `src/content/annotations.json` holds character ranges and the SHA-256 of the text each was made against; a changed source fails the build until it is reviewed.

## What may be committed here

| Allowed | Not allowed |
|---|---|
| Import, match and validation code | Any source CSV |
| IDs, character ranges, hashes, counts, verse references, merge decisions | Any Azkar wording, translation or reference copied from the private sources |
| The Tanzil text with its notice | Generated content bundles built from the private sources |
| Synthetic test fixtures with obviously fake text | Real items used as test fixtures |

`.gitignore` blocks the source and generated paths. CI fails if a CSV is tracked.

## Before release

1. Permission from dorar.net, sunnah.com and the book's rights holder is recorded below.
2. The owner has signed off the review report.
3. Attributions are shown in the app's sources page.

## Permission log

| Party | Asked | Answer |
|---|---|---|
| dorar.net | Not yet | |
| sunnah.com | Not yet | |
| Hisn al-Muslim rights holder | Not yet | |
| Tanzil | Not needed: the published terms allow verbatim use with credit and a link (confirmed from the download's notice on 2026-12-12) | |
