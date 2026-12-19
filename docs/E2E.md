# Bajki - end-to-end tests

The same harness as Dobranoc's headless runner: no UI driver. The DEV build is launched on an iOS simulator with
launch arguments; the app runs a suite by itself (`src/e2e/suites.ts`), presses the real controls through their
press handlers (by testID, the same `Tap` component the child touches) and checks what each screen reports
(`useReport`). Every step goes to the key-value store (`bajki.e2e.log`, one `<ms> k=v ...` line each);
`tools/e2e/run.mjs` reads it from the app container with `sqlite3`: `done=ok` passes, `fail=<why>` or a timeout fails.

```bash
npm run e2e                                 # every suite on "Bajki iPhone" (else a booted simulator)
npm run e2e -- books gate                   # some suites (id or prefix)
npm run e2e -- --udid <ipad-udid>           # another simulator, e.g. "Bajki iPad"
npm run e2e:list
```

Needs the DEV app on that simulator (`npx expo run:ios`) and Metro (the runner starts it on `--port`, default 8081,
when it is not up). Output: `tools/e2e/.out/<device>/<suite>.log|png`, `results.json`. Never run on "Dobranoc E2E".

## Suites

| id | What it checks |
|---|---|
| `launch` | the library lists every bundled story, no console errors |
| `intro-play` | Bob's intro from a fresh install, every step with Next until the bow: each step's control lit; Bob really drawn on screen (his frame rasterised: share of the screen in his colours, canvas = window size) and alive (the frame changes and the UI-thread clock runs over 1.6 s) |
| `intro-skip` | the intro is skipped from the first step and stays skipped |
| `books`, `books-en` | every story: cover, every page forward (arrow, swipe, double tap, edge tap in turn), text fits its card (`over` <= 2 pt), end card with "again", "more" and facts, back to the library; Polish and English |
| `gestures` | the page's gesture handlers: a double tap turns exactly one page, the picture's middle does nothing, its right / left edges turn, swipes both ways; the round "show the bar" button measured in its strip (not over the picture, at the far right); a fitting text never autoscrolls |
| `overflow` | the runner sets the simulator's text size to the largest accessibility size (and back): a page's text overflows its card, stays still ~3.5 s, then autoscrolls slowly (<= 25 pt/s), a touch stops it, the next page starts from the top |
| `picture-alive` | the story picture keeps moving after every way of turning: arrow, a partial swipe, a cancelled swipe, a flick, a swipe, a swipe during a fade, a double tap during a fade, a burst of five turns; each time the old frame's overlay is gone (opacity 0), the picture's clock runs, its loop draws and the rasterised picture changes |
| `turn-perf` | eight timed turns with the probes quiet: per fade `freezeAtMs` / `fadeStartMs` (after the turn), `jsMaxGapMs` (the picture loop's longest gap during the fade), `uiFps` / `uiSlow` / `uiMaxMs` (UI-thread frames during the fade) |
| `controls` | reader bar: night on/off, music on/off, hide/show the bar, facts sheet; a fact's source link opens only after the grown-ups' gate (wrong answer: no link) |
| `gate` | grown-ups' corner gate: cancel, wrong answer stays locked, right answer opens; a pastelki.club link shows the browser notice, Cancel opens nothing, Open opens the page; language pl -> en -> pl changes the library heading |
| `lang-en` | `-bajkiLang en` shows the English library |
| `persist` | two launches: night, music and the open page are set, then remembered after a relaunch |

## Launch arguments (DEV, iOS; `src/state/dev.ts`, `src/e2e/probe.ts`)

| Argument | Effect |
|---|---|
| `-bajkiE2E <suite>` | run this suite after launch (`src/e2e/suites.ts`) |
| `-bajkiRun <id>` | tag in the `launch=` line, so the runner tells launches apart |
| `-bajkiReset 1` | settings back to defaults at launch (intro not seen, language auto, haptics on) |
| `-bajkiIntro 0` | intro already seen |
| `-bajkiLang pl\|en\|...` | language |
| `-bajkiTour <n>`, `-bajkiIntroT <s>` | open the intro at step n, frozen at second s (screenshots) |
| `-RCT_jsLocation localhost:<port>` | load the bundle from this Metro |

## Not automated

- Real touches. Maestro 1.30 on this Mac cannot tap (its idb client is broken); real-touch flows need Maestro 2.x,
  which is not installed (needs Bob's approval). The suites call the same handlers a tap calls, so a broken handler
  fails, but hit areas and gesture thresholds are checked by hand (`docs/screenshots`, recordings). The gestures'
  decisions (swipe distance / flick, edge quarters, follow distance, autoscroll pace) are unit-tested
  (`tests/unit/motion.test.ts`); the double tap vs. single tap exclusivity is RNGH's (`useExclusiveGestures`).
- Sound, haptics and real frame rate: on a device.
