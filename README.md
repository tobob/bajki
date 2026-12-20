<h1 align="center">Bajki do czytania</h1>

<p align="center">
  Read-aloud bedtime stories for children aged 2–6: moving picture books for a grown-up to read aloud. Offline, no ads, no data collected.<br/>
  <a href="https://pastelki.club/en/bajki-do-czytania?utm_source=github&utm_medium=readme&utm_campaign=bajki">The stories and pictures come from Pastelki</a>
</p>

<p align="center">
  <img src="docs/screenshots/iphone-library.png" width="200" alt="The library: stories in groups" />
  <img src="docs/screenshots/iphone-page-night.png" width="200" alt="A page at night: the moving picture and the text" />
  <img src="docs/screenshots/iphone-page-day.png" width="200" alt="The same page in day mode" />
  <img src="docs/screenshots/iphone-end.png" width="200" alt="Goodnight: the characters asleep" />
</p>
<p align="center"><em>Simulator screenshots of the development build.</em></p>

## What it is

The "Bajki do czytania" (read-aloud stories) of [pastelki.club](https://pastelki.club/?utm_source=github&utm_medium=readme&utm_campaign=bajki) as an installable app that works without the internet, as close as possible to the site's mobile reader:

- **A library** in the site's groups (series), each story with its cover, blurb and reading time.
- **The reader:** a gently moving picture and the words the grown-up reads aloud. Portrait: the picture on top, the text below; landscape (phones, iPad, the iPhone Duo's outer display): the picture on the left, the text on the right. Turn pages with the arrows, a swipe or a tap on the picture's edge; nothing turns or plays by itself. Night mode is on by default. Quiet music, a lullaby on the last pages. Every story ends with "Goodnight" and the characters asleep.
- **True facts:** the checked facts behind each story, with sources; a source opens in the browser only after the parental gate.
- **Bob the pheasant's intro:** on the first launch he shows the grown-up the reader, one control at a time, with a light on the real control. Spoken in Polish and English (synthetic voice), speech bubbles in all 17 languages. Replay: "How to read?" in the library, or the grown-ups' area.
- **17 languages** (the site's), the app's language follows the device or the grown-ups' choice.
- **Made for kids:** no network requests at all, no analytics, no accounts, no permissions; the grown-ups' area and every link out sit behind a parental gate (hold for 3 seconds, then a multiplication written in words).

## How the pictures move

The site animates its books with its own engine (TypeScript, SVG DOM). The app reuses the engine's pure parts **unchanged** and draws with Skia instead of the DOM:

- `src/vendor/pastelki/` is copied from the Pastelki repo by the sync script: the book format and page → project builder (`bajki/book.ts`, `bajki/stage.ts`, `bajki/film.ts`) and the animation engine (`video/anims.ts`, `model.ts`, `face.ts`, …): where every picture is at time *t*, how its parts move, blinks, talk, wings.
- `src/render/` is the native part: an SVG parser for the library's drawings (`svg.ts`), the part rig (`parts.ts`, a port of the DOM scene's part transforms), a Skia picture renderer with frozen static subtrees (`art.ts`), the backgrounds (`scenery.ts`, the site's `scenery.tsx`), the particles (`sparkles.ts`) and the page (`page.ts`). `loop.ts` records one SkPicture per frame (30 fps) on the JS thread; reduced motion shows the still frame.
- `tools/preview/render.mjs` renders any screen to PNG on CanvasKit (the same code, off-device): `node tools/preview/render.mjs bob-i-jajeczko 5`.

## New stories: the sync

```bash
npm run sync            # = npm run sync-art (also what `studio sync-art bajki` calls)
npm run sync -- --dry   # show what would change
npm run sync -- --check # exit 1 when the bundle is out of date
```

`tools/sync-stories.mjs` reads the public read-only API of pastelki.club (`/api/bajki`, `/api/bajki/<slug>`, the pictures under `/files/`), politely (one request at a time, pictures cached by version), and writes:

- `content/books/<slug>.json`: **published books only** (never drafts), in every language the site has complete;
- `content/pictures.json`: every picture the books draw (checked: no scripts, no external references, size limit);
- `content/ui.json`, `content/groups.json`: the reader's texts and the list's groups, from the Pastelki repo data;
- `src/vendor/pastelki/`: the engine files, so a new animation word on the site works in the app too;
- `src/content/generated.ts`, `content/manifest.json`.

It fails when a book misses a picture or its Polish or English text, or still contains an em dash after the site's own normalisation, and prints what is new since the last sync (with a ready `studio changelog` line). Then: `npm run check`, a look in the simulator, commit, and the next store build. Settings: `PASTELKI_URL` (default `https://pastelki.club`), `PASTELKI_REPO` (default `~/.openclaw/workspace/pastelki`).

## Run it locally

Requirements: Node 22+, Xcode 26+ with an iOS simulator (or Android Studio), CocoaPods (`LANG=en_US.UTF-8`).

```bash
npm install
npx expo run:ios        # or: npx expo run:android
```

Development builds take launch arguments for screenshots: `-bajkiLang en`, `-bajkiScreen grown-ups` (skips the gate), `EXPO_PUBLIC_SIM_SOUND=1` (simulators and emulators are silent otherwise).

## Apple TV and Mac

The same code runs on **Apple TV** (tvOS) and on **Apple Silicon Macs**.

- **Apple TV** uses the React Native TV fork, the way Expo documents it: `react-native` is the npm alias
  `react-native-tvos` (a superset; phone builds are unchanged) and the `@react-native-tvos/config-tv` plugin turns
  the native project into a tvOS one only when `EXPO_TV=1`. With the Siri Remote: the library is a grid of focusable
  story tiles (select = Read), left/right turn the pages, select reads on, up goes to the reader's top bar (back,
  night, music), play/pause switches the music, Menu goes back (and to the Apple TV home screen from the library).
  The focus ring is a still outline (no zoom, no flashing), text is sized for reading from the sofa, the fact
  sources are plain text (no browser on TV).
- **Mac**: the iPad app itself ("Designed for iPad" on Apple Silicon), in a resizable window. Keyboard: the arrows
  turn the pages, space or return reads on, escape goes back (`modules/keys`, a tiny local Expo module, which also
  serves iPads with a keyboard). The mouse works like taps.

```bash
# Apple TV simulator
EXPO_TV=1 npx expo prebuild --platform ios --clean
npx expo run:ios            # pick an Apple TV simulator
# back to phones
npx expo prebuild --platform ios --clean
```

TV icon layers and Top Shelf images: `node tools/brand/tv.mjs` (assets/images/tv). EAS: `preview-tv` (simulator
build), `production-tv` (App Store, local tvOS credentials).

## Checks

```bash
npm run check   # expo lint + tsc --noEmit + jest (content, pictures, intro script, locales, text fitting)
npm run e2e     # end-to-end suites on an iOS simulator (DEV build + Metro), see docs/E2E.md
```

## Structure

```
src/app/            screens: library (index), reader (read/[slug]), grown-ups
src/reader/         the reader's parts: StoryPicture, controls, facts sheet, text fitting, the "Goodnight" scene
src/render/         SVG → Skia renderer, scenery, particles, frame loop
src/intro/          Bob the pheasant's intro: script.ts (every line, 17 languages), tour state, overlay, actor, voice
src/vendor/pastelki generated: the site's engine (do not edit)
src/content/        content accessors + generated imports
content/            generated: books, pictures, texts, groups
assets/audio/       Pastelki's music (MIT); assets/voice/bob: Bob's recorded lines (pl, en)
tools/              sync-stories.mjs, preview (CanvasKit), brand/icons.mjs, voice/build.sh
store/              What's New, privacy policy draft; store.config.json = App Store metadata
```

Regenerate: icons `node tools/brand/icons.mjs`; Bob's voice `tools/voice/build.sh` (Chatterbox on a GPU machine over ssh; see the script).

## Licence

Code: MIT (`LICENSE`). Stories, pictures and music: Pastelki, MIT. Bob's voice is synthetic: Chatterbox Multilingual (MIT, Resemble AI; the clips carry its inaudible Perth watermark) cloning a reference made from the Piper `pl_PL darkman` voice (CC0).
