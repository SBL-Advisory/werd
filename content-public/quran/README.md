# Quran text (Tanzil)

These files come unchanged from the [Tanzil Project](https://tanzil.net), downloaded on 2026-12-12:

| File | What it is | Used for |
|---|---|---|
| `quran-uthmani.txt` | Tanzil Quran Text (Uthmani, version 1.1), `sura|aya|text` per line | The verse text shown in the app |
| `quran-simple-clean.txt` | Tanzil Quran Text (Simple Clean), same layout | Matching only: finding which verses an item quotes. Never shown |
| `quran-data.xml` | Tanzil Quran metadata | Surah names and verse counts |

Tanzil's terms, from the copyright block kept at the end of each text file: the text is licensed under Creative Commons Attribution 3.0. Verbatim copies may be distributed, but changing the text is not allowed. The source (Tanzil Project) must be clearly indicated, with a link to tanzil.net so users can track changes. The copyright notice must be kept in verbatim copies and reproduced in files derived from them.

Rules for this folder:

- Never edit these files. `SHA256SUMS` records their hashes and the content pipeline refuses files that do not match.
- To update, download the new version from tanzil.net, replace the file, update `SHA256SUMS`, and note the date here.
- Verse text placed in the app bundle is copied byte for byte from `quran-uthmani.txt`, and a test checks it.
- The app's About screen credits Tanzil and links to tanzil.net.
