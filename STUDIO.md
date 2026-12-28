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

## Następna wersja: 18 nowych języków sklepu (przygotowane 2026-12-24, NIC nie wysłane do ASC)

- Teksty: `store/locales-next.json` (es-MX, es-ES, de-DE, fr-FR, fr-CA, it, pt-BR, pt-PT, nl-NL, cs, sk, hu, ro, sv, tr,
  uk, ja, zh-Hans). **Celowo poza `store.config.json`**, żeby `studio metadata` nie wypchnął ich przedwcześnie (tvOS 1.0.4
  w recenzji). Źródło: `tools/store/` (`source.py`, `translations/`, `listings_meta.py`); po poprawce
  `python3 tools/store/build.py` (sprawdza limity).
- What's New: `store/whats-new.json` → `unreleased` (pl, en-US, en-GB + 18).
- Zrzuty: surowe klatki `store/screenshots/<język>/{iphone,ipad}/`, gotowe `store/marketing/<locale>/` (gitignore;
  `node studio/tools/store-shots/compose.mjs bajki --store ios`). en-GB ma gotowy zestaw, w ASC jeszcze go nie ma.
- Jakość: szkic `gemma4:12b` na Jacku, przegląd i poprawki Claude; węgierski przepisany od zera. **Wymagają native:**
  hu, cs, sk, ro, tr, uk, ja, zh (także sv, nl, pt-PT nie były czytane przez native).
- Uczciwie w opisach: bajki i interfejs w 17 językach, głos Boba tylko pl i en. Teksty `pt` w aplikacji są w odmianie
  europejskiej (pt-PT); opis pt-BR to mówi wprost.
- Surowe klatki iPada w 15 nowych językach mają zamalowany polski napis „Bajki do czytania” z paska stanu (pl/en go mają).
  Skrypt robienia klatek nie jest w repo: argumenty DEV `-bajkiLang <język> -bajkiOpen/-bajkiAt/-bajkiTour` (`src/state/dev.ts`),
  miód s. 5 (dzień), jabłka s. 28 (noc), kroki intro 4 i 12, pszczółki zimą s. 13; build DEV i Metro na :8093
  (`-RCT_jsLocation localhost:8093`).

Kroki przy wydaniu (gdy powstanie nowa wersja w ASC, po recenzji TV/Mac):
1. Założyć 18 języków w ASC (App Information + wersja iOS; `eas metadata:push` ich nie zakłada).
2. `python3 tools/store/build.py --merge`, potem `studio build/release` i `studio metadata bajki`.
3. Wgrać zrzuty 21 locales przez ASC (Chrome/iris). Primary language na en-US: osobna decyzja z audytu.
4. Nazwa i podtytuł są wspólne dla iOS/macOS/tvOS; wersje macOS i tvOS potrzebują własnych opisów i zrzutów w nowych językach, jeśli ASC je doda.

