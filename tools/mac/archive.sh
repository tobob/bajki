#!/bin/bash
# Mac Catalyst App Store archive + upload to App Store Connect (uses the Xcode login of team 2WC7QCX72J,
# automatic signing with -allowProvisioningUpdates). Prerequisite: tools/mac/build.sh has regenerated ios/ with MAC_CATALYST=1.
# Usage: tools/mac/archive.sh [export|upload]   (default: upload)
set -euo pipefail
cd "$(dirname "$0")/../../ios"
export LANG=en_US.UTF-8
MODE="${1:-upload}"
ARCHIVE="$PWD/build-mac/Bajki.xcarchive"
rm -rf "$ARCHIVE" build-mac/export
xcodebuild -workspace Bajkidoczytania.xcworkspace -scheme Bajkidoczytania -configuration Release \
  -destination 'generic/platform=macOS,variant=Mac Catalyst' -archivePath "$ARCHIVE" \
  -derivedDataPath build-mac DEVELOPMENT_TEAM=2WC7QCX72J CODE_SIGN_STYLE=Automatic \
  -allowProvisioningUpdates archive 2>&1 | tail -n 15
DEST=export; [ "$MODE" = upload ] && DEST=upload
cat > build-mac/ExportOptions.plist <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>destination</key><string>$DEST</string>
<key>teamID</key><string>2WC7QCX72J</string>
<key>signingStyle</key><string>automatic</string>
<key>uploadSymbols</key><true/>
</dict></plist>
P
xcodebuild -exportArchive -archivePath "$ARCHIVE" -exportOptionsPlist build-mac/ExportOptions.plist \
  -exportPath build-mac/export -allowProvisioningUpdates 2>&1 | tail -n 15
