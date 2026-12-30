#!/bin/sh
# Opens both pages in a hidden browser, scrolls through them, presses every button, and prints the script errors.
# It does not see layout. Usage: sh tools/smoke.sh            (or: BROWSER=/path/to/chrome sh tools/smoke.sh)
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
. "$ROOT/tools/browser.sh"

# A debugging port keeps the browser open until it is stopped
open_page smoke.html --remote-debugging-port=0 --window-size=1300,900 --enable-logging=stderr

for _ in $(seq 60); do
  if grep -qE 'SMOKE DONE|Uncaught' "$LOG"; then break; fi
  sleep 1
done
if grep -E 'CONSOLE.*(Uncaught|ERR_FILE_NOT_FOUND)' "$LOG" | sed 's/^.*CONSOLE[^]]*\] *//' | sort -u | grep .; then exit 1; fi
grep -q 'SMOKE DONE' "$LOG" || { echo "The pages did not finish in 60 seconds" >&2; exit 1; }
echo "Scripts OK"
