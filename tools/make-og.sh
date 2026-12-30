#!/bin/sh
# Regenerates og.png (the link-preview image) from tools/og.html with a headless Chrome, Brave or Edge.
# It uses your normal browser profile: with a new one, Brave never takes the picture and does not stop.
# Usage: sh tools/make-og.sh            (or: BROWSER=/path/to/chrome sh tools/make-og.sh)
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

. "$ROOT/tools/browser.sh"

IN="$ROOT/tools/og.html"; OUT="$ROOT/og.new.png"
rm -f "$OUT"
case "$BROWSER" in *.exe) IN="$(wslpath -w "$IN")"; OUT="$(wslpath -w "$OUT")" ;; esac   # Windows browser from WSL
"$BROWSER" --headless=new --hide-scrollbars --allow-file-access-from-files --force-device-scale-factor=1 --window-size=1200,630 --screenshot="$OUT" "$IN"
[ -s "$ROOT/og.new.png" ] || { echo "og.png not written" >&2; exit 1; }
mv "$ROOT/og.new.png" "$ROOT/og.png"
