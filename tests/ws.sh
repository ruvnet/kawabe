#!/bin/sh
# Runs a command with the game's local web server up for just that long (the server stops when the command ends).
# (the server sends the rule the artifact frame applies to pictures, sound and fonts: cspsrv.py. Seq 61 went out with pictures the frame refused because the tests ran without it.)
HERE=$(cd "$(dirname "$0")" && pwd); mkdir -p "$HERE/out"
python3 "$HERE/cspsrv.py" "${DIR:-$HERE/..}" 8765 >/dev/null 2>&1 &
SRV=$!; trap 'kill $SRV 2>/dev/null' EXIT INT TERM
sleep 0.7; cd "$HERE" && "$@"
