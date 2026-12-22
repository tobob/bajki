#!/bin/bash
# Mac Catalyst build of Bajki (unsigned by default). Details: docs/MAC-TV.md
# WARNING: regenerates ios/ with Catalyst settings (MAC_CATALYST=1). Afterwards restore the iOS project with
#   npx expo prebuild -p ios --clean
# Usage: tools/mac/build.sh [Release|Debug]
set -euo pipefail
cd "$(dirname "$0")/../.."
CONFIG="${1:-Release}"
export LANG=en_US.UTF-8
# the asdf `pod` shim has no version set and shadows Homebrew's CocoaPods
export PATH="/opt/homebrew/opt/cocoapods/bin:$PATH"
export MAC_CATALYST=1
npx patch-package
npx expo prebuild -p ios --clean
tools/mac/fix-frameworks.sh
echo "export NODE_BINARY=$(command -v node)" > ios/.xcode.env.local
cd ios
xcodebuild -workspace Bajkidoczytania.xcworkspace -scheme Bajkidoczytania -configuration "$CONFIG" \
  -destination 'platform=macOS,variant=Mac Catalyst' -derivedDataPath build-mac \
  CODE_SIGNING_ALLOWED=NO build 2>&1 | tail -n 25
echo "App: $PWD/build-mac/Build/Products/$CONFIG-maccatalyst/Bajkidoczytania.app"
