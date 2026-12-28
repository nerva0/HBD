#!/bin/bash
set -eu
cd "$(dirname "$0")/../native"
engine="${GODOT:-godot}"
if ! command -v "$engine" >/dev/null && [ -x /Applications/Godot.app/Contents/MacOS/Godot ]; then
    engine=/Applications/Godot.app/Contents/MacOS/Godot
fi
project=$(mktemp -d "${TMPDIR:-/tmp}/hbd-bench.XXXXXXXX")
trap 'rm -rf "$project"' EXIT
rsync -a --exclude dist ./ "$project/"
sed '/^func run_test()/,$d' main.gd > "$project/main.gd"
cat ../tools/benchmark.gd >> "$project/main.gd"
if [ ! -d "$project/.godot/imported" ]; then
    "$engine" --headless --path "$project" --import
fi
"$engine" --path "$project" --resolution "${RESOLUTION:-2880x1800}" --disable-vsync --audio-driver Dummy --quit-after 5000 -- --qa "$@"
