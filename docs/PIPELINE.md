# PIPELINE: Bajki do czytania (bajki)

**Etap teraz:** 9 Po starcie (iOS live od 2026-12-21)  |  **Wersja:** 1.0.4  |  **Ostatnia zmiana:** 2026-12-22
**Metro:** port 8093 (`studio dev bajki`)  |  **Urządzenia testowe:** iPhone Boba, Galaxy Tab S6 Lite

(Utworzone wstecznie 2026-12-21 z STUDIO.md i apps.json; aplikacja powstała przed pipeline, więc dowody etapów 0-2 to STUDIO.md.)

## Bramki
| Etap | Status | Data | Dowód (plik/commit) |
|---|---|---|---|
| 0 Pomysł + formularz | ok (przed pipeline) | 2026-11 | STUDIO.md |
| 1 UI-PLAN | ok (przed pipeline) | 2026-11 | STUDIO.md |
| 2 Vertical slice | ok (przed pipeline) | 2026-11 | STUDIO.md |
| 3 Treść i głębia | ok | 2026-12 | biblioteka, czytnik, tryb nocny, 17 języków (STUDIO.md) |
| 4 Wow pass | nie zrobiony |  | brak docs/POLISH.md |
| 5 Bramki jakości | częściowo | 2026-12-19 | docs/E2E.md, pomiar przewracania stron; brak QA-<wersja>.md |
| 6 Zestaw sklepowy | ok | 2026-12 | strona i listing (STUDIO.md) |
| 7 Wydanie | ok | 2026-12-21 | 1.0.4 live: apps.apple.com/us/app/pastelki-bedtime-stories/id6848754363 |
| 8 Launch | w toku | 2026-12-21 | strona aplikacji i post 'Co nowego' na pastelki.club |
| 9 Po starcie | w toku |  | nowe bajki przez `studio sync-art bajki` |

## macOS i tvOS (2026-12-22)
1.0.4 na obu platformach: Waiting for Review (docs/MAC-TV.md). Po akceptacji: scalić gałąź `tvos`, smoke test iPhone/Android/Mac.

## Otwarte decyzje Boba
- brak

## Następny krok
Android (alpha) i kolejne wydanie z nowymi bajkami; `app-polish` dla czytnika.

## Blokery / pułapki
- Repo github.com/tobob/bajki oznaczone w STUDIO.md jako 'do założenia' (sprawdź).