## Historia
- 2026-12-17 - aplikacja założona (agent): sync 5 opublikowanych bajek × 17 języków, 34 obrazki; natywny czytnik (Skia), biblioteka, strefa dorosłych, wprowadzenie z bażantem Bobem; teksty sklepu pl/en. Repo publiczne github.com/tobob/bajki; EAS niepołączone, aplikacji nie ma jeszcze w ASC/Play.
- 2026-12-17 - (agent) nowe wprowadzenie Boba (zbliżenia, potknięcie, ziewanie, ukłon, stałe drobne ruchy), nowy splash (Bob śpi w gnieździe), żywy czytnik (strona za palcem, sprężyny, haptyka, przejście dzień/noc), fakty tylko ze źródłem www, testy e2e (`npm run e2e`).
- 2026-12-17 20:42 — 2026-12-17 - Bob approved the 3 new intro lines (hello/swipe/bye, pl/en, 3fd1c56).
- 2026-12-17 21:41 — 2026-12-17 - Bob: Apple TV later, after the iPhone/iPad review. Submit tvOS without a video first (remote + gate described in review notes); record from a real Apple TV only if Apple asks.
- 2026-12-17 22:34 — wersja 1.0.0 → 1.0.1 (każdy upload do sklepu = nowa wersja): The read-aloud stories of pastelki.club as an offline app: a library in the site's groups, the reader with moving pictures (a native port of the site's animation engine), night mode, music, swipe, tap and arrows, the "Goodnight" page and the checked facts.
- 2026-12-17 23:03 — 2026-12-17 - Store prep done by Claude. ASC (app 6848754363): iOS version 1.0 renamed to 1.0.1, pl/en-US/en-GB descriptions, keywords, promo text, URLs, categories Books + Education, copyright, age rating Kids 5 and under, review notes (no contact), 24 screenshots (iPhone 6.9 + iPad 13, pl + en-US), price free, all territories except China. Play: listing pl-PL/en-US/en-GB + graphics + phone screenshots pushed by API, contact details, default pl-PL, AAB 1.0.1 (code 2) uploaded to alpha as DRAFT, testers group set. LEFT FOR BOB: iOS build (interactive credentials), attach build, ASC App Privacy/content rights/DSA/review contact, screen recording attachment, then Add for Review; Play: feedback email in Testers tab, data safety, IARC rating, target audience, then send the alpha draft for review from Publishing overview.
- 2026-12-19 - Grown-ups "On our website" card: new row "Sprawdź aktualizacje" / "Check for updates" with the installed version ("Wersja 1.0.1"); tap = the same notice (store wording), then this app's store page (iOS apps.apple.com/app/id6848754363, Android play.google.com/store/apps/details?id=com.tobob.bajki). No network check, no popup, no update SDK. Bob pre-approved the feature 2026-12-18; texts to review: site.update, site.version, site.storeTitle, site.storeIos, site.storeAndroid (pl/en drafted, the other 15 languages machine-translated). Review notes (store.config.json) got one sentence about it.
- 2026-12-19 - (agent) Czytnik jak spokojny e-book (Bob): zamiast przesuwania stron przenikanie obrazka 0,7 s ease-out (wątek UI) i tekst 0,6 s po 0,1 s, jak na stronie; przesunięcie palcem po całej stronie, podwójne stuknięcie = dalej, stuknięcie w brzegi obrazka; okrągły przycisk menu w pustym pasku po prawej, nie na obrazku; tekst wyjustowany; duża czcionka systemowa: tekst przewija się ręcznie i powoli sam po 3,5 s. e2e: gestures, overflow (11/11 iPhone i iPad).
- 2026-12-19 08:46 — wersja 1.0.1 → 1.0.2 (każdy upload do sklepu = nowa wersja): Nine new stories: 14 in all. Calmer page turns: swipe or double tap. Neatly justified text that scrolls slowly by itself with a large font size.
- 2026-12-19 08:48 — build all (production) wysłany na EAS
- 2026-12-19 09:08 — metadata:push 1.0.2 (bez apple.review)
- 2026-12-19 10:51 — wersja 1.0.2 → 1.0.3 (każdy upload do sklepu = nowa wersja): Smoother page turns, and the moving picture keeps going after a swipe or a quick turn.
- 2026-12-19 11:00 — build all (production) wysłany na EAS
- 2026-12-19 - Performance profile (agent, no code change). Bob's Galaxy Tab S6 Lite, local Release build arm64 of 1.0.3, `dumpsys gfxinfo`: cold start to first frame (`am start -W`, median of 5) 2263 ms; library idle ≈ 66 fps throughput but 527/530 and 533/537 frames with a slow UI thread, frame time p50 38 ms, GPU p50 19-20 ms. Cause: every cover in the library breathes (`withRepeat` scale in `app/index.tsx`), also the covers scrolled off screen, and each animated view costs a ShadowTree commit per frame on the UI thread. Reanimated's `ANDROID_SYNCHRONOUSLY_UPDATE_UI_PROPS` tried: 452/526 and 499/537 slow-UI frames, p50 38 ms (no real gain), not kept. Reader page idle: ≈ 25 fps (the 30 fps Skia loop by design), JS thread ≈ 14 % CPU, "RNSkia Present" ≈ 40 %, main ≈ 66 %. Next step if wanted: pause the cover breathing for cards outside the visible part of the ScrollView (or breathe only the first row).
- 2026-12-19 - Performance fix (agent, Bob approved). Library covers: one shared 20 Hz breathing clock (`useFrameCallback`, runs only while a cover is in view) replaces one `withRepeat` per cover; only covers in the window (`measureInWindow`, `src/components/cover-viewport.ts`, refreshed on scroll/focus) get moving styles, the rest keep their last frame, nothing moves while another screen is open. Finding: pausing off-screen covers alone changed nothing (one breathing cover costs as much as six: every animated frame redraws the whole window); the saving came from the lower tick rate. Release arm64 on the S6 Lite, library idle at the top (10 s, 14 s after launch): 608 frames, p50 38-46 ms, process CPU 94-96 % -> 152 frames, p50 24-25 ms, process CPU 58-70 %; RenderThread CPU 28-44 % -> 13-14 %. The reader loop (`src/render/loop.ts`) was not touched. The tablet got its dev client back after measuring.
- 2026-12-19 13:37 — wersja 1.0.3 → 1.0.4 (każdy upload do sklepu = nowa wersja): Smoother library animations.
- 2026-12-19 13:39 — build all (production) wysłany na EAS
- 2026-12-19 13:52 — metadata:push 1.0.4 (bez apple.review)
- 2026-12-19 - Feedback from Bob for the next release: page turning in the reader looks a bit laggy (reported by users). Profile the page transition (arrow, swipe, double tap, edge tap) on the S6 Lite and on iPhone, then smooth it. `src/render/loop.ts` was not touched by the library perf fix.
- 2026-12-19 - (agent) Płynniejsze przewracanie stron + decyzja Boba: pojedyncze stuknięcie NIE przewraca (dzieci ciągle stukają w obrazek); przewracanie = podwójne stuknięcie (dalej, od razu po drugim stuknięciu, worklet), strzałki, przesunięcie. Usunięte stuknięcie w brzeg (z czekaniem 280 ms na podwójne). Pierwsza klatka nowej strony rysowana w tym samym commicie (`kick` w `src/render/loop.ts`), sąsiednie strony budowane z wyprzedzeniem po przenikaniu (`StoryPicture` `near`). Pomiar (e2e `turn-perf`, symulator Bajki iPhone, DEV): naciśnięcie -> start przenikania mediana 47 ms (41-57) -> 21 ms (19-30), UI 60 fps, 0 wolnych klatek przed i po. Stuknięcie w brzeg wcześniej +280 ms (czekanie na podwójne), teraz brak. Tablet S6 Lite niezmierzony (zablokowany ekran z PIN-em). Wprowadzenie: linia `swipe` w 17 językach („albo stuknąć w niego dwa razy”), nowe nagranie pl/en (Jacek, Whisper ok); notatki dla review, opisy sklepu i Play zmienione lokalnie (nie wysłane, idą z następną wersją).
- 2026-12-19 - Bob listened to and approved the new intro `swipe` line ("Albo stuknąć w niego dwa razy" / "Or tap it twice") and its pl/en recordings (commit 2c902b2). It ships with the next release.
- 2026-12-19 - (agent) Pomiar przewracania stron na Galaxy Tab S6 Lite: lokalne buildy Release arm64 przed (160a892) i po (2c902b2) z tymczasową sondą w logcat (dotyk -> pierwsza klatka UI, w której stary obrazek zaczyna znikać), prawdziwe dotyki `adb input`, pionowo, po 5-8 przewrotek: strzałka mediana 141 -> 94 ms, przesunięcie (od puszczenia palca) 94 -> 84 ms, podwójne stuknięcie (od drugiego) 119 -> 90 ms; stare stuknięcie w brzeg 416 ms (czekanie na podwójne), teraz go nie ma. Klatki w 900 ms po przewrotce (framestats): p90 71 -> 52 ms (strzałka), 69 -> 54 ms (przesunięcie), 55 -> 52 ms (podwójne); najdłuższa 146-234 -> 56-72 ms. Odsetek klatek > 16,7 ms bez zmian (~90 %, obrazek 30 fps na wątku JS, rysowanie Skia na klatkę). Pojedyncze stuknięcie (środek, brzegi) nie przewraca, podwójne przewraca od razu. Dev client z powrotem na tablecie.
- 2026-12-21 - (agent) Wersja 1.0.4 przeszła review i jest w App Store: https://apps.apple.com/us/app/pastelki-bedtime-stories/id6848754363 (ASC 6848754363, tytuł „Pastelki Bedtime Stories” / „Pastelkowe bajki do czytania”). Strona aplikacji i post w „Co nowego” na pastelki.club (link z kampanią ct=main_page / ct=news). Android nadal niewydany.
- 2026-12-22 - (agent) macOS 1.0.4 (Mac Catalyst, build 1) zgłoszone do review (Waiting for Review, wydanie automatyczne). Apple TV (tvOS) w toku.
- 2026-12-22 - (agent) tvOS 1.0.4 (build 1) zgłoszone do review (Waiting for Review). Kod TV na gałęzi `tvos` (react-native-tvos), `master` bez zmian; po akceptacji scalić i przetestować iPhone/Android/Mac (docs/MAC-TV.md).
- 2026-12-24 - (agent) Przygotowane 18 dodatkowych języków sklepu i zrzuty do następnej wersji (sekcja wyżej); poprawiony łamany w środku słowa nagłówek biblioteki po niemiecku (`src/app/index.tsx`). Nic nie wysłane do sklepów.
- 2026-12-28 17:17 — ASO 2026-12-28: nowe słowa kluczowe/podtytuły na następną wersję w repo, czekają na OK Boba; studio metadata nie uruchamiane (studio/docs/ASO-2026-12-28.md)
