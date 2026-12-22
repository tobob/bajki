# Mac (Catalyst) and Apple TV (tvOS): plan and findings

Decision (Bob via centrala, 2026-12-21): native Mac through **Mac Catalyst**, then **Apple TV** (react-native-tvos + @react-native-tvos/config-tv, remote + focus in the reader). Separate targets/builds, tests, new store screenshots (Mac, Apple TV), review. Nothing is bought. Bob does: Mac Distribution certificates and Apple login / 2FA (click list prepared when we get there).

## Mac Catalyst: spike result (2026-12-21)
A Release build for `platform=macOS,variant=Mac Catalyst` **succeeds and the app starts** (unsigned/ad-hoc, run for 9 s, no crash). It was done in a throw-away copy `ios-catalyst-try/` (git-excluded). What was needed:
1. Podfile `react_native_post_install(... :mac_catalyst_enabled => true)`; `SUPPORTS_MACCATALYST = YES` on the app target (pbxproj).
2. Podfile post_install: `MACOSX_DEPLOYMENT_TARGET = 14.0` and `IPHONEOS_DEPLOYMENT_TARGET = 16.4` for every pod target (otherwise "macOS target 10.15" errors).
3. `ios/Podfile.properties.json`: `EXPO_USE_PRECOMPILED_MODULES = false` (Expo's precompiled xcframeworks have no maccatalyst slice; React and Hermes do).
4. `.xcode.env.local` must point to the current node (`/opt/homebrew/bin/node`); the generated one pins a removed Cellar path.
5. Patch react-native-screens `RNSScreen.mm`: add `&& !TARGET_OS_MACCATALYST` to the three `#if ... RNS_IPHONE_OS_VERSION_AVAILABLE(26_1)` guards (`backgroundEffect` is unavailable on Catalyst).
6. Patch react-native-reanimated `apple/reanimated/apple/REAReducedMotion.h`: `#if __has_include(<AppKit/AppKit.h>) && !TARGET_OS_MACCATALYST` (AppKit pulls Quickdraw `Rect`/`Point` clashes).

## Next steps
- Persist 1-3 in a config plugin (`plugins/with-mac-catalyst.js`, only when `MAC_CATALYST=1` so the iOS build is untouched) and 5-6 with `patch-package` (note: node_modules in the working copy is currently patched by hand; originals in the session scratchpad).
- Check on the Mac: window size/resizing (supportsTablet, orientation), mouse/trackpad for double tap + swipe + arrows, keyboard shortcuts, audio, SQLite path, parental gate with mouse, sandbox entitlements (App Sandbox for Mac App Store), `LSApplicationCategoryType`.
- ASC: add the macOS platform to app 6848754363 (same bundle id), Mac screenshots (e.g. 2880x1800), App Store category, review notes. Needs Mac App Distribution + Mac Installer Distribution certificates and a provisioning profile (Bob).
- tvOS afterwards: simulators "Bajki TV" and "Apple TV 4K (4th generation)" already exist. Risks: expo-router, expo-haptics, safe-area-context declare iOS only; the reader is touch-only (needs remote/focus); TV icon (layered) + Top Shelf, 1920x1080 screenshots.

## Mac App Store: status (2026-12-21 evening)
- Certificates created on the account (CSR/key in `~/.secrets/apple/mac-dist/`, outside the repo; imported into the login keychain): Mac App Distribution, Mac Installer Distribution, Apple Distribution (needed: the Mac Catalyst profile type only lists "Apple Distribution"). Profile "Bajki Mac Catalyst App Store" (type App Store, Mac Catalyst, com.tobob.bajki), copy in the same folder.
- Build: `tools/mac/build.sh` (prebuild with MAC_CATALYST=1, patches, framework fix) then `tools/mac/archive.sh upload`. Extra fixes found on the way: prebuilt frameworks' maccatalyst slices are flattened (`tools/mac/fix-frameworks.sh`), Xcode's automatic export profile lacked our certificate (manual signing in `tools/mac/ExportOptions.plist`).
- UPLOADED 1.0.4 (build 1) to App Store Connect, processing. ASC macOS version record is named "1.0": rename it to 1.0.4 (or the build will not attach).
- 2026-12-22: macOS 1.0.4 (build 1) SUBMITTED, Waiting for Review (automatic release). Page filled in pl/en-US/en-GB, screenshots 1280x800 in docs/screenshots/mac (no screen-recording permission, so no retina capture), review contact copied from the iOS version (Bob's OK).
- Tested on the Mac: drag and double click turn pages, parental gate with click-and-hold, intro on a clean start, App Sandbox (ad-hoc signed copy; Gatekeeper warns about such a copy only). build.sh now puts Homebrew's CocoaPods first in PATH (asdf shim shadows it).

## Apple TV (tvOS): branch `tvos` (2026-12-22)
- Branch `tvos` swaps `react-native` for `npm:react-native-tvos@0.88.2-0` and adds `@react-native-tvos/config-tv` (TV icon layers + Top Shelf from `node tools/brand/tv-art.mjs`). `.npmrc` legacy-peer-deps (the fork's version is a prerelease). `master` (iPhone, Android, Mac) is untouched: merge after tvOS passes review and smoke-test the other platforms.
- TV behaviour: focus ring on every button, pages turn with remote right/left/select, Play/Pause = music, Menu = back; no intro, no haptics, no links out; gate = the multiplication question only; UI text x1.5 (src/tv.tsx).
- Build: `tools/tv/build.sh` (simulator "Bajki TV"), upload: `tools/tv/archive.sh`. The archive is unsigned (no registered Apple TV), the export signs for the store with Xcode's account.
- Back to iPhone work: `git checkout master && npm ci && npx expo prebuild -p ios --clean`.
- ASC: marketing URL on tvOS refused the long campaign URL ("too long"), used https://pastelki.club/<lang>/apps/bajki.
- 2026-12-22: tvOS 1.0.4 (build 1) SUBMITTED, Waiting for Review. The Mac build still shows the (inert) haptics switch; the fix is on `tvos` and ships after the merge.
