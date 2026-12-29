#!/bin/sh
# Regenerates og.png (the link-preview image) from tools/og.html with a headless Chrome, Brave or Edge.
# Usage: sh tools/make-og.sh            (or: BROWSER=/path/to/chrome sh tools/make-og.sh)
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

if [ -z "${BROWSER:-}" ]; then
  for b in google-chrome chromium chromium-browser microsoft-edge \
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser" \
    "/mnt/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"; do
    if command -v "$b" >/dev/null 2>&1; then BROWSER="$b"; break; fi
  done
fi
[ -n "${BROWSER:-}" ] || { echo "No Chrome, Brave or Edge found; set BROWSER" >&2; exit 1; }

IN="$ROOT/tools/og.html"; OUT="$ROOT/og.png"
case "$BROWSER" in *.exe) IN="$(wslpath -w "$IN")"; OUT="$(wslpath -w "$OUT")" ;; esac   # Windows browser from WSL
"$BROWSER" --headless=new --hide-scrollbars --allow-file-access-from-files --force-device-scale-factor=1 --window-size=1200,630 --screenshot="$OUT" "$IN"
