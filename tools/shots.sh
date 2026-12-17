#!/usr/bin/env bash
# Simulator screenshots of a development build (Metro running): library, a page by night and by day, the end page.
#   tools/shots.sh <simulator-udid> <prefix> [lang]     → docs/screenshots/<prefix>-*.png
set -euo pipefail
cd "$(dirname "$0")/.."
SIM=$1; P=$2; L=${3:-pl}; APP=com.tobob.bajki; OUT=docs/screenshots
BOOK=${BOOK:-skad-sie-bierze-miod}; PAGE=${PAGE:-3}
shot() { sleep "${WAIT:-6}"; xcrun simctl io "$SIM" screenshot ${DISPLAY_ARG:-} --type=png "$OUT/$P-$1.png" >/dev/null 2>&1; echo "$OUT/$P-$1.png"; }
launch() { xcrun simctl terminate "$SIM" $APP 2>/dev/null || true; xcrun simctl launch "$SIM" $APP -bajkiLang "$L" -bajkiIntro 0 "$@" >/dev/null; }
mkdir -p "$OUT"
launch -bajkiNight 1; shot library
launch -bajkiNight 1 -bajkiOpen "$BOOK" -bajkiAt "$PAGE"; shot page-night
launch -bajkiNight 0 -bajkiOpen "$BOOK" -bajkiAt "$PAGE"; shot page-day
launch -bajkiNight 1 -bajkiOpen "$BOOK" -bajkiAt 99; shot end
launch -bajkiNight 1 -bajkiOpen "$BOOK" -bajkiAt 0; shot cover
