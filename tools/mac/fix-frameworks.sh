#!/bin/bash
# Prebuilt frameworks' maccatalyst slices ship a flattened bundle (real copies instead of symlinks; extra resource bundles
# in the root): codesign fails with "bundle format is ambiguous" / "unsealed contents present in the root directory".
# Rebuild each as a proper macOS deep bundle. Idempotent. Run after `pod install`, before archive/build.
set -euo pipefail
cd "$(dirname "$0")/../../ios"
while IFS= read -r FW; do
  [ -d "$FW/Versions/A" ] || continue
  BIN="$(basename "$FW" .framework)"
  (
    cd "$FW"
    mkdir -p Versions/A/Resources
    [ -L Versions/Current ] || { rm -rf Versions/Current; ln -s A Versions/Current; }
    [ -L "$BIN" ] || { rm -f "$BIN"; ln -s "Versions/Current/$BIN" "$BIN"; }
    [ -L Resources ] || { rm -rf Resources; ln -s Versions/Current/Resources Resources; }
    for item in * ; do
      case "$item" in Versions|Resources|"$BIN") continue ;; esac
      [ -L "$item" ] && [ "$item" != Headers ] && [ "$item" != Modules ] && { rm -f "$item"; continue; }
      case "$item" in
        Headers|Modules) [ -L "$item" ] || { mv "$item" Versions/A/; ln -s "Versions/Current/$item" "$item"; } ;;
        *) mv "$item" Versions/A/Resources/ ;;   # privacy manifests, resource bundles: root must stay sealed
      esac
    done
  )
done < <(find Pods -type d -name "*.framework" -path "*ios-arm64_x86_64-maccatalyst*" -maxdepth 9)
