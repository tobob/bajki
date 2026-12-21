#!/bin/bash
# Mac Catalyst App Store archive + upload to App Store Connect (uses the Xcode login of team 2WC7QCX72J,
# automatic signing with -allowProvisioningUpdates). Prerequisite: tools/mac/build.sh has regenerated ios/ with MAC_CATALYST=1.
# Usage: tools/mac/archive.sh [export|upload]   (default: upload)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$HERE/../../ios"
export LANG=en_US.UTF-8
MODE="${1:-upload}"
"$HERE/fix-frameworks.sh"
ARCHIVE="$PWD/build-mac/Bajki.xcarchive"
rm -rf "$ARCHIVE" build-mac/export
xcodebuild -workspace Bajkidoczytania.xcworkspace -scheme Bajkidoczytania -configuration Release \
  -destination 'generic/platform=macOS,variant=Mac Catalyst' -archivePath "$ARCHIVE" \
  -derivedDataPath build-mac DEVELOPMENT_TEAM=2WC7QCX72J CODE_SIGN_STYLE=Automatic \
  -allowProvisioningUpdates archive > build-mac/archive.log 2>&1 || { tail -n 30 build-mac/archive.log; exit 1; }
# Manual signing: Apple Distribution cert + profile "Bajki Mac Catalyst App Store" (portal, created 2026-12-21) +
# "3rd Party Mac Developer Installer". Automatic signing picked a stale Xcode-managed profile without our certificate.
DEST=export; [ "$MODE" = upload ] && DEST=upload
sed "s|<string>export</string>|<string>$DEST</string>|" "$HERE/ExportOptions.plist" > build-mac/ExportOptions.plist
xcodebuild -exportArchive -archivePath "$ARCHIVE" -exportOptionsPlist build-mac/ExportOptions.plist \
  -exportPath "build-mac/export-$DEST" -allowProvisioningUpdates 2>&1 | grep -vE "IDEDistribution\]|^$" | tail -n 12
