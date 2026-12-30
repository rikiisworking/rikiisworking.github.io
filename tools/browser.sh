# Sets BROWSER to an installed Chrome, Brave or Edge, unless it is set already. Read by the other .sh files here
if [ -z "${BROWSER:-}" ]; then
  for b in google-chrome chromium chromium-browser microsoft-edge \
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser" \
    "/mnt/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"; do
    if command -v "$b" >/dev/null 2>&1; then BROWSER="$b"; break; fi
  done
fi
[ -n "${BROWSER:-}" ] || { echo "No Chrome, Brave or Edge found; set BROWSER" >&2; exit 1; }
