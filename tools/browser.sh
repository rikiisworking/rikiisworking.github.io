# Read by the other .sh files here, after they set ROOT. Sets BROWSER to an installed Chrome, Brave or Edge, unless it is set already
if [ -z "${BROWSER:-}" ]; then
  for b in google-chrome chromium chromium-browser microsoft-edge \
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser" \
    "/mnt/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"; do
    if command -v "$b" >/dev/null 2>&1; then BROWSER="$b"; break; fi
  done
fi
[ -n "${BROWSER:-}" ] || { echo "No Chrome, Brave or Edge found; set BROWSER" >&2; exit 1; }

# open_page PAGE [flags]: opens tools/PAGE in the background, in a hidden browser with a new profile. Its output goes to $LOG.
# The browser and everything it wrote are removed when the script ends. make-og.sh does not use this: see there
open_page() {
  TMP="$(mktemp -d)"; LOG="$TMP/log"; PROFILE="$TMP/profile"; URL="file://$ROOT/tools/$1"; shift
  case "$BROWSER" in *.exe) PROFILE="$(wslpath -w "$PROFILE")"; URL="file:$(wslpath -m "$ROOT")${URL#"file://$ROOT"}" ;; esac   # Windows browser from WSL
  "$BROWSER" --headless=new --user-data-dir="$PROFILE" --no-first-run --allow-file-access-from-files --enable-unsafe-swiftshader "$@" "$URL" >"$LOG" 2>&1 &
  PID=$!
  trap 'kill $PID 2>/dev/null || true; wait $PID 2>/dev/null || true; rm -rf "$TMP"' EXIT
  trap 'exit 1' HUP INT TERM   # dash (Ubuntu, Debian) skips the line above when it is stopped from outside
}
