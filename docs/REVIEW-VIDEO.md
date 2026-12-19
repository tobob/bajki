# Nagranie dla App Review (Bajki 1.0.2)

Apple chce nagrania z fizycznego iPhone'a z najnowszym iOS, od uruchomienia aplikacji, z głównym przebiegiem
i każdą bramką (lekcja z Sunset, 2026-11-03; notatki dla review zapowiadają nagranie). Około 2-3 minut.

## Przygotowanie (1 minuta)

1. Zainstaluj build 1.0.2 z TestFlighta na iPhonie.
2. Usuń aplikację i zainstaluj ją jeszcze raz, żeby przewodnik Boba zaczął się od początku.
3. Ustawienia: język telefonu angielski (recenzent czyta po angielsku). Dźwięk włączony, przełącznik wyciszenia
   wyłączony. Tryb skupienia „Nie przeszkadzać”, żeby nie wpadły powiadomienia.
4. Centrum sterowania → Nagrywanie ekranu (z mikrofonem wyłączonym, dźwięk aplikacji i tak się nagra).

## Co nagrać, po kolei

1. **Start (0:00).** Nagrywanie włączone na ekranie głównym, stuknij ikonę Bajek. Widać ekran startowy.
2. **Przewodnik Boba.** Przejdź 4-5 kroków przyciskiem „Next” (Bob mówi i pokazuje przyciski), potem „Skip”.
3. **Biblioteka.** Przewiń powoli w dół: grupy i 14 bajek. Stuknij „Read” przy dowolnej bajce.
4. **Czytanie.**
   - Okładka → „Start reading”.
   - Przewróć stronę strzałką, potem przesunięciem palca w lewo, potem podwójnym stuknięciem, potem
     przesunięciem w prawo (powrót).
   - Pokaż górny pasek: okrągły przycisk po prawej. Stuknij księżyc (tryb nocny włącz i wyłącz), nutkę
     (muzyka wyłącz i włącz) i ukryj pasek.
5. **Koniec bajki.** Przejdź na ostatnią stronę „Goodnight” (kilka szybkich przesunięć). Pokaż „Read it again”
   i listę faktów.
6. **Bramka rodzica przy źródle faktu.** Stuknij źródło jednego faktu → bramka: przytrzymaj przycisk 3 sekundy,
   puść, odpowiedz na mnożenie. Pokaż komunikat „otwieramy w Safari” i stuknij **Cancel** (nie wychodź
   z aplikacji).
7. **Strefa dorosłych.** Wróć do biblioteki → „For grown-ups” → bramka (raz celowo zła odpowiedź: wraca, potem
   dobra). W środku przewiń: język, muzyka, haptyka, przewodnik, o aplikacji, prywatność, karta „On our
   website” z 4 linkami i „Check for updates”. Stuknij jeden link → komunikat → **Cancel**. Stuknij „Check for
   updates” → komunikat o App Store → **Cancel**.
8. **Koniec.** Wyjdź do biblioteki i zatrzymaj nagrywanie.

Aplikacja nie prosi o żadne uprawnienia, więc nie ma okienek systemowych do pokazania. Tak też piszą notatki
dla review.

## Zmniejszenie pliku (do 10 MB, przez Chrome)

Plik z Rolki przenieś na Maca (AirDrop), potem:

```
! cd ~/Downloads && ffmpeg -y -i NAGRANIE.MP4 -vf scale=600:-2 -c:v libx264 -b:v 360k -pass 1 -an -f mp4 /dev/null && ffmpeg -i NAGRANIE.MP4 -vf scale=600:-2 -c:v libx264 -b:v 360k -pass 2 -c:a aac -b:a 64k bajki-review.mp4
```

Albo po prostu powiedz mi, gdzie leży plik: zmniejszę go i dołączę w App Store Connect sam
(App Review Information → Attachment).
