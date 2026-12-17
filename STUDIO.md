# Bajki do czytania — karta aplikacji

Plik studia: czytaj go zanim zaczniesz pracę nad aplikacją, a po każdej istotnej zmianie dopisz linijkę do **Historii**.

| | |
|---|---|
| Slug / folder | `bajki` · `studio/apps/bajki` |
| iOS bundle ID | `com.tobob.bajki` |
| Android package | `com.tobob.bajki` |
| EAS | konto `tobobu`, projectId w `app.json` → `extra.eas.projectId` (`studio link bajki`) |
| Repo | `github.com/tobob/bajki` (do założenia) |
| Utworzona | 2026-12-17 |

## Co robi

Bajki do czytania z pastelki.club jako aplikacja offline dla dorosłego, który czyta dziecku 2–6 lat: biblioteka
w grupach jak na stronie, czytnik z ruchomym obrazkiem (natywny port silnika strony), tryb nocny domyślnie, muzyka,
koniec „Dobranoc” i sprawdzone fakty (źródła za bramką). Przy pierwszym uruchomieniu bażant Bob pokazuje, jak czytać
(głos pl/en, dymki w 17 językach). Całość offline: zero zapytań sieciowych, zero uprawnień.

## Architektura i pułapki

- **Nowe bajki = `npm run sync`** (to samo co `npm run sync-art` i `studio sync-art bajki`): `tools/sync-stories.mjs`
  pobiera z publicznego API pastelki.club tylko OPUBLIKOWANE bajki (wersje robocze nigdy), wszystkie kompletne języki,
  obrazki (cache po wersji, 350 ms między zapytaniami: IP Boba bywa limitowane), teksty czytnika i grupy z repo
  Pastelek, oraz kopiuje silnik strony do `src/vendor/pastelki/` (nie edytować). Sprawdza: brak szkiców, każdy obrazek
  jest, pl+en kompletne, brak „—” (po tej samej zamianie co strona). Na końcu wypisuje, co nowe, i gotową linijkę
  `studio changelog bajki "New story: …" --added`. Potem `npm run check`, rzut oka w symulatorze, commit, build.
  `--dry` pokazuje zmiany, `--check` kończy się kodem 1, gdy paczka jest nieaktualna. Bez akcji GitHuba (decyzja: build ręcznie).
- **Renderer:** `src/render/` (SVG → Skia, sceneria, cząsteczki, pętla 30 fps na wątku JS, SkPicture na klatkę).
  Podgląd poza urządzeniem: `node tools/preview/render.mjs <bajka> [ekran]` (CanvasKit, PNG w `tools/.out/preview`).
- **Wprowadzenie z Bobem:** cały tekst w `src/intro/script.ts` (SZKIC do akceptacji Boba). Głos pl/en:
  `tools/voice/build.sh` (Chatterbox na Jacku przez ssh, kolejka `gpu_lease.py`, barwa `darkman` z arkusza person).
  Zmiana tekstu pl/en = ponowne nagranie. Brak nagrania = sam dymek.
- **Testy e2e:** `npm run e2e` (`docs/E2E.md`): aplikacja DEV sama przechodzi zestaw (`-bajkiE2E`), runner czyta
  jej historię z SQLite symulatora. Symulatory „Bajki iPhone” i „Bajki iPad” (nigdy „Dobranoc E2E”). Maestro wymaga
  wersji 2 (1.30 nie umie stukać).
- **Pułapki:** CocoaPods wymaga `LANG=en_US.UTF-8` (inaczej expo „nie widzi” poda). Symulator w DEV jest wyciszony
  (`-bajkiSound 1`). `gpu_lease.py` szuka procesów `gpu_capped.py` po linii poleceń, więc kroki GPU idą przez plik
  skryptu (inaczej dzierżawa czeka sama na siebie).

## Sklepy

- **iOS:** nie wydana
- **Android:** nie wydana

## Historia
- 2026-12-17 - aplikacja założona (agent): sync 5 opublikowanych bajek × 17 języków, 34 obrazki; natywny czytnik (Skia), biblioteka, strefa dorosłych, wprowadzenie z bażantem Bobem; teksty sklepu pl/en. Repo publiczne github.com/tobob/bajki; EAS niepołączone, aplikacji nie ma jeszcze w ASC/Play.
- 2026-12-17 - (agent) nowe wprowadzenie Boba (zbliżenia, potknięcie, ziewanie, ukłon, stałe drobne ruchy), nowy splash (Bob śpi w gnieździe), żywy czytnik (strona za palcem, sprężyny, haptyka, przejście dzień/noc), fakty tylko ze źródłem www, testy e2e (`npm run e2e`).
- 2026-12-17 - gałąź `platforms/tv-mac` (agent): Apple TV (react-native-tvos 0.88.2-0 jako alias `react-native` + `@react-native-tvos/config-tv`, tylko przy `EXPO_TV=1`; pilot: kafelki z fokusem, lewo/prawo = strony, select = czytaj, Menu = wstecz; ikony warstwowe i Top Shelf `tools/brand/tv.mjs`; profile EAS `preview-tv`, `production-tv` z lokalnymi poświadczeniami tvOS) i Mac jako aplikacja na iPada („Designed for iPad”, okno z regulacją rozmiaru, klawiatura przez lokalny moduł `modules/keys`). Bez merge do master.
