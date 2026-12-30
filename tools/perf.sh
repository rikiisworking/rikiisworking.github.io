#!/bin/sh
# Measures both pages in a hidden browser and prints the numbers, for a performance review. Takes about a minute; it changes nothing.
# Usage: sh tools/perf.sh            (or: BROWSER=/path/to/chrome sh tools/perf.sh)
#   load     from this disk, so there is no network in it: compare it with another run, not with a visitor's
#   weight   what a first visit downloads, compressed as GitHub Pages does it, largest file first
#   scroll   from top to bottom in 5 s. A frame is late after 25 ms (60 per second = 16.7 ms each). "Script" is only the page's own drawing code
#   idle     0 = the page stops drawing there, which saves battery; a scene with moving dots draws all the time
# Run nothing else beside it, and run it twice before calling a small difference real. This computer is faster than a phone: a phone needs a real one.
# To compare with an older commit: git worktree add DIR COMMIT, copy tools/perf.* and tools/browser.sh into DIR/tools, and run it there.
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
. "$ROOT/tools/browser.sh"

# As in smoke.sh. Two pixels per point, like most phones and laptops: four times the dots' work of a plain screen
open_page perf.html --remote-debugging-port=0 --force-device-scale-factor=2 --window-size=1300,900 --enable-logging=stderr

for _ in $(seq 120); do
  if grep -qE 'PERF DONE|Uncaught' "$LOG"; then break; fi
  sleep 1
done
grep 'CONSOLE.*"PERF ' "$LOG" | grep -v 'PERF DONE' | sed -e 's/^.*"PERF //' -e 's/", source: .*$//' || true
if grep 'CONSOLE.*Uncaught' "$LOG" >&2; then exit 1; fi
grep -q 'PERF DONE' "$LOG" || { echo "Not finished after 120 seconds" >&2; exit 1; }
