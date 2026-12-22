#!/bin/bash
# Apple TV build of Bajki (branch tvos: react-native-tvos). Release for the simulator; details: docs/MAC-TV.md
# WARNING: regenerates ios/ for tvOS. Afterwards restore the iOS project with `npx expo prebuild -p ios --clean`
set -euo pipefail
cd "$(dirname "$0")/../.."
export LANG=en_US.UTF-8
export EXPO_TV=1
# the asdf `pod` shim has no version set and shadows Homebrew's CocoaPods
export PATH="/opt/homebrew/opt/cocoapods/bin:$PATH"
npx patch-package
npx expo prebuild -p ios --clean
echo "export NODE_BINARY=$(command -v node)" > ios/.xcode.env.local
cd ios
xcodebuild -workspace Bajkidoczytania.xcworkspace -scheme Bajkidoczytania -configuration Release \
  -destination 'platform=tvOS Simulator,name=Bajki TV' -derivedDataPath build-tv CODE_SIGNING_ALLOWED=NO build > build-tv.log 2>&1 \
  || { grep -E "error:|BUILD FAILED" build-tv.log | head -20 | cut -c1-300; exit 1; }
echo "App: $PWD/build-tv/Build/Products/Release-appletvsimulator/Bajkidoczytania.app"
