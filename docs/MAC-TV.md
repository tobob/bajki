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
