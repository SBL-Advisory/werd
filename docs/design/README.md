# Design

Three directions were mocked on 2026-12-12. The owner chose **A, Rosette**. On 2026-12-13 the owner replaced its emerald and gold palette with green and ivory, two colours only. On 2026-12-22 the owner chose **Subha** for the app's screens: the Rosette mark stays, and the palette, the fonts and the screens are new.

| Direction | Mark | Palette | Fonts | Status |
|---|---|---|---|---|
| A. Rosette | Eight petals woven into a rosette whose inner spaces form a star (`logos/a-rosette.svg`) | Green and ivory. Light: ivory ground `#F5F0E2`, green accent `#0F5B45`. Dark: green ground `#0C2A20`, ivory accent `#F1EAD6`. Before 2026-12-13: emerald, gold `#A9823A` and a cool white ground | Amiri (Azkar text), Noto Kufi Arabic (interface) | Chosen on 2026-12-12. The mark stays; its green and ivory stay on the launcher icon and as the widgets' default colour |
| Subha | The Rosette mark, kept | Porcelain, cobalt and turquoise. Light: porcelain ground `#F1F4F7`, cobalt accent `#1C3799`, turquoise bead `#0E8C86`. Dark: cobalt ground `#0C1434`, porcelain accent `#EEF2F8`, turquoise bead `#4FD1C7` | Reem Kufi (titles and large figures), Readex Pro (interface), Amiri (Azkar text) | **Chosen for the app** on 2026-12-22 |
| B. Sun path | The day's arc filled to the current prayer (`logos/b-sunpath.svg`) | Night navy and sand | Scheherazade New, IBM Plex Sans Arabic | Not chosen |
| C. Seal | ورد in Ruqaa script inside a double-ruled seal | Paper and ink | Amiri, Noto Naskh Arabic | Not chosen |

`mock-canvas/` is the source of the mock (Design Component files). Its sample zikr is replaced with placeholders because religious text from the private sources is not committed here. Prayer times, bearing and location in the mock are illustrative.

`mock-green-ivory/` is the source of the green and ivory mock: the idea board, the screens in both modes, the tab icons with one alternative each, and the widgets, splash and launcher icon. The same rules apply: bracketed placeholders stand where zikr text would be, and its times and places are illustrative.

`mock-subha/` is the source of the Subha mock: Home with the ring of the day, Prayer times on a thread, Azkar, the reader with its bead counter, the Qibla compass and Settings, each in light and dark, and the tab bar of five beads. The same rules apply: bracketed placeholders stand where zikr text would be, and its times, counts and places are illustrative. The app differs from it in four places. Two are recorded in `../DECISIONS.md`: the reader stays a list of cards, and the bells on Prayer are not switches. Two are small: the times around the ring sit a little further out, with a smaller ring on a narrow phone, so that they fit in English, and Home names the place under the ring.

`mock-widgets/` is the source of the widget redesign the owner approved on 2026-12-14: the five widgets in light and dark, in English and Arabic, the ten widget colours in both modes, and a board to try the colour and the background transparency over a wallpaper. Its text is sample interface text only, the same as the launcher previews use.

The full token set is in code, in `src/theme/colors.ts`. The widget tones of the eleven colours are in `src/features/widgets/domain/appearance.ts`, and `src/theme/palettes.ts` builds the app's palette in each of the ten others from them. Cobalt's palette is in `src/theme/colors.ts`.
