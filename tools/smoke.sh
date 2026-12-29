#!/bin/sh
# Opens both pages in a hidden browser, scrolls through them, presses every button, and prints the script errors.
# It does not see layout. Usage: sh tools/smoke.sh            (or: BROWSER=/path/to/chrome sh tools/smoke.sh)
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
. "$ROOT/tools/browser.sh"

TMP="$(mktemp -d)"; LOG="$TMP/log"; PROFILE="$TMP/profile"; PAGE="$ROOT/tools/smoke.html"
case "$BROWSER" in *.exe) PROFILE="$(wslpath -w "$PROFILE")"; PAGE="$(wslpath -w "$PAGE")" ;; esac   # Windows browser from WSL
# A debugging port keeps the browser open until it is stopped below
"$BROWSER" --headless=new --remote-debugging-port=0 --user-data-dir="$PROFILE" --no-first-run --allow-file-access-from-files \
  --enable-unsafe-swiftshader --window-size=1300,900 --enable-logging=stderr "$PAGE" >"$LOG" 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null || true; wait $PID 2>/dev/null || true; rm -rf "$TMP"' EXIT
trap 'exit 1' HUP INT TERM   # dash (Ubuntu, Debian) skips the line above when it is stopped from outside

for _ in $(seq 60); do
  if grep -qE 'SMOKE DONE|Uncaught' "$LOG"; then break; fi
  sleep 1
done
if grep -E 'CONSOLE.*(Uncaught|ERR_FILE_NOT_FOUND)' "$LOG" | sed 's/^.*CONSOLE[^]]*\] *//' | sort -u | grep .; then exit 1; fi
grep -q 'SMOKE DONE' "$LOG" || { echo "The pages did not finish in 60 seconds" >&2; exit 1; }
echo "Scripts OK"
