#!/bin/sh
# Takes a picture of one section: desktop in English, phone in English and phone in Japanese, side by side. For looking at a change.
# The dots are paused. It does not show print, dark mode, or what happens while scrolling.
# Usage: sh tools/shot.sh index.html interval [out.png]      (or: BROWSER=/path/to/chrome sh tools/shot.sh …)
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
[ $# -ge 2 ] || { echo "Usage: sh tools/shot.sh index.html interval [out.png]" >&2; exit 1; }
. "$ROOT/tools/browser.sh"

OUT="${3:-${TMPDIR:-/tmp}/shot.png}"; PNG="$OUT"
case "$BROWSER" in *.exe) PNG="$(wslpath -w "$OUT")" ;; esac   # Windows browser from WSL
rm -f "$OUT"
# --incognito: without it, Brave never takes the picture with a new profile. --virtual-time-budget: ms to wait, so that everything is in place
open_page "shot.html?page=$1&id=$2" --enable-logging=stderr --incognito --hide-scrollbars --force-device-scale-factor=1 --window-size=2080,844 --virtual-time-budget=4000 --screenshot="$PNG"
for _ in $(seq 30); do
  if [ -s "$OUT" ]; then
    sleep 1
    if grep -q "No such id on" "$LOG"; then echo "No such id on $1: $2" >&2; exit 1; fi
    echo "$OUT"; exit 0
  fi
  sleep 1
done
cat "$LOG" >&2; echo "No picture after 30 seconds" >&2; exit 1
