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
- Review decisions are recorded here by ID only: `src/content/merge-decisions.ts`, `disputed.ts`, `verses.ts`, `bracket-counts.ts`, `owner-counts.ts` and `collections.ts`. `src/content/annotations.json` holds character ranges and the SHA-256 of the text each was made against; a changed source fails the build until it is reviewed.
- `src/content/hisn-ids.json` holds the SHA-256 of the text behind every Hisn ID, so an ID that starts to mean another text stops the build.
- The English translation is read by the pipeline and the report, but the bundle leaves it out: its rights holder is not known, so it does not reach any phone.

## Changing the sources

A zikr's ID is saved on users' phones, in their favourites and in My Werd, and names it in the review decisions. A Dorar ID is the source's own `row_id`. A Hisn ID is the row's position in its chapter, so in `hisn-al-muslim.csv`:

- a new row goes at the **end of its chapter**, never between two rows;
- a row that is taken out stays, with its `Arabic` cell emptied: it keeps its place and does not reach the app;
- rows are never reordered or moved to another chapter.

`npm run content:build` stops when a text is found under another ID or an ID has no row left, and no option skips that. It also stops for:

| It says | Do |
|---|---|
| Rows have no recorded ID, or items no annotations | Add `-- --write-annotations`, and commit `src/content/hisn-ids.json` and `annotations.json` |
| Source text changed | Check that each row still holds the same zikr, only corrected. Then add `-- --accept-changed=<ids>` and commit the same files |
| Decisions in `disputed.ts` match no proposal | Find out what changed. The pipeline no longer sees the grounds of a removal, and the removed zikr would come back unnoticed |
| `disputed.ts` both removes and keeps the same zikr | Give all of the zikr's lines the same decision. The message names them |
| Azkar are gone, though no decision removed them | Find out why: a Dorar row that left the source, or one merged into another. If it is wanted, add `-- --accept-changed=<ids>` and commit `annotations.json` |
| `bracket-counts.ts` disagrees with the source | Read the source again, and correct the list to what it says |
| `owner-counts.ts` sets a count that answers no open question | Find out what changed: the zikr left the app, the source now gives its count, or it no longer says how often |

After any change to the sources, update `sources/SHA256SUMS`. The content then needs a new sign-off.

## What may be committed here

| Allowed | Not allowed |
|---|---|
| Import, match and validation code | Any source CSV |
| IDs, character ranges, hashes, counts, verse references, merge decisions | Any Azkar wording, translation or reference copied from the private sources |
| The Tanzil text with its notice | Generated content bundles built from the private sources |
| Synthetic test fixtures with obviously fake text | Real items used as test fixtures |

`.gitignore` blocks the source and generated paths. `npm run check:no-content` fails, in CI and in the pre-push hook (`npm run hooks:enable`, see the README for what the hook covers), on:

- a CSV, a content bundle or a review report, by its file name;
- Arabic with many vowel marks, except in the Tanzil files as `content-public/quran/SHA256SUMS` lists them;
- the exact text of a zikr, by its SHA-256 in `src/content/annotations.json`;
- six words in a row of the sources in any language, only on a computer that has the built bundle.

It prints the file and line, never the text. It cannot recognize everything: in CI, a part of a zikr without vowel marks, or a translation, passes, and so does text written as HTML entities or as `\u{...}` escapes everywhere.

## Signing off

Only the owner signs off, or someone on the owner's instruction. A sign-off covers exactly the content it was given for: the azkar, their texts, counts, merged rows and references, the lists, the library, and which review items are still open. When any of it changes, production builds stop until the owner signs off again. Preview and development builds keep working, and show a banner that the content is not reviewed.

1. Run `npm run content:build` in this repository, with `werd-content` checked out beside it.
2. Open `reports/review-report.md` in `werd-content` and read section 0 first. It holds the azkar that were removed, or kept, on grounds to look at again.
3. Record the decisions in `src/content/disputed.ts`. `confirmed` removes a zikr, `rejected` keeps it in the app.
   - To bring a removed zikr back, set **all** of its lines, as listed under it in the report, to `rejected`. The build stops while only some of them are.
   - To keep it removed, change nothing.
   - For a zikr whose own row holds a weakness phrase, add `{ itemId: '<id>', dorarRow: '<id>', decision: '...' }` with its own ID twice.
4. Check the counts under "6. Counts", taken from the source's brackets (`src/content/bracket-counts.ts`), and the azkar listed there "To decide": their sentence or their evidence says how often, but the counter asks for one tap. Record the owner's number for each in `src/content/owner-counts.ts`, or 1 to keep one tap.
5. Run `npm run content:build` again. The report now ends with a block that starts with `export const SIGN_OFF`.
6. Put that block in `src/content/sign-off.ts`, in place of `export const SIGN_OFF: SignOff = null;`.
7. Run `npm run content:release-check`. It rebuilds the bundle and passes only when the sign-off fits it.
8. Commit the changes in `src/content`, and the report in `werd-content`.

Whatever the report still lists as open is accepted as it stands by the sign-off.

## Before release

1. Permission from dorar.net, sunnah.com and the book's rights holder is recorded below. The three letters are written, in `permission-requests/` of the private repository; the owner sends them. To release without an answer is the owner's decision alone, made with advice, and recorded in [DECISIONS.md](DECISIONS.md) and here before the release.
2. The owner has signed off the review report, and `npm run content:release-check` passes on the commit that is built. The production gate in `app.config.ts` refuses a bundle built from other decisions, scripts or Quran text than those in the checkout, and one edited after it was built.
3. Attributions are shown in the app's sources page.

## Permission log

| Party | Asked | Answer |
|---|---|---|
| dorar.net | Not yet | |
| sunnah.com | Not yet | |
| Hisn al-Muslim rights holder | Not yet | |
| Tanzil | Not needed: the published terms allow verbatim use with credit and a link (confirmed from the download's notice on 2026-12-12) | |
