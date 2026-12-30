#!/bin/sh
# Takes a picture of one section: desktop in English, phone in English and phone in Japanese, side by side. For looking at a change.
# The dots are paused. It does not show print, dark mode, or what happens while scrolling.
# Usage: sh tools/shot.sh index.html interval [out.png]      (or: BROWSER=/path/to/chrome sh tools/shot.sh …)
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
[ $# -ge 2 ] || { echo "Usage: sh tools/shot.sh index.html interval [out.png]" >&2; exit 1; }
. "$ROOT/tools/browser.sh"

TMP="$(mktemp -d)"; OUT="${3:-${TMPDIR:-/tmp}/shot.png}"; PROFILE="$TMP/profile"; PAGE="file://$ROOT/tools/shot.html"; PNG="$OUT"
case "$BROWSER" in *.exe) PROFILE="$(wslpath -w "$PROFILE")"; PAGE="file:$(wslpath -m "$ROOT/tools/shot.html")"; PNG="$(wslpath -w "$OUT")" ;; esac   # Windows browser from WSL
rm -f "$OUT"
# --incognito: without it, Brave never takes the picture with a new profile. --virtual-time-budget: ms to wait, so that everything is in place
"$BROWSER" --headless=new --incognito --user-data-dir="$PROFILE" --no-first-run --allow-file-access-from-files --enable-unsafe-swiftshader \
  --hide-scrollbars --force-device-scale-factor=1 --window-size=2080,844 --virtual-time-budget=4000 --screenshot="$PNG" "$PAGE?page=$1&id=$2" >"$TMP/log" 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null || true; wait $PID 2>/dev/null || true; rm -rf "$TMP"' EXIT
trap 'exit 1' HUP INT TERM   # as in smoke.sh
for _ in $(seq 30); do
  if [ -s "$OUT" ]; then sleep 1; echo "$OUT"; exit 0; fi
  sleep 1
done
cat "$TMP/log" >&2; echo "No picture after 30 seconds" >&2; exit 1
