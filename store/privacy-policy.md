# Polityka prywatności aplikacji (SZKIC dla Boba, 2026-12-17)

Opublikowany 2026-12-17 na pastelki.club: `https://pastelki.club/pl/apps/bajki/privacy` i `/en/apps/bajki/privacy`
(adresy w `store.config.json` → `privacyPolicyUrl`; tekst na stronie: repo pastelki, `frontend/src/data/app-legal/bajki.json`,
podgląd dla admina do zatwierdzenia przez Boba w „Do sprawdzenia”). Zmiana tego tekstu = zmiana tam. Skrót tego tekstu jest w aplikacji: „Dla dorosłych” → „Polityka prywatności”.

Przed publikacją sprawdzić, czy nadal prawdziwe: brak sieci (aplikacja nie ma żadnego `fetch`; jedyne linki na
zewnątrz to źródła faktów za bramką), brak uprawnień, klucze pamięci w `src/state/settings.ts`.

---

## Polski

**Polityka prywatności aplikacji Bajki do czytania**
Ostatnia aktualizacja: <data publikacji>

Bajki do czytania to aplikacja z ruchomymi książeczkami do czytania dzieciom na głos, którą tworzy tobob („my”).

**W skrócie:** aplikacja nie zbiera, nie wysyła i nie udostępnia żadnych danych. Działa całkowicie offline.

**Co zbieramy.** Nic. Nie ma kont, reklam, analityki, śledzenia, raportowania awarii ani zewnętrznych bibliotek, które
zbierają dane. Aplikacja nie łączy się z internetem: wszystkie bajki, obrazki i dźwięki są w niej od początku.

**Co zostaje na urządzeniu.** Tylko na Twoim urządzeniu aplikacja zapamiętuje: wybrany język, tryb nocny, muzykę
(włączona lub nie), czy menu czytnika jest schowane, na której stronie skończyliście czytać każdą bajkę i czy
bażant Bob już pokazał, jak czytać. Nie mamy do tego dostępu. Usunięcie aplikacji kasuje wszystko.

**Linki.** Przy prawdziwych faktach z bajki są źródła (strony internetowe). Otwierają się w przeglądarce, poza
aplikacją, dopiero po przejściu bramki dla dorosłych. Strony te mają własne zasady prywatności.

**Uprawnienia.** Aplikacja nie prosi o żaden dostęp (mikrofon, aparat, zdjęcia, kontakty, lokalizacja) i nie wysyła
powiadomień. Dźwięk wycisza przełącznik wyciszenia i nie gra w tle.

**Dzieci.** Aplikacja jest dla dzieci w wieku 2-6 lat czytających razem z dorosłym. Nie zbiera danych dzieci.

**Zmiany.** Gdy ta polityka się zmieni, nowa wersja będzie na tej stronie z nową datą.

**Kontakt.** <adres kontaktowy Boba na stronie aplikacji; NIE w tym repozytorium>

## English

**Privacy policy of Read-Aloud Bedtime Stories (Bajki do czytania)**
Last updated: <publication date>

Read-Aloud Bedtime Stories is an app of moving picture books to read aloud to children, made by tobob ("we").

**In short:** the app does not collect, send or share any data. It works completely offline.

**What we collect.** Nothing. There are no accounts, ads, analytics, tracking, crash reporting or third-party libraries
that collect data. The app never connects to the internet: every story, picture and sound is inside it.

**What stays on the device.** Only on your device, the app remembers the chosen language, night mode, music on or
off, whether the reader's menu is hidden, the page where you stopped in each story and whether Bob the pheasant has
already shown how to read. We have no access to it. Deleting the app deletes it.

**Links.** The true facts at the end of a story list their sources (web pages). They open in the browser, outside the
app, only after the grown-ups' gate. Those sites have their own privacy policies.

**Permissions.** The app asks for no access (microphone, camera, photos, contacts, location) and sends no
notifications. Sound follows the silent switch and does not play in the background.

**Children.** The app is for children aged 2-6 reading together with a grown-up. It collects no data about children.

**Changes.** If this policy changes, the new version will be on this page with a new date.

**Contact.** <Bob's contact address on the app's site; NOT in this repository>
