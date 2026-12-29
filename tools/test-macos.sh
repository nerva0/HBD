#!/bin/bash
set -euo pipefail
bin="${1:-dist/HBD IV.app/Contents/MacOS/HBD IV}"
log=$(mktemp)
trap 'rm -f "$log"' EXIT
test_game() {
  marker="$1"
  shift
  "$bin" --headless --fixed-fps 60 --quit-after 73000 -- --qa "$@" > "$log" 2>&1 || { cat "$log"; return 1; }
  cat "$log"
  grep -Fq "$marker" "$log"
  if grep -E 'SCRIPT ERROR|ERROR:|^FAIL ' "$log"; then return 1; fi
}
test_game "QA PASS"
test_game "failed=0" --regression
for route in destroy free council; do
  test_game "WALK $route mode=ending" --walk "--$route"
done
