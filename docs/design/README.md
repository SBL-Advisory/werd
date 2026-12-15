# Design

Three directions were mocked on 2026-12-12. The owner chose **A, Rosette**. On 2026-12-13 the owner replaced its emerald and gold palette with green and ivory, two colours only.

| Direction | Mark | Palette | Fonts | Status |
|---|---|---|---|---|
| A. Rosette | Eight petals woven into a rosette whose inner spaces form a star (`logos/a-rosette.svg`) | Green and ivory. Light: ivory ground `#F5F0E2`, green accent `#0F5B45`. Dark: green ground `#0C2A20`, ivory accent `#F1EAD6`. Before 2026-12-13: emerald, gold `#A9823A` and a cool white ground | Amiri (Azkar text), Noto Kufi Arabic (interface) | **Chosen** |
| B. Sun path | The day's arc filled to the current prayer (`logos/b-sunpath.svg`) | Night navy and sand | Scheherazade New, IBM Plex Sans Arabic | Not chosen |
| C. Seal | ورد in Ruqaa script inside a double-ruled seal | Paper and ink | Amiri, Noto Naskh Arabic | Not chosen |

`mock-canvas/` is the source of the mock (Design Component files). Its sample zikr is replaced with placeholders because religious text from the private sources is not committed here. Prayer times, bearing and location in the mock are illustrative.

`mock-green-ivory/` is the source of the green and ivory mock: the idea board, the screens in both modes, the tab icons with one alternative each, and the widgets, splash and launcher icon. The same rules apply: bracketed placeholders stand where zikr text would be, and its times and places are illustrative.

`mock-widgets/` is the source of the widget redesign the owner approved on 2026-12-14: the five widgets in light and dark, in English and Arabic, the ten widget colours in both modes, and a board to try the colour and the background transparency over a wallpaper. Its text is sample interface text only, the same as the launcher previews use.

The full token set is in code, in `src/theme/colors.ts`. The ten widget colours are in `src/features/widgets/domain/appearance.ts`.
