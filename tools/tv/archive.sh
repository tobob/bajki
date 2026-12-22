#!/bin/bash
# Apple TV App Store archive + upload (Xcode's Apple login, team 2WC7QCX72J). Prerequisite: tools/tv/build.sh.
# The archive is unsigned (automatic development signing needs a registered Apple TV); the export signs for the store.
set -euo pipefail
cd "$(dirname "$0")/../../ios"
export LANG=en_US.UTF-8 EXPO_TV=1
ARCHIVE="$PWD/build-tv/Bajki.xcarchive"
rm -rf "$ARCHIVE" build-tv/export
xcodebuild -workspace Bajkidoczytania.xcworkspace -scheme Bajkidoczytania -configuration Release \
  -destination 'generic/platform=tvOS' -archivePath "$ARCHIVE" -derivedDataPath build-tv \
  DEVELOPMENT_TEAM=2WC7QCX72J CODE_SIGNING_ALLOWED=NO archive > build-tv/archive.log 2>&1 \
  || { grep -E "error:|ARCHIVE FAILED" build-tv/archive.log | head -10 | cut -c1-300; exit 1; }
cat > build-tv/ExportOptions.plist <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>2WC7QCX72J</string>
  <key>signingStyle</key><string>automatic</string>
</dict></plist>
PLIST
xcodebuild -exportArchive -archivePath "$ARCHIVE" -exportOptionsPlist build-tv/ExportOptions.plist \
  -exportPath build-tv/export -allowProvisioningUpdates 2>&1 | grep -vE "IDEDistribution\]|^$" | tail -n 15
