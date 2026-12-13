# Design

Three directions were mocked on 2026-12-12. The owner chose **A, Rosette**.

| Direction | Mark | Palette | Fonts | Status |
|---|---|---|---|---|
| A. Rosette | Eight petals woven into a rosette whose inner spaces form a star (`logos/a-rosette.svg`) | Emerald `#0F5B45`, gold `#A9823A`, ground `#F2F5F1`; dark ground `#0A1C16`, accent `#4DB38A` | Amiri (Azkar text), Noto Kufi Arabic (interface) | **Chosen** |
| B. Sun path | The day's arc filled to the current prayer (`logos/b-sunpath.svg`) | Night navy and sand | Scheherazade New, IBM Plex Sans Arabic | Not chosen |
| C. Seal | ورد in Ruqaa script inside a double-ruled seal | Paper and ink | Amiri, Noto Naskh Arabic | Not chosen |

`mock-canvas/` is the source of the mock (Design Component files). Its sample zikr is replaced with placeholders because religious text from the private sources is not committed here. Prayer times, bearing and location in the mock are illustrative.

The full token set for direction A is defined in code in Step 4 (`src/shared/theme/`).
